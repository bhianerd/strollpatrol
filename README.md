# Stroll Patrol (iPhone prototype)

The clickable Stroll Patrol week, wrapped as an Expo app.

- `prototype/` holds the web prototype's files (the same files as the "Stroll Patrol prototype" page).
- `npm run bundle` turns them into `assets/prototype-html.js`. Run it after any change in `prototype/`.
- Build: `eas build --platform ios --profile production`, then `eas submit --platform ios --profile production` (EAS finds or creates the App Store Connect app from the bundle id when you sign in with your Apple ID).

## Tests

`npm test` runs the game tests; CI runs them on every PR. See [docs/TESTING.md](docs/TESTING.md).
