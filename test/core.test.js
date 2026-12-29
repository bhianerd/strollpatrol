// Rules of the real game (core/): calendar, joining, votes, postcards, merging and the link budget.
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../core/game.js");
const C = require("../core/content.js");
const X = require("../core/codec.js");

// Wed Dec 16 2026 kickoff. Thu 17 bounty, Fri 18 fork, Sat 19 campfire, Sun 20 postcard (week 1).
const KICK = "2026-12-16";
const crew3 = () => {
  let st = G.newCrew({ crewId: "abc12345", today: KICK, host: "p1", cat: 1, name: "Sam" });
  st = G.join(st, "p2", { cat: 2, name: "Lee" });
  return G.join(st, "p3", { cat: 3, name: "" });
};

test("calendar: kickoff day is the Trailhead, then weekday beats, Sunday closes the week", () => {
  assert.deepEqual(G.beatOn(KICK, KICK), { week: 1, beat: "trailhead", day: KICK });
  const beats = ["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-24", "2026-12-27", "2027-01-10"]
    .map((d) => { const b = G.beatOn(KICK, d); return `${b.week}:${b.beat}`; });
  assert.deepEqual(beats, ["1:bounty", "1:fork", "1:campfire", "1:postcard", "2:trail", "2:bounty", "2:postcard", "4:postcard"]);
});

test("calendar: a Sunday kickoff runs a full week 1", () => {
  assert.equal(G.beatOn("2026-12-13", "2026-12-14").week, 1);
  assert.equal(G.beatOn("2026-12-13", "2026-12-20").beat, "postcard");
  assert.equal(G.beatOn("2026-12-13", "2026-12-20").week, 1);
  assert.equal(G.beatOn("2026-12-13", "2026-12-21").week, 2);
  assert.ok(G.isRevealWeek(4) && G.isRevealWeek(8) && !G.isRevealWeek(5));
});

// Every start day, Sun Dec 13 to Sat Dec 19 2026. Thursday to Saturday starts get a longer week 1
// so the first postcard has a whole Monday-to-Sunday week behind it (0.8.1).
const STARTS = [
  ["Sun", "2026-12-13", "2026-12-20", 7],
  ["Mon", "2026-12-14", "2026-12-20", 6],
  ["Tue", "2026-12-15", "2026-12-20", 5],
  ["Wed", "2026-12-16", "2026-12-20", 4],
  ["Thu", "2026-12-17", "2026-12-27", 10],
  ["Fri", "2026-12-18", "2026-12-27", 9],
  ["Sat", "2026-12-19", "2026-12-27", 8],
];
const daysFrom = (kick, n) => Array.from({ length: n }, (_, i) => G.addDays(kick, i));

for (const [name, kick, firstCard, len] of STARTS) {
  test(`calendar: ${name} start, week 1 is ${len} days and the first postcard is ${firstCard}`, () => {
    assert.equal(G.weekday(kick), STARTS.findIndex((x) => x[0] === name));
    assert.equal(G.firstSunday(kick), firstCard);
    assert.equal(G.daysBetween(kick, firstCard), len);
    const week1 = daysFrom(kick, len + 1).map((d) => G.beatOn(kick, d));
    week1.forEach((b) => assert.equal(b.week, 1, `${b.day} should be week 1`));
    const postcards = week1.filter((b) => b.beat === "postcard").map((b) => b.day);
    assert.deepEqual(postcards, [firstCard], "one postcard in week 1, on its last day");
    const count = (beat) => week1.filter((b) => b.beat === beat).length;
    assert.equal(count("trailhead"), 1);
    assert.ok(count("fork") <= 1 && count("campfire") <= 1 && count("bounty") <= 1, "no beat twice in week 1");
    if (len >= 7) {
      // A full week behind the first postcard: Mon-Wed trail, Thu bounty, Fri fork, Sat campfire.
      assert.equal(count("fork"), 1); assert.equal(count("campfire"), 1); assert.equal(count("bounty"), 1);
      assert.deepEqual(week1.slice(-7).map((b) => b.beat), ["trail", "trail", "trail", "bounty", "fork", "campfire", "postcard"]);
    }
    const next = G.beatOn(kick, G.addDays(firstCard, 1));
    assert.deepEqual([next.week, next.beat], [2, "trail"]);
  });
}

test("calendar: lead-in days of a late start are quiet trail days in week 1", () => {
  // Friday kickoff: Sat and Sun before week 1's Monday are trail days, not a campfire or a postcard.
  const kick = "2026-12-18";
  assert.deepEqual(["2026-12-19", "2026-12-20", "2026-12-21"].map((d) => `${G.beatOn(kick, d).week}:${G.beatOn(kick, d).beat}`),
    ["1:trail", "1:trail", "1:trail"]);
  // Saturday kickoff: Sunday is a trail day.
  assert.equal(G.beatOn("2026-12-19", "2026-12-20").beat, "trail");
  // Thursday kickoff: Fri, Sat, Sun are trail days; the real fork is the next Friday.
  assert.deepEqual(["2026-12-18", "2026-12-19", "2026-12-20"].map((d) => G.beatOn("2026-12-17", d).beat), ["trail", "trail", "trail"]);
  assert.equal(G.beatOn("2026-12-17", "2026-12-25").beat, "fork");
});

