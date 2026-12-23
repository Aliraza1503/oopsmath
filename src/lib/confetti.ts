import confetti from 'canvas-confetti';

// Strict obsidian brand palette — NO pink tones!
const BRAND_COLORS = ['#38BDF8', '#10B981', '#F59E0B', '#FBBF24', '#34D399', '#E2E8F0'];

export function fireSolveConfetti(reduceMotion = false) {
  if (reduceMotion || typeof window === 'undefined') return;
  confetti({
    particleCount: 55,
    spread: 68,
    origin: { y: 0.62 },
    colors: BRAND_COLORS,
    ticks: 180,
    gravity: 1.1,
    scalar: 0.95,
  });
}

export function fireWinConfetti(reduceMotion = false) {
  if (reduceMotion || typeof window === 'undefined') return;
  confetti({
    particleCount: 45,
    angle: 60,
    spread: 58,
    origin: { x: 0.08, y: 0.68 },
    colors: BRAND_COLORS,
  });
  confetti({
    particleCount: 45,
    angle: 120,
    spread: 58,
    origin: { x: 0.92, y: 0.68 },
    colors: BRAND_COLORS,
  });
  setTimeout(() => {
    confetti({
      particleCount: 60,
      spread: 80,
      origin: { y: 0.55 },
      colors: BRAND_COLORS,
    });
  }, 180);
}
