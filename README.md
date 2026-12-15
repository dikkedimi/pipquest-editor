# PipQuest Editor

Desktop editor for quest packs (projects with several packs, storylines and quests), plus the stand-alone
laptop app (macOS, Linux) that runs it. Version 0.9.0.

- `quest-editor/` — the editor page (one HTML file). Opens in a browser; with the laptop app it also talks to
  the phone's sync service (phone app: Notes > Extras > PIPQUEST EDITOR SYNC).
- Storyline routes: the route panel measures each journey (distance, climb, water crossed) into a storyline checkpoint, so the phone can
  give XP for it. Measuring needs the free elevation service, which has a daily limit; see the route panel for its status.
- `quest-editor-app/` — the Electron app. `npm install`, then `npm start`; `npm run smoke` checks the page;
  `npm run dist:mac` builds the macOS app and `npm run dist:linux` the Linux app.
- `docs/` — drafts of pack format extensions (factions, signatures).

The phone app (PipDroid) lives in its own repository.
- The phone panel warns when your quests have no journey on the phone (needs a phone build that reports `hasJourney`); press SYNC to send them.
