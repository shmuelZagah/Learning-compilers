import {box, C, code, line, mix, span, stepAt, table, text, type Ctx, type MotionScene, type Pt, type RoomLessons} from '../kit';

const scene = (
  titleHe: string,
  durationSec: number,
  captions: [number, string][],
  rules: [number, string][],
  draw: MotionScene['draw'],
  question?: [q: string, options: string[], correct: number, explain: string],
): MotionScene => ({
  titleHe,
  durationSec,
  captions: captions.map(([at, he]) => ({at, he})),
  rules: rules.map(([at, he]) => ({at, he})),
  draw,
  checkpoint: question && {questionHe: question[0], options: question[1], correct: question[2], explainHe: question[3]},
});

const fly = (ctx: Ctx, a: Pt, b: Pt, k: number, label: string, color: string = C.amber, w = 90) => {
  if (k > 0 && k < 1) box(ctx, mix(a[0], b[0], k), mix(a[1], b[1], k), label, {w, h: 30, color, size: 16});
};

/** The loop used by both reaching definitions and liveness. */
const loopCfg = (ctx: Ctx, active: number) => {
  const col = (i: number) => (i === active ? C.amber : C.blue);
  box(ctx, 180, 50, 'B1: i=0; s=0', {w: 230, color: col(0), glow: active === 0});
  box(ctx, 180, 145, 'B2: if i<n', {w: 230, color: col(1), glow: active === 1});
  box(ctx, 180, 250, 'B3: s=s+i; i=i+1', {w: 250, color: col(2), glow: active === 2});
  box(ctx, 180, 350, 'B4: print s', {w: 230, color: col(3), glow: active === 3});
  line(ctx, [180, 75], [180, 120], {arrow: true});
  line(ctx, [180, 170], [180, 225], {arrow: true});
  line(ctx, [52, 250], [62, 150], {arrow: true, bend: -45, color: C.amber});
  line(ctx, [297, 150], [297, 345], {arrow: true, bend: -100, color: C.dim});
};

type Step = [block: number, row: number, col: number, value: string];
const iterate = (ctx: Ctx, t: number, head: string[], steps: Step[], from: number, to: number) => {
  const n = stepAt(t, steps.length, from, to);
  const rows = [head, ['B1', '', ''], ['B2', '', ''], ['B3', '', ''], ['B4', '', '']];
  for (let i = 0; i <= n; i++) {
    const [, r, c, v] = steps[i]!;
    rows[r]![c] = v;
  }
  const cur = n >= 0 && t < to ? steps[n]! : undefined;
  loopCfg(ctx, cur ? cur[0] : -1);
  table(ctx, 450, 80, rows, {colW: [90, 190, 190], rowH: 52, size: 19, mark: (r, c) => (cur && cur[1] === r && cur[2] === c ? C.amber : undefined)});
};

const reaching = scene(
  'Reaching Definitions עד נקודת שבת',
  46,
  [
    [0, 'אילו הגדרות יכולות להגיע לכל נקודה? נסמן d1: i=0, d2: s=0, d3: s=s+i, d4: i=i+1.'],
    [0.15, 'סבב ראשון: זורמים קדימה. מהקשת החוזרת עוד לא ידוע כלום.'],
    [0.5, 'סבב שני: ההגדרות מהלולאה חוזרות ל־B2.'],
    [0.82, 'שום קבוצה לא משתנה יותר: הגענו ל־fixpoint.'],
  ],
  [
    [0, 'in[B] = ⋃ out[P] על כל הקודמים'],
    [0.15, 'out[B] = gen[B] ∪ (in[B] − kill[B])'],
    [0.5, 'May analysis: איחוד, מתחילים מקבוצות ריקות'],
    [0.82, 'עוצרים כשסבב שלם לא משנה דבר'],
  ],
  (ctx, t) => {
    iterate(ctx, t, ['', 'in', 'out'], [
      [0, 1, 1, '∅'], [0, 1, 2, 'd1 d2'], [1, 2, 1, 'd1 d2'], [1, 2, 2, 'd1 d2'], [2, 3, 1, 'd1 d2'], [2, 3, 2, 'd3 d4'], [3, 4, 1, 'd1 d2'], [3, 4, 2, 'd1 d2'],
      [1, 2, 1, 'd1 d2 d3 d4'], [1, 2, 2, 'd1 d2 d3 d4'], [2, 3, 1, 'd1 d2 d3 d4'], [3, 4, 1, 'd1 d2 d3 d4'], [3, 4, 2, 'd1 d2 d3 d4'],
    ], 0.15, 0.82);
  },
  ['בלוק עם d5: s=7. מה הוא "הורג"?', ['את כל ההגדרות בתוכנית', 'את ההגדרות האחרות של s', 'כלום'], 1, 'kill = שאר ההגדרות של אותו משתנה.'],
);

