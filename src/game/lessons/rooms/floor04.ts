import {box, C, code, line, mix, pulse, span, stack, state, stepAt, table, text, type Ctx, type MotionScene, type Pt, type RoomLessons} from '../kit';

type Table = Record<number, Record<string, string>>;
type Rule = [lhs: string, rhs: string[]];

interface Node {id: number; label: string; x: number; y: number; born: number; kids: Node[]}
interface Step {action: string; stack: string[]; rest: number; cell: [number, string]}

/** Runs a shift-reduce parse, recording every step and the tree it builds bottom-up. */
function parse(tbl: Table, rules: Rule[], tokens: string[]) {
  const stackItems: {state: number; node?: Node}[] = [{state: 0}];
  const steps: Step[] = [];
  const nodes: Node[] = [];
  const shown = () => stackItems.flatMap((s) => (s.node ? [s.node.label, String(s.state)] : [String(s.state)]));
  let i = 0;
  for (let guard = 0; guard < 60; guard++) {
    const top = stackItems[stackItems.length - 1]!.state;
    const tok = tokens[i]!;
    const act = tbl[top]?.[tok];
    steps.push({action: act ?? 'error', stack: shown(), rest: i, cell: [top, tok]});
    if (!act || act === 'acc') break;
    if (act.startsWith('s')) {
      const node = {id: nodes.length, label: tok, x: i, y: 0, born: steps.length, kids: []};
      nodes.push(node);
      stackItems.push({state: Number(act.slice(1)), node});
      i++;
    } else {
      const [lhs, rhs] = rules[Number(act.slice(1)) - 1]!;
      const kids = stackItems.splice(stackItems.length - rhs.length).map((s) => s.node!);
      const node = {
        id: nodes.length, label: lhs, born: steps.length, kids,
        x: kids.reduce((a, k) => a + k.x, 0) / kids.length,
        y: Math.max(...kids.map((k) => k.y)) + 1,
      };
      nodes.push(node);
      stackItems.push({state: Number(tbl[stackItems[stackItems.length - 1]!.state]![lhs]), node});
    }
  }
  return {steps, nodes};
}

/** Animated parse: stack on the left, table highlighted on the right, tree growing in the middle. */
function parseView(tbl: Table, rules: Rule[], cols: string[], tokens: string[], ruleText: string[]) {
  const {steps, nodes} = parse(tbl, rules, tokens);
  const states = Object.keys(tbl).map(Number);
  const rows = [['q', ...cols], ...states.map((s) => [String(s), ...cols.map((c) => {
    const v = tbl[s]![c] ?? '';
    return /^\d+$/.test(v) ? `g${v}` : v;
  })])];
  const colW = Math.min(44, 340 / (cols.length + 1));
  const rowH = Math.min(30, 250 / rows.length);
  return (ctx: Ctx, t: number) => {
    const n = steps.length;
    const at = stepAt(t, n, 0.04, 0.96);
    const i = Math.max(0, at);
    const local = Math.max(0, Math.min(1, ((t - 0.04) / 0.92) * n - i));
    const s = steps[i]!;
    const x0 = 196;
    const dx = Math.min(52, 340 / tokens.length);
    const pos = (node: Node): Pt => [x0 + node.x * dx, 290 - node.y * 48];
    text(ctx, 'input', x0 - 20, 340, {color: C.dim, size: 14, align: 'right'});
    tokens.forEach((tok, j) => {
      box(ctx, x0 + j * dx, 340, tok, {w: dx - 8, h: 30, color: j === s.rest ? C.amber : C.dim, alpha: j < s.rest ? 0.25 : 1});
    });
    const grow = (node: Node) => (node.born > i + 1 ? 0 : node.born === i + 1 ? span(local, 0.35, 0.8) : 1);
    for (const node of nodes) for (const kid of node.kids) line(ctx, pos(kid), pos(node), {k: grow(node)});
    for (const node of nodes) {
      if (node.born > i + 1) continue;
      // a node created by the current step grows out of its children (or rises from the input)
      const k = node.born === i + 1 ? span(local, 0.35, 0.8) : 1;
      if (k <= 0) continue;
      const to = pos(node);
      const from: Pt = node.kids.length ? [to[0], pos(node.kids[0]!)[1]] : [to[0], 340];
      box(ctx, mix(from[0], to[0], k), mix(from[1], to[1], k), node.label, {
        w: 38, h: 30, color: node.born === i + 1 ? C.amber : node.kids.length ? C.violet : C.blue, alpha: k,
      });
    }
    stack(ctx, 70, 352, s.stack.map((v, j) => ({label: v, color: j === s.stack.length - 1 ? C.amber : C.blue})), {
      w: 62, h: Math.min(30, 320 / Math.max(1, s.stack.length) - 3), title: 'Stack',
    });
    const [row, col] = s.cell;
    table(ctx, 946 - colW * (cols.length + 1), 52, rows, {
      colW, rowH, size: 14,
      mark: (r, c) => (r === states.indexOf(row) + 1 && c === cols.indexOf(col) + 1 ? C.amber : undefined),
    });
    const act = s.action;
    const label =
      act === 'acc' ? 'accept ✓' : act === 'error' ? 'error ✗' : act.startsWith('s') ? `shift → q${act.slice(1)}` : `reduce ${ruleText[Number(act.slice(1)) - 1]}`;
    box(ctx, 340, 28, label, {w: 300, h: 36, color: act === 'error' ? C.red : act.startsWith('r') ? C.violet : C.green, glow: true});
    code(ctx, 946 - 190, 300, ruleText.map((r, j) => `${j + 1}) ${r}`), {w: 190, lineH: Math.min(18, 80 / ruleText.length), size: 14});
  };
}

