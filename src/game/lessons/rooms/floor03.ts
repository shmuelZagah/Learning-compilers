import type {Checkpoint, Ctx, MotionScene, Pt, RoomLessons} from '../kit';
import {C, box, clamp, code, line, mix, mixPt, pulse, shake, span, stack, stepAt, table, text, tree} from '../kit';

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

/** Active step and its local progress when [a, b] is split into n steps. */
function phase(t: number, n: number, a: number, b: number) {
  const i = stepAt(t, n, a, b);
  const k = i < 0 ? 0 : clamp((t - a) / ((b - a) / n) - i);
  return {i, k};
}

/** A token travelling from a to b on an arc; visible only while in flight. */
function fly(ctx: Ctx, from: Pt, to: Pt, k: number, label: string, color: string = C.amber) {
  if (k <= 0 || k >= 1) return;
  const e = k * k * (3 - 2 * k);
  const [x, y] = mixPt(from, to, e);
  box(ctx, x, y - Math.sin(Math.PI * e) * 36, label, {
    w: Math.max(40, label.length * 11 + 16), h: 30, color, fill: '#1c2a44', glow: true, size: 16,
  });
}

const setStr = (s: string[]) => (s.length ? `{ ${s.join(' , ')} }` : '∅');

/** Grammar listing; `active` highlights one production. */
function grammar(ctx: Ctx, x: number, y: number, lines: string[], active = -1, w = 200) {
  code(ctx, x, y, lines, {w, active, lineH: 30, size: 17});
}
const lineY = (y: number, i: number) => y + 7 + i * 30 + 15;

/* ───────────── room 1: Nullable / FIRST / FOLLOW ───────────── */

const lookaheadScene = scene(
  'LL(k): לבחור כלל לפי הטוקן הבא',
  30,
  [
    [0, 'מנתח LL(k) בונה עץ מלמעלה למטה, ובכל צעד צריך לבחור איזה כלל להפעיל.'],
    [0.14, 'L ראשונה: קוראים את הקלט משמאל לימין. L שנייה: בונים Leftmost derivation.'],
    [0.3, 'ב־LL(1) מציצים בטוקן אחד בלבד. כאן הטוקן w, ורק חלופה אחת מתחילה בו.'],
    [0.56, 'ומה אם שתי חלופות מתחילות באותו טוקן? הצצה אחת לא מספיקה.'],
    [0.74, 'עם k=2 רואים שני טוקנים, ואז אפשר להכריע.'],
    [0.88, 'אבל ככל ש־k גדל, מספר הצירופים שצריך לשמור גדל אקספוננציאלית.'],
  ],
  [
    [0, 'LL(k): Top-down, Left-to-right, Leftmost derivation, k tokens lookahead'],
    [0.14, 'שפה היא LL(k) אם יש לה דקדוק LL(k)'],
    [0.56, 'קבוצות FIRST זרות ⇒ בחירה יחידה (למעט כללי ε)'],
    [0.88, 'LL(1) ⊂ LL(2) ⊂ LL(3) ⊂ …'],
  ],
  (ctx, t) => {
    const two = t >= 0.56;
    const la2 = t >= 0.74;
    const alts = two ? ['A → u v', 'A → u w'] : ['A → u B', 'A → w C', 'A → z'];
    const toks = two ? ['u', 'w', '$'] : ['w', 'z', '$'];
    text(ctx, 'קלט', 800, 40, {color: C.dim, size: 16});
    toks.forEach((s, i) => box(ctx, 380 + i * 70, 40, s, {w: 56, color: '#334155'}));
    const look = la2 ? 2 : 1;
    const g = span(t, 0.3, 0.4);
    const gx = 380 + (look - 1) * 35;
    ctx.save();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 4;
    ctx.strokeRect(gx - 33 - (look - 1) * 35 + Math.sin(t * 40) * 2, 14, 66 + (look - 1) * 70, 52);
    ctx.restore();
    text(ctx, `lookahead k=${look}`, 640, 90, {color: C.amber, size: 17});
    box(ctx, 440, 130, 'A', {w: 70, color: C.violet, glow: true});
    const win = two ? 1 : 1;
    alts.forEach((a, i) => {
      const x = 440 + (i - (alts.length - 1) / 2) * 230;
      const chosen = i === win && (two ? la2 : t >= 0.4);
      const clash = two && !la2;
      const col = chosen ? C.green : clash ? C.red : C.blue;
      line(ctx, [440, 152], [x, 228], {arrow: true, color: col, k: span(t, 0.04 + i * 0.04, 0.14 + i * 0.04)});
      box(ctx, x + shake(t, clash), 252, a, {w: 170, color: col, alpha: chosen || !(two ? la2 : t >= 0.4) ? 1 : 0.35, glow: chosen});
      const first = two ? (la2 ? ['u v', 'u w'][i]! : 'u') : ['u', 'w', 'z'][i]!;
      const hi = chosen || clash;
      box(ctx, x, 312, `{ ${first} }`, {w: 110, h: 32, color: hi ? col : '#334155', alpha: span(t, 0.18, 0.26)});
    });
    text(ctx, two ? (la2 ? 'FIRST₂ שונים' : 'FIRST חופפים') : 'FIRST של כל חלופה', 830, 312, {color: C.dim, size: 16, alpha: span(t, 0.18, 0.26)});
    if (!two && g > 0 && g < 1) pulse(ctx, [[380, 70], [440, 130], [440, 252]], g, C.amber, 'w');
    if (t >= 0.88) {
      [1, 2, 3, 4].forEach((k, i) => {
        const h = 2 ** k * 3.2;
        const a = span(t, 0.88 + i * 0.02, 0.92 + i * 0.02);
        ctx.fillStyle = C.pink;
        ctx.fillRect(90 + i * 46, 380 - h * a, 30, h * a);
        text(ctx, `k=${k}`, 105 + i * 46, 392, {size: 14, color: C.dim});
      });
    }
  },
  ask('A → p q r | p q s | t. מהו ה־k הקטן ביותר שמאפשר לבחור חלופה של A?', ['k = 1', 'k = 2', 'k = 3', 'אף k סופי לא מספיק'], 2,
    'שתי החלופות הראשונות זהות בשני הטוקנים p q, ורק הטוקן השלישי (r מול s) מבדיל.'),
);

const NUL_G = ['S → H z', 'H → M N', 'M → m', 'M → K', 'K → ε', 'N → n N', 'N → ε'];
const nullableScene = scene(
  'Nullable: מי יכול להיעלם?',
  28,
  [
    [0, 'משתנה הוא Nullable אם אפשר לגזור ממנו את המחרוזת הריקה.'],
    [0.14, 'סבב ראשון: K ו־N גוזרים ε ישירות.'],
    [0.34, 'סבב שני: M גוזר את K, שכבר Nullable, ולכן גם M.'],
    [0.54, 'סבב שלישי: H → M N, ושני הסימנים Nullable, אז H מצטרף.'],
    [0.74, 'S → H z לא יכול להיעלם: z הוא טרמינל.'],
    [0.86, 'סבב בלי שום שינוי: הגענו ל־Fixpoint ועוצרים.'],
  ],
  [
    [0, 'Nullable(X) ⇔ X ⇒* ε'],
    [0.34, 'X Nullable אם יש כלל X → Y1…Yk שבו כל Yi הוא Nullable'],
    [0.74, 'כלל שיש בצד ימין שלו טרמינל לא גוזר ε'],
    [0.86, 'חוזרים על סבבים עד שאין שינוי (Fixpoint)'],
  ],
  (ctx, t) => {
    const round = t < 0.14 ? 0 : t < 0.34 ? 1 : t < 0.54 ? 2 : t < 0.74 ? 3 : t < 0.86 ? 4 : 5;
    const act = round === 1 ? [4, 6] : round === 2 ? [3] : round === 3 ? [1] : round === 4 ? [0] : [];
    grammar(ctx, 30, 70, NUL_G, -1, 190);
    act.forEach((i) => {
      ctx.fillStyle = `${round === 4 ? C.red : C.amber}40`;
      ctx.fillRect(34, lineY(70, i) - 15, 182, 30);
    });
    const vars: [string, Pt, number][] = [['K', [380, 320], 0.22], ['N', [560, 320], 0.22], ['M', [380, 220], 0.42], ['H', [480, 130], 0.62], ['S', [480, 45], 2]];
    const P = Object.fromEntries(vars.map(([n, p]) => [n, p])) as Record<string, Pt>;
    const edges: [string, string][] = [['K', 'M'], ['M', 'H'], ['N', 'H'], ['H', 'S']];
    edges.forEach(([a, b]) => {
      const when = vars.find(([n]) => n === a)![2];
      const lit = t > when;
      line(ctx, P[a]!, P[b]!, {color: lit ? C.green : '#334155', width: lit ? 3.5 : 2});
      if (b !== 'S' && t > when && t < when + 0.18) pulse(ctx, [P[a]!, P[b]!], (t - when) / 0.18, C.green, 'ε');
    });
    if (t > 0.76) {
      pulse(ctx, [P.H!, P.S!], span(t, 0.76, 0.8) * 0.55, C.red);
      box(ctx, 590 + shake(t, t < 0.86), 45, 'z', {w: 46, color: C.red, glow: true});
      line(ctx, [567, 45], [510, 45], {color: C.red, arrow: true});
    }
    vars.forEach(([n, p, when]) => {
      const on = t >= when;
      box(ctx, p[0], p[1], n, {w: 56, color: on ? C.green : C.blue, fill: on ? '#0b3b2c' : C.panel, glow: on});
    });
    if (t > 0.14) {
      fly(ctx, [480, 380], [560, 362], span(t, 0.14, 0.22), 'ε', C.green);
      fly(ctx, [300, 380], [380, 362], span(t, 0.14, 0.22), 'ε', C.green);
    }
    const found = ['∅', '∅', '{K, N}', '{K, N, M}', '{K, N, M, H}', '{K, N, M, H}'];
    text(ctx, 'Nullable', 780, 110, {color: C.dim, size: 17});
    box(ctx, 780, 150, t < 0.22 ? '∅' : t < 0.42 ? found[2]! : t < 0.62 ? found[3]! : found[4]!, {w: 200, color: C.green});
    if (round > 0) text(ctx, `סבב ${Math.min(round, 4)}`, 780, 220, {color: C.amber, size: 22});
    if (t > 0.86) text(ctx, 'אין שינוי ⇒ עצירה', 780, 260, {color: C.green, size: 20});
  },
  ask('P → Q R ; Q → ε ; R → Q Q | r ; T → R t. אילו משתנים Nullable?', ['{ Q }', '{ Q, R }', '{ P, Q, R }', '{ P, Q, R, T }'], 2,
    'Q ישירות; R דרך Q Q; P דרך Q R. ל־T יש את הטרמינל t, ולכן הוא לא Nullable.'),
);

