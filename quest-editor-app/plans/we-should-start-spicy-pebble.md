# Faction-only content and signed quest packs

## Context
Two related features for the quest editor (`quest-editor/index.html`, shipped in the Electron app) and the phone app
(the phone app repository):

1. **Faction Only** (formerly "Guild", renamed everywhere because "faction" is the lore term and the phone's
   `docs/game-model.md` already uses it). A pack, storyline or quest can be flagged faction-only, tied to the
   author's faction. Such content propagates over the LAN to every player but is only shown to members of the same
   faction, grouped as "Faction Quests" in the Quests note.
2. **Signing**: packs get an author signature so that only the original author can edit them; others can only detect
   or avoid tampering.

Decisions made with the user:
- Faction trust is an **honor system for v1** (visibility filter, not access control).
- The author's faction is **read from the phone via `/api/me`** (the phone owns it). The editor caches it in the
  project; the Faction Only checkboxes stay disabled until a faction is known.
- Signing is **per-author ECDSA P-256 keypair, tamper-evident**. It cannot stop copying, only detect edits.
- Rename: no "guild" exists in code today; only wording in the phone docs (`game-model.md` feedback note) changes.

## Wire format (define first; both repos depend on it)
Pack version stays 1; all new keys are optional (documented readers ignore unknown keys).
- `faction`: faction ID of the author (pack top level), present when anything is faction-only.
- `factionOnly: true` on the pack, on a storyline entry, or on a quest entry. A flag on a pack covers all its
  storylines/quests; on a storyline, all its quests. Resolve at export so each quest carries an effective flag.
- `author`: `{ name, pid, key, fp }`: `key` = base64 SPKI public key, `fp` = SHA-256 hex of the key (the author identity).
- `sig`: base64 ECDSA over the canonical JSON of the pack without `sig` (sorted keys, no whitespace; spec in
  `docs/quest-pack.md`). The signature covers faction flags so a re-publisher cannot strip them.
- Document in the phone app's `docs/quest-pack.md` (replaces the "not a signature" note's context; digest stays as is).

## Editor (this repo)
1. **Faction state**: `fetchCallsign()` (`index.html:1439`) also stores `faction` from `/api/me` in `pdPlayer` and in
   the project (`projectData`, `applyProjectData`, `projectState`/`restoreProjectState` around `:556-585`, `:1633`).
   Show it in the AUTHOR box (`renderPlayer`, `:1455`).
2. **Flags**: add `factionOnly` to `blankQuest()` (`:389`) and `toEntry()` (`:506`); a `storyFlags[id]` map parallel to
   `storyNames`; a pack-level flag next to `projectPacks[name]` meta. Thread all three through `installPack`,
   `packFromPackObject` (`:937`, which drops unknown keys), `buildPack` (`:1000`) and the project save/load.
3. **UI**: checkbox in `renderForm()` (`:707`) near Author (pattern: `f_gate_geo`); storyline row in `renderStoryPanel`
   (`:1776`); pack row in the `#phone` bar (`:239`). Disabled with a hint until a faction is known.
   Quest list (`renderList`): group faction-only items under "Faction Quests". Mark them in map markers.
4. **Signing**: private key never enters the renderer.
   - `main.js`: generate/load the keypair, encrypt the private JWK with Electron `safeStorage` in `userData`; IPC
     `pd:key-info`, `pd:sign`, `pd:key-export/import` (backup). `preload.js`: expose them next to `request`.
   - Page: `buildPack` adds `author` + `sig` when running in the app; plain browser exports unsigned.
   - `packFromPackObject`: verify with `crypto.subtle` (secure context on `pdapp://`); store `meta.authorFp`,
     `meta.verified`. Editing is allowed only when the fingerprint matches the local key; otherwise the pack opens
     read-only with a "Fork under my key" action (copies, drops signature, re-signs on export).
   - Any edit invalidates the old signature; export re-signs only for own-key packs.
5. **Rename sweep**: grep for guild/Guild in this repo (none today) and in the phone docs.

## Phone app (separate follow-up)
- `AppSettings`: faction setting; `QuestWebServer` `/api/me` returns `{callsign, pid, faction}` (`:206`).
- `PeerService` hello (`:222`, `Protocol.hello`) carries faction; faction-only quests are relayed to everyone.
- `QuestGroups` (`:11`, `:33`, `:53`): new `FACTION QUESTS` group, shown only when the quest's faction equals
  the player's. `QuestStore`/`Quest`: store `factionOnly`, `faction`, author fp, verification state.
- Import: verify `sig`; show Verified/Modified/Unsigned; unverified packs still import (compatibility).
- Open: a "secret" faction (hidden from others) conflicts with filtering by hello; out of scope for v1.

## Order of work
1. Commit anything pending, then wire-format doc. 2. Editor flags + UI + project/pack plumbing. 3. Editor signing.
4. Phone side (faction setting, `/api/me`, grouping, verification).

## Verification
- `npm run smoke` in `quest-editor-app` (extend `runSmokeTest`, `main.js:84`): checkbox disabled with no faction;
  flag round-trips through export/import; signed pack verifies; one-byte edit fails verification; foreign-key pack
  opens read-only.
- `PDAPP_EVAL` snippets for sign/verify; `PDAPP_SMOKE_PHONE` against a phone/emulator for `/api/me` faction.
- Two-device LAN test: same-faction phone sees "Faction Quests", other-faction phone receives but hides them.
- `npm run dist:mac`, double-click the built app, confirm the key persists across launches.
