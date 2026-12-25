/**
 * Tests the Rooftop dressing on real Three.js groups, with no mocks: it adds exactly six meshes (three facades, the
 * merged piers, bulbs and wire), and none of them reaches the fighting slab.
 * The festoon wire hangs at full height at each pole and sags lowest midway between two poles.
 * The full Rooftop arena still builds with the dressing in it.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ARENA_HALF_DEPTH, ARENA_HALF_WIDTH } from '../core/arena';
import { ArenaKind, ARENA_STYLES } from './arenaKinds';
import { arenaMaterials } from './arenaKit';
import { buildArena } from './arenaModels';
import { dressRooftop, festoonHeight, type RooftopFrame } from './rooftopDressing';

const FRAME: RooftopFrame = {
  terraceTop: -1.2, terraceFrontZ: -12.5, terraceHalfWidth: 9, parapet: 0.45,
  sideTop: -3.5, sideInnerX: ARENA_HALF_WIDTH + 3.5, sideBackZ: -ARENA_HALF_DEPTH - 3.5, sideFrontZ: 4,
};

describe('the Rooftop dressing', () => {
  it('adds six meshes, all clear of the fighting slab', () => {
    const group = new THREE.Group();
    dressRooftop(group, FRAME, arenaMaterials(ARENA_STYLES[ArenaKind.Rooftop]));
    group.updateMatrixWorld(true);
    expect(group.children).toHaveLength(6);
    expect(group.children.map((c) => c.name).sort()).toEqual(
      ['facade_card', 'facade_card', 'facade_card', 'festoon_bulbs', 'festoon_wire', 'parapet_piers'],
    );
    for (const child of group.children) {
      const b = new THREE.Box3().setFromObject(child);
      const onSlab = b.max.z > -ARENA_HALF_DEPTH && b.min.z < ARENA_HALF_DEPTH && b.max.x > -ARENA_HALF_WIDTH && b.min.x < ARENA_HALF_WIDTH && b.max.y > 0;
      expect(onSlab, child.name).toBe(false);
    }
  });

  it('hangs the festoon full height at the poles and lowest between them', () => {
    const half = FRAME.terraceHalfWidth;
    const span = (half * 2) / 3;
    const atPole = festoonHeight(-half, half);
    const mid = festoonHeight(-half + span / 2, half);
    expect(mid).toBeLessThan(atPole);
    expect(festoonHeight(-half + span / 4, half)).toBeGreaterThan(mid);
  });

  it('builds the whole Rooftop arena', () => {
    const scene = buildArena(ArenaKind.Rooftop);
    const names = new Set<string>();
    scene.group.traverse((o) => names.add(o.name));
    expect(names.has('festoon_bulbs')).toBe(true);
    expect(names.has('facade_card')).toBe(true);
  });
});
