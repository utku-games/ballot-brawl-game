/**
 * Tests how the TSL ink hulls attach to their materials: back-face node materials in the hull inks, a vertex node that
 * holds the hull width, one shared material per kind, and inkHull.ts handing them out when the node ports are installed.
 * They need no GPU; the look itself is compared on GPU captures (docs/webgpu-port.md).
 * The ports are cleared after each test, so other tests keep the WebGL path.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BackSide, MeshBasicNodeMaterial } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { CROWD_HULL_INK, CROWD_HULL_WIDTH, HULL_INK, HULL_WIDTH, addInstancedHull, crowdHullMaterial, hullMaterial } from '../inkHull';
import { clearNodePorts, installNodePorts } from '../nodePorts';
import { GPU_NODE_PORTS } from './gpuSession';
import { createGpuHull, gpuCrowdHullMaterial, gpuHullMaterial } from './tslInkHull';
import { valuesHeld } from './nodeGraph';

afterEach(() => clearNodePorts());

describe('TSL ink hulls', () => {
  it('draw back faces in the fighter ink with the width in the vertex node', () => {
    const material = gpuHullMaterial();
    expect(material).toBeInstanceOf(MeshBasicNodeMaterial);
    expect(material.side).toBe(BackSide);
    expect(material.color.getHex()).toBe(new THREE.Color(HULL_INK).getHex());
    expect(material.vertexNode).not.toBeNull();
    expect(valuesHeld(material.vertexNode as Node)).toContain(HULL_WIDTH);
  });

  it('share one material per kind, the crowd thinner and softer than the fighters', () => {
    expect(gpuHullMaterial()).toBe(gpuHullMaterial());
    const crowd = gpuCrowdHullMaterial();
    expect(crowd).toBe(gpuCrowdHullMaterial());
    expect(crowd).not.toBe(gpuHullMaterial());
    expect(crowd.color.getHex()).toBe(new THREE.Color(CROWD_HULL_INK).getHex());
    expect(valuesHeld(crowd.vertexNode as Node)).toContain(CROWD_HULL_WIDTH);
  });

  it('keep the width in a uniform that can be tuned later', () => {
    const hull = createGpuHull(HULL_INK, HULL_WIDTH);
    hull.width.value = HULL_WIDTH * 2;
    expect(valuesHeld(hull.material.vertexNode as Node)).toContain(HULL_WIDTH * 2);
  });

  it('come out of inkHull.ts on node sessions and the GLSL hulls otherwise', () => {
    expect(hullMaterial()).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(hullMaterial().onBeforeCompile).toBeTypeOf('function');
    installNodePorts(GPU_NODE_PORTS);
    expect(hullMaterial()).toBe(gpuHullMaterial());
    expect(crowdHullMaterial()).toBe(gpuCrowdHullMaterial());
  });

  it('give an instanced crowd layer a node hull sharing its instance matrices', () => {
    installNodePorts(GPU_NODE_PORTS);
    const group = new THREE.Group();
    const layer = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 3);
    group.add(layer);
    const hull = addInstancedHull(layer);
    expect(hull.material).toBe(gpuCrowdHullMaterial());
    expect(hull.instanceMatrix).toBe(layer.instanceMatrix);
    expect(hull.parent).toBe(group);
  });
});
