/**
 * Pure camera direction for the match's set pieces: the intro close-up on each fighter in turn, the slow orbit round the
 * winners, and the push-in with a Dutch tilt when a super (meter finisher) starts.
 * Each returns a DirectorShot that the camera rig blends over its normal fight framing by the shot's weight; weight 0 is the plain fight camera.
 * No Three.js and no clocks: every shot is a function of seconds since its cue and the fighters' floor positions, so tests can pin it.
 */

/** A camera override: where to look, how close (a share of the fight distance), and the orbit, lift and roll on top. */
export interface DirectorShot {
  /** 0 keeps the fight framing, 1 is fully this shot. */
  weight: number;
  focusX: number;
  focusZ: number;
  /** Camera distance as a share of the fight framing's distance. */
  distanceScale: number;
  /** Turn round the focus about the vertical axis, radians; positive swings the camera to the right of the fight. */
  orbit: number;
  /** Camera height change, metres; negative looks up at the fighter, a hero angle. */
  lift: number;
  /** Roll of the picture, radians (the Dutch tilt). */
  roll: number;
  /** Raises the point the camera looks at, metres, so a close-up frames the head card rather than the chest. */
  aim: number;
  /** Take number of a hard cut: when it changes to a non-zero take the camera jumps instead of panning; 0 never cuts. */
  take: number;
}

/** A fighter's floor position. */
export interface FloorPoint {
  x: number;
  z: number;
}

/** No override: the plain fight camera. */
export const NO_SHOT: Readonly<DirectorShot> = { weight: 0, focusX: 0, focusZ: 0, distanceScale: 1, orbit: 0, lift: 0, roll: 0, aim: 0, take: 0 };

/** Close-ups look this much higher than the fight camera, metres: above the head card, so it sits below the centre banner. */
export const CLOSEUP_AIM = 0.75;
/** Intro: the share of the intro spent on close-ups (the rest pulls back to the fight), and the close-up's framing. */
export const INTRO_CLOSEUP_SHARE = 0.78;
export const INTRO_DISTANCE = 0.56;
export const INTRO_ORBIT = 0.38;
export const INTRO_LIFT = -0.45;
/** Victory: the time it takes to settle in, the framing, and the orbit's start and speed (radians per second). */
export const VICTORY_EASE_SECONDS = 0.5;
export const VICTORY_DISTANCE = 0.64;
export const VICTORY_ORBIT = 0.2;
export const VICTORY_ORBIT_SPEED = 0.16;
export const VICTORY_LIFT = -0.35;
/** Super: how long the whole move lasts, how fast it pushes in and how long it takes to let go, all in seconds. */
export const SUPER_SECONDS = 1.15;
export const SUPER_IN_SECONDS = 0.12;
export const SUPER_OUT_SECONDS = 0.4;
export const SUPER_DISTANCE = 0.58;
export const SUPER_ORBIT = 0.32;
export const SUPER_LIFT = -0.3;
/** Peak Dutch tilt of a super, radians (about 6 degrees), which rocks back toward level as the move plays. */
export const SUPER_ROLL = 0.105;
const SUPER_ROLL_RATE = 5;

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Smooth 0..1 ease. */
function ease(v: number): number {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
}

function centroid(points: readonly FloorPoint[]): FloorPoint {
  const n = Math.max(1, points.length);
  return { x: points.reduce((a, p) => a + p.x, 0) / n, z: points.reduce((a, p) => a + p.z, 0) / n };
}

/** The camera swings to the fighter's outer side, so the close-up shows them turned toward the middle. */
function sideOf(x: number): number {
  return x < 0 ? -1 : 1;
}

/**
 * The intro at `t` seconds of `seconds`: one close-up per fighter from left to right, then a pull-back to the fight.
 * Beats are equal and each close-up is a hard cut (its own take); after the close-ups the weight eases down, so the
 * pull-back to the fight is one smooth move.
 */
