# Decisions

## 2026-12-12 · First TestFlight build (0.6.0, build 1)

- **Wrap the clickable prototype in a WebView, not a native rewrite.** Abs asked for a buildable prototype on TestFlight by morning. The web prototype is already tested (jsdom playthroughs of every round), so the fastest honest build is the same week in an app shell. A native iMessage extension comes after real testers say the loop is fun.
- **One self-contained HTML string** (`scripts/bundle-prototype.mjs`): scripts inlined, pictures as data URIs. No server, no network, works offline, and the page and the app run the same files from `prototype/`.
- **Phone layout only in the app.** The bundler adds an `app` class: no fake phone frame, chat full screen, day chips and Next along the bottom, safe-area padding. The web page is unchanged.
- **Expo SDK 58, managed workflow, EAS cloud build.** His MacBook Air overloads easily, so the build runs on EAS, not in Xcode on his Mac.
- **Bundle id `com.abhikamboji.strollpatrol`, version 0.6.0, build 1.** Version follows the prototype round (v0.6). `usesNonExemptEncryption: false` so TestFlight doesn't stop on export compliance.
- **TestFlight internal only.** No testers, no groups, no invites. No friends are added yet.
- **Icon:** the capybara ranger sticker on a sky and hill, drawn with free tools (cairosvg and Pillow).

## 2026-12-12 · 0.7.0 (build 1)

- **First upload is 0.7.0, not 0.6.0.** 0.6.0 was never uploaded; v0.7 adds the install step for friends without the app and who's-who cats (Abs orange with bandana, one friend black with backpack, another grey with camera).
- **No GitHub repo needed for the first upload.** This session can't create repos, and computer use can't type in Terminal. The source goes to the Mac as one file from the project, and one Terminal line unpacks it and runs `eas build --auto-submit`.
- **No ascAppId in eas.json.** EAS submit finds or creates the App Store Connect app from the bundle id when Abs signs in with his Apple ID.

## 2026-12-12 · 0.7.0 (build 2) · repo and EAS link

- **Repo is bhianerd/stroll-patrol-app, not bhianerd/stroll-patrol.** That name already holds the native Xcode prototype (bundle id `com.bhianerd.strollpatrol`) with its own PR history; Abs chose a new repo over overwriting it. From here on, every change goes in as a branch and PR.
- **Build 2, not build 1.** `v0.7.0-build1` was already tagged and 0.6.0 build 1 may already be on TestFlight, so the build number moves up to stay ever-increasing.
- **EAS project linked with `eas-cli init`** (owner abhikamboji); `app.json` now carries the project id.

## 2026-12-12 · Hands-off TestFlight submits

