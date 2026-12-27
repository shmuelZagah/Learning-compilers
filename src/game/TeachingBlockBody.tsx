import {ArrowLeft, ArrowRight, FileText} from 'lucide-react';
import {IsolatedProse} from '../components/BiDiTextView';
import {Ltr} from '../components/Ltr';
import type {SlideRef, TeachingBlock} from '../content/types';
import {extractTermContextHe, getTeachingBlockKindLabelHe} from './terminalUtils';
import {TermChipWithTooltip} from './TermChipWithTooltip';

export function TeachingBlockBody({
  block,
  stepIndex,
  onStepChange,
  onOpenSlideRef,
}: {
  block: TeachingBlock;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onOpenSlideRef: (ref: SlideRef) => void;
}) {
  const steps = block.worked_steps ?? [];
  const hasSteps = steps.length > 0;
  const clampedStep = hasSteps ? Math.max(0, Math.min(steps.length - 1, stepIndex)) : 0;
  const activeStep = hasSteps ? steps[clampedStep] : null;
  const kindLabel = getTeachingBlockKindLabelHe(block.kind);

  const kindAccent =
    block.kind === 'trap_alert'
      ? 'border-danger/30 bg-danger-soft text-danger'
      : block.kind === 'formal_definition'
        ? 'border-accent/30 bg-accent-soft text-accent'
        : block.kind === 'worked_example' || block.kind === 'algorithm_stepper'
          ? 'border-ok/30 bg-ok-soft text-ok'
          : 'border-warn/30 bg-warn-soft text-warn';

  return (
    <article
      dir="rtl"
      data-teaching-block-id={block.id}
      className="space-y-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
    >
      {/* Block header */}
      <header className="space-y-1.5 border-b border-line pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${kindAccent}`}
          >
            {kindLabel}
          </span>
          <Ltr className="text-[11px] text-ink-soft">{block.id}</Ltr>
        </div>

        <h3 className="text-xl font-bold leading-snug text-ink sm:text-2xl">
          <IsolatedProse text={block.title_he} enTerms={block.content.en_terms} />
        </h3>

        <p className="text-xs text-ink-soft">
          <Ltr>{block.title_en}</Ltr>
        </p>
      </header>

      {/* Main Hebrew narrative + optional LTR code/grammar block */}
      <div className="space-y-3">
        <p className="text-[15px] leading-7 text-ink">
          <IsolatedProse text={block.content.he} enTerms={block.content.en_terms} />
        </p>
        {block.content.ltr_block && <Ltr block>{block.content.ltr_block}</Ltr>}
      </div>

      {/* Interactive en_terms chips with hover/focus Hebrew context */}
      {block.content.en_terms.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-ink-soft">
            מונחים מרכזיים (רחף או התמקד להצגת הקשר עברי):
          </span>
          <div className="flex flex-wrap items-center gap-1.5" aria-label="מונחים באנגלית">
            {block.content.en_terms.map((term, idx) => (
              <TermChipWithTooltip
                key={`${term}-${idx}`}
                term={term}
                contextHe={extractTermContextHe(term, block.content.he)}
                blockTitleHe={block.title_he}
              />
            ))}
          </div>
        </div>
      )}

      {/* Formal English definition box (LTR monospace) */}
      {block.en_definition_box && (
        <section className="space-y-1.5" aria-label="הגדרה פורמלית באנגלית">
          <span className="text-xs font-semibold text-accent">הגדרה פורמלית</span>
          <Ltr block className="border-accent/30 bg-accent-soft/40 text-[13px] leading-relaxed">
            {block.en_definition_box}
          </Ltr>
        </section>
      )}

      {/* Worked example interactive stepper */}
      {hasSteps && activeStep && (
        <section
          aria-label="דוגמה פתורה שלב אחר שלב"
          className="space-y-3 rounded-xl border border-line-strong bg-surface-subtle/60 p-3.5 sm:p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-ink">
              שלב {clampedStep + 1} מתוך {steps.length}
            </span>
            <div className="flex items-center gap-1.5" role="group" aria-label="ניווט בין שלבי הדוגמה">
              {steps.map((s, idx) => (
                <button
                  key={s.step_num}
                  type="button"
                  onClick={() => onStepChange(idx)}
                  aria-label={`עבור לשלב ${idx + 1}`}
                  aria-current={idx === clampedStep ? 'step' : undefined}
                  className={`h-2.5 w-6 cursor-pointer rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    idx === clampedStep
                      ? 'bg-accent'
                      : idx < clampedStep
                        ? 'bg-ok/70'
                        : 'bg-line-strong'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* LTR state panel */}
          <Ltr block className="border-slate-300 bg-white text-[13px] leading-relaxed shadow-2xs">
            {activeStep.state_ltr}
          </Ltr>

          {/* RTL explanation */}
          <div className="rounded-lg border border-line bg-surface p-3.5 text-sm leading-relaxed text-ink">
            <IsolatedProse
              text={activeStep.explanation.he}
              enTerms={activeStep.explanation.en_terms}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={clampedStep <= 0}
              onClick={() => onStepChange(clampedStep - 1)}
              aria-label="שלב קודם בדוגמה"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>שלב קודם</span>
            </button>

            <button
              type="button"
              disabled={clampedStep >= steps.length - 1}
              onClick={() => onStepChange(clampedStep + 1)}
              aria-label="שלב הבא בדוגמה"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span>{clampedStep >= steps.length - 1 ? 'הגעת לשלב האחרון' : 'שלב הבא'}</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Slide reference badges */}
      {block.slide_refs.length > 0 && (
        <footer className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <span className="text-xs font-medium text-ink-soft">שקפים רלוונטיים:</span>
          {block.slide_refs.map((ref, idx) => (
            <button
              key={`${ref.file}-${idx}-${ref.pdf_pages.join(',')}`}
              type="button"
              onClick={() => onOpenSlideRef(ref)}
              aria-label={`פתח את ${ref.file} בעמוד ${ref.pdf_pages[0] ?? 1}`}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft/60 px-2.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <Ltr>{ref.file}</Ltr>
              <span className="inline-flex items-center gap-1 tabular-nums text-[11px] text-ink-muted">
                <span>עמ׳</span>
                <Ltr>{ref.pdf_pages.join(', ')}</Ltr>
              </span>
            </button>
          ))}
        </footer>
      )}
    </article>
  );
}
