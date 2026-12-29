import type {Room, TeachingBlock} from '../../content/types';
import {ROOM_LESSONS} from './rooms';
import type {LessonScene, LessonVideo} from './types';

/**
 * Bespoke animated video lessons for Floor 00 (00-intro).
 *
 * ZERO-SPOILER RULE:
 * Every code sample, identifier, value, and diagram below is freshly invented
 * and NEVER appears in any Floor 00 task station, workshop challenge, or door riddle.
 */
const FLOOR_00_VIDEOS: Record<string, LessonVideo> = {
  '00-intro.pipeline-and-errors': {
    roomId: '00-intro.pipeline-and-errors',
    titleHe: 'סרטון הסבר: איך מהדר עובד ואיך מזהים כל שגיאה',
    subtitleHe: 'כל הכללים הנדרשים לתחנות ולחידת הדלת — עם דוגמאות מקוריות בלבד',
    isBespoke: true,
    zeroSpoilerNoteHe:
      'כל הדוגמאות בסרטון הן חדשות ומקוריות — אף דוגמה מהמשימות או מחידת הדלת אינה מופיעה כאן.',
    scenes: [
      {
        id: 'p1-overview',
        titleHe: 'קו הייצור של המהדר: Front End ו־Back End',
        durationSec: 18,
        visualId: 'pipeline-overview',
        narrationHe:
          'מהדר אינו מתרגם קוד בקפיצה אחת. הוא מעביר את הקוד דרך שרשרת של תחנות, כשכל תחנה מקבלת ייצוג פשוט ומוציאה ייצוג עשיר ומובנה יותר. שלוש התחנות הראשונות — Lexical Analysis, Syntax Analysis ו־Semantic Analysis — נקראות יחד Front End ותפקידן להבין ולבדוק את קוד המקור. באמצע עומד ייצוג ביניים (IR). התחנות האחרונות — אופטימיזציה, בחירת הוראות מכונה והקצאת רגיסטרים — נקראות Back End ותפקידן לייצר קוד יעיל לשפת היעד.',
        takeawayHe:
          'כלל זהב: בדיקות של קוד המקור (תווים, מבנה, משתנים וטיפוסים) שייכות ל־Front End. יצירת קוד מכונה, בחירת הוראות והקצאת רגיסטרים שייכות ל־Back End.',
        enTerms: ['Front End', 'Back End', 'IR', 'Lexical Analysis', 'Syntax Analysis', 'Semantic Analysis'],
        beats: [
          {at: 0, labelHe: 'קלט תווים'},
          {at: 0.25, labelHe: 'Front End: ניתוח'},
          {at: 0.55, labelHe: 'גשר IR'},
          {at: 0.78, labelHe: 'Back End: ייצור קוד'},
        ],
      },
      {
        id: 'p2-trace',
        titleHe: 'צפו בשורה חדשה משתנה בכל תחנה',
        durationSec: 20,
        visualId: 'pipeline-trace-fresh',
        narrationHe:
          'נעקוב אחרי שורה חדשה לגמרי: total = price + 2 * tax. בשלב Lexical Analysis (הסורק) השורה נחתכת למילים בעלות משמעות שנקראות Tokens — נקבל Token Stream. בשלב Syntax Analysis (המנתח) בונים מהטוקנים עץ תחבירי, AST, שמייצג את סדר הפעולות. בשלב Semantic Analysis מדביקים לעץ טיפוסים ובודקים משמעות — מתקבל Typed AST. אחר כך נוצר קוד ביניים פשוט (IR) עם משתנים זמניים, ורק בסוף ה־Back End מייצר קוד מכונה (Target Code) של המעבד.',
        takeawayHe:
          'זיכרו את התוצר של כל תחנה: Lexical → Token Stream | Syntax → AST | Semantic → Typed AST | Code Generation → Target Code.',
        exampleLtr: 'total = price + 2 * tax',
        enTerms: ['Token Stream', 'AST', 'Typed AST', 'IR', 'Target Code'],
        beats: [
          {at: 0, labelHe: 'תווים גולמיים'},
          {at: 0.22, labelHe: 'Token Stream'},
          {at: 0.45, labelHe: 'AST'},
          {at: 0.68, labelHe: 'Typed AST + IR'},
          {at: 0.86, labelHe: 'Target Code'},
        ],
      },
      {
        id: 'p3-lexical',
        titleHe: 'שגיאה 1: מתי זה Lexical Error?',
        durationSec: 18,
        visualId: 'errors-lexical',
        narrationHe:
          'הבדיקה הראשונה היא תמיד של ה־Lexer: האם אפשר בכלל לחתוך את הטקסט למילים חוקיות (Tokens)? אם יש תו לא חוקי כמו @, או מזהה שמתחיל בספרה כמו 9meters, או מספר שבור עם שתי נקודות כמו 2.7.1, או מחרוזת שנפתחה במרכאות ולא נסגרה עד סוף השורה כמו note = "hello — ה־Lexer נתקע כבר בשלב הראשון ולכן מדווח Lexical Error.',
        takeawayHe:
          'סימן זיהוי ל־Lexical Error: תו אסור, מזהה שמתחיל בספרה, מספר עם שתי נקודות עשרוניות, או מחרוזת ללא מרכאות סוגרות.',
        exampleLtr: 'tag = 9meters  |  ratio = 2.7.1  |  note = "hello',
        enTerms: ['Lexer', 'Lexical Error', 'Token'],
        beats: [
          {at: 0, labelHe: 'מזהה פסול'},
          {at: 0.35, labelHe: 'מספר שבור'},
          {at: 0.68, labelHe: 'מחרוזת לא סגורה'},
        ],
      },
      {
        id: 'p4-syntax',
        titleHe: 'שגיאה 2: מתי זה Syntax Error?',
        durationSec: 18,
        visualId: 'errors-syntax',
        narrationHe:
          'נניח שכל Token בפני עצמו תקין לחלוטין! עכשיו ה־Parser בודק את הסדר והדקדוק. למשל בשורה dist = 5 km יש שני ערכים חוקיים (המספר 5 והמזהה km) אבל חסר ביניהם אופרטור. בשורה val = * 4 חסר ארגומנט משמאל לאופרטור. בשורה res = (a + b חסר סוגר סוגר. בכל המקרים האלה כל המילים חוקיות, אבל אי אפשר לבנות עץ AST — לכן זו Syntax Error.',
        takeawayHe:
          'סימן זיהוי ל־Syntax Error: כל הטוקנים תקינים לבד, אבל חסר אופרטור, חסר סוגר, או שסדר הטוקנים לא מתאים לכללי הדקדוק.',
        exampleLtr: 'dist = 5 km  |  val = * 4  |  res = (a + b',
        enTerms: ['Parser', 'Syntax Error', 'AST'],
        beats: [
          {at: 0, labelHe: 'אופרטור חסר'},
          {at: 0.36, labelHe: 'אופרנד חסר'},
          {at: 0.7, labelHe: 'סוגר לא סגור'},
        ],
      },
      {
        id: 'p5-semantic',
        titleHe: 'שגיאה 3: מתי זה Semantic Error?',
        durationSec: 18,
        visualId: 'errors-semantic',
        narrationHe:
          'אם הצלחנו לבנות עץ AST תקין, עוברים ל־Semantic Analysis שבודק משמעות וחוקי שפה. כאן בודקים שכל משתנה הוכרז לפני השימוש (למשל ans = missingVar + 1), ושהטיפוסים מתאימים לפעולה (למשל אי אפשר לחסר מספר ממחרוזת כמו msg = "hi" - 3, או להכפיל boolean במספר כמו count = true * 8). התחביר נראה מעולה, אבל ההיגיון והטיפוסים נכשלים!',
        takeawayHe:
          'סימן זיהוי ל־Semantic Error: המבנה חוקי תחבירית, אבל משתנה לא הוגדר או שיש אי־התאמת טיפוסים (כמו מספר מול מחרוזת).',
        exampleLtr: 'msg = "hi" - 3  |  ans = missingVar + 1',
        enTerms: ['Semantic Error', 'Type Mismatch'],
        beats: [
          {at: 0, labelHe: 'אי־התאמת טיפוסים'},
          {at: 0.5, labelHe: 'משתנה לא מוצהר'},
        ],
      },
      {
        id: 'p6-runtime',
        titleHe: 'שגיאה 4: Runtime Error + צ׳קליסט 4 השלבים',
        durationSec: 20,
        visualId: 'errors-runtime-checklist',
        narrationHe:
          'ומה אם כל המילים חוקיות, המבנה תקין, וגם כל הטיפוסים מתאימים — כמו avg = sum / askCount() או cell = grid[askUser()]? המהדר לא יודע מה המשתמש יקליד בזמן ההרצה! אולי askCount() יחזיר אפס, אולי askUser() יחזיר אינדקס מחוץ לגבולות המערך. לכן זו שגיאת Runtime. כדי לפתור כל שאלה בקומה הזו בלי לנחש, שאלו תמיד לפי הסדר: קודם, האם כל הטוקנים חוקיים? אם לא, זו Lexical Error. שנית, האם סדר הטוקנים בונה עץ תקין? אם לא, זו Syntax Error. שלישית, האם המשתנים הוגדרו והטיפוסים מתאימים? אם לא, זו Semantic Error. ורביעית, אם הכול תקין והבעיה תלויה בערך שיגיע רק בהרצה, זו Runtime Error.',
        takeawayHe:
          'חפשו תמיד את השלב המוקדם ביותר שתופס את השגיאה! עברו לפי הסדר: Lexical, אחר כך Syntax, אחר כך Semantic, ורק בסוף Runtime.',
        exampleLtr: 'avg = sum / askCount()  |  cell = grid[askUser()]',
        enTerms: ['Runtime Error', 'Lexical', 'Syntax', 'Semantic', 'Runtime'],
        beats: [
          {at: 0, labelHe: 'ערך לא ידוע בזמן הידור'},
          {at: 0.45, labelHe: 'צ׳קליסט 4 השלבים'},
        ],
      },
    ],
  },
  '00-intro.compiler-vs-interpreter': {
    roomId: '00-intro.compiler-vs-interpreter',
    titleHe: 'סרטון הסבר: Compiler מול Interpreter והיתרון של IR',
    subtitleHe: 'איך מריצים קוד בשתי הגישות, מה משותף להן, ולמה קוד ביניים חוסך המון עבודה',
    isBespoke: true,
    zeroSpoilerNoteHe:
      'כל הדוגמאות בסרטון הן חדשות ומקוריות — אף דוגמה מהמשימות או מחידת הדלת אינה מופיעה כאן.',
    scenes: [
      {
        id: 'ci1-compiler',
        titleHe: 'איך עובד Compiler?',
        durationSec: 16,
        visualId: 'ci-compiler-lane',
        narrationHe:
          'Compiler מתנהג כמו מתרגם שמתרגם ספר שלם מראש. בזמן ההידור הוא מקבל רק את קוד המקור — הוא לא צריך את הקלט של המשתמש! הוא מבצע ניתוח, מקצה רגיסטרים ובונה קובץ הרצה עצמאי (Executable). רק בשלב שני ומאוחר יותר, המשתמש מריץ את קובץ ההרצה על הקלט שלו — ובשלב הזה כבר לא צריך את קוד המקור או את המהדר.',
        takeawayHe:
          'Compiler: לא צריך את קלט התוכנית בזמן ההידור, ומייצר קובץ Executable עצמאי להרצה חוזרת.',
        exampleLtr: 'source.c  ->  [Compiler]  ->  app.exe  (+ input -> output)',
        enTerms: ['Compiler', 'Executable'],
        beats: [
          {at: 0, labelHe: 'שלב א׳: הידור מקור בלבד'},
          {at: 0.55, labelHe: 'שלב ב׳: הרצת executable על קלט'},
        ],
      },
      {
        id: 'ci2-interpreter',
        titleHe: 'איך עובד Interpreter?',
        durationSec: 16,
        visualId: 'ci-interpreter-lane',
        narrationHe:
          'Interpreter עובד אחרת: כמו מתורגמן שמתרגם ומבצע משפט אחר משפט בזמן אמת. כדי לעבוד הוא חייב לקבל את קוד המקור ואת הקלט של המשתמש ביחד. הוא לא מייצר קובץ הרצה נפרד, אלא מנתח ומבצע את התוכנית בעצמו ומחזיר ישירות את הפלט.',
        takeawayHe:
          'Interpreter: מקבל קוד מקור + קלט יחד, ומבצע את התוכנית בעצמו ללא קובץ Executable.',
        exampleLtr: 'source.py + input  ->  [Interpreter]  ->  output',
        enTerms: ['Interpreter'],
        beats: [
          {at: 0, labelHe: 'מקור + קלט נכנסים יחד'},
          {at: 0.55, labelHe: 'ביצוע ישיר ללא executable'},
        ],
      },
      {
        id: 'ci3-shared',
        titleHe: 'מה משותף לשניהם? ה־Front End!',
        durationSec: 16,
        visualId: 'ci-shared-frontend',
        narrationHe:
          'למרות ההבדל בתוצר, גם Compiler וגם Interpreter חייבים להבין קודם מה המתכנת כתב. לכן שניהם חולקים בדרך כלל את ה־Front End: Lexical Analysis (פירוק לטוקנים), Syntax Analysis (בניית AST) ו־Semantic Analysis (בדיקת טיפוסים והצהרות). ההבדל מתחיל רק אחרי שמבינים את הקוד: האם לתרגם אותו לקוד יעד או לבצע אותו ישירות.',
        takeawayHe:
          'החלק המשותף ל־Compiler ול־Interpreter הוא ה־Front End (למשל Lexical Analysis ובניית AST).',
        enTerms: ['Front End', 'Lexical Analysis', 'AST'],
        beats: [
          {at: 0, labelHe: 'שניהם מנתחים'},
          {at: 0.55, labelHe: 'הפיצול ב־Back End'},
        ],
      },
      {
        id: 'ci4-edit',
        titleHe: 'שינית שורה אחת בקוד — מה חייבים לעשות?',
        durationSec: 17,
        visualId: 'ci-edit-one-line',
        narrationHe:
          'דמיינו ששינינו שורה אחת בקובץ הקוד. בשתי הגישות חובה לנתח את השורה מחדש כדי להבין את השינוי. אבל מכאן הדרכים מתפצלות: ב־Compiler חייבים להדר מחדש ולשמור קובץ הרצה חדש לפני שמריצים — אחרת נריץ את הקובץ הישן! ב־Interpreter פשוט מריצים שוב עם קובץ המקור המעודכן, בלי שלב שמירת קובץ הרצה.',
        takeawayHe:
          'משותף לשניהם: לנתח את השורה מחדש. רק ב־Compiler: להדר מחדש ולשמור קובץ הרצה. רק ב־Interpreter: להריץ ישירות עם המקור החדש.',
        exampleLtr: 'edit line 14  ->  re-parse (Both) | rebuild exe (Compiler) | re-run src (Interpreter)',
        enTerms: ['Compiler', 'Interpreter'],
        beats: [
          {at: 0, labelHe: 'משותף: ניתוח מחדש'},
          {at: 0.42, labelHe: 'Compiler: הידור ושמירה'},
          {at: 0.72, labelHe: 'Interpreter: הרצה ישירה'},
        ],
      },
      {
        id: 'ci5-runtime-ir',
        titleHe: 'מלכודת חלוקה באפס + למה IR משנה הכול',
        durationSec: 20,
        visualId: 'ci-runtime-and-ir-hub',
        narrationHe:
          'שימו לב לשתי נקודות מבחן קריטיות. ראשונה: נניח שיש בקוד k = askDivisor(); share = 50 / k;. מה יקרה ב־Compiler? הוא מסיים להדר בהצלחה! מפני שערך המשתנה k מגיע רק מהקלט בזמן ריצה, אין למהדר שום דרך לדעת אם הוא יהיה אפס. השגיאה תתגלה רק בזמן ריצה. נקודה שנייה: למה שמים IR באמצע? דמיינו 3 שפות מקור (C, Java, Rust) ו־3 מעבדים (x86, ARM, RISC-V). בלי IR צריך לכתוב 3 כפול 3, כלומר 9 מהדרים שלמים! עם IR אחיד באמצע כותבים רק 3 Front Ends ועוד 3 Back Ends — סך הכול 6 מודולים בלבד.',
        takeawayHe:
          'IR מפריד בין שפת המקור לשפת היעד והופך M×N מהדרים שלמים ל־M+N מודולים בלבד. שגיאות שתלויות בקלט אינן נתפסות בהידור.',
        exampleLtr: '3 langs × 3 CPUs = 9  vs  3 + 3 = 6 (with IR)',
        enTerms: ['IR', 'Front End', 'Back End', 'Compiler'],
        beats: [
          {at: 0, labelHe: 'הידור עובר, שגיאה בהרצה'},
          {at: 0.48, labelHe: 'M×N לעומת M+N עם IR'},
        ],
      },
    ],
  },
};