interface StateSpec {id: string; at: Pt; items: string[]; show: number; hot?: string}
interface EdgeSpec {from: string; to: string; label: string; show: number; bend?: number}

/** Item sets appearing one by one, with a pulse carrying the dot along each new edge. */
function automaton(states: StateSpec[], edges: EdgeSpec[], w = 140) {
  return (ctx: Ctx, t: number) => {
    const height = (s: StateSpec) => s.items.length * 19 + 26;
    const centre = (id: string): Pt => {
      const s = states.find((q) => q.id === id)!;
      return [s.at[0] + w / 2, s.at[1] + height(s) / 2];
    };
    for (const e of edges) {
      const k = span(t, e.show - 0.08, e.show);
      line(ctx, centre(e.from), centre(e.to), {k, arrow: false, label: e.label, bend: e.bend, color: C.blue});
      if (k > 0 && k < 1) pulse(ctx, [centre(e.from), centre(e.to)], k, C.amber, e.label);
    }
    for (const s of states) {
      const k = span(t, s.show, s.show + 0.04);
      if (k <= 0) continue;
      const fresh = t < s.show + 0.12;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.fillStyle = C.panel;
      ctx.strokeStyle = fresh ? C.amber : C.blue;
      ctx.lineWidth = fresh ? 3 : 1.5;
      ctx.beginPath();
      ctx.roundRect(s.at[0], s.at[1], w, height(s), 8);
      ctx.fill();
      ctx.stroke();
      text(ctx, s.id, s.at[0] + w / 2, s.at[1] + 11, {color: C.amber, size: 14});
      s.items.forEach((item, i) => {
        const appear = span(t, s.show + i * 0.015, s.show + i * 0.015 + 0.03);
        const bad = s.hot && item.includes(s.hot) && !fresh;
        text(ctx, item, s.at[0] + w / 2, s.at[1] + 31 + i * 19, {size: 14, alpha: appear, maxWidth: w - 8, color: bad ? C.red : C.text});
      });
      ctx.restore();
    }
  };
}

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

// ---------- the course grammar: E → E*B | E+B | B ; B → 0 | 1 ----------
const R1: Rule[] = [['E', ['E', '*', 'B']], ['E', ['E', '+', 'B']], ['E', ['B']], ['B', ['0']], ['B', ['1']]];
const R1_TEXT = ['E → E*B', 'E → E+B', 'E → B', 'B → 0', 'B → 1'];
const reduceRow = (r: string) => ({'0': r, '1': r, '+': r, '*': r, $: r});
const T1: Table = {
  0: {'0': 's1', '1': 's2', E: '3', B: '4'},
  1: reduceRow('r4'),
  2: reduceRow('r5'),
  3: {'*': 's5', '+': 's6', $: 'acc'},
  4: reduceRow('r3'),
  5: {'0': 's1', '1': 's2', B: '7'},
  6: {'0': 's1', '1': 's2', B: '8'},
  7: reduceRow('r1'),
  8: reduceRow('r2'),
};
const C1 = ['0', '1', '+', '*', '$', 'E', 'B'];

const bottomUp = scene(
  'מלמטה למעלה: Shift ו־Reduce',
  34,
  [
    [0, 'בניתוח Bottom-up מתחילים מהקלט, ומנסים לכווץ אותו עד למשתנה ההתחלתי.'],
    [0.2, 'Shift: לוקחים את ה־Token הבא ודוחפים אותו למחסנית יחד עם מצב.'],
    [0.4, 'Reduce: בראש המחסנית יש צד ימין שלם של כלל, ומחליפים אותו בצד שמאל.'],
    [0.65, 'עקבו אחרי העץ: הוא נבנה מהעלים כלפי השורש.'],
    [0.9, 'הגענו ל־E מעל כל הקלט: accept.'],
  ],
  [
    [0, 'LR = קריאה משמאל לימין (L), בניית Rightmost derivation (R) בסדר הפוך'],
    [0.2, 'Shift: צורכים Token ודוחפים אותו עם מצב חדש'],
    [0.4, 'Reduce לפי N→α: שולפים את α, דוחפים N ומצב לפי GOTO'],
  ],
  parseView(T1, R1, C1, ['1', '+', '0', '*', '1', '$'], R1_TEXT),
  ['במחסנית E + B, לפי הדקדוק E→E*B | E+B | B. מה ה־Reduce הנכון?', ['E → B', 'E → E+B', 'B → 0'], 1, 'בוחרים את הידית השלמה E+B. כיווץ של B לבדו ל־E היה משאיר E + E, שאין ממנו דרך להמשיך.'],
);

