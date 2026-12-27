/**
 * Finds the hard edges of a prop mesh and tags each triangle corner with them, so the prop finish can paint drawn edges.
 * creaseCodes is pure: for every triangle edge shared with a neighbour at a sharp angle it reports convex (an outer
 * corner, painted as a light worn edge) or concave (an inner crease, painted as a thin ink line).
 * tagCreases rewrites a geometry in place as unindexed triangles with those codes and barycentric corners as attributes.
 */
import * as THREE from 'three';

/** Edge codes stored per triangle edge: no line, an outer corner, an inner crease. */
export enum Crease {
  None = 0,
  Convex = 1,
  Concave = 2,
}

/** Faces meeting at more than this angle, in degrees, form a hard edge; gentler bends are curved surfaces. */
export const CREASE_ANGLE_DEG = 35;
/** Vertex positions are matched after rounding to this many units per metre (a tenth of a millimetre). */
const WELD_SCALE = 1e4;
/** Attribute names read by the prop finish shader. */
export const CREASE_ATTRIBUTE = 'aCrease';
export const BARY_ATTRIBUTE = 'aBary';
/** userData flag on a geometry that already carries the crease attributes. */
export const CREASED_FLAG = 'propCreased';

const FLOATS_PER_VERTEX = 3;
const FLOATS_PER_TRIANGLE = 9;
const CORNERS = 3;

interface EdgeUse {
  tri: number;
  edge: number;
}

function vertexAt(p: ArrayLike<number>, i: number): THREE.Vector3 {
  const o = i * FLOATS_PER_VERTEX;
  return new THREE.Vector3(p[o], p[o + 1], p[o + 2]);
}

function key(v: THREE.Vector3): string {
  return `${Math.round(v.x * WELD_SCALE)},${Math.round(v.y * WELD_SCALE)},${Math.round(v.z * WELD_SCALE)}`;
}

/** Edge e of a triangle lies opposite corner e, so its barycentric coordinate e is zero along it. */
function edgeKey(corners: readonly THREE.Vector3[], edge: number): string {
  const a = key(corners[(edge + 1) % CORNERS]);
  const b = key(corners[(edge + 2) % CORNERS]);
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function classify(n: THREE.Vector3, onEdge: THREE.Vector3, otherN: THREE.Vector3, otherCentre: THREE.Vector3, cosLimit: number): Crease {
  if (n.dot(otherN) > cosLimit) return Crease.None;
  return otherCentre.clone().sub(onEdge).dot(n) < 0 ? Crease.Convex : Crease.Concave;
}

/**
 * Codes for unindexed triangles (nine floats each): three per vertex, the same for all three corners of a triangle,
 * one per edge in corner order. Edges with no neighbour, or more than one, are left without a line.
 */
export function creaseCodes(positions: ArrayLike<number>, creaseAngleDeg: number): Float32Array {
  const triCount = Math.floor(positions.length / FLOATS_PER_TRIANGLE);
  const corners: THREE.Vector3[][] = [];
  const normals: THREE.Vector3[] = [];
  const centres: THREE.Vector3[] = [];
  const uses = new Map<string, EdgeUse[]>();
  for (let t = 0; t < triCount; t++) {
    const c = [0, 1, 2].map((k) => vertexAt(positions, t * CORNERS + k));
    corners.push(c);
    normals.push(new THREE.Triangle(c[0], c[1], c[2]).getNormal(new THREE.Vector3()));
    centres.push(c[0].clone().add(c[1]).add(c[2]).divideScalar(CORNERS));
    for (let e = 0; e < CORNERS; e++) {
      const k = edgeKey(c, e);
      const list = uses.get(k) ?? [];
      list.push({ tri: t, edge: e });
      uses.set(k, list);
    }
  }
  const cosLimit = Math.cos(THREE.MathUtils.degToRad(creaseAngleDeg));
  const codes = new Float32Array(triCount * FLOATS_PER_TRIANGLE);
  for (const list of uses.values()) {
    if (list.length !== 2) continue;
    const [a, b] = list;
    const onEdge = corners[a.tri][(a.edge + 1) % CORNERS];
    const codeA = classify(normals[a.tri], onEdge, normals[b.tri], centres[b.tri], cosLimit);
    const codeB = classify(normals[b.tri], onEdge, normals[a.tri], centres[a.tri], cosLimit);
    for (let k = 0; k < CORNERS; k++) {
      codes[a.tri * FLOATS_PER_TRIANGLE + k * CORNERS + a.edge] = codeA;
      codes[b.tri * FLOATS_PER_TRIANGLE + k * CORNERS + b.edge] = codeB;
    }
  }
  return codes;
}

/** Barycentric corners (1,0,0), (0,1,0), (0,0,1) repeated for each triangle. */
export function barycentricCorners(triCount: number): Float32Array {
  const out = new Float32Array(triCount * FLOATS_PER_TRIANGLE);
  for (let t = 0; t < triCount; t++) for (let k = 0; k < CORNERS; k++) out[t * FLOATS_PER_TRIANGLE + k * CORNERS + k] = 1;
  return out;
}

/**
 * Rewrites the geometry in place as unindexed triangles and adds the crease and barycentric attributes, once.
 * The same object is kept, so every mesh sharing it, and whoever disposes it, is unaffected.
 */
export function tagCreases(geometry: THREE.BufferGeometry): void {
  if (geometry.userData[CREASED_FLAG] === true || !geometry.getAttribute('position')) return;
  if (geometry.index) {
    const flat = geometry.toNonIndexed();
    for (const name of Object.keys(flat.attributes)) geometry.setAttribute(name, flat.attributes[name]);
    geometry.setIndex(null);
    flat.dispose();
  }
  const position = geometry.getAttribute('position');
  const triCount = Math.floor(position.count / CORNERS);
  const flatPositions = new Float32Array(position.count * FLOATS_PER_VERTEX);
  for (let i = 0; i < position.count; i++) {
    flatPositions[i * FLOATS_PER_VERTEX] = position.getX(i);
    flatPositions[i * FLOATS_PER_VERTEX + 1] = position.getY(i);
    flatPositions[i * FLOATS_PER_VERTEX + 2] = position.getZ(i);
  }
  geometry.setAttribute(CREASE_ATTRIBUTE, new THREE.BufferAttribute(creaseCodes(flatPositions, CREASE_ANGLE_DEG), FLOATS_PER_VERTEX));
  geometry.setAttribute(BARY_ATTRIBUTE, new THREE.BufferAttribute(barycentricCorners(triCount), FLOATS_PER_VERTEX));
  geometry.userData[CREASED_FLAG] = true;
}
