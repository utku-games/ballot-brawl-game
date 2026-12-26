/**
 * Tests which surfaces take the prop finish: opaque standard props do, glowing screens, see-through overlays and pictures do not.
 * It checks that floors and walls are told apart from props by size, and that a material shared with a floor is left alone.
 * Builds materials and meshes in memory only; shaders are never compiled, so no WebGL is needed.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FINISH_FLAG, MappedSurfaces, finishProps, isSetSurface, propFinishTakes } from './propFinish';

const NONE: ReadonlySet<THREE.Material> = new Set();
const GLOW = 0xff8800;

function boxMesh(w: number, h: number, d: number, material: THREE.Material): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
}

describe('propFinishTakes', () => {
  it('takes plain standard surfaces and skips glows, overlays and other material kinds', () => {
    expect(propFinishTakes(new THREE.MeshStandardMaterial(), NONE, MappedSurfaces.Skip)).toBe(true);
    expect(propFinishTakes(new THREE.MeshStandardMaterial({ emissive: GLOW }), NONE, MappedSurfaces.Skip)).toBe(false);
    expect(propFinishTakes(new THREE.MeshStandardMaterial({ transparent: true }), NONE, MappedSurfaces.Skip)).toBe(false);
    expect(propFinishTakes(new THREE.MeshToonMaterial(), NONE, MappedSurfaces.Skip)).toBe(false);
  });

  it('takes textured surfaces only when asked, and never a screen picture', () => {
    const mapped = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
    expect(propFinishTakes(mapped, NONE, MappedSurfaces.Skip)).toBe(false);
    expect(propFinishTakes(mapped, NONE, MappedSurfaces.Finish)).toBe(true);
    const screen = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
    screen.name = 'screen';
    expect(propFinishTakes(screen, NONE, MappedSurfaces.Finish)).toBe(false);
  });
});

describe('isSetSurface', () => {
  it('tells floors and walls from props by size', () => {
    expect(isSetSurface(new THREE.Vector3(20, 0.3, 10))).toBe(true);
    expect(isSetSurface(new THREE.Vector3(30, 7, 0.5))).toBe(true);
    expect(isSetSurface(new THREE.Vector3(22, 0.5, 0.9))).toBe(false);
    expect(isSetSurface(new THREE.Vector3(1.2, 0.9, 0.6))).toBe(false);
  });
});

describe('finishProps', () => {
  it('finishes props once and leaves skipped and floor-shared materials alone', () => {
    const prop = new THREE.MeshStandardMaterial();
    const shared = new THREE.MeshStandardMaterial();
    const skipped = new THREE.MeshStandardMaterial();
    const root = new THREE.Group();
    root.add(boxMesh(1, 1, 1, prop), boxMesh(1, 1, 1, prop), boxMesh(1, 1, 1, shared), boxMesh(20, 0.2, 10, shared), boxMesh(1, 1, 1, skipped));
    finishProps(root, new Set([skipped]), MappedSurfaces.Skip);
    expect(prop.userData[FINISH_FLAG]).toBe(true);
    expect(shared.userData[FINISH_FLAG]).toBeUndefined();
    expect(skipped.userData[FINISH_FLAG]).toBeUndefined();
  });
});
