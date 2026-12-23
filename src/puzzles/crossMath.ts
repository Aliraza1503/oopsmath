import { SeededRng } from '../lib/prng';

export type CrossOp = '+' | '−' | '×' | '÷';

export interface CrossMathPuzzle {
  dateKey: string;
  size: 3;
  rowOps: [CrossOp, CrossOp][]; // 3 rows x 2 ops
  colOps: [CrossOp, CrossOp][]; // 3 cols x 2 ops
  rowTargets: number[];
  colTargets: number[];
  /** null means empty cell player fills from bank */
  givens: (number | null)[][];
  /** Guaranteed verified 3x3 solution */
  solution: number[][];
  /** Bank values matching the empty cells */
  bank: number[];
  solutionCount: number;
}

function applyOp(a: number, op: CrossOp, b: number): number | null {
  switch (op) {
    case '+':
      return a + b;
    case '−':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      if (b === 0 || a % b !== 0) return null;
      return a / b;
  }
}

function isHighPrec(op: CrossOp): boolean {
  return op === '×' || op === '÷';
}

/**
 * Strict BODMAS / PEMDAS evaluation for a op1 b op2 c.
 * Returns null if division is non-exact or divides by zero.
 */
export function evalBodmas(a: number, op1: CrossOp, b: number, op2: CrossOp, c: number): number | null {
  if (isHighPrec(op2) && !isHighPrec(op1)) {
    const right = applyOp(b, op2, c);
    if (right === null) return null;
    return applyOp(a, op1, right);
  }
  const left = applyOp(a, op1, b);
  if (left === null) return null;
  return applyOp(left, op2, c);
}

export function evaluateCrossLine(
  values: (number | null)[],
  ops: [CrossOp, CrossOp],
  target: number
): 'incomplete' | 'correct' | 'wrong' {
  if (values[0] === null || values[1] === null || values[2] === null) return 'incomplete';
  const res = evalBodmas(values[0], ops[0], values[1], ops[1], values[2]);
  if (res === null) return 'wrong';
  return res === target ? 'correct' : 'wrong';
}

function countPermSolutions(
  givens: (number | null)[][],
  bank: number[],
  rowOps: [CrossOp, CrossOp][],
  colOps: [CrossOp, CrossOp][],
  rowTargets: number[],
  colTargets: number[],
  cap = 3
): number {
  const blanks: Array<[number, number]> = [];
  const board: (number | null)[][] = givens.map((r) => r.slice());
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (board[r][c] === null) blanks.push([r, c]);
    }
  }
  const used = new Array<boolean>(bank.length).fill(false);
  let count = 0;

  function perm(idx: number) {
    if (count >= cap) return;
    if (idx === blanks.length) {
      for (let r = 0; r < 3; r++) {
        const v = evalBodmas(board[r][0]!, rowOps[r][0], board[r][1]!, rowOps[r][1], board[r][2]!);
        if (v !== rowTargets[r]) return;
      }
      for (let c = 0; c < 3; c++) {
        const v = evalBodmas(board[0][c]!, colOps[c][0], board[1][c]!, colOps[c][1], board[2][c]!);
        if (v !== colTargets[c]) return;
      }
      count++;
      return;
    }
    const [br, bc] = blanks[idx];
    for (let i = 0; i < bank.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      board[br][bc] = bank[i];
      perm(idx + 1);
      used[i] = false;
      board[br][bc] = null;
    }
  }

  perm(0);
  return count;
}

