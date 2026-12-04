/**
 * The Reduced motion setting: follow the system's prefers-reduced-motion, or a choice the player made on the title screen.
 * A save without the setting (or with a corrupt value) follows the system, so the default comes from the device; the
 * first press of the title button stores an explicit choice that then wins over the system preference.
 * Pure rules over the saved value and the media query's answer, so the default and persistence logic is unit tested.
 */

export enum MotionPreference {
  /** Follow prefers-reduced-motion. */
  System = 'system',
  Reduced = 'reduced',
  Full = 'full',
}

/** What a save without the setting means. */
export const DEFAULT_MOTION = MotionPreference.System;
/** Media query the browser answers with the system preference. */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const PREFERENCES: ReadonlySet<string> = new Set(Object.values(MotionPreference));

/** Reads a stored value, falling back to DEFAULT_MOTION for anything unknown. */
export function parseMotion(raw: unknown): MotionPreference {
  return typeof raw === 'string' && PREFERENCES.has(raw) ? (raw as MotionPreference) : DEFAULT_MOTION;
}

/** True when motion should be reduced, given the setting and whether the system asks for reduced motion. */
export function isReducedMotion(preference: MotionPreference, systemReduced: boolean): boolean {
  if (preference === MotionPreference.System) return systemReduced;
  return preference === MotionPreference.Reduced;
}

/** The setting after the title button is pressed: the explicit opposite of what is in effect now. */
export function toggleMotion(preference: MotionPreference, systemReduced: boolean): MotionPreference {
  return isReducedMotion(preference, systemReduced) ? MotionPreference.Full : MotionPreference.Reduced;
}
