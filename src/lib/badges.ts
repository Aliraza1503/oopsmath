import type { BadgeDef, UserProfile } from '../types';

export const BADGES: BadgeDef[] = [
  {
    id: 'first_solve',
    name: 'First Spark',
    description: 'Complete your first daily puzzle.',
    icon: 'zap',
    accent: 'cyan',
    requirement: '1 daily puzzle',
  },
  {
    id: 'daily_sweep',
    name: 'Daily Sweep',
    description: 'Solve all 5 daily puzzles in a single IST day.',
    icon: 'check-circle',
    accent: 'emerald',
    requirement: '5/5 dailies in 1 day',
  },
  {
    id: 'streak_7',
    name: '7-Day Streak',
    description: 'Show up and train for 7 consecutive days.',
    icon: 'flame',
    accent: 'amber',
    requirement: '7-day streak',
  },
  {
    id: 'streak_30',
    name: '30-Day Streak',
    description: 'Unbreakable consistency for a full month.',
    icon: 'calendar-check',
    accent: 'amber',
    requirement: '30-day streak',
  },
  {
    id: 'first_duel',
    name: 'Arena Ready',
    description: 'Win your first 1v1 Speed Duel.',
    icon: 'swords',
    accent: 'cyan',
    requirement: '1 duel win',
  },
  {
    id: 'duels_100',
    name: '100 Duels Won',
    description: 'Dominate the arena across a hundred victories.',
    icon: 'trophy',
    accent: 'amber',
    requirement: '100 duel wins',
  },
  {
    id: 'speed_demon',
    name: 'Speed Demon',
    description: 'Average under 1,600ms per answer in a duel win.',
    icon: 'gauge',
    accent: 'cyan',
    requirement: '<1600ms duel avg',
  },
  {
    id: 'zero_mistake_maze',
    name: 'Zero-Mistake Maze',
    description: 'Solve a daily Math Maze with zero resets or wrong hits.',
    icon: 'route',
    accent: 'emerald',
    requirement: '0-mistake Maze',
  },
  {
    id: 'diamond_tier',
    name: 'Diamond Mind',
    description: 'Reach 1600 Elo in competitive speed duels.',
    icon: 'gem',
    accent: 'cyan',
    requirement: '1600+ Elo',
  },
  {
    id: 'grandmaster',
    name: 'Grandmaster',
    description: 'Ascend to the 1850+ Elo elite tier.',
    icon: 'crown',
    accent: 'emerald',
    requirement: '1850+ Elo',
  },
];

export function evaluateNewBadges(profile: UserProfile, todayKey: string): string[] {
  const unlocked = new Set(profile.unlockedBadges);
  const newlyUnlocked: string[] = [];

  const grant = (id: string, condition: boolean) => {
    if (condition && !unlocked.has(id)) {
      unlocked.add(id);
      newlyUnlocked.push(id);
    }
  };

  const todayMap = profile.dailyResults[todayKey] ?? {};
  const todaySolvedCount = Object.values(todayMap).filter((r) => r?.solved).length;

  grant('first_solve', profile.totalDailySolved >= 1);
  grant('daily_sweep', todaySolvedCount >= 5);
  grant('streak_7', profile.bestStreak >= 7 || profile.currentStreak >= 7);
  grant('streak_30', profile.bestStreak >= 30 || profile.currentStreak >= 30);
  grant('first_duel', profile.duelsWon >= 1);
  grant('duels_100', profile.duelsWon >= 100);
  grant('speed_demon', profile.fastestDuelReactionMs !== null && profile.fastestDuelReactionMs < 1600);
  grant('zero_mistake_maze', profile.zeroMistakeMazes >= 1);
  grant('diamond_tier', profile.peakElo >= 1600);
  grant('grandmaster', profile.peakElo >= 1850);

  return newlyUnlocked;
}
