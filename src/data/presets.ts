import {
  ArenaId,
  BoostId,
  CarBodyId,
  CarLoadout,
  CarPreset,
  CareerStats,
  DecalId,
  GameOptions,
  GoalExplosionId,
  TopperId,
  TrainingPack,
  WheelId,
} from '../types';

export const DEFAULT_LOADOUT: CarLoadout = {
  body: 'octane',
  bluePrimary: '#1291f2',
  blueAccent: '#e2e8f0',
  orangePrimary: '#ff7b00',
  orangeAccent: '#ffffff',
  decal: 'stripes',
  wheels: 'dieci',
  boost: 'standard',
  topper: 'none',
  antenna: 'none',
  goalExplosion: 'classic',
  previewTeam: 'orange',
};

export const DEFAULT_PRESETS: CarPreset[] = [
  {
    id: 'preset_octane_classic',
    name: 'Octane Classic',
    loadout: { ...DEFAULT_LOADOUT },
  },
  {
    id: 'preset_octane_blue',
    name: 'Octane Sky Blue',
    loadout: {
      ...DEFAULT_LOADOUT,
      decal: 'stock',
      previewTeam: 'blue',
      bluePrimary: '#1291f2',
      blueAccent: '#dbeafe',
      wheels: 'tunica',
    },
  },
  {
    id: 'preset_dominus_night',
    name: 'Dominus Midnight',
    loadout: {
      ...DEFAULT_LOADOUT,
      body: 'dominus',
      bluePrimary: '#131d47',
      blueAccent: '#ff3d77',
      orangePrimary: '#c91a3d',
      orangeAccent: '#ffe066',
      decal: 'flames',
      wheels: 'cristiano',
      boost: 'neon',
      topper: 'fin',
      goalExplosion: 'supernova',
    },
  },
  {
    id: 'preset_fennec_gold',
    name: 'Fennec Gold Pro',
    loadout: {
      ...DEFAULT_LOADOUT,
      body: 'fennec',
      bluePrimary: '#0f766e',
      blueAccent: '#facc15',
      orangePrimary: '#d97706',
      orangeAccent: '#ffffff',
      decal: 'tech',
      wheels: 'goldstone',
      boost: 'goldrush',
      topper: 'crown',
      goalExplosion: 'gold',
    },
  },
];

export const DEFAULT_STATS: CareerStats = {
  playerName: 'PLAYER 1',
  level: 1,
  xp: 480,
  credits: 1250,
  matchesPlayed: 0,
  wins: 0,
  losses: 0,
  goals: 0,
  saves: 0,
  shots: 0,
  tournamentWins: 0,
  tournamentTokens: 0,
  mmr: 620, // Gold II
  trainingBest: {},
  ownedItems: ['dieci', 'standard', 'stripes', 'classic'],
  claimedRewards: [],
  partyBots: 0,
  clubName: '',
  clubTag: '',
  clubPrimary: '#ff7b00',
  clubAccent: '#1291f2',
  favoritePackIds: [],
  historyPackIds: [],
  claimedChallenges: [],
  tutorialBasicDone: false,
  goalieRookieDone: false,
  seasonWins: 0,
  competitiveUnlocked: true,
  rivalryProgress: 4,
  region: 'EUROPE',
  tradeInCounts: {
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
  },
  builtBlueprints: [],
  favoriteItems: [],
  archivedItems: [],
  rocketPassPremium: false,
  creatorCode: '',
};

export const DEFAULT_OPTIONS: GameOptions = {
  fov: 100,
  ballCamDefault: true,
  volume: 0.7,
  muted: false,
  language: 'ar',
  cameraDistance: 11.5,
  cameraHeight: 4.1,
};

export const BLUE_PALETTE = [
  '#0b6cff',
  '#0284c7',
  '#0891b2',
  '#0d9488',
  '#059669',
  '#4f46e5',
  '#7c3aed',
  '#1e3a8a',
  '#131d47',
  '#0f766e',
];

export const ORANGE_PALETTE = [
  '#ff6a00',
  '#f97316',
  '#ea580c',
  '#dc2626',
  '#e11d48',
  '#db2777',
  '#d97706',
  '#eab308',
  '#991b1b',
  '#f43f5e',
];

export const ACCENT_PALETTE = [
  '#ffffff',
  '#0d1117',
  '#33e6ff',
  '#ffd43b',
  '#ff3d77',
  '#22c55e',
  '#a855f7',
  '#fb923c',
  '#e2e8f0',
  '#0ea5e9',
];