const firstDefScene = scene(
  'FIRST: במה מחרוזת יכולה להתחיל?',
  32,
  [
    [0, 'FIRST(α) היא קבוצת הטרמינלים שיכולים לפתוח מחרוזת הנגזרת מ־α.'],
    [0.12, 'כאן נחשב את FIRST של הצורה M N z. סורקים משמאל לימין.'],
    [0.22, 'M תורם את m. הוא גם Nullable, ולכן ממשיכים אל N.'],
    [0.42, 'N תורם את n. גם הוא Nullable, ולכן ממשיכים.'],
    [0.62, 'z הוא טרמינל: מוסיפים אותו ועוצרים. ε לא נכנסת.'],
    [0.76, 'ואם אין z? כל הסימנים ב־M N יכולים להיעלם, ואז גם ε בקבוצה.'],
    [0.9, 'ε כאן היא סימון לכך ש־α הוא Nullable, לא טוקן אמיתי.'],
  ],
  [
    [0, 'σ ∈ FIRST(α) ⇔ קיימת גזירה α ⇒* σw'],
    [0.22, 'FIRST(ε)={ε} · FIRST(σ)={σ} · FIRST(N)=∪ FIRST(α) לכל N→α'],
    [0.42, 'ε∉FIRST(x): FIRST(xα)=FIRST(x). אחרת: (FIRST(x)\\{ε}) ∪ FIRST(α)'],
    [0.76, 'ε ∈ FIRST(α) ⇔ α ⇒* ε'],
  ],
  (ctx, t) => {
    const noZ = t >= 0.76;
    const syms = noZ ? ['M', 'N'] : ['M', 'N', 'z'];
    const xs = [330, 470, 610];
    text(ctx, 'α =', 230, 80, {size: 22, color: C.dim});
    const at = [0.22, 0.42, 0.62];
    const cur = t >= 0.62 && !noZ ? 2 : t >= 0.42 && t < 0.62 ? 1 : t >= 0.22 && t < 0.42 ? 0 : -1;
    syms.forEach((s, i) => box(ctx, xs[i]!, 80, s, {w: 90, h: 54, size: 26, color: cur === i ? C.amber : C.blue, glow: cur === i}));
    const sets = ['{ m , ε }', '{ n , ε }', '{ z }'];
    syms.forEach((_, i) => box(ctx, xs[i]!, 150, sets[i]!, {w: 120, h: 34, color: C.violet, alpha: span(t, at[i]! - 0.06, at[i]!)}));
    if (!noZ) {
      const cx = mix(mix(xs[0]!, xs[1]!, span(t, 0.36, 0.42)), xs[2]!, span(t, 0.56, 0.62));
      if (t >= 0.2) box(ctx, cx, 35, 'סורק', {w: 70, h: 26, color: C.amber, size: 15});
    }
    ['m', 'n', 'z'].forEach((s, i) => {
      fly(ctx, [xs[i]!, 165], [350 + i * 80, 300], span(t, at[i]! + 0.04, at[i]! + 0.14), s);
    });
    text(ctx, noZ ? 'FIRST(M N)' : 'FIRST(M N z)', 180, 300, {size: 20, color: C.amber});
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 2;
    ctx.strokeRect(310, 272, 400, 56);
    ['m', 'n', 'z'].forEach((s, i) => {
      if (t >= at[i]! + 0.14 && !(noZ && s === 'z')) box(ctx, 350 + i * 80, 300, s, {w: 60, color: C.green});
    });
    if (noZ) {
      fly(ctx, [470, 150], [590, 300], span(t, 0.78, 0.88), 'ε', C.pink);
      if (t >= 0.88) box(ctx, 590, 300, 'ε', {w: 60, color: C.pink, glow: t < 0.95});
      text(ctx, 'M N ⇒* ε', 830, 80, {color: C.pink, size: 19});
    }
    text(ctx, 'M → m | ε ;  N → n | ε', 480, 372, {color: C.dim, size: 17});
  },
  ask('D → d | ε , E → e. מה FIRST(D E f)?', ['{ d }', '{ d, e }', '{ d, e, f }', '{ d, e, ε }'], 1,
    'D תורם d והוא Nullable, לכן עוברים ל־E שתורם e. E אינו Nullable, ולכן עוצרים: f ו־ε לא נכנסים.'),
);

const EXPR = ['E → T X', 'X → + T X', 'X → ε', 'T → F Y', 'Y → * F Y', 'Y → ε', 'F → ( E )', 'F → id'];
const VARS = ['E', 'X', 'T', 'Y', 'F'];

/** [target variable, token, source point production index, round] */
const FIRST_EV: [number, string, number, number][] = [
  [1, '+', 1, 1], [1, 'ε', 2, 1], [3, '*', 4, 1], [3, 'ε', 5, 1], [4, '(', 6, 1], [4, 'id', 7, 1],
  [2, '(', 3, 2], [2, 'id', 3, 2],
  [0, '(', 0, 3], [0, 'id', 0, 3],
];
const setsRows = (first: string[][], follow?: string[][]) => [
  follow ? ['', 'FIRST', 'FOLLOW'] : ['', 'FIRST'],
  ...VARS.map((v, i) => (follow ? [v, setStr(first[i]!), setStr(follow[i]!)] : [v, setStr(first[i]!)])),
];
const FIRST_DONE = [['(', 'id'], ['+', 'ε'], ['(', 'id'], ['*', 'ε'], ['(', 'id']];

const firstFixScene = scene(
  'חישוב FIRST עד Fixpoint',
  32,
  [
    [0, 'דקדוק הביטויים בלי רקורסיה שמאלית. כל הקבוצות מתחילות ריקות.'],
    [0.1, 'סבב 1: רק כללים שמתחילים בטרמינל או ב־ε תורמים משהו.'],
    [0.54, 'סבב 2: T → F Y, ולכן FIRST(F) זורם אל FIRST(T).'],
    [0.68, 'סבב 3: E → T X, ולכן FIRST(T) זורם אל FIRST(E).'],
    [0.84, 'סבב 4 לא מוסיף כלום. זה ה־Fixpoint.'],
  ],
  [
    [0, 'FIRST(N) = איחוד FIRST של כל צדי הימין של N'],
    [0.54, 'כל סבב משתמש בקבוצות שכבר חושבו; ממשיכים כל עוד משהו גדל'],
    [0.84, 'F ו־T אינם Nullable, ולכן X ו־Y לא תורמים ל־FIRST(T), FIRST(E)'],
  ],
  (ctx, t) => {
    const {i, k} = phase(t, FIRST_EV.length, 0.1, 0.82);
    const done = i < 0 ? 0 : k > 0.75 ? i + 1 : i;
    const first: string[][] = VARS.map(() => []);
    FIRST_EV.slice(0, done).forEach(([v, s]) => first[v]!.push(s));
    const ev = i >= 0 && t < 0.82 ? FIRST_EV[i]! : undefined;
    grammar(ctx, 40, 60, EXPR, ev?.[2] ?? -1);
    table(ctx, 540, 60, setsRows(first), {colW: [70, 260], rowH: 44, size: 19, mark: (r, c) => (ev && r === ev[0] + 1 && c === 1 ? C.amber : undefined)});
    if (ev) {
      const src = ev[2] === 3 ? '{ ( , id }' : ev[2] === 0 ? '{ ( , id }' : ev[1];
      fly(ctx, [190, lineY(60, ev[2])], [740, 60 + (ev[0] + 1) * 44 + 22], k / 0.75, k < 0.75 && src.length > 2 ? ev[1] : ev[1]);
      if (ev[3] > 1) text(ctx, ev[3] === 2 ? 'מ־FIRST(F)' : 'מ־FIRST(T)', 390, 340, {color: C.amber, size: 18});
    }
    const round = t < 0.1 ? 0 : ev ? ev[3] : 4;
    if (round) text(ctx, `סבב ${round}`, 390, 30, {color: C.amber, size: 22});
    if (t > 0.86) text(ctx, 'אין שינוי', 390, 340, {color: C.green, size: 22});
  },
  ask('S → A c ; A → B | a A ; B → b | ε. מה FIRST(S)?', ['{ a, b }', '{ a, b, c }', '{ a, b, c, ε }', '{ a, c }'], 1,
    'A מתחיל ב־a או ב־b, והוא Nullable (דרך B), לכן גם c. S לא Nullable בגלל c, ולכן אין ε.'),
);

const followWhyScene = scene(
  'למה FIRST לא מספיק: FOLLOW',
  28,
  [
    [0, 'כאן A יכול להיעלם. מתי נבחר A → ε? ה־FIRST שלו לא יגיד.'],
    [0.18, 'הקלט הוא b. אף חלופה של A לא מתחילה ב־b.'],
    [0.34, 'אבל b יכול לבוא מיד אחרי A. לכן A נעלם, ו־B יקרא את ה־b.'],
    [0.58, 'FOLLOW(A): כל הטוקנים שיכולים להופיע מיד אחרי A בגזירה כלשהי.'],
    [0.72, 'בסוף הקלט אין טוקן, ולכן משתמשים בסמן $. הוא תמיד ב־FOLLOW של S.'],
    [0.86, 'שימו לב: ε אף פעם לא נכנסת ל־FOLLOW, היא לא טוקן.'],
  ],
  [
    [0.34, 'FOLLOW(A) = הטוקנים שיכולים להופיע מיד אחרי A'],
    [0.58, 'בוחרים A → α כש־ε∈FIRST(α) והטוקן הבא ∈ FOLLOW(A)'],
    [0.72, '$ ∈ FOLLOW(S) תמיד (S משתנה ההתחלה)'],
    [0.86, 'ε ∉ FOLLOW לעולם'],
  ],
  (ctx, t) => {
    grammar(ctx, 30, 60, ['S → A B', 'S → c', 'A → a', 'A → ε', 'B → b'], t > 0.34 ? 3 : -1, 180);
    const gone = span(t, 0.42, 0.54);
    text(ctx, 'קלט', 800, 340, {color: C.dim, size: 16});
    box(ctx, 480, 340, 'b', {w: 60, color: C.amber, glow: t > 0.18 && t < 0.6});
    box(ctx, 550, 340, '$', {w: 60, color: '#334155'});
    box(ctx, 540, 60, 'S', {w: 60});
    line(ctx, [540, 81], [mix(430, 430, gone), 159]);
    line(ctx, [540, 81], [650, 159]);
    box(ctx, 430 + shake(t, t > 0.18 && t < 0.3), 180, 'A', {w: 60, color: t < 0.34 ? C.red : C.violet, alpha: 1 - gone * 0.55});
    box(ctx, 650, 180, 'B', {w: 60, color: C.blue});
    if (t < 0.34) {
      text(ctx, 'FIRST(A) = { a , ε }', 320, 232, {color: C.violet, size: 18});
      if (t > 0.18) text(ctx, 'b ∉ FIRST(a)', 320, 262, {color: C.red, size: 18});
    } else {
      line(ctx, [430, 201], [430, 255], {k: gone, color: C.pink, dashed: true});
      box(ctx, 430, 275, 'ε', {w: 46, color: C.pink, alpha: gone});
      line(ctx, [625, 196], [490, 318], {k: span(t, 0.54, 0.62), color: C.amber, arrow: true});
      line(ctx, [650, 201], [650, 255], {k: span(t, 0.54, 0.62)});
      box(ctx, 650, 275, 'b', {w: 46, color: C.green, alpha: span(t, 0.56, 0.62)});
      fly(ctx, [650, 160], [450, 130], span(t, 0.36, 0.5), 'FIRST(B)');
      box(ctx, 830, 180, t < 0.5 ? 'FOLLOW(A) = …' : 'FOLLOW(A) = { b }', {w: 210, color: C.amber});
    }
    if (t > 0.72) {
      box(ctx, 830, 60, 'FOLLOW(S) = { $ }', {w: 210, color: C.amber});
      fly(ctx, [550, 318], [830, 80], span(t, 0.73, 0.82), '$');
    }
    if (t > 0.86) box(ctx, 830, 260, 'ε ∉ FOLLOW', {w: 170, color: C.red, glow: true});
  },
  ask('S → D g ; D → d | ε. הטוקן הבא הוא g וצריך להרחיב את D. איזה כלל?', ['D → d', 'D → ε', 'שגיאה תחבירית', 'אי אפשר להכריע'], 1,
    'g ∈ FOLLOW(D) ו־D → ε הוא Nullable, לכן D נעלם ו־g נשאר לקריאה.'),
);

