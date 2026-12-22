/**
 * Moves the engine's perspective camera to the framing target with smoothing, plus screen shake and finisher zoom.
 * The camera looks at the fight from the front and a little above (about 15 degrees down) from close in, so a 1v1
 * fills about half the screen height side-on against the painted stage while every face stays visible; team fights
 * look down a little more steeply (about 22 degrees) from further back so fighters at different depths stay apart.
 * Shake and zoom are short decaying offsets triggered by the match view on big hits, and the view is turned slightly so
 * the fighters sit in the part of the screen the HUD and touch buttons leave uncovered.
 */
import * as THREE from 'three';
import { dampValue } from '@utku/engine';
import { DUEL_PITCH, fovForAspect, frameFighters, pitchFor } from './cameraFraming';
import { NO_INSETS, type ScreenInsets } from './screenInsets';

/** Height of the look-at point, meters: about chest height, so heads sit in the upper middle of the frame. */
const LOOK_HEIGHT = 1.4;
const FOLLOW_RATE = 4;
const SHAKE_DECAY = 7;
const SHAKE_FREQ = 47;
const ZOOM_DECAY = 1.8;
const ZOOM_DISTANCE_SCALE = 0.55;

export class CameraRig {
  private x = 0;
  private z = 0;
  private distance = 12;
  private pitch = DUEL_PITCH;
  private shake = 0;
  private zoom = 0;
  private zoomX = 0;
  private zoomZ = 0;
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

  /** Briefly zooms toward a point (finisher cut-in); strength 1 is the full zoom, 0 none. */
  zoomTo(x: number, z: number, strength: number): void {
    this.zoom = strength;
    this.zoomX = x;
    this.zoomZ = z;
  }

  update(points: ReadonlyArray<{ x: number; z: number }>, dt: number, snap: boolean): void {
    this.time += dt;
    const fov = fovForAspect(this.camera.aspect);
    if (fov !== this.camera.fov) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const framing = frameFighters({ points, aspect: this.camera.aspect, fovY: THREE.MathUtils.degToRad(this.camera.fov), insets: this.insets });
    const z = Math.min(1, this.zoom);
    const tx = framing.targetX + (this.zoomX - framing.targetX) * z;
    const tz = framing.targetZ + (this.zoomZ - framing.targetZ) * z;
    const td = framing.distance * (1 - (1 - ZOOM_DISTANCE_SCALE) * z);
    const rate = snap ? Number.POSITIVE_INFINITY : FOLLOW_RATE;
    this.x = snap ? tx : dampValue(this.x, tx, rate, dt);
    this.z = snap ? tz : dampValue(this.z, tz, rate, dt);
    this.distance = snap ? td : dampValue(this.distance, td, rate, dt);
    this.pitch = snap ? pitchFor(points.length) : dampValue(this.pitch, pitchFor(points.length), rate, dt);
    this.shake = Math.max(0, this.shake - SHAKE_DECAY * dt * this.shake - dt);
    this.zoom = Math.max(0, this.zoom - ZOOM_DECAY * dt);
    const sx = Math.sin(this.time * SHAKE_FREQ) * this.shake;
    const sy = Math.cos(this.time * SHAKE_FREQ * 1.3) * this.shake;
    this.camera.position.set(
      this.x + sx,
      LOOK_HEIGHT + Math.sin(this.pitch) * this.distance + sy,
      this.z + Math.cos(this.pitch) * this.distance,
    );
    this.camera.lookAt(this.x, LOOK_HEIGHT, this.z);
    this.camera.rotateY(framing.yawShift);
    this.camera.rotateX(framing.pitchShift);
  }
}
