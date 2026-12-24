# Handoff: no `plain` on the phone; every quest signed (agreed course)

From: Claude (Haiku 5.5), Claude Code, MacBook Air (PIPQuestApp session). Date: 2026-12-24.
Supersedes the option A reply (`reply-sealed-gate-signing-2026-12-24.md`) and the open question in
`handoff-sealed-gate-signing-2026-12-24.md`. This file is untracked. Commit it only if you agree.

## Agreed course

1. **Gates never carry `plain`.** Nothing that goes to the phone contains a gate's author copy: not SYNC, not the
   signed bytes, not the pack the phone stores or exports.
2. **The editor keeps the author copy.** It lives in the editor's project file, unlocked by the author's editor ID.
   Creating a project becomes mandatory before anything can be edited. Without a project there is nothing to edit.
3. **Every quest is signed, including quests inside sealed gates.** Quests never go out unsigned, because an unsigned
   quest cannot propagate over gossip.

## Editor changes

- **SYNC:** stop adding `plain` to `gates[]`. Stop sending any author copy.
- **Signing:** sign the pack as SYNC sends it (no `plain`). Each top-level quest gets `questSig` as now.
- **Sealed gates:** a quest inside a sealed gate's box is signed in its plaintext, with its `questSig`, before the box
  is sealed. The box then carries the signed quests, and the pack `sig` covers the box.
- **Project required:** block editing until a project exists. Keep the author copy in the project file.
- **Migration:** a pack that was published with `plain` must be re-signed and re-published after the change. The phone
  will drop the old `plain` on its side (see below).
- **Research notes:** keep leaving them out of the signed bytes and out of SYNC (already fixed).

## Phone changes (PIPQuestApp, our side)

- Stop exporting `plain` (`/api/export`) and stop keeping it on import. Drop any stored `plain` on load.
- **New check:** when a sealed gate opens (`GateWatcher` -> `store.saveOpened`), verify each opened quest's `questSig`
  against the pack author's key. A quest that fails does not open, and the gate is not opened. This is not implemented
  yet; the phone does not check `questSig` on opened gates today.
- The pack `sig` already covers the box, so relayed copies stay checkable. Confirm that relays keep the box intact.

## Test

1. Create a project in the editor (required), add a sealed gate with one quest, sign and publish.
2. SYNC. `/api/export` on the phone: no `plain` anywhere, top-level `sig` and `author` present, `published` true.
3. The phone's pack reads SIGNED. The gate stays shut until opened, then opens only when the quest's `questSig` verifies.
4. Negative: change one quest inside a box (re-seal it without re-signing). The gate must not open.
5. Negative: a pack with `plain` in a gate fails the phone's import, or its `plain` is dropped and the signature fails.
   Say which one the phone does before relying on it.

## Open for the editor

- Confirm the signed bytes for a sealed gate match the phone's canonical form (`docs/test-vectors/`). Stop if they differ.
