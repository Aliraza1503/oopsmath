import type { DailyPuzzleResult, MatchRecord, PuzzleId, SharePayload } from '../types';
import { formatTimer, getDailyPuzzleNumber, getIstDateKey } from './istDate';

const PUZZLE_SHORT: Record<PuzzleId, string> = {
  maze: 'Maze',
  cross: 'Cross',
  sudoku: 'Sudoku',
  kenken: 'KenKen',
  memory: 'Flash',
};

export function openWhatsAppShare(text: string) {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function shareOrCopy(payload: SharePayload): Promise<'shared' | 'copied'> {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title: payload.title,
        text: payload.whatsappText,
      });
      return 'shared';
    } catch {
      // User cancelled or unsupported; fallback to copy
    }
  }
  try {
    await navigator.clipboard.writeText(payload.whatsappText);
  } catch {
    const el = document.createElement('textarea');
    el.value = payload.whatsappText;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
  }
  return 'copied';
}

export function buildDailySummaryShare(
  results: Partial<Record<PuzzleId, DailyPuzzleResult>>,
  streak: number,
  elo: number,
  dateKey: string = getIstDateKey()
): SharePayload {
  const puzzleNum = getDailyPuzzleNumber(dateKey);
  const order: PuzzleId[] = ['maze', 'cross', 'sudoku', 'kenken', 'memory'];
  const solvedParts: string[] = [];
  const gridSquares: string[] = [];
  let solvedCount = 0;
  let totalTime = 0;

  order.forEach((id) => {
    const r = results[id];
    if (r?.solved) {
      solvedCount++;
      totalTime += r.timeSeconds;
      solvedParts.push(`${PUZZLE_SHORT[id]} ${formatTimer(r.timeSeconds)}`);
      gridSquares.push(r.mistakes === 0 && r.hintsUsed === 0 ? '🟩' : '🟨');
    } else {
      gridSquares.push('⬛');
    }
  });

  const headline = `OopsMath Daily #${puzzleNum}`;
  const inlineSummary = solvedParts.length > 0 ? solvedParts.join(' | ') : 'Daily warmup ready';
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://numrush-lyart.vercel.app';

  const whatsappText = [
    `${headline} • ${inlineSummary} | Streak: ${streak} 🔥`,
    `${gridSquares.join('')} (${solvedCount}/5 solved • ${elo} Elo)`,
    `Beat my time on OopsMath (free, zero ads): ${origin}`,
  ].join('\n');

  return {
    title: headline,
    headline: `${headline} • ${solvedCount}/5`,
    bodyText: inlineSummary,
    whatsappText,
    gridLines: [`${gridSquares.join(' ')}  ${solvedCount}/5`],
    stats: [
      { label: 'Solved', value: `${solvedCount}/5`, tone: 'emerald' },
      { label: 'Total Time', value: solvedCount ? formatTimer(totalTime) : '--:--', tone: 'cyan' },
      { label: 'Streak', value: `${streak}d`, tone: 'amber' },
    ],
    shareUrl: origin,
  };
}

export function buildSinglePuzzleShare(
  result: DailyPuzzleResult,
  streak: number,
  puzzleTitle: string
): SharePayload {
  const puzzleNum = getDailyPuzzleNumber(result.dateKey);
  const squares =
    result.mistakes === 0 && result.hintsUsed === 0
      ? '🟩🟩🟩🟩🟩'
      : result.mistakes <= 1 && result.hintsUsed <= 1
        ? '🟩🟩🟩🟨🟩'
        : '🟩🟨🟩🟨🟩';
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://numrush-lyart.vercel.app';
  const tag = result.mistakes === 0 ? 'Flawless!' : `${result.mistakes} mist.`;

  const whatsappText = [
    `OopsMath Daily #${puzzleNum} • ${puzzleTitle} ${formatTimer(result.timeSeconds)} (${tag}) | Streak: ${streak} 🔥`,
    `${squares}`,
    `Can you solve today's grid faster? ${origin}`,
  ].join('\n');

  return {
    title: `OopsMath #${puzzleNum} — ${puzzleTitle}`,
    headline: `${puzzleTitle} Solved!`,
    bodyText: `Finished in ${formatTimer(result.timeSeconds)} • ${tag}`,
    whatsappText,
    gridLines: [squares],
    stats: [
      { label: 'Time', value: formatTimer(result.timeSeconds), tone: 'cyan' },
      { label: 'Mistakes', value: String(result.mistakes), tone: result.mistakes === 0 ? 'emerald' : 'amber' },
      { label: 'Streak', value: `${streak}d`, tone: 'amber' },
    ],
    shareUrl: origin,
  };
}

