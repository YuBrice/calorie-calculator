import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Info,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { useId } from 'react';
import type { DailyProgress } from '../../types';

interface DailyProgressCardProps {
  selectedDate: string;
  todayDate: string;
  progress: DailyProgress;
  onSelectDate: (date: string) => void;
  onPrevDay: () => void;
  onNextDay: () => void;
  onToday: () => void;
}

const STATUS_META: Record<
  DailyProgress['status'],
  {
    label: string;
    badgeClass: string;
    barClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  under: {
    label: '攝取偏低',
    badgeClass:
      'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/60 dark:bg-sky-950/60 dark:text-sky-300',
    barClass: 'bg-sky-500 dark:bg-sky-400',
    Icon: TrendingDown,
  },
  near: {
    label: '接近目標',
    badgeClass:
      'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800/60 dark:bg-teal-950/60 dark:text-teal-300',
    barClass: 'bg-teal-500 dark:bg-teal-400',
    Icon: Sparkles,
  },
  on_target: {
    label: '剛好達標',
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300',
    barClass: 'bg-emerald-600 dark:bg-emerald-400',
    Icon: CheckCircle2,
  },
  over: {
    label: '超出目標',
    badgeClass:
      'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/60 dark:text-rose-300',
    barClass: 'bg-rose-500 dark:bg-rose-400',
    Icon: AlertTriangle,
  },
};

function formatDisplayDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const localDate = new Date(year, month - 1, day, 12, 0, 0, 0);
  const weekdays = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
  return `${year} 年 ${month} 月 ${day} 日（${weekdays[localDate.getDay()]}）`;
}

interface MacroBarProps {
  label: string;
  current: number;
  target: number;
  pct: number;
  ratioPct: number;
  colorClass: string;
  trackClass: string;
}

function MacroBar({
  label,
  current,
  target,
  pct,
  ratioPct,
  colorClass,
  trackClass,
}: MacroBarProps) {
  const clampedWidth = Math.min(100, Math.max(0, pct));
  const isOver = pct > 100;

  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {label}
          </span>
          <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-700 dark:text-slate-300">
            {ratioPct}%
          </span>
        </div>
        <span
          className={`text-xs font-semibold tabular-nums ${
            isOver
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {pct}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={`${label}攝取進度`}
        aria-valuenow={Math.round(current)}
        aria-valuemin={0}
        aria-valuemax={Math.max(1, target)}
        className={`h-2.5 w-full overflow-hidden rounded-full ${trackClass}`}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            isOver ? 'bg-rose-500 dark:bg-rose-400' : colorClass
          }`}
          style={{ width: `${clampedWidth}%` }}
        />
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-slate-600 tabular-nums dark:text-slate-400">
        <span>
          已攝取 <strong className="text-slate-900 dark:text-slate-100">{current}</strong> g
        </span>
        <span>目標 {target} g</span>
      </div>
    </div>
  );
}

