import {C, box, clamp, code, line, mix, mixPt, pulse, shake, span, stepAt, table, text} from '../kit';
import type {Ctx, MotionScene, Pt, RoomLessons} from '../kit';

/** Box that travels from a to b as k goes 0..1. */
function fly(ctx: Ctx, a: Pt, b: Pt, k: number, label: string, o: Parameters<typeof box>[4] = {}) {
  if (k <= 0) return;
  const [x, y] = mixPt(a, b, k);
  box(ctx, x, y, label, o);
}

/** Token chip: class on top, lexeme below. */
function token(ctx: Ctx, x: number, y: number, cls: string, lex: string, color: string, alpha = 1) {
  if (alpha <= 0.01) return;
  box(ctx, x, y, '', {w: 74, h: 52, color, alpha});
  text(ctx, cls, x, y - 11, {size: 15, color, alpha});
  text(ctx, lex, x, y + 12, {size: 17, alpha});
}

/** Characters on a fixed pitch so a cursor can point at each one exactly. */
function chars(ctx: Ctx, s: string, x: number, y: number, pitch: number, size: number, color: (i: number) => string) {
  [...s].forEach((ch, i) => text(ctx, ch, x + i * pitch, y, {size, color: color(i)}));
}

/* ---------- the running example of the journey ---------- */
const LEAF_X = [300, 374, 448, 522, 596, 670, 744, 818, 892];
const LEAVES = ['k', '*', 'k', '-', '8', '*', 'm', '*', 'n'];

/** Concrete syntax tree nodes in bottom-up (reduction) order. */
const CST: {label: string; p: Pt; kids: (number | string)[]; rule: number}[] = [
  {label: 'F', p: [300, 302], kids: ['L0'], rule: 6},
  {label: 'T', p: [300, 248], kids: [0], rule: 5},
  {label: 'F', p: [448, 302], kids: ['L2'], rule: 6},
  {label: 'T', p: [374, 194], kids: [1, 'L1', 2], rule: 3},
  {label: 'E', p: [374, 122], kids: [3], rule: 2},
  {label: 'F', p: [596, 302], kids: ['L4'], rule: 7},
  {label: 'T', p: [596, 248], kids: [5], rule: 5},
  {label: 'F', p: [744, 302], kids: ['L6'], rule: 6},
  {label: 'T', p: [670, 194], kids: [6, 'L5', 7], rule: 3},
  {label: 'F', p: [892, 302], kids: ['L8'], rule: 6},
  {label: 'T', p: [782, 134], kids: [8, 'L7', 9], rule: 3},
  {label: 'E', p: [560, 44], kids: [4, 'L3', 10], rule: 1},
];
const GRAMMAR = ['E → E + T', 'E → E - T', 'E → T', 'T → T * F', 'T → T / F', 'T → F', 'F → ID', 'F → INT'];
const kidPos = (k: number | string): Pt => (typeof k === 'string' ? [LEAF_X[+k.slice(1)]!, 370] : CST[k]!.p);

/** AST of k*k - 8*m*n */
const AST: {label: string; p: Pt; up?: number}[] = [
  {label: 'MINUS', p: [560, 56]}, // 0
  {label: 'MULT', p: [390, 146], up: 0}, // 1
  {label: 'VAR k', p: [320, 240], up: 1}, // 2
  {label: 'VAR k', p: [465, 240], up: 1}, // 3
  {label: 'MULT', p: [730, 146], up: 0}, // 4
  {label: 'MULT', p: [660, 240], up: 4}, // 5
  {label: 'VAR n', p: [840, 240], up: 4}, // 6
  {label: 'CONST 8', p: [590, 340], up: 5}, // 7
  {label: 'VAR m', p: [750, 340], up: 5}, // 8
];

function astTree(ctx: Ctx, o: {dx?: number; sx?: number; active?: number[]; alpha?: number; size?: number} = {}) {
  const {dx = 0, sx = 1, active = [], alpha = 1} = o;
  const at = (p: Pt): Pt => [dx + p[0] * sx, p[1]];
  AST.forEach((n) => n.up !== undefined && line(ctx, at(AST[n.up]!.p), at(n.p)));
  AST.forEach((n, i) => {
    const on = active.includes(i);
    const [x, y] = at(n.p);
    box(ctx, x, y, n.label, {w: 90 * Math.max(sx, 0.75), h: 32, color: on ? C.amber : C.blue, glow: on, alpha, size: o.size ?? 16});
  });
}

/* ---------- the detailed anatomy ---------- */
const PHASES: {a: string; b: string; p: Pt; front: boolean}[] = [
  {a: 'Process', b: 'text input', p: [150, 70], front: true},
  {a: 'Lexical', b: 'Analysis', p: [370, 70], front: true},
  {a: 'Syntax', b: 'Analysis', p: [590, 70], front: true},
  {a: 'Semantic', b: 'Analysis', p: [810, 70], front: true},
  {a: 'IR', b: 'generation', p: [810, 200], front: false},
  {a: 'IR', b: 'optimization', p: [590, 200], front: false},
  {a: 'Code', b: 'generation', p: [370, 200], front: false},
  {a: 'Target code', b: 'optimization', p: [150, 200], front: false},
  {a: 'Machine code', b: 'generation', p: [370, 330], front: false},
  {a: 'Write', b: 'executable', p: [590, 330], front: false},
];
const FLOW = ['characters', 'tokens', 'AST', 'Annotated AST', 'IR', 'IR', 'Symbolic Instr.', 'SI', 'MI'];

function anatomy(ctx: Ctx, active: number[], shown: number) {
  for (let i = 0; i < PHASES.length - 1; i++) {
    const a = PHASES[i]!.p;
    const b = PHASES[i + 1]!.p;
    line(ctx, a, b, {arrow: false});
    if (i < shown) {
      const [x, y] = mixPt(a, b, 0.5);
      const vertical = a[0] === b[0];
      const diag = !vertical && a[1] !== b[1];
      text(ctx, FLOW[i]!, x + (vertical ? -75 : diag ? 70 : 0), vertical || diag ? y : y - 44, {size: 14, color: C.amber});
    }
  }
  PHASES.forEach((ph, i) => {
    const on = active.includes(i);
    const color = on ? C.amber : ph.front ? C.blue : C.pink;
    box(ctx, ph.p[0], ph.p[1], '', {w: 136, h: 58, color, glow: on, fill: on ? '#3b2a06' : C.panel});
    text(ctx, ph.a, ph.p[0], ph.p[1] - 11, {size: 16});
    text(ctx, ph.b, ph.p[0], ph.p[1] + 12, {size: 15});
  });
}

