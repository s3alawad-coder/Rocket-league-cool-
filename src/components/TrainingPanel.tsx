import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  GraduationCap,
  Heart,
  PencilRuler,
  Play,
  Plus,
  RefreshCw,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import {
  BotDifficulty,
  CareerStats,
  GameOptions,
  MatchConfig,
  TrainingPack,
  TrainingType,
} from '../types';
import { BottomBar } from './BottomBar';

type TrainingView = 'hub' | 'freeplay_menu' | 'browser';
type BrowserTab = 'FEATURED' | 'BROWSE' | 'FAVORITES' | 'CREATED' | 'HISTORY';

interface TrainingPanelProps {
  packs: TrainingPack[];
  stats: CareerStats;
  options: GameOptions;
  onBack: () => void;
  onStartMatch: (config: MatchConfig) => void;
  onSaveCustomPack: (pack: TrainingPack) => void;
  onToggleFavoritePack: (packId: string) => void;
  onRecordPackHistory: (packId: string) => void;
  onTogglePartyBot: () => void;
  onOpenFriends: () => void;
}

const formatTypeBadge = (pack: TrainingPack) => {
  const diff = pack.difficulty === 'allstar' ? 'ALL-STAR' : pack.difficulty.toUpperCase();
  return `${diff} ${pack.type.toUpperCase()}`;
};

