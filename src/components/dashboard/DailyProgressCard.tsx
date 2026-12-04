import { ChevronLeft, ChevronRight } from 'lucide-react';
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
    code: string;
    label: string;
    toneClass: string;
    dotClass: string;
    barClass: string;
  }
> = {
  under: {
    code: 'LOW',
    label: '攝取偏低',
    toneClass: 'text-[var(--accent-indigo)]',
    dotClass: 'bg-[var(--accent-indigo)]',
    barClass: 'bg-[var(--accent-indigo)]',
  },
  near: {
    code: 'NEAR',
    label: '接近目標',
    toneClass: 'text-[var(--accent-cyan)]',
    dotClass: 'bg-[var(--accent-cyan)]',
    barClass: 'bg-[var(--accent-cyan)]',
  },
  on_target: {
    code: 'OK',
    label: '剛好達標',
    toneClass: 'text-[var(--accent-cyan)]',
    dotClass: 'bg-[var(--accent-cyan)]',
    barClass: 'bg-[var(--accent-cyan)]',
  },
  over: {
    code: 'OVER',
    label: '超出目標',
    toneClass: 'text-[var(--accent-alert)]',
    dotClass: 'bg-[var(--accent-alert)]',
    barClass: 'bg-[var(--accent-alert)]',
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
  return `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')} · ${weekdays[localDate.getDay()]}`;
}

interface MacroSignalRowProps {
  code: string;
  label: string;
  ariaLabel: string;
  current: number;
  target: number;
  pct: number;
  ratioPct: number;
}

function MacroSignalRow({
  code,
  label,
  ariaLabel,
  current,
  target,
  pct,
  ratioPct,
}: MacroSignalRowProps) {
  const clampedWidth = Math.min(100, Math.max(0, pct));
  const isOver = pct > 105;
  const isOnTrack = pct >= 80 && pct <= 105;

  const dotClass = isOver
    ? 'bg-[var(--accent-alert)]'
    : isOnTrack
      ? 'bg-[var(--accent-cyan)]'
      : 'bg-[var(--accent-indigo)]';
  const pctClass = isOver
    ? 'text-[var(--accent-alert)]'
    : isOnTrack
      ? 'text-[var(--accent-cyan)]'
      : 'text-[var(--text-secondary)]';
  const barClass = isOver
    ? 'bg-[var(--accent-alert)]'
    : isOnTrack
      ? 'bg-[var(--accent-cyan)]'
      : 'bg-[var(--text-primary)]';

  return (
    <div className="romer-signal-row p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`}
          />
          <span className="truncate font-mono text-xs font-medium tracking-wide text-[var(--text-primary)]">
            {code} · {label}
          </span>
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
            ({ratioPct}%)
          </span>
        </div>

        <span
          className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${pctClass}`}
        >
          {isOver ? 'WARN' : isOnTrack ? 'OK' : 'TRACK'} // {pct}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={`${ariaLabel}攝取進度`}
        aria-valuenow={Math.round(current)}
        aria-valuemin={0}
        aria-valuemax={Math.max(1, target)}
        className="mt-2 h-1 w-full overflow-hidden rounded-[2px] bg-[var(--border-subtle)]"
      >
        <div
          className={`h-full rounded-[2px] transition-all duration-500 ease-out ${barClass}`}
          style={{ width: `${clampedWidth}%` }}
        />
      </div>

      <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
        <span>
          已攝取{' '}
          <strong className="font-semibold text-[var(--text-primary)]">
            {current}
          </strong>{' '}
          g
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
  const plotGradId = useId();
  const { totals, targets, caloriesPct, caloriesRemaining, status } = progress;
  const meta = STATUS_META[status];
  const isToday = selectedDate === todayDate;
  const clampedCalorieWidth = Math.min(100, Math.max(0, caloriesPct));
  const isOver = caloriesRemaining < 0;

  // Compute chart vertex coordinates for Romer-style telemetry curve (SVG viewBox 0 0 360 116)
  const plotWidth = 324;
  const plotLeft = 30;
  const plotTop = 14;
  const plotBottom = 98;
  const plotHeight = plotBottom - plotTop;
  const clampedRatio = Math.min(1.1, Math.max(0.04, caloriesPct / 100));
  const peakY = Math.round(plotBottom - Math.min(1, clampedRatio) * plotHeight);
  const peakX = Math.round(plotLeft + 0.72 * plotWidth);
  const endX = plotLeft + plotWidth;

  return (
    <section aria-labelledby="daily-progress-heading" className="space-y-4">
      {/* Romer Command Hero Header + Date Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="daily-progress-heading"
              className="text-xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-2xl"
            >
              每日熱量儀表板
            </h2>
            {isToday && (
              <span className="rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--accent-cyan)]">
                TODAY
              </span>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            <span className="font-mono tabular-nums text-[var(--text-primary)]">
              {formatDisplayDate(selectedDate)}
            </span>{' '}
            — {targets.recommendationNote}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevDay}
            className="inline-flex min-h-11 items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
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
              className="min-h-11 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 font-mono text-base font-medium tabular-nums text-[var(--text-primary)] sm:text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
            />
          </div>

          {!isToday && (
            <button
              type="button"
              onClick={onToday}
              className="inline-flex min-h-11 items-center rounded-[5px] border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
            >
              回到今天
            </button>
          )}

          <button
            type="button"
            onClick={onNextDay}
            className="inline-flex min-h-11 items-center gap-1 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
          >
            <span>後一天</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Flush-Bordered 3-Column Romer Telemetry Bento Grid */}
      <div className="romer-panel grid grid-cols-1 divide-y divide-[var(--border-subtle)] overflow-hidden lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Column 1 (3 cols): Telemetry Stack + Sparkline */}
        <div className="flex flex-col divide-y divide-[var(--border-subtle)] lg:col-span-3">
          <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-wider text-[var(--text-secondary)]">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${meta.dotClass}`}
                  />
                  CALORIE_INTAKE
                </span>
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums ${meta.toneClass}`}
                >
                  {meta.code}
                </span>
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-2 font-mono tabular-nums">
                <span className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {totals.calories.toLocaleString()}
                </span>
                <span className="text-xs text-[var(--text-secondary)]">
                  kcal
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {meta.label} · {caloriesPct}%
              </p>
            </div>

            {/* Minimalist Polyline Sparkline */}
            <svg
              viewBox="0 0 180 40"
              className="mt-4 h-10 w-full overflow-visible"
              aria-hidden="true"
            >
              <polyline
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={`0,34 32,30 62,32 94,${Math.max(12, 34 - Math.round(clampedCalorieWidth * 0.16))} 128,${Math.max(8, 34 - Math.round(clampedCalorieWidth * 0.22))} 156,${Math.max(6, 34 - Math.round(clampedCalorieWidth * 0.24))} 180,${Math.max(6, 34 - Math.round(clampedCalorieWidth * 0.26))}`}
              />
            </svg>
          </div>

          <div className="space-y-2 p-4 sm:p-5">
            <p className="font-mono text-[11px] font-medium tracking-wider text-[var(--text-secondary)]">
              METABOLIC_BASE
            </p>
            <div className="space-y-1 font-mono text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">BMR 基礎代謝</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {targets.bmr.toLocaleString()} kcal
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">TDEE 總消耗</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {targets.tdee.toLocaleString()} kcal
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">DELTA 差額</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {targets.dailyAdjustment >= 0
                    ? `+${targets.dailyAdjustment}`
                    : targets.dailyAdjustment}{' '}
                  kcal
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Column 2 (5 cols): Primary Telemetry Plot */}
        <div className="flex flex-col justify-between p-4 sm:p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] tracking-wider">
            <span className="font-medium text-[var(--text-primary)]">
              INTAKE.PROGRESS // TODAY
            </span>
            <span className="tabular-nums text-[var(--text-secondary)]">
              TARGET: {targets.dailyCalories.toLocaleString()} KCAL
            </span>
          </div>

          {/* Romer Telemetry Curve SVG */}
          <div className="my-4">
            <svg
              viewBox="0 0 360 116"
              className="h-28 w-full"
              role="img"
              aria-label={`今日熱量攝取進度圖表，目前達成率 ${caloriesPct}%`}
            >
              <defs>
                <linearGradient id={plotGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={isOver ? 'var(--accent-alert)' : 'var(--accent-indigo)'}
                    stopOpacity="0.22"
                  />
                  <stop
                    offset="100%"
                    stopColor={isOver ? 'var(--accent-alert)' : 'var(--accent-indigo)'}
                    stopOpacity="0"
                  />
                </linearGradient>
              </defs>

              {/* Faint Y-Axis Ticks */}
              <text
                x="0"
                y={plotTop + 4}
                fill="var(--text-secondary)"
                fontSize="9"
                fontFamily="var(--font-mono)"
              >
                100%
              </text>
              <text
                x="4"
                y={Math.round(plotTop + plotHeight / 2) + 3}
                fill="var(--text-secondary)"
                fontSize="9"
                fontFamily="var(--font-mono)"
              >
                50%
              </text>
              <text
                x="8"
                y={plotBottom + 3}
                fill="var(--text-secondary)"
                fontSize="9"
                fontFamily="var(--font-mono)"
              >
                0%
              </text>

              {/* Reference Lines */}
              <line
                x1={plotLeft}
                y1={plotTop}
                x2={endX}
                y2={plotTop}
                stroke="var(--border-subtle)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <line
                x1={plotLeft}
                y1={Math.round(plotTop + plotHeight / 2)}
                x2={endX}
                y2={Math.round(plotTop + plotHeight / 2)}
                stroke="var(--border-subtle)"
                strokeWidth="0.75"
                opacity="0.55"
              />
              <line
                x1={plotLeft}
                y1={plotBottom}
                x2={endX}
                y2={plotBottom}
                stroke="var(--border-strong)"
                strokeWidth="1"
              />

              {/* Subtle Area Under Curve */}
              <path
                d={`M ${plotLeft} ${plotBottom} Q ${plotLeft + 110} ${plotBottom - 4}, ${peakX} ${peakY} L ${endX} ${peakY} L ${endX} ${plotBottom} Z`}
                fill={`url(#${plotGradId})`}
              />

              {/* Dotted Telemetry Curve */}
              <path
                d={`M ${plotLeft} ${plotBottom} Q ${plotLeft + 110} ${plotBottom - 4}, ${peakX} ${peakY} L ${endX} ${peakY}`}
                fill="none"
                stroke={isOver ? 'var(--accent-alert)' : 'var(--accent-indigo)'}
                strokeDasharray="2.5 3"
                strokeWidth="1.5"
              />

              {/* Vertex Marker */}
              <circle
                cx={peakX}
                cy={peakY}
                r="3.25"
                fill={isOver ? 'var(--accent-alert)' : 'var(--accent-indigo)'}
              />
            </svg>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 font-mono tabular-nums">
              <span
                className={`text-sm font-semibold ${
                  isOver
                    ? 'text-[var(--accent-alert)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {isOver
                  ? `已超出 ${Math.abs(caloriesRemaining).toLocaleString()} kcal`
                  : `尚餘 ${caloriesRemaining.toLocaleString()} kcal`}
              </span>
              <span className="text-xs text-[var(--text-secondary)]">
                已記錄 {totals.entryCount} 筆餐點
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="每日熱量攝取進度"
              aria-valuenow={totals.calories}
              aria-valuemin={0}
              aria-valuemax={Math.max(1, targets.dailyCalories)}
              className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[var(--border-subtle)]"
            >
              <div
                className={`h-full rounded-[2px] transition-all duration-500 ease-out ${meta.barClass}`}
                style={{ width: `${clampedCalorieWidth}%` }}
              />
            </div>

            <p className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
              達標區間建議：95%–105%（
              {Math.round(targets.dailyCalories * 0.95).toLocaleString()}–
              {Math.round(targets.dailyCalories * 1.05).toLocaleString()} kcal）
            </p>
          </div>
        </div>

        {/* Column 3 (4 cols): MACRO_SUMMARY Signal Rows */}
        <div className="flex flex-col justify-between p-4 sm:p-5 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between font-mono text-[11px] tracking-wider text-[var(--text-secondary)]">
            <span className="font-medium text-[var(--text-primary)]">
              MACRO_SUMMARY
            </span>
            <span>3 MACROS</span>
          </div>

          <div className="flex flex-1 flex-col justify-center gap-2.5">
            <MacroSignalRow
              code="PROTEIN"
              label="蛋白質"
              ariaLabel="蛋白質"
              current={totals.protein}
              target={targets.macros.protein}
              pct={progress.proteinPct}
              ratioPct={targets.macroRatios.proteinPct}
            />
            <MacroSignalRow
              code="CARBS"
              label="碳水化合物"
              ariaLabel="碳水化合物"
              current={totals.carbs}
              target={targets.macros.carbs}
              pct={progress.carbsPct}
              ratioPct={targets.macroRatios.carbsPct}
            />
            <MacroSignalRow
              code="FAT"
              label="脂肪"
              ariaLabel="脂肪"
              current={totals.fat}
              target={targets.macros.fat}
              pct={progress.fatPct}
              ratioPct={targets.macroRatios.fatPct}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
