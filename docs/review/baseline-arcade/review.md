# Baseline review against the references (2026-12-21)

Three blind reviewers scored the four shots in this folder against the owner's references and the arcade art
direction. Scores 1 to 5; 4 is the pass bar. The game still has its pre-arcade look.

| Line | A | B | C | Median |
| --- | --- | --- | --- | --- |
| Composition | 2 | 2 | 2 | 2 |
| Assets | 2 | 2 | 2 | 2 |
| Materials | 2 | 2 | 2 | 2 |
| Lighting | 2 | 2 | 2 | 2 |
| Atmosphere | 2 | 2 | 2 | 2 |
| Character and camera | 2 | 2 | 2 | 2 |
| Performance | 3 | 3 | 3 | 3 |

## Performance

Triangles are far inside budget (43 k to 149 k against 1.5 M desktop and 600 k phone). Draw calls are the limit:
chamber-intro 264 fits both budgets; trading-exchange 336 and rooftop-team 318 are over the 300 phone budget; the
lineup page is at 598 of 600 desktop. A 4v4 fight with a crowd will go over both unless fighter parts are merged and
the crowd and props instanced.

## Shortcomings all three named

1. Fighter bodies are glossy vinyl with no outline (technique: outline and 2 to 3 band toon shading).
2. The match camera is high and wide; fighters fill a third of the height and floor fills the bottom (technique: 15 to 25 degrees down, 1v1 at half the height, `cameraFraming.ts`).
3. Head cards are flat pasted cut-outs with a ragged edge (technique: white inner border, dark outline, rim, key-side shade).
4. Stiff tube limbs and narrow stances; strikes not extended (animation and costume shapes).
5. Spectators are identical pegs in the chamber and missing elsewhere (missing crowd set, idle offsets, reactions; instanced).
6. Rooftop: grey boxes, checker floor, bare gradient sky (missing props and painted skyline).
7. Floors are clean grids to the frame edges (missing painted, worn floors; contact shade under fighters).
8. HUD lacks the arcade spec: thin bars, no KO badge, no corner meters, hints in the play area (technique).
9. No hit sparks or freeze; fighters overlap; the special callout covers heads (technique and VFX).
10. No painted far layer, fog or grade; the gallery wall is a flat box (assets and technique).

## Next pass, agreed

A drawn-fighter pass: outline and banded toon shading on every figure, bordered and lit head cards, and a lower, tighter
match camera. Pure technique, every shot at once. Merge fighter meshes before adding crowd and props.
