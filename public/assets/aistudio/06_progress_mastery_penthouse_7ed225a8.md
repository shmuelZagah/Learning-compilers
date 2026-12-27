CONTEXT (same in every prompt): You are helping build **Compiler Quest**, a Hebrew (RTL) first-person educational game for Course 151131 (Compiler Construction). The player walks through a multi-floor building. Each floor is one course topic, each room is a subtopic. In every room the player (1) learns at lecture terminals, (2) does hands-on tasks at stations, (3) answers a door riddle; only then the door opens. A floor ends with a Guardian; beating it unlocks the elevator. The top floor is an exam penthouse played as a game. All content lives in the attached data bundle; NEVER hardcode content, answers or titles in code, read them from the JSON files. English compiler terms, code, regex, grammars, IR, tables stay LTR-isolated inside the RTL UI. Do only what this prompt asks; later prompts build on your work.

# PROMPT 6 of 7: Mastery, weak spots and the exam penthouse

Build on Prompts 1 to 5.

Data: `curriculum/coverage_matrix.json` (concepts, traps, links), `game/building.json` `exam_floor` (wings `wing.speed`, `wing.rematch`, `wing.final`), all `ch.*` challenges, all levels.

Tasks:
1. Mastery map: for every concept and trap in the matrix, compute mastery live from saveStore (levels and challenges linked via `linked_challenges`, and teaching blocks via `linked_teaching_blocks`). Show it as a wall display in the lobby and in the pause menu. All 43 concepts and 22 traps are active; there are no deferred topics anymore.
2. Weak-spot room: a Review Room in the lobby that lists missed challenges, triggered traps and low-mastery concepts; each entry teleports the player to the right teaching terminal or task bench, with one-click retry.
3. Penthouse: reachable only when every floor Guardian is cleared. Three wings:
   - `wing.speed`: draw `draw` random questions from `pool` (all `choice_exact`), timer `minutes`, hints disabled, shuffled options.
   - `wing.rematch`: play the levels in `level_ids` (hardest level of each floor) under one timer, no hints; score = percent of steps/items correct on the first try.
   - `wing.final`: runs both in sequence as a mock exam; final score = weighted by `weights`; pass at `pass_percent`.
   Present it as an exam hall game (invigilator NPC, desks, countdown clock).
4. Results screen: score per topic (using the floor of each question/level), a list of weak concepts/traps with teleport links, estimated readiness, and full walkthrough review after submit. Save every attempt and show the trend.
5. Reference the real exams: add a wall in the penthouse linking to `sources/exams/*.pdf` for self-study, and mention in the UI that these are the course's past exam forms.
6. Never show `lesson_pack_02-parsing-topdown.json` content in the campaign or in any denominator; expose it only in an optional "archive" screen.

Tests: scoring maths, weighted final, timer expiry, lock rules, mastery computation from a synthetic save. Deliver file tree, tests, run commands.
