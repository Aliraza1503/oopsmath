import type { Difficulty, MathCategory, MathProblem } from '../types';
import { SeededRng } from './prng';

export const CATEGORY_META: Array<{ id: MathCategory; label: string; short: string; symbol: string }> = [
  { id: 'mixed', label: 'Mixed Blitz', short: 'Mixed', symbol: '∞' },
  { id: 'addition', label: 'Addition', short: 'Add', symbol: '+' },
  { id: 'subtraction', label: 'Subtraction', short: 'Sub', symbol: '−' },
  { id: 'multiplication', label: 'Multiplication', short: 'Mul', symbol: '×' },
  { id: 'division', label: 'Division', short: 'Div', symbol: '÷' },
  { id: 'squares_cubes', label: 'Squares & Cubes', short: 'x²/x³', symbol: '²' },
  { id: 'percentages', label: 'Percentages', short: 'Pct', symbol: '%' },
];

export const DIFFICULTY_META: Array<{ id: Difficulty; label: string; accent: string }> = [
  { id: 'easy', label: 'Easy', accent: 'text-emerald-600 dark:text-emerald-400' },
  { id: 'medium', label: 'Medium', accent: 'text-sky-600 dark:text-sky-400' },
  { id: 'hard', label: 'Hard', accent: 'text-amber-600 dark:text-amber-400' },
  { id: 'beast', label: 'Beast Mode', accent: 'text-red-600 dark:text-red-400' },
];

const NON_MIXED: Exclude<MathCategory, 'mixed'>[] = [
  'addition',
  'subtraction',
  'multiplication',
  'division',
  'squares_cubes',
  'percentages',
];

