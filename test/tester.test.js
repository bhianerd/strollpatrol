// The tester log's one-time "Ranger sign-in" card (web/app.js, SP_APP.tester). The native side decides
// when to ask (native/Shared/TesterLog.swift); the page shows the card, sends back the name, and steps aside.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const WEB = path.join(__dirname, "..", "web");
const pageHtml = () => fs.readFileSync(path.join(WEB, "index.html"), "utf8").replace(
  /<script src="([^"]+)"><\/script>/g, (_, f) => `<script>${fs.readFileSync(path.join(WEB, f), "utf8")}</script>`);

async function boot() {
  const errors = [], host = [];
  const dom = new JSDOM(pageHtml(), {
    runScripts: "dangerously", url: "https://stroll.test/",
    beforeParse(w) { Object.assign(w, { CompressionStream, DecompressionStream, Response, Blob, TextEncoder, TextDecoder }); w.SP_NO_AUTOPLAY = true; w.addEventListener("error", (e) => errors.push(e.message)); },
  });
  const w = dom.window, d = w.document; W = w;
  w.console.error = (...a) => errors.push(a.join(" "));
  await w.SP_PLAY.start({ today: "2026-12-16" });
  const play = w.SP_HOST;
  w.SP_HOST = (m) => { host.push(m); play(m); };
  return { w, d, errors, host };
}
// Waits a moment, then for any opening or send the page is still working on (compression is async,
// and a busy machine can take longer than the moment).
let W = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tick = async () => { await sleep(15); if (W && W.SP_APP && W.SP_APP._settled) { await W.SP_APP._settled(); await sleep(0); } };
const text = (d) => d.getElementById("app").textContent;
const button = (d, label) => [...d.querySelectorAll("#app button")].find((b) => b.textContent.trim() === label);

test("without the question the game shows as before", async () => {
  const t = await boot();
  t.w.SP_APP.tester({ ask: false, name: "" });
  assert.match(text(t.d), /Start a trail/);
  assert.doesNotMatch(text(t.d), /Ranger sign-in/);
  assert.deepEqual(t.errors, []);
});

test("the ranger asks once, says what's sent, and passes the name on", async () => {
  const t = await boot();
  t.w.SP_APP.tester({ ask: true, name: "" });
  assert.match(text(t.d), /Ranger sign-in/);
  assert.match(text(t.d), /first name, the app's build, your phone model and iOS version/);
  assert.match(text(t.d), /Nothing from your chats or answers/);
  assert.doesNotMatch(text(t.d), /Start a trail/, "the card comes before the game");
  assert.ok(button(t.d, "Sign the trail log").disabled, "no empty sign-in");

  const field = t.d.querySelector('input[placeholder="First name"]');
  assert.strictEqual(field.maxLength, 40);
  field.value = "  Juniper "; field.dispatchEvent(new t.w.Event("input")); await tick();
  assert.ok(!button(t.d, "Sign the trail log").disabled);
  button(t.d, "Sign the trail log").click(); await tick();

  assert.deepEqual(t.host.filter((m) => m.type === "tester"), [{ type: "tester", name: "Juniper" }]);
  assert.match(text(t.d), /Start a trail/, "the game follows");
  assert.strictEqual(t.d.querySelector("#app input[type=text]").value, "Juniper", "the trail name starts as the first name");
  assert.deepEqual(t.errors, []);
});

test("Skip sends no name and the game goes on", async () => {
  const t = await boot();
  t.w.SP_APP.tester({ ask: true });
  button(t.d, "Skip").click(); await tick();
  assert.deepEqual(t.host.filter((m) => m.type === "tester"), [{ type: "tester", name: null }]);
  assert.match(text(t.d), /Start a trail/);
  assert.strictEqual(t.d.querySelector("#app input[type=text]").value, "", "no name to fill in");
});

test("a name is shown as text, never as HTML, and the question survives a reload of the crew", async () => {
  const t = await boot();
  t.w.SP_APP.tester({ ask: true });
  await t.w.SP_APP.load({ token: null, saved: null, me: "seat0001", today: "2026-12-16", mode: "expanded" });
  assert.match(text(t.d), /Ranger sign-in/, "opening a bubble doesn't skip the question");
  t.w.SP_APP.tester({ ask: false, name: "<img src=x onerror=alert(1)>" });
  assert.strictEqual(t.d.querySelectorAll("#app img[src=x]").length, 0);
});

test("in the compact sheet the ranger waits behind Open", async () => {
  const t = await boot();
  t.w.SP_APP.tester({ ask: true });
  t.w.SP_APP.setMode("compact");
  assert.match(text(t.d), /Ranger sign-in/);
  button(t.d, "Open").click(); await tick();
  assert.deepEqual(t.host.filter((m) => m.type === "expand"), [{ type: "expand" }]);
});
