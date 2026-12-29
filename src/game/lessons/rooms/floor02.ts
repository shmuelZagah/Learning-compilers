import {C, box, code, line, mix, pulse, shake, span, stack, state, stepAt, table, text} from '../kit';
import type {Ctx, MotionScene, Pt, RoomLessons} from '../kit';

/* ---------- local helpers ---------- */

type Node = {l: string; x: number; y: number; p?: number | number[]; at?: number; c?: string; w?: number};

/** Explicitly placed tree; every node flies out of its parent at its `at` time. */
function nodes(ctx: Ctx, list: Node[], t: number, o: {dx?: number; dy?: number; alpha?: number; h?: number} = {}) {
  const {dx = 0, dy = 0, alpha = 1, h = 30} = o;
  const posOf = (i: number): Pt => [list[i]!.x + dx, list[i]!.y + dy];
  const kOf = (n: Node) => (n.at === undefined ? 1 : span(t, n.at, n.at + 0.06));
  list.forEach((n, i) => {
    const ps = n.p === undefined ? [] : ([] as number[]).concat(n.p);
    for (const p of ps) {
      ctx.save();
      ctx.globalAlpha *= alpha;
      line(ctx, posOf(p), posOf(i), {k: kOf(n)});
      ctx.restore();
    }
  });
  list.forEach((n, i) => {
    const k = kOf(n);
    const first = n.p === undefined ? i : ([] as number[]).concat(n.p)[0]!;
    const [px, py] = posOf(first);
    const [x, y] = posOf(i);
    box(ctx, mix(px, x, k), mix(py, y, k), n.l, {w: n.w ?? 44, h, color: n.c ?? C.blue, alpha: k * alpha, size: 16});
  });
}

/** Input tape; `pos` is the lookahead index (may be fractional while moving). */
function tape(ctx: Ctx, toks: string[], x: number, y: number, pos: number, cw = 56, label = 'lookahead') {
  toks.forEach((tk, i) => {
    const done = i < Math.round(pos);
    box(ctx, x + i * cw, y, tk, {w: cw - 6, h: 32, color: done ? C.dim : C.blue, alpha: done ? 0.4 : 1, size: 16});
  });
  const px = x + pos * cw;
  line(ctx, [px, y + 46], [px, y + 20], {arrow: true, color: C.amber, width: 3});
  text(ctx, label, px, y + 58, {color: C.amber, size: 14});
}

type Step = {line: number; stack: string[]; pos: number; say?: string; color?: string};

/** Runs code step by step: highlighted line, call stack, input pointer. */
function trace(ctx: Ctx, t: number, lines: string[], toks: string[], steps: Step[], o: {codeW?: number; size?: number; lineH?: number} = {}) {
  const i = Math.max(0, stepAt(t, steps.length, 0.04, 0.94));
  const s = steps[i]!;
  const prev = steps[Math.max(0, i - 1)]!;
  const local = span(t, 0.04 + (i * 0.9) / steps.length, 0.04 + ((i + 0.5) * 0.9) / steps.length);
  const codeW = o.codeW ?? 470;
  code(ctx, 20, 14, lines, {w: codeW, size: o.size ?? 15, lineH: o.lineH ?? 24, active: s.line});
  const cx = codeW + 40;
  const cw = Math.min(56, (930 - cx) / toks.length);
  tape(ctx, toks, cx + cw / 2, 40, mix(prev.pos, s.pos, local), cw);
  stack(
    ctx,
    cx + 110,
    356,
    s.stack.map((l, k) => ({label: l, color: k === s.stack.length - 1 ? C.amber : C.blue, dy: k >= prev.stack.length ? (local - 1) * 40 : 0})),
    {w: 150, h: 30, title: 'Call Stack'},
  );
  if (s.say) box(ctx, 845, 240, s.say, {w: 190, h: 44, color: s.color ?? C.green, size: 16});
}

type Form = {s: string; rule?: string};

/** Derivation that grows one sentential form at a time. */
function derivation(ctx: Ctx, forms: Form[], t: number, x: number, y: number, o: {gap?: number; a?: number; b?: number; size?: number; ruleX?: number} = {}) {
  const {gap = 34, a = 0.05, b = 0.9, size = 18, ruleX = x + 300} = o;
  const cur = stepAt(t, forms.length, a, b);
  forms.forEach((f, i) => {
    if (i > cur) return;
    const k = span(t, a + (i * (b - a)) / forms.length, a + ((i + 0.5) * (b - a)) / forms.length);
    const yy = y + i * gap - (1 - k) * 14;
    text(ctx, (i ? '⇒ ' : '   ') + f.s, x, yy, {align: 'left', size, color: i === cur ? C.amber : C.text, alpha: k});
    if (f.rule) text(ctx, f.rule, ruleX, yy, {align: 'left', size: 15, color: i === cur ? C.green : C.dim, alpha: k});
  });
}

const fade = (t: number, at: number) => span(t, at, at + 0.06);

/* ---------- room 1: CFG, derivations, parse tree, AST ---------- */

const tokensToTree: MotionScene = {
  titleHe: 'מהו Parsing: מ-Tokens לעץ',
  durationSec: 22,
  captions: [
    {at: 0, he: 'ה-Lexer סיים. יש לנו רצף Tokens שטוח, בלי שום מבנה.'},
    {at: 0.25, he: 'ה-Parser בודק אם הרצף הוא תוכנית חוקית בשפה.'},
    {at: 0.5, he: 'ואם כן, הוא בונה ייצוג היררכי: עץ תחביר.'},
    {at: 0.78, he: 'ואם לא, הוא מדווח על שגיאה: מה קרה ואיפה.'},
  ],
  rules: [
    {at: 0.25, he: 'מטרה 1: להחליט אם רצף ה-Tokens הוא תוכנית חוקית'},
    {at: 0.5, he: 'מטרה 2: לבנות ייצוג מובנה של הקלט (Syntax Tree)'},
    {at: 0.78, he: 'מטרה 3: זיהוי שגיאות ודיווח עליהן'},
  ],
  checkpoint: {
    questionHe: 'הקלט x = * 3 עבר את ה-Lexer בהצלחה. איזה שלב ידחה אותו?',
    options: ['ה-Lexer, כי * אינו Token', 'ה-Parser, כי הרצף אינו תוכנית חוקית', 'אף שלב, הקלט תקין'],
    correct: 1,
    explainHe: 'כל אחד מהסימנים הוא Token חוקי. הבעיה היא בסדר שלהם, וזה תפקידו של ה-Parser.',
  },
  draw: (ctx, t) => {
    const toks = ['b', '*', 'b', '-', 'c'];
    const tree: Node[] = [
      {l: 'E', x: 480, y: 70},
      {l: 'E', x: 350, y: 140, p: 0},
      {l: '-', x: 560, y: 140, p: 0, c: C.violet},
      {l: 'T', x: 660, y: 140, p: 0},
      {l: 'T', x: 250, y: 210, p: 1},
      {l: '*', x: 360, y: 210, p: 1, c: C.violet},
      {l: 'F', x: 460, y: 210, p: 1},
    ].map((n, i) => ({...n, at: 0.48 + i * 0.03}));
    const leafX = [250, 360, 460, 560, 660];
    toks.forEach((tk, i) => {
      const inK = span(t, 0.02 + i * 0.04, 0.14 + i * 0.04);
      const down = span(t, 0.4, 0.52);
      box(ctx, mix(1000, 250 + i * 103, inK) * (1 - down) + leafX[i]! * down, mix(60, 330, down), tk, {w: 50, color: C.green});
    });
    if (t > 0.48) {
      nodes(ctx, tree, t);
      const k = fade(t, 0.68);
      [[4, 0], [6, 2], [3, 4]].forEach(([n, l]) => line(ctx, [tree[n!]!.x, tree[n!]!.y + 15], [leafX[l!]!, 312], {k}));
      line(ctx, [360, 225], [360, 312], {k});
      line(ctx, [560, 155], [560, 312], {k});
    }
    const scan = span(t, 0.22, 0.4);
    if (t > 0.22 && t < 0.44) pulse(ctx, [[230, 280], [690, 280]], scan, C.amber, 'check');
    box(ctx, 110, 60, 'Lexer', {w: 110, color: C.dim});
    box(ctx, 850, 200, 'Syntax Tree', {w: 150, color: C.amber, alpha: fade(t, 0.55), glow: true});
    box(ctx, 110, 370, 'x = * 3', {w: 130, color: C.red, alpha: fade(t, 0.78)});
    text(ctx, 'syntax error', 260, 370, {color: C.red, alpha: fade(t, 0.84)});
  },
};

const regexLimit: MotionScene = {
  titleHe: 'למה Regular Expressions לא מספיקים',
  durationSec: 24,
  captions: [
    {at: 0, he: 'ניקח את שפת הסוגריים המאוזנים. האם אוטומט סופי יכול לזהות אותה?'},
    {at: 0.22, he: 'כל סוגר פותח מעביר אותנו למצב הבא: ככה האוטומט סופר.'},
    {at: 0.5, he: 'אבל מספר המצבים קבוע. בעומק 4 כבר אין לאן להתקדם.'},
    {at: 0.75, he: 'לכל אוטומט סופי יש קלט עמוק יותר ממנו. צריך כלי חזק יותר.'},
  ],
  rules: [
    {at: 0.22, he: 'L = סוגריים מאוזנים מעל Σ = { ( , ) }'},
    {at: 0.5, he: 'ל-DFA מספר מצבים סופי, ולכן אין לו מונה בלתי מוגבל'},
    {at: 0.75, he: 'L אינה שפה רגולרית. Regex לא יכול לתאר אותה'},
  ],
  checkpoint: {
    questionHe: 'איזו מהשפות הבאות כן ניתנת לתיאור ב-Regular Expression?',
    options: ['a^n b^n לכל n', 'רצף כלשהו של () אחד אחרי השני, בלי קינון', 'ביטויים עם סוגריים בעומק כלשהו'],
    correct: 1,
    explainHe: 'זהו פשוט (())* ללא צורך לספור: אין קינון. שתי האחרות דורשות לזכור מספר לא חסום.',
  },
  draw: (ctx, t) => {
    const toks = ['(', '(', '(', '(', ')', ')', ')', ')'];
    const depth = [0, 1, 2, 3, 3];
    const p = Math.min(4, Math.max(0, ((t - 0.15) / 0.55) * 4));
    tape(ctx, toks, 270, 50, p, 58, 'read');
    const xs = [200, 360, 520, 680];
    const cur = depth[Math.floor(p)]!;
    xs.forEach((x, i) => {
      if (i) {
        line(ctx, [xs[i - 1]! + 28, 215], [x - 28, 215], {arrow: true, bend: -30, label: '('});
        line(ctx, [x - 28, 230], [xs[i - 1]! + 28, 230], {arrow: true, bend: -30, color: C.dim});
        text(ctx, ')', (x + xs[i - 1]!) / 2, 263, {size: 16, color: C.dim});
      }
      state(ctx, [x, 222], `q${i}`, {active: i === cur && p < 3.99, accept: i === 0});
    });
    const fail = fade(t, 0.7);
    box(ctx, 840 + shake(t, t > 0.7 && t < 0.8), 222, '?', {w: 60, h: 60, color: C.red, alpha: fail, size: 30});
    line(ctx, [708, 222], [806, 222], {arrow: true, color: C.red, dashed: true, k: fail});
    text(ctx, 'עומק 4: אין מצב פנוי', 830, 290, {color: C.red, alpha: fail});
    text(ctx, 'המצב = כמה סוגריים פתוחים', 440, 340, {color: C.amber, alpha: fade(t, 0.3)});
  },
};

const cfgDef: MotionScene = {
  titleHe: 'CFG: ארבעת הרכיבים, ו-Derivation',
  durationSec: 28,
  captions: [
    {at: 0, he: 'Context Free Grammar היא רביעייה: V, T, P, S.'},
    {at: 0.3, he: 'גזירה היא החלפה של Non-terminal באגף הימני של אחד הכללים שלו.'},
    {at: 0.55, he: 'כל שורה באמצע, שעוד יש בה משתנים, נקראת Sentential Form.'},
    {at: 0.8, he: 'כשנשארו רק טרמינלים קיבלנו מילה. כל המילים האפשריות הן השפה.'},
  ],
  rules: [
    {at: 0, he: 'G = ⟨V, T, P, S⟩. V: Non-terminals. T: Terminals (Tokens)'},
    {at: 0.15, he: 'P: כללי גזירה מהצורה V → (T ∪ V)*. S ∈ V: סמל התחלה'},
    {at: 0.55, he: 'Sentential Form: תוצאת גזירה חלקית, עשויה להכיל Non-terminals'},
    {at: 0.8, he: 'L(G): כל מחרוזות הטרמינלים שאפשר לגזור מ-S'},
  ],
  checkpoint: {
    questionHe: 'בדקדוק S → aKc , K → b | bK. איזו מחרוזת היא Sentential Form אבל לא מילה בשפה?',
    options: ['abbbbc', 'abbKc', 'aKbc'],
    correct: 1,
    explainHe: 'abbKc מתקבלת באמצע גזירה ויש בה K. abbbbc היא מילה, ואת aKbc אי אפשר לגזור בכלל.',
  },
  draw: (ctx, t) => {
    const parts = [
      ['V', '{ S, K }'],
      ['T', '{ a, b, c }'],
      ['P', 'S → aKc'],
      ['', 'K → b'],
      ['', 'K → bK'],
      ['S', 'start: S'],
    ];
    parts.forEach(([k, v], i) => {
      const a = span(t, 0.02 + i * 0.04, 0.1 + i * 0.04);
      if (k) box(ctx, mix(-60, 50, a), 50 + i * 55, k, {w: 44, color: C.violet, alpha: a});
      box(ctx, mix(-60, 170, a), 50 + i * 55, v!, {w: 170, alpha: a});
    });
    const forms = [{s: 'S'}, {s: 'aKc', rule: 'S → aKc'}, {s: 'abKc', rule: 'K → bK'}, {s: 'abbKc', rule: 'K → bK'}, {s: 'abbbKc', rule: 'K → bK'}, {s: 'abbbbc', rule: 'K → b'}];
    derivation(ctx, forms, t, 360, 50, {gap: 55, a: 0.3, b: 0.85, size: 24, ruleX: 540});
    box(ctx, 820, 325, 'abbbbc ∈ L(G)', {w: 200, color: C.green, alpha: fade(t, 0.83), glow: true});
    text(ctx, 'Sentential Forms', 820, 160, {color: C.amber, alpha: fade(t, 0.55)});
    line(ctx, [720, 105], [720, 270], {color: C.amber, k: fade(t, 0.55)});
  },
};

