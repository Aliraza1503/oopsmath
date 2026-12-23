import type { PuzzleId } from '../../types';
import { useTheme } from '../../lib/theme';

/**
 * Glowing electric violet-indigo wireframe topographic mesh backdrop
 * rendered inside the Featured Hero card in Vibrant Mode.
 */
export function VibrantWireframeMesh() {
  const ridges = Array.from({ length: 18 }, (_, i) => i);

  return (
    <svg
      viewBox="0 0 480 220"
      preserveAspectRatio="xMidYMax slice"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-90"
      aria-hidden
    >
      <defs>
        <linearGradient id="vwf-ridge" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6366F1" stopOpacity="0.15" />
          <stop offset="35%" stopColor="#8B5CF6" stopOpacity="0.7" />
          <stop offset="62%" stopColor="#C4B5FD" stopOpacity="0.92" />
          <stop offset="82%" stopColor="#7C3AED" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.12" />
        </linearGradient>
        <linearGradient id="vwf-fade-bottom" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#07040C" stopOpacity="0.05" />
          <stop offset="62%" stopColor="#07040C" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#07040C" stopOpacity="0.96" />
        </linearGradient>
        <radialGradient id="vwf-aura" cx="68%" cy="32%" r="52%">
          <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#6366F1" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
        <filter id="vwf-glow" x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="480" height="220" fill="url(#vwf-aura)" />

      {/* Layered topographic ridge lines */}
      <g fill="none">
        {ridges.map((row) => {
          const t = row / (ridges.length - 1);
          const baseY = 58 + row * 9.5;
          const ampMain = 54 * (1 - t * 0.45);
          const ampSide = 26 * (1 - t * 0.35);
          const pts: string[] = [];
          for (let x = -10; x <= 490; x += 14) {
            const nx = x / 480;
            const peak1 = Math.exp(-Math.pow((nx - 0.7) / 0.16, 2)) * ampMain;
            const peak2 = Math.exp(-Math.pow((nx - 0.36) / 0.18, 2)) * ampSide;
            const ripple = Math.sin(nx * 13 + row * 0.52) * 3.8;
            const y = baseY - peak1 - peak2 + ripple;
            pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
          }
          const isCrest = row === 0 || row === 1;
          return (
            <polyline
              key={row}
              points={pts.join(' ')}
              stroke={isCrest ? '#DDD6FE' : 'url(#vwf-ridge)'}
              strokeWidth={isCrest ? 1.25 : 0.75}
              strokeOpacity={isCrest ? 0.85 : 0.52 - t * 0.28}
              filter={row === 0 ? 'url(#vwf-glow)' : undefined}
            />
          );
        })}
      </g>

      {/* Bottom fade keeps hero typography razor sharp */}
      <rect width="480" height="220" fill="url(#vwf-fade-bottom)" />
    </svg>
  );
}

/**
 * Tri-theme puzzle emblem artwork:
 * - Light mode: soft pastel editorial icon tiles
 * - Dark mode: sleek matte charcoal/silver bento badges
 * - Vibrant mode: pitch-black onyx tiles with electric violet/indigo accents
 */
