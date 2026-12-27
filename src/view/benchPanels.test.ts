/**
 * Tests the Chamber bench panelling plan: every row gets a nosing, a kick and evenly spaced stiles on its front face.
 * It checks that stiles stay inside the bench width and inside each row's visible band, and that the front row stands on the floor.
 * Builds plain data and one merged group only; no shaders are compiled.
 */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BenchPart, STILE_SPACING, addBenchPanelling, benchFrontParts } from './benchPanels';

const ROWS = [{ top: 0.5, z: -3 }, { top: 1, z: -3.9 }];
const WIDTH = 12;
const DEPTH = 0.9;

describe('benchFrontParts', () => {
  const parts = benchFrontParts(ROWS, WIDTH, DEPTH);

  it('gives each row one nosing, one kick and stiles across the width', () => {
    expect(parts.filter((p) => p.part === BenchPart.Nosing)).toHaveLength(ROWS.length);
    expect(parts.filter((p) => p.part === BenchPart.Kick)).toHaveLength(ROWS.length);
    const stiles = parts.filter((p) => p.part === BenchPart.Stile);
    expect(stiles).toHaveLength(ROWS.length * (Math.floor(WIDTH / STILE_SPACING) + 1));
    for (const s of stiles) expect(Math.abs(s.centre[0]) + s.size[0] / 2).toBeLessThanOrEqual(WIDTH / 2 + 1e-9);
  });

  it('keeps every part inside its row band, on the front face', () => {
    for (const p of parts) {
      const row = ROWS.findIndex((r) => Math.abs(p.centre[2] - (r.z + DEPTH / 2)) < 0.2);
      expect(row).toBeGreaterThanOrEqual(0);
      const bottom = row === 0 ? 0 : ROWS[row - 1].top;
      expect(p.centre[1] - p.size[1] / 2).toBeGreaterThanOrEqual(bottom - 1e-9);
      expect(p.centre[1] + p.size[1] / 2).toBeLessThanOrEqual(ROWS[row].top + 1e-9);
    }
  });
});

describe('addBenchPanelling', () => {
  it('merges the panelling into three meshes', () => {
    const group = new THREE.Group();
    const meshes = addBenchPanelling(group, ROWS, WIDTH, DEPTH, new THREE.MeshStandardMaterial({ color: 0x2f7d4a }));
    expect(meshes).toHaveLength(3);
    expect(group.children).toHaveLength(3);
  });
});
