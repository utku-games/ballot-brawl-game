/**
 * Pure choice of how each spectator looks: calm or cheering pose, body, hair style and colour, trouser or hat colour, shirt, build,
 * height, which way they turn and the phase of their idle bob, all from a stable hash of the spectator's id.
 * The same seat always gets the same person, so a crowd reads as varied individuals and tests can check exact results.
 * Also lays out standing onlookers along a row, for arenas without benches.
 */
import { hash2 } from './floorPatterns';

export enum HairStyle {
  Short = 'short',
  Long = 'long',
  Hat = 'hat',
}

export interface SpectatorLook {
  /** True: arms up, cheering; false: calm. */
  cheer: boolean;
  hair: HairStyle;
  hairColor: number;
  /** Trousers, and the hat when there is one. */
  pants: number;
  /** The shirt under an open jacket. */
  shirt: number;
  /** Width and height scales of the body around the average spectator. */
  build: number;
  height: number;
  /** Phase of the idle bob, radians, so neighbours never move in step. */
  phase: number;
  /** Turn about the vertical axis, radians: some face a neighbour, some the fight. */
  turn: number;
  /** 0..1, picks which of the kit's bodies for the pose this spectator wears (spectatorBodies.ts). */
  body: number;
}

/** Share of spectators who cheer with their arms up. */
export const CHEER_SHARE = 0.3;
export const HAIR_COLORS: readonly number[] = [0x1a1410, 0x3a2414, 0x6a4424, 0xb89058, 0x8a8a8a, 0x2a1a10, 0xd8c8a8];
export const PANTS_COLORS: readonly number[] = [0x22262e, 0x3a3f4a, 0x2a3a5a, 0x4a3a2a, 0x5a5a62, 0x1a1a1e];
/** Everyday shirts: white, pale blue, pale pink, light grey, cream and a soft check-like blue. */
export const SHIRT_COLORS: readonly number[] = [0xf2f0ea, 0xc8d6e8, 0xe8d0d0, 0xd0d0cc, 0xece2c8, 0x9fb4cc];
/** Shirts and jackets for casual onlookers (the benches use the politicians' suit colours). */
/** Muted everyday clothing tones (denim, camel, wine, olive, cream, slate), never toy-bright. */
export const CASUAL_COLORS: readonly number[] = [
  0x4f7a80, 0xa8905a, 0x7a4048, 0x5e6e48, 0xd8d0c0, 0x55607e, 0xa8664a, 0x6e5e7e, 0x4a5a72, 0x9a7a58, 0x8a8a88, 0xe0dcd4,
];
/** Builds from slight to solid and heights from short to tall, within everyday human proportions: the kit's heavy
 * bodies carry the stocky builds, so no body is stretched into a toy shape. */
export const BUILD_MIN = 0.9;
export const BUILD_SPAN = 0.22;
export const HEIGHT_MIN = 0.92;
export const HEIGHT_SPAN = 0.16;
/** Largest turn either way, radians. */
export const MAX_TURN = 0.5;
const CENTER = 0.5;
const TWICE = 2;
const FULL_TURN = Math.PI * 2;
const HAIR_STYLES: readonly HairStyle[] = [HairStyle.Short, HairStyle.Short, HairStyle.Long, HairStyle.Hat];
const STREAM_CHEER = 101;
const STREAM_HAIR = 103;
const STREAM_HAIR_COLOR = 107;
const STREAM_PANTS = 109;
const STREAM_BUILD = 113;
const STREAM_HEIGHT = 127;
const STREAM_PHASE = 131;
const STREAM_TURN = 137;
const STREAM_BODY = 139;
const STREAM_SHIRT = 149;

export function pickFrom<T>(list: readonly T[], value: number): T {
  return list[Math.min(list.length - 1, Math.floor(value * list.length))] as T;
}

/** The look of spectator `id`. */
export function spectatorLook(id: number): SpectatorLook {
  return {
    cheer: hash2(id, STREAM_CHEER) < CHEER_SHARE,
    hair: pickFrom(HAIR_STYLES, hash2(id, STREAM_HAIR)),
    hairColor: pickFrom(HAIR_COLORS, hash2(id, STREAM_HAIR_COLOR)),
    pants: pickFrom(PANTS_COLORS, hash2(id, STREAM_PANTS)),
    shirt: pickFrom(SHIRT_COLORS, hash2(id, STREAM_SHIRT)),
    build: BUILD_MIN + hash2(id, STREAM_BUILD) * BUILD_SPAN,
    height: HEIGHT_MIN + hash2(id, STREAM_HEIGHT) * HEIGHT_SPAN,
    phase: hash2(id, STREAM_PHASE) * FULL_TURN,
    turn: (hash2(id, STREAM_TURN) - CENTER) * TWICE * MAX_TURN,
    body: hash2(id, STREAM_BODY),
  };
}
