import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  RotateCcw,
  ShieldAlert,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import {BiDiTextView, IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {Challenge, LoadedContent} from '../../content/types';
import {
  gradeChallenge,
  type ChallengeAnswer,
  type GradeResult,
} from '../../graders';
import {ChallengeWidget, createInitialAnswer} from '../../graders/widgets/ChallengeWidget';
import type {SaveState} from '../../state/saveStore';
import {
  buildReviewRoomData,
  computeMasteryMap,
  type TeleportTarget,
} from '../mastery';
import {useFocusTrap} from '../useFocusTrap';
import {resolveChallengeWeakSpots, type ResolvedWeakSpot} from '../weakSpots';

type ReviewTab = 'missed' | 'traps' | 'concepts';

export function ReviewRoomModal({
  content,
  save,
  onPassChallenge,
  onFailChallenge,
  onTeleport,
  onOpenMasteryMap,
  onClose,
}: {
  content: LoadedContent;
  save: SaveState;
  onPassChallenge: (challenge: Challenge, score: number, xpReward?: number) => void;
  onFailChallenge: (challenge: Challenge, score: number, weakSpots: ResolvedWeakSpot[]) => void;
  onTeleport: (target: TeleportTarget) => void;
  onOpenMasteryMap?: () => void;
  onClose: () => void;
}) {
  const mastery = useMemo(() => computeMasteryMap(content, save), [content, save]);
  const review = useMemo(
    () => buildReviewRoomData(content, save, mastery),
    [content, save, mastery],
  );

  const [tab, setTab] = useState<ReviewTab>(() => {
    if (review.missedChallenges.length > 0) return 'missed';
    if (review.triggeredTraps.length > 0) return 'traps';
    return 'concepts';
  });

  // Inline retry state for a single missed challenge
  const [retryChallengeId, setRetryChallengeId] = useState<string | null>(null);
  const [retryAnswer, setRetryAnswer] = useState<ChallengeAnswer>('');
  const [retryResult, setRetryResult] = useState<GradeResult | null>(null);
  const [retrySeed, setRetrySeed] = useState(17);

  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        if (retryChallengeId) {
          setRetryChallengeId(null);
          setRetryResult(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose, retryChallengeId]);

  const activeRetryChallenge = retryChallengeId
    ? content.getChallenge(retryChallengeId) ?? null
    : null;

  const startRetry = (ch: Challenge) => {
    setRetryChallengeId(ch.id);
    setRetryAnswer(createInitialAnswer(ch));
    setRetryResult(null);
    setRetrySeed((s) => s + 37);
  };

  const submitRetry = () => {
    if (!activeRetryChallenge) return;
    const res = gradeChallenge(activeRetryChallenge, retryAnswer);
    setRetryResult(res);
    if (res.passed) {
      onPassChallenge(activeRetryChallenge, res.score, activeRetryChallenge.xp_reward);
    } else {
      const spots = resolveChallengeWeakSpots(activeRetryChallenge, content);
      onFailChallenge(activeRetryChallenge, res.score, spots);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="חדר חזרה על נקודות תורפה"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2 sm:p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-canvas shadow-2xl focus:outline-none"
      >
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3.5 sm:px-6">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-warn">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>לובי ראשי · חדר חזרה ממוקד</span>
            </div>
            <h2 className="text-xl font-bold text-ink">חדר נקודות תורפה</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenMasteryMap && (
              <button
                type="button"
                onClick={onOpenMasteryMap}
                className="cursor-pointer rounded-lg border border-accent/35 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent hover:opacity-90"
              >
                מפת שליטה מלאה
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="סגור חדר חזרה"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>סגור</span>
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {activeRetryChallenge ? (
            <div className="mx-auto max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-ink">
                  <RotateCcw className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>ניסיון חוזר:</span>
                  <Ltr className="text-xs text-ink-soft">{activeRetryChallenge.id}</Ltr>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRetryChallengeId(null);
                    setRetryResult(null);
                  }}
                  className="cursor-pointer rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
                >
                  חזרה לרשימה
                </button>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5">
                <ChallengeWidget
                  challenge={activeRetryChallenge}
                  value={retryAnswer}
                  onChange={setRetryAnswer}
                  shuffleSeed={retrySeed}
                  wrongKeys={retryResult && !retryResult.passed ? retryResult.wrongKeys : []}
                  wrongOptionId={
                    retryResult &&
                    !retryResult.passed &&
                    activeRetryChallenge.grading.engine === 'choice_exact' &&
                    typeof retryAnswer === 'string'
                      ? retryAnswer
                      : null
                  }
                  correctOptionId={
                    retryResult?.passed &&
                    activeRetryChallenge.grading.engine === 'choice_exact'
                      ? activeRetryChallenge.grading.correct_option_ids[0] ?? null
                      : null
                  }
                  disabled={Boolean(retryResult?.passed)}
                />

                {retryResult && (
                  <div
                    role="status"
                    className={`mt-4 space-y-2 rounded-xl border p-4 text-sm ${
                      retryResult.passed
                        ? 'border-ok/40 bg-ok-soft text-ok'
                        : 'border-danger/40 bg-danger-soft text-danger'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold">
                      {retryResult.passed ? (
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {retryResult.passed
                          ? 'מצוין! האתגר נפתר וירד מרשימת הטעויות.'
                          : 'עדיין לא מדויק — בדוק את ההסבר ונסה שוב.'}
                      </span>
                    </div>
                    {retryResult.feedbackHe && (
                      <div className="text-xs text-ink">
                        <IsolatedProse text={retryResult.feedbackHe} />
                      </div>
                    )}
                    {retryResult.distractorExplanation && (
                      <div className="rounded-lg border border-danger/20 bg-surface p-2.5 text-xs text-ink">
                        <BiDiTextView value={retryResult.distractorExplanation} />
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {!retryResult?.passed ? (
                    <button
                      type="button"
                      onClick={submitRetry}
                      className="cursor-pointer rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
                    >
                      בדוק תשובה
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRetryChallengeId(null);
                        setRetryResult(null);
                      }}
                      className="cursor-pointer rounded-xl bg-ok px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
                    >
                      סיום וחזרה לרשימה
                    </button>
                  )}
                  {retryResult && !retryResult.passed && (
                    <button
                      type="button"
                      onClick={() => startRetry(activeRetryChallenge)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line-strong bg-surface-subtle px-4 py-2.5 text-xs font-semibold text-ink hover:bg-surface"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>אפס וערבב מחדש</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Section tabs */}
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="קטגוריות בחדר החזרה">
                {(
                  [
                    {
                      id: 'missed',
                      label: `אתגרים שנכשלו (${review.missedChallenges.length})`,
                    },
                    {
                      id: 'traps',
                      label: `מלכודות שהופעלו (${review.triggeredTraps.length})`,
                    },
                    {
                      id: 'concepts',
                      label: `מושגים חלשים (${review.lowMasteryConcepts.length})`,
                    },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => setTab(t.id)}
                    className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      tab === t.id
                        ? 'border-accent bg-accent text-white'
                        : 'border-line-strong bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Missed challenges */}
              {tab === 'missed' && (
                <section className="space-y-3">
                  {review.missedChallenges.length === 0 ? (
                    <div className="rounded-xl border border-ok/30 bg-ok-soft p-6 text-center text-sm text-ok">
                      אין כרגע אתגרים שנכשלו — כל הכבוד!
                    </div>
                  ) : (
                    review.missedChallenges.map((item) => (
                      <article
                        key={item.challenge.id}
                        className="flex flex-col gap-3 rounded-xl border border-danger/35 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-soft">
                            <span className="font-mono font-bold tabular-nums">
                              קומה {String(item.floor).padStart(2, '0')}
                            </span>
                            <span>·</span>
                            <Ltr>{item.challenge.id}</Ltr>
                            <span>·</span>
                            <span className="tabular-nums">ניסיונות: {item.attempts}</span>
                            <span>·</span>
                            <span className="tabular-nums">שיא: {item.bestScore}%</span>
                          </div>
                          <div className="line-clamp-2 text-sm text-ink">
                            <BiDiTextView value={item.challenge.prompt} />
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startRetry(item.challenge)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>נסה שוב</span>
                          </button>
                          {item.teleportLearn && (
                            <button
                              type="button"
                              onClick={() => onTeleport(item.teleportLearn!)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent hover:opacity-90"
                            >
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>מסוף הסבר</span>
                            </button>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </section>
              )}

              {/* Triggered traps */}
              {tab === 'traps' && (
                <section className="space-y-3">
                  {review.triggeredTraps.length === 0 ? (
                    <div className="rounded-xl border border-ok/30 bg-ok-soft p-6 text-center text-sm text-ok">
                      לא הופעלו מלכודות עד כה.
                    </div>
                  ) : (
                    review.triggeredTraps.map((entry) => (
                      <article
                        key={entry.trap.id}
                        className="flex flex-col gap-3 rounded-xl border border-danger/35 bg-surface p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
                              <ShieldAlert className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                              <span className="font-mono font-bold tabular-nums">
                                קומה {String(entry.floor).padStart(2, '0')}
                              </span>
                              <span>·</span>
                              <Ltr>{entry.trap.title_en}</Ltr>
                            </div>
                            <h3 className="text-sm font-bold text-ink">
                              <IsolatedProse text={entry.trap.title_he} />
                            </h3>
                          </div>
                          <span className="rounded-md border border-danger/30 bg-danger-soft px-2 py-0.5 text-[11px] font-bold text-danger">
                            הופעל
                          </span>
                        </div>

                        <div className="rounded-lg border border-line bg-surface-subtle/60 p-3 text-xs text-ink-muted">
                          <BiDiTextView value={entry.trap.correct_reasoning} />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {entry.teleportLearn && (
                            <button
                              type="button"
                              onClick={() => onTeleport(entry.teleportLearn!)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent hover:opacity-90"
                            >
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>מסוף הסבר</span>
                            </button>
                          )}
                          {entry.teleportChallenge && (
                            <button
                              type="button"
                              onClick={() => onTeleport(entry.teleportChallenge!)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-ink hover:border-accent hover:text-accent"
                            >
                              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>סדנת תרגול</span>
                            </button>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </section>
              )}

              {/* Low-mastery concepts */}
              {tab === 'concepts' && (
                <section className="space-y-3">
                  {review.lowMasteryConcepts.length === 0 ? (
                    <div className="rounded-xl border border-ok/30 bg-ok-soft p-6 text-center text-sm text-ok">
                      כל המושגים מעל 60% שליטה!
                    </div>
                  ) : (
                    review.lowMasteryConcepts.map((entry) => (
                      <article
                        key={entry.concept.id}
                        className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-soft">
                            <span className="font-mono font-bold tabular-nums">
                              קומה {String(entry.floor).padStart(2, '0')}
                            </span>
                            <span>·</span>
                            <span className="font-mono font-bold text-danger tabular-nums">
                              <Ltr>{entry.score}%</Ltr>
                            </span>
                            <span>·</span>
                            <span className="tabular-nums">
                              אתגרים: {entry.chPassed}/{entry.chTotal}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-ink">
                            <Ltr>{entry.concept.name_en}</Ltr>
                          </h3>
                          <p className="line-clamp-2 text-xs text-ink-muted">
                            <IsolatedProse text={entry.concept.explanation_he.he} />
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {entry.teleportLearn && (
                            <button
                              type="button"
                              onClick={() => onTeleport(entry.teleportLearn!)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent hover:opacity-90"
                            >
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>מסוף הסבר</span>
                            </button>
                          )}
                          {entry.teleportTask && (
                            <button
                              type="button"
                              onClick={() => onTeleport(entry.teleportTask!)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-ink hover:border-accent hover:text-accent"
                            >
                              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>עמדת משימה</span>
                            </button>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