const liveness = scene(
  'Live Variables: אותו גרף, לאחור',
  42,
  [
    [0, 'משתנה חי אם ייתכן שיקראו אותו לפני שידרסו אותו.'],
    [0.15, 'מתחילים מהסוף וזורמים נגד כיוון הקשתות.'],
    [0.55, 'סבב שני: n חי גם בתוך הלולאה, כי חוזרים לתנאי.'],
    [0.82, 'בכניסה לתוכנית רק n חי.'],
  ],
  [
    [0.15, 'out[B] = ⋃ in[S] על כל העוקבים'],
    [0.3, 'in[B] = use[B] ∪ (out[B] − def[B])'],
    [0.82, 'Backward + May. שימוש: הקצאת רגיסטרים ו־dead code'],
  ],
  (ctx, t) => {
    iterate(ctx, t, ['', 'out', 'in'], [
      [3, 4, 1, '∅'], [3, 4, 2, 's'], [2, 3, 1, '∅'], [2, 3, 2, 's i'], [1, 2, 1, 's i'], [1, 2, 2, 's i n'], [0, 1, 1, 's i n'], [0, 1, 2, 'n'],
      [2, 3, 1, 's i n'], [2, 3, 2, 's i n'], [1, 2, 1, 's i n'],
    ], 0.15, 0.82);
  },
  ['ב־x = x + 1, כאשר out = {y}. מהו in?', ['{y}', '{x, y}', '{x}'], 1, 'use={x}, ולכן x חי לפני ההוראה.'],
);

const available = scene(
  'Available Expressions: ניתוח Must',
  38,
  [
    [0, 'ביטוי זמין אם בכל מסלול חישבו אותו, ואף אופרנד לא השתנה מאז.'],
    [0.2, 'משמאל מחשבים c+d, ו־a+b עדיין זמין.'],
    [0.4, 'מימין a משתנה, ולכן a+b נהרס.'],
    [0.65, 'במיזוג לוקחים חיתוך: רק מה שזמין בשני המסלולים.'],
  ],
  [
    [0, 'Must analysis: in[B] = ⋂ out[P]'],
    [0.4, 'השמה ל־a הורגת כל ביטוי שמשתמש ב־a'],
    [0.65, 'אתחול: entry = ∅, כל השאר = כל הביטויים'],
    [0.8, 'שימוש: Common Subexpression Elimination'],
  ],
  (ctx, t) => {
    box(ctx, 480, 50, 'B1: x = a+b', {w: 220});
    box(ctx, 260, 200, 'B2: y = c+d', {w: 220, color: C.green});
    box(ctx, 700, 200, 'B3: a = 1; z = c+d', {w: 260, color: C.pink});
    box(ctx, 480, 345, 'B4: w = a+b + c+d', {w: 260, color: C.violet});
    line(ctx, [430, 75], [280, 175], {arrow: true});
    line(ctx, [530, 75], [680, 175], {arrow: true});
    line(ctx, [280, 225], [420, 320], {arrow: true});
    line(ctx, [680, 225], [540, 320], {arrow: true});
    const set = (x: number, y: number, s: string, at: number, color: string) => box(ctx, x, y, s, {w: 160, h: 34, color, size: 17, alpha: span(t, at, at + 0.05)});
    set(690, 50, '{a+b}', 0.08, C.amber);
    set(110, 260, '{a+b, c+d}', 0.22, C.green);
    set(860, 260, '{c+d}', 0.45, C.pink);
    fly(ctx, [110, 260], [200, 345], span(t, 0.65, 0.74), '{a+b,c+d}', C.green, 150);
    fly(ctx, [860, 260], [760, 345], span(t, 0.65, 0.74), '{c+d}', C.pink, 150);
    set(760, 345, 'in = {c+d}', 0.75, C.amber);
  },
  ['למה כאן משתמשים בחיתוך ולא באיחוד?', ['כי צריך הבטחה שהערך קיים בכל מסלול', 'כי זה מהיר יותר', 'כי הניתוח הולך לאחור'], 0, 'החלפת חישוב בערך קודם בטוחה רק אם הוא חושב תמיד.'],
);

