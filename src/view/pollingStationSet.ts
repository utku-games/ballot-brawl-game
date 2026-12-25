/**
 * The Polling Station: a school hall on election day, built from the existing kits and plain shapes, in the arcade look.
 * Curtained voting booths stand at both ends of the back and a glowing tally board hangs under election bunting; a
 * two-row stand of spectators (the spectator kit) fills the middle, and the registration desks are the store's desks and chairs.
 * Headless tests and pages without the store get simple box desks instead of the store models.
 */
import * as THREE from 'three';
import { ARENA_HALF_WIDTH } from '../core/arena';
import type { ArenaStyle } from './arenaKinds';
import { BACK_Z, WALL_HEIGHT, box, place, type ArenaMaterials } from './arenaKit';
import { seatsOnBenches, type BenchRow } from './crowdLayout';
import { buildCrowd } from './crowdView';
import { placeStoreProps, storePropsAvailable, type PropPlacement } from './stageProps';

const HALF = 2;
/** Voting booths: their x positions, size and the curtain's drop. */
const BOOTH_XS: readonly number[] = [-11.6, -9.6, 9.6, 11.6];
const BOOTH_W = 1.5;
const BOOTH_H = 2.1;
const BOOTH_D = 0.9;
const BOOTH_Z = BACK_Z + 1.2;
const CURTAIN_DROP = 1.4;
/** The spectator stand behind the booths: two rising rows. */
const STAND_STEP = 0.55;
const STAND_DEPTH = 0.9;
const STAND_ROWS: readonly BenchRow[] = [0, 1].map((r) => ({ top: STAND_STEP * (r + 1), z: BACK_Z + 1.3 - r * STAND_DEPTH }));
const SEAT_SPACING = 0.8;
/** Half the stand's width: it fills the middle of the back, between the booths. */
const STAND_HALF_WIDTH = 7.6;
/** The tally board high on the back wall, and its glowing bars. */
const BOARD_W = 6;
const BOARD_H = 1.6;
const BOARD_Y = WALL_HEIGHT - 2.4;
const TALLY_BARS: readonly number[] = [0.9, 0.55, 0.75, 0.35];
const BAR_W = 0.9;
/** Bunting: flags along the top of the back wall, alternating colours. */
const FLAG_COUNT = 24;
const FLAG_SIZE = 0.45;
const FLAG_Y = WALL_HEIGHT - 1.2;
/** Registration desks at both sides of the floor. */
const STORE_DESK = 'brawl-trading-desk';
const STORE_CHAIR = 'brawl-trading-chair';
const DESK_X = ARENA_HALF_WIDTH + 1.6;
const DESK_Z = -1.5;
const CHAIR_BACK = 0.8;

function addBooths(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): void {
  for (const [i, x] of BOOTH_XS.entries()) {
    place(group, box(BOOTH_W, BOOTH_H, BOOTH_D, m.panel), x, BOOTH_H / HALF, BOOTH_Z).castShadow = true;
    const curtain = m.glow(i % HALF === 0 ? style.accent : style.trim);
    place(group, box(BOOTH_W * 0.8, CURTAIN_DROP, 0.04, curtain), x, BOOTH_H - CURTAIN_DROP / HALF - 0.1, BOOTH_Z + BOOTH_D / HALF + 0.03);
    place(group, box(BOOTH_W + 0.1, 0.08, BOOTH_D + 0.1, m.trim), x, BOOTH_H + 0.04, BOOTH_Z);
  }
}

function addTallyBoard(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): void {
  place(group, box(BOARD_W, BOARD_H, 0.12, m.dark), 0, BOARD_Y, BACK_Z - 0.6);
  const left = -BOARD_W / HALF + 0.9;
  for (const [i, share] of TALLY_BARS.entries()) {
    const h = (BOARD_H - 0.4) * share;
    place(group, box(BAR_W, h, 0.05, m.glow(i % HALF === 0 ? style.trim : style.accent)), left + i * 1.4, BOARD_Y - (BOARD_H - 0.4) / HALF + h / HALF, BACK_Z - 0.52);
  }
}

function addBunting(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): void {
  const span = ARENA_HALF_WIDTH * HALF + 4;
  for (let i = 0; i < FLAG_COUNT; i += 1) {
    const x = -span / HALF + (i + 0.5) * (span / FLAG_COUNT);
    const flag = place(group, box(FLAG_SIZE, FLAG_SIZE, 0.02, m.glow(i % HALF === 0 ? style.accent : style.trim)), x, FLAG_Y, BACK_Z - 0.5);
    flag.rotation.z = Math.PI / 4;
  }
}

function addStand(group: THREE.Group, m: ArenaMaterials): void {
  for (const row of STAND_ROWS) place(group, box(STAND_HALF_WIDTH * HALF + 1, row.top, STAND_DEPTH, m.edge), 0, row.top / HALF, row.z);
  group.add(buildCrowd(seatsOnBenches(STAND_ROWS, STAND_HALF_WIDTH, SEAT_SPACING, [])));
}

function addDesks(group: THREE.Group, m: ArenaMaterials): void {
  if (!storePropsAvailable()) {
    for (const side of [-1, 1]) place(group, box(1.4, 0.75, 0.7, m.panel), side * DESK_X, 0.375, DESK_Z).castShadow = true;
    return;
  }
  const placements: PropPlacement[] = [-1, 1].flatMap((side) => [
    { id: STORE_DESK, x: side * DESK_X, y: 0, z: DESK_Z, turn: -side * Math.PI / HALF },
    { id: STORE_CHAIR, x: side * (DESK_X + CHAIR_BACK), y: 0, z: DESK_Z, turn: side * Math.PI / HALF },
  ]);
  placeStoreProps(group, placements, null);
}

/** Builds the hall's set pieces into the arena group. */
export function buildPollingStationSet(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): void {
  addStand(group, m);
  addBooths(group, style, m);
  addTallyBoard(group, style, m);
  addBunting(group, style, m);
  addDesks(group, m);
}
