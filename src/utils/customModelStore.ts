export type CustomAssetSlot = 'player_car' | 'bot_car' | 'ball' | 'arena';

const DB_NAME = 'rl_custom_car_db';
const STORE_NAME = 'models';
const KEY_META_PREFIX = 'rl_custom_asset_meta_';
const LEGACY_KEY_META = 'rl_custom_car_meta';
const LEGACY_KEY_MODEL = 'hero_car';

export interface CustomAssetMeta {
  fileName: string;
  customName: string;
  yawOffsetDeg: number;
  scale?: number;
}

export interface BotSettings {
  names: string[];
  bodyMode: 'mixed' | 'octane' | 'dominus' | 'fennec';
}

const KEY_BOT_SETTINGS = 'rl_bot_settings_v1';

export const DEFAULT_BOT_SETTINGS: BotSettings = {
  names: ['Maverick', 'Viper', 'Falcon', 'Sundown', 'Iceman', 'Hollywood', 'Racer', 'Tex'],
  bodyMode: 'mixed',
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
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

export async function saveCustomAsset(
  slot: CustomAssetSlot,
  buffer: ArrayBuffer,
  meta: CustomAssetMeta
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(buffer, dbKey(slot));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    localStorage.setItem(metaKey(slot), JSON.stringify(meta));
  } catch {
    // ignore restricted storage errors
  }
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
    };
    const db = await openDb();
    const buffer = await new Promise<ArrayBuffer | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(dbKey(slot));
      req.onsuccess = () => resolve(req.result as ArrayBuffer | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!buffer) return null;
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
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(dbKey(slot));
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
    return { ...DEFAULT_BOT_SETTINGS, ...JSON.parse(raw) };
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
