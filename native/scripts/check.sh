#!/bin/bash
# Mac quality gate: game tests, then the Xcode project generates and builds for the simulator.
# No simulator is booted. Run from anywhere.
set -euo pipefail
cd "$(dirname "$0")/.."
(cd .. && npm test --silent)
# Tester log logic, no Xcode project needed.
swiftc -o /tmp/sp-tester-log-test Shared/TesterLog.swift Shared/TesterLogKey.swift Tests/TesterLog/main.swift && /tmp/sp-tester-log-test
command -v xcodegen >/dev/null || brew install xcodegen
xcodegen generate --quiet
for scheme in StrollPatrol TrailPlayground; do
  xcodebuild -project StrollPatrol.xcodeproj -scheme "$scheme" -configuration Debug \
    -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO -quiet build
done
echo "check.sh: all passed"
