/**
 * Arcade impact rings: a thin white shock ring with a dark ink edge that bursts out from a hit behind the impact star,
 * so a landed blow reads as a ring of force in a still frame as well as in motion.
 * Rings are flat geometry billboarded to the camera and drawn over the bodies, from a small pool; each grows fast,
 * thins and fades out within a fifth of a second.
 * The growth and fade curves are pure functions (ringScale, ringFade) so their timing is tested without a renderer.
 */
import * as THREE from 'three';
import { STAR_RENDER_ORDER } from './sparkStars';

/** Seconds a ring stays on screen. */
export const RING_SECONDS = 0.22;
/** Ring radius at birth and at the end of its life, meters, for a punch; kicks and finishers scale it. */
export const RING_START = 0.35;
export const RING_END = 1.25;
/** Ring band as a share of its radius: the white band and the ink edge just outside it. */
const BAND_INNER = 0.86;
const INK_INNER = 1;
const INK_OUTER = 1.07;
const SEGMENTS = 40;
const INK = 0x1a0c04;
const WHITE = 0xffffff;
const POOL = 6;
/** Rings draw just under the star outline, so the star always sits on top of its ring. */
const RENDER_ORDER = STAR_RENDER_ORDER - 1;
/** Growth curve exponent: above 1 makes the ring burst out fast and slow near its full size. */
const EASE_OUT = 3;

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Radius of a ring `t` seconds into its life, in meters at size 1: fast out of the hit, easing to its full size. */
export function ringScale(t: number): number {
  const u = clamp01(t / RING_SECONDS);
  return RING_START + (RING_END - RING_START) * (1 - (1 - u) ** EASE_OUT);
}

/** Opacity of a ring `t` seconds into its life: solid for the first third, then fading to nothing. */
export function ringFade(t: number): number {
  const u = clamp01(t / RING_SECONDS);
  const solid = 1 / EASE_OUT;
  return u < solid ? 1 : 1 - (u - solid) / (1 - solid);
}

interface Ring {
  root: THREE.Group;
  materials: THREE.MeshBasicMaterial[];
  age: number;
  size: number;
}

function ringMaterial(color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

export class ImpactRings {
  private readonly band = new THREE.RingGeometry(BAND_INNER, INK_INNER, SEGMENTS);
  private readonly edge = new THREE.RingGeometry(INK_INNER, INK_OUTER, SEGMENTS);
  private readonly rings: Ring[] = [];
  private next = 0;

  constructor(private readonly scene: THREE.Scene) {
    for (let i = 0; i < POOL; i += 1) {
      const ink = ringMaterial(INK);
      const white = ringMaterial(WHITE);
      const back = new THREE.Mesh(this.edge, ink);
      const front = new THREE.Mesh(this.band, white);
      back.renderOrder = RENDER_ORDER;
      front.renderOrder = RENDER_ORDER;
      const root = new THREE.Group();
      root.add(back, front);
      root.visible = false;
      scene.add(root);
      this.rings.push({ root, materials: [ink, white], age: RING_SECONDS, size: 1 });
    }
  }

  /** Bursts a ring at a point; `size` scales it (1 for a punch). */
  pop(x: number, y: number, z: number, size: number): void {
    const ring = this.rings[this.next];
    this.next = (this.next + 1) % this.rings.length;
    ring.age = 0;
    ring.size = size;
    ring.root.position.set(x, y, z);
    ring.root.visible = true;
  }

  /** Ages the rings and turns them to face the camera. */
  update(dt: number, cameraQuat: THREE.Quaternion): void {
    for (const ring of this.rings) {
      if (!ring.root.visible) continue;
      ring.age += dt;
      if (ring.age >= RING_SECONDS) {
        ring.root.visible = false;
        continue;
      }
      ring.root.quaternion.copy(cameraQuat);
      ring.root.scale.setScalar(ringScale(ring.age) * ring.size);
      const fade = ringFade(ring.age);
      for (const m of ring.materials) m.opacity = fade;
    }
  }

  dispose(): void {
    for (const ring of this.rings) {
      this.scene.remove(ring.root);
      for (const m of ring.materials) m.dispose();
    }
    this.band.dispose();
    this.edge.dispose();
  }
}
