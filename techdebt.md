# Tech debt

Open items, newest first. Recorded 2026-12-04 from a full read of the code, tests and build;
reviewed 2026-12-14 at 0.33.2 (`npm test` 144 files and 1227 tests, vendor chunk 763.37 kB, 215.14 kB gzip, no source
file over 450 lines).

Baseline on that date (version 0.22.1, Node 25.2.1): `npm run typecheck` is clean, `npm test` passes 66 files and
379 tests, `vite build` succeeds (vendor chunk 756.77 kB, 213.99 kB gzip). No `TODO`, `FIXME`, `XXX` or `HACK`
markers in `src/` or `scripts/`, no source file over 500 lines and no function over 50 lines.

## Dependencies

- Resolved: `sharp` is 0.35.6 and `npm audit` (dev dependencies included) reports no vulnerabilities. The face
  pipeline re-rendered all 60 faces from the cached photos pixel for pixel the same; a full `npm run faces` run
  (network and the macOS Vision helper) has not been repeated.
- The engine is pinned to `@utku/engine` `v0.19.0`, the newest tag. `npm run engine:check` reports any gap; bumps
  are manual (docs/development.md), as are all dependency updates since Dependabot was removed (2026-12-10).
- Updated 2026-12-07: `vite` 8.4.1, `vitest` and `@vitest/coverage-v8` 5.1.2, `@types/node` 24.19.4. `three` and
  `@types/three` 0.187.0 since 2026-12-10; engine v0.19.0 since 2026-12-15. `@types/node` stays on the 24 line (26 is the latest) to match the Node it targets.
- `package.json` declares Node 22.18 or newer (native TypeScript for the scripts), but only Node 25.2.1 is tested
  (locally and in CI via `.nvmrc`). Node 25 is past its end of life; move `.nvmrc` to a supported line (24 LTS or 26)
  once the gates pass on it.
- CI needs the `ENGINE_READ_TOKEN` secret to install the private engine; on 2026-12-10 GitHub rejected the stored
  token, so every CI run fails at `npm ci` until the owner saves a new one (docs/development.md).

## Docs that disagree with the code

- `ARCHITECTURE.md` layer table has no rows for `src/rivalry`, `src/share` or `src/dev`, so their allowed import
  directions are undocumented. The UI row omits the imports `src/ui/screens` makes from `src/net` and `src/game`. Its Modes section lists Story with three categories (Celebrities missing) and
  does not mention Rivalry Battles, Party or Online.
- `ROADMAP.md` ends at Enhancements piece 7 (release 0.8.0). Online play, sharing, signature specials, directional
  moves, the controls setting and the polish releases up to 0.22.1 are missing.
- `docs/plans/` holds plans for only 2 of the 9 specs in `docs/specs/`; the later plans live in `.loop/`, which is
  gitignored, so their history is not in the repository.

## Code and tests

- Press buffer (`src/fight/pressBuffer.ts`, 2026-12-07): tested in the simulation and checked by hand with mouse
  taps in a phone-sized frame; not yet felt on a real phone. The left-handed layout, press buzz, wake lock and portrait hint (2026-12-25) are tested on jsdom only, and the 30 fps phone measurement is still to be made. `MatchSession` itself has no unit tests: the carrying
  of presses between ticks is tested in `pendingFrames.test.ts`, and its wiring was checked in a browser only. CPU inputs go through the same buffer. A press buffered
  on a fighter that is swapped away from in that 0.15 s window still fires for that fighter, now CPU controlled.

- Offline (`src/offline/`, `scripts/sw/`): the service worker and its registration adapter have no automated tests in
  a real browser (the routing, cache cleanup, prompt and guard logic are unit tested; offline start, the offline
  Online message and the update banner were checked once by hand in headless Chromium, see `docs/offline.md`). The update
  banner is reachable by mouse, touch and Tab but not by the gamepad menu navigation. A version found while a result
  screen is open waits until the player leaves it, since the session ends only then. The precache holds the PeerJS
  chunk even though online play cannot run offline, and `scripts/sw/precacheList.ts` repeats the FNV-1a hash of
  `src/daily/dailyChallenge.ts` (the build scripts load only import-free `src` modules). `GameApp` grew by a 3-line
  `inMatch` getter that the update flow reads.

- Portal builds (`src/portal/`, `scripts/portal/`, see `docs/portals.md`): nothing has been uploaded or tested on a
  real portal, so the SDK adapters follow the documented minimum only (the CrazyGames and Poki SDK calls are tested
  against fakes). Breaks between matches (Poki `commercialBreak()`, CrazyGames `midgame`) are tested with fakes only
  and wait for any ad to start up to 10 s behind the ad screen. The ad timeout (10 s to start, 90 s to finish) is tested with fake timers and fake adapters only. The PeerJS chunk is
  still in the CrazyGames and Poki builds although online play is hidden there, and online play is not integrated with
  CrazyGames' invite and room features. Share links stay hidden on itch.io because the game does not know its public
  page address; a configurable share base URL would bring them back. Replays and Training count as gameplay for the
  portal events. The portal build test builds all four targets in one test file (about a second each).
