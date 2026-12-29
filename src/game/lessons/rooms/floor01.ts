import type {Checkpoint, Ctx, MotionScene, Pt, RoomLessons} from '../kit';
import {C, box, code, line, mix, mixPt, pulse, shake, span, state, stepAt, table, text} from '../kit';

/* ───────────── local helpers ───────────── */

type Timed = [number, string];
function scene(
  titleHe: string,
  durationSec: number,
  captions: Timed[],
  rules: Timed[],
  draw: MotionScene['draw'],
  checkpoint?: Checkpoint,
): MotionScene {
  const timed = (a: Timed[]) => a.map(([at, he]) => ({at, he}));
  return {titleHe, durationSec, captions: timed(captions), rules: timed(rules), draw, checkpoint};
}
const ask = (questionHe: string, options: string[], correct: number, explainHe: string): Checkpoint => ({
  questionHe, options, correct, explainHe,
});

/** Character cells starting at left edge x, centred vertically on y. */
function tape(
  ctx: Ctx,
  s: string,
  x: number,
  y: number,
  o: {cw?: number; color?: (i: number) => string | undefined; alpha?: (i: number) => number; dy?: (i: number) => number} = {},
) {
  const cw = o.cw ?? 40;
  [...s].forEach((ch, i) => {
    const col = o.color?.(i);
    box(ctx, x + i * cw + cw / 2, y + (o.dy?.(i) ?? 0), ch === ' ' ? '␣' : ch, {
      w: cw - 4, h: 40, color: col ?? '#334155', fill: col ? `${col}30` : C.panel, alpha: o.alpha?.(i) ?? 1, size: 20,
    });
  });
}

