import { SeededRng } from '../lib/prng';

export type KenKenOp = '=' | '+' | '−' | '×' | '÷';

export interface KenKenCage {
  id: number;
  cells: Array<[number, number]>;
  op: KenKenOp;
  target: number;
  clueLabel: string;
}

export interface KenKenPuzzle {
  dateKey: string;
  size: number;
  cages: KenKenCage[];
  /** Lookup map cageIdGrid[r][c] = cage.id */
  cageIdGrid: number[][];
  solution: number[][];
  solutionCount: number;
}

function fillLatinSquare(grid: number[][], size: number, rng: SeededRng): boolean {
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] !== 0) continue;
      const nums = rng.shuffle(Array.from({ length: size }, (_, i) => i + 1));
      for (const v of nums) {
        let ok = true;
        for (let i = 0; i < size; i++) {
          if (grid[r][i] === v || grid[i][c] === v) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        grid[r][c] = v;
        if (fillLatinSquare(grid, size, rng)) return true;
        grid[r][c] = 0;
      }
      return false;
    }
  }
  return true;
}

export function evaluateCageStatus(
  grid: number[][],
  cage: KenKenCage
): 'incomplete' | 'correct' | 'wrong' {
  const vals = cage.cells.map(([r, c]) => grid[r][c]);
  if (vals.some((v) => v === 0)) return 'incomplete';

  switch (cage.op) {
    case '=':
      return vals[0] === cage.target ? 'correct' : 'wrong';
    case '+':
      return vals.reduce((a, b) => a + b, 0) === cage.target ? 'correct' : 'wrong';
    case '×':
      return vals.reduce((a, b) => a * b, 1) === cage.target ? 'correct' : 'wrong';
    case '−': {
      const sorted = vals.slice().sort((a, b) => b - a);
      return sorted[0] - sorted[1] === cage.target ? 'correct' : 'wrong';
    }
    case '÷': {
      const sorted = vals.slice().sort((a, b) => b - a);
      return sorted[1] !== 0 && sorted[0] % sorted[1] === 0 && sorted[0] / sorted[1] === cage.target
        ? 'correct'
        : 'wrong';
    }
  }
}

export function getKenKenRowColConflicts(grid: number[][], size: number): Set<string> {
  const conflicts = new Set<string>();
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const v = grid[r][c];
      if (v === 0) continue;
      for (let i = 0; i < size; i++) {
        if (i !== c && grid[r][i] === v) {
          conflicts.add(`${r},${c}`);
          conflicts.add(`${r},${i}`);
        }
        if (i !== r && grid[i][c] === v) {
          conflicts.add(`${r},${c}`);
          conflicts.add(`${i},${c}`);
        }
      }
    }
  }
  return conflicts;
}

export function isKenKenSolved(grid: number[][], puzzle: KenKenPuzzle): boolean {
  for (let r = 0; r < puzzle.size; r++) {
    for (let c = 0; c < puzzle.size; c++) {
      if (grid[r][c] === 0) return false;
    }
  }
  if (getKenKenRowColConflicts(grid, puzzle.size).size > 0) return false;
  return puzzle.cages.every((cage) => evaluateCageStatus(grid, cage) === 'correct');
}

