import {
  AlertCircle,
  Camera,
  Check,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import type {
  NewCustomFoodInput,
  NewMealEntryInput,
} from '../../hooks/useCalorieTracker';
import {
  analyzeFoodPhoto,
  compressPhotoForAnalysis,
  GeminiVisionError,
} from '../../services';
import { hasConfiguredApiKey } from '../../storage';
import type {
  AiSettings,
  AnalyzedFoodItem,
  DailyProgress,
  FoodItem,
  MealType,
  PhotoAnalysisMode,
  PhotoAnalysisResult,
  ProcessedPhoto,
} from '../../types';

interface PhotoFoodModalProps {
  isOpen: boolean;
  selectedDate: string;
  initialMealType: MealType;
  dailyProgress: DailyProgress;
  aiSettings: AiSettings;
  onClose: () => void;
  onOpenAiSettings: () => void;
  onAddMealEntry: (entry: NewMealEntryInput) => void;
  onAddCustomFood: (food: NewCustomFoodInput) => FoodItem;
}

interface EditableAnalyzedItem {
  id: string;
  included: boolean;
  name: string;
  servingLabel: string;
  servings: number;
  servingsInput: string;
  caloriesInput: string;
  proteinInput: string;
  carbsInput: string;
  fatInput: string;
  baseCaloriesPerServing: number;
  baseProteinPerServing: number;
  baseCarbsPerServing: number;
  baseFatPerServing: number;
  confidence: AnalyzedFoodItem['confidence'];
  note?: string;
}

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '點心',
};

const SERVING_PRESETS = [0.5, 1, 1.5, 2] as const;

const CONFIDENCE_META: Record<
  AnalyzedFoodItem['confidence'],
  { label: string; badgeClass: string }
