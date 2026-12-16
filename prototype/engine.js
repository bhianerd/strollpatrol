// Stroll Patrol prototype engine: plays a scripted week in a mock iMessage group chat.
// Each version in VERSIONS gives its own steps; the same renderer draws all of them.
(function () {
  const PEOPLE = {
    A: { name: "You", av: "cat8-1.png", color: "#ef9a46" },
    J: { name: "Juniper", av: "cat8-2.png", color: "#3d3638" },
    R: { name: "Rowan", av: "cat8-3.png", color: "#8e989f" },
  };
  window.SP_PEOPLE = PEOPLE;
  let V = null, i = -1, waiting = null, lofi = false, timers = [];
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function img(src, alt, cls) {
    if (lofi) return `<div class="ph ${cls || ""}">${esc(alt)}</div>`;
    // In the iPhone app every picture is a data URI in SP_ASSETS (the WebView has no files to load);
    // on the web page the file name loads as is.
    const url = (window.SP_ASSETS && window.SP_ASSETS[src]) || src;
    return `<img src="${url}" alt="${esc(alt)}" class="${cls || ""}">`;
  }
  window.SP = { img, esc, PEOPLE, get lofi() { return lofi; } };

  function chat() { return $("#chat"); }
  function scrollDown() { const c = chat(); c.scrollTop = c.scrollHeight; }

  function bubbleWrap(from, inner, extraCls) {
    const me = from === "A";
    const row = el("div", "row " + (me ? "me" : "them") + (extraCls ? " " + extraCls : ""));
    if (!me && PEOPLE[from]) row.appendChild(el("div", "av", img(PEOPLE[from].av, PEOPLE[from].name[0], "avimg")));
    const col = el("div", "col");
    if (!me && PEOPLE[from]) col.appendChild(el("div", "who", PEOPLE[from].name));
    col.appendChild(inner);
    row.appendChild(col);
    return row;
  }

  function render(m) {
    const c = chat();
    if (m.t === "time") { c.appendChild(el("div", "stamp", esc(m.text))); return; }
    if (m.t === "sys") { c.appendChild(el("div", "sysline", esc(m.text))); return; }
    if (m.t === "banner") { showBanner(m.text, m.title); return; }
    if (m.t === "text") { c.appendChild(bubbleWrap(m.from, el("div", "bub", esc(m.text)))); return; }
    if (m.t === "sticker") { c.appendChild(bubbleWrap(m.from, el("div", "stk", img(m.src, m.alt || "sticker", "stkimg")))); return; }
    if (m.t === "react") {
      const last = [...c.querySelectorAll(m.on ? `[data-id="${m.on}"]` : ".bub,.card")].pop();
      if (last) { let r = last.querySelector(".tap"); if (!r) { r = el("div", "tap"); last.appendChild(r); } r.textContent += m.text; }
      return;
    }
    if (m.t === "card") {
      const card = el("div", "card " + (m.kind || ""));
      if (m.id) card.dataset.id = m.id;
      card.innerHTML = (V.cards[m.kind] || (() => "?"))(m);
      card.appendChild(el("div", "cap", `<b>Stroll Patrol</b>${m.sub ? " · " + esc(m.sub) : ""}`));
      if (m.update) { const old = c.querySelector(`[data-id="${m.update}"]`); if (old) { old.replaceWith(card); return; } }
      c.appendChild(bubbleWrap(m.from || "A", card));
      return;
    }
  }

  function showBanner(text, title) {
    const b = $("#banner");
    b.innerHTML = `<div class="bico">${img("capy-plain.png", "app icon", "bimg")}</div><div><b>${esc(title || "Stroll Patrol")}</b><span>${esc(text)}</span></div>`;
    b.classList.add("on");
    timers.push(setTimeout(() => b.classList.remove("on"), 4200));
  }

  function typing(from, ms) {
    return new Promise((res) => {
      const t = bubbleWrap(from, el("div", "bub typing", "<i></i><i></i><i></i>"), "ty");
      chat().appendChild(t); scrollDown();
      timers.push(setTimeout(() => { t.remove(); res(); }, ms));
    });
  }

  async function play(msgs) {
    for (const m of msgs) {
      if (m.delay) await new Promise((r) => timers.push(setTimeout(r, m.delay)));
      if (m.from && m.from !== "A" && m.t !== "react" && !m.instant) await typing(m.from, m.type || 650);
      render(m); scrollDown();
      await new Promise((r) => timers.push(setTimeout(r, 160)));
    }
  }

  function setNarr(step) {
    $("#day").textContent = step.day || "";
    $("#narr").innerHTML = step.note || "";
    document.querySelectorAll("#days button").forEach((b) => b.classList.toggle("on", b.dataset.day === step.beat));
  }

  function setNext(label, enabled) {
    const n = $("#next"); n.textContent = label; n.disabled = !enabled;
  }

  async function go(k) {
    if (k >= V.steps.length) { setNext("Week done. Start over", true); i = V.steps.length; return; }
    i = k; const step = V.steps[k];
    setNarr(step);
    setNext("…", false);
    await play((typeof step.msgs === "function" ? step.msgs() : step.msgs) || []);
    if (step.wait) {
      waiting = step.wait;
      const target = step.wait.on ? chat().querySelector(`[data-id="${step.wait.on}"]`) : null;
      if (target) { target.classList.add("pulse"); target.onclick = () => openSheet(step.wait.sheet, target); }
      if (step.wait.banner) { const b = $("#banner"); b.classList.add("on", "pulse"); b.onclick = () => { b.classList.remove("on", "pulse"); b.onclick = null; done(); }; }
      setNext(step.wait.hint || "Your turn: tap the card", false);
    } else setNext(k === V.steps.length - 1 ? "Start over" : "Next", true);
  }

  function done(result) {
    const w = waiting; waiting = null;
    chat().querySelectorAll(".pulse").forEach((e) => { e.classList.remove("pulse"); e.onclick = null; });
    if (w && w.after) { const extra = w.after(result) || []; play(extra).then(() => go(i + 1)); }
    else go(i + 1);
  }
  window.SP.done = done;

  function openSheet(name, target) {
    const s = $("#sheet"), body = $("#sheetbody");
    body.innerHTML = "";
    const f = V.sheets[name];
    f(body, (result) => { s.classList.remove("on"); done(result); }, target);
    s.classList.add("on");
  }
  window.SP.closeSheet = () => $("#sheet").classList.remove("on");

  function reset() {
    timers.forEach(clearTimeout); timers = [];
    chat().innerHTML = ""; waiting = null; $("#sheet").classList.remove("on"); $("#banner").classList.remove("on", "pulse");
    i = -1;
  }

  async function jump(beat) {
    reset();
    const k = V.steps.findIndex((s) => s.beat === beat);
    // replay earlier steps instantly so the chat shows history
    for (let j = 0; j < k; j++) {
      const sm = V.steps[j].msgs; for (const m of ((typeof sm === "function" ? sm() : sm) || [])) if (m.t !== "banner") render(m);
      const w = V.steps[j].wait;
      if (w && w.after) for (const m of (w.after(w.dflt) || [])) if (m.t !== "banner") render(m);
    }
    chat().querySelectorAll(".pulse").forEach((e) => e.classList.remove("pulse"));
    scrollDown();
    go(k);
  }

  function load(key) {
    V = window.VERSIONS[key]; lofi = !!V.lofi;
    PEOPLE.A.av = "cat8-1.png"; PEOPLE.J.av = "cat8-2.png"; PEOPLE.R.av = "cat8-3.png";
    window.drawAvs && window.drawAvs();
    document.body.classList.toggle("lofi", lofi);
    document.querySelectorAll("#vers button").forEach((b) => b.classList.toggle("on", b.dataset.v === key));
    $("#vnote").innerHTML = V.note || "";
    const days = $("#days"); days.innerHTML = "";
    const seen = new Set();
    V.steps.forEach((s) => { if (s.beat && !seen.has(s.beat)) { seen.add(s.beat); const b = el("button", "", esc(s.beat)); b.dataset.day = s.beat; b.onclick = () => jump(s.beat); days.appendChild(b); } });
    $("#title").textContent = V.chatTitle || "Trail Crew";
    reset(); go(0);
  }

  window.addEventListener("DOMContentLoaded", () => {
    const vers = $("#vers");
    Object.entries(window.VERSIONS).forEach(([k, v]) => { const b = el("button", "", esc(v.label)); b.dataset.v = k; b.onclick = () => load(k); vers.appendChild(b); });
    $("#next").onclick = () => { if (i >= V.steps.length - 1 && !waiting) { reset(); go(0); } else if (!waiting) go(i + 1); };
    $("#sheetx").onclick = () => $("#sheet").classList.remove("on");
    const keys = Object.keys(window.VERSIONS);
    load(new URLSearchParams(location.search).get("v") || keys[keys.length - 1]);
  });
})();
