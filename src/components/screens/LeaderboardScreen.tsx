import { useEffect, useMemo, useState } from 'react';
import { Clock, Flame, MessageCircle, Trophy, UserPlus, Users } from 'lucide-react';
import type { LeaderboardEntry } from '../../types';
import { buildLocalLeaderboard, useStore } from '../../store/useStore';
import { fetchLeaderboardFromServer } from '../../lib/api';
import { formatTimer, getIstDateKey } from '../../lib/istDate';
import { getRankTier } from '../../lib/elo';
import { buildAppInviteShare, openWhatsAppShare } from '../../lib/share';
import { sfx } from '../../lib/sound';

type BoardTab = 'elo' | 'daily' | 'streak' | 'friends';

const TABS: Array<{ id: BoardTab; label: string; icon: typeof Trophy }> = [
  { id: 'elo', label: 'Elo', icon: Trophy },
  { id: 'daily', label: 'Daily Time', icon: Clock },
  { id: 'streak', label: 'Streak', icon: Flame },
  { id: 'friends', label: 'Friends', icon: Users },
];

export function LeaderboardScreen() {
  const profile = useStore((s) => s.profile);
  const addFriendCode = useStore((s) => s.addFriendCode);

  const [tab, setTab] = useState<BoardTab>('elo');
  const [remoteEntries, setRemoteEntries] = useState<LeaderboardEntry[] | null>(null);
  const [friendCodeInput, setFriendCodeInput] = useState('');

  const dateKey = getIstDateKey();

  useEffect(() => {
    fetchLeaderboardFromServer(
      profile.settings.serverUrl,
      profile.settings.offlineOnly,
      dateKey
    ).then((res) => {
      if (res && res.length > 0) setRemoteEntries(res);
    });
  }, [profile.settings.serverUrl, profile.settings.offlineOnly, dateKey]);

  const combined = useMemo(() => {
    const local = buildLocalLeaderboard(profile);
    if (!remoteEntries) return local;
    const byId = new Map<string, LeaderboardEntry>();
    local.forEach((e) => byId.set(e.id, e));
    remoteEntries.forEach((r) => {
      byId.set(r.id, { ...r, isYou: r.id === profile.id });
    });
    return Array.from(byId.values());
  }, [profile, remoteEntries]);

  const sorted = useMemo(() => {
    let list = combined.slice();
    if (tab === 'friends') {
      list = list.filter((e) => e.isFriend || e.isYou);
      return list.sort((a, b) => b.elo - a.elo);
    }
    if (tab === 'elo') return list.sort((a, b) => b.elo - a.elo);
    if (tab === 'streak') return list.sort((a, b) => b.streak - a.streak);
    return list.sort((a, b) => {
      if (b.dailySolvedCount !== a.dailySolvedCount) return b.dailySolvedCount - a.dailySolvedCount;
      return (a.dailyTotalTime ?? 999999) - (b.dailyTotalTime ?? 999999);
    });
  }, [combined, tab]);

  const metricText = (e: LeaderboardEntry) => {
    if (tab === 'streak') return `${e.streak}d`;
    if (tab === 'daily') {
      return e.dailySolvedCount > 0 && e.dailyTotalTime !== null
        ? `${e.dailySolvedCount}/5 • ${formatTimer(e.dailyTotalTime)}`
        : '—';
    }
    return `${e.elo} Elo`;
  };

  const hasOthers = sorted.length > 1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-32 space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-fg tracking-tight">Leaderboard</h1>
        <p className="text-xs text-muted mt-0.5">
          {remoteEntries ? 'Live rankings' : 'Your stats & friends'}
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              sfx.tap();
              setTab(id);
            }}
            className={`h-9 px-3.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition ${
              tab === id
                ? 'btn-ink border-transparent'
                : 'bg-surface border-line text-muted hover:text-fg'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Add Friend Code Bar on Friends tab */}
      {tab === 'friends' && (
        <div className="glass-panel rounded-[22px] p-3 flex gap-2">
          <input
            type="text"
            value={friendCodeInput}
            onChange={(e) => setFriendCodeInput(e.target.value.toUpperCase().slice(0, 10))}
            placeholder="Add friend tag"
            className="flex-1 h-10 rounded-full bg-surface-alt border border-line px-4 num-mono text-xs text-fg placeholder:text-subtle focus:outline-none focus:border-line-strong"
          />
          <button
            type="button"
            onClick={() => {
              if (!friendCodeInput.trim()) return;
              addFriendCode(friendCodeInput);
              setFriendCodeInput('');
            }}
            className="btn-ink h-10 px-4 rounded-full text-xs flex items-center gap-1"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      )}

      {/* Rankings List */}
      <div className="glass-panel rounded-[24px] overflow-hidden divide-y divide-line">
        {sorted.map((entry, idx) => {
          const rank = idx + 1;
          const tier = getRankTier(entry.elo);
          return (
            <div
              key={entry.id}
              className={`flex items-center justify-between gap-3 px-4 sm:px-5 py-4 ${
                entry.isYou ? 'bg-sky-50/60 dark:bg-[#19212C]' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`num-mono text-sm font-black w-7 text-center ${
                    rank === 1
                      ? 'text-amber-600 dark:text-white'
                      : rank === 2
                        ? 'text-slate-500 dark:text-slate-300'
                        : rank === 3
                          ? 'text-orange-600 dark:text-slate-400'
                          : 'text-subtle'
                  }`}
                >
                  #{rank}
                </span>
                <div className="w-10 h-10 rounded-xl bg-surface-alt border border-line num-mono text-xs font-extrabold text-fg flex items-center justify-center shrink-0">
                  {entry.avatar}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-fg truncate">
                    {entry.name}{' '}
                    {entry.isYou && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 dark:bg-[#232D3B] dark:text-slate-200 font-bold ml-1">
                        You
                      </span>
                    )}
                  </div>
                  <div className={`text-[11px] font-semibold ${tier.badgeText}`}>{tier.name}</div>
                </div>
              </div>

              <div className="num-mono text-sm font-extrabold text-fg shrink-0">
                {metricText(entry)}
              </div>
            </div>
          );
        })}

        {tab === 'friends' && profile.friendCodes.length > 0 && (
          <div className="px-4 py-3 bg-surface-alt flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
            <span>Pinned:</span>
            {profile.friendCodes.map((fc) => (
              <span
                key={fc}
                className="num-mono px-2 py-0.5 rounded-full bg-surface text-fg border border-line"
              >
                {fc}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Clean invite card */}
      {!hasOthers && (
        <div className="glass-panel rounded-[24px] p-6 sm:p-7 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-[#14251F] dark:text-emerald-300 dark:border-[#1E3B30] mx-auto flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="text-base font-extrabold text-fg">No other players yet</div>
            <p className="text-xs text-muted mt-1 max-w-xs mx-auto leading-relaxed">
              Share OopsMath on WhatsApp to challenge friends and compare daily times.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              const invite = buildAppInviteShare(profile.currentStreak, profile.elo);
              openWhatsAppShare(invite.whatsappText);
            }}
            className="btn-emerald h-11 px-5 rounded-full text-xs inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            Invite Friends on WhatsApp
          </button>
        </div>
      )}
    </div>
  );
}
