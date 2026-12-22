# Quest pack: factions and signatures (pack version 1, optional keys)

This extends the quest pack format described in the phone app's `docs/quest-pack.md`. Everything here is
optional. Readers that do not know these keys ignore them, as they already ignore other unknown keys. Pack version
stays `1`.

Status (2026-12-23): signing, verification on load and the legacy upgrade are built in the editor. The faction field
has no form control yet: it is kept and validated only.

## 1. Faction-exclusive quests

A quest can be **faction exclusive**: it is shared with every player, but only members of that faction see it. The
phone app's addendum (`docs/pack-factions-and-signing.md` in the PipDroid repo, F3) is canonical for this section.

| Where       | Key       | Type   | Rules |
|-------------|-----------|--------|-------|
| quest entry | `faction` | string | `FAC-` + 8 uppercase hex characters, e.g. `FAC-12AB34CD`. Absent = for everyone. |

- There is no pack-level `faction` or `factionOnly` key (an earlier draft had them; they are gone).
- An invalid value is never fixed up: the editor refuses to export it (a typo must not make a faction quest public), and
  the phone rejects the whole entry.
- The editor keeps every key of an entry it does not know (`faction`, `authorKey`, `authorFp`, `questSig`, ...) and
  writes it back as it came.
- Send `faction` only to phones whose `/api/me` `features` lists `factions`.
- Memberships live on the phone. The editor cannot read them and never handles invite codes or faction keys.
- Faction visibility is a social filter, not access control: the quest bytes are not encrypted. The pack's author
  signature covers the `faction` values.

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

1. Remove the top-level `sig` key and nothing else. `author`, `published`, `testing` and every `faction` key stay in.
   A re-publisher cannot strip faction keys, and cannot flip `published`, without breaking the signature. Publishing or
   unpublishing therefore signs the pack again.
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
| `UNSIGNED` | `author` or `sig` missing, or `author.key` / `author.fp` missing. A `dev:` signature counts as unsigned on the phone. |
| `DEV`      | Editor only: a `dev:` signature (made without the phone). Locked, never publishable; **Upgrade pack** replaces it. |
| `UNCHECKED`| Editor only: this browser has no `crypto.subtle`, so the check cannot run. Never shown as verified. |

`MODIFIED` packs should still be importable, but shown with a warning. An unsigned pack is not an error.

### Editing rules (editor)

- The editor may edit a pack only when its `author` matches the connected phone (`pid`; also `fp` when both are known).
- A pack is edited by its own author only (single-author tool; no forking or shared editing). The test identity
  ("act as that author") is for testing.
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
  "author": {
    "name": "Rutger",
    "pid": "A1B2C3",
    "key": "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE...",
    "fp": "3f0a...64 hex characters..."
  },
  "sig": "base64 of 64 bytes",
  "quests": [
    { "id": "PIP-1A2B3C4D", "title": "Lamp post", "faction": "FAC-12AB34CD", "...": "..." }
  ]
}
```

## 4. Open questions

- Canonical number formatting must match between the JavaScript editor and the Java phone app. Java's
  `Double.toString` differs from ECMAScript; the phone verifier needs its own ECMAScript-compatible formatter, or
  coordinates should be written with a fixed number of decimals. To be decided before the phone side is built.
- Per-quest signatures (`authorKey`, `authorFp`, `questSig`, PipDroid `docs/device-quests.md`): the phone seals pack
  quests it holds for its own author. Open: whether an edited quest is re-sealed on import.

## 5. Legacy packs

A pack is **legacy** when it has a `dev:` signature, a signature without `author.key` / `author.fp`, or quests without
an `authorId` (older exports and phone backups). Every such file still opens. **Upgrade pack** (editor, phone
connected, own packs only) first saves the pack as `<name>.pre-upgrade-<date>.paq`, then fills in the missing author
IDs and signs it with the phone's key. Nothing is rewritten in place.
