import type {
  ActivityLevel,
  GoalType,
  NutritionTargets,
  UserProfile,
} from '../types';
import { resolveEffectiveAge } from './age';
import { calculateMacrosFromCalories, normalizeMacroRatios } from './macros';

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GOAL_DELTAS: Record<Exclude<GoalType, 'custom'>, number> = {
  cut_aggressive: -500,
  cut_mild: -300,
  maintain: 0,
  bulk_mild: 200,
  bulk_standard: 350,
};

const SAFETY_FLOOR_KCAL: Record<UserProfile['sex'], number> = {
  female: 1200,
  male: 1500,
};

/**
 * Computes Basal Metabolic Rate (BMR) in kcal/day using the Mifflin-St Jeor equation.
 */
export function calculateBmr(
  profile: Pick<UserProfile, 'sex' | 'weightKg' | 'heightCm' | 'age' | 'birthDate'>,
  referenceDate?: string,
): number {
  const effectiveAge =
    profile.birthDate !== undefined
      ? resolveEffectiveAge(profile, referenceDate)
      : profile.age;
  const base =
    10 * profile.weightKg + 6.25 * profile.heightCm - 5 * effectiveAge;
  const raw = profile.sex === 'male' ? base + 5 : base - 161;
  return Math.max(0, Math.round(raw));
}

/**
 * Computes Total Daily Energy Expenditure (TDEE) in kcal/day.
 */
export function calculateTdee(
  bmr: number,
  activityLevel: ActivityLevel,
): number {
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel];
  return Math.max(0, Math.round(bmr * multiplier));
}

function buildRecommendationNote(
  profile: UserProfile,
  dailyCalories: number,
  tdee: number,
  proteinGrams: number,
  wasClamped: boolean,
): string {
  const proteinPerKg =
    profile.weightKg > 0
      ? Number((proteinGrams / profile.weightKg).toFixed(1))
      : 0;

  if (wasClamped) {
    const floor = SAFETY_FLOOR_KCAL[profile.sex];
    const sexLabel = profile.sex === 'female' ? '女性' : '男性';
    return `已自動套用安全熱量下限（${sexLabel} ${floor} kcal），避免過度節食影響基礎代謝；目前蛋白質約 ${proteinPerKg} g/kg。`;
  }

  const proteinHint =
    proteinPerKg < 1.2
      ? `目前蛋白質約 ${proteinPerKg} g/kg，建議可適度提高至 1.2–1.6 g/kg 以維持肌肉量。`
      : `目前蛋白質約 ${proteinPerKg} g/kg，有助於維持肌肉與飽足感。`;

  switch (profile.goalType) {
    case 'cut_aggressive':
      return `設定為積極減脂（每日約赤字 ${Math.abs(dailyCalories - tdee)} kcal），請優先攝取原型食物與足夠蛋白；${proteinHint}`;
    case 'cut_mild':
      return `設定為溫和減脂（每日約赤字 ${Math.abs(dailyCalories - tdee)} kcal），穩定執行較易長期維持；${proteinHint}`;
    case 'maintain':
      return `維持期建議攝取貼近 TDEE 的熱量並均衡分配三餐；${proteinHint}`;
    case 'bulk_mild':
      return `設定為乾淨增肌（每日約盈餘 ${dailyCalories - tdee} kcal），搭配阻力訓練可減少多餘脂肪囤積；${proteinHint}`;
    case 'bulk_standard':
      return `設定為標準增肌（每日約盈餘 ${dailyCalories - tdee} kcal），建議在訓練前後補充碳水與蛋白；${proteinHint}`;
    case 'custom': {
      const diff = dailyCalories - tdee;
      const diffText =
        diff === 0
          ? '與 TDEE 持平'
          : diff > 0
            ? `高於 TDEE ${diff} kcal`
            : `低於 TDEE ${Math.abs(diff)} kcal`;
      return `已套用自訂熱量目標（${diffText}）；${proteinHint}`;
    }
  }
}

/**
 * Computes personalized daily calorie, macro, and guidance targets for a user profile.
 */
export function calculateNutritionTargets(
  profile: UserProfile,
  referenceDate?: string,
): NutritionTargets {
  const bmr = calculateBmr(profile, referenceDate);
  const tdee = calculateTdee(bmr, profile.activityLevel);

  let dailyCalories: number;
  let wasClamped = false;

  if (profile.goalType === 'custom') {
    const customTarget = profile.customCalorieTarget;
    dailyCalories =
      typeof customTarget === 'number' && Number.isFinite(customTarget)
        ? Math.max(0, Math.round(customTarget))
        : tdee;
  } else {
    const rawTarget = tdee + GOAL_DELTAS[profile.goalType];
    const floor = SAFETY_FLOOR_KCAL[profile.sex];
    if (rawTarget < floor) {
      dailyCalories = floor;
      wasClamped = true;
    } else {
      dailyCalories = Math.round(rawTarget);
    }
  }

  const dailyAdjustment = dailyCalories - tdee;
  const macroRatios = normalizeMacroRatios(profile.macroRatios);
  const macros = calculateMacrosFromCalories(dailyCalories, macroRatios);
  const recommendationNote = buildRecommendationNote(
    profile,
    dailyCalories,
    tdee,
    macros.protein,
    wasClamped,
  );

  return {
    bmr,
    tdee,
    dailyCalories,
    dailyAdjustment,
    macros,
    macroRatios,
    recommendationNote,
  };
}
