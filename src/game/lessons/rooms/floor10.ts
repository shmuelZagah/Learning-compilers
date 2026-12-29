import {box, C, code, line, mix, span, stepAt, table, text, type Ctx, type MotionScene, type Pt, type RoomLessons} from '../kit';
import {copying, markSweep, refcount} from './floor07';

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

const errors = scene(
  'ניהול ידני: ארבע התקלות',
  40,
  [
    [0, 'ב־C המתכנת אחראי לשחרר. אפשר לטעות בכמה דרכים.'],
    [0.1, 'Leak: המצביע היחיד נדרס, והבלוק תפוס לנצח.'],
    [0.32, 'Dangling: שחררנו, אבל עדיין משתמשים במצביע.'],
    [0.55, 'Double free: שחרור פעמיים משחית את ה־free list.'],
    [0.77, 'פרגמנטציה: יש מספיק מקום בסך הכל, אבל לא ברצף.'],
  ],
  [
    [0.1, 'Memory leak: בלוק לא נגיש שלא שוחרר'],
    [0.32, 'Dangling pointer: שימוש אחרי free'],
    [0.55, 'Double free: התנהגות לא מוגדרת'],
    [0.77, 'External fragmentation'],
  ],
  (ctx, t) => {
    const phase = t < 0.32 ? 0 : t < 0.55 ? 1 : t < 0.77 ? 2 : 3;
    const lines = [['p = malloc(8)', 'p = malloc(8)'], ['q = p', 'free(p)', '*q = 5'], ['free(p)', 'free(p)'], ['malloc(50) ✗']][phase]!;
    code(ctx, 40, 80, lines, {w: 260, lineH: 44, size: 20});
    if (phase === 0) {
      const second = t > 0.2;
      box(ctx, 450, 130, 'p', {w: 60, color: C.amber});
      box(ctx, 700, 130, 'block 1', {w: 150, color: second ? C.red : C.blue});
      box(ctx, 700, 270, 'block 2', {w: 150, alpha: span(t, 0.2, 0.24)});
      line(ctx, [482, 130], second ? [620, 265] : [620, 130], {arrow: true, color: C.amber});
      if (t > 0.25) text(ctx, 'leak', 820, 130, {color: C.red, size: 24});
    } else if (phase === 1) {
      const freed = t > 0.42;
      box(ctx, 450, 130, 'p', {w: 60, color: C.amber});
      box(ctx, 450, 270, 'q', {w: 60, color: C.pink});
      box(ctx, 700, 200, freed ? 'free' : 'block', {w: 150, color: freed ? C.dim : C.blue});
      line(ctx, [482, 130], [620, 190], {arrow: true, color: C.amber});
      line(ctx, [482, 270], [620, 210], {arrow: true, color: freed ? C.red : C.pink});
      if (t > 0.48) text(ctx, '*q → freed memory', 700, 330, {color: C.red, size: 22});
    } else if (phase === 2) {
      box(ctx, 450, 120, 'free list', {w: 150, color: C.green});
      box(ctx, 700, 120, 'block', {w: 120});
      line(ctx, [528, 120], [636, 120], {arrow: true, color: C.green});
      if (t > 0.66) {
        line(ctx, [760, 100], [690, 96], {arrow: true, color: C.red, bend: -90});
        text(ctx, 'block → block (cycle!)', 700, 240, {color: C.red, size: 22});
      }
    } else {
      let x = 340;
      for (const [w, free] of [[100, true], [90, false], [100, true], [90, false], [100, true]] as const) {
        box(ctx, x + w / 2, 180, free ? 'free 20' : 'used', {w: w - 6, h: 60, color: free ? C.green : C.pink});
        x += w;
      }
      text(ctx, 'free total = 60, largest = 20 < 50', 580, 280, {color: C.red, size: 22});
    }
  },
  ['p = malloc(4); p = NULL; מה קרה?', ['Dangling pointer', 'Memory leak', 'Double free'], 1, 'אבדה הדרך היחידה לבלוק.'],
);

