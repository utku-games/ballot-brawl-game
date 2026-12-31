/**
 * The Polling Station: a school hall on election day, built from the existing kits and plain shapes, in the arcade look.
 * Curtained voting booths in painted plywood stand at both ends of the back and a chalkboard tally board with glowing
 * bars hangs under election bunting (both painted in hallPaint.ts); a tight two-row stand of spectators (the spectator
 * kit) fills the back between the booths, and the registration desks are the store's desks and chairs.
 * Headless tests and pages without the store get simple box desks instead of the store models.
 */
import * as THREE from 'three';
import { ARENA_HALF_WIDTH } from '../core/arena';
import { ArenaKind, type ArenaStyle } from './arenaKinds';
import { contactShadeScale } from './contactStrength';
import { BACK_Z, box, place, type ArenaMaterials } from './arenaKit';
import { seatsOnBenches, VOTER_COLORS, type BenchRow } from './crowdLayout';
import { buildCrowd } from './crowdView';
import { paintCurtain, paintVoteSign, type CurtainSpec, type SignSpec } from './boothPaint';
import { paintBoothPanel, paintTallyBoard, type PanelSpec } from './hallPaint';
import { placeStoreProps, storePropsAvailable, type PropPlacement } from './stageProps';
import { paintedPicture } from './stagePaint';

const HALF = 2;
/** Voting booths: their x positions, size and the curtain's drop. */
const BOOTH_XS: readonly number[] = [-8.7, -7.05, 7.05, 8.7];
const BOOTH_W = 1.5;
const BOOTH_H = 2.1;
const BOOTH_D = 0.9;
const BOOTH_Z = BACK_Z + 1.2;
const CURTAIN_DROP = 1.4;
/** The spectator stand behind the booths: two rising rows. */
const STAND_STEP = 0.55;
const STAND_DEPTH = 0.9;
const STAND_ROWS: readonly BenchRow[] = [0, 1].map((r) => ({ top: STAND_STEP * (r + 1), z: BACK_Z + 1.3 - r * STAND_DEPTH }));
const SEAT_SPACING = 0.62;
/** Half the stand's width: it fills the back right up to the inner booths, and the bench overhang past its last seat. */
const STAND_HALF_WIDTH = 6.1;
const STAND_OVERHANG = 0.1;
/** The tally board on the back wall, just above the crowd's heads and low enough to stay clear of the timer and KO badge, and its glowing bars. */
const BOARD_W = 5.4;
const BOARD_H = 1.05;
const BOARD_Y = 2.8;
const TALLY_BARS: readonly number[] = [0.9, 0.55, 0.75, 0.35];
const BAR_W = 0.8;
/** Space between the bars' left edges, meters. */
const BAR_STEP = 1.25;
/** Room between the bars and the board's top and bottom edges together, meters. */
const BAR_MARGIN = 0.35;
/** Painted pictures: booth plywood and chalkboard, their sizes in pixels and their colours. */
const BOOTH_PAINT: PanelSpec = { width: 64, height: 96, seed: 3, base: 0x9a6a3e, frame: 0x5a3a20 };
const BOARD_PAINT: PanelSpec = { width: 160, height: 32, seed: 5, base: 0x24342c, frame: 0x6a4626 };
/** Curtains drawn as toon folds, and the printed VOTE board on top of each booth's front: size and paint. */
const CURTAIN_PAINT: Omit<CurtainSpec, 'color'> = { width: 64, height: 64, folds: 5 };
const CURTAIN_GLOW = 0.45;
const SIGN_W = 1.3;
const SIGN_H = 0.34;
const SIGN_PAINT: Omit<SignSpec, 'ink'> = { width: 104, height: 28, frame: 0x2a2030 };
/** Bunting: flags along the back wall either side of the tally board, alternating colours. */
const FLAG_COUNT = 24;
const FLAG_SIZE = 0.45;
const FLAG_Y = 3.15;
/** Flags stop this far short of the tally board's sides, so none hangs over it. */
const FLAG_CLEARANCE = 0.3;
/** Registration desks at both sides of the floor. */
const STORE_DESK = 'brawl-trading-desk';
const STORE_CHAIR = 'brawl-trading-chair';
const DESK_X = ARENA_HALF_WIDTH + 1.6;
const DESK_Z = -1.5;
const CHAIR_BACK = 0.8;

