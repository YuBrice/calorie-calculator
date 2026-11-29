import {
  STORAGE_SCHEMA_VERSION,
  type AppPersistedState,
  type UserProfile,
} from '../types';
import { parseImportedAppState } from './backup';

export const STORAGE_KEY = 'calorie_tracker_app_state';

function getBrowserStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function createDefaultState(defaultProfile: UserProfile): AppPersistedState {
  return {
    version: STORAGE_SCHEMA_VERSION,
    profile: {
      ...defaultProfile,
      macroRatios: { ...defaultProfile.macroRatios },
    },
    entries: [],
    customFoods: [],
    updatedAt: new Date().toISOString(),
  };
}

export function loadAppState(defaultProfile: UserProfile): AppPersistedState {
  const storage = getBrowserStorage();
  if (!storage) {
    return createDefaultState(defaultProfile);
  }

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultState(defaultProfile);
    }
    return parseImportedAppState(raw);
  } catch {
    return createDefaultState(defaultProfile);
  }
}

export function saveAppState(state: AppPersistedState): void {
  const storage = getBrowserStorage();
  if (!storage) {
    return;
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or restricted-context write failures cleanly.
  }
}

export function clearAppState(): void {
  const storage = getBrowserStorage();
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore restricted-context storage removal failures cleanly.
  }
}
