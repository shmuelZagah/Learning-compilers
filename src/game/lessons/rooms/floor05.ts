import {box, C, code, line, mix, pulse, span, stack, stepAt, table, text, tree, type Ctx, type MotionScene, type Pt, type RoomLessons, type TreeNode} from '../kit';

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

/** A token that flies from a to b while k goes 0..1. */
const fly = (ctx: Ctx, a: Pt, b: Pt, k: number, label: string, color: string = C.amber, w = 90) => {
  if (k > 0) box(ctx, mix(a[0], b[0], k), mix(a[1], b[1], k), label, {w, h: 32, color, size: 16});
};

const whySemantic = scene(
  'ניתוח סמנטי: מה שדקדוק לא יכול לבדוק',
  28,
  [
    [0, 'ה־Parser אישר את המבנה. זה עדיין לא אומר שהתוכנית הגיונית.'],
    [0.25, 'עוברים על ה־AST ושואלים שאלות שתלויות בהקשר.'],
    [0.45, 'האם המשתנה הוצהר? האם הטיפוסים מתאימים? האם אותחל?'],
    [0.82, 'לשלב הזה קוראים גם Contextual analysis.'],
  ],
  [
    [0.1, 'תחביר הוא context free. סמנטיקה תלויה בהקשר'],
    [0.45, 'Identification: לאיזו הצהרה שייך כל שימוש'],
    [0.6, 'Context checking: טיפוסים, אתחול, break רק בתוך לולאה'],
  ],
  (ctx, t) => {
    const root: TreeNode = {label: '=', children: [{label: 'total'}, {label: '*', children: [{label: '+', children: [{label: 'apple'}, {label: 'chair'}]}, {label: 'qty'}]}]};
    tree(ctx, root, {x: 40, y: 40, w: 520, h: 300}, 1, {nodeW: 92, nodeH: 38});
    const visit: Pt[] = [[300, 50], [170, 140], [430, 140], [300, 230], [170, 320], [430, 320], [500, 230]];
    pulse(ctx, visit, span(t, 0.2, 0.9), C.amber, '?');
    const issue = (y: number, s: string, at: number, from: Pt) => {
      const k = span(t, at, at + 0.1);
      fly(ctx, from, [770, y], k, s, C.red, 340);
    };
    issue(90, "'qty' is undeclared", 0.48, [500, 230]);
    issue(180, 'Apple + Chair ?', 0.6, [300, 230]);
    issue(270, "'apple' used before init", 0.72, [170, 320]);
  },
  ['איזו בדיקה לא אפשר לבטא ב־CFG?', ['שלכל ( יש )', 'שמשתנה הוצהר לפני שהשתמשו בו', 'שאחרי if בא ביטוי'], 1, 'זו תכונה תלוית הקשר. את שתי האחרות הדקדוק מבטא.'],
);

const scopes = scene(
  'טבלת סמלים ומחסנית Scopes',
  34,
  [
    [0, 'כל { פותח Scope חדש בראש המחסנית.'],
    [0.2, 'הצהרה נכנסת תמיד ל־Scope העליון.'],
    [0.5, 'חיפוש שם מתחיל מלמעלה, ועוצר בהצהרה הראשונה שמוצאים.'],
    [0.8, 'ביציאה מהבלוק זורקים את כל ה־Scope.'],
  ],
  [
    [0, 'Scope entry: push ריק. Scope exit: pop'],
    [0.2, 'Declaration: ב־Scope העליון בלבד. כפילות בו היא שגיאה'],
    [0.5, 'Lookup: מהעליון כלפי מטה (ההצהרה הקרובה מסתירה)'],
  ],
  (ctx, t) => {
    const lines = ['{ int size;', '  float rate;', '  { bool size;', '    size = true;', '    rate = 2.0;', '  }', '  size = 7;', '}'];
    const marks = [0.02, 0.15, 0.25, 0.42, 0.56, 0.74, 0.86, 0.95];
    const row = marks.filter((m) => m <= t).length - 1;
    code(ctx, 24, 30, lines, {w: 250, active: row, lineH: 34});
    const inner = t >= 0.25 && t < 0.78;
    const frame = (y: number, label: string, items: [string, number][], alpha: number, dy = 0) => {
      if (alpha <= 0) return;
      box(ctx, 640, y + dy, '', {w: 460, h: 96, color: C.blue, alpha});
      text(ctx, label, 850, y - 30 + dy, {color: C.dim, size: 14, alpha});
      items.forEach(([s, at], i) => fly(ctx, [200, 100], [520 + i * 190, y + 8 + dy], span(t, at, at + 0.08), s, C.green, 170));
    };
    frame(300, 'scope 0', [['size : int', 0.04], ['rate : float', 0.15]], 1);
    const out = span(t, 0.74, 0.84);
    if (t >= 0.25 && out < 1) frame(170, 'scope 1', out > 0 ? [] : [['size : bool', 0.28]], 1 - out, -span(t, 0.74, 0.84) * 120);
    const search = (a: number, name: string, hit: Pt) => {
      if (t < a || t > a + 0.14) return;
      const path: Pt[] = hit[1] > 200 && inner ? [[380, 60], [420, 170], [420, 300], hit] : [[380, 60], hit];
      pulse(ctx, path, span(t, a, a + 0.1), C.amber, `lookup ${name}`);
    };
    search(0.42, 'size', [520, 178]);
    search(0.56, 'rate', [710, 308]);
    search(0.86, 'size', [520, 308]);
  },
  ['ב־Scope פנימי הוצהר string rate, ובחיצוני float rate. מה יחזיר lookup(rate) בפנים?', ['float', 'string', 'שגיאת הצהרה כפולה'], 1, 'החיפוש מתחיל מה־Scope העליון. Shadowing מותר בין Scopes שונים.'],
);