function countKenKenSolutions(
  size: number,
  cages: KenKenCage[],
  cageIdGrid: number[][],
  cap = 2
): number {
  const grid: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  let count = 0;

  function cagePartialOk(cage: KenKenCage): boolean {
    const filled: number[] = [];
    let empties = 0;
    for (const [r, c] of cage.cells) {
      if (grid[r][c] === 0) empties++;
      else filled.push(grid[r][c]);
    }
    if (empties === 0) {
      return evaluateCageStatus(grid, cage) === 'correct';
    }
    if (cage.op === '+') {
      const sum = filled.reduce((a, b) => a + b, 0);
      return sum + empties * 1 <= cage.target && sum + empties * size >= cage.target;
    }
    if (cage.op === '×') {
      const prod = filled.reduce((a, b) => a * b, 1);
      return prod <= cage.target && cage.target % prod === 0;
    }
    return true;
  }

  function backtrack(idx: number) {
    if (count >= cap) return;
    if (idx === size * size) {
      count++;
      return;
    }
    const r = Math.floor(idx / size);
    const c = idx % size;
    const cage = cages[cageIdGrid[r][c]];
    for (let v = 1; v <= size; v++) {
      let ok = true;
      for (let i = 0; i < size; i++) {
        if (grid[r][i] === v || grid[i][c] === v) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      grid[r][c] = v;
      if (cagePartialOk(cage)) {
        backtrack(idx + 1);
      }
      grid[r][c] = 0;
      if (count >= cap) return;
    }
  }

  backtrack(0);
  return count;
}

export function generateDailyKenKen(dateKey: string, size = 4): KenKenPuzzle {
  let best: KenKenPuzzle | null = null;

  for (let attempt = 0; attempt < 90; attempt++) {
    const rng = new SeededRng(`oopsmath-kenken-${dateKey}-${size}-${attempt}`);
    const solution: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
    fillLatinSquare(solution, size, rng);

    const cageIdGrid: number[][] = Array.from({ length: size }, () => Array(size).fill(-1));
    const cages: KenKenCage[] = [];
    let cageId = 0;
    let singleCount = 0;

    const dirs = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ];

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (cageIdGrid[r][c] !== -1) continue;

        const targetSize = singleCount >= 1 ? rng.pick([2, 2, 3]) : rng.pick([1, 2, 2, 2, 3]);
        const cells: Array<[number, number]> = [[r, c]];
        cageIdGrid[r][c] = cageId;

        while (cells.length < targetSize) {
          const candidates: Array<[number, number]> = [];
          for (const [cr, cc] of cells) {
            for (const [dr, dc] of dirs) {
              const nr = cr + dr;
              const nc = cc + dc;
              if (nr >= 0 && nr < size && nc >= 0 && nc < size && cageIdGrid[nr][nc] === -1) {
                candidates.push([nr, nc]);
              }
            }
          }
          if (candidates.length === 0) break;
          const [nr, nc] = rng.pick(candidates);
          cageIdGrid[nr][nc] = cageId;
          cells.push([nr, nc]);
        }

        // Sort cells top-left first for consistent clue anchor
        cells.sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
        if (cells.length === 1) singleCount++;

        const vals = cells.map(([cr, cc]) => solution[cr][cc]);
        let op: KenKenOp = '+';
        let target = vals.reduce((a, b) => a + b, 0);

        if (cells.length === 1) {
          op = '=';
          target = vals[0];
        } else if (cells.length === 2) {
          const sorted = vals.slice().sort((a, b) => b - a);
          const choices: KenKenOp[] = ['+', '−', '×'];
          if (sorted[0] % sorted[1] === 0 && sorted[0] / sorted[1] > 1) {
            choices.push('÷', '÷');
          }
          op = rng.pick(choices);
          if (op === '+') target = vals[0] + vals[1];
          else if (op === '−') target = sorted[0] - sorted[1];
          else if (op === '×') target = vals[0] * vals[1];
          else target = sorted[0] / sorted[1];
        } else {
          op = rng.pick(['+', '+', '×']);
          target = op === '+' ? vals.reduce((a, b) => a + b, 0) : vals.reduce((a, b) => a * b, 1);
        }

        cages.push({
          id: cageId,
          cells,
          op,
          target,
          clueLabel: op === '=' ? `${target}` : `${target}${op}`,
        });
        cageId++;
      }
    }

    const solCount = countKenKenSolutions(size, cages, cageIdGrid, 2);
    if (solCount >= 1) {
      const puzzle: KenKenPuzzle = { dateKey, size, cages, cageIdGrid, solution, solutionCount: solCount };
      if (solCount === 1) return puzzle;
      if (!best) best = puzzle;
    }
  }

  // Fallback uses best found (guaranteed valid)
  if (best) return best;

  // Deterministic manual 4x4 fallback (never reached in practice)
  const solution = [
    [1, 2, 3, 4],
    [2, 3, 4, 1],
    [3, 4, 1, 2],
    [4, 1, 2, 3],
  ];
  const cageDefs: Array<{ cells: Array<[number, number]>; op: KenKenOp; target: number }> = [
    { cells: [[0, 0], [0, 1]], op: '+', target: 3 },
    { cells: [[0, 2], [0, 3]], op: '−', target: 1 },
    { cells: [[1, 0], [2, 0]], op: '×', target: 6 },
    { cells: [[1, 1], [1, 2]], op: '+', target: 7 },
    { cells: [[1, 3], [2, 3]], op: '÷', target: 2 },
    { cells: [[2, 1], [2, 2]], op: '÷', target: 4 },
    { cells: [[3, 0], [3, 1]], op: '÷', target: 4 },
    { cells: [[3, 2], [3, 3]], op: '×', target: 6 },
  ];
  const cageIdGrid = Array.from({ length: 4 }, () => Array(4).fill(0));
  const cages: KenKenCage[] = cageDefs.map((d, id) => {
    d.cells.forEach(([r, c]) => (cageIdGrid[r][c] = id));
    return { id, ...d, clueLabel: d.op === '=' ? `${d.target}` : `${d.target}${d.op}` };
  });
  return { dateKey, size: 4, cages, cageIdGrid, solution, solutionCount: 1 };
}