- The save key `ballot-brawl-save-v1` has no migration path for a future format change (saved best scores are
  validated by `game/saveBest.ts` since 0.33.0).
- `src/game/gameApp.ts` is 368 lines after Brawl and Party moved to `brawlFlow.ts` (Story is in `storyFlow.ts`, menu
  navigation in `ui/menuNavigator.ts`, the Audio settings in `audioSettingsFlow.ts`). `launchMatch` takes six
  positional arguments; an options object would read better. The rivalry screens could move out the same way.
- The Trading Floor's screens are tested with a recording fake 2D canvas (`src/view/fakeCanvas.ts`), so the drawn
  pixels themselves are checked only in the browser.
- Training: the dummy is always the Pig (the Goat for a Pig player) in The Studio; there is no dummy or arena pick, no
  position reset short of Restart, and Training uses the CPU difficulty Normal for the dummy's CPU mode. The move list
  opens from the pause menu or the bar's Moves button (mouse and touch), not from a dedicated fight button, and it has
  no frame data. `src/game/trainingFlow.ts` and `src/ui/screens/trainingScreens.ts` have no colocated tests (their
  logic is in the tested `game/training/` modules), and the flow has only been driven in a headless desktop browser,
  not on a phone or with a real gamepad.
- The online flow is split into `onlineRoomCore.ts` (383 lines: lobby, offers, matches, drops for both roles) and
  `onlineFlow.ts` (270 lines: menu, host, join, quick match, rejoin). The core still mixes host and guest message
  handling; spectators would want that split by role.
- Online rooms: a guest that drops mid-match keeps its Player 2 marker until the match ends. Teams in a 2v2 follow
  join order; the host cannot rearrange who plays with whom.
- Rejoin (0.36.0): a ticket lives only in the page's memory, so a guest that reloads the page cannot rejoin, and a 1v1
  still ends when either side drops (the host would have to pause a 1v1 while it waits). The resumed guest starts its
  view from the match plan and catches up with the next streamed state. Played only through in-memory flow tests
  (`src/game/onlineRejoin.test.ts`), not between two real devices.
- Quick match (0.36.0): six public PeerJS ids per protocol version; anyone of the same version can join an open one,
  there is no skill matching, and two searchers that both find every slot busy each give up rather than queue. A
  waiting quick-match host can switch its room to 2v2 or Party like any host. Not yet tried between real devices.
- No automated test drives two or more real browsers through PeerJS; online rooms are covered by in-memory flow tests
  (`src/game/onlineRoomFlow.test.ts`), so the PeerJS adapter changes (`HostedRoom.onGuest`, shared host peer) are
  untested until played on real devices.
- Online relay: no TURN relay of our own is configured yet (owner step in `docs/online-relay.md`), so strict networks
  still depend on PeerJS's shared relays. A configured TURN credential is a static `VITE_*` value compiled into the
  bundle and readable by any player; short-lived credentials from a backend would need a server. The relay path has
  never been tested between two real strict networks.
- No colocated test for the I/O adapters `src/net/peerLink.ts` (159 lines), `src/share/shareAction.ts` (101 lines)
  and `src/share/cardImage.ts` (114 lines). The pure modules without their own test file are covered through grouped
  tests (`story.test.ts`, `extras.test.ts`, `rivalry.test.ts` and others); `npm run test:coverage` now measures it
  (about 72 percent of lines overall, floors in `vite.config.ts`).
- Daily Challenge: the date-to-challenge mapping indexes the roster, arena and twist lists in order, so adding a
  fighter or arena changes every date's challenge (only today's is ever played, but an old card's date no longer
  matches the fight a release later). Equal fights are not guaranteed across releases: a balance change alters the
  deterministic simulation. Scores are local only (no leaderboard), the best of the day is kept per browser, and
  `src/game/dailyFlow.ts` (the menu flow with local storage) has no colocated test.
- Shared replays: online matches are not recorded, and Story fights are recorded but their result screen has no
  Share replay button. The link is plain run-length coding without `CompressionStream` deflate, so two busy analog players in a
  full 99-second fight can exceed the 6000-character budget and get "Replay too long to share". The replay bar is
  mouse and touch only (no keyboard or gamepad focus), the format carries no game version beyond the final-state
  hash, so a balance change makes old links play out differently (the end screen says so), and
  `src/game/replayFlow.ts` and `src/ui/screens/replayScreens.ts` have no colocated tests and have not been played on
  a real device.
- Accessibility (see `docs/accessibility.md`): a gamepad cannot type a room code (no on-screen keyboard), and the
  replay and Training bars over a running fight are reached by mouse, touch or Tab only, not by the gamepad. Gamepad B
  is the taunt button, so the keyboard's taunt key (H) also means Back in menus. Locked fighters are disabled buttons,
  so keyboard users cannot focus one to hear why it is locked. Only keyboard keys can be remapped, not gamepad
  buttons, and the input display shows Player 1 only. Reduced motion does not tone down hit sparks or the flying knockout
  arc, and online each page applies its own setting (the host's slow motion sets the fight's pace). Nothing has been
  tried with a real screen reader or gamepad yet; spatial focus moves are covered by unit tests only.
