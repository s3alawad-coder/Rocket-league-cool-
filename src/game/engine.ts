import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ARENAS, BOOSTS, FIELD, GOAL_EXPLOSIONS } from '../data/presets';
import {
  ArenaId,
  CarLoadout,
  GameOptions,
  HudState,
  MatchConfig,
  MatchSummary,
  Screen,
  TeamColor,
} from '../types';
import { BuiltArena, buildArena } from './arenaBuilder';
import { SoundEngine } from './audio';
import { CarVisualRig, buildBattleCar } from './carBuilder';
import {
  CarMeshRole,
  CarScanReport,
  CustomColorMode,
  applyCustomGlbToRig,
  parseCustomArenaModel,
  parseCustomBallModel,
  parseCustomGlb,
} from './customCarLoader';
import { RingsLevelData, generateRingsLevel } from './ringsLevels';
import {
  BotSettings,
  CustomAssetSlot,
  DEFAULT_BOT_SETTINGS,
  SavedCarDesign,
  getDeduplicatedFile,
  loadBotSettings,
  loadCustomAsset,
  loadSavedCars,
} from '../utils/customModelStore';
import {
  ClientCarStatePayload,
  OnlineCarSnapshot,
  OnlineGoalEvent,
  OnlineRoomSnapshot,
} from '../online/types';
import { createBallTexture, createContactShadowTexture } from './textures';

interface CarEntity {
  id: string;
  slotId?: string;
  botIdx?: number;
  name: string;
  isPlayer: boolean;
  team: TeamColor;
  rig: CarVisualRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number; // 0 = facing -Z
  angularVel: number;
  steerVisual: number;
  onGround: boolean;
  hasDoubleJump: boolean;
  flipTimer: number;
  flipDirX: number;
  flipDirZ: number;
  flipVisualPitch: number;
  flipVisualRoll: number;
  airPitch: number; // + = nose UP, - = nose DOWN (radians)
  airRoll: number; // smooth visual banking roll in air
  prevPos: THREE.Vector3;
  boost: number; // 0..100
  boosting: boolean;
  wheelSpin: number;
  aiRole: 'attacker' | 'defender';
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  active: boolean;
}

export interface VirtualControls {
  throttle: number; // -1..1
  steer: number; // -1..1
  boost: boolean;
  jump: boolean;
  drift: boolean;
  pitchUp?: boolean;
  pitchDown?: boolean;
  airPitchInput?: number; // -1..1 direct analog nose pitch (+ = UP, - = DOWN)
  analogActive?: boolean;
  airRoll?: boolean; // Free Air Roll (hold + steer to barrel roll!)
  airRollLeft?: boolean;
  airRollRight?: boolean;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLook = new THREE.Vector3();

const BOT_NAMES = ['Maverick', 'Viper', 'Falcon', 'Sundown', 'Iceman', 'Hollywood', 'Racer', 'Tex'];

export class RocketLeagueEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAniso: number;
  private sound = new SoundEngine();

  private arenaId: ArenaId = 'champions';
  private customGlbTemplate: THREE.Group | null = null;
  private customGlbYawDeg = 0;
  private customGlbColorMode: CustomColorMode = 'auto';
  private customGlbMeshOverrides: Record<string, CarMeshRole> = {};
  private lastCarScanReport: CarScanReport | null = null;
  private customBotTemplate: THREE.Group | null = null;
  private customBotYawDeg = 0;
  private customBotColorMode: CustomColorMode = 'auto';
  private customBotMeshOverrides: Record<string, CarMeshRole> = {};
  private customBallTemplate: THREE.Group | null = null;
  private customArenaTemplate: THREE.Group | null = null;
  private customArenaNode: THREE.Group | null = null;
  private customArenaYawDeg = 0;
  private customArenaScale = 1;
  private customArenaName = '';
  private customBallName = '';
  private botSettings: BotSettings = { ...DEFAULT_BOT_SETTINGS, names: [...DEFAULT_BOT_SETTINGS.names] };
  private savedCars: SavedCarDesign[] = [];
  private hashTemplateCache = new Map<string, THREE.Group>();
  private loadingTemplateHashes = new Set<string>();
  // Rings 100-level state
  private ringsGroup: THREE.Group | null = null;
  private ringsData: RingsLevelData | null = null;
  private ringsMeshes: THREE.Mesh[] = [];
  private ringsBeacon: THREE.Mesh | null = null;
  private ringsCurrentIdx = 0;
  private ringsTimer = 0;
  private ringsCheckpoint = new THREE.Vector3(0, 0, 4);
  private ringsCheckpointYaw = 0;
  private ringsCheckpointAir = false;
  private ringsHoverTimer = 0;
  private ringsPads: { x: number; y: number; z: number; halfW: number; halfL: number }[] = [];
  private arena: BuiltArena;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private ballMesh: THREE.Mesh;
  private ballTex: THREE.CanvasTexture | null = null;
  private ballIndicator: THREE.Mesh;
  private ballRing: THREE.Mesh;
  private ballPos = new THREE.Vector3(0, FIELD.BALL_RADIUS, 0);
  private ballVel = new THREE.Vector3();
  private ballSpin = new THREE.Vector3();
  private lastTouchedTeam: TeamColor = 'blue';
  private lastTouchedName = 'PLAYER 1';
  private playerTouches = 0;
  private playerSaves = 0;
  private playerGoals = 0;

  private heroRig: CarVisualRig;
  private cars: CarEntity[] = [];
  private loadout: CarLoadout;
  private options: GameOptions;
  private playerName = 'PLAYER 1';

  private screen: Screen = 'menu';
  private matchConfig: MatchConfig | null = null;
  private blueScore = 0;
  private orangeScore = 0;
  private timeRemaining = 300;
  private isOvertime = false;
  private countdown = 0;
  private countdownAccum = 0;
  private goFlash = 0;
  private goalPauseTimer = 0;
  private goalBanner: HudState['goalBanner'] = null;
  private ballCam = true;
  private shakeIntensity = 0;
  private rumbleTimer = 0;
  private rumbleName = 'Power Punch';

  // Training tracking
  private trainingShotIdx = 0;
  private trainingMade = 0;
  private trainingShotTimer = 0;
  private trainingStatus: 'active' | 'success' | 'fail' = 'active';
  private trainingResetDelay = 0;
  private trainingBallSaved = false;

  // Online multiplayer state
  private onlineMode = false;
  private onlineMyId = '';
  private onlineTeam: TeamColor = 'blue';
  private onlineRoomCode = '';
  private onlineRoomMode: 'public' | 'private' = 'public';
  private onlinePlayerCount = 0;
  private onlineLastPhase: OnlineRoomSnapshot['phase'] = 'waiting';
  private onlineSendAccum = 0;
  private onOnlineCarUpdate: ((state: ClientCarStatePayload) => void) | null = null;
  private onlineBallTarget = new THREE.Vector3(0, FIELD.BALL_RADIUS, 0);
  private onlineBallVelTarget = new THREE.Vector3();
  private remoteCars = new Map<
    string,
    {
      entity: CarEntity;
      nameSprite: THREE.Sprite;
      targetPos: THREE.Vector3;
      targetYaw: number;
      targetPitch: number;
      targetRoll: number;
      targetBoosting: boolean;
      targetVel: THREE.Vector3;
    }
  >();
  private partyShowcaseCars = new Map<
    string,
    {
      rig: CarVisualRig;
      nameSprite: THREE.Sprite;
      sig: string;
      basePos: THREE.Vector3;
      yaw: number;
    }
  >();
  private heroNameSprite: THREE.Sprite | null = null;
  private heroNameSig = '';

  // Input state
  private keys = new Set<string>();
  private jumpEdge = false;
  private virtual: VirtualControls = {
    throttle: 0,
    steer: 0,
    boost: false,
    jump: false,
    drift: false,
  };
  private pointerBoost = false;

  // Camera orbit for Menu / Garage
  private orbitYaw = 0.62;
  private orbitPitch = 0.22;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private camCurrentPos = new THREE.Vector3(7, 4, 9);
  private camCurrentLook = new THREE.Vector3(0, 1.2, 0);

  // Particle pool
  private particles: Particle[] = [];
  private particleGeo: THREE.SphereGeometry;

  // Loop
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private disposed = false;

  // Callbacks
  private onHudUpdate: (hud: HudState) => void;
  private onMatchEnd: (summary: MatchSummary) => void;
  private onPauseRequest: () => void;

  constructor(
    container: HTMLElement,
    initialLoadout: CarLoadout,
    initialOptions: GameOptions,
    playerName: string,
    callbacks: {
      onHudUpdate: (hud: HudState) => void;
      onMatchEnd: (summary: MatchSummary) => void;
      onPauseRequest: () => void;
    }
  ) {
    this.container = container;
    this.loadout = { ...initialLoadout };
    this.options = { ...initialOptions };
    this.playerName = playerName;
    this.ballCam = initialOptions.ballCamDefault;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onMatchEnd = callbacks.onMatchEnd;
    this.onPauseRequest = callbacks.onPauseRequest;
    this.sound.setVolume(initialOptions.volume, initialOptions.muted);

    // Software WebGL guard per Three.js guidelines
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    const arenaCfg = ARENAS.find((a) => a.id === this.arenaId) || ARENAS[0];
    this.scene.background = new THREE.Color(arenaCfg.skyHorizon);
    this.scene.fog = new THREE.FogExp2(arenaCfg.fog, 0.0042);

    // Studio RoomEnvironment reflection map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.3,
      450
    );

    // Balanced 3-point stadium lighting (tuned for clean green Champions Field!)
    this.hemiLight = new THREE.HemisphereLight('#93c5fd', '#142f25', 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffecc7', 2.25);
    this.keyLight.position.set(36, 56, 38);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 160;
    const d = 56;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#60a5fa', 1.15);
    this.rimLight.position.set(-40, 26, -42);
    this.scene.add(this.rimLight);

    // Build initial arena
    this.arena = buildArena(this.arenaId, this.maxAniso, this.isSoftwareGl);
    this.scene.add(this.arena.group);

    // Soccer ball
    this.ballTex = createBallTexture(false, this.maxAniso);
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(FIELD.BALL_RADIUS, 28, 22),
      new THREE.MeshStandardMaterial({
        map: this.ballTex,
        metalness: 0.45,
        roughness: 0.3,
      })
    );
    this.ballMesh.castShadow = true;
    this.ballMesh.receiveShadow = true;
    this.scene.add(this.ballMesh);

    // Ball ground contact shadow + ring indicator for crisp aerial judgment
    this.ballIndicator = new THREE.Mesh(
      new THREE.PlaneGeometry(FIELD.BALL_RADIUS * 2.4, FIELD.BALL_RADIUS * 2.4),
      new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    this.ballIndicator.rotation.x = -Math.PI / 2;
    this.ballIndicator.position.y = 0.05;
    this.scene.add(this.ballIndicator);

    this.ballRing = new THREE.Mesh(
      new THREE.RingGeometry(FIELD.BALL_RADIUS * 0.85, FIELD.BALL_RADIUS * 1.05, 28),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ballRing.rotation.x = -Math.PI / 2;
    this.ballRing.position.y = 0.07;
    this.scene.add(this.ballRing);

    // Showcase hero car for Menu & Garage (framed center-stage matching IMG_1200)
    this.heroRig = buildBattleCar(this.loadout, this.loadout.previewTeam, this.maxAniso, {
      isHero: true,
      disablePointLight: this.isSoftwareGl,
    });
    this.heroRig.root.position.set(0.55, 0, 1.5);
    this.heroRig.root.rotation.y = 0.72;
    for (const fp of this.heroRig.frontWheelSteer) fp.rotation.y = 0.28;
    this.orbitYaw = 0.42;
    this.orbitPitch = 0.16;
    this.scene.add(this.heroRig.root);

    // Restore bot settings, saved garage cars & any user-imported 3D assets from IndexedDB
    this.botSettings = loadBotSettings();
    this.savedCars = loadSavedCars();
    const restoreAllAssets = async () => {
      if (this.disposed) return;
      const slots: CustomAssetSlot[] = ['player_car', 'bot_car', 'ball', 'arena'];
      for (const slot of slots) {
        if (this.disposed) return;
        try {
          const saved = await loadCustomAsset(slot);
          if (!saved || this.disposed) continue;
          if (slot === 'player_car') {
            this.customGlbYawDeg = saved.meta.yawOffsetDeg || 0;
            this.customGlbColorMode = saved.meta.colorMode || 'auto';
            this.customGlbMeshOverrides = saved.meta.meshOverrides || {};
            this.customGlbTemplate = await parseCustomGlb(saved.buffer, saved.meta.fileName);
            if (saved.meta.fileHash) {
              this.hashTemplateCache.set(saved.meta.fileHash, this.customGlbTemplate);
            }
            this.applyCustomModelToActiveCars();
          } else if (slot === 'bot_car') {
            this.customBotYawDeg = saved.meta.yawOffsetDeg || 0;
            this.customBotColorMode = saved.meta.colorMode || 'auto';
            this.customBotMeshOverrides = saved.meta.meshOverrides || {};
            this.customBotTemplate = await parseCustomGlb(saved.buffer, saved.meta.fileName, '#38bdf8');
            if (saved.meta.fileHash) {
              this.hashTemplateCache.set(saved.meta.fileHash, this.customBotTemplate);
            }
            this.applyCustomModelToActiveCars();
          } else if (slot === 'ball') {
            this.customBallName = saved.meta.customName || '';
            this.customBallTemplate = await parseCustomBallModel(
              saved.buffer,
              saved.meta.fileName,
              FIELD.BALL_RADIUS
            );
            this.applyCustomBall();
          } else if (slot === 'arena') {
            this.customArenaYawDeg = saved.meta.yawOffsetDeg || 0;
            this.customArenaScale = saved.meta.scale || 1;
            this.customArenaName = saved.meta.customName || '';
            this.customArenaTemplate = await parseCustomArenaModel(saved.buffer, saved.meta.fileName);
            this.applyCustomArena();
          }
        } catch {
          // ignore invalid saved model
        }
      }
      // Also preload any custom 3D files referenced by individual bot slots or saved cars
      await this.ensureBotTemplatesLoaded();
    };
    window.setTimeout(() => {
      if (!this.disposed) void restoreAllAssets();
    }, 350);

    // Pooled particle meshes
    this.particleGeo = new THREE.SphereGeometry(0.45, 7, 6);
    const poolSize = this.isSoftwareGl ? 65 : 140;
    for (let i = 0; i < poolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ff9d00',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.5,
        startScale: 1,
        active: false,
      });
    }

    // Bind events
    this.bindEvents();

