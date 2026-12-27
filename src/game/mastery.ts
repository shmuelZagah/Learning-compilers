import type {
  Challenge,
  CoverageConcept,
  CoverageTrap,
  LoadedContent,
} from '../content/types';
import type {SaveState} from '../state/saveStore';

export interface TeleportTarget {
  floor: number;
  roomId: string;
  kind: 'learn' | 'task' | 'workshop';
  blockId?: string;
  levelId?: string;
  challengeId?: string;
  slideFile?: string;
  slidePage?: number;
}

export interface ConceptMasteryEntry {
  concept: CoverageConcept;
  floor: number;
  score: number; // 0-100
  status: 'mastered' | 'progress' | 'weak';
  tbCompleted: number;
  tbTotal: number;
  chAttempted: number;
  chPassed: number;
  chTotal: number;
  chAvgScore: number;
  failedChallengeIds: string[];
  teleportLearn: TeleportTarget | null;
  teleportTask: TeleportTarget | null;
}

export interface TrapMasteryEntry {
  trap: CoverageTrap;
  floor: number;
  score: number; // 0-100
  status: 'avoided' | 'triggered' | 'unseen';
  triggered: boolean;
  chAttempted: number;
  chPassed: number;
  chTotal: number;
  failedChallengeIds: string[];
  teleportLearn: TeleportTarget | null;
  teleportChallenge: TeleportTarget | null;
}

export interface TopicMasterySummary {
  floor: number;
  topicId: string;
  titleHe: string;
  titleEn: string;
  conceptScore: number;
  trapScore: number;
  overallScore: number;
  conceptCount: number;
  masteredConcepts: number;
  trapCount: number;
  triggeredTraps: number;
}

export interface MasteryMap {
  concepts: ConceptMasteryEntry[];
  traps: TrapMasteryEntry[];
  byFloor: TopicMasterySummary[];
  overallConceptScore: number;
  overallTrapScore: number;
  masteredConceptCount: number;
  triggeredTrapCount: number;
  readinessPercent: number;
}

export interface ReviewRoomData {
  missedChallenges: {
    challenge: Challenge;
    floor: number;
    roomId: string | null;
    attempts: number;
    bestScore: number;
    teleportLearn: TeleportTarget | null;
  }[];
  triggeredTraps: TrapMasteryEntry[];
  lowMasteryConcepts: ConceptMasteryEntry[];
}

function findRoomAndFloor(
  content: LoadedContent,
  subtopicId: string,
  tbIds: string[] = [],
  chIds: string[] = [],
) {
  // 1. Direct match by teaching block id in primary building rooms
  for (const tbId of tbIds) {
    for (const f of content.building.floors) {
      const r = f.rooms.find((room) => room.stations.learn.includes(tbId));
      if (r) return {room: r, floor: f.floor};
    }
  }
  // 2. Direct match by challenge id (door_riddle / workshop / subtopic) in primary building
  for (const chId of chIds) {
    for (const f of content.building.floors) {
      const r = f.rooms.find(
        (room) =>
          room.stations.door_riddle.includes(chId) ||
          room.stations.workshop.includes(chId),
      );
      if (r) return {room: r, floor: f.floor};
    }
    const ch = content.getChallenge(chId);
    if (ch) {
      const byChSub = content.getRoom(ch.subtopic_id);
      if (byChSub) {
        const f = content.building.floors.find((fl) =>
          fl.rooms.some((r) => r.room_id === byChSub.room_id),
        );
        return {room: byChSub, floor: f?.floor ?? 0};
      }
      const chTopicPrefix = ch.subtopic_id.split('.')[0];
      const fByChTopic = content.building.floors.find((fl) => fl.topic_id === chTopicPrefix);
      if (fByChTopic) {
        return {room: fByChTopic.rooms[0] ?? null, floor: fByChTopic.floor};
      }
    }
  }
  // 3. Direct match by subtopic_id as room_id
  const direct = content.getRoom(subtopicId);
  if (direct) {
    const floor = content.building.floors.find((f) =>
      f.rooms.some((r) => r.room_id === direct.room_id),
    );
    return {room: direct, floor: floor?.floor ?? 0};
  }
  // 4. Match by topic_id exact or numeric floor prefix (e.g. "02-parsing-topdown" -> floor 02)
  const topicPrefix = subtopicId.split('.')[0] ?? '';
  const floorByTopic = content.building.floors.find((f) => f.topic_id === topicPrefix);
  if (floorByTopic) {
    return {room: floorByTopic.rooms[0] ?? null, floor: floorByTopic.floor};
  }
  const numMatch = topicPrefix.match(/^(\d{2})-/);
  if (numMatch) {
    const numFloor = Number.parseInt(numMatch[1]!, 10);
    const byNum = content.getFloor(numFloor);
    if (byNum) {
      return {room: byNum.rooms[0] ?? null, floor: byNum.floor};
    }
  }
  return {
    room: content.building.floors[0]?.rooms[0] ?? null,
    floor: 0,
  };
}

