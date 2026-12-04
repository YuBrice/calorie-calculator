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

  const inputClass =
    'min-h-11 w-full rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]';

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <h3
            id={headingId}
            className="text-base font-bold tracking-tight text-[var(--text-primary)]"
          >
            自訂食物庫管理
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            建立常吃的家常菜、高蛋白粉或餐廳固定餐點，自動儲存於本機供重複使用
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="收合自訂食物表單"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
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
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
            >
              食物名稱{' '}
              <span
                aria-hidden="true"
                className="text-[var(--accent-alert)]"
              >
                *
              </span>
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
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="custom-food-category"
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
            >
              食物分類
            </label>
            <select
              id="custom-food-category"
              name="customFoodCategory"
              value={category}
              onChange={(e) => setCategory(e.target.value as FoodCategory)}
              className={inputClass}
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
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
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
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label
              htmlFor="custom-food-protein"
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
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
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label
              htmlFor="custom-food-carbs"
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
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
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label
              htmlFor="custom-food-fat"
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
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
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label
              htmlFor="custom-food-calories"
              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
            >
              熱量 (kcal){' '}
              <span
                aria-hidden="true"
                className="text-[var(--accent-alert)]"
              >
                *
              </span>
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
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-[5px] border border-[var(--accent-alert)] bg-[var(--bg-card)] px-3 py-2 text-xs font-semibold text-[var(--accent-alert)]"
          >
            {errorMessage}
          </p>
        )}
        {statusMessage && (
          <p
            role="status"
            className="rounded-[5px] border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
          >
            {statusMessage}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleAutoEstimateCalories}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span>依三大營養素自動算熱量</span>
          </button>

          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[5px] bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-primary-text)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>儲存至自訂食物庫</span>
          </button>
        </div>
      </form>

      {customFoods.length > 0 && (
        <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
          <h4 className="mb-2 font-mono text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
            已儲存的自訂食物 ({customFoods.length})
          </h4>
          <ul className="divide-y divide-[var(--border-subtle)] rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)]">
            {customFoods.map((food) => (
              <li
                key={food.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {food.name}
                  </span>
                  <span className="ml-2 font-mono tabular-nums text-[var(--text-secondary)]">
                    ({food.servingLabel}) · {food.calories} kcal · P{food.protein}/C
                    {food.carbs}/F{food.fat}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onQuickAddToMeal(food)}
                    className="min-h-11 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
                  >
                    + 加入餐點
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCustomFood(food.id)}
                    aria-label={`刪除自訂食物 ${food.name}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-[5px] text-[var(--text-secondary)] hover:bg-[var(--bg-inset)] hover:text-[var(--accent-alert)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-alert)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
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
