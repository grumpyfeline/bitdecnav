import { useCampus } from '../context/CampusContext';
import { ViewName } from '../types';

interface TopNavProps {
  activeNav: 'map' | 'buildings' | 'events' | 'login';
  showStaffShortcut?: boolean;
  constrained?: boolean;
}

export function TopNav({
  activeNav,
  showStaffShortcut = false,
  constrained = false,
}: TopNavProps) {
  const { navigate, witaTime, staffSession } = useCampus();

  const navItems: Array<{
    key: 'map' | 'buildings' | 'events' | 'login';
    target: ViewName;
    label: string;
  }> = [
    { key: 'map', target: 'map', label: 'Map' },
    { key: 'buildings', target: 'buildings', label: 'Buildings' },
    { key: 'events', target: 'events', label: "Today's Events" },
    {
      key: 'login',
      target: staffSession ? 'dashboard' : 'login',
      label: staffSession ? 'Staff Portal' : 'Staff Login',
    },
  ];

  return (
    <header
      className={`relative z-20 px-3 sm:px-page-margin pt-2.5 sm:pt-gutter-md pb-1.5 sm:pb-0 flex flex-wrap items-center justify-between gap-2 sm:gap-gutter-md ${
        constrained ? 'max-w-[1440px] w-full mx-auto' : ''
      }`}
    >
      {/* Top-Left: Brand + Current Zone Pill */}
      <button
        type="button"
        onClick={() => navigate('map')}
        className="order-1 flex items-center gap-2 sm:gap-gutter-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-full pl-1.5 pr-3 sm:pl-gutter-sm sm:pr-gutter-md py-1 sm:py-gutter-xs shadow-sm hover:bg-light-surface-container-low transition-colors duration-state-change ease-state-change cursor-pointer focus-visible:outline-2 focus-visible:outline-light-primary"
      >
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[18px] sm:text-title-md" aria-hidden="true">
            explore
          </span>
        </div>
        <span className="font-headline text-[15px] sm:text-title-md text-light-on-surface whitespace-nowrap shrink-0">
          BITDeCNav
        </span>
        <span className="hidden lg:inline-block h-4 w-px bg-light-outline-variant" aria-hidden="true" />
        <span className="hidden lg:inline font-body text-label-sm text-light-on-surface-variant whitespace-nowrap shrink-0">
          BITDeC Campus
        </span>
      </button>

      {/* Top-Center: Floating Pill Navigation */}
      <nav
        aria-label="Primary navigation"
        className="order-3 md:order-2 w-full md:w-auto flex items-center justify-between md:justify-start gap-1 sm:gap-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-full p-1 sm:p-gutter-xs shadow-sm overflow-x-auto"
      >
        {navItems.map((item) => {
          const isActive = activeNav === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.target)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex-1 md:flex-initial inline-flex items-center justify-center gap-gutter-xs px-2.5 sm:px-gutter-md py-1.5 sm:py-gutter-sm rounded-full font-body text-[12px] sm:text-label-lg whitespace-nowrap shrink-0 transition-colors duration-state-change ease-state-change cursor-pointer focus-visible:outline-2 focus-visible:outline-light-primary ${
                isActive
                  ? 'bg-light-primary text-light-on-primary'
                  : 'text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Top-Right: Live Time & Front Office Utility Pill */}
      <div className="order-2 md:order-3 flex items-center gap-1.5 sm:gap-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-2.5 sm:px-gutter-md py-1 sm:py-gutter-xs shadow-sm shrink-0">
        <span className="w-2 h-2 rounded-full bg-status-open" aria-hidden="true" />
        <span className="font-mono text-[11px] sm:text-mono-sm text-light-on-surface tabular-nums whitespace-nowrap shrink-0">
          {witaTime}
        </span>
        {showStaffShortcut && (
          <>
            <span className="h-3.5 sm:h-4 w-px bg-light-outline-variant mx-0.5 sm:mx-gutter-xs" aria-hidden="true" />
            <button
              type="button"
              onClick={() => navigate(staffSession ? 'dashboard' : 'login')}
              aria-label="Staff status portal"
              title={staffSession ? 'Open Staff Dashboard' : 'Staff Login'}
              className="inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary transition-colors duration-state-change ease-state-change cursor-pointer focus-visible:outline-2 focus-visible:outline-light-primary"
            >
              <span className="material-symbols-outlined text-[16px] sm:text-title-md" aria-hidden="true">
                admin_panel_settings
              </span>
            </button>
          </>
        )}
      </div>
    </header>
  );
}
