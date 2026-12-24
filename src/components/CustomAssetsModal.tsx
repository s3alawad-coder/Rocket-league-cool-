import { useRef, useState } from 'react';
import {
  Bot,
  Box,
  Car,
  Circle,
  Map as MapIcon,
  RotateCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SUPPORTED_3D_ACCEPT } from '../game/customCarLoader';
import { BotSettings, CustomAssetMeta, CustomAssetSlot } from '../utils/customModelStore';

interface CustomAssetsModalProps {
  language: 'en' | 'ar';
  assets: Record<CustomAssetSlot, CustomAssetMeta | null>;
  errors: Partial<Record<CustomAssetSlot, string | null>>;
  botSettings: BotSettings;
  onClose: () => void;
  onImportAsset: (slot: CustomAssetSlot, file: File) => void;
  onRenameAsset: (slot: CustomAssetSlot, customName: string) => void;
  onRotateAsset: (slot: CustomAssetSlot) => void;
  onScaleArena: (scale: number) => void;
  onResetAsset: (slot: CustomAssetSlot) => void;
  onChangeBotSettings: (settings: BotSettings) => void;
}

const SLOTS: {
  id: CustomAssetSlot;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  icon: React.ComponentType<{ className?: string }>;
  allowRotate: boolean;
}[] = [
  {
    id: 'player_car',
    titleEn: 'PLAYER CAR',
    titleAr: 'سيارتك',
    descEn: 'Replace & name your main vehicle.',
    descAr: 'غيّر شكل سيارتك وسمّها بأي اسم.',
    icon: Car,
    allowRotate: true,
  },
  {
    id: 'bot_car',
    titleEn: 'BOT CARS',
    titleAr: 'سيارات الروبوتات',
    descEn: 'Choose body style, upload custom 3D model, and rename bots.',
    descAr: 'اختر شكل سيارات الروبوتات أو ارفع مجسم 3D وسمّها.',
    icon: Bot,
    allowRotate: true,
  },
  {
    id: 'ball',
    titleEn: 'BALL',
    titleAr: 'الكورة',
    descEn: 'Upload any 3D file as the match ball and give it a name.',
    descAr: 'ارفع أي ملف 3D للكورة وأعطها اسماً مخصصاً.',
    icon: Circle,
    allowRotate: false,
  },
  {
    id: 'arena',
    titleEn: 'ARENA / STAGE',
    titleAr: 'المرحلة / الملعب',
    descEn: 'Upload any 3D stadium or stage with live rotate & scale.',
    descAr: 'ارفع أي ملف 3D للمرحلة أو الملعب مع التدوير والحجم.',
    icon: MapIcon,
    allowRotate: true,
  },
];

const BODY_MODES: { id: BotSettings['bodyMode']; label: string }[] = [
  { id: 'mixed', label: 'MIXED' },
  { id: 'octane', label: 'OCTANE' },
  { id: 'dominus', label: 'DOMINUS' },
  { id: 'fennec', label: 'FENNEC' },
];

