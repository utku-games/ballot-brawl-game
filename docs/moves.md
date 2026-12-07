# Moves

This page lists the directional move kits and the signature special mechanics. In the game, Training (on the title
screen) shows the same information for one fighter with the inputs for the active Controls setting, built from the
same data the fight uses (`src/game/training/moveList.ts`). The pause menu of the other modes has a Move list button
too.

## Directional moves

Punch or Kick while moving toward the opponent performs a charge move; while moving away, an evasive move; standing
still (or moving sideways), the plain punch or kick. Each fighter's kit comes from their stats
(`src/fight/moveKits.ts`):

| Kit | Who | Toward + Punch | Away + Punch | Toward + Kick | Away + Kick |
|---|---|---|---|---|---|
| Bruiser | power 4+ (and not slower) | Headbutt | Uppercut | Shoulder charge | Spin kick |
| Acrobat | speed 4+ | Flying punch | Spinning backfist | Bicycle kick | Backflip kick |
| Brawler | toughness 4+ | Flying punch | Uppercut | Dropkick (knocks down) | Spin kick |
| Trickster | everyone else | Flying punch | Spinning backfist | Slide kick (knocks down) | Backflip kick |

## Signature specials

Every fighter also has a named signature special on the Special button (`src/roster/signatureSpecials.ts`), which
recharges for 6 seconds after use. With a full meter the same button fires the Finisher instead. A press made while
the fighter is still busy (in a move or stunned) is remembered for 0.15 seconds (`PRESS_BUFFER_TICKS`) and fires as
soon as the fighter can act, the same as Punch and Kick. Specials use one of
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
