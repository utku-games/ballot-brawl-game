/**
 * The darkness profile of the soft contact shadow disc under each fighter, from its centre (t = 0) to its rim (t = 1).
 * A firm core under the feet holds its darkness over the inner share, then eases out along a smoothstep, so the
 * fighter reads as standing on the floor rather than over a faint grey cone; the rim is fully clear.
 * Pure logic with no DOM or Three.js imports; bobbleheadParts.ts samples it into the disc's vertex alphas.
 */

/** Darkness at the core of the fighter's contact shadow. */
export const BLOB_CORE_ALPHA = 0.78;
/** Share of the radius that keeps the full core darkness, right under the feet. */
export const BLOB_CORE_SHARE = 0.22;
/** Rings of vertices between the centre and the rim, so the smooth falloff is not flattened into a cone. */
export const BLOB_RINGS = 5;

/** Darkness at radius share t (0 centre .. 1 rim): BLOB_CORE_ALPHA in the core, easing to 0 at the rim. */
export function blobAlpha(t: number): number {
  const s = Math.min(1, Math.max(0, (t - BLOB_CORE_SHARE) / (1 - BLOB_CORE_SHARE)));
  return BLOB_CORE_ALPHA * (1 - s * s * (3 - 2 * s));
}

/** The radius shares of the disc's rings, centre excluded and rim included: evenly spaced out to 1. */
export function blobRingShares(): number[] {
  return Array.from({ length: BLOB_RINGS }, (_, i) => (i + 1) / BLOB_RINGS);
}
