import {getExamPdfUrl} from '../content/loader';
import type {Challenge, ExamWing, GameLevel, LoadedContent} from '../content/types';
import {gradeChallenge, shuffleItems, type GradeResult} from '../graders';
import type {ExamAttemptRecord, ExamTopicScore} from '../state/saveStore';
import {isFixedSlotLine} from './tasks/engine';

export interface SpeedQuestionResult {
  challenge: Challenge;
  floor: number;
  topicId: string;
  selectedOptionId: string;
  grade: GradeResult;
}

export interface RematchLevelMetric {
  level: GameLevel;
  floor: number;
  topicId: string;
  itemCount: number;
  mistakes: number;
  completed: boolean;
  firstTryCorrect: number;
  score: number; // 0-100
}

export interface ExamResultReport {
  wingId: 'wing.speed' | 'wing.rematch' | 'wing.final';
  score: number;
  speedScore?: number;
  rematchScore?: number;
  passed?: boolean;
  passPercent?: number;
  elapsedMs: number;
  timedOut: boolean;
  speedResults: SpeedQuestionResult[];
  rematchMetrics: RematchLevelMetric[];
  topicScores: ExamTopicScore[];
  weakConceptIds: string[];
  weakTrapIds: string[];
}

export interface PastExamLink {
  examId: string;
  filename: string;
  termLabel: string;
  language: 'he' | 'en';
  pageCount: number;
  url: string;
}

const EXAM_FILE_MAP: Record<string, string> = {
  comp_en_fall26_moedB_0: 'CompEnFall26B_0.pdf',
  comp_he_fall26_moedB_0: 'CompFall26B_0.pdf',
  jct_5785_semA_moedA_en: 'Term A - form 0.pdf',
  jct_5786_semA_moedA_he: 'exam_he_form0.pdf',
};

export function getPastExamLinks(content: LoadedContent): PastExamLink[] {
  return content.sourcesManifest.exams.map((exam) => {
    const served = EXAM_FILE_MAP[exam.exam_id] ?? exam.normalized_filename;
    return {
      examId: exam.exam_id,
      filename: served,
      termLabel: exam.term_label,
      language: exam.language,
      pageCount: exam.page_count,
      url: getExamPdfUrl(served),
    };
  });
}

function getFloorForSubtopic(content: LoadedContent, subtopicId: string) {
  const topicId = subtopicId.split('.')[0] ?? '';
  const floor = content.building.floors.find((f) => f.topic_id === topicId);
  return {
    floor: floor?.floor ?? 0,
    topicId: floor?.topic_id ?? topicId,
    titleHe: floor?.title_he ?? topicId,
  };
}

/**
 * Draws `wing.draw` unique random `choice_exact` challenges from `wing.pool`.
 * Never draws from legacy archive packs.
 */
export function drawSpeedQuestions(
  wing: ExamWing,
  content: LoadedContent,
  seed: number = Date.now(),
): Challenge[] {
  const poolIds = wing.pool ?? [];
  const eligible = poolIds
    .map((id) => content.getChallenge(id))
    .filter(
      (ch): ch is Challenge => ch !== undefined && ch.grading.engine === 'choice_exact',
    );
  const shuffled = shuffleItems(eligible, seed);
  const drawCount = Math.min(wing.draw ?? shuffled.length, shuffled.length);
  return shuffled.slice(0, drawCount);
}

/**
 * Counts distinct items/steps in any GameLevel for exact first-try scoring
 * in `wing.rematch`.
 */
export function getLevelItemCount(level: GameLevel): number {
  switch (level.renderer) {
    case 'router':
      return Math.max(1, level.items.length);
    case 'cutter':
      return Math.max(1, level.solution.length);
    case 'steps':
      return Math.max(1, level.steps.length);
    case 'slots': {
      const editable = level.lines.filter((l) => !isFixedSlotLine(l)).length;
      return Math.max(1, editable);
    }
    case 'table': {
      let cells = 0;
      for (const row of level.rows) {
        const rowMap = level.answer[row];
        if (!rowMap) continue;
        for (const col of level.columns) {
          const vals = rowMap[col] ?? [];
          if (vals.length > 0) cells += 1;
        }
      }
      return Math.max(1, cells);
    }
    case 'color':
      return Math.max(1, level.nodes.length);
  }
}

/**
 * Score = percent of steps/items answered correctly on the first try.
 * Uncompleted levels score 0.
 */
export function computeRematchLevelMetric(
  level: GameLevel,
  mistakes: number,
  completed: boolean,
  content: LoadedContent,
): RematchLevelMetric {
  const info = getFloorForSubtopic(content, level.room);
  const itemCount = getLevelItemCount(level);
  const firstTryCorrect = completed ? Math.max(0, itemCount - Math.max(0, mistakes)) : 0;
  const score = Math.round((firstTryCorrect / Math.max(1, itemCount)) * 100);

  return {
    level,
    floor: info.floor,
    topicId: info.topicId,
    itemCount,
    mistakes: Math.max(0, mistakes),
    completed,
    firstTryCorrect,
    score,
  };
}

