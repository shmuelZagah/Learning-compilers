export const SAVE_STORAGE_KEY = 'compiler_quest_save_v1';
export const SAVE_SCHEMA_VERSION = 1;

export interface LevelResult {
  stars: 0 | 1 | 2 | 3;
  mistakes: number;
  bestTimeMs: number | null;
  attempts: number;
  cleared: boolean;
  updatedAt: string;
}

export interface ChallengeAttempt {
  attempts: number;
  bestScore: number;
  passed: boolean;
  lastAttemptAt: string;
}

export interface WeakSpotItem {
  id: string;
  kind: 'challenge' | 'level' | 'concept' | 'trap';
  reason?: string;
  titleHe?: string;
  challengeId?: string;
  roomId?: string;
  teachingBlockId?: string;
  slideFile?: string;
  slidePage?: number;
  addedAt: string;
  attempts: number;
}

export interface SaveSettings {
  sound: boolean;
  reducedMotion: boolean;
  mouseSensitivity: number;
  mode2D: boolean;
}

export interface GlossaryEntry {
  term: string;
  blockId: string;
  blockTitleHe: string;
  contextHe: string;
  roomId: string | null;
  metAt: string;
}

export interface ExamTopicScore {
  floor: number;
  topicId: string;
  titleHe: string;
  score: number;
  correct: number;
  total: number;
}

export interface ExamAttemptRecord {
  id: string;
  wingId: 'wing.speed' | 'wing.rematch' | 'wing.final';
  timestamp: string;
  elapsedMs: number;
  timedOut: boolean;
  score: number;
  speedScore?: number;
  rematchScore?: number;
  passed?: boolean;
  topicScores: ExamTopicScore[];
  weakConceptIds: string[];
  weakTrapIds: string[];
}

export interface SaveState {
  version: number;
  updatedAt: string;
  xp: number;
  completedTeachingBlocks: string[];
  levelResults: Record<string, LevelResult>;
  challengeAttempts: Record<string, ChallengeAttempt>;
  clearedRooms: string[];
  clearedFloors: number[];
  clearedGuardians: number[];
  weakSpotQueue: WeakSpotItem[];
  seenNarratives: number[];
  skippedLearnRooms: string[];
  glossaryEntries: GlossaryEntry[];
  examHistory: ExamAttemptRecord[];
  settings: SaveSettings;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DEFAULT_SETTINGS: SaveSettings = {
  sound: true,
  reducedMotion: false,
  mouseSensitivity: 1.0,
  mode2D: false,
};

function nowIso(): string {
  return new Date().toISOString();
}

function uniqueSortedStrings(items: string[]): string[] {
  return Array.from(new Set(items)).sort();
}

function uniqueSortedNumbers(items: number[]): number[] {
  return Array.from(new Set(items)).sort((a, b) => a - b);
}

function clampSensitivity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SETTINGS.mouseSensitivity;
  return Math.min(3, Math.max(0.2, Math.round(value * 100) / 100));
}

function clampStars(value: number): 0 | 1 | 2 | 3 {
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value);
  if (rounded <= 0) return 0;
  if (rounded >= 3) return 3;
  return rounded as 1 | 2;
}

