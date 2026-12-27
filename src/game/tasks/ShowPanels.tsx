import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';

/**
 * Renders a level or step `show` dictionary mapping Hebrew labels to arrays of LTR lines.
 */
export function ShowPanels({
  show,
  compact = false,
}: {
  show?: Record<string, string[]>;
  compact?: boolean;
}) {
  if (!show) return null;
  const entries = Object.entries(show);
  if (entries.length === 0) return null;

  return (
    <div
      className={`grid gap-3 ${
        entries.length >= 2 ? 'md:grid-cols-2' : 'grid-cols-1'
      }`}
    >
      {entries.map(([label, lines]) => (
        <section
          key={label}
          aria-label={label}
          className="flex flex-col gap-1.5 rounded-xl border border-line-strong bg-surface-subtle/60 p-3"
        >
          <h4 className="text-xs font-bold text-ink">
            <IsolatedProse text={label} />
          </h4>
          <Ltr
            block
            className={`whitespace-pre-wrap border-line bg-surface leading-relaxed ${
              compact ? 'px-2.5 py-2 text-xs' : 'px-3 py-2.5 text-[13px]'
            }`}
          >
            {lines.join('\n')}
          </Ltr>
        </section>
      ))}
    </div>
  );
}
