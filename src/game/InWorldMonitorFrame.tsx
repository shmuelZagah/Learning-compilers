import type {ReactNode} from 'react';
import {
  CheckCircle2,
  Film,
  FlaskConical,
  KeyRound,
  LogOut,
  Wrench,
} from 'lucide-react';
import {Ltr} from '../components/Ltr';
import type {StationSpec} from './layout';

export interface MonitorNavItem {
  station: StationSpec;
  label: string;
  complete: boolean;
  locked?: boolean;
  active: boolean;
}

function getNavIcon(kind: StationSpec['kind']) {
  switch (kind) {
    case 'learn':
      return <Film className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'task':
      return <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'door_riddle':
      return <KeyRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'workshop':
      return <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    default:
      return null;
  }
}

export function InWorldMonitorFrame({
  roleLabel,
  ariaLabel,
  statusColor = 'sky',
  surface = 'dark',
  size = 'wide',
  monitorCode,
  roomNavItems = [],
  onSelectStation,
  onClose,
  dialogRef,
  children,
}: {
  roleLabel: string;
  ariaLabel: string;
  statusColor?: 'sky' | 'emerald' | 'amber';
  surface?: 'dark' | 'light';
  size?: 'wide' | 'standard';
  monitorCode?: string;
  roomNavItems?: MonitorNavItem[];
  onSelectStation?: (station: StationSpec) => void;
  onClose: () => void;
  dialogRef?: React.RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const rimClass =
    statusColor === 'emerald'
      ? 'border-emerald-400/70 shadow-[0_0_48px_rgba(16,185,129,0.22)]'
      : statusColor === 'amber'
        ? 'border-amber-400/70 shadow-[0_0_48px_rgba(245,158,11,0.2)]'
        : 'border-sky-400/70 shadow-[0_0_48px_rgba(56,189,248,0.22)]';

  const ledClass =
    statusColor === 'emerald'
      ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]'
      : statusColor === 'amber'
        ? 'bg-amber-400 shadow-[0_0_10px_#fbbf24]'
        : 'bg-sky-400 shadow-[0_0_10px_#38bdf8]';

  const maxWidthClass = size === 'wide' ? 'max-w-[92vw] xl:max-w-[1160px]' : 'max-w-[92vw] lg:max-w-[920px]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/38 p-2 sm:p-4 lg:p-6"
    >
      {/* Physical anodized wall monitor bezel — live 3D room stays visible around the edges */}
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`flex max-h-[90vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-[22px] border-[3px] bg-slate-950 ${rimClass} focus:outline-none`}
      >
        {/* Top bezel status strip + built-in room station switcher OS bar */}
        <div
          dir="rtl"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950 px-3 py-2 text-slate-200 sm:px-4"
        >
          <div className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${ledClass}`} aria-hidden="true" />
            <span className="text-[11px] font-bold tracking-wide text-slate-200">{roleLabel}</span>
            {monitorCode && (
              <Ltr className="hidden rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline">
                {monitorCode}
              </Ltr>
            )}
          </div>

          {/* Room-wide in-screen tab switcher so player jumps between room activities inside the monitor */}
          {roomNavItems.length > 1 && onSelectStation && (
            <nav
              aria-label="מעבר בין מסכי החדר"
              className="flex max-w-full flex-wrap items-center gap-1"
            >
              {roomNavItems.map((item) => (
                <button
                  key={item.station.id}
                  type="button"
                  onClick={() => onSelectStation(item.station)}
                  aria-current={item.active ? 'page' : undefined}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    item.active
                      ? 'border-sky-400 bg-sky-500/25 text-white'
                      : item.complete
                        ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/50'
                        : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  {item.complete && !item.active ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                  ) : (
                    getNavIcon(item.station.kind)
                  )}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="חזרה לחדר התלת-ממדי"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-slate-500 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>יציאה לחדר</span>
          </button>
        </div>

        {/* Inner active glass screen */}
        <div
          className={`flex min-h-0 flex-1 flex-col overflow-hidden ${
            surface === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-canvas text-ink'
          }`}
        >
          {children}
        </div>

        {/* Bottom physical aluminum chin */}
        <div
          dir="rtl"
          className="flex items-center justify-between border-t border-slate-800/90 bg-slate-950 px-4 py-1.5 text-[10px] text-slate-400"
        >
          <div className="flex items-center gap-2">
            <span className={`h-1.5 w-8 rounded-full ${ledClass}`} aria-hidden="true" />
            <span>Compiler Quest · מסוף חדר אינטראקטיבי</span>
          </div>
          <span className="hidden sm:inline">
            <Ltr>Esc</Ltr> להתרחק חזרה לחדר
          </span>
        </div>
      </div>
    </div>
  );
}
