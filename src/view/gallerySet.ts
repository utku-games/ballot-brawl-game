/**
 * The Grand Gallery's set: a dark wood dado, marble columns, painted landscapes of varied sizes in deep gold frames and a
 * velvet rope on brass stanchions in front of the wall, under an ivory attic and a coffered ceiling with skylights.
 * Marble busts on plinths at the floor's sides stand as the near layer at the frame edges.
 * buildGallerySet adds the pieces to the arena group in the arena's shared materials, and nothing here animates.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ARENA_HALF_WIDTH } from '../core/arena';
import { addPanelling } from './arenaDressing';
import { BACK_Z, WALL_HEIGHT, box, place, type ArenaMaterials } from './arenaKit';
import { PAINTING_H, PAINTING_W, paintPainting } from './galleryPaint';
import { paintedPicture } from './stagePaint';

const PANEL_HEIGHT = 1.4;
const COLUMNS = 7;
const SPACING = (ARENA_HALF_WIDTH * 2) / (COLUMNS - 1);
const COLUMN_SEGMENTS = 16;
/** Pictures: canvas size, frame border, hanging height and their distance in front of the back wall's centre. */
const PICTURE_W = 1.8;
const PICTURE_RATIO = PAINTING_H / PAINTING_W;
/** Each bay's picture width as a share of PICTURE_W and its height offset, so the hang reads as a collection, not a strip. */
const PICTURE_SCALES: readonly number[] = [1, 0.72, 1.22, 0.8, 1.1, 0.7];
const PICTURE_LIFTS: readonly number[] = [0, 0.25, -0.1, 0.2, 0, 0.3];
const FRAME = 0.14;
const PICTURE_Y = 3.5;
const PICTURE_Z = BACK_Z - 0.68;
/** The rope line: stanchion height, spacing and its distance in front of the wall. */
const STANCHION_HEIGHT = 0.95;
const STANCHION_Z = BACK_Z + 1.3;
const STANCHION_STEP = 2;
const ROPE_SAG = 0.12;
const ROPE_RADIUS = 0.035;
const ROPE_COLOR = 0x8a1a2a;
/** Busts on plinths at the floor's sides: x, z of each and the plinth size. */
const BUST_SPOTS: readonly (readonly [number, number])[] = [[-ARENA_HALF_WIDTH - 1.3, 1], [ARENA_HALF_WIDTH + 1.3, 1]];
const PLINTH = 0.6;
const PLINTH_HEIGHT = 1.05;
const MARBLE = 0xeee8da;
/** The attic above the wall: its height, recessed panel inset, and the ceiling's reach toward the camera. */
const ATTIC_HEIGHT = 2.6;
const ATTIC_PANEL_INSET = 0.35;
const CEILING_THICKNESS = 0.3;
const CEILING_FRONT_Z = 9;
/** Coffer beams across the ceiling and the skylight glow between them. */
const BEAM_STEP = 2.6;
const BEAM_DEPTH = 0.45;
const SKYLIGHT_COLOR = 0xfff0d8;
const HALF = 2;

function addColumns(group: THREE.Group, m: ArenaMaterials): void {
  const shaft = new THREE.CylinderGeometry(0.3, 0.36, WALL_HEIGHT - 1.6, COLUMN_SEGMENTS);
  for (let i = 0; i < COLUMNS; i += 1) {
    const x = -ARENA_HALF_WIDTH + i * SPACING;
    const c = new THREE.Mesh(shaft, m.accent);
    c.position.set(x, (WALL_HEIGHT - 1.6) / HALF + 0.3, BACK_Z + 0.4);
    c.castShadow = true;
    group.add(c);
    place(group, box(0.95, 0.3, 0.95, m.accent), x, 0.15, BACK_Z + 0.4);
    place(group, box(0.95, 0.25, 0.95, m.trim), x, WALL_HEIGHT - 1.15, BACK_Z + 0.4);
  }
}

function addPictures(group: THREE.Group, m: ArenaMaterials): void {
  for (let i = 0; i < COLUMNS - 1; i += 1) {
    const x = -ARENA_HALF_WIDTH + (i + 0.5) * SPACING;
    const w = PICTURE_W * (PICTURE_SCALES[i % PICTURE_SCALES.length] ?? 1);
    const h = w * PICTURE_RATIO;
    const y = PICTURE_Y + (PICTURE_LIFTS[i % PICTURE_LIFTS.length] ?? 0);
    place(group, box(w + FRAME * HALF, h + FRAME * HALF, 0.12, m.trim), x, y, PICTURE_Z);
    place(group, box(w, h, 0.02, paintedPicture(paintPainting(i + 1), PAINTING_W, PAINTING_H)), x, y, PICTURE_Z + 0.07);
  }
}

