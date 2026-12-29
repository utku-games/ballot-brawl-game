/**
 * Tests the distinct-material count the review captures record next to the program and pipeline counts.
 * A material shared by several meshes counts once, multi-material meshes count each material, and objects without a
 * material are skipped.
 * It runs on plain three.js objects, with no renderer.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { uniqueMaterials } from './renderStats';

describe('uniqueMaterials', () => {
  it('counts shared materials once and each material of a multi-material mesh', () => {
    const shared = new THREE.MeshBasicMaterial();
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), shared), new THREE.Mesh(new THREE.BoxGeometry(), shared));
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), [shared, new THREE.MeshStandardMaterial()]));
    root.add(new THREE.Group());
    expect(uniqueMaterials(root)).toBe(2);
  });
});
