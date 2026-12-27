import type {Challenge, GradingSpec} from '../content/types';

export type SupportedEngine = GradingSpec['engine'];

export const SUPPORTED_ENGINES: readonly SupportedEngine[] = [
  'choice_exact',
  'set_map_exact',
  'trace_exact',
  'parse_table_exact',
  'dfa_regex_equiv',
  'ast_exact',
  'lr_automaton_equiv',
  'stack_frame_layout_exact',
  'dataflow_fixpoint_exact',
] as const;

export interface TraceStepAnswer {
  stack: string;
  input: string;
  action: string;
}

export interface DfaSubmission {
  states: string[];
  start_state: string;
  accept_states: string[];
  transitions: Record<string, Record<string, string>>;
}

export interface LrConflictSubmission {
  symbol: string;
  kind: string;
}

export interface LrAutomatonSubmission {
  stateCount: number;
  conflicts: LrConflictSubmission[];
}

export interface DataflowSubmission {
  in: Record<string, string[]>;
  out: Record<string, string[]>;
  iterations: number;
}

export type AstNodeValue =
  | number
  | string
  | {
      op: string;
      left: AstNodeValue;
      right: AstNodeValue;
    };

export type ChallengeAnswer =
  | string
  | Record<string, string[]>
  | TraceStepAnswer[]
  | DfaSubmission
  | AstNodeValue
  | LrAutomatonSubmission
  | Record<string, number>
  | DataflowSubmission;

export interface GradeResult {
  passed: boolean;
  score: number;
  engine: SupportedEngine;
  feedbackHe: string;
  distractorExplanation?: {he: string; en_terms: string[]};
  details?: string[];
  wrongKeys?: string[];
}

export interface SetMapMetadata {
  keys: string[];
  items: string[];
  hasExplicitItems: boolean;
  orderSensitive: boolean;
  epsilonSymbol: string;
  eofSymbol: string;
}

export function hasGraderForEngine(engine: string): engine is SupportedEngine {
  return (SUPPORTED_ENGINES as readonly string[]).includes(engine);
}

/** Deterministic Fisher-Yates shuffle given a seed integer (for testable reshuffling). */
export function shuffleItems<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  let s = (seed | 0) || 1;
  const nextRand = () => {
    // Mulberry32 PRNG step
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function normWs(value: string, ignoreWhitespace: boolean): string {
  const trimmed = value.trim();
  return ignoreWhitespace ? trimmed.replace(/\s+/g, '') : trimmed;
}

function normalizeSetItem(raw: string, epsilonSymbol: string, eofSymbol: string): string {
  const t = raw.trim();
  if (!t) return '';
  if (t === 'eps' || t === 'epsilon' || t === 'ε' || t === 'ϵ') return epsilonSymbol;
  if (t.toLowerCase() === 'eof' || t === '$') return eofSymbol;
  return t;
}

function splitTopLevelCommas(line: string): string[] {
  const out: string[] = [];
  let buf = '';
  let depth = 0;
  for (const ch of line) {
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      const t = buf.trim();
      if (t) out.push(t);
      buf = '';
    } else {
      buf += ch;
    }
  }
  const tail = buf.trim();
  if (tail) out.push(tail);
  return out;
}

/**
 * Extracts bucket keys (`answer keys:`) and optional draggable items (`items:`)
 * from `challenge.given_artifact_ltr`, falling back to canonical key names.
 */
export function parseSetMapMetadata(challenge: Challenge): SetMapMetadata {
  const g = challenge.grading;
  if (g.engine !== 'set_map_exact') {
    return {
      keys: [],
      items: [],
      hasExplicitItems: false,
      orderSensitive: false,
      epsilonSymbol: 'ε',
      eofSymbol: '$',
    };
  }
  const raw = challenge.given_artifact_ltr ?? '';
  const lines = raw.split(/\r?\n/);

  let parsedKeys: string[] = [];
  let parsedItems: string[] = [];

  for (const line of lines) {
    const keyMatch = line.match(/^\s*answer\s+keys\s*:\s*(.+)$/i);
    if (keyMatch) {
      parsedKeys = splitTopLevelCommas(keyMatch[1]);
    }
    const itemsMatch = line.match(/^\s*items\s*:\s*(.+)$/i);
    if (itemsMatch) {
      parsedItems = itemsMatch[1]
        .split('|')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
    }
  }

  const canonicalKeys = Object.keys(g.canonical_sets ?? {});
  const keys = parsedKeys.length > 0 ? parsedKeys : canonicalKeys;

  return {
    keys,
    items: parsedItems,
    hasExplicitItems: parsedItems.length > 0,
    orderSensitive: Boolean(g.order_sensitive),
    epsilonSymbol: g.epsilon_symbol || 'ε',
    eofSymbol: g.eof_symbol || '$',
  };
}

