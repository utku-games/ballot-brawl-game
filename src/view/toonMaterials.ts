/**
 * Creates the banded toon materials of the drawn arcade look for fighters, props and the crowd.
 * Gradient maps are cached per band setting and shared by every material, so a fighter's disposal only frees its own
 * materials; the fighter rim light is added to each one so dark suits still separate from dark arenas.
 * Callers pick the bands from surfaceLooks.ts and own the returned material.
 */
import * as THREE from 'three';
import { createToonGradient } from '@utku/engine';
import { addFighterRim } from './renderLook';
import type { ToonBands } from './surfaceLooks';

/** The material every fighter part is drawn with. */
export type FighterMaterial = THREE.MeshToonMaterial;

const gradients = new Map<string, THREE.DataTexture>();

/** The shared gradient map for a band setting, created on first use and never disposed. */
function gradientFor(bands: Readonly<ToonBands>): THREE.DataTexture {
  const key = `${bands.steps}:${bands.shadowLevel}`;
  let g = gradients.get(key);
  if (!g) {
    g = createToonGradient(bands.steps, bands.shadowLevel);
    gradients.set(key, g);
  }
  return g;
}

/** A toon material in one colour with the fighter rim light. */
export function createFighterMaterial(color: number, bands: Readonly<ToonBands>): FighterMaterial {
  const material = new THREE.MeshToonMaterial({ color, gradientMap: gradientFor(bands) });
  addFighterRim(material);
  return material;
}
