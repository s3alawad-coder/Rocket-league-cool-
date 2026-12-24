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
  applyCustomGlbToRig,
  parseCustomArenaModel,
  parseCustomBallModel,
  parseCustomGlb,
} from './customCarLoader';
import {
  BotSettings,
  CustomAssetSlot,
  DEFAULT_BOT_SETTINGS,
  loadBotSettings,
  loadCustomAsset,
} from '../utils/customModelStore';
import { createBallTexture, createContactShadowTexture } from './textures';

interface CarEntity {
  id: string;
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
  private customBotTemplate: THREE.Group | null = null;
  private customBotYawDeg = 0;
  private customBallTemplate: THREE.Group | null = null;
  private customArenaTemplate: THREE.Group | null = null;
  private customArenaNode: THREE.Group | null = null;
  private customArenaYawDeg = 0;
  private customArenaScale = 1;
  private customArenaName = '';
  private customBallName = '';
  private botSettings: BotSettings = { ...DEFAULT_BOT_SETTINGS, names: [...DEFAULT_BOT_SETTINGS.names] };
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
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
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

    // Restore bot settings & any user-imported 3D assets from IndexedDB
    this.botSettings = loadBotSettings();
    const restoreAllAssets = async () => {
      const slots: CustomAssetSlot[] = ['player_car', 'bot_car', 'ball', 'arena'];
      for (const slot of slots) {
        try {
          const saved = await loadCustomAsset(slot);
          if (!saved) continue;
          if (slot === 'player_car') {
            this.customGlbYawDeg = saved.meta.yawOffsetDeg || 0;
            this.customGlbTemplate = await parseCustomGlb(saved.buffer, saved.meta.fileName);
            this.applyCustomModelToActiveCars();
          } else if (slot === 'bot_car') {
            this.customBotYawDeg = saved.meta.yawOffsetDeg || 0;
            this.customBotTemplate = await parseCustomGlb(saved.buffer, saved.meta.fileName, '#38bdf8');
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
    };
    void restoreAllAssets();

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
    if (action === 'reset') this.resetKickoff(true);
    else this.freePlayCommand(action);
  }

  public setScreen(screen: Screen): void {
    this.screen = screen;
    if (screen === 'menu' || screen === 'play' || screen === 'training' || screen === 'garage' || screen === 'shop' || screen === 'pass' || screen === 'career' || screen === 'options' || screen === 'club' || screen === 'event') {
      this.clearMatchCars();
      this.swapArena('champions');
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
    applyCustomGlbToRig(this.heroRig, this.customGlbTemplate, this.customGlbYawDeg);
    this.scene.add(this.heroRig.root);
  }

  private applyCustomModelToActiveCars(): void {
    applyCustomGlbToRig(this.heroRig, this.customGlbTemplate, this.customGlbYawDeg);
    for (const c of this.cars) {
      if (c.isPlayer) {
        applyCustomGlbToRig(c.rig, this.customGlbTemplate, this.customGlbYawDeg);
      } else {
        applyCustomGlbToRig(c.rig, this.customBotTemplate, this.customBotYawDeg);
      }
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
    };
    // Immediately rename active bots if inside a match
    const names = this.botSettings.names;
    let botIdx = 0;
    for (const c of this.cars) {
      if (!c.isPlayer) {
        c.name = names[botIdx % names.length] || BOT_NAMES[botIdx % BOT_NAMES.length];
        botIdx++;
      }
    }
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
    for (const c of this.cars) {
      this.scene.remove(c.rig.root);
      c.rig.dispose();
    }
    this.cars = [];
  }

  public startMatch(config: MatchConfig): void {
    this.sound.unlock();
    this.matchConfig = config;
    this.screen = 'playing';
    this.swapArena(config.arena);
    this.clearMatchCars();
    this.heroRig.root.visible = false;
    this.ballMesh.visible = true;
    this.ballIndicator.visible = true;
    this.ballRing.visible = true;
    this.setBallPuckMode(config.mutator === 'snowday');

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
    this.ballCam = this.options.ballCamDefault;
    this.keys.clear();

    // Spawn Player (Blue Team defending +Z, attacking -Z)
    const playerCar = this.createCarEntity('player', this.playerName, true, 'blue', this.loadout);
    this.cars.push(playerCar);

    if (config.kind === 'match') {
      if (!config.noBots) {
        const botNames = this.botSettings.names.length > 0 ? this.botSettings.names : BOT_NAMES;
        const pickBotBody = (idx: number): CarLoadout['body'] => {
          if (this.botSettings.bodyMode !== 'mixed') return this.botSettings.bodyMode;
          return idx === 0 ? 'octane' : idx === 1 ? 'dominus' : 'fennec';
        };
        // Teammate bots
        for (let i = 1; i < config.teamSize; i++) {
          const bLoadout: CarLoadout = {
            ...this.loadout,
            body: pickBotBody(i),
            topper: 'none',
            decal: 'stripes',
          };
          this.cars.push(
            this.createCarEntity(`blue_bot_${i}`, botNames[i % botNames.length] || BOT_NAMES[i % BOT_NAMES.length], false, 'blue', bLoadout)
          );
        }
        // Opponent Orange bots
        for (let i = 0; i < config.teamSize; i++) {
          const oLoadout: CarLoadout = {
            ...this.loadout,
            body: pickBotBody(i),
            decal: i % 2 === 0 ? 'flames' : 'tech',
            topper: 'none',
          };
          this.cars.push(
            this.createCarEntity(
              `orange_bot_${i}`,
              botNames[(i + 3) % botNames.length] || BOT_NAMES[(i + 3) % BOT_NAMES.length],
              false,
              'orange',
              oLoadout
            )
          );
        }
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
    if (this.matchConfig) {
      this.startMatch(this.matchConfig);
    }
  }

  private createCarEntity(
    id: string,
    name: string,
    isPlayer: boolean,
    team: TeamColor,
    loadout: CarLoadout
  ): CarEntity {
    const rig = buildBattleCar(loadout, team, this.maxAniso, {
      isHero: isPlayer,
      disablePointLight: this.isSoftwareGl || !isPlayer,
    });
    if (isPlayer && this.customGlbTemplate) {
      applyCustomGlbToRig(rig, this.customGlbTemplate, this.customGlbYawDeg);
    } else if (!isPlayer && this.customBotTemplate) {
      applyCustomGlbToRig(rig, this.customBotTemplate, this.customBotYawDeg);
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
      { x: 0, z: 32, yaw: 0 },
      { x: -12, z: 24, yaw: -0.35 },
      { x: 12, z: 24, yaw: 0.35 },
      { x: 0, z: 40, yaw: 0 },
    ];
    const orangeSlots = [
      { x: 0, z: -32, yaw: Math.PI },
      { x: 12, z: -24, yaw: Math.PI - 0.35 },
      { x: -12, z: -24, yaw: Math.PI + 0.35 },
      { x: 0, z: -40, yaw: Math.PI },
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

    // Rotate showcase ball slowly in menu
    this.ballMesh.position.copy(this.ballPos);
    this.ballMesh.rotation.y += dt * 0.22;
    this.ballIndicator.position.set(this.ballPos.x, 0.05, this.ballPos.z);
    this.ballRing.position.set(this.ballPos.x, 0.07, this.ballPos.z);

    // Dramatic low-angle heroic 3/4 Rocket League main menu camera
    const dist = this.screen === 'garage' || this.screen === 'shop' ? 6.6 : 7.8;
    const offsetX = this.screen === 'menu' ? -0.9 : 0;
    const targetX = this.heroRig.root.position.x + Math.sin(this.orbitYaw) * dist;
    const targetY = Math.max(1.15, 0.95 + Math.sin(this.orbitPitch) * dist * 0.62);
    const targetZ = this.heroRig.root.position.z + Math.cos(this.orbitYaw) * dist;

    _camDesired.set(targetX, targetY, targetZ);
    _camLook.set(
      this.heroRig.root.position.x + offsetX,
      this.screen === 'garage' || this.screen === 'shop' ? 0.92 : 1.02,
      this.heroRig.root.position.z - 0.15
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

        if (acceptInput) {
          if (car.isPlayer) {
            const kFwd = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
            const kBack = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
            const kLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
            const kRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
            throttle = kFwd - kBack || this.virtual.throttle;
            steer = kLeft - kRight || this.virtual.steer;
            boost = this.keys.has('KeyF') || this.keys.has('KeyJ') || this.pointerBoost || this.virtual.boost;
            drift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtual.drift;
            if (this.jumpEdge) {
              jump = true;
              this.jumpEdge = false;
            }
          } else {
            const ai = this.computeBotInput(car);
            throttle = ai.throttle;
            steer = ai.steer;
            boost = ai.boost;
            jump = ai.jump;
            drift = ai.drift;
          }
        }

        this.integrateCar(car, throttle, steer, boost, jump, drift, sdt);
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

      // Ball physics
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

      // End walls + goal detection
      const inGoalX = Math.abs(this.ballPos.x) < FIELD.GOAL_HALF_W - (isPuck ? 0.6 : ballR * 0.35);
      const inGoalY = this.ballPos.y < (isHoops ? FIELD.GOAL_HEIGHT + 2.5 : FIELD.GOAL_HEIGHT - ballR * 0.2);

      if (Math.abs(this.ballPos.z) > FIELD.HALF_L - ballR) {
        if (inGoalX && inGoalY) {
          const scoredIntoOrange = this.ballPos.z < 0;
          if (Math.abs(this.ballPos.z) > FIELD.HALF_L + ballR * 0.45 && this.goalPauseTimer <= 0 && this.trainingResetDelay <= 0) {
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
    dt: number
  ): void {
    const fx = -Math.sin(car.yaw);
    const fz = -Math.cos(car.yaw);
    const rx = Math.cos(car.yaw);
    const rz = -Math.sin(car.yaw);

    const forwardSpeed = car.vel.x * fx + car.vel.z * fz;
    const lateralSpeed = car.vel.x * rx + car.vel.z * rz;

    // Ground acceleration / brake / reverse
    const maxSpeed = 30.5;
    const maxBoostSpeed = 42.5;

    if (car.onGround) {
      const accel = throttle >= 0 ? 36 : 30;
      if (Math.abs(throttle) > 0.05) {
        car.vel.x += fx * throttle * accel * dt;
        car.vel.z += fz * throttle * accel * dt;
      } else {
        // Gentle coast drag
        car.vel.x *= Math.pow(0.28, dt);
        car.vel.z *= Math.pow(0.28, dt);
      }

      // Lateral tire grip (lower during powerslide drift!)
      const grip = drift ? 2.4 : 9.2;
      const dampLat = lateralSpeed * Math.exp(-grip * dt);
      const latDelta = dampLat - lateralSpeed;
      car.vel.x += rx * latDelta;
      car.vel.z += rz * latDelta;

      // Steering curve scaled by speed
      const speedFactor = THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 7, 0.2, 1);
      const turnDir = forwardSpeed >= -1 ? 1 : -1;
      const turnRate = (drift ? 3.5 : 2.55) * speedFactor * turnDir;
      car.yaw += steer * turnRate * dt;
    } else {
      // Responsive air control yaw
      car.yaw += steer * 2.1 * dt;
      // Subtle air pitch forward with throttle
      if (car.flipTimer <= 0) {
        car.flipVisualPitch = THREE.MathUtils.damp(car.flipVisualPitch, -throttle * 0.26, 6, dt);
      }
    }

    // Jump & Directional Flip Dodge
    if (wantJump) {
      if (car.onGround) {
        car.vel.y = 11.4;
        car.onGround = false;
        car.hasDoubleJump = true;
        if (car.isPlayer) this.sound.playJump(false);
      } else if (car.hasDoubleJump) {
        car.hasDoubleJump = false;
        if (Math.abs(throttle) > 0.2 || Math.abs(steer) > 0.2) {
          // Crisp directional flip dodge!
          car.flipTimer = 0.42;
          car.flipDirX = steer;
          car.flipDirZ = throttle;
          const dashFwd = throttle * 16.5;
          const dashSide = -steer * 13.5;
          car.vel.x += fx * dashFwd + rx * dashSide;
          car.vel.z += fz * dashFwd + rz * dashSide;
          car.vel.y = Math.max(car.vel.y * 0.25, 3.8);
          this.spawnBurst(car.pos, '#e0f2fe', 8, 9);
        } else {
          // Vertical double jump
          car.vel.y += 9.8;
        }
        if (car.isPlayer) this.sound.playJump(true);
      }
    }

    // Rocket Boost
    car.boosting = wantBoost && car.boost > 0.5;
    if (car.boosting) {
      const freeBoost = this.matchConfig?.kind === 'freeplay' || this.matchConfig?.kind === 'training';
      if (!freeBoost) car.boost = Math.max(0, car.boost - 32 * dt);
      const boostAccel = car.onGround ? 38 : 30;
      car.vel.x += fx * boostAccel * dt;
      car.vel.z += fz * boostAccel * dt;
      if (!car.onGround && throttle > 0) {
        car.vel.y += 16 * dt; // Aerial flying boost lift!
      }
      if (Math.random() < (this.isSoftwareGl ? 0.35 : 0.75)) {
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
    car.vel.y -= 26.5 * dt;
    car.pos.addScaledVector(car.vel, dt);

    if (car.pos.y <= 0) {
      car.pos.y = 0;
      if (car.vel.y < -8 && car.isPlayer) this.shakeIntensity = 0.14;
      car.vel.y = 0;
      car.onGround = true;
      car.hasDoubleJump = true;
      if (car.flipTimer <= 0) {
        car.flipVisualPitch = THREE.MathUtils.damp(car.flipVisualPitch, 0, 14, dt);
        car.flipVisualRoll = THREE.MathUtils.damp(car.flipVisualRoll, 0, 14, dt);
      }
    }

    // Arena wall clamping for cars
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

    // Flip animation update
    if (car.flipTimer > 0) {
      car.flipTimer = Math.max(0, car.flipTimer - dt);
      const t = 1 - car.flipTimer / 0.42;
      car.flipVisualPitch = -car.flipDirZ * t * Math.PI * 2;
      car.flipVisualRoll = car.flipDirX * t * Math.PI * 2;
      if (car.flipTimer === 0) {
        car.flipVisualPitch = 0;
        car.flipVisualRoll = 0;
      }
    }

    // Sync 3D visuals
    car.rig.root.position.copy(car.pos);
    car.rig.root.rotation.set(0, car.yaw, 0);

    const bodyPitch = car.flipTimer > 0 ? car.flipVisualPitch : car.flipVisualPitch + (car.boosting ? -0.05 : 0);
    const bodyRoll = car.flipTimer > 0 ? car.flipVisualRoll : THREE.MathUtils.clamp(-steer * (Math.abs(forwardSpeed) / 36) * 0.14, -0.18, 0.18);
    car.rig.bodyGroup.rotation.set(bodyPitch, 0, bodyRoll);

    // Steering & wheel spin
    car.steerVisual = THREE.MathUtils.damp(car.steerVisual, steer * 0.48, 12, dt);
    for (const fp of car.rig.frontWheelSteer) fp.rotation.y = car.steerVisual;
    car.wheelSpin -= forwardSpeed * dt * 1.9;
    for (const w of car.rig.wheels) w.rotation.x = car.wheelSpin;

    // Boost jet flame cone scale
    const coneScaleY = car.boosting ? 1.15 + Math.random() * 0.55 : throttle > 0.2 ? 0.28 : 0.12;
    const coneScaleXZ = car.boosting ? 0.95 : 0.42;
    for (const c of car.rig.boostCones) {
      c.scale.set(coneScaleXZ, coneScaleY, coneScaleXZ);
    }
    if (car.rig.boostLights) {
      car.rig.boostLights.intensity = car.boosting ? 2.8 : 0.35;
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

  private finishMatch(): void {
    if (!this.matchConfig) return;
    this.screen = 'postmatch';
    this.sound.updateContinuous(0, false, false);

    const isTraining = this.matchConfig.kind === 'training';
    const won = isTraining ? this.trainingMade > 0 : this.blueScore > this.orangeScore;
    const totalShots = this.matchConfig.trainingPack?.shots.length || 0;
    const xpEarned = isTraining ? 80 + this.trainingMade * 40 : won ? 260 + this.playerGoals * 50 : 120 + this.playerGoals * 30;
    const creditsEarned = isTraining ? 60 + this.trainingMade * 25 : won ? 180 + this.playerGoals * 30 : 75;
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
      matchTitle: this.customArenaName
        ? `${this.customArenaName}${this.customBallName ? ` · ${this.customBallName}` : ''}`
        : this.matchConfig?.title || 'MATCH',
      kind: this.matchConfig?.kind || 'match',
      mutator: this.matchConfig?.mutator || 'standard',
      rumbleReady: this.rumbleTimer <= 0,
      rumbleName: this.rumbleName,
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

    this.clearMatchCars();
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
