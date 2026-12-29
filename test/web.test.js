// Plays the real app's screens (web/) in jsdom through the playground: three pretend friends on one
// phone, kickoff on a Sunday, through a whole week and on to the week-4 reveal.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const WEB = path.join(__dirname, "..", "web");

function pageHtml() {
  return fs.readFileSync(path.join(WEB, "index.html"), "utf8").replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, f) => `<script>${fs.readFileSync(path.join(WEB, f), "utf8")}</script>`);
}

function boot() {
  const sent = [], errors = [], shown = new Set();
  const dom = new JSDOM(pageHtml(), {
    runScripts: "dangerously",
    url: "https://stroll.test/",
    beforeParse(w) {
      Object.assign(w, { CompressionStream, DecompressionStream, Response, Blob, TextEncoder, TextDecoder });
      w.SP_NO_AUTOPLAY = true;
      w.addEventListener("error", (e) => errors.push(e.message));
    },
  });
  const w = dom.window, d = w.document; W = w;
  w.console.error = (...a) => errors.push(a.join(" "));
  // Record every picture the page ever shows.
  new w.MutationObserver(() => d.querySelectorAll("img").forEach((i) => shown.add(i.getAttribute("src")))).observe(d.body, { childList: true, subtree: true });
  return { w, d, sent, errors, shown };
}

// The postcard's Send (or "Postcard sent.") sits in the bar pinned to the bottom of the sheet, as the
// last thing on the postcard, so it shows without scrolling however long the back gets.
function sendBarHolds(d, label) {
  const pc = d.querySelector("section.pc");
  assert.ok(pc, "no postcard on screen");
  const bar = pc.lastElementChild;
  assert.ok(bar && bar.classList.contains("sendbar"), "the send bar is the postcard's last part");
  assert.strictEqual(bar.textContent.trim(), label);
  assert.strictEqual(d.querySelectorAll(".sendbar").length, 1);
}

// Waits a moment, then for any opening or send the page is still working on (compression is async,
// and a busy machine can take longer than the moment).
let W = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tick = async () => { await sleep(15); if (W && W.SP_APP && W.SP_APP._settled) { await W.SP_APP._settled(); await sleep(0); } };
const text = (d) => d.getElementById("app").textContent;
async function click(d, label) {
  const b = [...d.querySelectorAll("button")].find((x) => x.textContent.trim() === label || x.getAttribute("aria-label") === label);
  assert.ok(b, `no button "${label}" in: ${text(d).slice(0, 200)}`);
  assert.ok(!b.disabled, `button "${label}" is disabled`);
  b.click(); await tick();
}
async function type(w, el, value) { el.value = value; el.dispatchEvent(new w.Event("input")); await tick(); }
// Pulls on a postcard: your own pack (or its four cards) plus the friends' cards in the row.
const pullsShown = (d) => d.querySelectorAll(".deal-row .pcard").length + d.querySelectorAll(".pbrow .pack-open, .pbrow .four").length;
async function seat(t, i) { await click(t.d, t.w.SP_PLAY.SEATS[i].label); }
async function nextDay(t, n = 1) { for (let k = 0; k < n; k++) await click(t.d, "Next day ›"); }
const lastSend = (t) => t.w.SP_PLAY._p.log[0];

// The box for a guess about one friend ("About Sam").
const box = (d, friend) => { const f = [...d.querySelectorAll(".guessfld")].find((l) => l.firstChild.textContent === `About ${friend}`); assert.ok(f, `no guess box about ${friend}`); return f.querySelector("textarea"); };
// guesses: { friend's name: guess }. Whoever starts the trail has nobody to guess about yet.
async function join(t, i, catName, name, guesses) {
  await seat(t, i);
  await click(t.d, catName);
  await type(t.w, t.d.querySelector("input[type=text]"), name);
  assert.ok(!t.d.querySelector(".guessfld"), "no predictions in setup");
  await click(t.d, i === 0 ? "Send invite to this chat" : "Join & notify the chat");
  const g = Object.entries(guesses || {});
  if (!g.length) return;
  await click(t.d, t.d.querySelector(".sealopen").textContent);
  assert.match(t.d.querySelector(".eg").textContent, /^For example: /);
  for (const [friend, text] of g) await type(t.w, box(t.d, friend), text);
  await click(t.d, "Seal them");
}
// A button inside the reveal's section about one friend ("About Sam", "About you").
async function clickIn(d, about, label) {
  const sec = [...d.querySelectorAll(".about")].find((x) => x.querySelector(".abouthd").textContent === about);
  assert.ok(sec, `no reveal section ${about}`);
  const b = [...sec.querySelectorAll("button")].find((x) => x.textContent.trim() === label);
  assert.ok(b, `no button "${label}" under ${about}`);
  b.click(); await tick();
}

