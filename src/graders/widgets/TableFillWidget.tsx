import {Ltr} from '../../components/Ltr';
import type {Challenge} from '../../content/types';
import type {DataflowSubmission} from '../index';

function parseCsvList(raw: string): string[] {
  return raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function ParseTableWidget({
  challenge,
  value,
  onChange,
  wrongKeys = [],
  disabled = false,
}: {
  challenge: Challenge;
  value: Record<string, string[]>;
  onChange: (next: Record<string, string[]>) => void;
  wrongKeys?: string[];
  disabled?: boolean;
}) {
  if (challenge.grading.engine !== 'parse_table_exact') return null;
  const {rows, columns, table_kind} = challenge.grading;

  return (
    <div dir="rtl" className="space-y-3">
      <div className="text-xs text-ink-muted">
        מלאו את טבלת <Ltr>{table_kind}</Ltr>. למספר ערכים בתא (למשל קונפליקט) הפרידו בפסיק (<Ltr>2, 3</Ltr>). תא ריק נשאר ריק.
      </div>
      <div className="overflow-x-auto rounded-xl border border-line-strong bg-surface">
        <table dir="ltr" className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-surface-subtle">
              <th className="border border-line px-3 py-2 text-left font-mono font-bold text-ink">
                #
              </th>
              {columns.map((col) => (
                <th
                  key={col}
                  className="border border-line px-3 py-2 text-center font-mono font-bold text-ink"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row}>
                <th className="border border-line bg-surface-subtle/60 px-3 py-2 text-left font-mono font-bold text-ink">
                  {row}
                </th>
                {columns.map((col) => {
                  const key = `${row}::${col}`;
                  const cellVal = (value[key] ?? []).join(', ');
                  const isWrong = wrongKeys.includes(key);
                  return (
                    <td
                      key={col}
                      className={`border p-1 ${isWrong ? 'border-danger bg-danger-soft/60' : 'border-line'}`}
                    >
                      <input
                        type="text"
                        disabled={disabled}
                        defaultValue={cellVal}
                        key={`${challenge.id}-${key}-${disabled ? 'd' : 'e'}`}
                        onBlur={(e) => {
                          onChange({...value, [key]: parseCsvList(e.target.value)});
                        }}
                        onChange={(e) => {
                          onChange({...value, [key]: parseCsvList(e.target.value)});
                        }}
                        aria-label={`תא ${row}, ${col}`}
                        dir="ltr"
                        className="w-full min-w-[68px] rounded bg-transparent px-2 py-1.5 text-center font-mono text-xs text-ink focus:bg-white focus:outline-2 focus:outline-accent"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DataflowTableWidget({
  challenge,
  value,
  onChange,
  wrongKeys = [],
  disabled = false,
}: {
  challenge: Challenge;
  value: DataflowSubmission;
  onChange: (next: DataflowSubmission) => void;
  wrongKeys?: string[];
  disabled?: boolean;
}) {
  if (challenge.grading.engine !== 'dataflow_fixpoint_exact') return null;
  const blocks = Array.from(
    new Set([
      ...Object.keys(challenge.grading.expected_in),
      ...Object.keys(challenge.grading.expected_out),
    ]),
  );

  return (
    <div dir="rtl" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span>
          ניתוח <Ltr>{challenge.grading.analysis}</Ltr> ({challenge.grading.direction}). הפרידו פריטים בפסיק; קבוצה ריקה נשארת ריקה.
        </span>
        <label className="inline-flex items-center gap-2 font-semibold text-ink">
          <span>מספר איטרציות:</span>
          <input
            type="number"
            min={1}
            max={20}
            disabled={disabled}
            value={value.iterations}
            onChange={(e) =>
              onChange({...value, iterations: Math.max(1, Number(e.target.value) || 1)})
            }
            dir="ltr"
            className="w-16 rounded-lg border border-line-strong bg-surface px-2 py-1 text-center font-mono text-xs text-ink"
          />
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line-strong bg-surface">
        <table dir="ltr" className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-surface-subtle">
              <th className="border border-line px-3 py-2 text-left font-mono font-bold text-ink">
                Block
              </th>
              <th className="border border-line px-3 py-2 text-left font-mono font-bold text-ink">
                IN
              </th>
              <th className="border border-line px-3 py-2 text-left font-mono font-bold text-ink">
                OUT
              </th>
            </tr>
          </thead>
          <tbody>
            {blocks.map((b) => {
              const wrongIn = wrongKeys.includes(`${b}::IN`);
              const wrongOut = wrongKeys.includes(`${b}::OUT`);
              return (
                <tr key={b}>
                  <th className="border border-line bg-surface-subtle/60 px-3 py-2 text-left font-mono font-bold text-ink">
                    {b}
                  </th>
                  <td
                    className={`border p-1.5 ${wrongIn ? 'border-danger bg-danger-soft/60' : 'border-line'}`}
                  >
                    <input
                      type="text"
                      disabled={disabled}
                      value={(value.in[b] ?? []).join(', ')}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          in: {...value.in, [b]: parseCsvList(e.target.value)},
                        })
                      }
                      aria-label={`IN עבור ${b}`}
                      placeholder="∅"
                      className="w-full rounded px-2 py-1 font-mono text-xs text-ink focus:bg-white focus:outline-2 focus:outline-accent"
                    />
                  </td>
                  <td
                    className={`border p-1.5 ${wrongOut ? 'border-danger bg-danger-soft/60' : 'border-line'}`}
                  >
                    <input
                      type="text"
                      disabled={disabled}
                      value={(value.out[b] ?? []).join(', ')}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          out: {...value.out, [b]: parseCsvList(e.target.value)},
                        })
                      }
                      aria-label={`OUT עבור ${b}`}
                      placeholder="∅"
                      className="w-full rounded px-2 py-1 font-mono text-xs text-ink focus:bg-white focus:outline-2 focus:outline-accent"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
