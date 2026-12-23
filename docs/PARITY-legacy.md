# PARITY: desktop editor -> legacy build

Single reference for porting the desktop editor's newer buttons and features to the legacy build.
Written by the lead session (MacBook Pro). The follower session (Aardappel) implements; the lead tests on the iPad.

- Source of truth: `quest-editor/index.html` on branch `dev` (pull before starting).
- Target: `quest-editor-legacy/www/index.html` (and its `vendor`/`fonts` only if needed).
- Keep legacy syntax limits (no newer JS/CSS than the legacy build already uses) and its conventions.
- Minimal, incremental edits. No refactors, no new dependencies, no lockfile/.env/CI changes.
- If something cannot work on the legacy engine, do not fake it: list it under "Not ported" below, with the reason.
- Work on branch `legacy-buttons`, push it to origin, and tell the lead.

## Workflow
1. `git fetch origin && git checkout dev && git pull`, then `git checkout -b legacy-buttons`.
2. Reply to the lead with a SHORT plan (files, approach per item, risks). Wait for the OK.
3. Implement item by item; tick the boxes in this file (commit the ticks).
4. Run the project's lint/tests if any. Report changed files and everything under "Not ported".

## Items (tick when done)
- [ ] 1. **Make plaque (SVG)**: plaque for a quest's number code; default pack name is the author's Pack (commit c6bb552).
- [ ] 2. **File manager**: "New file" above "Load file"; red "Unload" (`#unloadProject`, class `unloadBtn`) under "Save file"; Undo brings the project back (222b3db).
- [ ] 3. **Upgrade pack** (`#packUpgrade`, hidden unless `legacyKind()` is non-empty): saves a `.pre-upgrade-<date>.paq` copy first, turns old private IDs into the phone's public ID, `stripQuestSigs()`, re-signs. Includes the new `oldid` kind and the `foreignQuests` author check by key then callsign (4e0be6f + the newest commit on dev).
- [ ] 4. **Entry gates**: "New gate" (`#newGate`) at the bottom of the left column next to "New quest"; gate lane and chip in the list; gate + storyline conflict with the fix button `#fixGateStory` ("Let the gate open the storyline"); grip-handle drag with a drop line (4b0e2f9). Spec: `docs/entry-gates.md`.
- [ ] 5. **Signatures**: pack state VERIFIED / MODIFIED / UNSIGNED / DEV on load; per-quest signatures (`questSig`) via `/api/sign-quest`; unsign strips them; keep unknown quest keys (`faction`, `questSig`) (4e0be6f, 8f74bc8). Test vector: `docs/test-vectors/pack-quest-sig.json`. Spec: `docs/pack-factions-and-signing.md`.
- [ ] 6. **Sync reporting**: a removal the phone refused or failed stays queued for the next SYNC; the status line adds "Phone answered: ..." and "Removal problem on the phone: ..." (newest commit on dev).

## Not ported (follower fills in)
(none yet)

## iPad test checklist (lead fills in)
(after the follower reports)
