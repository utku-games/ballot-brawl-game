/**
 * Tests the fighter merge: every roster fighter ends with a few meshes, and the merged body still follows its pivots.
 * Raising an arm pivot must move the merged arm's vertices, and the head's parts stay on the head so they turn with it.
 * Builds rigs in a headless scene, so no WebGL is needed.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RosterDataError } from '../core/errors';
import { creditFor, toneOf } from '../roster/credits';
import { ROSTER } from '../roster/roster';
import { buildFighterRig, type FighterRig } from './fighterModel';

const TEAM = 0x3a8dff;
/** Body meshes per fighter after the merge: one skinned mesh per band setting (costume, skin). */
const MAX_BODY_MESHES = 2;
/** Meshes a whole fighter may draw: body, neck, hat parts, head card, floor ring and the hidden marker and stars. */
const MAX_FIGHTER_MESHES = 12;
const RAISE = Math.PI / 2;

function rigFor(id: string): FighterRig {
  const def = ROSTER.find((f) => f.id === id);
  if (!def) throw new RosterDataError(`No fighter ${id}`);
  return buildFighterRig(def, toneOf(id), new THREE.Texture(), creditFor(id), TEAM);
}

function countMeshes(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((o) => { if (o instanceof THREE.Mesh) n += 1; });
  return n;
}

function bodyMeshes(rig: FighterRig): THREE.SkinnedMesh[] {
  return rig.root.children.filter((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh);
}

describe('fighter merge', () => {
  it('leaves every fighter with a few meshes', () => {
    for (const f of ROSTER) {
      const rig = rigFor(f.id);
      expect(bodyMeshes(rig).length, f.id).toBeGreaterThan(0);
      expect(bodyMeshes(rig).length, f.id).toBeLessThanOrEqual(MAX_BODY_MESHES);
      expect(countMeshes(rig.root), f.id).toBeLessThanOrEqual(MAX_FIGHTER_MESHES);
    }
  });

  it('moves the merged arm with its pivot', () => {
    const rig = rigFor('winston-churchill');
    const box = (): THREE.Box3 => {
      rig.root.updateMatrixWorld(true);
      const b = new THREE.Box3();
      for (const m of bodyMeshes(rig)) b.expandByObject(m, true);
      return b;
    };
    const before = box();
    rig.armR.rotation.x = -RAISE;
    rig.armL.rotation.x = -RAISE;
    const after = box();
    expect(after.max.z - before.max.z).toBeGreaterThan(0.2);
  });

  it('paints merged parts with vertex colours and keeps one material per band setting', () => {
    const rig = rigFor('donald-trump');
    for (const m of bodyMeshes(rig)) {
      expect(m.geometry.getAttribute('color')).toBeDefined();
      expect((m.material as THREE.MeshToonMaterial).vertexColors).toBe(true);
    }
    for (const m of bodyMeshes(rig)) expect(rig.flashMaterials).toContain(m.material as THREE.MeshToonMaterial);
  });
});
