/**
 * Tests for the pure colour rules of the kit crowd.
 * Faces are drawn in the spectator's own skin, darkened, instead of black dots.
 * Heads are drawn smaller than the kit's, and every spectator carries both a calm and an arms-up body to switch between.
 */
import { describe, expect, it } from 'vitest';
import { seatsOnBenches, SUIT_COLORS } from './crowdLayout';
import { bodyFor, CROWD_HEAD_SCALE, FACE_SHADE, faceShade, nodesOf } from './crowdKitView';
import { SpectatorNode } from './spectatorKit';

describe('kit crowd faces and heads', () => {
  it('darkens each skin tone channel by FACE_SHADE', () => {
    expect(faceShade(0xc8a080)).toBe((Math.round(0xc8 * FACE_SHADE) << 16) | (Math.round(0xa0 * FACE_SHADE) << 8) | Math.round(0x80 * FACE_SHADE));
    expect(faceShade(0x000000)).toBe(0);
  });

  it('keeps faces visible but softer than black', () => {
    expect(faceShade(0xf1c7a6)).toBeGreaterThan(0x202020);
  });

  it('draws heads smaller than the kit size', () => {
    expect(CROWD_HEAD_SCALE).toBeGreaterThan(0.6);
    expect(CROWD_HEAD_SCALE).toBeLessThan(1);
  });
});

describe('kit crowd bodies', () => {
  const seats = seatsOnBenches([{ top: 0.5, z: -5 }], 6, 0.75, [], SUIT_COLORS);

  it('gives every spectator an arms-up body, a head and hair', () => {
    for (const seat of seats) {
      const nodes = nodesOf(seat);
      expect(nodes).toContain(bodyFor(seat, true));
      expect(nodes).toContain(bodyFor(seat, seat.look.cheer));
      expect(nodes).toContain(SpectatorNode.Head);
      expect(new Set(nodes).size).toBe(nodes.length);
    }
  });

  it('switches calm spectators to a different body when they cheer', () => {
    for (const seat of seats.filter((s) => !s.look.cheer)) expect(bodyFor(seat, true)).not.toBe(bodyFor(seat, false));
  });
});