export function createDefaultSave(timestamp = nowIso()): SaveState {
  return {
    version: SAVE_SCHEMA_VERSION,
    updatedAt: timestamp,
    xp: 0,
    completedTeachingBlocks: [],
    levelResults: {},
    challengeAttempts: {},
    clearedRooms: [],
    clearedFloors: [],
    clearedGuardians: [],
    weakSpotQueue: [],
    seenNarratives: [],
    skippedLearnRooms: [],
    glossaryEntries: [],
    examHistory: [],
    settings: {...DEFAULT_SETTINGS},
  };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function normalizeLevelResult(raw: unknown): LevelResult | null {
  if (!isPlainObject(raw)) return null;
  const stars = clampStars(typeof raw.stars === 'number' ? raw.stars : 0);
  const mistakes =
    typeof raw.mistakes === 'number' && Number.isFinite(raw.mistakes) && raw.mistakes >= 0
      ? Math.floor(raw.mistakes)
      : 0;
  const bestTimeMs =
    typeof raw.bestTimeMs === 'number' && Number.isFinite(raw.bestTimeMs) && raw.bestTimeMs >= 0
      ? Math.round(raw.bestTimeMs)
      : null;
  const attempts =
    typeof raw.attempts === 'number' && Number.isFinite(raw.attempts) && raw.attempts >= 0
      ? Math.floor(raw.attempts)
      : 1;
  const cleared = Boolean(raw.cleared);
  const updatedAt = typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : nowIso();
  return {stars, mistakes, bestTimeMs, attempts, cleared, updatedAt};
}

function normalizeChallengeAttempt(raw: unknown): ChallengeAttempt | null {
  if (!isPlainObject(raw)) return null;
  const attempts =
    typeof raw.attempts === 'number' && Number.isFinite(raw.attempts) && raw.attempts >= 0
      ? Math.floor(raw.attempts)
      : 1;
  const bestScore =
    typeof raw.bestScore === 'number' && Number.isFinite(raw.bestScore)
      ? Math.min(100, Math.max(0, Math.round(raw.bestScore)))
      : 0;
  const passed = Boolean(raw.passed);
  const lastAttemptAt =
    typeof raw.lastAttemptAt === 'string' && raw.lastAttemptAt ? raw.lastAttemptAt : nowIso();
  return {attempts, bestScore, passed, lastAttemptAt};
}

function normalizeWeakSpot(raw: unknown): WeakSpotItem | null {
  if (!isPlainObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  const kind: WeakSpotItem['kind'] =
    raw.kind === 'challenge' ||
    raw.kind === 'level' ||
    raw.kind === 'concept' ||
    raw.kind === 'trap'
      ? raw.kind
      : 'challenge';
  const reason = typeof raw.reason === 'string' ? raw.reason : undefined;
  const titleHe = typeof raw.titleHe === 'string' ? raw.titleHe : undefined;
  const challengeId = typeof raw.challengeId === 'string' ? raw.challengeId : undefined;
  const roomId = typeof raw.roomId === 'string' ? raw.roomId : undefined;
  const teachingBlockId =
    typeof raw.teachingBlockId === 'string' ? raw.teachingBlockId : undefined;
  const slideFile = typeof raw.slideFile === 'string' ? raw.slideFile : undefined;
  const slidePage =
    typeof raw.slidePage === 'number' && Number.isFinite(raw.slidePage) && raw.slidePage >= 1
      ? Math.floor(raw.slidePage)
      : undefined;
  const addedAt = typeof raw.addedAt === 'string' && raw.addedAt ? raw.addedAt : nowIso();
  const attempts =
    typeof raw.attempts === 'number' && Number.isFinite(raw.attempts) && raw.attempts >= 0
      ? Math.floor(raw.attempts)
      : 0;
  return {
    id: raw.id,
    kind,
    ...(reason ? {reason} : {}),
    ...(titleHe ? {titleHe} : {}),
    ...(challengeId ? {challengeId} : {}),
    ...(roomId ? {roomId} : {}),
    ...(teachingBlockId ? {teachingBlockId} : {}),
    ...(slideFile ? {slideFile} : {}),
    ...(slidePage !== undefined ? {slidePage} : {}),
    addedAt,
    attempts,
  };
}

export function validateAndMigrateSave(raw: unknown):
  | {ok: true; state: SaveState}
  | {ok: false; error: string} {
  if (!isPlainObject(raw)) {
    return {ok: false, error: 'קובץ השמירה אינו אובייקט JSON תקין.'};
  }
  const version = raw.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return {ok: false, error: 'חסר מספר גרסה תקין בשמירה (version).'};
  }
  if (version > SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `גרסת השמירה (${version}) חדשה יותר מהגרסה הנתמכת (${SAVE_SCHEMA_VERSION}).`,
    };
  }

  const base = createDefaultSave(
    typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : nowIso(),
  );

  base.xp =
    typeof raw.xp === 'number' && Number.isFinite(raw.xp) && raw.xp >= 0 ? Math.floor(raw.xp) : 0;

  if (Array.isArray(raw.completedTeachingBlocks)) {
    base.completedTeachingBlocks = uniqueSortedStrings(
      raw.completedTeachingBlocks.filter((x): x is string => typeof x === 'string' && x.length > 0),
    );
  }

  if (isPlainObject(raw.levelResults)) {
    for (const [id, entry] of Object.entries(raw.levelResults)) {
      const normalized = normalizeLevelResult(entry);
      if (normalized) base.levelResults[id] = normalized;
    }
  }

  if (isPlainObject(raw.challengeAttempts)) {
    for (const [id, entry] of Object.entries(raw.challengeAttempts)) {
      const normalized = normalizeChallengeAttempt(entry);
      if (normalized) base.challengeAttempts[id] = normalized;
    }
  }

  if (Array.isArray(raw.clearedRooms)) {
    base.clearedRooms = uniqueSortedStrings(
      raw.clearedRooms.filter((x): x is string => typeof x === 'string' && x.length > 0),
    );
  }

  if (Array.isArray(raw.clearedFloors)) {
    base.clearedFloors = uniqueSortedNumbers(
      raw.clearedFloors.filter((x): x is number => typeof x === 'number' && Number.isInteger(x)),
    );
  }

  if (Array.isArray(raw.clearedGuardians)) {
    base.clearedGuardians = uniqueSortedNumbers(
      raw.clearedGuardians.filter(
        (x): x is number => typeof x === 'number' && Number.isInteger(x),
      ),
    );
  }

  if (Array.isArray(raw.weakSpotQueue)) {
    const seen = new Set<string>();
    const items: WeakSpotItem[] = [];
    for (const entry of raw.weakSpotQueue) {
      const normalized = normalizeWeakSpot(entry);
      if (normalized && !seen.has(normalized.id)) {
        seen.add(normalized.id);
        items.push(normalized);
      }
    }
    base.weakSpotQueue = items;
  }

  if (Array.isArray(raw.seenNarratives)) {
    base.seenNarratives = uniqueSortedNumbers(
      raw.seenNarratives.filter(
        (x): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0,
      ),
    );
  }

  if (Array.isArray(raw.skippedLearnRooms)) {
    base.skippedLearnRooms = uniqueSortedStrings(
      raw.skippedLearnRooms.filter((x): x is string => typeof x === 'string' && x.length > 0),
    );
  }

  if (Array.isArray(raw.glossaryEntries)) {
    const seenTerms = new Set<string>();
    const entries: GlossaryEntry[] = [];
    for (const item of raw.glossaryEntries) {
      if (!isPlainObject(item)) continue;
      if (typeof item.term !== 'string' || !item.term.trim()) continue;
      const key = item.term.trim().toLowerCase();
      if (seenTerms.has(key)) continue;
      seenTerms.add(key);
      entries.push({
        term: item.term.trim(),
        blockId: typeof item.blockId === 'string' ? item.blockId : '',
        blockTitleHe: typeof item.blockTitleHe === 'string' ? item.blockTitleHe : '',
        contextHe: typeof item.contextHe === 'string' ? item.contextHe : '',
        roomId: typeof item.roomId === 'string' ? item.roomId : null,
        metAt: typeof item.metAt === 'string' && item.metAt ? item.metAt : nowIso(),
      });
    }
    base.glossaryEntries = entries.sort((a, b) => a.term.localeCompare(b.term));
  }

  if (Array.isArray(raw.examHistory)) {
    const history: ExamAttemptRecord[] = [];
    for (const item of raw.examHistory) {
      if (!isPlainObject(item)) continue;
      if (
        item.wingId !== 'wing.speed' &&
        item.wingId !== 'wing.rematch' &&
        item.wingId !== 'wing.final'
      ) {
        continue;
      }
      const topicScores: ExamTopicScore[] = Array.isArray(item.topicScores)
        ? item.topicScores
            .filter(isPlainObject)
            .map((ts) => ({
              floor: typeof ts.floor === 'number' && Number.isFinite(ts.floor) ? ts.floor : 0,
              topicId: typeof ts.topicId === 'string' ? ts.topicId : '',
              titleHe: typeof ts.titleHe === 'string' ? ts.titleHe : '',
              score:
                typeof ts.score === 'number' && Number.isFinite(ts.score)
                  ? Math.min(100, Math.max(0, Math.round(ts.score)))
                  : 0,
              correct:
                typeof ts.correct === 'number' && Number.isFinite(ts.correct) ? ts.correct : 0,
              total: typeof ts.total === 'number' && Number.isFinite(ts.total) ? ts.total : 0,
            }))
        : [];
      history.push({
        id: typeof item.id === 'string' && item.id ? item.id : `exam-${history.length + 1}`,
        wingId: item.wingId,
        timestamp: typeof item.timestamp === 'string' && item.timestamp ? item.timestamp : nowIso(),
        elapsedMs:
          typeof item.elapsedMs === 'number' && Number.isFinite(item.elapsedMs) && item.elapsedMs >= 0
            ? Math.round(item.elapsedMs)
            : 0,
        timedOut: Boolean(item.timedOut),
        score:
          typeof item.score === 'number' && Number.isFinite(item.score)
            ? Math.min(100, Math.max(0, Math.round(item.score)))
            : 0,
        ...(typeof item.speedScore === 'number' && Number.isFinite(item.speedScore)
          ? {speedScore: Math.min(100, Math.max(0, Math.round(item.speedScore)))}
          : {}),
        ...(typeof item.rematchScore === 'number' && Number.isFinite(item.rematchScore)
          ? {rematchScore: Math.min(100, Math.max(0, Math.round(item.rematchScore)))}
          : {}),
        ...(typeof item.passed === 'boolean' ? {passed: item.passed} : {}),
        topicScores,
        weakConceptIds: Array.isArray(item.weakConceptIds)
          ? item.weakConceptIds.filter((x): x is string => typeof x === 'string')
          : [],
        weakTrapIds: Array.isArray(item.weakTrapIds)
          ? item.weakTrapIds.filter((x): x is string => typeof x === 'string')
          : [],
      });
    }
    base.examHistory = history;
  }

  if (isPlainObject(raw.settings)) {
    base.settings = {
      sound: typeof raw.settings.sound === 'boolean' ? raw.settings.sound : DEFAULT_SETTINGS.sound,
      reducedMotion:
        typeof raw.settings.reducedMotion === 'boolean'
          ? raw.settings.reducedMotion
          : DEFAULT_SETTINGS.reducedMotion,
      mouseSensitivity:
        typeof raw.settings.mouseSensitivity === 'number'
          ? clampSensitivity(raw.settings.mouseSensitivity)
          : DEFAULT_SETTINGS.mouseSensitivity,
      mode2D:
        typeof raw.settings.mode2D === 'boolean' ? raw.settings.mode2D : DEFAULT_SETTINGS.mode2D,
    };
  }

  return {ok: true, state: base};
}

