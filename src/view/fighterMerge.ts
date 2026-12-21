/**
 * Merges a built fighter's many primitive parts into a few meshes so a fighter costs a handful of draw calls on phones.
 * Body parts (legs, torso, arms, hands, skirts, held props) become one skinned mesh per toon band setting, each part bound
 * to the pivot it hung from, so the animator keeps driving the same pivots; head parts that turn with the camera (neck,
 * hats) merge per pivot instead.
 * Part colours move into vertex colours, near-black costume colours are lifted to the ink floor so outlines and bands read.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RigBuildError } from '../core/errors';
import { liftDark } from './inkFloor';
import type { MaterialSet } from './outfitMeshes';
import type { ToonBands } from './surfaceLooks';
import type { FighterMaterial } from './toonMaterials';

/** Vertex attributes every merged part keeps; primitive UVs are dropped because toon parts have no textures. */
const KEPT_ATTRIBUTES = ['position', 'normal'];
const RGB = 3;
const INFLUENCES = 4;

/** What one merge produced: the new meshes and the geometry this fighter now owns. */
export interface MergeResult {
  meshes: THREE.Mesh[];
  geometries: THREE.BufferGeometry[];
}

interface Part {
  mesh: THREE.Mesh;
  material: FighterMaterial;
  bands: Readonly<ToonBands>;
}

/** A plain mesh drawn with one of this fighter's costume materials (not the head card, ring or an earlier merge). */
function isOwnPart(o: THREE.Object3D, materials: MaterialSet): o is THREE.Mesh {
  return o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && !Array.isArray(o.material) && materials.owns(o.material);
}

function partsUnder(root: THREE.Object3D, skip: ReadonlySet<THREE.Object3D>, materials: MaterialSet): Part[] {
  const parts: Part[] = [];
  const visit = (o: THREE.Object3D): void => {
    if (skip.has(o)) return;
    if (isOwnPart(o, materials)) {
      const material = o.material as FighterMaterial;
      parts.push({ mesh: o, material, bands: materials.bandsOf(material) });
    }
    for (const child of o.children) visit(child);
  };
  visit(root);
  return parts;
}

/** The part's geometry moved into `space` (a matrix from the part's frame), painted with its colour. */
function paintedGeometry(part: Part, space: THREE.Matrix4): THREE.BufferGeometry {
  const source = part.mesh.geometry;
  const g = new THREE.BufferGeometry();
  for (const name of KEPT_ATTRIBUTES) g.setAttribute(name, source.getAttribute(name).clone());
  if (source.index) g.setIndex(source.index.clone());
  g.applyMatrix4(space);
  const c = part.material.color;
  const [r, gr, b] = liftDark([c.r, c.g, c.b]);
  const count = g.getAttribute('position').count;
  const colors = new Float32Array(count * RGB);
  for (let i = 0; i < count; i += 1) colors.set([r, gr, b], i * RGB);
  g.setAttribute('color', new THREE.BufferAttribute(colors, RGB));
  return g;
}

function bandsKey(bands: Readonly<ToonBands>): string {
  return `${bands.steps}:${bands.shadowLevel}`;
}

function groupByBands(parts: readonly Part[]): Map<string, Part[]> {
  const groups = new Map<string, Part[]>();
  for (const p of parts) {
    const key = bandsKey(p.bands);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return groups;
}

/** Merges painted parts; mixed indexed and unindexed parts are all unindexed first, as the merge requires. */
function merge(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const mixed = geometries.some((g) => g.index) && geometries.some((g) => !g.index);
  const ready = mixed ? geometries.map((g) => (g.index ? g.toNonIndexed() : g)) : geometries;
  const merged = mergeGeometries(ready);
  for (const g of new Set([...geometries, ...ready])) g.dispose();
  if (!merged) throw new RigBuildError('Fighter parts could not be merged');
  return merged;
}

function skinAttributes(geometry: THREE.BufferGeometry, boneOfVertex: readonly number[]): void {
  const indices = new Uint16Array(boneOfVertex.length * INFLUENCES);
  const weights = new Float32Array(boneOfVertex.length * INFLUENCES);
  boneOfVertex.forEach((bone, i) => {
    indices[i * INFLUENCES] = bone;
    weights[i * INFLUENCES] = 1;
  });
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, INFLUENCES));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, INFLUENCES));
}

/** One bone sitting exactly on each pivot that holds parts, so the pivot's motion moves its parts. */
function bonesFor(parts: readonly Part[]): Map<THREE.Object3D, number> & { bones: THREE.Bone[] } {
  const index = new Map<THREE.Object3D, number>() as Map<THREE.Object3D, number> & { bones: THREE.Bone[] };
  index.bones = [];
  for (const p of parts) {
    const pivot = p.mesh.parent;
    if (!pivot) throw new RigBuildError('Fighter part has no pivot');
    if (index.has(pivot)) continue;
    const bone = new THREE.Bone();
    bone.name = `pivot_${index.bones.length}`;
    pivot.add(bone);
    index.set(pivot, index.bones.length);
    index.bones.push(bone);
  }
  return index;
}

/**
 * Merges every part under `root` except the `skip` subtrees into skinned meshes, one per band setting.
 * The rig must be in its rest pose with `root` at the origin; the original part meshes are removed.
 */
export function mergeBody(root: THREE.Object3D, skip: ReadonlySet<THREE.Object3D>, materials: MaterialSet): MergeResult {
  const parts = partsUnder(root, skip, materials);
  root.updateMatrixWorld(true);
  const bones = bonesFor(parts);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones.bones);
  const toRoot = root.matrixWorld.clone().invert();
  const result: MergeResult = { meshes: [], geometries: [] };
  for (const group of groupByBands(parts).values()) {
    const boneOfVertex: number[] = [];
    const geometries = group.map((p) => {
      const g = paintedGeometry(p, toRoot.clone().multiply(p.mesh.matrixWorld));
      const bone = bones.get(p.mesh.parent as THREE.Object3D) as number;
      for (let i = 0; i < g.getAttribute('position').count; i += 1) boneOfVertex.push(bone);
      return g;
    });
    const geometry = merge(geometries);
    skinAttributes(geometry, boneOfVertex);
    const mesh = new THREE.SkinnedMesh(geometry, materials.vertexPainted(group[0].bands));
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.updateMatrixWorld(true);
    mesh.bind(skeleton, mesh.matrixWorld);
    result.meshes.push(mesh);
    result.geometries.push(geometry);
  }
  for (const p of parts) p.mesh.removeFromParent();
  return result;
}

/** Merges the direct part children of `pivot` into one plain mesh per band setting, kept on that pivot. */
export function mergeOnPivot(pivot: THREE.Object3D, materials: MaterialSet): MergeResult {
  const parts = pivot.children.filter((o): o is THREE.Mesh => isOwnPart(o, materials))
    .map((mesh) => ({ mesh, material: mesh.material as FighterMaterial, bands: materials.bandsOf(mesh.material as FighterMaterial) }));
  const result: MergeResult = { meshes: [], geometries: [] };
  for (const group of groupByBands(parts).values()) {
    const geometry = merge(group.map((p) => {
      p.mesh.updateMatrix();
      return paintedGeometry(p, p.mesh.matrix);
    }));
    const mesh = new THREE.Mesh(geometry, materials.vertexPainted(group[0].bands));
    mesh.castShadow = true;
    pivot.add(mesh);
    result.meshes.push(mesh);
    result.geometries.push(geometry);
  }
  for (const p of parts) p.mesh.removeFromParent();
  return result;
}