const lattice = scene(
  'סריג: למה זה תמיד נעצר',
  34,
  [
    [0, 'כל קבוצה אפשרית היא נקודה, והקשתות הן הכלה.'],
    [0.2, 'בניתוח May מתחילים בתחתית.'],
    [0.35, 'פונקציית מעבר מונוטונית מזיזה אותנו רק למעלה.'],
    [0.75, 'הגובה סופי, ולכן מוכרחים להיעצר.'],
  ],
  [
    [0, 'Lattice: לכל זוג יש join (⊔) ו־meet (⊓)'],
    [0.35, 'מונוטוניות: x ⊑ y ⇒ f(x) ⊑ f(y)'],
    [0.75, 'מונוטוני + גובה סופי ⇒ Least Fixed Point'],
    [0.85, 'קירוב שמרני: עדיף "אולי" מאשר לפספס'],
  ],
  (ctx, t) => {
    const P: [string, Pt][] = [
      ['∅', [480, 350]], ['{d1}', [280, 250]], ['{d2}', [480, 250]], ['{d3}', [680, 250]],
      ['{d1,d2}', [280, 145]], ['{d1,d3}', [480, 145]], ['{d2,d3}', [680, 145]], ['{d1,d2,d3}', [480, 45]],
    ];
    ([[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 4], [2, 6], [3, 5], [3, 6], [4, 7], [5, 7], [6, 7]] as const).forEach(([a, b]) => line(ctx, P[a]![1], P[b]![1], {color: C.dim}));
    const path = [0, 1, 4, 7];
    const n = t < 0.2 ? -1 : t < 0.38 ? 0 : t < 0.52 ? 1 : t < 0.66 ? 2 : 3;
    P.forEach(([s, p], i) => {
      const on = path.slice(0, n + 1).includes(i);
      box(ctx, p[0], p[1], s, {w: 120, h: 38, color: on ? C.amber : C.blue, glow: on && path[n] === i, size: 17});
    });
    text(ctx, '⊤', 620, 45, {color: C.dim, size: 24});
    text(ctx, '⊥', 620, 350, {color: C.dim, size: 24});
    if (n > 0) text(ctx, `iteration ${n}`, 130, 190, {color: C.amber, size: 22});
  },
  ['בניתוח May על 10 הגדרות, כמה פעמים לכל היותר קבוצה של בלוק אחד יכולה לגדול?', ['10', '1024', 'אין חסם'], 0, 'כל גדילה מוסיפה לפחות הגדרה אחת.'],
);

const constants = scene(
  'Constant Propagation',
  36,
  [
    [0, 'לכל משתנה שומרים: קבוע ידוע, או ⊤ (לא קבוע).'],
    [0.2, 'אם כל האופרנדים קבועים, מחשבים כבר עכשיו.'],
    [0.5, 'בשני הענפים z מקבל ערכים שונים.'],
    [0.72, 'במיזוג ערכים שונים הופכים ל־⊤, ו־y נשאר קבוע.'],
  ],
  [
    [0, 'ערך לכל משתנה: c או ⊤'],
    [0.2, 'out = in[x ↦ eval(e, in)]'],
    [0.72, 'merge: c ⊔ c = c ; c1 ⊔ c2 = ⊤'],
  ],
  (ctx, t) => {
    const lines = ['x = 2', 'y = x * 3', 'if (?) z = 1', 'else   z = 2', 'w = y + z'];
    const done = [0.08, 0.25, 0.5, 0.58, 0.82].filter((a) => a <= t).length;
    code(ctx, 60, 80, lines, {w: 280, lineH: 46, size: 20, active: done - 1});
    const merged = t > 0.72;
    table(ctx, 430, 100, [
      ['', 'x', 'y', 'z', 'w'],
      ['value', done >= 1 ? '2' : '', done >= 2 ? '6' : '', merged ? '⊤' : done >= 4 ? '2' : done >= 3 ? '1' : '', done >= 5 ? '⊤' : ''],
    ], {colW: 90, rowH: 56, size: 24, mark: (r, c) => (r === 1 && c === 3 && merged ? C.red : undefined)});
    box(ctx, 650, 300, 'y = x*3  →  y = 6', {w: 280, color: C.green, alpha: span(t, 0.3, 0.36)});
  },
  ['if(?) k=5; else k=5; מהו k אחרי המיזוג?', ['⊤', '5', 'לא מוגדר'], 1, 'אותו קבוע משני הצדדים.'],
);

