import { Hand, Calculator, Plus, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { COARSE_ESTIMATE_PRESETS, type CoarseEstimatePreset } from '../../data';
import {
  calculateMacrosFromCalories,
  estimateCaloriesFromMacros,
  scaleFoodNutrition,
} from '../../domain';
import type { MealType } from '../../types';
import type { NewMealEntryInput } from '../../hooks/useCalorieTracker';

interface CoarseEstimatorModalProps {
  isOpen: boolean;
  selectedDate: string;
  initialMealType: MealType;
  onClose: () => void;
  onAddMealEntry: (entry: NewMealEntryInput) => void;
}

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '點心',
};

const PORTION_SCALES = [
  { label: '小份 0.7x', value: 0.7 },
  { label: '標準 1x', value: 1 },
  { label: '大份 1.5x', value: 1.5 },
] as const;

const QUICK_RATIO_SPLITS = [
  { id: 'balanced', label: '均衡 25/50/25', ratios: { proteinPct: 25, carbsPct: 50, fatPct: 25 } },
  { id: 'high_protein', label: '高蛋白 35/40/25', ratios: { proteinPct: 35, carbsPct: 40, fatPct: 25 } },
  { id: 'eating_out', label: '一般外食 20/45/35', ratios: { proteinPct: 20, carbsPct: 45, fatPct: 35 } },
] as const;

type EstimatorTab = 'presets' | 'manual';
type ManualMode = 'macros' | 'calories';

