import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
} from '../firebase';
import { CarLoadout } from '../types';
import {
  CommunityGalleryItem,
  RingsProgress,
  SavedCarDesign,
} from './customModelStore';

// Verbatim blueprint bounds
const MAX_NAME = 40;
const MAX_AUTHOR = 40;
const MAX_THUMB = 120000;
const MAX_HASH = 128;
const MAX_FILENAME = 120;
const MAX_SHARECODE = 1200;

function sanitizeText(value: string, maxLen: number, fallback: string): string {
  const trimmed = (value || '').trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeId(raw: string): string {
  const clean = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean.length > 0 ? clean : `id_${Date.now()}`;
}

function sanitizeThumb(url: string): string {
  if (!url) return '';
  if (url.length > MAX_THUMB) return '';
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url) ? url : '';
}

function sanitizeLoadout(l: CarLoadout): CarLoadout {
  const clean: CarLoadout = {
    body: l.body === 'dominus' || l.body === 'fennec' ? l.body : 'octane',
    bluePrimary: /^#[0-9a-fA-F]{3,8}$/.test(l.bluePrimary) ? l.bluePrimary : '#1a66ff',
    blueAccent: /^#[0-9a-fA-F]{3,8}$/.test(l.blueAccent) ? l.blueAccent : '#ffffff',
    orangePrimary: /^#[0-9a-fA-F]{3,8}$/.test(l.orangePrimary) ? l.orangePrimary : '#ff6b1a',
    orangeAccent: /^#[0-9a-fA-F]{3,8}$/.test(l.orangeAccent) ? l.orangeAccent : '#ffffff',
    decal: ['stock', 'stripes', 'flames', 'lightning', 'tech'].includes(l.decal) ? l.decal : 'stock',
    wheels: ['dieci', 'cristiano', 'tunica', 'reactor', 'goldstone'].includes(l.wheels) ? l.wheels : 'dieci',
    boost: ['standard', 'plasma', 'goldrush', 'neon', 'emerald', 'crimson'].includes(l.boost) ? l.boost : 'standard',
    topper: ['none', 'fin', 'crown', 'mohawk', 'cone'].includes(l.topper) ? l.topper : 'none',
    goalExplosion: ['classic', 'electro', 'solar', 'supernova', 'gold'].includes(l.goalExplosion)
      ? l.goalExplosion
      : 'classic',
    previewTeam: l.previewTeam === 'orange' ? 'orange' : 'blue',
  };
  if (
    l.antenna &&
    ['none', 'curly_straw', 'flag_sa', 'flag_ae', 'flag_dz', 'flag_eg', 'flag_ar'].includes(l.antenna)
  ) {
    clean.antenna = l.antenna;
  }
  return clean;
}

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

