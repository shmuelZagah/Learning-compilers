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

const PROG = ['1  s = 0', '2  i = 0', '3  if i >= n goto 8', '4  t1 = i * 4', '5  s = s + a[t1]', '6  i = i + 1', '7  goto 3', '8  print s'];

const leaders = scene(
  'חלוקה ל־Basic Blocks',
  36,
  [
    [0, 'בלוק בסיסי: נכנסים רק בהוראה הראשונה, ויוצאים רק באחרונה.'],
    [0.14, 'כלל 1: ההוראה הראשונה היא leader.'],
    [0.3, 'כלל 2: יעד של קפיצה הוא leader.'],
    [0.5, 'כלל 3: ההוראה שאחרי קפיצה היא leader.'],
    [0.72, 'כל בלוק מתחיל ב־leader ונמשך עד ה־leader הבא.'],
  ],
  [
    [0.14, 'Leader: (1) ההוראה הראשונה'],
    [0.3, '(2) יעד של goto / if'],
    [0.5, '(3) ההוראה שאחרי goto / if'],
    [0.72, 'בלוק = leader עד לפני ה־leader הבא'],
  ],
  (ctx, t) => {
    const found: [row: number, at: number, why: string][] = [[0, 0.16, 'rule 1'], [7, 0.34, 'rule 2 (+3)'], [2, 0.42, 'rule 2'], [3, 0.55, 'rule 3']];
    code(ctx, 60, 50, PROG, {w: 320, lineH: 38});
    for (const [row, at] of found) if (t >= at) box(ctx, 220, 76 + row * 38, '', {w: 310, h: 34, color: C.amber, fill: 'rgba(251,191,36,0.1)'});
    for (const [row, at, why] of found) box(ctx, 450, 76 + row * 38, why, {w: 130, h: 30, color: C.amber, size: 15, alpha: span(t, at, at + 0.04)});
    ([['B1: 1-2', 0, 2, C.blue], ['B2: 3', 2, 1, C.pink], ['B3: 4-7', 3, 4, C.green], ['B4: 8', 7, 1, C.violet]] as const).forEach(([label, row, n, color], i) => {
      const k = span(t, 0.72 + i * 0.05, 0.78 + i * 0.05);
      if (k > 0) box(ctx, mix(900, 700, k), 57 + row * 38 + (n * 38) / 2, label, {w: 260, h: n * 38 - 6, color, alpha: k});
    });
  },
  ['כמה leaders יש ב: (1) x=0 (2) x=x+1 (3) if x<9 goto 2 (4) print x ?', ['2', '3', '4'], 1, 'שורה 1 (ראשונה), שורה 2 (יעד), שורה 4 (אחרי קפיצה).'],
);

const cfg = scene(
  'Control Flow Graph',
  32,
  [
    [0, 'הבלוקים הם הצמתים של הגרף.'],
    [0.2, 'קשת מוסיפים אם הזרימה יכולה לעבור מבלוק לבלוק.'],
    [0.45, 'אחרי if יש שתי קשתות: ליעד הקפיצה ולבלוק הבא.'],
    [0.68, 'קשת שחוזרת אחורה יוצרת לולאה.'],
  ],
  [
    [0.2, 'קשת B→C: קפיצה מסוף B אל C, או נפילה ישירה'],
    [0.45, 'אחרי goto ללא תנאי אין נפילה לבלוק הבא'],
  ],
  (ctx, t) => {
    box(ctx, 360, 50, 'B1: s=0; i=0', {w: 260});
    box(ctx, 360, 155, 'B2: if i>=n goto B4', {w: 280, color: C.pink});
    box(ctx, 360, 275, 'B3: body; i=i+1; goto B2', {w: 310, color: C.green});
    box(ctx, 740, 275, 'B4: print s', {w: 180, color: C.violet});
    line(ctx, [360, 74], [360, 130], {arrow: true, k: span(t, 0.22, 0.32)});
    line(ctx, [360, 180], [360, 250], {arrow: true, k: span(t, 0.46, 0.54), color: C.green, label: 'false'});
    line(ctx, [505, 155], [730, 250], {arrow: true, k: span(t, 0.54, 0.62), color: C.red, label: 'true'});
    line(ctx, [200, 275], [215, 160], {arrow: true, k: span(t, 0.68, 0.78), color: C.amber, bend: -90, label: 'back'});
    if (t > 0.8) {
      const k = (span(t, 0.8, 1) * 3) % 1;
      box(ctx, 540, mix(155, 275, k), 'pc', {w: 44, h: 28, color: C.amber, glow: true, size: 14});
    }
  },
  ['בלוק מסתיים ב־goto L (ללא תנאי). כמה קשתות יוצאות ממנו?', ['1', '2', '0'], 0, 'רק אל L.'],
);

