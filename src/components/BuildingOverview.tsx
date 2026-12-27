import {ArrowLeft, CheckCircle2, Lock, ShieldCheck, Trophy} from 'lucide-react';
import type {LoadedContent} from '../content/types';
import type {SaveState} from '../state/saveStore';
import {IsolatedProse} from './BiDiTextView';
import {Ltr} from './Ltr';

export function BuildingOverview({
  content,
  save,
  onOpenFloor,
  onOpenExamFloor,
}: {
  content: LoadedContent;
  save: SaveState;
  onOpenFloor: (floorNumber: number, roomId?: string) => void;
  onOpenExamFloor: () => void;
}) {
  const {syllabus, building, counts} = content;
  const completedTbCount = save.completedTeachingBlocks.length;
  const clearedRoomsCount = save.clearedRooms.length;
  const clearedGuardiansCount = save.clearedGuardians.length;
  const allGuardiansCleared = clearedGuardiansCount >= building.floors.length;

  return (
    <div className="space-y-8">
      <section className="border-b border-line pb-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl [text-wrap:balance]">
              {syllabus.course_title_he}
            </h1>
            <p className="text-sm text-ink-muted">
              <Ltr>{syllabus.course_title_en}</Ltr>
              <span className="mx-2 text-ink-soft" aria-hidden="true">
                ·
              </span>
              <span className="tabular-nums">{counts.floors} קומות לימוד + פנטהאוז מבחנים</span>
              <span className="mx-2 text-ink-soft" aria-hidden="true">
                ·
              </span>
              <span className="tabular-nums">
                <Ltr>{save.xp} XP</Ltr>
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenFloor(0)}
            className="inline-flex cursor-pointer items-center gap-2 self-start whitespace-nowrap shrink-0 rounded-lg border border-line-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span>כניסה לקומה 0</span>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <dl className="mt-7 grid grid-cols-2 gap-6 border-t border-line pt-6 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <dt className="text-xs font-medium text-ink-soft">בלוקי הוראה</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {counts.teachingBlocks}
            </dd>
            <dd className="mt-0.5 text-xs tabular-nums text-ink-muted">
              הושלמו: {completedTbCount}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-soft">אתגרים</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {counts.challenges}
            </dd>
            <dd className="mt-0.5 text-xs tabular-nums text-ink-muted">
              נוסו: {Object.keys(save.challengeAttempts).length}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-soft">שלבי משחק</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {counts.gameLevels}
            </dd>
            <dd className="mt-0.5 text-xs tabular-nums text-ink-muted">
              נוקו: {Object.values(save.levelResults).filter((r) => r.cleared).length}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-soft">חדרים</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {counts.rooms}
            </dd>
            <dd className="mt-0.5 text-xs tabular-nums text-ink-muted">
              נפתחו: {clearedRoomsCount}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-soft">מושגי סילבוס</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {counts.concepts}
            </dd>
            <dd className="mt-0.5 text-xs tabular-nums text-ink-muted">
              פערים: {counts.missingSlideItems}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-soft">מלכודות מבחן</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {counts.traps}
            </dd>
            <dd className="mt-0.5 text-xs tabular-nums text-ink-muted">
              שומרים: {clearedGuardiansCount}/{counts.floors}
            </dd>
          </div>
        </dl>
      </section>

      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-bold text-ink">קומות הבניין</h2>
          <span className="text-xs text-ink-soft tabular-nums">
            <Ltr>00-intro</Ltr> עד <Ltr>10-memory-oop</Ltr> · לפי סדר <Ltr>content_manifest.json</Ltr>
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-line bg-surface divide-y divide-line">
          {building.floors.map((floor) => {
            const pack = content.getPack(floor.topic_id);
            const tbCount =
              pack?.subtopic_modules.reduce((acc, m) => acc + m.teaching_module.length, 0) ?? 0;
            const chCount =
              (pack?.subtopic_modules.reduce((acc, m) => acc + m.challenges.length, 0) ?? 0) +
              (pack?.topic_exam_simulation.length ?? 0);
            const levelCount = floor.rooms.reduce((acc, r) => acc + r.stations.tasks.length, 0);
            const floorDone = save.clearedGuardians.includes(floor.floor);
            const tbDone = pack
              ? pack.subtopic_modules.reduce(
                  (acc, m) =>
                    acc +
                    m.teaching_module.filter((tb) => save.completedTeachingBlocks.includes(tb.id))
                      .length,
                  0,
                )
              : 0;

            return (
              <div
                key={floor.topic_id}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-surface-subtle/60 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-subtle font-mono text-sm font-semibold tabular-nums text-ink">
                    {String(floor.floor).padStart(2, '0')}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <button
                        type="button"
                        onClick={() => onOpenFloor(floor.floor)}
                        className="cursor-pointer text-right text-base font-semibold text-ink hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        <IsolatedProse text={floor.title_he} enTerms={floor.narrative_he.en_terms} />
                      </button>
                      {floorDone && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-ok">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>שומר הושלם</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-soft">
                      <span>{floor.place_he}</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <Ltr>{floor.title_en}</Ltr>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <Ltr>{floor.topic_id}</Ltr>
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-6 sm:justify-end shrink-0">
                  <div className="flex items-center gap-4 text-xs text-ink-muted tabular-nums">
                    <span>{floor.rooms.length} חדרים</span>
                    <span>
                      {tbDone}/{tbCount} הוראה
                    </span>
                    <span>{levelCount} משימות</span>
                    <span>{chCount} אתגרים</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenFloor(floor.floor)}
                    className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span>פתח קומה</span>
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}

          <div className="flex flex-col gap-3 bg-surface-subtle/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent-soft font-mono text-sm font-semibold tabular-nums text-accent">
                {building.exam_floor.floor}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenExamFloor}
                    className="cursor-pointer text-right text-base font-semibold text-ink hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {building.exam_floor.title_he}
                  </button>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      allGuardiansCleared ? 'text-ok' : 'text-ink-soft'
                    }`}
                  >
                    {allGuardiansCleared ? (
                      <>
                        <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>פתוח</span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>דורש השלמת כל השומרים</span>
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs text-ink-soft">
                  <span>{building.exam_floor.place_he}</span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="tabular-nums">{building.exam_floor.wings.length} אגפים</span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    <Ltr>{building.exam_floor.requires}</Ltr>
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenExamFloor}
              className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-accent/40 bg-surface px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span>עיון באגפים</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
