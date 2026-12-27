// Canonical TypeScript contracts for Compiler Quest (Stage 1)
// Hebrew UI (RTL) + English technical compiler terms preserved verbatim.

export type TopicId =
  | "00-intro"
  | "01-lexical"
  | "02-recursive-descent"
  | "02-parsing-topdown"
  | "03-ll-parsing"
  | "04-lr-parsing"
  | "05-semantic-sdt"
  | "06-ir-codegen"
  | "07-runtime-env"
  | "08-basic-blocks"
  | "09-global-opt"
  | "03-parsing-bottomup"
  | "04-semantic"
  | "05-intermediate"
  | "06-codegen"
  | "07-analysis"
  | "08-optimizations"
  | "09-activation"
  | "10-memory-oop";

export type SubtopicId = `${TopicId}.${string}`;
export type ConceptId = `c.${TopicId}.${string}`;
export type TrapId = `t.${TopicId}.${string}`;
export type ChallengeId = `ch.${TopicId}.${string}`;
export type TeachingBlockId = `tb.${TopicId}.${string}`;

export interface BiDiText {
  he: string;
  en_terms: string[];
  ltr_block?: string;
}

export interface SlideRef {
  file: `${TopicId}.pdf` | "10-memory+oop.pdf";
  pdf_pages: number[];
  printed_slide_nums?: number[];
  section_title: string;
}

export interface ExamRef {
  exam_id:
    | "comp_en_fall26_moedB_0"
    | "comp_he_fall26_moedB_0"
    | "jct_5785_semA_moedA_en"
    | "jct_5786_semA_moedA_he";
  question_num: string;
  pdf_page: number;
  points?: number;
}

export interface SyllabusSubtopic {
  id: SubtopicId;
  order: number;
  title_he: string;
  title_en: string;
  target_minutes: number;
  prerequisites: SubtopicId[];
  slide_refs: SlideRef[];
  missing_from_slides: boolean;
  learning_objectives: BiDiText[];
  key_english_terms: string[];
  exam_weight: "low" | "medium" | "high" | "critical";
  exam_refs: ExamRef[];
}

export interface SyllabusTopic {
  id: TopicId;
  order: number;
  title_he: string;
  title_en: string;
  source_pdf: string;
  source_pdf_page_count: number;
  header_anomalies: string[];
  target_study_hours: number;
  world_zone_id: string;
  prerequisite_topics: TopicId[];
  subtopics: SyllabusSubtopic[];
}

export interface Syllabus {
  schema_version: "1.0.0";
  course_title_he: string;
  course_title_en: string;
  source_archive_sha256: string;
  total_target_hours: number;
  exam_sources: {
    exam_id: ExamRef["exam_id"];
    filename: string;
    page_count: number;
    language: "he" | "en";
    term_label: string;
  }[];
  topics: SyllabusTopic[];
}

export interface CoverageConcept {
  id: ConceptId;
  topic_id: TopicId;
  subtopic_id: SubtopicId;
  name_en: string;
  definition_en: string;
  explanation_he: BiDiText;
  mastery_level: "recognition" | "application" | "analysis" | "construction";
  slide_coverage: "complete" | "partial" | "implicit" | "missing";
  slide_refs: SlideRef[];
  exam_refs: ExamRef[];
  linked_teaching_blocks: TeachingBlockId[];
  linked_challenges: ChallengeId[];
}

export interface CoverageTrap {
  id: TrapId;
  topic_id: TopicId;
  subtopic_id: SubtopicId;
  title_he: string;
  title_en: string;
  common_mistake: BiDiText;
  correct_reasoning: BiDiText;
  minimal_counterexample: string;
  exam_refs: ExamRef[];
  linked_challenges: ChallengeId[];
}

export interface MissingSlideItem {
  id: string;
  topic_id: TopicId;
  subtopic_id: SubtopicId;
  item_en: string;
  gap_type: "absent_from_slides" | "notation_mismatch" | "skipped_proof" | "exam_only_variant";
  description: BiDiText;
  evidence_exam_refs: ExamRef[];
  remediation_strategy: BiDiText;
  resolved_by_teaching_blocks: TeachingBlockId[];
}

export interface CoverageMatrix {
  schema_version: "1.0.0";
  syllabus_version: "1.0.0";
  concepts: CoverageConcept[];
  traps: CoverageTrap[];
  missing_slide_items: MissingSlideItem[];
}

export type ChallengeTier = "basic" | "edge_case" | "trap" | "exam_level";

