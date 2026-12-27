import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Compass,
  Filter,
  ShieldAlert,
  Wrench,
  X,
} from 'lucide-react';
import {BiDiTextView, IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {LoadedContent} from '../../content/types';
import type {SaveState} from '../../state/saveStore';
import {
  computeMasteryMap,
  type ConceptMasteryEntry,
  type TeleportTarget,
  type TrapMasteryEntry,
} from '../mastery';
import {useFocusTrap} from '../useFocusTrap';

type TabMode = 'all' | 'concepts' | 'traps';
type StatusFilter = 'all' | 'weak' | 'progress' | 'mastered';

const MASTERY_LEVEL_HE: Record<ConceptMasteryEntry['concept']['mastery_level'], string> = {
  recognition: 'זיהוי',
  application: 'יישום',
  analysis: 'ניתוח',
  construction: 'בנייה',
};

function scoreBarClass(score: number): string {
  if (score >= 80) return 'bg-ok';
  if (score >= 40) return 'bg-warn';
  return 'bg-danger';
}

function conceptStatusBadge(status: ConceptMasteryEntry['status']): {label: string; cls: string} {
  if (status === 'mastered') {
    return {label: 'נשלט', cls: 'border-ok/30 bg-ok-soft text-ok'};
  }
  if (status === 'progress') {
    return {label: 'בתהליך', cls: 'border-warn/30 bg-warn-soft text-warn'};
  }
  return {label: 'חלש', cls: 'border-danger/30 bg-danger-soft text-danger'};
}

function trapStatusBadge(status: TrapMasteryEntry['status']): {label: string; cls: string} {
  if (status === 'avoided') {
    return {label: 'זוהה ונמנע', cls: 'border-ok/30 bg-ok-soft text-ok'};
  }
  if (status === 'triggered') {
    return {label: 'הופעל', cls: 'border-danger/30 bg-danger-soft text-danger'};
  }
  return {label: 'טרם תורגל', cls: 'border-line-strong bg-surface-subtle text-ink-muted'};
}

export function MasteryMapModal({
  content,
  save,
  initialFloorFilter = 'all',
  onTeleport,
  onOpenReviewRoom,
  onClose,
}: {
  content: LoadedContent;
  save: SaveState;
  initialFloorFilter?: number | 'all';
  onTeleport: (target: TeleportTarget) => void;
  onOpenReviewRoom?: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<TabMode>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [floorFilter, setFloorFilter] = useState<number | 'all'>(initialFloorFilter);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const mastery = useMemo(() => computeMasteryMap(content, save), [content, save]);

  const filteredConcepts = useMemo(() => {
    return mastery.concepts.filter((entry) => {
      if (floorFilter !== 'all' && entry.floor !== floorFilter) return false;
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      return true;
    });
  }, [mastery.concepts, floorFilter, statusFilter]);

  const filteredTraps = useMemo(() => {
    return mastery.traps.filter((entry) => {
      if (floorFilter !== 'all' && entry.floor !== floorFilter) return false;
      if (statusFilter === 'weak' && entry.status !== 'triggered') return false;
      if (statusFilter === 'progress' && entry.status !== 'unseen') return false;
      if (statusFilter === 'mastered' && entry.status !== 'avoided') return false;
      return true;
    });
  }, [mastery.traps, floorFilter, statusFilter]);

  const showConcepts = tab === 'all' || tab === 'concepts';
  const showTraps = tab === 'all' || tab === 'traps';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="מפת שליטה"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2 sm:p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-canvas shadow-2xl focus:outline-none"
      >
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3.5 sm:px-6">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-accent">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              <span>תצוגת קיר שליטה · קורס 151131</span>
            </div>
            <h2 className="text-xl font-bold text-ink">
              מפת שליטה ({mastery.concepts.length} מושגים · {mastery.traps.length} מלכודות)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenReviewRoom && (
              <button
                type="button"
                onClick={onOpenReviewRoom}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-warn/40 bg-warn-soft px-3 py-1.5 text-xs font-semibold text-warn hover:opacity-90"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>חדר חזרה</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="סגור מפת שליטה"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>סגור</span>
            </button>
          </div>
        </header>

        {/* Scrollable body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="space-y-6">
            {/* Summary KPI row */}
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-line bg-surface p-4">
                <div className="text-xs font-semibold text-ink-soft">מוכנות משוערת למבחן</div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-accent">
                    <Ltr>{mastery.readinessPercent}%</Ltr>
                  </span>
                  <span className="text-xs text-ink-muted tabular-nums">
                    שומרים: {save.clearedGuardians.length}/{content.building.floors.length}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className={`h-full transition-all ${scoreBarClass(mastery.readinessPercent)}`}
                    style={{width: `${mastery.readinessPercent}%`}}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-line bg-surface p-4">
                <div className="text-xs font-semibold text-ink-soft">שליטה ממוצעת במושגים</div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-ink">
                    <Ltr>{mastery.overallConceptScore}%</Ltr>
                  </span>
                  <span className="text-xs text-ok tabular-nums">
                    נשלטים: {mastery.masteredConceptCount}/{mastery.concepts.length}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className={`h-full transition-all ${scoreBarClass(mastery.overallConceptScore)}`}
                    style={{width: `${mastery.overallConceptScore}%`}}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-line bg-surface p-4">
                <div className="text-xs font-semibold text-ink-soft">התחמקות ממלכודות</div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-ink">
                    <Ltr>{mastery.overallTrapScore}%</Ltr>
                  </span>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      mastery.triggeredTrapCount > 0 ? 'text-danger' : 'text-ink-muted'
                    }`}
                  >
                    הופעלו: {mastery.triggeredTrapCount}/{mastery.traps.length}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className={`h-full transition-all ${scoreBarClass(mastery.overallTrapScore)}`}
                    style={{width: `${mastery.overallTrapScore}%`}}
                  />
                </div>
              </div>
            </section>

            {/* Per-floor quick summary strip */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-ink">פילוח לפי קומה / נושא</h3>
                {floorFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setFloorFilter('all')}
                    className="cursor-pointer text-xs font-semibold text-accent hover:underline"
                  >
                    הצג את כל הקומות
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                {mastery.byFloor.map((f) => {
                  const selected = floorFilter === f.floor;
                  return (
                    <button
                      key={f.floor}
                      type="button"
                      onClick={() => setFloorFilter(selected ? 'all' : f.floor)}
                      className={`cursor-pointer rounded-xl border p-2.5 text-right transition-colors ${
                        selected
                          ? 'border-accent bg-accent-soft'
                          : 'border-line bg-surface hover:border-line-strong'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[11px] font-bold text-ink-soft tabular-nums">
                          <Ltr>{String(f.floor).padStart(2, '0')}</Ltr>
                        </span>
                        <span className="font-mono text-xs font-bold tabular-nums text-ink">
                          <Ltr>{f.overallScore}%</Ltr>
                        </span>
                      </div>
                      <div className="mt-1 truncate text-xs font-semibold text-ink">{f.titleHe}</div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                        <div
                          className={`h-full ${scoreBarClass(f.overallScore)}`}
                          style={{width: `${f.overallScore}%`}}
                        />
                      </div>
                      <div className="mt-1 text-[10px] text-ink-soft tabular-nums">
                        מושגים {f.masteredConcepts}/{f.conceptCount} · מלכודות {f.trapCount}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Filter controls */}
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3">
              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="סינון סוג פריט">
                {(
                  [
                    {id: 'all', label: `הכול (${mastery.concepts.length + mastery.traps.length})`},
                    {id: 'concepts', label: `מושגים (${mastery.concepts.length})`},
                    {id: 'traps', label: `מלכודות (${mastery.traps.length})`},
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => setTab(t.id)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      tab === t.id
                        ? 'bg-accent text-white'
                        : 'bg-surface-subtle text-ink-muted hover:text-ink'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Filter className="h-3.5 w-3.5 text-ink-soft" aria-hidden="true" />
                <select
                  aria-label="סינון לפי סטטוס"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  className="rounded-lg border border-line-strong bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink"
                >
                  <option value="all">כל הסטטוסים</option>
                  <option value="weak">חלש / הופעל</option>
                  <option value="progress">בתהליך / טרם תורגל</option>
                  <option value="mastered">נשלט / נמנע</option>
                </select>
                <select
                  aria-label="סינון לפי קומה"
                  value={floorFilter}
                  onChange={(e) =>
                    setFloorFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                  }
                  className="rounded-lg border border-line-strong bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink"
                >
                  <option value="all">כל הקומות (00–10)</option>
                  {mastery.byFloor.map((f) => (
                    <option key={f.floor} value={f.floor}>
                      קומה {String(f.floor).padStart(2, '0')} · {f.titleHe}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* Concepts grid */}
            {showConcepts && (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-base font-bold text-ink">
                    <CheckCircle2 className="h-4 w-4 text-accent" aria-hidden="true" />
                    <span>מושגים ({filteredConcepts.length})</span>
                  </h3>
                </div>

                {filteredConcepts.length === 0 ? (
                  <p className="rounded-xl border border-line bg-surface p-6 text-center text-xs text-ink-muted">
                    אין מושגים התואמים למסננים שנבחרו.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {filteredConcepts.map((entry) => {
                      const badge = conceptStatusBadge(entry.status);
                      return (
                        <article
                          key={entry.concept.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-surface p-4"
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
                                  <span className="font-mono font-bold tabular-nums">
                                    קומה {String(entry.floor).padStart(2, '0')}
                                  </span>
                                  <span>·</span>
                                  <span>{MASTERY_LEVEL_HE[entry.concept.mastery_level]}</span>
                                </div>
                                <h4 className="text-sm font-bold text-ink">
                                  <Ltr>{entry.concept.name_en}</Ltr>
                                </h4>
                              </div>
                              <span
                                className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}
                              >
                                {badge.label}
                              </span>
                            </div>

                            <div className="text-xs leading-relaxed text-ink-muted">
                              <BiDiTextView value={entry.concept.explanation_he} />
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] text-ink-soft tabular-nums">
                                <span>
                                  הרצאות: {entry.tbCompleted}/{entry.tbTotal} · אתגרים:{' '}
                                  {entry.chPassed}/{entry.chTotal}
                                </span>
                                <span className="font-mono font-bold text-ink">
                                  <Ltr>{entry.score}%</Ltr>
                                </span>
                              </div>
                              <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                                <div
                                  className={`h-full ${scoreBarClass(entry.score)}`}
                                  style={{width: `${entry.score}%`}}
                                />
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
                            {entry.teleportLearn && (
                              <button
                                type="button"
                                onClick={() => onTeleport(entry.teleportLearn!)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-accent hover:opacity-90"
                              >
                                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>מסוף הסבר</span>
                              </button>
                            )}
                            {entry.teleportTask && (
                              <button
                                type="button"
                                onClick={() => onTeleport(entry.teleportTask!)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-surface-subtle px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-accent hover:text-accent"
                              >
                                <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>עמדת משימה</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Traps grid */}
            {showTraps && (
              <section className="space-y-3">
                <h3 className="flex items-center gap-2 text-base font-bold text-ink">
                  <ShieldAlert className="h-4 w-4 text-danger" aria-hidden="true" />
                  <span>מלכודות ({filteredTraps.length})</span>
                </h3>

                {filteredTraps.length === 0 ? (
                  <p className="rounded-xl border border-line bg-surface p-6 text-center text-xs text-ink-muted">
                    אין מלכודות התואמות למסננים שנבחרו.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {filteredTraps.map((entry) => {
                      const badge = trapStatusBadge(entry.status);
                      return (
                        <article
                          key={entry.trap.id}
                          className={`flex flex-col justify-between gap-3 rounded-xl border bg-surface p-4 ${
                            entry.triggered ? 'border-danger/40' : 'border-line'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
                                  <span className="font-mono font-bold tabular-nums">
                                    קומה {String(entry.floor).padStart(2, '0')}
                                  </span>
                                  <span>·</span>
                                  <Ltr>{entry.trap.title_en}</Ltr>
                                </div>
                                <h4 className="text-sm font-bold text-ink">
                                  <IsolatedProse text={entry.trap.title_he} />
                                </h4>
                              </div>
                              <span
                                className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}
                              >
                                {badge.label}
                              </span>
                            </div>

                            <div className="rounded-lg border border-line bg-surface-subtle/60 p-2.5 text-xs text-ink-muted">
                              <div className="font-semibold text-ink">טעות נפוצה:</div>
                              <BiDiTextView value={entry.trap.common_mistake} />
                            </div>

                            <div className="text-[11px] text-ink-soft tabular-nums">
                              אתגרי מלכודת שעברו: {entry.chPassed}/{entry.chTotal}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
                            {entry.teleportLearn && (
                              <button
                                type="button"
                                onClick={() => onTeleport(entry.teleportLearn!)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-accent hover:opacity-90"
                              >
                                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>מסוף הסבר</span>
                              </button>
                            )}
                            {entry.teleportChallenge && (
                              <button
                                type="button"
                                onClick={() => onTeleport(entry.teleportChallenge!)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-surface-subtle px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-accent hover:text-accent"
                              >
                                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>תרגול מלכודת</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