export function gradeSpeedQuiz(
  questions: Challenge[],
  answers: Record<string, string>,
  content: LoadedContent,
): {
  score: number;
  correct: number;
  total: number;
  results: SpeedQuestionResult[];
  weakConceptIds: string[];
  weakTrapIds: string[];
} {
  let correct = 0;
  const weakConcepts = new Set<string>();
  const weakTraps = new Set<string>();

  const results: SpeedQuestionResult[] = questions.map((ch) => {
    const selectedOptionId = answers[ch.id] ?? '';
    const grade = gradeChallenge(ch, selectedOptionId);
    const info = getFloorForSubtopic(content, ch.subtopic_id);
    if (grade.passed) {
      correct += 1;
    } else {
      for (const c of ch.linked_concepts ?? []) weakConcepts.add(c);
      for (const t of ch.linked_traps ?? []) weakTraps.add(t);
    }
    return {
      challenge: ch,
      floor: info.floor,
      topicId: info.topicId,
      selectedOptionId,
      grade,
    };
  });

  const total = questions.length;
  const score = total > 0 ? Math.round((correct / total) * 100) : 0;

  return {
    score,
    correct,
    total,
    results,
    weakConceptIds: Array.from(weakConcepts),
    weakTrapIds: Array.from(weakTraps),
  };
}

export function aggregateRematchScore(metrics: RematchLevelMetric[]): {
  score: number;
  totalFirstTryCorrect: number;
  totalItems: number;
} {
  const totalItems = metrics.reduce((s, m) => s + m.itemCount, 0);
  const totalFirstTryCorrect = metrics.reduce((s, m) => s + m.firstTryCorrect, 0);
  const score = totalItems > 0 ? Math.round((totalFirstTryCorrect / totalItems) * 100) : 0;
  return {score, totalFirstTryCorrect, totalItems};
}

export function computeWeightedFinalScore(
  speedScore: number,
  rematchScore: number,
  weights: Record<string, number> = {'wing.speed': 0.4, 'wing.rematch': 0.6},
  passPercent = 70,
): {score: number; passed: boolean} {
  const wSpeed = weights['wing.speed'] ?? 0.4;
  const wRematch = weights['wing.rematch'] ?? 0.6;
  const weightSum = wSpeed + wRematch;
  const normalizedSpeed = weightSum > 0 ? wSpeed / weightSum : 0.4;
  const normalizedRematch = weightSum > 0 ? wRematch / weightSum : 0.6;
  const score = Math.round(speedScore * normalizedSpeed + rematchScore * normalizedRematch);
  return {
    score,
    passed: score >= passPercent,
  };
}

export function buildTopicScores(
  speedResults: SpeedQuestionResult[],
  rematchMetrics: RematchLevelMetric[],
  content: LoadedContent,
): ExamTopicScore[] {
  const map = new Map<
    number,
    {floor: number; topicId: string; titleHe: string; correct: number; total: number}
  >();

  const ensure = (floorNum: number) => {
    const existing = map.get(floorNum);
    if (existing) return existing;
    const f = content.getFloor(floorNum);
    const created = {
      floor: floorNum,
      topicId: f?.topic_id ?? `floor-${floorNum}`,
      titleHe: f?.title_he ?? `קומה ${floorNum}`,
      correct: 0,
      total: 0,
    };
    map.set(floorNum, created);
    return created;
  };

  for (const sr of speedResults) {
    const e = ensure(sr.floor);
    e.total += 1;
    if (sr.grade.passed) e.correct += 1;
  }

  for (const rm of rematchMetrics) {
    const e = ensure(rm.floor);
    e.total += rm.itemCount;
    e.correct += rm.firstTryCorrect;
  }

  return Array.from(map.values())
    .sort((a, b) => a.floor - b.floor)
    .map((e) => ({
      floor: e.floor,
      topicId: e.topicId,
      titleHe: e.titleHe,
      correct: e.correct,
      total: e.total,
      score: e.total > 0 ? Math.round((e.correct / e.total) * 100) : 0,
    }));
}

export function computeRemainingSeconds(
  startedAtMs: number,
  durationMinutes: number,
  nowMs: number = Date.now(),
): number {
  const totalSec = Math.max(0, Math.round(durationMinutes * 60));
  const elapsedSec = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  return Math.max(0, totalSec - elapsedSec);
}

export function isTimerExpired(
  startedAtMs: number,
  durationMinutes: number,
  nowMs: number = Date.now(),
): boolean {
  return computeRemainingSeconds(startedAtMs, durationMinutes, nowMs) === 0;
}

export function formatClockMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeAttemptTrend(history: ExamAttemptRecord[]): {
  attempts: ExamAttemptRecord[];
  deltaFromPrevious: number | null;
  bestScore: number;
} {
  const sorted = [...history].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  if (sorted.length === 0) {
    return {attempts: [], deltaFromPrevious: null, bestScore: 0};
  }
  const latest = sorted[sorted.length - 1]!;
  const previous = sorted.length >= 2 ? sorted[sorted.length - 2] : undefined;
  const bestScore = sorted.reduce((m, a) => Math.max(m, a.score), 0);
  return {
    attempts: sorted,
    deltaFromPrevious: previous ? latest.score - previous.score : null,
    bestScore,
  };
}