export function exportSaveJson(state: SaveState): string {
  return JSON.stringify(state, null, 2);
}

export function importSaveJson(rawText: string):
  | {ok: true; state: SaveState}
  | {ok: false; error: string} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {ok: false, error: 'שגיאה בפענוח קובץ JSON.'};
  }
  return validateAndMigrateSave(parsed);
}

export function addXp(state: SaveState, delta: number, timestamp = nowIso()): SaveState {
  if (!Number.isFinite(delta) || delta === 0) return state;
  return {
    ...state,
    xp: Math.max(0, Math.floor(state.xp + delta)),
    updatedAt: timestamp,
  };
}

export function completeTeachingBlock(
  state: SaveState,
  tbId: string,
  xpReward = 10,
  timestamp = nowIso(),
): SaveState {
  if (state.completedTeachingBlocks.includes(tbId)) return state;
  return {
    ...state,
    xp: Math.max(0, state.xp + Math.max(0, Math.floor(xpReward))),
    completedTeachingBlocks: uniqueSortedStrings([...state.completedTeachingBlocks, tbId]),
    updatedAt: timestamp,
  };
}

export function uncompleteTeachingBlock(
  state: SaveState,
  tbId: string,
  timestamp = nowIso(),
): SaveState {
  if (!state.completedTeachingBlocks.includes(tbId)) return state;
  return {
    ...state,
    completedTeachingBlocks: state.completedTeachingBlocks.filter((id) => id !== tbId),
    updatedAt: timestamp,
  };
}