test("a crew of three plays a whole week, then the week-4 reveal", async () => {
  const t = boot();
  const sends = [];
  const host = t.w.SP_HOST;
  t.w.SP_HOST = (m) => { if (m.type === "send") sends.push(m); host(m); };
  await t.w.SP_PLAY.start({ today: "2026-12-13" }); // a Sunday kickoff
  await tick();

  // Start and join
  assert.match(text(t.d), /Start a trail/);
  await join(t, 0, "Orange cat", "Sam");
  assert.match(lastSend(t), /Stroll Patrol · Sam is on the trail/);
  await seat(t, 1);
  assert.ok(t.d.querySelector('[aria-label="Orange cat"]').disabled, "a taken cat can't be picked");
  await join(t, 1, "Black cat", "Lee", {});
  // Kit guesses about each friend already on the trail; a box can stay empty.
  await join(t, 2, "Grey cat", "Kit", { Sam: "Sam visits someone" });
  assert.match(sends.findLast((x) => x.bubble.key.endsWith(".trailhead")).bubble.sub, /Sam, Lee and Kit are on the trail/);
  assert.match(text(t.d), /trail opens tomorrow/);

  // Monday: the trail card
  await nextDay(t);
  await seat(t, 0);
  await type(t.w, t.d.querySelector("input[type=text]"), "pancakes");
  await click(t.d, "Check in");
  // Sam started the trail before anyone joined, so Sam's guesses come now.
  await click(t.d, "Make your guesses about Lee and Kit");
  await type(t.w, box(t.d, "Lee"), "We actually do a call");
  await click(t.d, "Seal them");
  await seat(t, 1);
  assert.match(text(t.d), /Sam: pancakes/);
  assert.match(text(t.d), /Make your guesses about Sam and Kit/, "skipped guesses can be sealed later");

  // Thursday: bounty
  await nextDay(t, 3);
  await seat(t, 0);
  assert.match(text(t.d), /Thursday bounty/);
  await click(t.d, "📷 Add a photo");
  assert.match(t.w.SP_PLAY._p.log[0], /added a photo/);
  await type(t.w, t.d.querySelectorAll("input[type=text]")[0], "busy");
  await click(t.d, "Send");
  assert.match(lastSend(t), /Thursday bounty · Sam found something/);

  // Friday: fork, two to one
  await nextDay(t);
  const placeNames = () => [...t.d.querySelectorAll(".vote b")].map((b) => b.textContent);
  await seat(t, 0); const [a, b] = placeNames();
  await click(t.d, a);
  await type(t.w, t.d.querySelector(".card input"), "my sister's visit");
  await click(t.d, "Add it");
  await seat(t, 1); await click(t.d, b);
  await seat(t, 2); await click(t.d, a);
  assert.match(lastSend(t), new RegExp(`${a} or ${b}\\? · Sam, Lee and Kit picked a way`));

  // Saturday: campfire. Sam shares, Lee keeps it private, Kit sits out.
  await nextDay(t);
  await seat(t, 0);
  assert.ok(!t.d.querySelector("section textarea"), "no question is preselected");
  await click(t.d, t.d.querySelectorAll(".depth")[0].textContent);
  await type(t.w, t.d.querySelector("textarea"), "Finished the bookshelf");
  await click(t.d, "Add to the fire");
  await seat(t, 1);
  await click(t.d, t.d.querySelectorAll(".depth")[2].textContent);
  await type(t.w, t.d.querySelector("textarea"), "PRIVATE LINE");
  assert.equal(t.d.querySelector('.seg [aria-checked="true"]').textContent, "Swap it", "vulnerable answers are in the swap unless you keep them");
  await click(t.d, "Keep it");
  await click(t.d, "Add to the fire");
  await seat(t, 2);
  assert.match(text(t.d), /Sam and Lee sat by the fire/);
  assert.doesNotMatch(text(t.d), /PRIVATE LINE|Finished the bookshelf/, "campfire answers stay hidden until Sunday");

  // Sunday: the postcard
  await nextDay(t);
  const pc = text(t.d);
  assert.match(pc, new RegExp(`Postcard from ${a}`));
  assert.match(pc, /Finished the bookshelf/);
  assert.doesNotMatch(pc, /PRIVATE LINE/, "an answer not OK'd for the postcard stays off it");
  assert.match(pc, /Sam: busy/);
  assert.doesNotMatch(pc, /We actually do a call/, "guesses stay sealed before week 4");
  sendBarHolds(t.d, "Send the postcard to the chat");
  await click(t.d, "Send the postcard to the chat");
  assert.match(lastSend(t), new RegExp(`Postcard from ${a} · Week 1`));
  sendBarHolds(t.d, "Postcard sent.");
  // The scene has no cats of its own: the crew's three cats are drawn on it, in the page and the bubble.
  const shown = [...t.d.querySelectorAll(".scene .crewcats img")].map((i) => i.getAttribute("src"));
  assert.equal(shown.length, 3);
  assert.equal(new Set(shown).size, 3, "each friend's own cat, once");
  const pcSend = sends[sends.length - 1].bubble;
  assert.equal(pcSend.cats.length, 3);
  assert.deepEqual(pcSend.cats.map((c) => "art/" + c).sort(), shown.slice().sort());
  assert.ok(sends.slice(0, -1).every((s) => Boolean(s.bubble.cats) === s.bubble.key.endsWith(".trailhead")), "only invites and postcards carry the crew");

  // The weekly pull: everyone who stamped this week opens four common cards on the postcard and keeps one.
  // Kit is looking: Kit's own pack to open, and the two friends' pulls face down until they pick.
  assert.match(text(t.d), /This week's pulls/);
  assert.equal(t.d.querySelectorAll(".deal-row .pcard.waiting").length, 2);
  assert.deepEqual([...t.d.querySelectorAll(".deal-row .who")].map((x) => x.textContent), ["Sam is picking", "Lee is picking"]);
  await click(t.d, "Open your pack");
  const four = [...t.d.querySelectorAll(".four-grid .four-pick")];
  assert.equal(four.length, 4);
  const names = four.map((b) => b.querySelector(".plate b").textContent);
  assert.equal(new Set(names).size, 4, "four different cards");
  four.forEach((b) => { assert.ok(b.querySelector(".pcard").classList.contains("r-c")); assert.ok(b.querySelector(".pill").textContent); });
  assert.ok(t.d.querySelector(".four .primary").disabled, "nothing to keep until a card is tapped");
  // Leaving and coming back shows the same four.
  await click(t.d, "📒 Your binder · 0/100"); // the pull isn't in the binder until it's kept
  await click(t.d, "← Back to today");
  assert.deepEqual([...t.d.querySelectorAll(".four-grid .plate b")].map((b) => b.textContent), names);
  t.d.querySelectorAll(".four-grid .four-pick")[2].click(); await tick();
  await click(t.d, `Keep ${names[2]}`);
  assert.ok(!t.d.querySelector(".four"), "one pick");
  const pulled = [...t.d.querySelectorAll(".deal-row .pcard")];
  assert.equal(pulled.length, 3);
  const kitsCard = pulled.find((c) => c.querySelector(".who").textContent === "For Kit").querySelector(".plate b").textContent;
  assert.equal(kitsCard, names[2]);
  // The binder (Kit is looking): Kit's cards, then all 100 slots, the rest a "?" with its rarity.
  await click(t.d, "📒 Your binder · 1/100");
  assert.match(text(t.d), /Your binder/);
  assert.match(text(t.d), /1 of 100 cards · Common 1\/60 · Rare 0\/28 · Legendary 0\/12/);
  assert.equal(t.d.querySelectorAll(".binder .slot").length, 1, "your own cards first");
  await click(t.d, "Show all 100");
  assert.equal(t.d.querySelectorAll(".binder .slot").length, 100);
  assert.equal(t.d.querySelectorAll(".binder .slot.have").length, 1);
  assert.equal(t.d.querySelector(".binder .slot.have .nm").textContent, kitsCard);
  t.d.querySelector(".binder .slot.have").click(); await tick();
  assert.match(text(t.d), /You've won this once\./);
  const play = t.d.querySelector(".binder .pick .primary");
  assert.ok(play);
  play.click(); await tick();
  assert.match(text(t.d), /1 left/);
  await click(t.d, "Mark played");
  assert.match(text(t.d), /0 left/);
  assert.equal(t.d.querySelector(".binder .pick .primary"), null);
  await click(t.d, "Undo play");
  assert.match(text(t.d), /1 left/);
  await click(t.d, "← Back to today");
  assert.match(text(t.d), new RegExp(`Postcard from ${a}`));

  // Week 4 Sunday: guesses unsealed
  await nextDay(t, 21);
  assert.match(text(t.d), /Week 4 · reveal/);
  assert.match(text(t.d), /About Sam.*You: Sam visits someone/, "Kit is looking: Kit's own guess reads as yours");
  assert.match(text(t.d), /About Lee.*Sam: We actually do a call/);
  assert.match(text(t.d), /Suggest a call in the chat/);
  sendBarHolds(t.d, "Send the postcard to the chat"); // the longest postcard, with the reveal on it

  // Nobody is ever counted as missing
  const all = sends.map((s) => s.bubble.caption + " " + s.bubble.sub).join("\n") + text(t.d);
  assert.doesNotMatch(all, /\b\d+ of \d+\b|didn't|missing|left out|hasn't/i);
  // Every link fits in one bubble, and every bubble has a beat key
  sends.forEach((s) => { assert.ok(s.token.length <= 4500); assert.match(s.bubble.key, /^\w+\.\d+\.\w+$/); });
  assert.deepStrictEqual(t.errors, []);

  // Every picture the page showed is bundled with the app
  assert.ok(t.shown.size > 10);
  t.shown.forEach((src) => assert.ok(fs.existsSync(path.join(WEB, src)), `missing art: ${src}`));
});

test("the postcard's send bar sticks to the bottom of the screen", () => {
  const css = fs.readFileSync(path.join(WEB, "style.css"), "utf8");
  const rule = (css.match(/\.sendbar\{([^}]*)\}/) || [])[1] || "";
  assert.match(rule, /position:sticky/);
  assert.match(rule, /bottom:0/);
  assert.match(rule, /background:var\(--cream\)/, "opaque, so the recap scrolls under it");
  assert.match(rule, /safe-area-inset-bottom/, "clear of the home indicator");
  // Nothing above it may clip it: no overflow on the page's own wrappers.
  assert.doesNotMatch(css, /(html|body|#app|\.pc)[^{]*\{[^}]*overflow:(hidden|auto|scroll)/);
});

test("every picture the game names is bundled in web/art", () => {
  const C = require("../core/content.js");
  const named = [...C.CATS.map((c) => c.art), ...C.PLACES.map((p) => p.art)];
  const app = fs.readFileSync(path.join(WEB, "app.js"), "utf8");
  (app.match(/[\w-]+\.png/g) || []).forEach((f) => named.push(f));
  named.forEach((f) => assert.ok(fs.existsSync(path.join(WEB, "art", f)), `missing web/art/${f}`));
});

test("friends' names show as plain text, never as HTML", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: "2026-12-13" }); await tick();
  await join(t, 0, "Orange cat", "<b>x</b>");
  await seat(t, 1);
  assert.match(text(t.d), /<b>x<\/b> is already here/);
  assert.strictEqual([...t.d.querySelectorAll("#app b")].some((b) => b.textContent === "x"), false);
});

