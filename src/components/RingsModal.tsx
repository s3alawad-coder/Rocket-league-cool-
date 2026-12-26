import { Check, Lock, Play, Sparkles, Trophy, X } from 'lucide-react';
import { TOTAL_RINGS_LEVELS } from '../game/ringsLevels';
import { RingsProgress } from '../utils/customModelStore';

interface RingsModalProps {
  language: 'en' | 'ar';
  progress: RingsProgress;
  onClose: () => void;
  onStartLevel: (level: number) => void;
}

export function RingsModal({ language, progress, onClose, onStartLevel }: RingsModalProps) {
  const isAr = language === 'ar';
  const completedCount = Object.keys(progress.completedLevels).length;
  const nextPlayable = Math.min(TOTAL_RINGS_LEVELS, progress.highestLevel);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 pointer-events-auto select-none"
    >
      <div className="w-full max-w-[880px] max-h-[90vh] bg-[#071833] border-2 border-cyan-300/70 shadow-[0_0_55px_rgba(34,211,238,0.35)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-[#041126] border-b border-cyan-300/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-cyan-300" />
            <div>
              <h2 className="font-display font-black text-lg sm:text-xl tracking-wider text-white leading-none">
                {isAr ? 'مرحلة الحلقات — 100 مستوى' : 'RINGS MODE — 100 LEVELS'}
              </h2>
              <p className="text-[11px] text-cyan-200/85 mt-1">
                {isAr
                  ? 'مسارات أمامية بلفات سلسة ومتدرجة الصعوبة — بوست مفتوح'
                  : 'Forward curving skyway tracks with progressive turns — Unlimited Boost'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center bg-slate-900 hover:bg-rose-700 border border-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Banner */}
        <div className="px-4 py-2.5 bg-[#092144] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs font-display font-bold text-white">
            <span className="flex items-center gap-1.5 text-amber-300">
              <Trophy className="w-4 h-4" />
              {completedCount} / {TOTAL_RINGS_LEVELS}{' '}
              {isAr ? 'مكتمل' : 'COMPLETED'}
            </span>
            <span className="text-cyan-200">
              {isAr ? 'المستوى المفتوح:' : 'UNLOCKED:'}{' '}
              <strong className="font-mono-num text-white">{progress.highestLevel}</strong>
            </span>
          </div>

          <button
            onClick={() => onStartLevel(nextPlayable)}
            className="px-4 py-1.5 bg-gradient-to-r from-cyan-400 to-sky-300 hover:brightness-110 text-[#04182f] font-display font-black text-xs tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isAr ? `ابدأ المستوى ${nextPlayable}` : `PLAY LEVEL ${nextPlayable}`}
          </button>
        </div>

        {/* 100-Level Scrollable Grid */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-5 sm:grid-cols-10 gap-2">
          {Array.from({ length: TOTAL_RINGS_LEVELS }, (_, i) => {
            const level = i + 1;
            const best = progress.completedLevels[level];
            const isCompleted = best !== undefined;
            const isUnlocked = level <= progress.highestLevel || isCompleted;
            const isCurrent = level === nextPlayable;

            return (
              <button
                key={level}
                disabled={!isUnlocked}
                onClick={() => onStartLevel(level)}
                className={`relative h-[62px] border flex flex-col items-center justify-center p-1 transition ${
                  isCompleted
                    ? 'bg-emerald-900/75 border-emerald-400/80 text-white hover:bg-emerald-700 cursor-pointer'
                    : isCurrent
                    ? 'bg-cyan-500/35 border-2 border-white text-white shadow-[0_0_16px_rgba(34,211,238,0.65)] hover:bg-cyan-500/55 cursor-pointer'
                    : isUnlocked
                    ? 'bg-[#0b274e] border-sky-300/40 text-sky-100 hover:border-white cursor-pointer'
                    : 'bg-[#050f20] border-white/10 text-slate-600 cursor-not-allowed'
                }`}
              >
                {isCompleted ? (
                  <Check className="w-3 h-3 text-emerald-300 absolute top-1 right-1" />
                ) : !isUnlocked ? (
                  <Lock className="w-3 h-3 text-slate-600 absolute top-1 right-1" />
                ) : null}
                <span className="font-mono-num font-black text-base leading-none">{level}</span>
                <span className="font-mono-num text-[9px] mt-1 opacity-85">
                  {isCompleted ? `${best.toFixed(1)}s` : isUnlocked ? (isAr ? 'متاح' : 'OPEN') : ''}
                </span>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-[#041126] border-t border-cyan-300/30 flex items-center justify-between text-[11px] text-sky-200/80">
          <span>
            {isAr
              ? 'نصيحة: اضغط [R] للرجوع لآخر حلقة، واستخدم القفز والشقلبة للمستويات العالية.'
              : 'Tip: Press [R] to respawn at the last ring. Use Jump/Boost on elevated rings.'}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1 bg-white text-[#07203d] font-display font-black text-xs uppercase cursor-pointer"
          >
            {isAr ? 'إغلاق' : 'CLOSE'}
          </button>
        </div>
      </div>
    </div>
  );
}
