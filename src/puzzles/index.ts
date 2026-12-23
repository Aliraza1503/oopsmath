import type { PuzzleId } from '../types';

export interface PuzzleMeta {
  id: PuzzleId;
  title: string;
  shortTitle: string;
  tagline: string;
  accent: 'cyan' | 'amber' | 'emerald';
  rewardCoins: number;
  rewardXp: number;
  estimatedTime: string;
}

export const DAILY_PUZZLES: PuzzleMeta[] = [
  {
    id: 'maze',
    title: 'Math Maze',
    shortTitle: 'Maze',
    tagline: 'Trace START → END left-to-right to hit the target.',
    accent: 'cyan',
    rewardCoins: 35,
    rewardXp: 70,
    estimatedTime: '~30s',
  },
  {
    id: 'cross',
    title: 'Cross Math',
    shortTitle: 'Cross',
    tagline: '3×3 BODMAS number crossword with live emerald checks.',
    accent: 'emerald',
    rewardCoins: 40,
    rewardXp: 80,
    estimatedTime: '~45s',
  },
  {
    id: 'sudoku',
    title: 'Mini Sudoku',
    shortTitle: 'Sudoku',
    tagline: 'Fast 4×4 / 6×6 logic grid with notes & conflict alerts.',
    accent: 'cyan',
    rewardCoins: 45,
    rewardXp: 85,
    estimatedTime: '~1m',
  },
  {
    id: 'kenken',
    title: 'KenKen',
    shortTitle: 'KenKen',
    tagline: 'Cage math meets Latin square deduction.',
    accent: 'amber',
    rewardCoins: 50,
    rewardXp: 95,
    estimatedTime: '~1m 15s',
  },
  {
    id: 'memory',
    title: 'Pattern Flash',
    shortTitle: 'Flash',
    tagline: 'Visual number recall + arithmetic sequences.',
    accent: 'emerald',
    rewardCoins: 40,
    rewardXp: 75,
    estimatedTime: '~45s',
  },
];

export const PUZZLE_MAP: Record<PuzzleId, PuzzleMeta> = Object.fromEntries(
  DAILY_PUZZLES.map((p) => [p.id, p])
) as Record<PuzzleId, PuzzleMeta>;
