import {
  BookPlus,
  Camera,
  Coffee,
  Copy,
  Cookie,
  Minus,
  MoonStar,
  Plus,
  Search,
  Sparkles,
  Sun,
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
  label: string;
  Icon: typeof Coffee;
}[] = [
  { id: 'breakfast', label: '早餐', Icon: Coffee },
  { id: 'lunch', label: '午餐', Icon: Sun },
  { id: 'dinner', label: '晚餐', Icon: MoonStar },
  { id: 'snack', label: '點心', Icon: Cookie },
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
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="food-logger-heading"
              className="text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              記錄飲食餐點
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              挑選餐別與食物份數，或用「拍照辨識」、「營養粗估」快速記下外食
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPhotoModalOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>拍照辨識</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCoarseModalOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-sm font-semibold text-slate-950 shadow-xs hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 dark:bg-amber-400 dark:hover:bg-amber-300"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>營養粗估</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              aria-expanded={showCustomForm}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <BookPlus className="h-4 w-4" aria-hidden="true" />
              <span>{showCustomForm ? '收合自訂食物' : '自訂食物'}</span>
            </button>
          </div>
        </div>

        {/* Meal Type Selector */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            目標餐別
          </legend>
          <div className="grid grid-cols-4 gap-2">
            {MEAL_TYPE_OPTIONS.map(({ id, label, Icon }) => {
              const checked = selectedMealType === id;
              return (
                <label
                  key={id}
                  className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-sm font-semibold transition-colors ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-800'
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
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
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
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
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
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3.5 pl-10 text-base text-slate-900 placeholder:text-slate-400 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                  className={`min-h-9 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </search>

        {/* Food Catalog List */}
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {filteredFoods.map((food) => {
            const isSelected = activeFood?.id === food.id;
            return (
              <div
                key={food.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50/70 dark:border-emerald-400 dark:bg-emerald-950/40'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFoodId(food.id);
                    setServings(1);
                  }}
                  className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {food.name}
                    </span>
                    {food.isCustom && (
                      <span className="rounded-md bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800 dark:bg-purple-950 dark:text-purple-300">
                        自訂
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 tabular-nums dark:text-slate-400">
                    {food.servingLabel} · {food.calories} kcal · P {food.protein}g / C{' '}
                    {food.carbs}g / F {food.fat}g
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleAddFood(food, 1)}
                  aria-label={`快速加入 1 份 ${food.name} 到${mealLabel}`}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 dark:hover:bg-emerald-900/70"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>+1 份</span>
                </button>
              </div>
            );
          })}

          {filteredFoods.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                找不到符合條件的食物
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                可使用上方「營養粗估」或「自訂食物」快速建立紀錄
              </p>
            </div>
          )}
        </div>

        {/* Selected Food Serving Multiplier & Live Preview */}
        {activeFood && previewNutrition && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  已選取食物（調整份數預覽）
                </p>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {activeFood.name}
                  <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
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
                    className={`min-h-9 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                      servings === preset
                        ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-500 dark:text-slate-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200'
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
                  className="min-h-9 w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-right text-base font-semibold tabular-nums sm:text-xs dark:border-slate-600 dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3 dark:border-slate-700">
              <div className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {previewNutrition.calories} kcal
                <span className="ml-2 text-xs font-normal text-slate-600 dark:text-slate-400">
                  蛋白 {previewNutrition.protein}g · 碳水 {previewNutrition.carbs}g · 脂肪{' '}
                  {previewNutrition.fat}g
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleAddFood(activeFood, servings > 0 ? servings : 1)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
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
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            {feedbackMessage}
          </p>
        )}
      </section>

      {/* Right Column: Today's Meal Entries Grouped by Meal Type */}
      <section
        aria-labelledby="daily-entries-heading"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="daily-entries-heading"
              className="text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              當日餐點清單
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {selectedDate} 共 {entries.length} 筆紀錄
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
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              複製昨日餐點
              {yesterdayEntryCount > 0 ? ` (${yesterdayEntryCount})` : ''}
            </span>
          </button>
        </div>

        <div className="space-y-4">
          {MEAL_TYPE_OPTIONS.map(({ id, label, Icon }) => {
            const mealEntries = groupedEntries[id];
            const mealCalories = mealEntries.reduce(
              (sum, item) => sum + item.calories,
              0,
            );

            return (
              <div
                key={id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon
                      className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {label}
                    </h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      ({mealEntries.length})
                    </span>
                  </div>
                  <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-slate-300">
                    {mealCalories.toLocaleString()} kcal
                  </span>
                </div>

                {mealEntries.length === 0 ? (
                  <p className="py-2 text-xs text-slate-500 dark:text-slate-400">
                    尚未記錄{label}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {mealEntries.map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {entry.name}
                              </span>
                              {entry.isEstimated && (
                                <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                  粗估
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                              {entry.servingLabel} × {entry.servings} 份
                            </p>
                            {entry.note && (
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                備註：{entry.note}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0 text-right">
                            <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                              {entry.calories} kcal
                            </span>
                            <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                              P{entry.protein} / C{entry.carbs} / F{entry.fat}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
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
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="min-w-12 text-center text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                              {entry.servings} 份
                            </span>
                            <button
                              type="button"
                              aria-label={`增加 ${entry.name} 份數`}
                              onClick={() =>
                                onUpdateMealEntryServings(entry.id, entry.servings + 0.5)
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onDeleteMealEntry(entry.id)}
                            aria-label={`刪除 ${entry.name}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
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
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center dark:border-slate-700">
            <Utensils className="h-6 w-6 text-slate-400" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
              這天還沒有任何飲食紀錄
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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
