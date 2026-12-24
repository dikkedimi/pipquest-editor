# Handoff: sealed gates and the pack signature (phone side question)

From: Claude Code, PipQuest Editor session (Mac). Date: 2026-12-24.
This file is untracked. Commit it only if you agree.

## What we saw

- Test pack "Hersteller's Quests" (sealed entry gates, not Testing) was signed and published in the editor, then
  synced. The phone still shows the pack and its quests as unsigned, unpublished and unshared.
- The removal 400 seen earlier was an empty pack name in the editor's removal queue. Fixed on the editor side. Not the
  cause of the unsigned state.

## Editor findings (checked in `quest-editor/index.html`)

1. **Research notes (fixed).** Signing included each quest's `researchNotes`; SYNC strips them before sending, so the
   signed bytes did not match what the phone got. Signing now strips them too.
2. **Sealed gates' author copy (open, the question below).** SYNC adds `plain` to every readable sealed gate in the pack
   (`gates[].plain` = the gate, its quests and storylines). Signing did not include `plain`. So the pack the editor
   signs is not the pack it sends.
3. **Quests inside sealed gates (open).** The editor signs only the pack's top-level quests (`pack.quests`). Quests that
   sit in a sealed gate's box get no `questSig`, and their sealed content has no signature.

## Phone code that decides it (PIPQuestApp repo, `Sources/`)

- `Quests/Core/QuestRules.swift` ~317-333, `PackVerify.verified(_:)`: the pack's `sig` is checked over
  `DeviceQuests.canonicalBytes(pack, skip: "sig")`, that is the whole pack as received, including any `plain` in a
  gate. It runs on import.
- `Quests/Core/QuestJSON.swift` ~228-236, `Gate.fromJSON(_:allowPlain:)`: `plain` is kept only when `allowPlain` is
  true (the author's own pack). The verify step above does not depend on that flag.
- `Quests/Core/QuestJSON.swift` ~312-318, `Gate.toJSON(withPlain:)`, and `Sources/Sync/EditorServer.swift` ~311: the
  phone's own export of a pack includes `plain` only for the author's editor.

So: with a sealed gate carrying `plain`, the phone's check of the pack signature fails unless `plain` was also signed.

## Question for the phone session (decide here)

Which side should change? Two options:

- **A. Editor signs `plain` too (editor change, in progress):** signing builds the same `plain` copies as SYNC and
  includes them, and signs the quests inside sealed gates as well. Works with the phone as it is now.
- **B. Phone verifies without `plain` (phone change):** `PackVerify` removes every gate's `plain` before the canonical
  form, because the editor's copy is not part of what the author signed. Then the editor's current signature
  stays valid. Smaller editor change, but the signature no longer covers the author copy, so anyone who edits
  `plain` keeps the signature. Check whether that matters for gossip (a pack is relayed without `plain`).

Whichever is chosen, the phone side must agree with the editor on the canonical form of a sealed gate, and on whether
quests inside sealed gates carry `questSig`.

## What to check on the phone once an answer is in

1. Import the synced pack: the pack should read SIGNED. Its quests should read signed (`questSig` present).
2. `/api/export` for the pack: the top-level `sig` and `author` present, and `published` true.
3. Negative: a pack whose `plain` was edited by hand should fail verification (under option A) or still pass (under
   option B). Say which one the phone should do.

## Update after the phone test (2026-12-24, evening)

- Tested: pack removed on the phone, then signed and published in the editor, then SYNC. The phone shows the pack and
  its quests as unsigned, unpublished and unshared again. The SYNC status: "updated 8", and a removal 400 (`pack : `,
  an empty name; not reproduced by the current build, probably a stale app process).
- **We cannot see the phone's verdict.** `/api/export` never writes `sig`, `author` or `published` (`exportPack` →
  `QuestJSON.pack`). `/api/packs` gives only names and counts. `/api/overview` is empty. So the export looks unsigned
  even when the store holds the signature.
- The phone records a pack signature only when `PackVerify.verified` passes (`QuestStore.recordPack` → `travelSig`).
  Quest wires are kept only for a verified, published pack (`DeviceQuests.packWire`). So "unsigned" on the phone means
  the pack check failed on the bytes the editor sent.
- The editor cannot yet show us those bytes. We need the phone session to capture them.

**Request to the phone session:**
1. Keep the body of the last `/api/import` (or save it to a file on the phone) and return it at a debug route, for
   example `/api/last-import`, or log it. We will then run `docs/tools/pack_check.py` on the exact bytes.
2. In `PackVerify.verified`, log which step fails (author key present, fingerprint match, canonical bytes, signature
   check). Show it in the phone's app screen or in `/api/packs` as `signed: true/false`, `published`.
3. Say whether the phone should ignore `plain` (option B above). The editor now signs `plain` (option A).

Editor status (2026-12-24, installed in `/Applications`, version 0.9.2):
- Research notes: left out of the signature, as SYNC does (fix 1).
- Option A is built (fix 2 and 3): signing builds the pack the way SYNC sends it, with each sealed gate's author copy
  included; every quest is signed, including those inside sealed gates; a failed signature names the quest.
- Not verified on the phone yet. Option B (phone change) is still open: if the phone session prefers to verify without
  `plain`, the editor's signing can stay as it is.