/**
 * Extracts the closed action button vocabulary from `allowed actions:` in
 * `challenge.given_artifact_ltr`.
 */
export function parseAllowedActions(challenge: Challenge): string[] {
  const raw = challenge.given_artifact_ltr ?? '';
  const match = raw.match(/allowed\s+actions\s*:\s*(.+)/i);
  if (match) {
    return match[1]
      .split('|')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }
  // Safe fallback to actions referenced in grading if the line were ever absent
  if (challenge.grading.engine === 'trace_exact') {
    return Array.from(
      new Set(challenge.grading.expected_steps.map((s) => s.action.trim()).filter(Boolean)),
    );
  }
  return [];
}

function arraySetEqual(a: string[], b: string[]): boolean {
  const sa = new Set(a);
  const sb = new Set(b);
  if (sa.size !== sb.size) return false;
  for (const item of sa) {
    if (!sb.has(item)) return false;
  }
  return true;
}

// ---------- 1. choice_exact ----------
function gradeChoiceExact(
  challenge: Challenge,
  grading: Extract<GradingSpec, {engine: 'choice_exact'}>,
  answer: unknown,
): GradeResult {
  const selectedId = typeof answer === 'string' ? answer.trim() : '';
  if (!selectedId) {
    return {
      passed: false,
      score: 0,
      engine: 'choice_exact',
      feedbackHe: 'לא נבחרה תשובה. בחרו אפשרות אחת לפני הבדיקה.',
    };
  }

  const validOptionIds = new Set((challenge.options ?? []).map((o) => o.id));
  if (validOptionIds.size > 0 && !validOptionIds.has(selectedId)) {
    return {
      passed: false,
      score: 0,
      engine: 'choice_exact',
      feedbackHe: 'מזהה האפשרות שנבחרה אינו תקין.',
    };
  }

  if (grading.correct_option_ids.includes(selectedId)) {
    return {
      passed: true,
      score: 100,
      engine: 'choice_exact',
      feedbackHe: 'תשובה נכונה!',
    };
  }

  const explanation = grading.distractor_explanations?.[selectedId];
  return {
    passed: false,
    score: 0,
    engine: 'choice_exact',
    feedbackHe: explanation?.he ?? 'התשובה שנבחרה שגויה. בדקו את ההסבר ונסו שוב.',
    ...(explanation ? {distractorExplanation: explanation} : {}),
  };
}

// ---------- 2. set_map_exact ----------
function gradeSetMapExact(
  grading: Extract<GradingSpec, {engine: 'set_map_exact'}>,
  answer: unknown,
): GradeResult {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return {
      passed: false,
      score: 0,
      engine: 'set_map_exact',
      feedbackHe: 'פורמט תשובה לא תקין עבור קבוצות.',
    };
  }
  const userMap = answer as Record<string, string[]>;
  const eps = grading.epsilon_symbol || 'ε';
  const eof = grading.eof_symbol || '$';
  const canonicalKeys = Object.keys(grading.canonical_sets);
  const wrongKeys: string[] = [];
  let correctCount = 0;

  for (const key of canonicalKeys) {
    const expectedRaw = Array.isArray(grading.canonical_sets[key])
      ? grading.canonical_sets[key]
      : [];
    const actualRaw = Array.isArray(userMap[key]) ? userMap[key] : [];

    const expectedNorm = expectedRaw
      .map((s) => normalizeSetItem(String(s), eps, eof))
      .filter((s) => s.length > 0);
    const actualNorm = actualRaw
      .map((s) => normalizeSetItem(String(s), eps, eof))
      .filter((s) => s.length > 0);

    const ok = grading.order_sensitive
      ? expectedNorm.length === actualNorm.length &&
        expectedNorm.every((v, i) => v === actualNorm[i])
      : arraySetEqual(expectedNorm, actualNorm);

    if (ok) correctCount++;
    else wrongKeys.push(key);
  }

  // Reject unexpected non-empty extra keys not present in canonical_sets
  for (const [k, vals] of Object.entries(userMap)) {
    if (!canonicalKeys.includes(k) && Array.isArray(vals) && vals.some((v) => v.trim().length > 0)) {
      wrongKeys.push(k);
    }
  }

  const total = Math.max(1, canonicalKeys.length);
  const score = Math.round((correctCount / total) * 100);
  if (wrongKeys.length === 0) {
    return {
      passed: true,
      score: 100,
      engine: 'set_map_exact',
      feedbackHe: 'מדויק! כל הקבוצות תואמות לחלוטין.',
    };
  }

  return {
    passed: false,
    score: Math.min(score, 99),
    engine: 'set_map_exact',
    wrongKeys,
    feedbackHe: `נמצאו אי-התאמות ב-${wrongKeys.length} מפתחות: ${wrongKeys.join(', ')}.`,
  };
}