const followRulesScene = scene(
  'שלושת הכללים של FOLLOW',
  32,
  [
    [0, 'כדי למצוא את FOLLOW(N) מחפשים כל מופע של N בצד ימין של כלל.'],
    [0.14, 'כלל ראשון: מה שמתחיל את ההמשך ω נכנס ל־FOLLOW(N), בלי ε.'],
    [0.38, 'כלל שני: אם ω יכול להיעלם, גם כל מה שבא אחרי A בא אחרי N.'],
    [0.62, 'ואם N בסוף הכלל, ω ריק, ולכן FOLLOW(A) עובר ישר אל FOLLOW(N).'],
    [0.78, 'S מקבל $ תמיד, ואם הוא מופיע בצד ימין הוא מקבל גם עוד טוקנים.'],
  ],
  [
    [0.14, 'A → αNω : מוסיפים FIRST(ω) \\ {ε} אל FOLLOW(N)'],
    [0.38, 'A → αNω ו־ε∈FIRST(ω) : מוסיפים FOLLOW(A) אל FOLLOW(N)'],
    [0.62, 'A → αN : מוסיפים FOLLOW(A) אל FOLLOW(N)'],
    [0.78, 'FOLLOW(S) ∋ $, ובנוסף כל מה שנובע ממופעי S בצד ימין'],
  ],
  (ctx, t) => {
    if (t < 0.78) {
      const end = t >= 0.62;
      const parts = end ? ['A', '→', 'α', 'N'] : ['A', '→', 'α', 'N', 'ω'];
      parts.forEach((p, i) => box(ctx, 250 + i * 90, 90, p, {w: p === '→' ? 50 : 70, h: 52, size: 24, color: p === 'N' ? C.amber : p === 'ω' ? C.violet : C.blue, glow: p === 'N'}));
      box(ctx, 340, 300, 'FOLLOW(N)', {w: 180, h: 60, color: C.amber});
      box(ctx, 750, 300, 'FOLLOW(A)', {w: 180, h: 60, color: C.blue});
      if (t >= 0.14 && t < 0.38) {
        box(ctx, 750, 180, 'FIRST(ω) = { p , ε }', {w: 240, color: C.violet});
        line(ctx, [610, 116], [700, 158], {arrow: true, color: C.violet});
        fly(ctx, [720, 180], [340, 270], span(t, 0.18, 0.32), 'p', C.violet);
        fly(ctx, [800, 180], [800, 110], span(t, 0.2, 0.34), 'ε ✗', C.red);
      }
      if (t >= 0.38) {
        fly(ctx, [670, 300], [430, 300], span(t, end ? 0.63 : 0.44, end ? 0.74 : 0.58), end ? '…' : '{ q }', C.green);
        line(ctx, [658, 300], [432, 300], {arrow: true, color: C.green, k: span(t, 0.4, 0.46)});
        text(ctx, end ? 'ω ריק' : 'ω ⇒* ε', 545, 270, {color: C.green, size: 19});
        if (!end) {
          const g = span(t, 0.4, 0.5);
          box(ctx, 610, 90 + g * 70, 'ε', {w: 46, color: C.pink, alpha: g});
        }
      }
      if (t >= 0.32) text(ctx, t >= (end ? 0.74 : 0.58) ? '⊇ { p , q }' : '⊇ { p }', 340, 355, {color: C.green, size: 20});
    } else {
      grammar(ctx, 120, 120, ['S → a S d', 'S → g'], 0);
      box(ctx, 600, 210, 'FOLLOW(S)', {w: 160, h: 50, color: C.amber});
      fly(ctx, [600, 40], [560, 280], span(t, 0.8, 0.87), '$');
      fly(ctx, [270, lineY(120, 0)], [640, 280], span(t, 0.87, 0.95), 'd', C.green);
      if (t >= 0.87) box(ctx, 560, 280, '$', {w: 56});
      if (t >= 0.95) box(ctx, 640, 280, 'd', {w: 56, color: C.green});
    }
  },
  ask('S → g M h ; M → N k | N ; N → n | ε. מה FOLLOW(N)?', ['{ k }', '{ k, h }', '{ k, ε }', '{ k, h, $ }'], 1,
    'מ־M → N k נכנס k. מ־M → N, N בסוף ולכן מקבל את FOLLOW(M)={h}. ה־$ שייך ל־S ולא זורם ל־M, כי אחרי M תמיד בא h.'),
);

/** [target variable, tokens, production index, explanation] */
const FOL_EV: [number, string[], number, string][] = [
  [0, ['$'], 0, 'E משתנה ההתחלה'],
  [2, ['+'], 0, 'T: FIRST(X) בלי ε'],
  [2, ['$'], 0, 'X Nullable: FOLLOW(E)'],
  [1, ['$'], 0, 'X בסוף: FOLLOW(E)'],
  [3, ['+', '$'], 3, 'Y בסוף: FOLLOW(T)'],
  [4, ['*'], 3, 'F: FIRST(Y) בלי ε'],
  [4, ['+', '$'], 3, 'Y Nullable: FOLLOW(T)'],
  [0, [')'], 6, 'E: אחריו הטרמינל )'],
  [1, [')'], 0, 'סבב 2: FOLLOW(E) אל X'],
  [2, [')'], 0, 'סבב 2: FOLLOW(E) אל T'],
  [3, [')'], 3, 'סבב 2: FOLLOW(T) אל Y'],
  [4, [')'], 3, 'סבב 2: FOLLOW(T) אל F'],
];
const FOLLOW_DONE = [['$', ')'], ['$', ')'], ['+', '$', ')'], ['+', '$', ')'], ['*', '+', '$', ')']];

const followFixScene = scene(
  'חישוב FOLLOW עד Fixpoint',
  35,
  [
    [0, 'עכשיו FOLLOW לאותו דקדוק. קודם Nullable ו־FIRST, כי הכללים נשענים עליהם.'],
    [0.08, 'שמים $ ב־FOLLOW(E), ועוברים על כל מופע של משתנה בצד ימין.'],
    [0.36, 'בכלל T → F Y: אחרי F בא מה שפותח את Y, ואם Y נעלם גם מה שאחרי T.'],
    [0.54, 'בכלל F → ( E ) מגלים שאחרי E יכול לבוא סוגר ימני.'],
    [0.62, 'הסוגר החדש צריך להתפשט הלאה, לכן עוברים סבב נוסף.'],
    [0.9, 'סבב שלישי לא משנה כלום: סיימנו.'],
  ],
  [
    [0, 'סדר חישוב: Nullable ← FIRST ← FOLLOW'],
    [0.36, 'FOLLOW תלוי ב־FOLLOW אחר, לכן זה חישוב Fixpoint'],
    [0.62, 'כל תוספת לקבוצה מחייבת לבדוק שוב את מי שיורש ממנה'],
  ],
  (ctx, t) => {
    const {i, k} = phase(t, FOL_EV.length, 0.08, 0.9);
    const done = i < 0 ? 0 : k > 0.7 ? i + 1 : i;
    const fol: string[][] = VARS.map(() => []);
    FOL_EV.slice(0, done).forEach(([v, ts]) => ts.forEach((s) => !fol[v]!.includes(s) && fol[v]!.push(s)));
    const ev = i >= 0 && t < 0.9 ? FOL_EV[i]! : undefined;
    grammar(ctx, 20, 60, EXPR, ev?.[2] ?? -1, 170);
    table(ctx, 420, 40, setsRows(FIRST_DONE, fol), {colW: [50, 170, 300], rowH: 42, size: 18, mark: (r, c) => (ev && r === ev[0] + 1 && c === 2 ? C.amber : undefined)});
    if (ev) {
      fly(ctx, [160, lineY(60, ev[2])], [790, 40 + (ev[0] + 1) * 42 + 21], k / 0.7, ev[1].join(' , '), C.green);
      text(ctx, ev[3], 680, 330, {color: C.amber, size: 20});
      text(ctx, i < 8 ? 'סבב 1' : 'סבב 2', 290, 90, {color: C.amber, size: 22});
    }
    if (t >= 0.9) text(ctx, 'Fixpoint', 680, 340, {color: C.green, size: 26});
  },
  ask('בדקדוק שעל המסך מוסיפים את הכלל F → [ E ]. מה ישתנה ב־FOLLOW?', ['רק FOLLOW(F) יגדל', 'הטוקן ] יתווסף ל־E, X, T, Y, F', 'הטוקן ] יתווסף ל־E בלבד', 'הטוקן [ יתווסף ל־FOLLOW(E)'], 1,
    '] נכנס ל־FOLLOW(E), ומשם זורם אל X ו־T, ומ־T אל Y ו־F. הסוגר [ בא לפני E ולכן לא רלוונטי.'),
);

const predictScene = scene(
  'להשתמש בקבוצות: בחירת כלל',
  28,
  [
    [0, 'עכשיו Recursive Descent יודע לבחור כלל גם כשיש ε.'],
    [0.12, 'בפונקציה של X: אם הטוקן ב־FIRST של + T X, בוחרים אותו.'],
    [0.4, 'אם הטוקן הוא סוגר או $, הוא ב־FOLLOW(X): בוחרים ε ולא צורכים קלט.'],
    [0.68, 'כל טוקן אחר, למשל id, הוא שגיאה תחבירית.'],
    [0.86, 'זה הבסיס למנתח LL(1). בהמשך נחליף את הרקורסיה בטבלה ובמחסנית.'],
  ],
  [
    [0.12, 'בוחרים A → α אם current ∈ FIRST(α)'],
    [0.4, 'או אם ε ∈ FIRST(α) ו־current ∈ FOLLOW(A)'],
    [0.68, 'אם אף חלופה לא מתאימה: error'],
  ],
  (ctx, t) => {
    const phaseN = t < 0.4 ? 0 : t < 0.68 ? 1 : 2;
    const active = t < 0.12 ? 0 : phaseN === 0 ? 1 : phaseN === 1 ? 3 : 5;
    code(ctx, 40, 70, ['void X() {', '  if (current == PLUS)', '    match(PLUS); T(); X();', '  else if (current ∈ {RPAREN, EOF})', '    ;   // X → ε', '  else error;', '}'], {w: 400, lineH: 32, active, size: 17});
    const tok = ['+', ')', 'id'][phaseN]!;
    const start = [0.12, 0.4, 0.68][phaseN]!;
    const col = [C.green, C.pink, C.red][phaseN]!;
    const k = span(t, start, start + 0.14);
    box(ctx, mix(900, 540, k), 90, tok, {w: 70, h: 44, color: col, glow: true});
    text(ctx, 'current', 540, 44, {color: C.dim, size: 16});
    const sets: [string, string, boolean][] = [['FIRST(+ T X)', '{ + }', phaseN === 0], ['FOLLOW(X)', '{ ) , $ }', phaseN === 1]];
    sets.forEach(([n, v, on], i) => {
      box(ctx, 640, 180 + i * 80, `${n} = ${v}`, {w: 330, color: on ? col : '#334155', glow: on && k > 0.9});
      if (on) line(ctx, [540, 115], [590, 156 + i * 80], {arrow: true, color: col, k});
    });
    if (phaseN === 2) {
      text(ctx, 'לא באף קבוצה', 640, 330, {color: C.red, size: 22});
      box(ctx, 640 + shake(t, t < 0.8), 368, 'error', {w: 110, h: 36, color: C.red, alpha: k});
    }
    if (phaseN === 1) text(ctx, 'הטוקן לא נצרך', 640, 330, {color: C.pink, size: 20, alpha: k});
  },
  ask('בפונקציה של Y (עבור Y → * F Y | ε) הטוקן הנוכחי הוא +. מה קורה?', ['match(PLUS)', 'error', 'בוחרים Y → ε בלי לצרוך את +', 'בוחרים Y → * F Y'], 2,
    '+ ∈ FOLLOW(Y) ו־Y → ε, לכן Y חוזר מיד, ו־X יצרוך את ה־+ בהמשך.'),
);

const ROOM1: MotionScene[] = [lookaheadScene, nullableScene, firstDefScene, firstFixScene, followWhyScene, followRulesScene, followFixScene, predictScene];

/* ───────────── room 2: parse table and conflicts ───────────── */

const COLS = ['id', '+', '*', '(', ')', '$'];
/** [row variable, column token, production number, placed because of FOLLOW] */
const CELLS: [number, number, number, boolean][] = [
  [0, 0, 1, false], [0, 3, 1, false], [1, 1, 2, false], [2, 0, 4, false], [2, 3, 4, false], [3, 2, 5, false], [4, 3, 7, false], [4, 0, 8, false],
  [1, 4, 3, true], [1, 5, 3, true], [3, 1, 6, true], [3, 4, 6, true], [3, 5, 6, true],
];
const NUMBERED = EXPR.map((r, i) => `(${i + 1}) ${r}`);

function llTable(ctx: Ctx, x: number, y: number, filled: number, o: {cur?: number; empties?: boolean} = {}) {
  const rows = [['δ', ...COLS], ...VARS.map((v, r) => [v, ...COLS.map((_, c) => {
    const hit = CELLS.slice(0, filled).find((e) => e[0] === r && e[1] === c);
    return hit ? String(hit[2]) : '';
  })])];
  const cur = o.cur !== undefined && o.cur >= 0 ? CELLS[o.cur] : undefined;
  table(ctx, x, y, rows, {
    colW: 70, rowH: 40, size: 19,
    mark: (r, c) => (cur && r === cur[0] + 1 && c === cur[1] + 1 ? (cur[3] ? C.pink : C.amber) : o.empties && r > 0 && c > 0 && !rows[r]![c] ? C.red : undefined),
  });
}
const cellPt = (x: number, y: number, r: number, c: number): Pt => [x + (c + 1) * 70 + 35, y + (r + 1) * 40 + 20];

