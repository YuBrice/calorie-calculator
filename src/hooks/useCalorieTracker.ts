import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BUILTIN_FOODS,
  COARSE_ESTIMATE_PRESETS,
  DEFAULT_USER_PROFILE,
  MACRO_PRESETS,
} from '../data';
import {
  calculateDailyProgress,
  calculateNutritionTargets,
  calculateWeeklySummary,
  getNextBirthdayInfo,
  getTodayDateString,
  getWeekStartDate,
  isValidBirthDateString,
  normalizeMacroRatios,
  scaleFoodNutrition,
  shiftDate,
  syncProfileAgeWithBirthDate,
} from '../domain';
import {
  clearAppState,
  exportAppStateJson,
  loadAppState,
  parseImportedAppState,
  saveAppState,
} from '../storage';
import {
  STORAGE_SCHEMA_VERSION,
  type AppPersistedState,
  type FoodCategory,
  type FoodItem,
  type MacroPresetId,
  type MacroRatios,
  type MealEntry,
  type UserProfile,
} from '../types';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function roundOneDecimal(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function createFreshState(): AppPersistedState {
  return {
    version: STORAGE_SCHEMA_VERSION,
    profile: {
      ...DEFAULT_USER_PROFILE,
      macroRatios: { ...DEFAULT_USER_PROFILE.macroRatios },
    },
    entries: [],
    customFoods: [],
    updatedAt: new Date().toISOString(),
  };
}

export type NewMealEntryInput = Omit<MealEntry, 'id' | 'createdAt'>;

export interface NewCustomFoodInput {
  name: string;
  category?: FoodCategory;
  servingLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  tags?: string[];
}

export function useCalorieTracker() {
  const [state, setState] = useState<AppPersistedState>(() => {
    const loaded = loadAppState(DEFAULT_USER_PROFILE);
    const initialToday = getTodayDateString();
    const syncedProfile = syncProfileAgeWithBirthDate(
      loaded.profile,
      initialToday,
    );
    if (syncedProfile === loaded.profile) {
      return loaded;
    }
    return {
      ...loaded,
      profile: syncedProfile,
      updatedAt: new Date().toISOString(),
    };
  });
  const [todayDate, setTodayDate] = useState<string>(() => getTodayDateString());
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateString());
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() =>
    getWeekStartDate(getTodayDateString()),
  );

  // Keep todayDate fresh on tab focus, visibility return, or local midnight rollover.
  useEffect(() => {
    const syncTodayDate = () => {
      const current = getTodayDateString();
      setTodayDate((prev) => (prev === current ? prev : current));
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncTodayDate();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncTodayDate);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncTodayDate);
    };
  }, []);

  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      1,
      0,
    );
    const delayMs = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const timerId = window.setTimeout(() => {
      const current = getTodayDateString();
      setTodayDate((prev) => (prev === current ? prev : current));
    }, delayMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [todayDate]);

  useEffect(() => {
    setState((prev) => {
      const syncedProfile = syncProfileAgeWithBirthDate(
        prev.profile,
        todayDate,
      );
      if (syncedProfile === prev.profile) {
        return prev;
      }
      return {
        ...prev,
        profile: syncedProfile,
        updatedAt: new Date().toISOString(),
      };
    });
  }, [todayDate, state.profile.birthDate]);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const targets = useMemo(
    () => calculateNutritionTargets(state.profile, todayDate),
    [state.profile, todayDate],
  );

  const birthdayInfo = useMemo(
    () =>
      state.profile.birthDate
        ? getNextBirthdayInfo(state.profile.birthDate, todayDate)
        : null,
    [state.profile.birthDate, todayDate],
  );

  const dailyProgress = useMemo(
    () => calculateDailyProgress(state.entries, selectedDate, targets),
    [state.entries, selectedDate, targets],
  );

  const selectedDateEntries = useMemo(
    () => state.entries.filter((entry) => entry.date === selectedDate),
    [state.entries, selectedDate],
  );

  const yesterdayDate = useMemo(() => shiftDate(selectedDate, -1), [selectedDate]);

  const yesterdayEntryCount = useMemo(
    () => state.entries.filter((entry) => entry.date === yesterdayDate).length,
    [state.entries, yesterdayDate],
  );

  const allFoods = useMemo<FoodItem[]>(
    () => [...state.customFoods, ...BUILTIN_FOODS],
    [state.customFoods],
  );

  const weeklySummary = useMemo(
    () => calculateWeeklySummary(state.entries, selectedWeekStart, targets),
    [state.entries, selectedWeekStart, targets],
  );

  const goToPrevDay = useCallback(() => {
    setSelectedDate((prev) => shiftDate(prev, -1));
  }, []);

  const goToNextDay = useCallback(() => {
    setSelectedDate((prev) => shiftDate(prev, 1));
  }, []);

  const goToToday = useCallback(() => {
    const today = getTodayDateString();
    setTodayDate(today);
    setSelectedDate(today);
  }, []);

  const goToPrevWeek = useCallback(() => {
    setSelectedWeekStart((prev) => shiftDate(prev, -7));
  }, []);

  const goToNextWeek = useCallback(() => {
    setSelectedWeekStart((prev) => shiftDate(prev, 7));
  }, []);

  const goToCurrentWeek = useCallback(() => {
    const today = getTodayDateString();
    setTodayDate(today);
    setSelectedWeekStart(getWeekStartDate(today));
  }, []);

  const addMealEntry = useCallback((input: NewMealEntryInput): MealEntry => {
    const entry: MealEntry = {
      ...input,
      id: createId('meal'),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      entries: [...prev.entries, entry],
      updatedAt: new Date().toISOString(),
    }));
    return entry;
  }, []);

  const updateMealEntryServings = useCallback(
    (entryId: string, nextServings: number) => {
      const clampedServings = Math.max(0.1, roundOneDecimal(nextServings));
      setState((prev) => {
        const sourceFoods = [...prev.customFoods, ...BUILTIN_FOODS];
        const nextEntries = prev.entries.map((entry) => {
          if (entry.id !== entryId) {
            return entry;
          }

          const linkedFood =
            entry.foodId
              ? sourceFoods.find((item) => item.id === entry.foodId) ??
                COARSE_ESTIMATE_PRESETS.find((item) => item.id === entry.foodId)
              : undefined;

          if (linkedFood) {
            const scaled = scaleFoodNutrition(linkedFood, clampedServings);
            return {
              ...entry,
              servings: clampedServings,
              ...scaled,
            };
          }

          const currentServings = entry.servings > 0 ? entry.servings : 1;
          const factor = clampedServings / currentServings;
          return {
            ...entry,
            servings: clampedServings,
            calories: Math.round(entry.calories * factor),
            protein: roundOneDecimal(entry.protein * factor),
            carbs: roundOneDecimal(entry.carbs * factor),
            fat: roundOneDecimal(entry.fat * factor),
          };
        });

        return {
          ...prev,
          entries: nextEntries,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [],
  );

  const deleteMealEntry = useCallback((entryId: string) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((entry) => entry.id !== entryId),
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const copyYesterdayMeals = useCallback((): number => {
    const prevDate = shiftDate(selectedDate, -1);
    const sourceEntries = state.entries.filter((entry) => entry.date === prevDate);
    if (sourceEntries.length === 0) {
      return 0;
    }

    const nowIso = new Date().toISOString();
    const clones: MealEntry[] = sourceEntries.map((entry) => ({
      ...entry,
      id: createId('meal'),
      date: selectedDate,
      createdAt: nowIso,
    }));

    setState((prev) => ({
      ...prev,
      entries: [...prev.entries, ...clones],
      updatedAt: nowIso,
    }));

    return clones.length;
  }, [selectedDate, state.entries]);

  const addCustomFood = useCallback((input: NewCustomFoodInput): FoodItem => {
    const newFood: FoodItem = {
      id: createId('custom-food'),
      name: input.name.trim(),
      category: input.category ?? 'custom',
      servingLabel: input.servingLabel.trim(),
      calories: Math.max(0, Math.round(input.calories)),
      protein: Math.max(0, roundOneDecimal(input.protein)),
      carbs: Math.max(0, roundOneDecimal(input.carbs)),
      fat: Math.max(0, roundOneDecimal(input.fat)),
      isCustom: true,
      tags: input.tags ?? ['自訂'],
    };

    setState((prev) => ({
      ...prev,
      customFoods: [newFood, ...prev.customFoods],
      updatedAt: new Date().toISOString(),
    }));

    return newFood;
  }, []);

  const deleteCustomFood = useCallback((foodId: string) => {
    setState((prev) => ({
      ...prev,
      customFoods: prev.customFoods.filter((item) => item.id !== foodId),
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setState((prev) => {
        const normalizedPatch: Partial<UserProfile> = { ...patch };
        if ('birthDate' in normalizedPatch) {
          const trimmed = normalizedPatch.birthDate?.trim();
          normalizedPatch.birthDate = trimmed ? trimmed : undefined;
        }
        const mergedProfile: UserProfile = {
          ...prev.profile,
          ...normalizedPatch,
        };
        const nextProfile =
          mergedProfile.birthDate !== undefined &&
          isValidBirthDateString(mergedProfile.birthDate, todayDate)
            ? syncProfileAgeWithBirthDate(mergedProfile, todayDate)
            : mergedProfile;
        return {
          ...prev,
          profile: nextProfile,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [todayDate],
  );

  const updateMacroRatios = useCallback(
    (nextRatios: MacroRatios, changedKey?: keyof MacroRatios) => {
      const normalized = normalizeMacroRatios(nextRatios, changedKey);
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          macroPreset: 'custom',
          macroRatios: normalized,
        },
        updatedAt: new Date().toISOString(),
      }));
    },
    [],
  );

  const applyMacroPreset = useCallback(
    (presetId: Exclude<MacroPresetId, 'custom'>) => {
      const preset = MACRO_PRESETS.find((item) => item.id === presetId);
      if (!preset) {
        return;
      }
      setState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          macroPreset: preset.id,
          macroRatios: { ...preset.ratios },
        },
        updatedAt: new Date().toISOString(),
      }));
    },
    [],
  );

  const exportBackupJson = useCallback(
    () => exportAppStateJson(state),
    [state],
  );

  const importBackupJson = useCallback(
    (json: string): AppPersistedState => {
      const parsed = parseImportedAppState(json);
      const syncedProfile = syncProfileAgeWithBirthDate(
        parsed.profile,
        todayDate,
      );
      const nextState: AppPersistedState = {
        ...parsed,
        profile: syncedProfile,
        updatedAt: new Date().toISOString(),
      };
      setState(nextState);
      return nextState;
    },
    [todayDate],
  );

  const resetAllData = useCallback(() => {
    clearAppState();
    const fresh = createFreshState();
    const today = getTodayDateString();
    setState(fresh);
    setTodayDate(today);
    setSelectedDate(today);
    setSelectedWeekStart(getWeekStartDate(today));
  }, []);

  return {
    state,
    profile: state.profile,
    entries: state.entries,
    customFoods: state.customFoods,
    allFoods,
    targets,
    birthdayInfo,
    todayDate,
    selectedDate,
    setSelectedDate,
    yesterdayDate,
    yesterdayEntryCount,
    selectedDateEntries,
    dailyProgress,
    selectedWeekStart,
    setSelectedWeekStart,
    weeklySummary,
    goToPrevDay,
    goToNextDay,
    goToToday,
    goToPrevWeek,
    goToNextWeek,
    goToCurrentWeek,
    addMealEntry,
    updateMealEntryServings,
    deleteMealEntry,
    copyYesterdayMeals,
    addCustomFood,
    deleteCustomFood,
    updateProfile,
    updateMacroRatios,
    applyMacroPreset,
    exportBackupJson,
    importBackupJson,
    resetAllData,
  };
}
