import { CarBodyId, CarLoadout } from '../types';
import { CarMeshRole, CustomColorMode } from '../game/customCarLoader';

export type CustomAssetSlot = 'player_car' | 'bot_car' | 'ball' | 'arena';

const DB_NAME = 'rl_custom_car_db';
const DB_VERSION = 2;
const STORE_LEGACY_MODELS = 'models';
const STORE_DEDUP_FILES = 'files';

const KEY_META_PREFIX = 'rl_custom_asset_meta_';
const LEGACY_KEY_META = 'rl_custom_car_meta';
const LEGACY_KEY_MODEL = 'hero_car';
const KEY_BOT_SETTINGS = 'rl_bot_settings_v1';
const KEY_SAVED_CARS = 'rl_saved_cars_v1';
const KEY_SAVED_BALLS = 'rl_saved_balls_v1';
const KEY_SAVED_ARENAS = 'rl_saved_arenas_v1';
const KEY_RINGS_PROGRESS = 'rl_rings_progress_v1';
const KEY_COMMUNITY_LOCAL = 'rl_community_gallery_v1';
const KEY_STORED_3D_FILES = 'rl_stored_3d_files_v1';

export interface Stored3DFileMeta {
  hash: string;
  fileName: string;
  sizeBytes: number;
  addedAt: number;
}

export interface CustomAssetMeta {
  fileName: string;
  customName: string;
  yawOffsetDeg: number;
  scale?: number;
  fileHash?: string;
  sizeBytes?: number;
  colorMode?: CustomColorMode;
  meshOverrides?: Record<string, CarMeshRole>;
  deduplicated?: boolean;
}

export interface BotSlotConfig {
  slotId: string; // e.g., 'blue_1', 'blue_2', 'blue_3', 'orange_0', 'orange_1', 'orange_2', 'orange_3'
  label: string;
  team: 'blue' | 'orange';
  name: string;
  body: CarBodyId;
  savedCarId?: string; // points to SavedCarDesign.id
  customFileHash?: string; // directly points to a deduplicated 3D file!
  customFileName?: string;
  customYawDeg?: number;
  useSharedCustomBot?: boolean;
}

export interface BotSettings {
  names: string[];
  bodyMode: 'mixed' | 'octane' | 'dominus' | 'fennec';
  slots?: BotSlotConfig[];
}

export interface SavedCarDesign {
  id: string;
  name: string;
  thumbnailDataUrl: string;
  loadout: CarLoadout;
  customFileHash?: string;
  customFileName?: string;
  yawOffsetDeg: number;
  colorMode: CustomColorMode;
  meshOverrides?: Record<string, CarMeshRole>;
  authorName: string;
  publishedId?: string;
  createdAt: number;
}

export interface SavedCustomAsset {
  id: string;
  kind: 'ball' | 'arena';
  name: string;
  thumbnailDataUrl: string;
  fileHash: string;
  fileName: string;
  yawOffsetDeg: number;
  scale: number;
  createdAt: number;
}

export interface RingsProgress {
  highestLevel: number; // 1..100 unlocked
  completedLevels: Record<number, number>; // level -> best time in seconds
}

export interface CommunityGalleryItem {
  id: string;
  ownerId?: string;
  name: string;
  authorName: string;
  thumbnailDataUrl: string;
  loadout: CarLoadout;
  customFileHash?: string;
  customFileName?: string;
  yawOffsetDeg: number;
  colorMode: CustomColorMode;
  meshOverrides?: Record<string, CarMeshRole>;
  shareCode: string;
  downloads: number;
  createdAt: number;
}

