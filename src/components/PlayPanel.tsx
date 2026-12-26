import { useState } from 'react';
import {
  Box,
  Clock,
  Globe,
  GraduationCap,
  Play,
  Shield,
  Trophy,
  X,
} from 'lucide-react';
import { ARENAS, getRankInfo } from '../data/presets';
import {
  ArenaId,
  CareerStats,
  GameOptions,
  MatchConfig,
  MutatorType,
  SeasonState,
} from '../types';
import { BottomBar } from './BottomBar';
import { MatchConfigView, PrivateHubView, SeasonView } from './PlaySubViews';

type PlayView =
  | 'hub'
  | 'casual'
  | 'competitive'
  | 'tournaments'
  | 'offline'
  | 'exhibition'
  | 'local_match'
  | 'season'
  | 'private'
  | 'private_create';

type TourneyTab = 'SCHEDULE' | 'REWARDS' | 'CUSTOM' | 'HISTORY';

interface PlayPanelProps {
  stats: CareerStats;
  options: GameOptions;
  onBack: () => void;
  onOpenTraining: () => void;
  onStartMatch: (config: MatchConfig) => void;
  onTogglePartyBot: () => void;
  onOpenFriends: () => void;
  onUpdateRegion?: (region: string) => void;
  onSaveSeason?: (season: SeasonState) => void;
  onOpenRings?: () => void;
  onOpenOnline?: (tab?: 'public' | 'private' | 'friends') => void;
}

const REGIONS = ['EUROPE', 'US-EAST', 'US-WEST', 'MIDDLE EAST', 'ASIA-EAST', 'OCEANIA'];

const CASUAL_CARDS = [
  { id: 'casual_4v4', top: '4v4', name: 'QUADS', teamSize: 4, mutator: 'standard' as MutatorType, grad: 'from-[#1e3a8a] via-[#2563eb] to-[#7c3aed]', icon: 'QUADS' },
  { id: 'casual_3v3', top: '3v3', name: 'STANDARD', teamSize: 3, mutator: 'standard' as MutatorType, grad: 'from-[#065f46] via-[#0ea5e9] to-[#1e3a8a]', icon: 'CAR' },
  { id: 'casual_2v2', top: '2v2', name: 'DOUBLES', teamSize: 2, mutator: 'standard' as MutatorType, grad: 'from-[#0e7490] via-[#0369a1] to-[#1e1b4b]', icon: 'DUO' },
  { id: 'casual_1v1', top: '1v1', name: 'DUEL', teamSize: 1, mutator: 'standard' as MutatorType, grad: 'from-[#9a3412] via-[#b45309] to-[#14532d]', icon: 'SOLO' },
  { id: 'casual_heatseeker', top: '3v3', name: 'SPLIT SHOT HEATSEEKER', teamSize: 3, mutator: 'standard' as MutatorType, grad: 'from-[#701a75] via-[#ea580c] to-[#0f172a]', icon: 'BALL' },
  { id: 'casual_knockout', top: 'FREE-FOR-ALL', name: 'KNOCKOUT', teamSize: 2, mutator: 'rumble' as MutatorType, grad: 'from-[#1e3a8a] via-[#9333ea] to-[#eab308]', icon: 'KO' },
  { id: 'casual_ltm_snowday', top: 'LIMITED TIME MODE', name: 'TACTICAL SNOW DAY', teamSize: 3, mutator: 'snowday' as MutatorType, grad: 'from-[#0284c7] via-[#0f172a] to-[#dc2626]', icon: 'PUCK', isLtm: true },
];

const COMP_CARDS = [
  { id: 'comp_3v3', top: '3v3', name: 'STANDARD', teamSize: 3, mutator: 'standard' as MutatorType, grad: 'from-[#065f46] via-[#0ea5e9] to-[#1e3a8a]' },
  { id: 'comp_2v2', top: '2v2', name: 'DOUBLES', teamSize: 2, mutator: 'standard' as MutatorType, grad: 'from-[#0e7490] via-[#0369a1] to-[#1e1b4b]' },
  { id: 'comp_1v1', top: '1v1', name: 'DUEL', teamSize: 1, mutator: 'standard' as MutatorType, grad: 'from-[#9a3412] via-[#b45309] to-[#14532d]' },
  { id: 'comp_heatseeker', top: '2v2', name: 'HEATSEEKER', teamSize: 2, mutator: 'standard' as MutatorType, grad: 'from-[#6b21a8] via-[#be185d] to-[#1e3a8a]' },
  { id: 'extra_rumble', top: '3v3', name: 'RUMBLE', teamSize: 3, mutator: 'rumble' as MutatorType, grad: 'from-[#c2410c] via-[#1d4ed8] to-[#0f172a]' },
  { id: 'extra_hoops', top: '2v2', name: 'HOOPS', teamSize: 2, mutator: 'hoops' as MutatorType, grad: 'from-[#78350f] via-[#b45309] to-[#0c4a6e]' },
  { id: 'extra_snowday', top: '3v3', name: 'SNOW DAY', teamSize: 3, mutator: 'snowday' as MutatorType, grad: 'from-[#0369a1] via-[#38bdf8] to-[#0f172a]' },
  { id: 'extra_dropshot', top: '3v3', name: 'DROPSHOT', teamSize: 3, mutator: 'dropshot' as MutatorType, grad: 'from-[#1e3a8a] via-[#dc2626] to-[#3b0764]' },
];

