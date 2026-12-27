export type {
  BiDiText,
  Challenge,
  ChallengeId,
  ChallengeTier,
  ConceptId,
  CoverageConcept,
  CoverageMatrix,
  CoverageTrap,
  ExamRef,
  GradingSpec,
  InteractionType,
  LessonPack,
  MissingSlideItem,
  SlideRef,
  SubtopicId,
  SubtopicModule,
  Syllabus,
  SyllabusSubtopic,
  SyllabusTopic,
  TeachingBlock,
  TeachingBlockId,
  TopicId,
  TrapId,
} from '../../schemas/types';

import type {
  BiDiText,
  Challenge,
  CoverageConcept,
  CoverageMatrix,
  CoverageTrap,
  LessonPack,
  Syllabus,
  TeachingBlock,
  TopicId,
} from '../../schemas/types';

export interface ManifestPackEntry {
  order: number;
  topic_id: TopicId;
  file: string;
  qa_report: string | null;
  qa_status: string;
  teaching_blocks: number;
  challenges: number;
  challenge_minutes: number;
}

export interface LegacyPackEntry {
  topic_id: TopicId;
  file: string;
  qa_report: string | null;
  status: string;
  superseded_by: string[];
  teaching_blocks: number;
  challenges: number;
  challenge_minutes: number;
  builder_instruction: string;
}

export interface ContentManifest {
  manifest_version: string;
  project: string;
  generated_at: string;
  ui_direction: 'rtl';
  technical_terms_language: 'en';
  handoff_status: string;
  source_of_truth_files: string[];
  primary_packs: ManifestPackEntry[];
  legacy_superseded_packs: LegacyPackEntry[];
  deferred_topics_not_yet_generated: string[];
  totals: {
    teaching_blocks: number;
    challenges: number;
    game_levels: number;
  };
}

export interface RoomStations {
  learn: string[];
  tasks: string[];
  door_riddle: string[];
  workshop: string[];
}

export interface DoorRule {
  all_tasks_cleared: boolean;
  riddle_min_correct: number;
}

export interface Room {
  room_id: string;
  title_he: string;
  enter_requires: string[];
  stations: RoomStations;
  door_rule: DoorRule;
}

export interface Guardian {
  challenge_ids: string[];
  pass_rule: string;
}

export interface Floor {
  floor: number;
  topic_id: TopicId;
  title_he: string;
  title_en: string;
  place_he: string;
  zone_id: string;
  ambient_theme: string;
  narrative_he: BiDiText;
  rooms: Room[];
  guardian: Guardian;
  elevator_unlocks_after: string;
}

export interface ExamWing {
  id: string;
  title_he: string;
  kind: 'timed_quiz' | 'timed_levels' | 'mock_exam';
  pool?: string[];
  draw?: number;
  level_ids?: string[];
  parts?: string[];
  weights?: Record<string, number>;
  pass_percent?: number;
  minutes?: number;
  hints?: boolean;
  note_he: string;
}

export interface ExamFloor {
  floor: number;
  title_he: string;
  place_he: string;
  requires: string;
  wings: ExamWing[];
  exam_sources: string[];
  weak_topic_report: boolean;
}

export interface Building {
  schema: 'game-building/1';
  floors: Floor[];
  exam_floor: ExamFloor;
}

export type LevelRenderer = 'color' | 'cutter' | 'router' | 'slots' | 'steps' | 'table';

interface BaseGameLevel {
  id: string;
  room: string;
  renderer: LevelRenderer;
  difficulty: number;
  title_he: string;
  goal_he: string;
  why_he?: string;
}

export interface RouterLevel extends BaseGameLevel {
  renderer: 'router';
  bins: string[];
  items: {label: string; bin: string; why_he?: string}[];
}

export interface CutterLevel extends BaseGameLevel {
  renderer: 'cutter';
  rules: {token: string; regex: string}[];
  input: string;
  solution: {start: number; end: number; lexeme: string; token: string}[];
}

