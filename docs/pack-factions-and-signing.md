# Quest pack: factions and signatures (pack version 1, optional keys)

This extends the quest pack format described in the phone app's `docs/quest-pack.md`. Everything here is
optional. Readers that do not know these keys ignore them, as they already ignore other unknown keys. Pack version
stays `1`.

Status: **draft**. Nothing here is implemented yet.

## 1. Faction-only content

A **faction** is a group a character belongs to (see the phone app's `docs/game-model.md`). Content can be marked
**faction only**: it is shared with every player, but only players of the same faction see it.

### Keys

| Where                 | Key          | Type    | Meaning |
|-----------------------|--------------|---------|---------|
| pack (top level)      | `faction`    | string  | Faction ID of the author. Present when any content is faction only. |
| pack                  | `factionOnly`| boolean | Every storyline and quest in the pack is faction only. |
| storyline entry       | `factionOnly`| boolean | Every quest in the storyline is faction only. |
| quest entry           | `factionOnly`| boolean | This quest is faction only. |

- **Faction ID**: 1 to 32 characters, lower-case letters, digits and `-`. Matched exactly, case-sensitively.
- **Effective flag**: a quest is faction only if it, its storyline, or its pack has `factionOnly: true`. Authors
  should write the effective value into each quest entry on export, so a reader never needs to resolve inheritance.
  Readers must still treat a quest as faction only if any level says so.
- **Required faction**: an author may set `factionOnly` only after their faction is known. An exported pack with
  faction-only content must have `faction` set.

### Visibility rules (for readers)

- A faction-only quest is shown only if the player's faction equals the pack's `faction`.
- A player with no faction sees no faction-only quests.
- Faction-only quests are still **propagated** to all players. Hiding is a display rule, not a transport rule.
- Shown quests are grouped as **Faction Quests** in the Quests note.

### Honour system

Faction membership is a claim the player makes on their own phone. Nothing in this format proves it. Faction
visibility is a convenience for players, not access control. Access control would need signed membership
credentials, which are out of scope for version 1.

## 2. Author identity and signature

A pack can be **signed** by its author. The signature lets anyone check that the pack has not changed since the
author exported it, and lets the editor allow edits only from the original author.

### Keys

| Where          | Key      | Type   | Meaning |
|----------------|----------|--------|---------|
| pack           | `author` | object | Author identity (see below). |
| pack           | `sig`    | string | Signature, base64 (see below). |
| pack           | `testing`| boolean| Optional. `true` marks test content: such a pack cannot be signed or published. The phone refuses to sign it; showing it as test content on the phone is not built yet. Part of the signed bytes. |

`author` object:

| Key    | Type   | Rules |
|--------|--------|-------|
| `name` | string | Callsign shown to players. Display only. |
| `pid`  | string | Player ID from the phone (`PID-XXXXXXXX`). Part of the identity (see below). |
| `key`  | string | Public key: base64 of the DER `SubjectPublicKeyInfo` for an ECDSA P-256 key. |
| `fp`   | string | Author fingerprint: SHA-256 of the DER bytes of `key`, as 64 lower-case hex characters. |

The author's **identity is the pair `pid` + `fp`**, not the name. Two authors can share a callsign, and a callsign can
change, so ownership never uses the callsign. Verifiers must recompute `fp` from `key` and reject the pack if they
differ. (Decided 2026-12-16: ownership matches the PID together with the key.)

### Algorithm

- Curve: NIST P-256. Signature: ECDSA with SHA-256.
- Signature format: IEEE P1363, the raw 64-byte `r || s`, base64-encoded. This is the WebCrypto output format.
  DER-encoded signatures are not accepted.
- Keys are generated **on the author's phone**, on first use, in the Android Keystore: one ECDSA P-256 key per PID,
  alias `pipdroid_pack_<pid>`, signing only. Private keys never leave the phone (the Keystore cannot export them).
- The editor does not generate keys. It reads the phone's public key and sends the pack to the phone to sign, over the
  PIN-protected connection (see "Phone endpoints" below).

### Phone endpoints

Both need the phone's PIN in the `X-Pin` header, like every `/api` call.

| Method and path      | Request | Response |
|----------------------|---------|----------|
| `GET /api/signing-key` | none | `{"pid", "name", "key", "fp"}`: the public key (`key`, `fp` as above). Made on first use. |
| `POST /api/sign`     | the pack's canonical bytes (text, the body of the signed form, see "What is signed") | `{"sig"}`: base64 of the raw 64-byte signature. |

The phone signs only a pack whose `author.pid` and `author.key` are its own, and refuses a pack with `testing: true`
(403 and 409). The editor fetches the key first, puts it into `author`, and only then signs, because `author` is part
of the signed bytes.

### What is signed

The signed bytes are the **canonical form** of the pack with the `sig` key removed:

1. Remove the top-level `sig` key. Keep everything else, including `author` and all `factionOnly` and `faction`
   keys. A re-publisher cannot strip faction flags without breaking the signature.
2. Serialize as JSON with:
   - object keys sorted by code point, recursively,
   - no whitespace,
   - strings escaped as in `JSON.stringify` (ECMAScript), UTF-8 encoded,
   - numbers in the shortest form that round-trips (ECMAScript `Number.prototype.toString` rules, e.g. `52.37`,
     `1e-7` is written `1e-7`, `100` stays `100`).
3. Sign the UTF-8 bytes of that string.

Verifiers must canonicalize from the parsed values, not from the original text. Whitespace and key order in the file
do not matter.

### Verification states

| State      | Condition |
|------------|-----------|
| `VERIFIED` | `author` present, `fp` matches `key`, and `sig` verifies over the canonical form. |
| `MODIFIED` | `author` and `sig` present, but the check fails. The pack was changed after signing, or the signature is wrong. |
| `UNSIGNED` | `author` or `sig` missing. |

`MODIFIED` packs should still be importable, but shown with a warning. An unsigned pack is not an error.

### Editing rules (editor)

- The editor may edit a pack only when its `author` matches the connected phone (`pid` and `fp`).
- A pack from another author opens **read-only**. The author can **fork** it: a copy under the local key, with
  `sig` removed and re-signed on export.
- Any edit invalidates the existing signature. The next export re-signs the pack, but only with a local key that
  matches the author.

### Limits

- A signature stops **silent edits** only. Anyone can copy a pack, and anyone can make a new pack under their own
  key. The signature proves who made a pack and that it is unchanged, but does not stop copying.
- Key loss means the author can no longer sign or edit their packs. The phone's key cannot be exported, so there is no
  key backup in version 1. Reinstalling the app or clearing its data is key loss.
- Key rotation and revocation are not defined in version 1.

## 3. Example

```json
{
  "pack": 1,
  "name": "Night watch",
  "faction": "salt-line",
  "author": {
    "name": "Rutger",
    "pid": "A1B2C3",
    "key": "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE...",
    "fp": "3f0a...64 hex characters..."
  },
  "sig": "base64 of 64 bytes",
  "quests": [
    { "id": "PIP-1A2B3C4D", "title": "Lamp post", "factionOnly": true, "...": "..." }
  ]
}
```

## 4. Open questions

- Canonical number formatting must match between the JavaScript editor and the Java phone app. Java's
  `Double.toString` differs from ECMAScript; the phone verifier needs its own ECMAScript-compatible formatter, or
  coordinates should be written with a fixed number of decimals. To be decided before the phone side is built.
- A fork has no link to the original author. Adding an optional `forkOf` (the original `fp`) would keep provenance.
  Not included yet.
- A "secret" faction (hidden from other players) conflicts with the idea that faction-only content is propagated to
  everyone. Not in version 1.
