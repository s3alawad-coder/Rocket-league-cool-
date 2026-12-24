import { AntennaId, BotDifficulty, CarLoadout, SeasonState, SeasonTeam } from '../types';

export interface TeamLogoDef {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  bg: string;
}

// 15 clean geometric, sports, vehicle & animal emblems (no skulls, pirate flags, idols, or magic icons)
export const TEAM_LOGOS: TeamLogoDef[] = [
  { id: 'shark', name: 'SHARKS', primary: '#38bdf8', secondary: '#e0f2fe', bg: '#0c2340' },
  { id: 'falcon', name: 'SKYHAWKS', primary: '#ef4444', secondary: '#fbbf24', bg: '#1e1010' },
  { id: 'cyclone', name: 'CYCLONES', primary: '#a855f7', secondary: '#ffffff', bg: '#1a0f2e' },
  { id: 'shield', name: 'GUARDIANS', primary: '#3b82f6', secondary: '#f97316', bg: '#0f172a' },
  { id: 'crown', name: 'MONARCHS', primary: '#facc15', secondary: '#fef9c3', bg: '#1c1917' },
  { id: 'ship', name: 'SEEKERS', primary: '#f59e0b', secondary: '#dc2626', bg: '#1e1b2e' },
  { id: 'express', name: 'EXPRESS', primary: '#f97316', secondary: '#e2e8f0', bg: '#18181b' },
  { id: 'comet', name: 'ROVERS', primary: '#38bdf8', secondary: '#f43f5e', bg: '#0f172a' },
  { id: 'ranger', name: 'REBELS', primary: '#f59e0b', secondary: '#ffffff', bg: '#1c1917' },
  { id: 'bolt', name: 'CHARGERS', primary: '#fb923c', secondary: '#fde047', bg: '#171717' },
  { id: 'pillar', name: 'TITANS', primary: '#eab308', secondary: '#fef08a', bg: '#171923' },
  { id: 'mammoth', name: 'MAMMOTHS', primary: '#22d3ee', secondary: '#ffffff', bg: '#0b2239' },
  { id: 'wolf', name: 'WOLVES', primary: '#60a5fa', secondary: '#f8fafc', bg: '#0a1628' },
  { id: 'bear', name: 'GRIZZLIES', primary: '#60a5fa', secondary: '#92400e', bg: '#0f1d33' },
  { id: 'rocket', name: 'JETS', primary: '#22c55e', secondary: '#f97316', bg: '#0a1f16' },
];

export const DEFAULT_SEASON_TEAMS: Omit<SeasonTeam, 'wins' | 'losses'>[] = [
  { id: 't_player', name: 'STRIKERS', logoId: 'shield', isPlayer: true },
  { id: 't_rovers', name: 'ROVERS', logoId: 'comet' },
  { id: 't_monarchs', name: 'MONARCHS', logoId: 'crown' },
  { id: 't_express', name: 'EXPRESS', logoId: 'express' },
  { id: 't_seekers', name: 'SEEKERS', logoId: 'ship' },
  { id: 't_mammoths', name: 'MAMMOTHS', logoId: 'mammoth' },
  { id: 't_cyclones', name: 'CYCLONES', logoId: 'cyclone' },
  { id: 't_rebels', name: 'REBELS', logoId: 'ranger' },
  { id: 't_skyhawks', name: 'SKYHAWKS', logoId: 'falcon' },
  { id: 't_guardians', name: 'GUARDIANS', logoId: 'bolt' },
];

export function createNewSeason(
  teamSize = 3,
  difficulty: BotDifficulty = 'rookie',
  lengthWeeks = 27,
  playoffTeams = 4,
  teamLogoId = 'shield',
  teamName?: string
): SeasonState {
  const logo = TEAM_LOGOS.find((l) => l.id === teamLogoId) || TEAM_LOGOS[3];
  const teams: SeasonTeam[] = DEFAULT_SEASON_TEAMS.map((t, i) => ({
    ...t,
    name: i === 0 ? teamName || logo.name : t.name,
    logoId: i === 0 ? teamLogoId : t.logoId,
    wins: 0,
    losses: 0,
  }));
  return {
    active: true,
    teamSize,
    difficulty,
    lengthWeeks,
    playoffTeams,
    week: 1,
    teamName: teamName || logo.name,
    teamLogoId,
    teams,
  };
}

