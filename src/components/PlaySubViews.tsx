import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lock, Network, RefreshCw, UserPlus, X } from 'lucide-react';
import { ARENAS } from '../data/presets';
import { TEAM_LOGOS, createNewSeason } from '../data/catalog';
import {
  ArenaId,
  BotDifficulty,
  CareerStats,
  MatchConfig,
  MutatorType,
  SeasonState,
} from '../types';
import { TeamLogoBadge } from './TeamLogoBadge';

const GAME_MODES: { id: MutatorType | 'dropshot_rumble'; label: string; mutator: MutatorType; ballType: string; rumble: string }[] = [
  { id: 'standard', label: 'Soccar', mutator: 'standard', ballType: 'DEFAULT', rumble: 'OFF' },
  { id: 'dropshot_rumble', label: 'Dropshot Rumble', mutator: 'dropshot', ballType: 'DROPSHOT', rumble: 'ON' },
  { id: 'hoops', label: 'Hoops', mutator: 'hoops', ballType: 'DEFAULT', rumble: 'OFF' },
  { id: 'rumble', label: 'Rumble', mutator: 'rumble', ballType: 'DEFAULT', rumble: 'ON' },
  { id: 'dropshot', label: 'Dropshot', mutator: 'dropshot', ballType: 'DROPSHOT', rumble: 'OFF' },
  { id: 'snowday', label: 'Snow Day', mutator: 'snowday', ballType: 'PUCK', rumble: 'OFF' },
];

const TEAM_SIZES = [1, 2, 3, 4];
const DIFFS: { id: BotDifficulty | 'nobots'; label: string }[] = [
  { id: 'nobots', label: 'No Bots' },
  { id: 'rookie', label: 'Rookie' },
  { id: 'pro', label: 'Pro' },
  { id: 'allstar', label: 'All-Star' },
];
const DURATIONS = [
  { sec: 120, label: '2 MINUTES' },
  { sec: 180, label: '3 MINUTES' },
  { sec: 300, label: '5 MINUTES' },
  { sec: 0, label: 'UNLIMITED' },
];

function cycleIndex<T>(list: T[], current: number, delta: number): number {
  return (current + delta + list.length) % list.length;
}

interface MatchConfigViewProps {
  title: 'EXHIBITION MATCH' | 'LOCAL MATCH' | 'PRIVATE MATCH';
  isLocal?: boolean;
  isPrivate?: boolean;
  onStartMatch: (config: MatchConfig) => void;
  onPreviewArena?: (arena: ArenaId) => void;
}

