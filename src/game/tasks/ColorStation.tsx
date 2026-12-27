import {useEffect, useMemo, useState} from 'react';
import {AlertCircle, CheckCircle2, Palette, RotateCcw} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {ColorLevel} from '../../content/types';
import {gradeColoring} from './engine';
import type {StationProps} from './RouterStation';

const REGISTER_PALETTE = [
  {name: 'R0', fill: '#dbeafe', stroke: '#1d4ed8', text: '#1e3a8a', swatch: 'bg-blue-600'},
  {name: 'R1', fill: '#dcfce7', stroke: '#047857', text: '#064e3b', swatch: 'bg-emerald-600'},
  {name: 'R2', fill: '#fef3c7', stroke: '#b45309', text: '#78350f', swatch: 'bg-amber-600'},
  {name: 'R3', fill: '#fce7f3', stroke: '#be185d', text: '#831843', swatch: 'bg-pink-600'},
  {name: 'R4', fill: '#ede9fe', stroke: '#6d28d9', text: '#4c1d95', swatch: 'bg-violet-600'},
  {name: 'R5', fill: '#e0f2fe', stroke: '#0369a1', text: '#0c4a6e', swatch: 'bg-sky-700'},
];

export function ColorStation({
  level,
  onMistake,
  onComplete,
}: StationProps<ColorLevel>) {
  const [selectedColor, setSelectedColor] = useState(0);
  const [coloring, setColoring] = useState<Record<string, number | undefined>>({});
  const [conflicts, setConflicts] = useState<[string, string][]>([]);
  const [uncolored, setUncolored] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ok: boolean; text: string} | null>(null);

  const palette = useMemo(
    () =>
      Array.from({length: level.k}, (_, i) =>
        REGISTER_PALETTE[i] ?? {
          name: `R${i}`,
          fill: '#e2e8f0',
          stroke: '#334155',
          text: '#0f172a',
          swatch: 'bg-slate-600',
        },
      ),
    [level.k],
  );

  // Keyboard shortcuts 1..k switch active register color
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < level.k) {
          e.preventDefault();
          setSelectedColor(idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [level.k]);

  const nodeCoords = useMemo(() => {
    const cx = 220;
    const cy = 155;
    const r = 108;
    const map = new Map<string, {x: number; y: number}>();
    level.nodes.forEach((n, i) => {
      const angle = (Math.PI * 2 * i) / Math.max(1, level.nodes.length) - Math.PI / 2;
      map.set(n, {x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle)});
    });
    return map;
  }, [level.nodes]);

  const paintNode = (node: string) => {
    setColoring((prev) => ({
      ...prev,
      [node]: prev[node] === selectedColor ? undefined : selectedColor,
    }));
    setConflicts([]);
    setUncolored([]);
    setFeedback(null);
  };

  const handleCheck = () => {
    const res = gradeColoring(level, coloring);
    if (res.ok) {
      setConflicts([]);
      setUncolored([]);
      setFeedback({
        ok: true,
        text: `מעולה! זו צביעה חוקית ב־${level.k} רגיסטרים ללא אף התנגשות.`,
      });
      onComplete();
    } else {
      setConflicts(res.conflictEdges);
      setUncolored(res.uncoloredNodes);
      const msg = res.whyHe ?? 'הצביעה אינה חוקית.';
      setFeedback({ok: false, text: msg});
      onMistake(msg);
    }
  };

  const handleReset = () => {
    setColoring({});
    setConflicts([]);
    setUncolored([]);
    setFeedback(null);
  };

  const isConflictEdge = (a: string, b: string) =>
    conflicts.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

  return (
    <div dir="rtl" className="space-y-4">
      {/* Register color selector */}
      <section aria-label="בחירת רגיסטר (צבע)" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-strong bg-surface-subtle/60 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
            <Palette className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>בחרו רגיסטר ({level.k} צבעים):</span>
          </span>
          <div dir="ltr" className="flex flex-wrap items-center gap-2">
          {palette.map((reg, idx) => {
            const active = selectedColor === idx;
            return (
              <button
                key={reg.name}
                type="button"
                onClick={() => setSelectedColor(idx)}
                aria-pressed={active}
                aria-label={`רגיסטר ${reg.name} (מקש ${idx + 1})`}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border-2 px-3 py-1.5 text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  active
                    ? 'scale-[1.03] border-slate-900 bg-white shadow-sm'
                    : 'border-line-strong bg-surface hover:border-slate-400'
                }`}
              >
                <span className={`h-3.5 w-3.5 rounded-full ${reg.swatch}`} aria-hidden="true" />
                <Ltr>{reg.name}</Ltr>
              </button>
            );
          })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface-subtle"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>נקה צביעה</span>
        </button>
      </section>

      {/* Two-column layout: Code listing + Interference graph */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Code listing beside the graph */}
        <section aria-label="קוד המקור ו־live-out" className="space-y-3 rounded-xl border border-line-strong bg-surface p-3.5 lg:col-span-2">
          <h4 className="text-xs font-bold text-ink">בלוק הקוד:</h4>
          {level.code && (
            <Ltr block className="border-line bg-slate-50 text-[13px] leading-6">
              {level.code.map((line, i) => `${i + 1}: ${line}`).join('\n')}
            </Ltr>
          )}
          {level.live_out && level.live_out.length > 0 && (
            <div className="space-y-1.5 text-xs">
              <span className="font-semibold text-ink-soft">משתנים חיים ביציאה (<Ltr>live-out</Ltr>):</span>
              <div className="flex flex-wrap gap-1.5">
                {level.live_out.map((v) => (
                  <Ltr key={v} chip className="font-bold text-accent">
                    {v}
                  </Ltr>
                ))}
              </div>
            </div>
          )}

          {/* Accessible button list of nodes so keyboard users can paint effortlessly */}
          <div className="space-y-1.5 pt-2 border-t border-line">
            <span className="text-[11px] font-semibold text-ink-soft">
              או צבעו ישירות מהרשימה:
            </span>
            <div dir="ltr" className="flex flex-wrap gap-1.5">
              {level.nodes.map((node) => {
                const c = coloring[node];
                const reg = c !== undefined ? palette[c] : null;
                return (
                  <button
                    key={node}
                    type="button"
                    onClick={() => paintNode(node)}
                    aria-label={`צבע צומת ${node} ב־${palette[selectedColor]?.name}${reg ? ` (נוכחי: ${reg.name})` : ' (לא צבוע)'}`}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    style={
                      reg
                        ? {backgroundColor: reg.fill, borderColor: reg.stroke, color: reg.text}
                        : {backgroundColor: '#ffffff', borderColor: '#cbd5e1', color: '#0f172a'}
                    }
                  >
                    <span>{node}</span>
                    {reg && <span className="text-[10px] opacity-80">({reg.name})</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Interactive SVG Interference Graph */}
        <section aria-label="גרף התנגשויות (Interference Graph)" className="flex items-center justify-center rounded-xl border border-line-strong bg-surface p-2.5 lg:col-span-3">
          <div dir="ltr" className="w-full">
          <svg
            viewBox="0 0 440 310"
            className="mx-auto h-auto max-h-[280px] w-full rounded-lg border border-line bg-slate-50"
          >
            {/* Edges */}
            {level.edges.map(([a, b], idx) => {
              const p1 = nodeCoords.get(a);
              const p2 = nodeCoords.get(b);
              if (!p1 || !p2) return null;
              const conflict = isConflictEdge(a, b);
              return (
                <line
                  key={`${a}-${b}-${idx}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={conflict ? '#b91c1c' : '#64748b'}
                  strokeWidth={conflict ? 4 : 2}
                  strokeDasharray={conflict ? '6 3' : undefined}
                />
              );
            })}

            {/* Nodes */}
            {level.nodes.map((node) => {
              const p = nodeCoords.get(node)!;
              const c = coloring[node];
              const reg = c !== undefined ? palette[c] : null;
              const isMissing = uncolored.includes(node);
              return (
                <g
                  key={node}
                  onClick={() => paintNode(node)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`צומת ${node}${reg ? ` צבוע ב־${reg.name}` : ' לא צבוע'}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      paintNode(node);
                    }
                  }}
                >
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={25}
                    fill={reg ? reg.fill : '#ffffff'}
                    stroke={isMissing ? '#b91c1c' : reg ? reg.stroke : '#334155'}
                    strokeWidth={isMissing ? 3.2 : 2.4}
                  />
                  <text
                    x={p.x}
                    y={reg ? p.y - 2 : p.y + 5}
                    textAnchor="middle"
                    fontSize="13"
                    fontWeight="700"
                    fill={reg ? reg.text : '#0f172a'}
                    fontFamily="monospace"
                  >
                    {node}
                  </text>
                  {reg && (
                    <text
                      x={p.x}
                      y={p.y + 13}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="700"
                      fill={reg.text}
                      fontFamily="monospace"
                    >
                      {reg.name}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          </div>
        </section>
      </div>

      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.ok
              ? 'border-ok/35 bg-ok-soft text-ok'
              : 'border-danger/35 bg-danger-soft text-danger'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <div className="leading-relaxed">
            <IsolatedProse text={feedback.text} />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handleCheck}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        <span>בדוק צביעה</span>
      </button>
    </div>
  );
}
