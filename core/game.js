// The real game's rules. Pure functions, no DOM, no clock: callers pass `today` as "YYYY-MM-DD".
// The crew's whole state rides in each bubble's link (see codec.js), and every phone keeps its own
// copy and merges what it sees, so the same inputs must give the same answer on every phone.
//
// State (short keys keep the link small):
// { v: 1, c: crewId, k: kickoff date, h: host player id,
//   p: { [pid]: { s: seq, c: cat 1-8, n: name, th: month 1's sealed guess | "", g: { [month 2+]: sealed guess },
//                 gf: { [month]: { [friend's pid]: sealed guess about that friend } },
//                 y: { [month]: [guesses this player says came true: "guesser.friend", or a bare pid for th/g] },
//                 dx: { [month]: 1 once this player swapped their dare },
//                 pp: { [month]: { [about, or "-"]: which of the four prize cards they kept } },
//                 gd: { [month]: 1 when last month's guesses left the link (keeps its dares) },
//                 k: binder card counts (base 36, card 1 first), kw: last week pulled into k, km: last month,
//                 ka: alt-art counts for the legendaries (base 36, in deck order),
//                 w: { [week]: answers } } } }
// answers: { t: trail word, b: bounty word, d: the first-day bounty word (week 1 only, a Thursday kickoff),
//            f: fork vote 0|1, u: uphill line, q: campfire question 0-2,
//            a: campfire answer, ok: 1 if the writer OK'd it for the postcard,
//            go: 1 on a vulnerable answer that opens on Sunday only to friends who put one in too (ok stays 0),
//            hidden: 1 when `a` was left out of the link this copy came from,
//            l: the steps answered late, from the catch-up ("t", "b", "d", "f", "a" in any order),
//            pack: the trail pack picked for the week, pk: which of the pull's four cards they kept,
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

  // A crew that kicks off on a Thursday gets that day's bounty too, on the trailhead, once they've joined.
  // It belongs to week 1 but keeps its own slot (`d`), since week 1 has its own Thursday bounty a week later.
  // It counts like any other step: it stamps week 1 (so it earns that week's pull) and shows on its postcard.
  const firstDayBounty = (kickoff) => weekday(kickoff) === 4;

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
  // The month's guesses about each friend: { [friend's pid]: guess }. A blank guess takes one back.
  // Friends who join later can be guessed about later in the month.
  const sealAbout = (st, pid, month, guesses) => edit(st, pid, (e) => {
    const c = crew(st);
    e.gf = e.gf || {};
    const mine = { ...(e.gf[month] || {}) };
    Object.entries(guesses || {}).forEach(([a, text]) => {
      if (a === pid || !c.includes(a)) throw new Error("not a friend");
      const g = clean(text, C.TRAILHEAD.limit);
      if (g) mine[a] = g; else delete mine[a];
    });
    if (Object.keys(mine).length) e.gf[month] = mine; else delete e.gf[month];
    if (!Object.keys(e.gf).length) delete e.gf;
  });
  // A dare can be swapped for another once a month.
  const swapDare = (st, pid, month) => edit(st, pid, (e) => {
    if (!dares(st, month).some((x) => x.pid === pid)) throw new Error("no dare");
    e.dx = e.dx || {}; e.dx[month] = 1;
  });
  // A crew shares one shuffle across devices. A stored answer fixes the week's
  // question, including pre-update answers which have no question number.
  // Every stage has a stable 100-week cycle. Offsets keep the optional
  // campfire choices away from Monday and Friday of the same week.
  function prompt(st, week, bank, offset = 0) {
    return C[bank][(hash(st.c + "." + bank) % 100 + (week - 1) * 37 + offset) % 100];
  }
  function fireQuestions(st, week, answer) {
    if (answer?.a && !answer.deep) return C.CAMPFIRE[(week - 1) % C.CAMPFIRE.length];
    return [prompt(st, week, "LIGHT", 50), prompt(st, week, "PERSONAL", 50), prompt(st, week, "DEEP")];
  }
  function trailIndex(st, week) {
    const answered = answers(st, week).filter((x) => x.t);
    if (answered.length) return answered.find((x) => C.TRAIL_QS[x.tq])?.tq ?? -1;
    const order = C.TRAIL_QS.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = hash(st.c + ".checkin." + i) % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order[(week - 1) % order.length];
  }
  function trailQuestion(st, week, answer) {
    const index = answer ? answer.tq : trailIndex(st, week);
    return C.TRAIL_QS[index] || C.ORIGINAL_QS[(week - 1) % C.ORIGINAL_QS.length];
  }
  const trailWord = (st, pid, week, word, key = "t") => edit(st, pid, (e) => {
    if (key === "m" || key === "j") {
      wk(e, week)[key] = clean(word, 60);
      return;
    }
    const entry = wk(e, week), index = trailIndex(st, week);
    entry.t = clean(word, 60);
    if (index >= 0) entry.tq = index;
  });
  const bounty = (st, pid, week, word) => edit(st, pid, (e) => { wk(e, week).photo = 1; wk(e, week).b = clean(word, C.BOUNTY.limit) || "📷"; });
  const firstBounty = (st, pid, word) => {
    if (!firstDayBounty(st.k)) throw new Error("no first-day bounty");
    return edit(st, pid, (e) => { wk(e, 1).d = clean(word, C.BOUNTY.limit) || "📷"; });
  };
  const vote = (st, pid, week, side) => edit(st, pid, (e) => { if (side !== 0 && side !== 1) throw new Error("bad vote"); wk(e, week).f = side; });
  // A step answered on a later day, from the catch-up: marked late on its line and in the look-back.
  const late = (st, pid, week, key) => edit(st, pid, (e) => { const w = wk(e, week); if (!(w.l || "").includes(key)) w.l = (w.l || "") + key; });
  const isLate = (st, pid, week, key) => ((((st.p[pid] || {}).w || {})[week] || {}).l || "").includes(key);
  const uphill = (st, pid, week, line) => edit(st, pid, (e) => { wk(e, week).personal = 1; wk(e, week).u = clean(line, C.FORK.limit); });
  function campfire(st, pid, week, { q, text, ok }) {
    if (![0, 1, 2].includes(q)) throw new Error("bad question");
    return edit(st, pid, (e) => {
      const w = wk(e, week); w.deep = 1; w.q = q; w.a = clean(text, C.CAMPFIRE_LIMIT);
      // Vulnerable never goes on the whole crew's postcard: saying yes puts it in the swap below instead.
      w.ok = ok && q !== 2 ? 1 : 0;
      if (ok && q === 2) w.go = 1; else delete w.go;
    });
  }
  // "I'll go there if you do": the friends whose vulnerable answers open to `pid` on Sunday. Null unless pid
  // put one in too; empty when nobody else did. An answer this phone never received (an older build left it
  // out of the link) has text null.
  function swapped(st, week, pid) {
    const all = answers(st, week).filter((x) => x.a && x.go);
    if (!all.some((x) => x.pid === pid)) return null;
    return all.filter((x) => x.pid !== pid).map((x) => ({ pid: x.pid, name: nameOf(st, x.pid), q: x.hidden ? null : fireQuestions(st, week, x)[x.q], text: x.hidden ? null : x.a }));
  }

  // A guess came true: on its reveal Sunday a friend vouches for someone else's guess (never their own).
  // One vouch is enough. `on` false takes it back. Lives in the voucher's own entry, like everything else.
  // `about` is the friend the guess was about; leave it out for a single guess sealed by an older build.
  const vouchKey = (winner, about) => (about ? `${winner}.${about}` : winner);
  function cameTrue(st, pid, month, winner, on = true, about = null) {
    if (pid === winner) throw new Error("not your own guess");
    if (!(about ? aboutOf(st, winner, month)[about] : guessOf(st, winner, month))) throw new Error("no guess");
    const key = vouchKey(winner, about);
    return edit(st, pid, (e) => {
      e.y = e.y || {};
      const list = (e.y[month] || []).filter((x) => x !== key);
      if (on) list.push(key);
      if (list.length) e.y[month] = list.sort(); else delete e.y[month];
      if (!Object.keys(e.y).length) delete e.y;
    });
  }
  // Who says a guess came true.
  const vouchers = (st, month, winner, about = null) => crew(st).filter((pid) => ((st.p[pid].y || {})[month] || []).includes(vouchKey(winner, about)));
  // ---------- the trail deck: pulls, prizes and each friend's binder ----------
  // Every card is drawn from the crew id, the week or month and the winner, so every phone agrees.
  const deck = (r) => C.CARDS.filter((c) => c.r === r);
  // Stamp a pack on the player’s week. Without one, replay the original draw exactly.
  const packNames = ["Trail Mail", "Twin Trails", "Pinecone Parade", "Lantern Legends"];
  function choosePack(st, pid, week, pack) {
    if (!Number.isInteger(pack) || !packNames[pack] || !Number.isInteger(week) || week < 1) return st;
    if (st.p[pid].w?.[week]?.pack != null || week <= (st.p[pid].kw || 0)) return st;
    return edit(st,pid,e => { wk(e,week).pack = pack; if (week%4 === 0) { e.mp = e.mp || {}; e.mp[week] = pack; } });
  }
  function packDeck(st,pid,week,r) {
    const pack = st.p[pid]?.w?.[week]?.pack ?? st.p[pid]?.mp?.[week];
    if (!Number.isInteger(pack) || !packNames[pack]) return deck(r).filter(c => c.n <= 50);
    return deck(r).filter(c => c.m === (pack < 2 ? "remote" : "in person")).filter((c,i) => i % 2 === pack % 2);
  }
  const cardNo = (n) => C.CARDS[n - 1];
  const giverOf = (st, w, h) => { const others = crew(st).filter((x) => x !== w); return others[h % others.length]; };
  const drawn = (st, w, giver, card, extra) => ({ pid: w, name: nameOf(st, w), giver, giverName: nameOf(st, giver), card: card.n, rarity: card.r,
    mode: card.m, icon: card.i, title: card.t, owed: card.o, text: C.owes(nameOf(st, giver), nameOf(st, w), card.o), ...extra });
  // A card's line as one phone reads it: "Rowan owes you a coffee", "You owe Mo a coffee".
  const lineFor = (x, me) => C.owes(x.giver === me ? "You" : x.giverName, x.pid === me ? "you" : x.name, x.owed);

  // Who stamped a week (did anything on the trail that week): the same "Stamped by" as the postcard.
  const STAMPS = ["m", "j", "t", "b", "d", "f", "a"];
  const stamped = (x) => STAMPS.some((k) => x[k] != null && x[k] !== "") || !!(x.v && Object.keys(x.v).length);
  const stampedIn = (st, week) => answers(st, week).filter(stamped).map((x) => x.pid);

  // Pick one of four: every pull and prize is offered as four different cards and its winner keeps one.
  // The four come from the same seed on every phone, so leaving and coming back shows the same four (no
  // rerolling), and the first of them is the card the single draw always gave: a pull nobody picked from
  // keeps that one. The pick rides in the winner's own entry: `pk` on the week's answers for a pull,
  // `pp: { [month]: { [about, or "-"]: index } }` for a prize. It can be made until the card goes into
  // the winner's binder (the week or month is claimed).
  const OFFER = 4;
  function four(pool, seed, first) {
    const out = [first];
    for (let i = 0; out.length < Math.min(OFFER, pool.length); i++) {
      const c = pool[hash(`${seed}.${i}`) % pool.length];
      if (!out.includes(c)) out.push(c);
    }
    return out;
  }
  const pickIn = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : null);
  // Only the first twelve legendaries have an alternate picture, so only those can come as one.
  const hasAlt = (c) => c.r === "l" && c.n <= 50;

  // The weekly pull, shown on the week's Sunday postcard: four common cards for everyone who stamped that
  // week, and each keeps one. Free, one each; a crew of one has nobody to give it, so no pulls.
  function pulls(st, week) {
    if (crew(st).length < 2) return [];
    return stampedIn(st, week).map((w) => {
      const commons = packDeck(st, w, week, "c");
      const h = hash(`${st.c}.pull.${week}.${w}`);
      const cards = four(commons, `${st.c}.offer.${week}.${w}`, commons[(h >>> 8) % commons.length]);
      const pk = pickIn(st.p[w]?.w?.[week]?.pk, cards.length);
      return drawn(st, w, giverOf(st, w, h), cards[pk ?? 0], { week, offer: cards.map((c) => c.n), kept: pk != null, open: pk == null && week > (st.p[w].kw || 0) });
    });
  }

  // The month's draw: each guess the crew says came true wins one rare or legendary card (C.ODDS),
  // owed by the friend the guess was about, offered as four of that tier to pick from. A single guess
  // from an older build draws its giver.
  function prizes(st, month) {
    // From the vouches themselves, so the cards still show in the month after the reveal, once the guesses
    // have left the link. Ordered like the reveal: each guess in turn, then any key left over.
    const keys = new Set(crew(st).flatMap((pid) => (st.p[pid].y || {})[month] || []));
    const order = guessesIn(st, month).map((g) => vouchKey(g.pid, g.about)).filter((k) => keys.has(k));
    const out = [];
    [...order, ...[...keys].filter((k) => !order.includes(k)).sort()].forEach((key) => {
      const [w, about = null] = key.split(".");
      if (!st.p[w] || (about && !st.p[about])) return;
      const by = vouchers(st, month, w, about).filter((x) => x !== w);
      if (!by.length) return;
      const h = hash(`${st.c}.prize.${month}.${w}${about ? "." + about : ""}`);
      const tier = (h >>> 4) % 100 < C.ODDS.legendary ? "l" : "r";
      const pool = packDeck(st, w, month * 4, tier);
      // A pack holds three legendaries; its other ones of the same kind (remote or in person) fill the four.
      const wide = pool.length >= OFFER ? pool : [...pool, ...deck(tier).filter((c) => c.m === pool[0].m && !pool.includes(c))];
      const cards = four(wide, `${st.c}.offer.${month}.${key}`, pool[(h >>> 12) % pool.length]);
      // A legendary sometimes comes as its alternate picture, the same on every phone.
      const shiny = tier === "l" && hash(`${st.c}.alt.${month}.${key}`) % 100 < C.ALT_ODDS;
      const pk = pickIn(st.p[w].pp?.[month]?.[about || "-"], cards.length);
      const card = cards[pk ?? 0];
      out.push(drawn(st, w, about || giverOf(st, w, h), card, { by, month, about, alt: shiny && hasAlt(card), shiny,
        offer: cards.map((c) => c.n), kept: pk != null, open: pk == null && month > (st.p[w].km || 0) }));
    });
    return out;
  }
  // Keep one of a pull's or prize's four cards (index 0 to 3). Only its winner can, once, before it's claimed.
  function keep(st, pid, x, i) {
    if (!x || x.pid !== pid) return st;
    const now = (x.month ? prizes(st, x.month).find((y) => y.pid === pid && y.about === (x.about || null))
      : pulls(st, x.week).find((y) => y.pid === pid));
    if (!now || !now.open || pickIn(i, now.offer.length) == null) return st;
    return edit(st, pid, (e) => {
      if (x.month) { e.pp = e.pp || {}; e.pp[x.month] = e.pp[x.month] || {}; e.pp[x.month][x.about || "-"] = i; }
      else wk(e, x.week).pk = i;
    });
  }
  // Who sealed any guess for a month: their guesses, or (once those leave the link) the mark trim leaves.
  const guessedIn = (st, month) => new Set([...guessesIn(st, month).map((x) => x.pid), ...crew(st).filter((pid) => (st.p[pid].gd || {})[month])]);
  // The month's dares: one each, only for a friend who sealed guesses and saw none come true.
  // A swap (`dx`) draws a different dare, the same on every phone.
  function dares(st, month) {
    const won = new Set(prizes(st, month).map((x) => x.pid));
    const guessed = guessedIn(st, month);
    return crew(st).filter((pid) => guessed.has(pid) && !won.has(pid)).map((pid) => {
      const n = C.DARES.length, h = hash(`${st.c}.dare.${month}.${pid}`);
      const swapped = !!((st.p[pid].dx || {})[month]);
      const i = swapped ? (h % n + 1 + ((h >>> 8) % (n - 1))) % n : h % n;
      const d = C.DARES[i];
      return { pid, name: nameOf(st, pid), dare: d.n, icon: d.i, title: d.t, text: d.x, swapped, month };
    });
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
  // The legendaries, in deck order: `ka` counts their alt-art pictures.
  const LEG = () => C.CARDS.filter((c) => c.r === "l").map((c) => c.n);
  const readKa = (ka) => { const out = new Array(C.CARDS.length).fill(0); String(ka || "").split("").forEach((ch, i) => { const n = LEG()[i]; if (n) out[n - 1] = parseInt(ch, 36) || 0; }); return out; };
  const writeKa = (a) => LEG().map((n) => Math.min(35, a[n - 1]).toString(36)).join("").replace(/0+$/, "");
  // Card counts, card 1 first, with `.alt`: how many of each came as the alt art.
  function binder(st, pid, upto) {
    const e = st.p[pid] || {};
    const n = readK(e.k); const alt = readKa(e.ka);
    // A pull or prize still waiting for its pick isn't in the binder yet.
    won(st, pid, (e.kw || 0) + 1, upto, (e.km || 0) + 1, Math.floor(upto / 4)).filter((x) => !x.open).forEach((x) => { n[x.card - 1] += 1; if (x.alt) alt[x.card - 1] += 1; });
    n.alt = alt;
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
      const n = readK(me.k); const alt = readKa(me.ka); got.forEach((x) => { n[x.card - 1] += 1; if (x.alt) alt[x.card - 1] += 1; });
      const k = writeK(n); if (k) me.k = k; else delete me.k;
      const ka = writeKa(alt); if (ka) me.ka = ka; else delete me.ka;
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
  // pid's guesses about each friend this month (only friends still in the crew).
  const aboutOf = (st, pid, month) => { const g = ((st.p[pid] || {}).gf || {})[month] || {}; const c = crew(st); const out = {};
    Object.keys(g).sort().forEach((a) => { if (a !== pid && c.includes(a) && g[a]) out[a] = g[a]; }); return out; };
  // Every guess sealed for the month, person by person: { pid (who guessed), about (or null), guess }.
  function guessesIn(st, month) {
    const out = [];
    const c = crew(st);
    c.forEach((a) => c.forEach((pid) => { const g = aboutOf(st, pid, month)[a]; if (g) out.push({ pid, about: a, guess: g }); }));
    sealed(st, month).forEach((pid) => out.push({ pid, about: null, guess: guessOf(st, pid, month) }));
    return out;
  }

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
    const lines = a.filter((x) => x.a && x.ok).map((x) => ({ pid: x.pid, name: nameOf(st, x.pid), q: fireQuestions(st, week, x)[x.q], text: x.a }));
    const stampedBy = a.filter(stamped).map((x) => x.pid);
    const m = monthOf(week);
    // The reveal goes person by person: the guesses about each friend, then any single guess an older build sealed.
    let reveal = null;
    if (isRevealWeek(week)) {
      const all = guessesIn(st, m).map((g) => ({ ...g, name: nameOf(st, g.pid) }));
      reveal = [...crew(st), null].map((a) => ({ about: a, name: a ? nameOf(st, a) : null, guesses: all.filter((g) => g.about === a) })).filter((x) => x.guesses.length);
    }
    return { week, place, lines, stamped: stampedBy, words: a.filter((x) => x.b).map((x) => ({ pid: x.pid, word: x.b })),
      firstWords: a.filter((x) => x.d).map((x) => ({ pid: x.pid, word: x.d })), reveal, voices: voices(st, week).filter((x) => x.key) };
  }

  // ---------- merging two copies ----------
  // Per player, the copy with the higher seq wins. Crew id and kickoff never change once set.
  function merge(a, b) {
    if (!a) return b; if (!b) return a;
    if (a.c !== b.c) return b; // a different crew: the opened bubble wins
    const out = { v: 1, c: a.c, k: a.k, h: a.h, p: {} };
    // The highest postcard week seen in a message survives opening older bubbles.
    const posted = Math.max(a.posted || 0, b.posted || 0);
    if (posted) out.posted = posted;
    new Set([...Object.keys(a.p), ...Object.keys(b.p)]).forEach((pid) => {
      const x = a.p[pid], y = b.p[pid];
      const win = !x ? y : !y ? x : ((y.s || 0) > (x.s || 0) ? y : x), lose = win === x ? y : x;
      const e = JSON.parse(JSON.stringify(win));
      // A bubble only carries the last KEEP_WEEKS weeks. Weeks the newer copy no longer carries come from
      // the older one (nobody ever takes back a whole week), so each phone keeps the trail for the look-back.
      if (lose && lose.w) Object.keys(lose.w).forEach((wk) => { if (!e.w || !(wk in e.w)) { e.w = e.w || {}; e.w[wk] = JSON.parse(JSON.stringify(lose.w[wk])); } });
      // A returned bubble may tie or outrank the local copy by sequence.
      for (const [wk, row] of Object.entries(e.w || {})) {
        const saved = lose?.w?.[wk];
        if (row.hidden && saved?.a && !saved.ok && !saved.hidden) {
          row.a = saved.a;
          row.q = saved.q;
          delete row.hidden;
        }
      }
      out.p[pid] = e;
    });
    return out;
  }

  // Before sending: drop weeks older than the last KEEP_WEEKS so the link stays small.
  function trim(st, currentWeek, keep = KEEP_WEEKS) {
    const next = JSON.parse(JSON.stringify(st));
    Object.values(next.p).forEach((e) => {
      // Guesses from months before this one have been revealed already (on that month's last postcard).
      const month = monthOf(currentWeek);
      // Last month's guesses leave a one-digit mark (`gd`) so its dares still show until the next reveal.
      const mark = (m) => { if (Number(m) === month - 1) { e.gd = e.gd || {}; e.gd[m] = 1; } };
      if (e.gd) { Object.keys(e.gd).forEach((m) => { if (Number(m) < month - 1) delete e.gd[m]; }); }
      if (month > 1 && e.th) { mark(1); delete e.th; }
      if (e.g) Object.keys(e.g).forEach((m) => { if (Number(m) < month && e.g[m]) mark(m); });
      if (e.gf) Object.keys(e.gf).forEach((m) => { if (Number(m) < month && Object.keys(e.gf[m] || {}).length) mark(m); });
      if (e.gd && !Object.keys(e.gd).length) delete e.gd;
      if (e.g) { Object.keys(e.g).forEach((m) => { if (Number(m) < month) delete e.g[m]; }); if (!Object.keys(e.g).length) delete e.g; }
      if (e.gf) { Object.keys(e.gf).forEach((m) => { if (Number(m) < month) delete e.gf[m]; }); if (!Object.keys(e.gf).length) delete e.gf; }
      if (e.dx) { Object.keys(e.dx).forEach((m) => { if (Number(m) < month - 1) delete e.dx[m]; }); if (!Object.keys(e.dx).length) delete e.dx; }
      // Prize cards stay in the link through the month after their reveal, so the crew can still see who owes what.
      if (e.y) { Object.keys(e.y).forEach((m) => { if (Number(m) < month - 1) delete e.y[m]; }); if (!Object.keys(e.y).length) delete e.y; }
      if (e.pp) { Object.keys(e.pp).forEach((m) => { if (Number(m) < month - 1) delete e.pp[m]; }); if (!Object.keys(e.pp).length) delete e.pp; }
      if (!e.w) return;
      if (e.mp) Object.keys(e.mp).forEach(w => { if (Number(w) + 4 < currentWeek) delete e.mp[w]; });
      Object.keys(e.w).forEach((w) => { if (Number(w) <= currentWeek - keep) delete e.w[w]; });
    });
    return next;
  }

  const api = {
    MAX_CREW, beatOn, isRevealWeek, firstDayBounty, firstBounty, monthOf, revealWeekOf, guessWindow, guessOf, firstSunday, addDays, daysBetween, weekday, forkPlaces, placeOrder,
    packNames, choosePack, packDeck, newCrew, join, seal, sealAbout, aboutOf, guessesIn, cameTrue, vouchers, prizes, dares, swapDare, lineFor, pulls, keep, OFFER, binder, claim, cardNo, stampedIn, prompt, fireQuestions, trailQuestion, trailWord, bounty, vote, uphill, late, isLate, campfire, swapped, voice, voiceKey, voices, dayNo, VOICE_MAX,
    pids, crew, nameOf, who, sealed, freeCats, answers, forkResult, postcard, merge, trim, hash, me,
  };
  root.SP_GAME = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