/**
 * Computes live mastery across ALL 43 concepts and ALL 22 traps from the
 * coverage matrix using saveStore progress. Never includes legacy archive packs.
 */
export function computeMasteryMap(content: LoadedContent, save: SaveState): MasteryMap {
  const concepts: ConceptMasteryEntry[] = content.coverageMatrix.concepts.map((concept) => {
      const tbIds = concept.linked_teaching_blocks.filter((id) =>
        Boolean(content.getTeachingBlock(id)),
      );
      const tbTotal = tbIds.length;
      const tbCompleted = tbIds.filter((id) => save.completedTeachingBlocks.includes(id)).length;
      const tbRatio = tbTotal > 0 ? tbCompleted / tbTotal : 0;

      const chIds = concept.linked_challenges.filter((id) => Boolean(content.getChallenge(id)));
      const chTotal = chIds.length;
      let chScoreSum = 0;
      let chAttempted = 0;
      let chPassed = 0;
      const failedChallengeIds: string[] = [];

      for (const chId of chIds) {
        const att = save.challengeAttempts[chId];
        if (att) {
          chAttempted += 1;
          chScoreSum += att.passed ? Math.max(100, att.bestScore) : att.bestScore;
          if (att.passed) chPassed += 1;
          else failedChallengeIds.push(chId);
        }
      }
      const chAvgScore = chTotal > 0 ? chScoreSum / chTotal : 0;

      let score = 0;
      if (tbTotal > 0 && chTotal > 0) {
        score = Math.round(tbRatio * 100 * 0.3 + chAvgScore * 0.7);
      } else if (tbTotal > 0) {
        score = Math.round(tbRatio * 100);
      } else if (chTotal > 0) {
        score = Math.round(chAvgScore);
      }

      const inWeakQueue = save.weakSpotQueue.some((w) => w.id === concept.id);
      const status: ConceptMasteryEntry['status'] =
        score >= 80 && !inWeakQueue && failedChallengeIds.length === 0
          ? 'mastered'
          : score >= 40 && !inWeakQueue
            ? 'progress'
            : 'weak';

      const firstTbId = tbIds[0];
      const {room, floor} = findRoomAndFloor(content, concept.subtopic_id, tbIds, chIds);
      const firstSlide = concept.slide_refs?.[0];

      const teleportLearn: TeleportTarget | null = room
        ? {
            floor,
            roomId: room.room_id,
            kind: 'learn',
            blockId: firstTbId ?? room.stations.learn[0],
            ...(firstSlide?.file ? {slideFile: firstSlide.file} : {}),
            ...(firstSlide?.pdf_pages?.[0] ? {slidePage: firstSlide.pdf_pages[0]} : {}),
          }
        : null;

      const teleportTask: TeleportTarget | null =
        room && room.stations.tasks[0]
          ? {
              floor,
              roomId: room.room_id,
              kind: 'task',
              levelId: room.stations.tasks[0],
            }
          : null;

      return {
        concept,
        floor,
        score,
        status,
        tbCompleted,
        tbTotal,
        chAttempted,
        chPassed,
        chTotal,
        chAvgScore: Math.round(chAvgScore),
        failedChallengeIds,
        teleportLearn,
        teleportTask,
      };
    });

  const traps: TrapMasteryEntry[] = content.coverageMatrix.traps.map((trap) => {
      const chIds = trap.linked_challenges.filter((id) => Boolean(content.getChallenge(id)));
      const chTotal = chIds.length;
      let chScoreSum = 0;
      let chAttempted = 0;
      let chPassed = 0;
      const failedChallengeIds: string[] = [];

      for (const chId of chIds) {
        const att = save.challengeAttempts[chId];
        if (att) {
          chAttempted += 1;
          chScoreSum += att.passed ? Math.max(100, att.bestScore) : att.bestScore;
          if (att.passed) chPassed += 1;
          else failedChallengeIds.push(chId);
        }
      }

      const inWeakQueue = save.weakSpotQueue.some((w) => w.id === trap.id);
      const triggered = inWeakQueue || failedChallengeIds.length > 0;
      const score = chTotal > 0 ? Math.round(chScoreSum / chTotal) : 0;

      const status: TrapMasteryEntry['status'] = triggered
        ? 'triggered'
        : chAttempted === 0
          ? 'unseen'
          : chPassed === chTotal || score >= 80
            ? 'avoided'
            : 'unseen';

      const {room, floor} = findRoomAndFloor(content, trap.subtopic_id, [], chIds);
      const firstTbId = room?.stations.learn[0];
      const firstTb = firstTbId ? content.getTeachingBlock(firstTbId) : undefined;
      const firstSlide = firstTb?.slide_refs?.[0];

      const teleportLearn: TeleportTarget | null = room
        ? {
            floor,
            roomId: room.room_id,
            kind: 'learn',
            blockId: firstTbId,
            ...(firstSlide?.file ? {slideFile: firstSlide.file} : {}),
            ...(firstSlide?.pdf_pages?.[0] ? {slidePage: firstSlide.pdf_pages[0]} : {}),
          }
        : null;

      const targetChallengeId = failedChallengeIds[0] ?? chIds[0];
      const teleportChallenge: TeleportTarget | null =
        room && targetChallengeId
          ? {
              floor,
              roomId: room.room_id,
              kind: 'workshop',
              challengeId: targetChallengeId,
            }
          : null;

      return {
        trap,
        floor,
        score,
        status,
        triggered,
        chAttempted,
        chPassed,
        chTotal,
        failedChallengeIds,
        teleportLearn,
        teleportChallenge,
      };
    });

  const byFloor: TopicMasterySummary[] = content.building.floors.map((floor) => {
    const fConcepts = concepts.filter((c) => c.floor === floor.floor);
    const fTraps = traps.filter((t) => t.floor === floor.floor);
    const conceptScore =
      fConcepts.length > 0
        ? Math.round(fConcepts.reduce((s, c) => s + c.score, 0) / fConcepts.length)
        : 0;
    const trapScore =
      fTraps.length > 0
        ? Math.round(fTraps.reduce((s, t) => s + t.score, 0) / fTraps.length)
        : conceptScore;
    const overallScore =
      fConcepts.length > 0 && fTraps.length > 0
        ? Math.round(conceptScore * 0.65 + trapScore * 0.35)
        : fConcepts.length > 0
          ? conceptScore
          : trapScore;

    return {
      floor: floor.floor,
      topicId: floor.topic_id,
      titleHe: floor.title_he,
      titleEn: floor.title_en,
      conceptScore,
      trapScore,
      overallScore,
      conceptCount: fConcepts.length,
      masteredConcepts: fConcepts.filter((c) => c.status === 'mastered').length,
      trapCount: fTraps.length,
      triggeredTraps: fTraps.filter((t) => t.triggered).length,
    };
  });

  const overallConceptScore =
    concepts.length > 0
      ? Math.round(concepts.reduce((s, c) => s + c.score, 0) / concepts.length)
      : 0;
  const overallTrapScore =
    traps.length > 0
      ? Math.round(traps.reduce((s, t) => s + t.score, 0) / traps.length)
      : 0;
  const masteredConceptCount = concepts.filter((c) => c.status === 'mastered').length;
  const triggeredTrapCount = traps.filter((t) => t.triggered).length;

  const guardianRatio =
    content.building.floors.length > 0
      ? save.clearedGuardians.length / content.building.floors.length
      : 0;
  const latestFinal = [...save.examHistory]
    .reverse()
    .find((a) => a.wingId === 'wing.final');
  const readinessAnchor = latestFinal
    ? Math.max(guardianRatio * 100, latestFinal.score)
    : guardianRatio * 100;

  const readinessPercent = Math.min(
    100,
    Math.round(overallConceptScore * 0.45 + overallTrapScore * 0.25 + readinessAnchor * 0.3),
  );

  return {
    concepts,
    traps,
    byFloor,
    overallConceptScore,
    overallTrapScore,
    masteredConceptCount,
    triggeredTrapCount,
    readinessPercent,
  };
}

