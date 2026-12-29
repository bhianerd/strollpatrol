// Runs month.py's page scripts against the Playground page in jsdom, for a quick check of the script itself
// before the long simulator run. Reads one JSON string (a script body) per line on stdin, answers one JSON line.
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const { JSDOM } = require(path.join(__dirname, "..", "..", "..", "node_modules", "jsdom"));

const WEB = path.join(__dirname, "..", "..", "..", "web");
const html = fs.readFileSync(path.join(WEB, "index.html"), "utf8").replace(
  /<script src="([^"]+)"><\/script>/g, (_, f) => `<script>${fs.readFileSync(path.join(WEB, f), "utf8")}</script>`);
const errors = [];
const dom = new JSDOM(html, {
  runScripts: "dangerously", url: "https://stroll.test/", pretendToBeVisual: true,
  beforeParse(w) {
    Object.assign(w, { CompressionStream, DecompressionStream, Response, Blob, TextEncoder, TextDecoder });
    Object.defineProperty(w, "crypto", { value: globalThis.crypto });
    w.SP_NO_AUTOPLAY = true;
    const st = w.setTimeout.bind(w);
    w.setTimeout = (f, ms, ...a) => st(f, Math.min(5, (ms || 0) / 50), ...a);
    w.scrollTo = () => {};
    w.HTMLElement.prototype.scrollIntoView = () => {};
    Object.defineProperty(w.HTMLElement.prototype, "innerText", { get() { return this.textContent; }, set(v) { this.textContent = v; } });
    w.addEventListener("error", (e) => errors.push(e.message));
  },
});
const w = dom.window;
w.console.error = (...a) => errors.push(a.join(" "));
const rl = readline.createInterface({ input: process.stdin });
rl.on("line", async (line) => {
  const body = JSON.parse(line);
  let out;
  try {
    const fn = new w.Function(`return (async () => { ${body} })();`);
    const r = await fn();
    out = { ok: true, r: r === undefined ? null : r, errors: errors.splice(0) };
  } catch (e) { out = { ok: false, err: String(e && e.message || e), errors: errors.splice(0) }; }
  process.stdout.write(JSON.stringify(out) + "\n");
});
