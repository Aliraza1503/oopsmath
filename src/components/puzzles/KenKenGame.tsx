import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Pencil, Undo2 } from 'lucide-react';
import {
  evaluateCageStatus,
  generateDailyKenKen,
  getKenKenRowColConflicts,
  isKenKenSolved,
} from '../../puzzles/kenKen';
import { getIstDateKey } from '../../lib/istDate';
import { useStore } from '../../store/useStore';
import { PUZZLE_MAP } from '../../puzzles';
import { PuzzleShell } from './PuzzleShell';
import { sfx } from '../../lib/sound';
import { haptics } from '../../lib/haptics';
import { fireSolveConfetti } from '../../lib/confetti';
import type { DailyPuzzleResult } from '../../types';

// 6 soft pastel editorial cage tints (zero pink!) so neighboring cages pop cleanly on white cards
const CAGE_TINTS = [
  'bg-sky-50 dark:bg-[#131C26]',
  'bg-amber-50 dark:bg-[#1C1A15]',
  'bg-emerald-50 dark:bg-[#121D19]',
  'bg-indigo-50 dark:bg-[#171A26]',
  'bg-teal-50 dark:bg-[#121C1E]',
  'bg-orange-50 dark:bg-[#1D1814]',
];

const CAGE_CLUE_COLORS = [
  'text-sky-700 dark:text-slate-300',
  'text-amber-700 dark:text-amber-300',
  'text-emerald-700 dark:text-emerald-300',
  'text-indigo-700 dark:text-slate-300',
  'text-teal-700 dark:text-teal-300',
  'text-orange-700 dark:text-orange-300',
];

