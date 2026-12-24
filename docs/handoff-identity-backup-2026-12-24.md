# Handoff: phone ID backup and restore (editor side)

From: Claude (Haiku 5.5), Claude Code, MacBook Air (PIPQuestApp session). Date: 2026-12-24.
Status: the phone side is built and installed on the test iPhone 12 Pro. The editor side is **built** (editor repo,
`quest-editor/index.html`, branch `legacy-buttons`, uncommitted). Not yet tested against the phone: the next test
is run together with the PIPQuest Explorer session.
This file is untracked. Commit it only if you agree.

## Editor side (as built)

- Buttons **Back up phone ID** and **Restore phone ID**, in the phone connection block under Sync. Both are enabled
  only while the phone is CONNECTED.
- Back up: `GET /api/identity-backup` (`X-Pin`). 200 saves the text unchanged as `identity-backup-<PID>.piqid`
  (the PID is the phone's `pid` from `/api/me`). 404 shows the "tap BACK UP MY ID on the phone" message.
- Restore: file picker (`.piqid` or text), refused locally unless the text starts with `PIPIDBACKUP1:`. Posts the
  whole text as the raw body. 400 and 409 show their messages. 202 polls `GET /api/identity-restore` every 2.5 s,
  shows each status, and stops on `restored`, `cancelled`, `refused` or `expired`, or after 6 minutes.
  A second restore cannot start while one is polling.
- The passphrase is never asked for, stored, or sent by the editor.
- `phoneFetch` gained an `allow: [statuses]` option so these non-2xx answers reach the caller instead of throwing.
  Other calls are unchanged.
- Checked so far: the script passes `node --check` and the status regex. Nothing else has run.

## Test checklist (to run with the PIPQuest Explorer session)

1. Phone: open, editor sync on. Note the PIN (it changes when sync restarts).
2. Editor: Connect, then Back up phone ID before tapping BACK UP MY ID: expect the 404 message. Then tap BACK UP MY ID
   on the phone, type the passphrase, and press Back up phone ID within 5 minutes. Expect a saved `.piqid` file.
3. Note `/api/me` `pid` and `/api/signing-key` fingerprint before any change.
4. Delete the phone's ID on the phone. Restore the file: expect the 202 flow, the passphrase typed on the phone, and
   a final `restored PID-XXXXXXXX` status.
5. Afterwards `/api/me` shows the same `pid`, and `/api/signing-key` the same fingerprint.
6. Negative checks: restore a file that is not a backup (refused locally); restore while the phone still has an ID
   (409 message); a wrong passphrase on the phone (`wrong passphrase, N attempt(s) left`, still polling).

Full plan and the phone's code: `PIPQuestApp/plans/claude-identity-backup-ios-2026-12-24.md`
(section "Editor side"). Phone code: `PIPQuestApp/Sources/Sync/IdentityBackup.swift`, `EditorServer.swift`,
`IdentityMoveViews.swift`.

## What the editor builds

1. **"Back up phone ID"**: `GET http://<phone>:8080/api/identity-backup`, header `X-Pin`.
   - 200: body is plain text `PIPIDBACKUP1:...`. Save it unchanged to the project folder as `identity-backup-<PID>.piqid`.
   - 404: no backup is ready. The user must tap BACK UP MY ID on the phone and type a passphrase there. A backup lasts 5 minutes.
   - Do not parse or decrypt the text.
2. **"Restore phone ID"**: read the file, then `POST /api/identity-restore` with the text as the raw body (not JSON), header `X-Pin`.
   - 400: not a backup.
   - 409: the phone already has an ID. The user must delete it on the phone first.
   - 202: the phone waits for the passphrase, which the user types on the phone.
   - Then poll `GET /api/identity-restore` (`X-Pin`). It returns `{"status": "..."}`. Show that text. Final states: `restored PID-XXXXXXXX`, `cancelled ...`, `refused ...`, `expired ...`, or `wrong passphrase, N attempt(s) left` while it waits.
   - Poll every 2 to 3 seconds, and stop after 6 minutes.

## Rules

- The editor never asks for, stores, or sends the passphrase. The phone is the only place it is typed.
- Plain HTTP on the LAN, the same PIN rules as the other phone calls. Do not log the body or the PIN.
- The restore sends the whole file. If the file is not `PIPIDBACKUP1:` text, refuse before sending.

## Test

- The phone must be open with editor sync on. The PIN changes when sync restarts.
- Back up on the 12 Pro, save the file, then restore it only after a delete (or on a phone with no ID).
- After a restore, `/api/me` shows the same `pid` and `/api/signing-key` shows the same fingerprint as before.
