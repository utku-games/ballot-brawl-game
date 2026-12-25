/**
 * Tests the painted cloth shading: the pure twin of the shader and the patched shader text.
 * Cloth darkens by at most the fold and weave depths together and varies across the body, while skin (weight 0) is
 * never touched.
 * The patch declares the cloth attribute and varyings and keeps the standard includes for later patches.
 */
import { describe, expect, it } from 'vitest';
import { CLOTH_ATTRIBUTE, clothShade, FOLD_DEPTH, patchClothShader, WEAVE_DEPTH } from './clothShading';

describe('cloth shading', () => {
  it('darkens cloth a little, varies across the body and leaves skin alone', () => {
    const values = new Set<number>();
    for (let i = 0; i < 40; i += 1) {
      const shade = clothShade(i * 0.013, 0.9 + i * 0.007, 0.05, 1);
      expect(shade).toBeLessThanOrEqual(1);
      expect(shade).toBeGreaterThanOrEqual(1 - FOLD_DEPTH - WEAVE_DEPTH);
      values.add(Math.round(shade * 1000));
      expect(clothShade(i * 0.013, 0.9, 0.05, 0)).toBe(1);
    }
    expect(values.size).toBeGreaterThan(10);
  });

  it('patches the shader text and keeps the includes', () => {
    const { vertex, fragment } = patchClothShader('#include <common>\n#include <begin_vertex>', '#include <common>\n#include <color_fragment>');
    expect(vertex).toContain(`attribute float ${CLOTH_ATTRIBUTE};`);
    expect(vertex).toContain('#include <begin_vertex>');
    expect(vertex).toContain('vClothPos = position;');
    expect(fragment).toContain('#include <color_fragment>');
    expect(fragment).toContain('diffuseColor.rgb *=');
  });
});
