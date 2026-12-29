#!/usr/bin/env python3
"""Checks that a missed day can be made up later in the week, in Trail Playground on a booted simulator.

Sunday kickoff; You and Friend 2 join. Thursday: only You does the bounty. Friday: Friend 2 should be
offered Thursday's bounty and can send it; Saturday: Friend 2, who skipped Friday too, can still vote.
Sunday's postcard should carry Friend 2's Thursday word and vote.

  python3 native/scripts/sim/catchup.py --udid <sim> --out ~/sp-catchup
"""
import argparse, json, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from month import APP, Sim, seat, tap, typ  # noqa: E402

def main():
    a = argparse.ArgumentParser(); a.add_argument("--udid", required=True); a.add_argument("--out", required=True); o = a.parse_args()
    out = os.path.expanduser(o.out); os.makedirs(out, exist_ok=True)
    sim, start = Sim(o.udid, out), "2026-12-13"
    subprocess.run(["xcrun", "simctl", "terminate", o.udid, APP], capture_output=True)
    subprocess.run(["xcrun", "simctl", "launch", o.udid, APP], capture_output=True, check=True); time.sleep(4)
    sim.js(f"await SP_PLAY.start({{ today: {json.dumps(start)} }}); return 'ok';")
    nxt = lambda n: seat("You") + 'await tap("Next day ›", "#pg");' * n + "window.scrollTo(0,0);"
    has = lambda seen, s: s.lower() in (seen or {}).get("text", "").lower()
    try:
        sim.step(start, "You", "join", seat("You") + tap("Orange cat") + typ("What friends call you", "Abs") + tap("Send invite to this chat"))
        sim.step(start, "Friend 2", "join", seat("Friend 2") + tap("Black cat") + typ("What friends call you", "Mo") + tap("Join & notify the chat"))
        sim.step("Thu", "-", "to Thursday", nxt(4))
        sim.step("Thu", "You", "bounty", typ("One word for your week", "pinecone") + tap("Send"))
        sim.step("Fri", "-", "to Friday", nxt(1))
        seen = sim.step("Fri", "Friend 2", "open Friday", seat("Friend 2"))
        sim.shot("01-friday-friend2")
        if not has(seen, "Thursday bounty"): sim.issues.append("Friday: Friend 2 is not offered Thursday's missed bounty")
        else:
            sim.step("Fri", "Friend 2", "catch up bounty", tap("Thursday bounty") + typ("One word for your week", "coffee") + tap("Send"))
            sim.shot("02-friday-bounty-caught-up")
            sim.step("Fri", "Friend 2", "back to today", tap("← Back to today"))
        sim.step("Sat", "-", "to Saturday", nxt(1))
        seen = sim.step("Sat", "Friend 2", "open Saturday", seat("Friend 2"))
        if not has(seen, "Friday vote"): sim.issues.append("Saturday: Friend 2 is not offered Friday's missed vote")
        else:
            sim.step("Sat", "Friend 2", "catch up vote", tap("Friday vote") + 'await tapNth("#app .vote button", 1);')
            sim.shot("03-saturday-vote-caught-up")
        sim.step("Sun", "-", "to Sunday", nxt(1))
        seen = sim.step("Sun", "You", "postcard", "")
        sim.shot("04-sunday-postcard")
        if not has(seen, "Mo: coffee"): sim.issues.append("postcard is missing Mo's caught-up Thursday word")
        if not has(seen, "Mo"): sim.issues.append("postcard doesn't mention Mo")
    finally:
        open(os.path.join(out, "issues.txt"), "w").write("\n".join(sim.issues) + "\n")
        print(f"{len(sim.issues)} issue(s):", *sim.issues, sep="\n  ")
    return 1 if sim.issues else 0

if __name__ == "__main__":
    sys.exit(main())
