import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, MessageCircle, RotateCcw, Share2, Swords, Trophy, Zap } from 'lucide-react';
import type { DuelFormat, MatchRecord, MathCategory, MathProblem } from '../../types';
import { eloToDifficulty, generateProblemDeck } from '../../lib/mathProblems';
import { NumPad } from '../ui/NumPad';
import { useStore } from '../../store/useStore';
import { sfx } from '../../lib/sound';
import { haptics } from '../../lib/haptics';
import { fireWinConfetti } from '../../lib/confetti';
import { buildDuelShare, openWhatsAppShare } from '../../lib/share';
import { getRankTier } from '../../lib/elo';
import type { Socket } from 'socket.io-client';

export interface DuelConfig {
  mode: 'bot' | 'online' | 'friend';
  format: DuelFormat;
  category: MathCategory;
  opponentName: string;
  opponentAvatar: string;
  opponentElo: number;
  roomCode?: string;
  problems?: MathProblem[];
  socket?: Socket | null;
}

interface DuelLiveProps {
  config: DuelConfig;
  onExit: () => void;
  onRematch?: () => void;
}

export function DuelLive({ config, onExit, onRematch }: DuelLiveProps) {
  const profile = useStore((s) => s.profile);
  const recordDuelMatch = useStore((s) => s.recordDuelMatch);
  const recordOperationAttempt = useStore((s) => s.recordOperationAttempt);
  const openShareModal = useStore((s) => s.openShareModal);

  const isBlitz = config.format === 'blitz_60';
  const targetScore = 15;
  const maxTime = 60;

  const deck = useMemo(() => {
    if (config.problems && config.problems.length > 0) return config.problems;
    const diff = eloToDifficulty(Math.round((profile.elo + config.opponentElo) / 2));
    return generateProblemDeck(config.category, diff, 80, `duel-${Date.now()}-${Math.random()}`);
  }, [config.problems, config.category, config.opponentElo, profile.elo]);

  const [countdown, setCountdown] = useState(3);
  const [phase, setPhase] = useState<'countdown' | 'playing' | 'finished'>('countdown');
  const [timeLeft, setTimeLeft] = useState(maxTime);
  const [qIdx, setQIdx] = useState(0);
  const [input, setInput] = useState('');
  const [playerScore, setPlayerScore] = useState(0);
  const [opponentScore, setOpponentScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [correctCombo, setCorrectCombo] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [matchRecord, setMatchRecord] = useState<MatchRecord | null>(null);
  const [reactions, setReactions] = useState<number[]>([]);
  const [opponentDisconnected, setOpponentDisconnected] = useState(false);

  const qStartRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);
  const pScoreRef = useRef(0);
  const oScoreRef = useRef(0);
  const attemptsRef = useRef(0);
  const reactionsRef = useRef<number[]>([]);

  pScoreRef.current = playerScore;
  oScoreRef.current = opponentScore;
  attemptsRef.current = attempts;
  reactionsRef.current = reactions;

  const currentProblem = deck[qIdx % deck.length];

  const concludeMatch = useCallback(
    (finalP: number, finalO: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setPhase('finished');

      const rx = reactionsRef.current;
      const avgMs = rx.length > 0 ? rx.reduce((a, b) => a + b, 0) / rx.length : 0;
      const att = attemptsRef.current;
      const acc = att > 0 ? Math.min(100, (finalP / att) * 100) : 0;

      const rec = recordDuelMatch({
        mode: config.mode,
        format: config.format,
        category: config.category,
        opponentName: config.opponentName,
        opponentElo: config.opponentElo,
        playerScore: finalP,
        opponentScore: finalO,
        avgReactionMs: avgMs,
        accuracy: acc,
        affectElo: true,
      });
      setMatchRecord(rec);

      if (rec.result === 'win') {
        sfx.duelWin();
        haptics.win();
        fireWinConfetti(profile.settings.reduceMotion);
      } else if (rec.result === 'loss') {
        sfx.duelLose();
        haptics.wrong();
      } else {
        sfx.solve();
      }

      if (config.socket && config.roomCode) {
        config.socket.emit('duel:finish', { roomCode: config.roomCode, score: finalP });
      }
    },
    [config, recordDuelMatch, profile.settings.reduceMotion]
  );

  // Countdown 3-2-1-GO
  useEffect(() => {
    if (phase !== 'countdown') return;
    sfx.tick();
    const id = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(id);
          setPhase('playing');
          qStartRef.current = Date.now();
          sfx.duelStart();
          return 0;
        }
        sfx.tick();
        return c - 1;
      });
    }, 750);
    return () => clearInterval(id);
  }, [phase]);

  // Blitz timer
  useEffect(() => {
    if (phase !== 'playing' || !isBlitz) return;
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          concludeMatch(pScoreRef.current, oScoreRef.current);
          return 0;
        }
        if (t <= 11) sfx.tick();
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, isBlitz, concludeMatch]);

  // Bot AI with Elo-matched realistic solve latency
  useEffect(() => {
    if (phase !== 'playing' || config.mode !== 'bot') return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;

    const scheduleBot = () => {
      if (!alive || finishedRef.current) return;
      // Elo 900 -> ~5.6s avg, Elo 1200 -> ~4.0s, Elo 1500 -> ~2.9s, Elo 1850 -> ~2.0s
      const baseMs = Math.max(1500, 6200 - (config.opponentElo - 750) * 3.8);
      const jitter = 0.68 + Math.random() * 0.68;
      const delay = Math.round(baseMs * jitter);

      timer = setTimeout(() => {
        if (!alive || finishedRef.current) return;
        const accuracyChance = Math.min(0.95, 0.72 + (config.opponentElo - 800) / 4500);
        if (Math.random() <= accuracyChance) {
          setOpponentScore((s) => {
            const next = s + 1;
            if (!isBlitz && next >= targetScore) {
              setTimeout(() => concludeMatch(pScoreRef.current, next), 80);
            }
            return next;
          });
        }
        scheduleBot();
      }, delay);
    };

    scheduleBot();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [phase, config.mode, config.opponentElo, isBlitz, concludeMatch]);

  // Online / Friend socket score sync
  useEffect(() => {
    const sock = config.socket;
    if (!sock || config.mode === 'bot') return;

    const onScore = (data: { playerId: string; score: number }) => {
      if (data.playerId !== sock.id) {
        setOpponentScore(data.score);
        if (!isBlitz && data.score >= targetScore) {
          concludeMatch(pScoreRef.current, data.score);
        }
      }
    };
    const onDisconnect = () => setOpponentDisconnected(true);

    sock.on('duel:score', onScore);
    sock.on('duel:opponent_left', onDisconnect);
    return () => {
      sock.off('duel:score', onScore);
      sock.off('duel:opponent_left', onDisconnect);
    };
  }, [config.socket, config.mode, isBlitz, concludeMatch]);

  const submitAnswer = useCallback(
    (raw: string, autoCheck = false) => {
      if (phase !== 'playing' || !raw || raw === '−' || raw === '-') return;
      const parsed = Number(raw.replace('−', '-'));
      if (Number.isNaN(parsed)) return;

      const isCorrect = parsed === currentProblem.answer;
      if (autoCheck && !isCorrect) return;

      const reaction = Date.now() - qStartRef.current;
      setAttempts((a) => a + 1);
      recordOperationAttempt(currentProblem.category, isCorrect, reaction);

      if (isCorrect) {
        sfx.correct();
        haptics.correct();
        setFlash('ok');
        setTimeout(() => setFlash(null), 200);
        setReactions((r) => [...r, reaction]);
        setCorrectCombo((c) => c + 1);
        setInput('');
        setQIdx((i) => i + 1);
        qStartRef.current = Date.now();

        setPlayerScore((prev) => {
          const next = prev + 1;
          if (config.socket && config.roomCode) {
            config.socket.emit('duel:score', { roomCode: config.roomCode, score: next });
          }
          if (!isBlitz && next >= targetScore) {
            setTimeout(() => concludeMatch(next, oScoreRef.current), 60);
          }
          return next;
        });
      } else {
        sfx.wrong();
        haptics.wrong();
        setFlash('bad');
        setTimeout(() => setFlash(null), 260);
        setCorrectCombo(0);
        setInput('');
      }
    },
    [phase, currentProblem, recordOperationAttempt, config.socket, config.roomCode, isBlitz, concludeMatch]
  );

  const handleDigit = useCallback(
    (d: string) => {
      if (phase !== 'playing') return;
      setInput((prev) => {
        if (prev.length >= 6) return prev;
        const next = prev === '0' ? d : prev + d;
        // Snappy Matiks-style auto-advance on exact match!
        if (Number(next) === currentProblem.answer) {
          setTimeout(() => submitAnswer(next, true), 25);
        }
        return next;
      });
    },
    [phase, currentProblem.answer, submitAnswer]
  );

  const handleBackspace = useCallback(() => {
    setInput((prev) => prev.slice(0, -1));
  }, []);

  const handleToggleSign = useCallback(() => {
    setInput((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
  }, []);

  // Desktop keyboard support
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === '-') {
        handleToggleSign();
      } else if (e.key === 'Enter') {
        submitAnswer(input);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, handleDigit, handleBackspace, handleToggleSign, submitAnswer, input]);

  const progressMax = isBlitz ? Math.max(15, playerScore, opponentScore) : targetScore;
  const pPct = Math.min(100, (playerScore / progressMax) * 100);
  const oPct = Math.min(100, (opponentScore / progressMax) * 100);
  const newTier = getRankTier(profile.elo);

  if (phase === 'finished' && matchRecord) {
    const won = matchRecord.result === 'win';
    const draw = matchRecord.result === 'draw';
    const deltaStr = matchRecord.eloDelta >= 0 ? `+${matchRecord.eloDelta}` : String(matchRecord.eloDelta);
    const sharePayload = buildDuelShare(matchRecord, profile.elo);

    return (
      <div className="max-w-lg mx-auto px-4 pt-6 pb-32 space-y-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`glass-panel rounded-[26px] p-6 text-center space-y-4 ${
            won
              ? 'border-emerald-300 dark:border-emerald-800/70'
              : draw
                ? 'border-amber-300 dark:border-amber-800/70'
                : 'border-red-300 dark:border-red-800/70'
          }`}
        >
          <div
            className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center border ${
              won
                ? 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-[#14251F] dark:text-emerald-300 dark:border-[#1E3B30]'
                : draw
                  ? 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-[#232018] dark:text-amber-300 dark:border-[#3D3520]'
                  : 'bg-red-50 text-red-600 border-red-200 dark:bg-[#231416] dark:text-red-300 dark:border-[#4B2327]'
            }`}
          >
            {won ? <Trophy className="w-7 h-7" /> : <Swords className="w-7 h-7" />}
          </div>

          <div>
            <h2 className="text-2xl font-extrabold text-fg tracking-tight">
              {won ? 'Victory!' : draw ? 'Draw!' : 'Defeated'}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              vs {matchRecord.opponentName} ({matchRecord.opponentElo} Elo)
            </p>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-3.5 px-4 rounded-2xl bg-surface-alt border border-line">
            <div>
              <div className="text-[11px] font-bold text-sky-600 dark:text-slate-200 truncate">{profile.name}</div>
              <div className="num-mono text-4xl font-black text-fg">{matchRecord.playerScore}</div>
            </div>
            <div className="text-xs font-bold text-subtle">VS</div>
            <div>
              <div className="text-[11px] font-bold text-amber-600 dark:text-amber-300 truncate">
                {matchRecord.opponentName}
              </div>
              <div className="num-mono text-4xl font-black text-muted">
                {matchRecord.opponentScore}
              </div>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.15, type: 'spring', stiffness: 320, damping: 20 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-surface-soft border border-line"
          >
            <span
              className={`num-mono text-base font-black ${
                matchRecord.eloDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {deltaStr} Elo
            </span>
            <span className="text-subtle">•</span>
            <span className={`num-mono text-sm font-bold ${newTier.badgeText}`}>
              {profile.elo} ({newTier.name})
            </span>
          </motion.div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-2xl bg-surface-alt border border-line py-2.5">
              <div className="text-[10px] text-muted uppercase font-bold">Avg Speed</div>
              <div className="num-mono text-base font-black text-fg mt-0.5">
                {matchRecord.avgReactionMs}ms
              </div>
            </div>
            <div className="rounded-2xl bg-surface-alt border border-line py-2.5">
              <div className="text-[10px] text-muted uppercase font-bold">Accuracy</div>
              <div className="num-mono text-base font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {matchRecord.accuracy}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => openWhatsAppShare(sharePayload.whatsappText)}
              className="btn-emerald h-11 rounded-full text-xs flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => openShareModal(sharePayload)}
              className="btn-secondary h-11 rounded-full text-xs flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-4 h-4" />
              Share Card
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onExit}
              className="btn-secondary h-11 rounded-full text-xs"
            >
              Back to Arena
            </button>
            {onRematch && (
              <button
                type="button"
                onClick={onRematch}
                className="btn-ink h-11 rounded-full text-xs flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Rematch
              </button>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 pt-3 pb-32 flex flex-col min-h-[calc(100dvh-56px)] justify-between gap-3">
      {/* Top Duel HUD */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            className="h-9 px-3.5 rounded-full bg-surface border border-line shadow-sm flex items-center gap-1 text-xs font-bold text-fg"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quit
          </button>

          <div
            className={`num-mono px-3.5 py-1 rounded-full border text-sm font-black ${
              isBlitz && timeLeft <= 10
                ? 'bg-red-50 border-red-300 text-red-600 dark:bg-[#231416] dark:border-[#4B2327] dark:text-red-300 animate-pulse'
                : 'bg-surface border-line text-fg shadow-sm'
            }`}
          >
            {isBlitz ? `${timeLeft}s` : `First to ${targetScore}`}
          </div>

          <div className="num-mono text-xs font-bold text-amber-600 dark:text-amber-300 flex items-center gap-1 min-w-[36px] justify-end">
            {correctCombo >= 2 && (
              <>
                <Zap className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                {correctCombo}×
              </>
            )}
          </div>
        </div>

        <div className="glass-panel rounded-[22px] p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-lg bg-sky-100 border border-sky-200 text-sky-700 dark:bg-[#1C2532] dark:border-[#2B3647] dark:text-white num-mono text-[10px] flex items-center justify-center shrink-0">
                {profile.avatar}
              </span>
              <span className="text-sky-700 dark:text-white truncate">{profile.name}</span>
            </div>
            <div className="flex items-center gap-2 num-mono">
              <span className="text-lg font-black text-sky-600 dark:text-white">{playerScore}</span>
              <span className="text-subtle">:</span>
              <span className="text-lg font-black text-amber-600 dark:text-slate-300">{opponentScore}</span>
            </div>
            <div className="flex items-center gap-2 min-w-0 justify-end">
              <span className="text-amber-700 dark:text-muted truncate">{config.opponentName}</span>
              <span className="w-6 h-6 rounded-lg bg-amber-100 border border-amber-200 text-amber-700 dark:bg-[#1C2532] dark:border-[#2B3647] dark:text-slate-300 num-mono text-[10px] flex items-center justify-center shrink-0">
                {config.opponentAvatar}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div className="h-1.5 rounded-full bg-surface-soft overflow-hidden">
              <motion.div
                className="h-full bg-sky-500 dark:bg-white rounded-full"
                animate={{ width: `${pPct}%` }}
                transition={{ duration: 0.22 }}
              />
            </div>
            <div className="h-1.5 rounded-full bg-surface-soft overflow-hidden flex justify-end">
              <motion.div
                className="h-full bg-amber-500 dark:bg-slate-400 rounded-full"
                animate={{ width: `${oPct}%` }}
                transition={{ duration: 0.22 }}
              />
            </div>
          </div>

          {opponentDisconnected && (
            <div className="text-[11px] text-amber-700 dark:text-amber-300 text-center font-medium">
              Opponent disconnected — keep scoring to lock the win!
            </div>
          )}
        </div>
      </div>

      {/* Equation Stage */}
      <div className="relative my-auto py-4">
        <AnimatePresence mode="wait">
          {phase === 'countdown' ? (
            <motion.div
              key={`cd-${countdown}`}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.4 }}
              transition={{ duration: 0.35 }}
              className="text-center py-10"
            >
              <div className="text-xs uppercase tracking-widest text-muted font-bold mb-2">
                {config.mode === 'bot' ? 'AI Rival Matched' : 'Duel Starting'}
              </div>
              <div className="num-mono text-7xl font-black text-sky-600 dark:text-white">
                {countdown > 0 ? countdown : 'GO!'}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={currentProblem.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{
                opacity: 1,
                y: 0,
                x: flash === 'bad' ? [-8, 8, -5, 5, 0] : 0,
              }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.14 }}
              className={`glass-panel rounded-[26px] p-7 text-center border-2 transition-colors ${
                flash === 'ok'
                  ? 'border-emerald-400 bg-emerald-50/40 dark:bg-[#121F1A]'
                  : flash === 'bad'
                    ? 'border-red-400 bg-red-50/40 dark:bg-[#231416]'
                    : 'border-line'
              }`}
            >
              <div className="text-[10px] uppercase tracking-widest text-subtle font-bold mb-2">
                {currentProblem.subLabel ?? currentProblem.category.replace('_', ' / ')}
              </div>
              <div className="num-mono text-4xl sm:text-5xl font-black text-fg tracking-tight">
                {currentProblem.prompt}
              </div>
              <div
                className={`mt-5 h-14 max-w-[200px] mx-auto rounded-2xl border-2 flex items-center justify-center num-mono text-3xl font-extrabold ${
                  flash === 'ok'
                    ? 'border-emerald-400 text-emerald-700 bg-emerald-50 dark:bg-[#121F1A] dark:text-emerald-300'
                    : flash === 'bad'
                      ? 'border-red-400 text-red-600 bg-red-50 dark:bg-[#231416] dark:text-red-300'
                      : 'border-sky-300 bg-sky-50/50 text-sky-700 dark:border-[#38465A] dark:bg-[#0D1219] dark:text-white'
                }`}
              >
                {input || <span className="text-subtle/50">?</span>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Keypad */}
      <div className="pb-1">
        <NumPad
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          onSubmit={() => submitAnswer(input)}
          allowNegative={Boolean(currentProblem.allowNegative)}
          onToggleSign={handleToggleSign}
          disabled={phase !== 'playing'}
          submitLabel="GO"
        />
      </div>
    </div>
  );
}
