CONTEXT (same in every prompt): You are helping build **Compiler Quest**, a Hebrew (RTL) first-person educational game for Course 151131 (Compiler Construction). The player walks through a multi-floor building. Each floor is one course topic, each room is a subtopic. In every room the player (1) learns at lecture terminals, (2) does hands-on tasks at stations, (3) answers a door riddle; only then the door opens. A floor ends with a Guardian; beating it unlocks the elevator. The top floor is an exam penthouse played as a game. All content lives in the attached data bundle; NEVER hardcode content, answers or titles in code, read them from the JSON files. English compiler terms, code, regex, grammars, IR, tables stay LTR-isolated inside the RTL UI. Do only what this prompt asks; later prompts build on your work.

# PROMPT 4 of 7: Hands-on task stations (the heart of the game)

Build on Prompts 1 to 3. This is where learning becomes play. Every level in `game/levels.json` is generated and verified by code (`tools/engines.py`); levels carry their own answers. Implement ONE renderer per `renderer` value, each as an in-world machine the player operates (a 3D prop that opens a focused 2D control panel is fine; the panel must also work in 2D mode). Wrong moves never end the game: show the level's `why_he` for the mistake, count it, and let the player continue. Stars: 3 = no mistakes, 2 = up to 2, 1 = completed with more. A level is "cleared" when completed.

Level common fields: `id`, `room`, `renderer`, `difficulty`, `title_he`, `goal_he`.

Renderers and exact payloads:
- `router`: `bins[]`, `items[{label,bin,why_he}]`. A conveyor belt delivers items one by one; the player routes each into a labelled chute. Correct = `bin` equals the item's `bin`.
- `cutter` (Lexer): `rules[{token,regex}]`, `input` (string with spaces), `solution[{start,end,lexeme,token}]` (offsets into `input`; token `ERROR` marks an illegal character). The player places cut marks in the character stream and assigns a token type to each piece from the rules list (+ ERROR). Grade the sequence of (lexeme, token) ignoring whitespace. Show a live "scanner" animation of what a real maximal-munch lexer would do after the player submits.
- `steps`: `steps[{show, ask_he, choices[], answer[], multi, why_he}]`. `show` is an object mapping a Hebrew label to an array of LTR lines (render each as a labelled panel; these are the machine's current state: stack, input, items, tables). Present `ask_he` with `choices`; if `multi` the player selects a set that must equal `answer`, otherwise exactly one. After each correct answer advance to the next step; the displayed state is the data of the next step. Optional extra fields per level: `dfa`, `result`, `graph`, `blocks`, `cfg_edges`, `state_count`, `lr1_states`, `lalr_states`, `lalr_conflict`, `accepted`. Use them for a live visual that grows as steps are solved (e.g. the DFA being built, the CFG, the heap graph with swept objects fading, the parse forest).
- `table`: `show`, `columns[]`, `rows[]`, `chips[]`, `answer{row:{column:[chip,...]}}`. The player drags/places chips into cells. A cell is correct if its chip set equals the answer set (order ignored; empty list means the cell must stay empty). Provide a "check" button; highlight wrong cells with the level's `why_he` only after a second failed check.
- `slots`: `show`, `lines[{fixed}|{prefix,options[],answer,why_he}]`. A code/IR listing with dropdown slots; fixed lines are plain text. All slots correct = cleared.
- `color`: `code[]`, `live_out[]`, `nodes[]`, `edges[[a,b]]`, `k`, `example_solution`. Draw the interference graph; the player paints nodes with at most `k` colours; adjacent nodes must differ. Accept ANY valid colouring (validate by edges, not by `example_solution`). Show the code listing next to the graph.

Rules:
- All content from the JSON, no hardcoded levels. A generic engine plus six renderers.
- A room's task benches are `stations.tasks` in order; each can be replayed to improve stars.
- Save per-level result in saveStore; when all tasks of a room are cleared, the door panel unlocks (Prompt 5 wires the riddle).
- Everything LTR-isolated. Keyboard-operable. Hebrew labels.

Tests: write a solver per renderer that reads the level's own answer fields and plays it through the same grading functions the UI uses; all 65 levels must pass at 3 stars. Also test that a wrong answer is rejected for every renderer. Deliver file tree, tests, run commands.
