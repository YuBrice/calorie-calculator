import type {
  ActivityLevel,
  GoalType,
  MacroPresetId,
  MacroRatios,
  UserProfile,
} from '../types';

export interface MacroPresetOption {
  id: Exclude<MacroPresetId, 'custom'>;
  label: string;
  description: string;
  ratios: MacroRatios;
}

export interface ActivityLevelOption {
  id: ActivityLevel;
  label: string;
  description: string;
  multiplier: number;
}

export interface GoalTypeOption {
  id: GoalType;
  label: string;
  description: string;
  deltaKcal: number | null;
}

export const MACRO_PRESETS: MacroPresetOption[] = [
  {
    id: 'balanced',
    label: '均衡飲食',
    description: '蛋白質 25% / 碳水 50% / 脂肪 25%，適合日常維持與初學者',
    ratios: { proteinPct: 25, carbsPct: 50, fatPct: 25 },
  },
  {
    id: 'high_protein',
    label: '高蛋白訓練',
    description: '蛋白質 35% / 碳水 40% / 脂肪 25%，適合減脂保肌與重訓族群',
    ratios: { proteinPct: 35, carbsPct: 40, fatPct: 25 },
  },
  {
    id: 'low_carb',
    label: '低碳控醣',
    description: '蛋白質 30% / 碳水 25% / 脂肪 45%，適合控醣與外食少澱粉族群',
    ratios: { proteinPct: 30, carbsPct: 25, fatPct: 45 },
  },
  {
    id: 'high_carb',
    label: '高碳耐力/增肌',
    description: '蛋白質 25% / 碳水 55% / 脂肪 20%，適合高訓練量與耐力運動',
    ratios: { proteinPct: 25, carbsPct: 55, fatPct: 20 },
  },
];

export const ACTIVITY_LEVEL_OPTIONS: ActivityLevelOption[] = [
  {
    id: 'sedentary',
    label: '久坐少動',
    description: '辦公室工作為主，幾乎沒有規律運動',
    multiplier: 1.2,
  },
  {
    id: 'light',
    label: '輕度活動',
    description: '每週運動 1–3 天，或日常步行量較多',
    multiplier: 1.375,
  },
  {
    id: 'moderate',
    label: '中度活動',
    description: '每週規律運動 3–5 天（如重訓、慢跑、球類）',
    multiplier: 1.55,
  },
  {
    id: 'active',
    label: '高度活動',
    description: '每週高強度訓練 6–7 天，或體力勞動工作',
    multiplier: 1.725,
  },
  {
    id: 'very_active',
    label: '極高活動',
    description: '每日兩次訓練、運動員或高強度體力工作',
    multiplier: 1.9,
  },
];

export const GOAL_TYPE_OPTIONS: GoalTypeOption[] = [
  {
    id: 'cut_aggressive',
    label: '積極減脂 (-500 kcal)',
    description: '每週約減 0.45 kg，適合體脂較高且可確保高蛋白攝取者',
    deltaKcal: -500,
  },
  {
    id: 'cut_mild',
    label: '溫和減脂 (-300 kcal)',
    description: '每週約減 0.27 kg，壓力較小、較不容易掉肌肉與復胖',
    deltaKcal: -300,
  },
  {
    id: 'maintain',
    label: '維持體重 (±0 kcal)',
    description: '貼近 TDEE 攝取，維持目前體態與運動表現',
    deltaKcal: 0,
  },
  {
    id: 'bulk_mild',
    label: '乾淨增肌 (+200 kcal)',
    description: '溫和熱量盈餘，配合重訓最大化肌肉成長並減少體脂增加',
    deltaKcal: 200,
  },
  {
    id: 'bulk_standard',
    label: '標準增肌 (+350 kcal)',
    description: '較高熱量盈餘，適合瘦弱體型或高訓練量增重期',
    deltaKcal: 350,
  },
  {
    id: 'custom',
    label: '自訂熱量目標',
    description: '直接輸入你想要的每日熱量目標（kcal）',
    deltaKcal: null,
  },
];

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: '我的紀錄',
  sex: 'male',
  age: 28,
  heightCm: 170,
  weightKg: 65,
  activityLevel: 'moderate',
  goalType: 'maintain',
  macroPreset: 'balanced',
  macroRatios: {
    proteinPct: 25,
    carbsPct: 50,
    fatPct: 25,
  },
  proteinPerKgHint: 1.6,
};