export function CustomAssetsModal({
  language,
  assets,
  errors,
  botSettings,
  onClose,
  onImportAsset,
  onRenameAsset,
  onRotateAsset,
  onScaleArena,
  onResetAsset,
  onChangeBotSettings,
}: CustomAssetsModalProps) {
  const isAr = language === 'ar';
  const [activeSlot, setActiveSlot] = useState<CustomAssetSlot>('bot_car');
  const [botNamesInput, setBotNamesInput] = useState(() => botSettings.names.join(', '));
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSlotRef = useRef<CustomAssetSlot>('bot_car');

  const triggerUpload = (slot: CustomAssetSlot) => {
    pendingSlotRef.current = slot;
    fileInputRef.current?.click();
  };

  const applyBotNames = (raw: string) => {
    setBotNamesInput(raw);
    const parsed = raw
      .split(/[,،]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);
    if (parsed.length > 0) {
      onChangeBotSettings({ ...botSettings, names: parsed });
    }
  };

  const slotCfg = SLOTS.find((s) => s.id === activeSlot) || SLOTS[0];
  const meta = assets[activeSlot];
  const err = errors[activeSlot];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 pointer-events-auto select-none">
      <input
        ref={fileInputRef}
        type="file"
        accept={SUPPORTED_3D_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportAsset(pendingSlotRef.current, file);
          e.target.value = '';
        }}
      />

      <div className="w-full max-w-[780px] max-h-[90vh] bg-[#081a36] border-2 border-sky-300/60 shadow-[0_0_50px_rgba(14,165,233,0.35)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-[#051226] border-b border-sky-300/35 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Box className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-display font-black italic text-lg sm:text-xl tracking-widest uppercase text-white leading-none">
                {isAr ? 'استوديو 3D — سيارات / روبوتات / كورة / مراحل' : '3D STUDIO — CARS · BOTS · BALL · ARENA'}
              </h2>
              <p className="text-[10px] text-sky-200/80 mt-0.5 tracking-wide">
                GLB · GLTF · FBX · OBJ · STL · DAE · PLY · 3MF · USDZ · AMF · WRL · VRML · VTK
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

        {/* Slot Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-sky-300/30 bg-[#06152c]">
          {SLOTS.map((slot) => {
            const Icon = slot.icon;
            const active = activeSlot === slot.id;
            const hasFile = Boolean(assets[slot.id]?.fileName);
            return (
              <button
                key={slot.id}
                onClick={() => setActiveSlot(slot.id)}
                className={`relative h-12 px-2 flex items-center justify-center gap-2 border-b-2 text-[11px] font-display font-bold tracking-wider uppercase cursor-pointer transition ${
                  active
                    ? 'bg-sky-200 text-[#07203d] border-white'
                    : 'text-sky-100/80 border-transparent hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{isAr ? slot.titleAr : slot.titleEn}</span>
                {hasFile && (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      active ? 'bg-emerald-600' : 'bg-emerald-400'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Slot Editor */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-emerald-400/40 bg-emerald-950/35 p-3.5">
            <div>
              <div className="font-display font-black text-base tracking-wider uppercase text-white">
                {isAr ? slotCfg.titleAr : slotCfg.titleEn}
              </div>
              <div className="text-xs text-sky-100/80 mt-0.5">
                {isAr ? slotCfg.descAr : slotCfg.descEn}
              </div>
              {meta?.fileName && (
                <div className="text-[11px] font-display font-bold text-emerald-300 mt-1.5">
                  ✓ {isAr ? 'الملف المحمّل:' : 'Loaded:'} {meta.fileName}
                  {slotCfg.allowRotate ? ` (${meta.yawOffsetDeg || 0}°)` : ''}
                </div>
              )}
            </div>
            <button
              onClick={() => triggerUpload(activeSlot)}
              className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-xs tracking-widest uppercase flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-lg"
            >
              <Upload className="w-4 h-4" />
              {meta?.fileName
                ? isAr
                  ? 'تغيير ملف 3D'
                  : 'REPLACE 3D FILE'
                : isAr
                ? 'رفع أي ملف 3D'
                : 'UPLOAD 3D FILE'}
            </button>
          </div>

          {err && (
            <div className="text-xs text-rose-200 bg-rose-950/85 border border-rose-400/50 px-3 py-2">
              {err}
            </div>
          )}

          {/* Custom Name Input */}
          <div className="border border-sky-300/30 bg-[#051226]/90 p-3.5 space-y-2">
            <label className="block text-[11px] font-display font-bold tracking-widest uppercase text-sky-200">
              {isAr ? 'التسمية المخصصة' : 'CUSTOM NAME'} ({isAr ? slotCfg.titleAr : slotCfg.titleEn})
            </label>
            <input
              type="text"
              value={meta?.customName || ''}
              onChange={(e) => onRenameAsset(activeSlot, e.target.value)}
              maxLength={32}
              placeholder={isAr ? 'اكتب الاسم هنا...' : 'Enter custom name...'}
              className="w-full h-10 px-3 bg-[#020a18] border border-sky-300/45 text-white text-sm outline-none focus:border-white"
            />
          </div>

          {/* Bot-Specific Options: Body Style & Individual Names */}
          {activeSlot === 'bot_car' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="border border-sky-300/30 bg-[#051226]/90 p-3.5 space-y-2">
                <div className="text-[11px] font-display font-bold tracking-widest uppercase text-sky-200">
                  {isAr ? 'شكل سيارات الروبوتات الافتراضي' : 'BOT BODY STYLE'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {BODY_MODES.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => onChangeBotSettings({ ...botSettings, bodyMode: m.id })}
                      className={`h-9 border text-[11px] font-display font-black tracking-widest uppercase cursor-pointer transition ${
                        botSettings.bodyMode === m.id
                          ? 'bg-sky-200 text-[#07203d] border-white shadow-[0_0_12px_rgba(125,211,252,0.6)]'
                          : 'bg-[#081a36] text-sky-100 border-white/15 hover:border-sky-300/50'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border border-sky-300/30 bg-[#051226]/90 p-3.5 space-y-2">
                <div className="text-[11px] font-display font-bold tracking-widest uppercase text-sky-200">
                  {isAr ? 'أسماء الروبوتات (افصل بفاصلة)' : 'BOT NAMES (COMMA SEPARATED)'}
                </div>
                <input
                  type="text"
                  value={botNamesInput}
                  onChange={(e) => applyBotNames(e.target.value)}
                  placeholder="Maverick, Viper, Falcon..."
                  className="w-full h-10 px-3 bg-[#020a18] border border-sky-300/45 text-white text-xs outline-none focus:border-white"
                />
                <p className="text-[10px] text-slate-300">
                  {isAr
                    ? 'تتطبق الأسماء على الروبوتات داخل المباراة مباشرة.'
                    : 'Names apply directly to teammates and opponent bots.'}
                </p>
              </div>
            </div>
          )}

          {/* Arena Scale Slider */}
          {activeSlot === 'arena' && (
            <div className="border border-sky-300/30 bg-[#051226]/90 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-display font-bold tracking-widest uppercase text-sky-200">
                <span>{isAr ? 'حجم المرحلة / الملعب' : 'ARENA SCALE'}</span>
                <span className="font-mono-num text-white">{(meta?.scale || 1).toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3.0}
                step={0.1}
                value={meta?.scale || 1}
                onChange={(e) => onScaleArena(parseFloat(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
              <p className="text-[10px] text-slate-300">
                {isAr
                  ? 'تبقى حدود اللعب والأرضية والأهداف دقيقة للفيزياء داخل المرحلة المخصصة.'
                  : 'Playable field collisions and goals stay accurate inside your custom 3D stage.'}
              </p>
            </div>
          )}

          {/* Transform & Reset Actions */}
          <div className="flex flex-wrap gap-2">
            {slotCfg.allowRotate && (
              <button
                onClick={() => onRotateAsset(activeSlot)}
                disabled={!meta?.fileName}
                className={`flex-1 min-w-[140px] h-10 px-4 border font-display font-bold text-xs tracking-widest uppercase flex items-center justify-center gap-2 cursor-pointer ${
                  meta?.fileName
                    ? 'bg-[#0b2a52] hover:bg-sky-600 border-sky-300/50 text-white'
                    : 'bg-slate-900/50 border-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                <RotateCw className="w-4 h-4" />
                {isAr ? 'تدوير 90°' : 'ROTATE 90°'}
              </button>
            )}

            <button
              onClick={() => onResetAsset(activeSlot)}
              disabled={!meta?.fileName && !meta?.customName}
              className={`flex-1 min-w-[140px] h-10 px-4 border font-display font-bold text-xs tracking-widest uppercase flex items-center justify-center gap-2 cursor-pointer ${
                meta?.fileName || meta?.customName
                  ? 'bg-rose-900/85 hover:bg-rose-700 border-rose-300/50 text-white'
                  : 'bg-slate-900/50 border-white/10 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              {isAr ? 'إعادة الافتراضي' : 'RESET DEFAULT'}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-[#051226] border-t border-sky-300/30 flex items-center justify-between">
          <span className="text-[10px] text-sky-200/75">
            {isAr ? 'يتم الحفظ تلقائياً في المتصفح.' : 'Saved automatically in your browser.'}
          </span>
          <button
            onClick={onClose}
            className="px-5 py-1.5 bg-white text-[#07203d] font-display font-black text-xs tracking-widest uppercase cursor-pointer hover:bg-sky-100"
          >
            {isAr ? 'تم' : 'DONE'}
          </button>
        </div>
      </div>
    </div>
  );
}
