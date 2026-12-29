import {box, C, code, line, mix, pulse, span, stepAt, table, text, tree, type Ctx, type MotionScene, type Pt, type RoomLessons, type TreeNode} from '../kit';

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

/** Runs a listing: highlights the line at each step and shows the variables after it. */
function runner(lines: string[], trace: [line: number, vars: string][], w = 340) {
  return (ctx: Ctx, t: number) => {
    const i = Math.max(0, stepAt(t, trace.length, 0.08, 0.95));
    const [row, vars] = trace[i]!;
    const lineH = Math.min(32, 360 / lines.length);
    code(ctx, 40, 20, lines, {w, lineH, active: row});
    vars.split(';').forEach((v, j) => box(ctx, 700, 80 + j * 62, v.trim(), {w: 220, h: 46, color: C.green, size: 20}));
    text(ctx, `step ${i + 1}`, 700, 30, {color: C.dim});
  };
}

const exprTo3ac = scene(
  '3AC: מפרקים עץ להוראות קטנות',
  32,
  [
    [0, 'בקוד ביניים כל הוראה מכילה לכל היותר שלוש כתובות.'],
    [0.2, 'עוברים על העץ מלמטה, וכל צומת פנימי מקבל משתנה זמני.'],
    [0.65, 'ההשמה בשורש כותבת את התוצאה האחרונה.'],
    [0.85, 'ביטוי ארוך אחד הפך לשרשרת פשוטה.'],
  ],
  [
    [0, '3AC: x := y op z (לכל היותר שלוש כתובות)'],
    [0.2, 'E → E1 op E2: E.var = freshVar(); E.code = E1.code ∥ E2.code ∥ הוראה'],
    [0.65, 'S → id := E: E.code ∥ id := E.var'],
  ],
  (ctx, t) => {
    const root: TreeNode = {label: ':=', children: [{label: 'x'}, {label: '-', note: 't3', noteAt: 0.52, children: [{label: '*', note: 't1', noteAt: 0.22, children: [{label: 'a'}, {label: 'b'}]}, {label: '/', note: 't2', noteAt: 0.37, children: [{label: 'c'}, {label: '4'}]}]}]};
    tree(ctx, root, {x: 20, y: 30, w: 520, h: 320}, 1);
    const rows: [string, Pt, number][] = [['t1 := a * b', [170, 250], 0.22], ['t2 := c / 4', [430, 250], 0.37], ['t3 := t1 - t2', [320, 150], 0.52], ['x := t3', [190, 50], 0.68]];
    rows.forEach(([s, from, at], i) => fly(ctx, from, [760, 90 + i * 60], span(t, at, at + 0.12), s, C.violet, 230));
  },
  ['כמה משתנים זמניים צריך עבור y := p + q * r + s?', ['2', '3', '4'], 1, 'q*r, אחר כך p+t1, ואחר כך t2+s.'],
);

const loopRun = scene(
  'קפיצות: הלולאה רצה',
  34,
  [
    [0, 'ב־3AC אין if או while, יש רק תוויות וקפיצות.'],
    [0.2, 'בודקים את התנאי, ואם הוא לא מתקיים קופצים החוצה.'],
    [0.5, 'בסוף הגוף יש goto חזרה לתחילת הלולאה.'],
  ],
  [
    [0, 'goto L : קפיצה ללא תנאי'],
    [0.2, 'if x ▵ y goto L : קפיצה מותנית'],
  ],
  runner(
    ['s := 0', 'k := 3', 'L1: if k <= 0 goto L2', '    s := s + k', '    k := k - 1', '    goto L1', 'L2: print s'],
    [[0, 's = 0'], [1, 's = 0; k = 3'], [2, 's = 0; k = 3'], [3, 's = 3; k = 3'], [4, 's = 3; k = 2'], [5, 's = 3; k = 2'], [2, 's = 3; k = 2'], [3, 's = 5; k = 2'], [4, 's = 5; k = 1'], [5, 's = 5; k = 1'], [2, 's = 5; k = 1'], [3, 's = 6; k = 1'], [4, 's = 6; k = 0'], [5, 's = 6; k = 0'], [2, 's = 6; k = 0'], [6, 'print 6']],
  ),
  ['באותו קוד, אם מתחילים עם k := 2, מה יודפס?', ['2', '3', '6'], 1, '2+1=3.'],
);

