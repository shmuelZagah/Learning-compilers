import {
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  BookMarked,
  BookOpen,
  CheckCircle2,
  DoorClosed,
  ExternalLink,
  FileText,
  KeyRound,
  Lock,
  ScrollText,
  Shield,
  Star,
  Trophy,
  Wrench,
} from 'lucide-react';
import {Ltr} from '../components/Ltr';
import type {Building, Floor} from '../content/types';
import type {SaveState} from '../state/saveStore';
import type {PastExamLink} from './examEngine';
import type {FloorLayout, StationSpec} from './layout';
import {
  getDoorRiddleStatus,
  getGuardianStatus,
  getLearnStatus,
  getTaskStatus,
  isGuardianCleared,
  isGuardianUnlocked,
  isPenthouseUnlocked,
  isRoomCleared,
  isRoomUnlocked,
  type HintTarget,
} from './locks';
import {getFloorTheme} from './themes';

export function FloorPlan2D({
  building,
  floorData,
  layout,
  save,
  hintTarget,
  masterySummary,
  reviewCount = 0,
  pastExams = [],
  onInteractStation,
  onOpenElevator,
  onOpenMasteryWall,
  onOpenReviewRoom,
  onOpenPastExamsWall,
}: {
  building: Building;
  floorData: Floor | null;
  layout: FloorLayout;
  save: SaveState;
  hintTarget: HintTarget | null;
  masterySummary?: {
    conceptCount: number;
    masteredConcepts: number;
    trapCount: number;
    triggeredTraps: number;
    readinessPercent: number;
  };
  reviewCount?: number;
  pastExams?: PastExamLink[];
  onInteractStation: (station: StationSpec) => void;
  onOpenElevator: () => void;
  onOpenMasteryWall?: () => void;
  onOpenReviewRoom?: () => void;
  onOpenPastExamsWall?: () => void;
}) {
  const theme = getFloorTheme(layout.ambientTheme);
  const penthouseUnlocked = layout.isPenthouse && isPenthouseUnlocked(building, save);
  const guardianUnlocked = floorData ? isGuardianUnlocked(floorData, save) : false;
  const guardianCleared = floorData ? isGuardianCleared(floorData.floor, save) : false;
  const guardianStatus = floorData ? getGuardianStatus(floorData, save) : null;

  const getStationMeta = (station: StationSpec) => {
    if (station.kind === 'learn') return getLearnStatus(station.itemIds, save);
    if (station.kind === 'task') return getTaskStatus(station.itemIds[0] ?? '', save);
    if (station.kind === 'door_riddle') {
      return getDoorRiddleStatus(station.itemIds, station.minRequired ?? 1, save);
    }
    if (station.kind === 'workshop') {
      const total = station.itemIds.length;
      const done = station.itemIds.filter((id) => Boolean(save.challengeAttempts[id]?.passed)).length;
      return {
        done,
        total,
        complete: total > 0 && done >= total,
        labelHe: `רשות (${done}/${total})`,
      };
    }
    if (station.kind === 'guardian' && guardianStatus) return guardianStatus;
    return {done: 0, total: 1, complete: false, labelHe: 'פתוח'};
  };

  const getIcon = (kind: StationSpec['kind']) => {
    switch (kind) {
      case 'learn':
        return <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'task':
        return <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'door_riddle':
        return <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'workshop':
        return <BookMarked className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'guardian':
        return <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />;
      case 'exam_wing':
        return <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />;
      default:
        return <ArrowUpDown className="h-4 w-4 shrink-0" aria-hidden="true" />;
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-canvas px-4 pb-24 pt-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Floor architectural sign header */}
        <section
          className="rounded-2xl border border-line bg-surface p-6 shadow-xs"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line-strong font-mono text-lg font-bold tabular-nums text-white"
                style={{backgroundColor: theme.badge2D}}
              >
                {String(layout.floor).padStart(2, '0')}
              </div>
              <div className="space-y-1">
                <h1 className="text-2xl font-bold text-ink">{layout.titleHe}</h1>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                  <span className="font-semibold text-ink">{layout.placeHe}</span>
                  <span aria-hidden="true">·</span>
                  <Ltr>{layout.titleEn}</Ltr>
                  <span aria-hidden="true">·</span>
                  <Ltr>{layout.zoneId}</Ltr>
                  <span aria-hidden="true">·</span>
                  <Ltr>{layout.ambientTheme}</Ltr>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenElevator}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface-subtle px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
            >
              <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
              <span>מעלית הקומות</span>
            </button>
          </div>
        </section>

        {hintTarget && (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-ink">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-accent">היעד הבא המומלץ</span>
              <p className="font-medium text-ink">
                {hintTarget.labelHe} — <span className="text-ink-muted">{hintTarget.reasonHe}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const target = layout.stations.find((s) => s.id === hintTarget.stationId);
                if (target) onInteractStation(target);
              }}
              className="cursor-pointer rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              פתח תחנה
            </button>
          </section>
        )}

        {/* Lobby (Floor 0) Mastery Wall & Review Room */}
        {!layout.isPenthouse && layout.floor === 0 && (onOpenMasteryWall || onOpenReviewRoom) && (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {onOpenMasteryWall && (
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-accent/35 bg-surface p-5">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-accent">
                    <BarChart3 className="h-5 w-5" aria-hidden="true" />
                    <h2 className="text-base font-bold text-ink">קיר מפת השליטה בלובי</h2>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {masterySummary
                      ? `מעקב חי אחר כל ${masterySummary.conceptCount} המושגים (${masterySummary.masteredConcepts} נשלטים) ו-${masterySummary.trapCount} המלכודות (${masterySummary.triggeredTraps} הופעלו). מוכנות משוערת: ${masterySummary.readinessPercent}%.`
                      : 'מעקב חי אחר כל המושגים והמלכודות בקורס עם קפיצה ישירה לחומר.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenMasteryWall}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
                >
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  <span>פתח מפת שליטה</span>
                </button>
              </div>
            )}

            {onOpenReviewRoom && (
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-warn/40 bg-surface p-5">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-warn">
                    <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                    <h2 className="text-base font-bold text-ink">חדר חזרה — נקודות תורפה</h2>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    {reviewCount > 0
                      ? `ממתינים לחזרה ${reviewCount} פריטים (אתגרים שנכשלו, מלכודות שהופעלו ומושגים חלשים) עם ניסיון חוזר בקליק אחד.`
                      : 'רשימה מרוכזת של אתגרים שנכשלו, מלכודות שהופעלו ומושגים בשליטה נמוכה עם שיגור ישיר לחדרים.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenReviewRoom}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-warn/40 bg-warn-soft px-4 py-2 text-xs font-semibold text-warn hover:opacity-90"
                >
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <span>כנס לחדר החזרה ({reviewCount})</span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* Penthouse view */}
        {layout.isPenthouse ? (
          <section className="space-y-5">
            <div
              className={`rounded-2xl border p-5 ${
                penthouseUnlocked
                  ? 'border-ok/30 bg-ok-soft text-ok'
                  : 'border-danger/30 bg-danger-soft text-danger'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold">
                  {penthouseUnlocked ? (
                    <>
                      <Trophy className="h-5 w-5" aria-hidden="true" />
                      <span>פנטהאוז המבחנים פתוח!</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-5 w-5" aria-hidden="true" />
                      <span>
                        נעול עד להבסת כל שומרי הקומות ({save.clearedGuardians.length}/
                        {building.floors.length})
                      </span>
                    </>
                  )}
                </div>
                {save.examHistory.length > 0 && (
                  <span className="rounded-lg border border-current/25 px-2.5 py-1 text-xs font-bold tabular-nums">
                    ניסיונות: {save.examHistory.length} · אחרון:{' '}
                    <Ltr>{save.examHistory[save.examHistory.length - 1]!.score}%</Ltr>
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs opacity-90">
                דרישה: <Ltr>{building.exam_floor.requires}</Ltr>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {layout.stations
                .filter((s) => s.kind === 'exam_wing')
                .map((station) => (
                  <div
                    key={station.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-surface p-5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-ink">
                        {getIcon(station.kind)}
                        <h2 className="text-base font-bold">{station.titleHe}</h2>
                      </div>
                      <p className="text-xs leading-relaxed text-ink-muted">{station.subtitleHe}</p>
                      <Ltr className="inline-block text-[11px] text-ink-soft">{station.id}</Ltr>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInteractStation(station)}
                      disabled={!penthouseUnlocked}
                      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-soft disabled:opacity-60"
                    >
                      {penthouseUnlocked ? 'התחל בחינה' : 'נעול'}
                    </button>
                  </div>
                ))}
            </div>

            {/* Past Exams Reference Wall */}
            {pastExams.length > 0 && (
              <div className="space-y-3 rounded-2xl border border-line bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                      <ScrollText className="h-5 w-5 text-accent" aria-hidden="true" />
                      <span>קיר מבחני העבר (טפסים מקוריים)</span>
                    </h2>
                    <p className="text-xs text-ink-muted">
                      טפסי מבחני העבר האמיתיים של הקורס 151131 ללימוד עצמי (קבצי <Ltr>PDF</Ltr>).
                    </p>
                  </div>
                  {onOpenPastExamsWall && (
                    <button
                      type="button"
                      onClick={onOpenPastExamsWall}
                      className="cursor-pointer rounded-lg border border-accent/35 bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent hover:opacity-90"
                    >
                      תצוגה מלאה
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {pastExams.map((exam) => (
                    <a
                      key={exam.examId}
                      href={exam.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex flex-col justify-between gap-2 rounded-xl border border-line bg-surface-subtle/50 p-3 text-xs transition-colors hover:border-accent"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1 text-[11px] text-ink-soft">
                          <span className="inline-flex items-center gap-1 font-semibold text-accent">
                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{exam.language === 'he' ? 'עברית' : 'אנגלית'}</span>
                          </span>
                          <span className="tabular-nums">{exam.pageCount} עמ׳</span>
                        </div>
                        <div className="font-bold text-ink">{exam.termLabel}</div>
                      </div>
                      <span className="inline-flex items-center gap-1 font-semibold text-accent">
                        <span>פתיחת <Ltr>PDF</Ltr></span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : (
          /* Standard floor corridor: Rooms in order + Guardian gate */
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {layout.rooms.map((roomLayout) => {
                const {room, index} = roomLayout;
                const unlocked = isRoomUnlocked(room, save);
                const cleared = isRoomCleared(room.room_id, save);

                return (
                  <article
                    key={room.room_id}
                    data-room-id={room.room_id}
                    className={`rounded-2xl border bg-surface p-5 transition-colors ${
                      cleared
                        ? 'border-ok/40'
                        : unlocked
                          ? 'border-line-strong'
                          : 'border-line opacity-80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-line pb-3.5">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-ink-soft tabular-nums">
                            חדר {index + 1}
                          </span>
                          <h2 className="text-base font-bold text-ink">
                            <Ltr>{room.title_he}</Ltr>
                          </h2>
                        </div>
                        <Ltr className="block text-[11px] text-ink-soft">{room.room_id}</Ltr>
                      </div>

                      {cleared ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-ok-soft px-2 py-1 text-xs font-semibold text-ok">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>הושלם</span>
                        </span>
                      ) : unlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-2 py-1 text-xs font-semibold text-accent">
                          <DoorClosed className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>פתוח</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-surface-subtle px-2 py-1 text-xs font-semibold text-ink-soft">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>נעול</span>
                        </span>
                      )}
                    </div>

                    {!unlocked && room.enter_requires.length > 0 && (
                      <p className="mt-3 rounded-lg border border-warn/25 bg-warn-soft px-3 py-2 text-xs text-warn">
                        נדרש לנקות קודם:{' '}
                        {room.enter_requires.map((reqId, idx) => (
                          <span key={reqId}>
                            {idx > 0 && ', '}
                            <Ltr>{reqId}</Ltr>
                          </span>
                        ))}
                      </p>
                    )}

                    <div className="mt-4 space-y-2.5">
                      {roomLayout.stations.map((station) => {
                        const status = getStationMeta(station);
                        const isHint = hintTarget?.stationId === station.id;
                        return (
                          <button
                            key={station.id}
                            type="button"
                            onClick={() => onInteractStation(station)}
                            className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-right transition-colors ${
                              isHint
                                ? 'border-accent bg-accent-soft/70 hover:bg-accent-soft'
                                : 'border-line bg-surface-subtle/50 hover:border-line-strong hover:bg-surface-subtle'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className={
                                  status.complete
                                    ? 'text-ok'
                                    : isHint
                                      ? 'text-accent'
                                      : 'text-ink-muted'
                                }
                              >
                                {getIcon(station.kind)}
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-semibold text-ink">
                                    {station.titleHe}
                                  </span>
                                  {station.kind === 'learn' && !status.complete && (
                                    <span className="rounded bg-warn-soft px-1.5 py-0.5 text-[10px] font-semibold text-warn">
                                      לא נצפה
                                    </span>
                                  )}
                                  {!unlocked && (
                                    <span className="text-[11px] font-medium text-ink-soft">
                                      (דלת נעולה)
                                    </span>
                                  )}
                                </div>
                                {station.kind === 'task' ? (
                                  <Ltr className="block truncate text-[11px] text-ink-soft">
                                    {station.subtitleHe}
                                  </Ltr>
                                ) : (
                                  <span className="block truncate text-[11px] text-ink-soft">
                                    {station.subtitleHe}
                                  </span>
                                )}
                              </div>
                            </div>

                            <span
                              className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold tabular-nums ${
                                status.complete ? 'text-ok' : 'text-ink-muted'
                              }`}
                            >
                              {station.kind === 'task' && status.complete && (() => {
                                const stars = save.levelResults[station.itemIds[0] ?? '']?.stars ?? 0;
                                return (
                                  <span className="inline-flex items-center gap-0.5" aria-label={`${stars} מתוך 3 כוכבים`}>
                                    {[1, 2, 3].map((n) => (
                                      <Star
                                        key={n}
                                        className={`h-3 w-3 ${
                                          n <= stars
                                            ? 'fill-amber-400 text-amber-500'
                                            : 'text-slate-300'
                                        }`}
                                        aria-hidden="true"
                                      />
                                    ))}
                                  </span>
                                );
                              })()}
                              <span>{status.labelHe}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Guardian Gate at end of corridor */}
            {layout.guardianStation && guardianStatus && (
              <section
                data-station-id={layout.guardianStation.id}
                className={`flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between ${
                  guardianCleared
                    ? 'border-ok/40 bg-ok-soft/50'
                    : guardianUnlocked
                      ? 'border-accent/40 bg-accent-soft/50'
                      : 'border-line bg-surface'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                      guardianCleared
                        ? 'border-ok/30 bg-ok-soft text-ok'
                        : guardianUnlocked
                          ? 'border-accent/30 bg-accent-soft text-accent'
                          : 'border-line bg-surface-subtle text-ink-soft'
                    }`}
                  >
                    <Shield className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-ink">
                      {layout.guardianStation.titleHe}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {guardianCleared
                        ? 'השומר הובס — המעלית לקומה הבאה פתוחה.'
                        : guardianUnlocked
                          ? 'כל החדרים הושלמו! ניתן להתמודד מול השומר.'
                          : 'נדרש לפתוח את כל חדרי הקומה כדי לשחרר את השומר.'}
                    </p>
                    <Ltr className="block text-[11px] text-ink-soft">
                      {layout.guardianStation.id}
                    </Ltr>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold tabular-nums text-ink-muted">
                    {guardianStatus.labelHe}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInteractStation(layout.guardianStation!)}
                    className="cursor-pointer rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
                  >
                    {guardianCleared ? 'צפה באתגר השומר' : 'אתגר השומר'}
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
