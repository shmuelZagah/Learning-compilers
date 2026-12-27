import {useState} from 'react';
import {ChevronDown, ChevronUp, Lightbulb, BookOpenCheck} from 'lucide-react';
import type {Challenge} from '../content/types';
import type {ChallengeAttempt} from '../state/saveStore';
import {BiDiTextView} from './BiDiTextView';
import {Ltr} from './Ltr';

const TIER_LABELS: Record<Challenge['tier'], string> = {
  basic: 'בסיסי',
  edge_case: 'מקרה קצה',
  trap: 'מלכודת',
  exam_level: 'רמת מבחן',
};

export function ChallengeCard({
  challenge,
  attempt,
}: {
  challenge: Challenge;
  attempt?: ChallengeAttempt;
}) {
  const [showHints, setShowHints] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  return (
    <article className="rounded-xl border border-line bg-surface p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
          <span
            className={
              challenge.tier === 'trap'
                ? 'font-semibold text-warn'
                : challenge.tier === 'exam_level'
                  ? 'font-semibold text-accent'
                  : 'font-medium text-ink-muted'
            }
          >
            {TIER_LABELS[challenge.tier]}
          </span>
          <span aria-hidden="true">·</span>
          <Ltr>{challenge.interaction_type}</Ltr>
          <span aria-hidden="true">·</span>
          <Ltr>{challenge.grading.engine}</Ltr>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{challenge.xp_reward} XP</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{challenge.estimated_minutes} דק׳</span>
        </div>
        <Ltr className="text-[11px] text-ink-soft">{challenge.id}</Ltr>
      </div>

      <BiDiTextView value={challenge.prompt} />

      {challenge.given_artifact_ltr && <Ltr block>{challenge.given_artifact_ltr}</Ltr>}

      {challenge.options && challenge.options.length > 0 && (
        <ul className="space-y-2 border-t border-line pt-3">
          {challenge.options.map((opt) => (
            <li
              key={opt.id}
              className="flex items-start gap-3 rounded-lg border border-line bg-surface-subtle/40 px-3.5 py-2.5 text-sm"
            >
              <Ltr chip className="mt-0.5 shrink-0 font-semibold">
                {opt.id}
              </Ltr>
              <div className="min-w-0 flex-1">
                <BiDiTextView value={opt.label} showTerms={false} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {attempt && (
        <p className="text-xs text-ink-muted tabular-nums">
          ניסיונות: {attempt.attempts} · ציון מיטבי: {attempt.bestScore}% ·{' '}
          {attempt.passed ? 'עבר' : 'טרם עבר'}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3">
        {challenge.hints.length > 0 && (
          <button
            type="button"
            onClick={() => setShowHints((prev) => !prev)}
            aria-expanded={showHints}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Lightbulb className="h-3.5 w-3.5 text-warn" aria-hidden="true" />
            <span>רמזים ({challenge.hints.length})</span>
            {showHints ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        )}

        {challenge.solution_walkthrough.length > 0 && (
          <button
            type="button"
            onClick={() => setShowSolution((prev) => !prev)}
            aria-expanded={showSolution}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <BookOpenCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>מהלך פתרון ({challenge.solution_walkthrough.length})</span>
            {showSolution ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {showHints && (
        <div className="space-y-2 rounded-lg border border-warn/25 bg-warn-soft/50 p-3.5">
          {challenge.hints.map((hint, idx) => (
            <div key={idx} className="space-y-1">
              <span className="text-xs font-semibold text-warn tabular-nums">רמז {idx + 1}</span>
              <BiDiTextView value={hint} showTerms={false} />
            </div>
          ))}
        </div>
      )}

      {showSolution && (
        <div className="space-y-3 rounded-lg border border-accent/25 bg-accent-soft/40 p-3.5">
          {challenge.solution_walkthrough.map((step, idx) => (
            <div key={idx} className="space-y-1">
              <span className="text-xs font-semibold text-accent tabular-nums">
                שלב {idx + 1}
              </span>
              <BiDiTextView value={step} />
            </div>
          ))}
        </div>
      )}

      {(challenge.linked_concepts.length > 0 || challenge.linked_traps.length > 0) && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {challenge.linked_concepts.map((c) => (
            <Ltr key={c} chip className="text-[11px] text-ink-soft">
              {c}
            </Ltr>
          ))}
          {challenge.linked_traps.map((t) => (
            <Ltr key={t} chip className="border-warn/30 bg-warn-soft/40 text-[11px] text-warn">
              {t}
            </Ltr>
          ))}
        </div>
      )}
    </article>
  );
}
