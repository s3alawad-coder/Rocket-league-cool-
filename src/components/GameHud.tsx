import { useEffect, useRef, useState } from 'react';
import { Camera, Gamepad2, Pause, RotateCcw, RotateCw, UserPlus } from 'lucide-react';
import { t } from '../data/i18n';
import { GameOptions, HudState, MatchSummary } from '../types';

interface GameHudProps {
  hud: HudState;
  options: GameOptions;
  isPaused: boolean;
  summary: MatchSummary | null;
  onPauseToggle: () => void;
  onRestart: () => void;
  onExitToMenu: () => void;
  onToggleBallCam: () => void;
  onFlip: () => void;
  onFreePlayAction: (action: 'pass' | 'pop' | 'shoot' | 'reset') => void;
  onNextTournamentRound: () => void;
  onNextRingsLevel?: () => void;
  onInviteFriends?: () => void;
  onVirtualChange: (patch: {
    throttle?: number;
    steer?: number;
    boost?: boolean;
    jump?: boolean;
    drift?: boolean;
    pitchUp?: boolean;
    pitchDown?: boolean;
    airPitchInput?: number;
    analogActive?: boolean;
    airRoll?: boolean;
    airRollLeft?: boolean;
    airRollRight?: boolean;
  }) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export function GameHud({
  hud,
  options,
  isPaused,
  summary,
  onPauseToggle,
  onRestart,
  onExitToMenu,
  onToggleBallCam,
  onFlip,
  onFreePlayAction,
  onNextTournamentRound,
  onNextRingsLevel,
  onInviteFriends,
  onVirtualChange,
}: GameHudProps) {
  const tr = t(options.language);
  const isAr = options.language === 'ar';
  const [showTouch, setShowTouch] = useState(false);
  const [boostPressed, setBoostPressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [airRollLocked, setAirRollLocked] = useState(false);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const analogBaseRef = useRef<HTMLDivElement | null>(null);
  const analogPointerId = useRef<number | null>(null);

  useEffect(() => {
    const isTouch =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.matchMedia('(pointer: coarse)').matches ||
        window.innerWidth <= 900);
    setShowTouch(isTouch);
  }, []);

  // Release locked Air Roll automatically when leaving active gameplay
  useEffect(() => {
    if ((isPaused || summary || !showTouch) && airRollLocked) {
      setAirRollLocked(false);
      onVirtualChange({ airRoll: false, airRollRight: false });
    }
  }, [isPaused, summary, showTouch, airRollLocked, onVirtualChange]);

  useEffect(() => {
    return () => {
      onVirtualChange({ airRoll: false, airRollRight: false });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateAnalogFromPointer = (clientX: number, clientY: number) => {
    const el = analogBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.4;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    const nx = maxR > 0 ? dx / maxR : 0; // -1 (left) .. +1 (right)
    const ny = maxR > 0 ? -dy / maxR : 0; // +1 (up) .. -1 (down)
    onVirtualChange({
      throttle: Math.abs(ny) > 0.08 ? ny : 0,
      steer: Math.abs(nx) > 0.08 ? -nx : 0,
      airPitchInput: Math.abs(ny) > 0.06 ? ny : 0,
      analogActive: true,
    });
  };

  const resetAnalog = () => {
    analogPointerId.current = null;
    setKnobPos({ x: 0, y: 0 });
    onVirtualChange({
      throttle: 0,
      steer: 0,
      airPitchInput: 0,
      analogActive: false,
    });
  };

  // Authentic circular Rocket League boost gauge math
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const boostArc = circumference * (hud.boost / 100);
  const boostColor = hud.boost >= 65 ? '#ff9f1c' : hud.boost >= 25 ? '#ff6a00' : '#ef4444';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* === TOP SCOREBOARD === */}
      {hud.kind === 'rings' && hud.rings ? (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-stretch bg-[#061224]/92 border border-cyan-300/60 shadow-lg">
          <div className="px-4 py-1.5 border-r border-white/15 text-center">
            <div className="text-[10px] text-cyan-300 font-display font-bold tracking-wider">
              {isAr ? 'المستوى' : 'LEVEL'}
            </div>
            <div className="font-mono-num font-bold text-xl text-white leading-none">
              {hud.rings.level}/100
            </div>
          </div>
          <div className="px-4 py-1.5 border-r border-white/15 text-center">
            <div className="text-[10px] text-emerald-300 font-display font-bold tracking-wider">
              {isAr ? 'الحلقات' : 'RINGS'}
            </div>
            <div className="font-mono-num font-bold text-xl text-white leading-none">
              {hud.rings.passed}/{hud.rings.total}
            </div>
          </div>
          <div className="px-4 py-1.5 text-center">
            <div className="text-[10px] text-amber-300 font-display font-bold tracking-wider">
              {isAr ? 'الوقت' : 'TIME'}
            </div>
            <div className="font-mono-num font-bold text-xl text-amber-200 leading-none">
              {hud.rings.timerSec.toFixed(1)}s
            </div>
          </div>
        </div>
      ) : hud.kind !== 'training' ? (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-stretch">
          <div className="bg-[#0b6cff]/95 px-5 py-1.5 min-w-[66px] text-center border-b-2 border-[#7dd3fc]">
            <div className="font-display font-bold text-3xl font-mono-num text-white leading-none">
              {hud.blueScore}
            </div>
          </div>
          <div className="bg-[#061224]/92 px-5 py-1.5 min-w-[104px] text-center border-b-2 border-white/30 flex flex-col justify-center">
            <div className={`font-display font-bold text-xl font-mono-num leading-none ${hud.isOvertime ? 'text-[#facc15]' : 'text-white'}`}>
              {hud.kind === 'freeplay'
                ? 'FREE'
                : hud.isOvertime
                ? `+${formatClock(hud.timeRemaining)}`
                : hud.timeRemaining > 0
                ? formatClock(hud.timeRemaining)
                : '∞'}
            </div>
            {hud.isOvertime && (
              <div className="text-[9px] font-display font-bold tracking-widest text-[#facc15]">
                {tr.overtime}
              </div>
            )}
          </div>
          <div className="bg-[#ff6a00]/95 px-5 py-1.5 min-w-[66px] text-center border-b-2 border-[#ffd08a]">
            <div className="font-display font-bold text-3xl font-mono-num text-white leading-none">
              {hud.orangeScore}
            </div>
          </div>
          {hud.onlineInfo && (
            <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 bg-[#061529]/90 border border-sky-300/40 text-[10px] font-display font-bold tracking-wider text-sky-200">
              {hud.onlineInfo.mode === 'public'
                ? isAr
                  ? `سيرفر عام · ${hud.onlineInfo.playerCount} لاعبين`
                  : `PUBLIC · ${hud.onlineInfo.playerCount} PLAYERS`
                : isAr
                ? `سيرفر خاص · كود: ${hud.onlineInfo.code}`
                : `PRIVATE · CODE: ${hud.onlineInfo.code}`}
            </div>
          )}
        </div>
      ) : (
        /* Training Shot Counter HUD */
        hud.training && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-stretch bg-[#061224]/92 border border-white/20">
            <div className="px-4 py-2 border-r border-white/10 text-center">
              <div className="text-[10px] text-[#7dd3fc] font-display font-bold tracking-wider">
                SHOT
              </div>
              <div className="font-mono-num font-bold text-xl text-white leading-none">
                {hud.training.shotIndex + 1}/{hud.training.totalShots}
              </div>
            </div>
            <div className="px-5 py-2 border-r border-white/10 text-center">
              <div className="text-[10px] text-slate-300 font-display font-bold tracking-wider">
                TIMER
              </div>
              <div className="font-mono-num font-bold text-xl text-[#facc15] leading-none">
                {hud.training.shotTimer.toFixed(1)}s
              </div>
            </div>
            <div className="px-4 py-2 text-center">
              <div className="text-[10px] text-[#22c55e] font-display font-bold tracking-wider">
                MADE
              </div>
              <div className="font-mono-num font-bold text-xl text-white leading-none">
                {hud.training.madeCount}
              </div>
            </div>
          </div>
        )
      )}

      {/* Top-Right Touch Toggle, Reset & Pause quick buttons */}
      <div className="pointer-events-auto absolute top-3 right-3 flex items-center gap-2">
        <button
          onClick={() => setShowTouch((v) => !v)}
          className={`h-9 px-2.5 border text-xs font-display font-bold flex items-center gap-1 cursor-pointer ${
            showTouch
              ? 'bg-[#0b6cff]/90 border-[#7dd3fc] text-white'
              : 'bg-[#071833]/88 hover:bg-[#102d5c] border-white/15 text-slate-200'
          }`}
          title="Touch Controls"
        >
          <Gamepad2 className="w-4 h-4" />
        </button>
        {(hud.kind === 'freeplay' || hud.kind === 'training' || hud.kind === 'rings') && (
          <button
            onClick={() => onFreePlayAction('reset')}
            className="h-9 px-3 bg-[#071833]/88 hover:bg-[#102d5c] border border-white/15 text-xs font-display font-bold text-white flex items-center gap-1.5 cursor-pointer"
            title={hud.kind === 'rings' ? (isAr ? 'إعادة المرحلة من الأول' : 'Restart level') : 'Reset'}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{hud.kind === 'rings' ? (isAr ? 'إعادة R' : 'R') : 'R'}</span>
          </button>
        )}
        {hud.onlineInfo && onInviteFriends && (
          <button
            onClick={onInviteFriends}
            className="h-9 px-3 bg-emerald-500/90 hover:bg-emerald-400 border border-emerald-200/80 text-xs font-display font-black text-[#04182a] flex items-center gap-1.5 cursor-pointer shadow"
            title={isAr ? 'دعوة صديق للغرفة' : 'Invite a friend'}
          >
            <UserPlus className="w-4 h-4" />
            <span>{isAr ? 'دعوة صديق' : 'INVITE'}</span>
          </button>
        )}
        <button
          onClick={onPauseToggle}
          className="h-9 w-9 bg-[#071833]/88 hover:bg-[#102d5c] border border-white/15 text-white flex items-center justify-center cursor-pointer"
          title="Pause (Esc)"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* Free Play quick cannon bar */}
      {hud.kind === 'freeplay' && !isPaused && (
        <div className="pointer-events-auto absolute top-16 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
          {[
            { k: '1', label: 'Pass', action: 'pass' as const },
            { k: '2', label: 'Pop Up', action: 'pop' as const },
            { k: '3', label: 'Shoot', action: 'shoot' as const },
          ].map((btn) => (
            <button
              key={btn.k}
              onClick={() => onFreePlayAction(btn.action)}
              className="px-2.5 py-1 bg-[#071833]/82 hover:bg-[#0b6cff] border border-white/15 text-[11px] font-display font-bold text-white cursor-pointer"
            >
              [{btn.k}] {btn.label}
            </button>
          ))}
        </div>
      )}

      {/* Rumble Power-up Badge */}
      {hud.mutator === 'rumble' && (
        <div className="absolute top-16 left-4 bg-[#071833]/90 border border-[#38bdf8]/50 px-3.5 py-1.5 text-xs font-display font-bold">
          <span className={hud.rumbleReady ? 'text-[#00e5ff]' : 'text-slate-400'}>
            [E] {hud.rumbleName} {hud.rumbleReady ? 'READY' : 'CHARGING'}
          </span>
        </div>
      )}

      {/* Countdown */}
      {hud.countdown > 0 && !isPaused && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="font-display italic font-bold text-8xl md:text-9xl text-white drop-shadow-[0_10px_28px_rgba(0,0,0,0.9)]">
            {hud.countdown}
          </div>
        </div>
      )}
      {hud.goFlash > 0 && !isPaused && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="font-display italic font-bold text-7xl md:text-8xl text-[#ff8524] drop-shadow-[0_8px_24px_rgba(0,0,0,0.9)]">
            GO!
          </div>
        </div>
      )}

      {/* Goal / Save Celebration Banner */}
      {hud.goalBanner?.active && !isPaused && (
        <div className="absolute top-1/4 inset-x-0 flex flex-col items-center justify-center">
          <div
            className={`rl-skew px-12 py-3 border-y-2 ${
              hud.goalBanner.team === 'blue'
                ? 'bg-[#0b6cff]/92 border-[#7dd3fc]'
                : 'bg-[#ff6a00]/92 border-[#ffd08a]'
            }`}
          >
            <div className="rl-unskew font-display italic font-bold text-5xl md:text-6xl tracking-widest text-white text-center">
              {hud.goalBanner.label || tr.goal}
            </div>
          </div>
          <div className="mt-2 bg-[#061224]/92 px-5 py-1 text-sm font-display font-bold tracking-wider text-white">
            {hud.goalBanner.scorer}
            {hud.goalBanner.speedKph > 0 ? ` · ${hud.goalBanner.speedKph} KPH` : ''}
          </div>
        </div>
      )}

      {/* Ball Cam indicator & compact controls hint (shifts out of way on touch devices) */}
      <div
        className={`pointer-events-auto absolute left-4 flex flex-col gap-2 ${
          showTouch ? 'top-14' : 'bottom-4'
        }`}
      >
        <button
          onClick={onToggleBallCam}
          className={`px-3 py-1.5 border text-xs font-display font-bold tracking-wider flex items-center gap-2 cursor-pointer w-fit ${
            hud.ballCam
              ? 'bg-[#0b6cff]/90 border-[#7dd3fc] text-white'
              : 'bg-[#071833]/88 border-white/20 text-slate-200'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>{hud.ballCam ? tr.ballCam : tr.carCam}</span>
          <span className="opacity-70">[Y]</span>
        </button>

        <div className="hidden md:block text-[11px] text-white/85 bg-[#061224]/78 px-2.5 py-1 border border-cyan-300/20">
          {isAr
            ? 'WASD حركة · Space نط/شقلبة · Q/E/Shift اير رول يمين · F/Click بوست · R إعادة'
            : 'WASD Move · Space Jump/Flip · Q/E/Shift Air Roll Right · F/Click Boost · R Restart'}
        </div>
      </div>

      {/* Bottom-Right: Air Roll (compact above) + Jump/Flip + Clickable Numbered Boost Gauge Circle */}
      <div className="pointer-events-auto fixed bottom-4 right-4 z-20 flex flex-col items-end gap-2.5 touch-none select-none">
        {showTouch && !isPaused && !summary && (
          <button
            type="button"
            aria-pressed={airRollLocked}
            onPointerDown={(e) => {
              e.preventDefault();
              const next = !airRollLocked;
              setAirRollLocked(next);
              onVirtualChange({ airRoll: next, airRollRight: next });
            }}
            className={`px-4 h-11 rounded-full border-2 text-[11px] font-display font-black tracking-wider flex items-center justify-center gap-1.5 transition-all touch-none cursor-pointer ${
              airRollLocked
                ? 'bg-violet-400 border-white text-slate-950 shadow-[0_0_24px_rgba(167,139,250,0.95)] scale-[1.03]'
                : 'bg-[#1f1647]/88 border-violet-300/80 text-violet-100 shadow-[0_0_16px_rgba(167,139,250,0.45)]'
            }`}
          >
            <RotateCw className={`w-4 h-4 shrink-0 ${airRollLocked ? 'animate-spin' : ''}`} />
            <span>
              {airRollLocked
                ? isAr
                  ? 'اير رول: شغال'
                  : 'AIR ROLL: ON'
                : isAr
                ? 'اير رول'
                : 'AIR ROLL'}
            </span>
          </button>
        )}

        <div className="flex items-end gap-3">
          {showTouch && !isPaused && !summary && (
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setJumpPressed(true);
                onVirtualChange({ jump: true });
              }}
              onPointerUp={() => {
                setJumpPressed(false);
                onVirtualChange({ jump: false });
              }}
              onPointerCancel={() => {
                setJumpPressed(false);
                onVirtualChange({ jump: false });
              }}
              className={`w-[88px] h-[88px] rounded-full border-2 text-xs font-display font-black tracking-wide text-white shadow-[0_0_24px_rgba(56,189,248,0.45)] flex items-center justify-center transition-transform touch-none cursor-pointer ${
                jumpPressed
                  ? 'scale-92 bg-sky-400 border-white text-slate-950'
                  : 'bg-[#0a2a54]/88 border-sky-300/80'
              }`}
            >
              {isAr ? 'نط / شقلبة' : 'JUMP / FLIP'}
            </button>
          )}

        <button
          type="button"
          aria-label={isAr ? 'بوست' : 'Boost'}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setBoostPressed(true);
            onVirtualChange({ boost: true });
          }}
          onPointerUp={() => {
            setBoostPressed(false);
            onVirtualChange({ boost: false });
          }}
          onPointerCancel={() => {
            setBoostPressed(false);
            onVirtualChange({ boost: false });
          }}
          className={`relative w-28 h-28 rounded-full flex items-center justify-center touch-none cursor-pointer transition-transform ${
            boostPressed
              ? 'scale-95 drop-shadow-[0_0_24px_rgba(255,159,28,0.95)]'
              : 'drop-shadow-[0_0_12px_rgba(255,106,0,0.35)]'
          }`}
        >
          <svg className="w-28 h-28 -rotate-90 pointer-events-none" viewBox="0 0 112 112">
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill={boostPressed ? 'rgba(120, 40, 0, 0.92)' : 'rgba(6, 18, 36, 0.88)'}
              stroke={boostPressed ? 'rgba(255, 220, 140, 0.6)' : 'rgba(255,255,255,0.14)'}
              strokeWidth="9"
            />
            <circle
              cx="56"
              cy="56"
              r={radius}
              fill="none"
              stroke={boostColor}
              strokeWidth="9"
              strokeLinecap="butt"
              strokeDasharray={circumference}
              strokeDashoffset={circumference - boostArc}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="font-display italic font-bold text-3xl font-mono-num text-white leading-none">
              {hud.boost}
            </span>
            <span className="text-[10px] font-display font-bold tracking-widest text-amber-200 mt-0.5">
              {isAr ? 'بوست' : 'BOOST'}
            </span>
          </div>
        </button>
        </div>
      </div>

      {/* Left-Side Clean Smooth Analog Joystick ONLY */}
      {showTouch && !isPaused && !summary && (
        <div
          ref={analogBaseRef}
          onPointerDown={(e) => {
            e.preventDefault();
            analogPointerId.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateAnalogFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (analogPointerId.current !== e.pointerId) return;
            e.preventDefault();
            updateAnalogFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (analogPointerId.current === e.pointerId) resetAnalog();
          }}
          onPointerCancel={(e) => {
            if (analogPointerId.current === e.pointerId) resetAnalog();
          }}
          className="pointer-events-auto fixed bottom-6 left-5 z-20 w-[132px] h-[132px] rounded-full bg-[#06152c]/65 border-2 border-sky-300/60 shadow-[0_0_24px_rgba(14,165,233,0.28)] flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="w-16 h-16 rounded-full border border-white/15 pointer-events-none" />
          <div
            className="absolute w-14 h-14 rounded-full bg-gradient-to-br from-sky-200 to-sky-500 border-2 border-white shadow-[0_4px_16px_rgba(56,189,248,0.65)] pointer-events-none"
            style={{
              transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
            }}
          />
        </div>
      )}

      {/* === PAUSE OVERLAY === */}
      {isPaused && !summary && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-[#040a16]/78 flex items-center justify-center p-6">
          <div className="w-full max-w-sm bg-[#071833]/96 border border-white/20 p-6 space-y-3 text-center">
            <h2 className="font-display italic font-bold text-3xl text-white mb-4">
              {tr.paused}
            </h2>
            <button
              onClick={onPauseToggle}
              className="w-full py-3 bg-[#ff6a00] hover:bg-[#ff8524] text-white font-display font-bold tracking-wider cursor-pointer"
            >
              {tr.resume}
            </button>
            {hud.onlineInfo && onInviteFriends && (
              <button
                onClick={onInviteFriends}
                className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-[#05182d] font-display font-black tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                {isAr ? 'دعوة صديق للغرفة' : 'INVITE FRIEND TO ROOM'}
              </button>
            )}
            <button
              onClick={onRestart}
              className="w-full py-3 bg-[#0b254d] hover:bg-[#123974] border border-white/15 text-white font-display font-bold tracking-wider cursor-pointer"
            >
              {tr.restart}
            </button>
            <button
              onClick={onExitToMenu}
              className="w-full py-3 bg-[#081a36] hover:bg-[#102c57] border border-white/10 text-slate-200 font-display font-bold tracking-wider cursor-pointer"
            >
              {tr.mainMenu}
            </button>
          </div>
        </div>
      )}

      {/* === POST-MATCH / TRAINING SUMMARY === */}
      {summary && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-[#040a16]/82 flex items-center justify-center p-6">
          <div className="w-full max-w-lg bg-[#071833]/96 border border-white/20 p-7 text-center space-y-5">
            <div>
              <div className="text-xs text-slate-400 tracking-widest mb-1">
                {summary.matchTitle}
              </div>
              <h2
                className={`font-display italic font-bold text-5xl ${
                  summary.isTraining
                    ? 'text-[#38bdf8]'
                    : summary.won
                    ? 'text-[#facc15]'
                    : 'text-[#fb7185]'
                }`}
              >
                {summary.isTraining
                  ? tr.complete
                  : summary.won
                  ? tr.victory
                  : tr.defeat}
              </h2>
            </div>

            {summary.isRings ? (
              <div className="bg-[#0a2145] border border-cyan-300/40 py-4 px-6">
                <div className="font-display font-bold text-4xl font-mono-num text-cyan-300">
                  {isAr ? `المستوى ${summary.ringsLevel}` : `LEVEL ${summary.ringsLevel}`}
                </div>
                <div className="text-sm font-mono-num text-white mt-1">
                  {isAr ? 'الوقت:' : 'Time:'} {(summary.ringsTimeSec || 0).toFixed(2)}s
                </div>
              </div>
            ) : summary.isTraining ? (
              <div className="bg-[#0a2145] border border-white/10 py-4 px-6">
                <div className="font-display font-bold text-4xl font-mono-num text-white">
                  {summary.trainingMade} / {summary.trainingTotal}
                </div>
                <div className="text-xs text-slate-300 mt-1">Drills Completed · +{summary.xpEarned} XP</div>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-6 bg-[#0a2145] border border-white/10 py-4">
                <div>
                  <div className="text-xs text-[#7dd3fc]">{isAr ? 'الأزرق' : 'BLUE'}</div>
                  <div className="font-display font-bold text-4xl font-mono-num text-white">
                    {summary.blueScore}
                  </div>
                </div>
                <div className="text-2xl text-slate-500">—</div>
                <div>
                  <div className="text-xs text-[#ff9f43]">{isAr ? 'البرتقالي' : 'ORANGE'}</div>
                  <div className="font-display font-bold text-4xl font-mono-num text-white">
                    {summary.orangeScore}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-4 gap-2 text-xs">
              <div className="bg-[#0a1f3d] p-2.5 border border-white/10">
                <div className="text-slate-400">{isAr ? 'أهداف' : 'Goals'}</div>
                <div className="font-mono-num font-bold text-lg text-white">{summary.goalsScored}</div>
              </div>
              <div className="bg-[#0a1f3d] p-2.5 border border-white/10">
                <div className="text-slate-400">XP</div>
                <div className="font-mono-num font-bold text-lg text-[#22c55e]">+{summary.xpEarned}</div>
              </div>
              <div className="bg-[#0a1f3d] p-2.5 border border-white/10">
                <div className="text-slate-400">{isAr ? 'رصيد' : 'Credits'}</div>
                <div className="font-mono-num font-bold text-lg text-[#facc15]">+{summary.creditsEarned}</div>
              </div>
              <div className="bg-[#0a1f3d] p-2.5 border border-white/10">
                <div className="text-slate-400">MMR</div>
                <div className={`font-mono-num font-bold text-lg ${summary.mmrDelta >= 0 ? 'text-[#38bdf8]' : 'text-[#fb7185]'}`}>
                  {summary.mmrDelta > 0 ? `+${summary.mmrDelta}` : summary.mmrDelta}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 justify-center pt-2">
              {summary.isRings && (summary.ringsLevel || 1) < 100 && onNextRingsLevel && (
                <button
                  onClick={onNextRingsLevel}
                  className="px-6 py-3 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black tracking-wider cursor-pointer"
                >
                  {isAr ? `المستوى ${(summary.ringsLevel || 1) + 1}` : `NEXT LEVEL ${(summary.ringsLevel || 1) + 1}`}
                </button>
              )}
              {summary.isTournament && summary.won && (summary.tournamentRound || 0) < 3 && (
                <button
                  onClick={onNextTournamentRound}
                  className="px-6 py-3 bg-[#facc15] hover:bg-[#fde047] text-slate-950 font-display font-bold tracking-wider cursor-pointer"
                >
                  {tr.nextRound}
                </button>
              )}
              <button
                onClick={onRestart}
                className="px-6 py-3 bg-[#ff6a00] hover:bg-[#ff8524] text-white font-display font-bold tracking-wider cursor-pointer"
              >
                {tr.playAgain}
              </button>
              <button
                onClick={onExitToMenu}
                className="px-6 py-3 bg-[#0a2145] hover:bg-[#133873] border border-white/15 text-white font-display font-bold tracking-wider cursor-pointer"
              >
                {tr.exitToMenu}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
