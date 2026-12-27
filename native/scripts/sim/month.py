#!/usr/bin/env python3
"""Plays a whole month of Trail Playground on a booted simulator, hands-off.

Needs a Debug build of the TrailPlayground scheme installed on the simulator (it has the day hook and the script hook in GameWeb.swift).
Sets the start day, then plays three pretend friends through every beat by clicking the page's own
buttons, checks each screen in code, records a video and saves checkpoint screenshots.

  python3 native/scripts/sim/month.py --udid <sim> --start 2026-12-18 --out ~/sp-run
Writes <out>/run.mp4, <out>/shots/*.png, <out>/log.jsonl (one line per step) and <out>/issues.txt.
"""
import argparse, base64, datetime as dt, json, os, signal, subprocess, sys, time

APP = "com.abhikamboji.strollpatrol.playground"  # the TrailPlayground scheme's test app

PRELUDE = r"""
const all = (s) => [...document.querySelectorAll(s)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const find = (t, root) => all((root || "#app") + " button").find((b) => b.innerText.trim() === t || b.getAttribute("aria-label") === t);
async function tap(t, root) {
  const b = find(t, root); if (!b) throw new Error("no button: " + t);
  if (b.disabled) throw new Error("disabled: " + t);
  b.scrollIntoView({ block: "center" }); await sleep(350); b.click(); await sleep(650);
}
async function tapNth(sel, i) { const b = all(sel)[i]; if (!b) throw new Error("no " + sel + " #" + i); b.scrollIntoView({ block: "center" }); await sleep(350); b.click(); await sleep(650); }
async function type(ph, v) {
  const e = all("input,textarea").find((x) => x.placeholder === ph); if (!e) throw new Error("no field: " + ph);
  e.scrollIntoView({ block: "center" }); await sleep(200); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); await sleep(300);
}
function look() {
  const pg = document.getElementById("pg"), pgr = pg.getBoundingClientRect();
  const h = document.querySelector("#app h1, #app h2, #app .hero b, #app section b");
  const pr = document.querySelector("#app .primary");
  const r = pr ? pr.getBoundingClientRect() : null;
  return {
    bar: pg.querySelector("span") ? pg.querySelector("span").innerText : "",
    title: h ? h.innerText : "",
    text: document.getElementById("app").innerText.replace(/\s+/g, " ").slice(0, 600),
    scrollY: Math.round(scrollY), vh: innerHeight, docH: document.documentElement.scrollHeight,
    primary: pr ? { label: pr.innerText, top: Math.round(r.top), bottom: Math.round(r.bottom), underBar: r.bottom > pgr.top && r.top < pgr.bottom } : null,
    barTop: Math.round(pgr.top), toast: (document.querySelector(".toast") || {}).innerText || "",
  };
}
"""


class Sim:
    def __init__(self, udid, out):
        self.udid, self.out, self.t0 = udid, out, time.time()
        self.docs = os.path.join(subprocess.check_output(["xcrun", "simctl", "get_app_container", udid, APP, "data"], text=True).strip(), "Documents")
        os.makedirs(os.path.join(out, "shots"), exist_ok=True)
        self.log = open(os.path.join(out, "log.jsonl"), "w")
        self.issues = []

    def js(self, body, timeout=30):
        out = os.path.join(self.docs, "sp-out.txt")
        if os.path.exists(out): os.remove(out)
        # Write the script whole, then move it in place: the app polls for sp-run.js every 0.25s, and
        # catching a half-written (empty) file ran nothing and answered "ok nil" for this step.
        tmp = os.path.join(self.docs, "sp-run.js.tmp")
        with open(tmp, "w") as f: f.write(PRELUDE + body)
        os.replace(tmp, os.path.join(self.docs, "sp-run.js"))
        end = time.time() + timeout
        while time.time() < end:
            if os.path.exists(out):
                time.sleep(0.05); s = open(out).read()
                if s.startswith("ok "):
                    s = s[3:]
                    try: return json.loads(s)
                    except ValueError: return s
                raise RuntimeError(s)
            time.sleep(0.15)
        raise TimeoutError("page did not answer: " + body[:80])

    def step(self, day, seat, what, body):
        t = round(time.time() - self.t0, 1)
        try:
            self.js(body)
            seen, err = self.js("return JSON.stringify(look())"), None
            seen = json.loads(seen) if isinstance(seen, str) else seen
        except Exception as e:  # keep going; the log says what broke
            seen, err = None, str(e)
            self.issues.append(f"{day} {seat} {what}: {err}")
        self.log.write(json.dumps({"t": t, "day": day, "seat": seat, "step": what, "error": err, "seen": seen}) + "\n"); self.log.flush()
        print(f"[{t:6.1f}s] {day} {seat:8} {what:28} {'ERROR ' + err if err else (seen or {}).get('bar', '')}", flush=True)
        return seen

    def shot(self, name):
        subprocess.run(["xcrun", "simctl", "io", self.udid, "screenshot", os.path.join(self.out, "shots", name + ".png")], capture_output=True)


