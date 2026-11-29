import { describe, expect, it } from 'vitest';
import {
  BUILTIN_FOODS,
  COARSE_ESTIMATE_PRESETS,
  MACRO_PRESETS,
} from '../../src/data';
import {
  calculateMacrosFromCalories,
  estimateCaloriesFromMacros,
  normalizeMacroRatios,
  scaleFoodNutrition,
} from '../../src/domain';

describe('normalizeMacroRatios', () => {
  it('normalizes arbitrary, floating, or invalid ratios to integers summing to 100', () => {
    const fromFloats = normalizeMacroRatios({
      proteinPct: 33.3,
      carbsPct: 33.3,
      fatPct: 33.3,
    });
    expect(fromFloats.proteinPct + fromFloats.carbsPct + fromFloats.fatPct).toBe(100);
    expect(Number.isInteger(fromFloats.proteinPct)).toBe(true);

    const withInvalid = normalizeMacroRatios({
      proteinPct: Number.NaN,
      carbsPct: -20,
      fatPct: 0,
    });
    expect(withInvalid).toEqual({ proteinPct: 25, carbsPct: 50, fatPct: 25 });
  });

  it('adjusts the other two macros proportionally when changedKey is updated', () => {
    // Initial P25 / C50 / F25 -> user sets proteinPct to 40 (remaining 60, C=50 >= F=25)
    const updated = normalizeMacroRatios(
      { proteinPct: 40, carbsPct: 50, fatPct: 25 },
      'proteinPct',
    );
    expect(updated.proteinPct).toBe(40);
    expect(updated.carbsPct).toBe(40);
    expect(updated.fatPct).toBe(20);
    expect(updated.proteinPct + updated.carbsPct + updated.fatPct).toBe(100);
  });

  it('puts integer rounding remainder on the larger of the other two ratios', () => {
    // changedKey carbsPct = 35 -> remaining = 65; proteinPct=30, fatPct=20
    // 30/50*65 = 39, 20/50*65 = 26 -> exact 39/26.
    // Now try remaining = 67 with proteinPct=40, fatPct=20 (ratio 2:1):
    // floor(40/60*67) = 44, floor(20/60*67) = 22, rem = 1 -> goes to proteinPct (larger) -> 45 / 22.
    const updated = normalizeMacroRatios(
      { proteinPct: 40, carbsPct: 33, fatPct: 20 },
      'carbsPct',
    );
    expect(updated).toEqual({ proteinPct: 45, carbsPct: 33, fatPct: 22 });
    expect(updated.proteinPct + updated.carbsPct + updated.fatPct).toBe(100);
  });

  it('clamps changedKey to 0..100 and handles zeroed remaining ratios cleanly', () => {
    const maxed = normalizeMacroRatios(
      { proteinPct: 120, carbsPct: 50, fatPct: 25 },
      'proteinPct',
    );
    expect(maxed).toEqual({ proteinPct: 100, carbsPct: 0, fatPct: 0 });

    const fromZeroOthers = normalizeMacroRatios(
      { proteinPct: -10, carbsPct: 0, fatPct: 0 },
      'proteinPct',
    );
    expect(fromZeroOthers).toEqual({ proteinPct: 0, carbsPct: 50, fatPct: 50 });
  });
});

describe('calculateMacrosFromCalories & estimateCaloriesFromMacros', () => {
  it('converts calories and ratios into integer macro grams (4/4/9)', () => {
    // 2000 kcal at 30/40/30 -> P: 600/4=150g, C: 800/4=200g, F: 600/9=66.67->67g
    const grams = calculateMacrosFromCalories(2000, {
      proteinPct: 30,
      carbsPct: 40,
      fatPct: 30,
    });
    expect(grams).toEqual({ protein: 150, carbs: 200, fat: 67 });
    expect(estimateCaloriesFromMacros(grams)).toBe(
      Math.round(150 * 4 + 200 * 4 + 67 * 9),
    );
  });
});

describe('scaleFoodNutrition', () => {
  it('scales calories to integer and macros to 1 decimal place', () => {
    const scaled = scaleFoodNutrition(
      { calories: 280, protein: 5.2, carbs: 62, fat: 0.6 },
      0.75,
    );
    expect(scaled).toEqual({
      calories: 210,
      protein: 3.9,
      carbs: 46.5,
      fat: 0.5,
    });
  });

  it('handles zero servings safely', () => {
    expect(
      scaleFoodNutrition({ calories: 300, protein: 20, carbs: 30, fat: 10 }, 0),
    ).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

describe('Taiwan food & preset catalogs', () => {
  it('contains at least 50 built-in foods across all core categories with unique IDs', () => {
    expect(BUILTIN_FOODS.length).toBeGreaterThanOrEqual(50);
    const ids = new Set(BUILTIN_FOODS.map((food) => food.id));
    expect(ids.size).toBe(BUILTIN_FOODS.length);

    const categories = new Set(BUILTIN_FOODS.map((food) => food.category));
    expect(categories.has('staple')).toBe(true);
    expect(categories.has('protein')).toBe(true);
    expect(categories.has('meal')).toBe(true);
    expect(categories.has('drink')).toBe(true);
    expect(categories.has('veggie')).toBe(true);
  });

  it('provides valid coarse estimate presets and macro presets summing to 100', () => {
    expect(COARSE_ESTIMATE_PRESETS.length).toBeGreaterThanOrEqual(10);
    for (const preset of COARSE_ESTIMATE_PRESETS) {
      expect(preset.portionHint.length).toBeGreaterThan(0);
      expect(preset.calories).toBeGreaterThanOrEqual(0);
    }

    for (const macroPreset of MACRO_PRESETS) {
      const { proteinPct, carbsPct, fatPct } = macroPreset.ratios;
      expect(proteinPct + carbsPct + fatPct).toBe(100);
    }
  });
});
