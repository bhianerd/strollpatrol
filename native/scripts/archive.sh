#!/bin/bash
# Archives a Release build and uploads it to App Store Connect (TestFlight) with the App Store Connect API key.
# The key file stays on the Mac (or, on GitHub's cloud Mac, comes from the ASC_KEY_P8 repo secret and is passed in
# as ASC_KEY_PATH); nothing secret is in this repo. Run from anywhere.
#   archive.sh          archive, sign and upload
#   archive.sh --check  archive and sign the same way, check the signed app, and upload nothing
#
# The archive itself is only signed ad hoc, and the export step signs it for the App Store with Apple's
# cloud-managed distribution certificate. Letting Xcode sign the archive makes a new development certificate on
# every fresh cloud Mac, until the account hits Apple's limit and every upload fails (2026-12-17).
set -euo pipefail
CHECK=; [ "${1:-}" = --check ] && CHECK=1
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
rm -rf build/StrollPatrol.xcarchive build/export build/upload
xcodebuild -project StrollPatrol.xcodeproj -scheme StrollPatrol -configuration Release \
  -destination 'generic/platform=iOS' -archivePath build/StrollPatrol.xcarchive CODE_SIGNING_ALLOWED=NO archive | grep -E "error:|ARCHIVE"
# The export reads the entitlements (CloudKit, for voice stamps) from the archive's signature, so sign inside out.
ARCHIVED=build/StrollPatrol.xcarchive/Products/Applications/StrollPatrol.app
codesign --force --sign - --entitlements MessagesExtension/MessagesExtension.entitlements "$ARCHIVED/PlugIns/StrollPatrolMessages.appex"
codesign --force --sign - "$ARCHIVED"
# Friends must get the iMessage-only app: a stub with no home screen icon and no Trail Playground.
APPDIR=build/StrollPatrol.xcarchive/Products/Applications/StrollPatrol.app
test "$(/usr/libexec/PlistBuddy -c 'Print :LSApplicationLaunchProhibited' "$APPDIR/Info.plist")" = true
# App Store Connect refuses the stub without an app icon.
/usr/libexec/PlistBuddy -c 'Print :CFBundleIcons:CFBundlePrimaryIcon:CFBundleIconName' "$APPDIR/Info.plist" >/dev/null
test -d "$APPDIR/PlugIns/StrollPatrolMessages.appex" && test ! -e "$APPDIR/Web"
if ls build/StrollPatrol.xcarchive/Products/Applications | grep -q TrailPlayground; then
  echo "archive.sh: Trail Playground is in the archive; not uploading" >&2; exit 1
fi
echo "archive.sh: messages-only app, no Trail Playground"
# Export to a file first and look at what friends would get, before anything goes to Apple.
cp ExportOptions.plist build/ExportCheck.plist
/usr/libexec/PlistBuddy -c 'Set :destination export' build/ExportCheck.plist
xcodebuild -exportArchive -archivePath build/StrollPatrol.xcarchive -exportOptionsPlist build/ExportCheck.plist \
  -exportPath build/export "${KEY[@]}" | grep -E "error|EXPORT"
rm -rf build/ipa && mkdir build/ipa && unzip -q build/export/*.ipa -d build/ipa
SIGNED=build/ipa/Payload/StrollPatrol.app
codesign --verify --deep --strict "$SIGNED"
ENT=build/signed-entitlements.plist
codesign -d --entitlements - --xml "$SIGNED/PlugIns/StrollPatrolMessages.appex" > "$ENT" 2>/dev/null
want() { local got; got=$(/usr/libexec/PlistBuddy -c "Print $1" "$ENT") && [ "$got" = "$2" ] || { echo "archive.sh: signed app has $1 = '${got:-}', expected '$2'; not uploading" >&2; exit 1; }; }
want ':application-identifier' KDH8H294B2.com.abhikamboji.strollpatrol.messages
want ':com.apple.developer.icloud-container-identifiers:0' iCloud.com.abhikamboji.strollpatrol
want ':com.apple.developer.icloud-services:0' CloudKit
want ':com.apple.developer.icloud-container-environment' Production
want ':get-task-allow' false
# Save codesign's output before searching it: piped into grep -q, grep quits at the first match, codesign can die on
# the closed pipe, and pipefail then reads a good signature as a bad one (2026-12-27, on Abs's Mac).
SIGNATURE=$(codesign -dvv "$SIGNED" 2>&1)
grep -q '^Authority=Apple Distribution' <<< "$SIGNATURE" || { echo "archive.sh: not signed for distribution; not uploading" >&2; exit 1; }
echo "archive.sh: signed for the App Store, CloudKit in place"
if [ -n "$CHECK" ]; then echo "archive.sh: check only, nothing uploaded"; exit 0; fi
xcodebuild -exportArchive -archivePath build/StrollPatrol.xcarchive -exportOptionsPlist ExportOptions.plist \
  -exportPath build/upload "${KEY[@]}" | grep -E "error|EXPORT|Upload"