const hashTable = scene(
  'מימוש מהיר: Hash Table',
  30,
  [
    [0, 'לחפש בכל ה־Scopes בכל שימוש זה יקר.'],
    [0.2, 'לכל שם שומרים רשימה של הצהרות, והפנימית ביותר בראש.'],
    [0.45, 'Lookup הוא עכשיו פשוט ראש הרשימה.'],
    [0.65, 'ביציאה מ־Scope מסירים רק את ראשי הרשימות של השמות שהוצהרו בו.'],
  ],
  [
    [0.2, 'table[name] → רשימת הצהרות, innermost first'],
    [0.45, 'lookup = ראש הרשימה'],
    [0.65, 'מחסנית ה־Scopes מחזיקה מצביעים לרשומות, לצורך הניקוי'],
  ],
  (ctx, t) => {
    ['"id"', '"sum"', '"tmp"'].forEach((k, i) => box(ctx, 120, 90 + i * 100, `table[${k}]`, {w: 180}));
    const out = span(t, 0.68, 0.82);
    const entry = (row: number, col: number, s: string, at: number, inner = false) => {
      const k = span(t, at, at + 0.07);
      if (k <= 0 || (inner && out >= 1)) return;
      // a newer declaration is pushed at the head and older ones slide right
      const shift = col === 0 && row < 2 ? span(t, 0.3 + row * 0.05, 0.37 + row * 0.05) - (row === 0 || row === 1 ? out : 0) : 0;
      const x = 330 + (col + (inner ? 0 : shift)) * 190;
      const y = 90 + row * 100 - (inner ? out * 60 : 0);
      ctx.save();
      ctx.globalAlpha = k * (inner ? 1 - out : 1);
      line(ctx, [x - 100, y], [x - 70, y], {arrow: true});
      box(ctx, x, y, s, {w: 140, color: inner ? C.amber : C.green});
      ctx.restore();
    };
    entry(0, 0, 'int @0', 0.05);
    entry(1, 0, 'float @0', 0.1);
    entry(2, 0, 'char @0', 0.15);
    entry(0, 0, 'bool @1', 0.3, true);
    entry(1, 0, 'int @1', 0.35, true);
    if (t > 0.45 && t < 0.62) pulse(ctx, [[120, 40], [330, 90]], span(t, 0.45, 0.55), C.amber, 'lookup(id)');
    text(ctx, t > 0.68 ? 'exitScope(1): pop id, pop sum' : 'scope 1: { id, sum }', 750, 340, {color: t > 0.68 ? C.red : C.amber, size: 18, alpha: span(t, 0.38, 0.42)});
  },
  ['exitScope מסיר Scope שבו הוצהר רק sum. מה קורה לרשימה של id?', ['נמחקת כולה', 'לא משתנה', 'ראש הרשימה נשלף'], 1, 'מסירים רק רשומות שהוצהרו ב־Scope שנסגר.'],
);

