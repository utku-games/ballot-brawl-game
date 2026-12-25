/**
 * The arenas with their lighting environments and colour palettes: one per story category plus The Rooftop and The Polling Station.
 * Parliament for politicians, a trading floor for tycoons, a museum hall for legends, a TV studio for celebrities, and
 * an open rooftop without walls (the only arena with ring-outs), and a school hall on election day.
 * Kept as data (colours, surface presets and floor pattern) so the arena builder and the menus share the same look.
 */
import type { RenderEnvironment, SurfaceLook, SurfacePreset } from '@utku/engine';
import { FloorPattern } from './floorPatterns';
import { Category } from '../roster/rosterTypes';

export enum ArenaKind {
  Parliament = 'parliament',
  TradingFloor = 'tradingFloor',
  Museum = 'museum',
  Studio = 'studio',
  /** An open platform with no walls: hard hits knock fighters off. */
  Rooftop = 'rooftop',
  /** A school hall on election day: voting booths, a tally board and bunting. */
  PollingStation = 'pollingStation',
}

/** An engine surface preset with optional tweaks; the colour comes from the style's palette. */
export interface SurfaceSpec {
  preset: SurfacePreset;
  tweaks: Partial<SurfaceLook>;
}

/** Which surface each part of an arena is made of. Trim is always polished metal. */
export interface ArenaSurfaces {
  floor: SurfaceSpec;
  wall: SurfaceSpec;
  accent: SurfaceSpec;
}

export interface ArenaStyle {
  label: string;
  surfaces: ArenaSurfaces;
  floorPattern: FloorPattern;
  /** Meters of floor one pattern tile covers. */
  floorTile: number;
  floor: number;
  floorEdge: number;
  wall: number;
  trim: number;
  accent: number;
  environment: RenderEnvironment;
}

export const ARENA_FOR_CATEGORY: Readonly<Record<Category, ArenaKind>> = {
  [Category.Politicians]: ArenaKind.Parliament,
  [Category.Tycoons]: ArenaKind.TradingFloor,
  [Category.Legends]: ArenaKind.Museum,
  [Category.Celebrities]: ArenaKind.Studio,
  /** Specials have no story; Brawl picks its own arena. */
  [Category.Specials]: ArenaKind.Studio,
};

/**
 * Depth haze in each arena's fog colour, lighter than its back wall: the match camera sits about 8 m from the fight and
 * 16 m from the back wall, so haze starting at 8 m leaves the fighters clear and lifts the back wall by about half and
 * the crowd by about a fifth, which separates the layers. The open Rooftop hazes its skyline over a longer range, thin
 * enough that the painted sunset still reads.
 */
export const ARENA_FOG_NEAR = 8;
export const ARENA_FOG_FAR = 24;
export const ROOFTOP_FOG_NEAR = 18;
export const ROOFTOP_FOG_FAR = 110;

export const ARENA_ORDER: readonly ArenaKind[] = [ArenaKind.Parliament, ArenaKind.TradingFloor, ArenaKind.Museum, ArenaKind.Studio, ArenaKind.Rooftop, ArenaKind.PollingStation];

/** True for arenas without walls, where fighters can be knocked off. */
export function arenaHasRingOuts(kind: ArenaKind): boolean {
  return kind === ArenaKind.Rooftop;
}

