import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  DailyPuzzleResult,
  FloatingToast,
  LeaderboardEntry,
  MatchRecord,
  MathCategory,
  OperationStat,
  PuzzleId,
  SharePayload,
  TabId,
  UserProfile,
} from '../types';
import {
  dayDiffIst,
  getIstDateKey,
  getIstWeekKey,
} from '../lib/istDate';
import { calculateEloDelta } from '../lib/elo';
import { evaluateNewBadges } from '../lib/badges';
import { recordMatchToServer, submitDailyScoreToServer, syncProfileToServer } from '../lib/api';
import {
  isHistorySnapshot,
  makeSnapshot,
  navigateBackOr,
  syncHistory,
  type AppModalId,
  type ArenaView,
  type HistorySnapshot,
} from '../lib/historyNav';

const EMPTY_OP = (): OperationStat => ({ attempted: 0, correct: 0, totalTimeMs: 0 });

export const AVATAR_OPTIONS = ['NR', 'OM', '⚡', 'MX', 'PI', 'Σ', '∞', '77', 'QK', 'DX', 'K9', 'V2'];

function makePlayerId(): string {
  return `om-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function makeTag(): string {
  const num = 1000 + Math.floor(Math.random() * 9000);
  return `#${num}`;
}

export function createInitialProfile(): UserProfile {
  const today = getIstDateKey();
  return {
    id: makePlayerId(),
    name: 'Speedster',
    tag: makeTag(),
    avatar: 'OM',
    elo: 1200,
    peakElo: 1200,
    coins: 0,
    xp: 0,
    weeklyXp: 0,
    weekKey: getIstWeekKey(),
    currentStreak: 0,
    bestStreak: 0,
    streakShields: 0,
    lastActiveDate: null,
    activeDates: [],
    duelsPlayed: 0,
    duelsWon: 0,
    duelsLost: 0,
    duelsDraw: 0,
    winStreak: 0,
    bestWinStreak: 0,
    shieldUsedDates: [],
    fastestDuelReactionMs: null,
    zeroMistakeMazes: 0,
    totalDailySolved: 0,
    unlockedBadges: [],
    dailyResults: {},
    matchHistory: [],
    eloHistory: [{ date: today, elo: 1200, label: 'Start' }],
    operationStats: {
      addition: EMPTY_OP(),
      subtraction: EMPTY_OP(),
      multiplication: EMPTY_OP(),
      division: EMPTY_OP(),
      squares_cubes: EMPTY_OP(),
      percentages: EMPTY_OP(),
    },
    friendCodes: [],
    settings: {
      soundEnabled: true,
      hapticsEnabled: true,
      reduceMotion: false,
      serverUrl: '',
      offlineOnly: false,
    },
    createdAt: new Date().toISOString(),
  };
}

export function buildLocalLeaderboard(profile: UserProfile): LeaderboardEntry[] {
  const today = getIstDateKey();
  const todayRes = profile.dailyResults[today] ?? {};
  const solvedList = Object.values(todayRes).filter((r): r is DailyPuzzleResult => Boolean(r?.solved));
  const dailyTotalTime = solvedList.length > 0 ? solvedList.reduce((acc, r) => acc + r.timeSeconds, 0) : null;

  return [
    {
      id: profile.id,
      name: profile.name,
      avatar: profile.avatar,
      elo: profile.elo,
      weeklyXp: profile.weeklyXp,
      streak: profile.currentStreak,
      dailySolvedCount: solvedList.length,
      dailyTotalTime,
      isYou: true,
    },
  ];
}

function applyStreakForToday(profile: UserProfile, today: string): UserProfile {
  const activeSet = new Set(profile.activeDates);
  activeSet.add(today);

  if (!profile.lastActiveDate) {
    const streak = 1;
    return {
      ...profile,
      currentStreak: streak,
      bestStreak: Math.max(profile.bestStreak, streak),
      lastActiveDate: today,
      activeDates: Array.from(activeSet).sort(),
    };
  }

  const diff = dayDiffIst(profile.lastActiveDate, today);
  if (diff <= 0) {
    return {
      ...profile,
      currentStreak: Math.max(1, profile.currentStreak),
      bestStreak: Math.max(profile.bestStreak, Math.max(1, profile.currentStreak)),
      activeDates: Array.from(activeSet).sort(),
    };
  }

  if (diff === 1) {
    const next = profile.currentStreak + 1;
    return {
      ...profile,
      currentStreak: next,
      bestStreak: Math.max(profile.bestStreak, next),
      lastActiveDate: today,
      activeDates: Array.from(activeSet).sort(),
    };
  }

  if (diff === 2 && profile.streakShields > 0) {
    const next = profile.currentStreak + 1;
    return {
      ...profile,
      streakShields: profile.streakShields - 1,
      currentStreak: next,
      bestStreak: Math.max(profile.bestStreak, next),
      lastActiveDate: today,
      activeDates: Array.from(activeSet).sort(),
    };
  }

  return {
    ...profile,
    currentStreak: 1,
    bestStreak: Math.max(profile.bestStreak, 1),
    lastActiveDate: today,
    activeDates: Array.from(activeSet).sort(),
  };
}

