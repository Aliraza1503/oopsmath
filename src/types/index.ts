export type TabId = 'home' | 'arena' | 'leaderboard' | 'profile';

export type PuzzleId = 'maze' | 'cross' | 'sudoku' | 'kenken' | 'memory';

export type MathCategory =
  | 'addition'
  | 'subtraction'
  | 'multiplication'
  | 'division'
  | 'squares_cubes'
  | 'percentages'
  | 'mixed';

export type Difficulty = 'easy' | 'medium' | 'hard' | 'beast';

export type DuelFormat = 'blitz_60' | 'first_to_15';

export type RankTierName =
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Platinum'
  | 'Diamond'
  | 'Grandmaster';

export interface RankTier {
  name: RankTierName;
  minElo: number;
  maxElo: number | null;
  color: string;
  bgClass: string;
  borderClass: string;
  badgeText: string;
}

export interface DailyPuzzleResult {
  puzzleId: PuzzleId;
  dateKey: string;
  solved: boolean;
  timeSeconds: number;
  mistakes: number;
  hintsUsed: number;
  score: number;
  completedAt: string;
  meta?: Record<string, string | number | boolean>;
}

export interface OperationStat {
  attempted: number;
  correct: number;
  totalTimeMs: number;
}

export interface EloPoint {
  date: string;
  label: string;
  elo: number;
  delta?: number;
  opponent?: string;
}

export interface MatchRecord {
  id: string;
  date: string;
  mode: 'bot' | 'online' | 'friend' | 'pass_play';
  format: DuelFormat;
  category: MathCategory;
  opponentName: string;
  opponentElo: number;
  playerScore: number;
  opponentScore: number;
  result: 'win' | 'loss' | 'draw';
  eloDelta: number;
  avgReactionMs: number;
  accuracy: number;
}

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  accent: 'cyan' | 'amber' | 'emerald' | 'coral';
  requirement: string;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  avatar: string;
  country?: string;
  elo: number;
  weeklyXp: number;
  streak: number;
  dailyTotalTime: number | null; // seconds across solved dailies
  dailySolvedCount: number;
  isFriend?: boolean;
  isYou?: boolean;
}

export interface MathProblem {
  id: string;
  category: Exclude<MathCategory, 'mixed'>;
  prompt: string;
  subLabel?: string;
  answer: number;
  allowNegative?: boolean;
  difficulty: Difficulty;
}

export interface UserSettings {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
  serverUrl: string;
  offlineOnly: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  tag: string;
  avatar: string;
  coins: number;
  xp: number;
  elo: number;
  peakElo: number;
  duelsPlayed: number;
  duelsWon: number;
  duelsLost: number;
  duelsDraw: number;
  winStreak: number;
  bestWinStreak: number;
  currentStreak: number;
  bestStreak: number;
  streakShields: number;
  shieldUsedDates: string[];
  lastActiveDate: string | null;
  activeDates: string[]; // IST YYYY-MM-DD dates where >=1 daily puzzle or duel completed
  dailyResults: Record<string, Partial<Record<PuzzleId, DailyPuzzleResult>>>;
  unlockedBadges: string[];
  operationStats: Record<Exclude<MathCategory, 'mixed'>, OperationStat>;
  eloHistory: EloPoint[];
  matchHistory: MatchRecord[];
  fastestDuelReactionMs: number | null;
  zeroMistakeMazes: number;
  totalDailySolved: number;
  weeklyXp: number;
  weekKey: string;
  friendCodes: string[];
  settings: UserSettings;
  createdAt: string;
}

export interface FloatingToast {
  id: string;
  text: string;
  subText?: string;
  tone: 'cyan' | 'amber' | 'emerald' | 'coral';
}

export interface SharePayload {
  title: string;
  headline: string;
  bodyText: string;
  whatsappText: string;
  gridLines: string[];
  stats: Array<{ label: string; value: string; tone?: 'cyan' | 'amber' | 'emerald' }>;
  shareUrl?: string;
}
