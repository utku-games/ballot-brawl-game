/**
 * Draws the paper-white sticker border round a photo head card inside the card's own shader, so it costs no extra mesh or
 * draw call and follows the photo's smooth cut-out edge instead of the card grid's stair steps.
 * Where the photo is transparent but any sample on a small ring around the pixel is opaque, the pixel becomes paper.
 * The ring offsets are pure (borderOffsets) and tested, and the patch chains with the rim light through the engine.
 */
import type * as THREE from 'three';
import { chainShaderPatch } from '@utku/engine';

export interface StickerBorder {
  /** Paper colour as a hex number (sRGB). */
  color: number;
  /** Border width in card texture coordinates (the card is 1 wide). */
  width: number;
  /** Samples round the ring: more gives a rounder edge. */
  samples: number;
}

/** Texture alpha above which a sample counts as photo. */
export const OPAQUE = 0.5;

/** Offsets (du, dv) evenly spread on a circle of the given radius, starting on the +u axis. */
export function borderOffsets(samples: number, radius: number): Array<[number, number]> {
  return Array.from({ length: samples }, (_, i) => {
    const a = (i / samples) * Math.PI * 2;
    return [Math.cos(a) * radius, Math.sin(a) * radius] as [number, number];
  });
}

function glslFloat(v: number): string {
  return Number.isInteger(v) ? `${v}.0` : `${v}`;
}

/** The replacement for three's map_fragment: photo where opaque, paper on the ring just outside it. */
function borderChunk(border: Readonly<StickerBorder>): string {
  const reads = borderOffsets(border.samples, border.width)
    .map(([u, v]) => `ring = max(ring, texture2D(map, vMapUv + vec2(${glslFloat(u)}, ${glslFloat(v)})).a);`)
    .join('\n');
  return `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  if (sampledDiffuseColor.a < ${glslFloat(OPAQUE)}) {
    float ring = 0.0;
    ${reads}
    if (ring >= ${glslFloat(OPAQUE)}) sampledDiffuseColor = vec4(stickerPaper, 1.0);
  }
  diffuseColor *= sampledDiffuseColor;
#endif`;
}

/** Adds the sticker border to a material that draws the photo through its map (MeshStandardMaterial and friends). */
export function addStickerBorder(material: THREE.Material, border: Readonly<StickerBorder>, paper: THREE.Color): void {
  const key = `sticker-border:${border.samples}:${border.width}`;
  chainShaderPatch(material, key, (shader) => {
    shader.uniforms.stickerPaper = { value: paper };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 stickerPaper;\nvoid main() {')
      .replace('#include <map_fragment>', borderChunk(border));
  });
}
