import type { PuzzleId, TabId } from '../types';

export type ArenaView = 'lobby' | 'duel' | 'pass_play' | 'practice' | 'endless';
export type AppModalId = 'share' | 'rules' | 'ios-install';

export interface HistorySnapshot {
  oopsmath: true;
  tab: TabId;
  puzzle: PuzzleId | null;
  arenaView: ArenaView;
  modal: AppModalId | null;
}

let applyingPopState = false;

export function setApplyingPopState(active: boolean) {
  applyingPopState = active;
}

export function isHistorySnapshot(raw: unknown): raw is HistorySnapshot {
  return Boolean(
    raw &&
      typeof raw === 'object' &&
      (raw as { oopsmath?: boolean }).oopsmath === true
  );
}

export function makeSnapshot(partial: Partial<HistorySnapshot>): HistorySnapshot {
  return {
    oopsmath: true,
    tab: partial.tab ?? 'home',
    puzzle: partial.puzzle ?? null,
    arenaView: partial.arenaView ?? 'lobby',
    modal: partial.modal ?? null,
  };
}

/**
 * Establish a clean root history entry at Daily home so Android/iOS swipe-back
 * always pops back to Home before exiting the PWA/browser tab.
 */
export function initHistoryBase(initialTab: TabId) {
  if (typeof window === 'undefined') return;
  const cur = window.history.state;
  if (isHistorySnapshot(cur)) return;

  const base = makeSnapshot({ tab: 'home', puzzle: null, arenaView: 'lobby', modal: null });
  window.history.replaceState(base, '');

  if (initialTab !== 'home') {
    window.history.pushState(
      makeSnapshot({ tab: initialTab, puzzle: null, arenaView: 'lobby', modal: null }),
      ''
    );
  }
}

export function syncHistory(next: HistorySnapshot, replace = false) {
  if (typeof window === 'undefined' || applyingPopState) return;
  const cur = isHistorySnapshot(window.history.state) ? window.history.state : null;

  // Skip exact duplicate entries
  if (
    cur &&
    cur.tab === next.tab &&
    cur.puzzle === next.puzzle &&
    cur.arenaView === next.arenaView &&
    cur.modal === next.modal
  ) {
    return;
  }

  if (replace) {
    window.history.replaceState(next, '');
  } else {
    window.history.pushState(next, '');
  }
}

/**
 * Used by in-app back/close buttons so UI navigation stays synchronized with
 * browser history and swipe-back gestures.
 */
export function navigateBackOr(fallback: () => void, predicate?: (cur: HistorySnapshot) => boolean) {
  if (typeof window === 'undefined') {
    fallback();
    return;
  }
  const cur = window.history.state;
  if (isHistorySnapshot(cur) && (!predicate || predicate(cur))) {
    // Only call history.back() if we know this entry is above the root Home entry
    const isRoot =
      cur.tab === 'home' && cur.puzzle === null && cur.arenaView === 'lobby' && cur.modal === null;
    if (!isRoot) {
      window.history.back();
      return;
    }
  }
  fallback();
}