interface OopsMathStore {
  profile: UserProfile;
  activeTab: TabId;
  activePuzzle: PuzzleId | null;
  arenaView: ArenaView;
  activeModal: AppModalId | null;
  pendingRoomCode: string | null;
  toasts: FloatingToast[];
  shareModal: SharePayload | null;
  serverOnline: boolean;

  // Navigation (synced with History API)
  setActiveTab: (tab: TabId) => void;
  openPuzzle: (puzzle: PuzzleId | null) => void;
  setArenaView: (view: ArenaView) => void;
  setActiveModal: (modal: AppModalId | null) => void;
  closeModal: (modal?: AppModalId) => void;
  setPendingRoomCode: (code: string | null) => void;
  openShareModal: (payload: SharePayload | null) => void;
  setServerOnline: (online: boolean) => void;
  syncFromHistoryState: (snap: HistorySnapshot) => void;

  // Toasts
  pushToast: (text: string, tone?: FloatingToast['tone'], subText?: string) => void;
  dismissToast: (id: string) => void;

  // Profile / Settings
  updateProfileInfo: (name: string, avatar: string) => void;
  updateSettings: (partial: Partial<UserProfile['settings']>) => void;
  addFriendCode: (code: string) => void;
  buyStreakShield: () => boolean;
  resetAllProgress: () => void;

  // Gameplay recorders
  checkStreakOnBoot: () => void;
  completeDailyPuzzle: (
    puzzleId: PuzzleId,
    timeSeconds: number,
    mistakes: number,
    hintsUsed: number,
    rewardCoins: number,
    rewardXp: number,
    meta?: Record<string, string | number | boolean>
  ) => DailyPuzzleResult;
  recordOperationAttempt: (
    category: Exclude<MathCategory, 'mixed'>,
    correct: boolean,
    timeMs: number
  ) => void;
  recordPracticeReward: (correctCount: number, totalCount: number) => void;
  recordDuelMatch: (params: {
    mode: MatchRecord['mode'];
    format: MatchRecord['format'];
    category: MathCategory;
    opponentName: string;
    opponentElo: number;
    playerScore: number;
    opponentScore: number;
    avgReactionMs: number;
    accuracy: number;
    affectElo?: boolean;
  }) => MatchRecord;
}

