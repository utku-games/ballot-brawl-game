/**
 * Tests the ultra look tier: its shadow, quality and grade settings must pass the engine's validators.
 * They must also be sharper, smoother and richer than the classic look, with highlight gain kept neutral.
 * glossierLook and clearerAir are checked as pure functions on plain records, so no WebGL context is needed.
 */
import { MATERIAL_PRESETS, resolveAntialias, resolveShadowSettings, validateColorGrade, type RenderEnvironment } from '@utku/engine';
import { describe, expect, it } from 'vitest';
import { ARENA_GRADE, SHADOW_SOFTNESS, ULTRA_GRADE } from './renderLook';
import { FOG_FAR_SCALE, FOG_NEAR_SCALE, MIN_GLOSS_ROUGHNESS, ULTRA_QUALITY, ULTRA_SHADOWS, clearerAir, glossierLook } from './ultraLook';

const ENVIRONMENT: RenderEnvironment = {
  skyTopColor: 0x101010, skyBottomColor: 0x202020, fogColor: 0x303030, fogNear: 8, fogFar: 40,
  sunDirection: { x: 0.3, y: 1, z: 0.4 }, sunColor: 0xffffff, ambientColor: 0x808080,
};

describe('ultra look', () => {
  it('uses a valid, bigger and tighter shadow map than the classic look', () => {
    const shadows = resolveShadowSettings(ULTRA_SHADOWS);
    expect(shadows.mapSize).toBeGreaterThan(resolveShadowSettings({}).mapSize);
    expect(shadows.softness).toBeLessThan(SHADOW_SOFTNESS);
    expect(shadows.softness).toBeGreaterThanOrEqual(1);
  });
  it('asks for 8x MSAA with light sharpening and no post edge filter', () => {
    expect(resolveAntialias(ULTRA_QUALITY)).toEqual({ msaaSamples: 8, postAntialias: 'none', sharpen: ULTRA_QUALITY.sharpen });
    expect(ULTRA_QUALITY.sharpen).toBeGreaterThan(0);
    expect(ULTRA_QUALITY.sharpen).toBeLessThanOrEqual(0.5);
  });
  it('grades with more contrast and saturation, warm midtones and neutral highlight gain', () => {
    expect(() => validateColorGrade(ULTRA_GRADE)).not.toThrow();
    expect(ULTRA_GRADE.contrast).toBeGreaterThan(ARENA_GRADE.contrast);
    expect(ULTRA_GRADE.saturation).toBeGreaterThan(ARENA_GRADE.saturation);
    expect(ULTRA_GRADE.gain).toEqual([1, 1, 1]);
    expect(ULTRA_GRADE.gamma[0]).toBeGreaterThan(ULTRA_GRADE.gamma[2]);
    expect(ULTRA_GRADE.vignette).toBe(ARENA_GRADE.vignette);
  });
  it('pushes the haze back without touching the rest of the environment', () => {
    const clear = clearerAir(ENVIRONMENT);
    expect(clear.fogNear).toBeCloseTo(ENVIRONMENT.fogNear * FOG_NEAR_SCALE);
    expect(clear.fogFar).toBeCloseTo(ENVIRONMENT.fogFar * FOG_FAR_SCALE);
    expect(clear.fogFar).toBeGreaterThan(clear.fogNear);
    expect({ ...clear, fogNear: ENVIRONMENT.fogNear, fogFar: ENVIRONMENT.fogFar }).toEqual(ENVIRONMENT);
  });
  it('makes surfaces glossier but never mirror-like, and keeps varnish off surfaces without it', () => {
    const stone = glossierLook(MATERIAL_PRESETS.stone);
    expect(stone.roughness).toBeLessThan(MATERIAL_PRESETS.stone.roughness);
    expect(stone.roughness).toBeGreaterThanOrEqual(MIN_GLOSS_ROUGHNESS);
    const lacquer = glossierLook({ ...MATERIAL_PRESETS.stone, roughness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.08 });
    expect(lacquer.roughness).toBe(MIN_GLOSS_ROUGHNESS);
    expect(lacquer.clearcoatRoughness).toBe(0.08);
    const plain = { ...MATERIAL_PRESETS.wood, clearcoat: 0, clearcoatRoughness: 0.5 };
    expect(glossierLook(plain).clearcoatRoughness).toBe(0.5);
    expect(glossierLook(plain).color).toBe(plain.color);
  });
});
