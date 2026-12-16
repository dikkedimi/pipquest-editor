# Plan: "Beno's Stad" quest pack for PipQuest

## Context
The user wants the ~400 episodes of Beno Hofman's OOG TV series "Beno's Stad" (1998 to 2010) as a checkpoint
quest pack. Research so far:

- **A near-complete episode list exists.** genealogiegroningen.nl lists 397 entries as
  `NNN (DD-MM-YYYY) - Title - subject`, numbered 001 to 401. Missing: 025, 115, 116, 121. Entries 083 and 324 are
  malformed (bracket typos). 401 is a 2023 special, not part of the 400-episode run. The links on that page are not
  real URLs. The YouTube playlist and OOG TV pages carry the episodes.
- **There is no route in the source.** Each episode is a topic. Many titles name a place or address
  ("Grote Markt 41 en 42", "Oude Boteringestraat 52", "Vismarkt 40", "Spilsluizen 18"). Many are people or themes
  (Wallage, Suiker, Vluchtelingen, Kerst) with no coordinates.
- **I cannot watch the episodes.** Locations come from titles, subjects and geocoding only, so every coordinate
  needs a human review.
- **Rights.** The episodes are OOG TV / Beno Hofman content. Titles and dates are facts, but publishing the pack
  needs the rights holder's consent. Descriptions must be written fresh, never copied from transcripts.

Answers from the user: **walkable themed routes** (storylines by neighbourhood or theme, ordered as walks), and
episodes without a place go to **a separate list for the user to place by hand**.

## Approach
Work in a new folder `quest-editor-app/../tools/benos-stad/` (outside the app, so nothing ships in the editor).
Plain Node scripts, no new dependencies.

1. **Parse the list** (`parse.js`): save the raw list as `episodes.txt`, parse to `episodes.json`
   `{nr, date, title, subject}`. Tolerate the 083 and 324 typos, drop 401, and report the four missing numbers.
2. **Classify** (`classify.js`): mark each episode as *place* (title names a street, square, building or address)
   or *no place* (person, theme, event). Start rule-based, then I review the output by reading it. Write
   `unplaced.csv` (nr, date, title, subject) for the user.
3. **Geocode the place episodes** with the PDOK Locatieserver, the same service the editor's place search uses
   (reuse the endpoint from `searchPlace` in `quest-editor/index.html`). Free, no key. Require the result to be
   inside Groningen; low-confidence or missing hits go to `unplaced.csv`.
4. **Group into storylines**: cluster by area or theme (for example Grote Markt area, Diepenring, Zuiderdiep,
   industry), roughly 8 to 25 checkpoints each. Order each as a walk by nearest-neighbour, then fix by hand.
5. **Generate the pack** (`build-pack.js`), as `toEntry` writes it in `quest-editor/index.html`:
   - `id`: `PIP-` plus 8 uppercase hex characters, derived from the episode number so reruns give the same IDs.
   - `title`: the episode title. `description`: one fresh sentence plus "Beno's Stad, aflevering NNN
     (date), OOG TV".
   - `author`: the user's callsign. `difficulty` 1, `terrain` 1.
   - `gate: {geo: true, code: false}` with `secretHash: ""`, so no secret codes are needed.
   - `chainId` and `chainIndex` per storyline, plus the `storylines` records with the digest computed as in
     `storylineDigest` (SHA-256 of `id:` plus the quest IDs in step order).
   - Journeys are left out: the editor's route panel measures them after import.
6. **Import and review** in the editor ("Import" in the PACK section). Journey warnings will list the unmeasured
   walks. The user places the `unplaced.csv` episodes by hand.

## Critical files
- `quest-editor/index.html`: `toEntry`, `problems`, `storylineDigest`, `packFromPackObject` (the pack format to match).
- `docs/pack-factions-and-signing.md`: optional pack keys (factions, signature). Not needed for a first pack.
- New: `tools/benos-stad/{parse,classify,build-pack}.js`, `episodes.txt`, `unplaced.csv`, `benos-stad.pack.json`.

