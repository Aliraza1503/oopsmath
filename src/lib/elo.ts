import type { RankTier } from '../types';

// Zero pink tones — bronze/amber, steel/silver, gold, cyan/platinum, bright cyan/diamond, emerald-gold/grandmaster
export const RANK_TIERS: RankTier[] = [
  {
    name: 'Bronze',
    minElo: 0,
    maxElo: 999,
    color: '#B45309',
    bgClass: 'bg-orange-50 dark:bg-[#1E1A16]',
    borderClass: 'border-orange-200 dark:border-[#332B22]',
    badgeText: 'text-orange-700 dark:text-orange-300',
  },
  {
    name: 'Silver',
    minElo: 1000,
    maxElo: 1199,
    color: '#475569',
    bgClass: 'bg-slate-100 dark:bg-[#19202A]',
    borderClass: 'border-slate-300 dark:border-[#2A3342]',
    badgeText: 'text-slate-700 dark:text-slate-300',
  },
  {
    name: 'Gold',
    minElo: 1200,
    maxElo: 1399,
    color: '#B45309',
    bgClass: 'bg-amber-50 dark:bg-[#1D1B16]',
    borderClass: 'border-amber-200 dark:border-[#352F20]',
    badgeText: 'text-amber-700 dark:text-amber-300',
  },
  {
    name: 'Platinum',
    minElo: 1400,
    maxElo: 1599,
    color: '#0F766E',
    bgClass: 'bg-teal-50 dark:bg-[#132021]',
    borderClass: 'border-teal-200 dark:border-[#213839]',
    badgeText: 'text-teal-700 dark:text-teal-300',
  },
  {
    name: 'Diamond',
    minElo: 1600,
    maxElo: 1849,
    color: '#0369A1',
    bgClass: 'bg-sky-50 dark:bg-[#121D27]',
    borderClass: 'border-sky-200 dark:border-[#1E3345]',
    badgeText: 'text-sky-700 dark:text-sky-300',
  },
  {
    name: 'Grandmaster',
    minElo: 1850,
    maxElo: null,
    color: '#047857',
    bgClass: 'bg-emerald-50 dark:bg-[#12201C]',
    borderClass: 'border-emerald-200 dark:border-[#1F3A32]',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
  },
];

export function getRankTier(elo: number): RankTier {
  const safeElo = Math.max(0, Math.round(elo));
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (safeElo >= RANK_TIERS[i].minElo) {
      return RANK_TIERS[i];
    }
  }
  return RANK_TIERS[0];
}

export function getTierProgress(elo: number): { current: RankTier; next: RankTier | null; pct: number } {
  const current = getRankTier(elo);
  const idx = RANK_TIERS.findIndex((t) => t.name === current.name);
  const next = idx < RANK_TIERS.length - 1 ? RANK_TIERS[idx + 1] : null;
  if (!next) {
    return { current, next: null, pct: 100 };
  }
  const span = next.minElo - current.minElo;
  const pct = Math.max(0, Math.min(100, ((elo - current.minElo) / span) * 100));
  return { current, next, pct };
}

/**
 * Standard Elo calculation.
 * score: 1 for win, 0.5 for draw, 0 for loss.
 */
export function calculateEloDelta(
  playerElo: number,
  opponentElo: number,
  score: 1 | 0.5 | 0,
  gamesPlayed = 10
): number {
  const k = gamesPlayed < 10 ? 36 : playerElo >= 1800 ? 20 : 28;
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  let delta = Math.round(k * (score - expected));
  if (score === 1 && delta < 4) delta = 4;
  if (score === 0 && delta > -4) delta = -4;
  return delta;
}

export function getLevelFromXp(xp: number): { level: number; currentXp: number; nextLevelXp: number; pct: number } {
  // Smooth curve: level L needs 250 + (L-1)*150 XP
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  while (remaining >= 250 + (level - 1) * 150) {
    remaining -= 250 + (level - 1) * 150;
    level++;
  }
  const nextLevelXp = 250 + (level - 1) * 150;
  return {
    level,
    currentXp: remaining,
    nextLevelXp,
    pct: Math.min(100, (remaining / nextLevelXp) * 100),
  };
}
