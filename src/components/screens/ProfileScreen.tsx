import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  CalendarCheck,
  Check,
  Crown,
  Download,
  Flame,
  Gauge,
  Gem,
  MessageCircle,
  Pencil,
  Route,
  Settings,
  Share2,
  Swords,
  Trash2,
  Trophy,
  Vibrate,
  Volume2,
  Zap,
} from 'lucide-react';
import { AVATAR_OPTIONS, useStore } from '../../store/useStore';
import { BADGES } from '../../lib/badges';
import { getTierProgress } from '../../lib/elo';
import { getIstDateKey, getLastNDaysKeys } from '../../lib/istDate';
import { buildAppInviteShare, openWhatsAppShare } from '../../lib/share';
import { useTheme } from '../../lib/theme';
import type { MathCategory } from '../../types';
import { sfx } from '../../lib/sound';

const BADGE_ICONS: Record<string, typeof Trophy> = {
  zap: Zap,
  'check-circle': CalendarCheck,
  flame: Flame,
  'calendar-check': CalendarCheck,
  swords: Swords,
  trophy: Trophy,
  gauge: Gauge,
  route: Route,
  gem: Gem,
  crown: Crown,
};

const OP_LABELS: Record<Exclude<MathCategory, 'mixed'>, string> = {
  addition: 'Addition',
  subtraction: 'Subtraction',
  multiplication: 'Multiplication',
  division: 'Division',
  squares_cubes: 'Squares & Cubes',
  percentages: 'Percentages',
};

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dayShortLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  return DAY_NAMES[dt.getUTCDay()] ?? dateKey.slice(-2);
}

/** Floating value pill label above the highlighted bar (matches reference UI). */
function ActiveBarPill(props: {
  x?: number;
  y?: number;
  width?: number;
  value?: number;
  index?: number;
  highlightIndex: number;
  isVibrant: boolean;
  isDark: boolean;
}) {
  const { x = 0, y = 0, width = 0, value = 0, index = -1, highlightIndex, isVibrant, isDark } = props;
  if (index !== highlightIndex) return null;
  const cx = x + width / 2;
  const label = `${value} solved`;
  const pillW = 54;
  const pillH = 20;
  const fill = isVibrant ? '#120B21' : isDark ? '#4D5DFC' : '#0F172A';
  const stroke = isVibrant ? '#A855F7' : isDark ? '#7A86FF' : '#0F172A';
  const textFill = '#FFFFFF';
  return (
    <g>
      <rect
        x={cx - pillW / 2}
        y={Math.max(2, y - 26)}
        width={pillW}
        height={pillH}
        rx={10}
        fill={fill}
        stroke={stroke}
        strokeWidth={1}
      />
      <text
        x={cx}
        y={Math.max(2, y - 26) + 13.5}
        textAnchor="middle"
        fill={textFill}
        fontSize={9.5}
        fontFamily="JetBrains Mono, monospace"
        fontWeight={700}
      >
        {label}
      </text>
    </g>
  );
}

