CONTEXT (same in every prompt): You are helping build **Compiler Quest**, a Hebrew (RTL) first-person educational game for Course 151131 (Compiler Construction). The player walks through a multi-floor building. Each floor is one course topic, each room is a subtopic. In every room the player (1) learns at lecture terminals, (2) does hands-on tasks at stations, (3) answers a door riddle; only then the door opens. A floor ends with a Guardian; beating it unlocks the elevator. The top floor is an exam penthouse played as a game. All content lives in the attached data bundle; NEVER hardcode content, answers or titles in code, read them from the JSON files. English compiler terms, code, regex, grammars, IR, tables stay LTR-isolated inside the RTL UI. Do only what this prompt asks; later prompts build on your work.

# PROMPT 2 of 7: The building and first-person movement

Build on Prompt 1. Do NOT build puzzles, graders or exams yet; use clearly labelled interaction stubs that open an empty overlay with the station id.

Data: `game/building.json` (floors, rooms, stations, guardian, exam_floor) and each floor's `zone_id`, `ambient_theme`, `narrative_he`.

Tasks:
1. React Three Fiber scene, low-poly stylised, small bundle, lazy-loaded. First-person controller: pointer lock + mouse look, WASD/arrows, shift to run, collision against walls and doors, no clipping out of the map. Touch fallback: virtual joystick + drag to look. Pause rendering when an overlay is open.
2. Generate the building procedurally from `building.json`: a lobby corridor per floor with one door per room (rooms in order), a Guardian door at the end, and an elevator. Floor 0 is the entrance hall; floors 1 to 10 follow `floors[].floor`; the penthouse (`exam_floor`) is the top and is visibly locked until all Guardians are cleared. Each floor gets a distinct colour/lighting from its `ambient_theme` and a Hebrew sign with `title_he`, `place_he` and an English badge from `title_en`.
3. Every room contains three interactive stations placed consistently: a lecture terminal (from `stations.learn`), a task bench per entry of `stations.tasks`, and a door panel (`door_riddle`). Press E (or tap) to interact; show a Hebrew prompt with the station name and its completion state (from saveStore).
4. Doors: a room door is closed until `enter_requires` rooms are cleared. Animate opening. The elevator lets the player jump to any floor already unlocked and shows a floor selector with progress.
5. Entering a floor shows its `narrative_he` once (skippable), with LTR-isolated terms.
6. A complete 2D fallback (toggle + auto when WebGL is missing or `prefers-reduced-motion`): a floor-plan/list navigator with exactly the same floors, rooms, stations, locks and progress, and the same interactions.
7. Minimap, pause menu (settings, save export/import), and a "where do I go next" hint arrow that points to the next uncleared station.

Test: unit-test the lock logic (`enter_requires`, guardian, elevator, penthouse). Verify both 3D and 2D reach every room id. Deliver file tree, test output, run commands.
