/**
 * Plans the soft contact shade under the ultra tier's store props: round blobs that cover each prop's floor footprint.
 * A square footprint gets one blob; a long one (a trading desk, a railing) gets a row of overlapping blobs along its
 * long side, so the shade follows the prop instead of pooling as one circle round its middle.
 * Pure logic with no DOM or Three.js imports: footprints in, engine occluders out; stageProps.ts draws them.
 */
import type { Occluder } from '@utku/engine';

/** A prop's floor footprint in arena meters: its extent on x and z and the height of its base. */
export interface PropFootprint {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseY: number;
}

/** Blob radius as a share of the footprint's short half-side: past the edges, so the shade fades out round the prop. */
export const PROP_SHADE_REACH = 1.45;
/** Darkness at a blob's core: firm enough to seat a prop on a dark floor, short of a hole in it. */
export const PROP_SHADE_STRENGTH = 0.7;
/** Props narrower than this on both sides (meters) cast no shade: papers, cups and cables. */
export const MIN_SHADED_SIZE = 0.2;
/** At most this many blobs per prop, so a long railing stays a handful of instances. */
export const MAX_BLOBS_PER_PROP = 6;

/** The blobs for one footprint, in its own coordinates. */
export function footprintBlobs(f: Readonly<PropFootprint>): Occluder[] {
  const width = f.maxX - f.minX;
  const depth = f.maxZ - f.minZ;
  if (Math.max(width, depth) < MIN_SHADED_SIZE) return [];
  const long = Math.max(width, depth);
  const short = Math.max(Math.min(width, depth), MIN_SHADED_SIZE);
  const count = Math.min(MAX_BLOBS_PER_PROP, Math.max(1, Math.round(long / short)));
  const radius = (short / 2) * PROP_SHADE_REACH;
  const centreX = (f.minX + f.maxX) / 2;
  const centreZ = (f.minZ + f.maxZ) / 2;
  const step = long / count;
  const alongX = width >= depth;
  return Array.from({ length: count }, (_, i) => {
    const offset = -long / 2 + step * (i + 0.5);
    return {
      x: alongX ? centreX + offset : centreX,
      z: alongX ? centreZ : centreZ + offset,
      radius,
      strength: PROP_SHADE_STRENGTH,
    };
  });
}

/** The floor height under (x, z): the base of the first footprint that holds the point, else `floorY`. */
export function footprintGround(footprints: readonly Readonly<PropFootprint>[], x: number, z: number, floorY: number): number {
  const reachOf = (f: Readonly<PropFootprint>): number => (Math.min(f.maxX - f.minX, f.maxZ - f.minZ) / 2) * PROP_SHADE_REACH;
  const hit = footprints.find((f) => {
    const r = reachOf(f);
    return x >= f.minX - r && x <= f.maxX + r && z >= f.minZ - r && z <= f.maxZ + r;
  });
  return hit ? hit.baseY : floorY;
}
