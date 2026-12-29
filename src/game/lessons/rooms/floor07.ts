import {box, C, code, line, mix, pulse, span, stack, stepAt, table, text, type Ctx, type MotionScene, type Pt, type RoomLessons} from '../kit';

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
  if (k > 0) box(ctx, mix(a[0], b[0], k), mix(a[1], b[1], k), label, {w, h: 30, color, size: 16});
};

/** A frame pushed or popped on a downward-growing stack. */
const frames = (ctx: Ctx, t: number, x: number, list: [label: string, push: number, pop: number, color?: string][], h = 56) => {
  list.forEach(([label, push, pop, color], i) => {
    const k = span(t, push, push + 0.06) * (1 - span(t, pop, pop + 0.06));
    if (k > 0) box(ctx, x, 60 + i * (h + 6) + (1 - k) * 50, label, {w: 280, h, color: color ?? C.blue, alpha: k});
  });
};

const memory = scene(
  'זיכרון התוכנית ומחסנית הקריאות',
  34,
  [
    [0, 'הזיכרון מחולק: קוד, נתונים סטטיים, heap ומחסנית.'],
    [0.2, 'בכל קריאה נדחפת מסגרת חדשה, והמחסנית גדלה כלפי מטה.'],
    [0.5, 'גם ברקורסיה: לכל הפעלה יש משתנים משלה.'],
    [0.72, 'בחזרה מהפונקציה המסגרת נשלפת.'],
  ],
  [
    [0, 'Stack גדל לכתובות נמוכות, Heap לגבוהות'],
    [0.2, 'Activation Record: מסגרת לכל הפעלה של פרוצדורה'],
    [0.72, 'return = pop של המסגרת העליונה'],
  ],
  (ctx, t) => {
    [['stack ↓', C.amber], ['', C.bg], ['heap ↑', C.pink], ['static data', C.violet], ['code', C.blue]].forEach(([label, color], i) => {
      if (label) box(ctx, 150, 50 + i * 75, label!, {w: 200, h: 62, color: color!});
    });
    text(ctx, '0xFFFF', 300, 30, {color: C.dim, size: 14});
    text(ctx, '0x0000', 300, 370, {color: C.dim, size: 14});
    frames(ctx, t, 640, [['main', 0.1, 2], ['fact(3)', 0.2, 0.92], ['fact(2)', 0.36, 0.83], ['fact(1)', 0.5, 0.72, C.green]]);
    const ret = (at: number, y: number, v: string) => {
      const k = span(t, at, at + 0.08);
      if (k > 0 && k < 1) pulse(ctx, [[800, y], [850, y - 62]], k, C.green, v);
    };
    ret(0.72, 252, '1'); ret(0.83, 190, '2'); ret(0.92, 128, '6');
  },
  ['main קוראת ל־f, ו־f קוראת ל־g. איזו מסגרת נמצאת בכתובת הנמוכה ביותר?', ['main', 'f', 'g'], 2, 'המחסנית גדלה מטה, והמסגרת האחרונה היא הנמוכה ביותר.'],
);

const scoping = scene(
  'Static מול Dynamic Scoping',
  34,
  [
    [0, 'h מדפיסה את v. איזה v?'],
    [0.2, 'Static: מחפשים לפי המקום שבו h כתובה בקוד, והתשובה ידועה בזמן הידור.'],
    [0.55, 'Dynamic: מחפשים לפי מי שקרא ל־h, וזה ידוע רק בזמן ריצה.'],
  ],
  [
    [0.2, 'Static (lexical): ה־Scope העוטף הקרוב בקוד'],
    [0.55, 'Dynamic: ההגדרה העדכנית ביותר על מחסנית הריצה'],
  ],
  (ctx, t) => {
    code(ctx, 30, 40, ['int v = 7;', 'void h() { print v; }', 'void k() { int v = 3;', '           h(); }', 'main() { k(); }'], {w: 330, lineH: 34, active: t < 0.55 ? 1 : 3});
    frames(ctx, t, 640, [['globals:  v = 7', 0, 2, C.violet], ['main', 0.05, 2], ['k:  v = 3', 0.1, 2, C.pink], ['h', 0.15, 2, C.amber]]);
    const s = span(t, 0.25, 0.4);
    if (s > 0 && t < 0.55) pulse(ctx, [[500, 246], [470, 150], [500, 60]], s, C.green, 'static');
    box(ctx, 190, 320, 'static: prints 7', {w: 260, color: C.green, alpha: span(t, 0.4, 0.46)});
    const d = span(t, 0.6, 0.75);
    if (d > 0 && t < 0.9) pulse(ctx, [[780, 246], [830, 215], [780, 184]], d, C.red, 'dynamic');
    box(ctx, 190, 370, 'dynamic: prints 3', {w: 260, color: C.red, alpha: span(t, 0.76, 0.82)});
  },
  ['int a=1; p(){return a;} q(){int a=2; return p();} מה תחזיר q ב־static scoping?', ['1', '2', 'שגיאה'], 0, 'p כתובה מחוץ ל־q, ולכן רואה את a הגלובלי.'],
);