const items = scene(
  'LR(0) Item ו־Closure',
  28,
  [
    [0, 'איך המנתח יודע מה לעשות? כל מצב זוכר כמה מכל כלל כבר ראינו.'],
    [0.2, 'הנקודה מפרידה בין מה שכבר זוהה לבין מה שעוד מצפים לו.'],
    [0.45, 'אם הנקודה לפני משתנה, מוסיפים את כל הכללים שלו עם נקודה בהתחלה.'],
    [0.8, 'חוזרים על זה עד שאין מה להוסיף. זו ה־Closure.'],
  ],
  [
    [0.1, 'Item: כלל עם נקודה, N → α•β (זיהינו α, מצפים ל־β)'],
    [0.45, 'Closure: אם A→α•Bβ בקבוצה, מוסיפים B→•δ לכל כלל של B'],
    [0.8, 'דקדוק מורחב: מוסיפים S→E$ כדי לזהות סיום'],
  ],
  (ctx, t) => {
    // the dot walks across one rule
    const sym = ['E', '+', 'B'];
    const dot = Math.min(3, stepAt(t, 4, 0.08, 0.4) < 0 ? 0 : stepAt(t, 4, 0.08, 0.4));
    text(ctx, 'E →', 120, 70, {size: 30});
    sym.forEach((s, i) => box(ctx, 210 + i * 80, 70, s, {w: 54, h: 46, color: i < dot ? C.green : C.dim, size: 24}));
    box(ctx, 170 + dot * 80, 70, '•', {w: 22, h: 46, color: C.amber, glow: true, size: 30});
    text(ctx, dot === 3 ? 'Reduce Item' : 'Shift Item', 290, 122, {color: dot === 3 ? C.violet : C.green, size: 20});
    // closure fills from a worklist
    const list: [string, number][] = [
      ['S → •E $', 0.44], ['E → •E * B', 0.52], ['E → •E + B', 0.57], ['E → •B', 0.62], ['B → •0', 0.72], ['B → •1', 0.77],
    ];
    text(ctx, 'q0 = Closure({ S → •E $ })', 690, 40, {color: C.amber, size: 18, alpha: span(t, 0.42, 0.46)});
    list.forEach(([item, at], i) => {
      const k = span(t, at, at + 0.05);
      const from: Pt = i === 0 ? [690, 90] : i < 4 ? [690, 90] : [690, 90 + 3 * 48];
      box(ctx, mix(from[0], 690, k), mix(from[1], 90 + i * 48, k), item, {w: 220, h: 38, color: t < at + 0.07 ? C.amber : C.blue, alpha: k});
    });
  },
  ['בקבוצה יש E → E*•B. אילו פריטים Closure מוסיף?', ['B → •0 ו־B → •1', 'E → •E*B ו־E → •B', 'לא מוסיפים כלום'], 0, 'הנקודה לפני B, ולכן מוסיפים רק את כללי B עם נקודה בהתחלה.'],
);