// === Private Saved Garage Cars ===
export async function fetchCloudSavedCars(uid: string): Promise<SavedCarDesign[]> {
  const path = `users/${uid}/savedCars`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name || 'Car'),
        authorName: String(data.authorName || 'Player'),
        thumbnailDataUrl: String(data.thumbnailDataUrl || ''),
        loadout: data.loadout as CarLoadout,
        customFileHash: data.customFileHash ? String(data.customFileHash) : undefined,
        customFileName: data.customFileName ? String(data.customFileName) : undefined,
        yawOffsetDeg: Number(data.yawOffsetDeg || 0),
        colorMode: (data.colorMode === 'full' || data.colorMode === 'original' ? data.colorMode : 'auto'),
        createdAt: tsToMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertCloudSavedCar(uid: string, car: SavedCarDesign): Promise<void> {
  const safeId = sanitizeId(car.id);
  const path = `users/${uid}/savedCars/${safeId}`;
  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: sanitizeText(car.name, MAX_NAME, 'Car'),
    authorName: sanitizeText(car.authorName, MAX_AUTHOR, 'Player'),
    thumbnailDataUrl: sanitizeThumb(car.thumbnailDataUrl),
    loadout: sanitizeLoadout(car.loadout),
    yawOffsetDeg: Math.max(0, Math.min(360, Number(car.yawOffsetDeg) || 0)),
    colorMode: car.colorMode === 'full' || car.colorMode === 'original' ? car.colorMode : 'auto',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (car.customFileHash) {
    payload.customFileHash = car.customFileHash.slice(0, MAX_HASH);
  }
  if (car.customFileName) {
    payload.customFileName = car.customFileName.slice(0, MAX_FILENAME);
  }
  try {
    await setDoc(doc(db, 'users', uid, 'savedCars', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudSavedCar(uid: string, carId: string): Promise<void> {
  const safeId = sanitizeId(carId);
  const path = `users/${uid}/savedCars/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedCars', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// === Public Community Gallery ===
export async function fetchCloudCommunityCars(): Promise<CommunityGalleryItem[]> {
  const path = 'communityCars';
  try {
    const q = query(
      collection(db, path),
      where('downloads', '>=', 0),
      limit(60)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || ''),
        name: String(data.name || 'Car'),
        authorName: String(data.authorName || 'Player'),
        thumbnailDataUrl: String(data.thumbnailDataUrl || ''),
        loadout: data.loadout as CarLoadout,
        customFileHash: data.customFileHash ? String(data.customFileHash) : undefined,
        customFileName: data.customFileName ? String(data.customFileName) : undefined,
        yawOffsetDeg: Number(data.yawOffsetDeg || 0),
        colorMode: (data.colorMode === 'full' || data.colorMode === 'original' ? data.colorMode : 'auto') as
          | 'auto'
          | 'full'
          | 'original',
        shareCode: String(data.shareCode || ''),
        downloads: Number(data.downloads || 1),
        createdAt: tsToMs(data.createdAt),
      };
    });
    return items.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishCloudCommunityCar(
  uid: string,
  item: CommunityGalleryItem
): Promise<void> {
  const safeId = sanitizeId(item.id);
  const path = `communityCars/${safeId}`;
  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: sanitizeText(item.name, MAX_NAME, 'Car'),
    authorName: sanitizeText(item.authorName, MAX_AUTHOR, 'Player'),
    thumbnailDataUrl: sanitizeThumb(item.thumbnailDataUrl),
    loadout: sanitizeLoadout(item.loadout),
    yawOffsetDeg: Math.max(0, Math.min(360, Number(item.yawOffsetDeg) || 0)),
    colorMode: item.colorMode === 'full' || item.colorMode === 'original' ? item.colorMode : 'auto',
    shareCode: sanitizeText(item.shareCode, MAX_SHARECODE, 'RL-CAR'),
    downloads: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (item.customFileHash) {
    payload.customFileHash = item.customFileHash.slice(0, MAX_HASH);
  }
  if (item.customFileName) {
    payload.customFileName = item.customFileName.slice(0, MAX_FILENAME);
  }
  try {
    await setDoc(doc(db, 'communityCars', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function incrementCloudCommunityDownloads(carId: string): Promise<void> {
  const safeId = sanitizeId(carId);
  const path = `communityCars/${safeId}`;
  try {
    await updateDoc(doc(db, 'communityCars', safeId), {
      downloads: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudCommunityCar(carId: string): Promise<void> {
  const safeId = sanitizeId(carId);
  const path = `communityCars/${safeId}`;
  try {
    await deleteDoc(doc(db, 'communityCars', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// === Private Rings Progress (100 Levels) ===
export async function fetchCloudRingsProgress(uid: string): Promise<RingsProgress | null> {
  const path = `users/${uid}/progress/rings`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'progress', 'rings'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      highestLevel: Math.max(1, Math.min(100, Number(data.highestLevel || 1))),
      completedLevels: (data.completedLevels as Record<number, number>) || {},
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudRingsProgress(uid: string, progress: RingsProgress): Promise<void> {
  const path = `users/${uid}/progress/rings`;
  const boundedCompleted: Record<string, number> = {};
  Object.entries(progress.completedLevels || {})
    .slice(0, 100)
    .forEach(([k, v]) => {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        boundedCompleted[k] = Math.round(v * 100) / 100;
      }
    });
  try {
    await setDoc(doc(db, 'users', uid, 'progress', 'rings'), {
      ownerId: uid,
      highestLevel: Math.max(1, Math.min(100, progress.highestLevel || 1)),
      completedLevels: boundedCompleted,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