// ---------- 3. trace_exact ----------
function gradeTraceExact(
  grading: Extract<GradingSpec, {engine: 'trace_exact'}>,
  answer: unknown,
): GradeResult {
  if (!Array.isArray(answer)) {
    return {
      passed: false,
      score: 0,
      engine: 'trace_exact',
      feedbackHe: 'פורמט צעדי המעקב לא תקין.',
    };
  }
  const expected = grading.expected_steps;
  const ignoreWs = Boolean(grading.ignore_whitespace);
  const actual = answer as TraceStepAnswer[];
  const wrongKeys: string[] = [];
  let matches = 0;

  for (let i = 0; i < expected.length; i++) {
    const exp = expected[i];
    const act = actual[i];
    if (!act) {
      wrongKeys.push(`step-${i + 1}`);
      continue;
    }
    const okStack = normWs(act.stack ?? '', ignoreWs) === normWs(exp.stack ?? '', ignoreWs);
    const okInput = normWs(act.input ?? '', ignoreWs) === normWs(exp.input ?? '', ignoreWs);
    const okAction = normWs(act.action ?? '', ignoreWs) === normWs(exp.action ?? '', ignoreWs);
    if (okStack && okInput && okAction) {
      matches++;
    } else {
      wrongKeys.push(`step-${i + 1}`);
    }
  }

  const exactLen = actual.length === expected.length;
  const score = Math.round((matches / Math.max(1, expected.length)) * 100);
  if (exactLen && wrongKeys.length === 0) {
    return {
      passed: true,
      score: 100,
      engine: 'trace_exact',
      feedbackHe: 'מעולה! כל שלבי ה־Trace מדויקים.',
    };
  }

  return {
    passed: false,
    score: Math.min(score, 99),
    engine: 'trace_exact',
    wrongKeys,
    feedbackHe: !exactLen
      ? `מספר הצעדים אינו תואם (הוזנו ${actual.length}, נדרשים ${expected.length}).`
      : `אי-התאמה בצעדים: ${wrongKeys.map((k) => k.replace('step-', '#')).join(', ')}.`,
  };
}

// ---------- 4. parse_table_exact ----------
function gradeParseTableExact(
  grading: Extract<GradingSpec, {engine: 'parse_table_exact'}>,
  answer: unknown,
): GradeResult {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return {
      passed: false,
      score: 0,
      engine: 'parse_table_exact',
      feedbackHe: 'פורמט הטבלה אינו תקין.',
    };
  }
  const userCells = answer as Record<string, string[]>;
  const wrongKeys: string[] = [];
  let total = 0;
  let correct = 0;

  for (const row of grading.rows) {
    for (const col of grading.columns) {
      total++;
      const cellKey = `${row}::${col}`;
      const expected = (grading.expected_cells[cellKey] ?? []).map((v) => v.trim()).filter(Boolean);
      const actual = (userCells[cellKey] ?? []).map((v) => v.trim()).filter(Boolean);
      if (arraySetEqual(expected, actual)) {
        correct++;
      } else {
        wrongKeys.push(cellKey);
      }
    }
  }

  const score = Math.round((correct / Math.max(1, total)) * 100);
  if (wrongKeys.length === 0) {
    return {
      passed: true,
      score: 100,
      engine: 'parse_table_exact',
      feedbackHe: `מצוין! כל ${total} תאי טבלת ה־${grading.table_kind} מדויקים.`,
    };
  }

  return {
    passed: false,
    score: Math.min(score, 99),
    engine: 'parse_table_exact',
    wrongKeys,
    feedbackHe: `${correct}/${total} תאים נכונים. בדקו את התאים השגויים (זכרו: תא ריק נשאר ריק).`,
  };
}