const build = scene(
  'בניית האוטומט: Goto מצב אחר מצב',
  34,
  [
    [0, 'מתחילים ב־q0, ומכל מצב מזיזים את הנקודה מעל סימן אחד.'],
    [0.2, 'כל הפריטים שעברו את אותו סימן הולכים יחד למצב אחד, ושם מחשבים Closure.'],
    [0.55, 'מ־q3 אפשר להמשיך עם * או עם +.'],
    [0.8, 'כשיוצאת קבוצה שכבר קיימת, מחברים אליה קשת ולא יוצרים מצב חדש.'],
  ],
  [
    [0.1, 'nextSet(C,X) = Closure({N→αX•β | N→α•Xβ ∈ C})'],
    [0.8, 'קבוצות זהות הן אותו מצב, וכך הבנייה מסתיימת'],
  ],
  automaton(
    [
      {id: 'q0', at: [20, 120], items: ['S→•E$', 'E→•E*B', 'E→•E+B', 'E→•B', 'B→•0', 'B→•1'], show: 0.02},
      {id: 'q1', at: [230, 14], items: ['B→0•'], show: 0.14},
      {id: 'q2', at: [230, 330], items: ['B→1•'], show: 0.22},
      {id: 'q4', at: [230, 248], items: ['E→B•'], show: 0.3},
      {id: 'q3', at: [230, 110], items: ['S→E•$', 'E→E•*B', 'E→E•+B'], show: 0.4},
      {id: 'q5', at: [500, 40], items: ['E→E*•B', 'B→•0', 'B→•1'], show: 0.55},
      {id: 'q6', at: [500, 250], items: ['E→E+•B', 'B→•0', 'B→•1'], show: 0.64},
      {id: 'q7', at: [780, 70], items: ['E→E*B•'], show: 0.74},
      {id: 'q8', at: [780, 280], items: ['E→E+B•'], show: 0.8},
    ],
    [
      {from: 'q0', to: 'q1', label: '0', show: 0.14},
      {from: 'q0', to: 'q2', label: '1', show: 0.22},
      {from: 'q0', to: 'q4', label: 'B', show: 0.3},
      {from: 'q0', to: 'q3', label: 'E', show: 0.4},
      {from: 'q3', to: 'q5', label: '*', show: 0.55},
      {from: 'q3', to: 'q6', label: '+', show: 0.64},
      {from: 'q5', to: 'q7', label: 'B', show: 0.74},
      {from: 'q6', to: 'q8', label: 'B', show: 0.8},
      {from: 'q5', to: 'q1', label: '0', show: 0.9},
      {from: 'q6', to: 'q2', label: '1', show: 0.94},
    ],
  ),
  ['ב־q6, לאן עוברים כשרואים 0?', ['יוצרים מצב חדש q9', 'ל־q1 הקיים', 'זו שגיאה'], 1, 'הזזת הנקודה נותנת {B→0•}, שהיא בדיוק q1.'],
);

const tables = scene(
  'מהאוטומט לטבלת ACTION / GOTO',
  30,
  [
    [0, 'כל מצב הוא שורה בטבלה.'],
    [0.2, 'קשת על טרמינל נכתבת כ־shift. קשת על משתנה נכתבת ב־GOTO.'],
    [0.55, 'ב־LR(0), מצב עם פריט Reduce מכווץ בכל Token, בלי להסתכל קדימה.'],
    [0.8, 'תא ריק פירושו שגיאת תחביר, והמנתח עוצר.'],
  ],
  [
    [0.2, 'ACTION: עמודות טרמינלים (shift / reduce / accept). GOTO: משתנים'],
    [0.55, 'LR(0): פריט A→α• ← reduce בכל עמודות ה־ACTION'],
    [0.8, 'תא ריק = error'],
  ],
  (ctx, t) => {
    const rows = [['q', ...C1], ...Object.keys(T1).map((s) => [s, ...C1.map((c) => T1[Number(s)]![c] ?? '')])];
    const filledAt = (r: number, c: number) => {
      const v = rows[r]![c]!;
      if (v.startsWith('s') || v === 'acc') return 0.2 + r * 0.025;
      if (v.startsWith('r')) return 0.55 + r * 0.02;
      return c >= 6 ? 0.4 + r * 0.01 : 0;
    };
    table(ctx, 260, 30, rows, {
      colW: 62, rowH: 34,
      show: (r, c) => r === 0 || c === 0 || t >= filledAt(r, c),
      mark: (r, c) => {
        if (r === 0 || c === 0) return undefined;
        const v = rows[r]![c]!;
        const at = filledAt(r, c);
        if (v && t >= at && t < at + 0.08) return C.amber;
        return t > 0.8 && !v ? C.red : undefined;
      },
    });
    code(ctx, 20, 130, R1_TEXT.map((r, i) => `${i + 1}) ${r}`), {w: 200});
  },
  ['במצב יש רק את הפריט E → B•. מה כתוב בעמודה של * בטבלת LR(0)?', ['shift', 'reduce לפי E → B', 'תא ריק'], 1, 'ב־LR(0) פריט Reduce ממלא את כל השורה, בלי תלות ב־Token הבא.'],
);

