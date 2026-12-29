# Ballot Brawl

An unofficial, slapstick parody brawler for phone and desktop browsers. Bobblehead caricatures of
politicians, tycoons and historical legends fight in teams of up to four, with punches, kicks, a
defend that blocks all damage, and a power meter that unlocks a big finishing hit.

Ballot Brawl is satire. It is not affiliated with, endorsed by or meant to represent the views of
anyone depicted. There is no gore: knocked-out fighters just fall over.

## Status

Playable: Story, Rivalry Battles, Daily Challenge, Ranked, Training, Brawl, Party and Online, 60 fighters with their
own body types and costumes, six arenas. See
[ROADMAP.md](ROADMAP.md).

The game draws with the classic three.js WebGL renderer. Add `?renderer=webgpu` to the address to try WebGPURenderer
on WebGPU, or `?renderer=fallback` for its WebGL2 backend. See [docs/webgpu-port.md](docs/webgpu-port.md).
On desktop the classic renderer draws the `ultra` look (sharper shadows, 8x MSAA, glossier floors, a richer grade);
phones and WebGPURenderer keep the `classic` look, which `?look=classic` also selects (`?look=ultra` forces ultra).

## Modes

- **Rivalry Battles**: famous one-on-one feuds (Edison vs Tesla, Trump vs Xi, Musk vs Zuckerberg, Ronaldo vs
  Messi and more) and a Special Edition of joke matchups (Shehbaz Sharif vs a goat, David Cameron vs a pig,
  Erdoğan vs a camel, Keir Starmer vs Larry the cat, Warren Buffett vs a bull, Gordon Ramsay vs a chicken). Pick a side and a CPU difficulty; some rivalries add a twist such as a blackout, turbo speed
  or heavy hits. Won rivalries are marked as settled.
- **Training**: pick a fighter and practise on a dummy that never goes down (it can stand, block, walk or fight back);
  the pause menu opens the fighter's move list with the inputs for your controls, fills the power meter for the
  finisher and shows combo damage. Each fighter has six **combo trials** on the Training bar, from chaining two hits
  to landing its own kit move, signature special and finisher; cleared trials are saved, and **Next combo trial** on
  the pause menu skips ahead.
- **Daily Challenge**: one fight a day, the same for everyone (fighter, opponents, arena and twist), scored and
  shareable, with your best of the day saved.
- **Ranked**: a ladder of one-on-one fights against the CPU, from Bronze through Silver, Gold, Platinum and Diamond to
  Champion. A win earns rank points (more on a winning streak), a loss costs some but never drops you out of your
  tier, and the CPU gets tougher as you climb. Each UTC month is a season: when it ends, your best tier becomes a
  season reward title kept on the ladder and Trophies screens, and half your points carry over. Everything is kept on
  your device; there are no accounts or servers.
- **Party**: a free-for-all for three or four fighters, each on their own side; the last one standing wins. Every
  slot can be Player 1, Player 2 or CPU, with items and hazards and any arena (The Rooftop adds ring-outs).
- **Brawl**: 1v1 up to 4v4, every slot set to Player 1, Player 2 or CPU. Pick The Rooftop arena for ring-outs:
  it has no walls, and a hard hit near the edge knocks a fighter off the platform. Items and hazards (on by default) drop
  briefcases, gavels and money bags to pick up and throw with Punch, and send cartoon anvils down where a red ring
  marks the floor. Brawl also lists the Specials: a goat,
  a pig, a camel, Larry the cat, a bull and a chicken.
- **Story**: choose Politicians, Tycoons, Legends or Celebrities, pick a fighter and beat 10 opponents in a row,
  ending with the boss (Churchill, Rockefeller, Napoleon or Schwarzenegger). Each fight is harder than the last; you
  have three lives: the third lost fight ends the run and shows your score. Beat the boss and you saved the world, and that boss becomes playable in Brawl and Party. The Trophies
  screen tracks leagues won, rivalries settled and bosses unlocked. The score comes from the damage you take
  across the run (plus stage clears and perfect fights), with an S to D rank and a saved best score.

## Online

