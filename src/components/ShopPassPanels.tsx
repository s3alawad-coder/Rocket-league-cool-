import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Clock,
  Flame,
  Flag,
  Lock,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { CarLoadout, CareerStats, GameOptions } from '../types';

interface FeaturedItem {
  id: string;
  name: string;
  sub: string;
  tag: string;
  paint?: string;
  price: number;
  grad: string;
  apply: Partial<CarLoadout>;
}

const FEATURED_ITEMS: FeaturedItem[] = [
  {
    id: 'apex_blaze_exp',
    name: 'APEX BLAZE: ANODIZED',
    sub: 'BLACK MARKET GOAL EXPLOSION',
    tag: 'ANODIZED',
    paint: 'BLACK',
    price: 2200,
    grad: 'linear-gradient(115deg, #581c87 0%, #3b0764 42%, #0284c7 100%)',
    apply: { goalExplosion: 'supernova' },
  },
  {
    id: 'solar_flare_decal',
    name: 'SOLAR FLARE: MULTICHROME',
    sub: 'BLACK MARKET ANIMATED DECAL',
    tag: 'MULTICHROME',
    price: 2000,
    grad: 'linear-gradient(115deg, #be185d 0%, #9333ea 52%, #1e1b4b 100%)',
    apply: { decal: 'flames', orangePrimary: '#c026d3', bluePrimary: '#7e22ce' },
  },
];

interface DailyItem {
  id: string;
  category: string;
  name: string;
  badge?: string;
  price: number;
  color: string;
  apply: Partial<CarLoadout>;
}

const DAILY_ITEMS: DailyItem[] = [
  { id: 'd_hyper', category: 'Goal Explosion', name: 'Hyper Burst', price: 2000, color: '#9333ea', apply: { goalExplosion: 'solar' } },
  { id: 'd_frost', category: 'Animated Decal', name: 'Frost Line', price: 300, color: '#64748b', apply: { decal: 'stripes' } },
  { id: 'd_wave', category: 'Animated Decal', name: 'Prism Wave', badge: 'MULTICHROME', price: 300, color: '#06b6d4', apply: { decal: 'tech' } },
  { id: 'd_solow', category: 'Wheels', name: 'So-Low', badge: 'TITANIUM WHITE', price: 700, color: '#e2e8f0', apply: { wheels: 'tunica' } },
  { id: 'd_reactor', category: 'Wheels', name: 'Reactor: Glitched', badge: 'GLITCHED', price: 900, color: '#ef4444', apply: { wheels: 'reactor' } },
  { id: 'd_ink', category: 'Rocket Boost', name: 'Jet Ink', badge: 'TITANIUM WHITE', price: 400, color: '#cbd5e1', apply: { boost: 'plasma' } },
];

const SHOP_TABS = ['FEATURED SHOP', 'SUPERSONIC CUSTOMS', 'BUNDLES', 'DLCS'];

interface ItemShopPanelProps {
  stats: CareerStats;
  options: GameOptions;
  onBack: () => void;
  onBuyAndEquip: (itemId: string, price: number, apply: Partial<CarLoadout>) => void;
  onPreview: (apply: Partial<CarLoadout>) => void;
  onSaveCreatorCode?: (code: string) => void;
}

