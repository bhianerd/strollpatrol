# Testing

Three layers, from cheapest to heaviest. Use the cheapest one that covers the change.

| Layer | What it checks | Where it runs | When |
|---|---|---|---|
| Unit tests + week playthroughs (`npm test`) | Game logic in `prototype/logic.js` (call-time pick, fork vote tally), every design round builds a complete week, the whole week plays to the end in jsdom on several paths (happy path, bog vote, skip everything, "maybe later" on the call, day jumps), and the app's bundled HTML plays the week on its own | GitHub Actions on every PR and on main; about 15 seconds | Every change |
| Bundle check (`npm run test:bundle`) | `assets/prototype-html.js` was rebuilt after editing `prototype/` | GitHub Actions | Every change |
| App JS bundle (`npx expo export --platform ios`) | Metro can bundle the iPhone app's JavaScript | GitHub Actions, separate job | Every change |
| Simulator smoke test (`npm run test:sim`) | The real app launches on an iPhone simulator, kickoff works, week 4's call card picks Sat evening | Abs's Mac only, through the Mac Claude Code session | Only for flow changes, or when asked |

## Which to use

- **Logic fixes** (parsing, scoring, state, the week's script): unit tests and CI, then a TestFlight build Abs checks on his phone. No simulator.
- **Visual changes**: CI plus a few screenshots for the PR. No simulator run or recording.
- **Flow changes** (new step, new sheet, navigation): CI plus `npm run test:sim` on the Mac.

## Simulator smoke test (Mac)

`scripts/sim-smoke.sh` runs `.maestro/smoke.yaml`:

1. Builds a simulator app on EAS (cloud, one EAS build) unless `SIM_APP=/path/to/App.app` is set.
2. Boots one iPhone simulator (refuses if another is already running), installs the app, starts `simctl io recordVideo`.
3. Maestro taps through kickoff and the week 4 call card and checks the text in code.
4. Saves `run.mp4`, three checkpoint screenshots and the Maestro log in `test-results/sim-<time>/`, then shuts the simulator down.

Needs Xcode with an iOS simulator runtime, Maestro, and the EAS login already on the Mac. Run one heavy job at a time on the MacBook Air. Don't look through the frames unless a check fails.

## Adding tests

- Pure logic goes in `prototype/logic.js` (no DOM) with a test in `test/logic.test.js`. `week.js` calls it through `window.SP_LOGIC`.
- New sheets: teach `test/helpers/play.js` how to answer them, or the playthrough stops with "Unknown sheet".
- After editing anything in `prototype/`, run `npm run bundle` so the app gets the change; CI fails otherwise.

## Cloud Mac (GitHub Actions, no Mac needed)

`.github/workflows/cloud-mac.yml` runs on GitHub's macOS runners, so a build doesn't need Abs's Mac to be on.

- **Run workflow → run: week / month / tester / all.** Builds Trail Playground (Debug), boots one iPhone simulator and plays `native/scripts/sim/month.py` (`week` is `--days 9`, `month` is the whole month, `tester` runs `tester.py` where the branch has it, `all` runs `tester.py` where it exists and then the whole month; pull requests that touch the pipeline run `all`) through `native/scripts/ci/sim-run.sh`. Screenshots, the step log and `issues.txt` are kept as the run's files for 7 days; the video only when the run fails. Any line in `issues.txt` fails the job.
- **upload ticked.** After a passing playthrough (or alone with run: none), `native/scripts/archive.sh` archives and uploads on the `xcode-27` image, then `native/scripts/ci/testflight.py` waits on a Linux runner for Apple to process the build and does the per-build steps from `docs/DECISIONS.md`: What to Test from this CHANGELOG, add to "Friends", submit for beta review. It then tags the commit `v<version>-build<n>`. Needs the repo secret `ASC_KEY_P8`. If the upload went through but those steps didn't, run again with **steps_only** ticked: it does only What to Test, Friends and beta review for the version and build in `native/project.yml`. **status_only** reads that build's state (processing, What to Test, Friends, beta review) and changes nothing. **sign_check** archives and signs as an upload would, lists the account's certificates, and uploads nothing.
- **Minutes.** macOS minutes cost about 10x Linux ones against the account's free monthly allowance, shared with every private repo. The first cloud month run (Dec 16) took 14 minutes on the Mac: 1 to build Trail Playground, 3 to boot the simulator and install, 9.5 for `month.py`, about $0.90 of allowance on a private repo. Public repos don't use the allowance. Check the timings each run prints (`::notice::... took`). GitHub's Macs can be busy: a job may wait in the queue, and GitHub drops one that gets no Mac in about 15 minutes (re-run it).
- The same scripts run on a Mac: `native/scripts/ci/sim-run.sh ~/sp-run month.py`.
