import type {
  ColorLevel,
  CutterLevel,
  RouterLevel,
  SlotLine,
  SlotsLevel,
  StepsLevel,
  TableLevel,
} from '../../content/types';

export interface TokenSlice {
  start: number;
  end: number;
  lexeme: string;
  token: string;
}

export interface GradeResult {
  ok: boolean;
  whyHe?: string;
}

/**
 * Computes stars earned for a completed level:
 * 0 mistakes -> 3 stars
 * 1-2 mistakes -> 2 stars
 * 3+ mistakes -> 1 star
 */
export function computeStars(mistakes: number): 1 | 2 | 3 {
  if (mistakes <= 0) return 3;
  if (mistakes <= 2) return 2;
  return 1;
}

export function isFixedSlotLine(line: SlotLine): line is {fixed: string} {
  return 'fixed' in line && typeof line.fixed === 'string';
}

/* -------------------------------------------------------------------------- */
/*                                   Router                                   */
/* -------------------------------------------------------------------------- */

export function gradeRouterItem(
  item: RouterLevel['items'][number],
  chosenBin: string,
): GradeResult {
  if (chosenBin === item.bin) {
    return {ok: true};
  }
  return {
    ok: false,
    whyHe: item.why_he ?? `הפריט "${item.label}" לא שייך ל־${chosenBin}.`,
  };
}

/* -------------------------------------------------------------------------- */
/*                              Cutter (Lexer)                                */
/* -------------------------------------------------------------------------- */

/**
 * Executes a real maximal-munch lexer over `input` using `rules`.
 * - Skips whitespace characters.
 * - On ties in match length, the earlier rule in `rules` wins.
 * - Emits token `ERROR` for any single unmatched non-whitespace character.
 */
export function runMaximalMunchLexer(
  rules: CutterLevel['rules'],
  input: string,
): TokenSlice[] {
  const compiled = rules.map((r) => ({
    token: r.token,
    regex: new RegExp(`^(?:${r.regex})`),
  }));

  const tokens: TokenSlice[] = [];
  let pos = 0;

  while (pos < input.length) {
    if (/\s/.test(input[pos]!)) {
      pos += 1;
      continue;
    }

    const slice = input.slice(pos);
    let bestLen = 0;
    let bestToken = '';

    for (const rule of compiled) {
      const m = rule.regex.exec(slice);
      if (m && m[0].length > bestLen) {
        bestLen = m[0].length;
        bestToken = rule.token;
      }
    }

    if (bestLen > 0) {
      tokens.push({
        start: pos,
        end: pos + bestLen,
        lexeme: input.slice(pos, pos + bestLen),
        token: bestToken,
      });
      pos += bestLen;
    } else {
      tokens.push({
        start: pos,
        end: pos + 1,
        lexeme: input[pos]!,
        token: 'ERROR',
      });
      pos += 1;
    }
  }

  return tokens;
}

/**
 * Splits `input` using sorted interior cut indices (1..input.length-1).
 * Trims surrounding whitespace from each piece and drops pure-whitespace pieces.
 */
export function getSegmentsFromCuts(
  input: string,
  cuts: number[],
): {key: string; start: number; end: number; lexeme: string}[] {
  const cleanCuts = Array.from(
    new Set(cuts.filter((c) => Number.isInteger(c) && c > 0 && c < input.length)),
  ).sort((a, b) => a - b);

  const boundaries = [0, ...cleanCuts, input.length];
  const segments: {key: string; start: number; end: number; lexeme: string}[] = [];

  for (let i = 0; i < boundaries.length - 1; i++) {
    const rawStart = boundaries[i]!;
    const rawEnd = boundaries[i + 1]!;
    const raw = input.slice(rawStart, rawEnd);
    const trimmedLeft = raw.length - raw.trimStart().length;
    const trimmedRight = raw.length - raw.trimEnd().length;
    const start = rawStart + trimmedLeft;
    const end = rawEnd - trimmedRight;
    if (start >= end) continue;

    // Split remaining internal whitespace chunks so spaces between tokens aren't merged
    const inner = input.slice(start, end);
    const re = /\S+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(inner)) !== null) {
      const s = start + m.index;
      const e = s + m[0].length;
      segments.push({
        key: `${s}-${e}`,
        start: s,
        end: e,
        lexeme: m[0],
      });
    }
  }

  return segments;
}

