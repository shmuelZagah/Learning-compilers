import {useId, useState} from 'react';
import {IsolatedProse} from '../components/BiDiTextView';
import {Ltr} from '../components/Ltr';

export function TermChipWithTooltip({
  term,
  contextHe,
  blockTitleHe,
}: {
  term: string;
  contextHe: string;
  blockTitleHe?: string;
}) {
  const [open, setOpen] = useState(false);
  const tooltipId = useId();

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-describedby={open ? tooltipId : undefined}
        aria-label={`הקשר עברי למונח ${term}`}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((prev) => !prev)}
        className="cursor-help rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Ltr chip className="hover:border-accent/60 hover:bg-accent-soft/70 transition-colors">
          {term}
        </Ltr>
      </button>

      {open && contextHe && (
        <span
          id={tooltipId}
          role="tooltip"
          dir="rtl"
          className="pointer-events-none absolute bottom-full right-0 z-40 mb-2 w-72 rounded-xl border border-slate-700 bg-slate-950 p-3 text-right text-xs leading-relaxed text-slate-100 shadow-2xl"
        >
          <span className="mb-1 block font-semibold text-sky-300">
            <Ltr className="text-sky-200">{term}</Ltr>
            {blockTitleHe ? <span className="mr-1.5 font-normal text-slate-400">· {blockTitleHe}</span> : null}
          </span>
          <span className="block text-slate-100">
            <IsolatedProse text={contextHe} />
          </span>
        </span>
      )}
    </span>
  );
}