const dag = scene(
  'DAG של בלוק: ביטוי משותף',
  40,
  [
    [0, 'בונים גרף של הערכים בבלוק. עלה הוא ערך התחלתי.'],
    [0.2, 't1 = x * y יוצר צומת כפל.'],
    [0.38, 't2 = x * y: אותה פעולה ואותם ילדים, ולכן רק מוסיפים תווית.'],
    [0.56, 'x מקבל ערך חדש, והתווית x עוברת לצומת החדש.'],
    [0.76, 't3 = x * y משתמש ב־x החדש, ולכן זה צומת אחר.'],
  ],
  [
    [0.38, 'אם קיים צומת (op, left, right), ממחזרים אותו'],
    [0.56, 'השמה מחדש מזיזה את התווית; הצומת הישן נשאר'],
    [0.85, 'כתיבה דרך מצביע או למערך: לבטל שמרנית ביטויים שאולי השתנו'],
  ],
  (ctx, t) => {
    code(ctx, 40, 110, ['t1 = x * y', 't2 = x * y', 'x  = t1 + t2', 't3 = x * y'], {w: 250, lineH: 42, active: t > 0.2 ? stepAt(t, 4, 0.2, 0.92) : -1});
    box(ctx, 450, 340, t > 0.6 ? 'x0' : 'x', {w: 80, color: C.dim});
    box(ctx, 640, 340, 'y', {w: 80, color: C.dim});
    const mul1 = span(t, 0.22, 0.3);
    if (mul1 > 0) {
      line(ctx, [530, 245], [450, 318], {color: C.dim, k: mul1});
      line(ctx, [560, 245], [640, 318], {color: C.dim, k: mul1});
      box(ctx, 545, 220, t > 0.42 ? '*   t1, t2' : '*   t1', {w: 170, color: t > 0.4 && t < 0.52 ? C.green : C.blue, glow: t > 0.4 && t < 0.52, alpha: mul1});
    }
    const add = span(t, 0.58, 0.66);
    if (add > 0) {
      line(ctx, [520, 125], [520, 195], {color: C.dim, bend: -25, k: add});
      line(ctx, [570, 125], [570, 195], {color: C.dim, bend: 25, k: add});
      box(ctx, 545, 100, '+   x', {w: 130, color: C.amber, alpha: add});
    }
    const mul2 = span(t, 0.78, 0.86);
    if (mul2 > 0) {
      line(ctx, [700, 65], [610, 95], {color: C.dim, k: mul2});
      line(ctx, [745, 70], [665, 318], {color: C.dim, k: mul2, bend: 50});
      box(ctx, 750, 45, '*   t3', {w: 130, color: C.pink, alpha: mul2});
    }
  },
  ['a = p+q; p = 0; b = p+q. האם a ו־b חולקים צומת?', ['כן', 'לא', 'תלוי ברגיסטרים'], 1, 'p השתנה בין שני החישובים.'],
);

