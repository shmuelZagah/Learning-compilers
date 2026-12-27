import {ExternalLink} from 'lucide-react';
import {getExamPdfUrl, getSlidePdfUrl} from '../content/loader';
import type {LoadedContent} from '../content/types';
import {BiDiTextView, IsolatedProse} from './BiDiTextView';
import {Ltr} from './Ltr';

const EXAM_FILE_MAP: Record<string, string> = {
  comp_en_fall26_moedB_0: 'CompEnFall26B_0.pdf',
  comp_he_fall26_moedB_0: 'CompFall26B_0.pdf',
  jct_5785_semA_moedA_en: 'Term A - form 0.pdf',
  jct_5786_semA_moedA_he: 'exam_he_form0.pdf',
};

export function SourcesView({content}: {content: LoadedContent}) {
  const {sourcesManifest, coverageMatrix} = content;

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl font-bold text-ink">שקפי הרצאה ומבחני עבר</h2>
          <p className="text-xs text-ink-soft tabular-nums">
            {sourcesManifest.total_lecture_pdfs} מצגות ({sourcesManifest.total_lecture_pages} עמ׳) ·{' '}
            {sourcesManifest.total_exam_pdfs} מבחנים ({sourcesManifest.total_exam_pages} עמ׳)
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="border-b border-line bg-surface-subtle px-5 py-3 text-sm font-semibold text-ink">
              מצגות הקורס (<Ltr>sources/slides/</Ltr>)
            </div>
            <ul className="divide-y divide-line">
              {sourcesManifest.lectures.map((lec) => (
                <li
                  key={lec.topic_id}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-medium text-ink">
                      <Ltr>{lec.filename}</Ltr>
                    </div>
                    <div className="text-xs text-ink-soft tabular-nums">
                      <Ltr>{lec.topic_id}</Ltr> · {lec.page_count} עמודים
                    </div>
                  </div>
                  <a
                    href={getSlidePdfUrl(lec.filename)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-medium text-accent hover:underline"
                  >
                    <span>פתח PDF</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="overflow-hidden rounded-xl border border-line bg-surface self-start">
            <div className="border-b border-line bg-surface-subtle px-5 py-3 text-sm font-semibold text-ink">
              מבחנים קודמים (<Ltr>sources/exams/</Ltr>)
            </div>
            <ul className="divide-y divide-line">
              {sourcesManifest.exams.map((exam) => {
                const servedFilename = EXAM_FILE_MAP[exam.exam_id] ?? exam.normalized_filename;
                return (
                  <li
                    key={exam.exam_id}
                    className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-medium text-ink">
                        <Ltr>{exam.term_label}</Ltr>
                      </div>
                      <div className="text-xs text-ink-soft tabular-nums">
                        <Ltr>{servedFilename}</Ltr> · {exam.page_count} עמודים ·{' '}
                        {exam.language === 'he' ? 'עברית' : 'אנגלית'}
                      </div>
                    </div>
                    <a
                      href={getExamPdfUrl(servedFilename)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-medium text-accent hover:underline"
                    >
                      <span>פתח PDF</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-bold text-ink">
          מטריצת כיסוי ({coverageMatrix.concepts.length} מושגים · {coverageMatrix.traps.length} מלכודות)
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {coverageMatrix.traps.slice(0, 8).map((trap) => (
            <article key={trap.id} className="rounded-xl border border-line bg-surface p-5 space-y-3">
              <div className="space-y-1">
                <Ltr className="text-[11px] text-ink-soft">{trap.id}</Ltr>
                <h4 className="text-base font-semibold text-ink">
                  <IsolatedProse text={trap.title_he} />
                </h4>
                <p className="text-xs text-ink-soft">
                  <Ltr>{trap.title_en}</Ltr>
                </p>
              </div>
              <BiDiTextView value={trap.correct_reasoning} showTerms={false} />
              <div className="space-y-1">
                <span className="text-xs font-medium text-ink-soft">דוגמה נגדית מינימלית</span>
                <Ltr block>{trap.minimal_counterexample}</Ltr>
              </div>
            </article>
          ))}
        </div>
        {coverageMatrix.traps.length > 8 && (
          <p className="text-xs text-ink-soft tabular-nums">
            מוצגות 8 מתוך {coverageMatrix.traps.length} מלכודות מהמטריצה המלאה.
          </p>
        )}
      </section>
    </div>
  );
}
