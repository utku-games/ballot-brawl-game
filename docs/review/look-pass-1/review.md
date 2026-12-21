# Look pass 1 review against the references (2026-12-22)

Three blind reviewers scored the four shots in this folder against the owner's references and the arcade art
direction. Scores 1 to 5; 4 is the pass bar. The medians are unchanged from the baseline
(`docs/review/baseline-arcade/review.md`).

| Line | A | B | C | Median |
| --- | --- | --- | --- | --- |
| Composition | 2 | 2 | 2 | 2 |
| Assets | 2 | 2 | 2 | 2 |
| Materials | 2 | 2 | 2 | 2 |
| Lighting | 3 | 2 | 2 | 2 |
| Atmosphere | 2 | 2 | 2 | 2 |
| Character and camera | 2 | 2 | 2 | 2 |
| Performance | 3 | 3 | 3 | 3 |

## Shortcomings all three named

1. Peg fighter bodies with stiff, narrow stances.
2. Ink outlines and toon bands too faint; they are lost on dark suits.
3. Rooftop: grey-box props and a bare gradient sky.
4. Trading Floor: untextured desks and a grey grid floor.
5. An identical, static crowd.
6. Clean floors with no wear.
7. Fighters overlapping in 1v1, with stacked head cards.
8. The special callout crossing heads.
9. The HUD short of the arcade spec.
10. No visible fog, grade or hit effects.
11. Phone draw calls over 300 on the Trading Floor and the Rooftop.

## Round 2, agreed by all three, in order

1. Merge each fighter's parts into one mesh, so every fight shot is under the 300 phone draw-call budget.
2. Stage pass on the Rooftop and the Trading Floor: painted far skyline cards in two layers, modelled mid and near
   props (rooftop AC units, water tank, railings, antenna; trading desks with monitors) through the asset pipeline, worn
   floors with markings, fog and grade per the art direction.
3. Fixes: thicker ink (3 to 4 px) with a lighter rim on dark costumes; minimum fighter separation and framing that keep
   head cards apart; callouts in a fixed upper band.
