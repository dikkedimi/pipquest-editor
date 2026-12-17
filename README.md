# PipQuest Editor Version 0.9.1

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
  through the Share sheet. `npm install`, then `npm run open` opens Xcode (pick your team under Signing, then Run).

![The PipQuest Editor 0.9.1 (Mac app), connected to a phone: the Groningen top places storyline on the satellite map, with its route panel. Address, IDs and callsign blurred.](docs/images/editor-mac.png)

  
## Functionality
- Create quests in the real world, with different completion gate options.
	- Create stand-alone quests
	- create storylines consisting of multiple quests
- Create projects consisting of packs, which contain storylines and quests.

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
Test builds are on the GitHub **Releases** page of this repository (marked "Pre-release"), for macOS 12 Monterey
or newer:
- `PipQuest Editor-*-mac-arm64.dmg` for Apple Silicon Macs (M1 and later), `*-mac-x64.dmg` for Intel Macs.
- Open the DMG and drag PipQuest Editor to Applications.
- The app is not signed by Apple. The first time, right-click it and choose Open (Monterey), or open it once and
  then go to System Settings > Privacy & Security > Open Anyway (newer macOS).
- macOS 15 or newer asks whether PipQuest Editor may find devices on your local network: choose **Allow**, or the
  app cannot reach your phone. Changed your mind later? System Settings > Privacy & Security > Local Network.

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
