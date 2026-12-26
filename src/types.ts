export type Language = 'en' | 'ar';

export type Screen =
  | 'menu'
  | 'play'
  | 'training'
  | 'garage'
  | 'shop'
  | 'pass'
  | 'career'
  | 'options'
  | 'club'
  | 'event'
  | 'playing'
  | 'paused'
  | 'postmatch';

export type CarBodyId = 'octane' | 'dominus' | 'fennec';
export type DecalId = 'stock' | 'stripes' | 'flames' | 'lightning' | 'tech';
export type WheelId = 'dieci' | 'cristiano' | 'tunica' | 'reactor' | 'goldstone';
export type BoostId = 'standard' | 'plasma' | 'goldrush' | 'neon' | 'emerald' | 'crimson';
export type TopperId = 'none' | 'fin' | 'crown' | 'mohawk' | 'cone';
export type GoalExplosionId = 'classic' | 'electro' | 'solar' | 'supernova' | 'gold';
export type AntennaId = 'none' | 'curly_straw' | 'flag_sa' | 'flag_ae' | 'flag_dz' | 'flag_eg' | 'flag_ar';
export type ArenaId = 'champions' | 'core707' | 'dfh' | 'urban' | 'wasteland' | 'winter';
export type TeamColor = 'blue' | 'orange';

export interface CarLoadout {
  body: CarBodyId;
  bluePrimary: string;
  blueAccent: string;
  orangePrimary: string;
  orangeAccent: string;
  decal: DecalId;
  wheels: WheelId;
  boost: BoostId;
  topper: TopperId;
  antenna?: AntennaId;
  goalExplosion: GoalExplosionId;
  previewTeam: TeamColor;
}

export interface CarPreset {
  id: string;
  name: string;
  loadout: CarLoadout;
}

export type BotDifficulty = 'rookie' | 'pro' | 'allstar';
export type MatchPlaylist =
  | 'casual_1v1'
  | 'casual_2v2'
  | 'casual_3v3'
  | 'casual_4v4'
  | 'casual_heatseeker'
  | 'casual_knockout'
  | 'casual_ltm_snowday'
  | 'comp_1v1'
  | 'comp_2v2'
  | 'comp_3v3'
  | 'comp_heatseeker'
  | 'extra_hoops'
  | 'extra_rumble'
  | 'extra_dropshot'
  | 'extra_snowday'
  | 'exhibition'
  | 'local_match'
  | 'season'
  | 'private_match'
  | 'tournament'
  | 'freeplay'
  | 'freeplay_targets'
  | 'training_tutorial'
  | 'training_striker'
  | 'training_goalie'
  | 'training_aerial'
  | 'training_custom'
  | 'rings';

export type GameModeKind = 'match' | 'freeplay' | 'training' | 'rings';
export type TrainingType = 'striker' | 'goalie' | 'aerial' | 'tutorial';
export type MutatorType = 'standard' | 'hoops' | 'rumble' | 'dropshot' | 'snowday';

export interface MatchConfig {
  playlist: MatchPlaylist;
  kind: GameModeKind;
  title: string;
  teamSize: number; // 1, 2, 3, or 4
  difficulty: BotDifficulty;
  noBots?: boolean;
  durationSec: number; // 0 = unlimited
  arena: ArenaId;
  mutator: MutatorType;
  ranked: boolean;
  tournamentRound?: number; // 1 = QF, 2 = SF, 3 = Final
  seasonWeek?: number;
  trainingPack?: TrainingPack;
  ringsLevel?: number; // 1..100
}

export interface SeasonTeam {
  id: string;
  name: string;
  logoId: string;
  wins: number;
  losses: number;
  isPlayer?: boolean;
}

export interface SeasonState {
  active: boolean;
  teamSize: number;
  difficulty: BotDifficulty;
  lengthWeeks: number;
  playoffTeams: number;
  week: number;
  teamName: string;
  teamLogoId: string;
  teams: SeasonTeam[];
}

