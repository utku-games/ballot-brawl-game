/**
 * Creates the banded toon materials of the drawn arcade look for fighters, props and the crowd.
 * Gradient maps are cached per band setting and look tier and shared by every material, so a fighter's disposal only
 * frees its own materials; the ultra tier's maps blend each band edge (smoothBands.ts) instead of stepping per texel.
 * The fighter rim light is added to each material so dark suits still separate from dark arenas.
 * Callers pick the bands from surfaceLooks.ts and own the returned material; WebGPURenderer sessions get the node twin
 * (MeshToonNodeMaterial with the engine's TSL rim light) from the session's node ports.
 */
import * as THREE from 'three';
import type { MeshToonNodeMaterial } from 'three/webgpu';
import { createToonGradient, toonRampLevels } from '@utku/engine';
import { FIGHTER_RIM, activeLookTier, addFighterRim } from './renderLook';
import { BAND_EDGE_WIDTH, SMOOTH_RAMP_TEXELS, smoothRamp } from './smoothBands';
import { nodePorts } from './nodePorts';
import type { ToonBands } from './surfaceLooks';

/** The material every fighter part is drawn with: the classic toon material on WebGL, its node twin on WebGPURenderer. */
export type FighterMaterial = THREE.MeshToonMaterial | MeshToonNodeMaterial;

const gradients = new Map<string, THREE.DataTexture>();

/** Channels per texel of a gradient map (RGBA), and the opaque alpha byte. */
const RGBA = 4;
const OPAQUE = 255;

/** A fine, linearly filtered gradient whose band edges blend over BAND_EDGE_WIDTH of the light range. */
function createSmoothGradient(bands: Readonly<ToonBands>): THREE.DataTexture {
  const ramp = smoothRamp(toonRampLevels(bands.steps, bands.shadowLevel), SMOOTH_RAMP_TEXELS, BAND_EDGE_WIDTH);
  const data = new Uint8Array(ramp.length * RGBA);
  ramp.forEach((level, i) => data.set([level, level, level, OPAQUE], i * RGBA));
  const texture = new THREE.DataTexture(data, ramp.length, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The shared gradient map for a band setting on the session's look tier, created on first use and never disposed. */
function gradientFor(bands: Readonly<ToonBands>): THREE.DataTexture {
  const smooth = activeLookTier() === 'ultra';
  const key = `${bands.steps}:${bands.shadowLevel}:${smooth ? 'smooth' : 'hard'}`;
  let g = gradients.get(key);
  if (!g) {
    g = smooth ? createSmoothGradient(bands) : createToonGradient(bands.steps, bands.shadowLevel);
    gradients.set(key, g);
  }
  return g;
}

/** A toon material in one colour with the fighter rim light. */
export function createFighterMaterial(color: number, bands: Readonly<ToonBands>): FighterMaterial {
  const ports = nodePorts();
  if (ports) {
    const node = ports.toonMaterial(color, gradientFor(bands));
    ports.addRimLight(node, FIGHTER_RIM);
    return node;
  }
  const material = new THREE.MeshToonMaterial({ color, gradientMap: gradientFor(bands) });
  addFighterRim(material);
  return material;
}