const fits = scene(
  'איזה בלוק פנוי לבחור',
  34,
  [
    [0, 'יש שלושה בלוקים פנויים, ומבקשים 12.'],
    [0.2, 'First fit: הראשון שמספיק.'],
    [0.5, 'Best fit: הקטן ביותר שעדיין מספיק.'],
    [0.75, 'בשניהם מפצלים, והשארית חוזרת ל־free list.'],
  ],
  [
    [0.2, 'First fit: סריקה מהירה'],
    [0.5, 'Best fit: משאיר שאריות קטנות, סורק את כל הרשימה'],
  ],
  (ctx, t) => {
    box(ctx, 120, 60, 'malloc(12)', {w: 180, color: C.amber, glow: true});
    const row = (y: number, label: string, pick: number, at: number) => {
      text(ctx, label, 120, y, {color: C.dim, size: 22});
      const k = span(t, at, at + 0.15);
      [30, 16, 40].forEach((size, i) => {
        const x = 340 + i * 220;
        const chosen = i === pick && k >= 1;
        box(ctx, x, y, chosen ? `12 | free ${size - 12}` : `free ${size}`, {w: 190, h: 60, color: chosen ? C.green : C.blue});
      });
      if (k > 0 && k < 1) box(ctx, 340 + k * pick * 220, y - 48, '12?', {w: 60, h: 28, color: C.amber});
    };
    row(180, 'first fit', 0, 0.22);
    row(310, 'best fit', 1, 0.52);
  },
  ['בלוקים פנויים: 25, 14, 60. מבקשים 13 ב־best fit. איזה נבחר?', ['25', '14', '60'], 1, 'הקטן ביותר שמספיק.'],
);

// ---------- objects ----------
const layout = scene(
  'אובייקט בזיכרון: שדות וירושה',
  36,
  [
    [0, 'אובייקט הוא בלוק רציף. בהתחלה מצביע לטבלת המתודות, ואחריו השדות.'],
    [0.25, 'לכל שדה offset קבוע שידוע בזמן הידור.'],
    [0.55, 'מחלקה יורשת מוסיפה שדות בסוף.'],
    [0.75, 'לכן קוד של Animal עובד גם על Dog: ה־offsets זהים.'],
  ],
  [
    [0, 'Object = DVPtr + fields'],
    [0.25, 'o.f ⇒ *(o + offset(f))'],
    [0.55, 'Prefixing: שדות האב קודם, באותם offsets'],
  ],
  (ctx, t) => {
    code(ctx, 30, 60, ['class Animal {', '  int age; int legs;', '}', 'class Dog extends Animal {', '  int tricks;', '}'], {w: 310, lineH: 40, size: 19});
    const column = (x: number, title: string, fields: string[], at: number) => {
      text(ctx, title, x, 40, {color: C.dim, size: 20, alpha: span(t, at, at + 0.05)});
      fields.forEach((f, i) => {
        box(ctx, x, 90 + i * 60, f, {w: 180, h: 52, color: i === 0 ? C.violet : i === 3 ? C.pink : C.blue, alpha: span(t, at + i * 0.05, at + i * 0.05 + 0.05)});
        text(ctx, `+${i * 4}`, x - 115, 90 + i * 60, {color: C.dim, size: 16, alpha: span(t, at + i * 0.05, at + i * 0.05 + 0.05)});
      });
    };
    column(530, 'Animal', ['DVPtr', 'age', 'legs'], 0.05);
    column(790, 'Dog', ['DVPtr', 'age', 'legs', 'tricks'], 0.55);
    for (let i = 1; i < 3; i++) line(ctx, [622, 90 + i * 60], [665, 90 + i * 60], {color: C.green, dashed: true, k: span(t, 0.77, 0.85)});
    box(ctx, 530, 340, '*(a + 8)  →  legs', {w: 240, color: C.green, alpha: span(t, 0.82, 0.88)});
  },
  ['לפי פריסה זו (4 בתים לשדה), מה ה־offset של age ב־Dog?', ['0', '4', '12'], 1, 'זהה ל־Animal.'],
);

const vtable = (ctx: Ctx, x: number, y: number, title: string, rows: string[], hl = -1) => {
  text(ctx, title, x, y - 38, {color: C.dim, size: 18});
  rows.forEach((r, i) => box(ctx, x, y + i * 46, `${i}: ${r}`, {w: 240, h: 40, color: i === hl ? C.amber : C.violet, size: 17}));
};

