import type {Challenge, Room, RouterLevel} from '../../content/types';
import {computeStars, gradeRouterItem} from '../tasks/engine';
import type {SaveState} from '../../state/saveStore';

export const CINEMA_SPEEDS = [0.75, 1, 1.25, 1.5] as const;

export function cycleCinemaSpeed(current: number): number {
  const idx = CINEMA_SPEEDS.indexOf(current as (typeof CINEMA_SPEEDS)[number]);
  if (idx < 0) return 1;
  return CINEMA_SPEEDS[(idx + 1) % CINEMA_SPEEDS.length]!;
}

export interface CinemaTimelinePosition {
  sceneIdx: number;
  sceneRelSec: number;
  sceneProgress: number;
  totalDuration: number;
  sceneStarts: number[];
}

export function buildSceneStarts(durations: number[]): {sceneStarts: number[]; totalDuration: number} {
  const sceneStarts: number[] = [];
  let cursor = 0;
  for (const raw of durations) {
    sceneStarts.push(cursor);
    cursor += Math.max(0.1, raw);
  }
  return {sceneStarts, totalDuration: cursor};
}

export function locateSceneAtTime(durations: number[], elapsed: number): CinemaTimelinePosition {
  if (durations.length === 0) {
    return {sceneIdx: 0, sceneRelSec: 0, sceneProgress: 0, totalDuration: 0, sceneStarts: []};
  }
  const {sceneStarts, totalDuration} = buildSceneStarts(durations);
  const clamped = Math.max(0, Math.min(totalDuration, elapsed));
  let idx = 0;
  for (let i = 0; i < durations.length; i++) {
    if (clamped >= sceneStarts[i]!) idx = i;
  }
  const dur = Math.max(0.1, durations[idx]!);
  const rel = Math.max(0, clamped - sceneStarts[idx]!);
  return {
    sceneIdx: idx,
    sceneRelSec: rel,
    sceneProgress: Math.min(1, rel / dur),
    totalDuration,
    sceneStarts,
  };
}

export function jumpToSceneStart(durations: number[], targetIdx: number): number {
  if (durations.length === 0) return 0;
  const clampedIdx = Math.max(0, Math.min(durations.length - 1, targetIdx));
  const {sceneStarts} = buildSceneStarts(durations);
  return sceneStarts[clampedIdx] ?? 0;
}

