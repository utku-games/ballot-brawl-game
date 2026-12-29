/**
 * Tests the node session's wiring into the material builders: fighter toon materials become toon node materials with the
 * engine's TSL rim light, hit effects draw their pools through the GPU particle view, and both keep the classic WebGL
 * materials when no ports are installed.
 * The ports are cleared after each test, so the rest of the suite keeps the WebGL path.
 * They need no GPU; renderer creation itself is covered by the captures.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MeshToonNodeMaterial } from 'three/webgpu';
import { HitEffects } from '../hitEffects';
import { clearNodePorts, installNodePorts, isNodeMaterial, nodePorts } from '../nodePorts';
import { createFighterMaterial } from '../toonMaterials';
import { GPU_NODE_PORTS } from './gpuSession';

const BANDS = { steps: 3, shadowLevel: 0.5 };

afterEach(() => clearNodePorts());

describe('GPU session ports', () => {
  it('make fighter materials toon node materials with the rim light on node sessions', () => {
    installNodePorts(GPU_NODE_PORTS);
    expect(nodePorts()).toBe(GPU_NODE_PORTS);
    const material = createFighterMaterial(0x224488, BANDS);
    expect(material).toBeInstanceOf(MeshToonNodeMaterial);
    expect(isNodeMaterial(material as THREE.Material)).toBe(true);
    expect((material as MeshToonNodeMaterial).emissiveNode).not.toBeNull();
    expect(material.gradientMap).toBeInstanceOf(THREE.DataTexture);
  });

  it('keep classic toon materials with the GLSL rim on WebGL sessions', () => {
    const material = createFighterMaterial(0x224488, BANDS);
    expect(material).toBeInstanceOf(THREE.MeshToonMaterial);
    expect(isNodeMaterial(material as THREE.Material)).toBe(false);
  });

  it('add the particle pools to the scene through the GPU view on node sessions', () => {
    installNodePorts(GPU_NODE_PORTS);
    const scene = new THREE.Scene();
    const effects = new HitEffects(scene);
    expect(scene.children.some((o) => o instanceof THREE.Points)).toBe(false);
    expect(scene.children.length).toBe(2);
    effects.dispose();
    expect(scene.children.length).toBe(0);
  });

  it('add the classic points on WebGL sessions', () => {
    const scene = new THREE.Scene();
    new HitEffects(scene).dispose();
    const kept = new THREE.Scene();
    new HitEffects(kept);
    expect(kept.children.every((o) => o instanceof THREE.Points)).toBe(true);
  });
});