test("postcards: the 12-place rotation stays in step after a longer week 1, for every start day", () => {
  for (const [name, kick] of STARTS) {
    const cards = daysFrom(kick, 90).map((d) => G.beatOn(kick, d)).filter((b) => b.beat === "postcard");
    const weeks = cards.map((b) => b.week);
    assert.deepEqual(weeks.slice(0, 12), Array.from({ length: 12 }, (_, i) => i + 1), `${name}: postcard weeks run 1, 2, 3 ... with none skipped`);
    cards.slice(1).forEach((b, i) => assert.equal(G.daysBetween(cards[i].day, b.day), 7, `${name}: postcards a week apart`));
    const offered = weeks.slice(0, 6).flatMap((w) => G.forkPlaces("abc12345", w));
    assert.equal(new Set(offered).size, C.PLACES.length, `${name}: weeks 1-6 offer all ${C.PLACES.length} places once`);
  }
});

test("postcards: a Friday start's first postcard carries the whole week", () => {
  const kick = "2026-12-18";
  let st = G.newCrew({ crewId: "abc12345", today: kick, host: "p1", cat: 1, name: "Sam" });
  st = G.join(st, "p2", { cat: 2, name: "Lee" });
  const wk = (d) => G.beatOn(kick, d).week;
  st = G.trailWord(st, "p1", wk("2026-12-19"), "sunny");   // lead-in Saturday
  st = G.bounty(st, "p2", wk("2026-12-24"), "fog");         // Thursday
  st = G.vote(st, "p1", wk("2026-12-25"), 1);               // Friday
  st = G.campfire(st, "p2", wk("2026-12-26"), { q: 0, text: "a small honest answer", ok: true }); // Saturday
  const b = G.beatOn(kick, "2026-12-27");
  assert.deepEqual([b.week, b.beat], [1, "postcard"]);
  const pc = G.postcard(st, b.week);
  assert.equal(pc.place.id, G.forkPlaces(st.c, 1)[1]);
  assert.deepEqual(pc.words.map((w) => w.word), ["fog"]);
  assert.equal(pc.lines.length, 1);
  assert.deepEqual(G.who(st, 1, "t"), ["p1"]);
});

test("joining: each friend gets their own cat, crew caps at 4, names are trimmed", () => {
  let st = crew3();
  assert.deepEqual(G.crew(st), ["p1", "p2", "p3"]);
  assert.throws(() => G.join(st, "p4", { cat: 2, name: "x" }), /cat taken/);
  assert.equal(G.freeCats(st, "p4").length, 5);
  st = G.join(st, "p4", { cat: 8, name: "  a   very long trail name indeed " });
  assert.equal(st.p.p4.n, "a very long trai");
  assert.throws(() => G.join(st, "p5", { cat: 4 }), /full/);
  assert.equal(G.nameOf(st, "p3"), "Grey cat");
  // re-picking your own cat keeps your spot
  st = G.join(st, "p2", { cat: 5, name: "Lee" });
  assert.equal(st.p.p2.c, 5);
});

test("only faces of who joined in, never who is missing", () => {
  let st = crew3();
  st = G.seal(st, "p1", "We actually do a call");
  st = G.seal(st, "p3", "");
  assert.deepEqual(G.sealed(st), ["p1"]);
  st = G.bounty(st, "p2", 1, "crunchy");
  assert.deepEqual(G.who(st, 1, "b"), ["p2"]);
});

test("Friday fork: majority wins, ties are settled the same way on every phone", () => {
  let st = crew3();
  const places = G.forkPlaces(st.c, 1);
  assert.equal(places.length, 2);
  assert.notEqual(places[0], places[1]);
  st = G.vote(st, "p1", 1, 1); st = G.vote(st, "p2", 1, 1); st = G.vote(st, "p3", 1, 0);
  const r = G.forkResult(st, 1);
  assert.deepEqual(r.votes, [1, 2]); assert.equal(r.win, 1); assert.equal(r.place, places[1]);
  assert.deepEqual(r.faces, [["p3"], ["p1", "p2"]]);
  const tie = G.forkResult(G.vote(crew3(), "p1", 1, 0), 1);
  const tie2 = G.forkResult(G.vote(G.vote(crew3(), "p1", 1, 0), "p2", 1, 1), 1);
  assert.equal(tie.win, 0);
  assert.ok(tie2.tie && [0, 1].includes(tie2.win));
  assert.equal(G.forkResult(crew3(), 1).win, G.forkResult(crew3(), 1).win);
});

test("fork offers every place once before any comes back", () => {
  const n = C.PLACES.length, seen = [];
  for (let w = 1; w <= n / 2; w++) seen.push(...G.forkPlaces("abc12345", w));
  assert.deepEqual(seen.slice().sort(), C.PLACES.map((p) => p.id).sort());
  assert.deepEqual(G.forkPlaces("abc12345", n / 2 + 1), G.forkPlaces("abc12345", 1));
  assert.notDeepEqual(G.placeOrder("abc12345"), G.placeOrder("zzz99999"));
});

test("Sunday postcard: chosen place, only OK'd Campfire lines, week-4 reveal", () => {
  let st = crew3();
  st = G.seal(st, "p2", "We actually do a call");
  st = G.vote(st, "p1", 1, 0);
  st = G.campfire(st, "p1", 1, { q: 0, text: "fixed my sleep schedule", ok: true });
  st = G.campfire(st, "p2", 1, { q: 2, text: "keep this one off the card", ok: false });
  const pc = G.postcard(st, 1);
  assert.equal(pc.place.id, G.forkPlaces(st.c, 1)[0]);
  assert.deepEqual(pc.lines.map((l) => l.text), ["fixed my sleep schedule"]);
  assert.equal(pc.lines[0].q, G.fireQuestions(st, 1)[0]);
  assert.deepEqual(pc.stamped.sort(), ["p1", "p2"]);
  assert.equal(pc.reveal, null);
  const w4 = G.postcard(st, 4);
  assert.deepEqual(w4.reveal, [{ about: null, name: null, guesses: [{ pid: "p2", about: null, guess: "We actually do a call", name: "Lee" }] }]);
});

