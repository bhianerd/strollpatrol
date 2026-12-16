// "How we got here": the brief, the flows and a log of each design round.
(function () {
  const R = window.ROUNDS || [];
  const brief = `
<h2>1. Design brief</h2>
<div class="box">
<p><b>Problem.</b> Three close friends are busy. The group chat goes quiet for weeks, then everyone feels a little further apart.</p>
<p><b>Goal.</b> A small shared ritual inside iMessage that brings the group chat back to life a few times a week, and helps everyone feel a little closer. Success after two weeks: each friend joins at least 3 of the 5 beats a week, and someone suggests a real call.</p>
<p><b>Who it's for.</b> 3 to 4 close friends on iPhone. Not strangers, not fitness fans, not big groups (up to 8 later).</p>
<p><b>Feel.</b> A storybook walk: trail cats, a sleepy capybara ranger, forest green, sunset orange, paper cream. Never steps, streaks or leaderboards.</p>
<p><b>Rules we won't break.</b> Never show who didn't show up. Skipping costs nothing. Deep questions are opt-in. The app never messages on its own: a person always taps Send.</p>
</div>
<h2>2. The week, as flows</h2>
<div class="box">
<div class="flow"><b>Kickoff</b> <span>Open app drawer</span><i>→</i><span>Pick a cat</span><i>→</i><span>Send invite</span><i>→</i><span>Friends join</span><i>→</i><span>Seal a prediction</span></div>
<div class="flow"><b>Thu</b> <span>9 AM nudge</span><i>→</i><span>Whoever taps sends the bounty</span><i>→</i><span>Named friend sends a photo</span><i>→</i><span>Others react</span></div>
<div class="flow"><b>Fri</b> <span>Fork card</span><i>→</i><span>Vote</span><i>→</i><span>Result + funny sticker</span></div>
<div class="flow"><b>Sat</b> <span>Campfire question</span><i>→</i><span>Answer, pick who sees it, or save it</span><i>→</i><span>Nudge to answer one friend</span></div>
<div class="flow"><b>Sun</b> <span>Postcard card</span><i>→</i><span>Open: funny scene</span><i>→</i><span>Back: photo, fork, lines, voice stamps</span></div>
<div class="flow"><b>Week 4</b> <span>Then vs. now</span><i>→</i><span>Call nudge (only if 2+ joined)</span></div>
</div>`;
  const rounds = R.map((r) => `
<h2>${r.title}</h2>
<div class="box">${r.body}</div>`).join("");
  window.addEventListener("DOMContentLoaded", () => { document.getElementById("howdoc").innerHTML = brief + rounds + (window.ROUNDS_TAIL || ""); });
})();
