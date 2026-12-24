import {
  BUILTIN_TRAINING_PACKS,
  DEFAULT_LOADOUT,
  DEFAULT_OPTIONS,
  DEFAULT_PRESETS,
  DEFAULT_STATS,
} from '../data/presets';
import { CarLoadout, CarPreset, CareerStats, GameOptions, TrainingPack } from '../types';

const KEYS = {
  loadout: 'rl_loadout_v2',
  presets: 'rl_presets_v2',
  stats: 'rl_stats_v2',
  options: 'rl_options_v1',
  customPacks: 'rl_custom_packs_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function readArray<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function loadLoadout(): CarLoadout {
  return readJson<CarLoadout>(KEYS.loadout, DEFAULT_LOADOUT);
}

export function saveLoadout(loadout: CarLoadout): void {
  try {
    localStorage.setItem(KEYS.loadout, JSON.stringify(loadout));
  } catch {
    // ignore storage errors
  }
}

export function loadPresets(): CarPreset[] {
  return readArray<CarPreset>(KEYS.presets, DEFAULT_PRESETS);
}

export function savePresets(presets: CarPreset[]): void {
  try {
    localStorage.setItem(KEYS.presets, JSON.stringify(presets));
  } catch {
    // ignore
  }
}

export function loadStats(): CareerStats {
  return readJson<CareerStats>(KEYS.stats, DEFAULT_STATS);
}

export function saveStats(stats: CareerStats): void {
  try {
    localStorage.setItem(KEYS.stats, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function loadOptions(): GameOptions {
  return readJson<GameOptions>(KEYS.options, DEFAULT_OPTIONS);
}

export function saveOptions(options: GameOptions): void {
  try {
    localStorage.setItem(KEYS.options, JSON.stringify(options));
  } catch {
    // ignore
  }
}

export function loadCustomPacks(): TrainingPack[] {
  const userPacks = readArray<TrainingPack>(KEYS.customPacks, []);
  return [...BUILTIN_TRAINING_PACKS, ...userPacks];
}

export function saveUserCustomPack(pack: TrainingPack): TrainingPack[] {
  const existing = readArray<TrainingPack>(KEYS.customPacks, []);
  const next = [...existing, { ...pack, isCustom: true }];
  try {
    localStorage.setItem(KEYS.customPacks, JSON.stringify(next));
  } catch {
    // ignore
  }
  return [...BUILTIN_TRAINING_PACKS, ...next];
}
