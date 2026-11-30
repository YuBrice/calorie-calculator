import { Flame, Moon, Sun } from 'lucide-react';
import type { NutritionTargets } from '../../types';
import type { ResolvedTheme, ThemePreference } from '../../hooks/useTheme';

interface HeaderProps {
  profileName: string;
  targets: NutritionTargets;
  theme: ResolvedTheme;
  themePreference: ThemePreference;
  isBirthdayToday?: boolean;
  onToggleTheme: () => void;
}

export function Header({
  profileName,
  targets,
  theme,
  themePreference,
  isBirthdayToday = false,
  onToggleTheme,
}: HeaderProps) {
  const isDark = theme === 'dark';
  const nextThemeLabel = isDark ? '切換為淺色模式' : '切換為深色模式';
  const preferenceHint =
    themePreference === 'system'
      ? `跟隨系統（目前${isDark ? '深色' : '淺色'}）`
      : isDark
        ? '已固定為深色模式'
        : '已固定為淺色模式';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/85">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 dark:bg-emerald-500 dark:text-slate-950"
            aria-hidden="true"
          >
            <Flame className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-slate-50">
              個人熱量與營養計算器
            </h1>
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                {profileName.trim() ? `${profileName.trim()} 的飲食管理` : '每日飲食與體態追蹤'}
              </p>
              {isBirthdayToday && (
                <span className="inline-flex shrink-0 items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200">
                  🎂 生日快樂
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 md:flex dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200">
            <span className="text-slate-500 dark:text-slate-400">每日目標</span>
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {targets.dailyCalories.toLocaleString()} kcal
            </span>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
              |
            </span>
            <span className="text-slate-500 dark:text-slate-400">TDEE</span>
            <span>{targets.tdee.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={nextThemeLabel}
            aria-pressed={isDark}
            title={`${nextThemeLabel}（${preferenceHint}）`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:outline-emerald-400"
          >
            {isDark ? (
              <>
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="hidden sm:inline">淺色</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
                <span className="hidden sm:inline">深色</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