const tableIdeaScene = scene(
  'טבלת המעברים δ',
  28,
  [
    [0, 'במקום פונקציות רקורסיביות, כל ההחלטות נכתבות פעם אחת בטבלה.'],
    [0.16, 'שורה לכל nonterminal, עמודה לכל טוקן, כולל $.'],
    [0.34, 'בדוגמה מהשקפים: E בראש, הטוקן הבא not. חוצים שורה ועמודה: כלל 3.'],
    [0.6, 'LIT מול false: כלל 5.'],
    [0.78, 'OP מול not: תא ריק, וזו שגיאה תחבירית.'],
  ],
  [
    [0.16, 'δ: nonterminals × tokens → production (צד ימין)'],
    [0.34, 'δ[N,σ] = החלופה של N שמנבאים כשהקלט מתחיל ב־σ'],
    [0.78, 'תא לא מוגדר = syntax error'],
  ],
  (ctx, t) => {
    const cols = ['(', ')', 'not', 'true', 'false', 'and', 'or', 'xor', '$'];
    const rows = [['', ...cols], ['E', '2', '', '3', '1', '1', '', '', '', ''], ['LIT', '', '', '', '4', '5', '', '', '', ''], ['OP', '', '', '', '', '', '6', '7', '8', '']];
    ['(1) E → LIT', '(2) E → ( E OP E )', '(3) E → not E', '(4) LIT → true', '(5) LIT → false', '(6) OP → and', '(7) OP → or', '(8) OP → xor'].forEach((r, i) =>
      text(ctx, r, 40 + (i % 4) * 230, 30 + Math.floor(i / 4) * 30, {align: 'left', size: 17}));
    const q: [number, number, number][] = [[1, 3, 0.34], [2, 5, 0.6], [3, 3, 0.78]];
    const cur = [...q].reverse().find((e) => t >= e[2]);
    const k = cur ? span(t, cur[2], cur[2] + 0.12) : 0;
    const X = 120;
    const Y = 130;
    table(ctx, X, Y, rows, {
      colW: 76, rowH: 48, size: 18,
      show: (r, c) => r === 0 || c === 0 || t > 0.16 + c * 0.015,
      mark: (r, c) => {
        if (!cur) return undefined;
        if (r === cur[0] && c === cur[1] && k >= 1) return cur[0] === 3 ? C.red : C.green;
        if ((r === cur[0] && c <= cur[1] * k) || (c === cur[1] && r <= cur[0] * k)) return C.amber;
        return undefined;
      },
    });
    if (cur) {
      const cx = X + cur[1] * 76 + 38;
      const cy = Y + cur[0] * 48 + 24;
      pulse(ctx, [[X + 38, cy], [cx, cy]], k < 1 ? k : 1, C.amber);
      const msg = cur[0] === 1 ? 'predict(E, not) = not E' : cur[0] === 2 ? 'predict(LIT, false) = false' : 'predict(OP, not) = error';
      box(ctx, 480 + (cur[0] === 3 ? shake(t, t < 0.9) : 0), 365, msg, {w: 360, color: cur[0] === 3 ? C.red : C.green, alpha: k});
    }
  },
  ask('לפי הטבלה: E בראש המחסנית והטוקן הבא הוא (. מה δ[E, (]?', ['(1) E → LIT', '(2) E → ( E OP E )', '(3) E → not E', 'שגיאה'], 1,
    'בשורה E ובעמודה ( רשום 2.'),
);

const fillScene = scene(
  'בניית הטבלה: כללים לפי FIRST',
  32,
  [
    [0, 'עוברים כלל כלל. מחשבים FIRST של צד ימין, ורושמים את מספר הכלל בעמודות האלה.'],
    [0.1, 'כלל 1: FIRST(T X) הוא סוגר שמאלי ו־id, ולכן שני תאים בשורה E.'],
    [0.32, 'כלל 2 מתחיל ב־+, וכלל 4 נכנס לשורה T.'],
    [0.62, 'כלל 5 מתחיל ב־*, וכללים 7 ו־8 בטרמינל שלהם.'],
    [0.9, 'נשארו כללי ה־ε. להם אין טוקן פותח, ונטפל בהם בסצנה הבאה.'],
  ],
  [
    [0, 'לכל כלל (i) A → α ולכל a ∈ FIRST(α)\\{ε}: מוסיפים את i אל M[A,a]'],
    [0.32, 'השורה היא צד שמאל של הכלל; העמודות הן FIRST של צד ימין'],
  ],
  (ctx, t) => {
    const {i, k} = phase(t, 8, 0.08, 0.9);
    const filled = i < 0 ? 0 : k > 0.7 ? i + 1 : i;
    const cur = i >= 0 && t < 0.9 ? CELLS[i]! : undefined;
    grammar(ctx, 25, 40, NUMBERED, cur ? cur[2] - 1 : -1, 200);
    llTable(ctx, 440, 60, filled, {cur: cur ? i : -1});
    if (cur) {
      fly(ctx, [200, lineY(40, cur[2] - 1)], cellPt(440, 60, cur[0], cur[1]), k / 0.7, String(cur[2]));
      const fs = ['FIRST(T X) = { ( , id }', 'FIRST(+ T X) = { + }', '', 'FIRST(F Y) = { ( , id }', 'FIRST(* F Y) = { * }', '', 'FIRST(( E )) = { ( }', 'FIRST(id) = { id }'];
      text(ctx, fs[cur[2] - 1]!, 640, 350, {color: C.amber, size: 21});
    }
  },
  ask('מוסיפים כלל (9) F → - F. לאן הוא נכנס?', ['M[F, -]', 'M[F, id] ו־M[F, (]', 'M[T, -] בלבד', 'כל העמודות בשורה F'], 0,
    'הכלל שייך לשורה F ו־FIRST(- F) = { - }, לכן רק לעמודה -. (כדי ש־T ינבא עליו צריך לעדכן גם את FIRST(T).)'),
);

const epsScene = scene(
  'כללי ε נכנסים לפי FOLLOW',
  30,
  [
    [0, 'כלל שיכול להיעלם נבחר כשהטוקן הבא יכול לבוא אחרי המשתנה.'],
    [0.14, 'כלל 3, X → ε: נרשם בעמודות FOLLOW(X), סוגר ימני ו־$.'],
    [0.34, 'כלל 6, Y → ε: נרשם בעמודות +, סוגר ימני ו־$.'],
    [0.66, 'אין תא עם שני כללים, ולכן הדקדוק הוא LL(1).'],
    [0.82, 'כל תא ריק הוא שגיאה. נספור: 30 תאים, 13 מלאים, 17 ריקים.'],
  ],
  [
    [0.14, 'אם ε∈FIRST(α): לכל b∈FOLLOW(A) מוסיפים את i אל M[A,b] (כולל $)'],
    [0.66, 'הדקדוק LL(1) ⇔ בכל תא M[A,a] יש לכל היותר כלל אחד'],
    [0.82, 'מספר התאים הריקים = שורות × עמודות (כולל $) פחות המלאים'],
  ],
  (ctx, t) => {
    const {i, k} = phase(t, 5, 0.14, 0.64);
    const n = i < 0 ? 0 : k > 0.7 ? i + 1 : i;
    const cur = i >= 0 && t < 0.64 ? CELLS[8 + i]! : undefined;
    grammar(ctx, 25, 40, NUMBERED, cur ? cur[2] - 1 : -1, 200);
    llTable(ctx, 440, 60, 8 + n, {cur: cur ? 8 + i : -1, empties: t >= 0.82});
    if (cur) {
      fly(ctx, [200, lineY(40, cur[2] - 1)], cellPt(440, 60, cur[0], cur[1]), k / 0.7, String(cur[2]), C.pink);
      text(ctx, cur[2] === 3 ? 'FOLLOW(X) = { ) , $ }' : 'FOLLOW(Y) = { + , ) , $ }', 685, 350, {color: C.pink, size: 21});
    }
    if (t >= 0.66 && t < 0.82) text(ctx, 'אין Conflict ⇒ LL(1)', 685, 350, {color: C.green, size: 24});
    if (t >= 0.82) text(ctx, `30 - 13 = 17`, 685, 350, {color: C.red, size: 26, alpha: span(t, 0.84, 0.9)});
  },
  ask('בדקדוק B → p B | ε, ו־FOLLOW(B) = { q , $ }. אילו תאים יקבלו את B → ε?', ['M[B,p] בלבד', 'M[B,q] ו־M[B,$]', 'M[B,q] בלבד', 'כל שלוש העמודות'], 1,
    'כלל ε נרשם בדיוק בעמודות FOLLOW(B), ו־$ הוא עמודה לכל דבר.'),
);

/** One cell that receives two rule tokens, and flashes. */
function clashCell(ctx: Ctx, t: number, x: number, y: number, title: string, a: string, b: string, t1: number, t2: number, from: Pt) {
  const k1 = span(t, t1, t1 + 0.14);
  const k2 = span(t, t2, t2 + 0.14);
  const clash = k2 >= 1;
  text(ctx, title, x, y - 58, {color: C.dim, size: 18});
  box(ctx, x + shake(t, clash && t < t2 + 0.26), y, '', {w: 280, h: 84, color: clash ? C.red : C.blue, glow: clash});
  fly(ctx, from, [x - 68, y], k1, a, C.amber);
  fly(ctx, [from[0], from[1] + 34], [x + 68, y], k2, b, C.pink);
  if (k1 >= 1) box(ctx, x - 68, y, a, {w: 130, color: C.amber});
  if (k2 >= 1) box(ctx, x + 68, y, b, {w: 130, color: C.pink});
}

const firstFirstScene = scene(
  'התנגשות FIRST/FIRST',
  26,
  [
    [0, 'שתי חלופות של term: מזהה, או גישה למערך.'],
    [0.18, 'indexed מתחיל גם הוא ב־ID.'],
    [0.32, 'שתי החלופות רוצות את אותו תא בטבלה: term מול ID.'],
    [0.66, 'עם טוקן אחד אי אפשר להכריע. הדקדוק אינו LL(1).'],
    [0.82, 'זה תנאי מספיק: FIRST חופפים של שתי חלופות, וכבר אין LL(1).'],
  ],
  [
    [0.18, 'FIRST/FIRST: A → α | β ו־FIRST(α) ∩ FIRST(β) ≠ ∅'],
    [0.82, 'חפיפה כזו מספיקה כדי לקבוע שהדקדוק אינו LL(1)'],
  ],
  (ctx, t) => {
    grammar(ctx, 40, 90, ['term → ID', 'term → indexed', 'indexed → ID [ expr ]'], -1, 280);
    box(ctx, 180, 260, 'FIRST(ID) = { ID }', {w: 280, color: C.amber, alpha: span(t, 0.06, 0.14)});
    box(ctx, 180, 320, 'FIRST(indexed) = { ID }', {w: 280, color: C.pink, alpha: span(t, 0.18, 0.28)});
    clashCell(ctx, t, 660, 190, 'M[term, ID]', 'ID', 'indexed', 0.32, 0.48, [320, 260]);
    if (t >= 0.66) text(ctx, 'Conflict', 660, 270, {color: C.red, size: 28});
    if (t >= 0.82) text(ctx, 'לא LL(1)', 660, 320, {color: C.red, size: 24});
  },
  ask('באיזה זוג חלופות יש התנגשות FIRST/FIRST?', ['A → p q | q p', 'A → B r | s ; B → s | t', 'A → u A | v', 'A → ( A ) | id'], 1,
    'FIRST(B r) = { s , t } ו־FIRST(s) = { s }. ההתנגשות מסתתרת בתוך B.'),
);

