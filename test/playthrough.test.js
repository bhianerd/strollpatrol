// Plays the whole week of every design round in jsdom, answering each card, and checks the results.
const test = require("node:test");
const assert = require("node:assert/strict");
const { pageHtml } = require("./helpers/load");
const { playWeek } = require("./helpers/play");

const html = pageHtml();
const ROUNDS = ["v01", "v02", "v03", "v04", "v05", "v06", "v07"];

test("every design round plays to the end with no errors", { concurrency: true }, async (t) => {
  await Promise.all(ROUNDS.map((v) =>
    t.test(v, async () => {
      const r = await playWeek(html, v);
      assert.deepEqual(r.errors, [], "no script errors");
      assert.ok(r.finished, "reaches the end of the week:\n" + r.log.join("\n"));
      assert.ok(r.rows > 15, "the chat filled up");
      r.dom.window.close();
    })));
});

test("v07 happy path: everyone picks Saturday evening for the call", async () => {
  const r = await playWeek(html, "v07");
  assert.ok(r.finished);
  assert.deepEqual(r.sheets.slice(0, 2), ["pickcat", "trailhead"]);
  assert.ok(r.sheets.includes("postcard") && r.sheets.includes("call"));
  assert.match(r.callCard, /Sat evening works for all three of you\./);
  assert.ok(r.d.querySelector('.microw img[alt="Your cat"]'), "your voice stamp is saved for Sunday");
  r.dom.window.close();
});

test("v07: voting for the bog sends Sunday's postcard to the bog scene", async () => {
  const r = await playWeek(html, "v07", { vote: 1 });
  assert.ok(r.finished);
  assert.match(r.chat, /bog\. I want to see rowan fall in/);
  r.dom.window.close();
});

test("v07: skipping costs nothing (skip trailhead, then seal late; skip campfire; no recording)", async () => {
  const r = await playWeek(html, "v07", { skipTrailhead: true, lateSeal: true, record: false, campSkip: true, uphillSkip: true });
  assert.deepEqual(r.errors, []);
  assert.ok(r.finished, r.log.join("\n"));
  assert.ok(r.log.includes("  skipped"), "skipped the trailhead");
  assert.ok(r.log.includes("  sealed late"), "the trail card offered a way back");
  assert.ok(r.d.querySelector(".microw"), "the trail mic is still there");
  assert.equal(r.d.querySelector('.microw img[alt="Your cat"]'), null, "no stamp from you when you didn't record");
  r.dom.window.close();
});

test("v07: a 'maybe later' on the call never claims a time works for you", async () => {
  const r = await playWeek(html, "v07", { call: "maybe" });
  assert.ok(r.finished);
  assert.match(r.callCard, /Sat evening works for Rowan and Juniper\. No pressure/);
  assert.match(r.chat, /maybe later/);
  r.dom.window.close();
});

test("v07: 'any time works' counts you in for every time", async () => {
  const r = await playWeek(html, "v07", { callTimes: "any" });
  assert.match(r.callCard, /Sat evening works for all three of you\./);
  r.dom.window.close();
});

test("jumping straight to a day replays the history without errors", async () => {
  const { load } = require("./helpers/load");
  const { sleep } = require("./helpers/play");
  const { d, errors, dom } = load(html, "v07");
  await sleep(200);
  const days = [...d.querySelectorAll("#days button")].map((b) => b.dataset.day);
  assert.ok(days.length >= 6);
  for (const day of days) {
    d.querySelector(`#days button[data-day="${day}"]`).click();
    await sleep(150);
    assert.ok(d.querySelectorAll("#chat .row").length > 0, day + " shows history");
  }
  assert.deepEqual(errors, []);
  dom.window.close();
});
