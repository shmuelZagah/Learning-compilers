import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import {loadContent} from '../content/loader';
import {
  createDefaultSave,
  exportSaveJson,
  importSaveJson,
  markGuardianCleared,
  recordExamAttempt,
} from '../state/saveStore';
import {
  aggregateRematchScore,
  buildTopicScores,
  computeAttemptTrend,
  computeRemainingSeconds,
  computeRematchLevelMetric,
  computeWeightedFinalScore,
  drawSpeedQuestions,
  formatClockMMSS,
  getLevelItemCount,
  getPastExamLinks,
  gradeSpeedQuiz,
  isTimerExpired,
} from './examEngine';
import {isPenthouseUnlocked} from './locks';

const publicRoot = path.resolve(process.cwd(), 'public');
const nodeFetcher = async <T,>(relPath: string): Promise<T> => {
  const full = path.join(publicRoot, relPath);
  return JSON.parse(fs.readFileSync(full, 'utf-8')) as T;
};

describe('penthouse exam engine & lock rules', () => {
  it('locks penthouse until all 11 floor guardians are cleared', async () => {
    const content = await loadContent({fetcher: nodeFetcher});
    let save = createDefaultSave();

    expect(isPenthouseUnlocked(content.building, save)).toBe(false);

    // Clear 10 of 11 guardians -> still locked
    for (let i = 0; i < content.building.floors.length - 1; i += 1) {
      save = markGuardianCleared(save, content.building.floors[i]!.floor);
    }
    expect(isPenthouseUnlocked(content.building, save)).toBe(false);

    // Clear final guardian -> unlocked
    const lastFloor = content.building.floors[content.building.floors.length - 1]!.floor;
    save = markGuardianCleared(save, lastFloor);
    expect(isPenthouseUnlocked(content.building, save)).toBe(true);
  });

  it('draws 20 unique choice_exact questions from wing.speed pool', async () => {
    const content = await loadContent({fetcher: nodeFetcher});
    const speedWing = content.building.exam_floor.wings.find((w) => w.id === 'wing.speed')!;
    const drawn = drawSpeedQuestions(speedWing, content, 12345);

    expect(drawn).toHaveLength(speedWing.draw ?? 20);
    expect(new Set(drawn.map((q) => q.id)).size).toBe(drawn.length);
    expect(drawn.every((q) => q.grading.engine === 'choice_exact')).toBe(true);
  });

  it('grades speed quiz answers and computes topic scores', async () => {
    const content = await loadContent({fetcher: nodeFetcher});
    const speedWing = content.building.exam_floor.wings.find((w) => w.id === 'wing.speed')!;
    const drawn = drawSpeedQuestions(speedWing, content, 42);

    // Answer first half correctly, second half wrong/blank
    const answers: Record<string, string> = {};
    const half = Math.floor(drawn.length / 2);
    drawn.forEach((q, idx) => {
      const g = q.grading;
      if (g.engine === 'choice_exact') {
        if (idx < half) {
          answers[q.id] = g.correct_option_ids[0]!;
        } else {
          const wrong = q.options?.find((o) => !g.correct_option_ids.includes(o.id));
          answers[q.id] = wrong?.id ?? '';
        }
      }
    });

    const graded = gradeSpeedQuiz(drawn, answers, content);
    expect(graded.correct).toBe(half);
    expect(graded.total).toBe(drawn.length);
    expect(graded.score).toBe(Math.round((half / drawn.length) * 100));
    expect(graded.weakConceptIds.length + graded.weakTrapIds.length).toBeGreaterThan(0);

    const topics = buildTopicScores(graded.results, [], content);
    expect(topics.length).toBeGreaterThan(0);
    const totalCounted = topics.reduce((s, t) => s + t.total, 0);
    expect(totalCounted).toBe(drawn.length);
  });

  it('computes rematch first-try scoring across all 11 wing.rematch levels', async () => {
    const content = await loadContent({fetcher: nodeFetcher});
    const rematchWing = content.building.exam_floor.wings.find((w) => w.id === 'wing.rematch')!;
    const levelIds = rematchWing.level_ids ?? [];
    expect(levelIds).toHaveLength(11);

    const perfectMetrics = levelIds.map((id) => {
      const lvl = content.getLevel(id)!;
      expect(getLevelItemCount(lvl)).toBeGreaterThanOrEqual(1);
      return computeRematchLevelMetric(lvl, 0, true, content);
    });
    expect(aggregateRematchScore(perfectMetrics).score).toBe(100);

    // Uncompleted level scores 0
    const firstLvl = content.getLevel(levelIds[0]!)!;
    const incompleteMetric = computeRematchLevelMetric(firstLvl, 0, false, content);
    expect(incompleteMetric.score).toBe(0);
    expect(incompleteMetric.firstTryCorrect).toBe(0);

    // Partial mistakes clamp cleanly at 0
    const tooManyMistakes = computeRematchLevelMetric(firstLvl, 999, true, content);
    expect(tooManyMistakes.score).toBe(0);
  });

  it('computes weighted final score (0.4 / 0.6) and pass threshold (70%)', () => {
    // 0.4 * 50 + 0.6 * 80 = 20 + 48 = 68 (fail)
    const fail = computeWeightedFinalScore(50, 80, {'wing.speed': 0.4, 'wing.rematch': 0.6}, 70);
    expect(fail.score).toBe(68);
    expect(fail.passed).toBe(false);

    // 0.4 * 100 + 0.6 * 50 = 40 + 30 = 70 (exact pass)
    const pass = computeWeightedFinalScore(100, 50, {'wing.speed': 0.4, 'wing.rematch': 0.6}, 70);
    expect(pass.score).toBe(70);
    expect(pass.passed).toBe(true);

    // 0.4 * 90 + 0.6 * 85 = 36 + 51 = 87 (pass)
    const high = computeWeightedFinalScore(90, 85, {'wing.speed': 0.4, 'wing.rematch': 0.6}, 70);
    expect(high.score).toBe(87);
    expect(high.passed).toBe(true);
  });

  it('handles timer countdown, expiry, and MM:SS formatting accurately', () => {
    const start = 1_000_000;
    expect(computeRemainingSeconds(start, 30, start)).toBe(1800);
    expect(isTimerExpired(start, 30, start + 1799 * 1000)).toBe(false);
    expect(isTimerExpired(start, 30, start + 1800 * 1000)).toBe(true);
    expect(computeRemainingSeconds(start, 30, start + 2500 * 1000)).toBe(0);
    expect(formatClockMMSS(1800)).toBe('30:00');
    expect(formatClockMMSS(65)).toBe('01:05');
    expect(formatClockMMSS(-5)).toBe('00:00');
  });

  it('links all 4 real past exam PDFs', async () => {
    const content = await loadContent({fetcher: nodeFetcher});
    const links = getPastExamLinks(content);
    expect(links).toHaveLength(4);
    expect(links.every((l) => l.url.endsWith('.pdf'))).toBe(true);
  });

  it('persists examHistory attempts, computes trend delta, and round-trips through JSON', () => {
    let save = createDefaultSave();
    save = recordExamAttempt(
      save,
      {
        wingId: 'wing.speed',
        elapsedMs: 600_000,
        timedOut: false,
        score: 60,
        speedScore: 60,
        topicScores: [],
        weakConceptIds: ['c.00-intro.phases'],
        weakTrapIds: [],
      },
      '2026-01-01T10:00:00.000Z',
    );
    save = recordExamAttempt(
      save,
      {
        wingId: 'wing.final',
        elapsedMs: 1_200_000,
        timedOut: false,
        score: 78,
        speedScore: 75,
        rematchScore: 80,
        passed: true,
        topicScores: [],
        weakConceptIds: [],
        weakTrapIds: [],
      },
      '2026-01-02T10:00:00.000Z',
    );

    const trend = computeAttemptTrend(save.examHistory);
    expect(trend.attempts).toHaveLength(2);
    expect(trend.deltaFromPrevious).toBe(18);
    expect(trend.bestScore).toBe(78);

    const imported = importSaveJson(exportSaveJson(save));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.state.examHistory).toHaveLength(2);
      expect(imported.state.examHistory[1]!.passed).toBe(true);
    }
  });
});
