// Loads the prototype into jsdom, the same files the app bundles, with timers sped up 50x.
const { JSDOM } = require("jsdom");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..", "..");
const PROTO = path.join(ROOT, "prototype");

// prototype/index.html with its <script src> tags inlined (what the web page runs).
function pageHtml() {
  return fs.readFileSync(path.join(PROTO, "index.html"), "utf8").replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, f) => `<script>${fs.readFileSync(path.join(PROTO, f), "utf8")}</script>`);
}

// The HTML string that ships inside the app (assets/prototype-html.js, made by `npm run bundle`).
function appHtml() {
  const src = fs.readFileSync(path.join(ROOT, "assets", "prototype-html.js"), "utf8");
  const json = src.slice(src.indexOf("export default ") + "export default ".length).trim().replace(/;$/, "");
  return JSON.parse(json);
}

function load(html, version) {
  const errors = [];
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    url: "https://stroll.test/" + (version ? "?v=" + version : ""),
    beforeParse(w) {
      const st = w.setTimeout.bind(w);
      w.setTimeout = (f, ms) => st(f, Math.min(5, (ms || 0) / 50));
      w.addEventListener("error", (e) => errors.push(e.message));
      w.HTMLElement.prototype.scrollIntoView = () => {};
    },
  });
  dom.window.console.error = (...a) => errors.push(a.join(" "));
  return { dom, w: dom.window, d: dom.window.document, errors };
}

module.exports = { load, pageHtml, appHtml, ROOT, PROTO };
