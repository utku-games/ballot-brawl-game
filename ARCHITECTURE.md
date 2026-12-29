# Architecture

Ballot Brawl is a 2.5D team brawler: up to 4 versus 4 bobblehead fighters on a flat arena floor, seen
from a framing camera. This file is the contract between subsystems.

## Layers (imports only point down)

| Layer | Folder | May import | Notes |
|---|---|---|---|
| Entry | `src/main.ts` | everything | wires the app into the page |
| Game | `src/game/` | ui, view, input, audio, offline, portal, daily, ranked, story, fight, ai, roster, core | phase machine and match session; Brawl and Party menus in `game/brawlFlow.ts`; shared replays in `game/replay/` and Training in `game/training/` (pure) |
| UI | `src/ui/` | input, portal (build target switches), daily, ranked, story, roster, core | DOM menus, HUD, touch controls |
| View | `src/view/` | fight, roster, core | Three.js models, animation, camera, effects; arenas build into an `ArenaScene` (scenery group plus a per-frame `animate`, used by The Trading Floor's ticker and paper slips); the session renderer `sessionBackend.ts` (the classic WebGLRenderer in `classicSession.ts` by default, WebGPURenderer on request, loaded on demand) and the node-material ports `nodePorts.ts`, implemented in TSL in `view/gpu/`; the look tier `lookSession.ts` (pure choice in `core/lookTier.ts`) picks the desktop `ultra` settings of `ultraLook.ts` or the `classic` look of `renderLook.ts` |
| Input | `src/input/` | fight, core | keyboard, gamepad and touch to `FighterInput`; key remapping rules `keyRemap.ts` (pure) and the layouts in use `keyBindings.ts`; the input display's history `inputHistory.ts` (pure) |
| Audio | `src/audio/` | core | `GameAudio` on `AudioMixer` (separate music and effects gain buses built from the engine's `MusicSequencer` and `playLayer`), the volume model `volumeModel.ts` (pure) |
| Net | `src/net/` | fight, input, roster, view (arena kinds), core | online protocol, links and buffers (pure), build-time server settings `netConfig.ts` and `iceServers.ts`, link failures and connect deadlines `linkFailure.ts` (pure), the PeerJS adapter `peerLink.ts` and the `navigator.onLine` reader `onlineStatus.ts` |
| Daily | `src/daily/` | ai (difficulty), fight, rivalry, roster, view (arena kinds), core | Daily Challenge: date to challenge, scoring and best-of-day rule (pure) |
| Ranked | `src/ranked/` | ai (difficulty), daily (date hash), rivalry, roster, view (arena kinds), core | Ranked ladder: tiers, points, seasons and rewards, the next fight, and the screen texts (pure) |
| Story | `src/story/` | fight, roster, core | ladder, difficulty curve, scoring (pure) |
| AI | `src/ai/` | fight, core | CPU brain (pure, seeded) |
| Fight | `src/fight/` | roster, core | deterministic simulation (pure) |
| Roster | `src/roster/` | core | fighter data and image credits (pure data) |
| Offline | `src/offline/` | core | service worker routing, cache names and update prompt (pure), the worker `serviceWorker.ts` and the page's registration adapter `swRegistration.ts` |
| Portal | `src/portal/` | core | build targets and their switches `portalTargets.ts` (no imports), the target of this build `currentTarget.ts`, the `PortalAdapter` interface with the CrazyGames and Poki SDK adapters, the lifecycle reducer (pure) and `PortalSession` |
| Core | `src/core/` | engine | errors, arena bounds, shared constants |

Fight, AI, Story, Roster and Core are pure: no DOM, no Three.js, no `Math.random`, colocated tests.

## Coordinates and time

Y is up, meters and seconds. The floor spans `ARENA_HALF_WIDTH` on X and `ARENA_HALF_DEPTH` on Z
(`src/core/arena.ts`); +Z points toward the camera. The simulation runs at a fixed 60 Hz through the
engine `FixedStepClock`; frame data is counted in ticks.

## Fight simulation contract

- `MatchState` holds every `FighterState` (team, position, facing, health, guard, meter, current action),
  the remaining time and a list of `FightEvent`s produced by the last tick (hit, block, guard break,
  special, KO, time over, match end).
- `stepMatch(state, inputs)` returns the next state; `inputs` has one `FighterInput` per fighter:
  a move vector, `punch`, `kick` and `special` presses and a held `defend`.
- Controls polled on a rendered frame that runs no tick (displays above 60 Hz) are kept for the next tick
  (`src/game/pendingFrames.ts`, the same merge the host uses for guest frames).
- An attack press made while the fighter is busy (attacking, stunned) is kept in the fighter's state for
  `PRESS_BUFFER_TICKS` (0.15 s) and fires on the first tick it can act (`pressBuffer.ts`); being state, it stays
  deterministic for replays, online play and the state hash.
- Defending takes no damage from any hit but drains the guard; an empty guard breaks and stuns.
- The power meter fills from dealing, taking and blocking hits; when full, `special` performs the
  fighter's finisher, a slow heavy hit that deals far more damage (no gore, only a dramatic hit).
- Fighters face the nearest living enemy. A team loses when all its fighters are knocked out.

## Modes

- Brawl: each side has 1 to 4 fighters; any slot is Player 1, Player 2 or CPU. A player whose fighter
  is knocked out (or who presses Swap) takes control of the next living teammate.
- Story: pick a category (Politicians, Tycoons, Legends) and a fighter; beat 10 opponents of that
  category one by one, each harder than the last, ending with the category boss. Winning the last
  fight shows "You saved the world!". The score is computed from the damage taken across the run.
- Daily Challenge: `daily/dailyChallenge.ts` hashes the UTC date (32-bit FNV-1a, one salt per choice) into one
  open fighter for Player 1, one or two CPU opponents, an arena, a twist, a CPU difficulty, items on or off and the
  seed, so every player on that date fights the same deterministic match. The choices index the roster, arena and
  twist lists in order, so changing those lists may change a date's challenge. `game/dailyPlan.ts` turns it into a
  normal `MatchPlan`; `daily/dailyScore.ts` scores the result and `daily/dailyBest.ts` keeps the best of the day
  (stored by `game/dailySave.ts` under its own local storage key), and `share/shareCards.ts` builds its card.
- Ranked: `ranked/rankedLadder.ts` holds the tiers (rank point floors), points per result (a capped streak bonus on
  wins, losses held at the current tier's floor) and monthly UTC seasons; `rollSeason` turns a finished season's
  peak tier into a saved reward and carries half the points. `ranked/rankedMatch.ts` hashes the season and fight
  number into the opponent, arena and seed (the tier sets the CPU difficulty and damage), `game/rankedPlan.ts`
  builds the `MatchPlan` and `game/rankedSave.ts` stores the ladder under its own local storage key, read back
  through `ranked/rankedParse.ts`. It is local only: no accounts, no server.

## Training

- `game/trainingFlow.ts` picks a fighter and runs a `MatchSession` against a dummy built by
  `game/training/trainingPlan.ts` (an arena without ring-outs, no items). The session takes optional `MatchRules`
  (`game/matchRules.ts`) that wrap each tick instead of `stepMatch`; Training's `TrainingRules`
  (`game/training/trainingRules.ts`) replaces the dummy's input per `DummyMode` (stand, block, walk, CPU), holds the
  clock full, heals fighters once they recover from a combo, fills the meter on request and replays a tick that
  would end the match from full health. The simulation itself is unchanged, and Training is not recorded.
- `game/training/trainingOverlay.ts` is the pure presenter of the overlay (fight, menu or move list, and each panel's
  buttons); `game/training/trainingReadout.ts` keeps the combo readout; `ui/screens/trainingScreens.ts` draws the bar
  and overlay.
- `game/training/moveList.ts` builds a fighter's move list from the combat profile, `attackFor`, the signature special
  table and the finisher style, with the names in `moveText.ts` and the inputs from `input/buttonLabels.ts`, which
  derives them from the live keyboard layout, `PAD_ACTIONS` and `TOUCH_LABELS`. The pause menu of the other modes
  shows the same list for Player 1's fighter.

## Shared replays

- Local matches (not online ones) are recorded for a `?replay=` link. `game/replay/liveInputs.ts` packs each player
  slot's control frame per tick into a `SlotControl` (`slotControl.ts`: the stick quantised to 1/8 steps plus five
  button bits) and the fight uses the unpacked input, so the recording is bit-exact; `replayRecorder.ts` keeps
  per-slot runs of equal controls and seals them with the plan and `stateHash.ts`'s hash of the final state.
- The CPU is not recorded: `cpuPilot.ts` (used by live play and replays alike) decides every CPU slot from the state,
  the plan's CPU levels and a Rng seeded with the plan's seed, in fighter order, so `replayInputs.ts` reproduces it.
- `replayCodec.ts` (with `planCodec.ts` and `byteCodec.ts`) writes format version, plan (ids, not list positions),
  ticks, final hash and per-slot palettes and runs as varints, sealed with an FNV-1a checksum, in base64url. Links
  over `MAX_REPLAY_CHARS` (6000) are not offered; decoding raises `ReplayError` with `ReplayFailure` TooLong, Corrupt
  or Incompatible, and `replayText.ts` holds the sentence for each.
- `game/replayFlow.ts` decodes the link and plays it in a `MatchSession` whose inputs come from `ReplayInputs`
  (`replayControls.ts` holds play/pause and speed); the end screen notes when the replayed final state's hash differs
  from the recorded one (another game version). `share/shareLink.ts` passes the replay text through unparsed.

## Online

- Host-authoritative over PeerJS (WebRTC data channels): the host's page simulates and streams every tick's
  `MatchState` to all guests; each guest sends its `ControlFrame`s and renders the streamed states
  (`net/snapshotQueue.ts`, checked by `net/stateCheck.ts`). `net/protocol.ts` defines every message and rejects
  malformed ones with `NetProtocolError`; `PROTOCOL_VERSION` must match on all pages.
- Rooms (`game/onlineRoom.ts`, pure): the host picks 1v1, 2v2 or a Party of 3 to 4 sides, with layouts taken from
  `game/brawlConfig.ts`. The host holds seat 0 and up to three guests get the next seats in join order (`Welcome`);
  seats take slots index first, then side, so the first guest faces the host. Free slots are CPU fighters. The host
  broadcasts the `Roster`, `Mode` and `Settings`; a guest arriving at a full or fighting room gets `Full`.
- Starting: a 1v1 is offered with `Start`, a 2v2 or Party with `StartGroup` (a lineup of fighters and seats). Each
  guest answers `Ready`; the host begins once all accepted and sends `Cancel` to those who began when one declined
  (`game/startOffer.ts`). Every page builds the same plan, with its own fighter as Player 1 (`game/onlinePlan.ts`).
- Controls: `net/remoteInputs.ts` routes each guest seat's frames to that seat's fighter slot; `MatchSession` merges
  them with Player 1's local frames (`framesBySlot`) and lets the CPU drive every other slot.
- Links: `net/linkSet.ts` keeps one connection per seat with its own keep-alive clock and away flag; `peerLink.ts` is
  the thin PeerJS adapter (one shared peer per hosted room, one connection per guest). It takes its options from
  `net/netConfig.ts`, which parses the `VITE_*` signalling and ICE/TURN settings (falling back to PeerJS's defaults
  with a warning on a malformed value), and guards each connect step with a `net/linkFailure.ts` deadline that turns
  silence into `LinkFailure.Unreachable`; `game/linkFailureText.ts` holds the player-facing text for every failure.
  See `docs/online-relay.md`.
- Drops: a guest that leaves or goes silent closes a 1v1 room as before; in 2v2 and Party its seat frees up in the
  lobby, and mid-match its fighter is handed to the CPU while the match goes on. The host leaving ends the room for
  every guest. The host holds the fight while any guest's page is hidden, and tells each guest (`Away`) whenever the
  fight is held for the host or for another guest, so every page shows the banner.
- Rejoin (protocol 8): at the start of a 2v2 or Party the host gives each guest a secret `Ticket`
  (`net/rejoinBook.ts`, pure). A guest whose link drops mid-match is offered Rejoin on the online menu; its new link
  sends `Rejoin` with seat and ticket, and the host gives that seat its fighter back and sends `Resume` with the
  running lineup. A ticket works once, only after its seat dropped, and is void once the room is back in the lobby;
  mid-match the host turns every other newcomer away with `Full`. A 1v1 still ends when either side drops.
- Quick match (`net/quickMatch.ts`, pure): a handful of public PeerJS ids per protocol version act as open 1v1 rooms.
  The searcher joins slot 0, hosts it when nobody holds it, moves on from a full or unreachable one and joins a slot
  another searcher claimed a moment before. The host also closes a guest's half-open connection whose data channel
  never opens in time.
- Flow layout: `game/onlineRoomCore.ts` holds the lobby, offers, matches and drops; `game/onlineFlow.ts` extends it
  with the menu, hosting, joining, quick match and rejoin; `game/onlineConnect.ts` wraps the PeerJS connect calls.

## Accessibility

- Team markers: `core/teamMarkers.ts` gives each side its colour, shape and letter (the single source of team colours
  for the view's floor rings, the HUD and the theme); `core/colourVision.ts` simulates colour-vision deficiencies to
  test the palette's distinctness.
- Motion: `game/motionSetting.ts` (pure) resolves the saved Reduced motion setting against `prefers-reduced-motion`;
  `core/motionEffects.ts` turns it into flash, shake, zoom, slow-motion and knockout-replay strengths, which reach
  `MatchSession` and `MatchView` through `SessionDeps.motion`.
- Menus: `ui/menuNavigator.ts` handles keys and Player 1's gamepad frames for the screen on top, using the pure
  `ui/menuInput.ts` (keys and frames to commands), `ui/focusNav.ts` (spatial and linear focus moves, focus restore)
  and `ui/menuAnnouncement.ts` (what the live region says); `ui/menuFocus.ts` applies them to the DOM and
  `ui/liveRegion.ts` owns the polite live region. Screens get roles, names and pressed states from `ui/screenKit.ts`.
  See `docs/accessibility.md`.
- Audio settings: `game/audioSetting.ts` (pure) reads the saved volumes and Subtitles and keeps the old Sound flag as
  the master mute; `game/audioSettingsFlow.ts` applies them to `GameAudio` and opens `ui/screens/audioScreen.ts`
  from the title or the pause menu. Its sliders come from `ui/sliderControl.ts` (native range inputs stepped by the
  `MenuNavigator` on left and right, with the step rules in `core/rangeStep.ts`).
- Subtitles: `game/callouts.ts` (pure) gives each finisher or signature special swing its banner text and caption;
  `MatchSession` queues captions in `game/subtitleQueue.ts` (pure: duration, de-duplication, at most two) when
  `SessionDeps.subtitles()` is true, and `ui/captionView.ts` draws them above the power bars.

## Offline

- Production builds of the web site (not portal builds) get a service worker. `scripts/sw/serviceWorkerPlugin.ts` (Vite plugin, build only) digests every
  bundle and public file, builds the precache manifest with the pure `scripts/sw/precacheList.ts` (paths plus a
  version hashed from all digests) and bundles `src/offline/serviceWorker.ts` alone as `sw.js` with the manifest
  injected. Names shared by the build, the worker and the page live in `offline/offlinePaths.ts`, which has no imports.
- The worker precaches the list into a versioned cache (`offline/cacheNames.ts`), deletes the game's older caches on
  activate and routes each request with `offline/fetchRoute.ts`: cache first for precached files and faces, network
  first with the cached `index.html` as fallback for pages, and no caching for other methods, other origins and PeerJS.
- `offline/swRegistration.ts` registers it when `offline/registrationGuard.ts` allows (production, secure context,
  supported) and reports a waiting version; `game/updateFlow.ts` runs the `offline/updatePrompt.ts` state machine with
  `GameApp.inMatch` from `main.ts` each frame and shows `ui/updateBanner.ts` only outside match sessions. Reload posts
  skip-waiting to the waiting worker and the page reloads once it takes control.
- Offline, `OnlineFlow` reports `LinkFailure.Offline` (via `failureForConnectivity` and `net/onlineStatus.ts`) on the
  online menu and instead of hosting or joining. See `docs/offline.md`.

## Portal builds

- `PORTAL_TARGET` (web, itch, crazygames, poki; set by `scripts/portal/buildPortal.ts`) picks the build target.
  `scripts/portal/portalPlugin.ts` turns it into the Vite base path (relative on portals), output folder, plugins (the
  service worker only on the web site, the index.html rewrite of `portalHtml.ts` that injects the SDK script; the Bungee
  font is bundled from `@fontsource/bungee` on every target) and the `__PORTAL_TARGET__` and `__PORTAL_SERVICE_WORKER__` defines read by `portal/currentTarget.ts`.
  Those are inlined constants, so each bundle holds only its own SDK adapter and portal bundles no worker code.
- `portal/portalAdapter.ts` is the interface between the game and a portal SDK (init, loading and gameplay events,
  happy time, rewarded ad, mute setting); `crazyGamesAdapter.ts` and `pokiAdapter.ts` are thin wrappers that never
  throw, and `NO_PORTAL` serves the web site and itch.io. `portal/portalLifecycle.ts` (pure) turns loading, in-play
  and ad facts into paired start and stop calls, and `portal/portalSession.ts` applies them; `main.ts` feeds it
  `GameApp.inPlay` (a session with no overlay) every frame.
- Story (`game/storyFlow.ts`) asks after every fight `story/rewardedContinue.ts` (pure) whether to go on, offer the
  run's one rewarded continue (only where `TARGET.rewardedAds`) or end; the ad runs through `PortalSession`, which
  mutes `GameAudio` while it plays. Every local match after the visit's first goes through `game/breakGate.ts`, which
  asks `PortalSession.commercialBreak()` for an ad between matches (spaced at least a minute after any ad) behind the
  control-free ad screen; online, replays and Training never get one. UI hides Online, share buttons and credit links per the target's switches.
- `scripts/portal/buildChecks.ts` and `sizeReport.ts` (pure) check each build's output and size limits, and
  `zipArchive.ts` writes the upload zip. See `docs/portals.md`.

## Faces

Each fighter's face is a public domain or freely licensed photo. `scripts/faces/` downloads the
image named in `faceSources.json`, checks its licence through the Wikimedia Commons API, crops it to a
square, feathers it into an oval and writes `public/faces/<id>.webp` plus `src/roster/credits.json`.
A test fails when a roster fighter has no credit entry or face file.
