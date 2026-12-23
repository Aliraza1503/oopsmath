let hapticsEnabled = true;

export function setHapticsEnabled(value: boolean) {
  hapticsEnabled = value;
}

function vibrate(pattern: number | number[]) {
  if (!hapticsEnabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore on unsupported browsers
    }
  }
}

export const haptics = {
  light: () => vibrate(10),
  medium: () => vibrate(20),
  correct: () => vibrate([12, 24, 16]),
  wrong: () => vibrate([35, 30, 45]),
  win: () => vibrate([20, 40, 20, 40, 60]),
};
