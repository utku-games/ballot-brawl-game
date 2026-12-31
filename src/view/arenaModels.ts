/**
 * Builds the arena scenery: the fighting floor sized from the shared arena bounds, a border, and themed set pieces
 * behind it (green benches with a seated crowd and a carved Speaker's chair, an exchange floor from tradingFloorSet.ts, a rooftop from rooftopSet.ts, the gallery from gallerySet.ts, or the polling station from pollingStationSet.ts).
 * Surfaces use the engine's material presets named in each arena's style (wood, polished marble, velvet, gold trim), with a procedural floor pattern that the store's painted atlas replaces once loaded (surfaceAtlas.ts); every arena shares one small material set, so it stays cheap on phones.
 * Each arena kind adds its own set pieces through a small builder function.
 */
import * as THREE from 'three';
import { ARENA_HALF_DEPTH, ARENA_HALF_WIDTH } from '../core/arena';
import { arenaHasRingOuts, ArenaKind, ARENA_STYLES, type ArenaStyle } from './arenaKinds';
import { BACK_Z, FLOOR_THICKNESS, WALL_HEIGHT, WALL_WIDTH, arenaMaterials, box, place, type ArenaMaterials } from './arenaKit';
import { addPanelling, addSconces, addSpeakerChair, addWindows } from './arenaDressing';
import { seatsOnBenches, SUIT_COLORS, type BenchRow, type SeatGap } from './crowdLayout';
import { buildCrowd, CROWD_KEY } from './crowdView';
import type { KitCrowd } from './crowdKitView';
import type { FloorFocus } from './crowdMotion';
import { addBenchPanelling } from './benchPanels';
import { buildGallerySet } from './gallerySet';
import { addNearLayer } from './nearLayer';
import { buildPollingStationSet } from './pollingStationSet';
import { finishProps, MappedSurfaces } from './propFinish';
import { buildRooftopSet } from './rooftopSet';
import { mergeStaticMeshes } from './staticMerge';
import { buildTradingFloorSet, type ArenaAnimator } from './tradingFloorSet';
import { DISPOSED_FLAG, OWN_MATERIAL_FLAG, SHARED_FLAG } from './stageProps';
import { BACK_WALL, paintArenaSurfaces } from './surfaceAtlas';

const BORDER = 0.6;
/** The Chamber: bench row height step, depth and front position, seat spacing, and the room's dressing. */
const BENCH_STEP = 0.5;
const BENCH_DEPTH = 0.9;
const BENCH_FRONT = 1.6;
const SEAT_SPACING = 0.75;
const CHAIR_CLEARANCE = 1.3;
const CHAMBER_PANEL_HEIGHT = 2.4;
const CHAMBER_WINDOWS: readonly number[] = [-9, -4.5, 4.5, 9];
const CHAMBER_SCONCES: readonly number[] = [-11.3, -6.8, -2.3, 2.3, 6.8, 11.3];
/** Bench backrests: height above the seat and thickness; the brass rail along each bench front. */
const BACKREST_HEIGHT = 0.45;
const BACKREST_DEPTH = 0.12;
const BENCH_RAIL = 0.05;
/** Pilasters on the Chamber's upper wall, between the windows, and their width. */
const CHAMBER_PILASTERS: readonly number[] = [-11.3, -6.8, -2.3, 2.3, 6.8, 11.3];
const PILASTER_WIDTH = 0.45;
const PILASTER_BOTTOM = CHAMBER_PANEL_HEIGHT;
const PROP_COUNT = 7;
const PROP_SPACING = (ARENA_HALF_WIDTH * 2) / (PROP_COUNT - 1);
/** Width of the Studio's red carpet, meters. */
const CARPET_WIDTH = 2.4;

