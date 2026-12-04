import {
  BookPlus,
  Camera,
  Copy,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { scaleFoodNutrition } from '../../domain';
import type {
  NewCustomFoodInput,
  NewMealEntryInput,
} from '../../hooks/useCalorieTracker';
import type {
  AiSettings,
  DailyProgress,
  FoodCategory,
  FoodItem,
  MealEntry,
  MealType,
} from '../../types';
import { CoarseEstimatorModal } from './CoarseEstimatorModal';
import { CustomFoodForm } from './CustomFoodForm';
import { PhotoFoodModal } from './PhotoFoodModal';

interface MealLoggerProps {
  selectedDate: string;
  entries: MealEntry[];
  allFoods: FoodItem[];
  customFoods: FoodItem[];
  yesterdayEntryCount: number;
  dailyProgress: DailyProgress;
  aiSettings: AiSettings;
  onOpenAiSettings: () => void;
  onAddMealEntry: (entry: NewMealEntryInput) => void;
  onUpdateMealEntryServings: (entryId: string, nextServings: number) => void;
  onDeleteMealEntry: (entryId: string) => void;
  onCopyYesterdayMeals: () => number;
  onAddCustomFood: (food: NewCustomFoodInput) => FoodItem;
  onDeleteCustomFood: (foodId: string) => void;
}

const MEAL_TYPE_OPTIONS: {
  id: MealType;
  index: string;
  label: string;
}[] = [
  { id: 'breakfast', index: '01', label: '早餐' },
  { id: 'lunch', index: '02', label: '午餐' },
  { id: 'dinner', index: '03', label: '晚餐' },
  { id: 'snack', index: '04', label: '點心' },
];

const CATEGORY_FILTER_OPTIONS: {
  id: 'all' | FoodCategory;
  label: string;
}[] = [
  { id: 'all', label: '全部' },
  { id: 'staple', label: '主食' },
  { id: 'protein', label: '蛋白質' },
  { id: 'meal', label: '外食便當' },
  { id: 'drink', label: '飲品' },
  { id: 'veggie', label: '蔬果' },
  { id: 'custom', label: '自訂' },
];

const SERVING_PRESETS = [0.5, 1, 1.5, 2] as const;

export function MealLogger({
  selectedDate,
  entries,
  allFoods,
  customFoods,
  yesterdayEntryCount,
  dailyProgress,
  aiSettings,
  onOpenAiSettings,
  onAddMealEntry,
  onUpdateMealEntryServings,
  onDeleteMealEntry,
  onCopyYesterdayMeals,
  onAddCustomFood,
  onDeleteCustomFood,
}: MealLoggerProps) {
  const searchInputId = useId();
  const servingInputId = useId();
  const [selectedMealType, setSelectedMealType] = useState<MealType>('lunch');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | FoodCategory>('all');
  const [selectedFoodId, setSelectedFoodId] = useState<string>(allFoods[0]?.id ?? '');
  const [servings, setServings] = useState<number>(1);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [isCoarseModalOpen, setIsCoarseModalOpen] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const mealLabel =
    MEAL_TYPE_OPTIONS.find((item) => item.id === selectedMealType)?.label ?? '餐點';

  const filteredFoods = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allFoods.filter((food) => {
      const matchesCategory =
        selectedCategory === 'all' ||
        (selectedCategory === 'custom'
          ? Boolean(food.isCustom) || food.category === 'custom'
          : food.category === selectedCategory);

      if (!matchesCategory) return false;
      if (!query) return true;

      return (
        food.name.toLowerCase().includes(query) ||
        food.servingLabel.toLowerCase().includes(query) ||
        (food.tags?.some((tag) => tag.toLowerCase().includes(query)) ?? false)
      );
    });
  }, [allFoods, searchQuery, selectedCategory]);

  const activeFood = useMemo(
    () =>
      filteredFoods.find((food) => food.id === selectedFoodId) ??
      filteredFoods[0] ??
      null,
    [filteredFoods, selectedFoodId],
  );

  const previewNutrition = useMemo(() => {
    if (!activeFood) return null;
    return scaleFoodNutrition(activeFood, servings);
  }, [activeFood, servings]);

  const groupedEntries = useMemo(() => {
    const groups: Record<MealType, MealEntry[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const entry of entries) {
      groups[entry.mealType].push(entry);
    }
    return groups;
  }, [entries]);

  const handleAddFood = (food: FoodItem, multiplier = servings) => {
    const scaled = scaleFoodNutrition(food, multiplier);
    onAddMealEntry({
      date: selectedDate,
      mealType: selectedMealType,
      foodId: food.id,
      name: food.name,
      servingLabel: food.servingLabel,
      servings: multiplier,
      ...scaled,
    });
    setFeedbackMessage(
      `已將「${food.name}」(${multiplier} 份，${scaled.calories} kcal) 加入${mealLabel}。`,
    );
  };

  const handleCopyYesterday = () => {
    const count = onCopyYesterdayMeals();
    if (count > 0) {
      setFeedbackMessage(`已複製昨日 ${count} 筆餐點至 ${selectedDate}。`);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Food Catalog & Quick Actions */}
      <section
        aria-labelledby="food-logger-heading"
        className="romer-panel space-y-4 p-4 sm:p-6 lg:col-span-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2
              id="food-logger-heading"
              className="text-lg font-bold tracking-tight text-[var(--text-primary)]"
            >
              記錄飲食餐點
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              挑選餐別與食物份數，或用「拍照辨識」、「營養粗估」快速記下外食
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPhotoModalOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[5px] bg-[var(--accent-primary)] px-3.5 py-2 text-sm font-semibold text-[var(--accent-primary-text)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>拍照辨識</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCoarseModalOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>營養粗估</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              aria-expanded={showCustomForm}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-[5px] border px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)] ${
                showCustomForm
                  ? 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)]'
              }`}
            >
              <BookPlus className="h-4 w-4" aria-hidden="true" />
              <span>{showCustomForm ? '收合自訂食物' : '自訂食物'}</span>
            </button>
          </div>
        </div>

        {/* Meal Type Selector: Margiela Garment Tags 01-04 */}
        <fieldset className="space-y-2">
          <legend className="font-mono text-[11px] font-semibold tracking-widest text-[var(--text-secondary)] uppercase">
            TARGET MEAL // 目標餐別
          </legend>
          <div className="grid grid-cols-4 gap-2">
            {MEAL_TYPE_OPTIONS.map(({ id, index, label }) => {
              const checked = selectedMealType === id;
              return (
                <label
                  key={id}
                  className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[5px] border px-2 py-2 text-sm font-semibold transition-colors ${
                    checked
                      ? 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="meal-type-selector"
                    value={id}
                    checked={checked}
                    onChange={() => setSelectedMealType(id)}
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

        {showCustomForm && (
          <CustomFoodForm
            customFoods={customFoods}
            onAddCustomFood={onAddCustomFood}
            onDeleteCustomFood={onDeleteCustomFood}
            onQuickAddToMeal={(food) => handleAddFood(food, 1)}
            onClose={() => setShowCustomForm(false)}
          />
        )}

        {/* Search & Category Filter */}
        <search className="space-y-3">
          <div className="relative">
            <label htmlFor={searchInputId} className="sr-only">
              搜尋食物關鍵字
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <input
              id={searchInputId}
              name="foodSearch"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="搜尋食物：例如 雞胸肉、排骨便當、拿鐵、地瓜..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="min-h-11 w-full rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] py-2 pr-3.5 pl-10 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
            />
          </div>

          <div
            role="group"
            aria-label="食物分類篩選"
            className="flex flex-wrap gap-1.5"
          >
            {CATEGORY_FILTER_OPTIONS.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-11 rounded-[5px] border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)] ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-inset)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </search>

        {/* Food Catalog Ledger */}
        {filteredFoods.length > 0 ? (
          <div className="max-h-72 divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-[5px] border border-[var(--border-subtle)]">
            {filteredFoods.map((food) => {
              const isSelected = activeFood?.id === food.id;
              return (
                <div
                  key={food.id}
                  className={`flex items-center justify-between gap-3 p-3 transition-colors ${
                    isSelected
                      ? 'border-l-2 border-l-[var(--accent-cyan)] bg-[var(--bg-inset)]'
                      : 'bg-[var(--bg-card)] hover:bg-[var(--bg-muted)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFoodId(food.id);
                      setServings(1);
                    }}
                    className="min-h-11 min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {food.name}
                      </span>
                      {food.isCustom && (
                        <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-secondary)]">
                          自訂
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                      {food.servingLabel} · {food.calories} kcal · P {food.protein}g / C{' '}
                      {food.carbs}g / F {food.fat}g
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddFood(food, 1)}
                    aria-label={`快速加入 1 份 ${food.name} 到${mealLabel}`}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>+1 份</span>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[5px] border border-dashed border-[var(--border-subtle)] p-6 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              找不到符合條件的食物
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              可使用上方「營養粗估」或「自訂食物」快速建立紀錄
            </p>
          </div>
        )}

        {/* Selected Food Serving Multiplier & Live Preview */}
        {activeFood && previewNutrition && (
          <div className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-mono text-[11px] font-semibold tracking-wider text-[var(--accent-alert)] uppercase">
                  SELECTED SPECIMEN // 已選取食物（調整份數預覽）
                </p>
                <h3 className="mt-0.5 text-base font-bold text-[var(--text-primary)]">
                  {activeFood.name}
                  <span className="ml-2 font-mono text-xs font-normal text-[var(--text-secondary)]">
                    ({activeFood.servingLabel})
                  </span>
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {SERVING_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setServings(preset)}
                    className={`min-h-11 rounded-[5px] border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)] ${
                      servings === preset
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)]'
                    }`}
                  >
                    {preset}x
                  </button>
                ))}
                <label htmlFor={servingInputId} className="sr-only">
                  自訂份數倍數
                </label>
                <input
                  id={servingInputId}
                  name="servingsMultiplier"
                  type="number"
                  min={0.1}
                  max={20}
                  step={0.1}
                  value={servings}
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    if (Number.isFinite(next) && next >= 0) {
                      setServings(next);
                    }
                  }}
                  className="min-h-11 w-20 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-right font-mono text-base font-semibold tabular-nums text-[var(--text-primary)] sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
              <div className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                {previewNutrition.calories} kcal
                <span className="ml-2 text-xs font-normal text-[var(--text-secondary)]">
                  蛋白 {previewNutrition.protein}g · 碳水 {previewNutrition.carbs}g · 脂肪{' '}
                  {previewNutrition.fat}g
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleAddFood(activeFood, servings > 0 ? servings : 1)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-[5px] bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-primary-text)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>加入{mealLabel}</span>
              </button>
            </div>
          </div>
        )}

        {feedbackMessage && (
          <p
            role="status"
            aria-live="polite"
            className="rounded-[5px] border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3.5 py-2.5 font-mono text-xs font-medium text-[var(--text-primary)]"
          >
            {feedbackMessage}
          </p>
        )}
      </section>

      {/* Right Column: Today's Meal Entries Grouped by Meal Type */}
      <section
        aria-labelledby="daily-entries-heading"
        className="romer-panel space-y-4 p-4 sm:p-6 lg:col-span-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h2
              id="daily-entries-heading"
              className="text-lg font-bold tracking-tight text-[var(--text-primary)]"
            >
              當日餐點清單
            </h2>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
              {selectedDate} · 共 {entries.length} 筆紀錄
            </p>
          </div>

          <button
            type="button"
            disabled={yesterdayEntryCount === 0}
            onClick={handleCopyYesterday}
            title={
              yesterdayEntryCount === 0
                ? '前一天尚無飲食紀錄可複製'
                : `複製前一天 ${yesterdayEntryCount} 筆餐點`
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-inset)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              複製昨日餐點
              {yesterdayEntryCount > 0 ? ` (${yesterdayEntryCount})` : ''}
            </span>
          </button>
        </div>

        <div className="space-y-4">
          {MEAL_TYPE_OPTIONS.map(({ id, index, label }) => {
            const mealEntries = groupedEntries[id];
            const mealCalories = mealEntries.reduce(
              (sum, item) => sum + item.calories,
              0,
            );

            return (
              <div
                key={id}
                className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-3.5"
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--border-subtle)] font-mono text-[10px] font-semibold tabular-nums text-[var(--text-secondary)]"
                    >
                      {index}
                    </span>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {label}
                    </h3>
                    <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                      ({mealEntries.length})
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums text-[var(--text-primary)]">
                    {mealCalories.toLocaleString()} kcal
                  </span>
                </div>

                {mealEntries.length === 0 ? (
                  <p className="py-1.5 text-xs text-[var(--text-secondary)]">
                    尚未記錄{label}
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border-subtle)] rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)]">
                    {mealEntries.map((entry) => (
                      <li key={entry.id} className="p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-[var(--text-primary)]">
                                {entry.name}
                              </span>
                              {entry.isEstimated && (
                                <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-secondary)]">
                                  粗估
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                              {entry.servingLabel} × {entry.servings} 份
                            </p>
                            {entry.note && (
                              <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                                備註：{entry.note}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0 text-right font-mono tabular-nums">
                            <span className="text-sm font-bold text-[var(--text-primary)]">
                              {entry.calories} kcal
                            </span>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              P{entry.protein} / C{entry.carbs} / F{entry.fat}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`減少 ${entry.name} 份數`}
                              onClick={() =>
                                onUpdateMealEntryServings(
                                  entry.id,
                                  Math.max(0.5, entry.servings - 0.5),
                                )
                              }
                              className="inline-flex h-11 w-11 items-center justify-center rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="min-w-12 text-center font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                              {entry.servings} 份
                            </span>
                            <button
                              type="button"
                              aria-label={`增加 ${entry.name} 份數`}
                              onClick={() =>
                                onUpdateMealEntryServings(entry.id, entry.servings + 0.5)
                              }
                              className="inline-flex h-11 w-11 items-center justify-center rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onDeleteMealEntry(entry.id)}
                            aria-label={`刪除 ${entry.name}`}
                            className="inline-flex min-h-11 items-center gap-1 rounded-[5px] px-3 text-xs font-medium text-[var(--accent-alert)] hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-alert)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>刪除</span>
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {entries.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-[5px] border border-dashed border-[var(--border-subtle)] px-4 py-6 text-center">
            <Utensils
              className="h-6 w-6 text-[var(--text-secondary)]"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
              這天還沒有任何飲食紀錄
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              從左側選擇食物加入，或點選「營養粗估」快速紀錄
            </p>
          </div>
        )}
      </section>

      <PhotoFoodModal
        isOpen={isPhotoModalOpen}
        selectedDate={selectedDate}
        initialMealType={selectedMealType}
        dailyProgress={dailyProgress}
        aiSettings={aiSettings}
        onClose={() => setIsPhotoModalOpen(false)}
        onOpenAiSettings={onOpenAiSettings}
        onAddMealEntry={(entry) => {
          onAddMealEntry(entry);
          setFeedbackMessage(
            `已加入「${entry.name}」(${entry.calories} kcal) 至${MEAL_TYPE_OPTIONS.find((m) => m.id === entry.mealType)?.label ?? '餐點'}。`,
          );
        }}
        onAddCustomFood={onAddCustomFood}
      />

      <CoarseEstimatorModal
        isOpen={isCoarseModalOpen}
        selectedDate={selectedDate}
        initialMealType={selectedMealType}
        onClose={() => setIsCoarseModalOpen(false)}
        onAddMealEntry={(entry) => {
          onAddMealEntry(entry);
          setFeedbackMessage(
            `已粗估加入「${entry.name}」(${entry.calories} kcal) 至${MEAL_TYPE_OPTIONS.find((m) => m.id === entry.mealType)?.label ?? '餐點'}。`,
          );
        }}
      />
    </div>
  );
}
