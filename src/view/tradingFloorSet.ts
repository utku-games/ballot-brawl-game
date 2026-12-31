/**
 * The Trading Floor's set: a big exchange board with a candlestick chart, a scrolling LED ticker across the back wall,
 * two side boards with ticker lists, a row of modelled trading desks with monitors and chairs from the asset store
 * (simple boxes where the store cannot load), a worn floor with painted lines, gold bull and bronze bear statues
 * beside the floor, and paper slips lying scattered on the floor around its edge (none hang in the air), merged into
 * one mesh so they cost a single draw call.
 * Everything stands outside the fighting floor except the falling slips, which are small, thin and never collide.
 * buildTradingFloorSet adds the pieces to the arena group and returns the per-frame animation (ticker and slips).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSurfaceMaterial } from '@utku/engine';
import { ARENA_HALF_DEPTH, ARENA_HALF_WIDTH } from '../core/arena';
import { BACK_Z, WALL_WIDTH, box, place, type ArenaMaterials } from './arenaKit';
import { candleSeries, tickerEntries } from './marketData';
import { aspectOf, boardTexture, listTexture, monitorTexture, tickerTexture } from './marketTextures';
import { addBear, addBull } from './marketStatues';
import type { WearSpec } from './floorWear';
import { floorWearOverlay } from './stagePaint';
import { placeStoreProps, storePropsAvailable, swapMaterial, type PropPlacement } from './stageProps';
import { standingCrowd, type StandingRow } from './crowdLayout';
import { buildCrowd } from './crowdView';
import { buildDeskTops } from './deskTops';
import { ArenaKind } from './arenaKinds';
import { contactShadeScale } from './contactStrength';

const HALF = 2;
/** Front face of the back wall (the wall box is 0.5 m deep, centred 1 m behind BACK_Z). */
const WALL_FACE_Z = BACK_Z - 0.75;
const SCREEN_DEPTH = 0.06;
const FRAME = 0.12;
/** Seeds of the different boards, so none repeats another. */
const BOARD_SEED = 1;
const TICKER_SEED = 2;
const LEFT_LIST_SEED = 3;
const RIGHT_LIST_SEED = 4;
const MONITOR_SEED_BASE = 10;
/** The main board: height and centre, in meters; its width follows the texture's aspect. */
const BOARD_HEIGHT = 2.6;
const BOARD_Y = 3.55;
const BOARD_CANDLES = 36;
const BOARD_TEXT = { title: 'BALLOT EXCHANGE', symbol: 'BRWL', value: '4,210.55', changePercent: 3.2 } as const;
/** Side boards: height, centre and distance from the middle. */
const LIST_HEIGHT = 2.6;
const LIST_Y = 3.4;
const LIST_X = 10.2;
/** The ticker band: height, centre and scroll speed in texture widths per second. */
const TICKER_HEIGHT = 0.5;
const TICKER_Y = 1.75;
const TICKER_SPEED = 0.025;
/** Trading desks along the back, between the floor and the wall. */
const DESK_XS: readonly number[] = [-6.6, -2.2, 2.2, 6.6];
const DESK_WIDTH = 3.4;
const DESK_DEPTH = 0.8;
const DESK_HEIGHT = 0.78;
const DESK_Z = BACK_Z + 1.1;
const MONITOR_WIDTH = 0.72;
const MONITOR_HEIGHT = 0.45;
const MONITOR_OFFSETS: readonly number[] = [-0.9, 0, 0.9];
const MONITOR_CANDLES = 20;
const CHAIR_Z = DESK_Z + 0.75;
const CHAIR_COLOR = 0x1a1d24;
/** Traders standing behind the desks, watching the fight over their monitors. */
const TRADERS: StandingRow = { x0: -10.5, x1: 10.5, y: 0, z: BACK_Z + 0.55, spacing: 0.85, seed: 2 };
/** Store models for the desks and chairs, the material their screens use, and where the six desks stand. */
const STORE_DESK = 'brawl-trading-desk';
const STORE_CHAIR = 'brawl-trading-chair';
const SCREEN_MATERIAL = 'screen';
const STORE_DESK_XS: readonly number[] = [-11, -6.6, -2.2, 2.2, 6.6, 11];
/** Chairs sit a little off the desk's middle and slightly turned, as if just pushed back. */
const CHAIR_OFFSET_X = 0.35;
const CHAIR_TURN = 0.35;
/** The exchange floor's wear: grime toward the edges, skid scuffs, a gold apron line and a green trading-pit ring. */
const EXCHANGE_WEAR: WearSpec = {
  widthM: ARENA_HALF_WIDTH * HALF, depthM: ARENA_HALF_DEPTH * HALF, pxPerM: 64, seed: 23,
  grime: 0x07080c, grimeStrength: 0.45, scuffs: 0x000000, paint: 0xe8b23a,
  markings: [{ kind: 'rect', inset: 0.45, width: 0.1 }, { kind: 'circle', radius: 2.2, width: 0.12 }],
};
/** Statues stand beside the floor, a little back from its middle, facing the fight. */
const STATUE_X = ARENA_HALF_WIDTH + 2.2;
const STATUE_Z = -1.6;
/** Paper slips lying around the floor's edge. */
const SLIP_WIDTH = 0.2;
const SLIP_HEIGHT = 0.27;
const SLIP_COLOR = 0xf2efe4;
/** Every slip lies on the floor: slips drifting through the air read as cards hanging mid-air in a still frame. */
const LYING_SLIPS = 40;
/** Name of the merged mesh holding every lying slip. */
export const LYING_SLIPS_NAME = 'lying_slips';