// ---------- attributes ----------
const sdt = scene(
  'SDT: תכונות על צמתי העץ',
  34,
  [
    [0, 'מוסיפים לכל סימן בדקדוק תכונות, ולכל כלל פעולה שמחשבת אותן.'],
    [0.2, 'העלים מקבלים ערך מה־Token.'],
    [0.4, 'ערכים עולים: כל צומת מחושב מהילדים שלו.'],
    [0.85, 'בשורש מדפיסים את התוצאה.'],
  ],
  [
    [0, 'Attribute grammar: תכונות לסימנים, ופעולות סמנטיות לכללים'],
    [0.2, 'F → num { F.val = atoi(num.text) }'],
    [0.4, 'E → E1 + T { E.val = E1.val + T.val }'],
  ],
  (ctx, t) => {
    const root: TreeNode = {
      label: 'E', note: 'val=17', noteAt: 0.82,
      children: [
        {label: 'E', note: 'val=2', noteAt: 0.52, children: [{label: 'T', note: 'val=2', noteAt: 0.42, children: [{label: '2', color: C.dim}]}]},
        {label: '+', color: C.dim},
        {label: 'T', note: 'val=15', noteAt: 0.72, children: [{label: 'T', note: 'val=5', noteAt: 0.52, children: [{label: '5', color: C.dim}]}, {label: '*', color: C.dim}, {label: 'F', note: 'val=3', noteAt: 0.42, children: [{label: '3', color: C.dim}]}]},
      ],
    };
    tree(ctx, root, {x: 320, y: 24, w: 600, h: 330}, 1);
    code(ctx, 16, 60, ['E.val = E1.val + T.val', 'E.val = T.val', 'T.val = T1.val * F.val', 'T.val = F.val', 'F.val = atoi(num.text)'], {
      w: 270, lineH: 34, active: t < 0.2 ? -1 : t < 0.42 ? 4 : t < 0.55 ? 3 : t < 0.75 ? 2 : 0,
    });
  },
  ['לפי אותם כללים, מה val בשורש עבור 4*2+1?', ['12', '9', '7'], 1, 'הכפל נמצא נמוך יותר בעץ: T.val=8, ואז E.val=8+1.'],
);

const synthInh = scene(
  'Synthesized מול Inherited',
  36,
  [
    [0, 'בהצהרה float a, b, c הטיפוס מופיע בצד אחד, והשמות בצד אחר.'],
    [0.2, 'T מחשב את הטיפוס מהילדים שלו. זו תכונה Synthesized.'],
    [0.4, 'עכשיו הטיפוס עובר לאח L, ויורד איתו למטה. זו תכונה Inherited.'],
    [0.75, 'כל שם שפוגשים בדרך נכנס לטבלת הסמלים.'],
  ],
  [
    [0.2, 'Synthesized: תלויה רק בילדים של הצומת ובו עצמו'],
    [0.4, 'Inherited: תלויה באב ובאחים'],
    [0.75, 'תכונות של Tokens נחשבות Synthesized'],
  ],
  (ctx, t) => {
    const node = (x: number, y: number, s: string, c: string = C.blue) => box(ctx, x, y, s, {w: 60, color: c});
    const edges: [Pt, Pt][] = [[[330, 40], [170, 120]], [[330, 40], [470, 120]], [[170, 120], [170, 200]], [[470, 120], [380, 200]], [[470, 120], [560, 200]], [[380, 200], [300, 280]], [[380, 200], [460, 280]]];
    edges.forEach(([a, b]) => line(ctx, a, b));
    node(330, 40, 'D'); node(170, 120, 'T'); node(170, 200, 'float', C.dim); node(470, 120, 'L');
    node(380, 200, 'L'); node(560, 200, 'c', C.dim); node(300, 280, 'L'); node(460, 280, 'b', C.dim);
    node(300, 355, 'a', C.dim); line(ctx, [300, 300], [300, 335]);
    const tag = (p: Pt, k: number, c: string) => k > 0 && box(ctx, p[0], p[1], 'float', {w: 70, h: 24, color: c, size: 14, alpha: k, glow: true});
    const up = span(t, 0.2, 0.32);
    if (up > 0 && t < 0.42) tag([170, mix(200, 120, up)], 1, C.green);
    if (t >= 0.42) tag([105, 120], 1, C.green);
    const across = span(t, 0.42, 0.52);
    if (across > 0 && across < 1) tag([mix(170, 540, across), 80], 1, C.violet);
    if (across >= 1) tag([545, 120], 1, C.violet);
    const d1 = span(t, 0.58, 0.66);
    if (d1 > 0) tag([mix(545, 315, d1), mix(120, 200, d1)], 1, C.violet);
    const d2 = span(t, 0.7, 0.78);
    if (d2 > 0) tag([mix(315, 235, d2), mix(200, 280, d2)], 1, C.violet);
    text(ctx, 'Symbol Table', 800, 120, {color: C.amber});
    ([['c', 0.6], ['b', 0.74], ['a', 0.84]] as const).forEach(([n, at], i) => {
      fly(ctx, [545, 200], [800, 170 + i * 50], span(t, at, at + 0.08), `${n} : float`, C.green, 170);
    });
  },
  ['בכלל A → B C נגדיר C.width = B.width. איזו תכונה היא C.width?', ['Synthesized', 'Inherited', 'לא זו ולא זו'], 1, 'C מקבל את הערך מאח, ולא מהילדים שלו.'],
);

