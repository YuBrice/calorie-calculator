import { describe, expect, it } from 'vitest';
import {
  calculateBmr,
  calculateNutritionTargets,
  calculateTdee,
} from '../../src/domain';
import { DEFAULT_USER_PROFILE } from '../../src/data';
import type { UserProfile } from '../../src/types';

describe('calculateBmr (Mifflin-St Jeor)', () => {
  it('calculates male BMR accurately and rounds to integer kcal', () => {
    // 10 * 65 + 6.25 * 170 - 5 * 28 + 5 = 650 + 1062.5 - 140 + 5 = 1577.5 -> 1578
    expect(
      calculateBmr({
        sex: 'male',
        weightKg: 65,
        heightCm: 170,
        age: 28,
      }),
    ).toBe(1578);
  });

  it('calculates female BMR accurately and rounds to integer kcal', () => {
    // 10 * 55 + 6.25 * 160 - 5 * 26 - 161 = 550 + 1000 - 130 - 161 = 1259
    expect(
      calculateBmr({
        sex: 'female',
        weightKg: 55,
        heightCm: 160,
        age: 26,
      }),
    ).toBe(1259);
  });

  it('uses birthDate effective age on referenceDate when birthDate is provided', () => {
    // Base without age: 10 * 65 + 6.25 * 170 + 5 = 1717.5
    // Age 29 (before birthday 2026-11-29): 1717.5 - 145 = 1572.5 -> 1573
    expect(
      calculateBmr(
        {
          sex: 'male',
          weightKg: 65,
          heightCm: 170,
          age: 99,
          birthDate: '1996-11-30',
        },
        '2026-11-29',
      ),
    ).toBe(1573);

    // Age 30 (on birthday 2026-11-30): 1717.5 - 150 = 1567.5 -> 1568
    expect(
      calculateBmr(
        {
          sex: 'male',
          weightKg: 65,
          heightCm: 170,
          age: 29,
          birthDate: '1996-11-30',
        },
        '2026-11-30',
      ),
    ).toBe(1568);
  });
});

describe('calculateTdee', () => {
  it('applies each activity multiplier and rounds to integer kcal', () => {
    const bmr = 1500;
    expect(calculateTdee(bmr, 'sedentary')).toBe(1800);
    expect(calculateTdee(bmr, 'light')).toBe(2063);
    expect(calculateTdee(bmr, 'moderate')).toBe(2325);
    expect(calculateTdee(bmr, 'active')).toBe(2588);
    expect(calculateTdee(bmr, 'very_active')).toBe(2850);
  });
});

describe('calculateNutritionTargets', () => {
  it('computes goal deltas and dailyAdjustment correctly', () => {
    const base: UserProfile = {
      ...DEFAULT_USER_PROFILE,
      sex: 'male',
      age: 28,
      heightCm: 170,
      weightKg: 65,
      activityLevel: 'moderate',
      macroRatios: { proteinPct: 30, carbsPct: 45, fatPct: 25 },
    };

    const maintain = calculateNutritionTargets({ ...base, goalType: 'maintain' });
    expect(maintain.bmr).toBe(1578);
    expect(maintain.tdee).toBe(2446);
    expect(maintain.dailyCalories).toBe(2446);
    expect(maintain.dailyAdjustment).toBe(0);
    expect(maintain.recommendationNote).toContain('g/kg');

    const cutMild = calculateNutritionTargets({ ...base, goalType: 'cut_mild' });
    expect(cutMild.dailyCalories).toBe(2146);
    expect(cutMild.dailyAdjustment).toBe(-300);

    const cutAggressive = calculateNutritionTargets({
      ...base,
      goalType: 'cut_aggressive',
    });
    expect(cutAggressive.dailyCalories).toBe(1946);
    expect(cutAggressive.dailyAdjustment).toBe(-500);

    const bulkMild = calculateNutritionTargets({ ...base, goalType: 'bulk_mild' });
    expect(bulkMild.dailyCalories).toBe(2646);
    expect(bulkMild.dailyAdjustment).toBe(200);

    const bulkStandard = calculateNutritionTargets({
      ...base,
      goalType: 'bulk_standard',
    });
    expect(bulkStandard.dailyCalories).toBe(2796);
    expect(bulkStandard.dailyAdjustment).toBe(350);
  });

  it('clamps female non-custom target to 1200 kcal safety floor and notes it', () => {
    const petiteFemale: UserProfile = {
      ...DEFAULT_USER_PROFILE,
      sex: 'female',
      age: 35,
      heightCm: 152,
      weightKg: 45,
      activityLevel: 'sedentary',
      goalType: 'cut_aggressive',
    };

    const targets = calculateNutritionTargets(petiteFemale);
    // BMR = 450 + 950 - 175 - 161 = 1064; TDEE = 1277; 1277 - 500 = 777 -> clamped to 1200
    expect(targets.tdee).toBe(1277);
    expect(targets.dailyCalories).toBe(1200);
    expect(targets.dailyAdjustment).toBe(1200 - 1277);
    expect(targets.recommendationNote).toContain('1200');
    expect(targets.recommendationNote).toContain('安全熱量下限');
  });

  it('clamps male non-custom target to 1500 kcal safety floor and notes it', () => {
    const petiteMale: UserProfile = {
      ...DEFAULT_USER_PROFILE,
      sex: 'male',
      age: 40,
      heightCm: 162,
      weightKg: 52,
      activityLevel: 'sedentary',
      goalType: 'cut_aggressive',
    };

    const targets = calculateNutritionTargets(petiteMale);
    // BMR = 520 + 1012.5 - 200 + 5 = 1338; TDEE = 1606; 1606 - 500 = 1106 -> clamped to 1500
    expect(targets.tdee).toBe(1606);
    expect(targets.dailyCalories).toBe(1500);
    expect(targets.dailyAdjustment).toBe(1500 - 1606);
    expect(targets.recommendationNote).toContain('1500');
    expect(targets.recommendationNote).toContain('安全熱量下限');
  });

  it('uses customCalorieTarget for custom goal without applying safety floor', () => {
    const customProfile: UserProfile = {
      ...DEFAULT_USER_PROFILE,
      sex: 'male',
      goalType: 'custom',
      customCalorieTarget: 1350,
    };
    const targets = calculateNutritionTargets(customProfile);
    expect(targets.dailyCalories).toBe(1350);
    expect(targets.dailyAdjustment).toBe(1350 - targets.tdee);

    const fallbackCustom = calculateNutritionTargets({
      ...DEFAULT_USER_PROFILE,
      goalType: 'custom',
      customCalorieTarget: undefined,
    });
    expect(fallbackCustom.dailyCalories).toBe(fallbackCustom.tdee);
    expect(fallbackCustom.dailyAdjustment).toBe(0);
  });

  it('recomputes BMR, TDEE, and daily targets across birthday using referenceDate', () => {
    const profile: UserProfile = {
      ...DEFAULT_USER_PROFILE,
      sex: 'male',
      age: 29,
      birthDate: '1996-11-30',
      heightCm: 170,
      weightKg: 65,
      activityLevel: 'moderate',
      goalType: 'maintain',
    };

    const beforeBirthday = calculateNutritionTargets(profile, '2026-11-29');
    const onBirthday = calculateNutritionTargets(profile, '2026-11-30');

    expect(beforeBirthday.bmr).toBe(1573);
    expect(onBirthday.bmr).toBe(1568);
    expect(onBirthday.tdee).toBe(Math.round(1568 * 1.55));
    expect(onBirthday.dailyCalories).toBe(onBirthday.tdee);
  });
});
