// The real game's rules. Pure functions, no DOM, no clock: callers pass `today` as "YYYY-MM-DD".
// The crew's whole state rides in each bubble's link (see codec.js), and every phone keeps its own
// copy and merges what it sees, so the same inputs must give the same answer on every phone.
//
// State (short keys keep the link small):
// { v: 1, c: crewId, k: kickoff date, h: host player id,
//   p: { [pid]: { s: seq, c: cat 1-8, n: name, th: month 1's sealed guess | "", g: { [month 2+]: sealed guess },
//                 y: { [month]: [pids whose guess this player says came true] },
//                 k: binder card counts (base 36, card 1 first), kw: last week pulled into k, km: last month,
//                 w: { [week]: answers } } } }
// answers: { t: trail word, b: bounty word, f: fork vote 0|1, u: uphill line, q: campfire question 0-2,
//            a: campfire answer, ok: 1 if the writer OK'd it for the postcard,
//            v: voice stamps { [day number since kickoff]: [record id, seconds] } }
// vk: this player's voice key (32 random bytes, base64url). Their stamps' audio sits in CloudKit
//     encrypted with it, so only someone holding a bubble from this chat can play them.
// Each player only ever edits their own entry and bumps its `s`, so merging keeps the higher `s` per player.
(function (root) {
  const C = (typeof module === "object" && module.exports) ? require("./content.js") : root.SP_CONTENT;
  const MAX_CREW = 4;
  const KEEP_WEEKS = 2; // the link carries this week and last week; older weeks live in each phone's passport

  // ---------- dates ----------
  const DAY = 86400000;
  const toUTC = (d) => { const [y, m, dd] = d.split("-").map(Number); return Date.UTC(y, m - 1, dd); };
  const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / DAY);
  const weekday = (d) => new Date(toUTC(d)).getUTCDay(); // 0 Sunday ... 6 Saturday
  const addDays = (d, n) => new Date(toUTC(d) + n * DAY).toISOString().slice(0, 10);

  // The Sunday that closes week 1. Sunday to Wednesday kickoffs: the first Sunday after kickoff
  // (a Sunday kickoff: the next Sunday). Thursday to Saturday kickoffs: the Sunday after that, so
  // week 1 runs a full Monday to Sunday and the first postcard has a whole week on its back.
  function firstSunday(kickoff) {
    const wd = weekday(kickoff);
    return addDays(kickoff, wd === 0 ? 7 : wd >= 4 ? 14 - wd : 7 - wd);
  }

  // Which week and which beat a date falls on for this crew.
  // Beats: "trailhead" (kickoff day), "trail" (Mon-Wed), "bounty" (Thu), "fork" (Fri), "campfire" (Sat), "postcard" (Sun).
  // A Thursday to Saturday kickoff has a few lead-in days before week 1's Monday; they are quiet
  // "trail" days, so week 1 still has one fork, one campfire and one postcard.
  function beatOn(kickoff, today) {
    const d = daysBetween(kickoff, today);
    if (d < 0) return { week: 1, beat: "trailhead", day: today };
    if (d === 0) return { week: 1, beat: "trailhead", day: today };
    const fs = firstSunday(kickoff);
    const past = daysBetween(fs, today);
    const week = past <= 0 ? 1 : 1 + Math.ceil(past / 7);
    if (past < -6) return { week: 1, beat: "trail", day: today };
    const beat = ["postcard", "trail", "trail", "trail", "bounty", "fork", "campfire"][weekday(today)];
    return { week, beat, day: today };
  }
  const isRevealWeek = (week) => week % 4 === 0;

  // ---------- the month's guess (the Trailhead prediction) ----------
  // Every four weeks is a month: weeks 1-4 are month 1, 5-8 month 2, and so on. Each friend can seal
  // one guess per month, and the month's guesses unseal on its last postcard (week 4, 8, ...).
  // The guess stays open to anyone who hasn't sealed one, any day of the month, so joining late or
  // missing the Trailhead never locks someone out. On the reveal Sunday this month's guesses are
  // out, so the next month's guess opens that day.
  const monthOf = (week) => Math.ceil(week / 4);
  const revealWeekOf = (month) => month * 4;
  // Which month's guess is open on a date, when it unseals, and whether the whole month is still ahead
  // (its first week, or the reveal Sunday before it) or only the rest of it.
  function guessWindow(kickoff, today) {
    const { week, beat } = beatOn(kickoff, today);
    const next = beat === "postcard" && isRevealWeek(week);
    const month = monthOf(week) + (next ? 1 : 0);
    return { month, reveal: revealWeekOf(month), fresh: next || week === revealWeekOf(month) - 3 };
  }

  // ---------- seeded picks (same on every phone) ----------
  function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  // The two places Friday offers this week. Each crew walks its own shuffled order of the whole
  // library, two places a week, so nothing repeats until every place has been offered; then the
  // order starts again (a return trip). Needs no history, so every phone agrees from the crew id alone.
  function placeOrder(crewId) {
    return C.PLACES.map((p) => p.id).sort((a, b) => hash(crewId + a) - hash(crewId + b) || (a < b ? -1 : 1));
  }
  function forkPlaces(crewId, week) {
    const order = placeOrder(crewId), n = order.length, i = (2 * (week - 1)) % n;
    return [order[i], order[(i + 1) % n]];
  }

  // ---------- state ----------
  function newCrew({ crewId, today, host, cat, name }) {
    const st = { v: 1, c: crewId, k: today, h: host, p: {} };
    return join(st, host, { cat, name });
  }

  const clean = (s, n) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, n);
  const me = (st, pid) => st.p[pid];
  const takenCats = (st, except) => Object.entries(st.p).filter(([k]) => k !== except).map(([, v]) => v.c);
  const freeCats = (st, pid) => C.CATS.map((c) => c.id).filter((id) => !takenCats(st, pid).includes(id));

  // Every change goes through here: copy, apply to this player's own entry, bump its seq.
  function edit(st, pid, fn) {
    if (!st.p[pid]) throw new Error("not in this crew");
    const next = JSON.parse(JSON.stringify(st));
    fn(next.p[pid], next);
    next.p[pid].s = (next.p[pid].s || 0) + 1;
    return next;
  }
  const wk = (entry, week) => { entry.w = entry.w || {}; entry.w[week] = entry.w[week] || {}; return entry.w[week]; };

  function join(st, pid, { cat, name }) {
    const next = JSON.parse(JSON.stringify(st));
    if (!next.p[pid]) {
      if (Object.keys(next.p).length >= MAX_CREW) throw new Error("crew is full");
      next.p[pid] = { s: 0 };
    }
    if (takenCats(next, pid).includes(cat)) throw new Error("cat taken");
    if (!C.CATS.some((c) => c.id === cat)) throw new Error("no such cat");
    return edit(next, pid, (e) => { e.c = cat; e.n = clean(name, C.NAME_LIMIT); });
  }

  // The month's guess: a sealed guess, or "" for skipped (it can still be sealed later that month).
  // Month 1 keeps its old place (`th`) so older builds in the same chat still read and reveal it.
  const seal = (st, pid, guess, month = 1) => edit(st, pid, (e) => {
    const g = clean(guess, C.TRAILHEAD.limit);
    if (month === 1) { e.th = g; return; }
    e.g = e.g || {};
    if (g) e.g[month] = g; else delete e.g[month];
    if (!Object.keys(e.g).length) delete e.g;
  });
  const trailWord = (st, pid, week, word) => edit(st, pid, (e) => { wk(e, week).t = clean(word, 60); });
  const bounty = (st, pid, week, word) => edit(st, pid, (e) => { wk(e, week).b = clean(word, C.BOUNTY.limit) || "📷"; });
  const vote = (st, pid, week, side) => edit(st, pid, (e) => { if (side !== 0 && side !== 1) throw new Error("bad vote"); wk(e, week).f = side; });
  const uphill = (st, pid, week, line) => edit(st, pid, (e) => { wk(e, week).u = clean(line, C.FORK.limit); });
  function campfire(st, pid, week, { q, text, ok }) {
    if (![0, 1, 2].includes(q)) throw new Error("bad question");
    return edit(st, pid, (e) => { const w = wk(e, week); w.q = q; w.a = clean(text, C.CAMPFIRE_LIMIT); w.ok = ok ? 1 : 0; });
  }

  // A guess came true: on its reveal Sunday a friend vouches for someone else's guess (never their own).
  // One vouch is enough. `on` false takes it back. Lives in the voucher's own entry, like everything else.
  function cameTrue(st, pid, month, winner, on = true) {
    if (pid === winner) throw new Error("not your own guess");
    if (!guessOf(st, winner, month)) throw new Error("no guess");
    return edit(st, pid, (e) => {
      e.y = e.y || {};
      const list = (e.y[month] || []).filter((x) => x !== winner);
      if (on) list.push(winner);
      if (list.length) e.y[month] = list.sort(); else delete e.y[month];
      if (!Object.keys(e.y).length) delete e.y;
    });
  }
  // Who says a guess came true.
  const vouchers = (st, month, winner) => crew(st).filter((pid) => ((st.p[pid].y || {})[month] || []).includes(winner));
  // The month's prize cards: one per guess that came true. The trail draws the card and the friend who
  // gives it from the crew id, month and winner, so every phone shows the same card.
  // ---------- the trail deck: pulls, prizes and each friend's binder ----------
  // Every card is drawn from the crew id, the week or month and the winner, so every phone agrees.
  const deck = (r) => C.CARDS.filter((c) => c.r === r);
  const cardNo = (n) => C.CARDS[n - 1];
  const giverOf = (st, w, h) => { const others = crew(st).filter((x) => x !== w); return others[h % others.length]; };
  const drawn = (st, w, giver, card, extra) => ({ pid: w, name: nameOf(st, w), giver, card: card.n, rarity: card.r, mode: card.m,
    icon: card.i, title: card.t, text: card.x(nameOf(st, giver), nameOf(st, w)), ...extra });

  // Who stamped a week (did anything on the trail that week): the same "Stamped by" as the postcard.
  const stampedIn = (st, week) => answers(st, week).filter((x) => ["t", "b", "f", "a"].some((k) => x[k] != null && x[k] !== "") || (x.v && Object.keys(x.v).length)).map((x) => x.pid);

  // The weekly pull, shown on the week's Sunday postcard: one common card for everyone who stamped that week.
  // Free, one each; a crew of one has nobody to give it, so no pulls.
  function pulls(st, week) {
    if (crew(st).length < 2) return [];
    const commons = deck("c");
    return stampedIn(st, week).map((w) => {
      const h = hash(`${st.c}.pull.${week}.${w}`);
      return drawn(st, w, giverOf(st, w, h), commons[(h >>> 8) % commons.length], { week });
    });
  }

  // The month's draw: a guess the crew says came true wins one rare or legendary card (C.ODDS).
  function prizes(st, month) {
    const out = [];
    crew(st).forEach((w) => {
      const by = vouchers(st, month, w).filter((x) => x !== w);
      if (!by.length) return;
      const h = hash(`${st.c}.prize.${month}.${w}`);
      const pool = deck((h >>> 4) % 100 < C.ODDS.legendary ? "l" : "r");
      out.push(drawn(st, w, giverOf(st, w, h), pool[(h >>> 12) % pool.length], { by, month }));
    });
    return out;
  }

  // Each friend's binder: `k` in their own entry holds how many of each card they've won (one base-36
  // digit per card, card 1 first, trailing zeros dropped), `kw` the last week whose pull is in it and
  // `km` the last month whose prize is. A pull or prize goes in once its week or month is over, the next
  // time that friend sends anything; until then the binder counts it as on its way.
  const readK = (k) => { const out = new Array(C.CARDS.length).fill(0); String(k || "").split("").forEach((ch, i) => { if (i < out.length) out[i] = parseInt(ch, 36) || 0; }); return out; };
  const writeK = (n) => n.map((x) => Math.min(35, x).toString(36)).join("").replace(/0+$/, "");
  function won(st, pid, fromWeek, toWeek, fromMonth, toMonth) {
    const got = [];
    for (let w = fromWeek; w <= toWeek; w++) pulls(st, w).filter((x) => x.pid === pid).forEach((x) => got.push(x));
    for (let m = fromMonth; m <= toMonth; m++) prizes(st, m).filter((x) => x.pid === pid).forEach((x) => got.push(x));
    return got;
  }
  // upto: the last week whose pull is out (this week on its Sunday, otherwise last week).
  function binder(st, pid, upto) {
    const e = st.p[pid] || {};
    const n = readK(e.k);
    won(st, pid, (e.kw || 0) + 1, upto, (e.km || 0) + 1, Math.floor(upto / 4)).forEach((x) => { n[x.card - 1] += 1; });
    return n;
  }
  // Put the pulls and prizes of weeks up to `done` (finished weeks) into pid's own binder.
  function claim(st, pid, done) {
    const e = st.p[pid];
    if (!e || done < 1) return st;
    const kw = e.kw || 0, km = e.km || 0, dm = Math.floor(done / 4);
    if (done <= kw && dm <= km) return st;
    const got = won(st, pid, kw + 1, done, km + 1, dm);
    return edit(st, pid, (me) => {
      const n = readK(me.k); got.forEach((x) => { n[x.card - 1] += 1; });
      const k = writeK(n); if (k) me.k = k; else delete me.k;
      me.kw = Math.max(kw, done); me.km = Math.max(km, dm);
    });
  }

  // Voice stamps: one per player per day (a new one that day replaces it), any day of the week.
  // The audio lives in CloudKit, encrypted with the player's own key `vk`; the link only carries
  // the record id and the length. Stamps stay sealed until Sunday's postcard.
  const VOICE_MAX = 15; // seconds
  const VOICE_ID = /^[A-Za-z0-9_-]{16}$/;
  const VOICE_KEY = /^[A-Za-z0-9_-]{43}$/;
  function voice(st, pid, week, day, { id, secs, key }) {
    if (!VOICE_ID.test(id || "")) throw new Error("bad stamp id");
    if (!Number.isInteger(day) || day < 0) throw new Error("bad day");
    const l = Math.round(Number(secs));
    if (!(l >= 1 && l <= VOICE_MAX)) throw new Error("bad length");
    return edit(st, pid, (e) => {
      if (!e.vk) { if (!VOICE_KEY.test(key || "")) throw new Error("bad key"); e.vk = key; }
      const w = wk(e, week); w.v = w.v || {}; w.v[day] = [id, l];
    });
  }
  // The key this player's stamps are encrypted with (new players get one on their first stamp).
  const voiceKey = (st, pid) => (st.p[pid] && st.p[pid].vk) || null;
  // Day number since kickoff for a date, which keys a stamp (lead-in days can't clash with week days).
  const dayNo = (kickoff, today) => Math.max(0, daysBetween(kickoff, today));
  // A week's stamps, in the order they were left: who, which day, how long, and how to play it.
  function voices(st, week) {
    const out = [];
    crew(st).forEach((pid) => {
      const v = (((st.p[pid].w || {})[week]) || {}).v || {};
      Object.entries(v).forEach(([d, x]) => {
        if (!Array.isArray(x) || !VOICE_ID.test(x[0] || "")) return;
        const date = addDays(st.k, Number(d));
        out.push({ pid, name: nameOf(st, pid), day: Number(d), date, weekday: weekday(date), id: x[0], secs: x[1], key: st.p[pid].vk || null });
      });
    });
    return out.sort((a, b) => a.day - b.day || (a.pid < b.pid ? -1 : 1));
  }

  // ---------- reading the state ----------
  const pids = (st) => Object.keys(st.p).sort();
  const crew = (st) => pids(st).filter((k) => st.p[k].c);
  const nameOf = (st, pid) => { const e = st.p[pid]; return (e && e.n) || (e && C.CATS.find((c) => c.id === e.c) || { name: "A friend" }).name; };
  const answers = (st, week) => crew(st).map((pid) => ({ pid, ...((st.p[pid].w || {})[week] || {}) }));

  // Faces only: who did it. Never who didn't (sitting out is invisible).
  const who = (st, week, key) => answers(st, week).filter((a) => a[key] != null && a[key] !== "").map((a) => a.pid);
  const guessOf = (st, pid, month = 1) => { const e = st.p[pid]; if (!e) return ""; return (month === 1 ? e.th : (e.g || {})[month]) || ""; };
  const sealed = (st, month = 1) => crew(st).filter((pid) => guessOf(st, pid, month));

  // Friday: most votes wins; a tie (or no votes) is broken by the crew's seed, the same on every phone.
  function forkResult(st, week) {
    const places = forkPlaces(st.c, week);
    const votes = [0, 0];
    answers(st, week).forEach((a) => { if (a.f === 0 || a.f === 1) votes[a.f]++; });
    let win = votes[0] > votes[1] ? 0 : votes[1] > votes[0] ? 1 : hash(st.c + "fork" + week) % 2;
    return { places, votes, win, place: places[win], tie: votes[0] === votes[1], faces: [0, 1].map((s) => answers(st, week).filter((a) => a.f === s).map((a) => a.pid)) };
  }

  // Sunday: the postcard. Front is the place Friday picked; the back is the crew's own week.
  function postcard(st, week) {
    const fr = forkResult(st, week);
    const place = C.PLACES.find((p) => p.id === fr.place);
    const a = answers(st, week);
    const lines = a.filter((x) => x.a && x.ok).map((x) => ({ pid: x.pid, name: nameOf(st, x.pid), q: C.CAMPFIRE[(week - 1) % C.CAMPFIRE.length][x.q], text: x.a }));
    const stamped = a.filter((x) => ["t", "b", "f", "a"].some((k) => x[k] != null && x[k] !== "") || (x.v && Object.keys(x.v).length)).map((x) => x.pid);
    const m = monthOf(week);
    const reveal = isRevealWeek(week) ? sealed(st, m).map((pid) => ({ pid, name: nameOf(st, pid), guess: guessOf(st, pid, m) })) : null;
    return { week, place, lines, stamped, words: a.filter((x) => x.b).map((x) => ({ pid: x.pid, word: x.b })), reveal, voices: voices(st, week).filter((x) => x.key) };
  }

  // ---------- merging two copies ----------
  // Per player, the copy with the higher seq wins. Crew id and kickoff never change once set.
  function merge(a, b) {
    if (!a) return b; if (!b) return a;
    if (a.c !== b.c) return b; // a different crew: the opened bubble wins
    const out = { v: 1, c: a.c, k: a.k, h: a.h, p: {} };
    new Set([...Object.keys(a.p), ...Object.keys(b.p)]).forEach((pid) => {
      const x = a.p[pid], y = b.p[pid];
      out.p[pid] = JSON.parse(JSON.stringify(!x ? y : !y ? x : ((y.s || 0) > (x.s || 0) ? y : x)));
    });
    return out;
  }

  // Before sending: drop weeks older than the last KEEP_WEEKS so the link stays small.
  function trim(st, currentWeek, keep = KEEP_WEEKS) {
    const next = JSON.parse(JSON.stringify(st));
    Object.values(next.p).forEach((e) => {
      // Guesses from months before this one have been revealed already (on that month's last postcard).
      const month = monthOf(currentWeek);
      if (month > 1) delete e.th;
      if (e.g) { Object.keys(e.g).forEach((m) => { if (Number(m) < month) delete e.g[m]; }); if (!Object.keys(e.g).length) delete e.g; }
      // Prize cards stay in the link through the month after their reveal, so the crew can still see who owes what.
      if (e.y) { Object.keys(e.y).forEach((m) => { if (Number(m) < month - 1) delete e.y[m]; }); if (!Object.keys(e.y).length) delete e.y; }
      if (!e.w) return;
      Object.keys(e.w).forEach((w) => { if (Number(w) <= currentWeek - keep) delete e.w[w]; });
    });
    return next;
  }

  const api = {
    MAX_CREW, beatOn, isRevealWeek, monthOf, revealWeekOf, guessWindow, guessOf, firstSunday, addDays, daysBetween, weekday, forkPlaces, placeOrder,
    newCrew, join, seal, cameTrue, vouchers, prizes, pulls, binder, claim, cardNo, stampedIn, trailWord, bounty, vote, uphill, campfire, voice, voiceKey, voices, dayNo, VOICE_MAX,
    pids, crew, nameOf, who, sealed, freeCats, answers, forkResult, postcard, merge, trim, hash, me,
  };
  root.SP_GAME = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