export const CAR_BODIES: { id: CarBodyId; label: string; labelAr: string; hitbox: string }[] = [
  { id: 'octane', label: 'Octane', labelAr: 'أوكتين', hitbox: 'Balanced' },
  { id: 'fennec', label: 'Fennec', labelAr: 'فينيك', hitbox: 'Compact' },
  { id: 'dominus', label: 'Dominus', labelAr: 'دومينوس', hitbox: 'Flat' },
];

export const DECALS: { id: DecalId; label: string; labelAr: string }[] = [
  { id: 'stock', label: 'Clean Stock', labelAr: 'سادة' },
  { id: 'stripes', label: 'Stripes', labelAr: 'خطوط' },
  { id: 'flames', label: 'Flames', labelAr: 'لهب' },
  { id: 'lightning', label: 'Lightning', labelAr: 'برق' },
  { id: 'tech', label: 'Hex Tech', labelAr: 'سداسي تقني' },
];

export const WHEELS: { id: WheelId; label: string; labelAr: string; color: string; glow?: boolean }[] = [
  { id: 'dieci', label: 'Dieci Black', labelAr: 'ديسي أسود', color: '#1a1f29' },
  { id: 'cristiano', label: 'Cristiano', labelAr: 'كريستيانو', color: '#2b303a' },
  { id: 'tunica', label: 'Tunica Silver', labelAr: 'تونيكا فضي', color: '#cbd5e1' },
  { id: 'reactor', label: 'Reactor Cyan', labelAr: 'رياكتور أزرق', color: '#00d8ff', glow: true },
  { id: 'goldstone', label: 'Alpha Goldstone', labelAr: 'جولدستون ذهبي', color: '#f5b700', glow: true },
];

export const BOOSTS: {
  id: BoostId;
  label: string;
  labelAr: string;
  core: string;
  outer: string;
}[] = [
  { id: 'standard', label: 'Standard Orange', labelAr: 'برتقالي قياسي', core: '#fff5b8', outer: '#ff6a00' },
  { id: 'plasma', label: 'Blue Plasma', labelAr: 'بلازما زرقاء', core: '#d9f8ff', outer: '#0095ff' },
  { id: 'goldrush', label: 'Gold Rush', labelAr: 'تدفق ذهبي', core: '#fffbe6', outer: '#f5b700' },
  { id: 'neon', label: 'Hyper Magenta', labelAr: 'نيون وردي', core: '#ffe0f4', outer: '#ff2b8a' },
  { id: 'emerald', label: 'Emerald Ion', labelAr: 'أيون زمردي', core: '#d9ffe9', outer: '#00e676' },
  { id: 'crimson', label: 'Crimson Flame', labelAr: 'لهب قرمزي', core: '#ffd8d8', outer: '#ff1f3d' },
];

export const TOPPERS: { id: TopperId; label: string; labelAr: string }[] = [
  { id: 'none', label: 'None', labelAr: 'بدون' },
  { id: 'fin', label: 'Aero Roof Fin', labelAr: 'زعنفة سقف رياضية' },
  { id: 'crown', label: 'Royal Crown', labelAr: 'تاج ملكي' },
  { id: 'mohawk', label: 'Aero Crest', labelAr: 'عرف رياضي' },
  { id: 'cone', label: 'Training Cone', labelAr: 'قمع تدريب' },
];

export const GOAL_EXPLOSIONS: {
  id: GoalExplosionId;
  label: string;
  labelAr: string;
  color: string;
  secondary: string;
}[] = [
  { id: 'classic', label: 'Classic Shock', labelAr: 'موجة كلاسيكية', color: '#ff8c00', secondary: '#00b4ff' },
  { id: 'electro', label: 'Electroshock', labelAr: 'صاعقة زرقاء', color: '#00e5ff', secondary: '#ffffff' },
  { id: 'solar', label: 'Solar Flare', labelAr: 'انفجار شمسي', color: '#ff5100', secondary: '#ffe14d' },
  { id: 'supernova', label: 'Supernova', labelAr: 'سوبرنوفا', color: '#c026d3', secondary: '#38bdf8' },
  { id: 'gold', label: 'Golden Dust', labelAr: 'غبار ذهبي', color: '#facc15', secondary: '#fef9c3' },
];