export const useStore = create<OopsMathStore>()(
  persist(
    (set, get) => ({
      profile: createInitialProfile(),
      activeTab: 'home',
      activePuzzle: null,
      arenaView: 'lobby',
      activeModal: null,
      pendingRoomCode: null,
      toasts: [],
      shareModal: null,
      serverOnline: false,

      setActiveTab: (tab) => {
        const st = get();
        // If tapping Home while on a pushed view, pop back cleanly when appropriate
        if (tab === 'home') {
          if (st.activeModal || st.activePuzzle || st.arenaView !== 'lobby' || st.activeTab !== 'home') {
            set({ activeTab: 'home', activePuzzle: null, arenaView: 'lobby', activeModal: null, shareModal: null });
            syncHistory(makeSnapshot({ tab: 'home', puzzle: null, arenaView: 'lobby', modal: null }), true);
          }
          return;
        }
        // Push when entering secondary tab from home; replace between secondary tabs so Back -> Daily home!
        const replace = st.activeTab !== 'home' && !st.activePuzzle && st.arenaView === 'lobby';
        set({ activeTab: tab, activePuzzle: null, arenaView: 'lobby', activeModal: null, shareModal: null });
        syncHistory(makeSnapshot({ tab, puzzle: null, arenaView: 'lobby', modal: null }), replace);
      },

      openPuzzle: (puzzle) => {
        const st = get();
        if (puzzle === null) {
          // Exiting a daily puzzle via UI back button syncs directly with History API
          navigateBackOr(
            () => set({ activePuzzle: null, activeModal: null, shareModal: null }),
            (cur) => cur.puzzle !== null
          );
          return;
        }
        // Switching directly between games replaces the entry to avoid duplicate history entries
        const replace = st.activePuzzle !== null;
        set({ activePuzzle: puzzle, activeModal: null, shareModal: null });
        syncHistory(
          makeSnapshot({ tab: st.activeTab, puzzle, arenaView: 'lobby', modal: null }),
          replace
        );
      },

      setArenaView: (view) => {
        const st = get();
        if (view === 'lobby') {
          navigateBackOr(
            () => set({ arenaView: 'lobby', activeModal: null, shareModal: null }),
            (cur) => cur.arenaView !== 'lobby'
          );
          return;
        }
        const replace = st.arenaView !== 'lobby';
        set({ activeTab: 'arena', activePuzzle: null, arenaView: view, activeModal: null, shareModal: null });
        syncHistory(
          makeSnapshot({ tab: 'arena', puzzle: null, arenaView: view, modal: null }),
          replace
        );
      },

      setActiveModal: (modal) => {
        const st = get();
        if (modal === null) {
          st.closeModal();
          return;
        }
        const replace = st.activeModal !== null;
        set({ activeModal: modal });
        syncHistory(
          makeSnapshot({ tab: st.activeTab, puzzle: st.activePuzzle, arenaView: st.arenaView, modal }),
          replace
        );
      },

      closeModal: (modal) => {
        const st = get();
        if (modal && st.activeModal !== modal && !(modal === 'share' && st.shareModal)) return;
        const cur = typeof window !== 'undefined' ? window.history.state : null;
        if (isHistorySnapshot(cur) && cur.modal !== null) {
          window.history.back();
          return;
        }
        set({
          activeModal: null,
          shareModal: modal === 'share' || !modal ? null : st.shareModal,
        });
      },

      setPendingRoomCode: (code) => set({ pendingRoomCode: code }),

      openShareModal: (payload) => {
        const st = get();
        if (payload === null) {
          const cur = typeof window !== 'undefined' ? window.history.state : null;
          if (isHistorySnapshot(cur) && cur.modal === 'share') {
            window.history.back();
            return;
          }
          set({ shareModal: null, activeModal: st.activeModal === 'share' ? null : st.activeModal });
          return;
        }
        const replace = st.activeModal !== null;
        set({ shareModal: payload, activeModal: 'share' });
        syncHistory(
          makeSnapshot({ tab: st.activeTab, puzzle: st.activePuzzle, arenaView: st.arenaView, modal: 'share' }),
          replace
        );
      },

      setServerOnline: (online) => set({ serverOnline: online }),

      syncFromHistoryState: (snap) => {
        set({
          activeTab: snap.tab,
          activePuzzle: snap.puzzle,
          arenaView: snap.arenaView,
          activeModal: snap.modal,
          shareModal: snap.modal === 'share' ? get().shareModal : null,
        });
      },

      pushToast: (text, tone = 'cyan', subText) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, subText, tone }] }));
        setTimeout(() => {
          get().dismissToast(id);
        }, 2800);
      },

      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      updateProfileInfo: (name, avatar) => {
        const clean = name.trim().slice(0, 18) || 'Speedster';
        set((s) => {
          const updated = { ...s.profile, name: clean, avatar };
          syncProfileToServer(updated);
          return { profile: updated };
        });
        get().pushToast('Profile updated', 'cyan');
      },

      updateSettings: (partial) =>
        set((s) => ({
          profile: {
            ...s.profile,
            settings: { ...s.profile.settings, ...partial },
          },
        })),

      addFriendCode: (rawCode) => {
        const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9#-]/g, '').slice(0, 12);
        if (!code) return;
        set((s) => {
          if (s.profile.friendCodes.includes(code)) return s;
          return {
            profile: {
              ...s.profile,
              friendCodes: [...s.profile.friendCodes, code],
            },
          };
        });
        get().pushToast(`Added friend ${code}`, 'emerald');
      },

      buyStreakShield: () => {
        const { profile, pushToast } = get();
        if (profile.streakShields >= 3) {
          pushToast('Max 3 Streak Shields', 'amber');
          return false;
        }
        if (profile.coins < 500) {
          pushToast('Need 500 Coins', 'coral');
          return false;
        }
        set((s) => ({
          profile: {
            ...s.profile,
            coins: s.profile.coins - 500,
            streakShields: s.profile.streakShields + 1,
          },
        }));
        pushToast('Streak Shield Equipped!', 'emerald', 'Auto-protects a missed day');
        return true;
      },

      resetAllProgress: () => {
        const fresh = createInitialProfile();
        set({ profile: fresh, activeTab: 'home', activePuzzle: null, arenaView: 'lobby', activeModal: null, shareModal: null });
        syncHistory(makeSnapshot({ tab: 'home', puzzle: null, arenaView: 'lobby', modal: null }), true);
        get().pushToast('Progress reset', 'cyan');
      },

      checkStreakOnBoot: () => {
        const today = getIstDateKey();
        const currentWeek = getIstWeekKey();
        set((s) => {
          let p = { ...s.profile };
          if (p.weekKey !== currentWeek) {
            p.weekKey = currentWeek;
            p.weeklyXp = 0;
          }
          if (p.lastActiveDate) {
            const diff = dayDiffIst(p.lastActiveDate, today);
            if (diff > 2 || (diff === 2 && p.streakShields === 0)) {
              p.currentStreak = 0;
            }
          }
          return { profile: p };
        });
      },

      completeDailyPuzzle: (puzzleId, timeSeconds, mistakes, hintsUsed, rewardCoins, rewardXp, meta) => {
        const today = getIstDateKey();
        const currentWeek = getIstWeekKey();
        const existing = get().profile.dailyResults[today]?.[puzzleId];
        const isFirstToday = !existing?.solved;

        const score = Math.max(100, Math.round(1000 - timeSeconds * 3 - mistakes * 60 - hintsUsed * 80));
        const cleanResult: DailyPuzzleResult = {
          puzzleId,
          dateKey: today,
          solved: true,
          timeSeconds: existing?.solved ? Math.min(existing.timeSeconds, timeSeconds) : timeSeconds,
          mistakes: existing?.solved ? Math.min(existing.mistakes, mistakes) : mistakes,
          hintsUsed: existing?.solved ? Math.min(existing.hintsUsed, hintsUsed) : hintsUsed,
          score: existing?.solved ? Math.max(existing.score, score) : score,
          completedAt: new Date().toISOString(),
          meta,
        };

        let updated = get().profile;
        const hadShieldBefore = updated.streakShields;

        const dayBucket = {
          ...(updated.dailyResults[today] ?? {}),
          [puzzleId]: cleanResult,
        };

        const coinsEarned = isFirstToday ? rewardCoins : Math.round(rewardCoins * 0.2);
        const xpEarned = isFirstToday ? rewardXp : Math.round(rewardXp * 0.25);

        updated = {
          ...updated,
          weekKey: currentWeek,
          coins: updated.coins + coinsEarned,
          xp: updated.xp + xpEarned,
          weeklyXp: (updated.weekKey === currentWeek ? updated.weeklyXp : 0) + xpEarned,
          totalDailySolved: updated.totalDailySolved + (isFirstToday ? 1 : 0),
          zeroMistakeMazes:
            updated.zeroMistakeMazes + (isFirstToday && puzzleId === 'maze' && mistakes === 0 ? 1 : 0),
          dailyResults: {
            ...updated.dailyResults,
            [today]: dayBucket,
          },
        };

        if (isFirstToday) {
          updated = applyStreakForToday(updated, today);
        }

        const newBadges = evaluateNewBadges(updated, today);
        if (newBadges.length > 0) {
          updated = {
            ...updated,
            unlockedBadges: [...updated.unlockedBadges, ...newBadges],
          };
        }

        set({ profile: updated });

        if (isFirstToday && updated.streakShields < hadShieldBefore) {
          get().pushToast('Streak Shield saved you!', 'emerald', `Streak kept at ${updated.currentStreak}d`);
        } else if (isFirstToday) {
          get().pushToast(mistakes === 0 ? 'Flawless Solve!' : 'Puzzle Cleared!', 'emerald');
        }
        if (newBadges.length > 0) {
          setTimeout(() => get().pushToast('New Badge Unlocked!', 'amber'), 450);
        }

        submitDailyScoreToServer(updated.settings.serverUrl, updated.settings.offlineOnly, {
          userId: updated.id,
          name: updated.name,
          avatar: updated.avatar,
          dateKey: today,
          puzzleId,
          timeSeconds: cleanResult.timeSeconds,
          mistakes: cleanResult.mistakes,
        });
        syncProfileToServer(updated);

        return cleanResult;
      },

      recordOperationAttempt: (category, correct, timeMs) => {
        set((s) => {
          const prev = s.profile.operationStats[category];
          return {
            profile: {
              ...s.profile,
              operationStats: {
                ...s.profile.operationStats,
                [category]: {
                  attempted: prev.attempted + 1,
                  correct: prev.correct + (correct ? 1 : 0),
                  totalTimeMs: prev.totalTimeMs + Math.max(120, Math.min(20000, timeMs)),
                },
              },
            },
          };
        });
      },

      recordPracticeReward: (correctCount, totalCount) => {
        if (correctCount <= 0) return;
        const today = getIstDateKey();
        const currentWeek = getIstWeekKey();
        const coins = correctCount * 10;
        const xp = correctCount * 12;
        set((s) => {
          let updated: UserProfile = {
            ...s.profile,
            weekKey: currentWeek,
            coins: s.profile.coins + coins,
            xp: s.profile.xp + xp,
            weeklyXp: (s.profile.weekKey === currentWeek ? s.profile.weeklyXp : 0) + xp,
          };
          if (totalCount >= 5 && correctCount >= 3) {
            updated = applyStreakForToday(updated, today);
          }
          return { profile: updated };
        });
        get().pushToast('Drill Complete!', 'cyan', `${correctCount}/${totalCount} correct`);
      },

      recordDuelMatch: ({
        mode,
        format,
        category,
        opponentName,
        opponentElo,
        playerScore,
        opponentScore,
        avgReactionMs,
        accuracy,
        affectElo = true,
      }) => {
        const today = getIstDateKey();
        const currentWeek = getIstWeekKey();
        const p = get().profile;

        const result: MatchRecord['result'] =
          playerScore > opponentScore ? 'win' : playerScore < opponentScore ? 'loss' : 'draw';
        const scoreNum: 1 | 0.5 | 0 = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;

        const eloDelta = affectElo ? calculateEloDelta(p.elo, opponentElo, scoreNum, p.duelsPlayed) : 0;
        const newElo = Math.max(100, p.elo + eloDelta);
        const coinsReward = result === 'win' ? 95 : result === 'draw' ? 45 : 25;
        const xpReward = result === 'win' ? 120 : result === 'draw' ? 60 : 35;

        const match: MatchRecord = {
          id: `m-${Date.now().toString(36)}`,
          date: new Date().toISOString(),
          mode,
          format,
          category,
          opponentName,
          opponentElo,
          playerScore,
          opponentScore,
          result,
          eloDelta,
          avgReactionMs,
          accuracy,
        };

        const shortLabel = `#${p.duelsPlayed + 1}`;
        const eloHistory = [...p.eloHistory, { date: today, elo: newElo, label: shortLabel }].slice(-24);
        const nextWinStreak = result === 'win' ? p.winStreak + 1 : 0;

        let updated: UserProfile = {
          ...p,
          elo: newElo,
          peakElo: Math.max(p.peakElo, newElo),
          coins: p.coins + coinsReward,
          xp: p.xp + xpReward,
          weeklyXp: (p.weekKey === currentWeek ? p.weeklyXp : 0) + xpReward,
          weekKey: currentWeek,
          duelsPlayed: p.duelsPlayed + 1,
          duelsWon: p.duelsWon + (result === 'win' ? 1 : 0),
          duelsLost: p.duelsLost + (result === 'loss' ? 1 : 0),
          duelsDraw: p.duelsDraw + (result === 'draw' ? 1 : 0),
          winStreak: nextWinStreak,
          bestWinStreak: Math.max(p.bestWinStreak, nextWinStreak),
          fastestDuelReactionMs:
            result === 'win' && avgReactionMs > 0
              ? p.fastestDuelReactionMs === null
                ? avgReactionMs
                : Math.min(p.fastestDuelReactionMs, avgReactionMs)
              : p.fastestDuelReactionMs,
          matchHistory: [match, ...p.matchHistory].slice(0, 30),
          eloHistory,
        };

        updated = applyStreakForToday(updated, today);

        const newBadges = evaluateNewBadges(updated, today);
        if (newBadges.length > 0) {
          updated = { ...updated, unlockedBadges: [...updated.unlockedBadges, ...newBadges] };
        }

        set({ profile: updated });

        const deltaTxt = eloDelta >= 0 ? `+${eloDelta}` : String(eloDelta);
        get().pushToast(
          affectElo ? `${deltaTxt} Elo` : result === 'win' ? 'Victory!' : 'Match Complete',
          result === 'win' ? 'emerald' : result === 'loss' ? 'coral' : 'amber'
        );

        recordMatchToServer(updated.settings.serverUrl, updated.settings.offlineOnly, updated.id, match);
        syncProfileToServer(updated);

        return match;
      },
    }),
    {
      name: 'oopsmath-storage-v1',
      partialize: (state) => ({ profile: state.profile }),
    }
  )
);
