/**
 * Tests the player floor markers: Player 1's and Player 2's shapes use different shared geometry with a different
 * number of sides, so the two markers never differ by colour alone.
 * The shapes map to distinct shared parts.
 * Builds only geometry, no renderer.
 */
import { describe, expect, it } from 'vitest';
import { partGeometry } from './bobbleheadParts';
import { MARKER_PART, MarkerShape } from './playerMarker';

describe('player markers', () => {
  it('draws each shape with its own geometry', () => {
    const one = partGeometry(MARKER_PART[MarkerShape.Triangle]);
    const two = partGeometry(MARKER_PART[MarkerShape.Diamond]);
    expect(one).not.toBe(two);
    expect(one.getAttribute('position').count).not.toBe(two.getAttribute('position').count);
  });
});
