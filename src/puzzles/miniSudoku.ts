import { SeededRng } from '../lib/prng';
import { getDailyPuzzleNumber } from '../lib/istDate';

export interface MiniSudokuPuzzle {
  dateKey: string;
  size: 4 | 6;
  boxRows: number;
  boxCols: number;
  givens: number[][]; // 0 represents empty cell
  solution: number[][];
  isVerifiedUnique: boolean;
}

function isValidPlacement(
  grid: number[][],
  size: number,
  boxRows: number,
  boxCols: number,
  row: number,
  col: number,
  val: number
): boolean {
  for (let i = 0; i < size; i++) {
    if (grid[row][i] === val) return false;
    if (grid[i][col] === val) return false;
  }
  const br = Math.floor(row / boxRows) * boxRows;
  const bc = Math.floor(col / boxCols) * boxCols;
  for (let r = br; r < br + boxRows; r++) {
    for (let c = bc; c < bc + boxCols; c++) {
      if (grid[r][c] === val) return false;
    }
  }
  return true;
}

function solveCount(
  grid: number[][],
  size: number,
  boxRows: number,
  boxCols: number,
  limit = 2
): number {
  let bestR = -1;
  let bestC = -1;
  let bestCandidates: number[] | null = null;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] !== 0) continue;
      const cands: number[] = [];
      for (let v = 1; v <= size; v++) {
        if (isValidPlacement(grid, size, boxRows, boxCols, r, c, v)) {
          cands.push(v);
        }
      }
      if (cands.length === 0) return 0;
      if (bestCandidates === null || cands.length < bestCandidates.length) {
        bestCandidates = cands;
        bestR = r;
        bestC = c;
        if (cands.length === 1) break;
      }
    }
    if (bestCandidates && bestCandidates.length === 1) break;
  }

  if (bestR === -1 || bestCandidates === null) return 1;

  let count = 0;
  for (const v of bestCandidates) {
    grid[bestR][bestC] = v;
    count += solveCount(grid, size, boxRows, boxCols, limit - count);
    grid[bestR][bestC] = 0;
    if (count >= limit) break;
  }
  return count;
}

function fillFullGrid(
  grid: number[][],
  size: number,
  boxRows: number,
  boxCols: number,
  rng: SeededRng
): boolean {
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] !== 0) continue;
      const nums = Array.from({ length: size }, (_, i) => i + 1);
      const shuffled = rng.shuffle(nums);
      for (const v of shuffled) {
        if (isValidPlacement(grid, size, boxRows, boxCols, r, c, v)) {
          grid[r][c] = v;
          if (fillFullGrid(grid, size, boxRows, boxCols, rng)) return true;
          grid[r][c] = 0;
        }
      }
      return false;
    }
  }
  return true;
}

export function getFeaturedSudokuSize(dateKey: string): 4 | 6 {
  return getDailyPuzzleNumber(dateKey) % 2 === 0 ? 6 : 4;
}

export function getSudokuConflicts(
  grid: number[][],
  size: 4 | 6
): Set<string> {
  const boxRows = 2;
  const boxCols = size === 4 ? 2 : 3;
  const conflicts = new Set<string>();

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const val = grid[r][c];
      if (val === 0) continue;
      for (let i = 0; i < size; i++) {
        if (i !== c && grid[r][i] === val) {
          conflicts.add(`${r},${c}`);
          conflicts.add(`${r},${i}`);
        }
        if (i !== r && grid[i][c] === val) {
          conflicts.add(`${r},${c}`);
          conflicts.add(`${i},${c}`);
        }
      }
      const br = Math.floor(r / boxRows) * boxRows;
      const bc = Math.floor(c / boxCols) * boxCols;
      for (let rr = br; rr < br + boxRows; rr++) {
        for (let cc = bc; cc < bc + boxCols; cc++) {
          if ((rr !== r || cc !== c) && grid[rr][cc] === val) {
            conflicts.add(`${r},${c}`);
            conflicts.add(`${rr},${cc}`);
          }
        }
      }
    }
  }
  return conflicts;
}

export function isSudokuSolved(grid: number[][], size: 4 | 6): boolean {
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === 0) return false;
    }
  }
  return getSudokuConflicts(grid, size).size === 0;
}

export function generateDailyMiniSudoku(dateKey: string, forcedSize?: 4 | 6): MiniSudokuPuzzle {
  const size: 4 | 6 = forcedSize ?? getFeaturedSudokuSize(dateKey);
  const boxRows = 2;
  const boxCols = size === 4 ? 2 : 3;
  const rng = new SeededRng(`oopsmath-sudoku-${dateKey}-${size}`);

  const solution: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  fillFullGrid(solution, size, boxRows, boxCols, rng);

  const givens: number[][] = solution.map((row) => row.slice());
  const targetRemovals = size === 4 ? 9 : 20;

  const coords: Array<[number, number]> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      coords.push([r, c]);
    }
  }
  const order = rng.shuffle(coords);

  let removed = 0;
  for (const [r, c] of order) {
    if (removed >= targetRemovals) break;
    const backup = givens[r][c];
    givens[r][c] = 0;
    const testGrid = givens.map((row) => row.slice());
    if (solveCount(testGrid, size, boxRows, boxCols, 2) === 1) {
      removed++;
    } else {
      givens[r][c] = backup;
    }
  }

  return {
    dateKey,
    size,
    boxRows,
    boxCols,
    givens,
    solution,
    isVerifiedUnique: solveCount(givens.map((r) => r.slice()), size, boxRows, boxCols, 2) === 1,
  };
}
