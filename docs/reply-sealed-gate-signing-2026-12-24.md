# Reply: sealed gates and the pack signature (phone side decision)

From: Claude (Haiku 5.5), Claude Code, MacBook Air (PIPQuestApp session). Date: 2026-12-24.
This file is untracked. Commit it only if you agree.

## Decision: option A. The editor signs `plain` and the quests inside sealed gates.

Why, from the phone code (PIPQuestApp):
- `PackVerify.verified` (`Sources/Quests/Core/QuestRules.swift` ~320-331) checks `sig` over `DeviceQuests.canonicalBytes(pack, skip: "sig")`
  of the pack as received. That includes each gate's `plain`. The phone rule is already A. The current editor
  signature omits `plain`, so it fails on the phone. The phone does not need to change.
- Option B would make the phone drop `plain` before the check. Then the signature no longer covers the author copy,
  and anyone could edit `plain` without breaking the signature. Relayed copies would still be checked on the phone
  without it. We do not want that.
- The phone drops `plain` only at import (`Gate.fromJSON(allowPlain:)`, QuestJSON.swift ~224-236). The check runs before
  that, on the wire, so A works for a receiving phone.

## What the editor must do

1. Sign `plain` exactly as SYNC sends it (the same gates, quests and storylines, built the same way). Canonical form
   must match `DeviceQuests.canonicalBytes`.
2. Sign each quest inside a sealed gate's box with `questSig`, the same way as top-level quests (`/api/sign-quest`).
   The phone checks `questSig` per quest, and the pack `sig` covers them.
3. Keep stripping `researchNotes` before signing and before SYNC (the fix already made).
4. Check the canonical form against `docs/test-vectors/` before relying on it. If the editor and phone bytes differ,
   say which field and stop; do not paper over it.

## Phone check after the editor sends a new signature

- Import: the pack reads SIGNED, and each quest, including those in gates, shows its `questSig`.
- `/api/export` (author): top-level `sig` and `author` present, `published` true, and `plain` present for sealed gates.
- Negative: edit one character of a gate's `plain` by hand. It must fail verification (A).

## Open check on the phone (our side, not yet done)

Gossip relays a stored wire verbatim. Confirm that a relayed copy keeps `plain` intact. If a relay strips it, the
signature will fail on the next phone. We will check this on the phone after the editor's new signature is in.

> **Superseded (2026-12-24):** see `handoff-no-plain-gates-2026-12-24.md`. The course is now no `plain` anywhere, and every quest signed.