const record = scene(
  'מבנה ה־Activation Record',
  34,
  [
    [0, 'כתובות של משתנים מקומיים לא ידועות מראש, ולכן מחשבים אותן ביחס ל־FP.'],
    [0.2, 'למעלה הפרמטרים, שהקורא דחף בסדר הפוך.'],
    [0.45, 'אחריהם כתובת החזרה וה־FP הקודם.'],
    [0.65, 'ומתחת: רגיסטרים שמורים, משתנים מקומיים וזמניים.'],
  ],
  [
    [0, 'גישה למשתנה: FP + offset קבוע מזמן הידור'],
    [0.2, 'פרמטרים: offset חיובי (ראשון ב־FP+8 ב־x86 32-bit)'],
    [0.65, 'מקומיים: offset שלילי (FP−4, FP−8…)'],
  ],
  (ctx, t) => {
    const rows: [string, string, string, number][] = [
      ['param 2', '+12', C.green, 0.2], ['param 1', '+8', C.green, 0.28], ['return address', '+4', C.pink, 0.45], ['previous FP', '0', C.amber, 0.53],
      ['saved registers', '', C.violet, 0.65], ['local x', '-4', C.blue, 0.72], ['temporaries', '', C.dim, 0.8],
    ];
    rows.forEach(([label, off, color, at], i) => {
      const k = span(t, at, at + 0.08);
      const y = 40 + i * 50 + (off === '-4' ? 0 : 0);
      if (k > 0) box(ctx, mix(150, 480, k), y, label, {w: 280, h: 44, color, alpha: k});
      if (off && k >= 1) text(ctx, `FP${off === '0' ? '' : off}`, 690, y, {color, size: 18});
    });
    line(ctx, [280, 190], [335, 190], {arrow: true, color: C.amber, k: span(t, 0.56, 0.62)});
    text(ctx, 'FP', 250, 190, {color: C.amber, alpha: span(t, 0.56, 0.62)});
    line(ctx, [280, 340], [335, 340], {arrow: true, color: C.red, k: span(t, 0.82, 0.88)});
    text(ctx, 'SP', 250, 340, {color: C.red, alpha: span(t, 0.82, 0.88)});
  },
  ['בפונקציה עם שלושה פרמטרים של 4 בתים, איפה הפרמטר השלישי?', ['FP+12', 'FP+16', 'FP−12'], 1, 'ראשון ב־+8, שני ב־+12, שלישי ב־+16.'],
);

const callSeq = scene(
  'רצף הקריאה: מי עושה מה',
  38,
  [
    [0, 'ה־caller שומר את הרגיסטרים שבאחריותו ודוחף ארגומנטים מהאחרון לראשון.'],
    [0.3, 'call דוחף את כתובת החזרה וקופץ.'],
    [0.45, 'ה־prologue של ה־callee שומר FP, קובע FP חדש ומקצה מקום.'],
    [0.75, 'ה־epilogue מפרק הכל בסדר הפוך, וה־caller מנקה את הארגומנטים.'],
  ],
  [
    [0, 'x86 cdecl: ארגומנטים בסדר הפוך; EAX, ECX, EDX הם caller-saved'],
    [0.45, 'push ebp · mov ebp, esp · sub esp, N'],
    [0.6, 'EBX, ESI, EDI הם callee-saved; ערך חזרה ב־EAX'],
    [0.75, 'mov esp, ebp · pop ebp · ret'],
  ],
  (ctx, t) => {
    const lines = ['push ecx        ; caller', 'push 20         ; arg 2', 'push 10         ; arg 1', 'call f', 'push ebp        ; callee', 'mov ebp, esp', 'sub esp, 8', 'mov esp, ebp', 'pop ebp', 'ret', 'add esp, 8      ; caller'];
    const at = [0.03, 0.1, 0.18, 0.3, 0.45, 0.53, 0.6, 0.76, 0.82, 0.88, 0.94];
    code(ctx, 30, 30, lines, {w: 360, lineH: 31, active: at.filter((a) => a <= t).length - 1});
    frames(ctx, t, 650, [['saved ecx', at[0]!, 2], ['20', at[1]!, at[10]!], ['10', at[2]!, at[10]!], ['return address', at[3]!, at[9]!, C.pink], ['old ebp', at[4]!, at[8]!, C.amber], ['locals (8 bytes)', at[6]!, at[7]!, C.green]], 46);
  },
  ['פונקציה משתמשת ב־EBX. מי אחראי לשמור אותו?', ['ה־caller', 'ה־callee', 'אף אחד'], 1, 'EBX הוא callee-saved ב־cdecl.'],
);