const dispatchVectors = scene(
  'בניית Dispatch Vector',
  36,
  [
    [0, 'לכל מחלקה טבלה אחת של כתובות מתודות, ונבנית בזמן הידור.'],
    [0.25, 'היורשת מתחילה מהעתק של טבלת האב.'],
    [0.5, 'דריסה מחליפה כתובת באותו אינדקס.'],
    [0.72, 'מתודה חדשה נוספת בסוף.'],
  ],
  [
    [0.25, 'אותה מתודה ⇒ אותו אינדקס בכל היורשים'],
    [0.5, 'override מחליף תא'],
    [0.72, 'מתודה חדשה מקבלת אינדקס חדש'],
  ],
  (ctx, t) => {
    code(ctx, 30, 80, ['class Animal {', '  speak(); eat(); }', 'class Dog extends Animal {', '  speak(); fetch(); }'], {w: 310, lineH: 42, size: 19});
    vtable(ctx, 500, 120, 'DV Animal', ['Animal.speak', 'Animal.eat']);
    if (t > 0.25) vtable(ctx, 800, 120, 'DV Dog', [t > 0.55 ? 'Dog.speak' : 'Animal.speak', 'Animal.eat', ...(t > 0.75 ? ['Dog.fetch'] : [])], t > 0.75 ? 2 : t > 0.5 ? 0 : -1);
    fly(ctx, [500, 143], [800, 143], span(t, 0.27, 0.38), 'copy', C.violet);
    box(ctx, 650, 330, 'DVPtr is set by the constructor', {w: 400, color: C.green, alpha: span(t, 0.85, 0.9)});
  },
  ['Cat יורשת מ־Animal ודורסת רק eat. מה בתא 0 של הטבלה שלה?', ['Cat.eat', 'Animal.speak', 'ריק'], 1, 'speak לא נדרסה.'],
);

const virtualCall = scene(
  'קריאה וירטואלית בזמן ריצה',
  40,
  [
    [0, 'Animal a = new Dog(); a.speak(); איזו speak תרוץ?'],
    [0.15, 'קוראים מהאובייקט את DVPtr.'],
    [0.4, 'בטבלה ניגשים לאינדקס הקבוע של speak.'],
    [0.62, 'קוראים לכתובת שנמצאה, ו־a עובר כ־this.'],
    [0.82, 'הטיפוס הסטטי הוא Animal, אבל האובייקט קובע.'],
  ],
  [
    [0.15, 't1 = *a            // DVPtr'],
    [0.4, 't2 = *(t1 + 4·index)'],
    [0.62, 'param a ; call t2'],
    [0.82, 'Dynamic dispatch: לפי הטיפוס בזמן ריצה'],
  ],
  (ctx, t) => {
    box(ctx, 90, 180, 'a', {w: 80, color: C.amber});
    box(ctx, 290, 180, 'DVPtr', {w: 180, color: C.violet});
    box(ctx, 290, 240, 'age', {w: 180});
    box(ctx, 290, 300, 'tricks', {w: 180});
    text(ctx, 'Dog object', 290, 130, {color: C.dim});
    line(ctx, [132, 180], [196, 180], {arrow: true, color: C.amber});
    vtable(ctx, 570, 150, 'DV Dog', ['Dog.speak', 'Animal.eat', 'Dog.fetch'], t > 0.42 ? 0 : -1);
    line(ctx, [382, 180], [446, 150], {arrow: true, color: C.green, k: span(t, 0.18, 0.3)});
    box(ctx, 830, 150, 'Dog.speak: ...', {w: 200, color: C.green, glow: t > 0.7});
    line(ctx, [692, 150], [726, 150], {arrow: true, color: C.green, k: span(t, 0.62, 0.7)});
    fly(ctx, [90, 180], [830, 215], span(t, 0.66, 0.8), 'this', C.amber, 70);
    code(ctx, 560, 280, ['t1 = *a', 't2 = *(t1 + 0)', 'param a ; call t2'], {w: 300, lineH: 32, active: t < 0.15 ? -1 : t < 0.4 ? 0 : t < 0.62 ? 1 : 2});
  },
  ['מתי נקבע האינדקס של speak בטבלה?', ['בזמן הידור', 'בזמן ריצה'], 0, 'רק הטבלה עצמה נבחרת בזמן ריצה.'],
);