export function buildDuelShare(match: MatchRecord, newElo: number): SharePayload {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://numrush-lyart.vercel.app';
  const outcomeWord = match.result === 'win' ? 'WON' : match.result === 'loss' ? 'PLAYED' : 'DREW';
  const deltaStr = match.eloDelta >= 0 ? `+${match.eloDelta}` : String(match.eloDelta);
  const bar =
    match.result === 'win' ? '🟦🟦🟦🟦🟦 ⚡ 🟧🟧' : match.result === 'loss' ? '🟦🟦 ⚡ 🟧🟧🟧🟧' : '🟦🟦🟦 ⚡ 🟧🟧🟧';

  const whatsappText = [
    `OopsMath 1v1 Duel • I ${outcomeWord} vs ${match.opponentName} (${match.playerScore}-${match.opponentScore})!`,
    `${bar} • ${deltaStr} Elo (${newElo})`,
    `Avg speed: ${match.avgReactionMs}ms | Accuracy: ${match.accuracy}%`,
    `Challenge me live: ${origin}/?tab=arena`,
  ].join('\n');

  return {
    title: 'OopsMath 1v1 Result',
    headline: match.result === 'win' ? 'Arena Victory!' : match.result === 'draw' ? 'Deadlock Draw' : 'Rematch Ready',
    bodyText: `${match.playerScore} – ${match.opponentScore} vs ${match.opponentName}`,
    whatsappText,
    gridLines: [bar],
    stats: [
      { label: 'Score', value: `${match.playerScore}-${match.opponentScore}`, tone: 'cyan' },
      { label: 'Elo', value: `${deltaStr} (${newElo})`, tone: match.eloDelta >= 0 ? 'emerald' : 'amber' },
      { label: 'Speed', value: `${match.avgReactionMs}ms`, tone: 'cyan' },
    ],
    shareUrl: `${origin}/?tab=arena`,
  };
}

export function buildAppInviteShare(streak: number, elo: number): SharePayload {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://numrush-lyart.vercel.app';
  const whatsappText = [
    `⚡ Play OopsMath with me — Daily Math Puzzles & Live 1v1 Speed Duels!`,
    `Zero ads, free forever, installs right to your phone Home Screen.`,
    `My stats: ${elo} Elo • ${streak}d streak 🔥`,
    `Tap to play & install: ${origin}`,
  ].join('\n');

  return {
    title: 'OopsMath App',
    headline: 'Invite Friends to OopsMath',
    bodyText: 'Installs on Android & iPhone • Zero ads',
    whatsappText,
    gridLines: ['⚡ + − × ÷  •  1v1 DUELS'],
    stats: [
      { label: 'Puzzles', value: '5 Daily', tone: 'emerald' },
      { label: 'Your Elo', value: String(elo), tone: 'cyan' },
      { label: 'Ads', value: 'ZERO', tone: 'amber' },
    ],
    shareUrl: origin,
  };
}

export function buildRoomInviteShare(roomCode: string, formatLabel: string, categoryLabel: string): SharePayload {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://numrush-lyart.vercel.app';
  const link = `${origin}/?room=${roomCode}`;
  const whatsappText = [
    `⚡ OopsMath 1v1 Speed Duel Invite!`,
    `Mode: ${formatLabel} • ${categoryLabel}`,
    `Room Code: ${roomCode}`,
    `Tap to join my duel (zero ads, instant play): ${link}`,
  ].join('\n');

  return {
    title: `OopsMath Room ${roomCode}`,
    headline: `Room ${roomCode}`,
    bodyText: `${formatLabel} • ${categoryLabel}`,
    whatsappText,
    gridLines: [`CODE: ${roomCode}`],
    stats: [
      { label: 'Room', value: roomCode, tone: 'cyan' },
      { label: 'Format', value: formatLabel, tone: 'amber' },
      { label: 'Topic', value: categoryLabel, tone: 'emerald' },
    ],
    shareUrl: link,
  };
}