export function introShot(t: number, seconds: number, fighters: readonly FloorPoint[]): DirectorShot {
  if (fighters.length === 0 || t < 0 || t >= seconds) return { ...NO_SHOT };
  const order = [...fighters].sort((a, b) => a.x - b.x);
  const closeups = seconds * INTRO_CLOSEUP_SHARE;
  const beat = closeups / order.length;
  const index = Math.min(order.length - 1, Math.floor(t / beat));
  const f = order[index];
  const weight = 1 - ease((t - closeups) / (seconds - closeups));
  const take = t < closeups ? index + 1 : 0;
  return { weight, focusX: f.x, focusZ: f.z, distanceScale: INTRO_DISTANCE, orbit: INTRO_ORBIT * sideOf(f.x), lift: INTRO_LIFT, roll: 0, aim: CLOSEUP_AIM, take };
}

/** The winners' moment at `t` seconds after the match ends: ease in close on them, then a slow orbit that never stops. */
export function victoryShot(t: number, winners: readonly FloorPoint[]): DirectorShot {
  if (winners.length === 0 || t < 0) return { ...NO_SHOT };
  const c = centroid(winners);
  const orbit = (VICTORY_ORBIT + VICTORY_ORBIT_SPEED * t) * sideOf(c.x);
  return { weight: ease(t / VICTORY_EASE_SECONDS), focusX: c.x, focusZ: c.z, distanceScale: VICTORY_DISTANCE, orbit, lift: VICTORY_LIFT, roll: 0, aim: CLOSEUP_AIM, take: 0 };
}

/** A super `t` seconds after its swing: a fast push-in on the attacker with a Dutch tilt that rocks back, then a release. */
export function superShot(t: number, attacker: Readonly<FloorPoint>): DirectorShot {
  if (t < 0 || t >= SUPER_SECONDS) return { ...NO_SHOT };
  const weight = ease(t / SUPER_IN_SECONDS) * (1 - ease((t - (SUPER_SECONDS - SUPER_OUT_SECONDS)) / SUPER_OUT_SECONDS));
  const side = sideOf(attacker.x);
  const roll = SUPER_ROLL * Math.exp(-SUPER_ROLL_RATE * t * t) * side;
  return { weight, focusX: attacker.x, focusZ: attacker.z, distanceScale: SUPER_DISTANCE, orbit: SUPER_ORBIT * side, lift: SUPER_LIFT, roll, aim: CLOSEUP_AIM / 2, take: 0 };
}

/** Scales a shot's strength, for the Reduced motion setting: 0 gives the plain fight camera. */
export function scaleShot(shot: Readonly<DirectorShot>, strength: number): DirectorShot {
  return { ...shot, weight: shot.weight * clamp01(strength) };
}

/** A cue waiting to be played: when it began, in match-view seconds, and who it is about. */
interface Cue {
  at: number;
  slots: readonly string[];
}

/**
 * Remembers which set piece is playing and turns it into a shot: a super wins over the win, which wins over the intro.
 * Times are the match view's own clock; positions come from the state being drawn, so a shot follows fighters as they move.
 */
export class DirectorCues {
  private intro: (Cue & { seconds: number }) | null = null;
  private victory: Cue | null = null;
  private superMove: Cue | null = null;

  cueIntro(at: number, seconds: number, slots: readonly string[]): void {
    this.intro = { at, seconds, slots: [...slots] };
  }

  endIntro(): void {
    this.intro = null;
  }

  cueVictory(at: number, winners: readonly string[]): void {
    this.victory = { at, slots: [...winners] };
  }

  cueSuper(at: number, attacker: string): void {
    this.superMove = { at, slots: [attacker] };
  }

  /** Drops the win and any super, before a replay shows the fight again. */
  clearEnding(): void {
    this.victory = null;
    this.superMove = null;
  }

  /** The shot at `time`, from the fighters' floor positions by slot. */
  shotAt(time: number, positions: ReadonlyMap<string, FloorPoint>): DirectorShot {
    const points = (slots: readonly string[]): FloorPoint[] => slots.map((s) => positions.get(s)).filter((p): p is FloorPoint => p !== undefined);
    if (this.superMove) {
      const [attacker] = points(this.superMove.slots);
      const shot = attacker ? superShot(time - this.superMove.at, attacker) : { ...NO_SHOT };
      if (shot.weight > 0 || time - this.superMove.at < SUPER_IN_SECONDS) return shot;
      this.superMove = null;
    }
    if (this.victory) return victoryShot(time - this.victory.at, points(this.victory.slots));
    if (this.intro) return introShot(time - this.intro.at, this.intro.seconds, points(this.intro.slots));
    return { ...NO_SHOT };
  }
}
