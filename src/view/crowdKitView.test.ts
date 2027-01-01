/**
 * Tests for the pure colour rules of the kit crowd.
 * Faces are drawn in the spectator's own skin, darkened, instead of black dots.
 * Heads are drawn smaller than the kit's, and every spectator carries both a calm and an arms-up body to switch between.
 * Bodies of every shape share one batched mesh per paint role, so adding body shapes adds no draw calls.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { seatsOnBenches, SKIN_TONES, SUIT_COLORS } from './crowdLayout';
import { liftDark, luminance } from './inkFloor';
import {
  bodyFor, CROWD_HEAD_SCALE, DARK_SKIN_FEATURE_SHARE, FACE_FEATURE_FLOOR, FACE_SHADE, faceShade, floorFor, KitCrowd, nodesOf,
} from './crowdKitView';
import { SpectatorNode, SpectatorRole, type SpectatorKit } from './spectatorKit';

describe('kit crowd faces and heads', () => {
  it('darkens each skin tone channel by FACE_SHADE', () => {
    expect(faceShade(0xc8a080)).toBe((Math.round(0xc8 * FACE_SHADE) << 16) | (Math.round(0xa0 * FACE_SHADE) << 8) | Math.round(0x80 * FACE_SHADE));
    expect(faceShade(0x000000)).toBe(0);
  });

  it('keeps faces visible but softer than black', () => {
    expect(faceShade(0xf1c7a6)).toBeGreaterThan(0x202020);
  });

  it('keeps face features at most half as bright as the skin on every skin tone', () => {
    const lifted = (hex: number, role: SpectatorRole, skin: number): number => {
      const c = new THREE.Color().setHex(hex);
      return luminance(liftDark([c.r, c.g, c.b], floorFor(role, SpectatorNode.Head, skin)));
    };
    for (const skin of SKIN_TONES) {
      expect(lifted(faceShade(skin), SpectatorRole.Shade, skin)).toBeLessThan(lifted(skin, SpectatorRole.Skin, skin) / 2);
    }
  });

  it('floors only head features low, other surfaces keep the crowd floor', () => {
    const skin = SKIN_TONES[0];
    expect(floorFor(SpectatorRole.Shade, SpectatorNode.Head, skin)).toBeLessThan(floorFor(SpectatorRole.Skin, SpectatorNode.Head, skin));
    expect(floorFor(SpectatorRole.Shade, SpectatorNode.Hat, skin)).toBe(floorFor(SpectatorRole.Skin, SpectatorNode.Head, skin));
  });

  it('softens face features on the two darkest skin tones only', () => {
    const featureFloors = SKIN_TONES.map((skin) => floorFor(SpectatorRole.Shade, SpectatorNode.Head, skin));
    const darkest = [...SKIN_TONES].sort((a, b) => a - b).slice(0, 2);
    expect(featureFloors.filter((f) => f > FACE_FEATURE_FLOOR)).toHaveLength(2);
    for (const skin of darkest) expect(floorFor(SpectatorRole.Shade, SpectatorNode.Head, skin)).toBeGreaterThan(FACE_FEATURE_FLOOR);
    expect(DARK_SKIN_FEATURE_SHARE).toBeLessThan(0.5);
  });

  it('draws heads smaller than the kit size', () => {
    expect(CROWD_HEAD_SCALE).toBeGreaterThan(0.6);
    expect(CROWD_HEAD_SCALE).toBeLessThan(1);
  });
});

describe('kit crowd bodies', () => {
  const seats = seatsOnBenches([{ top: 0.5, z: -5 }], 6, 0.75, [], SUIT_COLORS);

  it('gives every spectator an arms-up body, a head and hair', () => {
    for (const seat of seats) {
      const nodes = nodesOf(seat);
      expect(nodes).toContain(bodyFor(seat, true));
      expect(nodes).toContain(bodyFor(seat, false));
      expect(nodes).toContain(SpectatorNode.Head);
      expect(new Set(nodes).size).toBe(nodes.length);
    }
  });

  it('switches calm spectators to a different body when they cheer', () => {
    for (const seat of seats.filter((s) => !s.look.cheer)) expect(bodyFor(seat, true)).not.toBe(bodyFor(seat, false));
  });
});

/** A tiny stand-in kit: every node gets a box per role, except shirts, which only the plain seated body has. */
function fakeKit(): SpectatorKit {
  const kit = new Map<SpectatorNode, Map<SpectatorRole, THREE.BufferGeometry>>();
  for (const node of Object.values(SpectatorNode)) {
    const roles = new Map<SpectatorRole, THREE.BufferGeometry>();
    for (const role of [SpectatorRole.Cloth, SpectatorRole.Trim, SpectatorRole.Skin, SpectatorRole.Hair, SpectatorRole.Shade]) roles.set(role, new THREE.BoxGeometry().toNonIndexed());
    if (node === SpectatorNode.Seated) roles.set(SpectatorRole.Shirt, new THREE.BoxGeometry().toNonIndexed());
    kit.set(node, roles);
  }
  return kit;
}

describe('kit crowd batching', () => {
  const seats = seatsOnBenches([{ top: 0.5, z: -5 }, { top: 1, z: -6 }], 8, 0.75, [], SUIT_COLORS);

  it('draws every body shape in one batched mesh per paint role', () => {
    const crowd = new KitCrowd(fakeKit(), seats, true);
    const batched = crowd.group.children.filter((c): c is THREE.BatchedMesh => c instanceof THREE.BatchedMesh);
    expect(batched.map((m) => m.name).sort()).toEqual(Object.values(SpectatorRole).map((r) => `crowd_bodies_${r}`).sort());
    const bodyShapes = new Set(seats.flatMap((s) => [bodyFor(s, false), bodyFor(s, true)]));
    expect(bodyShapes.size).toBeGreaterThan(4);
    for (const m of batched) expect(m.instanceCount).toBe(seats.length);
  });

  it('hides a body where its shape lacks the role and switches shapes when people cheer', () => {
    const crowd = new KitCrowd(fakeKit(), seats, true);
    const shirts = crowd.group.children.find((c) => c.name === 'crowd_bodies_shirt') as THREE.BatchedMesh;
    const visible = (): number => seats.filter((_, i) => shirts.getVisibleAt(i)).length;
    const plain = seats.filter((s) => bodyFor(s, false) === SpectatorNode.Seated).length;
    expect(visible()).toBeLessThanOrEqual(plain);
    crowd.excite(1);
    crowd.animate(0.01, null);
    expect(visible()).toBe(0);
  });

  it('keeps one instanced mesh per body node and role where it cannot batch', () => {
    const crowd = new KitCrowd(fakeKit(), seats, false);
    expect(crowd.group.children.some((c) => c instanceof THREE.BatchedMesh)).toBe(false);
    const names = crowd.group.children.map((c) => c.name);
    for (const seat of seats) expect(names).toContain(`crowd_${bodyFor(seat, true)}_cloth`);
  });
});