// ---------- access links & display ----------
const NEST = ['main {  int g;', '  void p() { int a;', '    void q() { a = g; }', '    void r() { q(); }', '    r(); }', '  p(); }'];

const links = scene(
  'Access Link: איפה המשתנה של העוטף?',
  38,
  [
    [0, 'עם פונקציות מקוננות, q צריכה משתנים של p ושל main.'],
    [0.25, 'כל מסגרת מחזיקה Access Link למסגרת של הפונקציה שעוטפת אותה בקוד.'],
    [0.5, 'ה־Dynamic Link מצביע לקורא, וה־Access Link להורה הלקסיקלי. הם לא בהכרח זהים.'],
    [0.68, 'הגישה ל־g מ־q: הפרש עומקים 2, ולכן שתי קפיצות.'],
  ],
  [
    [0.25, 'Access (lexical) link → ההפעלה האחרונה של הפונקציה העוטפת'],
    [0.5, 'Dynamic link → ה־FP של הקורא'],
    [0.68, 'קפיצות = d(משתמש) − d(מגדיר), ידוע בזמן הידור'],
  ],
  (ctx, t) => {
    code(ctx, 20, 60, NEST, {w: 270, lineH: 32, active: t > 0.68 ? 2 : -1});
    const fr: [string, number, number][] = [['main (d=0)   g', 50, 0.02], ['p (d=1)   a', 145, 0.08], ['r (d=2)', 240, 0.14], ['q (d=2)', 335, 0.2]];
    fr.forEach(([label, y, at]) => box(ctx, 620, y, label, {w: 240, h: 52, color: C.blue, alpha: span(t, at, at + 0.05)}));
    const access = (from: number, to: number, at: number, bend: number) => line(ctx, [500, from], [500, to], {arrow: true, color: C.green, bend, k: span(t, at, at + 0.08)});
    access(145, 55, 0.28, 45); access(240, 150, 0.34, 45); access(335, 160, 0.42, 95);
    for (const [from, to] of [[145, 62], [240, 157], [335, 252]] as const) line(ctx, [742, from], [742, to], {arrow: true, color: C.pink, bend: -30, dashed: true, k: span(t, 0.52, 0.6)});
    text(ctx, 'access', 420, 90, {color: C.green, alpha: span(t, 0.3, 0.35)});
    text(ctx, 'dynamic', 850, 90, {color: C.pink, alpha: span(t, 0.55, 0.6)});
    const walk = span(t, 0.72, 0.9);
    if (walk > 0) pulse(ctx, [[510, 335], [420, 240], [500, 150], [455, 100], [500, 55]], walk, C.amber, walk < 0.5 ? 'hop 1' : 'hop 2');
  },
  ['פונקציה בעומק 3 ניגשת למשתנה שהוגדר בעומק 2. כמה קפיצות ב־Access Link?', ['0', '1', '2'], 1, '3 − 2 = 1.'],
);

