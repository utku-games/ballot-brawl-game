# Look pass 5: crowd, floors, atmosphere and team spread (2026-12-22)

Round 5, the first of the two extra rounds after `docs/review/look-pass-4/review.md` (medians 3/3/3/3/2/3/5).
Taken with `npm run review -- --out docs/review/look-pass-5 --shots chamber-intro,trading-exchange,rooftop-team,lineup-legends`
after `npm run assets:fetch` (utku-assets v0.16.0, unchanged), with headless Chromium on the Mac's GPU (Metal) at 1280
by 720. No kit changed, so nothing was published to utku-assets.

## What changed

- **Crowd:** every spectator carries the fighters' ink outline (an instanced back-face hull per crowd layer, sharing
  the layer's instance matrices); builds range 0.78 to 1.28 and heights 0.86 to 1.16; each spectator turns up to
  0.5 rad toward a neighbour or the fight. The Rooftop has a lower terrace behind the slab with a row of onlookers at
  its rail, in view of the team camera.
- **Near layer:** despatch boxes, low desks with a ticker screen, plinths with gold urns and floor lights stand just
  past each walled arena's front edge (`src/view/nearLayer.ts`), under 1.1 m.
- **Floors and walls:** stained concrete slabs under the Rooftop's helipad paint, veined marble flags in the Gallery
  and scuffed carpet tiles on the Trading Floor, from tileable value noise (`src/view/floorPatterns.ts`). The
  Chamber's benches have backrests and brass rails and its upper wall has pilasters. The Gallery's red void is an
  ivory attic with recessed panels, a coffered ceiling with gold beams and a skylight, and a hang of six frame sizes.
- **Skyline:** each tower has its own tone, a stepped, spired, domed or flat crown, and lifts toward the haze at its
  base.
- **Atmosphere:** fog from 8 m to 34 m (14 m to 72 m on the Rooftop) in a haze lighter than the walls; vignette 0.42.
- **Team fight:** each fighter holds its own depth lane (front or back, the same order on both sides), the team camera
  keeps at least a 4.5 m spread along the fight axis and its pitch is 0.35 rad (about 20 degrees).
- **Stars:** head cards draw after the impact stars, so a star never covers a face. Star colour was already the
  hitter's team colour; round 4's blue stars were Team A hits.
- **Figures:** crisper fighter bands (shadow 0.52), white kits held at a luminance ceiling of 0.62 so their lit and
  shade bands both show; the key legend sits between the power meters and fades after 7 s.
- **Lineup:** lower, closer camera and alternating fighting and signature stances, turned in toward the centre.

## Counts

| Camera | Draw calls (round 4) | Triangles (round 4) |
| --- | --- | --- |
| `chamber-intro` | 252 (205) | 442 k (308 k) |
| `trading-exchange` | 246 (219) | 267 k (213 k) |
| `rooftop-team` | 228 (190) | 494 k (352 k) |
| `lineup-legends` | 285 (265) | 452 k (451 k) |

- Every shot is inside the phone budget of 300 draw calls and 600 k triangles.
- The crowd outline adds the crowd's triangles once more; that is most of the triangle growth. A first Rooftop
  terrace with two rows reached 616 k and was cut to one row.
- The Gallery's beams and attic panels are merged meshes; unmerged, the lineup reached 319 draw calls.
- No frame rates: the machine was busy (load average 15 to 22, a Godot job and Blender running), so the fps variants
  were not taken.

## Compared with round 4, by eye

- The Chamber's crowd reads as drawn people with outlines, in more builds; benches have backs and the upper wall has
  pilasters. The fog lifts the back wall slightly.
- The Trading Floor reads on carpet tiles, and the key legend no longer sits over the fighters' feet.
- The Rooftop: a crowd watches from the terrace, the floor is stained concrete under the helipad, the skyline has
  varied towers, and the two pairs sit in separate depth lanes.
- The Gallery has a ceiling and attic instead of the red void, veined marble and varied frames.

Still open:
- The near-layer pieces stand off the fighting floor (a test keeps it clear), so the tight 1v1 camera, whose frame
  bottom meets the floor about 1.5 m in front of the fighters, still crops them; they show only in wider framings.
- The terrace's dark front face shows as a band behind the Rooftop slab.
- Lineup stances differ only a little at idle, and the marble floor still fills the lower third of the lineup frame.
