import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_USER_PROFILE } from '../../src/data';
import {
  clearAppState,
  exportAppStateJson,
  loadAppState,
  parseImportedAppState,
  saveAppState,
} from '../../src/storage';
import { STORAGE_SCHEMA_VERSION, type AppPersistedState } from '../../src/types';

function createSampleState(): AppPersistedState {
  return {
    version: STORAGE_SCHEMA_VERSION,
    profile: { ...DEFAULT_USER_PROFILE },
    entries: [
      {
        id: 'entry-1',
        date: '2026-11-29',
        mealType: 'breakfast',
        foodId: 'food-egg-crepe',
        name: '原味蛋餅',
        servingLabel: '1 份',
        servings: 1,
        calories: 295,
        protein: 10.5,
        carbs: 34,
        fat: 13,
        isEstimated: false,
        createdAt: '2026-11-29T08:30:00.000Z',
      },
    ],
    customFoods: [
      {
        id: 'custom-1',
        name: '自製乳清燕麥',
        category: 'custom',
        servingLabel: '1 碗',
        calories: 320,
        protein: 30,
        carbs: 35,
        fat: 6,
        isCustom: true,
        tags: ['早餐'],
      },
    ],
    updatedAt: '2026-11-29T08:35:00.000Z',
  };
}

describe('backup export & import validation', () => {
  it('round-trips a valid AppPersistedState through export and parse', () => {
    const state = createSampleState();
    const json = exportAppStateJson(state);
    const parsed = parseImportedAppState(json);
    expect(parsed).toEqual(state);
    expect(parsed.profile.birthDate).toBeUndefined();
  });

  it('round-trips AppPersistedState when profile.birthDate is set', () => {
    const state = createSampleState();
    const withBirthDate: AppPersistedState = {
      ...state,
      profile: {
        ...state.profile,
        birthDate: '1998-05-20',
      },
    };
    const json = exportAppStateJson(withBirthDate);
    const parsed = parseImportedAppState(json);
    expect(parsed).toEqual(withBirthDate);
    expect(parsed.profile.birthDate).toBe('1998-05-20');
  });

  it('rejects invalid or malformed profile.birthDate values', () => {
    const state = createSampleState();
    const invalidBirthDates: unknown[] = [
      '2025-02-29',
      '1998/05/20',
      '1998-13-01',
      '1899-12-31',
      '',
      19980520,
      null,
    ];

    for (const badBirthDate of invalidBirthDates) {
      expect(() =>
        parseImportedAppState(
          JSON.stringify({
            ...state,
            profile: { ...state.profile, birthDate: badBirthDate },
          }),
        ),
      ).toThrow(/個人設定/);
    }
  });

  it('rejects empty, malformed JSON, and non-object roots', () => {
    expect(() => parseImportedAppState('')).toThrow(/為空/);
    expect(() => parseImportedAppState('{invalid')).toThrow(/JSON 格式無效/);
    expect(() => parseImportedAppState('[]')).toThrow(/根節點必須為物件/);
  });

  it('rejects unsupported schema versions and invalid fields', () => {
    const state = createSampleState();

    expect(() =>
      parseImportedAppState(JSON.stringify({ ...state, version: 999 })),
    ).toThrow(/不支援的資料版本/);

    expect(() =>
      parseImportedAppState(
        JSON.stringify({
          ...state,
          profile: { ...state.profile, age: -5 },
        }),
      ),
    ).toThrow(/個人設定/);

    expect(() =>
      parseImportedAppState(
        JSON.stringify({
          ...state,
          entries: [{ id: 'bad' }],
        }),
      ),
    ).toThrow(/第 1 筆飲食紀錄/);

    expect(() =>
      parseImportedAppState(
        JSON.stringify({
          ...state,
          customFoods: [{ id: 'bad', name: 'x' }],
        }),
      ),
    ).toThrow(/第 1 項自訂食物/);

    expect(() =>
      parseImportedAppState(
        JSON.stringify({
          ...state,
          updatedAt: '',
        }),
      ),
    ).toThrow(/更新時間/);
  });
});

describe('localStorage persistence helpers', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      // @ts-expect-error restoring undefined window in node test environment
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it('falls back cleanly to default state when window is unavailable', () => {
    // @ts-expect-error simulating SSR / node environment without window
    delete globalThis.window;
    const state = loadAppState(DEFAULT_USER_PROFILE);
    expect(state.version).toBe(STORAGE_SCHEMA_VERSION);
    expect(state.profile).toEqual(DEFAULT_USER_PROFILE);
    expect(state.entries).toEqual([]);
    expect(state.customFoods).toEqual([]);
  });

  it('saves, loads, clears, and recovers from corrupted localStorage', () => {
    const store = new Map<string, string>();
    const mockStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (key) => store.get(key) ?? null,
      key: (index) => Array.from(store.keys())[index] ?? null,
      removeItem: (key) => {
        store.delete(key);
      },
      setItem: (key, value) => {
        store.set(key, value);
      },
    };

    // @ts-expect-error mocking minimal browser window.localStorage
    globalThis.window = { localStorage: mockStorage };

    const sample = createSampleState();
    saveAppState(sample);
    expect(loadAppState(DEFAULT_USER_PROFILE)).toEqual(sample);

    mockStorage.setItem('calorie_tracker_app_state', 'corrupted-json');
    const recovered = loadAppState(DEFAULT_USER_PROFILE);
    expect(recovered.profile).toEqual(DEFAULT_USER_PROFILE);
    expect(recovered.entries).toEqual([]);

    saveAppState(sample);
    clearAppState();
    expect(mockStorage.getItem('calorie_tracker_app_state')).toBeNull();
  });
});
