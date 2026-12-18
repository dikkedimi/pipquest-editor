# Entry gates and sealed geolocked quests (phone app + editor)

## Context
A new quest type, the **geolocked quest**: a single quest or storyline that travels quietly through LAN/P2P gossip
and **cannot be viewed or activated until the player is at its coordinates**. Then:
- a discovery toast shows;
- the marker appears;
- the quest becomes the tracked/active quest.

Rewards:
- **Discovery:** +25 XP.
- **Completion:** the regular reward, from distance, climb and water (bridges count as crossings).
- **Bonus:** up to 500 XP.
- **Community perk:** optional, with at most 3 buffs of +1 to a skill. The perk chooses the skills, not the player.

Discovery radius defaults to 3 m.

Built on a general **entry gate** (the user's direction): a named marker that, when reached, opens a hidden quest or
storyline without completing it. The quest's own check still applies.
- **Geolocked quest** = a quest or storyline behind a **sealed** gate. Its content is encrypted and can only be
  unlocked at the spot (user's choice: "Sealed", not just hidden by the app).
- **Narrative entrance** = a **visible** gate: a marker with only a name, opening a hidden storyline. Plain data, the
  same mechanism.
- **Later, out of scope:** several possible endings (variety). Branching/merging quest webs (LARP) are far off: the
  project is 5 days old.

Both apps must stay compatible with what exists: pack v1, storylines, signing, the gossip rule, Get from phone and
SYNC.

What exploration showed (facts the plan builds on):
- **Gossip:**
  - geo-only quests can't travel: `QuestStore.publicQuests()` requires `secretHash`, and `PeerService` drops
    `QUEST_SYNC` quests without one;
  - `Protocol.questJson` drops `pack`, `authorId` and `sig`;
  - `Protocol.questSync(q, storyRecord)` already sends a record alongside a quest.
- **Old apps would show the quest:** unknown keys are ignored (`QuestJson`), and `pack: 2` is rejected everywhere.
- **Storage:** `hidden` already means *deleted*. DB is at v9.
- **Hiding has a natural home:** locked storyline steps are filtered in `CompositeQuestSource.fetchNear`
  (`QuestChain.filterUnlocked`).
- **Location:**
  - `MainMenu.trackingCallback` gets the full `Location`, every 5 s;
  - `QuestProximity` runs only with the proximity alert on (off by default);
  - `QuestGeo` / `QuestProximity` radius is 25 m;
  - `PreciseFix` averages fixes;
  - foreground only.
- **XP:** `Experience.questReward(q)` is paid once, in `MainMenu.finishCompletion`.
- **Perks:** hardcoded booleans; only Speech is buffed (`withPerkBonus` in `initSkills` / `onActivityResult`).
- **Editor:**
  - no type, radius or XP fields;
  - `packFromPackObject` drops unknown keys;
  - journeys only for storyline steps 2..N (`journeyFor`);
  - `computeRoute(pts)` works for any two points;
  - water is counted per polygon touched; there's no separate bridge logic, so a bridge counts as a crossing.

## Pack format (shared contract, pack stays v1)
A new optional pack-level array **`gates`**, a sibling of `storylines`. Two kinds of gate.

**Visible gate (plain):**
```json
{ "id": "GTE-1A2B3C4D", "name": "Abandoned Station", "lat": 53.219, "lng": 6.568, "radiusM": 3, "opens": ["STO-0E58A18C"] }
```
- `opens` lists quest (`PIP-`) or storyline (`STO-`) IDs whose entries stay in plain `quests[]` / `storylines[]`.
- They're hidden until the gate is entered; a storyline opens at checkpoint 1.

**Sealed gate (geolocked):** the gate *and everything it opens* are encrypted. Those quests and storylines are **not**
in the plain `quests[]` / `storylines[]`.
```json
{ "id": "GTE-5E6F7A8B", "sealed": { "v": 1, "area": "<hex>", "cellM": 4, "iter": 150000,
  "salt": "<b64>", "iv": "<b64>", "box": "<b64>" } }
```
- **Plaintext of `box`:**
  `{"gate":{name, lat, lng, radiusM, opens}, "quests":[entries as toEntry writes them], "storylines":[records]}`.
- **Fine grid** with cells of `cellM` metres (default 4):
  - `i = floor(lat / dLat)` with `dLat = cellM / 111320`;
  - `j = floor(lng / dLng)` with `dLng = cellM / (111320·cos((i+0.5)·dLat))`.
- **Key:** `PBKDF2-HMAC-SHA256(password = "GTE-id|i|j", salt, iter, 32 bytes)` → AES-256-GCM over `box` with `iv`.
  The GCM tag verifies the right cell.
- **`area`:** `SHA-256("GTE-id|" + I + "|" + J)` on a coarse 1000 m grid (same formula). It tells the phone when to
  start trying fine cells.
- **Unlocking:** the phone tries its own fine cell and the 8 neighbours. After decrypting, the exact check applies:
  the averaged fix within `radiusM + min(accuracy, 5 m)`, accuracy ≤ 15 m.
- **Sealing:** the editor seals with a fresh salt + iv whenever the sealed content changes, and keeps them while
  nothing changes. That keeps the pack snapshot and signature stable.
- **Shared test vectors** (fixed gate, salt, iv, positions → `i, j`, key, box) live in both repos' docs and tests.

**Quest keys** (plain or inside a sealed box):
- `bonusXp`: 0..500, clamped by the app.
- `perk`: 1..3 distinct skills from the phone's 13 keys, +1 each; `name` at most 30 characters; `id` of the form
  `CP-XXXXXXXX`.
- For storylines, bonus and perk sit on the last checkpoint.

**Other rules:**
- **Discovery XP (25)** is an app constant, not a pack key. It's paid once per gate, on entry.
- **Journey:** a gated single quest, or checkpoint 1 of a gated storyline, gets `journey` = the walk gate → quest
  (inside the box for sealed gates).
- **Signing:** covers `gates` as it travels (sealed).
- **Updates:** a missing `gates` on an update keeps what's stored; `[]` clears it, so an older editor can't erase it.

**Author copy:** SYNC to the author's **own** phone adds `gates[].plain` (the unsealed record and its quests). The
phone keeps it privately for `/api/export`, so Get from phone works. It's never gossiped and is stripped from
`packOf` for anyone else.

**Spec:** the phone repo's `docs/quest-pack.md` stays canonical (also fill in the missing `gate` / `journey` /
`authorId` rows). New `docs/entry-gates.md` in both repos.

## Phone app (pipdroid, branch `entry-gates` from `dev`)
1. **Storage** (`QuestStore`, v10)
   - Table `Gates`, with columns:
     - `id` (primary key)
     - `name`, `lat`, `lng`, `radiusM`, `opens`
     - `sealed TEXT` (the record as it travels)
     - `plain TEXT` (author copy)
     - `pack`
     - `entered INTEGER DEFAULT 0`
   - Quest columns `bonusXp`, `perk`, `viaGate` (the gate a quest came out of).
   - Methods: `saveGate`, `gates()`, `closedGates()`, `markEntered`, `isBehindClosedGate(q)`.
   - `importPack` / `recordPack` read `gates`, keep the author copy only when the pack's author is this phone, and
     follow keep-unless-null.
2. **Crypto** (new pure class `quests/GateSeal.java`, with tests)
   - Grid math, the area hash, `open(sealed, gateId, lat, lng)` → plaintext or null.
   - PBKDF2 via `Mac("HmacSHA256")`, a small manual loop, because `SecretKeyFactory` PBKDF2-SHA256 needs API 26 and
     minSdk is 24.
   - AES/GCM/NoPadding.
3. **Model + JSON:** `Gate` and `CommunityPerk` classes; `Quest.bonusXp` / `perk`; `QuestJson.gatesFrom` / `packOf`
   (strips `plain` for others); `/api/export` returns the author copy.
4. **Hiding**
   - Quests behind a closed visible gate are filtered in `CompositeQuestSource.fetchNear`.
   - Sealed content doesn't exist as quests until opened.
   - Quests with `viaGate` from a sealed gate never travel unsealed: excluded from `publicQuests()`.
   - `/api/overview` lists nothing behind closed gates.
5. **Visible gates:** a gate marker with its name on the map (`QuestMarkerIcon` variant, door/arch); not in the list.
   **Author's view (sanity checks):** on the author's own phone (pack author = this phone's player ID, author copy
   present), gated and sealed quests **are listed**:
   - in their pack group, marked `[GATED]` / `[SEALED]` with the gate's name;
   - on the map, marked dimmed;
   - with no discovery XP and no tracking change, as today for own quests.

   Other players see nothing until they enter the gate.
6. **Entering** (new `quests/GateCheck.java`, pure, with tests), fed from `MainMenu.trackingCallback`, independent of
   the proximity alert:
   - **Visible gate:** within 25 m → `PreciseFix` → enter at `radiusM + min(acc, 5)` with acc ≤ 15 m.
   - **Sealed gate:**
     1. Each fix: compare the coarse 3×3 area hashes, which is cheap.
     2. In the area: on each new fine cell, try `GateSeal.open` on 9 cells on a background thread (~1–2 s).
     3. Once opened, run the same exact check as a visible gate.
     4. On entry: save the quests (`saveReceived`, `viaGate`) and storylines, then `markEntered`.
   - **On entry, either kind:**
     - `Experience.award(QUEST, 25, "Discovered: …")`, once; own packs get no XP, as today;
     - `PipToast` "DISCOVERED: …" with `aud_newTab`;
     - the opened quest or checkpoint 1 becomes tracked (`setTrackedQuest` + `setActive` + `reload`).
   - Entering never completes a quest.
7. **Completion** (`finishCompletion`): the check is unchanged; reward = `questReward(q)` (journey from the gate) +
   `min(bonusXp, 500)`; `perk` → `unlockCommunityPerk`.
8. **Community perks** (`Experience`)
   - Prefs `COMMUNITY_PERKS` as JSON, keyed by perk id, earned once.
   - Each perk gives at most 3 × +1; **no cap across perks**.
   - `speechBonus()` becomes `skillBonus(skill)` for all 13 skills at the two `withPerkBonus` sites.
   - Shown in STATS > PERKS and `showSkillBuff`.
9. **Gossip**
   - New message `gate_sync` carries a sealed gate record, or a visible gate record together with its quests.
   - **Capability:** `hello` gains `caps: ["gates"]`; gates are sent only to peers with it.
   - **Travel rule:** only from signed, published, non-testing packs (the existing rule), relayed like quests.
   - **Quiet:** no toast, not in the summary.
   - Quests behind a visible gate may travel without `secretHash`.
10. **Editor capability:** `/api/me` or `/api/ping` returns `features: ["gates"]`.
11. **Docs + tests**
    - Docs: `docs/quest-pack.md`, `docs/xp.md`, `docs/entry-gates.md`.
    - Unit tests: `GateSealTest` (test vectors, a neighbour cell opens, a far cell doesn't, a wrong gate id fails),
      `GateCheckTest`, `QuestJsonTest` (gates round trip, author copy stripped for others, keep-unless-null), perk
      bonus.

## Editor (pipquest-editor, `quest-editor/index.html`)
1. **Model**
   - Per pack: `gates` (plain records, including sealed ones: the editor is the author's side).
   - Persistence: in `projectPacks`, `projectState`, `projectData` / `applyProjectData`, `switchPack` /
     `activatePack`.
   - Per gate: a `sealed` flag and a cached seal (salt, iv, box + a content print to know when to re-seal).
   - Quests gain `bonusXp: 0, perk: null`.
   - `newGateId()` with prefix `GTE-`.
   - Constants mirrored from the phone, each with a comment:
     - `GATE_DEFAULT_RADIUS_M = 3`
     - `SEAL_CELL_M = 4`
     - `SEAL_AREA_M = 1000`
     - `SEAL_ITER = 150000`
     - `GATE_DISCOVERY_XP = 25`
     - `BONUS_XP_MAX = 500`
     - `PERK_MAX_SKILLS = 3`
     - `SKILLS` (13)
2. **Sealing** (WebCrypto `crypto.subtle`: PBKDF2 + AES-GCM; the same grid math as the phone)
   - `buildPack` writes plain gates as they are.
   - For sealed gates it moves the gate's quests and storylines into the box, writes the `sealed` record, and adds
     `plain` only for SYNC to the author's own phone.
   - `packFromPackObject` reads plain gates, keeps sealed records it can't open (opaque), and uses `plain` when
     present.
   - **Where it works:** Mac app, M2 iPad app and phone-served page. The legacy Safari 12 build served over http
     has no `crypto.subtle`: it shows sealed gates as locked and can't seal. Check whether the iOS 12 app's
     `pdapp://` scheme counts as a secure context.
3. **UI**
   - **List:** a "GATES" group.
   - **Map:** a gate marker (door/arch SVG; dashed when sealed) with its `radiusM` circle and dashed lines to what
     it opens.
   - **Gate form:**
     - name;
     - lat/lng (double-click places it);
     - radius;
     - "Sealed (geolocked)" checkbox;
     - "Opens": the pack's storylines and loose quests;
     - Delete.
   - **Quest form shortcut:** "Behind an entry gate" / "New gate here".
   - **Bonus XP + Community perk** fields (name + up to 3 skill dropdowns), on the last checkpoint for storylines.
4. **Validation:** `gateProblems()` plus `problems()` additions:
   - gate ID, name, position, radius;
   - `opens` refers to the pack's own items; one gate per quest or storyline;
   - bonus 0..500; perk name and 1..3 distinct skills.
   - `buildPack` refuses while any gate has problems.
5. **Journeys**
   - `journeyFor` / `journeysMissing` / `journeyWarnings` / `measureAllJourneys` / `packFromPackObject` treat the
     gate as the predecessor of a gated single quest or checkpoint 1: `journeyKey(gate, q)`.
   - Reuse `computeRoute([gate, q])`.
   - The XP estimate adds +25 discovery and the bonus.
6. **Phone compatibility**
   - Without `features: ["gates"]`, SYNC refuses packs with gates and says why.
   - Get from phone keeps gates through the author copy.
7. **Docs:** README feature list + `docs/entry-gates.md`.

## Compatibility with what exists
| Case | Result |
|---|---|
| Old phone, gossip | Never receives gates (capability) |
| Old phone, SYNC | Refused by the editor |
| Old phone, pack file import | Sealed content is simply absent (unreadable box). Visible-gate quests show openly (documented) |
| Old editor, Get from phone | Drops gates; its SYNC can't erase them (keep-unless-null) |
| Pack version | Stays 1 |
| Signing / storyline digests | Unchanged |
| Existing quests | Unaffected |

## Accepted limits
- **Brute force:** sealing stops the app and casual data-reading from revealing a geolocked quest. A determined
  attacker with the pack and a computer could brute-force the cells inside the ~1 km area hint, at 150k PBKDF2
  rounds per guess.
- **Grid radius:** the effective unlock radius is grid-based (a 4 m cell plus its neighbours) before the exact
  3 m (+ accuracy) check.
- **Foreground only:** discovery works only while the app is open; geofencing / a foreground service is a later step.

## Implementation order (parallel after step 1)
1. Spec + shared test vectors: phone `docs/quest-pack.md` + `docs/entry-gates.md`, both repos.
2. Phone track: the `pipdroid-dev` session, branch `entry-gates`, phone steps 1–11.
3. Editor track: this session, editor steps 1–7, against the stand-in phone (`/tmp/pqmock/phone.js` extended with
   `features` and `gates`).
4. Integration: real phone + M2 iPad + Mac, with the same test vectors on both sides.

## Verification
- **Phone unit tests:** `GateSealTest` (shared vectors, neighbour cell, far cell, wrong id), `GateCheckTest`
  (accuracy rule, storyline opened at checkpoint 1, entry doesn't complete), `QuestJsonTest`, perk bonus (3 × +1 per
  perk, no cap across perks, 13 skills); the existing 142 tests stay green.
- **Editor headless tests** (mock phone):
  - seal → open with the shared vectors (matches Java);
  - export → import keeps gates, bonus and perk;
  - a sealed pack contains no plain quest of that gate;
  - SYNC refused without the feature;
  - journey from the gate.
- **End to end:**
  - editor SYNC → phone: nothing of the sealed quest shows, and `/api/overview` doesn't list it;
  - walk (or mock location) to the spot: it unlocks, toast, +25 XP, marker, tracked, not completed;
  - complete: regular XP + bonus, perk on STATS > PERKS, skills +1;
  - two phones: a new phone gets it quietly, an old phone gets nothing.
- **Emulators:** the two read-only `PipDroid_Peer` emulator copies from the gossip test (PROJECT.md), each with its
  own test callsign and player ID:
  - Emulator A is the author: it sees the quest in its list as `[SEALED]`.
  - Emulator B gets the pack by gossip: nothing visible.
  - Then B's mock location goes to the spot (`adb emu geo fix <lng> <lat>`): it unlocks, toast, +25 XP, tracked.
  - Never on the real phone, until the emulator test passes.