test("opening a bubble from another phone merges with this phone's copy", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: "2026-12-13" }); await tick();
  await join(t, 0, "Orange cat", "Sam");
  await join(t, 1, "Black cat", "Lee", {});
  await nextDay(t);
  await seat(t, 0);
  await type(t.w, t.d.querySelector("input[type=text]"), "one");
  await click(t.d, "Check in");
  // Lee opens the newest bubble; Lee's phone still holds its own older copy.
  const P = t.w.SP_PLAY._p;
  const newest = P.chat;
  await t.w.SP_APP.load({ token: newest, saved: P.saved.seat0002, me: "seat0002", today: "2026-12-14" });
  const st = t.w.SP_APP._state.st;
  assert.strictEqual(st.p.seat0001.w[1].m, "one");
  assert.strictEqual(st.p.seat0002.n, "Lee");
  assert.strictEqual(t.w.SP_APP.view(), "trail");
});

test("a missed day stays open until Sunday's postcard (catch-up)", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: "2026-12-13" }); // a Sunday kickoff
  await tick();
  await join(t, 0, "Orange cat", "Sam");
  await join(t, 1, "Black cat", "Mo");
  await nextDay(t, 4); // Thursday
  await seat(t, 0);
  await type(t.w, t.d.querySelector("input[placeholder='One word for your week']"), "pinecone");
  await click(t.d, "Send");
  await nextDay(t); // Friday: Mo missed Thursday's bounty, and Monday's check-in
  await seat(t, 1);
  assert.match(text(t.d), /Missed a day this week\?/);
  assert.match(text(t.d), /Monday icebreaker/);
  await click(t.d, "Thursday bounty");
  assert.match(text(t.d), /← Back to today/);
  await type(t.w, t.d.querySelector("input[placeholder='One word for your week']"), "coffee");
  await click(t.d, "Send");
  assert.match(text(t.d), /Your photo goes in the chat|Your bounty is in/);
  await click(t.d, "← Back to today");
  assert.match(text(t.d), /Friday fork/);
  assert.doesNotMatch(text(t.d), /Thursday bounty/); // done now, so no longer offered
  await nextDay(t); // Saturday: Mo also skipped Friday's vote
  await seat(t, 1);
  await click(t.d, "Friday vote");
  t.d.querySelectorAll("#app .vote button")[1].click(); await tick();
  await nextDay(t); // Sunday
  await seat(t, 0);
  assert.match(text(t.d), /Mo: coffee \(late\)/, "a caught-up answer is marked late on the postcard");
  assert.doesNotMatch(text(t.d), /Sam: pinecone \(late\)/);
  assert.doesNotMatch(text(t.d), /Missed a day this week\?.*Thursday bounty/); // Sam did Thursday
  assert.equal(pullsShown(t.d), 2, "the late stamp still counts for Mo's weekly pull");

  // Looking back: every day so far, each friend's answers, late ones marked.
  await click(t.d, "🗓 Look back at past days");
  assert.match(text(t.d), /Past days/);
  const day = (label) => [...t.d.querySelectorAll(".pday")].find((x) => x.querySelector(".pdh b").textContent === label);
  assert.match(day("Photo bounty").textContent, /Sam: pinecone/);
  assert.match(day("Photo bounty").textContent, /Mo: coffee.*late/);
  assert.ok(day("Photo bounty").querySelector(".late"), "the late tag shows in the look-back");
  assert.match(day("Fork in the trail").textContent, /Mo: picked/);
  assert.match(day("Postcard").textContent, /Postcard from/);
  await click(t.d, "← Back to today");
  // A week later the look-back still has week 1, even though the bubbles only carry two weeks.
  await nextDay(t, 8); // week 3's Monday
  await seat(t, 1);
  await type(t.w, t.d.querySelector("input[type=text]"), "rain");
  await click(t.d, "Check in");
  await seat(t, 0);
  await click(t.d, "🗓 Look back at past days");
  assert.deepEqual([...t.d.querySelectorAll(".pwh b")].map((x) => x.textContent), ["Week 3", "Week 2", "Week 1"]);
  assert.match(text(t.d), /Mo: rain/);
  assert.match(text(t.d), /Sam: pinecone/);
  assert.deepStrictEqual(t.errors, []);
});

