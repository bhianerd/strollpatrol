// Voice stamps: the rules in core/game.js, the link budget, and a Trail Playground run where three
// pretend friends leave stamps through the week and hear them on Sunday's postcard.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const G = require("../core/game.js");
const X = require("../core/codec.js");

const KICK = "2026-12-13"; // a Sunday: week 1 runs Mon 14 to Sun 20
const KEY = (c) => c.repeat(43);
const ID = (c) => c.repeat(16);
const crew = () => {
  let st = G.newCrew({ crewId: "voice123", today: KICK, host: "p1", cat: 1, name: "Sam" });
  st = G.join(st, "p2", { cat: 2, name: "Lee" });
  return G.join(st, "p3", { cat: 3, name: "Kit" });
};

test("a stamp is kept by day, one per player per day, and the player's key is set once", () => {
  let st = crew();
  const tue = G.dayNo(KICK, "2026-12-15");
  assert.equal(tue, 2);
  st = G.voice(st, "p1", 1, tue, { id: ID("a"), secs: 6.6, key: KEY("k") });
  assert.equal(st.p.p1.vk, KEY("k"));
  assert.deepEqual(st.p.p1.w[1].v, { 2: [ID("a"), 7] });
  // A redo the same day replaces it; a later key doesn't change the player's key.
  st = G.voice(st, "p1", 1, tue, { id: ID("b"), secs: 3, key: KEY("z") });
  assert.deepEqual(st.p.p1.w[1].v, { 2: [ID("b"), 3] });
  assert.equal(st.p.p1.vk, KEY("k"));
  st = G.voice(st, "p1", 1, tue + 1, { id: ID("c"), secs: 15, key: KEY("z") });
  assert.equal(Object.keys(st.p.p1.w[1].v).length, 2);
});

test("bad stamps are refused", () => {
  const st = crew();
  const ok = { id: ID("a"), secs: 5, key: KEY("k") };
  assert.throws(() => G.voice(st, "p1", 1, 1, { ...ok, id: "short" }), /bad stamp id/);
  assert.throws(() => G.voice(st, "p1", 1, 1, { ...ok, id: "a/b".repeat(5) + "x" }), /bad stamp id/);
  assert.throws(() => G.voice(st, "p1", 1, 1, { ...ok, secs: 0.2 }), /bad length/);
  assert.throws(() => G.voice(st, "p1", 1, 1, { ...ok, secs: G.VOICE_MAX + 2 }), /bad length/);
  assert.throws(() => G.voice(st, "p1", 1, 1, { ...ok, key: "nope" }), /bad key/);
  assert.throws(() => G.voice(st, "p1", 1, -1, ok), /bad day/);
  assert.throws(() => G.voice(st, "nobody", 1, 1, ok), /not in this crew/);
});

test("the postcard lists the week's stamps in day order, with who and which weekday", () => {
  let st = crew();
  st = G.voice(st, "p2", 1, G.dayNo(KICK, "2026-12-17"), { id: ID("t"), secs: 4, key: KEY("l") }); // Thu
  st = G.voice(st, "p1", 1, G.dayNo(KICK, "2026-12-14"), { id: ID("m"), secs: 8, key: KEY("s") }); // Mon
  const pc = G.postcard(st, 1);
  assert.deepEqual(pc.voices.map((v) => [v.name, v.weekday, v.secs, v.id, v.key]), [
    ["Sam", 1, 8, ID("m"), KEY("s")],
    ["Lee", 4, 4, ID("t"), KEY("l")],
  ]);
  assert.deepEqual(pc.stamped.sort(), ["p1", "p2"], "a voice stamp counts as stamping the postcard");
  assert.deepEqual(G.postcard(st, 2).voices, [], "next week starts empty");
});

