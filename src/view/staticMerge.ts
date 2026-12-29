/**
 * Merges an arena's plain static meshes into one mesh per material and draw state, so a set built from many separate
 * pieces costs a few draw calls (and a few shadow draws) instead of one each.
 * Only direct children that nothing else looks up are merged: unnamed, childless, opaque single-material meshes with
 * no user data, owned geometry and the same shadow, culling and render-order settings; each is baked in place.
 * Set pieces that animate or are found by name later (the back wall, crowds, store props) are left exactly as they are.
 * It runs while the arena is built, before its first frame, so the replaced geometries were never sent to the GPU.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Raised when meshes that passed the merge checks still cannot be merged into one geometry. */
export class StaticMergeError extends Error {
  constructor(material: string) {
    super(`static merge could not merge the meshes of material "${material}"`);
    this.name = 'StaticMergeError';
  }
}

/** A run must hold at least this many meshes to be worth merging; a single mesh is left alone. */
export const MIN_MERGE_RUN = 2;

/** Whether a direct child can be baked into a merged mesh without anything else noticing. */
export function isMergeable(o: THREE.Object3D): o is THREE.Mesh {
  if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || o instanceof THREE.SkinnedMesh) return false;
  if (o.name !== '' || o.children.length > 0 || Object.keys(o.userData).length > 0 || !o.visible) return false;
  if (Array.isArray(o.material)) return false;
  const material = o.material as THREE.Material;
  return !material.transparent && Object.keys(o.geometry.morphAttributes).length === 0;
}

/** The draw state a merged mesh must share: material, shadows, culling, render order and vertex layout. */
function mergeKey(mesh: THREE.Mesh): string {
  const g = mesh.geometry;
  const attributes = Object.keys(g.attributes).sort().map((k) => `${k}:${g.getAttribute(k).itemSize}`).join(',');
  const material = mesh.material as THREE.Material;
  return [material.uuid, mesh.castShadow, mesh.receiveShadow, mesh.frustumCulled, mesh.renderOrder, g.index !== null, attributes].join('|');
}

/**
 * One geometry with the mesh's local transform baked in, so it draws at the same place from the parent's origin.
 * Its face groups are dropped: with a single material the renderer draws the whole geometry in one call anyway.
 */
function baked(mesh: THREE.Mesh): THREE.BufferGeometry {
  mesh.updateMatrix();
  const geometry = mesh.geometry.clone();
  geometry.applyMatrix4(mesh.matrix);
  geometry.clearGroups();
  return geometry;
}

/** Replaces one run of same-key meshes with their merged mesh, placed where the first one was in the child list. */
function mergeRun(group: THREE.Object3D, run: readonly THREE.Mesh[]): void {
  const first = run[0];
  const material = first.material as THREE.Material;
  const parts = run.map(baked);
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  if (!merged) throw new StaticMergeError(material.name);
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = first.castShadow;
  mesh.receiveShadow = first.receiveShadow;
  mesh.renderOrder = first.renderOrder;
  group.children.splice(group.children.indexOf(first), 0, mesh);
  mesh.parent = group;
  for (const old of run) group.remove(old);
}

/** Merges the mergeable direct children of group by draw state; returns how many meshes the merge removed. */
export function mergeStaticMeshes(group: THREE.Object3D): number {
  const runs = new Map<string, THREE.Mesh[]>();
  for (const child of group.children) {
    if (!isMergeable(child)) continue;
    const key = mergeKey(child);
    const run = runs.get(key);
    if (run) run.push(child);
    else runs.set(key, [child]);
  }
  let removed = 0;
  for (const run of runs.values()) {
    if (run.length < MIN_MERGE_RUN) continue;
    mergeRun(group, run);
    removed += run.length - 1;
  }
  return removed;
}
