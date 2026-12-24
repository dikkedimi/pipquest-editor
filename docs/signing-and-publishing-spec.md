# Signing and publishing: project, pack, storyline, gate, quest (editor spec)

Status: written 2026-12-24 from the editor (`quest-editor/index.html`, version 0.9.2) and the phone's checks as reported
by the phone sessions. Untracked. Commit only if agreed.

Builds on: `docs/pack-factions-and-signing.md` (the pack signature, keys, canonical form), `docs/entry-gates.md` (gates and
sealing), `docs/irradiated.md`. Test vector: `docs/test-vectors/pack-quest-sig.json`.

Terms: **project** = the editor's working set (one or more packs, kept in the browser and a project file). **Pack** = the
`pack` object sent to and stored by the phone. **Storyline** = a chain of quests (`chainId`, `chainIndex`). **Gate** = a
named spot that opens quests or storylines (`gates[]`). **Quest** = an entry in `quests[]`.

## 1. Identity

- The author is the phone's signing key: `author = { name, pid, key, fp }`. Identity is `pid` + `fp`, never the callsign.
- The phone signs; the editor never holds the private key. `GET /api/signing-key` gives the public `key` and `fp`.
- A pack is editable only by its author: `fp` of the pack equals the connected phone's `fp` (or `pid` when `fp` is missing).

## 2. What is signed

Two signatures. Both are ECDSA P-256, SHA-256, IEEE P1363 (raw `r || s`, base64).

**Pack signature** (`pack.sig`): the whole pack object, minus the top-level `sig` key only, canonical form:
- keys sorted recursively, no whitespace, `JSON.stringify` string escaping, numbers in shortest round-trip form,
- includes `author`, `published`, `testing`, `storylines`, `gates` (with their sealed boxes), and every quest with its
  `questSig`.

**Quest signature** (`questSig`, per quest, inside `quests[]` and inside sealed boxes): the quest entry with `questSig`
removed, plus four fields the phone adds to the wire:
- `pack` = the pack's name string (`packName`, or `"Quest pack"` when unnamed),
- `published: true`,
- `authorKey` = the pack author's `key`, `authorFp` = the pack author's `fp`.
Canonical form as above. Verified with `questBytes` in the editor, `DeviceQuests.signedBytes` on iOS.

Not signed and not sent: `notes` (development notes), `researchNotes` (per quest), and any other key the editor does not
own is kept as it came (`q.ext`) and is signed as part of the entry.

## 3. Sign and Publish (what the editor does)

| Control | Action | Result |
|---------|--------|--------|
| **Sign** | `signPack(false)`: pack signed; quest signatures removed | Pack locked, `published` absent from the signed bytes. |
| **Publish** | `signPack(true)`: every quest signed with `/api/sign-quest` first, then the pack with `/api/sign` | Pack locked, `published: true` in the signed bytes. Quests carry `questSig`. |
| **Unpublish** | `signPack(false)` | Pack signed again without `published`. Quest signatures removed. |
| **Unlock / any edit** | `checkSignature()` on every refresh | Signature cleared; the editor says "Edited after signing". |

Rules:
1. A testing pack cannot be signed or published (`testing: true`).
2. Publish needs a real phone signature first (not `dev:`).
3. A failed quest signature stops Publish, names the quest, and leaves the pack as it was. Nothing is signed or published.
4. **The signed bytes are the SYNC bytes.** `wirePack(published)` builds the one object that is both signed and sent. It
   sets `name` to the collection name, removes `notes` and `researchNotes`, sets `published` only when published, and
   attaches the author copy of sealed gates (see section 5).
5. **No edit during signing.** The content is recorded before the first wait. If it changed by the time the phone has
   signed, nothing is recorded and the quest signatures are removed. (Fixed 2026-12-24; before it, an edit during a sign
   could leave a stale signature.)
6. Change detection (`packSnapshot`) ignores `questSig`, so signing does not count as an edit.
7. **Signed content is complete.** Journeys are measured before signing, never while it runs, and never for a signed
   pack. Signing is the author's statement that the content is done; the author can then test it on the device. An
   edit clears the signature, and measuring resumes for the unsigned pack.

