// Pure game logic, kept apart from the DOM so it can be unit tested (test/logic.test.js).
// Loaded before week.js in the page and the app; in Node it is a CommonJS module.
(function (root) {
  // Which call times each person picked: { A: [...], R: [...], J: [...] } -> { time: [people] }
  function tallySlots(callTimes, want, people) {
    const who = people || ["A", "R", "J"];
    const slots = {};
    callTimes.forEach((t) => { slots[t] = who.filter((k) => (want[k] || []).includes(t)); });
    return slots;
  }

  // The time most people can make. Ties go to the earlier time in the list.
  function bestSlot(callTimes, slots) {
    return callTimes.reduce((b, t) => (slots[t].length > (slots[b] || []).length ? t : b), callTimes[0]);
  }

  // The line on the call card once everyone has answered.
  function callSummary(best, slots, nameOf) {
    const names = slots[best].map((k) => (k === "A" ? "you" : nameOf(k)));
    return slots[best].length === 3
      ? `${best} works for all three of you.`
      : `${best} works for ${names.join(" and ")}. No pressure to decide now.`;
  }

  // Friday fork: how the vote card fills in after you vote v (0 = first path, 1 = second).
  // Returns the three vote states in order (votes per path, and whose faces show) and the winning path.
  function forkTally(v, scenes) {
    const a = v === 0;
    const steps = [
      { votes: a ? [1, 0] : [0, 1], vf: a ? [["A"], []] : [[], ["A"]] },
      { votes: a ? [2, 0] : [1, 1], vf: a ? [["A", "R"], []] : [["R"], ["A"]] },
      scenes
        ? { votes: a ? [3, 0] : [1, 2], vf: a ? [["A", "R", "J"], []] : [["R"], ["A", "J"]] }
        : { votes: a ? [3, 0] : [2, 1] },
    ];
    return { steps, win: scenes ? v : 0 };
  }

  const api = { tallySlots, bestSlot, callSummary, forkTally };
  root.SP_LOGIC = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
