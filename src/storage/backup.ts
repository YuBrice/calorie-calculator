import { isValidBirthDateString } from '../domain';
import {
  STORAGE_SCHEMA_VERSION,
  type ActivityLevel,
  type AppPersistedState,
  type FoodCategory,
  type FoodItem,
  type GoalType,
  type MacroPresetId,
  type MacroRatios,
  type MealEntry,
  type MealType,
  type Sex,
  type UserProfile,
} from '../types';

const VALID_SEXES: readonly Sex[] = ['male', 'female'];
const VALID_ACTIVITY_LEVELS: readonly ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
];
const VALID_GOALS: readonly GoalType[] = [
  'cut_aggressive',
  'cut_mild',
  'maintain',
  'bulk_mild',
  'bulk_standard',
  'custom',
];
const VALID_MACRO_PRESETS: readonly MacroPresetId[] = [
  'balanced',
  'high_protein',
  'low_carb',
  'high_carb',
  'custom',
];
const VALID_MEAL_TYPES: readonly MealType[] = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
];
const VALID_FOOD_CATEGORIES: readonly FoodCategory[] = [
  'staple',
  'protein',
  'meal',
  'drink',
  'veggie',
  'custom',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isOneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string';
}

function isOptionalBoolean(value: unknown): value is boolean | undefined {
  return value === undefined || typeof value === 'boolean';
}

function isValidMacroRatios(value: unknown): value is MacroRatios {
  if (!isRecord(value)) return false;
  return (
    isNonNegativeNumber(value.proteinPct) &&
    isNonNegativeNumber(value.carbsPct) &&
    isNonNegativeNumber(value.fatPct)
  );
}

function isValidUserProfile(value: unknown): value is UserProfile {
  if (!isRecord(value)) return false;
  return (
    typeof value.name === 'string' &&
    isOneOf(value.sex, VALID_SEXES) &&
    isPositiveNumber(value.age) &&
    (value.birthDate === undefined ||
      (typeof value.birthDate === 'string' &&
        isValidBirthDateString(value.birthDate))) &&
    isPositiveNumber(value.heightCm) &&
    isPositiveNumber(value.weightKg) &&
    isOneOf(value.activityLevel, VALID_ACTIVITY_LEVELS) &&
    isOneOf(value.goalType, VALID_GOALS) &&
    (value.customCalorieTarget === undefined ||
      isNonNegativeNumber(value.customCalorieTarget)) &&
    isOneOf(value.macroPreset, VALID_MACRO_PRESETS) &&
    isValidMacroRatios(value.macroRatios) &&
    (value.proteinPerKgHint === undefined ||
      isNonNegativeNumber(value.proteinPerKgHint))
  );
}

function isValidMealEntry(value: unknown): value is MealEntry {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.date === 'string' &&
    isOneOf(value.mealType, VALID_MEAL_TYPES) &&
    isOptionalString(value.foodId) &&
    typeof value.name === 'string' &&
    typeof value.servingLabel === 'string' &&
    isNonNegativeNumber(value.servings) &&
    isNonNegativeNumber(value.calories) &&
    isNonNegativeNumber(value.protein) &&
    isNonNegativeNumber(value.carbs) &&
    isNonNegativeNumber(value.fat) &&
    isOptionalBoolean(value.isEstimated) &&
    isOptionalString(value.note) &&
    typeof value.createdAt === 'string'
  );
}

function isValidFoodItem(value: unknown): value is FoodItem {
  if (!isRecord(value)) return false;
  const tagsValid =
    value.tags === undefined ||
    (Array.isArray(value.tags) &&
      value.tags.every((tag) => typeof tag === 'string'));

  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isOneOf(value.category, VALID_FOOD_CATEGORIES) &&
    typeof value.servingLabel === 'string' &&
    isNonNegativeNumber(value.calories) &&
    isNonNegativeNumber(value.protein) &&
    isNonNegativeNumber(value.carbs) &&
    isNonNegativeNumber(value.fat) &&
    isOptionalBoolean(value.isCustom) &&
    tagsValid
  );
}

export function exportAppStateJson(state: AppPersistedState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedAppState(json: string): AppPersistedState {
  if (typeof json !== 'string' || json.trim().length === 0) {
    throw new Error('備份內容為空，請提供有效的 JSON 資料。');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('JSON 格式無效，無法解析備份檔案。');
  }

  if (!isRecord(parsed)) {
    throw new Error('備份資料格式錯誤，根節點必須為物件。');
  }

  if (typeof parsed.version !== 'number') {
    throw new Error('備份資料缺少有效的版本資訊 (version)。');
  }

  if (parsed.version !== STORAGE_SCHEMA_VERSION) {
    throw new Error(
      `不支援的資料版本 (v${parsed.version})，目前僅支援 v${STORAGE_SCHEMA_VERSION}。`,
    );
  }

  if (!isValidUserProfile(parsed.profile)) {
    throw new Error('備份資料中的個人設定 (profile) 格式不完整或數值無效。');
  }

  if (!Array.isArray(parsed.entries)) {
    throw new Error('備份資料中的飲食紀錄 (entries) 必須為陣列。');
  }

  for (let i = 0; i < parsed.entries.length; i += 1) {
    if (!isValidMealEntry(parsed.entries[i])) {
      throw new Error(`備份資料中第 ${i + 1} 筆飲食紀錄格式無效。`);
    }
  }

  if (!Array.isArray(parsed.customFoods)) {
    throw new Error('備份資料中的自訂食物 (customFoods) 必須為陣列。');
  }

  for (let i = 0; i < parsed.customFoods.length; i += 1) {
    if (!isValidFoodItem(parsed.customFoods[i])) {
      throw new Error(`備份資料中第 ${i + 1} 項自訂食物格式無效。`);
    }
  }

  if (typeof parsed.updatedAt !== 'string' || parsed.updatedAt.trim().length === 0) {
    throw new Error('備份資料缺少有效的更新時間 (updatedAt)。');
  }

  return {
    version: STORAGE_SCHEMA_VERSION,
    profile: parsed.profile,
    entries: parsed.entries,
    customFoods: parsed.customFoods,
    updatedAt: parsed.updatedAt,
  };
}