export const ARENAS: {
  id: ArenaId;
  label: string;
  labelAr: string;
  skyTop: string;
  skyHorizon: string;
  fog: string;
  grassA: string;
  grassB: string;
  accentBlue: string;
  accentOrange: string;
}[] = [
  {
    id: 'champions',
    label: 'Champions Field',
    labelAr: 'ملعب الأبطال',
    skyTop: '#0a1633',
    skyHorizon: '#2a3c6b',
    fog: '#1b294f',
    grassA: '#1c6d3f',
    grassB: '#23824c',
    accentBlue: '#0ea5e9',
    accentOrange: '#f59e0b',
  },
  {
    id: 'core707',
    label: 'Core 707',
    labelAr: 'كور 707',
    skyTop: '#0e0726',
    skyHorizon: '#351b64',
    fog: '#261448',
    grassA: '#141936',
    grassB: '#1d244c',
    accentBlue: '#38bdf8',
    accentOrange: '#fb7185',
  },
  {
    id: 'winter',
    label: 'Frost Field',
    labelAr: 'ملعب الصقيع',
    skyTop: '#0d0c1c',
    skyHorizon: '#2e2442',
    fog: '#241e38',
    grassA: '#d9e8fa',
    grassB: '#c8dcf4',
    accentBlue: '#1d6feb',
    accentOrange: '#ff7b00',
  },
  {
    id: 'dfh',
    label: 'DFH Stadium',
    labelAr: 'ملعب DFH',
    skyTop: '#0d2b52',
    skyHorizon: '#3c7ab8',
    fog: '#29578c',
    grassA: '#1d6f3b',
    grassB: '#258046',
    accentBlue: '#00a2ff',
    accentOrange: '#ff7b00',
  },
  {
    id: 'urban',
    label: 'Urban Central',
    labelAr: 'المركز الحضري',
    skyTop: '#060c1d',
    skyHorizon: '#17294f',
    fog: '#101f3d',
    grassA: '#164d36',
    grassB: '#1c5c40',
    accentBlue: '#38bdf8',
    accentOrange: '#fb923c',
  },
  {
    id: 'wasteland',
    label: 'Wasteland Dusk',
    labelAr: 'غروب الصحراء',
    skyTop: '#26142e',
    skyHorizon: '#c25e38',
    fog: '#7d3e34',
    grassA: '#7a5228',
    grassB: '#8a5e2f',
    accentBlue: '#22d3ee',
    accentOrange: '#f59e0b',
  },
];

export function getRankInfo(mmr: number): { name: string; color: string; tier: number } {
  if (mmr < 300) return { name: 'Bronze II', color: '#cd7f32', tier: 1 };
  if (mmr < 500) return { name: 'Silver II', color: '#cbd5e1', tier: 2 };
  if (mmr < 720) return { name: 'Gold II', color: '#facc15', tier: 3 };
  if (mmr < 950) return { name: 'Platinum II', color: '#38bdf8', tier: 4 };
  if (mmr < 1200) return { name: 'Diamond II', color: '#60a5fa', tier: 5 };
  if (mmr < 1500) return { name: 'Champion II', color: '#c084fc', tier: 6 };
  return { name: 'Grand Champion', color: '#fb7185', tier: 7 };
}

// Field dimensions (half sizes) matching the spacious octagonal Rocket League Standard arena (96 x 120, exact 1:1.25 ratio)
export const FIELD = {
  HALF_W: 48, // Total width 96
  HALF_L: 60, // Total length 120
  CORNER_CUT: 14, // 45-degree chamfered corner cut along both X and Z
  HEIGHT: 24,
  GOAL_HALF_W: 11,
  GOAL_HEIGHT: 6.8,
  GOAL_DEPTH: 9.5,
  BALL_RADIUS: 1.85,
  CAR_HALF_W: 1.1,
  CAR_HALF_L: 1.95,
  CAR_HEIGHT: 1.15,
};

