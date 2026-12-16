// Unit tests for the pure game logic in prototype/logic.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../prototype/logic.js");

const TIMES = ["Fri evening", "Sat afternoon", "Sat evening", "Sun afternoon"];
const name = (k) => ({ J: "Juniper", R: "Rowan" }[k]);

test("tallySlots lists who can make each time", () => {
  const s = L.tallySlots(TIMES, { A: ["Sat evening"], R: ["Sat evening", "Sun afternoon"], J: ["Sat evening"] });
  assert.deepEqual(s["Sat evening"], ["A", "R", "J"]);
  assert.deepEqual(s["Sun afternoon"], ["R"]);
  assert.deepEqual(s["Fri evening"], []);
});

test("tallySlots treats someone with no answer as no times", () => {
  const s = L.tallySlots(TIMES, { R: ["Fri evening"] });
  assert.deepEqual(s["Fri evening"], ["R"]);
});

test("bestSlot picks the time most people can make", () => {
  const s = L.tallySlots(TIMES, { A: ["Sun afternoon"], R: ["Sat evening", "Sun afternoon"], J: ["Sat evening"] });
  // Sat evening and Sun afternoon both have 2; the earlier one in the list wins the tie.
  assert.equal(L.bestSlot(TIMES, s), "Sat evening");
});

test("bestSlot falls back to the first time when nobody picked any", () => {
  const s = L.tallySlots(TIMES, { A: [], R: [], J: [] });
  assert.equal(L.bestSlot(TIMES, s), "Fri evening");
});

test("callSummary says all three when everyone can make it", () => {
  const s = L.tallySlots(TIMES, { A: ["Sat evening"], R: ["Sat evening"], J: ["Sat evening"] });
  assert.equal(L.callSummary("Sat evening", s, name), "Sat evening works for all three of you.");
});

test("callSummary names who can make it and never presses", () => {
  const s = L.tallySlots(TIMES, { A: [], R: ["Sat evening", "Sun afternoon"], J: ["Sat evening"] });
  assert.equal(L.callSummary("Sat evening", s, name), "Sat evening works for Rowan and Juniper. No pressure to decide now.");
  const s2 = L.tallySlots(TIMES, { A: ["Sun afternoon"], R: ["Sun afternoon"], J: [] });
  assert.equal(L.callSummary("Sun afternoon", s2, name), "Sun afternoon works for you and Rowan. No pressure to decide now.");
});

for (const scenes of [true, false]) {
  for (const v of [0, 1]) {
    test(`forkTally (vote ${v}, scenes ${scenes}) adds one vote per friend and the winner leads`, () => {
      const { steps, win } = L.forkTally(v, scenes);
      assert.equal(steps.length, 3);
      steps.forEach((s, i) => assert.equal(s.votes[0] + s.votes[1], i + 1, "votes after " + (i + 1) + " friends"));
      for (const s of steps) if (s.vf) s.vf.forEach((faces, k) => assert.equal(faces.length, s.votes[k], "faces match the count"));
      // Your own vote is on the path you picked, from the first card on.
      if (steps[0].vf) assert.ok(steps[0].vf[v].includes("A"));
      const last = steps[2].votes;
      assert.ok(last[win] >= last[1 - win], "the winning path has the most votes");
      if (scenes) assert.equal(win, v, "with scenes, the crew follows your pick"); else assert.equal(win, 0);
    });
  }
}
