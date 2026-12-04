# Ballot Brawl

An unofficial, slapstick parody brawler for phone and desktop browsers. Bobblehead caricatures of
politicians, tycoons and historical legends fight in teams of up to four, with punches, kicks, a
defend that blocks all damage, and a power meter that unlocks a big finishing hit.

Ballot Brawl is satire. It is not affiliated with, endorsed by or meant to represent the views of
anyone depicted. There is no gore: knocked-out fighters just fall over.

## Status

Playable: Story and Brawl modes, 57 fighters with their own body types and costumes, four arenas. See
[ROADMAP.md](ROADMAP.md).

## Modes

- **Rivalry Battles**: famous one-on-one feuds (Edison vs Tesla, Trump vs Xi, Musk vs Zuckerberg, Ronaldo vs
  Messi and more) and a Special Edition of joke matchups (Shehbaz Sharif vs a goat, David Cameron vs a pig,
  Erdoğan vs a camel, Keir Starmer vs Larry the cat, Warren Buffett vs a bull, Gordon Ramsay vs a chicken). Pick a side and a CPU difficulty; some rivalries add a twist such as a blackout, turbo speed
  or heavy hits. Won rivalries are marked as settled.
- **Daily Challenge**: one fight a day, the same for everyone (fighter, opponents, arena and twist), scored and
  shareable, with your best of the day saved.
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

## Online (beta)

Online play connects up to four browsers directly (WebRTC through [PeerJS](https://peerjs.com) and its free public
signalling server; no game server of our own) for a 1v1, a 2v2 or a Party, with CPU fighters in any free slots.
One player hosts a room and shares the code or the invite link, the others join; everyone picks a fighter and the
host picks the mode and arena. The host's page runs the fight and streams every
tick to the guests, which send their controls back, so guests feel the network delay and the host does not.
A few strict networks (some offices and mobile carriers) block direct connections; a TURN relay fixes that (see
[docs/online-relay.md](docs/online-relay.md)).

## Sharing

On phones the first tap goes full screen where the browser allows it; on iPhone, add the game to the home screen
(Share, Add to Home Screen) to play it full screen.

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

Punch or Kick while moving toward the opponent performs a charge move; while moving away, an evasive move; standing
still (or moving sideways), the plain punch or kick. Each fighter's kit comes from their stats
(`src/fight/moveKits.ts`):

| Kit | Who | Toward + Punch | Away + Punch | Toward + Kick | Away + Kick |
|---|---|---|---|---|---|
| Bruiser | power 4+ (and not slower) | Headbutt | Uppercut | Shoulder charge | Spin kick |
| Acrobat | speed 4+ | Flying punch | Spinning backfist | Bicycle kick | Backflip kick |
| Brawler | toughness 4+ | Flying punch | Uppercut | Dropkick (knocks down) | Spin kick |
| Trickster | everyone else | Flying punch | Spinning backfist | Slide kick (knocks down) | Backflip kick |

Every fighter also has a named signature special on the Special button (`src/roster/signatureSpecials.ts`), which
recharges for 6 seconds after use. With a full meter the same button fires the Finisher instead. Specials use one of
seven mechanics (`src/fight/specialLibrary.ts`):

| Mechanic | How it plays | For example |
|---|---|---|
| Bite | Quick, close, drains a lot of guard | Cleopatra's Asp Strike, the Chicken's Peck Attack |
| Bullrush | Long charge that knocks down | Boris Johnson's Rugby Tackle |
| Leap slam | Leaps in and lands hitting all around, knocks down | Elon Musk's Rocket Landing |
| Tornado | Spins, hitting everyone nearby several times | Nikola Tesla's Tesla Coil |
| Counter | A stance: an attack landing on it is turned back on the attacker | Keanu Reeves's Bullet Dodge |
| Shockwave | Pushes everyone nearby far back | Winston Churchill's We Shall Fight |
| Grab | Goes through a block and throws | Gordon Ramsay's Idiot Sandwich |

## Setup

Requires Node 22 or newer and read access to the private engine repository.

```bash
npm install
npm run dev        # http://localhost:5175, also reachable from a phone on the same network
npm test
npm run build
```

## Costumes

Each roster entry has a `kit`: build, outfit, neckwear, headwear and hand prop, chosen from the catalogue in
`src/roster/lookTypes.ts`. Pure modules in `src/view` (`buildShapes`, `outfitParts`, `neckwearParts`,
`headwearParts`, `propParts`) turn a kit into simple 3D shapes; `outfitMeshes.ts` builds them on the fighter.
Looks are visual only and never change the fight.

With `npm run dev` running, `http://localhost:5175/lineup.html?category=legends&half=0&pose=idle` shows six fighters
of a category side by side (`half` 0 or 1, `pose` idle, punch, ko, gesture or finisher) to check costumes, gestures
and finisher poses. The page is never part of
the production build.

## Deploy

The site is static. `npm run deploy:preview` builds locally and uploads `dist/` to Vercel (run
`npx vercel login` once); `npm run deploy` publishes to production.

## Images and licence

Code is MIT licensed (see [LICENSE](LICENSE)). Face images in `public/faces/` are **not** covered by
the MIT licence. Each is a derivative (background removed, cropped, resized, outlined) of a public domain or freely
licensed photo on Wikimedia Commons, and keeps that photo's licence (images from CC BY-SA sources are
shared under the same CC BY-SA licence). Author, licence and source of every image are listed in
`src/roster/credits.json` and on the in-game credits screen.

To change a face, edit `scripts/faces/faceSources.json` (a Commons file name and an optional crop) and
run `npm run faces`. Add `-- --analyze` on macOS to lift the subject from the background and find the face, eyes
and mouth with the Vision framework (stored in `faceSources.json`, so later runs work anywhere). Non-free
licences are rejected by the script.
