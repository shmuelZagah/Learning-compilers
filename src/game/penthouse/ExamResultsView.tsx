import {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  RotateCcw,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Wrench,
  XCircle,
} from 'lucide-react';
import {BiDiTextView, IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {LoadedContent} from '../../content/types';
import type {SaveState} from '../../state/saveStore';
import {
  computeAttemptTrend,
  formatClockMMSS,
  type ExamResultReport,
} from '../examEngine';
import {computeMasteryMap, type TeleportTarget} from '../mastery';

const WING_TITLE_HE: Record<ExamResultReport['wingId'], string> = {
  'wing.speed': 'אגף מהירות (מבחן רב־ברירה)',
  'wing.rematch': 'אגף גומלין (11 משימות השיא)',
  'wing.final': 'מבחן הדמה המלא',
};

function barColor(score: number): string {
  if (score >= 70) return 'bg-ok';
  if (score >= 45) return 'bg-warn';
  return 'bg-danger';
}

export function ExamResultsView({
  report,
  content,
  save,
  onTeleport,
  onRetry,
  onClose,
}: {
  report: ExamResultReport;
  content: LoadedContent;
  save: SaveState;
  onTeleport: (target: TeleportTarget) => void;
  onRetry: () => void;
  onClose: () => void;
}) {
  const mastery = useMemo(() => computeMasteryMap(content, save), [content, save]);
  const trend = useMemo(() => computeAttemptTrend(save.examHistory), [save.examHistory]);
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(
    report.speedResults.find((r) => !r.grade.passed)?.challenge.id ??
      report.speedResults[0]?.challenge.id ??
      null,
  );

  const weakConceptEntries = useMemo(
    () => mastery.concepts.filter((c) => report.weakConceptIds.includes(c.concept.id)),
    [mastery.concepts, report.weakConceptIds],
  );
  const weakTrapEntries = useMemo(
    () => mastery.traps.filter((t) => report.weakTrapIds.includes(t.trap.id)),
    [mastery.traps, report.weakTrapIds],
  );

  // SVG sparkline points for attempt history trend
  const sparkline = useMemo(() => {
    const items = trend.attempts.slice(-10);
    if (items.length === 0) return null;
    const width = 260;
    const height = 64;
    const padX = 12;
    const padY = 10;
    const stepX = items.length > 1 ? (width - padX * 2) / (items.length - 1) : 0;
    const pts = items.map((item, idx) => {
      const x = items.length === 1 ? width / 2 : padX + idx * stepX;
      const y = height - padY - (item.score / 100) * (height - padY * 2);
      return {x, y, score: item.score, wingId: item.wingId};
    });
    const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');
    return {width, height, pts, polyline};
  }, [trend.attempts]);

  const elapsedSeconds = Math.round(report.elapsedMs / 1000);

  return (
    <div className="space-y-6">
      {/* Top verdict banner */}
      <section
        className={`rounded-2xl border-2 p-5 sm:p-6 ${
          report.passed === false
            ? 'border-danger/40 bg-danger-soft/60'
            : report.score >= 70
              ? 'border-ok/40 bg-ok-soft/60'
              : 'border-warn/40 bg-warn-soft/60'
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-muted">
              <Award className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>{WING_TITLE_HE[report.wingId]}</span>
              {report.timedOut && (
                <span className="rounded bg-danger px-1.5 py-0.5 text-[11px] font-bold text-white">
                  הזמן תם — הוגש אוטומטית
                </span>
              )}
            </div>
            <h3 className="text-2xl font-bold text-ink">
              {report.wingId === 'wing.final'
                ? report.passed
                  ? 'עברת את מבחן הדמה!'
                  : `טרם הושג ציון מעבר (${report.passPercent ?? 70}%)`
                : 'תוצאות הבחינה'}
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  זמן: <Ltr>{formatClockMMSS(elapsedSeconds)}</Ltr>
                </span>
              </span>
              {report.speedScore !== undefined && (
                <span>
                  מהירות: <strong className="text-ink"><Ltr>{report.speedScore}%</Ltr></strong>
                </span>
              )}
              {report.rematchScore !== undefined && (
                <span>
                  גומלין: <strong className="text-ink"><Ltr>{report.rematchScore}%</Ltr></strong>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="text-[11px] font-semibold text-ink-soft">ציון סופי</div>
              <div className="font-mono text-4xl font-extrabold tabular-nums text-ink">
                <Ltr>{report.score}%</Ltr>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Readiness & trend row */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="text-xs font-semibold text-ink-soft">מוכנות משוערת למבחן</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-bold tabular-nums text-accent">
              <Ltr>{mastery.readinessPercent}%</Ltr>
            </span>
            <span className="text-xs text-ink-muted tabular-nums">
              שליטה במושגים: {mastery.overallConceptScore}% · מלכודות: {mastery.overallTrapScore}%
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-subtle">
            <div
              className={`h-full ${barColor(mastery.readinessPercent)}`}
              style={{width: `${mastery.readinessPercent}%`}}
            />
          </div>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-soft">
              מגמת ניסיונות ({trend.attempts.length})
            </span>
            <div className="flex items-center gap-2 text-xs tabular-nums">
              <span className="text-ink-muted">
                שיא: <strong className="text-ink"><Ltr>{trend.bestScore}%</Ltr></strong>
              </span>
              {trend.deltaFromPrevious !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 font-bold ${
                    trend.deltaFromPrevious >= 0 ? 'text-ok' : 'text-danger'
                  }`}
                >
                  {trend.deltaFromPrevious >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <Ltr>
                    {trend.deltaFromPrevious >= 0 ? '+' : ''}
                    {trend.deltaFromPrevious}%
                  </Ltr>
                </span>
              )}
            </div>
          </div>
          {sparkline && (
            <div className="mt-2 flex justify-center rounded-lg border border-line bg-surface-subtle/50 p-2">
              <svg
                width={sparkline.width}
                height={sparkline.height}
                viewBox={`0 0 ${sparkline.width} ${sparkline.height}`}
                aria-label="גרף מגמת ציוני הבחינות"
                className="overflow-visible"
              >
                <line
                  x1={0}
                  y1={sparkline.height - 10 - 0.7 * (sparkline.height - 20)}
                  x2={sparkline.width}
                  y2={sparkline.height - 10 - 0.7 * (sparkline.height - 20)}
                  stroke="currentColor"
                  strokeDasharray="4 3"
                  className="text-ok/40"
                />
                {sparkline.pts.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    className="text-accent"
                    points={sparkline.polyline}
                  />
                )}
                {sparkline.pts.map((pt, i) => (
                  <circle
                    key={i}
                    cx={pt.x}
                    cy={pt.y}
                    r={4}
                    className={pt.score >= 70 ? 'fill-ok' : 'fill-warn'}
                  >
                    <title>{`${pt.score}%`}</title>
                  </circle>
                ))}
              </svg>
            </div>
          )}
        </div>
      </section>

      {/* Score per topic */}
      {report.topicScores.length > 0 && (
        <section className="space-y-3 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h4 className="text-sm font-bold text-ink">ציון לפי נושא / קומה</h4>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {report.topicScores.map((ts) => (
              <div key={ts.floor} className="space-y-1 rounded-lg border border-line bg-surface-subtle/40 p-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-ink">
                    <span className="font-mono text-ink-soft tabular-nums">
                      {String(ts.floor).padStart(2, '0')}
                    </span>{' '}
                    · {ts.titleHe}
                  </span>
                  <span className="shrink-0 font-mono font-bold tabular-nums text-ink">
                    <Ltr>{ts.score}%</Ltr>{' '}
                    <span className="text-[11px] font-normal text-ink-soft">
                      ({ts.correct}/{ts.total})
                    </span>
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
                  <div
                    className={`h-full ${barColor(ts.score)}`}
                    style={{width: `${ts.score}%`}}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Weak concepts & traps with teleport links */}
      {(weakConceptEntries.length > 0 || weakTrapEntries.length > 0) && (
        <section className="space-y-3 rounded-xl border border-danger/35 bg-surface p-4 sm:p-5">
          <h4 className="flex items-center gap-2 text-sm font-bold text-danger">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <span>מושגים ומלכודות לחיזוק מהבחינה</span>
          </h4>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {weakConceptEntries.map((entry) => (
              <div
                key={entry.concept.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-subtle/50 p-3"
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-ink-soft">מושג · קומה {String(entry.floor).padStart(2, '0')}</div>
                  <div className="truncate text-xs font-bold text-ink">
                    <Ltr>{entry.concept.name_en}</Ltr>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {entry.teleportLearn && (
                    <button
                      type="button"
                      onClick={() => onTeleport(entry.teleportLearn!)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-accent/35 bg-accent-soft px-2 py-1 text-[11px] font-semibold text-accent"
                    >
                      <BookOpen className="h-3 w-3" aria-hidden="true" />
                      <span>הסבר</span>
                    </button>
                  )}
                  {entry.teleportTask && (
                    <button
                      type="button"
                      onClick={() => onTeleport(entry.teleportTask!)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line-strong bg-surface px-2 py-1 text-[11px] font-semibold text-ink"
                    >
                      <Wrench className="h-3 w-3" aria-hidden="true" />
                      <span>משימה</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
            {weakTrapEntries.map((entry) => (
              <div
                key={entry.trap.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger-soft/40 p-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[11px] text-danger">
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                    <span>מלכודת · קומה {String(entry.floor).padStart(2, '0')}</span>
                  </div>
                  <div className="truncate text-xs font-bold text-ink">
                    <IsolatedProse text={entry.trap.title_he} />
                  </div>
                </div>
                {entry.teleportLearn && (
                  <button
                    type="button"
                    onClick={() => onTeleport(entry.teleportLearn!)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-accent/35 bg-accent-soft px-2 py-1 text-[11px] font-semibold text-accent"
                  >
                    <BookOpen className="h-3 w-3" aria-hidden="true" />
                    <span>הסבר</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Rematch level breakdown */}
      {report.rematchMetrics.length > 0 && (
        <section className="space-y-3 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h4 className="text-sm font-bold text-ink">סיכום משימות הגומלין (דיוק בניסיון ראשון)</h4>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-right text-xs">
              <thead>
                <tr className="border-b border-line text-ink-soft">
                  <th className="py-2 font-semibold">קומה</th>
                  <th className="py-2 font-semibold">משימה</th>
                  <th className="py-2 font-semibold">סטטוס</th>
                  <th className="py-2 font-semibold">טעויות</th>
                  <th className="py-2 font-semibold">ציון</th>
                </tr>
              </thead>
              <tbody>
                {report.rematchMetrics.map((m) => (
                  <tr key={m.level.id} className="border-b border-line/60 last:border-b-0">
                    <td className="py-2 font-mono tabular-nums text-ink-soft">
                      {String(m.floor).padStart(2, '0')}
                    </td>
                    <td className="py-2 font-medium text-ink">
                      <IsolatedProse text={m.level.title_he} />
                    </td>
                    <td className="py-2">
                      {m.completed ? (
                        <span className="font-semibold text-ok">הושלם</span>
                      ) : (
                        <span className="font-semibold text-danger">לא הושלם</span>
                      )}
                    </td>
                    <td className="py-2 font-mono tabular-nums text-ink-muted">{m.mistakes}</td>
                    <td className="py-2 font-mono font-bold tabular-nums text-ink">
                      <Ltr>{m.score}%</Ltr>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Full walkthrough review for Speed quiz questions */}
      {report.speedResults.length > 0 && (
        <section className="space-y-3 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h4 className="text-sm font-bold text-ink">סקירת פתרונות מלאה (שאלות מהירות)</h4>
          <div className="space-y-2">
            {report.speedResults.map((sr, idx) => {
              const isOpen = expandedQuestionId === sr.challenge.id;
              const selectedOpt = sr.challenge.options?.find((o) => o.id === sr.selectedOptionId);
              const correctIds =
                sr.challenge.grading.engine === 'choice_exact'
                  ? sr.challenge.grading.correct_option_ids
                  : [];
              const correctOpts = (sr.challenge.options ?? []).filter((o) =>
                correctIds.includes(o.id),
              );

              return (
                <article
                  key={sr.challenge.id}
                  className={`overflow-hidden rounded-xl border ${
                    sr.grade.passed ? 'border-ok/30' : 'border-danger/35'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedQuestionId(isOpen ? null : sr.challenge.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 bg-surface-subtle/40 px-4 py-3 text-right hover:bg-surface-subtle"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {sr.grade.passed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                      )}
                      <span className="font-mono text-xs font-bold text-ink-soft tabular-nums">
                        #{idx + 1}
                      </span>
                      <span className="truncate text-xs font-semibold text-ink">
                        <IsolatedProse text={sr.challenge.prompt.he} />
                      </span>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="space-y-3 border-t border-line bg-canvas p-4 text-xs">
                      <div className="text-ink">
                        <BiDiTextView value={sr.challenge.prompt} />
                      </div>
                      {sr.challenge.given_artifact_ltr && (
                        <Ltr block className="border-line bg-surface text-xs">
                          {sr.challenge.given_artifact_ltr}
                        </Ltr>
                      )}

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded-lg border border-line bg-surface p-2.5">
                          <div className="mb-1 text-[11px] font-semibold text-ink-soft">התשובה שלך:</div>
                          {selectedOpt ? (
                            <BiDiTextView value={selectedOpt.label} />
                          ) : (
                            <span className="text-ink-soft">לא סומנה תשובה</span>
                          )}
                        </div>
                        <div className="rounded-lg border border-ok/35 bg-ok-soft/50 p-2.5">
                          <div className="mb-1 text-[11px] font-semibold text-ok">תשובה נכונה:</div>
                          {correctOpts.map((co) => (
                            <BiDiTextView key={co.id} value={co.label} />
                          ))}
                        </div>
                      </div>

                      {!sr.grade.passed && sr.grade.distractorExplanation && (
                        <div className="rounded-lg border border-danger/25 bg-danger-soft/40 p-2.5">
                          <div className="mb-1 font-bold text-danger">למה התשובה שנבחרה שגויה:</div>
                          <BiDiTextView value={sr.grade.distractorExplanation} />
                        </div>
                      )}

                      {sr.challenge.solution_walkthrough.length > 0 && (
                        <div className="space-y-1.5 rounded-lg border border-accent/25 bg-accent-soft/40 p-3">
                          <div className="font-bold text-accent">פתרון מלא שלב־אחר־שלב:</div>
                          <ol className="list-decimal space-y-1 pr-5 text-ink">
                            {sr.challenge.solution_walkthrough.map((step, sIdx) => (
                              <li key={sIdx}>
                                <BiDiTextView value={step} />
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Footer actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-surface-subtle"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>ניסיון נוסף</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
        >
          חזרה לפנטהאוז
        </button>
      </div>
    </div>
  );
}
