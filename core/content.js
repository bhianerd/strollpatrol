// Words and places for the real game. Kept apart from the rules so copy changes never touch logic.
// No real people's names or details: Stroll Patrol is for any friend group.
(function (root) {
  const CATS = [
    { id: 1, name: "Orange cat", art: "cat8-1.png" },
    { id: 2, name: "Black cat", art: "cat8-2.png" },
    { id: 3, name: "Grey cat", art: "cat8-3.png" },
    { id: 4, name: "Calico cat", art: "cat8-4.png" },
    { id: 5, name: "Tuxedo cat", art: "cat8-5.png" },
    { id: 6, name: "Cream cat", art: "cat8-6.png" },
    { id: 7, name: "Tabby cat", art: "cat8-7.png" },
    { id: 8, name: "Ginger cat", art: "cat8-8.png" },
  ];

  // Postcard places. `art` is bundled with the app. The fork offers two this crew hasn't visited.
  // Paths are the fork's two ways to a place, shown on Friday's card.
  const PLACES = [
    { id: "whisker-peak", name: "Whisker Peak", art: "postcard-whisker-peak.png", path: "Switchback Stairs" },
    { id: "lantern-lake", name: "Lantern Lake", art: "postcard-lantern-lake.png", path: "Knee-Deep Bog" },
    { id: "maple-hollow", name: "Maple Hollow", art: "postcard-maple-hollow.png", path: "Sketchy Bridge" },
    { id: "cactus-mesa", name: "Cactus Mesa", art: "postcard-cactus-mesa.png", path: "Dusty Shortcut" },
    { id: "mossy-falls", name: "Mossy Falls", art: "postcard-mossy-falls.png", path: "Slippery Stones" },
    { id: "pinecone-ridge", name: "Pinecone Ridge", art: "postcard-pinecone-ridge.png", path: "Root Staircase" },
    { id: "sunflower-meadow", name: "Sunflower Meadow", art: "postcard-sunflower-meadow.png", path: "Tall Grass Tunnel" },
    { id: "snowdrift-pass", name: "Snowdrift Pass", art: "postcard-snowdrift-pass.png", path: "Icy Ledge" },
    { id: "mushroom-grove", name: "Mushroom Grove", art: "postcard-mushroom-grove.png", path: "Toadstool Hop" },
    { id: "blossom-orchard", name: "Blossom Orchard", art: "postcard-blossom-orchard.png", path: "Petal Path" },
    { id: "driftwood-cove", name: "Driftwood Cove", art: "postcard-driftwood-cove.png", path: "Tide Pool Detour" },
    { id: "lighthouse-point", name: "Lighthouse Point", art: "postcard-lighthouse-point.png", path: "Creaky Boardwalk" },
  ];

  const TRAILHEAD = {
    q: "One guess about the next 4 weeks. Sealed until week 4.",
    // The ask for any month: the whole month ahead, or only the rest of it for a guess sealed late.
    ask: (fresh, reveal) => `One guess about ${fresh ? "the next 4 weeks" : "the rest of this month"}. Sealed until week ${reveal}.`,
    // No tappable sample guesses: friends read them as the only choices (Abs, Dec 17). One example in
    // plain words under the ask, then the box takes any guess.
    eg: "For example: someone will finally win at pickleball.",
    limit: 120,
  };

  // Prize cards: a guess the crew says came true wins one, drawn by the trail (the same on every phone).
  // g is the friend who gives it (picked by the trail, never the winner), w the winner. Small, everyday
  // things friends do for each other; one dinner because Abs asked for it, nothing bigger than that.
  const PRIZES = [
    (g, w) => `${g} buys ${w} a coffee`,
    (g, w) => `${g} buys ${w} dinner`,
    (g, w) => `${g} owes ${w} one favor, and ${w} picks it`,
    (g, w) => `${g} plans the next hangout around ${w}'s week`,
    (g, w) => `${g} makes ${w} a playlist`,
    (g, w) => `${g} calls ${w} this week, no rescheduling`,
    (g, w) => `${g} cooks for ${w} next time`,
    (g, w) => `${g} mails ${w} a snack`,
    (g, w) => `${w} picks the next movie, and ${g} watches it too`,
    (g, w) => `${w} wins one argument with ${g}, no questions asked`,
  ];

  // Monday to Wednesday: one light question on the trail card, a different one each week.
  const TRAIL_QS = [
    "What made you laugh this week?",
    "What's the best thing you ate lately?",
    "What song is stuck in your head?",
    "What's one small thing that went right today?",
  ];

  const BOUNTY = {
    title: "Thursday bounty",
    ask: "What's in front of you right now? Snap it, and add one word for how your week's going.",
    limit: 24,
  };

  const FORK = {
    title: "Friday fork",
    q: "The trail splits. Your pick decides where Sunday's postcard happens.",
    uphill: "While you're here: what's something you're looking forward to?",
    limit: 140,
  };

  // Saturday: three questions from gentle to deep. Each week's set goes a little deeper.
  const CAMPFIRE = [
    ["What's a quiet win from this week?", "What's something you're proud of that nobody saw?", "What do you miss about how things used to be?"],
    ["What's something you're looking forward to this month?", "What's been taking up most of your head lately?", "What's something you wish you'd said to someone?"],
    ["What's a habit you're trying to keep?", "What's something you're still figuring out?", "What's been on your mind lately that you haven't said out loud?"],
    ["What's changed for you since the first postcard?", "What's something hard you got through recently?", "What do you want this crew to know about you right now?"],
  ];
  const CAMPFIRE_LIMIT = 280;
  const NAME_LIMIT = 16;

  const api = { CATS, PLACES, TRAILHEAD, PRIZES, TRAIL_QS, BOUNTY, FORK, CAMPFIRE, CAMPFIRE_LIMIT, NAME_LIMIT };
  root.SP_CONTENT = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
