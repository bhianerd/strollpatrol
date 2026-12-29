#!/usr/bin/env python3
"""Checks voice stamps end to end in Trail Playground on a booted simulator, hands-off.

Needs a Debug build of the TrailPlayground scheme (script and day hooks in GameWeb.swift). Grants the
microphone to the app first, so no permission prompt appears. The simulator records from the Mac's
input, so takes may be quiet; the check is that the real recorder, the encrypted save and playback
all answer the page, not how it sounds.

Path: Sunday kickoff. You and Friend 2 join. Tuesday: You records 3 seconds; Messages opens the same chat
again (as after the microphone question) and the trail and the take are still there; You hears it back, saves.
Friend 2 sees You's face but no player. Thursday: Friend 2 records and saves. Sunday: Friend 3's
view of the postcard lists both stamps; Play all plays them one after another.

  python3 native/scripts/sim/voice.py --udid <sim> --out ~/sp-voice
Writes <out>/shots/*.png, <out>/log.jsonl, <out>/events.txt and <out>/issues.txt.
"""
import argparse, json, os, subprocess, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from month import APP, Sim, seat, tap, typ  # noqa: E402

# Keeps every SP_APP.voice event the native side sends, so the script can read them back.
SPY = """
if (!window.__ev) { window.__ev = []; const v = SP_APP.voice; SP_APP.voice = (e) => { window.__ev.push(e.kind + (e.id ? ':' + e.id.slice(0, 4) : '') + (e.secs != null ? ' ' + e.secs + 's' : '')); return v(e); }; }
"""


def events(sim):
    v = sim.js("return JSON.stringify(window.__ev || [])")  # Sim.js parses JSON replies, so this may be a list
    return v if isinstance(v, str) else json.dumps(v or [])


def mark(sim):
    """How many events there are now, so a wait can look only at what the next operation sends."""
    return len(json.loads(events(sim)))


def wait_for(sim, kind, timeout=20, since=0):
    end = time.time() + timeout
    while time.time() < end:
        ev = json.loads(events(sim))
        if any(e.startswith(kind) for e in ev[since:]): return ev
        time.sleep(0.5)
    sim.issues.append(f"no '{kind}' event within {timeout}s; got {events(sim)}")
    return json.loads(events(sim))