test("the trail mic says what it does, with a hint the first time", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: "2026-12-13" });
  await tick();
  await join(t, 0, "Orange cat", "Sam");
  await nextDay(t);
  await seat(t, 0);
  assert.match(text(t.d), /Leave a voice stamp\. Your crew hears it on Sunday's postcard\./);
  assert.match(t.d.querySelector(".michint").textContent, /stays sealed until Sunday/);
  await click(t.d, "Got it");
  assert.ok(!t.d.querySelector(".michint"), "the hint goes away");
  await nextDay(t);
  await seat(t, 0);
  assert.ok(!t.d.querySelector(".michint"), "and stays away");
  await nextDay(t, 5); // Sunday
  await seat(t, 0);
  assert.match(text(t.d), /Leave a voice stamp on this postcard\. Your crew hears it when they open it\./);
});

test("nothing is offered as missed before its day has passed", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: "2026-12-13" });
  await tick();
  await join(t, 0, "Orange cat", "Sam");
  await nextDay(t, 2); // Tuesday
  await seat(t, 0);
  assert.match(text(t.d), /Monday icebreaker/);
  assert.doesNotMatch(text(t.d), /Tuesday story|Wednesday plans/);
  await click(t.d, "Monday icebreaker");
  await type(t.w, t.d.querySelector("input[type=text]"), "potatoes");
  await click(t.d, "Check in");
  await click(t.d, "← Back to today");
  assert.match(text(t.d), /First steps/);
  await type(t.w, t.d.querySelector("input[type=text]"), "school trip");
  await click(t.d, "Check in");
  await nextDay(t);
  await seat(t, 0);
  assert.match(text(t.d), /Into the woods/);
  await type(t.w, t.d.querySelector("input[type=text]"), "coffee on Friday");
  await click(t.d, "Check in");
  const row = t.w.SP_APP._state.st.p.seat0001.w[1];
  assert.deepEqual([row.m, row.j, row.t], ["potatoes", "school trip", "coffee on Friday"]);
  assert.ok(row.l.includes("m"));
  await nextDay(t, 5); // the next Monday: last week's missed days are closed
  await seat(t, 0);
  assert.doesNotMatch(text(t.d), /Missed a day this week\?/);
});

