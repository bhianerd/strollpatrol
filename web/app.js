// The game's screens inside iMessage. The native extension loads this page from the app bundle and
// talks to it through a small bridge:
//   native -> page: SP_APP.load({ token, saved, crews, me, chat, today, mode, playground })
//                   crews: { [crew id]: { token, me } }, this phone's saved copy of every crew it has played,
//                   and which player this phone was in it
//                   SP_APP.setMode("compact" | "expanded")
//   page -> native: { type: "send", token, bubble: { key, image, caption, sub, summary } }
//                   { type: "save", token, crew, pid }  this phone's full copy for this chat (its passport),
//                                                which crew it is and which player this phone is in it
//                   { type: "expand" }           ask Messages for the tall sheet
//                   { type: "photo" }            open the photo picker; the photo goes in the chat as itself
//                   { type: "text", text }       put a line in the compose field for the person to send
//   voice stamps (their own bridge, "voice", in both the iMessage app and the playground):
//   page -> native: { type: "record", max }        start recording (asks for the mic the first time)
//                   { type: "stop" }               stop recording, or stop playing
//                   { type: "preview" }            play back the take that isn't saved yet
//                   { type: "save", id, key }      encrypt the take with key and keep it as stamp id
//                   { type: "play", id, key }      fetch, decrypt and play stamp id
//                   { type: "forget", id }         delete a stamp this phone saved (a redo replaced it)
//   native -> page: SP_APP.voice({ kind, ... })    kind: recording { secs } | recorded { secs } | short |
//                   denied | saved { id, secs } | noicloud | failed | playing { id } | ended { id } | missing { id }
//   tester log (its own bridge, "tester", in the iMessage app only; see native/Shared/TesterLog.swift):
//   native -> page: SP_APP.tester({ ask, name })   ask: show the one-time "Ranger sign-in" card first
//   page -> native: { name }                       the first name typed, or null for Skip
// Everything friends typed is shown with textContent, never as HTML.
(function (root) {
  const C = root.SP_CONTENT, G = root.SP_GAME, K = root.SP_CODEC;
  const ART = "art/";

  // ---------- bridge ----------
  function post(msg) {
    const wk = root.webkit && root.webkit.messageHandlers && root.webkit.messageHandlers.sp;
    if (wk) wk.postMessage(msg);
    else if (typeof root.SP_HOST === "function") root.SP_HOST(msg);
  }

  // Voice stamps have their own bridge. Without one (a plain browser, the tests) the playground's
  // stand-in answers through SP_HOST.
  function voicePost(msg) {
    const wk = root.webkit && root.webkit.messageHandlers && root.webkit.messageHandlers.voice;
    if (wk) wk.postMessage(msg);
    else if (typeof root.SP_HOST === "function") root.SP_HOST(Object.assign({}, msg, { type: "voice." + msg.type }));
  }

  // The tester log's answer. Without the native bridge (a plain browser, the tests) it goes to SP_HOST.
  function testerPost(msg) {
    const wk = root.webkit && root.webkit.messageHandlers && root.webkit.messageHandlers.tester;
    if (wk) wk.postMessage(msg);
    else if (typeof root.SP_HOST === "function") root.SP_HOST(Object.assign({ type: "tester" }, msg));
  }

  // ---------- tiny DOM helper ----------
  function h(tag, props, ...kids) {
    const el = root.document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else if (k in el && k !== "list") el[k] = v;
      else el.setAttribute(k, v);
    });
    kids.flat(Infinity).forEach((c) => { if (c != null && c !== false) el.append(c.nodeType ? c : String(c)); });
    return el;
  }
  const img = (file, cls, alt) => h("img", { src: ART + file, class: cls, alt: alt || "" });
  const catArt = (st, pid) => { const e = st.p[pid]; const c = e && C.CATS.find((x) => x.id === e.c); return c ? c.art : "capy-plain.png"; };

  // "Sam", "Sam and Lee", "Sam, Lee and Kit". Never a count of who's missing.
  function joinNames(list) {
    if (list.length <= 1) return list.join("");
    return list.slice(0, -1).join(", ") + " and " + list[list.length - 1];
  }
  const namesOf = (st, ids) => ids.map((p) => G.nameOf(st, p));
  const verb = (ids, one, many) => (ids.length === 1 ? one : many);

  // ---------- state ----------
  const S = { st: null, me: null, chat: null, today: null, mode: "expanded", playground: false, draft: {}, sent: null,
    mic: { state: "idle" }, playing: null, queue: [], askTester: false, testerName: "", binder: false, past: false, dealt: {}, micHint: false };
  const beatNow = () => G.beatOn(S.st.k, S.today);
  const mine = () => (S.st && S.st.p[S.me]) || null;
  const inCrew = () => { const e = mine(); return !!(e && e.c); };
  const mineWeek = (week) => ((mine() || {}).w || {})[week] || {};

  // Catch-up: a step of this week whose day has passed and that you haven't done stays open until the
  // week's postcard (Sunday), so forgetting Thursday doesn't lock you out of it.
  const CATCH = [["mon", "Monday icebreaker", "m", 6], ["tue", "Tuesday story", "j", 5], ["trail", "Wednesday plans", "t", 4], ["bounty", "Thursday bounty", "b", 3], ["fork", "Friday vote", "f", 2], ["campfire", "Saturday campfire", "a", 1]];
  // A Thursday kickoff's own bounty (week 1 only): open from the day after kickoff until week 1's postcard.
  const FIRST = ["bounty0", "First-day bounty", "d"];
  function missed() {
    if (!S.st || !inCrew()) return [];
    const { week, beat } = beatNow();
    if (beat === "trailhead") return [];
    const sunday = G.addDays(G.firstSunday(S.st.k), 7 * (week - 1));
    const my = mineWeek(week);
    // c[3]: days before Sunday of that step's last day (Monday for the icebreaker).
    const firstOpen = week === 1 && G.firstDayBounty(S.st.k) && S.today > S.st.k && (my.d == null || my.d === "") ? [FIRST] : [];
    return [...firstOpen, ...CATCH.filter((c) => { const last = G.addDays(sunday, -c[3]); return last < S.today && last > S.st.k && (my[c[2]] == null || my[c[2]] === ""); })]
      .map(([beat, label]) => ({ beat, label }));
  }
  const catching = () => (S.draft.catch && (missed().some((m) => m.beat === S.draft.catch) || S.sent === S.draft.catch) ? S.draft.catch : null);
  function catchUp() {
    const list = missed();
    if (!list.length) return null;
    return h("div", { class: "card catch" }, h("b", {}, "Missed a day this week?"),
      h("p", { class: "sub", style: "margin:4px 0 6px" }, "There's still time before Sunday's postcard."),
      ...list.map((m) => h("button", { class: "ghost", onclick: () => { S.draft = { catch: m.beat }; S.sent = null; render(); root.scrollTo && root.scrollTo(0, 0); } }, m.label)));
  }

  // Openings and sends still running (they wait on compression): the tests wait for them to finish.
  let pending = 0; const settledWaiters = [];
  function track(p) {
    pending++;
    const done = () => { if (--pending === 0) settledWaiters.splice(0).forEach((r) => r()); };
    p.then(done, done);
    return p;
  }
  const settled = () => (pending ? new Promise((r) => settledWaiters.push(r)) : Promise.resolve());

  let loads = 0; // each opening's number: only the newest one's result goes on screen
  async function load(opts) {
    const seq = ++loads;
    S.confirmReset = false; S.previous = false; S.pendingCard = null;
    // Messages can open us again in the same chat without a new bubble, e.g. after the microphone question
    // or a trip to another app. Then the bubble it hands over can be missing or older than what's on screen,
    // so keep the trail, the half-done answer and the voice take instead of starting over.
    const again = !!(S.st && opts.chat && opts.chat === S.chat && opts.me === S.opened && opts.today === S.today);
    S.opened = opts.me; S.me = opts.me; S.today = opts.today; S.mode = opts.mode || "expanded"; S.playground = !!opts.playground; S.chat = opts.chat || null;
    if (!again) {
      S.invite = null; S.out = null; S.toolsOpen = false;
      S.draft = {}; S.sent = null; S.binder = false; S.past = false;
      if (S.mic.state === "recording" || S.playing) voicePost({ type: "stop" });
      S.mic = { state: "idle" }; S.playing = null; S.queue = [];
    }
    const fromBubble = await K.decode(opts.token);
    let fromPhone = await K.decode(opts.saved);
    // Messages doesn't always hand over the same chat ids, so this chat's saved copy can go missing.
    // A tapped bubble names its crew: find this phone's copy of that crew by the crew's id instead.
    const crews = opts.crews || {};
    if (fromBubble && (!fromPhone || fromPhone.c !== fromBubble.c) && crews[fromBubble.c]) {
      const x = await K.decode(crews[fromBubble.c].token);
      if (x && x.c === fromBubble.c) fromPhone = x;
    }
    // Messages often opens us twice for one tap (becoming active, then the selected bubble). Both
    // loads run at once; an older one finishing last must not replace the newer one's trail.
    if (seq !== loads) return view();
    let st = fromBubble && fromPhone && fromBubble.c === fromPhone.c ? G.merge(fromPhone, fromBubble) : (fromBubble || fromPhone);
    if (again && (!st || st.c === S.st.c)) st = G.merge(S.st, st);
    // Messages can also hand this phone a new player id (after the app is turned off and on, or
    // reinstalled). If this phone has played this crew before, it's still the same player.
    const was = st && crews[st.c] && crews[st.c].me;
    if (st && !st.p[S.me] && was && st.p[was]) S.me = was;
    if (st) {
      const last = G.beatOn(st.k, S.today).week - 1;
      const openedCard = fromBubble && opts.key === st.c + "." + last + ".postcard";
      const posted = Math.max(st.posted || 0, (opts.receipts || {})[st.c] || 0, openedCard ? last : 0);
      if (posted) st.posted = posted;
      S.previous = !!(openedCard && last > 0 && G.weekday(S.today) === 1 && st.p[S.me]);
    }
    if (S.invite && S.invite.crew !== st?.c) S.invite = null;
    S.st = st;
    // Keep this phone's copy up to date with what it was opened with, so a crew that only reached this
    // phone in a bubble survives Messages closing the app before this phone sends anything.
    if (S.st) { const full = await K.encode(S.st); if (full !== opts.saved) post({ type: "save", token: full, crew: S.st.c, pid: S.me }); }
    render();
    return view();
  }
  function setMode(mode) { S.mode = mode; render(); }

  const send = (next, beat, extra) => track(sendNow(next, beat, extra));
  async function sendNow(next, beat, extra) {
    const week = G.beatOn(next.k, S.today).week;
    // An answer from the catch-up goes in marked late, so its line says so.
    const lateKey = S.draft.catch === beat && catching() ? ([...CATCH, FIRST].find((c) => c[0] === beat) || [])[2] : null;
    if (lateKey) next = G.late(next, S.me, week, lateKey);
    next = G.claim(next, S.me, week - 1); // finished weeks' pulls and prizes go into your own binder
    const card = beat === "postcard";
    const target = card && S.previous ? week - 1 : week;
    const seq = loads;
    const full = await K.encode(next);
    let token;
    try { token = await K.encodeForLink(card ? { ...next, posted: target } : next, week, G); } catch (e) { toast("That's too much to fit in one message. Try shortening it."); return; }
    if (seq !== loads) return;
    if (card) {
      if (S.pendingCard) return;
      S.pendingCard = next.c + "." + target + ".postcard";
    }
    S.st = next;
    post({ type: "save", token: full, crew: next.c, pid: S.me });
    const bubble = bubbleFor(next, target, ["mon", "tue"].includes(beat) ? "trail" : beat, extra);
    if (beat === "trailhead") {
      S.invite = { key: bubble.key, crew: next.c, state: root.webkit?.messageHandlers?.sp ? "sending" : "sent" };
    } else S.invite = null;
    S.out = card || beat === "trailhead" ? null : { key: bubble.key, crew: next.c, beat, extra };
    post({ type: "send", token, bubble });
    if (card) {
      if (root.webkit?.messageHandlers?.sp) render();
      else cardResult({ key: S.pendingCard, sent: true });
      return;
    }
    const c = S.draft.catch; S.sent = beat; S.draft = c ? { catch: c } : {}; // a catch-up stays open to show it went in
    render();
  }

  function cardResult({ key, sent, composed }) {
    if (!key || key !== S.pendingCard || !S.st) return;
    S.pendingCard = null;
    if (sent) {
      S.st.posted = Number(key.split(".").at(-2));
      S.sent = "postcard";
    }
    render();
    if (!sent) toast(composed ? "Tap the send arrow in Messages." : "Couldn't send. Try again.");
  }

  // What the bubble in the chat shows for each beat.
  const BEAT_ART = { trailhead: "capy-plain.png", trail: "capy-postcard-svg.png", bounty: "react-cat-tux-happy.png", fork: "capy-lantern-svg.png", campfire: "react-capy-plain-sleep.png" };
  function bubbleFor(st, week, beat, extra) {
    const key = `${st.c}.${week}.${beat}${extra?.step ? "_" + extra.step : ""}`;
    const ids = (k) => G.who(st, week, k);
    let caption, sub, image = BEAT_ART[beat];
    if (beat === "trailhead") {
      const c = G.crew(st);
      caption = c.length < G.MAX_CREW ? "Tap to join Stroll Patrol" : "Stroll Patrol · Crew complete";
      sub = `${joinNames(namesOf(st, c))} ${verb(c, "is", "are")} on the trail`;
      image = welcomeArt;
    }
    else if (beat === "trail") { const d = ids(extra?.step || "t"); caption = "On the trail"; sub = `${joinNames(namesOf(st, d))} checked in`; }
    else if (beat === "bounty") { const d = ids("b"); caption = C.BOUNTY.title; sub = `${joinNames(namesOf(st, d))} found something`; }
    else if (beat === "bounty0") { const d = ids("d"); caption = C.BOUNTY.title; sub = `${joinNames(namesOf(st, d))} found something on day one`; image = BEAT_ART.bounty; }
    else if (beat === "fork") {
      const r = G.forkResult(st, week); const pl = r.places.map((id) => C.PLACES.find((p) => p.id === id).name);
      caption = `${pl[0]} or ${pl[1]}?`; sub = `${joinNames(namesOf(st, ids("f")))} picked a way`;
    } else if (beat === "campfire") { const d = ids("a"); caption = "Campfire"; sub = `${joinNames(namesOf(st, d))} sat by the fire`; }
    let cats = beat === "trailhead" ? crewCats(st) : undefined;
    if (beat === "postcard") { const pc = G.postcard(st, week); image = pc.place.art; caption = `Postcard from ${pc.place.name}`; sub = `Week ${week}`; cats = crewCats(st); }
    if (beat === "cametrue") { const pz = G.prizes(st, G.monthOf(week)).find((x) => extra && x.pid === extra.winner && x.about === (extra.about || null)); caption = pz ? `${pz.name}'s guess came true` : "A guess came true"; sub = !pz ? "On this week's postcard" : pz.open ? `${pz.name} opens four ${C.RARITY[pz.rarity].toLowerCase()} cards ${pz.giverName} owes them` : `${C.RARITY[pz.rarity]} card: ${pz.text}`; image = "capy-plain.png"; }
    if (beat === "dare") { const dr = G.dares(st, G.monthOf(week)).find((x) => x.pid === S.me); caption = dr ? `${dr.name} swapped their dare` : "A dare got swapped"; sub = dr ? `New dare: ${dr.text}` : "On this week's postcard"; image = "capy-plain.png"; }
    if (beat === "seal") { caption = "Guesses got sealed"; sub = `Sealed until week ${G.guessWindow(st.k, S.today).reveal}`; image = "capy-plain.png"; }
    if (extra && extra.caption) caption = extra.caption;
    const b = { key, image, caption, sub, summary: caption };
    if (cats) b.cats = cats;
    return b;
  }

  // ---------- which screen ----------
  function view() {
    if (!S.st) return "start";
    if (!inCrew()) return Object.keys(S.st.p).length >= G.MAX_CREW ? "full" : "join";
    const step = catching() || beatNow().beat;
    return ["mon", "tue"].includes(step) ? "trail" : step;
  }

  // ---------- screens ----------
  function render() {
    const app = root.document.getElementById("app");
    root.document.body.classList.toggle("compact", S.mode === "compact");
    app.replaceChildren(S.mode === "compact" ? peek() : screen());
  }
  const SCREENS = { start: () => pickCat(true), join: () => pickCat(false), full: fullScreen, trailhead, trail, bounty, bounty0, fork, campfire, postcard };
  // Screens that carry the trail mic underneath: every day of the trail once you're in the crew.
  const MIC_ON = ["trailhead", "trail", "bounty", "bounty0", "fork", "campfire", "postcard"];
  function screen() {
    if (S.askTester) return testerCard();
    if (S.confirmReset) return h("section", { class: "card" },
      h("h2", {}, "Reset this trail?"),
      h("p", {}, "This clears the trail for this chat on this phone. Older history and cards saved only here may be lost. Your friends and messages stay unchanged."),
      h("p", {}, "Open a recent trail message to rejoin, or start a new trail."),
      h("button", { class: "ghost", onclick: () => { S.confirmReset = false; render(); } }, "Cancel"),
      h("button", { class: "primary", onclick: () => {
        post({ type: "reset", crew: S.st.c, chat: S.chat });
        load({ me: S.opened, today: S.today, mode: S.mode, playground: S.playground });
      } }, "Reset on this phone"));
    if (S.previous && inCrew()) {
      const card = postcard();
      card.prepend(h("button", { class: "ghost back", onclick: () => {
        S.previous = false; render(); root.scrollTo?.(0, 0);
      } }, "← Back to Monday"));
      return card;
    }
    if (S.binder && inCrew()) return binderView();
    if (S.past && inCrew()) return pastView();
    const v = view(); const el = SCREENS[v]();
    const out = outStatus(); if (out) el.prepend(out);
    if (v !== "trailhead" && inCrew()) {
      const status = inviteStatus();
      if (status) el.prepend(status);
    }
    if (catching()) {
      el.prepend(h("button", { class: "ghost back", onclick: () => { S.draft = {}; S.sent = null; render(); root.scrollTo && root.scrollTo(0, 0); } }, "← Back to today"));
      return el;
    }
    // While you write by the fire, nothing else is on screen (except a voice stamp you're in the middle of).
    if (v === "campfire" && inCrew() && writing()) {
      const m = S.mic.state === "idle" ? null : trailMic(v);
      if (m) el.append(m);
      return el;
    }
    if (inCrew() && G.weekday(S.today) === 1 && beatNow().week > 1 && (S.st.posted || 0) < beatNow().week - 1) {
      el.prepend(h("button", { class: "ghost", onclick: () => {
        S.previous = true; render(); root.scrollTo?.(0, 0);
      } }, "View Sunday's postcard"));
    }
    const cu = catchUp(); if (cu) el.insertBefore(cu, el.querySelector(":scope > .sendbar"));
    if (MIC_ON.includes(v)) { const g = sealLater(); if (g) el.insertBefore(g, el.querySelector(":scope > .sendbar")); }
    if (MIC_ON.includes(v)) { const pk = pickNote(); if (pk) el.insertBefore(pk, el.querySelector(":scope > .sendbar")); }
    if (MIC_ON.includes(v)) { const pz = prizeNote(); if (pz) el.insertBefore(pz, el.querySelector(":scope > .sendbar")); }
    if (MIC_ON.includes(v)) { const b = binderButton(); if (b) el.insertBefore(b, el.querySelector(":scope > .sendbar")); }
    if (MIC_ON.includes(v)) { const b = pastButton(); if (b) el.insertBefore(b, el.querySelector(":scope > .sendbar")); }
    if (MIC_ON.includes(v)) { const m = trailMic(v); if (m) el.insertBefore(m, el.querySelector(":scope > .sendbar")); } // Send stays last
    if (S.st) {
      const reset = h("button", { class: "ghost small", onclick: () => {
        S.confirmReset = true; render(); root.scrollTo?.(0, 0);
      } }, "Reset this trail");
      if (v === "join") el.querySelector(".guide").append(reset);
      else el.insertBefore(reset, el.querySelector(":scope > .sendbar"));
    }
    if (v === "trailhead") {
      const extras = h("details", { class: "guide" }, h("summary", {}, "Voice notes, cards & settings"));
      for (const child of el.querySelectorAll(":scope > .mic, :scope > .binderbtn, :scope > .ghost")) extras.append(child);
      extras.open = S.toolsOpen || S.mic.state !== "idle";
      extras.ontoggle = () => { if (extras.isConnected) S.toolsOpen = extras.open; };
      el.append(extras);
    }
    return el;
  }

  function peek() {
    if (S.askTester) return h("div", { class: "peek" }, img("capy-lantern-svg.png", "", ""),
      h("div", { style: "flex:1" }, h("b", {}, "Ranger sign-in"), h("span", {}, "One quick thing before the trail")),
      h("button", { class: "primary", style: "width:auto;padding:10px 16px;margin:0", onclick: () => post({ type: "expand" }) }, "Open"));
    const v = view();
    const T = { start: ["Start a trail", "Daily questions with friends"], join: ["Join the trail", "Pick a cat to play along"], full: ["This trail is full", "Four is the most"],
      trailhead: firstDayToday() ? ["Trailhead", "It's Thursday: the bounty's open"] : ["Trailhead", "The trail opens tomorrow"], bounty0: ["First-day bounty", "What's in front of you?"], trail: ["On the trail", "One quick question"], bounty: ["Thursday bounty", "A photo from your day"],
      fork: ["Friday fork", "Pick where the postcard happens"], campfire: ["Campfire", "One question, if you want"], postcard: ["Sunday postcard", "This week, all together"] }[v];
    return h("div", { class: "peek" }, img(v === "postcard" ? G.postcard(S.st, beatNow().week).place.art : BEAT_ART[v] || "capy-plain.png", "", ""),
      h("div", { style: "flex:1" }, h("b", {}, T[0]), h("span", {}, T[1])),
      h("button", { class: "primary", style: "width:auto;padding:10px 16px;margin:0", onclick: () => post({ type: "expand" }) }, v === "start" ? "Start" : v === "join" ? "Join" : "Open"));
  }

  // ---------- tester log: the one-time name question ----------
  // Test builds only (TestFlight). Public-link testers show as Anonymous, so the ranger asks for a first name
  // once. What gets sent is said on the card itself.
  function testerCard() {
    const d = S.draft;
    const field = h("input", { type: "text", maxLength: 40, value: d.tester || "", placeholder: "First name", autocomplete: "given-name",
      oninput: (e) => { d.tester = e.target.value; btn.disabled = !e.target.value.trim(); } });
    const answer = (name) => { S.askTester = false; S.testerName = name || ""; d.tester = undefined; testerPost({ name: name || null }); render(); };
    const btn = h("button", { class: "primary", disabled: !(d.tester || "").trim(), onclick: () => answer(field.value.trim().slice(0, 40)) }, "Sign the trail log");
    return h("section", { class: "tester" },
      hero("capy-lantern-svg.png", "Ranger sign-in", "Welcome to the test trail! What's your first name?", "Test build", ""),
      h("label", { class: "fld" }, "First name", field),
      btn,
      h("button", { class: "ghost", onclick: () => answer(null) }, "Skip"),
      h("p", { class: "fine" }, "Each time you open Stroll Patrol, this test build notes your first name, the app's build, your phone model and iOS version, so whoever runs the test knows which build you're on. Nothing from your chats or answers."));
  }
  // What the native side says: ask the question, and the name if one was given.
  function tester(ev) {
    S.askTester = !!(ev && ev.ask);
    if (ev && typeof ev.name === "string") S.testerName = ev.name.slice(0, 40);
    render();
  }

  // The postcard scenes leave the ground open; the crew's own cats are drawn on top, so every
  // crew sees itself at the place. Same layout as Card.image on the native side.
  const crewCats = (st) => G.crew(st).map((pid) => catArt(st, pid));
  function scene(p) {
    return h("div", { class: "scene" }, img(p.art, "front", p.name),
      h("div", { class: "crewcats" }, crewCats(S.st).map((a) => img(a, "", ""))));
  }

  function faces(ids, label) {
    if (!ids.length) return null;
    return h("div", { class: "faces" }, ids.map((p) => img(catArt(S.st, p), "", G.nameOf(S.st, p))), h("span", {}, label || joinNames(namesOf(S.st, ids))));
  }
  function hero(art, title, sub, tagText, tagCls) {
    return h("div", { class: "hero" }, img(art), h("div", {}, tagText ? h("span", { class: "tag " + (tagCls || "") }, tagText) : null, h("h2", {}, title), sub ? h("p", { class: "sub" }, sub) : null));
  }
  function counted(el, limit) {
    const c = h("div", { class: "count" }, `${el.value.length}/${limit}`);
    el.addEventListener("input", () => { c.textContent = `${el.value.length}/${limit}`; });
    return c;
  }
  const weekTag = (week) => (G.isRevealWeek(week) ? ["Week " + week + " · reveal", "d4"] : ["Week " + week, ""]);

  // The preview and the invitation use the same scene. No trail exists until Send.
  const welcomeArt = "postcard-sunflower-meadow.png";
  function welcomeScene(cats) {
    return h("div", { class: "scene welcome-scene", "aria-hidden": "true" },
      img(welcomeArt, "front"),
      h("div", { class: "crewcats" }, cats.map((art) => img(art))));
  }

  function pickCat(starting) {
    const d = S.draft;
    const others = starting ? [] : G.crew(S.st);
    const free = starting ? C.CATS.map((c) => c.id) : G.freeCats(S.st, S.me);
    if (!free.includes(d.cat)) d.cat = free[0];
    if (d.name == null && S.testerName) d.name = S.testerName.slice(0, C.NAME_LIMIT);
    const selected = () => C.CATS.find((c) => c.id === d.cat);
    const scene = welcomeScene(others.map((p) => catArt(S.st, p)).concat(selected().art));
    const label = h("span", { class: "catname", "aria-live": "polite" }, selected().name);
    const grid = h("div", { class: "catgrid", role: "group", "aria-label": "Pick your cat" },
      C.CATS.map((c) => h("button", {
        type: "button", disabled: !free.includes(c.id), "aria-label": c.name,
        "aria-pressed": String(d.cat === c.id),
        onclick: () => {
          d.cat = c.id;
          label.textContent = c.name;
          scene.querySelector(".crewcats img:last-child").src = ART + c.art;
          for (const button of grid.children) button.setAttribute("aria-pressed", String(button.getAttribute("aria-label") === c.name));
        },
      }, img(c.art))));
    const name = h("input", { type: "text", maxLength: C.NAME_LIMIT, value: d.name || "", enterKeyHint: "done",
      placeholder: "What friends call you", oninput: (e) => { d.name = e.target.value; },
      onkeydown: (e) => { if (e.key === "Enter") e.target.blur(); } });
    const go = h("button", { class: "primary", onclick: async () => {
      if (go.disabled) return;
      go.disabled = true;
      try {
        const player = { cat: d.cat, name: name.value };
        const trail = starting ? G.newCrew({ ...player, crewId: G.hash(S.me + S.today + Math.random()).toString(36), today: S.today, host: S.me })
          : G.join(S.st, S.me, player);
        await send(trail, "trailhead");
      } finally { go.disabled = false; }
    } }, starting ? "Send invite to this chat" : "Join & notify the chat");
    return h("section", { class: "welcome" },
      scene,
      h("h2", {}, starting ? "Start a trail" : "Join the trail"),
      others.length ? faces(others, `${joinNames(namesOf(S.st, others))} ${verb(others, "is", "are")} already here`) : null,
      h("p", { class: "intro" }, "Swap answers and photos in Messages, one minute a day. Open a group postcard on Sundays."),
      h("div", { class: "choose" }, h("b", {}, "Pick your cat"), label),
      grid,
      h("label", { class: "fld" }, "Your name ", h("span", {}, "(optional)"), name),
      go,
      h("p", { class: "fine" }, starting ? "Up to 4 people, including you. Friends tap the invite to join." : "Your cat and name will appear in this chat."),
      h("details", { class: "guide" }, h("summary", {}, "How does it work?"), weekGuide()));
  }

  function weekGuide() {
    return h("div", { class: "route" }, [
      ["Mon–Wed", "Break the ice, swap stories and make plans."],
      ["Thu–Fri", "Share a photo and vote on the postcard destination."],
      ["Sat", "Pick a campfire question. You choose whether to share your answer."],
      ["Sun", "Open the postcard. Play once during the week to earn a card with a friend."],
    ].map(([when, what]) => h("div", {}, h("b", {}, when), h("span", {}, what))),
    h("p", {}, "Tap the latest trail message to return. Missed a day? Catch up before Sunday’s postcard."));
  }

  // The month whose guess is open today (month 1 for a new crew), and how to ask for it.
  const guessWin = () => (S.st ? G.guessWindow(S.st.k, S.today) : { month: 1, reveal: 4, fresh: true });

  // One short box per friend, filled from the draft so a re-render keeps what's typed. Any box can stay empty.
  function guessBoxes(friends) {
    const d = S.draft; d.guesses = d.guesses || {};
    return friends.map((pid) => {
      const ta = h("textarea", { class: "about-guess", rows: 2, maxLength: C.TRAILHEAD.limit, value: d.guesses[pid] || "", placeholder: `Your guess about ${G.nameOf(S.st, pid)}`,
        oninput: (e) => { d.guesses[pid] = e.target.value; } });
      return h("label", { class: "fld guessfld" }, `About ${G.nameOf(S.st, pid)}`, ta, counted(ta, C.TRAILHEAD.limit));
    });
  }
  const typedGuesses = (friends) => { const g = S.draft.guesses || {}; const out = {}; friends.forEach((pid) => { if ((g[pid] || "").trim()) out[pid] = g[pid]; }); return out; };

  function fullScreen() {
    return h("section", {}, hero("capy-plain.png", "This trail is full", "Four friends is the most a trail can hold. Open Stroll Patrol in a different chat to start your own."),
      faces(G.crew(S.st)));
  }

  // Your own sealed guesses stay on every day's screen until the reveal, so you don't forget them.
  // Only you see them; friends see them on the reveal postcard.
  function yourGuesses(mine, legacy, reveal) {
    const lines = Object.entries(mine).map(([a, g]) => h("p", {}, h("b", {}, `About ${G.nameOf(S.st, a)}: `), g));
    if (legacy) lines.push(h("p", {}, legacy));
    return h("div", { class: "card yourguess" }, h("b", {}, lines.length > 1 ? "Your sealed guesses" : "Your sealed guess"), lines,
      h("p", { class: "fine" }, lines.length > 1
        ? (S.sent === "seal" ? `Sealed. Nobody else sees them until week ${reveal}.` : `Only you can see these until week ${reveal}.`)
        : (S.sent === "seal" ? `Sealed. Nobody else sees it until week ${reveal}.` : `Only you can see this until week ${reveal}.`)));
  }

  // On every day's screen: your sealed guesses, and a way to guess about any friend you haven't yet
  // (skipped at the Trailhead, joined late, a friend who joined after you, or a new month). Never locked out.
  function sealLater() {
    if (!inCrew()) return null;
    const win = guessWin(); const d = S.draft;
    const mine = G.aboutOf(S.st, S.me, win.month); const legacy = G.guessOf(S.st, S.me, win.month);
    const missing = G.crew(S.st).filter((x) => x !== S.me && !mine[x]);
    const parts = [];
    if (Object.keys(mine).length || legacy) parts.push(yourGuesses(mine, legacy, win.reveal));
    if (missing.length) {
      const any = Object.keys(mine).length || legacy;
      const label = any ? `Add a guess about ${joinNames(namesOf(S.st, missing))}`
        : win.month === 1 ? `Make your guesses about ${joinNames(namesOf(S.st, missing))}` : `Seal guesses for weeks ${win.reveal - 3} to ${win.reveal}`;
      if (!d.sealOpen) parts.push(h("button", { class: "ghost sealopen", onclick: () => { d.sealOpen = true; render(); } }, label));
      else parts.push(h("div", { class: "card seal" }, h("p", { class: "sub" }, C.TRAILHEAD.ask(win.fresh, win.reveal)), h("p", { class: "fine eg" }, C.TRAILHEAD.eg),
        guessBoxes(missing),
        h("button", { class: "primary", onclick: () => { const g = typedGuesses(missing); if (Object.keys(g).length) send(G.sealAbout(S.st, S.me, win.month, g), "seal"); } }, "Seal them")));
    }
    return parts.length ? h("div", { class: "guesses" }, parts) : null;
  }

  // Kickoff day on a Thursday: the day's bounty is already open.
  const firstDayToday = () => !!(S.st && G.firstDayBounty(S.st.k) && S.today === S.st.k);
  function inviteResult({ key, sent, composed }) {
    if (!S.invite || key !== S.invite.key || !S.st || S.invite.crew !== S.st.c) return;
    S.invite.state = sent ? "sent" : composed ? "draft" : "failed";
    render();
  }

  // Everything but the invite and the postcard: Messages may refuse to send on its own and leave a draft
  // by the send arrow instead (or nothing at all), so the screen mustn't call it sent.
  function sendResult({ key, sent, composed }) {
    if (!S.out || key !== S.out.key || !S.st || S.out.crew !== S.st.c) return;
    const was = S.out.state || null;
    S.out.state = sent ? null : composed ? "draft" : "failed";
    if (S.out.state !== was) render(); // the usual case changes nothing on screen
  }
  function outStatus() {
    const o = S.out;
    if (!o || !o.state || o.crew !== S.st?.c) return null;
    return h("div", { class: "inviteStatus", role: "status" },
      o.state === "draft" ? "Not sent yet. Tap the send arrow in Messages to finish." : "That didn’t send. It’s saved on this phone.",
      o.state === "failed" ? h("button", { class: "ghost", onclick: () => send(S.st, o.beat, o.extra) }, "Try sending again") : null);
  }

  function inviteStatus() {
    const state = S.invite?.state;
    if (!state || S.invite.crew !== S.st.c) return null;
    const alone = G.crew(S.st).length === 1;
    const copy = {
      sending: "Sending to the chat…",
      sent: alone ? "Invite sent. Friends tap the message to join." : "You’re in! Your crew can see your cat.",
      draft: "Tap the send arrow in Messages to finish.",
      failed: "Your update didn’t send. Your trail is saved here.",
    };
    return h("div", { class: "inviteStatus", role: "status" }, copy[state],
      state === "failed" ? h("button", { class: "ghost", onclick: () => send(S.st, "trailhead") }, "Try sending again") : null);
  }

  function trailhead() {
    const crew = G.crew(S.st);
    const thu = firstDayToday();
    const first = shortDate(G.firstSunday(S.st.k));
    const tomorrow = G.beatOn(S.st.k, G.addDays(S.today, 1)).beat;
    const next = { bounty: "share a photo", fork: "vote on a destination", campfire: "pick a campfire question", trail: "answer a quick question" }[tomorrow];
    return h("section", { class: "kickoff" },
      welcomeScene(crewCats(S.st)),
      h("h2", {}, crew.length === 1 ? "Your trail is ready" : "Your crew is here"),
      faces(crew, joinNames(namesOf(S.st, crew))),
      inviteStatus(),
      thu ? firstBountyCard() : null,
      h("div", { class: "card nextstop" },
        h("b", {}, thu ? "Next up tomorrow" : "The trail opens tomorrow"),
        h("p", {}, `Tap the latest Stroll Patrol message to ${next}. Your first postcard opens ${first}.`)),
      h("details", { class: "guide" }, h("summary", {}, "What happens this week?"), weekGuide(),
        crew.length < G.MAX_CREW && !["sending", "failed"].includes(S.invite?.state)
          ? h("button", { class: "ghost", onclick: () => send(S.st, "trailhead") }, "Send another invite") : null));
  }

  function lineOf(pid, week, key, text) {
    return h("div", { class: "line" }, h("b", {}, G.nameOf(S.st, pid) + ": "), text, G.isLate(S.st, pid, week, key) ? h("span", { class: "late" }, "late") : null);
  }

  function sent(beat, text) { return S.sent === beat && !S.out?.state ? h("div", { class: "done" }, text) : null; }

  function checkInText(st, week, answer) {
    const original = G.trailQuestion(st, week, answer);
    return original === G.trailQuestion(st, week) ? answer.t : original + " " + answer.t;
  }

  function trail() {
    const { week } = beatNow(); const [tag, cls] = weekTag(week);
    const step = catching() || ({ 2: "tue", 3: "trail" }[G.weekday(S.today)] || "mon");
    const [key, title, q] = {
      mon: ["m", "Trailhead · Icebreaker", G.prompt(S.st, week, "LIGHT")],
      tue: ["j", "First steps · Story time", G.prompt(S.st, week, "STORY")],
      trail: ["t", "Into the woods · Make plans", G.trailQuestion(S.st, week)],
    }[step];
    const done = G.who(S.st, week, key);
    const inp = h("input", { type: "text", maxLength: 60, value: S.draft.t || "", placeholder: "A word or a line", oninput: (e) => { S.draft.t = e.target.value; } });
    return h("section", {},
      hero("capy-postcard-svg.png", title, q, tag, cls),
      h("div", {}, done.map((p) => {
        const answer = S.st.p[p].w[week];
        return lineOf(p, week, key, key === "t" ? checkInText(S.st, week, answer) : answer[key]);
      })),
      mineWeek(week)[key] ? sent(step, "Sent to the chat.") || h("div", { class: "done" }, "Checked in. See you at the next stop!")
        : h("div", {}, h("label", { class: "fld" }, "Your answer", inp),
          h("button", { class: "primary", onclick: () => { if (inp.value.trim()) send(G.trailWord(S.st, S.me, week, inp.value, key), step, { step: key }); } }, "Check in")));
  }

  function bounty() {
    const { week } = beatNow(); const [tag, cls] = weekTag(week);
    const done = G.who(S.st, week, "b"); const my = mineWeek(week).b;
    const d = S.draft;
    const word = h("input", { type: "text", maxLength: C.BOUNTY.limit, value: d.b || "", placeholder: "One word for your week", oninput: (e) => { d.b = e.target.value; } });
    return h("section", {},
      hero("react-cat-tux-happy.png", C.BOUNTY.title, G.prompt(S.st, week, "PHOTO") + " Add a word about it.", tag, cls),
      faces(done, `${joinNames(namesOf(S.st, done))} found something`),
      h("div", {}, done.map((p) => lineOf(p, week, "b", (S.st.p[p].w || {})[week].b))),
      my ? sent("bounty", "Sent. Your photo goes in the chat as its own message.") || h("div", { class: "done" }, "Your bounty is in.")
        : h("div", {},
          h("button", { class: "photo" + (d.photo ? " got" : ""), onclick: () => { d.photo = true; post({ type: "photo" }); render(); } }, d.photo ? "Photo added to the chat ✓" : "📷 Add a photo"),
          h("label", { class: "fld" }, "Your word", word),
          h("button", { class: "primary", onclick: () => send(G.bounty(S.st, S.me, week, word.value), "bounty") }, "Send"),
          h("p", { class: "fine" }, "No photo? A word is plenty.")));
  }

  // The first-day bounty: Thursday's bounty on a Thursday kickoff, kept in week 1's own slot (`d`).
  function firstBountyCard() {
    const done = G.who(S.st, 1, "d"); const my = mineWeek(1).d;
    const d = S.draft;
    const word = h("input", { type: "text", maxLength: C.BOUNTY.limit, value: d.d || "", placeholder: "One word for your week", oninput: (e) => { d.d = e.target.value; } });
    return h("div", { class: "card firstbounty" },
      h("div", { class: "hero" }, img("react-cat-tux-happy.png"), h("div", {}, h("span", { class: "tag" }, "Day one"), h("h2", {}, C.BOUNTY.title), h("p", { class: "sub" }, C.BOUNTY.ask))),
      faces(done, `${joinNames(namesOf(S.st, done))} found something`),
      h("div", {}, done.map((p) => lineOf(p, 1, "d", (S.st.p[p].w || {})[1].d))),
      my ? sent("bounty0", "Sent. Your photo goes in the chat as its own message.") || h("div", { class: "done" }, "Your first-day bounty is in.")
        : h("div", {},
          h("button", { class: "photo" + (d.photo ? " got" : ""), onclick: () => { d.photo = true; post({ type: "photo" }); render(); } }, d.photo ? "Photo added to the chat ✓" : "📷 Add a photo"),
          h("label", { class: "fld" }, "Your word", word),
          h("button", { class: "primary", onclick: () => send(G.firstBounty(S.st, S.me, word.value), "bounty0") }, "Send my bounty"),
          h("p", { class: "fine" }, "No photo? A word is plenty. It counts toward week 1's postcard.")));
  }
  // The same card from the catch-up, any day of week 1 after kickoff.
  function bounty0() { return h("section", {}, firstBountyCard()); }

  function fork() {
    const { week } = beatNow(); const [tag, cls] = weekTag(week);
    const r = G.forkResult(S.st, week); const my = mineWeek(week);
    const pl = r.places.map((id) => C.PLACES.find((p) => p.id === id));
    const votes = h("div", { class: "vote" }, pl.map((p, i) => h("button", {
      class: my.f === i ? "sel" : "", "aria-label": p.name,
      onclick: () => send(G.vote(S.st, S.me, week, i), "fork"),
    }, img(p.art), h("b", {}, p.name), h("span", {}, "via " + p.path), h("div", { class: "vf" }, r.faces[i].map((pid) => img(catArt(S.st, pid), "", G.nameOf(S.st, pid)))))));
    const ups = G.who(S.st, week, "u");
    const up = h("input", { type: "text", maxLength: C.FORK.limit, placeholder: "Optional", value: S.draft.u || "", oninput: (e) => { S.draft.u = e.target.value; } });
    return h("section", {},
      hero("capy-lantern-svg.png", C.FORK.title, C.FORK.q, tag, cls),
      votes,
      my.f == null ? h("p", { class: "fine" }, "A tie gets settled by a coin the whole crew shares.") : null,
      h("div", {}, ups.map((p) => lineOf(p, week, "f", (S.st.p[p].w || {})[week].u))),
      my.f != null && !my.u ? h("div", { class: "card" }, h("p", { class: "sub" }, "The climb · " + G.prompt(S.st, week, "PERSONAL")), up,
        h("button", { class: "primary", onclick: () => { if (up.value.trim()) send(G.uphill(S.st, S.me, week, up.value), "fork"); } }, "Add it")) : null,
      sent("fork", "Your pick is in the chat."));
  }

  // Saturday. Two steps: pick how deep to go, then write with only that question on screen.
  const DEPTHS = ["Light", "Personal", "Vulnerable"];
  // Who sees it: [label, what that means] for sharing and for keeping it, the vulnerable swap's own first.
  const SEEN = {
    deep: [["Swap it", "Opens Sunday, only with friends who went there too. If nobody does, it isn't shown to anyone."],
      ["Keep it", "Stays on this phone. You won't see anyone else's vulnerable answer either."]],
    crew: [["The crew", "Goes on Sunday's postcard for everyone."], ["Just me", "Stays on this phone and off the postcard."]],
  };
  const writing = () => S.draft.q != null && !mineWeek(beatNow().week).a;
  function campfire() {
    const { week } = beatNow(); const [tag, cls] = weekTag(week);
    const my = mineWeek(week); const d = S.draft;
    const qs = G.fireQuestions(S.st, week, my);
    const done = G.who(S.st, week, "a");
    const around = faces(done, `${joinNames(namesOf(S.st, done))} sat by the fire`);
    const asked = (i) => h("div", { class: "asked d" + i }, h("span", { class: "lvl" }, DEPTHS[i]), h("p", { class: "q" }, qs[i]));
    const step = (q) => { d.q = q; d.turned = true; render(); root.scrollTo && root.scrollTo(0, 0); };
    const turned = d.turned ? " turned" : ""; d.turned = false;
    if (my.a) {
      return h("section", { class: "fire" }, hero("react-capy-plain-sleep.png", "Campfire", "Your answer is by the fire. Sunday's postcard opens tomorrow.", tag, cls), around,
        h("div", { class: "card told" }, asked(my.q), h("p", { class: "quote" }, my.a),
          h("p", { class: "seen" }, my.go ? "Sealed until Sunday. Only friends who went there too will see it." : my.ok ? "This goes on Sunday's postcard." : "Just for you. It stays off the postcard.")));
    }
    if (d.q == null) {
      return h("section", { class: "fire" + turned }, hero("react-capy-plain-sleep.png", "Campfire", "How deep do you want to go?", tag, cls), around,
        h("div", { class: "depths" }, qs.map((q, i) => h("button", { class: "depth d" + i, onclick: () => step(i) },
          h("span", { class: "lvl" }, DEPTHS[i]), h("span", { class: "q" }, q), i === 2 ? h("span", { class: "why" }, "Only opens if someone else goes there too") : null))),
        h("p", { class: "fine" }, "Or sit this one out. Nobody is told."));
    }
    const seen = SEEN[d.q === 2 ? "deep" : "crew"]; const choice = d.q === 2 ? "On Sunday" : "Who sees it";
    const add = h("button", { class: "primary", disabled: !(d.a || "").trim(), onclick: () => { if (ta.value.trim()) send(G.campfire(S.st, S.me, week, { q: d.q, text: ta.value, ok: d.ok !== false }), "campfire"); } }, "Add to the fire");
    const ta = h("textarea", { maxLength: C.CAMPFIRE_LIMIT, value: d.a || "", placeholder: "Take your time", "aria-label": qs[d.q], oninput: (e) => { d.a = e.target.value; add.disabled = !d.a.trim(); } });
    const means = h("p", { class: "seen", "aria-live": "polite" });
    // Changed in place, not redrawn, so the keyboard stays up while you decide.
    const opts = seen.map(([label], i) => h("button", { role: "radio", onclick: () => choose(i) }, label));
    const choose = (i) => { d.ok = i === 0; means.textContent = seen[i][1]; opts.forEach((o, n) => o.setAttribute("aria-checked", String(n === i))); };
    choose(d.ok === false ? 1 : 0);
    return h("section", { class: "fire" + turned },
      h("button", { class: "ghost back other", onclick: () => step(null) }, "← Pick a different question"),
      asked(d.q), ta, counted(ta, C.CAMPFIRE_LIMIT),
      h("div", { class: "whosees" }, h("b", {}, choice), h("div", { class: "seg", role: "radiogroup", "aria-label": choice }, opts)), means, add);
  }

  const STILL_COMING = "Their answer hasn't reached this phone yet.";
  function postcard() {
    const week = beatNow().week - (S.previous ? 1 : 0); const pc = G.postcard(S.st, week); const [tag, cls] = weekTag(week);
    const r = G.forkResult(S.st, week); const p = pc.place;
    const rows = [];
    rows.push(h("div", { class: "pbrow" }, h("b", {}, "This week at " + p.name), h("p", {}, r.votes[0] + r.votes[1] ? `Picked on Friday by ${joinNames(namesOf(S.st, r.faces[r.win]))}${r.tie ? ", after a coin toss" : ""}.` : "The trail picked this one.")));
    if (pc.firstWords.length) rows.push(h("div", { class: "pbrow" }, h("b", {}, "First-day words"), h("p", {}, pc.firstWords.map((w) => `${G.nameOf(S.st, w.pid)}: ${w.word}${G.isLate(S.st, w.pid, week, "d") ? " (late)" : ""}`).join(" · "))));
    if (pc.words.length) rows.push(h("div", { class: "pbrow" }, h("b", {}, "Thursday words"), h("p", {}, pc.words.map((w) => `${G.nameOf(S.st, w.pid)}: ${w.word}${G.isLate(S.st, w.pid, week, "b") ? " (late)" : ""}`).join(" · "))));
    pc.lines.forEach((l) => rows.push(h("div", { class: "pbrow" }, h("b", {}, l.name, G.isLate(S.st, l.pid, week, "a") ? h("span", { class: "late" }, "late") : null), h("p", { class: "fine", style: "text-align:left" }, l.q), h("p", { class: "quote" }, l.text))));
    const swap = G.swapped(S.st, week, S.me);
    if (swap) {
      // Everyone in the swap answered the same question, so it's asked once.
      const mine = mineWeek(week);
      const said = (pid, who, words) => h("div", { class: "said" }, img(catArt(S.st, pid)), h("div", {}, h("b", {}, who), h("p", {}, words)));
      rows.push(h("div", { class: "pbrow swap" }, h("b", {}, "You went there"),
        h("p", { class: "fine" }, swap.length ? `So did ${joinNames(swap.map((x) => x.name))}. Nobody else sees this part.` : "Yours stayed with you this week."),
        mine.hidden ? null : h("p", { class: "q" }, G.fireQuestions(S.st, week, mine)[mine.q]),
        swap.map((x) => said(x.pid, x.name, x.text || STILL_COMING)),
        mine.hidden ? null : said(S.me, "You", mine.a)));
    }
    const pl = G.pulls(S.st, week);
    if (pl.length) {
      const mine = pl.find((x) => x.pid === S.me && x.open);
      // Your own card first, then friends' (face down while they pick), so yours is on screen without scrolling.
      const rest = pl.filter((x) => x !== mine).sort((a, b) => (b.pid === S.me) - (a.pid === S.me) || a.open - b.open);
      rows.push(h("div", { class: "pbrow" }, h("b", {}, "This week's pulls"),
        h("p", { class: "fine", style: "text-align:left" }, "Everyone who stamped this week opens four common cards and keeps one."),
        mine ? picker(mine, `pull.${week}`, { pack: S.st.p[S.me]?.w?.[week]?.pack }) : null,
        rest.length ? h("div", { class: "deal-row" }, rest.map((x) => x.open ? picking(x) : pcard(x, { key: `pull.${week}.${x.pid}`, who: `For ${x.name}` }))) : null));
    }
    if (pc.reveal && S.previous) rows.push(h("div", { class: "pbrow" }, h("b", {}, "Trailhead guesses"), pc.reveal.flatMap((p) => p.guesses).map(g => h("p", {}, g.name + ": " + g.guess))));
    else if (pc.reveal) rows.push(revealRow(pc, week));
    if (pc.voices.length) rows.push(voiceRow(pc.voices));
    if (pc.stamped.length) rows.push(h("div", { class: "pbrow" }, h("b", {}, "Stamped by"), faces(pc.stamped)));
    return h("section", { class: "pc" },
      h("span", { class: "tag " + cls }, tag), h("h2", {}, "Postcard from " + p.name),
      scene(p),
      h("div", { class: "pback" }, rows),
      pc.reveal ? h("div", { class: "card" }, h("b", {}, "A month on the trail."), h("p", { class: "sub", style: "margin:6px 0" }, "Up for a real call or a meetup this month?"),
        h("button", { class: "ghost", onclick: () => post({ type: "text", text: "A month of Stroll Patrol! Who's up for a call this week?" }) }, "Suggest a call in the chat")) : null,
      h("p", { class: "fine" }, S.previous ? "Sunday’s postcard · Week " + week : "A new trail opens Monday."),
      // Send stays on screen however long the back of the postcard gets (week 4 has the reveal too):
      // a bar that sticks to the bottom of the sheet until you scroll down to where it sits.
      h("div", { class: "sendbar" },
        S.pendingCard ? "Sending…" : S.st.posted >= week ? "Postcard sent." : h("button", { class: "primary", onclick: () => send(S.st, "postcard") }, "Send the postcard to the chat")));
  }

  // The month's guesses, unsealed person by person. Friends say which ones came true (never their own),
  // and each one that did wins a card the friend it was about owes. Anyone whose guesses all missed
  // draws one dare, and can swap it once.
  const nm = (pid) => (pid === S.me ? "You" : G.nameOf(S.st, pid));
  function revealRow(pc, week) {
    const m = G.monthOf(week);
    const won = G.prizes(S.st, m);
    const vouch = (g, on) => send(G.cameTrue(S.st, S.me, m, g.pid, on, g.about), "cametrue", { winner: g.pid, about: g.about });
    const guess = (g) => {
      const by = G.vouchers(S.st, m, g.pid, g.about);
      const mine = by.includes(S.me);
      const prize = won.find((x) => x.pid === g.pid && x.about === g.about);
      return h("div", { class: "guess" + (prize ? " came" : "") },
        h("p", {}, `${nm(g.pid)}: ${g.guess}`),
        prize ? h("p", { class: "vouched" }, `Came true, says ${joinNames(by.map(nm))}`) : null,
        prize ? h("div", { class: "prize" }, prizeFace(prize)) : null,
        g.pid === S.me ? null
          : mine ? h("button", { class: "ghost small", onclick: () => vouch(g, false) }, "Take back came true")
          : h("button", { class: "ghost small", onclick: () => vouch(g, true) }, `${g.name}'s guess came true`));
    };
    const person = (p) => h("div", { class: "about" }, h("p", { class: "abouthd" }, p.about === S.me ? "About you" : p.about ? `About ${p.name}` : "About the crew"), p.guesses.map(guess));
    const rows = [h("b", {}, "Trailhead guesses, unsealed")];
    if (!pc.reveal.length) rows.push(h("p", {}, "Nobody sealed a guess this time."));
    else rows.push(h("p", { class: "fine", style: "text-align:left" }, `Did one come true? Tap it, and the guesser opens four cards the friend it's about owes them, and keeps one: rare ${C.ODDS.rare}%, legendary ${C.ODDS.legendary}%. If all your guesses miss, you draw one dare.`),
      ...pc.reveal.map(person));
    const dr = G.dares(S.st, m);
    if (dr.length) rows.push(h("div", { class: "dares" }, h("p", { class: "abouthd" }, "Dares"),
      h("p", { class: "fine", style: "text-align:left" }, "One each for anyone whose guesses all missed. A guess that comes true cancels it, and you can swap yours once."),
      h("div", { class: "deal-row" }, dr.map((x) => dcard(x, { key: `dare.${m}.${x.pid}.${x.dare}`, who: `For ${nm(x.pid)}` }))),
      dr.some((x) => x.pid === S.me && !x.swapped) ? h("button", { class: "ghost small", onclick: () => send(G.swapDare(S.st, S.me, m), "dare") }, "Swap my dare (once)") : null));
    return h("div", { class: "pbrow" }, rows);
  }

  // The month after a reveal: the month's cards and dares stay on every day's screen until they've had a month to happen.
  function prizeNote() {
    if (!inCrew()) return null;
    const { week } = beatNow();
    const last = G.monthOf(week) - 1;
    if (last < 1) return null;
    const won = G.prizes(S.st, last); const dr = G.dares(S.st, last);
    if (!won.length && !dr.length) return null;
    const mine = won.filter((x) => x.pid === S.me && x.open);
    return h("div", { class: "card prizes" }, h("b", {}, `Owed from weeks ${last * 4 - 3} to ${last * 4}`),
      won.map((x) => h("p", {}, h("span", { class: "rar r-" + x.rarity }, `${x.icon} ${C.RARITY[x.rarity]}`), " ",
        x.open ? `${nm(x.pid)} ${x.pid === S.me ? "pick" : "is picking"} one of four` : G.lineFor(x, S.me))),
      mine.map(prizeFace),
      dr.map((x) => h("p", {}, h("span", { class: "rar r-d" }, `${x.icon} Dare`), " ", `${nm(x.pid)}: ${x.text}`)));
  }
  // Last week's pull, if you never kept one: still yours to pick until your next message puts it in the binder.
  function pickNote() {
    if (!inCrew()) return null;
    const { week, beat } = beatNow();
    if (beat === "postcard" || week < 2) return null;
    const x = G.pulls(S.st, week - 1).find((y) => y.pid === S.me && y.open);
    if (!x) return null;
    return h("div", { class: "card picknote" }, h("b", {}, `Week ${week - 1}'s pack is waiting`),
      h("p", { class: "fine", style: "text-align:left" }, "Keep one before your next message, or the first card goes in your binder."),
      picker(x, `pull.${week - 1}`, { pack: S.st.p[S.me]?.w?.[week - 1]?.pack }));
  }
  const prizeFace = (x) => x.open && x.pid === S.me ? picker(x, `prize.${x.month}.${x.about || "-"}`)
    : x.open ? picking(x) : pcard(x, { key: `prize.${x.month}.${x.pid}.${x.about || ""}`, who: `For ${nm(x.pid)}` });

  // Pick one of four. The winner's phone shows the pack (or a face-down stack for a prize) to open, then
  // the four cards dealt face down and flipped as always; tap one, then keep it. The four are the same if
  // you leave and come back. The pick saves here and goes out with your next message. Friends see the
  // draw face down until it arrives.
  function opened(key, set) {
    const k = JSON.stringify(["sp.open4", S.st.c, S.me, key]);
    try { if (set) root.localStorage.setItem(k, "1"); return !!root.localStorage.getItem(k); } catch (_) { return !!S.dealt[k] || (set && (S.dealt[k] = true)); }
  }
  function picker(x, key, o = {}) {
    if (!opened(key)) {
      const img = G.packNames[o.pack] ? h("img", { src: `art/Pack${o.pack}.png`, alt: G.packNames[o.pack] })
        : h("span", { class: "stack", "aria-hidden": "true" }, h("i", {}), h("i", {}), h("i", {}));
      return h("button", { class: `ghost pack-open r-${x.rarity}`, onclick: () => { opened(key, true); S.unsealed = key; render(); } },
        img, h("span", {}, x.week ? "Open your pack" : `Open your ${C.RARITY[x.rarity].toLowerCase()} card`));
    }
    const sel = S.draft.keep && S.draft.keep[0] === key ? S.draft.keep[1] : null;
    const fresh = S.unsealed === key; if (fresh) S.unsealed = null;
    const card = (n, i) => {
      const c = G.cardNo(n);
      return h("button", { class: `four-pick${sel === i ? " on" : ""}`, "aria-pressed": sel === i ? "true" : "false", "aria-label": `${c.t}, ${C.RARITY[c.r]}`,
        onclick: () => { S.draft.keep = [key, i]; render(); } },
        pcard({ ...x, card: n, owed: c.o, alt: !!x.shiny && c.r === "l" && n <= 50 }, { key: `offer.${key}.${n}` }));
    };
    const pickedCard = sel != null ? G.cardNo(x.offer[sel]) : null;
    return h("div", { class: "four" + (fresh ? " pack-reveal" : "") },
      h("p", { class: "fine" }, "Pick one to keep. The other three go back."),
      h("div", { class: "four-grid" }, x.offer.map(card)),
      h("button", { class: "primary", disabled: sel == null, onclick: () => {
        const next = G.keep(S.st, S.me, x, sel);
        if (next === S.st) return;
        S.st = next; S.draft.keep = null; render();
        K.encode(next).then((token) => { if (S.st === next) post({ type: "save", token, crew: next.c, pid: S.me }); });
        toast("Kept. Your next message shares it with the crew.");
      } }, pickedCard ? `Keep ${pickedCard.t}` : "Tap a card to keep"));
  }
  // A friend's draw they haven't picked from yet: face down, with their name.
  const picking = (x) => h("div", { class: `pcard r-${x.rarity} waiting` }, h("div", { class: "in" }, h("div", { class: "back" })),
    h("div", { class: "who" }, `${x.name} is picking`));

  // ---------- the trail deck ----------
  // One card: a chunky sticker-style card in its rarity's color. The first time a draw shows on this
  // phone it's dealt face down, shakes and glows in its rarity color, then flips; after that it just sits.
  const tilt = (n) => ((n * 37) % 7) - 3; // a small, steady lean per card, -3 to 3 degrees
  // The trading card: name plate and rarity gem, the card's scene, its tags, a joke and who owes whom.
  // Common is matte, rare has a holo sheen over the scene, legendary a foil over the whole card with
  // sparkles, and a dare its own purple and red foil. An alt-art legendary uses its second picture.
  const GEM = { c: "●", r: "◆", l: "★" };
  function tcard(k) {
    const art = h("div", { class: "art" },
      h("img", { class: "scene", src: `art/cards/${k.art}.svg`, alt: "", onerror: (e) => { e.target.replaceWith(h("div", { class: "artic" }, k.icon)); } }),
      k.cls === "d" ? h("div", { class: "glitch" }) : null, h("div", { class: "holo" }), h("div", { class: "glare" }));
    return h("div", { class: `face tc ${k.cls}${k.star ? " alt" : ""}` },
      h("div", { class: "frame" },
        h("div", { class: "plate" },
          h("span", { class: "gem" }, k.cls === "d" ? h("img", { src: "art/cards/paw.svg", alt: "" }) : GEM[k.cls]),
          h("b", {}, k.title), h("span", { class: "no" }, k.no)),
        art,
        h("div", { class: "tags" }, h("span", { class: "pill" }, k.pill), h("span", { class: "tier" }, k.tier)),
        k.joke ? h("p", { class: "joke" }, k.joke) : null,
        k.owe ? h("p", { class: "owe" }, k.owe) : null,
        h("div", { class: "foot" }, k.foot)),
      h("div", { class: "foil" }), h("div", { class: "glare" }),
      k.cls === "l" ? [[12, 18, 0], [78, 9, .9], [86, 58, 1.7], [8, 70, 2.2]].map(([x, y, d]) => h("i", { class: "sp", style: `left:${x}%;top:${y}%;animation-delay:${d}s` })) : null);
  }
  function dealt(cls, k, o, tiltBy) {
    const fresh = o.key && !S.dealt[o.key]; if (o.key) S.dealt[o.key] = true;
    return h("div", { class: `pcard r-${cls}${cls === "d" ? " dare" : ""}${fresh ? " deal" : ""}`, style: `--tilt:${tilt(tiltBy)}deg` },
      h("div", { class: "in" }, tcard(k), h("div", { class: "back", "aria-hidden": "true" })),
      o.who ? h("div", { class: "who" }, o.who) : null);
  }
  function pcard(x, o = {}) {
    const c = G.cardNo(x.card);
    return dealt(c.r, {
      cls: c.r, title: c.t, no: "#" + c.n, art: `card-${c.n}${x.alt && c.n <= 50 ? "b" : ""}`, icon: c.i, star: !!x.alt,
      pill: `${c.i} ${c.m === "remote" ? "Remote" : "In person"}`, tier: x.alt ? "★ Alt art" : C.RARITY[c.r],
      joke: c.j, owe: x.owed ? G.lineFor(x, S.me) : C.owes("A friend", "you", c.o), foot: `${c.kind} · ${c.n} / ${C.CARDS.length}`,
    }, o, c.n);
  }

  // A dare: the same card in the dare frame, with no number in the binder (dares aren't collected).
  function dcard(x, o = {}) {
    const d = C.DARES[x.dare - 1] || {};
    return dealt("d", {
      cls: "d", title: x.title, no: "Dare " + x.dare, art: `dare-${x.dare}`, icon: x.icon,
      pill: `${x.icon} Dare`, tier: x.swapped ? "Swapped" : "Swap once", joke: d.j, owe: x.text,
      foot: `Stroll Patrol · Dare ${x.dare} / ${C.DARES.length}`,
    }, o, x.dare + 3);
  }

  // Which week's pull is the newest one out: this week's on its Sunday, otherwise last week's.
  const pulledUpTo = () => { const { week, beat } = beatNow(); return beat === "postcard" ? week : week - 1; };
  const binderCounts = () => G.binder(S.st, S.me, pulledUpTo());
  function binderButton() {
    if (!inCrew()) return null;
    const got = binderCounts().filter((x) => x > 0).length;
    return h("button", { class: "ghost binderbtn", onclick: () => { S.binder = true; S.draft = {}; render(); root.scrollTo && root.scrollTo(0, 0); } },
      `📒 Your binder · ${got}/${C.CARDS.length}`);
  }
  // The binder: 50 numbered slots. Cards you've won in color (a repeat shows x2), the rest as a "?" in
  // their rarity's color. Tap a card to see it big.
  // A draft is not a send receipt. Keep manual play counts out of shared trail links.
  const plays = new Map();
  function playControls(card, copies) {
    const key = JSON.stringify(["sp.play", S.st.c, S.me, card.n]);
    let used = plays.get(key) || 0;
    try { used = Number(root.localStorage.getItem(key)) || used; } catch (_) { /* session only */ }
    const mark = (count) => {
      plays.set(key, count);
      try { root.localStorage.setItem(key, String(count)); } catch (_) { /* session only */ }
      render();
    };
    const text = card.reply || C.owes("You", "me", card.o) + ". Are you in?";
    return h("div", {},
      h("p", { class: "fine" }, card.kind + " · " + Math.max(0, copies - used) + " left · Friends can counter or pass."),
      used < copies ? h("button", { class: "primary", onclick: () => post({ type: "text", text: card.i + " " + card.t + " · " + text }) }, card.reply ? "Reply with counter" : "Play in Messages") : null,
      used < copies ? h("button", { class: "ghost", onclick: () => mark(used + 1) }, "Mark played") : null,
      used ? h("button", { class: "ghost", onclick: () => mark(used - 1) }, "Undo play") : null,
      h("p", { class: "fine" }, "After sending, mark a copy played on this device. It stays in your binder."));
  }
  // The pack for the week ahead: four wrappers to pick from once, then just the one you picked.
  function packChooser() {
    const beat = beatNow();
    const week = Math.max(1, beat.week + (beat.beat === "postcard" ? 1 : 0));
    const chosen = S.st.p[S.me]?.w?.[week]?.pack;
    if (G.packNames[chosen]) return h("div", { class: "pack-locked" }, h("img", { src: `art/Pack${chosen}.png`, alt: "" }),
      h("p", {}, h("b", {}, `Week ${week}: ${G.packNames[chosen]}`), h("br"), h("span", { class: "fine" }, `${chosen < 2 ? "Remote" : "In person"} cards. Locked in for the week.`)));
    return h("section", { class: "pack-choice" },
      h("h3", {}, `Week ${week}: choose your pack`),
      h("p", { class: "fine" }, "Sunday's pull comes from it. Pick once; your next trail message shares it."),
      h("div", { class: "pack-grid" }, G.packNames.map((name, i) => h("button", { class: "ghost", "aria-label": `${name}, ${i < 2 ? "remote" : "in person"}`, onclick: async () => {
        const next = G.choosePack(S.st, S.me, week, i);
        if (next === S.st) return;
        S.st = next; render();
        const token = await K.encode(next);
        if (S.st === next) post({ type: "save", token, crew: next.c, pid: S.me });
      } }, h("img", { src: `art/Pack${i}.png`, alt: "" }), h("span", {}, i < 2 ? "Remote" : "In person")))));
  }
  const cardArt = (n, alt) => `art/cards/card-${n}${alt && n <= 50 ? "b" : ""}.svg`;
  // The binder: the cards you've won (a repeat shows x2), or all 100 numbered slots with the rest as a "?"
  // in their rarity's color. Tap a card to see it big.
  function binderView() {
    const n = binderCounts(); const alt = n.alt || []; const got = n.filter((x) => x > 0).length;
    const tier = (r) => { const all = C.CARDS.filter((c) => c.r === r); return `${C.RARITY[r]} ${all.filter((c) => n[c.n - 1]).length}/${all.length}`; };
    const pick = S.draft.card && n[S.draft.card - 1] ? G.cardNo(S.draft.card) : null;
    const pickAlt = pick && S.draft.alt && alt[pick.n - 1] > 0;
    const stars = alt.filter((x) => x > 0).length;
    const all = !!S.binderAll || !got;
    const shown = all ? C.CARDS : C.CARDS.filter((c) => n[c.n - 1]);
    return h("section", { class: "binder" },
      h("button", { class: "ghost back", onclick: () => { S.binder = false; S.draft = {}; render(); root.scrollTo && root.scrollTo(0, 0); } }, "← Back to today"),
      h("h2", {}, "Your binder"),
      h("p", { class: "sub" }, `${got} of ${C.CARDS.length} cards · ${["c", "r", "l"].map(tier).join(" · ")}${stars ? ` · ★ ${stars} alt art` : ""}`),
      pick ? h("div", { class: "pick" }, pcard({ card: pick.n, alt: pickAlt }),
        playControls(pick, n[pick.n - 1]),
        h("p", { class: "fine" }, (n[pick.n - 1] > 1 ? `You've won this ${n[pick.n - 1]} times.` : "You've won this once.") + (alt[pick.n - 1] ? ` ${alt[pick.n - 1] > 1 ? `${alt[pick.n - 1]} came` : "One came"} as the alt art.` : "")),
        alt[pick.n - 1] ? h("button", { class: "ghost", onclick: () => { S.draft.alt = !S.draft.alt; render(); } }, pickAlt ? "See the first picture" : "★ See the alt art") : null) : null,
      got ? null : h("p", { class: "fine binder-empty" }, "No cards yet. Stamp any day this week to open a pack on Sunday."),
      h("div", { class: "slots" }, shown.map((c) => {
        const k = n[c.n - 1]; const a = alt[c.n - 1] > 0;
        return k ? h("button", { class: `slot have r-${c.r}${a ? " alt" : ""}`, "aria-label": `#${c.n} ${c.t}`, onclick: () => { S.draft.card = c.n; S.draft.alt = a; render(); root.scrollTo && root.scrollTo(0, 0); } },
          h("span", { class: "thumb" }, h("img", { src: cardArt(c.n, a), alt: "", onerror: (e) => { e.target.replaceWith(c.i); } })),
          h("span", { class: "no" }, "#" + c.n), h("span", { class: "nm" }, c.t), k > 1 ? h("span", { class: "x" }, "x" + k) : null, a ? h("span", { class: "star" }, "★") : null)
          : h("div", { class: `slot empty r-${c.r}` }, h("span", { class: "no" }, "#" + c.n), h("span", { class: "ic" }, "?"), h("span", { class: "nm" }, C.RARITY[c.r]));
      })),
      got ? h("button", { class: "ghost", onclick: () => { S.binderAll = !S.binderAll; render(); } }, S.binderAll ? "Show only my cards" : `Show all ${C.CARDS.length}`) : null,
      packChooser(),
      h("p", { class: "fine" }, `Each Sunday, everyone who stamped opens four commons and keeps one. A guess that came true opens four cards the friend it was about owes you: rare ${C.ODDS.rare}%, legendary ${C.ODDS.legendary}%. A legendary sometimes comes as its alt art, starred ★.`));
  }

  // ---------- looking back ----------
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const shortDate = (d) => `${WEEKDAYS[G.weekday(d)]} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
  function pastButton() {
    if (!inCrew()) return null;
    const { week, beat } = beatNow();
    if (week === 1 && beat === "trailhead") return null;
    return h("button", { class: "ghost pastbtn", onclick: () => { S.past = true; S.draft = {}; render(); root.scrollTo && root.scrollTo(0, 0); } }, "🗓 Look back at past days");
  }
  // Every week this phone has seen, newest first, each day in order: what you and your friends said,
  // how the votes went and who left a voice stamp. Read only. Campfire lines and voice stamps open
  // with the week's postcard, as on the trail; until then only faces show.
  function pastView() {
    const { week: now } = beatNow();
    const weeks = []; for (let w = now; w >= 1; w--) weeks.push(w);
    return h("section", { class: "past" },
      h("button", { class: "ghost back", onclick: () => { S.past = false; S.draft = {}; render(); root.scrollTo && root.scrollTo(0, 0); } }, "← Back to today"),
      h("h2", {}, "Past days"),
      h("p", { class: "sub" }, "What the crew said on each day of the trail, newest week first."),
      weeks.map(pastWeek));
  }
  function pastWeek(w) {
    const st = S.st; const { week: now, beat } = beatNow();
    const sunday = G.addDays(G.firstSunday(st.k), 7 * (w - 1));
    const out = w < now || beat === "postcard"; // this week's postcard is out
    const a = G.answers(st, w);
    const voices = G.voices(st, w);
    const open = w === now ? missed().map((m) => m.beat) : [];
    const day = (label, first, last, kids, beatId, dayVoices) => {
      if (last <= st.k || first > S.today) return null;
      const body = kids.filter(Boolean);
      const vs = dayVoices || [];
      if (vs.length) body.push(out ? voiceRow(vs) : faces([...new Set(vs.map((x) => x.pid))], `${joinNames(namesOf(st, [...new Set(vs.map((x) => x.pid))]))} left a voice stamp, sealed until Sunday`));
      if (!body.length) body.push(h("p", { class: "fine", style: "text-align:left" }, "Nobody stopped here."));
      if (open.includes(beatId)) body.push(h("button", { class: "ghost", onclick: () => { S.past = false; S.draft = { catch: beatId }; S.sent = null; render(); root.scrollTo && root.scrollTo(0, 0); } }, "You can still answer this one"));
      const range = first === last ? shortDate(first) : `${shortDate(first)} to ${shortDate(last)}`;
      return h("div", { class: "pday" }, h("div", { class: "pdh" }, h("b", {}, label), h("span", {}, range)), body);
    };
    const linesFor = (key, fmt) => a.filter((x) => x[key] != null && x[key] !== "").map((x) => lineOf(x.pid, w, key, fmt ? fmt(x) : x[key]));
    const inDays = (d0, d1) => voices.filter((x) => x.date >= d0 && x.date <= d1);
    const checkFirst = w === 1 ? G.addDays(st.k, 1) : G.addDays(sunday, -6);
    const fr = G.forkResult(st, w); const pl = fr.places.map((id) => C.PLACES.find((p) => p.id === id));
    const mineA = (((st.p[S.me] || {}).w || {})[w] || {});
    const pc = out ? G.postcard(st, w) : null;
    const pulls = out ? G.pulls(st, w) : [];
    const sat = G.addDays(sunday, -1);
    // A Thursday kickoff's first-day bounty, on its own day (the kickoff, which day() otherwise skips).
    const firstDay = w === 1 && G.firstDayBounty(st.k) && S.today > st.k ? (() => {
      const body = linesFor("d");
      if (!body.length) body.push(h("p", { class: "fine", style: "text-align:left" }, "Nobody stopped here."));
      if (open.includes("bounty0")) body.push(h("button", { class: "ghost", onclick: () => { S.past = false; S.draft = { catch: "bounty0" }; S.sent = null; render(); root.scrollTo && root.scrollTo(0, 0); } }, "You can still answer this one"));
      return h("div", { class: "pday" }, h("div", { class: "pdh" }, h("b", {}, "First-day bounty"), h("span", {}, shortDate(st.k))), body);
    })() : null;
    return h("div", { class: "card pweek" },
      h("div", { class: "pwh" }, h("b", {}, `Week ${w}`), w === now ? h("span", { class: "tag" }, "This week") : null),
      firstDay,
      ...[["Monday icebreaker", 6, "m", "mon", "LIGHT"], ["Tuesday story", 5, "j", "tue", "STORY"], ["Wednesday plans", 4, "t", "trail", null]].map(([title, back, key, id, bank]) => {
        const date = G.addDays(sunday, -back);
        const start = key === "m" && checkFirst < date ? checkFirst : date;
        const q = bank ? G.prompt(st, w, bank) : G.trailQuestion(st, w);
        return day(title, start, date, [h("p", { class: "fine" }, q), ...linesFor(key, key === "t" ? (x) => checkInText(st, w, x) : null)], id, inDays(start, date));
      }),
      day("Photo bounty", G.addDays(sunday, -3), G.addDays(sunday, -3), [a.some((x) => x.photo) ? h("p", { class: "fine" }, G.prompt(st, w, "PHOTO")) : null, ...linesFor("b")], "bounty", inDays(G.addDays(sunday, -3), G.addDays(sunday, -3))),
      day("Fork in the trail", G.addDays(sunday, -2), G.addDays(sunday, -2),
        [...linesFor("f", (x) => `picked ${pl[x.f] ? pl[x.f].name : "a way"}`), ...a.filter((x) => x.u).map((x) => lineOf(x.pid, w, "f", (x.personal ? G.prompt(st, w, "PERSONAL") : C.FORK.uphill) + " " + x.u))], "fork", inDays(G.addDays(sunday, -2), G.addDays(sunday, -2))),
      day("Campfire", sat, sat,
        out ? [...pc.lines.map((l) => lineOf(l.pid, w, "a", l.q + " " + l.text)),
          ...(G.swapped(st, w, S.me) || []).map((l) => lineOf(l.pid, w, "a", l.text ? l.q + " " + l.text : STILL_COMING)),
          mineA.a && mineA.go && (G.swapped(st, w, S.me) || []).length ? lineOf(S.me, w, "a", mineA.a) : mineA.a && !mineA.ok ? h("p", { class: "fine", style: "text-align:left" }, `Yours, just for you: ${mineA.a}`) : null]
          : [faces(G.who(st, w, "a"), `${joinNames(namesOf(st, G.who(st, w, "a")))} sat by the fire`), mineA.a ? lineOf(S.me, w, "a", mineA.a) : null], "campfire", inDays(sat, sat)),
      day("Postcard", sunday, sunday, out ? [
        h("p", { class: "fine", style: "text-align:left" }, `Postcard from ${pc.place.name}.`),
        pulls.length ? h("p", { class: "fine", style: "text-align:left" }, "Pulls: " + pulls.map((x) => `${x.pid === S.me ? "you" : x.name}, ${x.open ? "still picking" : G.cardNo(x.card).t}`).join(" · ")) : null,
        pc.stamped.length ? faces(pc.stamped, `Stamped by ${joinNames(namesOf(st, pc.stamped))}`) : null] : [], "postcard", inDays(sunday, sunday)));
  }

  // ---------- voice stamps ----------
  const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const DAYNAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const clock = (secs) => "0:" + String(Math.max(0, Math.round(secs || 0))).padStart(2, "0");
  // 16 or 32 random bytes as base64url: a stamp's record id, or a player's voice key.
  function randomId(bytes) {
    const a = new Uint8Array(bytes); root.crypto.getRandomValues(a);
    let s = ""; a.forEach((b) => { s += String.fromCharCode(b); });
    return root.btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  // The trail mic: under every day's card. Record up to VOICE_MAX seconds, hear it back, save it for
  // Sunday. Others' stamps stay sealed until the postcard; the card only shows faces of who left one.
  // The trail mic explains itself once per phone; "Got it" puts the hint away for good.
  function micHintSeen(set) {
    try { if (set) root.localStorage.setItem("sp.michint", "1"); else if (root.localStorage.getItem("sp.michint")) return true; } catch (e) { /* no storage: keep it for this session */ }
    if (set) S.micHint = true;
    return S.micHint;
  }
  function trailMic(v) {
    const { week } = beatNow();
    const today = G.dayNo(S.st.k, S.today);
    const all = G.voices(S.st, week);
    const mineToday = all.find((x) => x.pid === S.me && x.day === today);
    const others = [...new Set(all.map((x) => x.pid))];
    const m = S.mic;
    const kids = [h("div", { class: "michead" }, h("b", {}, "🎙 Trail mic"),
      h("span", {}, v === "postcard" ? "Leave a voice stamp on this postcard. Your crew hears it when they open it." : "Leave a voice stamp. Your crew hears it on Sunday's postcard."))];
    if (!micHintSeen()) {
      kids.push(h("div", { class: "michint" },
        h("p", {}, `New here? Record up to ${G.VOICE_MAX} seconds about your day: a hello, a sound from your walk, anything. It stays sealed until Sunday.`),
        h("button", { class: "ghost", onclick: () => { micHintSeen(true); render(); } }, "Got it")));
    }
    if (others.length && v !== "postcard") kids.push(faces(others, `${joinNames(namesOf(S.st, others))} left ${verb(others, "a stamp", "stamps")} for Sunday`));

    if (m.state === "recording") {
      kids.push(h("button", { class: "recbig rec", onclick: () => voicePost({ type: "stop" }) }, `■ Stop · ${clock(m.secs)} / ${clock(G.VOICE_MAX)}`));
    } else if (m.state === "recorded" || m.state === "saving") {
      const busy = m.state === "saving";
      kids.push(h("button", { class: "recbig done", disabled: busy, onclick: () => playMine() }, S.playing === "take" ? "■ Playing your stamp" : `▶ Your stamp · ${clock(m.secs)}`),
        h("button", { class: "primary", disabled: busy, onclick: () => saveStamp() }, busy ? "Saving…" : "Save for Sunday"),
        h("button", { class: "ghost", disabled: busy, onclick: () => { S.mic = { state: "idle" }; startRecording(); } }, "Record it again"));
    } else if (mineToday && m.state !== "redo") {
      const playing = S.playing === mineToday.id;
      kids.push(h("button", { class: "recbig done", onclick: () => (playing ? stopPlaying() : play([mineToday])) }, playing ? "■ Playing your stamp" : `▶ Your stamp · ${clock(mineToday.secs)} · ${DAYNAMES[mineToday.weekday]}`),
        S.mic.state === "saved" ? h("div", { class: "done" }, "Saved for Sunday. Nobody hears it until the postcard.") : null,
        h("button", { class: "ghost", onclick: () => { S.mic = { state: "redo" }; render(); } }, "Record a new one for today"));
    } else if (m.note === "askapp") {
      // First time in Messages: the mic is turned on in the Stroll Patrol app (VoiceStamps.record says why).
      kids.push(h("button", { class: "recbig", onclick: () => { S.mic = { state: "idle" }; voicePost({ type: "openapp" }); render(); } }, "Open Stroll Patrol"),
        h("button", { class: "ghost", onclick: () => { S.mic = { state: "idle" }; render(); } }, "Not now"));
    } else {
      kids.push(h("button", { class: "recbig", disabled: m.state === "starting", onclick: () => startRecording() }, "🎙 Record a voice stamp"),
        micHintSeen() ? h("p", { class: "fine" }, `Up to ${G.VOICE_MAX} seconds. One a day, if you feel like it.`) : null);
    }
    const note = { askapp: "To record, turn on the trail mic once in the Stroll Patrol app. Then come back here and tap Record.",
      denied: "Stroll Patrol can't use the microphone. You can turn it on in Settings, under Privacy & Security, then Microphone.",
      short: "That was too short to keep. Try holding on for a second or two.",
      noicloud: "Voice stamps are kept in iCloud. Sign in to iCloud in Settings on this phone to leave one.",
      failed: "That stamp didn't save. Check your connection and try again.",
      unavailable: "Voice stamps aren't available here." }[m.note];
    if (note) kids.push(h("p", { class: "micnote" }, note));
    return h("div", { class: "card mic" }, kids);
  }

  function startRecording() {
    stopPlaying();
    S.mic = { state: "starting" };
    voicePost({ type: "record", max: G.VOICE_MAX });
  }
  function playMine() {
    if (S.playing === "take") return stopPlaying();
    S.playing = "take"; S.queue = []; voicePost({ type: "preview" }); render();
  }
  function saveStamp() {
    const { week } = beatNow();
    const day = G.dayNo(S.st.k, S.today);
    const old = G.voices(S.st, week).find((x) => x.pid === S.me && x.day === day);
    S.mic = Object.assign({}, S.mic, { state: "saving", id: randomId(12), key: G.voiceKey(S.st, S.me) || randomId(32), day, week, old: old && old.id });
    stopPlaying();
    voicePost({ type: "save", id: S.mic.id, key: S.mic.key });
    render();
  }
  function play(list) {
    if (!list.length) return;
    const [first, ...rest] = list;
    S.playing = first.id; S.queue = rest;
    voicePost({ type: "play", id: first.id, key: first.key });
    render();
  }
  function stopPlaying() {
    if (!S.playing) return;
    S.playing = null; S.queue = [];
    voicePost({ type: "stop" });
    render();
  }

  // The postcard's voice row: each stamp with who and which day, and Play all.
  function voiceRow(list) {
    return h("div", { class: "pbrow" }, h("b", {}, "Voice stamps"),
      h("div", { class: "stamps" }, list.map((x) => {
        const on = S.playing === x.id;
        return h("button", { class: "vs" + (on ? " on" : ""), "aria-label": `Play ${x.name}'s stamp`, onclick: () => (on ? stopPlaying() : play([x])) },
          img(catArt(S.st, x.pid), "", ""), `${on ? "■" : "▶"} ${x.name} · ${clock(x.secs)} · ${WEEKDAYS[x.weekday]}`);
      })),
      list.length > 1 ? h("button", { class: "ghost", onclick: () => (S.playing ? stopPlaying() : play(list)) }, S.playing ? "Stop" : `Play all ${list.length}`) : null);
  }

  // What the native side says about the mic and the player.
  async function voice(ev) {
    const m = S.mic;
    switch (ev && ev.kind) {
      case "recording": S.mic = { state: "recording", secs: ev.secs || 0 }; break;
      case "recorded": S.mic = { state: "recorded", secs: ev.secs }; break;
      case "short": S.mic = { state: "idle", note: "short" }; break;
      case "denied": S.mic = { state: "idle", note: "denied" }; break;
      case "askapp": S.mic = { state: "idle", note: "askapp" }; break;
      case "unavailable": S.mic = { state: "idle", note: "unavailable" }; break;
      case "noicloud": S.mic = Object.assign({}, m, { state: m.state === "saving" ? "recorded" : "idle", note: "noicloud" }); break;
      case "failed":
        if (m.state === "saving" || m.state === "recording" || m.state === "starting") S.mic = Object.assign({}, m, { state: m.state === "saving" ? "recorded" : "idle", note: "failed" });
        else if (ev.id && S.playing === ev.id) { S.playing = null; S.queue = []; toast("That stamp wouldn't play. Try again in a bit."); }
        break;
      case "saved": {
        if (m.state !== "saving" || ev.id !== m.id) return;
        const next = G.voice(S.st, S.me, m.week, m.day, { id: m.id, secs: ev.secs || m.secs, key: m.key });
        if (m.old && m.old !== m.id) voicePost({ type: "forget", id: m.old });
        S.mic = { state: "saved" };
        const beat = beatNow().beat;
        await send(next, beat, beat === "postcard" ? null : { caption: "🎙 A voice stamp for Sunday" });
        S.mic = { state: "saved" }; S.sent = null;
        break;
      }
      case "playing": if (ev.id && ev.id !== "take") S.playing = ev.id; break;
      case "ended":
      case "missing":
        if (ev.kind === "missing") toast("That stamp has expired.");
        if (S.queue.length) { play(S.queue); return; }
        S.playing = null; break;
      default: return;
    }
    render();
  }

  // ---------- toast ----------
  let toastT;
  function toast(text) {
    const t = root.document.getElementById("toast"); if (!t) return;
    t.textContent = text; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600);
  }

  // Foil follows a finger dragged across a rare, legendary or dare card, and the phone's tilt where the
  // web view passes it on. Without either the foil drifts by itself.
  function tiltCard(c, x, y, lean) {
    c.classList.add("live");
    c.style.setProperty("--mx", (x * 100).toFixed(1) + "%"); c.style.setProperty("--my", (y * 100).toFixed(1) + "%");
    if (lean) { c.style.setProperty("--ry", ((x - 0.5) * 16).toFixed(1) + "deg"); c.style.setProperty("--rx", ((0.5 - y) * 16).toFixed(1) + "deg"); }
  }
  if (root.document && root.addEventListener) {
    const shiny = (e) => e.target && e.target.closest && e.target.closest(".tc.r,.tc.l,.tc.d");
    root.document.addEventListener("pointermove", (e) => {
      const c = shiny(e); if (!c) return;
      const r = c.getBoundingClientRect(); if (!r.width) return;
      tiltCard(c, Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)), true);
    });
    const settle = (e) => { const c = shiny(e); if (c) { c.style.setProperty("--rx", "0deg"); c.style.setProperty("--ry", "0deg"); } };
    root.document.addEventListener("pointerup", settle); root.document.addEventListener("pointercancel", settle);
    root.addEventListener("deviceorientation", (e) => {
      if (e.gamma == null) return;
      const x = Math.max(0, Math.min(1, 0.5 + e.gamma / 60)), y = Math.max(0, Math.min(1, 0.5 + (e.beta - 45) / 60));
      root.document.querySelectorAll(".tc.r,.tc.l,.tc.d").forEach((c) => tiltCard(c, x, y, false));
    });
  }

  const api = { inviteResult, cardResult, sendResult, load: (opts) => track(load(opts)), _settled: settled, setMode, view, joinNames, bubbleFor, voice, tester, _state: S };
  root.SP_APP = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
