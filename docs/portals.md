# Web portal builds

Ballot Brawl can be packaged for itch.io, CrazyGames and Poki. Each portal gets its own build target with a zip
ready to upload; accounts, uploads, SDK keys and revenue settings are owner steps listed at the end.

## Building

```bash
npm run build:itch          # dist-portal/ballot-brawl-itch-<version>.zip
npm run build:crazygames    # dist-portal/ballot-brawl-crazygames-<version>.zip
npm run build:poki          # dist-portal/ballot-brawl-poki-<version>.zip
```

Each command typechecks, runs the Vite build with `PORTAL_TARGET` set (output in `dist-portal/<target>/`), checks the
output, zips it with `index.html` at the root and prints a size report: file count, unpacked and zipped size and the
largest files. The build fails if the output is wrong (an absolute path, a service worker, a missing or foreign SDK,
Google Fonts, a missing bundled font) or if a documented size limit is exceeded. `npm run build` (the web site) is
unchanged: root paths, the offline service worker, no SDK. `dist-portal/` is gitignored.

## What each target changes

| | Web site | itch.io | CrazyGames | Poki |
|---|---|---|---|---|
| Asset paths | root (`/`) | relative (`./`) | relative | relative |
| Service worker (offline play) | yes | no | no | no |
| Portal SDK script | none | none | CrazyGames SDK v3 | Poki SDK v2 |
| Rewarded Story continue | no | no | yes | yes |
| Ads between matches | no | no | yes (midgame) | yes (commercialBreak) |
| Online play | yes | yes | hidden | hidden |
| Share buttons and shared links | yes | hidden | hidden | hidden |
| Credit source and licence links | links | links | plain text | plain text |
| Bungee title font | bundled | bundled | bundled | bundled |
| Arrow and space keys scroll the page | default | prevented | prevented | prevented |

Reasons:

- **Service worker**: portals host and cache the files themselves, and a worker on their CDN could keep serving an old
  build after the owner uploads a new one. Offline play stays a web site feature.
- **Online play**: it uses PeerJS's public signalling server, an external request Poki blocks by default (it needs a
  CSP exception and an in-game privacy policy) and that CrazyGames' multiplayer requirements expect to run through its
  own invite and room features. Room invites are links back to the game's own address. Online is hidden on both;
  itch.io allows external requests, so it keeps online play with typed room codes.
- **Share links**: shared links point at the page's own address, which on a portal is the portal's game CDN frame, not
  a page players can open. CrazyGames also forbids links to a playable web version and Poki asks for no outgoing
  links, so share buttons are hidden on every portal and shared-link queries are ignored there.
- **Credit links**: the licence attribution stays (file, author and licence name), as plain text on CrazyGames and
  Poki, which forbid outgoing links.

## Portal integration

`src/portal/portalAdapter.ts` defines the adapter every portal implements; `adapterForTarget.ts` picks it at build
time, so other portals' adapters are not in the bundle.

- Loading: `loadingStart` after the SDK has initialised, `loadingStop` (Poki: `gameLoadingFinished`) on the first
  frame.
- Gameplay: `gameplayStart` when a match, Training or replay session runs with no menu over it; `gameplayStop` on
  pause, result screens and leaving the match. `portalLifecycle.ts` makes sure starts and stops alternate and that no
  event is sent while an ad runs.
- Rewarded ad: after the last Story life is lost, the game offers one extra life for one rewarded ad, at most once per
  run. "No thanks" is listed first and is the larger button; the ad button shows a video icon and says what it gives.
  While the ad plays, gameplay is reported stopped, audio is muted and the screen has no controls. A finished ad gives
  one life and a retry of the same stage (damage taken so far still counts); a failed ad, no fill, an ad blocker or
  "No thanks" end the run exactly like a normal loss, and so
  does an ad that has not started 10 seconds after the request or not finished 90 seconds after it started.
- Ads between matches: before every local match except the visit's first (Story, Rivalry, Daily, Brawl and Party;
  not online, replays or Training), the game asks for a commercial break: Poki's `commercialBreak()`, CrazyGames'
  `requestAd('midgame')`. None is asked within a minute of the last ad, so a rewarded continue is never followed
  straight by a break; the portals apply their own frequency caps on top. The control-free ad screen covers the menu,
  gameplay is reported stopped and audio muted, the same 10 s and 90 s deadlines apply, and a failed or skipped break
  just starts the match (`src/game/breakGate.ts`).
- Celebration: CrazyGames' `happytime` when a Story run is won. Poki has no equivalent.
- Mute: CrazyGames' `settings.muteAudio` silences the game on top of the player's own volume settings.

## Requirements checklist

Checked against the portals' documentation on 2026-12-04. Items marked **owner** cannot be verified without an
account or a test upload.

### itch.io

Source: <https://itch.io/docs/creators/html5>