const parensCfg: MotionScene = {
  titleHe: 'CFG מתאר מה ש-Regex לא יכול',
  durationSec: 28,
  captions: [
    {at: 0, he: 'שלושה כללים מספיקים לכל הסוגריים המאוזנים: ריק, עטיפה, ושרשור.'},
    {at: 0.25, he: 'נגזור את ()(()). קודם מפצלים לשני חלקים.'},
    {at: 0.45, he: 'בכל צעד מחליפים את ה-S השמאלי ביותר.'},
    {at: 0.75, he: 'הרקורסיה S → (S) היא ה"זיכרון": כל פתיחה מביאה איתה את הסגירה.'},
  ],
  rules: [
    {at: 0, he: 'S → ε | ( S ) | S S'},
    {at: 0.75, he: 'CFG חזק יותר מ-Regular Expression: כלל רקורסיבי יכול לקנן בלי גבול'},
  ],
  checkpoint: {
    questionHe: 'כמה פעמים מפעילים את הכלל S → ( S ) בגזירה של (()())?',
    options: ['2', '3', '4'],
    correct: 1,
    explainHe: 'פעם לכל זוג סוגריים. במחרוזת (()()) יש 3 זוגות.',
  },
  draw: (ctx, t) => {
    const forms = [
      {s: 'S'},
      {s: 'S S', rule: 'S → S S'},
      {s: '( S ) S', rule: 'S → ( S )'},
      {s: '( ) S', rule: 'S → ε'},
      {s: '( ) ( S )', rule: 'S → ( S )'},
      {s: '( ) ( ( S ) )', rule: 'S → ( S )'},
      {s: '( ) ( ( ) )', rule: 'S → ε'},
    ];
    derivation(ctx, forms, t, 40, 40, {gap: 52, a: 0.1, b: 0.9, size: 22, ruleX: 270});
    const at = (i: number) => 0.1 + (i * 0.8) / 7;
    nodes(
      ctx,
      [
        {l: 'S', x: 660, y: 50},
        {l: 'S', x: 540, y: 130, p: 0, at: at(1)},
        {l: 'S', x: 800, y: 130, p: 0, at: at(1)},
        {l: '(', x: 470, y: 210, p: 1, at: at(2), c: C.green},
        {l: 'S', x: 540, y: 210, p: 1, at: at(2)},
        {l: ')', x: 610, y: 210, p: 1, at: at(2), c: C.green},
        {l: 'ε', x: 540, y: 290, p: 4, at: at(3), c: C.dim},
        {l: '(', x: 710, y: 210, p: 2, at: at(4), c: C.green},
        {l: 'S', x: 800, y: 210, p: 2, at: at(4)},
        {l: ')', x: 890, y: 210, p: 2, at: at(4), c: C.green},
        {l: '(', x: 740, y: 290, p: 8, at: at(5), c: C.green},
        {l: 'S', x: 800, y: 290, p: 8, at: at(5)},
        {l: ')', x: 860, y: 290, p: 8, at: at(5), c: C.green},
        {l: 'ε', x: 800, y: 365, p: 11, at: at(6), c: C.dim},
      ],
      t,
    );
  },
};

const leftmost: MotionScene = {
  titleHe: 'Leftmost מול Rightmost Derivation',
  durationSec: 30,
  captions: [
    {at: 0, he: 'דקדוק של פקודות: רצף, השמה וביטויים. הקלט: a := b ; c := d * e'},
    {at: 0.12, he: 'משמאל, Leftmost: תמיד פורשים את ה-Non-terminal השמאלי ביותר.'},
    {at: 0.5, he: 'מימין, Rightmost: תמיד את ה-Non-terminal הימני ביותר.'},
    {at: 0.82, he: 'סדר שונה, אבל אותם כללים ואותה מילה. מנתח Top-down בונה Leftmost.'},
  ],
  rules: [
    {at: 0, he: 'S → S ; S | id := E     E → id | num | E + E | E * E | ( E )'},
    {at: 0.12, he: 'Leftmost Derivation: בכל צעד מחליפים את המשתנה השמאלי ביותר'},
    {at: 0.82, he: 'Top-down בונה גזירה שמאלית. Bottom-up בונה גזירה ימנית (בסדר הפוך)'},
  ],
  checkpoint: {
    questionHe: 'ב-Leftmost Derivation הגענו ל- id := E + E ; S. מה השורה הבאה האפשרית?',
    options: ['id := E + E ; id := E', 'id := id + E ; S', 'id := E + id ; S'],
    correct: 1,
    explainHe: 'המשתנה השמאלי ביותר הוא ה-E הראשון. רק אותו מותר להחליף עכשיו.',
  },
  draw: (ctx, t) => {
    text(ctx, 'Leftmost', 200, 22, {color: C.blue});
    text(ctx, 'Rightmost', 700, 22, {color: C.violet});
    line(ctx, [480, 10], [480, 390]);
    const L = ['S', 'S ; S', 'id := E ; S', 'id := id ; S', 'id := id ; id := E', 'id := id ; id := E * E', 'id := id ; id := id * E', 'id := id ; id := id * id'];
    const R = ['S', 'S ; S', 'S ; id := E', 'S ; id := E * E', 'S ; id := E * id', 'S ; id := id * id', 'id := E ; id := id * id', 'id := id ; id := id * id'];
    derivation(ctx, L.map((s) => ({s})), t, 60, 58, {gap: 45, a: 0.1, b: 0.5});
    derivation(ctx, R.map((s) => ({s})), t, 560, 58, {gap: 45, a: 0.5, b: 0.86});
  },
};

const parseTree: MotionScene = {
  titleHe: 'Parse Tree: הגזירה הופכת לעץ',
  durationSec: 30,
  captions: [
    {at: 0, he: 'כל צעד בגזירה מוסיף לעץ ילדים: סמלי האגף הימני, לפי הסדר.'},
    {at: 0.3, he: 'צמתים פנימיים הם Non-terminals. העלים הם טרמינלים.'},
    {at: 0.65, he: 'קוראים את העלים משמאל לימין ומקבלים בדיוק את הקלט.'},
    {at: 0.82, he: 'העץ לא זוכר באיזה סדר פרשנו. Leftmost ו-Rightmost נותנות אותו עץ.'},
  ],
  rules: [
    {at: 0, he: 'Parse Tree (= Syntax Tree / Derivation Tree): שורש S'},
    {at: 0.3, he: 'כלל N → X1…Xk יוצר לצומת N בדיוק k ילדים, לפי הסדר'},
    {at: 0.65, he: 'העלים משמאל לימין = המילה (yield)'},
    {at: 0.82, he: 'גובה העץ = מספר הקשתות בדרך הארוכה מהשורש לעלה'},
  ],
  checkpoint: {
    questionHe: 'בעץ שנבנה עבור a := b ; c := d * e, מה גובה העץ (בקשתות)?',
    options: ['3', '4', '5'],
    correct: 1,
    explainHe: 'המסלול הארוך: S → S → E → E → id, כלומר 4 קשתות (5 צמתים).',
  },
  draw: (ctx, t) => {
    const at = (i: number) => 0.05 + i * 0.085;
    const list: Node[] = [
      {l: 'S', x: 480, y: 30},
      {l: 'S', x: 220, y: 105, p: 0, at: at(0)},
      {l: ';', x: 430, y: 105, p: 0, at: at(0), c: C.green},
      {l: 'S', x: 650, y: 105, p: 0, at: at(0)},
      {l: 'id', x: 110, y: 180, p: 1, at: at(1), c: C.green},
      {l: ':=', x: 220, y: 180, p: 1, at: at(1), c: C.green},
      {l: 'E', x: 330, y: 180, p: 1, at: at(1)},
      {l: 'id', x: 330, y: 255, p: 6, at: at(2), c: C.green},
      {l: 'id', x: 540, y: 180, p: 3, at: at(3), c: C.green},
      {l: ':=', x: 650, y: 180, p: 3, at: at(3), c: C.green},
      {l: 'E', x: 760, y: 180, p: 3, at: at(3)},
      {l: 'E', x: 670, y: 255, p: 10, at: at(4)},
      {l: '*', x: 760, y: 255, p: 10, at: at(4), c: C.green},
      {l: 'E', x: 850, y: 255, p: 10, at: at(4)},
      {l: 'id', x: 670, y: 325, p: 11, at: at(5), c: C.green},
      {l: 'id', x: 850, y: 325, p: 13, at: at(6), c: C.green},
    ];
    nodes(ctx, list, t);
    const leaves = [4, 5, 7, 2, 8, 9, 14, 12, 15];
    const words = ['a', ':=', 'b', ';', 'c', ':=', 'd', '*', 'e'];
    leaves.forEach((n, i) => {
      const k = span(t, 0.65 + i * 0.017, 0.7 + i * 0.017);
      box(ctx, mix(list[n]!.x, 180 + i * 75, k), mix(list[n]!.y, 375, k), words[i]!, {w: 50, h: 30, color: C.amber, alpha: k});
    });
  },
};

const ambiguity: MotionScene = {
  titleHe: 'Ambiguity: שני עצים לאותה מילה',
  durationSec: 30,
  captions: [
    {at: 0, he: 'אותו קלט, a := b * c + d, ואותו דקדוק. איזה כלל לבחור ל-E הראשון?'},
    {at: 0.2, he: 'אפשרות אחת: החיבור בשורש, והכפל מתחתיו.'},
    {at: 0.45, he: 'אפשרות שנייה: הכפל בשורש, והחיבור מתחתיו. גם זו גזירה חוקית!'},
    {at: 0.72, he: 'נציב b=2, c=3, d=4: העצים נותנים תוצאות שונות. זו בעיה אמיתית.'},
  ],
  rules: [
    {at: 0.45, he: 'G עמום אם קיימת מילה עם שני Parse Trees שונים לפחות'},
    {at: 0.55, he: 'באופן שקול: שתי Leftmost Derivations שונות לאותה מילה'},
    {at: 0.72, he: 'עמימות = שתי משמעויות אפשריות לאותה תוכנית'},
  ],
  checkpoint: {
    questionHe: 'בדקדוק E → E - E | id, כמה Parse Trees שונים יש ל- id - id - id - id?',
    options: ['2', '3', '5'],
    correct: 2,
    explainHe: 'כל דרך לשים סוגריים היא עץ: ל-4 אופרנדים יש 5 (למשל ((a-b)-c)-d ו-(a-b)-(c-d)).',
  },
  draw: (ctx, t) => {
    const tree = (rootOp: string, lowOp: string, left: boolean, base: number): Node[] => {
      const side = left ? -1 : 1;
      return [
        {l: 'E', x: 0, y: 60},
        {l: 'E', x: side * 90, y: 140, p: 0, at: base},
        {l: rootOp, x: 0, y: 140, p: 0, at: base, c: C.violet},
        {l: 'E', x: -side * 90, y: 140, p: 0, at: base},
        {l: 'E', x: side * 90 - 65, y: 220, p: 1, at: base + 0.08},
        {l: lowOp, x: side * 90, y: 220, p: 1, at: base + 0.08, c: C.violet},
        {l: 'E', x: side * 90 + 65, y: 220, p: 1, at: base + 0.08},
        {l: left ? 'b' : 'c', x: side * 90 - 65, y: 290, p: 4, at: base + 0.14, c: C.green},
        {l: left ? 'c' : 'd', x: side * 90 + 65, y: 290, p: 6, at: base + 0.14, c: C.green},
        {l: left ? 'd' : 'b', x: -side * 90, y: 290, p: 3, at: base + 0.14, c: C.green},
      ];
    };
    nodes(ctx, tree('+', '*', true, 0.16), t, {dx: 250});
    nodes(ctx, tree('*', '+', false, 0.44), t, {dx: 710, alpha: fade(t, 0.4)});
    text(ctx, '(b * c) + d', 250, 25, {size: 20, alpha: fade(t, 0.25)});
    text(ctx, 'b * (c + d)', 710, 25, {size: 20, alpha: fade(t, 0.52)});
    const v = fade(t, 0.75);
    box(ctx, 250, mix(290, 355, v), '(2*3)+4 = 10', {w: 190, color: C.amber, alpha: v});
    box(ctx, 710, mix(290, 355, v), '2*(3+4) = 14', {w: 190, color: C.red, alpha: v});
    text(ctx, '≠', 480, 355, {size: 40, color: C.red, alpha: fade(t, 0.85)});
  },
};

