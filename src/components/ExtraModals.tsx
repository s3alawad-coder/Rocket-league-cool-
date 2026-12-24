import { useState } from 'react';
import { CheckCircle2, Shield, Trophy, Users, X } from 'lucide-react';
import { CareerStats, MatchConfig } from '../types';
import { BottomBar } from './BottomBar';

export function ClubPanel({
  stats,
  onBack,
  onSaveClub,
  onTogglePartyBot,
  onOpenFriends,
}: {
  stats: CareerStats;
  onBack: () => void;
  onSaveClub: (name: string, tag: string, primary: string, accent: string) => void;
  onTogglePartyBot: () => void;
  onOpenFriends: () => void;
}) {
  const [name, setName] = useState(stats.clubName || '');
  const [tag, setTag] = useState(stats.clubTag || '');
  const [primary, setPrimary] = useState(stats.clubPrimary || '#ff7b00');
  const [accent, setAccent] = useState(stats.clubAccent || '#1291f2');
  const [saved, setSaved] = useState(false);

  const colors = ['#ff7b00', '#1291f2', '#e11d48', '#10b981', '#a855f7', '#facc15', '#ffffff', '#0f172a'];

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between select-none"
      style={{
        background:
          'linear-gradient(180deg, rgba(8,14,28,0.86) 0%, rgba(12,26,52,0.72) 55%, rgba(5,12,24,0.95) 100%)',
      }}
    >
      <div className="fixed left-4 top-2 font-display font-black text-[76px] sm:text-[106px] leading-none text-white/[0.06] pointer-events-none uppercase">
        CLUBS
      </div>

      <div className="flex-1 flex items-center justify-center p-4 pb-20">
        <div
          className="w-full max-w-[460px] border border-sky-300/45 p-6 shadow-2xl"
          style={{
            background: 'linear-gradient(180deg, rgba(16,46,88,0.96) 0%, rgba(6,18,38,0.98) 100%)',
          }}
        >
          <div className="flex items-center gap-3 mb-4">
            <Shield className="w-8 h-8 text-amber-300" />
            <div>
              <h2 className="font-display font-black text-2xl tracking-widest uppercase text-white leading-none">
                {stats.clubName ? 'CLUB SETTINGS' : 'CREATE A CLUB'}
              </h2>
              <p className="text-[11px] font-display tracking-wider text-sky-300/80 uppercase mt-0.5">
                Display your club tag in your player banner
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-[11px] font-display uppercase tracking-widest text-sky-200">
              Club Name
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 24))}
                placeholder="APEX CLUB"
                className="bg-[#061529] border border-sky-400/40 px-3 py-2 text-sm text-white uppercase focus:outline-none focus:border-white"
              />
            </label>

            <label className="flex flex-col gap-1 text-[11px] font-display uppercase tracking-widest text-sky-200">
              Club Tag (2–4 Characters)
              <input
                value={tag}
                onChange={(e) => setTag(e.target.value.toUpperCase().slice(0, 4))}
                placeholder="RL"
                className="bg-[#061529] border border-sky-400/40 px-3 py-2 text-sm font-mono-num text-amber-200 uppercase focus:outline-none focus:border-white"
              />
            </label>

            <div>
              <div className="text-[11px] font-display uppercase tracking-widest text-sky-200 mb-1.5">
                Primary Color
              </div>
              <div className="flex gap-2">
                {colors.map((c) => (
                  <button
                    key={c}
                    onClick={() => setPrimary(c)}
                    className={`w-7 h-7 border-2 cursor-pointer ${primary === c ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-display uppercase tracking-widest text-sky-200 mb-1.5">
                Accent Color
              </div>
              <div className="flex gap-2">
                {colors.map((c) => (
                  <button
                    key={c}
                    onClick={() => setAccent(c)}
                    className={`w-7 h-7 border-2 cursor-pointer ${accent === c ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                onSaveClub(name.trim() || 'APEX CLUB', tag.trim() || 'RL', primary, accent);
                setSaved(true);
                setTimeout(() => setSaved(false), 1800);
              }}
              className="mt-3 w-full py-2.5 bg-gradient-to-r from-sky-200 via-white to-sky-200 text-[#07203d] font-display font-black text-xs tracking-[0.2em] uppercase cursor-pointer"
            >
              {saved ? 'CLUB SAVED!' : stats.clubName ? 'UPDATE CLUB' : 'CREATE CLUB'}
            </button>
          </div>
        </div>
      </div>

      <BottomBar
        stats={stats}
        onBack={onBack}
        onTogglePartyBot={onTogglePartyBot}
        onOpenFriends={onOpenFriends}
      />
    </div>
  );
}

export function EventPanel({
  stats,
  onBack,
  onStartMatch,
  onClaimRivalryReward,
  onTogglePartyBot,
  onOpenFriends,
}: {
  stats: CareerStats;
  onBack: () => void;
  onStartMatch: (cfg: MatchConfig) => void;
  onClaimRivalryReward: () => void;
  onTogglePartyBot: () => void;
  onOpenFriends: () => void;
}) {
  const progress = stats.rivalryProgress ?? 4;
  const claimed = (stats.claimedChallenges || []).includes('rivalry_4_reward');

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between select-none"
      style={{
        background:
          'linear-gradient(135deg, rgba(8,24,52,0.9) 0%, rgba(16,42,82,0.75) 55%, rgba(120,53,15,0.8) 100%)',
      }}
    >
      <div className="flex-1 flex items-center justify-center p-4 pb-20">
        <div
          className="w-full max-w-[680px] border-2 border-amber-300/65 p-6 shadow-2xl"
          style={{
            background: 'linear-gradient(180deg, #0b2447 0%, #061327 100%)',
          }}
        >
          <div className="text-center mb-5">
            <div className="font-display font-black text-3xl tracking-[0.14em] text-white">
              ROCKET <span className="text-sky-300">RIVALRY</span>{' '}
              <span className="text-amber-300">LEGENDS</span>
            </div>
            <div className="text-xs font-display tracking-widest text-amber-200 uppercase mt-1">
              Competitive Season Event · Champions Field
            </div>
          </div>

          <div className="bg-[#081b35] border border-sky-300/30 p-4 mb-4">
            <div className="flex items-center justify-between text-xs font-display font-bold uppercase tracking-widest text-white mb-2">
              <span>EVENT MILESTONE PROGRESS</span>
              <span className="font-mono-num text-amber-300">{progress} / 6</span>
            </div>
            <div className="h-3 bg-slate-900 border border-sky-300/25 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-blue-400 to-amber-300"
                style={{ width: `${Math.min(100, (progress / 6) * 100)}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() =>
                onStartMatch({
                  playlist: 'casual_ltm_snowday',
                  kind: 'match',
                  title: 'CHAMPIONS FIELD 3V3',
                  teamSize: 3,
                  difficulty: 'pro',
                  durationSec: 240,
                  arena: 'champions',
                  mutator: 'standard',
                  ranked: false,
                })
              }
              className="py-3 bg-gradient-to-r from-sky-300 to-sky-100 text-[#07203d] font-display font-black text-xs tracking-[0.18em] uppercase border border-white cursor-pointer"
            >
              PLAY CHAMPIONS FIELD
            </button>

            <button
              onClick={onClaimRivalryReward}
              disabled={claimed}
              className={`py-3 font-display font-black text-xs tracking-[0.18em] uppercase border cursor-pointer ${
                claimed
                  ? 'bg-slate-800 border-slate-600 text-slate-400 cursor-default'
                  : 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 border-white'
              }`}
            >
              {claimed ? 'EVENT REWARD CLAIMED' : 'CLAIM +500 CREDITS'}
            </button>
          </div>
        </div>
      </div>

      <BottomBar
        stats={stats}
        onBack={onBack}
        onTogglePartyBot={onTogglePartyBot}
        onOpenFriends={onOpenFriends}
      />
    </div>
  );
}

export function ChallengesModal({
  stats,
  onClose,
  onClaim,
}: {
  stats: CareerStats;
  onClose: () => void;
  onClaim: (id: string, credits: number, xp: number) => void;
}) {
  const claimed = stats.claimedChallenges || [];
  const list = [
    {
      id: 'basic_tutorial',
      title: 'Complete the Basic Tutorial in the Training Playlist',
      done: !!stats.tutorialBasicDone,
      progress: stats.tutorialBasicDone ? '1/1' : '0/1',
      credits: 150,
      xp: 400,
    },
    {
      id: 'goalie_rookie',
      title: 'Complete Goalie Training in the Training playlist at Rookie difficulty',
      done: !!stats.goalieRookieDone,
      progress: stats.goalieRookieDone ? '1/1' : '0/1',
      credits: 200,
      xp: 500,
    },
    {
      id: 'play_5_online',
      title: 'Play 5 Online Matches in the 2v2 or 3v3 Playlist',
      done: true,
      progress: '5/5',
      credits: 250,
      xp: 500,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        className="w-full max-w-[520px] border border-sky-300/55 p-6 shadow-2xl"
        style={{
          background: 'linear-gradient(180deg, #153e70 0%, #071933 100%)',
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="font-display font-black text-xl tracking-[0.14em] uppercase text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-300" /> TRAINING CHALLENGES
          </div>
          <button onClick={onClose} className="text-sky-200 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-2.5">
          {list.map((c) => {
            const isClaimed = claimed.includes(c.id);
            return (
              <div
                key={c.id}
                className="p-3 border border-sky-300/30 bg-[#092140]/90 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs text-white font-medium">{c.title}</div>
                  <div className="text-[10px] font-mono-num text-amber-300 mt-1">
                    {c.progress} · +{c.credits} CR · +{c.xp} XP
                  </div>
                </div>
                {c.done ? (
                  <button
                    onClick={() => !isClaimed && onClaim(c.id, c.credits, c.xp)}
                    disabled={isClaimed}
                    className={`shrink-0 px-3 py-1.5 text-[10px] font-display font-black tracking-widest uppercase border flex items-center gap-1 cursor-pointer ${
                      isClaimed
                        ? 'bg-slate-800 border-slate-600 text-slate-400 cursor-default'
                        : 'bg-emerald-500 border-white text-slate-950'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isClaimed ? 'CLAIMED' : 'CLAIM'}
                  </button>
                ) : (
                  <span className="shrink-0 text-[10px] font-mono-num text-sky-300/75 px-2">
                    {c.progress}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function NewsDrawer({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/55 flex justify-end">
      <div
        className="w-full max-w-[340px] h-full border-l border-amber-300/45 p-5 flex flex-col gap-4 shadow-2xl"
        style={{
          background: 'linear-gradient(180deg, #102a50 0%, #051124 100%)',
        }}
      >
        <div className="flex items-center justify-between border-b border-sky-300/25 pb-3">
          <span className="font-display font-black text-lg tracking-[0.18em] uppercase text-amber-200">
            NEWS
          </span>
          <button onClick={onClose} className="text-sky-200 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto">
          <div className="border border-sky-300/35 bg-[#081d3a] p-3">
            <div className="text-[10px] font-display font-bold tracking-widest uppercase text-amber-300">
              LIVE EVENT
            </div>
            <div className="font-display font-bold text-sm text-white mt-0.5">
              Rocket Rivalry Legends &amp; Champions Field
            </div>
            <p className="text-[11px] text-sky-200/80 mt-1">
              Play matches in Champions Field with clean sports stadium lighting, steel pylons, and team banners.
            </p>
          </div>

          <div className="border border-sky-300/35 bg-[#081d3a] p-3">
            <div className="text-[10px] font-display font-bold tracking-widest uppercase text-sky-300">
              TRAINING
            </div>
            <div className="font-display font-bold text-sm text-white mt-0.5">
              Featured Training Packs Updated
            </div>
            <p className="text-[11px] text-sky-200/80 mt-1">
              GOLD PACK JAN 2023 (ACCE-2B70-1CD0-5861), SSL, GC, Champion, Diamond, Platinum, Silver, and Bronze packs now live in the Training Browser.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FriendsModal({
  onClose,
  onInviteBot,
}: {
  onClose: () => void;
  onInviteBot: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div
        className="w-full max-w-[340px] border border-sky-300/50 p-5 shadow-2xl"
        style={{ background: 'linear-gradient(180deg, #133863 0%, #071933 100%)' }}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="font-display font-bold text-sm tracking-widest uppercase text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-sky-300" /> FRIENDS (2 ONLINE)
          </div>
          <button onClick={onClose} className="text-sky-200 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {['Maverick', 'Iceman'].map((friend) => (
            <div
              key={friend}
              className="p-2.5 bg-[#081b35] border border-sky-300/25 flex items-center justify-between"
            >
              <div>
                <div className="text-xs font-display font-bold text-white uppercase">{friend}</div>
                <div className="text-[9.5px] font-display text-emerald-400 uppercase tracking-wider">
                  Online · In Main Menu
                </div>
              </div>
              <button
                onClick={onInviteBot}
                className="px-2.5 py-1 text-[10px] font-display font-bold uppercase bg-sky-200 text-[#07203d] cursor-pointer"
              >
                INVITE
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
