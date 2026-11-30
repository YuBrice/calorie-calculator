import type { AiSettings, GeminiVisionModelId } from '../types';

/**
 * Stored separately from `calorie_tracker_app_state` so JSON backups never export the user's API key.
 */
export const AI_SETTINGS_STORAGE_KEY = 'calorie_tracker_ai_settings';

export const DEFAULT_GEMINI_VISION_MODEL: GeminiVisionModelId = 'gemini-4-hydrogen';

export const GEMINI_VISION_MODEL_OPTIONS: ReadonlyArray<{
  id: GeminiVisionModelId;
  label: string;
  description: string;
}> = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen（推薦・均衡快速）',
    description: '日常餐點與營養標示辨識首選，速度與準確度均衡',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite（最快速・超省額度）',
    description: '回應最快且消耗額度最少，適合單純品項或清晰營養標示',
  },
  {
    id: 'gemini-4-argon',
    label: 'Gemini 4 Argon（高精準解析）',
    description: '適合多樣便當、複雜料理與份量細節較多的餐點估算',
  },
];

const VALID_MODELS = new Set<GeminiVisionModelId>(
  GEMINI_VISION_MODEL_OPTIONS.map((option) => option.id),
);

function getBrowserStorage(): Storage | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function isValidModelId(value: unknown): value is GeminiVisionModelId {
  return (
    typeof value === 'string' &&
    VALID_MODELS.has(value as GeminiVisionModelId)
  );
}

function createDefaultAiSettings(): AiSettings {
  return {
    apiKey: '',
    model: DEFAULT_GEMINI_VISION_MODEL,
  };
}

export function loadAiSettings(): AiSettings {
  const storage = getBrowserStorage();
  if (!storage) {
    return createDefaultAiSettings();
  }

  try {
    const raw = storage.getItem(AI_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return createDefaultAiSettings();
    }

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return createDefaultAiSettings();
    }

    const record = parsed as Record<string, unknown>;
    const apiKey = typeof record.apiKey === 'string' ? record.apiKey.trim() : '';
    const model = isValidModelId(record.model)
      ? record.model
      : DEFAULT_GEMINI_VISION_MODEL;

    return { apiKey, model };
  } catch {
    return createDefaultAiSettings();
  }
}

export function saveAiSettings(settings: AiSettings): void {
  const storage = getBrowserStorage();
  if (!storage) {
    return;
  }

  const normalized: AiSettings = {
    apiKey: typeof settings.apiKey === 'string' ? settings.apiKey.trim() : '',
    model: isValidModelId(settings.model)
      ? settings.model
      : DEFAULT_GEMINI_VISION_MODEL,
  };

  try {
    storage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota or restricted-context write failures cleanly.
  }
}

export function clearAiSettings(): void {
  const storage = getBrowserStorage();
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(AI_SETTINGS_STORAGE_KEY);
  } catch {
    // Ignore restricted-context storage removal failures cleanly.
  }
}

export function hasConfiguredApiKey(settings: AiSettings): boolean {
  return typeof settings.apiKey === 'string' && settings.apiKey.trim().length > 0;
}
