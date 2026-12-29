/**
 * The game's render look on top of the engine defaults: arena-sized soft shadows, ink outlines, a gentle colour grade,
 * a higher bloom threshold and a fighter rim light, plus the ultra tier's changes (ultraLook.ts) when the session runs it.
 * The tier is set once by applyRenderLook and read by useArenaEnvironment and the arena materials (arenaKit.ts).
 * useArenaEnvironment points the sun at the arena centre after each environment change, so the light comes from the
 * arena's own sunDirection and fighters cast shadows. Every value is a named constant, so the look is tuned in one place.
 */
import type { SceneRenderer } from './sceneRenderer';
import type { ColorGrade, Outlines, RenderEnvironment, RimLight, RimLightMaterial } from '@utku/engine';
import { NEUTRAL_GRADE, addRimLight } from '@utku/engine';
import { ARENA_HALF_WIDTH } from '../core/arena';
import type { LookTier } from '../core/lookTier';
import { ULTRA_GRADE_CHANGES, ULTRA_OUTLINE_OPACITY, ULTRA_QUALITY, ULTRA_SHADOWS, clearerAir } from './ultraLook';

const ARENA_CENTER = { x: 0, y: 0, z: 0 };
/** Shadows cover the floor plus room for fighters knocked past the edge, at four times the engine's default detail. */
const SHADOW_EDGE_MARGIN = 6;
export const SHADOW_HALF_EXTENT = ARENA_HALF_WIDTH + SHADOW_EDGE_MARGIN;
/** Shadow blur radius in shadow-map texels: soft edges without losing the contact shape under the feet. */
export const SHADOW_SOFTNESS = 2.5;

/** A little more colour and punch, with darkened corners that frame the fight. */
export const ARENA_GRADE: ColorGrade = {
  ...NEUTRAL_GRADE,
  saturation: 1.1,
  contrast: 1.06,
  vignette: 0.42,
  vignetteSoftness: 0.6,
};

/**
 * Only clearly bright things glow: with the sun now reaching the floor, white walls, columns and statues sit just
 * above the engine's default threshold and would bloom into a haze.
 */
export const BLOOM_THRESHOLD = 1.6;

/**
 * A thin, faint edge light so dark suits stand out against the dark arena backdrops; kept narrow and weak so it reads
 * as a drawn edge, not the glossy vinyl sheen of earlier rounds. The ink hull carries the silhouette.
 */
export const FIGHTER_RIM: RimLight = { color: 0xfff6e8, strength: 0.28, power: 5 };

/** Pushes shadow lookups off the surface so hard toon bands show no speckled acne where light grazes a body. */
export const SHADOW_NORMAL_BIAS = 0.12;

/**
 * Even, dark ink round every figure and set piece, drawn from depth: about three and a half pixels, a deep plum rather than black so
 * it sits with the saturated palette, and fading out with distance so back walls and skylines stay painted, not inked.
 */
export const ARCADE_OUTLINES: Outlines = {
  color: 0x1a1220,
  thickness: 3.4,
  threshold: 0.2,
  opacity: 0.95,
  fadeDistance: 45,
};

/** The tier before applyRenderLook runs: the classic look, which every renderer supports. */
const DEFAULT_LOOK_TIER: LookTier = 'classic';
let activeTier: LookTier = DEFAULT_LOOK_TIER;

/** The tier applyRenderLook set for this session. */
export function activeLookTier(): LookTier {
  return activeTier;
}

/** The ultra grade: the classic grade with the ultra tier's changes on top. */
export const ULTRA_GRADE: ColorGrade = { ...ARENA_GRADE, ...ULTRA_GRADE_CHANGES };

/** Applies the shadow, outline and colour settings of `tier`; call once after creating the renderer, before any scene is built. */
export function applyRenderLook(view: SceneRenderer, tier: LookTier): void {
  activeTier = tier;
  const ultra = tier === 'ultra';
  view.setShadows({
    softness: ultra ? ULTRA_SHADOWS.softness : SHADOW_SOFTNESS,
    halfExtent: SHADOW_HALF_EXTENT,
    normalBias: SHADOW_NORMAL_BIAS,
    ...(ultra ? { mapSize: ULTRA_SHADOWS.mapSize } : {}),
  });
  if (ultra) view.setQuality(ULTRA_QUALITY);
  view.setOutlines(ultra ? { ...ARCADE_OUTLINES, opacity: ULTRA_OUTLINE_OPACITY } : ARCADE_OUTLINES);
  view.setColorGrade(ultra ? ULTRA_GRADE : ARENA_GRADE);
  view.setBloom({ threshold: BLOOM_THRESHOLD });
}

/** Switches to an arena's lighting (with thinner haze on the ultra tier) and aims the sun at the arena centre. */
export function useArenaEnvironment(view: SceneRenderer, environment: RenderEnvironment): void {
  view.setEnvironment(activeTier === 'ultra' ? clearerAir(environment) : environment);
  view.setShadowFocus(ARENA_CENTER);
}

/** Adds the fighter rim light to one material (idempotent per material). */
export function addFighterRim(material: RimLightMaterial): void {
  addRimLight(material, FIGHTER_RIM);
}