const factorScene = scene(
  'Left Factoring: לדחות את ההחלטה',
  32,
  [
    [0, 'הפתרון: להוציא את ההתחלה המשותפת, כמו להוציא גורם משותף באלגברה.'],
    [0.1, 'מציבים את indexed, ושתי החלופות מתחילות ב־ID.'],
    [0.22, 'ID יוצא החוצה פעם אחת, וההבדלים עוברים למשתנה חדש after_ID.'],
    [0.46, 'עכשיו קודם קוראים ID, ורק אז מציצים: סוגר, או שום דבר.'],
    [0.62, 'אותו דבר בדוגמת ה־if: כל ההתחלה עד הסוגר הראשון משותפת.'],
    [0.84, 'S’ מכריע אחר כך: יש else, או ε.'],
  ],
  [
    [0.22, 'A → xβ | xγ  ⇒  A → x A’ ; A’ → β | γ'],
    [0.46, 'x(y + z) = xy + xz — אותו רעיון'],
    [0.84, 'S → if E then {S} S’ ; S’ → else {S} | ε'],
  ],
  (ctx, t) => {
    if (t < 0.62) {
      const k = span(t, 0.22, 0.42);
      box(ctx, mix(250, 300, k), mix(90, 130, k), 'ID', {w: 80, color: C.amber, glow: true});
      box(ctx, mix(250, 300, k), mix(190, 130, k), 'ID', {w: 80, color: C.amber, glow: true, alpha: 1 - span(t, 0.4, 0.44)});
      text(ctx, 'term →', 150, mix(90, 130, k), {size: 22});
      text(ctx, 'term →', 150, 190, {size: 22, alpha: 1 - k});
      box(ctx, mix(350, 480, k), mix(90, 280, k), 'ε', {w: 100, color: C.blue});
      box(ctx, mix(380, 660, k), mix(190, 280, k), '[ expr ]', {w: 160, color: C.pink});
      if (t >= 0.34) {
        box(ctx, 440, 130, 'after_ID', {w: 150, color: C.violet});
        line(ctx, [440, 152], [480, 258], {k: span(t, 0.36, 0.44), arrow: true, color: C.violet});
        line(ctx, [460, 152], [650, 258], {k: span(t, 0.36, 0.44), arrow: true, color: C.violet});
      }
      if (t >= 0.48) {
        text(ctx, 'after_ID → [ expr ] | ε', 480, 340, {color: C.violet, size: 20});
        pulse(ctx, [[300, 100], [440, 100], [660, 250]], span(t, 0.48, 0.6), C.green, '[');
      }
    } else {
      const k = span(t, 0.68, 0.82);
      const pre = ['if', 'E', 'then', '{', 'S', '}'];
      [0, 1].forEach((row) => pre.forEach((p, i) => box(ctx, 190 + i * 70, mix(90 + row * 80, 130, k), p, {w: 62, color: C.amber, alpha: row ? 1 - span(t, 0.8, 0.83) : 1})));
      text(ctx, 'S →', 90, mix(90, 130, k), {size: 22});
      text(ctx, 'S →', 90, 170, {size: 22, alpha: 1 - k});
      box(ctx, mix(720, 500, k), mix(90, 280, k), 'else { S }', {w: 190, color: C.pink});
      box(ctx, mix(720, 730, k), mix(170, 280, k), 'ε', {w: 80, color: C.blue});
      if (t >= 0.8) {
        box(ctx, 640, 130, 'S’', {w: 70, color: C.violet, glow: true});
        line(ctx, [630, 152], [510, 258], {k: span(t, 0.82, 0.9), arrow: true, color: C.violet});
        line(ctx, [650, 152], [725, 258], {k: span(t, 0.82, 0.9), arrow: true, color: C.violet});
      }
    }
  },
  ask('מה התוצאה של Left Factoring על D → var id : T ; | var id = E ; ?', ['D → var D’ ; D’ → id : T ; | id = E ;', 'D → var id D’ ; D’ → : T ; | = E ;', 'D → D’ ; ; D’ → var id : T | var id = E', 'D → var id : T D’ ; D’ → = E | ε'], 1,
    'מוציאים את כל הרישא המשותפת var id. אם משאירים את id בתוך D’, עדיין שתי חלופות מתחילות באותו טוקן.'),
);

const firstFollowScene = scene(
  'התנגשות FIRST/FOLLOW',
  28,
  [
    [0, 'כאן לחלופות של Q יש FIRST שונים, ובכל זאת יש בעיה.'],
    [0.16, 'Q → d רוצה את התא M[Q,d] כי הוא מתחיל ב־d.'],
    [0.38, 'אבל אחרי Q יכול לבוא d, ולכן גם Q → ε רוצה את אותו תא.'],
    [0.64, 'בקלט d e: אם נבחר Q → d, ה־d נאכל, ואז חסר d. אם ε, נצליח.'],
    [0.86, 'בקלט d d e זה בדיוק הפוך. טוקן אחד לא מספיק.'],
  ],
  [
    [0.38, 'FIRST/FOLLOW: A → α | β, ε∈FIRST(α) ו־FIRST(β) ∩ FOLLOW(A) ≠ ∅'],
    [0.86, 'LL(1): לכל A → α|β ה־FIRST זרים, ואם α Nullable גם FIRST(β)∩FOLLOW(A)=∅'],
  ],
  (ctx, t) => {
    grammar(ctx, 40, 60, ['P → Q d e', 'Q → d', 'Q → ε'], -1, 190);
    box(ctx, 140, 220, 'FOLLOW(Q) = { d }', {w: 220, color: C.pink, alpha: span(t, 0.3, 0.38)});
    clashCell(ctx, t, 620, 120, 'M[Q, d]', 'Q → d', 'Q → ε', 0.16, 0.44, [230, 110]);
    if (t >= 0.64) {
      const long = t >= 0.86;
      const toks = long ? ['d', 'd', 'e', '$'] : ['d', 'e', '$'];
      toks.forEach((c, i) => box(ctx, 420 + i * 70, 240, c, {w: 56, color: '#475569'}));
      const k = span(t, long ? 0.86 : 0.64, long ? 0.94 : 0.74);
      box(ctx, 300, 310, 'Q → d', {w: 120, color: long ? C.green : C.red});
      box(ctx, 300, 362, 'Q → ε', {w: 120, color: long ? C.red : C.green});
      const good = long ? 'ואז d e: מצליח' : 'נשאר e, מצפים ל־d';
      const other = long ? 'ה־d הראשון נלקח כ־d של P, ואז d מול e' : 'ה־d שייך ל־P: מצליח';
      text(ctx, good, 560, 310, {color: long ? C.green : C.red, size: 19, alpha: k});
      text(ctx, other, 600, 362, {color: long ? C.red : C.green, size: 19, alpha: k, maxWidth: 400});
    }
  },
  ask('S → B x y ; B → x | ε. באיזה תא יש Conflict?', ['M[S, x]', 'M[B, x]', 'M[B, y]', 'אין Conflict'], 1,
    'B → x נכנס ל־M[B,x] לפי FIRST, ו־B → ε נכנס לשם כי x ∈ FOLLOW(B).'),
);

const substScene = scene(
  'Substitution ואז Left Factoring',
  28,
  [
    [0, 'אפשר לתקן התנגשות FIRST/FOLLOW בשתי טרנספורמציות.'],
    [0.14, 'שלב ראשון, Substitution: מציבים את החלופות של Q בתוך P.'],
    [0.44, 'ה־FOLLOW הבעייתי נעלם, אבל נוצרה התנגשות FIRST/FIRST.'],
    [0.62, 'שלב שני, Left Factoring: מוציאים את ה־d המשותף.'],
    [0.86, 'קוראים d, ואז הטוקן הבא, d או e, מכריע.'],
  ],
  [
    [0.14, 'Substitution: מחליפים מופע של Q בכל אחת מהחלופות שלו'],
    [0.62, 'P → d R ; R → d e | e'],
  ],
  (ctx, t) => {
    const put = span(t, 0.18, 0.4);
    const fac = span(t, 0.64, 0.82);
    const rows = [110, 210];
    const y = (r: number) => mix(rows[r]!, 140, fac);
    [0, 1].forEach((r) => {
      text(ctx, 'P →', 170, y(r), {size: 24, alpha: r ? put * (1 - fac) : 1});
      box(ctx, 280, y(r), 'd', {w: 60, color: C.amber, alpha: r ? put * (1 - span(t, 0.8, 0.83)) : put, glow: t > 0.44 && t < 0.64});
    });
    if (put < 1) box(ctx, 280, 110, 'Q', {w: 60, color: C.violet, alpha: 1 - put});
    fly(ctx, [780, 280], [280, 120], span(t, 0.2, 0.36), 'd', C.amber);
    fly(ctx, [780, 340], [350, 215], span(t, 0.22, 0.4), 'ε', C.pink);
    if (t < 0.45) grammar(ctx, 700, 260, ['Q → d', 'Q → ε'], -1, 160);
    box(ctx, mix(350, 300, fac), mix(110, 290, fac), 'd e', {w: 90, color: C.blue});
    box(ctx, mix(350, 500, fac), mix(210, 290, fac), 'e', {w: 90, color: C.blue, alpha: Math.max(put, fac)});
    if (t >= 0.78) {
      box(ctx, 400, 140, 'R', {w: 60, color: C.violet, glow: true});
      line(ctx, [390, 162], [305, 268], {k: span(t, 0.8, 0.86), arrow: true, color: C.violet});
      line(ctx, [412, 162], [495, 268], {k: span(t, 0.8, 0.86), arrow: true, color: C.violet});
    }
    if (t >= 0.44 && t < 0.64) text(ctx, 'FIRST/FIRST על d', 600, 160, {color: C.red, size: 22});
    if (t >= 0.86) text(ctx, 'LL(1)', 720, 200, {color: C.green, size: 30});
  },
  ask('K → M p ; M → p | ε. מה מתקבל אחרי Substitution ו־Left Factoring?', ['K → p K’ ; K’ → p | ε', 'K → p p | p', 'K → M K’ ; K’ → p', 'K → p K’ ; K’ → p'], 0,
    'ההצבה נותנת K → p p | p. מוציאים p, ונשאר p או כלום.'),
);

const leftRecScene = scene(
  'Left Recursion שוברת מנתח LL',
  28,
  [
    [0, 'E → E + term | term. החלופה הראשונה מתחילה ב־E עצמו.'],
    [0.14, 'ננסה לנתח: מנבאים E → E + term, ושוב E בראש המחסנית.'],
    [0.4, 'לא נצרך אף טוקן, אז ההחלטה חוזרת על עצמה. המחסנית גדלה בלי סוף.'],
    [0.66, 'ואם נבחר term? הטוקן זהה, ואין איך לדעת כמה פעמים לחזור.'],
    [0.84, 'שום lookahead חסום לא מספיק: זה נכון לכל k.'],
  ],
  [
    [0, 'Left recursion: N → Nα'],
    [0.66, 'FIRST(E + term) = FIRST(term) ⇒ Conflict'],
    [0.84, 'רקורסיה שמאלית לא ניתנת לטיפול עם lookahead חסום'],
  ],
  (ctx, t) => {
    const n = 1 + Math.max(0, stepAt(t, 5, 0.14, 0.62));
    const items = ['$'];
    for (let j = 0; j < n - 1; j++) items.unshift('+ term');
    const all = [...items].reverse().concat('E');
    stack(ctx, 300, 370, all.map((label, i) => ({label, color: i === all.length - 1 ? C.amber : C.blue})), {w: 150, h: 40});
    text(ctx, 'prediction stack', 300, 390, {size: 15, color: C.dim});
    ['id', '+', 'id', '$'].forEach((c, i) => box(ctx, 600 + i * 70, 80, c, {w: 56, color: i === 0 ? C.amber : '#475569'}));
    text(ctx, 'הקלט לא מתקדם', 705, 130, {color: C.red, size: 20, alpha: span(t, 0.4, 0.46)});
    if (t > 0.14 && t < 0.66) pulse(ctx, [[600, 110], [480, 230], [385, 370 - 20 - (all.length - 1) * 43]], (t * 9) % 1, C.amber, 'id');
    if (t >= 0.66) {
      box(ctx, 660, 250, 'M[E, id]', {w: 160, color: C.red});
      fly(ctx, [520, 340], [590, 300], span(t, 0.68, 0.76), 'E → E + term');
      if (t >= 0.76) box(ctx, 590, 310, 'E → E + term', {w: 180, color: C.amber});
      if (t >= 0.76) box(ctx, 800, 310, 'E → term', {w: 140, color: C.pink});
    }
  },
  ask('מדוע דקדוק עם Left Recursion (שגוזר משהו) אינו LL(1)?', ['הטוקן הנוכחי לא מבדיל בין הכלל הרקורסיבי לכלל שעוצר', 'מנתח LL(1) קורא מימין לשמאל', 'רקורסיה שמאלית תמיד גורמת לרב־משמעות', 'השפה כבר לא Context-Free'], 0,
    'שתי החלופות מתחילות באותם טוקנים. זו גם התשובה לשאלה כזו ממבחן.'),
);

