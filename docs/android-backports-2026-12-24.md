# Spec tracker: signing and gossip propagation (iOS port)

From: Claude Code, PipQuest Editor session (Mac). Last updated: 2026-12-24 (evening). Untracked. Commit only if you agree.
Target: the iOS app (`~/Development/Github/PIPQuest-Explorer-legacy-local/PIPQuestApp`). Android (`PipDroid-MK2`) is the
reference only: nothing is changed there. The written spec is `docs/signing-and-publishing-spec.md` (this repo), which
builds on `docs/pack-factions-and-signing.md` ("What is signed") and `docs/entry-gates.md` (sealing).

## Progress

| Date | Item | Status |
|------|------|--------|
| 2026-12-24 | Editor canonical form matches `docs/test-vectors/pack-quest-sig.json` byte for byte | Done (node) |
| 2026-12-24 | `wirePack`: SYNC and signing send one object (notes and name had differed) | Done in editor 0.9.2 |
| 2026-12-24 | Every quest signed on Publish, including quests inside sealed gates | Done in editor 0.9.2 |
| 2026-12-24 | Editor saves signed bytes at sign time | Not started (asked, not approved) |
| 2026-12-24 | Empty pack removal name queued (400 on SYNC) | Fixed in editor 0.9.2; a stale dist build caused the last 400s |
| 2026-12-24 | Pack signature verifies on the 12 Pro (`/api/packs` `verify: "ok"`, `signed` and `published` true) | Confirmed by the editor session's sync test |
| 2026-12-24 | Quest signatures on the phone's last import body verify (8 of 8, reconstructed as the phone does) | Confirmed by the editor session |
| 2026-12-24 | iOS per-quest `questSig` check | Reported present in the iOS repo (QuestRules.swift, `DeviceQuests.verify`), not run on the vector |
| 2026-12-24 | Editor race: an edit during signing could leave a stale signature | Fixed in the editor build installed 2026-12-24 (not yet tested on the phone) |

## The two checks for gossip

A pack quest travels only when both hold (iOS `docs/follower-handoff-ios-2026-12-24.md`, section 3):
1. The pack-level `sig` verifies over the canonical pack without `sig`. The phone keeps the pack signature only then.
2. Each quest carries a valid `questSig` over its canonical wire (the entry plus `pack`, `published: true`, `authorKey`,
   `authorFp`, with `questSig` removed).

## Open items for iOS

1. Run the iOS test that checks `DeviceQuests` canonical output against `docs/test-vectors/pack-quest-sig.json`. Today this
   is checked by reading only. Needs the iOS owner's go-ahead to run.
2. Keep the per-quest check on the phone: a quest without a valid `questSig` is not stored or relayed. Verify that the
   relay path uses the same check.
3. Number text: the spec says shortest round-trip form (ECMAScript). Check iOS canonical numbers against the vector
   (`52.37`, `1e-7`, `100`). Android's `Double.toString` path is a reference to avoid, not a fix to copy.
4. Do not change the canonical form without a vector test that shows the failing field.
5. `docs/tools/pack_check.py` (iOS repo, `PIPQuestApp/docs/tools/`): extend it to check `questSig`, and run it with `-I`.
6. Removal: `/api/remove-pack` returns 400 "not an imported pack" for an empty name, and for the built-in groups (My quests,
   Shared, Opencaching). The editor now never sends an empty name. Keep the 400 for those cases.
7. Sealed gates: the "no `plain`" course (`docs/handoff-no-plain-gates-2026-12-24.md`) is agreed but not started. The
   phone currently accepts `plain` in the pack body. Do not change the phone for this until the editor has its own
   project-file copy (see the spec, section 6).

## Open items for the editor

1. Race (fixed in the build installed 2026-12-24): `signPack` records the content before its first wait, and refuses to
   record a signature if the content changed while the phone was signing. Quest signatures are removed in that case.
   `packSnapshot` ignores `questSig`. Needs a test: edit a quest during a Publish, then check that the status says
   "Edited while signing".
2. Save the exact signed bytes next to the project at sign time, so a mismatch can be compared byte for byte. Asked the
   user; not approved yet.
3. The no-`plain` course (above).
4. Commit: nothing is committed. The handoff files are untracked by request.

## Notes

- The "updated N" count in the SYNC report is the phone's own count from its `/api/import` reply. The editor does not
  check it, so it does not mean the quests were signed or relayed.
- Two PIPQuest Editor builds exist: `/Applications/PipQuest Editor.app` (0.9.2, current) and the dev build in
  `quest-editor-app/dist/` (an older build). Test only with the `/Applications` copy.
