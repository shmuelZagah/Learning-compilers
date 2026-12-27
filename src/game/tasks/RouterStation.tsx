import {useCallback, useEffect, useMemo, useState} from 'react';
import {AlertCircle, ArrowDownToLine, BookOpen, CheckCircle2, Package} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {RouterLevel} from '../../content/types';
import {gradeRouterItem} from './engine';

export interface StationProps<T> {
  level: T;
  onMistake: (reasonHe?: string) => void;
  onComplete: () => void;
  reducedMotion?: boolean;
}

function shuffleOnce<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

function getRulesCheatsheet(levelId: string): string[] | null {
  if (levelId.startsWith('00-intro.pipeline-and-errors.L2')) {
    return [
      'אסור למזהה (שם משתנה) להתחיל בספרה — זו שגיאת Lexical.',
      'מספר עשרוני מותר עם נקודה אחת בלבד, ומחרוזת חייבת להיסגר במרכאות (אחרת Lexical).',
      'אם כל המילים תקינות לבד אבל חסר אופרטור, אופרנד או סוגר — זו Syntax.',
      'אם המבנה תקין אבל משתנה לא הוגדר או הטיפוסים לא תואמים — זו Semantic.',
      'אם הכול תקין ורק ערך שמגיע מהקלט בזמן ההרצה עלול להיכשל — זו Runtime.',
    ];
  }
  if (levelId.startsWith('00-intro.pipeline-and-errors.L1')) {
    return [
      'Lexical: פירוק התווים ל־Token Stream.',
      'Syntax: בניית עץ תחבירי (AST) לפי הדקדוק.',
      'Semantic: הוספת טיפוסים ובדיקת משמעות (Typed AST).',
      'IR: קוד ביניים פשוט עם משתנים זמניים.',
      'CodeGen: הוראות מכונה / Assembly.',
    ];
  }
  if (levelId.startsWith('00-intro.compiler-vs-interpreter')) {
    return [
      'Compiler: לא צריך את קלט המשתמש בזמן ההידור, ומייצר קובץ executable עצמאי.',
      'Interpreter: חייב מקור + קלט יחד, ומבצע את התוכנית בעצמו ללא קובץ executable.',
      'Both: שלבי ה־Front End (ניתוח מילולי, בניית AST, ניתוח השורה מחדש) משותפים לשניהם.',
    ];
  }
  return null;
}

