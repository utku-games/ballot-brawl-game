# Look pass 6 review against the references (2026-12-22)

Three blind reviewers scored the four shots in this folder against the owner's references and the arcade art
direction. Scores 1 to 5; 4 is the pass bar. Round 5 was 3/2/2.5/3/2.5/3/5. This was the second and last extra round
the owner allowed after round 4, so the look pass ends here without a pass. No fps was taken (the machine was loaded),
so Performance comes from draw calls and triangles, all inside the phone budget.

| Line | A | B | C | Median |
| --- | --- | --- | --- | --- |
| Composition | 3 | 3 | 3 | 3 |
| Assets | 3 | 3 | 3 | 3 |
| Materials | 2 | 3 | 3 | 3 |
| Lighting | 3 | 3 | 3 | 3 |
| Atmosphere | 3 | 3 | 3 | 3 |
| Character and camera | 3 | 3 | 3 | 3 |
| Performance | 4 | 5 | 4 | 4 |

Assets, Materials and Atmosphere each rose from 2 or 2.5 to 3; every line now sits at 3 or above.

## Findings fixed after scoring

1. On the Trading Floor the MOVERS list screen ran through the P1 portrait and health bar. Each team's HUD block now
   sits on a dark backing plate (`src/ui/hudStyles.ts`), so busy set screens no longer cut through it in any arena.
2. Team B's floor marker was a square outline that read as a different kind of object from team A's ring. Every
   floor ring is now round; the side is coded by breaking the ring into dashes (A solid, B 4, C 3, D 2), so the
   markers still never rely on colour alone (`src/view/bobbleheadParts.ts`, `docs/accessibility.md`).

The trading-exchange and rooftop-team shots in this folder were recaptured after these two fixes; the scores above
were given on the earlier captures.

## Open after round 6

- The crowd is one spectator body repeated; 4 to 6 distinct bodies in utku-models are needed for Assets.
- No painted costume detail (lapels, ties, numbers), authored strike keys, bigger hit recoil or dust puffs.
- The Rooftop parapet is still a box face; set dressing detail (Trading carpet, Chamber plank wear and panels,
  Gallery capitals) is thin.
