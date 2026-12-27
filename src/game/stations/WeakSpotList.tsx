import {AlertTriangle, BookOpen, FileText} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {ResolvedWeakSpot} from '../weakSpots';

export function WeakSpotList({
  items,
  titleHe = 'נקודות לחזרה לפני ניסיון נוסף',
  onJumpToLearn,
}: {
  items: ResolvedWeakSpot[];
  titleHe?: string;
  onJumpToLearn?: (item: ResolvedWeakSpot, openSlide: boolean) => void;
}) {
  if (items.length === 0) return null;

  // Deduplicate by id so repeated linked concepts/traps show once
  const uniqueItems = Array.from(
    new Map(items.map((item) => [item.id, item])).values(),
  );

  return (
    <section
      aria-label={titleHe}
      className="space-y-2.5 rounded-xl border border-warn/35 bg-warn-soft/50 p-4"
    >
      <div className="flex items-center gap-2 text-sm font-bold text-ink">
        <AlertTriangle className="h-4 w-4 shrink-0 text-warn" aria-hidden="true" />
        <span>{titleHe}</span>
      </div>

      <div className="space-y-2">
        {uniqueItems.map((item) => {
          const isTrap = item.kind === 'trap';
          const isConcept = item.kind === 'concept';
          const canJumpLearn = Boolean(onJumpToLearn && (item.roomId || item.teachingBlockId));
          const canJumpSlide = Boolean(onJumpToLearn && item.slideFile);

          return (
            <div
              key={item.id}
              className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-3 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      isTrap
                        ? 'bg-danger-soft text-danger'
                        : isConcept
                          ? 'bg-accent-soft text-accent'
                          : 'bg-surface-subtle text-ink-soft'
                    }`}
                  >
                    {isTrap ? 'מלכודת' : isConcept ? 'מושג' : 'אתגר'}
                  </span>
                  <span className="text-xs font-bold text-ink">
                    {isConcept ? <Ltr>{item.titleHe ?? item.id}</Ltr> : <IsolatedProse text={item.titleHe ?? item.id} />}
                  </span>
                  {item.slideFile && (
                    <Ltr className="text-[11px] text-ink-soft">
                      {item.slideFile}
                      {item.slidePage !== undefined ? ` p.${item.slidePage}` : ''}
                    </Ltr>
                  )}
                </div>

                {item.reason && (
                  <p className="text-xs leading-relaxed text-ink-muted">
                    <IsolatedProse text={item.reason} />
                  </p>
                )}
              </div>

              {(canJumpLearn || canJumpSlide) && (
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {canJumpLearn && (
                    <button
                      type="button"
                      onClick={() => onJumpToLearn?.(item, false)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line-strong bg-surface-subtle px-2.5 py-1.5 text-[11px] font-semibold text-ink hover:border-accent hover:text-accent"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>חזור להסבר</span>
                    </button>
                  )}
                  {canJumpSlide && (
                    <button
                      type="button"
                      onClick={() => onJumpToLearn?.(item, true)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-accent/35 bg-accent-soft px-2.5 py-1.5 text-[11px] font-semibold text-accent hover:bg-accent/15"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>פתח שקופית</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