const nextUse = scene(
  'Liveness ו־Next-Use: סורקים אחורה',
  40,
  [
    [0, 'משתנה חי אם עוד ישתמשו בערך הנוכחי שלו.'],
    [0.15, 'בסוף הבלוק משתני התוכנית a, b, c חיים; הזמניים מתים.'],
    [0.3, 'בשורה 3 קודם מסמנים ש־a מת, ואז ש־u ו־t חיים.'],
    [0.52, 'שורה 2: u מת, t ו־c חיים.'],
    [0.72, 'שורה 1: t מת, a ו־b חיים.'],
  ],
  [
    [0.15, 'הנחה: משתנים לא־זמניים חיים ביציאה מהבלוק'],
    [0.3, 'x = y op z: קודם x ← dead, אחר כך y,z ← live, next use = i'],
  ],
  (ctx, t) => {
    const k = t < 0.3 ? 0 : t < 0.52 ? 1 : t < 0.72 ? 2 : 3;
    code(ctx, 30, 120, ['1  t = a + b', '2  u = t * c', '3  a = u - t'], {w: 230, lineH: 44, active: k ? 3 - k : -1});
    const rows = [['point', 'a', 'b', 'c', 't', 'u'], ['exit', 'L', 'L', 'L', 'D', 'D'], ['before 3', 'D', 'L', 'L', 'L:3', 'L:3'], ['before 2', 'D', 'L', 'L:2', 'L:2', 'D'], ['before 1', 'L:1', 'L:1', 'L:2', 'D', 'D']];
    table(ctx, 310, 80, rows, {colW: 98, rowH: 48, size: 19, show: (r) => r <= k + 1, mark: (r) => (r === k + 1 ? C.amber : undefined)});
    text(ctx, 'scan ↑', 145, 90, {color: C.amber, alpha: span(t, 0.25, 0.3)});
  },
  ['ב־x = x + 1, מה מצבו של x לפני ההוראה?', ['dead', 'live'], 1, 'קודם מסמנים dead ואז, בגלל השימוש בצד ימין, live.'],
);

const descriptors = scene(
  'ייצור קוד עם Descriptors',
  40,
  [
    [0, 'המהדר זוכר מה יש בכל רגיסטר, ואיפה נמצא כל משתנה.'],
    [0.15, 'טוענים את y ואת z לרגיסטרים.'],
    [0.42, 'x נמצא עכשיו רק ב־R3, והזיכרון שלו לא מעודכן.'],
    [0.6, 'y כבר ב־R1, ולכן לא טוענים שוב.'],
    [0.8, 'בסוף הבלוק כותבים לזיכרון את מה שחי.'],
  ],
  [
    [0, 'Register descriptor: אילו משתנים בכל רגיסטר'],
    [0.15, 'Address descriptor: היכן הערך העדכני (רגיסטר / זיכרון)'],
    [0.6, 'ערך שכבר ברגיסטר לא נטען שוב'],
    [0.8, 'exit: ST לכל משתנה חי שהזיכרון שלו ישן'],
  ],
  (ctx, t) => {
    const n = [0.15, 0.28, 0.42, 0.6, 0.8, 0.9].filter((a) => a <= t).length;
    text(ctx, 'x = y + z ;  w = x + y', 190, 35, {size: 20});
    code(ctx, 40, 70, ['LD  R1, y', 'LD  R2, z', 'ADD R3, R1, R2', 'ADD R2, R3, R1', 'ST  x, R3', 'ST  w, R2'], {w: 300, lineH: 40, active: n - 1});
    table(ctx, 400, 50, [['R1', 'R2', 'R3'], [n >= 1 ? 'y' : '—', n >= 4 ? 'w' : n >= 2 ? 'z' : '—', n >= 3 ? 'x' : '—']], {colW: 170, rowH: 46, size: 22});
    table(ctx, 400, 200, [
      ['x', 'y', 'z', 'w'],
      [n >= 5 ? 'R3, mem' : n >= 3 ? 'R3' : 'mem', n >= 1 ? 'R1, mem' : 'mem', n >= 4 ? 'mem' : n >= 2 ? 'R2, mem' : 'mem', n >= 6 ? 'R2, mem' : n >= 4 ? 'R2' : '—'],
    ], {colW: 128, rowH: 46, size: 19});
    text(ctx, 'register descriptor', 655, 165, {color: C.dim, size: 15});
    text(ctx, 'address descriptor', 655, 315, {color: C.dim, size: 15});
  },
  ['אחרי ADD R3,R1,R2 (x = y+z), איפה הערך העדכני של x?', ['בזיכרון', 'רק ב־R3', 'בשניהם'], 1, 'עוד לא ביצענו ST.'],
);

type N = [name: string, at: Pt];
const graph = (ctx: Ctx, nodes: N[], edges: [number, number][], color: (i: number) => string, gone: (i: number) => boolean) => {
  edges.forEach(([a, b]) => line(ctx, nodes[a]![1], nodes[b]![1], {color: gone(a) || gone(b) ? '#1c2a44' : C.dim}));
  nodes.forEach(([n, p], i) => box(ctx, p[0], p[1], n, {w: 56, h: 48, size: 22, color: gone(i) ? '#1c2a44' : color(i)}));
};
const REG = [C.red, C.green, C.blue];

