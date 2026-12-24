# Roadmap: PipQuest Editor 0.9.2 and 1.0

Status: **plan**, decided 2026-12-18. The editor follows PipDroid's versions:
- **Editor 0.9.2** goes with **PipDroid 2.0**. Finished first; work continues in the week of 2026-12-21.
- **Editor 1.0** goes with **PipDroid 2.1**. Planned for next week; nothing built yet.

The phone side is in PipDroid's `PLAN.md` ("Roadmap (decided 2026-12-18)") and `docs/roadmap-2.1.md`. Item names
(ED, CP, G, NAR, EV, P2P) are the same in both repos.

## Ground rules
- **Compatibility.**
  - Everything that works in 0.9.2 / PipDroid 2.0 keeps working: quests, storylines, entry gates, packs and projects.
  - Pack version stays `1`; new things are optional keys that older readers ignore.
  - Where a 1.0 feature needs a fix in 0.9.2 to stay compatible, it is backported.
- **Privacy.**
  - 0.9.2 / 2.0 stay the privacy-first versions: no personal data, LAN only.
  - The editor stores a player's callsign and player ID only as quest authorship.
  - In 1.0 / 2.1 only **events** may involve personal data (registration), and only through a proven third-party
    registration system. The editor and PipDroid never store it, and need no EULA or long privacy statement.
- **Shared specs** live in PipDroid's repo (canonical) with a copy in this repo's `docs/`, like `docs/entry-gates.md`:
  `docs/narratives.md` and `docs/events.md`, each with test packs.

## 0.9.2: finish (with PipDroid 2.0)
Released so far: entry gates and sealed (geolocked) quests, gate windows, bonus XP and community perks, project merging,
`.piq` / `.paq` files. Still to do:

- [ ] **ED1 — map hidden** (requested 2026-12-18):
  - With the map hidden, the map selector shows where the pack content view selector belongs. Show the pack content
    view selector there instead: the map selector only makes sense with the map.
  - If the map is hidden, the editor (the quest / gate form) should be open, so the screen isn't empty.
- [ ] **F1/F2 — faction-exclusive quests** (changed 2026-12-23, to match PipDroid's spec):
  - A quest's `faction` key, `FAC-` + 8 uppercase hex characters, per quest (no pack-level faction).
  - Done: kept on import and export, validated, covered by the pack signature.
  - To do: a form field (typed ID, or picked from IDs kept in the project; the phone gives no memberships), a mark in the
    list and on the map, sent only to phones whose `/api/me` `features` lists `factions`.
- [x] **F3 — docs:** `docs/pack-factions-and-signing.md` matches the phone's spec (2026-12-23).
- [x] **SIG — signature checks:** a signature is checked when a pack loads (VERIFIED / MODIFIED / UNSIGNED / DEV /
  UNCHECKED), the author is matched on PID and key fingerprint, and legacy packs can be upgraded (**Upgrade pack**).
  Not tested against a real phone yet.
- [ ] **CP-XP — companions in the XP estimate:**
  - The route panel's XP estimate can show a party: the regular reward + 66% for every other party member who
    completes the quest (PipDroid CP4).
  - A party-size choice in the estimate; display only, nothing in the pack.
- [ ] **Docs:** README and release notes for 0.9.2 (factions, companions).

## 1.0: narratives and events (with PipDroid 2.1)
The editor gets tabs. Tab 1 is today's editor (quests, storylines, gates).

### Tab 2: narratives
A node editor that strings together entry gates, quests, **splits**, **merges** and **multi-ended** quests.
- [ ] **NAR1 — spec** `docs/narratives.md` (PipDroid canonical, copied here):
  - graph keys in pack version 1: nodes (quests, gates), edges, a choice rule at a split (code, place or tap), merges
    and endings;
  - a **linear fallback**: the editor also writes `chainId` / `chainIndex` for one main path, so 2.0 phones and 0.9.2
    editors see a plain storyline;
  - storyline digests stay as they are.
- [ ] **NAR2 — editor tab 2:**
  - a canvas with nodes and links;
  - validation (dead ends, loops, unreachable endings);
  - a route and XP estimate per path;
  - export with the linear fallback.

  Quests and gates stay the same objects as in tab 1, so a node opens the usual form.
- [ ] **NAR3 — compatibility:**
  - a narrative pack opened in 0.9.2 keeps its graph keys (unknown keys are kept, the way `packFromPackObject` already
    keeps gates);
  - SYNC to a 2.0 phone sends the fallback only;
  - shared test packs.

### Tab 3: events in an arena
Authors collaborate on small events in a fixed part of the map.
- [ ] **EV1 — spec** `docs/events.md` (PipDroid canonical):
  - an arena (polygon + time window);
  - co-authors;
  - an organiser key that signs the event pack;
  - a reference to a registration: an opaque ticket or token, never personal data.
- [ ] **EV2 — editor tab 3:**
  - draw the arena;
  - invite co-authors and merge their work: today's project merge, extended per arena;
  - organiser signing;
  - quests and gates in an event stay inside the arena.
- [ ] **EV3 — registration:** the editor only links to the third-party system the event uses. It stores no
  registrations.

### 0.9.2-compatible export
- [ ] **EXP1:**
  - every 1.0 pack also loads in a 0.9.2 editor and plays on a PipDroid 2.0 phone;
  - narratives use their linear fallback, and events are left out;
  - the editor warns when something can't be expressed for older readers.

### P2P
PipDroid 2.1 (contacts and gossip beyond the LAN) needs no editor work. The editor keeps syncing with the author's own
phone over the LAN.

## Ideas (not planned yet)
Collected 2026-12-16; none are started.
- **Terrain from elevation:**
  - set terrain automatically from the elevation data;
  - needs a rule, for example climb per km of the walk into the quest, bucketed 1 to 5. Decide the buckets.
- **Difficulty for puzzles:** difficulty follows the puzzle element's difficulty. Needs the puzzle types and their
  scale.
- **Moon events:**
  - availability for lunar events (blood moons, lunar eclipses, supermoons), next to the moon phase;
  - needs the event list, a per-event time tolerance, and a new pack key (plus phone support);
  - background plan: `plans/moon-events.md`.
- **Tags:** a tag-based theme system for quests (for example history, water, architecture). Needs the tag list and
  whether a quest can have several tags.
- **Transit:** integrate public transit in the editor and the app (idea from 2026-12-24, while waiting for the bus).
  Possible uses: a walk or ride between checkpoints shown with its transit legs; a quest that starts at a stop or
  station; a transit-based journey measure. Open: which transit data source (and its licence), whether the phone works
  offline, and how transit legs change the journey measure and the signed content (any new key is part of the pack
  signature, see `docs/signing-and-publishing-spec.md`).

## Notes terminology
- **Quest description** (`description`): the quest's own text, shown in the phone's quest details.
- **Pack notes** (top-level `notes`): working plans for a pack. The editor keeps and exports them; they are never sent
  to the phone.
- **Quest research notes** (`researchNotes`): an editor thing only. Never sent to the phone or gossiped.
- **Quest notes** (separate notes per quest that a player sees): open. Whether and how they enter a pack is still to
  be decided. A "Quest notes" filter in the phone's NOTES is only an idea (PipDroid `PLAN.md`, Ideas).

## Order
1. Finish 0.9.2: ED1, F1–F3, CP-XP.
2. NAR1 (spec, together with PipDroid).
3. Tab 2 (NAR2, NAR3).
4. EXP1.
5. Tab 3 (EV1–EV3).