## 4. SYNC (what the phone receives)

- SYNC sends the pack as `wirePack(!!packMeta.published)`. The body is the signed object.
- Pending deletions (`/api/delete-quest`, `/api/delete-storyline`) and pack removals (`/api/remove-pack`) go first.
- Removal names are never empty: blank entries are dropped on load, on save and on delete.
- The phone's `/api/import?update=1` reply gives `added`, `updated`, `invalid`. "updated N" in the status line is the
  phone's count. It does not show that the quests were signed or relayed.
- An empty pack (a new project's default) is not sent.
- Gates need a phone that knows gates; factions need a phone that knows factions. Otherwise SYNC stops with a message.

## 5. Sealed gates

- A sealed gate's quests and storylines live in its encrypted box (`gate.seal.box`). The box is sealed with a key derived from
  the gate's cell (`docs/entry-gates.md`).
- **Current build (0.9.2):** each readable sealed gate carries an author copy as `plain` (`gate, quests, storylines`) in
  the pack body, and that copy is inside the signed bytes. Quests inside a sealed gate are also signed (`questSig`).
- **Agreed, not built:** gates never carry `plain` on the wire. The editor keeps the author copy in the project file,
  and the phone verifies quests inside a sealed gate per quest when the gate opens. See
  `docs/handoff-no-plain-gates-2026-12-24.md`. Until this is built, `plain` stays in the wire format, and the phone
  accepts it as signed.
- Re-sealing: the editor uses a fresh salt and iv only when the sealed content changes.

## 6. Storylines and journeys

- Quests in a storyline carry `chainId` and `chainIndex` (1..N, no gaps or duplicates; the editor refuses otherwise).
- Storylines are sent in `pack.storylines`, inside the pack signature.
- A journey (`journey`: `distanceM`, `climbM`, `waterCrossings`) is a quest field, so it is inside the quest signature.
- Deleting a storyline or a quest changes the pack, so the pack must be signed again before it travels.

## 7. Phone verification (what the phone checks, in order)

Shown by `GET /api/packs` as `verify` (first failing step, or `ok`):

1. Author present; `sig` present; not a `dev:` signature.
2. `author.key` is base64 of a P-256 key; `author.fp` equals SHA-256 of the key's DER bytes.
3. `sig` is 64 bytes.
4. The canonical form of the pack minus `sig` verifies.

The phone keeps the pack signature (`signed: true`) only when all steps pass. It keeps a quest wire only when the pack
is verified and published, and the quest's `questSig` verifies (iOS: `DeviceQuests.acceptable`). A quest that fails is
not stored and is not relayed over gossip.

Checked on the 12 Pro (2026-12-24, editor 0.9.2): `signed: true`, `published: true`, `verify: "ok"` for "Hersteller's
Quests", with 8 of 8 quest signatures verifying.

## 8. Removing and renaming

- **Remove:** the editor queues a removal and sends `/api/remove-pack?pack=<name>` at SYNC. The phone refuses a non-author
  (403), an empty name or a built-in group (400: My quests, Shared, Opencaching), and an unknown pack (404, treated as done).
- **Rename:** a pack sent under a new name moves its quests to it on the phone. The old name empties there. No rename call.
- A rename changes the pack, so it unlocks the signature.

## 9. Limits and open items

1. A signature stops silent edits only. Anyone can copy a pack. Key loss means no more signing for that author; there is
   no key backup (the phone's key cannot be exported).
2. The editor does not yet keep the exact signed bytes next to the project. Without them, a mismatch can only be found
   from the phone's copy (`/api/last-import`). Proposed, not approved.
3. Numbers: the canonical form must match the vector (`52.37`, `1e-7`, `100`). iOS is checked by reading only.
4. The "no `plain`" course is agreed, not built (section 5).
5. The phone does not yet check `questSig` on opened sealed gates (the no-`plain` course depends on it).
6. Key rotation and revocation are not defined.