export type InteractionType =
  | "single_choice"
  | "multi_select"
  | "table_fill"
  | "set_builder"
  | "automaton_builder"
  | "ast_tree_builder"
  | "code_transform"
  | "stack_layout_builder"
  | "trace_stepper";

export type GradingSpec =
  | {
      engine: "choice_exact";
      correct_option_ids: string[];
      distractor_explanations: Record<string, BiDiText>;
    }
  | {
      engine: "set_map_exact";
      canonical_sets: Record<string, string[]>;
      order_sensitive: false;
      epsilon_symbol: "ε";
      eof_symbol: "$";
    }
  | {
      engine: "parse_table_exact";
      table_kind: "LL1" | "LR0" | "SLR1" | "LR1" | "LALR1";
      rows: string[];
      columns: string[];
      expected_cells: Record<string, string[]>;
    }
  | {
      engine: "dfa_regex_equiv";
      alphabet: string[];
      canonical_dfa: {
        states: string[];
        start_state: string;
        accept_states: string[];
        transitions: Record<string, Record<string, string>>;
      };
      must_be_minimal: boolean;
      boundary_test_strings: { input: string; accept: boolean }[];
    }
  | {
      engine: "lr_automaton_equiv";
      mode: "LR0" | "LR1" | "LALR1";
      augmented_grammar: string[];
      canonical_state_count: number;
      expected_conflicts: { state_hint: string; symbol: string; kind: "shift-reduce" | "reduce-reduce" }[];
    }
  | {
      engine: "ast_exact";
      expected_json_tree: Record<string, unknown>;
      check_operator_associativity: boolean;
      check_attributes?: Record<string, string | number | boolean>;
    }
  | {
      engine: "dataflow_fixpoint_exact";
      analysis: "liveness" | "reaching_defs" | "available_expr" | "dominators" | "very_busy";
      direction: "forward" | "backward";
      expected_in: Record<string, string[]>;
      expected_out: Record<string, string[]>;
      required_iterations_min: number;
    }
  | {
      engine: "stack_frame_layout_exact";
      word_size_bytes: 4 | 8;
      growth_direction: "down" | "up";
      expected_offsets: Record<string, number>;
    }
  | {
      engine: "trace_exact";
      expected_steps: { stack: string; input: string; action: string }[];
      ignore_whitespace: true;
    }
  | {
      engine: "rubric_guided";
      justification: string;
      required_proof_points: BiDiText[];
      max_score: number;
    };

export interface TeachingBlock {
  id: TeachingBlockId;
  order: number;
  kind: "intuition" | "formal_definition" | "worked_example" | "algorithm_stepper" | "trap_alert" | "visual_3d_cue";
  title_he: string;
  title_en: string;
  content: BiDiText;
  en_definition_box?: string;
  worked_steps?: {
    step_num: number;
    state_ltr: string;
    explanation: BiDiText;
  }[];
  scene_cue_3d?: {
    prefab: string;
    highlight_nodes: string[];
    camera_preset: "overview" | "closeup" | "side_by_side";
  };
  linked_concepts: ConceptId[];
  slide_refs: SlideRef[];
}

export interface Challenge {
  id: ChallengeId;
  subtopic_id: SubtopicId;
  order: number;
  tier: ChallengeTier;
  interaction_type: InteractionType;
  prompt: BiDiText;
  given_artifact_ltr?: string;
  options?: { id: string; label: BiDiText }[];
  hints: BiDiText[];
  solution_walkthrough: BiDiText[];
  grading: GradingSpec;
  linked_concepts: ConceptId[];
  linked_traps: TrapId[];
  exam_refs: ExamRef[];
  xp_reward: number;
  estimated_minutes: number;
}

export interface SubtopicModule {
  subtopic_id: SubtopicId;
  unlock_requires: SubtopicId[];
  teaching_module: TeachingBlock[];
  challenges: Challenge[];
  boss_gate: {
    min_score_percent: number;
    required_tiers: ChallengeTier[];
  };
}

export interface LessonPack {
  schema_version: "1.0.0";
  topic_id: TopicId;
  title_he: string;
  title_en: string;
  ui_direction: "rtl";
  technical_terms_language: "en";
  intro_scene_3d: {
    zone_id: string;
    ambient_theme: string;
    narrative_he: BiDiText;
  };
  subtopic_modules: SubtopicModule[];
  topic_exam_simulation: Challenge[];
}
