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

  // The month's guesses (the Trailhead prediction): one short guess about each friend in the chat,
  // sealed until the month's last postcard. Any of them can be skipped.
  const TRAILHEAD = {
    q: "One guess about each friend for the next 4 weeks. Sealed until week 4.",
    // The ask for any month: the whole month ahead, or only the rest of it for guesses sealed late.
    ask: (fresh, reveal) => `One guess about each friend for ${fresh ? "the next 4 weeks" : "the rest of this month"}. Sealed until week ${reveal}.`,
    // No tappable sample guesses: friends read them as the only choices (Abs, Dec 17). One example in
    // plain words under the ask, then each box takes any guess.
    eg: "For example: Rowan will finally win at pickleball.",
    limit: 80,
  };

  // The trail deck: 50 collectible cards, each something one friend owes another.
  // Commons come from the weekly pull on Sunday's postcard (one for everyone who joined in that week);
  // rares and legendaries only from a guess that came true, and then the friend the guess was about
  // owes it ("Rowan owes you a coffee"). The trail draws the card the same on every phone.
  // Fields: n number in the binder, r rarity (c common, r rare, l legendary), m "remote" or "in person",
  // i icon, t title, o what's owed. Cards cost little or nothing; the few that cost more are rare or
  // legendary (dinner because Abs asked for it).
  // Each card's joke line, printed under its scene. Short, silly, about the cats and the capybara ranger.
  const JOKES = {
    1: "The orange cat skipped every song but this one. Now it's on loop.",
    2: "Tux saw the meme. Tux has not recovered.",
    3: "The capybara swears this story is new. The capybara says that a lot.",
    4: "Five photos. Three are of the same rock. All of them are great.",
    5: "Nearest animal located. It was a capybara. It's always a capybara.",
    6: "Compliments are free on the trail. Take-backs cost a fish.",
    7: "Blue read one page and fell asleep. Highly recommends it.",
    8: "Orange cat stands by this show. White cat has questions.",
    9: "Episode 214 of a podcast about sticks. The brown cat is hooked.",
    10: "The orange cat followed the recipe exactly. Mostly. Some of it.",
    11: "Same sky as yesterday. Different cat. Still counts.",
    12: "Capybaras can sleep in water. This is true. Blue is shook.",
    13: "The white cat set an alarm for this. Then slept through it.",
    14: "One horse-sized cat or a hundred cat-sized horses? No dodging.",
    15: "The brown cat drew the map. The pin is mostly right.",
    16: "Calico swears the puzzle was broken. Tux is already gloating.",
    17: "One small sprout. One very proud cat. Big week.",
    18: "Popcorn's ready. The white cat has already seen the ending.",
    19: "Siamese rated these noodles eleven out of ten. The scale goes to ten.",
    20: "Calico calls it abstract. It's a capybara. Probably.",
    21: "Found in the cabin drawer. Nobody remembers that haircut.",
    22: "Ranger Biscuit only recommends snacks it has personally tested. Twice.",
    23: "Blue found a great spot. Blue is not telling the pigeons.",
    24: "Loser picks the next game. The white cat has picked six in a row.",
    25: "The orange cat has been told to use an inside voice. This is the inside voice.",
    26: "The capybara still laughs at this one. Nobody else remembers why.",
    27: "Two lines. Calico wrote four drafts.",
    28: "The brown cat walks and talks. Mostly talks. Some walking.",
    29: "Ranger Biscuit has guarded this latte for three days. It's cold now.",
    30: "Split evenly, as agreed. Tux is counting crumbs.",
    31: "Hand-delivered by the trail's slowest mail carrier. Worth the wait.",
    32: "Ranger Biscuit drove it over personally. The lid is mostly on.",
    33: "Black cat set up the game. Siamese is still reading the rules.",
    34: "One movie, one couch, one capybara who talks through the good parts.",
    35: "Track one is a cat purring for four minutes. It slaps.",
    36: "Blue answered on the first ring. Nobody is more surprised than Blue.",
    37: "The box said fragile. The orange cat said snack.",
    38: "The capybara picked it. Two hours, subtitled, about a goose. No complaining.",
    39: "The capybara has ruled. Nobody argues with the capybara.",
    40: "Blue wrapped the book. Blue also wrapped the cat. Accidents happen.",
    41: "Calico checks the mailbox nine times a day now. Just in case.",
    42: "Siamese cooked. Tux brought plates. The pan is still soaking.",
    43: "The calendar's clear. The capybara cleared it personally.",
    44: "Baked from scratch, cooled on the windowsill, guarded by a cat.",
    45: "Packed with care, two flowers, one snack and a note that says hi.",
    46: "No reason. Party hats are mandatory. Calico brought the balloons.",
    47: "Reservation for the whole patrol. Fish is on the house.",
    48: "One big favor. The capybara is already regretting the boxes.",
    49: "Packed lunch, trail map, snacks for the snacks. Leave at dawn.",
    50: "Tent's up, bags are packed. The winner just has to pick the place.",
  };
  const DARE_JOKES = {
    1: "The trail demands a ballad. The owls have asked you to stop.",
    2: "The group has picked. The group has chosen violence.",
    3: "Ranger Biscuit only accepts puns that make the owls groan.",
    4: "The crew is thirsty. The crew is watching your wallet.",
    5: "Read it like a nature documentary. The capybara will narrate the ending.",
    6: "The group picked the face. The face is not flattering.",
    7: "Fifteen seconds of pure hype. The capybara will be judging.",
    8: "One each, no repeats, no 'you're nice'. Ranger Biscuit checks.",
    9: "Four lines. It doesn't have to rhyme. It really should rhyme.",
    10: "One episode. No phone. The capybara is sitting right next to you.",
    11: "Every call this week, the whole room will know. Good luck.",
    12: "The group picks the outfit. You wear it with pride.",
    13: "The group picked something sour. Review it like a food critic.",
    14: "Five seconds. Full effort. Ranger Biscuit gives no partial credit.",
    15: "Say it out loud. The capybara already knew.",
  };
  const card = (n, r, m, i, t, o) => ({ n, r, m, i, t, o, j: JOKES[n] || "" });
  const R = "remote", P = "in person";
  // The card's line: who owes whom what. "You" for the phone's own player.
  const owes = (g, w, o) => `${g} ${g === "You" ? "owe" : "owes"} ${w} ${o}`;
  const CARDS = [
    card(1, "c", R, "🎵", "Song swap", "a song that sounds like their week"),
    card(2, "c", R, "😂", "Meme drop", "the best meme they find this week"),
    card(3, "c", R, "🎙️", "Story memo", "a voice memo with a story they've never told"),
    card(4, "c", R, "📸", "Photo dump", "five photos from their week, boring ones included"),
    card(5, "c", R, "🐾", "Animal report", "a photo of the nearest animal, right now"),
    card(6, "c", R, "💌", "Compliment", "one honest compliment, no take-backs"),
    card(7, "c", R, "📚", "Book pick", "a book pick with a one-line pitch"),
    card(8, "c", R, "📺", "Show pick", "a show pick, and they have to defend it"),
    card(9, "c", R, "🎧", "Podcast pick", "one podcast episode for a walk"),
    card(10, "c", R, "🍳", "Recipe", "a recipe they'd actually cook"),
    card(11, "c", R, "🌅", "Sky check", "a photo of today's sky"),
    card(12, "c", R, "🧠", "Weird fact", "one weird fact, and it has to be true"),
    card(13, "c", R, "☀️", "Good morning", "a good-morning text one day this week"),
    card(14, "c", R, "🤔", "Would you rather", "an answer to any would-you-rather, no dodging"),
    card(15, "c", R, "🗺️", "Walk route", "their favorite walk, with a map pin"),
    card(16, "c", R, "🧩", "Puzzle race", "a rematch on today's daily puzzle"),
    card(17, "c", R, "🌱", "Small win", "a full report on one small win this week"),
    card(18, "c", R, "🎬", "Trailer", "a trailer for a movie to watch together"),
    card(19, "c", R, "🍜", "Best bite", "a photo of their best meal this week"),
    card(20, "c", R, "🎨", "Tiny doodle", "a tiny doodle, signed"),
    card(21, "c", R, "🕰️", "Throwback", "an old photo of the two of them together"),
    card(22, "c", R, "🧃", "Snack tip", "one snack tip worth trying"),
    card(23, "c", R, "📍", "Spot tip", "a spot near them worth a visit"),
    card(24, "c", R, "🎮", "Quick game", "one quick online game, and the loser picks the next"),
    card(25, "c", R, "🙌", "Hype", "a hype message in the group chat"),
    card(26, "c", R, "🃏", "Inside joke", "the comeback of an old inside joke"),
    card(27, "c", R, "📝", "Thank-you", "a two-line thank-you note"),
    card(28, "c", R, "🚶", "Walk and talk", "a call on their next walk"),
    card(29, "c", P, "☕", "Coffee", "a coffee next time they meet"),
    card(30, "c", P, "🍫", "Snack share", "a snack next time they meet"),
    card(31, "r", R, "📮", "Postcard", "a handwritten postcard in the mail"),
    card(32, "r", R, "🥤", "Coffee delivery", "a coffee by delivery or gift card"),
    card(33, "r", R, "🕹️", "Game night", "an online game night, any game they like"),
    card(34, "r", R, "🍿", "Watch party", "a watch party for a movie of their choice"),
    card(35, "r", R, "🎶", "Playlist", "a playlist made just for them"),
    card(36, "r", R, "📞", "Real call", "a real call this week, no rescheduling"),
    card(37, "r", R, "📦", "Snack mail", "a snack in the mail"),
    card(38, "r", R, "🎟️", "Movie pick", "watching any movie they pick, no complaining"),
    card(39, "r", R, "🏆", "One argument", "one argument, conceded, no questions asked"),
    card(40, "r", R, "📖", "Book gift", "a copy of a book they loved"),
    card(41, "r", R, "🎁", "Mail surprise", "a small surprise in the mail"),
    card(42, "r", P, "🍝", "Home cooking", "a home-cooked meal next time"),
    card(43, "r", P, "🗓️", "Planned around you", "the next hangout, planned around their week"),
    card(44, "r", P, "🧁", "Bake", "something baked by hand"),
    card(45, "l", R, "💐", "Care package", "a care package in the mail"),
    card(46, "l", R, "🎉", "Party for one", "a video-call party for no reason"),
    card(47, "l", P, "🍽️", "Dinner", "dinner"),
    card(48, "l", P, "🤝", "Big favor", "one big favor, any time"),
    card(49, "l", P, "🥾", "Day out", "a whole day out, planned start to finish"),
    card(50, "l", P, "🏕️", "Next visit", "the next visit, wherever the winner picks"),
  ];
  // Dares: silly, never mean. Once a month, someone who sealed guesses and saw none come true draws
  // one dare (anyone with a right guess draws none), and can swap it for another once. Not in the binder.
  const dare = (n, i, t, x) => ({ n, i, t, x, j: DARE_JOKES[n] || "" });
  const DARES = [
    dare(1, "🎤", "Karaoke memo", "Send a voice memo singing a song the group picks"),
    dare(2, "🖼️", "Profile pick", "Use a profile picture the group picks for a day"),
    dare(3, "🥁", "Pun drop", "Text the group a terrible pun with a straight face"),
    dare(4, "☕", "Coffee's on you", "Pay for the next coffee when the crew meets"),
    dare(5, "🎭", "Dramatic reading", "Read the chat's last five texts aloud in a voice memo, dramatically"),
    dare(6, "🤳", "Face pick", "Send a selfie making a face the group picks"),
    dare(7, "📣", "Hype video", "Record a 15-second hype video for whoever guessed best"),
    dare(8, "💐", "Compliment round", "Send each friend one compliment, no repeats"),
    dare(9, "📜", "Poem", "Write the crew a four-line poem about this month"),
    dare(10, "📺", "Their show", "Watch one episode of a show the group picks"),
    dare(11, "🔔", "Ringtone", "Use a ringtone the group picks for a week"),
    dare(12, "🧦", "Outfit pick", "Wear something the group picks on your next call or hangout"),
    dare(13, "🍋", "Taste test", "Try a food the group picks and send a voice review"),
    dare(14, "💃", "Dance move", "Send a five-second video of your best dance move"),
    dare(15, "🙋", "Wrong about", "Admit one harmless thing you were wrong about this month"),
  ];
  // The month's draw: 3 in 4 rare, 1 in 4 legendary. Shown on the card back and in the binder.
  const ODDS = { rare: 75, legendary: 25 };
  // A legendary prize has this chance in 100 of coming as its alternate picture (starred in the binder).
  const ALT_ODDS = 15;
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

  const api = { CATS, PLACES, TRAILHEAD, CARDS, DARES, ALT_ODDS, owes, ODDS, RARITY, TRAIL_QS, BOUNTY, FORK, CAMPFIRE, CAMPFIRE_LIMIT, NAME_LIMIT };
  root.SP_CONTENT = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