export function hasBespokeLessonVideo(roomId: string): boolean {
  return Boolean(ROOM_LESSONS[roomId]?.length || FLOOR_00_VIDEOS[roomId]);
}

function estimateSceneDurationSec(block: TeachingBlock): number {
  const words = (block.content.he + (block.en_definition_box ?? '')).split(/\s+/).length;
  const stepsBonus = (block.worked_steps?.length ?? 0) * 6;
  return Math.max(12, Math.min(40, Math.round(words * 0.45 + 8 + stepsBonus)));
}

function fromMotion(room: Room, authored: (typeof ROOM_LESSONS)[string]): LessonVideo {
  return {
    roomId: room.room_id,
    titleHe: `שיעור מונפש: ${room.title_he}`,
    subtitleHe: 'אנימציה, לוח חוקים ושאלה אחרי כל שלב',
    isBespoke: true,
    zeroSpoilerNoteHe: 'הדוגמאות בשיעור שונות מאלה שבתחנות התרגול.',
    scenes: authored.map((s, i) => ({
      id: `${room.room_id}#${i}`,
      titleHe: s.titleHe,
      durationSec: s.durationSec,
      visualId: 'storyboard',
      narrationHe: s.captions.map((c) => c.he).join(' '),
      takeawayHe: s.rules.map((r) => r.he).join(' · '),
      beats: s.captions.map((c) => ({at: c.at, labelHe: c.he})),
    })),
  };
}