const removeRecScene = scene(
  'הסרת Left Recursion',
  32,
  [
    [0, 'מה בעצם יוצר N → Nα | β? תמיד β ואחריו כמה α.'],
    [0.14, 'בדקדוק המקורי העץ נמתח שמאלה, וה־β נוצר רק בסוף.'],
    [0.42, 'בדקדוק החדש יוצרים את β קודם, ואז α אחרי α בעזרת N’.'],
    [0.68, 'אותה מילה, β α α. אותה שפה, אבל עץ שנוטה ימינה.'],
    [0.82, 'בביטויים: E → term E’, ו־E’ → + term E’ או ε.'],
  ],
  [
    [0, 'N → Nα | β  ⇒  N → βN’ ; N’ → αN’ | ε'],
    [0.68, 'L = { β, βα, βαα, … } בשני הדקדוקים'],
    [0.82, 'משפט: לכל דקדוק עם left recursion יש דקדוק שקול בלעדיה'],
  ],
  (ctx, t) => {
    const a = (x: number) => 0.14 + x * 0.08;
    const b = (x: number) => 0.42 + x * 0.08;
    text(ctx, 'N → N α | β', 200, 30, {size: 20, color: C.pink});
    tree(ctx, {label: 'N', children: [
      {label: 'N', at: a(0), children: [
        {label: 'N', at: a(1), children: [{label: 'β', at: a(2), color: C.green}]},
        {label: 'α', at: a(1), color: C.amber}]},
      {label: 'α', at: a(0), color: C.amber}]}, {x: 40, y: 55, w: 330, h: 260}, t, {nodeW: 50});
    text(ctx, 'N → β N’ ; N’ → α N’ | ε', 720, 30, {size: 20, color: C.green, alpha: span(t, 0.38, 0.42)});
    if (t >= 0.4) {
      tree(ctx, {label: 'N', at: 0.4, children: [
        {label: 'β', at: b(0), color: C.green},
        {label: 'N’', at: b(0), color: C.violet, children: [
          {label: 'α', at: b(1), color: C.amber},
          {label: 'N’', at: b(1), color: C.violet, children: [
            {label: 'α', at: b(2), color: C.amber},
            {label: 'N’', at: b(2), color: C.violet, children: [{label: 'ε', at: b(3)}]}]}]}]}, {x: 560, y: 55, w: 350, h: 270}, t, {nodeW: 50});
    }
    if (t >= 0.68) text(ctx, 'β α α', 470, 190, {size: 28, color: C.green});
    if (t >= 0.82) {
      box(ctx, 250, 365, 'E → E + term | term', {w: 280, color: C.pink});
      line(ctx, [395, 365], [455, 365], {arrow: true, k: span(t, 0.84, 0.88)});
      box(ctx, 690, 365, 'E → term E’ ; E’ → + term E’ | ε', {w: 450, color: C.green, alpha: span(t, 0.86, 0.92)});
    }
  },
  ask('L → L , id | num. מה הדקדוק ללא Left Recursion?', ['L → num L’ ; L’ → , id L’ | ε', 'L → id L’ ; L’ → , num L’ | ε', 'L → , id L | num', 'L → L’ num ; L’ → L’ , id | ε'], 0,
    'β = num ו־α = , id. לכן L → num L’ ו־L’ → , id L’ | ε.'),
);

const limitsScene = scene(
  'גבולות LL ומה מעבר להם',
  28,
  [
    [0, 'נסכם: מנתח LL(k) לא מסתדר עם רישא משותפת ועם רקורסיה שמאלית.'],
    [0.2, 'בדקים דקדוק לפי הסדר: קודם רקורסיה שמאלית, ואז רישות משותפות.'],
    [0.4, 'ולבסוף בונים טבלה. רק תא כפול מכריע שאין LL(1).'],
    [0.6, 'התיקונים שומרים על השפה, אבל עלולים לסבך את הדקדוק ואת העץ.'],
    [0.76, 'ANTLR משתמש ב־LL(*): אופרטורי חזרה, ו־lookahead לא חסום במחיר backtracking.'],
  ],
  [
    [0, 'LL(k) לא מטפל ב־common prefixes וב־left recursion'],
    [0.4, 'right recursion ו־ε כשלעצמם אינם מונעים LL(1)'],
    [0.76, 'LL(*) = LL(k) מורחב (ANTLR)'],
  ],
  (ctx, t) => {
    const gates: [string, number, string][] = [['Left recursion?', 0.2, 'הסרה: N → βN’'], ['Common prefix?', 0.3, 'Left factoring'], ['תא עם 2 כללים?', 0.4, 'Substitution'], ['LL(1)', 0.55, '']];
    const xs = [150, 380, 610, 840];
    gates.forEach(([g, at, fix], i) => {
      const on = t >= at;
      box(ctx, xs[i]!, 110, g, {w: 190, h: 56, color: on ? (i === 3 ? C.green : C.amber) : '#475569', glow: on && t < at + 0.12});
      if (i < 3) line(ctx, [xs[i]! + 96, 110], [xs[i + 1]! - 96, 110], {arrow: true});
      if (fix) {
        line(ctx, [xs[i]!, 140], [xs[i]!, 200], {arrow: true, color: C.violet, k: span(t, at + 0.02, at + 0.08)});
        box(ctx, xs[i]!, 225, fix, {w: 190, color: C.violet, alpha: span(t, at + 0.04, at + 0.1)});
      }
    });
    pulse(ctx, [[20, 70], [150, 70], [380, 70], [610, 70], [840, 70]], span(t, 0.1, 0.6), C.green, 'G');
    if (t >= 0.6 && t < 0.76) text(ctx, 'אותה שפה, עץ אחר', 480, 320, {size: 24, color: C.violet});
    if (t >= 0.76) {
      box(ctx, 480, 320, 'LL(*) · ANTLR', {w: 240, h: 50, color: C.pink, glow: true});
      pulse(ctx, [[600, 320], [720, 320], [880, 320]], ((t - 0.76) * 8) % 1, C.pink, 'k…');
    }
  },
  ask('איזו תכונה לבדה מספיקה כדי לקבוע שדקדוק אינו LL(1)?', ['יש בו right recursion', 'אין בו כללי ε', 'לשתי חלופות של A יש FIRST לא זרים', 'הוא עבר Left Factoring'], 2,
    'זה בדיוק תנאי ה־Conflict. שלוש התכונות האחרות אפשריות גם בדקדוק LL(1).'),
);

const ROOM2: MotionScene[] = [tableIdeaScene, fillScene, epsScene, firstFirstScene, factorScene, firstFollowScene, substScene, leftRecScene, removeRecScene, limitsScene];

/* ───────────── room 3: the LL(1) PDA and error recovery ───────────── */

const PG = ['(1) S → { L }', '(2) L → id ; L', '(3) L → ε'];
const PG_COLS = ['{', '}', 'id', ';', '$'];
/** M[variable, token] = production number */
const PG_M: Record<string, Record<string, number>> = {S: {'{': 1}, L: {id: 2, '}': 3}};
const PG_RHS = [['{', 'L', '}'], ['id', ';', 'L'], []];

interface Move {
  kind: 'predict' | 'match' | 'accept' | 'error' | 'skip' | 'pop';
  /** top of stack first */
  stack: string[];
  pos: number;
  next: string[];
  nextPos: number;
  rule?: number;
  label: string;
}

/** Runs the PDA of PG; `recover` picks the acceptable set used after an error. */
function runPda(input: string[], recover?: 'first' | 'follow'): Move[] {
  const moves: Move[] = [];
  let st = ['S', '$'];
  let pos = 0;
  let skipping: string[] | undefined;
  const push = (kind: Move['kind'], next: string[], nextPos: number, label: string, rule?: number) => {
    moves.push({kind, stack: st, pos, next, nextPos, label, rule});
    st = next;
    pos = nextPos;
  };
  for (let guard = 0; guard < 40; guard++) {
    const X = st[0]!;
    const a = input[pos]!;
    if (skipping) {
      if (!skipping.includes(a) && a !== '$') {
        push('skip', st, pos + 1, `skip ${a}`);
        continue;
      }
      skipping = undefined;
      if (recover === 'follow') {
        push('pop', st.slice(1), pos, `pop ${X}`);
        continue;
      }
    }
    const rule = PG_M[X]?.[a];
    if (X === a && a === '$') {
      push('accept', st, pos, 'match($,$) · accept');
      break;
    }
    if (rule) push('predict', [...PG_RHS[rule - 1]!, ...st.slice(1)], pos, `predict(${X}, ${a}) = ${PG_RHS[rule - 1]!.join(' ') || 'ε'}`, rule);
    else if (X === a) push('match', st.slice(1), pos + 1, `match(${a}, ${a})`);
    else {
      push('error', st, pos, PG_M[X] ? `predict(${X}, ${a}) = error` : `match(${X}, ${a}) = error`);
      if (!recover) break;
      /* FIRST(stack content) or FOLLOW(stack top); FOLLOW(L) = { } } is all this example needs */
      skipping = recover === 'follow' ? ['}'] : X === 'L' ? ['id', '}'] : [X];
    }
  }
  return moves;
}

/** Input tape; the current token is highlighted, consumed and skipped ones fade. */
function tape(ctx: Ctx, input: string[], pos: number, x: number, y: number, skipped: number[] = []) {
  input.forEach((c, i) => {
    const gone = i < pos;
    const bad = skipped.includes(i);
    box(ctx, x + i * 54, y, c, {w: 48, h: 40, color: bad ? C.red : i === pos ? C.amber : '#475569', glow: i === pos, alpha: gone ? (bad ? 0.55 : 0.25) : 1});
    if (bad) line(ctx, [x + i * 54 - 20, y + 16], [x + i * 54 + 20, y - 16], {color: C.red, width: 3});
  });
}

const PDA_X = 105;
const PDA_BASE = 365;
const slotY = (depth: number, i: number) => PDA_BASE - 17 - (depth - 1 - i) * 37;

/** The whole machine at move i with local progress k: stack, tape, table, action. */
function machine(ctx: Ctx, t: number, input: string[], moves: Move[], i: number, k: number) {
  const m = i < 0 ? undefined : moves[i]!;
  const after = !!m && k >= 0.5;
  const st = m ? (after ? m.next : m.stack) : ['S', '$'];
  const pos = m ? (after ? m.nextPos : m.pos) : 0;
  const skipped = moves.slice(0, Math.max(0, i + (after ? 1 : 0))).filter((v) => v.kind === 'skip').map((v) => v.pos);
  const bad = m?.kind === 'error';
  stack(ctx, PDA_X + shake(t, bad && k < 0.6), PDA_BASE, [...st].reverse().map((label, j) => ({
    label, color: j === st.length - 1 ? (bad ? C.red : C.amber) : C.blue,
  })), {w: 100});
  text(ctx, 'prediction stack', PDA_X, 385, {color: C.dim, size: 14});
  tape(ctx, input, pos, 300, 45, skipped);
  text(ctx, 'input', 245, 45, {color: C.dim, size: 15});
  const row = m && (m.kind === 'predict' || bad) ? ['S', 'L'].indexOf(m.stack[0]!) : -1;
  const col = m ? PG_COLS.indexOf(input[m.pos]!) : -1;
  const rows = [['M', ...PG_COLS], ...['S', 'L'].map((v) => [v, ...PG_COLS.map((c) => String(PG_M[v]![c] ?? ''))])];
  table(ctx, 250, 115, rows, {
    colW: 80, rowH: 40, size: 19,
    mark: (r, c) => (row >= 0 && r === row + 1 && (c === 0 || c === col + 1) ? (bad && c > 0 ? C.red : C.amber) : undefined),
  });
  grammar(ctx, 765, 115, PG, m?.rule ? m.rule - 1 : -1, 180);
  if (!m) return;
  const col2 = m.kind === 'error' || m.kind === 'skip' || m.kind === 'pop' ? C.red : m.kind === 'predict' ? C.violet : C.green;
  box(ctx, 490, 300, m.label, {w: 420, h: 46, color: col2, glow: true, size: 20});
  const top: Pt = [PDA_X, slotY(m.stack.length, 0)];
  const tok: Pt = [300 + m.pos * 54, 45];
  if (m.kind === 'predict') {
    fly(ctx, top, [440, 300], span(k, 0.3, 0.6), m.stack[0]!, C.violet);
    /* push right to left, so the leftmost symbol of the rule ends on top */
    const rhs = PG_RHS[m.rule! - 1]!;
    rhs.forEach((s, j) => fly(ctx, [440 + j * 50, 300], [PDA_X, slotY(m.next.length, j)], span(k, 0.5 + (rhs.length - 1 - j) * 0.1, 0.78 + (rhs.length - 1 - j) * 0.1), s, C.violet));
  } else if (m.kind === 'match') {
    fly(ctx, top, [490, 355], span(k, 0.35, 0.85), m.stack[0]!, C.green);
    fly(ctx, tok, [490, 355], span(k, 0.35, 0.85), input[m.pos]!, C.green);
  } else if (m.kind === 'skip') {
    fly(ctx, tok, [850, 350], span(k, 0.3, 0.9), input[m.pos]!, C.red);
    text(ctx, 'נזרק', 850, 378, {color: C.red, size: 16});
  } else if (m.kind === 'pop') fly(ctx, top, [850, 350], span(k, 0.3, 0.9), m.stack[0]!, C.red);
}

