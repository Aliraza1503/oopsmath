let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainVal = 0.08,
  delay = 0,
  endFreq?: number
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

let enabled = true;

export function setSoundEnabled(value: boolean) {
  enabled = value;
}

export const sfx = {
  tap() {
    if (!enabled) return;
    tone(520, 0.045, 'triangle', 0.04, 0, 420);
  },
  select() {
    if (!enabled) return;
    tone(660, 0.055, 'sine', 0.05, 0, 740);
  },
  correct() {
    if (!enabled) return;
    tone(587.33, 0.09, 'sine', 0.075, 0);
    tone(880, 0.14, 'triangle', 0.065, 0.065);
  },
  wrong() {
    if (!enabled) return;
    tone(220, 0.12, 'sawtooth', 0.045, 0, 155);
    tone(175, 0.14, 'triangle', 0.04, 0.07, 130);
  },
  tick() {
    if (!enabled) return;
    tone(980, 0.035, 'square', 0.025, 0);
  },
  solve() {
    if (!enabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      tone(n, 0.22, 'triangle', 0.075, i * 0.075);
    });
  },
  duelStart() {
    if (!enabled) return;
    tone(440, 0.1, 'triangle', 0.06, 0);
    tone(554.37, 0.1, 'triangle', 0.06, 0.12);
    tone(880, 0.22, 'sine', 0.08, 0.24);
  },
  duelWin() {
    if (!enabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      tone(n, 0.26, 'triangle', 0.08, i * 0.07);
    });
  },
  duelLose() {
    if (!enabled) return;
    tone(330, 0.18, 'triangle', 0.055, 0, 293);
    tone(261.63, 0.26, 'triangle', 0.05, 0.14, 196);
  },
  flash() {
    if (!enabled) return;
    tone(740, 0.08, 'sine', 0.05, 0, 820);
  },
  coin() {
    if (!enabled) return;
    tone(987.77, 0.07, 'sine', 0.05, 0);
    tone(1318.51, 0.14, 'sine', 0.055, 0.06);
  },
};