const setLink = scene(
  'איך הקורא קובע את ה־Access Link',
  34,
  [
    [0, 'הקורא יודע בזמן הידור איפה הנקראת מוגדרת.'],
    [0.2, 'קריאה לפונקציה מקוננת שלי: ה־link הוא ה־FP שלי.'],
    [0.5, 'קריאה לאחות: אותו link כמו שלי.'],
    [0.75, 'באופן כללי: עולים בשרשרת שלי לפי הפרש העומקים.'],
  ],
  [
    [0.2, 'd(callee) = d(caller)+1 ← link = FP של הקורא'],
    [0.5, 'אחרת: עולים d(caller) − d(callee) + 1 קפיצות'],
  ],
  (ctx, t) => {
    const pos: Pt[] = [[480, 50], [480, 170], [270, 310], [690, 310]];
    ([[1, 0], [2, 1], [3, 1]] as const).forEach(([a, b]) => line(ctx, pos[a]!, pos[b]!, {color: C.dim}));
    ['main', 'p', 'q', 'r'].forEach((n, i) => box(ctx, pos[i]![0], pos[i]![1], n, {w: 130, h: 48, color: i === 2 && t > 0.5 ? C.amber : C.blue}));
    text(ctx, 'nesting tree', 850, 40, {color: C.dim});
    const call = (a: number, b: number, at: number, until: number, label: string, linkFrom: number, linkTo: number) => {
      if (t < at || t > until) return;
      line(ctx, pos[a]!, pos[b]!, {arrow: true, color: C.amber, bend: 45, k: span(t, at, at + 0.08), label});
      line(ctx, pos[linkFrom]!, pos[linkTo]!, {arrow: true, color: C.green, bend: 45, k: span(t, at + 0.1, at + 0.18), label: 'link'});
    };
    call(1, 2, 0.2, 0.48, 'p calls q', 2, 1);
    call(3, 2, 0.52, 0.98, 'r calls q', 2, 1);
  },
  ['q (בת של p) קוראת ל־p עצמה ברקורסיה. לאן יצביע ה־Access Link של ה־p החדשה?', ['למסגרת של q', 'ל־main', 'למסגרת ה־p הקודמת'], 1, 'p מוגדרת ב־main, ולכן ה־link שלה תמיד למסגרת main.'],
);

const display = scene(
  'Display: מערך במקום שרשרת',
  34,
  [
    [0, 'שרשרת ארוכה פירושה הרבה קריאות זיכרון.'],
    [0.2, 'Display הוא מערך: בתא d יושב ה־FP של המסגרת הפעילה בעומק d.'],
    [0.5, 'בכניסה שומרים את הערך הישן בתא ומחליפים אותו.'],
    [0.8, 'ביציאה משחזרים. הגישה למשתנה היא תמיד צעד אחד.'],
  ],
  [
    [0.2, 'Display[d] = FP של ההפעלה האחרונה בעומק d'],
    [0.5, 'entry: saved = Display[d]; Display[d] = FP'],
    [0.8, 'exit: Display[d] = saved'],
  ],
  (ctx, t) => {
    const inR = t > 0.55 && t < 0.82;
    const rows = [['depth', 'FP'], ['0', 'main'], ['1', 'p'], ['2', inR ? 'r' : t > 0.3 ? 's' : '—']];
    table(ctx, 120, 90, rows, {colW: 130, rowH: 52, size: 20, mark: (r) => (r === 3 && t > 0.3 ? C.amber : undefined)});
    frames(ctx, t, 680, [['main', 0, 2], ['p', 0.1, 2], ['s  (d=2)', 0.28, 2], ['r  (d=2)  saved: s', 0.55, 0.82, C.amber]]);
    fly(ctx, [315, 272], [680, 300], span(t, 0.55, 0.65) * (t < 0.66 ? 1 : 0), 'save s', C.violet);
    fly(ctx, [680, 246], [315, 272], span(t, 0.82, 0.92) * (t < 0.93 ? 1 : 0), 'restore s', C.green, 110);
  },
  ['עם Display, כמה קריאות כדי להגיע למסגרת בעומק 1 מתוך עומק 7?', ['6', '1', '7'], 1, 'קוראים ישירות את Display[1].'],
);

// ---------- heap ----------
const BLOCKS = (ctx: Ctx, items: [w: number, label: string, color: string][], y: number) => {
  let x = 60;
  for (const [w, label, color] of items) {
    box(ctx, x + w / 2, y, label, {w: w - 6, h: 60, color, fill: color === C.dim ? '#0a1222' : undefined});
    x += w;
  }
};

