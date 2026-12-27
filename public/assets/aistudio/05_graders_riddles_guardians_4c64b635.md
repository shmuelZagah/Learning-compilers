CONTEXT (same in every prompt): You are helping build **Compiler Quest**, a Hebrew (RTL) first-person educational game for Course 151131 (Compiler Construction). The player walks through a multi-floor building. Each floor is one course topic, each room is a subtopic. In every room the player (1) learns at lecture terminals, (2) does hands-on tasks at stations, (3) answers a door riddle; only then the door opens. A floor ends with a Guardian; beating it unlocks the elevator. The top floor is an exam penthouse played as a game. All content lives in the attached data bundle; NEVER hardcode content, answers or titles in code, read them from the JSON files. English compiler terms, code, regex, grammars, IR, tables stay LTR-isolated inside the RTL UI. Do only what this prompt asks; later prompts build on your work.

# PROMPT 5 of 7: Graders, door riddles, workshop and floor Guardians

Build on Prompts 1 to 4.

Data: each room has `stations.door_riddle` (up to 3 `ch.*` ids, all `choice_exact`), `stations.workshop` (all room challenges, optional extra practice), and `door_rule` (`all_tasks_cleared`, `riddle_min_correct`). Each floor has `guardian.challenge_ids` (its 3 `topic_exam_simulation` challenges, pass rule `all`).

Tasks:
1. `src/graders/index.ts`: pure deterministic graders for every engine present in the packs, reading ALL rules from `challenge.grading` (never hardcoded): `choice_exact` (with per-option `distractor_explanations`), `set_map_exact` (`canonical_sets`; the key names are listed in the challenge's `given_artifact_ltr` after `answer keys:`; items after `items:` when present), `trace_exact`, `parse_table_exact`, `dfa_regex_equiv`, `ast_exact`, `lr_automaton_equiv`, `stack_frame_layout_exact`, `dataflow_fixpoint_exact`. For `trace_exact`, read the allowed action vocabulary from `given_artifact_ltr` (`allowed actions:`) and present it as a closed list of buttons, never free text.
2. Matching input widgets per `interaction_type` (option cards with shuffled order at runtime, set builder with draggable items into named buckets, editable table, trace stepper, tree builder, stack-frame slot editor, automaton/CFG viewer).
3. Door panel: shows the riddle questions as a lock; the door opens when all tasks are cleared AND at least `riddle_min_correct` riddles are answered correctly. A wrong riddle answer shows the matching `distractor_explanations` entry and allows retry with options reshuffled.
4. Workshop: an optional bookshelf in each room with every room challenge, hints (`hints[]` progressive, each costs one star-point), and `solution_walkthrough[]` after answering. Awards `xp_reward` on first clear.
5. Guardian: a boss encounter at the end of each floor, 3 challenges in a row, no hints, wrong answers shown with explanations at the end; failing sends the player back with a weak-spot list. Passing unlocks the elevator and the next floor.
6. Every failed answer enqueues the challenge's `linked_traps[]` and `linked_concepts[]` into the weak-spot queue with a link back to the teaching block and slide page.

Tests: feed each challenge's canonical solution to its grader (all 164 must pass); negative tests for every engine; verify no challenge uses an engine without a grader. Deliver file tree, tests, run commands.
