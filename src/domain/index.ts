export {
  MIN_PROFILE_AGE,
  MAX_PROFILE_AGE,
  type NextBirthdayInfo,
  isValidBirthDateString,
  calculateAgeFromBirthDate,
  isBirthdayOnDate,
  getNextBirthdayInfo,
  resolveEffectiveAge,
  syncProfileAgeWithBirthDate,
} from './age';
export {
  calculateBmr,
  calculateTdee,
  calculateNutritionTargets,
} from './bmr';
export {
  normalizeMacroRatios,
  calculateMacrosFromCalories,
  estimateCaloriesFromMacros,
  scaleFoodNutrition,
} from './macros';
export {
  getTodayDateString,
  shiftDate,
  getWeekStartDate,
  calculateDailyTotals,
  calculateDailyProgress,
  calculateWeeklySummary,
} from './weekly';
