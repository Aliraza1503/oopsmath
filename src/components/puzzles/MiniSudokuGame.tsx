import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Pencil, Undo2 } from 'lucide-react';
import {
  generateDailyMiniSudoku,
  getFeaturedSudokuSize,
  getSudokuConflicts,
  isSudokuSolved,
} from '../../puzzles/miniSudoku';
import { getIstDateKey } from '../../lib/istDate';
import { useStore } from '../../store/useStore';
import { PUZZLE_MAP } from '../../puzzles';
import { PuzzleShell } from './PuzzleShell';
import { sfx } from '../../lib/sound';
import { haptics } from '../../lib/haptics';
import { fireSolveConfetti } from '../../lib/confetti';
import type { DailyPuzzleResult } from '../../types';

function firstEmptyCell(givens: number[][]): [number, number] | null {
  for (let r = 0; r < givens.length; r++) {
    for (let c = 0; c < givens[r].length; c++) {
      if (givens[r][c] === 0) return [r, c];
    }
  }
  return null;
}

export function MiniSudokuGame() {
  const dateKey = getIstDateKey();
  const featuredSize = useMemo(() => getFeaturedSudokuSize(dateKey), [dateKey]);
  const [size, setSize] = useState<4 | 6>(featuredSize);
  const puzzle = useMemo(() => generateDailyMiniSudoku(dateKey, size), [dateKey, size]);

  const completeDailyPuzzle = useStore((s) => s.completeDailyPuzzle);
  const reduceMotion = useStore((s) => s.profile.settings.reduceMotion);
  const initialSavedRef = useRef<DailyPuzzleResult | null>(
    useStore.getState().profile.dailyResults[dateKey]?.sudoku ?? null
  );

  const [grid, setGrid] = useState<number[][]>(() =>
    size === featuredSize && initialSavedRef.current?.solved
      ? puzzle.solution.map((r) => r.slice())
      : puzzle.givens.map((r) => r.slice())
  );
  const [notes, setNotes] = useState<Record<string, number[]>>({});
  const [selected, setSelected] = useState<[number, number] | null>(() =>
    firstEmptyCell(puzzle.givens)
  );
  const [notesMode, setNotesMode] = useState(false);
  const [history, setHistory] = useState<number[][][]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [solvedResult, setSolvedResult] = useState<DailyPuzzleResult | null>(
    size === featuredSize ? initialSavedRef.current : null
  );

  const startRef = useRef<number>(Date.now());
  const mistakesRef = useRef(0);
  const hintsRef = useRef(0);
  mistakesRef.current = mistakes;
  hintsRef.current = hintsUsed;

  // ONLY reset when switching 4x4 <-> 6x6 (NEVER when Zustand `existing` updates on solve!)
  const prevSizeRef = useRef<4 | 6>(size);
  useEffect(() => {
    if (prevSizeRef.current === size) return;
    prevSizeRef.current = size;
    const saved = useStore.getState().profile.dailyResults[dateKey]?.sudoku ?? null;
    const showSaved = size === featuredSize && Boolean(saved?.solved);
    setGrid(
      showSaved ? puzzle.solution.map((r) => r.slice()) : puzzle.givens.map((r) => r.slice())
    );
    setNotes({});
    setHistory([]);
    setSelected(showSaved ? null : firstEmptyCell(puzzle.givens));
    setElapsed(0);
    setMistakes(0);
    setHintsUsed(0);
    setSolvedResult(showSaved ? saved : null);
    startRef.current = Date.now();
  }, [size, puzzle, featuredSize, dateKey]);

  useEffect(() => {
    if (solvedResult) return;
    const t = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 500);
    return () => clearInterval(t);
  }, [solvedResult]);

  const conflicts = useMemo(() => getSudokuConflicts(grid, size), [grid, size]);
  const activeValue = selected ? grid[selected[0]][selected[1]] : 0;

  // Remaining count badge per digit (helps players breeze through Sudoku!)
  const digitCounts = useMemo(() => {
    const counts = Array<number>(size + 1).fill(0);
    grid.forEach((row) => row.forEach((v) => v > 0 && counts[v]++));
    return counts;
  }, [grid, size]);

  const setCellDigit = useCallback(
    (r: number, c: number, digit: number) => {
      if (solvedResult || puzzle.givens[r][c] !== 0) return;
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
        const nextConflicts = getSudokuConflicts(next, size);
        let nextMistakes = mistakesRef.current;
        if (nextConflicts.has(key)) {
          sfx.wrong();
          haptics.wrong();
          nextMistakes += 1;
          setMistakes(nextMistakes);
        } else {
          sfx.select();
          haptics.light();
        }
        if (isSudokuSolved(next, size)) {
          const secs = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
          setElapsed(secs);
          sfx.solve();
          haptics.win();
          fireSolveConfetti(reduceMotion);
          const meta = PUZZLE_MAP.sudoku;
          const res = completeDailyPuzzle(
            'sudoku',
            secs,
            nextMistakes,
            hintsRef.current,
            meta.rewardCoins,
            meta.rewardXp,
            { size }
          );
          setSolvedResult(res);
        }
      } else {
        sfx.tap();
      }
    },
    [solvedResult, puzzle, notesMode, grid, size, completeDailyPuzzle, reduceMotion]
  );

  // Desktop keyboard support (1-6, arrows, backspace, N for notes)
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
          setHintsUsed((h) => h + 1);
          hintsRef.current += 1;
          setNotesMode(false);
          setCellDigit(r, c, puzzle.solution[r][c]);
          return;
        }
      }
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || solvedResult) return;
    sfx.tap();
    setGrid(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
  };

  const handleReset = () => {
    setGrid(puzzle.givens.map((r) => r.slice()));
    setNotes({});
    setHistory([]);
    setSelected(firstEmptyCell(puzzle.givens));
    setElapsed(0);
    setMistakes(0);
    setHintsUsed(0);
    setSolvedResult(null);
    startRef.current = Date.now();
  };

  return (
    <PuzzleShell
      puzzleId="sudoku"
      elapsedSeconds={elapsed}
      mistakes={mistakes}
      hintsUsed={hintsUsed}
      solvedResult={solvedResult}
      onReset={handleReset}
      onHint={handleHint}
      rules={[
        `Fill every row, column, and ${puzzle.boxRows}×${puzzle.boxCols} box with digits 1 through ${size} without repeating.`,
        'Tap a cell (or use arrow keys) and tap a digit below (or press 1–' + size + ' on keyboard).',
        'Toggle Notes (Pencil) mode to jot small candidate numbers inside empty cells.',
        `Today's featured daily grid is ${featuredSize}×${featuredSize} — you can also play the other size anytime!`,
      ]}
      extraHeader={
        <div className="flex items-center justify-center gap-2">
          {([4, 6] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                sfx.tap();
                setSize(s);
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 ${
                size === s
                  ? 'btn-ink border-transparent'
                  : 'bg-surface border-line text-muted hover:text-fg'
              }`}
            >
              <span className="num-mono">
                {s}×{s}
              </span>
              {s === featuredSize && (
                <span
                  className={`text-[9px] uppercase px-1.5 py-0.5 rounded-full font-bold ${
                    size === s
                      ? 'bg-amber-400 text-slate-900'
                      : 'bg-amber-50 text-amber-700 dark:bg-[#232018] dark:text-amber-300'
                  }`}
                >
                  Daily
                </span>
              )}
            </button>
          ))}
        </div>
      }
    >
      {/* Grid */}
      <div className="glass-panel-strong rounded-[28px] p-3.5">
        <div
          className="grid w-full aspect-square rounded-2xl overflow-hidden border-[3px] border-slate-900 dark:border-slate-400"
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {grid.map((row, r) =>
            row.map((val, c) => {
              const key = `${r},${c}`;
              const isGiven = puzzle.givens[r][c] !== 0;
              const isSel = selected?.[0] === r && selected?.[1] === c && !solvedResult;
              const isConflict = conflicts.has(key);
              const isSameVal = activeValue !== 0 && val === activeValue && !isSel;
              const isPeer =
                selected &&
                !isSel &&
                !solvedResult &&
                (selected[0] === r ||
                  selected[1] === c ||
                  (Math.floor(selected[0] / puzzle.boxRows) === Math.floor(r / puzzle.boxRows) &&
                    Math.floor(selected[1] / puzzle.boxCols) === Math.floor(c / puzzle.boxCols)));

              const borderR =
                c === size - 1
                  ? 'border-r-0'
                  : (c + 1) % puzzle.boxCols === 0
                    ? 'border-r-[3px] border-r-slate-900 dark:border-r-slate-400'
                    : 'border-r border-r-slate-200 dark:border-r-[#232D3B]';
              const borderB =
                r === size - 1
                  ? 'border-b-0'
                  : (r + 1) % puzzle.boxRows === 0
                    ? 'border-b-[3px] border-b-slate-900 dark:border-b-slate-400'
                    : 'border-b border-b-slate-200 dark:border-b-[#232D3B]';

              const cellNotes = notes[key] ?? [];

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    sfx.tap();
                    setSelected([r, c]);
                  }}
                  className={`relative flex items-center justify-center min-w-0 min-h-0 ${borderR} ${borderB} transition-colors ${
                    solvedResult
                      ? 'bg-emerald-50 dark:bg-[#121F1A]'
                      : isSel
                        ? 'bg-sky-100 ring-inset ring-2 ring-sky-500 dark:bg-[#232E3E] dark:ring-white'
                        : isConflict
                          ? 'bg-red-50 dark:bg-[#2A1518]'
                          : isSameVal
                            ? 'bg-indigo-50 dark:bg-[#1E2736]'
                            : isPeer
                              ? 'bg-slate-100/80 dark:bg-[#161E29]'
                              : isGiven
                                ? 'bg-slate-50 dark:bg-[#121821]'
                                : 'bg-white dark:bg-[#0F151D]'
                  }`}
                >
                  {val !== 0 ? (
                    <span
                      className={`num-mono font-extrabold ${size === 4 ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'} ${
                        solvedResult
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : isConflict
                            ? 'text-red-600 dark:text-red-400'
                            : isGiven
                              ? 'text-slate-900 dark:text-white'
                              : 'text-sky-600 dark:text-slate-300'
                      }`}
                    >
                      {val}
                    </span>
                  ) : cellNotes.length > 0 ? (
                    <div
                      className={`grid w-full h-full p-0.5 ${
                        size === 4 ? 'grid-cols-2 grid-rows-2' : 'grid-cols-3 grid-rows-2'
                      }`}
                    >
                      {Array.from({ length: size }, (_, i) => i + 1).map((n) => (
                        <span
                          key={n}
                          className="num-mono text-[9px] sm:text-[10px] font-bold text-amber-600 dark:text-amber-300 flex items-center justify-center leading-none"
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

      {/* Tactile Controls & Digit Keycaps */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleUndo}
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

        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: size }, (_, i) => i + 1).map((d) => {
            const left = Math.max(0, size - digitCounts[d]);
            return (
              <button
                key={d}
                type="button"
                disabled={!selected || Boolean(solvedResult)}
                onClick={() => selected && setCellDigit(selected[0], selected[1], d)}
                className={`keycap h-16 rounded-2xl flex flex-col items-center justify-center leading-none disabled:opacity-35 ${
                  left === 0 ? 'opacity-50' : ''
                }`}
              >
                <span className="num-mono text-2xl font-extrabold text-fg">{d}</span>
                <span className="num-mono text-[9px] font-bold text-muted mt-0.5">{left} left</span>
              </button>
            );
          })}
        </div>
      </div>
    </PuzzleShell>
  );
}
