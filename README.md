# PipQuest Editor Version 0.9.2

## Description
Web Based Editor for quest packs PipDroid MKII
[https://github.com/dikkedimi/pipdroid/](https://github.com/dikkedimi/pipdroid/)


## repo contents:
-  `quest-editor/` — the editor page (one HTML file). Opens in a browser; with the laptop app it also talks to
  the phone's sync service (phone app: NOTES > Privacy > PIPQUEST EDITOR SYNC).
- `quest-editor-app/` is an Electron app. 
- `quest-editor-legacy/` is the editor page for old iPads and browsers (Safari 12, iOS 12, e.g. the first iPad Air):
  `npm install`, then `npm run serve` and open the address it prints in Safari. No phone sync (a browser cannot
  reach the phone); editing, the map, and opening and saving files work. Exports open in a new tab: Share > Save to Files.
- `quest-editor-ipad/` is the iPad app (Capacitor, iPadOS 16+): the same page, with phone sync done natively and exports
  through the Share sheet. You build and install it yourself with Xcode: see [iPad app](#ipad-app-build-it-yourself) below.

![The PipQuest Editor 0.9.1 (Mac app), connected to a phone: the Groningen top places storyline on the satellite map, with its route panel. Address, IDs and callsign blurred.](docs/images/editor-mac.png)

  
## Functionality
- Create quests in the real world, with different completion gate options.
	- Create stand-alone quests
	- create storylines consisting of multiple quests
- Create projects consisting of packs, which contain storylines and quests.

### Entry gates and geolocked quests (in progress, branch `entry-gates`):
- An **entry gate** is a named spot that opens hidden quests or storylines when a player reaches it (it never
  completes them). Make one with **New gate**, or **New entry gate** on a quest's Completion tab; double-click the map
  to place it.
- A **sealed** gate makes a **geolocked quest**: the gate and everything it opens travel encrypted, and a phone can
  only open them at the spot (default radius 3 m). A visible gate shows players only its name.
- Discovery gives +25 XP; a quest (or a storyline's last checkpoint) can add up to 500 bonus XP and a community perk
  with up to 3 skill buffs of +1.
- Needs a PipDroid build that knows gates: SYNC refuses packs with gates for older phones. The format and test vectors
  are in [docs/entry-gates.md](docs/entry-gates.md).

### Storyline routes:
the route panel measures each journey (distance, climb, water crossed) into a storyline with checkpoints, so the phone can give XP for the journey in between checkpoints.
Measuring route info needs the free elevation service, which has a daily limit;

### Features coming in the future (1.0):
- Factions
- Questpack signatures to prevent editing by 3rd parties.

See `docs/` — drafts of pack format extensions (factions, signatures).

## bugs 
- There was a bug that synced empty journeys to the phone when the daily API limit for elevation had been reached. The editor now saves data it fetched and checks whether a pack on the phone has any contents.
should now be fixed.
- The phone panel warns when your quests have no journey on the phone (needs a phone build that reports `hasJourney`); press SYNC to send them.

## Install (testers)
Builds are on the GitHub **Releases** page of this repository (test builds are marked "Pre-release"), for macOS 12
Monterey or newer:
- `PipQuest Editor-*-mac-arm64.dmg` for Apple Silicon Macs (M1 and later), `*-mac-x64.dmg` for Intel Macs.
- Open the DMG and drag PipQuest Editor to Applications.
- The app is not signed by Apple. The first time, right-click it and choose Open (Monterey), or open it once and
  then go to System Settings > Privacy & Security > Open Anyway (newer macOS).
- macOS 15 or newer asks whether PipQuest Editor may find devices on your local network: choose **Allow**, or the
  app cannot reach your phone. Changed your mind later? System Settings > Privacy & Security > Local Network.

### iPad app (build it yourself)
For iPads with iPadOS 16 or newer, such as the iPad Pro and iPad Air with an M1 chip or later. There is no download:
Apple only lets you install your own build, so you build it on a Mac with Xcode and install it over USB. An app for
older iPads will follow.

You need:
- A Mac with a current macOS and **Xcode** (free, Mac App Store). Open Xcode once and let it install its components.
  A Mac on macOS 12 Monterey cannot run an Xcode that is new enough.
- **Node.js** 22 or newer (nodejs.org, the LTS version).
- An **Apple ID**. A free one works, but the app then stops opening after 7 days (build it again to renew).
  A paid Apple Developer account gives a year.
- A USB cable that carries data (not a charge-only cable).

Build and install:
1. In Xcode: **Xcode > Settings > Accounts**, press **+** and sign in with your Apple ID.
2. In Terminal:
   ```
   git clone https://github.com/dikkedimi/pipquest-editor.git
   cd pipquest-editor/quest-editor-ipad
   npm install
   npm run open
   ```
   `npm run open` copies the editor page into the iPad project and opens it in Xcode.
3. In Xcode, in the left sidebar click the blue **App** icon at the top, then under **TARGETS** click **App**, and open
   the **Signing & Capabilities** tab. Keep *Automatically manage signing* on and choose your name under **Team**
   (e.g. "Your Name (Personal Team)"). If Xcode says the bundle identifier is not available, change
   **Bundle Identifier** to something of your own, e.g. `dev.pipquest.editor.yourname`.
4. Connect the iPad with the cable, unlock it and tap **Trust** when it asks about this computer.
5. On the iPad, turn on **Settings > Privacy & Security > Developer Mode** (the switch shows up after the iPad has
   been connected to Xcode once). The iPad restarts; unlock it and confirm with **Turn On**.
6. In Xcode's toolbar at the top, choose your iPad as the device to run on, then press **Run** (the ▶ button).
7. The first time, the iPad will not open the app yet: go to **Settings > General > VPN & Device Management**,
   tap your Apple ID under *Developer App* and tap **Trust**. Then open **PipQuest Editor** from the home screen.
8. When the app asks to find devices on your local network, choose **Allow**: it needs that to reach your phone.

Later:
- **Update**: `git pull`, then `npm run open` again in `quest-editor-ipad/`, and press **Run** in Xcode.
- **After 7 days** (free Apple ID): connect the iPad and press **Run** again.
- Choosing your team writes your Team ID into `ios/App/App.xcodeproj/project.pbxproj`. Do not commit that change.
- Colours look yellow-green? Night Shift or True Tone is on (Settings > Display & Brightness).

You also need PipDroid on an Android phone: see the Install section of the
[PipDroid README](https://github.com/dikkedimi/pipdroid/). What to test is in [TESTING.md](TESTING.md).

## Usage
### on an older mac (Monterey)
I use this because it’s my hobby laptop :P

`npm install`,
then `npm start`;
`npm run smoke` checks the page;
`npm run dist:mac` builds the macOS app, for Apple Silicon and Intel (`dist/*-mac-arm64.dmg`, `dist/*-mac-x64.dmg`),
macOS 12 Monterey or newer. Not signed: the first launch needs right-click > Open (Monterey) or
System Settings > Privacy & Security > Open Anyway (newer macOS). Releases go on the GitHub Releases page, not in git;
and `npm run dist:linux` the Linux app.

### Other OSes
Main focus will be linux. Since it’s an electron web app it should be easy enough to build by yourself. 
