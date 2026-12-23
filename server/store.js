import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { DailyScoreModel, MatchHistoryModel, UserModel } from './models.js';

const DATA_FILE = path.join(process.cwd(), 'server-data.json');

let useMongo = false;
const memState = {
  users: new Map(),
  dailyScores: new Map(), // key: `${userId}|${dateKey}|${puzzleId}`
  matches: [],
};

function loadFallbackFile() {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    (raw.users || []).forEach((u) => memState.users.set(u.userId, u));
    (raw.dailyScores || []).forEach((s) =>
      memState.dailyScores.set(`${s.userId}|${s.dateKey}|${s.puzzleId}`, s)
    );
    memState.matches = raw.matches || [];
  } catch {
    // ignore corrupt fallback file
  }
}

function saveFallbackFile() {
  try {
    const payload = {
      users: Array.from(memState.users.values()),
      dailyScores: Array.from(memState.dailyScores.values()),
      matches: memState.matches.slice(-500),
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2));
  } catch {
    // ignore write issues
  }
}

export async function initStore(mongoUri) {
  if (!mongoUri) {
    loadFallbackFile();
    console.log('[store] No MONGODB_URI set — running with local JSON fallback store.');
    return { mode: 'memory-json' };
  }
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
    useMongo = true;
    console.log('[store] Connected to MongoDB via Mongoose.');
    return { mode: 'mongodb' };
  } catch (err) {
    loadFallbackFile();
    console.warn('[store] MongoDB unavailable, using JSON fallback:', err.message);
    return { mode: 'memory-json' };
  }
}

export function getStoreMode() {
  return useMongo ? 'mongodb' : 'memory-json';
}

export async function upsertUser(data) {
  const userId = String(data.id || data.userId || '').slice(0, 64);
  if (!userId) return null;
  const doc = {
    userId,
    name: String(data.name || 'Speedster').slice(0, 24),
    tag: String(data.tag || '#0000').slice(0, 10),
    avatar: String(data.avatar || 'NR').slice(0, 3),
    elo: Math.max(400, Number(data.elo) || 1200),
    coins: Math.max(0, Number(data.coins) || 0),
    xp: Math.max(0, Number(data.xp) || 0),
    weeklyXp: Math.max(0, Number(data.weeklyXp) || 0),
    currentStreak: Math.max(0, Number(data.currentStreak) || 0),
    duelsWon: Math.max(0, Number(data.duelsWon) || 0),
    duelsPlayed: Math.max(0, Number(data.duelsPlayed) || 0),
  };

  if (useMongo) {
    return UserModel.findOneAndUpdate({ userId }, doc, { upsert: true, new: true }).lean();
  }
  memState.users.set(userId, doc);
  saveFallbackFile();
  return doc;
}

export async function upsertDailyScore(payload) {
  const key = `${payload.userId}|${payload.dateKey}|${payload.puzzleId}`;
  const doc = {
    userId: String(payload.userId),
    name: String(payload.name || 'Speedster').slice(0, 24),
    avatar: String(payload.avatar || 'NR').slice(0, 3),
    dateKey: String(payload.dateKey),
    puzzleId: String(payload.puzzleId),
    timeSeconds: Math.max(1, Number(payload.timeSeconds) || 1),
    mistakes: Math.max(0, Number(payload.mistakes) || 0),
  };

  if (useMongo) {
    const existing = await DailyScoreModel.findOne({
      userId: doc.userId,
      dateKey: doc.dateKey,
      puzzleId: doc.puzzleId,
    });
    if (existing && existing.timeSeconds <= doc.timeSeconds) {
      return existing.toObject();
    }
    return DailyScoreModel.findOneAndUpdate(
      { userId: doc.userId, dateKey: doc.dateKey, puzzleId: doc.puzzleId },
      doc,
      { upsert: true, new: true }
    ).lean();
  }

  const prev = memState.dailyScores.get(key);
  if (!prev || doc.timeSeconds < prev.timeSeconds) {
    memState.dailyScores.set(key, doc);
    saveFallbackFile();
  }
  return memState.dailyScores.get(key);
}

export async function saveMatchRecord(userId, match) {
  const entry = {
    userId: String(userId),
    matchId: String(match.id || `m-${Date.now()}`),
    mode: String(match.mode || 'bot'),
    format: String(match.format || 'blitz_60'),
    category: String(match.category || 'mixed'),
    opponentName: String(match.opponentName || 'Rival'),
    opponentElo: Number(match.opponentElo) || 1200,
    playerScore: Number(match.playerScore) || 0,
    opponentScore: Number(match.opponentScore) || 0,
    result: ['win', 'loss', 'draw'].includes(match.result) ? match.result : 'draw',
    eloDelta: Number(match.eloDelta) || 0,
    avgReactionMs: Number(match.avgReactionMs) || 0,
    accuracy: Number(match.accuracy) || 0,
    createdAt: new Date().toISOString(),
  };

  if (useMongo) {
    return MatchHistoryModel.create(entry);
  }
  memState.matches.push(entry);
  if (memState.matches.length > 500) memState.matches = memState.matches.slice(-500);
  saveFallbackFile();
  return entry;
}

export async function getLeaderboardEntries(dateKey) {
  const users = useMongo
    ? await UserModel.find().sort({ elo: -1 }).limit(100).lean()
    : Array.from(memState.users.values());

  const scores = useMongo
    ? await DailyScoreModel.find({ dateKey }).lean()
    : Array.from(memState.dailyScores.values()).filter((s) => s.dateKey === dateKey);

  const byUser = new Map();
  for (const s of scores) {
    const agg = byUser.get(s.userId) || { total: 0, count: 0 };
    agg.total += s.timeSeconds;
    agg.count += 1;
    byUser.set(s.userId, agg);
  }

  return users
    .map((u) => {
      const agg = byUser.get(u.userId);
      return {
        id: u.userId,
        name: u.name,
        avatar: u.avatar,
        elo: u.elo,
        weeklyXp: u.weeklyXp,
        streak: u.currentStreak,
        dailyTotalTime: agg ? agg.total : null,
        dailySolvedCount: agg ? agg.count : 0,
      };
    })
    .sort((a, b) => b.elo - a.elo);
}
