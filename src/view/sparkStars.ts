/**
 * Arcade impact stars: a spiky star with a dark outline and impact lines, popped at a hit in the hitter's team colour so a blow reads in a still frame.
 * Stars are real geometry billboarded to the camera, not textured quads, so no render pass ever draws an empty square around them.
 * Each hit takes a star from a small pool, which scales in with an overshoot, keeps a random spin and shrinks away.
 */
import * as THREE from 'three';

const POINTS = 9;
/** Star radii in units of the star's size: outline, fill tips and the fill's inner notches. */
const OUTLINE_OUTER = 0.52;
const OUTLINE_INNER = 0.27;
const OUTER = 0.44;
const INNER = 0.2;
const OUTLINE = 0x1a0c04;
/** Impact lines: how many, where each starts and ends, and its width at the base, in units of the star's size. */
const LINES = 12;
const LINE_INNER = 0.62;
const LINE_OUTER = 0.95;
const LINE_WIDTH = 0.05;
/** Seconds a star stays on screen. */
export const STAR_SECONDS = 0.3;
/** Scale at the peak of the pop-in, and the share of the life the pop-in takes. */
const POP_PEAK = 1.25;
/** Scale a star is born at, so the very frame of the hit already shows it. */
export const POP_START = 0.55;
/** Outermost point of a star's geometry (its impact lines) at the pop peak, in units of the star's scale. */
export const STAR_EXTENT = LINE_OUTER * POP_PEAK;
const POP_SHARE = 0.25;
const POOL = 8;
/** Draw order above the fighter bodies and the hit sparks but below the head cards; the outline draws first, the fill and lines over it. */
export const STAR_RENDER_ORDER = 20;
const RENDER_ORDER = STAR_RENDER_ORDER;
const HALF = 0.5;

function starShape(outer: number, inner: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < POINTS * 2; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI * i) / POINTS + Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return shape;
}

function lineShapes(): THREE.Shape[] {
  const shapes: THREE.Shape[] = [];
  for (let i = 0; i < LINES; i += 1) {
    const a = (Math.PI * 2 * (i + HALF)) / LINES;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const shape = new THREE.Shape();
    shape.moveTo(c * LINE_INNER - s * LINE_WIDTH, s * LINE_INNER + c * LINE_WIDTH);
    shape.lineTo(c * LINE_OUTER, s * LINE_OUTER);
    shape.lineTo(c * LINE_INNER + s * LINE_WIDTH, s * LINE_INNER - c * LINE_WIDTH);
    shape.closePath();
    shapes.push(shape);
  }
  return shapes;
}

/** Scale of a star at `t` seconds into its life: born at POP_START, a fast pop past full size, then a shrink away. */
export function starScale(t: number): number {
  const u = Math.min(1, Math.max(0, t / STAR_SECONDS));
  if (u < POP_SHARE) return POP_START + (u / POP_SHARE) * (POP_PEAK - POP_START);
  return POP_PEAK * (1 - ((u - POP_SHARE) / (1 - POP_SHARE)) ** 2);
}

interface Star {
  root: THREE.Group;
  fill: THREE.MeshBasicMaterial;
  age: number;
  size: number;
  spin: number;
}

function overlay(color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });
}

export class SparkStars {
  private readonly outline = new THREE.ShapeGeometry(starShape(OUTLINE_OUTER, OUTLINE_INNER));
  private readonly fillShape = new THREE.ShapeGeometry([starShape(OUTER, INNER), ...lineShapes()]);
  private readonly ink = overlay(OUTLINE);
  private readonly stars: Star[] = [];
  private next = 0;

  constructor(private readonly scene: THREE.Scene) {
    for (let i = 0; i < POOL; i += 1) {
      const fill = overlay(0xffffff);
      const back = new THREE.Mesh(this.outline, this.ink);
      const front = new THREE.Mesh(this.fillShape, fill);
      back.renderOrder = RENDER_ORDER;
      front.renderOrder = RENDER_ORDER + 1;
      const root = new THREE.Group();
      root.add(back, front);
      root.visible = false;
      scene.add(root);
      this.stars.push({ root, fill, age: STAR_SECONDS, size: 0, spin: 0 });
    }
  }

  /** True when a star that is still showing sits within `distance` meters of (x, z) across the floor. */
  liveNear(x: number, z: number, distance: number): boolean {
    return this.stars.some((s) => s.root.visible && Math.hypot(s.root.position.x - x, s.root.position.z - z) < distance);
  }

  /** Pops a star at a point in a team colour; `radius` is its outermost reach at the pop peak, meters. */
  pop(x: number, y: number, z: number, color: number, radius: number): void {
    const star = this.stars[this.next];
    this.next = (this.next + 1) % this.stars.length;
    star.age = 0;
    star.size = radius / STAR_EXTENT;
    star.spin = Math.random() * Math.PI;
    star.root.position.set(x, y, z);
    star.root.visible = true;
    star.fill.color.setHex(color);
  }

  /** Ages the stars and turns them to face the camera. */
  update(dt: number, cameraQuat: THREE.Quaternion): void {
    for (const star of this.stars) {
      if (!star.root.visible) continue;
      star.age += dt;
      if (star.age >= STAR_SECONDS) {
        star.root.visible = false;
        continue;
      }
      star.root.quaternion.copy(cameraQuat);
      star.root.rotateZ(star.spin);
      star.root.scale.setScalar(starScale(star.age) * star.size);
    }
  }

  dispose(): void {
    for (const star of this.stars) {
      this.scene.remove(star.root);
      star.fill.dispose();
    }
    this.outline.dispose();
    this.fillShape.dispose();
    this.ink.dispose();
  }
}