const coloring = scene(
  'צביעת גרף: Simplify ו־Select',
  44,
  [
    [0, 'שני משתנים שחיים באותו זמן מפריעים זה לזה, ולכן צריכים רגיסטרים שונים.'],
    [0.15, 'Simplify: מסירים צומת עם פחות מ־3 שכנים, ודוחפים למחסנית.'],
    [0.52, 'Select: שולפים בסדר הפוך, ובוחרים צבע שאין לשכנים.'],
    [0.88, 'חמישה משתנים בשלושה רגיסטרים.'],
  ],
  [
    [0, 'קשת = interference; צבע = רגיסטר; K = מספר הרגיסטרים'],
    [0.15, 'deg < K ← תמיד יימצא צבע, ולכן בטוח להסיר'],
    [0.52, 'pop ← הצבע הפנוי הראשון'],
  ],
  (ctx, t) => {
    const nodes: N[] = [['p', [120, 90]], ['q', [120, 310]], ['r', [320, 200]], ['s', [480, 310]], ['w', [660, 310]]];
    const edges: [number, number][] = [[0, 1], [0, 2], [1, 2], [2, 3], [3, 4], [1, 3]];
    const order = [4, 3, 0, 1, 2];
    const final = [2, 1, 0, 2, 0];
    const pushed = order.map((_, j) => span(t, 0.16 + j * 0.07, 0.22 + j * 0.07));
    const popped = order.map((_, j) => span(t, 0.52 + (4 - j) * 0.07, 0.58 + (4 - j) * 0.07));
    const state = (i: number) => {
      const j = order.indexOf(i);
      return popped[j]! >= 1 ? 2 : pushed[j]! >= 1 ? 1 : 0;
    };
    graph(ctx, nodes, edges, (i) => (state(i) === 2 ? REG[final[i]!]! : C.amber), (i) => state(i) === 1);
    text(ctx, 'stack', 850, 40, {color: C.dim});
    order.forEach((i, j) => {
      if (pushed[j]! >= 1 && popped[j]! <= 0) box(ctx, 850, 340 - j * 52, nodes[i]![0], {w: 90, h: 44, color: C.violet});
    });
    ['R1', 'R2', 'R3'].forEach((r, i) => box(ctx, 250 + i * 90, 40, r, {w: 70, h: 34, color: REG[i]!}));
    text(ctx, 'K = 3', 540, 40, {color: C.amber, size: 22});
  },
  ['צומת עם 5 שכנים ו־K=4. אפשר להסיר אותו ב־Simplify כ"בטוח"?', ['כן', 'לא'], 1, 'רק אם הדרגה קטנה מ־K.'],
);

const spill = scene(
  'Potential Spill שלא קרה',
  36,
  [
    [0, 'K=2, ולכל צומת יש 2 שכנים. אין צומת בטוח.'],
    [0.2, 'בוחרים את a כ־potential spill, ודוחפים אותו בכל זאת.'],
    [0.4, 'עכשיו השאר מתפרקים בקלות.'],
    [0.6, 'ב־Select שני השכנים של a קיבלו אותו צבע, ולכן נשאר לו צבע.'],
    [0.85, 'אם לא היה נשאר: actual spill. שומרים בזיכרון, מוסיפים load/store וחוזרים מההתחלה.'],
  ],
  [
    [0.2, 'Potential spill: מועמד, עדיין לא החלטה'],
    [0.6, 'Actual spill רק אם השכנים תפסו את כל K הצבעים'],
    [0.85, 'בחירת קורבן: מעט שימושים (בעיקר מחוץ ללולאות) ודרגה גבוהה'],
  ],
  (ctx, t) => {
    const nodes: N[] = [['a', [300, 90]], ['b', [520, 90]], ['c', [520, 310]], ['d', [300, 310]]];
    const colored = (i: number) => t > [0.76, 0.7, 0.64, 0.58][i]!;
    const removed = (i: number) => !colored(i) && t > [0.25, 0.42, 0.47, 0.52][i]!;
    graph(ctx, nodes, [[0, 1], [1, 2], [2, 3], [3, 0]], (i) => (colored(i) ? REG[[1, 0, 1, 0][i]!]! : i === 0 && t > 0.2 ? C.violet : C.amber), removed);
    text(ctx, 'stack', 800, 40, {color: C.dim});
    ['a *', 'b', 'c', 'd'].forEach((n, i) => {
      if (removed(i)) box(ctx, 800, 340 - i * 52, n, {w: 100, h: 44, color: C.violet});
    });
    text(ctx, 'K = 2', 110, 200, {color: C.amber, size: 26});
    box(ctx, 410, 200, 'no spill ✓', {w: 140, color: C.green, alpha: span(t, 0.78, 0.84)});
  },
  ['מתי צומת נכנס ל־actual spill?', ['כשהדרגה שלו ≥ K', 'כשאין לו צבע פנוי בזמן ה־Select', 'תמיד אחרי potential spill'], 1, 'ההחלטה מתקבלת רק כשצובעים.'],
);

