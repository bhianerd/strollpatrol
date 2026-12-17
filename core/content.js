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

  // The trail deck: 50 collectible cards, each a small thing one friend does for another.
  // Commons come from the weekly pull on Sunday's postcard (one for everyone who joined in that week);
  // rares and legendaries only from the month's guess that came true. The trail draws the card and
  // the friend who gives it (never the winner), the same on every phone. g gives, w gets it.
  // Fields: n number in the binder, r rarity (c common, r rare, l legendary), m "remote" or "in person",
  // i icon, t title, x the card's line. Cards cost little or nothing; the few that cost more are rare
  // or legendary (dinner because Abs asked for it).
  const card = (n, r, m, i, t, x) => ({ n, r, m, i, t, x });
  const R = "remote", P = "in person";
  const CARDS = [
    card(1, "c", R, "🎵", "Song swap", (g, w) => `${g} sends ${w} a song that sounds like their week`),
    card(2, "c", R, "😂", "Meme drop", (g, w) => `${g} sends ${w} the best meme they find this week`),
    card(3, "c", R, "🎙️", "Story memo", (g, w) => `${g} sends ${w} a voice memo with a story they haven't told`),
    card(4, "c", R, "📸", "Photo dump", (g, w) => `${g} sends ${w} five photos from their week`),
    card(5, "c", R, "🐾", "Animal report", (g, w) => `${g} sends ${w} a photo of the nearest animal`),
    card(6, "c", R, "💌", "Compliment", (g, w) => `${g} texts ${w} one honest compliment`),
    card(7, "c", R, "📚", "Book pick", (g, w) => `${g} recommends ${w} a book and says why`),
    card(8, "c", R, "📺", "Show pick", (g, w) => `${g} picks a show for ${w}, with one good reason`),
    card(9, "c", R, "🎧", "Podcast pick", (g, w) => `${g} sends ${w} one podcast episode for a walk`),
    card(10, "c", R, "🍳", "Recipe", (g, w) => `${g} sends ${w} a recipe they'd actually cook`),
    card(11, "c", R, "🌅", "Sky check", (g, w) => `${g} sends ${w} a photo of today's sky`),
    card(12, "c", R, "🧠", "Weird fact", (g, w) => `${g} teaches ${w} one weird fact`),
    card(13, "c", R, "☀️", "Good morning", (g, w) => `${g} sends ${w} a good-morning text one day this week`),
    card(14, "c", R, "🤔", "Would you rather", (g, w) => `${g} asks ${w} a would-you-rather, and ${w} asks one back`),
    card(15, "c", R, "🗺️", "Walk route", (g, w) => `${g} shares a favorite walk with ${w}`),
    card(16, "c", R, "🧩", "Puzzle race", (g, w) => `${g} and ${w} race on the same daily puzzle`),
    card(17, "c", R, "🌱", "Small win", (g, w) => `${g} asks ${w} about one small win this week`),
    card(18, "c", R, "🎬", "Trailer", (g, w) => `${g} sends ${w} a trailer they'd watch together`),
    card(19, "c", R, "🍜", "Best bite", (g, w) => `${g} sends ${w} a photo of their best meal this week`),
    card(20, "c", R, "🎨", "Tiny doodle", (g, w) => `${g} draws ${w} a tiny doodle`),
    card(21, "c", R, "🕰️", "Throwback", (g, w) => `${g} sends ${w} an old photo of the two of them`),
    card(22, "c", R, "🧃", "Snack tip", (g, w) => `${g} tells ${w} about a snack worth trying`),
    card(23, "c", R, "📍", "Spot tip", (g, w) => `${g} tells ${w} about a spot near them worth a visit`),
    card(24, "c", R, "🎮", "Quick game", (g, w) => `${g} plays one quick online game with ${w}`),
    card(25, "c", R, "🙌", "Hype", (g, w) => `${g} hypes ${w} up in the group chat`),
    card(26, "c", R, "🃏", "Inside joke", (g, w) => `${g} brings back an old inside joke for ${w}`),
    card(27, "c", R, "📝", "Thank-you", (g, w) => `${g} writes ${w} a two-line thank-you`),
    card(28, "c", R, "🚶", "Walk and talk", (g, w) => `${g} calls ${w} during a walk this week`),
    card(29, "c", P, "☕", "Coffee", (g, w) => `${g} buys ${w} a coffee next time they meet`),
    card(30, "c", P, "🍫", "Snack share", (g, w) => `${g} brings ${w} a snack next time they meet`),
    card(31, "r", R, "📮", "Postcard", (g, w) => `${g} mails ${w} a handwritten postcard`),
    card(32, "r", R, "🥤", "Coffee delivery", (g, w) => `${g} sends ${w} a coffee by delivery or gift card`),
    card(33, "r", R, "🕹️", "Game night", (g, w) => `${g} hosts an online game night for ${w}`),
    card(34, "r", R, "🍿", "Watch party", (g, w) => `${g} sets up a watch party with ${w}`),
    card(35, "r", R, "🎶", "Playlist", (g, w) => `${g} makes ${w} a playlist`),
    card(36, "r", R, "📞", "Real call", (g, w) => `${g} calls ${w} this week, no rescheduling`),
    card(37, "r", R, "📦", "Snack mail", (g, w) => `${g} mails ${w} a snack`),
    card(38, "r", R, "🎟️", "Movie pick", (g, w) => `${w} picks the next movie, and ${g} watches it too`),
    card(39, "r", R, "🏆", "One argument", (g, w) => `${w} wins one argument with ${g}, no questions asked`),
    card(40, "r", R, "📖", "Book gift", (g, w) => `${g} sends ${w} a book they loved`),
    card(41, "r", R, "🎁", "Mail surprise", (g, w) => `${g} mails ${w} a small surprise`),
    card(42, "r", P, "🍝", "Home cooking", (g, w) => `${g} cooks for ${w} next time`),
    card(43, "r", P, "🗓️", "Planned around you", (g, w) => `${g} plans the next hangout around ${w}'s week`),
    card(44, "r", P, "🧁", "Bake", (g, w) => `${g} bakes ${w} something`),
    card(45, "l", R, "💐", "Care package", (g, w) => `${g} mails ${w} a care package`),
    card(46, "l", R, "🎉", "Party for one", (g, w) => `${g} throws ${w} a video-call party for no reason`),
    card(47, "l", P, "🍽️", "Dinner", (g, w) => `${g} buys ${w} dinner`),
    card(48, "l", P, "🤝", "Big favor", (g, w) => `${g} owes ${w} one favor, and ${w} picks it`),
    card(49, "l", P, "🥾", "Day out", (g, w) => `${g} plans a day out for ${w}`),
    card(50, "l", P, "🏕️", "Next visit", (g, w) => `${w} picks where the next visit happens, and ${g} comes`),
  ];
  // The month's draw: 3 in 4 rare, 1 in 4 legendary. Shown on the card back and in the binder.
  const ODDS = { rare: 75, legendary: 25 };
  const RARITY = { c: "Common", r: "Rare", l: "Legendary" };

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

  const api = { CATS, PLACES, TRAILHEAD, CARDS, ODDS, RARITY, TRAIL_QS, BOUNTY, FORK, CAMPFIRE, CAMPFIRE_LIMIT, NAME_LIMIT };
  root.SP_CONTENT = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
