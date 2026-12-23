import { useEffect, useState } from 'react';
import {
  Bot,
  Copy,
  Infinity as InfinityIcon,
  Loader2,
  MessageCircle,
  Smartphone,
  Swords,
  Timer,
  Users,
  Wifi,
  Zap,
} from 'lucide-react';
import type { DuelFormat, MathCategory, MathProblem } from '../../types';
import { CATEGORY_META } from '../../lib/mathProblems';
import { useStore } from '../../store/useStore';
import { getRankTier } from '../../lib/elo';
import { buildRoomInviteShare, openWhatsAppShare, shareOrCopy } from '../../lib/share';
import { checkServerHealth, getSocket } from '../../lib/socket';
import { DuelLive, type DuelConfig } from '../arena/DuelLive';
import { PassAndPlay } from '../arena/PassAndPlay';
import { QuickPractice } from '../arena/QuickPractice';
import { useTheme } from '../../lib/theme';
import { sfx } from '../../lib/sound';

const BOT_POOL = [
  { name: 'BlitzBot Rookie', avatar: 'B1', offset: -120 },
  { name: 'ApexCalc AI', avatar: 'AC', offset: 0 },
  { name: 'NeuralRush', avatar: 'NR', offset: 110 },
  { name: 'SigmaCore', avatar: 'SC', offset: 220 },
];

function makeLocalRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function ArenaScreen() {
  const profile = useStore((s) => s.profile);
  const pendingRoomCode = useStore((s) => s.pendingRoomCode);
  const setPendingRoomCode = useStore((s) => s.setPendingRoomCode);
  const pushToast = useStore((s) => s.pushToast);
  const serverOnline = useStore((s) => s.serverOnline);
  const setServerOnline = useStore((s) => s.setServerOnline);
  const activeView = useStore((s) => s.arenaView);
  const setActiveView = useStore((s) => s.setArenaView);
  const { isVibrant, isCobaltDark } = useTheme();

  const [format, setFormat] = useState<DuelFormat>('blitz_60');
  const [category, setCategory] = useState<MathCategory>('mixed');
  const [duelConfig, setDuelConfig] = useState<DuelConfig | null>(null);

  // Matchmaking / Friend Room states
  const [queueing, setQueueing] = useState(false);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [joinInput, setJoinInput] = useState('');
  const [roomError, setRoomError] = useState<string | null>(null);
  const [roomCreating, setRoomCreating] = useState(false);

  // Probe server health when visiting Arena
  useEffect(() => {
    if (profile.settings.offlineOnly) {
      setServerOnline(false);
      return;
    }
    checkServerHealth(profile.settings.serverUrl).then(setServerOnline);
  }, [profile.settings.serverUrl, profile.settings.offlineOnly, setServerOnline]);

  // Auto-populate deep-linked ?room=XXXXXX
  useEffect(() => {
    if (pendingRoomCode) {
      setJoinInput(pendingRoomCode);
      setPendingRoomCode(null);
      pushToast(`Room ${pendingRoomCode} ready`, 'cyan', 'Tap Join Room to duel');
    }
  }, [pendingRoomCode, setPendingRoomCode, pushToast]);

  const formatLabel = format === 'blitz_60' ? '60s Blitz' : 'First to 15';
  const categoryLabel = CATEGORY_META.find((c) => c.id === category)?.label ?? 'Mixed Blitz';

  const launchBotDuel = (offset = 0, nameOverride?: string, avatarOverride?: string) => {
    sfx.select();
    const oppElo = Math.max(700, profile.elo + offset);
    const bot = BOT_POOL.find((b) => b.offset === offset) ?? BOT_POOL[1];
    setQueueing(false);
    setRoomCode(null);
    setDuelConfig({
      mode: 'bot',
      format,
      category,
      opponentName: nameOverride ?? bot.name,
      opponentAvatar: avatarOverride ?? bot.avatar,
      opponentElo: oppElo,
    });
    setActiveView('duel');
  };

  const handleQuickMatch = () => {
    sfx.select();
    setQueueing(true);
    setRoomError(null);

    if (!serverOnline || profile.settings.offlineOnly) {
      // Smooth short matchmaking animation -> Elo-matched AI bot
      setTimeout(() => {
        launchBotDuel(Math.round((Math.random() - 0.5) * 90), 'Rival AI', 'AI');
      }, 1100);
      return;
    }

    const socket = getSocket(profile.settings.serverUrl);
    if (!socket.connected) socket.connect();

    const fallbackTimer = setTimeout(() => {
      socket.emit('queue:leave');
      pushToast('No live player yet', 'amber', 'Matched against an Elo-equal AI!');
      launchBotDuel(0, 'ArenaBot', 'AB');
    }, 4500);

    const onStart = (data: {
      code: string;
      format: DuelFormat;
      category: MathCategory;
      players: Array<{ id: string; name: string; avatar: string; elo: number }>;
      problems: MathProblem[];
    }) => {
      clearTimeout(fallbackTimer);
      socket.off('room:start', onStart);
      const opp = data.players.find((p) => p.id !== socket.id) ?? {
        name: 'Challenger',
        avatar: 'CH',
        elo: profile.elo,
      };
      setQueueing(false);
      setDuelConfig({
        mode: 'online',
        format: data.format,
        category: data.category,
        opponentName: opp.name,
        opponentAvatar: opp.avatar,
        opponentElo: opp.elo,
        roomCode: data.code,
        problems: data.problems,
        socket,
      });
      setActiveView('duel');
    };

    socket.on('room:start', onStart);
    socket.emit(
      'queue:join',
      {
        name: profile.name,
        avatar: profile.avatar,
        elo: profile.elo,
        format,
        category,
      },
      (res?: { ok: boolean }) => {
        if (!res?.ok) {
          clearTimeout(fallbackTimer);
          launchBotDuel(0, 'ArenaBot', 'AB');
        }
      }
    );
  };

  const handleCreateRoom = () => {
    sfx.select();
    setRoomError(null);
    setRoomCreating(true);

    if (!serverOnline || profile.settings.offlineOnly) {
      const code = makeLocalRoomCode();
      setRoomCode(code);
      setRoomCreating(false);
      pushToast(`Room ${code} created`, 'cyan', 'Share on WhatsApp (start server for live sync)');
      return;
    }

    const socket = getSocket(profile.settings.serverUrl);
    if (!socket.connected) socket.connect();

    const onStart = (data: {
      code: string;
      format: DuelFormat;
      category: MathCategory;
      players: Array<{ id: string; name: string; avatar: string; elo: number }>;
      problems: MathProblem[];
    }) => {
      socket.off('room:start', onStart);
      const opp = data.players.find((p) => p.id !== socket.id) ?? {
        name: 'Friend',
        avatar: 'FR',
        elo: profile.elo,
      };
      setRoomCode(null);
      setDuelConfig({
        mode: 'friend',
        format: data.format,
        category: data.category,
        opponentName: opp.name,
        opponentAvatar: opp.avatar,
        opponentElo: opp.elo,
        roomCode: data.code,
        problems: data.problems,
        socket,
      });
      setActiveView('duel');
    };

    socket.on('room:start', onStart);
    socket.emit(
      'room:create',
      {
        name: profile.name,
        avatar: profile.avatar,
        elo: profile.elo,
        format,
        category,
      },
      (res?: { ok: boolean; code?: string }) => {
        setRoomCreating(false);
        if (res?.ok && res.code) {
          setRoomCode(res.code);
          pushToast(`Room ${res.code} live!`, 'emerald', 'Waiting for your friend');
        } else {
          setRoomCode(makeLocalRoomCode());
        }
      }
    );
  };

  const handleJoinRoom = () => {
    const code = joinInput.trim().toUpperCase();
    if (code.length < 4) {
      setRoomError('Enter a valid room code');
      return;
    }
    setRoomError(null);
    if (!serverOnline || profile.settings.offlineOnly) {
      setRoomError('Live server offline — start `npm run server` or challenge a Bot / Pass & Play!');
      return;
    }

    const socket = getSocket(profile.settings.serverUrl);
    if (!socket.connected) socket.connect();

    const onStart = (data: {
      code: string;
      format: DuelFormat;
      category: MathCategory;
      players: Array<{ id: string; name: string; avatar: string; elo: number }>;
      problems: MathProblem[];
    }) => {
      socket.off('room:start', onStart);
      const opp = data.players.find((p) => p.id !== socket.id) ?? {
        name: 'Host',
        avatar: 'HS',
        elo: profile.elo,
      };
      setDuelConfig({
        mode: 'friend',
        format: data.format,
        category: data.category,
        opponentName: opp.name,
        opponentAvatar: opp.avatar,
        opponentElo: opp.elo,
        roomCode: data.code,
        problems: data.problems,
        socket,
      });
      setActiveView('duel');
    };

    socket.on('room:start', onStart);
    socket.emit(
      'room:join',
      { code, name: profile.name, avatar: profile.avatar, elo: profile.elo },
      (res?: { ok: boolean; error?: string }) => {
        if (!res?.ok) {
          socket.off('room:start', onStart);
          setRoomError(res?.error ?? 'Could not join room');
        }
      }
    );
  };

  if (activeView === 'duel' && duelConfig) {
    return (
      <DuelLive
        config={duelConfig}
        onExit={() => {
          setActiveView('lobby');
          setDuelConfig(null);
        }}
        onRematch={() => {
          if (duelConfig.mode === 'bot') {
            setDuelConfig({ ...duelConfig, problems: undefined });
            // Force clean remount
            setActiveView('lobby');
            setTimeout(() => setActiveView('duel'), 0);
          } else {
            setActiveView('lobby');
          }
        }}
      />
    );
  }

  if (activeView === 'pass_play') {
    return <PassAndPlay category={category} onExit={() => setActiveView('lobby')} />;
  }

  if (activeView === 'practice') {
    return (
      <QuickPractice
        mode="practice"
        initialCategory={category}
        onExit={() => setActiveView('lobby')}
      />
    );
  }

  if (activeView === 'endless') {
    return (
      <QuickPractice
        mode="endless"
        initialCategory={category}
        onExit={() => setActiveView('lobby')}
      />
    );
  }

  const tier = getRankTier(profile.elo);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-32 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-fg tracking-tight">Competitive Arena</h1>
          <p className="text-xs text-muted mt-0.5">
            Ranked 1v1 duels •{' '}
            <span className={`font-bold ${tier.badgeText}`}>
              {tier.name} ({profile.elo} Elo)
            </span>
          </p>
        </div>

        {serverOnline && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-[#14251F] dark:border-[#1E3B30] dark:text-emerald-300">
            <Wifi className="w-3 h-3" />
            Live
          </span>
        )}
      </div>

      {/* Format + Category Selector */}
      <div className="glass-panel rounded-[24px] p-4 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              setFormat('blitz_60');
            }}
            className={`h-10 rounded-full border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              format === 'blitz_60'
                ? 'btn-ink border-transparent'
                : 'bg-surface-alt border-line text-muted hover:text-fg'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            60s Blitz
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              setFormat('first_to_15');
            }}
            className={`h-10 rounded-full border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              format === 'first_to_15'
                ? 'btn-ink border-transparent'
                : 'bg-surface-alt border-line text-muted hover:text-fg'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            First to 15
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_META.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                sfx.tap();
                setCategory(c.id);
              }}
              className={`h-8 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition ${
                category === c.id
                  ? isVibrant
                    ? 'bg-violet-500/20 text-violet-100 border-violet-400/45 shadow-[0_0_12px_rgba(124,58,237,0.28)]'
                    : isCobaltDark
                      ? 'bg-[#4D5DFC] text-white border-[#4D5DFC]'
                      : 'bg-sky-100 text-sky-800 border-sky-200'
                  : 'bg-surface-alt border-line text-muted hover:text-fg'
              }`}
            >
              <span className="num-mono font-bold">{c.symbol}</span>
              <span>{c.short}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Primary Quick Match Card */}
      <button
        type="button"
        disabled={queueing}
        onClick={handleQuickMatch}
        className="w-full rounded-[24px] p-5 text-left flex items-center justify-between gap-4 disabled:opacity-80 theme-arena-quick hover:opacity-95 transition-all"
      >
        <div className="flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              isVibrant
                ? 'bg-white/20 text-white'
                : 'bg-white/10 dark:bg-slate-900/10'
            }`}
          >
            {queueing ? <Loader2 className="w-5 h-5 animate-spin" /> : <Swords className="w-5 h-5" />}
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-tight">
              {queueing ? 'Matching opponent...' : 'Quick 1v1 Match'}
            </div>
            <div className="text-xs opacity-80 font-medium">
              {formatLabel} • {categoryLabel} • Ranked Elo
            </div>
          </div>
        </div>
        <span className="num-mono text-xs font-bold px-4 py-1.5 rounded-full theme-arena-quick-pill">
          PLAY
        </span>
      </button>

      {/* Play with Friends (WhatsApp Room) */}
      <div className="glass-panel rounded-[24px] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-[#14251F] dark:text-emerald-300 dark:border-[#1E3B30] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-fg">Play with Friends</h2>
              <p className="text-[11px] text-muted">One-tap WhatsApp duel invite</p>
            </div>
          </div>

          {!roomCode && (
            <button
              type="button"
              onClick={handleCreateRoom}
              disabled={roomCreating}
              className="btn-emerald h-9 px-4 rounded-full text-xs"
            >
              {roomCreating ? 'Creating...' : 'Create Room'}
            </button>
          )}
        </div>

        {roomCode && (
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 dark:bg-[#121F1A] dark:border-[#1E3B30] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-bold">
                  Room Code {serverOnline ? '(Waiting for friend...)' : '(Share code)'}
                </div>
                <div className="num-mono text-2xl font-black text-fg tracking-[0.2em]">
                  {roomCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRoomCode(null)}
                className="text-xs font-semibold text-muted hover:text-fg px-2 py-1"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const p = buildRoomInviteShare(roomCode, formatLabel, categoryLabel);
                  openWhatsAppShare(p.whatsappText);
                }}
                className="btn-emerald h-10 rounded-full text-xs flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                Share on WhatsApp
              </button>
              <button
                type="button"
                onClick={async () => {
                  const p = buildRoomInviteShare(roomCode, formatLabel, categoryLabel);
                  await shareOrCopy(p);
                  pushToast('Invite link copied', 'cyan');
                }}
                className="btn-secondary h-10 rounded-full text-xs flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy Invite
              </button>
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={joinInput}
            onChange={(e) => setJoinInput(e.target.value.toUpperCase().slice(0, 8))}
            placeholder="Enter friend room code"
            className="flex-1 h-11 rounded-full bg-surface-alt border border-line px-4 num-mono text-sm text-fg placeholder:text-subtle focus:outline-none focus:border-line-strong"
          />
          <button
            type="button"
            onClick={handleJoinRoom}
            className="btn-ink h-11 px-5 rounded-full text-xs"
          >
            Join
          </button>
        </div>
        {roomError && <p className="text-[11px] font-medium text-red-600 dark:text-red-400 px-1">{roomError}</p>}
      </div>

      {/* Practice vs Elo-matched AI Bot */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-[0.12em] text-muted">
          <Bot className="w-4 h-4" />
          vs. AI Bot
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {BOT_POOL.map((bot) => {
            const bElo = Math.max(700, profile.elo + bot.offset);
            const bTier = getRankTier(bElo);
            return (
              <button
                key={bot.name}
                type="button"
                onClick={() => launchBotDuel(bot.offset)}
                className="glass-panel rounded-[20px] p-3.5 text-left hover:-translate-y-0.5 hover:border-line-strong active:scale-[0.98] transition"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="num-mono w-8 h-8 rounded-xl bg-amber-50 text-amber-700 border border-amber-100 dark:bg-[#1C2532] dark:text-slate-200 dark:border-[#2A3546] text-[11px] font-extrabold flex items-center justify-center">
                    {bot.avatar}
                  </span>
                  <span className={`num-mono text-[11px] font-bold ${bTier.badgeText}`}>{bElo}</span>
                </div>
                <div className="text-xs font-extrabold text-fg truncate">{bot.name}</div>
                <div className="text-[10px] text-muted mt-0.5">
                  {bot.offset < 0 ? 'Warmup' : bot.offset === 0 ? 'Even Match' : bot.offset < 200 ? 'Tough' : 'Boss'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Split-Screen, Practice & Endless Rush */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => {
            sfx.select();
            setActiveView('pass_play');
          }}
          className="glass-panel rounded-[22px] p-4 text-left hover:-translate-y-0.5 hover:border-line-strong transition"
        >
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 dark:bg-[#1C2532] dark:text-slate-200 dark:border-[#2A3546] flex items-center justify-center mb-3">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="text-sm font-extrabold text-fg">Pass & Play</div>
          <div className="text-[11px] text-muted mt-0.5">
            Local 2-player split-screen
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.select();
            setActiveView('practice');
          }}
          className="glass-panel rounded-[22px] p-4 text-left hover:-translate-y-0.5 hover:border-line-strong transition"
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-[#14251F] dark:text-emerald-300 dark:border-[#1E3B30] flex items-center justify-center mb-3">
            <Timer className="w-5 h-5" />
          </div>
          <div className="text-sm font-extrabold text-fg">Quick Practice</div>
          <div className="text-[11px] text-muted mt-0.5">
            Timed drills up to Beast Mode
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.select();
            setActiveView('endless');
          }}
          className="glass-panel rounded-[22px] p-4 text-left hover:-translate-y-0.5 hover:border-line-strong transition"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 dark:bg-[#1D1B16] dark:text-amber-300 dark:border-[#352F20] flex items-center justify-center mb-3">
            <InfinityIcon className="w-5 h-5" />
          </div>
          <div className="text-sm font-extrabold text-fg">Endless Rush</div>
          <div className="text-[11px] text-muted mt-0.5">
            3 lives • Streak bonus time
          </div>
        </button>
      </div>
    </div>
  );
}
