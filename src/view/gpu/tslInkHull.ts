/**
 * The ink hull outline on WebGPURenderer: the TSL port of inkHull.ts's two GLSL vertex patches for fighters and the crowd.
 * Each hull is a back-face MeshBasicNodeMaterial whose vertex output pushes the view-space position out along the view
 * normal by the hull width times the view depth, so the line keeps an even few pixels at any framing, as on WebGL.
 * Skinning and instancing run before the push (three applies both to the local position and normal first), so one node
 * serves the skinned fighters and the instanced crowd; the widths and inks are inkHull.ts's constants.
 */
import { BackSide, MeshBasicNodeMaterial } from 'three/webgpu';
import type { Node, UniformNode } from 'three/webgpu';
import { cameraProjectionMatrix, normalLocal, positionView, transformNormalToView, uniform, vec4 } from 'three/tsl';
import { CROWD_HULL_INK, CROWD_HULL_WIDTH, HULL_INK, HULL_WIDTH } from '../inkHull';

/** A hull material and the uniform that holds its width, for tests and tuning. */
export interface GpuHull {
  material: MeshBasicNodeMaterial;
  width: UniformNode<'float'>;
}

/** Clip-space position of the vertex pushed along its view normal by `width` times its view depth. */
export function hullVertex(width: Node<'float'>): Node<'vec4'> {
  const view = positionView;
  const normal = transformNormalToView(normalLocal).normalize();
  return cameraProjectionMatrix.mul(vec4(view.add(normal.mul(width).mul(view.z.negate())), 1));
}

/** A new back-face hull material in `ink` with the depth-scaled push of `width`. */
export function createGpuHull(ink: number, width: number): GpuHull {
  const widthNode = uniform(width);
  const material = new MeshBasicNodeMaterial({ color: ink, side: BackSide });
  material.vertexNode = hullVertex(widthNode);
  return { material, width: widthNode };
}

let fighterHull: GpuHull | null = null;
let crowdHull: GpuHull | null = null;

/** The one fighter hull all fighters share, like hullMaterial(); it is never disposed with a fighter. */
export function gpuHullMaterial(): MeshBasicNodeMaterial {
  fighterHull ??= createGpuHull(HULL_INK, HULL_WIDTH);
  return fighterHull.material;
}

/** The crowd's thinner, softer hull, shared by every instanced crowd layer, like crowdHullMaterial(). */
export function gpuCrowdHullMaterial(): MeshBasicNodeMaterial {
  crowdHull ??= createGpuHull(CROWD_HULL_INK, CROWD_HULL_WIDTH);
  return crowdHull.material;
}