/** Small triangle pointing down at (x, y). */
function cursor(ctx: Ctx, x: number, y: number, color: string = C.amber) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 9, y - 14);
  ctx.lineTo(x + 9, y - 14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

type Node = {p: Pt; label: string; accept?: boolean; w?: number};
const BOX_H = 38;
type Edge = {a: string; b: string; label: string; bend?: number; loop?: 'up' | 'down'};

/** Automaton drawing: edges are trimmed to the circles; self loops are arcs above/below. */
function automaton(
  ctx: Ctx,
  nodes: Record<string, Node>,
  edges: Edge[],
  o: {
    r?: number;
    active?: (id: string) => boolean;
    color?: (id: string) => string | undefined;
    edgeColor?: (e: Edge) => string | undefined;
    nodeAlpha?: (id: string) => number;
    edgeK?: (e: Edge) => number;
  } = {},
) {
  const r = o.r ?? 20;
  for (const e of edges) {
    const k = o.edgeK?.(e) ?? 1;
    if (k <= 0) continue;
    const A = nodes[e.a]!.p;
    const B = nodes[e.b]!.p;
    const col = o.edgeColor?.(e);
    const color = col ?? '#64748b';
    const width = col ? 4 : 2;
    if (e.a === e.b) {
      const s = e.loop === 'down' ? 1 : -1;
      const top = A[1] + s * (r + 22);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(A[0] - r * 0.6, A[1] + s * r * 0.8);
      ctx.bezierCurveTo(A[0] - r * 1.5, top + s * 6, A[0] + r * 1.5, top + s * 6, A[0] + r * 0.6, A[1] + s * r * 0.8);
      ctx.stroke();
      ctx.restore();
      line(ctx, [A[0] + r * 0.95, A[1] + s * r * 1.45], [A[0] + r * 0.6, A[1] + s * r * 0.8], {color, width, arrow: true});
      text(ctx, e.label, A[0], top + s * 9, {size: 15, color: col ?? '#cbd5e1'});
      continue;
    }
    const bend = e.bend ?? 0;
    const len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
    const nx = -(B[1] - A[1]) / len;
    const ny = (B[0] - A[0]) / len;
    const mid: Pt = [(A[0] + B[0]) / 2 + nx * bend, (A[1] + B[1]) / 2 + ny * bend];
    // stop the edge at the border of the circle or box
    const trim = (from: Pt, to: Pt, w?: number): Pt => {
      const d = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
      const cos = Math.abs(to[0] - from[0]) / d;
      const sin = Math.abs(to[1] - from[1]) / d;
      const dist = w ? Math.min(w / 2 / (cos || 1e-6), BOX_H / 2 / (sin || 1e-6)) : r;
      return mixPt(from, to, (dist + 2) / d);
    };
    const a = trim(A, mid, nodes[e.a]!.w);
    const b = trim(B, mid, nodes[e.b]!.w);
    // line() bends around its own chord, so keep the same signed bend
    line(ctx, a, b, {k, bend, color, width, arrow: true});
    if (e.label && k > 0.7) {
      const lx = (A[0] + B[0]) / 2 + nx * (bend / 2 + (bend < 0 ? -12 : 12));
      const ly = (A[1] + B[1]) / 2 + ny * (bend / 2 + (bend < 0 ? -12 : 12));
      text(ctx, e.label, lx, ly, {size: 15, color: col ?? '#cbd5e1'});
    }
  }
  for (const [id, n] of Object.entries(nodes)) {
    if (n.w) {
      const [x, y] = n.p;
      const color = o.active?.(id) ? C.amber : (o.color?.(id) ?? C.blue);
      const alpha = o.nodeAlpha?.(id) ?? 1;
      box(ctx, x, y, n.accept ? '' : n.label, {w: n.w, h: BOX_H, color, alpha, glow: o.active?.(id)});
      if (n.accept) {
        box(ctx, x, y, n.label, {w: n.w - 9, h: BOX_H - 9, color, alpha, size: 15});
      }
      continue;
    }
    state(ctx, n.p, n.label, {
      r, accept: n.accept, active: o.active?.(id), color: o.color?.(id), alpha: o.nodeAlpha?.(id) ?? 1,
    });
  }
}

/* ═════════════ room 1: tokens and regex ═════════════ */

const streamScene = scene(
  'מתווים לטוקנים',
  24,
  [
    [0, 'זו שורת המקור. בשביל המחשב היא רק רצף ארוך של תווים.'],
    [0.14, 'ה־Lexer, המנתח המילולי, הוא השלב הראשון של ה־Compiler.'],
    [0.3, 'הוא קורא תו אחרי תו, ומקבץ תווים שכנים ליחידה אחת.'],
    [0.62, 'כל יחידה כזו נפלטת כ־Token אל ה־Syntax Analysis.'],
    [0.86, 'הרווחים נבלעו בדרך ולא הפכו ל־Token.'],
  ],
  [
    [0, 'Lexical Analysis: character stream → token stream'],
    [0.6, 'Token = ⟨kind, attributes⟩, "a word" that syntax analysis gets as one unit'],
  ],
  (ctx, t) => {
    const src = 'x = b*b - 4*a*c';
    const toks: [number, number, string, string][] = [
      [0, 1, 'ID', '"x"'], [2, 3, 'EQ', ''], [4, 5, 'ID', '"b"'], [5, 6, 'MULT', ''], [6, 7, 'ID', '"b"'],
      [8, 9, 'MINUS', ''], [10, 11, 'INT', '4'], [11, 12, 'MULT', ''], [12, 13, 'ID', '"a"'], [13, 14, 'MULT', ''], [14, 15, 'ID', '"c"'],
    ];
    const stages = ['Lexical', 'Syntax', 'Semantic', 'IR', 'Code Gen'];
    stages.forEach((s, i) => box(ctx, 190 + i * 145, 34, s, {w: 128, h: 34, color: i === 0 ? C.amber : '#334155', glow: i === 0 && t > 0.14}));
    const x0 = 180;
    const cur = stepAt(t, toks.length, 0.28, 0.84);
    const done = t >= 0.84;
    tape(ctx, src, x0, 110, {color: (i) => (cur >= 0 && !done && i >= toks[cur]![0] && i < toks[cur]![1] ? C.amber : src[i] === ' ' && t > 0.86 ? C.red : undefined)});
    if (cur >= 0 && !done) cursor(ctx, x0 + toks[cur]![0] * 40 + 20, 86);
    toks.forEach(([a, , kind, attr], i) => {
      const s = 0.28 + (i * 0.56) / toks.length;
      const k = span(t, s, s + 0.05);
      if (k <= 0) return;
      const col = i % 6;
      const dest: Pt = [130 + col * 140, 230 + Math.floor(i / 6) * 100];
      const p = mixPt([x0 + a * 40 + 20, 110], dest, k);
      box(ctx, p[0], p[1], kind, {w: 110, h: 38, color: C.green, alpha: k});
      if (attr) text(ctx, attr, p[0], p[1] + 34, {color: C.amber, size: 16, alpha: k});
    });
  },
  ask(
    'כמה Tokens ה־Lexer יפלוט עבור השורה  y = a - 10  (רווחים מסוננים)?',
    ['8', '5', '6', '4'],
    1,
    'ID(y), EQ, ID(a), MINUS, INT(10). המספר 10 הוא Token אחד, לא שניים, והרווחים אינם Tokens.',
  ),
);

const kindScene = scene(
  'kind ו־attributes',
  24,
  [
    [0, 'Token הוא בערך מילה בשפה: מזהה, ערך, או מילה שמורה.'],
    [0.12, 'ליתר דיוק: כל דבר שה־Parser צריך לקבל כיחידה אחת.'],
    [0.24, 'לכל Token יש kind, כלומר לאיזה סוג הוא שייך.'],
    [0.5, 'צפו איך כל מחרוזת נופלת אל המגירה של ה־kind שלה.'],
    [0.8, 'ה־attribute שומר את הפרט הספציפי: איזה שם, או איזה ערך.'],
  ],
  [
    [0.24, 'A token has a kind and lexical attributes'],
    [0.5, 'Kinds: ID, NUM, FLOATNUM, STRING, IF, LPAREN, RPAREN, MINUS, ...'],
  ],
  (ctx, t) => {
    const items: [string, number][] = [
      ['total', 0], ['(', 5], ['if', 4], ['7', 1], ['2.5', 2], ['-', 7], ['"hi"', 3], [')', 6], ['z0', 0],
    ];
    const kinds = ['ID', 'NUM', 'FLOATNUM', 'STRING', 'IF', 'LPAREN', 'RPAREN', 'MINUS'];
    kinds.forEach((k, i) => box(ctx, 70 + i * 117, 310, k, {w: 108, h: 44, color: C.violet, size: 15}));
    const count = new Array<number>(8).fill(0);
    items.forEach(([lex, k], i) => {
      const n = count[k]!++;
      const s = 0.28 + i * 0.058;
      const u = span(t, s, s + 0.1);
      const from: Pt = [80 + i * 100, 80];
      const to: Pt = [70 + k * 117, 262 - n * 40];
      const p = mixPt(from, to, u);
      box(ctx, p[0], p[1], lex, {w: 86, h: 34, color: u > 0 && u < 1 ? C.amber : u === 1 ? C.green : C.blue, glow: u > 0 && u < 1});
    });
    text(ctx, 'מחרוזות מהקלט', 480, 34, {color: C.dim, size: 16});
    const a = span(t, 0.8, 0.86);
    box(ctx, 250, 374, '⟨ID, "total"⟩', {w: 200, h: 38, color: C.green, alpha: a});
    box(ctx, 480, 374, '⟨NUM, 7⟩', {w: 180, h: 38, color: C.green, alpha: span(t, 0.86, 0.92)});
    box(ctx, 710, 374, '⟨LPAREN⟩', {w: 180, h: 38, color: C.green, alpha: span(t, 0.92, 0.98)});
  },
  ask(
    'מה נכון לגבי שני ה־Tokens שנוצרים מהמחרוזות  price  ו־  qty ?',
    ['kind שונה ו־attribute זהה', 'אותו kind (ID), attributes שונים', 'אותו kind ואותו attribute', 'אלה מילים שמורות, ולכן לכל אחת kind משלה'],
    1,
    'שתיהן מזהים, ולכן kind=ID. מה שמבדיל ביניהן הוא ה־attribute (השם).',
  ),
);

const discardScene = scene(
  'מה נזרק בדרך',
  22,
  [
    [0, 'לא כל מה שכתוב בקובץ מגיע ל־Parser.'],
    [0.2, 'Comments מזוהים, מטופלים ונזרקים.'],
    [0.4, 'גם Preprocessor directives ו־Macros אינם Tokens.'],
    [0.62, 'ו־White spaces: רווח, tab, carriage return ו־line feed.'],
    [0.82, 'שימו לב: ה־Lexer חייב לזהות אותם כדי לדעת לזרוק אותם.'],
  ],
  [
    [0.2, 'Comments, preprocessor directives, macros, white spaces are not tokens'],
    [0.8, 'They are recognized, handled, and then discarded'],
  ],
  (ctx, t) => {
    const items: [string, boolean][] = [
      ['#include <foo.h>', false], ['#define SIZE 8', false], ['/* note */', false], ['int', true],
      ['\\t', false], ['n', true], ['␣', false], ['=', true], ['\\r \\n', false], ['SIZE_ID', true],
    ];
    box(ctx, 480, 200, 'Lexer', {w: 130, h: 90, color: C.amber, glow: true, size: 24});
    text(ctx, 'אל ה־Parser', 830, 60, {color: C.green, size: 18});
    text(ctx, 'פח: נזרק', 830, 335, {color: C.red, size: 18});
    let kept = 0;
    let gone = 0;
    items.forEach(([s, keep], i) => {
      const a = 0.06 + i * 0.08;
      const u = span(t, a, a + 0.08);
      const v = span(t, a + 0.09, a + 0.17);
      const slot = keep ? kept++ : gone++;
      const start: Pt = [130, 60 + i * 32];
      const out: Pt = keep ? [830, 100 + slot * 40] : [650 + (slot % 2) * 170, 250 + Math.floor(slot / 2) * 26];
      let p = mixPt(start, [480, 200], u);
      if (v > 0) p = mixPt([480, 200], out, v);
      box(ctx, p[0], p[1], s, {
        w: keep ? 130 : 160, h: keep || v === 0 ? 28 : 24, size: 14,
        color: v === 0 ? C.blue : keep ? C.green : C.red, alpha: keep ? 1 : 1 - 0.45 * v,
      });
    });
  },
  ask(
    'איזה מאלה ה־Lexer יעביר ל־Parser כ־Token?',
    ['הערה בסוף שורה', 'תו tab', 'המחרוזת "done" שבתוך printf', 'השורה #include <math.h>'],
    2,
    'מחרוזת היא Token מסוג STRING. הערות, רווחים ו־directives מזוהים ונזרקים.',
  ),
);

const termsScene = scene(
  'Lexeme, Pattern, Token',
  24,
  [
    [0, 'שלושה מושגים שאסור לבלבל ביניהם.'],
    [0.14, 'Lexeme: רצף התווים עצמו, שהופרד משאר התוכנית לפי מוסכמה.'],
    [0.36, 'Pattern: כלל שמגדיר קבוצה של מחרוזות.'],
    [0.56, 'Token: הזוג של kind ו־attributes.'],
    [0.72, 'כל Lexeme שעובר בתבנית מקבל ממנה את ה־kind.'],
    [0.9, 'תבנית קצרה אחת מתארת אינסוף מזהים. זה כל הרעיון.'],
  ],
  [
    [0.14, 'Lexeme (symbol): a series of characters separated by a convention (space, ;, word boundary)'],
    [0.36, 'Pattern: a rule specifying a set of strings'],
    [0.56, 'Token: a pair ⟨kind, attributes⟩'],
    [0.9, 'Goal: characterize unbounded sets of values using a bounded description'],
  ],
  (ctx, t) => {
    text(ctx, 'Lexeme', 130, 40, {color: C.blue, alpha: span(t, 0.14, 0.2)});
    text(ctx, 'Pattern', 480, 40, {color: C.violet, alpha: span(t, 0.36, 0.42)});
    text(ctx, 'Token', 830, 40, {color: C.green, alpha: span(t, 0.56, 0.62)});
    box(ctx, 480, 190, 'letter (letter | digit)*', {w: 280, h: 80, color: C.violet, alpha: span(t, 0.36, 0.42), glow: t > 0.7});
    text(ctx, 'מתחיל באות, ואחריה אותיות וספרות', 480, 255, {color: C.dim, size: 16, alpha: span(t, 0.42, 0.48)});
    const lex = ['x0', 'b2b', 'heIsNoOne', 'rate', 'k9'];
    lex.forEach((l, i) => {
      const a = 0.62 + i * 0.065;
      const u = span(t, a, a + 0.07);
      const v = span(t, a + 0.07, a + 0.12);
      const y = 90 + i * 66;
      if (v === 0) {
        const p = mixPt([130, y], [480, 190], u);
        box(ctx, p[0], p[1], l, {w: 140, h: 36, alpha: span(t, 0.14 + i * 0.03, 0.2 + i * 0.03)});
      } else {
        const p = mixPt([480, 190], [830, y], v);
        box(ctx, p[0], p[1], `⟨ID,"${l}"⟩`, {w: 220, h: 36, color: C.green});
        text(ctx, l, 130, y, {color: C.dim, size: 18});
      }
    });
  },
  ask(
    'בקלט  sum = 18  מהו ה־Lexeme, ומהו ה־Token של המספר?',
    ['Lexeme: ‏[0-9]+ , ‏Token: ‏18', 'Lexeme: ‏⟨NUM,18⟩ , ‏Token: ‏18', 'Lexeme: ‏18 , ‏Token: ‏⟨NUM,18⟩', 'Lexeme: ‏NUM , ‏Token: ‏[0-9]+'],
    2,
    'ה־Lexeme הוא התווים בקלט, ה־Pattern הוא הביטוי [0-9]+, וה־Token הוא הזוג שנשלח הלאה.',
  ),
);

const basicScene = scene(
  'Regular Expressions: אבני הבסיס',
  28,
  [
    [0, 'את התבניות כותבים כ־Regular Expressions מעל אלפבית Σ של תווים.'],
    [0.12, 'האות x מתאימה רק לתו x.'],
    [0.3, 'נקודה מתאימה לכל תו, בדרך כלל חוץ מירידת שורה.'],
    [0.48, 'סוגריים מרובעים: אחד מהתווים שברשימה.'],
    [0.64, 'מקף בתוך הסוגריים מגדיר טווח.'],
    [0.8, 'הסימן ^ בתחילתם הופך לקבוצה המשלימה.'],
    [0.93, 'כדי לכלול גם ירידת שורה כותבים למשל [^] .'],
  ],
  [
    [0.12, 'x : the single letter x from the alphabet Σ'],
    [0.3, '. : any character (usually excluding new-line);  .|[\\r\\n] or [^] include it'],
    [0.48, '[xyz] : any of x,y,z ;  [a-z] : a range ;  [^xyz] : complement'],
  ],
  (ctx, t) => {
    const chars = ['x', 'y', 'q', '7', 'B', '\\n'];
    const pats: [string, (c: string) => boolean][] = [
      ['x', (c) => c === 'x'],
      ['.', (c) => c !== '\\n'],
      ['[xq7]', (c) => ['x', 'q', '7'].includes(c)],
      ['[a-z]', (c) => ['x', 'y', 'q'].includes(c)],
      ['[^xyz]', (c) => !['x', 'y'].includes(c)],
    ];
    const starts = [0.12, 0.3, 0.48, 0.64, 0.8];
    let p = -1;
    starts.forEach((s, i) => { if (t >= s) p = i; });
    const shown = p < 0 ? pats[0]! : pats[p]!;
    box(ctx, 480, 190, shown[0], {w: 190, h: 66, color: C.violet, size: 28, glow: true});
    text(ctx, 'שער הסינון', 480, 138, {color: C.dim, size: 16});
    chars.forEach((c, i) => {
      const x = 130 + i * 140;
      const s = p < 0 ? 2 : starts[p]! + i * 0.015;
      const u = span(t, s, s + 0.05);
      const ok = p >= 0 && shown[1](c);
      const y = u < 1 ? mix(70, 190, u < 0.5 ? 0 : (u - 0.5) * 2) : ok ? 320 : 70;
      const passing = u > 0.5;
      box(ctx, x + (u === 1 && !ok ? shake(t, t < s + 0.08) : 0), passing && ok ? y : 70, c, {
        w: 62, h: 44, size: 22, color: u < 1 ? C.blue : ok ? C.green : C.red,
      });
      if (passing && ok) text(ctx, c, x, 70, {color: C.dim});
    });
    text(ctx, 'עבר = מתאים לתבנית', 480, 372, {color: C.green, size: 16});
    text(ctx, pats.slice(0, Math.max(0, p + 1)).map((q) => q[0]).join('    '), 480, 252, {color: C.dim, size: 16});
  },
  ask(
    'אילו מהתווים  k , 3 , m  מתאימים ל־  [^a-l] ?',
    ['k בלבד', '3 ו־m', 'k ו־m', 'שלושתם'],
    1,
    '^ בתחילת הסוגריים הוא משלים: כל תו שאינו בטווח a-l. האות k בתוך הטווח, 3 ו־m מחוצה לו.',
  ),
);

const opsScene = scene(
  'חזרה, הרכבה וקדימויות',
  32,
  [
    [0, 'R? פירושו פעם אחת או אף פעם.'],
    [0.14, 'R* פירושו אפס או יותר חזרות.'],
    [0.28, 'R+ פירושו לפחות חזרה אחת.'],
    [0.42, 'שרשור: R1R2. איחוד: R1|R2, אחד מהשניים.'],
    [0.56, 'בלי סוגריים: קודם אופרטורי החזרה, אחר כך שרשור, ובסוף האיחוד.'],
    [0.74, 'לכן  ab|cd*  הוא או ab, או c ואחריו כמה d שרוצים.'],
    [0.9, 'סוגריים משמשים כדי לשנות את הקדימות.'],
  ],
  [
    [0, 'R? : R or nothing ;  R* : zero or more ;  R+ : one or more'],
    [0.42, 'R1R2 : R1 followed by R2 ;  R1|R2 : either R1 or R2 ;  (R) : grouping'],
    [0.56, 'Precedence, high to low: ? * + , then concatenation, then |'],
  ],
  (ctx, t) => {
    if (t < 0.56) {
      const rows: [string, string[], number][] = [
        ['a?', ['ε', 'a'], 0],
        ['a*', ['ε', 'a', 'aa', 'aaa', '…'], 0.14],
        ['a+', ['a', 'aa', 'aaa', '…'], 0.28],
        ['ab|c', ['ab', 'c'], 0.42],
      ];
      rows.forEach(([re, out, at], r) => {
        const y = 60 + r * 90;
        if (t < at) return;
        box(ctx, 140, y, re, {w: 140, h: 54, color: C.violet, size: 24, glow: t < at + 0.14});
        out.forEach((s, i) => {
          const u = span(t, at + 0.01 + i * 0.022, at + 0.06 + i * 0.022);
          box(ctx, mix(140, 340 + i * 120, u), y, s, {w: 96, h: 40, color: C.green, alpha: u});
        });
      });
      return;
    }
    text(ctx, 'ab|cd*', 480, 36, {size: 30, color: C.violet});
    const k1 = span(t, 0.58, 0.64);
    const k2 = span(t, 0.64, 0.7);
    const k3 = span(t, 0.7, 0.76);
    box(ctx, 480, 90, '|', {w: 60, color: C.red, alpha: k3});
    line(ctx, [460, 108], [320, 160], {k: k3});
    line(ctx, [500, 108], [640, 160], {k: k3});
    box(ctx, 320, 180, 'concat', {w: 100, color: C.amber, alpha: k2});
    box(ctx, 640, 180, 'concat', {w: 100, color: C.amber, alpha: k2});
    line(ctx, [300, 200], [250, 250], {k: k2});
    line(ctx, [340, 200], [390, 250], {k: k2});
    line(ctx, [620, 200], [570, 250], {k: k2});
    line(ctx, [660, 200], [710, 250], {k: k2});
    box(ctx, 250, 270, 'a', {w: 56});
    box(ctx, 390, 270, 'b', {w: 56});
    box(ctx, 570, 270, 'c', {w: 56});
    box(ctx, 710, 270, '*', {w: 56, color: C.green, alpha: k1, glow: t < 0.66});
    line(ctx, [710, 290], [710, 320], {k: k1});
    box(ctx, 710, t < 0.6 ? 270 : mix(270, 338, k1), 'd', {w: 56});
    const tests: [string, boolean][] = [['ab', true], ['cddd', true], ['abdd', false], ['c', true]];
    tests.forEach(([s, ok], i) => {
      const a = 0.77 + i * 0.05;
      box(ctx, 130 + i * 130, 372, `${s} ${ok ? '✓' : '✗'}`, {w: 110, h: 36, color: ok ? C.green : C.red, alpha: span(t, a, a + 0.04)});
    });
    box(ctx, 760, 372, '(ab|cd)*', {w: 180, h: 36, color: C.violet, alpha: span(t, 0.9, 0.95)});
  },
  ask(
    'איזו מחרוזת מתאימה ל־  x(y|z)+w?  ?',
    ['xw', 'xyzz', 'xyww', 'yzw'],
    1,
    'צריך x, אחריו לפחות אות אחת מ־y/z, ואז w לכל היותר פעם אחת. xyzz מתאים בלי w.',
  ),
);

const examplesScene = scene(
  'בונים תבניות: word, int, decimal',
  34,
  [
    [0, 'מילים שמורות הן התבנית הקלה: if היא פשוט האותיות if.'],
    [0.1, 'word: אות גדולה או קטנה, ואחריה אותיות קטנות בלבד.'],
    [0.25, 'מגדירים digit פעם אחת, ומשתמשים בו כמו macro.'],
    [0.38, 'int: סימן אופציונלי ואז ספרות. אבל (+|-) שגוי, כי + הוא אופרטור.'],
    [0.52, 'וגם [+-] מסומן בשקף כטעות: מקף בסוגריים מציין טווח. מגינים ב־backslash.'],
    [0.66, 'decimal: ספרות, אולי חלק עשרוני, אולי exponent.'],
    [0.78, 'עקבו אחרי המחרוזת: כל חלק אופציונלי נבלע או מדולג.'],
  ],
  [
    [0, 'if = if ;  then = then ;  word = [A-Za-z][a-z]*'],
    [0.25, 'digit = [0-9] ;  digits = digit+'],
    [0.52, 'int = (\\+|-)?digits   or   [+\\-]?digits'],
    [0.66, 'decimal = digits ( \\. digits )? ( e (\\+|-)? digits )?'],
  ],
  (ctx, t) => {
    code(ctx, 30, 20, ['if    = if', 'word  = [A-Za-z][a-z]*', 'digit = [0-9]', 'digits = digit+'], {
      w: 330, active: t < 0.1 ? 0 : t < 0.25 ? 1 : t < 0.31 ? 2 : t < 0.38 ? 3 : -1,
    });
    if (t >= 0.38 && t < 0.66) {
      const fixed = t > 0.58;
      box(ctx, 660, 60, 'int = (+|-)?digits', {w: 340, h: 44, color: fixed ? C.green : C.red, alpha: t < 0.5 ? 1 : 0.35});
      box(ctx, 660, 118, 'int = [+-]?digits', {w: 340, h: 44, color: C.red, alpha: span(t, 0.5, 0.54)});
      text(ctx, '✗', 455 + shake(t, t < 0.48), 60, {color: C.red, size: 30, alpha: span(t, 0.42, 0.46)});
      text(ctx, '✗', 455 + shake(t, t < 0.6), 118, {color: C.red, size: 30, alpha: span(t, 0.54, 0.57)});
      box(ctx, 660, 200, 'int = [+\\-]?digits', {w: 340, h: 48, color: C.green, alpha: span(t, 0.58, 0.63), glow: true});
      text(ctx, '✓', 455, 200, {color: C.green, size: 30, alpha: span(t, 0.6, 0.64)});
    }
    if (t >= 0.66) {
      const parts: [string, string, number, number, boolean][] = [
        ['digits', '40', 0, 2, false], ['( \\. digits )?', '.5', 2, 4, true], ['( e (\\+|-)? digits )?', 'e-3', 4, 7, true],
      ];
      const s = '40.5e-3';
      const step = stepAt(t, 3, 0.74, 0.92);
      tape(ctx, s, 340, 170, {cw: 46, color: (i) => {
        if (step < 0) return undefined;
        const part = i < 2 ? 0 : i < 4 ? 1 : 2;
        return part <= step ? [C.blue, C.amber, C.pink][part] : undefined;
      }});
      parts.forEach(([p, lex, a, b, opt], i) => {
        const x = [160, 430, 750][i]!;
        const col = [C.blue, C.amber, C.pink][i]!;
        box(ctx, x, 290, p, {w: [150, 250, 320][i]!, h: 48, color: col, glow: step === i});
        if (step >= i) {
          line(ctx, [340 + ((a + b) / 2) * 46, 192], [x, 264], {color: col, arrow: true});
          text(ctx, lex, x, 334, {color: col, size: 20});
        }
        if (opt) text(ctx, 'אופציונלי', x, 362, {color: C.dim, size: 14});
      });
      text(ctx, '7  ✓     6e2  ✓     .5  ✗     5.  ✗', 480, 390, {size: 18, color: C.green, alpha: span(t, 0.93, 0.97)});
    }
  },
  ask(
    'איזו מחרוזת מתאימה ל־decimal  =  digits ( \\. digits )? ( e (\\+|-)? digits )?',
    ['3.e5', 'e+4', '12e+7', '1.2.3'],
    2,
    'אחרי נקודה חייבות לבוא ספרות, חייבים להתחיל בספרה, ויש לכל היותר חלק עשרוני אחד. החלק העשרוני אופציונלי ולכן 12e+7 חוקי.',
  ),
);

const escapeScene = scene(
  'Escape: תו או אופרטור?',
  20,
  [
    [0, 'איך כותבים "תו + אחד או יותר"?'],
    [0.18, 'הביטוי (+)+ שגוי: ה־+ שבתוך הסוגריים הוא אופרטור בלי שום ביטוי לפניו.'],
    [0.45, 'backslash לפני אופרטור הופך אותו לתו רגיל.'],
    [0.62, 'עכשיו (\\+)+ הוא התו +, והאופרטור + חוזר עליו.'],
    [0.85, 'כך גם \\* , \\? ו־\\[ .'],
  ],
  [
    [0.45, 'backslash \\ before any operator turns it into a standard character'],
    [0.62, '(\\+)+ : one or more "+" symbols ;  (+)+ is wrong'],
  ],
  (ctx, t) => {
    box(ctx, 230 + shake(t, t > 0.2 && t < 0.3), 70, '(+)+', {w: 190, h: 60, size: 30, color: t > 0.18 ? C.red : C.violet});
    text(ctx, '✗', 370, 70, {size: 34, color: C.red, alpha: span(t, 0.22, 0.28)});
    const k = span(t, 0.46, 0.6);
    box(ctx, 690, 70, t > 0.6 ? '(\\+)+' : '( +)+', {w: 210, h: 60, size: 30, color: t > 0.6 ? C.green : C.violet, glow: t > 0.6});
    if (t > 0.44 && t <= 0.6) box(ctx, mix(880, 660, k), mix(170, 70, k), '\\', {w: 40, h: 46, color: C.amber, glow: true, size: 28});
    text(ctx, '✓', 830, 70, {size: 34, color: C.green, alpha: span(t, 0.62, 0.66)});
    const n = stepAt(t, 3, 0.64, 0.84);
    tape(ctx, '+++', 390, 190, {cw: 60, color: (i) => (i <= n ? C.green : undefined)});
    if (n >= 0) {
      cursor(ctx, 420 + n * 60, 166);
      text(ctx, `(\\+)+  ×${n + 1}`, 480, 245, {color: C.green});
    }
    ['\\*', '\\?', '\\+', '\\['].forEach((s, i) => {
      const a = 0.85 + i * 0.025;
      box(ctx, 300 + i * 120, 330, `${s}  →  ${s[1]}`, {w: 108, h: 42, color: C.amber, alpha: span(t, a, a + 0.04)});
    });
  },
  ask(
    'איזה ביטוי מתאים בדיוק למחרוזות  a*  ו־  a**  (האות a ואחריה כוכבית מילולית אחת או יותר)?',
    ['a*+', 'a(\\*)+', '\\a**', 'a\\*'],
    1,
    '\\* היא כוכבית מילולית, וה־+ שאחרי הסוגריים דורש לפחות אחת. a\\* מתאים רק לכוכבית אחת.',
  ),
);

const greedyScene = scene(
  'מלכודת: ‎.* בולע יותר מדי',
  24,
  [
    [0, 'ננסה לתאר מחרוזת כך: מרכאה, כל דבר, מרכאה.'],
    [0.18, 'הקלט מכיל שתי מחרוזות נפרדות.'],
    [0.32, 'הנקודה מתאימה גם למרכאות, ולכן ‎.* ממשיך הלאה.'],
    [0.56, 'ה־Lexer מעדיף את ההתאמה הארוכה ביותר, ולכן הכול נבלע כ־Token אחד.'],
    [0.72, 'התיקון: בתוך המחרוזת מתירים כל תו חוץ ממרכאה.'],
    [0.88, 'עכשיו הסריקה חייבת לעצור במרכאה הסוגרת הראשונה.'],
  ],
  [
    [0.32, '. matches any character, including the closing delimiter'],
    [0.72, 'STRING = "[^"]*"   excludes the delimiter from the inside'],
  ],
  (ctx, t) => {
    const s = '"ab"+k+"cd"';
    const fixed = t >= 0.72;
    box(ctx, 480, 50, fixed ? 'STRING = "[^"]*"' : 'STRING = ".*"', {w: 320, h: 52, size: 24, color: fixed ? C.green : C.red, glow: true});
    const n = fixed ? Math.floor(span(t, 0.82, 0.93) * 4) : Math.floor(span(t, 0.24, 0.6) * 11);
    tape(ctx, s, 216, 180, {cw: 48, color: (i) => (i < n ? (fixed ? C.green : i >= 4 && i < 7 ? C.red : C.amber) : undefined)});
    if (n > 0 && n <= s.length) cursor(ctx, 216 + (n - 1) * 48 + 24, 156);
    if (!fixed && t > 0.6) {
      line(ctx, [220, 215], [740, 215], {color: C.red, width: 5, k: span(t, 0.6, 0.66)});
      text(ctx, 'Lexeme אחד, כולל הקוד שבאמצע', 480, 250, {color: C.red, size: 20});
    }
    if (fixed) {
      const a = span(t, 0.93, 0.98);
      box(ctx, 312, 280, 'STRING', {w: 180, color: C.green, alpha: a});
      box(ctx, 456, 280, '+', {w: 50, color: C.blue, alpha: a});
      box(ctx, 528, 280, 'ID', {w: 60, color: C.blue, alpha: a});
      box(ctx, 648, 280, 'STRING', {w: 150, color: C.green, alpha: a});
      text(ctx, 'אותו עיקרון חל על כל תבנית עם פותח וסוגר', 480, 345, {color: C.dim, size: 17, alpha: a});
    }
  },
  ask(
    'התבנית  <.*>  מופעלת על  <a>x<b> . מה יהיה ה־Lexeme הראשון?',
    ['<a>', '<a>x<b>', '<b>', 'שגיאה מילולית'],
    1,
    'הנקודה מתאימה גם ל־> , וההתאמה הארוכה ביותר מסתיימת ב־> האחרון. לתיקון: <[^>]*>.',
  ),
);

const limitScene = scene(
  'הגבול: מה Regular Expression לא יכול',
  26,
  [
    [0, 'האם תבנית יכולה לוודא שהסוגריים מאוזנים, בכל עומק?'],
    [0.15, 'כל Regular Expression מתורגם לאוטומט עם מספר סופי של מצבים.'],
    [0.3, 'נבנה מונה סוגריים מארבעה מצבים, וכל ( מקדם אותנו מצב.'],
    [0.6, 'בעומק 4 נגמרו המצבים. אין איפה לזכור שנפתח עוד סוגר.'],
    [0.78, 'כל אוטומט סופי נכשל כך מעומק מסוים: אין לו זיכרון לא חסום.'],
    [0.9, 'לכן קינון בודק ה־Parser, בעזרת דקדוק ומחסנית.'],
  ],
  [
    [0.15, 'A finite automaton has a finite set of states Q, hence finite memory'],
    [0.9, 'Unbounded nesting is not regular; it is left to Syntax Analysis'],
  ],
  (ctx, t) => {
    const n = stepAt(t, 5, 0.3, 0.72);
    tape(ctx, '(((((', 360, 70, {cw: 48, color: (i) => (i <= n ? (i === 4 ? C.red : C.amber) : undefined)});
    if (n >= 0) cursor(ctx, 384 + n * 48, 46);
    const nodes: Record<string, Node> = {};
    for (let i = 0; i < 4; i++) nodes[`${i}`] = {p: [240 + i * 160, 220], label: `${i}`, accept: i === 0};
    const edges: Edge[] = [];
    for (let i = 0; i < 3; i++) {
      edges.push({a: `${i}`, b: `${i + 1}`, label: '(', bend: -30}, {a: `${i + 1}`, b: `${i}`, label: ')', bend: -30});
    }
    automaton(ctx, nodes, edges, {r: 28, active: (id) => Number(id) === Math.min(3, n + 1) && n < 4});
    text(ctx, 'המצב = כמה סוגריים פתוחים', 480, 310, {color: C.dim, size: 16});
    if (n === 4) {
      box(ctx, 860 + shake(t, t < 0.7), 220, '?', {w: 56, h: 56, color: C.red, size: 30, glow: true});
      line(ctx, [750, 220], [830, 220], {color: C.red, arrow: true, dashed: true});
    }
    box(ctx, 480, 362, 'Parser: stack  ( ( ( ( (  …', {w: 360, color: C.green, alpha: span(t, 0.9, 0.95)});
  },
  ask(
    'איזו מהשפות הבאות אפשר לתאר ב־Regular Expression?',
    ['n סוגריים פותחים ואחריהם בדיוק n סוגרים, לכל n', 'מחרוזות של אותיות a שאורכן זוגי', 'if-else מקוננים בכל עומק', 'ביטויים חשבוניים עם סוגריים מאוזנים'],
    1,
    '(aa)* מספיק: צריך לזכור רק זוגי או אי־זוגי, כמות זיכרון קבועה. בשאר צריך לספור בלי חסם.',
  ),
);

/* ═════════════ room 2: regex → NFA → DFA ═════════════ */

const pipelineScene = scene(
  'מהגדרות לסורק אוטומטי',
  22,
  [
    [0, 'את ה־Lexer לא חייבים לכתוב ביד: אפשר לייצר אותו מהגדרות הטוקנים.'],
    [0.2, 'בשלב ראשון כל הביטויים הרגולריים הופכים לאוטומט לא דטרמיניסטי, NFA.'],
    [0.4, 'ממנו בונים אוטומט דטרמיניסטי, DFA.'],
    [0.6, 'וה־DFA הוא שרץ על תווי הקלט ופולט את זרם הטוקנים.'],
  ],
  [[0.2, 'Regex → NFA → DFA : use finite-state automata to match regular expressions']],
  (ctx, t) => {
    code(ctx, 30, 130, ['IF  : if', 'TH  : then', 'REL : [<>]=? | == | <>', 'INT : [0-9]+'], {w: 270, lineH: 32});
    text(ctx, 'הגדרות', 165, 105, {color: C.dim});
    box(ctx, 450, 195, 'NFA', {w: 130, h: 80, color: C.violet, size: 26, glow: t > 0.2 && t < 0.4, alpha: span(t, 0.18, 0.24)});
    box(ctx, 660, 195, 'DFA', {w: 130, h: 80, color: C.green, size: 26, glow: t > 0.4, alpha: span(t, 0.38, 0.44)});
    line(ctx, [305, 195], [380, 195], {k: span(t, 0.18, 0.25), arrow: true, color: C.violet});
    line(ctx, [520, 195], [590, 195], {k: span(t, 0.38, 0.45), arrow: true, color: C.green});
    const input = 'if x<=42';
    const toks: [number, number, string][] = [[0, 2, 'IF'], [3, 4, 'ID'], [4, 6, 'REL'], [6, 8, 'INT']];
    const cur = stepAt(t, 4, 0.6, 0.96);
    tape(ctx, input, 500, 55, {color: (i) => (cur >= 0 && i >= toks[cur]![0] && i < toks[cur]![1] ? C.amber : undefined)});
    toks.forEach(([a, b, kind], i) => {
      const s = 0.6 + i * 0.09;
      if (t < s) return;
      const u = span(t, s, s + 0.04);
      const v = span(t, s + 0.04, s + 0.08);
      const from: Pt = [500 + ((a + b) / 2) * 40, 55];
      const p = v > 0 ? mixPt([660, 195], [420 + i * 140, 340], v) : mixPt(from, [660, 195], u);
      box(ctx, p[0], p[1], v > 0.3 ? kind : input.slice(a, b), {w: 110, color: v > 0.3 ? C.green : C.amber});
    });
  },
  ask(
    'מה הסדר הנכון בבניית מנתח מילולי אוטומטי?',
    ['DFA → Regex → NFA', 'Regex → NFA → DFA → ריצה על הקלט', 'Regex → ריצה על הקלט → DFA', 'NFA → Regex → DFA'],
    1,
    'מתחילים מתיאור התבניות, בונים NFA (קל להרכבה), ממירים ל־DFA (קל להרצה) ומריצים.',
  ),
);

const dfaScene = scene(
  'DFA: אוטומט דטרמיניסטי',
  28,
  [
    [0, 'DFA מוגדר על ידי חמישה רכיבים: אלפבית, מצבים, מצב התחלה, מצבים מקבלים ופונקציית מעברים.'],
    [0.18, 'δ היא פונקציה: לכל מצב ותו יש לכל היותר צעד אחד לעקוב אחריו.'],
    [0.32, 'נריץ את הקלט abba. מתחילים ב־q0.'],
    [0.46, 'כל תו שנקרא מזיז את הסמן לאורך קשת אחת.'],
    [0.84, 'הקלט נגמר במצב מקבל, ולכן המילה מתקבלת.'],
  ],
  [
    [0, 'DFA: M = (Σ, Q, δ, q0, F)   q0 ∈ Q ,  F ⊆ Q'],
    [0.18, 'δ : Q × Σ → Q'],
    [0.84, 'w is accepted if the state reached after reading w is in F'],
  ],
  (ctx, t) => {
    const nodes: Record<string, Node> = {
      q0: {p: [170, 230], label: 'q0'}, q1: {p: [350, 230], label: 'q1'}, q2: {p: [530, 230], label: 'q2', accept: true},
    };
    const edges: Edge[] = [
      {a: 'q0', b: 'q0', label: 'a'}, {a: 'q0', b: 'q1', label: 'b'}, {a: 'q1', b: 'q1', label: 'b'},
      {a: 'q1', b: 'q2', label: 'a'}, {a: 'q2', b: 'q0', label: 'a', bend: 130}, {a: 'q2', b: 'q1', label: 'b', bend: 55},
    ];
    const path = ['q0', 'q0', 'q1', 'q1', 'q2'];
    const i = stepAt(t, 4, 0.36, 0.84);
    const frac = i < 0 ? 0 : Math.min(1, (t - 0.36 - i * 0.12) / 0.12);
    const at = i < 0 ? 'q0' : frac < 0.6 ? path[i]! : path[i + 1]!;
    automaton(ctx, nodes, edges, {
      r: 28,
      active: (id) => id === at,
      edgeColor: (e) => (i >= 0 && t < 0.84 && e.a === path[i] && e.b === path[i + 1] ? C.amber : undefined),
    });
    line(ctx, [90, 230], [140, 230], {arrow: true, color: C.text});
    tape(ctx, 'abba', 270, 50, {cw: 52, color: (j) => (j === i && t < 0.84 ? C.amber : j <= i ? C.green : undefined)});
    if (i >= 0 && t < 0.84) cursor(ctx, 296 + i * 52, 26);
    table(ctx, 660, 120, [['δ', 'a', 'b'], ['q0', 'q0', 'q1'], ['q1', 'q2', 'q1'], ['q2', 'q0', 'q1']], {
      colW: 80, rowH: 40, size: 18,
      mark: (r, c) => (i >= 0 && t < 0.84 && r === ['q0', 'q1', 'q2'].indexOf(path[i]!) + 1 && c === ('abba'[i] === 'a' ? 1 : 2) ? C.amber : undefined),
    });
    text(ctx, '✓ accept', 530, 330, {color: C.green, size: 22, alpha: span(t, 0.85, 0.9)});
  },
  ask(
    'באותו אוטומט, איפה מסתיימת הריצה על  baab  והאם היא מתקבלת?',
    ['q2, מתקבלת', 'q1, לא מתקבלת', 'q0, לא מתקבלת', 'q1, מתקבלת'],
    1,
    'q0 →b q1 →a q2 →a q0 →b q1. המצב q1 אינו ב־F. זה שעברנו ב־q2 באמצע לא משנה.',
  ),
);

const nfaScene = scene(
  'NFA: להיות בכמה מצבים יחד',
  30,
  [
    [0, 'ב־NFA מותרים מעברי ε, שעוברים בלי לקרוא תו, וגם כמה אפשרויות לאותו תו.'],
    [0.14, 'לכן לפני קריאת תו כלשהו אנחנו כבר בקבוצה: 0, 1 ו־3.'],
    [0.34, 'קוראים x. שני הענפים מתקדמים במקביל.'],
    [0.54, 'בקבוצה יש מצב מקבל, כלומר x מתקבלת.'],
    [0.64, 'קוראים y. הענף העליון נתקע ונעלם, התחתון ממשיך.'],
    [0.84, 'גם xy מתקבלת: מספיק שאחד המצבים שהגענו אליהם מקבל.'],
  ],
  [
    [0, 'NFA: M = (Σ, Q, δ, q0, F) ,  δ : Q × (Σ ∪ {ε}) → 2^Q'],
    [0.34, 'On a word w, M reaches a set of states, or gets stuck'],
    [0.84, 'M accepts w if some reached state is final'],
  ],
  (ctx, t) => {
    const nodes: Record<string, Node> = {
      '0': {p: [180, 200], label: '0'}, '1': {p: [360, 110], label: '1'}, '2': {p: [540, 110], label: '2', accept: true},
      '3': {p: [360, 290], label: '3'}, '4': {p: [540, 290], label: '4'}, '5': {p: [720, 290], label: '5', accept: true},
    };
    const edges: Edge[] = [
      {a: '0', b: '1', label: 'ε'}, {a: '0', b: '3', label: 'ε'}, {a: '1', b: '2', label: 'x'},
      {a: '3', b: '4', label: 'x'}, {a: '4', b: '5', label: 'y'},
    ];
    const set = t < 0.14 ? ['0'] : t < 0.4 ? ['0', '1', '3'] : t < 0.7 ? ['2', '4'] : ['5'];
    automaton(ctx, nodes, edges, {r: 28, active: (id) => set.includes(id)});
    const eps = span(t, 0.08, 0.14);
    if (eps > 0 && eps < 1) for (const y of [110, 290]) pulse(ctx, [[180, 200], [360, y]], eps, C.violet);
    const x = span(t, 0.34, 0.4);
    if (x > 0 && x < 1) for (const y of [110, 290]) pulse(ctx, [[360, y], [540, y]], x, C.amber, 'x');
    const y = span(t, 0.64, 0.7);
    if (y > 0 && y < 1) {
      pulse(ctx, [[540, 290], [720, 290]], y, C.amber, 'y');
      text(ctx, '✗ stuck', 600, 110 + 45, {color: C.red});
    }
    tape(ctx, 'xy', 800, 50, {color: (j) => (j === 0 ? (t >= 0.34 ? C.green : undefined) : t >= 0.64 ? C.green : undefined)});
    box(ctx, 790, 180, `{ ${set.join(', ')} }`, {w: 200, h: 56, color: C.amber, size: 24});
    text(ctx, 'הקבוצה הנוכחית', 790, 136, {color: C.dim, size: 15});
    text(ctx, 'x ✓', 540, 62, {color: C.green, size: 22, alpha: span(t, 0.54, 0.58)});
    text(ctx, 'xy ✓', 720, 345, {color: C.green, size: 22, alpha: span(t, 0.84, 0.88)});
  },
  ask(
    'באותו NFA, מה קורה על הקלט  y ?',
    ['מתקבל, כי יש מצב מקבל באוטומט', 'נתקע: מ־0, 1, 3 אין מעבר על y, ולכן לא מתקבל', 'מגיעים למצב 5', 'מדלגים על y בעזרת ε'],
    1,
    'הקבוצה ההתחלתית היא {0,1,3}, ולאף אחד מהם אין קשת y. קבוצה ריקה: לא מתקבל.',
  ),
);

const basicNfaScene = scene(
  'Thompson: שלוש אבני בסיס',
  20,
  [
    [0, 'בונים NFA לפי מבנה הביטוי: קודם החלקים הקטנים.'],
    [0.14, 'עבור ε: מצב אחד שהוא גם התחלה וגם מקבל.'],
    [0.4, 'עבור תו a: שני מצבים וקשת אחת שמסומנת a.'],
    [0.7, 'עבור הקבוצה הריקה: מצב התחלה שאין ממנו דרך לקבלה.'],
  ],
  [
    [0.14, 'R = ε : a single state, both initial and accepting'],
    [0.4, 'R = a : start --a--> accept'],
    [0.7, 'R = ∅ : a start state with no accepting state'],
  ],
  (ctx, t) => {
    const rows: [string, number, number][] = [['R = ε', 70, 0.14], ['R = a', 200, 0.4], ['R = ∅', 320, 0.7]];
    rows.forEach(([label, y, at]) => {
      const k = span(t, at, at + 0.08);
      if (k <= 0) return;
      text(ctx, label, 180, y, {size: 26, color: C.violet, alpha: k});
      line(ctx, [330, y], [mix(330, 408, k), y], {arrow: true, color: C.text});
      state(ctx, [440, y], '', {r: 28, accept: y === 70, alpha: k});
    });
    const k = span(t, 0.46, 0.54);
    line(ctx, [470, 200], [590, 200], {k, arrow: true, color: C.dim, label: 'a'});
    state(ctx, [620, 200], '', {r: 28, accept: true, alpha: k});
    const e = span(t, 0.24, 0.3);
    if (e > 0) text(ctx, '"" ✓', 620, 70, {color: C.green, size: 24, alpha: e});
    const w = span(t, 0.56, 0.66);
    if (w > 0) pulse(ctx, [[440, 200], [620, 200]], w, C.amber, 'a');
    text(ctx, 'שום מילה לא מתקבלת', 640, 320, {color: C.red, size: 20, alpha: span(t, 0.8, 0.86)});
  },
  ask(
    'כמה מילים מקבל האוטומט של R = ε , ואילו?',
    ['אף מילה', 'בדיוק אחת: המילה הריקה', 'כל מילה', 'את התו ε שמופיע בקלט'],
    1,
    'ε אינו תו בקלט אלא המילה הריקה. זה שונה מ־∅, שאין בו אף מילה.',
  ),
);

const concatScene = scene(
  'שרשור: R1R2',
  24,
  [
    [0, 'יש לנו אוטומט M1 עבור a ואוטומט M2 עבור b.'],
    [0.16, 'לשרשור עוטפים בהתחלה ובקבלה חדשות, ומחברים במעברי ε בטור.'],
    [0.38, 'המצבים המקבלים הישנים כבר אינם מקבלים.'],
    [0.5, 'כך נקרא: ε, ואז a, ε, ואז b, ו־ε.'],
    [0.72, 'אפשר לצמצם: מצבים שמחוברים רק ב־ε מתמזגים.'],
  ],
  [
    [0.16, 'R = R1R2 : start --ε--> M1 --ε--> M2 --ε--> accept'],
    [0.72, 'The result can be minimized: ab needs only 3 states'],
  ],
  (ctx, t) => {
    const m = span(t, 0.16, 0.28);
    const z = span(t, 0.74, 0.86);
    const xs0 = [0, 250, 360, 600, 710, 0];
    const xs1 = [100, 250, 390, 530, 670, 820];
    const xsz = [300, 300, 480, 480, 660, 660];
    const x = (i: number) => mix(mix(xs0[i] || xs1[i]!, xs1[i]!, m), xsz[i]!, z);
    const y = 200;
    const show = (i: number) => (i === 0 || i === 5 ? m : 1);
    const lbl: [number, number, string][] = [[0, 1, 'ε'], [1, 2, 'a'], [2, 3, 'ε'], [3, 4, 'b'], [4, 5, 'ε']];
    lbl.forEach(([a, b, l]) => {
      const k = l === 'ε' ? span(t, 0.28, 0.38) : 1;
      if (x(b) - x(a) > 56) line(ctx, [x(a) + 26, y], [x(b) - 26, y], {k, arrow: true, color: l === 'ε' ? C.violet : C.amber, label: l});
    });
    for (let i = 0; i < 6; i++) {
      const acc = i === 5 || ((i === 2 || i === 4) && t < 0.38);
      state(ctx, [x(i), y], '', {r: 24, accept: acc || (z > 0.9 && i === 4), alpha: show(i)});
    }
    text(ctx, 'M1', (x(1) + x(2)) / 2, 140, {color: C.blue, alpha: 1 - z});
    text(ctx, 'M2', (x(3) + x(4)) / 2, 140, {color: C.blue, alpha: 1 - z});
    const w = span(t, 0.5, 0.7);
    if (w > 0 && w < 1) pulse(ctx, [0, 1, 2, 3, 4, 5].map((i) => [x(i), y] as Pt), w);
    text(ctx, 'minimize: ab', 480, 300, {color: C.green, size: 24, alpha: z});
  },
  ask(
    'בונים את R1R2R3 (שלושה תווים) באותה שיטה, בשרשור אחד עם התחלה וקבלה חדשות, לפני צמצום. כמה מעברי ε יש?',
    ['2', '3', '4', '6'],
    2,
    'ε לכניסה של M1, ε בין M1 ל־M2, ε בין M2 ל־M3, ו־ε מ־M3 לקבלה: ארבעה.',
  ),
);

const unionScene = scene(
  'איחוד: R1 | R2',
  24,
  [
    [0, 'לאיחוד שמים את M1 ואת M2 זה מעל זה.'],
    [0.18, 'מוסיפים התחלה חדשה שמתפצלת ב־ε לשניהם.'],
    [0.34, 'ומשתי הקבלות הישנות יוצאים ב־ε לקבלה חדשה אחת.'],
    [0.52, 'על הקלט b שני הענפים מנסים, ורק ענף אחד מצליח.'],
    [0.82, 'בסך הכול נוספו שני מצבים וארבעה מעברי ε.'],
  ],
  [[0.18, 'R = R1|R2 : new start --ε--> M1, M2 ;  M1, M2 --ε--> new accept']],
  (ctx, t) => {
    const k1 = span(t, 0.18, 0.28);
    const k2 = span(t, 0.34, 0.44);
    const nodes: Record<string, Node> = {
      s: {p: [180, 200], label: ''}, p: {p: [360, 100], label: ''}, q: {p: [560, 100], label: '', accept: t < 0.34},
      u: {p: [360, 300], label: ''}, v: {p: [560, 300], label: '', accept: t < 0.34}, f: {p: [740, 200], label: '', accept: true},
    };
    automaton(ctx, nodes, [
      {a: 'p', b: 'q', label: 'a'}, {a: 'u', b: 'v', label: 'b'},
      {a: 's', b: 'p', label: 'ε'}, {a: 's', b: 'u', label: 'ε'}, {a: 'q', b: 'f', label: 'ε'}, {a: 'v', b: 'f', label: 'ε'},
    ], {
      r: 26,
      nodeAlpha: (id) => (id === 's' ? k1 : id === 'f' ? k2 : 1),
      edgeK: (e) => (e.a === 's' ? k1 : e.b === 'f' ? k2 : 1),
      active: (id) => (t > 0.66 ? id === 'v' || (t > 0.72 && id === 'f') : t > 0.58 && (id === 'p' || id === 'u')),
    });
    text(ctx, 'M1', 460, 58, {color: C.blue});
    text(ctx, 'M2', 460, 345, {color: C.blue});
    tape(ctx, 'b', 40, 60, {color: () => (t > 0.66 ? C.green : C.amber), alpha: () => span(t, 0.5, 0.54)});
    const a = span(t, 0.52, 0.58);
    if (a > 0 && a < 1) for (const y of [100, 300]) pulse(ctx, [[180, 200], [360, y]], a, C.violet);
    const b = span(t, 0.6, 0.66);
    if (b > 0 && b < 1) pulse(ctx, [[360, 300], [560, 300]], b, C.amber, 'b');
    const c = span(t, 0.66, 0.72);
    if (c > 0 && c < 1) pulse(ctx, [[560, 300], [740, 200]], c, C.violet);
    text(ctx, '✗', 460, 140, {color: C.red, size: 30, alpha: span(t, 0.6, 0.64)});
    text(ctx, '+2 states,  +4 ε', 860, 340, {color: C.green, size: 18, alpha: span(t, 0.82, 0.87)});
  },
  ask(
    'איזה מצב/ים מקבלים אחרי בניית  R1 | R2 ?',
    ['המקבלים של M1 ושל M2', 'רק המקבל החדש', 'המקבל החדש וגם ההתחלה החדשה', 'רק המקבל של M2'],
    1,
    'הישנים מאבדים את הסימון ומעבירים ב־ε אל קבלה אחת חדשה. כך לכל אוטומט יש קבלה יחידה ואפשר להמשיך להרכיב.',
  ),
);

const starScene = scene(
  'חזרה: R1* ו־R1+',
  28,
  [
    [0, 'עבור כוכבית מוסיפים התחלה וקבלה חדשות סביב M1.'],
    [0.14, 'קשת ε עוקפת את M1: כך מתקבלים אפס מופעים.'],
    [0.3, 'קשת ε חוזרת מסוף M1 לתחילתו: כך אפשר לחזור שוב.'],
    [0.46, 'על הקלט הריק לוקחים את העקיפה.'],
    [0.56, 'על ccc עוברים ב־M1 שלוש פעמים, וחוזרים פעמיים.'],
    [0.88, 'ו־R1+ אינו בנייה חדשה: זה R1 ואחריו R1*.'],
  ],
  [
    [0.14, 'R = R1* : ε bypass (zero times) + ε back edge (repeat)'],
    [0.88, 'R1+ = R1 R1*'],
  ],
  (ctx, t) => {
    const nodes: Record<string, Node> = {
      s: {p: [180, 200], label: ''}, p: {p: [360, 200], label: ''}, q: {p: [560, 200], label: ''},
      f: {p: [740, 200], label: '', accept: true},
    };
    const k = span(t, 0.14, 0.24);
    const back = span(t, 0.3, 0.4);
    automaton(ctx, nodes, [
      {a: 's', b: 'p', label: 'ε'}, {a: 'p', b: 'q', label: 'c'}, {a: 'q', b: 'f', label: 'ε'},
      {a: 's', b: 'f', label: 'ε', bend: 260}, {a: 'q', b: 'p', label: 'ε', bend: 130},
    ], {r: 26, edgeK: (e) => (e.a === 's' && e.b === 'f' ? k : e.a === 'q' && e.b === 'p' ? back : 1)});
    text(ctx, 'M1', 460, 232, {color: C.blue});
    const empty = span(t, 0.46, 0.55);
    if (empty > 0 && empty < 1) pulse(ctx, [[180, 200], [300, 300], [460, 328], [620, 300], [740, 200]], empty, C.violet, 'ε');
    const run: Pt[][] = [
      [[180, 200], [360, 200]], [[360, 200], [560, 200]], [[560, 200], [460, 140], [360, 200]],
      [[360, 200], [560, 200]], [[560, 200], [460, 140], [360, 200]], [[360, 200], [560, 200]], [[560, 200], [740, 200]],
    ];
    const i = stepAt(t, 7, 0.56, 0.86);
    if (i >= 0 && t < 0.86) pulse(ctx, run[i]!, ((t - 0.56) / (0.3 / 7)) % 1);
    const read = t < 0.56 ? 0 : [0, 0, 1, 1, 2, 2, 3, 3][t >= 0.86 ? 7 : i]!;
    tape(ctx, 'ccc', 400, 40, {color: (j) => (j < read ? C.green : undefined)});
    box(ctx, 860, 360, 'c+ = c c*', {w: 160, color: C.green, alpha: span(t, 0.88, 0.93), glow: true});
  },
  ask(
    'אם מוחקים מהאוטומט של c* את קשת העקיפה (ההתחלה → קבלה), איזו שפה מתקבלת?',
    ['c*', 'c+', 'רק c', 'המילה הריקה בלבד'],
    1,
    'בלי העקיפה חייבים לעבור ב־M1 לפחות פעם אחת, וקשת החזרה עדיין מאפשרת לחזור: c+.',
  ),
);

/** The four-rule automaton from the slides: a, abb, a*b+, abab. */
const nfaPos: Record<string, Pt> = {
  '0': [50, 210], '1': [250, 55], '2': [370, 55], '3': [250, 140], '4': [370, 140], '5': [490, 140], '6': [610, 140],
  '7': [250, 250], '8': [370, 250], '9': [250, 345], '10': [370, 345], '11': [490, 345], '12': [610, 345], '13': [730, 345],
};
const nfaAccept: Record<string, string> = {'2': 'a', '6': 'abb', '8': 'a*b+', '13': 'abab'};
const nfaEdges: Edge[] = [
  {a: '1', b: '2', label: 'a'}, {a: '3', b: '4', label: 'a'}, {a: '4', b: '5', label: 'b'}, {a: '5', b: '6', label: 'b'},
  {a: '7', b: '7', label: 'a'}, {a: '7', b: '8', label: 'b'}, {a: '8', b: '8', label: 'b'},
  {a: '9', b: '10', label: 'a'}, {a: '10', b: '11', label: 'b'}, {a: '11', b: '12', label: 'a'}, {a: '12', b: '13', label: 'b'},
];
const epsEdges: Edge[] = ['1', '3', '7', '9'].map((b) => ({a: '0', b, label: 'ε'}));
const nfaNodes = (map: (p: Pt) => Pt = (p) => p): Record<string, Node> =>
  Object.fromEntries(Object.entries(nfaPos).map(([id, p]) => [id, {p: map(p), label: id, accept: id in nfaAccept}]));

const combineScene = scene(
  'אוטומט לכל תבנית, ואז איחוד',
  30,
  [
    [0, 'שלב 1: נותנים שם לכל ביטוי ומקבלים R1 עד Rm. כאן ארבעה.'],
    [0.14, 'שלב 2: בונים NFA נפרד לכל אחד.'],
    [0.42, 'אפשר להריץ אותם אחד אחד, אבל אז חוזרים לתחילת הקלט אחרי כל ניסיון.'],
    [0.66, 'שלב 3: מצב התחלה חדש 0, עם ε לכל אוטומט.'],
    [0.82, 'עכשיו כל התבניות רצות במקביל, בקריאה אחת.'],
  ],
  [
    [0, 'Step 1: names + pure regular expressions R1…Rm'],
    [0.14, 'Step 2: an NFA Mi for each Ri'],
    [0.66, 'Step 3: combine all Mi into a single NFA with a new start state and ε-edges'],
  ],
  (ctx, t) => {
    const group = (id: string) => ('12'.includes(id) && id.length === 1 ? 0 : ['3', '4', '5', '6'].includes(id) ? 1 : ['7', '8'].includes(id) ? 2 : 3);
    const appear = (id: string) => (id === '0' ? span(t, 0.66, 0.72) : span(t, 0.14 + group(id) * 0.06, 0.2 + group(id) * 0.06));
    const trying = stepAt(t, 4, 0.42, 0.66);
    const inTry = trying >= 0 && t < 0.66;
    const eps = span(t, 0.7, 0.8);
    automaton(ctx, nfaNodes(), [...nfaEdges, ...epsEdges], {
      r: 19,
      nodeAlpha: appear,
      edgeK: (e) => (e.a === '0' ? eps : appear(e.a)),
      color: (id) => (inTry && id !== '0' && group(id) === trying ? C.amber : undefined),
    });
    ['a', 'abb', 'a*b+', 'abab'].forEach((r, i) => {
      box(ctx, 860, 70 + i * 52, `R${i + 1} = ${r}`, {w: 160, color: inTry && trying === i ? C.amber : C.violet});
    });
    if (inTry) {
      const u = ((t - 0.42) / 0.06) % 1;
      tape(ctx, 'abab', 780, 300, {color: (j) => (j <= u * 4 ? C.amber : undefined)});
      text(ctx, '⟲ rewind', 860, 350, {color: C.red, size: 18});
    }
    const p = span(t, 0.84, 0.94);
    if (p > 0 && p < 1) for (const b of ['1', '3', '7', '9']) pulse(ctx, [nfaPos['0']!, nfaPos[b]!], p, C.violet);
  },
  ask(
    'באוטומט המשולב, באיזו קבוצת מצבים נמצאים לפני שנקרא תו כלשהו?',
    ['{0}', '{0, 1, 3, 7, 9}', '{1, 2}', '{2, 6, 8, 13}'],
    1,
    'מצב 0 וכל מה שנגיש ממנו ב־ε: תחילת כל אחד מארבעת האוטומטים.',
  ),
);

const kwScene = scene(
  'Subset Construction צעד צעד',
  34,
  [
    [0, 'שני כללים: קודם המילה השמורה if, ואחריה מזהה.'],
    [0.1, 'ε-closure: כל מה שנגיש ממצב ההתחלה ב־ε בלבד. זה D0.'],
    [0.24, 'move על i: לאן מגיעים מכל מצבי D0? אל 2 וגם אל 5.'],
    [0.4, 'כל קבוצה חדשה היא מצב DFA חדש. על אות אחרת מקבלים {5}.'],
    [0.56, 'מ־{2,5} על f מגיעים ל־{3,5}: שני מצבים מקבלים יחד!'],
    [0.72, 'באותו אורך מנצח הכלל שמוגדר ראשון, ולכן המצב מסומן IF.'],
    [0.86, 'ממשיכים עד שאין קבוצות חדשות. ה־DFA מוכן.'],
  ],
  [
    [0.1, 'D0 = ε-closure(q0)'],
    [0.24, 'D’ = ε-closure( move(D, c) ) ; each distinct set is one DFA state'],
    [0.56, 'A DFA state accepts if it contains an accepting NFA state'],
    [0.72, 'Several accepting NFA states: the rule listed first wins'],
  ],
  (ctx, t) => {
    const nfa: Record<string, Node> = {
      '0': {p: [50, 190], label: '0'}, '1': {p: [140, 100], label: '1'}, '2': {p: [250, 100], label: '2'},
      '3': {p: [360, 100], label: '3', accept: true}, '4': {p: [140, 280], label: '4'}, '5': {p: [250, 280], label: '5', accept: true},
    };
    const step = t < 0.1 ? -1 : t < 0.24 ? 0 : t < 0.4 ? 1 : t < 0.56 ? 2 : t < 0.66 ? 3 : t < 0.86 ? 4 : 5;
    const lit = [['0', '1', '4'], ['2', '5'], ['5'], ['3', '5'], ['3', '5'], []][step] ?? [];
    automaton(ctx, nfa, [
      {a: '0', b: '1', label: 'ε'}, {a: '0', b: '4', label: 'ε'}, {a: '1', b: '2', label: 'i'}, {a: '2', b: '3', label: 'f'},
      {a: '4', b: '5', label: 'a-z'}, {a: '5', b: '5', label: 'a-z'},
    ], {r: 22, active: (id) => lit.includes(id)});
    text(ctx, 'NFA', 60, 40, {color: C.violet});
    text(ctx, 'IF', 360, 58, {color: C.green, size: 16});
    text(ctx, 'ID', 300, 280, {color: C.green, size: 16});
    const dfa: Record<string, Node> = {
      A: {p: [520, 190], label: '{0,1,4}', w: 100}, B: {p: [690, 100], label: '{2,5}', w: 90, accept: true},
      C: {p: [690, 290], label: '{5}', w: 90, accept: true}, D: {p: [880, 100], label: '{3,5}', w: 90, accept: true},
    };
    const born: Record<string, number> = {A: 0.14, B: 0.3, C: 0.44, D: 0.6};
    const show = (id: string) => span(t, born[id]!, born[id]! + 0.05);
    const edgeAt: Record<string, number> = {AB: 0.28, AC: 0.42, BD: 0.58, BC: 0.66, CC: 0.86, DC: 0.88};
    automaton(ctx, dfa, [
      {a: 'A', b: 'B', label: 'i'}, {a: 'A', b: 'C', label: 'not i'}, {a: 'B', b: 'D', label: 'f'},
      {a: 'B', b: 'C', label: 'not f'}, {a: 'C', b: 'C', label: 'a-z', loop: 'down'}, {a: 'D', b: 'C', label: 'a-z'},
    ], {nodeAlpha: show, edgeK: (e) => span(t, edgeAt[e.a + e.b]!, edgeAt[e.a + e.b]! + 0.05)});
    text(ctx, 'DFA', 920, 40, {color: C.green});
    const ops = ['ε-closure({0}) = {0,1,4}', 'move(D0, i) = {2,5}', 'move(D0, x) = {5}', 'move({2,5}, f) = {3,5}', 'IF > ID', ''];
    if (step >= 0) text(ctx, ops[step]!, 480, 368, {color: C.amber, size: 22});
    text(ctx, 'ID', 690, 58, {color: C.green, size: 16, alpha: show('B')});
    text(ctx, 'ID', 752, 290, {color: C.green, size: 16, alpha: show('C')});
    text(ctx, 'IF', 880, 58, {color: C.amber, size: 18, alpha: span(t, 0.72, 0.76)});
  },
  ask(
    'באותו DFA, אחרי קריאת  ix  באיזה מצב נמצאים ואיזה Token הוא מקבל?',
    ['{2,5} , ‏ID', '{5} , ‏ID', '{3,5} , ‏IF', 'נתקעים'],
    1,
    'i מוביל ל־{2,5}, ו־x (לא f) מוביל ל־{5}, מצב מקבל של ID.',
  ),
);

const dfaNodesSlide: Record<string, Node> = {
  A: {p: [480, 235], label: '01379', w: 80}, B: {p: [580, 345], label: '2 4 7 10', w: 108, accept: true},
  C: {p: [580, 105], label: '8', w: 70, accept: true}, D: {p: [690, 225], label: '7', w: 60},
  E: {p: [750, 345], label: '5 8 11', w: 96, accept: true}, F: {p: [750, 105], label: '6 8', w: 76, accept: true},
  G: {p: [850, 345], label: '12', w: 54}, H: {p: [926, 345], label: '13', w: 56, accept: true},
};
const dfaEdgesSlide: Edge[] = [
  {a: 'A', b: 'B', label: 'a'}, {a: 'A', b: 'C', label: 'b'}, {a: 'B', b: 'D', label: 'a'}, {a: 'B', b: 'E', label: 'b'},
  {a: 'C', b: 'C', label: 'b'}, {a: 'D', b: 'D', label: 'a', loop: 'down'}, {a: 'D', b: 'C', label: 'b'},
  {a: 'E', b: 'G', label: 'a'}, {a: 'E', b: 'F', label: 'b'}, {a: 'G', b: 'H', label: 'b'}, {a: 'F', b: 'C', label: 'b'},
];
const dfaNames: [string, string, number][] = [
  ['a*b+', 'C', -30], ['abb, a*b+', 'F', -32], ['a', 'B', 32], ['a*b+', 'E', 32], ['abab', 'H', 32],
];
const setOf: Record<string, string[]> = {
  A: ['0', '1', '3', '7', '9'], B: ['2', '4', '7', '10'], C: ['8'], D: ['7'], E: ['5', '8', '11'], F: ['6', '8'], G: ['12'], H: ['13'],
};

const slideDfaScene = scene(
  'ה־DFA של ארבעת הכללים',
  35,
  [
    [0, 'עכשיו אותה שיטה על האוטומט המשולב של a, abb, a*b+, abab.'],
    [0.1, 'לוקחים קבוצה מהתור, ומחשבים אותה על a ועל b.'],
    [0.3, 'קבוצה שעוד לא ראינו נכנסת לתור כמצב חדש.'],
    [0.55, 'קבוצה ריקה: אין קשת, והאוטומט נתקע שם.'],
    [0.72, 'בקבוצה 6 8 שתי תבניות מקבלות. לפי סדר הכללים, abb קודמת.'],
    [0.9, 'שמונה מצבים, והבנייה הסתיימה.'],
  ],
  [
    [0.1, 'For every DFA state and every letter: ε-closure(move(set, letter))'],
    [0.72, 'Label each accepting DFA state with its patterns; the first in the spec wins'],
  ],
  (ctx, t) => {
    // [from, letter, to]; '' marks the empty set
    const steps: [string, string, string][] = [
      ['A', 'a', 'B'], ['A', 'b', 'C'], ['B', 'a', 'D'], ['B', 'b', 'E'], ['C', 'a', ''], ['C', 'b', 'C'], ['D', 'a', 'D'],
      ['D', 'b', 'C'], ['E', 'a', 'G'], ['E', 'b', 'F'], ['G', 'a', ''], ['G', 'b', 'H'], ['F', 'a', ''], ['F', 'b', 'C'],
      ['H', 'a', ''], ['H', 'b', ''],
    ];
    const at = (i: number) => 0.1 + i * 0.05;
    const i = stepAt(t, steps.length, 0.1, 0.9);
    const cur = i >= 0 && t < 0.9 ? steps[i]! : undefined;
    const small = (p: Pt): Pt => [20 + p[0] * 0.52, p[1]];
    automaton(ctx, nfaNodes(small), [...nfaEdges, ...epsEdges], {
      r: 15,
      color: (id) => (cur && cur[2] && setOf[cur[2]]!.includes(id) ? C.amber : cur && setOf[cur[0]]!.includes(id) ? C.green : undefined),
    });
    const born = (n: string) => (n === 'A' ? 0.02 : at(steps.findIndex((s) => s[2] === n)));
    automaton(ctx, dfaNodesSlide, dfaEdgesSlide, {
      nodeAlpha: (id) => span(t, born(id), born(id) + 0.04),
      edgeK: (e) => {
        const j = steps.findIndex((s) => s[0] === e.a && s[2] === e.b);
        return span(t, at(j), at(j) + 0.04);
      },
      active: (id) => cur?.[2] === id,
      color: (id) => (cur?.[0] === id ? C.green : undefined),
    });
    dfaNames.forEach(([label, n, dy]) => {
      const p = dfaNodesSlide[n]!.p;
      const x = n === 'C' ? p[0] - 58 : n === 'F' ? p[0] + 80 : p[0];
      text(ctx, label, x, n === 'C' || n === 'F' ? p[1] : p[1] + dy, {color: C.green, size: 15, alpha: span(t, born(n), born(n) + 0.04)});
    });
    if (cur) {
      const set = (n: string) => (n ? `{${setOf[n]!.join(',')}}` : '∅');
      text(ctx, `move(${set(cur[0])}, ${cur[1]}) = ${set(cur[2])}`, 700, 30, {color: C.amber, size: 18});
    }
  },
  ask(
    'בבנייה הזאת, למה אין מצב DFA חדש עבור  move({8}, a) ?',
    ['כי 8 מקבל, וממצב מקבל אין ממשיכים', 'כי ממצב 8 אין קשת a, והתוצאה ריקה', 'כי התוצאה זהה ל־{7}', 'כי a כבר טופלה'],
    1,
    'ל־8 יש רק לולאת b. גם ממצבים מקבלים ממשיכים כשיש קשת (למשל 2 4 7 10).',
  ),
);

const minimizeScene = scene(
  'DFA מינימלי ומלא',
  28,
  [
    [0, 'ה־DFA שהתקבל יכול להכיל מצבים מיותרים. ניקח את (c|e)d*.'],
    [0.2, 'המצבים A ו־B: שניהם מקבלים, ושניהם על d נשארים מקבלים.'],
    [0.4, 'שום המשך קלט לא מבדיל ביניהם, ולכן ממזגים אותם.'],
    [0.62, 'ב־DFA מלא (total) לכל מצב יש קשת לכל אות.'],
    [0.74, 'כל מעבר חסר מופנה למצב בור, q_dead, שלא מקבל.'],
    [0.9, 'ממצב בור אין יציאה: לולאה על כל האותיות.'],
  ],
  [
    [0.4, 'Merge states that accept / reject exactly the same continuations'],
    [0.62, 'Total DFA: δ is defined for every (state, letter)'],
    [0.74, 'Missing transitions go to a non-accepting sink q_dead'],
  ],
  (ctx, t) => {
    const m = span(t, 0.4, 0.55);
    const merged = m > 0.98;
    const nodes: Record<string, Node> = {
      s: {p: [220, 190], label: 'S'}, A: {p: [500, mix(90, 190, m)], label: merged ? 'AB' : 'A', accept: true},
      B: {p: [500, mix(290, 190, m)], label: 'B', accept: true}, x: {p: [740, 330], label: 'q_dead'},
    };
    if (merged) delete nodes.B;
    const dead = span(t, 0.74, 0.86);
    const loop = span(t, 0.9, 0.93);
    const edges: Edge[] = merged
      ? [{a: 's', b: 'A', label: 'c, e'}, {a: 'A', b: 'A', label: 'd'}, {a: 's', b: 'x', label: 'd', bend: 60}, {a: 'A', b: 'x', label: 'c, e'}, {a: 'x', b: 'x', label: 'c, d, e'}]
      : [{a: 's', b: 'A', label: 'c'}, {a: 's', b: 'B', label: 'e'}, {a: 'A', b: 'A', label: 'd'}, {a: 'B', b: 'B', label: 'd', loop: 'down'}];
    automaton(ctx, nodes, edges, {
      r: 30,
      nodeAlpha: (id) => (id === 'x' ? dead : 1),
      edgeK: (e) => (e.a === 'x' ? loop : e.b === 'x' ? dead : 1),
      active: (id) => t > 0.2 && t < 0.4 && (id === 'A' || id === 'B'),
      color: (id) => (id === 'x' ? C.red : undefined),
    });
    line(ctx, [130, 190], [186, 190], {arrow: true, color: C.text});
    if (t > 0.2 && t < 0.4) {
      table(ctx, 620, 90, [['state', 'accept?', 'on d'], ['A', '✓', 'A'], ['B', '✓', 'B']], {colW: 96, rowH: 40, mark: (r) => (r > 0 ? C.amber : undefined)});
    }
  },
  ask(
    'שני מצבים: P מקבל, Q לא מקבל, ולשניהם אותם מעברים בדיוק. אפשר למזג אותם?',
    ['כן, כי המעברים זהים', 'לא: כבר המילה הריקה מבדילה ביניהם', 'כן, והתוצאה מקבלת', 'רק אם יש מצב בור'],
    1,
    'מ־P הקלט יכול להסתיים בקבלה ומ־Q לא. מצב מקבל ומצב לא מקבל לעולם לא ממוזגים.',
  ),
);

/* ═════════════ room 3: maximal munch and Flex ═════════════ */

const ambiguityScene = scene(
  'שתי תבניות, מחרוזת אחת',
  30,
  [
    [0, 'שני כללים: מילה שמורה if, ומזהה. לפי איזה מהם לחתוך?'],
    [0.14, 'הקלט if מתאים לשתי התבניות, באותו אורך בדיוק.'],
    [0.34, 'שובר השוויון: מנצח הכלל שמוגדר ראשון. כאן IF.'],
    [0.48, 'ומה עם iff2? התבנית if נעצרת אחרי שני תווים, ו־id ממשיכה.'],
    [0.64, 'ההתאמה הארוכה ביותר קודמת לסדר. התוצאה: ID אחד.'],
    [0.8, 'ואם נכתוב את id ראשון? אז if תמיד יפסיד בתיקו, ולעולם לא יוחזר.'],
    [0.92, 'לכן כותבים את המילים השמורות לפני כלל המזהים.'],
  ],
  [
    [0.14, 'if = if ;  id = letter_ (letter_ | digit)*'],
    [0.34, 'Tie (same length): the first definition wins'],
    [0.64, 'Always find the longest matching token (maximal munch)'],
    [0.92, 'Tip: list rules for keywords before identifiers'],
  ],
  (ctx, t) => {
    const second = t >= 0.48 && t < 0.8;
    const swapped = t >= 0.8;
    const s = second ? 'iff2' : 'if';
    const x0 = 480 - (s.length * 56) / 2;
    tape(ctx, s, x0, 50, {cw: 56});
    const s0 = second ? 0.5 : swapped ? 0.82 : 0.14;
    const ifLen = t < s0 ? 0 : Math.min(2, Math.floor(span(t, s0, s0 + 0.08) * 2.01));
    const idLen = t < s0 ? 0 : Math.min(s.length, Math.floor(span(t, s0, s0 + 0.12) * (s.length + 0.01)));
    const k = span(t, 0.8, 0.86);
    const rows: [string, number, number, string][] = [
      ['if', ifLen, mix(160, 260, k), 'IF'], ['id', idLen, mix(260, 160, k), 'ID'],
    ];
    const winner = second ? (t >= 0.64 ? 'ID' : '') : swapped ? (t >= 0.9 ? 'ID' : '') : t >= 0.34 ? 'IF' : '';
    rows.forEach(([name, n, y, kind]) => {
      const win = winner === kind;
      box(ctx, 150, y, `${kind}  =  ${name === 'if' ? 'if' : 'letter_(…)*'}`, {w: 240, h: 46, color: win ? C.green : C.violet, glow: win});
      for (let i = 0; i < n; i++) box(ctx, 330 + i * 46, y, s[i]!, {w: 40, h: 40, color: win ? C.green : C.amber, size: 20});
      text(ctx, `length ${n}`, 580, y, {color: win ? C.green : C.dim, size: 18, alpha: n > 0 ? 1 : 0});
    });
    text(ctx, 'סדר בקובץ', 150, 112, {color: C.dim, size: 15});
    if (winner) {
      const a = second ? 0.64 : swapped ? 0.9 : 0.34;
      const u = span(t, a, a + 0.07);
      const p = mixPt([580, winner === 'IF' ? mix(160, 260, k) : mix(260, 160, k)], [800, 210], u);
      box(ctx, p[0], p[1], winner === 'IF' ? '⟨IF⟩' : `⟨ID,"${s}"⟩`, {w: 180, h: 50, color: swapped ? C.red : C.green, glow: true});
    }
    text(ctx, 'IF לא יוחזר לעולם', 480, 345, {color: C.red, size: 22, alpha: span(t, 0.9, 0.94)});
  },
  ask(
    'הכללים לפי הסדר: WHILE = while , אחריו ID = [a-z]+ . מה נפלט עבור  whilex while ?',
    ['WHILE, ID("x"), WHILE', 'ID("whilex"), ID("while")', 'ID("whilex"), WHILE', 'WHILE, ID("x"), ID("while")'],
    2,
    'whilex: ID ארוך יותר (6 מול 5). while: תיקו באורך 5, והכלל הראשון WHILE מנצח.',
  ),
);

/* ── a maximal-munch scanner simulation shared by the next three scenes ── */

type Dfa = {start: string; edges: Edge[]; rule: Record<string, string>};
type Frame = {
  kind: 'start' | 'read' | 'stuck' | 'emit';
  state: string; pos: number; from: number; edge?: Edge;
  last?: {end: number; rule: string}; tokens: string[];
};

function simulate(dfa: Dfa, input: string): Frame[] {
  const frames: Frame[] = [];
  const tokens: string[] = [];
  let from = 0;
  while (from < input.length) {
    let state = dfa.start;
    let pos = from;
    let last: Frame['last'];
    frames.push({kind: 'start', state, pos, from, tokens: [...tokens]});
    for (;;) {
      const edge = dfa.edges.find((e) => e.a === state && e.label === input[pos]);
      if (!edge) break;
      state = edge.b;
      pos++;
      if (dfa.rule[state]) last = {end: pos, rule: dfa.rule[state]!};
      frames.push({kind: 'read', state, pos, from, edge, last, tokens: [...tokens]});
    }
    frames.push({kind: 'stuck', state, pos, from, last, tokens: [...tokens]});
    if (!last) break;
    tokens.push(`${input.slice(from, last.end)} : ${last.rule}`);
    frames.push({kind: 'emit', state, pos: last.end, from, last, tokens: [...tokens]});
    from = last.end;
  }
  return frames;
}

/** Left panel: input with read pointer, the remembered accept, and emitted tokens. */
function scanPanel(ctx: Ctx, t: number, input: string, frames: Frame[], a: number, b: number): Frame | undefined {
  const i = stepAt(t, frames.length, a, b);
  const f = i < 0 ? undefined : frames[i];
  const cw = 56;
  const x0 = 210 - (input.length * cw) / 2;
  tape(ctx, input, x0, 80, {cw, color: (j) => {
    if (!f) return undefined;
    if (j < f.from) return C.dim;
    if (f.last && j < f.last.end) return C.green;
    return j < f.pos ? C.amber : undefined;
  }});
  if (f) {
    const step = (b - a) / frames.length;
    const prev = frames[Math.max(0, i - 1)]!.pos;
    const pos = mix(prev, f.pos, span(t, a + i * step, a + i * step + step * 0.6));
    cursor(ctx, x0 + pos * cw, 56, f.kind === 'stuck' ? C.red : C.amber);
    text(ctx, 'קורא', x0 + pos * cw, 28, {color: C.amber, size: 15});
    if (f.last) {
      const ex = x0 + f.last.end * cw;
      line(ctx, [x0 + f.from * cw + 4, 110], [ex - 4, 110], {color: C.green, width: 5});
    }
    box(ctx, 210, 165, f.last ? `last accept: ${f.last.rule} @ ${f.last.end}` : 'last accept: —', {
      w: 320, h: 46, color: f.last ? C.green : '#334155', glow: f.kind === 'emit',
    });
    const status = {
      start: 'מתחילים טוקן חדש ממצב ההתחלה',
      read: 'עוד צעד באוטומט',
      stuck: 'נתקע: אין קשת להמשך',
      emit: 'חוזרים לקבלה האחרונה ופולטים',
    }[f.kind];
    text(ctx, status, 210, 225, {color: f.kind === 'stuck' ? C.red : f.kind === 'emit' ? C.green : C.dim, size: 18});
    f.tokens.forEach((tok, j) => box(ctx, 210, 275 + j * 40, tok, {w: 240, h: 34, color: C.green}));
  }
  return f;
}

const slideDfa: Dfa = {
  start: 'A',
  edges: dfaEdgesSlide,
  rule: {B: 'a', C: 'a*b+', E: 'a*b+', F: 'abb', H: 'abab'},
};

function drawSlideDfa(ctx: Ctx, f: Frame | undefined) {
  automaton(ctx, dfaNodesSlide, dfaEdgesSlide, {
    active: (id) => id === (f?.kind === 'emit' ? undefined : f?.state ?? 'A'),
    edgeColor: (e) => (f?.kind === 'read' && f.edge === e ? C.amber : undefined),
  });
  dfaNames.forEach(([label, n, dy]) => {
    const p = dfaNodesSlide[n]!.p;
    const x = n === 'C' ? p[0] - 58 : n === 'F' ? p[0] + 80 : p[0];
    text(ctx, label, x, n === 'C' || n === 'F' ? p[1] : p[1] + dy, {color: C.green, size: 15});
  });
}

const abbaFrames = simulate(slideDfa, 'abba');
const recipeScene = scene(
  'רצים עד שנתקעים, זוכרים קבלה',
  30,
  [
    [0, 'המתכון: הופכים את ה־NFA ל־DFA, ורצים עליו עד שנתקעים.'],
    [0.14, 'בכל פעם שעוברים במצב מקבל, זוכרים איפה היינו ואיזו תבנית.'],
    [0.4, 'ab כבר מתאים ל־a*b+, אבל לא עוצרים: אולי אפשר ארוך יותר.'],
    [0.62, 'אחרי abb המצב 6 8 מקבל שתי תבניות. abb מוגדרת קודם.'],
    [0.84, 'אין יותר קלט. מה שזכרנו אחרון הוא הטוקן.'],
  ],
  [
    [0, 'Recipe: NFA → DFA ; run until stuck, remember the last accepting state'],
    [0.62, 'Spec order: a, abb, a*b+, abab. In state 6 8 the pattern is abb'],
  ],
  (ctx, t) => {
    const f = scanPanel(ctx, t, 'abba', abbaFrames, 0.12, 0.92);
    drawSlideDfa(ctx, f);
  },
  ask(
    'באותו DFA (כללים a, abb, a*b+, abab), מה הטוקן הראשון בקלט  abbbb ?',
    ['abbbb : a*b+', 'abb : abb', 'a : a', 'ab : a*b+'],
    0,
    'אחרי abb (מצב 6 8) יש עוד קשתות b אל מצב 8, שמקבל a*b+. אורך 5 מנצח את abb באורך 3, למרות ש־abb מוגדרת קודם.',
  ),
);

const aaaFrames = simulate(slideDfa, 'aaa');
const backtrackScene = scene(
  'Backtracking: חוזרים אחורה בקלט',
  34,
  [
    [0, 'עכשיו הקלט aaa. התו הראשון כבר מתאים לתבנית a.'],
    [0.14, 'ממשיכים, בתקווה ל־a*b+. מצב 7 אינו מקבל, ולכן הזיכרון לא משתנה.'],
    [0.3, 'הקלט נגמר ולא הגיע b. קראנו שלושה תווים, אבל רק הראשון התקבל.'],
    [0.42, 'פולטים a, ומחזירים את מצביע הקריאה אל מיד אחריו.'],
    [0.55, 'התווים שנקראו מעבר לקבלה לא אבדו: סורקים אותם שוב.'],
    [0.86, 'ואם נתקעים בלי שום קבלה בדרך? זו שגיאה מילולית.'],
  ],
  [
    [0.3, 'When stuck: back up to the last accepting state and emit its token'],
    [0.55, 'Scanning restarts from the start state, right after the emitted lexeme'],
    [0.86, 'No accepting state on the way = lexical error'],
  ],
  (ctx, t) => {
    const f = scanPanel(ctx, t, 'aaa', aaaFrames, 0.05, 0.93);
    drawSlideDfa(ctx, f);
  },
  ask(
    'כללים:  A = x ,  B = xxxy . מה יקרה על הקלט  xxx ?',
    ['שגיאה מילולית, כי xxxy לא הושלם', 'טוקן B אחד', 'טוקן A אחד, ושאר הקלט נזרק', 'שלושה טוקנים מסוג A, אחרי חזרה אחורה'],
    3,
    'הסורק ממשיך בתקווה ל־xxxy, נתקע בסוף הקלט, חוזר לקבלה האחרונה (x) ופולט A. כך גם בשני התווים הנותרים.',
  ),
);

const opDfa: Dfa = {
  start: 'S',
  edges: [
    {a: 'S', b: 'L', label: '<'}, {a: 'L', b: 'LL', label: '<'}, {a: 'L', b: 'LE', label: '='}, {a: 'LL', b: 'LLE', label: '='},
  ],
  rule: {L: 'LT', LL: 'SHL', LE: 'LE', LLE: 'SHL_EQ'},
};
const opNodes: Record<string, Node> = {
  S: {p: [490, 210], label: 'S'}, L: {p: [620, 210], label: '1', accept: true}, LL: {p: [750, 120], label: '2', accept: true},
  LE: {p: [750, 310], label: '3', accept: true}, LLE: {p: [890, 120], label: '4', accept: true},
};
const opFrames = simulate(opDfa, '<<<=');
const operatorScene = scene(
  'DFA לאופרטורים עם תחילית משותפת',
  34,
  [
    [0, 'שאלת מבחן טיפוסית: כמה אופרטורים שמתחילים באותו אופן. כאן ארבעה.'],
    [0.1, 'מצב התחלה אחד, ומסלול משותף לכל תחילית משותפת.'],
    [0.22, 'כל אופרטור מסתיים במצב מקבל משלו, גם אם אפשר להמשיך ממנו.'],
    [0.36, 'לא ממזגים את 3 ו־4: אמנם אין מהם יציאה, אבל הם מחזירים טוקן שונה.'],
    [0.46, 'נסרוק <<<= . אחרי << אין קשת על <, ולכן פולטים SHL.'],
    [0.75, 'ממשיכים מההתחלה, ומקבלים LE. לא LT ואחריו עוד משהו.'],
  ],
  [
    [0.1, 'Operators: <   <=   <<   <<=   ; longest match'],
    [0.22, '1 start state + 4 accepting states; 1 and 2 are also intermediate'],
    [0.36, 'Accepting states of different tokens are never merged in a lexer DFA'],
  ],
  (ctx, t) => {
    const f = scanPanel(ctx, t, '<<<=', opFrames, 0.46, 0.96);
    const born: Record<string, number> = {S: 0, L: 0.1, LL: 0.16, LE: 0.22, LLE: 0.28};
    automaton(ctx, opNodes, opDfa.edges, {
      r: 27,
      nodeAlpha: (id) => span(t, born[id]!, born[id]! + 0.05),
      edgeK: (e) => span(t, born[e.b]!, born[e.b]! + 0.05),
      active: (id) => (t > 0.36 && t < 0.46 ? id === 'LE' || id === 'LLE' : f !== undefined && f.kind !== 'emit' && f.state === id),
      edgeColor: (e) => (f?.kind === 'read' && f.edge === e ? C.amber : undefined),
    });
    ([['L', 'LT', 45], ['LL', 'SHL', -45], ['LE', 'LE', 45], ['LLE', 'SHL_EQ', -45]] as const).forEach(([n, name, dy]) => {
      const p = opNodes[n]!.p;
      text(ctx, name, p[0], p[1] + dy, {color: C.green, size: 16, alpha: span(t, born[n]!, born[n]! + 0.05)});
    });
  },
  ask(
    'באותו אוטומט, איך ייחתך הקלט  <<=<  ?',
    ['<< , =<', '<<= , <', '< , <= , <', '<< , = , <'],
    1,
    'ההתאמה הארוכה ביותר מהתחלה היא <<= (מצב 4). ממשיכים ממצב ההתחלה ומקבלים <.',
  ),
);

const flexScene = scene(
  'Flex: מקובץ הגדרות ל־Lexer',
  24,
  [
    [0, 'את כל הבנייה הזאת לא עושים ביד. כלים מוכנים עושים אותה.'],
    [0.14, 'כותבים קובץ הגדרות קצר ונותנים אותו ל־Flex.'],
    [0.36, 'Flex בונה טבלת DFA ומייצר מנתח מילולי.'],
    [0.56, 'בזמן ריצה המנתח מדמה את ה־DFA על התווים ופולט טוקנים.'],
    [0.82, 'היתרון: קובץ קצר, שקל לבדוק, לשנות ולתחזק.'],
  ],
  [
    [0.36, 'Flex: declaration file → lexical analyzer (builds the DFA table)'],
    [0.56, 'The analyzer simulates the DFA on the input: characters → tokens'],
    [0.82, 'Advantages: short file, easily checked, modified and maintained'],
  ],
  (ctx, t) => {
    const u = span(t, 0.16, 0.34);
    const v = span(t, 0.38, 0.54);
    box(ctx, 120, 90, 'Declaration file', {w: 190, h: 56, color: C.violet});
    box(ctx, 420, 90, 'Flex', {w: 130, h: 70, color: C.amber, size: 24, glow: t > 0.3 && t < 0.56});
    line(ctx, [218, 90], [352, 90], {arrow: true});
    if (u > 0 && u < 1) pulse(ctx, [[215, 90], [355, 90]], u, C.violet);
    const p = mixPt([420, 90], [420, 260], v);
    line(ctx, [420, 128], [420, 222], {arrow: true, k: v});
    box(ctx, p[0], p[1], 'Lexical analyzer', {w: 200, h: 66, color: C.green, alpha: v, glow: t > 0.56});
    table(ctx, 690, 40, [['state', 'letter', 'digit'], ['0', '1', '2'], ['1', '1', '1'], ['2', '-', '2']], {
      colW: 74, rowH: 32, alpha: span(t, 0.4, 0.46), show: (r) => t > 0.4 + r * 0.03,
    });
    text(ctx, 'DFA table', 800, 190, {color: C.dim, size: 15, alpha: span(t, 0.46, 0.52)});
    const chars = ['n', '=', '4', '2'];
    chars.forEach((c, i) => {
      const k = span(t, 0.56 + i * 0.04, 0.64 + i * 0.04);
      if (t >= 0.56 && k < 1) box(ctx, mix(60 + i * 50, 320, k), 260, c, {w: 42, h: 42});
    });
    ['⟨ID,"n"⟩', '⟨EQ⟩', '⟨NUM,42⟩'].forEach((s, i) => {
      const a = 0.66 + i * 0.05;
      const k = span(t, a, a + 0.07);
      if (k > 0) box(ctx, mix(520, 650 + i * 105, k), 330, s, {w: 98, h: 38, color: C.green, alpha: k, size: 14});
    });
    ['קצר', 'קל לבדיקה', 'קל לשינוי ולתחזוקה'].forEach((s, i) => {
      box(ctx, 110 + i * 190, 360, s, {w: 175, h: 36, color: C.blue, alpha: span(t, 0.82 + i * 0.04, 0.86 + i * 0.04)});
    });
  },
  ask(
    'מה Flex מקבל ומה הוא מייצר?',
    ['מקבל קובץ הגדרות ומייצר מנתח מילולי', 'מקבל זרם טוקנים ומייצר עץ תחביר', 'מקבל DFA ומייצר ביטויים רגולריים', 'מקבל תוכנית ומייצר ישירות קוד מכונה'],
    0,
    'Flex הוא מחולל: מתיאור התבניות והפעולות הוא בונה טבלת DFA ואת הקוד שמריץ אותה.',
  ),
);

const flexSrc = [
  '%{', '#include <math.h>', 'int line_number = 1;', '%}', 'WS      [ \\t]', 'LETTER  [a-zA-Z]', 'DIGIT   [0-9]',
  'ID      {LETTER}({LETTER}|{DIGIT})*', '%%', '{DIGIT}+  { printf("number: %d\\n", atoi(yytext)); return 1; }',
  '{ID}      { return 2; }', '{WS}      { /* ignore */ }', '\\n        { line_number++; /* and ignore */ }',
  '.         { return -1; /* ERROR */ }', '%%', 'int main() { return yylex(); }',
];

const structureScene = scene(
  'מבנה קובץ Flex',
  34,
  [
    [0, 'הקובץ מחולק לשלושה חלקים, ומה שמפריד ביניהם הוא %%.'],
    [0.12, 'בחלק הראשון, בין %{ ל־%}, קוד C שמועתק כמו שהוא.'],
    [0.28, 'אחריו הגדרות: שם לביטוי רגולרי, לשימוש חוזר.'],
    [0.44, 'משתמשים בשם בתוך סוגריים מסולסלים, כמו {DIGIT}.'],
    [0.58, 'בחלק השני הכללים: תבנית, ולידה פעולה בקוד C.'],
    [0.76, 'yytext הוא ה־Lexeme שהותאם כרגע.'],
    [0.86, 'בחלק השלישי קוד המשתמש. yylex היא פונקציית הסורק.'],
  ],
  [
    [0, 'definitions  %%  rules  %%  user code'],
    [0.28, 'NAME  regex   defines a macro, used as {NAME}'],
    [0.58, 'Rule:  pattern  { C action } ;  yytext = the matched lexeme'],
  ],
  (ctx, t) => {
    const active = t < 0.12 ? -1 : t < 0.28 ? 1 + Math.floor(span(t, 0.14, 0.27) * 1.9) : t < 0.44 ? 4 + stepAt(t, 4, 0.28, 0.44)
      : t < 0.58 ? 7 : t < 0.76 ? 9 + stepAt(t, 5, 0.58, 0.76) : t < 0.86 ? 9 : 15;
    code(ctx, 20, 6, flexSrc, {w: 610, lineH: 23, size: 14, active});
    const parts: [string, number, number, string, number][] = [
      ['definitions', 0, 8, C.blue, 0.02], ['rules', 9, 14, C.amber, 0.05], ['user code', 15, 16, C.green, 0.08],
    ];
    parts.forEach(([name, a, b, color, at]) => {
      const y1 = 13 + a * 23 + 3;
      const y2 = 13 + b * 23 - 3;
      const k = span(t, at, at + 0.05);
      line(ctx, [645, y1], [645, y2], {color, width: 5, k});
      text(ctx, name, 665, (y1 + y2) / 2, {color, size: 18, align: 'left', alpha: k});
    });
    if (t > 0.44 && t < 0.58) {
      const k = span(t, 0.46, 0.55);
      box(ctx, 870, mix(50, 90, k), '{DIGIT}+', {w: 130, color: C.violet});
      box(ctx, 870, 150, '[0-9]+', {w: 130, color: C.green, alpha: k});
      line(ctx, [870, 112], [870, 128], {arrow: true, color: C.green, k});
    }
    if (t > 0.76 && t < 0.86) {
      box(ctx, 870, 90, 'input: 305', {w: 140});
      box(ctx, 870, mix(90, 180, span(t, 0.77, 0.83)), 'yytext="305"', {w: 160, color: C.amber, glow: true});
      box(ctx, 870, 240, '305', {w: 90, color: C.green, alpha: span(t, 0.83, 0.85)});
      text(ctx, 'atoi', 870, 212, {color: C.dim, size: 15, alpha: span(t, 0.83, 0.85)});
    }
  },
  ask(
    'כתבתם פונקציית C משלכם שמדפיסה סיכום, ו־main שקוראת לה. איפה בקובץ Flex מקומה הטבעי?',
    ['בשורת הגדרה כמו DIGIT', 'בעמודת התבניות של הכללים', 'בחלק השלישי, אחרי ה־%% השני', 'בתוך הסוגריים המסולסלים של תבנית'],
    2,
    'החלק השלישי הוא user code. ההגדרות הן שמות לביטויים, והכללים הם זוגות של תבנית ופעולה.',
  ),
);

const flexRunScene = scene(
  'הסורק של Flex בפעולה',
  36,
  [
    [0, 'נריץ את כללי המצגת על קלט, תו אחר תו. כל קריאה ל־yylex ממשיכה מהמקום שבו עצרה.'],
    [0.1, 'r2 מתאים ל־ID. גם הנקודה מתאימה ל־r, אבל ID ארוך יותר. מוחזר 2.'],
    [0.26, 'רווח: כלל WS. אין return, ולכן הסורק פשוט ממשיך.'],
    [0.4, 'התו = לא מתאים לשום כלל, חוץ מהנקודה. מוחזר -1.'],
    [0.56, '40 מתאים ל־{DIGIT}+ . הפעולה מדפיסה ומחזירה 1.'],
    [0.72, 'ירידת שורה: הנקודה לא מתאימה לה. הכלל המיוחד מקדם את line_number.'],
    [0.86, 'הנקודה כתובה אחרונה, כדי שבתיקו באורך 1 כל כלל אחר ינצח אותה.'],
  ],
  [
    [0.26, 'An action without return: the text is consumed and scanning continues'],
    [0.4, '.  = any character except new-line: the catch-all error rule'],
    [0.86, 'Longest match first; on equal length the earlier rule wins, so . goes last'],
  ],
  (ctx, t) => {
    const rules = ['{DIGIT}+  { return 1; }', '{ID}      { return 2; }', '{WS}      { }', '\\n        { line_number++; }', '.         { return -1; }'];
    const toks: [number, number, number, string, number][] = [
      // from, to, rule, result, start time
      [0, 2, 1, 'return 2', 0.1], [2, 3, 2, '', 0.26], [3, 4, 4, 'return -1', 0.4], [4, 5, 2, '', 0.52],
      [5, 7, 0, 'return 1', 0.58], [7, 8, 3, '', 0.72],
    ];
    const chars = ['r', '2', '␣', '=', '␣', '4', '0', '\\n'];
    let cur = -1;
    toks.forEach((k, i) => { if (t >= k[4]) cur = i; });
    const tk = cur >= 0 && t < 0.86 ? toks[cur] : undefined;
    chars.forEach((c, i) => {
      const inTok = tk && i >= tk[0] && i < tk[1];
      const done = cur >= 0 && i < toks[cur]![0];
      box(ctx, 260 + i * 62, 50, c, {w: 56, h: 44, color: inTok ? C.amber : done || t >= 0.86 ? C.dim : '#334155', glow: inTok, size: 20});
    });
    code(ctx, 40, 140, rules, {w: 360, lineH: 36, size: 16, active: t >= 0.86 ? 4 : tk?.[2]});
    if (tk) {
      const [a, b, r, res, at] = tk;
      const u = span(t, at, at + 0.06);
      const from: Pt = [260 + ((a + b - 1) / 2) * 62, 50];
      const p = mixPt(from, [480, 165 + r * 36], u);
      box(ctx, p[0], p[1], chars.slice(a, b).join(''), {w: 90, h: 32, color: C.amber});
      const k = span(t, at + 0.06, at + 0.1);
      text(ctx, res || 'ממשיכים', 620, 165 + r * 36, {color: res === 'return -1' ? C.red : res ? C.green : C.dim, size: 18, alpha: k});
    }
    box(ctx, 830, 150, `line_number = ${t >= 0.77 ? 2 : 1}`, {w: 210, h: 50, color: t >= 0.77 && t < 0.86 ? C.amber : C.blue, glow: t >= 0.77 && t < 0.86});
    text(ctx, 'הוחזרו', 830, 210, {color: C.dim, size: 15});
    ([['2  (r2)', 0.18, C.green], ['-1  (=)', 0.48, C.red], ['1  (40)', 0.66, C.green]] as const).forEach(([s, a, col], i) => {
      box(ctx, 830, 245 + i * 44, s, {w: 150, h: 36, color: col, alpha: span(t, a, a + 0.04)});
    });
  },
  ask(
    'באותו קובץ (LETTER = [a-zA-Z]), מה תחזיר הקריאה הראשונה ל־yylex על הקלט  _k ?',
    ['2, כי _k הוא מזהה', '1', 'כלום: התו _ מדולג בשקט', '-1, כי רק הנקודה מתאימה ל־_'],
    3,
    'LETTER בקובץ הזה אינו כולל קו תחתון, ו־{WS} הוא רק רווח ו־tab. התו _ נתפס בכלל הנקודה.',
  ),
);

const illegalScene = scene(
  'להפוך קלט חשוד לשגיאה',
  30,
  [
    [0, 'pi = 3.141.562 נראה לנו שגוי. ומה ה־Lexer חושב?'],
    [0.14, 'בלי כלל מיוחד הוא חותך בשקט: מספר, ואז התווים שנשארו.'],
    [0.36, 'אותו דבר עם 3oranges: מספר ואחריו מזהה. אין כאן שגיאה מילולית.'],
    [0.56, 'הפתרון: כלל שמתאר בדיוק את הצורה האסורה, עם פעולת שגיאה.'],
    [0.74, 'הוא ארוך יותר מההתאמה של המספר, ולכן maximal munch בוחר בו.'],
    [0.9, 'כך כל המחרוזת נדחית כ־Token אחד לא חוקי.'],
  ],
  [
    [0.14, 'Illegal tokens: 3.141.562 , 3oranges'],
    [0.56, 'Add an error rule:  [0-9]+{ID}  { error }'],
    [0.74, 'and:  [0-9]+(\\.[0-9]+)(\\.[0-9]+)+  { error }'],
  ],
  (ctx, t) => {
    const fixed = t >= 0.56;
    const rows: [string, string[], string, number, number][] = [
      ['3.141.562', ['3.141', '.', '562'], '[0-9]+(\\.[0-9]+)(\\.[0-9]+)+', 0.16, 90],
      ['3oranges', ['3', 'oranges'], '[0-9]+{ID}', 0.38, 250],
    ];
    rows.forEach(([src, parts, rule, at, y], r) => {
      const fix = 0.72 + r * 0.1;
      const merged = span(t, fix, fix + 0.08);
      const split = span(t, at, at + 0.14) * (1 - merged);
      text(ctx, src, 120, y - 50, {size: 20, color: C.dim});
      let x = 80;
      parts.forEach((p, i) => {
        const w = p.length * 24 + 16;
        box(ctx, x + w / 2 + i * split * 40, y, p, {w, h: 46, size: 22, color: merged > 0.9 ? C.red : split > 0.9 ? C.green : C.blue});
        x += w;
      });
      if (split > 0.9 && !fixed) text(ctx, '✓ ?', 520, y, {color: C.amber, size: 26});
      box(ctx, 740, y, rule, {w: 380, h: 48, color: C.violet, alpha: span(t, 0.58 + r * 0.04, 0.63 + r * 0.04), glow: t >= fix && t < fix + 0.1});
      text(ctx, 'error: illegal token', 740, y + 50, {color: C.red, size: 18, alpha: merged});
    });
  },
  ask(
    'בקובץ יש {DIGIT}+ ו־{ID}. איזה כלל נוסף יגרום ל־  12abc  להיות שגיאה אחת?',
    ['[0-9]  { error }', '{DIGIT}+{ID}  { error }', '{ID}{DIGIT}+  { error }', 'אין צורך, כבר היום זו שגיאה'],
    1,
    'הכלל החדש מתאים ל־5 תווים, יותר מ־{DIGIT}+ (שניים), ולכן הוא נבחר. בלעדיו מתקבלים מספר ומזהה.',
  ),
);

const recoveryScene = scene(
  'Error Handling: להתאושש ולהמשיך',
  34,
  [
    [0, 'לפעמים שום תבנית לא מתאימה. במקום להפסיק, מנסים להתאושש.'],
    [0.14, 'הדרך הקלה: מדלגים על תווים עד שמתחיל Lexeme לגיטימי.'],
    [0.42, 'חלופה: תיקון של אות אחת. כאן המנתח מכיר רק את המילה then.'],
    [0.54, 'מחיקת אות, או הוספת אות.'],
    [0.66, 'החלפת אות, או היפוך סדר של שתי אותיות שכנות.'],
    [0.84, 'הרווח: הקומפילציה ממשיכה. המחיר: ניחוש שגוי מוליד שגיאות בהמשך.'],
  ],
  [
    [0.14, 'Skip characters until the beginning of a legitimate lexeme'],
    [0.54, 'Alternatives: eliminate / add / replace one letter, swap two adjacent'],
    [0.84, 'Pro: compilation continues. Con: errors that spread all over'],
  ],
  (ctx, t) => {
    if (t < 0.42) {
      const s = 'n=#@!&7';
      const i = stepAt(t, 4, 0.16, 0.34);
      tape(ctx, s, 200, 100, {cw: 80, color: (j) => (j >= 2 && j < 6 && j - 2 <= i ? C.red : t > 0.34 && j === 6 ? C.green : undefined),
        dy: (j) => (j >= 2 && j < 6 && j - 2 <= i ? 180 * span(t, 0.16 + (j - 2) * 0.045, 0.22 + (j - 2) * 0.045) : 0)});
      if (i >= 0) cursor(ctx, 240 + Math.min(6, i + 2 + (t > 0.34 ? 1 : 0)) * 80, 74);
      text(ctx, 'נזרקו', 480, 330, {color: C.red, size: 18, alpha: span(t, 0.22, 0.28)});
      return;
    }
    const fixes: [string, string, number][] = [['thenn', 'delete', 0.54], ['thn', 'add', 0.6], ['thzn', 'replace', 0.66], ['tehn', 'swap', 0.74]];
    fixes.forEach(([bad, op, at], r) => {
      const y = 50 + r * 75;
      const k = span(t, at, at + 0.06);
      const show = span(t, 0.43 + r * 0.02, 0.47 + r * 0.02);
      text(ctx, op, 140, y, {color: C.violet, size: 20, alpha: show});
      box(ctx, 300, y, bad, {w: 130, color: C.red, alpha: show, size: 22});
      line(ctx, [375, y], [505, y], {arrow: true, k, color: C.amber});
      if (k > 0) box(ctx, mix(300, 590, k), y, 'then', {w: 130, color: C.green, alpha: k, size: 22});
    });
    box(ctx, 815, 130, 'compile ✓', {w: 170, color: C.green, alpha: span(t, 0.84, 0.88)});
    box(ctx, 815, 230, 'wrong guess → ✗✗✗', {w: 220, color: C.red, alpha: span(t, 0.9, 0.94)});
  },
  ask(
    'המנתח מכיר מזהים, מספרים ורווחים, ומתאושש בדילוג. מה ייפלט עבור  7 $$ k ?',
    ['רק NUM, והקומפילציה נעצרת', 'ID("$$") בין המספר למזהה', 'NUM, שגיאה על $$, ואז ID', 'שום דבר, כל השורה נזרקת'],
    2,
    'מדלגים על התווים שאינם פותחים Lexeme חוקי, מדווחים, וממשיכים לסרוק מ־k.',
  ),
);

export const LESSONS: RoomLessons = {
  '01-lexical.tokens-and-regex': [
    streamScene, kindScene, discardScene, termsScene, basicScene, opsScene, examplesScene, escapeScene, greedyScene, limitScene,
  ],
  '01-lexical.regex-to-nfa-dfa': [
    pipelineScene, dfaScene, nfaScene, basicNfaScene, concatScene, unionScene, starScene, combineScene, kwScene,
    slideDfaScene, minimizeScene,
  ],
  '01-lexical.maximal-munch-flex': [
    ambiguityScene, recipeScene, backtrackScene, operatorScene, flexScene, structureScene, flexRunScene, illegalScene,
    recoveryScene,
  ],
};
