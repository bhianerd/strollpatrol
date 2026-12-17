# The real app (from 0.8.0)

Stroll Patrol as a game a friend group plays inside their iMessage chat. Plan agreed Dec 12, 2026.

## Shape
- `native/`: XcodeGen project. The shipped app is a Messages extension (the game, in the iMessage app drawer) in a one-screen containing app that only says the game is in Messages (from 2026-12-16; 0.8.3 to 0.8.4 used Apple's Messages stub, which can't run on a Mac). Trail Playground, which plays a week alone with scripted friends, is a separate test app (TrailPlayground scheme) for the simulator scripts and is never uploaded.
- `web/`: the game's screens (cards and sheets from the prototype), bundled into the app and run in a web view inside the extension. All art is bundled; nothing loads from a path outside the app or from the network.
- `core/`: the rules (`game.js`), the words and places (`content.js`) and the bubble link format (`codec.js`). Pure JavaScript, tested in Node on every PR.

## What friends see
1. Someone taps Start a crew in the iMessage drawer. One bubble lands in the chat.
2. Each friend taps it, picks a cat nobody else has, and seals a Trailhead guess or skips (a skipped or late guess can be sealed from any day's card until that month's reveal; each month has its own).
3. Each day, the first person to open the app posts that day's card: trail card (Mon to Wed), Thursday bounty (a photo goes into the chat as a normal photo), Friday fork (picks Sunday's place), Saturday Campfire (three questions, gentle to deep, or sit out unseen), Sunday postcard.
4. Each card is one bubble that updates in place, showing faces of who joined in, never who's missing.

## Postcards
Front: a place from a bundled library of 12 scenes (`art/postcards.py`), with the crew's own cats drawn on top by the app, so one scene fits any crew and any week. Back: the crew's own week. Friday offers two places the crew hasn't visited. A month uses 4 places; 12 places cover about three months, and new places ship in app updates. When a crew has seen them all, places come back in a new season.

## Later
Choosing who sees a Campfire answer (encrypted per friend, still no server), week 4's reveal and call poll, gentle reminders (local notifications), the trail passport.

## The page and the native side

Native to page: `SP_APP.load({ token, saved, me, today, mode })` when a bubble opens or the app opens from the drawer, and `SP_APP.setMode("compact" | "expanded")` when the sheet changes size. `token` is the opened bubble's link, `saved` is this phone's own full copy for this chat, `me` is the first 8 hex characters of the local participant id, `today` is the phone's local date.

Page to native (`webkit.messageHandlers.sp`):

- `{ type: "send", token, bubble: { key, image, caption, sub, summary, cats? } }`: send a bubble. `cats` (postcards only) lists the crew's cat art files, drawn on the scene by `Card.image`. Reuse the open bubble's session when `key` matches (one bubble per beat that updates in place); fall back to insert if send fails.
- `{ type: "save", token }`: keep this full copy for this chat.
- `{ type: "expand" }`: ask for the tall sheet.
- `{ type: "photo" }`: open the photo picker and insert the photo as its own message.
- `{ type: "text", text }`: put a line in the compose field for the person to send.

Voice stamps (0.8.2) use their own `voice` bridge in both the iMessage app and Trail Playground; see `docs/VOICE_STAMPS.md`.
