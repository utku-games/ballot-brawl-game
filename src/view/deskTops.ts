/**
 * Lays a printed desk mat with its own clutter on the top of each Trading Floor desk, so the row of desks stops repeating.
 * Every mat is a quad just above the store desk's top, in front of its monitors, cut from one painted atlas (deskPaint.ts).
 * All the quads merge into one mesh with one material, so the whole row of desk tops costs a single draw call.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintDeskAtlas, type DeskAtlasSpec } from './deskPaint';
import { paintedPicture } from './stagePaint';

/** The store desk's top: its height, and the mat's width and front-to-back span in the desk's own space, metres. */
const TOP_Y = 0.753;
const MAT_WIDTH = 2.2;
const MAT_FRONT = 0.42;
const MAT_BACK = 0.0;
/** Pixels of one desk row in the atlas. */
const ROW_WIDTH = 176;
const ROW_HEIGHT = 34;
/** Pulls the mat toward the camera in depth so it never flickers against the desk top it lies on. */
const POLYGON_OFFSET = -2;
/** Name of the merged mesh. */
export const DESK_TOPS_NAME = 'desk_tops';

/** One merged mesh of desk mats, one per desk centre x, all at depth z. */
export function buildDeskTops(xs: readonly number[], z: number): THREE.Mesh {
  const spec: DeskAtlasSpec = { rowWidth: ROW_WIDTH, rowHeight: ROW_HEIGHT, rows: xs.length };
  const material = paintedPicture(paintDeskAtlas(spec), spec.rowWidth, spec.rowHeight * spec.rows);
  material.polygonOffset = true;
  material.polygonOffsetFactor = POLYGON_OFFSET;
  material.polygonOffsetUnits = POLYGON_OFFSET;
  const depth = MAT_FRONT - MAT_BACK;
  const quads = xs.map((x, i) => {
    const quad = new THREE.PlaneGeometry(MAT_WIDTH, depth);
    const uv = quad.getAttribute('uv');
    for (let k = 0; k < uv.count; k += 1) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / xs.length);
    quad.rotateX(-Math.PI / 2);
    quad.translate(x, TOP_Y, z + (MAT_FRONT + MAT_BACK) / 2);
    return quad;
  });
  const merged = mergeGeometries(quads);
  for (const q of quads) q.dispose();
  const mesh = new THREE.Mesh(merged ?? new THREE.BufferGeometry(), material);
  mesh.name = DESK_TOPS_NAME;
  mesh.receiveShadow = true;
  return mesh;
}