/** Raised when the lying slips cannot be merged into one geometry. */
export class SlipMergeError extends Error {
  constructor() {
    super('the trading floor could not merge its lying paper slips');
    this.name = 'SlipMergeError';
  }
}
const LYING_HEIGHT = 0.012;
/** Lying slips sit in a band from LYING_MIN_OUT to LYING_MIN_OUT + LYING_BAND meters outside the floor's edge. */
const LYING_MIN_OUT = 0.15;
const LYING_BAND = 1.2;
const FLOOR_SIDES = 4;
/** The golden ratio's fractional part: successive multiples spread evenly round the edge. */
const GOLDEN_FRACTION = 0.618034;

/** Moves the set's animated parts to time (seconds). */
export type ArenaAnimator = (time: number) => void;

/** A material that shows texture as a self-lit screen (black base, no reflections), like arenaKit's glow screens. */
function screenMaterial(texture: THREE.Texture): THREE.MeshStandardMaterial {
  const m = createSurfaceMaterial('glow', { color: 0xffffff, emissiveIntensity: 1, roughness: 1, envMapIntensity: 0 });
  m.color.setHex(0x000000);
  m.emissive.setHex(0xffffff);
  m.emissiveMap = texture;
  return m;
}

/** A framed screen of the given height showing texture on the back wall; returns its width. */
function wallScreen(group: THREE.Group, m: ArenaMaterials, texture: THREE.CanvasTexture, x: number, y: number, height: number): number {
  const width = height * aspectOf(texture);
  place(group, box(width + FRAME * HALF, height + FRAME * HALF, SCREEN_DEPTH, m.dark), x, y, WALL_FACE_Z + SCREEN_DEPTH / HALF);
  place(group, box(width, height, SCREEN_DEPTH, screenMaterial(texture)), x, y, WALL_FACE_Z + SCREEN_DEPTH * 1.5);
  return width;
}

function addBoards(group: THREE.Group, m: ArenaMaterials): void {
  wallScreen(group, m, boardTexture(BOARD_TEXT, candleSeries(BOARD_SEED, BOARD_CANDLES)), 0, BOARD_Y, BOARD_HEIGHT);
  wallScreen(group, m, listTexture('MOVERS', tickerEntries(LEFT_LIST_SEED)), -LIST_X, LIST_Y, LIST_HEIGHT);
  wallScreen(group, m, listTexture('LOSERS', tickerEntries(RIGHT_LIST_SEED)), LIST_X, LIST_Y, LIST_HEIGHT);
}

/** The LED band along the whole wall; returns its texture so the animation can scroll it. */
function addTicker(group: THREE.Group, m: ArenaMaterials): THREE.CanvasTexture {
  const texture = tickerTexture(tickerEntries(TICKER_SEED));
  texture.repeat.x = WALL_WIDTH / (TICKER_HEIGHT * aspectOf(texture));
  place(group, box(WALL_WIDTH, TICKER_HEIGHT + FRAME, SCREEN_DEPTH, m.dark), 0, TICKER_Y, WALL_FACE_Z + SCREEN_DEPTH / HALF);
  place(group, box(WALL_WIDTH, TICKER_HEIGHT, SCREEN_DEPTH, screenMaterial(texture)), 0, TICKER_Y, WALL_FACE_Z + SCREEN_DEPTH * 1.5);
  return texture;
}