const ambiguityParens: MotionScene = {
  titleHe: 'עמימות גם בלי ערכים: S → SS',
  durationSec: 24,
  captions: [
    {at: 0, he: 'נחזור לדקדוק הסוגריים. נבדוק את המילה ()()().'},
    {at: 0.15, he: 'אפשר לפצל קודם אחרי הזוג הראשון.'},
    {at: 0.45, he: 'ואפשר לפצל קודם אחרי הזוג השני. עץ אחר!'},
    {at: 0.72, he: 'ואפילו למילה () יש עצים נוספים: S ⇒ SS ואחד מהם נעלם ל-ε.'},
  ],
  rules: [
    {at: 0.45, he: 'עמימות היא תכונה של הדקדוק: די במילה אחת עם שני עצים'},
    {at: 0.72, he: 'S → S S יחד עם S → ε נותן אינסוף עצים לאותה מילה'},
  ],
  checkpoint: {
    questionHe: 'איך מוכיחים שדקדוק הוא Ambiguous?',
    options: ['מראים מילה אחת עם שני Parse Trees שונים', 'מראים שיש לו כלל ε', 'מראים Leftmost ו-Rightmost לאותה מילה'],
    correct: 0,
    explainHe: 'לכל עץ יש גם Leftmost וגם Rightmost, לכן זה לא מוכיח כלום. צריך שני עצים שונים.',
  },
  draw: (ctx, t) => {
    const make = (leftSplit: boolean, at: number): Node[] => {
      const s = leftSplit ? 1 : -1;
      return [
        {l: 'S', x: 0, y: 50},
        {l: '()', x: -s * 110, y: 140, p: 0, at, c: C.green},
        {l: 'S', x: s * 60, y: 140, p: 0, at},
        {l: '()', x: s * 60 - 60, y: 230, p: 2, at: at + 0.1, c: C.green},
        {l: '()', x: s * 60 + 60, y: 230, p: 2, at: at + 0.1, c: C.green},
      ];
    };
    nodes(ctx, make(true, 0.15), t, {dx: 180});
    nodes(ctx, make(false, 0.45), t, {dx: 500, alpha: fade(t, 0.4)});
    text(ctx, '()  |  ()()', 180, 285, {alpha: fade(t, 0.3), color: C.amber});
    text(ctx, '()()  |  ()', 500, 285, {alpha: fade(t, 0.6), color: C.amber});
    nodes(
      ctx,
      [
        {l: 'S', x: 810, y: 90, at: 0.7},
        {l: 'S', x: 750, y: 180, p: 0, at: 0.76},
        {l: 'S', x: 870, y: 180, p: 0, at: 0.76},
        {l: '()', x: 750, y: 270, p: 1, at: 0.82, c: C.green},
        {l: 'ε', x: 870, y: 270, p: 2, at: 0.82, c: C.dim},
      ],
      t,
    );
    text(ctx, '() ...', 810, 330, {alpha: fade(t, 0.85), color: C.red});
  },
};

const layers: MotionScene = {
  titleHe: 'פתרון עמימות: רמות קדימות ואסוציאטיביות',
  durationSec: 30,
  captions: [
    {at: 0, he: 'אפשר לכתוב דקדוק אחר לאותה שפה, עם רמה נפרדת לכל דרגת קדימות.'},
    {at: 0.22, he: 'E מטפל בחיבור וחיסור, T בכפל, ו-F באטומים ובסוגריים.'},
    {at: 0.45, he: 'עבור 8 - 2 * 3 אין בחירה: הכפל חייב לשבת מתחת לחיסור.'},
    {at: 0.75, he: 'E → E - T הוא רקורסיבי שמאלית, ולכן 8 - 2 - 1 מתקבץ משמאל.'},
  ],
  rules: [
    {at: 0, he: 'E → E - T | T     T → T * F | F     F → num | ( E )'},
    {at: 0.45, he: 'אופרטור ברמה נמוכה יותר בעץ = קדימות גבוהה יותר'},
    {at: 0.75, he: 'רקורסיה שמאלית → Left Associative. רקורסיה ימנית → Right Associative'},
    {at: 0.88, he: 'סוגריים: F → ( E ) מחזיר אותנו לרמה העליונה'},
  ],
  checkpoint: {
    questionHe: 'בדקדוק P → F ^ P | F, איך מקובץ 2 ^ 3 ^ 2?',
    options: ['(2 ^ 3) ^ 2', '2 ^ (3 ^ 2)', 'שני הקיבוצים אפשריים'],
    correct: 1,
    explainHe: 'הרקורסיה ימנית: כל מה שאחרי ה-^ הראשון הוא P אחד. לכן הקיבוץ מימין.',
  },
  draw: (ctx, t) => {
    ['E', 'T', 'F'].forEach((n, i) => {
      const k = span(t, 0.05 + i * 0.08, 0.15 + i * 0.08);
      box(ctx, mix(-80, 90, k), 80 + i * 100, n, {w: 60, color: C.violet, alpha: k, glow: true});
      text(ctx, ['+ -', '*', '( ) num'][i]!, 90, 112 + i * 100, {size: 16, color: C.green, alpha: k});
      if (i) line(ctx, [90, 40 + i * 100 - 0], [90, 58 + i * 100], {arrow: true, k});
    });
    nodes(
      ctx,
      [
        {l: 'E', x: 380, y: 40, at: 0.4},
        {l: 'E', x: 270, y: 110, p: 0, at: 0.45},
        {l: '-', x: 380, y: 110, p: 0, at: 0.45, c: C.violet},
        {l: 'T', x: 490, y: 110, p: 0, at: 0.45},
        {l: '8', x: 270, y: 185, p: 1, at: 0.52, c: C.green},
        {l: 'T', x: 420, y: 185, p: 3, at: 0.56},
        {l: '*', x: 490, y: 185, p: 3, at: 0.56, c: C.violet},
        {l: 'F', x: 560, y: 185, p: 3, at: 0.56},
        {l: '2', x: 420, y: 260, p: 5, at: 0.63, c: C.green},
        {l: '3', x: 560, y: 260, p: 7, at: 0.63, c: C.green},
      ],
      t,
    );
    text(ctx, '8 - (2 * 3) = 2', 420, 330, {color: C.amber, alpha: fade(t, 0.68)});
    nodes(
      ctx,
      [
        {l: '-', x: 800, y: 110, at: 0.76, c: C.violet},
        {l: '-', x: 730, y: 190, p: 0, at: 0.8, c: C.violet},
        {l: '1', x: 870, y: 190, p: 0, at: 0.8, c: C.green},
        {l: '8', x: 690, y: 270, p: 1, at: 0.84, c: C.green},
        {l: '2', x: 770, y: 270, p: 1, at: 0.84, c: C.green},
      ],
      t,
    );
    text(ctx, '(8 - 2) - 1 = 5', 800, 330, {color: C.amber, alpha: fade(t, 0.88)});
  },
};

const astScene: MotionScene = {
  titleHe: 'מ-Parse Tree ל-AST',
  durationSec: 30,
  captions: [
    {at: 0, he: 'זה ה-Parse Tree של (a - 7) * b. הוא שומר כל פרט דקדוקי.'},
    {at: 0.3, he: 'הסוגריים כבר לא נחוצים: מבנה העץ עצמו שומר את הקיבוץ.'},
    {at: 0.5, he: 'גם שרשראות כמו E → T → F לא מוסיפות משמעות. הן נמחקות.'},
    {at: 0.72, he: 'האופרטורים עולים להיות צמתים פנימיים, והאופרנדים הם העלים. זה ה-AST.'},
  ],
  rules: [
    {at: 0, he: 'Parse Tree: משקף בדיוק את כללי הגזירה שהופעלו'},
    {at: 0.5, he: 'AST: עץ מקוצר. בלי סוגריים, פיסוק וצמתי ביניים'},
    {at: 0.72, he: 'ב-AST: אופרטורים = צמתים פנימיים, אופרנדים = עלים'},
  ],
  checkpoint: {
    questionHe: 'כמה צמתים יש ב-AST של ((x)) + (y * z)?',
    options: ['5', '7', '11'],
    correct: 0,
    explainHe: 'הצמתים: +, x, *, y, z. כל הסוגריים, גם הכפולים, נעלמים.',
  },
  draw: (ctx, t) => {
    // [label, x, y, parent, astX, astY]; a missing AST position means the node is dropped
    const n: [string, number, number, number, number?, number?][] = [
      ['E', 480, 24, -1],
      ['T', 480, 74, 0],
      ['T', 320, 124, 1],
      ['*', 480, 124, 1, 480, 100],
      ['F', 640, 124, 1],
      ['F', 320, 174, 2],
      ['b', 640, 174, 4, 620, 200],
      ['(', 200, 224, 5],
      ['E', 320, 224, 5],
      [')', 440, 224, 5],
      ['E', 200, 274, 8],
      ['-', 320, 274, 8, 340, 200],
      ['T', 440, 274, 8],
      ['T', 200, 324, 10],
      ['F', 440, 324, 12],
      ['F', 200, 374, 13],
      ['7', 500, 374, 14, 440, 300],
      ['a', 140, 374, 15, 240, 300],
    ];
    const gone = span(t, 0.3, 0.4);
    const chain = span(t, 0.5, 0.62);
    const move = span(t, 0.7, 0.85);
    const paren = (l: string) => l === '(' || l === ')';
    const at = (i: number): Pt => [mix(n[i]![1], n[i]![4] ?? n[i]![1], move), mix(n[i]![2], n[i]![5] ?? n[i]![2], move)];
    n.forEach((v, i) => {
      if (v[3] >= 0) {
        ctx.save();
        ctx.globalAlpha = paren(v[0]) ? 1 - gone : 1 - chain;
        line(ctx, at(v[3]), at(i), {k: span(t, v[2] / 1600, v[2] / 1600 + 0.05)});
        ctx.restore();
      }
    });
    [[3, 11], [3, 6], [11, 17], [11, 16]].forEach(([a, b]) => line(ctx, at(a!), at(b!), {k: move, color: C.amber, width: 3}));
    n.forEach((v, i) => {
      const kept = v[4] !== undefined;
      const a = span(t, v[2] / 1600, v[2] / 1600 + 0.05) * (paren(v[0]) ? 1 - gone : kept ? 1 : 1 - chain);
      const [x, y] = at(i);
      box(ctx, x, y + (paren(v[0]) ? gone * 60 : 0), v[0], {w: 42, h: 30, color: paren(v[0]) ? C.red : kept ? C.amber : C.blue, alpha: a, glow: kept && move > 0.5});
    });
    text(ctx, 'Parse Tree', 820, 60, {color: C.blue, alpha: 1 - move});
    text(ctx, 'AST', 820, 60, {color: C.amber, size: 28, alpha: move});
  },
};

