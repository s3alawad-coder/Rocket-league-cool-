import { useRef, useState } from 'react';
import {
  Bot,
  Box,
  Camera,
  Car,
  Check,
  Circle,
  HardDrive,
  ImagePlus,
  Map as MapIcon,
  Paintbrush,
  Pencil,
  RotateCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CarMeshRole,
  CarScanReport,
  CustomColorMode,
  SUPPORTED_3D_ACCEPT,
} from '../game/customCarLoader';
import { CarBodyId, CarLoadout, TeamColor } from '../types';
import {
  BotSettings,
  BotSlotConfig,
  CustomAssetMeta,
  CustomAssetSlot,
  DEFAULT_BOT_SLOTS,
  SavedCarDesign,
  SavedCustomAsset,
  Stored3DFileMeta,
  renderScaledThumbnail,
  resizeImageFileToDataUrl,
} from '../utils/customModelStore';

interface CustomAssetsModalProps {
  language: 'en' | 'ar';
  loadout: CarLoadout;
  assets: Record<CustomAssetSlot, CustomAssetMeta | null>;
  errors: Partial<Record<CustomAssetSlot, string | null>>;
  botSettings: BotSettings;
  savedCars: SavedCarDesign[];
  savedBalls?: SavedCustomAsset[];
  savedArenas?: SavedCustomAsset[];
  stored3DFiles?: Stored3DFileMeta[];
  scanReport: CarScanReport | null;
  dedupNotice?: string | null;
  onClose: () => void;
  onChangeLoadout: (next: CarLoadout) => void;
  onImportAsset: (slot: CustomAssetSlot, file: File) => void;
  onImportBotSlotFile?: (slotId: string, file: File) => void;
  onRenameAsset: (slot: CustomAssetSlot, customName: string) => void;
  onRotateAsset: (slot: CustomAssetSlot) => void;
  onScaleArena: (scale: number) => void;
  onResetAsset: (slot: CustomAssetSlot) => void;
  onChangeBotSettings: (settings: BotSettings) => void;
  onChangeColorSettings: (
    slot: 'player_car' | 'bot_car',
    mode: CustomColorMode,
    meshOverrides?: Record<string, CarMeshRole>
  ) => void;
  onCapturePreview?: (target: 'car' | 'ball' | 'arena') => string;
  onSaveCarToGarage?: (name: string, thumbnailDataUrl: string) => void;
  onSaveBallToGarage?: (name: string, thumbnailDataUrl: string) => void;
  onSaveArenaToGarage?: (name: string, thumbnailDataUrl: string) => void;
  onEquipSavedBall?: (item: SavedCustomAsset) => void;
  onEquipSavedArena?: (item: SavedCustomAsset) => void;
  onUpdateSavedBall?: (id: string, patch: { name?: string; thumbnailDataUrl?: string }) => void;
  onUpdateSavedArena?: (id: string, patch: { name?: string; thumbnailDataUrl?: string }) => void;
  onDeleteSavedBall?: (id: string) => void;
  onDeleteSavedArena?: (id: string) => void;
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
    titleAr: 'سيارتك والتلوين',
    descEn: 'Replace your vehicle, fine-tune exact team colors, and fix any mesh part role.',
    descAr: 'غيّر شكل سيارتك، تحكم في ألوان الفرق بدقة، وعدّل أي جزء ملوّن بشكل خاطئ بضغطة واحدة.',
    icon: Car,
    allowRotate: true,
  },
  {
    id: 'bot_car',
    titleEn: 'BOT CARS',
    titleAr: 'سيارة لكل روبوت',
    descEn: 'Assign a different car shape or saved Garage car to each individual bot!',
    descAr: 'اختر سيارة واسماً مختلفاً لكل روبوت على حدة (من الأشكال الجاهزة أو سياراتك المحفوظة).',
    icon: Bot,
    allowRotate: true,
  },
  {
    id: 'ball',
    titleEn: 'BALL',
    titleAr: 'الكورة',
    descEn: 'Upload any 3D file as the match ball and give it a custom name.',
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

const COLOR_MODES: { id: CustomColorMode; en: string; ar: string }[] = [
  { id: 'auto', en: 'SMART AUTO', ar: 'ذكي (يحفظ التفاصيل)' },
  { id: 'full', en: 'FULL PAINT', ar: 'تلوين كامل' },
  { id: 'original', en: 'ORIGINAL', ar: 'الألوان الأصلية' },
];

const ROLE_OPTIONS: { id: CarMeshRole; en: string; ar: string; cls: string }[] = [
  { id: 'body', en: 'BODY', ar: 'أساسي', cls: 'bg-sky-600 text-white border-sky-300' },
  { id: 'accent', en: 'ACCENT', ar: 'فرعي', cls: 'bg-amber-500 text-slate-950 border-amber-200' },
  { id: 'trim', en: 'KEEP ORIG', ar: 'أصلي', cls: 'bg-slate-700 text-slate-100 border-slate-400' },
];

export function CustomAssetsModal({
  language,
  loadout,
  assets,
  errors,
  botSettings,
  savedCars,
  savedBalls = [],
  savedArenas = [],
  stored3DFiles = [],
  scanReport,
  dedupNotice,
  onClose,
  onChangeLoadout,
  onImportAsset,
  onImportBotSlotFile,
  onRenameAsset,
  onRotateAsset,
  onScaleArena,
  onResetAsset,
  onChangeBotSettings,
  onChangeColorSettings,
  onCapturePreview,
  onSaveCarToGarage,
  onSaveBallToGarage,
  onSaveArenaToGarage,
  onEquipSavedBall,
  onEquipSavedArena,
  onUpdateSavedBall,
  onUpdateSavedArena,
  onDeleteSavedBall,
  onDeleteSavedArena,
}: CustomAssetsModalProps) {
  const isAr = language === 'ar';
  const [activeSlot, setActiveSlot] = useState<CustomAssetSlot>('player_car');
  const [botNamesInput, setBotNamesInput] = useState(() => botSettings.names.join(', '));
  const [saveThumbs, setSaveThumbs] = useState<Partial<Record<CustomAssetSlot, string>>>({});
  const [saveZooms, setSaveZooms] = useState<Partial<Record<CustomAssetSlot, number>>>({});
  const [saveFits, setSaveFits] = useState<Partial<Record<CustomAssetSlot, 'cover' | 'contain'>>>({});
  const [savedFlash, setSavedFlash] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<{
    kind: 'ball' | 'arena';
    id: string;
    name: string;
    thumb: string;
    zoom: number;
    fit: 'cover' | 'contain';
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const thumbInputRef = useRef<HTMLInputElement | null>(null);
  const editThumbInputRef = useRef<HTMLInputElement | null>(null);
  const botFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingBotSlotRef = useRef<string | null>(null);
  const pendingSlotRef = useRef<CustomAssetSlot>('player_car');
  const pendingThumbSlotRef = useRef<CustomAssetSlot>('player_car');

  const triggerUpload = (slot: CustomAssetSlot) => {
    pendingSlotRef.current = slot;
    fileInputRef.current?.click();
  };

  const triggerThumbUpload = (slot: CustomAssetSlot) => {
    pendingThumbSlotRef.current = slot;
    thumbInputRef.current?.click();
  };

  const flashSaved = (msg: string) => {
    setSavedFlash(msg);
    setTimeout(() => setSavedFlash(null), 3000);
  };

  const handleSaveActiveToGarage = async () => {
    if (activeSlot === 'bot_car') return;
    const defaultLabel =
      activeSlot === 'player_car'
        ? isAr
          ? `سيارة ${savedCars.length + 1}`
          : `Car ${savedCars.length + 1}`
        : activeSlot === 'ball'
          ? isAr
            ? `كورة ${savedBalls.length + 1}`
            : `Ball ${savedBalls.length + 1}`
          : isAr
            ? `مرحلة ${savedArenas.length + 1}`
            : `Stage ${savedArenas.length + 1}`;
    const name = (assets[activeSlot]?.customName || '').trim() || defaultLabel;
    const target: 'car' | 'ball' | 'arena' =
      activeSlot === 'player_car' ? 'car' : activeSlot;
    const rawThumb = saveThumbs[activeSlot] || onCapturePreview?.(target) || '';
    const thumb = rawThumb
      ? await renderScaledThumbnail(
          rawThumb,
          saveZooms[activeSlot] ?? 1,
          saveFits[activeSlot] ?? 'cover'
        )
      : '';

    if (activeSlot === 'player_car' && onSaveCarToGarage) {
      onSaveCarToGarage(name, thumb);
      flashSaved(
        isAr ? `✓ تم حفظ السيارة "${name}" في الكراج بصورتها!` : `✓ Saved car "${name}" to Garage!`
      );
    } else if (activeSlot === 'ball' && onSaveBallToGarage) {
      if (!assets.ball?.fileHash) return;
      onSaveBallToGarage(name, thumb);
      flashSaved(
        isAr ? `✓ تم حفظ الكورة "${name}" في الكراج بصورتها!` : `✓ Saved ball "${name}" to Garage!`
      );
    } else if (activeSlot === 'arena' && onSaveArenaToGarage) {
      if (!assets.arena?.fileHash) return;
      onSaveArenaToGarage(name, thumb);
      flashSaved(
        isAr ? `✓ تم حفظ المرحلة "${name}" في الكراج بصورتها!` : `✓ Saved stage "${name}" to Garage!`
      );
    }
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

  const slotsList: BotSlotConfig[] =
    botSettings.slots && botSettings.slots.length > 0 ? botSettings.slots : DEFAULT_BOT_SLOTS;

  const updateBotSlot = (slotId: string, patch: Partial<BotSlotConfig>) => {
    const nextSlots = slotsList.map((s) => (s.slotId === slotId ? { ...s, ...patch } : s));
    onChangeBotSettings({
      ...botSettings,
      slots: nextSlots,
      names: nextSlots.map((s) => s.name),
    });
  };

  const slotCfg = SLOTS.find((s) => s.id === activeSlot) || SLOTS[0];
  const meta = assets[activeSlot];
  const err = errors[activeSlot];
  const colorMode: CustomColorMode = meta?.colorMode || 'auto';
  const currentOverrides = meta?.meshOverrides || {};

  const setTeamPreview = (team: TeamColor) => {
    onChangeLoadout({ ...loadout, previewTeam: team });
  };

  const handleSetPartRole = (partId: string, role: CarMeshRole) => {
    if (activeSlot !== 'player_car' && activeSlot !== 'bot_car') return;
    const nextOverrides = { ...currentOverrides, [partId]: role };
    onChangeColorSettings(activeSlot, colorMode, nextOverrides);
  };

  const handleResetOverrides = () => {
    if (activeSlot !== 'player_car' && activeSlot !== 'bot_car') return;
    onChangeColorSettings(activeSlot, colorMode, {});
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 pointer-events-auto select-none"
    >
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
      <input
        ref={thumbInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) {
            const dataUrl = await resizeImageFileToDataUrl(file);
            if (dataUrl) {
              setSaveThumbs((prev) => ({ ...prev, [pendingThumbSlotRef.current]: dataUrl }));
            }
          }
          e.target.value = '';
        }}
      />
      <input
        ref={editThumbInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file && editingItem) {
            const dataUrl = await resizeImageFileToDataUrl(file);
            if (dataUrl) {
              setEditingItem((prev) => (prev ? { ...prev, thumb: dataUrl } : prev));
            }
          }
          e.target.value = '';
        }}
      />

      <div className="w-full max-w-[860px] max-h-[92vh] bg-[#081a36] border-2 border-sky-300/60 shadow-[0_0_50px_rgba(14,165,233,0.35)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-[#051226] border-b border-sky-300/35 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Box className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-display font-black text-base sm:text-lg tracking-wider text-white leading-none">
                {isAr
                  ? 'استوديو 3D — سيارات / ألوان دقيقة / روبوتات / كورة / مراحل'
                  : '3D STUDIO — CARS · SMART PAINT · BOTS · BALL · ARENA'}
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

        {/* Active Slot Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Upload card */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-emerald-400/40 bg-emerald-950/35 p-3.5">
            <div>
              <div className="font-display font-black text-base tracking-wider text-white">
                {isAr ? slotCfg.titleAr : slotCfg.titleEn}
              </div>
              <div className="text-xs text-sky-100/80 mt-0.5">
                {isAr ? slotCfg.descAr : slotCfg.descEn}
              </div>
              {meta?.fileName && (
                <div className="text-[11px] font-display font-bold text-emerald-300 mt-1.5 flex flex-wrap items-center gap-2">
                  <span>
                    ✓ {isAr ? 'الملف المحمّل:' : 'Loaded:'} {meta.fileName}
                    {slotCfg.allowRotate ? ` (${meta.yawOffsetDeg || 0}°)` : ''}
                  </span>
                  {meta.fileHash && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-900/80 border border-emerald-400/40 text-[9px] text-emerald-200">
                      <HardDrive className="w-2.5 h-2.5" />
                      {isAr ? 'محفوظ أوفلاين مرة واحدة' : 'Saved offline (dedup)'}
                    </span>
                  )}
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

          {dedupNotice && (
            <div className="text-xs text-emerald-100 bg-emerald-900/85 border border-emerald-400/50 px-3 py-2 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              {dedupNotice}
            </div>
          )}

          {err && (
            <div className="text-xs text-rose-200 bg-rose-950/85 border border-rose-400/50 px-3 py-2">
              {err}
            </div>
          )}

          {/* Custom Name + Preview Image + Save to Garage (for Player Car, Ball, and Arena) */}
          {activeSlot !== 'bot_car' ? (
            <div className="border border-amber-300/45 bg-[#051226]/95 p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-[164px_1fr] gap-3 items-center">
                {/* Preview Image Picker + Size/Fit Controls */}
                <div className="space-y-1.5">
                  <div className="relative h-[96px] bg-[#020a18] border border-sky-300/40 overflow-hidden flex items-center justify-center">
                    {saveThumbs[activeSlot] ? (
                      <img
                        src={saveThumbs[activeSlot]}
                        alt={meta?.customName || slotCfg.titleEn}
                        className={`w-full h-full ${(saveFits[activeSlot] ?? 'cover') === 'contain' ? 'object-contain' : 'object-cover'}`}
                        style={{ transform: `scale(${saveZooms[activeSlot] ?? 1})` }}
                      />
                    ) : (
                      <span className="text-[10px] text-sky-200/70 text-center px-2">
                        {isAr ? 'اختر أو التقط صورة' : 'Snap or upload image'}
                      </span>
                    )}
                    <div className="absolute bottom-1 inset-x-1 flex gap-1 z-10">
                      {onCapturePreview && (
                        <button
                          type="button"
                          onClick={() => {
                            const target = activeSlot === 'player_car' ? 'car' : activeSlot;
                            const shot = onCapturePreview(target);
                            if (shot) {
                              setSaveThumbs((prev) => ({ ...prev, [activeSlot]: shot }));
                            }
                          }}
                          className="flex-1 py-1 bg-black/80 hover:bg-sky-700 text-[9px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Camera className="w-3 h-3" /> {isAr ? 'التقاط' : 'SNAP'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => triggerThumbUpload(activeSlot)}
                        className="flex-1 py-1 bg-black/80 hover:bg-emerald-700 text-[9px] font-bold text-white flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <ImagePlus className="w-3 h-3" /> {isAr ? 'صورة' : 'IMAGE'}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[9px] text-sky-100">
                    <span>{isAr ? 'الحجم' : 'Size'}</span>
                    <input
                      type="range"
                      min={0.5}
                      max={2.5}
                      step={0.05}
                      value={saveZooms[activeSlot] ?? 1}
                      onChange={(e) =>
                        setSaveZooms((prev) => ({
                          ...prev,
                          [activeSlot]: parseFloat(e.target.value),
                        }))
                      }
                      className="flex-1 accent-amber-400 cursor-pointer"
                    />
                    <span className="font-mono-num w-8 text-center">
                      {Math.round((saveZooms[activeSlot] ?? 1) * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setSaveFits((prev) => ({
                          ...prev,
                          [activeSlot]: (prev[activeSlot] ?? 'cover') === 'cover' ? 'contain' : 'cover',
                        }))
                      }
                      className="px-1.5 py-0.5 bg-[#0b2a52] border border-sky-300/40 text-white cursor-pointer"
                    >
                      {(saveFits[activeSlot] ?? 'cover') === 'cover'
                        ? isAr ? 'ملء' : 'FILL'
                        : isAr ? 'كامل' : 'FIT'}
                    </button>
                  </div>
                </div>

                {/* Name & Save Action */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-display font-bold tracking-wider text-amber-200">
                    {activeSlot === 'player_car'
                      ? isAr
                        ? 'اسم السيارة وصورتها — حفظ في الكراج'
                        : 'CAR NAME & IMAGE — SAVE TO GARAGE'
                      : activeSlot === 'ball'
                        ? isAr
                          ? 'اسم الكورة وصورتها — حفظ في الكراج'
                          : 'BALL NAME & IMAGE — SAVE TO GARAGE'
                        : isAr
                          ? 'اسم المرحلة وصورتها — حفظ في الكراج'
                          : 'STAGE NAME & IMAGE — SAVE TO GARAGE'}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={meta?.customName || ''}
                      onChange={(e) => onRenameAsset(activeSlot, e.target.value)}
                      maxLength={32}
                      placeholder={
                        activeSlot === 'player_car'
                          ? isAr
                            ? 'اكتب اسم السيارة...'
                            : 'Car name...'
                          : activeSlot === 'ball'
                            ? isAr
                              ? 'اكتب اسم الكورة...'
                              : 'Ball name...'
                            : isAr
                              ? 'اكتب اسم المرحلة...'
                              : 'Stage name...'
                      }
                      className="flex-1 h-9 px-3 bg-[#020a18] border border-sky-300/45 text-white text-sm outline-none focus:border-white"
                    />
                    <button
                      type="button"
                      onClick={handleSaveActiveToGarage}
                      disabled={activeSlot !== 'player_car' && !meta?.fileHash}
                      className={`h-9 px-4 font-display font-black text-xs tracking-wider uppercase flex items-center justify-center gap-1.5 shrink-0 ${
                        activeSlot === 'player_car' || meta?.fileHash
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer shadow'
                          : 'bg-slate-800 text-slate-500 border border-white/10 cursor-not-allowed'
                      }`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      {isAr ? 'حفظ في الكراج' : 'SAVE TO GARAGE'}
                    </button>
                  </div>
                  {activeSlot !== 'player_car' && !meta?.fileHash && (
                    <div className="text-[10px] text-sky-200/75">
                      {isAr
                        ? 'ارفع ملف 3D بالأعلى أولاً ثم اختر له اسماً وصورة واضغط «حفظ في الكراج».'
                        : 'Upload a 3D file above first, then pick a name & image and save it.'}
                    </div>
                  )}
                  {savedFlash && (
                    <div className="text-[11px] font-bold text-emerald-300">{savedFlash}</div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-sky-300/30 bg-[#051226]/90 p-3 space-y-2">
              <label className="block text-[11px] font-display font-bold tracking-wider text-sky-200">
                {isAr ? 'التسمية المخصصة' : 'CUSTOM NAME'} ({isAr ? slotCfg.titleAr : slotCfg.titleEn})
              </label>
              <input
                type="text"
                value={meta?.customName || ''}
                onChange={(e) => onRenameAsset(activeSlot, e.target.value)}
                maxLength={32}
                placeholder={isAr ? 'اكتب الاسم هنا...' : 'Enter custom name...'}
                className="w-full h-9 px-3 bg-[#020a18] border border-sky-300/45 text-white text-sm outline-none focus:border-white"
              />
            </div>
          )}

          {/* === SMART COLOR SCANNER + FULL-SPECTRUM COLOR PICKERS + PART ROLE FIXER === */}
          {activeSlot === 'player_car' && (
            <div className="border border-sky-300/40 bg-[#051226]/95 p-3.5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-display font-black text-sky-200">
                  <Paintbrush className="w-4 h-4 text-amber-300" />
                  {isAr
                    ? 'الألوان الدقيقة لكل فريق (مع تصحيح الأماكن الخاطئة)'
                    : 'PRECISION TEAM COLORS & PART FIXER'}
                </div>

                {/* Live team preview switch */}
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setTeamPreview('blue')}
                    className={`px-3 py-1 text-[10px] font-display font-black border cursor-pointer ${
                      loadout.previewTeam === 'blue'
                        ? 'bg-sky-500 text-white border-white'
                        : 'bg-[#081a36] text-sky-200 border-white/20'
                    }`}
                  >
                    {isAr ? 'معاينة الأزرق' : 'BLUE'}
                  </button>
                  <button
                    onClick={() => setTeamPreview('orange')}
                    className={`px-3 py-1 text-[10px] font-display font-black border cursor-pointer ${
                      loadout.previewTeam === 'orange'
                        ? 'bg-orange-500 text-white border-white'
                        : 'bg-[#081a36] text-orange-200 border-white/20'
                    }`}
                  >
                    {isAr ? 'معاينة البرتقالي' : 'ORANGE'}
                  </button>
                </div>
              </div>

              {/* Full Spectrum Color Pickers for BOTH Teams */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { key: 'bluePrimary' as const, ar: 'أساسي أزرق', en: 'Blue Primary' },
                  { key: 'blueAccent' as const, ar: 'فرعي أزرق', en: 'Blue Accent' },
                  { key: 'orangePrimary' as const, ar: 'أساسي برتقالي', en: 'Orange Primary' },
                  { key: 'orangeAccent' as const, ar: 'فرعي برتقالي', en: 'Orange Accent' },
                ].map((c) => (
                  <label
                    key={c.key}
                    className="flex flex-col gap-1 bg-[#081a36] border border-white/15 p-2 cursor-pointer hover:border-sky-300/60"
                  >
                    <span className="text-[10px] font-display font-bold text-sky-100">
                      {isAr ? c.ar : c.en}
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={loadout[c.key]}
                        onChange={(e) => onChangeLoadout({ ...loadout, [c.key]: e.target.value })}
                        className="w-9 h-7 border border-white/30 bg-transparent cursor-pointer"
                      />
                      <span className="font-mono-num text-[10px] text-slate-300 uppercase">
                        {loadout[c.key]}
                      </span>
                    </div>
                  </label>
                ))}
              </div>

              {/* Color Mode Switch */}
              <div className="flex flex-wrap gap-2">
                {COLOR_MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => onChangeColorSettings('player_car', m.id, currentOverrides)}
                    className={`flex-1 min-w-[110px] h-9 border text-[11px] font-display font-bold cursor-pointer transition ${
                      colorMode === m.id
                        ? 'bg-sky-200 text-[#07203d] border-white'
                        : 'bg-[#081a36] text-sky-100 border-white/15 hover:border-sky-300/50'
                    }`}
                  >
                    {isAr ? m.ar : m.en}
                  </button>
                ))}
              </div>

              {/* Scan Report + 1-Click Per-Part Role Override */}
              {scanReport && scanReport.parts.length > 0 && (
                <div className="border-t border-white/10 pt-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-display font-bold text-emerald-300">
                      {isAr
                        ? `تم فحص ${scanReport.totalMeshes} جزء: ${scanReport.bodyCount} أساسي · ${scanReport.accentCount} فرعي · ${scanReport.keptOriginalCount} أصلي`
                        : `Scanned ${scanReport.totalMeshes} parts: ${scanReport.bodyCount} body · ${scanReport.accentCount} accent · ${scanReport.keptOriginalCount} kept original`}
                    </span>
                    {Object.keys(currentOverrides).length > 0 && (
                      <button
                        onClick={handleResetOverrides}
                        className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 border border-white/20 text-[10px] text-sky-200 cursor-pointer"
                      >
                        {isAr ? 'إعادة التصنيف التلقائي' : 'Reset Auto Scan'}
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-300">
                    {isAr
                      ? 'إذا لاحظت أي مكان ملوّن بالخطأ (مثلاً كفر أو زجاج أو لمبة)، اختر دوره الصحيح من الأزرار بجانبه وسيُحدّث فوراً:'
                      : 'If any part is colored incorrectly (e.g., wheel, glass, or light), click its true role below to fix it live:'}
                  </p>
                  <div className="max-h-[190px] overflow-y-auto space-y-1.5 pr-1">
                    {scanReport.parts.map((part) => (
                      <div
                        key={part.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-[#020a18]/90 border border-white/10 px-2.5 py-1.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-white truncate">
                            {part.name}
                          </div>
                          <div className="text-[9px] text-slate-400">
                            {part.volumePct.toFixed(1)}% · {part.hasTexture ? (isAr ? 'مع خامة' : 'textured') : (isAr ? 'لون صلب' : 'solid')}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {ROLE_OPTIONS.map((ro) => {
                            const active =
                              part.role === ro.id ||
                              (ro.id === 'trim' &&
                                (part.role === 'wheel' || part.role === 'glass' || part.role === 'light' || part.role === 'trim'));
                            return (
                              <button
                                key={ro.id}
                                onClick={() => handleSetPartRole(part.id, ro.id)}
                                className={`px-2 py-0.5 border text-[9.5px] font-display font-bold cursor-pointer ${
                                  active
                                    ? ro.cls
                                    : 'bg-transparent text-slate-400 border-white/10 hover:border-white/40'
                                }`}
                              >
                                {isAr ? ro.ar : ro.en}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* === PER-BOT INDIVIDUAL CAR SELECTOR === */}
          {activeSlot === 'bot_car' && (
            <div className="space-y-3">
              <div className="border border-sky-300/35 bg-[#051226]/95 p-3.5 space-y-2.5">
                <input
                  ref={botFileInputRef}
                  type="file"
                  accept={SUPPORTED_3D_ACCEPT}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    const targetSlot = pendingBotSlotRef.current;
                    if (f && targetSlot && onImportBotSlotFile) {
                      onImportBotSlotFile(targetSlot, f);
                    }
                    e.target.value = '';
                  }}
                />
                <div className="font-display font-bold text-xs tracking-wider text-sky-200">
                  {isAr
                    ? 'اختر سيارة أو ملف 3D من ملفاتك لكل روبوت على حدة'
                    : 'CHOOSE A 3D FILE, SAVED CAR, OR BODY FOR EACH BOT'}
                </div>
                <div className="space-y-2 max-h-[265px] overflow-y-auto pr-1">
                  {slotsList.map((slot) => {
                    const chosenSaved = savedCars.find((sc) => sc.id === slot.savedCarId);
                    const selectVal = slot.customFileHash
                      ? `file:${slot.customFileHash}`
                      : slot.savedCarId
                        ? `saved:${slot.savedCarId}`
                        : slot.useSharedCustomBot
                          ? 'shared_bot'
                          : slot.body;
                    // Build deduplicated list of all available 3D files (including active player/bot files!)
                    const fileMap = new Map<string, string>();
                    if (assets.player_car?.fileHash) {
                      fileMap.set(
                        assets.player_car.fileHash,
                        assets.player_car.customName || assets.player_car.fileName
                      );
                    }
                    if (assets.bot_car?.fileHash) {
                      fileMap.set(
                        assets.bot_car.fileHash,
                        assets.bot_car.customName || assets.bot_car.fileName
                      );
                    }
                    for (const sf of stored3DFiles) {
                      if (!fileMap.has(sf.hash)) fileMap.set(sf.hash, sf.fileName);
                    }
                    const availableFiles = Array.from(fileMap.entries());

                    return (
                      <div
                        key={slot.slotId}
                        className={`flex flex-col sm:flex-row sm:items-center gap-2 p-2 border ${
                          slot.team === 'blue'
                            ? 'bg-sky-950/35 border-sky-400/35'
                            : 'bg-orange-950/35 border-orange-400/35'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-[96px]">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              slot.team === 'blue' ? 'bg-sky-400' : 'bg-orange-400'
                            }`}
                          />
                          <span className="text-[11px] font-display font-bold text-white">
                            {isAr
                              ? slot.team === 'blue'
                                ? `أزرق ${slot.slotId.split('_')[1]}`
                                : `برتقالي ${Number(slot.slotId.split('_')[1]) + 1}`
                              : slot.label}
                          </span>
                        </div>

                        <input
                          type="text"
                          value={slot.name}
                          onChange={(e) => updateBotSlot(slot.slotId, { name: e.target.value })}
                          maxLength={16}
                          className="h-8 px-2 bg-[#020a18] border border-white/20 text-white text-xs w-full sm:w-24 outline-none focus:border-white"
                        />

                        {slot.customFileHash ? (
                          <span className="px-1.5 py-0.5 bg-emerald-700/80 text-white text-[9px] font-black shrink-0 w-fit">
                            3D
                          </span>
                        ) : (
                          chosenSaved?.thumbnailDataUrl && (
                            <img
                              src={chosenSaved.thumbnailDataUrl}
                              alt={chosenSaved.name}
                              className="w-12 h-7 object-cover border border-white/30 shrink-0"
                            />
                          )
                        )}

                        <select
                          value={selectVal}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val.startsWith('file:')) {
                              const hash = val.slice(5);
                              const fName = fileMap.get(hash) || '3D Model';
                              updateBotSlot(slot.slotId, {
                                customFileHash: hash,
                                customFileName: fName,
                                customYawDeg: slot.customYawDeg ?? 0,
                                savedCarId: undefined,
                                useSharedCustomBot: false,
                              });
                            } else if (val.startsWith('saved:')) {
                              updateBotSlot(slot.slotId, {
                                savedCarId: val.slice(6),
                                customFileHash: undefined,
                                customFileName: undefined,
                                useSharedCustomBot: false,
                              });
                            } else if (val === 'shared_bot') {
                              updateBotSlot(slot.slotId, {
                                useSharedCustomBot: true,
                                customFileHash: undefined,
                                customFileName: undefined,
                                savedCarId: undefined,
                              });
                            } else {
                              updateBotSlot(slot.slotId, {
                                body: val as CarBodyId,
                                customFileHash: undefined,
                                customFileName: undefined,
                                savedCarId: undefined,
                                useSharedCustomBot: false,
                              });
                            }
                          }}
                          className="flex-1 h-8 px-2 bg-[#020a18] border border-sky-300/40 text-white text-xs outline-none focus:border-white cursor-pointer min-w-[140px]"
                        >
                          {availableFiles.length > 0 && (
                            <optgroup label={isAr ? '— ملفات 3D التي رفعتها —' : '— Your 3D Files —'}>
                              {availableFiles.map(([hash, name]) => (
                                <option key={hash} value={`file:${hash}`}>
                                  📦 {name}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {savedCars.length > 0 && (
                            <optgroup label={isAr ? '— سياراتك المحفوظة بصورها —' : '— Saved Garage Cars —'}>
                              {savedCars.map((sc) => (
                                <option key={sc.id} value={`saved:${sc.id}`}>
                                  ★ {sc.name}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {assets.bot_car && (
                            <option value="shared_bot">
                              {isAr
                                ? `ملف الروبوت العام: ${assets.bot_car.customName || assets.bot_car.fileName}`
                                : `Shared Bot: ${assets.bot_car.customName || assets.bot_car.fileName}`}
                            </option>
                          )}
                          <optgroup label={isAr ? '— السيارات الأصلية —' : '— Stock Bodies —'}>
                            <option value="octane">{isAr ? 'شكل: Octane' : 'Body: Octane'}</option>
                            <option value="dominus">{isAr ? 'شكل: Dominus' : 'Body: Dominus'}</option>
                            <option value="fennec">{isAr ? 'شكل: Fennec' : 'Body: Fennec'}</option>
                          </optgroup>
                        </select>

                        <div className="flex items-center gap-1 shrink-0">
                          {onImportBotSlotFile && (
                            <button
                              type="button"
                              onClick={() => {
                                pendingBotSlotRef.current = slot.slotId;
                                botFileInputRef.current?.click();
                              }}
                              className="h-8 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-display font-bold flex items-center gap-1 cursor-pointer"
                              title={isAr ? 'اختر ملف 3D من جهازك لهذا الروبوت' : 'Pick a 3D file for this bot'}
                            >
                              <Upload className="w-3 h-3" />
                              {isAr ? 'ملف' : 'FILE'}
                            </button>
                          )}
                          {slot.customFileHash && (
                            <button
                              type="button"
                              onClick={() =>
                                updateBotSlot(slot.slotId, {
                                  customYawDeg: ((slot.customYawDeg ?? 0) + 90) % 360,
                                })
                              }
                              className="h-8 px-2 bg-[#0b2a52] hover:bg-sky-600 border border-sky-300/40 text-white text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                              title={isAr ? 'تدوير 90°' : 'Rotate 90°'}
                            >
                              <RotateCw className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border border-sky-300/30 bg-[#051226]/90 p-3 space-y-2">
                  <div className="text-[11px] font-display font-bold tracking-wider text-sky-200">
                    {isAr ? 'شكل سيارات الروبوتات العام' : 'DEFAULT BOT BODY STYLE'}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {BODY_MODES.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => onChangeBotSettings({ ...botSettings, bodyMode: m.id })}
                        className={`h-8 border text-[11px] font-display font-black cursor-pointer transition ${
                          botSettings.bodyMode === m.id
                            ? 'bg-sky-200 text-[#07203d] border-white'
                            : 'bg-[#081a36] text-sky-100 border-white/15 hover:border-sky-300/50'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border border-sky-300/30 bg-[#051226]/90 p-3 space-y-2">
                  <div className="text-[11px] font-display font-bold tracking-wider text-sky-200">
                    {isAr ? 'أسماء سريعة (افصل بفاصلة)' : 'QUICK BOT NAMES'}
                  </div>
                  <input
                    type="text"
                    value={botNamesInput}
                    onChange={(e) => applyBotNames(e.target.value)}
                    placeholder="Maverick, Viper, Falcon..."
                    className="w-full h-9 px-3 bg-[#020a18] border border-sky-300/45 text-white text-xs outline-none focus:border-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Arena Scale Slider */}
          {activeSlot === 'arena' && (
            <div className="border border-sky-300/30 bg-[#051226]/90 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-display font-bold tracking-wider text-sky-200">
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
            </div>
          )}

          {/* Saved Balls / Saved Arenas Library right inside Studio */}
          {(activeSlot === 'ball' || activeSlot === 'arena') && (() => {
            const list = activeSlot === 'ball' ? savedBalls : savedArenas;
            const onEquip = activeSlot === 'ball' ? onEquipSavedBall : onEquipSavedArena;
            const onUpdate = activeSlot === 'ball' ? onUpdateSavedBall : onUpdateSavedArena;
            const onDelete = activeSlot === 'ball' ? onDeleteSavedBall : onDeleteSavedArena;
            return (
              <div className="border border-sky-300/35 bg-[#051226]/90 p-3 space-y-2.5">
                <div className="font-display font-bold text-xs tracking-wider text-sky-200">
                  {activeSlot === 'ball'
                    ? isAr
                      ? `الكور المحفوظة في الكراج (${list.length})`
                      : `SAVED BALLS IN GARAGE (${list.length})`
                    : isAr
                      ? `المراحل المحفوظة في الكراج (${list.length})`
                      : `SAVED STAGES IN GARAGE (${list.length})`}
                </div>
                {list.length === 0 ? (
                  <div className="text-[11px] text-slate-400 py-3 text-center">
                    {activeSlot === 'ball'
                      ? isAr
                        ? 'لم تحفظ أي كورة بعد. ارفع ملف 3D بالأعلى ثم اختر اسماً وصورة واضغط «حفظ في الكراج».'
                        : 'No saved balls yet. Upload a 3D file above, set a name & image, and save it.'
                      : isAr
                        ? 'لم تحفظ أي مرحلة بعد. ارفع ملف 3D بالأعلى ثم اختر اسماً وصورة واضغط «حفظ في الكراج».'
                        : 'No saved stages yet. Upload a 3D file above, set a name & image, and save it.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {list.map((item) => {
                      const isEditing =
                        editingItem &&
                        editingItem.kind === activeSlot &&
                        editingItem.id === item.id;
                      return (
                        <div
                          key={item.id}
                          className="border border-sky-300/35 bg-[#020a18] overflow-hidden flex flex-col"
                        >
                          <div className="relative h-[86px] bg-[#06152c] overflow-hidden flex items-center justify-center">
                            {(isEditing ? editingItem.thumb : item.thumbnailDataUrl) ? (
                              <img
                                src={isEditing ? editingItem.thumb : item.thumbnailDataUrl}
                                alt={item.name}
                                className={`w-full h-full ${isEditing && editingItem.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
                                style={isEditing ? { transform: `scale(${editingItem.zoom})` } : undefined}
                              />
                            ) : (
                              <span className="text-[10px] text-slate-500 uppercase">
                                {activeSlot === 'ball' ? 'BALL 3D' : 'STAGE 3D'}
                              </span>
                            )}
                            {isEditing && (
                              <button
                                type="button"
                                onClick={() => editThumbInputRef.current?.click()}
                                className="absolute bottom-1 right-1 px-2 py-0.5 bg-emerald-600 text-white text-[9px] font-bold flex items-center gap-1 cursor-pointer z-10"
                              >
                                <ImagePlus className="w-2.5 h-2.5" />
                                {isAr ? 'تغيير الصورة' : 'Image'}
                              </button>
                            )}
                          </div>
                          <div className="p-2 space-y-1.5">
                            {isEditing ? (
                              <>
                                <input
                                  type="text"
                                  value={editingItem.name}
                                  onChange={(e) =>
                                    setEditingItem({ ...editingItem, name: e.target.value })
                                  }
                                  maxLength={32}
                                  className="w-full h-7 px-2 bg-[#081a36] border border-sky-300/50 text-white text-xs outline-none"
                                />
                                <div className="flex items-center gap-1 text-[9px] text-sky-100">
                                  <span>{isAr ? 'الحجم' : 'Size'}</span>
                                  <input
                                    type="range"
                                    min={0.5}
                                    max={2.5}
                                    step={0.05}
                                    value={editingItem.zoom}
                                    onChange={(e) =>
                                      setEditingItem({
                                        ...editingItem,
                                        zoom: parseFloat(e.target.value),
                                      })
                                    }
                                    className="flex-1 accent-emerald-400 cursor-pointer"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingItem({
                                        ...editingItem,
                                        fit: editingItem.fit === 'cover' ? 'contain' : 'cover',
                                      })
                                    }
                                    className="px-1 py-0.5 bg-[#0b2a52] border border-sky-300/40 text-white cursor-pointer"
                                  >
                                    {editingItem.fit === 'cover'
                                      ? isAr ? 'ملء' : 'FILL'
                                      : isAr ? 'كامل' : 'FIT'}
                                  </button>
                                </div>
                                <div className="flex gap-1">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const baked = editingItem.thumb
                                        ? await renderScaledThumbnail(
                                            editingItem.thumb,
                                            editingItem.zoom,
                                            editingItem.fit
                                          )
                                        : '';
                                      onUpdate?.(item.id, {
                                        name: editingItem.name.trim() || item.name,
                                        thumbnailDataUrl: baked,
                                      });
                                      setEditingItem(null);
                                    }}
                                    className="flex-1 py-1 bg-emerald-500 text-slate-950 font-bold text-[10px] cursor-pointer"
                                  >
                                    {isAr ? 'حفظ' : 'SAVE'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingItem(null)}
                                    className="px-2 py-1 bg-slate-700 text-white text-[10px] cursor-pointer"
                                  >
                                    {isAr ? 'إلغاء' : 'CANCEL'}
                                  </button>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="text-xs font-display font-bold text-white truncate">
                                  {item.name}
                                </div>
                                <div className="flex gap-1">
                                  <button
                                    type="button"
                                    onClick={() => onEquip?.(item)}
                                    className="flex-1 py-1 bg-sky-200 hover:bg-white text-[#07203d] font-display font-black text-[10px] cursor-pointer"
                                  >
                                    {isAr ? 'تجهيز' : 'EQUIP'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingItem({
                                        kind: activeSlot,
                                        id: item.id,
                                        name: item.name,
                                        thumb: item.thumbnailDataUrl,
                                        zoom: 1,
                                        fit: 'cover',
                                      })
                                    }
                                    className="px-2 py-1 bg-[#0b2a52] hover:bg-sky-600 text-white cursor-pointer"
                                    title={isAr ? 'تعديل الاسم والصورة' : 'Edit name & image'}
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDelete?.(item.id)}
                                    className="px-2 py-1 bg-rose-900/80 hover:bg-rose-700 text-white cursor-pointer"
                                    title={isAr ? 'حذف' : 'Delete'}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Transform & Reset Actions */}
          <div className="flex flex-wrap gap-2">
            {slotCfg.allowRotate && (
              <button
                onClick={() => onRotateAsset(activeSlot)}
                disabled={!meta?.fileName}
                className={`flex-1 min-w-[140px] h-10 px-4 border font-display font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer ${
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
              className={`flex-1 min-w-[140px] h-10 px-4 border font-display font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer ${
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
            {isAr
              ? 'يتم الحفظ تلقائياً بدون إنترنت ببصمة SHA-256 بدون تكرار الملفات.'
              : 'Auto-saved offline using SHA-256 deduplication.'}
          </span>
          <button
            onClick={onClose}
            className="px-5 py-1.5 bg-white text-[#07203d] font-display font-black text-xs uppercase cursor-pointer hover:bg-sky-100"
          >
            {isAr ? 'تم' : 'DONE'}
          </button>
        </div>
      </div>
    </div>
  );
}
