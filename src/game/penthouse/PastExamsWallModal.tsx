import {useEffect, useMemo, useRef} from 'react';
import {ExternalLink, FileText, ScrollText, X} from 'lucide-react';
import {Ltr} from '../../components/Ltr';
import type {LoadedContent} from '../../content/types';
import {getPastExamLinks} from '../examEngine';
import {useFocusTrap} from '../useFocusTrap';

export function PastExamsWallModal({
  content,
  onClose,
}: {
  content: LoadedContent;
  onClose: () => void;
}) {
  const links = useMemo(() => getPastExamLinks(content), [content]);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="קיר מבחני עבר"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-4"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-canvas shadow-2xl focus:outline-none"
      >
        <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-accent">
              <ScrollText className="h-4 w-4" aria-hidden="true" />
              <span>פנטהאוז המבחנים · ספריית עזר</span>
            </div>
            <h2 className="text-xl font-bold text-ink">קיר מבחני העבר</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="סגור קיר מבחני עבר"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-subtle"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>סגור</span>
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="space-y-4">
            <div className="rounded-xl border border-accent/30 bg-accent-soft/60 p-4 text-sm leading-relaxed text-ink">
              אלו הם <strong>טפסי מבחני העבר האמיתיים של הקורס 151131</strong> (מבוא לקומפילציה) ללימוד עצמי ולתרגול מול סגנון השאלות המקורי.
              כל קישור נפתח בכרטיסייה חדשה כקובץ <Ltr>PDF</Ltr>.
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {links.map((exam) => (
                <a
                  key={exam.examId}
                  href={exam.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex flex-col justify-between gap-3 rounded-xl border border-line bg-surface p-4 transition-colors hover:border-accent"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-accent">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                        <span>{exam.language === 'he' ? 'עברית' : 'אנגלית'}</span>
                      </span>
                      <span className="text-[11px] font-medium text-ink-soft tabular-nums">
                        {exam.pageCount} עמודים
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-ink">{exam.termLabel}</h3>
                    <Ltr className="block truncate text-[11px] text-ink-soft">{exam.filename}</Ltr>
                  </div>

                  <div className="flex items-center justify-between border-t border-line pt-2.5 text-xs font-semibold text-accent group-hover:underline">
                    <span>פתיחת טופס מבחן</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