/** Cloth painted as drawn folds, lit a little from within so the booth colours stay as punchy as the bunting. */
function curtainMaterial(color: number): THREE.MeshStandardMaterial {
  const material = paintedPicture(paintCurtain({ ...CURTAIN_PAINT, color }), CURTAIN_PAINT.width, CURTAIN_PAINT.height);
  material.emissive.setHex(0xffffff);
  material.emissiveMap = material.map;
  material.emissiveIntensity = CURTAIN_GLOW;
  return material;
}

function addBooths(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): void {
  const plywood = paintedPicture(paintBoothPanel(BOOTH_PAINT), BOOTH_PAINT.width, BOOTH_PAINT.height);
  const curtains = [curtainMaterial(style.accent), curtainMaterial(style.trim)];
  const sign = paintedPicture(paintVoteSign({ ...SIGN_PAINT, ink: style.trim }), SIGN_PAINT.width, SIGN_PAINT.height);
  for (const [i, x] of BOOTH_XS.entries()) {
    place(group, box(BOOTH_W, BOOTH_H, BOOTH_D, plywood), x, BOOTH_H / HALF, BOOTH_Z).castShadow = true;
    place(group, box(BOOTH_W * 0.8, CURTAIN_DROP, 0.04, curtains[i % HALF]), x, BOOTH_H - CURTAIN_DROP / HALF - 0.1, BOOTH_Z + BOOTH_D / HALF + 0.03);
    place(group, box(BOOTH_W + 0.1, 0.08, BOOTH_D + 0.1, m.trim), x, BOOTH_H + 0.04, BOOTH_Z);
    place(group, box(SIGN_W, SIGN_H, 0.04, sign), x, BOOTH_H + 0.08 + SIGN_H / HALF, BOOTH_Z + BOOTH_D / HALF - 0.04);
  }
}

function addTallyBoard(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): void {
  const chalkboard = paintedPicture(paintTallyBoard(BOARD_PAINT), BOARD_PAINT.width, BOARD_PAINT.height);
  place(group, box(BOARD_W, BOARD_H, 0.12, chalkboard), 0, BOARD_Y, BACK_Z - 0.6);
  const left = (-(TALLY_BARS.length - 1) * BAR_STEP) / HALF;
  const room = BOARD_H - BAR_MARGIN;
  for (const [i, share] of TALLY_BARS.entries()) {
    const h = room * share;
    place(group, box(BAR_W, h, 0.05, m.glow(i % HALF === 0 ? style.trim : style.accent)), left + i * BAR_STEP, BOARD_Y - room / HALF + h / HALF, BACK_Z - 0.52);
  }
}

function addBunting(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): void {
  const span = ARENA_HALF_WIDTH * HALF + 4;
  for (let i = 0; i < FLAG_COUNT; i += 1) {
    const x = -span / HALF + (i + 0.5) * (span / FLAG_COUNT);
    if (Math.abs(x) < BOARD_W / HALF + FLAG_CLEARANCE) continue;
    const flag = place(group, box(FLAG_SIZE, FLAG_SIZE, 0.02, m.glow(i % HALF === 0 ? style.accent : style.trim)), x, FLAG_Y, BACK_Z - 0.5);
    flag.rotation.z = Math.PI / 4;
  }
}

function addStand(group: THREE.Group, m: ArenaMaterials): void {
  for (const row of STAND_ROWS) place(group, box((STAND_HALF_WIDTH + STAND_OVERHANG) * HALF, row.top, STAND_DEPTH, m.edge), 0, row.top / HALF, row.z);
  group.add(buildCrowd(seatsOnBenches(STAND_ROWS, STAND_HALF_WIDTH, SEAT_SPACING, [], VOTER_COLORS)));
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
  placeStoreProps(group, placements, null, contactShadeScale(ArenaKind.PollingStation));
}

/** Builds the hall's set pieces into the arena group. */
export function buildPollingStationSet(group: THREE.Group, style: ArenaStyle, m: ArenaMaterials): void {
  addStand(group, m);
  addBooths(group, style, m);
  addTallyBoard(group, style, m);
  addBunting(group, style, m);
  addDesks(group, m);
}