function buildFloor(group: THREE.Group, m: ArenaMaterials): void {
  place(group, box(ARENA_HALF_WIDTH * 2 + BORDER * 2, FLOOR_THICKNESS, ARENA_HALF_DEPTH * 2 + BORDER * 2, m.edge), 0, -FLOOR_THICKNESS / 2 - 0.01, 0);
  place(group, box(ARENA_HALF_WIDTH * 2, FLOOR_THICKNESS, ARENA_HALF_DEPTH * 2, m.floor), 0, -FLOOR_THICKNESS / 2, 0);
  place(group, box(WALL_WIDTH, 0.2, 30, m.edge), 0, -FLOOR_THICKNESS - 0.1, 0);
  place(group, box(WALL_WIDTH, WALL_HEIGHT, 0.5, m.wall), 0, WALL_HEIGHT / 2 - FLOOR_THICKNESS, BACK_Z - 1).name = BACK_WALL;
  place(group, box(WALL_WIDTH, 0.3, 0.6, m.trim), 0, WALL_HEIGHT - 1, BACK_Z - 0.8);
}

/** The Chamber's three bench rows: seat height grows and each row sits further back. */
const BENCH_ROWS: readonly BenchRow[] = [0, 1, 2].map((row) => ({ top: BENCH_STEP * (row + 1), z: BACK_Z + BENCH_FRONT - row * BENCH_DEPTH }));
/** The Speaker's chair stands in the back row at the centre, so no one sits there. */
const CHAIR_GAP: SeatGap = { row: 2, x0: -CHAIR_CLEARANCE, x1: CHAIR_CLEARANCE };

function buildParliament(group: THREE.Group, _style: ArenaStyle, m: ArenaMaterials): ArenaAnimator | null {
  addPanelling(group, m, CHAMBER_PANEL_HEIGHT);
  addWindows(group, m, CHAMBER_WINDOWS);
  addSconces(group, m, CHAMBER_SCONCES);
  const benchWidth = ARENA_HALF_WIDTH * 2 + 2;
  for (const row of BENCH_ROWS) {
    place(group, box(benchWidth, row.top, BENCH_DEPTH, m.accent), 0, row.top / 2, row.z);
    place(group, box(benchWidth, BACKREST_HEIGHT, BACKREST_DEPTH, m.panel), 0, row.top + BACKREST_HEIGHT / 2, row.z - BENCH_DEPTH / 2 + BACKREST_DEPTH / 2);
    place(group, box(benchWidth, BENCH_RAIL, BENCH_RAIL, m.trim), 0, row.top - BENCH_RAIL, row.z + BENCH_DEPTH / 2);
  }
  addBenchPanelling(group, BENCH_ROWS, benchWidth, BENCH_DEPTH, m.accent);
  const pilasterHeight = WALL_HEIGHT - 1 - PILASTER_BOTTOM;
  for (const x of CHAMBER_PILASTERS) {
    place(group, box(PILASTER_WIDTH, pilasterHeight, 0.18, m.edge), x, PILASTER_BOTTOM + pilasterHeight / 2 - FLOOR_THICKNESS, BACK_Z - 0.7);
  }
  addSpeakerChair(group, m, 0, BACK_Z - 0.2);
  group.add(buildCrowd(seatsOnBenches(BENCH_ROWS, ARENA_HALF_WIDTH, SEAT_SPACING, [CHAIR_GAP], SUIT_COLORS)));
  place(group, box(1.2, 0.9, 0.6, m.trim), -ARENA_HALF_WIDTH - 1.5, 0.45, 0);
  place(group, box(1.2, 0.9, 0.6, m.trim), ARENA_HALF_WIDTH + 1.5, 0.45, 0);
  return null;
}

function buildTradingFloor(group: THREE.Group, _style: ArenaStyle, m: ArenaMaterials): ArenaAnimator {
  return buildTradingFloorSet(group, m);
}

function buildMuseum(group: THREE.Group, _style: ArenaStyle, m: ArenaMaterials): ArenaAnimator | null {
  buildGallerySet(group, m);
  return null;
}

/** A talk-show set: a red carpet down the middle, glowing backdrop panels and stage lights on stands. */
function buildStudio(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): ArenaAnimator | null {
  place(group, box(CARPET_WIDTH, 0.02, ARENA_HALF_DEPTH * 2, m.accent), 0, 0.005, 0);
  for (let i = 0; i < PROP_COUNT; i += 1) {
    const x = -ARENA_HALF_WIDTH + i * PROP_SPACING;
    place(group, box(1.5, 2.4, 0.1, m.glow(i % 2 === 0 ? style.trim : style.wall)), x, 2.6, BACK_Z - 0.6);
  }
  for (const side of [-1, 1]) {
    place(group, box(0.12, 3, 0.12, m.dark), side * (ARENA_HALF_WIDTH + 1.4), 1.5, -2);
    place(group, box(0.7, 0.5, 0.5, m.glow(style.trim)), side * (ARENA_HALF_WIDTH + 1.4), 3.1, -2);
  }
  return null;
}