test("stamps merge like everything else: each player's newest copy wins", () => {
  const base = crew();
  const a = G.voice(base, "p1", 1, 1, { id: ID("a"), secs: 5, key: KEY("s") });
  const b = G.voice(base, "p2", 1, 2, { id: ID("b"), secs: 5, key: KEY("l") });
  const m = G.merge(a, b);
  assert.equal(G.voices(m, 1).length, 2);
  assert.deepEqual(G.merge(b, a), m);
});

test("a full week of stamps (four friends, every day) still fits in one bubble", async () => {
  let st = crew();
  st = G.join(st, "p4", { cat: 4, name: "Ash" });
  const rnd = (n) => Buffer.from(Array.from({ length: n }, () => Math.floor(Math.random() * 256))).toString("base64url");
  for (const week of [1, 2]) for (const pid of ["p1", "p2", "p3", "p4"]) for (let d = 0; d < 7; d++) {
    st = G.voice(st, pid, week, (week - 1) * 7 + d + 1, { id: rnd(12), secs: 15, key: rnd(32) });
    st = G.campfire(st, pid, week, { q: 2, text: "x".repeat(280), ok: true });
  }
  const token = await X.encodeForLink(st, 2, G);
  assert.ok(token.length <= X.BUDGET, `link is ${token.length}`);
  const back = await X.decode(token);
  assert.equal(G.voices(back, 2).length, 28);
});

// ---------- the page, in the playground ----------
const WEB = path.join(__dirname, "..", "web");
const pageHtml = () => fs.readFileSync(path.join(WEB, "index.html"), "utf8").replace(
  /<script src="([^"]+)"><\/script>/g, (_, f) => `<script>${fs.readFileSync(path.join(WEB, f), "utf8")}</script>`);
function boot() {
  const errors = [], voiceMsgs = [];
  const dom = new JSDOM(pageHtml(), {
    runScripts: "dangerously", url: "https://stroll.test/",
    beforeParse(w) {
      Object.assign(w, { CompressionStream, DecompressionStream, Response, Blob, TextEncoder, TextDecoder });
      Object.defineProperty(w, "crypto", { value: globalThis.crypto });
      w.SP_NO_AUTOPLAY = true;
      w.addEventListener("error", (e) => errors.push(e.message));
    },
  });
  const w = dom.window; W = w;
  w.console.error = (...a) => errors.push(a.join(" "));
  const host = w.SP_HOST;
  w.SP_HOST = (m) => { if (m.type.startsWith("voice.")) voiceMsgs.push(m); host(m); };
  return { w, d: w.document, errors, voiceMsgs };
}
// Waits a moment, then for any opening or send the page is still working on (compression is async,
// and a busy machine can take longer than the moment).
let W = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tick = async () => { await sleep(15); if (W && W.SP_APP && W.SP_APP._settled) { await W.SP_APP._settled(); await sleep(0); } };
const text = (d) => d.getElementById("app").textContent;
async function click(d, label) {
  const b = [...d.querySelectorAll("button")].find((x) => x.textContent.trim() === label || x.getAttribute("aria-label") === label);
  assert.ok(b, `no button "${label}" in: ${text(d).slice(0, 300)}`);
  assert.ok(!b.disabled, `button "${label}" is disabled`);
  b.click(); await tick();
}
async function type(w, el, v) { el.value = v; el.dispatchEvent(new w.Event("input")); await tick(); }
async function seat(t, i) { await click(t.d, t.w.SP_PLAY.SEATS[i].label); }
async function nextDay(t, n = 1) { for (let k = 0; k < n; k++) await click(t.d, "Next day ›"); }
async function join(t, i, cat, name) {
  await seat(t, i); await click(t.d, cat);
  await type(t.w, t.d.querySelector("input[type=text]"), name);
  await click(t.d, "Next");
  const go = [...t.d.querySelectorAll("button")].some((b) => b.textContent.trim() === "Start the trail");
  await click(t.d, go ? "Start the trail" : "Skip the guesses for now");
}
async function record(t) {
  await click(t.d, "🎙 Record a voice stamp");
  assert.match(text(t.d), /■ Stop · 0:00 \/ 0:15/);
  await click(t.d, "■ Stop · 0:00 / 0:15");
  assert.match(text(t.d), /▶ Your stamp · 0:04/);
  await click(t.d, "Save for Sunday");
}