## Verification
- Counts add up: placed plus unplaced equals 397 parsed episodes.
- Every generated ID matches `PIP-[0-9A-F]{8}` and is unique, and every coordinate is inside Groningen.
- Import the pack in the app and check the status line reports the expected quest count and no quest is
  highlighted as missing something (the editor's `problems` check).
- Open two or three storylines in the editor and confirm the markers sit at the named places.
- Spot-check about 20 geocoded episodes against the episode title.

## Open points for the user
- Permission from OOG TV / Beno Hofman before publishing the pack.
- Which callsign to use as author.

## Status update: Beno's Stad pack
The working plans for the Beno Hofman pack are kept in the pack itself, under its `notes` key
(`tools/benos-stad/benos-stad.pack.json`). The build script `tools/benos-stad/build-pack.js` writes them, so they
survive a rebuild. The editor ignores that key when it loads a pack.

Open items and ideas (summary; the pack's `notes` key is the source):
- Paterswoldseweg 43 still needs an episode (159, 18 or 23).
- 339 episodes still have no position: `tools/benos-stad/unplaced.csv`.
- Gameplay idea: order storyline steps toward the city centre. Not applied.
- Clue list (quest, hint, source) before publishing, if codes or hints are added.
- Rights and author callsign before publishing.

## Open editor ideas (2026-12-16, not started)
- **Terrain from elevation:** set terrain automatically from the elevation data. Needs a rule: for example climb per km
  of the walk into the quest, bucketed 1 to 5. Decide the buckets.
- **Difficulty for puzzles:** difficulty should follow the puzzle element's difficulty. Needs the puzzle types and
  their scale.
- **Tags:** a tag-based theme system for quests (for example history, water, architecture). Needs the tag list and
  whether a quest can have several tags.

## Notes terminology (2026-12-16, corrected)

- **Quest description** (`description`, exists): the quest's own text. Shown in the phone's quest details.
- **Pack notes** (top-level `notes`, exists): working plans for a pack. The editor keeps and exports them; they are never
  sent to the phone (commit 1ce2119).
- **Quest research notes**: an editor thing only. Not implemented in the phone app. Source column in the pack work:
  "Quest Research Notes" in `tools/benos-stad/unplaced.csv`.
- **Quest notes**: taken from the notes added in `tools/benos-stad/placed.xlsx`. Which column, and how they enter a pack
  (per-quest field or not): open, to be decided in this repo. Not discussed in the PipDroid repo.
- Phone side: the "Quest notes" filter in NOTES is only an idea (PipDroid `PLAN.md`, Ideas).

## Files in tools/ and plans/ (not tracked by git)

Git reports `plans/` and `tools/` as untracked. Nothing in them has been added to git yet.

- `plans/it-would-be-cool-crispy-sunrise.md`: this plan.
- `tools/benos-stad/`: Beno Hofman pack work.
  - Scripts: `parse.js`, `classify.js`, `buildings.js`, `routes.py`, `read_xlsx.py`, `build-pack.js`.
  - Data: `episodes.json`, `places.json`, `buildings.json`, `routes.json`, `unplaced.csv` (has the Quest Research Notes column).
  - Source: `placed.xlsx` (placed episodes; the notes you added are here), `raw/` (`all.txt`, `entries.txt`,
    `genealogie.html`, `have.txt`, and more).
  - Output: `benos-stad.pack.json` (the pack, built by `build-pack.js`), `beno-s-stad.pack-export.json`,
    `beno-s-stad.pack-export-signed.json`.
  - Junk: `tools/.DS_Store`.
- Open: whether the pack exports (signed one in particular) should be committed, and whether `raw/` should be kept in git.


## Signing, publishing and research notes (2026-12-16, plan)
Follows `docs/pack-factions-and-signing.md` section 2 (author identity and signature).
- **Identity:** the author's PID (`PID-XXXXXXXX`) and callsign, with a key pair made in the editor (ECDSA P-256 via
  WebCrypto). The private key is stored as a non-extractable CryptoKey in IndexedDB.
- **Signed (lock):** a pack gets top-level `author` `{name, pid, key, fp}` and `sig` over the canonical JSON (keys
  sorted, no `sig`). Opening a signed pack that another key made is read-only. Verification: `VERIFIED`, `MODIFIED`
  (warning, read-only), `UNSIGNED` (editable).
- **Unlock and re-sign:** only the author's key (fingerprint match). Any edit clears the signature.
- **Published:** a top-level `published: true` flag. Allowed only when the pack is signed, all quests pass the
  editor's checks, and the author confirms it was tested. Only the author can unpublish. The phone propagates over
  gossip only published packs (phone side: to do).
- **Notes:** pack notes and per-quest Quest Research Notes never go to the phone. They stay in exports and imports.
- **Map framing:** `frameView()` re-reads the map size before fitting; to verify in the app.

## Decided (2026-12-16)
- **Key location:** the signing key lives on the phone, created with the PID. The editor asks the phone to sign, over the
  PIN-protected connection. Editing and export need no phone. Signing and unlocking do.
- **Publish rule:** a pack MUST be signed before it can be published. Unsigned or unpublished packs never travel over
  network gossip. Reason: XP rewards must not differ between players for the same quest.
- **Still open:** whether "tested" is also required before publishing.
- **Map framing:** `frameView()` re-reads the map size before fitting. Not yet confirmed on screen.