test("merge: two friends answering from the same bubble lose nothing", () => {
  const base = crew3();
  const a = G.vote(base, "p1", 1, 0);
  const b = G.campfire(G.vote(base, "p2", 1, 1), "p2", 1, { q: 1, text: "hi", ok: true });
  const m1 = G.merge(a, b), m2 = G.merge(b, a);
  assert.deepEqual(m1, m2);
  assert.equal(m1.p.p1.w[1].f, 0);
  assert.equal(m1.p.p2.w[1].a, "hi");
  // an older copy never overwrites a newer one
  assert.equal(G.merge(G.vote(a, "p1", 1, 1), a).p.p1.w[1].f, 1);
  // a bubble from another crew replaces, it doesn't mix
  const other = G.newCrew({ crewId: "zzz99999", today: KICK, host: "q1", cat: 4, name: "Q" });
  assert.equal(G.merge(a, other).c, "zzz99999");
});

test("trim keeps this week and last week only", () => {
  let st = crew3();
  [1, 2, 3].forEach((w) => { st = G.trailWord(st, "p1", w, "w" + w); });
  assert.deepEqual(Object.keys(G.trim(st, 3).p.p1.w), ["2", "3"]);
});

test("codec round-trips, rejects junk, and a full crew of 4 fits the link budget", async () => {
  let st = crew3();
  st = G.join(st, "p4", { cat: 8, name: "Robin" });
  const long = (n) => "lorem ipsum dolor sit amet consectetur adipiscing elit ".repeat(20).slice(0, n);
  for (const pid of G.crew(st)) {
    st = G.seal(st, pid, long(C.TRAILHEAD.limit));
    for (const w of [1, 2]) {
      st = G.trailWord(st, pid, w, long(60)); st = G.bounty(st, pid, w, long(24)); st = G.vote(st, pid, w, 1);
      st = G.uphill(st, pid, w, long(C.FORK.limit)); st = G.campfire(st, pid, w, { q: 2, text: long(C.CAMPFIRE_LIMIT), ok: true });
    }
  }
  // varied text compresses worse than repeats: use random-ish answers too
  const rnd = (n) => Array.from({ length: n }, (_, i) => "abcdefghijklmnopqrstuvwxyz ,.'"[(i * 7919 + n * 31) % 30]).join("");
  for (const pid of G.crew(st)) st = G.campfire(st, pid, 2, { q: 1, text: rnd(C.CAMPFIRE_LIMIT), ok: true });
  const token = await X.encode(G.trim(st, 2));
  assert.ok(token.length < X.BUDGET, `link is ${token.length} chars`);
  assert.deepEqual(await X.decode(token), G.trim(st, 2));
  assert.equal(await X.decode("1notreallyvalid"), null);
  assert.equal(await X.decode(""), null);
  assert.equal(await X.decode("2abc"), null);
  // Valid JSON that isn't a crew: a null player entry or a missing crew id doesn't get through.
  assert.equal(await X.decode(await X.encode({ v: 1, c: "bad", k: "2026-12-13", p: { p1: null } })), null);
  assert.equal(await X.decode(await X.encode({ v: 1, c: 7, p: {} })), null);
});

test("a worst-case crew still fits one bubble by dropping last week from the link", async () => {
  let st = G.newCrew({ crewId: "abc12345", today: KICK, host: "A1B2C3D4", cat: 1, name: "Samantha Long" });
  ["E5F6A7B8", "C9D0E1F2", "A3B4C5D6"].forEach((p, i) => { st = G.join(st, p, { cat: i + 2, name: "Friendname" + i }); });
  let seed = 7; const r = (n) => Array.from({ length: n }, () => { seed = (seed * 48271) % 2147483647; return "abcdefghijklmnopqrstuvwxyzABCDEFGHIJ ?!"[seed % 40]; }).join("");
  for (const p of G.crew(st)) {
    st = G.seal(st, p, r(120));
    for (const w of [1, 2]) {
      for (const key of ["m", "j", "t"]) st = G.trailWord(st, p, w, r(60), key);
      st = G.bounty(st, p, w, r(24)); st = G.vote(st, p, w, 1);
      st = G.uphill(st, p, w, r(140)); st = G.campfire(st, p, w, { q: 2, text: r(280), ok: true });
    }
  }
  const token = await X.encodeForLink(st, 2, G);
  assert.ok(token.length <= X.BUDGET);
  const back = await X.decode(token);
  assert.equal(back.p.A1B2C3D4.w[2].a, st.p.A1B2C3D4.w[2].a);
});

// ---------- the month's guess stays open ----------
// Sunday Dec 13 2026 kickoff: week 1 is Mon 14 to Sun 20, week 4 ends Sun Jan 10, week 8 ends Sun Feb 7.
const SUN = "2026-12-13";
const sunCrew = () => {
  let st = G.newCrew({ crewId: "abc12345", today: SUN, host: "p1", cat: 1, name: "Sam" });
  st = G.join(st, "p2", { cat: 2, name: "Lee" });
  return G.join(st, "p3", { cat: 3, name: "Kit" });
};

