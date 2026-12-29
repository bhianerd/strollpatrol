#!/usr/bin/env python3
"""Checks the tester log on a booted simulator: the one-time "Ranger sign-in" card, Skip, and that each
open really reaches the log (HTTP 201 from the stroll_tester_log table).

The tester log is the iMessage app's. Trail Playground runs the same code (GameWeb + TesterLog) only in a
Debug build launched with -SPTesterLog, which this script does. Rows from Debug builds have is_debug = true
and stay out of the stroll_testers view. Reinstalls Trail Playground twice to start from a fresh install.

  python3 native/scripts/sim/tester.py --udid <sim> --app <path/to/Debug-iphonesimulator/TrailPlayground.app> --out ~/sp-tester
Writes <out>/shots/*.png, <out>/log.jsonl, <out>/tester-log.txt (the app's log lines) and <out>/issues.txt.
"""
import argparse, os, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from month import APP, Sim, tap, typ  # noqa: E402

ARGS = ["-SPTesterLog", "YES"]


def simctl(*a, check=False):
    return subprocess.run(["xcrun", "simctl", *a], capture_output=True, text=True, check=check)


def fresh_install(udid, app):
    simctl("terminate", udid, APP); simctl("uninstall", udid, APP)
    simctl("install", udid, app, check=True)


def launch(udid, args):
    simctl("terminate", udid, APP)
    simctl("launch", udid, APP, *args, check=True)
    time.sleep(5)


def log_lines(udid):
    r = simctl("spawn", udid, "log", "show", "--last", "10m", "--style", "compact",
               "--predicate", 'subsystem == "com.abhikamboji.strollpatrol" AND category == "tester"')
    return [l for l in r.stdout.splitlines() if "tester log" in l]


def wait_for(udid, before, want, secs=30):
    """Waits for a new log line containing `want`; returns it or None."""
    end = time.time() + secs
    while time.time() < end:
        new = log_lines(udid)[before:]
        hit = next((l for l in new if want in l), None)
        if hit: return hit
        time.sleep(2)
    return None


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--udid", required=True); a.add_argument("--app", required=True); a.add_argument("--out", required=True)
    o = a.parse_args()
    out = os.path.expanduser(o.out); os.makedirs(out, exist_ok=True)
    has = lambda seen, s: s.lower() in (seen or {}).get("text", "").lower()
    issues, day = [], "test"

    # 1. Fresh install: the ranger asks, the name goes in, the open is logged.
    fresh_install(o.udid, o.app); sim = Sim(o.udid, out); launch(o.udid, ARGS)
    earlier = []  # issues from Sim instances replaced below
    seen = sim.step(day, "You", "first open", "")
    sim.shot("01-ranger-sign-in")
    if not has(seen, "Ranger sign-in"): issues.append("fresh install with the tester log: no Ranger sign-in card")
    if not has(seen, "phone model and iOS version"): issues.append("the card doesn't say what gets sent")
    if has(seen, "Start a trail"): issues.append("the game shows before the name question is answered")
    n = len(log_lines(o.udid))
    seen = sim.step(day, "You", "sign in", typ("First name", "Sim test") + tap("Sign the trail log"))
    sim.shot("02-after-sign-in")
    if has(seen, "Ranger sign-in"): issues.append("the card stays after signing in")
    if not has(seen, "Start a trail"): issues.append("the game doesn't follow the sign-in")
    name = sim.js('const e = [...document.querySelectorAll("#app input")].find((x) => x.placeholder === "What friends call you"); return e ? e.value : "";')
    if name != "Sim test": issues.append(f"trail name not filled from the sign-in (got {name!r})")
    hit = wait_for(o.udid, n, "status=")
    if not hit: issues.append("no tester log send after signing in")
    elif "named=true status=201" not in hit: issues.append("sign-in send didn't reach the log: " + hit.strip())

    # 2. Reopening right away: no second question, same visit, nothing sent.
    n = len(log_lines(o.udid))
    launch(o.udid, ARGS)
    seen = sim.step(day, "You", "reopen", "")
    if has(seen, "Ranger sign-in"): issues.append("the ranger asks again after it was answered")
    if not wait_for(o.udid, n, "same visit", 15): issues.append("a quick reopen wasn't treated as the same visit")

    # 3. Fresh install again: Skip still logs, with no name.
    earlier += sim.issues  # keep what the replaced Sim recorded
    fresh_install(o.udid, o.app); sim = Sim(o.udid, out); launch(o.udid, ARGS)
    n = len(log_lines(o.udid))
    seen = sim.step(day, "You", "skip", tap("Skip"))
    sim.shot("03-after-skip")
    if has(seen, "Ranger sign-in") or not has(seen, "Start a trail"): issues.append("Skip didn't close the card")
    hit = wait_for(o.udid, n, "status=")
    if not hit: issues.append("no tester log send after Skip")
    elif "named=false status=201" not in hit: issues.append("Skip send didn't reach the log: " + hit.strip())

    # 4. Trail Playground without -SPTesterLog (as month.py runs it): no card, nothing sent.
    earlier += sim.issues
    fresh_install(o.udid, o.app); sim = Sim(o.udid, out); n = len(log_lines(o.udid)); launch(o.udid, [])
    seen = sim.step(day, "You", "playground as usual", "")
    if has(seen, "Ranger sign-in"): issues.append("Trail Playground asks the ranger question without -SPTesterLog")
    time.sleep(5)
    if log_lines(o.udid)[n:]: issues.append("Trail Playground logged an open without -SPTesterLog")

    with open(os.path.join(out, "tester-log.txt"), "w") as f: f.write("\n".join(log_lines(o.udid)) + "\n")
    issues = earlier + sim.issues + issues
    with open(os.path.join(out, "issues.txt"), "w") as f: f.write("\n".join(issues) + ("\n" if issues else ""))
    print(f"\n{len(issues)} issue(s)" + ("".join("\n- " + i for i in issues) if issues else ""))
    sys.exit(1 if issues else 0)


if __name__ == "__main__":
    main()
