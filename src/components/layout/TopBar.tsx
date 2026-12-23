import { motion } from 'framer-motion';
import { Flame, Moon, Sparkles, Sun, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { getRankTier } from '../../lib/elo';
import { useTheme, type ThemeMode } from '../../lib/theme';
import { sfx } from '../../lib/sound';

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Light mode', icon: Sun },
  { id: 'dark', label: 'Cobalt Dark mode', icon: Moon },
  { id: 'vibrant', label: 'Vibrant mode', icon: Sparkles },
];

export function TopBar() {
  const profile = useStore((s) => s.profile);
  const updateSettings = useStore((s) => s.updateSettings);
  const setActiveTab = useStore((s) => s.setActiveTab);
  const serverOnline = useStore((s) => s.serverOnline);
  const { theme, setTheme, isVibrant, isCobaltDark } = useTheme();

  const tier = getRankTier(profile.elo);

  const toggleSound = () => {
    const next = !profile.settings.soundEnabled;
    updateSettings({ soundEnabled: next });
    if (next) sfx.tap();
  };

  return (
    <header
      className="sticky top-0 z-40 safe-pt backdrop-blur-xl border-b border-line transition-colors duration-200"
      style={{ backgroundColor: 'var(--nr-header-bg)' }}
    >
      <div className="max-w-4xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-1.5 sm:gap-2.5 group shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D5DFC]/60 rounded-xl"
        >
          <div
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-gradient-to-br from-violet-600 via-purple-500 to-indigo-500 flex items-center justify-center text-white transition group-active:scale-95 ${
              isVibrant
                ? 'shadow-[0_0_16px_rgba(139,92,246,0.65)] ring-1 ring-violet-300/40'
                : 'shadow-sm'
            }`}
          >
            <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
          </div>
          <div className="text-[14px] sm:text-[16px] font-extrabold tracking-tight text-fg flex items-center gap-1">
            <span>
              Oops
              <span
                className={
                  isVibrant
                    ? 'text-violet-400'
                    : isCobaltDark
                      ? 'text-[#6D7BFF]'
                      : 'text-sky-600'
                }
              >
                Math
              </span>
            </span>
            {serverOnline && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                title="Live duel server connected"
              />
            )}
          </div>
        </button>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Streak pill */}
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="h-7 sm:h-8 rounded-full px-1.5 sm:px-2.5 flex items-center gap-1 bg-surface border border-line hover:border-line-strong transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D5DFC]/50"
            title="Daily Streak"
          >
            <Flame
              className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                isVibrant
                  ? 'text-violet-400 fill-violet-400/25'
                  : isCobaltDark
                    ? 'text-[#6D7BFF] fill-[#4D5DFC]/25'
                    : 'text-amber-500 fill-amber-400/25'
              }`}
            />
            <span className="num-mono text-[11px] sm:text-xs font-bold text-fg">
              {profile.currentStreak}
            </span>
          </button>

          {/* Elo pill */}
          <button
            type="button"
            onClick={() => setActiveTab('arena')}
            className={`h-7 sm:h-8 rounded-full px-1.5 sm:px-2.5 flex items-center gap-1 border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D5DFC]/50 ${
              isVibrant
                ? 'bg-violet-500/10 border-violet-500/30 text-violet-200'
                : isCobaltDark
                  ? 'bg-[#262730] border-[#353745] text-[#F5F6FA]'
                  : `${tier.bgClass} ${tier.borderClass}`
            }`}
            title={`Elo Rating (${tier.name})`}
          >
            <Trophy
              className={`w-3 h-3 ${
                isVibrant
                  ? 'text-violet-300'
                  : isCobaltDark
                    ? 'text-[#6D7BFF]'
                    : tier.badgeText
              }`}
            />
            <span
              className={`num-mono text-[11px] sm:text-xs font-bold ${
                isVibrant
                  ? 'text-violet-100'
                  : isCobaltDark
                    ? 'text-[#F5F6FA]'
                    : tier.badgeText
              }`}
            >
              {profile.elo}
            </span>
          </button>

          {/* 3-Way Segmented Theme Switcher: Light | Cobalt Dark | Vibrant */}
          <div
            role="radiogroup"
            aria-label="Color theme"
            className={`h-7 sm:h-8 rounded-full p-0.5 flex items-center gap-0.5 border transition-colors duration-200 ${
              isVibrant
                ? 'bg-[#0D0A14] border-violet-500/30'
                : 'bg-surface border-line'
            }`}
          >
            {THEME_OPTIONS.map(({ id, label, icon: Icon }) => {
              const active = theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={label}
                  title={label}
                  onClick={() => {
                    if (theme !== id) {
                      sfx.tap();
                      setTheme(id);
                    }
                  }}
                  className="relative w-[22px] h-[22px] sm:w-6 sm:h-6 rounded-full flex items-center justify-center transition active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D5DFC]/60"
                >
                  {active && (
                    <motion.span
                      layoutId="theme-pill-indicator"
                      transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                      className={`absolute inset-0 rounded-full ${
                        id === 'vibrant'
                          ? 'bg-gradient-to-br from-violet-600 via-purple-500 to-indigo-500 shadow-[0_0_12px_rgba(168,85,247,0.75)]'
                          : id === 'dark'
                            ? 'bg-[#4D5DFC] shadow-[0_2px_10px_rgba(77,93,252,0.5)]'
                            : 'bg-sky-100'
                      }`}
                    />
                  )}
                  <Icon
                    className={`relative w-3 h-3 sm:w-3.5 sm:h-3.5 transition-colors ${
                      active
                        ? id === 'vibrant' || id === 'dark'
                          ? 'text-white'
                          : 'text-sky-700'
                        : 'text-muted hover:text-fg'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Audio Toggle */}
          <button
            type="button"
            onClick={toggleSound}
            className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-surface border border-line hover:border-line-strong flex items-center justify-center text-muted hover:text-fg transition active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D5DFC]/50"
            aria-label={profile.settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
          >
            {profile.settings.soundEnabled ? (
              <Volume2
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                  isVibrant
                    ? 'text-violet-300'
                    : isCobaltDark
                      ? 'text-[#6D7BFF]'
                      : 'text-sky-600'
                }`}
              />
            ) : (
              <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-subtle" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