const depGraph = scene(
  'גרף תלויות וסדר טופולוגי',
  30,
  [
    [0, 'כל תכונה היא קודקוד, וקשת אומרת: צריך את זה קודם.'],
    [0.3, 'מחשבים רק קודקוד שכל מה שנכנס אליו כבר מוכן.'],
    [0.8, 'אם יש מעגל, אין סדר אפשרי, ולכן מגבילים את סוג הדקדוק.'],
  ],
  [
    [0, 'Dependency graph: קשת v.b → u.a אם u.a תלוי ב־v.b'],
    [0.3, 'חישוב בסדר טופולוגי, וכל תכונה מחושבת פעם אחת'],
    [0.8, 'בדיקת מעגלים בדקדוק כללי היא אקספוננציאלית'],
  ],
  (ctx, t) => {
    const names = ['T.type', 'L.dt', "add(c)", 'L1.dt', 'add(b)', 'L2.dt', 'add(a)'];
    const pos: Pt[] = [[80, 90], [260, 90], [260, 220], [440, 90], [440, 220], [620, 90], [620, 220]];
    const deps: [number, number][] = [[0, 1], [1, 2], [1, 3], [3, 4], [3, 5], [5, 6]];
    const order = [0, 1, 2, 3, 4, 5, 6];
    const done = stepAt(t, 7, 0.3, 0.8);
    deps.forEach(([a, b]) => line(ctx, pos[a]!, pos[b]!, {arrow: false, color: done >= b ? C.green : C.dim, k: span(t, 0.02 + b * 0.03, 0.08 + b * 0.03)}));
    pos.forEach((p, i) => box(ctx, p[0], p[1], names[i]!, {w: 100, color: done >= i ? C.green : C.dim, glow: done === i}));
    text(ctx, 'topological order', 480, 300, {color: C.dim});
    order.forEach((n, i) => {
      if (done >= i) fly(ctx, pos[n]!, [110 + i * 124, 350], span(t, 0.3 + (i * 0.5) / 7, 0.36 + (i * 0.5) / 7), names[n]!, C.green, 112);
    });
    if (t > 0.82) {
      box(ctx, 800, 90, 'A.x', {color: C.red}); box(ctx, 800, 220, 'B.y', {color: C.red});
      line(ctx, [780, 112], [780, 198], {arrow: true, color: C.red, bend: 20});
      line(ctx, [820, 198], [820, 112], {arrow: true, color: C.red, bend: 20});
    }
  },
  ['יש קשתות p→q, p→r, q→s, r→s. איזה סדר חוקי?', ['p, r, q, s', 'q, p, r, s', 'p, q, s, r'], 0, 's דורש גם את q וגם את r, ו־q ו־r דורשים את p.'],
);

