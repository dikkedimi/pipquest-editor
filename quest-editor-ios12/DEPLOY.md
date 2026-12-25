# Deploy: PipQuest Editor on the first iPad Air (iOS 12)

How the iOS 12 editor was installed on the first iPad Air (iPad4,1, iOS 12.5.8, UDID `909b25a475887ef1a8f5c75a296f868bc3722c07`) on 2026-12-25. Written so the next install does not repeat the same dead ends.

## Result

- The app `PipQuestEditor` (bundle `dev.pipquest.editor.ios12`, team `T4V42DN39R`) installed and launched on the iPad.
- It was signed with the Apple Development certificate **`C8A166A68DEA7E0F0BAB5DA4760BE8CD42DF2E77`** ("Apple Development: r.daalman@gmail.com (9L5VZB4ZQQ)").
- The iPad rejected every earlier signature with `0xE8008018` ("The identity used to sign the executable is no longer valid"). The failing identity was `CDA407E451DF46593A21C8BD2BAA7AAF205B8816`, created on this Mac.

## Why it failed

The iPad (iOS 12) rejected the certificate `CDA407…`, although the same certificate works on the iPhone SE (iOS 15.8.8) from the same Mac. The cause is not confirmed. Fresh provisioning profiles, a correct device clock and a valid local certificate did not change the result. Xcode's install log showed the same error with the message "certificate used to sign has either expired or has been revoked".

The fix that worked: import a different Apple Development certificate, whose private key came from the MacBook Pro, into this Mac's login keychain.

## Steps that worked

1. Check the identities on the Mac:
   ```
   security find-identity -v -p codesigning
   ```
2. Import the `.p12` (exported from the Keychain Access of the machine that holds the private key) by double-clicking it, into the **login** keychain. Enter the export password.
3. Confirm the identity is listed and valid (see step 1). `C8A166…` should appear without "REVOKED".
4. Build with automatic signing and the team, from a clean derived data folder. The command-line `CODE_SIGN_IDENTITY` override does **not** work with automatic signing ("conflicting provisioning settings"), so do not pass it:
   ```
   cd quest-editor-ios12
   DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcodebuild -project PipQuestIOS12.xcodeproj \
     -scheme PipQuestEditor -configuration Debug \
     -destination 'platform=iOS,id=909b25a475887ef1a8f5c75a296f868bc3722c07' \
     -derivedDataPath /tmp/pq-ios12-dd -allowProvisioningUpdates DEVELOPMENT_TEAM=T4V42DN39R build
   ```
5. Check the build is signed by the right certificate before installing (the fingerprint must be `C8A166…`):
   ```
   codesign -d --extract-certificates=/tmp/pqcert /tmp/pq-ios12-dd/Build/Products/Debug-iphoneos/PipQuestEditor.app
   openssl x509 -inform der -in /tmp/pqcert0 -noout -fingerprint -sha1
   ```
6. Install and launch with ios-deploy (use the freshly built path; a failed build leaves an older `.app` behind that installs with the old signature):
   ```
   ios-deploy --id 909b25a475887ef1a8f5c75a296f868bc3722c07 --bundle /tmp/pq-ios12-dd/Build/Products/Debug-iphoneos/PipQuestEditor.app
   ios-deploy --id 909b25a475887ef1a8f5c75a296f868bc3722c07 --bundle /tmp/pq-ios12-dd/Build/Products/Debug-iphoneos/PipQuestEditor.app --justlaunch
   ```
7. On the iPad, if the app will not open: **Settings > General > Device Management**, tap the Apple ID, then **Trust**.

## Rules

- **Do not commit** the `.p12`, certificates or keys. Keep them outside the repository.
- **Do not commit** signing changes to `PipQuestIOS12.xcodeproj/project.pbxproj` (`DEVELOPMENT_TEAM` is set on the command line instead).
- **Do not revoke** `C8A166…` or `CDA407…` in the Apple developer account without checking first. The installed app depends on them.
- The Xcode scheme file and `xcuserdata` are local, not part of the editor.
- **No simulator** on this Mac. Pick the device with the `id=` destination above. (It is the physical iPad, iOS 12.5.8. A simulator entry in the Xcode menu is not the iPad.)
- Xcode 14.2 is required (`DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`). Xcode 27 cannot deploy to iOS 12.

## Open points

- The certificate `F7A87BFB8DD3E476ED7BC3BD446DA40AFF2BCB31` was created by Xcode during the automatic build and is not used by this install. Clean it up in Xcode > Settings > Accounts > Manage Certificates only if you decide to.
- Phone sync: this app is the native shell that loads `quest-editor-legacy/`. Check the phone connection on the iPad before relying on it.