export function TrainingPanel({
  packs,
  stats,
  onBack,
  onStartMatch,
  onSaveCustomPack,
  onToggleFavoritePack,
  onRecordPackHistory,
  onTogglePartyBot,
  onOpenFriends,
}: TrainingPanelProps) {
  const [view, setView] = useState<TrainingView>('hub');
  const [diffModal, setDiffModal] = useState<TrainingType | null>(null);
  const [browserTab, setBrowserTab] = useState<BrowserTab>('FEATURED');
  const [selectedPackId, setSelectedPackId] = useState<string>('gold_jan_2023');
  const [copied, setCopied] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [showCreator, setShowCreator] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'striker' | 'goalie' | 'aerial'>('striker');
  const [newDiff, setNewDiff] = useState<BotDifficulty>('pro');

  const favorites = stats.favoritePackIds || [];
  const history = stats.historyPackIds || [];

  const filteredPacks = useMemo(() => {
    if (browserTab === 'FEATURED') return packs.filter((p) => p.featured);
    if (browserTab === 'FAVORITES') return packs.filter((p) => favorites.includes(p.id));
    if (browserTab === 'CREATED') return packs.filter((p) => p.isCustom);
    if (browserTab === 'HISTORY') return packs.filter((p) => history.includes(p.id));
    return packs;
  }, [browserTab, packs, favorites, history]);

  const selectedPack =
    filteredPacks.find((p) => p.id === selectedPackId) ||
    filteredPacks[0] ||
    packs.find((p) => p.id === 'gold_jan_2023') ||
    packs[0];

  const launchPack = (pack: TrainingPack, title?: string) => {
    onRecordPackHistory(pack.id);
    onStartMatch({
      playlist:
        pack.type === 'tutorial'
          ? 'training_tutorial'
          : pack.type === 'goalie'
          ? 'training_goalie'
          : pack.type === 'aerial'
          ? 'training_aerial'
          : pack.isCustom
          ? 'training_custom'
          : 'training_striker',
      kind: 'training',
      title: title || pack.name,
      teamSize: 1,
      difficulty: pack.difficulty,
      durationSec: 0,
      arena: pack.arena,
      mutator: 'standard',
      ranked: false,
      trainingPack: pack,
    });
  };

  const launchDifficulty = (type: TrainingType, diff: BotDifficulty) => {
    setDiffModal(null);
    const id =
      type === 'tutorial'
        ? diff === 'rookie'
          ? 'tutorial_basic'
          : 'tutorial_advanced'
        : `${type}_${diff}`;
    const found = packs.find((p) => p.id === id) || packs.find((p) => p.type === type) || packs[0];
    launchPack(found);
  };

  const handleCopyCode = () => {
    if (!selectedPack?.code) return;
    navigator.clipboard?.writeText(selectedPack.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleLoadCode = () => {
    const clean = codeInput.trim().toUpperCase();
    const match = packs.find((p) => p.code?.toUpperCase() === clean);
    if (!match) {
      setCodeError('Pack code not found. Try ACCE-2B70-1CD0-5861');
      return;
    }
    setCodeError('');
    setShowCodeModal(false);
    setCodeInput('');
    setSelectedPackId(match.id);
    setBrowserTab('FEATURED');
  };

  const handleCreatePack = () => {
    const title = newName.trim() || 'MY CUSTOM PACK';
    const created: TrainingPack = {
      id: `custom_${Date.now()}`,
      name: title.toUpperCase(),
      type: newType,
      difficulty: newDiff,
      arena: 'champions',
      isCustom: true,
      author: stats.playerName || 'PLAYER 1',
      code: `${Math.random().toString(16).slice(2, 6).toUpperCase()}-${Math.random()
        .toString(16)
        .slice(2, 6)
        .toUpperCase()}-${Math.random().toString(16).slice(2, 6).toUpperCase()}-${Math.random()
        .toString(16)
        .slice(2, 6)
        .toUpperCase()}`,
      updatedAt: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).toUpperCase(),
      displayShotCount: 3,
      shots: [
        { id: 'c1', carPos: { x: 0, y: 0, z: 4 }, carYaw: 0, ballPos: { x: 0, y: newType === 'aerial' ? 6 : 2, z: -20 }, ballVel: { x: 0, y: newType === 'aerial' ? 6 : 0, z: 0 }, timerSec: 8 },
        { id: 'c2', carPos: { x: -10, y: 0, z: 2 }, carYaw: -0.3, ballPos: { x: -2, y: 2.5, z: -22 }, ballVel: { x: 4, y: 4, z: -2 }, timerSec: 8 },
        { id: 'c3', carPos: { x: 10, y: 0, z: 2 }, carYaw: 0.3, ballPos: { x: 2, y: 2.5, z: -22 }, ballVel: { x: -4, y: 4, z: -2 }, timerSec: 8 },
      ],
    };
    onSaveCustomPack(created);
    setNewName('');
    setShowCreator(false);
    setBrowserTab('CREATED');
    setSelectedPackId(created.id);
  };

  const goBack = () => {
    if (view === 'hub') onBack();
    else setView('hub');
  };

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between select-none overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, rgba(8,14,28,0.82) 0%, rgba(10,24,48,0.62) 55%, rgba(5,12,24,0.92) 100%)',
      }}
    >
      {/* Watermark matching IMG_1205 / IMG_1206 */}
      <div className="fixed left-4 top-2 font-display font-black text-[76px] sm:text-[106px] leading-none tracking-[0.06em] text-white/[0.06] pointer-events-none uppercase">
        {view === 'hub' ? 'TRAINING' : view === 'freeplay_menu' ? 'FREE PLAY' : 'TRAINING'}
      </div>

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-8 pb-16 pt-6 overflow-hidden">
        {/* 1. TRAINING HUB (Exact 3x2 blue icon cards matching IMG_1205) */}
        {view === 'hub' && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 max-w-[820px] w-full">
            {/* FREE PLAY */}
            <button
              onClick={() => setView('freeplay_menu')}
              className="relative h-[168px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #0b4a7a 0%, #05203c 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                {/* Field + shovel icon */}
                <svg viewBox="0 0 120 96" className="w-28 h-24 text-sky-400 drop-shadow-[0_0_14px_rgba(56,189,248,0.7)] group-hover:scale-105 transition-transform">
                  <polygon points="18,62 60,44 102,62 60,80" fill="none" stroke="currentColor" strokeWidth="7" strokeLinejoin="round" />
                  <path d="M58 56 L84 20 M76 14 L92 26" stroke="#7dd3fc" strokeWidth="7" strokeLinecap="round" />
                  <path d="M52 58 L62 46 L70 52 L60 64 Z" fill="currentColor" />
                </svg>
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                FREE PLAY
              </div>
            </button>

            {/* CUSTOM TRAINING (Highlighted border matching IMG_1205!) */}
            <button
              onClick={() => setView('browser')}
              className="relative h-[168px] border-2 border-white shadow-[0_0_24px_rgba(56,189,248,0.55)] overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #0d5285 0%, #07284a 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <PencilRuler className="w-20 h-20 text-sky-300 drop-shadow-[0_0_14px_rgba(125,211,252,0.85)] group-hover:scale-105 transition-transform" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                CUSTOM TRAINING
              </div>
            </button>

            {/* TUTORIAL */}
            <button
              onClick={() => setDiffModal('tutorial')}
              className="relative h-[168px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #083960 0%, #041b33 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <GraduationCap className="w-24 h-24 text-sky-400 drop-shadow-[0_0_14px_rgba(56,189,248,0.7)] group-hover:scale-105 transition-transform" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                TUTORIAL
              </div>
            </button>

            {/* AERIAL */}
            <button
              onClick={() => setDiffModal('aerial')}
              className="relative h-[168px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #083960 0%, #041b33 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                {/* Winged ball */}
                <svg viewBox="0 0 120 96" className="w-28 h-24 text-sky-400 drop-shadow-[0_0_14px_rgba(56,189,248,0.7)] group-hover:scale-105 transition-transform">
                  <path d="M12 28 Q34 26 44 46 Q28 52 16 44 Z M108 28 Q86 26 76 46 Q92 52 104 44 Z" fill="currentColor" opacity="0.88" />
                  <circle cx="60" cy="48" r="18" fill="none" stroke="#7dd3fc" strokeWidth="5" />
                  <polygon points="60,36 69,43 66,55 54,55 51,43" fill="currentColor" />
                  <path d="M52 70 L56 86 M68 70 L64 86" stroke="#7dd3fc" strokeWidth="3.5" strokeLinecap="round" />
                </svg>
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                AERIAL
              </div>
            </button>

            {/* STRIKER */}
            <button
              onClick={() => setDiffModal('striker')}
              className="relative h-[168px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #083960 0%, #041b33 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <Flame className="w-24 h-24 text-sky-400 drop-shadow-[0_0_16px_rgba(56,189,248,0.75)] group-hover:scale-105 transition-transform" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                STRIKER
              </div>
            </button>

            {/* GOALIE */}
            <button
              onClick={() => setDiffModal('goalie')}
              className="relative h-[168px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #083960 0%, #041b33 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <svg viewBox="0 0 120 96" className="w-28 h-24 text-sky-400 drop-shadow-[0_0_14px_rgba(56,189,248,0.7)] group-hover:scale-105 transition-transform">
                  <circle cx="78" cy="30" r="16" fill="none" stroke="#7dd3fc" strokeWidth="5" />
                  <polygon points="78,21 85,26 82,35 74,35 71,26" fill="currentColor" />
                  <path d="M20 72 L42 54 L66 48 L72 60 L28 80 Z" fill="currentColor" />
                  <circle cx="34" cy="76" r="6" fill="#041b33" stroke="#7dd3fc" strokeWidth="3" />
                  <circle cx="62" cy="64" r="6" fill="#041b33" stroke="#7dd3fc" strokeWidth="3" />
                </svg>
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                GOALIE
              </div>
            </button>
          </div>
        )}

        {/* 2. FREE PLAY SUBMENU (Exact 2x2 blue icon cards matching IMG_1206) */}
        {view === 'freeplay_menu' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-[600px] w-full">
            <button
              onClick={() =>
                onStartMatch({
                  playlist: 'freeplay',
                  kind: 'freeplay',
                  title: 'FREE PLAY',
                  teamSize: 1,
                  difficulty: 'pro',
                  durationSec: 0,
                  arena: 'champions',
                  mutator: 'standard',
                  ranked: false,
                })
              }
              className="relative h-[168px] border-2 border-white shadow-[0_0_24px_rgba(56,189,248,0.55)] overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #0d5285 0%, #07284a 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <svg viewBox="0 0 120 96" className="w-28 h-24 text-sky-400">
                  <polygon points="18,62 60,44 102,62 60,80" fill="none" stroke="currentColor" strokeWidth="7" strokeLinejoin="round" />
                  <path d="M58 56 L84 20 M76 14 L92 26" stroke="#7dd3fc" strokeWidth="7" strokeLinecap="round" />
                </svg>
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                FREE PLAY
              </div>
            </button>

            <button
              onClick={() => {
                const targets = packs.find((p) => p.id === 'aerial_targets') || packs[0];
                launchPack(targets, 'AERIAL TARGETS');
              }}
              className="relative h-[168px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #083960 0%, #041b33 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <Target className="w-24 h-24 text-sky-400 drop-shadow-[0_0_16px_rgba(56,189,248,0.75)]" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                AERIAL TARGETS
              </div>
            </button>

            <button
              onClick={() =>
                onStartMatch({
                  playlist: 'freeplay',
                  kind: 'freeplay',
                  title: 'ONLINE FREE PLAY (HOST)',
                  teamSize: 1,
                  difficulty: 'pro',
                  durationSec: 0,
                  arena: 'champions',
                  mutator: 'standard',
                  ranked: false,
                })
              }
              className="relative h-[168px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #083960 0%, #041b33 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center gap-1">
                <Plus className="w-16 h-16 text-sky-300" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                CREATE ONLINE FREE PLAY
              </div>
            </button>

            <button
              onClick={() =>
                onStartMatch({
                  playlist: 'freeplay',
                  kind: 'freeplay',
                  title: 'ONLINE FREE PLAY (JOIN)',
                  teamSize: 1,
                  difficulty: 'pro',
                  durationSec: 0,
                  arena: 'dfh',
                  mutator: 'standard',
                  ranked: false,
                })
              }
              className="relative h-[168px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
              style={{
                background: 'linear-gradient(160deg, #083960 0%, #041b33 100%)',
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <RefreshCw className="w-16 h-16 text-sky-300" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3 font-display font-bold text-sm tracking-widest uppercase text-white">
                JOIN ONLINE FREE PLAY
              </div>
            </button>
          </div>
        )}

        {/* 3. TRAINING BROWSER (Exact replica of IMG_1207 / IMG_1208!) */}
        {view === 'browser' && (
          <div className="w-full max-w-[1000px] h-[calc(100vh-145px)] min-h-[420px] flex flex-col">
            {/* Folder Tabs matching screenshot */}
            <div className="flex items-end gap-0.5 pl-2">
              {(['FEATURED', 'BROWSE', 'FAVORITES', 'CREATED', 'HISTORY'] as BrowserTab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setBrowserTab(tab)}
                  className={`px-4 py-1.5 font-display font-bold text-[11px] tracking-[0.14em] uppercase border-t border-x transition cursor-pointer ${
                    browserTab === tab
                      ? 'bg-[#1a558c] border-sky-200/70 text-white'
                      : 'bg-[#091c36]/85 border-sky-400/20 text-sky-300/75 hover:text-white'
                  }`}
                  style={{ transform: 'skewX(-12deg)' }}
                >
                  <span className="block" style={{ transform: 'skewX(12deg)' }}>
                    {tab}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex-1 flex flex-col md:flex-row gap-3 min-h-0">
              {/* Left scrollable pack list */}
              <div
                className="flex-1 border border-sky-300/40 flex flex-col min-h-0 overflow-hidden"
                style={{
                  background: 'linear-gradient(180deg, rgba(16,52,96,0.92) 0%, rgba(8,26,52,0.95) 100%)',
                }}
              >
                <div className="px-4 py-2 border-b border-sky-300/25 flex items-center justify-between">
                  <h2 className="font-display font-light text-2xl sm:text-3xl tracking-[0.12em] uppercase text-sky-100">
                    TRAINING BROWSER
                  </h2>
                  {browserTab === 'CREATED' && (
                    <button
                      onClick={() => setShowCreator(true)}
                      className="px-3 py-1 bg-sky-200 text-[#07203d] font-display font-bold text-[10px] tracking-widest uppercase cursor-pointer"
                    >
                      + NEW PACK
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-1.5 flex flex-col gap-1">
                  {filteredPacks.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-xs font-display tracking-widest uppercase text-sky-300/60 p-8">
                      No training packs in {browserTab} yet.
                    </div>
                  ) : (
                    filteredPacks.map((pack) => {
                      const active = selectedPack?.id === pack.id;
                      return (
                        <button
                          key={pack.id}
                          onClick={() => setSelectedPackId(pack.id)}
                          className={`w-full px-3 py-2 flex items-center justify-between border transition cursor-pointer ${
                            active
                              ? 'bg-gradient-to-r from-[#e8f6ff] via-[#cdeeff] to-[#e8f6ff] border-white text-[#072240] shadow-[0_0_16px_rgba(186,230,253,0.6)]'
                              : 'bg-[#10335d]/85 hover:bg-[#19477c]/90 border-sky-400/25 text-white'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 text-left">
                            <Flame
                              className={`w-7 h-7 shrink-0 ${
                                active ? 'text-sky-600' : 'text-sky-400'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="font-display font-bold text-sm tracking-wide uppercase truncate">
                                {pack.name}
                              </div>
                              <div
                                className={`text-[10px] font-display font-semibold tracking-wider uppercase ${
                                  active ? 'text-sky-800' : 'text-sky-300/80'
                                }`}
                              >
                                {formatTypeBadge(pack)}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 ml-2">
                            <span
                              className={`text-[10px] font-display tracking-widest uppercase hidden sm:inline ${
                                active ? 'text-sky-900' : 'text-sky-200/80'
                              }`}
                            >
                              {pack.author || 'PSYONIX'}
                            </span>
                            <div className="w-7 h-7 bg-gradient-to-br from-sky-400 to-blue-700 border border-sky-200/60 flex items-center justify-center text-[9px] font-black text-white">
                              P
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="px-3 py-2 border-t border-sky-300/20 flex items-center gap-3 bg-[#061830]/90">
                  <button
                    onClick={() => setView('hub')}
                    className="text-[11px] font-display font-bold uppercase tracking-wider text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="w-4 h-4 rounded-full bg-rose-600 text-[9px] font-black text-white inline-flex items-center justify-center">B</span>
                    CLOSE
                  </button>
                  <button
                    onClick={() => setShowCodeModal(true)}
                    className="text-[11px] font-display font-bold uppercase tracking-wider text-sky-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="w-4 h-4 rounded-full bg-sky-500 text-[9px] font-black text-white inline-flex items-center justify-center">X</span>
                    ENTER CODE
                  </button>
                </div>
              </div>

              {/* Right Detail Panel matching IMG_1207/1208 */}
              {selectedPack && (
                <div
                  className="w-full md:w-[290px] shrink-0 border border-sky-300/45 flex flex-col overflow-hidden"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(18,62,112,0.96) 0%, rgba(7,24,48,0.98) 100%)',
                  }}
                >
                  <div className="p-3.5 pb-2">
                    <div className="font-display font-bold text-lg tracking-wide uppercase text-white leading-tight">
                      {selectedPack.name}
                    </div>
                    <div className="text-[10.5px] font-display font-semibold tracking-widest uppercase text-sky-300">
                      {formatTypeBadge(selectedPack)}
                    </div>
                  </div>

                  {/* Stylized CHAMPIONS FIELD stadium banner */}
                  <div className="mx-3 border border-sky-300/45 overflow-hidden relative h-[112px]">
                    <svg viewBox="0 0 320 120" className="w-full h-full">
                      <defs>
                        <linearGradient id="cfSky" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#1e1b4b" />
                          <stop offset="45%" stopColor="#3b82f6" />
                          <stop offset="100%" stopColor="#f59e0b" />
                        </linearGradient>
                      </defs>
                      <rect width="320" height="120" fill="url(#cfSky)" />
                      <polygon points="0,95 95,62 225,62 320,95 320,120 0,120" fill="#14532d" />
                      <path d="M20 75 Q160 15 300 75" fill="none" stroke="#93c5fd" strokeWidth="6" opacity="0.65" />
                      <path d="M55 82 Q160 32 265 82" fill="none" stroke="#facc15" strokeWidth="3" opacity="0.6" />
                      <line x1="0" y1="98" x2="320" y2="98" stroke="#e2e8f0" strokeWidth="2" opacity="0.7" />
                      <circle cx="160" cy="98" r="14" fill="none" stroke="#e2e8f0" strokeWidth="2" opacity="0.7" />
                    </svg>
                    <div className="absolute top-1.5 left-2 px-2 py-0.5 bg-black/65 font-display font-bold text-[10px] tracking-widest uppercase text-white">
                      {selectedPack.arena === 'champions'
                        ? 'CHAMPIONS FIELD'
                        : selectedPack.arena.toUpperCase()}
                    </div>
                  </div>

                  <div className="p-3.5 flex flex-col gap-3 flex-1">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 bg-gradient-to-br from-sky-400 to-blue-700 border border-sky-200/70 flex items-center justify-center text-xs font-black text-white">
                        P
                      </div>
                      <div className="leading-tight">
                        <div className="text-[9px] font-display uppercase tracking-widest text-sky-300/80">
                          AUTHOR
                        </div>
                        <div className="text-xs font-display font-bold uppercase text-white">
                          {selectedPack.author || 'PSYONIX'}
                        </div>
                      </div>
                    </div>

                    <div className="leading-tight">
                      <div className="text-[9px] font-display uppercase tracking-widest text-sky-300/80">
                        LAST UPDATED
                      </div>
                      <div className="text-[11px] font-mono-num text-white">
                        {selectedPack.updatedAt || 'SEP 25, 2025 7:35 PM'}
                      </div>
                    </div>

                    <div className="leading-tight">
                      <div className="text-[9px] font-display uppercase tracking-widest text-sky-300/80">
                        DOWNLOAD CODE
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <span className="font-mono-num text-sm font-bold text-amber-200 tracking-wide">
                          {selectedPack.code || 'ACCE-2B70-1CD0-5861'}
                        </span>
                        <button
                          onClick={handleCopyCode}
                          className="p-1 text-sky-200 hover:text-white cursor-pointer"
                          title="Copy code"
                        >
                          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="mt-auto pt-2 border-t border-sky-300/20 flex items-center gap-2.5">
                      <Trophy className="w-8 h-8 text-sky-300/90" />
                      <div>
                        <div className="font-mono-num text-xl font-bold text-white leading-none">
                          {stats.trainingBest?.[selectedPack.id] || 0} /{' '}
                          {selectedPack.displayShotCount || selectedPack.shots.length}
                        </div>
                        <div className="text-[9.5px] font-display tracking-widest uppercase text-sky-300/85">
                          SHOTS COMPLETED
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 mt-1">
                      <button
                        onClick={() => launchPack(selectedPack)}
                        className="w-full py-2 bg-[#164a80] hover:bg-sky-300 hover:text-[#07203d] border border-sky-200/70 text-xs font-display font-bold tracking-[0.16em] uppercase text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" /> PLAY
                      </button>
                      <button
                        onClick={() => onToggleFavoritePack(selectedPack.id)}
                        className={`w-full py-1.5 border text-xs font-display font-bold tracking-[0.16em] uppercase flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          favorites.includes(selectedPack.id)
                            ? 'bg-rose-600/80 border-white text-white'
                            : 'bg-[#0c2d54] hover:bg-sky-500/30 border-sky-300/40 text-sky-100'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5" />
                        {favorites.includes(selectedPack.id) ? 'FAVORITED' : 'FAVORITE'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* === DIFFICULTY MODALS (Exact match to IMG_1204 / 1209 / 1211 / 1212 / 1213!) === */}
      {diffModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center">
          <div
            className="relative w-[360px] border border-sky-300/55 p-6 shadow-2xl"
            style={{
              background:
                'linear-gradient(180deg, #1b4d82 0%, #0d2b52 58%, #071933 100%)',
            }}
          >
            <button
              onClick={() => setDiffModal(null)}
              className="absolute top-2.5 right-2.5 w-6 h-6 bg-[#133863] hover:bg-sky-400/50 border border-sky-200/50 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            <h3 className="text-center font-display font-light text-2xl tracking-[0.14em] uppercase text-sky-100 mb-5">
              {diffModal.toUpperCase()} DIFFICULTY
            </h3>

            <div className="flex flex-col gap-2">
              {diffModal === 'tutorial' ? (
                <>
                  <button
                    onClick={() => launchDifficulty('tutorial', 'rookie')}
                    className="w-full py-2.5 bg-gradient-to-r from-sky-100 via-white to-sky-100 text-[#07203d] border border-white font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer"
                  >
                    BASIC
                  </button>
                  <button
                    onClick={() => launchDifficulty('tutorial', 'pro')}
                    className="w-full py-2.5 bg-[#113d6c] hover:bg-sky-400/40 text-white border border-sky-300/45 font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer"
                  >
                    ADVANCED
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => launchDifficulty(diffModal, 'rookie')}
                    className="w-full py-2.5 bg-gradient-to-r from-sky-100 via-white to-sky-100 text-[#07203d] border border-white font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer"
                  >
                    ROOKIE
                  </button>
                  <button
                    onClick={() => launchDifficulty(diffModal, 'pro')}
                    className="w-full py-2.5 bg-[#113d6c] hover:bg-sky-400/40 text-white border border-sky-300/45 font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer"
                  >
                    PRO
                  </button>
                  <button
                    onClick={() => launchDifficulty(diffModal, 'allstar')}
                    className="w-full py-2.5 bg-[#113d6c] hover:bg-sky-400/40 text-white border border-sky-300/45 font-display font-bold text-xs tracking-[0.18em] uppercase cursor-pointer"
                  >
                    ALL-STAR
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Enter Code Modal */}
      {showCodeModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center">
          <div className="w-[380px] border border-sky-300/50 bg-[#0d284c] p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="font-display font-bold text-sm tracking-widest uppercase text-white">
                ENTER DOWNLOAD CODE
              </div>
              <button onClick={() => setShowCodeModal(false)} className="text-sky-200 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="ACCE-2B70-1CD0-5861"
              className="w-full bg-[#06162b] border border-sky-400/40 px-3 py-2 font-mono-num text-sm text-amber-200 uppercase focus:outline-none focus:border-white"
            />
            {codeError && <p className="text-[11px] text-rose-400 mt-1.5">{codeError}</p>}
            <button
              onClick={handleLoadCode}
              className="mt-4 w-full py-2 bg-sky-200 hover:bg-white text-[#07203d] font-display font-black text-xs tracking-widest uppercase cursor-pointer"
            >
              FIND PACK
            </button>
          </div>
        </div>
      )}

      {/* Create Pack Modal */}
      {showCreator && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center">
          <div className="w-[380px] border border-sky-300/50 bg-[#0d284c] p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="font-display font-bold text-sm tracking-widest uppercase text-white">
                CREATE TRAINING PACK
              </div>
              <button onClick={() => setShowCreator(false)} className="text-sky-200 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Pack Name"
              className="w-full bg-[#06162b] border border-sky-400/40 px-3 py-2 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as 'striker' | 'goalie' | 'aerial')}
                className="bg-[#06162b] border border-sky-400/40 px-2 py-2 text-xs text-white uppercase"
              >
                <option value="striker">Striker</option>
                <option value="goalie">Goalie</option>
                <option value="aerial">Aerial</option>
              </select>
              <select
                value={newDiff}
                onChange={(e) => setNewDiff(e.target.value as BotDifficulty)}
                className="bg-[#06162b] border border-sky-400/40 px-2 py-2 text-xs text-white uppercase"
              >
                <option value="rookie">Rookie</option>
                <option value="pro">Pro</option>
                <option value="allstar">All-Star</option>
              </select>
            </div>
            <button
              onClick={handleCreatePack}
              className="mt-2 w-full py-2 bg-sky-200 hover:bg-white text-[#07203d] font-display font-black text-xs tracking-widest uppercase cursor-pointer"
            >
              SAVE & CREATE
            </button>
          </div>
        </div>
      )}

      <BottomBar
        stats={stats}
        onTogglePartyBot={onTogglePartyBot}
        onOpenFriends={onOpenFriends}
        onBack={view !== 'browser' ? goBack : undefined}
      />
    </div>
  );
}
