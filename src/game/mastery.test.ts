import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import {loadContent} from '../content/loader';
import {
  completeTeachingBlock,
  createDefaultSave,
  enqueueWeakSpots,
  markGuardianCleared,
  recordChallengeAttempt,
} from '../state/saveStore';
import {buildReviewRoomData, computeMasteryMap} from './mastery';

const publicRoot = path.resolve(process.cwd(), 'public');
const nodeFetcher = async <T,>(relPath: string): Promise<T> => {
  const full = path.join(publicRoot, relPath);
  return JSON.parse(fs.readFileSync(full, 'utf-8')) as T;
};

describe('mastery map & review room', () => {
  it('tracks all 43 concepts and 22 traps with zero legacy archive leakage', async () => {
    const content = await loadContent({fetcher: nodeFetcher, includeArchive: false});
    const save = createDefaultSave();
    const map = computeMasteryMap(content, save);

    expect(map.concepts).toHaveLength(43);
    expect(map.traps).toHaveLength(22);
    expect(map.byFloor).toHaveLength(content.building.floors.length);
    expect(map.overallConceptScore).toBe(0);
    expect(map.overallTrapScore).toBe(0);
    expect(map.readinessPercent).toBe(0);

    // All 43 concepts and 22 traps map to real primary floors 0..10 (never legacy tb/ch ids)
    const sumConcepts = map.byFloor.reduce((s, f) => s + f.conceptCount, 0);
    const sumTraps = map.byFloor.reduce((s, f) => s + f.trapCount, 0);
    expect(sumConcepts).toBe(43);
    expect(sumTraps).toBe(22);
    expect(map.concepts.every((c) => c.floor >= 0 && c.floor <= 10)).toBe(true);
    expect(map.traps.every((t) => t.floor >= 0 && t.floor <= 10)).toBe(true);
    expect(
      map.concepts.some((c) => c.teleportLearn?.blockId?.startsWith('tb.02-parsing-topdown.')),
    ).toBe(false);
    expect(
      map.traps.some((t) => t.teleportChallenge?.challengeId?.startsWith('ch.02-parsing-topdown.')),
    ).toBe(false);
  });

  it('computes live mastery score from a synthetic save (teaching blocks + challenges + weak spots)', async () => {
    const content = await loadContent({fetcher: nodeFetcher});
    const targetConcept = content.coverageMatrix.concepts[0]!;
    const targetTrap = content.coverageMatrix.traps[0]!;

    let save = createDefaultSave();
    // Complete all teaching blocks linked to targetConcept
    for (const tbId of targetConcept.linked_teaching_blocks) {
      save = completeTeachingBlock(save, tbId, 10);
    }
    // Pass all challenges linked to targetConcept
    for (const chId of targetConcept.linked_challenges) {
      save = recordChallengeAttempt(save, chId, {score: 100, passed: true});
    }
    // Fail one challenge linked to targetTrap (or enqueue trap directly)
    const trapCh = targetTrap.linked_challenges[0];
    if (trapCh) {
      save = recordChallengeAttempt(save, trapCh, {score: 0, passed: false});
    }
    save = enqueueWeakSpots(save, [
      {
        id: targetTrap.id,
        kind: 'trap',
        titleHe: targetTrap.title_he,
      },
    ]);
    // Clear 5 guardians
    for (let f = 0; f < 5; f += 1) {
      save = markGuardianCleared(save, f);
    }

    const map = computeMasteryMap(content, save);
    const conceptEntry = map.concepts.find((c) => c.concept.id === targetConcept.id)!;
    const trapEntry = map.traps.find((t) => t.trap.id === targetTrap.id)!;

    expect(conceptEntry.score).toBe(100);
    expect(conceptEntry.status).toBe('mastered');
    expect(conceptEntry.teleportLearn).not.toBeNull();

    expect(trapEntry.triggered).toBe(true);
    expect(trapEntry.status).toBe('triggered');
    expect(trapEntry.teleportLearn).not.toBeNull();

    expect(map.triggeredTrapCount).toBeGreaterThanOrEqual(1);
    expect(map.readinessPercent).toBeGreaterThan(0);

    const review = buildReviewRoomData(content, save, map);
    expect(review.triggeredTraps.some((t) => t.trap.id === targetTrap.id)).toBe(true);
    if (trapCh) {
      expect(review.missedChallenges.some((m) => m.challenge.id === trapCh)).toBe(true);
    }
    expect(review.lowMasteryConcepts.every((c) => c.score < 60)).toBe(true);
  });

  it('demotes a concept from mastered when present in weakSpotQueue', async () => {
    const content = await loadContent({fetcher: nodeFetcher});
    const targetConcept = content.coverageMatrix.concepts[0]!;
    let save = createDefaultSave();
    for (const tbId of targetConcept.linked_teaching_blocks) {
      save = completeTeachingBlock(save, tbId, 10);
    }
    for (const chId of targetConcept.linked_challenges) {
      save = recordChallengeAttempt(save, chId, {score: 100, passed: true});
    }
    save = enqueueWeakSpots(save, [
      {id: targetConcept.id, kind: 'concept', titleHe: targetConcept.name_en},
    ]);

    const map = computeMasteryMap(content, save);
    const entry = map.concepts.find((c) => c.concept.id === targetConcept.id)!;
    expect(entry.score).toBe(100);
    expect(entry.status).toBe('weak');
  });
});