export function RouterStation({
  level,
  onMistake,
  onComplete,
  reducedMotion = false,
}: StationProps<RouterLevel>) {
  // Shuffle items once per attempt so answers never arrive in predictable bin order
  const items = useMemo(() => shuffleOnce(level.items), [level.items]);
  const rules = useMemo(() => getRulesCheatsheet(level.id), [level.id]);

  const [itemIdx, setItemIdx] = useState(0);
  const [routed, setRouted] = useState<{label: string; bin: string}[]>([]);
  const [feedback, setFeedback] = useState<{ok: boolean; text: string} | null>(null);
  const [wrongBin, setWrongBin] = useState<string | null>(null);
  const [beltPulse, setBeltPulse] = useState(false);

  const activeItem = items[itemIdx] ?? null;

  const handleChooseBin = useCallback(
    (bin: string) => {
      if (!activeItem) return;
      const res = gradeRouterItem(activeItem, bin);
      if (res.ok) {
        setWrongBin(null);
        setFeedback({ok: true, text: `מצוין! הועבר אל ${bin}.`});
        setRouted((prev) => [...prev, {label: activeItem.label, bin}]);
        if (!reducedMotion) {
          setBeltPulse(true);
          window.setTimeout(() => setBeltPulse(false), 320);
        }
        const nextIdx = itemIdx + 1;
        if (nextIdx >= items.length) {
          setItemIdx(nextIdx);
          onComplete();
        } else {
          setItemIdx(nextIdx);
        }
      } else {
        setWrongBin(bin);
        const msg = res.whyHe ?? 'בחירה שגויה — נסה תעלה אחרת.';
        setFeedback({ok: false, text: msg});
        onMistake(msg);
      }
    },
    [activeItem, itemIdx, items.length, onComplete, onMistake, reducedMotion],
  );

  // Keyboard shortcuts 1..9 route to corresponding chute
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (!activeItem) return;
      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        const bin = level.bins[idx];
        if (bin) {
          e.preventDefault();
          handleChooseBin(bin);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeItem, handleChooseBin, level.bins]);

  return (
    <div dir="rtl" className="space-y-2.5">
      {/* Compact explicit rules card so learners never guess */}
      {rules && (
        <section
          aria-label="כללי יסוד למשימה"
          className="rounded-xl border border-amber-300/80 bg-amber-50/90 px-3 py-2 text-[11px] leading-snug text-amber-950"
        >
          <div className="mb-1 flex items-center gap-1.5 font-bold text-amber-900">
            <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>חוקי סיווג (בלי לנחש):</span>
          </div>
          <ul className="grid list-disc grid-cols-1 gap-x-5 gap-y-0.5 pr-4 sm:grid-cols-2">
            {rules.map((r) => (
              <li key={r}>
                <IsolatedProse text={r} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Progress strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span className="font-semibold text-ink tabular-nums">
          ארגז {Math.min(itemIdx + 1, items.length)} מתוך {items.length}
        </span>
        <span>קיצורי מקלדת: מקשי הספרות 1 עד {level.bins.length} לניתוב מהיר</span>
      </div>

      {/* Conveyor belt stage */}
      <div className="relative overflow-hidden rounded-2xl border border-line-strong bg-slate-900 px-4 py-3 text-white shadow-inner">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-2.5 bg-[repeating-linear-gradient(90deg,#334155_0_24px,#1e293b_24px_48px)]"
        />
        <div className="relative flex min-h-[88px] flex-col items-center justify-center gap-2 pb-2">
          {activeItem ? (
            <div
              className={`flex max-w-full flex-col items-center gap-1 rounded-xl border-2 border-amber-300 bg-amber-50 px-5 py-2.5 text-slate-950 shadow-lg ${
                beltPulse ? 'scale-95 opacity-80' : 'scale-100 opacity-100'
              } ${reducedMotion ? '' : 'transition-all duration-200'}`}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-800">
                <Package className="h-3 w-3" aria-hidden="true" />
                <span>פריט על המסוע</span>
              </div>
              <div className="text-center text-base font-bold sm:text-lg">
                <Ltr>{activeItem.label}</Ltr>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span>כל הארגזים נותבו בהצלחה!</span>
            </div>
          )}
        </div>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`flex items-start gap-2 rounded-xl border px-3.5 py-2 text-xs leading-snug ${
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

      {/* Labelled chutes / bins */}
      <div
        role="group"
        aria-label="תעלות מיון זמינות"
        className={`grid grid-cols-2 gap-2.5 ${
          level.bins.length <= 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3 lg:grid-cols-5'
        }`}
      >
        {level.bins.map((bin, idx) => {
          const isWrongFlash = wrongBin === bin;
          return (
            <button
              key={bin}
              type="button"
              disabled={!activeItem}
              onClick={() => handleChooseBin(bin)}
              aria-label={`נתב את הפריט לתעלה ${bin} (מקש ${idx + 1})`}
              className={`group flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 px-3 py-2.5 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                isWrongFlash
                  ? 'border-danger bg-danger-soft text-danger'
                  : 'border-line-strong bg-surface text-ink hover:border-accent hover:bg-accent-soft/60'
              }`}
            >
              <div className="flex w-full items-center justify-between text-[11px] font-semibold text-ink-soft">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-surface-subtle font-mono tabular-nums text-ink-muted group-hover:bg-accent group-hover:text-white">
                  {idx + 1}
                </span>
                <ArrowDownToLine className="h-3.5 w-3.5 opacity-60 group-hover:text-accent" aria-hidden="true" />
              </div>
              <Ltr className="text-sm font-bold break-words">{bin}</Ltr>
            </button>
          );
        })}
      </div>

      {/* Already routed tray */}
      {routed.length > 0 && (
        <section aria-label="פריטים שכבר נותבו" className="space-y-2 rounded-xl border border-line bg-surface-subtle/50 p-3.5">
          <h4 className="text-xs font-bold text-ink-muted">ארגזים שנותבו ({routed.length})</h4>
          <div className="flex flex-wrap gap-1.5">
            {routed.map((entry, idx) => (
              <span
                key={`${entry.label}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-ok/30 bg-ok-soft px-2.5 py-1 text-[11px] font-medium text-ok"
              >
                <Ltr className="inline-flex items-center gap-1.5">
                  <span>{entry.label}</span>
                  <span aria-hidden="true">→</span>
                  <span className="font-bold">{entry.bin}</span>
                </Ltr>
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