export const ARENA_STYLES: Readonly<Record<ArenaKind, ArenaStyle>> = {
  [ArenaKind.Parliament]: {
    label: 'The Chamber',
    surfaces: { floor: { preset: 'wood', tweaks: {} }, wall: { preset: 'stone', tweaks: {} }, accent: { preset: 'vinyl', tweaks: {} } },
    floorPattern: FloorPattern.Planks, floorTile: 1.6,
    floor: 0x7a5232, floorEdge: 0x4f3420, wall: 0x2e4a34, trim: 0xc9a45a, accent: 0x2f7d4a,
    environment: {
      skyTopColor: 0x1b2a22, skyBottomColor: 0x4d6b55, fogColor: 0x5a7262, fogNear: ARENA_FOG_NEAR, fogFar: ARENA_FOG_FAR,
      sunDirection: { x: -0.5, y: 0.9, z: 0.55 }, sunColor: 0xffe2b0, ambientColor: 0x8aa0b4,
    },
  },
  [ArenaKind.TradingFloor]: {
    label: 'The Trading Floor',
    surfaces: { floor: { preset: 'plastic', tweaks: { roughness: 0.45, clearcoatRoughness: 0.45 } }, wall: { preset: 'stone', tweaks: { roughness: 0.5 } }, accent: { preset: 'vinyl', tweaks: {} } },
    floorPattern: FloorPattern.Carpet, floorTile: 2,
    floor: 0x23262e, floorEdge: 0x15171c, wall: 0x101827, trim: 0x30d07a, accent: 0xe8b23a,
    environment: {
      skyTopColor: 0x060a14, skyBottomColor: 0x1d2a44, fogColor: 0x24345a, fogNear: ARENA_FOG_NEAR, fogFar: ARENA_FOG_FAR,
      sunDirection: { x: 0.4, y: 1, z: 0.6 }, sunColor: 0xd8e6ff, ambientColor: 0x7d8fb8,
    },
  },
  [ArenaKind.Studio]: {
    label: 'The Studio',
    surfaces: { floor: { preset: 'plastic', tweaks: { roughness: 0.35, clearcoatRoughness: 0.4 } }, wall: { preset: 'stone', tweaks: {} }, accent: { preset: 'fabric', tweaks: { sheen: 0.2 } } },
    floorPattern: FloorPattern.Plain, floorTile: 1,
    floor: 0x1e1a24, floorEdge: 0x111014, wall: 0x6a2a8a, trim: 0xffc84a, accent: 0xb0182a,
    environment: {
      skyTopColor: 0x0a0812, skyBottomColor: 0x2a1a3a, fogColor: 0x34244a, fogNear: ARENA_FOG_NEAR, fogFar: ARENA_FOG_FAR,
      sunDirection: { x: 0.1, y: 1, z: 0.8 }, sunColor: 0xfff0e0, ambientColor: 0x9a88b8,
    },
  },
  [ArenaKind.Rooftop]: {
    label: 'The Rooftop',
    surfaces: { floor: { preset: 'stone', tweaks: {} }, wall: { preset: 'stone', tweaks: {} }, accent: { preset: 'stone', tweaks: { roughness: 0.6 } } },
    floorPattern: FloorPattern.Concrete, floorTile: 4,
    floor: 0x6a6660, floorEdge: 0xffc84a, wall: 0x1c2233, trim: 0xffc84a, accent: 0x8a93a6,
    environment: {
      skyTopColor: 0x1a2a5a, skyBottomColor: 0xe88a5a, fogColor: 0xdc926c, fogNear: ROOFTOP_FOG_NEAR, fogFar: ROOFTOP_FOG_FAR,
      sunDirection: { x: -0.6, y: 0.7, z: 0.4 }, sunColor: 0xffd0a0, ambientColor: 0xa090b0,
    },
  },
  [ArenaKind.PollingStation]: {
    label: 'The Polling Station',
    surfaces: { floor: { preset: 'plastic', tweaks: { roughness: 0.4, clearcoatRoughness: 0.35 } }, wall: { preset: 'stone', tweaks: {} }, accent: { preset: 'fabric', tweaks: { sheen: 0.2 } } },
    floorPattern: FloorPattern.Tiles, floorTile: 1.2,
    floor: 0x8a7a5e, floorEdge: 0x4a3f30, wall: 0x7a3a2c, trim: 0x2f6fd0, accent: 0xd8303a,
    environment: {
      skyTopColor: 0x1a1830, skyBottomColor: 0x5a4a5a, fogColor: 0x6a5a62, fogNear: ARENA_FOG_NEAR, fogFar: ARENA_FOG_FAR,
      sunDirection: { x: 0.35, y: 0.95, z: 0.6 }, sunColor: 0xfff2dc, ambientColor: 0x98a0c0,
    },
  },
  [ArenaKind.Museum]: {
    label: 'The Grand Gallery',
    surfaces: { floor: { preset: 'stone', tweaks: { roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.08 } }, wall: { preset: 'stone', tweaks: {} }, accent: { preset: 'stone', tweaks: { roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.08 } } },
    floorPattern: FloorPattern.Marble, floorTile: 3.2,
    floor: 0xd9d3c4, floorEdge: 0xa89f8a, wall: 0x7a2e2e, trim: 0xd4af37, accent: 0xf2ece0,
    environment: {
      skyTopColor: 0x3a2020, skyBottomColor: 0x8a5a4a, fogColor: 0x9a6a58, fogNear: ARENA_FOG_NEAR, fogFar: ARENA_FOG_FAR,
      sunDirection: { x: -0.55, y: 0.85, z: 0.6 }, sunColor: 0xffe8c8, ambientColor: 0x98a0b8,
    },
  },
};