> = {
  high: {
    label: '高信心',
    badgeClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  medium: {
    label: '中信心',
    badgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  },
  low: {
    label: '低信心',
    badgeClass:
      'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
  },
};

function roundOneDecimal(value: number): number {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function parseNonNegativeNumber(raw: string): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return parsed;
}

function toEditableItem(item: AnalyzedFoodItem): EditableAnalyzedItem {
  const safeServings =
    item.servings > 0 && Number.isFinite(item.servings)
      ? roundOneDecimal(item.servings)
      : 1;
  const safeCalories = Math.max(0, Math.round(item.calories));
  const safeProtein = Math.max(0, roundOneDecimal(item.protein));
  const safeCarbs = Math.max(0, roundOneDecimal(item.carbs));
  const safeFat = Math.max(0, roundOneDecimal(item.fat));

  return {
    id: item.id,
    included: true,
    name: item.name,
    servingLabel: item.servingLabel.trim() || '1 份',
    servings: safeServings,
    servingsInput: String(safeServings),
    caloriesInput: String(safeCalories),
    proteinInput: String(safeProtein),
    carbsInput: String(safeCarbs),
    fatInput: String(safeFat),
    baseCaloriesPerServing: safeCalories / safeServings,
    baseProteinPerServing: safeProtein / safeServings,
    baseCarbsPerServing: safeCarbs / safeServings,
    baseFatPerServing: safeFat / safeServings,
    confidence: item.confidence,
    note: item.note,
  };
}

function applyServingsToItem(
  item: EditableAnalyzedItem,
  nextServings: number,
  rawInput?: string,
): EditableAnalyzedItem {
  const safeServings =
    nextServings > 0 && Number.isFinite(nextServings) ? nextServings : 0;
  const scaledCalories = Math.max(
    0,
    Math.round(item.baseCaloriesPerServing * safeServings),
  );
  const scaledProtein = Math.max(
    0,
    roundOneDecimal(item.baseProteinPerServing * safeServings),
  );
  const scaledCarbs = Math.max(
    0,
    roundOneDecimal(item.baseCarbsPerServing * safeServings),
  );
  const scaledFat = Math.max(
    0,
    roundOneDecimal(item.baseFatPerServing * safeServings),
  );

  return {
    ...item,
    servings: safeServings,
    servingsInput: rawInput ?? String(roundOneDecimal(safeServings)),
    caloriesInput: String(scaledCalories),
    proteinInput: String(scaledProtein),
    carbsInput: String(scaledCarbs),
    fatInput: String(scaledFat),
  };
}

function formatRemainingText(remaining: number, unit: string): string {
  const rounded = unit === 'kcal' ? Math.round(remaining) : roundOneDecimal(remaining);
  if (rounded < 0) {
    return `超出 ${Math.abs(rounded).toLocaleString()} ${unit}`;
  }
  return `剩餘 ${rounded.toLocaleString()} ${unit}`;
}

export function PhotoFoodModal({
  isOpen,
  selectedDate,
  initialMealType,
  dailyProgress,
  aiSettings,
  onClose,
  onOpenAiSettings,
  onAddMealEntry,
  onAddCustomFood,
}: PhotoFoodModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const titleId = useId();
  const noteInputId = useId();
  const saveCustomCheckboxId = useId();

  const [mode, setMode] = useState<PhotoAnalysisMode>('meal');
  const [mealType, setMealType] = useState<MealType>(initialMealType);
  const [userNote, setUserNote] = useState('');

  const [processedPhoto, setProcessedPhoto] = useState<ProcessedPhoto | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressError, setCompressError] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<PhotoAnalysisResult | null>(null);
  const [editableItems, setEditableItems] = useState<EditableAnalyzedItem[]>([]);
  const [saveAsCustomFood, setSaveAsCustomFood] = useState(false);

  const isApiKeyReady = hasConfiguredApiKey(aiSettings);

  const revokeActivePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  const abortInFlightAnalysis = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const resetTransientState = useCallback(() => {
    abortInFlightAnalysis();
    revokeActivePreviewUrl();
    setProcessedPhoto(null);
    setIsCompressing(false);
    setCompressError(null);
    setIsAnalyzing(false);
    setAnalysisError(null);
    setAnalysisResult(null);
    setEditableItems([]);
    setUserNote('');
  }, [abortInFlightAnalysis, revokeActivePreviewUrl]);

  useEffect(() => {
    if (isOpen) {
      setMealType(initialMealType);
    } else {
      resetTransientState();
    }
  }, [isOpen, initialMealType, resetTransientState]);

  useEffect(() => {
    return () => {
      abortInFlightAnalysis();
      revokeActivePreviewUrl();
    };
  }, [abortInFlightAnalysis, revokeActivePreviewUrl]);

  // Sync native <dialog> showModal() / close() with React `isOpen`.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Handle native close event (Esc, light-dismiss, or dialog.close()).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (isOpen) {
        onClose();
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('close', handleClose);
    };
  }, [isOpen, onClose]);

  // Light-dismiss fallback for browsers without <dialog closedby="any"> support (e.g. Safari).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }

    let pressedOutside = false;
    const isOutside = (event: PointerEvent): boolean => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const handleRequestClose = () => {
    abortInFlightAnalysis();
    revokeActivePreviewUrl();
    if (dialogRef.current?.open) {
      dialogRef.current.close();
    } else {
      onClose();
    }
  };

  const handleGoToAiSettings = () => {
    handleRequestClose();
    onOpenAiSettings();
  };

  const handleModeChange = (nextMode: PhotoAnalysisMode) => {
    if (nextMode === mode) return;
    abortInFlightAnalysis();
    setMode(nextMode);
    setSaveAsCustomFood(nextMode === 'label');
    setAnalysisError(null);
    setAnalysisResult(null);
    setEditableItems([]);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    abortInFlightAnalysis();
    setCompressError(null);
    setAnalysisError(null);
    setAnalysisResult(null);
    setEditableItems([]);
    setIsCompressing(true);

    try {
      const processed = await compressPhotoForAnalysis(file);
      revokeActivePreviewUrl();
      previewUrlRef.current = processed.previewUrl;
      setProcessedPhoto(processed);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : '無法處理這張圖片，請改選其他照片再試一次。';
      setCompressError(message);
    } finally {
      setIsCompressing(false);
    }
  };

  const handleAnalyzePhoto = async () => {
    if (!processedPhoto) return;
    if (!isApiKeyReady) {
      setAnalysisError('尚未設定 Gemini API Key，請先前往設定頁面輸入金鑰。');
      return;
    }

    abortInFlightAnalysis();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const result = await analyzeFoodPhoto({
        apiKey: aiSettings.apiKey,
        model: aiSettings.model,
        mode,
        imageBase64: processedPhoto.base64,
        mimeType: processedPhoto.mimeType,
        userNote: userNote.trim() || undefined,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      setAnalysisResult(result);
      setEditableItems(result.items.map(toEditableItem));
      setSaveAsCustomFood(result.mode === 'label');
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof DOMException && error.name === 'AbortError') return;

      const message =
        error instanceof GeminiVisionError || error instanceof Error
          ? error.message
          : 'AI 辨識失敗，請稍後重試。';
      setAnalysisError(message);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
        setIsAnalyzing(false);
      }
    }
  };

  const updateItem = (
    itemId: string,
    updater: (item: EditableAnalyzedItem) => EditableAnalyzedItem,
  ) => {
    setEditableItems((prev) =>
      prev.map((item) => (item.id === itemId ? updater(item) : item)),
    );
  };

  const handlePackagePortionToggle = (targetServings: number) => {
    setEditableItems((prev) =>
      prev.map((item) => applyServingsToItem(item, targetServings)),
    );
  };

  const selectedItems = useMemo(
    () => editableItems.filter((item) => item.included),
    [editableItems],
  );

  const pendingTotals = useMemo(() => {
    let calories = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;

    for (const item of selectedItems) {
      calories += Math.round(parseNonNegativeNumber(item.caloriesInput));
      protein += parseNonNegativeNumber(item.proteinInput);
      carbs += parseNonNegativeNumber(item.carbsInput);
      fat += parseNonNegativeNumber(item.fatInput);
    }

    return {
      calories: Math.round(calories),
      protein: roundOneDecimal(protein),
      carbs: roundOneDecimal(carbs),
      fat: roundOneDecimal(fat),
    };
  }, [selectedItems]);

  const remainingAfterAdd = useMemo(() => {
    const nextCalories = dailyProgress.totals.calories + pendingTotals.calories;
    const nextProtein = roundOneDecimal(
      dailyProgress.totals.protein + pendingTotals.protein,
    );
    const nextCarbs = roundOneDecimal(
      dailyProgress.totals.carbs + pendingTotals.carbs,
    );
    const nextFat = roundOneDecimal(dailyProgress.totals.fat + pendingTotals.fat);

    return {
      calories: Math.round(dailyProgress.targets.dailyCalories - nextCalories),
      protein: roundOneDecimal(dailyProgress.targets.macros.protein - nextProtein),
      carbs: roundOneDecimal(dailyProgress.targets.macros.carbs - nextCarbs),
      fat: roundOneDecimal(dailyProgress.targets.macros.fat - nextFat),
    };
  }, [dailyProgress, pendingTotals]);

  const perPackageServings =
    analysisResult?.mode === 'label' &&
    analysisResult.perPackageServings !== undefined &&
    analysisResult.perPackageServings > 1
      ? roundOneDecimal(analysisResult.perPackageServings)
      : null;

  const isWholePackageSelected =
    perPackageServings !== null &&
    editableItems.length > 0 &&
    editableItems.every(
      (item) => Math.abs(item.servings - perPackageServings) < 0.05,
    );

  const isSingleServingSelected =
    perPackageServings !== null &&
    editableItems.length > 0 &&
    editableItems.every((item) => Math.abs(item.servings - 1) < 0.05);

  const handleSubmitEntries = () => {
    if (selectedItems.length === 0) return;

    const summaryNote = analysisResult?.summary.trim() || '';
    const trimmedUserNote = userNote.trim();

    for (const item of selectedItems) {
      const name = item.name.trim() || 'AI 辨識餐點';
      const servingLabel = item.servingLabel.trim() || '1 份';
      const servings =
        item.servings > 0 && Number.isFinite(item.servings)
          ? roundOneDecimal(item.servings)
          : 1;
      const calories = Math.max(
        0,
        Math.round(parseNonNegativeNumber(item.caloriesInput)),
      );
      const protein = Math.max(
        0,
        roundOneDecimal(parseNonNegativeNumber(item.proteinInput)),
      );
      const carbs = Math.max(
        0,
        roundOneDecimal(parseNonNegativeNumber(item.carbsInput)),
      );
      const fat = Math.max(
        0,
        roundOneDecimal(parseNonNegativeNumber(item.fatInput)),
      );

      let savedFoodId: string | undefined;
      if (saveAsCustomFood) {
        const perServingCalories = Math.max(
          0,
          Math.round(calories / (servings > 0 ? servings : 1)),
        );
        const perServingProtein = Math.max(
          0,
          roundOneDecimal(protein / (servings > 0 ? servings : 1)),
        );
        const perServingCarbs = Math.max(
          0,
          roundOneDecimal(carbs / (servings > 0 ? servings : 1)),
        );
        const perServingFat = Math.max(
          0,
          roundOneDecimal(fat / (servings > 0 ? servings : 1)),
        );

        const created = onAddCustomFood({
          name,
          category: 'custom',
          servingLabel,
          calories: perServingCalories,
          protein: perServingProtein,
          carbs: perServingCarbs,
          fat: perServingFat,
          tags: [mode === 'label' ? '營養標示' : 'AI拍照'],
        });
        savedFoodId = created.id;
      }

      const combinedNote =
        [item.note?.trim(), trimmedUserNote].filter(Boolean).join('｜') ||
        summaryNote ||
        undefined;

      onAddMealEntry({
        date: selectedDate,
        mealType,
        foodId: savedFoodId,
        name,
        servingLabel,
        servings,
        calories,
        protein,
        carbs,
        fat,
        isEstimated: mode === 'meal',
        note: combinedNote,
      });
    }

    handleRequestClose();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl sm:m-auto sm:max-h-[90dvh] sm:w-[calc(100%-1.5rem)] sm:max-w-2xl sm:rounded-2xl [&:modal]:overscroll-contain backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      {/* Sticky Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-5 sm:py-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0">
          <h1
            id={titleId}
            className="text-base font-bold text-slate-900 sm:text-lg dark:text-slate-50"
          >
            AI 拍照辨識餐點
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            拍攝餐點實物估算熱量，或掃描包裝營養標示快速建立紀錄
          </p>
        </div>

        <button
          type="button"
          onClick={handleRequestClose}
          aria-label="關閉拍照辨識視窗"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Main Scrollable Content */}
      <div className="space-y-4 p-4 sm:space-y-5 sm:p-5">
        {/* BYOK Unconfigured Notice */}
        {!isApiKeyReady && (
          <div
            role="region"
            aria-label="Gemini API Key 設定提示"
            className="rounded-2xl border border-amber-300/80 bg-amber-50 p-4 dark:border-amber-800/70 dark:bg-amber-950/40"
          >
            <div className="flex items-start gap-3">
              <KeyRound
                className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-2.5">
                <div>
                  <h2 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                    尚未設定 Gemini API Key（BYOK 自帶金鑰模式）
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900/90 dark:text-amber-200/80">
                    本功能採 Plan B 自帶金鑰設計：照片會直接由您的瀏覽器傳送至您的 Gemini
                    API，金鑰僅儲存在本機瀏覽器（不會寫入雲端或備份檔）。請先填入 Gemini API
                    Key 即可開始拍照辨識。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGoToAiSettings}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-amber-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>前往設定 Gemini API Key</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Segmented Mode Toggle */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            辨識模式
          </legend>
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              aria-pressed={mode === 'meal'}
              onClick={() => handleModeChange('meal')}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                mode === 'meal'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-900 dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>餐點實拍估算</span>
            </button>

            <button
              type="button"
              aria-pressed={mode === 'label'}
              onClick={() => handleModeChange('label')}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                mode === 'label'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-900 dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>營養標示辨識</span>
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === 'meal'
              ? '拍攝便當、餐盤或飲料，AI 依份量估算熱量與三大營養素（紀錄會標記「粗估」）。'
              : '拍攝包裝背面營養標示，AI 精準讀取每份熱量／蛋白／碳水／脂肪，並支援整包份數切換。'}
          </p>
        </fieldset>

        {/* Hidden File Inputs + Mobile-Friendly Photo Capture/Select Buttons */}
        <div className="space-y-2.5">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
            aria-label="立即拍照上傳食物照片"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
            aria-label="從相簿選擇食物照片"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isCompressing || isAnalyzing}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-500/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            >
              <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>立即拍照</span>
            </button>

            <button
              type="button"
              disabled={isCompressing || isAnalyzing}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>從相簿選擇</span>
            </button>
          </div>

          {isCompressing && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-600 dark:text-emerald-400" />
              <span>正在壓縮與調整照片尺寸...</span>
            </div>
          )}

          {compressError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{compressError}</span>
            </div>
          )}
        </div>

        {/* Photo Preview & Optional Note */}
        {processedPhoto && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-700 dark:bg-slate-800/50">
            <div className="flex items-center gap-3">
              <img
                src={processedPhoto.previewUrl}
                alt="待辨識的食物照片預覽"
                className="h-20 w-20 shrink-0 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  照片已就緒
                </p>
                <p className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
                  {processedPhoto.width} × {processedPhoto.height} px ·{' '}
                  {Math.max(1, Math.round(processedPhoto.byteSize / 1024))} KB
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  已自動壓縮以加快 AI 上傳辨識速度
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor={noteInputId}
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                補充說明（選填，可提升 AI 估算準確度）
              </label>
              <input
                id={noteInputId}
                name="photoNote"
                type="text"
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                placeholder="補充說明：如飯只吃一半、無糖去冰、去皮"
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            {analysisResult === null && (
              <button
                type="button"
                disabled={isAnalyzing || !isApiKeyReady}
                onClick={handleAnalyzePhoto}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>AI 辨識分析中...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>開始 AI 辨識</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* Analysis Error Alert + Retry */}
        {analysisError && (
          <div
            role="alert"
            className="space-y-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="leading-relaxed font-medium">{analysisError}</p>
            </div>
            {processedPhoto && isApiKeyReady && (
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleAnalyzePhoto}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>重試辨識</span>
              </button>
            )}
          </div>
        )}

        {/* Editable Review List after Analysis */}
        {analysisResult && editableItems.length > 0 && (
          <div className="space-y-4">
            {/* Summary + Re-analyze */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/40">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  辨識完成（共 {editableItems.length} 項）
                </p>
                {analysisResult.summary && (
                  <p className="mt-0.5 text-xs text-emerald-800/90 dark:text-emerald-300/90">
                    {analysisResult.summary}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleAnalyzePhoto}
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>重新辨識</span>
              </button>
            </div>

            {/* Target Meal Type Selector */}
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                加入至餐別
              </legend>
              <div className="grid grid-cols-4 gap-2">
                {(Object.keys(MEAL_LABELS) as MealType[]).map((type) => {
                  const checked = mealType === type;
                  return (
                    <label
                      key={type}
                      className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-2 py-2 text-sm font-semibold transition-colors ${
                        checked
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name="photo-meal-type"
                        value={type}
                        checked={checked}
                        onChange={() => setMealType(type)}
                        className="sr-only"
                      />
                      <span>{MEAL_LABELS[type]}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Label Mode Quick Package Toggle */}
            {perPackageServings !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  包裝總份數：約 {perPackageServings} 份
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePackagePortionToggle(1)}
                    className={`min-h-9 rounded-lg border px-3 py-1 text-xs font-semibold ${
                      isSingleServingSelected
                        ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    吃 1 份
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePackagePortionToggle(perPackageServings)}
                    className={`min-h-9 rounded-lg border px-3 py-1 text-xs font-semibold ${
                      isWholePackageSelected
                        ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    吃整包（{perPackageServings} 份）
                  </button>
                </div>
              </div>
            )}

            {/* Editable Items */}
            <ul className="space-y-3">
              {editableItems.map((item) => {
                const confidenceMeta = CONFIDENCE_META[item.confidence];
                return (
                  <li
                    key={item.id}
                    className={`space-y-3 rounded-2xl border p-3.5 transition-opacity ${
                      item.included
                        ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/50'
                        : 'border-slate-200/70 bg-slate-50/60 opacity-60 dark:border-slate-800 dark:bg-slate-900/60'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <label className="mt-1 flex cursor-pointer items-center">
                        <input
                          type="checkbox"
                          checked={item.included}
                          onChange={(e) =>
                            updateItem(item.id, (prev) => ({
                              ...prev,
                              included: e.target.checked,
                            }))
                          }
                          aria-label={`勾選加入 ${item.name || '食物'}`}
                          className="h-5 w-5 rounded border-slate-300 accent-emerald-600 dark:border-slate-600 dark:accent-emerald-400"
                        />
                      </label>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${confidenceMeta.badgeClass}`}
                          >
                            {confidenceMeta.label}
                          </span>
                          {item.note && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {item.note}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor={`item-name-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                            >
                              食物名稱
                            </label>
                            <input
                              id={`item-name-${item.id}`}
                              type="text"
                              value={item.name}
                              onChange={(e) =>
                                updateItem(item.id, (prev) => ({
                                  ...prev,
                                  name: e.target.value,
                                }))
                              }
                              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-base font-medium sm:text-sm dark:border-slate-700 dark:bg-slate-900"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`item-serving-label-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                            >
                              份量單位
                            </label>
                            <input
                              id={`item-serving-label-${item.id}`}
                              type="text"
                              value={item.servingLabel}
                              onChange={(e) =>
                                updateItem(item.id, (prev) => ({
                                  ...prev,
                                  servingLabel: e.target.value,
                                }))
                              }
                              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-900"
                            />
                          </div>
                        </div>

                        {/* Servings Chips & Decimal Input */}
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                            食用份數
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {SERVING_PRESETS.map((preset) => {
                              const active = Math.abs(item.servings - preset) < 0.01;
                              return (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() =>
                                    updateItem(item.id, (prev) =>
                                      applyServingsToItem(prev, preset),
                                    )
                                  }
                                  className={`min-h-9 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                                    active
                                      ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                                  }`}
                                >
                                  {preset} 份
                                </button>
                              );
                            })}
                            <input
                              aria-label={`${item.name || '食物'} 自訂份數`}
                              type="text"
                              inputMode="decimal"
                              value={item.servingsInput}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const parsed = Number(raw);
                                updateItem(item.id, (prev) => {
                                  if (
                                    raw.trim() !== '' &&
                                    Number.isFinite(parsed) &&
                                    parsed > 0
                                  ) {
                                    return applyServingsToItem(prev, parsed, raw);
                                  }
                                  return {
                                    ...prev,
                                    servingsInput: raw,
                                  };
                                });
                              }}
                              onBlur={() =>
                                updateItem(item.id, (prev) => {
                                  const parsed = Number(prev.servingsInput);
                                  if (
                                    prev.servingsInput.trim() === '' ||
                                    !Number.isFinite(parsed) ||
                                    parsed <= 0
                                  ) {
                                    return {
                                      ...prev,
                                      servingsInput: String(prev.servings),
                                    };
                                  }
                                  return prev;
                                })
                              }
                              className="min-h-9 w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right text-base font-semibold tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-900"
                            />
                          </div>
                        </div>

                        {/* Calories & 3 Macros ONLY */}
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div>
                            <label
                              htmlFor={`item-cal-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                            >
                              熱量 (kcal)
                            </label>
                            <input
                              id={`item-cal-${item.id}`}
                              type="text"
                              inputMode="decimal"
                              value={item.caloriesInput}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const parsed = Number(raw);
                                updateItem(item.id, (prev) => ({
                                  ...prev,
                                  caloriesInput: raw,
                                  baseCaloriesPerServing:
                                    raw.trim() !== '' &&
                                    Number.isFinite(parsed) &&
                                    parsed >= 0 &&
                                    prev.servings > 0
                                      ? parsed / prev.servings
                                      : prev.baseCaloriesPerServing,
                                }));
                              }}
                              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-base font-semibold tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-900"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`item-protein-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                            >
                              蛋白質 (g)
                            </label>
                            <input
                              id={`item-protein-${item.id}`}
                              type="text"
                              inputMode="decimal"
                              value={item.proteinInput}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const parsed = Number(raw);
                                updateItem(item.id, (prev) => ({
                                  ...prev,
                                  proteinInput: raw,
                                  baseProteinPerServing:
                                    raw.trim() !== '' &&
                                    Number.isFinite(parsed) &&
                                    parsed >= 0 &&
                                    prev.servings > 0
                                      ? parsed / prev.servings
                                      : prev.baseProteinPerServing,
                                }));
                              }}
                              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-base font-semibold tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-900"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`item-carbs-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                            >
                              碳水 (g)
                            </label>
                            <input
                              id={`item-carbs-${item.id}`}
                              type="text"
                              inputMode="decimal"
                              value={item.carbsInput}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const parsed = Number(raw);
                                updateItem(item.id, (prev) => ({
                                  ...prev,
                                  carbsInput: raw,
                                  baseCarbsPerServing:
                                    raw.trim() !== '' &&
                                    Number.isFinite(parsed) &&
                                    parsed >= 0 &&
                                    prev.servings > 0
                                      ? parsed / prev.servings
                                      : prev.baseCarbsPerServing,
                                }));
                              }}
                              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-base font-semibold tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-900"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`item-fat-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                            >
                              脂肪 (g)
                            </label>
                            <input
                              id={`item-fat-${item.id}`}
                              type="text"
                              inputMode="decimal"
                              value={item.fatInput}
                              onChange={(e) => {
                                const raw = e.target.value;
                                const parsed = Number(raw);
                                updateItem(item.id, (prev) => ({
                                  ...prev,
                                  fatInput: raw,
                                  baseFatPerServing:
                                    raw.trim() !== '' &&
                                    Number.isFinite(parsed) &&
                                    parsed >= 0 &&
                                    prev.servings > 0
                                      ? parsed / prev.servings
                                      : prev.baseFatPerServing,
                                }));
                              }}
                              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-base font-semibold tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-900"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Save as Custom Food Option */}
            <label
              htmlFor={saveCustomCheckboxId}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200"
            >
              <input
                id={saveCustomCheckboxId}
                type="checkbox"
                checked={saveAsCustomFood}
                onChange={(e) => setSaveAsCustomFood(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-emerald-600 dark:border-slate-600 dark:accent-emerald-400"
              />
              <span>同時存為自訂食物（方便日後在食物庫快速重複加入）</span>
            </label>

            {/* Live Impact Preview Bar */}
            <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  本次加入合計（已選 {selectedItems.length} 項）
                </span>
                <span className="text-sm font-extrabold tabular-nums text-emerald-800 dark:text-emerald-300">
                  +{pendingTotals.calories.toLocaleString()} kcal
                  <span className="ml-2 text-xs font-semibold">
                    P +{pendingTotals.protein}g / C +{pendingTotals.carbs}g / F +
                    {pendingTotals.fat}g
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-emerald-200/80 pt-2 text-xs tabular-nums sm:grid-cols-4 dark:border-emerald-900/50">
                <div>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                    加入後熱量
                  </span>
                  <span
                    className={`font-bold ${
                      remainingAfterAdd.calories < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-800 dark:text-emerald-300'
                    }`}
                  >
                    {formatRemainingText(remainingAfterAdd.calories, 'kcal')}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                    加入後蛋白質
                  </span>
                  <span
                    className={`font-bold ${
                      remainingAfterAdd.protein < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {formatRemainingText(remainingAfterAdd.protein, 'g')}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                    加入後碳水
                  </span>
                  <span
                    className={`font-bold ${
                      remainingAfterAdd.carbs < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {formatRemainingText(remainingAfterAdd.carbs, 'g')}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-400">
                    加入後脂肪
                  </span>
                  <span
                    className={`font-bold ${
                      remainingAfterAdd.fat < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {formatRemainingText(remainingAfterAdd.fat, 'g')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sticky Footer */}
      <div className="sticky bottom-0 z-10 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-xs sm:px-5 dark:border-slate-800 dark:bg-slate-900/95">
        {editableItems.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={handleRequestClose}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              取消
            </button>

            <button
              type="button"
              disabled={selectedItems.length === 0}
              onClick={handleSubmitEntries}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 sm:flex-none dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>
                加入{MEAL_LABELS[mealType]}（{selectedItems.length} 項 ·{' '}
                {pendingTotals.calories.toLocaleString()} kcal）
              </span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={handleRequestClose}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              關閉
            </button>

            {processedPhoto ? (
              <button
                type="button"
                disabled={isAnalyzing || !isApiKeyReady}
                onClick={handleAnalyzePhoto}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>AI 辨識分析中...</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>開始 AI 辨識</span>
                  </>
                )}
              </button>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                請先拍照或從相簿選擇照片
              </span>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
