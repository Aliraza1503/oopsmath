import { useMemo, useState } from 'react';
import { ArrowLeft, RotateCcw, Trophy } from 'lucide-react';
import type { MathCategory } from '../../types';
import { generateProblemDeck } from '../../lib/mathProblems';
import { sfx } from '../../lib/sound';
import { haptics } from '../../lib/haptics';
import { fireWinConfetti } from '../../lib/confetti';
import { useStore } from '../../store/useStore';

interface PassAndPlayProps {
  category: MathCategory;
  onExit: () => void;
}

export function PassAndPlay({ category, onExit }: PassAndPlayProps) {
  const reduceMotion = useStore((s) => s.profile.settings.reduceMotion);
  const targetScore = 10;

  const [roundSeed, setRoundSeed] = useState(() => `pp-${Date.now()}`);
  const deck = useMemo(
    () => generateProblemDeck(category, 'medium', 50, roundSeed),
    [category, roundSeed]
  );

  const [idx, setIdx] = useState(0);
  const [p1Score, setP1Score] = useState(0);
  const [p2Score, setP2Score] = useState(0);
  const [p1Input, setP1Input] = useState('');
  const [p2Input, setP2Input] = useState('');
  const [winner, setWinner] = useState<'P1' | 'P2' | null>(null);
  const [flash, setFlash] = useState<'P1' | 'P2' | 'BAD1' | 'BAD2' | null>(null);

  const problem = deck[idx % deck.length];

  const tapDigit = (player: 'P1' | 'P2', d: string) => {
    if (winner) return;
    sfx.tap();
    haptics.light();
    const setFn = player === 'P1' ? setP1Input : setP2Input;
    const prev = player === 'P1' ? p1Input : p2Input;
    if (prev.length >= 5) return;
    const next = prev === '0' ? d : prev + d;
    setFn(next);

    if (Number(next) === problem.answer) {
      sfx.correct();
      haptics.correct();
      setFlash(player);
      setTimeout(() => setFlash(null), 260);
      setP1Input('');
      setP2Input('');

      if (player === 'P1') {
        const score = p1Score + 1;
        setP1Score(score);
        if (score >= targetScore) {
          setWinner('P1');
          sfx.duelWin();
          fireWinConfetti(reduceMotion);
          return;
        }
      } else {
        const score = p2Score + 1;
        setP2Score(score);
        if (score >= targetScore) {
          setWinner('P2');
          sfx.duelWin();
          fireWinConfetti(reduceMotion);
          return;
        }
      }
      setIdx((i) => i + 1);
    } else if (next.length >= String(Math.abs(problem.answer)).length) {
      sfx.wrong();
      haptics.wrong();
      setFlash(player === 'P1' ? 'BAD1' : 'BAD2');
      setTimeout(() => setFlash(null), 240);
      setFn('');
    }
  };

  const reset = () => {
    setRoundSeed(`pp-${Date.now()}`);
    setIdx(0);
    setP1Score(0);
    setP2Score(0);
    setP1Input('');
    setP2Input('');
    setWinner(null);
  };

  const MiniPad = ({
    player,
    accent,
  }: {
    player: 'P1' | 'P2';
    accent: 'cyan' | 'amber';
  }) => {
    const inp = player === 'P1' ? p1Input : p2Input;
    const clear = () => (player === 'P1' ? setP1Input('') : setP2Input(''));
    const bad = flash === (player === 'P1' ? 'BAD1' : 'BAD2');
    const ok = flash === player;
    return (
      <div
        className={`flex-1 flex flex-col justify-between p-3.5 rounded-[26px] border-2 shadow-card ${
          ok
            ? 'border-emerald-400 bg-emerald-50 dark:bg-[#121F1A]'
            : bad
              ? 'border-red-400 bg-red-50 dark:bg-[#231416]'
              : accent === 'cyan'
                ? 'border-sky-200 bg-surface dark:border-[#2B3647]'
                : 'border-amber-200 bg-surface dark:border-[#3A321F]'
        }`}
      >
        <div className="flex items-center justify-between mb-1.5">
          <span
            className={`text-xs font-extrabold uppercase tracking-wider ${
              accent === 'cyan' ? 'text-sky-700 dark:text-white' : 'text-amber-700 dark:text-amber-300'
            }`}
          >
            {player === 'P1' ? 'Player 1' : 'Player 2'}
          </span>
          <span className="num-mono text-xl font-black text-fg">
            {player === 'P1' ? p1Score : p2Score}/{targetScore}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 mb-2 py-2 px-3.5 rounded-2xl bg-surface-alt border border-line">
          <span className="num-mono text-2xl font-black text-fg">{problem.prompt}</span>
          <span
            className={`num-mono text-xl font-extrabold min-w-[48px] text-right ${
              accent === 'cyan' ? 'text-sky-600 dark:text-white' : 'text-amber-600 dark:text-amber-300'
            }`}
          >
            {inp || '?'}
          </span>
        </div>

        <div className="grid grid-cols-6 gap-1.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => tapDigit(player, d)}
              className="keycap h-11 rounded-xl num-mono text-base font-bold"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={clear}
            className="btn-secondary col-span-2 h-11 rounded-xl text-xs font-bold"
          >
            CLR
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-lg mx-auto px-3 pt-2 pb-28 min-h-[calc(100dvh-56px)] flex flex-col gap-2.5">
      <div className="rotate-180 flex-1 flex flex-col">
        <MiniPad player="P2" accent="amber" />
      </div>

      <div className="flex items-center justify-between px-2 py-1">
        <button
          type="button"
          onClick={onExit}
          className="btn-secondary h-9 px-3.5 rounded-full flex items-center gap-1 text-xs font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Exit
        </button>

        {winner ? (
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            <span className="text-xs font-black text-fg">
              {winner === 'P1' ? 'Player 1 Wins!' : 'Player 2 Wins!'}
            </span>
          </div>
        ) : (
          <span className="num-mono text-[11px] font-semibold text-muted uppercase tracking-wider">
            First to {targetScore}
          </span>
        )}

        <button
          type="button"
          onClick={reset}
          className="btn-secondary h-9 px-3.5 rounded-full flex items-center gap-1 text-xs font-bold"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      <div className="flex-1 flex flex-col">
        <MiniPad player="P1" accent="cyan" />
      </div>
    </div>
  );
}
