import {useCallback, useEffect, useMemo, useState} from 'react';
import {AlertCircle, CheckCircle2, Play, RotateCcw, Scissors} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {CutterLevel} from '../../content/types';
import {
  getSegmentsFromCuts,
  gradeCutter,
  runMaximalMunchLexer,
  type TokenSlice,
} from './engine';
import type {StationProps} from './RouterStation';

function formatDisplayRegex(regex: string): string {
  // Show clean student-facing symbols without raw JS regex escape backslashes
  return regex.replace(/\\([+.*+?^${}()|[\]\\])/g, '$1');
}

export function CutterStation({
  level,
  onMistake,
  onComplete,
  reducedMotion = false,
}: StationProps<CutterLevel>) {
  const [cuts, setCuts] = useState<number[]>([]);
  const [tokenBySegKey, setTokenBySegKey] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ok: boolean; text: string; mismatchIndex?: number} | null>(null);
  const [scannerTokens, setScannerTokens] = useState<TokenSlice[] | null>(null);
  const [scannerStep, setScannerStep] = useState(-1);
  const [isScanning, setIsScanning] = useState(false);

  const tokenOptions = useMemo(() => {
    const names = level.rules.map((r) => r.token);
    if (!names.includes('ERROR')) names.push('ERROR');
    return names;
  }, [level.rules]);

  const segments = useMemo(
    () => getSegmentsFromCuts(level.input, cuts),
    [level.input, cuts],
  );

  // Stop scanner animation when complete
  useEffect(() => {
    if (!isScanning || !scannerTokens) return;
    if (reducedMotion) {
      setScannerStep(scannerTokens.length);
      setIsScanning(false);
      return;
    }
    const timer = window.setInterval(() => {
      setScannerStep((prev) => {
        if (prev >= scannerTokens.length) {
          setIsScanning(false);
          return prev;
        }
        return prev + 1;
      });
    }, 520);
    return () => window.clearInterval(timer);
  }, [isScanning, scannerTokens, reducedMotion]);

  const toggleCut = useCallback((boundaryIndex: number) => {
    setCuts((prev) =>
      prev.includes(boundaryIndex)
        ? prev.filter((c) => c !== boundaryIndex)
        : [...prev, boundaryIndex].sort((a, b) => a - b),
    );
    setFeedback(null);
  }, []);

  const handleAssignToken = (segKey: string, token: string) => {
    setTokenBySegKey((prev) => ({...prev, [segKey]: token}));
    setFeedback(null);
  };

  const handleSubmit = () => {
    const submitted = segments.map((seg) => ({
      lexeme: seg.lexeme,
      token: tokenBySegKey[seg.key] ?? '',
    }));

    // Always compute real maximal-munch lexer trace for live scanner animation after submit
    const trace = runMaximalMunchLexer(level.rules, level.input);
    setScannerTokens(trace);
    setScannerStep(reducedMotion ? trace.length : 0);
    setIsScanning(!reducedMotion);

    const res = gradeCutter(level, submitted);
    if (res.ok) {
      setFeedback({ok: true, text: 'מצוין! החתכים וסוגי ה־Token תואמים ל־Maximal Munch.'});
      onComplete();
    } else {
      const msg = res.whyHe ?? 'הפלט אינו תואם את חוקי הלקסר.';
      setFeedback({ok: false, text: msg, mismatchIndex: res.mismatchIndex});
      onMistake(msg);
    }
  };

  const handleReset = () => {
    setCuts([]);
    setTokenBySegKey({});
    setFeedback(null);
    setScannerTokens(null);
    setScannerStep(-1);
    setIsScanning(false);
  };

  const activeScanToken =
    scannerTokens && scannerStep >= 0 && scannerStep < scannerTokens.length
      ? scannerTokens[scannerStep]
      : null;

  return (
    <div dir="rtl" className="space-y-3">
      {/* Explicit core rules so students never have to guess */}
      <section
        aria-label="חוקי יסוד למשימה"
        className="rounded-xl border border-amber-300/80 bg-amber-50/90 px-3 py-2 text-[11px] leading-snug text-amber-950"
      >
        <div className="mb-1 font-bold text-amber-900">חוקי יסוד (בלי לנחש):</div>
        <ul className="grid list-disc grid-cols-1 gap-x-5 gap-y-0.5 pr-4 sm:grid-cols-2">
          <li>
            מזהה (<Ltr>ID</Ltr>) חייב להתחיל באות או בקו תחתון (<Ltr>_</Ltr>) — <strong>אסור להתחיל בספרה</strong>.
          </li>
          <li>
            מספר (<Ltr>NUM</Ltr>) כולל ספרות ולכל היותר נקודה עשרונית אחת.
          </li>
          <li>
            <Ltr>Maximal Munch</Ltr>: תמיד בוחרים את ההתאמה הארוכה ביותר; בתיקו הכלל שמופיע קודם מנצח.
          </li>
          <li>
            הסימונים מוצגים נקי (<Ltr>+</Ltr>, <Ltr>.</Ltr>). בכתיבת <Ltr>Regex</Ltr> פורמלית כותבים{' '}
            <Ltr>\+</Ltr> או <Ltr>\.</Ltr> רק להתאמת התו המילולי.
          </li>
        </ul>
      </section>

      {/* Lexer rules reference */}
      <section aria-label="חוקי הלקסר" className="rounded-xl border border-line bg-surface-subtle/60 p-3.5">
        <h4 className="mb-2 text-xs font-bold text-ink">חוקי Lexer (בעדיפות מלמעלה למטה, Maximal Munch):</h4>
        <div className="flex flex-wrap gap-2">
          {level.rules.map((r) => {
            const cleanPattern = formatDisplayRegex(r.regex);
            const hasEscape = cleanPattern !== r.regex;
            return (
              <div
                key={r.token}
                title={hasEscape ? `בתחביר Regex פורמלי: ${r.regex}` : r.regex}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-xs"
              >
                <Ltr className="font-bold text-accent">{r.token}</Ltr>
                <span className="text-ink-soft">:</span>
                <Ltr className="text-ink-muted">{cleanPattern}</Ltr>
              </div>
            );
          })}
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-danger/35 bg-danger-soft px-2.5 py-1 text-xs">
            <Ltr className="font-bold text-danger">ERROR</Ltr>
            <span className="text-danger">תו לא חוקי</span>
          </div>
        </div>
      </section>

      {/* Character stream with interactive cut blades */}
      <section aria-label="זרם תווים לחיתוך" className="space-y-2 rounded-xl border border-line-strong bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-ink">
            <Scissors className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>לחצו בין תווים כדי להוסיף או להסיר חתך:</span>
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface-subtle"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>נקה חתכים</span>
          </button>
        </div>

        <div
          dir="ltr"
          className="flex flex-wrap items-center gap-y-2 overflow-x-auto rounded-xl border border-slate-300 bg-slate-50 px-3 py-4 font-mono"
        >
          {Array.from(level.input).map((ch, idx) => {
            const isSpace = /\s/.test(ch);
            const inActiveScan =
              activeScanToken !== null && idx >= activeScanToken.start && idx < activeScanToken.end;
            const cutAfter = idx < level.input.length - 1 && cuts.includes(idx + 1);

            return (
              <div key={idx} className="inline-flex items-center">
                <span
                  className={`inline-flex h-10 min-w-[28px] items-center justify-center rounded-md border text-base font-bold transition-colors ${
                    inActiveScan
                      ? 'border-amber-500 bg-amber-200 text-slate-950 ring-2 ring-amber-400'
                      : isSpace
                        ? 'border-dashed border-slate-300 bg-slate-100 text-slate-400'
                        : 'border-slate-300 bg-white text-slate-900'
                  }`}
                  title={`אינדקס ${idx}`}
                >
                  {isSpace ? '␣' : ch}
                </span>

                {idx < level.input.length - 1 && (
                  <button
                    type="button"
                    onClick={() => toggleCut(idx + 1)}
                    aria-pressed={cutAfter}
                    aria-label={
                      cutAfter
                        ? `הסר חתך אחרי התו ${idx + 1}`
                        : `הוסף חתך אחרי התו ${idx + 1}`
                    }
                    className={`mx-0.5 flex h-10 w-3.5 cursor-pointer items-center justify-center rounded transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
                      cutAfter
                        ? 'bg-danger text-white shadow-xs'
                        : 'bg-transparent text-slate-300 hover:bg-accent-soft hover:text-accent'
                    }`}
                  >
                    <span className={`block h-7 w-0.5 rounded-full ${cutAfter ? 'bg-white' : 'bg-current'}`} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Piece-by-piece token selector */}
      <section aria-label="שיוך סוג Token לכל קטע" className="space-y-2.5">
        <h4 className="text-xs font-bold text-ink">
          שיוך <Ltr>Token</Ltr> לכל קטע ({segments.length} קטעים):
        </h4>
        <div dir="ltr" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {segments.map((seg, idx) => {
            const selected = tokenBySegKey[seg.key] ?? '';
            const isMismatch = feedback && !feedback.ok && feedback.mismatchIndex === idx;
            return (
              <div
                key={seg.key}
                className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                  isMismatch
                    ? 'border-danger bg-danger-soft/60'
                    : selected
                      ? 'border-accent/40 bg-accent-soft/30'
                      : 'border-line-strong bg-surface'
                }`}
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="text-[11px] font-mono text-ink-soft tabular-nums">{idx + 1}.</span>
                  <Ltr chip className="font-bold text-ink">
                    {seg.lexeme}
                  </Ltr>
                </div>
                <select
                  value={selected}
                  onChange={(e) => handleAssignToken(seg.key, e.target.value)}
                  aria-label={`בחר Token עבור הקטע ${seg.lexeme}`}
                  dir="ltr"
                  className="min-w-[116px] shrink-0 rounded-lg border border-line-strong bg-surface px-2 py-1 font-mono text-xs font-semibold text-ink focus:border-accent focus:outline-none"
                >
                  <option value="">Token</option>
                  {tokenOptions.map((tok) => (
                    <option key={tok} value={tok}>
                      {tok}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </section>

      {/* Feedback banner */}
      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.ok
              ? 'border-ok/35 bg-ok-soft text-ok'
              : 'border-danger/35 bg-danger-soft text-danger'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <div className="leading-relaxed">
            <IsolatedProse text={feedback.text} />
          </div>
        </div>
      )}

      {/* Submit button */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleSubmit}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          <span>הרץ סורק ובדוק</span>
        </button>
      </div>

      {/* Live maximal-munch scanner animation trace (shown after submit) */}
      {scannerTokens && (
        <section
          aria-label="הדמיית סורק Maximal Munch"
          className="space-y-2.5 rounded-xl border border-slate-300 bg-slate-900 p-4 text-white"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-300">הדמיית סורק אמיתי (Maximal Munch)</span>
            <span className="font-mono text-slate-300 tabular-nums">
              {Math.min(Math.max(0, scannerStep), scannerTokens.length)}/{scannerTokens.length}
            </span>
          </div>
          <div dir="ltr" className="flex flex-wrap gap-2">
            {scannerTokens.slice(0, Math.max(0, scannerStep)).map((tok, i) => (
              <div
                key={`${tok.start}-${tok.end}-${i}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs ${
                  tok.token === 'ERROR'
                    ? 'border-red-400/60 bg-red-950/70 text-red-200'
                    : 'border-sky-400/50 bg-slate-800 text-sky-100'
                }`}
              >
                <span className="font-bold text-white">{tok.lexeme}</span>
                <span className="text-slate-400">→</span>
                <span className={tok.token === 'ERROR' ? 'text-red-300' : 'text-amber-300'}>
                  {tok.token}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
