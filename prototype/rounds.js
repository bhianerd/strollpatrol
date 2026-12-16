// The decisions log shown on "How we got here". One entry per round.
(function () {
  const stars = (n) => "★".repeat(Math.floor(n)) + (n % 1 ? "½" : "") + "☆".repeat(5 - Math.ceil(n));
  const table = (head, rows) => `<table><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
  window.ROUNDS = [
    { title: "3. Round 1 · v0.1 low-fi wireframe", body: `
<p>A grey-box version of the week, built straight from the vision doc, to test the flow before any art. Play it with the <b>v0.1 low-fi</b> button.</p>
<p><b>Carried in from the sticker review</b> (Gemini and ChatGPT, earlier tonight): never show an empty slot for someone who didn't join, keep cat silhouettes distinct at small sizes, and tie each postcard's place to what the crew did.</p>` },
    { title: "4. Round 2 · Critique of v0.1", body: `
<p>I ran a simulated panel on v0.1, with each persona playing the week. I also posted the same brief to Gemini, ChatGPT and Muse on your crosswalk. They answer the next time you open them, so their notes go into the next round.</p>
${table(["Persona", "Stars", "What they said"], [
      ["Juniper, busy, back-to-back meetings", stars(3), "Seven app bubbles in one week. On Wednesday it asked me two things before I knew what it was."],
      ["Rowan, quieter", stars(3), "\"1 of 3 by the fire\" and \"Juniper is saving one\" feel like a roll call. I'd skip Campfire just to avoid being counted."],
      ["The host, eager", stars(4), "The postcard is the best bit. The fork vote doesn't change anything, so why vote?"],
      ["A friend without the app yet", stars(2), "I tap join and land in the App Store with no warning."],
    ])}
<p><b>Average: 3.0.</b></p>
<h3>What changed for v0.2, and why</h3>
${table(["Change", "Why"], [
      ["Invite and Trailhead are one card that updates in place", "Cut chat clutter: iMessage lets an app update its own bubble, so a moment is one bubble, not three."],
      ["Trailhead gets 3 tap-to-pick guesses and a Skip", "Day one asked too much of busy friends."],
      ["Only Juniper gets the Thursday nudge. Their card and photo land together", "\"Juniper, you're up\" plus \"if Juniper is busy\" in the group chat put them on the spot."],
      ["Friday's vote picks Sunday's postcard place, shown as pictures", "Gives the vote a stake, and ties the place to the crew (both AIs asked for this)."],
      ["Votes and the Campfire show faces of who joined, never counts", "\"1 of 3\" points at whoever is missing."],
      ["No line announcing who sat out", "Sitting out should be invisible."],
      ["Who-can-read options fold under one line", "The shy persona found the full form scary."],
      ["The reply nudge is a notification, not a bubble", "Fewer bubbles in the chat."],
    ])}` },
    { title: "5. Round 3 · Usability pass on v0.2", body: `
<p>Each persona tried eight tasks on the hi-fi build.</p>
${table(["Task", "Result"], [
      ["Join and pick a cat", "<span class='tag open'>struggle</span> Worked, but the cat you picked didn't become your face in the chat."],
      ["Seal a prediction", "<span class='tag fix'>pass</span> The guesses helped. Skip has no way back yet."],
      ["React to Juniper's photo", "<span class='tag fix'>pass</span>"],
      ["Vote on the fork", "<span class='tag fix'>pass</span> Pictures made the stake clear. The result as a second bubble felt extra."],
      ["Sit out the Campfire quietly", "<span class='tag new'>fail</span> 2 of 4 read \"Save it for the postcard\" as \"put my line on the postcard\"."],
      ["Open the postcard, add a voice stamp", "<span class='tag open'>struggle</span> The flip button sits below the picture and was missed."],
      ["Find last week's postcard", "<span class='tag new'>fail</span> There was nowhere to find it."],
      ["Answer the call nudge", "<span class='tag open'>struggle</span> Everyone said I'm in, then nothing happened."],
    ])}
<p>Also found: the postcard showed Rowan's Campfire line without saying they'd OK'd it. <b>Average: 3.5</b> (Juniper 4, Rowan 3, host 5, friend without the app 2).</p>
<h3>What changed for v0.3, and why</h3>
${table(["Change", "Why"], [
      ["\"Save it for the postcard\" is now \"Not tonight\", with \"Nobody is told\" under it", "The old words meant the opposite to half the panel."],
      ["The cat you pick becomes your face in the chat", "Picking should pay off right away."],
      ["Fork result replaces the vote card", "One bubble per moment."],
      ["Tap the postcard picture to flip it, with a hint", "The button was missed."],
      ["Trail passport on the postcard", "A home for old postcards. It shows what's next, not empty slots."],
      ["The call nudge ends with a plan", "\"I'm in\" ×3 should lead somewhere."],
      ["The postcard says Rowan OK'd sharing their line", "Make consent visible where the line is shown."],
    ])}
<p><b>v0.3 re-walk: 3.75</b> (Juniper 4, Rowan 4, host 5, friend without the app 2). The low score is the app install step, which only a real build can test.</p>` },
    { title: "6. Round 4 · v0.4 voice stamps any day", body: `
<p>Your question: what happens Monday to Wednesday, and where do voice memos fit? The earlier AI rounds had cut a daily Monday to Wednesday beat, so these days stay quiet in the chat. v0.4 gives them one optional thing to do instead.</p>
${table(["Change", "Why"], [
  ["The trail card gets a Trail mic. Anyone can leave a short voice stamp any day", "Gives the quiet days something to do without adding bubbles."],
  ["Stamps stay sealed and all play on Sunday's postcard, with the day each was left", "Sunday gets a little reveal, and voice feels closer than text."],
  ["The card shows faces of who left a stamp, never who didn't", "Same rule as the Campfire: no roll call."],
  ["Setup is labeled as a one-time week 1 step, on a Sunday night", "It looked like a regular Wednesday stop."],
])}
<p class="fine">Not yet tested with the panel. Worth asking Juniper and Rowan: would you leave a stamp on a Tuesday?</p>` },
    { title: "7. Round 5 · v0.5 deeper through the week", body: `
<p>Your picks: a way back after skipping, suggesting a call time, and questions that get deeper through the week. Each day now carries a small depth tag, from Easy trail on Sunday to Deep woods at Saturday's Campfire.</p>
${table(["Change", "Why"], [
  ["Depth tags: Easy trail, Gentle climb, Uphill, Deep woods", "The week builds toward one real question instead of jumping straight in."],
  ["Friday's fork adds an optional uphill question", "A small step up before Saturday."],
  ["Campfire offers three deeper questions to choose from", "Each person picks how deep to go."],
  ["Skipped Trailhead? Seal a prediction later from the trail card", "Missing Sunday no longer locks someone out of the week."],
  ["After saying I'm in to a call, pick times that work. The card shows the best slot with faces", "Turns a yes into a plan without anyone chasing."],
  ["Who sees each answer and the invisible skip stay as they were", "Deeper questions need more safety, not less."],
])}
<p><b>Simulated panel:</b> busy friend 3.5, quiet friend 4, organiser 4.5. Busy friend: the Friday vote now takes two steps. Quiet friend: the Campfire list starts with the heaviest question.</p>
<p class="fine">Brief posted to Gemini, ChatGPT and Muse on your crosswalk. No answers yet.</p>` },
    { title: "8. Round 6 · v0.6 after the panel", body: `
${table(["Panel note", "Fix"], [
  ["The Friday vote takes two steps now", "Voting is one tap again. The uphill question sits on the result card, optional."],
  ["The Campfire list starts heavy", "Questions run gentle to deep, with the gentle one picked first."],
  ["Will it get heavy fast?", "The passport says each week's Campfire goes a little deeper, so week 1 stays light."],
  ["Coming back to seal a prediction felt like a recording screen", "That sheet is titled Your trail card when you come back to seal."],
])}
<p><b>Simulated panel:</b> busy friend 4, quiet friend 4.5, organiser 4.5.</p>` },
    { title: "9. Round 7 · v0.7 install step and who's who", body: `
<p>You asked me to take the open list and decide. Two decisions:</p>
${table(["Decision", "Why"], [
  ["A friend without the app sees the invite as a bubble with a Get button. One tap installs it and opens the same card, spot saved", "Nobody has to send a second invite, and nobody is marked as missing while they install."],
  ["Each person picks their own cat when they join, and a cat can only be taken once", "With 8 cats and up to 4 friends, you can always tell who's who at a glance."],
  ["You're the orange cat with the bandana, Juniper the black cat with the backpack, Rowan the grey cat with the camera", "Rowan's camera fits the Thursday photo bounty. Easy to swap: each friend picks their own in the real game."],
])}
<p><b>Simulated panel:</b> busy friend 4, quiet friend 4.5, organiser 4.5. Busy friend liked that installing didn't need a second message. Still open: whether Rowan would really install an app for a group chat game. That's a question for Rowan.</p>` },
  ];
  window.ROUNDS_TAIL = `
<h2>10. Open for you</h2>
<div class="box"><ul>
<li><b>Next fixes.</b> The ones on this list are done. The next real test is Juniper and Rowan playing a week.</li>
<li><b>Gemini, ChatGPT and Muse.</b> The round 5 brief is waiting for them on your crosswalk. Their notes go into the next round.</li>
<li><b>Real iPhone build.</b> See section 11 for where the TestFlight build stands.</li>
</ul>
<p class="fine">The panel is simulated. It's good at catching confusing words and missing steps. Whether it's fun is a question for Juniper and Rowan once you're ready.</p></div>
<h2>11. The iPhone build</h2>
${table(["Decision", "Why"], [
  ["Wrap this same week in an Expo app with a WebView", "The week is already tested here, so the app plays exactly what you see on this page. A native iMessage app comes after Juniper and Rowan say the loop is fun."],
  ["Everything bundled into the app, no server", "Works offline, nothing to host, and nothing can send a real message."],
  ["Full-screen chat on the phone, with the day chips and Next along the bottom", "No fake phone frame inside a real phone."],
  ["Built on Expo's cloud, not in Xcode", "Your MacBook Air stays free."],
  ["Version 0.7.0, build 1, bundle id com.abhikamboji.strollpatrol", "Matches this round. Patch notes are ready for TestFlight's What to Test."],
  ["TestFlight for you only", "No testers, groups or invites."],
])}
<div class="box"><p><b>Ready:</b> version 0.7.0, build 1. It builds and bundles cleanly, with its icon, patch notes and a git tag. <b>Left for you:</b> download the app file from the chat and paste one line into Terminal, then sign in with your Apple ID. Expo builds it in the cloud and sends it to TestFlight for you only. I can't type in Terminal on your Mac, so that one line is yours.</p></div>`;
})();