const chomsky: MotionScene = {
  titleHe: 'כמה יקר לנתח? חיפוש, אוטומטים והיררכיה',
  durationSec: 34,
  captions: [
    {at: 0, he: 'ניתוח הוא בעיית חיפוש: האם יש גזירה מ-S אל הקלט?'},
    {at: 0.15, he: 'Brute force: מנסים כל כלל, והאפשרויות מתפוצצות.'},
    {at: 0.42, he: 'בהיררכיית Chomsky, שפה רגולרית מזוהה ב-DFA, ו-Context Free ב-Pushdown לא דטרמיניסטי.'},
    {at: 0.65, he: 'Earley ו-CYK מנתחים כל CFG, אבל ב-O(n³) במקרה הגרוע.'},
    {at: 0.82, he: 'מהדר צריך זמן לינארי. לכן מוותרים על כלליות ומשתמשים בתת-מחלקות.'},
  ],
  rules: [
    {at: 0.42, he: 'Regular ⊂ Context Free ⊂ Context Sensitive ⊂ Recursively Enumerable'},
    {at: 0.52, he: 'Regular: DFA. Context Free: Non-deterministic Pushdown Automaton'},
    {at: 0.65, he: 'Earley / CYK: כל שפה Context Free, זמן O(n³) במקרה הגרוע'},
    {at: 0.82, he: 'Parsers יעילים: O(n), דטרמיניסטיים, רק לחלק מהדקדוקים'},
  ],
  checkpoint: {
    questionHe: 'למה מהדרים לא משתמשים ב-CYK כברירת מחדל, אף שהוא מטפל בכל CFG?',
    options: ['כי הוא לא תמיד מוצא גזירה קיימת', 'כי O(n³) איטי מדי, ורוצים זמן לינארי', 'כי הוא עובד רק על שפות רגולריות'],
    correct: 1,
    explainHe: 'CYK נכון לכל CFG, אבל על קובץ של אלפי Tokens זמן קובי אינו מעשי.',
  },
  draw: (ctx, t) => {
    if (t < 0.42) {
      const list: Node[] = [{l: 'S', x: 480, y: 40}];
      [-300, 300].forEach((dx, i) => list.push({l: ['S ; S', 'id := E'][i]!, x: 480 + dx, y: 130, p: 0, at: 0.05, w: 110}));
      ['S;S;S', 'id:=E;S', 'S;id:=E'].forEach((l, i) => list.push({l, x: 70 + i * 150, y: 230, p: 1, at: 0.15, w: 120}));
      ['id:=id', 'id:=num', 'id:=E+E', 'id:=E*E'].forEach((l, i) => list.push({l, x: 540 + i * 120, y: 230, p: 2, at: 0.2, w: 108}));
      for (let i = 0; i < 18; i++) list.push({l: '…', x: 30 + i * 52, y: 330, p: 3 + Math.floor((i * 7) / 18), at: 0.28 + i * 0.004, w: 40});
      nodes(ctx, list, t);
      return;
    }
    const rings: [number, number, string, string][] = [
      [190, 180, 'Recursively enumerable', 'Turing machine'],
      [150, 136, 'Context sensitive', 'Linear bounded TM'],
      [108, 92, 'Context free', 'Pushdown (ND)'],
      [66, 46, 'Regular', 'DFA'],
    ];
    rings.forEach(([rx, ry, name, machine], i) => {
      const k = span(t, 0.56 - i * 0.04, 0.62 - i * 0.04);
      const cy = 390 - ry;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.strokeStyle = i === 2 ? C.amber : C.blue;
      ctx.lineWidth = i === 2 ? 4 : 2;
      ctx.beginPath();
      ctx.ellipse(230, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      text(ctx, name, 230, 390 - 2 * ry + 20, {size: 15, alpha: k});
      if (i === 3) text(ctx, machine, 230, cy + 14, {size: 14, color: C.green, alpha: k});
      else text(ctx, machine, 230, 390 - 2 * ry + 37, {size: 14, color: C.green, alpha: k});
    });
    // cost race: work grows with the input length n
    const race = span(t, 0.65, 0.95);
    const n = 1 + 9 * race;
    text(ctx, 'work vs n', 700, 40, {color: C.dim});
    line(ctx, [520, 340], [900, 340]);
    line(ctx, [520, 340], [520, 50]);
    const bar = (x: number, v: number, label: string, color: string, alpha: number) => {
      const h = Math.min(270, v);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fillRect(x - 40, 340 - h, 80, h);
      ctx.restore();
      text(ctx, label, x, 362, {color, alpha});
    };
    bar(620, 0.27 * n * n * n, 'CYK: n³', C.red, fade(t, 0.65));
    bar(800, 5 * n, 'LL / LR: n', C.green, fade(t, 0.82));
    text(ctx, `n = ${Math.round(n)}`, 710, 385, {color: C.amber, alpha: fade(t, 0.65)});
  },
};

const topBottom: MotionScene = {
  titleHe: 'Top-down מול Bottom-up',
  durationSec: 30,
  captions: [
    {at: 0, he: 'שתי משפחות של Parsers יעילים בונות את אותו עץ מכיוונים הפוכים.'},
    {at: 0.1, he: 'Top-down: מהשורש למטה. מנבאים איזה כלל להפעיל לפי ה-Non-terminal וה-Token.'},
    {at: 0.52, he: 'Bottom-up: מהעלים למעלה. כשמזהים אגף ימני שלם, מצמצמים אותו: Shift-Reduce.'},
    {at: 0.86, he: 'בקומה הזו אנחנו Top-down: גזירה שמאלית עם lookahead.'},
  ],
  rules: [
    {at: 0.1, he: 'Top-down (predictive): Leftmost Derivation, כללים "משמאל לימין"'},
    {at: 0.52, he: 'Bottom-up (shift-reduce): Rightmost Derivation, כללים "מימין לשמאל"'},
    {at: 0.86, he: 'נתון G ומילה w: המטרה להראות S ⇒* w'},
  ],
  checkpoint: {
    questionHe: 'בדקדוק S → J < E , J → id , E → T + T , T → id: איזה צומת נוצר ראשון ב-Bottom-up?',
    options: ['S', 'J, מעל ה-id הראשון', 'E'],
    correct: 1,
    explainHe: 'Bottom-up מתחיל מהעלים משמאל: קודם מצמצמים את ה-id הראשון ל-J. השורש S נוצר אחרון.',
  },
  draw: (ctx, t) => {
    const base: [string, number, number, number?][] = [
      ['S', 180, 70],
      ['J', 60, 150, 0],
      ['<', 130, 150, 0],
      ['E', 290, 150, 0],
      ['T', 210, 230, 3],
      ['+', 290, 230, 3],
      ['T', 380, 230, 3],
      ['x', 60, 320, 1],
      ['y', 180, 320, 4],
      ['z', 240, 320, 4],
      ['6', 350, 320, 6],
      ['w', 410, 320, 6],
    ];
    const leafY: Record<number, [number, number]> = {2: [130, 320], 5: [290, 320]};
    const build = (order: number[], from: number, dx: number) => {
      const when = (i: number) => from + order.indexOf(i) * 0.028;
      base.forEach(([, x, y, p], i) => {
        if (p !== undefined) line(ctx, [base[p]![1] + dx, base[p]![2]], [x + dx, y], {k: span(t, Math.max(when(i), when(p)), Math.max(when(i), when(p)) + 0.03)});
      });
      for (const [i, [x, y]] of Object.entries(leafY)) line(ctx, [x + dx, base[+i]![2]], [x + dx, y], {k: span(t, when(+i), when(+i) + 0.03)});
      base.forEach(([l, x, y], i) => box(ctx, x + dx, y, l, {w: 40, h: 30, color: i >= 7 || i === 2 || i === 5 ? C.green : C.blue, alpha: fade(t, when(i)), glow: stepAt(t, 1, when(i), 0) === 0 && t < when(i) + 0.05}));
      for (const [i, [x, y]] of Object.entries(leafY)) box(ctx, x + dx, y, base[+i]![0], {w: 40, h: 30, color: C.green, alpha: fade(t, Math.max(when(+i), from) + 0.02)});
    };
    build([0, 1, 7, 2, 3, 4, 8, 9, 5, 6, 10, 11], 0.1, 20);
    build([7, 1, 2, 8, 9, 4, 5, 10, 11, 6, 3, 0], 0.52, 500);
    text(ctx, 'Top-down ↓', 200, 25, {color: C.amber, size: 20});
    text(ctx, 'Bottom-up ↑', 700, 25, {color: C.violet, size: 20, alpha: fade(t, 0.5)});
    line(ctx, [480, 20], [480, 390]);
    text(ctx, 'x < y z + 6 w', 200, 375, {color: C.dim});
    text(ctx, 'x < y z + 6 w', 700, 375, {color: C.dim});
  },
};

/* ---------- room 2: left factoring and left recursion ---------- */

/** A grammar symbol that travels from `from` to `to` while k goes 0..1. */
function fly(ctx: Ctx, label: string, from: Pt, to: Pt, k: number, color: string = C.blue, alpha = 1, w = 52) {
  box(ctx, mix(from[0], to[0], k), mix(from[1], to[1], k), label, {w, h: 34, color, alpha, size: 17});
}

const commonPrefix: MotionScene = {
  titleHe: 'FIRST/FIRST Conflict: שתי חלופות, אותה התחלה',
  durationSec: 26,
  captions: [
    {at: 0, he: 'מנתח עם lookahead אחד צריך לבחור כלל לפי ה-Token הבא בלבד.'},
    {at: 0.22, he: 'שתי החלופות של decl מתחילות ב-type. ה-Token הזה לא מכריע.'},
    {at: 0.55, he: 'גם Token נוסף, id, זהה בשתיהן. ההבדל מופיע רק בשלישי.'},
    {at: 0.8, he: 'לכן הדקדוק אינו LL(1). אבל אפשר לשכתב אותו לדקדוק שקול.'},
  ],
  rules: [
    {at: 0.22, he: 'FIRST/FIRST conflict: ‏FIRST(α) ∩ FIRST(β) ≠ ∅ עבור A → α | β'},
    {at: 0.55, he: 'FIRST(type id ;) = FIRST(type id = num ;) = { type }'},
    {at: 0.8, he: 'Conflict כזה אומר שהדקדוק אינו LL(1)'},
  ],
  checkpoint: {
    questionHe: 'באיזה מהדקדוקים יש FIRST/FIRST conflict?',
    options: ['A → b A | c', 'A → d e | d f', 'A → g h | h g'],
    correct: 1,
    explainHe: 'רק ב-d e | d f שתי החלופות מתחילות באותו Terminal, d.',
  },
  draw: (ctx, t) => {
    const a = ['type', 'id', ';'];
    const b = ['type', 'id', '=', 'num', ';'];
    text(ctx, 'decl →', 110, 70, {size: 22});
    text(ctx, 'decl →', 110, 150, {size: 22});
    a.forEach((s, i) => fly(ctx, s, [960, 70], [220 + i * 80, 70], span(t, i * 0.02, 0.1 + i * 0.02), C.blue, 1, 70));
    b.forEach((s, i) => fly(ctx, s, [960, 150], [220 + i * 80, 150], span(t, 0.04 + i * 0.02, 0.14 + i * 0.02), C.violet, 1, 70));
    const input = ['type', 'id', '=', 'num', ';'];
    const pos = span(t, 0.45, 0.55) + span(t, 0.65, 0.75);
    tape(ctx, input, 270, 280, pos, 90);
    const col = Math.round(pos);
    if (t > 0.22) {
      const x = 220 + mix(0, 160, pos / 2);
      const same = col < 2;
      ctx.save();
      ctx.strokeStyle = same ? C.red : C.green;
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 40, 46, 80, same ? 128 : 128);
      ctx.restore();
      text(ctx, same ? 'זהה בשתי החלופות' : 'כאן הן שונות', x, 195, {color: same ? C.red : C.green});
    }
    const ask = span(t, 0.2, 0.3);
    box(ctx, 780 + shake(t, t > 0.3 && t < 0.4), 110, col < 2 ? '?' : '!', {w: 70, h: 70, color: col < 2 ? C.red : C.green, alpha: ask, size: 34, glow: true});
    text(ctx, 'LL(1) Conflict', 780, 240, {color: C.red, size: 24, alpha: fade(t, 0.82)});
  },
};

const leftFactor: MotionScene = {
  titleHe: 'Left Factoring: מוציאים את התחילית המשותפת',
  durationSec: 30,
  captions: [
    {at: 0, he: 'כמו באלגברה: x·y + x·z הופך ל-x·(y + z).'},
    {at: 0.2, he: 'מוצאים את התחילית המשותפת הארוכה ביותר ומוציאים אותה פעם אחת.'},
    {at: 0.45, he: 'מה שנשאר מכל חלופה עובר ל-Non-terminal חדש, S\'.'},
    {at: 0.75, he: 'עכשיו ההחלטה נדחית: קוראים את המשותף, ורק אז מסתכלים על ה-Token.'},
  ],
  rules: [
    {at: 0.2, he: 'A → γα1 | γα2 | δ     ⇒     A → γA\' | δ ,  A\' → α1 | α2'},
    {at: 0.5, he: 'γ = התחילית המשותפת הארוכה ביותר. δ: חלופות בלעדיה, נשארות כמות שהן'},
    {at: 0.75, he: 'אם חלופה שווה בדיוק ל-γ, הזנב שלה הוא ε'},
    {at: 0.85, he: 'השפה L(G) לא משתנה, רק צורת הדקדוק'},
  ],
  checkpoint: {
    questionHe: 'מה מתקבל מ-Left Factoring של R → return ; | return E ; ?',
    options: ['R → return R\' ,  R\' → ; | E ;', 'R → return R\' ,  R\' → E ;', 'R → R\' ; ,  R\' → return | E'],
    correct: 0,
    explainHe: 'המשותף הוא return. הזנבות הם ";" ו-"E ;", ושניהם נשארים ב-R\'.',
  },
  draw: (ctx, t) => {
    const pre = ['print', '(', 'E'];
    const out = span(t, 0.25, 0.45);
    const move = span(t, 0.48, 0.68);
    const rows = [
      {tail: [')'], y: 60},
      {tail: [',', 'E', ')'], y: 130},
    ];
    text(ctx, 'S →', 70, mix(95, 270, out), {size: 22, alpha: out});
    rows.forEach((r, j) => {
      text(ctx, 'S →', 70, r.y, {size: 22, alpha: 1 - out});
      pre.forEach((s, i) => {
        const from: Pt = [150 + i * 75, r.y];
        fly(ctx, s, from, [150 + i * 75, 270], out, out > 0.02 ? C.amber : C.blue, j && out > 0.98 ? 0 : 1, 68);
      });
      r.tail.forEach((s, i) => fly(ctx, s, [375 + i * 75, r.y], [620 + i * 75, 250 + j * 80], move, j ? C.violet : C.green, 1, 60));
      text(ctx, "S' →", 545, 250 + j * 80, {size: 22, alpha: move});
    });
    fly(ctx, "S'", [375, 270], [375, 270], 1, C.pink, fade(t, 0.45), 60);
    text(ctx, 'S → skip', 110, 200, {size: 20});
    text(ctx, 'δ', 225, 200, {color: C.dim, size: 24, alpha: fade(t, 0.45)});
    text(ctx, 'γ', 225, 312, {color: C.amber, size: 26, alpha: out});
    text(ctx, 'α1 , α2', 690, 375, {color: C.violet, size: 20, alpha: move});
    if (t > 0.75) pulse(ctx, [[150, 230], [225, 230], [300, 230], [375, 230]], span(t, 0.76, 0.94), C.green, 'read');
  },
};

const nestedFactor: MotionScene = {
  titleHe: 'Left Factoring בכמה סיבובים',
  durationSec: 26,
  captions: [
    {at: 0, he: 'לפעמים אחרי סיבוב אחד עדיין נשארת תחילית משותפת.'},
    {at: 0.22, he: 'סיבוב ראשון: לשלוש החלופות משותף on.'},
    {at: 0.52, he: 'ב-X עדיין יש שתי חלופות שמתחילות ב-off. חוזרים על התהליך.'},
    {at: 0.82, he: 'עוצרים כשאין שתי חלופות של אותו משתנה עם התחלה משותפת.'},
  ],
  rules: [
    {at: 0, he: 'C → on off up | on off down | on stop'},
    {at: 0.52, he: 'חוזרים על Left Factoring גם על ה-Non-terminals החדשים'},
    {at: 0.82, he: 'סיום: לכל משתנה, החלופות מתחילות בסמלים שונים'},
  ],
  checkpoint: {
    questionHe: 'כמה Non-terminals חדשים נדרשים ל- A → p q r | p q s | p t ?',
    options: ['1', '2', '3'],
    correct: 1,
    explainHe: 'A → p B , B → q D | t , D → r | s. כלומר שניים: B ו-D.',
  },
  draw: (ctx, t) => {
    const one = span(t, 0.25, 0.46);
    const two = span(t, 0.55, 0.78);
    const tails = [['off', 'up'], ['off', 'down'], ['stop']];
    text(ctx, 'C →', 60, mix(120, 60, one), {size: 22});
    tails.forEach((tl, j) => {
      const y = 60 + j * 60;
      fly(ctx, 'on', [140, y], [140, 60], one, C.amber, j && one > 0.97 ? 0 : 1, 66);
      const xy: Pt = [mix(215, 340, one), mix(y, 170 + j * 55, one)];
      tl.forEach((s, i) => {
        if (i === 0 && j < 2) {
          fly(ctx, s, [xy[0], xy[1]], [340, 170], two, two > 0.02 ? C.amber : C.violet, j && two > 0.97 ? 0 : 1, 66);
        } else {
          const to: Pt = j < 2 ? [720, 290 + j * 60] : [340, 225];
          fly(ctx, s, [xy[0] + i * 75, xy[1]], to, two, C.green, 1, 66);
        }
      });
      text(ctx, 'X →', 250, 170 + j * 55, {size: 20, alpha: one * (j === 0 ? 1 : 1 - two)});
    });
    text(ctx, 'X →', 250, 225, {size: 20, alpha: two});
    box(ctx, 215, 60, 'X', {w: 66, color: C.pink, alpha: fade(t, 0.44)});
    box(ctx, 415, 170, 'Y', {w: 66, color: C.pink, alpha: fade(t, 0.74)});
    text(ctx, 'Y →', 630, 290, {size: 20, alpha: two});
    text(ctx, 'Y →', 630, 350, {size: 20, alpha: two});
  },
};

