/**
 * The Rooftop's set: the open fighting slab with its safety-yellow edge, a worn concrete surface with a painted helipad,
 * lower neighbouring roofs dressed with rooftop plant from the asset store, a lower terrace behind the slab where a crowd
 * stands at the rail to watch under a festoon of bulbs, lit facades (rooftopDressing.ts) and a painted sunset skyline in
 * three layers. Its plain boxes merge into one mesh per material (boxBatch.ts), which keeps the phone tier in budget.
 * The neighbouring roofs and the terrace sit well away from the slab, so fighters knocked off still fall clear of them.
 * buildRooftopSet adds the pieces to the arena group; nothing here animates.
 */
import * as THREE from 'three';
import { ARENA_HALF_DEPTH, ARENA_HALF_WIDTH } from '../core/arena';
import { ArenaKind, type ArenaStyle } from './arenaKinds';
import { contactShadeScale } from './contactStrength';
import type { ArenaMaterials } from './arenaKit';
import { BoxBatch } from './boxBatch';
import type { WearSpec } from './floorWear';
import type { SkylineSpec } from './skylinePaint';
import { floorWearOverlay, skylineCard, sunsetCard, type SkylineBand } from './stagePaint';
import type { SunsetSpec } from './sunsetPaint';
import { placeStoreProps, type PropPlacement } from './stageProps';
import { standingCrowd, type StandingRow } from './crowdLayout';
import { buildCrowd } from './crowdView';
import { dressRooftop } from './rooftopDressing';

const HALF = 2;
/** Depth of the platform slab and the width of its painted edge line, meters. */
const ROOF_SLAB = 1.6;
const EDGE_LINE = 0.18;
/** Neighbouring roofs: tops below the slab, gap to the slab, reach outwards and the building depth below them. */
const BACK_ROOF_TOP = -5;
const SIDE_ROOF_TOP = -3.5;
const ROOF_GAP = 3.5;
const BACK_ROOF_DEPTH = 16;
const SIDE_ROOF_WIDTH = 14;
const SIDE_ROOF_FRONT = 4;
const BUILDING_DROP = 40;
const PARAPET = 0.45;
/** A parapet wall's thickness; both the front and back edges of a roof carry one. */
const PARAPET_DEPTH = 0.25;
const PARAPET_HALF_DEPTH = PARAPET_DEPTH / 2;
/** The parapet's sunlit cap: height and depth, meters (a little deeper than the wall so its lip shows). */
const CAP_HEIGHT = 0.08;
const CAP_DEPTH = 0.3;
/** A yellow band along each parapet's outer face: its height, thickness and how far up the wall it runs, as a share. */
const BAND_HEIGHT = 0.07;
const BAND_DEPTH = 0.02;
const BAND_RISE = 0.45;
const BACK_FRONT_Z = -ARENA_HALF_DEPTH - ROOF_GAP;
const SIDE_INNER_X = ARENA_HALF_WIDTH + ROOF_GAP;
const ROOF_SPAN_X = SIDE_INNER_X + SIDE_ROOF_WIDTH;

/** Worn concrete on the slab: grime at the edges, skid scuffs, a yellow apron line and a helipad ring and H. */
const SLAB_WEAR: WearSpec = {
  widthM: ARENA_HALF_WIDTH * HALF, depthM: ARENA_HALF_DEPTH * HALF, pxPerM: 64, seed: 41,
  grime: 0x1c1a22, grimeStrength: 0.55, scuffs: 0x101014, paint: 0xffc84a,
  markings: [
    { kind: 'rect', inset: 0.55, width: 0.12 },
    { kind: 'circle', radius: 2.6, width: 0.22 },
    { kind: 'letterH', size: 2.2, width: 0.3 },
  ],
};

/** The nearest layer: dark, close towers with a hot sunset rim and many lit windows, which the haze barely touches. */
const NEAR_SKYLINE: SkylineSpec = {
  width: 1024, height: 256, seed: 29, body: 0x1a1628, rim: 0xe8784a, window: 0xffc86a, litShare: 0.5,
  minHeight: 0.4, maxHeight: 0.74, minWidth: 40, maxWidth: 96, roofShare: 0.6,
};
const NEAR_BAND: SkylineBand = { radius: 34, bottom: -20, top: 14, arc: Math.PI * 1.3, repeats: 3 };

/** The middle layer of the backdrop: dusky violet towers with a warm sunset rim and lit windows. */
const MID_SKYLINE: SkylineSpec = {
  width: 1024, height: 256, seed: 7, body: 0x2c2440, rim: 0x6a3e52, window: 0xffd27a, litShare: 0.42,
  minHeight: 0.25, maxHeight: 0.8, minWidth: 30, maxWidth: 78, roofShare: 0.55,
};
const MID_BAND: SkylineBand = { radius: 50, bottom: -22, top: 4, arc: Math.PI * 1.4, repeats: 3 };