const pdaPartsScene = scene(
  'ממנתח רקורסיבי לאוטומט מחסנית',
  28,
  [
    [0, 'רוצים מנתח שאפשר לייצר אוטומטית, בלי רקורסיה, על מודל חישוב דטרמיניסטי.'],
    [0.16, 'זה Pushdown Automaton. רכיב ראשון: הקלט, שמסתיים בסמן $.'],
    [0.32, 'רכיב שני: prediction stack. בהתחלה S מעל $.'],
    [0.5, 'רכיב שלישי: טבלת המעברים. שורה לכל nonterminal, עמודה לכל token.'],
    [0.66, 'בכל צעד ראש המחסנית בוחר שורה, והטוקן הבא בוחר עמודה.'],
    [0.84, 'התא אומר איזו חלופה לנבא. את הרקורסיה החליפה מחסנית מפורשת.'],
  ],
  [
    [0.16, 'PDA: prediction stack + input stream + transition table'],
    [0.32, 'מצב התחלתי: המחסנית היא S $ (ראש משמאל)'],
    [0.5, 'δ : nonterminals × tokens → production alternative'],
  ],
  (ctx, t) => {
    const input = ['{', 'id', ';', '}', '$'];
    const a = span(t, 0.16, 0.26);
    input.forEach((c, i) => box(ctx, mix(1000 + i * 54, 300 + i * 54, a), 45, c, {w: 48, h: 40, color: i === 0 && t > 0.66 ? C.amber : '#475569', glow: i === 0 && t > 0.66}));
    const d = span(t, 0.32, 0.44);
    stack(ctx, PDA_X, PDA_BASE, [{label: '$', dy: -200 * (1 - span(t, 0.32, 0.38)), alpha: span(t, 0.32, 0.34)}, {label: 'S', color: C.amber, dy: -200 * (1 - d), alpha: span(t, 0.37, 0.4)}], {w: 100});
    text(ctx, 'prediction stack', PDA_X, 385, {color: C.dim, size: 14, alpha: d});
    box(ctx, 490, 320, 'finite control', {w: 220, h: 56, color: C.violet, glow: t > 0.66});
    line(ctx, [382, 298], [165, slotY(2, 0)], {arrow: true, color: C.violet, k: d});
    line(ctx, [430, 292], [310, 75], {arrow: true, color: C.violet, k: a});
    if (t >= 0.5) {
      table(ctx, 450, 115, [['M', ...PG_COLS], ...['S', 'L'].map((v) => [v, ...PG_COLS.map((c) => String(PG_M[v]![c] ?? ''))])], {
        colW: 80, rowH: 40, size: 19, alpha: span(t, 0.5, 0.56),
        mark: (r, c) => (t > 0.84 && r === 1 && c === 1 ? C.green : r === 1 && t > 0.68 && c === 0 ? C.amber : r === 0 && c === 1 && t > 0.76 ? C.amber : undefined),
      });
      grammar(ctx, 720, 280, PG, t > 0.86 ? 0 : -1, 200);
    }
    if (t >= 0.68 && t < 0.86) {
      pulse(ctx, [[PDA_X + 55, slotY(2, 0)], [490, 175]], span(t, 0.68, 0.76), C.amber);
      pulse(ctx, [[300, 75], [570, 115]], span(t, 0.76, 0.84), C.amber);
    }
    if (t >= 0.86) fly(ctx, [570, 175], [490, 300], span(t, 0.86, 0.98), '{ L }', C.green);
  },
  ask('דקדוק עם 3 nonterminals (A, B, C) וטוקנים x, y (ועוד $). כמה תאים יש בטבלה M?', ['6', '9', '5', '3'], 1,
    'שורה לכל nonterminal ועמודה לכל טוקן כולל $: 3 × 3 = 9.'),
);

const movesScene = scene(
  'שני מהלכים: Predict ו־Match',
  30,
  [
    [0, 'למנתח יש רק שני מהלכים, לפי מה שנמצא בראש המחסנית.'],
    [0.1, 'Predict: בראש משתנה. שולפים אותו ומוצאים את התא בטבלה.'],
    [0.24, 'דוחפים את צד ימין מהסוף להתחלה, כדי שהסמל השמאלי יהיה בראש.'],
    [0.46, 'Match: בראש טרמינל, והוא שווה לטוקן הבא. שולפים וצורכים.'],
    [0.66, 'תא ריק ב־Predict, או טרמינל שונה ב־Match: syntax error.'],
    [0.84, 'בסוף נשאר רק $ מול $. המחסנית מתרוקנת והקלט גמור: הצלחה.'],
  ],
  [
    [0.1, 'Predict: top=N → pop N, push M[N,σ]. תא לא מוגדר → syntax error'],
    [0.46, 'Match: top=t → אם t=σ: pop t וצורכים את σ. אחרת syntax error'],
    [0.84, 'סיום: המחסנית ריקה והקלט גמור ⇒ accept'],
  ],
  (ctx, t) => {
    const input = ['{', '}', '$'];
    const moves = runPda(input);
    const starts = [0.1, 0.46, 0.56, 0.74];
    const lens = [0.36, 0.1, 0.1, 0.09];
    const idx = t >= 0.84 ? 4 : t >= 0.74 ? 3 : t >= 0.56 ? 2 : t >= 0.46 ? 1 : t >= 0.1 ? 0 : -1;
    if (t >= 0.66 && t < 0.74) {
      machine(ctx, t, ['{', 'id', '}', '$'], runPda(['{', 'id', '}', '$']), -1, 0);
      box(ctx, 340 + shake(t), 300, 'M[L, ;] = ∅', {w: 200, color: C.red, glow: true});
      box(ctx, 610 + shake(t), 300, '; ≠ }', {w: 200, color: C.red, glow: true});
      text(ctx, 'Predict נכשל', 340, 350, {color: C.red, size: 18});
      text(ctx, 'Match נכשל', 610, 350, {color: C.red, size: 18});
      return;
    }
    const k = idx < 0 ? 0 : idx === 4 ? 1 : clamp((t - starts[idx]!) / lens[idx]!);
    machine(ctx, t, input, moves, idx, k);
  },
  ask('ראש המחסנית (משמאל) הוא B c $, ו־M[B, c] = d B. מה המחסנית אחרי Predict?', ['d B c $', 'B d c $', 'd B $', 'c $'], 0,
    'שולפים את B ודוחפים את d B כך ש־d בראש. ה־c שהיה מתחתיו נשאר במקומו.'),
);

const GOOD = ['{', 'id', ';', 'id', ';', '}', '$'];
const traceScene = scene(
  'ריצה מלאה של ה־PDA',
  35,
  [
    [0, 'נריץ את { id ; id ; } מתחילתו ועד הסוף.'],
    [0.06, 'S מול סוגר פותח: מנבאים את כלל 1, ואז match.'],
    [0.22, 'L מול id: כלל 2. אחרי ה־match של id ושל ; שוב L בראש.'],
    [0.46, 'אותו תא, אותו כלל, עבור ההצהרה השנייה.'],
    [0.7, 'L מול סוגר סוגר: כלל 3. L → ε רק נשלף, לא דוחפים כלום.'],
    [0.86, 'match לסוגר, ואז $ מול $: accept.'],
  ],
  [
    [0.06, 'כל שורה ב־trace: Stack (ראש משמאל) · Remaining input · Action'],
    [0.7, 'Predict של A → ε: שולפים את A ולא דוחפים דבר'],
    [0.86, 'accept רק כשגם המחסנית וגם הקלט הגיעו ל־$'],
  ],
  (ctx, t) => {
    const moves = runPda(GOOD);
    const {i, k} = phase(t, moves.length, 0.06, 0.94);
    machine(ctx, t, GOOD, moves, i, t >= 0.94 ? 1 : k);
    if (i >= 0) text(ctx, `צעד ${i + 1} מתוך ${moves.length}`, 850, 280, {color: C.dim, size: 17});
  },
  ask('אותו דקדוק, קלט { id ; }. כמה פעולות predict מתבצעות עד ה־accept?', ['2', '3', '4', '5'], 1,
    'predict ל־S, predict של L → id ; L, ו־predict של L → ε. סך הכל 3.'),
);

const treeScene = scene(
  'בניית העץ בזמן Predict',
  30,
  [
    [0, 'מלבד $, כל סמל במחסנית מייצג צומת בעץ. S ההתחלתי הוא השורש.'],
    [0.1, 'בזמן predict(N, X1…Xk) יוצרים צמתים X1 עד Xk כילדים של N.'],
    [0.3, 'predict של L יוצר שלושה ילדים, ביניהם L חדש.'],
    [0.6, 'predict של L → ε: מתחת ל־L נרשם ε.'],
    [0.7, 'match לא יוצר צמתים. הוא רק מאשר שעלה מתאים לקלט.'],
    [0.86, 'העץ נבנה מלמעלה למטה, משמאל לימין. כאן אפשר לצרף פעולה לכל כלל.'],
  ],
  [
    [0, 'כל סמל במחסנית (פרט ל־$) = צומת ב־syntax tree'],
    [0.1, 'predict(N, X1X2…Xk): יוצרים את X1…Xk כילדים של N'],
    [0.86, 'ב־LL(k) מצרפים את פעולת הכלל בזמן predict'],
  ],
  (ctx, t) => {
    const input = ['{', 'id', ';', '}', '$'];
    const moves = runPda(input);
    const {i, k} = phase(t, moves.length, 0.1, 0.9);
    const m = i < 0 ? undefined : moves[i]!;
    const after = !!m && (k >= 0.4 || t >= 0.9);
    const st = m ? (after ? m.next : m.stack) : ['S', '$'];
    const pos = m ? (after ? m.nextPos : m.pos) : 0;
    stack(ctx, PDA_X, PDA_BASE, [...st].reverse().map((label, j) => ({label, color: j === st.length - 1 ? C.amber : C.blue})), {w: 100});
    text(ctx, 'prediction stack', PDA_X, 385, {color: C.dim, size: 14});
    tape(ctx, input, pos, 420, 35);
    /* predict steps are moves 0, 2 and 5 of 8, each 0.1 long */
    const p1 = 0.13, p2 = 0.33, p3 = 0.63;
    const lit = (a: number) => (t >= a && t < a + 0.1 ? C.amber : C.blue);
    tree(ctx, {label: 'S', color: C.violet, children: [
      {label: '{', at: p1, color: lit(p1)},
      {label: 'L', at: p1, color: lit(p1), children: [
        {label: 'id', at: p2, color: lit(p2)},
        {label: ';', at: p2, color: lit(p2)},
        {label: 'L', at: p2, color: lit(p2), children: [{label: 'ε', at: p3, color: lit(p3)}]},
      ]},
      {label: '}', at: p1, color: lit(p1)},
    ]}, {x: 280, y: 80, w: 500, h: 250}, t, {nodeW: 58});
    if (m) box(ctx, 530, 370, m.label, {w: 400, h: 36, color: m.kind === 'predict' ? C.violet : C.green});
    if (m?.kind === 'predict') pulse(ctx, [[PDA_X + 55, 260], [280, 200], [480, 100]], k, C.violet);
    grammar(ctx, 780, 250, PG, m?.rule ? m.rule - 1 : -1, 170);
  },
  ask('במחסנית מבצעים predict(E, not) = not E. מה קורה בעץ?', ['נוצר אח ימני ל־E', 'נוצרים not ו־E כילדים של צומת ה־E הזה', 'נוצר שורש חדש מעל E', 'לא קורה כלום עד ה־match'], 1,
    'הפעולה בעץ מתבצעת ב־predict: כל סמלי צד ימין הופכים לילדים של המשתנה שנשלף.'),
);

