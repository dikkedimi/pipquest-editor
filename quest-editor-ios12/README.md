# PipQuest Editor for iPad (iOS 12)

The native app for the first iPad Air (iOS 12). It loads the Safari 12 editor page from `quest-editor-legacy/`
and adds the phone bridge natively. Build it yourself: Apple only lets you install your own build.

## You need

- A Mac with **Xcode 14.2** (the last Xcode that runs on macOS Monterey; newer Xcode versions can't target iOS 12).
- Node.js 22 or newer, and an Apple ID (a free one works; the app stops opening after 7 days).

## Build and install

1. In Xcode: **Xcode > Settings > Accounts**, press **+** and sign in with your Apple ID.
2. In Terminal:
   ```
   cd quest-editor-legacy && npm install && cd ../quest-editor-ios12
   sh scripts/sync.sh
   open PipQuestIOS12.xcodeproj
   ```
   `sync.sh` builds the editor page and copies it into the app.
3. In Xcode, select the **PipQuestEditor** target, open **Signing & Capabilities**, and choose your team under **Team**.
   Xcode then writes your team ID into `PipQuestIOS12.xcodeproj/project.pbxproj`, like this (in both the Debug and
   Release sections):
   ```
   DEVELOPMENT_TEAM = ABCDE12345;   // your 10-character Team ID (placeholder)
   ```
   **Do not commit this change.** The team ID belongs to your account.
4. Connect the iPad with a cable, tap **Trust** on the iPad, and press **Run** (▶).
5. On the iPad: **Settings > General > Profiles** (or **Device Management**), tap your Apple ID, then **Trust**.

### Without changing the project file

Pass your team ID on the command line instead:

```
xcodebuild -project PipQuestIOS12.xcodeproj -scheme PipQuestEditor -configuration Debug \
  -destination 'platform=iOS,id=YOUR-IPAD-UDID' -allowProvisioningUpdates DEVELOPMENT_TEAM=ABCDE12345 build
```

### Bundle identifier

If Xcode says the bundle identifier is taken, change `PRODUCT_BUNDLE_IDENTIFIER` (currently
`dev.pipquest.editor.ios12`) to something of your own, e.g. `dev.pipquest.editor.yourname`.

## Notes

- Phone sync needs the PipDroid phone app on the same Wi-Fi network (see the main README).
- The map needs internet access. Elevation (open-meteo) has a daily limit, shared by everything on your network.