/** The far layer: taller, hazier towers that the sunset fog almost swallows. */
const FAR_SKYLINE: SkylineSpec = {
  width: 1024, height: 256, seed: 19, body: 0x7a5a80, rim: 0x8e6a88, window: 0xffe3a8, litShare: 0.06,
  minHeight: 0.3, maxHeight: 0.95, minWidth: 24, maxWidth: 60, roofShare: 0.3,
};
const FAR_BAND: SkylineBand = { radius: 74, bottom: -16, top: 12, arc: Math.PI * 1.6, repeats: 2 };

/** The painted sunset sky behind both skyline layers (art direction: #1a2a5a to #e88a5a). */
const SUNSET: SunsetSpec = {
  width: 1024, height: 256, seed: 5, top: 0x1a2a5a, horizon: 0xe88a5a, sun: 0xffe2a0, sunX: 0.42, sunY: 0.75, sunRadius: 0.5,
  cloud: 0xffb48a, clouds: 14,
};
/** The sky card spans the slice the match camera sees: the frame's top edge meets it about 4 to 12 m up and the
 * skyline gaps about 4 to 16 m down, so the frame shows the ramp from deep blue overhead to the orange horizon glow. */
const SKY_BAND: SkylineBand = { radius: 96, bottom: -30, top: 14, arc: Math.PI * 1.8, repeats: 1 };

/** Onlookers on the neighbouring roofs either side, watching the fight from below the slab. */
const ONLOOKERS: readonly StandingRow[] = [
  { x0: -SIDE_INNER_X - 4.5, x1: -SIDE_INNER_X - 0.6, y: SIDE_ROOF_TOP, z: 2.4, spacing: 0.8, seed: 3 },
  { x0: SIDE_INNER_X + 0.6, x1: SIDE_INNER_X + 4.5, y: SIDE_ROOF_TOP, z: 2.4, spacing: 0.8, seed: 4 },
  { x0: -SIDE_INNER_X - 4, x1: -SIDE_INNER_X - 0.8, y: SIDE_ROOF_TOP, z: 0.8, spacing: 0.9, seed: 5 },
  { x0: SIDE_INNER_X + 0.8, x1: SIDE_INNER_X + 4, y: SIDE_ROOF_TOP, z: 0.8, spacing: 0.9, seed: 6 },
];

/**
 * The lower terrace behind the slab: its top (below the slab, so the slab's back edge hides its front face from the match
 * camera and only the parapet and the crowd show), front edge, depth and half width, and its row of standing onlookers.
 */
const TERRACE_TOP = -1.2;
const TERRACE_FRONT_Z = -12.5;
const TERRACE_DEPTH = 4;
const TERRACE_HALF_WIDTH = 9;
const TERRACE_CROWD: readonly StandingRow[] = [
  { x0: -TERRACE_HALF_WIDTH + 0.6, x1: TERRACE_HALF_WIDTH - 0.6, y: TERRACE_TOP, z: TERRACE_FRONT_Z - 0.8, spacing: 0.8, seed: 8 },
];

/** Rooftop plant on the neighbouring roofs, facing the fight; railings line the back roof's front edge. */
const RAILING_LENGTH = 4;
const RAILING_COUNT = 7;
/** The side roofs' back corners, which show beside the terrace, get a tank, a vent and an AC unit so they are not bare
 * slabs: their distance in from the roof's inner edge and their depth, meters. */
const SIDE_END_IN = 1.8;
const SIDE_END_OUT = 4.2;
const SIDE_END_Z = BACK_FRONT_Z + 1.2;
function plantPlacements(): PropPlacement[] {
  const back = BACK_ROOF_TOP;
  const side = SIDE_ROOF_TOP;
  const props: PropPlacement[] = [
    { id: 'brawl-roof-tank', x: -7.5, y: back, z: -14, turn: 0.3 },
    { id: 'brawl-roof-ac', x: -2.5, y: back, z: -10.5, turn: 0 },
    { id: 'brawl-roof-ac', x: 1, y: back, z: -11, turn: 0 },
    { id: 'brawl-roof-vent', x: 5, y: back, z: -10, turn: -0.4 },
    { id: 'brawl-roof-mast', x: 9.5, y: back, z: -15, turn: 0 },
    { id: 'brawl-roof-ac', x: -SIDE_INNER_X - 4, y: side, z: -3, turn: Math.PI / HALF },
    { id: 'brawl-roof-vent', x: SIDE_INNER_X + 3, y: side, z: -1, turn: 0.2 },
    { id: 'brawl-roof-tank', x: SIDE_INNER_X + 6, y: side, z: -9, turn: -0.5 },
    { id: 'brawl-roof-mast', x: -SIDE_INNER_X - 7, y: side, z: -11, turn: 0 },
    { id: 'brawl-roof-tank', x: -SIDE_INNER_X - SIDE_END_IN, y: side, z: SIDE_END_Z, turn: -0.4 },
    { id: 'brawl-roof-vent', x: -SIDE_INNER_X - SIDE_END_OUT, y: side, z: SIDE_END_Z, turn: 0.5 },
    { id: 'brawl-roof-ac', x: SIDE_INNER_X + SIDE_END_IN, y: side, z: SIDE_END_Z, turn: 0.3 },
    { id: 'brawl-roof-tank', x: SIDE_INNER_X + SIDE_END_OUT, y: side, z: SIDE_END_Z, turn: 0.6 },
  ];
  for (let i = 0; i < RAILING_COUNT; i += 1) {
    const x = (i - (RAILING_COUNT - 1) / HALF) * RAILING_LENGTH;
    props.push({ id: 'brawl-roof-railing', x, y: back, z: BACK_FRONT_Z - PARAPET, turn: 0 });
  }
  return props;
}

