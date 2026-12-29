/**
 * Particle bursts for combat feedback built on the engine ParticlePool: sparks on hits, blue flecks on blocks,
 * a golden explosion for finishers, a puff of dust when someone hits the floor, a low skid of dust at a hit defender's
 * feet, a floor shockwave for quakes and a dust trail behind a rush.
 * Bursts are described as data so each event kind only names its colour, count, speed and size; hit sparks are big,
 * small, fast flecks that fly flat around the impact star (sparkStars.ts), so a hit reads without covering a face.
 * Two pools are used: an additive one for glowing sparks, drawn over the fighters, and a normal one for dust.
 */
import * as THREE from 'three';
import { ParticlePool } from '@utku/engine';
import { nodePorts } from './nodePorts';

export enum BurstKind {
  Punch = 'punch',
  Kick = 'kick',
  Block = 'block',
  GuardBreak = 'guardBreak',
  Finisher = 'finisher',
  Dust = 'dust',
  /** A flat ring of dust racing out along the floor. */
  Shockwave = 'shockwave',
  /** A small puff kicked up while dashing. */
  Trail = 'trail',
  /** A low spray of dust from a defender's feet as a hit shoves it back. */
  Skid = 'skid',
}

export interface BurstStyle {
  color: number;
  count: number;
  speed: number;
  size: number;
  life: number;
  gravity: number;
  glow: boolean;
  /** True: particles fly flat along the floor instead of upward. */
  flat: boolean;
}

/** Every burst's look; hit sparks fly flat (sideways and down, never up) so they stay under the face cards, and the skid
 * dust stays low and small so it never smears across the legs. */
export const BURST_STYLES: Readonly<Record<BurstKind, BurstStyle>> = {
  [BurstKind.Punch]: { color: 0xffd23a, count: 14, speed: 5.5, size: 0.13, life: 0.35, gravity: 4, glow: true, flat: true },
  [BurstKind.Kick]: { color: 0xffc23a, count: 18, speed: 6.5, size: 0.15, life: 0.4, gravity: 5, glow: true, flat: true },
  [BurstKind.Block]: { color: 0x6ac8ff, count: 16, speed: 3.5, size: 0.26, life: 0.45, gravity: 0, glow: true, flat: false },
  [BurstKind.GuardBreak]: { color: 0xc070ff, count: 30, speed: 5, size: 0.22, life: 0.6, gravity: 2, glow: true, flat: false },
  [BurstKind.Finisher]: { color: 0xffd23a, count: 90, speed: 9, size: 0.35, life: 0.9, gravity: 3, glow: true, flat: false },
  [BurstKind.Dust]: { color: 0xb8a890, count: 18, speed: 2, size: 0.4, life: 0.7, gravity: -1, glow: false, flat: false },
  [BurstKind.Shockwave]: { color: 0xc8b898, count: 70, speed: 11, size: 0.45, life: 0.5, gravity: 0, glow: false, flat: true },
  [BurstKind.Trail]: { color: 0xb8a890, count: 4, speed: 1, size: 0.3, life: 0.4, gravity: -1, glow: false, flat: false },
  [BurstKind.Skid]: { color: 0xd2bf9a, count: 22, speed: 1.8, size: 0.45, life: 0.55, gravity: 0, glow: false, flat: true },
};

const GLOW_CAPACITY = 600;
const DUST_CAPACITY = 200;
const DRAG = 2.5;
const SIZE_END_RATIO = 0.5;

export class HitEffects {
  private readonly glow = new ParticlePool(GLOW_CAPACITY, true, nodePorts()?.particleView ?? null);
  private readonly dust = new ParticlePool(DUST_CAPACITY, false, nodePorts()?.particleView ?? null);
  private readonly color = new THREE.Color();

  constructor(private readonly scene: THREE.Scene) {
    /** Sparks draw over the fighters: a hit lands between two bodies and head cards, which would otherwise hide it. */
    this.glow.object.traverse((o) => {
      const material = (o as THREE.Mesh).material;
      if (material) for (const m of Array.isArray(material) ? material : [material]) m.depthTest = false;
    });
    scene.add(this.glow.object, this.dust.object);
  }

  burst(kind: BurstKind, x: number, y: number, z: number): void {
    const style = BURST_STYLES[kind];
    const pool = style.glow ? this.glow : this.dust;
    this.color.setHex(style.color);
    for (let i = 0; i < style.count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const lift = style.flat ? 0 : Math.random();
      const speed = style.speed * (0.4 + Math.random() * 0.6);
      pool.emit({
        x, y, z,
        vx: Math.cos(angle) * speed * (1 - lift * 0.5),
        vy: lift * speed,
        vz: Math.sin(angle) * speed * (1 - lift * 0.5),
        r: this.color.r, g: this.color.g, b: this.color.b,
        life: style.life * (0.6 + Math.random() * 0.4),
        sizeStart: style.size,
        sizeEnd: style.size * SIZE_END_RATIO,
        alpha: 1,
        gravity: style.gravity,
        drag: DRAG,
      });
    }
  }

  update(dt: number): void {
    this.glow.update(dt);
    this.dust.update(dt);
  }

  dispose(): void {
    this.scene.remove(this.glow.object, this.dust.object);
    this.glow.dispose();
    this.dust.dispose();
  }
}
