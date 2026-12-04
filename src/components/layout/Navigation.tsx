export type AppView = 'daily' | 'weekly' | 'settings';

interface NavigationProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
}

interface NavItem {
  id: AppView;
  label: string;
  shortDesc: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'daily',
    label: '今日紀錄',
    shortDesc: '熱量進度與餐點',
  },
  {
    id: 'weekly',
    label: '每週盈虧',
    shortDesc: '盈餘赤字趨勢',
  },
  {
    id: 'settings',
    label: '目標與設定',
    shortDesc: 'BMR / 比例 / 備份',
  },
];

export function Navigation({ activeView, onSelectView }: NavigationProps) {
  return (
    <nav
      aria-label="主要功能導覽"
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/75 backdrop-blur-sm"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-3 sm:flex sm:items-stretch sm:gap-7">
          {NAV_ITEMS.map(({ id, label, shortDesc }) => {
            const isActive = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectView(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-11 items-center justify-center gap-2 px-1.5 py-2.5 text-xs sm:justify-start sm:px-0.5 sm:py-3 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-indigo)] ${
                  isActive
                    ? 'font-semibold text-[var(--text-primary)]'
                    : 'font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="truncate">{label}</span>
                <span className="hidden font-mono text-[11px] font-normal text-[var(--text-secondary)] lg:inline">
                  {shortDesc}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-px h-[2px] bg-[var(--accent-indigo)]"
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