test("Trail Playground: stamps on different days stay sealed, then play on Sunday's postcard", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: KICK }); await tick();
  await join(t, 0, "Orange cat", "Sam");
  await join(t, 1, "Black cat", "Lee");
  await join(t, 2, "Grey cat", "Kit");

  // Tuesday: Sam records, hears it back, saves. The bubble updates and says a stamp is waiting.
  await nextDay(t, 2);
  await seat(t, 0);
  assert.match(text(t.d), /Trail mic/);
  await click(t.d, "🎙 Record a voice stamp");
  await click(t.d, "■ Stop · 0:00 / 0:15");
  await click(t.d, "▶ Your stamp · 0:04");
  assert.ok(t.voiceMsgs.some((m) => m.type === "voice.preview"));
  await click(t.d, "Save for Sunday"); await tick();
  assert.match(t.w.SP_PLAY._p.log.find((l) => /On the trail|voice stamp for Sunday/.test(l)) || "", /🎙 A voice stamp for Sunday/);
  assert.match(text(t.d), /Saved for Sunday/);
  assert.match(text(t.d), /▶ Your stamp · 0:04 · Tuesday/);
  const save = t.voiceMsgs.find((m) => m.type === "voice.save");
  assert.match(save.id, /^[A-Za-z0-9_-]{16}$/);
  assert.match(save.key, /^[A-Za-z0-9_-]{43}$/);

  // Lee sees Sam's face but can't play it yet.
  await seat(t, 1);
  assert.match(text(t.d), /Sam left a stamp for Sunday/);
  assert.doesNotMatch(text(t.d), /Sam · 0:04/);

  // Sam redoes Tuesday's stamp: the old one is forgotten, the key stays the same.
  await seat(t, 0);
  await click(t.d, "Record a new one for today");
  await record(t); await tick();
  const saves = t.voiceMsgs.filter((m) => m.type === "voice.save");
  assert.equal(saves[1].key, saves[0].key, "a player's key never changes");
  assert.ok(t.voiceMsgs.some((m) => m.type === "voice.forget" && m.id === saves[0].id));

  // Thursday: Lee leaves one on the bounty card. Kit never does (and nobody is told).
  await nextDay(t, 2);
  await seat(t, 1);
  assert.match(text(t.d), /Thursday bounty/);
  await record(t); await tick();

  // Sunday: both stamps on the postcard, in day order, and Play all plays them one after another.
  await nextDay(t, 3);
  await seat(t, 2);
  const pc = text(t.d);
  assert.match(pc, /Voice stamps/);
  assert.match(pc, /▶ Sam · 0:04 · Tue.*▶ Lee · 0:04 · Thu/);
  assert.doesNotMatch(pc, /Kit · 0:/);
  await click(t.d, "Play all 2");
  const plays = () => t.voiceMsgs.filter((m) => m.type === "voice.play").map((m) => m.id);
  assert.deepEqual(plays(), [saves[1].id]);
  t.w.SP_APP.voice({ kind: "ended", id: saves[1].id }); await tick();
  assert.equal(plays().length, 2, "Play all moves on to the next stamp");
  t.w.SP_APP.voice({ kind: "ended", id: plays()[1] }); await tick();
  assert.equal(t.w.SP_APP._state.playing, null);
  // One stamp on its own.
  await click(t.d, "Play Lee's stamp");
  assert.equal(plays().length, 3);
  assert.deepStrictEqual(t.errors, []);
});

