import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  FileCode2,
  GitBranch,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Terminal,
  XCircle,
} from 'lucide-react';
import {IsolatedProse} from '../../components/BiDiTextView';
import {Ltr} from '../../components/Ltr';
import type {LessonScene} from './types';

function activeCard(active: boolean, activeCls: string, idleCls = 'border-slate-700/70 bg-slate-900/70 text-slate-300') {
  return `rounded-xl border transition-all duration-300 ${active ? `${activeCls} scale-[1.03] shadow-lg` : `${idleCls} opacity-60`}`;
}

function CodeBox({children, className = ''}: {children: string; className?: string}) {
  return (
    <Ltr
      as="pre"
      className={`block w-full overflow-x-auto rounded-lg border px-3 py-2.5 text-center font-mono text-xs leading-relaxed whitespace-pre-wrap break-words sm:text-sm ${className}`}
    >
      {children}
    </Ltr>
  );
}

export function StageVisuals({
  scene,
  beatIndex,
  progress,
  reducedMotion,
}: {
  scene: LessonScene;
  beatIndex: number;
  progress: number;
  reducedMotion: boolean;
}) {
  const pulse = !reducedMotion;

  switch (scene.visualId) {
    case 'pipeline-overview': {
      const stages = [
        {name: 'Lexical', sub: 'טוקנים', group: 'front'},
        {name: 'Syntax', sub: 'AST', group: 'front'},
        {name: 'Semantic', sub: 'טיפוסים', group: 'front'},
        {name: 'IR', sub: 'ייצוג ביניים', group: 'mid'},
        {name: 'Optimizer', sub: 'שיפור קוד', group: 'back'},
        {name: 'CodeGen', sub: 'קוד יעד', group: 'back'},
      ];
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-5 px-4 py-5 sm:px-8">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
            <span
              className={`rounded-md border px-2.5 py-1 ${
                beatIndex === 1
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-sky-500/30 bg-sky-950/40 text-sky-400/80'
              }`}
            >
              Front End: ניתוח והבנת המקור
            </span>
            <span
              className={`rounded-md border px-2.5 py-1 ${
                beatIndex === 2
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-amber-500/30 bg-amber-950/40 text-amber-400/80'
              }`}
            >
              IR: גשר נייטרלי
            </span>
            <span
              className={`rounded-md border px-2.5 py-1 ${
                beatIndex === 3
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-emerald-500/30 bg-emerald-950/40 text-emerald-400/80'
              }`}
            >
              Back End: יצירת קוד מכונה
            </span>
          </div>

          <div
            dir="ltr"
            className="grid grid-cols-2 items-center gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
          >
            {stages.map((st, idx) => {
              const isFront = st.group === 'front';
              const isMid = st.group === 'mid';
              const active =
                (beatIndex === 0 && idx === 0) ||
                (beatIndex === 1 && isFront) ||
                (beatIndex === 2 && isMid) ||
                (beatIndex === 3 && st.group === 'back');
              const cls = isFront
                ? 'border-sky-400 bg-sky-500/20 text-sky-100 shadow-sky-500/20'
                : isMid
                  ? 'border-amber-400 bg-amber-500/20 text-amber-100 shadow-amber-500/20'
                  : 'border-emerald-400 bg-emerald-500/20 text-emerald-100 shadow-emerald-500/20';

              return (
                <div
                  key={st.name}
                  className={`flex flex-col items-center gap-1 p-3 text-center ${activeCard(active, cls)}`}
                >
                  <span className="font-mono text-[10px] opacity-70">0{idx + 1}</span>
                  <Ltr className="text-sm font-bold">{st.name}</Ltr>
                  <span dir="rtl" className="text-[11px] opacity-85">
                    {st.sub}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Animated flow bar */}
          <div dir="ltr" className="relative mx-auto h-2 w-full max-w-2xl overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full bg-gradient-to-r from-sky-400 via-amber-400 to-emerald-400 ${
                pulse ? 'transition-all duration-300' : ''
              }`}
              style={{width: `${Math.max(8, Math.round(progress * 100))}%`}}
            />
          </div>

          <div className="flex flex-wrap justify-center gap-3 text-[11px] text-slate-300">
            <span className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1">
              בדיקות תווים, תחביר וטיפוסים = <Ltr className="text-sky-300">Front End</Ltr>
            </span>
            <span className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1">
              בחירת הוראות והקצאת רגיסטרים = <Ltr className="text-emerald-300">Back End</Ltr>
            </span>
          </div>
        </div>
      );
    }

    case 'pipeline-trace-fresh': {
      const trace = [
        {label: 'קלט (Source)', badge: 'Characters', code: 'total = price + 2 * tax', color: 'border-slate-400 bg-slate-800 text-white'},
        {label: 'Lexical Analysis', badge: 'Token Stream', code: 'ID EQ ID PLUS INT MUL ID', color: 'border-sky-400 bg-sky-500/20 text-sky-100'},
        {label: 'Syntax Analysis', badge: 'AST', code: '=(total, +(price, *(2, tax)))', color: 'border-cyan-400 bg-cyan-500/20 text-cyan-100'},
        {label: 'Semantic + IR', badge: 'Typed AST → IR', code: 't1 = 2 * tax ; total = price + t1', color: 'border-amber-400 bg-amber-500/20 text-amber-100'},
        {label: 'Code Generation', badge: 'Target Code', code: 'imul r1, tax, 2 ; add total, price, r1', color: 'border-emerald-400 bg-emerald-500/20 text-emerald-100'},
      ];
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-2.5 px-4 py-4 sm:px-8">
          <div className="mb-1 text-center text-xs font-semibold text-amber-300">
            מעקב אחר דוגמה מקורית — שימו לב לתוצר של כל שלב
          </div>
          {trace.map((row, idx) => {
            const active = idx === beatIndex;
            const past = idx < beatIndex;
            return (
              <div
                key={row.badge}
                className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 ${activeCard(
                  active,
                  row.color,
                  past
                    ? 'border-slate-700 bg-slate-900/90 text-slate-200'
                    : 'border-slate-800 bg-slate-900/40 text-slate-500',
                )}`}
              >
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                      active || past ? 'bg-white/15 text-white' : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="font-bold">{row.label}</span>
                  <Ltr className="rounded bg-black/30 px-1.5 py-0.5 text-[10px] font-semibold">
                    {row.badge}
                  </Ltr>
                </div>
                <Ltr className="text-xs font-semibold sm:text-sm">{row.code}</Ltr>
              </div>
            );
          })}
        </div>
      );
    }

    case 'errors-lexical': {
      const examples = [
        {code: 'tag = 9meters', why: 'מזהה לא יכול להתחיל בספרה — הסורק לא יודע לחתוך Token יחיד', tag: 'מזהה פסול'},
        {code: 'ratio = 2.7.1', why: 'למספר עשרוני מותרת נקודה אחת בלבד — הנקודה השנייה שוברת את החיתוך', tag: 'מספר שבור'},
        {code: 'note = "hello', why: 'מחרוזת נפתחה במרכאות ולא נסגרה עד סוף השורה', tag: 'מחרוזת לא סגורה'},
      ];
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-4 px-4 py-5 sm:px-8">
          <div className="flex items-center justify-center gap-2 text-sm font-bold text-rose-300">
            <Search className={`h-5 w-5 ${pulse ? 'animate-pulse' : ''}`} aria-hidden="true" />
            <span>שלב 1: סורק ה־Lexer נתקע כבר בחיתוך המילים (Tokens)</span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {examples.map((ex, idx) => (
              <div
                key={ex.code}
                className={`flex flex-col justify-between gap-2.5 p-4 ${activeCard(
                  beatIndex === idx,
                  'border-rose-400 bg-rose-500/15 text-rose-50 shadow-rose-500/20',
                )}`}
              >
                <span className="self-start rounded bg-rose-500/25 px-2 py-0.5 text-[11px] font-bold text-rose-200">
                  {ex.tag}
                </span>
                <CodeBox className="border-rose-400/50 bg-slate-950 font-bold text-rose-200">
                  {ex.code}
                </CodeBox>
                <p className="text-xs leading-relaxed text-slate-200">{ex.why}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'errors-syntax': {
      const examples = [
        {code: 'dist = 5 km', why: 'הטוקנים 5 ו־km תקינים לבד, אבל חסר ביניהם אופרטור (+, *, ...)', tag: 'חסר אופרטור'},
        {code: 'val = * 4', why: 'האופרטור * מצפה לערך גם מצד שמאל — אי אפשר לבנות AST', tag: 'חסר אופרנד'},
        {code: 'res = (a + b', why: 'סוגר פותח ללא סוגר סוגר תואם — מבנה העץ שבור', tag: 'סוגר חסר'},
      ];
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-4 px-4 py-5 sm:px-8">
          <div className="flex items-center justify-center gap-2 text-sm font-bold text-amber-300">
            <GitBranch className="h-5 w-5" aria-hidden="true" />
            <span>שלב 2: כל הטוקנים חוקיים — אבל ה־Parser לא מצליח לבנות עץ (AST)</span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {examples.map((ex, idx) => (
              <div
                key={ex.code}
                className={`flex flex-col justify-between gap-2.5 p-4 ${activeCard(
                  beatIndex === idx,
                  'border-amber-400 bg-amber-500/15 text-amber-50 shadow-amber-500/20',
                )}`}
              >
                <span className="self-start rounded bg-amber-500/25 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                  {ex.tag}
                </span>
                <CodeBox className="border-amber-400/50 bg-slate-950 font-bold text-amber-200">
                  {ex.code}
                </CodeBox>
                <p className="text-xs leading-relaxed text-slate-200">{ex.why}</p>
              </div>
            ))}
          </div>
          <div className="mx-auto flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-3 py-1.5 text-[11px] text-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>טיפ: אם כל מילה לבד חוקית אבל ההרכבה שלהן לא תקינה, זו שגיאת תחביר (Syntax).</span>
          </div>
        </div>
      );
    }

    case 'errors-semantic': {
      const examples = [
        {
          code: 'msg = "hi" - 3',
          tree: '-( "hi" [string] , 3 [int] )',
          why: 'העץ נבנה מצוין! אבל אי אפשר לחסר מספר מתוך מחרוזת (Type Mismatch).',
          tag: 'אי־התאמת טיפוסים',
        },
        {
          code: 'ans = missingVar + 1',
          tree: '+( missingVar [???] , 1 [int] )',
          why: 'תחבירית השורה מושלמת — אבל missingVar לא הוכרז בטבלת הסמלים.',
          tag: 'משתנה לא מוצהר',
        },
      ];
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-4 px-4 py-5 sm:px-8">
          <div className="flex items-center justify-center gap-2 text-sm font-bold text-purple-300">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <span>שלב 3: המבנה תקין — אבל ה־Semantic Analyzer תופס סתירה במשמעות</span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {examples.map((ex, idx) => (
              <div
                key={ex.code}
                className={`flex flex-col gap-2.5 p-4 ${activeCard(
                  beatIndex === idx,
                  'border-purple-400 bg-purple-500/15 text-purple-50 shadow-purple-500/20',
                )}`}
              >
                <span className="self-start rounded bg-purple-500/25 px-2 py-0.5 text-[11px] font-bold text-purple-200">
                  {ex.tag}
                </span>
                <CodeBox className="border-purple-400/50 bg-slate-950 font-bold text-purple-200">
                  {ex.code}
                </CodeBox>
                <CodeBox className="border-slate-700 bg-slate-900 text-xs text-slate-300">
                  {ex.tree}
                </CodeBox>
                <p className="text-xs leading-relaxed text-slate-200">{ex.why}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'errors-runtime-checklist': {
      const checks = [
        {n: '1', q: 'כל הטוקנים חוקיים לבד?', no: 'Lexical', cls: 'text-rose-300 border-rose-400/40 bg-rose-500/10'},
        {n: '2', q: 'הסדר בונה עץ AST תקין?', no: 'Syntax', cls: 'text-amber-300 border-amber-400/40 bg-amber-500/10'},
        {n: '3', q: 'משתנים הוכרזו והטיפוסים תקינים?', no: 'Semantic', cls: 'text-purple-300 border-purple-400/40 bg-purple-500/10'},
        {n: '4', q: 'תלוי בערך שמגיע רק בהרצה?', no: 'Runtime', cls: 'text-cyan-300 border-cyan-400/40 bg-cyan-500/10'},
      ];
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-4 px-4 py-4 sm:px-8">
          <div
            className={`mx-auto flex max-w-2xl flex-col items-center gap-2 rounded-xl border p-3.5 text-center ${activeCard(
              beatIndex === 0,
              'border-cyan-400 bg-cyan-500/15 text-cyan-50',
            )}`}
          >
            <span className="text-xs font-bold text-cyan-300">
              כאשר הערך מגיע רק מהקלט — אף שלב הידור לא יכול לדעת אותו!
            </span>
            <Ltr className="text-sm font-bold text-white">
              avg = sum / askCount() &nbsp;|&nbsp; cell = grid[askUser()]
            </Ltr>
          </div>

          <div
            className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${
              beatIndex === 1 ? 'opacity-100' : 'opacity-70'
            } transition-opacity duration-300`}
          >
            {checks.map((c) => (
              <div key={c.n} className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${c.cls}`}>
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/30 font-mono text-xs font-bold">
                    {c.n}
                  </span>
                  <span className="text-xs font-bold text-white">{c.q}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1 text-[11px] font-bold">
                  <ArrowLeft className="h-3 w-3 opacity-70" aria-hidden="true" />
                  <Ltr>{c.no}</Ltr>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'ci-compiler-lane': {
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-5 px-4 py-5 sm:px-8">
          <div
            className={`rounded-2xl border p-4 ${activeCard(
              beatIndex === 0,
              'border-sky-400 bg-sky-500/15 text-sky-50',
            )}`}
          >
            <div className="mb-2 flex items-center gap-2 text-xs font-bold text-sky-300">
              <FileCode2 className="h-4 w-4" aria-hidden="true" />
              <span>שלב א׳: הידור (Compile Time) — ללא קלט משתמש!</span>
            </div>
            <div dir="ltr" className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold sm:text-sm">
              <span className="rounded-lg border border-slate-500 bg-slate-900 px-3 py-2 text-white">source.c</span>
              <span className="text-sky-300">→</span>
              <span className="rounded-lg border border-sky-400 bg-sky-500/30 px-4 py-2 text-sky-100">Compiler</span>
              <span className="text-sky-300">→</span>
              <span className="rounded-lg border border-emerald-400 bg-emerald-500/20 px-3 py-2 text-emerald-200">
                app.exe
              </span>
            </div>
          </div>

          <div
            className={`rounded-2xl border p-4 ${activeCard(
              beatIndex === 1,
              'border-emerald-400 bg-emerald-500/15 text-emerald-50',
            )}`}
          >
            <div className="mb-2 flex items-center gap-2 text-xs font-bold text-emerald-300">
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>שלב ב׳: הרצה (Run Time) — לא צריך קוד מקור!</span>
            </div>
            <div dir="ltr" className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold sm:text-sm">
              <span className="rounded-lg border border-emerald-400 bg-emerald-500/20 px-3 py-2 text-emerald-200">
                app.exe
              </span>
              <span className="text-slate-400">+</span>
              <span className="rounded-lg border border-amber-400 bg-amber-500/20 px-3 py-2 text-amber-200">
                user input
              </span>
              <span className="text-emerald-300">→</span>
              <span className="rounded-lg border border-slate-400 bg-slate-900 px-3 py-2 text-white">output</span>
            </div>
          </div>
        </div>
      );
    }

    case 'ci-interpreter-lane': {
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-5 px-4 py-5 sm:px-8">
          <div
            className={`rounded-2xl border p-5 ${activeCard(
              beatIndex === 0,
              'border-violet-400 bg-violet-500/15 text-violet-50',
            )}`}
          >
            <div className="mb-3 flex items-center justify-center gap-2 text-xs font-bold text-violet-300">
              <Terminal className="h-4 w-4" aria-hidden="true" />
              <span>קוד המקור והקלט נכנסים יחד באותו הרגע!</span>
            </div>
            <div dir="ltr" className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold sm:text-sm">
              <div className="flex flex-col gap-2">
                <span className="rounded-lg border border-slate-500 bg-slate-900 px-3 py-1.5 text-center text-white">
                  source.py
                </span>
                <span className="rounded-lg border border-amber-400 bg-amber-500/20 px-3 py-1.5 text-center text-amber-200">
                  user input
                </span>
              </div>
              <span className="text-xl text-violet-300">→</span>
              <span className="rounded-xl border-2 border-violet-400 bg-violet-500/30 px-5 py-4 text-violet-100">
                Interpreter
              </span>
              <span className="text-xl text-violet-300">→</span>
              <span className="rounded-lg border border-emerald-400 bg-emerald-500/20 px-3 py-2 text-emerald-200">
                output
              </span>
            </div>
          </div>

          <div
            className={`mx-auto flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold ${activeCard(
              beatIndex === 1,
              'border-rose-400 bg-rose-500/15 text-rose-200',
            )}`}
          >
            <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>לא נוצר קובץ Executable — המפרש מבצע את התוכנית בעצמו שורה אחר שורה.</span>
          </div>
        </div>
      );
    }

    case 'ci-shared-frontend': {
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-4 px-4 py-5 sm:px-8">
          <div
            className={`mx-auto w-full max-w-2xl rounded-2xl border-2 p-4 text-center ${activeCard(
              beatIndex === 0,
              'border-sky-400 bg-sky-500/20 text-sky-50',
            )}`}
          >
            <div className="mb-2 text-xs font-bold text-sky-300">משותף לשניהם — Front End</div>
            <div dir="ltr" className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
              <span className="rounded-lg bg-slate-950/70 px-3 py-1.5 text-sky-200">Lexical Analysis</span>
              <span className="text-sky-300">→</span>
              <span className="rounded-lg bg-slate-950/70 px-3 py-1.5 text-sky-200">Syntax (AST)</span>
              <span className="text-sky-300">→</span>
              <span className="rounded-lg bg-slate-950/70 px-3 py-1.5 text-sky-200">Semantic</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className={`rounded-xl border p-4 text-center ${activeCard(
                beatIndex === 1,
                'border-emerald-400 bg-emerald-500/15 text-emerald-100',
              )}`}
            >
              <Ltr className="text-sm font-bold text-emerald-300">Compiler</Ltr>
              <p className="mt-1 text-xs text-slate-200">מייצר קוד מכונה, מקצה רגיסטרים ושומר executable.</p>
            </div>
            <div
              className={`rounded-xl border p-4 text-center ${activeCard(
                beatIndex === 1,
                'border-violet-400 bg-violet-500/15 text-violet-100',
              )}`}
            >
              <Ltr className="text-sm font-bold text-violet-300">Interpreter</Ltr>
              <p className="mt-1 text-xs text-slate-200">מבצע ישירות את ה־AST על גבי הקלט של המשתמש.</p>
            </div>
          </div>
        </div>
      );
    }

    case 'ci-edit-one-line': {
      const cols = [
        {
          title: 'משותף לשניהם',
          icon: RefreshCw,
          color: 'border-sky-400 bg-sky-500/15 text-sky-100',
          items: ['לנתח את השורה מחדש', 'לבדוק תחביר וטיפוסים מחדש'],
        },
        {
          title: 'רק ב־Compiler',
          icon: Cpu,
          color: 'border-emerald-400 bg-emerald-500/15 text-emerald-100',
          items: ['להדר מחדש לפני ההרצה', 'לשמור קובץ הרצה חדש (exe)'],
        },
        {
          title: 'רק ב־Interpreter',
          icon: Play,
          color: 'border-violet-400 bg-violet-500/15 text-violet-100',
          items: ['להריץ שוב עם המקור החדש', 'אין שלב יצירת קובץ בינארי'],
        },
      ];
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-4 px-4 py-5 sm:px-8">
          <div className="text-center text-xs font-bold text-amber-300">
            שינינו שורה אחת בקובץ <Ltr className="text-white">billing.src</Ltr> — מה צריך לעשות?
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {cols.map((col, idx) => {
              const Icon = col.icon;
              return (
                <div key={col.title} className={`flex flex-col gap-2.5 p-4 ${activeCard(beatIndex === idx, col.color)}`}>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{col.title}</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-100">
                    {col.items.map((item) => (
                      <li key={item} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 'ci-runtime-and-ir-hub': {
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-4 px-4 py-4 sm:px-8">
          <div
            className={`rounded-xl border p-3.5 ${activeCard(
              beatIndex === 0,
              'border-amber-400 bg-amber-500/15 text-amber-50',
            )}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <span>מלכודת קלאסית: Compiler אינו יודע את ערך הקלט!</span>
              </div>
              <Ltr className="rounded bg-slate-950 px-2 py-1 text-xs font-bold text-amber-200">
                k = askDivisor(); share = 50 / k;
              </Ltr>
            </div>
            <p className="mt-1.5 text-xs text-slate-200">
              ההידור עובר בהצלחה! אם המשתמש יכניס <Ltr>0</Ltr>, תופיע שגיאת חלוקה באפס רק בזמן ריצה.
            </p>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${activeCard(
              beatIndex === 1,
              'border-transparent bg-transparent p-0 shadow-none scale-100',
            )}`}
          >
            <div className="rounded-xl border border-rose-400/40 bg-rose-950/35 p-3.5 text-center">
              <div className="text-xs font-bold text-rose-300">בלי IR: כל שפה × כל מעבד</div>
              <div className="mt-1 font-mono text-2xl font-bold text-white" dir="ltr">
                3 × 3 = 9
              </div>
              <p className="mt-1 text-[11px] text-slate-300">9 מהדרים שלמים — כפילות ענקית</p>
            </div>
            <div className="rounded-xl border border-emerald-400/50 bg-emerald-950/35 p-3.5 text-center">
              <div className="text-xs font-bold text-emerald-300">עם IR אחיד באמצע: מוסיפים מודול אחד</div>
              <div className="mt-1 font-mono text-2xl font-bold text-white" dir="ltr">
                3 + 3 = 6
              </div>
              <p className="mt-1 text-[11px] text-slate-300">שפות (C/Java/Rust) ↔ IR ↔ מעבדים (x86/ARM/RISC-V)</p>
            </div>
          </div>
        </div>
      );
    }

    case 'storyboard':
    default: {
      const block = scene.storyboardBlock;
      const steps = block?.worked_steps ?? [];
      const activeStep = steps.length > 0 ? steps[Math.min(beatIndex, steps.length - 1)] : null;
      return (
        <div dir="rtl" className="flex h-full flex-col justify-center gap-4 px-5 py-6 sm:px-10">
          <div className="flex items-center justify-center gap-2 text-xs font-bold text-sky-300">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{scene.titleHe}</span>
          </div>

          {activeStep ? (
            <div className="mx-auto w-full max-w-2xl space-y-3 rounded-2xl border border-sky-400/40 bg-slate-900/90 p-5">
              <div className="text-xs font-bold text-amber-300">
                שלב {activeStep.step_num} מתוך {steps.length}
              </div>
              <CodeBox className="border-slate-600 bg-slate-950 font-semibold text-sky-200">
                {activeStep.state_ltr}
              </CodeBox>
              <p className="text-center text-sm leading-relaxed text-slate-100">
                <IsolatedProse
                  text={activeStep.explanation.he}
                  enTerms={activeStep.explanation.en_terms}
                  ltrClassName="font-semibold text-sky-300"
                />
              </p>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-2xl space-y-3 rounded-2xl border border-slate-700 bg-slate-900/90 p-5 text-center">
              <p className="text-sm leading-7 text-slate-100 sm:text-base">
                <IsolatedProse
                  text={scene.narrationHe}
                  enTerms={scene.enTerms}
                  ltrClassName="font-semibold text-sky-300"
                />
              </p>
              {scene.exampleLtr && (
                <CodeBox className="border-sky-400/35 bg-slate-950 font-bold text-sky-200">
                  {scene.exampleLtr}
                </CodeBox>
              )}
            </div>
          )}
        </div>
      );
    }
  }
}
