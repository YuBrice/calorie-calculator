import { BarChart3, CalendarDays, SlidersHorizontal } from 'lucide-react';
import type { ComponentType } from 'react';

export type AppView = 'daily' | 'weekly' | 'settings';

interface NavigationProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
}

interface NavItem {
  id: AppView;
  label: string;
  shortDesc: string;
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'daily',
    label: '今日紀錄',
    shortDesc: '熱量進度與餐點',
    Icon: CalendarDays,
  },
  {
    id: 'weekly',
    label: '每週盈虧',
    shortDesc: '盈餘赤字趨勢',
    Icon: BarChart3,
  },
  {
    id: 'settings',
    label: '目標與設定',
    shortDesc: 'BMR / 比例 / 備份',
    Icon: SlidersHorizontal,
  },
];

export function Navigation({ activeView, onSelectView }: NavigationProps) {
  return (
    <nav
      aria-label="主要功能導覽"
      className="border-b border-slate-200 bg-white/70 dark:border-slate-800 dark:bg-slate-900/60"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-3 gap-2 py-2.5 sm:flex sm:items-center sm:gap-3">
          {NAV_ITEMS.map(({ id, label, shortDesc, Icon }) => {
            const isActive = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectView(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition-colors sm:flex-row sm:gap-2.5 sm:px-4 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:focus-visible:outline-emerald-400 ${
                  isActive
                    ? 'border border-emerald-600/30 bg-emerald-50 text-emerald-800 shadow-xs dark:border-emerald-400/30 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                <span className="truncate">{label}</span>
                <span className="hidden text-xs font-normal opacity-75 lg:inline">
                  · {shortDesc}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 -bottom-2.5 hidden h-0.5 rounded-full bg-emerald-600 sm:block dark:bg-emerald-400"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