const manual = scene(
  'Heap: malloc ו־free',
  34,
  [
    [0, 'אובייקט שצריך לחיות אחרי שהפונקציה חוזרת מוקצה ב־heap.'],
    [0.15, 'malloc מחפשת בלוק פנוי מספיק גדול, ומפצלת אותו.'],
    [0.5, 'free מסמנת את הבלוק כפנוי.'],
    [0.72, 'בלוקים פנויים סמוכים מתאחדים, כדי לא להתפורר.'],
  ],
  [
    [0.15, 'Free list: רשימה של הבלוקים הפנויים בלבד'],
    [0.72, 'Coalescing: איחוד שכנים פנויים'],
    [0.85, 'טעויות: leak, dangling pointer, double free, free על stack'],
  ],
  (ctx, t) => {
    const a = t > 0.2;
    const b = t > 0.35;
    const freeA = t > 0.52;
    const freeB = t > 0.66;
    const merged = t > 0.76;
    if (!a) BLOCKS(ctx, [[840, 'free 100', C.dim]], 200);
    else if (!b) BLOCKS(ctx, [[260, 'a (30)', C.blue], [580, 'free 70', C.dim]], 200);
    else if (merged) BLOCKS(ctx, [[840, 'free 100', C.green]], 200);
    else BLOCKS(ctx, [[260, freeA ? 'free 30' : 'a (30)', freeA ? C.dim : C.blue], [220, freeB ? 'free 25' : 'b (25)', freeB ? C.dim : C.pink], [360, 'free 45', C.dim]], 200);
    const calls: [number, string][] = [[0.15, 'a = malloc(30)'], [0.32, 'b = malloc(25)'], [0.5, 'free(a)'], [0.63, 'free(b)'], [0.75, 'coalesce']];
    const last = calls.filter(([at]) => at <= t).pop();
    if (last) box(ctx, 480, 90, last[1], {w: 260, color: C.amber, glow: true});
  },
  ['אחרי free(p) קוראים את *p. מה הבעיה?', ['Memory leak', 'Dangling pointer', 'Double free'], 1, 'המצביע נשאר אבל הבלוק כבר לא שלנו.'],
);

type Obj = [name: string, at: Pt];
const OBJ: Obj[] = [['A', [330, 90]], ['B', [520, 90]], ['C', [710, 90]], ['D', [520, 270]], ['E', [710, 270]]];
const EDGES: [number, number][] = [[0, 1], [1, 2], [3, 4], [4, 3]];

const heapGraph = (ctx: Ctx, t: number, color: (i: number) => string, alpha: (i: number) => number, note?: (i: number) => string) => {
  box(ctx, 110, 90, 'root', {w: 90, color: C.amber});
  line(ctx, [156, 90], [300, 90], {arrow: true, color: C.amber});
  EDGES.forEach(([a, b]) => line(ctx, OBJ[a]![1], OBJ[b]![1], {arrow: false, bend: a === 4 ? 35 : a === 3 ? 35 : 0, color: C.dim}));
  OBJ.forEach(([n, p], i) => {
    box(ctx, p[0], p[1], n, {w: 70, h: 52, color: color(i), alpha: alpha(i), size: 24});
    if (note) text(ctx, note(i), p[0], p[1] + 45, {color: C.violet, size: 15, alpha: alpha(i)});
  });
};

export const refcount = scene(
  'Reference Counting, ומעגל שנשאר',
  30,
  [
    [0, 'לכל אובייקט מונה של מספר המצביעים אליו.'],
    [0.3, 'כשהמונה יורד לאפס, משחררים, ומעדכנים את הבנים.'],
    [0.65, 'D ו־E מצביעים זה על זה, ולכן המונה שלהם לא יגיע לאפס.'],
  ],
  [
    [0, 'כל השמה מעדכנת מונים: תקורה בכל כתיבת מצביע'],
    [0.3, 'rc == 0 ← free, והפחתה לילדים'],
    [0.65, 'מעגלים דולפים (אפשר לעזור עם weak references)'],
  ],
  (ctx, t) => {
    heapGraph(ctx, t, (i) => (i > 2 ? (t > 0.65 ? C.red : C.blue) : t > 0.35 + i * 0.08 ? C.dim : C.green), (i) => (i <= 2 ? 1 - 0.75 * span(t, 0.38 + i * 0.08, 0.46 + i * 0.08) : 1), (i) => `rc=${i <= 2 ? (t > 0.33 + i * 0.08 ? 0 : 1) : 1}`);
    if (t > 0.3) text(ctx, 'root = null', 110, 140, {color: C.red});
    if (t > 0.72) text(ctx, 'garbage, but rc=1 ✗', 610, 360, {color: C.red, size: 20});
  },
  ['p ו־q מצביעים לאותו אובייקט, ו־rc=2. מבצעים p = null. מה קורה?', ['משחררים', 'rc=1 והאובייקט נשאר', 'rc=0'], 1, 'עדיין יש מצביע אחד.'],
);