export function ItemShopPanel({
  stats,
  onBack,
  onBuyAndEquip,
  onPreview,
  onSaveCreatorCode,
}: ItemShopPanelProps) {
  const [tab, setTab] = useState('FEATURED SHOP');
  const [showCreator, setShowCreator] = useState(false);
  const [creatorInput, setCreatorInput] = useState(stats.creatorCode || '');

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between select-none overflow-hidden"
      style={{
        background: 'linear-gradient(160deg, rgba(8,22,52,0.94) 0%, rgba(12,32,68,0.9) 55%, rgba(88,28,12,0.8) 100%)',
      }}
    >
      {/* Top Tabs Bar matching IMG_1225 */}
      <div className="flex items-center justify-between px-4 sm:px-6 pt-3 pb-2 border-b border-sky-300/20 bg-[#051024]/75">
        <div className="flex items-center gap-1 overflow-x-auto">
          {SHOP_TABS.map((tb) => (
            <button
              key={tb}
              onClick={() => setTab(tb)}
              className={`px-4 py-2 font-display font-bold text-[11px] tracking-[0.14em] uppercase border-b-2 whitespace-nowrap cursor-pointer ${
                tab === tb
                  ? 'bg-sky-400/25 border-sky-200 text-white'
                  : 'border-transparent text-sky-300/75 hover:text-white'
              }`}
              style={{ transform: 'skewX(-12deg)' }}
            >
              <span className="inline-block" style={{ transform: 'skewX(12deg)' }}>{tb}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 bg-[#081933] border border-sky-400/40 px-3 py-1">
            <span className="w-4 h-4 rounded-full bg-sky-400 text-[#07203d] text-[10px] font-black inline-flex items-center justify-center">
              C
            </span>
            <span className="font-mono-num text-sm font-bold text-white">{stats.credits}</span>
          </div>
          <button
            onClick={() => setShowCreator(true)}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-[#081933] border border-white/25 text-[10px] font-display font-bold tracking-widest text-white uppercase hover:border-sky-300 cursor-pointer"
          >
            <Tag className="w-3 h-3 text-sky-300" />
            {stats.creatorCode ? stats.creatorCode : 'SUPPORT A CREATOR'}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-10 py-5 max-w-[1160px] w-full mx-auto space-y-6">
        {tab === 'FEATURED SHOP' ? (
          <>
            {/* FEATURED ITEMS */}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="font-display italic font-light text-2xl tracking-widest text-sky-100 uppercase">
                  FEATURED ITEMS
                </span>
                <span className="flex items-center gap-1 text-xs font-display text-amber-300">
                  <Clock className="w-3.5 h-3.5" /> 1 Day 5 Hours
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {FEATURED_ITEMS.map((item) => {
                  const owned = stats.ownedItems?.includes(item.id);
                  const canAfford = stats.credits >= item.price;
                  return (
                    <div
                      key={item.id}
                      onClick={() => onPreview(item.apply)}
                      className="relative h-[168px] border-2 border-purple-400/70 hover:border-white overflow-hidden cursor-pointer flex flex-col justify-between p-5 shadow-2xl group"
                      style={{ background: item.grad }}
                    >
                      <div className="flex justify-between items-start">
                        <div className="max-w-[70%]">
                          <div className="font-display font-black text-2xl sm:text-3xl tracking-wider uppercase text-white leading-none drop-shadow">
                            {item.name}
                          </div>
                          <div className="text-[10px] font-display font-bold tracking-[0.22em] text-sky-200 uppercase mt-1.5">
                            {item.sub}
                          </div>
                        </div>
                        <Sparkles className="w-14 h-14 text-sky-200/35 group-hover:scale-110 transition-transform" />
                      </div>

                      <div className="flex items-end justify-between">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 bg-black/55 border border-white/30 text-[10px] font-display font-bold tracking-widest text-white">
                            {item.tag}
                          </span>
                          {item.paint && (
                            <span className="px-2 py-0.5 bg-slate-950/90 border border-white/40 text-[10px] font-display font-bold tracking-widest text-slate-200">
                              {item.paint}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (owned) onPreview(item.apply);
                            else if (canAfford) onBuyAndEquip(item.id, item.price, item.apply);
                          }}
                          className={`px-3.5 py-1 flex items-center gap-1.5 font-mono-num text-xs font-black border cursor-pointer ${
                            owned
                              ? 'bg-emerald-600 text-white border-white'
                              : canAfford
                              ? 'bg-black/75 hover:bg-sky-200 hover:text-[#07203d] text-white border-sky-300/70'
                              : 'bg-black/60 text-slate-400 border-slate-600 cursor-not-allowed'
                          }`}
                        >
                          {owned ? <Check className="w-3.5 h-3.5" /> : <span className="w-3 h-3 rounded-full bg-sky-400 text-[#07203d] text-[8px] inline-flex items-center justify-center">C</span>}
                          <span>{owned ? 'OWNED' : item.price}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* DAILY ITEMS */}
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className="font-display italic font-light text-2xl tracking-widest text-sky-100 uppercase">
                  DAILY ITEMS
                </span>
                <span className="flex items-center gap-1 text-xs font-display text-amber-300">
                  <Clock className="w-3.5 h-3.5" /> 5 Hours 57 Minutes
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {DAILY_ITEMS.map((item) => {
                  const owned = stats.ownedItems?.includes(item.id);
                  const canAfford = stats.credits >= item.price;
                  return (
                    <div
                      key={item.id}
                      onClick={() => onPreview(item.apply)}
                      className="h-[198px] border border-sky-300/45 hover:border-white flex flex-col justify-between p-2.5 cursor-pointer transition group"
                      style={{ background: `linear-gradient(180deg, ${item.color}55 0%, #091d3d 100%)` }}
                    >
                      <div className="text-center">
                        <div className="text-[10px] font-display font-bold text-white/90">{item.category}</div>
                        <div className="text-[11px] font-display font-bold text-amber-200 truncate">{item.name}</div>
                        {item.badge && (
                          <div className="mt-1 px-1.5 py-0.5 bg-white/90 text-[#07203d] text-[8px] font-black tracking-wider uppercase truncate">
                            {item.badge}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-center my-auto">
                        <div
                          className="w-16 h-16 rounded-full border-2 border-white/50 shadow-lg group-hover:scale-105 transition-transform flex items-center justify-center"
                          style={{ background: `radial-gradient(circle, #fff 0%, ${item.color} 55%, #0f172a 100%)` }}
                        >
                          {item.category === 'Wheels' ? <CircleDot className="w-8 h-8 text-white/80" /> : item.category === 'Rocket Boost' ? <Flame className="w-7 h-7 text-white/85" /> : <Sparkles className="w-7 h-7 text-white/85" />}
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (owned) onPreview(item.apply);
                          else if (canAfford) onBuyAndEquip(item.id, item.price, item.apply);
                        }}
                        className={`w-full py-1 flex items-center justify-center gap-1 font-mono-num text-[11px] font-black border cursor-pointer ${
                          owned
                            ? 'bg-emerald-600 text-white border-white'
                            : canAfford
                            ? 'bg-[#071832] hover:bg-sky-200 hover:text-[#07203d] text-white border-sky-300/60'
                            : 'bg-slate-900/70 text-slate-500 border-slate-700 cursor-not-allowed'
                        }`}
                      >
                        {owned ? 'OWNED' : `C ${item.price}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="h-[340px] border border-sky-300/35 bg-[#081b38]/85 flex flex-col items-center justify-center text-center p-6">
            <Sparkles className="w-12 h-12 text-sky-300 mb-3" />
            <div className="font-display font-black text-2xl tracking-widest uppercase text-white">
              {tab}
            </div>
            <p className="text-xs text-sky-200/80 max-w-md mt-2">
              All Featured Shop items and seasonal customization bundles are previewable on your car right inside the Featured Shop tab.
            </p>
            <button
              onClick={() => setTab('FEATURED SHOP')}
              className="mt-5 px-6 py-2 bg-sky-200 text-[#07203d] font-display font-black text-xs tracking-widest uppercase cursor-pointer"
            >
              RETURN TO FEATURED SHOP
            </button>
          </div>
        )}
      </div>

      {/* Bottom Bar matching IMG_1225 */}
      <div className="px-6 py-3 bg-[#040c1a]/92 border-t border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs font-display font-bold uppercase tracking-widest text-white hover:text-sky-200 cursor-pointer"
          >
            <span className="w-4 h-4 rounded-full bg-rose-600 text-[9px] inline-flex items-center justify-center font-black">B</span>
            BACK
          </button>
          <span className="text-[11px] font-display text-sky-200/75 hidden sm:inline">
            Click any item to preview directly on your vehicle.
          </span>
        </div>
        <span className="text-[10px] font-display text-slate-400">
          Some items are restricted to select car bodies.
        </span>
      </div>

      {showCreator && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center">
          <div className="w-[340px] border border-sky-300/60 bg-[#0b2345] p-5">
            <div className="flex justify-between items-center mb-3">
              <span className="font-display font-bold text-sm tracking-widest uppercase text-white">SUPPORT A CREATOR</span>
              <button onClick={() => setShowCreator(false)} className="text-sky-200 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <input
              value={creatorInput}
              onChange={(e) => setCreatorInput(e.target.value.toUpperCase())}
              placeholder="ENTER CREATOR CODE..."
              maxLength={16}
              className="w-full h-9 px-3 bg-[#04101f] border border-sky-300/50 text-white text-xs mb-4 outline-none focus:border-white"
            />
            <button
              onClick={() => { onSaveCreatorCode?.(creatorInput.trim()); setShowCreator(false); }}
              className="w-full py-2 bg-sky-200 text-[#07203d] font-display font-black text-xs tracking-widest uppercase cursor-pointer"
            >
              SAVE CODE
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== ROCKET PASS (IMG_1226 & IMG_1227) ==================== */
interface PassTile {
  id: string;
  tier: number;
  premTitle: string;
  premSub: string;
  premCredits: number;
  freeTitle?: string;
  freeSub?: string;
  freeCredits?: number;
  reqXp: number;
  apply?: Partial<CarLoadout>;
}

const PASS_TRACK: PassTile[] = [
  { id: 't1', tier: 1, premTitle: 'FENNEC BODY', premSub: 'PRO CAR BODY', premCredits: 0, reqXp: 0, apply: { body: 'fennec' } },
  { id: 't2', tier: 2, premTitle: 'PLASMA STREAM', premSub: 'IMPORT BOOST', premCredits: 0, freeTitle: 'TITLE: MYTHICAL', freeSub: 'PLAYER TITLE', freeCredits: 50, reqXp: 200, apply: { boost: 'plasma' } },
  { id: 't3', tier: 3, premTitle: 'CYAN LASER', premSub: 'TRAIL', premCredits: 0, reqXp: 400 },
  { id: 't4', tier: 4, premTitle: '10% PARTY XP', premSub: 'XP BOOST', premCredits: 0, reqXp: 650 },
  { id: 't5', tier: 5, premTitle: '100 CREDITS', premSub: 'CURRENCY', premCredits: 100, freeTitle: 'REWARD PACK', freeSub: 'SPORTS ITEM', freeCredits: 100, reqXp: 900 },
  { id: 't6', tier: 6, premTitle: 'REACTOR WHEELS', premSub: 'EXOTIC WHEELS', premCredits: 0, reqXp: 1200, apply: { wheels: 'reactor' } },
  { id: 't7', tier: 7, premTitle: 'ACG EMBLEM', premSub: 'TOPPER', premCredits: 0, reqXp: 1500, apply: { topper: 'fin' } },
  { id: 't8', tier: 8, premTitle: 'TECH GRID', premSub: 'ANIMATED DECAL', premCredits: 0, freeTitle: 'CURLY STRAW', freeSub: 'LUXURY ANTENNA', freeCredits: 0, reqXp: 0, apply: { antenna: 'curly_straw' } },
  { id: 't9', tier: 9, premTitle: 'BALL HAWK', premSub: 'PLAYER TITLE', premCredits: 0, reqXp: 2100 },
  { id: 't10', tier: 10, premTitle: '5% XP BOOST', premSub: 'XP BOOST', premCredits: 0, freeTitle: 'REWARD PACK', freeSub: 'SPORTS ITEM', freeCredits: 150, reqXp: 2500 },
  { id: 't11', tier: 11, premTitle: 'EMERALD ION', premSub: 'BOOST', premCredits: 0, reqXp: 3000, apply: { boost: 'emerald' } },
  { id: 't12', tier: 12, premTitle: '100 CREDITS', premSub: 'CURRENCY', premCredits: 100, reqXp: 3600 },
];

interface RocketPassPanelProps {
  stats: CareerStats;
  loadout: CarLoadout;
  options: GameOptions;
  onBack: () => void;
  onClaimTier: (tierId: string, rewardCredits: number, apply?: Partial<CarLoadout>) => void;
  onPreview?: (apply: Partial<CarLoadout>) => void;
  onToggleTeam?: () => void;
  onUnlockPremium?: () => void;
}

export function RocketPassPanel({
  stats,
  loadout,
  onBack,
  onClaimTier,
  onPreview,
  onToggleTeam,
  onUnlockPremium,
}: RocketPassPanelProps) {
  const [selectedTier, setSelectedTier] = useState<PassTile>(PASS_TRACK[7]); // Curly Straw default matching IMG_1226/1227
  const [collapsed, setCollapsed] = useState(false);

  const isFreeFocused = selectedTier.id === 't8';
  const featuredTitle = isFreeFocused && selectedTier.freeTitle ? selectedTier.freeTitle : selectedTier.premTitle;
  const featuredSub = isFreeFocused && selectedTier.freeSub ? selectedTier.freeSub : selectedTier.premSub;
  const xpPct = Math.min(100, Math.max(12, ((stats.xp % 1000) / 1000) * 100));

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between select-none">
      {/* Top Row: Shield Tier Badge + Featured Item Title matching IMG_1226/1227 */}
      <div className="flex items-start justify-between px-4 sm:px-8 pt-4">
        <div className="pointer-events-auto flex items-start gap-3">
          {/* Shield Tier Badge */}
          <div
            className="w-16 h-20 flex items-center justify-center border-2 border-sky-200 shadow-[0_0_24px_rgba(56,189,248,0.65)]"
            style={{
              clipPath: 'polygon(50% 0%, 100% 18%, 88% 78%, 50% 100%, 12% 78%, 0% 18%)',
              background: 'linear-gradient(180deg, #7dd3fc 0%, #0284c7 60%, #082f49 100%)',
            }}
          >
            <span className="font-display font-black text-3xl text-white drop-shadow">{stats.level}</span>
          </div>

          <div className="pt-1">
            <div className="bg-[#09274d]/90 border border-sky-300/45 px-4 py-1.5 min-w-[215px]">
              <div className="flex items-baseline justify-between">
                <span className="font-display italic font-light text-lg tracking-widest text-white uppercase">
                  ROCKET PASS
                </span>
              </div>
              <div className="text-[10px] font-display text-sky-200/80 tracking-wider">DEC 14 - MAR 18</div>
              <div className="mt-1 h-1.5 bg-slate-900 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-sky-400 to-amber-400" style={{ width: `${xpPct}%` }} />
              </div>
              <button
                onClick={onUnlockPremium}
                className="mt-1.5 text-[10px] font-display font-bold tracking-widest uppercase text-sky-200 hover:text-white cursor-pointer"
              >
                {stats.rocketPassPremium ? '✓ PREMIUM ACTIVE' : 'GET PREMIUM'}
              </button>
            </div>
            <div className="text-[10px] font-display font-bold tracking-widest text-white/90 mt-1 drop-shadow">
              GET PREMIUM FOR 50% XP BOOST
            </div>
          </div>
        </div>

        {/* Top-right giant light-weight preview title (CURLY STRAW / LUXURY ANTENNA) */}
        <div className="text-right pointer-events-none">
          <div
            className="font-display font-light text-3xl sm:text-5xl tracking-[0.06em] uppercase text-white leading-none"
            style={{ textShadow: '0 4px 20px rgba(0,0,0,0.85)' }}
          >
            {featuredTitle}
          </div>
          <div className="font-display font-light text-xs sm:text-sm tracking-[0.42em] text-sky-100/90 uppercase mt-1 drop-shadow">
            {featuredSub}
          </div>
        </div>
      </div>

      {/* Bottom Dock: Collapsible Horizontal 2-Row Tier Track */}
      <div className="pointer-events-auto flex flex-col">
        <div className="flex justify-center">
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="px-4 py-1 bg-[#071832]/90 border-t border-x border-sky-300/45 text-[10px] font-display font-bold tracking-widest text-sky-200 uppercase flex items-center gap-1 cursor-pointer"
          >
            {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {collapsed ? 'EXPAND' : 'COLLAPSE'}
          </button>
        </div>

        {!collapsed && (
          <div className="mx-3 sm:mx-8 bg-[#051828]/92 border border-sky-300/35 p-2.5 overflow-x-auto">
            <div className="min-w-[820px] grid grid-cols-[26px_repeat(12,1fr)] gap-1.5">
              {/* Row 1: PREMIUM */}
              <div className="flex items-center justify-center bg-teal-900/70 text-[9px] font-display font-black tracking-widest text-teal-200 uppercase [writing-mode:vertical-rl] rotate-180">
                PREMIUM
              </div>
              {PASS_TRACK.map((tile) => {
                const unlocked = Boolean(stats.rocketPassPremium) && stats.xp >= tile.reqXp;
                const claimed = stats.claimedRewards?.includes(`${tile.id}_p`);
                return (
                  <button
                    key={`${tile.id}_p`}
                    onClick={() => {
                      setSelectedTier(tile);
                      if (tile.apply) onPreview?.(tile.apply);
                      if (unlocked && !claimed) onClaimTier(`${tile.id}_p`, tile.premCredits, tile.apply);
                    }}
                    className={`h-[76px] border p-1 flex flex-col items-center justify-between text-center cursor-pointer transition ${
                      selectedTier.id === tile.id
                        ? 'bg-teal-600/80 border-2 border-white'
                        : 'bg-teal-950/85 border-teal-500/40 hover:border-teal-200'
                    }`}
                  >
                    <div className="w-full flex justify-between items-center text-[8px] font-display font-bold text-teal-200">
                      {claimed ? <Check className="w-2.5 h-2.5 text-emerald-300" /> : <Lock className="w-2.5 h-2.5 opacity-60" />}
                      <span>T{tile.tier}</span>
                    </div>
                    <Award className="w-5 h-5 text-teal-200" />
                    <span className="text-[8px] font-display font-bold text-white leading-tight line-clamp-2">
                      {tile.premTitle}
                    </span>
                  </button>
                );
              })}

              {/* Row 2: FREE */}
              <div className="flex items-center justify-center bg-slate-800/80 text-[9px] font-display font-black tracking-widest text-slate-300 uppercase [writing-mode:vertical-rl] rotate-180">
                FREE
              </div>
              {PASS_TRACK.map((tile) => {
                const hasFree = Boolean(tile.freeTitle);
                const unlocked = hasFree && stats.xp >= tile.reqXp;
                const claimed = stats.claimedRewards?.includes(`${tile.id}_f`);
                return (
                  <button
                    key={`${tile.id}_f`}
                    disabled={!hasFree}
                    onClick={() => {
                      if (!hasFree) return;
                      setSelectedTier(tile);
                      if (tile.apply) onPreview?.(tile.apply);
                      if (unlocked && !claimed) onClaimTier(`${tile.id}_f`, tile.freeCredits || 0, tile.apply);
                    }}
                    className={`h-[64px] border p-1 flex flex-col items-center justify-between text-center ${
                      !hasFree
                        ? 'bg-[#081524]/70 border-white/10 cursor-default'
                        : selectedTier.id === tile.id
                        ? 'bg-[#1a3e63] border-2 border-white cursor-pointer shadow-[0_0_16px_rgba(125,211,252,0.75)]'
                        : 'bg-[#0c2238] border-sky-400/35 hover:border-white cursor-pointer'
                    }`}
                  >
                    {hasFree && (
                      <>
                        {tile.id === 't8' ? (
                          <Flag className="w-5 h-5 text-purple-300 mt-1" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-sky-300 mt-1" />
                        )}
                        <span className="text-[8px] font-display font-bold text-white leading-tight line-clamp-2">
                          {claimed ? '✓ CLAIMED' : tile.freeTitle}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-2.5 bg-[#040c1a]/92 border-t border-white/10 flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-xs font-display font-bold uppercase tracking-widest text-white hover:text-sky-200 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            BACK
          </button>
          <button
            onClick={onToggleTeam}
            className="text-xs font-display font-bold uppercase tracking-widest text-sky-200 hover:text-white cursor-pointer"
          >
            {loadout.previewTeam === 'blue' ? 'VIEW ORANGE CAR' : 'VIEW BLUE CAR'}
          </button>
        </div>
      </div>
    </div>
  );
}
