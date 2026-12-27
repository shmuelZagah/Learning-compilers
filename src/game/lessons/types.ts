import type {TeachingBlock} from '../../content/types';

export type Floor00VisualId =
  | 'pipeline-overview'
  | 'pipeline-trace-fresh'
  | 'errors-lexical'
  | 'errors-syntax'
  | 'errors-semantic'
  | 'errors-runtime-checklist'
  | 'ci-compiler-lane'
  | 'ci-interpreter-lane'
  | 'ci-shared-frontend'
  | 'ci-edit-one-line'
  | 'ci-runtime-and-ir-hub';

export interface SceneBeat {
  /** Relative offset in [0, 1] inside the scene when this beat becomes active */
  at: number;
  labelHe: string;
}

export interface LessonScene {
  id: string;
  titleHe: string;
  durationSec: number;
  visualId: Floor00VisualId | 'storyboard';
  /** Spoken / subtitle Hebrew narration — strictly zero spoilers from questions */
  narrationHe: string;
  /** Short crisp rule chip shown under the cinema screen */
  takeawayHe: string;
  /** Optional LTR code/formula shown cleanly inside the cinema stage */
  exampleLtr?: string;
  /** Optional English terms isolated in chips */
  enTerms?: string[];
  /** Internal animated beats synced to scene progress */
  beats: SceneBeat[];
  /** Fallback data when visualId === 'storyboard' */
  storyboardBlock?: TeachingBlock;
}

export interface LessonVideo {
  roomId: string;
  titleHe: string;
  subtitleHe: string;
  isBespoke: boolean;
  zeroSpoilerNoteHe: string;
  scenes: LessonScene[];
}
