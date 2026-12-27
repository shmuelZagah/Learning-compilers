import {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookMarked,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import {BiDiTextView, IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {Challenge, LoadedContent, Room} from '../../content/types';
import {
  gradeChallenge,
  type ChallengeAnswer,
  type GradeResult,
} from '../../graders';
import {ChallengeWidget, createInitialAnswer} from '../../graders/widgets/ChallengeWidget';
import type {SaveState} from '../../state/saveStore';
import {useFocusTrap} from '../useFocusTrap';
import {resolveChallengeWeakSpots, type ResolvedWeakSpot} from '../weakSpots';
import {WeakSpotList} from './WeakSpotList';
import {InWorldMonitorFrame, type MonitorNavItem} from '../InWorldMonitorFrame';
import type {StationSpec} from '../layout';

const TIER_LABELS_HE: Record<Challenge['tier'], string> = {
  basic: 'בסיסי',
  edge_case: 'מקרה קצה',
  trap: 'מלכודת',
  exam_level: 'רמת מבחן',
};

export function WorkshopModal({
  room,
  content,
  save,
  initialChallengeId,
  onPassChallenge,
  onFailChallenge,
  onJumpToLearn,
  onClose,
  roomNavItems = [],
  onSelectStation,
}: {
  room: Room;
  content: LoadedContent;
  save: SaveState;
  initialChallengeId?: string;
  onPassChallenge: (challenge: Challenge, score: number, xpReward: number) => void;
  onFailChallenge: (challenge: Challenge, score: number, weakSpots: ResolvedWeakSpot[]) => void;
  onJumpToLearn: (item: ResolvedWeakSpot, openSlide: boolean) => void;
  onClose: () => void;
  roomNavItems?: MonitorNavItem[];
  onSelectStation?: (station: StationSpec) => void;
}) {
  const challenges = useMemo(
    () =>
      room.stations.workshop
        .map((id) => content.getChallenge(id))
        .filter((ch): ch is Challenge => Boolean(ch)),
    [content, room.stations.workshop],
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (initialChallengeId && challenges.some((c) => c.id === initialChallengeId)) {
      return initialChallengeId;
    }
    return challenges[0]?.id ?? '';
  });
  const activeChallenge = challenges.find((c) => c.id === selectedId) ?? challenges[0] ?? null;

  const [answers, setAnswers] = useState<Record<string, ChallengeAnswer>>({});
  const [hintsUsedById, setHintsUsedById] = useState<Record<string, number>>({});
  const [resultsById, setResultsById] = useState<Record<string, GradeResult | null>>({});
  const [weakSpotsById, setWeakSpotsById] = useState<Record<string, ResolvedWeakSpot[]>>({});
  const [shuffleSeedById, setShuffleSeedById] = useState<Record<string, number>>({});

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

  const activeId = activeChallenge?.id ?? '';
  const activeAnswer = activeChallenge
    ? (answers[activeId] ?? createInitialAnswer(activeChallenge))
    : '';
  const hintsShown = hintsUsedById[activeId] ?? 0;
  const maxHints = activeChallenge?.hints.length ?? 0;
  const starPoints = Math.max(1, 3 - hintsShown);
  const activeResult = resultsById[activeId] ?? null;
  const activeWeakSpots = weakSpotsById[activeId] ?? [];
  const activeSeed = shuffleSeedById[activeId] ?? 31;
  const activeAttempt = activeId ? save.challengeAttempts[activeId] : undefined;
  const alreadyPassed = Boolean(activeAttempt?.passed);

  const solvedCount = challenges.filter((c) => Boolean(save.challengeAttempts[c.id]?.passed)).length;

  const handleRevealHint = () => {
    if (!activeChallenge || hintsShown >= maxHints) return;
    setHintsUsedById((prev) => ({
      ...prev,
      [activeId]: Math.min(maxHints, (prev[activeId] ?? 0) + 1),
    }));
  };

  const handleSubmit = () => {
    if (!activeChallenge) return;
    const res = gradeChallenge(activeChallenge, activeAnswer);
    setResultsById((prev) => ({...prev, [activeId]: res}));

    if (res.passed) {
      onPassChallenge(activeChallenge, res.score, activeChallenge.xp_reward);
    } else {
      const spots = resolveChallengeWeakSpots(activeChallenge, content, room.room_id);
      setWeakSpotsById((prev) => ({...prev, [activeId]: spots}));
      onFailChallenge(activeChallenge, res.score, spots);
    }
  };

  const handleRetry = () => {
    if (!activeChallenge) return;
    setResultsById((prev) => ({...prev, [activeId]: null}));
    setShuffleSeedById((prev) => ({...prev, [activeId]: (prev[activeId] ?? 31) + 71}));
    if (activeChallenge.grading.engine === 'choice_exact') {
      setAnswers((prev) => ({...prev, [activeId]: ''}));
    }
  };

  return (
    <InWorldMonitorFrame
      roleLabel={`סדנת תרגול · ${solvedCount}/${challenges.length}`}
      ariaLabel={`סדנת תרגול: ${room.title_he}`}
      statusColor={challenges.length > 0 && solvedCount >= challenges.length ? 'emerald' : 'sky'}
      surface="light"
      size="wide"
      monitorCode={room.room_id}
      roomNavItems={roomNavItems}
      onSelectStation={onSelectStation}
      onClose={onClose}
      dialogRef={dialogRef}
    >
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
              <span className="inline-flex items-center gap-1 font-semibold text-accent">
                <BookMarked className="h-4 w-4" aria-hidden="true" />
                <span>סדנת תרגול (רשות)</span>
              </span>
              <span aria-hidden="true">·</span>
              <Ltr>{room.title_he}</Ltr>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-semibold">
                {solvedCount}/{challenges.length} נפתרו
              </span>
            </div>
            <h2 className="text-lg font-bold text-ink">מדף התרגילים של החדר</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="סגור סדנת תרגול"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line text-ink-muted hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Split layout: bookshelf sidebar + active challenge */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Bookshelf list */}
          <aside className="w-full shrink-0 overflow-y-auto border-b border-line bg-surface/60 p-3 md:w-72 md:border-b-0 md:border-l">
            <div className="space-y-2">
              {challenges.map((ch, idx) => {
                const selected = ch.id === activeId;
                const passed = Boolean(save.challengeAttempts[ch.id]?.passed);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedId(ch.id)}
                    className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-xl border p-3 text-right transition-colors ${
                      selected
                        ? 'border-accent bg-accent-soft/70'
                        : passed
                          ? 'border-ok/35 bg-ok-soft/40 hover:border-ok'
                          : 'border-line bg-surface hover:border-line-strong'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-ink">
                        <span className="tabular-nums">תרגיל {idx + 1}</span>
                        <span className="rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                          {TIER_LABELS_HE[ch.tier]}
                        </span>
                      </div>
                      <Ltr className="block max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-left text-[10px] text-ink-soft">
                        {ch.id}
                      </Ltr>
                      <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                        <Ltr>+{ch.xp_reward} XP</Ltr>
                      </div>
                    </div>
                    {passed && (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main challenge pane */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {activeChallenge ? (
              <>
                {/* Meta bar: tier, XP, star-points */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-accent-soft px-2 py-0.5 font-bold text-accent">
                      {TIER_LABELS_HE[activeChallenge.tier]}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-ink-muted">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                      <Ltr>{activeChallenge.xp_reward} XP</Ltr>
                      {alreadyPassed && <span className="text-ok">(הוענק)</span>}
                    </span>
                    <Ltr className="text-[11px] text-ink-soft">{activeChallenge.grading.engine}</Ltr>
                  </div>

                  <div className="flex items-center gap-1" aria-label={`ניקוד כוכבים זמין: ${starPoints} מתוך 3`}>
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-4 w-4 ${
                          n <= starPoints
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>

                {/* Challenge input */}
                <ChallengeWidget
                  challenge={activeChallenge}
                  value={activeAnswer}
                  onChange={(next) => setAnswers((prev) => ({...prev, [activeId]: next}))}
                  shuffleSeed={activeSeed}
                  wrongKeys={activeResult?.wrongKeys}
                  wrongOptionId={
                    activeResult && !activeResult.passed && typeof activeAnswer === 'string'
                      ? activeAnswer
                      : null
                  }
                  correctOptionId={
                    activeResult && activeResult.passed && typeof activeAnswer === 'string'
                      ? activeAnswer
                      : null
                  }
                  disabled={Boolean(activeResult)}
                />

                {/* Progressive hints */}
                {maxHints > 0 && (
                  <div className="space-y-2 rounded-xl border border-line bg-surface p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                        <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden="true" />
                        <span>רמזים מדורגים ({hintsShown}/{maxHints})</span>
                      </span>
                      {hintsShown < maxHints && !activeResult && (
                        <button
                          type="button"
                          onClick={handleRevealHint}
                          className="cursor-pointer rounded-lg border border-amber-400/60 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          חשוף רמז (עלות: כוכב אחד)
                        </button>
                      )}
                    </div>

                    {hintsShown > 0 && (
                      <ol className="space-y-2 border-t border-line pt-2.5">
                        {activeChallenge.hints.slice(0, hintsShown).map((hint, idx) => (
                          <li
                            key={idx}
                            className="rounded-lg bg-amber-50/70 px-3 py-2 text-xs text-ink"
                          >
                            <div className="mb-1 font-bold text-amber-800">רמז {idx + 1}</div>
                            <BiDiTextView value={hint} showTerms={false} />
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}

                {/* Result feedback */}
                {activeResult && (
                  <div className="space-y-3">
                    <div
                      className={`space-y-2 rounded-xl border p-4 ${
                        activeResult.passed
                          ? 'border-ok/40 bg-ok-soft'
                          : 'border-danger/40 bg-danger-soft'
                      }`}
                    >
                      <div
                        className={`flex items-center justify-between gap-2 text-sm font-bold ${
                          activeResult.passed ? 'text-ok' : 'text-danger'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2">
                          {activeResult.passed ? (
                            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                          ) : (
                            <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {!activeResult.passed && activeResult.distractorExplanation
                              ? 'התשובה שבחרת אינה נכונה'
                              : <IsolatedProse text={activeResult.feedbackHe} />}
                          </span>
                        </span>
                        <span className="font-mono tabular-nums">{activeResult.score}%</span>
                      </div>

                      {activeResult.distractorExplanation && (
                        <div className="rounded-lg border border-danger/20 bg-surface p-3">
                          <BiDiTextView value={activeResult.distractorExplanation} />
                        </div>
                      )}

                      {activeResult.details && activeResult.details.length > 0 && (
                        <ul className="list-disc space-y-1 pr-5 text-xs text-ink">
                          {activeResult.details.map((d, i) => (
                            <li key={i}>
                              <Ltr>{d}</Ltr>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Solution walkthrough shown strictly AFTER answering */}
                    {activeChallenge.solution_walkthrough.length > 0 && (
                      <section className="space-y-2.5 rounded-xl border border-accent/30 bg-surface p-4">
                        <h3 className="text-sm font-bold text-ink">פתרון מלא שלב־אחר־שלב</h3>
                        <ol className="space-y-2.5">
                          {activeChallenge.solution_walkthrough.map((step, idx) => (
                            <li
                              key={idx}
                              className="rounded-lg border border-line bg-surface-subtle/50 p-3"
                            >
                              <div className="mb-1 text-xs font-bold text-accent">
                                שלב {idx + 1}
                              </div>
                              <BiDiTextView value={step} />
                            </li>
                          ))}
                        </ol>
                      </section>
                    )}

                    {!activeResult.passed && (
                      <WeakSpotList
                        items={activeWeakSpots}
                        onJumpToLearn={onJumpToLearn}
                      />
                    )}
                  </div>
                )}
              </>
            ) : (
              <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-muted">
                אין תרגילי סדנה נוספים בחדר זה.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-line-strong bg-surface-subtle px-4 py-2 text-xs font-semibold text-ink hover:border-accent hover:text-accent"
          >
            סגור סדנה
          </button>

          {activeChallenge && (
            <div className="flex items-center gap-2">
              {activeResult ? (
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-hover"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>תרגל שוב</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="cursor-pointer rounded-lg bg-accent px-5 py-2 text-xs font-bold text-white hover:bg-accent-hover"
                >
                  בדוק פתרון
                </button>
              )}
            </div>
          )}
        </footer>
    </InWorldMonitorFrame>
  );
}