const sAndL = scene(
  'S-attributed ו־L-attributed',
  34,
  [
    [0, 'S-attributed: רק תכונות Synthesized.'],
    [0.22, 'מנתח Bottom-up מחשב אותן על המחסנית, בזמן ה־Reduce.'],
    [0.5, 'L-attributed: מותר גם לרשת, אבל רק מהאב ומהאחים שמשמאל.'],
    [0.75, 'תלות באח מימין שוברת את ההגדרה, כי הוא עוד לא עובד.'],
  ],
  [
    [0.22, 'S-attributed: חישוב בזמן Reduce, בלי גרף תלויות'],
    [0.5, 'L-attributed: Xj.inh תלוי רק ב־X1…Xj−1 וב־A.inh'],
    [0.75, 'כל S-attributed הוא גם L-attributed'],
  ],
  (ctx, t) => {
    if (t < 0.48) {
      const reduced = span(t, 0.3, 0.42);
      stack(ctx, 300, 330, [
        {label: 'E  val=6', alpha: 1 - reduced}, {label: '+', alpha: 1 - reduced, color: C.dim}, {label: 'T  val=4', alpha: 1 - reduced},
      ], {w: 190, h: 46, title: 'parse stack'});
      box(ctx, 300, mix(180, 307, reduced), 'E  val=10', {w: 190, h: 46, color: C.green, alpha: reduced, glow: true});
      fly(ctx, [430, 300], [700, 200], span(t, 0.22, 0.34), 'reduce E→E+T', C.violet, 200);
      return;
    }
    box(ctx, 480, 70, 'A', {w: 70});
    ['X1', 'X2', 'X3'].forEach((s, i) => {
      line(ctx, [480, 92], [280 + i * 200, 188]);
      box(ctx, 280 + i * 200, 210, s, {w: 80, color: i === 1 ? C.amber : C.blue});
    });
    line(ctx, [280, 232], [470, 232], {bend: 40, arrow: true, color: C.green, k: span(t, 0.55, 0.62), label: 'ok ✓'});
    line(ctx, [445, 70], [462, 188], {bend: 50, arrow: true, color: C.green, k: span(t, 0.64, 0.7)});
    const bad = span(t, 0.76, 0.86);
    line(ctx, [680, 232], [495, 232], {bend: -70, arrow: true, color: C.red, k: bad});
    box(ctx, 480, 340, 'X2.i = X3.s   ✗', {w: 240, color: C.red, alpha: bad});
  },
  ['בכלל P → Q R נגדיר R.i = Q.s. האם זה L-attributed?', ['כן', 'לא', 'זה S-attributed'], 0, 'R יורש מאח שמשמאלו. זה לא S-attributed, כי יש תכונה Inherited.'],
);

const recursive = scene(
  'ב־Recursive descent: ארגומנטים וערכי חזרה',
  30,
  [
    [0, 'כל משתנה בדקדוק הוא פונקציה.'],
    [0.2, 'תכונה Synthesized חוזרת כערך חזרה מהפונקציה.'],
    [0.5, 'תכונה Inherited יורדת כארגומנט.'],
    [0.75, 'כל ID שנקרא נרשם עם הטיפוס שקיבל כפרמטר.'],
  ],
  [
    [0.2, 'Synthesized = ערך חזרה'],
    [0.5, 'Inherited = ארגומנט לפונקציה'],
  ],
  (ctx, t) => {
    code(ctx, 24, 40, ['D() { t = T(); L(t); }', 'L(dt) { id = match(ID);', '        addType(id, dt);', '        A(dt); }', "A(dt) { if (',') L(dt); }"], {
      w: 340, lineH: 36, active: t < 0.2 ? 0 : t < 0.5 ? 0 : t < 0.75 ? 1 : 2,
    });
    const calls: [string, Pt, number][] = [['D', [660, 50], 0], ['T', [520, 150], 0.1], ['L(int)', [780, 150], 0.5], ['A(int)', [780, 250], 0.62], ['L(int)', [780, 345], 0.75]];
    const parents = [-1, 0, 0, 2, 3];
    calls.forEach(([n, p, at], i) => {
      if (t < at) return;
      if (parents[i]! >= 0) line(ctx, calls[parents[i]!]![1], p, {k: span(t, at, at + 0.08)});
      box(ctx, p[0], p[1], n, {w: 110, color: C.blue, alpha: span(t, at, at + 0.05)});
    });
    const back = span(t, 0.24, 0.42);
    if (back > 0 && back < 1) pulse(ctx, [[520, 150], [660, 50]], back, C.green, 'return int');
    const down = span(t, 0.43, 0.54);
    if (down > 0 && down < 1) pulse(ctx, [[660, 50], [780, 150]], down, C.violet, 'arg int');
    fly(ctx, [780, 150], [520, 290], span(t, 0.66, 0.74), 'x : int', C.green, 130);
    fly(ctx, [780, 345], [520, 340], span(t, 0.86, 0.94), 'y : int', C.green, 130);
  },
  ['פונקציה צריכה לדעת את עומק הקינון, שנקבע אצל הקורא. איך זה עובר?', ['כערך חזרה', 'כארגומנט', 'דרך ה־Token הבא'], 1, 'מידע שמגיע מלמעלה הוא Inherited, ולכן ארגומנט.'],
);