const firstFollow: MotionScene = {
  titleHe: 'FIRST/FOLLOW Conflict והצבה',
  durationSec: 32,
  captions: [
    {at: 0, he: 'כאן A יכול להיות d או ריק. ה-Token הבא הוא d. מה לבחור?'},
    {at: 0.2, he: 'אולי A → d, ואולי A → ε וה-d שייך למה שבא אחרי A. זה Conflict.'},
    {at: 0.45, he: 'פתרון: Substitution. מציבים את שתי החלופות של A בתוך S.'},
    {at: 0.72, he: 'נוצרה תחילית משותפת, ואותה כבר יודעים לפתור ב-Left Factoring.'},
  ],
  rules: [
    {at: 0, he: 'S → A d e ,  A → d | ε'},
    {at: 0.2, he: 'FIRST/FOLLOW conflict: ‏ε ∈ FIRST(β) וגם FIRST(α) ∩ FOLLOW(A) ≠ ∅'},
    {at: 0.45, he: 'Substitution: מחליפים את A בכל אחת מהחלופות שלו'},
    {at: 0.72, he: 'אחרי ההצבה: S → d R ,  R → d e | e'},
  ],
  checkpoint: {
    questionHe: 'S → B g , B → g | ε. מה מתקבל אחרי הצבה ו-Left Factoring?',
    options: ['S → g R ,  R → g | ε', 'S → g R ,  R → g', 'S → B R ,  R → g | ε'],
    correct: 0,
    explainHe: 'אחרי הצבה: S → g g | g. המשותף g, והזנבות הם g ו-ε.',
  },
  draw: (ctx, t) => {
    const sub = span(t, 0.46, 0.66);
    const fac = span(t, 0.74, 0.9);
    if (t < 0.45) {
      text(ctx, 'S →', 90, 80, {size: 22});
      ['A', 'd', 'e'].forEach((s, i) => fly(ctx, s, [180 + i * 70, 80], [180 + i * 70, 80], 0, i ? C.blue : C.pink));
      tape(ctx, ['d', 'e', '$'], 610, 70, 0, 80);
      const k = span(t, 0.18, 0.34);
      text(ctx, 'A → d', 250, 200, {size: 24, color: C.amber, alpha: k});
      text(ctx, 'A → ε', 650, 200, {size: 24, color: C.violet, alpha: k});
      line(ctx, [180, 100], [250, 180], {arrow: true, color: C.amber, k});
      line(ctx, [200, 100], [640, 180], {arrow: true, color: C.violet, k});
      text(ctx, 'FIRST(d) = { d }', 250, 260, {color: C.amber, alpha: fade(t, 0.28)});
      text(ctx, 'FOLLOW(A) = { d }', 650, 260, {color: C.violet, alpha: fade(t, 0.32)});
      box(ctx, 450 + shake(t, t > 0.34 && t < 0.42), 340, 'd ?', {w: 100, h: 50, color: C.red, alpha: fade(t, 0.34), glow: true});
      return;
    }
    text(ctx, 'S →', 90, mix(80, 100, sub), {size: 22, alpha: 1 - fac});
    text(ctx, 'S →', 90, 220, {size: 22, alpha: sub * (1 - fac)});
    // first copy: A is replaced by d, second copy: A is replaced by ε
    fly(ctx, 'd', [180, 300], [180, 100], sub, C.amber, 1 - fac);
    fly(ctx, 'ε', [180, 340], [180, 220], sub, C.dim, sub * (1 - span(t, 0.66, 0.72)));
    ['d', 'e'].forEach((s, i) => {
      fly(ctx, s, [250 + i * 70, 80], [250 + i * 70, 100], sub, C.blue, 1 - fac);
      fly(ctx, s, [250 + i * 70, 80], [250 + i * 70 - (fac > 0 ? 0 : 0), 220], sub, C.blue, 1 - fac);
    });
    if (fac > 0) {
      text(ctx, 'S →', 90, 100, {size: 22});
      text(ctx, 'R →', 420, 220, {size: 22, alpha: fac});
      text(ctx, 'R →', 420, 290, {size: 22, alpha: fac});
      fly(ctx, 'd', [180, 100], [180, 100], 1, C.amber);
      fly(ctx, 'R', [250, 100], [250, 100], 1, C.pink, fac);
      fly(ctx, 'd', [250, 100], [510, 220], fac, C.green);
      fly(ctx, 'e', [320, 100], [580, 220], fac, C.green);
      fly(ctx, 'e', [250, 220], [510, 290], fac, C.green);
      tape(ctx, ['d', 'e', '$'], 700, 60, span(t, 0.9, 0.95), 80);
    }
    text(ctx, 'Substitution', 750, 180, {color: C.amber, size: 24, alpha: sub * (1 - fac)});
  },
};

const whyLeftRec: MotionScene = {
  titleHe: 'Left Recursion: למה Top-down נתקע',
  durationSec: 26,
  captions: [
    {at: 0, he: 'בכלל list → list , id המשתנה הראשון באגף ימין הוא list עצמו.'},
    {at: 0.2, he: 'הפונקציה list קוראת ל-list לפני שצרכה Token כלשהו.'},
    {at: 0.55, he: 'הקלט לא זז, אז ההחלטה חוזרת שוב ושוב, והמחסנית מתפוצצת.'},
    {at: 0.8, he: 'גם lookahead ארוך יותר לא עוזר: אין חסם שמספיק לכל קלט.'},
  ],
  rules: [
    {at: 0, he: 'Left Recursion ישירה: כלל מהצורה N → N α'},
    {at: 0.55, he: 'ה-lookahead לא מבדיל בין הכלל הרקורסיבי לכלל העוצר: שניהם מתחילים ב-id'},
    {at: 0.8, he: 'אי אפשר לטפל ב-Left Recursion עם lookahead חסום. דקדוק כזה אינו LL(k)'},
  ],
  checkpoint: {
    questionHe: 'למה דקדוק עם Left Recursion אינו LL(1)?',
    options: ['כי הוא תמיד Ambiguous', 'כי ה-Token הנוכחי לא מכריע בין הכלל הרקורסיבי לכלל העוצר', 'כי השפה שלו אינה Context Free'],
    correct: 1,
    explainHe: 'שתי החלופות מתחילות באותם Tokens. הדקדוק יכול להיות חד-משמעי, והשפה Context Free.',
  },
  draw: (ctx, t) => {
    code(ctx, 20, 40, ['void list() {', '  if (current == ID) {', '    list();        // list , id', '    match(COMMA);', '    match(ID);', '  } else error;', '}'], {
      w: 400,
      active: t < 0.2 ? 0 : (t * 24) % 1 < 0.5 ? 1 : 2,
    });
    tape(ctx, ['id', ',', 'id', '$'], 480, 60, 0, 70);
    const n = Math.min(9, Math.max(1, Math.floor(1 + span(t, 0.18, 0.75) * 9)));
    const boom = t > 0.72;
    stack(
      ctx,
      820 + shake(t, boom && t < 0.82),
      370,
      Array.from({length: n}, () => ({label: 'list()', color: boom ? C.red : C.amber})),
      {w: 150, h: 30, title: 'Call Stack'},
    );
    box(ctx, 590, 200, `tokens: 0  |  calls: ${boom ? '∞' : n}`, {w: 260, color: boom ? C.red : C.blue});
    box(ctx, 590, 280, 'Stack Overflow', {w: 220, h: 52, color: C.red, alpha: fade(t, 0.74), glow: true});
    text(ctx, 'list → list , id | id', 220, 300, {size: 22});
  },
};

const removeLR: MotionScene = {
  titleHe: 'Left Recursion Removal: הכלל',
  durationSec: 32,
  captions: [
    {at: 0, he: 'מה הדקדוק N → N α | β בעצם מייצר? β ואחריו כמה α שרוצים.'},
    {at: 0.3, he: 'בדקדוק המקורי ה-α נוספים מימין, וה-β נוצר רק בסוף.'},
    {at: 0.55, he: 'בדקדוק החדש קודם מייצרים β, ואז α אחר α, עם N חדש שאחריהם.'},
    {at: 0.82, he: 'אותה שפה בדיוק, ועכשיו כל צעד רקורסיבי מתחיל בצריכת קלט.'},
  ],
  rules: [
    {at: 0, he: 'N → N α | β     ⇒     L = { β, βα, βαα, … }'},
    {at: 0.55, he: 'N → β N\' ,   N\' → α N\' | ε'},
    {at: 0.82, he: 'משפט: לכל דקדוק עם Left Recursion יש דקדוק שקול בלעדיה'},
    {at: 0.9, he: 'בדוגמה: list → id R ,  R → , id R | ε     (α = , id  ,  β = id)'},
  ],
  checkpoint: {
    questionHe: 'איך מסלקים את ה-Left Recursion מ- D → D [ num ] | id ?',
    options: ['D → id R ,  R → [ num ] R | ε', 'D → [ num ] R ,  R → id R | ε', 'D → id R ,  R → R [ num ] | ε'],
    correct: 0,
    explainHe: 'β = id ו-α = [ num ]. מתחילים ב-β, וה-α חוזר ברקורסיה ימנית.',
  },
  draw: (ctx, t) => {
    text(ctx, 'N → N α | β', 220, 30, {size: 22, color: C.blue});
    text(ctx, "N → β N'   N' → α N' | ε", 700, 30, {size: 22, color: C.green, alpha: fade(t, 0.52)});
    line(ctx, [470, 20], [470, 390]);
    const at = (i: number) => 0.08 + i * 0.12;
    nodes(
      ctx,
      [
        {l: 'N', x: 280, y: 80},
        {l: 'N', x: 210, y: 160, p: 0, at: at(0)},
        {l: 'α', x: 370, y: 160, p: 0, at: at(0), c: C.amber},
        {l: 'N', x: 140, y: 240, p: 1, at: at(1)},
        {l: 'α', x: 280, y: 240, p: 1, at: at(1), c: C.amber},
        {l: 'β', x: 100, y: 320, p: 3, at: at(2), c: C.violet},
      ],
      t,
    );
    nodes(
      ctx,
      [
        {l: 'N', x: 630, y: 80, at: 0.54},
        {l: 'β', x: 560, y: 150, p: 0, at: 0.58, c: C.violet},
        {l: "N'", x: 700, y: 150, p: 0, at: 0.58},
        {l: 'α', x: 640, y: 230, p: 2, at: 0.66, c: C.amber},
        {l: "N'", x: 780, y: 230, p: 2, at: 0.66},
        {l: 'α', x: 720, y: 305, p: 4, at: 0.74, c: C.amber},
        {l: "N'", x: 860, y: 305, p: 4, at: 0.74},
        {l: 'ε', x: 860, y: 375, p: 6, at: 0.8, c: C.dim},
      ],
      t,
    );
    text(ctx, 'β α α', 320, 370, {size: 24, color: C.amber, alpha: fade(t, 0.38)});
    text(ctx, 'β α α', 580, 370, {size: 24, color: C.amber, alpha: fade(t, 0.82)});
    text(ctx, '=', 470, 370, {size: 30, color: C.green, alpha: fade(t, 0.85)});
  },
};

const manyAlts: MotionScene = {
  titleHe: 'כמה α וכמה β, ומקרה β = ε',
  durationSec: 30,
  captions: [
    {at: 0, he: 'כשיש כמה חלופות, ממיינים: מי מתחילה במשתנה עצמו, ומי לא.'},
    {at: 0.25, he: 'כל β פותחת את המשתנה. כל α, בלי המשתנה, עוברת לזנב.'},
    {at: 0.6, he: 'ומה אם β היא ε? אז β N חדש הוא פשוט N חדש.'},
    {at: 0.82, he: 'לא שוכחים את ε בזנב, אחרת הרקורסיה לא נגמרת אף פעם.'},
  ],
  rules: [
    {at: 0, he: 'N → N α1 | … | N αm | β1 | … | βn'},
    {at: 0.25, he: 'N → β1 N\' | … | βn N\'     N\' → α1 N\' | … | αm N\' | ε'},
    {at: 0.6, he: 'N → N α | ε     ⇒     N → N\' ,  N\' → α N\' | ε'},
  ],
  checkpoint: {
    questionHe: 'מה מתקבל מ- B → B and C | B or C | C | not C ?',
    options: [
      'B → C B\' | not C B\' ,  B\' → and C B\' | or C B\' | ε',
      'B → C B\' | not C ,  B\' → and C B\' | or C B\' | ε',
      'B → and C B\' | or C B\' ,  B\' → C B\' | not C B\' | ε',
    ],
    correct: 0,
    explainHe: 'ה-β הן C ו-not C, ולכל אחת מצרפים B\'. ה-α הן "and C" ו-"or C".',
  },
  draw: (ctx, t) => {
    const k = span(t, 0.27, 0.5);
    const alts: [string, boolean][] = [['X + Y', true], ['Y', false], ['X - Y', true], ['( X )', false]];
    let a = 0;
    let b = 0;
    text(ctx, 'X →', 70, 30, {size: 22, alpha: 1 - k});
    alts.forEach(([s, rec], i) => {
      const idx = rec ? a++ : b++;
      const from: Pt = [160 + i * 140, 30];
      const to: Pt = rec ? [690, 100 + idx * 55] : [210, 100 + idx * 55];
      const label = k < 0.6 ? s : rec ? `${s.slice(2)} X'` : `${s} X'`;
      fly(ctx, label, from, to, k, rec ? C.amber : C.violet, 1, 130);
    });
    text(ctx, 'X →', 80, 127, {size: 22, alpha: k});
    text(ctx, "X' →", 560, 127, {size: 22, alpha: k});
    box(ctx, 690, 210, 'ε', {w: 130, h: 34, color: C.dim, alpha: fade(t, 0.5)});
    const e = fade(t, 0.62);
    text(ctx, 'P → P s | ε', 220, 290, {size: 22, alpha: e});
    text(ctx, 'β = ε', 220, 335, {color: C.violet, size: 20, alpha: e});
    line(ctx, [330, 290], [480, 290], {arrow: true, color: C.green, k: e});
    const m = span(t, 0.68, 0.8);
    text(ctx, 'P →', 530, 290, {size: 22, alpha: e});
    fly(ctx, 'ε', [600, 290], [600, 250], m, C.dim, e * (1 - m));
    fly(ctx, "P'", [665, 290], [600, 290], m, C.pink, e);
    text(ctx, "P' →  s P'  |  ε", 640, 345, {size: 22, alpha: fade(t, 0.78)});
  },
};

