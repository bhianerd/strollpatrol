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


SEATS = ["You", "Friend 2", "Friend 3"]
NAMES = {"You": "Abs", "Friend 2": "Mo", "Friend 3": "Juno"}
CATS = {"You": "Orange cat", "Friend 2": "Black cat", "Friend 3": "Calico cat"}


def seat(name): return f'await tap({json.dumps(name)}, "#pg");'
def tap(t): return f"await tap({json.dumps(t)});"
def typ(ph, v): return f"await type({json.dumps(ph)}, {json.dumps(v)});"
def nochips(): return 'if (document.querySelector("#app .chips")) throw new Error("sample guesses are back on the guess screen");'
# The prize card's label is uppercased by CSS, and innerText follows it, so look for the card itself.
PRIZE = 'if (!document.querySelector("#app .prize p")) throw new Error("no prize card");'
def MINE(t): return f'const yg = document.querySelector("#app .yourguess p"); if (!yg || yg.textContent !== {json.dumps(t)}) throw new Error("own guess not shown: " + (yg ? yg.textContent : "none"));'
def has(t): return f'if (!document.getElementById("app").innerText.includes({json.dumps(t)})) throw new Error("not on screen: " + {json.dumps(t)});'



def print_deck_shots(shots):
    # The run's artifacts aren't reachable from where the reviewer works, so the card and binder
    # screenshots also go in the log: small JPEGs, base64, in lines of "SPSHOT name: ...".
    for name in sorted(f for f in os.listdir(shots) if f.startswith("deck-")):
        jpg = os.path.join(shots, name[:-4] + ".jpg")
        subprocess.run(["sips", "-Z", "900", "-s", "format", "jpeg", "-s", "formatOptions", "55", os.path.join(shots, name), "--out", jpg], capture_output=True)
        if not os.path.exists(jpg): continue
        data = base64.b64encode(open(jpg, "rb").read()).decode()
        for i in range(0, len(data), 4000): print(f"SPSHOT {name[:-4]}: {data[i:i + 4000]}")


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--udid", required=True); a.add_argument("--start", default="2026-12-18")
    a.add_argument("--days", type=int, default=0, help="0 = through the week-4 postcard")
    a.add_argument("--out", required=True)
    o = a.parse_args()
    out = os.path.expanduser(o.out); os.makedirs(out, exist_ok=True)

    sim = Sim(o.udid, out)
    start = dt.date.fromisoformat(o.start)
    with open(os.path.join(sim.docs, "sp-today.txt"), "w") as f: f.write(o.start)
    subprocess.run(["xcrun", "simctl", "terminate", o.udid, APP], capture_output=True)
    subprocess.run(["xcrun", "simctl", "launch", o.udid, APP], capture_output=True, check=True)
    time.sleep(4)
    # The Playground page starts itself from the JS clock, so set the start day on the page too.
    sim.js(f"await SP_PLAY.start({{ today: {json.dumps(o.start)} }}); return 'ok';")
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
    # Kickoff day: You start the trail, Friend 2 joins and skips the guess, Friend 3 joins with a guess.
    d0 = start.isoformat()
    sim.step(d0, "You", "start screen", seat("You")); sim.shot("00-start-cat-picker")
    sim.step(d0, "You", "pick cat + name", tap(CATS["You"]) + typ("What friends call you", "Abs") + tap("Next"))
    sim.step(d0, "You", "seal typed guess", has("For example: someone will finally win at pickleball.") + nochips()
             + typ("Type any guess you like", "We actually do a call") + tap("Seal it and send")); sim.shot("01-trailhead-you")
    sim.step(d0, "Friend 2", "join, skip guess", seat("Friend 2") + tap(CATS["Friend 2"]) + typ("What friends call you", "Mo") + tap("Next") + tap("Skip the guess for now"))
    sim.step(d0, "Friend 3", "join cat picker", seat("Friend 3")); sim.shot("02-join-taken-cats")
    sim.step(d0, "Friend 3", "join, typed guess", tap(CATS["Friend 3"]) + typ("What friends call you", "Juno") + tap("Next")
             + typ("Type any guess you like", "Someone adopts a real cat") + tap("Seal it and send"))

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
        if beat == "trail" and n == 0:
            for i, s in enumerate(SEATS):
                body = (seat(s) if s != "You" else "") + typ("A word or a line", ["sunny", "tired but good", "busy!"][i] + f" (w{week})") + tap("Check in")
                sim.step(d.isoformat(), s, "trail check-in", body)
                if s == "You": sim.shot(f"{tag}-you")
            sim.shot(f"{tag}-friend3")
        elif beat == "trail":
            if n == 2: sim.shot(f"{tag}-you")  # Wednesday: already checked in
        elif beat == "bounty":
            for s in SEATS:
                if s == "Friend 3" and week == 2: continue  # sits out once
                body = (seat(s) if s != "You" else "")
                if s == "You": body += 'await tap("📷 Add a photo");'
                body += typ("One word for your week", {"You": "pinecone", "Friend 2": "coffee", "Friend 3": "fog"}[s]) + tap("Send")
                sim.step(d.isoformat(), s, "bounty", body)
                if s == "You": sim.shot(f"{tag}-you")
                if s == "Friend 2" and week == 3:
                    # Mo skipped the Trailhead guess and seals it late, on a Thursday of week 3: open any day of the month.
                    sim.step(d.isoformat(), s, "seal guess late", tap("You skipped your trailhead guess. Seal one now")
                             + has("One guess about the rest of this month. Sealed until week 4.")
                             + has("For example: someone will finally win at pickleball.")
                             + 'if (document.querySelector("#app .card.seal .chips")) throw new Error("sample guesses are back on the seal card");'
                             + typ("Type any guess you like", "Mo finally learns to bake") + tap("Seal it")
                             + has("Sealed. Nobody else sees it until week 4."))
                    sim.shot(f"{tag}-friend2-sealed-late")
                    # Each friend's own sealed guess stays in view (only to them) when they open the app again.
                    sim.step(d.isoformat(), "Friend 3", "others' guess stays sealed", seat("Friend 3") + MINE("Someone adopts a real cat")
                             + 'if (document.getElementById("app").innerText.includes("Mo finally learns to bake")) throw new Error("Mo\'s guess shows to Juno");')
                    sim.step(d.isoformat(), "Friend 2", "own guess still shown", seat("Friend 2") + MINE("Mo finally learns to bake") + has("Only you can see this until week 4."))
        elif beat == "fork":
            votes = {"You": 0, "Friend 2": 1, "Friend 3": 0}
            for s in SEATS:
                if s == "Friend 3" and week == 3: continue  # leaves a 1-1 tie for the coin
                body = (seat(s) if s != "You" else "") + f'await tapNth("#app .vote button", {votes[s]});'
                if s == "You": body += typ("Optional", "I'll bring snacks") + tap("Add it")
                sim.step(d.isoformat(), s, f"fork vote {votes[s]}", body)
                if s == "You": sim.shot(f"{tag}-you")
        elif beat == "campfire":
            for i, s in enumerate(SEATS):
                body = (seat(s) if s != "You" else "") + f'await tapNth("#app .chips.col button", {i});' + typ("Take your time", f"A small honest answer from {NAMES[s]} for week {week}.")
                if s == "Friend 3": body += 'const ok=document.querySelector("#app .opt input"); ok.click(); await sleep(200);'
                body += tap("Add to the fire")
                sim.step(d.isoformat(), s, "campfire", body)
                if s == "You": sim.shot(f"{tag}-you")
        elif beat == "postcard":
            sim.shot(f"{tag}-top")
            # Send must show without scrolling (the sticky bar at the bottom of the sheet).
            sim.step(d.isoformat(), "You", "send on screen", 'window.scrollTo(0, 0); await sleep(300); const sb = find("Send the postcard to the chat"); if (!sb) throw new Error("no Send"); const r = sb.getBoundingClientRect(); if (r.top < 0 || r.bottom > window.innerHeight) throw new Error(`Send at ${Math.round(r.top)}-${Math.round(r.bottom)} pt, screen ${window.innerHeight} pt`);')
            sim.step(d.isoformat(), "You", "scroll postcard", "window.scrollTo(0, document.documentElement.scrollHeight); await sleep(600);")
            sim.shot(f"{tag}-bottom")
            body = tap("Send the postcard to the chat")
            if week % 4 == 0: body = tap("Suggest a call in the chat") + body
            sim.step(d.isoformat(), "You", "send postcard", body)
            sim.step(d.isoformat(), "Friend 3", "view postcard", seat("Friend 3"))
            if week == 1:
                # The weekly pull: all three stamped, so three common cards are dealt on the postcard.
                sim.step(d.isoformat(), "Friend 3", "weekly pulls", 'const n = document.querySelectorAll("#app .deal-row .pcard.r-c").length; if (n !== 3) throw new Error(n + " pulls");'
                         + 'document.querySelector("#app .deal-row").scrollIntoView({ block: "center" }); await sleep(2400);')
                sim.shot("deck-1-weekly-pulls")
                # Juno's binder: 50 slots, one card in color.
                sim.step(d.isoformat(), "Friend 3", "binder", 'document.querySelector("#app .binderbtn").click(); await sleep(500);' + has("1 of 50 cards")
                         + 'if (document.querySelectorAll("#app .binder .slot").length !== 50) throw new Error("not 50 slots");'
                         + 'if (document.querySelectorAll("#app .binder .slot.have").length !== 1) throw new Error("not one card");')
                sim.shot("deck-2-binder")
                sim.step(d.isoformat(), "Friend 3", "binder card", 'document.querySelector("#app .binder .slot.have").click(); await sleep(600);' + has("You've won this once."))
                sim.shot("deck-3-binder-card")
                sim.step(d.isoformat(), "Friend 3", "back from binder", tap("← Back to today") + 'if (!document.querySelector("#app .deal-row")) throw new Error("not back on the postcard");')
            if week == 4:
                # The reveal shows the late guess too, and month 2's guess opens the same day.
                sim.step(d.isoformat(), "Friend 3", "reveal has late guess", has("Mo: Mo finally learns to bake") + has("Juno: Someone adopts a real cat"))
                # Juno says Abs's guess came true: a prize card shows on the postcard, the same on Abs's phone.
                sim.step(d.isoformat(), "Friend 3", "guess came true", tap("Abs's guess came true") + has("Came true, says Juno") + PRIZE
                         + 'if (all("button").some((b) => b.textContent === "Juno\'s guess came true")) throw new Error("Juno can vouch for their own guess");')
                sim.shot(f"{tag}-friend3-prize")
                sim.step(d.isoformat(), "Friend 3", "prize card dealt", 'document.querySelector("#app .prize").scrollIntoView({ block: "center" }); await sleep(2400);')
                sim.shot("deck-4-prize-card")
                sim.step(d.isoformat(), "You", "sees prize card", seat("You") + has("Came true, says Juno") + PRIZE)
                # Abs's binder after four weeks of pulls and a prize: more cards, each in its tier's color.
                sim.step(d.isoformat(), "You", "binder at week 4", 'document.querySelector("#app .binderbtn").click(); await sleep(500);'
                         + 'const k = document.querySelectorAll("#app .binder .slot.have").length; if (k < 3) throw new Error(k + " cards");'
                         + 'if (!document.querySelector("#app .binder .slot.have.r-r, #app .binder .slot.have.r-l")) throw new Error("no prize in the binder");')
                sim.shot("deck-5-binder-week4")
                sim.step(d.isoformat(), "You", "back from binder", tap("← Back to today"))
                sim.step(d.isoformat(), "Friend 3", "back to Juno", seat("Friend 3"))
                sim.step(d.isoformat(), "Friend 3", "seal month 2 guess", tap("Seal a guess for weeks 5 to 8")
                         + typ("Type any guess you like", "We all meet up in person") + tap("Seal it")
                         + has("Sealed. Nobody else sees it until week 8."))
                sim.shot(f"{tag}-friend3-month2")
            if week >= 4: break
        day += 1
        if days and day > days: break


if __name__ == "__main__":
    sys.exit(main())
