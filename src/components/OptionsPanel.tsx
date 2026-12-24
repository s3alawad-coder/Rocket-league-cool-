import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { t } from '../data/i18n';
import { GameOptions } from '../types';

interface OptionsPanelProps {
  options: GameOptions;
  onBack: () => void;
  onChange: (next: GameOptions) => void;
}

export function OptionsPanel({ options, onBack, onChange }: OptionsPanelProps) {
  const tr = t(options.language);
  const isRtl = options.language === 'ar';

  const set = <K extends keyof GameOptions>(k: K, v: GameOptions[K]) => {
    onChange({ ...options, [k]: v });
  };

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
          {tr.options}
        </h2>
      </div>

      <div className="my-auto max-w-4xl w-full mx-auto grid grid-cols-1 md:grid-cols-2 gap-5 bg-[#06142b]/95 border border-white/15 p-6 md:p-8">
        <div className="space-y-5">
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1.5">
              <span>{tr.fov}</span>
              <span className="font-mono-num">{options.fov}</span>
            </div>
            <input
              type="range"
              min={85}
              max={110}
              value={options.fov}
              onChange={(e) => set('fov', Number(e.target.value))}
              className="w-full accent-[#ff6a00]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1.5">
              <span>{tr.camDist}</span>
              <span className="font-mono-num">{options.cameraDistance.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={9}
              max={15}
              step={0.5}
              value={options.cameraDistance}
              onChange={(e) => set('cameraDistance', Number(e.target.value))}
              className="w-full accent-[#0b6cff]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1.5">
              <span>{tr.camHeight}</span>
              <span className="font-mono-num">{options.cameraHeight.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={2.8}
              max={6.0}
              step={0.2}
              value={options.cameraHeight}
              onChange={(e) => set('cameraHeight', Number(e.target.value))}
              className="w-full accent-[#0b6cff]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1.5">
              <span>{tr.volume}</span>
              <span className="font-mono-num">{Math.round(options.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={options.volume}
              onChange={(e) => set('volume', Number(e.target.value))}
              className="w-full accent-[#ff6a00]"
            />
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              onClick={() => set('muted', !options.muted)}
              className="px-4 py-2 bg-[#0a2145] border border-white/15 text-xs font-display font-bold flex items-center gap-2 cursor-pointer"
            >
              {options.muted ? <VolumeX className="w-4 h-4 text-[#fb923c]" /> : <Volume2 className="w-4 h-4 text-[#38bdf8]" />}
              <span>{options.muted ? tr.soundOff : tr.soundOn}</span>
            </button>

            <button
              onClick={() => set('ballCamDefault', !options.ballCamDefault)}
              className={`px-4 py-2 border text-xs font-display font-bold cursor-pointer ${
                options.ballCamDefault
                  ? 'bg-[#0b6cff] border-[#7dd3fc] text-white'
                  : 'bg-[#0a2145] border-white/15 text-slate-300'
              }`}
            >
              {tr.ballCamDefault}: {options.ballCamDefault ? 'ON' : 'OFF'}
            </button>

            <button
              onClick={() => set('language', options.language === 'en' ? 'ar' : 'en')}
              className="px-4 py-2 bg-[#0a2145] border border-white/15 text-xs font-display font-bold cursor-pointer"
            >
              Language: {options.language === 'en' ? 'English' : 'العربية'}
            </button>
          </div>
        </div>

        <div className="bg-[#0a1f3d] border border-white/10 p-5 space-y-2.5 text-sm">
          <h3 className="font-display font-bold tracking-wider text-white mb-3">
            {tr.controlsTitle}
          </h3>
          {[
            ['W / A / S / D  ·  Arrows', 'Drive & Steer'],
            ['F  ·  J  ·  Left Click', 'Rocket Boost'],
            ['Space', 'Jump / Double-Jump / Flip Dodge'],
            ['Shift', 'Powerslide / Drift'],
            ['Y  ·  C  ·  Right Click', 'Toggle Ball Cam'],
            ['R', 'Reset Ball / Shot'],
            ['1 / 2 / 3 (Free Play)', 'Pass / Pop Up / Shoot'],
            ['E (Rumble)', 'Power Punch'],
            ['Esc / P', 'Pause'],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-2 text-xs border-b border-white/5 pb-1.5">
              <span className="font-mono-num text-[#7dd3fc]">{k}</span>
              <span className="text-slate-200">{v}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="h-4" />
    </div>
  );
}
