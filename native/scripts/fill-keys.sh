#!/bin/bash
# Puts the tester log's publishable Supabase key into Shared/TesterLogKey.swift for one build, and puts the file
# back to empty with `fill-keys.sh --clear`. The key comes from $TESTER_LOG_KEY (GitHub secret TESTER_LOG_KEY on the
# cloud Mac) or, on a Mac, from ~/.stroll-patrol/tester-log-key. No key: the file stays empty and the build sends
# nothing. The repo is public, so the filled file must never be committed.
set -euo pipefail
cd "$(dirname "$0")/.."   # native/
F=Shared/TesterLogKey.swift
empty() { printf '%s\n' '// Filled at build time by scripts/fill-keys.sh from the TESTER_LOG_KEY secret, and put back to empty after.' \
  '// Keep it empty in git: the repo is public.' 'enum TesterLogKey {' '    static let value = ""' '}' > "$F"; }
if [ "${1:-}" = --clear ]; then empty; exit 0; fi
KEY=${TESTER_LOG_KEY:-}
[ -z "$KEY" ] && [ -f "$HOME/.stroll-patrol/tester-log-key" ] && KEY=$(tr -d '[:space:]' < "$HOME/.stroll-patrol/tester-log-key")
if [ -z "$KEY" ]; then echo "${GITHUB_ACTIONS:+::warning::}fill-keys.sh: no TESTER_LOG_KEY; the tester log stays off in this build"; empty; exit 0; fi
case "$KEY" in sb_publishable_*) ;; *) echo "fill-keys.sh: TESTER_LOG_KEY must be a publishable key (sb_publishable_...)" >&2; exit 1 ;; esac
printf '%s\n' '// Filled by scripts/fill-keys.sh for this build. Do not commit.' 'enum TesterLogKey {' "    static let value = \"$KEY\"" '}' > "$F"
echo "fill-keys.sh: tester log key in place"
