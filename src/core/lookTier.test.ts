/**
 * Tests chooseLookTier: desktop sessions on the classic WebGL renderer get the ultra tier by default.
 * Phones, WebGPURenderer sessions and `?look=classic` keep the classic look, and `?look=ultra` forces ultra only on WebGL.
 * The function is pure, so each case passes its inputs explicitly.
 */
import { describe, expect, it } from 'vitest';
import { chooseLookTier, type LookInputs } from './lookTier';

const DESKTOP: LookInputs = { param: null, coarsePointer: false, backend: 'webgl2', fellBack: false };

describe('chooseLookTier', () => {
  it('gives desktop classic-renderer sessions the ultra tier', () => {
    expect(chooseLookTier(DESKTOP)).toEqual({ tier: 'ultra', reason: 'desktop-default' });
  });
  it('keeps phones on the classic look', () => {
    expect(chooseLookTier({ ...DESKTOP, coarsePointer: true })).toEqual({ tier: 'classic', reason: 'coarse-pointer' });
  });
  it('keeps WebGPURenderer sessions on the classic look, on WebGPU and on its WebGL2 backend', () => {
    for (const backend of ['webgpu', 'webgl2-node'] as const) {
      expect(chooseLookTier({ ...DESKTOP, backend })).toEqual({ tier: 'classic', reason: 'not-classic-renderer' });
      expect(chooseLookTier({ ...DESKTOP, backend, param: 'ultra' }).tier).toBe('classic');
    }
  });
  it('keeps a WebGPU session that fell back to the classic renderer on the classic look, even when forced', () => {
    expect(chooseLookTier({ ...DESKTOP, fellBack: true })).toEqual({ tier: 'classic', reason: 'webgpu-fallback' });
    expect(chooseLookTier({ ...DESKTOP, fellBack: true, param: 'ultra' })).toEqual({ tier: 'classic', reason: 'webgpu-fallback' });
  });
  it('lets ?look=classic ask for the fallback look anywhere', () => {
    expect(chooseLookTier({ ...DESKTOP, param: 'classic' })).toEqual({ tier: 'classic', reason: 'forced-by-param' });
    expect(chooseLookTier({ ...DESKTOP, param: ' Classic ' }).tier).toBe('classic');
  });
  it('lets ?look=ultra force ultra on a phone that draws with WebGL', () => {
    expect(chooseLookTier({ ...DESKTOP, coarsePointer: true, param: 'ultra' })).toEqual({ tier: 'ultra', reason: 'forced-by-param' });
  });
  it('ignores an unknown parameter value', () => {
    expect(chooseLookTier({ ...DESKTOP, param: 'shiny' })).toEqual({ tier: 'ultra', reason: 'desktop-default' });
    expect(chooseLookTier({ ...DESKTOP, coarsePointer: true, param: 'shiny' }).tier).toBe('classic');
  });
  it('returns a frozen decision', () => {
    expect(Object.isFrozen(chooseLookTier(DESKTOP))).toBe(true);
  });
});
