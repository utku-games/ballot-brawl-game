/**
 * Tests the impact ring curves and pool on real Three.js objects, with no renderer.
 * A ring grows from its start radius to its end radius, fastest at first, and fades from solid to clear.
 * The pool shows a popped ring, hides it again once its life is over and frees its materials on dispose.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ImpactRings, RING_END, RING_SECONDS, RING_START, ringFade, ringScale } from './impactRings';

describe('impact rings', () => {
  it('grows from the start to the end radius, fastest at first', () => {
    expect(ringScale(0)).toBeCloseTo(RING_START);
    expect(ringScale(RING_SECONDS)).toBeCloseTo(RING_END);
    const early = ringScale(RING_SECONDS * 0.25) - ringScale(0);
    const late = ringScale(RING_SECONDS) - ringScale(RING_SECONDS * 0.75);
    expect(early).toBeGreaterThan(late);
  });

  it('stays solid at first and fades to clear', () => {
    expect(ringFade(0)).toBe(1);
    expect(ringFade(RING_SECONDS * 0.6)).toBeLessThan(1);
    expect(ringFade(RING_SECONDS)).toBeCloseTo(0);
  });

  it('shows a popped ring and hides it when its life is over', () => {
    const scene = new THREE.Scene();
    const rings = new ImpactRings(scene);
    rings.pop(1, 1, 0, 1);
    const shown = () => scene.children.filter((c) => c.visible).length;
    rings.update(RING_SECONDS / 2, new THREE.Quaternion());
    expect(shown()).toBe(1);
    rings.update(RING_SECONDS, new THREE.Quaternion());
    expect(shown()).toBe(0);
    rings.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
