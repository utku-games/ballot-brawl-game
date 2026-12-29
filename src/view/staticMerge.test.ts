/**
 * Tests the static merge: plain meshes sharing a material and draw state merge into one, baked where they stood.
 * Named, transparent, animated-looking (user data) and differently shadowed meshes are left alone.
 * A lone mesh stays as it is, and multi-material meshes are never merged.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { isMergeable, mergeStaticMeshes } from './staticMerge';

function boxAt(material: THREE.Material, x: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  mesh.position.set(x, 0, 0);
  mesh.receiveShadow = true;
  return mesh;
}

describe('mergeStaticMeshes', () => {
  it('merges same-material boxes into one mesh baked at their places', () => {
    const material = new THREE.MeshStandardMaterial();
    const group = new THREE.Group();
    group.add(boxAt(material, -3), boxAt(material, 0), boxAt(material, 3));
    expect(mergeStaticMeshes(group)).toBe(2);
    expect(group.children).toHaveLength(1);
    const merged = group.children[0] as THREE.Mesh;
    expect(merged.material).toBe(material);
    expect(merged.receiveShadow).toBe(true);
    expect(merged.parent).toBe(group);
    merged.geometry.computeBoundingBox();
    const box = merged.geometry.boundingBox as THREE.Box3;
    expect(box.min.x).toBeCloseTo(-3.5);
    expect(box.max.x).toBeCloseTo(3.5);
    expect(merged.geometry.groups).toHaveLength(0);
  });

  it('keeps one mesh per material and draw state', () => {
    const a = new THREE.MeshStandardMaterial();
    const b = new THREE.MeshStandardMaterial();
    const group = new THREE.Group();
    const caster = boxAt(a, 6);
    caster.castShadow = true;
    group.add(boxAt(a, 0), boxAt(a, 1), boxAt(b, 2), boxAt(b, 3), caster);
    expect(mergeStaticMeshes(group)).toBe(2);
    expect(group.children).toHaveLength(3);
    expect(group.children).toContain(caster);
  });

  it('leaves named, flagged, transparent and lone meshes alone', () => {
    const material = new THREE.MeshStandardMaterial();
    const named = boxAt(material, 0);
    named.name = 'back_wall';
    const flagged = boxAt(material, 1);
    flagged.userData.spin = true;
    const glass = boxAt(new THREE.MeshStandardMaterial({ transparent: true }), 2);
    const glass2 = boxAt(glass.material as THREE.Material, 3);
    const lone = boxAt(new THREE.MeshStandardMaterial(), 4);
    const group = new THREE.Group();
    group.add(named, flagged, glass, glass2, lone);
    expect(mergeStaticMeshes(group)).toBe(0);
    expect(group.children).toEqual([named, flagged, glass, glass2, lone]);
  });

  it('refuses groups, instanced meshes and multi-material meshes', () => {
    const material = new THREE.MeshStandardMaterial();
    expect(isMergeable(new THREE.Group())).toBe(false);
    expect(isMergeable(new THREE.InstancedMesh(new THREE.BoxGeometry(), material, 2))).toBe(false);
    expect(isMergeable(new THREE.Mesh(new THREE.BoxGeometry(), [material, material]))).toBe(false);
    expect(isMergeable(boxAt(material, 0))).toBe(true);
  });
});