export function advanceCinemaElapsed(
  durations: number[],
  elapsed: number,
  deltaSec: number,
  speed: number,
): {elapsed: number; reachedEnd: boolean} {
  const {totalDuration} = buildSceneStarts(durations);
  if (totalDuration <= 0) return {elapsed: 0, reachedEnd: true};
  const next = elapsed + Math.max(0, deltaSec) * Math.max(0.25, speed);
  if (next >= totalDuration) {
    return {elapsed: totalDuration, reachedEnd: true};
  }
  return {elapsed: next, reachedEnd: false};
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleItems<T>(items: T[], seed?: number): T[] {
  const rand = seed !== undefined ? mulberry32(seed) : Math.random;
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function getRouterRulesLinesHe(levelId: string): string[] {
  if (levelId.startsWith('00-intro.pipeline-and-errors.L2')) {
    return [
      'אסור למזהה להתחיל בספרה / נקודה כפולה / מרכאות פתוחות → Lexical',
      'מילים תקינות אבל חסר אופרטור, אופרנד או סוגר → Syntax',
      'מבנה תקין אבל משתנה לא הוגדר או טיפוס שגוי → Semantic',
      'הכול תקין ורק ערך מהקלט בהרצה עלול להיכשל → Runtime',
    ];
  }
  if (levelId.startsWith('00-intro.pipeline-and-errors.L1')) {
    return [
      'Lexical → Token Stream   |   Syntax → AST',
      'Semantic → Typed AST   |   IR → קוד ביניים זמני',
      'CodeGen → Assembly / הוראות מכונה',
    ];
  }
  if (levelId.startsWith('00-intro.compiler-vs-interpreter')) {
    return [
      'Compiler: לא צריך קלט בזמן הידור; מייצר executable',
      'Interpreter: חייב מקור+קלט יחד; ללא executable',
      'Both: Front End (טוקנים, AST, ניתוח שורה מחדש)',
    ];
  }
  return [
    'קראו את הפריט שעל המסוע ולחצו על התעלה המתאימה למטה',
    'תשובה נכונה מעבירה את הארגז ומדליקה את השלב הבא',
  ];
}

export interface RouterMachineState {
  levelId: string;
  items: RouterLevel['items'];
  itemIdx: number;
  mistakes: number;
  routedCount: number;
  complete: boolean;
  startMs: number;
  lastFeedback: {ok: boolean; textHe: string; bin: string; atMs: number} | null;
}

export function createRouterMachineState(
  level: RouterLevel,
  seed?: number,
  nowMs = Date.now(),
): RouterMachineState {
  return {
    levelId: level.id,
    items: shuffleItems(level.items, seed),
    itemIdx: 0,
    mistakes: 0,
    routedCount: 0,
    complete: level.items.length === 0,
    startMs: nowMs,
    lastFeedback: null,
  };
}

export interface RouterStepOutcome {
  nextState: RouterMachineState;
  ok: boolean;
  justCompleted: boolean;
  whyHe?: string;
  stars?: 1 | 2 | 3;
  xpReward?: number;
  timeMs?: number;
}

export function submitRouterChoice(
  state: RouterMachineState,
  levelDifficulty: number,
  chosenBin: string,
  nowMs = Date.now(),
): RouterStepOutcome {
  if (state.complete) {
    return {nextState: state, ok: false, justCompleted: false};
  }
  const activeItem = state.items[state.itemIdx];
  if (!activeItem) {
    return {
      nextState: {...state, complete: true},
      ok: false,
      justCompleted: false,
    };
  }

  const res = gradeRouterItem(activeItem, chosenBin);
  if (res.ok) {
    const nextIdx = state.itemIdx + 1;
    const justCompleted = nextIdx >= state.items.length;
    const nextState: RouterMachineState = {
      ...state,
      itemIdx: nextIdx,
      routedCount: state.routedCount + 1,
      complete: justCompleted,
      lastFeedback: {
        ok: true,
        textHe: justCompleted
          ? 'מעולה! המכונה הושלמה — הכבל נדלק לעמדה הבאה!'
          : `נכון! "${activeItem.label}" הועבר ל־${chosenBin}.`,
        bin: chosenBin,
        atMs: nowMs,
      },
    };
    if (justCompleted) {
      const stars = computeStars(state.mistakes);
      const xpReward = 20 + levelDifficulty * 10 + stars * 5;
      const timeMs = Math.max(0, nowMs - state.startMs);
      return {nextState, ok: true, justCompleted: true, stars, xpReward, timeMs};
    }
    return {nextState, ok: true, justCompleted: false};
  }

  const whyHe = res.whyHe ?? `לא מתאים ל־${chosenBin} — בדקו את חוקי הסיווג למעלה.`;
  return {
    nextState: {
      ...state,
      mistakes: state.mistakes + 1,
      lastFeedback: {
        ok: false,
        textHe: whyHe,
        bin: chosenBin,
        atMs: nowMs,
      },
    },
    ok: false,
    justCompleted: false,
    whyHe,
  };
}

export interface RoomChainState {
  learnComplete: boolean;
  tasksDone: number;
  tasksTotal: number;
  allTasksComplete: boolean;
  riddlesDone: number;
  riddlesRequired: number;
  riddleComplete: boolean;
  roomCleared: boolean;
  taskStates: Record<string, {done: boolean; unlocked: boolean}>;
  riddleUnlocked: boolean;
}

/**
 * Skyrim-style sequential room power chain:
 * Video screen powers Task 1 (always playable directly too if user skips,
 * but visually highlights sequentially), Task k powers Task k+1,
 * completing all Tasks powers the Door Riddle Pillar,
 * solving Door Riddle unlocks & lifts the Room Door!
 */
export function computeRoomChainState(room: Room, save: SaveState): RoomChainState {
  const learnComplete =
    room.stations.learn.length === 0 ||
    room.stations.learn.every((id) => save.completedTeachingBlocks.includes(id));

  const taskIds = room.stations.tasks;
  const taskStates: Record<string, {done: boolean; unlocked: boolean}> = {};
  let tasksDone = 0;
  let prevDone = learnComplete || save.skippedLearnRooms.includes(room.room_id);

  for (const tid of taskIds) {
    const done = Boolean(save.levelResults[tid]?.cleared);
    if (done) tasksDone += 1;
    // Skyrim freedom: let players interact directly with tasks without hard modal walls,
    // while glowing chain shows the powered/recommended next machine clearly!
    taskStates[tid] = {done, unlocked: prevDone || done};
    prevDone = done;
  }

  const tasksTotal = taskIds.length;
  const allTasksComplete = tasksTotal === 0 || tasksDone >= tasksTotal;

  const riddlesDone = room.stations.door_riddle.filter((id) =>
    Boolean(save.challengeAttempts[id]?.passed),
  ).length;
  const riddlesRequired = room.door_rule.riddle_min_correct;
  const riddleComplete = riddlesDone >= riddlesRequired;

  const riddleUnlocked = !room.door_rule.all_tasks_cleared || allTasksComplete || riddleComplete;
  const roomCleared = save.clearedRooms.includes(room.room_id) || (allTasksComplete && riddleComplete);

  return {
    learnComplete,
    tasksDone,
    tasksTotal,
    allTasksComplete,
    riddlesDone,
    riddlesRequired,
    riddleComplete,
    roomCleared,
    taskStates,
    riddleUnlocked,
  };
}

export function isSingleChoiceRiddle(ch: Challenge): boolean {
  const raw = ch as unknown as Record<string, unknown>;
  const options = raw.options;
  const grading = raw.grading as Record<string, unknown> | undefined;
  return (
    Array.isArray(options) &&
    options.length >= 2 &&
    options.length <= 5 &&
    Array.isArray(grading?.correct_option_ids) &&
    grading!.correct_option_ids!.length === 1
  );
}

export function extractChallengePromptHe(ch: Challenge): string {
  const raw = ch as unknown as Record<string, unknown>;
  if (typeof raw.prompt_he === 'string') return raw.prompt_he;
  const prompt = raw.prompt as Record<string, unknown> | undefined;
  if (prompt && typeof prompt.he === 'string') return prompt.he;
  return ch.id;
}

export function extractMcqOptions(ch: Challenge): {id: string; textHe: string; correct: boolean}[] {
  const raw = ch as unknown as Record<string, unknown>;
  const options = Array.isArray(raw.options) ? raw.options : [];
  const grading = raw.grading as Record<string, unknown> | undefined;
  const correctIds = Array.isArray(grading?.correct_option_ids)
    ? new Set(grading!.correct_option_ids.map(String))
    : new Set<string>();

  return options.map((opt) => {
    const o = opt as Record<string, unknown>;
    const id = String(o.id ?? '');
    let textHe = '';
    if (typeof o.text === 'string') textHe = o.text;
    else if (o.text && typeof (o.text as Record<string, unknown>).he === 'string') {
      textHe = String((o.text as Record<string, unknown>).he);
    } else if (typeof o.label_he === 'string') {
      textHe = o.label_he;
    } else if (o.label && typeof (o.label as Record<string, unknown>).he === 'string') {
      textHe = String((o.label as Record<string, unknown>).he);
    } else if (typeof o.label === 'string') {
      textHe = o.label;
    }
    return {id, textHe, correct: correctIds.has(id)};
  });
}