export function ProfileScreen() {
  const profile = useStore((s) => s.profile);
  const updateProfileInfo = useStore((s) => s.updateProfileInfo);
  const updateSettings = useStore((s) => s.updateSettings);
  const resetAllProgress = useStore((s) => s.resetAllProgress);
  const openShareModal = useStore((s) => s.openShareModal);
  const setActiveTab = useStore((s) => s.setActiveTab);
  const pushToast = useStore((s) => s.pushToast);
  const { theme, isDark, isVibrant, isCobaltDark } = useTheme();

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftAvatar, setDraftAvatar] = useState(profile.avatar);
  const [range, setRange] = useState<'1d' | '1w' | '1m' | 'all'>('1m');
  const [confirmReset, setConfirmReset] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const tierProg = getTierProgress(profile.elo);
  const today = getIstDateKey();

  const opAnalytics = useMemo(() => {
    const entries = (Object.keys(OP_LABELS) as Exclude<MathCategory, 'mixed'>[]).map((cat) => {
      const st = profile.operationStats[cat];
      const acc = st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0;
      const avgMs = st.attempted > 0 ? Math.round(st.totalTimeMs / st.attempted) : 0;
      return {
        cat,
        label: OP_LABELS[cat],
        attempted: st.attempted,
        correct: st.correct,
        accuracy: acc,
        avgMs,
      };
    });

    const totalAttempted = entries.reduce((s, e) => s + e.attempted, 0);
    const totalCorrect = entries.reduce((s, e) => s + e.correct, 0);
    const totalTime = entries.reduce((s, e) => s + e.avgMs * e.attempted, 0);

    return {
      entries,
      overallAcc: totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0,
      overallAvgMs: totalAttempted > 0 ? Math.round(totalTime / totalAttempted) : 0,
      totalAttempted,
    };
  }, [profile.operationStats]);

  // 5-axis skill breakdown for the Radar chart (derived from real stats; soft visual floor when new)
  const skillData = useMemo(() => {
    const allDays = Object.values(profile.dailyResults);
    let logicSolved = 0;
    let memSolved = 0;
    let totalDailySolved = 0;
    allDays.forEach((day) => {
      (['maze', 'cross', 'sudoku', 'kenken', 'memory'] as const).forEach((pid) => {
        if (day?.[pid]?.solved) {
          totalDailySolved++;
          if (pid === 'memory') memSolved++;
          if (pid === 'sudoku' || pid === 'kenken' || pid === 'cross') logicSolved++;
        }
      });
    });

    const hasRealData =
      opAnalytics.totalAttempted > 0 ||
      totalDailySolved > 0 ||
      profile.duelsWon + profile.duelsLost > 0 ||
      profile.currentStreak > 0;

    if (!hasRealData) {
      return {
        isBaseline: true,
        points: [
          { skill: 'Speed', score: 34 },
          { skill: 'Accuracy', score: 38 },
          { skill: 'Logic', score: 30 },
          { skill: 'Memory', score: 26 },
          { skill: 'Focus', score: 32 },
        ],
      };
    }

    const speedScore =
      opAnalytics.overallAvgMs > 0
        ? Math.max(20, Math.min(100, Math.round(100 - (opAnalytics.overallAvgMs - 900) / 38)))
        : Math.min(100, 32 + profile.duelsWon * 8);
    const accScore =
      opAnalytics.totalAttempted > 0 ? Math.max(20, opAnalytics.overallAcc) : 45;
    const logicScore = Math.max(20, Math.min(100, 28 + logicSolved * 14));
    const memScore = Math.max(20, Math.min(100, 26 + memSolved * 20));
    const focusScore = Math.max(20, Math.min(100, 25 + profile.currentStreak * 10 + totalDailySolved * 4));

    return {
      isBaseline: false,
      points: [
        { skill: 'Speed', score: speedScore },
        { skill: 'Accuracy', score: accScore },
        { skill: 'Logic', score: logicScore },
        { skill: 'Memory', score: memScore },
        { skill: 'Focus', score: focusScore },
      ],
    };
  }, [opAnalytics, profile.currentStreak, profile.dailyResults, profile.duelsLost, profile.duelsWon]);

  // 7-day Daily Activity Bar Chart data
  const activeSet = useMemo(() => new Set(profile.activeDates), [profile.activeDates]);
  const weeklyBarData = useMemo(() => {
    const keys = getLastNDaysKeys(7, today);
    const rows = keys.map((dk, idx) => {
      const dayRes = profile.dailyResults[dk];
      const solvedCount = dayRes
        ? (['maze', 'cross', 'sudoku', 'kenken', 'memory'] as const).filter((p) => dayRes[p]?.solved).length
        : 0;
      const isToday = dk === today;
      const isActive = solvedCount > 0 || activeSet.has(dk);
      return {
        dateKey: dk,
        label: dayShortLabel(dk),
        solved: solvedCount,
        // Visual bar height ensures 0-solve days still show subtle reference track bars
        displayVal: solvedCount > 0 ? solvedCount : isActive ? 0.5 : 0.25,
        isToday,
        idx,
      };
    });

    let highlightIdx = rows.length - 1;
    let best = -1;
    rows.forEach((r) => {
      if (r.solved > best) {
        best = r.solved;
        highlightIdx = r.idx;
      }
    });
    if (best <= 0) highlightIdx = rows.length - 1;

    return { rows, highlightIdx, totalWeekSolved: rows.reduce((s, r) => s + r.solved, 0) };
  }, [activeSet, profile.dailyResults, today]);

  const heatmapDays = range === '1d' ? 1 : range === '1w' ? 7 : range === '1m' ? 30 : 30;
  const heatmapKeys = useMemo(() => getLastNDaysKeys(heatmapDays, today), [heatmapDays, today]);

  const eloChartData = useMemo(() => {
    const base =
      profile.eloHistory.length >= 2
        ? profile.eloHistory
        : [
            { ...profile.eloHistory[0], label: 'Start' },
            { ...profile.eloHistory[0], label: 'Now' },
          ];
    if (range === '1d') return base.slice(-4);
    if (range === '1w') return base.slice(-8);
    if (range === '1m') return base.slice(-16);
    return base;
  }, [profile.eloHistory, range]);

  const handleDownloadStats = () => {
    sfx.tap();
    const summary = {
      app: 'OopsMath',
      name: profile.name,
      elo: profile.elo,
      tier: tierProg.current.name,
      peakElo: profile.peakElo,
      streak: profile.currentStreak,
      bestStreak: profile.bestStreak,
      duelsWon: profile.duelsWon,
      duelsLost: profile.duelsLost,
      overallAccuracyPct: opAnalytics.overallAcc,
      avgReactionMs: opAnalytics.overallAvgMs,
      topics: opAnalytics.entries,
      skills: skillData.points,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oopsmath-stats-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Stats exported', 'emerald');
  };

  // Mode-specific chart palettes
  const chartStroke = isVibrant ? '#A855F7' : isCobaltDark ? '#4D5DFC' : '#0284C7';
  const chartGrid = isVibrant
    ? 'rgba(139, 92, 246, 0.16)'
    : isCobaltDark
      ? '#2E303A'
      : '#E2E8F0';
  const chartTick = isVibrant ? '#A19BAE' : isCobaltDark ? '#9BA0AE' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isVibrant ? '#0E091A' : isCobaltDark ? '#262730' : '#FFFFFF',
    border: `1px solid ${isVibrant ? 'rgba(168,85,247,0.45)' : isCobaltDark ? '#4D5DFC' : '#E2E8F0'}`,
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#F5F6FA' : '#0F172A',
  };
  const tooltipItemStyle = {
    color: isDark ? '#F5F6FA' : '#0F172A',
    fontWeight: 600,
  };
  const tooltipLabelStyle = {
    color: isVibrant ? '#C4B5FD' : isCobaltDark ? '#8E98FF' : '#475569',
    fontWeight: 700,
    marginBottom: '2px',
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-32 space-y-4">
      {/* Identity Card */}
      <section className="glass-panel vibrant-card-featured rounded-[24px] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-14 h-14 rounded-2xl border num-mono text-xl font-extrabold flex items-center justify-center shrink-0 ${
                isVibrant
                  ? 'bg-gradient-to-br from-violet-600/30 via-purple-600/20 to-indigo-600/30 border-violet-500/40 text-violet-100 shadow-[0_0_20px_rgba(124,58,237,0.28)]'
                  : 'bg-gradient-to-br from-sky-100 to-teal-100 border-sky-200/80 dark:from-[#1C2532] dark:to-[#161D26] dark:border-[#2B3647] text-sky-800 dark:text-white'
              }`}
            >
              {profile.avatar}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold text-fg truncate">{profile.name}</h1>
                <span className="num-mono text-xs text-subtle">{profile.tag}</span>
              </div>
              <div className="mt-1">
                <span
                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                    isVibrant
                      ? 'bg-violet-500/15 border-violet-500/35 text-violet-200'
                      : `${tierProg.current.bgClass} ${tierProg.current.borderClass} ${tierProg.current.badgeText}`
                  }`}
                >
                  {tierProg.current.name} • {profile.elo} Elo
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.tap();
              setDraftName(profile.name);
              setDraftAvatar(profile.avatar);
              setEditing((e) => !e);
            }}
            className="w-9 h-9 rounded-full bg-surface-soft hover:bg-line flex items-center justify-center text-muted hover:text-fg shrink-0 transition"
            aria-label="Edit profile"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>

        {editing && (
          <div className="rounded-2xl bg-surface-alt border border-line p-3.5 space-y-3">
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              maxLength={18}
              className="w-full h-10 rounded-xl bg-surface border border-line px-3 text-sm text-fg focus:outline-none focus:border-line-strong"
              placeholder="Display name"
            />
            <div className="flex flex-wrap gap-1.5">
              {AVATAR_OPTIONS.map((av) => (
                <button
                  key={av}
                  type="button"
                  onClick={() => setDraftAvatar(av)}
                  className={`w-9 h-9 rounded-xl num-mono text-xs font-bold border transition ${
                    draftAvatar === av
                      ? 'btn-ink border-transparent'
                      : 'bg-surface border-line text-fg'
                  }`}
                >
                  {av}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="h-9 px-3 rounded-full text-xs font-semibold text-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  updateProfileInfo(draftName, draftAvatar);
                  setEditing(false);
                }}
                className="btn-ink h-9 px-4 rounded-full text-xs flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                Save
              </button>
            </div>
          </div>
        )}

        {/* Adaptive crisp tier slider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted font-medium">
              {tierProg.next
                ? `Next tier: ${tierProg.next.name} (${tierProg.next.minElo})`
                : 'Grandmaster Tier'}
            </span>
            <span className="num-mono text-fg font-bold">{Math.round(tierProg.pct)}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-soft overflow-hidden">
            <div
              className="h-full rounded-full theme-progress-fill"
              style={{ width: `${Math.max(2, tierProg.pct)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Segmented Range Filter (1D / 1W / 1M / All — solid cobalt when active in Dark mode!) */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-muted px-1">
          Analytics
        </span>
        <div className="inline-flex rounded-full bg-surface border border-line p-1">
          {(['1d', '1w', '1m', 'all'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                sfx.tap();
                setRange(r);
              }}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${
                range === r
                  ? isVibrant
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-[0_0_12px_rgba(124,58,237,0.45)]'
                    : isCobaltDark
                      ? 'bg-[#4D5DFC] text-white shadow-[0_2px_10px_rgba(77,93,252,0.45)]'
                      : 'bg-slate-900 text-white'
                  : 'text-muted hover:text-fg'
              }`}
            >
              {r === 'all' ? 'All' : r.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Bento Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="glass-panel vibrant-bento-tile rounded-[20px] p-4">
          <div className="text-[10px] uppercase tracking-wider text-muted font-bold">Accuracy</div>
          <div className="num-mono text-2xl font-extrabold text-fg mt-1.5">
            {opAnalytics.overallAcc}%
          </div>
        </div>
        <div className="glass-panel vibrant-bento-tile rounded-[20px] p-4">
          <div className="text-[10px] uppercase tracking-wider text-muted font-bold">Avg Speed</div>
          <div className="num-mono text-2xl font-extrabold text-fg mt-1.5">
            {opAnalytics.overallAvgMs > 0 ? `${opAnalytics.overallAvgMs}ms` : '—'}
          </div>
        </div>
        <div className="glass-panel vibrant-bento-tile rounded-[20px] p-4">
          <div className="text-[10px] uppercase tracking-wider text-muted font-bold">Duels W/L</div>
          <div className="num-mono text-2xl font-extrabold text-fg mt-1.5">
            {profile.duelsWon}
            <span className="text-muted text-base font-semibold">/{profile.duelsLost}</span>
          </div>
        </div>
        <div className="glass-panel vibrant-bento-tile rounded-[20px] p-4">
          <div className="text-[10px] uppercase tracking-wider text-muted font-bold">Best Streak</div>
          <div className="num-mono text-2xl font-extrabold text-fg mt-1.5">
            {profile.bestStreak}d
          </div>
        </div>
      </div>

      {/* Skill Breakdown Radar + Daily Activity Bar Chart (Reference-inspired pair!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Radar / Spider Chart */}
        <section className="glass-panel rounded-[24px] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-fg">Skill Profile</h2>
              <p className="text-[11px] text-muted">
                {skillData.isBaseline ? 'Baseline preview' : 'Live breakdown'}
              </p>
            </div>
            <span
              className={`num-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                isVibrant
                  ? 'bg-violet-500/15 border-violet-500/35 text-violet-200'
                  : 'bg-surface-soft border-line text-muted'
              }`}
            >
              5 Axes
            </span>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={skillData.points} outerRadius="72%">
                <defs>
                  <linearGradient id={`radar-fill-${theme}`} x1="0" y1="0" x2="1" y2="1">
                    <stop
                      offset="0%"
                      stopColor={isVibrant ? '#A855F7' : isCobaltDark ? '#4D5DFC' : '#0EA5E9'}
                      stopOpacity={isVibrant ? 0.42 : isCobaltDark ? 0.36 : 0.28}
                    />
                    <stop
                      offset="100%"
                      stopColor={isVibrant ? '#6366F1' : isCobaltDark ? '#7A86FF' : '#14B8A6'}
                      stopOpacity={isVibrant ? 0.14 : 0.08}
                    />
                  </linearGradient>
                  {isVibrant && (
                    <filter id="radar-violet-glow" x="-30%" y="-30%" width="160%" height="160%">
                      <feGaussianBlur stdDeviation="3" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  )}
                </defs>
                <PolarGrid
                  stroke={isVibrant ? 'rgba(139, 92, 246, 0.26)' : chartGrid}
                  gridType="circle"
                />
                <PolarAngleAxis
                  dataKey="skill"
                  tick={{ fill: chartTick, fontSize: 10.5, fontWeight: 600 }}
                />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar
                  dataKey="score"
                  stroke={isVibrant ? '#C084FC' : chartStroke}
                  strokeWidth={2}
                  fill={`url(#radar-fill-${theme})`}
                  filter={isVibrant ? 'url(#radar-violet-glow)' : undefined}
                  dot={{ r: 2.5, fill: isVibrant ? '#FFFFFF' : chartStroke, strokeWidth: 0 }}
                />
                <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipItemStyle} labelStyle={tooltipLabelStyle} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Daily Activity Bar Chart with glowing active bar & floating pill */}
        <section className="glass-panel rounded-[24px] p-5 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-fg">Your Activity</h2>
              <p className="text-[11px] text-muted">Last 7 days solved</p>
            </div>
            <span className="num-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-surface-soft border border-line text-fg">
              {weeklyBarData.totalWeekSolved} total
            </span>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={weeklyBarData.rows}
                margin={{ top: 32, right: 6, left: 6, bottom: 0 }}
                barCategoryGap="26%"
              >
                <defs>
                  <linearGradient id="bar-active-violet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#C4B5FD" />
                    <stop offset="30%" stopColor="#A855F7" />
                    <stop offset="100%" stopColor="#6366F1" />
                  </linearGradient>
                  <linearGradient id="bar-active-light" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#0284C7" />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="label"
                  tick={{ fill: chartTick, fontSize: 10.5 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis hide domain={[0, 5]} />
                <Tooltip
                  cursor={{ fill: isVibrant ? 'rgba(139,92,246,0.08)' : 'rgba(148,163,184,0.08)' }}
                  contentStyle={tooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                  formatter={(_v, _n, item) => [`${item.payload.solved}/5 solved`, item.payload.label]}
                />
                <Bar dataKey="displayVal" radius={[8, 8, 4, 4]} maxBarSize={24}>
                  {weeklyBarData.rows.map((entry) => {
                    const isHot = entry.idx === weeklyBarData.highlightIdx;
                    const fill = isHot
                      ? isVibrant
                        ? 'url(#bar-active-violet)'
                        : isCobaltDark
                          ? '#4D5DFC'
                          : 'url(#bar-active-light)'
                      : isVibrant
                        ? '#1C142E'
                        : isCobaltDark
                          ? '#2A2C36'
                          : '#CBD5E1';
                    return <Cell key={entry.dateKey} fill={fill} />;
                  })}
                  <LabelList
                    dataKey="solved"
                    content={(p) => (
                      <ActiveBarPill
                        x={Number(p.x)}
                        y={Number(p.y)}
                        width={Number(p.width)}
                        value={Number(p.value)}
                        index={p.index}
                        highlightIndex={weeklyBarData.highlightIdx}
                        isVibrant={isVibrant}
                        isDark={isDark}
                      />
                    )}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Smooth Area / Elevation Line Chart — Elo History */}
      <section className="glass-panel rounded-[24px] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-fg">Elo History</h2>
            <p className="text-[11px] text-muted">Rating curve across duels</p>
          </div>
          <span
            className={`num-mono text-xs font-bold px-2.5 py-1 rounded-full border ${
              isVibrant
                ? 'bg-violet-500/15 text-violet-200 border-violet-500/35'
                : 'bg-surface-soft text-fg border-line'
            }`}
          >
            Peak {profile.peakElo}
          </span>
        </div>

        {profile.eloHistory.length < 2 ? (
          <div className="h-36 rounded-2xl bg-surface-alt border border-dashed border-line-strong flex flex-col items-center justify-center text-center p-4 gap-2">
            <Trophy className={`w-5 h-5 ${isVibrant ? 'text-violet-400' : 'text-muted'}`} />
            <div className="text-xs font-bold text-fg">Play a 1v1 duel to chart Elo</div>
            <button
              type="button"
              onClick={() => setActiveTab('arena')}
              className="btn-ink h-8 px-4 rounded-full text-[11px]"
            >
              Go to Arena
            </button>
          </div>
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={eloChartData} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id={`eloFill-${theme}`} x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={isVibrant ? '#A855F7' : chartStroke}
                      stopOpacity={isVibrant ? 0.42 : isDark ? 0.24 : 0.25}
                    />
                    <stop
                      offset="65%"
                      stopColor={isVibrant ? '#6366F1' : chartStroke}
                      stopOpacity={isVibrant ? 0.14 : 0.05}
                    />
                    <stop offset="95%" stopColor={chartStroke} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="2 4" vertical={false} stroke={chartGrid} />
                <XAxis dataKey="label" tick={{ fill: chartTick, fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis domain={['auto', 'auto']} tick={{ fill: chartTick, fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipItemStyle} labelStyle={tooltipLabelStyle} />
                <Area
                  type="monotone"
                  dataKey="elo"
                  stroke={isVibrant ? '#C084FC' : chartStroke}
                  strokeWidth={2}
                  fill={`url(#eloFill-${theme})`}
                  dot={{ r: 3, fill: isVibrant ? '#FFFFFF' : chartStroke, strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: isVibrant ? '#A855F7' : chartStroke }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleDownloadStats}
            className="btn-secondary h-10 rounded-full text-xs flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Download Stats
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              openShareModal(buildAppInviteShare(profile.currentStreak, profile.elo));
            }}
            className="btn-ink h-10 rounded-full text-xs flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share Stats
          </button>
        </div>
      </section>

      {/* Thin Horizontal Progress Sliders — Accuracy by Topic */}
      <section className="glass-panel rounded-[24px] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-fg">Accuracy by Topic</h2>
          {opAnalytics.totalAttempted === 0 && (
            <span className="text-[11px] text-muted flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5" /> No drills yet
            </span>
          )}
        </div>

        <div className="space-y-3.5">
          {opAnalytics.entries.map((item) => (
            <div key={item.cat} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-fg">{item.label}</span>
                <span className="num-mono font-bold text-muted">
                  {item.attempted > 0 ? `${item.accuracy}%` : '—'}
                </span>
              </div>
              <div className="h-[3px] w-full rounded-full bg-surface-soft overflow-hidden">
                <div
                  className="h-full rounded-full theme-progress-fill"
                  style={{ width: `${item.attempted > 0 ? item.accuracy : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Glossy Streak Pass Card (Cobalt Dark signature card!) */}
      {isCobaltDark && (
        <section className="theme-cobalt-pass rounded-[24px] p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-[10px] uppercase tracking-[0.16em] font-bold text-white/75">
              OopsMath Streak Pass
            </div>
            <div className="num-mono text-2xl font-extrabold text-white mt-1">
              {profile.currentStreak} day{profile.currentStreak === 1 ? '' : 's'}
            </div>
            <div className="text-xs text-white/80 mt-0.5">
              Peak {profile.peakElo} Elo • {profile.duelsWon} duel wins
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/18 border border-white/25 flex items-center justify-center shrink-0">
            <Flame className="w-6 h-6 text-white fill-white/30" />
          </div>
        </section>
      )}

      {/* Activity Heatmap */}
      <section className="glass-panel rounded-[24px] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-fg flex items-center gap-1.5">
            <Flame className={`w-4 h-4 ${isVibrant ? 'text-violet-400' : isCobaltDark ? 'text-[#6D7BFF]' : 'text-amber-500'}`} />
            Activity ({range === 'all' ? 'All' : range.toUpperCase()})
          </h2>
          <span className="num-mono text-[11px] text-muted">
            {heatmapKeys.filter((k) => activeSet.has(k)).length}/{heatmapDays} active
          </span>
        </div>

        <div
          className={`grid gap-1.5 ${
            heatmapDays === 1 ? 'grid-cols-1 max-w-[72px]' : heatmapDays === 7 ? 'grid-cols-7' : 'grid-cols-10'
          }`}
        >
          {heatmapKeys.map((dk) => {
            const active = activeSet.has(dk);
            const isToday = dk === today;
            return (
              <div
                key={dk}
                title={`${dk}${active ? ' • Active' : ''}`}
                className={`aspect-square rounded-lg border ${
                  active
                    ? isVibrant
                      ? 'bg-gradient-to-br from-violet-500 to-indigo-500 border-violet-300/60 shadow-[0_0_10px_rgba(168,85,247,0.45)]'
                      : 'bg-emerald-500 border-emerald-600 dark:bg-white dark:border-white'
                    : 'bg-surface-soft border-line'
                } ${
                  isToday
                    ? isVibrant
                      ? 'ring-2 ring-violet-400 ring-offset-1 ring-offset-surface'
                      : 'ring-2 ring-sky-400 dark:ring-slate-400 ring-offset-1 ring-offset-surface'
                    : ''
                }`}
              />
            );
          })}
        </div>
      </section>

      {/* Badges */}
      <section className="glass-panel rounded-[24px] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-fg flex items-center gap-1.5">
            <Award className={`w-4 h-4 ${isVibrant ? 'text-violet-400' : 'text-amber-500 dark:text-slate-300'}`} />
            Badges
          </h2>
          <span className="num-mono text-xs font-semibold text-muted">
            {profile.unlockedBadges.length}/{BADGES.length}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {BADGES.map((b) => {
            const unlocked = profile.unlockedBadges.includes(b.id);
            const Icon = BADGE_ICONS[b.icon] ?? Trophy;
            return (
              <div
                key={b.id}
                title={b.description}
                className={`rounded-2xl p-3 border text-center transition ${
                  unlocked
                    ? isVibrant
                      ? 'bg-violet-500/15 border-violet-400/45 text-violet-100 shadow-[0_0_18px_rgba(124,58,237,0.22)]'
                      : 'bg-sky-50 border-sky-200 text-sky-700 dark:bg-[#1E2734] dark:border-[#38465A] dark:text-white'
                    : 'bg-surface-alt border-line text-subtle opacity-60'
                }`}
              >
                <Icon className="w-5 h-5 mx-auto mb-1" />
                <div className="text-[11px] font-bold leading-tight truncate">{b.name}</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Share App */}
      <section className="glass-panel rounded-[24px] p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-fg">Invite Friends</h2>
            <p className="text-[11px] text-muted">
              Installable on Android & iPhone • Works offline
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sfx.tap();
              const invite = buildAppInviteShare(profile.currentStreak, profile.elo);
              openWhatsAppShare(invite.whatsappText);
            }}
            className="btn-emerald h-10 px-4 rounded-full text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </button>
        </div>
      </section>

      {/* Settings */}
      <section className="glass-panel rounded-[24px] p-5 space-y-2.5">
        <h2 className="text-sm font-extrabold text-fg flex items-center gap-1.5 mb-1">
          <Settings className="w-4 h-4 text-muted" />
          Settings
        </h2>

        <button
          type="button"
          onClick={() => updateSettings({ soundEnabled: !profile.settings.soundEnabled })}
          className="w-full h-11 rounded-2xl bg-surface-alt border border-line px-4 flex items-center justify-between text-xs font-semibold text-fg"
        >
          <span className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-muted" />
            Sound Effects
          </span>
          <span className={profile.settings.soundEnabled ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-subtle'}>
            {profile.settings.soundEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ hapticsEnabled: !profile.settings.hapticsEnabled })}
          className="w-full h-11 rounded-2xl bg-surface-alt border border-line px-4 flex items-center justify-between text-xs font-semibold text-fg"
        >
          <span className="flex items-center gap-2">
            <Vibrate className="w-4 h-4 text-muted" />
            Haptic Feedback
          </span>
          <span className={profile.settings.hapticsEnabled ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-subtle'}>
            {profile.settings.hapticsEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full text-left text-[11px] font-semibold text-muted hover:text-fg px-1 pt-1"
        >
          {showAdvanced ? 'Hide advanced settings' : 'Advanced server settings'}
        </button>

        {showAdvanced && (
          <div className="pt-1">
            <input
              type="url"
              value={profile.settings.serverUrl}
              onChange={(e) => updateSettings({ serverUrl: e.target.value })}
              placeholder="Optional live duel server URL"
              className="w-full h-10 rounded-full bg-surface-alt border border-line px-4 num-mono text-xs text-fg placeholder:text-subtle focus:outline-none focus:border-line-strong"
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            if (!confirmReset) {
              setConfirmReset(true);
              setTimeout(() => setConfirmReset(false), 3500);
              return;
            }
            resetAllProgress();
            setConfirmReset(false);
          }}
          className={`w-full h-10 rounded-full border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            confirmReset
              ? 'bg-red-50 border-red-300 text-red-600 dark:bg-[#231416] dark:border-[#4B2327] dark:text-red-300'
              : 'bg-surface-alt border-line text-muted hover:text-red-600 dark:hover:text-red-300'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5" />
          {confirmReset ? 'Tap again to reset local data' : 'Reset Local Data'}
        </button>
      </section>
    </div>
  );
}