export interface CutterGradeResult extends GradeResult {
  mismatchIndex?: number;
  expected?: {lexeme: string; token: string};
  actual?: {lexeme: string; token: string};
}

/**
 * Grades player-submitted `(lexeme, token)` pieces ignoring whitespace.
 */
export function gradeCutter(
  level: CutterLevel,
  submitted: {lexeme: string; token: string}[],
): CutterGradeResult {
  const expected = level.solution.map((s) => ({
    lexeme: s.lexeme.trim(),
    token: s.token,
  }));
  const actual = submitted
    .map((s) => ({lexeme: s.lexeme.trim(), token: s.token}))
    .filter((s) => s.lexeme.length > 0);

  const len = Math.max(expected.length, actual.length);
  for (let i = 0; i < len; i++) {
    const exp = expected[i];
    const act = actual[i];
    if (!exp || !act || exp.lexeme !== act.lexeme || exp.token !== act.token) {
      const missingToken = act && !act.token;
      const whyHe = missingToken
        ? `חסרה בחירת Token עבור הקטע "${act.lexeme}".`
        : !act
          ? `חסרים טוקנים: אחרי קטע ${i} מצופה "${exp?.lexeme}" (${exp?.token}).`
          : !exp
            ? `קיים קטע עודף "${act.lexeme}" (${act.token}) שאינו מופיע בפתרון.`
            : act.lexeme !== exp.lexeme
              ? `חתך שגוי בעמדה ${i + 1}: התקבל "${act.lexeme}" במקום "${exp.lexeme}" (לפי Maximal Munch).`
              : `סוג Token שגוי עבור "${act.lexeme}": נבחר ${act.token}.`;
      return {
        ok: false,
        mismatchIndex: i,
        expected: exp,
        actual: act,
        whyHe: level.why_he ? `${whyHe} — ${level.why_he}` : whyHe,
      };
    }
  }

  return {ok: true};
}

/* -------------------------------------------------------------------------- */
/*                                   Steps                                    */
/* -------------------------------------------------------------------------- */

export function gradeStep(
  step: StepsLevel['steps'][number],
  selected: string[],
): GradeResult {
  const expectedSet = new Set(step.answer);
  const selectedSet = new Set(selected);

  if (step.multi) {
    if (
      expectedSet.size === selectedSet.size &&
      Array.from(expectedSet).every((v) => selectedSet.has(v))
    ) {
      return {ok: true};
    }
    return {
      ok: false,
      whyHe: step.why_he ?? 'הקבוצה שנבחרה אינה זהה לתשובה הנכונה.',
    };
  }

  if (selected.length === 1 && step.answer.length === 1 && selected[0] === step.answer[0]) {
    return {ok: true};
  }

  return {
    ok: false,
    whyHe: step.why_he ?? 'הבחירה שנעשתה אינה נכונה בשלב זה.',
  };
}

/* -------------------------------------------------------------------------- */
/*                                   Table                                    */
/* -------------------------------------------------------------------------- */

export type TableGridState = Record<string, Record<string, string[]>>;

export interface TableGradeResult extends GradeResult {
  wrongCells: {row: string; col: string}[];
  correctCount: number;
  totalCells: number;
}

export function setsEqual(a: string[], b: string[]): boolean {
  const sa = new Set(a);
  const sb = new Set(b);
  if (sa.size !== sb.size) return false;
  for (const item of sa) {
    if (!sb.has(item)) return false;
  }
  return true;
}

