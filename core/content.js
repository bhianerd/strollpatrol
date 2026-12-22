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
    6: "The left sock took all the credit.",
    7: "Blue read one page and fell asleep. Highly recommends it.",
    8: "Orange cat stands by this show. White cat has questions.",
    9: "Episode 214 of a podcast about sticks. The brown cat is hooked.",
    10: "The orange cat followed the recipe exactly. Mostly. Some of it.",
    11: "Same sky as yesterday. Different cat. Still counts.",
    12: "Capybaras can sleep in water. This is true. Blue is shook.",
    13: "The white cat set an alarm for this. Then slept through it.",
    14: "The ranger has seen enough.",
    15: "The brown cat drew the map. The pin is mostly right.",
    16: "Calico swears the puzzle was broken. Tux is already gloating.",
    17: "Even the cactus packed an umbrella.",
    18: "Popcorn's ready. The white cat has already seen the ending.",
    19: "Siamese rated these noodles eleven out of ten. The scale goes to ten.",
    20: "Calico calls it abstract. It's a capybara. Probably.",
    21: "Found in the cabin drawer. Nobody remembers that haircut.",
    22: "Ranger Biscuit only recommends snacks it has personally tested. Twice.",
    23: "Blue found a great spot. Blue is not telling the pigeons.",
    24: "Loser picks the next game. The white cat has picked six in a row.",
    25: "The orange cat has been told to use an inside voice. This is the inside voice.",
    26: "The trail loops back to the sender.",
    27: "The puddle has requested everything in writing.",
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
    39: "The buddy system is legally binding in squirrel court.",
    40: "Blue wrapped the book. Blue also wrapped the cat. Accidents happen.",
    41: "Calico checks the mailbox nine times a day now. Just in case.",
    42: "Siamese cooked. Tux brought plates. The pan is still soaking.",
    43: "The clipboard has changed paws.",
    44: "Baked from scratch, cooled on the windowsill, guarded by a cat.",
    45: "Packed with care, two flowers, one snack and a note that says hi.",
    46: "No reason. Party hats are mandatory. Calico brought the balloons.",
    47: "Reservation for the whole patrol. Fish is on the house.",
    48: "The bucket is mostly full of snacks.",
    49: "Packed lunch, trail map, snacks for the snacks. Leave at dawn.",
    50: "The tent is six feet from the fridge. True wilderness.",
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
  const card = (n, r, m, i, t, o, kind, reply) => ({ n, r, m, i, t, o, kind, reply, j: JOKES[n] || "" });
  const R = "remote", P = "in person";
  // The card's line: who owes whom what. "You" for the phone's own player.
  const owes = (g, w, o) => `${g} ${g === "You" ? "owe" : "owes"} ${w} ${o}`;
  const CARDS = [
    card(1, "c", R, "🎵", "Song swap", "a trail anthem sung entirely in meows", "Mischief"),
    card(2, "c", R, "😂", "Meme drop", "a meme starring the last hill we climbed", "Mischief"),
    card(3, "c", R, "🎙️", "Story memo", "a voice note from a squirrel filing a noise complaint", "Mischief"),
    card(4, "c", R, "📸", "Photo dump", "five dramatic photos of the same rock", "Mischief"),
    card(5, "c", R, "🐾", "Animal report", "a wildlife report narrated by the animal", "Mischief"),
    card(6, "c", R, "💌", "Sock speech", "a victory speech thanking both socks by name", "Mischief"),
    card(7, "c", R, "📚", "Book pick", "a book pick with a voice note reading page one", "Favor"),
    card(8, "c", R, "📺", "Show pick", "a video date to watch a pilot and rewrite the ending", "Long distance"),
    card(9, "c", R, "🎧", "Podcast pick", "a podcast walk with a half-time call to argue about it", "Long distance"),
    card(10, "c", R, "🍳", "Recipe", "a cook-along using one ingredient from each of us", "Make plans"),
    card(11, "c", R, "🌅", "Sky check", "a weather report in the voice of a disgruntled cloud", "Mischief"),
    card(12, "c", R, "🧠", "Weird fact", "two fake trail facts and one real one to guess", "Mischief"),
    card(13, "c", R, "☀️", "Good morning", "a wake-up call with a custom bird noise", "Favor"),
    card(14, "c", R, "🤔", "Trail veto", "a veto on one dare", "Counter", "I’m sitting this dare out. Send a new one if you like."),
    card(15, "c", R, "🗺️", "Walk route", "a mapped walk with a bathroom and a pastry stop", "Favor"),
    card(16, "c", R, "🧩", "Puzzle race", "a timed puzzle duel on a call, loser sings the outro", "Long distance"),
    card(17, "c", R, "🌱", "Rain check", "a new date for one outing", "Counter", "We’re moving this outing. I’ll send two new dates tonight."),
    card(18, "c", R, "🎬", "Trailer", "a movie trailer voice-over for the walk to the fridge", "Mischief"),
    card(19, "c", R, "🍜", "Best bite", "a food review of a single bite, live from the trail", "Mischief"),
    card(20, "c", R, "🎨", "Tiny doodle", "a sketch of our crew as bugs in hiking boots", "Mischief"),
    card(21, "c", P, "🕰️", "Throwback", "a walk to recreate an old photo, poses and all", "Make plans"),
    card(22, "c", R, "🧃", "Snack tip", "a snack pick for my next hike under three bucks", "Favor"),
    card(23, "c", R, "📍", "Spot tip", "a pin for a shady bench and directions to get there", "Favor"),
    card(24, "c", R, "🎮", "Quick game", "a video scavenger hunt for three things shaped like feet", "Long distance"),
    card(25, "c", R, "🙌", "Hype", "a stadium chant for my next hundred steps", "Mischief"),
    card(26, "c", R, "🃏", "Switchback", "a turn doing the dare they sent", "Counter", "That dare is yours now. Show me how it’s done."),
    card(27, "c", R, "📝", "Puddle apology", "a formal apology to the last puddle they stepped in", "Mischief"),
    card(28, "c", R, "🚶", "Walk and talk", "a call from our separate walks until we both see dogs", "Long distance"),
    card(29, "c", P, "☕", "Coffee", "a coffee stop on our next morning walk", "Favor"),
    card(30, "c", P, "🍫", "Snack share", "first pick from the trail mix, including the chocolate", "Favor"),
    card(31, "r", R, "📮", "Postcard", "a postcard with a hand-drawn map to a secret spot", "Favor"),
    card(32, "r", P, "🥤", "Coffee delivery", "a morning coffee delivery on our next trip together", "Favor"),
    card(33, "r", R, "🕹️", "Game night", "a co-op game night with one hand each off the controls", "Long distance"),
    card(34, "r", R, "🍿", "Watch party", "a terrible hiking movie online with live commentary", "Long distance"),
    card(35, "r", P, "🎶", "Playlist", "a sunset walk with a playlist we build one song each", "Make plans"),
    card(36, "r", R, "📞", "Real call", "a dinner call with matching menus in two kitchens", "Make plans"),
    card(37, "r", R, "📦", "Snack mail", "a mailed mystery snack with three clues", "Favor"),
    card(38, "r", P, "🎟️", "Movie pick", "an outdoor movie night with blankets and popcorn", "Make plans"),
    card(39, "r", R, "🏆", "Buddy system", "a partner for a solo challenge", "Counter", "If I’m doing this challenge, you’re coming with me."),
    card(40, "r", P, "📖", "Book gift", "a bookstore hunt to pick each other a book by cover", "Make plans"),
    card(41, "r", P, "🎁", "Mail surprise", "a ten-minute gift hunt together with a five-dollar cap", "Make plans"),
    card(42, "r", P, "🍝", "Home cooking", "a picnic where we secretly pack each other’s lunches", "Make plans"),
    card(43, "r", R, "🗓️", "Trail boss", "a chance to swap who plans the outing", "Counter", "Same day, same budget. We’re swapping who plans it."),
    card(44, "r", P, "🧁", "Bake", "a bake-off with one shared recipe and no measuring cups", "Make plans"),
    card(45, "l", R, "💐", "Care package", "a package swap and a live unboxing over video", "Make plans"),
    card(46, "l", R, "🎉", "Party for one", "a tiny video awards night with homemade trophies", "Make plans"),
    card(47, "l", P, "🍽️", "Dinner", "a food crawl where we order for each other at each stop", "Make plans"),
    card(48, "l", P, "🤝", "Bucket list", "a day tackling one bucket list item together", "Make plans"),
    card(49, "l", P, "🥾", "Day out", "a mystery day hike with only the packing list revealed", "Make plans"),
    card(50, "l", P, "🏕️", "Campout", "a backyard campout with a tent and ghost stories", "Make plans"),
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
  const ORIGINAL_QS = [
    "What made you laugh this week?",
    "What's the best thing you ate lately?",
    "What song is stuck in your head?",
    "What's one small thing that went right today?",
  ];

  // Keep indices stable. Saved answers refer to these questions by number.
  const TRAIL_QS = [
    "Who’s free for a walk this week, and when?",
    "What did someone here say that still makes you laugh?",
    "You have $5 to surprise the group. What are you bringing?",
    "What do you need a second opinion on today?",
    "Which song should we all play on our next walk?",
    "What’s a place you’d take us that we’d never find alone?",
    "Who’s up for a ten-minute call while we both do dishes?",
    "What should we put on our group’s ridiculous coat of arms?",
    "Which old photo of us deserves a reenactment?",
    "What small win should we celebrate with you this week?",
    "What’s your vote for our next midnight snack run?",
    "Who here would talk us out of a parking ticket, and how?",
    "What can you teach one of us in five minutes?",
    "What’s a movie you’d stay up late to watch with us?",
    "What’s the last thing you saw that made you think of someone here?",
    "What’s the best time to catch you for a coffee this week?",
    "We’re starting a band. What’s your job besides playing music?",
    "What’s a decision we can take off your plate today?",
    "Which two snacks should we put head-to-head in a taste test?",
    "What’s one thing we used to do that you’d bring back?",
    "Where should we go for a day trip with no planning?",
    "What everyday task would you like company for?",
    "Who here could you recognize by their laugh alone?",
    "What’s your idea for a group chat name that lasts a week?",
    "What local food do you wish you could ship to us tonight?",
    "What’s a game we could play together on a call?",
    "What’s the funniest wrong turn we’ve ever taken?",
    "Which friend’s hobby would you try if they came along?",
    "What should we do together the next time it rains?",
    "What’s something we can ask you about on Friday?",
    "You’re packing our picnic. What’s the first thing in the bag?",
    "What’s one thing you’d like someone here to show you how to do?",
    "Which song would play as our crew enters a room?",
    "What’s a story you want someone here to tell again?",
    "If we met for breakfast tomorrow, where would we go?",
    "What’s a chore you’d happily swap with someone here?",
    "Which terrible movie would you defend at our movie night?",
    "What’s a weird thing you spotted that we should look out for too?",
    "What should we each photograph on our next walk?",
    "Who wants a lunch break call, and what time works?",
    "What’s one cheap thing we could do together this weekend?",
    "Which of us would befriend a ghost, and what would they name it?",
    "What’s a recipe we could all try from our own kitchens?",
    "Which of our inside jokes needs explaining to a new friend?",
    "What’s something you’d like a little cheering on for?",
    "What’s the best bench in your neighborhood for a long chat?",
    "What would you put in a care package for someone here?",
    "What’s a hill you’d happily argue about over dinner?",
    "What’s a free event you’d take us to this month?",
    "What’s a tiny tradition we could start on Sundays?",
    "We’re opening a food truck. What’s our one menu item?",
    "What’s the last recommendation from this group that you loved?",
    "Who’s up for a sunset walk, in person or on the phone?",
    "What should we all try drawing from memory in 30 seconds?",
    "Which day this week could use a funny voice note from us?",
    "What’s a place from your childhood you’d show us first?",
    "What’s the most chaotic thing we’ve ever tried to organize?",
    "What’s one question you’ve always wanted to ask the group?",
    "Which two toppings should we risk on our next pizza?",
    "What’s a skill we could all be beginners at together?",
    "What’s your pick for a group outing that takes under an hour?",
    "Who in this chat would you trust to cut your hair, and why?",
    "What should we put in a time capsule to open next year?",
    "What’s a book you’d lend someone here, and to whom?",
    "What’s the next thing on your calendar we should remember?",
    "Where should we go to find the best fries in town?",
    "What would you dare us to wear to a video call?",
    "What’s an errand we could turn into a hangout?",
    "Which memory of us would make a great sitcom episode?",
    "What’s a podcast episode we could listen to and debate?",
    "What’s one night this month you’d save for the group?",
    "Who here deserves a made-up award, and what’s it called?",
    "What’s a food from home you’d love to cook for us?",
    "What’s the most useful favor someone here ever did for you?",
    "Pick a color for a photo hunt. What should we try to find?",
    "Which landmark should we meet at for a mystery walk?",
    "What’s something you’d like us to talk you into trying?",
    "What should be the first event at our backyard Olympics?",
    "Which of our old plans deserves a second attempt?",
    "What’s the first stop on your ideal virtual tour for us?",
    "What’s a tiny challenge we can all finish by Sunday?",
    "If we swapped playlists, whose would you grab first?",
    "What’s the funniest thing we could put on matching shirts?",
    "Which part of your day would be better with a quick call?",
    "What’s one item you could lend someone here this week?",
    "Where would you take us for dessert after a bad day?",
    "What’s a two-minute talent you could show us on video?",
    "What was your first impression of someone here that changed?",
    "What’s a practical problem we can help you solve this week?",
    "What’s your pick for a double feature we could stream together?",
    "What should we hunt for on a thrift shop trip?",
    "What’s one phrase you picked up from someone in this chat?",
    "Which two of us should team up for trivia, and why?",
    "What’s a local spot we should visit before it closes?",
    "What would you name a group holiday, and how do we celebrate?",
    "What’s a weird snack you’d bring to a long-distance taste test?",
    "What good news are you hoping we’ll ask about next week?",
    "Which song should we ruin together at karaoke?",
    "What’s something we can do together without leaving the house?",
    "What’s a plan you’d actually say yes to if someone asked today?",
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

  const api = { CATS, PLACES, TRAILHEAD, CARDS, DARES, ALT_ODDS, owes, ODDS, RARITY, ORIGINAL_QS, TRAIL_QS, BOUNTY, FORK, CAMPFIRE, CAMPFIRE_LIMIT, NAME_LIMIT };
  root.SP_CONTENT = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
