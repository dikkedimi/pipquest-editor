# PROJECT.md (temporary, for review at the end of this session)

Notes from the session of 2026-12-16/17: things that were new, decided, fixed, or still open.
No addresses, PINs, IDs, callsigns or keys in this file.

## Next build: features asked for

- [ ] **Font size**: the user can make the text larger (and smaller). Probably a setting next to THEME in the top
      bar, saved in localStorage like the theme; scales the whole page (sidebar, form, top bar).
- [x] **Resizable left sidebar**: drag the strip right of the column (220px to 45% of the window); width kept
      in localStorage (`pdSideWidth`). The top bar's phone box keeps its fixed place.
- [x] **Publish red and greyed out when the phone is not connected** (the phone holds the signing key). Done this
      session, laptop app only. Open question: should **Sign** turn red too? It also needs the phone's key.

## Phone connection on macOS 15+ (found and fixed this session)

- **Cause of "The phone is not answering" while the phone is fine**: macOS Local Network privacy blocked the app
  silently (`EHOSTUNREACH`), and never showed its permission prompt. The old MacBook Air (Monterey) has no such
  setting, which is why it works there. Launched from a terminal the app inherits the terminal's access, which hid
  the problem in testing.
- **Root cause of the missing prompt**: the app's main executable kept stock Electron's Mach-O UUID, which every
  app built on that Electron version shares. macOS tracks Local Network permission by that UUID. With its own
  UUID a fresh copy got the prompt straight away (verified with a test ID).
- **Fixes in the build**: own executable UUID (`scripts/unique-uuid.js`, afterPack; stable per app ID and CPU,
  so a given permission survives rebuilds), signed under its own ID instead of "Electron", the
  `NSLocalNetworkUsageDescription` text for the prompt, and the editor names the likely cause on `EHOSTUNREACH`.
- **Sequoia cutoff / separate builds**: not needed. The same build runs on macOS 12 and newer; Monterey just
  has no Local Network setting. One DMG per CPU (Apple Silicon, Intel) stays the plan.
- **Leftovers**: the Local Network list in System Settings has a few test entries ("PipQuest Editor" under test IDs
  and older ones); they can be switched off or ignored.
- **Flaky PIN step (seen twice, not reproduced on demand)**: once "Wrong PIN" appeared without a PIN being typed;
  once a correct PIN left the app at "PIN needed". Suspect: a heartbeat ping started before the PIN was entered
  returns late and sets the state back. To look at: ignore ping results that started before the latest PIN submit.

## Top bar (this session)

- The Termlink box (phone connection) is in the top-left corner, the coffee link under it (smaller, centred).

## Connect button (fixed this session)

- Connect always shows "Connecting..." and then the outcome, also when nothing changed (it looked like the button
  did nothing). An invalid address (port above 65535) says so; an address without a port gets `:8080`.
- "Connected to the phone." replaces the PIN prompt once connected.

## Builds and release

- Mac: `npm run dist:mac` builds Apple Silicon and Intel DMGs, macOS 12 Monterey or newer, unsigned (ad-hoc).
  Do not rebuild into `dist/` while the app runs from it (it deletes the running app's files); use
  `-c.directories.output=dist-next` for test builds.
- Release: GitHub Release, not committed binaries (each DMG is over GitHub's 100 MB file limit).
  Waiting on `gh auth login`. A `v0.9.0` tag already exists on the first commit: use a new version (`v0.9.1`?).
- Roadmap (decided 2026-12-18): `docs/roadmap.md`: finish 0.9.2 (ED1, factions F1–F3, companions in the XP estimate),
  then 1.0 (tab 2 narratives, tab 3 events, 0.9.2-compatible export). PipDroid's side: its `PLAN.md` and
  `docs/roadmap-2.1.md`.
- Branch: all work is on `dev` (formerly `journey-routing`, renamed on 2026-12-18, also on GitHub; `main` is behind
  it). Decide whether to merge into `main` before the next release.

## iPad app

- `quest-editor-ipad/` (Capacitor): same page, phone requests natively, exports via the Share sheet. Tested in the
  simulator only (Xcode 27's simulator window is DeviceHub).
- Not yet checked: portrait layout after the top-bar fix, a real iPad, a real sync.
- Other people's iPads need the paid Apple Developer Program (TestFlight); a free account installs on your own
  iPad for 7 days.

## Housekeeping

- The smoke test in `quest-editor-app/main.js` expected the old status texts ("Phone: ..."); updated. Its phone
  part (`PDAPP_SMOKE_PHONE`) renames and deletes on the phone: never point it at a real phone.

## Gossip test on two emulators (2026-12-17)

- Setup: phone app `dev` branch (gossip rule for packs) as a debug build on two read-only copies of the
  `PipDroid_Peer` emulator, each with its own test callsign and player ID. The real phone had peer discovery off
  and was never contacted. Packs sent from the editor to emulator A; emulator B connected to A by address.
- Result: only the signed and published pack's quest reached B. The signed but unpublished pack's 3 quests
  stayed on A. The rule works for these two cases.
- Second round: each emulator author made two packs of their own in the editor, signed with that emulator's own
  key: one published, one not. After linking: A got only B's published quest, B got only A's published quest
  (plus the earlier one). Neither unpublished pack travelled, in either direction.
- Not yet tested: an unsigned pack, a testing pack, and a third hop (B passing the quest on to a third player).
- Observation: on B the received quest has no pack and no signature (it shows under SHARED). B passes it on to
  everyone, with no way left to check the pack's state. Fine while the pack stays published, but unpublishing a
  pack later cannot stop copies already out there.
- Side effect seen: SYNC from a fresh editor profile also sends its empty default pack ("Editor quests",
  unsigned, no quests) to the phone, which recorded it. Fixed: SYNC skips packs without quests (verified on
  an emulator: only the pack with a quest was recorded).
- Editor bug found and fixed: connecting filled in missing quest authors from the phone, which edited a signed
  pack and cleared its signature.

## PIN keeps changing (seen 2026-12-17)

- The phone's sync PIN changed between sessions ("it keeps changing"), so a PIN typed earlier is refused. This
  likely explains the "Wrong PIN" moments seen before. To decide in the phone app: keep one PIN until the user
  changes it, or show clearly in the editor that a new PIN is needed (not "Wrong PIN").

## Old iPad (first iPad Air, iOS 12) — night of 2026-12-17

- The iPad app cannot run there: iOS 12 is below its minimum (iPadOS 16), and Xcode 27 cannot pair with the device.
- New: `quest-editor-legacy/`, the editor page built for Safari 12 and served from a computer on the LAN.
  No phone sync. Tested on the device through Web Inspector: project with 6 packs, the Groningen storyline with
  route panel and elevation profile, quest editing and hashing, hash self-test, themes with map tint, zoom,
  export. No script errors; redraw of a 16-quest pack about 35 ms.
- Not tested (needs real taps): Load file and Import through the file picker (the code path works), and whether
  Export opens in a new tab with a real tap (a scripted click opened it in the same tab; Back restores the editor).
- Cosmetic at 1024 px wide: the author hint ("from the phone, once connected") runs into the theme selector;
  checkboxes keep the iOS look; drag handles need pointer events (iOS 13+), so the columns cannot be resized.
- Legacy server: `npm run serve` in `quest-editor-legacy/` (it was left running on this Mac for the morning).
