# Irradiated quests and gates: editor spec (pack version 1)

Status: **built in the editor** (quest and gate forms, map zones, export, import, quest re-sign on change); not yet
checked on a phone. Written 2026-12-24. The phone side is built on iOS (PIPQuest iOS app,
`docs/irradiated.md` in that repo). The phone reads the key as described below. Android is not built yet.
Format and tier names: see the phone's `docs/irradiated.md`. This file adds what the editor must do.

## 1. Format the editor writes

| Where | Key | Value |
|---|---|---|
| quest entry | `irradiated` | integer `1`...`5`, only when the quest is irradiated |
| gate entry (visible) | `irradiated` | integer `1`...`5`, only when the gate is irradiated |

- **Omit the key** for non-irradiated quests and gates. Never write `0`, `null`, a string or a fraction.
- Gates that are sealed carry the key inside the sealed box, in the plain gate object, like every other gate key.
  Export and import must keep it there. Shut sealed gates cannot show their tier to a reader until opened.
- Unknown keys must still round-trip (the existing rule). Do not drop `irradiated` on import.

## 2. Signatures (important)

- The key is part of the signed bytes. Setting, changing or removing it changes the signature.
- **Re-sign after any change** to `irradiated` on a signed pack. The editor's existing Sign step does this for the
  pack. Per-quest signatures are not in the editor yet (see the signing inventory); when they land, the quest's
  signature covers this key too.
- A pack with an invalid `irradiated` value is refused by the phone (the whole entry is rejected), so the editor
  must validate before export.

## 3. Editor UI

Quest editor (`quest-editor/index.html`, the quest form):
- A **Irradiated** choice: `None`, then `1 Faint`, `2 Low`, `3 Moderate`, `4 High`, `5 Severe`. Default `None`.
- Hint under the choice: "Radiation is strongest at the spot and falls to zero at 25 m. Tier 5 blocks gate entry
  while the player's rads are high. Older phones ignore this and show the quest as normal."
- On the map, draw a 25 m circle around an irradiated quest's spot, in the tier's colour (a shade from faint to severe).

Gate editor (the gate form):
- The same **Irradiated** choice.
- The zone circle is the gate radius, drawn at least 25 m, so a small gate still shows its zone.

Both:
- Export writes `irradiated` only when a tier is chosen. Import reads it and shows the tier in the form.
- Invalid values (from a hand-edited file) show a message and are not exported.

## 4. Tests

- Round trip: a pack with irradiated quests and gates imports and exports with the same keys.
- Re-sign: change a tier on a signed pack, export, and check the phone refuses the old signature.
- Phone check: one irradiated quest and one irradiated gate on a test pack (a new file, not the owner's packs).
