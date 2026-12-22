# Look pass 4: readability, crowd and HUD (2026-12-22)

Round 4, the last of the review loop, as the three reviewers agreed in `docs/review/look-pass-3/review.md`.
Taken with `npm run review -- --out docs/review/look-pass-4` after `npm run assets:fetch` (utku-assets v0.16.0), with
headless Chromium on the Mac's GPU (Metal) at 1280 by 720.

## What changed

- **Fight readability:**
  - The CPU drifts into its rival's depth lane (fully in a 1v1, partly in team fights), so pairs meet side-on to the
    camera instead of stacked, and keeps 3 m from teammates while approaching (`src/ai/spacing.ts`).
  - A fighting stance between moves (lead fist up, rear fist guarding, feet staggered, leaning in); punches and kicks
    snap past full extension and settle; hits throw the body back with arms flung and the head snapped aside.
  - A 70 ms impact freeze on every landed hit offline; presses made during it are kept.
- **Spectators:** a new store kit, `brawl-spectator-kit` (utku-models, utku-assets v0.16.0): seated and standing
  bodies, calm and cheering, a head with eyes, brows, nose and mouth, short hair, long hair or a hat. Each spectator
  gets a build, height, colours and idle phase from a hash of their seat. The crowd bobs, bounces on hits and jumps on
  a knockout. The Chamber's benches are full, traders stand behind the Trading Floor's desks and onlookers watch the
  Rooftop from the neighbouring roofs. About a dozen instanced draw calls per crowd.
- **HUD:** long mirrored, skewed bars with a lagging damage segment and team-colour frames, square team-bordered
  portraits, names in the display face, gold outlined timer digits over a KO badge that flashes below 20 % health,
  and a segmented power meter in each bottom corner (the rival's is hidden on touch screens). FIGHT!, K.O.! and every
  banner now use the gold `#ffd43a` gradient with the dark `#6a3a10` outline and drop.
- **Hits:** an outlined spark star with impact lines in the hitter's team colour, popped at chest height and pulled
  back toward the hitter so it never covers the defender's face; the glowing flecks around it are small and fast.
- **Stages:**
  - The Rooftop: a painted sunset sky card (`#1a2a5a` to `#e88a5a`, sun glow, cloud streaks) behind lower skyline
    layers with softer rims, and a warm sunset fog.
  - The Grand Gallery: painted landscapes in gold frames, column bases and capitals, a velvet rope on brass stanchions
    and marble busts on plinths at the floor's sides.
  - Indoor arenas: fog now starts at 11 m, so back walls fade; warmer keys over cooler fills in the Chamber and the
    Gallery.
- **Figures:** dark suits lift to a charcoal floor so bands and lapels read; split-leg shorts with a waistband; a long
  robe with a front opening and hem band; head cards 0.92 m instead of 1.1 m.

## Counts

| Camera | Draw calls (round 3) | Triangles (round 3) | Frame rate (indicative) |
| --- | --- | --- | --- |
| `chamber-intro` | 205 (183) | 308 k (230 k) | 81 fps, p95 28 ms (see below) |
| `trading-exchange` | 219 (187) | 213 k (145 k) | 120 fps, p95 9.2 ms |
| `rooftop-team` | 190 (154) | 352 k (305 k) | 120 fps, p95 9.1 ms |
| `lineup-legends` | 265 (191) | 451 k (446 k) | 120 fps, p95 8.9 ms |

- Every shot is inside the phone budget of 300 draw calls and 600 k triangles.
- The machine was shared with another session's Godot job (load average 9 to 12). Repeated runs of `chamber-intro-fps`
  gave 120, 87 and 56 fps, and `trading-exchange-fps` 120 and 101, so the frame rates here are not a clean measure;
  the counts are.

## Compared with round 3, by eye

- The Chamber's benches hold a crowd of individual people with faces, hats and raised fists.
- The Trading Floor's punch reads side-on with a blue spark star at the fist, and traders cheer behind the desks.
- The Rooftop has a sunset sky over its skyline.
- The HUD and FIGHT! read as an arcade fighter's.

Still open:
- The Rooftop 2v2 capture still catches three fighters close together.
- Near-edge props only show in wide shots: the 1v1 camera frames tighter than the floor's edges.
- Floor textures and the Chamber and Trading Floor walls are unchanged.