const markers = scene(
  'Shift-reduce ומשתני Marker',
  34,
  [
    [0, 'ב־Bottom-up פעולות רצות רק ב־Reduce. ב־D → T L הטיפוס ידוע, אבל אין איפה להפעיל פעולה.'],
    [0.3, 'מוסיפים משתנה ריק M בין T ל־L.'],
    [0.5, 'כשמכווצים את M, שומרים את הטיפוס, לפני שקוראים את השמות.'],
    [0.82, 'אבל כלל ε נוסף עלול ליצור קונפליקטים בדקדוק.'],
  ],
  [
    [0.3, 'D → T M L   ;   M → ε { dtype = T.type }'],
    [0.6, 'Mid-rule action שקולה ל־Marker'],
    [0.82, 'Marker משנה את הדקדוק, והוא עלול לא להישאר LR(1)'],
  ],
  (ctx, t) => {
    const toks = ['int', 'x', ',', 'y'];
    const eaten = t < 0.12 ? 0 : t < 0.64 ? 1 : t < 0.72 ? 2 : t < 0.8 ? 3 : 4;
    toks.forEach((s, i) => box(ctx, 560 + i * 80, 340, s, {w: 64, color: i === eaten ? C.amber : C.dim, alpha: i < eaten ? 0.2 : 1}));
    const items = [
      {label: t < 0.22 ? 'int' : 'T', alpha: span(t, 0.1, 0.14)},
      {label: 'M', alpha: span(t, 0.48, 0.54), color: C.amber},
      {label: 'L', alpha: span(t, 0.68, 0.72), color: C.violet},
    ].filter((i) => i.alpha > 0);
    stack(ctx, 200, 340, items, {w: 150, h: 50, title: 'stack'});
    code(ctx, 380, 40, [t < 0.3 ? 'D → T L' : 'D → T M L', 'M → ε  { dtype = T.type }', 'L → id { addType(id, dtype) }'], {w: 360, lineH: 34, active: t > 0.5 && t < 0.64 ? 1 : t > 0.66 ? 2 : 0});
    box(ctx, 800, 210, 'dtype = int', {w: 180, color: C.green, alpha: span(t, 0.56, 0.62), glow: true});
    fly(ctx, [560, 340], [620, 210], span(t, 0.7, 0.76), 'x : int', C.green);
    fly(ctx, [800, 340], [620, 250], span(t, 0.82, 0.88), 'y : int', C.green);
  },
  ['למה לא מריצים את הפעולה פשוט ב־Reduce של D → T L?', ['כי אז כל ה־id כבר כווצו בלי טיפוס', 'כי ל־D אין תכונות', 'כי T לא במחסנית'], 0, 'הכיווצים של L קורים לפני הכיווץ של D, והם צריכים את dtype.'],
);

// ---------- types ----------
const typeCheck = scene(
  'Type System: הסקה מלמטה למעלה',
  32,
  [
    [0, 'טיפוס הוא קבוצת ערכים, וכללי טיפוסים אומרים מה מותר לשלב.'],
    [0.2, 'מתחילים בעלים: קבועים ומשתנים.'],
    [0.4, 'כל אופרטור בודק את הבנים, ומחזיר טיפוס משלו.'],
    [0.75, 'אם אין כלל שמתאים, זו שגיאת טיפוס, והיא מתפשטת למעלה.'],
  ],
  [
    [0, 'טיפוסים נותנים בטיחות, הפשטה, תיעוד ואופטימיזציה'],
    [0.4, 'אם E1:int ו־E2:int אז E1+E2:int ו־E1<E2:bool'],
    [0.75, 'אין כלל מתאים ← Type Error'],
  ],
  (ctx, t) => {
    const good: TreeNode = {label: '||', note: 'bool', noteAt: 0.62, children: [{label: '<', note: 'bool', noteAt: 0.5, children: [{label: 'n', note: 'int', noteAt: 0.2}, {label: '10', note: 'int', noteAt: 0.24}]}, {label: 'done', note: 'bool', noteAt: 0.3}]};
    tree(ctx, good, {x: 20, y: 40, w: 450, h: 270}, 1, {nodeW: 76});
    const bad: TreeNode = {label: '-', color: t > 0.72 ? C.red : C.blue, note: 'error', noteAt: 0.76, children: [{label: '"abc"', note: 'string', noteAt: 0.64, color: C.blue}, {label: '1', note: 'int', noteAt: 0.68}]};
    tree(ctx, bad, {x: 560, y: 110, w: 340, h: 170}, 1, {nodeW: 76});
    if (t > 0.8) text(ctx, 'string - int  ✗', 730, 330, {color: C.red, size: 18});
  },
  ['מה הטיפוס של (n < 5) + 1, כש־n:int ואין המרה מ־bool?', ['int', 'bool', 'Type Error'], 2, 'ההשוואה מחזירה bool, ואין כלל ל־bool+int.'],
);