const errorScene = scene(
  'קלט שגוי: איפה נתקעים?',
  30,
  [
    [0, 'יש שגיאות לקסיקליות, תחביריות, סמנטיות ושגיאות זמן ריצה. כאן: תחביריות.'],
    [0.18, 'הקלט חסר נקודה־פסיק אחרי ה־id הראשון.'],
    [0.3, 'מתקדמים רגיל: predict, match, predict, match.'],
    [0.62, 'בראש המחסנית ; אבל הטוקן הוא id. כאן ה־match נכשל.'],
    [0.76, 'מנתח טוב מדווח בבירור, מתאושש וממשיך לחפש שגיאות, וביעילות.'],
  ],
  [
    [0, 'סוגי שגיאות: Lexical · Syntax · Semantic · Runtime'],
    [0.62, 'syntax error: תא ריק ב־Predict, או אי־התאמה ב־Match'],
    [0.76, 'דרישות: דיווח ברור · התאוששות והמשך · יעילות'],
  ],
  (ctx, t) => {
    const input = ['{', 'id', 'id', ';', '}', '$'];
    const moves = runPda(input);
    const {i, k} = phase(t, moves.length, 0.2, 0.72);
    machine(ctx, t, input, moves, i, t >= 0.72 ? 1 : k);
    if (t >= 0.64) text(ctx, 'חסר ; לפני id', 770, 45, {color: C.red, size: 20});
    if (t >= 0.76) ['דיווח ברור', 'התאוששות', 'יעילות'].forEach((s, j) =>
      box(ctx, 340 + j * 160, 365, s, {w: 140, h: 36, color: C.green, alpha: span(t, 0.76 + j * 0.05, 0.8 + j * 0.05)}));
  },
  ask('אותו דקדוק, קלט id ; }. איפה מזוהה השגיאה?', ['בצעד הראשון: M[S, id] ריק', 'ב־match של ;', 'ב־M[L, }]', 'רק בסוף, מול $'], 0,
    'בראש S והטוקן id. יש כלל ל־S רק בעמודה {, ולכן התא ריק.'),
);

const TWO_BAD = ['{', ')', 'id', 'id', ';', '}', '$'];
const firstSetScene = scene(
  'Acceptable-Set: ‏A = FIRST(מחסנית)',
  35,
  [
    [0, 'שיטת Acceptable-Set: בונים קבוצה A לפי מצב המנתח, ומדלגים על קלט עד טוקן מ־A.'],
    [0.14, 'בגרסה הראשונה A = FIRST של תוכן המחסנית.'],
    [0.26, 'L מול ): שגיאה. A = { id , } }. זורקים את ) וממשיכים.'],
    [0.5, 'אחרי id מצפים ל־; ומגיע id. זו שגיאה שנייה, ו־A = { ; }.'],
    [0.66, 'זורקים את ה־id המיותר. המחסנית לא השתנתה, ומשם ממשיכים.'],
    [0.86, 'הגענו לסוף, ודיווחנו על שתי השגיאות בריצה אחת.'],
  ],
  [
    [0, 'שלב 1: בונים A לפי מצב המנתח · שלב 2: זורקים קלט עד tA ∈ A'],
    [0.04, 'שלב 3: מקדמים את המנתח למצב שבו אפשר לצרוך את tA'],
    [0.14, 'A = FIRST(stack content): בשלב 3 לא צריך לעשות כלום'],
  ],
  (ctx, t) => {
    const moves = runPda(TWO_BAD, 'first');
    const {i, k} = phase(t, moves.length, 0.1, 0.92);
    machine(ctx, t, TWO_BAD, moves, i, t >= 0.92 ? 1 : k);
    if (i >= 0) {
      const errs = moves.slice(0, i + 1).filter((v) => v.kind === 'error');
      const last = errs[errs.length - 1];
      text(ctx, `שגיאות: ${errs.length}`, 855, 280, {color: errs.length ? C.red : C.dim, size: 22});
      if (last && (moves[i]!.kind === 'error' || moves[i]!.kind === 'skip'))
        box(ctx, 490, 355, last.stack[0] === 'L' ? 'A = { id , } }' : 'A = { ; }', {w: 260, h: 38, color: C.amber});
    }
  },
  ask('בראש המחסנית } ומתחתיו $. הקלט שנשאר: ; ; } $. לפי A = FIRST(stack), מה קורה?', ['שולפים את } מהמחסנית', 'זורקים את שני ה־; ואז match ל־}', 'זורקים את כל הקלט עד $', 'עוצרים בשגיאה הראשונה'], 1,
    'A = { } }. זורקים טוקנים עד שמגיע }, והמחסנית לא משתנה.'),
);

const followSetScene = scene(
  'FOLLOW-set: ‏A = FOLLOW(ראש)',
  32,
  [
    [0, 'בגרסה השנייה A = FOLLOW של המשתנה שבראש המחסנית. נריץ את אותו קלט.'],
    [0.22, 'L מול ): שגיאה. אחרי L יכול לבוא רק סוגר סוגר.'],
    [0.34, 'זורקים את ), את שני ה־id ואת ; עד שמגיע הסוגר.'],
    [0.7, 'עכשיו שולפים את L, כאילו סיימנו לנתח אותו.'],
    [0.82, 'match לסוגר ול־$. דיווחנו שגיאה אחת, והשנייה נבלעה בדילוג.'],
  ],
  [
    [0, 'FOLLOW-set error recovery: A = FOLLOW(stack top)'],
    [0.7, 'שלב 3: pop של ה־nonterminal העליון'],
    [0.82, 'דילוג ארוך יותר עלול להסתיר שגיאות נוספות'],
  ],
  (ctx, t) => {
    const moves = runPda(TWO_BAD, 'follow');
    const {i, k} = phase(t, moves.length, 0.08, 0.92);
    machine(ctx, t, TWO_BAD, moves, i, t >= 0.92 ? 1 : k);
    if (t >= 0.24 && t < 0.78) box(ctx, 490, 355, 'A = FOLLOW(L) = { } }', {w: 300, h: 38, color: C.amber});
    if (i >= 2) text(ctx, 'שגיאות: 1', 855, 280, {color: C.red, size: 22});
  },
  ask('בראש T, FOLLOW(T) = { + , ) , $ }. הקלט שנשאר: * id ) $ ו־M[T, *] ריק. מה עושים?', ['זורקים * ו־id, ואז שולפים את T מול )', 'זורקים * וממשיכים עם T מול id', 'שולפים את T מיד, בלי לזרוק', 'זורקים הכל עד $'], 0,
    '* ו־id אינם ב־FOLLOW(T) ולכן נזרקים. ) נמצא בקבוצה: שם עוצרים ושולפים את T.'),
);

const approachesScene = scene(
  'עוד דרכים להתאושש',
  32,
  [
    [0, 'קומפיילרים שונים בוחרים בגישות שונות.'],
    [0.08, 'Panic mode: זורקים טוקנים עד טוקן מסנכרן, כמו ; או ) או סוף הקובץ.'],
    [0.32, 'Phrase-level recovery: תיקון מקומי, למשל להחליף , ב־; או להוסיף ;.'],
    [0.56, 'Error production: מוסיפים לדקדוק מראש כלל לטעות צפויה.'],
    [0.78, 'Global correction: מחפשים את השינוי המינימלי לכל התוכנית. לא מעשי.'],
  ],
  [
    [0.08, 'Panic mode (acceptable-set): מדלגים עד synchronizing token'],
    [0.32, 'Phrase-level recovery: שינוי מקומי בקלט (replace / add / delete)'],
    [0.56, 'Error production: כללי דקדוק מיוחדים לשגיאות צפויות'],
    [0.78, 'Global correction: מינימום שינויים; מעשי רק לדקדוקים קטנים מאוד'],
  ],
  (ctx, t) => {
    const n = t < 0.32 ? 0 : t < 0.56 ? 1 : t < 0.78 ? 2 : 3;
    const from = [0.08, 0.32, 0.56, 0.78][n]!;
    const k = span(t, from + 0.04, from + 0.18);
    ['Panic mode', 'Phrase-level', 'Error production', 'Global correction'].forEach((s, j) =>
      box(ctx, 130 + j * 233, 40, s, {w: 210, color: j === n && t >= 0.08 ? C.amber : '#475569', glow: j === n}));
    const put = (s: string, x: number, y: number, color: string = '#475569', alpha = 1) => box(ctx, x, y, s, {w: 70, color, alpha});
    const X = (j: number) => 220 + j * 90;
    if (n === 0) {
      ['x', '=', '+', '*', ';', 'y'].forEach((s, j) => {
        const drop = j === 2 || j === 3;
        put(s, X(j), 190 + (drop ? k * 130 : 0), drop ? C.red : j === 4 ? C.green : '#475569', drop ? 1 - k * 0.5 : 1);
      });
      pulse(ctx, [[X(2), 140], [X(4), 140]], k, C.amber, 'skip');
    } else if (n === 1) {
      ['x', '=', '1', '', 'y'].forEach((s, j) => s && put(s, X(j), 190));
      put(',', X(3), 190 + k * 130, C.red, 1 - k * 0.6);
      put(';', X(3), mix(100, 190, k), C.green);
      text(ctx, 'replace , → ;', 480, 370, {color: C.green, size: 20});
    } else if (n === 2) {
      grammar(ctx, 320, 100, ['stmt → id = num ;', 'stmt → id := num ;'], k > 0.5 ? 1 : -1, 320);
      ['id', ':=', 'num', ';'].forEach((s, j) => put(s, 330 + j * 100, 230, j === 1 ? C.amber : '#475569'));
      line(ctx, [430, 205], [480, 172], {arrow: true, color: C.amber, k});
      box(ctx, 480, 320, 'error: use = instead of :=', {w: 380, color: C.red, alpha: k});
    } else {
      const tries = ['+1 edit', '−1 edit', '2 edits', '3 edits', '…'];
      for (let j = 0; j < 25; j++) {
        const on = t >= 0.8 + j * 0.006;
        box(ctx, 190 + (j % 5) * 145, 110 + Math.floor(j / 5) * 52, tries[(j * 2) % 5]!, {w: 120, h: 34, color: C.violet, alpha: on ? 0.9 : 0});
      }
      text(ctx, 'יותר מדי אפשרויות', 480, 380, {color: C.red, size: 22, alpha: span(t, 0.9, 0.95)});
    }
  },
  ask('קומפיילר מזהה את הצירוף else if שנכתב elif באמצעות כלל מיוחד בדקדוק ומדפיס הודעה. איזו גישה זו?', ['Panic mode', 'Phrase-level recovery', 'Error production', 'Global correction'], 2,
    'הטעות נצפתה מראש ונכנסה לדקדוק ככלל. זה Error production.'),
);

const ROOM3: MotionScene[] = [pdaPartsScene, movesScene, traceScene, treeScene, errorScene, firstSetScene, followSetScene, approachesScene];

export const LESSONS: RoomLessons = {
  '03-ll-parsing.nullable-first-follow': ROOM1,
  '03-ll-parsing.parse-table-and-conflicts': ROOM2,
  '03-ll-parsing.pda-and-error-recovery': ROOM3,
};
