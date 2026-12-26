/**
 * Tests the fighter merge: every roster fighter ends as one painted skinned body plus its ink hull, still following its pivots.
 * Raising an arm pivot must move the merged arm's vertices, and the hull shares the body's geometry and skeleton.
 * The merged body also carries a cloth mask, so its costume takes the painted tile while skin stays flat.
 * Builds rigs in a headless scene, so no WebGL is needed.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RosterDataError } from '../core/errors';
import { creditFor, toneOf } from '../roster/credits';
import { Outfit } from '../roster/lookTypes';
import { ROSTER } from '../roster/roster';
import { CLOTH_ATTRIBUTE } from './costumePaint';
import { buildFighterRig, type FighterRig } from './fighterModel';

const TEAM = 0x3a8dff;
/** Painted body meshes per fighter after the merge: every surface shares one toon ramp, so one. */
const BODY_MESHES = 1;
/** Meshes a whole fighter may draw: body, ink hull, head card, floor ring, contact shadow and the hidden marker and stars. */
const MAX_FIGHTER_MESHES = 9;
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

function skinned(rig: FighterRig): THREE.SkinnedMesh[] {
  return rig.root.children.filter((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh);
}

function bodyMeshes(rig: FighterRig): THREE.SkinnedMesh[] {
  return skinned(rig).filter((m) => m.material instanceof THREE.MeshToonMaterial);
}

function hulls(rig: FighterRig): THREE.SkinnedMesh[] {
  return skinned(rig).filter((m) => m.material instanceof THREE.MeshBasicMaterial);
}

describe('fighter merge', () => {
  it('leaves every fighter with a few meshes', () => {
    for (const f of ROSTER) {
      const rig = rigFor(f.id);
      expect(bodyMeshes(rig).length, f.id).toBe(BODY_MESHES);
      expect(countMeshes(rig.root), f.id).toBeLessThanOrEqual(MAX_FIGHTER_MESHES);
    }
  });

  it('outlines the body with a back-face hull on the same geometry and skeleton', () => {
    const rig = rigFor('winston-churchill');
    const [body] = bodyMeshes(rig);
    const [hull] = hulls(rig);
    expect(hull.geometry).toBe(body.geometry);
    expect(hull.skeleton).toBe(body.skeleton);
    expect((hull.material as THREE.MeshBasicMaterial).side).toBe(THREE.BackSide);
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

  it('marks costume cloth for the painted tile, leaves skin unmarked and gives animals no cloth', () => {
    for (const f of ROSTER) {
      const [body] = bodyMeshes(rigFor(f.id));
      const mask = body.geometry.getAttribute(CLOTH_ATTRIBUTE);
      expect(mask, f.id).toBeDefined();
      const values = new Set(Array.from(mask.array));
      expect(values.has(1), f.id).toBe(f.look.outfit !== Outfit.Fur);
      expect(values.has(0), f.id).toBe(true);
    }
  });
});
