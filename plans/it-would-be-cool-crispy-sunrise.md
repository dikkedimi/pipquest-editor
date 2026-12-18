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
- **Moon events:** availability for lunar events, such as blood moons (total lunar eclipses), lunar eclipses and
  supermoons, next to the moon phase. Needs: the event list, a per-event time tolerance, and a new key in the pack
  (plus phone support). Planned in `plans/moon-events.md` (background plan, not started).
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

## Beno Hofman pack work: moved to its own repo (2026-12-16)

The pack work now lives in its own repo: `~/Development/Github/benos-stad-pack` (last commit 1cc4b2e). That repo holds
the scripts, the source data, `placed.xlsx`, `raw/` (including `genealogie.html`, a research note for the Bommen Berend quest), the pack and the exports (commit 38c6fd7). Its code was
checked: the build reproduces the committed `benos-stad.pack.json`. Make all future pack changes there.

- `tools/benos-stad/` in this repo is a copy kept until the move is confirmed. It can be removed after that.
- `tools/benos-stad/raw/genealogie.html` is now also in the new repo (38c6fd7), as a research note.
- `plans/` stays in this repo.
