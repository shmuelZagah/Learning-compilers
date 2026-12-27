import fs from 'node:fs';
import path from 'node:path';
import {beforeAll, describe, expect, it} from 'vitest';
import {loadContent, type JsonFetcher} from '../content/loader';
import type {Challenge, LoadedContent} from '../content/types';
import {isRoomDoorRuleSatisfied} from '../game/locks';
import {resolveChallengeWeakSpots} from '../game/weakSpots';
import {
  createDefaultSave,
  enqueueWeakSpots,
  recordChallengeAttempt,
  recordLevelResult,
} from '../state/saveStore';
import {
  getCanonicalSolution,
  gradeChallenge,
  hasGraderForEngine,
  parseAllowedActions,
  parseSetMapMetadata,
  shuffleItems,
  SUPPORTED_ENGINES,
  type AstNodeValue,
  type DataflowSubmission,
  type DfaSubmission,
  type LrAutomatonSubmission,
  type TraceStepAnswer,
} from './index';

const PUBLIC_DIR = path.join(process.cwd(), 'public');

const diskFetcher: JsonFetcher = async <T>(relativePath: string): Promise<T> => {
  const fullPath = path.join(PUBLIC_DIR, relativePath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as T;
};

describe('Deterministic graders (all 9 engines & 164 challenges)', () => {
  let content: LoadedContent;
  let allChallenges: Challenge[];

  beforeAll(async () => {
    content = await loadContent({fetcher: diskFetcher});
    allChallenges = content.packs.flatMap((pack) => [
      ...pack.subtopic_modules.flatMap((mod) => mod.challenges),
      ...pack.topic_exam_simulation,
    ]);
  });

  it('covers all 164 challenges with no unsupported grading engine', () => {
    expect(allChallenges.length).toBe(164);
    const missing = allChallenges.filter((ch) => !hasGraderForEngine(ch.grading.engine));
    expect(missing).toEqual([]);

    const usedEngines = new Set(allChallenges.map((ch) => ch.grading.engine));
    for (const engine of SUPPORTED_ENGINES) {
      expect(usedEngines.has(engine)).toBe(true);
    }
  });

  it('passes ALL 164 canonical solutions with score 100', () => {
    const failures: {id: string; engine: string; feedback: string; details?: string[]}[] = [];
    for (const ch of allChallenges) {
      const sol = getCanonicalSolution(ch);
      const res = gradeChallenge(ch, sol);
      if (!res.passed || res.score !== 100) {
        failures.push({
          id: ch.id,
          engine: ch.grading.engine,
          feedback: res.feedbackHe,
          details: res.details,
        });
      }
    }
    expect(failures).toEqual([]);
  });

  it('every door_riddle uses choice_exact and every guardian id exists', () => {
    for (const floor of content.building.floors) {
      for (const room of floor.rooms) {
        for (const riddleId of room.stations.door_riddle) {
          const ch = content.getChallenge(riddleId);
          expect(ch, `missing door_riddle ${riddleId}`).toBeDefined();
          expect(ch!.grading.engine).toBe('choice_exact');
        }
      }
      expect(floor.guardian.challenge_ids.length).toBe(3);
      for (const gId of floor.guardian.challenge_ids) {
        expect(content.getChallenge(gId), `missing guardian challenge ${gId}`).toBeDefined();
      }
    }
  });

  it('parses allowed actions as a non-empty closed list for all trace_exact challenges', () => {
    const traceChallenges = allChallenges.filter((c) => c.grading.engine === 'trace_exact');
    expect(traceChallenges.length).toBe(8);
    for (const ch of traceChallenges) {
      const actions = parseAllowedActions(ch);
      expect(actions.length, `no allowed actions for ${ch.id}`).toBeGreaterThan(0);
    }
  });

  it('parses set_map_exact answer keys matching canonical_sets keys', () => {
    const setChallenges = allChallenges.filter((c) => c.grading.engine === 'set_map_exact');
    expect(setChallenges.length).toBe(45);
    for (const ch of setChallenges) {
      if (ch.grading.engine !== 'set_map_exact') continue;
      const meta = parseSetMapMetadata(ch);
      expect(meta.keys.length).toBeGreaterThan(0);
      for (const key of Object.keys(ch.grading.canonical_sets)) {
        expect(meta.keys, `missing key ${key} in ${ch.id}`).toContain(key);
      }
    }
  });

  // Negative & edge-case tests for every single one of the 9 engines

  it('choice_exact: rejects wrong option and returns matching distractor explanation', () => {
    const ch = allChallenges.find(
      (c) =>
        c.grading.engine === 'choice_exact' &&
        (c.options ?? []).some(
          (o) =>
            c.grading.engine === 'choice_exact' &&
            !c.grading.correct_option_ids.includes(o.id) &&
            Boolean(c.grading.distractor_explanations[o.id]),
        ),
    )!;
    expect(ch).toBeDefined();
    if (ch.grading.engine !== 'choice_exact') return;
    const wrongOpt = (ch.options ?? []).find(
      (o) =>
        ch.grading.engine === 'choice_exact' &&
        !ch.grading.correct_option_ids.includes(o.id) &&
        Boolean(ch.grading.distractor_explanations[o.id]),
    )!;

    const res = gradeChallenge(ch, wrongOpt.id);
    expect(res.passed).toBe(false);
    expect(res.score).toBe(0);
    expect(res.distractorExplanation).toEqual(ch.grading.distractor_explanations[wrongOpt.id]);
  });

  it('set_map_exact: rejects missing/extra items, rejects filled empty set, normalizes eps & EOF', () => {
    const ch = allChallenges.find(
      (c) =>
        c.grading.engine === 'set_map_exact' &&
        Object.values(c.grading.canonical_sets).some((arr) => arr.includes('ε') || arr.includes('$')),
    ) ?? allChallenges.find((c) => c.grading.engine === 'set_map_exact')!;
    expect(ch).toBeDefined();
    if (ch.grading.engine !== 'set_map_exact') return;

    const canonical = getCanonicalSolution(ch) as Record<string, string[]>;

    // Normalization acceptance (eps/epsilon -> ε, EOF -> $)
    const normalizedVariant: Record<string, string[]> = {};
    for (const [k, vals] of Object.entries(canonical)) {
      normalizedVariant[k] = vals.map((v) =>
        v === 'ε' ? 'epsilon' : v === '$' ? 'EOF' : v,
      );
    }
    expect(gradeChallenge(ch, normalizedVariant).passed).toBe(true);

    // Extra unexpected item rejected
    const firstKey = Object.keys(canonical)[0]!;
    const withExtra = {...canonical, [firstKey]: [...canonical[firstKey]!, '__INVALID__']};
    const extraRes = gradeChallenge(ch, withExtra);
    expect(extraRes.passed).toBe(false);
    expect(extraRes.wrongKeys).toContain(firstKey);

    // Extra non-empty unknown bucket rejected
    const withUnknownKey = {...canonical, __EXTRA_KEY__: ['x']};
    expect(gradeChallenge(ch, withUnknownKey).passed).toBe(false);

    // Missing item rejected
    const nonEmptyKey = Object.keys(canonical).find((k) => canonical[k]!.length > 0)!;
    const withMissing = {...canonical, [nonEmptyKey]: canonical[nonEmptyKey]!.slice(1)};
    expect(gradeChallenge(ch, withMissing).passed).toBe(false);
  });

  it('trace_exact: ignores whitespace differences and rejects wrong step or length', () => {
    const ch = allChallenges.find((c) => c.grading.engine === 'trace_exact')!;
    expect(ch).toBeDefined();
    const canonical = getCanonicalSolution(ch) as TraceStepAnswer[];

    // Extra spaces ignored
    const spaced = canonical.map((s) => ({
      stack: `  ${s.stack.split('').join(' ')}  `,
      input: ` ${s.input} `,
      action: ` ${s.action} `,
    }));
    expect(gradeChallenge(ch, spaced).passed).toBe(true);

    // Truncated trace rejected
    expect(gradeChallenge(ch, canonical.slice(0, Math.max(0, canonical.length - 1))).passed).toBe(false);

    // Wrong action rejected
    const badAction = canonical.map((s, idx) => (idx === 0 ? {...s, action: 'WRONG_ACTION'} : s));
    expect(gradeChallenge(ch, badAction).passed).toBe(false);
  });

  it('parse_table_exact: rejects wrong cell and rejects non-empty entry in empty cell', () => {
    const ch = allChallenges.find((c) => c.grading.engine === 'parse_table_exact')!;
    expect(ch).toBeDefined();
    if (ch.grading.engine !== 'parse_table_exact') return;
    const canonical = getCanonicalSolution(ch) as Record<string, string[]>;

    const firstKey = Object.keys(canonical)[0]!;
    const badCell = {...canonical, [firstKey]: ['WRONG -> rule']};
    const badRes = gradeChallenge(ch, badCell);
    expect(badRes.passed).toBe(false);
    expect(badRes.wrongKeys).toContain(firstKey);

    // Fill a cell that should be empty
    const ptGrading = ch.grading;
    const emptyKey = ptGrading.rows
      .flatMap((r) => ptGrading.columns.map((c) => `${r}::${c}`))
      .find((k) => !canonical[k] || canonical[k].length === 0);
    if (emptyKey) {
      const filledEmpty = {...canonical, [emptyKey]: ['S -> a']};
      expect(gradeChallenge(ch, filledEmpty).passed).toBe(false);
    }
  });

  it('dfa_regex_equiv: rejects wrong language with counterexample and rejects non-minimal DFA when required', () => {
    const ch = allChallenges.find((c) => c.grading.engine === 'dfa_regex_equiv')!;
    expect(ch).toBeDefined();
    if (ch.grading.engine !== 'dfa_regex_equiv') return;

    const canonical = getCanonicalSolution(ch) as DfaSubmission;
    expect(gradeChallenge(ch, canonical).passed).toBe(true);

    // Wrong language: invert accept states
    const inverted: DfaSubmission = {
      ...canonical,
      accept_states: canonical.states.filter((s) => !canonical.accept_states.includes(s)),
    };
    const wrongRes = gradeChallenge(ch, inverted);
    expect(wrongRes.passed).toBe(false);
    expect(wrongRes.details?.length).toBeGreaterThan(0);

    // If must_be_minimal, add a duplicate equivalent state cloned from start_state
    if (ch.grading.must_be_minimal) {
      const cloneName = `${canonical.start_state}_dup`;
      const dupTransitions: Record<string, Record<string, string>> = {...canonical.transitions};
      dupTransitions[cloneName] = {...canonical.transitions[canonical.start_state]};
      // Point one transition from start_state's incoming? Actually cloning start_state as unreachable won't count if BFS drops unreachable states;
      // route one transition to the clone so it's reachable and equivalent!
      const alpha0 = ch.grading.alphabet[0]!;
      const origTarget = canonical.transitions[canonical.start_state]![alpha0]!;
      const reachableCloneName = `${origTarget}_dup`;
      dupTransitions[reachableCloneName] = {...canonical.transitions[origTarget]};
      dupTransitions[canonical.start_state] = {
        ...canonical.transitions[canonical.start_state],
        [alpha0]: reachableCloneName,
      };
      const acceptClone = canonical.accept_states.includes(origTarget)
        ? [...canonical.accept_states, reachableCloneName]
        : [...canonical.accept_states];
      const nonMinimal: DfaSubmission = {
        states: [...canonical.states, reachableCloneName],
        start_state: canonical.start_state,
        accept_states: acceptClone,
        transitions: dupTransitions,
      };
      const nonMinRes = gradeChallenge(ch, nonMinimal);
      expect(nonMinRes.passed).toBe(false);
      expect(nonMinRes.feedbackHe).toMatch(/מינימלי|מצבים/);
    }
  });

  it('ast_exact: rejects wrong operator associativity', () => {
    const ch =
      allChallenges.find(
        (c) => c.grading.engine === 'ast_exact' && c.grading.check_operator_associativity,
      ) ?? allChallenges.find((c) => c.grading.engine === 'ast_exact')!;
    expect(ch).toBeDefined();
    if (ch.grading.engine !== 'ast_exact') return;

    const canonical = getCanonicalSolution(ch) as AstNodeValue;
    expect(gradeChallenge(ch, canonical).passed).toBe(true);

    // Flip left/right children at root or first binary node
    const flip = (node: AstNodeValue): AstNodeValue => {
      if (typeof node !== 'object' || node === null) return node;
      return {op: node.op, left: node.right, right: node.left};
    };
    const flipped = flip(canonical);
    expect(gradeChallenge(ch, flipped).passed).toBe(false);
  });

  it('lr_automaton_equiv: rejects wrong state count and missing conflict', () => {
    const ch = allChallenges.find((c) => c.grading.engine === 'lr_automaton_equiv')!;
    expect(ch).toBeDefined();
    if (ch.grading.engine !== 'lr_automaton_equiv') return;

    const canonical = getCanonicalSolution(ch) as LrAutomatonSubmission;
    expect(gradeChallenge(ch, canonical).passed).toBe(true);

    // Wrong state count
    expect(
      gradeChallenge(ch, {...canonical, stateCount: canonical.stateCount + 1}).passed,
    ).toBe(false);

    // Missing expected conflict (if challenge has conflicts)
    if (ch.grading.expected_conflicts.length > 0) {
      expect(gradeChallenge(ch, {...canonical, conflicts: []}).passed).toBe(false);
    }
  });

  it('stack_frame_layout_exact: rejects wrong byte offset', () => {
    const ch = allChallenges.find((c) => c.grading.engine === 'stack_frame_layout_exact')!;
    expect(ch).toBeDefined();
    const canonical = getCanonicalSolution(ch) as Record<string, number>;
    const firstKey = Object.keys(canonical)[0]!;
    const bad = {...canonical, [firstKey]: canonical[firstKey]! + 4};
    const res = gradeChallenge(ch, bad);
    expect(res.passed).toBe(false);
    expect(res.wrongKeys).toContain(firstKey);
  });

  it('dataflow_fixpoint_exact: rejects wrong IN/OUT sets and too few iterations', () => {
    const ch = allChallenges.find((c) => c.grading.engine === 'dataflow_fixpoint_exact')!;
    expect(ch).toBeDefined();
    if (ch.grading.engine !== 'dataflow_fixpoint_exact') return;

    const canonical = getCanonicalSolution(ch) as DataflowSubmission;
    expect(gradeChallenge(ch, canonical).passed).toBe(true);

    // Wrong IN set
    const inKey = Object.keys(canonical.in)[0]!;
    const badIn: DataflowSubmission = {
      ...canonical,
      in: {...canonical.in, [inKey]: ['__BAD__']},
    };
    expect(gradeChallenge(ch, badIn).passed).toBe(false);

    // Too few iterations
    if (ch.grading.required_iterations_min > 0) {
      const tooFew: DataflowSubmission = {
        ...canonical,
        iterations: Math.max(0, ch.grading.required_iterations_min - 1),
      };
      expect(gradeChallenge(ch, tooFew).passed).toBe(false);
    }
  });

  it('shuffleItems deterministically changes option order across seeds', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const s1 = shuffleItems(items, 101);
    const s1Repeat = shuffleItems(items, 101);
    const s2 = shuffleItems(items, 198);
    expect(s1).toEqual(s1Repeat);
    expect(s1.sort()).toEqual([...items].sort());
    expect(shuffleItems(items, 101)).not.toEqual(s2);
  });

  it('resolves weak spots with teaching block & slide links and deduplicates in saveStore', () => {
    const chWithLinks = allChallenges.find(
      (c) => (c.linked_traps?.length ?? 0) > 0 && (c.linked_concepts?.length ?? 0) > 0,
    )!;
    expect(chWithLinks).toBeDefined();

    const spots = resolveChallengeWeakSpots(chWithLinks, content);
    expect(spots.length).toBeGreaterThan(0);
    expect(spots.some((s) => s.kind === 'trap')).toBe(true);
    expect(spots.some((s) => s.kind === 'concept')).toBe(true);
    expect(spots.some((s) => Boolean(s.teachingBlockId))).toBe(true);
    expect(spots.some((s) => Boolean(s.slideFile))).toBe(true);

    let save = createDefaultSave();
    save = enqueueWeakSpots(save, spots);
    const countAfterFirst = save.weakSpotQueue.length;
    expect(countAfterFirst).toBe(spots.length);

    save = enqueueWeakSpots(save, spots);
    expect(save.weakSpotQueue.length).toBe(countAfterFirst);
    expect(save.weakSpotQueue[0]!.attempts).toBe(2);
  });

  it('door_rule requires both all_tasks_cleared and >= riddle_min_correct', () => {
    const room = content.building.floors[0]!.rooms[0]!;
    let save = createDefaultSave();
    expect(isRoomDoorRuleSatisfied(room, save)).toBe(false);

    // Clear all tasks only -> still locked
    for (const lvlId of room.stations.tasks) {
      save = recordLevelResult(save, lvlId, {
        stars: 3,
        mistakes: 0,
        timeMs: 1000,
        cleared: true,
        xpReward: 10,
      });
    }
    expect(isRoomDoorRuleSatisfied(room, save)).toBe(false);

    // Pass required riddles -> unlocked!
    for (const riddleId of room.stations.door_riddle.slice(0, room.door_rule.riddle_min_correct)) {
      save = recordChallengeAttempt(save, riddleId, {score: 100, passed: true, xpReward: 20});
    }
    expect(isRoomDoorRuleSatisfied(room, save)).toBe(true);
  });
});
