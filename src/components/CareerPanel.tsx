import { ArrowLeft, Trophy } from 'lucide-react';
import { t } from '../data/i18n';
import { getRankInfo } from '../data/presets';
import { CareerStats, GameOptions } from '../types';

interface CareerPanelProps {
  stats: CareerStats;
  options: GameOptions;
  onBack: () => void;
  onUpdateName: (name: string) => void;
}

export function CareerPanel({ stats, options, onBack, onUpdateName }: CareerPanelProps) {
  const tr = t(options.language);
  const rank = getRankInfo(stats.mmr);
  const isRtl = options.language === 'ar';
  const winRate = stats.matchesPlayed > 0 ? Math.round((stats.wins / stats.matchesPlayed) * 100) : 0;

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 bg-[#050d1c]/78"
    >
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="h-11 px-4 bg-[#071833]/92 hover:bg-[#113163] border border-white/15 text-white font-display font-bold text-sm tracking-wider flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{tr.back}</span>
        </button>
        <h2 className="font-display italic font-bold text-3xl md:text-4xl tracking-wider text-white">
          {tr.career}
        </h2>
      </div>

      <div className="my-auto max-w-4xl w-full mx-auto bg-[#06142b]/95 border border-white/15 p-6 md:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div className="space-y-1.5">
            <label className="block text-xs text-slate-400">Player Name</label>
            <input
              value={stats.playerName}
              onChange={(e) => onUpdateName(e.target.value.toUpperCase())}
              maxLength={16}
              className="h-10 px-3 bg-[#0a2145] border border-white/20 text-white font-display font-bold text-lg tracking-wider outline-none focus:border-[#38bdf8]"
            />
          </div>

          <div className="flex items-center gap-4 bg-[#0a2145] border border-white/10 px-5 py-3">
            <Trophy className="w-8 h-8" style={{ color: rank.color }} />
            <div>
              <div className="text-xs text-slate-400">{tr.rank}</div>
              <div className="font-display italic font-bold text-xl" style={{ color: rank.color }}>
                {rank.name}
              </div>
              <div className="text-xs font-mono-num text-slate-300">
                {stats.mmr} MMR · LVL {stats.level}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {[
            { label: tr.matches, val: stats.matchesPlayed },
            { label: tr.wins, val: stats.wins },
            { label: tr.winRate, val: `${winRate}%` },
            { label: tr.goals, val: stats.goals },
            { label: tr.saves, val: stats.saves },
            { label: tr.tournaments, val: stats.tournamentWins },
          ].map((item) => (
            <div key={item.label} className="bg-[#0a2145] border border-white/10 p-4">
              <div className="text-xs text-slate-400 mb-1">{item.label}</div>
              <div className="font-display font-bold text-2xl font-mono-num text-white">
                {item.val}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2">
          <div className="flex justify-between text-xs text-slate-300 mb-1.5">
            <span>{tr.level} {stats.level} XP</span>
            <span className="font-mono-num">{stats.xp % 1000} / 1000</span>
          </div>
          <div className="h-2.5 w-full bg-[#0a2145] overflow-hidden">
            <div
              className="h-full bg-[#ff6a00]"
              style={{ width: `${Math.min(100, (stats.xp % 1000) / 10)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="h-4" />
    </div>
  );
}
