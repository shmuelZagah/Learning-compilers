import {CheckCircle2, GitBranch, Layers, XCircle} from 'lucide-react';
import {Ltr} from '../../components/Ltr';
import type {StepsLevel} from '../../content/types';

function computeReachable(
  nodes: string[],
  edges: [string, string][],
  roots: string[],
): Set<string> {
  const adj = new Map<string, string[]>();
  for (const n of nodes) adj.set(n, []);
  for (const [u, v] of edges) {
    adj.get(u)?.push(v);
  }
  const visited = new Set<string>();
  const queue = [...roots];
  for (const r of roots) visited.add(r);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const next of adj.get(cur) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return visited;
}

export function StepsVisualPanel({
  level,
  stepIndex,
  totalSteps,
  completed,
}: {
  level: StepsLevel;
  stepIndex: number;
  totalSteps: number;
  completed: boolean;
}) {
  const progress = completed ? 1 : totalSteps > 0 ? (stepIndex + 1) / totalSteps : 1;
  const hasAny = Boolean(
    level.dfa ||
      level.graph ||
      (level.blocks && level.blocks.length > 0) ||
      level.result !== undefined ||
      level.accepted !== undefined ||
      level.state_count !== undefined ||
      level.lr1_states !== undefined ||
      level.lalr_states !== undefined,
  );
  if (!hasAny) return null;

  return (
    <div className="space-y-3">
      {/* Live DFA construction diagram */}
      {level.dfa && (() => {
        const {states, accepting, transitions} = level.dfa;
        const visibleCount = completed
          ? states.length
          : Math.max(1, Math.min(states.length, Math.ceil(progress * states.length)));
        const width = 520;
        const height = 165;
        const spacing = states.length > 1 ? (width - 140) / (states.length - 1) : 0;
        const pos = states.map((_, i) => ({
          x: states.length === 1 ? width / 2 : 70 + i * spacing,
          y: 86,
        }));

        return (
          <section
            aria-label="תרשים DFA הנבנה בשלבים"
            className="rounded-xl border border-line-strong bg-surface p-3.5"
          >
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                <GitBranch className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>תרשים <Ltr>DFA</Ltr> חי</span>
              </span>
              <span className="font-mono text-[11px] text-ink-soft tabular-nums">
                {visibleCount}/{states.length} מצבים
              </span>
            </div>
            <svg
              viewBox={`0 0 ${width} ${height}`}
              direction="ltr"
              className="h-auto w-full rounded-lg border border-line bg-slate-50"
            >
              <defs>
                <marker id="dfa-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
                </marker>
              </defs>

              {/* Edges */}
              {transitions.map(([from, sym, to], idx) => {
                if (to === null || from >= visibleCount || to >= visibleCount) return null;
                const p1 = pos[from]!;
                const p2 = pos[to]!;
                if (from === to) {
                  return (
                    <g key={idx}>
                      <path
                        d={`M ${p1.x - 10} ${p1.y - 24} C ${p1.x - 28} ${p1.y - 68}, ${p1.x + 28} ${p1.y - 68}, ${p1.x + 10} ${p1.y - 24}`}
                        fill="none"
                        stroke="#475569"
                        strokeWidth="1.6"
                        markerEnd="url(#dfa-arrow)"
                      />
                      <text x={p1.x} y={p1.y - 54} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1d4ed8">
                        {sym}
                      </text>
                    </g>
                  );
                }
                const bend = from < to ? -18 : 26;
                const mx = (p1.x + p2.x) / 2;
                const my = (p1.y + p2.y) / 2 + bend;
                return (
                  <g key={idx}>
                    <path
                      d={`M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}`}
                      fill="none"
                      stroke="#475569"
                      strokeWidth="1.6"
                      markerEnd="url(#dfa-arrow)"
                    />
                    <rect x={mx - 8} y={my - 9} width={16} height={15} rx={3} fill="#f8fafc" />
                    <text x={mx} y={my + 2} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1d4ed8">
                      {sym}
                    </text>
                  </g>
                );
              })}

              {/* Start arrow */}
              <line x1={18} y1={86} x2={pos[0]!.x - 28} y2={86} stroke="#0f172a" strokeWidth="2" markerEnd="url(#dfa-arrow)" />

              {/* States */}
              {states.map((label, i) => {
                const p = pos[i]!;
                const isAccept = accepting.includes(i);
                const visible = i < visibleCount;
                return (
                  <g key={i} opacity={visible ? 1 : 0.22}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={24}
                      fill={visible ? (isAccept ? '#ecfdf5' : '#ffffff') : '#e2e8f0'}
                      stroke={visible ? (isAccept ? '#047857' : '#1d4ed8') : '#94a3b8'}
                      strokeWidth="2.2"
                    />
                    {isAccept && (
                      <circle cx={p.x} cy={p.y} r={19} fill="none" stroke="#047857" strokeWidth="1.4" />
                    )}
                    <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a" fontFamily="monospace">
                      D{i}
                    </text>
                    <text x={p.x} y={p.y + 41} textAnchor="middle" fontSize="9.5" fill="#475569" fontFamily="monospace">
                      {label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </section>
        );
      })()}

      {/* Heap / GC object graph (swept unreachable objects fade out progressively) */}
      {level.graph && (() => {
        const {nodes, edges, roots} = level.graph;
        const reachable = computeReachable(nodes, edges, roots);
        const fadeUnreachable = completed || stepIndex >= Math.floor(totalSteps / 2);
        const width = 500;
        const height = 210;
        const cx = width / 2;
        const cy = height / 2;
        const rx = 175;
        const ry = 70;
        const coords = new Map<string, {x: number; y: number}>();
        nodes.forEach((n, i) => {
          const angle = (Math.PI * 2 * i) / Math.max(1, nodes.length) - Math.PI / 2;
          coords.set(n, {x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle)});
        });

        return (
          <section
            aria-label="גרף זיכרון ועצמים (Heap)"
            className="rounded-xl border border-line-strong bg-surface p-3.5"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-ink">
                גרף אובייקטים (<Ltr>Heap</Ltr>) · שורשים: <Ltr>{roots.join(', ')}</Ltr>
              </span>
              {fadeUnreachable && (
                <span className="text-[11px] font-medium text-ink-soft">
                  עצמים דהויים = לא נגישים (מועמדים ל־<Ltr>Sweep</Ltr>)
                </span>
              )}
            </div>
            <svg viewBox={`0 0 ${width} ${height}`} direction="ltr" className="h-auto w-full rounded-lg border border-line bg-slate-50">
              <defs>
                <marker id="heap-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748b" />
                </marker>
              </defs>
              {edges.map(([u, v], idx) => {
                const p1 = coords.get(u);
                const p2 = coords.get(v);
                if (!p1 || !p2) return null;
                const faded = fadeUnreachable && (!reachable.has(u) || !reachable.has(v));
                if (u === v) {
                  return (
                    <path
                      key={idx}
                      d={`M ${p1.x - 10} ${p1.y - 18} C ${p1.x - 26} ${p1.y - 48}, ${p1.x + 26} ${p1.y - 48}, ${p1.x + 10} ${p1.y - 18}`}
                      fill="none"
                      stroke="#64748b"
                      strokeWidth="1.6"
                      opacity={faded ? 0.25 : 0.9}
                      markerEnd="url(#heap-arrow)"
                    />
                  );
                }
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const len = Math.hypot(dx, dy) || 1;
                const x2 = p2.x - (dx / len) * 22;
                const y2 = p2.y - (dy / len) * 22;
                return (
                  <line
                    key={idx}
                    x1={p1.x}
                    y1={p1.y}
                    x2={x2}
                    y2={y2}
                    stroke="#64748b"
                    strokeWidth="1.6"
                    opacity={faded ? 0.22 : 0.9}
                    markerEnd="url(#heap-arrow)"
                  />
                );
              })}
              {nodes.map((n) => {
                const p = coords.get(n)!;
                const isRoot = roots.includes(n);
                const isReach = reachable.has(n);
                const faded = fadeUnreachable && !isReach;
                return (
                  <g key={n} opacity={faded ? 0.28 : 1}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={20}
                      fill={isRoot ? '#dbeafe' : faded ? '#fee2e2' : '#ffffff'}
                      stroke={isRoot ? '#1d4ed8' : faded ? '#b91c1c' : '#047857'}
                      strokeWidth={isRoot ? 2.8 : 2}
                    />
                    <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a" fontFamily="monospace">
                      {n}
                    </text>
                    {isRoot && (
                      <text x={p.x} y={p.y - 25} textAnchor="middle" fontSize="9" fontWeight="700" fill="#1d4ed8">
                        ROOT
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </section>
        );
      })()}

      {/* Control-Flow Graph (Basic Blocks + Edges) */}
      {level.blocks && level.blocks.length > 0 && (() => {
        const blocks = level.blocks;
        const edges = level.cfg_edges ?? [];
        const visibleCount = completed
          ? blocks.length
          : Math.max(1, Math.min(blocks.length, Math.ceil(progress * blocks.length)));
        const cols = Math.min(4, blocks.length);
        const rows = Math.ceil(blocks.length / cols);
        const width = 520;
        const height = Math.max(120, rows * 82 + 24);
        const cellW = (width - 40) / cols;
        const coords = new Map<string, {x: number; y: number}>();
        blocks.forEach(([id], i) => {
          const r = Math.floor(i / cols);
          const c = i % cols;
          coords.set(id, {x: 20 + c * cellW + cellW / 2, y: 46 + r * 82});
        });

        return (
          <section aria-label="גרף זרימת בקרה (CFG)" className="rounded-xl border border-line-strong bg-surface p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                <Layers className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>גרף זרימת בקרה (<Ltr>CFG</Ltr>)</span>
              </span>
              <span className="font-mono text-[11px] text-ink-soft tabular-nums">
                {visibleCount}/{blocks.length} בלוקים
              </span>
            </div>
            <svg viewBox={`0 0 ${width} ${height}`} direction="ltr" className="h-auto w-full rounded-lg border border-line bg-slate-50">
              <defs>
                <marker id="cfg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
                </marker>
              </defs>
              {edges.map(([u, v], idx) => {
                const p1 = coords.get(u);
                const p2 = coords.get(v);
                if (!p1 || !p2) return null;
                const uIdx = blocks.findIndex((b) => b[0] === u);
                const vIdx = blocks.findIndex((b) => b[0] === v);
                if (uIdx >= visibleCount || vIdx >= visibleCount) return null;
                return (
                  <line
                    key={idx}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="#64748b"
                    strokeWidth="1.6"
                    markerEnd="url(#cfg-arrow)"
                  />
                );
              })}
              {blocks.map(([id, startLine, endLine], i) => {
                const p = coords.get(id)!;
                const visible = i < visibleCount;
                return (
                  <g key={id} opacity={visible ? 1 : 0.2}>
                    <rect
                      x={p.x - 42}
                      y={p.y - 20}
                      width={84}
                      height={40}
                      rx={8}
                      fill={visible ? '#eff6ff' : '#e2e8f0'}
                      stroke={visible ? '#1d4ed8' : '#94a3b8'}
                      strokeWidth="1.8"
                    />
                    <text x={p.x} y={p.y - 3} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a" fontFamily="monospace">
                      {id}
                    </text>
                    <text x={p.x} y={p.y + 12} textAnchor="middle" fontSize="9.5" fill="#475569" fontFamily="monospace">
                      L{startLine}–L{endLine}
                    </text>
                  </g>
                );
              })}
            </svg>
          </section>
        );
      })()}

      {/* LR automaton metrics summary */}
      {(level.state_count !== undefined || level.lr1_states !== undefined || level.lalr_states !== undefined) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-subtle/60 px-4 py-2.5 text-xs">
          {level.state_count !== undefined && (
            <span className="font-medium text-ink">
              מצבי <Ltr>LR(0)</Ltr>: <Ltr className="font-bold text-accent">{String(level.state_count)}</Ltr>
            </span>
          )}
          {level.lr1_states !== undefined && (
            <span className="font-medium text-ink">
              מצבי <Ltr>LR(1)</Ltr>: <Ltr className="font-bold text-accent">{String(level.lr1_states)}</Ltr>
            </span>
          )}
          {level.lalr_states !== undefined && (
            <span className="font-medium text-ink">
              מצבי <Ltr>LALR(1)</Ltr>: <Ltr className="font-bold text-ok">{String(level.lalr_states)}</Ltr>
            </span>
          )}
          {completed && level.lalr_conflict !== undefined && (
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                level.lalr_conflict ? 'bg-danger-soft text-danger' : 'bg-ok-soft text-ok'
              }`}
            >
              {level.lalr_conflict ? 'זוהה קונפליקט LALR' : 'ללא קונפליקט LALR'}
            </span>
          )}
        </div>
      )}

      {/* Parsed AST result & PDA accept/reject badge revealed on completion */}
      {completed && level.result !== undefined && (
        <div className="rounded-xl border border-ok/35 bg-ok-soft p-3.5 text-sm">
          <div className="mb-1 text-xs font-bold text-ok">תוצאת ה־AST הסופית:</div>
          <Ltr block className="border-ok/30 bg-white font-bold text-ink">
            {level.result}
          </Ltr>
        </div>
      )}

      {completed && level.accepted !== undefined && (
        <div
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold ${
            level.accepted
              ? 'border-ok/35 bg-ok-soft text-ok'
              : 'border-danger/35 bg-danger-soft text-danger'
          }`}
        >
          {level.accepted ? (
            <>
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>הקלט התקבל (<Ltr>ACCEPTED</Ltr>)</span>
            </>
          ) : (
            <>
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>הקלט נדחה (<Ltr>REJECTED</Ltr>)</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