export function buildReviewRoomData(
  content: LoadedContent,
  save: SaveState,
  mastery: MasteryMap = computeMasteryMap(content, save),
): ReviewRoomData {
  const missedChallenges: ReviewRoomData['missedChallenges'] = [];
  for (const [chId, att] of Object.entries(save.challengeAttempts)) {
    if (att.passed) continue;
    const ch = content.getChallenge(chId);
    if (!ch) continue;
    const {room, floor} = findRoomAndFloor(content, ch.subtopic_id, [], [ch.id]);
    const firstTbId = room?.stations.learn[0];
    const firstTb = firstTbId ? content.getTeachingBlock(firstTbId) : undefined;
    const firstSlide = firstTb?.slide_refs?.[0];

    missedChallenges.push({
      challenge: ch,
      floor,
      roomId: room?.room_id ?? null,
      attempts: att.attempts,
      bestScore: att.bestScore,
      teleportLearn: room
        ? {
            floor,
            roomId: room.room_id,
            kind: 'learn',
            blockId: firstTbId,
            ...(firstSlide?.file ? {slideFile: firstSlide.file} : {}),
            ...(firstSlide?.pdf_pages?.[0] ? {slidePage: firstSlide.pdf_pages[0]} : {}),
          }
        : null,
    });
  }

  missedChallenges.sort((a, b) => a.floor - b.floor || a.bestScore - b.bestScore);

  const triggeredTraps = mastery.traps
    .filter((t) => t.triggered)
    .sort((a, b) => a.floor - b.floor || a.score - b.score);

  const lowMasteryConcepts = mastery.concepts
    .filter((c) => c.score < 60)
    .sort((a, b) => {
      // Prioritize concepts with failed challenges or lower score first
      if (a.failedChallengeIds.length !== b.failedChallengeIds.length) {
        return b.failedChallengeIds.length - a.failedChallengeIds.length;
      }
      return a.score - b.score || a.floor - b.floor;
    });

  return {
    missedChallenges,
    triggeredTraps,
    lowMasteryConcepts,
  };
}