def record(sim, day, who, secs=3):
    n = mark(sim)
    sim.step(day, who, "record", SPY + tap("🎙 Record a voice stamp"))
    wait_for(sim, "recording", since=n)
    time.sleep(secs)
    n = mark(sim)
    sim.step(day, who, "stop", 'await tap([...document.querySelectorAll("#app .recbig")].map(b=>b.innerText.trim()).find(t=>t.startsWith("■ Stop")));')
    wait_for(sim, "recorded", since=n)


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--udid", required=True); a.add_argument("--out", required=True)
    o = a.parse_args()
    out = os.path.expanduser(o.out); os.makedirs(out, exist_ok=True)
    subprocess.run(["xcrun", "simctl", "privacy", o.udid, "grant", "microphone", APP], capture_output=True)
    sim = Sim(o.udid, out)
    start = "2026-12-13"
    with open(os.path.join(sim.docs, "sp-today.txt"), "w") as f: f.write(start)
    subprocess.run(["xcrun", "simctl", "terminate", o.udid, APP], capture_output=True)
    subprocess.run(["xcrun", "simctl", "launch", o.udid, APP], capture_output=True, check=True)
    time.sleep(4)
    sim.js(f"await SP_PLAY.start({{ today: {json.dumps(start)} }}); return 'ok';")
    nxt = lambda n: seat("You") + 'await tap("Next day ›", "#pg");' * n + "window.scrollTo(0,0);"
    try:
        sim.step(start, "You", "join", seat("You") + tap("Orange cat") + typ("What friends call you", "Abs") + tap("Send invite to this chat"))
        sim.step(start, "Friend 2", "join", seat("Friend 2") + tap("Black cat") + typ("What friends call you", "Mo") + tap("Join & notify the chat"))
        sim.step(start, "Friend 3", "join", seat("Friend 3") + tap("Calico cat") + typ("What friends call you", "Juno") + tap("Join & notify the chat"))

        sim.step("Tue", "-", "to Tuesday", nxt(2))
        sim.step("Tue", "You", "scroll to mic", 'document.querySelector("#app .mic").scrollIntoView(); await sleep(400);')
        sim.shot("01-mic-tuesday")
        record(sim, "Tue", "You"); sim.shot("02-take-ready")
        # Messages hands the iMessage app the same chat again after the microphone question (Abs, build 16:
        # "seems to make me start over the trail"), with no bubble selected and nothing saved on the phone.
        # The trail, the crew and the take must all still be there.
        bar0 = (sim.step("Tue", "You", "before reopening", "await sleep(100);") or {}).get("bar", "")
        seen = sim.step("Tue", "You", "Messages opens it again", 'const S = SP_APP._state; await SP_APP.load({ token: "", saved: "", me: S.me, chat: S.chat, today: S.today, mode: "expanded" }); document.querySelector("#app .mic").scrollIntoView(); await sleep(400);')
        if (seen or {}).get("bar", "") != bar0 or "Week 1" not in bar0: sim.issues.append(f"reopening moved the trail: {bar0!r} -> {(seen or {}).get('bar')!r}")
        if "Your stamp" not in (seen or {}).get("text", ""): sim.issues.append("reopening lost the recorded take")
        crew = sim.js("const st = SP_APP._state.st; return JSON.stringify(st ? Object.keys(st.p).length : 0)")
        if crew != 3: sim.issues.append(f"reopening lost the crew: {crew!r} players, want 3")
        sim.shot("02b-after-reopen")
        n = mark(sim)
        sim.step("Tue", "You", "hear it back", 'await tap([...document.querySelectorAll("#app .recbig")].map(b=>b.innerText.trim()).find(t=>t.startsWith("▶ Your stamp")));')
        wait_for(sim, "playing:take", since=n); wait_for(sim, "ended:take", 10, since=n)
        n = mark(sim)
        sim.step("Tue", "You", "save", tap("Save for Sunday"))
        wait_for(sim, "saved:", since=n); time.sleep(1); sim.shot("03-saved")
        seen = sim.step("Tue", "Friend 2", "sees face only", seat("Friend 2") + 'document.querySelector("#app .mic").scrollIntoView(); await sleep(400);')
        if "Abs left a stamp for Sunday" not in (seen or {}).get("text", ""): sim.issues.append("Friend 2 doesn't see Abs's face on the mic card")
        sim.shot("04-friend2-sealed")

        sim.step("Thu", "-", "to Thursday", nxt(2))
        sim.step("Thu", "Friend 2", "open", seat("Friend 2") + 'document.querySelector("#app .mic").scrollIntoView(); await sleep(400);')
        record(sim, "Thu", "Friend 2", 2)
        n = mark(sim)
        sim.step("Thu", "Friend 2", "save", tap("Save for Sunday")); wait_for(sim, "saved:", since=n)

        sim.step("Sun", "-", "to Sunday", nxt(3))
        seen = sim.step("Sun", "Friend 3", "postcard", seat("Friend 3") + 'document.querySelector("#app .stamps").scrollIntoView(); await sleep(400);')
        txt = (seen or {}).get("text", "")
        for want in ["Voice stamps", "Abs · 0:0", "· Tue", "Mo · 0:0", "· Thu", "Play all 2"]:
            if want.lower() not in txt.lower(): sim.issues.append(f"postcard is missing {want!r}")
        sim.shot("05-postcard-stamps")
        sim.step("Sun", "Friend 3", "play all", SPY + tap("Play all 2"))
        # The two stamps run 9 seconds or so back to back, plus loading each from iCloud: wait for both
        # to end (up to 30 seconds) rather than a fixed time.
        deadline = time.time() + 30
        while True:
            time.sleep(2)
            ev = json.loads(events(sim))
            plays = [e for e in ev if e.startswith("playing:") and not e.startswith("playing:take")]
            ends = [e for e in ev if e.startswith("ended:") and not e.startswith("ended:take")]
            if len(ends) >= 2 or time.time() > deadline: break
        if len({p.split()[0] for p in plays}) < 2 or len(ends) < 2: sim.issues.append(f"Play all didn't play both stamps: {ev}")
        sim.shot("06-after-play-all")
    finally:
        with open(os.path.join(out, "events.txt"), "w") as f: f.write(events(sim) + "\n")
        with open(os.path.join(out, "issues.txt"), "w") as f: f.write("\n".join(sim.issues) + "\n")
        print(f"\n{len(sim.issues)} issue(s). Output in {out}")
    return 1 if sim.issues else 0


if __name__ == "__main__":
    sys.exit(main())
