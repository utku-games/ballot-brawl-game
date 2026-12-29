/**
 * The settings of the ultra look tier on the classic WebGL renderer: a sharper, darker sun shadow from a bigger map
 * with a smaller blur, 8x MSAA with light sharpening, glossier floors, thinner haze and a grade with more contrast,
 * saturation and warm midtones while highlight gain stays neutral so bright floors do not clip.
 * Grade and outline values are the changes on top of the classic look, which renderLook.ts owns and combines with them.
 * glossierLook and clearerAir are pure, so the tier is tested without a WebGL context; renderLook.ts applies them.
 */
import type { ColorGrade, RenderEnvironment, RenderQuality, ShadowSettings, SurfaceLook } from '@utku/engine';

/** Four times the texels of the classic map over the same area, so contact shadows keep the shape of the feet. */
export const ULTRA_SHADOW_MAP_SIZE = 4096;
/** Blur radius in shadow-map texels: tighter than the classic 2.5 so shadows read as dark contact pools. */
export const ULTRA_SHADOW_SOFTNESS = 1.25;
/** The sun shadow fields the ultra tier changes; coverage and bias stay the classic look's. */
export const ULTRA_SHADOWS: Readonly<Pick<ShadowSettings, 'mapSize' | 'softness'>> = Object.freeze({
  mapSize: ULTRA_SHADOW_MAP_SIZE,
  softness: ULTRA_SHADOW_SOFTNESS,
});

/**
 * The engine's best quality level (pixel ratio up to 2 with ambient occlusion) with 8x MSAA instead of 4x and light
 * contrast-adaptive sharpening for crisper edges; no post edge filter, which would soften the ink lines.
 */
export const ULTRA_QUALITY: Readonly<RenderQuality> = Object.freeze({
  maxPixelRatio: 2,
  ambientOcclusion: true,
  msaaSamples: 8,
  postAntialias: 'none',
  sharpen: 0.25,
});

/**
 * More contrast and saturation than the classic grade, slightly deeper shadows and warmth in the midtones (red gamma up,
 * blue gamma down); gain stays at 1 on every channel so whites and bright floors keep their headroom.
 */
export const ULTRA_GRADE_CHANGES: Readonly<Partial<ColorGrade>> = Object.freeze({
  saturation: 1.2,
  contrast: 1.12,
  lift: [-0.012, -0.012, -0.008] as const,
  gamma: [1.05, 1.02, 0.97] as const,
  gain: [1, 1, 1] as const,
});

/** The classic ink at full opacity, so silhouettes read crisper against the sharper image. */
export const ULTRA_OUTLINE_OPACITY = 1;

/** Haze starts this much farther away and reaches full strength this much farther, so the crowd and back walls read clearer. */
export const FOG_NEAR_SCALE = 1.3;
export const FOG_FAR_SCALE = 1.4;

/** Floor roughness is multiplied by this, so floors catch a sharper, brighter sheen from the lamps. */
export const GLOSS_ROUGHNESS_SCALE = 0.72;
/** Roughness never drops below this, so polished floors stay lacquer and never turn into mirrors. */
export const MIN_GLOSS_ROUGHNESS = 0.12;

/** The same environment with the haze pushed back by FOG_NEAR_SCALE and FOG_FAR_SCALE. */
export function clearerAir(environment: Readonly<RenderEnvironment>): RenderEnvironment {
  return { ...environment, fogNear: environment.fogNear * FOG_NEAR_SCALE, fogFar: environment.fogFar * FOG_FAR_SCALE };
}

/**
 * A resolved surface look with its roughness, and the varnish roughness where it has varnish, scaled by
 * GLOSS_ROUGHNESS_SCALE and floored at MIN_GLOSS_ROUGHNESS; a surface already below the floor is left alone.
 */
export function glossierLook(look: Readonly<SurfaceLook>): SurfaceLook {
  const gloss = (r: number): number => (r <= MIN_GLOSS_ROUGHNESS ? r : Math.max(MIN_GLOSS_ROUGHNESS, r * GLOSS_ROUGHNESS_SCALE));
  return {
    ...look,
    roughness: gloss(look.roughness),
    clearcoatRoughness: look.clearcoat > 0 ? gloss(look.clearcoatRoughness) : look.clearcoatRoughness,
  };
}
