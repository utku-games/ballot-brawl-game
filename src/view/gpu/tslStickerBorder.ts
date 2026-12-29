/**
 * The paper sticker border on WebGPURenderer: the TSL port of stickerBorder.ts's GLSL map patch for a head card's node material.
 * Where the photo is transparent but any sample on the small ring round the pixel is opaque, the pixel turns paper,
 * so the border follows the photo's smooth cut-out edge at no extra mesh or draw call, exactly as on WebGL.
 * The ring offsets are the pure borderOffsets, and the paper and photo are picked with select, so no texture read sits in a branch.
 */
import type { Color, MeshStandardNodeMaterial, Node, Texture } from 'three/webgpu';
import { float, materialReference, max, select, texture, uniform, uv, vec2, vec4 } from 'three/tsl';
import { InvalidStateError } from '../../core/errors';
import { OPAQUE, borderOffsets, type StickerBorder } from '../stickerBorder';

const bordered = new WeakSet<MeshStandardNodeMaterial>();

/** The photo texel, or paper where the photo is clear but the ring round it touches the photo. */
export function stickerTexel(map: Texture, border: Readonly<StickerBorder>, paper: Node<'color'>): Node<'vec4'> {
  const at = uv();
  const photo = texture(map, at);
  let ring: Node<'float'> = float(0);
  for (const [du, dv] of borderOffsets(border.samples, border.width)) ring = max(ring, texture(map, at.add(vec2(du, dv))).a);
  const isPaper = photo.a.lessThan(OPAQUE).and(ring.greaterThanEqual(OPAQUE));
  return select(isPaper, vec4(paper, 1), photo);
}

/**
 * Adds the sticker border to a node material that draws the photo through its map, once. The material colour still
 * tints the texel, as the GLSL `diffuseColor *= sampledDiffuseColor` does, and three multiplies in the opacity after the
 * colour node; throws InvalidStateError without a map.
 */
export function addGpuStickerBorder(material: MeshStandardNodeMaterial, border: Readonly<StickerBorder>, paper: Color): void {
  if (bordered.has(material)) return;
  if (!material.map) throw new InvalidStateError('The sticker border needs the photo in the material map');
  bordered.add(material);
  const tint = vec4(materialReference('color', 'color', material) as unknown as Node<'vec3'>, 1);
  material.colorNode = tint.mul(stickerTexel(material.map, border, uniform(paper)));
  material.needsUpdate = true;
}