// ---------- 5. dfa_regex_equiv ----------
function getReachableStates(dfa: DfaSubmission, alphabet: string[]): Set<string> {
  const visited = new Set<string>();
  if (!dfa.start_state || !dfa.states.includes(dfa.start_state)) return visited;
  const queue = [dfa.start_state];
  visited.add(dfa.start_state);
  while (queue.length > 0) {
    const s = queue.shift()!;
    const row = dfa.transitions[s];
    if (!row) continue;
    for (const sym of alphabet) {
      const next = row[sym];
      if (next && dfa.states.includes(next) && !visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return visited;
}

function runDfa(dfa: DfaSubmission, word: string): boolean {
  let state = dfa.start_state;
  for (const ch of word) {
    const next = dfa.transitions[state]?.[ch];
    if (!next) return false;
    state = next;
  }
  return dfa.accept_states.includes(state);
}

/**
 * Checks minimality of reachable states using iterative partition refinement
 * (distinguishability table): a DFA is minimal iff it has no unreachable states
 * and no two distinct reachable states are Myhill-Nerode equivalent.
 */
function countMinimalStates(dfa: DfaSubmission, alphabet: string[], reachable: Set<string>): number {
  const states = Array.from(reachable);
  if (states.length <= 1) return states.length;
  const acceptSet = new Set(dfa.accept_states);

  let partition = new Map<string, number>();
  for (const s of states) {
    partition.set(s, acceptSet.has(s) ? 1 : 0);
  }

  let changed = true;
  while (changed) {
    changed = false;
    const sigToGroup = new Map<string, number>();
    const nextPartition = new Map<string, number>();
    let nextId = 0;

    for (const s of states) {
      const base = partition.get(s) ?? 0;
      const transSigs = alphabet.map((sym) => {
        const target = dfa.transitions[s]?.[sym];
        if (!target || !reachable.has(target)) return '-1';
        return String(partition.get(target) ?? -1);
      });
      const sig = `${base}|${transSigs.join(',')}`;
      if (!sigToGroup.has(sig)) {
        sigToGroup.set(sig, nextId++);
      }
      nextPartition.set(s, sigToGroup.get(sig)!);
    }

    const oldCount = new Set(partition.values()).size;
    const newCount = sigToGroup.size;
    if (newCount > oldCount) {
      changed = true;
      partition = nextPartition;
    }
  }

  return new Set(partition.values()).size;
}

function findDistinguishingWord(
  dfaA: DfaSubmission,
  dfaB: DfaSubmission,
  alphabet: string[],
): string | null {
  const acceptA = new Set(dfaA.accept_states);
  const acceptB = new Set(dfaB.accept_states);
  const DEAD = '__DEAD__';

  const startKey = `${dfaA.start_state}::${dfaB.start_state}`;
  const visited = new Set<string>([startKey]);
  const queue: {a: string; b: string; word: string}[] = [
    {a: dfaA.start_state, b: dfaB.start_state, word: ''},
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const aAcc = cur.a !== DEAD && acceptA.has(cur.a);
    const bAcc = cur.b !== DEAD && acceptB.has(cur.b);
    if (aAcc !== bAcc) return cur.word;

    for (const sym of alphabet) {
      const na = cur.a === DEAD ? DEAD : (dfaA.transitions[cur.a]?.[sym] ?? DEAD);
      const nb = cur.b === DEAD ? DEAD : (dfaB.transitions[cur.b]?.[sym] ?? DEAD);
      const key = `${na}::${nb}`;
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({a: na, b: nb, word: cur.word + sym});
      }
    }
  }

  return null;
}

function gradeDfaRegexEquiv(
  grading: Extract<GradingSpec, {engine: 'dfa_regex_equiv'}>,
  answer: unknown,
): GradeResult {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return {
      passed: false,
      score: 0,
      engine: 'dfa_regex_equiv',
      feedbackHe: 'מבנה האוטומט אינו תקין.',
    };
  }
  const userDfa = answer as DfaSubmission;
  if (!Array.isArray(userDfa.states) || userDfa.states.length === 0 || !userDfa.start_state) {
    return {
      passed: false,
      score: 0,
      engine: 'dfa_regex_equiv',
      feedbackHe: 'חובה להגדיר מצבים ומצב התחלה.',
    };
  }

  const alphabet = grading.alphabet;
  const canonical = grading.canonical_dfa;

  if (!userDfa.states.includes(userDfa.start_state)) {
    return {
      passed: false,
      score: 0,
      engine: 'dfa_regex_equiv',
      feedbackHe: 'מצב ההתחלה אינו מופיע ברשימת המצבים.',
    };
  }

  // 1. Check boundary test strings explicitly for clear diagnostics
  for (const tc of grading.boundary_test_strings ?? []) {
    const got = runDfa(userDfa, tc.input);
    if (got !== tc.accept) {
      const shown = tc.input === '' ? 'ε' : `"${tc.input}"`;
      return {
        passed: false,
        score: 25,
        engine: 'dfa_regex_equiv',
        details: [`${shown}: got ${got ? 'accept' : 'reject'}, expected ${tc.accept ? 'accept' : 'reject'}`],
        feedbackHe: `כישלון על המחרוזת ${shown}: האוטומט ${got ? 'קיבל' : 'דחה'}, אך הצפי הוא ${tc.accept ? 'קבלה' : 'דחייה'}.`,
      };
    }
  }

  // 2. Full language equivalence via product-construction BFS
  const counterexample = findDistinguishingWord(userDfa, canonical, alphabet);
  if (counterexample !== null) {
    const shown = counterexample === '' ? 'ε' : `"${counterexample}"`;
    return {
      passed: false,
      score: 50,
      engine: 'dfa_regex_equiv',
      details: [`counterexample: ${shown}`],
      feedbackHe: `השפה אינה שקולה ל־DFA הנדרש. דוגמה נגדית: ${shown}.`,
    };
  }

  // 3. Minimality check if required
  if (grading.must_be_minimal) {
    const reachable = getReachableStates(userDfa, alphabet);
    const minCount = countMinimalStates(userDfa, alphabet, reachable);
    if (userDfa.states.length > minCount || reachable.size !== userDfa.states.length) {
      return {
        passed: false,
        score: 80,
        engine: 'dfa_regex_equiv',
        feedbackHe: `השפה נכונה, אך ה־DFA אינו מינימלי (${userDfa.states.length} מצבים; ניתן למזער ל־${minCount} מצבים).`,
      };
    }
  }

  return {
    passed: true,
    score: 100,
    engine: 'dfa_regex_equiv',
    feedbackHe: 'מעולה! ה־DFA שקול לשפה הנדרשת' + (grading.must_be_minimal ? ' ומינימלי.' : '.'),
  };
}

// ---------- 6. ast_exact ----------
function astEqual(a: unknown, b: unknown, checkAssoc: boolean): boolean {
  if (typeof a === 'number' || typeof a === 'string') {
    return a === b;
  }
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const oa = a as Record<string, unknown>;
  const ob = b as Record<string, unknown>;
  if (oa.op !== ob.op) return false;
  const leftEq = astEqual(oa.left, ob.left, checkAssoc);
  const rightEq = astEqual(oa.right, ob.right, checkAssoc);
  if (leftEq && rightEq) return true;
  if (!checkAssoc && (oa.op === '+' || oa.op === '*')) {
    return astEqual(oa.left, ob.right, checkAssoc) && astEqual(oa.right, ob.left, checkAssoc);
  }
  return false;
}

function gradeAstExact(
  grading: Extract<GradingSpec, {engine: 'ast_exact'}>,
  answer: unknown,
): GradeResult {
  const ok = astEqual(
    answer,
    grading.expected_json_tree,
    Boolean(grading.check_operator_associativity),
  );
  if (ok) {
    return {
      passed: true,
      score: 100,
      engine: 'ast_exact',
      feedbackHe: 'מצוין! עץ ה־AST מדויק כולל קדימות ואסוציאטיביות.',
    };
  }
  return {
    passed: false,
    score: 0,
    engine: 'ast_exact',
    feedbackHe: 'מבנה עץ ה־AST אינו תואם. בדקו את קדימות האופרטורים והאסוציאטיביות.',
  };
}

// ---------- 7. lr_automaton_equiv ----------
function gradeLrAutomatonEquiv(
  grading: Extract<GradingSpec, {engine: 'lr_automaton_equiv'}>,
  answer: unknown,
): GradeResult {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return {
      passed: false,
      score: 0,
      engine: 'lr_automaton_equiv',
      feedbackHe: 'נתוני אוטומט LR אינם תקינים.',
    };
  }
  const sub = answer as LrAutomatonSubmission;
  const countOk = Number(sub.stateCount) === grading.canonical_state_count;

  const normConflict = (c: {symbol: string; kind: string}) =>
    `${c.symbol.trim()}::${c.kind.trim().toLowerCase()}`;
  const expectedConflicts = (grading.expected_conflicts ?? []).map(normConflict);
  const actualConflicts = (Array.isArray(sub.conflicts) ? sub.conflicts : []).map(normConflict);
  const conflictsOk = arraySetEqual(expectedConflicts, actualConflicts);

  if (countOk && conflictsOk) {
    return {
      passed: true,
      score: 100,
      engine: 'lr_automaton_equiv',
      feedbackHe: `מצוין! מספר המצבים (${grading.canonical_state_count}) וההתנגשויות מדויקים.`,
    };
  }

  const msgs: string[] = [];
  if (!countOk) {
    msgs.push(`מספר המצבים שגוי (הוזן ${sub.stateCount})`);
  }
  if (!conflictsOk) {
    msgs.push('רשימת ההתנגשויות (Conflicts) אינה תואמת');
  }
  return {
    passed: false,
    score: countOk || conflictsOk ? 50 : 0,
    engine: 'lr_automaton_equiv',
    feedbackHe: `${msgs.join(' · ')}.`,
  };
}