export const markSweep = scene(
  'Mark and Sweep',
  32,
  [
    [0, 'מתחילים מה־roots ומסמנים כל מה שאפשר להגיע אליו.'],
    [0.5, 'אחר כך עוברים על כל ה־heap ומשחררים את מה שלא סומן.'],
    [0.8, 'גם המעגל של D ו־E נאסף.'],
  ],
  [
    [0, 'Mark: מה־roots, כל אובייקט שמגיעים אליו'],
    [0.5, 'Sweep: כל לא מסומן חוזר ל־free list'],
    [0.6, 'מופעל בדרך כלל כשהקצאה נכשלת. לא מזיז אובייקטים ← פרגמנטציה'],
  ],
  (ctx, t) => {
    const marked = stepAt(t, 3, 0.1, 0.45);
    const gone = span(t, 0.7, 0.82);
    heapGraph(ctx, t, (i) => (i <= marked ? C.green : C.blue), (i) => (i > 2 ? 1 - 0.8 * gone : 1));
    if (t > 0.08 && t < 0.46) pulse(ctx, [[110, 90], OBJ[0]![1], OBJ[1]![1], OBJ[2]![1]], span(t, 0.1, 0.45), C.green, 'mark');
    const sweep = span(t, 0.5, 0.85);
    if (sweep > 0 && sweep < 1) line(ctx, [240 + sweep * 560, 40], [240 + sweep * 560, 340], {color: C.red, width: 5});
  },
  ['F מצביע ל־A, אבל אף root לא מגיע ל־F. מה יקרה ל־F?', ['נשמר כי הוא מצביע על אובייקט חי', 'משוחרר', 'תלוי ב־rc'], 1, 'מה שקובע הוא אם מגיעים אל F, לא לאן F מצביע.'],
);

export const copying = scene(
  'Copying GC',
  30,
  [
    [0, 'מחלקים את ה־heap לשני חצאים, ומקצים רק באחד.'],
    [0.25, 'כשהוא מתמלא, מעתיקים את החיים לחצי השני בזה אחר זה.'],
    [0.75, 'הופכים תפקידים. אין חורים, וההקצאה הבאה פשוטה.'],
  ],
  [
    [0, 'From-space ו־To-space'],
    [0.25, 'מעתיקים אובייקטים נגישים ומעדכנים מצביעים'],
    [0.75, 'אין פרגמנטציה; המחיר: רק חצי מהזיכרון שימושי'],
  ],
  (ctx, t) => {
    text(ctx, t < 0.8 ? 'From' : 'free', 240, 40, {color: C.dim, size: 20});
    text(ctx, t < 0.8 ? 'To' : 'active', 720, 40, {color: C.dim, size: 20});
    line(ctx, [480, 30], [480, 370], {dashed: true});
    const objs: [string, boolean][] = [['A', true], ['x', false], ['B', true], ['y', false], ['C', true]];
    let n = 0;
    objs.forEach(([name, live], i) => {
      const from: Pt = [80 + i * 85, 200];
      if (live) {
        const to: Pt = [560 + n * 85, 200];
        const k = span(t, 0.28 + n * 0.14, 0.4 + n * 0.14);
        box(ctx, mix(from[0], to[0], k), mix(from[1], to[1], k) - Math.sin(k * Math.PI) * 90, name, {w: 76, h: 60, color: C.green});
        n++;
      } else box(ctx, from[0], from[1], name, {w: 76, h: 60, color: C.red, alpha: 1 - 0.85 * span(t, 0.72, 0.8)});
    });
    line(ctx, [815, 290], [815, 240], {arrow: true, color: C.amber, k: span(t, 0.82, 0.9)});
    text(ctx, 'next free', 815, 310, {color: C.amber, alpha: span(t, 0.82, 0.9)});
  },
  ['ממה תלויה עלות איסוף ב־Copying GC בעיקר?', ['מגודל האשפה', 'מכמות האובייקטים החיים', 'ממספר קריאות free'], 1, 'נוגעים רק באובייקטים שמעתיקים.'],
);

export const LESSONS: RoomLessons = {
  '07-runtime-env.activation-records-offsets': [memory, scoping, record, callSeq],
  '07-runtime-env.links-and-display': [links, setLink, display],
  '07-runtime-env.heap-and-gc': [manual, refcount, markSweep, copying],
};
