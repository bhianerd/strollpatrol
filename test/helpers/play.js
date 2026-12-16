// Plays a whole scripted week the way a person would: tap the glowing card, answer the sheet, press Next.
// `choices` picks the answers, so tests can walk different paths through the week.
const { load } = require("./load");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DEFAULTS = { vote: 0, skipTrailhead: false, lateSeal: true, record: true, uphillSkip: false, campSkip: false, call: "in", callTimes: ["Sat evening"] };

async function answer(d, c, log) {
  const b = d.getElementById("sheetbody");
  const q = (s) => b.querySelector(s);
  const primary = () => q(".primary");
  if (q(".catgrid")) {
    q('.catgrid button[data-n="1"]').click(); primary().click(); return "pickcat";
  }
  if (q(".rgrid")) { q(".rgrid button").click(); return "react"; }
  if (q(".bigvote.three")) {
    q(`.bigvote button[data-v="${c.call}"]`).click(); await sleep(20);
    if (q(".times")) {
      if (c.callTimes === "any") q(".ghost").click();
      else { [...b.querySelectorAll(".times button")].filter((x) => c.callTimes.includes(x.textContent)).forEach((x) => x.click()); primary().click(); }
    }
    return "call";
  }
  if (q(".bigvote")) {
    q(`.bigvote button[data-v="${c.vote}"]`).click(); await sleep(20);
    const cv = q(".bigvote") && primary(); if (cv && !cv.disabled) cv.click();
    return "vote";
  }
  if (q("#rb")) {
    const chip = q(".sealbox .chips.pick button");
    if (chip && c.lateSeal) { chip.click(); q("#sealit").click(); log.push("  sealed late"); }
    if (c.record) { q("#rb").click(); await sleep(150); q("#ms").click(); } else q("#mn").click();
    return "mic";
  }
  if (q("#pcdone")) {
    const va = q("#vadd"); if (va && c.record) { va.click(); await sleep(150); }
    const fl = q("#fl"); if (fl) fl.click();
    q("#pcdone").click(); return "postcard";
  }
  if (/Add to the fire/.test(b.textContent)) { (c.campSkip ? q(".ghost") : primary()).click(); return "campfire"; }
  if (/Uphill question/.test(q("h3") ? q("h3").textContent : "")) { (c.uphillSkip ? q(".ghost") : primary()).click(); return "uphill"; }
  if (/Seal it/.test(b.textContent)) {
    if (c.skipTrailhead && q(".ghost")) { q(".ghost").click(); log.push("  skipped"); return "trailhead"; }
    const chip = q(".chips.pick button"); if (chip) chip.click();
    primary().click(); return "trailhead";
  }
  throw new Error("Unknown sheet: " + b.innerHTML.slice(0, 200));
}

async function playWeek(html, version, choices) {
  const c = Object.assign({}, DEFAULTS, choices);
  const { dom, d, errors } = load(html, version);
  const log = [], sheets = [];
  const imgs = new Set();
  const seeImgs = () => d.querySelectorAll("img").forEach((x) => imgs.add(x.getAttribute("src")));
  let finished = false;
  await sleep(200);
  for (let guard = 0; guard < 60 && !finished; guard++) {
    await sleep(120);
    const next = d.getElementById("next");
    const day = d.getElementById("day").textContent;
    if (/Start over/.test(next.textContent)) { finished = true; break; }
    const banner = d.querySelector("#banner.pulse");
    const pulse = d.querySelector("#chat .pulse");
    if (banner) { log.push(day + " | banner"); banner.click(); continue; }
    if (pulse) {
      log.push(day + " | card " + pulse.dataset.id);
      pulse.click(); await sleep(30);
      seeImgs();
      sheets.push(await answer(d, c, log));
      continue;
    }
    seeImgs();
    if (!next.disabled) { log.push(day + " | next"); next.click(); }
  }
  seeImgs();
  const text = (s) => { const e = d.querySelector(s); return e ? e.textContent.replace(/\s+/g, " ").trim() : null; };
  const result = {
    finished, log, sheets, errors, imgs: [...imgs],
    cards: [...d.querySelectorAll("#chat .card")].map((x) => x.dataset.id || x.className),
    rows: d.querySelectorAll("#chat .row").length,
    callCard: text('[data-id="call"]'),
    forkCard: text('[data-id="fk"]'),
    chat: text("#chat"),
    dom, d,
  };
  return result;
}

module.exports = { playWeek, sleep };
