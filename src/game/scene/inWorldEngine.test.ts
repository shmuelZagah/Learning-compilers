import {describe, expect, it} from 'vitest';
import type {Challenge, Room, RouterLevel} from '../../content/types';
import {
  completeTeachingBlock,
  createDefaultSave,
  recordChallengeAttempt,
  recordLevelResult,
} from '../../state/saveStore';
import {
  advanceCinemaElapsed,
  computeRoomChainState,
  createRouterMachineState,
  cycleCinemaSpeed,
  extractChallengePromptHe,
  extractMcqOptions,
  isSingleChoiceRiddle,
  jumpToSceneStart,
  locateSceneAtTime,
  submitRouterChoice,
} from './inWorldEngine';

const sampleRouter: RouterLevel = {
  id: '00-intro.pipeline-and-errors.L2',
  renderer: 'router',
  room: '00-intro.pipeline-and-errors',
  title_he: 'אזעקת שגיאות',
  goal_he: 'נתב כל שגיאה',
  difficulty: 2,
  bins: ['Lexical', 'Syntax', 'Semantic', 'Runtime'],
  items: [
    {label: 'a = 1bad', bin: 'Lexical', why_he: 'מזהה לא מתחיל בספרה'},
    {label: 'b = * 2', bin: 'Syntax', why_he: 'חסר אופרנד'},
    {label: 'c = "hi" - 1', bin: 'Semantic', why_he: 'טיפוסים לא תואמים'},
  ],
};

const sampleRoom: Room = {
  room_id: '00-intro.pipeline-and-errors',
  title_he: 'pipeline and errors',
  enter_requires: [],
  stations: {
    learn: ['tb.1', 'tb.2'],
    tasks: ['lvl.1', 'lvl.2'],
    door_riddle: ['ch.riddle1'],
    workshop: ['ch.ws1'],
  },
  door_rule: {
    all_tasks_cleared: true,
    riddle_min_correct: 1,
  },
};

describe('inWorldEngine pure 3D room logic', () => {
  it('handles cinema timeline seeking, advancing, and speed cycling', () => {
    const durations = [10, 20, 15];
    expect(locateSceneAtTime(durations, 0).sceneIdx).toBe(0);
    expect(locateSceneAtTime(durations, 15).sceneIdx).toBe(1);
    expect(locateSceneAtTime(durations, 15).sceneProgress).toBeCloseTo(0.25);
    expect(jumpToSceneStart(durations, 2)).toBe(30);
    expect(jumpToSceneStart(durations, 99)).toBe(30);

    const step1 = advanceCinemaElapsed(durations, 44, 1, 1.5);
    expect(step1.elapsed).toBe(45);
    expect(step1.reachedEnd).toBe(true);

    expect(cycleCinemaSpeed(1)).toBe(1.25);
    expect(cycleCinemaSpeed(1.5)).toBe(0.75);
    expect(cycleCinemaSpeed(0.75)).toBe(1);
  });

  it('runs router machine with shuffling, mistake tracking, and completion payout', () => {
    const st0 = createRouterMachineState(sampleRouter, 42, 1000);
    expect(st0.items).toHaveLength(3);
    expect(st0.complete).toBe(false);

    const first = st0.items[0]!;
    const wrongBin = sampleRouter.bins.find((b) => b !== first.bin)!;
    const miss = submitRouterChoice(st0, sampleRouter.difficulty, wrongBin, 1500);
    expect(miss.ok).toBe(false);
    expect(miss.nextState.mistakes).toBe(1);
    expect(miss.nextState.itemIdx).toBe(0);
    expect(miss.whyHe).toBeTruthy();

    let cur = miss.nextState;
    let lastOutcome = miss;
    while (!cur.complete) {
      const target = cur.items[cur.itemIdx]!.bin;
      lastOutcome = submitRouterChoice(cur, sampleRouter.difficulty, target, 4000);
      cur = lastOutcome.nextState;
    }
    expect(cur.complete).toBe(true);
    expect(cur.routedCount).toBe(3);
    expect(lastOutcome.justCompleted).toBe(true);
    expect(lastOutcome.stars).toBe(2); // 1 mistake -> 2 stars
    expect(lastOutcome.xpReward).toBeGreaterThan(0);
  });

  it('computes sequential room power chain (video -> tasks -> riddle -> cleared)', () => {
    let save = createDefaultSave();
    let chain = computeRoomChainState(sampleRoom, save);
    expect(chain.learnComplete).toBe(false);
    expect(chain.riddleUnlocked).toBe(false);
    expect(chain.roomCleared).toBe(false);

    save = completeTeachingBlock(save, 'tb.1');
    save = completeTeachingBlock(save, 'tb.2');
    chain = computeRoomChainState(sampleRoom, save);
    expect(chain.learnComplete).toBe(true);
    expect(chain.taskStates['lvl.1']?.unlocked).toBe(true);
    expect(chain.riddleUnlocked).toBe(false);

    save = recordLevelResult(save, 'lvl.1', {stars: 3, mistakes: 0, cleared: true});
    save = recordLevelResult(save, 'lvl.2', {stars: 2, mistakes: 1, cleared: true});
    chain = computeRoomChainState(sampleRoom, save);
    expect(chain.allTasksComplete).toBe(true);
    expect(chain.riddleUnlocked).toBe(true);
    expect(chain.roomCleared).toBe(false);

    save = recordChallengeAttempt(save, 'ch.riddle1', {score: 100, passed: true});
    chain = computeRoomChainState(sampleRoom, save);
    expect(chain.riddleComplete).toBe(true);
    expect(chain.roomCleared).toBe(true);
  });

  it('detects and extracts single-choice MCQ door riddles cleanly', () => {
    const ch = {
      id: 'ch.test',
      prompt: {he: 'איזה שלב תופס את השגיאה?'},
      options: [
        {id: 'a', label: {he: 'Lexical Analysis'}},
        {id: 'b', label: {he: 'Syntax Analysis'}},
      ],
      grading: {correct_option_ids: ['a']},
    } as unknown as Challenge;

    expect(isSingleChoiceRiddle(ch)).toBe(true);
    expect(extractChallengePromptHe(ch)).toBe('איזה שלב תופס את השגיאה?');
    const opts = extractMcqOptions(ch);
    expect(opts).toHaveLength(2);
    expect(opts[0]?.correct).toBe(true);
    expect(opts[1]?.correct).toBe(false);
  });
});