/** An open platform with neighbouring roofs below and a painted skyline (rooftopSet.ts), and no walls. */
function buildRooftop(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): ArenaAnimator | null {
  buildRooftopSet(group, style, m);
  return null;
}

/** A school hall on election day (pollingStationSet.ts). */
function buildPollingStation(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): ArenaAnimator | null {
  buildPollingStationSet(group, style, m);
  return null;
}

const BUILDERS: Readonly<Record<ArenaKind, (group: THREE.Group, style: ArenaStyle, m: ArenaMaterials) => ArenaAnimator | null>> = {
  [ArenaKind.Parliament]: buildParliament,
  [ArenaKind.TradingFloor]: buildTradingFloor,
  [ArenaKind.Museum]: buildMuseum,
  [ArenaKind.Studio]: buildStudio,
  [ArenaKind.Rooftop]: buildRooftop,
  [ArenaKind.PollingStation]: buildPollingStation,
};

/** A built arena: its scenery, the per-frame animation of its moving set pieces and crowd, and the crowd's reactions. */
export interface ArenaScene {
  readonly group: THREE.Group;
  /** Moves the set pieces and crowd to `time`; the crowd watches the fight at `focus` (null: nothing to watch). */
  animate(time: number, focus: Readonly<FloorFocus> | null): void;
  /** Excites the crowd: about 0.3 for a hit, 1 for a knockout. */
  excite(amount: number): void;
}

/** The kit crowds drawn in the arena right now (a crowd swaps to the kit when it loads). */
function kitCrowds(crowdGroups: readonly THREE.Object3D[]): KitCrowd[] {
  return crowdGroups.map((g) => g.userData[CROWD_KEY] as KitCrowd | undefined).filter((c): c is KitCrowd => c !== undefined);
}

const STILL: ArenaAnimator = () => undefined;

export function buildArena(kind: ArenaKind): ArenaScene {
  const group = new THREE.Group();
  const style = ARENA_STYLES[kind];
  const materials = arenaMaterials(style);
  if (!arenaHasRingOuts(kind)) buildFloor(group, materials);
  const animateSet = BUILDERS[kind](group, style, materials) ?? STILL;
  addNearLayer(group, kind, materials);
  paintArenaSurfaces(group, materials, style, kind);
  finishProps(group, new Set([materials.floor, materials.wall]), MappedSurfaces.Skip);
  if (animateSet === STILL) mergeStaticMeshes(group);
  const crowdGroups: THREE.Object3D[] = [];
  group.traverse((o) => { if (o.name === CROWD_KEY) crowdGroups.push(o); });
  return {
    group,
    animate: (time, focus) => {
      animateSet(time);
      for (const crowd of kitCrowds(crowdGroups)) crowd.animate(time, focus);
    },
    excite: (amount) => { for (const crowd of kitCrowds(crowdGroups)) crowd.excite(amount); },
  };
}

/**
 * Frees the arena's geometries, its materials and their textures (floor pattern and screen pictures), each once.
 * Store props share their geometry and materials with the store library, so only the materials the arena made for them go.
 */
export function disposeArena(group: THREE.Group): void {
  group.userData[DISPOSED_FLAG] = true;
  const materials = new Set<THREE.Material>();
  const visit = (o: THREE.Object3D, shared: boolean): void => {
    const inStore = shared || o.userData[SHARED_FLAG] === true;
    if (o instanceof THREE.Mesh) {
      const material = o.material as THREE.Material;
      if (o instanceof THREE.BatchedMesh) o.dispose();
      else if (!inStore) o.geometry.dispose();
      if (!inStore || material.userData[OWN_MATERIAL_FLAG] === true) materials.add(material);
    }
    for (const child of o.children) visit(child, inStore);
  };
  visit(group, false);
  for (const material of materials) {
    (material as THREE.MeshStandardMaterial).map?.dispose();
    (material as THREE.MeshStandardMaterial).emissiveMap?.dispose();
    material.dispose();
  }
}
