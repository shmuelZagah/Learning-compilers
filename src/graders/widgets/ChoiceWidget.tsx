import {useMemo} from 'react';
import {CheckCircle2, Circle, XCircle} from 'lucide-react';
import {BiDiTextView} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {Challenge} from '../../content/types';
import {shuffleItems} from '../index';

export function ChoiceWidget({
  challenge,
  value,
  onChange,
  shuffleSeed = 1,
  disabled = false,
  wrongOptionId,
  correctOptionId,
}: {
  challenge: Challenge;
  value: string;
  onChange: (optionId: string) => void;
  shuffleSeed?: number;
  disabled?: boolean;
  wrongOptionId?: string | null;
  correctOptionId?: string | null;
}) {
  const shuffledOptions = useMemo(
    () => shuffleItems(challenge.options ?? [], shuffleSeed),
    [challenge.options, shuffleSeed],
  );

  return (
    <div role="radiogroup" aria-label="אפשרויות תשובה" className="space-y-2.5">
      {shuffledOptions.map((opt, idx) => {
        const selected = value === opt.id;
        const isWrong = wrongOptionId === opt.id;
        const isCorrect = correctOptionId === opt.id;

        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(opt.id)}
            className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3 text-right transition-colors disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              isCorrect
                ? 'border-ok bg-ok-soft text-ink'
                : isWrong
                  ? 'border-danger bg-danger-soft text-ink'
                  : selected
                    ? 'border-accent bg-accent-soft/70 text-ink'
                    : 'border-line-strong bg-surface text-ink hover:border-accent/60 hover:bg-surface-subtle/60'
            }`}
          >
            <span className="mt-0.5 shrink-0">
              {isCorrect ? (
                <CheckCircle2 className="h-5 w-5 text-ok" aria-hidden="true" />
              ) : isWrong ? (
                <XCircle className="h-5 w-5 text-danger" aria-hidden="true" />
              ) : selected ? (
                <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-accent bg-accent text-white">
                  <span className="h-2 w-2 rounded-full bg-white" />
                </span>
              ) : (
                <Circle className="h-5 w-5 text-ink-soft" aria-hidden="true" />
              )}
            </span>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm leading-relaxed">
                  <BiDiTextView value={opt.label} showTerms={false} />
                </div>
                <Ltr className="shrink-0 rounded bg-surface-subtle px-1.5 py-0.5 text-[11px] font-bold text-ink-soft tabular-nums">
                  {idx + 1}
                </Ltr>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