- Audio settings: `src/audio/audioMixer.ts` rebuilds the engine `SynthAudio` graph (compressor, master and bus gains)
  from the engine's exported `MusicSequencer`, `playLayer` and `AUDIO_DEFAULTS`, because `SynthAudio` only has a master
  volume. An engine release with per-bus volumes (`setMusicVolume`, `setEffectsVolume`) would let the game drop that
  copy of the wiring; until then an engine change to the graph (bus gains, compressor, ambience) does not reach the
  game. Engine v0.15.0 added `SynthAudio.setMix({ music, engine, sfx })` and the pin is now v0.19.0, so the mixer
  could move onto `setMix` and drop its copy of the wiring (follow-up, not done). The mixer is tested on a fake audio context only and has not been listened to on a real device. Volumes are
  per browser, the Training and replay bars have no Audio button (the Training menu has none either), and subtitles
  cover only the finisher and special call-outs, not the other banners. `src/game/matchSession.ts` gating of captions
  by the Subtitles setting has no colocated test (the session needs WebGL).
- The menu DOM tests run in jsdom (a new dev dependency); under Node 25 its `localStorage` is shadowed by Node's own
  experimental one, so the save tests stub `window.localStorage` instead.

## Visual quality

The baseline review (2026-12-15, `docs/review/baseline/review.md`) scored Composition, Assets, Materials, Lighting,
Atmosphere and Character and camera at 2 and Performance at 4, against the written bar only (no reference images yet;
the owner adds them to `~/Desktop/gamescreenshots/ballot-brawl/`). Its top gaps:

1. Fighter bodies are single-colour primitives; they need beveled vinyl toy bodies with costume detail (an assets gap).
2. The Rooftop and Grand Gallery sets are boxes, gradients and flat walls; they need modelled props and a sunset
   skyline (an assets gap).
3. Head cards are unlit stickers with no paper border and mixed source styles (photo, painting, sketch, bust).
4. Materials are flat colours with one sheen; no visible ambient occlusion, and dark suits merge into dark floors.
5. Every shot has an empty foreground floor; each arena needs a foreground lip and floor dressing.

Smaller items from the review: finisher callouts cover head cards, fighters can interpenetrate (Trading Floor), and
the "READY?" intro text is low-contrast grey.

## Tooling

- CI runs on pull requests and by hand only (no push or scheduled runs); each portal build script repeats the
  typecheck, so a CI run typechecks four times.
- `vite.config.ts` raises `chunkSizeWarningLimit` to 900 kB to silence the vendor chunk (876.78 kB, 249.23 kB gzip with engine v0.19.0, which pulls in the glTF, EXR and HDR loaders unused); 20 modules import
  `three` as a whole namespace (`import * as THREE`), so there is no headroom check on bundle growth.

## Improvement ideas

1. **Online for more than two players** (done): extend the host-authoritative WebRTC link from 1v1 to 2v2 and the Party
   free-for-all, since the local modes already support up to eight fighters and Party is the most social mode.
2. **Relay fallback for online play** (done): make the PeerJS server and ICE servers configurable and add a TURN relay, so
   players on strict office or mobile networks can still join instead of failing silently.
3. **Daily challenge** (done): one fixed matchup, twist and seed per day for everyone, with the score on the existing share
   card; the simulation is already deterministic and seeded, so the fight is the same for every player.
4. **Shareable replays** (done): record the input log of a match and encode it in a link, so a friend can watch the whole
   fight replayed by the deterministic simulation, not just the final knockout.
5. **Training mode with a move list** (done): a sandbox against a dummy that shows each fighter's kit, signature special and
   finisher with the input to perform it, because the directional moves and seven special mechanics are only
   explained in the README today.
6. **Accessibility pass** (done): keyboard and gamepad focus navigation with ARIA labels in the menus, a reduced-motion
   setting for hit flashes and slow motion, and team markers that do not rely on colour alone.
7. **Audio settings** (done): separate music and effects volume sliders instead of the single Sound On/Off toggle, plus
   optional subtitles for the announced special names.
8. **Offline install** (done): add a service worker that caches the build and faces, so the home-screen app the manifest
   already describes starts without a connection and loads instantly on repeat visits.
9. **Web portal distribution** (done): package builds for itch.io and ad-funded portals such as CrazyGames or Poki, with
   their SDK for rewarded ads (for example an extra Story life), to reach players beyond direct links.
10. **CI and dependency upkeep** (done): a GitHub Actions workflow running typecheck, tests with coverage and the build on
    every pull request, plus a scheduled engine and `three` bump, to keep the 0.6.0 engine pin and the `sharp`
    advisory from drifting further.
