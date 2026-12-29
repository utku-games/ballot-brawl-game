/**
 * Render statistics for the review captures: how many distinct materials the scene draws with, and how many shader
 * programs and render pipelines the renderer has compiled.
 * Materials that share a look should share one material, and materials whose node graphs differ only in uniforms should
 * share programs, so these counts show whether the WebGPU port keeps pipelines shared and compiles nothing during play.
 * uniqueMaterials is the pure count; each renderer session supplies its own program and pipeline readers.
 */
import type * as THREE from 'three';

/** Distinct materials and compiled programs and pipelines at one moment. */
export interface RenderStats {
  materials: number;
  programs: number;
  pipelines: number;
}

/** The number of distinct materials on the meshes, points and sprites under `root`. */
export function uniqueMaterials(root: THREE.Object3D): number {
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const material = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!material) return;
    for (const m of Array.isArray(material) ? material : [material]) seen.add(m);
  });
  return seen.size;
}
