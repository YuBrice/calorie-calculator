import { Moon, Sun } from 'lucide-react';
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
  const nextThemeLabel = isDark ? '切換為手塗米白模式' : '切換為純黑模式';
  const preferenceHint =
    themePreference === 'system'
      ? `跟隨系統（目前${isDark ? '深色' : '淺色'}）`
      : isDark
        ? '已固定為純黑模式'
        : '已固定為手塗米白模式';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[#F3EDE2]/92 backdrop-blur-md dark:bg-[#000000]/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] font-mono text-sm font-semibold text-[var(--text-primary)]"
            aria-hidden="true"
          >
            C
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg">
                個人熱量與營養計算器
              </h1>
              <span className="hidden rounded-[4px] border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-[var(--accent-cyan)] sm:inline-flex">
                LIVE_LAYER
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-xs text-[var(--text-secondary)]">
                {profileName.trim() ? `${profileName.trim()} 的飲食管理` : '每日飲食與體態追蹤'}
              </p>
              {isBirthdayToday && (
                <span className="inline-flex shrink-0 items-center rounded-[4px] border border-[var(--accent-cyan)]/40 bg-[var(--bg-inset)] px-2 py-0.5 font-mono text-[11px] font-medium tracking-wider text-[var(--accent-cyan)]">
                  BIRTHDAY · 生日快樂
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="hidden items-center gap-2.5 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 font-mono text-xs tabular-nums text-[var(--text-primary)] md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-cyan)]" aria-hidden="true" />
            <span className="text-[var(--text-secondary)]">每日目標</span>
            <span className="font-semibold">
              {targets.dailyCalories.toLocaleString()} kcal
            </span>
            <span className="text-[var(--border-strong)]" aria-hidden="true">
              /
            </span>
            <span className="text-[var(--text-secondary)]">TDEE</span>
            <span className="font-semibold">{targets.tdee.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={nextThemeLabel}
            aria-pressed={isDark}
            title={`${nextThemeLabel}（${preferenceHint}）`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[5px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-indigo)]"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                <span className="hidden sm:inline">手塗米白</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                <span className="hidden sm:inline">純黑模式</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
