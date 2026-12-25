/**
 * Tests the near layer of the walled arenas on real Three.js groups, with no mocks.
 * Every piece stays off the fighting floor and under the near-layer height, so it never hides a fighter's head.
 * The open Rooftop has no front edge and gets no pieces.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ARENA_HALF_DEPTH } from '../core/arena';
import { ArenaKind, ARENA_STYLES } from './arenaKinds';
import { arenaMaterials } from './arenaKit';
import { addNearLayer, NEAR_MAX_HEIGHT } from './nearLayer';

function nearGroup(kind: ArenaKind): THREE.Group {
  const group = new THREE.Group();
  addNearLayer(group, kind, arenaMaterials(ARENA_STYLES[kind]));
  group.updateMatrixWorld(true);
  return group;
}

describe('addNearLayer', () => {
  it('keeps every piece low and off the fighting floor', () => {
    for (const kind of [ArenaKind.Parliament, ArenaKind.TradingFloor, ArenaKind.Museum, ArenaKind.Studio, ArenaKind.PollingStation]) {
      const group = nearGroup(kind);
      expect(group.children.length).toBeGreaterThan(0);
      const bounds = new THREE.Box3().setFromObject(group);
      expect(bounds.max.y).toBeLessThanOrEqual(NEAR_MAX_HEIGHT);
      expect(bounds.min.z).toBeGreaterThanOrEqual(ARENA_HALF_DEPTH);
    }
  });

  it('leaves the open Rooftop bare', () => {
    expect(nearGroup(ArenaKind.Rooftop).children).toHaveLength(0);
  });
});
