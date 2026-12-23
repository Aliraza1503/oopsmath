import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from './store/useStore';
import { TopBar } from './components/layout/TopBar';
import { BottomNav } from './components/layout/BottomNav';
import { FloatingPopup } from './components/ui/FloatingPopup';
import { ShareCardModal } from './components/ui/ShareCardModal';
import { HomeScreen } from './components/screens/HomeScreen';
import { ArenaScreen } from './components/screens/ArenaScreen';
import { LeaderboardScreen } from './components/screens/LeaderboardScreen';
import { ProfileScreen } from './components/screens/ProfileScreen';
import { MathMazeGame } from './components/puzzles/MathMazeGame';
import { CrossMathGame } from './components/puzzles/CrossMathGame';
import { MiniSudokuGame } from './components/puzzles/MiniSudokuGame';
import { KenKenGame } from './components/puzzles/KenKenGame';
import { MemoryGridGame } from './components/puzzles/MemoryGridGame';
import { checkServerHealth } from './lib/socket';
import {
  initHistoryBase,
  isHistorySnapshot,
  makeSnapshot,
  setApplyingPopState,
} from './lib/historyNav';
import type { TabId } from './types';

export function App() {
  const activeTab = useStore((s) => s.activeTab);
  const activePuzzle = useStore((s) => s.activePuzzle);
  const setPendingRoomCode = useStore((s) => s.setPendingRoomCode);
  const checkStreakOnBoot = useStore((s) => s.checkStreakOnBoot);
  const setServerOnline = useStore((s) => s.setServerOnline);
  const syncFromHistoryState = useStore((s) => s.syncFromHistoryState);
  const settings = useStore((s) => s.profile.settings);

  // Boot: streak evaluation, URL deep links (?tab=, ?room=), History API base, optional backend probe
  useEffect(() => {
    checkStreakOnBoot();

    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    const tabParam = params.get('tab') as TabId | null;

    let initialTab: TabId = 'home';
    if (roomParam) {
      setPendingRoomCode(roomParam.toUpperCase());
      initialTab = 'arena';
      window.history.replaceState({}, '', window.location.pathname);
    } else if (tabParam && ['home', 'arena', 'leaderboard', 'profile'].includes(tabParam)) {
      initialTab = tabParam;
    }

    initHistoryBase(initialTab);
    if (initialTab !== 'home') {
      useStore.setState({ activeTab: initialTab, activePuzzle: null, arenaView: 'lobby', activeModal: null });
    }

    if (!settings.offlineOnly) {
      checkServerHealth(settings.serverUrl).then(setServerOnline);
    }
  }, [checkStreakOnBoot, setPendingRoomCode, setServerOnline, settings.offlineOnly, settings.serverUrl]);

  // Global popstate listener for Android hardware back / iOS swipe-back
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      setApplyingPopState(true);
      try {
        if (isHistorySnapshot(e.state)) {
          syncFromHistoryState(e.state);
          return;
        }
        // Fallback priority when popping onto an untagged entry:
        // modal -> active game -> secondary tab -> base Daily home
        const st = useStore.getState();
        if (st.activeModal || st.shareModal) {
          useStore.setState({ activeModal: null, shareModal: null });
        } else if (st.activePuzzle) {
          useStore.setState({ activePuzzle: null });
        } else if (st.arenaView !== 'lobby') {
          useStore.setState({ arenaView: 'lobby' });
        } else if (st.activeTab !== 'home') {
          syncFromHistoryState(makeSnapshot({ tab: 'home', puzzle: null, arenaView: 'lobby', modal: null }));
        }
      } finally {
        setApplyingPopState(false);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [syncFromHistoryState]);

  const renderMain = () => {
    if (activePuzzle) {
      switch (activePuzzle) {
        case 'maze':
          return <MathMazeGame key="puzzle-maze" />;
        case 'cross':
          return <CrossMathGame key="puzzle-cross" />;
        case 'sudoku':
          return <MiniSudokuGame key="puzzle-sudoku" />;
        case 'kenken':
          return <KenKenGame key="puzzle-kenken" />;
        case 'memory':
          return <MemoryGridGame key="puzzle-memory" />;
      }
    }

    switch (activeTab) {
      case 'home':
        return <HomeScreen key="tab-home" />;
      case 'arena':
        return <ArenaScreen key="tab-arena" />;
      case 'leaderboard':
        return <LeaderboardScreen key="tab-leaderboard" />;
      case 'profile':
        return <ProfileScreen key="tab-profile" />;
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <TopBar />
      <FloatingPopup />

      <main className="flex-1 w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={activePuzzle ?? activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            {renderMain()}
          </motion.div>
        </AnimatePresence>
      </main>

      <BottomNav />
      <ShareCardModal />
    </div>
  );
}

export default App;