const indirectLR: MotionScene = {
  titleHe: 'Indirect Left Recursion (הרחבה)',
  durationSec: 32,
  captions: [
    {at: 0, he: 'כאן אין כלל שמתחיל בעצמו, אבל S קורא ל-B ו-B קורא חזרה ל-S.'},
    {at: 0.3, he: 'קובעים סדר, S ואז B, ומציבים את S בתוך הכלל של B.'},
    {at: 0.55, he: 'הרקורסיה העקיפה הפכה לישירה.'},
    {at: 0.75, he: 'עכשיו מפעילים את הכלל הרגיל. ה-α היא x y, וה-β הן c y ו-z.'},
  ],
  rules: [
    {at: 0, he: 'Indirect: ‏A ⇒+ A γ דרך משתנים אחרים'},
    {at: 0.3, he: 'מסדרים A1…An. לכל j<i מציבים את Aj בכלל Ai → Aj γ, ואז מסלקים ישירה'},
    {at: 0.75, he: 'B → c y B\' | z B\' ,   B\' → x y B\' | ε'},
  ],
  checkpoint: {
    questionHe: 'P → Q a | b , Q → P d | e. איך נראה הכלל של Q אחרי הצבת P?',
    options: ['Q → Q a d | b d | e', 'Q → Q d a | b a | e', 'Q → Q a d | b | e'],
    correct: 0,
    explainHe: 'מחליפים את P בשתי החלופות שלו ומשאירים את ה-d אחריהן: Q a d, b d, ובנוסף e.',
  },
  draw: (ctx, t) => {
    text(ctx, 'S → B x | c', 180, 50, {size: 24});
    text(ctx, 'B → S y | z', 180, 110, {size: 24, alpha: 1 - 0.65 * span(t, 0.45, 0.55)});
    state(ctx, [620, 80], 'S', {r: 30, active: t < 0.3 && (t * 12) % 1 < 0.5});
    state(ctx, [820, 80], 'B', {r: 30, active: t < 0.3 && (t * 12) % 1 >= 0.5});
    line(ctx, [650, 68], [790, 68], {arrow: true, bend: -28, color: t < 0.5 ? C.red : C.dim});
    line(ctx, [790, 94], [650, 94], {arrow: true, bend: -28, color: t < 0.5 ? C.red : C.dim});
    if (t < 0.3) pulse(ctx, [[650, 60], [720, 42], [790, 60], [790, 100], [720, 120], [650, 100], [650, 60]], (t * 12) % 1);
    const sub = span(t, 0.32, 0.52);
    if (t > 0.3) {
      text(ctx, 'B →', 70, 210, {size: 22});
      fly(ctx, 'B x', [180, 50], [200, 210], sub, C.amber, 1, 100);
      fly(ctx, 'y', [240, 110], [280, 210], sub, C.green);
      text(ctx, '|', 325, 210, {alpha: sub});
      fly(ctx, 'c', [240, 50], [370, 210], sub, C.violet);
      fly(ctx, 'y', [240, 110], [430, 210], sub, C.green);
      text(ctx, '|   z', 505, 210, {size: 22, alpha: sub});
    }
    text(ctx, 'ישירה', 220, 250, {color: C.red, alpha: fade(t, 0.56)});
    const r = span(t, 0.77, 0.92);
    if (r > 0) {
      text(ctx, 'B →', 70, 310, {size: 22, alpha: r});
      fly(ctx, "c y B'", [400, 210], [200, 310], r, C.violet, 1, 120);
      text(ctx, '|', 280, 310, {alpha: r});
      fly(ctx, "z B'", [525, 210], [345, 310], r, C.violet, 1, 90);
      text(ctx, "B' →", 70, 370, {size: 22, alpha: r});
      fly(ctx, "x y B'", [230, 210], [200, 370], r, C.amber, 1, 120);
      text(ctx, '|   ε', 310, 370, {size: 22, alpha: r});
    }
  },
};

const lrPrice: MotionScene = {
  titleHe: 'המחיר: העץ נוטה ימינה',
  durationSec: 28,
  captions: [
    {at: 0, he: 'בדקדוק המקורי, 40 / 4 / 2 נבנה כעץ שמאלי: קודם 40 חלקי 4.'},
    {at: 0.3, he: 'אחרי הסילוק ה-Parse Tree נמתח ימינה, בתוך שרשרת הזנב.'},
    {at: 0.58, he: 'אם בונים AST לפי צורתו, מקבלים 40 חלקי (4 חלקי 2). תוצאה שגויה.'},
    {at: 0.82, he: 'לכן את ה-AST בונים בצבירה משמאל. נראה איך בחדר הבא.'},
  ],
  rules: [
    {at: 0, he: 'Left Recursion Removal שומר על השפה, לא על צורת העץ'},
    {at: 0.58, he: 'אופרטור Left Associative: ‏(a / b) / c, גם כשהדקדוק רקורסיבי ימני'},
    {at: 0.82, he: 'Left Factoring פותר תחילית משותפת. LR Removal פותר רקורסיה משמאל'},
    {at: 0.9, he: 'מגבלת LL: הדקדוק אחרי הסילוק עלול להיות מסובך יותר'},
  ],
  checkpoint: {
    questionHe: 'דקדוק מכיל A → a b | a c. איזו טרנספורמציה נדרשת?',
    options: ['Left Recursion Removal', 'Left Factoring', 'אף אחת, הוא כבר LL(1)'],
    correct: 1,
    explainHe: 'אין כאן קריאה של A לעצמו. הבעיה היא התחילית המשותפת a.',
  },
  draw: (ctx, t) => {
    nodes(
      ctx,
      [
        {l: 'T', x: 220, y: 60},
        {l: 'T', x: 140, y: 130, p: 0, at: 0.05},
        {l: '/', x: 220, y: 130, p: 0, at: 0.05, c: C.violet},
        {l: '2', x: 300, y: 130, p: 0, at: 0.05, c: C.green},
        {l: '40', x: 70, y: 200, p: 1, at: 0.14, c: C.green},
        {l: '/', x: 140, y: 200, p: 1, at: 0.14, c: C.violet},
        {l: '4', x: 210, y: 200, p: 1, at: 0.14, c: C.green},
      ],
      t,
    );
    nodes(
      ctx,
      [
        {l: 'T', x: 560, y: 60, at: 0.3},
        {l: '40', x: 480, y: 130, p: 0, at: 0.34, c: C.green},
        {l: "T'", x: 650, y: 130, p: 0, at: 0.34},
        {l: '/ 4', x: 560, y: 200, p: 2, at: 0.42, c: C.green, w: 60},
        {l: "T'", x: 740, y: 200, p: 2, at: 0.42},
        {l: '/ 2', x: 660, y: 270, p: 4, at: 0.5, c: C.green, w: 60},
        {l: "T'", x: 830, y: 270, p: 4, at: 0.5},
        {l: 'ε', x: 830, y: 340, p: 6, at: 0.54, c: C.dim},
      ],
      t,
    );
    const v = fade(t, 0.62);
    box(ctx, 180, mix(230, 290, v), '(40 / 4) / 2 = 5', {w: 210, color: C.green, alpha: v});
    box(ctx, 480, mix(270, 340, v), '40 / (4 / 2) = 20', {w: 220, color: C.red, alpha: v});
    if (t > 0.82) pulse(ctx, [[480, 165], [560, 235], [660, 305]], span(t, 0.82, 0.97), C.amber);
  },
};

/* ---------- room 3: backtracking and recursive descent ---------- */

const matchScene: MotionScene = {
  titleHe: 'פונקציה לכל Non-terminal, ו-match',
  durationSec: 28,
  captions: [
    {at: 0, he: 'Recursive Descent: כותבים פונקציה לכל Non-terminal בדקדוק.'},
    {at: 0.2, he: 'הפונקציה בוחרת כלל, ועוברת על סמלי האגף הימני לפי הסדר.'},
    {at: 0.42, he: 'לטרמינל קוראים match: אם הוא ה-Token הנוכחי, מתקדמים.'},
    {at: 0.75, he: 'ואם לא, זו שגיאת תחביר. ל-Non-terminal פשוט קוראים לפונקציה שלו.'},
  ],
  rules: [
    {at: 0, he: 'תת-שגרה לכל Non-terminal. המשתנה current מחזיק את ה-Lookahead'},
    {at: 0.2, he: 'Xi ∈ T ← match(Xi)        Xi ∈ V ← call Xi()'},
    {at: 0.42, he: 'match(t): if (current == t) current = next_token(); else error;'},
  ],
  checkpoint: {
    questionHe: 'current = COMMA, והקוד קורא ל-match(SEMI). מה קורה?',
    options: ['current מתקדם ל-Token הבא', 'error, והקלט לא מתקדם', 'הפונקציה מדלגת עד ל-SEMI הבא'],
    correct: 1,
    explainHe: 'match מתקדמת רק כשיש התאמה. אין בה דילוג או תיקון.',
  },
  draw: (ctx, t) => {
    text(ctx, 'R → return id ;', 190, 40, {size: 24});
    code(ctx, 30, 75, ['void R() {', '  match(RETURN);', '  match(ID);', '  match(SEMI);', '}'], {
      w: 320,
      lineH: 30,
      size: 18,
      active: t < 0.2 ? 0 : t < 0.45 ? 1 : t < 0.6 ? 2 : 3,
    });
    const pos = span(t, 0.35, 0.43) + span(t, 0.52, 0.58);
    const bad = t > 0.68;
    tape(ctx, ['return', 'id', 'num'], 500, 100, pos, 130, 'current');
    const i = t < 0.45 ? 0 : t < 0.6 ? 1 : 2;
    const want = ['RETURN', 'ID', 'SEMI'][i]!;
    const a = [0.22, 0.45, 0.6][i]!;
    const up = span(t, a, a + 0.1);
    if (t > 0.22) box(ctx, 500 + i * 130 + shake(t, bad && t < 0.8), mix(320, 195, up), want, {w: 110, color: i === 2 && bad ? C.red : up > 0.9 ? C.green : C.amber, glow: true});
    text(ctx, i === 2 && bad ? 'num ≠ SEMI' : up > 0.9 ? '✓' : '?', 500 + i * 130, 260, {size: 26, color: i === 2 && bad ? C.red : C.green, alpha: up});
    box(ctx, 630, 340, 'syntax error', {w: 200, h: 50, color: C.red, alpha: fade(t, 0.76), glow: true});
  },
};

const boolCode = [
  'void E() {',
  '  if (current ∈ {TRUE, FALSE}) LIT();',
  '  else if (current == LPAREN) {',
  '    match(LPAREN); E(); OP(); E();',
  '    match(RPAREN);',
  '  } else if (current == NOT) {',
  '    match(NOT); E();',
  '  } else error; }',
  'void LIT() { match TRUE | FALSE }',
  'void OP()  { match AND | OR | XOR }',
];

const boolTrace: MotionScene = {
  titleHe: 'ריצה מלאה: ביטויים בוליאניים',
  durationSec: 35,
  captions: [
    {at: 0, he: 'הדקדוק: E הוא ליטרל, או (E OP E), או not E. נעקוב אחרי הקריאות.'},
    {at: 0.12, he: 'ה-Token הוא סוגר, לכן E בוחר בחלופה השנייה.'},
    {at: 0.3, he: 'כל Non-terminal באגף הוא קריאה: המחסנית גדלה וחוזרת.'},
    {at: 0.7, he: 'ה-E השני רואה not, צורך אותו וקורא ל-E פעם נוספת.'},
  ],
  rules: [
    {at: 0, he: 'E → LIT | ( E OP E ) | not E     LIT → true | false     OP → and | or | xor'},
    {at: 0.12, he: 'הכלל ידוע מה-Token הבא בלבד'},
    {at: 0.3, he: 'ה-Call Stack של המנתח הוא המסלול מהשורש לצומת הנוכחי בעץ'},
  ],
  checkpoint: {
    questionHe: 'כמה פעמים תיקרא E() על הקלט not not true ?',
    options: ['1', '2', '3'],
    correct: 2,
    explainHe: 'E אחת לכל not, ועוד אחת ל-true, שקוראת ל-LIT.',
  },
  draw: (ctx, t) => {
    trace(
      ctx,
      t,
      boolCode,
      ['(', 'true', 'and', 'not', 'false', ')', '$'],
      [
        {line: 2, stack: ['E'], pos: 0},
        {line: 3, stack: ['E'], pos: 1, say: 'match (', color: C.amber},
        {line: 1, stack: ['E', 'E'], pos: 1},
        {line: 8, stack: ['E', 'E', 'LIT'], pos: 2, say: 'match true'},
        {line: 3, stack: ['E'], pos: 2},
        {line: 9, stack: ['E', 'OP'], pos: 3, say: 'match and'},
        {line: 3, stack: ['E'], pos: 3},
        {line: 6, stack: ['E', 'E'], pos: 4, say: 'match not', color: C.amber},
        {line: 1, stack: ['E', 'E', 'E'], pos: 4},
        {line: 8, stack: ['E', 'E', 'E', 'LIT'], pos: 5, say: 'match false'},
        {line: 6, stack: ['E', 'E'], pos: 5},
        {line: 4, stack: ['E'], pos: 6, say: 'match )'},
      ],
      {codeW: 450},
    );
  },
};

