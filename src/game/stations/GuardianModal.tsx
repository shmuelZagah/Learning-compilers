import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  RotateCcw,
  Shield,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import {BiDiTextView, IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {Challenge, Floor, LoadedContent} from '../../content/types';
import {
  gradeChallenge,
  type ChallengeAnswer,
  type GradeResult,
} from '../../graders';
import {ChallengeWidget, createInitialAnswer} from '../../graders/widgets/ChallengeWidget';
import type {SaveState} from '../../state/saveStore';
import {isGuardianCleared, isGuardianUnlocked} from '../locks';
import {useFocusTrap} from '../useFocusTrap';
import {resolveChallengeWeakSpots, type ResolvedWeakSpot} from '../weakSpots';
import {WeakSpotList} from './WeakSpotList';

interface GuardianAttemptSummary {
  results: Record<string, GradeResult>;
  passedAll: boolean;
  weakSpots: ResolvedWeakSpot[];
}

export function GuardianModal({
  floor,
  content,
  save,
  onPassChallenge,
  onFailChallenge,
  onGuardianCleared,
  onJumpToLearn,
  onClose,
}: {
  floor: Floor;
  content: LoadedContent;
  save: SaveState;
  onPassChallenge: (challenge: Challenge, score: number, xpReward: number) => void;
  onFailChallenge: (challenge: Challenge, score: number, weakSpots: ResolvedWeakSpot[]) => void;
  onGuardianCleared: (floorNumber: number) => void;
  onJumpToLearn: (item: ResolvedWeakSpot, openSlide: boolean) => void;
  onClose: () => void;
}) {
  const challenges = useMemo(
    () =>
      floor.guardian.challenge_ids
        .map((id) => content.getChallenge(id))
        .filter((ch): ch is Challenge => Boolean(ch)),
    [content, floor.guardian.challenge_ids],
  );

  const unlocked = isGuardianUnlocked(floor, save);
  const alreadyCleared = isGuardianCleared(floor.floor, save);

  const [stepIndex, setStepIndex] = useState(0);
  const [seedBase, setSeedBase] = useState(211);
  const [answers, setAnswers] = useState<Record<string, ChallengeAnswer>>(() =>
    Object.fromEntries(challenges.map((ch) => [ch.id, createInitialAnswer(ch)])),
  );
  const [summary, setSummary] = useState<GuardianAttemptSummary | null>(null);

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

  const activeChallenge = challenges[stepIndex] ?? null;
  const activeAnswer = activeChallenge
    ? (answers[activeChallenge.id] ?? createInitialAnswer(activeChallenge))
    : '';
  const isLastStep = stepIndex >= challenges.length - 1;

  const finalizeEncounter = (finalAnswers: Record<string, ChallengeAnswer>) => {
    const results: Record<string, GradeResult> = {};
    const allWeakSpots: ResolvedWeakSpot[] = [];
    let passedCount = 0;

    for (const ch of challenges) {
      const ans = finalAnswers[ch.id] ?? createInitialAnswer(ch);
      const res = gradeChallenge(ch, ans);
      results[ch.id] = res;
      if (res.passed) {
        passedCount += 1;
        onPassChallenge(ch, res.score, ch.xp_reward);
      } else {
        const spots = resolveChallengeWeakSpots(ch, content, null);
        allWeakSpots.push(...spots);
        onFailChallenge(ch, res.score, spots);
      }
    }

    const passedAll =
      floor.guardian.pass_rule === 'all'
        ? passedCount === challenges.length
        : passedCount > 0;

    if (passedAll) {
      onGuardianCleared(floor.floor);
    }

    setSummary({
      results,
      passedAll,
      weakSpots: allWeakSpots,
    });
  };

  const handleNextOrFinish = () => {
    if (!activeChallenge) return;
    const nextAnswers = {...answers, [activeChallenge.id]: activeAnswer};
    setAnswers(nextAnswers);
    if (isLastStep) {
      finalizeEncounter(nextAnswers);
    } else {
      setStepIndex((idx) => idx + 1);
    }
  };

  const handleRetryBoss = () => {
    setAnswers(Object.fromEntries(challenges.map((ch) => [ch.id, createInitialAnswer(ch)])));
    setStepIndex(0);
    setSummary(null);
    setSeedBase((prev) => prev + 131);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`שומר קומה ${floor.floor}: ${floor.title_he}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-2 sm:p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-canvas shadow-2xl focus:outline-none"
      >
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-soft">
              <Shield className={`h-4 w-4 ${alreadyCleared ? 'text-ok' : 'text-accent'}`} aria-hidden="true" />
              <span className={alreadyCleared ? 'text-ok' : 'text-accent'}>
                {alreadyCleared ? 'השומר הובס' : `שומר קומה ${String(floor.floor).padStart(2, '0')}`}
              </span>
              <span aria-hidden="true">·</span>
              <span>ללא רמזים</span>
              <span aria-hidden="true">·</span>
              <Ltr>{floor.guardian.pass_rule}</Ltr>
            </div>
            <h2 className="truncate text-lg font-bold text-ink">{floor.title_he}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="סגור אתגר שומר"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line text-ink-muted hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {!unlocked && !alreadyCleared ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-warn/35 bg-warn-soft/50 p-8 text-center">
              <Lock className="h-8 w-8 text-warn" aria-hidden="true" />
              <h3 className="text-base font-bold text-ink">השומר נעול עדיין</h3>
              <p className="max-w-md text-xs leading-relaxed text-ink-muted">
                יש לפתוח ולהשלים את כל חדרי הקומה ({floor.rooms.length} חדרים) לפני ההתמודדות מול שומר הקומה.
              </p>
            </div>
          ) : summary ? (
            /* Summary screen after all 3 boss questions */
            <div className="space-y-4">
              {summary.passedAll ? (
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-ok/40 bg-ok-soft p-6 text-center text-ok">
                  <Trophy className="h-10 w-10" aria-hidden="true" />
                  <h3 className="text-xl font-bold">ניצחון! השומר הובס!</h3>
                  <p className="text-xs opacity-90">
                    המעלית לקומה הבאה נפתחה כעת. כל הכבוד!
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 rounded-2xl border border-danger/40 bg-danger-soft p-5 text-danger">
                  <div className="flex items-center gap-2 text-base font-bold">
                    <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>השומר לא הובס — נדרשת הצלחה בכל {challenges.length} האתגרים</span>
                  </div>
                  <p className="text-xs text-ink-muted">
                    להלן פירוט התוצאות וההסברים לאתגרים שנכשלת בהם. חזור על נקודות התורפה ונסה שוב.
                  </p>
                </div>
              )}

              {/* Per-question results & explanations */}
              <div className="space-y-3">
                {challenges.map((ch, idx) => {
                  const res = summary.results[ch.id];
                  if (!res) return null;
                  return (
                    <div
                      key={ch.id}
                      className={`space-y-2.5 rounded-xl border p-4 ${
                        res.passed
                          ? 'border-ok/35 bg-ok-soft/40'
                          : 'border-danger/35 bg-surface'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-bold text-ink">
                          {res.passed ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
                          )}
                          <span>אתגר {idx + 1}</span>
                          <Ltr className="text-[11px] font-normal text-ink-soft">{ch.id}</Ltr>
                        </div>
                        <span
                          className={`font-mono text-xs font-bold tabular-nums ${
                            res.passed ? 'text-ok' : 'text-danger'
                          }`}
                        >
                          {res.score}%
                        </span>
                      </div>

                      {!res.passed && (
                        <div className="space-y-2 border-t border-line pt-2.5">
                          <div className="text-xs font-semibold text-danger">
                            {res.distractorExplanation
                              ? 'התשובה שבחרת אינה נכונה'
                              : <IsolatedProse text={res.feedbackHe} />}
                          </div>
                          {res.distractorExplanation && (
                            <div className="rounded-lg bg-danger-soft/60 p-3">
                              <BiDiTextView value={res.distractorExplanation} />
                            </div>
                          )}
                          {res.details && res.details.length > 0 && (
                            <ul className="list-disc space-y-1 pr-5 text-xs text-ink">
                              {res.details.map((d, i) => (
                                <li key={i}>
                                  <Ltr>{d}</Ltr>
                                </li>
                              ))}
                            </ul>
                          )}
                          {ch.solution_walkthrough.length > 0 && (
                            <div className="space-y-1.5 rounded-lg border border-line bg-surface-subtle/50 p-3">
                              <div className="text-xs font-bold text-accent">הסבר הפתרון</div>
                              {ch.solution_walkthrough.map((step, sIdx) => (
                                <BiDiTextView key={sIdx} value={step} showTerms={false} />
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!summary.passedAll && (
                <WeakSpotList
                  items={summary.weakSpots}
                  titleHe="נקודות לחיזוק מהקרב מול השומר"
                  onJumpToLearn={onJumpToLearn}
                />
              )}
            </div>
          ) : activeChallenge ? (
            /* Active boss question (NO hints, NO explanations mid-fight) */
            <div className="space-y-4">
              {/* Progress indicator */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-2.5">
                <div className="flex items-center gap-2">
                  {challenges.map((ch, idx) => (
                    <span
                      key={ch.id}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-bold tabular-nums ${
                        idx === stepIndex
                          ? 'bg-accent text-white'
                          : idx < stepIndex
                            ? 'bg-accent-soft text-accent'
                            : 'bg-surface-subtle text-ink-soft'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  ))}
                </div>
                <div className="text-xs font-semibold text-ink-muted">
                  שאלה {stepIndex + 1} מתוך {challenges.length} · ללא רמזים
                </div>
              </div>

              <ChallengeWidget
                challenge={activeChallenge}
                value={activeAnswer}
                onChange={(next) =>
                  setAnswers((prev) => ({...prev, [activeChallenge.id]: next}))
                }
                shuffleSeed={seedBase + stepIndex * 37}
              />
            </div>
          ) : (
            <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-muted">
              לא נמצאו אתגרים עבור שומר קומה זו.
            </p>
          )}
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-line-strong bg-surface-subtle px-4 py-2 text-xs font-semibold text-ink hover:border-accent hover:text-accent"
          >
            {summary?.passedAll ? 'חזור למעלית' : 'צא'}
          </button>

          {summary && !summary.passedAll && (
            <button
              type="button"
              onClick={handleRetryBoss}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-5 py-2 text-xs font-bold text-white hover:bg-accent-hover"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>נסה שוב מול השומר</span>
            </button>
          )}

          {!summary && (unlocked || alreadyCleared) && activeChallenge && (
            <div className="flex items-center gap-2">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIndex((idx) => Math.max(0, idx - 1))}
                  className="cursor-pointer rounded-lg border border-line-strong bg-surface-subtle px-3.5 py-2 text-xs font-semibold text-ink hover:border-accent hover:text-accent"
                >
                  הקודם
                </button>
              )}
              <button
                type="button"
                onClick={handleNextOrFinish}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-5 py-2 text-xs font-bold text-white hover:bg-accent-hover"
              >
                <span>{isLastStep ? 'סיים ושפוט' : 'שמור והמשך'}</span>
                {!isLastStep && <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
