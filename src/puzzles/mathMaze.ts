import { SeededRng } from '../lib/prng';

export type MazeOp = '+' | '−' | '×' | '÷';

export interface MazeCoord {
  r: number;
  c: number;
}

export interface MazeCell {
  r: number;
  c: number;
  kind: 'num' | 'op';
  value: number | MazeOp;
}

export interface MathMazePuzzle {
  dateKey: string;
  size: number;
  grid: MazeCell[][];
  start: MazeCoord;
  end: MazeCoord;
  target: number;
  solutionPath: MazeCoord[];
  solutionCountSample: number;
}

export function applyMazeOp(left: number, op: MazeOp, right: number): number | null {
  switch (op) {
    case '+':
      return left + right;
    case '−':
      return left - right;
    case '×':
      return left * right;
    case '÷':
      if (right === 0 || left % right !== 0) return null;
      return left / right;
  }
}

export function isAdjacent(a: MazeCoord, b: MazeCoord): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

export function coordKey(c: MazeCoord): string {
  return `${c.r},${c.c}`;
}

/**
 * Evaluates a path strictly left-to-right (calculator style).
 */
export function evaluateMazePath(
  grid: MazeCell[][],
  path: MazeCoord[]
): {
  valid: boolean;
  runningTotal: number | null;
  expression: string;
  invalidReason?: string;
} {
  if (path.length === 0) {
    return { valid: true, runningTotal: null, expression: '' };
  }
  const first = grid[path[0].r][path[0].c];
  if (first.kind !== 'num' || typeof first.value !== 'number') {
    return { valid: false, runningTotal: null, expression: '', invalidReason: 'Path must start on a number' };
  }

  let total = first.value;
  let expr = String(first.value);

  for (let i = 1; i < path.length; i++) {
    const cell = grid[path[i].r][path[i].c];
    if (i % 2 === 1) {
      // Operator step
      expr += ` ${cell.value}`;
    } else {
      const prevOp = grid[path[i - 1].r][path[i - 1].c].value as MazeOp;
      const rhs = cell.value as number;
      expr += ` ${rhs}`;
      const next = applyMazeOp(total, prevOp, rhs);
      if (next === null) {
        return {
          valid: false,
          runningTotal: null,
          expression: expr,
          invalidReason: `${total} ÷ ${rhs} is not a whole number`,
        };
      }
      total = next;
    }
  }

  return { valid: true, runningTotal: total, expression: expr };
}

function findRandomPath(
  size: number,
  start: MazeCoord,
  end: MazeCoord,
  rng: SeededRng,
  minLen: number,
  maxLen: number
): MazeCoord[] | null {
  const dirs: MazeCoord[] = [
    { r: 0, c: 1 },
    { r: 1, c: 0 },
    { r: 0, c: -1 },
    { r: -1, c: 0 },
  ];

  const visited = new Set<string>([coordKey(start)]);
  const path: MazeCoord[] = [start];

  let found: MazeCoord[] | null = null;
  let steps = 0;

  function dfs(cur: MazeCoord): boolean {
    steps++;
    if (steps > 400) return false;
    if (cur.r === end.r && cur.c === end.c) {
      if (path.length >= minLen && path.length <= maxLen) {
        found = path.slice();
        return true;
      }
      return false;
    }
    if (path.length >= maxLen) return false;

    const manhattan = Math.abs(end.r - cur.r) + Math.abs(end.c - cur.c);
    if (path.length + manhattan > maxLen) return false;

    const shuffled = rng.shuffle(dirs);
    for (const d of shuffled) {
      const nr = cur.r + d.r;
      const nc = cur.c + d.c;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const key = `${nr},${nc}`;
      if (visited.has(key)) continue;
      visited.add(key);
      path.push({ r: nr, c: nc });
      if (dfs({ r: nr, c: nc })) return true;
      path.pop();
      visited.delete(key);
    }
    return false;
  }

  dfs(start);
  return found;
}

/** Counts valid paths matching target (capped to keep fast). */
export function countMazeSolutions(
  grid: MazeCell[][],
  start: MazeCoord,
  end: MazeCoord,
  target: number,
  cap = 25
): number {
  const size = grid.length;
  const visited = new Set<string>([coordKey(start)]);
  let count = 0;
  let ops = 0;
  const dirs = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ];

  function dfs(r: number, c: number, running: number, pendingOp: MazeOp | null, depth: number) {
    ops++;
    if (ops > 15000 || count >= cap) return;
    if (depth > 15) return; // keep solver snappy
    if (r === end.r && c === end.c && pendingOp === null) {
      if (running === target) count++;
      return;
    }
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const k = `${nr},${nc}`;
      if (visited.has(k)) continue;
      const cell = grid[nr][nc];
      visited.add(k);
      if (cell.kind === 'op') {
        dfs(nr, nc, running, cell.value as MazeOp, depth + 1);
      } else if (pendingOp !== null) {
        const res = applyMazeOp(running, pendingOp, cell.value as number);
        if (res !== null && Math.abs(res) <= 400) {
          dfs(nr, nc, res, null, depth + 1);
        }
      }
      visited.delete(k);
    }
  }

  const startVal = grid[start.r][start.c].value as number;
  dfs(start.r, start.c, startVal, null, 1);
  return count;
}

