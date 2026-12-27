import {useState} from 'react';
import {AlertCircle, CheckCircle2, RotateCcw} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {SlotsLevel} from '../../content/types';
import {gradeSlots, isFixedSlotLine} from './engine';
import type {StationProps} from './RouterStation';
import {ShowPanels} from './ShowPanels';

export function SlotsStation({
  level,
  onMistake,
  onComplete,
}: StationProps<SlotsLevel>) {
  const [selections, setSelections] = useState<Record<number, string>>({});
  const [wrongMap, setWrongMap] = useState<Record<number, string>>({});
  const [feedback, setFeedback] = useState<{ok: boolean; text: string} | null>(null);

  const handleSelect = (idx: number, value: string) => {
    setSelections((prev) => ({...prev, [idx]: value}));
    setWrongMap((prev) => {
      if (!(idx in prev)) return prev;
      const next = {...prev};
      delete next[idx];
      return next;
    });
    setFeedback(null);
  };

  const handleCheck = () => {
    const res = gradeSlots(level, selections);
    if (res.ok) {
      setWrongMap({});
      setFeedback({ok: true, text: `מצוין! כל ${res.totalSlots} השדות בקוד מדויקים.`});
      onComplete();
    } else {
      setWrongMap(res.feedbackByIndex);
      const msg = `${res.correctCount}/${res.totalSlots} שורות נכונות. בדקו את השורות המסומנות באדום.`;
      setFeedback({ok: false, text: msg});
      onMistake(res.whyHe ?? msg);
    }
  };

  const handleReset = () => {
    setSelections({});
    setWrongMap({});
    setFeedback(null);
  };

  return (
    <div dir="rtl" className="space-y-4">
      <ShowPanels show={level.show} />

      <section aria-label="עורך קוד והשלמת שורות" className="space-y-3 rounded-xl border border-line-strong bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-ink">בחרו את ההשלמה הנכונה בכל שורה פתוחה:</span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface-subtle"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>אפס בחירות</span>
          </button>
        </div>

        <div className="space-y-2.5 rounded-xl border border-slate-300 bg-slate-50 p-3.5">
          {level.lines.map((line, idx) => {
            if (isFixedSlotLine(line)) {
              return (
                <div
                  key={idx}
                  dir="ltr"
                  className="flex items-center gap-3 rounded-lg px-2 py-1 font-mono text-sm text-slate-700"
                >
                  <span className="w-5 text-right text-[11px] text-slate-400 tabular-nums">
                    {idx + 1}
                  </span>
                  <Ltr className="whitespace-pre-wrap">{line.fixed}</Ltr>
                </div>
              );
            }

            const chosen = selections[idx] ?? '';
            const errMsg = wrongMap[idx];
            const hasErr = Boolean(errMsg);

            return (
              <div
                key={idx}
                className={`space-y-1.5 rounded-lg border p-2.5 ${
                  hasErr
                    ? 'border-danger bg-danger-soft/70'
                    : chosen
                      ? 'border-accent/35 bg-white'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div dir="ltr" className="flex flex-wrap items-center gap-2.5 font-mono text-sm">
                  <span className="w-5 text-right text-[11px] text-slate-400 tabular-nums">
                    {idx + 1}
                  </span>
                  <Ltr className="font-bold text-slate-900 whitespace-pre-wrap">
                    {line.prefix}
                  </Ltr>
                  <select
                    value={chosen}
                    onChange={(e) => handleSelect(idx, e.target.value)}
                    aria-label={`השלמה לשורה ${idx + 1}: ${line.prefix}`}
                    dir={chosen ? 'ltr' : 'rtl'}
                    className={`min-w-[160px] flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none ${
                      chosen ? 'font-mono' : 'font-sans'
                    } ${
                      hasErr
                        ? 'border-danger bg-white text-danger focus:border-danger'
                        : 'border-line-strong bg-surface text-ink focus:border-accent'
                    }`}
                  >
                    <option value="">בחר אפשרות</option>
                    {line.options.map((opt) => (
                      <option key={opt} value={opt} dir="ltr">
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                {hasErr && (
                  <p className="pr-7 text-xs font-medium text-danger leading-relaxed">
                    <IsolatedProse text={errMsg} />
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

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
        <span>בדוק קוד</span>
      </button>
    </div>
  );
}