const conflicts = scene(
  'קונפליקטים ב־LR(0)',
  26,
  [
    [0, 'מה אם באותו מצב יש שני דברים שאפשר לעשות?'],
    [0.25, 'כאן אפשר לעשות shift על +, וגם לכווץ את T ל־E.'],
    [0.6, 'ואם יש שני פריטי Reduce, לא ברור לפי איזה כלל לכווץ.'],
    [0.85, 'דקדוק כזה אינו LR(0).'],
  ],
  [
    [0.25, 'Shift/Reduce: פריט לפני טרמינל יחד עם פריט A→α•'],
    [0.6, 'Reduce/Reduce: שני פריטים שהנקודה בסופם'],
    [0.85, 'אין Shift/Shift: ה־Goto על סימן הוא תמיד מצב אחד'],
  ],
  (ctx, t) => {
    const pull = span(t, 0.2, 0.4);
    box(ctx, 250, 80, 'q: E→T•   E→T•+E', {w: 320, h: 56, color: pull > 0.9 ? C.red : C.blue});
    box(ctx, mix(250, 110, pull), mix(80, 220, pull), 'reduce E→T', {w: 170, color: C.violet, alpha: pull});
    box(ctx, mix(250, 390, pull), mix(80, 220, pull), 'shift +', {w: 140, color: C.green, alpha: pull});
    text(ctx, '?', 250 + Math.sin(t * 40) * 70, 220, {size: 46, color: C.amber, alpha: pull});
    box(ctx, 250, 310, 'Shift/Reduce Conflict', {w: 280, color: C.red, alpha: span(t, 0.4, 0.46)});
    const two = span(t, 0.6, 0.72);
    box(ctx, 710, 80, 'q: T→i•   V→i•', {w: 260, h: 56, color: two > 0.9 ? C.red : C.blue, alpha: span(t, 0.58, 0.62)});
    box(ctx, mix(710, 620, two), mix(80, 220, two), 'T', {w: 70, color: C.violet, alpha: two});
    box(ctx, mix(710, 800, two), mix(80, 220, two), 'V', {w: 70, color: C.violet, alpha: two});
    box(ctx, 710, 310, 'Reduce/Reduce Conflict', {w: 300, color: C.red, alpha: span(t, 0.74, 0.8)});
  },
  ['מצב מכיל A→x•y וגם B→x•. כאשר y טרמינל, איזה קונפליקט זה ב־LR(0)?', ['Reduce/Reduce', 'Shift/Reduce', 'אין קונפליקט'], 1, 'הפריט הראשון רוצה shift על y, והשני רוצה reduce.'],
);

// ---------- SLR ----------
const R2: Rule[] = [['E', ['T']], ['E', ['T', '+', 'E']], ['T', ['i']]];
const R2_TEXT = ['E → T', 'E → T+E', 'T → i'];
const T2: Table = {
  0: {i: 's3', E: '1', T: '2'},
  1: {$: 'acc'},
  2: {'+': 's4', $: 'r1'},
  3: {'+': 'r3', $: 'r3'},
  4: {i: 's3', E: '5', T: '2'},
  5: {$: 'r2'},
};
const C2 = ['i', '+', '$', 'E', 'T'];

const slr = scene(
  'SLR(1): מכווצים רק כש־FOLLOW מתיר',
  30,
  [
    [0, 'אותו מצב בעייתי: E→T• יחד עם E→T•+E.'],
    [0.25, 'SLR מסתכל על ה־Token הבא לפני שהוא מכווץ.'],
    [0.45, 'אחרי E יכול להופיע רק $, ולכן על + לעולם לא נכווץ ל־E.'],
    [0.75, 'כל Token בוחר עכשיו פעולה אחת, והקונפליקט נעלם.'],
  ],
  [
    [0.25, 'SLR(1): כותבים reduce N→α רק בעמודות t ∈ FOLLOW(N)'],
    [0.6, 'מתנגשים רק אם ה־lookahead שייך לשתי האפשרויות'],
    [0.75, 'כאן: FOLLOW(E)={$}, FOLLOW(T)={+,$}'],
  ],
  (ctx, t) => {
    box(ctx, 480, 50, 'q2:  E→T•   E→T•+E', {w: 360, h: 50});
    box(ctx, 790, 50, 'FOLLOW(E) = { $ }', {w: 240, color: C.violet, alpha: span(t, 0.4, 0.46)});
    const gate = (x: number, label: string, color: string) => box(ctx, x, 270, label, {w: 220, h: 56, color, glow: true});
    gate(250, 'shift → q4', C.green);
    gate(710, 'reduce E→T', C.violet);
    // tokens drop from the state to the only action that accepts them
    const drop = (tok: string, x: number, a: number) => {
      const k = span(t, a, a + 0.16);
      if (k > 0) box(ctx, mix(480, x, k), mix(100, 215, k), tok, {w: 50, h: 40, color: C.amber, glow: true});
    };
    drop('+', 250, 0.5);
    drop('$', 710, 0.72);
    line(ctx, [480, 76], [250, 242], {arrow: true, label: '+', k: span(t, 0.5, 0.66)});
    line(ctx, [480, 76], [710, 242], {arrow: true, label: '$', k: span(t, 0.72, 0.88)});
  },
  ['FOLLOW(T)={+,$}. במצב עם T→i•, ה־Token הבא הוא i. מה יקרה?', ['reduce לפי T→i', 'shift', 'שגיאה'], 2, 'i אינו ב־FOLLOW(T), ולכן התא ריק. SLR מגלה את השגיאה מוקדם מ־LR(0).'],
);