export function PuzzleArtwork({ id, size = 56 }: { id: PuzzleId; size?: number }) {
  const { theme } = useTheme();

  if (theme === 'vibrant') {
    const bg = '#120C1F';
    const border = 'rgba(139, 92, 246, 0.36)';
    const tileDim = '#1C1430';
    const violet = '#A855F7';
    const indigo = '#818CF8';
    const white = '#F5F3FF';
    switch (id) {
      case 'maze':
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
            <rect width="64" height="64" rx="16" fill={bg} stroke={border} strokeWidth="1.5" />
            <rect x="12" y="12" width="11" height="11" rx="3" fill="#2E1B54" />
            <rect x="26.5" y="12" width="11" height="11" rx="3" fill={tileDim} />
            <rect x="41" y="12" width="11" height="11" rx="3" fill="#2E1B54" />
            <rect x="12" y="26.5" width="11" height="11" rx="3" fill={tileDim} />
            <rect x="26.5" y="26.5" width="11" height="11" rx="3" fill={tileDim} />
            <rect x="41" y="26.5" width="11" height="11" rx="3" fill="#2E1B54" />
            <rect x="12" y="41" width="11" height="11" rx="3" fill={tileDim} />
            <rect x="26.5" y="41" width="11" height="11" rx="3" fill={tileDim} />
            <rect x="41" y="41" width="11" height="11" rx="3" fill="#7C3AED" />
            <path d="M17.5 17.5 H46.5 V46.5" stroke="#DDD6FE" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="17.5" cy="17.5" r="2.8" fill={violet} />
            <circle cx="46.5" cy="46.5" r="2.3" fill={white} />
          </svg>
        );
      case 'cross':
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
            <rect width="64" height="64" rx="16" fill={bg} stroke={border} strokeWidth="1.5" />
            <rect x="11" y="11" width="16" height="16" rx="4" fill="#1D1433" stroke="rgba(139,92,246,0.22)" />
            <rect x="37" y="11" width="16" height="16" rx="4" fill="#1D1433" stroke="rgba(139,92,246,0.22)" />
            <rect x="11" y="37" width="16" height="16" rx="4" fill="#1D1433" stroke="rgba(139,92,246,0.22)" />
            <rect x="37" y="37" width="16" height="16" rx="4" fill="#7C3AED" />
            <path d="M29.5 19 H34.5 M32 16.5 V21.5" stroke={indigo} strokeWidth="2" strokeLinecap="round" />
            <path d="M16.5 32 H21.5" stroke={indigo} strokeWidth="2" strokeLinecap="round" />
            <path d="M43 29.5 L47 33.5 M47 29.5 L43 33.5" stroke={violet} strokeWidth="2" strokeLinecap="round" />
            <path d="M29.5 43.5 H34.5 M29.5 47 H34.5" stroke="#C4B5FD" strokeWidth="2" strokeLinecap="round" />
            <text x="19" y="23" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="10.5" fontWeight="700">4</text>
            <text x="45" y="23" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="10.5" fontWeight="700">5</text>
            <text x="19" y="49" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="10.5" fontWeight="700">2</text>
            <text x="45" y="49" textAnchor="middle" fill="#FFFFFF" fontFamily="monospace" fontSize="10.5" fontWeight="800">9</text>
          </svg>
        );
      case 'sudoku':
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
            <rect width="64" height="64" rx="16" fill={bg} stroke={border} strokeWidth="1.5" />
            <rect x="12" y="12" width="40" height="40" rx="8" fill="#09060F" stroke="rgba(139,92,246,0.55)" strokeWidth="1.8" />
            <line x1="32" y1="12" x2="32" y2="52" stroke="#8B5CF6" strokeWidth="1.6" />
            <line x1="12" y1="32" x2="52" y2="32" stroke="#8B5CF6" strokeWidth="1.6" />
            <line x1="22" y1="12" x2="22" y2="52" stroke="rgba(139,92,246,0.22)" strokeWidth="1" />
            <line x1="42" y1="12" x2="42" y2="52" stroke="rgba(139,92,246,0.22)" strokeWidth="1" />
            <line x1="12" y1="22" x2="52" y2="22" stroke="rgba(139,92,246,0.22)" strokeWidth="1" />
            <line x1="12" y1="42" x2="52" y2="42" stroke="rgba(139,92,246,0.22)" strokeWidth="1" />
            <text x="17" y="20" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="9" fontWeight="700">1</text>
            <text x="37" y="20" textAnchor="middle" fill={indigo} fontFamily="monospace" fontSize="9" fontWeight="700">4</text>
            <text x="27" y="30" textAnchor="middle" fill="#C4B5FD" fontFamily="monospace" fontSize="9" fontWeight="700">2</text>
            <text x="47" y="40" textAnchor="middle" fill={violet} fontFamily="monospace" fontSize="9" fontWeight="700">3</text>
            <text x="17" y="50" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="9" fontWeight="700">4</text>
          </svg>
        );
      case 'kenken':
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
            <rect width="64" height="64" rx="16" fill={bg} stroke={border} strokeWidth="1.5" />
            <rect x="12" y="12" width="19" height="19" rx="5" fill="#0B0713" stroke="#8B5CF6" strokeWidth="1.8" />
            <rect x="33" y="12" width="19" height="40" rx="5" fill="#120B21" stroke="#A855F7" strokeWidth="1.8" />
            <rect x="12" y="33" width="19" height="19" rx="5" fill="#0B0713" stroke="#6366F1" strokeWidth="1.8" />
            <text x="15" y="21" fill="#C4B5FD" fontFamily="monospace" fontSize="7" fontWeight="700">6×</text>
            <text x="36" y="21" fill={violet} fontFamily="monospace" fontSize="7" fontWeight="700">9+</text>
            <text x="15" y="42" fill={indigo} fontFamily="monospace" fontSize="7" fontWeight="700">2÷</text>
            <text x="23" y="28.5" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="10" fontWeight="700">3</text>
            <text x="42.5" y="38.5" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="10" fontWeight="700">4</text>
            <text x="22.5" y="49.5" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="10" fontWeight="700">2</text>
          </svg>
        );
      case 'memory':
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
            <rect width="64" height="64" rx="16" fill={bg} stroke={border} strokeWidth="1.5" />
            <rect x="12" y="12" width="11" height="11" rx="3" fill={tileDim} />
            <rect x="26.5" y="12" width="11" height="11" rx="3" fill="#A855F7" />
            <rect x="41" y="12" width="11" height="11" rx="3" fill={tileDim} />
            <rect x="12" y="26.5" width="11" height="11" rx="3" fill="#2E1B54" />
            <rect x="26.5" y="26.5" width="11" height="11" rx="3" fill={tileDim} />
            <rect x="41" y="26.5" width="11" height="11" rx="3" fill="#6366F1" />
            <rect x="12" y="41" width="11" height="11" rx="3" fill={tileDim} />
            <rect x="26.5" y="41" width="11" height="11" rx="3" fill={tileDim} />
            <rect x="41" y="41" width="11" height="11" rx="3" fill="#2E1B54" />
            <text x="32" y="20.5" textAnchor="middle" fill="#FFFFFF" fontFamily="monospace" fontSize="9" fontWeight="800">1</text>
            <text x="17.5" y="35" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="9" fontWeight="700">2</text>
            <text x="46.5" y="35" textAnchor="middle" fill="#FFFFFF" fontFamily="monospace" fontSize="9" fontWeight="800">3</text>
            <text x="46.5" y="49.5" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="9" fontWeight="700">4</text>
          </svg>
        );
    }
  }

  if (theme === 'dark') {
    // Cobalt Dark: circular fintech monogram/icon badge (#2A2C36) with royal cobalt accent
    const bg = '#2A2C36';
    const border = '#383B4A';
    const cobalt = '#4D5DFC';
    const cobaltLight = '#7A86FF';
    const cellDim = '#1F2026';
    const white = '#F5F6FA';
    const rx = 32; // circular monogram container
    switch (id) {
      case 'maze':
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
            <rect width="64" height="64" rx={rx} fill={bg} stroke={border} strokeWidth="1.5" />
            <rect x="17" y="17" width="8.5" height="8.5" rx="2.5" fill="#3B3E4E" />
            <rect x="27.7" y="17" width="8.5" height="8.5" rx="2.5" fill={cellDim} />
            <rect x="38.5" y="17" width="8.5" height="8.5" rx="2.5" fill="#3B3E4E" />
            <rect x="17" y="27.7" width="8.5" height="8.5" rx="2.5" fill={cellDim} />
            <rect x="27.7" y="27.7" width="8.5" height="8.5" rx="2.5" fill={cellDim} />
            <rect x="38.5" y="27.7" width="8.5" height="8.5" rx="2.5" fill="#3B3E4E" />
            <rect x="17" y="38.5" width="8.5" height="8.5" rx="2.5" fill={cellDim} />
            <rect x="27.7" y="38.5" width="8.5" height="8.5" rx="2.5" fill={cellDim} />
            <rect x="38.5" y="38.5" width="8.5" height="8.5" rx="2.5" fill={cobalt} />
            <path d="M21.2 21.2 H42.7 V42.7" stroke={white} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="21.2" cy="21.2" r="2.6" fill={cobaltLight} />
          </svg>
        );
      case 'cross':
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
            <rect width="64" height="64" rx={rx} fill={bg} stroke={border} strokeWidth="1.5" />
            <rect x="16" y="16" width="12.5" height="12.5" rx="3.5" fill={cellDim} />
            <rect x="35.5" y="16" width="12.5" height="12.5" rx="3.5" fill={cellDim} />
            <rect x="16" y="35.5" width="12.5" height="12.5" rx="3.5" fill={cellDim} />
            <rect x="35.5" y="35.5" width="12.5" height="12.5" rx="3.5" fill={cobalt} />
            <path d="M30 22 H34 M32 20 V24" stroke={cobaltLight} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M20 32 H24" stroke={cobaltLight} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M40 30 L43.5 33.5 M43.5 30 L40 33.5" stroke="#9BA0AE" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M30 40.5 H34 M30 43 H34" stroke="#9BA0AE" strokeWidth="1.8" strokeLinecap="round" />
            <text x="22.2" y="25.5" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="9" fontWeight="700">4</text>
            <text x="41.8" y="25.5" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="9" fontWeight="700">5</text>
            <text x="22.2" y="45" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="9" fontWeight="700">2</text>
            <text x="41.8" y="45" textAnchor="middle" fill="#FFFFFF" fontFamily="monospace" fontSize="9" fontWeight="800">9</text>
          </svg>
        );
      case 'sudoku':
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
            <rect width="64" height="64" rx={rx} fill={bg} stroke={border} strokeWidth="1.5" />
            <rect x="17" y="17" width="30" height="30" rx="6" fill={cellDim} stroke={cobalt} strokeWidth="1.8" />
            <line x1="32" y1="17" x2="32" y2="47" stroke={cobaltLight} strokeWidth="1.5" />
            <line x1="17" y1="32" x2="47" y2="32" stroke={cobaltLight} strokeWidth="1.5" />
            <text x="24.5" y="27" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="8.5" fontWeight="700">1</text>
            <text x="39.5" y="27" textAnchor="middle" fill={cobaltLight} fontFamily="monospace" fontSize="8.5" fontWeight="700">4</text>
            <text x="24.5" y="42" textAnchor="middle" fill="#9BA0AE" fontFamily="monospace" fontSize="8.5" fontWeight="700">3</text>
            <text x="39.5" y="42" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="8.5" fontWeight="700">2</text>
          </svg>
        );
      case 'kenken':
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
            <rect width="64" height="64" rx={rx} fill={bg} stroke={border} strokeWidth="1.5" />
            <rect x="16" y="16" width="15" height="15" rx="4" fill={cellDim} stroke="#6B7080" strokeWidth="1.6" />
            <rect x="33" y="16" width="15" height="32" rx="4" fill={cellDim} stroke={cobalt} strokeWidth="1.8" />
            <rect x="16" y="33" width="15" height="15" rx="4" fill={cellDim} stroke="#6B7080" strokeWidth="1.6" />
            <text x="18.5" y="23" fill="#9BA0AE" fontFamily="monospace" fontSize="6" fontWeight="700">6×</text>
            <text x="35.5" y="23" fill={cobaltLight} fontFamily="monospace" fontSize="6" fontWeight="700">9+</text>
            <text x="18.5" y="40" fill="#9BA0AE" fontFamily="monospace" fontSize="6" fontWeight="700">2÷</text>
            <text x="40.5" y="37" textAnchor="middle" fill={white} fontFamily="monospace" fontSize="9.5" fontWeight="700">4</text>
          </svg>
        );
      case 'memory':
        return (
          <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
            <rect width="64" height="64" rx={rx} fill={bg} stroke={border} strokeWidth="1.5" />
            <rect x="17" y="17" width="8.5" height="8.5" rx="2.5" fill={cellDim} />
            <rect x="27.7" y="17" width="8.5" height="8.5" rx="2.5" fill={cobalt} />
            <rect x="38.5" y="17" width="8.5" height="8.5" rx="2.5" fill={cellDim} />
            <rect x="17" y="27.7" width="8.5" height="8.5" rx="2.5" fill={cobaltLight} />
            <rect x="27.7" y="27.7" width="8.5" height="8.5" rx="2.5" fill={cellDim} />
            <rect x="38.5" y="27.7" width="8.5" height="8.5" rx="2.5" fill={cobalt} />
            <rect x="17" y="38.5" width="8.5" height="8.5" rx="2.5" fill={cellDim} />
            <rect x="27.7" y="38.5" width="8.5" height="8.5" rx="2.5" fill={cellDim} />
            <rect x="38.5" y="38.5" width="8.5" height="8.5" rx="2.5" fill="#3B3E4E" />
          </svg>
        );
    }
  }

  // Light Mode: crisp soft pastel editorial icon tiles
  switch (id) {
    case 'maze':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
          <rect width="64" height="64" rx="18" fill="#E0F2FE" />
          <rect x="11" y="11" width="12" height="12" rx="3.5" fill="#0284C7" />
          <rect x="26" y="11" width="12" height="12" rx="3.5" fill="#FFFFFF" />
          <rect x="41" y="11" width="12" height="12" rx="3.5" fill="#38BDF8" />
          <rect x="11" y="26" width="12" height="12" rx="3.5" fill="#FFFFFF" />
          <rect x="26" y="26" width="12" height="12" rx="3.5" fill="#FFFFFF" />
          <rect x="41" y="26" width="12" height="12" rx="3.5" fill="#FDE68A" />
          <rect x="11" y="41" width="12" height="12" rx="3.5" fill="#FFFFFF" />
          <rect x="26" y="41" width="12" height="12" rx="3.5" fill="#FFFFFF" />
          <rect x="41" y="41" width="12" height="12" rx="3.5" fill="#10B981" />
          <path d="M17 17 H47 V47" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="17" cy="17" r="2.8" fill="#FFFFFF" />
          <circle cx="47" cy="47" r="2.8" fill="#FFFFFF" />
        </svg>
      );

    case 'cross':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
          <rect width="64" height="64" rx="18" fill="#D1FAE5" />
          <rect x="10" y="10" width="16" height="16" rx="4.5" fill="#FFFFFF" />
          <rect x="38" y="10" width="16" height="16" rx="4.5" fill="#FFFFFF" />
          <rect x="10" y="38" width="16" height="16" rx="4.5" fill="#FFFFFF" />
          <rect x="38" y="38" width="16" height="16" rx="4.5" fill="#059669" />
          <path d="M29.5 18 H34.5 M32 15.5 V20.5" stroke="#047857" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M15.5 32 H20.5" stroke="#047857" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M43.5 29.5 L48.5 34.5 M48.5 29.5 L43.5 34.5" stroke="#047857" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M29.5 44.5 H34.5 M29.5 48 H34.5" stroke="#047857" strokeWidth="2.2" strokeLinecap="round" />
          <text x="18" y="22.5" textAnchor="middle" fill="#0F172A" fontFamily="monospace" fontSize="11.5" fontWeight="800">4</text>
          <text x="46" y="22.5" textAnchor="middle" fill="#0F172A" fontFamily="monospace" fontSize="11.5" fontWeight="800">5</text>
          <text x="18" y="50.5" textAnchor="middle" fill="#0F172A" fontFamily="monospace" fontSize="11.5" fontWeight="800">2</text>
          <text x="46" y="50.5" textAnchor="middle" fill="#FFFFFF" fontFamily="monospace" fontSize="11.5" fontWeight="800">9</text>
        </svg>
      );

    case 'sudoku':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
          <rect width="64" height="64" rx="18" fill="#E0E7FF" />
          <rect x="11" y="11" width="42" height="42" rx="9" fill="#FFFFFF" stroke="#4F46E5" strokeWidth="2" />
          <line x1="32" y1="11" x2="32" y2="53" stroke="#4F46E5" strokeWidth="1.8" />
          <line x1="11" y1="32" x2="53" y2="32" stroke="#4F46E5" strokeWidth="1.8" />
          <line x1="21.5" y1="11" x2="21.5" y2="53" stroke="#C7D2FE" strokeWidth="1" />
          <line x1="42.5" y1="11" x2="42.5" y2="53" stroke="#C7D2FE" strokeWidth="1" />
          <line x1="11" y1="21.5" x2="53" y2="21.5" stroke="#C7D2FE" strokeWidth="1" />
          <line x1="11" y1="42.5" x2="53" y2="42.5" stroke="#C7D2FE" strokeWidth="1" />
          <text x="16.2" y="19.5" textAnchor="middle" fill="#0F172A" fontFamily="monospace" fontSize="9.5" fontWeight="800">1</text>
          <text x="37.2" y="19.5" textAnchor="middle" fill="#4F46E5" fontFamily="monospace" fontSize="9.5" fontWeight="800">4</text>
          <text x="26.8" y="30" textAnchor="middle" fill="#0284C7" fontFamily="monospace" fontSize="9.5" fontWeight="800">2</text>
          <text x="47.8" y="40.5" textAnchor="middle" fill="#059669" fontFamily="monospace" fontSize="9.5" fontWeight="800">3</text>
          <text x="16.2" y="51" textAnchor="middle" fill="#0F172A" fontFamily="monospace" fontSize="9.5" fontWeight="800">4</text>
        </svg>
      );

    case 'kenken':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
          <rect width="64" height="64" rx="18" fill="#FEF3C7" />
          <rect x="11" y="11" width="20" height="20" rx="5.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
          <rect x="33" y="11" width="20" height="42" rx="5.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
          <rect x="11" y="33" width="20" height="20" rx="5.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
          <text x="14.5" y="20.5" fill="#D97706" fontFamily="monospace" fontSize="7.5" fontWeight="800">6×</text>
          <text x="36.5" y="20.5" fill="#0284C7" fontFamily="monospace" fontSize="7.5" fontWeight="800">9+</text>
          <text x="14.5" y="42.5" fill="#059669" fontFamily="monospace" fontSize="7.5" fontWeight="800">2÷</text>
          <text x="23" y="28.5" textAnchor="middle" fill="#0F172A" fontFamily="monospace" fontSize="11" fontWeight="800">3</text>
          <text x="43" y="38.5" textAnchor="middle" fill="#0F172A" fontFamily="monospace" fontSize="11" fontWeight="800">4</text>
          <text x="22" y="50.5" textAnchor="middle" fill="#0F172A" fontFamily="monospace" fontSize="11" fontWeight="800">2</text>
        </svg>
      );

    case 'memory':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
          <rect width="64" height="64" rx="18" fill="#CCFBF1" />
          <rect x="11" y="11" width="12" height="12" rx="3.5" fill="rgba(255,255,255,0.7)" />
          <rect x="26" y="11" width="12" height="12" rx="3.5" fill="#0D9488" />
          <rect x="41" y="11" width="12" height="12" rx="3.5" fill="rgba(255,255,255,0.7)" />
          <rect x="11" y="26" width="12" height="12" rx="3.5" fill="#FFFFFF" />
          <rect x="26" y="26" width="12" height="12" rx="3.5" fill="rgba(255,255,255,0.7)" />
          <rect x="41" y="26" width="12" height="12" rx="3.5" fill="#0284C7" />
          <rect x="11" y="41" width="12" height="12" rx="3.5" fill="rgba(255,255,255,0.7)" />
          <rect x="26" y="41" width="12" height="12" rx="3.5" fill="rgba(255,255,255,0.7)" />
          <rect x="41" y="41" width="12" height="12" rx="3.5" fill="#FFFFFF" />
          <text x="32" y="20.5" textAnchor="middle" fill="#FFFFFF" fontFamily="monospace" fontSize="9.5" fontWeight="800">1</text>
          <text x="17" y="35.5" textAnchor="middle" fill="#0F172A" fontFamily="monospace" fontSize="9.5" fontWeight="800">2</text>
          <text x="47" y="35.5" textAnchor="middle" fill="#FFFFFF" fontFamily="monospace" fontSize="9.5" fontWeight="800">3</text>
          <text x="47" y="50.5" textAnchor="middle" fill="#0F172A" fontFamily="monospace" fontSize="9.5" fontWeight="800">4</text>
        </svg>
      );
  }
}

