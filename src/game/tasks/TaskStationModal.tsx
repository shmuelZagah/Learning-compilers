import {useCallback, useEffect, useRef, useState} from 'react';
import {AlertTriangle, CheckCircle2, RotateCcw, Star, Wrench, X} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {GameLevel, Room} from '../../content/types';
import type {LevelResult} from '../../state/saveStore';
import {useFocusTrap} from '../useFocusTrap';
import {ColorStation} from './ColorStation';
import {CutterStation} from './CutterStation';
import {computeStars} from './engine';
import {RouterStation} from './RouterStation';
import {SlotsStation} from './SlotsStation';
import {StepsStation} from './StepsStation';
import {TableStation} from './TableStation';
import {InWorldMonitorFrame, type MonitorNavItem} from '../InWorldMonitorFrame';
import type {StationSpec} from '../layout';

const RENDERER_LABELS_HE: Record<GameLevel['renderer'], string> = {
  router: 'מסוע מיון (Router)',
  cutter: 'חותך טוקנים (Lexer)',
  steps: 'מכונת שלבים (Steps)',
  table: 'מעבדת טבלאות (Table)',
  slots: 'עורך השלמת קוד (Slots)',
  color: 'צביעת גרף התנגשויות (Color)',
};

export function TaskStationModal({
  level,
  room,
  previousResult,
  reducedMotion = false,
  onCompleteLevel,
  onClose,
  roomNavItems = [],
  onSelectStation,
}: {
  level: GameLevel;
  room: Room | null;
  previousResult?: LevelResult;
  reducedMotion?: boolean;
  onCompleteLevel: (
    levelId: string,
    payload: {stars: 1 | 2 | 3; mistakes: number; timeMs: number; xpReward: number},
  ) => void;
  onClose: () => void;
  roomNavItems?: MonitorNavItem[];
  onSelectStation?: (station: StationSpec) => void;
}) {
  const [attemptKey, setAttemptKey] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [finished, setFinished] = useState<{
    stars: 1 | 2 | 3;
    mistakes: number;
    timeMs: number;
    xpReward: number;
  } | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true);

  // Reset attempt timer cleanly when level or replay key changes
  useEffect(() => {
    startTimeRef.current = Date.now();
    setMistakes(0);
    setFinished(null);
  }, [level.id, attemptKey]);

  // Capture-phase Escape closes the task modal cleanly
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

  const handleMistake = useCallback(() => {
    setMistakes((prev) => prev + 1);
  }, []);

  const handleComplete = useCallback(() => {
    const elapsed = Math.max(0, Date.now() - startTimeRef.current);
    const stars = computeStars(mistakes);
    const xpReward = 20 + level.difficulty * 10 + stars * 5;
    setFinished({stars, mistakes, timeMs: elapsed, xpReward});
    onCompleteLevel(level.id, {stars, mistakes, timeMs: elapsed, xpReward});
  }, [level.difficulty, level.id, mistakes, onCompleteLevel]);

  const handleReplay = () => {
    setAttemptKey((k) => k + 1);
  };

  return (
    <InWorldMonitorFrame
      roleLabel={`מסוף משימה · ${RENDERER_LABELS_HE[level.renderer]}`}
      ariaLabel={`תחנת משימה: ${level.title_he}`}
      statusColor={finished || previousResult?.cleared ? 'emerald' : 'sky'}
      surface="light"
      size="wide"
      monitorCode={level.id}
      roomNavItems={roomNavItems}
      onSelectStation={onSelectStation}
      onClose={onClose}
      dialogRef={dialogRef}
    >
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2 sm:flex-nowrap sm:px-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-soft">
              <span className="inline-flex items-center gap-1 font-semibold text-accent">
                <Wrench className="h-3 w-3" aria-hidden="true" />
                <span>{RENDERER_LABELS_HE[level.renderer]}</span>
              </span>
              {room && (
                <>
                  <span aria-hidden="true">·</span>
                  <Ltr>{room.title_he}</Ltr>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">קושי {level.difficulty}</span>
            </div>
            <h2 className="truncate text-base font-bold text-ink sm:text-lg">
              <IsolatedProse text={level.title_he} />
            </h2>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {/* Live mistakes counter */}
            <div
              aria-label={`מספר טעויות בניסיון הנוכחי: ${mistakes}`}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold tabular-nums ${
                mistakes === 0
                  ? 'border-ok/30 bg-ok-soft text-ok'
                  : mistakes <= 2
                    ? 'border-warn/30 bg-warn-soft text-warn'
                    : 'border-danger/30 bg-danger-soft text-danger'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>טעויות: {mistakes}</span>
            </div>

            {previousResult?.cleared && (
              <div
                aria-label={`שיא קודם: ${previousResult.stars} מתוך 3 כוכבים`}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800"
              >
                <span>שיא:</span>
                <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                  {[1, 2, 3].map((n) => (
                    <Star
                      key={n}
                      className={`h-3.5 w-3.5 ${
                        n <= previousResult.stars
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-amber-300'
                      }`}
                    />
                  ))}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleReplay}
              aria-label="התחל משימה מחדש"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">שחק שוב</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="סגור תחנת משימה"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line-strong bg-surface px-2 py-1 text-xs font-semibold text-ink hover:bg-surface-subtle sm:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Scrollable body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5">
          <div className="mx-auto max-w-5xl space-y-3">
            {/* Goal banner */}
            <section className="rounded-xl border border-accent/25 bg-accent-soft/60 px-3.5 py-2 text-[13px] leading-snug text-ink">
              <span className="ml-1.5 font-bold text-accent">מטרה:</span>
              <IsolatedProse text={level.goal_he} />
            </section>

            {/* Completion celebration banner */}
            {finished && (
              <section
                role="status"
                aria-label="המשימה הושלמה"
                className="flex flex-col items-center gap-3 rounded-2xl border-2 border-ok/40 bg-ok-soft p-5 text-center sm:flex-row sm:justify-between sm:text-right"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-center gap-2 text-lg font-bold text-ok sm:justify-start">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    <span>כל הכבוד! התחנה הושלמה</span>
                  </div>
                  <p className="text-xs text-ink-muted tabular-nums">
                    טעויות: {finished.mistakes} · זמן: {(finished.timeMs / 1000).toFixed(1)} שניות ·{' '}
                    <Ltr>+{finished.xpReward} XP</Ltr> (בהשלמה ראשונה)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1" aria-label={`זכית ב-${finished.stars} מתוך 3 כוכבים`}>
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-7 w-7 ${
                          n <= finished.stars
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    {finished.stars < 3 && (
                      <button
                        type="button"
                        onClick={handleReplay}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-subtle"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>נסה ל־3 כוכבים</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onClose}
                      className="cursor-pointer rounded-xl bg-ok px-4 py-2 text-xs font-semibold text-white hover:bg-ok/90"
                    >
                      חזרה לחדר
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Renderer switch — keyed by level.id + attemptKey so replay resets cleanly */}
            <div key={`${level.id}-${attemptKey}`}>
              {level.renderer === 'router' && (
                <RouterStation
                  level={level}
                  onMistake={handleMistake}
                  onComplete={handleComplete}
                  reducedMotion={reducedMotion}
                />
              )}
              {level.renderer === 'cutter' && (
                <CutterStation
                  level={level}
                  onMistake={handleMistake}
                  onComplete={handleComplete}
                  reducedMotion={reducedMotion}
                />
              )}
              {level.renderer === 'steps' && (
                <StepsStation
                  level={level}
                  onMistake={handleMistake}
                  onComplete={handleComplete}
                  reducedMotion={reducedMotion}
                />
              )}
              {level.renderer === 'table' && (
                <TableStation
                  level={level}
                  onMistake={handleMistake}
                  onComplete={handleComplete}
                  reducedMotion={reducedMotion}
                />
              )}
              {level.renderer === 'slots' && (
                <SlotsStation
                  level={level}
                  onMistake={handleMistake}
                  onComplete={handleComplete}
                  reducedMotion={reducedMotion}
                />
              )}
              {level.renderer === 'color' && (
                <ColorStation
                  level={level}
                  onMistake={handleMistake}
                  onComplete={handleComplete}
                  reducedMotion={reducedMotion}
                />
              )}
            </div>
          </div>
        </div>
    </InWorldMonitorFrame>
  );
}
