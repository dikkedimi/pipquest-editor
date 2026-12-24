# Pack and quest signing: inventory of open work (2026-12-24)

Sources: the phone repo's `docs/follower-handoff-ios-2026-12-24.md` (section 3, the pack signing problem), the editor's
`docs/pack-factions-and-signing.md` (draft), `PROJECT.md`, and the editor code on `main`. Checked, not guessed:
the editor has no per-quest signature (`questSig` is not in any file), and when a signed file is loaded the editor
does not check the signature (`quest-editor/index.html` on `main`; on `dev` it is checked: see A1).

## A. Editor (this repo)

| # | Item | Where | Status |
|---|---|---|---|
| A1 | Per-quest `questSig` on export. **Correction (2026-12-24):** this is built on `dev` (`questWire`, the questSig check on load, questSig removed on any edit so the quest must be re-signed). It is missing only on `main`, which I checked first. Android has the same design. | `quest-editor/index.html` on `dev` | built on dev |
| A2 | Empty pack name: an untitled pack is queued with `packName ""`, and the server answers 400 on removal. Never queue an empty name; ask for one. | pack create / remove | not built |
| A3 | A signed file is taken as signed on load, without a check. Verify the pack signature on load and show the result. | load path, around `packMeta.signedContent` | not built |
| A4 | Sign button also needs the phone's key (open question in PROJECT.md). Publish already goes red when the phone is not connected. | top bar | open decision |
| A5 | Phone PIN step flaky: a heartbeat ping that started before the PIN was typed can reset the state. Ignore pings that started before the latest PIN submit. | phone connection code | not built |
| A6 | Factions and faction-only content (`faction`, `factionOnly`, `author`, `sig`, `testing`). Draft spec only. | `docs/pack-factions-and-signing.md` | draft, not built |
| A7 | Irradiated quests and gates (`docs/irradiated.md` in this repo). | quest and gate forms, map, export, import | spec written, not built |
| A8 | Branch decision: `dev` is 30 commits ahead of `main`, and PROJECT.md says `dev` is the working branch. Decide when `main` takes `dev` for a release. | git | open decision |
| A9 | Release: `gh auth` is now set up with the project scope; the release step can run. Binaries are not committed. | release | ready when wanted |

## B. Phone (PIPQuest iOS, `PIPQuestApp` repo)

| # | Item | Where | Status |
|---|---|---|---|
| B1 | Pack status shows NOT SIGNED and NOT PUBLISHED on the 12 Pro, but the file verifies and says `published: true`. Find which copy or which sync fields are wrong. | pack status, sync | open (not reproduced in the code) |
| B2 | `docs/tools/pack_check.py` does not check each quest's `questSig` yet. Add it (canonical form skips `questSig` and the pack `sig`). | `docs/tools/pack_check.py` | not built |
| B3 | Removal messages: 403 means author only (intended). The phone should show the server's message, not a generic error. | removal UI | open |
| B4 | Sync fields the phone expects for a pack record (`published`, `sig`, `author`): LEAD to confirm, then both sides match. | sync protocol | waiting on LEAD |
| B5 | Irradiated key: the phone already includes it in signed bytes and rejects invalid tiers (done). Test a signed pack with one. | quest and gate parsing | built, untested |
| B6 | Testing packs (`testing: true`): the phone should refuse to sign them and show them as test content. | pack UI | not built |

## C. Decisions needed

1. Who signs a quest in a pack: the pack author's key only, or a per-quest key too (A1)?
2. Which sync fields are part of the record (B4)?
3. Which branch is the release line (A8)?
