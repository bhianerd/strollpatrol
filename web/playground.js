// Trail Playground: the containing app's screen. Plays the same pages as the iMessage app, with
// pretend friends on this one phone, so a person can try a whole week before starting a real trail.
// The containing app calls SP_PLAY.start({ today }). Nothing here is sent anywhere.
(function (root) {
  const G = root.SP_GAME, A = root.SP_APP;
  const SEATS = [{ id: "seat0001", label: "You" }, { id: "seat0002", label: "Friend 2" }, { id: "seat0003", label: "Friend 3" }];
  const P = { seat: 0, chat: null, saved: {}, start: null, offset: 0, log: [], round: 0 };

  const today = () => G.addDays(P.start, P.offset);
  async function open() {
    const seat = SEATS[P.seat].id;
    await A.load({ token: P.chat, saved: P.saved[seat] || null, me: seat, chat: `playground-${P.round}`, today: today(), mode: "expanded", playground: true });
    bar();
  }

  // Sends from the page land here instead of in Messages.
  root.SP_HOST = function (msg) {
    const seat = SEATS[P.seat].id;
    if (msg.type === "reset") delete P.saved[seat];
    if (msg.type === "save") P.saved[seat] = msg.token;
    if (msg.type === "send") { P.chat = msg.token; P.log.unshift(`${SEATS[P.seat].label}: ${msg.bubble.caption} · ${msg.bubble.sub}`); bar(); }
    if (msg.type === "text") { P.log.unshift(`${SEATS[P.seat].label} would type: ${msg.text}`); bar(); }
    if (msg.type === "photo") { P.log.unshift(`${SEATS[P.seat].label} added a photo`); bar(); }
    if (msg.type.startsWith("voice.")) fakeVoice(msg);
  };

  // In a plain browser (and the tests) there's no microphone bridge: a stand-in records a pretend
  // 4-second take and keeps "stamps" in memory. On the phone the real bridge answers instead.
  const V = { take: null, stamps: {}, timer: null };
  function fakeVoice(msg) {
    const say = (ev) => setTimeout(() => A.voice(ev), 0);
    const kind = msg.type.slice(6);
    if (kind === "record") { V.take = 4; say({ kind: "recording", secs: 0 }); }
    if (kind === "stop") { if (V.take != null && A._state.mic.state === "recording") say({ kind: "recorded", secs: V.take }); else if (A._state.playing) say({ kind: "ended", id: A._state.playing }); }
    if (kind === "preview") { say({ kind: "playing", id: "take" }); say({ kind: "ended", id: "take" }); }
    if (kind === "save") { V.stamps[msg.id] = { key: msg.key, secs: V.take }; P.log.unshift(`${SEATS[P.seat].label} saved a voice stamp`); say({ kind: "saved", id: msg.id, secs: V.take }); V.take = null; }
    if (kind === "play") { const s = V.stamps[msg.id]; say(s && s.key === msg.key ? { kind: "playing", id: msg.id } : { kind: "missing", id: msg.id }); if (s) P.log.unshift(`Played a ${s.secs}-second stamp`); }
    if (kind === "forget") delete V.stamps[msg.id];
  }

  function bar() {
    const d = root.document, el = d.getElementById("pg");
    el.hidden = false;
    const btn = (label, on, fn) => { const b = d.createElement("button"); b.textContent = label; if (on) b.className = "on"; b.onclick = fn; return b; };
    const beat = A._state.st ? G.beatOn(A._state.st.k, today()) : null;
    const span = d.createElement("span"); span.textContent = beat ? `Week ${beat.week} · ${beat.beat}` : "No trail yet";
    const log = d.createElement("div"); log.className = "log"; log.textContent = P.log.slice(0, 2).join("  |  ") || "Try a week with pretend friends. Nothing is sent. To play for real, open Stroll Patrol from the apps in a Messages chat.";
    el.replaceChildren(
      ...SEATS.map((s, i) => btn(s.label, i === P.seat, () => { P.seat = i; open(); })),
      btn("Next day ›", false, () => { P.offset++; open(); }),
      btn("Reset", false, () => { P.chat = null; P.saved = {}; P.offset = 0; P.log = []; P.round++; open(); }),
      span, log);
  }

  function start({ today: t }) { P.start = t; P.offset = 0; P.round++; return open(); }
  root.SP_PLAY = { start, _p: P, SEATS, _voice: V };
})(typeof window !== "undefined" ? window : globalThis);
