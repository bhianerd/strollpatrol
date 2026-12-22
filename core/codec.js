// Packs the crew's state into the bubble's link and back.
// JSON, squeezed with deflate (built into Safari and Node), then base64url. Apple caps a message
// link at 5,000 characters; we stay under BUDGET and say so if a send would go over.
(function (root) {
  const BUDGET = 4500;
  const PREFIX = "1"; // codec version

  const b64url = (bytes) => {
    let s = ""; bytes.forEach((b) => { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  const unb64url = (str) => {
    const s = atob(str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  };
  async function pipe(bytes, stream) {
    const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await out.arrayBuffer());
  }

  async function encode(state) {
    const json = new TextEncoder().encode(JSON.stringify(state));
    return PREFIX + b64url(await pipe(json, new CompressionStream("deflate-raw")));
  }

  async function decode(token) {
    if (!token || token[0] !== PREFIX) return null;
    try {
      const bytes = await pipe(unb64url(token.slice(1)), new DecompressionStream("deflate-raw"));
      const st = JSON.parse(new TextDecoder().decode(bytes));
      return st && st.v === 1 && st.c && st.p ? st : null;
    } catch (e) { return null; }
  }

  // What actually goes in a bubble: this week and last week; if that's over budget, this week only.
  // Each phone keeps the full history in its own passport, so nothing is lost on the phone that sent it.
  async function encodeForLink(state, week, game) {
    // Keep the check-in stamp, never the unshared text or its prompt.
    const shared = game.trim(state, week);
    for (const player of Object.values(shared.p)) {
      for (const row of Object.values(player.w || {})) {
        if (row.a && !row.ok) {
          row.a = "Kept on the original device";
          row.hidden = 1;
          row.q = 0;
        }
      }
    }
    let token = await encode(shared);
    if (token.length > BUDGET) token = await encode(game.trim(shared, week, 1));
    if (token.length > BUDGET) throw new Error("too big for one bubble");
    return token;
  }

  const api = { encode, decode, encodeForLink, BUDGET };
  root.SP_CODEC = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
