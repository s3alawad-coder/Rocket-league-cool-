import { User, UserPlus, Users } from 'lucide-react';
import { CareerStats } from '../types';

interface BottomBarProps {
  stats: CareerStats;
  onTogglePartyBot?: () => void;
  onOpenFriends?: () => void;
  backLabel?: string;
  onBack?: () => void;
  extraActions?: React.ReactNode;
  language?: 'en' | 'ar';
}

export function BottomBar({
  stats,
  onTogglePartyBot,
  onOpenFriends,
  backLabel,
  onBack,
  extraActions,
  language = 'ar',
}: BottomBarProps) {
  const isAr = language === 'ar';
  const xpPct = Math.min(100, Math.max(8, ((stats.xp % 1000) / 1000) * 100));
  const partyBots = stats.partyBots || 0;

  return (
    <div className="fixed bottom-0 inset-x-0 z-30 pointer-events-none select-none">
      {/* Contextual bottom-left bar above player strip (BACK / QUICK PLAY / FIND MATCH / etc.) */}
      {(onBack || extraActions) && (
        <div className="px-6 pb-2 flex items-center gap-3 pointer-events-auto">
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center gap-2 px-3.5 py-1 text-xs font-display font-bold uppercase tracking-wider text-slate-200 hover:text-white bg-[#091528]/85 border border-sky-400/35 hover:border-white/70 transition cursor-pointer"
            >
              <span className="inline-flex w-4 h-4 rounded-full bg-rose-600 text-[9px] font-black items-center justify-center text-white">
                B
              </span>
              {backLabel || (isAr ? 'رجوع' : 'BACK')}
            </button>
          )}
          {extraActions}
        </div>
      )}

      {/* Full-width classic Rocket League dark bottom banner bar */}
      <div
        className="w-full h-14 px-3 flex items-center justify-between border-t border-sky-400/20 pointer-events-auto"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,13,26,0.92) 0%, rgba(3,7,16,0.98) 100%)',
        }}
      >
        {/* Left: Avatar + Glass Banner + Level Hex + XP bar + Create Party */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-end">
            {/* Avatar square */}
            <div className="relative z-10 w-11 h-11 border-2 border-sky-300/70 bg-gradient-to-br from-[#0e4d7a] to-[#06223a] flex items-center justify-center shadow-lg">
              <User className="w-7 h-7 text-sky-200/90" />
            </div>

            {/* Glassy geometric player banner */}
            <div
              className="relative -ml-1 h-9 min-w-[205px] sm:min-w-[240px] px-4 flex flex-col justify-center border-y border-r border-sky-200/45 overflow-hidden"
              style={{
                background:
                  'linear-gradient(105deg, #0b4a6f 0%, #1d8ab8 35%, #5ec4e8 60%, #125c87 100%)',
              }}
            >
              {/* Shattered geometric glass highlights */}
              <div
                className="absolute inset-0 pointer-events-none opacity-45"
                style={{
                  backgroundImage:
                    'linear-gradient(135deg, transparent 42%, rgba(255,255,255,0.45) 43%, transparent 45%), linear-gradient(45deg, transparent 58%, rgba(255,255,255,0.3) 59%, transparent 61%), linear-gradient(110deg, transparent 70%, rgba(10,30,55,0.5) 71%, transparent 74%)',
                }}
              />
              <div className="relative flex items-center gap-1.5 text-white font-display font-bold text-sm tracking-wider drop-shadow truncate">
                {stats.clubTag && (
                  <span className="text-[10px] px-1 py-0 bg-amber-500/90 text-slate-950 font-black">
                    [{stats.clubTag}]
                  </span>
                )}
                <span>{stats.playerName || 'PLAYER 1'}</span>
              </div>
              <div className="relative text-[9px] font-display tracking-widest text-sky-100/80 uppercase">
                {stats.clubName ? stats.clubName : 'ROOKIE'}
              </div>
            </div>

            {/* Level Hexagon overlapping bottom-left corner */}
            <div
              className="absolute -bottom-2 -left-1 z-20 w-7 h-7 flex items-center justify-center text-[11px] font-mono-num font-black text-white border border-sky-300 shadow"
              style={{
                clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
                background: 'linear-gradient(180deg, #1d3557 0%, #091529 100%)',
              }}
            >
              {stats.level}
            </div>

            {/* Glowing Blue-to-Orange XP Bar along bottom edge */}
            <div className="absolute -bottom-1.5 left-6 w-48 h-1.5 bg-slate-900/95 border border-sky-400/20 overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${xpPct}%`,
                  background:
                    'linear-gradient(90deg, #0077ff 0%, #38bdf8 72%, #ffd88a 94%, #ff7b00 100%)',
                  boxShadow: '0 0 8px rgba(56,189,248,0.85)',
                }}
              />
            </div>
          </div>

          {/* CREATE PARTY button + active party bot slots */}
          <div className="flex items-center gap-2 ml-2">
            {Array.from({ length: partyBots }).map((_, i) => (
              <div
                key={i}
                className="w-8 h-8 border border-amber-400/60 bg-amber-500/20 flex items-center justify-center text-[10px] font-bold text-amber-200"
                title="Party Bot"
              >
                AI
              </div>
            ))}
            <button
              onClick={onTogglePartyBot}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-slate-300 hover:text-white bg-white/5 hover:bg-sky-500/20 border border-white/15 hover:border-sky-300/60 transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>
                {partyBots >= 2
                  ? isAr
                    ? 'مجموعة مكتملة'
                    : 'FULL PARTY'
                  : isAr
                  ? 'إنشاء مجموعة'
                  : 'CREATE PARTY'}
              </span>
            </button>
          </div>
        </div>

        {/* Right: Friends badge count (2) matching screenshot */}
        <button
          onClick={onOpenFriends}
          className="relative flex items-center gap-2 px-3 py-1.5 text-slate-200 hover:text-white bg-[#0d1f3a]/90 border border-sky-400/35 hover:border-sky-300 transition cursor-pointer"
          title="Friends"
        >
          <Users className="w-4 h-4 text-sky-300" />
          <span className="font-mono-num text-xs font-bold">2</span>
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-[9px] font-black text-slate-950 flex items-center justify-center">
            2
          </span>
        </button>
      </div>
    </div>
  );
}
