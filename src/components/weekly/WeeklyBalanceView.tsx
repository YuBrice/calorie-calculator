import {
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Scale,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { GoalType, NutritionTargets, WeeklySummary } from '../../types';

interface WeeklyBalanceViewProps {
  summary: WeeklySummary;
  targets: NutritionTargets;
  goalType: GoalType;
  currentWeekStart: string;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onCurrentWeek: () => void;
  onJumpToDay?: (date: string) => void;
}

function isCutGoal(goalType: GoalType): boolean {
  return goalType === 'cut_aggressive' || goalType === 'cut_mild';
}

function isBulkGoal(goalType: GoalType): boolean {
  return goalType === 'bulk_mild' || goalType === 'bulk_standard';
}

function getGoalInterpretation(
  summary: WeeklySummary,
  goalType: GoalType,
): { title: string; detail: string; toneClass: string } {
  if (summary.loggedDays === 0) {
    return {
      title: '本週尚無飲食紀錄',
      detail: '只要開始記錄任一天的餐點，這裡就會自動統計每週熱量盈虧與預估體重趨勢。',
      toneClass:
        'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300',
    };
  }

  const balance = summary.weeklyBalanceVsTdee;
  const absBalance = Math.abs(balance);

  if (isCutGoal(goalType)) {
    if (balance < -200) {
      return {
        title: `減脂進度良好：累積赤字 ${absBalance.toLocaleString()} kcal`,
        detail: `已紀錄的 ${summary.loggedDays} 天平均維持熱量赤字，預估本週體重趨勢為 ${summary.estimatedWeightChangeKg} kg。請持續確保蛋白質與充足睡眠！`,
        toneClass:
          'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200',
      };
    }
    if (balance <= 200) {
      return {
        title: '接近維持熱量：減脂赤字較不明顯',
        detail:
          '目前累積熱量接近 TDEE 持平，若希望穩定減脂，建議檢視外食油脂或手搖飲份量，每日多製造 200–300 kcal 赤字。',
        toneClass:
          'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200',
      };
    }
    return {
      title: `減脂期出現熱量盈餘 (+${absBalance.toLocaleString()} kcal)`,
      detail:
        '本週已紀錄日的總攝取高於 TDEE，建議隔日多安排原型食物、增加日常步行量，不需過度節食補償。',
      toneClass:
        'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200',
    };
  }

  if (isBulkGoal(goalType)) {
    if (balance > 200 && balance <= 2800) {
      return {
        title: `增肌節奏穩定：累積盈餘 +${absBalance.toLocaleString()} kcal`,
        detail:
          '熱量盈餘落在適度區間，搭配規律阻力訓練可支持肌肉合成，同時避免過多體脂堆積。',
        toneClass:
          'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200',
      };
    }
    if (balance < 0) {
      return {
        title: `增肌期出現熱量赤字 (-${absBalance.toLocaleString()} kcal)`,
        detail:
          '目前攝取低於 TDEE，可能影響肌肉增長與訓練恢復，建議在訓練後補充碳水與優質蛋白。',
        toneClass:
          'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200',
      };
    }
    return {
      title: `熱量盈餘偏高 (+${absBalance.toLocaleString()} kcal)`,
      detail:
        '盈餘幅度較大，若發現體重增加速度超過預期，可微調每日目標約 -150 kcal 以維持乾淨增肌。',
      toneClass:
        'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200',
    };
  }

  // Maintain or custom goal
  if (absBalance <= 500) {
    return {
      title: '熱量平衡表現穩定',
      detail: `已紀錄 ${summary.loggedDays} 天的總攝取與 TDEE 相當接近（差額 ${balance >= 0 ? `+${balance}` : balance} kcal），適合長期維持目前體態。`,
      toneClass:
        'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200',
    };
  }

  return {
    title:
      balance > 0
        ? `本週累積熱量盈餘 +${absBalance.toLocaleString()} kcal`
        : `本週累積熱量赤字 -${absBalance.toLocaleString()} kcal`,
    detail: `相較個人設定目標的累積差額為 ${summary.weeklyBalanceVsTarget >= 0 ? `+${summary.weeklyBalanceVsTarget}` : summary.weeklyBalanceVsTarget} kcal，可依下一週精神與體態微調飲食。`,
    toneClass:
      'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-200',
  };
}

function getBalanceToneClasses(balance: number, goalType: GoalType): string {
  if (balance === 0) {
    return 'text-slate-800 dark:text-slate-100';
  }
  const isSurplus = balance > 0;
  if (isCutGoal(goalType)) {
    return isSurplus
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-emerald-700 dark:text-emerald-400';
  }
  if (isBulkGoal(goalType)) {
    return isSurplus
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-amber-700 dark:text-amber-400';
  }
  return isSurplus
    ? 'text-amber-700 dark:text-amber-400'
    : 'text-sky-700 dark:text-sky-400';
}

export function WeeklyBalanceView({
  summary,
  targets,
  goalType,
  currentWeekStart,
  onPrevWeek,
  onNextWeek,
  onCurrentWeek,
  onJumpToDay,
}: WeeklyBalanceViewProps) {
  const isCurrentWeek = summary.weekStart === currentWeekStart;
  const interpretation = getGoalInterpretation(summary, goalType);

  const balanceVsTdee = summary.weeklyBalanceVsTdee;
  const balanceText =
    balanceVsTdee > 0
      ? `+${balanceVsTdee.toLocaleString()} kcal 盈餘`
      : balanceVsTdee < 0
        ? `-${Math.abs(balanceVsTdee).toLocaleString()} kcal 赤字`
        : '0 kcal 持平';

  const weightChangeText =
    summary.estimatedWeightChangeKg > 0
      ? `+${summary.estimatedWeightChangeKg.toFixed(2)} kg`
      : `${summary.estimatedWeightChangeKg.toFixed(2)} kg`;

  const maxChartScale = Math.max(
    targets.tdee * 1.2,
    targets.dailyCalories * 1.2,
    ...summary.days.map((day) => day.intake),
    1000,
  );

  const targetLinePct = Math.min(100, (targets.dailyCalories / maxChartScale) * 100);
  const tdeeLinePct = Math.min(100, (targets.tdee / maxChartScale) * 100);

  return (
    <div className="space-y-6">
      {/* Header & Week Switcher */}
      <section
        aria-labelledby="weekly-summary-heading"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h2
                id="weekly-summary-heading"
                className="text-lg font-bold text-slate-900 dark:text-slate-50"
              >
                每週熱量盈餘 / 赤字分析
              </h2>
              {isCurrentWeek && (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  本週
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-slate-600 tabular-nums dark:text-slate-400">
              {summary.weekStart} ～ {summary.weekEnd}（週一至週日）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPrevWeek}
              className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>上一週</span>
            </button>

            <button
              type="button"
              onClick={onCurrentWeek}
              disabled={isCurrentWeek}
              className="inline-flex min-h-11 items-center rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 disabled:cursor-default disabled:opacity-60 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
            >
              本週
            </button>

            <button
              type="button"
              onClick={onNextWeek}
              className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <span>下一週</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 4 Summary KPI Cards */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {/* KPI 1: Weekly Balance vs TDEE */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>每週累積盈餘 / 赤字（vs TDEE）</span>
              {balanceVsTdee >= 0 ? (
                <TrendingUp className="h-4 w-4 text-amber-500" aria-hidden="true" />
              ) : (
                <TrendingDown className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              )}
            </div>
            <p
              className={`mt-2 text-xl font-extrabold tabular-nums ${getBalanceToneClasses(
                balanceVsTdee,
                goalType,
              )}`}
            >
              {balanceText}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              vs 每日目標：{summary.weeklyBalanceVsTarget >= 0 ? '+' : ''}
              {summary.weeklyBalanceVsTarget.toLocaleString()} kcal
            </p>
          </div>

          {/* KPI 2: Estimated Weight Change */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>預估每週體重變化</span>
              <Scale className="h-4 w-4 text-sky-500" aria-hidden="true" />
            </div>
            <p
              className={`mt-2 text-xl font-extrabold tabular-nums ${getBalanceToneClasses(
                balanceVsTdee,
                goalType,
              )}`}
            >
              {weightChangeText}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              以 7,700 kcal ≈ 1 kg 身體組織估算
            </p>
          </div>

          {/* KPI 3: Average Daily Intake */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>已紀錄天數日均攝取</span>
              <Flame className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            </div>
            <p className="mt-2 text-xl font-extrabold tabular-nums text-slate-900 dark:text-slate-50">
              {summary.averageIntake.toLocaleString()} kcal/日
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {summary.loggedDays} / 7 天已紀錄（總計 {summary.totalIntake.toLocaleString()} kcal）
            </p>
          </div>

          {/* KPI 4: On-Track Days */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span>達標天數（95%–105%）</span>
              <CalendarCheck2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            </div>
            <p className="mt-2 text-xl font-extrabold tabular-nums text-slate-900 dark:text-slate-50">
              {summary.onTrackDays} 天
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              目標區間：{Math.round(targets.dailyCalories * 0.95).toLocaleString()} –{' '}
              {Math.round(targets.dailyCalories * 1.05).toLocaleString()} kcal
            </p>
          </div>
        </div>

        {/* Contextual Goal Interpretation Banner */}
        <div className={`mt-4 rounded-2xl border p-4 ${interpretation.toneClass}`}>
          <h3 className="text-sm font-bold">{interpretation.title}</h3>
          <p className="mt-1 text-xs leading-relaxed opacity-90">
            {interpretation.detail}
          </p>
        </div>
      </section>

      {/* 7-Day Visual Bar Chart */}
      <section
        aria-labelledby="weekly-chart-heading"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3
              id="weekly-chart-heading"
              className="text-base font-bold text-slate-900 dark:text-slate-50"
            >
              週一至週日熱量攝取與盈虧對照
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              比較每日實際攝取與「目標熱量」及「TDEE」基準線（點選任一天可跳轉查看當日餐點）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" aria-hidden="true" />
              目標 {targets.dailyCalories.toLocaleString()} kcal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
              TDEE {targets.tdee.toLocaleString()} kcal
            </span>
          </div>
        </div>

        {/* Vertical 7-Day Chart */}
        <div className="relative mt-6 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/30">
          <div className="relative h-64">
            {/* Reference Lines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-emerald-500/80"
              style={{ bottom: `${targetLinePct}%` }}
            >
              <span className="absolute -top-5 right-0 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                目標
              </span>
            </div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dotted border-amber-500/90"
              style={{ bottom: `${tdeeLinePct}%` }}
            >
              <span className="absolute -top-5 left-0 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-semibold text-slate-950">
                TDEE
              </span>
            </div>

            <div className="grid h-full grid-cols-7 items-end gap-2 sm:gap-4">
              {summary.days.map((day) => {
                const heightPct = day.hasLog
                  ? Math.min(100, Math.max(4, (day.intake / maxChartScale) * 100))
                  : 0;
                const deltaTdee = day.deltaFromTdee;
                const barColor = !day.hasLog
                  ? 'bg-slate-200 dark:bg-slate-700'
                  : day.intake > day.tdee
                    ? isBulkGoal(goalType)
                      ? 'bg-emerald-500 dark:bg-emerald-400'
                      : 'bg-rose-500 dark:bg-rose-400'
                    : day.intake >= day.target * 0.95 && day.intake <= day.target * 1.05
                      ? 'bg-emerald-600 dark:bg-emerald-400'
                      : 'bg-sky-500 dark:bg-sky-400';

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onJumpToDay?.(day.date)}
                    title={`${day.date} ${day.dayLabel}：${day.hasLog ? `${day.intake} kcal` : '未紀錄'}`}
                    className="group flex h-full flex-col items-center justify-end rounded-lg p-1 hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:hover:bg-slate-800/70"
                  >
                    <span className="mb-1 text-[10px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                      {day.hasLog ? day.intake : '—'}
                    </span>
                    <div className="flex h-[82%] w-full max-w-10 items-end justify-center rounded-t-lg bg-slate-200/60 dark:bg-slate-700/40">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-500 ${barColor}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="mt-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                      {day.dayLabel}
                    </span>
                    <span
                      className={`mt-0.5 text-[10px] font-semibold tabular-nums ${
                        !day.hasLog
                          ? 'text-slate-400'
                          : deltaTdee > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {!day.hasLog
                        ? '未記'
                        : deltaTdee > 0
                          ? `+${deltaTdee}`
                          : `${deltaTdee}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Daily Breakdown Table / Cards */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {summary.days.map((day) => {
            const deltaTarget = day.deltaFromTarget;
            const deltaTdee = day.deltaFromTdee;
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onJumpToDay?.(day.date)}
                className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-left hover:border-emerald-400 hover:bg-emerald-50/30 sm:flex-col sm:items-start sm:gap-1 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/60 dark:hover:bg-slate-800/60"
              >
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {day.dayLabel}
                  </span>
                  <span className="ml-1.5 text-[11px] tabular-nums text-slate-500 sm:ml-0 sm:block dark:text-slate-400">
                    {day.date.slice(5)}
                  </span>
                </div>
                <div className="text-right sm:text-left">
                  <p className="text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">
                    {day.hasLog ? `${day.intake.toLocaleString()} kcal` : '未紀錄'}
                  </p>
                  <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {day.hasLog
                      ? `TDEE ${deltaTdee >= 0 ? `+${deltaTdee}` : deltaTdee} / 目標 ${
                          deltaTarget >= 0 ? `+${deltaTarget}` : deltaTarget
                        }`
                      : '點擊前往補記'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
