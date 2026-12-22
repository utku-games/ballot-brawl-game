/**
 * Tests fighters built from a sculpted kit, using a stand-in kit of small boxes with one surface per role.
 * The stand-in is split from a model the way the store's file is, installed, and every roster fighter is built from it.
 * Each must end as one body and its hull, and removing the kit returns fighters to primitive bodies.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { RosterDataError } from '../core/errors';
import { creditFor, toneOf } from '../roster/credits';
import { ROSTER } from '../roster/roster';
import { buildFighterRig, type FighterRig } from './fighterModel';
import { kitFromModel, useFighterKit } from './fighterKit';
import { KitNode, KitRole } from './kitPlan';

const TEAM = 0x3a8dff;
const PIECE_SIZE = 0.1;

/** A model shaped like the store's kit: a node per piece holding one mesh per role, materials named by role. */
function standInModel(): THREE.Group {
  const root = new THREE.Group();
  for (const node of Object.values(KitNode)) {
    const group = new THREE.Group();
    group.name = node;
    group.position.set(1, 2, 3);
    for (const role of [KitRole.Cloth, KitRole.Skin]) {
      const material = new THREE.MeshBasicMaterial();
      material.name = role;
      group.add(new THREE.Mesh(new THREE.BoxGeometry(PIECE_SIZE, PIECE_SIZE, PIECE_SIZE).toNonIndexed(), material));
    }
    root.add(group);
  }
  return root;
}

function rigFor(id: string): FighterRig {
  const def = ROSTER.find((f) => f.id === id);
  if (!def) throw new RosterDataError(`No fighter ${id}`);
  return buildFighterRig(def, toneOf(id), new THREE.Texture(), creditFor(id), TEAM);
}

function vertexCount(rig: FighterRig): number {
  const body = rig.root.children.find((o): o is THREE.SkinnedMesh => o instanceof THREE.SkinnedMesh && o.material instanceof THREE.MeshToonMaterial);
  return body?.geometry.getAttribute('position').count ?? 0;
}

afterEach(() => useFighterKit(null));

describe('fighter kit', () => {
  it('splits a model into node surfaces in the node frame, tagged by role', () => {
    const kit = kitFromModel(standInModel());
    expect([...kit.keys()].sort()).toEqual(Object.values(KitNode).sort());
    const torso = kit.get(KitNode.TorsoSuit) ?? [];
    expect(torso.map((s) => s.role).sort()).toEqual([KitRole.Cloth, KitRole.Skin]);
    torso[0].geometry.computeBoundingBox();
    expect(torso[0].geometry.boundingBox?.min.x).toBeCloseTo(-PIECE_SIZE / 2, 6);
  });

  it('builds every roster fighter from the kit into one body and its hull', () => {
    useFighterKit(kitFromModel(standInModel()));
    for (const f of ROSTER) {
      const rig = rigFor(f.id);
      expect(rig.root.children.filter((o) => o instanceof THREE.SkinnedMesh).length, f.id).toBe(2);
      expect(vertexCount(rig), f.id).toBeGreaterThan(0);
    }
  });

  it('draws a suit from kit pieces instead of primitive capsules and flat lapels', () => {
    const primitive = vertexCount(rigFor('winston-churchill'));
    useFighterKit(kitFromModel(standInModel()));
    const sculpted = vertexCount(rigFor('winston-churchill'));
    expect(sculpted).not.toBe(primitive);
  });
});