class JsdomSim(Sim):
    """The same steps against the Playground page in jsdom (no simulator, no pictures): checks the script itself."""
    def __init__(self, out):
        self.out, self.t0, self.issues, self.shots = out, time.time(), [], []
        os.makedirs(out, exist_ok=True)
        self.log = open(os.path.join(out, "log.jsonl"), "w")
        self.node = subprocess.Popen(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "jsdom_driver.js")],
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def js(self, body, timeout=30):
        self.node.stdin.write(json.dumps(PRELUDE + body) + "\n"); self.node.stdin.flush()
        a = json.loads(self.node.stdout.readline())
        if a["errors"]: self.issues.append("page errors: " + "; ".join(a["errors"])[:300])
        if not a["ok"]: raise RuntimeError(a["err"])
        r = a["r"]
        if isinstance(r, str):
            try: return json.loads(r)
            except ValueError: return r
        return r

    def shot(self, name): self.shots.append(name)


SEATS = ["You", "Friend 2", "Friend 3"]
NAMES = {"You": "Abs", "Friend 2": "Mo", "Friend 3": "Juno"}
CATS = {"You": "Orange cat", "Friend 2": "Black cat", "Friend 3": "Calico cat"}


def seat(name): return f'await tap({json.dumps(name)}, "#pg");'
def tap(t): return f"await tap({json.dumps(t)});"
def typ(ph, v): return f"await type({json.dumps(ph)}, {json.dumps(v)});"
def nochips(): return 'if (document.querySelector("#app .chips")) throw new Error("sample guesses are back on the guess screen");'
# The prize card's label is uppercased by CSS, and innerText follows it, so look for the card itself.
PRIZE = 'if (!document.querySelector("#app .prize .tc img.scene")) throw new Error("no prize card");'
# Pulls on a postcard: your own pack (or its four cards) plus the friends' cards in the row.
def PULLS(n, why): return f'{{ const n = all("#app .deal-row .pcard").length + all("#app .pbrow .pack-open, #app .pbrow .four").length; if (n !== {n}) throw new Error(n + " pulls, {why}"); }}'
def MINE(t): return f'const yg = document.querySelector("#app .yourguess"); if (!yg || !yg.textContent.includes({json.dumps(t)})) throw new Error("own guess not shown: " + (yg ? yg.textContent : "none"));'
def tapLike(t, optional=False): return f'{{ const b = all("#app button").find((x) => x.innerText.trim().startsWith({json.dumps(t)})); if (b) {{ b.scrollIntoView({{ block: "center" }}); await sleep(350); b.click(); await sleep(650); }} else if (!{json.dumps(optional)}) throw new Error("no button like: " + {json.dumps(t)}); }}'
# Tags and row labels are uppercased by CSS too, so those go by textContent, which keeps the source text.
def hasText(t): return f'if (!document.getElementById("app").textContent.includes({json.dumps(t)})) throw new Error("not on screen: " + {json.dumps(t)});'
def has(t): return f'if (!document.getElementById("app").innerText.includes({json.dumps(t)})) throw new Error("not on screen: " + {json.dumps(t)});'



