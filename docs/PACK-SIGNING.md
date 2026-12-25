# Pack signing: where to read, which branch, what works

Signed: Claude (Claude Code). Short pointer file. The specs stay where they are; this file says which copy to trust.
Written 2026-12-24. **This repo (editor):** built; signs each quest through `/api/sign-quest`, then the pack through `/api/sign`.

## Which branch to use

| Platform | Repo and branch | Status |
|---|---|---|
| Android (PipDroid) | `pipdroid`, branch **`dev-opencode`** | Built (`PackVerify`, `/api/sign-quest`, `DeviceQuests`). Needs a re-test (not tested for a while). |
| Editor (desktop and legacy) | `pipquest-editor`, branch `dev` | Built. Signs each quest through `/api/sign-quest`, then the pack through `/api/sign`. |
| iOS (PIPQuest app) | `PIPQuestApp-opencode` / `PIPQuest-Explorer`, branch `main` | **Missing.** See the to-do list below. |

Do **not** use these as a reference for signing:
- `pipdroid` branch `dev` or `master`: they have no pack signing. `dev` is behind `origin/dev`.
- `pipdroid-dev` (folder): stale duplicate. It has no `sign-quest`.
- `device-quests-no-author-id`: not merged into `dev-opencode`.

## Specs and test vectors

- Pack and quest signing (normative): `pipdroid` `docs/pack-quest-signing.md`, `docs/pack-factions-and-signing.md`.
- Device-made quests: `pipdroid` `docs/device-quests.md`.
- Test vector (throwaway key): `pipdroid` `docs/examples/pack-quest-sig.vector.json`.
- Editor copies: `pipquest-editor` `docs/pack-factions-and-signing.md`, `docs/test-vectors/pack-quest-sig.json`.

## iOS to-do

1. `/api/export` must keep `sig`, `published`, `testing` and `author {name, pid, key, fp}` (`QuestJSON.pack`).
2. Add `/api/sign-quest` to `Sources/Sync/EditorServer.swift`, with the vector above as the test.
3. Check the gossip receive path (`Sources/Peers/PeerService.swift`) applies the per-quest signature rule, and that
   `QuestStore.mayTravel` still holds.

## Android re-test checklist

1. Publish a pack in the editor; confirm the editor shows VERIFIED.
2. Confirm each quest carries a `questSig` and the test vector verifies.
3. Gossip the pack to a second device; confirm the quests arrive and relay unchanged.