export function DailyProgressCard({
  selectedDate,
  todayDate,
  progress,
  onSelectDate,
  onPrevDay,
  onNextDay,
  onToday,
}: DailyProgressCardProps) {
  const dateInputId = useId();
  const { totals, targets, caloriesPct, caloriesRemaining, status } = progress;
  const meta = STATUS_META[status];
  const StatusIcon = meta.Icon;
  const isToday = selectedDate === todayDate;
  const clampedCalorieWidth = Math.min(100, Math.max(0, caloriesPct));
  const isOver = caloriesRemaining < 0;

  return (
    <section
      aria-labelledby="daily-progress-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Top Bar: Date Switcher */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h2
              id="daily-progress-heading"
              className="text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              每日熱量與營養進度
            </h2>
            {isToday && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                今天
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {formatDisplayDate(selectedDate)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onPrevDay}
            className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>前一天</span>
          </button>

          <div className="flex items-center">
            <label htmlFor={dateInputId} className="sr-only">
              選擇日期
            </label>
            <input
              id={dateInputId}
              name="selectedDate"
              type="date"
              value={selectedDate}
              onChange={(event) => {
                if (event.target.value) {
                  onSelectDate(event.target.value);
                }
              }}
              className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base font-medium text-slate-800 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {!isToday && (
            <button
              type="button"
              onClick={onToday}
              className="inline-flex min-h-11 items-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            >
              回到今天
            </button>
          )}

          <button
            type="button"
            onClick={onNextDay}
            className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <span>後一天</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Prominent Calorie Progress Bar */}
      <div className="mt-5 rounded-2xl border border-slate-200/80 bg-gradient-to-br from-slate-50 to-white p-4 sm:p-5 dark:border-slate-800 dark:from-slate-800/60 dark:to-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400">
              <Flame className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>每日熱量攝取進度</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-2 tabular-nums">
              <span className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                {totals.calories.toLocaleString()}
              </span>
              <span className="text-base font-medium text-slate-500 dark:text-slate-400">
                / {targets.dailyCalories.toLocaleString()} kcal
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
            >
              <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{meta.label}</span>
              <span className="tabular-nums">({caloriesPct}%)</span>
            </span>
            <p
              className={`text-sm font-semibold tabular-nums ${
                isOver
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {isOver
                ? `已超出 ${Math.abs(caloriesRemaining).toLocaleString()} kcal`
                : `尚餘 ${caloriesRemaining.toLocaleString()} kcal`}
            </p>
          </div>
        </div>

        <div
          role="progressbar"
          aria-label="每日熱量攝取進度"
          aria-valuenow={totals.calories}
          aria-valuemin={0}
          aria-valuemax={Math.max(1, targets.dailyCalories)}
          className="relative mt-4 h-4 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
        >
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${meta.barClass}`}
            style={{ width: `${clampedCalorieWidth}%` }}
          />
          {isOver && (
            <div
              aria-hidden="true"
              className="absolute inset-y-0 right-0 w-3 animate-pulse bg-amber-300/80 dark:bg-amber-300/60"
            />
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span>已記錄 {totals.entryCount} 筆餐點</span>
          <span>達標區間建議：95% – 105%（{Math.round(targets.dailyCalories * 0.95).toLocaleString()} – {Math.round(targets.dailyCalories * 1.05).toLocaleString()} kcal）</span>
        </div>
      </div>

      {/* Macro Breakdown */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MacroBar
          label="蛋白質"
          current={totals.protein}
          target={targets.macros.protein}
          pct={progress.proteinPct}
          ratioPct={targets.macroRatios.proteinPct}
          colorClass="bg-blue-600 dark:bg-blue-400"
          trackClass="bg-blue-100 dark:bg-blue-950/60"
        />
        <MacroBar
          label="碳水化合物"
          current={totals.carbs}
          target={targets.macros.carbs}
          pct={progress.carbsPct}
          ratioPct={targets.macroRatios.carbsPct}
          colorClass="bg-amber-500 dark:bg-amber-400"
          trackClass="bg-amber-100 dark:bg-amber-950/60"
        />
        <MacroBar
          label="脂肪"
          current={totals.fat}
          target={targets.macros.fat}
          pct={progress.fatPct}
          ratioPct={targets.macroRatios.fatPct}
          colorClass="bg-purple-600 dark:bg-purple-400"
          trackClass="bg-purple-100 dark:bg-purple-950/60"
        />
      </div>

      {/* Summary Chips & Recommendation Note */}
      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <span className="text-slate-500 dark:text-slate-400">基礎代謝 BMR</span>
            <strong className="tabular-nums text-slate-900 dark:text-slate-100">
              {targets.bmr.toLocaleString()} kcal
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <span className="text-slate-500 dark:text-slate-400">每日總消耗 TDEE</span>
            <strong className="tabular-nums text-slate-900 dark:text-slate-100">
              {targets.tdee.toLocaleString()} kcal
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <span className="text-slate-500 dark:text-slate-400">目標差額</span>
            <strong className="tabular-nums text-slate-900 dark:text-slate-100">
              {targets.dailyAdjustment >= 0 ? `+${targets.dailyAdjustment}` : targets.dailyAdjustment} kcal
            </strong>
          </span>
        </div>

        <p className="flex items-start gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          <span>{targets.recommendationNote}</span>
        </p>
      </div>
    </section>
  );
}
