#!/bin/bash
# Archives a Release build and uploads it to App Store Connect (TestFlight) with the App Store Connect API key.
# The key file stays on the Mac (or, on GitHub's cloud Mac, comes from the ASC_KEY_P8 repo secret and is passed in
# as ASC_KEY_PATH); nothing secret is in this repo. Run from anywhere.
set -euo pipefail
cd "$(dirname "$0")/.."
KEY=(-allowProvisioningUpdates
     -authenticationKeyPath "${ASC_KEY_PATH:-$HOME/.appstoreconnect/private_keys/AuthKey_HV4UQFXG9B.p8}"
     -authenticationKeyID HV4UQFXG9B
     -authenticationKeyIssuerID 38d878b7-29d1-4866-9940-4441223e9f96)
command -v xcodegen >/dev/null || brew install xcodegen
# The tester log key isn't in the (public) repo: fill it for this build, put the file back after.
scripts/fill-keys.sh
trap 'scripts/fill-keys.sh --clear' EXIT
if grep -q 'value = ""' Shared/TesterLogKey.swift && [ "${ALLOW_NO_TESTER_LOG:-}" != 1 ]; then
  echo "archive.sh: no tester log key (TESTER_LOG_KEY or ~/.stroll-patrol/tester-log-key); not uploading a build that can't log. ALLOW_NO_TESTER_LOG=1 to upload anyway." >&2
  exit 1
fi
xcodegen generate --quiet
rm -rf build/StrollPatrol.xcarchive build/export
xcodebuild -project StrollPatrol.xcodeproj -scheme StrollPatrol -configuration Release \
  -destination 'generic/platform=iOS' -archivePath build/StrollPatrol.xcarchive "${KEY[@]}" archive | grep -E "error:|ARCHIVE"
# Friends must get the guide app (no game page of its own, so nobody takes it for the game) and no Trail Playground.
APPDIR=build/StrollPatrol.xcarchive/Products/Applications/StrollPatrol.app
test "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APPDIR/Info.plist")" = com.abhikamboji.strollpatrol
# A Messages stub can't run on a Mac (docs/DECISIONS.md, 2026-12-16): the containing app must be our own code.
if /usr/libexec/PlistBuddy -c 'Print :LSApplicationLaunchProhibited' "$APPDIR/Info.plist" >/dev/null 2>&1; then
  echo "archive.sh: containing app is launch-prohibited (a Messages stub); it wouldn't run on a Mac" >&2; exit 1
fi
grep -rq --exclude-dir=PlugIns "Stroll Patrol lives in Messages" "$APPDIR"
# App Store Connect refuses an app without an app icon.
/usr/libexec/PlistBuddy -c 'Print :CFBundleIcons:CFBundlePrimaryIcon:CFBundleIconName' "$APPDIR/Info.plist" >/dev/null
test -d "$APPDIR/PlugIns/StrollPatrolMessages.appex" && test ! -e "$APPDIR/Web"
if ls build/StrollPatrol.xcarchive/Products/Applications | grep -q TrailPlayground; then
  echo "archive.sh: Trail Playground is in the archive; not uploading" >&2; exit 1
fi
echo "archive.sh: guide app + Messages extension, no Trail Playground"
xcodebuild -exportArchive -archivePath build/StrollPatrol.xcarchive -exportOptionsPlist ExportOptions.plist \
  -exportPath build/export "${KEY[@]}" | grep -E "error|EXPORT|Upload"
