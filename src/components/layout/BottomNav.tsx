import { Home, Swords, Trophy, User } from 'lucide-react';
import { motion } from 'framer-motion';
import type { TabId } from '../../types';
import { useStore } from '../../store/useStore';
import { useTheme } from '../../lib/theme';
import { sfx } from '../../lib/sound';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Daily', icon: Home },
  { id: 'arena', label: 'Arena', icon: Swords },
  { id: 'leaderboard', label: 'Ranks', icon: Trophy },
  { id: 'profile', label: 'Profile', icon: User },
];

export function BottomNav() {
  const activeTab = useStore((s) => s.activeTab);
  const setActiveTab = useStore((s) => s.setActiveTab);
  const { isVibrant, isCobaltDark } = useTheme();

  return (
    <>
      {/* Match the bottom safe-area inset / gesture handle exactly to the active theme surface */}
      <div
        aria-hidden
        className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none transition-colors duration-200"
        style={{ height: 'env(safe-area-inset-bottom)', backgroundColor: 'var(--nr-bg)' }}
      />
      <div className="fixed bottom-0 left-0 right-0 z-40 safe-pb px-3.5 pb-2.5 pointer-events-none">
        <nav
          className={`pointer-events-auto overflow-hidden max-w-md mx-auto backdrop-blur-xl grid grid-cols-4 px-2 py-1.5 border border-line shadow-dock transition-all duration-200 ${
            isCobaltDark ? 'rounded-[22px]' : 'rounded-[26px]'
          }`}
          style={{ backgroundColor: 'var(--nr-dock-bg)' }}
        >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                sfx.tap();
                setActiveTab(id);
              }}
              className="relative flex flex-col items-center justify-center py-1.5 rounded-2xl transition active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4D5DFC]/60"
            >
              {/* Light: soft sky pill | Cobalt Dark: solid royal cobalt rounded-square tile | Vibrant: violet sheen */}
              {active && (
                <motion.div
                  layoutId="bottom-nav-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className={
                    isVibrant
                      ? 'absolute inset-x-1.5 inset-y-0.5 rounded-[18px] bg-violet-500/12 border border-violet-500/25 shadow-[inset_0_0_16px_rgba(139,92,246,0.16)]'
                      : isCobaltDark
                        ? 'absolute inset-x-2 inset-y-0.5 rounded-[14px] bg-[#4D5DFC] shadow-[0_2px_10px_rgba(77,93,252,0.28)]'
                        : 'absolute inset-x-1.5 inset-y-0.5 rounded-[18px] bg-sky-100/90 border border-sky-200/70'
                  }
                />
              )}
              <Icon
                strokeWidth={active ? 2.2 : 1.75}
                className={`relative w-[19px] h-[19px] transition-colors ${
                  active
                    ? isVibrant
                      ? 'text-violet-300 drop-shadow-[0_0_6px_rgba(168,85,247,0.8)]'
                      : isCobaltDark
                        ? 'text-white'
                        : 'text-sky-600'
                    : isVibrant
                      ? 'text-[#736988]'
                      : isCobaltDark
                        ? 'text-[#848999]'
                        : 'text-slate-400'
                }`}
              />
              <span
                className={`relative text-[10px] mt-0.5 tracking-tight transition-colors ${
                  active
                    ? isVibrant || isCobaltDark
                      ? 'text-white font-bold'
                      : 'text-slate-900 font-bold'
                    : isVibrant
                      ? 'text-[#736988] font-medium'
                      : isCobaltDark
                        ? 'text-[#848999] font-medium'
                        : 'text-slate-500 font-medium'
                }`}
              >
                {label}
              </span>
              {/* Glowing electric-violet indicator bar strictly in Vibrant mode */}
              {active && isVibrant && (
                <motion.span
                  layoutId="bottom-nav-dot"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="relative w-5 h-[3px] rounded-full bg-gradient-to-r from-indigo-400 via-violet-400 to-purple-300 shadow-[0_0_10px_#A855F7] mt-0.5"
                />
              )}
            </button>
          );
        })}
        </nav>
      </div>
    </>
  );
}
