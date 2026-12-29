/**
 * Gives the merged fighter body its painted costume surface: the cloth tile from costumeTile.ts, projected from three sides in the body's rest space.
 * Only vertices the merge marked as cloth (suit, trim, accent and shirt) take the paint; skin, hair, shoes and held props stay flat.
 * The tile is one 64 x 64 grey texture made at load and shared by every fighter, and the paint only scales the base colour, so the toon bands stay intact.
 */
import * as THREE from 'three';
import type { MeshToonNodeMaterial } from 'three/webgpu';
import { chainShaderPatch } from '@utku/engine';
import { RenderSetupError } from '../core/errors';
import { COSTUME_TILE_SIZE, TILE_SEED, paintCostumeTile } from './costumeTile';
import type { FighterMaterial } from './toonMaterials';
import { isNodeMaterial, nodePorts } from './nodePorts';

/** Per-vertex cloth mask the fighter merge writes: 1 on costume cloth, 0 elsewhere. */
export const CLOTH_ATTRIBUTE = 'costumeCloth';
/** Tile repeats per metre of costume: about 30 cm a tile, close to one texel per screen pixel at the fight camera. */
export const TILE_REPEAT_PER_M = 3.2;
/** How far the fine tile moves the base colour either way at its darkest and lightest texels (0..1). */
export const PAINT_AMOUNT = 0.38;
/** A second, broad read of the same tile lays big brush strokes over the fine ones: its scale and strength. */
export const BROAD_SCALE = 0.31;
export const BROAD_AMOUNT = 0.3;
/** Sharpens the blend between the three projections, so no face shows a smeared mix of two. */
export const BLEND_SHARPNESS = 4;
/** The broad read is shifted by this rest-space offset, so its strokes do not line up with the fine ones. */
export const BROAD_OFFSET: readonly [number, number, number] = [0.37, 0.11, 0.53];
const PATCH_KEY = 'ballot-costume-paint-v1';

let tile: THREE.DataTexture | null = null;

/** The shared cloth tile texture, created on first use and never disposed. */
export function costumeTileTexture(): THREE.DataTexture {
  if (tile) return tile;
  const texture = new THREE.DataTexture(paintCostumeTile(COSTUME_TILE_SIZE, TILE_SEED), COSTUME_TILE_SIZE, COSTUME_TILE_SIZE, THREE.RedFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  tile = texture;
  return texture;
}

const VERTEX_HEAD = `attribute float ${CLOTH_ATTRIBUTE};
varying vec3 vCostumePos;
varying vec3 vCostumeNormal;
varying float vCostumeCloth;
`;

const VERTEX_BODY = `#include <begin_vertex>
vCostumePos = position * ${TILE_REPEAT_PER_M.toFixed(3)};
vCostumeNormal = normal;
vCostumeCloth = ${CLOTH_ATTRIBUTE};
`;

/** One triplanar read of the tile at a rest-space point, blended by the rest-space normal weights. */
const SAMPLE_GLSL = `float costumeSample(vec3 p, vec3 w) {
  return texture2D(costumeTile, p.zy).r * w.x + texture2D(costumeTile, p.xz).r * w.y + texture2D(costumeTile, p.xy).r * w.z;
}
`;

const FRAGMENT_HEAD = `uniform sampler2D costumeTile;
varying vec3 vCostumePos;
varying vec3 vCostumeNormal;
varying float vCostumeCloth;
${SAMPLE_GLSL}`;

const FRAGMENT_BODY = `#include <color_fragment>
{
  vec3 costumeW = pow(abs(normalize(vCostumeNormal)), vec3(${BLEND_SHARPNESS.toFixed(1)}));
  costumeW /= max(costumeW.x + costumeW.y + costumeW.z, 0.0001);
  float costumeFine = costumeSample(vCostumePos, costumeW) - 0.5;
  float costumeBroad = costumeSample(vCostumePos * ${BROAD_SCALE.toFixed(3)} + vec3(${BROAD_OFFSET.map((v) => v.toFixed(2)).join(', ')}), costumeW) - 0.5;
  float costumePaint = costumeFine * 2.0 * ${PAINT_AMOUNT.toFixed(3)} + costumeBroad * 2.0 * ${BROAD_AMOUNT.toFixed(3)};
  diffuseColor.rgb *= 1.0 + costumePaint * vCostumeCloth;
}
`;

/**
 * Adds the painted costume surface to a vertex-painted fighter material; its geometry needs the cloth attribute.
 * A node material (WebGPURenderer sessions) takes the TSL port from the session's node ports instead of the GLSL patch.
 */
export function addCostumePaint(material: FighterMaterial): void {
  const ports = nodePorts();
  if (isNodeMaterial(material)) {
    if (!ports) throw new RenderSetupError('A node material needs the session node ports for its costume paint');
    ports.addCostumePaint(material as MeshToonNodeMaterial);
    return;
  }
  chainShaderPatch(material as THREE.MeshToonMaterial, PATCH_KEY, (shader) => {
    shader.uniforms.costumeTile = { value: costumeTileTexture() };
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <begin_vertex>', VERTEX_BODY);
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader.replace('#include <color_fragment>', FRAGMENT_BODY);
  });
}
