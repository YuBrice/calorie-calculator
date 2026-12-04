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

const MEAL_OPTIONS: { type: MealType; index: string; label: string }[] = [
  { type: 'breakfast', index: '01', label: '早餐' },
  { type: 'lunch', index: '02', label: '午餐' },
  { type: 'dinner', index: '03', label: '晚餐' },
  { type: 'snack', index: '04', label: '點心' },
];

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
      'border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-text)]',
  },
  medium: {
    label: '中信心',
    badgeClass:
      'border border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-primary)]',
  },
  low: {
    label: '低信心',
    badgeClass:
      'border border-[var(--accent-alert)] bg-[var(--bg-card)] text-[var(--accent-alert)]',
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

  const itemInputClass =
    'min-h-11 w-full rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-base font-semibold text-[var(--text-primary)] sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]';

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[8px] border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0 text-[var(--text-primary)] shadow-none sm:m-auto sm:max-h-[90dvh] sm:w-[calc(100%-1.5rem)] sm:max-w-2xl sm:rounded-[6px] [&:modal]:overscroll-contain backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-[#121211]/75 backdrop:backdrop-blur-xs"
    >
      {/* Sticky Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="min-w-0">
          <h1
            id={titleId}
            className="text-base font-bold tracking-tight text-[var(--text-primary)] sm:text-lg"
          >
            AI 拍照辨識餐點
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            拍攝餐點實物估算熱量，或掃描包裝營養標示快速建立紀錄
          </p>
        </div>

        <button
          type="button"
          onClick={handleRequestClose}
          aria-label="關閉拍照辨識視窗"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[5px] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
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
            className="rounded-[5px] border border-[var(--accent-alert)] bg-[var(--bg-muted)] p-4"
          >
            <div className="flex items-start gap-3">
              <KeyRound
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-alert)]"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-2.5">
                <div>
                  <h2 className="text-sm font-bold text-[var(--accent-alert)]">
                    尚未設定 Gemini API Key（BYOK 自帶金鑰模式）
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    本功能採 Plan B 自帶金鑰設計：照片會直接由您的瀏覽器傳送至您的 Gemini
                    API，金鑰僅儲存在本機瀏覽器（不會寫入雲端或備份檔）。請先填入 Gemini API
                    Key 即可開始拍照辨識。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGoToAiSettings}
                  className="inline-flex min-h-11 items-center gap-2 rounded-[5px] bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-primary-text)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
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
          <legend className="font-mono text-[11px] font-semibold tracking-widest text-[var(--text-secondary)] uppercase">
            ANALYSIS MODE // 辨識模式
          </legend>
          <div className="grid grid-cols-2 gap-1 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-1">
            <button
              type="button"
              aria-pressed={mode === 'meal'}
              onClick={() => handleModeChange('meal')}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[5px] px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)] ${
                mode === 'meal'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>餐點實拍估算</span>
            </button>

            <button
              type="button"
              aria-pressed={mode === 'label'}
              onClick={() => handleModeChange('label')}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[5px] px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)] ${
                mode === 'label'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>營養標示辨識</span>
            </button>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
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
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[5px] border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-text)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
            >
              <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>立即拍照</span>
            </button>

            <button
              type="button"
              disabled={isCompressing || isAnalyzing}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-inset)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
            >
              <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>從相簿選擇</span>
            </button>
          </div>

          {isCompressing && (
            <div className="flex items-center gap-2 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3.5 py-2.5 font-mono text-xs font-medium text-[var(--text-secondary)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--text-primary)]" />
              <span>正在壓縮與調整照片尺寸...</span>
            </div>
          )}

          {compressError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[5px] border border-[var(--accent-alert)] bg-[var(--bg-card)] px-3.5 py-2.5 text-xs font-medium text-[var(--accent-alert)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{compressError}</span>
            </div>
          )}
        </div>

        {/* Photo Preview & Optional Note */}
        {processedPhoto && (
          <div className="space-y-3 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3.5">
            <div className="flex items-center gap-3">
              <img
                src={processedPhoto.previewUrl}
                alt="待辨識的食物照片預覽"
                className="h-20 w-20 shrink-0 rounded-[5px] border border-[var(--border-subtle)] object-cover"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  照片已就緒
                </p>
                <p className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                  {processedPhoto.width} × {processedPhoto.height} px ·{' '}
                  {Math.max(1, Math.round(processedPhoto.byteSize / 1024))} KB
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  已自動壓縮以加快 AI 上傳辨識速度
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor={noteInputId}
                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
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
                className="min-h-11 w-full rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
              />
            </div>

            {analysisResult === null && (
              <button
                type="button"
                disabled={isAnalyzing || !isApiKeyReady}
                onClick={handleAnalyzePhoto}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[5px] bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-primary-text)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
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
            className="space-y-2.5 rounded-[5px] border border-[var(--accent-alert)] bg-[var(--bg-card)] p-3.5 text-xs text-[var(--accent-alert)]"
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
                className="inline-flex min-h-11 items-center gap-1.5 rounded-[5px] border border-[var(--accent-alert)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-alert)] hover:bg-[var(--bg-inset)] disabled:opacity-45"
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-xs font-bold text-[var(--text-primary)]">
                  辨識完成（共 {editableItems.length} 項）
                </p>
                {analysisResult.summary && (
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {analysisResult.summary}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleAnalyzePhoto}
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-45"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>重新辨識</span>
              </button>
            </div>

            {/* Target Meal Type Selector */}
            <fieldset className="space-y-2">
              <legend className="font-mono text-[11px] font-semibold tracking-widest text-[var(--text-secondary)] uppercase">
                TARGET MEAL // 加入至餐別
              </legend>
              <div className="grid grid-cols-4 gap-2">
                {MEAL_OPTIONS.map(({ type, index, label }) => {
                  const checked = mealType === type;
                  return (
                    <label
                      key={type}
                      className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[5px] border px-2 py-2 text-sm font-semibold transition-colors ${
                        checked
                          ? 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]'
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
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center font-mono text-[10px] tabular-nums ${
                          checked
                            ? 'rounded-full border border-[var(--accent-alert)] font-bold text-[var(--accent-alert)]'
                            : 'font-medium text-[var(--text-secondary)]'
                        }`}
                      >
                        {index}
                      </span>
                      <span>{label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Label Mode Quick Package Toggle */}
            {perPackageServings !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3">
                <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                  包裝總份數：約 {perPackageServings} 份
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePackagePortionToggle(1)}
                    className={`min-h-11 rounded-[5px] border px-3 py-1 font-mono text-xs font-semibold ${
                      isSingleServingSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)]'
                    }`}
                  >
                    吃 1 份
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePackagePortionToggle(perPackageServings)}
                    className={`min-h-11 rounded-[5px] border px-3 py-1 font-mono text-xs font-semibold ${
                      isWholePackageSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)]'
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
                    className={`space-y-3 rounded-[5px] border p-3.5 transition-opacity ${
                      item.included
                        ? 'border-[var(--border-subtle)] bg-[var(--bg-muted)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-muted)] opacity-55'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <label className="mt-1 flex min-h-11 min-w-8 cursor-pointer items-start justify-center pt-1">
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
                          className="h-5 w-5 rounded-[5px] border-[var(--border-subtle)] accent-[var(--accent-indigo)]"
                        />
                      </label>

                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-[5px] px-2 py-0.5 font-mono text-[11px] font-semibold ${confidenceMeta.badgeClass}`}
                          >
                            {confidenceMeta.label}
                          </span>
                          {item.note && (
                            <span className="text-[11px] text-[var(--text-secondary)]">
                              {item.note}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor={`item-name-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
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
                              className={itemInputClass}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`item-serving-label-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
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
                              className={itemInputClass}
                            />
                          </div>
                        </div>

                        {/* Servings Chips & Decimal Input */}
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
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
                                  className={`min-h-11 rounded-[5px] border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                                    active
                                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)]'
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
                              className="min-h-11 w-20 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-right font-mono text-base font-semibold tabular-nums text-[var(--text-primary)] sm:text-sm"
                            />
                          </div>
                        </div>

                        {/* Calories & 3 Macros ONLY */}
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div>
                            <label
                              htmlFor={`item-cal-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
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
                              className={`${itemInputClass} font-mono tabular-nums`}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`item-protein-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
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
                              className={`${itemInputClass} font-mono tabular-nums`}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`item-carbs-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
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
                              className={`${itemInputClass} font-mono tabular-nums`}
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`item-fat-${item.id}`}
                              className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]"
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
                              className={`${itemInputClass} font-mono tabular-nums`}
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
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3.5 py-2.5 text-sm font-medium text-[var(--text-primary)]"
            >
              <input
                id={saveCustomCheckboxId}
                type="checkbox"
                checked={saveAsCustomFood}
                onChange={(e) => setSaveAsCustomFood(e.target.checked)}
                className="h-4 w-4 rounded-[5px] border-[var(--border-subtle)] accent-[var(--accent-indigo)]"
              />
              <span>同時存為自訂食物（方便日後在食物庫快速重複加入）</span>
            </label>

            {/* Live Impact Preview Bar */}
            <div className="space-y-2 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[var(--text-primary)]">
                  本次加入合計（已選 {selectedItems.length} 項）
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  +{pendingTotals.calories.toLocaleString()} kcal
                  <span className="ml-2 text-xs font-semibold text-[var(--text-secondary)]">
                    P +{pendingTotals.protein}g / C +{pendingTotals.carbs}g / F +
                    {pendingTotals.fat}g
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-2 font-mono text-xs tabular-nums sm:grid-cols-4">
                <div>
                  <span className="block text-[11px] text-[var(--text-secondary)]">
                    加入後熱量
                  </span>
                  <span
                    className={`font-bold ${
                      remainingAfterAdd.calories < 0
                        ? 'text-[var(--accent-alert)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {formatRemainingText(remainingAfterAdd.calories, 'kcal')}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-[var(--text-secondary)]">
                    加入後蛋白質
                  </span>
                  <span
                    className={`font-bold ${
                      remainingAfterAdd.protein < 0
                        ? 'text-[var(--accent-alert)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {formatRemainingText(remainingAfterAdd.protein, 'g')}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-[var(--text-secondary)]">
                    加入後碳水
                  </span>
                  <span
                    className={`font-bold ${
                      remainingAfterAdd.carbs < 0
                        ? 'text-[var(--accent-alert)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {formatRemainingText(remainingAfterAdd.carbs, 'g')}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] text-[var(--text-secondary)]">
                    加入後脂肪
                  </span>
                  <span
                    className={`font-bold ${
                      remainingAfterAdd.fat < 0
                        ? 'text-[var(--accent-alert)]'
                        : 'text-[var(--text-primary)]'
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
      <div className="sticky bottom-0 z-10 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]/95 px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-xs sm:px-5">
        {editableItems.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={handleRequestClose}
              className="inline-flex min-h-11 items-center justify-center rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-inset)]"
            >
              取消
            </button>

            <button
              type="button"
              disabled={selectedItems.length === 0}
              onClick={handleSubmitEntries}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[5px] bg-[var(--accent-primary)] px-4 py-2 font-mono text-sm font-semibold text-[var(--accent-primary-text)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)] sm:flex-none"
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
              className="inline-flex min-h-11 items-center justify-center rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-inset)]"
            >
              關閉
            </button>

            {processedPhoto ? (
              <button
                type="button"
                disabled={isAnalyzing || !isApiKeyReady}
                onClick={handleAnalyzePhoto}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[5px] bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-primary-text)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none"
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
              <span className="text-xs text-[var(--text-secondary)]">
                請先拍照或從相簿選擇照片
              </span>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