const slrRun = scene(
  'מעקב מלא עם טבלת SLR',
  34,
  [
    [0, 'נריץ את i + i עם טבלת ה־SLR.'],
    [0.3, 'אחרי ה־T הראשון ה־Token הוא +, ולכן עושים shift.'],
    [0.6, 'אחרי ה־T האחרון ה־Token הוא $, ולכן מכווצים ל־E.'],
    [0.9, 'accept.'],
  ],
  [
    [0.1, 'ההחלטה: ACTION[המצב שבראש המחסנית, ה־Token הבא]'],
    [0.6, 'אחרי reduce, המצב החדש: GOTO[המצב שנחשף, N]'],
  ],
  parseView(T2, R2, C2, ['i', '+', 'i', '$'], R2_TEXT),
  ['המחסנית מהתחתית: 0 T 2 + 4 i 3, וה־Token הוא $. מה הצעד הבא?', ['reduce T→i ואז GOTO[4,T]', 'reduce E→T+E', 'shift'], 0, 'במצב 3 יש T→i•. שולפים את i ואת 3, נחשף מצב 4, ודוחפים T עם GOTO[4,T]=2.'],
);

const errorRun = scene(
  'זיהוי שגיאה: תא ריק',
  18,
  [
    [0, 'ומה קורה עם קלט לא חוקי, כמו i i?'],
    [0.5, 'אין פעולה במצב 3 עבור i, והמנתח עוצר מיד.'],
  ],
  [[0.5, 'תא ריק בטבלה = שגיאת תחביר, בדיוק ב־Token הבעייתי']],
  parseView(T2, R2, C2, ['i', 'i', '$'], R2_TEXT),
  ['עם אותה טבלה, באיזה Token תתגלה השגיאה בקלט i + + i ?', ['ב־+ השני', 'ב־i האחרון', 'ב־$'], 0, 'אחרי shift של + עוברים למצב 4, שיש בו פעולה רק עבור i.'],
);

// ---------- beyond SLR ----------
const slrFails = scene(
  'כש־SLR לא מספיק',
  30,
  [
    [0, 'דקדוק: S → A a | b A c | d c | b d a, וגם A → d.'],
    [0.3, 'אחרי d בתחילת הקלט, אפשר להמתין ל־c או לכווץ ל־A.'],
    [0.55, 'FOLLOW(A) מכיל גם a וגם c, ולכן SLR מתנגש על c.'],
    [0.8, 'אבל בהקשר הזה אחרי A יכול לבוא רק a. ה־c שייך להקשר אחר.'],
  ],
  [
    [0.55, 'FOLLOW(N) מאחד lookaheads מכל ההופעות של N'],
    [0.8, 'לכן SLR עלול לראות קונפליקט שאינו קיים באמת'],
  ],
  (ctx, t) => {
    code(ctx, 30, 30, ["S' → S", 'S → A a', 'S → b A c', 'S → d c', 'S → b d a', 'A → d'], {w: 220});
    box(ctx, 480, 80, 'after d:  S→d•c   A→d•', {w: 340, h: 56, color: t > 0.55 ? C.red : C.blue});
    const merge = span(t, 0.35, 0.55);
    box(ctx, mix(330, 680, merge), mix(300, 210, merge), 'a  (from S→Aa)', {w: 200, color: C.green, alpha: span(t, 0.3, 0.35)});
    box(ctx, mix(630, 680, merge), mix(300, 260, merge), 'c  (from S→bAc)', {w: 200, color: C.pink, alpha: span(t, 0.3, 0.35)});
    text(ctx, 'FOLLOW(A)', 680, 170, {color: C.violet, size: 20, alpha: merge});
    box(ctx, 410, 210, 'c: shift / reduce ?!', {w: 250, color: C.red, alpha: span(t, 0.58, 0.64)});
    const truth = span(t, 0.8, 0.9);
    box(ctx, 410, 300, 'here: reduce only on a', {w: 290, color: C.green, alpha: truth, glow: true});
  },
);

