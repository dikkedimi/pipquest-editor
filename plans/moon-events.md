# Plan: moon events (lunar eclipses, supermoon, and similar)

Status: **plan only**. Nothing here is implemented. Phone-side work belongs in the PipDroid repo.

## Context (what exists today)

- Editor: Availability tab > "Moon phase" group (`f_moon_on`, `f_phase`, `f_tol`, `f_night`). `q.moon` is exported
  as `windowRule.moon` by `windowRuleOf()`, and read back by `packFromPackObject()`.
- Phone (`PipDroid-MK2/app/src/main/java/.../quests/QuestWindow.java`): offline Meeus ch. 49 phase maths. The moon
  window is the **local calendar night of the phase instant** (sunset to sunrise), widened by `toleranceHours`.
  Only `new` is special; every other phase string is read as **full** (`!"new".equals(...)`).
- Phone `docs/quest-pack.md`: `moon.phase` is documented as `"full"` or `"new"` only. Eclipses and similar are listed as "Not yet".
- Phone `minSdk = 24`: `java.time` needs desugaring, so date parsing must be checked before use.

## 1. Event list

| Event | How it is defined | Source | Notes |
|---|---|---|---|
| Total lunar eclipse ("blood moon") | Date-based. Instant = greatest eclipse (UT). | NASA GSFC Five Millennium Canon of Lunar Eclipses (Espenak). Public domain, free, offline once copied in. | Example: 2026-03-03, greatest eclipse 11:34 UT (NASA 2026 summary). Search found no total lunar eclipse in 2027. **Verify each row against the NASA table before use.** |
| Partial lunar eclipse | Same table, same instant rule. | Same | |
| Penumbral lunar eclipse | Same table. Very subtle. Probably include only as an option. | Same | Example: 2027-02-20, 07-18, 08-17 (search results, unverified). |
| Supermoon | Computed: full or new moon with the Moon within a threshold of perigee. | Meeus ch. 47/50 maths, or a published table. | **Definition is not settled.** Nolle's 90%-of-perigee; NASA's "full moon within 90%"; Espenak's nearest perigee/apogee; 24 h windows. Pick one and write it in the docs. |
| Micromoon | Same computation, at apogee. | As supermoon | Optional. |
| Blue moon | Second full moon in one calendar month. | Phase table (already computed in the editor or phone). | Cheap, no dataset. |
| Harvest moon | Full moon nearest the autumn equinox. | Phase table plus equinox (the phone already computes equinoxes). | Cheap. Cultural, so optional. |

**Dataset or library?** Neither at runtime. The editor keeps a small static table (a few KB) for eclipses, with the
NASA source named in a comment. Supermoon, blue and harvest moon are short Meeus-based functions ported to JS, so
no npm library is needed (the editor is a single `index.html` with only Leaflet vendored). Accuracy of
simplified Meeus perigee terms is within hours, which the tolerance covers.

**Uncertain:** exact supermoon threshold; whether NASA table rows I did not check directly match; eclipse
penumbral/partial contact times (only greatest eclipse is needed).

## 2. Data model

A separate key in `windowRule`, not an extension of `moon`. `moon` means "phase at the night", and mixing
eclipse timing into it would change its meaning for old readers.

```json
"windowRule": {
  "moonEvent": {
    "kind": "lunar-eclipse-total",
    "at": ["2026-03-03T11:34:00Z"],
    "toleranceHours": 1,
    "night": false
  }
}
```

- `kind` (string, required with `moonEvent`): `lunar-eclipse-total`, `lunar-eclipse-partial`,
  `lunar-eclipse-penumbral`, `supermoon`, `micromoon`, `blue-moon`, `harvest-moon`. Informational on the phone
  (display only). Unknown kinds are kept, not rejected.
- `at` (array of ISO-8601 UTC instants, required, at least one). The editor resolves these. The phone never
  computes astronomy for event kinds, which keeps phone code small.
- `toleranceHours` (number, default 0, >= 0). The quest is open for `at ± toleranceHours`.
- `night` (boolean, default **false**). If true, also require sun below horizon at the quest's location at that instant.

**Semantics (differs from `moon`):** the window is the instant ± tolerance, not the calendar night. An eclipse
at 11:34 UT is in daylight in the Netherlands, so the calendar-night rule would open the wrong window.

**Interaction:** `moon` and `moonEvent` are separate keys, and every present key must hold (AND). A lunar
eclipse is only at full moon, so `moon.phase = "new"` with a lunar-eclipse `moonEvent` can never open. The editor
blocks that combination (section 3). Supermoon can be new or full, so both are allowed.