const overload = scene(
  'Overloading מול Overriding',
  34,
  [
    [0, 'שתי מתודות עם אותו שם ופרמטרים שונים, ואחת שנדרסה.'],
    [0.2, 'Overloading נפתר בזמן הידור, לפי הטיפוס המוצהר של הארגומנט.'],
    [0.6, 'Overriding נפתר בזמן ריצה, לפי האובייקט שמקבל את ההודעה.'],
  ],
  [
    [0.2, 'Overload: בחירה סטטית של החתימה המתאימה ביותר'],
    [0.45, 'אין התאמה או שתי התאמות שוות ⇒ שגיאת הידור'],
    [0.6, 'Override: בחירה דינמית דרך DV'],
  ],
  (ctx, t) => {
    code(ctx, 30, 50, ['class Vet {', '  treat(Animal a);', '  treat(Dog d);', '}', 'Animal x = new Dog();', 'vet.treat(x);', 'x.speak();'], {w: 330, lineH: 40, size: 19, active: t > 0.6 ? 6 : t > 0.2 ? 5 : -1});
    box(ctx, 610, 100, 'declared type of x: Animal', {w: 360, color: C.blue, alpha: span(t, 0.22, 0.28)});
    box(ctx, 610, 165, 'compile time → treat(Animal)', {w: 360, color: C.green, alpha: span(t, 0.34, 0.4)});
    box(ctx, 610, 265, 'object in x: Dog', {w: 360, color: C.pink, alpha: span(t, 0.62, 0.68)});
    box(ctx, 610, 330, 'run time → Dog.speak', {w: 360, color: C.amber, alpha: span(t, 0.74, 0.8)});
  },
  ['Dog y = new Dog(); vet.treat(y); איזו חתימה תיבחר?', ['treat(Animal)', 'treat(Dog)', 'שגיאה'], 1, 'הטיפוס המוצהר Dog, וזו ההתאמה הטובה ביותר.'],
);

const multiple = scene(
  'ירושה מרובה: DVPtr נוסף',
  38,
  [
    [0, 'מחלקה D יורשת מ־A ומממשת את הממשק B.'],
    [0.2, 'בתוך D יש חלק שנראה כמו A, וחלק שנראה כמו B, עם DVPtr משלו.'],
    [0.5, 'כשמעבירים D למי שמצפה ל־B, מזיזים את המצביע.'],
    [0.75, 'בתוך מתודה של D צריך להחזיר את this להתחלה. זה תפקיד ה־thunk.'],
  ],
  [
    [0.2, 'לכל ממשק נוסף: תת־אובייקט עם DVPtr'],
    [0.5, 'upcast ל־B: p + offset(B)'],
    [0.75, 'thunk: this = this − offset(B); call D.g'],
  ],
  (ctx, t) => {
    const parts: [string, string][] = [['DVPtr A', C.violet], ['x (A)', C.blue], ['DVPtr B', C.violet], ['y (D)', C.pink]];
    parts.forEach(([s, c], i) => {
      box(ctx, 480, 80 + i * 70, s, {w: 220, h: 60, color: c, alpha: span(t, 0.05 + i * 0.05, 0.1 + i * 0.05)});
      text(ctx, `+${i * 4}`, 340, 80 + i * 70, {color: C.dim});
    });
    const up = span(t, 0.52, 0.62);
    const back = span(t, 0.77, 0.87);
    const y = mix(mix(80, 220, up), 80, back);
    box(ctx, 170, y, back > 0 ? 'this' : up > 0 ? '(B)d' : 'd', {w: 110, color: C.amber, glow: true});
    line(ctx, [228, y], [310, y], {arrow: true, color: C.amber});
    box(ctx, 790, 220, up >= 1 ? '+8' : 'A view', {w: 140, color: up >= 1 ? C.amber : C.dim});
    box(ctx, 790, 320, 'thunk: this − 8', {w: 220, color: C.green, alpha: span(t, 0.77, 0.82)});
  },
  ['למה מתכנתי המהדר זקוקים ל־thunk?', ['כי הקוד של D מצפה ש־this יצביע לתחילת D', 'כדי לשחרר זיכרון', 'בשביל overloading'], 0, 'קריאה דרך B מגיעה עם מצביע מוזז.'],
);

