import type {
  AnalysisConfidence,
  AnalyzedFoodItem,
  GeminiVisionModelId,
  PhotoAnalysisMode,
  PhotoAnalysisResult,
} from '../types';

export const GEMINI_INTERACTIONS_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1/interactions';

const ANALYZE_TIMEOUT_MS = 45_000;
const TEST_CONNECTION_TIMEOUT_MS = 15_000;

export type GeminiVisionErrorCode =
  | 'MISSING_KEY'
  | 'AUTH_ERROR'
  | 'RATE_LIMIT'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'INVALID_RESPONSE'
  | 'NO_FOOD_DETECTED'
  | 'API_ERROR';

export class GeminiVisionError extends Error {
  readonly code: GeminiVisionErrorCode;
  readonly status?: number;

  constructor(
    code: GeminiVisionErrorCode,
    message: string,
    options?: { status?: number; cause?: unknown },
  ) {
    super(
      message,
      options?.cause !== undefined ? { cause: options.cause } : undefined,
    );
    this.name = 'GeminiVisionError';
    this.code = code;
    this.status = options?.status;
  }
}

const PHOTO_ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: '簡短繁體中文總結（餐點內容或包裝標示重點）',
    },
    perPackageServings: {
      type: 'number',
      description:
        '僅在營養標示模式（label）且包裝明確標示「本包裝含幾份」時提供大於 0 的份數',
    },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          servingLabel: { type: 'string' },
          servings: { type: 'number' },
          calories: { type: 'number' },
          protein: { type: 'number' },
          carbs: { type: 'number' },
          fat: { type: 'number' },
          confidence: {
            type: 'string',
            enum: ['high', 'medium', 'low'],
          },
          note: { type: 'string' },
        },
        required: [
          'name',
          'servingLabel',
          'servings',
          'calories',
          'protein',
          'carbs',
          'fat',
          'confidence',
        ],
      },
    },
  },
  required: ['summary', 'items'],
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampNonNegative(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}

function roundInteger(value: number): number {
  const rounded = Math.round(value);
  return Object.is(rounded, -0) ? 0 : rounded;
}

