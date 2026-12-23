import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Brain, Check, Eye, Play, RotateCcw } from 'lucide-react';
import { generateDailyMemoryGrid } from '../../puzzles/memoryGrid';
import { getIstDateKey } from '../../lib/istDate';
import { useStore } from '../../store/useStore';
import { PUZZLE_MAP } from '../../puzzles';
import { PuzzleShell } from './PuzzleShell';
import { sfx } from '../../lib/sound';
import { haptics } from '../../lib/haptics';
import { fireSolveConfetti } from '../../lib/confetti';
import type { DailyPuzzleResult } from '../../types';

export function MemoryGridGame() {
  const dateKey = getIstDateKey();
  const puzzle = useMemo(() => generateDailyMemoryGrid(dateKey), [dateKey]);
  const completeDailyPuzzle = useStore((s) => s.completeDailyPuzzle);
  const reduceMotion = useStore((s) => s.profile.settings.reduceMotion);
  const initialSaved = useStore.getState().profile.dailyResults[dateKey]?.memory ?? null;

  const totalStages = puzzle.flashRounds.length + puzzle.sequenceRounds.length;
  const [stageIdx, setStageIdx] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'showing' | 'recall' | 'done'>('ready');
  const [foundIndices, setFoundIndices] = useState<number[]>([]);
  const [wrongTile, setWrongTile] = useState<string | null>(null);
  const [flashPct, setFlashPct] = useState(100);
  const [seqFeedback, setSeqFeedback] = useState<{ chosen: number; correct: boolean } | null>(null);

  const [elapsed, setElapsed] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showSeqHint, setShowSeqHint] = useState(false);
  const [solvedResult, setSolvedResult] = useState<DailyPuzzleResult | null>(initialSaved);

  const startRef = useRef<number>(Date.now());
  const mistakesRef = useRef(0);
  const hintsRef = useRef(0);
  const transitioningRef = useRef(false);
  mistakesRef.current = mistakes;
  hintsRef.current = hintsUsed;

  useEffect(() => {
    if (solvedResult) return;
    const t = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 500);
    return () => clearInterval(t);
  }, [solvedResult]);

  const isFlashStage = stageIdx < puzzle.flashRounds.length;
  const flashRound = isFlashStage ? puzzle.flashRounds[stageIdx] : null;
  const seqRound = !isFlashStage ? puzzle.sequenceRounds[stageIdx - puzzle.flashRounds.length] : null;

  // Countdown flash bar for visual recall rounds
  useEffect(() => {
    if (phase !== 'showing' || !flashRound) return;
    sfx.flash();
    setFlashPct(100);
    const start = Date.now();
    const duration = flashRound.flashMs;
    const id = setInterval(() => {
      const pct = Math.max(0, 100 - ((Date.now() - start) / duration) * 100);
      setFlashPct(pct);
      if (pct <= 0) {
        clearInterval(id);
        setPhase('recall');
      }
    }, 40);
    return () => clearInterval(id);
  }, [phase, flashRound]);

  const finishAll = () => {
    const secs = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
    setElapsed(secs);
    sfx.solve();
    haptics.win();
    fireSolveConfetti(reduceMotion);
    const meta = PUZZLE_MAP.memory;
    const res = completeDailyPuzzle(
      'memory',
      secs,
      mistakesRef.current,
      hintsRef.current,
      meta.rewardCoins,
      meta.rewardXp
    );
    setSolvedResult(res);
    setPhase('done');
  };

  const handleFlashTileTap = (r: number, c: number) => {
    if (!flashRound || phase !== 'recall' || solvedResult || transitioningRef.current) return;
    const tileIdx = flashRound.tiles.findIndex((t) => t.r === r && t.c === c);
    const expectedOrderIdx = foundIndices.length;

    if (tileIdx !== -1 && tileIdx === expectedOrderIdx) {
      sfx.correct();
      haptics.light();
      const next = [...foundIndices, tileIdx];
      setFoundIndices(next);
      if (next.length === flashRound.tiles.length) {
        transitioningRef.current = true;
        setTimeout(() => {
          transitioningRef.current = false;
          setFoundIndices([]);
          setStageIdx((s) => s + 1);
          setPhase('ready');
        }, 460);
      }
    } else if (tileIdx === -1 || !foundIndices.includes(tileIdx)) {
      sfx.wrong();
      haptics.wrong();
      setMistakes((m) => m + 1);
      setWrongTile(`${r},${c}`);
      setTimeout(() => setWrongTile(null), 420);
    }
  };

  const handleSequenceChoice = (opt: number) => {
    if (!seqRound || seqFeedback || solvedResult || transitioningRef.current) return;
    const ok = opt === seqRound.answer;
    setSeqFeedback({ chosen: opt, correct: ok });
    if (ok) {
      sfx.correct();
      haptics.correct();
      transitioningRef.current = true;
      setTimeout(() => {
        transitioningRef.current = false;
        setSeqFeedback(null);
        setShowSeqHint(false);
        if (stageIdx + 1 >= totalStages) {
          finishAll();
        } else {
          setStageIdx((s) => s + 1);
        }
      }, 600);
    } else {
      sfx.wrong();
      haptics.wrong();
      setMistakes((m) => m + 1);
      setTimeout(() => setSeqFeedback(null), 600);
    }
  };

  const handleHint = () => {
    if (solvedResult) return;
    if (isFlashStage && phase === 'recall') {
      setHintsUsed((h) => h + 1);
      setPhase('showing');
    } else if (!isFlashStage) {
      setHintsUsed((h) => h + 1);
      setShowSeqHint(true);
    }
  };

  const handleReset = () => {
    transitioningRef.current = false;
    setStageIdx(0);
    setPhase('ready');
    setFoundIndices([]);
    setWrongTile(null);
    setSeqFeedback(null);
    setShowSeqHint(false);
    setElapsed(0);
    setMistakes(0);
    setHintsUsed(0);
    setSolvedResult(null);
    startRef.current = Date.now();
  };

  return (
    <PuzzleShell
      puzzleId="memory"
      elapsedSeconds={elapsed}
      mistakes={mistakes}
      hintsUsed={hintsUsed}
      solvedResult={solvedResult}
      onReset={handleReset}
      onHint={handleHint}
      hintDisabled={isFlashStage && phase === 'ready'}
      rules={[
        'Complete 5 quick daily rounds: 3 Visual Recall grids followed by 2 Pattern Sequences.',
        'In Visual Recall, numbered tiles flash briefly then hide — tap them in ascending order (smallest → largest).',
        'In Pattern Sequences, spot the math rule and tap the missing next number.',
      ]}
      extraHeader={
        <div className="flex items-center gap-1.5 px-1">
          {Array.from({ length: totalStages }, (_, i) => (
            <div
              key={i}
              className={`h-2 flex-1 rounded-full transition-all ${
                solvedResult || i < stageIdx
                  ? 'bg-emerald-500'
                  : i === stageIdx
                    ? 'bg-teal-500 dark:bg-white'
                    : 'bg-surface-soft'
              }`}
            />
          ))}
        </div>
      }
    >
      {solvedResult ? (
        <div className="glass-panel-strong rounded-[28px] p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-teal-50 text-teal-600 border border-teal-100 dark:bg-[#1C2532] dark:text-white dark:border-[#2B3647] mx-auto flex items-center justify-center">
            <Brain className="w-8 h-8" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-fg">5/5 Brain Workout Cleared!</div>
            <p className="text-xs text-muted mt-1">
              Visual recall + pattern logic complete for today.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="btn-ink h-11 px-6 rounded-full text-sm inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Play Again
          </button>
        </div>
      ) : isFlashStage && flashRound ? (
        <div className="glass-panel-strong rounded-[28px] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-teal-600 dark:text-muted font-bold">
                Round {stageIdx + 1} of {totalStages} • Visual Recall
              </div>
              <h2 className="text-lg font-extrabold text-fg">{flashRound.title}</h2>
            </div>
            <span className="num-mono text-xs font-bold px-3 py-1 rounded-full bg-teal-50 text-teal-700 border border-teal-200 dark:bg-[#1C2532] dark:text-slate-200 dark:border-[#2A3546]">
              {foundIndices.length}/{flashRound.tiles.length}
            </span>
          </div>

          {phase === 'showing' && (
            <div className="h-1.5 w-full rounded-full bg-surface-soft overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-500 to-teal-500 dark:from-white dark:to-slate-400 transition-[width] duration-75"
                style={{ width: `${flashPct}%` }}
              />
            </div>
          )}

          {phase === 'ready' ? (
            <div className="relative aspect-square w-full rounded-2xl overflow-hidden border border-line bg-surface-alt p-4">
              <div
                className="grid gap-2.5 w-full h-full opacity-55"
                style={{
                  gridTemplateColumns: `repeat(${flashRound.gridSize}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${flashRound.gridSize}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: flashRound.gridSize * flashRound.gridSize }, (_, idx) => (
                  <div
                    key={idx}
                    className={`rounded-2xl border ${
                      idx % 3 === 1
                        ? 'bg-teal-100 border-teal-200 dark:bg-[#232D3B] dark:border-[#344256]'
                        : 'bg-surface border-line'
                    }`}
                  />
                ))}
              </div>

              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-white/55 dark:bg-[#131921]/70 backdrop-blur-[2px]">
                <div className="w-14 h-14 rounded-2xl bg-sky-50 text-sky-600 border border-sky-200 dark:bg-[#1C2532] dark:text-white dark:border-[#2B3647] flex items-center justify-center shadow-sm">
                  <Eye className="w-7 h-7" />
                </div>
                <div>
                  <div className="text-base font-extrabold text-fg">
                    Memorize {flashRound.tiles.length} numbers
                  </div>
                  <p className="text-xs text-muted mt-1">
                    Visible for{' '}
                    <span className="num-mono text-amber-700 dark:text-white font-bold">
                      {(flashRound.flashMs / 1000).toFixed(1)}s
                    </span>
                    , then tap smallest → largest!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sfx.tap();
                    setPhase('showing');
                  }}
                  className="btn-ink px-7 h-11 rounded-full text-sm flex items-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Flash Grid
                </button>
              </div>
            </div>
          ) : (
            <div
              className="grid gap-2.5 aspect-square w-full"
              style={{
                gridTemplateColumns: `repeat(${flashRound.gridSize}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${flashRound.gridSize}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: flashRound.gridSize * flashRound.gridSize }, (_, idx) => {
                const r = Math.floor(idx / flashRound.gridSize);
                const c = idx % flashRound.gridSize;
                const tileIdx = flashRound.tiles.findIndex((t) => t.r === r && t.c === c);
                const tile = tileIdx !== -1 ? flashRound.tiles[tileIdx] : null;
                const isFound = tileIdx !== -1 && foundIndices.includes(tileIdx);
                const isWrong = wrongTile === `${r},${c}`;
                const showVal = tile && (phase === 'showing' || isFound);

                return (
                  <motion.button
                    key={`${r}-${c}`}
                    type="button"
                    whileTap={phase === 'recall' ? { scale: 0.92 } : undefined}
                    animate={isWrong ? { x: [-5, 5, -3, 3, 0] } : { x: 0 }}
                    transition={{ duration: 0.25 }}
                    onClick={() => handleFlashTileTap(r, c)}
                    disabled={phase !== 'recall'}
                    className={`w-full h-full min-h-0 min-w-0 rounded-2xl border-2 num-mono text-2xl sm:text-3xl font-extrabold flex items-center justify-center transition-all ${
                      isFound
                        ? 'bg-emerald-500 border-emerald-600 text-white'
                        : showVal
                          ? 'bg-sky-500 border-sky-600 text-white dark:bg-white dark:border-white dark:text-[#0A0D12]'
                          : isWrong
                            ? 'bg-red-100 border-red-400 text-red-600 dark:bg-[#2A1518] dark:border-red-700 dark:text-red-300'
                            : phase === 'recall'
                              ? 'bg-slate-50 border-slate-200 text-transparent dark:bg-[#1B2430] dark:border-[#2C3748] hover:border-slate-400'
                              : 'bg-slate-100 border-slate-200/60 text-transparent dark:bg-[#111720] dark:border-[#1F2937]'
                    }`}
                  >
                    {showVal ? tile.value : ''}
                  </motion.button>
                );
              })}
            </div>
          )}

          {phase === 'recall' && (
            <div className="text-center text-xs font-semibold text-muted">
              Tap next smallest tile:{' '}
              <span className="num-mono text-sky-600 dark:text-white font-extrabold">
                #{foundIndices.length + 1} of {flashRound.tiles.length}
              </span>
            </div>
          )}
        </div>
      ) : seqRound ? (
        <div className="glass-panel-strong rounded-[28px] p-5 space-y-5">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-emerald-600 dark:text-muted font-bold">
              Round {stageIdx + 1} of {totalStages} • Pattern Sequence
            </div>
            <h2 className="text-lg font-extrabold text-fg mt-0.5">{seqRound.title}</h2>
            <p className="text-xs text-muted">Spot the pattern and pick the next number.</p>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {seqRound.terms.map((t, i) => (
              <div
                key={i}
                className="h-14 rounded-2xl bg-surface-alt border border-line num-mono text-lg font-extrabold text-fg flex items-center justify-center"
              >
                {t}
              </div>
            ))}
            <div className="h-14 rounded-2xl bg-accent-soft border-2 border-dashed border-sky-400 dark:border-slate-400 num-mono text-xl font-extrabold text-sky-600 dark:text-white flex items-center justify-center">
              {seqFeedback?.correct ? seqRound.answer : '?'}
            </div>
          </div>

          {showSeqHint && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 dark:bg-[#232018] dark:border-[#3D3520] px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300 font-semibold">
              Rule hint: {seqRound.ruleHint}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {seqRound.options.map((opt) => {
              const isChosen = seqFeedback?.chosen === opt;
              const isOk = isChosen && seqFeedback.correct;
              const isBad = isChosen && !seqFeedback.correct;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleSequenceChoice(opt)}
                  className={`h-14 rounded-2xl num-mono text-2xl font-extrabold flex items-center justify-center gap-2 transition ${
                    isOk
                      ? 'btn-emerald'
                      : isBad
                        ? 'bg-red-100 border-2 border-red-400 text-red-600'
                        : 'keycap'
                  }`}
                >
                  {opt}
                  {isOk && <Check className="w-5 h-5 stroke-[3]" />}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </PuzzleShell>
  );
}