// ---------- generics and errors ----------
const generics = scene(
  'Generics: שתי דרכי מימוש',
  38,
  [
    [0, 'פונקציה אחת שעובדת על כל טיפוס T.'],
    [0.2, 'C++ templates: מייצרים עותק נפרד לכל טיפוס.'],
    [0.6, 'Java generics: עותק אחד על Object, עם המרות.'],
  ],
  [
    [0.2, 'Specialization: מהיר ומותאם, אבל code bloat'],
    [0.6, 'Coercion injection: קוד אחד; טיפוסים פרימיטיביים דורשים boxing'],
    [0.82, 'אילוץ כמו T extends Comparable נבדק מראש'],
  ],
  (ctx, t) => {
    box(ctx, 480, 45, 'T first<T>(T[] a)', {w: 260, color: C.amber});
    if (t < 0.58) {
      [['first@int', C.blue], ['first@String', C.pink], ['first@Point', C.green]].forEach(([s, c], i) => {
        const k = span(t, 0.22 + i * 0.09, 0.32 + i * 0.09);
        if (k > 0) box(ctx, mix(480, 180 + i * 300, k), mix(45, 220, k), s!, {w: 220, h: 70, color: c!, alpha: k});
      });
      text(ctx, '3 types → 3 copies of the code', 480, 340, {color: C.dim, size: 22, alpha: span(t, 0.48, 0.55)});
    } else {
      box(ctx, 480, 220, 'Object first(Object[] a)', {w: 340, h: 70, color: C.violet});
      ['(Integer)', '(String)', '(Point)'].forEach((s, i) => {
        const x = 180 + i * 300;
        line(ctx, [480, 260], [x, 320], {arrow: true, color: C.green, k: span(t, 0.65 + i * 0.06, 0.72 + i * 0.06)});
        box(ctx, x, 345, s, {w: 160, color: C.green, alpha: span(t, 0.7 + i * 0.06, 0.76 + i * 0.06)});
      });
    }
  },
  ['באיזו גישה גודל הקוד גדל עם מספר הטיפוסים?', ['Specialization', 'Coercion injection', 'בשתיהן'], 0, 'עותק לכל טיפוס.'],
);

const checks = scene(
  'בדיקות בזמן ריצה',
  36,
  [
    [0, 'המהדר שותל בדיקות לפני פעולות מסוכנות.'],
    [0.15, 'קודם null, ואז הגבולות. האורך שמור לפני האיברים.'],
    [0.4, 'אינדקס 3 באורך 5: עובר.'],
    [0.65, 'אינדקס 5: קופצים למטפל השגיאות.'],
  ],
  [
    [0.15, 'if (a == 0) goto labelNPE'],
    [0.3, 'if (i < 0 || i >= len) goto labelABE'],
    [0.82, 'גם: גודל הקצאה לא חוקי, חלוקה באפס'],
  ],
  (ctx, t) => {
    const i = t > 0.65 ? 5 : 3;
    code(ctx, 30, 110, ['if a == 0 goto NPE', 'n = *a', 'if i < 0 goto ABE', 'if i >= n goto ABE', 'x = a[i]'], {w: 290, lineH: 38, active: t > 0.65 ? (t > 0.78 ? 3 : stepAt(t, 4, 0.65, 0.8)) : stepAt(t, 5, 0.15, 0.62)});
    ['len=5', '[0]', '[1]', '[2]', '[3]', '[4]'].forEach((s, j) => box(ctx, 400 + j * 80, 180, s, {w: 72, h: 54, color: j === 0 ? C.violet : t > 0.5 && t < 0.65 && j === 4 ? C.green : C.blue, size: 17}));
    const x = 400 + (i + 1) * 80;
    if (t > 0.3) {
      line(ctx, [x, 95], [x, 145], {arrow: true, color: i === 5 ? C.red : C.green});
      text(ctx, `i = ${i}`, x, 75, {color: i === 5 ? C.red : C.green, size: 22});
    }
    box(ctx, 640, 320, 'labelABE: print, exit', {w: 280, color: C.red, glow: t > 0.82, alpha: span(t, 0.78, 0.84)});
  },
  ['מערך באורך 3. מה קורה בגישה לאינדקס 1−?', ['עוברת', 'קופצת ל־ABE', 'קופצת ל־NPE'], 1, 'i<0 נבדק.'],
);