export interface TradeInCounts {
  coreSpecial: number;
  coreDeluxe: number;
  coreImport: number;
  coreExotic: number;
  coreBM: number;
  tournSpecial: number;
  tournDeluxe: number;
  tournImport: number;
  tournExotic: number;
  tournBM: number;
  bpDeluxe: number;
  bpImport: number;
  bpExotic: number;
  bpBM: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface TrainingShot {
  id: string;
  carPos: Vec3;
  carYaw: number;
  ballPos: Vec3;
  ballVel: Vec3;
  timerSec: number;
  label?: string;
}

export interface TrainingPack {
  id: string;
  name: string;
  type: TrainingType;
  difficulty: BotDifficulty;
  arena: ArenaId;
  shots: TrainingShot[];
  isCustom?: boolean;
  featured?: boolean;
  author?: string;
  code?: string;
  updatedAt?: string;
  displayShotCount?: number;
}

export interface CareerStats {
  playerName: string;
  level: number;
  xp: number;
  credits: number;
  matchesPlayed: number;
  wins: number;
  losses: number;
  goals: number;
  saves: number;
  shots: number;
  tournamentWins: number;
  tournamentTokens: number;
  mmr: number;
  trainingBest: Record<string, number>;
  ownedItems: string[];
  claimedRewards: string[];
  partyBots: number; // 0..2 extra bots shown in party slots
  clubName?: string;
  clubTag?: string;
  clubPrimary?: string;
  clubAccent?: string;
  favoritePackIds?: string[];
  historyPackIds?: string[];
  claimedChallenges?: string[];
  tutorialBasicDone?: boolean;
  goalieRookieDone?: boolean;
  seasonWins?: number;
  competitiveUnlocked?: boolean;
  rivalryProgress?: number;
  region?: string;
  season?: SeasonState;
  activePresetId?: string;
  builtBlueprints?: string[];
  favoriteItems?: string[];
  archivedItems?: string[];
  rocketPassPremium?: boolean;
  creatorCode?: string;
  tradeInCounts?: TradeInCounts;
}

export interface GameOptions {
  fov: number;
  ballCamDefault: boolean;
  volume: number;
  muted: boolean;
  language: Language;
  cameraDistance: number;
  cameraHeight: number;
}

export interface HudState {
  blueScore: number;
  orangeScore: number;
  timeRemaining: number;
  isOvertime: boolean;
  boost: number;
  speedKph: number;
  supersonic: boolean;
  ballCam: boolean;
  countdown: number;
  goFlash: number;
  goalBanner: {
    active: boolean;
    scorer: string;
    team: TeamColor;
    speedKph: number;
    label?: string;
  } | null;
  training: {
    packName: string;
    type: TrainingType;
    shotIndex: number;
    totalShots: number;
    shotTimer: number;
    madeCount: number;
    attemptStatus: 'active' | 'success' | 'fail';
  } | null;
  rings?: {
    level: number;
    passed: number;
    total: number;
    timerSec: number;
  } | null;
  matchTitle: string;
  kind: GameModeKind;
  mutator: MutatorType;
  rumbleReady: boolean;
  rumbleName: string;
  fpsNotice?: string;
  onlineInfo?: {
    mode: 'public' | 'private';
    code: string;
    playerCount: number;
  } | null;
}

export interface MatchSummary {
  blueScore: number;
  orangeScore: number;
  won: boolean;
  goalsScored: number;
  savesMade: number;
  shotsTaken: number;
  xpEarned: number;
  creditsEarned: number;
  mmrDelta: number;
  isTraining: boolean;
  trainingMade?: number;
  trainingTotal?: number;
  isRings?: boolean;
  ringsLevel?: number;
  ringsTimeSec?: number;
  isTournament?: boolean;
  tournamentRound?: number;
  matchTitle: string;
  config: MatchConfig;
}