const buildTree: MotionScene = {
  titleHe: 'תוך כדי הקריאות נבנה ה-Syntax Tree',
  durationSec: 28,
  captions: [
    {at: 0, he: 'כל קריאה לפונקציה של Non-terminal מתאימה לצומת בעץ.'},
    {at: 0.25, he: 'כל match מוסיף עלה. הקלט הפעם: ( false or not true )'},
    {at: 0.55, he: 'העץ גדל מלמעלה למטה ומשמאל לימין: Top-down.'},
    {at: 0.82, he: 'כשהשורש חוזר, העץ שלם והעלים הם הקלט.'},
  ],
  rules: [
    {at: 0, he: 'קריאה ל-N() ← צומת N. הקריאות שבתוכה ← הילדים שלו'},
    {at: 0.25, he: 'match(t) ← עלה t'},
    {at: 0.55, he: 'סדר הבנייה: Preorder, כלומר גזירה שמאלית'},
  ],
  checkpoint: {
    questionHe: 'בעץ הזה, איזה צומת נוצר מיד אחרי העלה or ?',
    options: ['ה-E הימני', 'העלה )', 'ה-LIT של true'],
    correct: 0,
    explainHe: 'אחרי OP, הסמל הבא באגף הוא E. הקריאה לו יוצרת את הצומת לפני ילדיו.',
  },
  draw: (ctx, t) => {
    const at = (i: number) => 0.06 + i * 0.058;
    const list: Node[] = [
      {l: 'E', x: 480, y: 30, at: 0.02},
      {l: '(', x: 130, y: 110, p: 0, at: at(0), c: C.green},
      {l: 'E', x: 290, y: 110, p: 0, at: at(1)},
      {l: 'LIT', x: 290, y: 190, p: 2, at: at(2), w: 54},
      {l: 'false', x: 290, y: 270, p: 3, at: at(3), c: C.green, w: 66},
      {l: 'OP', x: 450, y: 110, p: 0, at: at(4)},
      {l: 'or', x: 450, y: 190, p: 5, at: at(5), c: C.green},
      {l: 'E', x: 660, y: 110, p: 0, at: at(6)},
      {l: 'not', x: 580, y: 190, p: 7, at: at(7), c: C.green, w: 54},
      {l: 'E', x: 720, y: 190, p: 7, at: at(8)},
      {l: 'LIT', x: 720, y: 270, p: 9, at: at(9), w: 54},
      {l: 'true', x: 720, y: 350, p: 10, at: at(10), c: C.green, w: 60},
      {l: ')', x: 850, y: 110, p: 0, at: at(11), c: C.green},
    ];
    const last = list.filter((n) => t >= n.at!).pop();
    if (last && t < 0.82) last.c = C.amber;
    nodes(ctx, list, t);
    [1, 4, 6, 8, 11, 12].forEach((n, i) => {
      const k = span(t, 0.82 + i * 0.015, 0.88 + i * 0.015);
      box(ctx, mix(list[n]!.x, 90 + i * 85, k), mix(list[n]!.y, 380, k), list[n]!.l, {w: 66, h: 30, color: C.amber, alpha: k});
    });
  },
};

const backtrack: MotionScene = {
  titleHe: 'Backtracking: מנסים, נכשלים, חוזרים',
  durationSec: 32,
  captions: [
    {at: 0, he: 'איך בוחרים כלל? הדרך הנאיבית: מנסים את החלופות אחת אחת.'},
    {at: 0.2, he: 'A מנסה קודם y w. ה-y מתאים.'},
    {at: 0.42, he: 'אבל אחריו מגיע z ולא w. כישלון.'},
    {at: 0.55, he: 'מחזירים את מצביע הקלט למקום שבו A התחילה, ומנסים את y לבדה.'},
  ],
  rules: [
    {at: 0, he: 'S → x A z ,   A → y w | y'},
    {at: 0.42, he: 'כישלון בחלופה אינו שגיאה: עוד ייתכן שחלופה אחרת תצליח'},
    {at: 0.55, he: 'Backtracking: שומרים את מיקום הקלט לפני כל ניסיון ומשחזרים אותו'},
    {at: 0.85, he: 'רק אם כל החלופות נכשלו, מדווחים כישלון כלפי מעלה'},
  ],
  checkpoint: {
    questionHe: 'S → m B , B → n o | n . על הקלט m n, לאיזה מקום חוזר המצביע אחרי הכישלון?',
    options: ['לתחילת הקלט, לפני m', 'ל-n, שם B התחילה', 'נשאר בסוף הקלט'],
    correct: 1,
    explainHe: 'רק הניסיון של B מבוטל. ההתאמה של m כבר הצליחה ונשארת.',
  },
  draw: (ctx, t) => {
    const pos = span(t, 0.1, 0.16) + span(t, 0.28, 0.34) - span(t, 0.56, 0.66) + span(t, 0.7, 0.76) + span(t, 0.84, 0.9);
    tape(ctx, ['x', 'y', 'z', '$'], 330, 40, pos, 90);
    const fail = t > 0.42 && t < 0.62;
    nodes(ctx, [
      {l: 'S', x: 480, y: 150},
      {l: 'x', x: 340, y: 230, p: 0, at: 0.04, c: t > 0.13 ? C.green : C.blue},
      {l: 'A', x: 480, y: 230, p: 0, at: 0.04},
      {l: 'z', x: 620, y: 230, p: 0, at: 0.04, c: t > 0.87 ? C.green : C.blue},
    ], t);
    const first = 1 - span(t, 0.54, 0.62);
    const sh = shake(t, fail && t < 0.52);
    if (t > 0.2 && first > 0) {
      nodes(ctx, [
        {l: 'A', x: 480, y: 230},
        {l: 'y', x: 420, y: 320, p: 0, at: 0.2, c: t > 0.31 ? C.green : C.blue},
        {l: 'w', x: 540, y: 320, p: 0, at: 0.2, c: fail ? C.red : C.blue},
      ], t, {alpha: first, dx: sh});
    }
    if (t > 0.66) {
      nodes(ctx, [
        {l: 'A', x: 480, y: 230},
        {l: 'y', x: 480, y: 320, p: 0, at: 0.66, c: t > 0.73 ? C.green : C.amber},
      ], t);
    }
    text(ctx, 'w ≠ z', 640, 320, {size: 24, color: C.red, alpha: fail ? 1 : 0});
    text(ctx, 'משחזרים את המצביע', 180, 130, {color: C.amber, alpha: t > 0.55 && t < 0.7 ? 1 : 0});
    text(ctx, 'ניסיון 1:  A → y w', 160, 320, {color: C.blue, alpha: t > 0.2 && t < 0.62 ? 1 : 0});
    text(ctx, 'ניסיון 2:  A → y', 160, 320, {color: C.green, alpha: fade(t, 0.66)});
    box(ctx, 820, 150, 'accept', {w: 130, color: C.green, alpha: fade(t, 0.91), glow: true});
  },
};

const blowup: MotionScene = {
  titleHe: 'המחיר של Backtracking: זמן מעריכי',
  durationSec: 28,
  captions: [
    {at: 0, he: 'בדקדוק הזה שתי החלופות מתחילות ב-a S. רק בסוף מגלים אם צריך b או c.'},
    {at: 0.25, he: 'על aaadccc כל רמה מנתחת את הפנים, נכשלת, ומנתחת אותו שוב.'},
    {at: 0.6, he: 'מספר הקריאות כמעט מוכפל בכל רמה נוספת.'},
    {at: 0.8, he: 'אחרי Left Factoring אין ניסיונות חוזרים: קריאה אחת לכל רמה.'},
  ],
  rules: [
    {at: 0, he: 'S → a S b | a S c | d'},
    {at: 0.6, he: 'על a^n d c^n: ‏2^(n+1) − 1 קריאות ל-S'},
    {at: 0.8, he: 'S → a S R | d ,  R → b | c     ⇒     n+1 קריאות, זמן לינארי'},
  ],
  checkpoint: {
    questionHe: 'לפי אותו דקדוק מקורי, כמה קריאות ל-S יהיו על aaaadcccc ?',
    options: ['9', '16', '31'],
    correct: 2,
    explainHe: 'n = 4, ולכן 2^5 − 1 = 31. לאחר Left Factoring היו רק 5.',
  },
  draw: (ctx, t) => {
    const list: (Node & {d: number})[] = [];
    // preorder of the call tree, so nodes appear in the order the calls are made
    const add = (d: number, lo: number, hi: number, p?: number) => {
      const i = list.length;
      list.push({d, l: 'S', x: (lo + hi) / 2, y: 50 + d * 90, p, w: 40});
      if (d < 3) {
        add(d + 1, lo, (lo + hi) / 2, i);
        add(d + 1, (lo + hi) / 2, hi, i);
      }
    };
    add(0, 30, 730);
    list.forEach((n, i) => {
      n.at = 0.08 + i * 0.045;
      n.c = n.d === 3 ? C.green : C.blue;
    });
    const fixed = span(t, 0.8, 0.86);
    if (fixed < 1) nodes(ctx, list, t, {alpha: 1 - fixed});
    if (fixed > 0) {
      nodes(ctx, [0, 1, 2, 3].map((d) => ({l: 'S', x: 380, y: 50 + d * 90, p: d ? d - 1 : undefined, at: 0.8 + d * 0.035, c: C.green})), t);
    }
    const count = t < 0.8 ? list.filter((n) => t >= n.at!).length : Math.min(4, 1 + Math.floor((t - 0.8) / 0.035));
    box(ctx, 850, 90, `calls: ${count}`, {w: 160, h: 56, color: t < 0.8 ? C.red : C.green, size: 24, glow: true});
    text(ctx, 'a a a d c c c', 850, 170, {size: 20, color: C.amber});
    text(ctx, 'a S b ✗', 850, 240, {color: C.red, alpha: t > 0.25 && t < 0.8 ? 1 : 0});
    text(ctx, 'a S c ✓', 850, 275, {color: C.green, alpha: t > 0.35 && t < 0.8 ? 1 : 0});
  },
};

const predictive: MotionScene = {
  titleHe: 'בלי ניחושים: FIRST ו-FOLLOW בוחרים',
  durationSec: 34,
  captions: [
    {at: 0, he: 'במקום לנסות, בודקים איזו חלופה יכולה להתחיל ב-Token הנוכחי.'},
    {at: 0.2, he: 'A מתחיל ב-plus, לכן על plus בוחרים plus num A.'},
    {at: 0.55, he: 'על נקודה-פסיק אף חלופה לא מתחילה כך, אבל הוא יכול לבוא אחרי A.'},
    {at: 0.75, he: 'אז בוחרים A → ε: חוזרים בלי לצרוך דבר, ו-S עושה match.'},
  ],
  rules: [
    {at: 0, he: 'בוחרים A → α אם current ∈ FIRST(α)'},
    {at: 0.55, he: 'או אם ε ∈ FIRST(α) וגם current ∈ FOLLOW(A)'},
    {at: 0.75, he: 'FIRST(+ num A) = { + } ,  FOLLOW(A) = { ; }. זרות, אין צורך ב-Backtracking'},
    {at: 0.88, he: 'זה הבסיס למנתח LL(1). אם הקבוצות נחתכות, אולי נדרש lookahead ארוך יותר'},
  ],
  checkpoint: {
    questionHe: 'B → , id B | ε , ו-FOLLOW(B) = { ) }. מה תעשה B() כש-current הוא id?',
    options: ['תבחר B → ε', 'תדווח error', 'תבחר B → , id B'],
    correct: 1,
    explainHe: 'id אינו ב-FIRST(, id B) = { , } ואינו ב-FOLLOW(B), ולכן אין כלל מתאים.',
  },
  draw: (ctx, t) => {
    trace(
      ctx,
      t,
      ['void S() { A(); match(SEMI); }', 'void A() {', '  if (current == PLUS) {   // FIRST', '    match(PLUS); match(NUM); A();', '  } else if (current == SEMI) {', '    return;               // ε, FOLLOW', '  } else error; }'],
      ['+', 'num', '+', 'num', ';', '$'],
      [
        {line: 0, stack: ['S'], pos: 0},
        {line: 2, stack: ['S', 'A'], pos: 0, say: '+ ∈ FIRST'},
        {line: 3, stack: ['S', 'A'], pos: 2},
        {line: 2, stack: ['S', 'A', 'A'], pos: 2, say: '+ ∈ FIRST'},
        {line: 3, stack: ['S', 'A', 'A'], pos: 4},
        {line: 4, stack: ['S', 'A', 'A', 'A'], pos: 4, say: '; ∈ FOLLOW', color: C.amber},
        {line: 5, stack: ['S', 'A', 'A', 'A'], pos: 4, say: 'A → ε', color: C.amber},
        {line: 3, stack: ['S', 'A', 'A'], pos: 4},
        {line: 3, stack: ['S', 'A'], pos: 4},
        {line: 0, stack: ['S'], pos: 5, say: 'match ;'},
      ],
      {codeW: 440},
    );
  },
};