/** Blocks of generated code that slide into their order, with jumps drawn between them. */
function layout(blocks: [label: string, color: string, at: number][], jumps: [from: number, to: number, label: string, at: number][]) {
  return (ctx: Ctx, t: number) => {
    const y = (i: number) => 40 + i * (340 / blocks.length);
    blocks.forEach(([label, color, at], i) => {
      const k = span(t, at, at + 0.1);
      if (k > 0) box(ctx, mix(i % 2 ? 1100 : -200, 420, k), y(i), label, {w: 400, h: 340 / blocks.length - 10, color, alpha: k});
    });
    jumps.forEach(([from, to, label, at], j) => {
      const k = span(t, at, at + 0.08);
      if (k <= 0) return;
      const x = 622;
      const bend = 50 + j * 45;
      line(ctx, [x, y(from)], [x, y(to)], {bend: to > from ? -bend : bend, arrow: true, color: C.amber, k});
      text(ctx, label, x + bend / 2 + 40, (y(from) + y(to)) / 2, {color: C.amber, size: 15, alpha: k});
    });
  };
}

const ifElse = scene(
  'תרגום if ו־if/else',
  30,
  [
    [0, 'מייצרים תוויות חדשות, ומשרשרים את קטעי הקוד לפי הסדר.'],
    [0.2, 'קודם התנאי, ואם הוא שקר קופצים ל־else.'],
    [0.6, 'בסוף ענף ה־then חייבים לדלג על ה־else.'],
  ],
  [
    [0, 'freshLabel(): תווית שלא הייתה בשימוש'],
    [0.2, "S → if E then S1 else S2: E.code ∥ if E.var=0 goto Lelse ∥ S1 ∥ goto next ∥ Lelse: S2 ∥ next:"],
  ],
  layout(
    [['E.code', C.blue, 0.05], ['if E.var = 0 goto Lelse', C.amber, 0.18], ['S1.code', C.green, 0.3], ['goto Lnext', C.amber, 0.55], ['Lelse:  S2.code', C.pink, 0.4], ['Lnext:', C.dim, 0.45]],
    [[1, 4, 'false', 0.68], [3, 5, 'skip else', 0.8]],
  ),
  ['ב־if בלי else, לאן קופצים כשהתנאי שקר?', ['לתחילת S1', 'אל S.next, אחרי S1', 'אל התנאי מחדש'], 1, 'אין ענף אחר, ולכן ממשיכים אל מה שאחרי ה־if.'],
);

const whileS = scene(
  'תרגום while',
  24,
  [
    [0, 'ל־while יש תווית התחלה, כי חוזרים לבדוק את התנאי.'],
    [0.6, 'קפיצה אחת יוצאת מהלולאה, ואחת חוזרת להתחלה.'],
  ],
  [[0.3, 'S → while E do S1: begin: E.code ∥ if E.var=0 goto next ∥ S1 ∥ goto begin ∥ next:']],
  layout(
    [['Lbegin:  E.code', C.blue, 0.05], ['if E.var = 0 goto Lnext', C.amber, 0.18], ['S1.code', C.green, 0.3], ['goto Lbegin', C.amber, 0.42], ['Lnext:', C.dim, 0.5]],
    [[1, 4, 'false', 0.64], [3, 0, 'again', 0.78]],
  ),
  ['לאן מצביע ה־goto שבסוף הגוף?', ['אל S1', 'אל בדיקת התנאי (begin)', 'אל Lnext'], 1, 'צריך לחשב את התנאי מחדש בכל איטרציה.'],
);

