/**
 * Tests the Trading Floor statues: each statue is one merged mesh on its plinth, so it costs a single draw call.
 * The merge keeps every part in place, so the bull and the bear still stand on top of their plinths at full height.
 * Pure Three.js scene objects, no rendering.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { addBear, addBull } from './marketStatues';

/** Meshes under group, not counting the plinth (the group's direct child). */
function statueMeshes(group: THREE.Group): THREE.Mesh[] {
  const statue = group.children.find((c) => c instanceof THREE.Group) as THREE.Group;
  return statue.children.filter((c): c is THREE.Mesh => c instanceof THREE.Mesh);
}

describe('market statues', () => {
  for (const [name, add] of [['bull', addBull], ['bear', addBear]] as const) {
    it(`builds the ${name} as one merged mesh standing on its plinth`, () => {
      const group = new THREE.Group();
      add(group, 0, 0);
      const meshes = statueMeshes(group);
      expect(meshes).toHaveLength(1);
      group.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(meshes[0]);
      expect(bounds.min.y).toBeGreaterThan(0.5);
      expect(bounds.max.y).toBeGreaterThan(1.5);
    });
  }
});
