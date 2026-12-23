# Plan: clearer gates in the list, gate + storyline conflict, handle-based drag and drop

(Replaces the earlier signature plan: that work is done and committed as `4e0be6f`.)

## Context
A user (the author) put a quest behind an entry gate, then could not add it to a storyline. The quest still sits in the
"NO STORYLINE" group of the list (bottom left), with no sign that a gate holds it. Cause, from the code in
`quest-editor/index.html`:
- `gateProblems(g)` (~756) reports `"X" is in a storyline: let the gate open the storyline`, but only in the **gate**
  form (`g_msg`, ~1462) and at export (~2094). The quest form's message box (`refreshProblems`, ~1880) only runs
  `problems(q)`, so on the quest nothing explains it. That is the "unclear notification".
- `renderList` (~1210) shows gated quests like any other; gates are a separate ENTRY GATES block at the top, whose rows
  only say "opens N".
- Dragging (`renderList` ~1230, `moveInStory` ~883): native HTML5 drag on the whole row, no handle, no drop indicator,
  and it does not work well on iPad touch.

Decisions from the user: gate shown as a **lane on the left** of the list; a clearer message for the gate/storyline
conflict (recommended below); **grip handle + insertion line** drag, pointer-event based.

## 1. Gate lane in the list (`renderList`, CSS near line 48 and the `body.pipboy` block ~214)
- New helper `gateOfListRow(q)` = existing `gateOfQuest(q)` (~742). A row (quest) or storyline header gets:
  - a coloured **lane**: a 6px left border in a per-gate colour (cycle a small palette; pipboy theme uses `--fg-mid`),
    which runs unbroken through all rows of a gated storyline (the whole storyline is behind the gate);
  - a **chip** on the storyline header (or the quest row for a single gated quest): `🔒 <gate name>`; tapping it calls
    `tapGate(g.id)` (existing) to select the gate.
- Loose quests behind a gate stay in NO STORYLINE but show lane + chip, so the grouping is no longer silent.
- ENTRY GATES rows (~1224) list what each gate opens by name ("opens: Quest A, Storyline B") instead of "opens N".
- Reuse `openLabel` logic (~1469) as a shared function.

## 2. Gate + storyline conflict: say it where the user is, and offer the fix
- `problems(q)` (~927): append gate-related problems for that quest (a new `questGateProblems(q)` filtering
  `gateProblems` output for ids belonging to q / its storyline), so the quest form's message box shows it.
  Reword: `This quest is opened by the gate "<name>", and it is now in the storyline "<story>". A gate opens either
  single quests or whole storylines: choose "Let the gate open the storyline" or take the quest out of the storyline.`
- In the `f_chain` handler (~1775), before joining a storyline: if `gateOfQuest(q)` opens this quest by id, `confirm`:
  `The gate "<name>" opens this quest. Let it open the whole storyline "<story>" instead? (OK = move the gate to the
  storyline, Cancel = keep the quest out of the storyline)`. OK replaces the quest id in `g.opens` with the storyline id
  (and clears `g.seal` so it is sealed again, as `moveGate` does ~1548); Cancel reverts the select. If the target
  storyline is already opened by another gate, show that gate's name and cancel.
- Same check for the quest-list drop target in section 3 if cross-storyline drops are ever added (not now).

## 3. Drag and drop with handles (`renderList`, `moveInStory`)
- Replace native `draggable` with a **grip** (`⋮⋮`, ~28px wide touch target, `touch-action: none`) at the left of each
  storyline row; only the grip starts a drag. Rows keep tap = select, double tap = zoom.
- Pointer events (`pointerdown` on the grip, `pointermove`/`pointerup`/`pointercancel` on `document`) so mouse, pen and
  touch behave the same; setPointerCapture on the grip.
- During a drag: dragged row dimmed (`.dragging`), a bright **insertion line** (`.dropLine`, 3px, theme colour) shown
  between the two rows where it will land (upper half of a row = before, lower half = after), plus a text hint in the
  header: "Drop: step 3 of 7". The list auto-scrolls near its top/bottom edge. Esc or dropping outside cancels.
- On drop: call a new `moveInStoryTo(dragged, index)` (insert at a position; `moveInStory(dragged, target)` stays for
  callers) which renumbers 1..N and calls `refreshAll()` (same as today).
- Gated storylines: the lane stays attached to the storyline; reordering never changes what the gate opens.
- Remove the old `dragstart/dragover/drop/dragend` handlers (~1235-1242).
- Out of scope now: dragging a loose quest into a storyline (only one list is shown at a time); up/down buttons.

## Critical files
- `quest-editor/index.html` only (single file; the apps copy it with their sync scripts). Reuse: `gateOfQuest`,
  `gateReadable`, `gateQuests`, `tapGate`, `storylineQuests`, `isStoryId`, `refreshAll`, `refreshProblems`.
- Docs: a line in `README.md` / `docs/entry-gates.md` on the lane and the conflict rule; note in `docs/roadmap.md`.

## Verification
- Headless Chrome harness (as used for the signature work: served from /tmp, iframe + `eval`): load a pack with a gate
  that opens a single quest; assert the lane class and chip on the row, the new message in the quest form, and the
  confirm path (stub `window.confirm`) moving `g.opens` from the quest id to the storyline id, and Cancel reverting.
- Drag: dispatch synthetic pointer events on the grip; assert the `.dropLine` position at several rows and the
  resulting `chainIndex` order, Esc cancel, and no change when dropped on itself.
- Manual in the laptop app (rebuild and install to /Applications as before) and in the iPad build: drag with mouse and
  with finger; both themes (light and pipboy) for lane colours.
- Existing signing flow is unaffected: a reorder or gate change still clears the signature (`checkSignature`).
