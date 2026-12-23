import { type ReactNode } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  HelpCircle,
  Lightbulb,
  MessageCircle,
  RotateCcw,
  Share2,
  ArrowRight,
  AlertTriangle,
  Play,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { DailyPuzzleResult, PuzzleId } from '../../types';
import { formatTimer, getDailyPuzzleNumber, getIstDateKey } from '../../lib/istDate';
import { DAILY_PUZZLES, PUZZLE_MAP } from '../../puzzles';
import { useStore } from '../../store/useStore';
import { buildSinglePuzzleShare, openWhatsAppShare } from '../../lib/share';
import { Modal } from '../ui/Modal';
import { PuzzleArtwork } from '../ui/PuzzleGraphics';
import { sfx } from '../../lib/sound';

interface PuzzleShellProps {
  puzzleId: PuzzleId;
  elapsedSeconds: number;
  mistakes: number;
  hintsUsed: number;
  rules: string[];
  solvedResult: DailyPuzzleResult | null;
  onReset: () => void;
  onHint?: () => void;
  hintDisabled?: boolean;
  extraHeader?: ReactNode;
  children: ReactNode;
}

export function PuzzleShell({
  puzzleId,
  elapsedSeconds,
  mistakes,
  hintsUsed,
  rules,
  solvedResult,
  onReset,
  onHint,
  hintDisabled = false,
  extraHeader,
  children,
}: PuzzleShellProps) {
  const openPuzzle = useStore((s) => s.openPuzzle);
  const openShareModal = useStore((s) => s.openShareModal);
  const activeModal = useStore((s) => s.activeModal);
  const setActiveModal = useStore((s) => s.setActiveModal);
  const closeModal = useStore((s) => s.closeModal);
  const streak = useStore((s) => s.profile.currentStreak);
  const todayKey = getIstDateKey();
  const dailyResultsAll = useStore((s) => s.profile.dailyResults);
  const todayResults = dailyResultsAll[todayKey];

  const rulesOpen = activeModal === 'rules';

  const meta = PUZZLE_MAP[puzzleId];
  const puzzleNum = getDailyPuzzleNumber(todayKey);

  const nextUnsolved = DAILY_PUZZLES.find(
    (p) => p.id !== puzzleId && !todayResults?.[p.id]?.solved
  );

  const handleShare = () => {
    if (!solvedResult) return;
    sfx.tap();
    openShareModal(buildSinglePuzzleShare(solvedResult, streak, meta.title));
  };

  const handleQuickWA = () => {
    if (!solvedResult) return;
    sfx.coin();
    const payload = buildSinglePuzzleShare(solvedResult, streak, meta.title);
    openWhatsAppShare(payload.whatsappText);
  };

  return (
    <div className="max-w-lg mx-auto px-3 sm:px-4 pt-3 pb-32 space-y-3">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            sfx.tap();
            openPuzzle(null);
          }}
          className="h-10 px-3.5 rounded-full bg-surface border border-line shadow-sm flex items-center gap-1.5 text-fg hover:bg-surface-soft active:scale-95 transition"
        >
          <ArrowLeft className="w-4 h-4 text-muted" />
          <span className="text-xs font-bold">Hub</span>
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <PuzzleArtwork id={puzzleId} size={34} />
          <div className="text-left leading-tight min-w-0">
            <h1 className="text-base font-extrabold text-fg tracking-tight truncate">
              {meta.title}
            </h1>
            <div className="num-mono text-[10px] text-sky-600 dark:text-muted font-semibold">
              Daily #{puzzleNum} • IST
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.tap();
            setActiveModal('rules');
          }}
          className="w-10 h-10 rounded-full bg-surface border border-line shadow-sm flex items-center justify-center text-muted hover:text-fg transition"
          aria-label="How to play"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>

      {/* Telemetry Strip */}
      <div className="glass-panel rounded-[22px] px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-sky-600 dark:text-slate-300" />
            <span className="num-mono text-sm font-extrabold text-fg">
              {formatTimer(solvedResult ? solvedResult.timeSeconds : elapsedSeconds)}
            </span>
          </div>
          <div className="h-4 w-px bg-line" />
          <div className="flex items-center gap-1">
            <AlertTriangle
              className={`w-3.5 h-3.5 ${mistakes > 0 ? 'text-red-500 dark:text-red-400' : 'text-subtle'}`}
            />
            <span
              className={`num-mono text-xs font-bold ${
                mistakes > 0 ? 'text-red-600 dark:text-red-400' : 'text-muted'
              }`}
            >
              {mistakes}
            </span>
          </div>
          {hintsUsed > 0 && (
            <span className="num-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 dark:bg-[#232018] dark:text-amber-300 dark:border-[#3D3520]">
              {hintsUsed} hint
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onHint && !solvedResult && (
            <button
              type="button"
              onClick={() => {
                sfx.tap();
                onHint();
              }}
              disabled={hintDisabled}
              className="btn-amber h-8 px-3 rounded-full text-xs flex items-center gap-1 disabled:opacity-40"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              Hint
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              onReset();
            }}
            className="btn-secondary h-8 px-3 rounded-full text-xs flex items-center gap-1"
            aria-label="Reset puzzle"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{solvedResult ? 'Replay' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {extraHeader}

      {/* Solved Celebration Banner */}
      <AnimatePresence>
        {solvedResult && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="rounded-[24px] p-4 border border-emerald-200 dark:border-[#1E3B30] bg-emerald-50/70 dark:bg-[#121F1A] shadow-card space-y-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500 text-white dark:text-[#062118] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <div className="text-base font-extrabold text-fg">
                  Cleared in{' '}
                  <span className="num-mono text-emerald-600 dark:text-emerald-400">
                    {formatTimer(solvedResult.timeSeconds)}
                  </span>
                </div>
                <div className="text-xs text-muted">
                  {solvedResult.mistakes === 0 && solvedResult.hintsUsed === 0
                    ? 'Flawless solve!'
                    : `${solvedResult.mistakes} mistake${solvedResult.mistakes === 1 ? '' : 's'}`}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleQuickWA}
                className="btn-emerald h-10 rounded-full text-xs flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="btn-secondary h-10 rounded-full text-xs flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                Score Card
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  sfx.tap();
                  onReset();
                }}
                className="btn-secondary h-10 rounded-full text-xs flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Play Again
              </button>
              {nextUnsolved ? (
                <button
                  type="button"
                  onClick={() => openPuzzle(nextUnsolved.id)}
                  className="btn-ink h-10 rounded-full text-xs flex items-center justify-center gap-1.5"
                >
                  {nextUnsolved.shortTitle}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openPuzzle(null)}
                  className="btn-ink h-10 rounded-full text-xs flex items-center justify-center gap-1.5"
                >
                  Hub (5/5!)
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Puzzle Stage */}
      {children}

      {/* Rules Modal */}
      <Modal open={rulesOpen} onClose={() => closeModal('rules')} title={`How to Play — ${meta.title}`}>
        <ul className="space-y-2.5 text-sm text-fg/85 leading-relaxed">
          {rules.map((r, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="num-mono w-5 h-5 rounded-md bg-accent-soft text-sky-700 dark:text-slate-200 border border-line text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                {i + 1}
              </span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