const mkShots = (type: 'striker' | 'goalie' | 'aerial' | 'tutorial', count: number, difficulty: 'rookie' | 'pro' | 'allstar') => {
  const spd = difficulty === 'rookie' ? 0.85 : difficulty === 'pro' ? 1.05 : 1.25;
  return Array.from({ length: count }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    if (type === 'goalie') {
      return {
        id: `g_${difficulty}_${i}`,
        carPos: { x: side * (i % 3 === 0 ? 0 : 4.5), y: 0, z: 41.5 },
        carYaw: side * 0.25,
        ballPos: { x: side * (3 + (i % 4) * 3.5), y: difficulty === 'rookie' ? 2.1 : 3.2 + (i % 3) * 1.1, z: 12 + (i % 3) * 4 },
        ballVel: { x: -side * (2.5 + (i % 3) * 2.2) * spd, y: (3.2 + (i % 2) * 1.4) * spd, z: 13.5 * spd },
        timerSec: 5,
      };
    }
    if (type === 'aerial') {
      return {
        id: `a_${difficulty}_${i}`,
        carPos: { x: side * (i % 3) * 5, y: 0, z: 6 + (i % 2) * 6 },
        carYaw: side * 0.22,
        ballPos: { x: side * (i % 4) * 3.2, y: 5.2 + (i % 3) * 1.4, z: -20 - (i % 3) * 3 },
        ballVel: { x: -side * 3.2 * spd, y: (5.8 + (i % 3) * 1.2) * spd, z: -2.2 * spd },
        timerSec: 7.5,
      };
    }
    if (type === 'tutorial') {
      return {
        id: `t_${difficulty}_${i}`,
        carPos: { x: 0, y: 0, z: 4 + i * 2 },
        carYaw: 0,
        ballPos: { x: i % 2 === 0 ? 0 : side * 4, y: 1.75 + (difficulty === 'pro' ? i * 0.5 : 0), z: -18 - i * 2 },
        ballVel: { x: difficulty === 'pro' ? side * 3 : 0, y: difficulty === 'pro' ? 3 : 0, z: 0 },
        timerSec: 12,
      };
    }
    return {
      id: `s_${difficulty}_${i}`,
      carPos: { x: side * ((i % 4) * 5), y: 0, z: -2 + (i % 3) * 5 },
      carYaw: side * 0.28,
      ballPos: { x: -side * ((i % 3) * 3.5), y: 1.75 + (difficulty === 'rookie' ? 0 : (i % 3) * 0.8), z: -22 - (i % 3) * 2.5 },
      ballVel: { x: side * (i % 3) * 2.5 * spd, y: (difficulty === 'rookie' ? 0 : 2.5) * spd, z: -2 * spd },
      timerSec: 8,
    };
  });
};

