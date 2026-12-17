# Voice stamps (from 0.8.2)

Anyone in the crew can leave a short voice stamp on any day of the trail, from the Trail mic card under that day's card. Stamps stay sealed until Sunday: before then the card only shows the faces of who left one. Sunday's postcard lists the week's stamps in day order (who, how long, which weekday) with Play all.

## Rules (`core/game.js`)
- Up to 15 seconds (`VOICE_MAX`), at least 1. One per player per day; recording again that day replaces it.
- A stamp is keyed by the day number since kickoff, so a late start's lead-in days can't clash with week 1's days.
- In the link: `w[week].v = { day: [record id, seconds] }` on the player's own entry, plus the player's voice key `vk`. A crew of four leaving a stamp every day for two weeks still fits in one bubble (tested).
- A voice stamp counts as stamping the postcard ("Stamped by").

## Where the audio lives
- **Messages:** the app's **public** CloudKit database, container `iCloud.com.abhikamboji.strollpatrol`, record type `Stamp`, one Asset field `audio`. Storage counts against the app's free CloudKit quota, not friends' personal iCloud storage. Saving needs an iCloud sign-in on the phone; listening doesn't.
- **Encryption:** each player gets a random 32-byte key on their first stamp. Audio is AES-GCM encrypted on the phone (CryptoKit) before upload. The key only travels inside the chat's bubbles, and record names are random 16-character ids that nothing lists (no queryable indexes), so a record on its own can't be found or played.
- **Size:** AAC, 22 kHz mono, 32 kbps: about 60 KB for 15 seconds.
- **Clean-up:** each phone remembers the stamps it saved and deletes them from CloudKit about five weeks after saving (when the app next opens). A redo deletes the stamp it replaced. Postcards older than that show the stamp as expired.
- **Trail Playground:** stamps stay on the phone (Documents/stamps, encrypted the same way). Nothing is uploaded, so the whole loop can be tried on one phone with no iCloud setup.

## Bridge
Page to native on the `voice` handler: `record {max}`, `stop`, `preview`, `save {id, key}`, `play {id, key}`, `forget {id}`, `openapp`. Native to page: `SP_APP.voice({ kind })` with `recording`, `recorded`, `short`, `denied`, `askapp`, `saved`, `noicloud`, `failed`, `playing`, `ended`, `missing`. Code: `native/Shared/VoiceStamps.swift`, `web/app.js` (trail mic and postcard row). Without a native bridge (a browser, the tests) `web/playground.js` answers with a pretend recorder.

## One-time setup on the Mac (before the first TestFlight build with stamps)
1. **iCloud container and capability.** In Xcode, open `native/StrollPatrol.xcodeproj` (after `xcodegen generate`), pick the StrollPatrolMessages target, Signing & Capabilities, + Capability, iCloud, tick CloudKit, and add the container `iCloud.com.abhikamboji.strollpatrol`. Xcode registers the container and turns iCloud on for `com.abhikamboji.strollpatrol.messages`. (Or in the developer site: Identifiers, iCloud Containers, +, then edit the extension's identifier, tick iCloud with CloudKit and assign the container.) `project.yml` already carries the entitlements, so nothing in the repo changes.
2. **Schema in Development.** Either `xcrun cktool import-schema --team-id KDH8H294B2 --container-id iCloud.com.abhikamboji.strollpatrol --environment development --file native/cloudkit/schema.ckdb` (needs `xcrun cktool save-token` with a management token from the CloudKit Console first), or in CloudKit Console add record type `Stamp` with field `audio` of type Asset. Leave the security roles as they are (World read, Authenticated create, Creator write) and add no indexes.
3. **Deploy to Production.** CloudKit Console, the container, Deploy Schema Changes. TestFlight builds use the Production environment, so stamps can't save there until this is done.
4. Build and upload as usual (`native/scripts/archive.sh`), then the usual per-build steps (What to Test, Friends group, beta review).

## Checks
- `npm test`: rules, the link budget, and a Trail Playground week in jsdom (record, hear back, save, redo, sealed until Sunday, Play all, a denied mic, no iCloud, a failed save, an expired stamp).
- `python3 native/scripts/sim/voice.py --udid <sim> --out ~/sp-voice` (Debug build of the TrailPlayground scheme): the real recorder, encrypted save and playback in Trail Playground, with screenshots. It grants the simulator's mic first.
- Messages and CloudKit need a real phone: record on one phone, play on another phone's Sunday postcard.

**Turning the mic on (0.8.8):** in Messages, the first Record tap with the microphone not yet asked for answers `askapp` instead of asking. The page shows "Open Stroll Patrol", which sends `openapp`; the extension opens `strollpatrol://mic` in the containing app (`native/MessagesApp/GuideApp.swift`), which asks for the microphone and has a "Turn on the trail mic" button any time. If the mic is still not asked for after that, the next tap asks from the extension. Trail Playground has no containing app to send you to, so it asks directly, as before.
