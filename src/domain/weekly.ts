import type {
  DailyProgress,
  DailyTotals,
  DayBalance,
  MealEntry,
  NutritionTargets,
  WeeklySummary,
} from '../types';

const WEEKDAY_LABELS = ['週一', '週二', '週三', '週四', '週五', '週六', '週日'] as const;

function parseLocalDate(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`無效的日期格式（需為 YYYY-MM-DD）：${dateStr}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Use local noon to avoid DST midnight boundary shifts when adding/subtracting days.
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new Error(`無效的日曆日期：${dateStr}`);
  }
  return date;
}

function roundOneDecimal(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function resolveDailyStatus(caloriesPct: number): DailyProgress['status'] {
  if (caloriesPct < 85) {
    return 'under';
  }
  if (caloriesPct < 95) {
    return 'near';
  }
  if (caloriesPct <= 105) {
    return 'on_target';
  }
  return 'over';
}

/**
 * Formats the local calendar date as YYYY-MM-DD without using UTC conversion.
 */
export function getTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Shifts a local YYYY-MM-DD date string by `deltaDays` calendar days.
 */
export function shiftDate(dateStr: string, deltaDays: number): string {
  const date = parseLocalDate(dateStr);
  date.setDate(date.getDate() + deltaDays);
  return getTodayDateString(date);
}

/**
 * Returns the Monday (YYYY-MM-DD) of the Monday-Sunday week containing `dateStr`.
 */
export function getWeekStartDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  const dayOfWeek = date.getDay(); // 0 (Sun) .. 6 (Sat)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  date.setDate(date.getDate() + diffToMonday);
  return getTodayDateString(date);
}

/**
 * Aggregates calories, macros, and entry count for a specific local date.
 */
export function calculateDailyTotals(
  entries: MealEntry[],
  date: string,
): DailyTotals {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let entryCount = 0;

  for (const entry of entries) {
    if (entry.date !== date) {
      continue;
    }
    calories += entry.calories;
    protein += entry.protein;
    carbs += entry.carbs;
    fat += entry.fat;
    entryCount += 1;
  }

  return {
    date,
    calories: Math.round(calories),
    protein: roundOneDecimal(protein),
    carbs: roundOneDecimal(carbs),
    fat: roundOneDecimal(fat),
    entryCount,
  };
}

/**
 * Evaluates a day's intake totals against personalized nutrition targets.
 */
export function calculateDailyProgress(
  entries: MealEntry[],
  date: string,
  targets: NutritionTargets,
): DailyProgress {
  const totals = calculateDailyTotals(entries, date);
  const caloriesPct =
    targets.dailyCalories > 0
      ? Math.round((totals.calories / targets.dailyCalories) * 100)
      : 0;
  const caloriesRemaining = targets.dailyCalories - totals.calories;

  return {
    totals,
    targets,
    caloriesPct,
    caloriesRemaining,
    status: resolveDailyStatus(caloriesPct),
    proteinPct:
      targets.macros.protein > 0
        ? Math.round((totals.protein / targets.macros.protein) * 100)
        : 0,
    carbsPct:
      targets.macros.carbs > 0
        ? Math.round((totals.carbs / targets.macros.carbs) * 100)
        : 0,
    fatPct:
      targets.macros.fat > 0
        ? Math.round((totals.fat / targets.macros.fat) * 100)
        : 0,
  };
}

/**
 * Summarizes a Monday-Sunday week's calorie intake, target/TDEE balances, and estimated weight change.
 *
 * Weekly `totalTarget` and `totalTdee` are accumulated over `loggedDays` (not all 7 days) so
 * unlogged or future days do not create artificial calorie deficits. Each `DayBalance` still
 * carries daily `target` and `tdee` references, with deltas set to 0 when `hasLog` is false.
 */
export function calculateWeeklySummary(
  entries: MealEntry[],
  weekStart: string,
  targets: NutritionTargets,
): WeeklySummary {
  const normalizedStart = getWeekStartDate(weekStart);
  const weekEnd = shiftDate(normalizedStart, 6);

  const days: DayBalance[] = [];
  let loggedDays = 0;
  let totalIntake = 0;
  let onTrackDays = 0;

  for (let i = 0; i < 7; i += 1) {
    const date = shiftDate(normalizedStart, i);
    const totals = calculateDailyTotals(entries, date);
    const intake = totals.calories;
    const hasLog = intake > 0 || totals.entryCount > 0;
    const deltaFromTarget = hasLog ? intake - targets.dailyCalories : 0;
    const deltaFromTdee = hasLog ? intake - targets.tdee : 0;

    if (hasLog) {
      loggedDays += 1;
      totalIntake += intake;
      const pct =
        targets.dailyCalories > 0
          ? Math.round((intake / targets.dailyCalories) * 100)
          : 0;
      if (resolveDailyStatus(pct) === 'on_target') {
        onTrackDays += 1;
      }
    }

    days.push({
      date,
      dayLabel: WEEKDAY_LABELS[i],
      intake,
      target: targets.dailyCalories,
      tdee: targets.tdee,
      deltaFromTarget,
      deltaFromTdee,
      hasLog,
    });
  }

  const totalTarget = loggedDays * targets.dailyCalories;
  const totalTdee = loggedDays * targets.tdee;
  const averageIntake = loggedDays > 0 ? Math.round(totalIntake / loggedDays) : 0;
  const weeklyBalanceVsTarget = totalIntake - totalTarget;
  const weeklyBalanceVsTdee = totalIntake - totalTdee;
  const rawWeightChange = Number((weeklyBalanceVsTdee / 7700).toFixed(2));
  const estimatedWeightChangeKg = Object.is(rawWeightChange, -0)
    ? 0
    : rawWeightChange;

  return {
    weekStart: normalizedStart,
    weekEnd,
    days,
    loggedDays,
    totalIntake,
    totalTarget,
    totalTdee,
    averageIntake,
    weeklyBalanceVsTarget,
    weeklyBalanceVsTdee,
    estimatedWeightChangeKg,
    onTrackDays,
  };
}