/** One desk: a top on two side panels, three monitors on stands facing the room, and a chair in front. */
function addDesk(group: THREE.Group, m: ArenaMaterials, x: number, seed: number, chair: THREE.Material): void {
  place(group, box(DESK_WIDTH, 0.06, DESK_DEPTH, m.edge), x, DESK_HEIGHT, DESK_Z);
  for (const side of [-1, 1]) place(group, box(0.06, DESK_HEIGHT, DESK_DEPTH, m.edge), x + side * (DESK_WIDTH / HALF - 0.03), DESK_HEIGHT / HALF, DESK_Z);
  MONITOR_OFFSETS.forEach((dx, i) => {
    const y = DESK_HEIGHT + 0.12 + MONITOR_HEIGHT / HALF;
    place(group, box(0.05, 0.14, 0.05, m.dark), x + dx, DESK_HEIGHT + 0.07, DESK_Z - 0.15);
    place(group, box(MONITOR_WIDTH + 0.04, MONITOR_HEIGHT + 0.04, 0.05, m.dark), x + dx, y, DESK_Z - 0.15);
    const screen = screenMaterial(monitorTexture(candleSeries(seed + i, MONITOR_CANDLES)));
    place(group, box(MONITOR_WIDTH, MONITOR_HEIGHT, 0.01, screen), x + dx, y, DESK_Z - 0.12);
  });
  place(group, box(0.55, 0.08, 0.5, chair), x, 0.5, CHAIR_Z);
  place(group, box(0.55, 0.6, 0.07, chair), x, 0.82, CHAIR_Z + 0.24);
  place(group, box(0.07, 0.46, 0.07, m.dark), x, 0.23, CHAIR_Z);
}

/** A point out meters outside the floor's edge, at fraction u (0 to 1) of the way round its four sides. */
function aroundFloor(u: number, out: number): { x: number; z: number } {
  const side = Math.floor(u * FLOOR_SIDES) % FLOOR_SIDES;
  const along = (u * FLOOR_SIDES - side) * HALF - 1;
  const w = ARENA_HALF_WIDTH + out;
  const d = ARENA_HALF_DEPTH + out;
  if (side === 0) return { x: along * w, z: d };
  if (side === 1) return { x: along * w, z: -d };
  return { x: side === HALF ? -w : w, z: along * d };
}

/** Slips lying flat in a band around the floor's edge, spread by the golden ratio so they never clump; all of them are
 * one merged mesh, so the forty slips cost one draw call. */
function addLyingSlips(group: THREE.Group, slip: THREE.BufferGeometry, paper: THREE.Material): void {
  const placer = new THREE.Object3D();
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < LYING_SLIPS; i += 1) {
    const u = (i * GOLDEN_FRACTION) % 1;
    const { x, z } = aroundFloor(u, LYING_MIN_OUT + (((i * 7) % LYING_SLIPS) / LYING_SLIPS) * LYING_BAND);
    placer.rotation.set(-Math.PI / HALF, 0, u * Math.PI * HALF * LYING_SLIPS);
    placer.position.set(x, LYING_HEIGHT, z);
    placer.updateMatrix();
    parts.push(slip.clone().applyMatrix4(placer.matrix));
  }
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  slip.dispose();
  if (!merged) throw new SlipMergeError();
  const mesh = new THREE.Mesh(merged, paper);
  mesh.name = LYING_SLIPS_NAME;
  mesh.receiveShadow = true;
  group.add(mesh);
}

/** Modelled desks and chairs from the asset store; each desk's three screens show one of its own charts. */
function addStoreDesks(group: THREE.Group): void {
  const placements: PropPlacement[] = STORE_DESK_XS.flatMap((x) => [
    { id: STORE_DESK, x, y: 0, z: DESK_Z, turn: 0 },
    { id: STORE_CHAIR, x: x + CHAIR_OFFSET_X, y: 0, z: CHAIR_Z, turn: Math.PI + CHAIR_TURN },
  ]);
  placeStoreProps(group, placements, (id, root, index) => {
    if (id !== STORE_DESK) return;
    swapMaterial(root, SCREEN_MATERIAL, screenMaterial(monitorTexture(candleSeries(MONITOR_SEED_BASE + index, MONITOR_CANDLES))));
  }, contactShadeScale(ArenaKind.TradingFloor));
  group.add(buildDeskTops(STORE_DESK_XS, DESK_Z));
}

/** Adds the Trading Floor's set to group and returns its animation. */
export function buildTradingFloorSet(group: THREE.Group, m: ArenaMaterials): ArenaAnimator {
  addBoards(group, m);
  const ticker = addTicker(group, m);
  group.add(floorWearOverlay(EXCHANGE_WEAR, 0));
  if (storePropsAvailable()) addStoreDesks(group);
  else {
    const chair = createSurfaceMaterial('fabric', { color: CHAIR_COLOR });
    DESK_XS.forEach((x, i) => addDesk(group, m, x, MONITOR_SEED_BASE + i * MONITOR_OFFSETS.length, chair));
  }
  group.add(buildCrowd(standingCrowd([TRADERS])));
  addBull(group, -STATUE_X, STATUE_Z);
  addBear(group, STATUE_X, STATUE_Z);
  const slip = new THREE.PlaneGeometry(SLIP_WIDTH, SLIP_HEIGHT);
  const paper = createSurfaceMaterial('fabric', { color: SLIP_COLOR });
  paper.side = THREE.DoubleSide;
  addLyingSlips(group, slip, paper);
  return (time) => {
    ticker.offset.x = (time * TICKER_SPEED) % 1;
  };
}
