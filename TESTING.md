# Testing the PipQuest Editor

Install the editor and PipDroid first (see the Install section of the README). The main test for this build is
**quest packs travelling between phones over the LAN**: the editor puts packs on a phone, and the phones pass them
on. The phone side of the test is in PipDroid's
[TESTING.md](https://github.com/dikkedimi/pipdroid/blob/dev/TESTING.md).

If you find a problem, please open an issue and say which Mac, which macOS version and which phone you used.

## Connect to a phone
1. Phone: NOTES > Privacy > PIPQUEST EDITOR SYNC: ON. It shows an address, for example `http://192.168.1.20:8080`.
   It switches off by itself after 10 minutes without a request.
2. Editor: type that address in the RUTCO INDUSTRIES TERMLINK box at the top left and press CONNECT. Type the
   phone's PIN when asked (the phone shows it next to PIN, or set one there).
3. Check: the status says "Connected", your callsign shows at the top right.
   - "macOS is probably blocking it": allow PipQuest Editor under System Settings > Privacy & Security > Local
     Network, then CONNECT again.
   - Both on the same Wi-Fi? Public and office Wi-Fi often block this; try a phone's hotspot.

## Make the packs for the gossip test
You need one pack that may travel and one that may not.
1. Pack > NEW, name it "Published test". Untick Testing. Add a quest (NEW QUEST): a title, a spot on the map
   (double-click), and a secret code.
2. Tick **Sign**: the phone signs the pack (it holds the key, so it must be connected). Then tick **Publish**.
   Publish is red and greyed out while no phone is connected.
3. Pack > NEW, "Unpublished test", one quest, untick Testing, tick Sign, leave Publish off.
4. Press **SYNC**. The status should say "Synced 2 pack(s)".
5. Continue with PipDroid's TESTING.md: the published pack's quest should reach other phones, the unpublished
   one should not.

## Also check
- **Signature stays.** Load a project with a signed pack, then CONNECT: the pack must stay signed (no "signature
  is cleared" message).
- **Editing a signed pack** clears its signature, with a message. Sign again to publish.
- **Publish without a phone.** Disconnect: Publish turns red and cannot be ticked.
- **Empty packs are not sent.** A new project has an empty pack; SYNC should not send it ("Synced N pack(s)" counts
  only packs with quests).
- **Left column.** Drag the strip to the right of the left column to make it wider or narrower; it keeps its width
  after a restart.
