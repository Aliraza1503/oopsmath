import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Flame, Infinity as InfinityIcon, RotateCcw, Timer } from 'lucide-react';
import type { Difficulty, MathCategory, MathProblem } from '../../types';
import { CATEGORY_META, DIFFICULTY_META, generateProblem } from '../../lib/mathProblems';
import { NumPad } from '../ui/NumPad';
import { useStore } from '../../store/useStore';
import { sfx } from '../../lib/sound';
import { haptics } from '../../lib/haptics';

interface QuickPracticeProps {
  mode: 'practice' | 'endless';
  initialCategory?: MathCategory;
  onExit: () => void;
}

export function QuickPractice({
  mode,
  initialCategory = 'mixed',
  onExit,
}: QuickPracticeProps) {
  const recordOperationAttempt = useStore((s) => s.recordOperationAttempt);
  const recordPracticeReward = useStore((s) => s.recordPracticeReward);

  const [category, setCategory] = useState<MathCategory>(initialCategory);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [timed, setTimed] = useState(mode === 'endless');
  const [stage, setStage] = useState<'setup' | 'playing' | 'summary'>('setup');

  const [problem, setProblem] = useState<MathProblem>(() => generateProblem(category, difficulty, 0));
  const [qCount, setQCount] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState(60);
  const [input, setInput] = useState('');
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const qStartRef = useRef(Date.now());
  const savedRewardRef = useRef(false);

  const startSession = () => {
    sfx.duelStart();
    savedRewardRef.current = false;
    setProblem(generateProblem(category, difficulty, 0));
    setQCount(0);
    setCorrect(0);
    setStreak(0);
    setBestStreak(0);
    setLives(3);
    setTimeLeft(60);
    setInput('');
    qStartRef.current = Date.now();
    setStage('playing');
  };

  const finishSession = useCallback(
    (finalCorrect: number, finalTotal: number) => {
      if (!savedRewardRef.current) {
        savedRewardRef.current = true;
        recordPracticeReward(finalCorrect, finalTotal);
      }
      setStage('summary');
    },
    [recordPracticeReward]
  );

  useEffect(() => {
    if (stage !== 'playing' || !timed) return;
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          finishSession(correct, Math.max(1, qCount));
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [stage, timed, finishSession, correct, qCount]);

  const submitAnswer = useCallback(
    (raw: string, autoCheck = false) => {
      if (stage !== 'playing' || !raw || raw === '-') return;
      const num = Number(raw);
      if (Number.isNaN(num)) return;
      const ok = num === problem.answer;
      if (autoCheck && !ok) return;

      const ms = Date.now() - qStartRef.current;
      recordOperationAttempt(problem.category, ok, ms);
      const nextTotal = qCount + 1;
      setQCount(nextTotal);
      setInput('');

      if (ok) {
        sfx.correct();
        haptics.correct();
        setFlash('ok');
        setTimeout(() => setFlash(null), 180);
        const nextCorrect = correct + 1;
        setCorrect(nextCorrect);
        const ns = streak + 1;
        setStreak(ns);
        setBestStreak((b) => Math.max(b, ns));
        // Endless bonus time!
        if (mode === 'endless') {
          setTimeLeft((t) => Math.min(99, t + (ns % 5 === 0 ? 5 : 2)));
        }
        setProblem(generateProblem(category, difficulty, nextTotal));
        qStartRef.current = Date.now();
      } else {
        sfx.wrong();
        haptics.wrong();
        setFlash('bad');
        setTimeout(() => setFlash(null), 240);
        setStreak(0);
        if (mode === 'endless') {
          const nextLives = lives - 1;
          setLives(nextLives);
          if (nextLives <= 0) {
            finishSession(correct, nextTotal);
          }
        }
      }
    },
    [stage, problem, recordOperationAttempt, qCount, correct, streak, mode, category, difficulty, lives, finishSession]
  );

  const handleDigit = (d: string) => {
    setInput((prev) => {
      if (prev.length >= 6) return prev;
      const next = prev === '0' ? d : prev + d;
      if (Number(next) === problem.answer) {
        setTimeout(() => submitAnswer(next, true), 25);
      }
      return next;
    });
  };

  if (stage === 'setup') {
    return (
      <div className="max-w-lg mx-auto px-4 pt-4 pb-32 space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            className="btn-secondary h-9 px-3.5 rounded-full flex items-center gap-1 text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Arena
          </button>
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-fg">
            {mode === 'endless' ? (
              <>
                <InfinityIcon className="w-4 h-4 text-amber-600 dark:text-amber-300" />
                Endless Rush
              </>
            ) : (
              <>
                <Timer className="w-4 h-4 text-sky-600 dark:text-slate-300" />
                Quick Practice
              </>
            )}
          </div>
          <div className="w-16" />
        </div>

        <div className="glass-panel rounded-[26px] p-5 space-y-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted font-bold mb-2">
              Operation Topic
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CATEGORY_META.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    sfx.tap();
                    setCategory(c.id);
                  }}
                  className={`h-11 px-3 rounded-2xl border text-xs font-bold flex items-center gap-2 transition ${
                    category === c.id
                      ? 'btn-ink border-transparent'
                      : 'bg-surface-alt border-line text-muted hover:text-fg'
                  }`}
                >
                  <span className="num-mono w-5 text-center text-sm">{c.symbol}</span>
                  <span className="truncate">{c.short}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] uppercase tracking-wider text-muted font-bold mb-2">
              Difficulty
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DIFFICULTY_META.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    sfx.tap();
                    setDifficulty(d.id);
                  }}
                  className={`h-11 rounded-2xl border text-xs font-bold transition ${
                    difficulty === d.id
                      ? 'bg-sky-50 border-sky-400 text-sky-800 dark:bg-[#232D3B] dark:border-slate-400 dark:text-white'
                      : 'bg-surface-alt border-line text-muted hover:text-fg'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {mode === 'practice' && (
            <button
              type="button"
              onClick={() => setTimed((t) => !t)}
              className="w-full h-11 rounded-2xl bg-surface-alt border border-line px-4 flex items-center justify-between text-xs font-bold text-fg"
            >
              <span>Mode</span>
              <span className={timed ? 'text-amber-600 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-300'}>
                {timed ? '60s Timed Sprint' : 'Untimed Flow'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={startSession}
            className="btn-ink w-full h-12 rounded-full text-sm"
          >
            Start {mode === 'endless' ? 'Endless Rush' : 'Drill'}
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'summary') {
    const acc = qCount > 0 ? Math.round((correct / qCount) * 100) : 0;
    return (
      <div className="max-w-lg mx-auto px-4 pt-8 pb-32">
        <div className="glass-panel rounded-[26px] p-6 text-center space-y-4">
          <h2 className="text-2xl font-extrabold text-fg">Session Complete</h2>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-surface-alt border border-line py-3">
              <div className="text-[10px] uppercase font-bold text-muted">Solved</div>
              <div className="num-mono text-2xl font-black text-fg">{correct}</div>
            </div>
            <div className="rounded-2xl bg-surface-alt border border-line py-3">
              <div className="text-[10px] uppercase font-bold text-muted">Accuracy</div>
              <div className="num-mono text-2xl font-black text-emerald-600 dark:text-emerald-400">{acc}%</div>
            </div>
            <div className="rounded-2xl bg-surface-alt border border-line py-3">
              <div className="text-[10px] uppercase font-bold text-muted">Best Run</div>
              <div className="num-mono text-2xl font-black text-amber-600 dark:text-amber-300">{bestStreak}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onExit}
              className="btn-secondary h-11 rounded-full text-xs"
            >
              Back
            </button>
            <button
              type="button"
              onClick={startSession}
              className="btn-ink h-11 rounded-full text-xs flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Go Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 pt-3 pb-32 flex flex-col min-h-[calc(100dvh-56px)] justify-between gap-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => finishSession(correct, qCount)}
          className="btn-secondary h-9 px-3.5 rounded-full text-xs font-bold"
        >
          Finish
        </button>

        <div className="flex items-center gap-2">
          {timed && (
            <span
              className={`num-mono px-3 py-1 rounded-full border text-xs font-black ${
                timeLeft <= 10
                  ? 'bg-red-50 border-red-300 text-red-600 dark:bg-[#231416] dark:border-[#4B2327] dark:text-red-300'
                  : 'bg-surface border-line text-fg shadow-sm'
              }`}
            >
              {timeLeft}s
            </span>
          )}
          {mode === 'endless' && (
            <span className="num-mono px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-600 dark:bg-[#231416] dark:border-[#4B2327] dark:text-red-300 text-xs font-bold">
              {'♥'.repeat(Math.max(0, lives))}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 num-mono text-xs font-bold text-amber-600 dark:text-amber-300">
          <Flame className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
          {streak} • <span className="text-emerald-600 dark:text-emerald-400">{correct}</span>
        </div>
      </div>

      <motion.div
        key={problem.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0, x: flash === 'bad' ? [-6, 6, -4, 4, 0] : 0 }}
        className={`glass-panel rounded-[26px] p-7 text-center border-2 transition-colors ${
          flash === 'ok'
            ? 'border-emerald-400 bg-emerald-50/40 dark:bg-[#121F1A]'
            : flash === 'bad'
              ? 'border-red-400 bg-red-50/40 dark:bg-[#231416]'
              : 'border-line'
        }`}
      >
        <div className="text-[10px] uppercase tracking-widest text-subtle font-bold mb-2">
          {difficulty} • {problem.subLabel ?? problem.category.replace('_', ' / ')}
        </div>
        <div className="num-mono text-4xl sm:text-5xl font-black text-fg">{problem.prompt}</div>
        <div className="mt-5 h-14 max-w-[200px] mx-auto rounded-2xl border-2 border-sky-300 bg-sky-50/50 text-sky-700 dark:border-[#38465A] dark:bg-[#0D1219] dark:text-white flex items-center justify-center num-mono text-3xl font-extrabold">
          {input || <span className="text-subtle/50">?</span>}
        </div>
      </motion.div>

      <NumPad
        onDigit={handleDigit}
        onBackspace={() => setInput((p) => p.slice(0, -1))}
        onSubmit={() => submitAnswer(input)}
        allowNegative={Boolean(problem.allowNegative)}
        onToggleSign={() => setInput((p) => (p.startsWith('-') ? p.slice(1) : `-${p}`))}
        submitLabel="OK"
      />
    </div>
  );
}
