/**
 * Tests that a hit's effect never covers a face: every roster fighter's face card stands above FACE_FLOOR, and every
 * impact star (any family, crowded or not) ends below it, so their bounding boxes cannot overlap.
 * Hit sparks fly flat, so they never rise into the cards either, and a second star close by is drawn smaller.
 * Builds real rigs in a headless scene, so no WebGL is needed.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { creditFor, toneOf } from '../roster/credits';
import { ROSTER } from '../roster/roster';
import { buildFighterRig } from './fighterModel';
import { BURST_STYLES, BurstKind } from './hitEffects';
import { SparkStars } from './sparkStars';
import { CROWD_DISTANCE, FACE_FLOOR, MAX_RADIUS, starHeight, starRadius } from './starPlacement';

const TEAM = 0x3a8dff;
/** Move family scales used by matchView.ts: punch, item, kick and finisher. */
const FAMILY_SCALES = [1, 1.1, 1.2, 1.7];

/** The bounding box of a popped star at its pop peak. */
function starBox(familyScale: number, crowded: boolean): THREE.Box3 {
  const scene = new THREE.Scene();
  const stars = new SparkStars(scene);
  const radius = starRadius(familyScale, crowded);
  stars.pop(0, starHeight(radius), 0, TEAM, radius);
  stars.update(0.075, new THREE.Quaternion());
  const root = scene.children.find((c) => c.visible) as THREE.Object3D;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true);
  stars.dispose();
  return box;
}

describe('impact star placement', () => {
  it('keeps every face card above the face floor', () => {
    for (const def of ROSTER) {
      const rig = buildFighterRig(def, toneOf(def.id), new THREE.Texture(), creditFor(def.id), TEAM);
      rig.root.updateMatrixWorld(true);
      expect(new THREE.Box3().setFromObject(rig.card.mesh).min.y, def.id).toBeGreaterThan(FACE_FLOOR);
    }
  });

  it('keeps every star, crowded or not, below the face floor and above the ground', () => {
    for (const scale of FAMILY_SCALES) {
      for (const crowded of [false, true]) {
        const box = starBox(scale, crowded);
        expect(box.max.y).toBeLessThanOrEqual(FACE_FLOOR + 1e-6);
        expect(box.min.y).toBeGreaterThanOrEqual(-1e-6);
        expect(box.max.x - box.min.x).toBeLessThanOrEqual(MAX_RADIUS * 2 + 1e-6);
      }
    }
  });

  it('draws a second star close by smaller', () => {
    expect(starRadius(1, true)).toBeLessThan(starRadius(1, false));
    const stars = new SparkStars(new THREE.Scene());
    stars.pop(0, 0.5, 0, TEAM, 0.2);
    expect(stars.liveNear(CROWD_DISTANCE / 2, 0, CROWD_DISTANCE)).toBe(true);
    expect(stars.liveNear(CROWD_DISTANCE * 2, 0, CROWD_DISTANCE)).toBe(false);
  });

  it('flies hit sparks flat so they never rise into the cards', () => {
    expect(BURST_STYLES[BurstKind.Punch].flat).toBe(true);
    expect(BURST_STYLES[BurstKind.Kick].flat).toBe(true);
    expect(BURST_STYLES[BurstKind.Punch].gravity).toBeGreaterThanOrEqual(0);
  });
});