export interface BlueprintDef {
  id: string;
  name: string;
  rarity: 'Deluxe' | 'Import' | 'Exotic' | 'Black Market';
  rarityColor: string;
  paint?: string;
  cert?: string;
  series: string;
  buildCost: number;
  collection: string[];
  apply: Partial<CarLoadout>;
}

export const BLUEPRINTS: BlueprintDef[] = [
  {
    id: 'bp_dingo',
    name: 'Dingo Blueprint',
    rarity: 'Import',
    rarityColor: '#f87171',
    paint: 'PURPLE',
    series: 'AURIGA SERIES',
    buildCost: 700,
    collection: [
      'HNY',
      'Dingo: Silencer',
      'Dingo: Figurotor',
      'Dingo: Rascal Stripes',
      'Dingo: Huntress',
      'Glitch',
      'Anthesis',
      'Peregrine TT: Ombre',
      'Dey KC: Schematized',
      'Meteoroid',
      'Nucleon Clutch',
      'Glitch: Glitched',
      'Dominus: Distortion',
      'Octane: Framework',
      'Humid Haze',
      'Astro-CSX: Inverted',
      'Encryption',
      'Carbonator',
    ],
    apply: { body: 'fennec', bluePrimary: '#7c3aed', orangePrimary: '#7c3aed' },
  },
  {
    id: 'bp_fslb',
    name: 'FSL-B: Flare Blueprint',
    rarity: 'Import',
    rarityColor: '#38bdf8',
    cert: 'ACROBAT',
    series: 'REVIVAL SERIES',
    buildCost: 400,
    collection: ['FSL-B: Flare', 'Zigzag', 'Lightspeed', 'Mondo', 'Spiralis R2', 'Atomizer'],
    apply: { wheels: 'reactor' },
  },
  {
    id: 'bp_mamba',
    name: 'Mamba: Ombre Blueprint',
    rarity: 'Deluxe',
    rarityColor: '#60a5fa',
    series: 'FORNAX SERIES',
    buildCost: 200,
    collection: ['Mamba: Ombre', 'Mamba: Sharpshooter', 'Mamba', 'Troika: Roasted', 'Shade Raid'],
    apply: { decal: 'tech' },
  },
  {
    id: 'bp_octane_fw',
    name: 'Octane: Framework Blueprint',
    rarity: 'Import',
    rarityColor: '#38bdf8',
    series: 'AURIGA SERIES',
    buildCost: 300,
    collection: ['Octane: Framework', 'Dingo', 'Glitch', 'Astro-CSX', 'Carbonator'],
    apply: { body: 'octane', decal: 'lightning' },
  },
  {
    id: 'bp_twinwind',
    name: 'Twinwind Schematized Blueprint',
    rarity: 'Exotic',
    rarityColor: '#facc15',
    series: 'DORADO SERIES',
    buildCost: 500,
    collection: ['Twinwind: Schematized', 'Ethereal', 'Warp Wave', 'Stride Tide', 'Phoenix Cannon'],
    apply: { wheels: 'goldstone', boost: 'plasma' },
  },
];

export const ANTENNAS: { id: AntennaId; label: string; labelAr: string; color: string; sub?: string }[] = [
  { id: 'none', label: 'None', labelAr: 'بدون', color: '#334155' },
  { id: 'curly_straw', label: 'Curly Straw', labelAr: 'مصاصة حلزونية', color: '#c084fc', sub: 'LUXURY ANTENNA' },
  { id: 'flag_sa', label: 'Saudi Arabia', labelAr: 'السعودية', color: '#006c35', sub: 'COUNTRY FLAG' },
  { id: 'flag_ae', label: 'UAE', labelAr: 'الإمارات', color: '#00732f', sub: 'COUNTRY FLAG' },
  { id: 'flag_dz', label: 'Algeria', labelAr: 'الجزائر', color: '#006233', sub: 'COUNTRY FLAG' },
  { id: 'flag_eg', label: 'Egypt', labelAr: 'مصر', color: '#ce1126', sub: 'COUNTRY FLAG' },
  { id: 'flag_ar', label: 'Argentina', labelAr: 'الأرجنتين', color: '#74acdf', sub: 'COUNTRY FLAG' },
];

