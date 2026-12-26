/**
 * Moves the engine's perspective camera to the framing target with smoothing, plus screen shake and directed shots.
 * The camera looks at the fight from the front and a little above (about 15 degrees down) from close in, so a 1v1
 * fills about half the screen height side-on against the painted stage while every face stays visible; team fights
 * look down a little more steeply (about 22 degrees) from further back so fighters at different depths stay apart.
 * Shake is a short decaying offset triggered by the match view on big hits; a directed shot (cameraDirector.ts) blends a
 * close-up, orbit, lift and roll over the framing for the intro, supers and the win, and the view is turned slightly so
 * the fighters sit in the part of the screen the HUD and touch buttons leave uncovered.
 */
import * as THREE from 'three';
import { dampValue } from '@utku/engine';
import { NO_SHOT, type DirectorShot } from './cameraDirector';
import { DUEL_PITCH, fovForAspect, frameFighters, pitchFor } from './cameraFraming';
import { NO_INSETS, type ScreenInsets } from './screenInsets';

/** Height of the look-at point, meters: about chest height, so heads sit in the upper middle of the frame. */
const LOOK_HEIGHT = 1.4;
const FOLLOW_RATE = 4;
const SHAKE_DECAY = 7;
const SHAKE_FREQ = 47;
/** How fast the orbit, lift and roll of a directed shot follow it: quicker than the framing, so cuts read as whip pans. */
const DIRECT_RATE = 7;

export class CameraRig {
  private x = 0;
  private z = 0;
  private distance = 12;
  private pitch = DUEL_PITCH;
  private shake = 0;
  private orbit = 0;
  private lift = 0;
  private roll = 0;
  private aim = 0;
  private shot: DirectorShot = { ...NO_SHOT };
  /** Set when a new take starts, so the next update jumps to it (a cut) instead of panning. */
  private cut = false;
  private time = 0;
  private insets: ScreenInsets = { ...NO_INSETS };

  constructor(private readonly camera: THREE.PerspectiveCamera) {
    camera.fov = fovForAspect(camera.aspect);
    camera.updateProjectionMatrix();
  }

  /** Screen areas covered by the HUD and touch buttons, which the framing keeps the fighters out of. */
  setInsets(insets: Readonly<ScreenInsets>): void {
    this.insets = { ...insets };
  }

  addShake(amount: number): void {
    this.shake = Math.max(this.shake, amount);
  }

  /** The directed shot to blend over the framing from the next update; NO_SHOT returns to the plain fight camera. */
  direct(shot: Readonly<DirectorShot>): void {
    if (shot.take !== 0 && shot.take !== this.shot.take) this.cut = true;
    this.shot = { ...shot };
  }

  update(points: ReadonlyArray<{ x: number; z: number }>, dt: number, firstFrame: boolean): void {
    const snap = firstFrame || this.cut;
    this.cut = false;
    this.time += dt;
    const fov = fovForAspect(this.camera.aspect);
    if (fov !== this.camera.fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const framing = frameFighters({ points, aspect: this.camera.aspect, fovY: THREE.MathUtils.degToRad(this.camera.fov), insets: this.insets });
    const w = this.shot.weight;
    const tx = framing.targetX + (this.shot.focusX - framing.targetX) * w;
    const tz = framing.targetZ + (this.shot.focusZ - framing.targetZ) * w;
    const td = framing.distance * (1 + (this.shot.distanceScale - 1) * w);
    const rate = snap ? Number.POSITIVE_INFINITY : FOLLOW_RATE;
    const direct = snap ? Number.POSITIVE_INFINITY : DIRECT_RATE;
    this.x = snap ? tx : dampValue(this.x, tx, rate, dt);
    this.z = snap ? tz : dampValue(this.z, tz, rate, dt);
    this.distance = snap ? td : dampValue(this.distance, td, rate, dt);
    this.pitch = snap ? pitchFor(points.length) : dampValue(this.pitch, pitchFor(points.length), rate, dt);
    this.orbit = snap ? this.shot.orbit * w : dampValue(this.orbit, this.shot.orbit * w, direct, dt);
    this.lift = snap ? this.shot.lift * w : dampValue(this.lift, this.shot.lift * w, direct, dt);
    this.roll = snap ? this.shot.roll * w : dampValue(this.roll, this.shot.roll * w, direct, dt);
    this.aim = snap ? this.shot.aim * w : dampValue(this.aim, this.shot.aim * w, direct, dt);
    this.shake = Math.max(0, this.shake - SHAKE_DECAY * dt * this.shake - dt);
    const sx = Math.sin(this.time * SHAKE_FREQ) * this.shake;
    const sy = Math.cos(this.time * SHAKE_FREQ * 1.3) * this.shake;
    const across = Math.cos(this.pitch) * this.distance;
    this.camera.position.set(
      this.x + Math.sin(this.orbit) * across + sx,
      LOOK_HEIGHT + this.aim + Math.sin(this.pitch) * this.distance + this.lift + sy,
      this.z + Math.cos(this.orbit) * across,
    );
    this.camera.lookAt(this.x, LOOK_HEIGHT + this.aim, this.z);
    this.camera.rotateY(framing.yawShift);
    this.camera.rotateX(framing.pitchShift);
    this.camera.rotateZ(this.roll);
  }
}
