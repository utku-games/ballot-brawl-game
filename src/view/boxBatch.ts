/**
 * Collects a set's static boxes and merges them into one mesh per material, so a stage built from many plain boxes costs
 * one draw call per material instead of one per box.
 * Each box is an axis-aligned BoxGeometry moved to its centre. Flush adds the merged meshes to a group and empties the
 * batch, and the meshes receive shadows like the single boxes they replace.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Raised when a batch is flushed and a material's boxes cannot be merged into one geometry. */
export class BoxBatchMergeError extends Error {
  constructor(material: string) {
    super(`box batch could not merge the boxes of material "${material}"`);
    this.name = 'BoxBatchMergeError';
  }
}

/** Static boxes grouped by material, waiting to be merged. */
export class BoxBatch {
  private readonly parts = new Map<THREE.Material, THREE.BufferGeometry[]>();

  /** Queues a box of size w, h, d centred at x, y, z. */
  add(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number): void {
    const geometry = new THREE.BoxGeometry(w, h, d);
    geometry.translate(x, y, z);
    const list = this.parts.get(material);
    if (list) list.push(geometry);
    else this.parts.set(material, [geometry]);
  }

  /** How many merged meshes flush would add: one per material. */
  get meshCount(): number {
    return this.parts.size;
  }

  /** Adds one merged mesh per material to group, frees the source boxes and empties the batch; returns the meshes. */
  flush(group: THREE.Group): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    for (const [material, list] of this.parts) {
      const merged = mergeGeometries(list);
      for (const g of list) g.dispose();
      if (!merged) throw new BoxBatchMergeError(material.name);
      const mesh = new THREE.Mesh(merged, material);
      mesh.receiveShadow = true;
      group.add(mesh);
      meshes.push(mesh);
    }
    this.parts.clear();
    return meshes;
  }
}