export interface InventoryItemDef {
  id: string;
  name: string;
  category: 'body' | 'decal' | 'wheels' | 'boost' | 'topper' | 'antenna' | 'explosion';
  subType: string;
  rarity: 'Base' | 'Special' | 'Deluxe' | 'Import' | 'Exotic' | 'Black Market';
  color: string;
  code?: string;
  flagColors?: string[];
  apply?: Partial<CarLoadout>;
}

// Clean inventory: Sports items + country flags (NO music artists, NO "Angel Wings", NO holiday/Halloween items)
export const INVENTORY_ITEMS: InventoryItemDef[] = [
  { id: 'body_octane', name: 'Octane', category: 'body', subType: 'Base Body', rarity: 'Base', color: '#ff7b00', apply: { body: 'octane' } },
  { id: 'body_dominus', name: 'Breakout / Dominus', category: 'body', subType: 'Base Body', rarity: 'Base', color: '#38bdf8', apply: { body: 'dominus' } },
  { id: 'body_fennec', name: 'Merc / Fennec', category: 'body', subType: 'Base Body', rarity: 'Base', color: '#22c55e', apply: { body: 'fennec' } },
  { id: 'decal_stripes', name: 'Twin Stripes', category: 'decal', subType: 'Base Decal', rarity: 'Base', color: '#ffffff', apply: { decal: 'stripes' } },
  { id: 'decal_flames', name: 'Apex Flames', category: 'decal', subType: 'Import Decal', rarity: 'Import', color: '#f97316', apply: { decal: 'flames' } },
  { id: 'decal_lightning', name: 'Volt Strike', category: 'decal', subType: 'Special Decal', rarity: 'Special', color: '#38bdf8', apply: { decal: 'lightning' } },
  { id: 'decal_tech', name: 'Hex Tech', category: 'decal', subType: 'Exotic Decal', rarity: 'Exotic', color: '#a855f7', apply: { decal: 'tech' } },
  { id: 'wheel_dieci', name: 'Dieci Black', category: 'wheels', subType: 'Base Wheels', rarity: 'Base', color: '#1e293b', apply: { wheels: 'dieci' } },
  { id: 'wheel_cristiano', name: 'Cristiano', category: 'wheels', subType: 'Deluxe Wheels', rarity: 'Deluxe', color: '#334155', apply: { wheels: 'cristiano' } },
  { id: 'wheel_tunica', name: 'Tunica Silver', category: 'wheels', subType: 'Special Wheels', rarity: 'Special', color: '#cbd5e1', apply: { wheels: 'tunica' } },
  { id: 'wheel_reactor', name: 'Reactor Cyan', category: 'wheels', subType: 'Exotic Wheels', rarity: 'Exotic', color: '#00d8ff', apply: { wheels: 'reactor' } },
  { id: 'wheel_goldstone', name: 'Alpha Goldstone', category: 'wheels', subType: 'Black Market Wheels', rarity: 'Black Market', color: '#facc15', apply: { wheels: 'goldstone' } },
  { id: 'boost_std', name: 'Standard Orange', category: 'boost', subType: 'Base Boost', rarity: 'Base', color: '#ff6a00', apply: { boost: 'standard' } },
  { id: 'boost_plasma', name: 'Blue Plasma', category: 'boost', subType: 'Import Boost', rarity: 'Import', color: '#0095ff', apply: { boost: 'plasma' } },
  { id: 'boost_gold', name: 'Gold Rush', category: 'boost', subType: 'Black Market Boost', rarity: 'Black Market', color: '#facc15', apply: { boost: 'goldrush' } },
  { id: 'boost_emerald', name: 'Emerald Ion', category: 'boost', subType: 'Special Boost', rarity: 'Special', color: '#00e676', apply: { boost: 'emerald' } },
  { id: 'top_fin', name: 'Aero Roof Fin', category: 'topper', subType: 'Base Topper', rarity: 'Base', color: '#38bdf8', apply: { topper: 'fin' } },
  { id: 'top_crown', name: 'Royal Crown', category: 'topper', subType: 'Deluxe Topper', rarity: 'Deluxe', color: '#facc15', apply: { topper: 'crown' } },
  { id: 'top_cone', name: 'Training Cone', category: 'topper', subType: 'Base Topper', rarity: 'Base', color: '#f97316', apply: { topper: 'cone' } },
  { id: 'ant_straw', name: 'Curly Straw', category: 'antenna', subType: 'Luxury Antenna', rarity: 'Import', color: '#c084fc', apply: { antenna: 'curly_straw' } },
  { id: 'exp_classic', name: 'Classic Shock', category: 'explosion', subType: 'Base Explosion', rarity: 'Base', color: '#38bdf8', apply: { goalExplosion: 'classic' } },
  { id: 'exp_solar', name: 'Solar Flare', category: 'explosion', subType: 'Black Market Explosion', rarity: 'Black Market', color: '#f59e0b', apply: { goalExplosion: 'solar' } },
  { id: 'exp_supernova', name: 'Supernova', category: 'explosion', subType: 'Black Market Explosion', rarity: 'Black Market', color: '#c084fc', apply: { goalExplosion: 'supernova' } },
  // Country Flags (clean flags matching ALL ITEMS grid)
  { id: 'flag_sa', name: 'Saudi Arabia', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#006c35', flagColors: ['#006c35', '#006c35', '#006c35'], code: 'KSA', apply: { antenna: 'flag_sa' } },
  { id: 'flag_ae', name: 'UAE', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#00732f', flagColors: ['#00732f', '#ffffff', '#000000'], code: 'UAE', apply: { antenna: 'flag_ae' } },
  { id: 'flag_dz', name: 'Algeria', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#006233', flagColors: ['#006233', '#ffffff', '#d21034'], code: 'DZA', apply: { antenna: 'flag_dz' } },
  { id: 'flag_eg', name: 'Egypt', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#ce1126', flagColors: ['#ce1126', '#ffffff', '#000000'], code: 'EGY', apply: { antenna: 'flag_eg' } },
  { id: 'flag_qa', name: 'Qatar', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#8d1b3d', flagColors: ['#8d1b3d', '#ffffff', '#8d1b3d'], code: 'QAT', apply: { antenna: 'flag_sa' } },
  { id: 'flag_kw', name: 'Kuwait', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#007a3d', flagColors: ['#007a3d', '#ffffff', '#ce1126'], code: 'KWT', apply: { antenna: 'flag_ae' } },
  { id: 'flag_ma', name: 'Morocco', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#c1272d', flagColors: ['#c1272d', '#006233', '#c1272d'], code: 'MAR', apply: { antenna: 'flag_dz' } },
  { id: 'flag_jo', name: 'Jordan', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#000000', flagColors: ['#000000', '#ffffff', '#007a3d'], code: 'JOR', apply: { antenna: 'flag_eg' } },
  { id: 'flag_ar', name: 'Argentina', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#74acdf', flagColors: ['#74acdf', '#ffffff', '#74acdf'], code: 'ARG', apply: { antenna: 'flag_ar' } },
  { id: 'flag_al', name: 'Albania', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#e41e20', flagColors: ['#e41e20', '#111111', '#e41e20'], code: 'ALB', apply: { antenna: 'flag_eg' } },
  { id: 'flag_ad', name: 'Andorra', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#0018a8', flagColors: ['#0018a8', '#fedf00', '#d52b1e'], code: 'AND', apply: { antenna: 'flag_ar' } },
  { id: 'flag_br', name: 'Brazil', category: 'antenna', subType: 'Base Antenna', rarity: 'Base', color: '#009c3b', flagColors: ['#009c3b', '#ffdf00', '#002776'], code: 'BRA', apply: { antenna: 'flag_sa' } },
];