test("a denied mic, a missing iCloud sign-in and a failed save each say what to do", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: KICK }); await tick();
  await join(t, 0, "Orange cat", "Sam");
  await nextDay(t);
  t.w.SP_APP.voice({ kind: "denied" }); await tick();
  assert.match(text(t.d), /turn it on in Settings, under Privacy & Security, then Microphone/);
  assert.ok(!t.d.querySelector(".recbig").disabled, "they can try again after allowing it");

  await click(t.d, "🎙 Record a voice stamp");
  await click(t.d, "■ Stop · 0:00 / 0:15");
  // Pretend the save hits a phone with no iCloud account: the take stays so they can retry.
  const host = t.w.SP_HOST;
  t.w.SP_HOST = (m) => { if (m.type === "voice.save") setTimeout(() => t.w.SP_APP.voice({ kind: "noicloud" }), 0); else host(m); };
  await click(t.d, "Save for Sunday"); await tick();
  assert.match(text(t.d), /Sign in to iCloud in Settings/);
  assert.match(text(t.d), /▶ Your stamp · 0:04/);
  t.w.SP_HOST = (m) => { if (m.type === "voice.save") setTimeout(() => t.w.SP_APP.voice({ kind: "failed" }), 0); else host(m); };
  await click(t.d, "Save for Sunday"); await tick();
  assert.match(text(t.d), /didn't save/);
  assert.equal(G.voices(t.w.SP_APP._state.st, 1).length, 0, "nothing goes in the link until it's saved");

  t.w.SP_APP.voice({ kind: "short" }); await tick();
  assert.match(text(t.d), /too short/);
  assert.deepStrictEqual(t.errors, []);
});

test("first time in Messages: Record asks to open the Stroll Patrol app for the mic, and sends nothing", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: KICK }); await tick();
  await join(t, 0, "Orange cat", "Sam");
  await nextDay(t);
  // Stand in for the phone's bridge: the mic hasn't been asked for yet, so it answers "askapp".
  const host = t.w.SP_HOST, seen = [];
  t.w.SP_HOST = (m) => {
    seen.push(m.type);
    if (m.type === "voice.record") setTimeout(() => t.w.SP_APP.voice({ kind: "askapp" }), 0); else host(m);
  };
  await click(t.d, "🎙 Record a voice stamp"); await tick();
  assert.match(text(t.d), /turn on the trail mic once in the Stroll Patrol app/);
  assert.ok(!seen.includes("send") && !seen.includes("insert"), "tapping Record never sends a bubble");
  await click(t.d, "Open Stroll Patrol"); await tick();
  assert.ok(seen.includes("voice.openapp"), "the button asks the phone to open the app");
  assert.ok(t.d.querySelector(".recbig"), "Record is back for when they return");
  assert.doesNotMatch(text(t.d), /turn on the trail mic once/);

  // Back from the app with the mic on: Record records.
  t.w.SP_HOST = host;
  await click(t.d, "🎙 Record a voice stamp");
  assert.match(text(t.d), /■ Stop · 0:00/);
  assert.ok(!seen.includes("send") && !seen.includes("insert"));
  assert.deepStrictEqual(t.errors, []);
});

test("Messages opening the same chat again (after the mic question) keeps the trail and the take", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: KICK }); await tick();
  await join(t, 0, "Orange cat", "Sam");
  await join(t, 1, "Black cat", "Lee");
  await seat(t, 0);
  await nextDay(t);
  const A = t.w.SP_APP, S = A._state, before = JSON.stringify(S.st);
  await click(t.d, "🎙 Record a voice stamp");
  await click(t.d, "■ Stop · 0:00 / 0:15");
  assert.match(text(t.d), /▶ Your stamp · 0:04/);
  // What the iMessage app does when Messages hands it the chat again with no bubble selected and
  // nothing saved on the phone yet: same chat, same player, same day.
  await A.load({ token: "", saved: "", me: S.me, chat: S.chat, today: S.today, mode: "expanded" }); await tick();
  assert.equal(JSON.stringify(S.st), before, "the trail is still the crew's trail");
  assert.doesNotMatch(text(t.d), /Pick your cat/);
  assert.match(text(t.d), /▶ Your stamp · 0:04/, "the take is still there to save");
  await click(t.d, "Save for Sunday"); await tick();
  assert.equal(G.voices(S.st, 1).filter((x) => x.pid === S.me).length, 1);

  // A different chat on the same phone starts fresh.
  await A.load({ token: "", saved: "", me: S.me, chat: "another chat", today: S.today, mode: "expanded" }); await tick();
  assert.equal(S.st, null);
  assert.deepStrictEqual(t.errors, []);
});

