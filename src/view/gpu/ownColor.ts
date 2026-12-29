/**
 * The colour a TSL patch starts from, bound to the patched material itself rather than to whichever material is drawing.
 * WebGPURenderer's shadow pass draws with its own override material and still reads the patched `colorNode` for alpha,
 * so a plain `materialColor` there would look up `color` on the shadow material, which has none, and fail.
 * Binding the colour and map references to the source material keeps the colour node valid in every pass.
 */
import type { Material, Node } from 'three/webgpu';
import { materialReference, vec4 } from 'three/tsl';

/** A material with the classic colour and photo map fields (every lit and basic node material has them). */
type Colored = Material & { color: unknown; map: unknown; colorNode: Node | null };

/** The material's own colour times its map, bound to `material`. */
export function ownColor(material: Colored): Node<'vec4'> {
  const color = vec4(materialReference('color', 'color', material) as unknown as Node<'vec3'>, 1);
  if (!material.map) return color;
  return color.mul(materialReference('map', 'texture', material) as unknown as Node<'vec4'>);
}

/** The colour before this patch: an earlier colour node if there is one, else the material's own colour and map. */
export function baseColorOf(material: Colored): Node<'vec4'> {
  return material.colorNode ? vec4(material.colorNode as Node<'vec4'>) : ownColor(material);
}
