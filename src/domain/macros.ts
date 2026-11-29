import type { FoodItem, MacroGrams, MacroRatios } from '../types';

const MACRO_KEYS: readonly (keyof MacroRatios)[] = [
  'proteinPct',
  'carbsPct',
  'fatPct',
];

const DEFAULT_FALLBACK_RATIOS: MacroRatios = {
  proteinPct: 25,
  carbsPct: 50,
  fatPct: 25,
};

function sanitizeNonNegative(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}

function roundOneDecimal(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Normalizes macro percentage ratios so all values are non-negative integers summing to 100.
 * When `changedKey` is specified, it is clamped to 0..100 and the other two ratios are
 * scaled proportionally (with any integer rounding remainder assigned to the larger one).
 */
export function normalizeMacroRatios(
  ratios: MacroRatios,
  changedKey?: keyof MacroRatios,
): MacroRatios {
  if (changedKey) {
    const clampedChanged = Math.max(
      0,
      Math.min(100, Math.round(sanitizeNonNegative(ratios[changedKey]))),
    );
    const remaining = 100 - clampedChanged;
    const [keyA, keyB] = MACRO_KEYS.filter((key) => key !== changedKey);
    const valA = sanitizeNonNegative(ratios[keyA]);
    const valB = sanitizeNonNegative(ratios[keyB]);
    const otherSum = valA + valB;

    let nextA: number;
    let nextB: number;

    if (remaining === 0) {
      nextA = 0;
      nextB = 0;
    } else if (otherSum <= 0) {
      const half = Math.floor(remaining / 2);
      nextA = remaining - half;
      nextB = half;
    } else {
      const floorA = Math.floor((valA / otherSum) * remaining);
      const floorB = Math.floor((valB / otherSum) * remaining);
      const remainder = remaining - (floorA + floorB);

      if (valA >= valB) {
        nextA = floorA + remainder;
        nextB = floorB;
      } else {
        nextA = floorA;
        nextB = floorB + remainder;
      }
    }

    return {
      ...ratios,
      [changedKey]: clampedChanged,
      [keyA]: nextA,
      [keyB]: nextB,
    };
  }

  const rawValues: Record<keyof MacroRatios, number> = {
    proteinPct: sanitizeNonNegative(ratios.proteinPct),
    carbsPct: sanitizeNonNegative(ratios.carbsPct),
    fatPct: sanitizeNonNegative(ratios.fatPct),
  };

  const sum = rawValues.proteinPct + rawValues.carbsPct + rawValues.fatPct;
  if (sum <= 0) {
    return { ...DEFAULT_FALLBACK_RATIOS };
  }

  const exact = MACRO_KEYS.map((key) => {
    const share = (rawValues[key] / sum) * 100;
    const floored = Math.floor(share);
    return {
      key,
      floored,
      fraction: share - floored,
    };
  });

  let remainder = 100 - exact.reduce((acc, item) => acc + item.floored, 0);
  const byFraction = [...exact].sort((a, b) => b.fraction - a.fraction);

  for (let i = 0; i < byFraction.length && remainder > 0; i += 1) {
    byFraction[i].floored += 1;
    remainder -= 1;
  }

  const result: MacroRatios = {
    proteinPct: 0,
    carbsPct: 0,
    fatPct: 0,
  };
  for (const item of exact) {
    result[item.key] = item.floored;
  }

  return result;
}

/**
 * Converts daily calorie target and macro percentage split into daily gram targets.
 * Protein = 4 kcal/g, Carbs = 4 kcal/g, Fat = 9 kcal/g.
 */
export function calculateMacrosFromCalories(
  dailyCalories: number,
  ratios: MacroRatios,
): MacroGrams {
  const safeCalories = sanitizeNonNegative(dailyCalories);
  const normalized = normalizeMacroRatios(ratios);

  return {
    protein: Math.round((safeCalories * (normalized.proteinPct / 100)) / 4),
    carbs: Math.round((safeCalories * (normalized.carbsPct / 100)) / 4),
    fat: Math.round((safeCalories * (normalized.fatPct / 100)) / 9),
  };
}

/**
 * Estimates total kcal from macro gram amounts (4/4/9 kcal/g).
 */
export function estimateCaloriesFromMacros(macros: MacroGrams): number {
  const protein = sanitizeNonNegative(macros.protein);
  const carbs = sanitizeNonNegative(macros.carbs);
  const fat = sanitizeNonNegative(macros.fat);
  return Math.round(protein * 4 + carbs * 4 + fat * 9);
}

/**
 * Scales a food item's calories (rounded integer) and macros (1 decimal place) by servings.
 */
export function scaleFoodNutrition(
  food: Pick<FoodItem, 'calories' | 'protein' | 'carbs' | 'fat'>,
  servings: number,
): { calories: number; protein: number; carbs: number; fat: number } {
  const safeServings = sanitizeNonNegative(servings);
  return {
    calories: Math.round(sanitizeNonNegative(food.calories) * safeServings),
    protein: roundOneDecimal(sanitizeNonNegative(food.protein) * safeServings),
    carbs: roundOneDecimal(sanitizeNonNegative(food.carbs) * safeServings),
    fat: roundOneDecimal(sanitizeNonNegative(food.fat) * safeServings),
  };
}