export function MatchConfigView({
  title,
  isLocal,
  isPrivate,
  onStartMatch,
  onPreviewArena,
}: MatchConfigViewProps) {
  const [modeIdx, setModeIdx] = useState(isLocal ? 0 : 1);
  const [arenaIdx, setArenaIdx] = useState(isLocal ? 0 : 1); // 0=Champions Field, 1=Core 707
  const [sizeIdx, setSizeIdx] = useState(isLocal ? 1 : 3); // 2v2 / 4v4
  const [diffIdx, setDiffIdx] = useState(isLocal ? 0 : 1); // No Bots / Rookie
  const [durIdx, setDurIdx] = useState(2); // 5 MINUTES
  const [teamModal, setTeamModal] = useState(false);
  const [mutatorModal, setMutatorModal] = useState(false);
  const [teamColorName, setTeamColorName] = useState('BLUE VS ORANGE');

  const mode = GAME_MODES[modeIdx];
  const arena = ARENAS[arenaIdx] || ARENAS[0];
  const teamSize = TEAM_SIZES[sizeIdx];
  const diff = DIFFS[diffIdx];
  const dur = DURATIONS[durIdx];

  const changeArena = (delta: number) => {
    const next = cycleIndex(ARENAS, arenaIdx, delta);
    setArenaIdx(next);
    onPreviewArena?.(ARENAS[next].id);
  };

  return (
    <div className="w-full max-w-[920px] flex flex-col justify-center">
      <h2
        className="font-display italic font-black text-4xl sm:text-5xl tracking-[0.06em] uppercase text-white mb-6"
        style={{ textShadow: '0 4px 20px rgba(0,0,0,0.9), 0 0 28px rgba(56,189,248,0.45)' }}
      >
        {title}
      </h2>

      <div className="flex flex-col md:flex-row md:items-end gap-8">
        {/* Left skewed selector rows matching IMG_1215 & IMG_1222 */}
        <div className="w-full max-w-[360px] flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display italic font-bold text-xs tracking-widest text-white/95 uppercase w-32 text-right pr-2">
              GAME MODE
            </span>
            <div className="flex-1 flex items-center justify-between h-8 px-1 bg-black/80 border border-sky-400/35">
              <button onClick={() => setModeIdx((i) => cycleIndex(GAME_MODES, i, -1))} className="p-1 text-white/80 hover:text-white cursor-pointer">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-display font-bold text-xs text-white truncate">{mode.label}</span>
              <button onClick={() => setModeIdx((i) => cycleIndex(GAME_MODES, i, 1))} className="p-1 text-white/80 hover:text-white cursor-pointer">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-display italic font-bold text-xs tracking-widest text-white/95 uppercase w-32 text-right pr-2">
              ARENA
            </span>
            <div className="flex-1 flex items-center justify-between h-8 px-1 bg-black/80 border border-sky-400/35">
              <button onClick={() => changeArena(-1)} className="p-1 text-white/80 hover:text-white cursor-pointer">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-display font-bold text-xs text-white truncate">{arena.label}</span>
              <button onClick={() => changeArena(1)} className="p-1 text-white/80 hover:text-white cursor-pointer">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-display italic font-bold text-xs tracking-widest text-white/95 uppercase w-32 text-right pr-2">
              TEAM SIZE
            </span>
            <div className="flex-1 flex items-center justify-between h-8 px-1 bg-black/80 border border-sky-400/35">
              <button onClick={() => setSizeIdx((i) => cycleIndex(TEAM_SIZES, i, -1))} className="p-1 text-white/80 hover:text-white cursor-pointer">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-display font-bold text-xs text-white">{`${teamSize}v${teamSize}`}</span>
              <button onClick={() => setSizeIdx((i) => cycleIndex(TEAM_SIZES, i, 1))} className="p-1 text-white/80 hover:text-white cursor-pointer">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-display italic font-bold text-xs tracking-widest text-white/95 uppercase w-32 text-right pr-2">
              BOT DIFFICULTY
            </span>
            <div className="flex-1 flex items-center justify-between h-8 px-1 bg-black/80 border border-sky-400/35">
              <button onClick={() => setDiffIdx((i) => cycleIndex(DIFFS, i, -1))} className="p-1 text-white/80 hover:text-white cursor-pointer">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-display font-bold text-xs text-white">{diff.label}</span>
              <button onClick={() => setDiffIdx((i) => cycleIndex(DIFFS, i, 1))} className="p-1 text-white/80 hover:text-white cursor-pointer">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="pl-[136px] flex flex-col gap-2 mt-3">
            <button
              onClick={() => setTeamModal(true)}
              className="h-8 bg-black/75 hover:bg-slate-900 border border-white/25 text-white font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
              style={{ transform: 'skewX(-12deg)' }}
            >
              <span className="inline-block" style={{ transform: 'skewX(12deg)' }}>TEAM SETTINGS</span>
            </button>

            <button
              onClick={() => setMutatorModal(true)}
              className="h-8 bg-black/75 hover:bg-slate-900 border border-white/25 text-white font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
              style={{ transform: 'skewX(-12deg)' }}
            >
              <span className="inline-block" style={{ transform: 'skewX(12deg)' }}>MUTATOR SETTINGS</span>
            </button>

            <button
              onClick={() =>
                onStartMatch({
                  playlist: isLocal ? 'local_match' : isPrivate ? 'private_match' : 'exhibition',
                  kind: 'match',
                  title: `${mode.label.toUpperCase()} ${teamSize}V${teamSize}`,
                  teamSize,
                  difficulty: diff.id === 'nobots' ? 'rookie' : diff.id,
                  noBots: diff.id === 'nobots',
                  durationSec: dur.sec,
                  arena: arena.id,
                  mutator: mode.mutator,
                  ranked: false,
                })
              }
              className="h-9 bg-gradient-to-r from-sky-100 via-white to-sky-200 border-2 border-white shadow-[0_0_24px_rgba(125,211,252,0.85)] text-[#062447] font-display font-black text-xs tracking-[0.16em] uppercase cursor-pointer flex items-center justify-center gap-2"
              style={{ transform: 'skewX(-12deg)' }}
            >
              <span className="inline-flex items-center gap-1.5" style={{ transform: 'skewX(12deg)' }}>
                <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] inline-flex items-center justify-center font-black">A</span>
                CREATE MATCH
              </span>
            </button>
          </div>
          <p className="text-[11px] text-white/80 drop-shadow mt-1">
            Start a local match with the selected settings.
          </p>
        </div>

        {/* Selected Mutators summary (IMG_1215) */}
        <div className="pb-1">
          <div className="font-display font-light text-2xl tracking-wider text-sky-300/95 mb-1.5 drop-shadow">
            Selected Mutators
          </div>
          <div className="text-[11px] font-display font-bold tracking-widest uppercase space-y-0.5 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            <div><span className="text-sky-400">OVERTIME</span> +5 MAX, FIRST SCORE</div>
            <div><span className="text-sky-400">MAX TIME LIMIT</span> {dur.label}</div>
            <div><span className="text-sky-400">BALL TYPE</span> {mode.ballType}</div>
            <div><span className="text-sky-400">RUMBLE</span> {mode.rumble}</div>
            <div><span className="text-sky-400">TEAMS</span> {teamColorName}</div>
          </div>
        </div>
      </div>

      {/* Team Settings Modal */}
      {teamModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center">
          <div className="w-[340px] border border-sky-300/60 bg-[#0b2345] p-5">
            <div className="flex justify-between items-center mb-3">
              <span className="font-display font-bold text-sm tracking-widest text-white uppercase">TEAM SETTINGS</span>
              <button onClick={() => setTeamModal(false)} className="text-sky-200 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-col gap-2">
              {['BLUE VS ORANGE', 'STRIKERS VS ROVERS', 'APEX VS TITANS'].map((opt) => (
                <button
                  key={opt}
                  onClick={() => { setTeamColorName(opt); setTeamModal(false); }}
                  className={`py-2 px-3 text-xs font-display font-bold uppercase tracking-wider border cursor-pointer ${teamColorName === opt ? 'bg-sky-200 text-[#07203d] border-white' : 'bg-[#071832] text-white border-sky-400/30'}`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mutator Settings Modal */}
      {mutatorModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center">
          <div className="w-[360px] border border-sky-300/60 bg-[#0b2345] p-5 space-y-3">
            <div className="flex justify-between items-center">
              <span className="font-display font-bold text-sm tracking-widest text-white uppercase">MUTATOR SETTINGS</span>
              <button onClick={() => setMutatorModal(false)} className="text-sky-200 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="text-[11px] font-display text-sky-200 uppercase tracking-widest">Match Length</div>
            <div className="grid grid-cols-2 gap-2">
              {DURATIONS.map((d, i) => (
                <button
                  key={d.label}
                  onClick={() => setDurIdx(i)}
                  className={`py-2 text-xs font-display font-bold uppercase border cursor-pointer ${durIdx === i ? 'bg-sky-200 text-[#07203d] border-white' : 'bg-[#071832] text-white border-sky-400/30'}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <div className="text-[11px] font-display text-sky-200 uppercase tracking-widest">Ball / Mode Type</div>
            <div className="grid grid-cols-2 gap-2">
              {GAME_MODES.map((m, i) => (
                <button
                  key={m.id}
                  onClick={() => setModeIdx(i)}
                  className={`py-2 text-xs font-display font-bold uppercase border cursor-pointer ${modeIdx === i ? 'bg-sky-200 text-[#07203d] border-white' : 'bg-[#071832] text-white border-sky-400/30'}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button onClick={() => setMutatorModal(false)} className="w-full py-2 bg-white text-[#07203d] font-display font-black text-xs tracking-widest uppercase cursor-pointer">
              APPLY
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== PRIVATE MATCH 2x2 HUB (IMG_1220, IMG_1223, IMG_1224) ==================== */
interface PrivateHubViewProps {
  onCreatePrivate: () => void;
  onCreateLan: () => void;
  onStartMatch: (config: MatchConfig) => void;
}

export function PrivateHubView({ onCreatePrivate, onCreateLan, onStartMatch }: PrivateHubViewProps) {
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showLanList, setShowLanList] = useState(false);
  const [joinName, setJoinName] = useState('');
  const [joinPass, setJoinPass] = useState('');

  return (
    <div className="w-full flex flex-col items-center justify-center">
      <div className="grid grid-cols-2 gap-4 max-w-[540px] w-full">
        <button
          onClick={onCreatePrivate}
          className="relative h-[160px] border-2 border-white shadow-[0_0_24px_rgba(56,189,248,0.55)] overflow-hidden text-left cursor-pointer group"
          style={{ background: 'linear-gradient(160deg, #0b4a7a 0%, #05203b 100%)' }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative">
              <UserPlus className="w-16 h-16 text-sky-400 group-hover:scale-105 transition-transform" />
              <Lock className="w-7 h-7 text-sky-200 absolute -bottom-1 -right-2 bg-[#062b4f] rounded-sm p-1" />
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 p-2.5 font-display italic font-bold text-xs tracking-widest uppercase text-white">
            CREATE PRIVATE MATCH
          </div>
        </button>

        <button
          onClick={onCreateLan}
          className="relative h-[160px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
          style={{ background: 'linear-gradient(160deg, #093d66 0%, #041930 100%)' }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <Network className="w-16 h-16 text-sky-400 group-hover:scale-105 transition-transform" />
          </div>
          <div className="absolute inset-x-0 bottom-0 p-2.5 font-display italic font-bold text-xs tracking-widest uppercase text-white">
            CREATE LAN MATCH
          </div>
        </button>

        <button
          onClick={() => setShowJoinModal(true)}
          className="relative h-[160px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
          style={{ background: 'linear-gradient(160deg, #093d66 0%, #041930 100%)' }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative">
              <UserPlus className="w-16 h-16 text-sky-400 group-hover:scale-105 transition-transform" />
              <RefreshCw className="w-6 h-6 text-sky-200 absolute -bottom-1 -right-1 bg-[#062b4f] rounded-full p-1" />
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 p-2.5 font-display italic font-bold text-xs tracking-widest uppercase text-white">
            JOIN PRIVATE MATCH
          </div>
        </button>

        <button
          onClick={() => setShowLanList(true)}
          className="relative h-[160px] border border-sky-400/50 hover:border-white overflow-hidden text-left cursor-pointer group"
          style={{ background: 'linear-gradient(160deg, #093d66 0%, #041930 100%)' }}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative">
              <Network className="w-16 h-16 text-sky-400 group-hover:scale-105 transition-transform" />
              <RefreshCw className="w-6 h-6 text-sky-200 absolute -bottom-1 -right-1 bg-[#062b4f] rounded-full p-1" />
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-0 p-2.5 font-display italic font-bold text-xs tracking-widest uppercase text-white">
            JOIN LAN MATCH
          </div>
        </button>
      </div>

      {/* JOIN PRIVATE MATCH Modal (IMG_1223) */}
      {showJoinModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center">
          <div
            className="w-[360px] border-2 border-sky-300/70 p-5 shadow-2xl"
            style={{ background: 'linear-gradient(180deg, #1b4d82 0%, #0b2447 100%)' }}
          >
            <div className="font-display font-light text-2xl tracking-wider uppercase text-sky-100 text-center mb-4">
              JOIN PRIVATE MATCH
            </div>
            <label className="block mb-3">
              <span className="text-[11px] font-display tracking-wider text-sky-200">Name</span>
              <input
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                placeholder=""
                className="mt-1 w-full h-8 px-2 bg-[#04101f] border border-sky-300/70 text-white text-xs outline-none focus:border-white"
              />
            </label>
            <label className="block mb-5">
              <span className="text-[11px] font-display tracking-wider text-sky-200">Password</span>
              <input
                type="password"
                value={joinPass}
                onChange={(e) => setJoinPass(e.target.value)}
                className="mt-1 w-full h-8 px-2 bg-[#04101f] border border-sky-300/50 text-white text-xs outline-none focus:border-white"
              />
            </label>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => {
                  const room = joinName.trim() || 'PRIVATE ROOM';
                  setShowJoinModal(false);
                  onStartMatch({
                    playlist: 'private_match',
                    kind: 'match',
                    title: room.toUpperCase(),
                    teamSize: 2,
                    difficulty: 'pro',
                    durationSec: 300,
                    arena: 'champions',
                    mutator: 'standard',
                    ranked: false,
                  });
                }}
                className="w-28 h-8 bg-[#3b5d82] hover:bg-[#527ba8] border border-sky-200/40 text-white font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
              >
                JOIN
              </button>
              <button
                onClick={() => setShowJoinModal(false)}
                className="w-28 h-8 bg-gradient-to-b from-sky-200 to-sky-400 border border-white text-[#07203d] font-display font-bold text-xs tracking-widest uppercase cursor-pointer"
              >
                CANCEL
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOCAL MATCHES LAN Browser Modal (IMG_1224) */}
      {showLanList && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div
            className="w-full max-w-[780px] h-[440px] border border-sky-300/55 flex flex-col justify-between p-5 shadow-2xl"
            style={{ background: 'linear-gradient(180deg, rgba(25,58,108,0.92) 0%, rgba(12,30,62,0.96) 100%)' }}
          >
            <div>
              <div className="font-display font-light text-3xl tracking-wider uppercase text-sky-100 mb-3">
                LOCAL MATCHES
              </div>
              <div className="grid grid-cols-3 bg-[#091c3a]/70 px-3 py-1.5 text-[11px] font-display font-bold tracking-widest uppercase text-sky-200">
                <span>GAME</span>
                <span className="text-center">MAP</span>
                <span className="text-right">PLAYERS</span>
              </div>
              <div className="p-4 text-sm font-display text-white/90">
                No Local Matches available.
              </div>
            </div>
            <div className="flex items-center gap-4 pt-2 border-t border-white/15">
              <button
                onClick={() => setShowLanList(false)}
                className="flex items-center gap-1.5 text-xs font-display font-bold tracking-widest text-white hover:text-sky-200 cursor-pointer"
              >
                <span className="w-4 h-4 rounded-full bg-rose-600 text-[9px] inline-flex items-center justify-center font-black">B</span>
                BACK
              </button>
              <button
                onClick={() => {}}
                className="flex items-center gap-1.5 text-xs font-display font-bold tracking-widest text-sky-200 hover:text-white cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                REFRESH LIST
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== SEASON MODE (IMG_1216, IMG_1217, IMG_1218, IMG_1219) ==================== */
interface SeasonViewProps {
  stats: CareerStats;
  onSaveSeason: (season: SeasonState) => void;
  onStartMatch: (config: MatchConfig) => void;
}

export function SeasonView({ stats, onSaveSeason, onStartMatch }: SeasonViewProps) {
  const existing = stats.season?.active ? stats.season : null;
  const [step, setStep] = useState<'hub' | 'setup' | 'logo'>(existing ? 'hub' : 'setup');
  const [teamSize, setTeamSize] = useState(existing?.teamSize || 3);
  const [difficulty, setDifficulty] = useState<BotDifficulty>(existing?.difficulty || 'rookie');
  const [lengthWeeks, setLengthWeeks] = useState(existing?.lengthWeeks || 27);
  const [playoffTeams, setPlayoffTeams] = useState(existing?.playoffTeams || 4);
  const [logoId, setLogoId] = useState(existing?.teamLogoId || 'shark');
  const [showStandingsModal, setShowStandingsModal] = useState(false);

  const season = existing || createNewSeason(teamSize, difficulty, lengthWeeks, playoffTeams, logoId);
  const playerTeam = season.teams[0];
  const oppTeam = season.teams[((season.week - 1) % (season.teams.length - 1)) + 1];
  const sortedStandings = [...season.teams].sort((a, b) => b.wins - a.wins || a.losses - b.losses);

  if (step === 'setup') {
    const sizes = [1, 2, 3, 4];
    const diffs: BotDifficulty[] = ['rookie', 'pro', 'allstar'];
    const weeks = [9, 18, 27];
    const playoffs = [4, 6, 8];
    const diffLabel = difficulty === 'rookie' ? 'BEGINNER' : difficulty === 'pro' ? 'PRO' : 'ALL-STAR';

    return (
      <div className="w-full max-w-[900px] flex items-center justify-start">
        <div className="w-full max-w-[360px] flex flex-col gap-2">
          <h2 className="font-display italic font-black text-4xl tracking-[0.06em] uppercase text-white mb-4 drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)]">
            NEW SEASON
          </h2>

          {[
            { label: 'TEAM SIZE', value: `${teamSize}v${teamSize}`, prev: () => setTeamSize(sizes[cycleIndex(sizes, sizes.indexOf(teamSize), -1)]), next: () => setTeamSize(sizes[cycleIndex(sizes, sizes.indexOf(teamSize), 1)]) },
            { label: 'DIFFICULTY', value: diffLabel, prev: () => setDifficulty(diffs[cycleIndex(diffs, diffs.indexOf(difficulty), -1)]), next: () => setDifficulty(diffs[cycleIndex(diffs, diffs.indexOf(difficulty), 1)]) },
            { label: 'SEASON LENGTH', value: `${lengthWeeks} WEEKS`, prev: () => setLengthWeeks(weeks[cycleIndex(weeks, weeks.indexOf(lengthWeeks), -1)]), next: () => setLengthWeeks(weeks[cycleIndex(weeks, weeks.indexOf(lengthWeeks), 1)]) },
            { label: 'PLAYOFFS TEAMS', value: `${playoffTeams} TEAMS`, prev: () => setPlayoffTeams(playoffs[cycleIndex(playoffs, playoffs.indexOf(playoffTeams), -1)]), next: () => setPlayoffTeams(playoffs[cycleIndex(playoffs, playoffs.indexOf(playoffTeams), 1)]) },
          ].map((row) => (
            <div key={row.label} className="flex items-center gap-2">
              <span className="font-display italic font-bold text-[11px] tracking-widest text-white uppercase w-32 text-right pr-2">
                {row.label}
              </span>
              <div className="flex-1 flex items-center justify-between h-8 px-1 bg-black/80 border border-sky-400/35">
                <button onClick={row.prev} className="p-1 text-white/80 hover:text-white cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
                <span className="font-display font-bold text-xs text-white">{row.value}</span>
                <button onClick={row.next} className="p-1 text-white/80 hover:text-white cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          ))}

          <button
            onClick={() => setStep('logo')}
            className="mt-4 ml-[136px] h-9 bg-gradient-to-r from-sky-200 to-sky-100 text-[#07203d] font-display font-black text-xs tracking-[0.18em] uppercase border border-white cursor-pointer"
            style={{ transform: 'skewX(-12deg)' }}
          >
            <span className="inline-block" style={{ transform: 'skewX(12deg)' }}>CONTINUE</span>
          </button>
        </div>
      </div>
    );
  }

  if (step === 'logo') {
    return (
      <div className="w-full max-w-[900px] flex items-center justify-start">
        <div className="w-full max-w-[330px]">
          <h2 className="font-display italic font-light text-4xl tracking-wider uppercase text-white mb-4 drop-shadow">
            TEAM LOGO
          </h2>
          <div className="grid grid-cols-3 gap-2 max-h-[320px] overflow-y-auto pr-2">
            {TEAM_LOGOS.map((lg) => {
              const selected = logoId === lg.id;
              return (
                <button
                  key={lg.id}
                  onClick={() => setLogoId(lg.id)}
                  className={`relative h-[74px] flex items-center justify-center border-2 cursor-pointer transition ${
                    selected
                      ? 'border-sky-200 shadow-[0_0_16px_rgba(125,211,252,0.7)] bg-[#0f3d6e]/90'
                      : 'border-white/20 bg-black/75 hover:border-sky-300/60'
                  }`}
                >
                  <TeamLogoBadge logoId={lg.id} size={46} />
                  {selected && (
                    <span className="absolute inset-0 flex items-center justify-center bg-sky-500/20">
                      <Check className="w-6 h-6 text-white drop-shadow" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            onClick={() => {
              const chosen = TEAM_LOGOS.find((l) => l.id === logoId) || TEAM_LOGOS[0];
              const created = createNewSeason(teamSize, difficulty, lengthWeeks, playoffTeams, logoId, chosen.name);
              onSaveSeason(created);
              setStep('hub');
            }}
            className="mt-4 w-full h-9 bg-gradient-to-r from-sky-100 via-white to-sky-200 border border-white text-[#07203d] font-display font-black text-xs tracking-[0.18em] uppercase cursor-pointer"
          >
            CONFIRM TEAM & START
          </button>
        </div>
      </div>
    );
  }

  // Season Hub / Matchup / Standings (IMG_1219)
  return (
    <div className="w-full max-w-[1040px] mx-auto px-2">
      {/* Big VS Banner */}
      <div className="flex items-center justify-center gap-6 sm:gap-12 mb-2">
        <div className="flex flex-col items-center">
          <TeamLogoBadge logoId={playerTeam.logoId} size={86} />
          <div className="font-display italic font-black text-2xl text-white tracking-wider mt-1 drop-shadow">
            {playerTeam.name}
          </div>
          <div className="font-mono-num text-xs text-sky-200">
            {playerTeam.wins} - {playerTeam.losses}
          </div>
        </div>

        <div className="text-center">
          <div className="font-display italic font-black text-5xl text-sky-200 drop-shadow-[0_0_18px_rgba(56,189,248,0.65)]">
            VS
          </div>
          <div className="font-mono-num font-black text-2xl text-white leading-none mt-1">
            {season.week}
          </div>
          <div className="font-display text-[10px] tracking-[0.25em] text-sky-300 uppercase">
            WEEK
          </div>
        </div>

        <div className="flex flex-col items-center">
          <TeamLogoBadge logoId={oppTeam.logoId} size={86} />
          <div className="font-display italic font-black text-2xl text-white tracking-wider mt-1 drop-shadow">
            {oppTeam.name}
          </div>
          <div className="font-mono-num text-xs text-sky-200">
            {oppTeam.wins} - {oppTeam.losses}
          </div>
        </div>
      </div>

      {/* Week progress dots */}
      <div className="flex items-center justify-center gap-1.5 mb-5">
        {Array.from({ length: Math.min(20, season.lengthWeeks) }).map((_, i) => (
          <span
            key={i}
            className={`w-2 h-2 rounded-full ${
              i + 1 === season.week
                ? 'bg-white scale-125 shadow-[0_0_8px_#fff]'
                : i + 1 < season.week
                ? 'bg-sky-400'
                : 'bg-white/25'
            }`}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr_210px] gap-5 items-start">
        {/* Left Actions */}
        <div className="flex flex-col gap-2">
          <button
            onClick={() =>
              onStartMatch({
                playlist: 'season',
                kind: 'match',
                title: `SEASON WK ${season.week}: ${playerTeam.name} VS ${oppTeam.name}`,
                teamSize: season.teamSize,
                difficulty: season.difficulty,
                durationSec: 240,
                arena: 'champions',
                mutator: 'standard',
                ranked: false,
                seasonWeek: season.week,
              })
            }
            className="h-9 bg-gradient-to-r from-sky-100 via-white to-sky-200 border border-white text-[#07203d] font-display font-black text-[11px] tracking-widest uppercase cursor-pointer flex items-center justify-center gap-1.5"
            style={{ transform: 'skewX(-10deg)' }}
          >
            <span className="inline-flex items-center gap-1" style={{ transform: 'skewX(10deg)' }}>
              <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 text-white text-[8px] inline-flex items-center justify-center">A</span>
              PLAY NEXT MATCH
            </span>
          </button>
          <button
            onClick={() => setStep('setup')}
            className="h-8 bg-black/75 border border-white/25 text-white font-display font-bold text-[11px] tracking-widest uppercase hover:bg-slate-900 cursor-pointer"
            style={{ transform: 'skewX(-10deg)' }}
          >
            <span className="inline-block" style={{ transform: 'skewX(10deg)' }}>MODIFY SEASON</span>
          </button>
          <button
            onClick={() => setShowStandingsModal(true)}
            className="h-8 bg-black/75 border border-white/25 text-white font-display font-bold text-[11px] tracking-widest uppercase hover:bg-slate-900 cursor-pointer"
            style={{ transform: 'skewX(-10deg)' }}
          >
            <span className="inline-block" style={{ transform: 'skewX(10deg)' }}>STANDINGS</span>
          </button>
          <button
            onClick={() => setStep('setup')}
            className="h-8 bg-black/75 border border-white/25 text-white font-display font-bold text-[11px] tracking-widest uppercase hover:bg-slate-900 cursor-pointer"
            style={{ transform: 'skewX(-10deg)' }}
          >
            <span className="inline-block" style={{ transform: 'skewX(10deg)' }}>START NEW SEASON</span>
          </button>
        </div>

        {/* Center Other Matchups */}
        <div className="flex flex-col gap-2.5 bg-black/35 border border-white/10 p-3">
          {[
            [season.teams[2], season.teams[3]],
            [season.teams[4], season.teams[5]],
            [season.teams[6], season.teams[7]],
            [season.teams[8], season.teams[9]],
          ].map(([a, b]) => (
            <div key={a.id} className="grid grid-cols-[1fr_auto_40px_auto_1fr] items-center gap-2 text-xs">
              <div className="text-right font-display italic font-bold text-white leading-tight">
                {a.name}
                <div className="text-[10px] font-mono-num text-sky-200/80">{a.wins} - {a.losses}</div>
              </div>
              <TeamLogoBadge logoId={a.logoId} size={34} />
              <div className="text-center font-display italic font-black text-sky-300">VS</div>
              <TeamLogoBadge logoId={b.logoId} size={34} />
              <div className="text-left font-display italic font-bold text-white leading-tight">
                {b.name}
                <div className="text-[10px] font-mono-num text-sky-200/80">{b.wins} - {b.losses}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Right Standings Box */}
        <div className="border border-sky-300/45 bg-[#061830]/90 p-3">
          <div className="font-display italic font-light text-2xl tracking-widest text-sky-200 uppercase mb-2">
            STANDINGS
          </div>
          <div className="space-y-1 text-[11px] font-display">
            {sortedStandings.map((team, idx) => (
              <div
                key={team.id}
                className={`flex items-center justify-between px-1.5 py-0.5 ${
                  team.isPlayer ? 'bg-sky-500/35 text-white font-bold' : idx < season.playoffTeams ? 'text-sky-100' : 'text-slate-400'
                }`}
              >
                <span className="truncate">
                  <span className="inline-block w-4 font-mono-num text-sky-300">{idx + 1}</span>
                  {team.name}
                </span>
                <span className="font-mono-num">{team.wins}-{team.losses}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showStandingsModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-[420px] border border-sky-300/55 bg-[#081d3a] p-5">
            <div className="flex justify-between items-center mb-3">
              <span className="font-display font-bold tracking-widest text-white uppercase">FULL STANDINGS</span>
              <button onClick={() => setShowStandingsModal(false)} className="text-sky-200 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-1 text-xs font-display">
              {sortedStandings.map((team, i) => (
                <div key={team.id} className="flex items-center justify-between px-2 py-1.5 bg-[#0b264b]/80 border border-white/10">
                  <div className="flex items-center gap-2 text-white">
                    <span className="font-mono-num text-sky-300 w-4">{i + 1}</span>
                    <TeamLogoBadge logoId={team.logoId} size={22} />
                    <span>{team.name}</span>
                  </div>
                  <span className="font-mono-num text-sky-200">{team.wins} W - {team.losses} L</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