export function gradeTable(level: TableLevel, grid: TableGridState): TableGradeResult {
  const wrongCells: {row: string; col: string}[] = [];
  let correctCount = 0;
  let totalCells = 0;

  for (const row of level.rows) {
    for (const col of level.columns) {
      totalCells += 1;
      const expected = level.answer[row]?.[col] ?? [];
      const actual = grid[row]?.[col] ?? [];
      if (setsEqual(expected, actual)) {
        correctCount += 1;
      } else {
        wrongCells.push({row, col});
      }
    }
  }

  if (wrongCells.length === 0) {
    return {ok: true, wrongCells: [], correctCount, totalCells};
  }

  return {
    ok: false,
    wrongCells,
    correctCount,
    totalCells,
    whyHe: level.why_he ?? 'קיימים תאים בטבלה שאינם תואמים לערכים הנדרשים.',
  };
}

/* -------------------------------------------------------------------------- */
/*                                   Slots                                    */
/* -------------------------------------------------------------------------- */

export interface SlotsGradeResult extends GradeResult {
  wrongIndices: number[];
  feedbackByIndex: Record<number, string>;
  correctCount: number;
  totalSlots: number;
}

export function gradeSlots(
  level: SlotsLevel,
  selections: Record<number, string>,
): SlotsGradeResult {
  const wrongIndices: number[] = [];
  const feedbackByIndex: Record<number, string> = {};
  let correctCount = 0;
  let totalSlots = 0;

  level.lines.forEach((line, idx) => {
    if (isFixedSlotLine(line)) return;
    totalSlots += 1;
    const chosen = selections[idx] ?? '';
    if (chosen === line.answer) {
      correctCount += 1;
    } else {
      wrongIndices.push(idx);
      feedbackByIndex[idx] =
        line.why_he ?? level.why_he ?? 'האפשרות שנבחרה אינה נכונה עבור שורה זו.';
    }
  });

  if (wrongIndices.length === 0) {
    return {ok: true, wrongIndices: [], feedbackByIndex: {}, correctCount, totalSlots};
  }

  return {
    ok: false,
    wrongIndices,
    feedbackByIndex,
    correctCount,
    totalSlots,
    whyHe: level.why_he ?? 'יש שורות עם בחירה שגויה.',
  };
}

/* -------------------------------------------------------------------------- */
/*                                   Color                                    */
/* -------------------------------------------------------------------------- */

export interface ColorGradeResult extends GradeResult {
  uncoloredNodes: string[];
  conflictEdges: [string, string][];
}

/**
 * Validates ANY legal k-coloring of the interference graph by checking edges
 * and color bounds [0, k-1]. Never compares against `example_solution`.
 */
export function gradeColoring(
  level: ColorLevel,
  coloring: Record<string, number | undefined>,
): ColorGradeResult {
  const uncoloredNodes: string[] = [];
  const conflictEdges: [string, string][] = [];

  for (const node of level.nodes) {
    const c = coloring[node];
    if (c === undefined || !Number.isInteger(c) || c < 0 || c >= level.k) {
      uncoloredNodes.push(node);
    }
  }

  for (const [a, b] of level.edges) {
    const ca = coloring[a];
    const cb = coloring[b];
    if (ca !== undefined && cb !== undefined && ca === cb) {
      conflictEdges.push([a, b]);
    }
  }

  if (uncoloredNodes.length === 0 && conflictEdges.length === 0) {
    return {ok: true, uncoloredNodes: [], conflictEdges: []};
  }

  const reasons: string[] = [];
  if (uncoloredNodes.length > 0) {
    reasons.push(`חסר צבע (רגיסטר) לצמתים: ${uncoloredNodes.join(', ')}.`);
  }
  if (conflictEdges.length > 0) {
    const edgeStr = conflictEdges.map(([a, b]) => `(${a}, ${b})`).join(', ');
    reasons.push(`התנגשות בין צמתים שכנים: ${edgeStr}.`);
  }

  return {
    ok: false,
    uncoloredNodes,
    conflictEdges,
    whyHe: reasons.join(' '),
  };
}