// ---------- 8. stack_frame_layout_exact ----------
function gradeStackFrameLayoutExact(
  grading: Extract<GradingSpec, {engine: 'stack_frame_layout_exact'}>,
  answer: unknown,
): GradeResult {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return {
      passed: false,
      score: 0,
      engine: 'stack_frame_layout_exact',
      feedbackHe: 'פורמט ההיסטים (Offsets) אינו תקין.',
    };
  }
  const sub = answer as Record<string, number>;
  const expectedEntries = Object.entries(grading.expected_offsets);
  const wrongKeys: string[] = [];
  let correct = 0;

  for (const [slot, expOffset] of expectedEntries) {
    const raw = sub[slot];
    if (typeof raw === 'number' && Number.isFinite(raw) && raw === expOffset) {
      correct++;
    } else {
      wrongKeys.push(slot);
    }
  }

  const score = Math.round((correct / Math.max(1, expectedEntries.length)) * 100);
  if (wrongKeys.length === 0) {
    return {
      passed: true,
      score: 100,
      engine: 'stack_frame_layout_exact',
      feedbackHe: 'מעולה! כל היסטי ה־Stack Frame מדויקים.',
    };
  }

  return {
    passed: false,
    score: Math.min(score, 99),
    engine: 'stack_frame_layout_exact',
    wrongKeys,
    feedbackHe: `${correct}/${expectedEntries.length} היסטים נכונים. בדקו את השדות: ${wrongKeys.join(', ')}.`,
  };
}

