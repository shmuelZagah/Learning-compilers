import {IsolatedProse} from '../components/BiDiTextView';
import {Ltr} from '../components/Ltr';
import type {Floor} from '../content/types';

export function NarrativeOverlay({
  floor,
  onDismiss,
}: {
  floor: Floor;
  onDismiss: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="floor-narrative-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-line-strong bg-surface p-6 shadow-2xl sm:p-8">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
            <span className="font-semibold text-accent">
              קומה {floor.floor} · {floor.place_he}
            </span>
            <Ltr>{floor.title_en}</Ltr>
          </div>

          <h2 id="floor-narrative-title" className="text-2xl font-bold leading-snug text-ink">
            <IsolatedProse text={floor.title_he} enTerms={floor.narrative_he.en_terms} />
          </h2>

          <div className="rounded-xl border border-line bg-surface-subtle p-5 text-base leading-relaxed text-ink">
            <IsolatedProse text={floor.narrative_he.he} enTerms={floor.narrative_he.en_terms} />
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={onDismiss}
              className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink"
            >
              דלג
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="cursor-pointer rounded-xl bg-accent px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              כניסה לקומה
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