const equivalence = scene(
  'שקילות טיפוסים: לפי שם או לפי מבנה',
  30,
  [
    [0, 'שני טיפוסים עם אותם שדות ושמות שונים. האם הם אותו טיפוס?'],
    [0.3, 'לפי שם: שמות שונים, ולכן טיפוסים שונים.'],
    [0.55, 'לפי מבנה: פורסים את ההגדרות ומשווים שדה מול שדה.'],
  ],
  [
    [0.3, 'Name equivalence: שקולים רק אם זה אותו שם'],
    [0.55, 'Structural equivalence: שקולים אם המבנה זהה'],
  ],
  (ctx, t) => {
    const card = (x: number, name: string) => {
      box(ctx, x, 60, name, {w: 200, color: C.violet});
      ['lat : float', 'lon : float'].forEach((f, i) => {
        const k = span(t, 0.55 + i * 0.1, 0.65 + i * 0.1);
        box(ctx, mix(x, 480, k), 150 + i * 60, f, {w: 200, color: k >= 1 ? C.green : C.blue});
      });
    };
    card(230, 'type Point');
    card(730, 'type Place');
    box(ctx, 480, 60, '≠', {w: 60, color: C.red, alpha: span(t, 0.3, 0.36), size: 28});
    text(ctx, 'structural: ≡ ✓', 480, 300, {color: C.green, size: 26, alpha: span(t, 0.8, 0.86)});
    text(ctx, 'name: ≠', 480, 345, {color: C.red, size: 22, alpha: span(t, 0.34, 0.4)});
  },
  ['type A = int[10] ו־type B = int[10]. מה נכון?', ['שקולים מבנית ולא לפי שם', 'שקולים לפי שם ולא מבנית', 'לא שקולים בשום שיטה'], 0, 'המבנה זהה, אבל השמות שונים.'],
);

const lvalue = scene(
  'l-value מול r-value',
  26,
  [
    [0, 'למשתנה יש כתובת, ובכתובת יש ערך.'],
    [0.25, 'בצד שמאל של השמה צריך כתובת: l-value.'],
    [0.45, 'בצד ימין צריך רק ערך: r-value.'],
    [0.72, 'לתוצאה של 3 + 4 אין כתובת, ולכן אי אפשר להשים לתוכה.'],
  ],
  [
    [0.25, 'l-value: ביטוי שמציין מקום בזיכרון'],
    [0.45, 'r-value: ערך. מ־l-value מקבלים אותו בקריאה (deref)'],
    [0.72, 'צד שמאל של := חייב להיות l-value'],
  ],
  (ctx, t) => {
    code(ctx, 30, 40, [t < 0.72 ? 'a := b' : '3 + 4 := b'], {w: 230, size: 22, lineH: 40});
    [['a', '1'], ['b', '9']].forEach(([n, v], i) => {
      box(ctx, 480 + i * 240, 200, t > 0.6 && i === 0 ? '9' : v!, {w: 130, h: 90, color: C.blue, size: 30});
      text(ctx, `${n} @ ${1000 + i * 4}`, 480 + i * 240, 265, {color: C.dim});
    });
    const read = span(t, 0.45, 0.6);
    if (read > 0 && read < 1) box(ctx, mix(720, 480, read), 200 - Math.sin(read * Math.PI) * 90, '9', {w: 50, color: C.amber, glow: true});
    line(ctx, [200, 110], [430, 165], {arrow: true, color: C.green, k: span(t, 0.25, 0.35), label: 'address'});
    box(ctx, 250, 340, '3 + 4 : no address ✗', {w: 260, color: C.red, alpha: span(t, 0.76, 0.82)});
  },
  ['איזו השמה לא חוקית?', ['arr[i+1] := 5', 'x := arr[i] + 1', 'i + 1 := arr[0]'], 2, 'לתוצאת חיבור אין כתובת. איבר במערך הוא l-value.'],
);

