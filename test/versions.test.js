// Every design round builds a complete, consistent week: no missing sheets, card kinds or defaults.
const test = require("node:test");
const assert = require("node:assert/strict");
const { load, pageHtml } = require("./helpers/load");

const { w } = load(pageHtml());
const V = w.VERSIONS;
const keys = Object.keys(V);

test("all design rounds are registered, newest last", () => {
  assert.deepEqual(keys, ["v01", "v02", "v03", "v04", "v05", "v06", "v07"]);
});

for (const k of keys) {
  test(`${k}: every step is well formed`, () => {
    const v = V[k];
    assert.ok(v.steps.length >= 8, "a full week has at least 8 steps");
    assert.ok(v.label, "has a label");
    for (const [i, s] of v.steps.entries()) {
      assert.ok(s.beat && s.day, `step ${i} has a beat and a day`);
      const msgs = typeof s.msgs === "function" ? null : s.msgs;
      for (const m of msgs || []) if (m.t === "card") assert.equal(typeof v.cards[m.kind], "function", `step ${i}: card kind ${m.kind} has a renderer`);
      if (s.wait && s.wait.sheet) {
        assert.equal(typeof v.sheets[s.wait.sheet], "function", `step ${i}: sheet ${s.wait.sheet} exists`);
        assert.notEqual(s.wait.dflt, undefined, `step ${i}: sheet ${s.wait.sheet} has a default answer for day jumps`);
        assert.ok(s.wait.hint, `step ${i}: tells you what to tap`);
      }
    }
  });

  test(`${k}: kickoff comes first and Sunday's postcard is in the week`, () => {
    const beats = V[k].steps.map((s) => s.beat);
    assert.equal(V[k].steps[0].wait.sheet, "pickcat", "the week opens with picking a cat");
    assert.ok(beats.includes("Sun"));
  });
}