export function recordLevelResult(
  state: SaveState,
  levelId: string,
  input: {
    stars: 0 | 1 | 2 | 3;
    mistakes: number;
    timeMs?: number | null;
    cleared: boolean;
    xpReward?: number;
  },
  timestamp = nowIso(),
): SaveState {
  const prev = state.levelResults[levelId];
  const incomingTime =
    typeof input.timeMs === 'number' && Number.isFinite(input.timeMs) && input.timeMs >= 0
      ? Math.round(input.timeMs)
      : null;

  const bestTimeMs =
    prev?.bestTimeMs != null && incomingTime != null
      ? Math.min(prev.bestTimeMs, incomingTime)
      : (incomingTime ?? prev?.bestTimeMs ?? null);

  const nextResult: LevelResult = {
    stars: Math.max(prev?.stars ?? 0, clampStars(input.stars)) as 0 | 1 | 2 | 3,
    mistakes: prev ? Math.min(prev.mistakes, Math.max(0, Math.floor(input.mistakes))) : Math.max(0, Math.floor(input.mistakes)),
    bestTimeMs,
    attempts: (prev?.attempts ?? 0) + 1,
    cleared: Boolean(prev?.cleared || input.cleared),
    updatedAt: timestamp,
  };

  const newlyCleared = input.cleared && !prev?.cleared;
  const xpGain = newlyCleared ? Math.max(0, Math.floor(input.xpReward ?? 0)) : 0;

  return {
    ...state,
    xp: state.xp + xpGain,
    levelResults: {
      ...state.levelResults,
      [levelId]: nextResult,
    },
    updatedAt: timestamp,
  };
}