const att = scene(
  'IA-32 בתחביר AT&T',
  40,
  [
    [0, 'בתחביר AT&T כותבים מקור ואז יעד. % לרגיסטר, $ לקבוע.'],
    [0.2, 'הוראה אריתמטית משנה את היעד עצמו.'],
    [0.45, 'גישה לזיכרון: disp(base, index, scale).'],
    [0.8, 'lea מחשבת את אותה כתובת בלי לגשת לזיכרון.'],
  ],
  [
    [0, 'movl src, dst'],
    [0.2, 'addl src, dst  ⇒  dst = dst + src'],
    [0.45, 'address = base + index·scale + disp,  scale ∈ {1,2,4,8}'],
    [0.8, 'lea: רק כתובת (שימושי גם לחשבון)'],
  ],
  (ctx, t) => {
    code(ctx, 30, 40, ['movl $5, %eax', 'addl %ebx, %eax', 'movl 8(%ebx,%ecx,4), %eax', 'leal 8(%ebx,%ecx,4), %edx'], {w: 340, lineH: 44, active: stepAt(t, 4, 0.02, 0.98)});
    const eax = t > 0.66 ? '77' : t > 0.3 ? '1005' : t > 0.08 ? '5' : '?';
    table(ctx, 450, 40, [['%eax', '%ebx', '%ecx', '%edx'], [eax, '1000', '3', t > 0.86 ? '1020' : '?']], {colW: 115, rowH: 44, size: 20});
    if (t > 0.2 && t < 0.44) fly(ctx, [622, 106], [507, 106], span(t, 0.22, 0.34), '+1000', C.green);
    if (t > 0.45) {
      const terms: [string, number][] = [['1000', 0.47], ['+ 3*4', 0.53], ['+ 8', 0.59], ['= 1020', 0.64]];
      terms.forEach(([s, at], i) => box(ctx, 470 + i * 120, 220, s, {w: 105, color: i === 3 ? C.amber : C.blue, alpha: span(t, at, at + 0.04)}));
    }
    box(ctx, 710, 330, 'M[1020] = 77', {w: 200, color: C.pink, alpha: span(t, 0.66, 0.7)});
    fly(ctx, [710, 330], [507, 106], span(t, 0.7, 0.78), '77', C.pink);
  },
  ['subl %ecx, %eax מבצעת:', ['ecx = ecx − eax', 'eax = eax − ecx', 'eax = ecx − eax'], 1, 'היעד הוא השני: dst = dst − src.'],
);