// ---------- SSA ----------
const ssaLine = scene(
  'SSA: כל משתנה מוגדר פעם אחת',
  34,
  [
    [0, 'כאן p ו־q מקבלים ערך יותר מפעם אחת.'],
    [0.2, 'בכל הגדרה נותנים שם חדש, והשימושים פונים לשם האחרון.'],
    [0.75, 'עכשיו לכל שימוש יש בדיוק הגדרה אחת.'],
  ],
  [
    [0.2, 'Static Single Assignment: שם חדש לכל הגדרה'],
    [0.75, 'ה־def של כל שימוש ידוע מהשם: אופטימיזציות פשוטות בהרבה'],
  ],
  (ctx, t) => {
    const before = ['p = a + b', 'q = p - c', 'p = q * d', 'q = p + e'];
    const after = ['p1 = a + b', 'q1 = p1 - c', 'p2 = q1 * d', 'q2 = p2 + e'];
    code(ctx, 80, 90, before, {w: 260, lineH: 50, size: 22});
    const n = stepAt(t, 4, 0.2, 0.75);
    code(ctx, 600, 90, after, {w: 260, lineH: 50, size: 22, show: n + 1});
    if (n >= 0 && t < 0.75) fly(ctx, [340, 122 + n * 50], [610, 122 + n * 50], (t - 0.2 - n * 0.1375) / 0.1375, after[n]!.slice(0, 2), C.amber, 60);
    for (const [from, at] of [[0, 0.78], [1, 0.84], [2, 0.9]] as const) line(ctx, [862, 122 + from * 50], [862, 172 + from * 50], {arrow: true, color: C.green, bend: -40, k: span(t, at, at + 0.05)});
  },
  ['x=1; x=x+1; y=x. ב־SSA, מה נכתב בשורה האחרונה?', ['y1 = x1', 'y1 = x2', 'y1 = x'], 1, 'x2 היא ההגדרה האחרונה.'],
);

const phi = scene(
  'פונקציית Φ: מיזוג מסלולים ולולאות',
  40,
  [
    [0, 'אחרי if, איזה x צריך לקרוא?'],
    [0.18, 'Φ בוחרת לפי המסלול שבו הגענו.'],
    [0.55, 'גם בראש לולאה יש מיזוג: מהכניסה ומסוף הגוף.'],
  ],
  [
    [0.18, 'x3 = Φ(x1, x2) בתחילת בלוק שמתמזגים אליו'],
    [0.55, 'לולאה: i2 = Φ(i1, i3) בראש הלולאה'],
    [0.85, 'Φ אינה הוראת מכונה: מתורגמת להעתקות בקשתות'],
  ],
  (ctx, t) => {
    if (t < 0.52) {
      box(ctx, 480, 45, 'if (flag)', {w: 180});
      box(ctx, 280, 170, 'x1 = 42', {w: 180, color: C.green});
      box(ctx, 680, 170, 'x2 = 73', {w: 180, color: C.pink});
      box(ctx, 480, 310, 'x3 = Φ(x1, x2);  y = x3', {w: 340, color: C.amber});
      line(ctx, [440, 70], [300, 145], {arrow: true});
      line(ctx, [520, 70], [660, 145], {arrow: true});
      line(ctx, [280, 195], [420, 285], {arrow: true});
      line(ctx, [680, 195], [540, 285], {arrow: true});
      fly(ctx, [280, 170], [420, 300], span(t, 0.22, 0.32), '42', C.green, 60);
      fly(ctx, [680, 170], [540, 300], span(t, 0.36, 0.46), '73', C.pink, 60);
    } else {
      box(ctx, 480, 45, 'i1 = 0', {w: 180, color: C.green});
      box(ctx, 480, 160, 'i2 = Φ(i1, i3)', {w: 260, color: C.amber});
      box(ctx, 480, 280, 'i3 = i2 + 1', {w: 220, color: C.pink});
      line(ctx, [480, 70], [480, 135], {arrow: true});
      line(ctx, [480, 185], [480, 255], {arrow: true});
      line(ctx, [365, 280], [345, 170], {arrow: true, bend: -90, color: C.amber});
      const step = Math.min(3, Math.floor(span(t, 0.56, 0.98) * 4));
      text(ctx, `i2 = ${step}`, 720, 160, {color: C.amber, size: 28});
      const k = (span(t, 0.56, 0.98) * 4) % 1;
      if (t > 0.56 && t < 0.98) box(ctx, step === 0 ? 480 : 300, step === 0 ? mix(60, 145, k) : mix(280, 170, k), `${step}`, {w: 44, h: 28, color: C.green});
    }
  },
  ['בכמה מקומות אפשר להגדיר את השם x3 בקוד SSA?', ['אחד', 'שניים', 'כמה שרוצים'], 0, 'זו ההגדרה של SSA.'],
);