**Optional keys and versions:** pack `"pack": 1` is unchanged. Readers that do not know `moonEvent` ignore it.
**Problem:** the phone's `Rule.parse()` returns **null (always open)** when no known key is present
(`QuestWindow.java` ~line 95). An older phone would therefore show a `moonEvent`-only quest at all times.

Options (decision needed, see section 5):
- A. Accept it, as `sun`/`season` already do. Ship event quests only to phones that have the update.
- B. Add `"requires": ["moonEvent"]` to `windowRule`. A reader that does not know a listed key closes the quest.
  Clean and explicit; a small new rule for readers.
- Recommend **B**.

Pre-existing mismatch to fix separately: the editor offers all 8 phases (`waxing-crescent` and so on), but the
phone reads them as **full**. Either restrict the editor to `new` and `full`, or implement the rest on the phone.

## 3. Editor changes (`quest-editor/index.html`)

- **State:** `q.moonEvent = null | { kind, at: [...], toleranceHours, night }`, beside `q.moon`.
- **Form (Availability tab):** a new `<details class="grp"><summary>Lunar event</summary>` inside the existing
  `.grpRow`, right after "Moon phase". Same pattern: checkbox "Use a lunar event" toggles `f_event_box`.
  Contents: kind `<select>`; a checkbox list of matching instants for the next few years (from the table or
  computed functions, shown as local date and UTC); tolerance (h); night only (default off). Handlers mirror
  `moonIn`.
- **`problems(q)`:** only when `moonEvent` is on:
  - kind not in the list, or `at` empty (error);
  - an instant that is not a valid ISO UTC string (error);
  - tolerance negative (error);
  - lunar-eclipse kind with `moon.phase === "new"` (error, "lunar eclipses only happen at full moon").
- **`windowRuleOf(q)`:** add `if (q.moonEvent) rule.moonEvent = { ...q.moonEvent }`. `toEntry`, the signed
  canonical form and `questSnapshot` then pick it up with no further change.
- **`packFromPackObject()`:** read `p.windowRule?.moonEvent` into `q.moonEvent`, the same way `moon` is read.
- **Round trip:** export, import, export must be identical. A quest without `moonEvent` must export byte-identical
  to today (no new key written when off).

## 4. Phone-side changes (PipDroid repo, not implemented here)

1. `QuestWindow.Rule`: parse `moonEvent` (`kind`, `at`, `toleranceHours`, `night`). Parse the instants with a
   method that works on minSdk 24.
2. `isOpen()`: a `moonEvent` check, true if `now` is within `at ± tolerance` for any listed instant (and
   sun-below-horizon if `night`).
3. `hasExtras()` / the next-open search (~line 270): include `moonEvent` so the fast phase search is not used
   for event rules.
4. `requires` handling if option B is chosen: close the quest when a listed key is unknown.
5. Tests in `QuestWindowTest` and `QuestJsonTest` (see section 5).
6. `docs/quest-pack.md`: document `moonEvent` and `requires`; remove "eclipses" from "Not yet".

## 5. Test plan and open questions

**Editor (manual, plus a small script for the table):**
- Golden: a pack with no `moonEvent` exports unchanged.
- `problems()`: each error in section 3, and a valid case.
- Round trip: `toEntry` → `packFromPackObject` → `toEntry` gives the same `windowRule`.
- Table check: each eclipse row matches the NASA catalog (spot-check 2026-03-03 11:34 UT first).
- Sign/export: the canonical form changes only for quests that use `moonEvent`.

**Phone (PipDroid):**
- Boundary tests at `at - tol` and `at + tol`, and just outside.
- `night` on and off, with Europe/Amsterdam and a daytime instant.
- A quest with `moonEvent` only, on a phone without the key (confirms the chosen option A or B).
- Clock independence: GPS fix time is used, not the phone clock (as today).

**Open questions for the user:**
1. Which events in v1? Suggest total, partial and penumbral lunar eclipses plus supermoon. Are blue, harvest and micromoon wanted?
2. Supermoon definition: 90%-of-perigee (Nolle) or NASA's "full moon within 90%"?
3. Time window: instant ± tolerance (proposed, default 1 h for eclipses?), or the full eclipse duration (partial phase begin to end)?
4. Day or hour: is the exact hour needed (proposed), or the whole local day of the event as with moon phase?
5. Old phones: accept that they open event quests at all times (option A), or add `requires` (option B, recommended)?
6. Should the window also require the Moon to be above the horizon at the location? Not in v1 (no moon position on the phone yet).
7. Fix the editor/phone phase mismatch: restrict the editor to new and full, or implement the other phases on the phone?