test("the month's guesses stay open: one about each friend, a late joiner, cards owed, dares, and month 2", async () => {
  const t = boot();
  const sends = [];
  const host = t.w.SP_HOST;
  t.w.SP_HOST = (m) => { if (m.type === "send") sends.push(m); host(m); };
  await t.w.SP_PLAY.start({ today: "2026-12-13" }); // a Sunday kickoff
  await tick();
  await join(t, 0, "Orange cat", "Sam");
  await join(t, 1, "Black cat", "Lee", { Sam: "Sam actually does a call" });

  // Week 3 Thursday: Kit joins late. Joining lands on today’s activity. Guesses are optional afterwards.
  await nextDay(t, 18);
  await seat(t, 2);
  await click(t.d, "Grey cat");
  await type(t.w, t.d.querySelector("input[type=text]"), "Kit");
  assert.ok(!t.d.querySelector(".guessfld"));
  await click(t.d, "Join & notify the chat");
  assert.match(text(t.d), /Thursday bounty/);
  await click(t.d, "Make your guesses about Sam and Lee");
  assert.match(text(t.d), /One guess about each friend for the rest of this month\. Sealed until week 4\./);
  assert.deepEqual([...t.d.querySelectorAll(".guessfld")].map((l) => l.firstChild.textContent), ["About Sam", "About Lee"]);
  await type(t.w, box(t.d, "Sam"), "Sam visits someone");
  await click(t.d, "Seal them");
  assert.match(text(t.d), /Sealed\. Nobody else sees it until week 4\./);
  assert.match(text(t.d), /Add a guess about Lee/, "the friend left out can still get a guess");
  const sealBubble = sends[sends.length - 1].bubble;
  assert.strictEqual(sealBubble.caption, "Guesses got sealed");
  assert.strictEqual(sealBubble.sub, "Sealed until week 4");
  assert.match(sealBubble.key, /\.3\.seal$/, "its own bubble, so the day's card keeps its caption");

  // Week 4 Saturday, the day before the reveal: Lee can add a guess about Kit, who joined after Lee.
  await nextDay(t, 9);
  await seat(t, 1);
  assert.match(text(t.d), /Campfire/);
  await click(t.d, "Add a guess about Kit");
  assert.ok(!t.d.querySelector(".card.seal .chips"), "no tappable sample guesses: they read as the only choices");
  assert.equal(t.d.querySelector(".card.seal .eg").textContent, require("../core/content.js").TRAILHEAD.eg, "one example in plain words instead");
  await type(t.w, box(t.d, "Kit"), "Kit picks up a new hobby");
  await click(t.d, "Seal them");
  await seat(t, 0);
  await click(t.d, "Make your guesses about Lee and Kit");
  await type(t.w, box(t.d, "Lee"), "Lee finally wins at chess");
  await click(t.d, "Seal them");

  // Your own sealed guesses stay in view, so nobody forgets them before the reveal, and only you see them.
  await seat(t, 2);
  assert.equal(t.d.querySelector(".yourguess p").textContent, "About Sam: Sam visits someone");
  assert.match(text(t.d), /Only you can see this until week 4\./);
  await seat(t, 1);
  assert.deepEqual([...t.d.querySelectorAll(".yourguess p:not(.fine)")].map((p) => p.textContent), ["About Sam: Sam actually does a call", "About Kit: Kit picks up a new hobby"]);
  assert.doesNotMatch(text(t.d), /Sam visits someone|Lee finally wins at chess/, "friends' guesses stay sealed");

  // Week 4 Sunday: the guesses unseal person by person, and month 2's guesses open.
  await nextDay(t);
  await seat(t, 0);
  assert.match(text(t.d), /Week 4 · reveal/);
  assert.deepEqual([...t.d.querySelectorAll(".about .abouthd")].map((x) => x.textContent), ["About you", "About Lee", "About Kit"]);
  for (const g of ["About you.*Lee: Sam actually does a call.*Kit: Sam visits someone", "About Lee.*You: Lee finally wins at chess", "About Kit.*Lee: Kit picks up a new hobby"]) assert.match(text(t.d), new RegExp(g));
  assert.match(text(t.d), /Seal guesses for weeks 5 to 8/);
  sendBarHolds(t.d, "Send the postcard to the chat");
  // Before anyone says a guess came true, everyone who guessed has a dare.
  assert.equal(t.d.querySelectorAll(".dares .pcard.dare").length, 3);

  // Sam says Lee's guess about Sam came true: Sam owes Lee a card, and the chat hears about it.
  assert.ok(!t.d.querySelector(".prize"), "no prize card until someone says a guess came true");
  assert.doesNotMatch(text(t.d), /Sam's guess came true/, "nobody vouches for their own guess");
  await clickIn(t.d, "About you", "Lee's guess came true");
  assert.equal(t.d.querySelector(".prize .who").textContent, "Lee is picking", "Lee picks one of four");
  assert.match(text(t.d), /Came true, says You/);
  const said = sends[sends.length - 1].bubble;
  assert.equal(said.caption, "Lee's guess came true");
  assert.match(said.sub, /^Lee opens four (rare|legendary) cards Sam owes them$/);
  assert.deepEqual([...t.d.querySelectorAll(".dares .who")].map((x) => x.textContent), ["For You", "For Kit"], "a right guess cancels the dare");
  // Sam swaps the dare once.
  const before = t.d.querySelector(".dares .pcard .plate b").textContent;
  await click(t.d, "Swap my dare (once)");
  assert.notEqual(t.d.querySelector(".dares .pcard .plate b").textContent, before);
  assert.ok(![...t.d.querySelectorAll("button")].some((b) => b.textContent === "Swap my dare (once)"), "only once");
  assert.equal(sends[sends.length - 1].bubble.caption, "Sam swapped their dare");
  await seat(t, 1);
  t.d.querySelector(".prize .pack-open").click(); await tick();
  assert.equal(t.d.querySelectorAll(".prize .four-pick").length, 4);
  t.d.querySelectorAll(".prize .four-pick")[1].click(); await tick();
  t.d.querySelector(".prize .four .primary").click(); await tick();
  const line = t.d.querySelector(".prize .owe").textContent;
  assert.match(line, /^Sam owes you /, "the kept card says who owes whom");
  const owed = line.replace(/^Sam owes you /, "");
  assert.ok(owed);
  await click(t.d, "Send the postcard to the chat"); // the pick goes out with Lee's next message
  await seat(t, 0);

  // Week 6 Wednesday: Kit still sees what's owed, and seals month 2's guesses; week 8 reveals only month 2's.
  await nextDay(t, 17);
  await seat(t, 2);
  assert.match(text(t.d), new RegExp("Owed from weeks 1 to 4.*Sam owes Lee " + owed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), "the card stays up the month after");
  assert.match(text(t.d), /Dare You: /, "Kit sees their own dare the month after");
  await click(t.d, "Seal guesses for weeks 5 to 8");
  assert.match(text(t.d), /One guess about each friend for the rest of this month\. Sealed until week 8\./);
  await type(t.w, box(t.d, "Sam"), "Sam finally bakes bread");
  await click(t.d, "Seal them");
  await seat(t, 0);
  assert.match(text(t.d), /Seal guesses for weeks 5 to 8/, "Sam hasn't sealed month 2 yet");
  await nextDay(t, 11); // week 8 Sunday
  assert.match(text(t.d), /Week 8 · reveal/);
  assert.match(text(t.d), /About you.*Kit: Sam finally bakes bread/);
  assert.doesNotMatch(text(t.d), /Sam actually does a call/, "month 1's guesses don't come back");
  assert.match(text(t.d), /Seal guesses for weeks 9 to 12/);

  const all = sends.map((s) => s.bubble.caption + " " + s.bubble.sub).join("\n") + text(t.d);
  assert.doesNotMatch(all, /\b\d+ of \d+\b|didn't|missing|left out|hasn't/i);
  sends.forEach((s) => { assert.ok(s.token.length <= 4500); assert.match(s.bubble.key, /^\w+\.\d+\.\w+$/); });
  assert.deepStrictEqual(t.errors, []);
});

test("a Thursday kickoff has that day's bounty on the trailhead, with a catch-up, the postcard and the look-back", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: "2026-12-17" }); // a Thursday kickoff
  await tick();
  await join(t, 0, "Orange cat", "Sam");
  await join(t, 1, "Black cat", "Mo", {});
  await seat(t, 0);
  assert.match(text(t.d), /Thursday bounty/);
  assert.ok(t.d.querySelector(".firstbounty"), "the first-day bounty is on the trailhead");
  assert.ok(t.d.querySelector("section.kickoff > .firstbounty:not(details *)"), "the first-day bounty is on the main screen");
  await type(t.w, t.d.querySelector(".firstbounty input[placeholder='One word for your week']"), "acorn");
  await click(t.d, "Send my bounty");
  assert.match(lastSend(t), /Thursday bounty · Sam found something on day one/);
  assert.match(text(t.d), /Sam: acorn/);
  assert.ok(!t.d.querySelector(".firstbounty input"), "sent: no second answer");
  await seat(t, 1);
  assert.match(text(t.d), /Sam: acorn/);
  assert.doesNotMatch(text(t.d), /Missed a day this week\?/, "nothing is missed on kickoff day");

  // Friday, a quiet lead-in day: Mo catches up on the first-day bounty, marked late.
  await nextDay(t);
  await seat(t, 1);
  assert.match(text(t.d), /Missed a day this week\?/);
  await click(t.d, "First-day bounty");
  await type(t.w, t.d.querySelector("input[placeholder='One word for your week']"), "tea");
  await click(t.d, "Send my bounty");
  assert.ok(t.d.querySelector(".firstbounty .late"), "marked late");
  await click(t.d, "← Back to today");
  assert.ok(!t.d.querySelector(".card.catch"), "nothing missed now");

  // Week 1's own Thursday still has its own bounty.
  await nextDay(t, 6); // Thu Dec 24
  await seat(t, 0);
  assert.match(text(t.d), /Thursday bounty/);
  await type(t.w, t.d.querySelector("input[placeholder='One word for your week']"), "coffee");
  await click(t.d, "Send");
  // Sunday Dec 27: week 1's postcard has both, and both friends stamped (Mo only did the first-day bounty).
  await nextDay(t, 3);
  await seat(t, 0);
  assert.match(text(t.d), /First-day words/);
  assert.match(text(t.d), /Sam: acorn · Mo: tea \(late\)/);
  assert.match(text(t.d), /Thursday words.*Sam: coffee/);
  assert.equal(pullsShown(t.d), 2, "the first-day bounty earns Mo's weekly pull");
  await click(t.d, "🗓 Look back at past days");
  const day = (label) => [...t.d.querySelectorAll(".pday")].find((x) => x.querySelector(".pdh b").textContent === label);
  assert.match(day("First-day bounty").textContent, /Thu Dec 17/);
  assert.match(day("First-day bounty").textContent, /Sam: acorn/);
  assert.ok(day("First-day bounty").querySelector(".late"), "Mo's late mark shows in the look-back");
  assert.match(day("Photo bounty").textContent, /Sam: coffee/);
  assert.deepStrictEqual(t.errors, []);
});

