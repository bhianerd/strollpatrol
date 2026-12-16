// Each round of the design process is one version. v0.1 is the low-fi first draft taken straight from the vision doc.
(function () {
  const base = {
    label: "v0.1 low-fi", lofi: true,
    note: "<b>v0.1 · low-fi wireframe.</b> Grey boxes stand in for art. The point is the flow: what lands in the chat each day and what you tap.",
    inviteTitle: "Stroll Patrol: Trail Crew",
    inviteText: "A small walk together, one bit a day. Tap to join and pick your cat.",
    pickTitle: "Pick your trail cat", pickSub: "8 cats. Each person gets one.", pickNick: false,
    joinPickInline: "",
    trailheadQ: "Make one prediction about the next 4 weeks. Sealed until the last postcard.",
    trailheadSub: "Nobody sees it until week 4.", trailheadDraft: "Juniper will get a houseplant and name it", trailheadReveal: true,
    bountyBanner: "Thursday bounty is ready. Tap to send it to the crew.", bountyBannerHint: "Your turn: tap the banner at the top",
    bountyTitle: "Thursday bounty", bountyAsk: "Juniper, you're up: a photo of what's in front of you right now.", bountyFallback: "If Juniper is busy, anyone can take it after 4 PM.",
    reactHint: "Your turn: tap Juniper's photo to react", reactTitle: "React with a sticker",
    forkTitle: "Friday fork", forkQ: "The trail splits. Which way?", forkA: "Sketchy Bridge", forkAsub: "creaky, scenic", forkB: "Knee-Deep Bog", forkBsub: "muddy, mysterious", forkBanner: "", forkFrom: "A",
    forkResult: "Bridge wins", forkResultSub: "The crew crosses the Sketchy Bridge. It held. Mostly.",
    campQ: "What's a quiet win from this week?", campDraft: "booked the dentist I'd put off since August",
    campAudienceLabel: "Who sees it", campAudience: ["People who answered", "Whole crew"], campAudienceInline: true,
    campPostcardLabel: "OK for the postcard", campPostcardDefault: false, campSkip: "Save it for the postcard",
    campCountStart: "0 of 3 by the fire", campCount1: "1 of 3 by the fire", campCount2: "2 of 3 by the fire", campCountSkip: "1 by the fire, 1 saving it",
    nudgeTitle: "Reply to a friend", nudgeText: "Rowan added a line. A reaction counts.", nudgeHint: "Your turn: react to Rowan's line", juniperSaves: "Juniper is saving one for the postcard",
    pcBanner: "", pcTitle: "Sunday postcard: Whisker Peak", pcText: "Week 1 is in. Tap to open.",
    pcSheetTitle: "Week 1 postcard", pcFlip: true, pcFlipLabel: "Flip it over", pcDone: "Close",
    receiptLabel: "Receipt of the week", receiptSwap: true, voiceAdd: "+ Add your 10 s stamp", playAll: true,
    week4: true, pc4Title: "Sunday postcard: Cactus Mesa", pc4Text: "Week 4. Your Trailhead predictions are open.",
    thenNow: "You said Juniper would get a houseplant. Juniper: no plant. Yet.",
    callTitle: "Campfire call this month?", callText: "Everyone made it out at least twice. Want to do a real call or meet up?",
    callPlan: "", callPlanTitle: "",
    n: {
      kick1: "<b>Kickoff.</b> You open Stroll Patrol from the iMessage app drawer. A draft card sits in the text box.",
      kick2: "Juniper and Rowan tap the card to join. Then everyone seals a Trailhead prediction for week 4.",
      thu1: "<b>Thursday bounty.</b> At 9 AM the app nudges whoever opens it first. Their tap sends the card.",
      thu2: "Juniper answers with a photo. Anyone can react.",
      fri1: "<b>Friday fork.</b> A quick vote with a playful stake. Ties go to the Trail Guide badge.",
      sat1: "<b>Saturday Campfire.</b> One gentle question. Opt in, choose who sees it, or save it for the postcard.",
      sat2: "Once a line is in, a nudge asks everyone to answer one friend. A reaction counts.",
      sun1: "<b>Sunday postcard.</b> The week's moments in one card: who joined, the photo, the fork, the Campfire lines, voice stamps.",
      w4: "<b>Week 4.</b> The Trailhead predictions come back as then vs. now, plus the once-a-month call nudge.",
    },
  };
  window.VBASE = base;
  const v02 = Object.assign({}, base, {
    label: "v0.2 hi-fi", lofi: false,
    note: "<b>v0.2 · hi-fi.</b> Real art, and the round 2 critique folded in: one card per moment that updates in place, no counts that show who's missing, and Friday's vote now picks where Sunday's postcard happens.",
    oneCard: true,
    trailheadQ: "One guess about the next 4 weeks. Sealed until week 4.",
    trailheadChips: ["Juniper gets a houseplant", "Rowan finally visits", "We actually do a call"], trailheadSkip: "Skip for now", trailheadSub: "Pick one or write your own. Nobody sees it until week 4.",
    bountyByTurn: true, bountyTitle: "Juniper took the Thursday bounty", bountyAsk: "What's in front of you right now?", bountyFallback: "",
    forkScenes: [["postcard-w1-maple.png", "Maple Hollow"], ["postcard-w1-lake.png", "Lantern Lake"]],
    forkQ: "The trail splits. Your pick decides where Sunday's postcard happens.", forkAsub: "to Maple Hollow", forkBsub: "to Lantern Lake", voteFaces: true,
    forkResultA: "Bridge wins. Next stop: Maple Hollow", forkResultB: "Bog wins. Next stop: Lantern Lake", forkResultSub: "Sunday's postcard happens there.",
    campAudienceInline: false, campAudienceLabel: "Who can read it", campFaces: true, campOpen: "The fire's lit. Join when you like.",
    nudgeBanner: true, nudgeText: "Rowan added a line to the fire. A reaction counts.", nudgeHint: "Your turn: tap the fire to react to Rowan", juniperSaves: "",
    pcText: "Week 1 is in. Tap to open.",
  });
  v02.n = Object.assign({}, base.n, {
    kick2: "Friends join on the same card. It turns into the Trailhead card in place, so the chat gets one bubble, not two.",
    thu1: "<b>Thursday bounty.</b> Only Juniper gets the 9 AM nudge, privately. When they answer, their card and photo land together. If they're busy, a 4 PM nudge goes to the others without naming them.",
    fri1: "<b>Friday fork.</b> The vote now matters: it picks Sunday's postcard place. Votes show faces, not counts.",
    sat1: "<b>Saturday Campfire.</b> The card shows who's by the fire, never how many are missing. Privacy options fold away under one line.",
    sat2: "The nudge is a notification now, not another bubble in the chat.",
    sun1: "<b>Sunday postcard.</b> The scene is the place your crew voted for on Friday.",
  });
  const v03 = Object.assign({}, v02, {
    label: "v0.3 usability fixes",
    note: "<b>v0.3 · after the usability pass.</b> Clearer words for sitting out, a trail passport for old postcards, a tap-to-flip hint, and the call nudge follows through.",
    campSkip: "Not tonight", campSkipSub: "Nobody is told. You can still add a voice stamp on Sunday.",
    campPostcardLabel: "OK to put my line on Sunday's postcard",
    flipHint: "Tap to flip", pcFlipLabel: "See the back", pcFlipBack: "See the front",
    passport: true, pickSetsAvatar: true, forkInPlace: true, receiptOk: "Rowan said OK to share this. Most reactions this week.",
    callPlan: "All 3 of you are in. Rowan said Saturday. Want to lock it in?", callPlanLater: "Two of you are in. Saturday came up. No pressure to decide now.", callPlanTitle: "Campfire call",
  });
  v03.n = Object.assign({}, v02.n, {
    sat1: "<b>Saturday Campfire.</b> \"Save it for the postcard\" read like \"put it on the postcard\", so sitting out is now \"Not tonight\", with a line saying nobody is told.",
    sun1: "<b>Sunday postcard.</b> Tap the card to flip it. The trail passport keeps every week's postcard, with what's next instead of empty slots.",
    w4: "<b>Week 4.</b> Then vs. now, and the call nudge now ends with a plan instead of trailing off.",
  });
  const v04 = Object.assign({}, v03, {
    label: "v0.4 voice stamps any day",
    note: "<b>v0.4 · voice stamps any day.</b> Monday to Wednesday stay quiet in the chat, but anyone can leave a short voice stamp from the trail card. They all play on Sunday's postcard. Setup is a one-time step.",
    midweek: true, kickBeat: "Setup (week 1 only)", kickDay: "Sunday",
    micTitle: "Trail mic", micSub: "Leave a short voice stamp. It stays sealed until Sunday's postcard. Nobody is pinged.", micEmpty: "Leave a voice stamp for Sunday",
    micSkipSub: "Skipping is fine. Nobody is told.",
    campSkipSub: "Nobody is told. You can still leave a voice stamp any day.",
  });
  v04.n = Object.assign({}, v03.n, {
    kick1: "<b>Setup, once.</b> You open Stroll Patrol from the iMessage app drawer on a Sunday night. A draft card sits in the text box. This only happens in week 1.",
    mid1: "<b>Monday to Wednesday.</b> No new bubbles. The trail card gets a mic: anyone can leave a voice stamp when the mood strikes, and it plays on Sunday's postcard. The card only shows faces of who left one, never who didn't.",
    sun1: "<b>Sunday postcard.</b> The voice stamps from earlier in the week are waiting on the back, with the day each was left. Play all runs them in a row.",
  });
  const v05 = Object.assign({}, v04, {
    label: "v0.5 deeper through the week",
    note: "<b>v0.5 · deeper through the week.</b> Questions start light on Monday and climb to Saturday's Campfire, which offers three deep questions. Plus your two picks: a way back after skipping Trailhead, and the call nudge lets everyone suggest times.",
    ladder: true,
    micPrompt: "What made you laugh this week?", micEmpty: "Leave a voice stamp for Sunday",
    bountyAsk: "What's in front of you right now? Add one word for how your week's going.", bountyJuniperWord: "one word: crunchy",
    forkDeepQ: "While you're here: what's something you're looking forward to?", forkDeepDraft: "a long hike this weekend", forkDeepRowan: "looking forward to: sleeping in tomorrow. that's it. that's the dream",
    campQ: "Deep woods tonight. Pick one of three questions, answer it for whoever you choose, or sit out.",
    campSheetSub: "Answer for whoever you choose, or sit out. Nobody is told either way.",
    campDeep: ["What's been on your mind lately that you haven't said out loud?", "What's something you're proud of that nobody saw?", "What do you miss about how things used to be?"],
    campDraft: "honestly I miss our Sunday hangs more than I expected",
    rowanLine: "nervous about a big week coming up. everyone else seems to have it figured out",
    rowanReply: "thank you. that actually helps",
    nudgeText: "Rowan shared something by the fire. A reaction counts.",
    receiptLabel: "From the fire", receiptOk: "Rowan said OK to put this on the postcard.",
    thWayBack: true, trailheadSub: "Pick one or write your own. Nobody sees it until week 4. Skipped? You can seal one later from the trail card.",
    thWayBackCard: "You can still seal yours. Tap the card.", thWayBackTitle: "You skipped the Trailhead prediction", thWayBackSub: "Seal one now if you like. It opens on week 4's postcard with everyone else's.",
    callTimes: ["Sat morning", "Sat evening", "Sun afternoon"], callTimesSub: "Pick any that work. The card shows faces, not who's missing.",
    callTimesWaiting: "Waiting on the others' times.", callPlanTitle: "Campfire call", callCalHint: "Tap to add it to your calendar.",
  });
  v05.n = Object.assign({}, v04.n, {
    kick2: "Friends join on the same card, then everyone seals a Trailhead prediction. Skip it, and the trail card offers a way back all week.",
    mid1: "<b>Monday to Wednesday · Easy trail.</b> No new bubbles. The trail card's mic asks something light. Anyone who skipped Trailhead can still seal a prediction here.",
    thu1: "<b>Thursday · Gentle climb.</b> Juniper's photo, plus one word for how their week is going.",
    fri1: "<b>Friday · Uphill.</b> The fork vote, with one optional question underneath: what are you looking forward to?",
    sat1: "<b>Saturday · Deep woods.</b> Campfire offers three deep questions. Each person picks one, chooses who sees it, or sits out without anyone being told.",
    sat2: "The nudge asks everyone to answer one friend. After a deep share, a reaction goes a long way.",
    w4: "<b>Week 4.</b> Then vs. now, and the call nudge asks everyone which times work. The card shows faces per time and names the time that fits most.",
  });
  const v06 = Object.assign({}, v05, {
    label: "v0.6 after the panel",
    note: "<b>v0.6 · after the round 5 panel.</b> The fork vote is one tap again, with the uphill question after it. Campfire's three questions run gentle to deep, with the gentle one picked first. Campfire gets a little deeper each week, and the trail card is clearer when you come back to seal a prediction.",
    uphillAfter: true, deeperWeeks: true, micTitleSkipped: "Your trail card",
    campDeep: ["What's something you're proud of that nobody saw?", "What do you miss about how things used to be?", "What's been on your mind lately that you haven't said out loud?"],
    campDraft: "finally fixed my sleep schedule and nobody noticed",
  });
  v06.n = Object.assign({}, v05.n, {
    fri1: "<b>Friday · Uphill.</b> One tap votes, like before. The result card then asks an optional question.",
    fri2: "The uphill question sits on the result card. Answer it or skip it; your vote already counted.",
    sat1: "<b>Saturday · Deep woods.</b> Three questions from gentle to deep, gentle picked first, so everyone chooses their own depth. Audience and invisible skip as before. Week 1 is the gentlest Campfire; each week goes a little deeper.",
  });
  const v07 = Object.assign({}, v06, {
    label: "v0.7 install step and cats",
    note: "<b>v0.7 · install step and who's who.</b> A friend without the app sees the invite as a bubble with a Get button, installs in one tap, and lands back on the same card with their spot saved. Each person picks their own cat, so no two look alike: you're the orange cat with the bandana, Juniper the black cat with the backpack, Rowan the grey cat with the camera.",
    installStep: true,
    rowanNoApp: "it says get stroll patrol?",
    rowanGotApp: "ok got it, that was one tap",
    pickSub: "Each friend picks their own when they join, so you can always tell who's who.",
    catTags: { 1: "You", 2: "Juniper", 3: "Rowan" },
  });
  v07.n = Object.assign({}, v06.n, {
    kick2: "Friends join on the same card. Rowan doesn't have the app yet: on Rowan's phone the invite shows as a bubble with a Get button. One tap installs it, and the bubble opens straight to the card with Rowan's spot saved, so nobody has to send a second invite." +
      `<div class="peek"><b>On Rowan's phone</b><div class="peekcard"><span>Stroll Patrol</span><p>A friend invited you to a crew. Your spot is saved.</p><button disabled>Get · Free</button></div></div>`,
  });
  window.VERSIONS = { v01: window.buildWeek(base), v02: window.buildWeek(v02), v03: window.buildWeek(v03), v04: window.buildWeek(v04), v05: window.buildWeek(v05), v06: window.buildWeek(v06), v07: window.buildWeek(v07) };
})();
