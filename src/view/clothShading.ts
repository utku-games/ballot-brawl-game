/**
 * Painted cloth for the fighters' costumes: soft diagonal fold bands and a fine weave darken the cloth a little in the
 * fighter's own rest-pose space, so a white shirt or a plain suit reads as painted fabric instead of flat colour.
 * Each merged vertex carries a `cloth` weight (1 for costume parts, 0 for skin and hair), so faces, hands and hair stay
 * clean, and the pattern rides with the body as it animates because it follows the bind-pose position.
 * clothShade is the pure TypeScript twin of the shader, used by tests; addClothShading chains the patch on a material.
 */
import type * as THREE from 'three';
import { chainShaderPatch } from '@utku/engine';

/** Name of the per-vertex cloth weight attribute. */
export const CLOTH_ATTRIBUTE = 'cloth';
/** Fold bands: their frequency across the body and up it (radians a meter), and how much they darken at most. */
export const FOLD_FREQUENCY = 17;
export const FOLD_TILT = 6;
export const FOLD_DEPTH = 0.1;
/** Weave: threads a meter, and how much a crossing thread darkens. */
export const WEAVE_FREQUENCY = 70;
export const WEAVE_DEPTH = 0.04;
/** Program cache key of the patch; change it whenever the GLSL below changes. */
const PATCH_KEY = 'ballot-cloth-1';
const HALF = 0.5;

function fract(v: number): number {
  return v - Math.floor(v);
}

/** Brightness factor (1 is untouched) of cloth weight `cloth` at rest-pose point (x, y, z), meters. */
export function clothShade(x: number, y: number, z: number, cloth: number): number {
  const folds = Math.sin(x * FOLD_FREQUENCY + z * FOLD_FREQUENCY + y * FOLD_TILT) * HALF + HALF;
  const weave = fract(y * WEAVE_FREQUENCY) < HALF !== fract((x + z) * WEAVE_FREQUENCY) < HALF ? 1 : 0;
  return 1 - cloth * (FOLD_DEPTH * folds + WEAVE_DEPTH * weave);
}

function glsl(v: number): string {
  return Number.isInteger(v) ? `${v}.0` : `${v}`;
}

const VERTEX_HEAD = `#include <common>
attribute float ${CLOTH_ATTRIBUTE};
varying vec3 vClothPos;
varying float vCloth;`;

const VERTEX_BODY = `#include <begin_vertex>
vClothPos = position;
vCloth = ${CLOTH_ATTRIBUTE};`;

const FRAGMENT_HEAD = `#include <common>
varying vec3 vClothPos;
varying float vCloth;`;

const FRAGMENT_BODY = `#include <color_fragment>
{
  float folds = sin(vClothPos.x * ${glsl(FOLD_FREQUENCY)} + vClothPos.z * ${glsl(FOLD_FREQUENCY)} + vClothPos.y * ${glsl(FOLD_TILT)}) * 0.5 + 0.5;
  bool across = fract(vClothPos.y * ${glsl(WEAVE_FREQUENCY)}) < 0.5;
  bool along = fract((vClothPos.x + vClothPos.z) * ${glsl(WEAVE_FREQUENCY)}) < 0.5;
  float weave = across != along ? 1.0 : 0.0;
  diffuseColor.rgb *= 1.0 - vCloth * (${glsl(FOLD_DEPTH)} * folds + ${glsl(WEAVE_DEPTH)} * weave);
}`;

/** The patched vertex and fragment text for shader sources that contain the standard includes. */
export function patchClothShader(vertex: string, fragment: string): { vertex: string; fragment: string } {
  return {
    vertex: vertex.replace('#include <common>', VERTEX_HEAD).replace('#include <begin_vertex>', VERTEX_BODY),
    fragment: fragment.replace('#include <common>', FRAGMENT_HEAD).replace('#include <color_fragment>', FRAGMENT_BODY),
  };
}

/** Chains the cloth shading onto a vertex-painted fighter material whose geometry carries the cloth attribute. */
export function addClothShading(material: THREE.Material): void {
  chainShaderPatch(material, PATCH_KEY, (shader) => {
    const patched = patchClothShader(shader.vertexShader, shader.fragmentShader);
    shader.vertexShader = patched.vertex;
    shader.fragmentShader = patched.fragment;
  });
}