test("other kickoff days keep the plain trailhead", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: "2026-12-18" }); // a Friday kickoff
  await tick();
  await join(t, 0, "Orange cat", "Sam");
  assert.match(text(t.d), /trail opens tomorrow/);
  assert.ok(!t.d.querySelector(".firstbounty"));
});

test("Monday recovers the previous Sunday once, preserves Monday, and reset is local", async () => {
  const t = boot(), A = t.w.SP_APP, P = t.w.SP_PLAY._p;
  await t.w.SP_PLAY.start({ today: "2026-12-13" });
  await join(t, 0, "Orange cat", "Sam");
  const original = P.chat;
  const open = (today, token = original, saved = null) => A.load({ today, me: "seat0001", token, saved });
  await open("2026-12-14");
  assert.doesNotMatch(text(t.d), /View Sunday's/);
  await open("2026-12-21");
  const sends = [], host = t.w.SP_HOST;
  t.w.SP_HOST = m => { sends.push(m); host(m); };
  await click(t.d, "View Sunday's postcard");
  await click(t.d, "Send the postcard to the chat");
  assert.match(sends.find(m => m.type === "send").bubble.key, /\.1\.postcard$/);
  await click(t.d, "← Back to Monday");
  assert.equal(A.view(), "trail");
  assert.doesNotMatch(text(t.d), /View Sunday's/);
  await open("2026-12-21", original, P.chat);
  assert.doesNotMatch(text(t.d), /View Sunday's/);
  await open("2026-12-22");
  assert.doesNotMatch(text(t.d), /View Sunday's/);
  await click(t.d, "Reset this trail");
  await click(t.d, "Cancel");
  assert.equal(A.view(), "trail");
  await click(t.d, "Reset this trail");
  await click(t.d, "Reset on this phone");
  assert.equal(A.view(), "start");
  assert.equal(sends.filter(m => m.type === "reset").length, 1);
  await open("2026-12-20");
  await click(t.d, "Send the postcard to the chat");
  await open("2026-12-21", P.chat);
  assert.doesNotMatch(text(t.d), /View Sunday's/);
});

test("one screen to start or join, with a live cat preview and no required typing", async () => {
  const t = boot(), A = t.w.SP_APP, messages = [];
  t.w.webkit = { messageHandlers: { sp: { postMessage: (m) => messages.push(m) } } };
  const host = { me: "host", today: "2026-12-22", chat: "friends" };
  await A.load({ ...host, mode: "compact" });
  await click(t.d, "Start");
  assert.equal(messages[0].type, "expand");
  A.setMode("expanded");
  const selected = () => t.d.querySelector('.catgrid [aria-pressed="true"]');
  assert.equal(selected().getAttribute("aria-label"), "Orange cat");
  await click(t.d, "Grey cat");
  assert.ok(t.d.querySelector(".crewcats img").src.endsWith("cat8-3.png"));
  assert.ok(!messages.some((m) => m.type === "send"));
  const go = t.d.querySelector(".welcome .primary");
  go.click(); go.click(); await tick();
  const sends = () => messages.filter((m) => m.type === "send");
  assert.equal(sends().length, 1);
  const { token, bubble } = sends()[0];
  assert.equal(bubble.caption, "Tap to join Stroll Patrol");
  assert.equal(bubble.cats.length, 1);
  assert.match(bubble.sub, /Grey cat/);
  assert.match(text(t.d), /Sending to the chat/);
  A.inviteResult({ key: bubble.key, sent: false, composed: false });
  await click(t.d, "Try sending again");
  assert.equal(sends()[1].bubble.key, bubble.key);
  A.inviteResult({ key: bubble.key, sent: false, composed: true });
  assert.match(text(t.d), /send arrow/);
  A.inviteResult({ key: bubble.key, sent: true });
  assert.match(text(t.d), /Invite sent/);
  assert.match(text(t.d), /Sun Dec 27/);
  await A.load({ ...host, me: "friend", token });
  assert.match(text(t.d), /Grey cat is already here/);
  assert.equal(selected().getAttribute("aria-label"), "Orange cat");
  assert.ok(t.d.querySelector('[aria-label="Grey cat"]').disabled);
  await click(t.d, "Join & notify the chat");
  assert.equal(sends()[2].bubble.cats.length, 2);
  assert.ok(!t.d.querySelector(".guessfld"));
  assert.deepEqual(t.errors, []);
});

test("campfire: vulnerable answers open only between friends who both went there", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: "2026-12-13" }); await tick();
  await join(t, 0, "Orange cat", "Sam"); await join(t, 1, "Black cat", "Lee", {}); await join(t, 2, "Grey cat", "Kit", {});
  await nextDay(t, 6); // Saturday
  const fire = async (i, q, words) => {
    await seat(t, i);
    // A change of mind keeps what was typed.
    await click(t.d, t.d.querySelectorAll(".depth")[(q + 1) % 3].textContent);
    assert.ok(t.d.querySelector("section .primary").disabled, "nothing to send yet");
    assert.ok(!t.d.querySelector(".catch, .binderbtn"), "only the question while you write");
    await type(t.w, t.d.querySelector("textarea"), words);
    await click(t.d, "← Pick a different question");
    await click(t.d, t.d.querySelectorAll(".depth")[q].textContent);
    assert.equal(t.d.querySelector("textarea").value, words);
    await click(t.d, "Add to the fire");
  };
  await fire(0, 2, "SAM DEEP"); await fire(1, 2, "LEE DEEP");
  assert.doesNotMatch(text(t.d), /SAM DEEP/, "sealed until Sunday, even for a match");
  await fire(2, 1, "KIT PERSONAL");
  await nextDay(t);
  await seat(t, 0); assert.match(t.d.querySelector(".swap").textContent, /So did Lee\..*LEE DEEP/); assert.match(text(t.d), /KIT PERSONAL/);
  await seat(t, 1); assert.match(t.d.querySelector(".swap").textContent, /So did Sam\..*SAM DEEP/);
  await seat(t, 2); assert.ok(!t.d.querySelector(".swap")); assert.doesNotMatch(text(t.d), /DEEP|went there/);
  await click(t.d, "🗓 Look back at past days"); assert.doesNotMatch(text(t.d), /DEEP/);
  await seat(t, 0); await click(t.d, "🗓 Look back at past days"); assert.match(text(t.d), /LEE DEEP/);
  assert.deepEqual(t.errors, []);
});

test("an answer Messages left as a draft isn't called sent", async () => {
  const t = boot(), A = t.w.SP_APP, messages = [];
  t.w.webkit = { messageHandlers: { sp: { postMessage: (m) => messages.push(m) } } };
  const sends = () => messages.filter((m) => m.type === "send");
  const me = { me: "host", chat: "friends", mode: "expanded" };
  await A.load({ ...me, today: "2026-12-20" });
  await click(t.d, "Send invite to this chat");
  await A.load({ ...me, today: "2026-12-21", token: sends()[0].token });
  await type(t.w, t.d.querySelector("input[type=text]"), "pancakes");
  await click(t.d, "Check in");
  assert.match(text(t.d), /Sent to the chat/);
  const { key } = sends()[1].bubble;
  A.sendResult({ key, sent: false, composed: true });
  assert.match(text(t.d), /Not sent yet\. Tap the send arrow/);
  assert.doesNotMatch(text(t.d), /Sent to the chat/);
  A.sendResult({ key: "another.bubble", sent: true });
  assert.match(text(t.d), /Not sent yet/, "only this bubble's own result counts");
  A.sendResult({ key, sent: true });
  assert.match(text(t.d), /Sent to the chat/);
  assert.doesNotMatch(text(t.d), /Not sent yet/);
  A.sendResult({ key, sent: false, composed: false });
  await click(t.d, "Try sending again");
  assert.equal(sends()[2].bubble.key, key);
  assert.doesNotMatch(text(t.d), /didn’t send/);
  assert.deepEqual(t.errors, []);
});