const arrays = scene(
  'מערכים: מאינדקס לכתובת',
  34,
  [
    [0, 'גודל של מערך הוא מספר האיברים כפול גודל איבר.'],
    [0.2, 'במערך דו־ממדי שורות נשמרות אחת אחרי השנייה.'],
    [0.45, 'כדי להגיע ל־m[1][2] מדלגים על שורה שלמה, ועוד שני איברים.'],
    [0.75, 'ב־3AC מחשבים את ההיסט, ואז ניגשים דרך מצביע.'],
  ],
  [
    [0, 'T → T1[n]: width = n · T1.width'],
    [0.45, 'addr(m[i][j]) = base + i·(cols·w) + j·w'],
    [0.75, 'x := *t (load) ;  *t := y (store)'],
  ],
  (ctx, t) => {
    text(ctx, 'int m[3][4] ,  w = 4', 250, 30, {size: 20});
    const target = span(t, 0.45, 0.72);
    for (let i = 0; i < 12; i++) {
      const toRow = span(t, 0.2, 0.36);
      const x = mix(60 + i * 77, 120 + (i % 4) * 80, 1 - toRow);
      const y = mix(330, 90 + Math.floor(i / 4) * 50, 1 - toRow);
      box(ctx, x, y, String(i * 4), {w: 70, h: 36, color: i === 6 && target > 0.95 ? C.amber : [C.blue, C.green, C.pink][Math.floor(i / 4)]!, glow: i === 6 && target > 0.95});
    }
    if (target > 0 && t < 0.99) pulse(ctx, [[60, 290], [368, 290], [522, 290]], target, C.amber, target < 0.66 ? '+1 row (16)' : '+2·4 (8)');
    code(ctx, 620, 70, ['t1 := i * 16', 't2 := j * 4', 't3 := t1 + t2', 't4 := m + t3', 'x := *t4'], {w: 240, show: Math.max(0, stepAt(t, 5, 0.6, 0.95) + 1)});
  },
  ['double d[5][10], וגודל double הוא 8. מה ההיסט של d[2][3] בבתים?', ['184', '23', '104'], 0, '2·(10·8) + 3·8 = 184.'],
);

// ---------- short circuit & backpatching ----------
const shortCircuit = scene(
  'Short-circuit: לא מחשבים מה שלא צריך',
  30,
  [
    [0, 'ב־or, אם הצד השמאלי אמת, התוצאה כבר ידועה.'],
    [0.45, 'ב־and, אם הצד השמאלי שקר, לא בודקים את הימני.'],
    [0.75, 'זה גם משנה התנהגות: הצד הימני אולי לא רץ כלל.'],
  ],
  [
    [0, 'x or y ≡ if x then true else y'],
    [0.45, 'x and y ≡ if x then y else false'],
  ],
  (ctx, t) => {
    const row = (y: number, op: string, left: boolean, at: number) => {
      box(ctx, 200, y, left ? 'n == 0  (true)' : 'p != null  (false)', {w: 220, color: span(t, at, at + 0.1) > 0.5 ? (left ? C.green : C.red) : C.blue});
      box(ctx, 390, y, op, {w: 70, color: C.dim});
      const skipped = t > at + 0.22;
      box(ctx, 570, y, op === 'or' ? 'slowCheck()' : 'p.len > 0', {w: 200, color: skipped ? C.dim : C.blue, alpha: skipped ? 0.3 : 1});
      const k = span(t, at + 0.1, at + 0.3);
      if (k > 0 && k < 1) pulse(ctx, [[200, y - 30], [390, y - 70], [840, y - 20]], k, left ? C.green : C.red, 'jump');
      box(ctx, 840, y, left ? 'true' : 'false', {w: 100, color: left ? C.green : C.red, alpha: span(t, at + 0.28, at + 0.32), glow: true});
    };
    row(130, 'or', true, 0.08);
    row(290, 'and', false, 0.46);
  },
  ['ב־f() and g(), כאשר f מחזירה false. כמה מהפונקציות רצות?', ['שתיהן', 'רק f', 'אף אחת'], 1, 'התוצאה ידועה אחרי f, ו־g לא נקראת.'],
);

const jumping = scene(
  'קוד קופץ: true ו־false כתוויות',
  34,
  [
    [0, 'ביטוי בוליאני לא חייב להחזיר ערך. הוא יכול פשוט לקפוץ.'],
    [0.2, 'כל ביטוי מקבל מהאב שתי תוויות: לאן לקפוץ באמת, ולאן בשקר.'],
    [0.45, 'ב־and, הצלחה של הראשון ממשיכה אל השני. כישלון יוצא מיד.'],
    [0.75, 'ב־or זה הפוך, וב־not פשוט מחליפים בין התוויות.'],
  ],
  [
    [0.45, 'and: B1.true = L חדשה, B1.false = B.false, B2 יורש את שתיהן'],
    [0.75, 'or: B1.true = B.true, B1.false = L חדשה'],
    [0.85, 'not: B1.true = B.false, B1.false = B.true (בלי הוראות)'],
  ],
  (ctx, t) => {
    const root: TreeNode = {label: 'and', children: [{label: 'x < y'}, {label: 'z == 0'}]};
    tree(ctx, root, {x: 40, y: 30, w: 420, h: 180}, 1, {nodeW: 100, nodeH: 38});
    const tag = (from: Pt, to: Pt, label: string, color: string, at: number) => fly(ctx, from, to, span(t, at, at + 0.1), label, color, 130);
    tag([250, 50], [120, 49], 'T: Lt', C.green, 0.2);
    tag([250, 50], [380, 49], 'F: Lf', C.red, 0.26);
    tag([250, 50], [90, 240], 'T: L1', C.green, 0.48);
    tag([380, 49], [210, 280], 'F: Lf', C.red, 0.54);
    tag([120, 49], [310, 240], 'T: Lt', C.green, 0.62);
    tag([380, 49], [420, 280], 'F: Lf', C.red, 0.66);
    code(ctx, 570, 60, ['    if x < y goto L1', '    goto Lf', 'L1: if z == 0 goto Lt', '    goto Lf'], {w: 330, lineH: 40, show: stepAt(t, 4, 0.55, 0.95) + 1});
  },
  ['B → B1 or B2 עם B.true=Lt ו־B.false=Lf. מהו B2.true?', ['Lt', 'Lf', 'תווית חדשה'], 0, 'אם B2 אמת, כל ה־or אמת.'],
);