export function recordChallengeAttempt(
  state: SaveState,
  challengeId: string,
  input: {
    score: number;
    passed: boolean;
    xpReward?: number;
  },
  timestamp = nowIso(),
): SaveState {
  const prev = state.challengeAttempts[challengeId];
  const score = Math.min(100, Math.max(0, Math.round(input.score)));
  const nextAttempt: ChallengeAttempt = {
    attempts: (prev?.attempts ?? 0) + 1,
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    passed: Boolean(prev?.passed || input.passed),
    lastAttemptAt: timestamp,
  };

  const newlyPassed = input.passed && !prev?.passed;
  const xpGain = newlyPassed ? Math.max(0, Math.floor(input.xpReward ?? 0)) : 0;

  return {
    ...state,
    xp: state.xp + xpGain,
    challengeAttempts: {
      ...state.challengeAttempts,
      [challengeId]: nextAttempt,
    },
    weakSpotQueue: input.passed
      ? state.weakSpotQueue.filter((item) => item.id !== challengeId)
      : state.weakSpotQueue,
    updatedAt: timestamp,
  };
}

export function markRoomCleared(
  state: SaveState,
  roomId: string,
  timestamp = nowIso(),
): SaveState {
  if (state.clearedRooms.includes(roomId)) return state;
  return {
    ...state,
    clearedRooms: uniqueSortedStrings([...state.clearedRooms, roomId]),
    updatedAt: timestamp,
  };
}

export function markFloorCleared(
  state: SaveState,
  floorNumber: number,
  timestamp = nowIso(),
): SaveState {
  if (state.clearedFloors.includes(floorNumber)) return state;
  return {
    ...state,
    clearedFloors: uniqueSortedNumbers([...state.clearedFloors, floorNumber]),
    updatedAt: timestamp,
  };
}

export function markGuardianCleared(
  state: SaveState,
  floorNumber: number,
  timestamp = nowIso(),
): SaveState {
  if (state.clearedGuardians.includes(floorNumber)) return state;
  return {
    ...state,
    clearedGuardians: uniqueSortedNumbers([...state.clearedGuardians, floorNumber]),
    updatedAt: timestamp,
  };
}

export function markNarrativeSeen(
  state: SaveState,
  floorNumber: number,
  timestamp = nowIso(),
): SaveState {
  if (state.seenNarratives.includes(floorNumber)) return state;
  return {
    ...state,
    seenNarratives: uniqueSortedNumbers([...state.seenNarratives, floorNumber]),
    updatedAt: timestamp,
  };
}

export function setRoomLearnSkipped(
  state: SaveState,
  roomId: string,
  skipped: boolean,
  timestamp = nowIso(),
): SaveState {
  const exists = state.skippedLearnRooms.includes(roomId);
  if (skipped && exists) return state;
  if (!skipped && !exists) return state;
  return {
    ...state,
    skippedLearnRooms: skipped
      ? uniqueSortedStrings([...state.skippedLearnRooms, roomId])
      : state.skippedLearnRooms.filter((id) => id !== roomId),
    updatedAt: timestamp,
  };
}

export function recordMetGlossaryTerms(
  state: SaveState,
  incoming: Omit<GlossaryEntry, 'metAt'>[],
  timestamp = nowIso(),
): SaveState {
  if (incoming.length === 0) return state;
  const byKey = new Map<string, GlossaryEntry>();
  for (const existing of state.glossaryEntries) {
    byKey.set(existing.term.toLowerCase(), existing);
  }
  let changed = false;
  for (const item of incoming) {
    const clean = item.term.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!byKey.has(key)) {
      byKey.set(key, {
        term: clean,
        blockId: item.blockId,
        blockTitleHe: item.blockTitleHe,
        contextHe: item.contextHe,
        roomId: item.roomId,
        metAt: timestamp,
      });
      changed = true;
    }
  }
  if (!changed) return state;
  return {
    ...state,
    glossaryEntries: Array.from(byKey.values()).sort((a, b) => a.term.localeCompare(b.term)),
    updatedAt: timestamp,
  };
}

export type WeakSpotInput = Omit<WeakSpotItem, 'addedAt' | 'attempts'>;

