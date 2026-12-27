import {useState} from 'react';
import {CheckCircle2, Circle, ExternalLink, Lock, ShieldCheck, Trophy} from 'lucide-react';
import {getSlidePdfUrl} from '../content/loader';
import type {LoadedContent, TeachingBlock} from '../content/types';
import type {SaveState} from '../state/saveStore';
import {BiDiTextView, IsolatedProse} from './BiDiTextView';
import {ChallengeCard} from './ChallengeCard';
import {LevelCard} from './LevelCard';
import {Ltr} from './Ltr';

type StationTab = 'learn' | 'tasks' | 'door_riddle' | 'workshop' | 'guardian';

const KIND_LABELS: Record<TeachingBlock['kind'], string> = {
  intuition: 'אינטואיציה',
  formal_definition: 'הגדרה פורמלית',
  worked_example: 'דוגמה פתורה',
  algorithm_stepper: 'מעקב אלגוריתם',
  trap_alert: 'התראת מלכודת',
  visual_3d_cue: 'רמז חזותי',
};

function TeachingBlockCard({
  block,
  completed,
  onToggleComplete,
}: {
  block: TeachingBlock;
  completed: boolean;
  onToggleComplete: (id: string) => void;
}) {
  return (
    <article
      className={`rounded-xl border p-5 space-y-4 transition-colors ${
        completed ? 'border-ok/35 bg-ok-soft/20' : 'border-line bg-surface'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
            <span className="font-medium text-ink-muted">{KIND_LABELS[block.kind]}</span>
            <span aria-hidden="true">·</span>
            <Ltr>{block.id}</Ltr>
          </div>
          <h4 className="text-lg font-semibold text-ink">
            <IsolatedProse text={block.title_he} enTerms={block.content.en_terms} />
          </h4>
          <p className="text-xs text-ink-soft">
            <Ltr>{block.title_en}</Ltr>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleComplete(block.id)}
          className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            completed
              ? 'border-ok/40 bg-ok-soft text-ok hover:bg-ok-soft/80'
              : 'border-line-strong bg-surface text-ink hover:bg-surface-subtle'
          }`}
        >
          {completed ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>נלמד</span>
            </>
          ) : (
            <>
              <Circle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>סמן כנלמד</span>
            </>
          )}
        </button>
      </div>

      <BiDiTextView value={block.content} />

      {block.en_definition_box && (
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-ink-soft">הגדרה פורמלית</span>
          <Ltr block className="border-accent/25 bg-accent-soft/30">
            {block.en_definition_box}
          </Ltr>
        </div>
      )}

      {block.worked_steps && block.worked_steps.length > 0 && (
        <div className="space-y-2.5 border-t border-line pt-3">
          <span className="text-xs font-semibold text-ink-soft">צעדי פתרון</span>
          <ol className="space-y-3">
            {block.worked_steps.map((step) => (
              <li key={step.step_num} className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink-muted tabular-nums">
                  <span>שלב {step.step_num}</span>
                </div>
                <Ltr block>{step.state_ltr}</Ltr>
                <BiDiTextView value={step.explanation} showTerms={false} />
              </li>
            ))}
          </ol>
        </div>
      )}

      {block.slide_refs.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3 text-xs text-ink-soft">
          <span>מקורות בשקפים:</span>
          {block.slide_refs.map((ref, idx) => (
            <a
              key={`${ref.file}-${idx}`}
              href={`${getSlidePdfUrl(ref.file)}#page=${ref.pdf_pages[0] ?? 1}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Ltr>{ref.file}</Ltr>
              <span className="tabular-nums">(עמ׳ {ref.pdf_pages.join(', ')})</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ))}
        </div>
      )}
    </article>
  );
}

export function RoomExplorer({
  content,
  save,
  selectedFloor,
  selectedRoomId,
  onSelectFloor,
  onSelectRoom,
  onToggleTeachingBlock,
}: {
  content: LoadedContent;
  save: SaveState;
  selectedFloor: number;
  selectedRoomId: string | null;
  onSelectFloor: (floor: number) => void;
  onSelectRoom: (roomId: string) => void;
  onToggleTeachingBlock: (tbId: string) => void;
}) {
  const [tab, setTab] = useState<StationTab>('learn');

  const isExamFloor = selectedFloor === content.building.exam_floor.floor;
  const floor = isExamFloor ? undefined : content.getFloor(selectedFloor) ?? content.building.floors[0];
  const activeRoom =
    floor && selectedRoomId
      ? floor.rooms.find((r) => r.room_id === selectedRoomId) ?? floor.rooms[0]
      : floor?.rooms[0];

  const allGuardiansCleared = save.clearedGuardians.length >= content.building.floors.length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[270px_minmax(0,1fr)] items-start">
      <aside className="rounded-xl border border-line bg-surface p-3 space-y-1 lg:sticky lg:top-20" aria-label="בחירת קומה">
        <div className="px-2.5 pb-2 pt-1 text-xs font-semibold text-ink-soft">קומות הבניין</div>
        {content.building.floors.map((f) => {
          const active = !isExamFloor && floor?.floor === f.floor;
          return (
            <button
              key={f.topic_id}
              type="button"
              onClick={() => {
                onSelectFloor(f.floor);
                setTab('learn');
              }}
              className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                active
                  ? 'bg-accent-soft font-semibold text-accent'
                  : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
              }`}
            >
              <span className="truncate">{f.place_he}</span>
              <span className="font-mono text-xs tabular-nums shrink-0 opacity-80">
                {String(f.floor).padStart(2, '0')}
              </span>
            </button>
          );
        })}

        <div className="my-2 border-t border-line" />
        <button
          type="button"
          onClick={() => onSelectFloor(content.building.exam_floor.floor)}
          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            isExamFloor
              ? 'bg-accent-soft font-semibold text-accent'
              : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
          }`}
        >
          <span className="truncate">{content.building.exam_floor.place_he}</span>
          <span className="font-mono text-xs tabular-nums shrink-0 opacity-80">
            {content.building.exam_floor.floor}
          </span>
        </button>
      </aside>

      <div className="space-y-6 min-w-0">
        {isExamFloor ? (
          <section className="space-y-6">
            <div className="rounded-xl border border-line bg-surface p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-bold text-ink">{content.building.exam_floor.title_he}</h2>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    allGuardiansCleared ? 'text-ok' : 'text-ink-soft'
                  }`}
                >
                  {allGuardiansCleared ? (
                    <>
                      <Trophy className="h-4 w-4" aria-hidden="true" />
                      <span>פנטהאוז פתוח</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" aria-hidden="true" />
                      <span>נפתח לאחר ניצחון על כל השומרים</span>
                    </>
                  )}
                </span>
              </div>
              <p className="text-xs text-ink-soft">
                תנאי פתיחה: <Ltr>{content.building.exam_floor.requires}</Ltr>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {content.building.exam_floor.wings.map((wing) => (
                <article
                  key={wing.id}
                  className="rounded-xl border border-line bg-surface p-5 space-y-3"
                >
                  <div className="space-y-1">
                    <Ltr className="text-[11px] text-ink-soft">{wing.id}</Ltr>
                    <h3 className="text-lg font-bold text-ink">{wing.title_he}</h3>
                  </div>
                  <p className="text-sm text-ink-muted">{wing.note_he}</p>
                  <div className="border-t border-line pt-3 text-xs text-ink-soft space-y-1 tabular-nums">
                    <div>
                      סוג: <Ltr>{wing.kind}</Ltr>
                    </div>
                    {wing.minutes && <div>משך: {wing.minutes} דקות</div>}
                    {wing.pool && (
                      <div>
                        מאגר שאלות: {wing.pool.length} (נשלפות {wing.draw ?? wing.pool.length})
                      </div>
                    )}
                    {wing.level_ids && <div>שלבים חוזרים: {wing.level_ids.length}</div>}
                    {wing.pass_percent && <div>ציון מעבר: {wing.pass_percent}%</div>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : floor && activeRoom ? (
          <>
            <section className="rounded-xl border border-line bg-surface p-6 space-y-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                  <span className="tabular-nums">קומה {floor.floor}</span>
                  <span aria-hidden="true">·</span>
                  <span>{floor.place_he}</span>
                  <span aria-hidden="true">·</span>
                  <Ltr>{floor.topic_id}</Ltr>
                  <span aria-hidden="true">·</span>
                  <Ltr>{floor.zone_id}</Ltr>
                </div>
                <h2 className="text-2xl font-bold text-ink">
                  <IsolatedProse text={floor.title_he} enTerms={floor.narrative_he.en_terms} />
                </h2>
                <p className="text-xs text-ink-soft">
                  <Ltr>{floor.title_en}</Ltr>
                </p>
              </div>
              <BiDiTextView value={floor.narrative_he} />
            </section>

            <section className="space-y-4">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="חדרים בקומה">
                {floor.rooms.map((rm, idx) => {
                  const isActive = rm.room_id === activeRoom.room_id;
                  return (
                    <button
                      key={rm.room_id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        onSelectRoom(rm.room_id);
                        if (tab === 'guardian') setTab('learn');
                      }}
                      className={`inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        isActive
                          ? 'border-accent bg-accent text-white'
                          : 'border-line bg-surface text-ink hover:bg-surface-subtle'
                      }`}
                    >
                      <span className="font-mono tabular-nums opacity-80">{idx + 1}</span>
                      <Ltr className={isActive ? 'text-white' : 'text-ink'}>{rm.title_he}</Ltr>
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'guardian'}
                  onClick={() => setTab('guardian')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    tab === 'guardian'
                      ? 'border-warn bg-warn text-white'
                      : 'border-warn/30 bg-warn-soft/50 text-warn hover:bg-warn-soft'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>שומר הקומה ({floor.guardian.challenge_ids.length})</span>
                </button>
              </div>

              {tab !== 'guardian' && (
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['learn', `למידה (${activeRoom.stations.learn.length})`],
                        ['tasks', `משימות (${activeRoom.stations.tasks.length})`],
                        ['door_riddle', `חידת דלת (${activeRoom.stations.door_riddle.length})`],
                        ['workshop', `סדנה (${activeRoom.stations.workshop.length})`],
                      ] as const
                    ).map(([stationKey, label]) => (
                      <button
                        key={stationKey}
                        type="button"
                        onClick={() => setTab(stationKey)}
                        className={`cursor-pointer whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                          tab === stationKey
                            ? 'bg-ink text-white'
                            : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="text-xs text-ink-soft tabular-nums">
                    כלל דלת: {activeRoom.door_rule.all_tasks_cleared ? 'כל המשימות' : 'משימות'} +{' '}
                    {activeRoom.door_rule.riddle_min_correct} חידות דלת
                  </div>
                </div>
              )}

              <div className="space-y-4">
                {tab === 'learn' &&
                  activeRoom.stations.learn.map((tbId) => {
                    const tb = content.getTeachingBlock(tbId);
                    if (!tb) return null;
                    return (
                      <TeachingBlockCard
                        key={tb.id}
                        block={tb}
                        completed={save.completedTeachingBlocks.includes(tb.id)}
                        onToggleComplete={onToggleTeachingBlock}
                      />
                    );
                  })}

                {tab === 'tasks' &&
                  activeRoom.stations.tasks.map((lvlId) => {
                    const lvl = content.getLevel(lvlId);
                    if (!lvl) return null;
                    return (
                      <LevelCard
                        key={lvl.id}
                        level={lvl}
                        result={save.levelResults[lvl.id]}
                      />
                    );
                  })}

                {tab === 'door_riddle' &&
                  activeRoom.stations.door_riddle.map((chId) => {
                    const ch = content.getChallenge(chId);
                    if (!ch) return null;
                    return (
                      <ChallengeCard
                        key={ch.id}
                        challenge={ch}
                        attempt={save.challengeAttempts[ch.id]}
                      />
                    );
                  })}

                {tab === 'workshop' &&
                  activeRoom.stations.workshop.map((chId) => {
                    const ch = content.getChallenge(chId);
                    if (!ch) return null;
                    return (
                      <ChallengeCard
                        key={ch.id}
                        challenge={ch}
                        attempt={save.challengeAttempts[ch.id]}
                      />
                    );
                  })}

                {tab === 'guardian' && (
                  <div className="space-y-4">
                    <div className="rounded-lg border border-warn/25 bg-warn-soft/50 px-4 py-3 text-xs text-ink-muted">
                      כלל מעבר שומר הקומה: <Ltr>{floor.guardian.pass_rule}</Ltr> · פותח מעלית לאחר ניצחון.
                    </div>
                    {floor.guardian.challenge_ids.map((chId) => {
                      const ch = content.getChallenge(chId);
                      if (!ch) return null;
                      return (
                        <ChallengeCard
                          key={ch.id}
                          challenge={ch}
                          attempt={save.challengeAttempts[ch.id]}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
