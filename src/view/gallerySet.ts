/**
 * The Grand Gallery's set: a dark wood dado, marble columns, painted landscapes in deep gold frames and a velvet rope on brass stanchions in front of the wall.
 * Marble busts on plinths at the floor's sides stand as the near layer at the frame edges.
 * buildGallerySet adds the pieces to the arena group in the arena's shared materials, and nothing here animates.
 */
import * as THREE from 'three';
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
const PICTURE_W = 1.5;
const PICTURE_H = PICTURE_W * (PAINTING_H / PAINTING_W);
const FRAME = 0.14;
const PICTURE_Y = 3.3;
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
    place(group, box(PICTURE_W + FRAME * HALF, PICTURE_H + FRAME * HALF, 0.12, m.trim), x, PICTURE_Y, PICTURE_Z);
    place(group, box(PICTURE_W, PICTURE_H, 0.02, paintedPicture(paintPainting(i + 1), PAINTING_W, PAINTING_H)), x, PICTURE_Y, PICTURE_Z + 0.07);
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

/** Adds the Grand Gallery's set to group. */
export function buildGallerySet(group: THREE.Group, m: ArenaMaterials): void {
  addPanelling(group, m, PANEL_HEIGHT);
  addColumns(group, m);
  addPictures(group, m);
  addRopeLine(group, m);
  addBusts(group, m);
}
