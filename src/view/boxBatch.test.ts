/**
 * Tests the box batch: boxes sharing a material merge into one mesh and each material gets its own mesh.
 * The batch empties after a flush.
 * The merged geometry keeps every box at its own centre, so the merged bounds span all of them.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BoxBatch } from './boxBatch';

describe('BoxBatch', () => {
  it('merges boxes into one mesh per material and empties after a flush', () => {
    const a = new THREE.MeshBasicMaterial();
    const b = new THREE.MeshBasicMaterial();
    const batch = new BoxBatch();
    batch.add(1, 1, 1, a, 0, 0, 0);
    batch.add(1, 1, 1, a, 4, 0, 0);
    batch.add(2, 2, 2, b, 0, 5, 0);
    expect(batch.meshCount).toBe(2);
    const group = new THREE.Group();
    const meshes = batch.flush(group);
    expect(group.children).toHaveLength(2);
    expect(meshes.map((m) => m.material)).toEqual([a, b]);
    expect(meshes.every((m) => m.receiveShadow)).toBe(true);
    expect(batch.meshCount).toBe(0);
  });

  it('keeps each box at its own centre', () => {
    const batch = new BoxBatch();
    const material = new THREE.MeshBasicMaterial();
    batch.add(1, 1, 1, material, -3, 0, 0);
    batch.add(1, 1, 1, material, 3, 2, 0);
    const [mesh] = batch.flush(new THREE.Group());
    mesh.geometry.computeBoundingBox();
    const bounds = mesh.geometry.boundingBox as THREE.Box3;
    expect(bounds.min.x).toBeCloseTo(-3.5);
    expect(bounds.max.x).toBeCloseTo(3.5);
    expect(bounds.max.y).toBeCloseTo(2.5);
  });
});