// ---------- 9. dataflow_fixpoint_exact ----------
function gradeDataflowFixpointExact(
  grading: Extract<GradingSpec, {engine: 'dataflow_fixpoint_exact'}>,
  answer: unknown,
): GradeResult {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return {
      passed: false,
      score: 0,
      engine: 'dataflow_fixpoint_exact',
      feedbackHe: 'פורמט תוצאות ה־Dataflow אינו תקין.',
    };
  }
  const sub = answer as DataflowSubmission;
  const blocks = Array.from(
    new Set([...Object.keys(grading.expected_in), ...Object.keys(grading.expected_out)]),
  );
  const wrongKeys: string[] = [];
  let total = 0;
  let correct = 0;

  for (const b of blocks) {
    total += 2;
    const expIn = grading.expected_in[b] ?? [];
    const actIn = Array.isArray(sub.in?.[b]) ? sub.in[b] : [];
    if (arraySetEqual(expIn, actIn)) correct++;
    else wrongKeys.push(`${b}::IN`);

    const expOut = grading.expected_out[b] ?? [];
    const actOut = Array.isArray(sub.out?.[b]) ? sub.out[b] : [];
    if (arraySetEqual(expOut, actOut)) correct++;
    else wrongKeys.push(`${b}::OUT`);
  }

  const minIters = grading.required_iterations_min ?? 1;
  const itersOk = typeof sub.iterations === 'number' && sub.iterations >= minIters;
  const score = Math.round((correct / Math.max(1, total)) * 100);

  if (wrongKeys.length === 0 && itersOk) {
    return {
      passed: true,
      score: 100,
      engine: 'dataflow_fixpoint_exact',
      feedbackHe: 'מעולה! ה־Fixpoint של קבוצות IN ו־OUT מדויק.',
    };
  }

  if (wrongKeys.length === 0 && !itersOk) {
    return {
      passed: false,
      score: 90,
      engine: 'dataflow_fixpoint_exact',
      feedbackHe: `הקבוצות נכונות, אך נדרש לדווח לפחות ${minIters} איטרציות עד התכנסות.`,
    };
  }

  return {
    passed: false,
    score: Math.min(score, 99),
    engine: 'dataflow_fixpoint_exact',
    wrongKeys,
    feedbackHe: `${correct}/${total} תאי IN/OUT נכונים. בדקו את התאים המסומנים באדום.`,
  };
}