export function PlayPanel({
  stats,
  options,
  onBack,
  onOpenTraining,
  onStartMatch,
  onTogglePartyBot,
  onOpenFriends,
  onUpdateRegion,
  onSaveSeason,
  onOpenRings,
  onOpenOnline,
}: PlayPanelProps) {
  const isAr = options.language === 'ar';
  const [view, setView] = useState<PlayView>('hub');
  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedCasual, setSelectedCasual] = useState<string[]>(['casual_2v2']);
  const [selectedComp, setSelectedComp] = useState<string[]>(['comp_3v3']);
  const [tourneyTab, setTourneyTab] = useState<TourneyTab>('SCHEDULE');
  const [showRegionModal, setShowRegionModal] = useState(false);
  const [showArenaModal, setShowArenaModal] = useState(false);
  const [likedArena, setLikedArena] = useState<ArenaId>('champions');
  const [previewArena, setPreviewArena] = useState<ArenaId>('champions');

  const region = stats.region || 'EUROPE';
  const rank = getRankInfo(stats.mmr);
  const seasonWins = stats.seasonWins || 0;

  const togglePlaylist = (id: string, list: string[], setList: (v: string[]) => void) => {
    if (multiSelect) {
      setList(list.includes(id) ? (list.length > 1 ? list.filter((x) => x !== id) : list) : [...list, id]);
    } else {
      setList([id]);
    }
  };

  const launchCasual = () => {
    const picked = CASUAL_CARDS.find((c) => c.id === selectedCasual[0]) || CASUAL_CARDS[2];
    onStartMatch({
      playlist: picked.id as MatchConfig['playlist'],
      kind: 'match',
      title: `${picked.top} ${picked.name}`,
      teamSize: picked.teamSize,
      difficulty: 'pro',
      durationSec: 300,
      arena: likedArena,
      mutator: picked.mutator,
      ranked: false,
    });
  };

  const launchComp = () => {
    const picked = COMP_CARDS.find((c) => c.id === selectedComp[0]) || COMP_CARDS[0];
    onStartMatch({
      playlist: picked.id as MatchConfig['playlist'],
      kind: 'match',
      title: `RANKED ${picked.top} ${picked.name}`,
      teamSize: picked.teamSize,
      difficulty: 'allstar',
      durationSec: 300,
      arena: 'champions',
      mutator: picked.mutator,
      ranked: true,
    });
  };

  const goBack = () => {
    if (view === 'hub') onBack();
    else if (view === 'exhibition' || view === 'season') setView('offline');
    else if (view === 'local_match' || view === 'private_create') setView('private');
    else setView('hub');
  };

  const watermark =
    view === 'hub'
      ? 'PLAY'
      : view === 'casual'
      ? 'CASUAL'
      : view === 'competitive'
      ? 'COMPETITIVE'
      : view === 'tournaments'
      ? 'SCHEDULE'
      : view === 'offline'
      ? 'PLAY OFFLINE'
      : view === 'exhibition'
      ? 'EXHIBITION'
      : view === 'local_match'
      ? 'LOCAL MATCH'
      : view === 'season'
      ? 'SEASON'
      : 'PRIVATE MATCH';

  const isCyberBg = view === 'exhibition' && previewArena === 'core707';

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between select-none overflow-hidden"
      style={{
        background: isCyberBg
          ? 'linear-gradient(125deg, rgba(22,12,56,0.88) 0%, rgba(76,29,149,0.52) 55%, rgba(190,24,93,0.42) 100%)'
          : view === 'local_match' || view === 'private_create'
          ? 'linear-gradient(180deg, rgba(6,16,38,0.86) 0%, rgba(12,32,68,0.48) 55%, rgba(4,10,24,0.88) 100%)'
          : 'linear-gradient(180deg, rgba(8,14,28,0.82) 0%, rgba(12,24,48,0.58) 55%, rgba(6,13,26,0.92) 100%)',
      }}
    >
      {/* Giant faint background watermark matching Rocket League screenshots */}
      <div className="fixed left-4 top-2 font-display font-black text-[76px] sm:text-[106px] leading-none tracking-[0.06em] text-white/[0.06] pointer-events-none uppercase">
        {watermark}
      </div>

      {/* === TOURNAMENTS TOP TABS BAR === */}
      {view === 'tournaments' && (
        <div className="relative z-10 w-full flex items-center justify-between px-6 pt-3">
          <div className="flex items-center gap-1">
            {(['SCHEDULE', 'REWARDS', 'CUSTOM', 'HISTORY'] as TourneyTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setTourneyTab(tab)}
                className={`px-5 py-2 font-display font-bold text-xs tracking-[0.14em] uppercase border-b-2 transition cursor-pointer ${
                  tourneyTab === tab
                    ? 'bg-sky-400/25 border-sky-200 text-white'
                    : 'bg-[#091830]/75 border-transparent text-sky-300/70 hover:text-white'
                }`}
                style={{ transform: 'skewX(-12deg)' }}
              >
                <span className="block" style={{ transform: 'skewX(12deg)' }}>
                  {tab}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 bg-[#091a33]/90 border border-emerald-400/40 px-3 py-1">
              <Trophy className="w-4 h-4 text-emerald-400" />
              <span className="font-mono-num text-sm font-bold text-white">
                {stats.tournamentTokens || 0}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* === MAIN CONTENT AREA === */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-10 pb-16 pt-6 overflow-y-auto">
        {/* 1. PLAY HUB (3x2 Colorful Cards matching IMG_1201) */}
        {view === 'hub' && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 max-w-[820px] w-full">
            {/* CASUAL */}
            <button
              onClick={() => setView('casual')}
              className="relative h-[168px] border border-sky-300/50 hover:border-white overflow-hidden group cursor-pointer transition-transform hover:scale-[1.02]"
              style={{
                background: 'linear-gradient(135deg, #0ea5a4 0%, #0284c7 52%, #0c2c52 100%)',
              }}
            >
              {/* Gold top ribbon */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-amber-400 text-[#0b1b30] text-[9px] font-display font-black tracking-widest uppercase shadow z-10">
                LTM: TACTICAL SNOW DAY
              </div>
              {/* Stylized car vector */}
              <svg viewBox="0 0 220 120" className="absolute inset-0 w-full h-full opacity-80">
                <circle cx="195" cy="40" r="38" fill="#38bdf8" opacity="0.25" />
                <path d="M22 86 L46 60 L108 48 L158 58 L192 84 L178 96 L32 96 Z" fill="#06b6d4" stroke="#0f172a" strokeWidth="4" />
                <circle cx="62" cy="92" r="14" fill="#0f172a" stroke="#e0f2fe" strokeWidth="3" />
                <circle cx="152" cy="92" r="14" fill="#0f172a" stroke="#e0f2fe" strokeWidth="3" />
                <rect x="65" y="54" width="60" height="18" fill="#082f49" />
              </svg>
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent text-left">
                <div className="font-display font-black text-xl tracking-wider uppercase text-white">
                  {isAr ? 'مباراة عادية' : 'CASUAL'}
                </div>
              </div>
            </button>

            {/* COMPETITIVE */}
            <button
              onClick={() => setView('competitive')}
              className="relative h-[168px] border border-amber-300/60 hover:border-white overflow-hidden group cursor-pointer transition-transform hover:scale-[1.02]"
              style={{
                background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 48%, #3b0764 100%)',
              }}
            >
              <svg viewBox="0 0 220 120" className="absolute inset-0 w-full h-full opacity-85">
                <polygon points="48,18 68,36 48,54 28,36" fill="#fef08a" opacity="0.85" />
                <path d="M35 92 L78 58 L142 52 L198 76 L186 102 L48 106 Z" fill="#ff7b00" stroke="#1e1b4b" strokeWidth="4" />
                <circle cx="80" cy="95" r="14" fill="#0f172a" stroke="#fde047" strokeWidth="3" />
                <circle cx="164" cy="92" r="15" fill="#0f172a" stroke="#fde047" strokeWidth="3" />
                <path d="M128 32 L175 18 L195 28 L148 42 Z" fill="#ff5a00" stroke="#1e1b4b" strokeWidth="2.5" />
              </svg>
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent text-left">
                <div className="font-display font-black text-xl tracking-wider uppercase text-white">
                  {isAr ? 'تنافسي' : 'COMPETITIVE'}
                </div>
              </div>
            </button>

            {/* TOURNAMENTS */}
            <button
              onClick={() => setView('tournaments')}
              className="relative h-[168px] border border-emerald-300/50 hover:border-white overflow-hidden group cursor-pointer transition-transform hover:scale-[1.02]"
              style={{
                background: 'linear-gradient(135deg, #0c4a6e 0%, #4d7c0f 52%, #14532d 100%)',
              }}
            >
              <div className="absolute top-0 left-1/2 -translate-x-1/2 px-4 py-0.5 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-300 text-[#0b1b30] text-[9px] font-display font-black tracking-widest uppercase shadow z-10">
                JOINABLE
              </div>
              <div className="absolute inset-0 flex items-center justify-center opacity-85">
                <Trophy className="w-20 h-20 text-lime-200 drop-shadow-[0_0_24px_rgba(163,230,53,0.65)]" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 to-transparent text-left">
                <div className="text-[9.5px] font-display font-bold tracking-widest text-lime-200">
                  STARTS IN: 14 MINUTES
                </div>
                <div className="font-display font-black text-xl tracking-wider uppercase text-white leading-tight">
                  {isAr ? 'البطولات' : 'TOURNAMENTS'}
                </div>
              </div>
            </button>

            {/* TRAINING (Highlighted purple card matching IMG_1201!) */}
            <button
              onClick={onOpenTraining}
              className="relative h-[168px] border-2 border-white shadow-[0_0_24px_rgba(216,180,254,0.6)] overflow-hidden group cursor-pointer transition-transform hover:scale-[1.02]"
              style={{
                background: 'linear-gradient(135deg, #581c87 0%, #9333ea 52%, #3b0764 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <GraduationCap className="w-24 h-24 text-fuchsia-200 drop-shadow-[0_0_20px_rgba(240,171,252,0.85)]" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent text-left">
                <div className="font-display font-black text-xl tracking-wider uppercase text-white">
                  {isAr ? 'التدريب' : 'TRAINING'}
                </div>
              </div>
            </button>

            {/* PLAY OFFLINE */}
            <button
              onClick={() => setView('offline')}
              className="relative h-[168px] border border-sky-400/50 hover:border-white overflow-hidden group cursor-pointer transition-transform hover:scale-[1.02]"
              style={{
                background: 'linear-gradient(135deg, #075985 0%, #0284c7 50%, #0f172a 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <Box className="w-20 h-20 text-sky-200 drop-shadow-[0_0_18px_rgba(56,189,248,0.75)]" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent text-left">
                <div className="font-display font-black text-xl tracking-wider uppercase text-white">
                  {isAr ? 'لعب أوفلاين' : 'PLAY OFFLINE'}
                </div>
              </div>
            </button>

            {/* RINGS MODE (100 LEVELS) */}
            <button
              onClick={onOpenRings}
              className="relative h-[168px] border-2 border-cyan-300/80 hover:border-white shadow-[0_0_24px_rgba(34,211,238,0.45)] overflow-hidden group cursor-pointer transition-transform hover:scale-[1.02]"
              style={{
                background: 'linear-gradient(135deg, #0e7490 0%, #06b6d4 52%, #082f49 100%)',
              }}
            >
              <div className="absolute top-0 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-cyan-300 text-[#04182f] text-[9px] font-display font-black tracking-widest uppercase shadow z-10">
                {isAr ? '100 مستوى' : '100 LEVELS'}
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-20 h-20 rounded-full border-[10px] border-cyan-200 shadow-[0_0_22px_rgba(34,211,238,0.9)]" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent text-left">
                <div className="font-display font-black text-xl tracking-wider uppercase text-white">
                  {isAr ? 'مرحلة الحلقات' : 'RINGS MODE'}
                </div>
              </div>
            </button>

            {/* ONLINE PUBLIC & PRIVATE SERVERS */}
            <div className="col-span-2 md:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={() => (onOpenOnline ? onOpenOnline('public') : setView('private'))}
                className="relative h-[132px] border-2 border-emerald-300/75 hover:border-white overflow-hidden group cursor-pointer transition-transform hover:scale-[1.01]"
                style={{
                  background: 'linear-gradient(135deg, #065f46 0%, #0284c7 62%, #0c2c52 100%)',
                }}
              >
                <div className="absolute inset-0 flex items-center justify-center opacity-80">
                  <Globe className="w-14 h-14 text-emerald-200 drop-shadow-[0_0_18px_rgba(110,231,183,0.7)]" />
                </div>
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent text-left">
                  <div className="font-display font-black text-base tracking-wider uppercase text-white">
                    {isAr ? 'سيرفر عام (دخول مباشر بدون كود)' : 'PUBLIC SERVER (INSTANT JOIN)'}
                  </div>
                </div>
              </button>

              <button
                onClick={() => (onOpenOnline ? onOpenOnline('private') : setView('private'))}
                className="relative h-[132px] border border-orange-400/60 hover:border-white overflow-hidden group cursor-pointer transition-transform hover:scale-[1.01]"
                style={{
                  background: 'linear-gradient(135deg, #1e1b4b 0%, #7c2d12 58%, #f59e0b 100%)',
                }}
              >
                <div className="absolute inset-0 flex items-center justify-center opacity-80">
                  <Shield className="w-14 h-14 text-amber-300 drop-shadow-[0_0_18px_rgba(251,191,36,0.7)]" />
                </div>
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent text-left">
                  <div className="font-display font-black text-base tracking-wider uppercase text-white">
                    {isAr ? 'سيرفر خاص (بالكود)' : 'PRIVATE SERVER (CODE)'}
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* 2. CASUAL PLAYLIST (4 + 3 Cards matching IMG_1202) */}
        {view === 'casual' && (
          <div className="w-full max-w-[940px] flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2 px-1">
              <div>
                <div className="font-display font-black text-lg tracking-wider text-white flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                  TACTICAL SNOW DAY
                </div>
                <div className="text-[11px] font-mono-num text-amber-300/90 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> 13 Days 2 Hours 59 Minutes
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                <div className="text-[11px] font-mono-num text-sky-100 leading-tight text-right">
                  <div><strong className="text-white">629604</strong> PLAYERS ONLINE</div>
                  <div><strong className="text-white">41222</strong> IN PLAYLIST</div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setShowArenaModal(true)}
                    className="px-4 py-1 text-[10px] font-display font-bold tracking-widest uppercase bg-[#102c52] hover:bg-sky-500/50 border border-sky-300/45 text-white cursor-pointer"
                  >
                    ARENAS
                  </button>
                  <button
                    onClick={() => setShowRegionModal(true)}
                    className="px-4 py-1 text-[10px] font-display font-bold tracking-widest uppercase bg-[#102c52] hover:bg-sky-500/50 border border-sky-300/45 text-white cursor-pointer"
                  >
                    REGIONS ({region})
                  </button>
                </div>
              </div>
            </div>

            {/* Row 1: 4 cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {CASUAL_CARDS.slice(0, 4).map((card) => {
                const active = selectedCasual.includes(card.id);
                return (
                  <button
                    key={card.id}
                    onClick={() => togglePlaylist(card.id, selectedCasual, setSelectedCasual)}
                    className={`relative h-[138px] bg-gradient-to-br ${card.grad} border-2 transition-all overflow-hidden text-left cursor-pointer ${
                      active ? 'border-white shadow-[0_0_20px_rgba(255,255,255,0.55)] scale-[1.02]' : 'border-sky-300/40 hover:border-sky-200'
                    }`}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
                    {multiSelect && active && (
                      <div className="absolute top-2 right-2 w-4 h-4 bg-white text-[#07203d] text-[10px] font-black flex items-center justify-center">
                        ✓
                      </div>
                    )}
                    <div className="relative h-full p-3 flex flex-col justify-end">
                      <div className="font-display font-black text-2xl leading-none text-white drop-shadow">
                        {card.top}
                      </div>
                      <div className="font-display font-bold text-xs tracking-widest text-sky-200 uppercase">
                        {card.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Row 2: 3 centered cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-[705px] mx-auto w-full">
              {CASUAL_CARDS.slice(4).map((card) => {
                const active = selectedCasual.includes(card.id);
                return (
                  <button
                    key={card.id}
                    onClick={() => togglePlaylist(card.id, selectedCasual, setSelectedCasual)}
                    className={`relative h-[132px] bg-gradient-to-br ${card.grad} border-2 transition-all overflow-hidden text-left cursor-pointer ${
                      active ? 'border-white shadow-[0_0_20px_rgba(255,255,255,0.55)] scale-[1.02]' : 'border-sky-300/40 hover:border-sky-200'
                    }`}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/15" />
                    <div className="relative h-full p-3 flex flex-col justify-end">
                      <div className="font-display font-black text-sm leading-tight text-white uppercase drop-shadow">
                        {card.top}
                      </div>
                      <div className="font-display font-bold text-[11px] tracking-wider text-amber-200 uppercase">
                        {card.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. COMPETITIVE PLAYLIST (4x2 Grid matching IMG_1203) */}
        {view === 'competitive' && (
          <div className="w-full max-w-[940px] flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3 px-1">
              <div className="flex-1 min-w-[260px]">
                <div className="flex items-center justify-between mb-1">
                  <div className="font-display font-black text-xl tracking-widest uppercase text-slate-100">
                    {stats.matchesPlayed >= 10 ? rank.name : 'UNRANKED'}
                  </div>
                  <div className="font-mono-num text-xs font-bold text-amber-300">
                    {seasonWins} / 10 WINS
                  </div>
                </div>
                <div className="h-2.5 bg-slate-900 border border-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-600 to-amber-300"
                    style={{ width: `${Math.min(100, (seasonWins / 10) * 100)}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] font-display tracking-wider uppercase">
                  <span className="text-slate-300">SEASON REWARD LEVEL</span>
                  <span className="text-amber-300">
                    {stats.matchesPlayed >= 10 ? 'ADVANCE TO NEXT TIER' : 'MUST BE BRONZE RANK TO ADVANCE'}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5">
                <div className="text-[11px] font-mono-num text-sky-100 leading-tight text-right">
                  <div><strong className="text-white">629604</strong> PLAYERS ONLINE</div>
                  <div><strong className="text-white">24277</strong> IN PLAYLIST</div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setShowArenaModal(true)}
                    className="px-4 py-1 text-[10px] font-display font-bold tracking-widest uppercase bg-[#102c52] hover:bg-sky-500/50 border border-sky-300/45 text-white cursor-pointer"
                  >
                    ARENAS
                  </button>
                  <button
                    onClick={() => setShowRegionModal(true)}
                    className="px-4 py-1 text-[10px] font-display font-bold tracking-widest uppercase bg-[#102c52] hover:bg-sky-500/50 border border-sky-300/45 text-white cursor-pointer"
                  >
                    REGIONS ({region})
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {COMP_CARDS.map((card) => {
                const active = selectedComp.includes(card.id);
                return (
                  <button
                    key={card.id}
                    onClick={() => togglePlaylist(card.id, selectedComp, setSelectedComp)}
                    className={`relative h-[132px] bg-gradient-to-br ${card.grad} border-2 transition-all overflow-hidden text-left cursor-pointer ${
                      active ? 'border-white shadow-[0_0_20px_rgba(255,255,255,0.55)] scale-[1.02]' : 'border-sky-300/40 hover:border-sky-200'
                    }`}
                  >
                    <div className="absolute top-1.5 right-2 font-mono-num text-[10px] font-bold text-white/80">
                      100
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    <div className="relative h-full p-3 flex flex-col justify-end">
                      <div className="font-display font-black text-2xl leading-none text-white">
                        {card.top}
                      </div>
                      <div className="font-display font-bold text-xs tracking-widest text-sky-200 uppercase">
                        {card.name}
                      </div>
                      <div className="text-[9px] font-mono-num text-slate-300 mt-0.5">
                        {stats.matchesPlayed >= 10 ? rank.name : 'UNRANKED · 0/10 MATCHES'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. TOURNAMENTS SCHEDULE (matching IMG_1210 / 2nd inline image!) */}
        {view === 'tournaments' && (
          <div className="w-full max-w-[960px] flex flex-col gap-5">
            {tourneyTab === 'SCHEDULE' && (
              <>
                <div className="flex flex-col items-center">
                  <div className="text-[10px] font-display font-bold tracking-[0.2em] text-sky-200 uppercase mb-2">
                    TOP 3 WEEKLY PLACEMENTS
                  </div>
                  <div className="flex items-center gap-3">
                    {[1, 2, 3].map((slot) => (
                      <div
                        key={slot}
                        className="w-9 h-10 border border-sky-300/45 bg-[#0c2444]/85 flex items-center justify-center text-sky-300/50 text-xs font-mono-num"
                        style={{
                          clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
                        }}
                      >
                        {slot <= (stats.tournamentWins || 0) ? (
                          <Trophy className="w-4 h-4 text-amber-300" />
                        ) : (
                          '—'
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* 5:00PM JOINABLE */}
                  <div className="flex flex-col">
                    <div className="font-mono-num text-sm font-bold text-white text-right mb-1">5:00PM</div>
                    <button
                      onClick={() =>
                        onStartMatch({
                          playlist: 'tournament',
                          kind: 'match',
                          title: '3V3 SNOW DAY · QF',
                          teamSize: 3,
                          difficulty: 'rookie',
                          durationSec: 240,
                          arena: 'champions',
                          mutator: 'snowday',
                          ranked: true,
                          tournamentRound: 1,
                        })
                      }
                      className="relative h-[220px] border-2 border-white shadow-[0_0_24px_rgba(125,211,252,0.5)] overflow-hidden text-left cursor-pointer group"
                      style={{
                        background: 'linear-gradient(160deg, #0ea5e9 0%, #0369a1 52%, #082f49 100%)',
                      }}
                    >
                      <div className="absolute top-0 inset-x-0 py-1 bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-300 text-center font-display font-black text-[11px] tracking-[0.18em] text-[#09182e]">
                        JOINABLE
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-24 h-10 rounded-full bg-[#0c4a6e] border-4 border-sky-300/70 shadow-[0_12px_25px_rgba(0,0,0,0.45)]" />
                      </div>
                      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent">
                        <div className="text-[10px] font-display tracking-wider text-sky-200 uppercase">
                          2ND CHANCE STARTS IN: 14m 0s
                        </div>
                        <div className="font-display font-black text-base tracking-wide text-white leading-tight mt-0.5">
                          3V3 SNOW DAY (2ND CHANCE)
                        </div>
                        <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-display font-bold tracking-widest uppercase text-emerald-300">
                          <Play className="w-3 h-3 fill-current" /> JOIN
                        </div>
                      </div>
                    </button>
                    <div className="mt-1.5 text-[11px] font-display text-sky-200/80">
                      Region: <strong className="text-white">{region}</strong>
                    </div>
                  </div>

                  {/* 6:00PM 3V3 SOCCAR */}
                  <div className="flex flex-col">
                    <div className="font-mono-num text-sm font-bold text-white text-right mb-1">6:00PM</div>
                    <button
                      onClick={() =>
                        onStartMatch({
                          playlist: 'tournament',
                          kind: 'match',
                          title: '3V3 SOCCAR · QF',
                          teamSize: 3,
                          difficulty: 'pro',
                          durationSec: 240,
                          arena: 'champions',
                          mutator: 'standard',
                          ranked: true,
                          tournamentRound: 1,
                        })
                      }
                      className="relative h-[220px] border border-fuchsia-300/45 hover:border-white overflow-hidden text-left cursor-pointer"
                      style={{
                        background: 'linear-gradient(160deg, #db2777 0%, #6d28d9 52%, #1e1b4b 100%)',
                      }}
                    >
                      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                        <div className="text-[10px] font-display tracking-wider text-fuchsia-200 uppercase">
                          STARTS IN: 59m 0s
                        </div>
                        <div className="font-display font-black text-lg tracking-wide text-white mt-0.5">
                          3V3 SOCCAR
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* 7:00PM 2V2 SOCCAR */}
                  <div className="flex flex-col">
                    <div className="font-mono-num text-sm font-bold text-white text-right mb-1">7:00PM</div>
                    <button
                      onClick={() =>
                        onStartMatch({
                          playlist: 'tournament',
                          kind: 'match',
                          title: '2V2 SOCCAR · QF',
                          teamSize: 2,
                          difficulty: 'pro',
                          durationSec: 240,
                          arena: 'dfh',
                          mutator: 'standard',
                          ranked: true,
                          tournamentRound: 1,
                        })
                      }
                      className="relative h-[220px] border border-amber-300/45 hover:border-white overflow-hidden text-left cursor-pointer"
                      style={{
                        background: 'linear-gradient(160deg, #facc15 0%, #ea580c 52%, #1e293b 100%)',
                      }}
                    >
                      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                        <div className="text-[10px] font-display tracking-wider text-amber-200 uppercase">
                          STARTS IN: 1h 59m 0s
                        </div>
                        <div className="font-display font-black text-lg tracking-wide text-white mt-0.5">
                          2V2 SOCCAR
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* 8:00PM 2V2 PENTATHLON */}
                  <div className="flex flex-col">
                    <div className="font-mono-num text-sm font-bold text-white text-right mb-1">8:00PM</div>
                    <button
                      onClick={() =>
                        onStartMatch({
                          playlist: 'tournament',
                          kind: 'match',
                          title: '2V2 PENTATHLON · QF',
                          teamSize: 2,
                          difficulty: 'allstar',
                          durationSec: 240,
                          arena: 'urban',
                          mutator: 'rumble',
                          ranked: true,
                          tournamentRound: 1,
                        })
                      }
                      className="relative h-[220px] border border-emerald-300/45 hover:border-white overflow-hidden text-left cursor-pointer opacity-90 hover:opacity-100"
                      style={{
                        background: 'linear-gradient(160deg, #365314 0%, #14532d 55%, #09131c 100%)',
                      }}
                    >
                      <div className="absolute inset-0 flex items-center justify-center opacity-55">
                        <Trophy className="w-20 h-20 text-amber-400" />
                      </div>
                      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/55 to-transparent">
                        <div className="text-[10px] font-display tracking-wider text-lime-200 uppercase">
                          STARTS IN: 2h 59m 0s
                        </div>
                        <div className="font-display font-black text-lg tracking-wide text-white mt-0.5">
                          2V2 PENTATHLON
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              </>
            )}

            {tourneyTab === 'REWARDS' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-[820px] mx-auto w-full">
                {[
                  { name: 'PROSPECTS CUP', cost: '1,200', col: 'from-slate-600 to-slate-800' },
                  { name: 'CHALLENGERS CUP', cost: '4,000', col: 'from-amber-700 to-stone-900' },
                  { name: 'ALL-STARS CUP', cost: '12,000', col: 'from-sky-600 to-indigo-900' },
                  { name: 'CHROMATIC CUP', cost: '20,000', col: 'from-fuchsia-600 to-rose-900' },
                ].map((cup) => (
                  <div key={cup.name} className={`p-4 border border-sky-300/40 bg-gradient-to-b ${cup.col} text-center`}>
                    <Trophy className="w-12 h-12 mx-auto text-amber-300 mb-2" />
                    <div className="font-display font-black text-xs tracking-widest text-white">{cup.name}</div>
                    <div className="mt-2 font-mono-num text-xs text-emerald-300">{cup.cost} TOKENS</div>
                  </div>
                ))}
              </div>
            )}

            {tourneyTab === 'CUSTOM' && (
              <div className="max-w-[500px] mx-auto w-full border border-sky-300/45 bg-[#091c38]/95 p-6 text-center">
                <h3 className="font-display font-bold text-lg tracking-widest uppercase text-white">
                  CREATE CUSTOM TOURNAMENT
                </h3>
                <p className="text-xs text-sky-200/80 mt-2">
                  Start an instant 3-round offline AI bracket (Quarterfinal → Semifinal → Grand Final).
                </p>
                <button
                  onClick={() =>
                    onStartMatch({
                      playlist: 'tournament',
                      kind: 'match',
                      title: 'CUSTOM TOURNAMENT · QF',
                      teamSize: 2,
                      difficulty: 'pro',
                      durationSec: 180,
                      arena: 'champions',
                      mutator: 'standard',
                      ranked: false,
                      tournamentRound: 1,
                    })
                  }
                  className="mt-5 px-8 py-2.5 bg-sky-200 hover:bg-white text-[#07203d] font-display font-black tracking-widest uppercase cursor-pointer"
                >
                  START BRACKET
                </button>
              </div>
            )}

            {tourneyTab === 'HISTORY' && (
              <div className="max-w-[600px] mx-auto w-full border border-sky-300/45 bg-[#091c38]/95 p-6 text-center">
                <Trophy className="w-10 h-10 mx-auto text-sky-300/60 mb-2" />
                <div className="font-display font-bold text-sm tracking-widest uppercase text-white">
                  TOURNAMENT WINS: {stats.tournamentWins || 0}
                </div>
                <p className="text-xs text-sky-200/75 mt-1">
                  Win a 3-round bracket from the SCHEDULE tab to earn your trophy badge.
                </p>
              </div>
            )}
          </div>
        )}

        {/* 5. PLAY OFFLINE (Exact 2 blue cards matching IMG_1214!) */}
        {view === 'offline' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-[540px] w-full">
            <button
              onClick={() => setView('exhibition')}
              className="relative h-[185px] border-2 border-white shadow-[0_0_24px_rgba(56,189,248,0.5)] overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #0b4a7a 0%, #062544 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <svg viewBox="0 0 120 100" className="w-28 h-24 text-sky-400 group-hover:scale-105 transition-transform">
                  <circle cx="52" cy="40" r="18" fill="currentColor" opacity="0.9" />
                  <path d="M52 58 L38 86 M52 58 L66 86 M30 86 L74 86" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
                  <path d="M72 26 L102 10 M76 40 L108 38 M68 18 L82 4" stroke="#7dd3fc" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                EXHIBITION
              </div>
            </button>

            <button
              onClick={() => setView('season')}
              className="relative h-[185px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #083960 0%, #041b33 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <svg viewBox="0 0 120 100" className="w-28 h-24 text-sky-400 group-hover:scale-105 transition-transform">
                  <ellipse cx="60" cy="58" rx="44" ry="18" fill="none" stroke="currentColor" strokeWidth="6" />
                  <path d="M18 58 L18 76 C18 86 102 86 102 76 L102 58" fill="currentColor" opacity="0.7" />
                  <path d="M36 42 L36 16 L50 22 L36 28 M60 36 L60 10 L74 16 L60 22 M84 42 L84 18 L96 24 L84 30" stroke="#7dd3fc" strokeWidth="4" fill="none" />
                </svg>
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                SEASON
              </div>
            </button>
          </div>
        )}

        {/* 6. EXHIBITION / LOCAL / PRIVATE CREATE MATCH (IMG_1215 & IMG_1222) */}
        {view === 'exhibition' && (
          <MatchConfigView
            title="EXHIBITION MATCH"
            onStartMatch={onStartMatch}
            onPreviewArena={setPreviewArena}
          />
        )}

        {view === 'local_match' && (
          <MatchConfigView
            title="LOCAL MATCH"
            isLocal
            onStartMatch={onStartMatch}
            onPreviewArena={setPreviewArena}
          />
        )}

        {view === 'private_create' && (
          <MatchConfigView
            title="PRIVATE MATCH"
            isPrivate
            onStartMatch={onStartMatch}
            onPreviewArena={setPreviewArena}
          />
        )}

        {/* 7. PRIVATE MATCH 2x2 HUB (IMG_1220, IMG_1223, IMG_1224) */}
        {view === 'private' && (
          <PrivateHubView
            onCreatePrivate={() => setView('private_create')}
            onCreateLan={() => setView('local_match')}
            onStartMatch={onStartMatch}
          />
        )}

        {/* 8. SEASON MODE (IMG_1216, IMG_1217, IMG_1218, IMG_1219) */}
        {view === 'season' && (
          <SeasonView
            stats={stats}
            onSaveSeason={(s) => onSaveSeason?.(s)}
            onStartMatch={onStartMatch}
          />
        )}
      </div>

      {/* REGIONS Modal */}
      {showRegionModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center">
          <div className="w-[340px] border border-sky-300/50 bg-[#0b2345] p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="font-display font-bold text-sm tracking-widest uppercase text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-300" /> SELECT REGION
              </div>
              <button onClick={() => setShowRegionModal(false)} className="text-sky-200 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              {REGIONS.map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    onUpdateRegion?.(r);
                    setShowRegionModal(false);
                  }}
                  className={`py-2 px-3 text-left text-xs font-display font-bold tracking-widest uppercase border cursor-pointer ${
                    region === r
                      ? 'bg-sky-200 text-[#07203d] border-white'
                      : 'bg-[#071832] text-sky-100 border-sky-400/25 hover:border-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ARENAS Preference Modal */}
      {showArenaModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center">
          <div className="w-[360px] border border-sky-300/50 bg-[#0b2345] p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="font-display font-bold text-sm tracking-widest uppercase text-white">
                ARENA PREFERENCES
              </div>
              <button onClick={() => setShowArenaModal(false)} className="text-sky-200 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              {ARENAS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    setLikedArena(a.id);
                    setShowArenaModal(false);
                  }}
                  className={`py-2 px-3 text-left text-xs font-display font-bold tracking-widest uppercase border flex justify-between cursor-pointer ${
                    likedArena === a.id
                      ? 'bg-sky-200 text-[#07203d] border-white'
                      : 'bg-[#071832] text-sky-100 border-sky-400/25 hover:border-white'
                  }`}
                >
                  <span>{a.label}</span>
                  <span>{likedArena === a.id ? 'LIKED' : ''}</span>
                </button>
              ))}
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
            {view === 'hub' && (
              <button
                onClick={launchCasual}
                className="flex items-center gap-2 px-3.5 py-1 text-xs font-display font-bold uppercase tracking-wider text-amber-200 bg-[#091528]/90 border border-amber-400/50 hover:border-white cursor-pointer"
              >
                <span className="inline-flex w-4 h-4 rounded-full bg-amber-400 text-[9px] font-black items-center justify-center text-slate-950">
                  Y
                </span>
                {isAr ? 'لعب سريع' : 'QUICK PLAY'}
              </button>
            )}
            {(view === 'casual' || view === 'competitive') && (
              <>
                <button
                  onClick={() => setMultiSelect((v) => !v)}
                  className={`flex items-center gap-2 px-3.5 py-1 text-xs font-display font-bold uppercase tracking-wider border cursor-pointer ${
                    multiSelect
                      ? 'bg-amber-400 text-slate-950 border-white'
                      : 'bg-[#091528]/90 text-slate-200 border-sky-400/40 hover:border-white'
                  }`}
                >
                  {isAr ? `اختيار متعدد ${multiSelect ? 'مفعّل' : ''}` : `MULTIPLE SELECTION ${multiSelect ? 'ON' : ''}`}
                </button>
                <button
                  onClick={view === 'casual' ? launchCasual : launchComp}
                  className="flex items-center gap-2 px-4 py-1 text-xs font-display font-black uppercase tracking-wider text-[#07203d] bg-gradient-to-r from-emerald-300 to-sky-200 border border-white cursor-pointer"
                >
                  {isAr ? 'ابدأ المباراة' : 'FIND MATCH'}
                </button>
              </>
            )}
          </>
        }
      />
    </div>
  );
}
