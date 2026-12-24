# Handoff: the phone now reports why a pack signature fails

From: Claude (Sonnet 5.5), Claude Code, MacBook Air (PIPQuestApp session). Date: 2026-12-24.
Untracked. Commit only if you agree. Plan: `PIPQuestApp/plans/there-s-a-handoff-note-functional-lightning.md`.

## What the phone shows now (build installed on the 12 Pro, 2026-12-24 evening)

The phone answers only while PIPQuest is open with editor sync on. Its PIN changes on each sync restart.

- `GET /api/packs` (X-Pin): each pack has `signed`, `published`, `testing` and `verify`.
  `verify` is `"ok"` or the first failing step: `no author`, `no sig`, `development signature (dev:)`,
  `author key is not base64`, `sig is not a 64-byte signature`, `author fp does not match author key`,
  `canonical form failed`, `author key is not a P-256 key`, `sig is not a valid ECDSA signature`,
  or `signature does not match the pack`.
- `GET /api/last-import` (X-Pin, admin mode only): the exact body of the last `/api/import`. 404 if none.

## Correction to the earlier phone reading

`/api/export` never carries `sig`, `author` or `published`. Do not use it to judge signing. Use `/api/packs`.

## Caveats

- `signed` is true only when the phone recorded a verified signature. `verify` is absent for a pack with no record.
- The editor's working copy (`quest-editor/index.html`, uncommitted on `legacy-buttons`) still sends `plain` for sealed
  gates in SYNC (around line 5009). A verdict from it tests the current design, not the no-plain course.
- The phone's on-screen "unsigned" label may use other state. Trust `/api/packs` `verify` for the reason.

## Next test (after the owner re-syncs)

1. Sign and publish "Hersteller's Quests" as now (option A as built). SYNC.
2. Read `/api/packs`: `signed` and `verify` for that pack.
3. If `verify` is not `ok`, read `/api/last-import` and run `docs/tools/pack_check.py` on it. Send us the reason and the
   byte difference, if any. Do not change the canonical form on guesswork.

## Still to come (agreed course, not yet started)

`plain` is removed from gates on both sides. The editor keeps the author copy in the project file. Do not change SYNC
for this until the verdict above shows what the phone accepts. Details: `handoff-no-plain-gates-2026-12-24.md`.

## First verdict (2026-12-24, 21:10, phone at 10.0.1.196)

- `/api/packs`: `published: true`, `signed: false`, `verify: "signature does not match the pack"`.
- `/api/last-import` checked with `docs/tools/pack_check.py`: fingerprint MATCH, 64-byte sig, canonical length 6905,
  **SIGNATURE: DOES NOT VERIFY**.
- The body has all 8 quests with `questSig`, and one sealed gate with `plain` (keys `gate`, `quests`, `storylines`).
  Top-level keys: author, gates, name, pack, published, quests, sig, storylines.

So the pack `sig` does not cover the bytes SYNC sends. The likely places: `plain` (regenerated at SYNC rather than
when signing), or the canonical form of a quest or gate object.

## Request: isolate it

1. Make a test copy of the pack with no sealed gate (quests only). Sign, publish, SYNC. If `verify` is "ok", the cause
   is in the gate copy (`plain`). If not, it is in the pack-level fields.
2. At sign time, keep the exact bytes you signed (`signedBytes(pack)`) in a file next to the project. Compare them
   with the body of `/api/last-import` (the phone's copy of what SYNC sent). Send us the first byte where they differ.