const backpatch = scene(
  'Backpatching: ממלאים יעדים אחר כך',
  36,
  [
    [0, 'במעבר אחד לא תמיד יודעים לאן לקפוץ, כי הקוד עוד לא נכתב.'],
    [0.15, 'כותבים קפיצות עם חור, ושומרים את מספרי השורות ברשימות.'],
    [0.5, 'כשמגיעים ל־B2 יודעים איפה הוא מתחיל, וממלאים את החור של B1.'],
    [0.75, 'מה שנשאר פתוח עובר הלאה לאב, ברשימות מאוחדות.'],
  ],
  [
    [0.15, 'makelist(i) · merge(p1,p2) · backpatch(p,L)'],
    [0.5, 'B → B1 and M B2: backpatch(B1.truelist, M.instr)'],
    [0.75, 'truelist = B2.truelist ; falselist = merge(B1.falselist, B2.falselist)'],
  ],
  (ctx, t) => {
    const filled = t > 0.56;
    const lines = [`200: if x < y goto ${filled ? '202' : '___'}`, '201: goto ___', '202: if z == 0 goto ___', '203: goto ___'];
    code(ctx, 40, 90, lines, {w: 340, lineH: 40, show: stepAt(t, 4, 0.12, 0.44) + 1, active: t > 0.5 && t < 0.68 ? 0 : -1});
    text(ctx, 'and  (x < y, z == 0)', 210, 45, {size: 20});
    const chip = (x: number, y: number, label: string, color: string, at: number) => box(ctx, x, y, label, {w: 230, h: 36, color, alpha: span(t, at, at + 0.05)});
    chip(540, 80, 'B1.true = {200}', C.green, 0.18);
    chip(540, 130, 'B1.false = {201}', C.red, 0.24);
    chip(810, 80, 'B2.true = {202}', C.green, 0.34);
    chip(810, 130, 'B2.false = {203}', C.red, 0.42);
    fly(ctx, [700, 210], [260, 117], span(t, 0.5, 0.58), '202', C.amber, 70);
    box(ctx, 540, 80, 'M.instr = 202', {w: 230, h: 36, color: C.amber, alpha: span(t, 0.48, 0.52) - span(t, 0.62, 0.66)});
    fly(ctx, [810, 80], [580, 280], span(t, 0.76, 0.86), 'true = {202}', C.green, 200);
    fly(ctx, [540, 130], [810, 280], span(t, 0.82, 0.92), 'false = {201,203}', C.red, 220);
    fly(ctx, [810, 130], [810, 280], span(t, 0.82, 0.92), 'false = {201,203}', C.red, 220);
  },
  ['ב־B → B1 or M B2, איזו רשימה ממלאים ב־M.instr?', ['B1.truelist', 'B1.falselist', 'B2.truelist'], 1, 'עוברים אל B2 רק כש־B1 שקר.'],
);