const pipeline: MotionScene[] = [
  {
    titleHe: 'המפה: שלושה חלקים, חמש תחנות',
    durationSec: 24,
    captions: [
      {at: 0, he: 'מהדר מקבל Source text ומוציא Executable code, ובאמצע יש שלושה חלקים.'},
      {at: 0.22, he: 'ה־Frontend מנתח (analysis), ה־Backend מרכיב (synthesis), ובאמצע Semantic Representation.'},
      {at: 0.45, he: 'כשמגדילים את התמונה רואים תחנות: Lexical, Syntax, Semantic, IR ו־Code Generation.'},
      {at: 0.64, he: 'עקבו אחרי החבילה: בכל תחנה היא יוצאת בצורה אחרת, מובנית יותר.'},
    ],
    rules: [
      {at: 0.2, he: 'Frontend = analysis (תלוי בשפת המקור). Backend = synthesis (תלוי בשפת היעד).'},
      {at: 0.5, he: 'Front End: Lexical, Syntax, Semantic. Back End: מ־IR generation והלאה.'},
      {at: 0.75, he: 'characters → tokens → AST → Annotated AST → IR → target code'},
    ],
    checkpoint: {
      questionHe: 'תחנה קיבלה AST והוציאה Annotated AST. איזו תחנה זו?',
      options: ['Lexical Analysis', 'Syntax Analysis', 'Semantic Analysis', 'Code Generation'],
      correct: 2,
      explainHe: 'ה־AST כבר בנוי (כלומר אחרי Syntax), והוספת טיפוסים ומיקומים לעץ היא עבודת ה־Semantic Analysis.',
    },
    draw(ctx, t) {
      box(ctx, 62, 60, 'Source', {w: 96, h: 50, color: C.green});
      box(ctx, 898, 60, 'Executable', {w: 104, h: 50, color: C.green});
      const top: [string, number, number, string][] = [
        ['Frontend', 270, 220, C.blue],
        ['Semantic Rep.', 500, 200, C.violet],
        ['Backend', 720, 200, C.pink],
      ];
      top.forEach(([l, x, w, c], i) => {
        const k = span(t, 0.05 + i * 0.07, 0.15 + i * 0.07);
        box(ctx, x, mix(-30, 60, k), l, {w, h: 54, color: c, alpha: k});
      });
      const names = ['Lexical', 'Syntax', 'Semantic', 'IR + Opt.', 'Code Gen.'];
      const xs = [150, 315, 480, 645, 810];
      const parent = [270, 270, 270, 500, 720];
      const step = stepAt(t, 5, 0.64, 0.98);
      names.forEach((n, i) => {
        const k = span(t, 0.42 + i * 0.03, 0.54 + i * 0.03);
        const p = mixPt([parent[i]!, 60], [xs[i]!, 185], k);
        box(ctx, p[0], p[1], n, {w: 140, h: 48, color: i === step ? C.amber : i < 3 ? C.blue : C.pink, glow: i === step, alpha: k});
      });
      const fk = span(t, 0.56, 0.62);
      line(ctx, [85, 232], [545, 232], {k: fk, color: C.blue, width: 4});
      line(ctx, [580, 232], [880, 232], {k: fk, color: C.pink, width: 4});
      text(ctx, 'Front End', 315, 253, {color: C.blue, size: 18, alpha: fk});
      text(ctx, 'Back End', 730, 253, {color: C.pink, size: 18, alpha: fk});
      const forms = ['characters', 'tokens', 'AST', 'Annotated AST', 'IR', 'target code'];
      if (t > 0.6) {
        const u = clamp((t - 0.64) / 0.34) * 5;
        const i = Math.floor(u);
        const x = i >= 5 ? 885 : mix(xs[i]! - 82, xs[i]! + 83, clamp((u - i) * 1.3));
        box(ctx, Math.min(875, Math.max(90, x)), 320, forms[Math.min(5, step < 0 ? 0 : u - i > 0.4 ? i + 1 : i)]!, {w: 160, h: 46, color: C.amber, glow: true});
        if (step >= 0) line(ctx, [xs[step]!, 296], [xs[step]!, 268], {arrow: true, color: C.amber});
      }
    },
  },
  {
    titleHe: 'תחנה 1: Lexical Analysis — מתווים ל־Tokens',
    durationSec: 24,
    captions: [
      {at: 0, he: 'הקלט של המהדר הוא רק רצף תווים. נעקוב אחרי שורה אחת לאורך כל המסלול.'},
      {at: 0.15, he: 'הסורק עובר תו אחר תו ומקבץ תווים למילים בעלות משמעות.'},
      {at: 0.55, he: 'כל Token הוא זוג: סוג (ID, INT, MULT) והטקסט שממנו נוצר.'},
      {at: 0.8, he: 'התוצר הוא Token Stream: שרשרת שטוחה, עדיין בלי שום מבנה.'},
    ],
    rules: [
      {at: 0.15, he: 'Lexical Analysis: characters → Token Stream'},
      {at: 0.55, he: 'Token = <סוג, lexeme>. למשל <ID,"k">, <INT,8>, <MINUS>'},
      {at: 0.8, he: 'הסורק לא בודק סדר ולא טיפוסים. רווחים אינם יוצרים Token.'},
    ],
    checkpoint: {
      questionHe: 'כמה Tokens יפיק ה־Lexer מהשורה  w1 = 20 - w1  ?',
      options: ['5', '9', '3', '7'],
      correct: 0,
      explainHe: 'ID(w1), EQ, INT(20), MINUS, ID(w1). הרצף 20 הוא Token אחד, w1 הוא מזהה אחד, ורווחים לא נספרים.',
    },
    draw(ctx, t) {
      const src = 'y = k*k - 8*m*n';
      const toks: [number, string, string, string][] = [
        [0, 'ID', 'y', C.blue], [2, 'EQ', '=', C.violet], [4, 'ID', 'k', C.blue], [5, 'MULT', '*', C.green],
        [6, 'ID', 'k', C.blue], [8, 'MINUS', '-', C.amber], [10, 'INT', '8', C.pink], [11, 'MULT', '*', C.green],
        [12, 'ID', 'm', C.blue], [13, 'MULT', '*', C.green], [14, 'ID', 'n', C.blue],
      ];
      const x0 = 300;
      const pitch = 26;
      const cur = stepAt(t, src.length, 0.1, 0.8);
      if (cur >= 0 && t < 0.82) {
        ctx.fillStyle = `${C.amber}55`;
        ctx.fillRect(x0 + cur * pitch - 13, 55, 26, 46);
        text(ctx, '▲', x0 + cur * pitch, 116, {color: C.amber, size: 18});
      }
      chars(ctx, src, x0, 78, pitch, 34, (i) => (i <= cur ? C.text : C.dim));
      text(ctx, 'Source text', 140, 78, {color: C.dim, size: 16});
      let count = 0;
      toks.forEach(([ci, cls, lex, color], i) => {
        const born = 0.1 + ((ci + 1) / src.length) * 0.7;
        const k = span(t, born - 0.02, born + 0.07);
        if (k <= 0) return;
        count++;
        const [x, y] = mixPt([x0 + ci * pitch, 78], [48 + i * 86.4, 245], k);
        token(ctx, x, y, cls, lex, color, k);
      });
      text(ctx, `Token Stream: ${count}`, 480, 320, {color: C.amber, size: 20, alpha: span(t, 0.15, 0.2)});
      line(ctx, [20, 290], [940, 290], {k: span(t, 0.82, 0.92), color: C.green, arrow: true});
      text(ctx, 'אל המנתח התחבירי', 480, 360, {color: C.green, size: 18, alpha: span(t, 0.85, 0.92)});
    },
  },
  {
    titleHe: 'תחנה 2: Syntax Analysis — עץ תחבירי לפי דקדוק',
    durationSec: 32,
    captions: [
      {at: 0, he: 'המנתח התחבירי מקבל את ה־Tokens ובודק שהם מסתדרים לפי כללי דקדוק.'},
      {at: 0.14, he: 'כל צעד מפעיל כלל אחד: הכלל המודגש בונה צומת חדש מעל מה שכבר קיים.'},
      {at: 0.42, he: 'שימו לב: המכפלות נסגרות כ־T לפני שהחיסור מחבר אותן, ולכן כפל קודם לחיסור.'},
      {at: 0.82, he: 'הגענו לשורש E אחד שמכסה את כל הביטוי, ולכן התחביר תקין. זה ה־Syntax Tree.'},
    ],
    rules: [
      {at: 0.05, he: 'Syntax Analysis (Parsing): Token Stream → Syntax Tree'},
      {at: 0.2, he: 'E → E + T | E - T | T    T → T * F | T / F | F    F → ID | INT'},
      {at: 0.5, he: 'כפל וחילוק ברמת T, חיבור וחיסור ברמת E: כך הדקדוק מקודד קדימות.'},
    ],
    checkpoint: {
      questionHe: 'לפי אותו דקדוק, בעץ של  p + q * r  — מה הבנים של שורש ה־E?',
      options: ['T, *, F', 'E, +, T  (כש־q*r נמצא בתוך ה־T)', 'E, *, F  (כש־p+q נמצא בתוך ה־E)', 'F, +, F'],
      correct: 1,
      explainHe: 'ב־T אפשר לבנות רק כפל וחילוק, ולכן q*r נסגר כ־T, ורק אז E → E + T מחבר אליו את p.',
    },
    draw(ctx, t) {
      const step = stepAt(t, CST.length, 0.1, 0.82);
      code(ctx, 16, 40, GRAMMAR, {w: 190, lineH: 36, size: 18, active: step >= 0 && t < 0.84 ? CST[step]!.rule : -1});
      CST.forEach((n, i) => {
        const born = 0.1 + i * 0.06;
        const k = span(t, born, born + 0.045);
        if (k <= 0) return;
        n.kids.forEach((c) => line(ctx, kidPos(c), n.p, {k}));
      });
      LEAVES.forEach((l, i) => box(ctx, LEAF_X[i]!, 370, l, {w: 46, h: 32, color: C.green}));
      CST.forEach((n, i) => {
        const born = 0.1 + i * 0.06;
        const k = span(t, born, born + 0.045);
        const on = i === step && t < 0.84;
        box(ctx, n.p[0], n.p[1], n.label, {w: 46, h: 32, color: on ? C.amber : n.label === 'E' ? C.pink : C.blue, glow: on || (i === 11 && t > 0.84), alpha: k});
      });
      text(ctx, 'Syntax Tree', 860, 44, {color: C.green, size: 18, alpha: span(t, 0.84, 0.9)});
    },
  },
  {
    titleHe: 'מ־Syntax Tree ל־AST: משליכים את הפיגומים',
    durationSec: 22,
    captions: [
      {at: 0, he: 'העץ התחבירי שומר כל צעד של הדקדוק, כולל E, T ו־F שלא מוסיפים מידע.'},
      {at: 0.22, he: 'צפו: צמתי העזר נמוגים, וכל אופרטור עולה ותופס את מקום האב שלו.'},
      {at: 0.65, he: 'מתקבל Abstract Syntax Tree: אופרטורים בפנים, משתנים וקבועים בעלים.'},
      {at: 0.85, he: 'מבנה העץ עצמו שומר את סדר הפעולות.'},
    ],
    rules: [
      {at: 0.2, he: 'Syntax Tree: צומת לכל כלל דקדוק. AST: רק מה שמשנה את המשמעות.'},
      {at: 0.65, he: 'ב־AST צומת פנימי = פעולה (MINUS, MULT), עלה = VAR או CONST.'},
    ],
    checkpoint: {
      questionHe: 'איזה AST מתאים ל־ (p + q) * r ?',
      options: ['PLUS(p, MULT(q, r))', 'MULT(p, PLUS(q, r))', 'MULT(PLUS(p, q), r)'],
      correct: 2,
      explainHe: 'הסוגריים מחייבים לחבר קודם, ולכן PLUS הוא בן של MULT. הסוגריים עצמם לא מופיעים ב־AST: המבנה כבר מבטא אותם.',
    },
    draw(ctx, t) {
      const k = span(t, 0.25, 0.65);
      const gone = 1 - span(t, 0.15, 0.4);
      // helper edges of the concrete tree fade out, AST edges grow in
      ctx.save();
      ctx.globalAlpha = gone;
      if (gone > 0.01) CST.forEach((n) => n.kids.forEach((c) => line(ctx, kidPos(c), n.p)));
      ctx.restore();
      AST.forEach((n) => n.up !== undefined && line(ctx, AST[n.up]!.p, n.p, {k: span(t, 0.6, 0.75), color: C.blue}));
      const moved = new Map<string, number>([['L3', 0], ['L1', 1], ['L0', 2], ['L2', 3], ['L7', 4], ['L5', 5], ['L8', 6], ['L4', 7], ['L6', 8]]);
      CST.forEach((n) => box(ctx, n.p[0], n.p[1], n.label, {w: 46, h: 32, color: C.dim, alpha: gone}));
      LEAVES.forEach((l, i) => {
        const target = AST[moved.get(`L${i}`)!]!;
        const [x, y] = mixPt([LEAF_X[i]!, 370], target.p, k);
        box(ctx, x, y, k > 0.6 ? target.label : l, {w: mix(46, 90, k), h: 32, color: k > 0.6 ? C.amber : C.green});
      });
      text(ctx, k < 0.5 ? 'Syntax Tree' : 'Abstract Syntax Tree (AST)', 130, 40, {color: C.green, size: 18, maxWidth: 240});
    },
  },
  {
    titleHe: 'תחנה 3: Semantic Analysis — טיפוסים ומיקומים',
    durationSec: 30,
    captions: [
      {at: 0, he: 'התחביר תקין, עכשיו בודקים משמעות. לשם כך צריך לדעת מהו כל שם.'},
      {at: 0.12, he: 'לכל VAR מביאים מההצהרות טיפוס ומיקום בזיכרון: k הוא float, m ו־n הם int.'},
      {at: 0.48, he: 'עכשיו עולים מלמטה למעלה: טיפוס של פעולה נקבע לפי הבנים, והתוצאה מקבלת רגיסטר.'},
      {at: 0.8, he: 'בשורש נפגשים float ו־int, ולכן התוצאה float. התקבל Annotated AST.'},
    ],
    rules: [
      {at: 0.1, he: 'Semantic Analysis: AST → Annotated AST (לכל צומת type ו־loc)'},
      {at: 0.5, he: 'הטיפוס מחושב מלמטה למעלה. int עם int → int; float עם int → float (המרה).'},
      {at: 0.8, he: 'כאן נבדקים גם אי־התאמת טיפוסים ומשתנים לא מוגדרים.'},
    ],
    checkpoint: {
      questionHe: 'p הוא int ו־z הוא float. מה הטיפוסים בעץ של  (p * p) + z  ?',
      options: ['MULT: int, PLUS: float', 'MULT: float, PLUS: float', 'MULT: int, PLUS: int', 'שגיאה סמנטית'],
      correct: 0,
      explainHe: 'p*p הוא int עם int ולכן int. בחיבור עם float ה־int מומר, והתוצאה float.',
    },
    draw(ctx, t) {
      table(ctx, 14, 40, [['name', 'type', 'loc'], ['m', 'int', 'sp+8'], ['k', 'float', 'sp+16'], ['n', 'int', 'sp+24']], {colW: [54, 58, 68], size: 15});
      const note = (i: number, ty: string, loc: string, k: number, on: boolean) => {
        const [x, y] = AST[i]!.p;
        const nx = i === 0 || i === 1 || i === 4 ? x + 100 : x;
        const ny = i === 0 || i === 1 || i === 4 ? y : y + 30;
        text(ctx, `${ty} · ${loc}`, nx, ny, {size: 15, color: on ? C.amber : C.green, alpha: k, maxWidth: 130});
      };
      const leaf: [number, number, string, string][] = [[2, 2, 'float', 'sp+16'], [3, 2, 'float', 'sp+16'], [7, 0, 'int', '—'], [8, 1, 'int', 'sp+8'], [6, 3, 'int', 'sp+24']];
      const ops: [number, string, string][] = [[1, 'float', 'R1'], [5, 'int', 'R2'], [4, 'int', 'R3'], [0, 'float', 'R4']];
      const ls = stepAt(t, leaf.length, 0.12, 0.48);
      const os = stepAt(t, ops.length, 0.48, 0.84);
      astTree(ctx, {active: t < 0.48 ? (ls >= 0 ? [leaf[ls]![0]] : []) : t < 0.84 ? [ops[os]![0]] : [0]});
      leaf.forEach(([node, row, ty, loc], i) => {
        const a = 0.12 + i * 0.072;
        const k = span(t, a, a + 0.06);
        if (row > 0 && k > 0 && k < 1) pulse(ctx, [[104, 40 + row * 34 + 17], AST[node]!.p], k, C.amber, ty);
        note(node, ty, loc, span(t, a + 0.05, a + 0.07), i === ls && t < 0.48);
      });
      ops.forEach(([node, ty, loc], i) => {
        const a = 0.48 + i * 0.09;
        const kids = AST.flatMap((n, j) => (n.up === node ? [j] : []));
        const k = span(t, a, a + 0.06);
        if (k > 0 && k < 1) kids.forEach((j) => pulse(ctx, [AST[j]!.p, AST[node]!.p], k, C.green));
        note(node, ty, loc, span(t, a + 0.05, a + 0.08), i === os && t < 0.84);
      });
    },
  },
  {
    titleHe: 'תחנות 4 ו־5: IR ואז קוד מכונה',
    durationSec: 32,
    captions: [
      {at: 0, he: 'מה־Annotated AST מייצרים Intermediate Representation: פעולה אחת בכל שורה.'},
      {at: 0.15, he: 'מטיילים בעץ מלמטה למעלה, וכל צומת פעולה הופך לשורה עם הרגיסטר שלו.'},
      {at: 0.42, he: 'לפני החיסור נוספת שורת המרה: (float)R3, כי אי אפשר לחסר int מ־float ישירות.'},
      {at: 0.58, he: 'ה־Back End מתרגם את ה־IR להוראות של המעבד. כפל ב־8 הופך להזזה של 3 ביטים.'},
    ],
    rules: [
      {at: 0.15, he: 'IR: קוד פשוט, בלתי תלוי במעבד, בדרך כלל פעולה אחת בשורה.'},
      {at: 0.45, he: 'המרות טיפוסים מופיעות במפורש ב־IR: R5 = (float)R3'},
      {at: 0.65, he: 'Code Generation: בחירת הוראות ורגיסטרים של מכונת היעד (Back End).'},
      {at: 0.85, he: 'ה־Assembly כאן סכמטי, בסגנון השקף. חשוב הסדר: R1 - R5 ולא להפך.'},
    ],
    checkpoint: {
      questionHe: 'איזו שורת Assembly יכולה לממש את  R7 = 16 * R6  (כש־R6 שלם ונמצא ב־ebx)?',
      options: ['sal ebx, 16', 'sal ebx, 4', 'sal ebx, 8', 'fsub st0, st1'],
      correct: 1,
      explainHe: 'sal מזיז שמאלה, וכל ביט מכפיל ב־2. 16 = 2 בחזקת 4, ולכן מזיזים 4 ביטים.',
    },
    draw(ctx, t) {
      const ir = ['R1 = k * k', 'R2 = 8 * m', 'R3 = R2 * n', 'R5 = (float)R3', 'R4 = R1 - R5'];
      const asm = ['fld   [esp+16]', 'fmul  st0, st0', 'mov   ebx, [esp+8]', 'sal   ebx, 3', 'imul  ebx, [esp+24]', 'fild  ebx', 'fsubr st0, st1'];
      const nodes = [1, 5, 4, 4, 0];
      const i = stepAt(t, 5, 0.1, 0.55);
      const a = stepAt(t, 7, 0.6, 0.97);
      const asmToIr = [0, 0, 1, 1, 2, 3, 4];
      const irActive = t < 0.55 ? i : a >= 0 ? asmToIr[a]! : -1;
      astTree(ctx, {sx: 0.56, dx: -150, active: irActive >= 0 ? [nodes[irActive]!] : [], size: 14});
      text(ctx, 'IR', 480, 40, {color: C.violet, size: 20});
      code(ctx, 388, 60, ir, {w: 200, lineH: 34, size: 17, active: irActive, show: t < 0.55 ? i + 1 : 5});
      if (t > 0.1 && t < 0.55) {
        const k = clamp((((t - 0.1) / 0.45) * 5) % 1 * 1.6);
        const p = AST[nodes[i]!]!.p;
        if (k < 1) pulse(ctx, [[p[0] * 0.56 - 150, p[1]], [398, 84 + i * 34]], k, C.violet);
      }
      const ak = span(t, 0.55, 0.6);
      line(ctx, [598, 150], [648, 150], {k: ak, arrow: true, color: C.pink, width: 5});
      text(ctx, 'Assembly', 800, 40, {color: C.pink, size: 20, alpha: ak});
      code(ctx, 660, 60, asm, {w: 284, lineH: 34, size: 16, active: t < 0.97 ? a : -1, show: a + 1, alpha: ak, color: C.pink});
    },
  },
  {
    titleHe: 'האנטומיה המפורטת: מה עובר בין השלבים',
    durationSec: 32,
    captions: [
      {at: 0, he: 'עכשיו התמונה המלאה. קודם קוראים את הטקסט, ומזינים תווים לסורק.'},
      {at: 0.12, he: 'חצי ראשון, Front End: תווים, Tokens, AST ו־Annotated AST.'},
      {at: 0.42, he: 'Back End: יוצרים IR, משפרים אותו, ומייצרים הוראות סימבוליות.'},
      {at: 0.72, he: 'גם את קוד היעד משפרים, ואז מייצרים Machine code וכותבים קובץ הרצה.'},
    ],
    rules: [
      {at: 0.1, he: 'Front: text input, Lexical, Syntax, Semantic'},
      {at: 0.42, he: 'Back: IR gen, IR opt, Code gen, Target code opt, Machine code, Write exe'},
      {at: 0.75, he: 'יש שתי אופטימיזציות: על ה־IR, ושוב על קוד היעד.'},
    ],
    checkpoint: {
      questionHe: 'שיפור שמנצל הוראה מיוחדת שקיימת רק במעבד ARM. באיזה שלב הוא מתאים?',
      options: ['Syntax Analysis', 'Intermediate code optimization', 'Lexical Analysis', 'Target code optimization'],
      correct: 3,
      explainHe: 'ה־IR אינו תלוי במעבד. שיפור שתלוי בהוראות של מכונה מסוימת נעשה על קוד היעד.',
    },
    draw(ctx, t) {
      const i = stepAt(t, PHASES.length, 0.04, 0.96);
      anatomy(ctx, i >= 0 ? [i] : [], i);
      if (i >= 0) {
        const u = clamp((t - 0.04) / 0.92) * PHASES.length - i;
        if (i < PHASES.length - 1 && u > 0.45) pulse(ctx, [PHASES[i]!.p, PHASES[i + 1]!.p], clamp((u - 0.45) / 0.55), C.amber);
      }
      const k = span(t, 0.92, 0.98);
      line(ctx, [660, 330], [760, 330], {k, arrow: true, color: C.green, width: 4});
      box(ctx, 840, 330, 'Executable', {w: 130, h: 52, color: C.green, glow: true, alpha: k});
      text(ctx, 'Front End', 60, 24, {color: C.blue, size: 18});
      text(ctx, 'Back End', 60, 140, {color: C.pink, size: 18, alpha: span(t, 0.4, 0.45)});
    },
  },
  {
    titleHe: 'ארגז הכלים: Flex, Bison, LLVM',
    durationSec: 20,
    captions: [
      {at: 0, he: 'לא כותבים מהדר מאפס. יש כלים שמכסים חלקים שלמים מהמסלול.'},
      {at: 0.15, he: 'Flex מייצר את חלק קריאת הטקסט והניתוח המילולי.'},
      {at: 0.42, he: 'Bison מייצר את המנתח התחבירי, ובתוכו משלבים את הניתוח הסמנטי.'},
      {at: 0.68, he: 'LLVM מספק תשתית ל־IR, לאופטימיזציה ולייצור קוד מכונה.'},
    ],
    rules: [
      {at: 0.15, he: 'Flex: lexer generator (characters → tokens)'},
      {at: 0.42, he: 'Bison: parser generator (tokens → AST → Annotated AST)'},
      {at: 0.68, he: 'LLVM: IR, אופטימיזציות וייצור Machine code'},
    ],
    checkpoint: {
      questionHe: 'רוצים להוסיף לשפה אופרטור חדש הנכתב  <~>  . באיזה כלי מגדירים איך לזהות אותו כ־Token אחד?',
      options: ['Bison', 'LLVM', 'Flex'],
      correct: 2,
      explainHe: 'זיהוי רצף תווים כ־Token הוא ניתוח מילולי, וזה התפקיד של Flex. איפה מותר לו להופיע — זה כבר Bison.',
    },
    draw(ctx, t) {
      const groups: [string, number[], number, string, Pt][] = [
        ['Flex', [0, 1], 0.15, C.green, [260, 125]],
        ['Bison', [2, 3], 0.42, C.violet, [620, 125]],
        ['LLVM', [4, 5, 6, 8], 0.68, C.red, [760, 270]],
      ];
      let active: number[] = [];
      groups.forEach(([, ids, at]) => {
        if (t >= at) active = ids;
      });
      anatomy(ctx, active, 9);
      groups.forEach(([name, ids, at, color, tag]) => {
        const k = span(t, at, at + 0.12);
        if (k <= 0) return;
        ids.forEach((id) => {
          const [x, y] = PHASES[id]!.p;
          ctx.strokeStyle = color;
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 5]);
          ctx.strokeRect(x - 74, y - 34, 148 * k, 68);
          ctx.setLineDash([]);
        });
        fly(ctx, [tag[0], -30], tag, k, name, {w: 110, h: 40, color, glow: true, size: 20});
      });
    },
  },
  {
    titleHe: 'שגיאות מילוליות: לא ניתן ליצור Token',
    durationSec: 32,
    captions: [
      {at: 0, he: 'כלל הזהב: בודקים בכל שלב, ומדווחים מוקדם ככל האפשר. ראשון בתור הוא הסורק.'},
      {at: 0.1, he: 'תו שלא שייך לשפה, או מספר עם שתי נקודות, עוצרים את הסורק.'},
      {at: 0.42, he: 'מחרוזת בלי מרכאות סוגרות, או שם שמתחיל בספרה: גם אלה אינם Token חוקי.'},
      {at: 0.8, he: 'אבל עם רווח, 7 cats הם שני Tokens תקינים. הסורק עובר, והבעיה תתגלה רק בהמשך.'},
    ],
    rules: [
      {at: 0.05, he: 'Check on every stage. Report as soon as possible.'},
      {at: 0.2, he: 'Lexical error = illegal token: תו זר, 6.02.23, unterminated string'},
      {at: 0.62, he: 'malformed identifier: 7cats. לעומתו 7 cats = INT, ID (תקין מילולית)'},
    ],
    checkpoint: {
      questionHe: 'איזו מהשורות היא שגיאה מילולית?',
      options: ['z = 4 4', 'z = 1.5.0', 'z = ) 4', 'z = q + 4'],
      correct: 1,
      explainHe: '1.5.0 אינו Token חוקי. בשורות z = 4 4 ו־z = ) 4 כל ה־Tokens תקינים, והשגיאה היא בסדר שלהם (תחבירית).',
    },
    draw(ctx, t) {
      const rows: {src: string; toks: [string, number][]; bad?: [number, number]; why: string}[] = [
        {src: 'c = 5 @ 2', toks: [['ID', 0], ['EQ', 2], ['INT', 4]], bad: [6, 6], why: 'תו לא חוקי'},
        {src: 'g = 6.02.23', toks: [['ID', 0], ['EQ', 2]], bad: [4, 10], why: 'מספר לא חוקי'},
        {src: 's = "Dana', toks: [['ID', 0], ['EQ', 2]], bad: [4, 8], why: 'מחרוזת לא סגורה'},
        {src: 'v = 7cats', toks: [['ID', 0], ['EQ', 2]], bad: [4, 8], why: 'מזהה פגום'},
        {src: 'v = 7 cats', toks: [['ID', 0], ['EQ', 2], ['INT', 4], ['ID', 6]], why: 'עובר את הסורק'},
      ];
      rows.forEach((r, i) => {
        const a = 0.04 + i * 0.185;
        if (t < a) return;
        const y = 45 + i * 75;
        const read = clamp((t - a) / 0.12) * r.src.length;
        const stop = r.bad ? r.bad[1] : r.src.length - 1;
        const cur = Math.min(stop, Math.floor(read));
        const failed = !!r.bad && read >= stop + 1;
        const jit = failed ? shake(t, t < a + 0.16) : 0;
        if (read < stop + 1) {
          ctx.fillStyle = `${C.amber}55`;
          ctx.fillRect(40 + cur * 19 - 10, y - 18, 20, 36);
        }
        chars(ctx, r.src, 40 + jit, y, 19, 24, (j) => (failed && j >= r.bad![0] && j <= r.bad![1] ? C.red : j <= cur ? C.text : C.dim));
        r.toks.forEach(([cls, ci], n) => {
          if (read > ci + 1) box(ctx, 310 + n * 82, y, cls, {w: 74, h: 34, color: C.green, size: 15});
        });
        if (failed) box(ctx, 310 + r.toks.length * 82 + 10, y, '✗', {w: 50, h: 34, color: C.red, glow: true});
        if (failed || (!r.bad && read >= r.src.length)) {
          text(ctx, r.why, 920, y, {color: r.bad ? C.red : C.green, size: 19, align: 'right'});
        }
      });
    },
  },
  {
    titleHe: 'שגיאות תחביר: ה־Tokens תקינים, הסדר לא',
    durationSec: 30,
    captions: [
      {at: 0, he: 'עכשיו כל Token תקין. המנתח מנסה לבנות עץ ולא מצליח. נראה ארבעה כשלים.'},
      {at: 0.06, he: 'שני ערכים צמודים: חסר ביניהם אופרטור.'},
      {at: 0.31, he: 'לאופרטור יש מספר ארגומנטים שגוי: כפל בלי צד ימין.'},
      {at: 0.56, he: 'סוגר שנפתח ולא נסגר.'},
      {at: 0.78, he: 'הצהרה בתוך קריאה לפונקציה: במקום הזה הדקדוק מצפה לביטוי.'},
    ],
    rules: [
      {at: 0.05, he: 'Syntax error: רצף Tokens חוקיים שהדקדוק לא יכול לגזור.'},
      {at: 0.35, he: 'missing operator · wrong number of arguments · סוגריים לא מאוזנים'},
      {at: 0.8, he: 'f(int a) בקריאה: declaration is not expected inside a call'},
    ],
    checkpoint: {
      questionHe: 'מה הבעיה בשורה  r = (b) c  אם כל השמות מוגדרים?',
      options: ['שגיאה מילולית', 'שגיאה תחבירית: חסר אופרטור', 'שגיאה סמנטית', 'אין שגיאה עד זמן ריצה'],
      correct: 1,
      explainHe: 'כל ה־Tokens חוקיים, אבל אחרי (b) מגיע ערך נוסף בלי אופרטור, ואי אפשר לבנות עץ.',
    },
    draw(ctx, t) {
      // tokens of each case, the index where the parser is stuck, and what it expected there
      const cases: {toks: string[]; gap: number; want: string; why: string}[] = [
        {toks: ['n', '=', '8', 'cats'], gap: 3, want: 'op ?', why: 'חסר אופרטור'},
        {toks: ['area', '=', 'w', '*'], gap: 4, want: 'F ?', why: 'חסר אופרנד'},
        {toks: ['v', '=', '(', 'a', '+', '2'], gap: 6, want: ') ?', why: 'חסר סוגר'},
        {toks: ['y', '=', 'max', '(', 'int', 'z', ')'], gap: 4, want: 'expr ?', why: 'הצהרה בתוך קריאה'},
      ];
      const starts = [0.06, 0.31, 0.56, 0.78];
      let c = 0;
      starts.forEach((s, i) => {
        if (t >= s) c = i;
      });
      const cs = cases[c]!;
      const s = starts[c]!;
      const n = cs.toks.length + (cs.gap === cs.toks.length ? 1 : 0);
      const x = (i: number) => 480 - ((n - 1) * 100) / 2 + i * 100;
      const stuck = span(t, s + 0.12, s + 0.15);
      cs.toks.forEach((tk, i) => {
        const k = span(t, s + i * 0.015, s + i * 0.015 + 0.04);
        const bad = stuck > 0.5 && i === cs.gap;
        fly(ctx, [-60, 130], [x(i), 130], k, tk, {w: 84, h: 44, color: bad ? C.red : C.green});
      });
      // the parser scans a frame over the tokens until it gets stuck
      const scan = Math.min(cs.gap, Math.floor(clamp((t - s - 0.04) / 0.09) * cs.gap));
      const fx = x(scan) + (stuck > 0.5 ? shake(t, t < s + 0.19) : 0);
      if (t >= s) box(ctx, fx, 60, 'Parser ▼', {w: 110, h: 34, color: stuck > 0.5 ? C.red : C.amber, size: 15});
      if (stuck > 0) {
        ctx.save();
        ctx.globalAlpha = stuck;
        ctx.strokeStyle = C.red;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(x(cs.gap) - 46, 170, 92, 46);
        ctx.setLineDash([]);
        ctx.restore();
        text(ctx, cs.want, x(cs.gap), 193, {color: C.red, size: 18, alpha: stuck});
      }
      cases.forEach((done, i) => {
        const k = span(t, starts[i]! + 0.14, starts[i]! + 0.18);
        box(ctx, 130 + i * 233, mix(420, 320, k), done.why, {w: 215, h: 48, color: i === c ? C.red : C.dim, alpha: k});
      });
    },
  },
  {
    titleHe: 'שגיאות סמנטיות: העץ תקין, המשמעות לא',
    durationSec: 30,
    captions: [
      {at: 0, he: 'השורה עוברת גם את הסורק וגם את המנתח: יש לה AST תקין לגמרי.'},
      {at: 0.15, he: 'עכשיו הטיפוסים עולים בעץ. 2 כפול w: int כפול int, הכול בסדר.'},
      {at: 0.42, he: 'בשורש: int כפול string. לפעולה הזו אין טיפוס, וזו אי־התאמת טיפוסים.'},
      {at: 0.65, he: 'סוג שני: שם שלא הוגדר. מחפשים אותו בטבלת ההצהרות ולא מוצאים.'},
    ],
    rules: [
      {at: 0.1, he: 'Semantic error: התחביר חוקי, אבל חוקי המשמעות של השפה מופרים.'},
      {at: 0.45, he: 'Type mismatch: למשל int * string'},
      {at: 0.72, he: 'Undefined variable: שימוש בשם שאין לו הצהרה.'},
    ],
    checkpoint: {
      questionHe: 'ההצהרות הן int a; string s;  ואף שם אחר. באיזו שורה תהיה שגיאה סמנטית?',
      options: ['a = a * (a', 'a = a * 2a', 'a = a * a', 'a = a - s'],
      correct: 3,
      explainHe: 'a - s מחסר string מ־int: העץ תקין והטיפוסים לא. בשאר: סוגר לא סגור הוא תחביר, 2a הוא מילולי, ו־a * a תקין.',
    },
    draw(ctx, t) {
      const second = span(t, 0.62, 0.68);
      if (second < 1) {
        const fade = 1 - second;
        const bad = t > 0.45;
        const root: Pt = [640 + (bad ? shake(t, t < 0.52) : 0), 100];
        const nodes: [Pt, string, string, number][] = [
          [[380, 320], 'CONST 2', 'int', 0.15],
          [[560, 320], 'VAR w', 'int', 0.2],
          [[470, 210], 'MULT', 'int', 0.32],
          [[800, 210], 'CONST "wide"', 'string', 0.38],
          [root, 'MULT', '??', 0.48],
        ];
        ctx.save();
        ctx.globalAlpha = fade;
        line(ctx, nodes[2]![0], nodes[0]![0]);
        line(ctx, nodes[2]![0], nodes[1]![0]);
        line(ctx, root, nodes[2]![0]);
        line(ctx, root, nodes[3]![0]);
        nodes.forEach(([p, l, ty, at], i) => {
          const red = bad && i === 4;
          box(ctx, p[0], p[1], l, {w: 140, h: 38, color: red ? C.red : t >= at && t < at + 0.08 ? C.amber : C.blue, glow: red});
          text(ctx, ty, p[0], p[1] + 34, {color: i >= 3 && bad ? C.red : C.green, size: 18, alpha: span(t, at, at + 0.05)});
        });
        if (t > 0.24 && t < 0.32) [0, 1].forEach((j) => pulse(ctx, [nodes[j]![0], nodes[2]![0]], (t - 0.24) / 0.08, C.green, 'int'));
        if (t > 0.4 && t < 0.48) [2, 3].forEach((j) => pulse(ctx, [nodes[j]![0], root], (t - 0.4) / 0.08, C.green, nodes[j]![2]));
        text(ctx, 's = 2*w*"wide"', 150, 60, {size: 22});
        text(ctx, 'Type mismatch', 150, 100, {color: C.red, size: 22, alpha: span(t, 0.5, 0.55)});
        ctx.restore();
      }
      if (second > 0) {
        ctx.save();
        ctx.globalAlpha = second;
        text(ctx, 't = ghost + 1', 220, 70, {size: 26});
        table(ctx, 560, 60, [['name', 'type'], ['w', 'int'], ['t', 'int'], ['rate', 'float']], {
          colW: [130, 100], rowH: 46, size: 18,
          mark: (r) => (r > 0 && r - 1 === stepAt(t, 3, 0.72, 0.87) && t < 0.87 ? C.amber : undefined),
        });
        const row = stepAt(t, 3, 0.72, 0.87);
        const y = row < 0 ? 129 : t < 0.87 ? 129 + row * 46 : 290;
        fly(ctx, [220, 70], [480, y], span(t, 0.68, 0.73), 'ghost ?', {w: 120, h: 38, color: t > 0.87 ? C.red : C.amber, glow: true});
        text(ctx, 'Undefined variable', 480, 345, {color: C.red, size: 24, alpha: span(t, 0.88, 0.93)});
        ctx.restore();
      }
    },
  },
  {
    titleHe: 'שגיאות ריצה: מה שהמהדר לא יכול לדעת',
    durationSec: 30,
    captions: [
      {at: 0, he: 'השורה עוברת את כל הבדיקות, והמהדר מייצר קובץ הרצה בלי תלונות.'},
      {at: 0.24, he: 'בהרצה ראשונה hi=9 ו־lo=4, מחלקים ב־5, והכול עובד.'},
      {at: 0.42, he: 'בהרצה שנייה hi=7 ו־lo=7: מחלקים באפס. אותו קוד, קלט אחר.'},
      {at: 0.62, he: 'דוגמה נוספת: מערך בן 6 תאים, אינדקסים 0 עד 5. הקלט מבקש תא 11.'},
    ],
    rules: [
      {at: 0.1, he: 'Runtime error: תלוי בערך שידוע רק בזמן הריצה.'},
      {at: 0.45, he: 'Division by zero: הערך של המחלק מחושב רק בריצה.'},
      {at: 0.75, he: 'Array index out of bounds: new int[n] חוקי רק לאינדקסים 0..n-1'},
    ],
    checkpoint: {
      questionHe: 'int[4] box;  i = read();  box[i] = 1;  — עבור איזה קלט תהיה שגיאת ריצה?',
      options: ['0', '2', '4', '3'],
      correct: 2,
      explainHe: 'במערך בן 4 תאים האינדקסים הם 0..3. האינדקס 4 כבר מחוץ לגבולות, למרות שהקוד עבר הידור.',
    },
    draw(ctx, t) {
      if (t < 0.6) {
        text(ctx, 'rate = 500 / (hi - lo)', 190, 50, {size: 22});
        ['Lexical', 'Syntax', 'Semantic'].forEach((n, i) => {
          const ok = t > 0.05 + i * 0.04;
          box(ctx, 470 + i * 170, 50, ok ? `${n} ✓` : n, {w: 155, color: ok ? C.green : C.dim});
        });
        fly(ctx, [640, 50], [190, 170], span(t, 0.16, 0.24), 'Executable', {w: 160, h: 56, color: C.violet, glow: true});
        const runs: [number, string, string, string, number][] = [
          [0.24, 'hi=9, lo=4', '500 / 5', 'rate = 100', 250],
          [0.42, 'hi=7, lo=7', '500 / 0', 'Division by zero', 340],
        ];
        runs.forEach(([at, input, mid, out, y], i) => {
          if (t < at) return;
          const k = span(t, at, at + 0.07);
          const done = t > at + 0.11;
          fly(ctx, [60, y], [270, y], k, input, {w: 150, color: C.blue});
          fly(ctx, [270, y], [500, y], span(t, at + 0.07, at + 0.11), mid, {w: 120, color: C.amber});
          fly(ctx, [500, y], [770, y], span(t, at + 0.11, at + 0.15), out, {w: 210, color: done && i ? C.red : C.green, glow: done});
        });
      } else {
        text(ctx, 'seats = new int[6]', 250, 70, {size: 22});
        text(ctx, 'v = seats[read()]', 660, 70, {size: 22});
        for (let i = 0; i < 6; i++) box(ctx, 90 + i * 66, 210, `${i}`, {w: 60, h: 60, color: C.blue});
        const p = span(t, 0.7, 0.88);
        const idx = Math.round(p * 11);
        const x = 90 + p * 11 * 66;
        line(ctx, [x, 130], [x, 172], {arrow: true, color: idx > 5 ? C.red : C.amber, width: 4});
        text(ctx, `${idx}`, x, 115, {color: idx > 5 ? C.red : C.amber, size: 22});
        line(ctx, [453, 170], [453, 260], {color: C.red, dashed: true});
        text(ctx, 'out of bounds: 11 > 5', 660, 300, {color: C.red, size: 24, alpha: span(t, 0.89, 0.94)});
      }
    },
  },
  {
    titleHe: 'המיון: איזה שלב תופס ראשון?',
    durationSec: 30,
    captions: [
      {at: 0, he: 'כדי לסווג שגיאה שולחים את השורה דרך ארבעה שערים, לפי הסדר.'},
      {at: 0.1, he: 'השורה נעצרת בשער הראשון שיכול לזהות בה בעיה.'},
      {at: 0.55, he: 'רק מה שתלוי בערכים של זמן ריצה מגיע עד השער האחרון.'},
      {at: 0.84, he: 'וכל שלב שמצא שגיאה מנסה להתאושש ולהמשיך, כדי לדווח על עוד שגיאות.'},
    ],
    rules: [
      {at: 0.1, he: 'הסדר: Lexical → Syntax → Semantic → Runtime'},
      {at: 0.55, he: 'שגיאה שייכת לשלב המוקדם ביותר שיכול לזהות אותה.'},
      {at: 0.84, he: 'Every phase tries to recover and proceed with compilation'},
    ],
    checkpoint: {
      questionHe: 'בשורה  q = 2..5 + )  יש שתי בעיות. איזה שלב מדווח ראשון?',
      options: ['Lexical', 'Syntax', 'Semantic', 'Runtime'],
      correct: 0,
      explainHe: 'הסורק פועל ראשון, ו־2..5 אינו Token חוקי. את הסוגר המיותר יתפוס אחר כך המנתח התחבירי.',
    },
    draw(ctx, t) {
      const gates = ['Lexical', 'Syntax', 'Semantic', 'Runtime'];
      gates.forEach((g, i) => {
        const x = 370 + i * 160;
        line(ctx, [x, 45], [x, 390], {color: i === 3 ? C.violet : C.blue, dashed: true});
        text(ctx, g, x, 24, {color: i === 3 ? C.violet : C.blue, size: 19});
      });
      const lines: [string, number][] = [['x = 3#', 0], ['x = (4', 1], ['x = true * 8', 2], ['x = 9 % read()', 3], ['x = 4 + 1', 4]];
      lines.forEach(([s, stop], i) => {
        const a = 0.08 + i * 0.15;
        const y = 75 + i * 70;
        const end = stop === 4 ? 930 : 370 + stop * 160 - 40;
        const k = clamp((t - a) / (0.04 + 0.025 * Math.min(stop, 3)));
        const hit = k >= 1 && stop < 4;
        box(ctx, mix(100, stop === 4 ? 880 : end, k), y, s, {w: 150, h: 40, color: hit ? C.red : k >= 1 ? C.green : C.amber, glow: k > 0 && k < 1, alpha: span(t, a - 0.06, a), size: 16});
        if (hit) text(ctx, '✗', 370 + stop * 160 + 52, y, {color: C.red, size: 24});
        if (k >= 1 && stop === 4) text(ctx, '✓', 940, y - 30, {color: C.green, size: 24});
      });
    },
  },
];

