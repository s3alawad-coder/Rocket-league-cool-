import { TEAM_LOGOS } from '../data/catalog';

interface TeamLogoBadgeProps {
  logoId: string;
  size?: number;
  className?: string;
}

export function TeamLogoBadge({ logoId, size = 40, className = '' }: TeamLogoBadgeProps) {
  const logo = TEAM_LOGOS.find((l) => l.id === logoId) || TEAM_LOGOS[0];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 ${className}`}
      aria-label={logo.name}
    >
      <rect width="64" height="64" rx="4" fill={logo.bg} fillOpacity="0.88" />
      {logoId === 'crown' && (
        <g>
          <path d="M12 46 L14 22 L25 32 L32 16 L39 32 L50 22 L52 46 Z" fill={logo.primary} stroke="#fff" strokeWidth="2" />
          <rect x="14" y="46" width="36" height="6" rx="2" fill={logo.secondary} />
        </g>
      )}
      {logoId === 'falcon' && (
        <g>
          <path d="M10 38 Q22 14 48 16 Q40 28 54 34 Q36 38 30 50 Q26 38 10 38 Z" fill={logo.primary} stroke={logo.secondary} strokeWidth="2" />
          <circle cx="38" cy="24" r="2.5" fill="#fff" />
        </g>
      )}
      {logoId === 'cyclone' && (
        <g>
          <circle cx="32" cy="32" r="20" fill="none" stroke={logo.primary} strokeWidth="6" strokeDasharray="34 14" />
          <circle cx="32" cy="32" r="10" fill={logo.secondary} />
          <path d="M14 22 Q32 4 50 18" fill="none" stroke={logo.secondary} strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {logoId === 'shield' && (
        <g>
          <path d="M32 10 L52 18 L48 40 L32 54 L16 40 L12 18 Z" fill={logo.primary} stroke="#fff" strokeWidth="2.5" />
          <path d="M32 16 L45 22 L42 37 L32 46 Z" fill={logo.secondary} opacity="0.9" />
        </g>
      )}
      {logoId === 'ship' && (
        <g>
          <path d="M16 42 L48 42 L42 52 L22 52 Z" fill={logo.secondary} />
          <path d="M30 14 L30 40 L18 40 Z" fill={logo.primary} />
          <path d="M34 18 L34 40 L48 40 Z" fill="#fde68a" />
        </g>
      )}
      {logoId === 'express' && (
        <g>
          <rect x="14" y="20" width="36" height="24" rx="5" fill={logo.secondary} stroke="#334155" strokeWidth="2" />
          <rect x="18" y="24" width="28" height="10" rx="2" fill="#0f172a" />
          <rect x="10" y="38" width="44" height="6" rx="2" fill={logo.primary} />
          <circle cx="24" cy="48" r="4" fill={logo.primary} />
          <circle cx="40" cy="48" r="4" fill={logo.primary} />
        </g>
      )}
      {logoId === 'comet' && (
        <g>
          <circle cx="32" cy="36" r="16" fill={logo.primary} />
          <path d="M18 32 Q32 44 46 32" fill="none" stroke={logo.secondary} strokeWidth="4" />
          <path d="M24 22 L32 10 L40 22" fill={logo.secondary} />
        </g>
      )}
      {logoId === 'mammoth' && (
        <g>
          <path d="M18 16 L46 16 L48 42 L32 54 L16 42 Z" fill={logo.primary} />
          <path d="M20 34 Q14 48 28 46" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <path d="M44 34 Q50 48 36 46" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <rect x="28" y="24" width="8" height="16" rx="3" fill="#0c2340" />
        </g>
      )}
      {logoId === 'ranger' && (
        <g>
          <polygon points="32,10 38,26 54,26 41,36 46,52 32,42 18,52 23,36 10,26 26,26" fill={logo.primary} stroke={logo.secondary} strokeWidth="2" />
        </g>
      )}
      {logoId === 'bolt' && (
        <g>
          <path d="M36 8 L16 36 L30 36 L26 56 L48 28 L34 28 Z" fill={logo.secondary} stroke={logo.primary} strokeWidth="2.5" />
        </g>
      )}
      {logoId === 'shark' && (
        <g>
          <path d="M12 40 Q28 16 52 26 Q38 34 48 44 Q28 44 12 40 Z" fill={logo.primary} stroke={logo.secondary} strokeWidth="2" />
          <path d="M26 26 L34 14 L38 24" fill={logo.primary} />
        </g>
      )}
      {logoId === 'wolf' && (
        <g>
          <path d="M16 14 L26 24 L38 24 L48 14 L46 38 L32 52 L18 38 Z" fill={logo.primary} stroke={logo.secondary} strokeWidth="2" />
          <polygon points="24,32 30,30 28,36" fill="#0f172a" />
          <polygon points="40,32 34,30 36,36" fill="#0f172a" />
        </g>
      )}
      {logoId === 'bear' && (
        <g>
          <circle cx="20" cy="20" r="6" fill={logo.secondary} />
          <circle cx="44" cy="20" r="6" fill={logo.secondary} />
          <circle cx="32" cy="34" r="16" fill={logo.secondary} stroke={logo.primary} strokeWidth="3" />
          <circle cx="32" cy="40" r="6" fill="#fde68a" />
        </g>
      )}
      {logoId === 'rocket' && (
        <g>
          <path d="M32 10 Q42 24 40 42 L32 52 L24 42 Q22 24 32 10 Z" fill={logo.primary} stroke="#fff" strokeWidth="2" />
          <circle cx="32" cy="28" r="4" fill="#e0f2fe" />
          <path d="M24 36 L14 44 L24 44 Z" fill={logo.secondary} />
          <path d="M40 36 L50 44 L40 44 Z" fill={logo.secondary} />
        </g>
      )}
      {logoId === 'pillar' && (
        <g>
          <rect x="16" y="14" width="32" height="7" fill={logo.primary} />
          <rect x="20" y="23" width="6" height="22" fill={logo.secondary} />
          <rect x="29" y="23" width="6" height="22" fill={logo.secondary} />
          <rect x="38" y="23" width="6" height="22" fill={logo.secondary} />
          <rect x="14" y="46" width="36" height="6" fill={logo.primary} />
        </g>
      )}
    </svg>
  );
}
