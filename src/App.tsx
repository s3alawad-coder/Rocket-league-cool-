import { useEffect, useRef, useState } from 'react';
import { CareerPanel } from './components/CareerPanel';
import { CustomAssetsModal } from './components/CustomAssetsModal';
import {
  ChallengesModal,
  ClubPanel,
  EventPanel,
  FriendsModal,
  NewsDrawer,
} from './components/ExtraModals';
import { GameHud } from './components/GameHud';
import { GaragePanel } from './components/GaragePanel';
import { MainMenu } from './components/MainMenu';
import { OptionsPanel } from './components/OptionsPanel';
import { PlayPanel } from './components/PlayPanel';
import { ItemShopPanel, RocketPassPanel } from './components/ShopPassPanels';
import { TrainingPanel } from './components/TrainingPanel';
import { RocketLeagueEngine, VirtualControls } from './game/engine';
import {
  CarLoadout,
  CarPreset,
  CareerStats,
  GameOptions,
  HudState,
  MatchConfig,
  MatchSummary,
  Screen,
  SeasonState,
  TrainingPack,
} from './types';
import {
  loadCustomPacks,
  loadLoadout,
  loadOptions,
  loadPresets,
  loadStats,
  saveLoadout,
  saveOptions,
  savePresets,
  saveStats,
  saveUserCustomPack,
} from './utils/storage';
import { SUPPORTED_3D_EXTENSIONS } from './game/customCarLoader';
import {
  BotSettings,
  CustomAssetMeta,
  CustomAssetSlot,
  clearCustomAsset,
  loadBotSettings,
  loadCustomAssetMeta,
  saveBotSettings,
  saveCustomAsset,
  updateCustomAssetMeta,
} from './utils/customModelStore';

