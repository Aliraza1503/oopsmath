import type { LeaderboardEntry, MatchRecord, UserProfile } from '../types';
import { hasConfiguredBackend } from './socket';

const DEFAULT_ENV_SERVER = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim() || '';

function apiBase(serverUrl: string): string {
  const raw =
    serverUrl && serverUrl.trim().length > 0
      ? serverUrl.trim()
      : DEFAULT_ENV_SERVER;
  return raw ? raw.replace(/\/$/, '') : '';
}

export async function syncProfileToServer(profile: UserProfile): Promise<boolean> {
  if (profile.settings.offlineOnly || !hasConfiguredBackend(profile.settings.serverUrl)) return false;
  try {
    const res = await fetch(`${apiBase(profile.settings.serverUrl)}/api/users/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: profile.id,
        name: profile.name,
        tag: profile.tag,
        avatar: profile.avatar,
        elo: profile.elo,
        coins: profile.coins,
        xp: profile.xp,
        weeklyXp: profile.weeklyXp,
        currentStreak: profile.currentStreak,
        duelsWon: profile.duelsWon,
        duelsPlayed: profile.duelsPlayed,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function submitDailyScoreToServer(
  serverUrl: string,
  offlineOnly: boolean,
  payload: {
    userId: string;
    name: string;
    avatar: string;
    dateKey: string;
    puzzleId: string;
    timeSeconds: number;
    mistakes: number;
  }
): Promise<boolean> {
  if (offlineOnly || !hasConfiguredBackend(serverUrl)) return false;
  try {
    const res = await fetch(`${apiBase(serverUrl)}/api/daily/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function recordMatchToServer(
  serverUrl: string,
  offlineOnly: boolean,
  userId: string,
  match: MatchRecord
): Promise<boolean> {
  if (offlineOnly || !hasConfiguredBackend(serverUrl)) return false;
  try {
    const res = await fetch(`${apiBase(serverUrl)}/api/matches`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, match }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchLeaderboardFromServer(
  serverUrl: string,
  offlineOnly: boolean,
  dateKey: string
): Promise<LeaderboardEntry[] | null> {
  if (offlineOnly || !hasConfiguredBackend(serverUrl)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(`${apiBase(serverUrl)}/api/leaderboard?dateKey=${encodeURIComponent(dateKey)}`, {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { entries?: LeaderboardEntry[] };
    return Array.isArray(data.entries) ? data.entries : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
