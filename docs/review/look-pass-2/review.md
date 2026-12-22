# Look pass 2 review against the references (2026-12-22)

Three blind reviewers scored the four shots in this folder against the owner's references and the arcade art
direction. Scores 1 to 5; 4 is the pass bar. Only Performance moved (round 1: 2/2/2/2/2/2/3); the Rooftop is the only
stage near the bar.

| Line | A | B | C | Median |
| --- | --- | --- | --- | --- |
| Composition | 2 | 2 | 3 | 2 |
| Assets | 2 | 2 | 2 | 2 |
| Materials | 2 | 2 | 2 | 2 |
| Lighting | 2 | 2 | 3 | 2 |
| Atmosphere | 2 | 2 | 2 | 2 |
| Character and camera | 2 | 2 | 2 | 2 |
| Performance | 5 | 5 | 5 | 5 |

## Shortcomings all three named

1. Capsule and peg fighter bodies read as toys.
2. A glossy vinyl sheen and a thin, uneven outline remain.
3. 1v1 fighters fill 30 to 40% of the screen height, with empty floor below them.
4. An identical capsule crowd.
5. Clean floors.
6. No near-layer props.
7. The HUD is short of the spec.
8. No FIGHT! callout at 1.2 s, and no hit sparks after 10 punches in the captures.
9. Clinch overlap on the Trading Floor.
10. Head cards float off the neck.
11. Stray paper cards hang mid-air on the Trading Floor.

## Round 3, agreed by all three: the fighter pass

1. Sculpted stylized fighter bodies per build or archetype (suit, sports kit, coat, toga), with modelled hands and boots
   and costume detail as flat shapes, about 8 k triangles each, one or two meshes per fighter, built through the asset
   pipeline (utku-models catalog batch, published to utku-assets, pinned).
2. One toon ramp of 2 to 3 bands with no specular on all fighters, and a thick, even inverted-hull outline.
3. Head cards seated on a neck socket, with shading away from the key light.
4. A lower 1v1 camera (15 to 20 degrees), closer, so fighters fill about half the screen height side-on; team framing
   widens to keep figures apart.
5. Find out why the captures show no intro callout and no hit sparks: fix them if they do not render, else capture on a
   hit frame. Anchor or animate the floating paper.