test("the month's guess is open every day: the rest of month 1, then month 2 from the reveal Sunday", () => {
  const at = (n) => G.guessWindow(SUN, G.addDays(SUN, n));
  assert.deepEqual(at(0), { month: 1, reveal: 4, fresh: true }); // the Trailhead
  assert.deepEqual(at(3), { month: 1, reveal: 4, fresh: true }); // week 1
  assert.deepEqual(at(17), { month: 1, reveal: 4, fresh: false }); // week 3 Wednesday: the rest of the month
  assert.deepEqual(at(27), { month: 1, reveal: 4, fresh: false }); // week 4 Saturday, the day before the reveal
  assert.deepEqual(at(28), { month: 2, reveal: 8, fresh: true }); // week 4 Sunday: month 1 unseals, month 2 opens
  assert.deepEqual(at(29), { month: 2, reveal: 8, fresh: true }); // week 5 Monday
  assert.deepEqual(at(40), { month: 2, reveal: 8, fresh: false }); // week 6
  assert.deepEqual(at(56), { month: 3, reveal: 12, fresh: true }); // week 8 Sunday
  // A Thursday kickoff's lead-in days are week 1, so the whole month is still ahead.
  assert.deepEqual(G.guessWindow("2026-12-17", "2026-12-19"), { month: 1, reveal: 4, fresh: true });
  assert.equal(C.TRAILHEAD.ask(true, 4), C.TRAILHEAD.q);
  assert.match(C.TRAILHEAD.ask(false, 8), /rest of this month\. Sealed until week 8\./);
});

test("a late guess reveals with the month it was sealed for, and each month reveals only its own", () => {
  let st = sunCrew();
  st = G.seal(st, "p1", "We actually do a call"); // at the Trailhead
  st = G.seal(st, "p2", "Someone visits someone", G.guessWindow(SUN, G.addDays(SUN, 27)).month); // late: week 4 Saturday
  assert.deepEqual(G.sealed(st), ["p1", "p2"]);
  const guesses = (w) => G.postcard(st, w).reveal.flatMap((x) => x.guesses.map((g) => ({ pid: g.pid, name: g.name, guess: g.guess })));
  assert.deepEqual(guesses(4).map((g) => g.guess), ["We actually do a call", "Someone visits someone"]);
  // Month 2: Kit (who never guessed) and Sam both seal; month 1's guesses don't come back on week 8.
  st = G.seal(st, "p3", "Kit finally visits", 2);
  st = G.seal(st, "p1", "Lee learns to bake", 2);
  assert.equal(st.p.p1.th, "We actually do a call", "month 1's guess keeps its old place for older builds");
  assert.deepEqual(G.sealed(st, 2), ["p1", "p3"]);
  assert.deepEqual(guesses(8), [{ pid: "p1", name: "Sam", guess: "Lee learns to bake" }, { pid: "p3", name: "Kit", guess: "Kit finally visits" }]);
  assert.equal(G.postcard(st, 5).reveal, null);
  assert.deepEqual(G.postcard(st, 12).reveal, [], "month 3: nobody sealed one");
  // Sealing "" (skip) for month 2 leaves no entry behind.
  assert.equal(G.guessOf(G.seal(st, "p2", "", 2), "p2", 2), "");
  assert.equal(G.seal(st, "p2", "", 2).p.p2.g, undefined);
});

test("the link drops guesses from months that already revealed", () => {
  let st = sunCrew();
  st = G.seal(st, "p1", "month one");
  st = G.seal(st, "p1", "month two", 2);
  st = G.seal(st, "p1", "month three", 3);
  assert.equal(G.trim(st, 4).p.p1.th, "month one");
  assert.deepEqual(G.trim(st, 4).p.p1.g, { 2: "month two", 3: "month three" });
  assert.equal(G.trim(st, 8).p.p1.th, undefined);
  assert.deepEqual(G.trim(st, 8).p.p1.g, { 2: "month two", 3: "month three" }, "the week-8 reveal still has month 2");
  assert.deepEqual(G.trim(st, 9).p.p1.g, { 3: "month three" });
  // Merging keeps the newer entry whole, guesses and all.
  const other = G.trailWord(sunCrew(), "p1", 1, "hi");
  assert.equal(G.merge(other, st).p.p1.g[2], "month two");
});

test("a worst-case crew with two open months of guesses still fits one bubble", async () => {
  let st = G.newCrew({ crewId: "abc12345", today: SUN, host: "A1B2C3D4", cat: 1, name: "Samantha Long" });
  ["E5F6A7B8", "C9D0E1F2", "A3B4C5D6"].forEach((p, i) => { st = G.join(st, p, { cat: i + 2, name: "Friendname" + i }); });
  let seed = 11; const r = (n) => Array.from({ length: n }, () => { seed = (seed * 48271) % 2147483647; return "abcdefghijklmnopqrstuvwxyzABCDEFGHIJ ?!"[seed % 40]; }).join("");
  for (const p of G.crew(st)) {
    for (const m of [1, 2, 3]) st = G.seal(st, p, r(120), m);
    for (const w of [7, 8]) {
      for (const key of ["m", "j", "t"]) st = G.trailWord(st, p, w, r(60), key);
      st = G.bounty(st, p, w, r(24)); st = G.vote(st, p, w, 1);
      st = G.uphill(st, p, w, r(140)); st = G.campfire(st, p, w, { q: 2, text: r(280), ok: true });
    }
  }
  // Everyone says everyone else's month 1 and month 2 guesses came true: prize cards ride along too.
  for (const m of [1, 2]) for (const p of G.crew(st)) for (const w of G.crew(st)) if (p !== w) st = G.cameTrue(st, p, m, w);
  // ...and everyone's binder is full of repeats: 50 counts each, the most a binder ever takes.
  for (const p of G.crew(st)) { st.p[p].k = Array.from({ length: 50 }, (_, i) => ((i * 7 + p.length) % 36).toString(36)).join(""); st.p[p].kw = 7; st.p[p].km = 1; }
  const token = await X.encodeForLink(st, 8, G);
  assert.ok(token.length <= X.BUDGET);
  const back = await X.decode(token);
  assert.equal(back.p.A1B2C3D4.g[2], st.p.A1B2C3D4.g[2]);
  assert.equal(G.prizes(back, 2).length, 4);
  assert.equal(back.p.A1B2C3D4.k, st.p.A1B2C3D4.k, "the binder always rides along");
  assert.equal(back.p.A1B2C3D4.w[8].a, st.p.A1B2C3D4.w[8].a);
});

