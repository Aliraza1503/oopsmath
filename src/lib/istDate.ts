const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
// Epoch for OopsMath daily puzzle numbering (IST 2026-09-06 -> #108 on 2026-12-23, matching crisp progression!)
const OOPSMATH_EPOCH_UTC_MS = Date.UTC(2026, 8, 6);

export function getIstNow(date: Date = new Date()): Date {
  return new Date(date.getTime() + IST_OFFSET_MS);
}

/** Returns YYYY-MM-DD strictly in Asia/Kolkata (IST, UTC+5:30). */
export function getIstDateKey(date: Date = new Date()): string {
  const ist = getIstNow(date);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parses YYYY-MM-DD to UTC midnight ms (for day diffs). */
export function dateKeyToDayIndex(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function dayDiffIst(fromKey: string, toKey: string): number {
  return dateKeyToDayIndex(toKey) - dateKeyToDayIndex(fromKey);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Deterministic daily puzzle number (e.g. #108). */
export function getDailyPuzzleNumber(dateKey: string = getIstDateKey()): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const curUtc = Date.UTC(y, m - 1, d);
  const diff = Math.floor((curUtc - OOPSMATH_EPOCH_UTC_MS) / 86_400_000);
  return Math.max(1, diff + 1);
}

/** ISO-like week identifier in IST for weekly XP tracking. */
export function getIstWeekKey(date: Date = new Date()): string {
  const ist = getIstNow(date);
  const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/** Returns remaining hours, minutes, seconds until next 12:00 AM IST. */
export function getCountdownToIstMidnight(now: Date = new Date()): {
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
} {
  const ist = getIstNow(now);
  const nextMidnightIst = Date.UTC(
    ist.getUTCFullYear(),
    ist.getUTCMonth(),
    ist.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextMidnightIst - ist.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    hours,
    minutes,
    seconds,
    formatted: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
  };
}

export function formatTimer(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function getLastNDaysKeys(n: number, endKey: string = getIstDateKey()): string[] {
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    keys.push(shiftDateKey(endKey, -i));
  }
  return keys;
}
