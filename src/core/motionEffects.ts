/**
 * Motion effect strengths for a match: hit flashes, screen shake, the finisher zoom, slow motion and the knockout replay.
 * Full motion keeps the game's original values; reduced motion tones flashes down and turns shake, zoom, slow motion
 * and the knockout replay off, for players sensitive to motion or flashing.
 * Pure data chosen by one flag, so the view and the match session only multiply by what they are given.
 */

export interface MotionEffects {
  /** Multiplier for the white hit flash on a fighter's body (1 full). */
  flash: number;
  /** Multiplier for camera shake on hits, knockouts and quakes. */
  shake: number;
  /** Multiplier for the camera's finisher zoom. */
  zoom: number;
  /** Time scale while slow motion runs after a finisher lands (1 means no slow motion). */
  slowMotionScale: number;
  /** Seconds of slow motion after a finisher lands. */
  slowMotionSeconds: number;
  /** True to replay the knockout in slow motion before the result. */
  knockoutReplay: boolean;
}

/** The game's original effects. */
export const FULL_MOTION: Readonly<MotionEffects> = {
  flash: 1, shake: 1, zoom: 1, slowMotionScale: 0.3, slowMotionSeconds: 0.9, knockoutReplay: true,
};

/** Effects for the Reduced motion setting: a faint flash and nothing that moves the camera or slows time. */
export const REDUCED_MOTION: Readonly<MotionEffects> = {
  flash: 0.25, shake: 0, zoom: 0, slowMotionScale: 1, slowMotionSeconds: 0, knockoutReplay: false,
};

/** The effects for the setting: reduced or full motion. */
export function motionEffects(reduced: boolean): MotionEffects {
  return { ...(reduced ? REDUCED_MOTION : FULL_MOTION) };
}