- [x] Zip with `index.html` at the root; UTF-8 file names.
- [x] Relative paths only (itch serves from a subfolder of its HTML CDN).
- [x] At most 1,000 files, 500 MB extracted, 200 MB per file, 240-character paths (checked by the build).
- [ ] **owner**: set the embed size and "Mobile friendly" and full-screen button options on the project page.

### CrazyGames

Sources: <https://docs.crazygames.com/requirements/technical/>, <https://docs.crazygames.com/sdk/intro/>,
<https://docs.crazygames.com/sdk/game/>, <https://docs.crazygames.com/sdk/video-ads/>,
<https://docs.crazygames.com/requirements/gameplay/>, <https://docs.crazygames.com/requirements/multiplayer/>

- [x] Relative paths only.
- [x] At most 1,500 files and 250 MB; initial download at most 50 MB (the build is about 2.4 MB unpacked, so it is
  also under the 20 MB mobile home page limit).
- [x] SDK v3 script in the head, `await SDK.init()` before use.
- [x] `loadingStart`/`loadingStop`, `gameplayStart`/`gameplayStop` (not on focus loss), `happytime` used sparingly.
- [x] Rewarded ad through `ad.requestAd('rewarded', { adStarted, adFinished, adError })`, reward only on
  `adFinished`, audio muted while it plays, `adError` (unfilled, adblock, cooldown, adsDisabled) handled with no reward.
- [x] `settings.muteAudio` respected.
- [x] No links to a playable web version.
- [ ] **owner**: ads only run after a Full Launch (Basic Launch disables them); test with the CrazyGames QA tool.
- [x] An ad that never calls back cannot strand the player: the request gives up after 10 s without a start or 90 s
  after the start, with no reward (`src/portal/adTimeout.ts`).
- [ ] **owner**: progress save through the SDK Data module is optional and not used (progress is in local storage).

### Poki

Sources: <https://developers.poki.com/guide/sdk-html5>, <https://developers.poki.com/guide/sdk-overview>,
<https://developers.poki.com/guide/requirements-quality>, <https://developers.poki.com/guide/external-resources-policy>

- [x] SDK v2 script in the head; `PokiSDK.init()` and the game loads even when init fails.
- [x] `gameLoadingFinished`, `gameplayStart` on play (never twice in a row), `gameplayStop` on pause, results and menus.
- [x] `rewardedBreak()` only on the player's explicit choice, said beforehand; reward only when it resolves `true`.
- [x] Audio muted and no input during the ad.
- [x] Reward button rules: a standard choice at the same time, listed first and at least as large; not green; with a
  video icon (an SVG, as the project forbids emoji); one ad per reward; no reward when the ad does not show.
- [x] No external requests: the font is bundled and online play is removed.
- [x] No outgoing links.
- [x] Arrow keys and space do not scroll the portal page.
- [x] `commercialBreak()` before returning to gameplay: before every local match after the first.
- [ ] **owner**: Poki asks for a 16:9 game area and static and animated thumbnails; check the layout in the Poki
  Inspector (<https://inspector.poki.dev/>).
- [ ] **owner**: confirm the plain-text credits satisfy the licence attribution in Poki's review.

## Sizes

From the 0.30.0 code base on 2026-12-04 (each build is the same size, the portals differ only by their adapter):

| Target | Files | Unpacked | Zipped |
|---|---|---|---|
| itch.io | 67 | 2.4 MB | 1.6 MB |
| CrazyGames | 67 | 2.4 MB | 1.6 MB |
| Poki | 67 | 2.4 MB | 1.6 MB |

The largest files are the three.js and engine vendor chunk (0.7 MB), the game (0.4 MB) and the PeerJS chunk
(0.1 MB, loaded only by online play).

## Owner steps

### itch.io

1. Create the project at <https://itch.io/game/new>, Kind of project: HTML. The text, tags, settings, cover and screenshots
   are ready in [store/itch.md](store/itch.md).
2. Run `npm run build:itch` and upload `dist-portal/ballot-brawl-itch-<version>.zip`; tick "This file will be played
   in the browser".
3. Set the viewport (for example 1280 x 720), enable "Mobile friendly" and the full-screen button, then save and view
   the page to test.

### CrazyGames

1. Create a developer account at <https://developer.crazygames.com/> and submit a new game (HTML5).
2. Run `npm run build:crazygames` and upload `dist-portal/ballot-brawl-crazygames-<version>.zip`.
3. Test in the developer portal's preview (the SDK runs in its local or QA environment; ads show demo ads there).
4. Fill in the metadata (covers, description, controls) and request a Basic Launch, then a Full Launch for ads.

### Poki

1. Sign in to Poki for Developers at <https://app.poki.dev/signin/> and create the game.
2. Run `npm run build:poki`; drag `dist-portal/poki/` (or the zip) into the Poki Inspector to check the SDK events.
3. Upload the build in Poki for Developers and request a review.
