import type { NutritionTargets } from './nutrition';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type FoodCategory =
  | 'staple'
  | 'protein'
  | 'meal'
  | 'drink'
  | 'veggie'
  | 'custom';

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  servingLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  isCustom?: boolean;
  tags?: string[];
}

export interface MealEntry {
  id: string;
  date: string;
  mealType: MealType;
  foodId?: string;
  name: string;
  servingLabel: string;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  isEstimated?: boolean;
  note?: string;
  createdAt: string;
}

export interface DailyTotals {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  entryCount: number;
}

export interface DailyProgress {
  totals: DailyTotals;
  targets: NutritionTargets;
  caloriesPct: number;
  caloriesRemaining: number;
  status: 'under' | 'near' | 'on_target' | 'over';
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

export interface DayBalance {
  date: string;
  dayLabel: string;
  intake: number;
  target: number;
  tdee: number;
  deltaFromTarget: number;
  deltaFromTdee: number;
  hasLog: boolean;
}

export interface WeeklySummary {
  weekStart: string;
  weekEnd: string;
  days: DayBalance[];
  loggedDays: number;
  totalIntake: number;
  totalTarget: number;
  totalTdee: number;
  averageIntake: number;
  weeklyBalanceVsTarget: number;
  weeklyBalanceVsTdee: number;
  estimatedWeightChangeKg: number;
  onTrackDays: number;
}