- **eas.json submit uses the App Store Connect API key** (Key ID HV4UQFXG9B, issuer from Krillion Chat's scripts) and `ascAppId` 6846482966, so `eas build --auto-submit` needs no Apple ID sign-in. The key path is absolute because EAS doesn't expand `~`.
- **Signing reuses the account's existing distribution certificate** (shared with Village Paws); EAS created the provisioning profile with the API key.
- **What to Test is set through the App Store Connect API**, not `--what-to-test`: Expo allows that flag on the Enterprise plan only.
- **The App Store Connect record had to be made by hand once** (New App): Apple's API can't create apps.
- **Node on this Mac times out reaching api.expo.dev over IPv6**; run eas-cli with `NODE_OPTIONS=--dns-result-order=ipv4first` if credential or submit steps fail with ETIMEDOUT.

## 2026-12-12 · Automated testing

- **Node's built-in test runner (`node --test`) plus jsdom, not Jest.** The game is plain browser JS loaded by script tags, so the real test is playing the week in a DOM. jsdom is the only new dependency (dev only); no Babel or Jest config to keep in step with Expo. The whole suite runs in about 15 seconds.
- **Small pure-logic module, behavior unchanged.** The call-time pick and the Friday vote tally moved from `week.js` into `prototype/logic.js` so they can be unit tested. Every round on six answer paths was played before and after the move and produced identical chat HTML.
- **Playthroughs test both the web page and the shipped app.** One test plays `assets/prototype-html.js` (what the WebView loads), so a stale or broken bundle fails CI before a TestFlight build.
- **CI on every PR and on main**, two jobs: game tests plus the bundle-freshness check, and a Metro `expo export` of the iOS JS. No secrets, no builds, no simulators in CI.
- **Simulator smoke test is Maestro, Mac only, on demand.** Maestro drives the WebView by its visible text and checks results in code; `simctl recordVideo` keeps a clip and the flow saves three checkpoint screenshots. It builds the simulator app on EAS so the MacBook Air doesn't compile, and it refuses to start if another simulator is running. It's for flow changes only, matching Abs's dev setup.
- **No version bump or CHANGELOG entry.** This is test infrastructure only; the CHANGELOG holds user-facing notes per build.

## 2026-12-12 · TestFlight groups and public link

Set up with the App Store Connect API key (app 6846482966), the same shape as Abs's other apps:

- **Internal group "Abs"** (id 63b3ade9-70bb-4eca-a152-34dd8ed9a106): Abs only, `hasAccessToAllBuilds` on, so every new build shows up for him as soon as Apple finishes processing it. No beta review needed.
- **External group "Friends"** (id 00f9d7c9-589c-481b-9aad-898479ddb921): a public TestFlight link (kept out of this repo), limited to 50 testers, feedback on (Village Paws uses the same limit). Nobody is invited by email; Abs shares the link himself.
- **Test information** copied from Village Paws where it matches: beta review contact and feedback email. The description was written for Stroll Patrol, with no sign-in or demo account needed.
- **Every later build** for friends: after upload, (1) set What to Test from the CHANGELOG entry (`POST /v1/betaBuildLocalizations`, en-US `whatsNew`; Expo's `--what-to-test` needs their Enterprise plan), (2) add the build to "Friends" (`POST /v1/betaGroups/{Friends id}/relationships/builds`), (3) submit it for beta app review (`POST /v1/betaAppReviewSubmissions`). Builds after the first one usually clear review faster. The "Abs" group needs nothing.
- 0.7.0 build 2 was submitted for beta app review on 2026-12-12; the public link starts working once Apple approves it.

## 2026-12-12 · Placeholder friends instead of real ones (0.7.1, build 3)

- **No real people in the app.** Abs asked to take the two real friends out: Stroll Patrol is meant for any friend group, not one. The scripted friends are now **Juniper** (J, black cat with the backpack) and **Rowan** (R, grey cat with the camera). Both are tree names that fit the trail theme, keep the same initials so the script's keys didn't change, and read as gender-neutral, so the copy uses "they".
- **The player is "You", not Abs.** The chat, cat tags, voice stamps and the "then vs. now" card say "You"; picture alt text says "Your cat". The kickoff invite on a friend's phone says "A friend invited you".
- **Group chat is "Trail Crew"**, replacing the real group's name.
- **Personal details swapped for neutral ones:** the "looking forward to" draft, the Campfire draft and Rowan's Campfire line no longer refer to real plans, places or jobs. The Thursday photo file is renamed `photo-juniper.png` (it was always a generic desk drawing).
- **The "How we got here" log** (hidden in the app, still in the bundle) uses the same placeholders and calls the organiser "the host".
- **A test guards it:** `test/app-bundle.test.js` fails if the shipped bundle's text names Abs; the real friends' names were checked before this repo went public and aren't listed here.
- **Patch bump, 0.7.1 build 3.** Copy and names only; the week's logic is unchanged.
- **Build 2 still has the old names.** It went to the Friends group's beta review with them, and its What to Test mentions them. Build 3 should replace it there (and the TestFlight beta description should be checked for names) before the public link is shared.

## 2026-12-12 · Cat picker pictures in the app (0.7.2, build 4)

- **The bug:** in the TestFlight app the character picker showed no cats, and after picking, your own avatar went blank too. The bundler made pictures self-contained by finding literal file names like `cat8-3.png` in the scripts and swapping in data URIs. The picker builds its names at runtime (`` `cat8-${n}.png` ``), so the regex never saw them and the WebView, which loads the game from a string with no files beside it, had nothing to load. The web page worked because the files sit next to it.
- **The fix:** the bundler now puts every picture in prototype/ into one `window.SP_ASSETS` map (file name to data URI) at the top of the page, and `img()` in engine.js looks names up there, falling back to the file name on the web page. Any name, literal or built at runtime, resolves the same way, and each picture is stored once, so the bundle shrank from about 2.2 MB to 1.8 MB.
- **Checked at bundle time:** `npm run bundle` fails if a script names a picture that isn't in prototype/.
- **Checked by a test:** `test/app-bundle.test.js` plays the shipped bundle's whole week and fails if any picture shown is not a data URI, and checks that all eight cats appear on the picker. It failed on the 0.7.1 bundle (eight blank cats) and passes now.
- **Other screens:** postcards, the trail scene, reactions and the ranger used literal names and already showed; they now go through the same lookup.
- **Patch bump, 0.7.2 build 4.** A fix, no new features.

## 2026-12-12 · The real app: native iMessage app, no server

Abs saw the prototype and asked for the real app. Full plan: "Stroll Patrol: plan for the real app" (Claude Doc), summarized in `docs/REAL_APP.md`.

- **A native iMessage app, not more Expo.** The game has to live in the group chat. Expo's add-on for extra Apple targets (expo-apple-targets) has no Messages extension type, and React Native can't run inside Messages. Abs's three earlier iMessage games (Krillion Chat, MapTap Chat, the first Stroll Patrol) are all XcodeGen projects with a Messages extension, so the real app follows them.
- **The prototype's screens become the game's core, run in a web view inside the extension.** Krillion Chat already runs a web view in Messages and solved the sheet-collapse-on-drag bug. This keeps the trail look, art and copy, and lets the game logic be tested in Node on every PR (no Mac needed). The Swift side stays a thin shell: open bubbles, send bubbles, photos.
- **Same repo, same App Store record and bundle id.** The native project goes in `native/`; TestFlight, the "Abs" and "Friends" groups and the version line carry on. The Expo wrapper stops shipping once the native build is out, because both share build numbers.
- **bhianerd/stroll-patrol stays untouched.** Its map-grid trek (Dec 9) was replaced by the prototype's week loop. Borrowed ideas only: state in the bubble link, merge by player, a Playground containing app.
- **No server in v1.** The crew's state rides in each bubble's link, like all three earlier games. Supabase's free plan already has two active projects (village-paws, spark), so a third would be paid. Voice stamps come later on CloudKit (free).

## 2026-12-12 · Game core (`core/`)

- **One state per crew, one entry per friend.** Each friend only edits their own entry and bumps its sequence number, so two friends answering from the same bubble merge with nothing lost (keep the higher sequence per friend). Same idea as the first Stroll Patrol's "merge by player".
- **The calendar is worked out, never sent.** Kickoff day is the Trailhead; then Monday to Wednesday trail card, Thursday bounty, Friday fork, Saturday Campfire, Sunday postcard. The first Sunday after kickoff closes week 1. Every phone computes the same week and beat from the kickoff date.
- **Ties and picks use the crew's seed**, so every phone agrees without a message: Friday's tie-break, and the fork's places. Each crew walks its own shuffled order of the place library, two a week, so no place is offered twice until all have been; then the order starts again as a return trip. This needs no history in the link, which only carries two weeks.
- **Faces, never counts of who's missing.** The core only answers "who did this", never "who didn't".
- **Link format:** JSON, deflate (built into Safari), base64url, version prefix `1`. Budget 4,500 of Apple's 5,000 characters. A link carries this week and last week; if a worst-case crew (4 friends, every answer at its length limit) would go over, it carries this week only. Each phone keeps older weeks in its own passport.
- **Limits:** names 16, Trailhead guess 120, Campfire answer 280, uphill line 140, bounty word 24.
- **Copy and places live in `core/content.js`,** apart from the rules, with no real people's names. Trailhead guesses are generic now ("We actually do a call").

## 2026-12-12 · The real app's screens (`web/`)

- **One page, every beat.** `web/index.html` loads the game core (`web/core` is a link to `core/`, so there is one copy) and `web/app.js`, which picks the screen from the date and the crew's state: start or join (cat, name, trailhead guess), trail card, Thursday bounty, Friday fork, campfire, Sunday postcard. The iMessage extension shows it in a WKWebView; `docs/REAL_APP.md` lists the bridge messages.
- **Pictures are bundled files** in `web/art/`, loaded from the app bundle, never by URL. A test fails if any picture the game names or shows is missing, which is the check that would have caught the blank-cat bug.
- **Faces, never counts.** Bubbles and screens name who did something ("Sam and Lee sat by the fire") and never who didn't. A test scans every caption and screen for counts like "2 of 3".
- **Campfire answers stay hidden until Sunday**, and only answers OK'd for the postcard appear on it. Trailhead guesses stay sealed until week 4.
- **A skipped trailhead guess can be sealed later** from the trail card, until week 4. (Since 0.8.5: from any day's card, and each month has its own guess; see 2026-12-16 below.)
- **The bounty photo goes in the chat as its own message** (the native photo picker), not inside the link, which can't hold a picture. The word rides in the link.
- **Once a month, a nudge for a real call.** The week-4 postcard offers "Suggest a call in the chat", which only puts a line in the compose field for the person to send or not.
- **Everything friends type is shown as text, never HTML** (all screens build elements with textContent; a test feeds a name like `<b>x</b>`).
- **Trail Playground.** `web/playground.js` is the containing app's screen: three pretend friends on one phone and a "Next day" button, so anyone can try a whole week alone. Opening `web/index.html` in a browser starts it too, for previews.
- **No screenshots in this PR.** The cloud machine couldn't download a headless browser; screenshots come from the first simulator build on the Mac.

## 2026-12-12 · The native iMessage app (`native/`), 0.8.0 build 5

- **Shape:** an XcodeGen project like Krillion Chat and MapTap Chat. A Messages extension shows the game page (`web/`) in a WKWebView and does the Messages work: hands the page the opened bubble, sends the page's bubbles, keeps this phone's full copy of the crew per chat, opens the photo picker. The containing app is Trail Playground, the same page with pretend friends.
- **Same App Store record and bundle id** as the Expo prototype (`com.abhikamboji.strollpatrol`, app 6846482966), so TestFlight groups, the public link and testers carry over. The extension is `com.abhikamboji.strollpatrol.messages`; automatic signing with the API key creates its ID on the first archive.
- **The page is copied into each bundle at build time** (`native/scripts/copy-web.sh`, following the `web/core` link), so there's one copy of the page and rules in git and the bundles still hold real files. Pictures load from the bundle, never a URL.
- **One bubble per beat.** The link carries the beat key (`b=`). A send for the same beat reuses the open bubble's session, so it updates in place; a second send in the same opening (a vote, then the uphill line) reuses the session just sent. If Messages refuses a straight send, the bubble goes in the compose field for the person to tap send (Krillion's fallback).
- **Drag fix from Krillion:** if the sheet collapses within 1.5 seconds of a drag that started in the page, it opens again.
- **Bounty photos** go in the compose field as their own message (PHPicker needs no photo permission).
- **Player id** is the first 8 hex characters of Messages' per-chat local participant id. It differs per device, which is fine: each device only writes its own entry.
- **Build number 5.** Build 4 is the Expo 0.7.2 picker fix; tags on main end at v0.7.1-build3 and the CHANGELOG at 0.7.2 build 4, so 5 is the next free one. Minor bump to 0.8.0 because it's a new app.
- **Upload:** `native/scripts/archive.sh` archives and uploads with `ExportOptions.plist` (destination upload) and the App Store Connect API key on the Mac, Krillion's pattern. No secrets in the repo.
- **CI:** a macOS job (`.github/workflows/native.yml`) builds the app for the simulator, unsigned, and checks both bundles carry the page, core and art. It runs only when `native/` changes because macOS minutes count 10x on the free plan.
- **Icons** come from the existing ranger capybara icon (`native/scripts/make-icons.py`), cropped to 4:3 for the iMessage set.

## 2026-12-12 · Postcard scene library (12 places), crew cats drawn by the app

- **What:** `art/postcards.py` draws 12 postcard scenes into `web/art/` (the first 4 redrawn, 8 new). Each scene holds the place, its title and the ranger, and leaves the ground open. The page (`.scene .crewcats`) and the bubble card (`Card.image`, via a `cats` list in the bubble) draw the crew's own cats on it: 12% of the width each, centred at 44% across, feet at 95% down.
- **Why:** the old postcards had "Week N", stamps and four fixed cats baked in, which would be wrong for every real crew. Abs asked whether postcards run out after a month: with 12 places and Friday offering 2 a week from each crew's own shuffled order, a crew sees no repeat for 6 weeks, and a fresh scene costs one function in `art/postcards.py`, no server. Generating art per crew on a server was ruled out (cost, privacy, an outage would break Sunday).
- **Safety:** the native side only draws bundled art; a cat name with a slash or `..`, or one not in the bundle, is skipped. At most 4 cats.
- **Ships in:** 0.8.0 build 5 (tags still end at v0.7.2-build4, so build 5 is free).

## 2026-12-12 · 0.8.0 build 5 upload fixes

- **The extension target is `app-extension.messages`, not `app-extension`.** With the plain type, Xcode never used the "iMessage App Icon" set, and App Store Connect refused the upload for missing 120x90 and 81x60 iMessage icons. Krillion Chat uses the same type.
- **Both targets set `TARGETED_DEVICE_FAMILY: "1"` themselves.** XcodeGen's per-target default (iPhone and iPad) overrides the project-level setting. An iPad-capable app that is portrait only is refused for iPad multitasking, and builds 2-4 were iPhone only too.
- **`native/scripts/check.sh` can fail on a busy Mac.** The web tests wait a fixed 15 ms between steps, so with load averages above 150 a different test fails each run. CI on the same commit passed. A sturdier wait in `test/web.test.js` would fix it.

## 2026-12-13 · Debug-only test hooks for scripted simulator runs

- **What:** two hooks in `GameWeb.swift`, compiled only into Debug builds: `sp-today.txt` in the container's Documents sets the game's day, and `sp-run.js` there is run in the page (its result goes to `sp-out.txt`). `native/scripts/sim/month.py` uses them to play a whole month of Trail Playground with three pretend friends, record a video and save checkpoint screenshots; `dayserver.py` lets a Messages run change the day over HTTP.
- **Why:** Maestro could not read the web view on the shared Mac (its hierarchy call hung and came back empty), and playing by screenshots costs too many tokens. Clicking the page's own buttons from a script plays every beat in about 5 minutes and checks each screen in code.
- **Limits:** a script click is not a finger tap, so tap-timing bugs (a tap right after a card appears) still need a hand check on a phone. In the Playground the page starts itself from the JS clock, so the day hook only affects Messages; `month.py` sets the Playground's start day through `SP_PLAY.start` instead.
- **Safety:** both hooks sit inside `#if DEBUG`. TestFlight and App Store builds are Release builds and never read these files.

## 2026-12-14 · 0.8.1 build 6 · a full first week for late starts

- **What:** a crew that starts on a Thursday, Friday or Saturday ends week 1 on the Sunday after next, not the next day or two. `firstSunday` in `core/game.js` adds the extra week; `beatOn` makes the lead-in days before week 1's Monday quiet `trail` days, so week 1 still has one bounty, one fork, one campfire and one postcard.
- **Why:** the simulated month run (Dec 13) showed a Friday start getting a nearly empty first postcard on Sunday. Abs picked this fix. Sunday to Wednesday starts are unchanged (a Wednesday start keeps its 4-day week 1, with Thursday to Saturday still in it).
- **Lead-in days are trail days, not a repeat of Friday or Saturday.** A second fork or campfire in week 1 would overwrite the first one's answers, and the trail check-in is the lightest ask while friends are still joining. The bubble for `trail` in week 1 updates in place, so the lead-in adds no extra bubbles.
- **Postcard rotation unchanged:** week numbers still run 1, 2, 3 with postcards a week apart, so Friday's places still come from each crew's shuffled order of all 12 by week number. Tests check every start day, Sunday through Saturday.
- **Trail Playground:** in TestFlight builds it starts on the phone's real date, so a late start can be tried there only on a Thursday to Saturday. `month.py --start` (Debug build) picks any start day.
- **Version:** 0.8.1 build 6 in `native/project.yml`.

## 2026-12-14 · 0.8.2 build 7 · voice stamps

- **What:** a Trail mic under every day's card. Record up to 15 seconds, hear it back, save it for Sunday; the postcard plays the week's stamps. Details in `docs/VOICE_STAMPS.md`.
- **Storage:** the app's public CloudKit database (Abs: "Go with iCloud"), so stamps count against the app's free quota, not friends' own iCloud storage. Audio is encrypted on the phone with the recorder's own key, which only rides in the chat's bubbles. Saving needs an iCloud sign-in; the card says so when there isn't one.
- **Clean-up:** each phone deletes the stamps it saved about five weeks later. Long enough to replay a month's postcards, short enough to keep storage small. A redo deletes the stamp it replaced.
- **15 seconds, one a day:** the prototype said 10 seconds; 15 gives room for a sentence or two and keeps a stamp near 60 KB. One a day keeps a full week of four friends inside one bubble's link.
- **Native recorder, not the web view's:** the page asks the native side to record (AVAudioRecorder) and play, through its own `voice` bridge, because a web view's microphone inside a Messages extension isn't dependable. The same bridge runs in Trail Playground with on-phone storage, so stamps can be tried on one phone.
- **Version:** 0.8.2 build 7, on top of 0.8.1 build 6 (PR #14).
- **Postcard Send on screen:** ChatGPT's playtest found Send below the fold on the week 4 postcard (about 802 to 1048 pt on an 812 pt screen). Abs: "Fix Send button too". Send now sits in a bar pinned to the bottom of the sheet (`.sendbar`, sticky), with the trail mic above it, so it shows without scrolling on every postcard. `month.py` fails the run if Send isn't on screen at the top of a postcard.

## 2026-12-14 · Catch-up for missed days

- **What:** a step of this week whose day has passed and that you haven't done (the Mon to Wed check-in, Thursday bounty, Friday vote, Saturday campfire) shows under today's card as "Missed a day this week?" and can still be done, through Sunday. Tapping one opens that step with "← Back to today"; once it's in, it's no longer offered.
- **Why:** Abs tried week 1 and couldn't do a step he'd missed. Each day only showed its own step, so forgetting Thursday locked you out of it for good and kept you off that postcard.
- **Limits:** it closes when the next week starts on Monday. A postcard someone already sent to the chat doesn't change, but the postcard everyone opens on Sunday picks up late answers. A late Friday vote can still change the week's place.
- **Checks:** two jsdom tests, plus `native/scripts/sim/catchup.py` on the simulator. Before the fix it reported 3 issues; after it, 0.

## 2026-12-15 · iMessage-only app, Trail Playground for tests only

- **What:** friends install an iMessage-only app. Its containing app (target `StrollPatrol`, `application.messages`) is Apple's Messages stub: no code of its own, `LSApplicationLaunchProhibited`, so nothing appears on the home screen. The game is only in the Messages app drawer. Bundle ids stay the same (`com.abhikamboji.strollpatrol` and `.messages`), so build 8 updates build 7 in place.
- **Why:** friends opened Trail Playground from the home screen and took it for the game. Abs: "can we also remvoe the trail playground app, people think thats the main app even though it is the messenger app".
- **Trail Playground stays for tests:** it's now its own target and scheme (`TrailPlayground`, bundle id `com.abhikamboji.strollpatrol.playground`, sources in `native/Playground/`). `month.py`, `voice.py` and `catchup.py` install and drive it on the simulator as before. `archive.sh` archives only the `StrollPatrol` scheme and stops the upload if the archive has a home screen app, a `Web/` folder outside the extension, or Trail Playground.
- **Version:** 0.8.3 build 8 (also carries the catch-up for missed days, PR #18).
- **The stub still needs its own app icon:** App Store Connect refused the first build 8 upload ("Missing Info.plist value ... CFBundleIconName"). `native/MessagesApp/Assets.xcassets` now carries the same AppIcon as Trail Playground. It doesn't put anything on the home screen. `archive.sh` checks for it before uploading. The refused upload didn't use up build number 8.

## 2026-12-16 · 0.8.4 build 9 · tester log

- **What:** the iMessage app asks for a first name once ("Ranger sign-in", with Skip), then on each open adds one row to a log: first name, app version and build, phone model id, iOS version, a random id for this install, and the time. Opens of the same build within 10 minutes count as one. Nothing from chats, crews or answers is sent.
- **Why:** public TestFlight link testers show as Anonymous in App Store Connect. Abs: "can we have a tester log in stroll patrol too", like Daily Doodle's.
- **Storage:** a new add-only table `stroll_tester_log` (and a `stroll_testers` view, one row per phone) in the free daily-doodle Supabase project, next to Daily Doodle's own table. The app ships only the publishable key; it can insert those columns and read nothing back. CloudKit's public database was the other option; Supabase won because the table and view are readable in the dashboard and through the Supabase connector without the CloudKit console, and the code is shared with Daily Doodle's log.
- **Where:** `native/Shared/TesterLog.swift` (logic and sink, tested by `native/Tests/TesterLog`), `GameWeb` (its own `tester` bridge), `web/app.js` (`SP_APP.tester`, the card). On in the iMessage app. Trail Playground turns it on only in a Debug build launched with `-SPTesterLog`, which `native/scripts/sim/tester.py` uses to test it on the simulator. Debug rows have `is_debug` true and stay out of the view.
- **Version:** 0.8.4 build 9.

## 2026-12-16: One-command release (scripts/release.sh)
- **Why:** Abs wants every app released by a script he runs himself in Terminal, so no Claude session spends tokens walking through a build, for all his apps and going forward.
- **What it does:** `scripts/release.sh [PR numbers]` merges the PRs in order, runs the game tests, the bundle check and the tester log test, bumps the build number in native/project.yml, writes the CHANGELOG entry (an existing `## Unreleased` section, or the merged PR titles), commits to main and uploads. Then `scripts/testflight.py` sets What to Test from the CHANGELOG, makes sure the build is in the Friends public-link group and submitted for TestFlight beta review (never App Store review), the release is tagged `v<version>-build<N>` and the public link is printed. It stops at the first failure and picks up where it stopped when re-run.
- **Uploads on GitHub's cloud Mac by default** (this repo is public, so those minutes are free): it runs the existing Cloud Mac workflow with `upload` ticked and no simulator run, and follows it until it's done. That workflow already does What to Test, Friends and beta review and tags the release; the local steps afterwards find them done and only print the link. `--local` uploads from the Mac with native/scripts/archive.sh instead, which needs the tester log key at ~/.stroll-patrol/tester-log-key.
- **The same script is used in every app** (Daily Doodle, MapTap Chat, Stroll Patrol, Village Paws); only `scripts/release.conf` differs.

## 2026-12-16 · 0.8.5 build 11 · the month's guess stays open

- **What:** anyone without a guess for the month can seal one from any day's card (it used to be only the Trailhead and the Mon to Wed trail card, and only until week 4 began). Each four weeks is a month with its own guess (weeks 1 to 4, 5 to 8, ...), revealed on that month's last postcard. On a reveal Sunday the next month's guess opens, so there is always a guess open and nobody is locked out.
- **Why:** Abs: "if u havent done the month prediction, you should let the eprson do it, rather than them missing it and not being able to do it". Before this, a friend who only opened Thursday to Sunday, or opened first in week 4, or joined after week 3, could never make one, and from week 5 on there was no new guess at all (week 8 showed month 1's guesses again).
- **Late guesses:** no score and no "late" tag; a late guess unseals with the others, in keeping with "skipping costs nothing". The ask says "the rest of this month" instead of "the next 4 weeks", and every ask names the week it unseals. A friend who joins late gets the same ask on the join screen.
- **State:** month 1's guess stays in `th`, so build 9 phones in the same chat still read and reveal it. Months 2+ go in `g: { [month]: guess }`. The link drops guesses of months that have already been revealed (`th` from week 5, `g[m]` once month m is over); worst case is two months of guesses (a reveal Sunday), which a test checks still fits one bubble.
- **Bubble:** sealing sends its own bubble (key `<crew>.<week>.seal`, "A guess got sealed", "Sealed until week N") instead of renaming the day's bubble.
- **Checks:** `test/core.test.js` (window per day, reveal per month, trimming, link budget) and `test/web.test.js` (late joiner on a Thursday, a Saturday-only friend, month 2), plus `native/scripts/sim/month.py`, which now seals Mo's guess late on week 3's Thursday, checks the week 4 reveal shows it, and seals a month 2 guess on the reveal Sunday.
- **Version:** 0.8.5 build 11.

## 2026-12-16 · Messages on a Mac: a guide app in place of the Messages stub

- **Problem:** Stroll Patrol (and Abs's other iMessage apps) don't show up in Messages on his Mac. Abs: "for these imessage apps, tehy dont work in the macbook message app, should we fix it for all of them?" then "Try Stroll Patrol first".
- **Cause (App Store Connect API, read 2026-12-16):** Apple marks a build as runnable on Apple silicon Macs in its `computedMinMacOsVersion`. Builds 6 and 7, whose containing app was Trail Playground, say macOS 14.0. Builds 8 and 9, whose containing app is Apple's Messages stub (`application.messages`, `LSApplicationLaunchProhibited`), say nothing, so TestFlight and the App Store won't put them on a Mac at all. Daily Doodle, MapTap Chat and Spark show the same nothing; Village Paws and Tennis Form (normal apps) are Mac-ready. Both TestFlight groups already have "iOS builds available for Apple silicon Macs" on.
- **Mac Messages can host iMessage apps (cloud Mac, macOS 15.8):** the iOS-support Messages framework declares the public extension point `com.apple.message-payload-provider`, and Apple's own iMessage apps on the Mac (Game Center, Animoji and user stickers, Business Chat) use it. An unsigned or ad-hoc build can't be installed there to prove ours shows up, so the real check is a TestFlight build on Abs's Mac.
- **What:** the containing app (target `StrollPatrol`, same bundle id) is now a real app with one screen, `native/MessagesApp/GuideApp.swift`: "Stroll Patrol lives in Messages", three steps and an Open Messages button. No game page or web view, so nobody takes it for the game the way they took Trail Playground. The extension is unchanged. `archive.sh` and the Native build workflow now refuse a launch-prohibited (stub) containing app instead of requiring one.
- **Trade-off:** a Stroll Patrol icon is back on the iPhone home screen, opening the guide, not the game.
- **Shipping:** Abs said "yeah ship it" (2026-12-16), as 0.8.6 build 12 after the month's guess build 11. TestFlight already offers both groups' builds on Apple silicon Macs. After it ships, check its `computedMinMacOsVersion` before telling friends it works on a Mac. Same change for Daily Doodle and MapTap Chat only after this one is seen working on his Mac.

## 2026-12-17 · 0.8.8 build 14 · the trail mic turns on in the Stroll Patrol app

- **Problem:** Abs, on his iPhone (iOS 27.2.1, builds 9 and 11): "the trail mic is not working. When I try to click on it, it just like sends the message." His screen recording shows the Stroll Patrol sheet closing about half a second after "Record a voice stamp", with no microphone question, landing on the chat's existing trailhead bubble. Nothing new was sent; the extension was closed.
- **Likely cause (not proven on a phone):** the first Record tap is the first microphone request. iOS checks the microphone reason in the containing app too, and the containing app (the stub until build 11, the guide app in build 12) had no `NSMicrophoneUsageDescription`, so iOS ends the process instead of asking. The simulator runs never caught it because `scripts/sim/voice.py` grants the mic before it starts.
- **What:** the containing app now has the microphone reason, a `strollpatrol://mic` URL and a "Trail mic" section with "Turn on the trail mic". In Messages the first Record tap shows "Open Stroll Patrol" instead of asking, and that button opens the app, which asks. The extension asks itself only if the mic is still not asked for after being sent to the app once. Trail Playground is unchanged.
- **Checks:** `test/voice.test.js` (Record with `askapp` sends nothing and shows the button; the button posts `openapp`; recording works after), and the Native build workflow checks both Info.plists for the microphone reason and the app for the URL scheme. The real check is Abs's iPhone.

## 2026-12-17 · 0.8.9 build 15 · no sample guesses for the month's guess

- **What:** the three tappable sample guesses ("Someone picks up a new hobby", "We actually do a call", "Someone visits someone") are gone from the Trailhead guess screen and from the "Seal one now" card. In their place, one example in plain words under the question: "For example: someone will finally win at pickleball." The box's placeholder now reads "Type any guess you like". Campfire question chips are a different feature and stay.
- **Why:** Abs: "Can u also remove the sample prompts for the prediction, it makes people think they can only select that", then "Like you say it in text but not a clickable thing, like Michael will finally beat James in pickleball".
- **Example wording:** Abs's own example names two real friends. The app is for any friend group (Dec 12: no James or Roong in the app), so the example keeps his pickleball idea but names nobody.
- **Checks:** `test/web.test.js` checks no `.chips` on either guess screen and that the example shows; `native/scripts/sim/month.py` types guesses into the box by its new placeholder.
- **Version:** 0.8.9 build 15.

## 2026-12-17 · 0.9.0 build 16 · Messages-only again

- **Problem:** Abs's iPhone wouldn't install build 12 or 14 from TestFlight: "it says an imessage versin of this app is already installed". Builds up to 11 ship the containing app as a Messages-only stub (`application.messages`); builds 12 and 14 made it a regular app (the guide app, for the Mac) with the same bundle id, and iOS won't put one kind over the other. Every friend on build 11 or older would hit the same thing.
- **Decision:** Abs: "wait it sjould only be a messages only app" and "lets not worry about the mac if it breaks this" (2026-12-17). The 2026-12-16 Mac change is undone: the containing app is the Messages stub again (`LSApplicationLaunchProhibited`, no home screen icon, no guide screen), and `archive.sh` and the Native build workflow require the stub again. Stroll Patrol won't be offered in Messages on a Mac; App Store Connect only marked the guide-app build (12) as Mac-ready.
- **Trail mic:** 0.8.8 sent friends to the guide app to allow the microphone. With no app to open, the extension asks itself again, and the stub now carries `NSMicrophoneUsageDescription`, which was the likely missing piece in builds 9 and 11. Still not seen on a real phone.
- **Numbering:** 0.9.0 build 16, after PR #6 (the month's guess, 0.8.9 build 15). Build 15 still has the guide app, so iPhones on build 11 or older refuse it too; build 16 carries both changes.
- **Daily Doodle and MapTap Chat:** no Mac change for them.

## 2026-12-17 · 0.9.3 build 19 · prize cards for a guess that came true

- **What:** on a reveal postcard (week 4, 8, ...), each unsealed guess has a "(name)'s guess came true" button for every friend but the one who guessed it. One friend saying so is enough, and "Take back came true" undoes it. Each guess that came true gets one prize card: the trail picks the card and the friend who gives it (never the winner) from the crew id, month and winner, so every phone shows the same card. The cards stay on every day's card through the next four weeks.
- **Why:** Abs: "should we have some prize if the guess is right, like by week four, you select the people who got it right, and u give them a card that is random that says buys you dinner, does you a favor, or something, maybe find some references in online".
- **References:** best-friend coupon books (fill-in-the-blank "bestie vouchers" books of 15 coupons) and family "favor games" where favors are drawn at random. Both keep the favors small and personal, which is where the card list comes from.
- **Cards (`C.PRIZES`):** coffee, dinner, one favor the winner picks, plan the next hangout around the winner's week, a playlist, a call this week with no rescheduling, cook next time, mail a snack, the winner picks the next movie, the winner wins one argument. Dinner is the only bigger one, kept because Abs named it.
- **Watch-outs:** nobody vouches for their own guess; the giver is drawn by the trail, not by the friend who vouched, so vouching never costs the voucher; no money changes hands in the app and nothing is sent to anyone outside the chat. Marking happens on the reveal postcard only, like the reveal itself.
- **State:** each voucher's own entry gets `y: { [month]: [winner pids] }`, so the per-player merge keeps it, and build 16 phones carry it along untouched. The link keeps `y` through the month after its reveal; a test checks the worst case still fits one bubble.
- **Checks:** `test/core.test.js` (own guess refused, same card on every phone and after a merge, take back, trimming, every card names both friends), `test/web.test.js` (Sam vouches for Lee on week 4, the bubble, Lee's phone shows the same card, the card on week 6), `native/scripts/sim/month.py` (Juno vouches for Abs on the week 4 postcard).
- **Version:** 0.9.3 build 19, on top of build 16 (Messages-only), so it keeps the Messages stub.

## 2026-12-17 · 0.9.3 build 19 · your own sealed guess stays in view

- **What:** once you seal a month's guess, every day's card shows it back to you ("Your sealed guess", "Only you can see this until week N"). Friends still see nobody's guess until the reveal postcard. Before, the guess showed only for a moment after "Seal it" and then disappeared from your own phone until the reveal.
- **Why:** Abs: "And also for the prediction, can we persist it so we don't forget what itbwas".
- **State:** nothing new. The guess was already kept in the link (`th`, `g`) until its reveal; only the screen hid it.
- **Checks:** `test/web.test.js` (Kit and Sam each see only their own guess before week 4), `native/scripts/sim/month.py` (Mo sees their late guess after switching away and back; Juno sees their own and not Mo's).

## 2026-12-17 · 0.9.3 build 19 · the trail deck: weekly pulls, tiered prizes and a binder

- **What:** prize cards grew into a 50-card deck (`C.CARDS`: 30 common, 14 rare, 6 legendary; 41 remote, 9 in person). Each Sunday postcard deals one common card to everyone who stamped that week. A guess that came true draws a rare (75%) or legendary (25%) card. Each friend has a binder with 50 numbered slots; repeats stack.
- **Why:** Abs, Dec 17: "can they each have a small cute ui, like balatro", "can we ahve it almost like a gacha system?", "well also thigns that are remote tooo", "Add a weekly small pull", "can you make llike 100 different cards, and have it as a collectors log?" / "like a binder i guess" / "or maybe 50 i guess". He approved the card list in the "Stroll Patrol trail deck: 50 cards" doc ("looks good").
- **Look:** chunky cream sticker cards with a thick bark outline, a band in the rarity's color, an emoji icon and a small lean. A first draw is dealt face down, shakes, glows in its rarity color and flips; reduced motion turns it off. The feel of card games like Balatro, none of their art, fonts or layout.
- **Gacha limits:** free draws only, one weekly pull each and one card per right guess; no currency, no extra pulls, no streaks. Odds are on the postcard and in the binder.
- **State:** draws come from a hash of crew id, week or month and winner, so every phone agrees. Each friend's own entry keeps `k` (counts per card, one base-36 digit each, trailing zeros dropped), `kw` and `km` (last week and month put into `k`). A finished week's pull or month's prize goes into `k` the next time that friend sends anything; until then the binder counts it from the link. `k` never trims, and at most 50 characters.
- **Checks:** `test/core.test.js` (deck shape, pulls the same on every phone, odds over 400 crews, binder claims once and survives trimming, repeats stack), `test/web.test.js` (week 1 pulls, Kit's binder), `native/scripts/sim/month.py` (pulls, binder, prize card dealt, Abs's binder at week 4, with screenshots printed in the log).

## 2026-12-17 · 0.9.3 build 19 · one guess about each friend, owes cards and dares

- **What:** the Trailhead asks for one short guess about each friend (any box can stay empty; sealed until week 4). The reveal goes friend by friend; each guess a friend vouches for wins its own card, worded as who owes whom ("Mo owes you a coffee"). Anyone whose guesses all missed draws one of 15 silly dares and can swap it once. At most one dare a month each.
- **Why:** Abs, Dec 17: "should we also do multippe guesses, like a guess about each person in the chat?", "can we also have it be more fun and a bit like a punishment ish", "if they get all wrong, should they do a dare? like i feel like the dares could be overwhelming" ("Yes, go with that").

## 2026-12-17 · 0.9.3 build 19 · card style, scene art, foil and alt art

- **What:** every card uses one trading-card frame (gem, title plate, scene picture, tags, joke line, "owes" line, footer). Each of the 50 cards and 15 dares has its own SVG scene of the patrol cats (`web/art/cards/`, made by `native/scripts/art/`). Rares get a holo shine over the picture, legendaries a full-card foil with sparkles, dares a purple and red glitch foil; the shine follows a finger or the phone's tilt. Our own art and effects, nothing copied from other games.
- **Alt art:** legendaries only. A legendary prize comes as its second picture (`card-45b` to `card-50b`) 15% of the time (`C.ALT_ODDS`), from the same hash as the draw, so every phone agrees. The binder stars a slot you own the alt of, and its card view can flip between the two pictures. Each friend's entry keeps `ka`, alt counts for the six legendaries.
- **Why:** Abs approved the style sheet ("yeah i like it"), then "Legendaries only for now" for alt arts.

## 2026-12-17 · 0.9.3 build 19 · catch-up marked late, and a look-back at past days

- **What the app already did:** "Missed a day this week?" let a friend answer a missed step of the current week until Sunday's postcard, and it counted for the weekly pull. Nothing marked those answers as late, and there was no way to look back.
- **What's new:** an answer from the catch-up is marked late in the friend's own week entry (`l`, the step letters), and shows "late" next to it on the day's lines, the postcard and the look-back. Past weeks stay closed. "Look back at past days" lists every week, newest first, each day with the crew's answers; voice stamps play once that week's postcard is out, and before that show only who left one. Merge now keeps older weeks a newer copy has trimmed, so a phone's own copy holds the whole history.
- **Why:** Abs: "and if they missed the previous days, i guess we can let them catch up", "like if they missed answering a question, and they can see their past stuff?". Deadline (this week's Sunday) and the late mark are my defaults from the coordinator's brief.

## 2026-12-17 · 0.9.3 build 19 · the trail mic says what it does

- **What:** the mic card's line reads "Leave a voice stamp. Your crew hears it on Sunday's postcard." (on the postcard: "...when they open it"). The first time a phone shows the mic, a short hint explains it, with "Got it" to put it away for good (kept on the phone).
- **Why:** Abs found the mic confusing on non-Sunday days.
- **Checks:** `test/web.test.js`, and `native/scripts/sim/month.py` (one friend skips two days and catches up, the look-back, the mic hint, with screenshots). `month.py --jsdom` runs the same script against the page in jsdom, to check the script before the simulator run.

## 2026-12-17 · 0.9.2 build 18 · the trail mic keeps your place

- **Problem:** Abs, build 16 on his iPhone: "Ok the mic works but seems to make me start over the trail? It doesn't persist?"
- **Likely cause (not seen on a phone):** Messages hands the iMessage app the chat again after the microphone question (and after other trips out), and every time it did, the page started from scratch: it dropped the half-done answer, the recorded take and the "sent" note, and rebuilt the trail only from the selected bubble and this phone's saved copy. With no bubble selected and no saved copy, that is an empty trail, so the page offered to start one. The phone's copy was only written when this phone sent a bubble, so a crew that reached the phone only in someone else's bubble wasn't kept.
- **What:** the iMessage app now passes the chat to the page. When the same chat, player and day open again, the page keeps what's on screen (merged with anything newer from the bubble). A different chat or day starts fresh as before. Opening from a bubble also saves this phone's copy right away.
- **Checks:** `test/voice.test.js` (reopening the same chat keeps the trail and the take, a different chat starts fresh, a bubble-only crew is saved), and `native/scripts/sim/voice.py`, now in the Cloud Mac "voice" and "all" runs, which reopens the same chat after recording with the real recorder and checks the week, the crew and the take.
- **Version:** 0.9.2 build 18 (PR 10's prize cards hold 0.9.3 build 19).

## 2026-12-17 · 0.9.4 (build 20) · first-day bounty

- **A Thursday kickoff shows that day's bounty on the trailhead.** Abs started a crew on Thursday Dec 17 and asked to "enable the bounties too". The build 6 week stays as it is (kickoff is the trailhead, the lead-in days are quiet, week 1 runs Monday to Sunday); only the kickoff day's own Thursday gets its bounty, under the join and guesses.
- **Its own slot, `d` in week 1.** Week 1 also has its regular Thursday bounty a week later (`b`), so the first-day word can't share it. `d` stamps week 1 (weekly pull, "Stamped by"), shows on week 1's postcard as "First-day words", has its own late mark, and gets its own day in the look-back.
- **Catch-up until week 1's postcard,** like any missed step: "First-day bounty" in "Missed a day this week?" from the day after kickoff. Older builds in the same chat ignore `d`, so a friend whose only week 1 stamp is the first-day bounty would miss the pull on an older build's screen.

## 2026-12-23: Cloud uploads sign without a development certificate

- **Problem:** the Dec 17 upload from GitHub failed with "maximum number of certificates". `archive.sh` let Xcode sign the archive, and a fresh cloud Mac has no certificate, so Xcode made a new development one on each run. The account had 10 of them.
- **Decision:** `archive.sh` builds the archive unsigned, signs it ad hoc with the extension's CloudKit entitlements, and lets the export step sign it with Apple's cloud-managed distribution certificate. No new certificates, and none had to be revoked.
- **Safety:** before uploading, `archive.sh` exports the signed app to a file and stops unless it's signed for distribution with production CloudKit (voice stamps need it).
- **Checking it:** run Cloud Mac with **sign_check** ticked. It lists the account's certificates, does everything but the upload, and changes nothing in TestFlight.

## 2026-12-26: Pick one of four (1.2.0, build 28)

- **Ask:** bring Gambit 1.8's pick-one-of-four and card cleanup to Stroll Patrol.
- **Fit:** Stroll Patrol has no packs to buy. Each draw it already makes becomes four cards to choose from: the weekly pull on Sunday's postcard (four commons from that week's pack) and each prize from a guess that came true (four of the rolled tier, from the month's pack; a pack has three legendaries, so its other same-mode legendaries fill the fourth).
- **Same four:** the four come from the same seed as the old single draw, so every phone agrees and leaving doesn't reroll. The first of the four is the card the single draw always gave, so an unpicked draw from an older build or a skipped pick keeps that card.
- **Where the pick lives:** in the winner's own entry (`pk` on the week, `pp` for a month's prizes), sent with their next message. It can be made until the week or month goes into their binder; last week's open pick waits on the daily screens until then.
- **Unchanged:** tiers, the 75/25 rare and legendary odds, alt-art odds (now only on legendaries that have a second picture), dares. No reset of past pulls.

## 2026-12-27: "I'll go there if you do" (1.3.0, build 29)

- **Ask (Abs):** people will pick the safe campfire question by default; give them a reason to pick the vulnerable one.
- **What:** a vulnerable answer opens on Sunday only to friends who put one in too. With no match it isn't shown to anyone, and its writer sees "Yours stayed with you this week." No question is preselected. Vulnerable answers no longer go on the whole crew's postcard.
- **No better cards for it:** a reward for depth invites fake depth, and a special pull would show the crew who picked it. Friends who picked Light or Personal are told nothing about the swap.
- **How:** `go: 1` on the week's answers, with `ok: 0`. The text rides in the link like a sealed guess, hidden by the screens and not encrypted; after the week ends without a match, new links leave it out. Unticking keeps the text off the link as before, and shuts the swap for that person too.
- **Older builds** never show a `go` answer, and drop its text when they send the trail on (the core puts it back from any copy that has it). A friend who is missing the text sees "Their answer hasn't reached this phone yet."
- **Known limit:** someone unmatched can tell that nobody else went there, which in a crew of two names the other person.

## 2026-12-27: Campfire in two steps (1.3.1, build 30)

- **Ask (Abs):** the vulnerable pick and the choices "seem a bit rough", make them more seamless.
- **What:** picking and writing are separate steps. The three depths get warmer in color from Light to Vulnerable. While you write, only your question, the box, who sees it and the button are on screen; the week's extras come back once it's sent. The tick box is two buttons, with one line under them saying what the choice means.
- **Unchanged:** the rules, what goes in the message, and sharing as the starting choice.

## 2026-12-29: The old Expo prototype is gone

- **Ask (Abs):** Stroll Patrol isn't a standalone app, and its old app code makes the repo confusing.
- **Removed:** the Expo app and its settings, `prototype/`, `assets/`, the bundler, the Maestro smoke test, and the tests and CI steps that only covered them. None of it had shipped since 0.8.0.
- **Kept:** the icon art, now `art/app-icon.png`, because `native/scripts/make-icons.py` makes the shipped icons from it. `scripts/release.sh` and `scripts/testflight.py` stay: they release the iMessage app.
- **To see the old code:** it's in git at commit `97680f3`. Older entries here still name its files.
