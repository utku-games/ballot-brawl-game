/**
 * Inverted-hull ink outline for fighters and the instanced crowd: a back-face copy of the body pushed out along its normals.
 * The push grows with distance from the camera, so the line stays an even few pixels thick at any framing.
 * The hull shares the body's geometry and skeleton, so it costs one extra draw call and follows every pose; on
 * WebGPURenderer the session's node ports supply the TSL hulls (gpu/tslInkHull.ts) in place of these GLSL patches.
 */
import * as THREE from 'three';
import { nodePorts } from './nodePorts';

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
export function hullMaterial(): THREE.Material {
  const ports = nodePorts();
  if (ports) return ports.hullMaterial();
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

let sharedCrowd: THREE.MeshBasicMaterial | null = null;
const CROWD_HULL_NAME = 'crowd_ink_hull';
/** The crowd's outline: a softer plum-grey ink, so spectators keep a drawn edge without the fighters' heavy toy outline. */
export const CROWD_HULL_INK = 0x3a3040;
/** The crowd's outline width: a bit under half the fighters', about 2 px at 720 p. */
export const CROWD_HULL_WIDTH = 0.002;

/** The hull material for instanced crowd layers: a thinner, softer ink, with normals turned by each instance's matrix. */
export function crowdHullMaterial(): THREE.Material {
  const ports = nodePorts();
  if (ports) return ports.crowdHullMaterial();
  if (sharedCrowd) return sharedCrowd;
  const material = new THREE.MeshBasicMaterial({ color: CROWD_HULL_INK, side: THREE.BackSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.hullWidth = { value: CROWD_HULL_WIDTH };
    shader.vertexShader = `uniform float hullWidth;\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec3 hullNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
      mvPosition.xyz += hullNormal * hullWidth * -mvPosition.z;
      gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  material.customProgramCacheKey = () => CROWD_HULL_NAME;
  sharedCrowd = material;
  return material;
}

/** An ink hull for an instanced crowd layer, sharing its geometry and its instance matrices, so it moves with it. */
export function addInstancedHull(layer: THREE.InstancedMesh): THREE.InstancedMesh {
  const hull = new THREE.InstancedMesh(layer.geometry, crowdHullMaterial(), layer.count);
  hull.instanceMatrix = layer.instanceMatrix;
  hull.name = CROWD_HULL_NAME;
  hull.frustumCulled = false;
  hull.castShadow = false;
  layer.parent?.add(hull);
  return hull;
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