const cleanup = scene(
  'CSE, Copy Propagation ו־Dead Code',
  42,
  [
    [0, 'שלוש אופטימיזציות שמזינות זו את זו.'],
    [0.15, 'a+b כבר חושב, ולכן מעתיקים במקום לחשב.'],
    [0.4, 'במקום y משתמשים ישר ב־x.'],
    [0.65, 'עכשיו אף אחד לא קורא את y, ולכן מוחקים אותו.'],
  ],
  [
    [0.15, 'CSE: אם e זמין, מחליפים את החישוב בערך'],
    [0.4, 'Copy propagation: אחרי y=x משתמשים ב־x'],
    [0.65, 'Dead code: השמה למשתנה שאינו חי'],
    [0.85, 'אופטימיזציה חייבת לשמר את ההתנהגות הנצפית'],
  ],
  (ctx, t) => {
    const lines = ['x = a + b', t > 0.22 ? 'y = x' : 'y = a + b', t > 0.48 ? 'z = x * 2' : 'z = y * 2', 'return z'];
    code(ctx, 320, 90, lines, {w: 320, lineH: 52, size: 24});
    const hl = t > 0.65 ? 1 : t > 0.4 ? 2 : t > 0.15 ? 1 : -1;
    if (hl >= 0) box(ctx, 480, 123 + hl * 52, '', {w: 310, h: 46, color: t > 0.65 ? C.red : C.green, fill: 'rgba(251,191,36,0.08)'});
    line(ctx, [345, 175], [545, 175], {color: C.red, width: 4, k: span(t, 0.72, 0.8)});
    [['CSE', 0.15], ['copy prop', 0.4], ['dead code', 0.65]].forEach(([s, at], i) => box(ctx, 130, 120 + i * 80, s as string, {w: 160, color: t > (at as number) ? C.amber : C.dim}));
  },
  ['x=a+b; a=0; y=a+b. אפשר להחליף ל־y=x?', ['כן', 'לא'], 1, 'a השתנה, ולכן הביטוי כבר לא זמין.'],
);

const alias = scene(
  'מערכים ו־Aliasing',
  34,
  [
    [0, 'קראנו a[i], ואחר כך כתבנו ל־a[j].'],
    [0.2, 'אם i שווה ל־j, הערך של a[i] השתנה.'],
    [0.55, 'המהדר לא יודע, ולכן מניח את הגרוע: כל המערך קיבל גרסה חדשה.'],
  ],
  [
    [0.2, 'Alias: שתי דרכים להגיע לאותו תא'],
    [0.55, 'ב־SSA כל כתיבה למערך יוצרת a1, a2…'],
    [0.75, 'לא בטוח ⇒ לא מבצעים את האופטימיזציה'],
  ],
  (ctx, t) => {
    code(ctx, 40, 110, ['x = a0[i]', 'a1 = a0; a1[j] = y', 'z = a1[i]'], {w: 300, lineH: 52, size: 21, active: stepAt(t, 3, 0.05, 0.95)});
    for (let i = 0; i < 5; i++) box(ctx, 450 + i * 90, 150, i === 2 && t > 0.3 ? 'y' : String(10 + i), {w: 80, h: 60, color: i === 2 && t > 0.3 ? C.red : C.blue});
    line(ctx, [630, 280], [630, 190], {arrow: true, color: C.green});
    text(ctx, 'i = 2', 590, 300, {color: C.green, size: 20});
    const k = span(t, 0.22, 0.32);
    if (k > 0) {
      line(ctx, [mix(810, 630, k), 60], [mix(810, 630, k), 115], {arrow: true, color: C.red});
      text(ctx, 'j = ?', mix(810, 660, k), 40, {color: C.red, size: 20});
    }
    box(ctx, 630, 350, 'לא בטוח להחליף', {w: 260, color: C.amber, alpha: span(t, 0.6, 0.66)});
  },
  ['מתי כן מותר להחליף את z=a1[i] ב־x?', ['תמיד', 'כשמוכח ש־i≠j', 'כש־y=0'], 1, 'רק אם הכתיבה לא יכולה לגעת באותו תא.'],
);