Online play connects up to four browsers directly (WebRTC through [PeerJS](https://peerjs.com) and its free public
signalling server; no game server of our own) for a 1v1, a 2v2 or a Party, with CPU fighters in any free slots.
One player hosts a room and shares the code or the invite link, the others join; everyone picks a fighter and the
host picks the mode and arena. **Quick match** finds a 1v1 opponent in a public room without sharing a code.
If your connection drops during a 2v2 or Party, the CPU plays your fighter and the online menu offers
**Rejoin the fight**, which puts you back on your fighter while the match is still running. The host's page runs the fight and streams every
tick to the guests, which send their controls back, so guests feel the network delay and the host does not.
A few strict networks (some offices and mobile carriers) block direct connections; a TURN relay fixes that (see
[docs/online-relay.md](docs/online-relay.md)).

## Sharing

On phones the first tap goes full screen where the browser allows it; on iPhone, add the game to the home screen
(Share, Add to Home Screen) to play it full screen.
After one online visit the game also starts offline, except online play (see [docs/offline.md](docs/offline.md)).

Every result screen has a Share button: on phones it opens the share sheet with a result card image, and on desktops
it copies the message and link and saves the card image. Links can open a fight directly:
`?rivalry=currents` opens The War of the Currents side picker, and `?duel=goat~pig` opens a one-on-one Brawl setup
with those two fighters (bosses cannot be linked, so they stay unlocked only through Story).

- **Share replay**: local fights are recorded, and the replay link plays the whole fight back for a friend.

## Fighting

- **Punch** is quick, **Kick** is slower with more reach and knockback.
- **Defend** (hold) takes no damage at all, but blocked hits drain your guard; an empty guard breaks
  and leaves you dizzy.
- Dealing, taking and blocking hits fills the **power meter**. When it is full, **Finisher** unleashes the
  fighter's signature move (no gore, just a big hit), in one of four styles:
  - **Smash**: a heavy close hit in a wide arc.
  - **Rush**: a dash that ploughs through everyone in its path.
  - **Throw**: a themed projectile (an apple, a rocket, a burger, a lightning bolt...) that hits the first enemy it
    reaches; defending blocks it.
  - **Quake**: a ground slam that hits every enemy close by, even behind you.
- **Taunt** shows off your fighter's personal gesture. Finish it without being hit and you earn a chunk of power;
  get hit and you earn nothing. The same gesture plays in the match intro and when your team wins.
- Big knockouts (finishers and anvils) send the loser flying, and the final knockout of every match is replayed in
  slow motion (press an attack button to skip).
- In team fights, **Swap** jumps to your next teammate; if your fighter is knocked out you switch
  automatically.

## Controls

| Action | Keyboard P1 | Keyboard P2 | Gamepad | Touch |
|---|---|---|---|---|
| Move | WASD | Arrows | Left stick / D-pad | Left thumb joystick |
| Punch | J | , | X | Punch button |
| Kick | K | . | A | Kick button |
| Defend (hold) | L | / | RB | Defend button |
| Special (Finisher when the meter is full) | I | Right Shift | Y | Special button (reads FINISH when full) |
| Taunt | H | ; | B | Taunt button |
| Swap teammate | U | ' | LB | Swap button |

The title screen's **Controls** button picks Auto, Touch, Keyboard or Gamepad (saved). Auto shows the on-screen buttons
on phones and a small key legend on desktop, and follows whichever device was used last (a tap anywhere brings the
buttons back); Keyboard and Gamepad hide the on-screen buttons and show that device's legend (both players' keys in a local two-player match); Touch always shows them.

The keys above are the defaults. **Keys** on the title screen remaps every keyboard action of both players (saved);
a key already in use swaps with it, and Esc, P, Enter, Space and Tab stay for pausing and the menus. **Input display**
(off by default) lists Player 1's recent inputs at the left edge during fights, which helps with combos in Training.

On phones, **Touch: Left-handed** on the title screen mirrors the touch controls (joystick on the right, buttons on
the left). Fight buttons buzz briefly on phones that can vibrate, the screen stays awake during a match where the
browser supports it, and holding the phone upright shows a hint to turn it sideways.

Punch or Kick while moving toward the opponent performs a charge move, and while moving away an evasive one; each
fighter's kit of these moves comes from their stats. Every fighter also has a named signature special on the Special
button (one of seven mechanics), which recharges after use. A Punch, Kick or Special pressed just before your
current move ends still counts: the game remembers it for 0.15 seconds. **Training** shows any fighter's full move list with the
inputs for your controls; [docs/moves.md](docs/moves.md) has the kit and mechanic tables.

Menus work with keyboard, gamepad and screen readers; see [docs/accessibility.md](docs/accessibility.md).
The title's **Audio** button sets music and effects volumes and turns on subtitles for special and finisher call-outs.

## Setup

Requires Node 22.18 or newer and read access to the private engine repository.

```bash
npm install
npm run assets:fetch   # stage props, the fighter kit and the spectator kit from utku-assets at the tag in store-assets.json (needs ../utku-assets)
npm run dev        # http://localhost:5175, also reachable from a phone on the same network
npm test
npm run build
```

CI, coverage floors and the engine bump procedure: [docs/development.md](docs/development.md).

## Arenas

The target look, palette, budgets and review cameras are in [docs/art-direction.md](docs/art-direction.md).

`npm run review -- --out <folder>` takes the nine review cameras headless (screenshots plus `metrics.json` with frame
rate, draw calls and triangles); run `npx playwright-core install chromium` once first.

