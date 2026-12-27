import type {
  Building,
  Challenge,
  ContentManifest,
  CoverageConcept,
  CoverageMatrix,
  CoverageTrap,
  Floor,
  GameLevel,
  LegacyPackEntry,
  LessonPack,
  LevelsFile,
  LoadedContent,
  Room,
  SourcesManifest,
  Syllabus,
  TeachingBlock,
} from './types';

export type JsonFetcher = <T>(relativePath: string) => Promise<T>;

export interface LoadContentOptions {
  baseUrl?: string;
  fetcher?: JsonFetcher;
  /** Off by default. Legacy superseded packs are excluded from primary lookups. */
  includeArchive?: boolean;
}

function normalizeBaseUrl(baseUrl: string): string {
  if (!baseUrl) return '/';
  return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
}

export function createBrowserFetcher(baseUrl = '/'): JsonFetcher {
  const base = normalizeBaseUrl(baseUrl);
  return async <T>(relativePath: string): Promise<T> => {
    const cleanPath = relativePath.replace(/^\/+/, '');
    const res = await fetch(`${base}${cleanPath}`);
    if (!res.ok) {
      throw new Error(`Failed to load ${cleanPath} (${res.status} ${res.statusText})`);
    }
    return (await res.json()) as T;
  };
}

export function indexContent(input: {
  manifest: ContentManifest;
  packs: LessonPack[];
  archivePacks: {entry: LegacyPackEntry; pack: LessonPack}[];
  syllabus: Syllabus;
  coverageMatrix: CoverageMatrix;
  building: Building;
  levelsFile: LevelsFile;
  sourcesManifest: SourcesManifest;
}): LoadedContent {
  const packMap = new Map<string, LessonPack>();
  const teachingBlockMap = new Map<string, TeachingBlock>();
  const challengeMap = new Map<string, Challenge>();
  const levelMap = new Map<string, GameLevel>();
  const roomMap = new Map<string, Room>();
  const floorMap = new Map<number, Floor>();
  const floorByTopicMap = new Map<string, Floor>();
  const floorForRoomMap = new Map<string, Floor>();
  const conceptMap = new Map<string, CoverageConcept>();
  const trapMap = new Map<string, CoverageTrap>();

  for (const pack of input.packs) {
    packMap.set(pack.topic_id, pack);
    for (const mod of pack.subtopic_modules) {
      for (const tb of mod.teaching_module) {
        teachingBlockMap.set(tb.id, tb);
      }
      for (const ch of mod.challenges) {
        challengeMap.set(ch.id, ch);
      }
    }
    for (const ch of pack.topic_exam_simulation) {
      challengeMap.set(ch.id, ch);
    }
  }

  for (const lvl of input.levelsFile.levels) {
    levelMap.set(lvl.id, lvl);
  }

  let roomCount = 0;
  for (const floor of input.building.floors) {
    floorMap.set(floor.floor, floor);
    floorByTopicMap.set(floor.topic_id, floor);
    for (const room of floor.rooms) {
      roomCount += 1;
      roomMap.set(room.room_id, room);
      floorForRoomMap.set(room.room_id, floor);
    }
  }

  for (const concept of input.coverageMatrix.concepts) {
    conceptMap.set(concept.id, concept);
  }

  for (const trap of input.coverageMatrix.traps) {
    trapMap.set(trap.id, trap);
  }

  return {
    manifest: input.manifest,
    packs: input.packs,
    archivePacks: input.archivePacks,
    syllabus: input.syllabus,
    coverageMatrix: input.coverageMatrix,
    building: input.building,
    levelsFile: input.levelsFile,
    sourcesManifest: input.sourcesManifest,
    counts: {
      primaryPacks: input.packs.length,
      archivePacks: input.archivePacks.length,
      teachingBlocks: teachingBlockMap.size,
      challenges: challengeMap.size,
      gameLevels: levelMap.size,
      concepts: conceptMap.size,
      traps: trapMap.size,
      missingSlideItems: input.coverageMatrix.missing_slide_items.length,
      floors: input.building.floors.length,
      rooms: roomCount,
    },
    getPack: (topicId) => packMap.get(topicId),
    getTeachingBlock: (id) => teachingBlockMap.get(id),
    getChallenge: (id) => challengeMap.get(id),
    getLevel: (id) => levelMap.get(id),
    getRoom: (roomId) => roomMap.get(roomId),
    getFloor: (floorNumber) => floorMap.get(floorNumber),
    getFloorByTopic: (topicId) => floorByTopicMap.get(topicId),
    getFloorForRoom: (roomId) => floorForRoomMap.get(roomId),
    getConcept: (id) => conceptMap.get(id),
    getTrap: (id) => trapMap.get(id),
    getAllTeachingBlocks: () => Array.from(teachingBlockMap.values()),
    getAllChallenges: () => Array.from(challengeMap.values()),
    getAllLevels: () => Array.from(levelMap.values()),
  };
}

/**
 * Loads content_manifest.json, every pack in primary_packs sorted by order
 * (00..10), syllabus, coverage_matrix, building, levels, and sources manifest.
 * Excludes legacy_superseded_packs unless includeArchive is explicitly true.
 */
export async function loadContent(options: LoadContentOptions = {}): Promise<LoadedContent> {
  const fetcher = options.fetcher ?? createBrowserFetcher(options.baseUrl ?? '/');
  const includeArchive = options.includeArchive === true;

  const manifest = await fetcher<ContentManifest>('content_manifest.json');
  const orderedEntries = [...manifest.primary_packs].sort((a, b) => a.order - b.order);

  const [packs, syllabus, coverageMatrix, building, levelsFile, sourcesManifest, archivePacks] =
    await Promise.all([
      Promise.all(orderedEntries.map((entry) => fetcher<LessonPack>(entry.file))),
      fetcher<Syllabus>('curriculum/syllabus.json'),
      fetcher<CoverageMatrix>('curriculum/coverage_matrix.json'),
      fetcher<Building>('game/building.json'),
      fetcher<LevelsFile>('game/levels.json'),
      fetcher<SourcesManifest>('sources/manifest.json'),
      includeArchive
        ? Promise.all(
            manifest.legacy_superseded_packs.map(async (entry) => ({
              entry,
              pack: await fetcher<LessonPack>(entry.file),
            })),
          )
        : Promise.resolve([]),
    ]);

  return indexContent({
    manifest,
    packs,
    archivePacks,
    syllabus,
    coverageMatrix,
    building,
    levelsFile,
    sourcesManifest,
  });
}

/**
 * Resolves a slide PDF filename (e.g. "03-parsing-bottomup.pdf" or "10-memory+oop.pdf")
 * to its served static URL path.
 */
export function getSlidePdfUrl(filename: string, baseUrl = '/'): string {
  const base = normalizeBaseUrl(baseUrl);
  return `${base}sources/slides/${encodeURIComponent(filename)}`;
}

export function getExamPdfUrl(filename: string, baseUrl = '/'): string {
  const base = normalizeBaseUrl(baseUrl);
  return `${base}sources/exams/${encodeURIComponent(filename)}`;
}
