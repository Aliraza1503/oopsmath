import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../../store/useStore';

const TONE_MAP = {
  cyan: 'border-sky-200 bg-white text-sky-700 dark:border-[#2B3647] dark:bg-[#161D26] dark:text-slate-100 shadow-card',
  amber: 'border-amber-200 bg-white text-amber-700 dark:border-[#3A321F] dark:bg-[#1D1B15] dark:text-amber-300 shadow-card',
  emerald: 'border-emerald-200 bg-white text-emerald-700 dark:border-[#1E3B30] dark:bg-[#121F1A] dark:text-emerald-300 shadow-card',
  coral: 'border-red-200 bg-white text-red-600 dark:border-[#3F2022] dark:bg-[#201315] dark:text-red-300 shadow-card',
};

export function FloatingPopup() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);

  return (
    <div className="fixed top-16 left-0 right-0 z-[60] flex flex-col items-center gap-2 pointer-events-none px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            type="button"
            onClick={() => dismiss(t.id)}
            initial={{ opacity: 0, y: -16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className={`pointer-events-auto rounded-full border px-4 py-2 ${TONE_MAP[t.tone]}`}
          >
            <div className="num-mono text-xs font-extrabold leading-tight">{t.text}</div>
            {t.subText && <div className="text-[11px] text-muted mt-0.5">{t.subText}</div>}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
