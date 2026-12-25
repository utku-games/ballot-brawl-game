/**
 * Tests the Polling Station on real Three.js groups, with no mocks: the full arena builds with its set pieces and crowd.
 * No set piece stands on the fighting floor, so the floor stays clear of props as the art direction asks.
 * The arena has walls (no ring-outs) and its own painted back-wall tile.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ARENA_HALF_DEPTH, ARENA_HALF_WIDTH } from '../core/arena';
import { arenaHasRingOuts, ArenaKind, ARENA_STYLES } from './arenaKinds';
import { arenaMaterials } from './arenaKit';
import { buildArena } from './arenaModels';
import { CROWD_KEY } from './crowdView';
import { buildPollingStationSet } from './pollingStationSet';
import { WALL_TILES } from './surfaceTiles';

describe('the Polling Station', () => {
  it('builds with a crowd and keeps its walls', () => {
    const scene = buildArena(ArenaKind.PollingStation);
    let crowds = 0;
    scene.group.traverse((o) => { if (o.name === CROWD_KEY) crowds += 1; });
    expect(crowds).toBeGreaterThan(0);
    expect(arenaHasRingOuts(ArenaKind.PollingStation)).toBe(false);
    expect(WALL_TILES[ArenaKind.PollingStation]).toBeDefined();
  });

  it('keeps every set piece off the fighting floor', () => {
    const group = new THREE.Group();
    buildPollingStationSet(group, ARENA_STYLES[ArenaKind.PollingStation], arenaMaterials(ARENA_STYLES[ArenaKind.PollingStation]));
    group.updateMatrixWorld(true);
    for (const child of group.children) {
      const b = new THREE.Box3().setFromObject(child);
      const onFloor = b.max.z > -ARENA_HALF_DEPTH && b.min.z < ARENA_HALF_DEPTH && b.max.x > -ARENA_HALF_WIDTH && b.min.x < ARENA_HALF_WIDTH;
      expect(onFloor, child.name || child.type).toBe(false);
    }
  });
});
