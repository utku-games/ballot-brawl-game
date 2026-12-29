/**
 * The painted costume cloth on WebGPURenderer: the TSL port of costumePaint.ts's GLSL patch for MeshToonNodeMaterial.
 * It reads the shared cloth tile from three sides in the body's rest space (the raw position and normal attributes, before
 * skinning), adds a broad second read for big strokes, and scales the colour only where the cloth attribute is set.
 * The tile, repeats and strengths are costumePaint.ts's, and the material's earlier colour node is kept, so toon bands,
 * vertex colours and the rim light stay as they are.
 */
import type { MeshToonNodeMaterial, Node, Texture } from 'three/webgpu';
import { abs, attribute, float, materialColor, max, normalGeometry, normalize, positionGeometry, pow, texture, vec3, vec4 } from 'three/tsl';
import {
  BLEND_SHARPNESS, BROAD_AMOUNT, BROAD_OFFSET, BROAD_SCALE, CLOTH_ATTRIBUTE, PAINT_AMOUNT, TILE_REPEAT_PER_M, costumeTileTexture,
} from '../costumePaint';

/** Keeps the weight sum away from zero. */
const MIN_WEIGHT_SUM = 0.0001;
/** The tile is grey round this level; texels above it lighten, below it darken. */
const TILE_MID = 0.5;
/** A texel's distance from mid grey spans half the range, so it is doubled before the strength applies. */
const SPAN = 2;

const painted = new WeakSet<MeshToonNodeMaterial>();

/** One triplanar read of `tile` at rest-space point `p`, blended by the weights `w`. */
function triplanar(tile: Texture, p: Node<'vec3'>, w: Node<'vec3'>): Node<'float'> {
  return texture(tile, p.zy).r.mul(w.x).add(texture(tile, p.xz).r.mul(w.y)).add(texture(tile, p.xy).r.mul(w.z));
}

/** The colour gain of the paint at this fragment: 1 off the cloth, 1 plus the two reads on it. */
export function costumeGain(tile: Texture): Node<'float'> {
  const p = positionGeometry.mul(TILE_REPEAT_PER_M);
  const w0 = pow(abs(normalize(normalGeometry)), vec3(BLEND_SHARPNESS));
  const w = w0.div(max(w0.x.add(w0.y).add(w0.z), MIN_WEIGHT_SUM));
  const fine = triplanar(tile, p, w).sub(TILE_MID);
  const broad = triplanar(tile, p.mul(BROAD_SCALE).add(vec3(...BROAD_OFFSET)), w).sub(TILE_MID);
  const paint = fine.mul(SPAN * PAINT_AMOUNT).add(broad.mul(SPAN * BROAD_AMOUNT));
  return float(1).add(paint.mul(attribute<'float'>(CLOTH_ATTRIBUTE, 'float')));
}

/** Adds the painted cloth to a vertex-painted fighter node material, once; its geometry needs the cloth attribute. */
export function addGpuCostumePaint(material: MeshToonNodeMaterial): void {
  if (painted.has(material)) return;
  painted.add(material);
  const base = vec4((material.colorNode as Node<'vec4'> | null) ?? (materialColor as unknown as Node<'vec4'>));
  material.colorNode = vec4(base.rgb.mul(costumeGain(costumeTileTexture())), base.a);
  material.needsUpdate = true;
}