// ---------- prize cards for a guess that came true ----------
test("a guess that came true wins a prize card: vouched by a friend, drawn the same on every phone", () => {
  let st = crew3();
  st = G.seal(st, "p1", "We actually do a call");
  st = G.seal(st, "p2", "Lee learns to juggle");
  assert.throws(() => G.cameTrue(st, "p1", 1, "p1"), /own guess/, "nobody vouches for their own guess");
  assert.throws(() => G.cameTrue(st, "p1", 1, "p3"), /no guess/);
  assert.deepEqual(G.prizes(st, 1), []);
  st = G.cameTrue(st, "p2", 1, "p1");
  st = G.cameTrue(st, "p3", 1, "p1");
  const [pz] = G.prizes(st, 1);
  assert.equal(pz.pid, "p1");
  assert.deepEqual(pz.by, ["p2", "p3"]);
  assert.notEqual(pz.giver, "p1", "the winner never owes themselves");
  assert.ok(["r", "l"].includes(pz.rarity), "a guess wins a rare or legendary card");
  assert.equal(pz.text, C.owes(G.nameOf(st, pz.giver), "Sam", G.cardNo(pz.card).o));
  // Another phone that saw the vouches in the other order draws the same card.
  let other = G.cameTrue(G.cameTrue(G.seal(G.seal(crew3(), "p1", "We actually do a call"), "p2", "Lee learns to juggle"), "p3", 1, "p1"), "p2", 1, "p1");
  assert.deepEqual(G.prizes(other, 1), G.prizes(st, 1));
  assert.deepEqual(G.prizes(G.merge(st, G.trailWord(crew3(), "p1", 1, "hi")), 1), G.prizes(st, 1), "vouches survive a merge");
  // Taking it back: one vouch left still counts; none left, no card.
  st = G.cameTrue(st, "p2", 1, "p1", false);
  assert.deepEqual(G.prizes(st, 1)[0].by, ["p3"]);
  st = G.cameTrue(st, "p3", 1, "p1", false);
  assert.deepEqual(G.prizes(st, 1), []);
  assert.equal(st.p.p3.y, undefined, "an empty vouch list leaves nothing in the link");
});

test("prize cards stay in the link through the month after their reveal", () => {
  let st = crew3();
  st = G.seal(st, "p1", "We actually do a call");
  st = G.cameTrue(st, "p2", 1, "p1");
  assert.equal(G.prizes(G.trim(st, 4), 1).length, 1);
  assert.equal(G.prizes(G.trim(st, 8), 1).length, 1, "weeks 5 to 8 still show who owes what");
  assert.equal(G.prizes(G.trim(st, 9), 1).length, 0);
});

// ---------- the trail deck ----------
test("the deck: 100 numbered cards, mostly common, each tagged remote or in person, each line saying who owes whom", () => {
  assert.equal(C.CARDS.length, 100);
  C.CARDS.forEach((c, i) => {
    assert.equal(c.n, i + 1);
    assert.ok(["c", "r", "l"].includes(c.r) && ["remote", "in person"].includes(c.m) && c.i && c.t, c.t);
    const long = "A".repeat(C.NAME_LIMIT), t = C.owes("Kit", "Sam", c.o);
    assert.match(t, /^Kit owes Sam /); assert.match(C.owes("You", "Sam", c.o), /^You owe Sam /);
    assert.ok(C.owes(long, long, c.o).length <= 100, t);
  });
  const n = (r) => C.CARDS.filter((c) => c.r === r).length;
  assert.ok(n("c") > n("r") && n("r") > n("l") && n("l") > 0);
  assert.ok(C.CARDS.filter((c) => c.m === "remote").length >= 25, "friends who live apart can do most cards");
  assert.equal(C.ODDS.rare + C.ODDS.legendary, 100);
});

test("weekly pulls: one common card for everyone who stamped, the same on every phone, never from yourself", () => {
  let st = crew3();
  assert.deepEqual(G.pulls(st, 1), [], "no stamps, no pulls");
  st = G.trailWord(st, "p1", 1, "sunny");
  st = G.bounty(st, "p3", 1, "fog");
  const pl = G.pulls(st, 1);
  assert.deepEqual(pl.map((x) => x.pid), ["p1", "p3"]);
  pl.forEach((x) => { assert.equal(x.rarity, "c"); assert.notEqual(x.giver, x.pid); });
  const other = G.trailWord(G.bounty(crew3(), "p3", 1, "fog"), "p1", 1, "sunny");
  assert.deepEqual(G.pulls(other, 1), pl);
  assert.deepEqual(G.pulls(G.merge(other, st), 1), pl);
  // A crew of one has nobody to give a card.
  let solo = G.newCrew({ crewId: "abc12345", today: KICK, host: "p1", cat: 1, name: "Sam" });
  assert.deepEqual(G.pulls(G.trailWord(solo, "p1", 1, "hi"), 1), []);
  // Across many crews the pulls cover the commons and the guess draws land near the odds.
  const seen = new Set(); let leg = 0, draws = 0;
  for (let i = 0; i < 400; i++) {
    let s = G.trailWord(Object.assign(crew3(), { c: "crew" + i }), "p1", 1, "x");
    for (let pack=0;pack<4;pack++) G.pulls(G.choosePack(s,"p1",1,pack), 1).forEach((x) => seen.add(x.card));
    s = G.cameTrue(G.seal(s, "p2", "guess"), "p1", 1, "p2");
    G.prizes(s, 1).forEach((x) => { draws++; if (x.rarity === "l") leg++; });
  }
  assert.equal(seen.size, C.CARDS.filter((c) => c.r === "c").length, "every common card can be pulled");
  assert.ok(Math.abs(leg / draws - C.ODDS.legendary / 100) < 0.08, `legendary ${leg}/${draws}`);
});

