import {describe, expect, it} from 'vitest';
import {
  completeTeachingBlock,
  createDefaultSave,
  createSaveStore,
  enqueueWeakSpot,
  exportSaveJson,
  importSaveJson,
  markFloorCleared,
  markGuardianCleared,
  markRoomCleared,
  recordChallengeAttempt,
  recordLevelResult,
  SAVE_SCHEMA_VERSION,
  uncompleteTeachingBlock,
  updateSettings,
  type StorageLike,
} from './saveStore';

function createMemoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

describe('saveStore', () => {
  it('round-trips full player state through localStorage and JSON export/import', () => {
    const storage = createMemoryStorage();
    const store = createSaveStore(storage);

    let state = createDefaultSave('2026-12-24T12:00:00.000Z');
    state = completeTeachingBlock(state, 'tb.00-intro.pipeline-and-errors-intro', 15);
    state = completeTeachingBlock(state, 'tb.00-intro.pipeline-and-errors-intro', 15); // idempotent
    expect(state.xp).toBe(15);

    state = recordLevelResult(state, '00-intro.pipeline-and-errors.L1', {
      stars: 2,
      mistakes: 1,
      timeMs: 42000,
      cleared: true,
      xpReward: 40,
    });
    state = recordLevelResult(state, '00-intro.pipeline-and-errors.L1', {
      stars: 3,
      mistakes: 0,
      timeMs: 28000,
      cleared: true,
      xpReward: 40, // should not double-award XP once cleared
    });
    expect(state.levelResults['00-intro.pipeline-and-errors.L1']).toMatchObject({
      stars: 3,
      mistakes: 0,
      bestTimeMs: 28000,
      attempts: 2,
      cleared: true,
    });
    expect(state.xp).toBe(55);

    state = enqueueWeakSpot(state, {
      id: 'ch.03-ll-parsing.follow-exam',
      kind: 'challenge',
      reason: 'missed epsilon',
    });
    state = recordChallengeAttempt(state, 'ch.03-ll-parsing.follow-exam', {
      score: 60,
      passed: false,
      xpReward: 50,
    });
    expect(state.weakSpotQueue).toHaveLength(1);
    expect(state.xp).toBe(55);

    state = recordChallengeAttempt(state, 'ch.03-ll-parsing.follow-exam', {
      score: 95,
      passed: true,
      xpReward: 50,
    });
    expect(state.weakSpotQueue).toHaveLength(0);
    expect(state.challengeAttempts['ch.03-ll-parsing.follow-exam']).toMatchObject({
      attempts: 2,
      bestScore: 95,
      passed: true,
    });
    expect(state.xp).toBe(105);

    state = markRoomCleared(state, '00-intro.pipeline-and-errors');
    state = markGuardianCleared(state, 0);
    state = markFloorCleared(state, 0);
    state = updateSettings(state, {
      sound: false,
      reducedMotion: true,
      mouseSensitivity: 1.75,
      mode2D: true,
    });

    store.save(state);
    const reloaded = store.load();
    expect(reloaded).toEqual(state);

    const json = exportSaveJson(reloaded);
    const imported = importSaveJson(json);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state).toEqual(state);
      expect(imported.state.version).toBe(SAVE_SCHEMA_VERSION);
      expect(imported.state.settings).toEqual({
        sound: false,
        reducedMotion: true,
        mouseSensitivity: 1.75,
        mode2D: true,
      });
    }
  });

  it('rejects malformed JSON and unsupported future versions cleanly', () => {
    expect(importSaveJson('{not json')).toMatchObject({ok: false});
    expect(importSaveJson('{"xp": 10}')).toMatchObject({ok: false});
    expect(importSaveJson(JSON.stringify({version: 999, xp: 0}))).toMatchObject({ok: false});
  });

  it('supports uncompleting teaching blocks and resetting storage', () => {
    const storage = createMemoryStorage();
    const store = createSaveStore(storage);

    let state = completeTeachingBlock(createDefaultSave(), 'tb.01-lexical.dfa-3d-cue', 10);
    expect(state.completedTeachingBlocks).toEqual(['tb.01-lexical.dfa-3d-cue']);
    state = uncompleteTeachingBlock(state, 'tb.01-lexical.dfa-3d-cue');
    expect(state.completedTeachingBlocks).toEqual([]);

    store.save(markRoomCleared(state, '01-lexical.tokens-and-regex'));
    const reset = store.reset();
    expect(reset.clearedRooms).toEqual([]);
    expect(store.load().clearedRooms).toEqual([]);
  });
});