/* ---------- room 2: compiler vs interpreter ---------- */

/** The pipeline boxes of one lane; `lit` is the index of the active box. */
function lane(ctx: Ctx, y: number, last: string, lit: number, color: string) {
  const names = ['Frontend', 'Semantic Rep.', last];
  names.forEach((n, i) => {
    const x = 330 + i * 165;
    box(ctx, x, y, n, {w: 155, h: 50, color: i === lit ? C.amber : i === 2 ? color : C.blue, glow: i === lit, fill: i === lit ? '#3b2a06' : C.panel, size: 16});
  });
}

const versus: MotionScene[] = [
  {
    titleHe: 'קצת היסטוריה: איך הגענו למהדרים',
    durationSec: 24,
    captions: [
      {at: 0, he: 'בהתחלה, ב־ENIAC משנת 1946, לתכנת פירושו היה לטפל במכונה עצמה.'},
      {at: 0.18, he: 'ב־1952 כתבה Grace Hopper על The Education of a Computer: המחשב מרכיב את התוכנית.'},
      {at: 0.36, he: 'ב־1957 צוות של John Backus ב־IBM בנה את המהדר השלם הראשון, ל־Fortran.'},
      {at: 0.55, he: 'Simula ו־Smalltalk הביאו Classes, Objects, ירושה ו־Garbage Collection.'},
      {at: 0.82, he: 'היום יש מאות שפות, וכל אחת צריכה מהדר או מפרש.'},
    ],
    rules: [
      {at: 0.36, he: '1957: FORTRAN — the first complete compiler (John Backus, IBM)'},
      {at: 0.62, he: '1962: Simula — Classes, Objects, Inheritance, Virtual Methods, GC'},
    ],
    checkpoint: {
      questionHe: 'איזה הישג מהציר שייך לשנת 1957?',
      options: ['המהדר השלם הראשון (Fortran)', 'השפה הראשונה עם Classes', 'המחשב ENIAC', 'Smalltalk-80 ב־Xerox PARC'],
      correct: 0,
      explainHe: 'Fortran של Backus וצוותו ב־IBM. ‏ENIAC הוא 1946, ‏Simula עם ה־Classes היא 1962, ו־Smalltalk היא 1972.',
    },
    draw(ctx, t) {
      const events: [string, string, string][] = [
        ['1946', 'ENIAC', 'computer'], ['1952', 'Hopper', 'UNIVAC'], ['1957', 'FORTRAN', 'IBM'],
        ['1962', 'Simula', 'Oslo'], ['1972', 'Smalltalk', 'Xerox PARC'], ['2024', '100s of', 'languages'],
      ];
      const xs = events.map((_, i) => 80 + i * 160);
      const at = [0.03, 0.18, 0.36, 0.55, 0.66, 0.82];
      let cur = 0;
      at.forEach((a, i) => {
        if (t >= a) cur = i;
      });
      line(ctx, [40, 250], [920, 250], {arrow: true, color: C.dim, width: 4});
      const x = mix(xs[Math.max(0, cur - 1)]!, xs[cur]!, span(t, at[cur]!, at[cur]! + 0.08));
      line(ctx, [40, 250], [x, 250], {color: C.amber, width: 6});
      pulse(ctx, [[x, 250], [x + 1, 250]], 0, C.amber);
      events.forEach(([year, a, b], i) => {
        const k = span(t, at[i]!, at[i]! + 0.1);
        text(ctx, year, xs[i]!, 285, {color: i === cur ? C.amber : C.dim, size: 20});
        if (k <= 0) return;
        line(ctx, [xs[i]!, 240], [xs[i]!, 180], {k});
        box(ctx, xs[i]!, mix(40, 145, k), '', {w: 140, h: 70, color: i === cur ? C.amber : C.blue, glow: i === cur, alpha: k});
        text(ctx, a, xs[i]!, mix(40, 145, k) - 13, {size: 18, alpha: k});
        text(ctx, b, xs[i]!, mix(40, 145, k) + 14, {size: 15, color: C.green, alpha: k});
      });
      ['C', 'Java', 'Python', 'ML', 'TeX', 'Perl', 'Ruby', 'Lisp', 'Scheme', 'Pascal', 'Prolog', 'OCaml'].forEach((l, i) => {
        const k = span(t, 0.84 + i * 0.01, 0.88 + i * 0.01);
        fly(ctx, [880, 145], [50 + i * 78, 360], k, l, {w: 72, h: 32, color: C.violet, size: 14});
      });
    },
  },
  {
    titleHe: 'מהו מהדר: Source language → Target language',
    durationSec: 26,
    captions: [
      {at: 0, he: 'מהדר הוא תוכנית מחשב שמתרגמת קוד משפה אחת, שפת המקור, לשפה אחרת, שפת היעד.'},
      {at: 0.2, he: 'לרוב היעד נמוך יותר: Assembly או קוד מכונה, כדי לקבל תוכנית להרצה.'},
      {at: 0.45, he: 'אבל לא חייב: היעד יכול להיות גם Java Bytecode, שפת C ואפילו JavaScript.'},
      {at: 0.72, he: 'וגם מסמכים: TeX מתורגם ל־PDF. העיקר הוא תרגום משפה לשפה.'},
    ],
    rules: [
      {at: 0.05, he: 'Compiler: a program that translates source language → target language'},
      {at: 0.2, he: 'Typically high level → low level (assembly, object code, machine code)'},
      {at: 0.5, he: 'Target: IA32, ARM, Java Bytecode, C, JavaScript, PDF, Bitmap...'},
    ],
    checkpoint: {
      questionHe: 'תוכנית שמקבלת קוד TypeScript ומוציאה קוד JavaScript. האם היא מהדר?',
      options: [
        'לא, כי JavaScript אינה קוד מכונה',
        'לא, כי היא לא מריצה את התוכנית',
        'כן, היא מתרגמת משפת מקור לשפת יעד',
      ],
      correct: 2,
      explainHe: 'ההגדרה היא תרגום משפת מקור לשפת יעד. יעד נמוך הוא המקרה הנפוץ, לא תנאי. ומהדר אינו מריץ את התוכנית.',
    },
    draw(ctx, t) {
      box(ctx, 480, 200, 'Compiler', {w: 220, h: 130, color: C.violet, size: 26, glow: true});
      text(ctx, 'source language', 130, 30, {color: C.blue, size: 18});
      text(ctx, 'target language', 830, 30, {color: C.green, size: 18});
      const pairs: [string, string, number][] = [
        ['C++', 'IA32', 0.06], ['Pascal', 'ARM', 0.22], ['Java', 'Java Bytecode', 0.45], ['ML', 'C', 0.58], ['TeX', 'PDF', 0.74],
      ];
      pairs.forEach(([src, dst, a], i) => {
        const y = 80 + i * 70;
        const go = span(t, a, a + 0.07);
        const out = span(t, a + 0.1, a + 0.17);
        if (go < 1) box(ctx, mix(130, 480, go), mix(y, 200, go), src, {w: mix(130, 50, go), h: 40, color: C.blue, alpha: 1 - span(go, 0.85, 1)});
        line(ctx, [200, y], [365, 200], {color: go > 0 && go < 1 ? C.amber : '#1e3a5f'});
        if (out > 0) {
          line(ctx, [595, 200], [745, y], {k: out, color: C.green});
          fly(ctx, [480, 200], [830, y], out, dst, {w: 170, h: 40, color: C.green, glow: out < 1});
        }
      });
    },
  },
  {
    titleHe: 'Compiler בפעולה: מתרגמים פעם אחת, מריצים הרבה',
    durationSec: 30,
    captions: [
      {at: 0, he: 'שלב ראשון, הידור: רק קוד המקור נכנס. הקלט עוד לא קיים.'},
      {at: 0.12, he: 'Frontend מנתח, בונים Semantic Representation, וה־Backend מרכיב קוד.'},
      {at: 0.38, he: 'יוצא קובץ Executable עצמאי: הוראות מכונה שמחשבות q = p*4 + 1.'},
      {at: 0.55, he: 'שלב שני, הרצה: נותנים קלט p=6 ומקבלים 25. המהדר והמקור כבר לא משתתפים.'},
      {at: 0.78, he: 'קלט אחר, p=10, נותן 41 מאותו קובץ, בלי להדר שוב.'},
    ],
    rules: [
      {at: 0.1, he: 'Compile time: source → compiler → executable (בלי קלט התוכנית)'},
      {at: 0.55, he: 'Run time: executable + input → output'},
    ],
    checkpoint: {
      questionHe: 'הידרתם תוכנית פעם אחת והרצתם אותה על 50 קלטים שונים. כמה פעמים רץ ה־Frontend?',
      options: ['50', 'פעם אחת', '51', 'אף פעם'],
      correct: 1,
      explainHe: 'הניתוח הוא חלק מההידור. בזמן ההרצה פועל רק ה־executable.',
    },
    draw(ctx, t) {
      const fade = 1 - 0.75 * span(t, 0.52, 0.58);
      ctx.save();
      ctx.globalAlpha = fade;
      box(ctx, 90, 90, 'Source', {w: 120, h: 56, color: C.green});
      lane(ctx, 90, 'Backend', t < 0.52 ? stepAt(t, 3, 0.14, 0.38) : -1, C.pink);
      if (t > 0.04 && t < 0.38) pulse(ctx, [[150, 90], [330, 90], [495, 90], [660, 90]], (t - 0.04) / 0.34, C.amber);
      text(ctx, 'int p, q;  p = read();  q = p*4 + 1;', 400, 30, {size: 18});
      ctx.restore();
      text(ctx, 'Compile time', 850, 30, {color: C.violet, size: 18});
      line(ctx, [20, 175], [940, 175], {color: C.dim, dashed: true});
      text(ctx, 'Run time', 870, 195, {color: C.pink, size: 18, alpha: span(t, 0.52, 0.58)});
      const born = span(t, 0.38, 0.5);
      const [x, y] = mixPt([660, 90], [430, 290], born);
      if (born > 0) {
        box(ctx, x, y, '', {w: 230, h: 130, color: C.violet, glow: true, alpha: born});
        const i = t > 0.82 ? stepAt(t, 3, 0.82, 0.92) : stepAt(t, 3, 0.62, 0.72);
        code(ctx, x - 100, y - 58, ['sal eax, 2', 'inc eax', 'mov ebx, eax'], {w: 200, lineH: 30, size: 17, active: (t > 0.62 && t < 0.72) || (t > 0.82 && t < 0.92) ? i : -1, alpha: born});
        text(ctx, 'Executable', x, y + 82, {color: C.violet, size: 17, alpha: born});
      }
      const run = (a: number, inp: string, out: string, yy: number) => {
        if (t < a) return;
        const i = span(t, a, a + 0.07);
        fly(ctx, [50, yy], [220, yy], i, inp, {w: 110, color: C.blue});
        line(ctx, [280, yy], [312, 290], {k: span(t, a + 0.05, a + 0.08), arrow: true, color: C.amber});
        const o = span(t, a + 0.13, a + 0.19);
        fly(ctx, [430, 290], [780, yy], o, out, {w: 130, color: C.green, glow: o < 1});
      };
      run(0.55, 'p = 6', 'q = 25', 250);
      run(0.76, 'p = 10', 'q = 41', 340);
    },
  },
  {
    titleHe: 'Interpreter: קוד וקלט נכנסים יחד',
    durationSec: 24,
    captions: [
      {at: 0, he: 'מפרש מקבל את קוד המקור וגם את הקלט, ומחזיר ישר את הפלט של התוכנית.'},
      {at: 0.2, he: 'בהתחלה הוא עושה אותו דבר כמו מהדר: Frontend ו־Semantic Representation.'},
      {at: 0.45, he: 'אבל במקום Backend יש Execution Engine, שמבצע את הייצוג בעצמו על הקלט.'},
      {at: 0.75, he: 'לא נוצר קובץ Executable. הפלט יוצא ישירות.'},
    ],
    rules: [
      {at: 0.05, he: 'Interpreter: source + input → output'},
      {at: 0.45, he: 'Frontend → Semantic Representation → Execution Engine'},
      {at: 0.75, he: 'אין תוצר ביניים להרצה מאוחרת: להריץ שוב = להפעיל שוב את המפרש.'},
    ],
    checkpoint: {
      questionHe: 'איזה מהרכיבים קיים ב־Interpreter במקום ה־Backend?',
      options: ['Lexical Analysis', 'קובץ Executable', 'Execution Engine', 'Target code optimization'],
      correct: 2,
      explainHe: 'ה־Frontend והייצוג הסמנטי זהים. את שלב ה־synthesis מחליף Execution Engine שמבצע את התוכנית.',
    },
    draw(ctx, t) {
      text(ctx, 'Interpreter', 495, 30, {color: C.violet, size: 22});
      ctx.strokeStyle = C.violet;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(238, 55, 515, 120);
      ctx.setLineDash([]);
      lane(ctx, 115, 'Exec. Engine', stepAt(t, 3, 0.16, 0.64), C.violet);
      fly(ctx, [80, -30], [110, 115], span(t, 0.02, 0.1), 'Source', {w: 130, h: 52, color: C.green});
      fly(ctx, [660, 440], [660, 290], span(t, 0.06, 0.14), 'p = 3', {w: 120, color: C.blue});
      if (t > 0.16 && t < 0.5) pulse(ctx, [[175, 115], [330, 115], [495, 115], [660, 115]], (t - 0.16) / 0.34, C.amber);
      if (t > 0.46 && t < 0.56) pulse(ctx, [[660, 270], [660, 140]], (t - 0.46) / 0.1, C.blue, 'p');
      line(ctx, [660, 268], [660, 143], {arrow: true, color: C.blue, k: span(t, 0.14, 0.2)});
      const i = stepAt(t, 3, 0.56, 0.76);
      code(ctx, 270, 200, ['load p      → 3', 'times 4     → 12', 'plus 1      → 13'], {w: 250, lineH: 32, size: 17, active: t < 0.8 ? i : -1, show: i + 1, alpha: span(t, 0.52, 0.56)});
      text(ctx, 'q = p*4 + 1', 120, 250, {size: 20});
      const o = span(t, 0.77, 0.86);
      line(ctx, [738, 115], [800, 115], {k: o, arrow: true, color: C.green, width: 4});
      fly(ctx, [660, 115], [880, 115], o, 'q = 13', {w: 130, h: 48, color: C.green, glow: true});
    },
  },
  {
    titleHe: 'אותה שורה בשני המסלולים',
    durationSec: 26,
    captions: [
      {at: 0, he: 'נשים את שני המסלולים זה מעל זה ונזין לשניהם את אותה שורה.'},
      {at: 0.15, he: 'שני החלקים הראשונים זהים לגמרי: מנתחים את המקור ובונים ייצוג.'},
      {at: 0.45, he: 'כאן הפיצול: ה־Backend פולט קוד, וה־Execution Engine מחשב תוצאה.'},
      {at: 0.72, he: 'הקוד שנפלט צריך עוד הרצה עם קלט כדי לתת את אותה תשובה.'},
    ],
    rules: [
      {at: 0.2, he: 'משותף: Frontend (analysis) ו־Semantic Representation'},
      {at: 0.45, he: 'שונה: Backend מייצר קוד ; Execution Engine מבצע'},
    ],
    checkpoint: {
      questionHe: 'שינוי בשפת המקור מחייב לעדכן את Frontend. על איזה מהשניים זה משפיע?',
      options: ['רק על המהדר', 'רק על המפרש', 'על אף אחד מהם', 'על שניהם, אם הם בנויים על אותו Frontend'],
      correct: 3,
      explainHe: 'ה־Frontend הוא החלק התלוי בשפת המקור, והוא קיים בשני המסלולים.',
    },
    draw(ctx, t) {
      text(ctx, 'Compiler', 80, 40, {color: C.pink, size: 20});
      text(ctx, 'Interpreter', 80, 250, {color: C.violet, size: 20});
      const lit = stepAt(t, 3, 0.15, 0.63);
      lane(ctx, 90, 'Backend', lit, C.pink);
      lane(ctx, 300, 'Exec. Engine', lit, C.violet);
      const k = span(t, 0.03, 0.13);
      [90, 300].forEach((y) => fly(ctx, [80, 195], [140, y], k, 'z = y*2 - 3', {w: 150, color: C.green}));
      const u = clamp((t - 0.15) / 0.48);
      if (u > 0 && u < 1) [90, 300].forEach((y) => pulse(ctx, [[215, y], [330, y], [495, y], [660, y]], u, C.amber));
      const share = span(t, 0.22, 0.3);
      ctx.save();
      ctx.globalAlpha = share;
      ctx.strokeStyle = C.green;
      ctx.lineWidth = 3;
      ctx.strokeRect(245, 55, 335, 280);
      ctx.restore();
      text(ctx, 'אותו Front End', 412, 195, {color: C.green, size: 22, alpha: share});
      const out = span(t, 0.62, 0.7);
      fly(ctx, [660, 90], [860, 90], out, 'sal / sub ...', {w: 160, h: 48, color: C.pink, glow: true});
      fly(ctx, [660, 410], [660, 375], out, 'y = 8', {w: 100, h: 34, color: C.blue});
      fly(ctx, [660, 300], [860, 300], out, 'z = 13', {w: 130, h: 48, color: C.green, glow: true});
      const later = span(t, 0.74, 0.82);
      fly(ctx, [960, 180], [760, 180], later, 'y = 8', {w: 100, h: 34, color: C.blue});
      line(ctx, [815, 180], [860, 180], {k: later});
      line(ctx, [860, 118], [860, 225], {k: span(t, 0.8, 0.86), arrow: true, color: C.green});
      fly(ctx, [860, 118], [860, 245], span(t, 0.84, 0.92), 'z = 13', {w: 130, h: 36, color: C.green});
    },
  },
  {
    titleHe: 'משנים שורה: מה חייבים לעשות?',
    durationSec: 30,
    captions: [
      {at: 0, he: 'יש executable ישן שחושב p*4 + 1. עכשיו משנים במקור את ה־4 ל־5.'},
      {at: 0.22, he: 'הקובץ הישן לא יודע על השינוי, ולכן עם p=6 הוא עדיין מדפיס 25.'},
      {at: 0.45, he: 'אצל המהדר: מנתחים שוב, ומייצרים קובץ הרצה חדש.'},
      {at: 0.66, he: 'רק עכשיו ההרצה נותנת 31.'},
      {at: 0.8, he: 'אצל המפרש פשוט מריצים שוב עם המקור החדש, והוא מנתח אותו בדרך.'},
    ],
    rules: [
      {at: 0.22, he: 'executable הוא תרגום של המקור כפי שהיה בזמן ההידור.'},
      {at: 0.5, he: 'Compiler: שינוי במקור → recompile → הרצה'},
      {at: 0.82, he: 'Interpreter: שינוי במקור → הרצה (הניתוח קורה בתוכה)'},
    ],
    checkpoint: {
      questionHe: 'שינו רק את הקלט של התוכנית, לא את הקוד. מה נדרש בגישת Compiler?',
      options: ['להדר מחדש', 'להריץ את אותו executable עם הקלט החדש', 'לנתח מחדש את המקור', 'להחליף Backend'],
      correct: 1,
      explainHe: 'הקלט אינו חלק מההידור, ולכן אותו קובץ הרצה מתאים לכל קלט.',
    },
    draw(ctx, t) {
      const edited = t > 0.1;
      box(ctx, 160, 50, edited ? 'q = p*5 + 1' : 'q = p*4 + 1', {w: 220, h: 48, color: edited ? C.amber : C.green, glow: t > 0.1 && t < 0.2, size: 20});
      text(ctx, 'Compiler', 90, 140, {color: C.pink, size: 20});
      const fresh = span(t, 0.46, 0.62);
      box(ctx, 420, 160, 'exe (p*4+1)', {w: 180, h: 56, color: C.dim, alpha: 1 - 0.7 * fresh});
      if (t > 0.22 && t < 0.45) {
        fly(ctx, [200, 160], [420, 160], span(t, 0.22, 0.3), 'p = 6', {w: 90, h: 34, color: C.blue});
      }
      fly(ctx, [420, 160], [800, 160], span(t, 0.3, 0.38), 'q = 25', {w: 130, color: C.red});
      text(ctx, 'ישן!', 910, 160, {color: C.red, size: 20, alpha: span(t, 0.38, 0.42)});
      if (t > 0.45 && t < 0.58) pulse(ctx, [[160, 80], [420, 250]], (t - 0.45) / 0.12, C.amber, 'recompile');
      box(ctx, 420, 250, 'exe (p*5+1)', {w: 180, h: 56, color: C.violet, glow: t < 0.7, alpha: fresh});
      fly(ctx, [200, 250], [320, 250], span(t, 0.66, 0.71), 'p = 6', {w: 90, h: 34, color: C.blue});
      fly(ctx, [420, 250], [800, 250], span(t, 0.71, 0.77), 'q = 31', {w: 130, color: C.green});
      line(ctx, [20, 300], [940, 300], {color: C.dim, dashed: true});
      text(ctx, 'Interpreter', 90, 360, {color: C.violet, size: 20});
      box(ctx, 420, 355, 'Interpreter', {w: 180, h: 56, color: C.violet});
      if (t > 0.8) {
        fly(ctx, [160, 50], [320, 355], span(t, 0.8, 0.88), 'p*5+1, p=6', {w: 150, h: 34, color: C.amber, size: 15});
        fly(ctx, [420, 355], [800, 355], span(t, 0.89, 0.96), 'q = 31', {w: 130, color: C.green});
      }
    },
  },
  {
    titleHe: 'מה ידוע בזמן הידור, ומה רק בזמן ריצה',
    durationSec: 28,
    captions: [
      {at: 0, he: 'בתוכנית כתוב y = 70 / d, כאשר d נקרא מהקלט.'},
      {at: 0.18, he: 'המהדר בודק תחביר וטיפוסים, הכול תקין. את הערך של d הוא לא יכול לדעת.'},
      {at: 0.4, he: 'ההידור מצליח ונוצר executable.'},
      {at: 0.55, he: 'בזמן הריצה מגיע הקלט d=0, ורק אז החלוקה נכשלת.'},
      {at: 0.78, he: 'גם המפרש מגלה זאת רק כשהוא מגיע לבצע את החלוקה עם הערך עצמו.'},
    ],
    rules: [
      {at: 0.2, he: 'Compile time: רק קוד המקור ידוע.'},
      {at: 0.55, he: 'Run time: קוד + ערכים. שגיאות תלויות־קלט מתגלות רק כאן.'},
    ],
    checkpoint: {
      questionHe: 'w = read();  r = v[w];  כאשר v מערך באורך 8. מה יקרה בהידור?',
      options: [
        'יצליח; חריגה אפשרית רק בריצה',
        'ייכשל בניתוח הסמנטי',
        'ייכשל בניתוח התחבירי',
        'המהדר יחליף את w באפס',
      ],
      correct: 0,
      explainHe: 'הטיפוסים והתחביר תקינים, והערך של w אינו ידוע בזמן הידור.',
    },
    draw(ctx, t) {
      line(ctx, [480, 20], [480, 390], {color: C.dim, dashed: true});
      text(ctx, 'Compile time', 240, 30, {color: C.violet, size: 20});
      text(ctx, 'Run time', 720, 30, {color: C.pink, size: 20});
      text(ctx, 'y = 70 / d', 240, 80, {size: 26});
      const checks = ['Lexical', 'Syntax', 'Semantic'];
      checks.forEach((n, i) => {
        const ok = t > 0.12 + i * 0.07;
        box(ctx, 90 + i * 150, 140, ok ? `${n} ✓` : n, {w: 140, color: ok ? C.green : C.dim, glow: ok && t < 0.19 + i * 0.07});
      });
      box(ctx, 240, 220, 'd = ???', {w: 140, h: 48, color: C.amber, alpha: span(t, 0.3, 0.36), size: 20});
      const born = span(t, 0.4, 0.5);
      fly(ctx, [240, 140], [240, 320], born, 'Executable', {w: 170, h: 54, color: C.violet, glow: true});
      fly(ctx, [240, 320], [620, 320], span(t, 0.5, 0.58), 'Executable', {w: 170, h: 54, color: C.violet});
      fly(ctx, [900, 80], [720, 120], span(t, 0.55, 0.62), 'd = 0', {w: 110, color: C.blue});
      fly(ctx, [720, 120], [720, 220], span(t, 0.63, 0.7), '70 / 0', {w: 130, h: 48, color: t > 0.7 ? C.red : C.amber});
      if (t > 0.7) text(ctx, 'Division by zero', 720 + shake(t, t < 0.76), 270, {color: C.red, size: 24});
      fly(ctx, [960, 370], [830, 370], span(t, 0.78, 0.86), 'Interpreter ✗', {w: 180, h: 44, color: C.red});
    },
  },
  {
    titleHe: 'מודולריות: למה להפריד Frontend מ־Backend',
    durationSec: 32,
    captions: [
      {at: 0, he: 'יש 3 שפות מקור ו־3 מכונות יעד. בלי ייצוג משותף צריך מתרגם לכל זוג.'},
      {at: 0.28, he: 'כלומר 9 מתרגמים שלמים.'},
      {at: 0.42, he: 'מכניסים באמצע Semantic Representation משותף, וכל החוטים עוברים דרכו.'},
      {at: 0.62, he: 'עכשיו כותבים 3 Frontends ועוד 3 Backends: ששה רכיבים בלבד.'},
      {at: 0.8, he: 'שפה רביעית? מוסיפים רק Frontend אחד, והיא רצה על כל המכונות.'},
    ],
    rules: [
      {at: 0.28, he: 'בלי IR: M × N מתרגמים'},
      {at: 0.62, he: 'עם ייצוג משותף: M frontends + N backends'},
      {at: 0.82, he: 'Reusable components: different front/back end combinations'},
    ],
    checkpoint: {
      questionHe: '5 שפות ו־4 מכונות, עם ייצוג משותף. מוסיפים מכונה חמישית. כמה רכיבים כותבים עכשיו בנוסף?',
      options: ['5', '4', '1', '20'],
      correct: 2,
      explainHe: 'רק Backend אחד למכונה החדשה. בלי ייצוג משותף היו נדרשים 5 מתרגמים, אחד לכל שפה.',
    },
    draw(ctx, t) {
      const mid = span(t, 0.42, 0.62);
      const extra = span(t, 0.8, 0.88);
      const ys = [70, 170, 270, 360];
      const src = ['C', 'Pascal', 'Java', 'ML'];
      const dst = ['IA32', 'ARM', 'SPARC'];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          const n = i * 3 + j;
          const k = span(t, 0.04 + n * 0.025, 0.08 + n * 0.025);
          ctx.save();
          ctx.globalAlpha = 1 - mid;
          if (mid < 1) line(ctx, [210, ys[i]!], [750, ys[j]!], {k, color: C.amber});
          ctx.restore();
        }
      }
      for (let i = 0; i < 4; i++) {
        const k = i === 3 ? extra : 1;
        if (mid > 0) {
          line(ctx, [210, ys[i]!], [405, 170], {k: mid * k, color: C.blue, width: 4});
          if (mid >= 1 && t < 0.99 && k >= 1) pulse(ctx, [[210, ys[i]!], [480, 170], [750, ys[i % 3]!]], (t * 6 + i * 0.25) % 1, C.green);
        }
        if (i < 3 && mid > 0) line(ctx, [555, 170], [750, ys[i]!], {k: mid, color: C.pink, width: 4});
        box(ctx, 140, ys[i]!, mid > 0.6 ? `FE ${src[i]}` : src[i]!, {w: 140, h: 46, color: i === 3 ? C.amber : C.blue, alpha: k});
        if (i < 3) box(ctx, 820, ys[i]!, mid > 0.6 ? `BE ${dst[i]}` : dst[i]!, {w: 140, h: 46, color: C.pink});
      }
      box(ctx, 480, 170, 'IR', {w: 150, h: 90, color: C.violet, glow: true, alpha: mid, size: 28});
      const count = t < 0.42 ? Math.min(9, Math.max(0, Math.floor((t - 0.04) / 0.025) + 1)) : t < 0.62 ? 9 : t < 0.84 ? 6 : 7;
      text(ctx, t < 0.62 ? `3 × 3 = ${count}` : t < 0.84 ? '3 + 3 = 6' : '4 + 3 = 7', 480, 30, {color: t < 0.62 ? C.amber : C.green, size: 28});
    },
  },
  {
    titleHe: 'למה זה חשוב, ולאן ממשיכים',
    durationSec: 26,
    captions: [
      {at: 0, he: 'למה ללמוד מהדרים? הם הגשר בין שפת התכנות לבין המכונה.'},
      {at: 0.18, he: 'בדרך לומדים פורמליזמים שימושיים: Regular expressions ו־Context-free grammars.'},
      {at: 0.42, he: 'וגם מבני נתונים, אלגוריתמים ועקרונות תכנון: הפשטה ומודולריות.'},
      {at: 0.68, he: 'התחנה הבאה בקורס: Lexical Analysis, ואחריה שאר התחנות לפי הסדר.'},
    ],
    rules: [
      {at: 0.1, he: 'Compiler = source language (high level) → target language (low level)'},
      {at: 0.45, he: 'Modular phases: reusable components, front/back end combinations'},
      {at: 0.7, he: 'Lexical → Syntax → Semantic → IR + Optimization → Code Generation'},
    ],
    checkpoint: {
      questionHe: 'איזה כלי מהקורס מתאר את המבנה של ביטויים מקוננים, ומשמש את המנתח התחבירי?',
      options: ['Regular expressions', 'Context-free grammars', 'Garbage Collection', 'Virtual Machines'],
      correct: 1,
      explainHe: 'הדקדוק E → E + T | T שראינו הוא Context-free grammar. Regular expressions משמשים בניתוח המילולי.',
    },
    draw(ctx, t) {
      box(ctx, 100, 130, 'Source', {w: 140, h: 54, color: C.blue});
      box(ctx, 860, 130, 'Target', {w: 140, h: 54, color: C.green});
      line(ctx, [175, 130], [785, 130], {k: span(t, 0.02, 0.14), arrow: true, color: C.violet, width: 6});
      text(ctx, 'Programming Languages', 110, 180, {color: C.dim, size: 14});
      text(ctx, 'System Architecture', 850, 180, {color: C.dim, size: 14});
      const skills = ['Regular expressions', 'Context-free grammars', 'Data structures', 'Algorithms', 'Abstractions', 'Modularity'];
      skills.forEach((n, i) => {
        const a = 0.18 + i * 0.07;
        const k = span(t, a, a + 0.07);
        fly(ctx, [480, 130], [170 + (i % 3) * 310, 45 + Math.floor(i / 3) * 175], k, n, {w: 260, h: 40, color: i < 2 ? C.amber : C.violet});
      });
      const stages = ['Lexical', 'Syntax', 'Semantic', 'IR + Opt.', 'Code Gen.'];
      const cur = stepAt(t, 5, 0.68, 0.92);
      const next = span(t, 0.92, 0.98);
      stages.forEach((n, i) => {
        const on = next > 0 ? i === 0 : i === cur;
        box(ctx, 130 + i * 175, 310, n, {w: 155, h: 48, color: on ? C.amber : C.blue, glow: on, alpha: span(t, 0.66 + i * 0.02, 0.7 + i * 0.02)});
      });
      line(ctx, [130, 385], [130, 340], {k: next, arrow: true, color: C.amber, width: 4});
    },
  },
];

export const LESSONS: RoomLessons = {
  '00-intro.pipeline-and-errors': pipeline,
  '00-intro.compiler-vs-interpreter': versus,
};
