/**
 * Tests how the TSL costume paint attaches to a fighter's toon node material: it wraps the earlier colour node, reads the
 * cloth attribute and the shared cloth tile, applies once, and is what costumePaint.ts picks for a node material.
 * Classic materials keep the GLSL patch, and a node material without the session's ports is refused.
 * They need no GPU; the paint itself is compared on GPU captures.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MeshToonNodeMaterial } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { vec4 } from 'three/tsl';
import { CLOTH_ATTRIBUTE, addCostumePaint, costumeTileTexture } from '../costumePaint';
import { RenderSetupError } from '../../core/errors';
import { clearNodePorts, installNodePorts } from '../nodePorts';
import { GPU_NODE_PORTS } from './gpuSession';
import { addGpuCostumePaint } from './tslCostumePaint';
import { attributesRead, nodesUnder, valuesHeld } from './nodeGraph';

afterEach(() => clearNodePorts());

describe('TSL costume paint', () => {
  it('sets a colour node that reads the cloth mask, the rest position and the cloth tile', () => {
    const material = new MeshToonNodeMaterial({ vertexColors: true });
    addGpuCostumePaint(material);
    const color = material.colorNode as Node;
    expect(color).not.toBeNull();
    expect(attributesRead(color)).toEqual(new Set([CLOTH_ATTRIBUTE, 'position', 'normal']));
    expect(valuesHeld(color)).toContain(costumeTileTexture());
    expect(material.vertexColors).toBe(true);
  });

  it('keeps an earlier colour node and applies once', () => {
    const material = new MeshToonNodeMaterial();
    const earlier = vec4(1, 0, 0, 1);
    material.colorNode = earlier;
    addGpuCostumePaint(material);
    const painted = material.colorNode;
    expect(nodesUnder(painted as Node)).toContain(earlier);
    addGpuCostumePaint(material);
    expect(material.colorNode).toBe(painted);
  });

  it('is what addCostumePaint applies to a node material on a node session', () => {
    installNodePorts(GPU_NODE_PORTS);
    const material = new MeshToonNodeMaterial();
    addCostumePaint(material);
    expect(material.colorNode).not.toBeNull();
  });

  it('leaves classic materials on the GLSL patch and refuses a node material without ports', () => {
    const classic = new THREE.MeshToonMaterial();
    addCostumePaint(classic);
    expect(classic.onBeforeCompile).toBeTypeOf('function');
    expect(() => addCostumePaint(new MeshToonNodeMaterial())).toThrow(RenderSetupError);
  });
});