The Chamber (parliament benches with a seated crowd), The Trading Floor (an exchange board with a candlestick chart,
a scrolling ticker, trading desks with traders behind them, a gold bull and a bronze bear, and paper slips on the
floor), The Grand Gallery (paintings, a rope line and busts, in `gallerySet.ts` and `galleryPaint.ts`),
The Studio and The Rooftop (no walls, ring-outs). Arenas are view only: the floor size and rules are the same in all
of them except The Rooftop's ring-outs. The scenery lives in `src/view/arenaModels.ts`; The Trading Floor's set is
in `tradingFloorSet.ts`, its statues in `marketStatues.ts`, its fake market numbers in `marketData.ts` (pure,
deterministic) and its screens in `marketTextures.ts` (canvas). The Rooftop's set is in `rooftopSet.ts`: lower
neighbouring roofs with rooftop plant and onlookers, a helipad, a painted sunset sky (`sunsetPaint.ts`) and a skyline in
two layers (`skylinePaint.ts`). The Polling Station (`pollingStationSet.ts`) is a school hall on election day built
from the existing kits: the spectator kit in a two-row stand, the store's desks and chairs as registration desks, the
surface atlas's tiled floor and brick wall, and plain-shape voting booths, a tally board, bunting and ballot boxes.
Worn floors with painted lines come from `floorWear.ts`.

The modelled props (rooftop AC units, water tanks, vents, masts and railings; trading desks and chairs) come from the
studio asset store, utku-assets, pinned by tag in `store-assets.json`. `npm run assets:fetch` copies them into
`public/utku_assets/` (ignored by git) from a local clone at `../utku-assets` or `UTKU_ASSETS_DIR`; without them the
Trading Floor falls back to simple desks and the Rooftop shows its roofs and skyline only. The fighters' sculpted bodies
come from the same store (`brawl-fighter-kit`); without it they fall back to primitive bodies. Crowds are built from
`brawl-spectator-kit` (`spectatorKit.ts`, `crowdKitView.ts`, with looks from `spectatorLooks.ts` and motion from
`crowdMotion.ts`, and one of ten bodies per seat from `spectatorBodies.ts`): people in jackets, shirts and trousers,
shaded more softly than the fighters and without their ink outline; without the kit they fall back to the capsule crowd.
Floors and back walls take a painted tile from `brawl-surface-atlas` once it loads (`surfaceTiles.ts`, `surfaceAtlas.ts`);
without it the floors keep their procedural patterns and the walls their plain colour.

## Costumes

Each roster entry has a `kit`: build, outfit, neckwear, headwear and hand prop, chosen from the catalogue in
`src/roster/lookTypes.ts`. Pure modules in `src/view` (`buildShapes`, `outfitParts`, `neckwearParts`,
`headwearParts`, `propParts`) turn a kit into simple 3D shapes; `outfitMeshes.ts` builds them on the fighter.
Bodies are sculpted pieces from the store's fighter kit: `kitPlan.ts` picks the pieces for an outfit, colours their
paint roles and stretches them to the build, `fighterKit.ts` loads the kit and `kitBody.ts` hangs the pieces on the rig.
`fighterMerge.ts` merges every part into one skinned mesh and `inkHull.ts` adds its outline.
Looks are visual only and never change the fight.

With `npm run dev` running, `http://localhost:5175/lineup.html?category=legends&half=0&pose=idle` shows six fighters
of a category side by side (`half` 0 or 1, `pose` idle, punch, ko, gesture or finisher) to check costumes, gestures
and finisher poses. The page is never part of
the production build.

## Deploy

The site is static. `npm run deploy:preview` builds locally and uploads `dist/` to Vercel (run
`npx vercel login` once); `npm run deploy` publishes to production.
Zips for itch.io, CrazyGames and Poki come from `npm run build:<portal>` (see [docs/portals.md](docs/portals.md)).
An unsigned offline desktop app comes from `npm run build:desktop` (Electron; see [docs/desktop.md](docs/desktop.md)).
The itch.io page text, cover and screenshots are in [docs/store/](docs/store/itch.md).

## Images and licence

Code is MIT licensed (see [LICENSE](LICENSE)). Face images in `public/faces/` are **not** covered by
the MIT licence. Each is a derivative (background removed, cropped, resized, outlined) of a public domain or freely
licensed photo on Wikimedia Commons, and keeps that photo's licence (images from CC BY-SA sources are
shared under the same CC BY-SA licence). Author, licence and source of every image are listed in
`src/roster/credits.json` and on the in-game credits screen.

The Bungee title font (by David Jonathan Ross) is bundled from `@fontsource/bungee` under the SIL Open Font
Licence 1.1.

To change a face, edit `scripts/faces/faceSources.json` (a Commons file name and an optional crop) and
run `npm run faces`. Add `-- --analyze` on macOS to lift the subject from the background and find the face, eyes
and mouth with the Vision framework (stored in `faceSources.json`, so later runs work anywhere). Non-free
licences are rejected by the script.
