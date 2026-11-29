import type { FoodItem, MealEntry } from './food';
import type { UserProfile } from './nutrition';

export const STORAGE_SCHEMA_VERSION = 1;

export interface AppPersistedState {
  version: number;
  profile: UserProfile;
  entries: MealEntry[];
  customFoods: FoodItem[];
  updatedAt: string;
}
