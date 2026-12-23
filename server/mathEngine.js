const NON_MIXED = [
  'addition',
  'subtraction',
  'multiplication',
  'division',
  'squares_cubes',
  'percentages',
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateServerProblem(category = 'mixed', difficulty = 'medium', index = 0) {
  const chosen = category === 'mixed' ? pick(NON_MIXED) : category;
  const id = `srv-${chosen}-${index}-${Math.random().toString(36).slice(2, 7)}`;

  switch (chosen) {
    case 'addition': {
      const a = randInt(12, difficulty === 'hard' ? 240 : 89);
      const b = randInt(12, difficulty === 'hard' ? 240 : 89);
      return { id, category: chosen, prompt: `${a} + ${b}`, answer: a + b, difficulty };
    }
    case 'subtraction': {
      let a = randInt(25, difficulty === 'hard' ? 320 : 120);
      let b = randInt(12, difficulty === 'hard' ? 260 : 95);
      if (a < b) [a, b] = [b, a];
      return { id, category: chosen, prompt: `${a} − ${b}`, answer: a - b, difficulty };
    }
    case 'multiplication': {
      const a = randInt(4, difficulty === 'hard' ? 22 : 14);
      const b = randInt(3, difficulty === 'hard' ? 18 : 12);
      return { id, category: chosen, prompt: `${a} × ${b}`, answer: a * b, difficulty };
    }
    case 'division': {
      const d = randInt(3, difficulty === 'hard' ? 17 : 12);
      const q = randInt(4, difficulty === 'hard' ? 21 : 15);
      return { id, category: chosen, prompt: `${d * q} ÷ ${d}`, answer: q, difficulty };
    }
    case 'squares_cubes': {
      if (randInt(0, 3) === 0) {
        const b = randInt(2, 7);
        return { id, category: chosen, prompt: `${b}³`, subLabel: 'Cube', answer: b * b * b, difficulty };
      }
      const b = randInt(6, difficulty === 'hard' ? 26 : 18);
      return { id, category: chosen, prompt: `${b}²`, subLabel: 'Square', answer: b * b, difficulty };
    }
    case 'percentages': {
      const pct = pick([10, 15, 20, 25, 30, 40, 50, 75]);
      const step = pct % 25 === 0 ? 4 : pct % 10 === 0 ? 10 : 20;
      const base = step * randInt(2, 14);
      return {
        id,
        category: chosen,
        prompt: `${pct}% of ${base}`,
        subLabel: 'Exact value',
        answer: Math.round((pct / 100) * base),
        difficulty,
      };
    }
    default: {
      const a = randInt(10, 60);
      const b = randInt(10, 60);
      return { id, category: 'addition', prompt: `${a} + ${b}`, answer: a + b, difficulty };
    }
  }
}

export function generateServerDeck(category = 'mixed', difficulty = 'medium', count = 80) {
  return Array.from({ length: count }, (_, i) => generateServerProblem(category, difficulty, i));
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function eloToDifficulty(elo) {
  if (elo < 1050) return 'easy';
  if (elo < 1350) return 'medium';
  if (elo < 1650) return 'hard';
  return 'beast';
}
