import {useEffect, useMemo, useRef, useState} from 'react';
import {
  CheckCircle2,
  DoorOpen,
  KeyRound,
  Lock,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import {BiDiTextView} from '../../components/BiDiTextView';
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

export function DoorRiddleModal({
  room,
  content,
  save,
  onPassChallenge,
  onFailChallenge,
  onRoomCleared,
  onJumpToLearn,
  onClose,
  roomNavItems = [],
  onSelectStation,
}: {
  room: Room;
  content: LoadedContent;
  save: SaveState;
  onPassChallenge: (challenge: Challenge, score: number) => void;
  onFailChallenge: (challenge: Challenge, score: number, weakSpots: ResolvedWeakSpot[]) => void;
  onRoomCleared: (roomId: string) => void;
  onJumpToLearn: (item: ResolvedWeakSpot, openSlide: boolean) => void;
  onClose: () => void;
  roomNavItems?: MonitorNavItem[];
  onSelectStation?: (station: StationSpec) => void;
}) {
  const riddles = useMemo(
    () =>
      room.stations.door_riddle
        .map((id) => content.getChallenge(id))
        .filter((ch): ch is Challenge => Boolean(ch)),
    [content, room.stations.door_riddle],
  );

  const [activeIndex, setActiveIndex] = useState(() => {
    const firstUnsolved = riddles.findIndex((ch) => !save.challengeAttempts[ch.id]?.passed);
    return firstUnsolved >= 0 ? firstUnsolved : 0;
  });

  const activeRiddle = riddles[activeIndex] ?? null;

  const [answers, setAnswers] = useState<Record<string, ChallengeAnswer>>(() =>
    Object.fromEntries(riddles.map((ch) => [ch.id, createInitialAnswer(ch)])),
  );
  const [shuffleSeeds, setShuffleSeeds] = useState<Record<string, number>>(() =>
    Object.fromEntries(riddles.map((ch, idx) => [ch.id, (idx + 1) * 101 + 17])),
  );
  const [results, setResults] = useState<Record<string, GradeResult | null>>({});
  const [weakSpotsById, setWeakSpotsById] = useState<Record<string, ResolvedWeakSpot[]>>({});
  const [justSubmittedWrongId, setJustSubmittedWrongId] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true);

  // Capture-phase Escape closes the modal cleanly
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

  const totalTasks = room.stations.tasks.length;
  const tasksClearedCount = room.stations.tasks.filter((lvlId) =>
    Boolean(save.levelResults[lvlId]?.cleared),
  ).length;
  const tasksOk = !room.door_rule.all_tasks_cleared || tasksClearedCount >= totalTasks;

  const riddlesPassedCount = riddles.filter((ch) =>
    Boolean(save.challengeAttempts[ch.id]?.passed),
  ).length;
  const riddlesOk = riddlesPassedCount >= room.door_rule.riddle_min_correct;
  const doorUnlocked = tasksOk && riddlesOk;

  // Auto-mark room cleared whenever both gate conditions are satisfied
  useEffect(() => {
    if (doorUnlocked && !save.clearedRooms.includes(room.room_id)) {
      onRoomCleared(room.room_id);
    }
  }, [doorUnlocked, onRoomCleared, room.room_id, save.clearedRooms]);

  const activeResult = activeRiddle ? (results[activeRiddle.id] ?? null) : null;
  const activeAlreadyPassed = activeRiddle
    ? Boolean(save.challengeAttempts[activeRiddle.id]?.passed)
    : false;
  const activeAnswer = activeRiddle
    ? (answers[activeRiddle.id] ?? createInitialAnswer(activeRiddle))
    : '';
  const activeSeed = activeRiddle ? (shuffleSeeds[activeRiddle.id] ?? 1) : 1;
  const activeWeakSpots = activeRiddle ? (weakSpotsById[activeRiddle.id] ?? []) : [];

  const handleSubmit = () => {
    if (!activeRiddle) return;
    const res = gradeChallenge(activeRiddle, activeAnswer);
    setResults((prev) => ({...prev, [activeRiddle.id]: res}));

    if (res.passed) {
      setJustSubmittedWrongId(null);
      onPassChallenge(activeRiddle, res.score);
    } else {
      const spots = resolveChallengeWeakSpots(activeRiddle, content, room.room_id);
      setWeakSpotsById((prev) => ({...prev, [activeRiddle.id]: spots}));
      setJustSubmittedWrongId(typeof activeAnswer === 'string' ? activeAnswer : null);
      onFailChallenge(activeRiddle, res.score, spots);
    }
  };

  const handleRetryReshuffle = () => {
    if (!activeRiddle) return;
    // Increment seed deterministically so option cards visibly reshuffle on every retry
    setShuffleSeeds((prev) => ({
      ...prev,
      [activeRiddle.id]: (prev[activeRiddle.id] ?? 17) + 97,
    }));
    setAnswers((prev) => ({
      ...prev,
      [activeRiddle.id]: createInitialAnswer(activeRiddle),
    }));
    setResults((prev) => ({...prev, [activeRiddle.id]: null}));
    setJustSubmittedWrongId(null);
  };

  const canSubmit =
    activeRiddle &&
    !activeResult &&
    (typeof activeAnswer === 'string' ? activeAnswer.trim().length > 0 : true);

  return (
    <InWorldMonitorFrame
      roleLabel={doorUnlocked ? 'שער הדלת פתוח!' : 'לוח חידת הדלת'}
      ariaLabel={`לוח חידת דלת: ${room.title_he}`}
      statusColor={doorUnlocked ? 'emerald' : tasksOk ? 'amber' : 'sky'}
      surface="light"
      size="standard"
      monitorCode={room.room_id}
      roomNavItems={roomNavItems}
      onSelectStation={onSelectStation}
      onClose={onClose}
      dialogRef={dialogRef}
    >
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-accent">
              {doorUnlocked ? (
                <DoorOpen className="h-4 w-4 text-ok" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              <span className={doorUnlocked ? 'text-ok' : ''}>
                {doorUnlocked ? 'הדלת נפתחה!' : 'מנעול חידת דלת'}
              </span>
              <span aria-hidden="true">·</span>
              <Ltr className="text-[11px] text-ink-soft">{room.room_id}</Ltr>
            </div>
            <h2 className="truncate text-lg font-bold text-ink">
              <Ltr>{room.title_he}</Ltr>
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="סגור חלון חידת דלת"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line text-ink-muted hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {/* Gate checklist */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div
              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                tasksOk
                  ? 'border-ok/40 bg-ok-soft text-ok'
                  : 'border-line-strong bg-surface text-ink-muted'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {tasksOk ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>משימות החדר הושלמו</span>
              </span>
              <span className="font-mono tabular-nums">
                {tasksClearedCount}/{totalTasks}
              </span>
            </div>

            <div
              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                riddlesOk
                  ? 'border-ok/40 bg-ok-soft text-ok'
                  : 'border-line-strong bg-surface text-ink-muted'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {riddlesOk ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>חידת הדלת נפתרה</span>
              </span>
              <span className="font-mono tabular-nums">
                {riddlesPassedCount}/{room.door_rule.riddle_min_correct}
              </span>
            </div>
          </div>

          {doorUnlocked && (
            <div className="flex flex-col gap-2 rounded-xl border border-ok/40 bg-ok-soft p-4 text-ok sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <DoorOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
                <div className="space-y-0.5">
                  <div className="text-sm font-bold">החדר הושלם והדלת פתוחה!</div>
                  <p className="text-xs opacity-90">
                    כל התנאים התקיימו — אפשר להתקדם לחדר הבא או לשומר הקומה.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-lg bg-ok px-4 py-2 text-xs font-bold text-white hover:opacity-90"
              >
                המשך לקומה
              </button>
            </div>
          )}

          {/* Riddle switcher if multiple */}
          {riddles.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {riddles.map((ch, idx) => {
                const passed = Boolean(save.challengeAttempts[ch.id]?.passed);
                const selected = idx === activeIndex;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      selected
                        ? 'border-accent bg-accent-soft text-accent'
                        : passed
                          ? 'border-ok/40 bg-ok-soft text-ok'
                          : 'border-line bg-surface text-ink-muted hover:border-line-strong'
                    }`}
                  >
                    {passed && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span>חידה {idx + 1}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Active riddle */}
          {activeRiddle ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
                <Ltr className="text-[11px]">{activeRiddle.id}</Ltr>
                {activeAlreadyPassed && (
                  <span className="inline-flex items-center gap-1 rounded bg-ok-soft px-2 py-0.5 font-semibold text-ok">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>נפתרה</span>
                  </span>
                )}
              </div>

              <ChallengeWidget
                challenge={activeRiddle}
                value={activeAnswer}
                onChange={(next) => setAnswers((prev) => ({...prev, [activeRiddle.id]: next}))}
                shuffleSeed={activeSeed}
                disabled={Boolean(activeResult)}
                wrongOptionId={activeResult && !activeResult.passed ? justSubmittedWrongId : null}
                correctOptionId={
                  activeResult && activeResult.passed && typeof activeAnswer === 'string'
                    ? activeAnswer
                    : null
                }
              />

              {/* Feedback */}
              {activeResult && activeResult.passed && (
                <div className="space-y-2 rounded-xl border border-ok/40 bg-ok-soft p-4 text-ink">
                  <div className="flex items-center gap-2 text-sm font-bold text-ok">
                    <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{activeResult.feedbackHe}</span>
                  </div>
                  {!tasksOk && (
                    <p className="text-xs text-ink-muted">
                      נותרו עדיין {totalTasks - tasksClearedCount} משימות בחדר להשלמה כדי לפתוח את הדלת.
                    </p>
                  )}
                </div>
              )}

              {activeResult && !activeResult.passed && (
                <div className="space-y-3">
                  <div className="space-y-2 rounded-xl border border-danger/40 bg-danger-soft p-4">
                    <div className="flex items-center gap-2 text-sm font-bold text-danger">
                      <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>
                        {activeResult.distractorExplanation
                          ? 'התשובה שבחרת אינה נכונה'
                          : activeResult.feedbackHe}
                      </span>
                    </div>
                    {activeResult.distractorExplanation && (
                      <div className="rounded-lg border border-danger/20 bg-surface p-3">
                        <BiDiTextView value={activeResult.distractorExplanation} />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleRetryReshuffle}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-hover"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>נסה שוב (ערבול אפשרויות)</span>
                    </button>
                  </div>

                  <WeakSpotList
                    items={activeWeakSpots}
                    onJumpToLearn={onJumpToLearn}
                  />
                </div>
              )}
            </div>
          ) : (
            <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-muted">
              לא נמצאו חידות דלת עבור חדר זה.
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
            סגור
          </button>

          {activeRiddle && !activeResult && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="cursor-pointer rounded-lg bg-accent px-5 py-2 text-xs font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              בדוק תשובה
            </button>
          )}

          {activeRiddle && activeResult && !activeResult.passed && (
            <button
              type="button"
              onClick={handleRetryReshuffle}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-5 py-2 text-xs font-bold text-white hover:bg-accent-hover"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>נסה שוב</span>
            </button>
          )}
        </footer>
    </InWorldMonitorFrame>
  );
}