function addSlab(group: THREE.Group, batch: BoxBatch, m: ArenaMaterials): void {
  batch.add(ARENA_HALF_WIDTH * HALF, ROOF_SLAB, ARENA_HALF_DEPTH * HALF, m.floor, 0, -ROOF_SLAB / HALF, 0);
  for (const side of [-1, 1]) {
    batch.add(ARENA_HALF_WIDTH * HALF, 0.02, EDGE_LINE, m.edge, 0, 0.005, side * (ARENA_HALF_DEPTH - EDGE_LINE / HALF));
    batch.add(EDGE_LINE, 0.02, ARENA_HALF_DEPTH * HALF, m.edge, side * (ARENA_HALF_WIDTH - EDGE_LINE / HALF), 0.005, 0);
  }
  group.add(floorWearOverlay(SLAB_WEAR, 0));
}

/** A neighbouring building seen from above: its roof, parapets on its front and back edges, each with a sunlit yellow cap
 * and a yellow band along its outer face, and its walls dropping out of sight. */
function addBuilding(batch: BoxBatch, m: ArenaMaterials, x0: number, x1: number, z0: number, z1: number, top: number): void {
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / HALF;
  const cz = (z0 + z1) / HALF;
  batch.add(w, BUILDING_DROP, d, m.wall, cx, top - BUILDING_DROP / HALF, cz);
  batch.add(w - 0.2, 0.06, d - 0.2, m.accent, cx, top + 0.03, cz);
  for (const [edge, outward] of [[z1 - PARAPET_HALF_DEPTH, 1], [z0 + PARAPET_HALF_DEPTH, -1]] as const) {
    batch.add(w, PARAPET, PARAPET_DEPTH, m.accent, cx, top + PARAPET / HALF, edge);
    batch.add(w, CAP_HEIGHT, CAP_DEPTH, m.trim, cx, top + PARAPET + CAP_HEIGHT / HALF, edge);
    batch.add(w, BAND_HEIGHT, BAND_DEPTH, m.trim, cx, top + PARAPET * BAND_RISE, edge + outward * (PARAPET_HALF_DEPTH + BAND_DEPTH / HALF));
  }
}

/** Adds the Rooftop's set to group. */
export function buildRooftopSet(group: THREE.Group, _style: ArenaStyle, m: ArenaMaterials): void {
  const batch = new BoxBatch();
  addSlab(group, batch, m);
  addBuilding(batch, m, -ROOF_SPAN_X, ROOF_SPAN_X, BACK_FRONT_Z - BACK_ROOF_DEPTH, BACK_FRONT_Z, BACK_ROOF_TOP);
  addBuilding(batch, m, -ROOF_SPAN_X, -SIDE_INNER_X, BACK_FRONT_Z + 0.01, SIDE_ROOF_FRONT, SIDE_ROOF_TOP);
  addBuilding(batch, m, SIDE_INNER_X, ROOF_SPAN_X, BACK_FRONT_Z + 0.01, SIDE_ROOF_FRONT, SIDE_ROOF_TOP);
  group.add(sunsetCard(SUNSET, SKY_BAND), skylineCard(FAR_SKYLINE, FAR_BAND), skylineCard(MID_SKYLINE, MID_BAND), skylineCard(NEAR_SKYLINE, NEAR_BAND));
  addBuilding(batch, m, -TERRACE_HALF_WIDTH, TERRACE_HALF_WIDTH, TERRACE_FRONT_Z - TERRACE_DEPTH, TERRACE_FRONT_Z, TERRACE_TOP);
  batch.flush(group);
  group.add(buildCrowd(standingCrowd([...ONLOOKERS, ...TERRACE_CROWD])));
  placeStoreProps(group, plantPlacements(), null, contactShadeScale(ArenaKind.Rooftop));
  dressRooftop(group, {
    terraceTop: TERRACE_TOP, terraceFrontZ: TERRACE_FRONT_Z, terraceHalfWidth: TERRACE_HALF_WIDTH, parapet: PARAPET,
    sideTop: SIDE_ROOF_TOP, sideInnerX: SIDE_INNER_X, sideBackZ: BACK_FRONT_Z, sideFrontZ: SIDE_ROOF_FRONT,
  }, m);
}
