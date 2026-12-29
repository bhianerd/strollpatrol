# Stroll Patrol

Stroll Patrol is a native iMessage app, not a standalone app. The project is in `native/` (XcodeGen; `native/scripts/check.sh` builds it, `native/scripts/archive.sh` uploads to TestFlight with the App Store Connect API key on the Mac). Its screens are `web/` and its rules are `core/`. See `docs/REAL_APP.md` and `docs/DECISIONS.md`.

- Run `npm test` before declaring any task done. `docs/TESTING.md` says when a change needs more.
- Trail Playground (`native/Playground/`, `web/playground.js`) is a test app for the simulator scripts. It is never uploaded.
- The Xcode project is generated. Change `native/project.yml`, not the project.
