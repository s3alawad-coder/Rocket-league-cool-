import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MainMenu } from './components/MainMenu';
import { OfflineIndicator } from './components/PWAInstallButton';
import type { OnlineModalTab } from './components/OnlineModal';

const CareerPanel = lazy(() => import('./components/CareerPanel').then((m) => ({ default: m.CareerPanel })));
const CustomAssetsModal = lazy(() => import('./components/CustomAssetsModal').then((m) => ({ default: m.CustomAssetsModal })));
const ChallengesModal = lazy(() => import('./components/ExtraModals').then((m) => ({ default: m.ChallengesModal })));
const ClubPanel = lazy(() => import('./components/ExtraModals').then((m) => ({ default: m.ClubPanel })));
const EventPanel = lazy(() => import('./components/ExtraModals').then((m) => ({ default: m.EventPanel })));
const NewsDrawer = lazy(() => import('./components/ExtraModals').then((m) => ({ default: m.NewsDrawer })));
const GalleryModal = lazy(() => import('./components/GalleryModal').then((m) => ({ default: m.GalleryModal })));
const GaragePanel = lazy(() => import('./components/GaragePanel').then((m) => ({ default: m.GaragePanel })));
const OnlineModal = lazy(() => import('./components/OnlineModal').then((m) => ({ default: m.OnlineModal })));
const OptionsPanel = lazy(() => import('./components/OptionsPanel').then((m) => ({ default: m.OptionsPanel })));
const PlayPanel = lazy(() => import('./components/PlayPanel').then((m) => ({ default: m.PlayPanel })));
const RingsModal = lazy(() => import('./components/RingsModal').then((m) => ({ default: m.RingsModal })));
const ItemShopPanel = lazy(() => import('./components/ShopPassPanels').then((m) => ({ default: m.ItemShopPanel })));
const RocketPassPanel = lazy(() => import('./components/ShopPassPanels').then((m) => ({ default: m.RocketPassPanel })));
const TrainingPanel = lazy(() => import('./components/TrainingPanel').then((m) => ({ default: m.TrainingPanel })));
import { onlineClient } from './online/onlineClient';
import { OnlinePlayerProfile, OnlineRoomSnapshot } from './online/types';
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
import {
  CarMeshRole,
  CarScanReport,
  CustomColorMode,
  SUPPORTED_3D_EXTENSIONS,
} from './game/customCarLoader';
import {
  BotSettings,
  CommunityGalleryItem,
  CustomAssetMeta,
  CustomAssetSlot,
  DEFAULT_BOT_SLOTS,
  RingsProgress,
  SavedCarDesign,
  SavedCustomAsset,
  Stored3DFileMeta,
  clearCustomAsset,
  generateShareCode,
  getDeduplicatedFile,
  loadBotSettings,
  loadCustomAssetMeta,
  loadLocalGallery,
  loadRingsProgress,
  loadSavedArenas,
  loadSavedBalls,
  loadSavedCars,
  loadStored3DFiles,
  parseShareCode,
  putDeduplicatedFile,
  recordRingsCompletion,
  registerStored3DFile,
  saveBotSettings,
  saveCustomAsset,
  saveLocalGallery,
  saveSavedArenas,
  saveSavedBalls,
  saveSavedCars,
  updateCustomAssetMeta,
} from './utils/customModelStore';
import {
  User,
  auth,
  onAuthStateChanged,
  signInWithGoogleAccount,
  signOutAccount,
  testFirestoreConnection,
} from './firebase';
import {
  deleteCloudCommunityCar,
  deleteCloudSavedCar,
  fetchCloudCommunityCars,
  fetchCloudRingsProgress,
  fetchCloudSavedCars,
  incrementCloudCommunityDownloads,
  publishCloudCommunityCar,
  saveCloudRingsProgress,
  upsertCloudSavedCar,
} from './utils/cloudSync';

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
  const [showOnlineModal, setShowOnlineModal] = useState(false);
  const [onlineModalTab, setOnlineModalTab] = useState<OnlineModalTab>('public');
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomSnapshot | null>(null);
  const [onlinePlayerId, setOnlinePlayerId] = useState('');
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const onlinePlayerIdRef = useRef('');
  const onlineInMatchRef = useRef(false);
  const [showCustomStudio, setShowCustomStudio] = useState(false);
  const [showRingsModal, setShowRingsModal] = useState(false);
  const [showGalleryModal, setShowGalleryModal] = useState(false);
  const [galleryInitialTab, setGalleryInitialTab] = useState<'saved' | 'balls' | 'arenas' | 'community'>('saved');
  const [savedCars, setSavedCars] = useState<SavedCarDesign[]>(() => loadSavedCars());
  const [savedBalls, setSavedBalls] = useState<SavedCustomAsset[]>(() => loadSavedBalls());
  const [savedArenas, setSavedArenas] = useState<SavedCustomAsset[]>(() => loadSavedArenas());
  const [galleryItems, setGalleryItems] = useState<CommunityGalleryItem[]>(() => loadLocalGallery());
  const [ringsProgress, setRingsProgress] = useState<RingsProgress>(() => loadRingsProgress());
  const [scanReport, setScanReport] = useState<CarScanReport | null>(null);
  const [dedupNotice, setDedupNotice] = useState<string | null>(null);
  const [customAssets, setCustomAssets] = useState<Record<CustomAssetSlot, CustomAssetMeta | null>>(() => ({
    player_car: loadCustomAssetMeta('player_car'),
    bot_car: loadCustomAssetMeta('bot_car'),
    ball: loadCustomAssetMeta('ball'),
    arena: loadCustomAssetMeta('arena'),
  }));
  const [customErrors, setCustomErrors] = useState<Partial<Record<CustomAssetSlot, string | null>>>({});
  const [botSettings, setBotSettings] = useState<BotSettings>(() => loadBotSettings());
  const [stored3DFiles, setStored3DFiles] = useState<Stored3DFileMeta[]>(() => loadStored3DFiles());
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  const customCarName =
    customAssets.player_car?.customName || customAssets.player_car?.fileName || null;
  const customCarError = customErrors.player_car || null;

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  const buildOnlineProfile = (): OnlinePlayerProfile => ({
    name: stats.playerName || 'PLAYER',
    body: loadout.body,
    bluePrimary: loadout.bluePrimary,
    blueAccent: loadout.blueAccent,
    orangePrimary: loadout.orangePrimary,
    orangeAccent: loadout.orangeAccent,
  });

  const openOnline = (tab: OnlineModalTab = 'public') => {
    setOnlineError(null);
    setOnlineModalTab(tab);
    setShowOnlineModal(true);
  };

  useEffect(() => {
    const makeOnlineConfig = (room: OnlineRoomSnapshot): MatchConfig => ({
      playlist: room.mode === 'private' ? 'private_match' : 'casual_3v3',
      kind: 'match',
      title: room.mode === 'public' ? 'ONLINE PUBLIC' : `PRIVATE · ${room.code}`,
      teamSize: 3,
      difficulty: 'pro',
      noBots: true,
      durationSec: 180,
      arena: 'champions',
      mutator: 'standard',
      ranked: false,
    });

    const launchRoomMatch = (room: OnlineRoomSnapshot, playerId: string) => {
      onlineInMatchRef.current = true;
      setShowOnlineModal(false);
      setSummary(null);
      setScreen('playing');
      engineRef.current?.startOnlineMatch(room, playerId, makeOnlineConfig(room), (state) => {
        onlineClient.sendCarState(state);
      });
    };

    const unsub = onlineClient.onMessage((msg) => {
      if (msg.type === 'room:joined') {
        onlinePlayerIdRef.current = msg.playerId;
        setOnlinePlayerId(msg.playerId);
        setOnlineRoom(msg.room);
        setOnlineError(null);
        // Public server jumps straight into the match without waiting for a code!
        if (msg.room.mode === 'public' || msg.room.phase === 'countdown' || msg.room.phase === 'playing') {
          launchRoomMatch(msg.room, msg.playerId);
        }
      } else if (msg.type === 'room:state') {
        setOnlineRoom(msg.room);
        const activePlay = msg.room.phase === 'countdown' || msg.room.phase === 'playing' || msg.room.phase === 'goal';
        if (activePlay && !onlineInMatchRef.current && onlinePlayerIdRef.current) {
          launchRoomMatch(msg.room, onlinePlayerIdRef.current);
        } else if (onlineInMatchRef.current) {
          engineRef.current?.applyOnlineRoomState(msg.room);
          if (msg.room.phase === 'playing' && screenRef.current === 'postmatch') {
            setSummary(null);
            setScreen('playing');
          }
        }
      } else if (msg.type === 'room:goal') {
        setOnlineRoom(msg.room);
        if (onlineInMatchRef.current) {
          engineRef.current?.triggerOnlineGoal(msg.goal, msg.room);
        }
      } else if (msg.type === 'room:ended') {
        setOnlineRoom(msg.room);
        if (onlineInMatchRef.current) {
          const me = msg.room.players.find((p) => p.id === onlinePlayerIdRef.current);
          const myTeam = me?.team || 'blue';
          const won =
            myTeam === 'blue'
              ? msg.room.blueScore > msg.room.orangeScore
              : msg.room.orangeScore > msg.room.blueScore;
          setSummary({
            blueScore: msg.room.blueScore,
            orangeScore: msg.room.orangeScore,
            won,
            goalsScored: 0,
            savesMade: 0,
            shotsTaken: 0,
            xpEarned: won ? 220 : 120,
            creditsEarned: won ? 150 : 75,
            mmrDelta: 0,
            isTraining: false,
            matchTitle: msg.room.mode === 'public' ? 'ONLINE PUBLIC' : `PRIVATE · ${msg.room.code}`,
            config: makeOnlineConfig(msg.room),
          });
          setScreen('postmatch');
        }
      } else if (msg.type === 'room:left') {
        onlineInMatchRef.current = false;
        setOnlineRoom(null);
        engineRef.current?.stopOnlineMatch();
      } else if (msg.type === 'room:error') {
        setOnlineError(options.language === 'ar' ? msg.messageAr : msg.messageEn);
      }
    });

    return () => {
      unsub();
    };
  }, [options.language]);

  useEffect(() => {
    engineRef.current?.syncPartyShowcaseCars(onlineRoom?.players || [], onlinePlayerId);
  }, [onlineRoom, onlinePlayerId, screen]);

  // Mount persistent Three.js engine once
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new RocketLeagueEngine(mountRef.current, loadout, options, stats.playerName, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onMatchEnd: (res) => {
        setSummary(res);
        setScreen('postmatch');
        if (res.isRings && res.ringsLevel) {
          const nextRings = recordRingsCompletion(res.ringsLevel, res.ringsTimeSec || 0);
          setRingsProgress(nextRings);
          if (auth.currentUser?.uid) {
            void saveCloudRingsProgress(auth.currentUser.uid, nextRings).catch(() => {});
          }
        }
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

  // Test Firestore connectivity & track Firebase Google Auth readiness
  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const refreshCommunityGallery = async () => {
    setCloudSyncing(true);
    try {
      const cloudItems = await fetchCloudCommunityCars();
      setGalleryItems((prevLocal) => {
        const mergedMap = new Map<string, CommunityGalleryItem>();
        cloudItems.forEach((c) => mergedMap.set(c.id, c));
        prevLocal.forEach((l) => {
          if (!mergedMap.has(l.id)) mergedMap.set(l.id, l);
        });
        const merged = Array.from(mergedMap.values()).sort((a, b) => b.createdAt - a.createdAt);
        saveLocalGallery(merged);
        return merged;
      });
    } catch {
      // Keep offline cached gallery if unavailable
    } finally {
      setCloudSyncing(false);
    }
  };

  // Fetch public community gallery lazily in the background after initial load
  useEffect(() => {
    if (!authReady) return;
    const t = window.setTimeout(() => {
      void refreshCommunityGallery();
    }, 3500);
    return () => window.clearTimeout(t);
  }, [authReady]);

  // Sync user's private saved Garage cars & Rings progress upon sign-in
  useEffect(() => {
    const uid = authUser?.uid;
    if (!authReady || !uid) return;
    let active = true;
    (async () => {
      try {
        const cloudCars = await fetchCloudSavedCars(uid);
        if (active && cloudCars.length > 0) {
          setSavedCars((prevLocal) => {
            const byId = new Map<string, SavedCarDesign>();
            cloudCars.forEach((c) => byId.set(c.id, c));
            prevLocal.forEach((l) => {
              if (!byId.has(l.id)) byId.set(l.id, l);
            });
            const merged = Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
            saveSavedCars(merged);
            engineRef.current?.setSavedCars(merged);
            return merged;
          });
        }
      } catch {
        // Offline cache stays intact
      }
      try {
        const cloudRings = await fetchCloudRingsProgress(uid);
        if (active && cloudRings) {
          setRingsProgress((prev) => {
            const mergedCompleted: Record<number, number> = { ...prev.completedLevels };
            Object.entries(cloudRings.completedLevels).forEach(([k, v]) => {
              const lvl = Number(k);
              if (!Number.isFinite(lvl) || typeof v !== 'number') return;
              mergedCompleted[lvl] = mergedCompleted[lvl] ? Math.min(mergedCompleted[lvl], v) : v;
            });
            const merged: RingsProgress = {
              highestLevel: Math.max(prev.highestLevel, cloudRings.highestLevel),
              completedLevels: mergedCompleted,
            };
            try {
              localStorage.setItem('rl_rings_progress_v1', JSON.stringify(merged));
            } catch {
              // ignore
            }
            return merged;
          });
        }
      } catch {
        // Offline cache stays intact
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, authUser?.uid]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogleAccount();
    } catch {
      // Popup closed or blocked
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutAccount();
    } catch {
      // ignore
    }
  };

  const handleDeleteCommunityItem = (id: string) => {
    const next = galleryItems.filter((g) => g.id !== id);
    setGalleryItems(next);
    saveLocalGallery(next);
    if (authUser?.uid) {
      void deleteCloudCommunityCar(id).catch(() => {});
    }
  };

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
    const rep = engineRef.current?.getCustomCarScanReport() || null;
    if (rep) setScanReport(rep);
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
      const savedRes = await saveCustomAsset(slot, buffer, {
        fileName: file.name,
        customName: nextName,
        yawOffsetDeg: 0,
        scale,
        colorMode: existing?.colorMode || 'auto',
        meshOverrides: {},
      });
      const meta: CustomAssetMeta = {
        fileName: file.name,
        customName: nextName,
        yawOffsetDeg: 0,
        scale,
        fileHash: savedRes.hash,
        colorMode: existing?.colorMode || 'auto',
        meshOverrides: {},
        deduplicated: savedRes.deduplicated,
      };
      setCustomAssets((prev) => ({ ...prev, [slot]: meta }));
      setStored3DFiles(loadStored3DFiles());
      if (slot === 'player_car' || slot === 'bot_car') {
        void engineRef.current?.cacheCustomFileTemplate(savedRes.hash, buffer, file.name);
      }
      if (slot === 'player_car') {
        setScanReport(engineRef.current?.getCustomCarScanReport() || null);
      }
      setDedupNotice(
        savedRes.deduplicated
          ? options.language === 'ar'
            ? '♻️ هذا الملف محفوظ مسبقاً بدون إنترنت — لم يتم تكراره!'
            : '♻️ Identical file already saved offline — no duplicate stored!'
          : options.language === 'ar'
          ? '✓ تم حفظ الملف بدون إنترنت مرة واحدة (بصمة SHA-256 فريدة).'
          : '✓ Saved offline once using SHA-256 deduplication.'
      );
      setTimeout(() => setDedupNotice(null), 4000);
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
    if (slot === 'player_car') setScanReport(null);
    await clearCustomAsset(slot);
    await engineRef.current?.setCustomAsset(slot, null);
  };

  const handleChangeColorSettings = (
    slot: 'player_car' | 'bot_car',
    mode: CustomColorMode,
    meshOverrides?: Record<string, CarMeshRole>
  ) => {
    const updated = updateCustomAssetMeta(slot, {
      colorMode: mode,
      ...(meshOverrides ? { meshOverrides } : {}),
    });
    if (updated) {
      setCustomAssets((prev) => ({ ...prev, [slot]: updated }));
    }
    const report = engineRef.current?.setCustomColorSettings(slot, mode, meshOverrides) || null;
    if (slot === 'player_car') setScanReport(report);
  };

  const handleChangeBotSettings = (next: BotSettings) => {
    setBotSettings(next);
    saveBotSettings(next);
    engineRef.current?.setBotSettings(next);
  };

  const handleImportBotSlotFile = async (slotId: string, file: File) => {
    setCustomErrors((prev) => ({ ...prev, bot_car: null }));
    const parts = file.name.toLowerCase().split('.');
    const ext = parts.length > 1 ? parts[parts.length - 1] : '';
    const allowed: readonly string[] = SUPPORTED_3D_EXTENSIONS;
    if (!allowed.includes(ext)) {
      setCustomErrors((prev) => ({
        ...prev,
        bot_car: `Unsupported (.${ext || '?'}). Use: GLB, GLTF, FBX, OBJ, STL, DAE, PLY, 3MF, USDZ, AMF, WRL, VRML, VTK.`,
      }));
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const savedRes = await putDeduplicatedFile(buffer);
      const ok = await engineRef.current?.cacheCustomFileTemplate(savedRes.hash, buffer, file.name);
      if (!ok) {
        setCustomErrors((prev) => ({
          ...prev,
          bot_car: `Could not parse ${file.name}. Check that it is a valid 3D file.`,
        }));
        return;
      }
      const nextFiles = registerStored3DFile(savedRes.hash, file.name, savedRes.sizeBytes);
      setStored3DFiles(nextFiles);

      const currentSlots = botSettings.slots && botSettings.slots.length > 0 ? botSettings.slots : DEFAULT_BOT_SLOTS;
      const updatedSlots = currentSlots.map((s) =>
        s.slotId === slotId
          ? {
              ...s,
              customFileHash: savedRes.hash,
              customFileName: file.name,
              customYawDeg: 0,
              savedCarId: undefined,
              useSharedCustomBot: false,
            }
          : s
      );
      handleChangeBotSettings({ ...botSettings, slots: updatedSlots });
      setDedupNotice(
        savedRes.deduplicated
          ? options.language === 'ar'
            ? `♻️ تم تعيين "${file.name}" للروبوت (محفوظ مسبقاً بدون تكرار!)`
            : `♻️ Assigned "${file.name}" (already stored offline — no duplicate!)`
          : options.language === 'ar'
            ? `✓ تم حفظ وتعيين "${file.name}" للروبوت مرة واحدة بدون إنترنت.`
            : `✓ Saved & assigned "${file.name}" to bot offline (deduplicated).`
      );
      setTimeout(() => setDedupNotice(null), 4000);
    } catch {
      setCustomErrors((prev) => ({ ...prev, bot_car: 'Failed to import bot 3D file.' }));
    }
  };

  const handleStartRingsLevel = (level: number) => {
    setShowRingsModal(false);
    handleStartMatch({
      playlist: 'rings',
      kind: 'rings',
      title: options.language === 'ar' ? `مرحلة الحلقات · مستوى ${level}` : `RINGS · LEVEL ${level}`,
      teamSize: 1,
      difficulty: 'pro',
      durationSec: 0,
      arena: 'champions',
      mutator: 'standard',
      ranked: false,
      ringsLevel: level,
    });
  };

  const handleSaveCarDesign = (name: string, thumbnailDataUrl: string) => {
    const pMeta = customAssets.player_car;
    const design: SavedCarDesign = {
      id: `car_${Date.now()}`,
      name,
      thumbnailDataUrl,
      loadout: { ...loadout },
      customFileHash: pMeta?.fileHash,
      customFileName: pMeta?.fileName,
      yawOffsetDeg: pMeta?.yawOffsetDeg || 0,
      colorMode: pMeta?.colorMode || 'auto',
      meshOverrides: pMeta?.meshOverrides || {},
      authorName: stats.playerName || 'PLAYER 1',
      createdAt: Date.now(),
    };
    const next = [design, ...savedCars];
    setSavedCars(next);
    saveSavedCars(next);
    engineRef.current?.setSavedCars(next);
    engineRef.current?.playUiClick();
    if (authUser?.uid) {
      void upsertCloudSavedCar(authUser.uid, design).catch(() => {});
    }
  };

  const handleEquipSavedCar = async (car: SavedCarDesign) => {
    handleLoadoutChange(car.loadout);
    if (car.customFileHash) {
      const buf = await getDeduplicatedFile(car.customFileHash);
      if (buf) {
        await engineRef.current?.setCustomAsset(
          'player_car',
          buf,
          car.customFileName || 'car.glb',
          car.yawOffsetDeg,
          1,
          car.name
        );
        const rep = engineRef.current?.setCustomColorSettings(
          'player_car',
          car.colorMode,
          car.meshOverrides
        );
        setScanReport(rep || null);
        const nextMeta: CustomAssetMeta = {
          fileName: car.customFileName || 'car.glb',
          customName: car.name,
          yawOffsetDeg: car.yawOffsetDeg,
          scale: 1,
          fileHash: car.customFileHash,
          colorMode: car.colorMode,
          meshOverrides: car.meshOverrides,
        };
        updateCustomAssetMeta('player_car', nextMeta);
        setCustomAssets((prev) => ({ ...prev, player_car: nextMeta }));
      }
    } else {
      await engineRef.current?.setCustomAsset('player_car', null);
      setScanReport(null);
    }
  };

  const handleDeleteSavedCar = (id: string) => {
    const next = savedCars.filter((c) => c.id !== id);
    setSavedCars(next);
    saveSavedCars(next);
    engineRef.current?.setSavedCars(next);
    if (authUser?.uid) {
      void deleteCloudSavedCar(authUser.uid, id).catch(() => {});
    }
  };

  const handleUpdateSavedCar = (id: string, patch: { name?: string; thumbnailDataUrl?: string }) => {
    let updatedDesign: SavedCarDesign | null = null;
    const next = savedCars.map((c) => {
      if (c.id !== id) return c;
      updatedDesign = {
        ...c,
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.thumbnailDataUrl !== undefined ? { thumbnailDataUrl: patch.thumbnailDataUrl } : {}),
      };
      return updatedDesign;
    });
    setSavedCars(next);
    saveSavedCars(next);
    engineRef.current?.setSavedCars(next);
    if (updatedDesign && authUser?.uid) {
      void upsertCloudSavedCar(authUser.uid, updatedDesign).catch(() => {});
    }
  };

  const handleSaveBallAsset = (name: string, thumbnailDataUrl: string) => {
    const bMeta = customAssets.ball;
    if (!bMeta?.fileHash) return;
    const item: SavedCustomAsset = {
      id: `ball_${Date.now()}`,
      kind: 'ball',
      name,
      thumbnailDataUrl,
      fileHash: bMeta.fileHash,
      fileName: bMeta.fileName || 'ball.glb',
      yawOffsetDeg: bMeta.yawOffsetDeg || 0,
      scale: 1,
      createdAt: Date.now(),
    };
    const next = [item, ...savedBalls];
    setSavedBalls(next);
    saveSavedBalls(next);
    const updatedMeta = updateCustomAssetMeta('ball', { customName: name });
    if (updatedMeta) setCustomAssets((prev) => ({ ...prev, ball: updatedMeta }));
    engineRef.current?.setCustomAssetLabel('ball', name);
    engineRef.current?.playUiClick();
  };

  const handleEquipSavedBall = async (item: SavedCustomAsset) => {
    const buf = await getDeduplicatedFile(item.fileHash);
    if (!buf) return;
    await engineRef.current?.setCustomAsset('ball', buf, item.fileName, item.yawOffsetDeg, 1, item.name);
    const nextMeta: CustomAssetMeta = {
      fileName: item.fileName,
      customName: item.name,
      yawOffsetDeg: item.yawOffsetDeg,
      scale: 1,
      fileHash: item.fileHash,
    };
    updateCustomAssetMeta('ball', nextMeta);
    setCustomAssets((prev) => ({ ...prev, ball: nextMeta }));
  };

  const handleUpdateSavedBall = (id: string, patch: { name?: string; thumbnailDataUrl?: string }) => {
    const next = savedBalls.map((b) =>
      b.id === id
        ? {
            ...b,
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.thumbnailDataUrl !== undefined ? { thumbnailDataUrl: patch.thumbnailDataUrl } : {}),
          }
        : b
    );
    setSavedBalls(next);
    saveSavedBalls(next);
  };

  const handleDeleteSavedBall = (id: string) => {
    const next = savedBalls.filter((b) => b.id !== id);
    setSavedBalls(next);
    saveSavedBalls(next);
  };

  const handleSaveArenaAsset = (name: string, thumbnailDataUrl: string) => {
    const aMeta = customAssets.arena;
    if (!aMeta?.fileHash) return;
    const item: SavedCustomAsset = {
      id: `arena_${Date.now()}`,
      kind: 'arena',
      name,
      thumbnailDataUrl,
      fileHash: aMeta.fileHash,
      fileName: aMeta.fileName || 'arena.glb',
      yawOffsetDeg: aMeta.yawOffsetDeg || 0,
      scale: aMeta.scale || 1,
      createdAt: Date.now(),
    };
    const next = [item, ...savedArenas];
    setSavedArenas(next);
    saveSavedArenas(next);
    const updatedMeta = updateCustomAssetMeta('arena', { customName: name });
    if (updatedMeta) setCustomAssets((prev) => ({ ...prev, arena: updatedMeta }));
    engineRef.current?.setCustomAssetLabel('arena', name);
    engineRef.current?.playUiClick();
  };

  const handleEquipSavedArena = async (item: SavedCustomAsset) => {
    const buf = await getDeduplicatedFile(item.fileHash);
    if (!buf) return;
    await engineRef.current?.setCustomAsset(
      'arena',
      buf,
      item.fileName,
      item.yawOffsetDeg,
      item.scale || 1,
      item.name
    );
    const nextMeta: CustomAssetMeta = {
      fileName: item.fileName,
      customName: item.name,
      yawOffsetDeg: item.yawOffsetDeg,
      scale: item.scale || 1,
      fileHash: item.fileHash,
    };
    updateCustomAssetMeta('arena', nextMeta);
    setCustomAssets((prev) => ({ ...prev, arena: nextMeta }));
  };

  const handleUpdateSavedArena = (id: string, patch: { name?: string; thumbnailDataUrl?: string }) => {
    const next = savedArenas.map((a) =>
      a.id === id
        ? {
            ...a,
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.thumbnailDataUrl !== undefined ? { thumbnailDataUrl: patch.thumbnailDataUrl } : {}),
          }
        : a
    );
    setSavedArenas(next);
    saveSavedArenas(next);
  };

  const handleDeleteSavedArena = (id: string) => {
    const next = savedArenas.filter((a) => a.id !== id);
    setSavedArenas(next);
    saveSavedArenas(next);
  };

  const handlePublishCar = (car: SavedCarDesign) => {
    const shareCode = generateShareCode({
      name: car.name,
      loadout: car.loadout,
      colorMode: car.colorMode,
      yawOffsetDeg: car.yawOffsetDeg,
    });
    const item: CommunityGalleryItem = {
      id: `pub_${Date.now()}`,
      ownerId: authUser?.uid,
      name: car.name,
      authorName: car.authorName || stats.playerName || 'PLAYER 1',
      thumbnailDataUrl: car.thumbnailDataUrl,
      loadout: { ...car.loadout },
      customFileHash: car.customFileHash,
      customFileName: car.customFileName,
      yawOffsetDeg: car.yawOffsetDeg,
      colorMode: car.colorMode,
      meshOverrides: car.meshOverrides,
      shareCode,
      downloads: 1,
      createdAt: Date.now(),
    };
    const next = [item, ...galleryItems];
    setGalleryItems(next);
    saveLocalGallery(next);
    engineRef.current?.playUiClick();
    if (authUser?.uid) {
      void publishCloudCommunityCar(authUser.uid, item).catch(() => {});
    }
  };

  const handleDownloadGalleryItem = (item: CommunityGalleryItem) => {
    const design: SavedCarDesign = {
      id: `dl_${Date.now()}`,
      name: item.name,
      thumbnailDataUrl: item.thumbnailDataUrl,
      loadout: { ...item.loadout },
      customFileHash: item.customFileHash,
      customFileName: item.customFileName,
      yawOffsetDeg: item.yawOffsetDeg,
      colorMode: item.colorMode,
      meshOverrides: item.meshOverrides,
      authorName: item.authorName,
      createdAt: Date.now(),
    };
    const nextCars = [design, ...savedCars];
    setSavedCars(nextCars);
    saveSavedCars(nextCars);
    engineRef.current?.setSavedCars(nextCars);
    if (authUser?.uid) {
      void upsertCloudSavedCar(authUser.uid, design).catch(() => {});
      if (item.ownerId) {
        void incrementCloudCommunityDownloads(item.id).catch(() => {});
      }
    }
    const nextGal = galleryItems.map((g) =>
      g.id === item.id ? { ...g, downloads: g.downloads + 1 } : g
    );
    setGalleryItems(nextGal);
    saveLocalGallery(nextGal);
    void handleEquipSavedCar(design);
  };

  const handleImportShareCode = (code: string): boolean => {
    const parsed = parseShareCode(code);
    if (!parsed) return false;
    const design: SavedCarDesign = {
      id: `imp_${Date.now()}`,
      name: parsed.name,
      thumbnailDataUrl: engineRef.current?.captureCarThumbnail() || '',
      loadout: parsed.loadout,
      yawOffsetDeg: parsed.yawOffsetDeg,
      colorMode: parsed.colorMode,
      authorName: options.language === 'ar' ? 'مستورد' : 'Imported',
      createdAt: Date.now(),
    };
    const next = [design, ...savedCars];
    setSavedCars(next);
    saveSavedCars(next);
    engineRef.current?.setSavedCars(next);
    if (authUser?.uid) {
      void upsertCloudSavedCar(authUser.uid, design).catch(() => {});
    }
    void handleEquipSavedCar(design);
    return true;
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
      <OfflineIndicator language={options.language} />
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
          onOpenFriends={() => openOnline('friends')}
          onOpenRings={() => setShowRingsModal(true)}
          onOpenGallery={(tab = 'community') => {
            setGalleryInitialTab(tab);
            setShowGalleryModal(true);
          }}
          onOpenOnline={openOnline}
        />
      )}

      <Suspense fallback={null}>
      {screen === 'play' && (
        <PlayPanel
          stats={stats}
          options={options}
          onBack={() => navigate('menu')}
          onOpenTraining={() => navigate('training')}
          onStartMatch={handleStartMatch}
          onTogglePartyBot={handleTogglePartyBot}
          onOpenFriends={() => openOnline('friends')}
          onUpdateRegion={handleUpdateRegion}
          onSaveSeason={handleSaveSeason}
          onOpenRings={() => setShowRingsModal(true)}
          onOpenOnline={openOnline}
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
          onOpenFriends={() => openOnline('friends')}
        />
      )}

      {screen === 'club' && (
        <ClubPanel
          stats={stats}
          onBack={() => navigate('menu')}
          onSaveClub={handleSaveClub}
          onTogglePartyBot={handleTogglePartyBot}
          onOpenFriends={() => openOnline('friends')}
        />
      )}

      {screen === 'event' && (
        <EventPanel
          stats={stats}
          onBack={() => navigate('menu')}
          onStartMatch={handleStartMatch}
          onClaimRivalryReward={() => handleClaimChallenge('rivalry_4_reward', 500, 600)}
          onTogglePartyBot={handleTogglePartyBot}
          onOpenFriends={() => openOnline('friends')}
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
          onOpenFriends={() => openOnline('friends')}
          customCarName={customCarName}
          customCarError={customCarError}
          onImportCustomCar={handleImportCustomCar}
          onRotateCustomCar={handleRotateCustomCar}
          onResetCustomCar={handleResetCustomCar}
          onOpenStudio={() => {
            setScanReport(engineRef.current?.getCustomCarScanReport() || null);
            setShowCustomStudio(true);
          }}
          onOpenGallery={(tab = 'saved') => {
            setGalleryInitialTab(tab);
            setShowGalleryModal(true);
          }}
          savedCars={savedCars}
          onEquipSavedCar={handleEquipSavedCar}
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
            if (onlineInMatchRef.current) {
              onlineClient.restartMatch();
            } else {
              engineRef.current?.restartMatch();
            }
          }}
          onExitToMenu={() => {
            if (onlineInMatchRef.current) {
              onlineInMatchRef.current = false;
              onlineClient.leaveRoom();
              engineRef.current?.stopOnlineMatch();
              setOnlineRoom(null);
            }
            navigate('menu');
          }}
          onToggleBallCam={() => engineRef.current?.toggleBallCam()}
          onFlip={() => engineRef.current?.triggerFlip()}
          onFreePlayAction={(a) => engineRef.current?.triggerFreePlayAction(a)}
          onNextTournamentRound={handleNextTournamentRound}
          onNextRingsLevel={() => handleStartRingsLevel((summary?.ringsLevel || 1) + 1)}
          onInviteFriends={() => openOnline('friends')}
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

      {showOnlineModal && (
        <OnlineModal
          isAr={options.language === 'ar'}
          initialTab={onlineModalTab}
          playerName={stats.playerName || 'PLAYER'}
          authUser={authUser}
          room={onlineRoom}
          myPlayerId={onlinePlayerId}
          onlineError={onlineError}
          onClearError={() => setOnlineError(null)}
          onClose={() => setShowOnlineModal(false)}
          onSignIn={() => void handleSignIn()}
          onJoinPublic={() => onlineClient.joinPublic(buildOnlineProfile())}
          onCreatePrivate={() => onlineClient.createPrivate(buildOnlineProfile())}
          onJoinPrivate={(code) => onlineClient.joinPrivate(code, buildOnlineProfile())}
          onSwitchTeam={() => onlineClient.switchTeam()}
          onStartMatch={() => onlineClient.startMatch()}
          onLeaveRoom={() => {
            onlineInMatchRef.current = false;
            onlineClient.leaveRoom();
            engineRef.current?.stopOnlineMatch();
            setOnlineRoom(null);
          }}
        />
      )}

      {showCustomStudio && (
        <CustomAssetsModal
          language={options.language}
          loadout={loadout}
          assets={customAssets}
          errors={customErrors}
          botSettings={botSettings}
          savedCars={savedCars}
          savedBalls={savedBalls}
          savedArenas={savedArenas}
          stored3DFiles={stored3DFiles}
          scanReport={scanReport}
          dedupNotice={dedupNotice}
          onClose={() => setShowCustomStudio(false)}
          onChangeLoadout={handleLoadoutChange}
          onImportAsset={handleImportAsset}
          onImportBotSlotFile={handleImportBotSlotFile}
          onRenameAsset={handleRenameAsset}
          onRotateAsset={handleRotateAsset}
          onScaleArena={handleScaleArena}
          onResetAsset={handleResetAsset}
          onChangeBotSettings={handleChangeBotSettings}
          onChangeColorSettings={handleChangeColorSettings}
          onCapturePreview={(target) => engineRef.current?.captureSceneThumbnail(target) || ''}
          onSaveCarToGarage={handleSaveCarDesign}
          onSaveBallToGarage={handleSaveBallAsset}
          onSaveArenaToGarage={handleSaveArenaAsset}
          onEquipSavedBall={handleEquipSavedBall}
          onEquipSavedArena={handleEquipSavedArena}
          onUpdateSavedBall={handleUpdateSavedBall}
          onUpdateSavedArena={handleUpdateSavedArena}
          onDeleteSavedBall={handleDeleteSavedBall}
          onDeleteSavedArena={handleDeleteSavedArena}
        />
      )}

      {showRingsModal && (
        <RingsModal
          language={options.language}
          progress={ringsProgress}
          onClose={() => setShowRingsModal(false)}
          onStartLevel={handleStartRingsLevel}
        />
      )}

      {showGalleryModal && (
        <GalleryModal
          language={options.language}
          initialTab={galleryInitialTab}
          savedCars={savedCars}
          savedBalls={savedBalls}
          savedArenas={savedArenas}
          hasActiveBallFile={Boolean(customAssets.ball?.fileHash)}
          hasActiveArenaFile={Boolean(customAssets.arena?.fileHash)}
          activeBallName={customAssets.ball?.customName || customAssets.ball?.fileName || ''}
          activeArenaName={customAssets.arena?.customName || customAssets.arena?.fileName || ''}
          galleryItems={galleryItems}
          userEmail={authUser?.email || null}
          userUid={authUser?.uid || null}
          cloudSyncing={cloudSyncing}
          onClose={() => setShowGalleryModal(false)}
          onCaptureCurrentCar={() => engineRef.current?.captureCarThumbnail() || ''}
          onCapturePreview={(target) => engineRef.current?.captureSceneThumbnail(target) || ''}
          onSaveCarDesign={handleSaveCarDesign}
          onUpdateSavedCar={handleUpdateSavedCar}
          onEquipSavedCar={handleEquipSavedCar}
          onDeleteSavedCar={handleDeleteSavedCar}
          onSaveBallAsset={handleSaveBallAsset}
          onEquipSavedBall={handleEquipSavedBall}
          onUpdateSavedBall={handleUpdateSavedBall}
          onDeleteSavedBall={handleDeleteSavedBall}
          onSaveArenaAsset={handleSaveArenaAsset}
          onEquipSavedArena={handleEquipSavedArena}
          onUpdateSavedArena={handleUpdateSavedArena}
          onDeleteSavedArena={handleDeleteSavedArena}
          onPublishCar={handlePublishCar}
          onDownloadGalleryItem={handleDownloadGalleryItem}
          onImportShareCode={handleImportShareCode}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onRefreshCommunity={refreshCommunityGallery}
          onDeleteCommunityItem={handleDeleteCommunityItem}
        />
      )}
      </Suspense>
    </div>
  );
}