test("the binder: finished weeks' pulls and prizes go in once, survive trimming, and repeats stack", () => {
  let st = crew3();
  for (const w of [1, 2, 3, 4]) { st = G.trailWord(st, "p1", w, "hi"); st = G.trailWord(st, "p2", w, "hey"); }
  st = G.seal(st, "p1", "We actually do a call");
  st = G.cameTrue(st, "p2", 1, "p1");
  const total = (n) => n.reduce((a, b) => a + b, 0);
  assert.equal(total(G.binder(st, "p1", 3)), 0, "pulls still waiting for a pick aren't in the binder");
  for (const w of [1, 2, 3, 4]) st = G.keep(st, "p1", G.pulls(st, w).find((x) => x.pid === "p1"), w % 4);
  st = G.keep(st, "p1", G.prizes(st, 1)[0], 0);
  assert.equal(total(G.binder(st, "p1", 3)), 3, "weeks 1 to 3 pulled, the reveal isn't out yet");
  assert.equal(total(G.binder(st, "p1", 4)), 5, "week 4's pull and the prize on the reveal Sunday");
  // Sending in week 5 puts weeks 1 to 4 into p1's own binder; nothing counts twice.
  let after = G.claim(st, "p1", 4);
  assert.equal(after.p.p1.kw, 4); assert.equal(after.p.p1.km, 1);
  assert.deepEqual(G.binder(after, "p1", 4), G.binder(st, "p1", 4));
  assert.strictEqual(G.claim(after, "p1", 4), after, "nothing new, nothing to send");
  // Weeks 1 to 4 and the prize are gone from the link by week 9, but the binder keeps them.
  assert.deepEqual(G.binder(G.trim(after, 9), "p1", 8), G.binder(after, "p1", 4));
  assert.equal(after.p.p2.k, undefined, "a friend's binder fills only from their own sends");
  // Repeats stack: the same card won again counts 2.
  const counts = G.binder(after, "p1", 4);
  const again = JSON.parse(JSON.stringify(after)); again.p.p1.kw = 0; again.p.p1.km = 0;
  const twice = G.binder(G.claim(again, "p1", 4), "p1", 4);
  counts.forEach((x, i) => assert.equal(twice[i], x * 2));
});

test("catch-up: an answer marked late stays late, and only for that step", () => {
  let st = crew3();
  assert.equal(G.isLate(st, "p2", 1, "t"), false);
  st = G.late(st, "p2", 1, "t");
  st = G.late(st, "p2", 1, "t");
  assert.equal(G.isLate(st, "p2", 1, "t"), true);
  assert.equal(G.isLate(st, "p2", 1, "b"), false);
  assert.equal(G.isLate(st, "p1", 1, "t"), false);
  assert.equal(st.p.p2.w[1].l, "t", "marked once");
});

test("merge keeps older weeks the newer copy already dropped, so the look-back has them", () => {
  const a = crew3();
  const old = G.late(a, "p2", 1, "b");
  const newer = { ...old, p: { ...old.p, p2: { ...old.p.p2, s: old.p.p2.s + 5, w: { 2: { l: "t" } } } } };
  const m = G.merge(old, newer);
  assert.equal(m.p.p2.s, newer.p.p2.s);
  assert.ok(m.p.p2.w[1] && m.p.p2.w[2], "both weeks kept");
});

test("alt art: only legendaries, at about the set odds, the same on every phone", () => {
  assert.equal(typeof C.ALT_ODDS, "number");
  assert.ok(C.ALT_ODDS > 0 && C.ALT_ODDS < 50);
});

test("a Thursday kickoff gets that day's bounty in its own slot, and it stamps week 1", () => {
  const THU = "2026-12-17";
  assert.ok(G.firstDayBounty(THU));
  ["2026-12-16", "2026-12-18", "2026-12-19", "2026-12-20"].forEach((d) => assert.ok(!G.firstDayBounty(d), d));
  let st = G.newCrew({ crewId: "thu12345", today: THU, host: "p1", cat: 1, name: "Sam" });
  st = G.join(st, "p2", { cat: 2, name: "Lee" });
  // Still the trailhead (the build 6 week): the bounty rides along on it.
  assert.equal(G.beatOn(THU, THU).beat, "trailhead");
  st = G.firstBounty(st, "p1", "  pinecone  ");
  assert.equal(st.p.p1.w[1].d, "pinecone");
  // Week 1's own Thursday (Dec 24) keeps its own answer.
  assert.deepEqual(G.beatOn(THU, "2026-12-24"), { week: 1, beat: "bounty", day: "2026-12-24" });
  st = G.bounty(st, "p1", 1, "coffee");
  assert.deepEqual([st.p.p1.w[1].d, st.p.p1.w[1].b], ["pinecone", "coffee"]);
  // Lee only did the first-day bounty: that still stamps week 1 and earns its pull.
  st = G.firstBounty(st, "p2", "");
  assert.equal(st.p.p2.w[1].d, "📷");
  assert.deepEqual(G.stampedIn(st, 1), ["p1", "p2"]);
  assert.deepEqual(G.pulls(st, 1).map((x) => x.pid), ["p1", "p2"]);
  const pc = G.postcard(st, 1);
  assert.deepEqual(pc.stamped, ["p1", "p2"]);
  assert.deepEqual(pc.firstWords, [{ pid: "p1", word: "pinecone" }, { pid: "p2", word: "📷" }]);
  assert.deepEqual(pc.words, [{ pid: "p1", word: "coffee" }]);
  // Late from the catch-up: its own mark, apart from Thursday's.
  st = G.late(st, "p2", 1, "d");
  assert.ok(G.isLate(st, "p2", 1, "d") && !G.isLate(st, "p2", 1, "b"));
  // Only a Thursday kickoff has one.
  const wed = G.newCrew({ crewId: "wed12345", today: "2026-12-16", host: "p1", cat: 1, name: "Sam" });
  assert.throws(() => G.firstBounty(wed, "p1", "x"), /no first-day bounty/);
});

