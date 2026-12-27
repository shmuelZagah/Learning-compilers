import {Download} from 'lucide-react';

export type AppView = 'game' | 'overview' | 'explorer' | 'sources' | 'settings';

const NAV_ITEMS: {id: AppView; label: string}[] = [
  {id: 'game', label: 'הבניין (3D/2D)'},
  {id: 'overview', label: 'מבנה הבניין'},
  {id: 'explorer', label: 'סייר קומות'},
  {id: 'sources', label: 'מקורות וכיסוי'},
  {id: 'settings', label: 'שמירה והגדרות'},
];

export function TopBar({
  activeView,
  onNavigate,
  onExportSave,
}: {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onExportSave: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="cursor-pointer whitespace-nowrap shrink-0 text-lg font-bold tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span dir="ltr" className="ltr-isolate font-display font-bold tracking-tight">
            Compiler Quest
          </span>
        </button>

        <nav className="flex items-center gap-5 overflow-x-auto text-sm font-medium text-ink-muted" aria-label="ניווט ראשי">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`cursor-pointer whitespace-nowrap shrink-0 border-b-2 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? 'border-accent font-semibold text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onExportSave}
          className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>ייצוא שמירה</span>
        </button>
      </div>
    </header>
  );
}
