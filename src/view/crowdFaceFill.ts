/**
 * Adds a soft fill light to spectator face skin on the WebGL renderer: a share of the face's own colour (the instance's skin tone) is added as
 * emitted light, so faces in the back rows and under the stand's shadow stay readable skin shapes instead of sinking to dark brown.
 * The fill scales with each spectator's own skin, so every skin tone keeps its hue and relative depth; it touches no geometry or texture.
 * Node materials (the opt-in WebGPU renderer) ignore onBeforeCompile patches, so there the faces keep their unfilled look.
 */
import type * as THREE from 'three';

/** Share of the face's own colour added as fill light. */
export const FACE_FILL = 0.22;
/** The shader chunk the fill is appended after, and the cache key that tells the patched program apart. */
const FILL_ANCHOR = '#include <emissivemap_fragment>';
const FILL_KEY = 'crowd-face-fill';

/** The fragment shader with the fill of `uniform` added after the emissive chunk; unchanged when the chunk is missing. */
export function withFaceFill(fragmentShader: string): string {
  if (!fragmentShader.includes(FILL_ANCHOR)) return fragmentShader;
  return `uniform float faceFill;\n${fragmentShader.replace(FILL_ANCHOR, `${FILL_ANCHOR}\n\ttotalEmissiveRadiance += diffuseColor.rgb * faceFill;`)}`;
}

/** Patches a classic (WebGL) material so its surface adds `fill` of its own colour as light; keeps any earlier patch. */
export function addFaceFill(material: THREE.Material, fill: number = FACE_FILL): void {
  const before = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.uniforms.faceFill = { value: fill };
    shader.fragmentShader = withFaceFill(shader.fragmentShader);
  };
  material.customProgramCacheKey = () => `${key()}|${FILL_KEY}`;
  material.needsUpdate = true;
}
