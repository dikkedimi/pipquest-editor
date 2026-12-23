# Entry gates and sealed (geolocked) quests

Status: draft spec, shared by the PipQuest Editor (this repo) and PipDroid (a copy lives in its `docs/`; keep both
the same). PipDroid's `docs/quest-pack.md` is canonical for the pack format; this file holds the gate details and the
test vectors (the phone's `GateSealTest` reproduces them). Pack version stays `1`: everything here is optional, and
readers ignore keys they don't know.

## What a gate is
A named spot that, when the player reaches it, **opens** hidden quests or storylines. Entering a gate never completes
a quest: the opened quest still has its own check (spot, code, time window).

- **Visible gate**: a marker with only a name on the player's map (a narrative entrance). Plain data.
- **Sealed gate** (geolocked quest): nothing is visible, and the gate and everything it opens are **encrypted**. The
  phone can only decrypt it at the spot.

A quest or storyline is opened by at most one gate. Opening a storyline reveals checkpoint 1; later checkpoints follow
the usual chain rule.

## Pack keys
A pack-level array `gates`, next to `storylines`:

```json
"gates": [
  { "id": "GTE-1A2B3C4D", "name": "Abandoned Station", "lat": 53.219, "lng": 6.568, "radiusM": 3,
    "opens": ["STO-0E58A18C"] },
  { "id": "GTE-5E6F7A8B", "sealed": { "v": 1, "area": "<hex>", "cellM": 4, "iter": 150000,
    "salt": "<base64>", "iv": "<base64>", "box": "<base64>" } }
]
```

| Key | Rule |
|---|---|
| `id` | `GTE-` + 8 hex digits, upper case |
| `name` | 1..40 characters (visible gates; inside the box for sealed ones) |
| `lat`, `lng`, `radiusM` | the gate spot; `radiusM` 1..50, default 3 |
| `opens` | 1..10 IDs: quests (`PIP-…`) or storylines (`STO-…`) of the same pack |
| `windowRule` | optional time window in which the gate can be entered, same format as a quest's `windowRule` (`quest-pack.md`, *Time windows*); absent = always open. Anything but an object makes the gate invalid. Sealed gates keep it inside the box's `gate` (and `plain.gate`), never outside the sealed record |
| `sealed` | present only for a sealed gate, which then has no other keys besides `id` |

For a **visible gate**, the opened quests and storylines stay in the plain `quests[]` / `storylines[]` and are hidden
by the app until the gate is entered.

For a **sealed gate**, the opened quests and storylines are **not** in the plain arrays. They're inside `box`:

```json
{"gate": {"name": "...", "lat": 0, "lng": 0, "radiusM": 3, "opens": ["..."]},
 "quests": [ /* entries as in quests[] */ ],
 "storylines": [ /* records as in storylines[] */ ]}
```

**Author copy:** when the editor SYNCs, each sealed gate also carries `plain` (the unsealed content above).
- **Where it's kept:** only for packs that arrive through `/api/import`, the PIN-protected endpoint used only by the
  phone owner's own editor. Unsigned and testing packs have no pack-level `author`, so that key can't be the test.
- **A pack from someone else:** if a pack *does* carry `author.pid` and it isn't this phone's player ID, the phone
  drops the copy.
- **Use:** the phone returns it in `/api/export` (so the editor's Get from phone works) and shows the author their own
  gated quests as `[SEALED]`.
- **Never** sent to anyone else, and never kept from gossip.

**Updates (SYNC with `update=1`):** a missing `gates` key keeps the stored gates; `"gates": []` removes them.

## Quest keys that go with gates
| Key | Rule |
|---|---|
| `bonusXp` | 0..500, paid on completion on top of the regular reward (the app clamps to 500). For a storyline: on the last checkpoint |
| `perk` | `{ "id": "CP-XXXXXXXX", "name": "1..30 chars", "skills": ["SNEAK", ...] }`: 1..3 distinct skills, +1 each, earned on completion. For a storyline: on the last checkpoint |
| `journey` | for a gated single quest or checkpoint 1 of a gated storyline: the walk **gate → quest** (same shape as today) |

Skill keys: `BARTER BIG_GUNS ENERGY EXPLOSIVES LOCKPICK MEDICINE MELEE REPAIR SCIENCE SMALL_GUNS SNEAK SPEECH UNARMED`.

App constants (not in the pack): discovery **+25 XP** once per gate on entry; bonus at most 500; at most 3 buffs per
perk, with no cap across perks.

## Sealing
**Grid** (cell size `s` metres):
```
dLat = s / 111320
i    = floor(lat / dLat)
dLng = s / (111320 * cos((i + 0.5) * dLat * PI / 180))
j    = floor(lng / dLng)
```
Use IEEE doubles. In Java use `StrictMath.cos` (fdlibm, as V8 uses), so both sides agree to the last bit.

- **Area hint:** `area = hex(SHA-256(UTF-8("GTE-id|I|J")))` with the grid at `s = 1000` (I, J in decimal).
- **Key:** `PBKDF2-HMAC-SHA256(password = UTF-8("GTE-id|i|j"), salt, iter, 32 bytes)` with the grid at `s = cellM`
  (default 4) and `iter` 150000.
- **Box:** `AES-256-GCM(key, iv (12 bytes), UTF-8(plaintext JSON))`, stored as base64 of ciphertext ‖ 16-byte tag
  (what WebCrypto and `Cipher("AES/GCM/NoPadding")` produce). The salt is 16 random bytes.
- **Re-sealing:** the editor uses a fresh salt and iv whenever the sealed content changes, and keeps them while it
  doesn't. That keeps the pack and its signature stable.

**Opening** (phone):
1. On each fix, compare the area hashes of the player's coarse cell and its 8 neighbours with the closed sealed
   gates. This is cheap.
2. Inside a matching area, on each new fine cell: try the key of the player's cell and its 8 neighbours (9 PBKDF2
   runs, on a background thread). The GCM tag tells which one is right.
3. After decrypting, apply the exact check: the averaged fix (PreciseFix) within `radiusM + min(accuracy, 5 m)`,
   accuracy at most 15 m. Then the gate's time window (`windowRule`) must be open at the fix's GPS time, the same
   clock rule as completing a quest. Then the gate is entered. Visible gates use the same checks.
4. At the gate with its window closed, the phone shows the window's teaser once per approach and enters nothing. A
   sealed gate may decrypt then, but nothing is stored until the window opens.

**Limit:** this keeps the app and casual readers from seeing a geolocked quest. Someone with the pack and a computer
can still try every cell inside the ~1 km area.

## Test vectors
Gate id `GTE-5E6F7A8B`, spot `53.219383, 6.568264`, `cellM` 4, `iter` 150000,
salt `000102030405060708090a0b0c0d0e0f`, iv `101112131415161718191a1b` (hex).

| What | Value |
|---|---|
| fine cell (s = 4) | i = 1481095, j = 109448 |
| coarse cell (s = 1000) | I = 5924, J = 437 |
| area | `1c98c8c63d964455e9ff928d10f927c6a548fdf3486a14923289b45304a51d67` |
| key | `810378da583824773324608c19c7ab5e43f6ba3f1ca66a28456449cd33e87d95` |
| plaintext | `{"gate":{"name":"Test gate","lat":53.219383,"lng":6.568264,"radiusM":3,"opens":["PIP-DEADBEEF"]},"quests":[],"storylines":[]}` |
| box (base64) | `s7LPvwL8v3fzPYJbo+15oBWe3xLFlf/3aPPtDWAQExFzS6qFn6UkQ5K6mn/QbG/D/yjg5wmIJmhQBCvcNbBc64OJlPsy6qIxxI7GH4MVjOiI5l/CcBrpjfMG78v+C5nwknQNWeqTIkN31+NumIa0kImpZQYB6u6uX4gYiVc7MCBS1vWEqIKP5jlkqA8G` |

Opening checks:

| Position | Expected |
|---|---|
| `53.21941, 6.568244` (~3.9 m away; fine cell i = 1481096, a neighbour) | opens |
| `53.219583, 6.568264` (~22 m away) | stays shut |
| the spot, with gate id `GTE-00000000` | stays shut |

## Compatibility
- **Old phones:** gossip sends gates only to peers whose `hello` lists `caps: ["gates"]`. An old phone importing a
  pack file can't read a sealed box, so it simply has no such quests. Quests behind a visible gate would show openly
  there.
- **Editor:** SYNC only sends gates to a phone whose `/api/me` lists `features: ["gates"]`.
- **Signatures and storyline digests:** unchanged. The `gates` array is signed as it travels (sealed).

## In the phone app
- `quests/GateSeal` (grid, area hash, PBKDF2, AES-GCM), `quests/Gate`, `quests/GateCheck` (entry rules),
  `quests/GateWatcher` (fed from the location updates, foreground only), `QuestStore` table `Gates` (DB v10).
- Quests behind a gate carry the gate's ID (`viaGate`, not a pack key). They never travel in `quest_sync` or a manual
  offer: a visible gate travels in `gate_sync` with its quests; a sealed gate travels as its sealed record only.
- Author copy: kept for any pack that arrives through `/api/import` (PIN-protected, the phone owner's own editor),
  signed or not, unless the pack names another author (`author.pid` not this phone's player ID): then the copy is
  dropped and the pack imports without it. Never kept from gossip or other imports. Such a pack counts as this
  player's own.
- Author's view: on the phone whose own editor sent the pack (see above), gated and sealed quests are listed in
  their pack group with `[GATED]` / `[SEALED]` and the gate's name, dimmed on the map. That phone watches its own
  gates too, so the author can test them: entering one there isn't stored (it can be walked through again after a
  restart), and a sealed gate opens from the author copy. Authors earn the rewards like anyone (discovery XP once
  per gate); while the pack is marked testing, rewards are shown but not kept.
- `/api/me` lists `features: ["gates"]`; `/api/overview` leaves out quests behind closed gates; `/api/export`
  returns the pack's gates with their author copies.

## Editor list: gate lane and the gate + storyline rule
- In the quest list, everything a gate holds has a coloured lane on its left edge and a lock chip with the gate's name
  (tap the chip to open the gate). A gated storyline shows the chip on its header and the lane on all its quests; a
  gated single quest shows both on its own row. The ENTRY GATES rows say what each gate opens, by name.
- A gate opens single quests or whole storylines, not both for the same quest. Putting a quest that a gate opens into a
  storyline asks: let the gate open the whole storyline instead (OK), or keep the quest out of it (Cancel). If the
  quest form still shows the conflict, its message box has a "Let the gate open the storyline" button.
- Reordering a storyline: drag the grip (two dots columns) at the left of a row. An orange line shows where the row
  lands; Esc cancels. Works with mouse and finger.