// ---------- loops ----------
const DOM_POS: Pt[] = [[220, 35], [220, 95], [220, 160], [120, 225], [320, 225], [220, 295], [220, 365]];
const domGraph = (ctx: Ctx, color: (i: number) => string) => {
  ([[0, 1], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5], [5, 6]] as const).forEach(([a, b]) => line(ctx, DOM_POS[a]!, DOM_POS[b]!, {arrow: false, color: C.dim}));
  line(ctx, [180, 295], [180, 95], {arrow: true, bend: -170, color: C.amber});
  DOM_POS.forEach((p, i) => box(ctx, p[0], p[1], `B${i + 1}`, {w: 80, h: 38, color: color(i)}));
};

const dominators = scene(
  'Dominators',
  38,
  [
    [0, 'A שולט ב־B אם כל מסלול מהכניסה ל־B עובר דרך A.'],
    [0.15, 'כל בלוק שולט בעצמו, ועוברים לפי הסדר.'],
    [0.55, 'ל־B6 מגיעים משני ענפים, ולכן לוקחים חיתוך: B4 ו־B5 נופלים.'],
  ],
  [
    [0, 'dom(entry) = {entry}'],
    [0.15, 'dom(B) = {B} ∪ ⋂ dom(P) על כל הקודמים'],
    [0.55, 'אתחול שאר הבלוקים: כל הבלוקים (ניתוח Must)'],
  ],
  (ctx, t) => {
    const sets = ['1', '1 2', '1 2 3', '1 2 3 4', '1 2 3 5', '1 2 3 6', '1 2 3 6 7'];
    const n = stepAt(t, 7, 0.15, 0.85);
    domGraph(ctx, (i) => (i === n && t < 0.85 ? C.amber : C.blue));
    table(ctx, 520, 20, [['block', 'dom'], ...sets.map((s, i) => [`B${i + 1}`, i <= n ? `{ ${s} }` : ''])], {colW: [110, 240], rowH: 45, size: 19, mark: (r) => (r === n + 1 && t < 0.85 ? C.amber : undefined)});
  },
  ['האם B4 שולט ב־B7?', ['כן', 'לא'], 1, 'אפשר להגיע ל־B7 דרך B5.'],
);

const loops = scene(
  'Back Edge ולולאה טבעית',
  34,
  [
    [0, 'איך מוצאים לולאות בגרף? לפי קשת חוזרת.'],
    [0.2, 'הקשת B6→B2 חוזרת אל בלוק ששולט במקור שלה.'],
    [0.5, 'גוף הלולאה: B2, וכל מי שמגיע ל־B6 בלי לעבור דרך B2.'],
  ],
  [
    [0.2, 'Back edge: t→h כאשר h ∈ dom(t)'],
    [0.5, 'Natural loop של t→h: {h} ∪ צמתים שמגיעים ל־t לא דרך h'],
    [0.85, 'Pre-header: בלוק חדש לפני h, למקום קוד שמוצא מהלולאה'],
  ],
  (ctx, t) => {
    const order = [5, 3, 4, 2, 1];
    const n = t < 0.5 ? -1 : stepAt(t, 5, 0.5, 0.82);
    domGraph(ctx, (i) => (order.slice(0, n + 1).includes(i) ? C.green : (i === 1 || i === 5) && t > 0.2 ? C.amber : C.blue));
    box(ctx, 620, 120, 'B2 ∈ dom(B6) ✓', {w: 270, color: C.green, alpha: span(t, 0.28, 0.34)});
    box(ctx, 620, 220, `loop = {${order.slice(0, n + 1).map((i) => `B${i + 1}`).reverse().join(', ')}}`, {w: 360, color: C.amber, alpha: n >= 0 ? 1 : 0});
    box(ctx, 620, 310, 'B1, B7: outside', {w: 270, color: C.dim, alpha: span(t, 0.85, 0.9)});
  },
  ['קשת t→h שבה h לא שולט ב־t. האם זו back edge?', ['כן', 'לא'], 1, 'ההגדרה דורשת h ∈ dom(t).'],
);

