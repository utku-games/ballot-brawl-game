/**
 * Inverted-hull ink outline for fighters: a back-face copy of the merged body pushed out along its normals.
 * The push grows with distance from the camera, so the line stays an even few pixels thick at any framing.
 * The hull shares the body's geometry and skeleton, so it costs one extra draw call and follows every pose.
 */
import * as THREE from 'three';

/** Ink colour of the outline, the same plum-black as the screen outlines. */
export const HULL_INK = 0x1a1220;
/**
 * Outline width as a share of view depth: about 4 px at 720 p with the 40 degree field of view.
 * Width in pixels = share * (viewport height / 2) / tan(fov / 2) = 0.0045 * 360 / 0.364.
 */
export const HULL_WIDTH = 0.0045;
const HULL_NAME = 'ink_hull';

let shared: THREE.MeshBasicMaterial | null = null;

/** The one hull material all fighters share; it is never disposed with a fighter. */
export function hullMaterial(): THREE.MeshBasicMaterial {
  if (shared) return shared;
  const material = new THREE.MeshBasicMaterial({ color: HULL_INK, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.hullWidth = { value: HULL_WIDTH };
    shader.vertexShader = `uniform float hullWidth;\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec3 hullNormal = normalize(normalMatrix * objectNormal);
      mvPosition.xyz += hullNormal * hullWidth * -mvPosition.z;
      gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  material.customProgramCacheKey = () => HULL_NAME;
  shared = material;
  return material;
}

/** Adds an ink hull beside a merged skinned body, bound to the same skeleton; returns it. */
export function addInkHull(body: THREE.SkinnedMesh): THREE.SkinnedMesh {
  const hull = new THREE.SkinnedMesh(body.geometry, hullMaterial());
  hull.name = HULL_NAME;
  hull.frustumCulled = false;
  hull.castShadow = false;
  body.parent?.add(hull);
  hull.bind(body.skeleton, body.bindMatrix);
  return hull;
}
