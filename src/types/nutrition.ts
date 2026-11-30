export type Sex = 'male' | 'female';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export type GoalType =
  | 'cut_aggressive'
  | 'cut_mild'
  | 'maintain'
  | 'bulk_mild'
  | 'bulk_standard'
  | 'custom';

export type MacroPresetId =
  | 'balanced'
  | 'high_protein'
  | 'low_carb'
  | 'high_carb'
  | 'custom';

export interface MacroRatios {
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

export interface MacroGrams {
  protein: number;
  carbs: number;
  fat: number;
}

export interface UserProfile {
  name: string;
  sex: Sex;
  age: number;
  birthDate?: string; // Optional local YYYY-MM-DD birth date; when set, age auto-updates on birthdays
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
  customCalorieTarget?: number;
  macroPreset: MacroPresetId;
  macroRatios: MacroRatios;
  proteinPerKgHint?: number;
}

export interface NutritionTargets {
  bmr: number;
  tdee: number;
  dailyCalories: number;
  dailyAdjustment: number;
  macros: MacroGrams;
  macroRatios: MacroRatios;
  recommendationNote: string;
}