/**
 * Adaptive circular progress gauge:
 * - Light mode: crisp cyan/teal ring
 * - Dark mode: sleek monochrome white/silver ring + dashed dial
 * - Vibrant mode: luminous violet-indigo gauge with outer waveform/pulse ticks
 */
export function DailyProgressRing({
  solved,
  total = 5,
  size = 92,
}: {
  solved: number;
  total?: number;
  size?: number;
}) {
  const { theme } = useTheme();
  const isVibrant = theme === 'vibrant';
  const isMatteDark = theme === 'dark';

  const stroke = isVibrant ? 4.5 : isMatteDark ? 6.5 : 8;
  const ringInset = isVibrant ? 11 : stroke;
  const r = size / 2 - ringInset;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, solved / total));
  const dashOffset = c * (1 - pct);
  const cx = size / 2;
  const cy = size / 2;

  // Deterministic pulse waveform ticks around Vibrant radial gauge
  const ticks = isVibrant
    ? Array.from({ length: 48 }, (_, i) => {
        const angle = (i / 48) * Math.PI * 2 - Math.PI / 2;
        const wave =
          2 +
          Math.abs(Math.sin(i * 0.55) * 4.5) +
          (i % 4 === 0 ? 1.8 : 0);
        const r1 = r + 5.2;
        const r2 = r1 + wave;
        const isHot = i / 48 <= Math.max(0.18, pct);
        return {
          x1: cx + Math.cos(angle) * r1,
          y1: cy + Math.sin(angle) * r1,
          x2: cx + Math.cos(angle) * r2,
          y2: cy + Math.sin(angle) * r2,
          isHot,
        };
      })
    : [];

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id={`ring-grad-${theme}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--nr-ring-start)" />
            <stop offset="100%" stopColor="var(--nr-ring-end)" />
          </linearGradient>
          {isVibrant && (
            <filter id="ring-violet-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          )}
        </defs>

        {/* Vibrant pulse/waveform tick ring */}
        {isVibrant && (
          <g>
            {ticks.map((tk, i) => (
              <line
                key={i}
                x1={tk.x1}
                y1={tk.y1}
                x2={tk.x2}
                y2={tk.y2}
                stroke={tk.isHot ? '#A855F7' : '#3B2C59'}
                strokeWidth="1.2"
                strokeLinecap="round"
                opacity={tk.isHot ? 0.9 : 0.6}
              />
            ))}
          </g>
        )}

        {/* Cobalt Dark subtle crisp outer ring */}
        {isMatteDark && (
          <circle
            cx={cx}
            cy={cy}
            r={size / 2 - 2}
            fill="none"
            stroke="#2E303A"
            strokeWidth="1"
            strokeDasharray="2 3"
          />
        )}

        <g transform={`rotate(-90 ${cx} ${cy})`}>
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="var(--nr-ring-track)"
            strokeWidth={stroke}
          />
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={`url(#ring-grad-${theme})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={dashOffset}
            filter={isVibrant ? 'url(#ring-violet-glow)' : undefined}
            style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </g>

        {/* Subtle glowing white apex node when 0% in Vibrant mode */}
        {isVibrant && pct === 0 && (
          <circle
            cx={cx}
            cy={cy - r}
            r="2.4"
            fill="#F5F3FF"
            filter="url(#ring-violet-glow)"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num-mono text-[19px] font-extrabold text-fg leading-none tracking-tight">
          {solved}
          <span className="text-muted text-xs font-semibold">/{total}</span>
        </span>
        <span
          className={`text-[9px] uppercase tracking-[0.14em] font-semibold mt-1 ${
            isVibrant
              ? 'text-violet-300'
              : isMatteDark
                ? 'text-[#7A86FF]'
                : 'text-sky-600'
          }`}
        >
          Done
        </span>
      </div>
    </div>
  );
}
