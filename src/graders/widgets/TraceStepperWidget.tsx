import {useMemo, useState} from 'react';
import {Plus, RotateCcw, Trash2} from 'lucide-react';
import {Ltr} from '../../components/Ltr';
import type {Challenge} from '../../content/types';
import {parseAllowedActions, type TraceStepAnswer} from '../index';

export function TraceStepperWidget({
  challenge,
  value,
  onChange,
  wrongKeys = [],
  disabled = false,
}: {
  challenge: Challenge;
  value: TraceStepAnswer[];
  onChange: (next: TraceStepAnswer[]) => void;
  wrongKeys?: string[];
  disabled?: boolean;
}) {
  const allowedActions = useMemo(() => parseAllowedActions(challenge), [challenge]);
  const [draftStack, setDraftStack] = useState('');
  const [draftInput, setDraftInput] = useState('');
  const [draftAction, setDraftAction] = useState<string>('');

  const addStep = (actionOverride?: string) => {
    if (disabled) return;
    const chosenAction = actionOverride ?? draftAction;
    if (!chosenAction) return;
    onChange([...value, {stack: draftStack, input: draftInput, action: chosenAction}]);
    setDraftAction('');
  };

  const updateStep = (idx: number, patch: Partial<TraceStepAnswer>) => {
    if (disabled) return;
    onChange(value.map((s, i) => (i === idx ? {...s, ...patch} : s)));
  };

  const removeStep = (idx: number) => {
    if (disabled) return;
    onChange(value.filter((_, i) => i !== idx));
  };

  return (
    <div dir="rtl" className="space-y-4">
      {/* Closed button palette read strictly from allowed actions: */}
      {!disabled && (
        <section
          aria-label="פעולות מותרות להוספת צעד"
          className="space-y-3 rounded-xl border border-line-strong bg-surface-subtle/60 p-3.5"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="font-bold text-ink">
                <Ltr>stack</Ltr> (מצב מחסנית / שלב)
              </span>
              <input
                type="text"
                value={draftStack}
                onChange={(e) => setDraftStack(e.target.value)}
                dir="ltr"
                placeholder="stack..."
                className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-bold text-ink">
                <Ltr>input</Ltr> (קלט נותר / יעד)
              </span>
              <input
                type="text"
                value={draftInput}
                onChange={(e) => setDraftInput(e.target.value)}
                dir="ltr"
                placeholder="input..."
                className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 font-mono text-xs text-ink focus:border-accent focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-ink-soft">
              בחרו פעולה מהרשימה הסגורה כדי להוסיף צעד (לחיצה מוסיפה מיידית):
            </div>
            <div dir="ltr" className="flex flex-wrap gap-2">
              {allowedActions.map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => addStep(act)}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    draftAction === act
                      ? 'border-accent bg-accent text-white'
                      : 'border-line-strong bg-surface text-ink hover:border-accent hover:bg-accent-soft/60'
                  }`}
                >
                  <Plus className="h-3 w-3 opacity-70" aria-hidden="true" />
                  <span>{act}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Recorded trace table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-ink tabular-nums">צעדי מעקב ({value.length}):</span>
          {!disabled && value.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface-subtle"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>נקה צעדים</span>
            </button>
          )}
        </div>

        {value.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong bg-surface p-5 text-center text-xs text-ink-soft">
            עדיין לא נוספו צעדים. מלאו <Ltr>stack</Ltr> ו־<Ltr>input</Ltr> ולחצו על אחת הפעולות למעלה.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line-strong bg-surface">
            <table dir="ltr" className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-surface-subtle">
                  <th className="border border-line px-2 py-2 text-center font-mono">#</th>
                  <th className="border border-line px-2 py-2 text-left font-mono">stack</th>
                  <th className="border border-line px-2 py-2 text-left font-mono">input</th>
                  <th className="border border-line px-2 py-2 text-left font-mono">action</th>
                  {!disabled && <th className="border border-line px-2 py-2" />}
                </tr>
              </thead>
              <tbody>
                {value.map((step, idx) => {
                  const isWrong = wrongKeys.includes(`step-${idx + 1}`);
                  return (
                    <tr key={idx} className={isWrong ? 'bg-danger-soft/50' : ''}>
                      <td className="border border-line px-2 py-1.5 text-center font-mono tabular-nums text-ink-soft">
                        {idx + 1}
                      </td>
                      <td className="border border-line p-1">
                        <input
                          type="text"
                          disabled={disabled}
                          value={step.stack}
                          onChange={(e) => updateStep(idx, {stack: e.target.value})}
                          aria-label={`stack בצעד ${idx + 1}`}
                          className="w-full min-w-[90px] rounded px-2 py-1 font-mono text-xs text-ink focus:bg-white focus:outline-1 focus:outline-accent"
                        />
                      </td>
                      <td className="border border-line p-1">
                        <input
                          type="text"
                          disabled={disabled}
                          value={step.input}
                          onChange={(e) => updateStep(idx, {input: e.target.value})}
                          aria-label={`input בצעד ${idx + 1}`}
                          className="w-full min-w-[90px] rounded px-2 py-1 font-mono text-xs text-ink focus:bg-white focus:outline-1 focus:outline-accent"
                        />
                      </td>
                      <td className="border border-line p-1">
                        <select
                          disabled={disabled}
                          value={step.action}
                          onChange={(e) => updateStep(idx, {action: e.target.value})}
                          aria-label={`action בצעד ${idx + 1}`}
                          className="w-full min-w-[120px] rounded bg-surface px-2 py-1 font-mono text-xs font-semibold text-accent focus:outline-1 focus:outline-accent"
                        >
                          {allowedActions.map((act) => (
                            <option key={act} value={act}>
                              {act}
                            </option>
                          ))}
                        </select>
                      </td>
                      {!disabled && (
                        <td className="border border-line px-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => removeStep(idx)}
                            aria-label={`מחק צעד ${idx + 1}`}
                            className="cursor-pointer rounded p-1 text-ink-soft hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