const unwind = scene(
  'Exception: פירוק המחסנית',
  36,
  [
    [0, 'run קוראת ל־load, ו־load קוראת ל־parse.'],
    [0.35, 'parse זורקת, ואין בה handler.'],
    [0.55, 'מפרקים את המסגרת ומחפשים אצל הקורא.'],
    [0.75, 'ב־run יש catch מתאים, וממשיכים משם.'],
  ],
  [
    [0.35, 'throw: מחפשים handler בפונקציה הנוכחית'],
    [0.55, 'אין? unwind: שחזור FP ו־SP, וממשיכים אצל הקורא'],
    [0.75, 'כתובת החזרה של המסגרות שפורקו לא בשימוש'],
  ],
  (ctx, t) => {
    const frame = (i: number, label: string, at: number, out: number) => {
      const gone = span(t, out, out + 0.1);
      const k = span(t, at, at + 0.06) * (1 - gone);
      if (k > 0) box(ctx, 620 + gone * 260, 80 + i * 90, label, {w: 300, h: 70, color: t > 0.75 && i === 0 ? C.green : C.blue, alpha: k});
    };
    frame(0, 'run    try { load() } catch', 0.02, 2);
    frame(1, 'load   (no handler)', 0.12, 0.62);
    frame(2, 'parse  throw', 0.22, 0.48);
    if (t > 0.35 && t < 0.78) box(ctx, 340, mix(260, 80, span(t, 0.48, 0.75)), 'exception!', {w: 160, color: C.red, glow: true});
    box(ctx, 200, 340, 'continue after catch', {w: 280, color: C.green, alpha: span(t, 0.82, 0.88)});
  },
  ['אם גם ל־run לא היה handler?', ['התוכנית ממשיכה כרגיל', 'ה־default handler מטפל ועוצר', 'חוזרים ל־parse'], 1, 'כלומר unhandled exception.'],
);

const handlers = scene(
  'איך מוצאים את ה־handler',
  40,
  [
    [0, 'דרך אחת: בכל כניסה ל־try דוחפים כתובת handler למסגרת.'],
    [0.3, 'זה עולה זמן גם כשלא נזרק כלום.'],
    [0.5, 'דרך אחרת: המהדר בונה טבלה מטווחי pc ל־handler.'],
    [0.75, 'רק כשנזרקת חריגה מחפשים בטבלה.'],
  ],
  [
    [0, 'Dynamic: עדכון בכניסה וביציאה מ־try'],
    [0.5, 'Table: pc → handler, נבנית בזמן הידור'],
    [0.75, 'עלות אפסית כשאין חריגה; החיפוש עצמו יקר יותר'],
  ],
  (ctx, t) => {
    if (t < 0.48) {
      code(ctx, 60, 90, ['push handler', '  ... try body ...', 'pop handler'], {w: 300, lineH: 50, size: 21, active: stepAt(t, 3, 0.05, 0.45)});
      const n = Math.floor(span(t, 0.1, 0.46) * 1000);
      text(ctx, `${n} entries → ${n * 2} extra instructions`, 660, 180, {color: C.red, size: 24});
    } else {
      table(ctx, 250, 90, [['pc range', 'handler'], ['100 – 180', 'H1'], ['200 – 260', 'H2'], ['other', 'unwind']], {colW: 230, rowH: 52, size: 22, mark: (r) => (r === 2 && t > 0.82 ? C.amber : undefined)});
      box(ctx, 130, 220, 'throw at pc=224', {w: 200, color: C.red, alpha: span(t, 0.75, 0.8)});
      box(ctx, 830, 220, 'jump to H2', {w: 160, color: C.green, alpha: span(t, 0.86, 0.9)});
    }
  },
  ['לפי הטבלה בסרטון, חריגה ב־pc=300 תגרום ל:', ['H2', 'unwind', 'H1'], 1, 'מחוץ לכל הטווחים.'],
);

export const LESSONS: RoomLessons = {
  '10-memory-oop.manual-and-gc': [errors, fits, refcount, markSweep, copying],
  '10-memory-oop.objects-and-dispatch': [layout, dispatchVectors, virtualCall],
  '10-memory-oop.oop-generics-exceptions': [overload, multiple, generics, checks, unwind, handlers],
};
