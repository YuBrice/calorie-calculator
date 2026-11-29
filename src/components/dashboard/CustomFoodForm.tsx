import { Calculator, Plus, Trash2, X } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { estimateCaloriesFromMacros } from '../../domain';
import type { NewCustomFoodInput } from '../../hooks/useCalorieTracker';
import type { FoodCategory, FoodItem } from '../../types';

interface CustomFoodFormProps {
  customFoods: FoodItem[];
  onAddCustomFood: (food: NewCustomFoodInput) => FoodItem;
  onDeleteCustomFood: (foodId: string) => void;
  onQuickAddToMeal: (food: FoodItem) => void;
  onClose?: () => void;
}

const CATEGORY_OPTIONS: { value: FoodCategory; label: string }[] = [
  { value: 'custom', label: '自訂食物' },
  { value: 'staple', label: '主食澱粉' },
  { value: 'protein', label: '蛋白質' },
  { value: 'meal', label: '外食便當' },
  { value: 'drink', label: '飲品' },
  { value: 'veggie', label: '蔬果' },
];

export function CustomFoodForm({
  customFoods,
  onAddCustomFood,
  onDeleteCustomFood,
  onQuickAddToMeal,
  onClose,
}: CustomFoodFormProps) {
  const headingId = useId();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<FoodCategory>('custom');
  const [servingLabel, setServingLabel] = useState('1 份');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('0');
  const [carbs, setCarbs] = useState('0');
  const [fat, setFat] = useState('0');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleAutoEstimateCalories = () => {
    const kcal = estimateCaloriesFromMacros({
      protein: Number(protein) || 0,
      carbs: Number(carbs) || 0,
      fat: Number(fat) || 0,
    });
    setCalories(String(kcal));
    setErrorMessage(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedServing = servingLabel.trim() || '1 份';
    const kcalValue = Number(calories);
    const proteinValue = Number(protein) || 0;
    const carbsValue = Number(carbs) || 0;
    const fatValue = Number(fat) || 0;

    if (!trimmedName) {
      setErrorMessage('請輸入自訂食物名稱。');
      return;
    }

    if (calories.trim() === '' || !Number.isFinite(kcalValue) || kcalValue < 0) {
      setErrorMessage('請輸入有效的熱量數值（0 或正數）。');
      return;
    }

    if (proteinValue < 0 || carbsValue < 0 || fatValue < 0) {
      setErrorMessage('蛋白質、碳水與脂肪不可為負數。');
      return;
    }

    const created = onAddCustomFood({
      name: trimmedName,
      category,
      servingLabel: trimmedServing,
      calories: kcalValue,
      protein: proteinValue,
      carbs: carbsValue,
      fat: fatValue,
    });

    setName('');
    setServingLabel('1 份');
    setCalories('');
    setProtein('0');
    setCarbs('0');
    setFat('0');
    setErrorMessage(null);
    setStatusMessage(`已儲存自訂食物「${created.name}」，可於搜尋清單或下方直接加入餐點。`);
  };

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 sm:p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 id={headingId} className="text-base font-bold text-slate-900 dark:text-slate-100">
            自訂食物庫管理
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            建立常吃的家常菜、高蛋白粉或餐廳固定餐點，自動儲存於本機供重複使用
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="收合自訂食物表單"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label
              htmlFor="custom-food-name"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              食物名稱 <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <input
              id="custom-food-name"
              name="customFoodName"
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              aria-invalid={errorMessage && !name.trim() ? 'true' : undefined}
              placeholder="例如：乳清蛋白 1 匙"
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="custom-food-category"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              食物分類
            </label>
            <select
              id="custom-food-category"
              name="customFoodCategory"
              value={category}
              onChange={(e) => setCategory(e.target.value as FoodCategory)}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="custom-food-serving"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              預設份量單位
            </label>
            <input
              id="custom-food-serving"
              name="customFoodServing"
              type="text"
              value={servingLabel}
              onChange={(e) => setServingLabel(e.target.value)}
              placeholder="例如：1 匙 (30g)"
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base sm:text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label
              htmlFor="custom-food-protein"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              蛋白質 (g)
            </label>
            <input
              id="custom-food-protein"
              name="customFoodProtein"
              type="number"
              min={0}
              step={0.1}
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="custom-food-carbs"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              碳水 (g)
            </label>
            <input
              id="custom-food-carbs"
              name="customFoodCarbs"
              type="number"
              min={0}
              step={0.1}
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="custom-food-fat"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              脂肪 (g)
            </label>
            <input
              id="custom-food-fat"
              name="customFoodFat"
              type="number"
              min={0}
              step={0.1}
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="custom-food-calories"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              熱量 (kcal) <span aria-hidden="true" className="text-rose-500">*</span>
            </label>
            <input
              id="custom-food-calories"
              name="customFoodCalories"
              type="number"
              min={0}
              step={1}
              required
              value={calories}
              onChange={(e) => {
                setCalories(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="例如 120"
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base tabular-nums sm:text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>

        {errorMessage && (
          <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {errorMessage}
          </p>
        )}
        {statusMessage && (
          <p role="status" className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            {statusMessage}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleAutoEstimateCalories}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span>依三大營養素自動算熱量</span>
          </button>

          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>儲存至自訂食物庫</span>
          </button>
        </div>
      </form>

      {customFoods.length > 0 && (
        <div className="mt-4 border-t border-emerald-200/70 pt-3 dark:border-emerald-900/50">
          <h4 className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            已儲存的自訂食物 ({customFoods.length})
          </h4>
          <ul className="space-y-2">
            {customFoods.map((food) => (
              <li
                key={food.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {food.name}
                  </span>
                  <span className="ml-2 text-slate-500 dark:text-slate-400">
                    ({food.servingLabel}) · {food.calories} kcal · P{food.protein}/C{food.carbs}/F{food.fat}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onQuickAddToMeal(food)}
                    className="min-h-8 rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-300"
                  >
                    + 加入餐點
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCustomFood(food.id)}
                    aria-label={`刪除自訂食物 ${food.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