def print_deck_shots(shots):
    # The run's artifacts aren't reachable from where the reviewer works, so the card and binder
    # screenshots also go in the log: small JPEGs, base64, in lines of "SPSHOT name: ...".
    keep = ("deck-", "first-", "catch-", "past-", "mic-", "02b-", "03-", "w4-postcard-friend3", "w3-bounty-friend2")
    for name in sorted(f for f in os.listdir(shots) if f.startswith(keep) and f.endswith(".png")):
        jpg = os.path.join(shots, name[:-4] + ".jpg")
        subprocess.run(["sips", "-Z", "900", "-s", "format", "jpeg", "-s", "formatOptions", "55", os.path.join(shots, name), "--out", jpg], capture_output=True)
        if not os.path.exists(jpg): continue
        data = base64.b64encode(open(jpg, "rb").read()).decode()
        for i in range(0, len(data), 4000): print(f"SPSHOT {name[:-4]}: {data[i:i + 4000]}")


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--udid", default=""); a.add_argument("--jsdom", action="store_true", help="check the script in jsdom, no simulator"); a.add_argument("--start", default="2026-12-18")
    a.add_argument("--days", type=int, default=0, help="0 = through the week-4 postcard")
    a.add_argument("--out", required=True)
    o = a.parse_args()
    out = os.path.expanduser(o.out); os.makedirs(out, exist_ok=True)

    start = dt.date.fromisoformat(o.start)
    if o.jsdom:
        sim = JsdomSim(out)
        sim.js(f"await SP_PLAY.start({{ today: {json.dumps(o.start)} }}); return 'ok';")
        play(sim, start, o.days)
        print("\n".join(sim.issues)); print(f"\n{len(sim.issues)} issue(s), {len(sim.shots)} shots")
        sys.exit(1 if sim.issues else 0)
    sim = Sim(o.udid, out)
    with open(os.path.join(sim.docs, "sp-today.txt"), "w") as f: f.write(o.start)
    subprocess.run(["xcrun", "simctl", "terminate", o.udid, APP], capture_output=True)
    subprocess.run(["xcrun", "simctl", "launch", o.udid, APP], capture_output=True, check=True)
    time.sleep(4)
    # The Playground page starts itself from the JS clock, so set the start day on the page too. The first
    # answer waits for the app and its web view to load, which can take over 30 s on a busy cloud Mac.
    sim.js(f"await SP_PLAY.start({{ today: {json.dumps(o.start)} }}); return 'ok';", timeout=150)
    video = subprocess.Popen(["xcrun", "simctl", "io", o.udid, "recordVideo", "--codec=h264", "--force", os.path.join(out, "run.mp4")],
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(2); sim.t0 = time.time()
    try:
        play(sim, start, o.days)
    finally:
        video.send_signal(signal.SIGINT); video.wait(timeout=30)
        with open(os.path.join(out, "issues.txt"), "w") as f: f.write("\n".join(sim.issues) + "\n")
        print_deck_shots(os.path.join(out, "shots"))
        print(f"\n{len(sim.issues)} issue(s). Output in {out}")


def play(sim, start, days):
    # Kickoff day: You start the trail, Friend 2 joins and skips the guesses, Friend 3 joins and guesses about
    # each friend, then You add guesses about the two who joined.
    d0 = start.isoformat()
    sim.step(d0, "You", "start screen", seat("You")); sim.shot("00-start-cat-picker")
    sim.step(d0, "You", "pick cat + name", tap(CATS["You"]) + typ("What friends call you", "Abs"))
    sim.step(d0, "You", "start the trail", tap("Send invite to this chat")); sim.shot("01-trailhead-you")
    sim.step(d0, "Friend 2", "join, skip guesses", seat("Friend 2") + tap(CATS["Friend 2"]) + typ("What friends call you", "Mo") + tap("Join & notify the chat"))
    sim.step(d0, "Friend 3", "join cat picker", seat("Friend 3")); sim.shot("02-join-taken-cats")
    sim.step(d0, "Friend 3", "join, guess per friend", tap(CATS["Friend 3"]) + typ("What friends call you", "Juno") + tap("Join & notify the chat") + tapLike("Make your guesses about")
             + typ("Your guess about Abs", "Abs finally beats Mo at pickleball") + typ("Your guess about Mo", "Mo adopts a real cat"))
    sim.shot("02b-join-guess-each-friend")
    sim.step(d0, "Friend 3", "seal and send", tap("Seal them"))
    sim.step(d0, "You", "guess about friends", seat("You") + tapLike("Make your guesses about") + nochips()
             + typ("Your guess about Mo", "Mo bakes us bread") + typ("Your guess about Juno", "Juno runs a 10K") + tap("Seal them")
             + has("Sealed. Nobody else sees them until week 4.") + MINE("Juno runs a 10K"))
    sim.shot("03-you-guesses-sealed")
    thursday = start.weekday() == 3  # a Thursday kickoff: that day's bounty rides along on the trailhead
    if thursday:
        FB = 'document.querySelector("#app .firstbounty").scrollIntoView({ block: "center" }); await sleep(400);'
        sim.step(d0, "You", "first-day bounty shows", hasText("Day one") + FB)
        sim.shot("first-1-trailhead-bounty")
        sim.step(d0, "You", "first-day bounty", 'await tap("📷 Add a photo");' + typ("One word for your week", "acorn") + tap("Send my bounty")
                 + has("Your photo goes in the chat") + FB)
        sim.shot("first-2-sent")
        sim.step(d0, "Friend 3", "first-day bounty", seat("Friend 3") + has("Abs: acorn") + typ("One word for your week", "mist") + tap("Send my bounty") + has("Juno: mist"))
        sim.step(d0, "Friend 2", "skips it today", seat("Friend 2") + has("Abs: acorn") + 'if (document.querySelector("#app .card.catch")) throw new Error("catch-up on kickoff day");')

    week_of = {}
    day = 1
    while True:
        d = start + dt.timedelta(days=day)
        sim.step(d.isoformat(), "-", "next day", seat("You") + 'await tap("Next day ›", "#pg"); window.scrollTo(0,0);')
        seen = sim.step(d.isoformat(), "You", "open", "")
        bar = (seen or {}).get("bar", "")
        try: week, beat = int(bar.split()[1]), bar.split("· ")[1]
        except Exception: sim.issues.append(f"{d} could not read beat from bar: {bar!r}"); break
        n = week_of.setdefault((week, beat), 0); week_of[(week, beat)] += 1
        tag = f"w{week}-{beat}" + (f"-{n + 1}" if n else "")
        if day == 1:
            # The trail mic says what it does, with a one-time hint the first time it shows.
            sim.step(d.isoformat(), "You", "mic line + hint", 'document.querySelector("#app .card.mic").scrollIntoView({ block: "center" }); await sleep(400);'
                     + has("Leave a voice stamp. Your crew hears it on Sunday's postcard.") + has("New here? Record up to 15 seconds about your day"))
            sim.shot("mic-1-first-time")
            sim.step(d.isoformat(), "You", "mic hint away", tap("Got it") + 'if (document.querySelector("#app .michint")) throw new Error("hint still there");'
                     + has("Leave a voice stamp. Your crew hears it on Sunday's postcard.") + 'document.querySelector("#app .card.mic").scrollIntoView({ block: "center" }); await sleep(400);')
            sim.shot("mic-2-after-got-it")
            sim.step(d.isoformat(), "Friend 2", "hint stays away", seat("Friend 2") + 'if (document.querySelector("#app .michint")) throw new Error("hint back on the same phone");' + seat("You"))
            if thursday:
                # Mo skipped the first-day bounty and catches up the next day; it's marked late.
                sim.step(d.isoformat(), "Friend 2", "first-day catch-up", seat("Friend 2") + has("Missed a day this week?")
                         + 'document.querySelector("#app .card.catch").scrollIntoView({ block: "center" }); await sleep(400);')
                sim.shot("first-3-catchup")
                sim.step(d.isoformat(), "Friend 2", "first-day bounty late", tap("First-day bounty") + typ("One word for your week", "tea") + tap("Send my bounty")
                         + 'if (!document.querySelector("#app .firstbounty .late")) throw new Error("not marked late");' + tap("← Back to today")
                         + 'if (document.querySelector("#app .card.catch")) throw new Error("still missing a day");' + seat("You"))
        if beat == "trail" and n == 0:
            for i, s in enumerate(SEATS):
                if s == "Friend 2" and week == 2: continue  # Mo misses Monday to Wednesday, catches up Friday
                body = (seat(s) if s != "You" else "") + typ("A word or a line", ["sunny", "tired but good", "busy!"][i] + f" (w{week})") + tap("Check in")
                sim.step(d.isoformat(), s, "trail check-in", body)
                if s == "You": sim.shot(f"{tag}-you")
            sim.shot(f"{tag}-friend3")
            if week == 3:
                # Abs looks back at past days: weeks newest first, with Mo's late answers marked.
                sim.step(d.isoformat(), "You", "look back", seat("You") + tap("🗓 Look back at past days") + has("Past days") + has("Week 2") + has("Week 1")
                         + has("Mo: rain (w2)") + has("Abs: picked") + has("I'll bring snacks") + 'if (!document.querySelector("#app .past .late")) throw new Error("no late mark");'
                         + (has("First-day bounty") + has("Abs: acorn") + has("Mo: tea") if thursday else "") + "window.scrollTo(0,0); await sleep(300);")
                sim.shot("past-1-top")
                sim.step(d.isoformat(), "You", "look back, week 2", 'const l = document.querySelector("#app .past .late"); l.scrollIntoView({ block: "center" }); await sleep(400);')
                sim.shot("past-2-week2-late")
                sim.step(d.isoformat(), "You", "back to today", tap("← Back to today") + 'if (document.querySelector("#app .past")) throw new Error("still looking back");')
        elif beat == "trail":
            if n == 2: sim.shot(f"{tag}-you")  # Wednesday: already checked in
        elif beat == "bounty":
            for s in SEATS:
                if s == "Friend 3" and week == 2: continue  # sits out once
                if s == "Friend 2" and week == 2: continue  # Mo catches up on Friday
                body = (seat(s) if s != "You" else "")
                if s == "You": body += 'await tap("📷 Add a photo");'
                body += typ("One word for your week", {"You": "pinecone", "Friend 2": "coffee", "Friend 3": "fog"}[s]) + tap("Send")
                sim.step(d.isoformat(), s, "bounty", body)
                if s == "You": sim.shot(f"{tag}-you")
                if s == "Friend 2" and week == 3:
                    # Mo skipped the Trailhead guesses and seals one late, on a Thursday of week 3.
                    sim.step(d.isoformat(), s, "seal guess late", tapLike("Make your guesses about")
                             + has("One guess about each friend for the rest of this month. Sealed until week 4.")
                             + has("For example: Rowan will finally win at pickleball.") + nochips()
                             + typ("Your guess about Abs", "Abs finally learns to bake") + tap("Seal them")
                             + has("Sealed. Nobody else sees it until week 4."))
                    sim.shot(f"{tag}-friend2-sealed-late")
                    # Each friend's own sealed guesses stay in view (only to them) when they open the app again.
                    sim.step(d.isoformat(), "Friend 3", "others' guess stays sealed", seat("Friend 3") + MINE("Mo adopts a real cat")
                             + 'if (document.getElementById("app").innerText.includes("Abs finally learns to bake")) throw new Error("Mo\'s guess shows to Juno");')
                    sim.step(d.isoformat(), "Friend 2", "own guess still shown", seat("Friend 2") + MINE("Abs finally learns to bake") + has("Only you can see this until week 4."))
        elif beat == "fork":
            if week == 2:
                # Mo missed two days and catches up before Sunday: both answers count, marked late.
                sim.step(d.isoformat(), "Friend 2", "missed two days", seat("Friend 2") + has("Missed a day this week?")
                         + 'document.querySelector("#app .card.catch").scrollIntoView({ block: "center" }); await sleep(400);')
                sim.shot("catch-1-missed-two-days")
                sim.step(d.isoformat(), "Friend 2", "catch up check-in", tap("Wednesday plans") + typ("A word or a line", "rain (w2)") + tap("Check in"))
                sim.shot("catch-2-checked-in-late")
                for label in ("Monday icebreaker", "Tuesday story"):
                    sim.step(d.isoformat(), "Friend 2", "catch up " + label, tapLike("← ", True) + tap(label) + typ("A word or a line", "late but here (w2)") + tap("Check in"))
                sim.step(d.isoformat(), "Friend 2", "catch up bounty", tapLike("← ", True) + tap("Thursday bounty") + typ("One word for your week", "coffee") + tap("Send")
                         + tapLike("← ", True) + 'if (document.querySelector("#app .card.catch")) throw new Error("still missing a day");')
            votes = {"You": 0, "Friend 2": 1, "Friend 3": 0}
            for s in SEATS:
                if s == "Friend 3" and week == 3: continue  # leaves a 1-1 tie for the coin
                body = seat(s) + f'await tapNth("#app .vote button", {votes[s]});'
                if s == "You": body += typ("Optional", "I'll bring snacks") + tap("Add it")
                sim.step(d.isoformat(), s, f"fork vote {votes[s]}", body)
                if s == "You": sim.shot(f"{tag}-you")
        elif beat == "campfire":
            swap = week == 1  # Abs and Juno both go vulnerable and swap on Sunday; Mo picks Personal and never sees it
            for i, s in enumerate(SEATS):
                body = (seat(s) if s != "You" else "") + ('if (document.querySelector("#app .fire textarea")) throw new Error("a question is preselected");' if i == 0 else "") + f'await tapNth("#app .depths .depth", {2 if swap and s != "Friend 2" else i});' + typ("Take your time", f"A small honest answer from {NAMES[s]} for week {week}.")
                if s == "Friend 3" and week != 1: body += tap("Keep it")
                if s == "You" and week == 1:  # the two steps, before anything is sent
                    sim.shot("campfire-1-pick")
                    sim.step(d.isoformat(), s, "campfire, writing", body); sim.shot("campfire-2-write"); body = ""
                body += tap("Add to the fire")
                sim.step(d.isoformat(), s, "campfire", body)
                if s == "You": sim.shot(f"{tag}-you")
        elif beat == "postcard":
            sim.shot(f"{tag}-top")
            # Send must show without scrolling (the sticky bar at the bottom of the sheet).
            sim.step(d.isoformat(), "You", "send on screen", 'window.scrollTo(0, 0); await sleep(300); const sb = find("Send the postcard to the chat"); if (!sb) throw new Error("no Send"); const r = sb.getBoundingClientRect(); if (r.top < 0 || r.bottom > window.innerHeight) throw new Error(`Send at ${Math.round(r.top)}-${Math.round(r.bottom)} pt, screen ${window.innerHeight} pt`);')
            if week == 2:
                sim.step(d.isoformat(), "You", "late words on postcard", has("Mo: coffee (late)")
                         + PULLS(3, "Mo caught up so 3"))
            if week == 1:
                SECRET = "A small honest answer from {} for week 1."
                sim.step(d.isoformat(), "Friend 2", "swap stays shut", seat("Friend 2") + f'if (document.querySelector("#app .swap") || document.getElementById("app").innerText.includes({json.dumps(SECRET.format(NAMES["You"]))})) throw new Error("a vulnerable answer shows to Mo");')
                sim.step(d.isoformat(), "You", "vulnerable swap", seat("You") + hasText("You went there") + has(SECRET.format(NAMES["Friend 3"])) + 'document.querySelector("#app .swap").scrollIntoView({ block: "center" }); await sleep(400);')
                sim.shot("campfire-swap")
            sim.step(d.isoformat(), "You", "scroll postcard", "window.scrollTo(0, document.documentElement.scrollHeight); await sleep(600);")
            sim.shot(f"{tag}-bottom")
            body = tap("Send the postcard to the chat")
            if week % 4 == 0: body = tap("Suggest a call in the chat") + body
            sim.step(d.isoformat(), "You", "send postcard", body)
            sim.step(d.isoformat(), "Friend 3", "view postcard", seat("Friend 3"))
            if week == 1 and thursday:
                sim.step(d.isoformat(), "Friend 3", "first-day words", hasText("First-day words") + has("Abs: acorn") + has("Juno: mist") + has("Mo: tea (late)")
                         + 'const r = all("#app .pbrow").find((x) => x.textContent.includes("First-day words")); r.scrollIntoView({ block: "center" }); await sleep(400);')
                sim.shot("first-4-postcard-words")
            if week == 1:
                # The weekly pull: all three stamped, so each opens four commons and keeps one. Juno sees their own
                # pack and the two friends' pulls face down until they pick.
                sim.step(d.isoformat(), "Friend 3", "weekly pulls", PULLS(3, "all three stamped")
                         + 'if (document.querySelectorAll("#app .deal-row .pcard.waiting").length !== 2) throw new Error("friends not face down");'
                         + 'document.querySelector("#app .pbrow .pack-open").scrollIntoView({ block: "center" }); await sleep(600);')
                sim.shot("deck-1-pack")
                sim.step(d.isoformat(), "Friend 3", "open the pack", tapLike("Open your pack")
                         + 'const f = all("#app .four-grid .four-pick"); if (f.length !== 4) throw new Error(f.length + " cards to pick from");'
                         + 'if (new Set(f.map((b) => b.querySelector(".plate b").textContent)).size !== 4) throw new Error("repeats in the four");'
                         + 'if (!document.querySelector("#app .four-grid .pcard img.scene")) throw new Error("no card art");'
                         + 'window.__four = f.map((b) => b.querySelector(".plate b").textContent);'
                         + 'document.querySelector("#app .four").scrollIntoView({ block: "start" }); await sleep(2400);')
                sim.shot("deck-1b-four")
                # Leaving and coming back shows the same four (no rerolling).
                sim.step(d.isoformat(), "Friend 3", "same four after leaving", seat("You") + seat("Friend 3")
                         + 'const again = all("#app .four-grid .plate b").map((b) => b.textContent); if (JSON.stringify(again) !== JSON.stringify(window.__four)) throw new Error("the four changed: " + again);')
                sim.step(d.isoformat(), "Friend 3", "pick one", 'await tapNth("#app .four-grid .four-pick", 2);'
                         + 'document.querySelector("#app .four .primary").scrollIntoView({ block: "center" }); await sleep(400);')
                sim.shot("deck-1c-picked")
                sim.step(d.isoformat(), "Friend 3", "keep it", 'await tapNth("#app .four .primary", 0);'
                         + 'if (document.querySelector("#app .four")) throw new Error("still picking");'
                         + 'const mine = all("#app .deal-row .pcard").find((c) => (c.querySelector(".who") || {}).textContent === "For Juno");'
                         + 'if (!mine || mine.querySelector(".plate b").textContent !== window.__four[2]) throw new Error("kept card not shown");'
                         + 'document.querySelector("#app .deal-row").scrollIntoView({ block: "center" }); await sleep(2400);')
                sim.shot("deck-1d-kept")
                # Juno's binder: their own card first, then all 100 slots.
                sim.step(d.isoformat(), "Friend 3", "binder", 'document.querySelector("#app .binderbtn").click(); await sleep(500);' + has("1 of 100 cards")
                         + 'if (document.querySelectorAll("#app .binder .slot").length !== 1) throw new Error("not just your card");')
                sim.shot("deck-2-binder")
                sim.step(d.isoformat(), "Friend 3", "binder, all", tap("Show all 100")
                         + 'if (document.querySelectorAll("#app .binder .slot").length !== 100) throw new Error("not 100 slots");'
                         + 'if (document.querySelectorAll("#app .binder .slot.have").length !== 1) throw new Error("not one card");' + "window.scrollTo(0, 0); await sleep(300);")
                sim.shot("deck-2b-binder-all")
                sim.step(d.isoformat(), "Friend 3", "binder card", tap("Show only my cards") + 'document.querySelector("#app .binder .slot.have").click(); await sleep(600);' + has("You've won this once.") + has("A friend owes you"))
                sim.shot("deck-3-binder-card")
                sim.step(d.isoformat(), "Friend 3", "back from binder", tap("← Back to today") + 'if (!document.querySelector("#app .deal-row")) throw new Error("not back on the postcard");')
            if week == 4:
                # The reveal goes person by person and shows the late guess too.
                sim.step(d.isoformat(), "Friend 3", "reveal by person", has("About Abs") + has("About Mo") + has("About you")
                         + has("Mo: Abs finally learns to bake") + has("You: Abs finally beats Mo at pickleball") + has("Abs: Juno runs a 10K"))
                sim.shot(f"{tag}-friend3-reveal")
                # Juno says Abs's guess about Juno came true: Abs opens four cards Juno owes and keeps one.
                sim.step(d.isoformat(), "Friend 3", "guess came true", tap("Abs's guess came true") + has("Came true, says You")
                         + 'if (!document.querySelector("#app .prize .pcard.waiting")) throw new Error("Abs\'s prize not face down for Juno");'
                         + 'if (all("button").some((b) => b.textContent === "Juno\'s guess came true")) throw new Error("Juno can vouch for their own guess");')
                sim.shot(f"{tag}-friend3-prize")
                sim.step(d.isoformat(), "Friend 3", "prize face down", 'document.querySelector("#app .prize").scrollIntoView({ block: "center" }); await sleep(800);')
                # Mo's and Juno's guesses all missed, so each draws one dare, and Mo swaps theirs once.
                sim.step(d.isoformat(), "Friend 3", "dares", 'const n = document.querySelectorAll("#app .deal-row .pcard.r-d").length; if (n !== 2) throw new Error(n + " dares");'
                         + 'document.querySelector("#app .pcard.r-d").scrollIntoView({ block: "center" }); await sleep(2400);')
                sim.shot("deck-6-dares")
                sim.step(d.isoformat(), "Friend 2", "swap dare", seat("Friend 2") + tap("Swap my dare (once)")
                         + 'if (!all("#app .tc.d .tier").some((t) => t.textContent === "Swapped")) throw new Error("dare not swapped");'
                         + 'if (find("Swap my dare (once)")) throw new Error("can swap twice");')
                sim.step(d.isoformat(), "You", "prize to open", seat("You") + has("Came true, says Juno")
                         + 'const b = document.querySelector("#app .prize .pack-open"); if (!b) throw new Error("no prize to open"); b.scrollIntoView({ block: "center" }); await sleep(600);')
                sim.shot("deck-4-prize-open")
                sim.step(d.isoformat(), "You", "prize four", 'await tapNth("#app .prize .pack-open", 0);'
                         + 'const f = all("#app .prize .four-pick"); if (f.length !== 4) throw new Error(f.length + " prize cards");'
                         + 'const t = new Set(f.map((b) => b.querySelector(".pcard").className.match(/r-[rl]/)?.[0])); if (t.size !== 1 || t.has(undefined)) throw new Error("the four aren\'t one tier");'
                         + 'document.querySelector("#app .prize .four").scrollIntoView({ block: "start" }); await sleep(2400);')
                sim.shot("deck-4b-prize-four")
                sim.step(d.isoformat(), "You", "keep prize", 'await tapNth("#app .prize .four-pick", 1); await tapNth("#app .prize .four .primary", 0);' + PRIZE
                         + 'document.querySelector("#app .prize").scrollIntoView({ block: "center" }); await sleep(1200);')
                sim.shot("deck-4c-prize-kept")
                # Abs's binder after four weeks of pulls and a prize: more cards, each in its tier's color.
                sim.step(d.isoformat(), "You", "binder at week 4", 'document.querySelector("#app .binderbtn").click(); await sleep(500);'
                         + 'const k = document.querySelectorAll("#app .binder .slot.have").length; if (k < 3) throw new Error(k + " cards");'
                         + 'if (!document.querySelector("#app .binder .slot.have.r-r, #app .binder .slot.have.r-l")) throw new Error("no prize in the binder");')
                sim.shot("deck-5-binder-week4")
                sim.step(d.isoformat(), "You", "back from binder", tap("← Back to today"))
                sim.step(d.isoformat(), "Friend 3", "back to Juno", seat("Friend 3"))
                sim.step(d.isoformat(), "Friend 3", "seal month 2 guess", tapLike("Seal guesses for weeks 5 to 8")
                         + typ("Your guess about Abs", "We all meet up in person") + tap("Seal them")
                         + has("Sealed. Nobody else sees it until week 8."))
                sim.shot(f"{tag}-friend3-month2")
            if week >= 4: break
        day += 1
        if days and day > days: break


if __name__ == "__main__":
    sys.exit(main())
