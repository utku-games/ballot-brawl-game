# Desktop app

Ballot Brawl can be packaged as an offline desktop app: the game's files inside an Electron shell, so it plays with no
network. The app is **unsigned**. Signing for macOS (a Developer ID and notarisation) and Windows (a code-signing
certificate) needs the owner's certificates and accounts and is not part of the script.

## Build

```sh
npm run assets:fetch            # the store models, once
npm run build:desktop           # this computer's platform and architecture
npm run build:desktop -- win32 x64
```

The script runs the `desktop` build target (`npm run build:portal-desktop`: relative paths, no service worker, share
links hidden, online play kept for when the computer is online), stages it with `scripts/desktop/main.cjs` and a
package.json in `dist-desktop/stage`, and packages it with the pinned `@electron/packager` and Electron
(`scripts/desktop/desktopPlan.ts`) into `dist-desktop/BallotBrawl-<platform>-<arch>`. npm exec fetches the packager
and Electron on first use; neither is a dependency of the game, so a normal `npm install` stays small.

The shell serves the files from the app's `game/` folder under a private `app://game/` address and refuses paths that
leave it. Links to other sites open in the system browser.

## Smoke check

```sh
BALLOT_DESKTOP_SMOKE=1 dist-desktop/BallotBrawl-darwin-arm64/BallotBrawl.app/Contents/MacOS/BallotBrawl
```

It loads the game in a hidden window, checks that every file the page asks for (the page, its scripts and styles and
a store model) is served and that a path outside the game folder is not, prints the result and exits 0 on success.
Drawing the game needs a graphics card, so the check does not render; play it once on the GPU before a release.

## Status

- Built and smoke-checked on macOS arm64 (2026-12-25): 262 MB unpacked, the game's files 4.5 MB of it.
- Not yet: Windows and Linux builds, playing a match in the packaged window, signing, an installer or auto-update.
- An unsigned macOS app opens only after right-click, Open (Gatekeeper); Windows SmartScreen warns the same way.
