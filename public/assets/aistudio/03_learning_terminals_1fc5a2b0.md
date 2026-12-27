CONTEXT (same in every prompt): You are helping build **Compiler Quest**, a Hebrew (RTL) first-person educational game for Course 151131 (Compiler Construction). The player walks through a multi-floor building. Each floor is one course topic, each room is a subtopic. In every room the player (1) learns at lecture terminals, (2) does hands-on tasks at stations, (3) answers a door riddle; only then the door opens. A floor ends with a Guardian; beating it unlocks the elevator. The top floor is an exam penthouse played as a game. All content lives in the attached data bundle; NEVER hardcode content, answers or titles in code, read them from the JSON files. English compiler terms, code, regex, grammars, IR, tables stay LTR-isolated inside the RTL UI. Do only what this prompt asks; later prompts build on your work.

# PROMPT 3 of 7: Lecture terminals (learning inside the room)

Build on Prompts 1 and 2.

Data: each room's `stations.learn` lists teaching block ids (`tb.*`) from the packs. Block fields: `kind` (`intuition`, `formal_definition`, `worked_example`), `title_he`, `title_en`, `content` (`he`, `en_terms`, optional `ltr_block`), `en_definition_box`, `worked_steps[]` (`state_ltr`, `explanation.he`), `slide_refs[]` (`file`, `pdf_pages`, `section_title`).

Tasks:
1. A full-screen terminal overlay that presents the room's blocks in order as cards: Hebrew text with LTR-isolated term chips, an LTR monospace definition box, and a stepper for worked examples (next/back, state in LTR, explanation in RTL).
2. Each card has a slide-reference badge. Clicking it opens the actual page of the PDF from `sources/slides/<file>` at `pdf_pages[0]` in a side panel (use pdf.js lazily or an `<iframe>` with `#page=`). Make this work offline from the bundle.
3. Mark a block as completed only after the player reaches the last step/scrolls to the end. Record in saveStore.
4. A room's tasks stay usable even if the player skips learning (a "skip" toggle for returning learners), but unseen terminals keep a visible marker.
5. A "recall glossary": every `en_terms` chip the player has met is collected; hovering a chip shows its Hebrew context from the block. Include a glossary screen in the pause menu.
6. Accessibility: keyboard navigation, focus trap in the overlay, Hebrew aria-labels, reduced-motion respected.

Test: render every teaching block in the data without errors and with correct dir attributes (automated test iterating all blocks). Deliver file tree, tests, run commands.