export function enqueueWeakSpot(
  state: SaveState,
  item: WeakSpotInput,
  timestamp = nowIso(),
): SaveState {
  const existing = state.weakSpotQueue.find((w) => w.id === item.id);
  if (existing) {
    return {
      ...state,
      weakSpotQueue: state.weakSpotQueue.map((w) =>
        w.id === item.id
          ? {
              ...w,
              reason: item.reason ?? w.reason,
              titleHe: item.titleHe ?? w.titleHe,
              challengeId: item.challengeId ?? w.challengeId,
              roomId: item.roomId ?? w.roomId,
              teachingBlockId: item.teachingBlockId ?? w.teachingBlockId,
              slideFile: item.slideFile ?? w.slideFile,
              slidePage: item.slidePage ?? w.slidePage,
              attempts: w.attempts + 1,
            }
          : w,
      ),
      updatedAt: timestamp,
    };
  }
  return {
    ...state,
    weakSpotQueue: [
      ...state.weakSpotQueue,
      {
        ...item,
        addedAt: timestamp,
        attempts: 1,
      },
    ],
    updatedAt: timestamp,
  };
}

export function enqueueWeakSpots(
  state: SaveState,
  items: WeakSpotInput[],
  timestamp = nowIso(),
): SaveState {
  let next = state;
  for (const item of items) {
    next = enqueueWeakSpot(next, item, timestamp);
  }
  return next;
}

export function removeWeakSpot(
  state: SaveState,
  id: string,
  timestamp = nowIso(),
): SaveState {
  if (!state.weakSpotQueue.some((w) => w.id === id)) return state;
  return {
    ...state,
    weakSpotQueue: state.weakSpotQueue.filter((w) => w.id !== id),
    updatedAt: timestamp,
  };
}

export function recordExamAttempt(
  state: SaveState,
  record: Omit<ExamAttemptRecord, 'id' | 'timestamp'> &
    Partial<Pick<ExamAttemptRecord, 'id' | 'timestamp'>>,
  timestamp = nowIso(),
): SaveState {
  const entry: ExamAttemptRecord = {
    ...record,
    id: record.id ?? `exam-${Date.now()}-${state.examHistory.length + 1}`,
    timestamp: record.timestamp ?? timestamp,
  };
  return {
    ...state,
    examHistory: [...state.examHistory, entry],
    updatedAt: timestamp,
  };
}

export function updateSettings(
  state: SaveState,
  patch: Partial<SaveSettings>,
  timestamp = nowIso(),
): SaveState {
  return {
    ...state,
    settings: {
      sound: patch.sound ?? state.settings.sound,
      reducedMotion: patch.reducedMotion ?? state.settings.reducedMotion,
      mouseSensitivity:
        patch.mouseSensitivity !== undefined
          ? clampSensitivity(patch.mouseSensitivity)
          : state.settings.mouseSensitivity,
      mode2D: patch.mode2D ?? state.settings.mode2D,
    },
    updatedAt: timestamp,
  };
}

export interface SaveStore {
  load(): SaveState;
  save(state: SaveState): void;
  reset(): SaveState;
  exportJson(state?: SaveState): string;
  importJson(rawText: string): {ok: true; state: SaveState} | {ok: false; error: string};
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createSaveStore(
  storage: StorageLike | null = getBrowserStorage(),
  key = SAVE_STORAGE_KEY,
): SaveStore {
  return {
    load(): SaveState {
      if (!storage) return createDefaultSave();
      try {
        const raw = storage.getItem(key);
        if (!raw) return createDefaultSave();
        const result = importSaveJson(raw);
        return result.ok ? result.state : createDefaultSave();
      } catch {
        return createDefaultSave();
      }
    },
    save(state: SaveState): void {
      if (!storage) return;
      try {
        storage.setItem(key, exportSaveJson(state));
      } catch {
        // Ignore storage quota or private browsing errors gracefully
      }
    },
    reset(): SaveState {
      const fresh = createDefaultSave();
      if (storage) {
        try {
          storage.removeItem(key);
          storage.setItem(key, exportSaveJson(fresh));
        } catch {
          // Ignore storage errors gracefully
        }
      }
      return fresh;
    },
    exportJson(state?: SaveState): string {
      return exportSaveJson(state ?? this.load());
    },
    importJson(rawText: string) {
      const result = importSaveJson(rawText);
      if (result.ok) {
        this.save(result.state);
      }
      return result;
    },
  };
}
