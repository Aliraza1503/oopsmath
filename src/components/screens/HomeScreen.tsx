import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Infinity as InfinityIcon,
  MessageCircle,
  Play,
  Share2,
  Swords,
  Trophy,
} from 'lucide-react';
import { DAILY_PUZZLES } from '../../puzzles';
import { useStore } from '../../store/useStore';
import {
  formatTimer,
  getCountdownToIstMidnight,
  getDailyPuzzleNumber,
  getIstDateKey,
} from '../../lib/istDate';
import { getRankTier } from '../../lib/elo';
import { useTheme } from '../../lib/theme';
import { buildDailySummaryShare, openWhatsAppShare } from '../../lib/share';
import { InstallPrompt } from '../ui/InstallPrompt';
import {
  DailyProgressRing,
  PuzzleArtwork,
  VibrantWireframeMesh,
} from '../ui/PuzzleGraphics';
import { sfx } from '../../lib/sound';

export function HomeScreen() {
  const profile = useStore((s) => s.profile);
  const openPuzzle = useStore((s) => s.openPuzzle);
  const setActiveTab = useStore((s) => s.setActiveTab);
  const openShareModal = useStore((s) => s.openShareModal);
  const { isVibrant, isCobaltDark } = useTheme();

  const [countdown, setCountdown] = useState(() => getCountdownToIstMidnight().formatted);
  const [heroSlide, setHeroSlide] = useState<0 | 1>(0);
  const dateKey = getIstDateKey();
  const puzzleNum = getDailyPuzzleNumber(dateKey);
  const todayResults = profile.dailyResults[dateKey];

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(getCountdownToIstMidnight().formatted);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const solvedCount = DAILY_PUZZLES.filter((p) => todayResults?.[p.id]?.solved).length;
  const tier = getRankTier(profile.elo);
  const nextUnsolved = DAILY_PUZZLES.find((p) => !todayResults?.[p.id]?.solved);

  const handleShareDaily = () => {
    sfx.tap();
    const payload = buildDailySummaryShare(todayResults ?? {}, profile.currentStreak, profile.elo, dateKey);
    openShareModal(payload);
  };

  const handleQuickWA = () => {
    sfx.tap();
    const payload = buildDailySummaryShare(todayResults ?? {}, profile.currentStreak, profile.elo, dateKey);
    openWhatsAppShare(payload.whatsappText);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-32 space-y-5">
      <InstallPrompt />

      {/* Featured Hero Bento Card (with subtle carousel slide toggle) */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="relative overflow-hidden glass-panel vibrant-card-featured rounded-[26px] p-5 sm:p-6"
      >
        {isVibrant ? (
          <VibrantWireframeMesh />
        ) : (
          <div className="pointer-events-none absolute -top-24 -right-20 w-64 h-64 rounded-full bg-sky-100/80 dark:bg-transparent blur-3xl" />
        )}

        {heroSlide === 0 ? (
          <div className="relative space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`num-mono text-[10px] font-bold uppercase tracking-[0.12em] px-2.5 py-1 rounded-full border whitespace-nowrap ${
                  isVibrant
                    ? 'bg-violet-500/15 text-violet-200 border-violet-500/35'
                    : isCobaltDark
                      ? 'bg-[#4D5DFC]/15 text-[#8E98FF] border-[#4D5DFC]/35'
                      : 'bg-sky-50 text-sky-700 border-sky-200/80'
                }`}
              >
                Daily #{puzzleNum}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full whitespace-nowrap ${
                  isVibrant
                    ? 'bg-[#0E0A18]/80 text-[#C4B5FD] border border-violet-500/20 backdrop-blur-sm'
                    : 'text-muted bg-surface-soft'
                }`}
              >
                <Clock className="w-3 h-3 text-subtle" />
                <span className="num-mono font-semibold text-fg">{countdown}</span> IST
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="space-y-2.5 min-w-0">
                <h1 className="text-[26px] sm:text-4xl font-extrabold text-fg tracking-[-0.03em] leading-[1.08]">
                  Train fast.{' '}
                  <span
                    className={
                      isVibrant
                        ? 'bg-gradient-to-r from-violet-300 via-purple-300 to-indigo-300 bg-clip-text text-transparent'
                        : isCobaltDark
                          ? 'text-[#6D7BFF]'
                          : 'text-sky-600'
                    }
                  >
                    Win faster.
                  </span>
                </h1>
              </div>

              <DailyProgressRing solved={solvedCount} total={5} size={isVibrant ? 92 : 86} />
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              {nextUnsolved ? (
                <button
                  type="button"
                  onClick={() => {
                    sfx.select();
                    openPuzzle(nextUnsolved.id);
                  }}
                  className="btn-ink h-10 px-4 sm:px-5 rounded-full text-xs sm:text-sm inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Play {nextUnsolved.title}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleQuickWA}
                  className="btn-emerald h-10 px-4 sm:px-5 rounded-full text-xs sm:text-sm inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  Share 5/5 Sweep
                </button>
              )}

              <button
                type="button"
                onClick={handleShareDaily}
                className="btn-secondary h-10 px-4 rounded-full text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Share2 className={`w-3.5 h-3.5 ${isVibrant ? 'text-violet-300' : 'text-muted'}`} />
                Share
              </button>
            </div>
          </div>
        ) : (
          <div className="relative flex items-center justify-between gap-4">
            <div className="space-y-2.5 min-w-0">
              <span
                className={`num-mono text-[10px] font-bold uppercase tracking-[0.12em] px-2.5 py-1 rounded-full border inline-block ${
                  isVibrant
                    ? 'bg-violet-500/15 text-violet-200 border-violet-500/35'
                    : 'bg-surface-soft text-muted border-line'
                }`}
              >
                Competitive Arena
              </span>
              <h2 className="text-[24px] sm:text-3xl font-extrabold text-fg tracking-[-0.03em] leading-[1.1]">
                Head-to-head 1v1 duels.
              </h2>
              <p className="text-xs text-muted max-w-sm">
                60s blitz, friend WhatsApp rooms, AI rival bots, and local split-screen.
              </p>
              <button
                type="button"
                onClick={() => {
                  sfx.select();
                  setActiveTab('arena');
                }}
                className="btn-ink h-10 px-5 rounded-full text-xs sm:text-sm inline-flex items-center gap-2"
              >
                <Swords className="w-3.5 h-3.5" />
                Enter Arena
              </button>
            </div>
            <div
              className={`w-20 h-20 rounded-2xl border flex flex-col items-center justify-center shrink-0 ${
                isVibrant
                  ? 'bg-[#0E091A]/90 border-violet-500/35 shadow-[0_0_24px_rgba(124,58,237,0.22)]'
                  : 'bg-surface-alt border-line'
              }`}
            >
              <span className="num-mono text-2xl font-extrabold text-fg">{profile.elo}</span>
              <span
                className={`text-[10px] font-semibold mt-0.5 ${
                  isVibrant ? 'text-violet-300' : tier.badgeText
                }`}
              >
                {tier.name}
              </span>
            </div>
          </div>
        )}

        {/* Hairline Stats Strip + Carousel Dots */}
        <div className="relative mt-5 pt-4 border-t border-line flex items-center justify-between gap-3">
          <div className="flex items-center gap-5 sm:gap-8">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="flex items-center gap-2 text-left group"
            >
              <div
                className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                  isVibrant
                    ? 'bg-violet-500/12 text-violet-300 border-violet-500/30'
                    : 'bg-amber-50 text-amber-600 border-amber-100 dark:bg-[#1A222D] dark:text-slate-200 dark:border-[#253041]'
                }`}
              >
                <Flame className="w-3.5 h-3.5 fill-current opacity-85" />
              </div>
              <div>
                <div className="num-mono text-xs sm:text-sm font-extrabold text-fg leading-tight">
                  {profile.currentStreak} day{profile.currentStreak === 1 ? '' : 's'}
                </div>
                <div className="text-[10px] text-muted">Daily Streak</div>
              </div>
            </button>

            <div className="h-7 w-px bg-line" />

            <button
              type="button"
              onClick={() => setActiveTab('arena')}
              className="flex items-center gap-2 text-left group"
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                  isVibrant
                    ? 'bg-indigo-500/12 border-indigo-400/30'
                    : `${tier.bgClass} ${tier.borderClass}`
                }`}
              >
                <Trophy
                  className={`w-3.5 h-3.5 ${isVibrant ? 'text-indigo-300' : tier.badgeText}`}
                />
              </div>
              <div>
                <div className="num-mono text-xs sm:text-sm font-extrabold text-fg leading-tight">
                  {profile.elo}
                </div>
                <div
                  className={`text-[10px] font-semibold ${
                    isVibrant ? 'text-violet-300' : tier.badgeText
                  }`}
                >
                  {tier.name}
                </div>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Featured card slides">
            {[0, 1].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setHeroSlide(idx as 0 | 1)}
                className={`h-1.5 rounded-full transition-all ${
                  heroSlide === idx
                    ? isVibrant
                      ? 'w-5 bg-gradient-to-r from-indigo-400 to-purple-400 shadow-[0_0_8px_#A855F7]'
                      : isCobaltDark
                        ? 'w-5 bg-[#4D5DFC]'
                        : 'w-5 bg-slate-900'
                    : isVibrant
                      ? 'w-1.5 bg-violet-500/30'
                      : isCobaltDark
                        ? 'w-1.5 bg-[#353745]'
                        : 'w-1.5 bg-slate-300'
                }`}
                aria-label={idx === 0 ? 'Show Daily Puzzles' : 'Show Arena'}
              />
            ))}
          </div>
        </div>
      </motion.section>

      {/* Daily Puzzles Bento Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
            Daily Puzzles
          </h2>
          <span className="num-mono text-[11px] font-semibold text-subtle">
            {solvedCount}/5 cleared
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {DAILY_PUZZLES.map((puzzle, idx) => {
            const res = todayResults?.[puzzle.id];
            const solved = Boolean(res?.solved);
            const isWide = idx === 4;

            return (
              <motion.button
                key={puzzle.id}
                type="button"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
                onClick={() => {
                  sfx.select();
                  openPuzzle(puzzle.id);
                }}
                className={`group glass-panel vibrant-bento-tile rounded-[22px] p-3.5 sm:p-5 text-left flex flex-col justify-between transition-all hover:-translate-y-0.5 hover:border-line-strong active:scale-[0.985] ${
                  solved ? 'border-emerald-300 dark:border-emerald-800/70' : ''
                } ${isWide ? 'col-span-2' : ''}`}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="relative shrink-0 transition-transform duration-200 group-hover:scale-105">
                    <PuzzleArtwork id={puzzle.id} size={isWide ? 52 : 46} />
                    {solved && (
                      <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center border-2 border-surface">
                        <CheckCircle2 className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  {solved && res ? (
                    <span className="num-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-[#14251F] dark:text-emerald-300 dark:border-[#1E3B30]">
                      {formatTimer(res.timeSeconds)}
                    </span>
                  ) : (
                    <span className="num-mono text-[10px] font-medium px-2 py-0.5 rounded-full bg-surface-soft text-muted">
                      {puzzle.estimatedTime}
                    </span>
                  )}
                </div>

                <div className={isWide ? 'mt-3' : 'mt-3.5'}>
                  <h3 className="text-[15px] sm:text-base font-extrabold text-fg tracking-tight leading-tight">
                    {puzzle.title}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-muted mt-1 leading-snug line-clamp-2">
                    {puzzle.tagline}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-line w-full flex items-center justify-between">
                  <span
                    className={`text-[11px] font-bold inline-flex items-center gap-1 transition-transform group-hover:translate-x-0.5 ${
                      solved
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : isVibrant
                          ? 'text-violet-300 group-hover:text-violet-200'
                          : isCobaltDark
                            ? 'text-[#7A86FF] group-hover:text-[#98A2FF]'
                            : 'text-sky-600'
                    }`}
                  >
                    {solved ? 'Replay' : 'Play'}
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Arena & Endless Rush Bento Pair */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.985 }}
          onClick={() => {
            sfx.select();
            setActiveTab('arena');
          }}
          className="sm:col-span-2 rounded-[24px] p-5 text-left theme-duel-cta hover:opacity-95 transition-all"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isVibrant
                    ? 'bg-violet-500/20 text-violet-300 border border-violet-400/35'
                    : isCobaltDark
                      ? 'bg-white/18 text-white'
                      : 'bg-white/10 text-sky-300'
                }`}
              >
                <Swords className="w-5 h-5" />
              </div>
              <div>
                <div className="text-base sm:text-lg font-extrabold tracking-tight">
                  Play 1v1 Speed Duel
                </div>
                <div className={`text-xs mt-0.5 ${isCobaltDark ? 'text-white/80' : 'text-slate-300 dark:text-muted'}`}>
                  60s blitz • Friend rooms • AI Bot • Split-screen
                </div>
              </div>
            </div>
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                isVibrant
                  ? 'bg-gradient-to-br from-violet-500 to-indigo-500 text-white shadow-[0_0_16px_rgba(139,92,246,0.65)]'
                  : isCobaltDark
                    ? 'bg-[#141416] text-white'
                    : 'bg-white text-slate-900'
              }`}
            >
              <ArrowRight className="w-4 h-4" />
            </div>
          </div>
        </motion.button>

        <button
          type="button"
          onClick={() => {
            sfx.tap();
            setActiveTab('arena');
          }}
          className="glass-panel vibrant-bento-tile rounded-[24px] p-5 text-left hover:border-line-strong transition-all"
        >
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center mb-2.5 ${
              isVibrant
                ? 'bg-violet-500/12 text-violet-300 border-violet-500/30'
                : isCobaltDark
                  ? 'bg-[#2A2C36] text-[#7A86FF] border-[#383B4A] rounded-full'
                  : 'bg-sky-50 text-sky-700 border-sky-100'
            }`}
          >
            <InfinityIcon className="w-5 h-5" />
          </div>
          <div className="text-[15px] font-extrabold text-fg leading-tight">Endless Rush</div>
          <div className="text-xs text-muted mt-0.5">Fast solo drills</div>
        </button>
      </div>
    </div>
  );
}
