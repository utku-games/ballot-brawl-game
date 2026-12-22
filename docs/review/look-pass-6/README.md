# Look pass 6 (2026-12-22)

The second and last extra round after look pass 5 ([review](../look-pass-5/review.md)). These shots were captured
headless at 1280x720 with the store pinned at utku-assets v0.16.0. No fps was taken because the machine was loaded
(load average about 27).

## What changed

- **Team camera:** team fights now set each pair to its own side along the fight axis (`TEAM_PAIR_SHIFT`, 2 m). The depth
  lanes are tighter (`TEAM_LANE_HALF` drops from 1.8 to 1.1). The front pair no longer hides the back pair. The frame
  margin drops from 1.6 to 1.2 and the team minimum spread from 4.5 to 3.5, at a pitch of 0.35 rad (20 degrees). The
  fighters now fill about 45% of the frame height, up from about 25%.
- **Lineup:** the line is tighter and staggered, and the camera moves from 5.6 m to 3.3 m with a lower look point.
  The figures fill about 55% of the frame height. The light border round the head cards is the sticker border that
  the art direction asks for. It sits inside the plum ink outline, which now reads at this size.
- **Floor markers:** each fighter has a soft blob shadow, a disc whose vertex alpha fades out from the centre. The
  team ring is thinner and lighter. The player marker is now a small flat arrowhead on the floor on the camera side of
  the fighter, which pulses gently. It replaces the spinning cone above the head.
- **Dark suits:** the ink floor rises from linear 0.09 to 0.125 (about #636363), so suit bands and lapels read. Crowd
  colours are lifted to a floor of 0.16, so a dark-suited crowd reads as people. The fighters keep the widest range.
- **Stance:** the fight stance is wider, with the legs at 0.44 and -0.38 instead of 0.32 and -0.26. The lean drops from
  0.14 to 0.08, so fighters stand less hunched.
- **Sets:** indoor fog now ends at 24 m instead of 34 m, so back walls recede. The Rooftop haze runs from 18 m to 110 m,
  so the sunset sky reads. The near skyline has more lit windows, and the Gallery paintings are 20% larger.
- **Decision:** the fighting floor stays clear of props. Near-edge props are required in wide and team framings only
  (see `docs/art-direction.md`).

## Counts (budget: 300 draw calls, 600 k triangles)

Trading-exchange and rooftop-team were recaptured with the software renderer after the review fixes ([review](review.md)).

| Shot | Draw calls | Triangles | Round 5 |
| --- | --- | --- | --- |
| chamber-intro | 255 | 442 k | 252 / 442 k |
| trading-exchange | 254 | 268 k | 246 / 267 k |
| rooftop-team | 220 | 493 k | 228 / 494 k |
| lineup-legends | 291 | 452 k | 285 / 452 k |

## Own look against round 5

- The Rooftop team shot is the clearest gain: the fighters are about twice as large and the pairs are spread
  diagonally. The empty lower half is gone, and Gates still overlaps Tesla's hip in one frame.
- The lineup reads as a group portrait instead of six small figures on a floor.
- The yellow triangle is gone from the crowd.
- The Chamber suits read slightly lighter.

## Not done in this round

- The crowd is still the single spectator kit body. Building 4 to 6 distinct bodies in utku-models and publishing them
  to utku-assets was not started. The Rooftop's second tier waits on it.
- Painted costume detail (lapels, ties, numbers) was not added, and neither were authored squash-and-stretch strike
  keys, a bigger hit recoil or dust puffs.
- The Rooftop parapet is still a box face. Trading carpet tiles, Chamber plank wear and moulded panels, and a Gallery
  coffered ceiling with capitals were not added.