function roundOneDecimal(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function roundTwoDecimals(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function normalizeConfidence(value: unknown): AnalysisConfidence {
  if (value === 'high' || value === 'medium' || value === 'low') {
    return value;
  }
  return 'medium';
}

function createItemId(index: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ai-${crypto.randomUUID()}`;
  }
  return `ai-item-${Date.now()}-${index + 1}`;
}

function buildSystemInstruction(mode: PhotoAnalysisMode): string {
  if (mode === 'label') {
    return [
      '你是一位專業且嚴謹的台灣營養標示（Nutrition Facts）辨識助手。',
      '請從使用者提供的食品包裝營養標示照片中，精準讀取「熱量（大卡/kcal）」與三大營養素「蛋白質（g）、碳水化合物（g）、脂肪（g）」。',
      '規則：',
      '1. 只輸出與熱量、蛋白質、碳水化合物、脂肪相關的數據（不要額外計算或強加鈉、糖、膳食纖維欄位）。',
      '2. 使用繁體中文撰寫 summary、name 與 servingLabel。',
      '3. 若包裝上有「每一份量」與「本包裝含 X 份」，請以「1 份」為基準輸出 item（servings = 1，calories/protein/carbs/fat 填寫每份數值，servingLabel 例如 "1 份 (35g)"），並將 perPackageServings 設為 X（大於 0 的數字）。',
      '4. 若標示僅有「每 100 公克 / 100 毫升」且無每份數值，請以該基準作為 1 份並於 note 備註。',
      '5. 若標示單位為千焦（kJ），請換算為大卡（kcal = kJ / 4.184）。',
      '6. 若照片無法辨識出任何食物或營養標示，請回傳空的 items 陣列（items: []）。',
      '7. 僅輸出符合指定 schema 的 JSON，不要附加多餘解釋文字。',
    ].join('\n');
  }

  return [
    '你是一位熟悉台灣與亞洲飲食份量的專業營養估算助手。',
    '請根據使用者提供的餐點實拍照片與補充說明，拆解辨識畫面中的主要食物、配菜、主食、湯品或飲料。',
    '規則：',
    '1. 只估算熱量（kcal）與三大營養素：蛋白質（g）、碳水化合物（g）、脂肪（g）。',
    '2. 所有文字（summary、name、servingLabel、note）一律使用繁體中文。',
    '3. 請務實估算份量與烹調用油/醬料影響；每一項的 calories、protein、carbs、fat 請直接代表該項列出份量（servings，預設 1）的總營養數值。',
    '4. 依畫面清晰度與份量可判讀程度誠實設定 confidence（high / medium / low）；若有遮擋或估計不確定性，請在 note 簡短說明。',
    '5. 若照片中沒有任何可辨識的食物或飲品，請回傳空的 items 陣列（items: []）。',
    '6. 僅輸出符合指定 schema 的 JSON，不要附加多餘解釋文字。',
  ].join('\n');
}

function buildUserPrompt(mode: PhotoAnalysisMode, userNote?: string): string {
  const basePrompt =
    mode === 'label'
      ? '請辨識這張照片中的食品名稱與營養標示（熱量、蛋白質、碳水化合物、脂肪），並以 JSON 格式回傳。'
      : '請分析這張餐點照片中的食物項目與份量，估算各品項的熱量、蛋白質、碳水化合物與脂肪，並以 JSON 格式回傳。';

  const trimmedNote = userNote?.trim();
  if (!trimmedNote) {
    return basePrompt;
  }

  return `${basePrompt}\n使用者補充說明：${trimmedNote}`;
}

function resolveFetch(fetchImpl?: typeof fetch): typeof fetch {
  if (fetchImpl) {
    return fetchImpl;
  }
  if (typeof globalThis.fetch === 'function') {
    return globalThis.fetch.bind(globalThis);
  }
  throw new GeminiVisionError(
    'NETWORK_ERROR',
    '目前執行環境不支援網路請求（fetch），請改用新版瀏覽器。',
  );
}

function stripJsonCodeFence(rawText: string): string {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function extractTrailingModelOutputText(responseBody: unknown): string {
  if (!isRecord(responseBody) || !Array.isArray(responseBody.steps)) {
    throw new GeminiVisionError(
      'INVALID_RESPONSE',
      'Gemini 回應格式異常（缺少 steps 內容），請稍後再試。',
    );
  }

  const { steps } = responseBody;
  const trailingModelSteps: Record<string, unknown>[] = [];

  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (isRecord(step) && step.type === 'model_output') {
      trailingModelSteps.unshift(step);
    } else {
      break;
    }
  }

  if (trailingModelSteps.length === 0) {
    throw new GeminiVisionError(
      'INVALID_RESPONSE',
      'Gemini 未回傳模型輸出結果，請再試一次。',
    );
  }

  const textChunks: string[] = [];
  for (const step of trailingModelSteps) {
    if (!Array.isArray(step.content)) {
      continue;
    }

    for (const block of step.content) {
      if (
        isRecord(block) &&
        block.type === 'text' &&
        typeof block.text === 'string'
      ) {
        textChunks.push(block.text);
      }
    }
  }

  const combinedText = textChunks.join('').trim();
  if (!combinedText) {
    throw new GeminiVisionError(
      'INVALID_RESPONSE',
      'Gemini 回傳內容為空，無法完成辨識，請重試。',
    );
  }

  return combinedText;
}

function parseAnalysisJson(
  rawText: string,
  mode: PhotoAnalysisMode,
): PhotoAnalysisResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonCodeFence(rawText));
  } catch (error) {
    throw new GeminiVisionError(
      'INVALID_RESPONSE',
      'AI 回傳的營養資料格式無效，無法解析 JSON，請重試。',
      { cause: error },
    );
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.items)) {
    throw new GeminiVisionError(
      'INVALID_RESPONSE',
      'AI 回傳資料缺少食物清單欄位，請重試。',
    );
  }

  const normalizedItems: AnalyzedFoodItem[] = [];
  for (let i = 0; i < parsed.items.length; i += 1) {
    const rawItem = parsed.items[i];
    if (!isRecord(rawItem)) {
      continue;
    }

    const name = typeof rawItem.name === 'string' ? rawItem.name.trim() : '';
    if (!name) {
      continue;
    }

    const servingLabelRaw =
      typeof rawItem.servingLabel === 'string' ? rawItem.servingLabel.trim() : '';
    const servingLabel = servingLabelRaw || '1 份';

    const rawServings =
      typeof rawItem.servings === 'number' &&
      Number.isFinite(rawItem.servings) &&
      rawItem.servings > 0
        ? roundTwoDecimals(rawItem.servings)
        : 1;
    const servings = rawServings > 0 ? rawServings : 1;

    const calories = roundInteger(clampNonNegative(rawItem.calories));
    const protein = roundOneDecimal(clampNonNegative(rawItem.protein));
    const carbs = roundOneDecimal(clampNonNegative(rawItem.carbs));
    const fat = roundOneDecimal(clampNonNegative(rawItem.fat));
    const confidence = normalizeConfidence(rawItem.confidence);
    const note =
      typeof rawItem.note === 'string' && rawItem.note.trim().length > 0
        ? rawItem.note.trim()
        : undefined;

    normalizedItems.push({
      id: createItemId(i),
      name,
      servingLabel,
      servings,
      calories,
      protein,
      carbs,
      fat,
      confidence,
      ...(note ? { note } : {}),
    });
  }

  if (normalizedItems.length === 0) {
    throw new GeminiVisionError(
      'NO_FOOD_DETECTED',
      mode === 'label'
        ? '照片中未辨識到清楚的營養標示，請靠近對焦並確保光線充足後重拍。'
        : '照片中未偵測到明確的食物或飲品，請換個角度重拍或加上文字補充說明。',
    );
  }

  const totalCalories = roundInteger(
    normalizedItems.reduce((sum, item) => sum + item.calories, 0),
  );
  const totalProtein = roundOneDecimal(
    normalizedItems.reduce((sum, item) => sum + item.protein, 0),
  );
  const totalCarbs = roundOneDecimal(
    normalizedItems.reduce((sum, item) => sum + item.carbs, 0),
  );
  const totalFat = roundOneDecimal(
    normalizedItems.reduce((sum, item) => sum + item.fat, 0),
  );

  const summaryRaw =
    typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
  const summary =
    summaryRaw || normalizedItems.map((item) => item.name).join('、');

  const rawPerPackage = parsed.perPackageServings;
  const perPackageServings =
    mode === 'label' &&
    typeof rawPerPackage === 'number' &&
    Number.isFinite(rawPerPackage) &&
    rawPerPackage > 0
      ? roundTwoDecimals(rawPerPackage)
      : undefined;

  return {
    mode,
    summary,
    items: normalizedItems,
    totalCalories,
    totalProtein,
    totalCarbs,
    totalFat,
    ...(perPackageServings !== undefined ? { perPackageServings } : {}),
  };
}

async function extractErrorDetail(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (isRecord(body) && isRecord(body.error) && typeof body.error.message === 'string') {
      return body.error.message.trim();
    }
    if (isRecord(body) && typeof body.message === 'string') {
      return body.message.trim();
    }
  } catch {
    // Ignore non-JSON error body.
  }
  return '';
}

function buildHttpError(status: number, detail: string): GeminiVisionError {
  if (status === 401 || status === 403) {
    return new GeminiVisionError(
      'AUTH_ERROR',
      'Gemini API Key 無效或無權限（401/403），請檢查金鑰是否正確，或確認 Google Cloud / AI Studio 的 HTTP Referrer 網域白名單設定。',
      { status },
    );
  }

  if (status === 429) {
    return new GeminiVisionError(
      'RATE_LIMIT',
      'Gemini API 請求過於頻繁或已達額度上限（429），請檢查配額用量或稍候再試。',
      { status },
    );
  }

  if (status === 408 || status === 504) {
    return new GeminiVisionError(
      'TIMEOUT',
      `Gemini 服務回應逾時（${status}），請稍後再試。`,
      { status },
    );
  }

  const suffix = detail ? `：${detail}` : '';
  return new GeminiVisionError(
    'API_ERROR',
    `Gemini API 請求失敗（HTTP ${status}）${suffix}`,
    { status },
  );
}

async function postInteraction(params: {
  apiKey: string;
  body: Record<string, unknown>;
  timeoutMs: number;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}): Promise<unknown> {
  const trimmedKey = params.apiKey.trim();
  if (!trimmedKey) {
    throw new GeminiVisionError(
      'MISSING_KEY',
      '尚未設定 Gemini API Key，請先前往「個人與目標設定」填入您的金鑰。',
    );
  }

  if (params.signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const fetchFn = resolveFetch(params.fetchImpl);
  const controller = new AbortController();
  let timedOut = false;

  const onCallerAbort = () => {
    controller.abort(params.signal?.reason);
  };

  if (params.signal) {
    params.signal.addEventListener('abort', onCallerAbort, { once: true });
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException('Request timed out', 'TimeoutError'));
  }, params.timeoutMs);

  let response: Response;
  try {
    response = await fetchFn(GEMINI_INTERACTIONS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmedKey,
      },
      body: JSON.stringify(params.body),
      signal: controller.signal,
    });
  } catch (error) {
    if (timedOut) {
      throw new GeminiVisionError(
        'TIMEOUT',
        '連線 Gemini API 逾時，請確認網路狀態後重試。',
        { cause: error },
      );
    }

    if (params.signal?.aborted) {
      throw error;
    }

    throw new GeminiVisionError(
      'NETWORK_ERROR',
      '無法連線至 Gemini API，請檢查網路連線或瀏覽器權限設定。',
      { cause: error },
    );
  } finally {
    clearTimeout(timeoutId);
    if (params.signal) {
      params.signal.removeEventListener('abort', onCallerAbort);
    }
  }

  if (!response.ok) {
    const detail = await extractErrorDetail(response);
    throw buildHttpError(response.status, detail);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    throw new GeminiVisionError(
      'INVALID_RESPONSE',
      '無法解析 Gemini API 回應內容，請稍後再試。',
      { cause: error },
    );
  }

  if (isRecord(data) && isRecord(data.error)) {
    const message =
      typeof data.error.message === 'string' && data.error.message.trim()
        ? data.error.message.trim()
        : 'Gemini 回傳錯誤狀態';
    throw new GeminiVisionError('API_ERROR', `Gemini API 錯誤：${message}`);
  }

  return data;
}

export async function analyzeFoodPhoto(params: {
  apiKey: string;
  model: GeminiVisionModelId;
  mode: PhotoAnalysisMode;
  imageBase64: string;
  mimeType: string;
  userNote?: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}): Promise<PhotoAnalysisResult> {
  const imageData = params.imageBase64.trim();
  if (!imageData) {
    throw new GeminiVisionError(
      'INVALID_RESPONSE',
      '圖片資料為空，請重新選擇或拍攝照片。',
    );
  }

  const responseBody = await postInteraction({
    apiKey: params.apiKey,
    timeoutMs: ANALYZE_TIMEOUT_MS,
    signal: params.signal,
    fetchImpl: params.fetchImpl,
    body: {
      model: params.model,
      store: false,
      system_instruction: buildSystemInstruction(params.mode),
      input: [
        {
          type: 'text',
          text: buildUserPrompt(params.mode, params.userNote),
        },
        {
          type: 'image',
          data: imageData,
          mime_type: params.mimeType || 'image/jpeg',
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PHOTO_ANALYSIS_JSON_SCHEMA,
      },
    },
  });

  const outputText = extractTrailingModelOutputText(responseBody);
  return parseAnalysisJson(outputText, params.mode);
}

export async function testGeminiApiConnection(params: {
  apiKey: string;
  model: GeminiVisionModelId;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: true; model: GeminiVisionModelId }> {
  await postInteraction({
    apiKey: params.apiKey,
    timeoutMs: TEST_CONNECTION_TIMEOUT_MS,
    signal: params.signal,
    fetchImpl: params.fetchImpl,
    body: {
      model: params.model,
      store: false,
      input: 'Reply OK',
    },
  });

  return { ok: true, model: params.model };
}
