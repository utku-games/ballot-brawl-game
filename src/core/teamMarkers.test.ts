/**
 * Tests for the team markers: every side up to four gets a unique colour, shape and letter.
 * The CSS colour mirrors the Three.js colour, and the spoken name carries the letter, colour and shape.
 * Sides outside the supported range raise the domain error instead of returning undefined fields.
 */
import { describe, expect, it } from 'vitest';
import { InvalidStateError } from './errors';
import { cssHex, MAX_MARKED_TEAMS, TEAM_PALETTE, TeamShape, teamMarker } from './teamMarkers';

const SIDES = Array.from({ length: MAX_MARKED_TEAMS }, (_, i) => i);

describe('teamMarker', () => {
  it('supports four sides', () => {
    expect(MAX_MARKED_TEAMS).toBe(4);
  });

  it('gives every side a unique colour, shape and letter', () => {
    const markers = SIDES.map(teamMarker);
    for (const field of ['hex', 'shape', 'letter', 'name'] as const) {
      expect(new Set(markers.map((m) => m[field])).size).toBe(MAX_MARKED_TEAMS);
    }
    expect(new Set(markers.map((m) => m.shape))).toEqual(new Set(Object.values(TeamShape)));
  });

  it('keeps the first two sides as the familiar blue circle and red square', () => {
    expect(teamMarker(0)).toMatchObject({ hex: TEAM_PALETTE[0], shape: TeamShape.Circle, letter: 'A', css: '#3a8dff' });
    expect(teamMarker(1)).toMatchObject({ hex: TEAM_PALETTE[1], shape: TeamShape.Square, letter: 'B', css: '#ff4a4a' });
  });

  it('names a side by letter, colour and shape', () => {
    expect(teamMarker(2).name).toBe('Team C (cyan triangle)');
  });

  it('mirrors the hex colour as CSS', () => {
    for (const m of SIDES.map(teamMarker)) expect(Number.parseInt(m.css.slice(1), 16)).toBe(m.hex);
    expect(cssHex(0x00000f)).toBe('#00000f');
  });

  it.each([-1, MAX_MARKED_TEAMS, 1.5, Number.NaN])('rejects side %s', (side) => {
    expect(() => teamMarker(side)).toThrow(InvalidStateError);
  });
});