function randInt(rng: SeededRng | null, min: number, max: number): number {
  if (rng) return rng.int(min, max);
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(rng: SeededRng | null, arr: readonly T[]): T {
  if (rng) return rng.pick(arr);
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateProblem(
  category: MathCategory,
  difficulty: Difficulty,
  index = 0,
  seed?: string
): MathProblem {
  const rng = seed ? new SeededRng(`${seed}#${index}`) : null;
  const chosen: Exclude<MathCategory, 'mixed'> =
    category === 'mixed' ? pick(rng, NON_MIXED) : category;

  const id = `${chosen}-${difficulty}-${index}-${seed ? 's' : Math.random().toString(36).slice(2, 7)}`;

  switch (chosen) {
    case 'addition': {
      const range: Record<Difficulty, [number, number]> = {
        easy: [4, 29],
        medium: [14, 89],
        hard: [37, 299],
        beast: [148, 899],
      };
      const [lo, hi] = range[difficulty];
      const a = randInt(rng, lo, hi);
      const b = randInt(rng, lo, hi);
      if (difficulty === 'beast' && randInt(rng, 0, 1) === 1) {
        const c = randInt(rng, 25, 199);
        return {
          id,
          category: 'addition',
          prompt: `${a} + ${b} + ${c}`,
          answer: a + b + c,
          difficulty,
        };
      }
      return { id, category: 'addition', prompt: `${a} + ${b}`, answer: a + b, difficulty };
    }

    case 'subtraction': {
      const range: Record<Difficulty, [number, number]> = {
        easy: [6, 39],
        medium: [22, 120],
        hard: [65, 390],
        beast: [210, 999],
      };
      const [lo, hi] = range[difficulty];
      let a = randInt(rng, lo, hi);
      let b = randInt(rng, lo, hi);
      if (difficulty !== 'beast' && a < b) {
        const t = a;
        a = b;
        b = t;
      }
      if (difficulty === 'beast' && a === b) a += 7;
      return {
        id,
        category: 'subtraction',
        prompt: `${a} − ${b}`,
        answer: a - b,
        allowNegative: difficulty === 'beast',
        difficulty,
      };
    }

    case 'multiplication': {
      const r: Record<Difficulty, [number, number, number, number]> = {
        easy: [2, 9, 2, 9],
        medium: [3, 14, 4, 12],
        hard: [8, 25, 6, 19],
        beast: [13, 39, 11, 29],
      };
      const [a1, a2, b1, b2] = r[difficulty];
      const a = randInt(rng, a1, a2);
      const b = randInt(rng, b1, b2);
      return { id, category: 'multiplication', prompt: `${a} × ${b}`, answer: a * b, difficulty };
    }

    case 'division': {
      const r: Record<Difficulty, [number, number, number, number]> = {
        easy: [2, 9, 2, 9],
        medium: [3, 12, 4, 15],
        hard: [6, 19, 8, 24],
        beast: [11, 29, 12, 34],
      };
      const [d1, d2, q1, q2] = r[difficulty];
      const divisor = randInt(rng, d1, d2);
      const quotient = randInt(rng, q1, q2);
      return {
        id,
        category: 'division',
        prompt: `${divisor * quotient} ÷ ${divisor}`,
        answer: quotient,
        difficulty,
      };
    }

    case 'squares_cubes': {
      const isCube =
        difficulty === 'easy'
          ? false
          : difficulty === 'medium'
            ? randInt(rng, 0, 3) === 0
            : randInt(rng, 0, 2) === 0;
      if (isCube) {
        const maxBase = difficulty === 'medium' ? 6 : difficulty === 'hard' ? 9 : 12;
        const base = randInt(rng, 2, maxBase);
        return {
          id,
          category: 'squares_cubes',
          prompt: `${base}³`,
          subLabel: 'Cube',
          answer: base * base * base,
          difficulty,
        };
      }
      const sr: Record<Difficulty, [number, number]> = {
        easy: [2, 12],
        medium: [6, 18],
        hard: [11, 29],
        beast: [19, 45],
      };
      const [lo, hi] = sr[difficulty];
      const base = randInt(rng, lo, hi);
      if (difficulty === 'beast' && randInt(rng, 0, 2) === 0) {
        return {
          id,
          category: 'squares_cubes',
          prompt: `√${base * base}`,
          subLabel: 'Square Root',
          answer: base,
          difficulty,
        };
      }
      return {
        id,
        category: 'squares_cubes',
        prompt: `${base}²`,
        subLabel: 'Square',
        answer: base * base,
        difficulty,
      };
    }

    case 'percentages': {
      const pctSets: Record<Difficulty, number[]> = {
        easy: [10, 20, 25, 50],
        medium: [5, 10, 15, 20, 25, 30, 40, 50, 75],
        hard: [12, 15, 18, 25, 35, 45, 60, 65, 80],
        beast: [15, 18, 22, 24, 32, 35, 45, 62.5, 75, 85],
      };
      const pct = pick(rng, pctSets[difficulty]);
      // Choose base so result is ALWAYS an exact integer
      const step = pct === 62.5 ? 8 : pct % 25 === 0 ? 4 : pct % 10 === 0 ? 10 : pct % 5 === 0 ? 20 : 50;
      const multRange: Record<Difficulty, [number, number]> = {
        easy: [1, 8],
        medium: [2, 14],
        hard: [2, 18],
        beast: [4, 24],
      };
      const [m1, m2] = multRange[difficulty];
      const base = step * randInt(rng, m1, m2);
      const answer = Math.round((pct / 100) * base);
      return {
        id,
        category: 'percentages',
        prompt: `${pct}% of ${base}`,
        subLabel: 'Exact value',
        answer,
        difficulty,
      };
    }
  }
}

export function generateProblemDeck(
  category: MathCategory,
  difficulty: Difficulty,
  count: number,
  seed: string
): MathProblem[] {
  const deck: MathProblem[] = [];
  for (let i = 0; i < count; i++) {
    deck.push(generateProblem(category, difficulty, i, seed));
  }
  return deck;
}

export function eloToDifficulty(elo: number): Difficulty {
  if (elo < 1050) return 'easy';
  if (elo < 1350) return 'medium';
  if (elo < 1650) return 'hard';
  return 'beast';
}