export function KenKenGame() {
  const dateKey = getIstDateKey();
  const puzzle = useMemo(() => generateDailyKenKen(dateKey, 4), [dateKey]);
  const size = puzzle.size;

  const completeDailyPuzzle = useStore((s) => s.completeDailyPuzzle);
  const reduceMotion = useStore((s) => s.profile.settings.reduceMotion);
  const initialSaved = useStore.getState().profile.dailyResults[dateKey]?.kenken ?? null;

  const [grid, setGrid] = useState<number[][]>(() =>
    initialSaved?.solved
      ? puzzle.solution.map((r) => r.slice())
      : Array.from({ length: size }, () => Array(size).fill(0))
  );
  const [notes, setNotes] = useState<Record<string, number[]>>({});
  const [selected, setSelected] = useState<[number, number] | null>(
    initialSaved?.solved ? null : [0, 0]
  );
  const [notesMode, setNotesMode] = useState(false);
  const [history, setHistory] = useState<number[][][]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [solvedResult, setSolvedResult] = useState<DailyPuzzleResult | null>(initialSaved);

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

  // Greedy graph coloring so neighboring cages use distinct vibrant tints!
  const cageColorIndex = useMemo(() => {
    const colors: number[] = Array(puzzle.cages.length).fill(-1);
    const dirs = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ];
    puzzle.cages.forEach((cage) => {
      const neighborColors = new Set<number>();
      cage.cells.forEach(([r, c]) => {
        dirs.forEach(([dr, dc]) => {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
            const nid = puzzle.cageIdGrid[nr][nc];
            if (nid !== cage.id && colors[nid] !== -1) neighborColors.add(colors[nid]);
          }
        });
      });
      for (let i = 0; i < CAGE_TINTS.length; i++) {
        if (!neighborColors.has(i)) {
          colors[cage.id] = i;
          break;
        }
      }
      if (colors[cage.id] === -1) colors[cage.id] = cage.id % CAGE_TINTS.length;
    });
    return colors;
  }, [puzzle, size]);

  const conflicts = useMemo(() => getKenKenRowColConflicts(grid, size), [grid, size]);

  const cageStatuses = useMemo(
    () => puzzle.cages.map((cage) => evaluateCageStatus(grid, cage)),
    [grid, puzzle.cages]
  );

  const cageAnchorMap = useMemo(() => {
    const map = new Map<string, { label: string; cageId: number }>();
    puzzle.cages.forEach((c) => {
      const [ar, ac] = c.cells[0];
      map.set(`${ar},${ac}`, { label: c.clueLabel, cageId: c.id });
    });
    return map;
  }, [puzzle.cages]);

  const setCellDigit = useCallback(
    (r: number, c: number, digit: number) => {
      if (solvedResult) return;
      const key = `${r},${c}`;

      if (notesMode && digit !== 0) {
        sfx.tap();
        setNotes((prev) => {
          const cur = prev[key] ?? [];
          const next = cur.includes(digit) ? cur.filter((x) => x !== digit) : [...cur, digit].sort();
          return { ...prev, [key]: next };
        });
        return;
      }

      setHistory((h) => [...h.slice(-25), grid.map((row) => row.slice())]);
      const next = grid.map((row) => row.slice());
      next[r][c] = digit;
      setGrid(next);

      if (digit !== 0) {
        setNotes((prev) => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
        const nextConflicts = getKenKenRowColConflicts(next, size);
        const cage = puzzle.cages[puzzle.cageIdGrid[r][c]];
        const cageSt = evaluateCageStatus(next, cage);
        let nextMistakes = mistakesRef.current;

        if (nextConflicts.has(key) || cageSt === 'wrong') {
          sfx.wrong();
          haptics.wrong();
          nextMistakes += 1;
          setMistakes(nextMistakes);
        } else if (cageSt === 'correct') {
          sfx.correct();
          haptics.correct();
        } else {
          sfx.select();
          haptics.light();
        }

        if (isKenKenSolved(next, puzzle)) {
          const secs = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
          setElapsed(secs);
          sfx.solve();
          haptics.win();
          fireSolveConfetti(reduceMotion);
          const meta = PUZZLE_MAP.kenken;
          const res = completeDailyPuzzle(
            'kenken',
            secs,
            nextMistakes,
            hintsRef.current,
            meta.rewardCoins,
            meta.rewardXp
          );
          setSolvedResult(res);
        }
      } else {
        sfx.tap();
      }
    },
    [solvedResult, notesMode, grid, size, puzzle, completeDailyPuzzle, reduceMotion]
  );

  // Desktop keyboard support (1-4, arrows, backspace, N for notes)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (solvedResult) return;
      if (e.key === 'n' || e.key === 'N') {
        setNotesMode((n) => !n);
        return;
      }
      if (!selected) return;
      const [r, c] = selected;
      if (e.key >= '1' && Number(e.key) <= size) {
        setCellDigit(r, c, Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        setCellDigit(r, c, 0);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelected([Math.max(0, r - 1), c]);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelected([Math.min(size - 1, r + 1), c]);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelected([r, Math.max(0, c - 1)]);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelected([r, Math.min(size - 1, c + 1)]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, size, solvedResult, setCellDigit]);

  const handleHint = () => {
    if (solvedResult) return;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] !== puzzle.solution[r][c]) {
          setSelected([r, c]);
          setNotesMode(false);
          setHintsUsed((h) => h + 1);
          hintsRef.current += 1;
          setCellDigit(r, c, puzzle.solution[r][c]);
          return;
        }
      }
    }
  };

  const handleReset = () => {
    setGrid(Array.from({ length: size }, () => Array(size).fill(0)));
    setNotes({});
    setHistory([]);
    setSelected([0, 0]);
    setElapsed(0);
    setMistakes(0);
    setHintsUsed(0);
    setSolvedResult(null);
    startRef.current = Date.now();
  };

  const selectedCageId = selected ? puzzle.cageIdGrid[selected[0]][selected[1]] : -1;

  return (
    <PuzzleShell
      puzzleId="kenken"
      elapsedSeconds={elapsed}
      mistakes={mistakes}
      hintsUsed={hintsUsed}
      solvedResult={solvedResult}
      onReset={handleReset}
      onHint={handleHint}
      rules={[
        `Fill every cell with 1–${size}. No number may repeat in any row or column.`,
        'Color-coded groups with thick white walls are Cages. Each cage shows a target and operator (+, −, ×, ÷).',
        'A single-cell cage equals that exact number (freebie!).',
        'Cages glow Emerald when solved correctly or Coral if they miss the target.',
      ]}
    >
      <div className="glass-panel-strong rounded-[28px] p-3.5">
        <div
          className="grid w-full aspect-square rounded-2xl overflow-hidden border-[3px] border-slate-900 dark:border-slate-300"
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {grid.map((row, r) =>
            row.map((val, c) => {
              const key = `${r},${c}`;
              const cageId = puzzle.cageIdGrid[r][c];
              const colorIdx = cageColorIndex[cageId];
              const cageStatus = cageStatuses[cageId];
              const anchor = cageAnchorMap.get(key);
              const isSel = selected?.[0] === r && selected?.[1] === c && !solvedResult;
              const inSelCage = cageId === selectedCageId && !isSel && !solvedResult;
              const isConflict = conflicts.has(key);

              const topSame = r > 0 && puzzle.cageIdGrid[r - 1][c] === cageId;
              const leftSame = c > 0 && puzzle.cageIdGrid[r][c - 1] === cageId;

              const bTop =
                r === 0
                  ? 'border-t-0'
                  : topSame
                    ? 'border-t border-dashed border-t-slate-400/45 dark:border-t-slate-600/50'
                    : 'border-t-[3px] border-t-slate-900 dark:border-t-slate-300';
              const bLeft =
                c === 0
                  ? 'border-l-0'
                  : leftSame
                    ? 'border-l border-dashed border-l-slate-400/45 dark:border-l-slate-600/50'
                    : 'border-l-[3px] border-l-slate-900 dark:border-l-slate-300';

              const bg = isSel
                ? 'bg-sky-200/80 ring-inset ring-2 ring-sky-600 dark:bg-[#232E3E] dark:ring-white'
                : isConflict || cageStatus === 'wrong'
                  ? 'bg-red-100 dark:bg-[#2A1518]'
                  : cageStatus === 'correct'
                    ? 'bg-emerald-100 dark:bg-[#12241C]'
                    : inSelCage
                      ? `${CAGE_TINTS[colorIdx]} brightness-95 dark:brightness-125`
                      : CAGE_TINTS[colorIdx];

              const cellNotes = notes[key] ?? [];

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    sfx.tap();
                    setSelected([r, c]);
                  }}
                  className={`relative flex items-center justify-center min-w-0 min-h-0 ${bTop} ${bLeft} ${bg} transition-colors`}
                >
                  {anchor && (
                    <span
                      className={`num-mono absolute top-1 left-1.5 text-[11px] sm:text-xs font-extrabold leading-none ${
                        cageStatus === 'correct'
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : cageStatus === 'wrong'
                            ? 'text-red-600 dark:text-red-400'
                            : CAGE_CLUE_COLORS[colorIdx]
                      }`}
                    >
                      {anchor.label}
                    </span>
                  )}

                  {val !== 0 ? (
                    <span
                      className={`num-mono text-2xl sm:text-3xl font-extrabold mt-1.5 ${
                        isConflict || cageStatus === 'wrong'
                          ? 'text-red-600 dark:text-red-400'
                          : cageStatus === 'correct'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-fg'
                      }`}
                    >
                      {val}
                    </span>
                  ) : cellNotes.length > 0 ? (
                    <div className="grid grid-cols-2 grid-rows-2 w-full h-full pt-4 px-1 pb-1">
                      {[1, 2, 3, 4].map((n) => (
                        <span
                          key={n}
                          className="num-mono text-[9px] font-bold text-amber-700 dark:text-amber-300 flex items-center justify-center leading-none"
                        >
                          {cellNotes.includes(n) ? n : ''}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Controls & Tactile Digit Keycaps */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              if (!history.length || solvedResult) return;
              sfx.tap();
              setGrid(history[history.length - 1]);
              setHistory((h) => h.slice(0, -1));
            }}
            disabled={history.length === 0 || Boolean(solvedResult)}
            className="btn-secondary h-10 rounded-full text-xs flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <Undo2 className="w-4 h-4" />
            Undo
          </button>
          <button
            type="button"
            onClick={() => selected && setCellDigit(selected[0], selected[1], 0)}
            disabled={!selected || Boolean(solvedResult)}
            className="btn-secondary h-10 rounded-full text-xs flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <Eraser className="w-4 h-4 text-red-500 dark:text-red-400" />
            Erase
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              setNotesMode((n) => !n);
            }}
            className={`h-10 rounded-full text-xs font-bold border flex items-center justify-center gap-1.5 transition ${
              notesMode ? 'btn-amber' : 'btn-secondary'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            Notes {notesMode ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2.5">
          {[1, 2, 3, 4].map((d) => (
            <button
              key={d}
              type="button"
              disabled={!selected || Boolean(solvedResult)}
              onClick={() => selected && setCellDigit(selected[0], selected[1], d)}
              className="keycap h-14 rounded-2xl num-mono text-2xl font-extrabold text-fg disabled:opacity-35"
            >
              {d}
            </button>
          ))}
        </div>
      </div>
    </PuzzleShell>
  );
}
