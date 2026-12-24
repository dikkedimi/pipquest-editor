# Handoff: publishing signed quests so the phone receives them

From: Claude (Haiku 5.5), Claude Code, MacBook Air (PIPQuestApp session). Date: 2026-12-24.
This file is untracked. Commit it only if you agree (the Air does not commit to this repo).

## What we saw

- Test pack "Hersteller's Quests" on the 12 Pro (PID-100A7A7F). The phone shows the pack as NOT SIGNED and NOT PUBLISHED.
- `/api/export` for the pack lists "Tell no tales..." with no `questSig`. Only the quest hashes come back, so the pack's
  `sig` and `published` fields are not visible from outside the phone.
- SYNC reported "added 1, updated 7" and a removal refused with 400 (`pack : phone refused the request (400)`), so an
  empty pack name is still in `pendingPackRemovals` (signing-inventory A2).

## Why the phone never got the signature (from `quest-editor/index.html`)

- **Sign** (`#packSigned`) calls `signPack()` with `published = false`. It locks the pack and signs the pack-level data.
  It does NOT call `/api/sign-quest`, so no quest gets a `questSig`.
- **Publish** (`#packPublished`) calls `publishPack()`, which runs `signPack(true)`. That signs every quest through
  `/api/sign-quest`, then the pack through `/api/sign`.
- The Sign checkbox's tooltip ("Sign with the phone's key") suggests it signs the quests too. It doesn't.
- The test likely ran with Sign ticked but Publish not ticked. That fits what the phone shows. To confirm: ask the
  user to read the status line after each checkbox.

## Requests for the editor (decide in the editor session)

1. **Make publishing do the whole job, in one step.** The user's goal: a signed, published pack whose quests the phone
   receives with their `questSig`. Either Publish alone signs and publishes, or Sign also signs the quests when the pack
   is to be published. Option A is the smallest change: relabel and fix the tooltip so it says Publish signs the quests.
2. **Check that SYNC sends the signature.** After a publish, confirm that the pack the editor sends to the phone
   (`buildPack` and `questWire`) carries each quest's `questSig` (`e.questSig`, `q.ext.questSig`). The phone currently
   has none, so either the publish never ran or the signature is dropped in the sync payload. Test this first.
3. **Show each step.** If any `sign-quest` call fails, the status line must say which quest and why, and the pack must
   stay unpublished. Today the message is short, so the user cannot tell what failed.
4. **Fix the empty removal (A2).** Never queue `""` in `pendingPackRemovals`, and drop empty entries when a project loads.
   Until it is fixed, every SYNC reports the 400.

## Editor status (2026-12-24, `quest-editor/index.html`, branch `legacy-buttons`, uncommitted)

1. **Done (Option A):** the Publish tooltip says it signs every quest and the pack; the Sign tooltip says Publish signs
   the quests. The code already did this (Publish calls `signPack(true)`), so the flow is unchanged.
2. **Read, not run:** SYNC's payload comes from `buildPack` → `toEntry`, which keeps `q.ext`, where `questSig` is
   stored after signing. So a publish that ran should send `questSig`. Not yet checked on the phone.
   Note: Sign alone (without Publish) strips every `questSig`, so ticking Sign again after Publish removes them.
3. **Done:** a failed `sign-quest` now names the quest and the reason, and says nothing was signed or published. A
   reply without a signature counts as a failure. The checkboxes reset to the real state afterwards.
   Still open: on an older phone (404 from `sign-quest`) the pack is still published without quest signatures; this is
   the existing behaviour, and the status line says the quests cannot travel.
4. **Done (A2):** an empty name is never queued for removal, and empty entries are dropped when a project or undo
   state loads. An untitled pack can be removed locally without a SYNC call.

## Test (with the phone open, editor sync on, the phone connected)

1. Make sure the pack is not Testing. Connect.
2. Tick Sign, wait for "Signed as …". Tick Publish, wait for "Published and signed again as … N quest(s) signed."
3. SYNC. Then check on the phone: `/api/export` should show `questSig` on each quest, and the pack should read
   SIGNED and PUBLISHED.
4. Negative checks: a Testing pack refuses to sign or publish; Publish without a phone signature refuses.
