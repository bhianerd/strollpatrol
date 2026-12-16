// The HTML string the iPhone app loads (assets/prototype-html.js) is current and plays the week on its own.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { appHtml, pageHtml, PROTO } = require("./helpers/load");
const { playWeek } = require("./helpers/play");

test("the app bundle is self-contained: no outside scripts or pictures", () => {
  const html = appHtml();
  assert.doesNotMatch(html, /<script src=/);
  assert.equal((html.match(/src="(?!data:|\$\{)[^"]+"/g) || []).length, 0);
  assert.match(html, /documentElement\.classList\.add\("app"\)/, "uses the phone layout");
});

test("the app bundle includes every prototype script (run `npm run bundle` after editing prototype/)", () => {
  const html = appHtml();
  const scripts = [...fs.readFileSync(path.join(PROTO, "index.html"), "utf8").matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  for (const f of scripts) {
    const firstLine = fs.readFileSync(path.join(PROTO, f), "utf8").split("\n")[0];
    assert.ok(html.includes(firstLine), `${f} is in the app bundle`);
  }
});

test("the app plays the newest round to the end", async () => {
  const r = await playWeek(appHtml(), "");
  assert.deepEqual(r.errors, []);
  assert.ok(r.finished, r.log.join("\n"));
  assert.match(r.callCard, /Sat evening works for all three of you\./);
  r.dom.window.close();
});

test("the app ships with placeholder friends only, no real people's names", () => {
  // Pictures are base64 and can spell anything by chance, so read only the text.
  const text = appHtml().replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, "");
  assert.doesNotMatch(text, /\bAbs\b/i);
  assert.match(text, /name: "Juniper"/);
  assert.match(text, /name: "Rowan"/);
});

test("every picture the app shows is embedded, including the cat picker's", async () => {
  // The WebView loads the game from a string, so a picture named by file (cat8-3.png) shows as blank.
  // 0.7.1 shipped the character picker that way, because its names are built at runtime.
  const r = await playWeek(appHtml(), "");
  const notEmbedded = r.imgs.filter((s) => !/^data:image\/png;base64,/.test(s || ""));
  assert.deepEqual(notEmbedded, [], "pictures the app can't load");
  const cats = r.imgs.filter((s) => s && s.length > 100);
  assert.ok(r.sheets.includes("pickcat"), "the week opens the cat picker");
  for (let n = 1; n <= 8; n++) {
    const want = "data:image/png;base64," + fs.readFileSync(path.join(PROTO, `cat8-${n}.png`)).toString("base64");
    assert.ok(cats.includes(want), `cat ${n} shows on the picker`);
  }
  r.dom.window.close();
});