test("check-ins rotate through 100 shared prompts in a crew-specific order", async () => {
  const st = crew3();
  const cycle = (s) => Array.from({ length: 100 }, (_, i) => G.trailQuestion(s, i + 1));
  assert.equal(C.TRAIL_QS.length, 100);
  assert.equal(new Set(cycle(st)).size, 100);
  assert.deepEqual(cycle(st), cycle(await X.decode(await X.encode(st))));
  assert.notDeepEqual(cycle(st), cycle({ ...st, c: "another-crew" }));
  assert.equal(G.trailQuestion(st, 101), G.trailQuestion(st, 1));
  const saved = G.trailWord(st, "p1", 5, "Saturday!");
  const old = await X.decode(await X.encode(saved));
  delete old.p.p1.w[5].tq;
  assert.equal(G.trailQuestion(old, 5), "What made you laugh this week?");
  assert.equal(G.trailQuestion(G.trailWord(old, "p2", 5, "a cat"), 5), C.ORIGINAL_QS[0]);
  const mixed = G.merge(saved, G.trailWord(old, "p2", 5, "a cat"));
  assert.equal(G.trailQuestion(mixed, 5), G.trailQuestion(st, 5));
  assert.equal(G.trailQuestion(mixed, 5, mixed.p.p2.w[5]), C.ORIGINAL_QS[0]);
});

test("six trail stages, shared prompts, optional depth and legacy postcards", async () => {
  let st = crew3();
  const weeks = Array.from({ length: 100 }, (_, i) => i + 1);
  for (const bank of ["LIGHT", "STORY", "PHOTO", "PERSONAL", "DEEP"]) {
    assert.equal(new Set(weeks.map((w) => G.prompt(st, w, bank))).size, 100);
  }
  for (const week of weeks) {
    const fire = G.fireQuestions(st, week);
    assert.notEqual(fire[0], G.prompt(st, week, "LIGHT"));
    assert.notEqual(fire[1], G.prompt(st, week, "PERSONAL"));
    assert.ok(C.DEEP.includes(fire[2]));
  }
  st = G.trailWord(st, "p1", 1, "fries", "m");
  st = G.trailWord(st, "p2", 1, "a prank", "j");
  assert.deepEqual(G.stampedIn(st, 1), ["p1", "p2"]);
  st = G.campfire(st, "p3", 1, { q: 2, text: "old answer", ok: true });
  Object.assign(st.p.p3.w[1], { ok: 1 }); // as builds before 29 saved a shared vulnerable answer
  delete st.p.p3.w[1].go;
  delete st.p.p3.w[1].deep;
  assert.equal(G.postcard(st, 1).lines[0].q, C.CAMPFIRE[0][2]);
  st = G.campfire(st, "p1", 1, { q: 2, text: "local answer", ok: false });
  const link = await X.decode(await X.encodeForLink(st, 1, G));
  assert.ok(!JSON.stringify(link).includes("local answer"));
  assert.equal(G.postcard(link, 1).lines.length, 1);
  assert.equal(G.merge(link, st).p.p1.w[1].a, "local answer");
  assert.equal(G.merge(st, link).p.p1.w[1].q, 2);
});
test("four packs preserve every rarity and respect distance", () => {
  const ids = new Set();
  for(let i=0;i<4;i++){
    const s=G.choosePack(crew3(),"p1",1,i);
    assert.deepEqual(G.choosePack(s,"p1",1,(i+1)%4),s);
    for (const r of ["c","r","l"]) {
      const pool=G.packDeck(s,"p1",1,r);
      assert.ok(pool.length);
      pool.forEach(c=>{assert.equal(c.m,i<2?"remote":"in person");ids.add(c.n)});
    }
  }
  assert.equal(ids.size,100);
});