export function CoarseEstimatorModal({
  isOpen,
  selectedDate,
  initialMealType,
  onClose,
  onAddMealEntry,
}: CoarseEstimatorModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const presetsTabId = useId();
  const manualTabId = useId();
  const presetTabButtonRef = useRef<HTMLButtonElement>(null);
  const manualTabButtonRef = useRef<HTMLButtonElement>(null);

  const [activeTab, setActiveTab] = useState<EstimatorTab>('presets');
  const [mealType, setMealType] = useState<MealType>(initialMealType);

  // Tab 1: Preset state
  const [presetSearch, setPresetSearch] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    COARSE_ESTIMATE_PRESETS[0]?.id ?? '',
  );
  const [portionScale, setPortionScale] = useState<number>(1);

  // Tab 2: Manual estimator state
  const [manualMode, setManualMode] = useState<ManualMode>('macros');
  const [manualProtein, setManualProtein] = useState<number>(25);
  const [manualCarbs, setManualCarbs] = useState<number>(50);
  const [manualFat, setManualFat] = useState<number>(15);
  const [manualCalories, setManualCalories] = useState<number>(500);
  const [manualSplitId, setManualSplitId] = useState<string>('balanced');
  const [customName, setCustomName] = useState('');
  const [customNote, setCustomNote] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMealType(initialMealType);
    }
  }, [isOpen, initialMealType]);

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

  // Handle native close event (Esc, light-dismiss, or form/close) and clear returnValue.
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

  // Mandatory light-dismiss fallback for browsers without <dialog closedby="any"> support (e.g. Safari).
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

  const filteredPresets = useMemo(() => {
    const query = presetSearch.trim().toLowerCase();
    if (!query) return COARSE_ESTIMATE_PRESETS;
    return COARSE_ESTIMATE_PRESETS.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.servingLabel.toLowerCase().includes(query) ||
        item.portionHint.toLowerCase().includes(query) ||
        item.tags.some((tag) => tag.toLowerCase().includes(query)),
    );
  }, [presetSearch]);

  const activePreset: CoarseEstimatePreset | undefined = useMemo(
    () =>
      filteredPresets.find((p) => p.id === selectedPresetId) ??
      filteredPresets[0] ??
      COARSE_ESTIMATE_PRESETS[0],
    [filteredPresets, selectedPresetId],
  );

  const scaledPresetNutrition = useMemo(() => {
    if (!activePreset) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0 };
    }
    return scaleFoodNutrition(activePreset, portionScale);
  }, [activePreset, portionScale]);

  const manualPreview = useMemo(() => {
    if (manualMode === 'macros') {
      const calories = estimateCaloriesFromMacros({
        protein: manualProtein,
        carbs: manualCarbs,
        fat: manualFat,
      });
      return {
        calories,
        protein: manualProtein,
        carbs: manualCarbs,
        fat: manualFat,
      };
    }

    const split =
      QUICK_RATIO_SPLITS.find((item) => item.id === manualSplitId) ??
      QUICK_RATIO_SPLITS[0];
    const macros = calculateMacrosFromCalories(manualCalories, split.ratios);
    return {
      calories: Math.max(0, Math.round(manualCalories)),
      protein: macros.protein,
      carbs: macros.carbs,
      fat: macros.fat,
    };
  }, [
    manualMode,
    manualProtein,
    manualCarbs,
    manualFat,
    manualCalories,
    manualSplitId,
  ]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const nextTab: EstimatorTab = activeTab === 'presets' ? 'manual' : 'presets';
      setActiveTab(nextTab);
      if (nextTab === 'presets') {
        presetTabButtonRef.current?.focus();
      } else {
        manualTabButtonRef.current?.focus();
      }
    }
  };

  const handleAddPreset = () => {
    if (!activePreset) return;
    onAddMealEntry({
      date: selectedDate,
      mealType,
      foodId: activePreset.id,
      name: activePreset.name,
      servingLabel: activePreset.servingLabel,
      servings: portionScale,
      calories: scaledPresetNutrition.calories,
      protein: scaledPresetNutrition.protein,
      carbs: scaledPresetNutrition.carbs,
      fat: scaledPresetNutrition.fat,
      isEstimated: true,
      note: activePreset.portionHint,
    });
    dialogRef.current?.close();
  };

  const handleAddManualEstimate = (event: React.FormEvent) => {
    event.preventDefault();
    const entryName = customName.trim() || '營養粗估餐點';
    onAddMealEntry({
      date: selectedDate,
      mealType,
      name: entryName,
      servingLabel: manualMode === 'macros' ? '巨量營養估算' : '熱量比例估算',
      servings: 1,
      calories: manualPreview.calories,
      protein: manualPreview.protein,
      carbs: manualPreview.carbs,
      fat: manualPreview.fat,
      isEstimated: true,
      note: customNote.trim() || undefined,
    });
    setCustomName('');
    setCustomNote('');
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl [&:modal]:overscroll-contain backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      {/* Modal Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h1 id={titleId} className="text-lg font-bold text-slate-900 dark:text-slate-50">
            快速營養粗估器
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            外食沒有營養標示？用手掌份量或直接估算巨量營養素，紀錄會標記「粗估」
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="關閉營養粗估視窗"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-5 p-5">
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
                  className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="coarse-meal-type"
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

        {/* Accessible Tabs (Selection follows focus on Arrow keys) */}
        <div
          role="tablist"
          aria-label="營養粗估方式"
          onKeyDown={handleTabKeyDown}
          className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-800"
        >
          <button
            ref={presetTabButtonRef}
            id={presetsTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === 'presets'}
            tabIndex={activeTab === 'presets' ? 0 : -1}
            onClick={() => setActiveTab('presets')}
            className={`relative flex flex-none items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-600 ${
              activeTab === 'presets'
                ? 'text-emerald-700 after:absolute after:inset-x-0 after:bottom-0 after:border-b-[3px] after:border-emerald-600 dark:text-emerald-400 dark:after:border-emerald-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Hand className="h-4 w-4" aria-hidden="true" />
            <span>手掌 / 常見外食模板</span>
          </button>

          <button
            ref={manualTabButtonRef}
            id={manualTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === 'manual'}
            tabIndex={activeTab === 'manual' ? 0 : -1}
            onClick={() => setActiveTab('manual')}
            className={`relative flex flex-none items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-600 ${
              activeTab === 'manual'
                ? 'text-emerald-700 after:absolute after:inset-x-0 after:bottom-0 after:border-b-[3px] after:border-emerald-600 dark:text-emerald-400 dark:after:border-emerald-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            <span>手動巨量營養粗估</span>
          </button>
        </div>

        {/* Panel 1: Hand-portion & Dining-out Presets */}
        <div
          role="tabpanel"
          aria-labelledby={presetsTabId}
          hidden={activeTab !== 'presets'}
          className={activeTab === 'presets' ? 'space-y-4' : 'hidden'}
        >
          <div>
            <label htmlFor="preset-search" className="sr-only">
              搜尋手掌或外食模板
            </label>
            <input
              id="preset-search"
              name="presetSearch"
              type="search"
              value={presetSearch}
              onChange={(event) => setPresetSearch(event.target.value)}
              placeholder="搜尋模板：例如 拳頭、掌心、便當、手搖飲..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {filteredPresets.map((preset) => {
              const selected = activePreset?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedPresetId(preset.id)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                    selected
                      ? 'border-emerald-600 bg-emerald-50/80 dark:border-emerald-400 dark:bg-emerald-950/50'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {preset.name}
                    </span>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {preset.calories} kcal
                    </span>
                  </div>
                  <span className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {preset.servingLabel}
                  </span>
                  <span className="mt-1.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    P {preset.protein}g · C {preset.carbs}g · F {preset.fat}g
                  </span>
                </button>
              );
            })}
            {filteredPresets.length === 0 && (
              <p className="col-span-full py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                找不到符合「{presetSearch}」的模板，可改用右側「手動巨量營養粗估」。
              </p>
            )}
          </div>

          {activePreset && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {activePreset.name}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {activePreset.portionHint}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {PORTION_SCALES.map((scale) => {
                    const active = portionScale === scale.value;
                    return (
                      <button
                        key={scale.value}
                        type="button"
                        onClick={() => setPortionScale(scale.value)}
                        className={`min-h-9 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                          active
                            ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {scale.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3 dark:border-slate-700">
                <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                  預估：{scaledPresetNutrition.calories} kcal
                  <span className="ml-2 text-xs font-normal text-slate-600 dark:text-slate-400">
                    （蛋白 {scaledPresetNutrition.protein}g / 碳水 {scaledPresetNutrition.carbs}g / 脂肪{' '}
                    {scaledPresetNutrition.fat}g）
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAddPreset}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>加入{MEAL_LABELS[mealType]}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Panel 2: Manual Macro / Calorie Coarse Estimator */}
        <div
          role="tabpanel"
          aria-labelledby={manualTabId}
          hidden={activeTab !== 'manual'}
          className={activeTab === 'manual' ? 'space-y-4' : 'hidden'}
        >
          <form onSubmit={handleAddManualEstimate} className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                估算方式
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label
                  className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
                    manualMode === 'macros'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="manual-estimator-mode"
                    value="macros"
                    checked={manualMode === 'macros'}
                    onChange={() => setManualMode('macros')}
                    className="accent-emerald-600 dark:accent-emerald-400"
                  />
                  <span>依蛋白 / 碳水 / 脂肪克數估算熱量</span>
                </label>

                <label
                  className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium ${
                    manualMode === 'calories'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="manual-estimator-mode"
                    value="calories"
                    checked={manualMode === 'calories'}
                    onChange={() => setManualMode('calories')}
                    className="accent-emerald-600 dark:accent-emerald-400"
                  />
                  <span>直接輸入總熱量 + 比例拆分</span>
                </label>
              </div>
            </fieldset>

            {manualMode === 'macros' ? (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="manual-protein"
                      className="text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      蛋白質 (g) × 4 kcal
                    </label>
                    <input
                      id="manual-protein"
                      name="manualProtein"
                      type="number"
                      min={0}
                      max={300}
                      step={1}
                      value={manualProtein}
                      onChange={(e) => setManualProtein(Math.max(0, Number(e.target.value) || 0))}
                      className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right text-base font-semibold tabular-nums sm:text-sm dark:border-slate-600 dark:bg-slate-900"
                    />
                  </div>
                  <input
                    aria-label="蛋白質滑桿"
                    type="range"
                    min={0}
                    max={150}
                    step={1}
                    value={Math.min(150, manualProtein)}
                    onChange={(e) => setManualProtein(Number(e.target.value))}
                    className="w-full accent-blue-600 dark:accent-blue-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="manual-carbs"
                      className="text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      碳水化合物 (g) × 4 kcal
                    </label>
                    <input
                      id="manual-carbs"
                      name="manualCarbs"
                      type="number"
                      min={0}
                      max={400}
                      step={1}
                      value={manualCarbs}
                      onChange={(e) => setManualCarbs(Math.max(0, Number(e.target.value) || 0))}
                      className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right text-base font-semibold tabular-nums sm:text-sm dark:border-slate-600 dark:bg-slate-900"
                    />
                  </div>
                  <input
                    aria-label="碳水化合物滑桿"
                    type="range"
                    min={0}
                    max={250}
                    step={1}
                    value={Math.min(250, manualCarbs)}
                    onChange={(e) => setManualCarbs(Number(e.target.value))}
                    className="w-full accent-amber-500 dark:accent-amber-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="manual-fat"
                      className="text-sm font-medium text-slate-800 dark:text-slate-200"
                    >
                      脂肪 (g) × 9 kcal
                    </label>
                    <input
                      id="manual-fat"
                      name="manualFat"
                      type="number"
                      min={0}
                      max={200}
                      step={1}
                      value={manualFat}
                      onChange={(e) => setManualFat(Math.max(0, Number(e.target.value) || 0))}
                      className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-right text-base font-semibold tabular-nums sm:text-sm dark:border-slate-600 dark:bg-slate-900"
                    />
                  </div>
                  <input
                    aria-label="脂肪滑桿"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.min(100, manualFat)}
                    onChange={(e) => setManualFat(Number(e.target.value))}
                    className="w-full accent-purple-600 dark:accent-purple-400"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                <div>
                  <label
                    htmlFor="manual-calories-input"
                    className="mb-1 block text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    預估總熱量 (kcal)
                  </label>
                  <input
                    id="manual-calories-input"
                    name="manualCalories"
                    type="number"
                    min={0}
                    max={5000}
                    step={10}
                    value={manualCalories}
                    onChange={(e) => setManualCalories(Math.max(0, Number(e.target.value) || 0))}
                    className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-semibold tabular-nums sm:text-sm dark:border-slate-600 dark:bg-slate-900"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    營養比例假設
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_RATIO_SPLITS.map((split) => (
                      <button
                        key={split.id}
                        type="button"
                        onClick={() => setManualSplitId(split.id)}
                        className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                          manualSplitId === split.id
                            ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        {split.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="coarse-name"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  餐點名稱（選填）
                </label>
                <input
                  id="coarse-name"
                  name="coarseName"
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="例如：公司聚餐合菜、夜市鹹酥雞"
                  className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <label
                  htmlFor="coarse-note"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  備註（選填）
                </label>
                <input
                  id="coarse-note"
                  name="coarseNote"
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="例如：少吃一半飯、有喝湯"
                  className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/40">
              <div className="text-sm font-semibold tabular-nums text-emerald-950 dark:text-emerald-200">
                估算結果：{manualPreview.calories} kcal
                <span className="ml-2 text-xs font-normal">
                  （蛋白 {manualPreview.protein}g / 碳水 {manualPreview.carbs}g / 脂肪{' '}
                  {manualPreview.fat}g）
                </span>
              </div>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>加入{MEAL_LABELS[mealType]}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </dialog>
  );
}