// ---------- LLVM ----------
const llvmMem = scene(
  'LLVM IR: רגיסטרים וזיכרון',
  32,
  [
    [0, 'LLVM הוא קוד ביניים עם טיפוסים, שנראה כמו אסמבלי.'],
    [0.15, 'alloca מקצה מקום על המחסנית ומחזיר מצביע אליו.'],
    [0.4, 'store כותב לזיכרון, ו־load קורא ממנו לרגיסטר חדש.'],
    [0.75, 'getelementptr מחשב כתובת של איבר, ולא ניגש לזיכרון.'],
  ],
  [
    [0.15, '%a = alloca i32  (הטיפוס של %a הוא i32*)'],
    [0.4, 'store i32 v, i32* %p  ·  %r = load i32, i32* %p'],
    [0.75, 'getelementptr: base pointer ואינדקסים, חישוב כתובת בלבד'],
  ],
  (ctx, t) => {
    const lines = ['%n = alloca i32', 'store i32 8, i32* %n', '%v = load i32, i32* %n', '%arr = alloca [4 x i32]', '%p = getelementptr [4 x i32],', '     [4 x i32]* %arr, i32 0, i32 2'];
    const at = t < 0.15 ? -1 : t < 0.4 ? 0 : t < 0.58 ? 1 : t < 0.75 ? 2 : t < 0.86 ? 3 : 4;
    code(ctx, 30, 60, lines, {w: 380, lineH: 34, active: at});
    text(ctx, 'stack memory', 600, 30, {color: C.dim});
    box(ctx, 600, 90, t > 0.5 ? '8' : ' ', {w: 100, h: 56, color: C.blue, alpha: span(t, 0.18, 0.24), size: 24});
    fly(ctx, [260, 112], [600, 90], span(t, 0.41, 0.5), '8', C.amber, 50);
    fly(ctx, [600, 90], [840, 90], span(t, 0.6, 0.7), '%v = 8', C.green, 130);
    for (let i = 0; i < 4; i++) box(ctx, 500 + i * 80, 240, `[${i}]`, {w: 74, h: 50, color: i === 2 && t > 0.9 ? C.amber : C.blue, alpha: span(t, 0.77, 0.82)});
    line(ctx, [840, 340], [660, 270], {arrow: true, color: C.amber, k: span(t, 0.88, 0.95)});
    box(ctx, 860, 345, '%p', {w: 70, color: C.amber, alpha: span(t, 0.86, 0.9)});
  },
  ['מה הטיפוס של %v אחרי %v = load i64, i64* %q?', ['i64', 'i64*', 'void'], 0, 'load מחזיר את הערך עצמו, לא את הכתובת.'],
);

const llvmBlocks = scene(
  'Basic Blocks ו־Terminators',
  28,
  [
    [0, 'כל בלוק ב־LLVM מתחיל בתווית.'],
    [0.2, 'והוא חייב להסתיים בהוראת Terminator: קפיצה או חזרה.'],
    [0.55, 'אין נפילה שקטה לבלוק הבא. חייבים לכתוב br.'],
    [0.75, 'br מותנה מקבל ערך i1 ושתי תוויות.'],
  ],
  [
    [0.2, 'Terminator: ret · br · switch · unreachable (ועוד)'],
    [0.55, 'בדיוק Terminator אחד, ובסוף הבלוק'],
    [0.75, '%b = icmp slt i32 %x, %y  ← i1'],
  ],
  (ctx, t) => {
    const block = (x: number, y: number, name: string, body: string[], end: string, at: number) => {
      code(ctx, x, y, [name, ...body, t > at ? end : '  ???'], {w: 250, lineH: 26, active: body.length + 1, color: t > at ? C.green : C.red});
    };
    block(355, 20, 'entry:', ['  %b = icmp slt i32 %x, %y'], '  br i1 %b, label %lo, label %hi', 0.75);
    block(120, 170, 'lo:', ['  call void @left()'], '  br label %done', 0.55);
    block(590, 170, 'hi:', ['  call void @right()'], '  br label %done', 0.6);
    block(355, 300, 'done:', [], '  ret void', 0.3);
    const edge = (a: Pt, b: Pt, at: number) => line(ctx, a, b, {arrow: true, color: C.amber, k: span(t, at, at + 0.06)});
    edge([410, 121], [260, 168], 0.78); edge([550, 121], [700, 168], 0.8);
    edge([260, 265], [380, 298], 0.62); edge([700, 265], [580, 298], 0.66);
  },
  ['בלוק מסתיים ב־call ואחריו מתחילה תווית חדשה. מה יקרה?', ['נופלים אוטומטית לבלוק הבא', 'ה־verifier דוחה את הקוד', 'נוסף ret אוטומטית'], 1, 'חסר Terminator.'],
);

