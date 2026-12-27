import {useCallback, useEffect, useState} from 'react';
import {AlertCircle, Check, CheckCircle2, Square} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {StepsLevel} from '../../content/types';
import {gradeStep} from './engine';
import type {StationProps} from './RouterStation';
import {ShowPanels} from './ShowPanels';
import {StepsVisualPanel} from './StepsVisualPanel';

export function StepsStation({
  level,
  onMistake,
  onComplete,
}: StationProps<StepsLevel>) {
  const [stepIdx, setStepIdx] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ok: boolean; text: string} | null>(null);
  const [completed, setCompleted] = useState(false);

  const activeStep = level.steps[stepIdx] ?? null;
  const isMulti = Boolean(activeStep?.multi);

  const submitAnswer = useCallback(
    (choices: string[]) => {
      if (!activeStep || completed) return;
      const res = gradeStep(activeStep, choices);
      if (res.ok) {
        const nextIdx = stepIdx + 1;
        setSelected([]);
        if (nextIdx >= level.steps.length) {
          setCompleted(true);
          setFeedback({ok: true, text: 'מצוין! כל שלבי המכונה הושלמו בהצלחה.'});
          onComplete();
        } else {
          setStepIdx(nextIdx);
          setFeedback({ok: true, text: `נכון! עברת לשלב ${nextIdx + 1} מתוך ${level.steps.length}.`});
        }
      } else {
        const msg = res.whyHe ?? 'בחירה שגויה — בדוק שוב את מצב המכונה.';
        setFeedback({ok: false, text: msg});
        onMistake(msg);
      }
    },
    [activeStep, completed, level.steps.length, onComplete, onMistake, stepIdx],
  );

  const toggleChoice = useCallback(
    (choice: string) => {
      if (!activeStep || completed) return;
      setFeedback(null);
      if (isMulti) {
        setSelected((prev) =>
          prev.includes(choice) ? prev.filter((c) => c !== choice) : [...prev, choice],
        );
      } else {
        setSelected([choice]);
      }
    },
    [activeStep, completed, isMulti],
  );

  // Keyboard shortcuts: 1-9 toggle/select choice, Enter submits
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (!activeStep || completed) return;
      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        const choice = activeStep.choices[idx];
        if (choice !== undefined) {
          e.preventDefault();
          toggleChoice(choice);
        }
      } else if (e.key === 'Enter' && (isMulti || selected.length > 0)) {
        e.preventDefault();
        submitAnswer(selected);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeStep, completed, isMulti, selected, submitAnswer, toggleChoice]);

  return (
    <div dir="rtl" className="space-y-4">
      {/* Progress strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-ink tabular-nums">
          {completed
            ? `הושלמו כל ${level.steps.length} השלבים`
            : `שלב ${stepIdx + 1} מתוך ${level.steps.length}`}
        </span>
        <div className="flex items-center gap-1" role="group" aria-label="התקדמות בשלבים">
          {level.steps.map((_, i) => (
            <span
              key={i}
              className={`h-2 w-5 rounded-full transition-colors ${
                completed || i < stepIdx
                  ? 'bg-ok'
                  : i === stepIdx
                    ? 'bg-accent'
                    : 'bg-line-strong'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Live growing visual diagram (DFA / Heap GC / CFG / LR metrics / Result) */}
      <StepsVisualPanel
        level={level}
        stepIndex={stepIdx}
        totalSteps={level.steps.length}
        completed={completed}
      />

      {activeStep && !completed && (
        <>
          {/* Current machine state panels */}
          <ShowPanels show={activeStep.show} />

          {/* Question & choices */}
          <section className="space-y-3 rounded-xl border border-line-strong bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="text-sm font-bold leading-relaxed text-ink sm:text-[15px]">
                <IsolatedProse text={activeStep.ask_he} />
              </p>
              <span className="rounded-md border border-accent/25 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                {isMulti ? 'בחירה מרובה (ייתכן גם ריק)' : 'בחירה יחידה'}
              </span>
            </div>

            <div
              role={isMulti ? 'group' : 'radiogroup'}
              aria-label={activeStep.ask_he}
              className="grid grid-cols-1 gap-2 sm:grid-cols-2"
            >
              {activeStep.choices.map((choice, idx) => {
                const isSelected = selected.includes(choice);
                return (
                  <button
                    key={`${choice}-${idx}`}
                    type="button"
                    role={isMulti ? 'checkbox' : 'radio'}
                    aria-checked={isSelected}
                    onClick={() => toggleChoice(choice)}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 text-right text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      isSelected
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line-strong bg-surface text-ink hover:border-accent/50 hover:bg-surface-subtle'
                    }`}
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-current text-[11px]">
                      {isMulti ? (
                        isSelected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Square className="h-3 w-3 opacity-30" aria-hidden="true" />
                      ) : (
                        <span className={`h-2.5 w-2.5 rounded-full ${isSelected ? 'bg-accent' : 'bg-transparent'}`} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1 break-words font-medium">
                      <IsolatedProse text={choice} />
                    </span>
                    <span className="font-mono text-[10px] text-ink-soft tabular-nums">{idx + 1}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-ink-soft">
                {isMulti
                  ? 'אפשר לאשר גם בחירה ריקה אם אין איברים מתאימים.'
                  : 'בחר תשובה אחת ולחץ אישור.'}
              </span>
              <button
                type="button"
                disabled={!isMulti && selected.length === 0}
                onClick={() => submitAnswer(selected)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>אישור שלב</span>
              </button>
            </div>
          </section>
        </>
      )}

      {/* Feedback banner */}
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
    </div>
  );
}