export function generateDailyCrossMath(dateKey: string): CrossMathPuzzle {
  const opsPool: CrossOp[] = ['+', '+', '−', '−', '×', '×', '÷'];

  let best: CrossMathPuzzle | null = null;

  for (let attempt = 0; attempt < 360; attempt++) {
    const rng = new SeededRng(`oopsmath-cross-${dateKey}-${attempt}`);
    const digits = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const solution = [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6, 9)];

    const rowOps: [CrossOp, CrossOp][] = [];
    const colOps: [CrossOp, CrossOp][] = [];
    const rowTargets: number[] = [];
    const colTargets: number[] = [];
    let ok = true;

    for (let r = 0; r < 3; r++) {
      let lineOk = false;
      for (let t = 0; t < 16; t++) {
        const op1 = rng.pick(opsPool);
        const op2 = rng.pick(opsPool);
        const val = evalBodmas(solution[r][0], op1, solution[r][1], op2, solution[r][2]);
        if (val !== null && Number.isInteger(val) && val >= 1 && val <= 64) {
          rowOps.push([op1, op2]);
          rowTargets.push(val);
          lineOk = true;
          break;
        }
      }
      if (!lineOk) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    for (let c = 0; c < 3; c++) {
      let lineOk = false;
      for (let t = 0; t < 16; t++) {
        const op1 = rng.pick(opsPool);
        const op2 = rng.pick(opsPool);
        const val = evalBodmas(solution[0][c], op1, solution[1][c], op2, solution[2][c]);
        if (val !== null && Number.isInteger(val) && val >= 1 && val <= 64) {
          colOps.push([op1, op2]);
          colTargets.push(val);
          lineOk = true;
          break;
        }
      }
      if (!lineOk) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    // Require at least 2 high-precedence ops so BODMAS shines
    const allLineOps = [...rowOps.flat(), ...colOps.flat()];
    const bodmasOps = allLineOps.filter((o) => o === '×' || o === '÷').length;
    if (bodmasOps < 2) continue;

    // Hide 6 cells (leave 3 clues) — if not unique, try 5 hidden
    const allCoords = rng.shuffle([
      [0, 0], [0, 1], [0, 2],
      [1, 0], [1, 1], [1, 2],
      [2, 0], [2, 1], [2, 2],
    ]);

    const hideCount = attempt < 220 ? 6 : 5;
    const givens: (number | null)[][] = solution.map((r) => r.slice());
    const bank: number[] = [];
    for (let i = 0; i < hideCount; i++) {
      const [hr, hc] = allCoords[i];
      bank.push(solution[hr][hc]);
      givens[hr][hc] = null;
    }
    const sortedBank = bank.slice().sort((a, b) => a - b);

    const solCount = countPermSolutions(givens, sortedBank, rowOps, colOps, rowTargets, colTargets, 3);
    if (solCount >= 1) {
      const candidate: CrossMathPuzzle = {
        dateKey,
        size: 3,
        rowOps,
        colOps,
        rowTargets,
        colTargets,
        givens,
        solution,
        bank: sortedBank,
        solutionCount: solCount,
      };
      if (solCount === 1) {
        return candidate;
      }
      if (!best || solCount < best.solutionCount) {
        best = candidate;
      }
    }
  }

  if (best) return best;

  // Verified deterministic fallback
  // [2, 5, 3] => 2 + 5 * 3 = 17
  // [4, 1, 6] => 4 * 1 + 6 = 10
  // [8, 9, 7] => 8 + 9 - 7 = 10
  // Col0: 2 + 4 + 8 = 14 | Col1: 5 + 1 + 9 = 15 | Col2: 3 * 6 - 7 = 11
  const solution = [
    [2, 5, 3],
    [4, 1, 6],
    [8, 9, 7],
  ];
  const givens: (number | null)[][] = [
    [2, null, null],
    [null, 1, null],
    [null, null, 7],
  ];
  return {
    dateKey,
    size: 3,
    rowOps: [
      ['+', '×'],
      ['×', '+'],
      ['+', '−'],
    ],
    colOps: [
      ['+', '+'],
      ['+', '+'],
      ['×', '−'],
    ],
    rowTargets: [17, 10, 10],
    colTargets: [14, 15, 11],
    givens,
    solution,
    bank: [3, 4, 5, 6, 8, 9],
    solutionCount: 1,
  };
}
