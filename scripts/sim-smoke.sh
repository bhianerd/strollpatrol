#!/usr/bin/env bash
# Simulator smoke test, Mac only. Runs .maestro/smoke.yaml on one iPhone simulator,
# records a clip with simctl, keeps three checkpoint screenshots, then shuts the simulator down.
#
#   npm run test:sim                      # builds a simulator app on EAS (cloud), then tests it
#   SIM_APP=/path/StrollPatrol.app npm run test:sim   # reuse an app you already have
#
# Output goes to test-results/sim-<time>/ (run.mp4, 01..03 screenshots, maestro logs).
# One heavy job at a time: it refuses to start if another simulator is already booted.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
OUT="$ROOT/test-results/sim-$(date +%Y%m%d-%H%M%S)"
DEVICE="${DEVICE:-iPhone 16}"
APP="${SIM_APP:-}"
export NODE_OPTIONS="${NODE_OPTIONS:---dns-result-order=ipv4first}"

need() { command -v "$1" >/dev/null 2>&1 || { echo "Missing $1. $2" >&2; exit 2; }; }
need xcrun "Install Xcode (with an iOS simulator runtime)."
need maestro "Install Maestro: https://docs.maestro.dev/getting-started/installing-maestro"
need node "Install Node 22."
mkdir -p "$OUT"

if xcrun simctl list devices booted | grep -q "(Booted)"; then
  echo "Another simulator is already running. Shut it down first so the Mac only runs one." >&2
  exit 3
fi

if [ -z "$APP" ]; then
  echo "Building a simulator app on EAS (cloud, uses one EAS build)..."
  npx --yes eas-cli@latest build --profile simulator --platform ios --non-interactive --wait --json > "$OUT/build.json"
  URL="$(node -e 'const b=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log((Array.isArray(b)?b[0]:b).artifacts.buildUrl)' "$OUT/build.json")"
  curl -fsSL "$URL" -o "$OUT/app.tar.gz"
  mkdir -p "$OUT/app" && tar -xzf "$OUT/app.tar.gz" -C "$OUT/app"
  APP="$(find "$OUT/app" -maxdepth 3 -name '*.app' -type d | head -1)"
fi
[ -d "$APP" ] || { echo "No .app found at '$APP'." >&2; exit 4; }

UDID="$(xcrun simctl list devices available -j | node -e '
  const want = process.argv[1]; let all = [];
  const d = JSON.parse(require("fs").readFileSync(0, "utf8")).devices;
  for (const [rt, list] of Object.entries(d)) if (/iOS/.test(rt)) all.push(...list);
  const pick = all.find((x) => x.name === want) || all.find((x) => /^iPhone/.test(x.name));
  if (!pick) process.exit(1); console.log(pick.udid);' "$DEVICE")"

REC=""
cleanup() {
  if [ -n "$REC" ]; then kill -INT "$REC" 2>/dev/null || true; wait "$REC" 2>/dev/null || true; fi
  xcrun simctl shutdown "$UDID" >/dev/null 2>&1 || true
}
trap cleanup EXIT

xcrun simctl boot "$UDID"
xcrun simctl bootstatus "$UDID" -b >/dev/null
xcrun simctl install "$UDID" "$APP"
xcrun simctl io "$UDID" recordVideo --codec=h264 --force "$OUT/run.mp4" >/dev/null 2>&1 &
REC=$!
sleep 1

# Screenshots from takeScreenshot land in the folder maestro runs in.
status=0
(cd "$OUT" && maestro --device "$UDID" test "$ROOT/.maestro/smoke.yaml") > "$OUT/maestro.log" 2>&1 || status=$?

cleanup; REC=""; trap - EXIT
if [ "$status" -eq 0 ]; then echo "PASS  Simulator smoke test. Clip and screenshots: $OUT"
else echo "FAIL  Simulator smoke test (exit $status). See $OUT/maestro.log; clip: $OUT/run.mp4" >&2; tail -20 "$OUT/maestro.log" >&2; fi
exit "$status"
