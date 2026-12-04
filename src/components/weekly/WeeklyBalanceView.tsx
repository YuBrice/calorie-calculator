import { ChevronLeft, ChevronRight } from 'lucide-react';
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

function isOffGoalDay(
  intake: number,
  target: number,
  tdee: number,
  goalType: GoalType,
): boolean {
  if (isCutGoal(goalType)) {
    return intake > target || intake > tdee;
  }
  if (isBulkGoal(goalType)) {
    return intake < target;
  }
  return intake > tdee || Math.abs(intake - target) > target * 0.05;
}

function getGoalInterpretation(
  summary: WeeklySummary,
  goalType: GoalType,
): { title: string; detail: string; isAlert: boolean; code: string } {
  if (summary.loggedDays === 0) {
    return {
      title: '本週尚無飲食紀錄',
      detail:
        '只要開始記錄任一天的餐點，這裡就會自動統計每週熱量盈虧與預估體重趨勢。',
      isAlert: false,
      code: 'STANDBY',
    };
  }

  const balance = summary.weeklyBalanceVsTdee;
  const absBalance = Math.abs(balance);

  if (isCutGoal(goalType)) {
    if (balance < -200) {
      return {
        title: `減脂進度良好：累積赤字 ${absBalance.toLocaleString()} kcal`,
        detail: `已紀錄的 ${summary.loggedDays} 天平均維持熱量赤字，預估本週體重趨勢為 ${summary.estimatedWeightChangeKg} kg。請持續確保蛋白質與充足睡眠。`,
        isAlert: false,
        code: 'ON TRACK',
      };
    }
    if (balance <= 200) {
      return {
        title: '接近維持熱量：減脂赤字較不明顯',
        detail:
          '目前累積熱量接近 TDEE 持平，若希望穩定減脂，建議檢視外食油脂或手搖飲份量，每日多製造 200–300 kcal 赤字。',
        isAlert: true,
        code: 'DEVIATION',
      };
    }
    return {
      title: `減脂期出現熱量盈餘 (+${absBalance.toLocaleString()} kcal)`,
      detail:
        '本週已紀錄日的總攝取高於 TDEE，建議隔日多安排原型食物、增加日常步行量，不需過度節食補償。',
      isAlert: true,
      code: 'OFF GOAL',
    };
  }

  if (isBulkGoal(goalType)) {
    if (balance > 200 && balance <= 2800) {
      return {
        title: `增肌節奏穩定：累積盈餘 +${absBalance.toLocaleString()} kcal`,
        detail:
          '熱量盈餘落在適度區間，搭配規律阻力訓練可支持肌肉合成，同時避免過多體脂堆積。',
        isAlert: false,
        code: 'ON TRACK',
      };
    }
    if (balance < 0) {
      return {
        title: `增肌期出現熱量赤字 (-${absBalance.toLocaleString()} kcal)`,
        detail:
          '目前攝取低於 TDEE，可能影響肌肉增長與訓練恢復，建議在訓練後補充碳水與優質蛋白。',
        isAlert: true,
        code: 'DEFICIT',
      };
    }
    return {
      title: `熱量盈餘偏高 (+${absBalance.toLocaleString()} kcal)`,
      detail:
        '盈餘幅度較大，若發現體重增加速度超過預期，可微調每日目標約 -150 kcal 以維持乾淨增肌。',
      isAlert: true,
      code: 'SURPLUS',
    };
  }

  if (absBalance <= 500) {
    return {
      title: '熱量平衡表現穩定',
      detail: `已紀錄 ${summary.loggedDays} 天的總攝取與 TDEE 相當接近（差額 ${balance >= 0 ? `+${balance}` : balance} kcal），適合長期維持目前體態。`,
      isAlert: false,
      code: 'BALANCED',
    };
  }

  return {
    title:
      balance > 0
        ? `本週累積熱量盈餘 +${absBalance.toLocaleString()} kcal`
        : `本週累積熱量赤字 -${absBalance.toLocaleString()} kcal`,
    detail: `相較個人設定目標的累積差額為 ${summary.weeklyBalanceVsTarget >= 0 ? `+${summary.weeklyBalanceVsTarget}` : summary.weeklyBalanceVsTarget} kcal，可依下一週精神與體態微調飲食。`,
    isAlert: true,
    code: 'VARIANCE',
  };
}

