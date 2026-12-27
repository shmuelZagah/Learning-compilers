# QA Report: <topic_id> (<title_en>)

## 1. Gate Status
- Overall Status: `PASS` | `FAIL`
- Schema Validation (`ajv`): `PASS` | `FAIL`
- Cross-Reference Integrity (`verify_coverage.ts`): `PASS` | `FAIL`
- Deterministic Grader Suite (`verify_graders.ts`): `X/Y` passed
- BiDi / RTL Boundary Lint (`check_bidi.ts`): `0` violations

## 2. Source Deck & Exam Audit
- PDF File: `<filename>.pdf` (<page_count> PDF pages)
- Slide-Number Anomalies Found: <exact list or `None`>
- Uncovered Exam Questions Checked: <exact `exam_id:question_num` references>

## 3. Syllabus & Subtopic Completeness Table
| Subtopic ID | Slide Pages | Teaching Blocks | Challenges (Basic / Edge / Trap / Exam) | Boss Gate | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |

## 4. Concept, Trap & Missing-Slide-Item Reconciliation
- Total concepts mapped: `N` (every concept linked to `>= 1` teaching block and `>= 2` challenges)
- Total traps mapped: `M` (every trap has a minimal LTR counterexample + linked `trap`/`exam_level` challenge)
- Missing slide items resolved in teaching modules: `<list of gap.* IDs or None>`

## 5. Deterministic Grading Audit
- Deterministic challenges: `D / Total` (`rubric_guided` count + justification for each)
- Canonical solution verification: every solution scores `100%`
- Trap distractor verification: every trap input triggers the expected error/explanation

## 6. BiDi / RTL & Terminology Verification
- Hebrew UI chrome (`dir="rtl"`): verified
- English technical terms preserved verbatim: `<verified count>`
- Reversed brackets / minus signs / assignments detected: `0`

## 7. Open Blockers & Sign-Off
- Blockers remaining before runtime integration: `None` | `<exact list>`