export const BUILTIN_TRAINING_PACKS: TrainingPack[] = [
  // Exact 9 Featured Training Browser Packs from Screenshots
  {
    id: 'gold_march_2023',
    name: 'GOLD PACK MARCH 2023',
    type: 'striker',
    difficulty: 'pro',
    arena: 'champions',
    featured: true,
    author: 'PSYONIX',
    code: '5A65-4073-F310-5495',
    updatedAt: 'SEP 25, 2025 7:35 PM',
    displayShotCount: 10,
    shots: mkShots('striker', 10, 'pro'),
  },
  {
    id: 'diamond_jan_2024',
    name: 'DIAMOND PACK JAN 2024',
    type: 'striker',
    difficulty: 'allstar',
    arena: 'champions',
    featured: true,
    author: 'PSYONIX',
    code: '9B21-7D4C-8E11-2940',
    updatedAt: 'SEP 25, 2025 7:35 PM',
    displayShotCount: 10,
    shots: mkShots('striker', 10, 'allstar'),
  },
  {
    id: 'ssl_jan_2024',
    name: 'SSL PACK JAN 2024',
    type: 'striker',
    difficulty: 'allstar',
    arena: 'champions',
    featured: true,
    author: 'PSYONIX',
    code: 'F82A-119D-4C02-77B1',
    updatedAt: 'SEP 25, 2025 7:35 PM',
    displayShotCount: 10,
    shots: mkShots('striker', 10, 'allstar'),
  },
  {
    id: 'platinum_july_2023',
    name: 'PLATINUM PACK JULY 2023',
    type: 'striker',
    difficulty: 'pro',
    arena: 'champions',
    featured: true,
    author: 'PSYONIX',
    code: '3C44-9E10-B7A2-6158',
    updatedAt: 'SEP 25, 2025 7:35 PM',
    displayShotCount: 10,
    shots: mkShots('striker', 10, 'pro'),
  },
  {
    id: 'champion_march_2023',
    name: 'CHAMPION PACK MARCH 2023',
    type: 'striker',
    difficulty: 'allstar',
    arena: 'champions',
    featured: true,
    author: 'PSYONIX',
    code: '7D0E-5581-2A9F-3042',
    updatedAt: 'SEP 25, 2025 7:35 PM',
    displayShotCount: 10,
    shots: mkShots('striker', 10, 'allstar'),
  },
  {
    id: 'bronze_jan_2024',
    name: 'BRONZE PACK JAN 2024',
    type: 'striker',
    difficulty: 'rookie',
    arena: 'champions',
    featured: true,
    author: 'PSYONIX',
    code: '1A77-8B32-E4C9-0912',
    updatedAt: 'SEP 25, 2025 7:35 PM',
    displayShotCount: 10,
    shots: mkShots('striker', 10, 'rookie'),
  },
  {
    id: 'gc_march_2023',
    name: 'GC PACK MARCH 2023',
    type: 'striker',
    difficulty: 'allstar',
    arena: 'champions',
    featured: true,
    author: 'PSYONIX',
    code: 'C93F-0D44-6A81-52E7',
    updatedAt: 'SEP 25, 2025 7:35 PM',
    displayShotCount: 10,
    shots: mkShots('striker', 10, 'allstar'),
  },
  {
    id: 'gold_jan_2023',
    name: 'GOLD PACK JAN 2023',
    type: 'striker',
    difficulty: 'pro',
    arena: 'champions',
    featured: true,
    author: 'PSYONIX',
    code: 'ACCE-2B70-1CD0-5861',
    updatedAt: 'SEP 25, 2025 7:35 PM',
    displayShotCount: 10,
    shots: mkShots('striker', 10, 'pro'),
  },
  {
    id: 'silver_nov_2022',
    name: 'SILVER PACK NOV 2022',
    type: 'striker',
    difficulty: 'rookie',
    arena: 'champions',
    featured: true,
    author: 'PSYONIX',
    code: '4E12-66BC-90F4-81A3',
    updatedAt: 'SEP 25, 2025 7:35 PM',
    displayShotCount: 10,
    shots: mkShots('striker', 10, 'rookie'),
  },
  // Built-in Training Hub Difficulty Packs (Aerial / Striker / Goalie / Tutorial / Aerial Targets)
  { id: 'tutorial_basic', name: 'BASIC TUTORIAL', type: 'tutorial', difficulty: 'rookie', arena: 'champions', author: 'PSYONIX', shots: mkShots('tutorial', 5, 'rookie') },
  { id: 'tutorial_advanced', name: 'ADVANCED TUTORIAL', type: 'tutorial', difficulty: 'pro', arena: 'dfh', author: 'PSYONIX', shots: mkShots('tutorial', 5, 'pro') },
  { id: 'striker_rookie', name: 'STRIKER · ROOKIE', type: 'striker', difficulty: 'rookie', arena: 'dfh', author: 'PSYONIX', shots: mkShots('striker', 10, 'rookie') },
  { id: 'striker_pro', name: 'STRIKER · PRO', type: 'striker', difficulty: 'pro', arena: 'champions', author: 'PSYONIX', shots: mkShots('striker', 10, 'pro') },
  { id: 'striker_allstar', name: 'STRIKER · ALL-STAR', type: 'striker', difficulty: 'allstar', arena: 'urban', author: 'PSYONIX', shots: mkShots('striker', 10, 'allstar') },
  { id: 'goalie_rookie', name: 'GOALIE · ROOKIE', type: 'goalie', difficulty: 'rookie', arena: 'champions', author: 'PSYONIX', shots: mkShots('goalie', 10, 'rookie') },
  { id: 'goalie_pro', name: 'GOALIE · PRO', type: 'goalie', difficulty: 'pro', arena: 'urban', author: 'PSYONIX', shots: mkShots('goalie', 10, 'pro') },
  { id: 'goalie_allstar', name: 'GOALIE · ALL-STAR', type: 'goalie', difficulty: 'allstar', arena: 'champions', author: 'PSYONIX', shots: mkShots('goalie', 10, 'allstar') },
  { id: 'aerial_rookie', name: 'AERIAL · ROOKIE', type: 'aerial', difficulty: 'rookie', arena: 'dfh', author: 'PSYONIX', shots: mkShots('aerial', 10, 'rookie') },
  { id: 'aerial_pro', name: 'AERIAL · PRO', type: 'aerial', difficulty: 'pro', arena: 'champions', author: 'PSYONIX', shots: mkShots('aerial', 10, 'pro') },
  { id: 'aerial_allstar', name: 'AERIAL · ALL-STAR', type: 'aerial', difficulty: 'allstar', arena: 'urban', author: 'PSYONIX', shots: mkShots('aerial', 10, 'allstar') },
  { id: 'aerial_targets', name: 'AERIAL TARGETS', type: 'aerial', difficulty: 'pro', arena: 'dfh', author: 'PSYONIX', shots: mkShots('aerial', 8, 'pro') },
  {
    id: 'custom_wall_redirect',
    name: 'POWER REDIRECTS PACK',
    type: 'striker',
    difficulty: 'allstar',
    arena: 'wasteland',
    isCustom: true,
    author: 'COMMUNITY',
    code: '8F90-12C4-D55E-7710',
    updatedAt: 'OCT 12, 2025 4:10 PM',
    displayShotCount: 6,
    shots: mkShots('striker', 6, 'allstar'),
  },
];
