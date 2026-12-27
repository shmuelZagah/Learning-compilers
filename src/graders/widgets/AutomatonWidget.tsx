import {useState} from 'react';
import {Plus, Trash2} from 'lucide-react';
import {Ltr} from '../../components/Ltr';
import type {Challenge} from '../../content/types';
import type {DfaSubmission, LrAutomatonSubmission} from '../index';

export function DfaBuilderWidget({
  challenge,
  value,
  onChange,
  disabled = false,
}: {
  challenge: Challenge;
  value: DfaSubmission;
  onChange: (next: DfaSubmission) => void;
  disabled?: boolean;
}) {
  const [newStateName, setNewStateName] = useState('');
  const [testWord, setTestWord] = useState('');

  if (challenge.grading.engine !== 'dfa_regex_equiv') return null;
  const alphabet = challenge.grading.alphabet;

  const addState = () => {
    const clean = newStateName.trim() || `q${value.states.length}`;
    if (value.states.includes(clean)) return;
    const nextRow = Object.fromEntries(alphabet.map((a) => [a, clean]));
    onChange({
      ...value,
      states: [...value.states, clean],
      start_state: value.start_state || clean,
      transitions: {...value.transitions, [clean]: nextRow},
    });
    setNewStateName('');
  };

  const removeState = (state: string) => {
    if (value.states.length <= 1) return;
    const nextStates = value.states.filter((s) => s !== state);
    const nextTrans = {...value.transitions};
    delete nextTrans[state];
    for (const s of nextStates) {
      if (nextTrans[s]) {
        nextTrans[s] = Object.fromEntries(
          Object.entries(nextTrans[s]).map(([sym, dst]) => [
            sym,
            dst === state ? nextStates[0] : dst,
          ]),
        );
      }
    }
    onChange({
      states: nextStates,
      start_state: value.start_state === state ? nextStates[0] : value.start_state,
      accept_states: value.accept_states.filter((s) => s !== state),
      transitions: nextTrans,
    });
  };

  const toggleAccept = (state: string) => {
    onChange({
      ...value,
      accept_states: value.accept_states.includes(state)
        ? value.accept_states.filter((s) => s !== state)
        : [...value.accept_states, state],
    });
  };

  const setTransition = (from: string, sym: string, to: string) => {
    onChange({
      ...value,
      transitions: {
        ...value.transitions,
        [from]: {...(value.transitions[from] ?? {}), [sym]: to},
      },
    });
  };

  // Run test word on current user DFA for instant visual simulation
  let traceResult: {accepted: boolean; finalState: string} | null = null;
  if (value.start_state) {
    let cur = value.start_state;
    let ok = true;
    for (const ch of testWord) {
      const nxt = value.transitions[cur]?.[ch];
      if (!nxt) {
        ok = false;
        break;
      }
      cur = nxt;
    }
    traceResult = {accepted: ok && value.accept_states.includes(cur), finalState: cur};
  }

  // Circle positions for live SVG viewer
  const coords = new Map<string, {x: number; y: number}>();
  const count = Math.max(1, value.states.length);
  value.states.forEach((s, i) => {
    const x = 75 + (i * 290) / Math.max(1, count - 1 || 1);
    coords.set(s, {x: count === 1 ? 220 : x, y: 80});
  });

  return (
    <div dir="rtl" className="space-y-4">
      <div className="text-xs text-ink-muted">
        בנו <Ltr>DFA</Ltr> מעל <Ltr>Σ = {'{' + alphabet.join(', ') + '}'}</Ltr>
        {challenge.grading.must_be_minimal ? ' (חובה אוטומט מינימלי)' : ''}.
      </div>

      {/* Live DFA SVG preview */}
      <div dir="ltr" className="overflow-x-auto rounded-xl border border-line bg-slate-50 p-3">
        <svg viewBox="0 0 440 155" className="mx-auto h-auto max-h-[155px] w-full">
          <defs>
            <marker id="dfa-arrow-w" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#475569" />
            </marker>
          </defs>
          {value.states.map((from) =>
            alphabet.map((sym, si) => {
              const to = value.transitions[from]?.[sym];
              const p1 = coords.get(from);
              const p2 = to ? coords.get(to) : null;
              if (!p1 || !p2) return null;
              if (from === to) {
                const lx = p1.x + (si === 0 ? -12 : 12);
                return (
                  <g key={`${from}-${sym}`}>
                    <path
                      d={`M ${p1.x - 10} ${p1.y - 22} C ${p1.x - 24} ${p1.y - 60}, ${p1.x + 24} ${p1.y - 60}, ${p1.x + 10} ${p1.y - 22}`}
                      fill="none"
                      stroke="#64748b"
                      strokeWidth={1.6}
                      markerEnd="url(#dfa-arrow-w)"
                    />
                    <text x={lx} y={p1.y - 52} textAnchor="middle" fontSize="11" fontFamily="monospace" fontWeight="700" fill="#1d4ed8">
                      {sym}
                    </text>
                  </g>
                );
              }
              const curve = p2.x > p1.x ? -22 : 28;
              const mx = (p1.x + p2.x) / 2;
              const my = (p1.y + p2.y) / 2 + curve;
              return (
                <g key={`${from}-${sym}`}>
                  <path
                    d={`M ${p1.x} ${p1.y} Q ${mx} ${my} ${p2.x} ${p2.y}`}
                    fill="none"
                    stroke="#64748b"
                    strokeWidth={1.6}
                    markerEnd="url(#dfa-arrow-w)"
                  />
                  <text x={mx} y={my + (curve < 0 ? -4 : 12)} textAnchor="middle" fontSize="11" fontFamily="monospace" fontWeight="700" fill="#1d4ed8">
                    {sym}
                  </text>
                </g>
              );
            }),
          )}

          {value.states.map((s) => {
            const p = coords.get(s)!;
            const isStart = s === value.start_state;
            const isAccept = value.accept_states.includes(s);
            return (
              <g key={s}>
                {isStart && (
                  <line x1={p.x - 42} y1={p.y} x2={p.x - 26} y2={p.y} stroke="#0f172a" strokeWidth={2} markerEnd="url(#dfa-arrow-w)" />
                )}
                <circle cx={p.x} cy={p.y} r={24} fill={isAccept ? '#dcfce7' : '#ffffff'} stroke={isAccept ? '#047857' : '#334155'} strokeWidth={2.2} />
                {isAccept && <circle cx={p.x} cy={p.y} r={19} fill="none" stroke="#047857" strokeWidth={1.4} />}
                <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="11" fontFamily="monospace" fontWeight="700" fill="#0f172a">
                  {s}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Add state controls */}
      {!disabled && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newStateName}
            onChange={(e) => setNewStateName(e.target.value)}
            dir="ltr"
            placeholder="שם מצב חדש (למשל q_dead)"
            className="rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 font-mono text-xs text-ink"
          />
          <button
            type="button"
            onClick={addState}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>הוסף מצב</span>
          </button>
        </div>
      )}

      {/* Transition table editor */}
      <div className="overflow-x-auto rounded-xl border border-line-strong bg-surface">
        <table dir="ltr" className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-surface-subtle">
              <th className="border border-line px-2 py-2 font-mono">State</th>
              <th className="border border-line px-2 py-2 font-mono">Start</th>
              <th className="border border-line px-2 py-2 font-mono">Accept</th>
              {alphabet.map((sym) => (
                <th key={sym} className="border border-line px-2 py-2 font-mono">
                  δ(·, {sym})
                </th>
              ))}
              {!disabled && <th className="border border-line px-2 py-2" />}
            </tr>
          </thead>
          <tbody>
            {value.states.map((s) => (
              <tr key={s}>
                <td className="border border-line px-2 py-1.5 font-mono font-bold text-ink">{s}</td>
                <td className="border border-line px-2 py-1.5 text-center">
                  <input
                    type="radio"
                    disabled={disabled}
                    checked={value.start_state === s}
                    onChange={() => onChange({...value, start_state: s})}
                    aria-label={`הגדר ${s} כמצב התחלה`}
                  />
                </td>
                <td className="border border-line px-2 py-1.5 text-center">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={value.accept_states.includes(s)}
                    onChange={() => toggleAccept(s)}
                    aria-label={`הגדר ${s} כמצב מקבל`}
                  />
                </td>
                {alphabet.map((sym) => (
                  <td key={sym} className="border border-line px-1.5 py-1 text-center">
                    <select
                      disabled={disabled}
                      value={value.transitions[s]?.[sym] ?? ''}
                      onChange={(e) => setTransition(s, sym, e.target.value)}
                      className="rounded border border-line-strong bg-surface px-1.5 py-1 font-mono text-xs"
                    >
                      <option value="">—</option>
                      {value.states.map((dst) => (
                        <option key={dst} value={dst}>
                          {dst}
                        </option>
                      ))}
                    </select>
                  </td>
                ))}
                {!disabled && (
                  <td className="border border-line px-1.5 text-center">
                    <button
                      type="button"
                      disabled={value.states.length <= 1}
                      onClick={() => removeState(s)}
                      aria-label={`הסר מצב ${s}`}
                      className="cursor-pointer rounded p-1 text-ink-soft hover:bg-danger-soft hover:text-danger disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Live string tester */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-subtle/60 p-3 text-xs">
        <span className="font-semibold text-ink">בדיקת מחרוזת מהירה:</span>
        <input
          type="text"
          value={testWord}
          onChange={(e) => setTestWord(e.target.value)}
          dir="ltr"
          placeholder="aabbb"
          className="w-32 rounded-lg border border-line-strong bg-surface px-2.5 py-1 font-mono text-xs"
        />
        {traceResult && (
          <span className={traceResult.accepted ? 'font-bold text-ok' : 'font-bold text-danger'}>
            {traceResult.accepted ? 'מתקבל' : 'נדחה'} (מצב סופי: <Ltr>{traceResult.finalState}</Ltr>)
          </span>
        )}
      </div>
    </div>
  );
}

export function LrAutomatonWidget({
  challenge,
  value,
  onChange,
  disabled = false,
}: {
  challenge: Challenge;
  value: LrAutomatonSubmission;
  onChange: (next: LrAutomatonSubmission) => void;
  disabled?: boolean;
}) {
  const [sym, setSym] = useState('');
  const [kind, setKind] = useState('shift-reduce');

  if (challenge.grading.engine !== 'lr_automaton_equiv') return null;

  const addConflict = () => {
    const clean = sym.trim();
    if (!clean) return;
    onChange({
      ...value,
      conflicts: [...value.conflicts, {symbol: clean, kind}],
    });
    setSym('');
  };

  return (
    <div dir="rtl" className="space-y-4">
      {/* Augmented grammar viewer */}
      <section className="space-y-1.5 rounded-xl border border-line bg-surface-subtle/60 p-3.5">
        <div className="text-xs font-bold text-ink">
          דקדוק מורחב (<Ltr>{challenge.grading.mode}</Ltr>):
        </div>
        <Ltr block className="border-line bg-surface text-xs leading-6">
          {challenge.grading.augmented_grammar.join('\n')}
        </Ltr>
      </section>

      <label className="flex flex-wrap items-center gap-3 rounded-xl border border-line-strong bg-surface p-3.5 text-xs">
        <span className="font-bold text-ink">
          מספר המצבים הקנוניים באוטומט <Ltr>{challenge.grading.mode}</Ltr>:
        </span>
        <input
          type="number"
          min={1}
          max={40}
          disabled={disabled}
          value={value.stateCount || ''}
          onChange={(e) => onChange({...value, stateCount: Number(e.target.value) || 0})}
          dir="ltr"
          className="w-20 rounded-lg border border-line-strong bg-white px-2.5 py-1.5 text-center font-mono text-sm font-bold text-ink"
        />
      </label>

      <section className="space-y-2.5 rounded-xl border border-line-strong bg-surface p-3.5">
        <div className="text-xs font-bold text-ink">התנגשויות (Conflicts) — השאירו ריק אם אין:</div>
        {!disabled && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={sym}
              onChange={(e) => setSym(e.target.value)}
              dir="ltr"
              placeholder="symbol (e.g. =)"
              className="w-36 rounded-lg border border-line-strong bg-white px-2.5 py-1.5 font-mono text-xs"
            />
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              dir="ltr"
              className="rounded-lg border border-line-strong bg-white px-2.5 py-1.5 font-mono text-xs"
            >
              <option value="shift-reduce">shift-reduce</option>
              <option value="reduce-reduce">reduce-reduce</option>
            </select>
            <button
              type="button"
              onClick={addConflict}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>הוסף התנגשות</span>
            </button>
          </div>
        )}
        {value.conflicts.length === 0 ? (
          <div className="text-xs text-ink-soft">אין התנגשויות מדווחות (0).</div>
        ) : (
          <div dir="ltr" className="flex flex-wrap gap-2">
            {value.conflicts.map((c, i) => (
              <span
                key={`${c.symbol}-${c.kind}-${i}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-warn/40 bg-warn-soft px-2.5 py-1 font-mono text-xs font-semibold text-warn"
              >
                <span>
                  {c.symbol}: {c.kind}
                </span>
                {!disabled && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...value,
                        conflicts: value.conflicts.filter((_, idx) => idx !== i),
                      })
                    }
                    className="cursor-pointer rounded p-0.5 hover:bg-warn/20"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