export const DEFAULT_BOT_SLOTS: BotSlotConfig[] = [
  { slotId: 'blue_1', label: 'Blue Bot 1', team: 'blue', name: 'Maverick', body: 'octane' },
  { slotId: 'blue_2', label: 'Blue Bot 2', team: 'blue', name: 'Viper', body: 'dominus' },
  { slotId: 'blue_3', label: 'Blue Bot 3', team: 'blue', name: 'Falcon', body: 'fennec' },
  { slotId: 'orange_0', label: 'Orange Bot 1', team: 'orange', name: 'Sundown', body: 'octane' },
  { slotId: 'orange_1', label: 'Orange Bot 2', team: 'orange', name: 'Iceman', body: 'dominus' },
  { slotId: 'orange_2', label: 'Orange Bot 3', team: 'orange', name: 'Racer', body: 'fennec' },
  { slotId: 'orange_3', label: 'Orange Bot 4', team: 'orange', name: 'Tex', body: 'octane' },
];

export const DEFAULT_BOT_SETTINGS: BotSettings = {
  names: ['Maverick', 'Viper', 'Falcon', 'Sundown', 'Iceman', 'Hollywood', 'Racer', 'Tex'],
  bodyMode: 'mixed',
  slots: DEFAULT_BOT_SLOTS,
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_LEGACY_MODELS)) {
        db.createObjectStore(STORE_LEGACY_MODELS);
      }
      if (!db.objectStoreNames.contains(STORE_DEDUP_FILES)) {
        db.createObjectStore(STORE_DEDUP_FILES);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function dbKey(slot: CustomAssetSlot): string {
  return slot === 'player_car' ? LEGACY_KEY_MODEL : slot;
}

function metaKey(slot: CustomAssetSlot): string {
  return slot === 'player_car' ? LEGACY_KEY_META : `${KEY_META_PREFIX}${slot}`;
}

/**
 * Compute SHA-256 content hash so identical files are stored offline ONLY ONCE.
 */
export async function computeFileHash(buffer: ArrayBuffer): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      const bytes = Array.from(new Uint8Array(digest));
      return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // fallback non-crypto hash for restricted contexts
  }
  const view = new Uint8Array(buffer);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const step = Math.max(1, Math.floor(view.length / 4096));
  for (let i = 0; i < view.length; i += step) {
    h1 ^= view[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= view[i] + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `fb_${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}_${buffer.byteLength}`;
}

/**
 * Store a binary file offline in IndexedDB keyed by SHA-256 hash.
 * If the exact same file already exists, it is NEVER duplicated!
 */
export async function putDeduplicatedFile(
  buffer: ArrayBuffer
): Promise<{ hash: string; deduplicated: boolean; sizeBytes: number }> {
  const hash = await computeFileHash(buffer);
  const sizeBytes = buffer.byteLength;
  try {
    const db = await openDb();
    const exists = await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE_DEDUP_FILES, 'readonly');
      const req = tx.objectStore(STORE_DEDUP_FILES).getKey(hash);
      req.onsuccess = () => resolve(req.result !== undefined);
      req.onerror = () => resolve(false);
    });

    if (!exists) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_DEDUP_FILES, 'readwrite');
        tx.objectStore(STORE_DEDUP_FILES).put(buffer, hash);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    db.close();
    return { hash, deduplicated: exists, sizeBytes };
  } catch {
    return { hash, deduplicated: false, sizeBytes };
  }
}

export async function getDeduplicatedFile(hash: string): Promise<ArrayBuffer | null> {
  if (!hash) return null;
  try {
    const db = await openDb();
    const buf = await new Promise<ArrayBuffer | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_DEDUP_FILES, 'readonly');
      const req = tx.objectStore(STORE_DEDUP_FILES).get(hash);
      req.onsuccess = () => resolve(req.result as ArrayBuffer | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return buf || null;
  } catch {
    return null;
  }
}