export function generateDailyMathMaze(dateKey: string): MathMazePuzzle {
  const size = 5;
  const start: MazeCoord = { r: 0, c: 0 };
  const end: MazeCoord = { r: size - 1, c: size - 1 };
  const allOps: MazeOp[] = ['+', '−', '×', '÷'];

  for (let attempt = 0; attempt < 250; attempt++) {
    const rng = new SeededRng(`oopsmath-maze-${dateKey}-${attempt}`);
    // Pick a clean path of length 9..13 (5..7 numbers)
    const minLen = attempt < 150 ? 9 : 9;
    const maxLen = attempt < 150 ? 11 : 13;
    const path = findRandomPath(size, start, end, rng, minLen, maxLen);
    if (!path) continue;

    // Initialize empty checkerboard
    const grid: MazeCell[][] = [];
    for (let r = 0; r < size; r++) {
      const row: MazeCell[] = [];
      for (let c = 0; c < size; c++) {
        const isNum = (r + c) % 2 === 0;
        row.push({
          r,
          c,
          kind: isNum ? 'num' : 'op',
          value: isNum ? rng.int(1, 9) : rng.pick(allOps),
        });
      }
      grid.push(row);
    }

    // Populate numbers & operators along chosen path with clean arithmetic
    let running = rng.int(2, 9);
    grid[path[0].r][path[0].c].value = running;
    let validBuild = true;
    let hasMulOrDiv = false;

    for (let i = 1; i < path.length; i += 2) {
      const opCoord = path[i];
      const numCoord = path[i + 1];

      // Choose candidate operators that yield clean results
      const candidates: Array<{ op: MazeOp; rhs: number; next: number }> = [];

      // Addition
      for (let v = 2; v <= 9; v++) {
        if (running + v <= 120) candidates.push({ op: '+', rhs: v, next: running + v });
      }
      // Subtraction
      for (let v = 1; v <= 9; v++) {
        if (running - v >= 1) candidates.push({ op: '−', rhs: v, next: running - v });
      }
      // Multiplication
      if (running >= 2 && running <= 24) {
        for (let v = 2; v <= 7; v++) {
          if (running * v <= 130) {
            candidates.push({ op: '×', rhs: v, next: running * v });
            candidates.push({ op: '×', rhs: v, next: running * v }); // slightly boost variety
          }
        }
      }
      // Division (exact!)
      if (running >= 4) {
        for (let v = 2; v <= 9; v++) {
          if (running % v === 0 && running / v >= 2) {
            candidates.push({ op: '÷', rhs: v, next: running / v });
            candidates.push({ op: '÷', rhs: v, next: running / v });
            candidates.push({ op: '÷', rhs: v, next: running / v });
          }
        }
      }

      if (candidates.length === 0) {
        validBuild = false;
        break;
      }

      const chosen = rng.pick(candidates);
      if (chosen.op === '×' || chosen.op === '÷') hasMulOrDiv = true;
      grid[opCoord.r][opCoord.c].value = chosen.op;
      grid[numCoord.r][numCoord.c].value = chosen.rhs;
      running = chosen.next;
    }

    if (!validBuild || !hasMulOrDiv || running < 6 || running > 110) continue;

    // Verify solution path strictly
    const verified = evaluateMazePath(grid, path);
    if (!verified.valid || verified.runningTotal !== running) continue;

    const solCount = countMazeSolutions(grid, start, end, running, 12);
    if (solCount >= 1 && (solCount <= 6 || attempt > 180)) {
      return {
        dateKey,
        size,
        grid,
        start,
        end,
        target: running,
        solutionPath: path,
        solutionCountSample: solCount,
      };
    }
  }

  // Guaranteed deterministic fallback (manually verified: 6 × 4 − 9 + 5 + 3 = 23... wait path to (4,4))
  // Path: (0,0)6 -> (0,1)+ -> (0,2)3 -> (0,3)× -> (0,4)4 -> (1,4)− -> (2,4)8 -> (3,4)÷ -> (4,4)4  => ((6+3)*4 - 8) / 4 = 7... wait (1,4) is op!
  // Fix parity carefully:
  // (0,0)num=6, (0,1)op='+', (0,2)num=3, (0,3)op='×', (0,4)num=4, (1,4)op='−', (2,4)num=8, (3,4)op='+', (4,4)num=5 => ((6+3)*4 - 8) + 5 = 33
  const ops: MazeOp[] = ['+', '−', '×', '÷'];
  const grid: MazeCell[][] = [];
  const fbRng = new SeededRng(`fallback-maze-${dateKey}`);
  for (let r = 0; r < size; r++) {
    const row: MazeCell[] = [];
    for (let c = 0; c < size; c++) {
      const isNum = (r + c) % 2 === 0;
      row.push({ r, c, kind: isNum ? 'num' : 'op', value: isNum ? fbRng.int(1, 9) : fbRng.pick(ops) });
    }
    grid.push(row);
  }
  const solutionPath: MazeCoord[] = [
    { r: 0, c: 0 },
    { r: 0, c: 1 },
    { r: 0, c: 2 },
    { r: 0, c: 3 },
    { r: 0, c: 4 },
    { r: 1, c: 4 },
    { r: 2, c: 4 },
    { r: 3, c: 4 },
    { r: 4, c: 4 },
  ];
  grid[0][0].value = 6;
  grid[0][1].value = '+';
  grid[0][2].value = 3;
  grid[0][3].value = '×';
  grid[0][4].value = 4;
  grid[1][4].value = '−';
  grid[2][4].value = 8;
  grid[3][4].value = '+';
  grid[4][4].value = 5;

  return {
    dateKey,
    size,
    grid,
    start,
    end,
    target: 33,
    solutionPath,
    solutionCountSample: 1,
  };
}