const eofScene: MotionScene = {
  titleHe: 'לא לשכוח: לוודא שהגענו ל-$',
  durationSec: 22,
  captions: [
    {at: 0, he: 'הקלט הוא true false. ברור שזה לא ביטוי חוקי.'},
    {at: 0.2, he: 'E רואה true, מתאימה אותו וחוזרת בהצלחה. היא לא מסתכלת הלאה.'},
    {at: 0.52, he: 'בלי בדיקה נוספת התוכנית תדפיס OK, למרות שנשאר קלט.'},
    {at: 0.74, he: 'לכן אחרי הקריאה לסמל ההתחלה דורשים match של $.'},
  ],
  rules: [
    {at: 0.52, he: 'הצלחה של S() מוכיחה רק שתחילית של הקלט נגזרת מ-S'},
    {at: 0.74, he: 'main:  E();  match($);'},
  ],
  checkpoint: {
    questionHe: 'עם match($), על איזה קלט ה-match הזה הוא שמגלה את השגיאה?',
    options: ['( true )  )', '( true', 'not and'],
    correct: 0,
    explainHe: 'ב-( true ) ) הפונקציה E מסיימת בהצלחה ונשאר ). בשני האחרים השגיאה מתגלה בתוך הפונקציות.',
  },
  draw: (ctx, t) => {
    const fix = t > 0.74;
    code(ctx, 40, 60, ['int main() {', '  current = next_token();', '  E();', fix ? '  match($);' : '  // ???', '  print("OK");', '}'], {
      w: 380,
      lineH: 34,
      size: 18,
      active: t < 0.2 ? 1 : t < 0.52 ? 2 : t < 0.63 ? 3 : t < 0.74 ? 4 : 3,
      color: fix ? C.green : C.amber,
    });
    tape(ctx, ['true', 'false', '$'], 560, 90, span(t, 0.3, 0.4), 120, 'current');
    box(ctx, 620, mix(320, 200, span(t, 0.22, 0.32)), 'E()', {w: 100, color: C.violet, alpha: t > 0.2 && t < 0.52 ? 1 : 0, glow: true});
    box(ctx, 680, 270, 'OK ?!', {w: 160, h: 56, color: C.red, size: 26, alpha: t > 0.63 && !fix ? 1 : 0, glow: true});
    box(ctx, 680 + shake(t, fix && t < 0.86), 270, 'syntax error', {w: 220, h: 56, color: C.green, alpha: fade(t, 0.8), glow: true});
    text(ctx, 'false ≠ $', 680, 340, {size: 22, color: C.green, alpha: fade(t, 0.83)});
  },
};

const iterative: MotionScene = {
  titleHe: 'Left Recursion בקוד: לולאה שבונה AST',
  durationSec: 34,
  captions: [
    {at: 0, he: 'את T → T / F | F מממשים בלי רקורסיה עצמית: קוראים ל-F ואז לולאה.'},
    {at: 0.25, he: 'כל עוד ה-Token הוא חילוק, צורכים אותו וקוראים ל-F שוב.'},
    {at: 0.5, he: 'העץ שנבנה עד עכשיו נעשה הבן השמאלי של הצומת החדש.'},
    {at: 0.8, he: 'כך מקבלים אסוציאטיביות שמאלית: קודם 40 חלקי 4, ואז חלקי 2.'},
  ],
  rules: [
    {at: 0, he: 'A → A α | β :   β();  while (current ∈ FIRST(α)) { α(); }'},
    {at: 0.5, he: 'בכל איטרציה: n = new Node(op, n, right)'},
    {at: 0.8, he: 'אין קריאה רקורסיבית בלי צריכת קלט, והעץ נוטה שמאלה כנדרש'},
  ],
  checkpoint: {
    questionHe: 'מה ייבנה אם בלולאה כותבים n = new Node(DIV, F(), n) על 40 / 4 / 2 ?',
    options: ['אותו עץ', 'עץ שהבנים בו הפוכים: 2 / (4 / 40)', 'לולאה אינסופית'],
    correct: 1,
    explainHe: 'בסיבוב הראשון 4 / 40, ובשני 2 / (4 / 40). סדר הבנים קובע משמעות.',
  },
  draw: (ctx, t) => {
    const step = t < 0.12 ? 0 : t < 0.25 ? 1 : t < 0.38 ? 2 : t < 0.5 ? 3 : t < 0.62 ? 2 : t < 0.74 ? 3 : 4;
    code(ctx, 20, 30, ['Node* T() {', '  Node* n = F();', '  while (current == DIV) {', '    match(DIV); n = new Node(DIV, n, F());', '  }', '  return n; }'], {
      w: 480,
      lineH: 32,
      active: [1, 1, 2, 3, 5][step],
    });
    const pos = span(t, 0.12, 0.18) + 2 * span(t, 0.4, 0.48) + 2 * span(t, 0.64, 0.72);
    tape(ctx, ['40', '/', '4', '/', '2', '$'], 90, 280, pos, 64, 'current');
    const a = span(t, 0.5, 0.56);
    const b = span(t, 0.74, 0.82);
    // the existing subtree slides down-left to become the left child of the new root
    const k = span(t, 0.38, 0.5);
    const m = span(t, 0.62, 0.74);
    const rootX = mix(mix(730, 690, k), 650, m);
    const rootY = mix(mix(80, 180, k), 280, m);
    const d1: Pt = [mix(730, 770, m), mix(80, 180, m)];
    if (t > 0.38) {
      line(ctx, d1, [rootX, rootY], {k});
      line(ctx, d1, [mix(770, 850, m), mix(180, 280, m)], {k});
    }
    if (t > 0.62) {
      line(ctx, [730, 80], d1, {k: m});
      line(ctx, [730, 80], [850, 180], {k: m});
    }
    if (t > 0.38) box(ctx, d1[0], d1[1], '/', {w: 46, color: C.violet, alpha: k, glow: step === 3 && t < 0.62});
    if (t > 0.62) {
      box(ctx, 730, 80, '/', {w: 46, color: C.violet, alpha: m, glow: true});
      box(ctx, 850, mix(280, 180, m), '2', {w: 46, color: C.green, alpha: m});
    }
    box(ctx, rootX, rootY, '40', {w: 50, color: C.green, alpha: fade(t, 0.08)});
    if (t > 0.38) box(ctx, mix(770, 850, m), mix(180, 280, m) + (1 - a) * 30, '4', {w: 46, color: C.green, alpha: k});
    text(ctx, '(40 / 4) / 2 = 5', 730, 370, {size: 22, color: C.amber, alpha: b});
  },
};

const callCount: MotionScene = {
  titleHe: 'ספירת קריאות, כמו במבחן',
  durationSec: 35,
  captions: [
    {at: 0, he: 'L ו-T רקורסיביים שמאלית, לכן הם פונקציות איטרטיביות עם while.'},
    {at: 0.15, he: 'L קוראת ל-C פעם אחת, ועוד פעם אחרי כל נקודה-פסיק.'},
    {at: 0.4, he: 'T קוראת ל-F פעם אחת, ועוד פעם אחרי כל כוכבית.'},
    {at: 0.82, he: 'סופרים לפי הקוד האיטרטיבי ולא לפי עץ הגזירה של הדקדוק המקורי.'},
  ],
  rules: [
    {at: 0, he: 'L → L ; C | C     C → id := T     T → T * F | F     F → id | num'},
    {at: 0.15, he: 'פונקציה איטרטיבית: אחת לכל משתנה עם Left Recursion ישירה (כאן L, T)'},
    {at: 0.82, he: 'האיטרציה של while אינה קריאה נוספת ל-L או ל-T'},
  ],
  checkpoint: {
    questionHe: 'על הקלט x := 1 * 2 * 3 , כמה פעמים ייקראו T ו-F ?',
    options: ['T: 1 , F: 3', 'T: 3 , F: 3', 'T: 1 , F: 1'],
    correct: 0,
    explainHe: 'יש השמה אחת, לכן T נקראת פעם. F נקראת לפני הלולאה ובכל אחת משתי האיטרציות.',
  },
  draw: (ctx, t) => {
    const lines = ['L() { C(); while (cur==SEMI) {match(SEMI); C();} }', 'C() { match(ID); match(ASSIGN); T(); }', 'T() { F(); while (cur==MUL) {match(MUL); F();} }', 'F() { match(ID or NUM); }'];
    const toks = ['a', ':=', 'b', '*', '2', ';', 'c', ':=', 'd', '$'];
    // [active line, consumed tokens, L, C, T, F]
    const steps = [
      [0, 0, 1, 0, 0, 0], [1, 2, 1, 1, 0, 0], [2, 2, 1, 1, 1, 0], [3, 3, 1, 1, 1, 1], [2, 4, 1, 1, 1, 1], [3, 5, 1, 1, 1, 2],
      [0, 6, 1, 1, 1, 2], [1, 8, 1, 2, 1, 2], [2, 8, 1, 2, 2, 2], [3, 9, 1, 2, 2, 3], [0, 9, 1, 2, 2, 3],
    ];
    const i = Math.max(0, stepAt(t, steps.length, 0.05, 0.86));
    const s = steps[i]!;
    const prev = steps[Math.max(0, i - 1)]!;
    code(ctx, 180, 20, lines, {w: 600, lineH: 34, size: 17, active: s[0]});
    const u = 0.05 + (i * 0.81) / steps.length;
    tape(ctx, toks, 190, 210, mix(prev[1]!, s[1]!, span(t, u, u + 0.04)), 64, 'cur');
    ['L', 'C', 'T', 'F'].forEach((n, j) => {
      const v = s[j + 2]!;
      const hit = v !== prev[j + 2] && t < u + 0.05;
      box(ctx, 250 + j * 155, 340 - (hit ? 12 : 0), `${n}() : ${v}`, {w: 130, h: 52, color: hit ? C.amber : C.blue, glow: hit, size: 22});
    });
    text(ctx, 'iterative: 2', 870, 340, {color: C.green, alpha: fade(t, 0.86)});
  },
};

const deferred: MotionScene = {
  titleHe: 'הכרעה למפרע: מעבירים תת-עץ כארגומנט',
  durationSec: 35,
  captions: [
    {at: 0, he: 'S היא השמה או ביטוי, ושתיהן מתחילות ב-P. אי אפשר להחליט מראש.'},
    {at: 0.18, he: 'פתרון: קוראים קודם ל-P ושומרים את העץ. רק אז מסתכלים על ה-Token.'},
    {at: 0.5, he: 'אין כאן השמה, אז זה ביטוי. את ה-P כבר קראנו, ולכן מעבירים אותו ל-E.'},
    {at: 0.78, he: 'E לא קוראת ל-P שוב: היא משתמשת בעץ שקיבלה כאופרנד השמאלי.'},
  ],
  rules: [
    {at: 0, he: 'S → P := S | E     E → P + E | P     P → P [ num ] | id'},
    {at: 0.18, he: 'Left Factoring בקוד: מנתחים את התחילית המשותפת פעם אחת ואז מכריעים'},
    {at: 0.5, he: 'התת-עץ שכבר נבנה יורד כפרמטר: E(left)'},
    {at: 0.78, he: 'P רקורסיבי שמאלית, לכן P() היא פונקציה איטרטיבית'},
  ],
  checkpoint: {
    questionHe: 'בשורה האחרונה של S כתוב return E(); במקום return E(left); ו-E() קוראת בעצמה ל-P. מה הבעיה?',
    options: ['אין בעיה', 'ה-P שכבר נצרך הולך לאיבוד ו-E מנסה לקרוא P נוסף', 'נוצרת Left Recursion'],
    correct: 1,
    explainHe: 'הקלט של P כבר נצרך. E תתחיל מה-Token שאחריו, והעץ של left לא יופיע בתוצאה.',
  },
  draw: (ctx, t) => {
    code(ctx, 20, 20, ['Node* S() {', '  Node* left = P();', '  if (current == ASSIGN) {', '    match(ASSIGN);', '    return new Node(ASGN, left, S()); }', '  return E(left); }', 'Node* E(Node* left) {', '  if (current == PLUS) {', '    match(PLUS);', '    return new Node(ADD, left, E(P())); }', '  return left; }'], {
      w: 470,
      lineH: 26,
      size: 16,
      active: t < 0.18 ? 0 : t < 0.36 ? 1 : t < 0.5 ? 2 : t < 0.66 ? 5 : t < 0.78 ? 7 : 9,
    });
    const pos = 4 * span(t, 0.2, 0.34) + span(t, 0.78, 0.82) + span(t, 0.84, 0.88);
    tape(ctx, ['x', '[', '1', ']', '+', 'y', '$'], 540, 40, pos, 60, 'current');
    const down = span(t, 0.55, 0.7);
    const join = span(t, 0.86, 0.95);
    const px = mix(720, 640, join);
    const py = mix(mix(150, 260, down), 290, join);
    if (t > 0.3) {
      line(ctx, [px, py], [px - 50, py + 60], {});
      line(ctx, [px, py], [px + 50, py + 60], {});
      box(ctx, px, py, 'INDEX', {w: 90, color: C.amber, glow: down > 0 && down < 1});
      box(ctx, px - 50, py + 60, 'x', {w: 46, color: C.green});
      box(ctx, px + 50, py + 60, '1', {w: 46, color: C.green});
    }
    box(ctx, 860, 150, 'S()', {w: 80, color: C.violet});
    box(ctx, 860, 260, 'E(left)', {w: 110, color: C.violet, alpha: fade(t, 0.52)});
    text(ctx, 'left', px - 80, py, {color: C.amber, alpha: t > 0.34 && t < 0.86 ? 1 : 0});
    if (join > 0) {
      line(ctx, [720, 200], [px, py - 20], {k: join});
      line(ctx, [720, 200], [800, 290], {k: join});
      box(ctx, 720, 200, 'ADD', {w: 80, color: C.amber, alpha: join, glow: true});
      box(ctx, 800, 290, 'y', {w: 46, color: C.green, alpha: join});
    }
  },
};

export const LESSONS: RoomLessons = {
  '02-recursive-descent.cfg-parse-tree-ast': [tokensToTree, regexLimit, cfgDef, parensCfg, leftmost, parseTree, ambiguity, ambiguityParens, layers, astScene, chomsky, topBottom],
  '02-recursive-descent.left-recursion-and-factoring': [commonPrefix, leftFactor, nestedFactor, firstFollow, whyLeftRec, removeLR, manyAlts, indirectLR, lrPrice],
  '02-recursive-descent.backtracking-and-recursive-descent': [matchScene, boolTrace, buildTree, backtrack, blowup, predictive, eofScene, iterative, callCount, deferred],
};
