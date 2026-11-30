export type PhotoAnalysisMode = 'meal' | 'label';

export type GeminiVisionModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-3.5-flash-lite'
  | 'gemini-4-argon';

export type AnalysisConfidence = 'high' | 'medium' | 'low';

export interface AiSettings {
  apiKey: string;
  model: GeminiVisionModelId;
}

export interface AnalyzedFoodItem {
  id: string;
  name: string;
  servingLabel: string;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: AnalysisConfidence;
  note?: string;
}

export interface PhotoAnalysisResult {
  mode: PhotoAnalysisMode;
  summary: string;
  items: AnalyzedFoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  perPackageServings?: number;
}

export interface ProcessedPhoto {
  base64: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  byteSize: number;
  previewUrl: string;
}
