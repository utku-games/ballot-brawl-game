/**
 * Tests how the TSL prop finish attaches: colour and roughness nodes on a standard or physical node material that read the
 * edge attributes, vertex colours folded into the colour, one application per material, and finishProps swapping each
 * finished prop material for its shared node twin on node sessions while floors and walls keep their own materials.
 * The ports are cleared after each test, so the rest of the suite keeps the WebGL path.
 * They need no GPU; the finish itself is compared on GPU captures.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { BARY_ATTRIBUTE, CREASE_ATTRIBUTE } from '../propEdges';
import { FINISH_FLAG, MappedSurfaces, finishProps } from '../propFinish';
import { clearNodePorts, installNodePorts } from '../nodePorts';
import { GPU_NODE_PORTS, standardTwin } from './gpuSession';
import { addGpuPropFinish } from './tslPropFinish';
import { attributesRead } from './nodeGraph';

afterEach(() => clearNodePorts());

function prop(material: THREE.Material, size: number): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(size, size, size), material);
}

describe('TSL prop finish', () => {
  it('sets colour and roughness nodes that read the drawn-edge attributes, once', () => {
    const material = new MeshStandardNodeMaterial();
    addGpuPropFinish(material);
    expect(material.userData[FINISH_FLAG]).toBe(true);
    expect(attributesRead(material.colorNode as Node)).toEqual(new Set([BARY_ATTRIBUTE, CREASE_ATTRIBUTE]));
    const roughness = material.roughnessNode;
    expect(roughness).not.toBeNull();
    const color = material.colorNode;
    addGpuPropFinish(material);
    expect(material.colorNode).toBe(color);
    expect(material.roughnessNode).toBe(roughness);
  });

  it('folds vertex colours in before the edges, as the GLSL does', () => {
    const material = new MeshStandardNodeMaterial({ vertexColors: true });
    addGpuPropFinish(material);
    expect(material.vertexColors).toBe(false);
    expect(attributesRead(material.colorNode as Node).has('color')).toBe(false);
  });

  it('twins standard and physical materials once, keeping their look', () => {
    const source = new THREE.MeshPhysicalMaterial({ color: 0x336699, roughness: 0.4, clearcoat: 0.7, name: 'desk' });
    const twin = standardTwin(source) as MeshPhysicalNodeMaterial;
    expect(twin).toBeInstanceOf(MeshPhysicalNodeMaterial);
    expect(twin.color.getHex()).toBe(source.color.getHex());
    expect([twin.roughness, twin.clearcoat, twin.name]).toEqual([0.4, 0.7, 'desk']);
    expect(twin.uuid).not.toBe(source.uuid);
    expect(standardTwin(source)).toBe(twin);
    expect(standardTwin(new THREE.MeshStandardMaterial())).toBeInstanceOf(MeshStandardNodeMaterial);
  });

  it('swaps finished props for shared node twins on node sessions and leaves the floor alone', () => {
    installNodePorts(GPU_NODE_PORTS);
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33 });
    const floorMaterial = new THREE.MeshStandardMaterial();
    const root = new THREE.Group();
    const benches = [prop(wood, 1), prop(wood, 1)];
    const floor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, 10), floorMaterial);
    root.add(...benches, floor);
    finishProps(root, new Set(), MappedSurfaces.Skip);
    const twin = benches[0].material as unknown as MeshStandardNodeMaterial;
    expect(twin).toBeInstanceOf(MeshStandardNodeMaterial);
    expect(benches[1].material).toBe(benches[0].material);
    expect(twin.colorNode).not.toBeNull();
    expect(floor.material).toBe(floorMaterial);
    expect(benches[0].geometry.getAttribute(BARY_ATTRIBUTE)).toBeDefined();
  });

  it('twins a material an earlier call already finished, as shared store props are', () => {
    installNodePorts(GPU_NODE_PORTS);
    const shared = new THREE.MeshStandardMaterial();
    const first = new THREE.Group().add(prop(shared, 1));
    const second = new THREE.Group().add(prop(shared, 1));
    finishProps(first, new Set(), MappedSurfaces.Finish);
    finishProps(second, new Set(), MappedSurfaces.Finish);
    expect((second.children[0] as THREE.Mesh).material).toBe((first.children[0] as THREE.Mesh).material);
    expect((second.children[0] as THREE.Mesh).material).not.toBe(shared);
  });

  it('keeps the GLSL patch on WebGL sessions', () => {
    const wood = new THREE.MeshStandardMaterial();
    const root = new THREE.Group().add(prop(wood, 1));
    finishProps(root, new Set(), MappedSurfaces.Skip);
    expect((root.children[0] as THREE.Mesh).material).toBe(wood);
    expect(wood.onBeforeCompile).toBeTypeOf('function');
  });
});
