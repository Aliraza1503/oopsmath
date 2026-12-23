import { SeededRng } from '../lib/prng';

export interface FlashRound {
  roundIndex: number;
  title: string;
  gridSize: 3 | 4;
  /** Numbered tiles in ascending order the player must tap */
  tiles: Array<{ r: number; c: number; value: number }>;
  flashMs: number;
}

export interface SequenceRound {
  roundIndex: number;
  title: string;
  terms: number[];
  answer: number;
  options: number[];
  ruleHint: string;
}

export interface MemoryGridPuzzle {
  dateKey: string;
  flashRounds: FlashRound[];
  sequenceRounds: SequenceRound[];
}

function buildFlashRound(
  rng: SeededRng,
  roundIndex: number,
  title: string,
  gridSize: 3 | 4,
  count: number,
  flashMs: number,
  randomValues: boolean
): FlashRound {
  const coords: Array<[number, number]> = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      coords.push([r, c]);
    }
  }
  const picked = rng.shuffle(coords).slice(0, count);
  let values: number[];
  if (randomValues) {
    const pool = rng.shuffle(Array.from({ length: 18 }, (_, i) => i + 2));
    values = pool.slice(0, count).sort((a, b) => a - b);
  } else {
    values = Array.from({ length: count }, (_, i) => i + 1);
  }
  const tiles = picked.map(([r, c], idx) => ({ r, c, value: values[idx] }));
  return { roundIndex, title, gridSize, tiles, flashMs };
}

function buildSequenceRound(rng: SeededRng, roundIndex: number, kind: number): SequenceRound {
  let terms: number[] = [];
  let answer = 0;
  let ruleHint = '';

  switch (kind % 6) {
    case 0: {
      // Increasing differences: +d, +(d+s), +(d+2s)...
      let cur = rng.int(2, 11);
      const d = rng.int(2, 4);
      const s = rng.int(1, 3);
      terms.push(cur);
      for (let i = 0; i < 4; i++) {
        cur += d + i * s;
        terms.push(cur);
      }
      answer = cur + d + 4 * s;
      ruleHint = `Step increases by +${s} each time`;
      break;
    }
    case 1: {
      // Multiply by 2 then add/sub k
      let cur = rng.int(2, 6);
      const k = rng.pick([1, 2, 3, -1]);
      terms.push(cur);
      for (let i = 0; i < 4; i++) {
        cur = cur * 2 + k;
        terms.push(cur);
      }
      answer = cur * 2 + k;
      ruleHint = k >= 0 ? `Multiply by 2, then +${k}` : `Multiply by 2, then ${k}`;
      break;
    }
    case 2: {
      // Squares + offset
      const start = rng.int(1, 4);
      const offset = rng.int(1, 5);
      for (let i = 0; i < 5; i++) {
        const n = start + i;
        terms.push(n * n + offset);
      }
      const nextN = start + 5;
      answer = nextN * nextN + offset;
      ruleHint = `n² + ${offset}`;
      break;
    }
    case 3: {
      // Fibonacci-like sum of previous two
      const a = rng.int(2, 6);
      const b = rng.int(a + 1, a + 6);
      terms = [a, b];
      for (let i = 2; i < 5; i++) {
        terms.push(terms[i - 1] + terms[i - 2]);
      }
      answer = terms[4] + terms[3];
      ruleHint = 'Each term = sum of previous two';
      break;
    }
    case 4: {
      // Alternating +a, ×2
      let cur = rng.int(2, 6);
      const add = rng.int(3, 7);
      terms.push(cur);
      for (let i = 0; i < 4; i++) {
        cur = i % 2 === 0 ? cur + add : cur * 2;
        terms.push(cur);
      }
      answer = cur + add;
      ruleHint = `Alternate +${add} and ×2`;
      break;
    }
    default: {
      // Arithmetic progression with crisp step
      const start = rng.int(5, 22);
      const step = rng.int(6, 17);
      for (let i = 0; i < 5; i++) {
        terms.push(start + i * step);
      }
      answer = start + 5 * step;
      ruleHint = `Constant step +${step}`;
      break;
    }
  }

  // Generate 3 plausible distractors
  const optSet = new Set<number>([answer]);
  const deltas = rng.shuffle([-2, -1, 1, 2, 3, -3, 4, 6, -5, 10]);
  for (const d of deltas) {
    if (optSet.size >= 4) break;
    const cand = answer + d * (answer > 40 ? 2 : 1);
    if (cand > 0) optSet.add(cand);
  }
  const options = rng.shuffle(Array.from(optSet));

  return {
    roundIndex,
    title: `Pattern Sequence ${roundIndex - 2}`,
    terms,
    answer,
    options,
    ruleHint,
  };
}

export function generateDailyMemoryGrid(dateKey: string): MemoryGridPuzzle {
  const rng = new SeededRng(`oopsmath-memory-${dateKey}`);
  const seqKinds = rng.shuffle([0, 1, 2, 3, 4, 5]);

  return {
    dateKey,
    flashRounds: [
      buildFlashRound(rng, 1, 'Recall Warmup', 3, 4, 2400, false),
      buildFlashRound(rng, 2, 'Spatial Matrix', 4, 5, 2900, false),
      buildFlashRound(rng, 3, 'Order Blitz', 4, 5, 3200, true),
    ],
    sequenceRounds: [
      buildSequenceRound(rng, 3, seqKinds[0]),
      buildSequenceRound(rng, 4, seqKinds[1]),
    ],
  };
}