    // Position ball gracefully behind car in menu showcase
    this.ballPos.set(-5.2, FIELD.BALL_RADIUS, -5.5);
    this.ballMesh.position.copy(this.ballPos);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.tick();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleContextMenu = (e: MouseEvent) => {
    if (this.screen === 'playing') {
      e.preventDefault();
      this.toggleBallCam();
    }
  };

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.sound.unlock();
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (this.screen === 'playing') e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.screen === 'playing' || this.screen === 'paused') {
        this.onPauseRequest();
        return;
      }
    }

    if (this.screen === 'playing') {
      if (code === 'Space' && !this.keys.has('Space')) {
        this.jumpEdge = true;
      }
      if ((code === 'KeyY' || code === 'KeyC') && !this.keys.has(code)) {
        this.toggleBallCam();
      }
      if (code === 'KeyR' && !this.keys.has(code)) {
        if (this.matchConfig?.kind === 'training') {
          this.loadTrainingShot(this.trainingShotIdx);
        } else if (this.matchConfig?.kind === 'rings') {
          this.respawnAtRingsCheckpoint();
        } else if (this.matchConfig?.kind === 'freeplay') {
          this.resetKickoff(true);
        }
      }
      if (this.matchConfig?.kind === 'freeplay') {
        if (code === 'Digit1') this.freePlayCommand('pass');
        if (code === 'Digit2') this.freePlayCommand('pop');
        if (code === 'Digit3') this.freePlayCommand('shoot');
      }
      if (code === 'KeyE' && this.matchConfig?.mutator === 'rumble' && this.rumbleTimer <= 0) {
        this.triggerRumblePower();
      }
    }

    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    if (this.screen === 'playing') {
      if (e.button === 0) this.pointerBoost = true;
      return;
    }
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.orbitYaw -= dx * 0.0075;
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.005, 0.08, 0.72);
  };

  private handlePointerUp = () => {
    this.isDragging = false;
    this.pointerBoost = false;
  };

  public setVirtualControls(v: VirtualControls): void {
    if (v.jump && !this.virtual.jump) {
      this.jumpEdge = true;
    }
    this.virtual = v;
  }

  public playUiClick(): void {
    this.sound.unlock();
    this.sound.playUiClick();
  }

  public toggleBallCam(): void {
    this.ballCam = !this.ballCam;
    this.sound.playUiClick();
    this.emitHud();
  }

  public triggerFlip(): void {
    this.sound.unlock();
    const car = this.cars.find((c) => c.isPlayer);
    if (!car || car.flipTimer > 0) return;
    if (!car.onGround && !car.hasDoubleJump) return;

    const kFwd = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const kBack = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const kLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const kRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    const steer = kLeft - kRight || this.virtual.steer;
    const rawThrottle = kFwd - kBack || this.virtual.throttle;
    const flipZ = Math.abs(rawThrottle) > 0.15 ? rawThrottle : Math.abs(steer) > 0.2 ? 0 : 1;

    const fx = -Math.sin(car.yaw);
    const fz = -Math.cos(car.yaw);
    const rx = Math.cos(car.yaw);
    const rz = -Math.sin(car.yaw);

    if (car.onGround) {
      car.onGround = false;
      car.vel.y = 7.4;
      car.hasDoubleJump = false;
    } else {
      car.hasDoubleJump = false;
      car.vel.y = Math.max(car.vel.y * 0.25, 3.8);
    }
    car.flipTimer = 0.42;
    car.flipDirX = steer;
    car.flipDirZ = flipZ;
    car.vel.x += fx * (flipZ * 17.5) + rx * (-steer * 14);
    car.vel.z += fz * (flipZ * 17.5) + rz * (-steer * 14);
    this.spawnBurst(car.pos, '#38bdf8', 10, 10);
    this.sound.playJump(true);
  }

  public triggerFreePlayAction(action: 'pass' | 'pop' | 'shoot' | 'reset'): void {
    this.sound.unlock();
    if (action === 'reset') {
      if (this.matchConfig?.kind === 'rings') this.respawnAtRingsCheckpoint();
      else this.resetKickoff(true);
    } else {
      this.freePlayCommand(action);
    }
  }

  public setScreen(screen: Screen): void {
    this.screen = screen;
    if (screen === 'menu' || screen === 'play' || screen === 'training' || screen === 'garage' || screen === 'shop' || screen === 'pass' || screen === 'career' || screen === 'options' || screen === 'club' || screen === 'event') {
      this.clearRingsCourse();
      this.clearMatchCars();
      this.onlineMode = false;
      this.onOnlineCarUpdate = null;
      this.swapArena('champions');
      this.arena.group.visible = !this.customArenaNode;
      if (this.customArenaNode) this.customArenaNode.visible = true;
      this.heroRig.root.visible = true;
      this.heroRig.root.position.set(0.55, 0, 1.5);
      this.heroRig.root.rotation.set(0, 0.72, 0);
      this.heroRig.bodyGroup.rotation.set(0, 0, 0);
      // Slight aggressive front wheel pose like RL main menu
      for (const fp of this.heroRig.frontWheelSteer) fp.rotation.y = 0.28;
      this.ballPos.set(-4.4, FIELD.BALL_RADIUS, -5.8);
      this.ballVel.set(0, 0, 0);
      this.ballMesh.visible = screen !== 'garage' && screen !== 'shop';
      this.ballIndicator.visible = screen !== 'garage' && screen !== 'shop';
      this.ballRing.visible = screen !== 'garage' && screen !== 'shop';
      this.sound.updateContinuous(0, false, false);
      if (screen === 'garage' || screen === 'shop') {
        this.orbitYaw = 0.68;
        this.orbitPitch = 0.2;
      } else {
        this.orbitYaw = 0.42;
        this.orbitPitch = 0.16;
      }
      this.setBallPuckMode(false);
    }
  }

  public setLoadout(loadout: CarLoadout): void {
    this.loadout = { ...loadout };
    this.rebuildHeroCar();
  }

  public setPlayerName(name: string): void {
    this.playerName = name;
  }

  public setOptions(options: GameOptions): void {
    this.options = { ...options };
    this.sound.setVolume(options.volume, options.muted);
  }

  private getTeamColors(team: TeamColor, src: CarLoadout = this.loadout): { primaryHex: string; accentHex: string } {
    return team === 'blue'
      ? { primaryHex: src.bluePrimary, accentHex: src.blueAccent }
      : { primaryHex: src.orangePrimary, accentHex: src.orangeAccent };
  }

  private rebuildHeroCar(): void {
    const pos = this.heroRig.root.position.clone();
    const rot = this.heroRig.root.rotation.clone();
    this.scene.remove(this.heroRig.root);
    this.heroRig.dispose();
    this.heroRig = buildBattleCar(this.loadout, this.loadout.previewTeam, this.maxAniso, {
      isHero: true,
      disablePointLight: this.isSoftwareGl,
    });
    this.heroRig.root.position.copy(pos);
    this.heroRig.root.rotation.copy(rot);
    this.heroRig.root.visible = this.screen !== 'playing' && this.screen !== 'paused';
    const colors = this.getTeamColors(this.loadout.previewTeam);
    this.lastCarScanReport = applyCustomGlbToRig(
      this.heroRig,
      this.customGlbTemplate,
      this.customGlbYawDeg,
      {
        ...colors,
        mode: this.customGlbColorMode,
        meshOverrides: this.customGlbMeshOverrides,
      }
    );
    this.scene.add(this.heroRig.root);
  }

  private resolveBotVisual(slotId: string, team: TeamColor, idx: number) {
    const botNames = this.botSettings.names.length > 0 ? this.botSettings.names : BOT_NAMES;
    const slots = this.botSettings.slots || [];
    const pickBotBody = (bi: number): CarLoadout['body'] => {
      if (this.botSettings.bodyMode !== 'mixed') return this.botSettings.bodyMode;
      return bi === 0 ? 'octane' : bi === 1 ? 'dominus' : 'fennec';
    };

    const slotCfg = slots.find((s) => s.slotId === slotId);
    const savedDesign = slotCfg?.savedCarId
      ? this.savedCars.find((sc) => sc.id === slotCfg.savedCarId)
      : undefined;
    const baseLoadout: CarLoadout = savedDesign
      ? { ...savedDesign.loadout }
      : {
          ...this.loadout,
          body: slotCfg?.body || pickBotBody(idx),
          topper: 'none',
          decal: team === 'blue' ? 'stripes' : idx % 2 === 0 ? 'flames' : 'tech',
        };

    let customTpl: THREE.Group | null = null;
    let customYaw = 0;
    let customMode: CustomColorMode = this.customBotColorMode;
    let customOverrides = this.customBotMeshOverrides;

    if (slotCfg?.customFileHash) {
      // 1. Directly selected 3D file for this specific bot
      customTpl = this.hashTemplateCache.get(slotCfg.customFileHash) || null;
      customYaw = slotCfg.customYawDeg ?? 0;
    } else if (savedDesign) {
      // 2. Saved Garage Car design (with its own 3D file if attached)
      customTpl =
        savedDesign.customFileHash && this.hashTemplateCache.has(savedDesign.customFileHash)
          ? this.hashTemplateCache.get(savedDesign.customFileHash) || null
          : null;
      customYaw = savedDesign.yawOffsetDeg;
      customMode = savedDesign.colorMode;
      customOverrides = savedDesign.meshOverrides || {};
    } else if (
      this.customBotTemplate &&
      (slotCfg?.useSharedCustomBot === true || slotCfg?.useSharedCustomBot !== false)
    ) {
      // 3. Shared default custom bot 3D file (applies to every bot not explicitly forced to stock)
      customTpl = this.customBotTemplate;
      customYaw = this.customBotYawDeg;
    }

    const name =
      slotCfg?.name ||
      botNames[(team === 'blue' ? idx : idx + 3) % botNames.length] ||
      BOT_NAMES[idx % BOT_NAMES.length];

    return { baseLoadout, name, customTpl, customYaw, customMode, customOverrides };
  }

  private async ensureBotTemplatesLoaded(): Promise<void> {
    if (this.disposed) return;
    const needed = new Map<string, string>();
    for (const s of this.botSettings.slots || []) {
      if (s.customFileHash && !this.hashTemplateCache.has(s.customFileHash)) {
        needed.set(s.customFileHash, s.customFileName || 'car.glb');
      }
    }
    for (const sc of this.savedCars) {
      if (sc.customFileHash && !this.hashTemplateCache.has(sc.customFileHash)) {
        needed.set(sc.customFileHash, sc.customFileName || 'car.glb');
      }
    }
    if (needed.size === 0) return;

    const loads: Promise<boolean>[] = [];
    for (const [hash, fileName] of needed.entries()) {
      if (this.loadingTemplateHashes.has(hash)) continue;
      this.loadingTemplateHashes.add(hash);
      loads.push(
        getDeduplicatedFile(hash)
          .then((buf) => (buf ? parseCustomGlb(buf, fileName) : null))
          .then((tpl) => {
            if (tpl && !this.disposed) {
              this.hashTemplateCache.set(hash, tpl);
              return true;
            }
            return false;
          })
          .catch(() => false)
          .finally(() => {
            this.loadingTemplateHashes.delete(hash);
          })
      );
    }
    if (loads.length === 0) return;
    const results = await Promise.all(loads);
    if (!this.disposed && results.some(Boolean)) {
      this.applyCustomModelToActiveCars();
    }
  }

  private applyCustomModelToActiveCars(): void {
    const heroColors = this.getTeamColors(this.loadout.previewTeam);
    this.lastCarScanReport = applyCustomGlbToRig(
      this.heroRig,
      this.customGlbTemplate,
      this.customGlbYawDeg,
      {
        ...heroColors,
        mode: this.customGlbColorMode,
        meshOverrides: this.customGlbMeshOverrides,
      }
    );
    let botFallbackIdx = 0;
    for (const c of this.cars) {
      const colors = this.getTeamColors(c.team);
      if (c.isPlayer) {
        applyCustomGlbToRig(c.rig, this.customGlbTemplate, this.customGlbYawDeg, {
          ...colors,
          mode: this.customGlbColorMode,
          meshOverrides: this.customGlbMeshOverrides,
        });
      } else if (!c.id.startsWith('remote_')) {
        const slotId = c.slotId || c.id.replace('_bot_', '_');
        const idx = c.botIdx ?? botFallbackIdx++;
        const resolved = this.resolveBotVisual(slotId, c.team, idx);
        c.name = resolved.name;
        applyCustomGlbToRig(c.rig, resolved.customTpl, resolved.customYaw, {
          ...colors,
          mode: resolved.customMode,
          meshOverrides: resolved.customOverrides,
        });
      }
    }
  }

  public getCustomCarScanReport(): CarScanReport | null {
    return this.lastCarScanReport;
  }

  public setCustomColorSettings(
    slot: 'player_car' | 'bot_car',
    mode: CustomColorMode,
    meshOverrides?: Record<string, CarMeshRole>
  ): CarScanReport | null {
    if (slot === 'player_car') {
      this.customGlbColorMode = mode;
      if (meshOverrides) this.customGlbMeshOverrides = { ...meshOverrides };
    } else {
      this.customBotColorMode = mode;
      if (meshOverrides) this.customBotMeshOverrides = { ...meshOverrides };
    }
    this.applyCustomModelToActiveCars();
    return this.lastCarScanReport;
  }

  public setSavedCars(cars: SavedCarDesign[]): void {
    this.savedCars = [...cars];
    void this.ensureBotTemplatesLoaded();
  }

  public preloadStored3DFiles(files: { hash: string; fileName: string }[]): void {
    const loads: Promise<boolean>[] = [];
    for (const f of files) {
      if (f.hash && !this.hashTemplateCache.has(f.hash) && !this.loadingTemplateHashes.has(f.hash)) {
        this.loadingTemplateHashes.add(f.hash);
        loads.push(
          getDeduplicatedFile(f.hash)
            .then((buf) => (buf ? parseCustomGlb(buf, f.fileName || 'car.glb') : null))
            .then((tpl) => {
              if (tpl && !this.disposed) {
                this.hashTemplateCache.set(f.hash, tpl);
                return true;
              }
              return false;
            })
            .catch(() => false)
            .finally(() => {
              this.loadingTemplateHashes.delete(f.hash);
            })
        );
      }
    }
    if (loads.length > 0) {
      void Promise.all(loads).then((res) => {
        if (!this.disposed && res.some(Boolean)) {
          this.applyCustomModelToActiveCars();
        }
      });
    }
  }

  public async cacheCustomFileTemplate(
    hash: string,
    buffer: ArrayBuffer,
    fileName: string
  ): Promise<boolean> {
    try {
      const tpl = await parseCustomGlb(buffer, fileName);
      this.hashTemplateCache.set(hash, tpl);
      this.applyCustomModelToActiveCars();
      this.sound.playUiClick();
      return true;
    } catch {
      return false;
    }
  }

  public captureCarThumbnail(): string {
    return this.captureSceneThumbnail('car');
  }

  public captureSceneThumbnail(target: 'car' | 'ball' | 'arena' = 'car'): string {
    try {
      const prevCarVisible = this.heroRig.root.visible;
      if (target === 'arena') {
        this.heroRig.root.visible = false;
      } else if (target === 'car') {
        this.heroRig.root.visible = true;
      }
      this.renderer.render(this.scene, this.camera);
      const src = this.renderer.domElement;
      const out = document.createElement('canvas');
      out.width = 320;
      out.height = 180;
      const ctx = out.getContext('2d');
      this.heroRig.root.visible = prevCarVisible;
      if (!ctx) return '';
      ctx.drawImage(src, 0, 0, out.width, out.height);
      return out.toDataURL('image/jpeg', 0.72);
    } catch {
      return '';
    }
  }

  private applyCustomBall(): void {
    const existing = this.ballMesh.getObjectByName('__custom_3d_ball__');
    if (existing) {
      this.ballMesh.remove(existing);
    }
    const mat = this.ballMesh.material as THREE.MeshStandardMaterial;
    const isPuck = this.matchConfig?.mutator === 'snowday' && this.screen === 'playing';
    if (this.customBallTemplate && !isPuck) {
      mat.transparent = true;
      mat.opacity = 0;
      mat.depthWrite = false;
      mat.needsUpdate = true;
      this.ballMesh.castShadow = false;
      const clone = this.customBallTemplate.clone(true);
      this.ballMesh.add(clone);
    } else {
      mat.transparent = false;
      mat.opacity = 1;
      mat.depthWrite = true;
      mat.needsUpdate = true;
      this.ballMesh.castShadow = true;
    }
  }

  private applyCustomArena(): void {
    if (this.customArenaNode) {
      this.scene.remove(this.customArenaNode);
      this.customArenaNode = null;
    }
    if (this.customArenaTemplate) {
      const node = this.customArenaTemplate.clone(true);
      node.rotation.y = THREE.MathUtils.degToRad(this.customArenaYawDeg);
      node.scale.setScalar(this.customArenaScale || 1);
      this.customArenaNode = node;
      this.scene.add(node);
      this.arena.group.visible = false;
    } else {
      this.arena.group.visible = true;
    }
  }

  public async setCustomAsset(
    slot: CustomAssetSlot,
    buffer: ArrayBuffer | null,
    fileName = 'model.glb',
    yawOffsetDeg = 0,
    scale = 1,
    customName = ''
  ): Promise<boolean> {
    if (!buffer) {
      if (slot === 'player_car') {
        this.customGlbTemplate = null;
        this.customGlbYawDeg = 0;
        this.applyCustomModelToActiveCars();
      } else if (slot === 'bot_car') {
        this.customBotTemplate = null;
        this.customBotYawDeg = 0;
        this.applyCustomModelToActiveCars();
      } else if (slot === 'ball') {
        this.customBallTemplate = null;
        this.customBallName = '';
        this.applyCustomBall();
      } else if (slot === 'arena') {
        this.customArenaTemplate = null;
        this.customArenaYawDeg = 0;
        this.customArenaScale = 1;
        this.customArenaName = '';
        this.applyCustomArena();
      }
      return true;
    }

    try {
      if (slot === 'player_car') {
        this.customGlbTemplate = await parseCustomGlb(buffer, fileName);
        this.customGlbYawDeg = yawOffsetDeg;
        this.applyCustomModelToActiveCars();
      } else if (slot === 'bot_car') {
        this.customBotTemplate = await parseCustomGlb(buffer, fileName, '#38bdf8');
        this.customBotYawDeg = yawOffsetDeg;
        this.applyCustomModelToActiveCars();
      } else if (slot === 'ball') {
        this.customBallTemplate = await parseCustomBallModel(buffer, fileName, FIELD.BALL_RADIUS);
        this.customBallName = customName || fileName.replace(/\.[^.]+$/, '');
        this.applyCustomBall();
      } else if (slot === 'arena') {
        this.customArenaTemplate = await parseCustomArenaModel(buffer, fileName);
        this.customArenaYawDeg = yawOffsetDeg;
        this.customArenaScale = scale || 1;
        this.customArenaName = customName || fileName.replace(/\.[^.]+$/, '');
        this.applyCustomArena();
      }
      this.sound.playUiClick();
      return true;
    } catch {
      return false;
    }
  }

  public updateCustomAssetTransform(slot: CustomAssetSlot, yawOffsetDeg: number, scale?: number): void {
    if (slot === 'player_car') {
      this.customGlbYawDeg = yawOffsetDeg;
      this.applyCustomModelToActiveCars();
    } else if (slot === 'bot_car') {
      this.customBotYawDeg = yawOffsetDeg;
      this.applyCustomModelToActiveCars();
    } else if (slot === 'arena') {
      this.customArenaYawDeg = yawOffsetDeg;
      if (scale !== undefined) this.customArenaScale = scale;
      this.applyCustomArena();
    }
    this.sound.playUiClick();
  }

  public setCustomAssetLabel(slot: CustomAssetSlot, customName: string): void {
    if (slot === 'arena') this.customArenaName = customName;
    if (slot === 'ball') this.customBallName = customName;
  }

  public setBotSettings(settings: BotSettings): void {
    this.botSettings = {
      bodyMode: settings.bodyMode,
      names: settings.names.length > 0 ? [...settings.names] : [...BOT_NAMES],
      slots: settings.slots ? settings.slots.map((s) => ({ ...s })) : undefined,
    };
    // Immediately update names and custom 3D models on active bots inside a match
    this.applyCustomModelToActiveCars();
    void this.ensureBotTemplatesLoaded();
  }

  public async setCustomGlbModel(
    buffer: ArrayBuffer | null,
    yawOffsetDeg = 0,
    fileName = 'model.glb'
  ): Promise<boolean> {
    return this.setCustomAsset('player_car', buffer, fileName, yawOffsetDeg);
  }

  public setCustomGlbYaw(yawOffsetDeg: number): void {
    this.updateCustomAssetTransform('player_car', yawOffsetDeg);
  }

  private swapArena(arenaId: ArenaId): void {
    if (this.arenaId === arenaId) return;
    this.arenaId = arenaId;
    this.scene.remove(this.arena.group);
    this.arena.dispose();
    this.arena = buildArena(arenaId, this.maxAniso, this.isSoftwareGl);
    this.arena.group.visible = !this.customArenaNode;
    this.scene.add(this.arena.group);

    const cfg = ARENAS.find((a) => a.id === arenaId) || ARENAS[0];
    this.scene.background = new THREE.Color(cfg.skyHorizon);
    this.scene.fog = new THREE.FogExp2(cfg.fog, 0.0042);

    if (arenaId === 'wasteland') {
      this.keyLight.color.set('#ffd29d');
      this.hemiLight.color.set('#ffba8a');
      this.hemiLight.groundColor.set('#593822');
    } else if (arenaId === 'urban') {
      this.keyLight.color.set('#dbeafe');
      this.hemiLight.color.set('#60a5fa');
      this.hemiLight.groundColor.set('#0f172a');
    } else if (arenaId === 'winter') {
      this.keyLight.color.set('#fff8eb');
      this.hemiLight.color.set('#c4dcff');
      this.hemiLight.groundColor.set('#1e3a8a');
    } else if (arenaId === 'champions') {
      this.keyLight.color.set('#ffecc7');
      this.hemiLight.color.set('#93c5fd');
      this.hemiLight.groundColor.set('#142f25');
    } else if (arenaId === 'core707') {
      this.keyLight.color.set('#e9d5ff');
      this.hemiLight.color.set('#38bdf8');
      this.hemiLight.groundColor.set('#2e1065');
    } else {
      this.keyLight.color.set('#fff4de');
      this.hemiLight.color.set('#a5d8ff');
      this.hemiLight.groundColor.set('#28362a');
    }
  }

  private setBallPuckMode(isPuck: boolean): void {
    const oldMat = this.ballMesh.material as THREE.MeshStandardMaterial;
    this.ballTex?.dispose();
    this.ballTex = createBallTexture(isPuck, this.maxAniso);
    oldMat.map = this.ballTex;
    oldMat.needsUpdate = true;
    this.ballMesh.geometry.dispose();
    if (isPuck) {
      this.ballMesh.geometry = new THREE.CylinderGeometry(FIELD.BALL_RADIUS * 1.35, FIELD.BALL_RADIUS * 1.35, 0.9, 24);
    } else {
      this.ballMesh.geometry = new THREE.SphereGeometry(FIELD.BALL_RADIUS, 28, 22);
    }
    this.applyCustomBall();
  }

  private clearMatchCars(): void {
    for (const rec of this.remoteCars.values()) {
      this.disposeNameplateSprite(rec.nameSprite);
    }
    for (const c of this.cars) {
      this.scene.remove(c.rig.root);
      c.rig.dispose();
    }
    this.cars = [];
    this.remoteCars.clear();
  }

  private createNameplateSprite(name: string, team: TeamColor): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const label = (name || 'PLAYER').trim().slice(0, 18);
      const isBlue = team === 'blue';
      const borderColor = isBlue ? '#38bdf8' : '#fb923c';
      const bgColor = isBlue ? 'rgba(6, 26, 56, 0.90)' : 'rgba(56, 22, 6, 0.90)';
      const x = 18;
      const y = 12;
      const w = canvas.width - 36;
      const h = canvas.height - 24;
      const r = 16;

      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fillStyle = bgColor;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = borderColor;
      ctx.stroke();

      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(4.1, 1.02, 1);
    sprite.position.set(0, 2.85, 0);
    sprite.renderOrder = 20;
    return sprite;
  }

  private disposeNameplateSprite(sprite: THREE.Sprite | null): void {
    if (!sprite) return;
    if (sprite.parent) sprite.parent.remove(sprite);
    const mat = sprite.material as THREE.SpriteMaterial;
    if (mat.map) mat.map.dispose();
    mat.dispose();
  }

  public syncPartyShowcaseCars(players: OnlineCarSnapshot[], myPlayerId: string): void {
    const others = players.filter((p) => p.id !== myPlayerId).slice(0, 7);
    const me = players.find((p) => p.id === myPlayerId);
    const activeIds = new Set<string>();
    const showcaseVisible =
      this.screen !== 'playing' &&
      this.screen !== 'paused' &&
      this.screen !== 'postmatch' &&
      this.screen !== 'garage' &&
      this.screen !== 'shop';

    // Park up to 7 teammates (8 players total!) right beside the hero car in a heroic two-row V-formation
    const partySlots = [
      { x: -3.05, z: 2.55, yaw: 0.56 },
      { x: 4.15, z: 0.25, yaw: 0.88 },
      { x: -5.85, z: 3.95, yaw: 0.44 },
      { x: 6.95, z: -1.15, yaw: 1.02 },
      { x: -1.55, z: -2.45, yaw: 0.68 },
      { x: 2.15, z: -3.45, yaw: 0.84 },
      { x: -4.95, z: -0.95, yaw: 0.52 },
    ];

    others.forEach((p, idx) => {
      activeIds.add(p.id);
      const slot = partySlots[idx] || partySlots[0];
      const sig = `${p.name}|${p.team}|${p.body}|${p.primaryColor}|${p.accentColor}|${idx}`;
      const existing = this.partyShowcaseCars.get(p.id);
      if (existing && existing.sig !== sig) {
        this.scene.remove(existing.rig.root);
        this.disposeNameplateSprite(existing.nameSprite);
        existing.rig.dispose();
        this.partyShowcaseCars.delete(p.id);
      }

      if (!this.partyShowcaseCars.has(p.id)) {
        const pLoadout: CarLoadout = {
          ...this.loadout,
          body: p.body || 'octane',
          bluePrimary: p.team === 'blue' ? p.primaryColor || '#0284c7' : this.loadout.bluePrimary,
          blueAccent: p.team === 'blue' ? p.accentColor || '#38bdf8' : this.loadout.blueAccent,
          orangePrimary: p.team === 'orange' ? p.primaryColor || '#ea580c' : this.loadout.orangePrimary,
          orangeAccent: p.team === 'orange' ? p.accentColor || '#facc15' : this.loadout.orangeAccent,
          topper: 'none',
        };
        const rig = buildBattleCar(pLoadout, p.team, this.maxAniso, {
          isHero: false,
          disablePointLight: true,
        });
        rig.root.position.set(slot.x, 0, slot.z);
        rig.root.rotation.set(0, slot.yaw, 0);
        for (const fp of rig.frontWheelSteer) fp.rotation.y = idx === 1 ? -0.22 : 0.24;

        const nameSprite = this.createNameplateSprite(p.name, p.team);
        rig.root.add(nameSprite);
        rig.root.visible = showcaseVisible;
        this.scene.add(rig.root);

        this.partyShowcaseCars.set(p.id, {
          rig,
          nameSprite,
          sig,
          basePos: new THREE.Vector3(slot.x, 0, slot.z),
          yaw: slot.yaw,
        });
      } else {
        const rec = this.partyShowcaseCars.get(p.id)!;
        rec.rig.root.visible = showcaseVisible;
        rec.rig.root.position.copy(rec.basePos);
        rec.rig.root.rotation.set(0, rec.yaw, 0);
      }
    });

    for (const [id, rec] of this.partyShowcaseCars.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rec.rig.root);
        this.disposeNameplateSprite(rec.nameSprite);
        rec.rig.dispose();
        this.partyShowcaseCars.delete(id);
      }
    }

    // Show your own name above your hero car whenever friends are parked beside you
    if (others.length > 0 && showcaseVisible) {
      const heroName = me?.name || this.playerName;
      const heroTeam: TeamColor = me?.team || 'blue';
      const sig = `${heroName}|${heroTeam}`;
      if (!this.heroNameSprite || this.heroNameSig !== sig) {
        this.disposeNameplateSprite(this.heroNameSprite);
        this.heroNameSprite = this.createNameplateSprite(heroName, heroTeam);
        this.heroNameSig = sig;
        this.heroRig.root.add(this.heroNameSprite);
      }
      this.heroNameSprite.visible = true;
    } else if (this.heroNameSprite) {
      this.heroNameSprite.visible = false;
    }
  }

  private clearRingsCourse(): void {
    if (this.ringsGroup) {
      this.scene.remove(this.ringsGroup);
      this.ringsGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          const mat = m.material;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat.dispose();
        }
      });
      this.ringsGroup = null;
    }
    this.ringsData = null;
    this.ringsMeshes = [];
    this.ringsBeacon = null;
    this.ringsCurrentIdx = 0;
    this.ringsTimer = 0;
    this.ringsCheckpointAir = false;
    this.ringsHoverTimer = 0;
    this.ringsPads = [];
  }

  private buildRingsCourse(level: number): void {
    this.clearRingsCourse();
    const data = generateRingsLevel(level);
    this.ringsData = data;
    this.ringsCurrentIdx = 0;
    this.ringsTimer = 0;
    this.ringsCheckpoint.set(0, 0, 4);
    this.ringsCheckpointYaw = 0;
    this.ringsCheckpointAir = false;
    this.ringsHoverTimer = 0;
    this.ringsPads = [];

    const group = new THREE.Group();
    const deckMat = new THREE.MeshStandardMaterial({
      color: '#0e2948',
      roughness: 0.45,
      metalness: 0.4,
    });
    const edgeMat = new THREE.MeshBasicMaterial({ color: data.ringColor });
    const guideMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.45 });

    // Launch runway at the start (y = 0)
    const runway = new THREE.Mesh(new THREE.BoxGeometry(16, 0.8, 30), deckMat);
    runway.position.set(0, -0.4, -3);
    runway.receiveShadow = true;
    group.add(runway);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 30), edgeMat);
      rail.position.set(side * 8, 0.1, -3);
      group.add(rail);
    }
    this.ringsPads.push({ x: 0, y: 0, z: -3, halfW: 8.6, halfL: 16 });

    // Luminous skyway chevrons / rings connecting floating rings
    this.ringsMeshes = [];
    for (let i = 0; i < data.rings.length; i++) {
      const r = data.rings[i];
      const mat = new THREE.MeshStandardMaterial({
        color: r.isFinish ? '#facc15' : data.ringColor,
        emissive: r.isFinish ? '#f59e0b' : data.ringColor,
        emissiveIntensity: i === 0 ? 2.2 : 0.85,
        roughness: 0.22,
        metalness: 0.65,
      });
      const torus = new THREE.Mesh(new THREE.TorusGeometry(r.radius, 0.56, 12, 36), mat);
      torus.position.set(r.x, r.y, r.z);
      torus.rotation.y = r.yaw;
      group.add(torus);
      this.ringsMeshes.push(torus);

      // Floating checkpoint / finish pad directly below key rings
      if (r.isPad) {
        const padW = r.isFinish ? 20 : 14;
        const padL = r.isFinish ? 20 : 14;
        const padY = Math.max(0.5, r.y - r.radius - 1.2);
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(padW, 0.7, padL),
          new THREE.MeshStandardMaterial({
            color: r.isFinish ? '#713f12' : '#0f2c52',
            emissive: r.isFinish ? '#ca8a04' : '#0ea5e9',
            emissiveIntensity: 0.25,
            roughness: 0.4,
            metalness: 0.5,
          })
        );
        pad.position.set(r.x, padY - 0.35, r.z);
        pad.rotation.y = r.yaw;
        group.add(pad);
        this.ringsPads.push({ x: r.x, y: padY, z: r.z, halfW: padW * 0.55, halfL: padL * 0.55 });
      }

      // Soft floating aerial guide markers between rings so the next turn reads instantly
      if (i > 0) {
        const prev = data.rings[i - 1];
        for (const f of [0.35, 0.65]) {
          const gx = THREE.MathUtils.lerp(prev.x, r.x, f);
          const gy = THREE.MathUtils.lerp(prev.y, r.y, f);
          const gz = THREE.MathUtils.lerp(prev.z, r.z, f);
          const dot = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), guideMat);
          dot.position.set(gx, gy, gz);
          group.add(dot);
        }
      }
    }

    // Distant floating sky rings/pillars for crisp altitude perception while flying
    const cloudMat = new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.14,
    });
    for (let i = 0; i < data.rings.length; i += 2) {
      const r = data.rings[i];
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.2, 42, 6), cloudMat);
        pillar.position.set(
          r.x + Math.cos(r.yaw) * (24 * side),
          r.y - 16,
          r.z - Math.sin(r.yaw) * (24 * side)
        );
        group.add(pillar);
      }
    }

    // Floating directional beacon above next target ring
    const beacon = new THREE.Mesh(
      new THREE.ConeGeometry(1.3, 2.8, 4),
      new THREE.MeshBasicMaterial({ color: '#facc15' })
    );
    beacon.rotation.x = Math.PI;
    if (data.rings[0]) {
      beacon.position.set(data.rings[0].x, data.rings[0].y + data.rings[0].radius + 3.0, data.rings[0].z);
    }
    group.add(beacon);
    this.ringsBeacon = beacon;

    this.ringsGroup = group;
    this.scene.add(group);
    this.scene.background = new THREE.Color(data.skyColor);
    this.scene.fog = new THREE.FogExp2(data.skyColor, 0.0032);
  }

  private respawnAtRingsCheckpoint(): void {
    const p = this.cars.find((c) => c.isPlayer);
    const data = this.ringsData;
    if (!p) return;

    // Reset the SAME level from the very beginning (ring 0 on the launch runway)
    this.ringsCurrentIdx = 0;
    this.ringsTimer = 0;
    this.ringsCheckpoint.set(0, 0, 4);
    this.ringsCheckpointYaw = 0;
    this.ringsCheckpointAir = false;
    this.ringsHoverTimer = 0;

    if (data) {
      for (let i = 0; i < data.rings.length; i++) {
        const r = data.rings[i];
        const mesh = this.ringsMeshes[i];
        if (!mesh) continue;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.color.set(r.isFinish ? '#facc15' : data.ringColor);
        mat.emissive.set(r.isFinish ? '#f59e0b' : data.ringColor);
        mat.emissiveIntensity = i === 0 ? 2.2 : 0.85;
        mat.transparent = false;
        mat.opacity = 1;
      }
      if (this.ringsBeacon && data.rings[0]) {
        this.ringsBeacon.position.set(
          data.rings[0].x,
          data.rings[0].y + data.rings[0].radius + 3.0,
          data.rings[0].z
        );
      }
    }

    p.pos.set(0, 0, 4);
    p.prevPos.set(0, 0, 4);
    p.vel.set(0, 0, 0);
    p.yaw = 0;
    p.airPitch = 0;
    p.airRoll = 0;
    p.onGround = true;
    p.hasDoubleJump = true;
    p.flipTimer = 0;
    p.flipVisualPitch = 0;
    p.flipVisualRoll = 0;
    p.boost = 100;
    p.rig.root.position.copy(p.pos);
    p.rig.root.rotation.set(0, 0, 0);
    p.rig.bodyGroup.rotation.set(0, 0, 0);
    this.camCurrentPos.set(0, this.options.cameraHeight + 1.5, 16);
    this.camCurrentLook.set(0, 2, -18);
    this.emitHud();
  }

  public startMatch(config: MatchConfig): void {
    this.sound.unlock();
    this.onlineMode = false;
    this.onOnlineCarUpdate = null;
    this.matchConfig = config;
    this.screen = 'playing';
    this.clearRingsCourse();
    this.clearMatchCars();
    this.heroRig.root.visible = false;

    this.blueScore = 0;
    this.orangeScore = 0;
    this.playerGoals = 0;
    this.playerSaves = 0;
    this.playerTouches = 0;
    this.timeRemaining = config.durationSec;
    this.isOvertime = false;
    this.goalPauseTimer = 0;
    this.goalBanner = null;
    this.rumbleTimer = 0;
    this.ballCam = config.kind === 'rings' ? false : this.options.ballCamDefault;
    this.keys.clear();

    if (config.kind === 'rings') {
      this.arena.group.visible = false;
      if (this.customArenaNode) this.customArenaNode.visible = false;
      this.ballMesh.visible = false;
      this.ballIndicator.visible = false;
      this.ballRing.visible = false;
      this.buildRingsCourse(config.ringsLevel || 1);

      const playerCar = this.createCarEntity('player', this.playerName, true, 'blue', this.loadout);
      playerCar.pos.set(0, 0, 4);
      playerCar.yaw = 0;
      playerCar.boost = 100;
      playerCar.rig.root.position.copy(playerCar.pos);
      this.cars.push(playerCar);
      this.camCurrentPos.set(0, this.options.cameraHeight + 1.5, 16);
      this.camCurrentLook.set(0, 2, -18);
      this.countdown = 2;
      this.countdownAccum = 0;
      this.sound.playCountdown(false);
      this.emitHud();
      return;
    }

    this.swapArena(config.arena);
    this.arena.group.visible = !this.customArenaNode;
    if (this.customArenaNode) this.customArenaNode.visible = true;
    this.ballMesh.visible = true;
    this.ballIndicator.visible = true;
    this.ballRing.visible = true;
    this.setBallPuckMode(config.mutator === 'snowday');

    // Spawn Player (Blue Team defending +Z, attacking -Z)
    const playerCar = this.createCarEntity('player', this.playerName, true, 'blue', this.loadout);
    this.cars.push(playerCar);

    if (config.kind === 'match') {
      if (!config.noBots) {
        // Teammate bots
        for (let i = 1; i < config.teamSize; i++) {
          const slotId = `blue_${i}`;
          const b = this.resolveBotVisual(slotId, 'blue', i);
          const ent = this.createCarEntity(`blue_bot_${i}`, b.name, false, 'blue', b.baseLoadout, {
            template: b.customTpl,
            yaw: b.customYaw,
            mode: b.customMode,
            overrides: b.customOverrides,
          });
          ent.slotId = slotId;
          ent.botIdx = i;
          this.cars.push(ent);
        }
        // Opponent Orange bots
        for (let i = 0; i < config.teamSize; i++) {
          const slotId = `orange_${i}`;
          const o = this.resolveBotVisual(slotId, 'orange', i);
          const ent = this.createCarEntity(`orange_bot_${i}`, o.name, false, 'orange', o.baseLoadout, {
            template: o.customTpl,
            yaw: o.customYaw,
            mode: o.customMode,
            overrides: o.customOverrides,
          });
          ent.slotId = slotId;
          ent.botIdx = i;
          this.cars.push(ent);
        }
        // Ensure any bot custom 3D file hashes not yet cached get loaded and applied immediately
        void this.ensureBotTemplatesLoaded();
      }
      this.resetKickoff(false);
    } else if (config.kind === 'freeplay') {
      this.resetKickoff(true);
    } else if (config.kind === 'training' && config.trainingPack) {
      this.trainingShotIdx = 0;
      this.trainingMade = 0;
      this.loadTrainingShot(0);
    }

    this.emitHud();
  }

  public restartMatch(): void {
    if (this.onlineMode) return;
    if (this.matchConfig) {
      this.startMatch(this.matchConfig);
    }
  }

  public startOnlineMatch(
    room: OnlineRoomSnapshot,
    myPlayerId: string,
    config: MatchConfig,
    onCarUpdate: (state: ClientCarStatePayload) => void
  ): void {
    this.sound.unlock();
    this.onlineMode = true;
    this.onlineMyId = myPlayerId;
    this.onlineRoomCode = room.code;
    this.onlineRoomMode = room.mode;
    this.onlinePlayerCount = room.players.length;
    this.onlineLastPhase = room.phase;
    this.onOnlineCarUpdate = onCarUpdate;
    this.onlineSendAccum = 0;

    this.matchConfig = config;
    this.screen = 'playing';
    this.clearRingsCourse();
    this.clearMatchCars();
    this.heroRig.root.visible = false;

    this.swapArena(config.arena);
    this.arena.group.visible = !this.customArenaNode;
    if (this.customArenaNode) this.customArenaNode.visible = true;
    this.ballMesh.visible = true;
    this.ballIndicator.visible = true;
    this.ballRing.visible = true;
    this.setBallPuckMode(false);

    const me = room.players.find((p) => p.id === myPlayerId);
    this.onlineTeam = me?.team || 'blue';

    const myCar = this.createCarEntity('player', me?.name || this.playerName, true, this.onlineTeam, this.loadout);
    if (me) {
      myCar.pos.set(me.x, me.y, me.z);
      myCar.prevPos.copy(myCar.pos);
      myCar.vel.set(me.vx, me.vy, me.vz);
      myCar.yaw = me.yaw;
      myCar.boost = 33;
    } else {
      myCar.pos.set(0, 0, this.onlineTeam === 'blue' ? 32 : -32);
      myCar.yaw = this.onlineTeam === 'blue' ? 0 : Math.PI;
    }
    myCar.rig.root.position.copy(myCar.pos);
    myCar.rig.root.rotation.set(0, myCar.yaw, 0);
    this.cars.push(myCar);

    this.blueScore = room.blueScore;
    this.orangeScore = room.orangeScore;
    this.playerGoals = 0;
    this.playerSaves = 0;
    this.playerTouches = 0;
    this.timeRemaining = room.timeRemaining;
    this.isOvertime = room.isOvertime;
    this.countdown = room.countdown;
    this.goalPauseTimer = 0;
    this.goalBanner = null;
    this.ballCam = this.options.ballCamDefault;
    this.keys.clear();

    this.ballPos.set(room.ball.x, room.ball.y, room.ball.z);
    this.ballVel.set(room.ball.vx, room.ball.vy, room.ball.vz);
    this.onlineBallTarget.copy(this.ballPos);
    this.onlineBallVelTarget.copy(this.ballVel);

    this.syncRemotePlayers(room.players, true);

    const dist = this.options.cameraDistance;
    this.camCurrentPos.set(
      myCar.pos.x + Math.sin(myCar.yaw) * dist,
      this.options.cameraHeight + 0.5,
      myCar.pos.z + Math.cos(myCar.yaw) * dist
    );
    this.camCurrentLook.set(0, 1.8, 0);
    this.emitHud();
  }

  public applyOnlineRoomState(room: OnlineRoomSnapshot): void {
    if (!this.onlineMode) return;
    const prevPhase = this.onlineLastPhase;
    const prevCountdown = this.countdown;
    this.onlineLastPhase = room.phase;
    this.onlineRoomCode = room.code;
    this.onlineRoomMode = room.mode;
    this.onlinePlayerCount = room.players.length;
    this.blueScore = room.blueScore;
    this.orangeScore = room.orangeScore;
    this.timeRemaining = room.timeRemaining;
    this.isOvertime = room.isOvertime;

    if (room.phase === 'countdown' && room.countdown !== prevCountdown) {
      this.countdown = room.countdown;
      if (room.countdown > 0) this.sound.playCountdown(false);
    } else if (room.phase === 'playing') {
      if (prevCountdown > 0 && this.countdown > 0) {
        this.sound.playCountdown(true);
        this.goFlash = 0.85;
      }
      this.countdown = 0;
    } else {
      this.countdown = room.countdown;
    }

    // Snap local car cleanly to kickoff spot whenever a kickoff reset happens
    const kickoffReset =
      (prevPhase === 'goal' && (room.phase === 'countdown' || room.phase === 'playing')) ||
      (prevPhase === 'ended' && (room.phase === 'countdown' || room.phase === 'playing'));
    const me = room.players.find((p) => p.id === this.onlineMyId);
    const playerCar = this.cars.find((c) => c.isPlayer);
    if (me && playerCar) {
      this.onlineTeam = me.team;
      playerCar.team = me.team;
      if (kickoffReset || (room.phase === 'countdown' && playerCar.pos.distanceToSquared(_v1.set(me.x, me.y, me.z)) > 16)) {
        playerCar.pos.set(me.x, me.y, me.z);
        playerCar.prevPos.copy(playerCar.pos);
        playerCar.vel.set(0, 0, 0);
        playerCar.yaw = me.yaw;
        playerCar.airPitch = 0;
        playerCar.airRoll = 0;
        playerCar.flipTimer = 0;
        playerCar.flipVisualPitch = 0;
        playerCar.flipVisualRoll = 0;
        playerCar.onGround = true;
        playerCar.hasDoubleJump = true;
        playerCar.boost = 33;
        playerCar.rig.root.position.copy(playerCar.pos);
        playerCar.rig.root.rotation.set(0, playerCar.yaw, 0);
        playerCar.rig.bodyGroup.rotation.set(0, 0, 0);
        this.goalBanner = null;
        this.goalPauseTimer = 0;
      }
    }

    if (room.phase !== 'goal') {
      this.goalPauseTimer = 0;
      if (room.phase === 'playing' || room.phase === 'countdown') {
        this.goalBanner = null;
      }
    }

    this.onlineBallTarget.set(room.ball.x, room.ball.y, room.ball.z);
    this.onlineBallVelTarget.set(room.ball.vx, room.ball.vy, room.ball.vz);
    if (kickoffReset) {
      this.ballPos.copy(this.onlineBallTarget);
      this.ballVel.copy(this.onlineBallVelTarget);
    }

    this.syncRemotePlayers(room.players, kickoffReset);
  }

  public triggerOnlineGoal(goal: OnlineGoalEvent, room: OnlineRoomSnapshot): void {
    if (!this.onlineMode) return;
    this.blueScore = room.blueScore;
    this.orangeScore = room.orangeScore;
    this.goalPauseTimer = 2.6;
    this.goalBanner = {
      active: true,
      scorer: goal.scorer,
      team: goal.team,
      speedKph: goal.speedKph,
    };
    if (goal.scorer === this.playerName) {
      this.playerGoals += 1;
    }
    this.sound.playGoalExplosion();
    this.shakeIntensity = 1.2;
    const burstColor = goal.team === 'blue' ? '#38bdf8' : '#ff6a00';
    this.spawnBurst(this.ballPos, burstColor, this.isSoftwareGl ? 28 : 56, 32);
    this.emitHud();
  }

  public stopOnlineMatch(): void {
    this.onlineMode = false;
    this.onOnlineCarUpdate = null;
    this.remoteCars.clear();
  }

  private syncRemotePlayers(players: OnlineCarSnapshot[], snap = false): void {
    const activeIds = new Set<string>();
    for (const p of players) {
      if (p.id === this.onlineMyId) continue;
      activeIds.add(p.id);
      const existing = this.remoteCars.get(p.id);
      if (!existing) {
        const remoteLoadout: CarLoadout = {
          ...this.loadout,
          body: p.body || 'octane',
          bluePrimary: p.team === 'blue' ? p.primaryColor || '#1e6bff' : this.loadout.bluePrimary,
          blueAccent: p.team === 'blue' ? p.accentColor || '#38bdf8' : this.loadout.blueAccent,
          orangePrimary: p.team === 'orange' ? p.primaryColor || '#ff6a00' : this.loadout.orangePrimary,
          orangeAccent: p.team === 'orange' ? p.accentColor || '#facc15' : this.loadout.orangeAccent,
          topper: 'none',
        };
        const entity = this.createCarEntity(`remote_${p.id}`, p.name, false, p.team, remoteLoadout);
        const nameSprite = this.createNameplateSprite(p.name, p.team);
        entity.rig.root.add(nameSprite);
        entity.pos.set(p.x, p.y, p.z);
        entity.prevPos.copy(entity.pos);
        entity.vel.set(p.vx, p.vy, p.vz);
        entity.yaw = p.yaw;
        entity.rig.root.position.copy(entity.pos);
        entity.rig.root.rotation.set(0, p.yaw, 0);
        this.cars.push(entity);
        this.remoteCars.set(p.id, {
          entity,
          nameSprite,
          targetPos: new THREE.Vector3(p.x, p.y, p.z),
          targetYaw: p.yaw,
          targetPitch: p.pitch,
          targetRoll: p.roll,
          targetBoosting: p.boosting,
          targetVel: new THREE.Vector3(p.vx, p.vy, p.vz),
        });
      } else {
        existing.targetPos.set(p.x, p.y, p.z);
        existing.targetYaw = p.yaw;
        existing.targetPitch = p.pitch;
        existing.targetRoll = p.roll;
        existing.targetBoosting = p.boosting;
        existing.targetVel.set(p.vx, p.vy, p.vz);
        if (snap || existing.entity.pos.distanceToSquared(existing.targetPos) > 225) {
          existing.entity.pos.copy(existing.targetPos);
          existing.entity.yaw = p.yaw;
          existing.entity.rig.root.position.copy(existing.entity.pos);
          existing.entity.rig.root.rotation.set(0, p.yaw, 0);
        }
      }
    }

    for (const [id, rec] of this.remoteCars.entries()) {
      if (!activeIds.has(id)) {
        this.disposeNameplateSprite(rec.nameSprite);
        this.scene.remove(rec.entity.rig.root);
        rec.entity.rig.dispose();
        this.cars = this.cars.filter((c) => c !== rec.entity);
        this.remoteCars.delete(id);
      }
    }
  }

  private createCarEntity(
    id: string,
    name: string,
    isPlayer: boolean,
    team: TeamColor,
    loadout: CarLoadout,
    botCustom?: {
      template: THREE.Group | null;
      yaw: number;
      mode: CustomColorMode;
      overrides?: Record<string, CarMeshRole>;
    }
  ): CarEntity {
    const rig = buildBattleCar(loadout, team, this.maxAniso, {
      isHero: isPlayer,
      disablePointLight: this.isSoftwareGl || !isPlayer,
    });
    const colors = this.getTeamColors(team, loadout);
    if (isPlayer && this.customGlbTemplate) {
      applyCustomGlbToRig(rig, this.customGlbTemplate, this.customGlbYawDeg, {
        ...colors,
        mode: this.customGlbColorMode,
        meshOverrides: this.customGlbMeshOverrides,
      });
    } else if (!isPlayer && (botCustom ? Boolean(botCustom.template) : Boolean(this.customBotTemplate))) {
      applyCustomGlbToRig(
        rig,
        botCustom ? botCustom.template : this.customBotTemplate,
        botCustom?.yaw ?? this.customBotYawDeg,
        {
          ...colors,
          mode: botCustom?.mode || this.customBotColorMode,
          meshOverrides: botCustom?.overrides || this.customBotMeshOverrides,
        }
      );
    }
    this.scene.add(rig.root);
    return {
      id,
      name,
      isPlayer,
      team,
      rig,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      yaw: team === 'blue' ? 0 : Math.PI,
      angularVel: 0,
      steerVisual: 0,
      onGround: true,
      hasDoubleJump: true,
      flipTimer: 0,
      flipDirX: 0,
      flipDirZ: 0,
      flipVisualPitch: 0,
      flipVisualRoll: 0,
      airPitch: 0,
      airRoll: 0,
      prevPos: new THREE.Vector3(),
      boost: 33,
      boosting: false,
      wheelSpin: 0,
      aiRole: 'attacker',
    };
  }

  private resetKickoff(instant: boolean): void {
    this.ballPos.set(0, this.matchConfig?.mutator === 'snowday' ? 0.45 : FIELD.BALL_RADIUS, 0);
    this.ballVel.set(0, 0, 0);
    this.ballSpin.set(0, 0, 0);
    this.goalPauseTimer = 0;
    this.goalBanner = null;
    this.countdown = instant ? 0 : 3;
    this.countdownAccum = 0;
    if (!instant) this.sound.playCountdown(false);

    // Respawn boost pads
    for (const p of this.arena.boostPads) {
      p.cooldown = 0;
      p.mesh.visible = true;
    }

    const blueSlots = [
      { x: 0, z: 42, yaw: 0 },
      { x: -14, z: 31, yaw: -0.35 },
      { x: 14, z: 31, yaw: 0.35 },
      { x: 0, z: 50, yaw: 0 },
    ];
    const orangeSlots = [
      { x: 0, z: -42, yaw: Math.PI },
      { x: 14, z: -31, yaw: Math.PI - 0.35 },
      { x: -14, z: -31, yaw: Math.PI + 0.35 },
      { x: 0, z: -50, yaw: Math.PI },
    ];

    let bi = 0;
    let oi = 0;
    for (const c of this.cars) {
      const slot = c.team === 'blue' ? blueSlots[bi++ % blueSlots.length] : orangeSlots[oi++ % orangeSlots.length];
      c.pos.set(slot.x, 0, slot.z);
      c.vel.set(0, 0, 0);
      c.yaw = slot.yaw;
      c.angularVel = 0;
      c.onGround = true;
      c.hasDoubleJump = true;
      c.flipTimer = 0;
      c.flipVisualPitch = 0;
      c.flipVisualRoll = 0;
      c.boost = this.matchConfig?.kind === 'freeplay' ? 100 : 33;
      c.aiRole = (c.team === 'blue' ? bi : oi) === 1 ? 'attacker' : 'defender';
      c.rig.root.position.copy(c.pos);
      c.rig.root.rotation.set(0, c.yaw, 0);
      c.rig.bodyGroup.rotation.set(0, 0, 0);
    }

    const p = this.cars.find((c) => c.isPlayer);
    if (p) {
      const dist = this.options.cameraDistance;
      this.camCurrentPos.set(
        p.pos.x + Math.sin(p.yaw) * dist,
        this.options.cameraHeight + 0.5,
        p.pos.z + Math.cos(p.yaw) * dist
      );
      this.camCurrentLook.set(0, 1.8, 0);
    }
  }

  private loadTrainingShot(idx: number): void {
    const pack = this.matchConfig?.trainingPack;
    if (!pack || !pack.shots.length) return;
    if (idx >= pack.shots.length) {
      // Completed training pack
      this.finishMatch();
      return;
    }
    this.trainingShotIdx = idx;
    const shot = pack.shots[idx];
    this.trainingShotTimer = shot.timerSec;
    this.trainingStatus = 'active';
    this.trainingResetDelay = 0;
    this.trainingBallSaved = false;
    this.goalBanner = null;
    this.countdown = 0;

    const p = this.cars[0];
    if (p) {
      p.pos.set(shot.carPos.x, shot.carPos.y, shot.carPos.z);
      p.vel.set(0, 0, 0);
      p.yaw = shot.carYaw;
      p.boost = 100;
      p.onGround = true;
      p.hasDoubleJump = true;
      p.flipTimer = 0;
      p.flipVisualPitch = 0;
      p.flipVisualRoll = 0;
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.set(0, p.yaw, 0);
      p.rig.bodyGroup.rotation.set(0, 0, 0);
    }

    this.ballPos.set(shot.ballPos.x, shot.ballPos.y, shot.ballPos.z);
    this.ballVel.set(shot.ballVel.x, shot.ballVel.y, shot.ballVel.z);
    this.ballSpin.set(0, 0, 0);
    this.emitHud();
  }

  private freePlayCommand(cmd: 'pass' | 'pop' | 'shoot'): void {
    const p = this.cars.find((c) => c.isPlayer);
    if (!p) return;
    if (cmd === 'pass') {
      const fx = -Math.sin(p.yaw);
      const fz = -Math.cos(p.yaw);
      const targetX = p.pos.x + fx * 6;
      const targetZ = p.pos.z + fz * 6;
      this.ballVel.set((targetX - this.ballPos.x) * 2.2, 6, (targetZ - this.ballPos.z) * 2.2);
    } else if (cmd === 'pop') {
      this.ballVel.set(0, 15.5, 0);
    } else if (cmd === 'shoot') {
      this.ballVel.set(-this.ballPos.x * 1.1, 6.5, (-FIELD.HALF_L - this.ballPos.z) * 1.45);
    }
    this.sound.playBallHit(0.7);
  }

  private triggerRumblePower(): void {
    const p = this.cars.find((c) => c.isPlayer);
    if (!p) return;
    this.rumbleTimer = 10;
    const toBall = _v1.subVectors(this.ballPos, p.pos);
    if (toBall.length() < 26) {
      toBall.normalize();
      this.ballVel.addScaledVector(toBall, 30);
      this.ballVel.y += 7;
      this.spawnBurst(this.ballPos, '#00e5ff', 20, 18);
      this.sound.playBallHit(1.0);
      this.shakeIntensity = 0.65;
    }
  }

  private spawnBurst(pos: THREE.Vector3, colorHex: string, count: number, speed: number): void {
    let spawned = 0;
    for (const pt of this.particles) {
      if (pt.active) continue;
      pt.active = true;
      pt.life = 0;
      pt.maxLife = 0.25 + Math.random() * 0.45;
      pt.startScale = 0.55 + Math.random() * 0.9;
      pt.mesh.visible = true;
      pt.mesh.position.copy(pos);
      pt.mesh.scale.setScalar(pt.startScale);
      (pt.mesh.material as THREE.MeshBasicMaterial).color.set(colorHex);
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;

      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      const mag = (0.3 + Math.random() * 0.85) * speed;
      pt.vel.set(Math.cos(theta) * Math.cos(phi) * mag, Math.sin(phi) * mag + 2.5, Math.sin(theta) * Math.cos(phi) * mag);

      if (++spawned >= count) break;
    }
  }

  private spawnExhaust(car: CarEntity, colorHex: string): void {
    for (const pt of this.particles) {
      if (pt.active) continue;
      pt.active = true;
      pt.life = 0;
      pt.maxLife = 0.16 + Math.random() * 0.14;
      pt.startScale = 0.55 + Math.random() * 0.45;
      pt.mesh.visible = true;
      const bx = Math.sin(car.yaw) * 2.35;
      const bz = Math.cos(car.yaw) * 2.35;
      pt.mesh.position.set(
        car.pos.x + bx + (Math.random() - 0.5) * 0.55,
        car.pos.y + 0.62 + (Math.random() - 0.5) * 0.25,
        car.pos.z + bz + (Math.random() - 0.5) * 0.55
      );
      (pt.mesh.material as THREE.MeshBasicMaterial).color.set(colorHex);
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85;
      pt.vel.set(bx * 6 + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 1.5, bz * 6 + (Math.random() - 0.5) * 3);
      break;
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    if (this.screen === 'playing') {
      this.updateMatch(dt);
    } else if (this.screen !== 'paused') {
      this.updateShowcase(dt);
    }

    this.updateParticles(dt);
    this.updateArenaDecor(dt);

    // Subtle camera shake decay
    if (this.shakeIntensity > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 10, dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateShowcase(dt: number): void {
    // Gentle cinematic sway on main menu (or free drag-orbit in Garage/Shop)
    if (!this.isDragging && (this.screen === 'garage' || this.screen === 'shop')) {
      this.orbitYaw += dt * 0.16;
    } else if (!this.isDragging && this.screen === 'menu') {
      this.orbitYaw = 0.52 + Math.sin(this.elapsed * 0.28) * 0.18;
    }

    this.heroRig.bodyGroup.position.y = Math.sin(this.elapsed * 2.2) * 0.025;
    const boostPulse = 0.22 + Math.sin(this.elapsed * 14) * 0.06;
    for (const cone of this.heroRig.boostCones) {
      cone.scale.set(0.42, boostPulse, 0.42);
    }

    // Subtle idle pulse on parked party cars next to the hero car
    let partyIdx = 0;
    for (const rec of this.partyShowcaseCars.values()) {
      rec.rig.bodyGroup.position.y = Math.sin(this.elapsed * 2.1 + partyIdx * 1.1) * 0.025;
      for (const cone of rec.rig.boostCones) {
        cone.scale.set(0.4, 0.18 + Math.sin(this.elapsed * 12 + partyIdx) * 0.05, 0.4);
      }
      partyIdx++;
    }

    // Rotate showcase ball slowly in menu
    this.ballMesh.position.copy(this.ballPos);
    this.ballMesh.rotation.y += dt * 0.22;
    this.ballIndicator.position.set(this.ballPos.x, 0.05, this.ballPos.z);
    this.ballRing.position.set(this.ballPos.x, 0.07, this.ballPos.z);

    // Dramatic low-angle heroic 3/4 Rocket League main menu camera (widens automatically when friends park beside you!)
    const partyCount = this.screen !== 'garage' && this.screen !== 'shop' ? this.partyShowcaseCars.size : 0;
    const hasParty = partyCount > 0;
    const baseDist =
      this.screen === 'garage' || this.screen === 'shop'
        ? 6.6
        : partyCount >= 4
        ? 14.2
        : hasParty
        ? 11.2
        : 7.8;
    const offsetX = this.screen === 'menu' ? (hasParty ? -1.35 : -0.9) : hasParty ? -0.6 : 0;
    const targetX = this.heroRig.root.position.x + Math.sin(this.orbitYaw) * baseDist;
    const targetY = Math.max(1.25, (hasParty ? 1.5 : 0.95) + Math.sin(this.orbitPitch) * baseDist * 0.62);
    const targetZ = this.heroRig.root.position.z + Math.cos(this.orbitYaw) * baseDist;

    _camDesired.set(targetX, targetY, targetZ);
    _camLook.set(
      this.heroRig.root.position.x + offsetX,
      this.screen === 'garage' || this.screen === 'shop' ? 0.92 : hasParty ? 1.25 : 1.02,
      this.heroRig.root.position.z + (hasParty ? 0.45 : -0.15)
    );

    const k = 1 - Math.exp(-5.5 * dt);
    this.camCurrentPos.lerp(_camDesired, k);
    this.camCurrentLook.lerp(_camLook, k);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.screen === 'garage' ? 44 : 48, 6, dt);
    this.camera.updateProjectionMatrix();
  }

  private updateMatch(dt: number): void {
    // Handle online multiplayer loop (server owns timer, scores, goals, countdown, and authoritative ball!)
    if (this.onlineMode) {
      if (this.goFlash > 0) this.goFlash = Math.max(0, this.goFlash - dt);
      if (this.goalPauseTimer > 0) {
        this.goalPauseTimer = Math.max(0, this.goalPauseTimer - dt);
        this.stepPhysics(dt * 0.35, false);
      } else if (this.countdown > 0) {
        this.sound.updateContinuous(0, false, false);
      } else {
        this.stepPhysics(dt, true);
      }

      // Smoothly interpolate remote players
      const rLerp = 1 - Math.exp(-14 * dt);
      for (const rec of this.remoteCars.values()) {
        const c = rec.entity;
        c.pos.lerp(rec.targetPos, rLerp);
        c.vel.copy(rec.targetVel);
        let dYaw = rec.targetYaw - c.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        c.yaw += dYaw * rLerp;
        c.airPitch = THREE.MathUtils.damp(c.airPitch, rec.targetPitch, 14, dt);
        c.airRoll = THREE.MathUtils.damp(c.airRoll, rec.targetRoll, 14, dt);
        c.boosting = rec.targetBoosting;
        c.rig.root.position.copy(c.pos);
        c.rig.root.rotation.set(0, c.yaw, 0);
        c.rig.bodyGroup.rotation.order = 'YXZ';
        c.rig.bodyGroup.rotation.set(c.airPitch, 0, c.airRoll);
        const coneScaleY = c.boosting ? 1.3 + Math.random() * 0.55 : 0.16;
        const coneScaleXZ = c.boosting ? 1.0 : 0.42;
        for (const cone of c.rig.boostCones) cone.scale.set(coneScaleXZ, coneScaleY, coneScaleXZ);
      }

      // Blend local ball gently to server-authoritative ball
      const bDistSq = this.ballPos.distanceToSquared(this.onlineBallTarget);
      if (bDistSq > 100) {
        this.ballPos.copy(this.onlineBallTarget);
        this.ballVel.copy(this.onlineBallVelTarget);
      } else {
        const bLerp = 1 - Math.exp(-16 * dt);
        this.ballPos.lerp(this.onlineBallTarget, bLerp);
        this.ballVel.lerp(this.onlineBallVelTarget, bLerp * 0.85);
      }
      this.ballMesh.position.copy(this.ballPos);
      this.ballIndicator.position.set(this.ballPos.x, 0.05, this.ballPos.z);
      this.ballRing.position.set(this.ballPos.x, 0.07, this.ballPos.z);

      // Stream local player transform ~20 Hz
      this.onlineSendAccum += dt;
      if (this.onlineSendAccum >= 0.05 && this.onOnlineCarUpdate) {
        this.onlineSendAccum = 0;
        const p = this.cars.find((c) => c.isPlayer);
        if (p) {
          this.onOnlineCarUpdate({
            x: p.pos.x,
            y: p.pos.y,
            z: p.pos.z,
            vx: p.vel.x,
            vy: p.vel.y,
            vz: p.vel.z,
            yaw: p.yaw,
            pitch: p.flipTimer > 0 ? p.flipVisualPitch : p.airPitch,
            roll: p.flipTimer > 0 ? p.flipVisualRoll : p.airRoll,
            boosting: p.boosting,
          });
        }
      }

      this.updateMatchCamera(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Handle countdown
    if (this.countdown > 0) {
      this.countdownAccum += dt;
      if (this.countdownAccum >= 0.85) {
        this.countdownAccum = 0;
        this.countdown -= 1;
        this.sound.playCountdown(this.countdown === 0);
        if (this.countdown === 0) this.goFlash = 0.85;
        this.emitHud();
      }
      this.updateMatchCamera(dt);
      this.sound.updateContinuous(0, false, false);
      return;
    }

    if (this.goFlash > 0) {
      this.goFlash = Math.max(0, this.goFlash - dt);
    }

    if (this.rumbleTimer > 0) {
      this.rumbleTimer = Math.max(0, this.rumbleTimer - dt);
    }

    // Handle goal celebration pause
    if (this.goalPauseTimer > 0) {
      this.goalPauseTimer -= dt;
      // Slow-motion ball & cars
      this.stepPhysics(dt * 0.32, false);
      this.updateMatchCamera(dt);
      this.sound.updateContinuous(0, false, false);

      if (this.goalPauseTimer <= 0) {
        if (this.matchConfig?.kind === 'training') {
          this.loadTrainingShot(this.trainingShotIdx + 1);
        } else if (this.isOvertime || (this.matchConfig?.durationSec && this.timeRemaining <= 0)) {
          this.finishMatch();
          return;
        } else {
          this.resetKickoff(false);
        }
      }
      this.emitHud();
      return;
    }

    // Training shot timer & reset delay
    if (this.matchConfig?.kind === 'training') {
      if (this.trainingResetDelay > 0) {
        this.trainingResetDelay -= dt;
        this.stepPhysics(dt * 0.65, true);
        if (this.trainingResetDelay <= 0) {
          this.loadTrainingShot(this.trainingShotIdx + 1);
        }
      } else {
        this.trainingShotTimer -= dt;
        if (this.trainingShotTimer <= 0) {
          if (this.matchConfig.trainingPack?.type === 'goalie') {
            // Survived timer = clutch save!
            this.trainingMade += 1;
            this.playerSaves += 1;
            this.trainingStatus = 'success';
            this.sound.playBoostPickup(true);
            this.goalBanner = {
              active: true,
              scorer: this.playerName,
              team: 'blue',
              speedKph: 0,
              label: 'SAVED!',
            };
          } else {
            this.trainingStatus = 'fail';
          }
          this.trainingResetDelay = 1.25;
        }
        this.stepPhysics(dt, true);
      }
    } else if (this.matchConfig?.kind === 'rings') {
      this.ringsTimer += dt;
      this.stepPhysics(dt, true);
      this.updateRingsLogic(dt);
    } else {
      // Standard / Free Play / Match timer
      if (this.matchConfig?.kind === 'match' && this.matchConfig.durationSec > 0 && !this.isOvertime) {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        if (this.timeRemaining <= 0 && this.ballPos.y <= FIELD.BALL_RADIUS + 0.45) {
          if (this.blueScore === this.orangeScore) {
            this.isOvertime = true;
          } else {
            this.finishMatch();
            return;
          }
        }
      }
      this.stepPhysics(dt, true);
    }

    this.updateMatchCamera(dt);

    // Emit HUD throttled ~20 Hz so React stays super smooth
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private stepPhysics(dt: number, acceptInput: boolean): void {
    const subSteps = 2;
    const sdt = dt / subSteps;
    const isHoops = this.matchConfig?.mutator === 'hoops';
    const isPuck = this.matchConfig?.mutator === 'snowday';
    const isDropshot = this.matchConfig?.mutator === 'dropshot';

    for (let s = 0; s < subSteps; s++) {
      // Update each car
      for (const car of this.cars) {
        let throttle = 0;
        let steer = 0;
        let boost = false;
        let jump = false;
        let drift = false;
        let pitchUp = false;
        let pitchDown = false;
        let analogPitch: number | null = null;
        let airRollMode: 'none' | 'free' | 'left' | 'right' = 'none';

        if (acceptInput) {
          if (car.isPlayer) {
            const kFwd = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
            const kBack = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
            const kLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
            const kRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
            const keyThrottle = kFwd - kBack;
            const keySteer = kLeft - kRight;
            throttle = Math.abs(this.virtual.throttle) > 0.04 ? this.virtual.throttle : keyThrottle;
            steer = Math.abs(this.virtual.steer) > 0.04 ? this.virtual.steer : keySteer;
            boost = this.keys.has('KeyF') || this.keys.has('KeyJ') || this.pointerBoost || this.virtual.boost;
            drift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtual.drift;

            // Always Air Roll RIGHT (even when steering left or facing the opposite way!)
            if (
              !car.onGround &&
              (this.keys.has('KeyE') ||
                this.keys.has('KeyQ') ||
                drift ||
                this.virtual.airRoll ||
                this.virtual.airRollRight ||
                this.virtual.airRollLeft)
            ) {
              airRollMode = 'right';
            }

            if (this.virtual.analogActive) {
              analogPitch = THREE.MathUtils.clamp(this.virtual.airPitchInput ?? 0, -1, 1);
            } else {
              pitchUp = Boolean(this.virtual.pitchUp);
              pitchDown = Boolean(this.virtual.pitchDown);
            }
            if (this.jumpEdge) {
              jump = true;
              this.jumpEdge = false;
            }
          } else {
            if (this.onlineMode) continue;
            const ai = this.computeBotInput(car);
            throttle = ai.throttle;
            steer = ai.steer;
            boost = ai.boost;
            jump = ai.jump;
            drift = ai.drift;
          }
        } else if (this.onlineMode && !car.isPlayer) {
          continue;
        }

        car.prevPos.copy(car.pos);
        this.integrateCar(car, throttle, steer, boost, jump, drift, sdt, pitchUp, pitchDown, analogPitch, airRollMode);
        this.checkBoostPads(car);
      }

      // Car-vs-Car soft bump collisions
      for (let i = 0; i < this.cars.length; i++) {
        for (let j = i + 1; j < this.cars.length; j++) {
          const a = this.cars[i];
          const b = this.cars[j];
          const dx = b.pos.x - a.pos.x;
          const dz = b.pos.z - a.pos.z;
          const dy = b.pos.y - a.pos.y;
          const distSq = dx * dx + dz * dz;
          if (distSq < 9.6 && Math.abs(dy) < 1.8 && distSq > 0.001) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;
            const push = (3.1 - dist) * 0.5;
            a.pos.x -= nx * push;
            a.pos.z -= nz * push;
            b.pos.x += nx * push;
            b.pos.z += nz * push;
            a.vel.x -= nx * 4;
            a.vel.z -= nz * 4;
            b.vel.x += nx * 4;
            b.vel.z += nz * 4;
          }
        }
      }

      // Ball physics (skip during Rings Mode!)
      if (this.matchConfig?.kind === 'rings') continue;
      const gravity = isHoops ? 17.5 : isPuck ? 26 : 22.5;
      this.ballVel.y -= gravity * sdt;
      this.ballPos.addScaledVector(this.ballVel, sdt);

      // Air drag
      this.ballVel.multiplyScalar(isDropshot ? 0.9992 : 0.9985);

      const ballR = isPuck ? 0.45 : FIELD.BALL_RADIUS;
      const bounce = isPuck ? 0.35 : isDropshot ? 0.88 : isHoops ? 0.86 : 0.78;

      // Ground bounce
      if (this.ballPos.y < ballR) {
        this.ballPos.y = ballR;
        if (Math.abs(this.ballVel.y) > 2.5) {
          this.ballVel.y = -this.ballVel.y * bounce;
          this.sound.playBallHit(Math.min(0.6, Math.abs(this.ballVel.y) / 30));
        } else {
          this.ballVel.y = 0;
        }
        // Ground friction
        this.ballVel.x *= isPuck ? 0.9975 : 0.994;
        this.ballVel.z *= isPuck ? 0.9975 : 0.994;
      }

      // Ceiling bounce
      if (this.ballPos.y > FIELD.HEIGHT - ballR) {
        this.ballPos.y = FIELD.HEIGHT - ballR;
        this.ballVel.y = -Math.abs(this.ballVel.y) * 0.75;
      }

      // Side walls
      if (Math.abs(this.ballPos.x) > FIELD.HALF_W - ballR) {
        const sign = Math.sign(this.ballPos.x);
        this.ballPos.x = sign * (FIELD.HALF_W - ballR);
        this.ballVel.x = -this.ballVel.x * bounce;
        if (Math.abs(this.ballVel.x) > 4) this.sound.playBallHit(0.35);
      }

      // 45-degree chamfered corner walls (matches octagonal arena geometry)
      const ballCornerLimit = FIELD.HALF_W + FIELD.HALF_L - FIELD.CORNER_CUT - ballR * Math.SQRT2;
      const ballCornerSum = Math.abs(this.ballPos.x) + Math.abs(this.ballPos.z);
      if (ballCornerSum > ballCornerLimit) {
        const nx = -Math.sign(this.ballPos.x || 1) * Math.SQRT1_2;
        const nz = -Math.sign(this.ballPos.z || 1) * Math.SQRT1_2;
        const pen = (ballCornerSum - ballCornerLimit) * Math.SQRT1_2;
        this.ballPos.x += nx * pen;
        this.ballPos.z += nz * pen;
        const vn = this.ballVel.x * nx + this.ballVel.z * nz;
        if (vn < 0) {
          this.ballVel.x -= (1 + bounce) * vn * nx;
          this.ballVel.z -= (1 + bounce) * vn * nz;
          if (Math.abs(vn) > 4) this.sound.playBallHit(0.35);
        }
      }

      // End walls + goal detection
      const inGoalX = Math.abs(this.ballPos.x) < FIELD.GOAL_HALF_W - (isPuck ? 0.6 : ballR * 0.35);
      const inGoalY = this.ballPos.y < (isHoops ? FIELD.GOAL_HEIGHT + 2.5 : FIELD.GOAL_HEIGHT - ballR * 0.2);

      if (Math.abs(this.ballPos.z) > FIELD.HALF_L - ballR) {
        if (inGoalX && inGoalY) {
          const scoredIntoOrange = this.ballPos.z < 0;
          if (!this.onlineMode && Math.abs(this.ballPos.z) > FIELD.HALF_L + ballR * 0.45 && this.goalPauseTimer <= 0 && this.trainingResetDelay <= 0) {
            this.onGoalScored(scoredIntoOrange ? 'blue' : 'orange');
          }
          // Back of goal net cap
          if (Math.abs(this.ballPos.z) > FIELD.HALF_L + FIELD.GOAL_DEPTH - ballR) {
            this.ballPos.z = Math.sign(this.ballPos.z) * (FIELD.HALF_L + FIELD.GOAL_DEPTH - ballR);
            this.ballVel.z = -this.ballVel.z * 0.3;
          }
        } else {
          this.ballPos.z = Math.sign(this.ballPos.z) * (FIELD.HALF_L - ballR);
          this.ballVel.z = -this.ballVel.z * bounce;
          if (Math.abs(this.ballVel.z) > 4) this.sound.playBallHit(0.4);
        }
      }

      // Car-vs-Ball collision (crisp Rocket League hit impulse!)
      for (const car of this.cars) {
        const hitRadius = isPuck ? FIELD.BALL_RADIUS * 1.4 : FIELD.BALL_RADIUS + 1.5;
        const dx = this.ballPos.x - car.pos.x;
        const dy = this.ballPos.y - (car.pos.y + 0.95);
        const dz = this.ballPos.z - car.pos.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < hitRadius * hitRadius && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;

          const overlap = hitRadius - dist;
          this.ballPos.x += nx * overlap;
          this.ballPos.y += ny * overlap;
          this.ballPos.z += nz * overlap;

          const carSpeed = car.vel.length();
          const dodgeBonus = car.flipTimer > 0 ? 15.5 : 0;
          const hitPower = Math.max(9.5, carSpeed * 1.18 + dodgeBonus);

          // Blend car velocity direction with surface normal for clean aimed shots
          const fx = -Math.sin(car.yaw);
          const fz = -Math.cos(car.yaw);
          this.ballVel.x = nx * hitPower * 0.62 + fx * hitPower * 0.42 + car.vel.x * 0.48;
          this.ballVel.z = nz * hitPower * 0.62 + fz * hitPower * 0.42 + car.vel.z * 0.48;
          this.ballVel.y = Math.max(this.ballVel.y * 0.35, ny * hitPower * 0.52 + 4.2 + (isHoops ? 5.5 : 0));

          // Cap absurd ball speeds
          const bSpeed = this.ballVel.length();
          if (bSpeed > 58) this.ballVel.multiplyScalar(58 / bSpeed);

          this.lastTouchedTeam = car.team;
          this.lastTouchedName = car.name;
          if (car.isPlayer) {
            this.playerTouches += 1;
            if (this.matchConfig?.kind === 'training' && this.matchConfig.trainingPack?.type === 'goalie' && !this.trainingBallSaved) {
              if (this.ballPos.z > 24 && this.ballVel.z < 2) {
                this.trainingBallSaved = true;
                this.trainingMade += 1;
                this.playerSaves += 1;
                this.trainingStatus = 'success';
                this.trainingResetDelay = 1.1;
                this.goalBanner = { active: true, scorer: this.playerName, team: 'blue', speedKph: Math.round(bSpeed * 2.5), label: 'SAVED!' };
              }
            }
          }

          this.ballSpin.set(this.ballVel.z * 0.14, (Math.random() - 0.5) * 3, -this.ballVel.x * 0.14);
          this.spawnBurst(this.ballPos, car.team === 'blue' ? '#38bdf8' : '#ff8c00', car.flipTimer > 0 ? 14 : 7, 14);
          this.sound.playBallHit(Math.min(1, hitPower / 32));
          if (car.isPlayer && hitPower > 20) this.shakeIntensity = 0.25;
        }
      }
    }

    // Update ball visuals
    this.ballMesh.position.copy(this.ballPos);
    if (!isPuck) {
      this.ballMesh.rotation.x += this.ballSpin.x * dt;
      this.ballMesh.rotation.z += this.ballSpin.z * dt;
      this.ballMesh.rotation.y += this.ballSpin.y * dt;
    } else {
      this.ballMesh.rotation.set(0, this.ballMesh.rotation.y + dt * 1.2, 0);
    }

    const heightRatio = THREE.MathUtils.clamp(this.ballPos.y / 14, 0, 1);
    this.ballIndicator.position.set(this.ballPos.x, 0.05, this.ballPos.z);
    this.ballIndicator.scale.setScalar(1 - heightRatio * 0.35);
    this.ballRing.position.set(this.ballPos.x, 0.07, this.ballPos.z);
    this.ballRing.scale.setScalar(1 + heightRatio * 0.45);
    (this.ballRing.material as THREE.MeshBasicMaterial).opacity = 0.65 - heightRatio * 0.3;

    // Continuous audio update from player car
    const player = this.cars.find((c) => c.isPlayer);
    if (player && acceptInput) {
      this.sound.updateContinuous(Math.min(1, player.vel.length() / 36), player.boosting, true);
    }
  }

  private integrateCar(
    car: CarEntity,
    throttle: number,
    steer: number,
    wantBoost: boolean,
    wantJump: boolean,
    drift: boolean,
    dt: number,
    pitchUp = false,
    pitchDown = false,
    analogPitch: number | null = null,
    airRollMode: 'none' | 'free' | 'left' | 'right' = 'none'
  ): void {
    const isRings = this.matchConfig?.kind === 'rings';
    const fx = -Math.sin(car.yaw);
    const fz = -Math.cos(car.yaw);
    const rx = Math.cos(car.yaw);
    const rz = -Math.sin(car.yaw);

    const forwardSpeed = car.vel.x * fx + car.vel.z * fz;
    const lateralSpeed = car.vel.x * rx + car.vel.z * rz;

    const maxSpeed = isRings ? 34 : 30.5;
    const maxBoostSpeed = isRings ? 46 : 42.5;

    if (car.onGround) {
      const accel = throttle >= 0 ? 36 : 30;
      if (Math.abs(throttle) > 0.05) {
        car.vel.x += fx * throttle * accel * dt;
        car.vel.z += fz * throttle * accel * dt;
      } else {
        car.vel.x *= Math.pow(0.28, dt);
        car.vel.z *= Math.pow(0.28, dt);
      }

      const grip = drift ? 2.4 : 9.4;
      const dampLat = lateralSpeed * Math.exp(-grip * dt);
      const latDelta = dampLat - lateralSpeed;
      car.vel.x += rx * latDelta;
      car.vel.z += rz * latDelta;

      const speedFactor = THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 7, 0.25, 1);
      const turnDir = forwardSpeed >= -1 ? 1 : -1;
      const turnRate = (drift ? 3.5 : 2.65) * speedFactor * turnDir;
      car.yaw += steer * turnRate * dt;
      car.airPitch = THREE.MathUtils.damp(car.airPitch, 0, 12, dt);
      car.airRoll = THREE.MathUtils.damp(car.airRoll, 0, 12, dt);
    } else {
      // Authentic Rocket League Air Roll: ALWAYS spin RIGHT consistently regardless of direction/steering!
      const rollSpinSpeed = 6.2; // crisp RL barrel-roll speed (rad/s)
      if (airRollMode !== 'none') {
        car.airRoll -= rollSpinSpeed * dt;
        car.yaw += steer * (isRings ? 2.55 : 2.2) * dt;
      } else {
        const airTurnRate = isRings ? 2.85 : 2.45;
        car.yaw += steer * airTurnRate * dt;
        // Smoothly unwind multiple full spins back to upright banking
        const wrapped = ((car.airRoll + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        car.airRoll = THREE.MathUtils.damp(wrapped, steer * 0.42, 7.5, dt);
      }

      if (analogPitch !== null) {
        // Direct analog thumb aiming: push stick UP -> nose aims UP, DOWN -> nose aims DOWN, center -> level hover!
        const targetPitch = analogPitch * 1.15;
        car.airPitch = THREE.MathUtils.damp(car.airPitch, targetPitch, 9.5, dt);
      } else {
        const pitchInput = (pitchUp ? 1 : 0) - (pitchDown ? 1 : 0);
        if (pitchInput !== 0) {
          car.airPitch = THREE.MathUtils.clamp(car.airPitch + pitchInput * 2.5 * dt, -1.05, 1.15);
        } else {
          const restPitch = isRings && wantBoost ? 0.14 : 0.0;
          car.airPitch = THREE.MathUtils.damp(car.airPitch, restPitch, 2.8, dt);
        }
      }

      // Gentle air stabilization so carving mid-air feels silky like Rocket League
      if (isRings) {
        const dampLat = lateralSpeed * Math.exp(-2.8 * dt);
        const latDelta = dampLat - lateralSpeed;
        car.vel.x += rx * latDelta;
        car.vel.z += rz * latDelta;
      }
    }

    // Authentic Rocket League Jump (1st tap) & Guaranteed Flip Dodge (2nd tap!)
    if (wantJump) {
      if (car.onGround) {
        car.vel.y = isRings ? 13.5 : 11.4;
        car.onGround = false;
        car.hasDoubleJump = true;
        car.airPitch = isRings ? 0.28 : 0.12;
        if (car.isPlayer) this.sound.playJump(false);
      } else if (car.hasDoubleJump) {
        car.hasDoubleJump = false;
        const flipInputY = analogPitch !== null ? analogPitch : throttle;
        const hasDir = Math.abs(flipInputY) > 0.12 || Math.abs(steer) > 0.12;
        // If no direction is held, ALWAYS perform a crisp Front Flip (شقلبة أمامية)!
        const dirZ = hasDir ? flipInputY : 1;
        const dirX = hasDir ? steer : 0;
        const mag = Math.hypot(dirX, dirZ) || 1;
        const nz = dirZ / mag;
        const nx = dirX / mag;

        car.flipTimer = 0.44;
        car.flipDirX = nx;
        car.flipDirZ = nz;
        const dashFwd = nz * 17.5;
        const dashSide = -nx * 14.0;
        car.vel.x += fx * dashFwd + rx * dashSide;
        car.vel.z += fz * dashFwd + rz * dashSide;
        car.vel.y = Math.max(car.vel.y * 0.35 + (isRings ? 6.0 : 3.2), isRings ? 7.0 : 4.5);
        this.spawnBurst(car.pos, '#7dd3fc', 12, 11);
        if (car.isPlayer) this.sound.playJump(true);
      }
    }

    // Authentic 3D Rocket Boost: strictly accelerates along the car's nose direction!
    car.boosting = wantBoost && car.boost > 0.5;
    if (car.boosting) {
      const freeBoost =
        this.matchConfig?.kind === 'freeplay' ||
        this.matchConfig?.kind === 'training' ||
        isRings;
      if (!freeBoost) car.boost = Math.max(0, car.boost - 32 * dt);

      if (car.onGround) {
        car.vel.x += fx * 38 * dt;
        car.vel.z += fz * 38 * dt;
      } else {
        const boostPower = isRings ? 42 : 38;
        const cosP = Math.cos(car.airPitch);
        const sinP = Math.sin(car.airPitch);
        // True 3D nose-vector propulsion
        car.vel.x += fx * boostPower * cosP * dt;
        car.vel.z += fz * boostPower * cosP * dt;
        // Authentic upward rocket thrust + subtle hover lift so aiming straight flies level!
        const hoverAssist = isRings ? 15.0 : 21.0;
        car.vel.y += (sinP * boostPower + hoverAssist) * dt;
        if (car.vel.y > 26) car.vel.y = 26;
        if (car.vel.y < -26) car.vel.y = -26;
      }

      if (Math.random() < (this.isSoftwareGl ? 0.35 : 0.8)) {
        const bDef = BOOSTS.find((b) => b.id === this.loadout.boost) || BOOSTS[0];
        this.spawnExhaust(car, bDef.outer);
      }
    }

    // Speed clamp
    const hSpeed = Math.hypot(car.vel.x, car.vel.z);
    const cap = car.boosting ? maxBoostSpeed : maxSpeed;
    if (hSpeed > cap && car.flipTimer <= 0) {
      const ratio = cap / hSpeed;
      car.vel.x *= ratio;
      car.vel.z *= ratio;
    }

    // Gravity & Integrate position
    if (isRings && this.ringsHoverTimer > 0 && car.isPlayer) {
      this.ringsHoverTimer = Math.max(0, this.ringsHoverTimer - dt);
      car.vel.y *= Math.pow(0.15, dt);
    } else {
      const gravity = isRings ? 14.5 : 24.5;
      car.vel.y -= gravity * dt;
    }
    if (isRings && !car.onGround && !car.boosting) {
      car.vel.y *= Math.pow(0.76, dt);
    }
    car.pos.addScaledVector(car.vel, dt);

    // Floor / Floating Pads collision
    if (isRings) {
      let landed = false;
      for (const pad of this.ringsPads) {
        if (
          Math.abs(car.pos.x - pad.x) <= pad.halfW &&
          Math.abs(car.pos.z - pad.z) <= pad.halfL &&
          car.prevPos.y >= pad.y - 0.8 &&
          car.pos.y <= pad.y &&
          car.vel.y <= 0.5
        ) {
          car.pos.y = pad.y;
          car.vel.y = 0;
          car.onGround = true;
          car.hasDoubleJump = true;
          car.airPitch = 0;
          car.airRoll = 0;
          landed = true;
          break;
        }
      }
      if (!landed) {
        car.onGround = false;
      }
    } else if (car.pos.y <= 0) {
      car.pos.y = 0;
      if (car.vel.y < -8 && car.isPlayer) this.shakeIntensity = 0.14;
      car.vel.y = 0;
      car.onGround = true;
      car.hasDoubleJump = true;
      car.airPitch = 0;
      car.airRoll = 0;
      if (car.flipTimer <= 0) {
        car.flipVisualPitch = THREE.MathUtils.damp(car.flipVisualPitch, 0, 14, dt);
        car.flipVisualRoll = THREE.MathUtils.damp(car.flipVisualRoll, 0, 14, dt);
      }
    }

    // Arena wall clamping for cars (disabled in Rings Mode so player flies freely!)
    if (!isRings) {
      const pad = 1.9;
      if (Math.abs(car.pos.x) > FIELD.HALF_W - pad) {
        car.pos.x = Math.sign(car.pos.x) * (FIELD.HALF_W - pad);
        car.vel.x *= -0.35;
      }
      if (Math.abs(car.pos.z) > FIELD.HALF_L - pad) {
        const insideGoal = Math.abs(car.pos.x) < FIELD.GOAL_HALF_W - pad;
        const limitZ = insideGoal ? FIELD.HALF_L + FIELD.GOAL_DEPTH - pad : FIELD.HALF_L - pad;
        if (Math.abs(car.pos.z) > limitZ) {
          car.pos.z = Math.sign(car.pos.z) * limitZ;
          car.vel.z *= -0.35;
        }
      }
      // 45-degree chamfered corner clamping for cars
      const carCornerLimit = FIELD.HALF_W + FIELD.HALF_L - FIELD.CORNER_CUT - pad * Math.SQRT2;
      const carCornerSum = Math.abs(car.pos.x) + Math.abs(car.pos.z);
      if (carCornerSum > carCornerLimit) {
        const nx = -Math.sign(car.pos.x || 1) * Math.SQRT1_2;
        const nz = -Math.sign(car.pos.z || 1) * Math.SQRT1_2;
        const pen = (carCornerSum - carCornerLimit) * Math.SQRT1_2;
        car.pos.x += nx * pen;
        car.pos.z += nz * pen;
        const vn = car.vel.x * nx + car.vel.z * nz;
        if (vn < 0) {
          car.vel.x -= 1.35 * vn * nx;
          car.vel.z -= 1.35 * vn * nz;
        }
      }
    }

    // Flip animation update
    if (car.flipTimer > 0) {
      car.flipTimer = Math.max(0, car.flipTimer - dt);
      const t = 1 - car.flipTimer / 0.44;
      car.flipVisualPitch = -car.flipDirZ * t * Math.PI * 2;
      car.flipVisualRoll = car.flipDirX * t * Math.PI * 2;
      if (car.flipTimer === 0) {
        car.flipVisualPitch = 0;
        car.flipVisualRoll = 0;
      }
    }

    // Sync 3D visuals with YXZ order so Air Roll spins crisply around the tilted nose!
    car.rig.root.position.copy(car.pos);
    car.rig.root.rotation.set(0, car.yaw, 0);
    car.rig.bodyGroup.rotation.order = 'YXZ';

    const bodyPitch =
      car.flipTimer > 0 ? car.flipVisualPitch : car.airPitch + (car.boosting && car.onGround ? -0.04 : 0);
    const bodyRoll =
      car.flipTimer > 0
        ? car.flipVisualRoll
        : car.airRoll + THREE.MathUtils.clamp(-steer * (Math.abs(forwardSpeed) / 36) * 0.14, -0.18, 0.18);
    car.rig.bodyGroup.rotation.set(bodyPitch, 0, bodyRoll);

    car.steerVisual = THREE.MathUtils.damp(car.steerVisual, steer * 0.48, 12, dt);
    for (const fp of car.rig.frontWheelSteer) fp.rotation.y = car.steerVisual;
    car.wheelSpin -= forwardSpeed * dt * 1.9;
    for (const w of car.rig.wheels) w.rotation.x = car.wheelSpin;

    const coneScaleY = car.boosting ? 1.3 + Math.random() * 0.65 : throttle > 0.2 ? 0.28 : 0.12;
    const coneScaleXZ = car.boosting ? 1.0 : 0.42;
    for (const c of car.rig.boostCones) {
      c.scale.set(coneScaleXZ, coneScaleY, coneScaleXZ);
    }
    if (car.rig.boostLights) {
      car.rig.boostLights.intensity = car.boosting ? 3.2 : 0.35;
    }
  }

  private computeBotInput(car: CarEntity): {
    throttle: number;
    steer: number;
    boost: boolean;
    jump: boolean;
    drift: boolean;
  } {
    const diff = this.matchConfig?.difficulty || 'pro';
    const targetGoalZ = car.team === 'blue' ? -FIELD.HALF_L : FIELD.HALF_L;

    // Aim slightly behind the ball relative to enemy goal
    const ballToGoalX = -this.ballPos.x;
    const ballToGoalZ = targetGoalZ - this.ballPos.z;
    const len = Math.hypot(ballToGoalX, ballToGoalZ) || 1;
    const offset = car.aiRole === 'defender' ? 9.5 : 4.2;

    let tx = this.ballPos.x - (ballToGoalX / len) * offset;
    let tz = this.ballPos.z - (ballToGoalZ / len) * offset;

    if (car.aiRole === 'defender') {
      const ownGoalZ = -targetGoalZ;
      tx = THREE.MathUtils.clamp(tx * 0.65, -14, 14);
      tz = THREE.MathUtils.lerp(tz, ownGoalZ * 0.72, 0.45);
    }

    const dx = tx - car.pos.x;
    const dz = tz - car.pos.z;
    const dist = Math.hypot(dx, dz);

    // Desired yaw in local convention (-Z forward)
    const desiredYaw = Math.atan2(-dx, -dz);
    let angleDiff = desiredYaw - car.yaw;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const steerScale = diff === 'rookie' ? 0.72 : diff === 'pro' ? 0.92 : 1.0;
    const steer = THREE.MathUtils.clamp(angleDiff * 2.2, -1, 1) * steerScale;
    const throttle = Math.abs(angleDiff) < 2.2 ? (diff === 'rookie' ? 0.72 : 1.0) : -0.45;
    const boost = diff !== 'rookie' && Math.abs(angleDiff) < 0.35 && dist > 10 && car.boost > 18;
    const ballDist = Math.hypot(this.ballPos.x - car.pos.x, this.ballPos.z - car.pos.z);
    const jump = diff === 'allstar' && ballDist < 7.5 && this.ballPos.y > 2.4 && this.ballPos.y < 6.2 && car.onGround;
    const drift = Math.abs(angleDiff) > 1.3;

    return { throttle, steer, boost, jump, drift };
  }

  private checkBoostPads(car: CarEntity): void {
    for (const p of this.arena.boostPads) {
      if (p.cooldown > 0) continue;
      const dx = car.pos.x - p.x;
      const dz = car.pos.z - p.z;
      const r = p.full ? 2.5 : 1.9;
      if (dx * dx + dz * dz < r * r && car.boost < 100) {
        car.boost = Math.min(100, car.boost + (p.full ? 100 : 12));
        p.cooldown = p.full ? 10 : 4;
        p.mesh.visible = false;
        if (car.isPlayer) this.sound.playBoostPickup(p.full);
        this.spawnBurst(_v1.set(p.x, 0.7, p.z), '#ffbe0b', p.full ? 10 : 4, 7);
      }
    }
  }

  private onGoalScored(scoringTeam: TeamColor): void {
    this.sound.playGoalExplosion();
    this.shakeIntensity = 1.25;

    const exDef = GOAL_EXPLOSIONS.find((g) => g.id === this.loadout.goalExplosion) || GOAL_EXPLOSIONS[0];
    const burstColor = scoringTeam === 'blue' ? exDef.color : '#ff6a00';
    this.spawnBurst(this.ballPos, burstColor, this.isSoftwareGl ? 32 : 70, 34);
    this.spawnBurst(this.ballPos, exDef.secondary, this.isSoftwareGl ? 18 : 35, 22);

    // Blast all cars outward dramatically!
    for (const c of this.cars) {
      const away = _v1.subVectors(c.pos, this.ballPos);
      const dist = Math.max(5, away.length());
      away.normalize();
      c.vel.addScaledVector(away, 520 / dist);
      c.vel.y += 18;
      c.onGround = false;
    }

    const ballSpeedKph = Math.round(this.ballVel.length() * 2.5);

    if (this.matchConfig?.kind === 'freeplay') {
      this.goalPauseTimer = 2.0;
      this.goalBanner = {
        active: true,
        scorer: this.playerName,
        team: scoringTeam,
        speedKph: ballSpeedKph,
      };
      return;
    }

    if (this.matchConfig?.kind === 'training') {
      if (this.matchConfig.trainingPack?.type === 'goalie') {
        this.trainingStatus = 'fail';
        this.goalBanner = { active: true, scorer: 'OPPONENT', team: 'orange', speedKph: ballSpeedKph, label: 'MISSED' };
      } else {
        this.trainingMade += 1;
        this.playerGoals += 1;
        this.trainingStatus = 'success';
        this.goalBanner = { active: true, scorer: this.playerName, team: 'blue', speedKph: ballSpeedKph, label: 'SHOT MADE!' };
      }
      this.goalPauseTimer = 1.9;
      return;
    }

    if (scoringTeam === 'blue') {
      this.blueScore += 1;
      if (this.lastTouchedTeam === 'blue' && this.lastTouchedName === this.playerName) {
        this.playerGoals += 1;
      }
    } else {
      this.orangeScore += 1;
    }

    this.goalPauseTimer = 3.2;
    this.goalBanner = {
      active: true,
      scorer: this.lastTouchedTeam === scoringTeam ? this.lastTouchedName : scoringTeam === 'blue' ? 'BLUE TEAM' : 'ORANGE TEAM',
      team: scoringTeam,
      speedKph: ballSpeedKph,
    };
  }

  private updateMatchCamera(dt: number): void {
    const player = this.cars.find((c) => c.isPlayer);
    if (!player) return;

    if (this.goalPauseTimer > 0) {
      // Dramatic celebration orbit around explosion site
      const a = this.elapsed * 0.9;
      _camDesired.set(this.ballPos.x + Math.sin(a) * 18, 6.5, this.ballPos.z + Math.cos(a) * 18);
      _camLook.copy(this.ballPos);
      this.camCurrentPos.lerp(_camDesired, 1 - Math.exp(-3.5 * dt));
      this.camCurrentLook.lerp(_camLook, 1 - Math.exp(-5 * dt));
      this.camera.position.copy(this.camCurrentPos);
      this.camera.lookAt(this.camCurrentLook);
      return;
    }

    const dist = this.options.cameraDistance;
    const height = this.options.cameraHeight;

    if (this.ballCam) {
      // Vector from ball to car projects camera right behind car facing the ball
      _v1.subVectors(player.pos, this.ballPos);
      _v1.y = 0;
      if (_v1.lengthSq() < 1) {
        _v1.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
      } else {
        _v1.normalize();
      }
      _camDesired.set(
        player.pos.x + _v1.x * dist,
        Math.max(2.2, player.pos.y + height),
        player.pos.z + _v1.z * dist
      );
      _camLook.set(
        THREE.MathUtils.lerp(player.pos.x, this.ballPos.x, 0.72),
        Math.max(1.2, THREE.MathUtils.lerp(player.pos.y + 1.5, this.ballPos.y, 0.62)),
        THREE.MathUtils.lerp(player.pos.z, this.ballPos.z, 0.72)
      );
    } else if (this.matchConfig?.kind === 'rings' && this.ringsData) {
      // Aerial Rings Camera: frames the flying car and looks smoothly toward the next floating ring!
      const nextRing = this.ringsData.rings[this.ringsCurrentIdx];
      _camDesired.set(
        player.pos.x + Math.sin(player.yaw) * (dist + 1.5),
        player.pos.y + height + 1.2 - Math.sin(player.airPitch) * 2.2,
        player.pos.z + Math.cos(player.yaw) * (dist + 1.5)
      );
      if (nextRing) {
        _camLook.set(
          THREE.MathUtils.lerp(player.pos.x - Math.sin(player.yaw) * 10, nextRing.x, 0.42),
          THREE.MathUtils.lerp(player.pos.y + 1.6, nextRing.y, 0.48),
          THREE.MathUtils.lerp(player.pos.z - Math.cos(player.yaw) * 10, nextRing.z, 0.42)
        );
      } else {
        _camLook.set(
          player.pos.x - Math.sin(player.yaw) * 14,
          player.pos.y + 1.8,
          player.pos.z - Math.cos(player.yaw) * 14
        );
      }
    } else {
      // Car Cam
      _camDesired.set(
        player.pos.x + Math.sin(player.yaw) * dist,
        Math.max(2.2, player.pos.y + height),
        player.pos.z + Math.cos(player.yaw) * dist
      );
      _camLook.set(
        player.pos.x - Math.sin(player.yaw) * 12,
        player.pos.y + 1.5,
        player.pos.z - Math.cos(player.yaw) * 12
      );
    }

    const smoothPos = 1 - Math.exp(-9.5 * dt);
    const smoothLook = 1 - Math.exp(-12 * dt);
    this.camCurrentPos.lerp(_camDesired, smoothPos);
    this.camCurrentLook.lerp(_camLook, smoothLook);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);

    // Dynamic FOV kick with boost / supersonic speed
    const speedKph = player.vel.length() * 2.5;
    const baseFov = THREE.MathUtils.clamp((this.options.fov - 100) * 0.6 + 64, 54, 78);
    const targetFov = baseFov + (speedKph > 78 ? 8 : speedKph > 55 ? 4 : 0) + (player.boosting ? 4 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        pt.mesh.visible = false;
        continue;
      }
      pt.mesh.position.addScaledVector(pt.vel, dt);
      pt.vel.y -= 10 * dt;
      const t = pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(pt.startScale * (1 - t * 0.72));
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }
  }

  private updateArenaDecor(dt: number): void {
    // Rotate glowing boost orbs & tick cooldowns
    for (const p of this.arena.boostPads) {
      if (p.cooldown > 0) {
        p.cooldown = Math.max(0, p.cooldown - dt);
        if (p.cooldown === 0) p.mesh.visible = true;
      }
      if (p.full && p.mesh.visible) {
        p.mesh.rotation.y += dt * 1.8;
        p.mesh.position.y = 1.45 + Math.sin(this.elapsed * 3.2 + p.id) * 0.22;
      }
    }

    // Pulse goal glow softly during celebrations
    const gPulse = this.goalPauseTimer > 0 ? 0.52 + Math.sin(this.elapsed * 18) * 0.2 : 0.28;
    (this.arena.orangeGoalGlow.material as THREE.MeshBasicMaterial).opacity = gPulse;
    (this.arena.blueGoalGlow.material as THREE.MeshBasicMaterial).opacity = gPulse;
  }

  private updateRingsLogic(dt: number): void {
    const data = this.ringsData;
    const player = this.cars.find((c) => c.isPlayer);
    if (!data || !player) return;

    player.boost = 100; // Unlimited rocket boost in Rings Mode!

    const target = data.rings[this.ringsCurrentIdx];
    if (target) {
      if (this.ringsBeacon) {
        this.ringsBeacon.position.set(
          target.x,
          target.y + target.radius + 2.8 + Math.sin(this.elapsed * 5) * 0.7,
          target.z
        );
        this.ringsBeacon.rotation.y += dt * 3;
      }

      // Swept segment-to-point distance check so supersonic flights NEVER tunnel past a ring!
      const ax = player.prevPos.x;
      const ay = player.prevPos.y + 0.9;
      const az = player.prevPos.z;
      const bx = player.pos.x;
      const by = player.pos.y + 0.9;
      const bz = player.pos.z;
      const abx = bx - ax;
      const aby = by - ay;
      const abz = bz - az;
      const lenSq = abx * abx + aby * aby + abz * abz;
      let t = 0;
      if (lenSq > 1e-6) {
        t = ((target.x - ax) * abx + (target.y - ay) * aby + (target.z - az) * abz) / lenSq;
        t = THREE.MathUtils.clamp(t, 0, 1);
      }
      const cx = ax + abx * t;
      const cy = ay + aby * t;
      const cz = az + abz * t;
      const dist = Math.hypot(cx - target.x, cy - target.y, cz - target.z);

      if (dist <= target.radius + 2.2) {
        this.sound.playRingPass(target.isFinish);
        this.spawnBurst(_v1.set(target.x, target.y, target.z), target.isFinish ? '#facc15' : '#22c55e', 20, 18);
        const passedMesh = this.ringsMeshes[this.ringsCurrentIdx];
        if (passedMesh) {
          const mat = passedMesh.material as THREE.MeshStandardMaterial;
          mat.color.set('#22c55e');
          mat.emissive.set('#22c55e');
          mat.emissiveIntensity = 0.35;
          mat.transparent = true;
          mat.opacity = 0.4;
        }
        // Save checkpoint cleanly at this floating ring's real aerial altitude!
        this.ringsCheckpoint.set(target.x, Math.max(2.0, target.y - 0.8), target.z);
        this.ringsCheckpointYaw = target.yaw;
        this.ringsCheckpointAir = true;
        this.ringsCurrentIdx += 1;

        if (this.ringsCurrentIdx >= data.rings.length) {
          this.finishMatch();
          return;
        }
        const nextRing = data.rings[this.ringsCurrentIdx];
        const nextMesh = this.ringsMeshes[this.ringsCurrentIdx];
        if (nextMesh && nextRing) {
          const mat = nextMesh.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = 2.2;
        }
        this.emitHud();
      }
    }

    // Rescue cleanly if player falls far below the floating skyway or drifts way off course
    const fellTooLow = player.pos.y < -18;
    const nearCourse = data.trackPoints.some(
      (pt) => Math.hypot(player.pos.x - pt.x, player.pos.z - pt.z) < 52
    );
    if (fellTooLow || !nearCourse) {
      this.respawnAtRingsCheckpoint();
    }
  }

  private finishMatch(): void {
    if (!this.matchConfig) return;
    this.screen = 'postmatch';
    this.sound.updateContinuous(0, false, false);

    const isTraining = this.matchConfig.kind === 'training';
    const isRings = this.matchConfig.kind === 'rings';
    const won = isRings ? true : isTraining ? this.trainingMade > 0 : this.blueScore > this.orangeScore;
    const totalShots = this.matchConfig.trainingPack?.shots.length || 0;
    const xpEarned = isRings
      ? 140 + (this.matchConfig.ringsLevel || 1) * 6
      : isTraining
      ? 80 + this.trainingMade * 40
      : won
      ? 260 + this.playerGoals * 50
      : 120 + this.playerGoals * 30;
    const creditsEarned = isRings
      ? 90 + (this.matchConfig.ringsLevel || 1) * 4
      : isTraining
      ? 60 + this.trainingMade * 25
      : won
      ? 180 + this.playerGoals * 30
      : 75;
    const mmrDelta = this.matchConfig.ranked ? (won ? 18 : -14) : 0;

    this.onMatchEnd({
      blueScore: this.blueScore,
      orangeScore: this.orangeScore,
      won,
      goalsScored: this.playerGoals,
      savesMade: this.playerSaves,
      shotsTaken: this.playerTouches,
      xpEarned,
      creditsEarned,
      mmrDelta,
      isTraining,
      trainingMade: isTraining ? this.trainingMade : undefined,
      trainingTotal: isTraining ? totalShots : undefined,
      isRings,
      ringsLevel: isRings ? this.matchConfig.ringsLevel || 1 : undefined,
      ringsTimeSec: isRings ? this.ringsTimer : undefined,
      isTournament: this.matchConfig.playlist === 'tournament',
      tournamentRound: this.matchConfig.tournamentRound,
      matchTitle: this.matchConfig.title,
      config: this.matchConfig,
    });
  }

  private emitHud(): void {
    const player = this.cars.find((c) => c.isPlayer);
    const speedKph = player ? Math.round(player.vel.length() * 2.5) : 0;
    const pack = this.matchConfig?.trainingPack;

    this.onHudUpdate({
      blueScore: this.blueScore,
      orangeScore: this.orangeScore,
      timeRemaining: this.timeRemaining,
      isOvertime: this.isOvertime,
      boost: player ? Math.round(player.boost) : 0,
      speedKph,
      supersonic: speedKph >= 82,
      ballCam: this.ballCam,
      countdown: this.countdown,
      goFlash: this.goFlash,
      goalBanner: this.goalBanner,
      training:
        this.matchConfig?.kind === 'training' && pack
          ? {
              packName: pack.name,
              type: pack.type,
              shotIndex: Math.min(this.trainingShotIdx, pack.shots.length - 1),
              totalShots: pack.shots.length,
              shotTimer: Math.max(0, this.trainingShotTimer),
              madeCount: this.trainingMade,
              attemptStatus: this.trainingStatus,
            }
          : null,
      rings:
        this.matchConfig?.kind === 'rings' && this.ringsData
          ? {
              level: this.ringsData.level,
              passed: this.ringsCurrentIdx,
              total: this.ringsData.rings.length,
              timerSec: this.ringsTimer,
            }
          : null,
      matchTitle: this.customArenaName
        ? `${this.customArenaName}${this.customBallName ? ` · ${this.customBallName}` : ''}`
        : this.matchConfig?.title || 'MATCH',
      kind: this.matchConfig?.kind || 'match',
      mutator: this.matchConfig?.mutator || 'standard',
      rumbleReady: this.rumbleTimer <= 0,
      rumbleName: this.rumbleName,
      onlineInfo: this.onlineMode
        ? {
            mode: this.onlineRoomMode,
            code: this.onlineRoomCode,
            playerCount: this.onlinePlayerCount,
          }
        : null,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.clearRingsCourse();
    this.clearMatchCars();
    for (const rec of this.partyShowcaseCars.values()) {
      this.scene.remove(rec.rig.root);
      this.disposeNameplateSprite(rec.nameSprite);
      rec.rig.dispose();
    }
    this.partyShowcaseCars.clear();
    this.disposeNameplateSprite(this.heroNameSprite);
    this.heroNameSprite = null;
    this.heroRig.dispose();
    if (this.customArenaNode) {
      this.scene.remove(this.customArenaNode);
      this.customArenaNode = null;
    }
    this.arena.dispose();
    this.ballTex?.dispose();
    this.ballMesh.geometry.dispose();
    (this.ballMesh.material as THREE.Material).dispose();
    this.particleGeo.dispose();
    for (const pt of this.particles) (pt.mesh.material as THREE.Material).dispose();
    this.sound.dispose();
    this.renderer.dispose();
    if (dom.parentNode) dom.parentNode.removeChild(dom);
  }
}