function getBalanceToneClasses(balance: number, goalType: GoalType): string {
  if (balance === 0) {
    return 'text-[var(--text-primary)]';
  }
  const isSurplus = balance > 0;
  if (isCutGoal(goalType)) {
    return isSurplus
      ? 'text-[var(--accent-alert)]'
      : 'text-[var(--accent-cyan)]';
  }
  if (isBulkGoal(goalType)) {
    return isSurplus
      ? 'text-[var(--accent-cyan)]'
      : 'text-[var(--accent-alert)]';
  }
  return Math.abs(balance) > 500
    ? 'text-[var(--accent-alert)]'
    : 'text-[var(--accent-cyan)]';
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

  const balanceVsTargetText =
    summary.weeklyBalanceVsTarget > 0
      ? `+${summary.weeklyBalanceVsTarget.toLocaleString()} kcal`
      : `${summary.weeklyBalanceVsTarget.toLocaleString()} kcal`;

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
      {/* Section 01: Weekly Calorie Ledger & Week Navigation */}
      <section
        aria-labelledby="weekly-summary-heading"
        className="romer-panel p-4 sm:p-6"
      >
        <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--accent-cyan)] font-mono text-[11px] font-semibold tabular-nums text-[var(--accent-cyan)]"
              >
                01
              </span>
              <h2
                id="weekly-summary-heading"
                className="text-base font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg"
              >
                每週熱量盈虧
              </h2>
              {isCurrentWeek && (
                <span className="rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[var(--text-primary)] uppercase">
                  CURRENT // 本週
                </span>
              )}
            </div>
            <p className="mt-1.5 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
              {summary.weekStart} — {summary.weekEnd}（週一至週日 ·{' '}
              {summary.loggedDays}/7 DAYS LOGGED）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onPrevWeek}
              className="inline-flex min-h-11 items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 font-mono text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>上一週</span>
            </button>

            <button
              type="button"
              onClick={onCurrentWeek}
              disabled={isCurrentWeek}
              className="inline-flex min-h-11 items-center rounded-[5px] border border-[var(--border-strong)] bg-[var(--accent-primary)] px-3.5 py-2 font-mono text-xs font-semibold text-[var(--accent-primary-text)] hover:opacity-90 disabled:cursor-default disabled:border-[var(--border-subtle)] disabled:bg-[var(--bg-inset)] disabled:text-[var(--text-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
            >
              本週
            </button>

            <button
              type="button"
              onClick={onNextWeek}
              className="inline-flex min-h-11 items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 font-mono text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-inset)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
            >
              <span>下一週</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Monochrome Summary Readout Grid */}
        <div className="mt-5 grid grid-cols-1 gap-px overflow-hidden rounded-[5px] border border-[var(--border-subtle)] bg-[var(--border-subtle)] sm:grid-cols-2 lg:grid-cols-5">
          {/* Cell 1: Total Intake */}
          <div className="bg-[var(--bg-muted)] p-4">
            <p className="font-mono text-[10px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              01 // 總攝取 TOTAL INTAKE
            </p>
            <p className="mt-2 font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
              {summary.totalIntake.toLocaleString()}{' '}
              <span className="text-xs font-normal text-[var(--text-secondary)]">
                kcal
              </span>
            </p>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
              已紀錄 {summary.loggedDays} / 7 天
            </p>
          </div>

          {/* Cell 2: Average Daily Intake */}
          <div className="bg-[var(--bg-muted)] p-4">
            <p className="font-mono text-[10px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              02 // 日均 AVERAGE
            </p>
            <p className="mt-2 font-mono text-xl font-bold tabular-nums text-[var(--text-primary)]">
              {summary.averageIntake.toLocaleString()}{' '}
              <span className="text-xs font-normal text-[var(--text-secondary)]">
                kcal/日
              </span>
            </p>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
              達標（95%–105%）{summary.onTrackDays} 天
            </p>
          </div>

          {/* Cell 3: Weekly Delta vs Target */}
          <div className="bg-[var(--bg-muted)] p-4">
            <p className="font-mono text-[10px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              03 // 目標差額 VS TARGET
            </p>
            <p
              className={`mt-2 font-mono text-xl font-bold tabular-nums ${getBalanceToneClasses(
                summary.weeklyBalanceVsTarget,
                goalType,
              )}`}
            >
              {balanceVsTargetText}
            </p>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
              目標區間 {Math.round(targets.dailyCalories * 0.95).toLocaleString()}–
              {Math.round(targets.dailyCalories * 1.05).toLocaleString()}
            </p>
          </div>

          {/* Cell 4: Weekly Delta vs TDEE */}
          <div className="bg-[var(--bg-muted)] p-4">
            <p className="font-mono text-[10px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              04 // 消耗盈虧 VS TDEE
            </p>
            <p
              className={`mt-2 font-mono text-xl font-bold tabular-nums ${getBalanceToneClasses(
                balanceVsTdee,
                goalType,
              )}`}
            >
              {balanceText}
            </p>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
              基準 TDEE {targets.tdee.toLocaleString()} kcal
            </p>
          </div>

          {/* Cell 5: Estimated Weight Change */}
          <div className="bg-[var(--bg-muted)] p-4 sm:col-span-2 lg:col-span-1">
            <p className="font-mono text-[10px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              05 // 預估體重 EST. DELTA
            </p>
            <p
              className={`mt-2 font-mono text-xl font-bold tabular-nums ${getBalanceToneClasses(
                balanceVsTdee,
                goalType,
              )}`}
            >
              {weightChangeText}
            </p>
            <p className="mt-1 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
              以 7,700 kcal ≈ 1 kg 估算
            </p>
          </div>
        </div>

        {/* Understated Editorial Interpretation Callout */}
        <div
          className={`mt-4 rounded-[5px] border p-4 ${
            interpretation.isAlert
              ? 'border-[var(--accent-alert)] bg-[var(--bg-card)] text-[var(--text-primary)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--text-primary)]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-[5px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${
                interpretation.isAlert
                  ? 'border-[var(--accent-alert)] text-[var(--accent-alert)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {interpretation.code}
            </span>
            <h3 className="text-sm font-semibold">{interpretation.title}</h3>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {interpretation.detail}
          </p>
        </div>
      </section>

      {/* Section 02: 7-Day Monochrome Bar Visualization */}
      <section
        aria-labelledby="weekly-chart-heading"
        className="romer-panel p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] font-mono text-[11px] font-semibold tabular-nums text-[var(--text-primary)]"
              >
                02
              </span>
              <h3
                id="weekly-chart-heading"
                className="text-base font-semibold tracking-tight text-[var(--text-primary)]"
              >
                週一至週日熱量攝取與盈虧對照
              </h3>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              比較每日實際攝取與「目標熱量」及「TDEE」基準線（點選任一天可跳轉查看當日餐點）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] font-medium tabular-nums text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-4 border-t border-dashed border-[var(--border-strong)]"
                aria-hidden="true"
              />
              TARGET {targets.dailyCalories.toLocaleString()} kcal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-4 border-t border-dotted border-[var(--accent-indigo)]"
                aria-hidden="true"
              />
              TDEE {targets.tdee.toLocaleString()} kcal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-[5px] bg-[var(--accent-alert)]"
                aria-hidden="true"
              />
              偏差警戒
            </span>
          </div>
        </div>

        {/* Vertical 7-Day Chart */}
        <div className="relative mt-5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-muted)] p-4">
          <div className="relative h-64">
            {/* 1px Dashed Target Reference Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-[var(--border-strong)]"
              style={{ bottom: `${targetLinePct}%` }}
            >
              <span className="absolute -top-5 right-0 rounded-[5px] bg-[var(--accent-primary)] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[var(--accent-primary-text)]">
                目標 {targets.dailyCalories.toLocaleString()}
              </span>
            </div>

            {/* 1px Dotted TDEE Reference Line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 z-10 border-t border-dotted border-[var(--accent-indigo)]"
              style={{ bottom: `${tdeeLinePct}%` }}
            >
              <span className="absolute -top-5 left-0 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[var(--text-primary)]">
                TDEE {targets.tdee.toLocaleString()}
              </span>
            </div>

            <div className="grid h-full grid-cols-7 items-end gap-1.5 sm:gap-4">
              {summary.days.map((day) => {
                const heightPct = day.hasLog
                  ? Math.min(100, Math.max(4, (day.intake / maxChartScale) * 100))
                  : 0;
                const deltaTdee = day.deltaFromTdee;
                const offGoal =
                  day.hasLog &&
                  isOffGoalDay(day.intake, day.target, day.tdee, goalType);

                const barColor = !day.hasLog
                  ? 'bg-[var(--border-subtle)]'
                  : offGoal
                    ? 'bg-[var(--accent-alert)]'
                    : 'bg-[var(--accent-cyan)]';

                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onJumpToDay?.(day.date)}
                    title={`${day.date} ${day.dayLabel}：${day.hasLog ? `${day.intake} kcal` : '未紀錄'}`}
                    className="group flex h-full min-h-11 flex-col items-center justify-end rounded-[5px] p-1 hover:bg-[var(--bg-inset)]/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]/80"
                  >
                    <span className="mb-1 font-mono text-[10px] font-semibold tabular-nums text-[var(--text-primary)]">
                      {day.hasLog ? day.intake : '—'}
                    </span>
                    <div className="flex h-[80%] w-full max-w-10 items-end justify-center rounded-[5px] bg-[var(--bg-inset)]">
                      <div
                        className={`w-full rounded-[5px] transition-all duration-300 ${barColor}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="mt-2 text-xs font-semibold text-[var(--text-primary)]">
                      {day.dayLabel}
                    </span>
                    <span
                      className={`mt-0.5 font-mono text-[10px] font-medium tabular-nums ${
                        !day.hasLog
                          ? 'text-[var(--text-secondary)]'
                          : offGoal
                            ? 'text-[var(--accent-alert)]'
                            : 'text-[var(--text-secondary)]'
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

        {/* Daily Breakdown Ledger Grid */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-7">
          {summary.days.map((day) => {
            const deltaTarget = day.deltaFromTarget;
            const deltaTdee = day.deltaFromTdee;
            const offGoal =
              day.hasLog &&
              isOffGoalDay(day.intake, day.target, day.tdee, goalType);

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onJumpToDay?.(day.date)}
                className="flex min-h-11 items-center justify-between rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2.5 text-left hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)] sm:flex-col sm:items-start sm:gap-1"
              >
                <div>
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {day.dayLabel}
                  </span>
                  <span className="ml-1.5 font-mono text-[11px] tabular-nums text-[var(--text-secondary)] sm:ml-0 sm:block">
                    {day.date.slice(5)}
                  </span>
                </div>
                <div className="text-right sm:text-left">
                  <p
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      offGoal
                        ? 'text-[var(--accent-alert)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {day.hasLog ? `${day.intake.toLocaleString()} kcal` : '未紀錄'}
                  </p>
                  <p className="font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
                    {day.hasLog
                      ? `TDEE ${deltaTdee >= 0 ? `+${deltaTdee}` : deltaTdee} / 目標 ${
                          deltaTarget >= 0 ? `+${deltaTarget}` : deltaTarget
                        }`
                      : '點擊補記'}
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
