/**
 * Tests that a patch's base colour is bound to the patched material, not to whichever material draws.
 * WebGPURenderer's shadow pass reads the patched colour node from its own override material, which has no colour, so an
 * unbound reference there fails at the first frame; these checks catch that without a GPU.
 * They also check that an earlier colour node is kept and that the photo map is folded in only when there is one.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MeshStandardNodeMaterial, MeshToonNodeMaterial } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { vec4 } from 'three/tsl';
import { baseColorOf, ownColor } from './ownColor';
import { nodesUnder } from './nodeGraph';

/** The materials the reference nodes under `root` are bound to. */
function boundTo(root: Node): unknown[] {
  return nodesUnder(root).map((n) => (n as Node & { material?: unknown }).material).filter((m) => m !== undefined && m !== null);
}

describe('ownColor', () => {
  it('binds the colour reference to the material itself', () => {
    const material = new MeshToonNodeMaterial({ color: 0x336699 });
    const bound = boundTo(ownColor(material));
    expect(bound.length).toBeGreaterThan(0);
    expect(bound.every((m) => m === material)).toBe(true);
  });

  it('folds the map in only when the material has one', () => {
    const plain = new MeshStandardNodeMaterial();
    const mapped = new MeshStandardNodeMaterial({ map: new THREE.Texture() });
    expect(boundTo(ownColor(mapped)).length).toBeGreaterThan(boundTo(ownColor(plain)).length);
  });

  it('keeps an earlier colour node', () => {
    const material = new MeshStandardNodeMaterial();
    const earlier = vec4(0, 1, 0, 1);
    material.colorNode = earlier;
    expect(nodesUnder(baseColorOf(material))).toContain(earlier);
  });
});
