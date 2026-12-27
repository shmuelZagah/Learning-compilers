import {useEffect, useMemo, useRef, useState} from 'react';
import {BookMarked, Search, X} from 'lucide-react';
import {IsolatedProse} from '../components/BiDiTextView';
import {Ltr} from '../components/Ltr';
import type {GlossaryEntry} from '../state/saveStore';
import {TermChipWithTooltip} from './TermChipWithTooltip';
import {useFocusTrap} from './useFocusTrap';

export function GlossaryModal({
  entries,
  onClose,
}: {
  entries: GlossaryEntry[];
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.term.toLowerCase().includes(q) ||
        e.contextHe.toLowerCase().includes(q) ||
        e.blockTitleHe.toLowerCase().includes(q),
    );
  }, [entries, query]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="מילון מונחים וזכירה"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[86vh] w-full max-w-3xl flex-col rounded-2xl border border-line-strong bg-surface shadow-2xl focus:outline-none"
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <BookMarked className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-ink">מילון מושגים שנפגשו</h2>
              <p className="text-xs text-ink-muted tabular-nums">
                {entries.length} מונחים נאספו ממסופי ההרצאה · רחף או התמקד על מונח להצגת ההקשר
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור מילון מושגים"
            className="cursor-pointer rounded-lg border border-line p-2 text-ink-muted hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-line px-6 py-3">
          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute right-3 h-4 w-4 text-ink-soft" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="חפש מונח באנגלית או הקשר בעברית..."
              aria-label="חיפוש במילון מושגים"
              className="w-full rounded-xl border border-line-strong bg-surface-subtle py-2 pr-10 pl-4 text-sm text-ink placeholder:text-ink-soft focus:border-accent focus:bg-surface focus:outline-none"
            />
          </label>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line-strong bg-canvas p-10 text-center text-sm text-ink-muted">
              עדיין לא נאספו מונחים. היכנס למסוף הרצאה באחד החדרים כדי לאסוף מונחי{' '}
              <Ltr>en_terms</Ltr> עם ההקשר העברי שלהם.
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-line bg-canvas p-8 text-center text-sm text-ink-muted">
              לא נמצאו מונחים התואמים לחיפוש.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filtered.map((entry) => (
                <article
                  key={`${entry.term}-${entry.blockId}`}
                  className="rounded-xl border border-line bg-surface-subtle/40 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <TermChipWithTooltip
                      term={entry.term}
                      contextHe={entry.contextHe}
                      blockTitleHe={entry.blockTitleHe}
                    />
                    <Ltr className="text-[10px] text-ink-soft">{entry.blockId}</Ltr>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    <IsolatedProse text={entry.contextHe} />
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-line px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            סגור
          </button>
        </div>
      </div>
    </div>
  );
}