/**
 * Returns the bespoke animated explainer video when authored for a room,
 * or builds a synchronized animated storyboard video from the room's teaching blocks.
 */
export function buildLessonVideoForRoom(
  room: Room,
  blocks: TeachingBlock[],
): LessonVideo {
  const authored = ROOM_LESSONS[room.room_id];
  if (authored?.length) return fromMotion(room, authored);
  const bespoke = FLOOR_00_VIDEOS[room.room_id];
  if (bespoke) return bespoke;

  const scenes: LessonScene[] = blocks.map((block, idx) => {
    const steps = block.worked_steps ?? [];
    const beats =
      steps.length > 0
        ? steps.map((s, sIdx) => ({
            at: sIdx / steps.length,
            labelHe: `שלב ${s.step_num}`,
          }))
        : [
            {at: 0, labelHe: 'מושג מרכזי'},
            {at: 0.55, labelHe: 'הגדרה ויישום'},
          ];

    return {
      id: `sb-${idx}-${block.id}`,
      titleHe: block.title_he,
      durationSec: estimateSceneDurationSec(block),
      visualId: 'storyboard',
      narrationHe: block.content.he,
      takeawayHe: block.en_definition_box
        ? `הגדרה פורמלית: ${block.en_definition_box}`
        : `חומר חדר ${room.title_he} — שלב ${idx + 1} מתוך ${blocks.length}`,
      exampleLtr: block.content.ltr_block,
      enTerms: block.content.en_terms,
      beats,
      storyboardBlock: block,
    };
  });

  return {
    roomId: room.room_id,
    titleHe: `מצגת הסבר מונפשת: ${room.title_he}`,
    subtitleHe: 'סיכום אינטראקטיבי אוטומטי מתוך בלוקי ההוראה של החדר',
    isBespoke: false,
    zeroSpoilerNoteHe:
      'מבוסס על חומר ההוראה של החדר (דוגמאות תרגול פרטניות מופיעות רק בתחנות המשימה).',
    scenes,
  };
}

export function getAllBespokeVideos(): LessonVideo[] {
  return Object.values(FLOOR_00_VIDEOS);
}
