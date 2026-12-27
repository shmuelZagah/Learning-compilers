import {Ltr} from '../../components/Ltr';
import type {Challenge} from '../../content/types';

export function StackFrameEditorWidget({
  challenge,
  value,
  onChange,
  wrongKeys = [],
  disabled = false,
}: {
  challenge: Challenge;
  value: Record<string, number>;
  onChange: (next: Record<string, number>) => void;
  wrongKeys?: string[];
  disabled?: boolean;
}) {
  if (challenge.grading.engine !== 'stack_frame_layout_exact') return null;
  const {word_size_bytes, growth_direction, expected_offsets} = challenge.grading;
  const slots = Object.keys(expected_offsets);

  const sortedByOffset = [...slots].sort((a, b) => (value[b] ?? 0) - (value[a] ?? 0));

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-subtle/60 px-3.5 py-2 text-xs text-ink-muted">
        <span>
          גודל מילה: <Ltr className="font-bold text-ink">{word_size_bytes} bytes</Ltr>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          כיוון גדילה: <Ltr className="font-bold text-ink">{growth_direction}</Ltr>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          היסט יחסית אל <Ltr className="font-bold text-ink">fp (0)</Ltr>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Editable offset inputs */}
        <div className="space-y-2">
          {slots.map((slot) => {
            const isWrong = wrongKeys.includes(slot);
            const raw = value[slot];
            return (
              <label
                key={slot}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs ${
                  isWrong
                    ? 'border-danger bg-danger-soft/60'
                    : 'border-line-strong bg-surface'
                }`}
              >
                <Ltr className="font-bold text-ink">{slot}</Ltr>
                <div className="flex items-center gap-1.5">
                  <Ltr className="text-[11px] text-ink-soft">fp +</Ltr>
                  <input
                    type="number"
                    step={word_size_bytes}
                    disabled={disabled}
                    value={raw === undefined ? '' : raw}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === '' || v === '-') {
                        const next = {...value};
                        delete next[slot];
                        onChange(next);
                      } else {
                        onChange({...value, [slot]: Number(v)});
                      }
                    }}
                    dir="ltr"
                    aria-label={`offset עבור ${slot}`}
                    className="w-20 rounded-lg border border-line-strong bg-white px-2 py-1 text-center font-mono text-xs font-bold text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </label>
            );
          })}
        </div>

        {/* Visual stack diagram sorted high address -> low address */}
        <div className="rounded-xl border border-line-strong bg-slate-50 p-3">
          <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-ink-soft">
            <span>תצוגת מחסנית (כתובות גבוהות למעלה)</span>
            <Ltr>↓ {growth_direction}</Ltr>
          </div>
          <div dir="ltr" className="space-y-1">
            {sortedByOffset.map((slot) => {
              const offset = value[slot];
              const isFp = offset === 0;
              const isWrong = wrongKeys.includes(slot);
              return (
                <div
                  key={slot}
                  className={`flex items-center justify-between rounded-lg border px-3 py-1.5 font-mono text-xs ${
                    isWrong
                      ? 'border-danger bg-danger-soft text-danger'
                      : isFp
                        ? 'border-accent bg-accent-soft font-bold text-accent'
                        : 'border-line-strong bg-white text-ink'
                  }`}
                >
                  <span>{slot}</span>
                  <span>
                    {offset === undefined
                      ? '?'
                      : `${offset >= 0 ? '+' : ''}${offset}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
