import { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Box,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  FileCode2,
  Flame,
  Flag,
  Layers,
  LayoutGrid,
  Paintbrush,
  Pencil,
  Plus,
  RotateCw,
  Shuffle,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  ACCENT_PALETTE,
  BLUE_PALETTE,
  BOOSTS,
  CAR_BODIES,
  DECALS,
  GOAL_EXPLOSIONS,
  ORANGE_PALETTE,
  TOPPERS,
  WHEELS,
} from '../data/presets';
import { ANTENNAS, BLUEPRINTS, INVENTORY_ITEMS } from '../data/catalog';
import { CarLoadout, CarPreset, CareerStats, GameOptions } from '../types';
import { SUPPORTED_3D_ACCEPT } from '../game/customCarLoader';
import { SavedCarDesign } from '../utils/customModelStore';
import { BottomBar } from './BottomBar';

interface GaragePanelProps {
  loadout: CarLoadout;
  presets: CarPreset[];
  stats: CareerStats;
  options: GameOptions;
  onBack: () => void;
  onChangeLoadout: (next: CarLoadout) => void;
  onSavePreset: (name: string) => void;
  onSelectPreset: (preset: CarPreset) => void;
  onDeletePreset?: (presetId: string) => void;
  onRenamePreset?: (presetId: string, name: string) => void;
  onBuildBlueprint?: (bpId: string, cost: number, apply: Partial<CarLoadout>) => void;
  onToggleFavoriteItem?: (itemId: string) => void;
  onTradeInUpgrade?: (tier: 'coreSpecial' | 'bpImport' | 'bpExotic', rewardCredits: number) => void;
  onTogglePartyBot?: () => void;
  onOpenFriends?: () => void;
  customCarName?: string | null;
  customCarError?: string | null;
  onImportCustomCar?: (file: File) => void;
  onRotateCustomCar?: () => void;
  onResetCustomCar?: () => void;
  onOpenStudio?: () => void;
  onOpenGallery?: (tab?: 'saved' | 'balls' | 'arenas' | 'community') => void;
  savedCars?: SavedCarDesign[];
  onEquipSavedCar?: (car: SavedCarDesign) => void;
}

type GarageView = 'hub' | 'customize' | 'inventory' | 'blueprints' | 'tradein';
type CustTab = 'body' | 'decal' | 'paint' | 'wheels' | 'boost' | 'topper' | 'antenna' | 'explosion';
type InvTab = 'all' | 'body' | 'decal' | 'wheels' | 'boost' | 'topper' | 'antenna' | 'explosion';