const lr1 = scene(
  'LR(1): לכל פריט lookahead משלו',
  34,
  [
    [0, 'LR(1) שומר ליד כל פריט את ה־Token שמותר לבוא אחריו.'],
    [0.22, 'כשעושים Closure, ה־lookahead מחושב ממה שבא אחרי המשתנה.'],
    [0.5, 'אחרי d: מכווצים ל־A רק על a, ועושים shift רק על c.'],
    [0.75, 'אחרי b d התמונה הפוכה. אלה שני מצבים נפרדים, בלי קונפליקט.'],
  ],
  [
    [0.1, 'LR(1) Item: [N→α•β, σ]'],
    [0.22, 'Closure: מ־[A→α•Bβ, a] מוסיפים [B→•γ, b] לכל b ∈ FIRST(βa)'],
    [0.5, 'מכווצים לפי [N→α•, σ] רק כשה־Token הבא הוא σ'],
  ],
  automaton(
    [
      {id: 'I0', at: [20, 100], items: ["S'→•S , $", 'S→•Aa , $', 'S→•bAc , $', 'S→•dc , $', 'S→•bda , $', 'A→•d , a'], show: 0.05},
      {id: 'after d', at: [330, 30], items: ['S→d•c , $', 'A→d• , a'], show: 0.45},
      {id: 'after b', at: [330, 250], items: ['S→b•Ac , $', 'S→b•da , $', 'A→•d , c'], show: 0.6},
      {id: 'after b d', at: [660, 190], items: ['S→bd•a , $', 'A→d• , c'], show: 0.78},
    ],
    [
      {from: 'I0', to: 'after d', label: 'd', show: 0.45},
      {from: 'I0', to: 'after b', label: 'b', show: 0.6},
      {from: 'after b', to: 'after b d', label: 'd', show: 0.78},
    ],
    190,
  ),
  ['נתון [X→•Y z , $]. איזה lookahead יקבלו הפריטים של Y?', ['$', 'z', 'גם z וגם $'], 1, 'FIRST(z$) = {z}. ה־$ לא נכנס, כי z אינו nullable.'],
);

const lalr = scene(
  'LALR(1): מאחדים מצבים עם אותו Core',
  32,
  [
    [0, 'ל־LR(1) יש הרבה מצבים כמעט זהים, שנבדלים רק ב־lookahead.'],
    [0.2, 'Core הוא הפריטים בלי ה־lookahead. כשהוא זהה, מאחדים.'],
    [0.55, 'ה־lookaheads מתאחדים לקבוצה, וכאן הכל תקין.'],
    [0.68, 'אבל אם שני כללי Reduce מקבלים עכשיו את אותו Token, נוצר קונפליקט חדש.'],
  ],
  [
    [0.2, 'LALR(1): איחוד מצבי LR(1) בעלי אותו Core'],
    [0.55, 'מספר המצבים: כמו ב־LR(0) וב־SLR'],
    [0.75, 'האיחוד עלול ליצור Reduce/Reduce, אבל לא Shift/Reduce חדש'],
  ],
  (ctx, t) => {
    const k = span(t, 0.3, 0.55);
    const x1 = mix(120, 250, k);
    const x2 = mix(400, 250, k);
    box(ctx, x1, 100, 'A→c• , d', {w: 170, h: 50, alpha: k < 1 ? 1 : 0});
    box(ctx, x2, 100, 'A→c• , e', {w: 170, h: 50, alpha: k < 1 ? 1 : 0});
    if (k >= 1) box(ctx, 250, 100, 'A→c• , d/e', {w: 200, h: 56, color: C.green, glow: true});
    text(ctx, 'same Core → merge ✓', 250, 170, {color: C.green, alpha: span(t, 0.56, 0.62)});
    const bad = span(t, 0.68, 0.76);
    text(ctx, 'R1•, {p} + R2•, {q}', 720, 60, {size: 18, alpha: bad});
    text(ctx, 'R1•, {q} + R2•, {p}', 720, 95, {size: 18, alpha: bad});
    line(ctx, [720, 112], [720, 190], {arrow: true, k: span(t, 0.78, 0.86)});
    box(ctx, 720, 225, 'R1•, {p,q}', {w: 220, color: C.red, alpha: span(t, 0.86, 0.9)});
    box(ctx, 720, 275, 'R2•, {p,q}', {w: 220, color: C.red, alpha: span(t, 0.86, 0.9)});
    box(ctx, 720, 345, 'Reduce/Reduce', {w: 220, color: C.red, glow: true, alpha: span(t, 0.92, 0.96)});
  },
  ['מאחדים את [B→x• , a] עם [B→x• , b]. מה מתקבל?', ['[B→x• , a/b]', 'קונפליקט Reduce/Reduce', 'אי אפשר לאחד'], 0, 'זה אותו כלל, ולכן רק קבוצת ה־lookahead גדלה.'],
);

