/**
 * Animation kit for lesson scenes. A scene is a pure function of its progress t (0..1)
 * drawn into a fixed W x H canvas, so the wall screen and the full-screen player match.
 */
export const W = 960;
export const H = 400;

export const C = {
  bg: '#061022',
  panel: '#0f1d36',
  text: '#f8fafc',
  dim: '#64748b',
  blue: '#38bdf8',
  amber: '#f59e0b',
  green: '#34d399',
  red: '#f87171',
  violet: '#a78bfa',
  pink: '#f472b6',
} as const;

export type Pt = [number, number];
export type Ctx = CanvasRenderingContext2D;

export interface Checkpoint {
  questionHe: string;
  /** 2-4 options; exactly one is correct */
  options: string[];
  correct: number;
  explainHe: string;
}

export interface MotionScene {
  titleHe: string;
  durationSec: number;
  /** Narration, one short sentence at a time; `at` is the scene progress where it starts */
  captions: {at: number; he: string}[];
  /** Rules that appear on the board beside the screen as the scene progresses */
  rules: {at: number; he: string}[];
  /** Asked when the scene ends: predict / apply what was just shown */
  checkpoint?: Checkpoint;
  draw: (ctx: Ctx, t: number) => void;
}

export type RoomLessons = Record<string, MotionScene[]>;

export const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Eased 0..1 progress of the window [a, b] inside scene time t. */
export const span = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mixPt = (a: Pt, b: Pt, k: number): Pt => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
/** Index of the step (0..n-1) active at progress t when [a, b] is split into n equal steps; -1 before a. */
export const stepAt = (t: number, n: number, a = 0, b = 1) =>
  t < a ? -1 : Math.min(n - 1, Math.floor(((t - a) / (b - a)) * n));
export const shake = (t: number, on = true) => (on ? Math.sin(t * 420) * 5 : 0);

const HEBREW = /[\u0590-\u05FF]/;

export interface TextOpts {
  color?: string;
  size?: number;
  alpha?: number;
  align?: 'center' | 'left' | 'right';
  /** Shrinks the font so the text fits this width */
  maxWidth?: number;
}

/** Draws text; direction and font follow the content (Hebrew vs code). */
export function text(ctx: Ctx, s: string, x: number, y: number, o: TextOpts = {}) {
  const alpha = o.alpha ?? 1;
  if (alpha <= 0.01) return;
  const rtl = HEBREW.test(s);
  let size = o.size ?? 20;
  const font = () =>
    rtl ? `700 ${size}px "Heebo", system-ui, sans-serif` : `700 ${size}px "JetBrains Mono", monospace`;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = o.align ?? 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = o.color ?? C.text;
  ctx.font = font();
  while (o.maxWidth && size > 9 && ctx.measureText(s).width > o.maxWidth) {
    size -= 1;
    ctx.font = font();
  }
  ctx.fillText(s, x, y);
  ctx.restore();
}

export interface BoxOpts {
  w?: number;
  h?: number;
  color?: string;
  fill?: string;
  alpha?: number;
  size?: number;
  glow?: boolean;
}

/** Rounded labelled box centred on (x, y). */
export function box(ctx: Ctx, x: number, y: number, label: string, o: BoxOpts = {}) {
  const {w = 110, h = 42, color = C.blue, alpha = 1} = o;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (o.glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
  }
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, Math.min(10, h / 3));
  ctx.fillStyle = o.fill ?? C.panel;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.shadowBlur = 0;
  text(ctx, label, x, y, {size: o.size ?? 18, maxWidth: w - 12});
  ctx.restore();
}

