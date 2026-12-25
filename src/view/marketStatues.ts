/**
 * The Trading Floor's two statues, a charging gold bull and a rearing bronze bear, each on a dark stone plinth.
 * Both are built from a handful of boxes, spheres and cones, then merged into one mesh per statue, so each costs one
 * draw call and they stay cheap on phones.
 * The bull faces +x (toward the floor from the left side) and the bear faces -x; x and z place the plinth's centre.
 */
import * as THREE from 'three';
import { createSurfaceMaterial } from '@utku/engine';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, place } from './arenaKit';

const GOLD = 0xd4a83a;
const BRONZE = 0x6e4a2c;
const STONE = 0x2a2d34;
const METAL_ROUGHNESS = 0.35;
const PLINTH_WIDTH = 2.2;
const PLINTH_DEPTH = 1.3;
const PLINTH_HEIGHT = 0.6;
const SEGMENTS = 12;
const HALF = 2;

function metal(color: number): THREE.MeshStandardMaterial {
  return createSurfaceMaterial('metal', { color, roughness: METAL_ROUGHNESS });
}

/** A statue group on its plinth at x, z; the model's +x points along +x, or along -x when turned. */
function plinth(group: THREE.Group, x: number, z: number, turned: boolean): THREE.Group {
  const stone = createSurfaceMaterial('stone', { color: STONE });
  place(group, box(PLINTH_WIDTH, PLINTH_HEIGHT, PLINTH_DEPTH, stone), x, PLINTH_HEIGHT / HALF, z).castShadow = true;
  const statue = new THREE.Group();
  statue.position.set(x, PLINTH_HEIGHT, z);
  statue.rotation.y = turned ? Math.PI : 0;
  group.add(statue);
  return statue;
}

function sphere(radius: number, material: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, SEGMENTS, SEGMENTS), material);
  m.castShadow = true;
  return m;
}

/** Raised when a statue's parts cannot be merged into one geometry. */
export class StatueMergeError extends Error {
  constructor() {
    super('a trading floor statue could not merge its parts');
    this.name = 'StatueMergeError';
  }
}

/** Replaces the statue group's part meshes with one merged mesh in material, keeping every part's own placement. */
function mergeParts(statue: THREE.Group, material: THREE.Material): void {
  const parts = statue.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh);
  const geometries = parts.map((mesh) => {
    mesh.updateMatrix();
    return mesh.geometry.clone().applyMatrix4(mesh.matrix);
  });
  const merged = mergeGeometries(geometries);
  for (const g of geometries) g.dispose();
  for (const mesh of parts) {
    mesh.geometry.dispose();
    statue.remove(mesh);
  }
  if (!merged) throw new StatueMergeError();
  const body = new THREE.Mesh(merged, material);
  body.castShadow = true;
  body.receiveShadow = true;
  statue.add(body);
}

function solid(statue: THREE.Group, mesh: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh {
  mesh.castShadow = true;
  return place(statue, mesh, x, y, z);
}

/** A head-down charging bull: barrel body, low head with curved-up horns, four legs and a raised tail. */
export function addBull(group: THREE.Group, x: number, z: number): void {
  const gold = metal(GOLD);
  const s = plinth(group, x, z, false);
  solid(s, box(1.5, 0.7, 0.75, gold), -0.05, 0.85, 0);
  solid(s, sphere(0.42, gold), 0.55, 0.92, 0).scale.set(1, 0.95, 0.9);
  solid(s, box(0.45, 0.42, 0.45, gold), 0.95, 0.68, 0).rotation.z = -0.35;
  for (const side of [-1, 1]) {
    const horn = solid(s, new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.45, SEGMENTS), gold), 1.05, 0.98, side * 0.3);
    horn.rotation.set(side * 0.9, 0, -0.5);
    for (const front of [-1, 1]) solid(s, box(0.16, 0.55, 0.16, gold), front * 0.5, 0.28, side * 0.24);
  }
  solid(s, box(0.08, 0.5, 0.08, gold), -0.82, 1.1, 0).rotation.z = 0.6;
  mergeParts(s, gold);
}

/** A bear up on its hind legs with its paws raised: body, head with ears and snout, arms and legs. */
export function addBear(group: THREE.Group, x: number, z: number): void {
  const bronze = metal(BRONZE);
  const s = plinth(group, x, z, true);
  solid(s, sphere(0.48, bronze), 0, 1, 0).scale.set(0.9, 1.35, 0.85);
  solid(s, sphere(0.3, bronze), 0.12, 1.78, 0);
  solid(s, box(0.22, 0.16, 0.2, bronze), 0.4, 1.74, 0);
  for (const side of [-1, 1]) {
    solid(s, sphere(0.1, bronze), 0, 2.03, side * 0.2);
    solid(s, box(0.16, 0.6, 0.16, bronze), 0.25, 1.55, side * 0.38).rotation.z = -0.9;
    solid(s, box(0.22, 0.5, 0.2, bronze), -0.05, 0.25, side * 0.22);
  }
  mergeParts(s, bronze);
}
