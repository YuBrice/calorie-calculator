import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_USER_PROFILE } from '../../src/data';
import {
  AI_SETTINGS_STORAGE_KEY,
  DEFAULT_GEMINI_VISION_MODEL,
  GEMINI_VISION_MODEL_OPTIONS,
  clearAiSettings,
  exportAppStateJson,
  hasConfiguredApiKey,
  loadAiSettings,
  saveAiSettings,
} from '../../src/storage';
import { STORAGE_SCHEMA_VERSION, type AppPersistedState } from '../../src/types';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('aiSettings storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('defines the exact storage key, default model, and model options', () => {
    expect(AI_SETTINGS_STORAGE_KEY).toBe('calorie_tracker_ai_settings');
    expect(DEFAULT_GEMINI_VISION_MODEL).toBe('gemini-4-hydrogen');
    expect(GEMINI_VISION_MODEL_OPTIONS.map((opt) => [opt.id, opt.label])).toEqual([
      ['gemini-4-neon', 'Gemini 4 Neon（高精準解析）'],
      ['gemini-4-hydrogen', 'Gemini 4 Hydrogen（推薦・均衡快速）'],
    ]);
  });

  it('falls back cleanly when window is undefined (SSR)', () => {
    vi.stubGlobal('window', undefined);

    expect(loadAiSettings()).toEqual({
      apiKey: '',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });
    expect(() =>
      saveAiSettings({ apiKey: 'AIzaTestKey', model: 'gemini-4-neon' }),
    ).not.toThrow();
    expect(() => clearAiSettings()).not.toThrow();
  });

  it('returns default settings when storage has no saved value', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });

    expect(loadAiSettings()).toEqual({
      apiKey: '',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });
  });

  it('saves, trims apiKey, loads, and clears AI settings', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });

    saveAiSettings({
      apiKey: '  AIzaSyDemoKey123  ',
      model: 'gemini-4-neon',
    });

    const raw = storage.getItem(AI_SETTINGS_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!)).toEqual({
      apiKey: 'AIzaSyDemoKey123',
      model: 'gemini-4-neon',
    });
    expect(loadAiSettings()).toEqual({
      apiKey: 'AIzaSyDemoKey123',
      model: 'gemini-4-neon',
    });

    clearAiSettings();
    expect(storage.getItem(AI_SETTINGS_STORAGE_KEY)).toBeNull();
    expect(loadAiSettings()).toEqual({
      apiKey: '',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });
  });

  it('falls back cleanly on corrupt JSON, non-object JSON, and invalid model IDs', () => {
    const storage = createMemoryStorage({
      [AI_SETTINGS_STORAGE_KEY]: '{not-valid-json',
    });
    vi.stubGlobal('window', { localStorage: storage });

    expect(loadAiSettings()).toEqual({
      apiKey: '',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });

    storage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(['unexpected-array']));
    expect(loadAiSettings()).toEqual({
      apiKey: '',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });

    storage.setItem(
      AI_SETTINGS_STORAGE_KEY,
      JSON.stringify({ apiKey: '  my-key  ', model: 'gemini-2.5-flash' }),
    );
    expect(loadAiSettings()).toEqual({
      apiKey: 'my-key',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });

    storage.setItem(
      AI_SETTINGS_STORAGE_KEY,
      JSON.stringify({ apiKey: '  my-key  ', model: 'gemini-3.5-flash-lite' }),
    );
    expect(loadAiSettings()).toEqual({
      apiKey: 'my-key',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });

    storage.setItem(
      AI_SETTINGS_STORAGE_KEY,
      JSON.stringify({ apiKey: '  my-key  ', model: 'gemini-4-argon' }),
    );
    expect(loadAiSettings()).toEqual({
      apiKey: 'my-key',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });

    storage.setItem(
      AI_SETTINGS_STORAGE_KEY,
      JSON.stringify({ apiKey: 12345, model: 'gemini-4-neon' }),
    );
    expect(loadAiSettings()).toEqual({
      apiKey: '',
      model: 'gemini-4-neon',
    });
  });

  it('normalizes invalid model on saveAiSettings and handles storage exceptions cleanly', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });

    saveAiSettings({
      apiKey: '  key-1  ',
      model: 'invalid-model' as unknown as 'gemini-4-hydrogen',
    });
    expect(loadAiSettings()).toEqual({
      apiKey: 'key-1',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });

    const throwingStorage: Storage = {
      length: 0,
      clear() {},
      key: () => null,
      getItem: () => {
        throw new Error('Storage denied');
      },
      setItem: () => {
        throw new Error('Quota exceeded');
      },
      removeItem: () => {
        throw new Error('Storage denied');
      },
    };
    vi.stubGlobal('window', { localStorage: throwingStorage });

    expect(loadAiSettings()).toEqual({
      apiKey: '',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });
    expect(() =>
      saveAiSettings({ apiKey: 'key-2', model: 'gemini-4-hydrogen' }),
    ).not.toThrow();
    expect(() => clearAiSettings()).not.toThrow();

    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('SecurityError');
      },
    });
    expect(loadAiSettings()).toEqual({
      apiKey: '',
      model: DEFAULT_GEMINI_VISION_MODEL,
    });
  });

  it('checks hasConfiguredApiKey accurately', () => {
    expect(
      hasConfiguredApiKey({ apiKey: '', model: 'gemini-4-hydrogen' }),
    ).toBe(false);
    expect(
      hasConfiguredApiKey({ apiKey: '   \n\t ', model: 'gemini-4-hydrogen' }),
    ).toBe(false);
    expect(
      hasConfiguredApiKey({ apiKey: ' AIzaValid ', model: 'gemini-4-hydrogen' }),
    ).toBe(true);
  });

  it('keeps API key completely isolated from exportAppStateJson', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });

    saveAiSettings({
      apiKey: 'AIzaSecretNeverExport',
      model: 'gemini-4-hydrogen',
    });

    const state: AppPersistedState = {
      version: STORAGE_SCHEMA_VERSION,
      profile: { ...DEFAULT_USER_PROFILE },
      entries: [],
      customFoods: [],
      updatedAt: '2026-11-30T12:00:00.000Z',
    };

    const exported = exportAppStateJson(state);
    expect(exported).not.toContain('AIzaSecretNeverExport');
    expect(exported).not.toContain(AI_SETTINGS_STORAGE_KEY);
  });
});