const INITIAL_HUD: HudState = {
  blueScore: 0,
  orangeScore: 0,
  timeRemaining: 180,
  isOvertime: false,
  boost: 33,
  speedKph: 0,
  supersonic: false,
  ballCam: true,
  countdown: 0,
  goFlash: 0,
  goalBanner: null,
  training: null,
  matchTitle: 'MATCH',
  kind: 'match',
  mutator: 'standard',
  rumbleReady: true,
  rumbleName: 'Power Punch',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RocketLeagueEngine | null>(null);
  const screenRef = useRef<Screen>('menu');
  const virtualRef = useRef<VirtualControls>({
    throttle: 0,
    steer: 0,
    boost: false,
    jump: false,
    drift: false,
  });

  const [screen, setScreen] = useState<Screen>('menu');
  const [loadout, setLoadout] = useState<CarLoadout>(() => loadLoadout());
  const [presets, setPresets] = useState<CarPreset[]>(() => loadPresets());
  const [stats, setStats] = useState<CareerStats>(() => loadStats());
  const [options, setOptions] = useState<GameOptions>(() => loadOptions());
  const [packs, setPacks] = useState<TrainingPack[]>(() => loadCustomPacks());
  const [hud, setHud] = useState<HudState>(INITIAL_HUD);
  const [summary, setSummary] = useState<MatchSummary | null>(null);
  const [showChallenges, setShowChallenges] = useState(false);
  const [showNews, setShowNews] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [showCustomStudio, setShowCustomStudio] = useState(false);
  const [customAssets, setCustomAssets] = useState<Record<CustomAssetSlot, CustomAssetMeta | null>>(() => ({
    player_car: loadCustomAssetMeta('player_car'),
    bot_car: loadCustomAssetMeta('bot_car'),
    ball: loadCustomAssetMeta('ball'),
    arena: loadCustomAssetMeta('arena'),
  }));
  const [customErrors, setCustomErrors] = useState<Partial<Record<CustomAssetSlot, string | null>>>({});
  const [botSettings, setBotSettings] = useState<BotSettings>(() => loadBotSettings());

  const customCarName =
    customAssets.player_car?.customName || customAssets.player_car?.fileName || null;
  const customCarError = customErrors.player_car || null;

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  // Mount persistent Three.js engine once
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new RocketLeagueEngine(mountRef.current, loadout, options, stats.playerName, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onMatchEnd: (res) => {
        setSummary(res);
        setScreen('postmatch');
        setStats((prev) => {
          const newXp = prev.xp + res.xpEarned;
          const newLevel = Math.max(prev.level, 1 + Math.floor(newXp / 1000));
          const updatedBest = { ...prev.trainingBest };
          if (res.isTraining && res.config.trainingPack && res.trainingMade !== undefined) {
            const pid = res.config.trainingPack.id;
            updatedBest[pid] = Math.max(updatedBest[pid] || 0, res.trainingMade);
          }
          const wonTourneyFinal = res.isTournament && res.won && res.tournamentRound === 3;
          const completedBasicTut =
            prev.tutorialBasicDone || res.config.trainingPack?.id === 'tutorial_basic';
          const completedGoalieRookie =
            prev.goalieRookieDone || res.config.trainingPack?.id === 'goalie_rookie';
          let nextSeason = prev.season;
          if (res.config.playlist === 'season' && prev.season?.active) {
            const updatedTeams = prev.season.teams.map((tm, idx) => {
              if (idx === 0) {
                return { ...tm, wins: tm.wins + (res.won ? 1 : 0), losses: tm.losses + (res.won ? 0 : 1) };
              }
              const aiWon = (idx + prev.season!.week) % 2 === 0;
              return { ...tm, wins: tm.wins + (aiWon ? 1 : 0), losses: tm.losses + (aiWon ? 0 : 1) };
            });
            nextSeason = {
              ...prev.season,
              week: Math.min(prev.season.lengthWeeks, prev.season.week + 1),
              teams: updatedTeams,
            };
          }
          const nextStats: CareerStats = {
            ...prev,
            xp: newXp,
            level: newLevel,
            credits: (prev.credits || 0) + (res.creditsEarned || 0),
            matchesPlayed: res.isTraining ? prev.matchesPlayed : prev.matchesPlayed + 1,
            wins: res.isTraining ? prev.wins : prev.wins + (res.won ? 1 : 0),
            losses: res.isTraining ? prev.losses : prev.losses + (res.won ? 0 : 1),
            goals: prev.goals + res.goalsScored,
            saves: prev.saves + res.savesMade,
            shots: prev.shots + res.shotsTaken,
            tournamentWins: prev.tournamentWins + (wonTourneyFinal ? 1 : 0),
            tournamentTokens: (prev.tournamentTokens || 0) + (res.isTournament ? (res.won ? 1200 : 400) : 0),
            seasonWins: (prev.seasonWins || 0) + (!res.isTraining && res.won ? 1 : 0),
            tutorialBasicDone: completedBasicTut,
            goalieRookieDone: completedGoalieRookie,
            mmr: Math.max(100, prev.mmr + res.mmrDelta),
            trainingBest: updatedBest,
            season: nextSeason,
          };
          saveStats(nextStats);
          return nextStats;
        });
      },
      onPauseRequest: () => {
        setScreen((curr) => {
          const next = curr === 'playing' ? 'paused' : curr === 'paused' ? 'playing' : curr;
          engine.setScreen(next);
          return next;
        });
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = (next: Screen) => {
    engineRef.current?.playUiClick();
    setSummary(null);
    setScreen(next);
    engineRef.current?.setScreen(next);
  };

  const handleLoadoutChange = (next: CarLoadout) => {
    setLoadout(next);
    saveLoadout(next);
    engineRef.current?.setLoadout(next);
  };

  const handleSavePreset = (name: string) => {
    const preset: CarPreset = {
      id: `preset_${Date.now()}`,
      name,
      loadout: { ...loadout },
    };
    const next = [...presets.slice(-5), preset];
    setPresets(next);
    savePresets(next);
    engineRef.current?.playUiClick();
  };

  const handleSelectPreset = (preset: CarPreset) => {
    handleLoadoutChange(preset.loadout);
    engineRef.current?.playUiClick();
  };

  const handleOptionsChange = (next: GameOptions) => {
    setOptions(next);
    saveOptions(next);
    engineRef.current?.setOptions(next);
  };

  const handleToggleMute = () => {
    handleOptionsChange({ ...options, muted: !options.muted });
  };

  const handleToggleLanguage = () => {
    handleOptionsChange({ ...options, language: options.language === 'en' ? 'ar' : 'en' });
  };

  const handleStartMatch = (config: MatchConfig) => {
    setSummary(null);
    setScreen('playing');
    engineRef.current?.startMatch(config);
  };

  const handleSaveCustomPack = (pack: TrainingPack) => {
    const next = saveUserCustomPack(pack);
    setPacks(next);
    engineRef.current?.playUiClick();
  };

  const handleUpdateName = (name: string) => {
    const next = { ...stats, playerName: name };
    setStats(next);
    saveStats(next);
    engineRef.current?.setPlayerName(name);
  };

  const handleTogglePartyBot = () => {
    const nextCount = ((stats.partyBots || 0) + 1) % 3;
    const next = { ...stats, partyBots: nextCount };
    setStats(next);
    saveStats(next);
    engineRef.current?.playUiClick();
  };

  const handleBuyAndEquip = (itemId: string, price: number, apply: Partial<CarLoadout>) => {
    if (stats.credits < price) return;
    const nextOwned = Array.from(new Set([...(stats.ownedItems || []), itemId]));
    const nextStats = { ...stats, credits: stats.credits - price, ownedItems: nextOwned };
    setStats(nextStats);
    saveStats(nextStats);
    handleLoadoutChange({ ...loadout, ...apply });
    engineRef.current?.playUiClick();
  };

  const handleClaimTier = (tierId: string, rewardCredits: number, apply?: Partial<CarLoadout>) => {
    if (stats.claimedRewards?.includes(tierId)) return;
    const nextClaimed = [...(stats.claimedRewards || []), tierId];
    const nextStats = { ...stats, credits: stats.credits + rewardCredits, claimedRewards: nextClaimed };
    setStats(nextStats);
    saveStats(nextStats);
    if (apply) handleLoadoutChange({ ...loadout, ...apply });
    engineRef.current?.playUiClick();
  };

  const handleSaveClub = (clubName: string, clubTag: string, clubPrimary: string, clubAccent: string) => {
    const nextStats = { ...stats, clubName, clubTag, clubPrimary, clubAccent };
    setStats(nextStats);
    saveStats(nextStats);
    engineRef.current?.playUiClick();
  };

  const handleClaimChallenge = (id: string, credits: number, xp: number) => {
    if (stats.claimedChallenges?.includes(id)) return;
    const newXp = stats.xp + xp;
    const nextStats: CareerStats = {
      ...stats,
      xp: newXp,
      level: Math.max(stats.level, 1 + Math.floor(newXp / 1000)),
      credits: stats.credits + credits,
      claimedChallenges: [...(stats.claimedChallenges || []), id],
      rivalryProgress: Math.min(6, (stats.rivalryProgress ?? 4) + (id === 'rivalry_4_reward' ? 0 : 1)),
    };
    setStats(nextStats);
    saveStats(nextStats);
    engineRef.current?.playUiClick();
  };

  const handleToggleFavoritePack = (packId: string) => {
    const prev = stats.favoritePackIds || [];
    const nextFav = prev.includes(packId) ? prev.filter((x) => x !== packId) : [...prev, packId];
    const nextStats = { ...stats, favoritePackIds: nextFav };
    setStats(nextStats);
    saveStats(nextStats);
    engineRef.current?.playUiClick();
  };

  const handleRecordPackHistory = (packId: string) => {
    const prev = stats.historyPackIds || [];
    const nextHist = [packId, ...prev.filter((x) => x !== packId)].slice(0, 12);
    const nextStats = { ...stats, historyPackIds: nextHist };
    setStats(nextStats);
    saveStats(nextStats);
  };

  const handleUpdateRegion = (region: string) => {
    const nextStats = { ...stats, region };
    setStats(nextStats);
    saveStats(nextStats);
    engineRef.current?.playUiClick();
  };

  const handleSaveSeason = (season: SeasonState) => {
    const nextStats = { ...stats, season };
    setStats(nextStats);
    saveStats(nextStats);
    engineRef.current?.playUiClick();
  };

  const handleDeletePreset = (presetId: string) => {
    if (presets.length <= 1) return;
    const next = presets.filter((p) => p.id !== presetId);
    setPresets(next);
    savePresets(next);
    handleLoadoutChange(next[0].loadout);
    engineRef.current?.playUiClick();
  };

  const handleRenamePreset = (presetId: string, name: string) => {
    const next = presets.map((p) => (p.id === presetId ? { ...p, name } : p));
    setPresets(next);
    savePresets(next);
    engineRef.current?.playUiClick();
  };

  const handleBuildBlueprint = (bpId: string, cost: number, apply: Partial<CarLoadout>) => {
    if (stats.credits < cost) return;
    const built = Array.from(new Set([...(stats.builtBlueprints || []), bpId]));
    const nextStats = { ...stats, credits: stats.credits - cost, builtBlueprints: built };
    setStats(nextStats);
    saveStats(nextStats);
    handleLoadoutChange({ ...loadout, ...apply });
    engineRef.current?.playUiClick();
  };

  const handleToggleFavoriteItem = (itemId: string) => {
    const prev = stats.favoriteItems || [];
    const nextFav = prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId];
    const nextStats = { ...stats, favoriteItems: nextFav };
    setStats(nextStats);
    saveStats(nextStats);
    engineRef.current?.playUiClick();
  };

  const handleTradeInUpgrade = (tier: 'coreSpecial' | 'bpImport' | 'bpExotic', rewardCredits: number) => {
    if (!stats.tradeInCounts || stats.tradeInCounts[tier] < 5) return;
    const nextCounts = { ...stats.tradeInCounts, [tier]: stats.tradeInCounts[tier] - 5 };
    const nextStats = { ...stats, credits: stats.credits + rewardCredits, tradeInCounts: nextCounts };
    setStats(nextStats);
    saveStats(nextStats);
    engineRef.current?.playUiClick();
  };

  const handleSaveCreatorCode = (creatorCode: string) => {
    const nextStats = { ...stats, creatorCode };
    setStats(nextStats);
    saveStats(nextStats);
    engineRef.current?.playUiClick();
  };

  const handleUnlockPremium = () => {
    if (stats.rocketPassPremium || stats.credits < 1000) return;
    const nextStats = { ...stats, credits: stats.credits - 1000, rocketPassPremium: true };
    setStats(nextStats);
    saveStats(nextStats);
    engineRef.current?.playUiClick();
  };

  const handleImportAsset = async (slot: CustomAssetSlot, file: File) => {
    setCustomErrors((prev) => ({ ...prev, [slot]: null }));
    const parts = file.name.toLowerCase().split('.');
    const ext = parts.length > 1 ? parts[parts.length - 1] : '';
    const allowed: readonly string[] = SUPPORTED_3D_EXTENSIONS;
    if (!allowed.includes(ext)) {
      setCustomErrors((prev) => ({
        ...prev,
        [slot]: `Unsupported (.${ext || '?'}). Use: GLB, GLTF, FBX, OBJ, STL, DAE, PLY, 3MF, USDZ, AMF, WRL, VRML, VTK.`,
      }));
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const existing = customAssets[slot];
      const nextName = existing?.customName || file.name.replace(/\.[^.]+$/, '');
      const scale = slot === 'arena' ? existing?.scale || 1 : 1;
      const ok = await engineRef.current?.setCustomAsset(slot, buffer, file.name, 0, scale, nextName);
      if (!ok) {
        setCustomErrors((prev) => ({
          ...prev,
          [slot]: `Could not parse ${file.name}. Check that it is a valid 3D file.`,
        }));
        return;
      }
      const meta: CustomAssetMeta = {
        fileName: file.name,
        customName: nextName,
        yawOffsetDeg: 0,
        scale,
      };
      await saveCustomAsset(slot, buffer, meta);
      setCustomAssets((prev) => ({ ...prev, [slot]: meta }));
    } catch {
      setCustomErrors((prev) => ({ ...prev, [slot]: 'Failed to import 3D file.' }));
    }
  };

  const handleRenameAsset = (slot: CustomAssetSlot, customName: string) => {
    const next = updateCustomAssetMeta(slot, { customName });
    if (next) {
      setCustomAssets((prev) => ({ ...prev, [slot]: next }));
      engineRef.current?.setCustomAssetLabel(slot, customName);
    }
  };

  const handleRotateAsset = (slot: CustomAssetSlot) => {
    const currentYaw = customAssets[slot]?.yawOffsetDeg || 0;
    const nextYaw = (currentYaw + 90) % 360;
    const next = updateCustomAssetMeta(slot, { yawOffsetDeg: nextYaw });
    if (next) {
      setCustomAssets((prev) => ({ ...prev, [slot]: next }));
      engineRef.current?.updateCustomAssetTransform(slot, nextYaw, next.scale);
    }
  };

  const handleScaleArena = (scale: number) => {
    const next = updateCustomAssetMeta('arena', { scale });
    if (next) {
      setCustomAssets((prev) => ({ ...prev, arena: next }));
      engineRef.current?.updateCustomAssetTransform('arena', next.yawOffsetDeg || 0, scale);
    }
  };

  const handleResetAsset = async (slot: CustomAssetSlot) => {
    setCustomErrors((prev) => ({ ...prev, [slot]: null }));
    setCustomAssets((prev) => ({ ...prev, [slot]: null }));
    await clearCustomAsset(slot);
    await engineRef.current?.setCustomAsset(slot, null);
  };

  const handleChangeBotSettings = (next: BotSettings) => {
    setBotSettings(next);
    saveBotSettings(next);
    engineRef.current?.setBotSettings(next);
  };

  const handleImportCustomCar = (file: File) => handleImportAsset('player_car', file);
  const handleRotateCustomCar = () => handleRotateAsset('player_car');
  const handleResetCustomCar = () => handleResetAsset('player_car');

  const handlePauseToggle = () => {
    if (screen === 'playing') {
      setScreen('paused');
      engineRef.current?.setScreen('paused');
    } else if (screen === 'paused') {
      setScreen('playing');
      engineRef.current?.setScreen('playing');
    }
  };

  const handleNextTournamentRound = () => {
    if (!summary) return;
    const nextRound = (summary.tournamentRound || 1) + 1;
    handleStartMatch({
      ...summary.config,
      tournamentRound: nextRound,
      difficulty: nextRound === 2 ? 'pro' : 'allstar',
      arena: nextRound === 2 ? 'urban' : 'dfh',
      title: nextRound === 2 ? 'TOURNAMENT · SEMIFINAL' : 'TOURNAMENT · GRAND FINAL',
    });
  };

  const handleVirtualChange = (patch: Partial<VirtualControls>) => {
    const next = { ...virtualRef.current, ...patch };
    virtualRef.current = next;
    engineRef.current?.setVirtualControls(next);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050d1a]">
      {/* Dedicated persistent WebGL container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Subtle directional vignette on menu for crisp left-stack legibility */}
      {screen === 'menu' && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(4,12,28,0.68) 0%, rgba(4,12,28,0.22) 38%, rgba(4,12,28,0.0) 68%)',
          }}
        />
      )}

      {screen === 'menu' && (
        <MainMenu
          stats={stats}
          options={options}
          onNavigate={navigate}
          onQuickFreePlay={handleStartMatch}
          onToggleMute={handleToggleMute}
          onToggleLanguage={handleToggleLanguage}
          onTogglePartyBot={handleTogglePartyBot}
          onOpenChallenges={() => setShowChallenges(true)}
          onOpenNews={() => setShowNews(true)}
          onClaimChallenge={handleClaimChallenge}
          onOpenFriends={() => setShowFriends(true)}
        />
      )}

      {screen === 'play' && (
        <PlayPanel
          stats={stats}
          options={options}
          onBack={() => navigate('menu')}
          onOpenTraining={() => navigate('training')}
          onStartMatch={handleStartMatch}
          onTogglePartyBot={handleTogglePartyBot}
          onOpenFriends={() => setShowFriends(true)}
          onUpdateRegion={handleUpdateRegion}
          onSaveSeason={handleSaveSeason}
        />
      )}

      {screen === 'training' && (
        <TrainingPanel
          packs={packs}
          stats={stats}
          options={options}
          onBack={() => navigate('menu')}
          onStartMatch={handleStartMatch}
          onSaveCustomPack={handleSaveCustomPack}
          onToggleFavoritePack={handleToggleFavoritePack}
          onRecordPackHistory={handleRecordPackHistory}
          onTogglePartyBot={handleTogglePartyBot}
          onOpenFriends={() => setShowFriends(true)}
        />
      )}

      {screen === 'club' && (
        <ClubPanel
          stats={stats}
          onBack={() => navigate('menu')}
          onSaveClub={handleSaveClub}
          onTogglePartyBot={handleTogglePartyBot}
          onOpenFriends={() => setShowFriends(true)}
        />
      )}

      {screen === 'event' && (
        <EventPanel
          stats={stats}
          onBack={() => navigate('menu')}
          onStartMatch={handleStartMatch}
          onClaimRivalryReward={() => handleClaimChallenge('rivalry_4_reward', 500, 600)}
          onTogglePartyBot={handleTogglePartyBot}
          onOpenFriends={() => setShowFriends(true)}
        />
      )}

      {screen === 'garage' && (
        <GaragePanel
          loadout={loadout}
          presets={presets}
          stats={stats}
          options={options}
          onBack={() => navigate('menu')}
          onChangeLoadout={handleLoadoutChange}
          onSavePreset={handleSavePreset}
          onSelectPreset={handleSelectPreset}
          onDeletePreset={handleDeletePreset}
          onRenamePreset={handleRenamePreset}
          onBuildBlueprint={handleBuildBlueprint}
          onToggleFavoriteItem={handleToggleFavoriteItem}
          onTradeInUpgrade={handleTradeInUpgrade}
          onTogglePartyBot={handleTogglePartyBot}
          onOpenFriends={() => setShowFriends(true)}
          customCarName={customCarName}
          customCarError={customCarError}
          onImportCustomCar={handleImportCustomCar}
          onRotateCustomCar={handleRotateCustomCar}
          onResetCustomCar={handleResetCustomCar}
          onOpenStudio={() => setShowCustomStudio(true)}
        />
      )}

      {screen === 'shop' && (
        <ItemShopPanel
          stats={stats}
          options={options}
          onBack={() => navigate('menu')}
          onBuyAndEquip={handleBuyAndEquip}
          onPreview={(apply) => handleLoadoutChange({ ...loadout, ...apply })}
          onSaveCreatorCode={handleSaveCreatorCode}
        />
      )}

      {screen === 'pass' && (
        <RocketPassPanel
          stats={stats}
          loadout={loadout}
          options={options}
          onBack={() => navigate('menu')}
          onClaimTier={handleClaimTier}
          onPreview={(apply) => handleLoadoutChange({ ...loadout, ...apply })}
          onToggleTeam={() =>
            handleLoadoutChange({
              ...loadout,
              previewTeam: loadout.previewTeam === 'blue' ? 'orange' : 'blue',
            })
          }
          onUnlockPremium={handleUnlockPremium}
        />
      )}

      {screen === 'career' && (
        <CareerPanel
          stats={stats}
          options={options}
          onBack={() => navigate('menu')}
          onUpdateName={handleUpdateName}
        />
      )}

      {screen === 'options' && (
        <OptionsPanel
          options={options}
          onBack={() => navigate('menu')}
          onChange={handleOptionsChange}
        />
      )}

      {(screen === 'playing' || screen === 'paused' || screen === 'postmatch') && (
        <GameHud
          hud={hud}
          options={options}
          isPaused={screen === 'paused'}
          summary={summary}
          onPauseToggle={handlePauseToggle}
          onRestart={() => {
            setSummary(null);
            setScreen('playing');
            engineRef.current?.restartMatch();
          }}
          onExitToMenu={() => navigate('menu')}
          onToggleBallCam={() => engineRef.current?.toggleBallCam()}
          onFlip={() => engineRef.current?.triggerFlip()}
          onFreePlayAction={(a) => engineRef.current?.triggerFreePlayAction(a)}
          onNextTournamentRound={handleNextTournamentRound}
          onVirtualChange={handleVirtualChange}
        />
      )}

      {showChallenges && (
        <ChallengesModal
          stats={stats}
          onClose={() => setShowChallenges(false)}
          onClaim={handleClaimChallenge}
        />
      )}

      {showNews && <NewsDrawer onClose={() => setShowNews(false)} />}

      {showFriends && (
        <FriendsModal
          onClose={() => setShowFriends(false)}
          onInviteBot={() => {
            handleTogglePartyBot();
            setShowFriends(false);
          }}
        />
      )}

      {showCustomStudio && (
        <CustomAssetsModal
          language={options.language}
          assets={customAssets}
          errors={customErrors}
          botSettings={botSettings}
          onClose={() => setShowCustomStudio(false)}
          onImportAsset={handleImportAsset}
          onRenameAsset={handleRenameAsset}
          onRotateAsset={handleRotateAsset}
          onScaleArena={handleScaleArena}
          onResetAsset={handleResetAsset}
          onChangeBotSettings={handleChangeBotSettings}
        />
      )}
    </div>
  );
}