test("pick one of four: a pull offers four different commons from its pack, the same four every time, and keeps one", () => {
  let st = G.choosePack(G.trailWord(G.trailWord(crew3(), "p1", 1, "hi"), "p2", 1, "hey"), "p1", 1, 2);
  const [mine] = G.pulls(st, 1).filter((x) => x.pid === "p1");
  assert.equal(mine.offer.length, G.OFFER);
  assert.equal(new Set(mine.offer).size, 4, "four different cards");
  const pool = G.packDeck(st, "p1", 1, "c").map((c) => c.n);
  mine.offer.forEach((n) => assert.ok(pool.includes(n), "from the picked pack"));
  assert.equal(mine.card, mine.offer[0], "until a pick, the first card stands");
  assert.equal(mine.kept, false); assert.equal(mine.open, true);
  // Leaving and coming back (or another phone) shows the same four.
  assert.deepEqual(G.pulls(JSON.parse(JSON.stringify(st)), 1).find((x) => x.pid === "p1").offer, mine.offer);
  // Keep the third: it's the pull now, on every phone that merges it, and it can't be changed.
  const kept = G.keep(st, "p1", mine, 2);
  const after = G.pulls(kept, 1).find((x) => x.pid === "p1");
  assert.equal(after.card, mine.offer[2]); assert.equal(after.kept, true); assert.equal(after.open, false);
  assert.deepEqual(after.offer, mine.offer);
  assert.strictEqual(G.keep(kept, "p1", after, 1), kept, "one pick");
  assert.equal(G.pulls(G.merge(st, kept), 1).find((x) => x.pid === "p1").card, mine.offer[2]);
  // Only the winner keeps, only an index 0 to 3, and only before the week goes into their binder.
  assert.strictEqual(G.keep(st, "p2", mine, 1), st);
  assert.strictEqual(G.keep(st, "p1", mine, 4), st);
  const claimed = G.claim(st, "p1", 1);
  assert.equal(G.pulls(claimed, 1).find((x) => x.pid === "p1").open, false);
  assert.strictEqual(G.keep(claimed, "p1", mine, 1), claimed);
  assert.equal(G.binder(claimed, "p1", 1)[mine.offer[0] - 1], 1, "never picked: the first card goes in");
  assert.equal(G.binder(G.claim(kept, "p1", 1), "p1", 1)[mine.offer[2] - 1], 1, "picked: that card goes in");
});

test("pick one of four: a prize offers four of its rolled tier, keeps the legendary odds, and an alt picture only where one exists", () => {
  let draws = 0, leg = 0, shiny = 0;
  for (let i = 0; i < 400; i++) {
    let s = G.trailWord(Object.assign(crew3(), { c: "crew" + i }), "p1", 1, "x");
    if (i % 2) s = G.choosePack(s, "p2", 4, i % 4);
    s = G.cameTrue(G.seal(s, "p2", "guess"), "p1", 1, "p2");
    G.prizes(s, 1).forEach((x) => {
      draws++; if (x.rarity === "l") leg++; if (x.shiny) shiny++;
      assert.equal(x.offer.length, 4); assert.equal(new Set(x.offer).size, 4);
      x.offer.forEach((n) => { const c = G.cardNo(n); assert.equal(c.r, x.rarity, "all four share the tier"); if (i % 2) assert.equal(c.m, x.mode, "a pack's four are all remote or all in person"); });
      if (x.alt) assert.ok(x.card <= 50, "alt art only where there is a second picture");
      const k = G.keep(s, x.pid, x, 3);
      const y = G.prizes(k, 1).find((z) => z.pid === x.pid);
      assert.equal(y.card, x.offer[3]); assert.equal(y.kept, true);
      assert.ok(!y.alt || y.card <= 50);
    });
  }
  assert.ok(Math.abs(leg / draws - C.ODDS.legendary / 100) < 0.08, `legendary ${leg}/${draws}`);
  assert.ok(shiny > 0 && shiny <= leg);
});

test("pick one of four: a prize pick stays in the link through the month after, then leaves", () => {
  let st = G.trailWord(crew3(), "p1", 1, "x");
  st = G.cameTrue(G.seal(st, "p1", "We actually do a call"), "p2", 1, "p1");
  const [x] = G.prizes(st, 1);
  st = G.keep(st, "p1", x, 1);
  assert.equal(G.trim(st, 5).p.p1.pp[1]["-"], 1);
  assert.equal(G.prizes(G.trim(st, 5), 1)[0].card, x.offer[1]);
  assert.equal(G.trim(st, 9).p.p1.pp, undefined);
});

test("campfire swap: matched only, left out of links after an unmatched week, survives an older build", async () => {
  const say = (st, pid, q, ok = true) => G.campfire(st, pid, 1, { q, text: "from " + pid, ok });
  const alone = say(say(crew3(), "p1", 2), "p2", 1);
  assert.deepEqual(G.swapped(alone, 1, "p1"), []);
  assert.equal(G.swapped(alone, 1, "p2"), null);
  assert.deepEqual(G.postcard(alone, 1).lines.map((l) => l.pid), ["p2"], "never on the crew's postcard");
  assert.equal(G.swapped(say(alone, "p3", 2, false), 1, "p3"), null, "kept to yourself means no peeking");
  assert.deepEqual(G.swapped(say(alone, "p3", 2, false), 1, "p1"), []);
  const link = async (st, week) => X.decode(await X.encodeForLink(st, week, G));
  assert.equal((await link(alone, 1)).p.p1.w[1].a, "from p1");
  assert.notEqual((await link(alone, 2)).p.p1.w[1].a, "from p1", "unmatched text leaves the link once the week is over");
  const both = say(alone, "p3", 2);
  assert.deepEqual(G.swapped(both, 1, "p1").map((x) => [x.pid, x.text]), [["p3", "from p3"]]);
  assert.equal((await link(both, 2)).p.p1.w[1].a, "from p1");
  // An older build blanks the text but keeps the mark; a copy that still has it puts it back.
  const old = JSON.parse(JSON.stringify(both)); Object.assign(old.p.p1.w[1], { a: "Kept on the original device", hidden: 1, q: 0 });
  assert.deepEqual(G.swapped(old, 1, "p3"), [{ pid: "p1", name: "Sam", q: null, text: null }]);
  assert.equal(G.swapped(G.merge(old, both), 1, "p3")[0].text, "from p1");
  assert.equal(G.swapped(G.merge(both, old), 1, "p3")[0].text, "from p1");
});