export async function getDeduplicatedStorageStats(): Promise<{ uniqueFiles: number; totalBytes: number }> {
  try {
    const db = await openDb();
    const keys = await new Promise<IDBValidKey[]>((resolve) => {
      const tx = db.transaction(STORE_DEDUP_FILES, 'readonly');
      const req = tx.objectStore(STORE_DEDUP_FILES).getAllKeys();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
    let totalBytes = 0;
    for (const k of keys) {
      const buf = await new Promise<ArrayBuffer | undefined>((resolve) => {
        const tx = db.transaction(STORE_DEDUP_FILES, 'readonly');
        const req = tx.objectStore(STORE_DEDUP_FILES).get(k);
        req.onsuccess = () => resolve(req.result as ArrayBuffer | undefined);
        req.onerror = () => resolve(undefined);
      });
      if (buf) totalBytes += buf.byteLength;
    }
    db.close();
    return { uniqueFiles: keys.length, totalBytes };
  } catch {
    return { uniqueFiles: 0, totalBytes: 0 };
  }
}

export function loadStored3DFiles(): Stored3DFileMeta[] {
  try {
    const raw = localStorage.getItem(KEY_STORED_3D_FILES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function registerStored3DFile(
  hash: string,
  fileName: string,
  sizeBytes: number
): Stored3DFileMeta[] {
  const prev = loadStored3DFiles();
  const exists = prev.find((f) => f.hash === hash);
  const next = exists
    ? prev.map((f) => (f.hash === hash ? { ...f, fileName: fileName || f.fileName } : f))
    : [{ hash, fileName, sizeBytes, addedAt: Date.now() }, ...prev];
  try {
    localStorage.setItem(KEY_STORED_3D_FILES, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function saveCustomAsset(
  slot: CustomAssetSlot,
  buffer: ArrayBuffer,
  meta: CustomAssetMeta
): Promise<{ hash: string; deduplicated: boolean }> {
  const res = await putDeduplicatedFile(buffer);
  registerStored3DFile(res.hash, meta.fileName, res.sizeBytes);
  const fullMeta: CustomAssetMeta = {
    ...meta,
    fileHash: res.hash,
    sizeBytes: res.sizeBytes,
    deduplicated: res.deduplicated,
  };
  try {
    localStorage.setItem(metaKey(slot), JSON.stringify(fullMeta));
  } catch {
    // ignore restricted storage errors
  }
  return { hash: res.hash, deduplicated: res.deduplicated };
}

export async function loadCustomAsset(
  slot: CustomAssetSlot
): Promise<{ buffer: ArrayBuffer; meta: CustomAssetMeta } | null> {
  try {
    const raw = localStorage.getItem(metaKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomAssetMeta> & { name?: string };
    const meta: CustomAssetMeta = {
      fileName: parsed.fileName || parsed.name || 'model.glb',
      customName: parsed.customName || (parsed.fileName || parsed.name || '').replace(/\.[^.]+$/, ''),
      yawOffsetDeg: parsed.yawOffsetDeg || 0,
      scale: parsed.scale || 1,
      fileHash: parsed.fileHash,
      sizeBytes: parsed.sizeBytes,
      colorMode: parsed.colorMode || 'auto',
      meshOverrides: parsed.meshOverrides || {},
    };

    if (meta.fileHash) {
      const dedupBuf = await getDeduplicatedFile(meta.fileHash);
      if (dedupBuf) return { buffer: dedupBuf, meta };
    }

    // Legacy fallback & automatic migration into deduplicated store
    const db = await openDb();
    const buffer = await new Promise<ArrayBuffer | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_LEGACY_MODELS, 'readonly');
      const req = tx.objectStore(STORE_LEGACY_MODELS).get(dbKey(slot));
      req.onsuccess = () => resolve(req.result as ArrayBuffer | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!buffer) return null;

    const migrated = await putDeduplicatedFile(buffer);
    meta.fileHash = migrated.hash;
    meta.sizeBytes = migrated.sizeBytes;
    localStorage.setItem(metaKey(slot), JSON.stringify(meta));
    return { buffer, meta };
  } catch {
    return null;
  }
}

export function loadCustomAssetMeta(slot: CustomAssetSlot): CustomAssetMeta | null {
  try {
    const raw = localStorage.getItem(metaKey(slot));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomAssetMeta> & { name?: string };
    return {
      fileName: parsed.fileName || parsed.name || 'model.glb',
      customName: parsed.customName || (parsed.fileName || parsed.name || '').replace(/\.[^.]+$/, ''),
      yawOffsetDeg: parsed.yawOffsetDeg || 0,
      scale: parsed.scale || 1,
      fileHash: parsed.fileHash,
      sizeBytes: parsed.sizeBytes,
      colorMode: parsed.colorMode || 'auto',
      meshOverrides: parsed.meshOverrides || {},
    };
  } catch {
    return null;
  }
}

export function updateCustomAssetMeta(
  slot: CustomAssetSlot,
  patch: Partial<CustomAssetMeta>
): CustomAssetMeta | null {
  const existing = loadCustomAssetMeta(slot);
  const next: CustomAssetMeta = {
    fileName: existing?.fileName || '',
    customName: existing?.customName || '',
    yawOffsetDeg: existing?.yawOffsetDeg || 0,
    scale: existing?.scale || 1,
    fileHash: existing?.fileHash,
    sizeBytes: existing?.sizeBytes,
    colorMode: existing?.colorMode || 'auto',
    meshOverrides: existing?.meshOverrides || {},
    ...patch,
  };
  try {
    localStorage.setItem(metaKey(slot), JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export async function clearCustomAsset(slot: CustomAssetSlot): Promise<void> {
  try {
    localStorage.removeItem(metaKey(slot));
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_LEGACY_MODELS, 'readwrite');
      tx.objectStore(STORE_LEGACY_MODELS).delete(dbKey(slot));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export function loadBotSettings(): BotSettings {
  try {
    const raw = localStorage.getItem(KEY_BOT_SETTINGS);
    if (!raw) return DEFAULT_BOT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BotSettings>;
    return {
      ...DEFAULT_BOT_SETTINGS,
      ...parsed,
      slots: parsed.slots && parsed.slots.length > 0 ? parsed.slots : DEFAULT_BOT_SLOTS,
    };
  } catch {
    return DEFAULT_BOT_SETTINGS;
  }
}

export function saveBotSettings(settings: BotSettings): void {
  try {
    localStorage.setItem(KEY_BOT_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

// === Saved Garage Car Designs with Thumbnails (always offline & deduplicated) ===
export function loadSavedCars(): SavedCarDesign[] {
  try {
    const raw = localStorage.getItem(KEY_SAVED_CARS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedCars(cars: SavedCarDesign[]): void {
  try {
    localStorage.setItem(KEY_SAVED_CARS, JSON.stringify(cars));
  } catch {
    // ignore quota issues gracefully
  }
}

// === Saved Custom Balls & Arenas with Custom Name & Thumbnail (offline & deduplicated) ===
export function loadSavedBalls(): SavedCustomAsset[] {
  try {
    const raw = localStorage.getItem(KEY_SAVED_BALLS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedBalls(items: SavedCustomAsset[]): void {
  try {
    localStorage.setItem(KEY_SAVED_BALLS, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadSavedArenas(): SavedCustomAsset[] {
  try {
    const raw = localStorage.getItem(KEY_SAVED_ARENAS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedArenas(items: SavedCustomAsset[]): void {
  try {
    localStorage.setItem(KEY_SAVED_ARENAS, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function resizeImageFileToDataUrl(file: File, maxW = 640, maxH = 360): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        resolve('');
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve('');
      img.src = reader.result;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export function renderScaledThumbnail(
  srcDataUrl: string,
  zoom = 1,
  fit: 'cover' | 'contain' = 'cover'
): Promise<string> {
  if (!srcDataUrl) return Promise.resolve('');
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const cw = 320;
      const ch = 180;
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(srcDataUrl);
        return;
      }
      ctx.fillStyle = '#040e1f';
      ctx.fillRect(0, 0, cw, ch);
      const baseRatio =
        fit === 'contain'
          ? Math.min(cw / img.width, ch / img.height)
          : Math.max(cw / img.width, ch / img.height);
      const clampedZoom = Math.max(0.5, Math.min(2.5, zoom));
      const w = img.width * baseRatio * clampedZoom;
      const h = img.height * baseRatio * clampedZoom;
      ctx.drawImage(img, (cw - w) * 0.5, (ch - h) * 0.5, w, h);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => resolve(srcDataUrl);
    img.src = srcDataUrl;
  });
}

// === 100-Level Rings Progress ===
export function loadRingsProgress(): RingsProgress {
  try {
    const raw = localStorage.getItem(KEY_RINGS_PROGRESS);
    if (!raw) return { highestLevel: 1, completedLevels: {} };
    const parsed = JSON.parse(raw) as Partial<RingsProgress>;
    return {
      highestLevel: Math.max(1, Math.min(100, parsed.highestLevel || 1)),
      completedLevels: parsed.completedLevels || {},
    };
  } catch {
    return { highestLevel: 1, completedLevels: {} };
  }
}

export function recordRingsCompletion(level: number, timeSec: number): RingsProgress {
  const prev = loadRingsProgress();
  const prevBest = prev.completedLevels[level];
  const nextCompleted = {
    ...prev.completedLevels,
    [level]: prevBest ? Math.min(prevBest, timeSec) : timeSec,
  };
  const next: RingsProgress = {
    highestLevel: Math.max(prev.highestLevel, Math.min(100, level + 1)),
    completedLevels: nextCompleted,
  };
  try {
    localStorage.setItem(KEY_RINGS_PROGRESS, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

// === Local Community Gallery + Share Codes (offline first, cloud ready) ===
export function generateShareCode(item: {
  name: string;
  loadout: CarLoadout;
  colorMode: CustomColorMode;
  yawOffsetDeg: number;
}): string {
  const payload = JSON.stringify({
    n: item.name,
    l: item.loadout,
    m: item.colorMode,
    y: item.yawOffsetDeg,
  });
  try {
    return `RL-${btoa(unescape(encodeURIComponent(payload)))}`;
  } catch {
    return `RL-${Date.now().toString(36).toUpperCase()}`;
  }
}

export function parseShareCode(code: string): {
  name: string;
  loadout: CarLoadout;
  colorMode: CustomColorMode;
  yawOffsetDeg: number;
} | null {
  try {
    const trimmed = code.trim();
    if (!trimmed.startsWith('RL-')) return null;
    const raw = decodeURIComponent(escape(atob(trimmed.slice(3))));
    const parsed = JSON.parse(raw) as {
      n?: string;
      l?: CarLoadout;
      m?: CustomColorMode;
      y?: number;
    };
    if (!parsed.l || !parsed.l.body) return null;
    return {
      name: parsed.n || 'Shared Car',
      loadout: parsed.l,
      colorMode: parsed.m || 'auto',
      yawOffsetDeg: parsed.y || 0,
    };
  } catch {
    return null;
  }
}

export function loadLocalGallery(): CommunityGalleryItem[] {
  try {
    const raw = localStorage.getItem(KEY_COMMUNITY_LOCAL);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalGallery(items: CommunityGalleryItem[]): void {
  try {
    localStorage.setItem(KEY_COMMUNITY_LOCAL, JSON.stringify(items));
  } catch {
    // ignore
  }
}

// Backward-compatible wrappers for player car
export const saveCustomCarModel = (buffer: ArrayBuffer, name: string, yawOffsetDeg = 0) =>
  saveCustomAsset('player_car', buffer, {
    fileName: name,
    customName: name.replace(/\.[^.]+$/, ''),
    yawOffsetDeg,
    scale: 1,
  });

export const loadCustomCarModel = () => loadCustomAsset('player_car');
export const updateCustomCarYaw = (yawOffsetDeg: number) =>
  updateCustomAssetMeta('player_car', { yawOffsetDeg });
export const clearCustomCarModel = () => clearCustomAsset('player_car');