export interface StepsLevel extends BaseGameLevel {
  renderer: 'steps';
  steps: {
    show?: Record<string, string[]>;
    ask_he: string;
    choices: string[];
    answer: string[];
    multi?: boolean;
    why_he?: string;
  }[];
  dfa?: {
    states: string[];
    accepting: number[];
    transitions: [number, string, number | null][];
  };
  result?: string;
  accepted?: boolean;
  state_count?: number;
  lr1_states?: number;
  lalr_states?: number;
  lalr_conflict?: boolean;
  graph?: {
    nodes: string[];
    edges: [string, string][];
    roots: string[];
  };
  blocks?: [string, number, number][];
  cfg_edges?: [string, string][];
}

export type SlotLine =
  | {fixed: string}
  | {
      prefix: string;
      options: string[];
      answer: string;
      why_he?: string;
    };

export interface SlotsLevel extends BaseGameLevel {
  renderer: 'slots';
  show?: Record<string, string[]>;
  lines: SlotLine[];
}

export interface TableLevel extends BaseGameLevel {
  renderer: 'table';
  show?: Record<string, string[]>;
  columns: string[];
  rows: string[];
  chips?: string[];
  answer: Record<string, Record<string, string[]>>;
}

export interface ColorLevel extends BaseGameLevel {
  renderer: 'color';
  code?: string[];
  live_out?: string[];
  nodes: string[];
  edges: [string, string][];
  k: number;
  example_solution: Record<string, number>;
}

export type GameLevel =
  | RouterLevel
  | CutterLevel
  | StepsLevel
  | SlotsLevel
  | TableLevel
  | ColorLevel;

export interface LevelsFile {
  schema: 'game-levels/1';
  renderers: LevelRenderer[];
  levels: GameLevel[];
}

export interface SourceLecture {
  topic_id: string;
  filename: string;
  target_path: string;
  page_count: number;
  sha256: string;
  anomalies: string[];
}

export interface SourceExam {
  exam_id: string;
  original_filename?: string;
  original_filename_repr?: string;
  normalized_filename: string;
  target_path: string;
  language: 'he' | 'en';
  term_label: string;
  page_count: number;
  sha256: string;
  encoding_note: string;
}

export interface SourcesManifest {
  schema_version: string;
  source_archive_filename: string;
  source_archive_sha256: string;
  total_lecture_pdfs: number;
  total_lecture_pages: number;
  total_exam_pdfs: number;
  total_exam_pages: number;
  lectures: SourceLecture[];
  exams: SourceExam[];
}

export interface ContentCounts {
  primaryPacks: number;
  archivePacks: number;
  teachingBlocks: number;
  challenges: number;
  gameLevels: number;
  concepts: number;
  traps: number;
  missingSlideItems: number;
  floors: number;
  rooms: number;
}

export interface LoadedContent {
  manifest: ContentManifest;
  packs: LessonPack[];
  archivePacks: {entry: LegacyPackEntry; pack: LessonPack}[];
  syllabus: Syllabus;
  coverageMatrix: CoverageMatrix;
  building: Building;
  levelsFile: LevelsFile;
  sourcesManifest: SourcesManifest;
  counts: ContentCounts;
  getPack: (topicId: string) => LessonPack | undefined;
  getTeachingBlock: (id: string) => TeachingBlock | undefined;
  getChallenge: (id: string) => Challenge | undefined;
  getLevel: (id: string) => GameLevel | undefined;
  getRoom: (roomId: string) => Room | undefined;
  getFloor: (floorNumber: number) => Floor | undefined;
  getFloorByTopic: (topicId: string) => Floor | undefined;
  getFloorForRoom: (roomId: string) => Floor | undefined;
  getConcept: (id: string) => CoverageConcept | undefined;
  getTrap: (id: string) => CoverageTrap | undefined;
  getAllTeachingBlocks: () => TeachingBlock[];
  getAllChallenges: () => Challenge[];
  getAllLevels: () => GameLevel[];
}