const licm = scene(
  'הוצאת קוד קבוע מלולאה (LICM)',
  38,
  [
    [0, 'x*y מחושב בכל איטרציה, אף שהוא לא משתנה.'],
    [0.3, 'מוציאים אותו ל־pre-header, לפני הלולאה.'],
    [0.7, 'זה בטוח רק בתנאים מסוימים.'],
  ],
  [
    [0, 'Invariant: כל האופרנדים קבועים או מוגדרים מחוץ ללולאה'],
    [0.7, 'ההגדרה היחידה של t בלולאה'],
    [0.78, 'שולטת בכל השימושים בלולאה ובכל היציאות שבהן t חי'],
    [0.86, 'זהירות: לולאה של 0 איטרציות, ופעולה שעלולה לזרוק חריגה'],
  ],
  (ctx, t) => {
    const k = span(t, 0.32, 0.5);
    box(ctx, 300, 50, 'pre-header', {w: 280, color: C.violet});
    box(ctx, 300, 180, 'while (i < n) {', {w: 280});
    box(ctx, 300, 300, 'a[i] = t + i;  i++', {w: 280, color: C.green});
    line(ctx, [300, 75], [300, 155], {arrow: true});
    line(ctx, [300, 205], [300, 275], {arrow: true});
    line(ctx, [155, 300], [155, 185], {arrow: true, bend: -60, color: C.amber});
    box(ctx, mix(300, 610, k) , mix(240, 50, k) - Math.sin(k * Math.PI) * 40, 't = x * y', {w: 170, color: C.amber, glow: t > 0.25 && t < 0.55});
    const n = 100;
    const times = t < 0.5 ? n : 1;
    text(ctx, `x*y computed: ${times} times  (n = ${n})`, 680, 200, {color: t < 0.5 ? C.red : C.green, size: 22});
  },
  ['למה מסוכן להוציא a = x/y מלולאה שאולי לא רצה כלל?', ['עלולה להיות חלוקה באפס שלא הייתה קודם', 'זה מאט', 'a יהיה ב־SSA'], 0, 'אסור להוסיף התנהגות שלא הייתה.'],
);

const strength = scene(
  'Strength Reduction ומשתני אינדוקציה',
  40,
  [
    [0, 'בכל איטרציה i גדל ב־1, ו־j הוא 8*i+4.'],
    [0.25, 'j גדל תמיד ב־8, ולכן אפשר לחבר במקום להכפיל.'],
    [0.75, 'אם i נשאר בשימוש רק בתנאי, אפשר להחליף גם אותו ולמחוק את i.'],
  ],
  [
    [0, 'Basic induction variable: i = i + c'],
    [0.25, 'Derived: j = a·i + b  ⇒  אתחול פעם אחת, ואז j += a·c'],
    [0.75, 'i < n  ⇒  j < 8n+4, ואז i הוא dead code'],
  ],
  (ctx, t) => {
    const red = t > 0.3;
    code(ctx, 40, 90, red ? ['j = 4', 'loop:', '  use(j)', '  j = j + 8', '  i = i + 1'] : ['', 'loop:', '  j = 8 * i + 4', '  use(j)', '  i = i + 1'], {w: 300, lineH: 46, size: 21});
    const n = stepAt(t, 5, 0.05, 0.95);
    table(ctx, 450, 90, [['i', '0', '1', '2', '3', '4'], ['j', '4', '12', '20', '28', '36'].map((v, c) => (c === 0 || c <= n + 1 ? v : ''))], {colW: 76, rowH: 56, size: 22, mark: (_r, c) => (c === n + 1 ? C.amber : undefined)});
    for (let c = 0; c < 4; c++) if (n > c) text(ctx, '+8', 602 + c * 76, 235, {color: C.green, size: 20});
    box(ctx, 650, 320, 'if (j < 8*n+4) goto loop', {w: 340, color: C.violet, alpha: span(t, 0.78, 0.84)});
  },
  ['i=i+2 בלולאה ו־k=5*i. בכמה יגדל k בכל איטרציה?', ['5', '10', '7'], 1, 'a·c = 5·2.'],
);

export const LESSONS: RoomLessons = {
  '09-global-opt.dataflow-fixpoint': [reaching, liveness, available, lattice, constants],
  '09-global-opt.ssa-and-cse': [ssaLine, phi, cleanup, alias],
  '09-global-opt.dominators-licm-loops': [dominators, loops, licm, strength],
};
