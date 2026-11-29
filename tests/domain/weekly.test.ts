import { describe, expect, it } from 'vitest';
import {
  calculateDailyProgress,
  calculateDailyTotals,
  calculateNutritionTargets,
  calculateWeeklySummary,
  getTodayDateString,
  getWeekStartDate,
  shiftDate,
} from '../../src/domain';
import { DEFAULT_USER_PROFILE } from '../../src/data';
import type { MealEntry, NutritionTargets } from '../../src/types';

function makeEntry(overrides: Partial<MealEntry> = {}): MealEntry {
  return {
    id: 'entry-1',
    date: '2026-11-23',
    mealType: 'lunch',
    name: '雞胸肉便當',
    servingLabel: '1 盒',
    servings: 1,
    calories: 540,
    protein: 42,
    carbs: 62,
    fat: 12,
    createdAt: '2026-11-23T12:00:00.000Z',
    ...overrides,
  };
}

describe('local date utilities', () => {
  it('formats local calendar date without UTC day-shift bugs', () => {
    // Local 2026-11-29 00:30 (which in UTC+8 is 2026-11-28T16:30Z in toISOString())
    const earlyMorningLocal = new Date(2026, 10, 29, 0, 30, 0);
    expect(getTodayDateString(earlyMorningLocal)).toBe('2026-11-29');

    const lateNightLocal = new Date(2026, 0, 1, 23, 59, 59);
    expect(getTodayDateString(lateNightLocal)).toBe('2026-01-01');
  });

  it('shifts dates across month, leap-year, and year boundaries', () => {
    expect(shiftDate('2026-11-29', 2)).toBe('2026-12-01');
    expect(shiftDate('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftDate('2024-02-28', 2)).toBe('2024-03-01');
  });

  it('computes Monday weekStart for Monday, mid-week, and Sunday dates', () => {
    expect(getWeekStartDate('2026-11-23')).toBe('2026-11-23'); // Monday
    expect(getWeekStartDate('2026-11-25')).toBe('2026-11-23'); // Wednesday
    expect(getWeekStartDate('2026-11-29')).toBe('2026-11-23'); // Sunday
  });
});

describe('calculateDailyTotals & calculateDailyProgress', () => {
  const targets: NutritionTargets = {
    ...calculateNutritionTargets(DEFAULT_USER_PROFILE),
    dailyCalories: 2000,
    tdee: 2300,
    macros: { protein: 125, carbs: 250, fat: 56 },
  };

  it('aggregates only entries matching the given date', () => {
    const entries: MealEntry[] = [
      makeEntry({ id: '1', date: '2026-11-23', calories: 600, protein: 30.2, carbs: 70.4, fat: 15.1 }),
      makeEntry({ id: '2', date: '2026-11-23', calories: 400, protein: 20.3, carbs: 40.1, fat: 10.2 }),
      makeEntry({ id: '3', date: '2026-11-24', calories: 900 }),
    ];

    const totals = calculateDailyTotals(entries, '2026-11-23');
    expect(totals).toEqual({
      date: '2026-11-23',
      calories: 1000,
      protein: 50.5,
      carbs: 110.5,
      fat: 25.3,
      entryCount: 2,
    });
  });

  it('classifies daily progress status across under / near / on_target / over', () => {
    expect(
      calculateDailyProgress([makeEntry({ calories: 1680 })], '2026-11-23', targets)
        .status,
    ).toBe('under'); // 84%

    expect(
      calculateDailyProgress([makeEntry({ calories: 1700 })], '2026-11-23', targets)
        .status,
    ).toBe('near'); // 85%

    expect(
      calculateDailyProgress([makeEntry({ calories: 1900 })], '2026-11-23', targets)
        .status,
    ).toBe('on_target'); // 95%

    expect(
      calculateDailyProgress([makeEntry({ calories: 2100 })], '2026-11-23', targets)
        .status,
    ).toBe('on_target'); // 105% (<= 105%)

    const overProgress = calculateDailyProgress(
      [makeEntry({ calories: 2120 })],
      '2026-11-23',
      targets,
    );
    expect(overProgress.status).toBe('over');
    expect(overProgress.caloriesRemaining).toBe(-120);
  });
});

describe('calculateWeeklySummary', () => {
  const targets: NutritionTargets = {
    ...calculateNutritionTargets(DEFAULT_USER_PROFILE),
    dailyCalories: 2000,
    tdee: 2500,
    dailyAdjustment: -500,
    macros: { protein: 150, carbs: 200, fat: 67 },
  };

  it('handles empty week cleanly without fake deficits', () => {
    const summary = calculateWeeklySummary([], '2026-11-23', targets);
    expect(summary.weekStart).toBe('2026-11-23');
    expect(summary.weekEnd).toBe('2026-11-29');
    expect(summary.days).toHaveLength(7);
    expect(summary.days.map((d) => d.dayLabel)).toEqual([
      '週一',
      '週二',
      '週三',
      '週四',
      '週五',
      '週六',
      '週日',
    ]);
    expect(summary.loggedDays).toBe(0);
    expect(summary.totalIntake).toBe(0);
    expect(summary.totalTarget).toBe(0);
    expect(summary.totalTdee).toBe(0);
    expect(summary.averageIntake).toBe(0);
    expect(summary.weeklyBalanceVsTarget).toBe(0);
    expect(summary.weeklyBalanceVsTdee).toBe(0);
    expect(summary.estimatedWeightChangeKg).toBe(0);
    expect(summary.onTrackDays).toBe(0);
  });

  it('computes logged-day deficit, surplus, on-track days, and 7700 kcal/kg weight change', () => {
    // 7 days: Mon-Thu 1950 kcal (-550 vs TDEE each, on target 98%), Fri-Sat 2000 kcal (-500 vs TDEE, on target 100%), Sun unlogged
    //Wait let's make 7 logged days totaling -3850 kcal vs TDEE -> -0.50 kg!
    // Mon-Sat: 1950 kcal each (6 * 1950 = 11700), Sun: 1950 kcal -> 7 * 1950 = 13650 vs 7 * 2500 = 17500 -> -3850 kcal -> -0.5 kg
    const entries: MealEntry[] = [
      makeEntry({ id: 'd1', date: '2026-11-23', calories: 1950 }),
      makeEntry({ id: 'd2', date: '2026-11-24', calories: 1950 }),
      makeEntry({ id: 'd3', date: '2026-11-25', calories: 1950 }),
      makeEntry({ id: 'd4', date: '2026-11-26', calories: 1950 }),
      makeEntry({ id: 'd5', date: '2026-11-27', calories: 1950 }),
      makeEntry({ id: 'd6', date: '2026-11-28', calories: 1950 }),
      makeEntry({ id: 'd7', date: '2026-11-29', calories: 1950 }),
    ];

    const deficitSummary = calculateWeeklySummary(entries, '2026-11-23', targets);
    expect(deficitSummary.loggedDays).toBe(7);
    expect(deficitSummary.totalIntake).toBe(13650);
    expect(deficitSummary.totalTarget).toBe(14000);
    expect(deficitSummary.totalTdee).toBe(17500);
    expect(deficitSummary.weeklyBalanceVsTarget).toBe(-350);
    expect(deficitSummary.weeklyBalanceVsTdee).toBe(-3850);
    expect(deficitSummary.estimatedWeightChangeKg).toBe(-0.5);
    expect(deficitSummary.onTrackDays).toBe(7);

    // Partial week with surplus on 2 logged days (+3850 each -> +7700 kcal -> +1.0 kg)
    const surplusEntries: MealEntry[] = [
      makeEntry({ id: 's1', date: '2026-11-23', calories: 6350 }),
      makeEntry({ id: 's2', date: '2026-11-25', calories: 6350 }),
    ];
    const surplusSummary = calculateWeeklySummary(
      surplusEntries,
      '2026-11-25', // mid-week date should normalize to 2026-11-23
      targets,
    );
    expect(surplusSummary.weekStart).toBe('2026-11-23');
    expect(surplusSummary.loggedDays).toBe(2);
    expect(surplusSummary.totalTdee).toBe(5000);
    expect(surplusSummary.weeklyBalanceVsTdee).toBe(7700);
    expect(surplusSummary.estimatedWeightChangeKg).toBe(1);
    expect(surplusSummary.days[1].hasLog).toBe(false);
    expect(surplusSummary.days[1].deltaFromTdee).toBe(0);
    expect(surplusSummary.days[1].deltaFromTarget).toBe(0);
  });
});
