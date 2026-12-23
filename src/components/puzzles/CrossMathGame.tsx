import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { evaluateCrossLine, generateDailyCrossMath } from '../../puzzles/crossMath';
import { getIstDateKey } from '../../lib/istDate';
import { useStore } from '../../store/useStore';
import { PUZZLE_MAP } from '../../puzzles';
import { PuzzleShell } from './PuzzleShell';
import { sfx } from '../../lib/sound';
import { haptics } from '../../lib/haptics';
import { fireSolveConfetti } from '../../lib/confetti';
import type { DailyPuzzleResult } from '../../types';

interface CellPlacement {
  value: number;
  bankIdx: number;
}

function buildSolvedPlacements(
  givens: (number | null)[][],
  solution: number[][],
  bank: number[]
): Record<string, CellPlacement> {
  const used = new Set<number>();
  const map: Record<string, CellPlacement> = {};
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (givens[r][c] !== null) continue;
      const val = solution[r][c];
      const idx = bank.findIndex((b, i) => b === val && !used.has(i));
      if (idx !== -1) {
        used.add(idx);
        map[`${r},${c}`] = { value: val, bankIdx: idx };
      }
    }
  }
  return map;
}

export function CrossMathGame() {
  const dateKey = getIstDateKey();
  const puzzle = useMemo(() => generateDailyCrossMath(dateKey), [dateKey]);
  const completeDailyPuzzle = useStore((s) => s.completeDailyPuzzle);
  const reduceMotion = useStore((s) => s.profile.settings.reduceMotion);
  const existing = useStore.getState().profile.dailyResults[dateKey]?.cross ?? null;

  const [placed, setPlaced] = useState<Record<string, CellPlacement>>(() =>
    existing?.solved ? buildSolvedPlacements(puzzle.givens, puzzle.solution, puzzle.bank) : {}
  );
  const [selectedBankIdx, setSelectedBankIdx] = useState<number | null>(null);
  const [selectedCell, setSelectedCell] = useState<string | null>(() => {
    if (existing?.solved) return null;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (puzzle.givens[r][c] === null) return `${r},${c}`;
      }
    }
    return null;
  });
  const [elapsed, setElapsed] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [solvedResult, setSolvedResult] = useState<DailyPuzzleResult | null>(existing);
  const [shakeBoard, setShakeBoard] = useState(false);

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

  const usedBankIndices = useMemo(
    () => new Set(Object.values(placed).map((p) => p.bankIdx)),
    [placed]
  );

  const board: (number | null)[][] = useMemo(() => {
    return [0, 1, 2].map((r) =>
      [0, 1, 2].map((c) => {
        if (puzzle.givens[r][c] !== null) return puzzle.givens[r][c];
        return placed[`${r},${c}`]?.value ?? null;
      })
    );
  }, [puzzle.givens, placed]);

  const rowStatuses = useMemo(
    () => [0, 1, 2].map((r) => evaluateCrossLine(board[r], puzzle.rowOps[r], puzzle.rowTargets[r])),
    [board, puzzle]
  );
  const colStatuses = useMemo(
    () =>
      [0, 1, 2].map((c) =>
        evaluateCrossLine([board[0][c], board[1][c], board[2][c]], puzzle.colOps[c], puzzle.colTargets[c])
      ),
    [board, puzzle]
  );

  const findNextEmptyCell = useCallback(
    (nextPlaced: Record<string, CellPlacement>): string | null => {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const k = `${r},${c}`;
          if (puzzle.givens[r][c] === null && !nextPlaced[k]) return k;
        }
      }
      return null;
    },
    [puzzle.givens]
  );

  const checkComplete = useCallback(
    (nextPlaced: Record<string, CellPlacement>) => {
      const nextBoard: (number | null)[][] = [0, 1, 2].map((r) =>
        [0, 1, 2].map((c) =>
          puzzle.givens[r][c] !== null ? puzzle.givens[r][c] : (nextPlaced[`${r},${c}`]?.value ?? null)
        )
      );
      if (!nextBoard.flat().every((v) => v !== null)) return;

      const allRowsOk = [0, 1, 2].every(
        (r) => evaluateCrossLine(nextBoard[r], puzzle.rowOps[r], puzzle.rowTargets[r]) === 'correct'
      );
      const allColsOk = [0, 1, 2].every(
        (c) =>
          evaluateCrossLine(
            [nextBoard[0][c], nextBoard[1][c], nextBoard[2][c]],
            puzzle.colOps[c],
            puzzle.colTargets[c]
          ) === 'correct'
      );

      if (allRowsOk && allColsOk) {
        const secs = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
        setElapsed(secs);
        sfx.solve();
        haptics.win();
        fireSolveConfetti(reduceMotion);
        const meta = PUZZLE_MAP.cross;
        const res = completeDailyPuzzle(
          'cross',
          secs,
          mistakesRef.current,
          hintsRef.current,
          meta.rewardCoins,
          meta.rewardXp
        );
        setSolvedResult(res);
      } else {
        sfx.wrong();
        haptics.wrong();
        setMistakes((m) => m + 1);
        setShakeBoard(true);
        setTimeout(() => setShakeBoard(false), 380);
      }
    },
    [puzzle, completeDailyPuzzle, reduceMotion]
  );

  const placeBankTileInCell = useCallback(
    (bankIdx: number, r: number, c: number) => {
      if (solvedResult || puzzle.givens[r][c] !== null) return;
      const key = `${r},${c}`;
      const next: Record<string, CellPlacement> = { ...placed };
      for (const k of Object.keys(next)) {
        if (next[k].bankIdx === bankIdx) delete next[k];
      }
      next[key] = { value: puzzle.bank[bankIdx], bankIdx };
      setPlaced(next);
      setSelectedBankIdx(null);
      setSelectedCell(findNextEmptyCell(next));
      sfx.select();
      haptics.light();
      checkComplete(next);
    },
    [solvedResult, puzzle, placed, findNextEmptyCell, checkComplete]
  );

  const handleCellClick = (r: number, c: number) => {
    if (solvedResult || puzzle.givens[r][c] !== null) return;
    const key = `${r},${c}`;
    if (selectedBankIdx !== null) {
      placeBankTileInCell(selectedBankIdx, r, c);
      return;
    }
    if (placed[key]) {
      // Remove back to bank cleanly
      const next = { ...placed };
      delete next[key];
      setPlaced(next);
      setSelectedCell(key);
      sfx.tap();
      return;
    }
    sfx.tap();
    setSelectedCell(key);
  };

  const handleBankClick = (idx: number) => {
    if (solvedResult || usedBankIndices.has(idx)) return;
    if (selectedCell) {
      const [r, c] = selectedCell.split(',').map(Number);
      placeBankTileInCell(idx, r, c);
      return;
    }
    sfx.tap();
    setSelectedBankIdx(selectedBankIdx === idx ? null : idx);
  };

  const handleHint = () => {
    if (solvedResult) return;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (puzzle.givens[r][c] !== null) continue;
        const key = `${r},${c}`;
        const targetVal = puzzle.solution[r][c];
        if (placed[key]?.value !== targetVal) {
          const bankIdx = puzzle.bank.findIndex(
            (v, i) =>
              v === targetVal &&
              !Object.entries(placed).some(([pk, pv]) => pk !== key && pv.bankIdx === i)
          );
          if (bankIdx !== -1) {
            setHintsUsed((h) => h + 1);
            placeBankTileInCell(bankIdx, r, c);
            return;
          }
        }
      }
    }
  };

  const handleReset = () => {
    setPlaced({});
    setSelectedBankIdx(null);
    setSelectedCell(findNextEmptyCell({}));
    setSolvedResult(null);
    setElapsed(0);
    setMistakes(0);
    setHintsUsed(0);
    startRef.current = Date.now();
  };

  const targetClass = (st: 'incomplete' | 'correct' | 'wrong') =>
    st === 'correct'
      ? 'bg-emerald-500 border-emerald-600 text-white dark:bg-emerald-500 dark:text-[#062118]'
      : st === 'wrong'
        ? 'bg-red-500 border-red-600 text-white'
        : 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-[#1D1B15] dark:border-[#3A321F] dark:text-amber-300';

  // Build explicit 7-row x 7-column grid (no CSS `contents`!) so rendering is 100% identical on every browser
  const renderGridItems = () => {
    const nodes: React.ReactNode[] = [];
    for (let gr = 0; gr < 7; gr++) {
      for (let gc = 0; gc < 7; gc++) {
        const key = `${gr}-${gc}`;
        const isNumRow = gr % 2 === 0 && gr <= 4;
        const isNumCol = gc % 2 === 0 && gc <= 4;
        const r = gr / 2;
        const c = gc / 2;

        if (isNumRow && isNumCol) {
          const given = puzzle.givens[r][c];
          const ck = `${r},${c}`;
          const cellVal = given ?? placed[ck]?.value ?? null;
          const isSelected = selectedCell === ck && !solvedResult;
          const rowOk = rowStatuses[r] === 'correct';
          const colOk = colStatuses[c] === 'correct';
          const bothWrong = rowStatuses[r] === 'wrong' || colStatuses[c] === 'wrong';

          nodes.push(
            <button
              key={key}
              type="button"
              onClick={() => handleCellClick(r, c)}
              onDragOver={(e) => {
                if (given === null) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                const bIdx = Number(e.dataTransfer.getData('text/plain'));
                if (!Number.isNaN(bIdx)) placeBankTileInCell(bIdx, r, c);
              }}
              className={`w-full aspect-square rounded-2xl border-2 num-mono text-xl sm:text-2xl font-black flex items-center justify-center transition-all min-w-0 min-h-0 ${
                given !== null
                  ? rowOk && colOk
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-700 dark:bg-[#121F1A] dark:border-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 border-slate-200 text-slate-700 dark:bg-[#1B2430] dark:border-[#2A3546] dark:text-slate-200'
                  : isSelected
                    ? 'bg-sky-50 border-sky-500 text-slate-900 dark:bg-[#232D3B] dark:border-white dark:text-white scale-[1.03]'
                    : cellVal !== null
                      ? rowOk && colOk
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-700 dark:bg-[#121F1A] dark:border-emerald-600 dark:text-emerald-300'
                        : bothWrong
                          ? 'bg-red-50 border-red-400 text-red-600 dark:bg-[#231416] dark:border-red-700 dark:text-red-300'
                          : 'bg-white border-sky-400 text-sky-700 dark:bg-[#161D26] dark:border-slate-400 dark:text-white'
                      : 'bg-slate-50 border-dashed border-slate-300 text-subtle dark:bg-[#111720] dark:border-[#2C3748] hover:border-sky-400'
              }`}
            >
              {cellVal ?? ''}
            </button>
          );
        } else if (isNumRow && gc === 1) {
          nodes.push(
            <div key={key} className="flex items-center justify-center num-mono text-base sm:text-lg font-black text-amber-600">
              {puzzle.rowOps[r][0]}
            </div>
          );
        } else if (isNumRow && gc === 3) {
          nodes.push(
            <div key={key} className="flex items-center justify-center num-mono text-base sm:text-lg font-black text-amber-600">
              {puzzle.rowOps[r][1]}
            </div>
          );
        } else if (isNumRow && gc === 5) {
          nodes.push(
            <div key={key} className="flex items-center justify-center num-mono text-base font-bold text-slate-400">
              =
            </div>
          );
        } else if (isNumRow && gc === 6) {
          const st = rowStatuses[r];
          nodes.push(
            <div
              key={key}
              className={`w-full aspect-square rounded-2xl border-2 num-mono text-base sm:text-lg font-black flex flex-col items-center justify-center leading-none transition-all ${targetClass(
                st
              )}`}
            >
              <span>{puzzle.rowTargets[r]}</span>
              {st === 'correct' && <Check className="w-3 h-3 mt-0.5 stroke-[3]" />}
            </div>
          );
        } else if (gr === 1 && isNumCol) {
          nodes.push(
            <div key={key} className="flex items-center justify-center num-mono text-base sm:text-lg font-black text-amber-600 h-5">
              {puzzle.colOps[c][0]}
            </div>
          );
        } else if (gr === 3 && isNumCol) {
          nodes.push(
            <div key={key} className="flex items-center justify-center num-mono text-base sm:text-lg font-black text-amber-600 h-5">
              {puzzle.colOps[c][1]}
            </div>
          );
        } else if (gr === 5 && isNumCol) {
          nodes.push(
            <div key={key} className="flex items-center justify-center num-mono text-sm font-bold text-slate-400 h-4">
              =
            </div>
          );
        } else if (gr === 6 && isNumCol) {
          const st = colStatuses[c];
          nodes.push(
            <div
              key={key}
              className={`w-full aspect-square rounded-2xl border-2 num-mono text-base sm:text-lg font-black flex flex-col items-center justify-center leading-none transition-all ${targetClass(
                st
              )}`}
            >
              <span>{puzzle.colTargets[c]}</span>
              {st === 'correct' && <Check className="w-3 h-3 mt-0.5 stroke-[3]" />}
            </div>
          );
        } else if (gr === 6 && gc === 6) {
          nodes.push(
            <div key={key} className="flex items-center justify-center text-[9px] font-bold uppercase tracking-wider text-slate-400 text-center leading-tight">
              BODMAS
            </div>
          );
        } else {
          nodes.push(<div key={key} />);
        }
      }
    }
    return nodes;
  };

  return (
    <PuzzleShell
      puzzleId="cross"
      elapsedSeconds={elapsed}
      mistakes={mistakes}
      hintsUsed={hintsUsed}
      solvedResult={solvedResult}
      onReset={handleReset}
      onHint={handleHint}
      rules={[
        'Place every number from the bank into the blank cells so all 3 rows and 3 columns equal their targets.',
        'Uses BODMAS / PEMDAS: multiply (×) and divide (÷) are evaluated BEFORE add (+) and subtract (−).',
        'Tap a number from the bank to fill the highlighted cell, tap any placed cell to send it back, or drag & drop on desktop.',
        'Correct rows and columns light up Emerald with a checkmark in real time!',
      ]}
    >
      {/* 3x3 Cross Math Board (Explicit 7x7 Grid — rock solid across every browser) */}
      <div
        className={`glass-panel-strong rounded-3xl p-3 sm:p-4 transition-transform ${
          shakeBoard ? 'animate-pulse ring-2 ring-red-500' : ''
        }`}
      >
        <div
          className="grid gap-1.5 items-center"
          style={{
            gridTemplateColumns:
              'minmax(0,1fr) 18px minmax(0,1fr) 18px minmax(0,1fr) 16px minmax(0,1fr)',
          }}
        >
          {renderGridItems()}
        </div>
      </div>

      {/* Tactile Number Bank */}
      <div className="glass-panel rounded-[24px] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] uppercase tracking-wider font-bold text-muted">
            Number Bank
          </span>
          <span className="num-mono text-xs font-bold text-sky-600 dark:text-slate-300">
            {puzzle.bank.length - usedBankIndices.size} remaining
          </span>
        </div>
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${puzzle.bank.length}, minmax(0, 1fr))` }}
        >
          {puzzle.bank.map((val, idx) => {
            const used = usedBankIndices.has(idx);
            const selected = selectedBankIdx === idx;
            return (
              <button
                key={`bank-${idx}-${val}`}
                type="button"
                draggable={!used && !solvedResult}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', String(idx));
                  setSelectedBankIdx(idx);
                }}
                onClick={() => handleBankClick(idx)}
                disabled={used || Boolean(solvedResult)}
                className={`aspect-square rounded-2xl num-mono text-xl sm:text-2xl font-black flex items-center justify-center transition-all ${
                  used
                    ? 'bg-surface-soft border border-line text-subtle/40 cursor-default'
                    : selected
                      ? 'btn-ink scale-105'
                      : 'keycap cursor-grab'
                }`}
              >
                {val}
              </button>
            );
          })}
        </div>
        <p className="text-center text-[11px] text-muted">
          Tap a number to drop it into the highlighted tile • Tap a filled tile to return it
        </p>
      </div>
    </PuzzleShell>
  );
}
