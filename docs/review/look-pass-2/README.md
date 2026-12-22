# Look pass 2: merged fighters and dressed stages (2026-12-22)

Round 2 of the review loop, in the order the three reviewers agreed (`docs/review/look-pass-1/review.md`).
Taken with `npm run review -- --out docs/review/look-pass-2`, headless Chromium on the Mac's GPU (Metal), 1280 by 720,
after `npm run assets:fetch`.

## What changed

- **Merged fighters:** each fighter's primitive parts become one skinned mesh per toon band setting (costume and skin),
  one bone per existing pivot, with part colours in vertex colours, so the animator drives the same pivots. The
  neck and hats merge per head pivot (`src/view/fighterMerge.ts`).
- **Rooftop:** the 14 grey box buildings are gone. Lower neighbouring roofs (5 m and 3.5 m below, 3.5 m clear of the
  slab so ring-outs still fall free) carry AC units, water tanks, vents, masts and a railing line from the asset store.
  Behind them stands a sunset skyline painted in two layers (mid at 50 m, far at 74 m) that the arena fog fades, and the
  slab has a worn helipad (`src/view/rooftopSet.ts`, `skylinePaint.ts`, `stagePaint.ts`).
- **Trading Floor:** six modelled desks with three monitors each, showing the live candle charts, and office chairs
  from the asset store; a worn floor with a gold apron line and a trading-pit ring.
- **Worn floors:** one painted overlay per floor with edge grime, skid scuffs and chipped painted lines
  (`src/view/floorWear.ts`).
- **Asset pipeline:** the props are an original utku-models catalog batch (`catalog/ballot-brawl-stage.json`, 284 to
  1,692 triangles each, 512 px maps), published in utku-assets v0.11.0 and pinned in `store-assets.json`.
- **Fixes:** ink about 3.5 px (was 2.2), rim light 0.55 (was 0.35) and near-black costumes lifted to an ink floor, so
  dark suits keep their outline and bands; head cards close on screen are nudged apart by up to 0.4 m; special
  callouts sit in a fixed band at 15 % from the top, in a bolder gradient letter.

## Counts

| Camera | Draw calls (round 1) | Triangles (round 1) | Frame rate (indicative) |
| --- | --- | --- | --- |
| `chamber-intro` | 201 (297) | 134 k (134 k) | 120 fps, p95 9.2 ms |
| `trading-exchange` | 216 (323) | 67 k (47 k) | 120 fps, p95 9.2 ms |
| `rooftop-team` | 178 (319) | 118 k (85 k) | 120 fps, p95 9.1 ms |
| `lineup-legends` (dev page) | 239 (599) | 163 k (163 k) | 120 fps, p95 9.1 ms |

Every fight camera is now inside the phone budget of 300 draw calls and 600 k triangles, with the new props and
painted layers included. The props add about 3.2 MB to the download, fetched only when an arena that uses them loads.
The frame rate is capped by the display's 120 Hz refresh on a shared GPU; judge it on a real device.

## Against round 1

- The Rooftop reads as a place: roofs, plant and a lit skyline instead of a gradient and boxes. The sky band above the
  skyline is still the plain gradient.
- Ink and rim now hold on the dark suits in `chamber-intro` and `rooftop-team`.
- Callouts no longer cross heads. In the 2v2 the cards still touch when bodies stand in a line along the camera's
  depth, since the simulation's body spacing was left alone (it drives netplay and replays).
- The checker and grid floors still show under the wear; the grime is subtle at this camera height.

## Still open

Fighter bodies and stances, crowd variety and idles, the HUD to the arcade spec, hit sparks and freeze, a near layer
of props on the Rooftop and painted layers for the other three arenas.
