/**
 * Dresses the fronts of the Chamber's bench rows as drawn joinery: raised panel stiles, a lighter nosing along each
 * seat edge and a dark kick line where each front meets the step or floor below.
 * benchFrontParts is pure and lists the boxes for each row; addBenchPanelling merges them into one mesh per material,
 * so the whole panelling costs three draw calls however many panels the rows hold.
 * The colours come from the bench material, so the panelling stays the same green family as the benches.
 */
import * as THREE from 'three';
import { BoxBatch } from './boxBatch';
import type { BenchRow } from './crowdLayout';

/** Distance between panel stiles along a bench front, and a stile's width and how far it stands proud, metres. */
export const STILE_SPACING = 1.2;
export const STILE_WIDTH = 0.07;
const STILE_DEPTH = 0.03;
/** The nosing along each seat's front edge: its height and overhang, metres. */
const NOSING_HEIGHT = 0.06;
const NOSING_DEPTH = 0.05;
/** The nosing sits just under the brass rail that runs along each seat edge. */
const RAIL_CLEARANCE = 0.08;
/** The kick line at the foot of each front: its height and depth, metres. */
const KICK_HEIGHT = 0.07;
const KICK_DEPTH = 0.02;
/** The front row's kick is a deeper plinth on the floor, which also hides the seated voters' shoes against the front. */
const PLINTH_HEIGHT = 0.13;
const PLINTH_DEPTH = 0.1;
/** Colour moves from the bench green: lighter nosing, darker stiles and kick line. */
const NOSING_LIFT = 0.35;
const STILE_DARKEN = 0.72;
const KICK_DARKEN = 0.38;
const HALF = 2;

/** Which part a box belongs to; each part has its own material. */
export enum BenchPart {
  Stile = 'stile',
  Nosing = 'nosing',
  Kick = 'kick',
}

/** One box to add: its part, size and centre, metres. */
export interface BenchBox {
  part: BenchPart;
  size: [number, number, number];
  centre: [number, number, number];
}

/**
 * The boxes dressing each row's visible front: the band from the row below's seat (or the floor) up to this row's
 * seat, on the front face at z + depth / 2. Stiles stand at even spacing across the width, ends included.
 */
export function benchFrontParts(rows: readonly BenchRow[], width: number, depth: number): BenchBox[] {
  const parts: BenchBox[] = [];
  const stiles = Math.floor(width / STILE_SPACING);
  rows.forEach((row, i) => {
    const bottom = i === 0 ? 0 : rows[i - 1].top;
    const band = row.top - bottom;
    const front = row.z + depth / HALF;
    parts.push({ part: BenchPart.Nosing, size: [width, NOSING_HEIGHT, NOSING_DEPTH], centre: [0, row.top - RAIL_CLEARANCE - NOSING_HEIGHT / HALF, front + NOSING_DEPTH / HALF] });
    const kickH = i === 0 ? PLINTH_HEIGHT : KICK_HEIGHT;
    const kickD = i === 0 ? PLINTH_DEPTH : KICK_DEPTH;
    parts.push({ part: BenchPart.Kick, size: [width, kickH, kickD], centre: [0, bottom + kickH / HALF, front + kickD / HALF] });
    const stileHeight = band - RAIL_CLEARANCE - NOSING_HEIGHT - kickH;
    for (let s = 0; s <= stiles; s += 1) {
      const x = -width / HALF + STILE_WIDTH / HALF + s * ((width - STILE_WIDTH) / stiles);
      parts.push({ part: BenchPart.Stile, size: [STILE_WIDTH, stileHeight, STILE_DEPTH], centre: [x, bottom + kickH + stileHeight / HALF, front + STILE_DEPTH / HALF] });
    }
  });
  return parts;
}

function tinted(base: THREE.Material, scale: number, lift: number): THREE.MeshStandardMaterial {
  const source = base as THREE.MeshStandardMaterial;
  const material = new THREE.MeshStandardMaterial({ roughness: source.roughness ?? 1, metalness: source.metalness ?? 0 });
  material.color.copy(source.color ?? new THREE.Color(1, 1, 1)).multiplyScalar(scale).lerp(new THREE.Color(1, 1, 1), lift);
  return material;
}

/** Adds the panelling for the rows to group, coloured from the bench material; returns the merged meshes. */
export function addBenchPanelling(group: THREE.Group, rows: readonly BenchRow[], width: number, depth: number, bench: THREE.Material): THREE.Mesh[] {
  const materials: Record<BenchPart, THREE.MeshStandardMaterial> = {
    [BenchPart.Stile]: tinted(bench, STILE_DARKEN, 0),
    [BenchPart.Nosing]: tinted(bench, 1, NOSING_LIFT),
    [BenchPart.Kick]: tinted(bench, KICK_DARKEN, 0),
  };
  const batch = new BoxBatch();
  for (const p of benchFrontParts(rows, width, depth)) batch.add(...p.size, materials[p.part], ...p.centre);
  return batch.flush(group);
}
