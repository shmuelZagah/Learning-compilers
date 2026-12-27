import {useEffect, useRef, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {Ltr} from '../components/Ltr';
import type {SlideRef} from '../content/types';
import {buildSlidePdfUrl} from './terminalUtils';

type PdfDocumentProxy = {
  numPages: number;
  getPage: (pageNum: number) => Promise<{
    getViewport: (opts: {scale: number}) => {width: number; height: number};
    render: (opts: {
      canvas: HTMLCanvasElement;
      canvasContext: CanvasRenderingContext2D;
      viewport: {width: number; height: number};
    }) => {promise: Promise<void>; cancel: () => void};
  }>;
  destroy: () => Promise<void>;
};

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url,
      ).toString();
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

export function SlidePdfPanel({
  slideRef,
  activePage,
  onSelectPage,
  onClose,
}: {
  slideRef: SlideRef;
  activePage: number;
  onSelectPage: (page: number) => void;
  onClose: () => void;
}) {
  const filePath = `/sources/slides/${slideRef.file}`;
  const externalUrl = buildSlidePdfUrl(slideRef.file, activePage);
  const pages = slideRef.pdf_pages.length > 0 ? slideRef.pdf_pages : [activePage];

  const [doc, setDoc] = useState<PdfDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [renderingPage, setRenderingPage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewportBoxRef = useRef<HTMLDivElement>(null);

  // Load the PDF document offline once per file path
  useEffect(() => {
    let cancelled = false;
    let loadingTask: {promise: Promise<unknown>; destroy: () => Promise<void>} | null = null;

    setLoadingDoc(true);
    setError(null);
    setDoc(null);
    setTotalPages(0);

    loadPdfJs()
      .then((pdfjs) => {
        if (cancelled) return;
        const task = pdfjs.getDocument({url: filePath});
        loadingTask = task as unknown as {
          promise: Promise<unknown>;
          destroy: () => Promise<void>;
        };
        return task.promise;
      })
      .then((pdf) => {
        if (!pdf) return;
        if (cancelled) {
          void loadingTask?.destroy();
          return;
        }
        const proxy = pdf as unknown as PdfDocumentProxy;
        setDoc(proxy);
        setTotalPages(proxy.numPages);
        setLoadingDoc(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError('לא ניתן לטעון את השקופית בתצוגה מקדימה.');
          setLoadingDoc(false);
        }
      });

    return () => {
      cancelled = true;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [filePath]);

  // Render the requested page to the canvas scaled cleanly to the panel width + zoom
  useEffect(() => {
    if (!doc || !canvasRef.current || !viewportBoxRef.current) return;
    const clampedPage = Math.max(1, Math.min(doc.numPages, activePage));
    let cancelled = false;
    let cancelRender: (() => void) | null = null;

    setRenderingPage(true);
    setError(null);

    doc
      .getPage(clampedPage)
      .then((page) => {
        if (cancelled || !canvasRef.current || !viewportBoxRef.current) return;
        const containerWidth = Math.max(280, viewportBoxRef.current.clientWidth - 32);
        const baseViewport = page.getViewport({scale: 1});
        const fitScale = containerWidth / baseViewport.width;
        const cssScale = fitScale * zoom;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const renderViewport = page.getViewport({scale: cssScale * dpr});
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);
        canvas.style.width = `${Math.floor(baseViewport.width * cssScale)}px`;
        canvas.style.height = `${Math.floor(baseViewport.height * cssScale)}px`;

        const task = page.render({
          canvas,
          canvasContext: ctx,
          viewport: renderViewport,
        });
        cancelRender = () => task.cancel();
        return task.promise;
      })
      .then(() => {
        if (!cancelled) setRenderingPage(false);
      })
      .catch((err: unknown) => {
        const name = err instanceof Error ? err.name : '';
        if (cancelled || name === 'RenderingCancelledException') return;
        setError('שגיאה ברינדור עמוד השקופית.');
        setRenderingPage(false);
      });

    return () => {
      cancelled = true;
      cancelRender?.();
    };
  }, [doc, activePage, zoom]);

  const canPrev = activePage > 1;
  const canNext = totalPages > 0 ? activePage < totalPages : true;

  return (
    <aside
      aria-label={`תצוגת שקופית מתוך ${slideRef.file}, עמוד ${activePage}`}
      className="flex h-full w-full flex-col border-r border-line bg-surface lg:w-[48%] lg:min-w-[420px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-line bg-surface-subtle px-4 py-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-accent">
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            <Ltr className="truncate">{slideRef.file}</Ltr>
          </div>
          <p className="truncate text-xs font-medium text-ink" title={slideRef.section_title}>
            {slideRef.section_title}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="פתח קובץ PDF בלשונית חדשה"
            className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[11px] font-medium text-ink hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">פתיחה</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור חלונית שקופיות"
            className="cursor-pointer rounded-lg border border-line-strong bg-surface p-1.5 text-ink-muted hover:bg-surface-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Reference page jump buttons + prev/next + zoom */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium text-ink-soft">עמודי PDF:</span>
          {pages.map((p) => {
            const isActive = p === activePage;
            return (
              <button
                key={p}
                type="button"
                onClick={() => onSelectPage(p)}
                aria-pressed={isActive}
                aria-label={`עבור לעמוד ${p}`}
                className={`cursor-pointer rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? 'border-accent bg-accent text-white'
                    : 'border-line-strong bg-surface text-ink hover:bg-surface-subtle'
                }`}
              >
                {p}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => onSelectPage(Math.max(1, activePage - 1))}
            aria-label="עמוד קודם במצגת"
            className="cursor-pointer rounded border border-line-strong bg-surface p-1 text-ink hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="min-w-[46px] text-center font-mono text-[11px] font-semibold tabular-nums text-ink-muted">
            <Ltr>
              {totalPages > 0 ? `${activePage}/${totalPages}` : String(activePage)}
            </Ltr>
          </span>
          <button
            type="button"
            disabled={!canNext}
            onClick={() =>
              onSelectPage(totalPages > 0 ? Math.min(totalPages, activePage + 1) : activePage + 1)
            }
            aria-label="עמוד הבא במצגת"
            className="cursor-pointer rounded border border-line-strong bg-surface p-1 text-ink hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <span className="mx-1 h-4 w-px bg-line-strong" aria-hidden="true" />

          <button
            type="button"
            disabled={zoom <= 0.75}
            onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.25) * 100) / 100))}
            aria-label="הקטן תצוגת שקופית"
            className="cursor-pointer rounded border border-line-strong bg-surface p-1 text-ink hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={zoom >= 2}
            onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.25) * 100) / 100))}
            aria-label="הגדל תצוגת שקופית"
            className="cursor-pointer rounded border border-line-strong bg-surface p-1 text-ink hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Rendered PDF slide canvas */}
      <div
        ref={viewportBoxRef}
        className="relative flex flex-1 items-start justify-center overflow-auto bg-slate-200 p-4"
      >
        {(loadingDoc || renderingPage) && !error && (
          <div className="pointer-events-none absolute top-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-line bg-surface/95 px-3 py-1.5 text-xs font-medium text-ink shadow-sm">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" aria-hidden="true" />
            <span>טוען שקופית...</span>
          </div>
        )}

        {error ? (
          <div className="m-auto max-w-sm space-y-3 rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-muted shadow-sm">
            <p>{error}</p>
            <a
              href={externalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>פתח קובץ PDF ישירות</span>
            </a>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            className="max-w-none rounded-md bg-white shadow-md"
            aria-label={`שקופית ${activePage} מתוך ${slideRef.file}`}
          />
        )}
      </div>
    </aside>
  );
}