const hierarchy = scene(
  'ההיררכיה: מי חזק יותר?',
  28,
  [
    [0, 'כל המנתחים מריצים את אותו אלגוריתם. ההבדל הוא רק בטבלה.'],
    [0.2, 'LR(0) מכווץ בלי להסתכל קדימה.'],
    [0.4, 'SLR מסתכל ב־FOLLOW, ו־LALR ב־lookaheads של כל מצב.'],
    [0.75, 'דקדוק דו משמעי לא שייך לאף אחת מהמחלקות.'],
  ],
  [
    [0.4, 'LR(0) ⊂ SLR(1) ⊂ LALR(1) ⊂ LR(1)'],
    [0.6, 'כל LL(1) הוא LR(1)'],
    [0.75, 'דקדוק ambiguous אינו LR(k) לשום k'],
  ],
  (ctx, t) => {
    const ring = (label: string, w: number, h: number, color: string, at: number) => {
      const k = span(t, at, at + 0.1);
      if (k <= 0) return;
      ctx.save();
      ctx.globalAlpha = k;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(480 - (w * k) / 2, 370 - h * k, w * k, h * k, 30);
      ctx.stroke();
      ctx.restore();
      text(ctx, label, 480, 370 - h * k + 22, {color, size: 20, alpha: k});
    };
    ring('LR(0)', 200, 80, C.blue, 0.18);
    ring('SLR(1)', 340, 140, C.green, 0.3);
    ring('LALR(1)', 480, 200, C.amber, 0.42);
    ring('LR(1)', 620, 260, C.violet, 0.54);
    ring('Unambiguous CFG', 780, 330, C.dim, 0.66);
    box(ctx, 860, 30, 'ambiguous ✗', {w: 170, color: C.red, alpha: span(t, 0.76, 0.82)});
  },
  ['דקדוק עובר ב־LALR(1) בלי קונפליקטים. מה נובע בוודאות?', ['הוא גם SLR(1)', 'הוא גם LR(1)', 'הוא גם LR(0)'], 1, 'LALR(1) מוכל ב־LR(1). ההכלה בכיוון ההפוך לא מובטחת.'],
);

const bison = scene(
  'Bison: קדימות ואסוציאטיביות',
  34,
  [
    [0, 'בדקדוק E→E+E | E*E | num יש קונפליקטים, כי הוא דו משמעי.'],
    [0.25, 'ראינו E + E, והבא בתור *. לכווץ עכשיו, או לעשות shift?'],
    [0.45, 'אם ל־* קדימות גבוהה יותר, עושים shift, והכפל מחושב קודם.'],
    [0.7, 'ב־E - E ואחריו עוד מינוס, אסוציאטיביות שמאלית אומרת reduce.'],
  ],
  [
    [0.1, 'Bison מייצר מנתח LALR(1)'],
    [0.45, "%left '+' '-'  ואחריו  %left '*' '/': שורה מאוחרת = קדימות גבוהה"],
    [0.7, '%left: באותה קדימות מעדיפים reduce. %right: מעדיפים shift'],
  ],
  (ctx, t) => {
    code(ctx, 24, 24, ["%left '+' '-'", "%left '*' '/'", '%%', "e: e '+' e", " | e '*' e", ' | NUM ;'], {
      w: 230, active: t > 0.45 && t < 0.68 ? 1 : t >= 0.68 ? 0 : -1,
    });
    const second = t >= 0.68;
    const toks = second ? ['8', '-', '3', '-', '2'] : ['2', '+', '3', '*', '4'];
    toks.forEach((tok, i) => box(ctx, 390 + i * 100, 340, tok, {w: 60, color: i === 3 ? C.amber : C.blue}));
    const k = second ? span(t, 0.76, 0.86) : span(t, 0.48, 0.6);
    const join = (label: string, a: number, b: number, y: number, p: number, ya = y + 90, yb = y + 90) => {
      const x = (a + b) / 2;
      line(ctx, [a, ya - 20], [x, y + 20], {k: p});
      line(ctx, [b, yb - 20], [x, y + 20], {k: p});
      box(ctx, x, y, label, {w: 80, color: C.violet, alpha: p});
    };
    if (second) {
      join('8-3', 390, 590, 250, k);
      join('(8-3)-2', 490, 790, 160, span(t, 0.88, 0.96), 250, 340);
      text(ctx, 'reduce ✓', 690, 90, {color: C.green, size: 22, alpha: k});
    } else {
      join('3*4', 590, 790, 250, k);
      join('2+(3*4)', 390, 690, 160, span(t, 0.6, 0.66), 340, 250);
      text(ctx, t > 0.45 ? 'shift *  ✓' : 'shift or reduce ?', 690, 90, {color: t > 0.45 ? C.green : C.amber, size: 22, alpha: span(t, 0.25, 0.3)});
    }
  },
  ["מוגדר %right '^'. איך ינותח 2^3^2?", ['(2^3)^2', '2^(3^2)', 'שגיאת תחביר'], 1, 'באסוציאטיביות ימנית מעדיפים shift, ולכן הזוג הימני מכווץ ראשון.'],
);

export const LESSONS: RoomLessons = {
  '04-lr-parsing.lr0-closure-goto': [bottomUp, items, build, tables, conflicts],
  '04-lr-parsing.slr-tables-and-trace': [slr, slrRun, errorRun],
  '04-lr-parsing.lr1-lalr-hierarchy': [slrFails, lr1, lalr, hierarchy, bison],
};
