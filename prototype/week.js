// The scripted week. buildWeek(opts) returns one version; opts switch the design changes made in each round.
(function () {
  const { img, esc } = window.SP;
  const P = (n) => window.SP.PEOPLE[n];
  const catOf = (n) => (n === "A" ? "Your cat" : P(n).name + "'s cat");

  window.buildWeek = function (o) {
    const cards = {}, sheets = {}, steps = [];
    const st = { fork: 0 };
    const SCENES = o.forkScenes || [["postcard-w1.png", "Whisker Peak"], ["postcard-w1.png", "Whisker Peak"]];
    const faces = (arr) => (arr || []).map((n) => img(P(n).av, catOf(n), "mini")).join("");
    const ui = (s) => esc(s);
    const DEPTH = ["", "Easy trail", "Gentle climb", "Uphill", "Deep woods"];
    const depth = (n) => o.ladder ? `<span class="depth d${n}">${"▲".repeat(n)} ${DEPTH[n]}</span>` : "";

    // ---------- cards (bubbles in the chat) ----------
    cards.setup = () => `<div class="ct">${img("capy-plain.png", "ranger waving", "cimg sm")}<div><b>Start a Stroll Patrol crew</b><p>Tap to pick your trail cat.</p></div></div>`;
    cards.invite = (m) => `<div class="hero">${img("capy-plain.png", "ranger waving", "cimg")}</div><b>${ui(o.inviteTitle)}</b><p>${ui(m.text || "")}</p>${m.crew ? `<div class="crewrow">${m.crew.map((n) => img(P(n).av, catOf(n), "mini")).join("")}<span>${m.crew.length} of 3 on the trail</span></div>` : ""}`;
    cards.trailhead = (m) => (m.crew ? `<div class="hero">${img("capy-plain.png", "ranger waving", "cimg")}</div><b>${ui(o.inviteTitle)}</b><div class="crewrow">${faces(m.crew)}<span>on the trail</span></div>` : "") +
      `<div class="ct">${img("react-cat-tux-happy.png", "cat with camera", "cimg sm")}<div><b>Trailhead prediction</b><p>${ui(o.trailheadQ)}</p></div></div>` +
      (m.sealedBy ? `<div class="crewrow">${m.sealedBy.length ? faces(m.sealedBy) + "<span>sealed · opens week 4</span>" : "<span>Opens on week 4's postcard</span>"}</div>` +
        (o.thWayBack && !m.sealedBy.includes("A") && m.sealedBy.length ? `<p class="fine mine">${ui(o.thWayBackCard)}</p>` : "") :
      m.sealed != null ? `<div class="meter">${"●".repeat(m.sealed)}${"○".repeat(3 - m.sealed)} <span>${m.sealed} of 3 sealed${o.trailheadReveal ? " · opens on week 4's postcard" : ""}</span></div>` : "") +
      (m.mic ? `<div class="microw"><b>🎙 Trail mic</b>${m.mic.length ? `${faces(m.mic)}<span>saved for Sunday</span>` : `<span>${ui(o.micEmpty)}</span>`}${o.ladder ? `</div><p class="fine">${depth(1)} ${ui(o.micPrompt)}</p>` : "</div>"}` : "");
    cards.bounty = (m) => `<div class="ct">${img(P("J").av, "Juniper's cat", "cimg sm")}<div><b>${ui(o.bountyTitle)}</b>${depth(2)}<p>${ui(o.bountyAsk)}</p>${o.bountyFallback ? `<p class="fine">${ui(o.bountyFallback)}</p>` : ""}</div></div>${m.photo ? `<div class="photo">${img("photo-juniper.png", "Juniper's photo: his desk, laptop and a mug", "pimg")}<span>${ui(m.photo)}</span></div>` : ""}`;
    cards.fork = (m) => `<div class="hero dusk">${img("capy-lantern-svg.png", "ranger holding a lantern", "cimg")}</div><b>${ui(o.forkTitle)}</b>${depth(3)}<p>${ui(o.forkQ)}</p>${o.voteFaces ? `<div class="votes"><div><span>${ui(o.forkA)}</span><em class="vf">${faces(m.vf && m.vf[0])}</em></div><div><span>${ui(o.forkB)}</span><em class="vf">${faces(m.vf && m.vf[1])}</em></div></div>` :
      m.votes ? `<div class="votes"><div><span>${ui(o.forkA)}</span><em>${m.votes[0]}</em></div><div><span>${ui(o.forkB)}</span><em>${m.votes[1]}</em></div></div>` : `<div class="votes"><div><span>${ui(o.forkA)}</span></div><div><span>${ui(o.forkB)}</span></div></div>`}`;
    const forkRes = () => o.forkScenes ? (st.fork === 0 ? o.forkResultA : o.forkResultB) : o.forkResult;
    cards.forkresult = () => o.forkScenes
      ? `<div class="pc">${img(SCENES[st.fork][0], "Sunday's postcard place: " + SCENES[st.fork][1], "pcimg")}</div><b>${ui(forkRes())}</b><p>${ui(o.forkResultSub)}</p>${o.uphillAfter ? `<p class="qline">${depth(3)} ${ui(o.forkDeepQ)}</p><p class="fine">Optional. Tap to answer.</p>` : ""}`
      : `<div class="hero dusk">${img("react-cat-orange-shock.png", "orange cat looking alarmed", "cimg")}</div><b>${ui(o.forkResult)}</b><p>${ui(o.forkResultSub)}</p>`;
    cards.campfire = (m) => `<div class="hero fire">${img("react-capy-plain-sleep.png", "ranger dozing by the fire", "cimg")}</div><b>Campfire</b>${depth(4)}<p>${ui(o.campQ)}</p>${m.lines ? m.lines.map((l) => `<div class="line" data-id="${l.id || ""}"><b>${ui(P(l.who).name)}</b> ${ui(l.text)}${l.tap ? `<span class="ltap">${l.tap}</span>` : ""}</div>`).join("") : ""}${o.campFaces ? (m.by && m.by.length ? `<div class="crewrow">${faces(m.by)}<span>by the fire</span></div>` : `<p class="fine">${ui(o.campOpen)}</p>`) : m.count != null ? `<p class="fine">${ui(m.count)}</p>` : ""}`;
    cards.nudge = (m) => `<div class="ct">${img("react-cat-black-happy.png", "happy black cat", "cimg sm")}<div><b>${ui(m.title)}</b><p>${ui(m.text)}</p></div></div>`;
    cards.postcard = (m) => `<div class="pc">${img(m.week === 4 ? "postcard-w4.png" : SCENES[st.fork][0], "Sunday postcard, illustrated", "pcimg")}</div><b>${ui(m.week === 4 ? m.title : (o.forkScenes ? "Sunday postcard: " + SCENES[st.fork][1] : m.title))}</b><p>${ui(m.text)}</p>`;
    cards.timepoll = (m) => `<div class="ct">${img("capy-postcard-svg.png", "ranger with a postcard", "cimg sm")}<div><b>${ui(o.callPlanTitle)}</b><p>${ui(m.text)}</p></div></div><div class="slots">${o.callTimes.map((t) => `<div class="${m.best === t ? "best" : ""}"><span>${ui(t)}</span><em class="vf">${faces(m.slots[t] || [])}</em></div>`).join("")}</div>${m.best ? `<p class="fine">${ui(o.callCalHint)}</p>` : ""}`;
    cards.callnudge = () => `<div class="ct">${img("capy-postcard-svg.png", "ranger with a postcard", "cimg sm")}<div><b>${ui(o.callTitle)}</b><p>${ui(o.callText)}</p></div></div><div class="chips"><span>I'm in</span><span>Maybe later</span><span>Can't this month</span></div>`;

    // ---------- sheets (the app opens over the keyboard) ----------
    const head = (t, sub) => `<h3>${ui(t)}</h3>${sub ? `<p class="sub">${ui(sub)}</p>` : ""}`;
    sheets.pickcat = (b, close) => {
      b.innerHTML = head(o.pickTitle, o.pickSub) + `<div class="catgrid">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<button data-n="${n}">${img(`cat8-${n}.png`, "cat " + n, "gimg")}</button>`).join("")}</div>` + (o.pickNick ? `<label class="fld">Name on your tag<input value="" placeholder="Your name" maxlength="8"></label>` : "") + `<button class="primary" disabled>Send invite</button>`;
      let pick = null;
      if (o.catTags) {
        b.querySelectorAll(".catgrid button").forEach((x) => { const t = o.catTags[x.dataset.n]; if (t) x.insertAdjacentHTML("beforeend", `<i class="cattag">${ui(t)}</i>`); });
        const first = b.querySelector('.catgrid button[data-n="1"]'); first.classList.add("sel"); pick = "1"; b.querySelector(".primary").disabled = false;
      }
      b.querySelectorAll(".catgrid button").forEach((x) => x.onclick = () => { b.querySelectorAll(".catgrid button").forEach((y) => y.classList.remove("sel")); x.classList.add("sel"); pick = x.dataset.n; b.querySelector(".primary").disabled = false; });
      b.querySelector(".primary").onclick = () => {
        if (o.pickSetsAvatar && pick) { const PP = window.SP.PEOPLE; PP.A.av = `cat8-${pick}.png`; ["J", "R"].forEach((k, i) => { if (PP[k].av === PP.A.av) PP[k].av = "cat8-1.png"; }); window.drawAvs && window.drawAvs(); }
        close(pick);
      };
    };
    sheets.trailhead = (b, close) => {
      b.innerHTML = head("Trailhead prediction", o.trailheadSub) + (o.trailheadChips ? `<div class="chips pick">${o.trailheadChips.map((c) => `<button>${ui(c)}</button>`).join("")}</div>` : "") +
        `<textarea rows="3">${ui(o.trailheadChips ? "" : o.trailheadDraft)}</textarea><button class="primary">Seal it</button>${o.trailheadSkip ? `<button class="ghost">${ui(o.trailheadSkip)}</button>` : ""}`;
      const ta = b.querySelector("textarea");
      b.querySelectorAll(".chips.pick button").forEach((x) => x.onclick = () => { ta.value = x.textContent; });
      b.querySelector(".primary").onclick = () => close(ta.value || o.trailheadDraft);
      const sk = b.querySelector(".ghost"); if (sk) sk.onclick = () => close("");
    };
    sheets.react = (b, close) => {
      b.innerHTML = head(o.reactTitle || "React") + `<div class="rgrid">${["react-cat-black-happy.png", "react-cat-orange-shock.png", "react-cat-tux-happy.png", "react-capy-lantern-flat.png"].map((s) => `<button data-s="${s}">${img(s, "reaction sticker", "gimg")}</button>`).join("")}</div>`;
      b.querySelectorAll(".rgrid button").forEach((x) => x.onclick = () => close(x.dataset.s));
    };
    sheets.vote = (b, close) => {
      b.innerHTML = head(o.forkTitle, o.forkQ) + `<div class="bigvote"><button data-v="0"><b>${ui(o.forkA)}</b><span>${ui(o.forkAsub)}</span>${o.forkScenes ? img(SCENES[0][0], SCENES[0][1], "vimg") : ""}</button><button data-v="1"><b>${ui(o.forkB)}</b><span>${ui(o.forkBsub)}</span>${o.forkScenes ? img(SCENES[1][0], SCENES[1][1], "vimg") : ""}</button></div>`;
      if (o.ladder && !o.uphillAfter) {
        b.insertAdjacentHTML("beforeend", `<p class="qline">${depth(3)} ${ui(o.forkDeepQ)}</p><textarea rows="2" placeholder="Optional">${ui(o.forkDeepDraft)}</textarea><button class="primary" disabled>Cast vote</button><p class="fine c">The question is optional. Your vote counts either way.</p>`);
        let v = null; const cv = b.querySelector(".primary");
        b.querySelectorAll(".bigvote button").forEach((x) => x.onclick = () => { b.querySelectorAll(".bigvote button").forEach((y) => y.classList.remove("sel")); x.classList.add("sel"); v = +x.dataset.v; cv.disabled = false; });
        cv.onclick = () => close({ v, text: b.querySelector("textarea").value.trim() });
        return;
      }
      b.querySelectorAll(".bigvote button").forEach((x) => x.onclick = () => close(+x.dataset.v));
    };
    sheets.uphill = (b, close) => {
      b.innerHTML = head("Uphill question") + `<p class="qline">${depth(3)} ${ui(o.forkDeepQ)}</p><textarea rows="2">${ui(o.forkDeepDraft)}</textarea><button class="primary">Send</button><button class="ghost">Skip</button><p class="fine c">Your vote already counted. Nobody is told if you skip.</p>`;
      b.querySelector(".primary").onclick = () => close(b.querySelector("textarea").value.trim());
      b.querySelector(".ghost").onclick = () => close("");
    };
    sheets.campfire = (b, close) => {
      const aud = o.campAudience.map((a, k) => `<label class="opt"><input type="radio" name="aud" ${k === 0 ? "checked" : ""}> ${ui(a)}</label>`).join("");
      const deep = o.campDeep ? `<p class="qline">${depth(4)} Pick the question you want to answer</p><div class="chips pick deepq">${o.campDeep.map((q, k) => `<button class="${k === 0 ? "sel" : ""}">${ui(q)}</button>`).join("")}</div>` : "";
      b.innerHTML = head("Campfire", o.campDeep ? o.campSheetSub : o.campQ) + deep + `<textarea rows="3">${ui(o.campDraft)}</textarea>` +
        (o.campAudienceInline ? `<p class="lbl">${ui(o.campAudienceLabel)}</p>${aud}` : `<details class="more"><summary>${ui(o.campAudienceLabel)}</summary>${aud}</details>`) +
        `<label class="opt tog"><input type="checkbox" ${o.campPostcardDefault ? "checked" : ""}> ${ui(o.campPostcardLabel)}</label>` +
        `<button class="primary">Add to the fire</button><button class="ghost">${ui(o.campSkip)}</button>${o.campSkipSub ? `<p class="fine c">${ui(o.campSkipSub)}</p>` : ""}`;
      b.querySelectorAll(".deepq button").forEach((x) => x.onclick = () => { b.querySelectorAll(".deepq button").forEach((y) => y.classList.remove("sel")); x.classList.add("sel"); });
      b.querySelector(".primary").onclick = () => close({ text: b.querySelector("textarea").value, skip: false });
      b.querySelector(".ghost").onclick = () => close({ skip: true });
    };
    sheets.postcard = (b, close) => {
      const sc = SCENES[st.fork];
      const back = `<div class="pback">
        <div class="pbrow"><b>Thursday bounty</b><div class="photo">${img("photo-juniper.png", "Juniper's photo", "pimg")}<span>Juniper: "the glamour of a Thursday"</span></div></div>
        <div class="pbrow"><b>Friday fork</b><p>${ui(forkRes())}</p></div>
        <div class="pbrow"><b>${ui(o.receiptLabel)}</b><p class="quote">Rowan: "${ui(o.rowanLine || "finally finished unpacking the last box")}"</p>${o.receiptOk ? `<p class="fine">${ui(o.receiptOk)}</p>` : ""}${o.receiptSwap ? `<button class="link">Swap it</button>` : ""}</div>
        <div class="pbrow"><b>Voice stamps</b><div class="stamps">${["R", "J", ...(st.midRec ? ["A"] : [])].map((n) => `<span class="vs">${img(P(n).av, P(n).name, "mini")} ${P(n).name} · 0:0${n === "A" ? 7 : 8}${o.midweek ? ` <i>${n === "R" ? "Tue" : n === "J" ? "Wed" : "Tue"}</i>` : ""}</span>`).join("")}${st.midRec ? "" : `<span class="vs add" id="vadd">${ui(o.voiceAdd)}</span>`}</div>${o.playAll ? `<button class="link" id="pall">Play all</button>` : ""}</div>
      </div>`;
      const pass = o.passport ? `<div class="passport" id="pp"><b>Trail passport</b><div class="trail">
        <div class="stop got">${img(sc[0], sc[1], "ppimg")}<span>Week 1 · ${ui(sc[1])}</span></div>
        <div class="stop next"><i>?</i><span>Week 2 · Friday's fork picks it${o.deeperWeeks ? ". Campfire goes a little deeper" : ""}</span></div>
        <div class="stop far"><i>⛰</i><span>Week 4 · Trailhead opens</span></div></div></div>` : "";
      b.innerHTML = head(o.pcSheetTitle) + `<div class="flip" id="flip"><div class="front">${img(sc[0], "Week 1 postcard: " + sc[1] + ", three cats and the ranger", "pcimg")}${o.flipHint ? `<span class="curl">${ui(o.flipHint)}</span>` : ""}</div>${back}</div>` +
        (o.pcFlip ? `<button class="ghost" id="fl">${ui(o.pcFlipLabel)}</button>` : "") + (o.passport ? `<button class="ghost" id="ppb">Open trail passport</button>` : "") + pass + `<button class="primary" id="pcdone">${ui(o.pcDone)}</button>`;
      const flip = b.querySelector("#flip");
      if (!o.pcFlip) flip.classList.add("both");
      const fl = b.querySelector("#fl"); if (fl) fl.onclick = () => { flip.classList.toggle("back"); fl.textContent = flip.classList.contains("back") ? o.pcFlipBack || "Flip it back" : o.pcFlipLabel; };
      const fr = b.querySelector(".front"); if (o.flipHint) fr.onclick = () => fl && fl.click();
      const ppb = b.querySelector("#ppb"); if (ppb) ppb.onclick = () => b.querySelector("#pp").classList.toggle("on");
      const va = b.querySelector("#vadd"); let rec = false;
      if (va) va.onclick = () => { if (rec) return; rec = true; va.classList.add("rec"); va.textContent = "Recording… 0:03"; setTimeout(() => { va.classList.remove("rec"); va.classList.add("done"); va.textContent = "You · 0:06"; }, 1800); };
      const pa = b.querySelector("#pall"); if (pa) pa.onclick = () => { pa.textContent = "Playing " + (st.midRec || rec ? 3 : 2) + " stamps…"; setTimeout(() => pa.textContent = "Play all", 2500); };
      b.querySelector("#pcdone").onclick = () => close(rec);
    };
    sheets.mic = (b, close) => {
      const seal = o.thWayBack && st.thSkipped ? `<div class="sealbox"><b>${ui(o.thWayBackTitle)}</b><p class="fine">${ui(o.thWayBackSub)}</p><div class="chips pick">${o.trailheadChips.map((c) => `<button>${ui(c)}</button>`).join("")}</div><button class="ghost" id="sealit" disabled>Seal it</button></div>` : "";
      b.innerHTML = head(st.thSkipped && o.thWayBack && o.micTitleSkipped ? o.micTitleSkipped : o.micTitle, o.micSub) + (o.ladder ? `<p class="qline">${depth(1)} ${ui(o.micPrompt)}</p>` : "") + seal + `<button class="recbig" id="rb">🎙 Hold to record</button><p class="fine c" id="rt">Up to 10 seconds</p><button class="primary" id="ms" disabled>Save for Sunday</button><button class="ghost" id="mn">Not this week</button><p class="fine c">${ui(o.micSkipSub)}</p>`;
      const rb = b.querySelector("#rb"), ms = b.querySelector("#ms"), rt = b.querySelector("#rt"); let got = false, sealed = "";
      const si = b.querySelector("#sealit"), sb = b.querySelector(".sealbox");
      if (si) { b.querySelectorAll(".sealbox .chips.pick button").forEach((x) => x.onclick = () => { b.querySelectorAll(".sealbox .chips.pick button").forEach((y) => y.classList.remove("sel")); x.classList.add("sel"); sealed = x.textContent; si.disabled = false; });
        si.onclick = () => { sb.innerHTML = `<b>Sealed.</b><p class="fine">It opens on week 4's postcard with everyone else's.</p>`; st.thSkipped = false; st.lateSeal = sealed; }; }
      rb.onclick = () => { if (got) return; rb.classList.add("rec"); rb.textContent = "Recording… 0:04"; setTimeout(() => { rb.classList.remove("rec"); rb.classList.add("done"); rb.textContent = "▶ Your stamp · 0:07"; rt.textContent = "Tap Save, or tap the stamp to hear it"; got = true; ms.disabled = false; }, 1500); };
      ms.onclick = () => close(true);
      b.querySelector("#mn").onclick = () => close(false);
    };
    sheets.call = (b, close) => {
      b.innerHTML = head(o.callTitle, o.callText) + `<div class="bigvote three"><button data-v="in"><b>I'm in</b></button><button data-v="maybe"><b>Maybe later</b></button><button data-v="no"><b>Can't this month</b></button></div>`;
      b.querySelectorAll(".bigvote button").forEach((x) => x.onclick = () => {
        if (!(o.callTimes && x.dataset.v === "in")) return close(x.dataset.v);
        b.innerHTML = head("When works for you?", o.callTimesSub) + `<div class="chips pick times">${o.callTimes.map((t) => `<button>${ui(t)}</button>`).join("")}</div><button class="primary" disabled>Send my times</button><button class="ghost">Any time works</button>`;
        const sd = b.querySelector(".primary"); const picked = new Set();
        b.querySelectorAll(".times button").forEach((y) => y.onclick = () => { y.classList.toggle("sel"); picked.has(y.textContent) ? picked.delete(y.textContent) : picked.add(y.textContent); sd.disabled = !picked.size; });
        sd.onclick = () => close({ v: "in", times: [...picked] });
        b.querySelector(".ghost").onclick = () => close({ v: "in", times: o.callTimes.slice() });
      });
    };

    // ---------- the week ----------
    const inv = (crew) => ({ t: "card", kind: "invite", update: "inv", id: "inv", from: "A", text: o.inviteText, crew });
    // Kickoff
    const KB = o.kickBeat || "Kickoff", KD = o.kickDay || "Wednesday";
    steps.push({ beat: KB, day: KD + ", 8:40 PM", note: o.n.kick1,
      msgs: [{ t: "time", text: KD + " 8:40 PM" }, { t: "card", kind: "setup", id: "setup", from: "A" }],
      wait: { on: "setup", sheet: "pickcat", hint: "Your turn: tap the draft to set up",
        after: () => [{ t: "card", kind: "invite", update: "setup", id: "inv", from: "A", text: o.inviteText, crew: ["A"] }] } });
    let th = null;
    if (o.oneCard) {
      th = (sealedBy, mic) => ({ t: "card", kind: "trailhead", update: "inv", id: "inv", from: "A", sub: mic ? "Tuesday" : "kickoff", crew: ["A", "J", "R"], sealedBy, mic });
      steps.push({ beat: KB, day: KD + ", 8:52 PM", note: o.n.kick2,
        msgs: [{ t: "text", from: "J", text: "ok I'm in, what is this" }, inv(["A", "J"]), ...(o.installStep ? [{ t: "text", from: "R", text: o.rowanNoApp, delay: 300 }, { t: "text", from: "R", text: o.rowanGotApp, delay: 900 }] : []), { t: "text", from: "R", text: "the capybara has a HAT", delay: 300 }, th([])],
        wait: { on: "inv", sheet: "trailhead", hint: "Your turn: tap the card to seal a prediction",
          after: (txt) => { st.thSkipped = !txt; const me = txt ? ["A"] : []; return [th(me), { t: "text", from: "J", text: "sealed. no peeking rowan", delay: 500 }, th([...me, "J"]), th([...me, "J", "R"])]; } } });
    } else {
      steps.push({ beat: KB, day: KD + ", 8:52 PM", note: o.n.kick2,
        msgs: [{ t: "text", from: "J", text: "ok I'm in, what is this" }, inv(["A", "J"]), { t: "text", from: "R", text: "the capybara has a HAT", delay: 300 }, inv(["A", "J", "R"]),
          { t: "card", kind: "trailhead", id: "th", from: "A", sub: "kickoff", sealed: 0 }],
        wait: { on: "th", sheet: "trailhead", hint: "Your turn: seal a prediction",
          after: () => [{ t: "card", kind: "trailhead", update: "th", id: "th", from: "A", sealed: 1 }, { t: "card", kind: "trailhead", update: "th", id: "th", from: "A", sealed: 3, delay: 900 }, { t: "text", from: "J", text: "sealed. no peeking rowan" }] } });
    }
    // Monday to Wednesday: quiet days, optional voice stamps for Sunday
    if (o.midweek && th) {
      const sealed = ["A", "J", "R"];
      steps.push({ beat: "Mon–Wed", day: "Tuesday, 8:15 AM", note: o.n.mid1,
        msgs: () => [{ t: "time", text: "Tuesday 8:15 AM" }, th(st.thSkipped ? ["J", "R"] : sealed, ["R"])],
        wait: { on: "inv", sheet: "mic", hint: "Your turn: tap the trail card to leave a voice stamp, or skip it",
          after: (r) => { st.midRec = !!r; const me = r ? ["R", "A"] : ["R"]; const sl = st.thSkipped ? ["J", "R"] : sealed; return [th(sl, me), { t: "time", text: "Wednesday 9:30 PM", delay: 600 }, th(sl, [...me, "J"])]; } } });
    }
    // Thursday
    if (o.bountyByTurn) {
      steps.push({ beat: "Thu", day: "Thursday, 12:40 PM", note: o.n.thu1,
        msgs: [{ t: "time", text: "Thursday 12:40 PM" }, { t: "card", kind: "bounty", id: "bty", from: "J", sub: "Thursday", photo: "Juniper · 12:41 PM" }, { t: "text", from: "J", text: "you're getting the glamour of a thursday" }, ...(o.ladder ? [{ t: "text", from: "J", text: o.bountyJuniperWord }] : []), { t: "react", on: "bty", text: "😂", delay: 600 }],
        wait: { on: "bty", sheet: "react", hint: o.reactHint,
          after: (s) => [{ t: "sticker", from: "A", src: s, alt: "reaction sticker" }, { t: "text", from: "R", text: "the sticky note says fix bug. relatable" }] } });
    } else {
      steps.push({ beat: "Thu", day: "Thursday, 9:00 AM", note: o.n.thu1,
        msgs: [{ t: "time", text: "Thursday 9:00 AM" }, { t: "banner", title: "Stroll Patrol", text: o.bountyBanner }],
        wait: { banner: true, hint: o.bountyBannerHint, after: () => [{ t: "card", kind: "bounty", id: "bty", from: "A", sub: "Thursday" }] } });
      steps.push({ beat: "Thu", day: "Thursday, 12:40 PM", note: o.n.thu2,
        msgs: [{ t: "time", text: "Thursday 12:40 PM" }, { t: "text", from: "J", text: "you're getting the glamour of a thursday" }, { t: "card", kind: "bounty", update: "bty", id: "bty", from: "J", photo: "Juniper · 12:41 PM" }, { t: "react", on: "bty", text: "😂", delay: 600 }],
        wait: { on: "bty", sheet: "react", hint: o.reactHint,
          after: (s) => [{ t: "sticker", from: "A", src: s, alt: "reaction sticker" }, { t: "text", from: "R", text: "the sticky note says fix bug. relatable" }] } });
    }
    // Friday
    steps.push({ beat: "Fri", day: "Friday, 6:00 PM", note: o.n.fri1,
      msgs: [{ t: "time", text: "Friday 6:00 PM" }, { t: "card", kind: "fork", id: "fk", from: o.forkFrom, sub: "Friday" }],
      wait: { on: "fk", sheet: "vote", hint: "Your turn: pick a path",
        after: (r) => {
          const v = typeof r === "object" && r ? r.v : r, said = typeof r === "object" && r ? r.text : "";
          const fk = (votes, vf) => ({ t: "card", kind: "fork", update: "fk", id: "fk", from: o.forkFrom, sub: "Friday", votes, vf });
          const tally = window.SP_LOGIC.forkTally(v, !!o.forkScenes), [s1, s2, s3] = tally.steps;
          const out = [fk(s1.votes, s1.vf), { t: "text", from: "R", text: "bridge obviously" }, fk(s2.votes, s2.vf)];
          if (o.forkScenes) out.push({ t: "text", from: "J", text: v === 0 ? "bridge. I want to see rowan wobble" : "bog. I want to see rowan fall in", delay: 400 }, fk(s3.votes, s3.vf));
          else out.push({ t: "text", from: "J", text: "bridge, I want to see rowan fall", delay: 400 }, fk(s3.votes));
          st.fork = tally.win;
          if (o.ladder && !o.uphillAfter) { if (said) out.splice(1, 0, { t: "text", from: "A", text: said }); out.push({ t: "text", from: "R", text: o.forkDeepRowan, delay: 300 }); }
          out.push(o.forkInPlace ? { t: "card", kind: "forkresult", update: "fk", id: "fk", from: o.forkFrom, sub: "Friday", delay: 700 } : { t: "card", kind: "forkresult", from: o.forkFrom, sub: "Friday", delay: 500 });
          return out;
        } } });
    if (o.uphillAfter) {
      steps.push({ beat: "Fri", day: "Friday, 6:05 PM", note: o.n.fri2, msgs: [],
        wait: { on: "fk", sheet: "uphill", hint: "Your turn: answer the uphill question, or skip it",
          after: (t) => [...(t ? [{ t: "text", from: "A", text: t }] : []), { t: "text", from: "R", text: o.forkDeepRowan, delay: 300 }] } });
    }
    // Saturday
    const ROWAN = { who: "R", text: o.rowanLine || "finally finished unpacking the last box", id: "rl" };
    steps.push({ beat: "Sat", day: "Saturday, 7:30 PM", note: o.n.sat1,
      msgs: [{ t: "time", text: "Saturday 7:30 PM" }, { t: "card", kind: "campfire", id: "cf", from: o.forkFrom, sub: "Saturday", count: o.campCountStart, by: [] },
        { t: "card", kind: "campfire", update: "cf", id: "cf", from: o.forkFrom, sub: "Saturday", delay: 900, lines: [ROWAN], count: o.campCount1, by: ["R"] }],
      wait: { on: "cf", sheet: "campfire", hint: "Your turn: add a line or sit this one out",
        after: (r) => {
          const lines = [ROWAN]; if (!r.skip) lines.push({ who: "A", text: r.text });
          return [{ t: "card", kind: "campfire", update: "cf", id: "cf", from: o.forkFrom, sub: "Saturday", lines, count: r.skip ? o.campCountSkip : o.campCount2, by: r.skip ? ["R"] : ["R", "A"] }];
        } } });
    if (o.nudgeBanner) {
      steps.push({ beat: "Sat", day: "Saturday, 9:10 PM", note: o.n.sat2,
        msgs: [{ t: "banner", title: "Trail Crew", text: o.nudgeText }],
        wait: { on: "cf", sheet: "react", hint: o.nudgeHint,
          after: (s) => [{ t: "sticker", from: "A", src: s, alt: "reaction sticker" }, { t: "text", from: "R", text: o.rowanReply || "it took 4 months but yes" }] } });
    } else {
      steps.push({ beat: "Sat", day: "Saturday, 9:10 PM", note: o.n.sat2,
        msgs: [{ t: "card", kind: "nudge", id: "nd", from: o.forkFrom, sub: "Saturday", title: o.nudgeTitle, text: o.nudgeText }],
        wait: { on: "nd", sheet: "react", hint: o.nudgeHint,
          after: (s) => [{ t: "sticker", from: "A", src: s, alt: "reaction sticker" }, { t: "text", from: "R", text: o.rowanReply || "it took 4 months but yes" }, ...(o.juniperSaves ? [{ t: "sys", text: o.juniperSaves }] : [])] } });
    }
    // Sunday
    steps.push({ beat: "Sun", day: "Sunday, 10:00 AM", note: o.n.sun1,
      msgs: [{ t: "time", text: "Sunday 10:00 AM" }, ...(o.pcBanner ? [{ t: "banner", text: o.pcBanner }] : []), { t: "card", kind: "postcard", id: "pc", from: o.forkFrom, sub: "Sunday", week: 1, title: o.pcTitle, text: o.pcText }],
      wait: { on: "pc", sheet: "postcard", hint: "Your turn: open the postcard",
        after: (rec) => [...(rec ? [{ t: "sys", text: "You added a voice stamp" }] : []), { t: "text", from: "J", text: o.forkScenes ? "the ranger's log is killing me" : "the self timer one is going on my wall" }, { t: "react", on: "pc", text: "❤️", delay: 300 }] } });
    // Week 4 peek
    if (o.week4) {
      steps.push({ beat: "Week 4", day: "Three weeks later, Sunday", note: o.n.w4,
        msgs: [{ t: "time", text: "Sunday, 3 weeks later" }, { t: "card", kind: "postcard", id: "pc4", from: o.forkFrom, sub: "Sunday · week 4", week: 4, title: o.pc4Title, text: o.pc4Text },
          { t: "card", kind: "nudge", from: o.forkFrom, title: "Trailhead, then vs. now", text: o.thenNow }, { t: "card", kind: "callnudge", id: "call", from: o.forkFrom }],
        wait: { on: "call", sheet: "call", hint: "Your turn: answer the call nudge",
          after: (r) => {
            const v = typeof r === "object" && r ? r.v : r;
            if (o.callTimes) {
              const mine = v === "in" ? (r.times || []) : [];
              const want = { R: ["Sat evening", "Sun afternoon"], J: ["Sat evening"], A: mine };
              const L = window.SP_LOGIC, slots = L.tallySlots(o.callTimes, want);
              const best = L.bestSlot(o.callTimes, slots);
              const text = L.callSummary(best, slots, (k) => P(k).name);
              const tp = (sl, bst, txt) => ({ t: "card", kind: "timepoll", update: "call", id: "call", from: o.forkFrom, sub: "Week 4", slots: sl, best: bst, text: txt });
              return [{ t: "text", from: "A", text: v === "in" ? "I'm in" : v === "maybe" ? "maybe later" : "can't this month" },
                tp({ ...Object.fromEntries(o.callTimes.map((t) => [t, slots[t].filter((k) => k === "A")])) }, null, o.callTimesWaiting),
                { t: "text", from: "R", text: "I'm in. saturday?" }, { t: "text", from: "J", text: "I'm in, saturday night works" }, tp(slots, best, text)];
            }
            return [{ t: "text", from: "A", text: v === "in" ? "I'm in" : v === "maybe" ? "maybe later" : "can't this month" }, { t: "text", from: "R", text: "I'm in. saturday?" }, { t: "text", from: "J", text: "I'm in" },
            ...(o.callPlan ? [{ t: "card", kind: "nudge", from: o.forkFrom, title: o.callPlanTitle, text: v === "in" ? o.callPlan : o.callPlanLater }] : [])];
          } } });
    }
    const DF = { pickcat: "1", trailhead: o.trailheadDraft, react: "react-cat-black-happy.png", vote: 0, campfire: { skip: false, text: o.campDraft }, postcard: false, call: o.callTimes ? { v: "in", times: ["Sat evening"] } : "in", mic: true };
    if (o.ladder && !o.uphillAfter) DF.vote = { v: 0, text: o.forkDeepDraft };
    DF.uphill = o.forkDeepDraft;
    steps.forEach((s) => { if (s.wait && s.wait.sheet) s.wait.dflt = DF[s.wait.sheet]; });
    return { label: o.label, lofi: o.lofi, note: o.note, chatTitle: "Trail Crew", cards, sheets, steps };
  };
})();
