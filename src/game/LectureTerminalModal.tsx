import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Circle,
  Film,
  Layers,
  SkipForward,
  X,
} from 'lucide-react';
import {Ltr} from '../components/Ltr';
import type {Room, SlideRef, TeachingBlock} from '../content/types';
import type {SaveState} from '../state/saveStore';
import {buildLessonVideoForRoom, hasBespokeLessonVideo} from './lessons/floor00Videos';
import {LessonVideoPlayer} from './lessons/LessonVideoPlayer';
import {SlidePdfPanel} from './SlidePdfPanel';
import {TeachingBlockBody} from './TeachingBlockBody';
import {buildGlossaryEntriesForBlock} from './terminalUtils';
import {useFocusTrap} from './useFocusTrap';
import {InWorldMonitorFrame, type MonitorNavItem} from './InWorldMonitorFrame';
import type {StationSpec} from './layout';

export function LectureTerminalModal({
  room,
  blocks,
  save,
  initialBlockId,
  initialSlide,
  onCompleteBlock,
  onRecordGlossaryTerms,
  onToggleSkipLearn,
  onOpenGlossary,
  onClose,
  suspended = false,
  reducedMotion = false,
  roomNavItems = [],
  onSelectStation,
}: {
  room: Room;
  blocks: TeachingBlock[];
  save: SaveState;
  initialBlockId?: string;
  initialSlide?: {ref: SlideRef; page: number} | null;
  onCompleteBlock: (blockId: string) => void;
  onRecordGlossaryTerms: (
    entries: ReturnType<typeof buildGlossaryEntriesForBlock>,
  ) => void;
  onToggleSkipLearn: (roomId: string, skipped: boolean) => void;
  onOpenGlossary: () => void;
  onClose: () => void;
  suspended?: boolean;
  reducedMotion?: boolean;
  roomNavItems?: MonitorNavItem[];
  onSelectStation?: (station: StationSpec) => void;
}) {
  const [mode, setMode] = useState<'video' | 'cards'>(() => {
    if (initialBlockId || initialSlide) return 'cards';
    return hasBespokeLessonVideo(room.room_id) ? 'video' : 'cards';
  });
  const [blockIndex, setBlockIndex] = useState(() => {
    if (!initialBlockId) return 0;
    const found = blocks.findIndex((b) => b.id === initialBlockId);
    return found >= 0 ? found : 0;
  });
  const [stepByBlock, setStepByBlock] = useState<Record<string, number>>({});
  const [activeSlide, setActiveSlide] = useState<{ref: SlideRef; page: number} | null>(
    initialSlide ?? null,
  );
  const [needsScrollHint, setNeedsScrollHint] = useState(false);

  const lessonVideo = useMemo(
    () => buildLessonVideoForRoom(room, blocks),
    [room, blocks],
  );

  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true, suspended);

  const activeBlock = blocks[blockIndex] ?? null;
  const skipped = save.skippedLearnRooms.includes(room.room_id);
  const completedCount = blocks.filter((b) =>
    save.completedTeachingBlocks.includes(b.id),
  ).length;

  const currentStep = activeBlock ? (stepByBlock[activeBlock.id] ?? 0) : 0;
  const hasSteps = Boolean(activeBlock?.worked_steps && activeBlock.worked_steps.length > 0);
  const isCompleted = activeBlock
    ? save.completedTeachingBlocks.includes(activeBlock.id)
    : false;

  // Collect en_terms into Recall Glossary whenever the player opens/switches to a block
  useEffect(() => {
    if (!activeBlock) return;
    const entries = buildGlossaryEntriesForBlock(activeBlock, room.room_id);
    if (entries.length > 0) {
      onRecordGlossaryTerms(entries);
    }
  }, [activeBlock, room.room_id, onRecordGlossaryTerms]);

  // Reset scroll to top and detect whether card requires scrolling
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = 0;
    const checkOverflow = () => {
      setNeedsScrollHint(el.scrollHeight > el.clientHeight + 20);
    };
    const raf = window.requestAnimationFrame(checkOverflow);
    return () => window.cancelAnimationFrame(raf);
  }, [blockIndex, activeSlide]);

  // Mark block with worked_steps complete only once the player reaches the last step
  const handleStepChange = useCallback(
    (nextStep: number) => {
      if (!activeBlock) return;
      const steps = activeBlock.worked_steps ?? [];
      const clamped = Math.max(0, Math.min(Math.max(0, steps.length - 1), nextStep));
      setStepByBlock((prev) => ({...prev, [activeBlock.id]: clamped}));
      if (steps.length > 0 && clamped === steps.length - 1) {
        onCompleteBlock(activeBlock.id);
      }
    },
    [activeBlock, onCompleteBlock],
  );

  // Mark block without worked_steps complete when scrolled to the bottom
  const handleScroll = useCallback(() => {
    if (!activeBlock || hasSteps || isCompleted) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 28;
    if (atBottom && el.scrollHeight > el.clientHeight + 20) {
      onCompleteBlock(activeBlock.id);
    }
  }, [activeBlock, hasSteps, isCompleted, onCompleteBlock]);

  const handleClose = useCallback(() => {
    if (activeSlide) {
      setActiveSlide(null);
    } else {
      onClose();
    }
  }, [activeSlide, onClose]);

  // Keyboard navigation inside terminal overlay (RTL: ArrowRight=prev, ArrowLeft=next)
  useEffect(() => {
    if (suspended) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        handleClose();
      } else if (e.key === 'ArrowLeft' && blockIndex < blocks.length - 1) {
        setBlockIndex((i) => Math.min(blocks.length - 1, i + 1));
      } else if (e.key === 'ArrowRight' && blockIndex > 0) {
        setBlockIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [blocks.length, blockIndex, handleClose, suspended]);

  const handleOpenSlideRef = useCallback((ref: SlideRef) => {
    setActiveSlide({ref, page: ref.pdf_pages[0] ?? 1});
  }, []);

  const handleMarkReadAndAdvance = () => {
    if (activeBlock && !hasSteps && !isCompleted) {
      onCompleteBlock(activeBlock.id);
    }
    if (blockIndex < blocks.length - 1) {
      setBlockIndex((i) => i + 1);
    }
  };

  const isVideo = mode === 'video';
  const allDone = blocks.length > 0 && completedCount === blocks.length;

  return (
    <InWorldMonitorFrame
      roleLabel={`מסך הרצאה · ${completedCount}/${blocks.length}`}
      ariaLabel={`מסוף הרצאה של חדר ${room.title_he}`}
      statusColor={allDone ? 'emerald' : 'sky'}
      surface={isVideo ? 'dark' : 'light'}
      size="wide"
      monitorCode={room.room_id}
      roomNavItems={roomNavItems}
      onSelectStation={onSelectStation}
      onClose={onClose}
      dialogRef={dialogRef}
    >
      {/* Inner terminal toolbar */}
      <header
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-1.5 sm:px-5 ${
          isVideo
            ? 'border-slate-800 bg-slate-900/70 text-slate-100'
            : 'border-line bg-surface text-ink'
        }`}
      >
        <div className="min-w-0 flex items-center gap-2">
          <h2 className="truncate text-sm font-bold sm:text-base">
            <Ltr>{room.title_he}</Ltr>
          </h2>
          {!isCompleted && skipped && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
              דולג (טרם הושלם)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode switcher inside monitor */}
          <div
            role="tablist"
            aria-label="אופן הלמידה"
            className={`inline-flex items-center gap-0.5 rounded-lg border p-0.5 ${
              isVideo
                ? 'border-slate-700 bg-slate-950'
                : 'border-line-strong bg-surface-subtle'
            }`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'video'}
              onClick={() => {
                setActiveSlide(null);
                setMode('video');
              }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                mode === 'video'
                  ? 'bg-sky-500 text-slate-950'
                  : isVideo
                    ? 'text-slate-300 hover:text-white'
                    : 'text-ink hover:bg-canvas'
              }`}
            >
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              <span>סרטון הסבר</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'cards'}
              onClick={() => setMode('cards')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                mode === 'cards'
                  ? 'bg-accent text-white'
                  : isVideo
                    ? 'text-slate-300 hover:text-white'
                    : 'text-ink hover:bg-canvas'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>כרטיסיות ושקפים</span>
            </button>
          </div>

          <label
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
              isVideo
                ? 'border-slate-700 bg-slate-900 text-slate-200'
                : 'border-line-strong bg-surface-subtle text-ink'
            }`}
          >
            <SkipForward className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
            <span>דלג</span>
            <input
              type="checkbox"
              checked={skipped}
              onChange={(e) => onToggleSkipLearn(room.room_id, e.target.checked)}
              aria-label="דלג על הלמידה בחדר זה ללומדים חוזרים"
              className="h-3.5 w-3.5 cursor-pointer accent-sky-500"
            />
          </label>

          <button
            type="button"
            onClick={onOpenGlossary}
            aria-label="פתח מילון מושגים"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
              isVideo
                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                : 'border-line-strong bg-surface text-ink hover:bg-surface-subtle'
            }`}
          >
            <BookMarked className={`h-3.5 w-3.5 ${isVideo ? 'text-sky-300' : 'text-accent'}`} aria-hidden="true" />
            <span className="hidden sm:inline">מילון ({save.glossaryEntries.length})</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="סגור מסוף הרצאה"
            className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold sm:hidden ${
              isVideo
                ? 'border-slate-700 bg-slate-900 text-slate-200'
                : 'border-line-strong bg-surface text-ink'
            }`}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

        {mode === 'video' ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5 sm:px-5 sm:py-3">
            <LessonVideoPlayer
              video={lessonVideo}
              reducedMotion={reducedMotion}
              allBlocksCompleted={blocks.length > 0 && completedCount === blocks.length}
              onMarkAllCompleted={() => {
                for (const b of blocks) {
                  const entries = buildGlossaryEntriesForBlock(b, room.room_id);
                  if (entries.length > 0) onRecordGlossaryTerms(entries);
                  if (!save.completedTeachingBlocks.includes(b.id)) {
                    onCompleteBlock(b.id);
                  }
                }
              }}
              onSwitchToCards={() => setMode('cards')}
            />
          </div>
        ) : (
        <>

        {/* Block tabs */}
        <nav
          aria-label="כרטיסיות למידה בחדר"
          className="flex items-center gap-2 overflow-x-auto border-b border-line bg-surface-subtle px-4 py-2 sm:px-6"
        >
          {blocks.map((block, idx) => {
            const done = save.completedTeachingBlocks.includes(block.id);
            const active = idx === blockIndex;
            return (
              <button
                key={block.id}
                type="button"
                onClick={() => setBlockIndex(idx)}
                aria-current={active ? 'page' : undefined}
                aria-label={`כרטיסיה ${idx + 1}: ${block.title_he}${done ? ' (הושלמה)' : ''}`}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  active
                    ? 'border-accent bg-accent text-white'
                    : done
                      ? 'border-ok/35 bg-ok-soft text-ok hover:bg-ok-soft/80'
                      : 'border-line-strong bg-surface text-ink hover:bg-canvas'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
                )}
                <span className="font-mono tabular-nums">{idx + 1}</span>
                <span className="max-w-[180px] truncate">{block.title_he}</span>
              </button>
            );
          })}
        </nav>

        {/* Main split body: card viewer + optional offline PDF slide panel */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-8 sm:py-6"
          >
            <div className="mx-auto max-w-3xl space-y-4">
              {activeBlock ? (
                <>
                  <TeachingBlockBody
                    block={activeBlock}
                    stepIndex={currentStep}
                    onStepChange={handleStepChange}
                    onOpenSlideRef={handleOpenSlideRef}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-xs">
                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-ok">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>כרטיסייה זו הושלמה ונשמרה</span>
                      </span>
                    ) : hasSteps ? (
                      <span className="text-ink-muted">
                        התקדם לשלב האחרון בדוגמה הפתורה כדי לסמן כרטיסייה זו כהושלמה.
                      </span>
                    ) : needsScrollHint ? (
                      <span className="text-ink-muted">
                        גלול לסוף הכרטיסייה כדי לסמן אותה כהושלמה.
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onCompleteBlock(activeBlock.id)}
                        className="cursor-pointer rounded-lg border border-ok/40 bg-ok-soft px-3 py-1.5 font-semibold text-ok hover:bg-ok-soft/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        סיימתי לקרוא כרטיסייה זו
                      </button>
                    )}

                    <span className="font-mono text-ink-soft tabular-nums">
                      {blockIndex + 1}/{blocks.length}
                    </span>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-line bg-surface p-8 text-center text-sm text-ink-muted">
                  אין בלוקי הוראה רשומים לחדר זה.
                </div>
              )}
            </div>
          </div>

          {activeSlide && (
            <SlidePdfPanel
              slideRef={activeSlide.ref}
              activePage={activeSlide.page}
              onSelectPage={(page) =>
                setActiveSlide((prev) => (prev ? {...prev, page} : null))
              }
              onClose={() => setActiveSlide(null)}
            />
          )}
        </div>

        {/* Footer card navigation */}
        <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3 sm:px-6">
          <button
            type="button"
            disabled={blockIndex <= 0}
            onClick={() => setBlockIndex((i) => Math.max(0, i - 1))}
            aria-label="כרטיסייה קודמת"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span>הקודם</span>
          </button>

          {blockIndex < blocks.length - 1 ? (
            <button
              type="button"
              onClick={handleMarkReadAndAdvance}
              aria-label="עבור לכרטיסייה הבאה"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-white hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span>הבא</span>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              aria-label="סיום וחזרה לחדר"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-ok px-5 py-2 text-xs font-semibold text-white hover:bg-ok/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span>חזרה לחדר</span>
            </button>
          )}
        </footer>
        </>
        )}
    </InWorldMonitorFrame>
  );
}