/**
 * Unified pure deterministic grader dispatcher. Never hardcodes answers —
 * every rule comes strictly from `challenge.grading`.
 */
export function gradeChallenge(challenge: Challenge, answer: unknown): GradeResult {
  const g = challenge.grading;
  switch (g.engine) {
    case 'choice_exact':
      return gradeChoiceExact(challenge, g, answer);
    case 'set_map_exact':
      return gradeSetMapExact(g, answer);
    case 'trace_exact':
      return gradeTraceExact(g, answer);
    case 'parse_table_exact':
      return gradeParseTableExact(g, answer);
    case 'dfa_regex_equiv':
      return gradeDfaRegexEquiv(g, answer);
    case 'ast_exact':
      return gradeAstExact(g, answer);
    case 'lr_automaton_equiv':
      return gradeLrAutomatonEquiv(g, answer);
    case 'stack_frame_layout_exact':
      return gradeStackFrameLayoutExact(g, answer);
    case 'dataflow_fixpoint_exact':
      return gradeDataflowFixpointExact(g, answer);
    default: {
      const unknownEngine = String((g as {engine?: unknown}).engine);
      throw new Error(`No grader registered for engine "${unknownEngine}" (${challenge.id})`);
    }
  }
}

/**
 * Extracts the canonical solution payload straight from `challenge.grading`
 * so automated tests can verify every challenge passes its own grader.
 */
export function getCanonicalSolution(challenge: Challenge): ChallengeAnswer {
  const g = challenge.grading;
  switch (g.engine) {
    case 'choice_exact':
      return g.correct_option_ids[0] ?? '';
    case 'set_map_exact':
      return Object.fromEntries(
        Object.entries(g.canonical_sets).map(([k, vals]) => [k, [...vals]]),
      );
    case 'trace_exact':
      return g.expected_steps.map((s) => ({stack: s.stack, input: s.input, action: s.action}));
    case 'parse_table_exact':
      return Object.fromEntries(
        Object.entries(g.expected_cells).map(([k, vals]) => [k, [...vals]]),
      );
    case 'dfa_regex_equiv':
      return {
        states: [...g.canonical_dfa.states],
        start_state: g.canonical_dfa.start_state,
        accept_states: [...g.canonical_dfa.accept_states],
        transitions: Object.fromEntries(
          Object.entries(g.canonical_dfa.transitions).map(([s, row]) => [s, {...row}]),
        ),
      };
    case 'ast_exact':
      return structuredClone(g.expected_json_tree) as AstNodeValue;
    case 'lr_automaton_equiv':
      return {
        stateCount: g.canonical_state_count,
        conflicts: (g.expected_conflicts ?? []).map((c) => ({symbol: c.symbol, kind: c.kind})),
      };
    case 'stack_frame_layout_exact':
      return {...g.expected_offsets};
    case 'dataflow_fixpoint_exact':
      return {
        in: Object.fromEntries(Object.entries(g.expected_in).map(([k, v]) => [k, [...v]])),
        out: Object.fromEntries(Object.entries(g.expected_out).map(([k, v]) => [k, [...v]])),
        iterations: g.required_iterations_min ?? 1,
      };
    default: {
      const unknownEngine = String((g as {engine?: unknown}).engine);
      throw new Error(`No canonical solution extractor for engine "${unknownEngine}" (${challenge.id})`);
    }
  }
}