export function GaragePanel({
  loadout,
  presets,
  stats,
  options,
  onBack,
  onChangeLoadout,
  onSavePreset,
  onSelectPreset,
  onDeletePreset,
  onRenamePreset,
  onBuildBlueprint,
  onToggleFavoriteItem,
  onTradeInUpgrade,
  onTogglePartyBot,
  onOpenFriends,
  customCarName,
  customCarError,
  onImportCustomCar,
  onRotateCustomCar,
  onResetCustomCar,
  onOpenStudio,
  onOpenGallery,
  savedCars = [],
  onEquipSavedCar,
}: GaragePanelProps) {
  const isAr = options.language === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [view, setView] = useState<GarageView>('hub');
  const [presetIdx, setPresetIdx] = useState(0);
  const [custTab, setCustTab] = useState<CustTab>('body');
  const [invTab, setInvTab] = useState<InvTab>('all');
  const [selectedBpId, setSelectedBpId] = useState<string>(BLUEPRINTS[0].id);
  const [selectedInvId, setSelectedInvId] = useState<string>(INVENTORY_ITEMS[0].id);
  const [selectedTradeKey, setSelectedTradeKey] = useState<string>('bpBM');
  const [renameMode, setRenameMode] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [equippedSavedId, setEquippedSavedId] = useState<string | null>(null);
  const [bodyCardSize, setBodyCardSize] = useState<'sm' | 'md' | 'lg'>(() => {
    try {
      const saved = localStorage.getItem('rl_body_card_size_v1');
      if (saved === 'sm' || saved === 'md' || saved === 'lg') return saved;
    } catch {
      // ignore
    }
    return 'md';
  });
  const setAndSaveBodySize = (sz: 'sm' | 'md' | 'lg') => {
    setBodyCardSize(sz);
    try {
      localStorage.setItem('rl_body_card_size_v1', sz);
    } catch {
      // ignore
    }
  };

  const openGlbPicker = () => {
    fileInputRef.current?.click();
  };

  const safePreset = presets[presetIdx % Math.max(1, presets.length)] || presets[0];
  const isBlue = loadout.previewTeam === 'blue';
  const tradeCounts = stats.tradeInCounts || {
    coreSpecial: 2,
    coreDeluxe: 0,
    coreImport: 0,
    coreExotic: 0,
    coreBM: 0,
    tournSpecial: 0,
    tournDeluxe: 0,
    tournImport: 0,
    tournExotic: 0,
    tournBM: 0,
    bpDeluxe: 0,
    bpImport: 2,
    bpExotic: 3,
    bpBM: 0,
  };

  const update = <K extends keyof CarLoadout>(key: K, value: CarLoadout[K]) => {
    onChangeLoadout({ ...loadout, [key]: value });
  };

  const cyclePreset = (delta: number) => {
    if (!presets.length) return;
    const next = (presetIdx + delta + presets.length) % presets.length;
    setPresetIdx(next);
    onSelectPreset(presets[next]);
  };

  const randomizeCar = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    onChangeLoadout({
      ...loadout,
      body: pick(CAR_BODIES).id,
      decal: pick(DECALS).id,
      wheels: pick(WHEELS).id,
      boost: pick(BOOSTS).id,
      topper: pick(TOPPERS).id,
      antenna: pick(ANTENNAS).id,
      goalExplosion: pick(GOAL_EXPLOSIONS).id,
      bluePrimary: pick(BLUE_PALETTE),
      orangePrimary: pick(ORANGE_PALETTE),
      blueAccent: pick(ACCENT_PALETTE),
      orangeAccent: pick(ACCENT_PALETTE),
    });
  };

  const goBack = () => {
    if (view === 'hub') onBack();
    else setView('hub');
  };

  const custTabs: { id: CustTab; icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    { id: 'body', icon: Car, label: 'BODY' },
    { id: 'decal', icon: Layers, label: 'DECAL' },
    { id: 'paint', icon: Paintbrush, label: 'PAINT' },
    { id: 'wheels', icon: CircleDot, label: 'WHEELS' },
    { id: 'boost', icon: Flame, label: 'BOOST' },
    { id: 'topper', icon: Award, label: 'TOPPER' },
    { id: 'antenna', icon: Flag, label: 'ANTENNA' },
    { id: 'explosion', icon: Sparkles, label: 'EXPLOSION' },
  ];

  const invTabs: { id: InvTab; icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    { id: 'all', icon: LayoutGrid, label: 'ALL ITEMS' },
    { id: 'body', icon: Car, label: 'BODIES' },
    { id: 'decal', icon: Layers, label: 'DECALS' },
    { id: 'wheels', icon: CircleDot, label: 'WHEELS' },
    { id: 'boost', icon: Flame, label: 'BOOSTS' },
    { id: 'topper', icon: Award, label: 'TOPPERS' },
    { id: 'antenna', icon: Flag, label: 'ANTENNAS' },
    { id: 'explosion', icon: Sparkles, label: 'EXPLOSIONS' },
  ];

  const filteredInventory = INVENTORY_ITEMS.filter((item) => {
    if (invTab !== 'all' && item.category !== invTab) return false;
    if (onlyFavs && !(stats.favoriteItems || []).includes(item.id)) return false;
    return true;
  });

  const activeInvItem = filteredInventory.find((x) => x.id === selectedInvId) || INVENTORY_ITEMS[0];
  const activeBp = BLUEPRINTS.find((b) => b.id === selectedBpId) || BLUEPRINTS[0];
  const isBpBuilt = (stats.builtBlueprints || []).includes(activeBp.id);

  // Body card metadata matching IMG_1235
  const bodyDisplay = [
    { id: 'dominus' as const, name: 'Breakout', sub: 'Base Body', wins: Math.max(2, Math.floor((stats.wins || 0) * 0.25)) },
    { id: 'fennec' as const, name: 'Merc', sub: 'Base Body', wins: Math.max(1, Math.floor((stats.wins || 0) * 0.15)) },
    { id: 'octane' as const, name: 'Octane', sub: 'Base Body', wins: 14 + (stats.wins || 0) },
  ];
  const activeBodyCard = bodyDisplay.find((b) => b.id === loadout.body) || bodyDisplay[2];

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between select-none">
      <input
        ref={fileInputRef}
        type="file"
        accept={SUPPORTED_3D_ACCEPT}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportCustomCar?.(file);
          e.target.value = '';
        }}
      />
      {/* Subtle left-side dim ONLY when inside tabbed panels so 3D car stays crystal clear! */}
      {view !== 'hub' && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              view === 'tradein'
                ? 'linear-gradient(120deg, rgba(8,22,52,0.92) 0%, rgba(12,32,72,0.88) 60%, rgba(80,30,10,0.68) 100%)'
                : 'linear-gradient(90deg, rgba(4,12,26,0.58) 0%, rgba(4,12,26,0.18) 46%, rgba(4,12,26,0.0) 70%)',
          }}
        />
      )}

      {/* === 1. GARAGE HUB (IMG_1229) === */}
      {view === 'hub' && (
        <div className="relative z-10 flex-1 flex items-end pb-24 px-5 sm:px-8 pointer-events-none">
          <div className="w-[295px] flex flex-col gap-1.5 pointer-events-auto">
            {/* PRESET SWITCHER */}
            <div className="flex items-center justify-between px-1 mb-0.5">
              <button
                onClick={() => cyclePreset(-1)}
                className="flex items-center gap-1 px-1.5 py-0.5 bg-slate-900/80 border border-white/25 text-[10px] font-bold text-slate-200 hover:text-white cursor-pointer"
              >
                <ChevronLeft className="w-3 h-3" /> LB
              </button>
              <span className="font-display italic font-light text-2xl tracking-widest text-sky-100 uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] truncate max-w-[175px]">
                {safePreset ? safePreset.name : `PRESET ${presetIdx + 1}`}
              </span>
              <button
                onClick={() => cyclePreset(1)}
                className="flex items-center gap-1 px-1.5 py-0.5 bg-slate-900/80 border border-white/25 text-[10px] font-bold text-slate-200 hover:text-white cursor-pointer"
              >
                RB <ChevronRight className="w-3 h-3" />
              </button>
            </div>

            <button
              onClick={() => setView('customize')}
              className="h-9 px-3 flex items-center justify-between bg-gradient-to-r from-sky-200 via-white to-sky-100 border-2 border-white shadow-[0_0_22px_rgba(125,211,252,0.75)] text-[#07203d] font-display font-black text-xs tracking-[0.14em] uppercase cursor-pointer"
              style={{ transform: 'skewX(-10deg)' }}
            >
              <span className="flex items-center gap-2" style={{ transform: 'skewX(10deg)' }}>
                <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] inline-flex items-center justify-center">A</span>
                {isAr ? 'تخصيص السيارة' : 'CUSTOMIZE CAR'}
              </span>
              <span className="w-2.5 h-2.5 rotate-45 bg-amber-400 border border-amber-700" style={{ transform: 'skewX(10deg) rotate(45deg)' }} />
            </button>

            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  const nextNum = presets.length + 1;
                  onSavePreset(`PRESET ${nextNum}`);
                  setPresetIdx(presets.length);
                }}
                className="flex-1 h-8 px-3 flex items-center gap-1.5 bg-black/78 hover:bg-[#0d274d] border border-white/20 text-white font-display font-bold text-[11px] tracking-widest uppercase cursor-pointer"
                style={{ transform: 'skewX(-10deg)' }}
              >
                <span className="flex items-center gap-1.5" style={{ transform: 'skewX(10deg)' }}>
                  <Plus className="w-3.5 h-3.5 text-sky-300" />
                  CREATE NEW PRESET
                </span>
              </button>
              <button
                onClick={() => {
                  setRenameText(safePreset?.name || 'PRESET');
                  setRenameMode(true);
                }}
                title="Rename preset"
                className="w-8 h-8 flex items-center justify-center bg-black/78 hover:bg-[#0d274d] border border-white/20 text-white cursor-pointer"
                style={{ transform: 'skewX(-10deg)' }}
              >
                <Pencil className="w-3.5 h-3.5" style={{ transform: 'skewX(10deg)' }} />
              </button>
              <button
                onClick={() => {
                  if (presets.length > 1 && safePreset) {
                    onDeletePreset?.(safePreset.id);
                    setPresetIdx(0);
                  }
                }}
                title="Delete preset"
                className="w-8 h-8 flex items-center justify-center bg-black/78 hover:bg-rose-900 border border-white/20 text-white cursor-pointer"
                style={{ transform: 'skewX(-10deg)' }}
              >
                <Trash2 className="w-3.5 h-3.5" style={{ transform: 'skewX(10deg)' }} />
              </button>
            </div>

            <button
              onClick={() => setView('tradein')}
              className="h-8 px-3 flex items-center justify-between bg-black/78 hover:bg-[#0d274d] border border-white/20 text-white font-display font-bold text-[11px] tracking-widest uppercase cursor-pointer"
              style={{ transform: 'skewX(-10deg)' }}
            >
              <span style={{ transform: 'skewX(10deg)' }}>TRADE IN</span>
              <span className="w-2.5 h-2.5 rotate-45 bg-amber-400" style={{ transform: 'skewX(10deg) rotate(45deg)' }} />
            </button>

            <button
              onClick={() => setView('inventory')}
              className="h-8 px-3 flex items-center justify-between bg-black/78 hover:bg-[#0d274d] border border-white/20 text-white font-display font-bold text-[11px] tracking-widest uppercase cursor-pointer"
              style={{ transform: 'skewX(-10deg)' }}
            >
              <span style={{ transform: 'skewX(10deg)' }}>MANAGE INVENTORY</span>
            </button>

            <button
              onClick={() => setView('blueprints')}
              className="h-8 px-3 flex items-center justify-between bg-black/78 hover:bg-[#0d274d] border border-white/20 text-white font-display font-bold text-[11px] tracking-widest uppercase cursor-pointer"
              style={{ transform: 'skewX(-10deg)' }}
            >
              <span style={{ transform: 'skewX(10deg)' }}>BLUEPRINTS</span>
              <span className="flex items-center gap-1 font-mono-num text-xs text-sky-300" style={{ transform: 'skewX(10deg)' }}>
                <FileCode2 className="w-3.5 h-3.5" />
                {BLUEPRINTS.length}
              </span>
            </button>

            <button
              onClick={openGlbPicker}
              className="h-8 px-3 flex items-center justify-between bg-emerald-700/85 hover:bg-emerald-600 border border-emerald-300/60 text-white font-display font-bold text-[11px] tracking-widest uppercase cursor-pointer"
              style={{ transform: 'skewX(-10deg)' }}
            >
              <span className="flex items-center gap-1.5" style={{ transform: 'skewX(10deg)' }}>
                <Upload className="w-3.5 h-3.5" />
                {customCarName ? 'CHANGE 3D CAR' : 'IMPORT 3D CAR (ALL FORMATS)'}
              </span>
            </button>

            <button
              onClick={onOpenStudio}
              className="h-8 px-3 flex items-center justify-between bg-sky-700/90 hover:bg-sky-500 border border-sky-200/70 text-white font-display font-bold text-[11px] tracking-widest uppercase cursor-pointer"
              style={{ transform: 'skewX(-10deg)' }}
            >
              <span className="flex items-center gap-1.5" style={{ transform: 'skewX(10deg)' }}>
                <Box className="w-3.5 h-3.5" />
                {isAr
                  ? 'استوديو 3D: ألوان / روبوتات / مراحل'
                  : '3D STUDIO: BOTS / BALL / ARENA'}
              </span>
            </button>

            <button
              onClick={() => onOpenGallery?.('saved')}
              className="h-8 px-3 flex items-center justify-between bg-amber-600/90 hover:bg-amber-500 border border-amber-200/70 text-white font-display font-bold text-[11px] tracking-widest uppercase cursor-pointer"
              style={{ transform: 'skewX(-10deg)' }}
            >
              <span className="flex items-center gap-1.5" style={{ transform: 'skewX(10deg)' }}>
                <Sparkles className="w-3.5 h-3.5" />
                {isAr
                  ? 'الكراج المحفوظ: سيارات / كور / مراحل'
                  : 'SAVED: CARS · BALLS · STAGES'}
              </span>
            </button>

            {customCarName && (
              <div className="flex items-center gap-1">
                <div className="flex-1 h-7 px-2 bg-[#071f3b]/90 border border-emerald-400/50 text-[10px] font-display text-emerald-200 flex items-center truncate">
                  ✓ {customCarName}
                </div>
                <button
                  onClick={onRotateCustomCar}
                  title="Rotate 90°"
                  className="h-7 px-2 bg-[#0b2a52] hover:bg-sky-600 border border-sky-300/40 text-white text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" /> 90°
                </button>
                <button
                  onClick={onResetCustomCar}
                  title="Reset to default Octane"
                  className="h-7 px-2 bg-rose-900/85 hover:bg-rose-700 border border-rose-300/40 text-white text-[10px] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}

            {customCarError && (
              <div className="text-[10px] text-rose-300 bg-rose-950/80 border border-rose-400/40 px-2 py-1">
                {customCarError}
              </div>
            )}

            <p className="text-[11px] text-white/85 drop-shadow mt-1">
              {options.language === 'ar' ? 'خصّص سيارتك وإعداداتها أو ارفع ملف GLB مباشرة.' : 'Customize your vehicle or import your .GLB car.'}
            </p>
          </div>
        </div>
      )}

      {/* === 2. CUSTOMIZE CAR (IMG_1235) === */}
      {view === 'customize' && (
        <div className="relative z-10 flex-1 flex items-start pt-5 pb-20 px-4 sm:px-6 gap-3 pointer-events-none">
          <div className="w-full max-w-[390px] h-[475px] border border-sky-300/50 bg-[#0b1f40]/92 backdrop-blur-md flex flex-col pointer-events-auto shadow-2xl">
            {/* Top Icon Tab Bar */}
            <div className="grid grid-cols-8 border-b border-sky-300/35 bg-[#07152e]">
              {custTabs.map((tb) => {
                const Icon = tb.icon;
                const active = custTab === tb.id;
                return (
                  <button
                    key={tb.id}
                    onClick={() => setCustTab(tb.id)}
                    title={tb.label}
                    className={`h-10 flex items-center justify-center border-b-2 cursor-pointer transition ${
                      active
                        ? 'bg-sky-200 text-[#07203d] border-white'
                        : 'text-sky-200/75 border-transparent hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            <div className="px-4 pt-3 pb-1 flex items-baseline justify-between">
              <div className="font-display font-light text-3xl tracking-widest text-sky-100 uppercase">
                {custTab}
              </div>
              <div className="text-[10px] font-display font-bold tracking-widest text-sky-300/85 uppercase">
                {custTab === 'body'
                  ? isAr
                    ? `${3 + savedCars.length} سيارة`
                    : `${3 + savedCars.length} COLLECTED`
                  : custTab === 'paint'
                    ? isBlue
                      ? 'BLUE TEAM'
                      : 'ORANGE TEAM'
                    : 'EQUIPPED'}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              {custTab === 'body' && (
                <div className="space-y-3">
                  {/* Image card size selector */}
                  <div className="flex items-center justify-between gap-2 text-[10px] font-display font-bold text-sky-200">
                    <span>{isAr ? 'حجم الصورة' : 'IMAGE SIZE'}</span>
                    <div className="flex gap-1">
                      {(
                        [
                          { id: 'sm', ar: 'صغير', en: 'S' },
                          { id: 'md', ar: 'وسط', en: 'M' },
                          { id: 'lg', ar: 'كبير', en: 'L' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAndSaveBodySize(opt.id)}
                          className={`px-2.5 py-0.5 border cursor-pointer transition ${
                            bodyCardSize === opt.id
                              ? 'bg-sky-200 text-[#07203d] border-white'
                              : 'bg-[#08172f] text-sky-100 border-white/15 hover:border-sky-300/60'
                          }`}
                        >
                          {isAr ? opt.ar : opt.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    className={`grid gap-2.5 ${
                      bodyCardSize === 'sm'
                        ? 'grid-cols-4'
                        : bodyCardSize === 'lg'
                          ? 'grid-cols-2'
                          : 'grid-cols-3'
                    }`}
                  >
                    {bodyDisplay.map((b) => {
                      const active = !equippedSavedId && !customCarName && loadout.body === b.id;
                      const hCls =
                        bodyCardSize === 'sm'
                          ? 'h-[82px]'
                          : bodyCardSize === 'lg'
                            ? 'h-[144px]'
                            : 'h-[108px]';
                      return (
                        <button
                          key={b.id}
                          onClick={() => {
                            setEquippedSavedId(null);
                            if (customCarName) onResetCustomCar?.();
                            update('body', b.id);
                          }}
                          className={`relative ${hCls} border-2 flex flex-col items-center justify-between p-2 cursor-pointer transition ${
                            active
                              ? 'bg-[#1a3f72] border-white shadow-[0_0_16px_rgba(125,211,252,0.7)]'
                              : 'bg-[#08172f] border-white/15 hover:border-sky-300/60'
                          }`}
                        >
                          {active && (
                            <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                              <Check className="w-3 h-3 text-white" />
                            </span>
                          )}
                          <Car className={`${bodyCardSize === 'sm' ? 'w-8 h-8 mt-1' : bodyCardSize === 'lg' ? 'w-16 h-16 mt-3' : 'w-12 h-12 mt-2'} text-sky-200`} />
                          <span className="font-display font-bold text-xs text-white truncate max-w-full">{b.name}</span>
                        </button>
                      );
                    })}

                    {/* Saved Garage Cars shown directly inside BODY with their image & custom name */}
                    {savedCars.map((sc) => {
                      const active =
                        equippedSavedId === sc.id ||
                        (Boolean(sc.customFileHash) && customCarName === sc.name);
                      const hCls =
                        bodyCardSize === 'sm'
                          ? 'h-[82px]'
                          : bodyCardSize === 'lg'
                            ? 'h-[144px]'
                            : 'h-[108px]';
                      return (
                        <button
                          key={sc.id}
                          onClick={() => {
                            setEquippedSavedId(sc.id);
                            onEquipSavedCar?.(sc);
                          }}
                          title={sc.name}
                          className={`relative ${hCls} border-2 overflow-hidden flex flex-col justify-end cursor-pointer transition ${
                            active
                              ? 'bg-[#1a3f72] border-white shadow-[0_0_16px_rgba(125,211,252,0.7)]'
                              : 'bg-[#08172f] border-amber-300/40 hover:border-white'
                          }`}
                        >
                          {sc.thumbnailDataUrl ? (
                            <img
                              src={sc.thumbnailDataUrl}
                              alt={sc.name}
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <Car className="w-11 h-11 text-amber-200/80" />
                            </div>
                          )}
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 bg-black/75 text-[8px] font-display font-black text-amber-200 uppercase">
                            {sc.customFileHash ? '3D' : sc.loadout.body}
                          </span>
                          {active && (
                            <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center z-10">
                              <Check className="w-3 h-3 text-white" />
                            </span>
                          )}
                          <div className="relative z-10 w-full bg-black/78 px-1.5 py-1 text-center">
                            <span className="block font-display font-bold text-[10px] text-white truncate">
                              {sc.name}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {onOpenGallery && (
                    <button
                      type="button"
                      onClick={() => onOpenGallery('saved')}
                      className="w-full py-1.5 bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-display font-black text-[10px] tracking-wider uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {isAr
                        ? 'حفظ سيارة جديدة بصورتها واسمها في الكراج'
                        : 'SAVE / EDIT CARS WITH IMAGE & NAME'}
                    </button>
                  )}

                  {/* Direct .GLB/.GLTF Import Card inside Body tab */}
                  <div className="border border-emerald-400/50 bg-emerald-950/40 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-display font-bold text-xs text-emerald-200 uppercase tracking-wider">
                          Custom 3D Car (All 3D Formats)
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {customCarName
                            ? `Loaded: ${customCarName}`
                            : 'GLB, GLTF, FBX, OBJ, STL, DAE, PLY, 3MF, USDZ, AMF, WRL, VTK'}
                        </div>
                      </div>
                      <button
                        onClick={openGlbPicker}
                        className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-black text-[10px] tracking-widest uppercase flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {customCarName ? 'REPLACE' : 'IMPORT'}
                      </button>
                    </div>
                    {customCarName && (
                      <div className="flex gap-2">
                        <button
                          onClick={onRotateCustomCar}
                          className="flex-1 py-1 bg-[#0b2a52] hover:bg-sky-600 border border-sky-300/40 text-white text-[10px] font-display font-bold uppercase flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <RotateCw className="w-3 h-3" /> ROTATE 90°
                        </button>
                        <button
                          onClick={onResetCustomCar}
                          className="flex-1 py-1 bg-rose-900/80 hover:bg-rose-700 border border-rose-300/40 text-white text-[10px] font-display font-bold uppercase flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> RESET DEFAULT
                        </button>
                      </div>
                    )}
                    {customCarError && <div className="text-[10px] text-rose-300">{customCarError}</div>}
                    <button
                      onClick={onOpenStudio}
                      className="w-full py-1.5 bg-sky-700/85 hover:bg-sky-500 border border-sky-300/50 text-white text-[10px] font-display font-bold tracking-widest uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Box className="w-3.5 h-3.5" />
                      {options.language === 'ar'
                        ? 'استوديو 3D: روبوتات · كورة · مراحل · تسمية'
                        : 'OPEN 3D STUDIO: BOTS · BALL · ARENA · NAMES'}
                    </button>
                  </div>
                </div>
              )}

              {custTab === 'decal' && (
                <div className="grid grid-cols-3 gap-2">
                  {DECALS.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => update('decal', d.id)}
                      className={`h-20 p-2 border-2 flex flex-col items-center justify-center gap-1 cursor-pointer ${
                        loadout.decal === d.id
                          ? 'bg-[#1a3f72] border-white text-white'
                          : 'bg-[#08172f] border-white/15 text-sky-100'
                      }`}
                    >
                      <Layers className="w-6 h-6 text-sky-300" />
                      <span className="font-display font-bold text-[11px]">{d.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {custTab === 'paint' && (
                <div className="space-y-3.5 px-1">
                  {/* Quick Team Switch inside Paint Tab */}
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => update('previewTeam', 'blue')}
                      className={`flex-1 py-1.5 text-[11px] font-display font-black border cursor-pointer ${
                        isBlue ? 'bg-sky-500 text-white border-white' : 'bg-[#08172f] text-sky-200 border-white/15'
                      }`}
                    >
                      {isAr ? 'الفريق الأزرق' : 'BLUE TEAM'}
                    </button>
                    <button
                      onClick={() => update('previewTeam', 'orange')}
                      className={`flex-1 py-1.5 text-[11px] font-display font-black border cursor-pointer ${
                        !isBlue ? 'bg-orange-500 text-white border-white' : 'bg-[#08172f] text-orange-200 border-white/15'
                      }`}
                    >
                      {isAr ? 'الفريق البرتقالي' : 'ORANGE TEAM'}
                    </button>
                  </div>

                  {/* Full-spectrum Custom Color Pickers */}
                  <div className="grid grid-cols-2 gap-2">
                    <label className="bg-[#08172f] border border-sky-300/35 p-2 flex items-center justify-between cursor-pointer">
                      <span className="text-[10px] font-display font-bold text-white">
                        {isAr ? 'لون أساسي حر' : 'Custom Primary'}
                      </span>
                      <input
                        type="color"
                        value={isBlue ? loadout.bluePrimary : loadout.orangePrimary}
                        onChange={(e) =>
                          update(isBlue ? 'bluePrimary' : 'orangePrimary', e.target.value)
                        }
                        className="w-8 h-6 border border-white/40 cursor-pointer"
                      />
                    </label>
                    <label className="bg-[#08172f] border border-sky-300/35 p-2 flex items-center justify-between cursor-pointer">
                      <span className="text-[10px] font-display font-bold text-white">
                        {isAr ? 'لون فرعي حر' : 'Custom Accent'}
                      </span>
                      <input
                        type="color"
                        value={isBlue ? loadout.blueAccent : loadout.orangeAccent}
                        onChange={(e) =>
                          update(isBlue ? 'blueAccent' : 'orangeAccent', e.target.value)
                        }
                        className="w-8 h-6 border border-white/40 cursor-pointer"
                      />
                    </label>
                  </div>

                  <div>
                    <div className="text-[11px] font-display font-bold tracking-widest uppercase text-sky-200 mb-2">
                      {isAr ? `الأساسي (${isBlue ? 'أزرق' : 'برتقالي'})` : `Primary (${isBlue ? 'Blue' : 'Orange'})`}
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {(isBlue ? BLUE_PALETTE : ORANGE_PALETTE).map((hex) => (
                        <button
                          key={hex}
                          onClick={() => update(isBlue ? 'bluePrimary' : 'orangePrimary', hex)}
                          className={`h-9 border-2 cursor-pointer ${
                            (isBlue ? loadout.bluePrimary : loadout.orangePrimary) === hex ? 'border-white scale-105' : 'border-white/25'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-display font-bold tracking-widest uppercase text-sky-200 mb-2">
                      {isAr ? `الفرعي (${isBlue ? 'أزرق' : 'برتقالي'})` : `Accent (${isBlue ? 'Blue' : 'Orange'})`}
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {ACCENT_PALETTE.map((hex) => (
                        <button
                          key={hex}
                          onClick={() => update(isBlue ? 'blueAccent' : 'orangeAccent', hex)}
                          className={`h-9 border-2 cursor-pointer ${
                            (isBlue ? loadout.blueAccent : loadout.orangeAccent) === hex ? 'border-white scale-105' : 'border-white/25'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {custTab === 'wheels' && (
                <div className="grid grid-cols-3 gap-2">
                  {WHEELS.map((w) => (
                    <button
                      key={w.id}
                      onClick={() => update('wheels', w.id)}
                      className={`h-24 p-2 border-2 flex flex-col items-center justify-center gap-1.5 cursor-pointer ${
                        loadout.wheels === w.id ? 'bg-[#1a3f72] border-white' : 'bg-[#08172f] border-white/15'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-full border-2 border-white/50" style={{ backgroundColor: w.color }} />
                      <span className="font-display font-bold text-[10px] text-white text-center">{w.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {custTab === 'boost' && (
                <div className="grid grid-cols-3 gap-2">
                  {BOOSTS.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => update('boost', b.id)}
                      className={`h-24 p-2 border-2 flex flex-col items-center justify-center gap-2 cursor-pointer ${
                        loadout.boost === b.id ? 'bg-[#1a3f72] border-white' : 'bg-[#08172f] border-white/15'
                      }`}
                    >
                      <span className="w-full h-3" style={{ background: `linear-gradient(90deg, ${b.core}, ${b.outer})` }} />
                      <span className="font-display font-bold text-[10px] text-white text-center">{b.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {custTab === 'topper' && (
                <div className="grid grid-cols-3 gap-2">
                  {TOPPERS.map((tp) => (
                    <button
                      key={tp.id}
                      onClick={() => update('topper', tp.id)}
                      className={`h-20 p-2 border-2 flex flex-col items-center justify-center gap-1 cursor-pointer ${
                        loadout.topper === tp.id ? 'bg-[#1a3f72] border-white text-white' : 'bg-[#08172f] border-white/15 text-sky-100'
                      }`}
                    >
                      <Award className="w-6 h-6 text-amber-300" />
                      <span className="font-display font-bold text-[10px] text-center">{tp.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {custTab === 'antenna' && (
                <div className="grid grid-cols-3 gap-2">
                  {ANTENNAS.map((an) => (
                    <button
                      key={an.id}
                      onClick={() => update('antenna', an.id)}
                      className={`h-24 p-2 border-2 flex flex-col items-center justify-center gap-1.5 cursor-pointer ${
                        (loadout.antenna || 'none') === an.id ? 'bg-[#1a3f72] border-white' : 'bg-[#08172f] border-white/15'
                      }`}
                    >
                      <Flag className="w-6 h-6" style={{ color: an.color }} />
                      <span className="font-display font-bold text-[10px] text-white text-center">{an.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {custTab === 'explosion' && (
                <div className="grid grid-cols-3 gap-2">
                  {GOAL_EXPLOSIONS.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => update('goalExplosion', g.id)}
                      className={`h-24 p-2 border-2 flex flex-col items-center justify-center gap-2 cursor-pointer ${
                        loadout.goalExplosion === g.id ? 'bg-[#1a3f72] border-white' : 'bg-[#08172f] border-white/15'
                      }`}
                    >
                      <span className="w-full h-3" style={{ background: `linear-gradient(90deg, ${g.color}, ${g.secondary})` }} />
                      <span className="font-display font-bold text-[10px] text-white text-center">{g.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Floating Tooltip Card matching IMG_1235 */}
          {custTab === 'body' && (
            <div className="hidden sm:block w-[220px] bg-black/82 border border-white/20 p-3.5 mt-12 shadow-xl">
              <div className="font-display font-light text-2xl tracking-wider uppercase text-white">
                {activeBodyCard.name}
              </div>
              <div className="text-[11px] text-slate-300">{activeBodyCard.sub}</div>
              <div className="mt-3 text-xs text-white font-display font-bold">
                Wins: <span className="font-mono-num">{activeBodyCard.wins}</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                When equipped, this item keeps track of how many wins you get.
              </div>
              <div className="mt-3 pt-2 border-t border-white/10 text-[10px] font-display font-bold text-amber-300 tracking-wider uppercase">
                ⊘ CANNOT BE TRADED IN
              </div>
            </div>
          )}
        </div>
      )}

      {/* === 3. MANAGE INVENTORY / ALL ITEMS (IMG_1233) === */}
      {view === 'inventory' && (
        <div className="relative z-10 flex-1 flex items-start pt-5 pb-20 px-4 sm:px-6 gap-3 pointer-events-none">
          <div className="w-full max-w-[440px] h-[475px] border border-sky-300/50 bg-[#0b1f40]/92 backdrop-blur-md flex flex-col pointer-events-auto shadow-2xl">
            <div className="grid grid-cols-8 border-b border-sky-300/35 bg-[#07152e]">
              {invTabs.map((tb) => {
                const Icon = tb.icon;
                return (
                  <button
                    key={tb.id}
                    onClick={() => setInvTab(tb.id)}
                    title={tb.label}
                    className={`h-10 flex items-center justify-center border-b-2 cursor-pointer ${
                      invTab === tb.id ? 'bg-sky-200 text-[#07203d] border-white' : 'text-sky-200/75 border-transparent hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            <div className="px-4 pt-3 pb-1 flex items-center justify-between">
              <div className="font-display font-light text-3xl tracking-widest text-sky-100 uppercase">
                {invTabs.find((x) => x.id === invTab)?.label || 'ALL ITEMS'}
              </div>
              <button
                onClick={() => setShowFilters((v) => !v)}
                className="px-2.5 py-1 bg-[#08172f] border border-amber-400/50 text-[10px] font-display font-bold tracking-wider text-amber-200 uppercase cursor-pointer"
              >
                {showFilters ? 'HIDE FILTERS' : 'SHOW FILTERS'}
              </button>
            </div>

            {showFilters && (
              <div className="px-4 py-1.5 flex items-center gap-2 border-b border-white/10">
                <button
                  onClick={() => setOnlyFavs((v) => !v)}
                  className={`px-2 py-0.5 text-[10px] font-display font-bold uppercase border cursor-pointer ${
                    onlyFavs ? 'bg-amber-400 text-slate-950 border-white' : 'bg-[#08172f] text-sky-200 border-sky-400/30'
                  }`}
                >
                  ★ Favorites Only
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-3 grid grid-cols-4 sm:grid-cols-5 gap-2">
              {filteredInventory.map((item) => {
                const selected = activeInvItem.id === item.id;
                const isFav = (stats.favoriteItems || []).includes(item.id);
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelectedInvId(item.id);
                      if (item.apply) onChangeLoadout({ ...loadout, ...item.apply });
                    }}
                    className={`relative h-[74px] border flex flex-col items-center justify-between p-1.5 cursor-pointer transition ${
                      selected
                        ? 'bg-[#1a3f72] border-2 border-white shadow-[0_0_14px_rgba(125,211,252,0.65)]'
                        : 'bg-[#08172f] border-white/15 hover:border-sky-300/60'
                    }`}
                  >
                    {isFav && <Star className="w-3 h-3 text-amber-300 fill-amber-300 absolute top-1 left-1" />}
                    {item.flagColors ? (
                      <div className="w-10 h-6 mt-1.5 border border-white/30 overflow-hidden flex flex-col">
                        {item.flagColors.map((fc, idx) => (
                          <div key={idx} className="flex-1" style={{ backgroundColor: fc }} />
                        ))}
                      </div>
                    ) : (
                      <div className="w-7 h-7 rounded-full mt-1 border border-white/40" style={{ backgroundColor: item.color }} />
                    )}
                    <span className="text-[9px] font-display text-white truncate w-full text-center">
                      {item.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Floating item tooltip card matching IMG_1233 */}
          <div className="hidden sm:block w-[230px] bg-black/82 border border-white/20 p-3.5 mt-12 shadow-xl">
            <div className="font-display font-light text-2xl tracking-wider uppercase text-white leading-tight">
              {activeInvItem.name}
            </div>
            <div className="text-[11px] text-slate-300">{activeInvItem.subType}</div>
            <div className="mt-3 text-xs text-white font-display font-bold">
              Time Played: <span className="font-mono-num">0 Seconds</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              When equipped, this item keeps track of how much time you have played.
            </div>
            <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between">
              <span className="text-[10px] font-display font-bold text-amber-300 uppercase">⊘ CANNOT BE TRADED IN</span>
            </div>
            <button
              onClick={() => onToggleFavoriteItem?.(activeInvItem.id)}
              className="mt-3 w-full py-1.5 bg-[#102e59] hover:bg-sky-600 border border-sky-300/40 text-[10px] font-display font-bold tracking-widest uppercase text-white cursor-pointer"
            >
              {(stats.favoriteItems || []).includes(activeInvItem.id) ? '★ FAVORITED' : '☆ FAVORITE ITEM'}
            </button>
          </div>
        </div>
      )}

      {/* === 4. BLUEPRINTS (IMG_1234) === */}
      {view === 'blueprints' && (
        <div className="relative z-10 flex-1 flex items-start pt-5 pb-20 px-4 sm:px-6 gap-3 pointer-events-none">
          <div className="w-full max-w-[440px] h-[475px] border border-sky-300/50 bg-[#0b1f40]/92 backdrop-blur-md flex flex-col pointer-events-auto shadow-2xl">
            <div className="px-4 pt-3 pb-2 border-b border-sky-300/35">
              <div className="font-display font-light text-3xl tracking-widest text-sky-100 uppercase">
                BLUEPRINTS
              </div>
              <div className="text-[10px] font-display font-bold tracking-widest text-sky-300 uppercase">
                {BLUEPRINTS.length} COLLECTED · {stats.credits} CR
              </div>
            </div>

            <div className="p-3 grid grid-cols-3 sm:grid-cols-5 gap-2">
              {BLUEPRINTS.map((bp) => {
                const selected = activeBp.id === bp.id;
                const built = (stats.builtBlueprints || []).includes(bp.id);
                return (
                  <button
                    key={bp.id}
                    onClick={() => setSelectedBpId(bp.id)}
                    className={`relative h-[108px] border-2 p-1.5 flex flex-col items-center justify-between cursor-pointer transition ${
                      selected
                        ? 'bg-[#1a3f72] border-white shadow-[0_0_16px_rgba(125,211,252,0.75)]'
                        : 'bg-[#08172f] border-white/15 hover:border-sky-300/60'
                    }`}
                    style={{ borderTopColor: bp.rarityColor }}
                  >
                    {bp.paint && (
                      <span className="px-1 py-0 text-[8px] font-black bg-purple-600 text-white uppercase">
                        {bp.paint}
                      </span>
                    )}
                    {bp.cert && (
                      <span className="px-1 py-0 text-[8px] font-black bg-slate-200 text-slate-900 uppercase">
                        {bp.cert}
                      </span>
                    )}
                    {!bp.paint && !bp.cert && <span className="h-3" />}
                    <FileCode2 className="w-8 h-8" style={{ color: bp.rarityColor }} />
                    <span className="text-[9px] font-display font-bold text-white text-center leading-tight line-clamp-2">
                      {built ? `✓ ${bp.name.replace(' Blueprint', '')}` : bp.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Floating Blueprint Detail Tooltip matching IMG_1234 */}
          <div className="hidden sm:flex flex-col w-[240px] max-h-[450px] overflow-y-auto bg-[#1b0b0d]/92 border-2 p-3.5 mt-4 shadow-2xl pointer-events-auto" style={{ borderColor: activeBp.rarityColor }}>
            <div className="font-display font-light text-xl tracking-wider uppercase text-white leading-tight">
              {activeBp.name}
            </div>
            <div className="text-[11px] font-bold" style={{ color: activeBp.rarityColor }}>
              {activeBp.rarity} Blueprint
            </div>
            <div className="text-[10px] text-slate-300 mt-1">
              Build this item for <span className="font-mono-num text-sky-300 font-bold">{activeBp.buildCost} CR</span>
            </div>
            {activeBp.paint && (
              <div className="mt-2 px-2 py-0.5 bg-purple-600/90 text-[9px] font-black uppercase text-white flex justify-between">
                <span>{activeBp.paint}</span>
                <span>PAINTED</span>
              </div>
            )}
            <div className="mt-2 pt-2 border-t border-white/15">
              <div className="flex justify-between text-[10px] font-display font-bold text-amber-200 uppercase mb-1">
                <span>{activeBp.series}</span>
                <span>COLLECTION</span>
              </div>
              <div className="space-y-0.5 text-[10px] text-slate-300">
                {activeBp.collection.slice(0, 12).map((c, idx) => (
                  <div key={c} className={idx > 9 ? 'text-amber-300' : idx > 6 ? 'text-purple-300' : 'text-sky-300/90'}>
                    {c}
                  </div>
                ))}
              </div>
            </div>
            <button
              onClick={() => {
                if (!isBpBuilt && stats.credits >= activeBp.buildCost) {
                  onBuildBlueprint?.(activeBp.id, activeBp.buildCost, activeBp.apply);
                } else if (isBpBuilt) {
                  onChangeLoadout({ ...loadout, ...activeBp.apply });
                }
              }}
              disabled={!isBpBuilt && stats.credits < activeBp.buildCost}
              className={`mt-3 w-full py-2 text-[11px] font-display font-black tracking-widest uppercase border cursor-pointer ${
                isBpBuilt
                  ? 'bg-emerald-600 text-white border-white'
                  : stats.credits >= activeBp.buildCost
                  ? 'bg-sky-200 hover:bg-white text-[#07203d] border-white'
                  : 'bg-slate-800 text-slate-500 border-slate-600 cursor-not-allowed'
              }`}
            >
              {isBpBuilt ? 'EQUIP ITEM' : `BUILD (${activeBp.buildCost} CR)`}
            </button>
          </div>
        </div>
      )}

      {/* === 5. TRADE IN / DETERMINISTIC ITEM CONVERTER (IMG_1232) === */}
      {view === 'tradein' && (
        <div className="relative z-10 flex-1 flex items-center justify-center px-4 pb-16 pointer-events-auto">
          <div className="w-full max-w-[920px] grid grid-cols-1 md:grid-cols-[1fr_270px] gap-4">
            <div className="border border-sky-300/45 bg-[#0f2b56]/88 p-5 space-y-4 shadow-2xl">
              {/* CORE ITEMS */}
              <div>
                <div className="font-display italic font-bold text-xs tracking-widest text-sky-200 uppercase mb-2">
                  CORE ITEMS
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[
                    { k: 'coreSpecial', label: 'SPECIAL ITEM', count: tradeCounts.coreSpecial },
                    { k: 'coreDeluxe', label: 'DELUXE ITEM', count: tradeCounts.coreDeluxe },
                    { k: 'coreImport', label: 'IMPORT ITEM', count: tradeCounts.coreImport },
                    { k: 'coreExotic', label: 'EXOTIC ITEM', count: tradeCounts.coreExotic },
                    { k: 'coreBM', label: 'BLACK MARKET ITEM', count: tradeCounts.coreBM },
                  ].map((tile) => (
                    <button
                      key={tile.k}
                      onClick={() => setSelectedTradeKey(tile.k)}
                      className={`h-[82px] p-2 border flex flex-col items-center justify-center text-center cursor-pointer ${
                        selectedTradeKey === tile.k
                          ? 'bg-gradient-to-b from-sky-100 to-sky-300 text-[#07203d] border-white shadow-[0_0_20px_rgba(125,211,252,0.75)]'
                          : 'bg-[#081c3a]/70 text-slate-300 border-white/15 hover:border-sky-300/50'
                      }`}
                    >
                      <div className="font-display font-bold text-[10px] leading-tight uppercase">{tile.label}</div>
                      <div className="font-mono-num text-[11px] font-bold mt-1 opacity-85">{tile.count}/5</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* TOURNAMENT ITEMS */}
              <div>
                <div className="font-display italic font-bold text-xs tracking-widest text-sky-200 uppercase mb-2">
                  TOURNAMENT ITEMS
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[
                    { k: 'tournSpecial', label: 'SPECIAL ITEM', count: tradeCounts.tournSpecial },
                    { k: 'tournDeluxe', label: 'DELUXE ITEM', count: tradeCounts.tournDeluxe },
                    { k: 'tournImport', label: 'IMPORT ITEM', count: tradeCounts.tournImport },
                    { k: 'tournExotic', label: 'EXOTIC ITEM', count: tradeCounts.tournExotic },
                    { k: 'tournBM', label: 'BLACK MARKET ITEM', count: tradeCounts.tournBM },
                  ].map((tile) => (
                    <button
                      key={tile.k}
                      onClick={() => setSelectedTradeKey(tile.k)}
                      className={`h-[82px] p-2 border flex flex-col items-center justify-center text-center cursor-pointer ${
                        selectedTradeKey === tile.k
                          ? 'bg-gradient-to-b from-sky-100 to-sky-300 text-[#07203d] border-white'
                          : 'bg-[#081c3a]/70 text-slate-300 border-white/15'
                      }`}
                    >
                      <div className="font-display font-bold text-[10px] leading-tight uppercase">{tile.label}</div>
                      <div className="font-mono-num text-[11px] font-bold mt-1 opacity-85">{tile.count}/5</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* BLUEPRINTS */}
              <div>
                <div className="font-display italic font-bold text-xs tracking-widest text-sky-200 uppercase mb-2">
                  BLUEPRINTS
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <div />
                  {[
                    { k: 'bpDeluxe', label: 'DELUXE ITEM', count: tradeCounts.bpDeluxe },
                    { k: 'bpImport', label: 'IMPORT ITEM', count: tradeCounts.bpImport },
                    { k: 'bpExotic', label: 'EXOTIC ITEM', count: tradeCounts.bpExotic },
                    { k: 'bpBM', label: 'BLACK MARKET ITEM', count: tradeCounts.bpBM },
                  ].map((tile) => (
                    <button
                      key={tile.k}
                      onClick={() => setSelectedTradeKey(tile.k)}
                      className={`h-[82px] p-2 border flex flex-col items-center justify-center text-center cursor-pointer ${
                        selectedTradeKey === tile.k
                          ? 'bg-gradient-to-b from-sky-100 to-white text-[#07203d] border-2 border-white shadow-[0_0_24px_rgba(255,255,255,0.8)]'
                          : 'bg-[#081c3a]/70 text-slate-300 border-white/15'
                      }`}
                    >
                      <div className="font-display font-bold text-[10px] leading-tight uppercase">{tile.label}</div>
                      <div className="font-mono-num text-[11px] font-bold mt-1 opacity-85">{tile.count}/5</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Panel */}
            <div className="flex flex-col gap-3">
              <div className="flex-1 border border-sky-300/40 bg-[#081f3e]/90 p-5 flex flex-col items-center justify-center text-center">
                <ArrowLeftRight className="w-12 h-12 text-sky-300 mb-3" />
                <div className="font-display italic font-black text-3xl tracking-widest text-white uppercase">
                  TRADE IN
                </div>
                <p className="text-xs text-sky-100/80 mt-2 leading-relaxed">
                  Select an available quality. Exchange five items of the same tier for a fixed Credits upgrade reward.
                </p>
                <button
                  onClick={() => {
                    if (selectedTradeKey === 'coreSpecial' && tradeCounts.coreSpecial >= 5) {
                      onTradeInUpgrade?.('coreSpecial', 200);
                    }
                  }}
                  className="mt-4 w-full py-2 bg-sky-200/20 border border-sky-300/40 text-xs font-display font-bold tracking-widest text-sky-100 uppercase cursor-pointer"
                >
                  NEED 5 ITEMS TO UPGRADE
                </button>
              </div>

              <div
                className="border border-fuchsia-300/70 p-4 flex flex-col items-center text-center shadow-[0_0_25px_rgba(192,38,211,0.45)]"
                style={{ background: 'linear-gradient(180deg, #a21caf 0%, #581c87 100%)' }}
              >
                <Zap className="w-10 h-10 text-fuchsia-100 mb-1" />
                <div className="font-display font-black text-sm tracking-widest uppercase text-white">
                  BLACK MARKET ITEM CONVERTER
                </div>
                <div className="font-mono-num text-xs text-fuchsia-200 mt-1">0/3</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rename Preset Modal */}
      {renameMode && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center pointer-events-auto">
          <div className="w-[320px] border border-sky-300/60 bg-[#0b2345] p-5">
            <div className="font-display font-bold text-sm tracking-widest uppercase text-white mb-3">
              RENAME PRESET
            </div>
            <input
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              maxLength={20}
              className="w-full h-9 px-3 bg-[#04101f] border border-sky-300/50 text-white text-xs mb-4 outline-none focus:border-white"
            />
            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (safePreset && renameText.trim()) onRenamePreset?.(safePreset.id, renameText.trim());
                  setRenameMode(false);
                }}
                className="flex-1 py-2 bg-white text-[#07203d] font-display font-black text-xs uppercase cursor-pointer"
              >
                SAVE
              </button>
              <button
                onClick={() => setRenameMode(false)}
                className="flex-1 py-2 bg-[#071832] text-white border border-sky-400/30 font-display font-bold text-xs uppercase cursor-pointer"
              >
                CANCEL
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomBar
        stats={stats}
        onTogglePartyBot={onTogglePartyBot}
        onOpenFriends={onOpenFriends}
        onBack={goBack}
        extraActions={
          <>
            {view === 'customize' && (
              <button
                onClick={randomizeCar}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-display font-bold uppercase tracking-wider text-white bg-[#091528]/90 border border-sky-400/40 hover:border-white cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-sky-300" />
                RANDOMIZE PRESET
              </button>
            )}
            <button
              onClick={() => update('previewTeam', isBlue ? 'orange' : 'blue')}
              className="flex items-center gap-1.5 px-3 py-1 text-xs font-display font-bold uppercase tracking-wider text-white bg-[#091528]/90 border border-sky-400/40 hover:border-white cursor-pointer"
            >
              {isAr
                ? isBlue
                  ? 'معاينة السيارة البرتقالية'
                  : 'معاينة السيارة الزرقاء'
                : isBlue
                ? 'VIEW ORANGE CAR'
                : 'VIEW BLUE CAR'}
            </button>
          </>
        }
      />
    </div>
  );
}