function addRopeLine(group: THREE.Group, m: ArenaMaterials): void {
  const rope = new THREE.MeshStandardMaterial({ color: ROPE_COLOR, roughness: 0.8 });
  const count = Math.floor((ARENA_HALF_WIDTH * HALF) / STANCHION_STEP);
  for (let i = 0; i <= count; i += 1) {
    const x = -ARENA_HALF_WIDTH + i * STANCHION_STEP;
    place(group, box(0.06, STANCHION_HEIGHT, 0.06, m.trim), x, STANCHION_HEIGHT / HALF, STANCHION_Z);
    if (i === count) continue;
    const start = new THREE.Vector3(x, STANCHION_HEIGHT - 0.05, STANCHION_Z);
    const end = new THREE.Vector3(x + STANCHION_STEP, STANCHION_HEIGHT - 0.05, STANCHION_Z);
    const middle = start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, -ROPE_SAG * HALF, 0));
    const curve = new THREE.QuadraticBezierCurve3(start, middle, end);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, ROPE_RADIUS, 6, false), rope));
  }
}

function addBusts(group: THREE.Group, m: ArenaMaterials): void {
  const marble = new THREE.MeshStandardMaterial({ color: MARBLE, roughness: 0.35 });
  for (const [x, z] of BUST_SPOTS) {
    place(group, box(PLINTH, PLINTH_HEIGHT, PLINTH, m.accent), x, PLINTH_HEIGHT / HALF, z).castShadow = true;
    place(group, box(PLINTH + 0.1, 0.08, PLINTH + 0.1, m.trim), x, PLINTH_HEIGHT, z);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.3, 12), marble);
    chest.position.set(x, PLINTH_HEIGHT + 0.19, z);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), marble);
    head.position.set(x, PLINTH_HEIGHT + 0.48, z);
    head.scale.set(0.9, 1.15, 1);
    chest.castShadow = head.castShadow = true;
    group.add(chest, head);
  }
}

/** One box of a merged batch: size and centre, meters. */
interface BoxSpec {
  w: number;
  h: number;
  d: number;
  x: number;
  y: number;
  z: number;
}

/** Many boxes in one material drawn as one mesh, so a repeated trim costs one draw call. */
function mergedBoxes(group: THREE.Group, specs: readonly BoxSpec[], material: THREE.Material): void {
  const parts = specs.map((b) => new THREE.BoxGeometry(b.w, b.h, b.d).translate(b.x, b.y, b.z));
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  if (merged) group.add(Object.assign(new THREE.Mesh(merged, material), { receiveShadow: true }));
}

/** An attic storey above the wall: an ivory band with recessed oxblood panels per bay and a gold cornice under it. */
function addAttic(group: THREE.Group, m: ArenaMaterials): void {
  const width = ARENA_HALF_WIDTH * 2 + 12;
  const y = WALL_HEIGHT + ATTIC_HEIGHT / HALF;
  place(group, box(width, ATTIC_HEIGHT, 0.4, m.accent), 0, y, BACK_Z - 0.6);
  const panels: BoxSpec[] = [];
  for (let i = 0; i < COLUMNS - 1; i += 1) {
    const x = -ARENA_HALF_WIDTH + (i + 0.5) * SPACING;
    panels.push({ w: SPACING - ATTIC_PANEL_INSET * HALF, h: ATTIC_HEIGHT - ATTIC_PANEL_INSET * HALF, d: 0.05, x, y, z: BACK_Z - 0.38 });
  }
  mergedBoxes(group, panels, m.wall);
  place(group, box(width, 0.22, 0.7, m.trim), 0, WALL_HEIGHT + 0.05, BACK_Z - 0.45);
}

/** A coffered ivory ceiling reaching toward the camera, with gold beams (one merged mesh) and a warm skylight; casts no shadow. */
function addCeiling(group: THREE.Group, m: ArenaMaterials): void {
  const width = ARENA_HALF_WIDTH * 2 + 12;
  const top = WALL_HEIGHT + ATTIC_HEIGHT;
  const depth = CEILING_FRONT_Z - BACK_Z;
  const centreZ = (CEILING_FRONT_Z + BACK_Z) / HALF;
  const beamY = top - BEAM_DEPTH / HALF;
  place(group, box(width, CEILING_THICKNESS, depth, m.accent), 0, top + CEILING_THICKNESS / HALF, centreZ);
  place(group, box(width - 2, 0.04, depth - 2, m.glow(SKYLIGHT_COLOR)), 0, top - 0.02, centreZ);
  const beams: BoxSpec[] = [];
  for (let z = BACK_Z + BEAM_STEP / HALF; z < CEILING_FRONT_Z; z += BEAM_STEP) beams.push({ w: width, h: BEAM_DEPTH, d: 0.3, x: 0, y: beamY, z });
  for (let i = 0; i < COLUMNS; i += 1) beams.push({ w: 0.3, h: BEAM_DEPTH, d: depth, x: -ARENA_HALF_WIDTH + i * SPACING, y: beamY, z: centreZ });
  mergedBoxes(group, beams, m.trim);
}

/** Adds the Grand Gallery's set to group. */
export function buildGallerySet(group: THREE.Group, m: ArenaMaterials): void {
  addPanelling(group, m, PANEL_HEIGHT);
  addColumns(group, m);
  addPictures(group, m);
  addRopeLine(group, m);
  addBusts(group, m);
  addAttic(group, m);
  addCeiling(group, m);
}
