# Stroll Patrol

A week-long walking game that a group of friends plays inside a Messages chat. It's an iMessage app only: there is no standalone app and no home screen icon.

- `native/`: the iMessage app (XcodeGen project), its build and upload scripts, and Trail Playground, a test app for the simulator that is never uploaded.
- `web/`: the game's screens, shown inside the iMessage app.
- `core/`: the rules, the words and places, and the message link format.
- `art/`: the scripts and source pictures behind the art in `web/art/`, and the app icon.
- `scripts/release.sh`: releases a TestFlight build with one command.
- `docs/`: [how the app works](docs/REAL_APP.md), [testing](docs/TESTING.md) and [decisions](docs/DECISIONS.md).

## How to join

New to a trail? This one-minute video shows how to install Stroll Patrol, join from an invite and play each day. Click the picture to watch it.

[<img src="docs/media/how-to-join.png" width="240" alt="Watch how to join Stroll Patrol: the join screen, with a cat being picked">](docs/media/how-to-join.mp4)

## Tests

`npm ci`, then `npm test`. On a Mac, `native/scripts/check.sh` also builds the app.
