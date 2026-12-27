import {BiDiTextView} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {Challenge} from '../../content/types';
import type {
  AstNodeValue,
  ChallengeAnswer,
  DataflowSubmission,
  DfaSubmission,
  LrAutomatonSubmission,
  TraceStepAnswer,
} from '../index';
import {AstTreeBuilderWidget} from './AstTreeBuilderWidget';
import {DfaBuilderWidget, LrAutomatonWidget} from './AutomatonWidget';
import {ChoiceWidget} from './ChoiceWidget';
import {SetBuilderWidget} from './SetBuilderWidget';
import {DataflowTableWidget, ParseTableWidget} from './TableFillWidget';
import {TraceStepperWidget} from './TraceStepperWidget';
import {StackFrameEditorWidget} from './StackFrameEditorWidget';

export function createInitialAnswer(challenge: Challenge): ChallengeAnswer {
  const g = challenge.grading;
  switch (g.engine) {
    case 'choice_exact':
      return '';
    case 'set_map_exact':
      return {};
    case 'trace_exact':
      return [];
    case 'parse_table_exact':
      return {};
    case 'dfa_regex_equiv': {
      const alpha = g.alphabet;
      return {
        states: ['q0'],
        start_state: 'q0',
        accept_states: [],
        transitions: {q0: Object.fromEntries(alpha.map((a) => [a, 'q0']))},
      };
    }
    case 'ast_exact':
      return {op: '+', left: 0, right: 0};
    case 'lr_automaton_equiv':
      return {stateCount: 1, conflicts: []};
    case 'stack_frame_layout_exact':
      return {};
    case 'dataflow_fixpoint_exact':
      return {in: {}, out: {}, iterations: 1};
    default:
      return '';
  }
}

export function ChallengeWidget({
  challenge,
  value,
  onChange,
  shuffleSeed = 1,
  wrongKeys = [],
  wrongOptionId,
  correctOptionId,
  disabled = false,
}: {
  challenge: Challenge;
  value: ChallengeAnswer;
  onChange: (next: ChallengeAnswer) => void;
  shuffleSeed?: number;
  wrongKeys?: string[];
  wrongOptionId?: string | null;
  correctOptionId?: string | null;
  disabled?: boolean;
}) {
  const g = challenge.grading;
  const displayArtifact = (() => {
    const raw = challenge.given_artifact_ltr ?? '';
    if (!raw.trim()) return '';
    if (g.engine === 'set_map_exact') {
      return raw
        .split(/\r?\n/)
        .filter((l) => l.trim() && !/^\s*(answer\s+keys|items)\s*:/i.test(l))
        .join('\n');
    }
    if (g.engine === 'trace_exact') {
      return raw
        .split(/\r?\n/)
        .filter((l) => l.trim() && !/^\s*allowed\s+actions\s*:/i.test(l))
        .join('\n');
    }
    return raw;
  })();

  return (
    <div dir="rtl" className="space-y-4">
      {/* Prompt & given artifact */}
      <div className="space-y-2.5 rounded-xl border border-line bg-surface-subtle/50 p-4">
        <div className="text-sm leading-relaxed text-ink">
          <BiDiTextView value={challenge.prompt} />
        </div>
        {displayArtifact && (
          <Ltr block className="border-line bg-surface text-xs leading-6">
            {displayArtifact}
          </Ltr>
        )}
      </div>

      {/* Matching interactive widget per grading engine / interaction_type */}
      {g.engine === 'choice_exact' && (
        <ChoiceWidget
          challenge={challenge}
          value={typeof value === 'string' ? value : ''}
          onChange={(id) => onChange(id)}
          shuffleSeed={shuffleSeed}
          disabled={disabled}
          wrongOptionId={wrongOptionId}
          correctOptionId={correctOptionId}
        />
      )}

      {g.engine === 'set_map_exact' && (
        <SetBuilderWidget
          challenge={challenge}
          value={(value && typeof value === 'object' && !Array.isArray(value) ? value : {}) as Record<string, string[]>}
          onChange={(next) => onChange(next)}
          wrongKeys={wrongKeys}
          disabled={disabled}
          shuffleSeed={shuffleSeed}
        />
      )}

      {g.engine === 'trace_exact' && (
        <TraceStepperWidget
          challenge={challenge}
          value={(Array.isArray(value) ? value : []) as TraceStepAnswer[]}
          onChange={(next) => onChange(next)}
          wrongKeys={wrongKeys}
          disabled={disabled}
        />
      )}

      {g.engine === 'parse_table_exact' && (
        <ParseTableWidget
          challenge={challenge}
          value={(value && typeof value === 'object' && !Array.isArray(value) ? value : {}) as Record<string, string[]>}
          onChange={(next) => onChange(next)}
          wrongKeys={wrongKeys}
          disabled={disabled}
        />
      )}

      {g.engine === 'dataflow_fixpoint_exact' && (
        <DataflowTableWidget
          challenge={challenge}
          value={(value && typeof value === 'object' && 'in' in value ? value : {in: {}, out: {}, iterations: 1}) as DataflowSubmission}
          onChange={(next) => onChange(next)}
          wrongKeys={wrongKeys}
          disabled={disabled}
        />
      )}

      {g.engine === 'dfa_regex_equiv' && (
        <DfaBuilderWidget
          challenge={challenge}
          value={value as DfaSubmission}
          onChange={(next) => onChange(next)}
          disabled={disabled}
        />
      )}

      {g.engine === 'lr_automaton_equiv' && (
        <LrAutomatonWidget
          challenge={challenge}
          value={value as LrAutomatonSubmission}
          onChange={(next) => onChange(next)}
          disabled={disabled}
        />
      )}

      {g.engine === 'ast_exact' && (
        <AstTreeBuilderWidget
          value={value as AstNodeValue}
          onChange={(next) => onChange(next)}
          disabled={disabled}
        />
      )}

      {g.engine === 'stack_frame_layout_exact' && (
        <StackFrameEditorWidget
          challenge={challenge}
          value={(value && typeof value === 'object' && !Array.isArray(value) ? value : {}) as Record<string, number>}
          onChange={(next) => onChange(next)}
          wrongKeys={wrongKeys}
          disabled={disabled}
        />
      )}
    </div>
  );
}
