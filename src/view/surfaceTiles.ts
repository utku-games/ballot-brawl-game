/**
 * Picks the painted tile of the store's surface atlases (brawl-surface-atlas from utku-assets) for each arena's floor and back wall.
 * Each sheet is four tiles across and two down, 256 px a tile, in the order utku-models paints them.
 * This module is pure (names, indices and pixel rectangles); surfaceAtlas.ts loads the sheets and cuts the tiles into textures.
 */
import { ArenaKind } from './arenaKinds';
import { FloorPattern } from './floorPatterns';

/** Tiles across and down each sheet, and pixels a side of one tile (utku_models/brawl_surface_atlas.py GRID and TILE_PX). */
export const ATLAS_COLUMNS = 4;
export const ATLAS_ROWS = 2;
export const ATLAS_TILE_PX = 256;

/** Floor tiles in sheet order (FLOORS in utku-models). */
export enum FloorTile {
  Planks, Carpet, Concrete, Marble, Stage, Tiles, Grid, Parquet,
}

/** Wall tiles in sheet order (WALLS in utku-models). */
export enum WallTile {
  Panelling, Slats, Flats, Damask, Brick, Plaster, Blocks, Wainscot,
}

/** The painted tile that takes over each procedural floor pattern; a plain floor becomes stage boards. */
export const FLOOR_TILES: Readonly<Record<FloorPattern, FloorTile>> = {
  [FloorPattern.Plain]: FloorTile.Stage,
  [FloorPattern.Planks]: FloorTile.Planks,
  [FloorPattern.Tiles]: FloorTile.Tiles,
  [FloorPattern.Grid]: FloorTile.Grid,
  [FloorPattern.Concrete]: FloorTile.Concrete,
  [FloorPattern.Marble]: FloorTile.Marble,
  [FloorPattern.Carpet]: FloorTile.Carpet,
};

/** Each walled arena's back-wall tile; the Rooftop has no back wall. */
export const WALL_TILES: Readonly<Partial<Record<ArenaKind, WallTile>>> = {
  [ArenaKind.Parliament]: WallTile.Panelling,
  [ArenaKind.TradingFloor]: WallTile.Slats,
  [ArenaKind.Studio]: WallTile.Flats,
  [ArenaKind.Museum]: WallTile.Damask,
  [ArenaKind.PollingStation]: WallTile.Brick,
};

/** Metres of back wall one wall tile covers, so panels and slats keep a real size on the 7 m wall. */
export const WALL_TILE_METERS = 2.4;

/** A tile's pixel rectangle on its sheet, from the top-left corner. */
export interface TileRect {
  x: number;
  y: number;
  size: number;
}

/** Where tile `index` sits on a sheet. */
export function tileRect(index: number): TileRect {
  const column = index % ATLAS_COLUMNS;
  const row = Math.floor(index / ATLAS_COLUMNS) % ATLAS_ROWS;
  return { x: column * ATLAS_TILE_PX, y: row * ATLAS_TILE_PX, size: ATLAS_TILE_PX };
}

/** How often a tile covering `tileMeters` repeats across a surface `width` x `height` metres. */
export function tileRepeat(width: number, height: number, tileMeters: number): [number, number] {
  return [width / tileMeters, height / tileMeters];
}
