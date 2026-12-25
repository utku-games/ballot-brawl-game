/**
 * The near layer of the walled arenas: low pieces at the floor's front edge, a little either side of centre, that sit in
 * the bottom of the match camera's view without reaching the fighters' heads (art direction: near layer).
 * The Chamber gets despatch boxes, the Trading Floor low desks with a glowing screen, the Gallery marble plinths with a
 * gold urn, the Studio floor lights and the Polling Station ballot boxes; the open Rooftop has no front edge to dress.
 * addNearLayer adds them to the arena group in the arena's shared materials; nothing here animates.
 */
import * as THREE from 'three';
import { ARENA_HALF_DEPTH } from '../core/arena';
import { ArenaKind } from './arenaKinds';
import { box, place, type ArenaMaterials } from './arenaKit';

/** Where the pieces stand: either side of centre, and just past the floor's front edge (the fighting floor stays clear). */
export const NEAR_X = 3.2;
export const NEAR_Z = ARENA_HALF_DEPTH + 0.5;
/** Tallest a near piece may be, meters: well under a fighter's shoulders. */
export const NEAR_MAX_HEIGHT = 1.1;
const HALF = 2;
const SIDES: readonly number[] = [-1, 1];
const SCREEN_GREEN = 0x30d07a;
const STUDIO_LIGHT = 0xffc84a;
const URN_SEGMENTS = 14;

type Piece = (group: THREE.Group, m: ArenaMaterials, x: number) => void;

/** The Chamber's despatch box: a dark wood box with a brass-bound top and a red leather pad. */
const despatchBox: Piece = (group, m, x) => {
  place(group, box(1.3, 0.75, 0.7, m.panel), x, 0.375, NEAR_Z).castShadow = true;
  place(group, box(1.36, 0.06, 0.76, m.trim), x, 0.78, NEAR_Z);
  place(group, box(0.8, 0.12, 0.45, m.accent), x, 0.87, NEAR_Z);
};

/** A low trader's desk edge with a screen glowing ticker green toward the fight. */
const lowDesk: Piece = (group, m, x) => {
  place(group, box(1.6, 0.7, 0.6, m.dark), x, 0.35, NEAR_Z).castShadow = true;
  place(group, box(1.64, 0.05, 0.66, m.trim), x, 0.72, NEAR_Z);
  place(group, box(0.7, 0.22, 0.04, m.glow(SCREEN_GREEN)), x, 0.86, NEAR_Z - 0.2);
};

/** A marble plinth carrying a gold urn. */
const plinthUrn: Piece = (group, m, x) => {
  place(group, box(0.7, 0.6, 0.7, m.accent), x, 0.3, NEAR_Z).castShadow = true;
  place(group, box(0.78, 0.06, 0.78, m.trim), x, 0.63, NEAR_Z);
  const urn = new THREE.Mesh(new THREE.SphereGeometry(0.16, URN_SEGMENTS, URN_SEGMENTS / HALF), m.trim);
  urn.scale.set(1, 1.3, 1);
  urn.position.set(x, 0.66 + 0.2, NEAR_Z);
  urn.castShadow = true;
  group.add(urn);
};

/** A studio floor light: a dark can on a low stand, its lens glowing gold toward the stage. */
const floorLight: Piece = (group, m, x) => {
  place(group, box(0.5, 0.35, 0.5, m.dark), x, 0.175, NEAR_Z);
  place(group, box(0.42, 0.42, 0.06, m.glow(STUDIO_LIGHT)), x, 0.55, NEAR_Z - 0.2).rotation.x = -0.4;
};

/** A ballot box: a dark box on a low table with a red slot lid. */
const ballotBox: Piece = (group, m, x) => {
  place(group, box(1.2, 0.5, 0.6, m.panel), x, 0.25, NEAR_Z).castShadow = true;
  place(group, box(0.55, 0.45, 0.45, m.dark), x, 0.725, NEAR_Z);
  place(group, box(0.6, 0.05, 0.5, m.accent), x, 0.975, NEAR_Z);
};

const PIECES: Readonly<Record<ArenaKind, Piece | null>> = {
  [ArenaKind.Parliament]: despatchBox,
  [ArenaKind.TradingFloor]: lowDesk,
  [ArenaKind.Museum]: plinthUrn,
  [ArenaKind.Studio]: floorLight,
  [ArenaKind.Rooftop]: null,
  [ArenaKind.PollingStation]: ballotBox,
};

/** Adds the arena's near-layer pieces either side of centre at the floor's front edge. */
export function addNearLayer(group: THREE.Group, kind: ArenaKind, m: ArenaMaterials): void {
  const piece = PIECES[kind];
  if (!piece) return;
  for (const side of SIDES) piece(group, m, side * NEAR_X);
}
