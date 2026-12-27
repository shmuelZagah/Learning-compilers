# 00_FILE_TREE: מפת הקבצים

הקבצים כאן שטוחים (בלי תיקיות). הנתיב המקורי של כל קובץ מקודד בשמו: התו `__` מחליף כל `/`.

לדוגמה: `curriculum__packs__lesson_pack_01-lexical.json` הוא `curriculum/packs/lesson_pack_01-lexical.json`.

**חשוב לקוד:** כל הנתיבים בתוך הפרויקט (למשל ב־`content_manifest.json` וב־`game/building.json`) הם הנתיבים המקוריים. בנו את העץ המקורי לפני הטעינה: הריצו `python3 restore_tree.py` (נמצא לצד הקבצים) או צרו את התיקיות ידנית לפי הטבלה למטה.

## עץ התיקיות המקורי

```
./
    README.md
    content_manifest.json
curriculum/
    coverage_matrix.json
    syllabus.json
curriculum/packs/
    lesson_pack_00-intro.json
    lesson_pack_01-lexical.json
    lesson_pack_02-parsing-topdown.json
    lesson_pack_02-recursive-descent.json
    lesson_pack_03-ll-parsing.json
    lesson_pack_04-lr-parsing.json
    lesson_pack_05-semantic-sdt.json
    lesson_pack_06-ir-codegen.json
    lesson_pack_07-runtime-env.json
    lesson_pack_08-basic-blocks.json
    lesson_pack_09-global-opt.json
    lesson_pack_10-memory-oop.json
game/
    building.json
    levels.json
qa/
    QA_REPORT_TEMPLATE.md
    validation_report.md
schemas/
    coverage_matrix.schema.json
    lesson_pack.schema.json
    syllabus.schema.json
    types.ts
sources/
    manifest.json
sources/exams/
    CompEnFall26B_0.pdf
    CompFall26B_0.pdf
    Term A - form 0.pdf
    exam_he_form0.pdf
sources/slides/
    00-intro.pdf
    01-lexical.pdf
    02-parsing-topdown.pdf
    03-parsing-bottomup.pdf
    04-semantic.pdf
    05-intermediate.pdf
    06-codegen.pdf
    07-analysis.pdf
    08-optimizations.pdf
    09-activation.pdf
    10-memory+oop.pdf
tools/
    build_game.py
    engines.py
    validate.py
```

## טבלת מיפוי (שם שטוח -> נתיב מקורי)

| שם הקובץ כאן | נתיב מקורי |
|---|---|
| `README.md` | `README.md` |
| `content_manifest.json` | `content_manifest.json` |
| `curriculum__coverage_matrix.json` | `curriculum/coverage_matrix.json` |
| `curriculum__packs__lesson_pack_00-intro.json` | `curriculum/packs/lesson_pack_00-intro.json` |
| `curriculum__packs__lesson_pack_01-lexical.json` | `curriculum/packs/lesson_pack_01-lexical.json` |
| `curriculum__packs__lesson_pack_02-parsing-topdown.json` | `curriculum/packs/lesson_pack_02-parsing-topdown.json` |
| `curriculum__packs__lesson_pack_02-recursive-descent.json` | `curriculum/packs/lesson_pack_02-recursive-descent.json` |
| `curriculum__packs__lesson_pack_03-ll-parsing.json` | `curriculum/packs/lesson_pack_03-ll-parsing.json` |
| `curriculum__packs__lesson_pack_04-lr-parsing.json` | `curriculum/packs/lesson_pack_04-lr-parsing.json` |
| `curriculum__packs__lesson_pack_05-semantic-sdt.json` | `curriculum/packs/lesson_pack_05-semantic-sdt.json` |
| `curriculum__packs__lesson_pack_06-ir-codegen.json` | `curriculum/packs/lesson_pack_06-ir-codegen.json` |
| `curriculum__packs__lesson_pack_07-runtime-env.json` | `curriculum/packs/lesson_pack_07-runtime-env.json` |
| `curriculum__packs__lesson_pack_08-basic-blocks.json` | `curriculum/packs/lesson_pack_08-basic-blocks.json` |
| `curriculum__packs__lesson_pack_09-global-opt.json` | `curriculum/packs/lesson_pack_09-global-opt.json` |
| `curriculum__packs__lesson_pack_10-memory-oop.json` | `curriculum/packs/lesson_pack_10-memory-oop.json` |
| `curriculum__syllabus.json` | `curriculum/syllabus.json` |
| `game__building.json` | `game/building.json` |
| `game__levels.json` | `game/levels.json` |
| `qa__QA_REPORT_TEMPLATE.md` | `qa/QA_REPORT_TEMPLATE.md` |
| `qa__validation_report.md` | `qa/validation_report.md` |
| `schemas__coverage_matrix.schema.json` | `schemas/coverage_matrix.schema.json` |
| `schemas__lesson_pack.schema.json` | `schemas/lesson_pack.schema.json` |
| `schemas__syllabus.schema.json` | `schemas/syllabus.schema.json` |
| `schemas__types.ts` | `schemas/types.ts` |
| `sources__exams__CompEnFall26B_0.pdf` | `sources/exams/CompEnFall26B_0.pdf` |
| `sources__exams__CompFall26B_0.pdf` | `sources/exams/CompFall26B_0.pdf` |
| `sources__exams__Term A - form 0.pdf` | `sources/exams/Term A - form 0.pdf` |
| `sources__exams__exam_he_form0.pdf` | `sources/exams/exam_he_form0.pdf` |
| `sources__manifest.json` | `sources/manifest.json` |
| `sources__slides__00-intro.pdf` | `sources/slides/00-intro.pdf` |
| `sources__slides__01-lexical.pdf` | `sources/slides/01-lexical.pdf` |
| `sources__slides__02-parsing-topdown.pdf` | `sources/slides/02-parsing-topdown.pdf` |
| `sources__slides__03-parsing-bottomup.pdf` | `sources/slides/03-parsing-bottomup.pdf` |
| `sources__slides__04-semantic.pdf` | `sources/slides/04-semantic.pdf` |
| `sources__slides__05-intermediate.pdf` | `sources/slides/05-intermediate.pdf` |
| `sources__slides__06-codegen.pdf` | `sources/slides/06-codegen.pdf` |
| `sources__slides__07-analysis.pdf` | `sources/slides/07-analysis.pdf` |
| `sources__slides__08-optimizations.pdf` | `sources/slides/08-optimizations.pdf` |
| `sources__slides__09-activation.pdf` | `sources/slides/09-activation.pdf` |
| `sources__slides__10-memory+oop.pdf` | `sources/slides/10-memory+oop.pdf` |
| `tools__build_game.py` | `tools/build_game.py` |
| `tools__engines.py` | `tools/engines.py` |
| `tools__validate.py` | `tools/validate.py` |

## סדר קריאה מומלץ

1. `README.md` ו־`content_manifest.json`
2. `game/building.json` ו־`game/levels.json` (מבנה המשחק)
3. `curriculum/packs/*` (תוכן הלימוד והאתגרים)
4. `schemas/*` (הסכימות)
5. `sources/*` (מצגות ומבחנים, לעיון והפניות)
