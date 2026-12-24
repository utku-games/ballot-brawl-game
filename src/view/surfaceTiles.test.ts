/**
 * Tests for the surface atlas tile choice: every floor pattern and every walled arena has a tile, and tiles sit on the sheet's grid.
 * The tile order must match the sheets utku-models paints, four across and two down at 256 px a tile.
 * Repeats keep a tile's real size whatever the surface size.
 */
import { describe, expect, it } from 'vitest';
import { arenaHasRingOuts, ARENA_ORDER } from './arenaKinds';
import { FloorPattern } from './floorPatterns';
import { ATLAS_COLUMNS, ATLAS_ROWS, ATLAS_TILE_PX, FLOOR_TILES, FloorTile, WALL_TILES, WallTile, tileRect, tileRepeat } from './surfaceTiles';

describe('surface tiles', () => {
  it('has a floor tile for every floor pattern', () => {
    for (const pattern of Object.values(FloorPattern)) expect(FLOOR_TILES[pattern]).toBeDefined();
  });

  it('gives every walled arena a wall tile and the open rooftop none', () => {
    for (const kind of ARENA_ORDER) expect(WALL_TILES[kind] === undefined).toBe(arenaHasRingOuts(kind));
  });

  it('lays tiles left to right, then top to bottom', () => {
    expect(tileRect(FloorTile.Planks)).toEqual({ x: 0, y: 0, size: ATLAS_TILE_PX });
    expect(tileRect(FloorTile.Marble)).toEqual({ x: 3 * ATLAS_TILE_PX, y: 0, size: ATLAS_TILE_PX });
    expect(tileRect(WallTile.Brick)).toEqual({ x: 0, y: ATLAS_TILE_PX, size: ATLAS_TILE_PX });
    expect(tileRect(WallTile.Wainscot)).toEqual({ x: 3 * ATLAS_TILE_PX, y: ATLAS_TILE_PX, size: ATLAS_TILE_PX });
  });

  it('keeps every tile on the sheet', () => {
    for (let i = 0; i < ATLAS_COLUMNS * ATLAS_ROWS; i += 1) {
      const r = tileRect(i);
      expect(r.x + r.size).toBeLessThanOrEqual(ATLAS_COLUMNS * ATLAS_TILE_PX);
      expect(r.y + r.size).toBeLessThanOrEqual(ATLAS_ROWS * ATLAS_TILE_PX);
    }
  });

  it('repeats a tile once per tile size of surface', () => {
    expect(tileRepeat(12, 6, 2)).toEqual([6, 3]);
  });
});