/** Line from a to b that grows as k goes 0..1, optionally with an arrow head and a label. */
export function line(
  ctx: Ctx,
  a: Pt,
  b: Pt,
  o: {k?: number; color?: string; width?: number; arrow?: boolean; label?: string; bend?: number; dashed?: boolean} = {},
) {
  const k = o.k ?? 1;
  if (k <= 0) return;
  const color = o.color ?? C.dim;
  const bend = o.bend ?? 0;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const mid: Pt = [
    (a[0] + b[0]) / 2 - ((b[1] - a[1]) / len) * bend,
    (a[1] + b[1]) / 2 + ((b[0] - a[0]) / len) * bend,
  ];
  const at = (u: number): Pt => mixPt(mixPt(a, mid, u), mixPt(mid, b, u), u);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = o.width ?? 2.5;
  if (o.dashed) ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  for (let i = 1; i <= 24; i++) {
    const p = at((k * i) / 24);
    ctx.lineTo(p[0], p[1]);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  if (o.arrow && k > 0.1) {
    const tip = at(k);
    const back = at(Math.max(0, k - 0.05));
    const ang = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
    ctx.beginPath();
    ctx.moveTo(tip[0], tip[1]);
    ctx.lineTo(tip[0] - 12 * Math.cos(ang - 0.45), tip[1] - 12 * Math.sin(ang - 0.45));
    ctx.lineTo(tip[0] - 12 * Math.cos(ang + 0.45), tip[1] - 12 * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (o.label && k > 0.6) {
    const p = at(0.5);
    text(ctx, o.label, p[0], p[1] - 13, {color, size: 16});
  }
}

/** A dot travelling along a path of points; k goes 0..1 over the whole path. */
export function pulse(ctx: Ctx, path: Pt[], k: number, color: string = C.amber, label?: string) {
  if (path.length < 2) return;
  const u = clamp(k) * (path.length - 1);
  const i = Math.min(path.length - 2, Math.floor(u));
  const [x, y] = mixPt(path[i]!, path[i + 1]!, u - i);
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (label) text(ctx, label, x, y - 22, {color, size: 17});
}

/** Automaton state circle; accepting states get a double ring. */
export function state(
  ctx: Ctx,
  [x, y]: Pt,
  label: string,
  o: {active?: boolean; accept?: boolean; color?: string; alpha?: number; r?: number} = {},
) {
  const {r = 26, alpha = 1} = o;
  if (alpha <= 0.01) return;
  const color = o.active ? C.amber : (o.color ?? C.blue);
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (o.active) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
  }
  ctx.fillStyle = o.active ? '#3b2a06' : C.panel;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (o.accept) {
    ctx.beginPath();
    ctx.arc(x, y, r - 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  text(ctx, label, x, y, {size: 17, maxWidth: r * 1.7});
  ctx.restore();
}

/** Grid with its top-left corner at (x, y). The first row is drawn as a header. */
export function table(
  ctx: Ctx,
  x: number,
  y: number,
  rows: string[][],
  o: {
    colW?: number | number[];
    rowH?: number;
    size?: number;
    alpha?: number;
    /** Return a color to highlight a cell */
    mark?: (row: number, col: number) => string | undefined;
    /** Return false to leave a cell empty for now */
    show?: (row: number, col: number) => boolean;
  } = {},
) {
  const {rowH = 34, size = 16, alpha = 1} = o;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  rows.forEach((row, r) => {
    let cx = x;
    row.forEach((cell, c) => {
      const w = Array.isArray(o.colW) ? (o.colW[c] ?? 90) : (o.colW ?? 90);
      const hl = o.mark?.(r, c);
      ctx.fillStyle = hl ? `${hl}40` : r === 0 ? '#1e3a5f' : C.panel;
      ctx.fillRect(cx, y + r * rowH, w, rowH);
      ctx.strokeStyle = hl ?? '#334155';
      ctx.lineWidth = hl ? 2.5 : 1;
      ctx.strokeRect(cx, y + r * rowH, w, rowH);
      if (o.show?.(r, c) ?? true) {
        text(ctx, cell, cx + w / 2, y + r * rowH + rowH / 2, {size, maxWidth: w - 8});
      }
      cx += w;
    });
  });
  ctx.restore();
}

/** Stack drawn bottom-up with its base centred at (x, bottomY); the last item is the top. */
export function stack(
  ctx: Ctx,
  x: number,
  bottomY: number,
  items: {label: string; color?: string; alpha?: number; dy?: number}[],
  o: {w?: number; h?: number; title?: string} = {},
) {
  const {w = 130, h = 34} = o;
  items.forEach((it, i) => {
    box(ctx, x, bottomY - h / 2 - i * (h + 3) + (it.dy ?? 0), it.label, {
      w, h, color: it.color ?? C.blue, alpha: it.alpha, size: 16,
    });
  });
  if (o.title) text(ctx, o.title, x, bottomY + 16, {color: C.dim, size: 15});
}

/** Code listing with its top-left corner at (x, y); lines are left-to-right. */
export function code(
  ctx: Ctx,
  x: number,
  y: number,
  lines: string[],
  o: {w?: number; lineH?: number; size?: number; active?: number; color?: string; alpha?: number; show?: number} = {},
) {
  const {w = 300, lineH = 26, size = 16, alpha = 1, show = lines.length} = o;
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = '#020a18';
  ctx.beginPath();
  ctx.roundRect(x, y, w, lines.length * lineH + 14, 8);
  ctx.fill();
  lines.slice(0, show).forEach((l, i) => {
    const cy = y + 7 + i * lineH + lineH / 2;
    if (i === o.active) {
      ctx.fillStyle = `${o.color ?? C.amber}40`;
      ctx.fillRect(x + 4, cy - lineH / 2, w - 8, lineH);
    }
    // indentation is kept by shifting, since canvas trims nothing but measures spaces
    text(ctx, l, x + 14, cy, {size, align: 'left', maxWidth: w - 24});
  });
  ctx.restore();
}

export interface TreeNode {
  label: string;
  children?: TreeNode[];
  /** Progress at which the node appears (default 0) */
  at?: number;
  color?: string;
  /** Small annotation under the node, e.g. a synthesized type, shown from noteAt */
  note?: string;
  noteAt?: number;
}

/** Tidy tree inside the given rectangle; nodes and edges pop in at their `at` time. */
export function tree(
  ctx: Ctx,
  root: TreeNode,
  rect: {x: number; y: number; w: number; h: number},
  t: number,
  o: {nodeW?: number; nodeH?: number; size?: number} = {},
) {
  const {nodeW = 62, nodeH = 32, size = 16} = o;
  const leaves = (n: TreeNode): number => (n.children?.length ? n.children.reduce((s, c) => s + leaves(c), 0) : 1);
  const depth = (n: TreeNode): number => 1 + Math.max(0, ...(n.children ?? []).map(depth));
  const unit = rect.w / leaves(root);
  const levelH = depth(root) > 1 ? (rect.h - nodeH) / (depth(root) - 1) : 0;
  const walk = (n: TreeNode, left: number, level: number, parent?: Pt) => {
    const pos: Pt = [rect.x + left + (leaves(n) * unit) / 2, rect.y + nodeH / 2 + level * levelH];
    const k = span(t, n.at ?? 0, (n.at ?? 0) + 0.06);
    if (parent) line(ctx, parent, pos, {k});
    let childLeft = left;
    for (const c of n.children ?? []) {
      walk(c, childLeft, level + 1, pos);
      childLeft += leaves(c) * unit;
    }
    const p = parent ? mixPt(parent, pos, k) : pos;
    box(ctx, p[0], p[1], n.label, {w: nodeW, h: nodeH, color: n.color ?? C.blue, alpha: k, size});
    if (n.note && n.noteAt !== undefined) {
      text(ctx, n.note, p[0], p[1] + nodeH / 2 + 11, {color: C.green, size: 14, alpha: span(t, n.noteAt, n.noteAt + 0.05)});
    }
  };
  walk(root, 0, 0);
}