const ssa = scene(
  'SSA ו־phi',
  36,
  [
    [0, 'ב־SSA לכל רגיסטר יש הגדרה אחת בלבד.'],
    [0.25, 'ומה אם שני ענפים נותנים ערך שונה לאותו משתנה?'],
    [0.45, 'phi בוחר את הערך לפי הבלוק שממנו הגענו.'],
    [0.8, 'אפשרות אחרת: לשמור את המשתנה בזיכרון עם alloca, כי על store אין מגבלת SSA.'],
  ],
  [
    [0, 'SSA: Static Single Assignment'],
    [0.45, '%m = phi i32 [ %a, %then ], [ %b, %else ]'],
    [0.8, 'כתיבה לזיכרון (store) אינה כפופה ל־SSA'],
  ],
  (ctx, t) => {
    box(ctx, 480, 40, 'br i1 %c', {w: 160});
    box(ctx, 250, 140, '%a = add i32 %x, 1', {w: 260, color: C.green});
    box(ctx, 710, 140, '%b = mul i32 %x, 2', {w: 260, color: C.pink});
    box(ctx, 480, 290, t > 0.45 ? '%m = phi [%a,%then], [%b,%else]' : '%m = ?', {w: 400, h: 56, color: C.amber, glow: t > 0.45});
    line(ctx, [430, 62], [270, 118], {arrow: true}); line(ctx, [530, 62], [690, 118], {arrow: true});
    line(ctx, [250, 162], [420, 260], {arrow: true}); line(ctx, [710, 162], [540, 260], {arrow: true});
    const run = (a: number, x: number, color: string, v: string) => {
      const k = span(t, a, a + 0.14);
      if (k > 0 && k < 1) pulse(ctx, [[480, 40], [x, 140], [480, 290]], k, color, v);
      if (k >= 1 && t < a + 0.17) text(ctx, `%m = ${v}`, 480, 350, {color, size: 22});
    };
    text(ctx, 'x = 5', 100, 40, {size: 20, color: C.dim});
    run(0.48, 250, C.green, '6');
    run(0.66, 710, C.pink, '10');
  },
  ['%r = phi i32 [ 7, %p ], [ 9, %q ]. הגענו מ־%q. מה %r?', ['7', '9', '16'], 1, 'phi בוחר לפי הקודם שממנו הגענו.'],
);

const widths = scene(
  'הקצאת מקום: offset לכל הצהרה',
  28,
  [
    [0, 'בזמן ההידור עוברים על ההצהרות וסופרים כמה מקום תפוס.'],
    [0.25, 'כל משתנה מקבל את ה־offset הנוכחי, ואז המונה גדל ב־width.'],
    [0.8, 'כך יודעים איפה כל משתנה נמצא.'],
  ],
  [[0.25, 'enter(name, type, offset); offset = offset + type.width']],
  (ctx, t) => {
    const rows = [['name', 'type', 'offset'], ['id', 'int', '0'], ['avg', 'double', '4'], ['buf', 'array(5,int)', '12']];
    const k = stepAt(t, 3, 0.22, 0.75);
    table(ctx, 60, 80, rows, {colW: [90, 170, 90], rowH: 40, show: (r) => r === 0 || r <= k + 1});
    const sizes: [string, number, string][] = [['id', 4, C.blue], ['avg', 8, C.green], ['buf', 20, C.pink]];
    let off = 0;
    sizes.forEach(([n, w, color], i) => {
      if (i <= k) box(ctx, 480 + (off + w / 2) * 13, 290, `${n} (${w})`, {w: w * 13 - 4, h: 56, color});
      off += w;
    });
    const total = [4, 12, 32][k] ?? 0;
    text(ctx, `offset = ${total}`, 700, 180, {color: C.amber, size: 26});
    line(ctx, [480 + total * 13, 360], [480 + total * 13, 322], {arrow: true, color: C.amber});
  },
  ['אחרי ההצהרות למעלה מוסיפים int z. מה ה־offset שלו?', ['12', '32', '36'], 1, 'z מקבל את המונה הנוכחי, 32.'],
);

export const LESSONS: RoomLessons = {
  '06-ir-codegen.three-address-control': [exprTo3ac, loopRun, ifElse, whileS, widths, arrays],
  '06-ir-codegen.short-circuit-backpatching': [shortCircuit, jumping, backpatch],
  '06-ir-codegen.llvm-ir-terminators': [llvmMem, llvmBlocks, ssa],
};