test("a crew that only reached this phone in a bubble is kept on the phone right away", async () => {
  const t = boot();
  const A = t.w.SP_APP, saves = [];
  const host = t.w.SP_HOST;
  t.w.SP_HOST = (m) => { if (m.type === "save") saves.push(m.token); else host(m); };
  const token = await X.encode(crew());
  await A.load({ token, saved: "", me: "p2", chat: "c1", today: "2026-12-15", mode: "expanded" }); await tick();
  assert.equal(saves.length, 1, "opening from a bubble saves this phone's copy");
  assert.equal((await X.decode(saves[0])).c, "voice123");
  await A.load({ token, saved: saves[0], me: "p2", chat: "c2", today: "2026-12-15", mode: "expanded" }); await tick();
  assert.equal(saves.length, 1, "nothing new to save");
  assert.deepStrictEqual(t.errors, []);
});

test("a tapped bubble opens its trail, not a new one, when Messages changes the chat or player ids", async () => {
  const t = boot();
  const A = t.w.SP_APP, saves = [];
  const host = t.w.SP_HOST;
  t.w.SP_HOST = (m) => { if (m.type === "save") saves.push(m); else host(m); };
  let full = crew();
  full = G.trailWord(full, "p2", 1, "acorn"); // only this phone's copy has Monday's word
  const crews = { voice123: { token: await X.encode(full), me: "p2" } };
  const bubble = await X.encode(crew());
  // The same chat comes back under new ids: no saved copy for "c9", and this phone is now "zz".
  await A.load({ token: bubble, saved: "", crews, me: "zz", chat: "c9", today: "2026-12-15", mode: "expanded" }); await tick();
  assert.equal(A._state.me, "p2", "still the same player");
  assert.doesNotMatch(text(t.d), /Pick your cat|Start a trail|Join the trail/);
  assert.equal(A._state.st.p.p2.w[1].t, "acorn", "this phone's own copy of the crew is used");
  assert.equal(saves.at(-1).crew, "voice123");
  assert.equal(saves.at(-1).pid, "p2");
  assert.deepStrictEqual(t.errors, []);
});

test("when Messages opens the app twice for one tap, the newer opening's trail stays on screen", async () => {
  const t = boot();
  const A = t.w.SP_APP;
  const other = G.newCrew({ crewId: "other99", today: KICK, host: "p2", cat: 1, name: "Lee" });
  const first = A.load({ token: await X.encode(other), saved: "", me: "p2", chat: "c1", today: "2026-12-15", mode: "expanded" });
  const second = A.load({ token: await X.encode(crew()), saved: "", me: "p2", chat: "c1", today: "2026-12-15", mode: "expanded" });
  await Promise.all([first, second]); await tick();
  assert.equal(A._state.st.c, "voice123");
  assert.deepStrictEqual(t.errors, []);
});

test("a stamp that has expired from iCloud says so and the rest keep playing", async () => {
  const t = boot();
  await t.w.SP_PLAY.start({ today: KICK }); await tick();
  await join(t, 0, "Orange cat", "Sam");
  await join(t, 1, "Black cat", "Lee");
  await nextDay(t); await seat(t, 0); await record(t); await tick();
  await seat(t, 1); await record(t); await tick();
  delete t.w.SP_PLAY._voice.stamps[t.voiceMsgs.find((m) => m.type === "voice.save").id];
  await nextDay(t, 6);
  await click(t.d, "Play all 2"); await tick(); await tick();
  assert.equal(t.voiceMsgs.filter((m) => m.type === "voice.play").length, 2);
  assert.match(t.d.getElementById("toast").textContent, /expired/);
});