const subtype = scene(
  'Subtyping, Upcast וירושה מרובה',
  32,
  [
    [0, 'אם Car הוא תת־טיפוס של Vehicle, אפשר להשתמש בו בכל מקום שמצפים ל־Vehicle.'],
    [0.3, 'ההפך לא בטוח: לא כל Vehicle הוא Car.'],
    [0.6, 'בירושה מרובה עלולים להגיע לאותו אב בשתי דרכים. זו בעיית ה־Diamond.'],
  ],
  [
    [0, 'S <: T: ערך מטיפוס S מתאים בכל מקום שנדרש T'],
    [0.3, 'Upcast בטוח תמיד. Downcast דורש בדיקה'],
    [0.6, 'Diamond: שדה או מתודה שמגיעים בשני מסלולים הם דו משמעיים'],
  ],
  (ctx, t) => {
    if (t < 0.58) {
      box(ctx, 480, 80, 'Vehicle { speed }', {w: 260});
      box(ctx, 480, 300, 'Car { speed, doors }', {w: 260, color: C.green});
      line(ctx, [480, 275], [480, 105], {arrow: true});
      fly(ctx, [200, 300], [200, 80], span(t, 0.08, 0.24), 'myCar ✓', C.green, 140);
      const down = span(t, 0.34, 0.48);
      fly(ctx, [760, 80], [760, 300], down, down > 0.6 ? 'vehicle ✗?' : 'vehicle', C.red, 140);
      return;
    }
    const p: Pt[] = [[480, 50], [270, 190], [690, 190], [480, 330]];
    ([[1, 0], [2, 0], [3, 1], [3, 2]] as const).forEach(([a, b]) => line(ctx, p[a]!, p[b]!, {arrow: true}));
    ['Device { id }', 'Printer', 'Scanner', 'Copier'].forEach((n, i) => box(ctx, p[i]![0], p[i]![1], n, {w: 160}));
    const k = span(t, 0.7, 0.86);
    pulse(ctx, [p[3]!, p[1]!, p[0]!], k, C.amber, 'id ?');
    pulse(ctx, [p[3]!, p[2]!, p[0]!], k, C.pink);
    text(ctx, 'copier.id : which one?', 780, 330, {color: C.red, size: 16, alpha: span(t, 0.86, 0.92)});
  },
  ['Car <: Vehicle. פונקציה מצפה לפרמטר מטיפוס Car. מה מותר להעביר?', ['Vehicle', 'Car', 'כל אחד מהשניים'], 1, 'Vehicle אינו תת־טיפוס של Car, ולכן ההעברה אינה בטוחה.'],
);

const tables = scene(
  'הכל ביחד: הרצה על טבלת סמלים',
  26,
  [
    [0, 'עוברים על התוכנית שורה אחר שורה: מכניסים, מחפשים ובודקים.'],
    [0.4, 'כל שימוש מקבל את הטיפוס מהטבלה, ואז בודקים את ההשמה.'],
    [0.75, 'שם שלא נמצא בשום Scope הוא שגיאה.'],
  ],
  [[0.4, 'בדיקת השמה: טיפוס הביטוי חייב להתאים לטיפוס היעד']],
  (ctx, t) => {
    const row = stepAt(t, 5, 0.05, 0.95);
    code(ctx, 40, 60, ['int n;', 'bool ok;', 'n = 3;', 'ok = n + 1;', 'm = n;'], {w: 260, lineH: 40, size: 20, active: row});
    table(ctx, 420, 60, [['name', 'type'], ['n', 'int'], ['ok', 'bool']], {colW: 130, rowH: 40, show: (r) => r === 0 || row >= r - 1});
    const result = ['insert n', 'insert ok', 'int = int ✓', 'bool = int ✗', "'m' is undeclared ✗"][row];
    if (result) box(ctx, 560, 300, result, {w: 320, h: 50, color: row >= 3 ? C.red : C.green, glow: true});
  },
  ['אחרי string s; int k; מה יקרה בשורה k = s;?', ['תקין', 'Type Error', 'שגיאת הצהרה'], 1, 'שני השמות מוצהרים, אבל string אינו מתאים ל־int.'],
);

export const LESSONS: RoomLessons = {
  '05-semantic-sdt.symbol-table-scopes': [whySemantic, scopes, hashTable, tables],
  '05-semantic-sdt.attributes-sdt': [sdt, synthInh, depGraph, sAndL, recursive, markers],
  '05-semantic-sdt.type-checking-subtyping': [typeCheck, equivalence, lvalue, subtype],
};
