import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  GraduationCap,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {Challenge, ExamWing, GameLevel, LoadedContent} from '../../content/types';
import {ChallengeWidget} from '../../graders/widgets/ChallengeWidget';
import type {ExamAttemptRecord, SaveState} from '../../state/saveStore';
import {
  aggregateRematchScore,
  buildTopicScores,
  computeRemainingSeconds,
  computeRematchLevelMetric,
  computeWeightedFinalScore,
  drawSpeedQuestions,
  formatClockMMSS,
  gradeSpeedQuiz,
  type ExamResultReport,
  type RematchLevelMetric,
} from '../examEngine';
import type {TeleportTarget} from '../mastery';
import {ColorStation} from '../tasks/ColorStation';
import {CutterStation} from '../tasks/CutterStation';
import {RouterStation} from '../tasks/RouterStation';
import {SlotsStation} from '../tasks/SlotsStation';
import {StepsStation} from '../tasks/StepsStation';
import {TableStation} from '../tasks/TableStation';
import {useFocusTrap} from '../useFocusTrap';
import {ExamResultsView} from './ExamResultsView';

type ExamPhase = 'speed' | 'transition' | 'rematch' | 'results';

export function ExamHallModal({
  wing,
  content,
  save,
  reducedMotion = false,
  onRecordExamAttempt,
  onTeleport,
  onClose,
}: {
  wing: ExamWing;
  content: LoadedContent;
  save: SaveState;
  reducedMotion?: boolean;
  onRecordExamAttempt: (record: Omit<ExamAttemptRecord, 'id' | 'timestamp'>) => void;
  onTeleport: (target: TeleportTarget) => void;
  onClose: () => void;
}) {
  const speedWing = useMemo(
    () =>
      wing.id === 'wing.speed'
        ? wing
        : content.building.exam_floor.wings.find((w) => w.id === 'wing.speed') ?? wing,
    [content.building.exam_floor.wings, wing],
  );
  const rematchWing = useMemo(
    () =>
      wing.id === 'wing.rematch'
        ? wing
        : content.building.exam_floor.wings.find((w) => w.id === 'wing.rematch') ?? wing,
    [content.building.exam_floor.wings, wing],
  );

  const [attemptNum, setAttemptNum] = useState(1);
  const [phase, setPhase] = useState<ExamPhase>(() =>
    wing.id === 'wing.rematch' ? 'rematch' : 'speed',
  );
  const [speedSeed, setSpeedSeed] = useState(() => Date.now());
  const [startedAtMs, setStartedAtMs] = useState(() => Date.now());
  const [sectionStartedAtMs, setSectionStartedAtMs] = useState(() => Date.now());

  const speedQuestions = useMemo<Challenge[]>(() => {
    if (wing.id === 'wing.rematch') return [];
    return drawSpeedQuestions(speedWing, content, speedSeed);
  }, [content, speedSeed, speedWing, wing.id]);

  const rematchLevels = useMemo<GameLevel[]>(() => {
    if (wing.id === 'wing.speed') return [];
    const ids = rematchWing.level_ids ?? [];
    return ids
      .map((id) => content.getLevel(id))
      .filter((lvl): lvl is GameLevel => Boolean(lvl));
  }, [content, rematchWing.level_ids, wing.id]);

  const [deskIndex, setDeskIndex] = useState(0);
  const [speedAnswers, setSpeedAnswers] = useState<Record<string, string>>({});
  const [rematchMistakes, setRematchMistakes] = useState<Record<string, number>>({});
  const [rematchCompleted, setRematchCompleted] = useState<Record<string, boolean>>({});
  const [report, setReport] = useState<ExamResultReport | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(() => {
    const mins = wing.id === 'wing.rematch' ? (rematchWing.minutes ?? 60) : (speedWing.minutes ?? 30);
    return mins * 60;
  });

  const submittedRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true);

  const activeDurationMinutes =
    phase === 'rematch' ? (rematchWing.minutes ?? 60) : (speedWing.minutes ?? 30);

  const finalizeExam = useCallback(
    (timedOut: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;

      const elapsedMs = Math.max(0, Date.now() - startedAtMs);
      const speedRes =
        wing.id === 'wing.rematch'
          ? null
          : gradeSpeedQuiz(speedQuestions, speedAnswers, content);

      const rematchMetrics: RematchLevelMetric[] =
        wing.id === 'wing.speed'
          ? []
          : rematchLevels.map((lvl) =>
              computeRematchLevelMetric(
                lvl,
                rematchMistakes[lvl.id] ?? 0,
                Boolean(rematchCompleted[lvl.id]),
                content,
              ),
            );

      const rematchAgg = rematchMetrics.length > 0 ? aggregateRematchScore(rematchMetrics) : null;
      const topicScores = buildTopicScores(speedRes?.results ?? [], rematchMetrics, content);

      const weakConceptSet = new Set<string>(speedRes?.weakConceptIds ?? []);
      const weakTrapSet = new Set<string>(speedRes?.weakTrapIds ?? []);
      for (const m of rematchMetrics) {
        if (!m.completed || m.score < 70) {
          for (const c of content.coverageMatrix.concepts) {
            if (c.subtopic_id === m.level.room) weakConceptSet.add(c.id);
          }
        }
      }

      const typedWingId = (wing.id === 'wing.speed' || wing.id === 'wing.rematch'
        ? wing.id
        : 'wing.final') as ExamResultReport['wingId'];

      let finalScore = 0;
      let passed: boolean | undefined;
      let passPercent: number | undefined;

      if (typedWingId === 'wing.speed') {
        finalScore = speedRes?.score ?? 0;
      } else if (typedWingId === 'wing.rematch') {
        finalScore = rematchAgg?.score ?? 0;
      } else {
        passPercent = wing.pass_percent ?? 70;
        const weighted = computeWeightedFinalScore(
          speedRes?.score ?? 0,
          rematchAgg?.score ?? 0,
          wing.weights,
          passPercent,
        );
        finalScore = weighted.score;
        passed = weighted.passed;
      }

      const nextReport: ExamResultReport = {
        wingId: typedWingId,
        score: finalScore,
        ...(speedRes ? {speedScore: speedRes.score} : {}),
        ...(rematchAgg ? {rematchScore: rematchAgg.score} : {}),
        ...(passed !== undefined ? {passed} : {}),
        ...(passPercent !== undefined ? {passPercent} : {}),
        elapsedMs,
        timedOut,
        speedResults: speedRes?.results ?? [],
        rematchMetrics,
        topicScores,
        weakConceptIds: Array.from(weakConceptSet),
        weakTrapIds: Array.from(weakTrapSet),
      };

      setReport(nextReport);
      setPhase('results');

      onRecordExamAttempt({
        wingId: typedWingId,
        elapsedMs,
        timedOut,
        score: finalScore,
        ...(speedRes ? {speedScore: speedRes.score} : {}),
        ...(rematchAgg ? {rematchScore: rematchAgg.score} : {}),
        ...(passed !== undefined ? {passed} : {}),
        topicScores,
        weakConceptIds: nextReport.weakConceptIds,
        weakTrapIds: nextReport.weakTrapIds,
      });
    },
    [
      content,
      onRecordExamAttempt,
      rematchCompleted,
      rematchLevels,
      rematchMistakes,
      speedAnswers,
      speedQuestions,
      startedAtMs,
      wing.id,
      wing.pass_percent,
      wing.weights,
    ],
  );

  // Live countdown clock ticking every 1s with automatic submission on expiry
  useEffect(() => {
    if (phase !== 'speed' && phase !== 'rematch') return;
    const tick = () => {
      const rem = computeRemainingSeconds(sectionStartedAtMs, activeDurationMinutes, Date.now());
      setRemainingSec(rem);
      if (rem === 0) {
        if (wing.id === 'wing.final' && phase === 'speed') {
          setPhase('transition');
        } else {
          finalizeExam(true);
        }
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [activeDurationMinutes, finalizeExam, phase, sectionStartedAtMs, wing.id]);

  // Escape closes results/transition immediately; asks before closing during active exam
  const [confirmExit, setConfirmExit] = useState(false);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        if (phase === 'results' || phase === 'transition') {
          onClose();
        } else {
          setConfirmExit(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose, phase]);

  const handleRestart = () => {
    submittedRef.current = false;
    setAttemptNum((n) => n + 1);
    setSpeedSeed(Date.now());
    const now = Date.now();
    setStartedAtMs(now);
    setSectionStartedAtMs(now);
    setDeskIndex(0);
    setSpeedAnswers({});
    setRematchMistakes({});
    setRematchCompleted({});
    setReport(null);
    setConfirmExit(false);
    setPhase(wing.id === 'wing.rematch' ? 'rematch' : 'speed');
  };

  const handleStartRematchPart = () => {
    const now = Date.now();
    setSectionStartedAtMs(now);
    setDeskIndex(0);
    setRemainingSec((rematchWing.minutes ?? 60) * 60);
    setPhase('rematch');
  };

  const currentSpeedQ = phase === 'speed' ? speedQuestions[deskIndex] ?? null : null;
  const currentRematchLvl = phase === 'rematch' ? rematchLevels[deskIndex] ?? null : null;
  const answeredSpeedCount = speedQuestions.filter((q) => Boolean(speedAnswers[q.id])).length;
  const completedRematchCount = rematchLevels.filter((l) => Boolean(rematchCompleted[l.id])).length;
  const isLowTime = remainingSec < 300;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`אולם הבחינות: ${wing.title_he}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-2 sm:p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[96vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-canvas shadow-2xl focus:outline-none"
      >
        {/* Invigilator NPC header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-slate-900 px-4 py-3 text-white sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/20 text-sky-300">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                <span className="font-semibold text-sky-300">הבוחן באולם הבחינות</span>
                <span>·</span>
                <span>ללא רמזים</span>
                {wing.id === 'wing.final' && (
                  <>
                    <span>·</span>
                    <span>
                      {phase === 'speed'
                        ? 'חלק א׳: מהירות (40%)'
                        : phase === 'rematch'
                          ? 'חלק ב׳: גומלין (60%)'
                          : phase === 'transition'
                            ? 'מעבר לחלק ב׳'
                            : 'תוצאה משוקללת'}
                    </span>
                  </>
                )}
              </div>
              <h2 className="truncate text-base font-bold sm:text-lg">{wing.title_he}</h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {(phase === 'speed' || phase === 'rematch') && (
              <div
                aria-label="זמן שנותר לבחינה"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm font-bold tabular-nums ${
                  isLowTime
                    ? 'border-red-400/60 bg-red-950/80 text-red-200'
                    : 'border-white/20 bg-slate-800 text-white'
                }`}
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                <Ltr>{formatClockMMSS(remainingSec)}</Ltr>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (phase === 'results' || phase === 'transition') onClose();
                else setConfirmExit(true);
              }}
              aria-label="יציאה מאולם הבחינות"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">יציאה</span>
            </button>
          </div>
        </header>

        {/* Confirm exit banner if active */}
        {confirmExit && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warn/40 bg-warn-soft px-5 py-2.5 text-xs text-ink">
            <span className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-4 w-4 text-warn" aria-hidden="true" />
              לצאת באמצע הבחינה? הניסיון הנוכחי לא יישמר.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-lg bg-danger px-3 py-1 font-semibold text-white"
              >
                כן, צא
              </button>
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="cursor-pointer rounded-lg border border-line-strong bg-surface px-3 py-1 font-semibold text-ink"
              >
                המשך בחינה
              </button>
            </div>
          </div>
        )}

        {/* Exam desks stepper */}
        {(phase === 'speed' || phase === 'rematch') && (
          <nav
            aria-label="שולחנות הבחינה"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2.5 sm:px-6"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {(phase === 'speed' ? speedQuestions : rematchLevels).map((item, idx) => {
                const isActive = idx === deskIndex;
                const done =
                  phase === 'speed'
                    ? Boolean(speedAnswers[item.id])
                    : Boolean(rematchCompleted[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDeskIndex(idx)}
                    aria-label={`שולחן ${idx + 1}${done ? ' (הושלם)' : ''}`}
                    className={`h-8 w-8 cursor-pointer rounded-lg border font-mono text-xs font-bold tabular-nums transition-colors ${
                      isActive
                        ? 'border-accent bg-accent text-white'
                        : done
                          ? 'border-ok/40 bg-ok-soft text-ok'
                          : 'border-line-strong bg-canvas text-ink-muted hover:border-accent/50'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="text-xs font-semibold text-ink-muted tabular-nums">
              {phase === 'speed'
                ? `נענו: ${answeredSpeedCount}/${speedQuestions.length}`
                : `הושלמו: ${completedRematchCount}/${rematchLevels.length}`}
            </div>
          </nav>
        )}

        {/* Main scrollable desk area */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {phase === 'speed' && currentSpeedQ && (
            <div className="mx-auto max-w-3xl space-y-5">
              <div className="flex items-center justify-between text-xs text-ink-soft">
                <span>
                  שולחן {deskIndex + 1} מתוך {speedQuestions.length}
                </span>
                <Ltr>{currentSpeedQ.id}</Ltr>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <ChallengeWidget
                  key={`${attemptNum}-${currentSpeedQ.id}`}
                  challenge={currentSpeedQ}
                  value={speedAnswers[currentSpeedQ.id] ?? ''}
                  onChange={(next) => {
                    if (typeof next === 'string') {
                      setSpeedAnswers((prev) => ({...prev, [currentSpeedQ.id]: next}));
                    }
                  }}
                  shuffleSeed={speedSeed + deskIndex * 19}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={deskIndex === 0}
                  onClick={() => setDeskIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  <span>שאלה קודמת</span>
                </button>

                <div className="flex items-center gap-2">
                  {deskIndex < speedQuestions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setDeskIndex((i) => Math.min(speedQuestions.length - 1, i + 1))}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
                    >
                      <span>שאלה הבאה</span>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => {
                      if (wing.id === 'wing.final') {
                        setPhase('transition');
                      } else {
                        finalizeExam(false);
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-ok px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{wing.id === 'wing.final' ? 'סיים חלק א׳ והמשך לגומלין' : 'הגש בחינה'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {phase === 'transition' && (
            <div className="mx-auto max-w-xl space-y-5 py-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-ok/40 bg-ok-soft text-ok">
                <ShieldCheck className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3 className="text-2xl font-bold text-ink">חלק א׳ (מהירות) הושלם!</h3>
              <p className="text-sm leading-relaxed text-ink-muted">
                ענית על <strong className="text-ink">{answeredSpeedCount}</strong> מתוך{' '}
                <strong className="text-ink">{speedQuestions.length}</strong> שאלות.
                כעת יעלה חלק ב׳: <strong>{rematchLevels.length} משימות גומלין</strong> (משקל 60% מהציון הסופי),
                בזמן של <strong className="text-ink">{rematchWing.minutes ?? 60} דקות</strong> וללא רמזים.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleStartRematchPart}
                  className="cursor-pointer rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white hover:bg-accent-hover"
                >
                  התחל חלק ב׳ (גומלין)
                </button>
                <button
                  type="button"
                  onClick={() => finalizeExam(false)}
                  className="cursor-pointer rounded-xl border border-line-strong bg-surface px-4 py-3 text-xs font-semibold text-ink hover:bg-surface-subtle"
                >
                  הגש עכשיו ללא חלק ב׳
                </button>
              </div>
            </div>
          )}

          {phase === 'rematch' && currentRematchLvl && (
            <div className="mx-auto max-w-4xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/25 bg-accent-soft/50 px-4 py-3 text-xs">
                <div>
                  <span className="font-bold text-accent">
                    משימה {deskIndex + 1}/{rematchLevels.length}:
                  </span>{' '}
                  <IsolatedProse text={currentRematchLvl.title_he} />
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-ink-muted">
                    טעויות: <strong className="text-ink">{rematchMistakes[currentRematchLvl.id] ?? 0}</strong>
                  </span>
                  {rematchCompleted[currentRematchLvl.id] && (
                    <span className="inline-flex items-center gap-1 font-bold text-ok">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      הושלמה
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-line bg-surface p-4 text-sm text-ink">
                <span className="ml-1.5 font-bold text-accent">מטרה:</span>
                <IsolatedProse text={currentRematchLvl.goal_he} />
              </div>

              {rematchCompleted[currentRematchLvl.id] ? (
                <div className="rounded-2xl border border-ok/40 bg-ok-soft p-6 text-center text-sm font-semibold text-ok">
                  המשימה הושלמה בהצלחה! עבור למשימה הבאה או הגש את הבחינה.
                </div>
              ) : (
                <div key={`${attemptNum}-${currentRematchLvl.id}`}>
                  {currentRematchLvl.renderer === 'router' && (
                    <RouterStation
                      level={currentRematchLvl}
                      onMistake={() =>
                        setRematchMistakes((prev) => ({
                          ...prev,
                          [currentRematchLvl.id]: (prev[currentRematchLvl.id] ?? 0) + 1,
                        }))
                      }
                      onComplete={() =>
                        setRematchCompleted((prev) => ({...prev, [currentRematchLvl.id]: true}))
                      }
                      reducedMotion={reducedMotion}
                    />
                  )}
                  {currentRematchLvl.renderer === 'cutter' && (
                    <CutterStation
                      level={currentRematchLvl}
                      onMistake={() =>
                        setRematchMistakes((prev) => ({
                          ...prev,
                          [currentRematchLvl.id]: (prev[currentRematchLvl.id] ?? 0) + 1,
                        }))
                      }
                      onComplete={() =>
                        setRematchCompleted((prev) => ({...prev, [currentRematchLvl.id]: true}))
                      }
                      reducedMotion={reducedMotion}
                    />
                  )}
                  {currentRematchLvl.renderer === 'steps' && (
                    <StepsStation
                      level={currentRematchLvl}
                      onMistake={() =>
                        setRematchMistakes((prev) => ({
                          ...prev,
                          [currentRematchLvl.id]: (prev[currentRematchLvl.id] ?? 0) + 1,
                        }))
                      }
                      onComplete={() =>
                        setRematchCompleted((prev) => ({...prev, [currentRematchLvl.id]: true}))
                      }
                      reducedMotion={reducedMotion}
                    />
                  )}
                  {currentRematchLvl.renderer === 'table' && (
                    <TableStation
                      level={currentRematchLvl}
                      onMistake={() =>
                        setRematchMistakes((prev) => ({
                          ...prev,
                          [currentRematchLvl.id]: (prev[currentRematchLvl.id] ?? 0) + 1,
                        }))
                      }
                      onComplete={() =>
                        setRematchCompleted((prev) => ({...prev, [currentRematchLvl.id]: true}))
                      }
                      reducedMotion={reducedMotion}
                    />
                  )}
                  {currentRematchLvl.renderer === 'slots' && (
                    <SlotsStation
                      level={currentRematchLvl}
                      onMistake={() =>
                        setRematchMistakes((prev) => ({
                          ...prev,
                          [currentRematchLvl.id]: (prev[currentRematchLvl.id] ?? 0) + 1,
                        }))
                      }
                      onComplete={() =>
                        setRematchCompleted((prev) => ({...prev, [currentRematchLvl.id]: true}))
                      }
                      reducedMotion={reducedMotion}
                    />
                  )}
                  {currentRematchLvl.renderer === 'color' && (
                    <ColorStation
                      level={currentRematchLvl}
                      onMistake={() =>
                        setRematchMistakes((prev) => ({
                          ...prev,
                          [currentRematchLvl.id]: (prev[currentRematchLvl.id] ?? 0) + 1,
                        }))
                      }
                      onComplete={() =>
                        setRematchCompleted((prev) => ({...prev, [currentRematchLvl.id]: true}))
                      }
                      reducedMotion={reducedMotion}
                    />
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <button
                  type="button"
                  disabled={deskIndex === 0}
                  onClick={() => setDeskIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  <span>משימה קודמת</span>
                </button>

                <div className="flex items-center gap-2">
                  {deskIndex < rematchLevels.length - 1 && (
                    <button
                      type="button"
                      onClick={() => setDeskIndex((i) => Math.min(rematchLevels.length - 1, i + 1))}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
                    >
                      <span>משימה הבאה</span>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => finalizeExam(false)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-ok px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>הגש בחינה</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {phase === 'results' && report && (
            <ExamResultsView
              report={report}
              content={content}
              save={save}
              onTeleport={onTeleport}
              onRetry={handleRestart}
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}
