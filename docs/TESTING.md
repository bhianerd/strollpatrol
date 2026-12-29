# Testing

Use the cheapest layer that covers the change.

| Layer | What it checks | Where it runs | When |
|---|---|---|---|
| Game tests (`npm test`) | The rules in `core/`, and the screens in `web/` played in jsdom | GitHub Actions on every PR and on main | Every change |
| Native build (`.github/workflows/native.yml`) | The iMessage app and Trail Playground build, and the app carries the game page | GitHub Actions on a Mac | When `native/` changes |
| Simulator playthrough (`native/scripts/ci/sim-run.sh`) | Trail Playground plays a week or a month on an iPhone simulator | GitHub's cloud Macs (below), or Abs's Mac | Flow changes, before an upload, or when asked |

`native/scripts/check.sh` runs the game tests and the native build together on a Mac.

## Adding tests

- Rules go in `core/` (no DOM) with a test in `test/core.test.js`.
- Screens in `web/` are tested in `test/web.test.js`, voice stamps in `test/voice.test.js`, the tester log card in `test/tester.test.js`.

## Cloud Mac (GitHub Actions, no Mac needed)

`.github/workflows/cloud-mac.yml` runs on GitHub's macOS runners, so a build doesn't need Abs's Mac to be on.

- **Run workflow → run: week / month / tester / all.** Builds Trail Playground (Debug), boots one iPhone simulator and plays `native/scripts/sim/month.py` (`week` is `--days 9`, `month` is the whole month, `tester` runs `tester.py` where the branch has it, `all` runs `tester.py` where it exists and then the whole month; pull requests that touch the pipeline run `all`) through `native/scripts/ci/sim-run.sh`. Screenshots, the step log and `issues.txt` are kept as the run's files for 7 days; the video only when the run fails. Any line in `issues.txt` fails the job.
- **upload ticked.** After a passing playthrough (or alone with run: none), `native/scripts/archive.sh` archives and uploads on the `xcode-27` image, then `native/scripts/ci/testflight.py` waits on a Linux runner for Apple to process the build and does the per-build steps from `docs/DECISIONS.md`: What to Test from this CHANGELOG, add to "Friends", submit for beta review. It then tags the commit `v<version>-build<n>`. Needs the repo secret `ASC_KEY_P8`. If the upload went through but those steps didn't, run again with **steps_only** ticked: it does only What to Test, Friends and beta review for the version and build in `native/project.yml`. **status_only** reads that build's state (processing, What to Test, Friends, beta review) and changes nothing. **sign_check** archives and signs as an upload would, lists the account's certificates, and uploads nothing.
- **Minutes.** macOS minutes cost about 10x Linux ones against the account's free monthly allowance, shared with every private repo. The first cloud month run (Dec 16) took 14 minutes on the Mac: 1 to build Trail Playground, 3 to boot the simulator and install, 9.5 for `month.py`, about $0.90 of allowance on a private repo. Public repos don't use the allowance. Check the timings each run prints (`::notice::... took`). GitHub's Macs can be busy: a job may wait in the queue, and GitHub drops one that gets no Mac in about 15 minutes (re-run it).
- The same scripts run on a Mac: `native/scripts/ci/sim-run.sh ~/sp-run month.py`.
