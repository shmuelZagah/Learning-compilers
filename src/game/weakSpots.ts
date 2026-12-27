import type {Challenge, LoadedContent} from '../content/types';
import type {WeakSpotInput} from '../state/saveStore';

export interface ResolvedWeakSpot extends WeakSpotInput {
  slideLabel?: string;
}

/**
 * Resolves a failed challenge's `linked_traps[]` and `linked_concepts[]` into
 * weak-spot queue items with deep links back to the exact teaching block and
 * PDF slide page (read strictly from coverage_matrix + packs).
 */
export function resolveChallengeWeakSpots(
  challenge: Challenge,
  content: LoadedContent,
  roomId?: string | null,
): ResolvedWeakSpot[] {
  const results: ResolvedWeakSpot[] = [];

  const findRoomForBlock = (tbId?: string): string | undefined => {
    if (roomId) return roomId;
    if (!tbId) {
      const matchRoom = content.getRoom(challenge.subtopic_id);
      return matchRoom?.room_id;
    }
    for (const floor of content.building.floors) {
      for (const r of floor.rooms) {
        if (r.stations.learn.includes(tbId)) return r.room_id;
      }
    }
    return content.getRoom(challenge.subtopic_id)?.room_id;
  };

  // Helper: pick best teaching block & slide reference from a concept
  const pickBlockAndSlide = (conceptId?: string) => {
    const concept = conceptId ? content.getConcept(conceptId) : undefined;
    const tbId =
      concept?.linked_teaching_blocks?.[0] ??
      content.getRoom(challenge.subtopic_id)?.stations.learn[0];
    const tb = tbId ? content.getTeachingBlock(tbId) : undefined;
    const conceptSlide = concept?.slide_refs?.[0];
    const tbSlide = tb?.slide_refs?.[0];
    const slideFile = conceptSlide?.file ?? tbSlide?.file;
    const slidePage = conceptSlide?.pdf_pages?.[0] ?? tbSlide?.pdf_pages?.[0];
    return {
      teachingBlockId: tbId,
      roomId: findRoomForBlock(tbId),
      slideFile,
      slidePage,
      slideLabel: slideFile ? `${slideFile}${slidePage ? ` · עמ' ${slidePage}` : ''}` : undefined,
    };
  };

  for (const trapId of challenge.linked_traps ?? []) {
    const trap = content.getTrap(trapId);
    const trapConceptId = challenge.linked_concepts?.[0];
    const link = pickBlockAndSlide(trapConceptId);
    const trapRoom = trap ? content.getRoom(trap.subtopic_id) : undefined;
    const resolvedTbId = link.teachingBlockId ?? trapRoom?.stations.learn[0];
    const resolvedRoomId = trapRoom?.room_id ?? link.roomId;
    results.push({
      id: trapId,
      kind: 'trap',
      titleHe: trap?.title_he ?? trapId,
      reason: trap?.correct_reasoning.he ?? `מלכודת מקושרת לאתגר ${challenge.id}`,
      challengeId: challenge.id,
      ...(resolvedRoomId ? {roomId: resolvedRoomId} : {}),
      ...(resolvedTbId ? {teachingBlockId: resolvedTbId} : {}),
      ...(link.slideFile ? {slideFile: link.slideFile} : {}),
      ...(link.slidePage !== undefined ? {slidePage: link.slidePage} : {}),
      ...(link.slideLabel ? {slideLabel: link.slideLabel} : {}),
    });
  }

  for (const conceptId of challenge.linked_concepts ?? []) {
    const concept = content.getConcept(conceptId);
    const link = pickBlockAndSlide(conceptId);
    results.push({
      id: conceptId,
      kind: 'concept',
      titleHe: concept?.name_en ?? conceptId,
      reason: concept?.explanation_he.he ?? `מושג מקושר לאתגר ${challenge.id}`,
      challengeId: challenge.id,
      ...(link.roomId ? {roomId: link.roomId} : {}),
      ...(link.teachingBlockId ? {teachingBlockId: link.teachingBlockId} : {}),
      ...(link.slideFile ? {slideFile: link.slideFile} : {}),
      ...(link.slidePage !== undefined ? {slidePage: link.slidePage} : {}),
      ...(link.slideLabel ? {slideLabel: link.slideLabel} : {}),
    });
  }

  // Fallback if challenge has neither traps nor concepts listed
  if (results.length === 0) {
    const fallbackRoom = content.getRoom(challenge.subtopic_id);
    const tbId = fallbackRoom?.stations.learn[0];
    const tb = tbId ? content.getTeachingBlock(tbId) : undefined;
    const tbSlide = tb?.slide_refs?.[0];
    results.push({
      id: challenge.id,
      kind: 'challenge',
      titleHe: challenge.id,
      reason: 'נסה שוב לאחר חזרה על חומר החדר.',
      challengeId: challenge.id,
      ...(fallbackRoom ? {roomId: fallbackRoom.room_id} : {}),
      ...(tbId ? {teachingBlockId: tbId} : {}),
      ...(tbSlide?.file ? {slideFile: tbSlide.file} : {}),
      ...(tbSlide?.pdf_pages?.[0] ? {slidePage: tbSlide.pdf_pages[0]} : {}),
    });
  }

  return results;
}
