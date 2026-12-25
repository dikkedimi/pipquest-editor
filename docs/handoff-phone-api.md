# Handoff: phone API gaps found from the editor (2026-12-24)

For the PipDroid (Android) and PIPQuestApp (iOS) sessions. Found by the editor session; the editor repo has no phone code,
so nothing here is fixed yet. Paths: iOS `~/Development/PIPQuestApp-opencode`, Android `~/Development/pipdroid-dev-opencode` (branch `dev-opencode`; `pipdroid-dev` is a stale duplicate).

## 1. iOS: signed and published packs show as unsigned, unpublished (iOS only)

The editor (desktop and legacy) signs through `/api/sign`, then sends the whole pack (with `sig`, `published`, `author`)
to `/api/import?update=1`. The phone records the state (`QuestStore.recordPack` into `db.packs`), but:

1. **`/api/export` drops the pack state.** `QuestStore.exportPack` -> `QuestJSON.pack(...)` (`Sources/Quests/Core/QuestJSON.swift:83`)
   writes only `pack`, `name`, `quests`, `storylines`, `gates`. Add `sig`, `published`, `testing` and
   `author {name, pid, key, fp}` from `db.packs[label]` for the author's own editor (the `withPlain` path).
   Result today: the editor re-reads the pack from the phone and shows UNSIGNED / Not published.
2. **No `/api/sign-quest`.** The route list in `Sources/Sync/EditorServer.swift` stops at `/api/sign`. The editor gets a 404,
   strips the per-quest signatures and says "phone too old to sign quests". Quests without their own signature cannot travel
   (`docs/device-quests.md`). Implement it like pipdroid-dev-opencode (`dev-opencode`); test vector: `docs/test-vectors/pack-quest-sig.json`
   in the editor repo, spec `docs/pack-factions-and-signing.md`.
3. **Check the gossip receive path** (`Sources/Peers/PeerService.swift:251`) applies the per-quest signature rule, and that
   `mayTravel` (`QuestStore.swift:322`) still holds once 1 and 2 are done.

## 2. Phone delete is a soft delete (both platforms)

`delete`, `deleteStoryline`, `deletePack` (iOS `QuestStore.swift:211-237`, Android `QuestStore.java`) only set `hidden = 1`.
The rows stay. Consequences:

- **Re-sync does not bring a deleted quest back.** `importPack(update=true)` updates the hidden row but keeps `hidden`
  (iOS `existing.quest = q`, hidden untouched; Android `isKnown` counts hidden rows). This is why Beno's stad pack synced
  "updated 96" but the phone showed 2 quests.
- Gossip is fine: the rule needs `hidden=0`.
- Development wants deletes to be real.

Proposed fix (either one, or both):
- The editor's own requests `/api/delete-quest`, `/api/delete-storyline`, `/api/remove-pack` remove the rows for real
  (hard delete). Keep a hidden row only for quests received from other players (so the phone remembers what it has seen).
- `/api/import?update=1` from the author's editor (iOS `ownEditor`, Android equivalent) sets `hidden = 0` on rows it updates.

## 3. Editor-side notes (not phone work)

- The Sync button stays green after sign/publish, because `packSnapshot()` ignores `sig`/`published`. The editor session
  should make signing or publishing mark the pack as not synced, so the new state reaches the phone.
- The editor shows no "(deleted)" marker in any dropdown; it never reads deleted rows from the phone. If a marker is wanted,
  say which dropdown, and whether the phone should then report hidden rows (a flag in `/api/packs` or `/api/overview`).

## Related open question

Whether the iOS follower implemented gossip (`quest_offer` / `quest_sync`, signed+published pack rule, per-quest signatures):
`docs/PARITY.md` in the iOS repo suggests partly or not. Needs an answer from the PipDroid lead (needs its pairing code).
