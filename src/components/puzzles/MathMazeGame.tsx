import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Undo2, Flag, Play } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  coordKey,
  evaluateMazePath,
  generateDailyMathMaze,
  isAdjacent,
  type MazeCoord,
} from '../../puzzles/mathMaze';
import { getIstDateKey } from '../../lib/istDate';
import { useStore } from '../../store/useStore';
import { PUZZLE_MAP } from '../../puzzles';
import { PuzzleShell } from './PuzzleShell';
import { sfx } from '../../lib/sound';
import { haptics } from '../../lib/haptics';
import { fireSolveConfetti } from '../../lib/confetti';
import type { DailyPuzzleResult } from '../../types';

export function MathMazeGame() {
  const dateKey = getIstDateKey();
  const puzzle = useMemo(() => generateDailyMathMaze(dateKey), [dateKey]);
  const completeDailyPuzzle = useStore((s) => s.completeDailyPuzzle);
  const reduceMotion = useStore((s) => s.profile.settings.reduceMotion);
  const existing = useStore.getState().profile.dailyResults[dateKey]?.maze ?? null;

  const [path, setPath] = useState<MazeCoord[]>(() =>
    existing?.solved ? puzzle.solutionPath.slice() : [{ r: 0, c: 0 }]
  );
  const [elapsed, setElapsed] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintKeys, setHintKeys] = useState<Set<string>>(new Set());
  const [solvedResult, setSolvedResult] = useState<DailyPuzzleResult | null>(existing);
  const [isDragging, setIsDragging] = useState(false);
  const [shakeTarget, setShakeTarget] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const startRef = useRef<number>(Date.now());
  const mistakesRef = useRef(0);
  const hintsRef = useRef(0);
  mistakesRef.current = mistakes;
  hintsRef.current = hintsUsed;

  useEffect(() => {
    if (solvedResult) return;
    const t = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 500);
    return () => clearInterval(t);
  }, [solvedResult]);

  const evalState = useMemo(() => evaluateMazePath(puzzle.grid, path), [puzzle.grid, path]);
  const pathIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    path.forEach((p, idx) => map.set(coordKey(p), idx));
    return map;
  }, [path]);

  const finalizeIfSolved = useCallback(
    (nextPath: MazeCoord[]) => {
      const last = nextPath[nextPath.length - 1];
      if (last.r !== puzzle.end.r || last.c !== puzzle.end.c) return;
      const ev = evaluateMazePath(puzzle.grid, nextPath);
      if (ev.valid && ev.runningTotal === puzzle.target) {
        const secs = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
        setElapsed(secs);
        sfx.solve();
        haptics.win();
        fireSolveConfetti(reduceMotion);
        const meta = PUZZLE_MAP.maze;
        const res = completeDailyPuzzle(
          'maze',
          secs,
          mistakesRef.current,
          hintsRef.current,
          meta.rewardCoins,
          meta.rewardXp,
          { steps: nextPath.length }
        );
        setSolvedResult(res);
      } else {
        sfx.wrong();
        haptics.wrong();
        setMistakes((m) => m + 1);
        setErrorMsg(`Reached END with ${ev.runningTotal ?? '?'} — need ${puzzle.target}`);
        setShakeTarget(true);
        setTimeout(() => {
          setShakeTarget(false);
          setErrorMsg(null);
        }, 1200);
      }
    },
    [puzzle, completeDailyPuzzle, reduceMotion]
  );

  const tryStepTo = useCallback(
    (coord: MazeCoord) => {
      if (solvedResult) return;
      setPath((prev) => {
        const key = coordKey(coord);
        const existingIdx = prev.findIndex((p) => coordKey(p) === key);
        if (existingIdx !== -1) {
          if (existingIdx < prev.length - 1) {
            sfx.tap();
            haptics.light();
            setErrorMsg(null);
            return prev.slice(0, existingIdx + 1);
          }
          return prev;
        }
        const tip = prev[prev.length - 1];
        if (!isAdjacent(tip, coord)) return prev;

        const nextPath = [...prev, coord];
        const ev = evaluateMazePath(puzzle.grid, nextPath);
        if (!ev.valid) {
          sfx.wrong();
          haptics.wrong();
          setMistakes((m) => m + 1);
          setErrorMsg(ev.invalidReason ?? 'Must divide evenly');
          setTimeout(() => setErrorMsg(null), 1300);
          return prev;
        }
        setErrorMsg(null);
        sfx.select();
        haptics.light();
        setTimeout(() => finalizeIfSolved(nextPath), 0);
        return nextPath;
      });
    },
    [solvedResult, puzzle.grid, finalizeIfSolved]
  );

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || solvedResult) return;
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const tile = el?.closest('[data-maze-rc]') as HTMLElement | null;
    if (!tile) return;
    const [r, c] = tile.dataset.mazeRc!.split(',').map(Number);
    tryStepTo({ r, c });
  };

  const handleReset = () => {
    setPath([{ r: 0, c: 0 }]);
    setHintKeys(new Set());
    setErrorMsg(null);
    setElapsed(0);
    setMistakes(0);
    setHintsUsed(0);
    setSolvedResult(null);
    startRef.current = Date.now();
  };

  const handleHint = () => {
    const nextHint = new Set(hintKeys);
    const revealUpTo = Math.min(puzzle.solutionPath.length, 3 + hintsUsed * 2);
    for (let i = 0; i < revealUpTo; i++) {
      nextHint.add(coordKey(puzzle.solutionPath[i]));
    }
    setHintKeys(nextHint);
    setHintsUsed((h) => h + 1);
  };

  const undoStep = () => {
    if (path.length <= 1 || solvedResult) return;
    sfx.tap();
    setErrorMsg(null);
    setPath((p) => p.slice(0, -1));
  };

  const svgPoints = path
    .map((p) => `${(p.c + 0.5) * (100 / puzzle.size)},${(p.r + 0.5) * (100 / puzzle.size)}`)
    .join(' ');

  const currentTotal = evalState.runningTotal;
  const hitTargetAtEnd =
    path[path.length - 1].r === puzzle.end.r &&
    path[path.length - 1].c === puzzle.end.c &&
    currentTotal === puzzle.target;

  return (
    <PuzzleShell
      puzzleId="maze"
      elapsedSeconds={elapsed}
      mistakes={mistakes}
      hintsUsed={hintsUsed}
      solvedResult={solvedResult}
      onReset={handleReset}
      onHint={handleHint}
      hintDisabled={hintsUsed >= 4}
      rules={[
        'Start at top-left (S) and trace a connected path (up, down, left, right) to bottom-right (E).',
        'Math evaluates strictly left-to-right like a basic calculator (ignore BODMAS in Math Maze).',
        'You cannot visit a tile twice. Tap an earlier tile on your path to backtrack, or drag across adjacent tiles.',
        'Every division step must produce a clean whole number.',
      ]}
      extraHeader={
        <div className="grid grid-cols-2 gap-2.5">
          <div className="glass-panel rounded-[20px] px-4 py-2.5 flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-wider text-sky-600 dark:text-muted font-bold">
              Running
            </span>
            <span
              className={`num-mono text-2xl font-black ${
                hitTargetAtEnd ? 'text-emerald-600 dark:text-emerald-400' : 'text-fg'
              }`}
            >
              {currentTotal ?? '—'}
            </span>
          </div>
          <motion.div
            animate={shakeTarget ? { x: [-6, 6, -4, 4, 0] } : { x: 0 }}
            transition={{ duration: 0.3 }}
            className={`rounded-[20px] px-4 py-2.5 flex items-center justify-between border ${
              hitTargetAtEnd
                ? 'border-emerald-400 bg-emerald-50 dark:bg-[#121F1A] dark:border-[#1E3B30]'
                : shakeTarget
                  ? 'border-red-400 bg-red-50 dark:bg-[#231416] dark:border-[#4B2327]'
                  : 'border-amber-300 bg-amber-50 dark:bg-[#1D1B15] dark:border-[#3A321F]'
            }`}
          >
            <span className="text-[11px] uppercase tracking-wider text-amber-700 dark:text-amber-300 font-bold">
              Target
            </span>
            <span className="num-mono text-2xl font-black text-amber-700 dark:text-amber-300">
              {puzzle.target}
            </span>
          </motion.div>
        </div>
      }
    >
      {/* Expression Bar */}
      <div className="glass-panel rounded-2xl px-4 py-2.5 min-h-[44px] flex items-center justify-between gap-2">
        <div
          className={`num-mono text-xs sm:text-sm font-bold truncate ${
            errorMsg ? 'text-red-600 dark:text-red-400' : 'text-fg'
          }`}
        >
          {errorMsg ? (
            errorMsg
          ) : (
            <>
              {evalState.expression || 'Tap adjacent tile'}
              {currentTotal !== null && (
                <span className="text-sky-600 dark:text-slate-300 font-black"> = {currentTotal}</span>
              )}
            </>
          )}
        </div>
        <button
          type="button"
          onClick={undoStep}
          disabled={path.length <= 1 || Boolean(solvedResult)}
          className="btn-secondary px-3 py-1 rounded-full disabled:opacity-35 flex items-center gap-1 text-[11px] shrink-0"
        >
          <Undo2 className="w-3 h-3" />
          Undo
        </button>
      </div>

      {/* 5x5 Maze Grid */}
      <div
        onPointerMove={handlePointerMove}
        onPointerUp={() => setIsDragging(false)}
        onPointerCancel={() => setIsDragging(false)}
        onPointerLeave={() => setIsDragging(false)}
        className="relative glass-panel-strong rounded-[28px] p-3.5 touch-none select-none"
      >
        <div className="relative aspect-square w-full">
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
            preserveAspectRatio="none"
          >
            {path.length > 1 && (
              <>
                <polyline
                  points={svgPoints}
                  fill="none"
                  stroke={hitTargetAtEnd ? '#10B981' : '#0EA5E9'}
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.26"
                />
                <polyline
                  points={svgPoints}
                  fill="none"
                  stroke={hitTargetAtEnd ? '#059669' : '#0284C7'}
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}
          </svg>

          <div className="grid grid-cols-5 grid-rows-5 gap-2 w-full h-full relative z-20">
            {puzzle.grid.flat().map((cell) => {
              const key = coordKey(cell);
              const pathIdx = pathIndexMap.get(key);
              const inPath = pathIdx !== undefined;
              const isTip = pathIdx === path.length - 1;
              const isStart = cell.r === puzzle.start.r && cell.c === puzzle.start.c;
              const isEnd = cell.r === puzzle.end.r && cell.c === puzzle.end.c;
              const isHint = hintKeys.has(key) && !inPath;
              const tipCoord = path[path.length - 1];
              const canStep = !solvedResult && !inPath && isAdjacent(tipCoord, cell);

              const baseColor = inPath
                ? hitTargetAtEnd
                  ? 'bg-emerald-500 border-emerald-600 text-white shadow-[0_3px_0_#047857]'
                  : isTip
                    ? 'bg-slate-900 border-slate-900 text-white dark:bg-white dark:border-white dark:text-[#0A0D12] scale-[1.04]'
                    : 'bg-sky-500 border-sky-600 text-white dark:bg-[#2C3A4E] dark:border-[#475569] dark:text-white'
                : isHint
                  ? 'bg-amber-100 border-amber-400 text-amber-800 dark:bg-[#2A2416] dark:border-[#6B5A28] dark:text-amber-300'
                  : cell.kind === 'num'
                    ? `bg-slate-50 border-slate-200 text-slate-900 dark:bg-[#1A222D] dark:border-[#263140] dark:text-slate-100 ${
                        canStep ? 'ring-2 ring-sky-300 dark:ring-slate-500 border-sky-400 dark:border-slate-400' : ''
                      }`
                    : `bg-amber-50/70 border-amber-200 text-amber-700 dark:bg-[#171C24] dark:border-[#263140] dark:text-slate-300 ${
                        canStep ? 'ring-2 ring-amber-300 dark:ring-slate-500 border-amber-400 dark:border-slate-400' : ''
                      }`;

              return (
                <button
                  key={key}
                  type="button"
                  data-maze-rc={key}
                  onPointerDown={(e) => {
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // ignore unsupported
                    }
                    setIsDragging(true);
                    tryStepTo({ r: cell.r, c: cell.c });
                  }}
                  className={`relative rounded-2xl border-2 flex flex-col items-center justify-center transition-all duration-100 min-h-0 min-w-0 ${baseColor}`}
                >
                  {isStart && (
                    <span
                      className={`absolute top-1 left-1.5 flex items-center gap-0.5 text-[8px] font-black uppercase ${
                        inPath ? 'text-sky-200 dark:text-slate-300' : 'text-sky-600 dark:text-slate-300'
                      }`}
                    >
                      <Play className="w-2 h-2 fill-current" />S
                    </span>
                  )}
                  {isEnd && (
                    <span
                      className={`absolute top-1 right-1.5 flex items-center gap-0.5 text-[8px] font-black uppercase ${
                        hitTargetAtEnd ? 'text-emerald-100' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      <Flag className="w-2 h-2 fill-current" />E
                    </span>
                  )}
                  {inPath && !isStart && (
                    <span className="num-mono absolute bottom-0.5 right-1.5 text-[8px] font-bold opacity-80">
                      {pathIdx + 1}
                    </span>
                  )}
                  <span className="num-mono font-extrabold leading-none text-xl sm:text-2xl">
                    {cell.value}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-muted">
        Highlighted rings show valid next steps • Tap or drag from{' '}
        <span className="text-sky-600 dark:text-slate-200 font-bold">S</span> to{' '}
        <span className="text-amber-600 dark:text-amber-400 font-bold">E</span>
      </p>
    </PuzzleShell>
  );
}
