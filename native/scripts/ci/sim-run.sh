#!/bin/bash
# Cloud Mac (GitHub Actions) simulator run: builds Trail Playground (Debug, with the script hooks), boots one
# iPhone simulator, installs it and runs one scripted playthrough. Also works on a Mac with Xcode.
#   native/scripts/ci/sim-run.sh <out-dir> <script> [script args...]
#   e.g. native/scripts/ci/sim-run.sh ~/sp-run month.py --days 9
# The script gets --udid and --out added for it (and --app for tester.py). Prints how long each part took. Fails if the script
# fails or writes any line to issues.txt.
set -euo pipefail
OUT=$(mkdir -p "$1" && cd "$1" && pwd); SCRIPT=$2; shift 2
cd "$(dirname "$0")/../.."   # native/
t0=$(date +%s); lap() { echo "::notice::$1 took $(( $(date +%s) - t0 ))s"; t0=$(date +%s); }

command -v xcodegen >/dev/null || brew install xcodegen
scripts/fill-keys.sh   # tester.py needs the tester log key; month.py doesn't care
trap 'scripts/fill-keys.sh --clear' EXIT
xcodegen generate --quiet
xcodebuild -project StrollPatrol.xcodeproj -scheme TrailPlayground -configuration Debug \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath build/sim CODE_SIGNING_ALLOWED=NO -quiet build
APP=build/sim/Build/Products/Debug-iphonesimulator/TrailPlayground.app
test -d "$APP"
lap "Trail Playground build"

# Newest iOS runtime, first iPhone on it. Not the iPhone Duo: its screenshots and video came out black.
UDID=$(xcrun simctl list devices available -j | python3 -c '
import json, sys, re
d = json.load(sys.stdin)["devices"]
ios = sorted((k for k in d if "iOS" in k), key=lambda k: [int(x) for x in re.findall(r"\d+", k.split("iOS")[-1])])
for k in reversed(ios):
    phones = [x for x in d[k] if x["name"].startswith("iPhone") and "SE" not in x["name"] and "Duo" not in x["name"]]
    if phones: print(phones[0]["udid"]); break')
test -n "$UDID"
echo "Simulator: $(xcrun simctl list devices | grep "$UDID")"
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b >/dev/null
xcrun simctl install "$UDID" "$APP"
lap "Simulator boot and install"

status=0
extra=(); [ "$SCRIPT" = tester.py ] && extra=(--app "$PWD/$APP")
python3 "scripts/sim/$SCRIPT" --udid "$UDID" --out "$OUT" ${extra[@]+"${extra[@]}"} "$@" || status=$?
lap "$SCRIPT"
xcrun simctl shutdown "$UDID" || true
if [ -s "$OUT/issues.txt" ] && grep -q . "$OUT/issues.txt"; then
  echo "::warning::$SCRIPT found $(grep -c . "$OUT/issues.txt") issue(s); see issues.txt in the run's files"
  cat "$OUT/issues.txt"
  [ "$status" = 0 ] && status=1
fi
exit $status