const select = scene(
  'בחירת הוראות ו־Peephole Matching',
  40,
  [
    [0, 'פקודת IR אחת יכולה להפוך לכמה רצפי מכונה שונים.'],
    [0.2, 'Expander: מפרק את ה־IR לפעולות זעירות.'],
    [0.45, 'Simplifier: חלון קטן זז על הרצף ומאחד פעולות.'],
    [0.72, 'Matcher: מתאים לתוצאה הוראות מכונה אמיתיות.'],
  ],
  [
    [0.2, 'Expander → LLIR'],
    [0.45, 'Simplifier: צמצום בתוך חלון (forward substitution, חישוב קבועים)'],
    [0.72, 'Matcher → assembly'],
  ],
  (ctx, t) => {
    box(ctx, 120, 190, 'x = y + 2', {w: 180, color: C.amber});
    line(ctx, [215, 190], [280, 190], {arrow: true, k: span(t, 0.18, 0.24)});
    const llir = ['r1 = M[y]', 'r2 = 2', 'r3 = r1 + r2', 'M[x] = r3'];
    const simple = ['r1 = M[y]', 'r3 = r1 + 2', 'M[x] = r3'];
    const simp = t > 0.62;
    if (t > 0.2) code(ctx, 290, 120, simp ? simple : llir, {w: 220, lineH: 36, show: stepAt(t, 4, 0.22, 0.4) + 1});
    if (t > 0.45 && t < 0.62) box(ctx, 400, 163 + span(t, 0.46, 0.58) * 36, '', {w: 240, h: 76, color: C.green, fill: 'rgba(52,211,153,0.08)'});
    line(ctx, [525, 190], [600, 190], {arrow: true, k: span(t, 0.7, 0.76)});
    if (t > 0.74) code(ctx, 615, 120, ['movl y, %eax', 'addl $2, %eax', 'movl %eax, x'], {w: 250, lineH: 36, show: stepAt(t, 3, 0.76, 0.94) + 1});
    ['IR', 'LLIR', 'ASM'].forEach((s, i) => text(ctx, s, [120, 400, 740][i]!, 80, {color: C.dim, size: 18}));
  },
  ['איזה שלב בודק חלון קטן ומאחד r2=2 לתוך החיבור?', ['Expander', 'Simplifier', 'Matcher'], 1, 'זה ה־Simplifier.'],
);

const peephole = scene(
  'Peephole Optimization',
  40,
  [
    [0, 'עוברים עם חלון קטן על קוד המכונה.'],
    [0.14, 'אחרי store, ה־load מאותו מקום מיותר.'],
    [0.4, 'חיבור אפס לא עושה כלום.'],
    [0.6, 'כפל ב־8 מוחלף בהזזה של 3 ביטים.'],
    [0.8, 'קפיצה אל קפיצה: קופצים ישר ליעד.'],
  ],
  [
    [0.14, 'movl R,x ; movl x,R → למחוק את השנייה (אם אינה יעד קפיצה)'],
    [0.4, 'זהויות אלגבריות: x+0, x*1'],
    [0.6, 'Strength reduction: ‎*2ⁿ → shl n'],
    [0.8, 'Jump-to-jump'],
  ],
  (ctx, t) => {
    const rows = ['movl %eax, x', 'movl x, %eax', 'addl $0, %eax', t > 0.68 ? 'shll $3, %eax' : 'imull $8, %eax', t > 0.88 ? 'jmp L2' : 'jmp L1', '...', 'L1: jmp L2'];
    const win = t < 0.4 ? 0 : t < 0.6 ? 2 : t < 0.8 ? 3 : 4;
    code(ctx, 320, 40, rows, {w: 320, lineH: 44, size: 20});
    for (const [i, at] of [[3, 0.68], [4, 0.88]] as const) if (t > at) box(ctx, 480, 69 + i * 44, '', {w: 310, h: 38, color: C.green, fill: 'rgba(52,211,153,0.1)'});
    if (t > 0.1) box(ctx, 480, 69 + win * 44 + (win === 0 ? 22 : 0), '', {w: 350, h: win === 0 ? 92 : 46, color: C.amber, fill: 'rgba(251,191,36,0.07)'});
    for (const [i, at] of [[1, 0.28], [2, 0.52]] as const) line(ctx, [345, 69 + i * 44], [615, 69 + i * 44], {color: C.red, width: 3, k: span(t, at, at + 0.06)});
    if (t > 0.8) line(ctx, [650, 235], [650, 323], {arrow: true, color: C.green, bend: -70, k: span(t, 0.82, 0.9)});
  },
  ['איזו החלפה היא strength reduction?', ['x*16 → x<<4', 'x+0 → x', 'מחיקת load מיותר'], 0, 'פעולה יקרה מוחלפת בזולה.'],
);

export const LESSONS: RoomLessons = {
  '08-basic-blocks.leaders-cfg-dag': [leaders, cfg, dag],
  '08-basic-blocks.next-use-graph-coloring': [nextUse, descriptors, coloring, spill],
  '08-basic-blocks.ia32-peephole': [att, select, peephole],
};
