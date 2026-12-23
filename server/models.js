import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, maxlength: 24 },
    tag: { type: String, default: '#0000' },
    avatar: { type: String, default: 'NR' },
    elo: { type: Number, default: 1200, index: true },
    coins: { type: Number, default: 240 },
    xp: { type: Number, default: 0 },
    weeklyXp: { type: Number, default: 0, index: true },
    currentStreak: { type: Number, default: 0 },
    duelsWon: { type: Number, default: 0 },
    duelsPlayed: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const dailyScoreSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    avatar: { type: String, default: 'NR' },
    dateKey: { type: String, required: true, index: true },
    puzzleId: { type: String, required: true },
    timeSeconds: { type: Number, required: true },
    mistakes: { type: Number, default: 0 },
  },
  { timestamps: true }
);
dailyScoreSchema.index({ userId: 1, dateKey: 1, puzzleId: 1 }, { unique: true });

const matchHistorySchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    matchId: { type: String, required: true },
    mode: { type: String, required: true },
    format: { type: String, required: true },
    category: { type: String, required: true },
    opponentName: { type: String, required: true },
    opponentElo: { type: Number, required: true },
    playerScore: { type: Number, required: true },
    opponentScore: { type: Number, required: true },
    result: { type: String, enum: ['win', 'loss', 'draw'], required: true },
    eloDelta: { type: Number, default: 0 },
    avgReactionMs: { type: Number, default: 0 },
    accuracy: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const DailyScoreModel =
  mongoose.models.DailyScore || mongoose.model('DailyScore', dailyScoreSchema);
export const MatchHistoryModel =
  mongoose.models.MatchHistory || mongoose.model('MatchHistory', matchHistorySchema);
