/**
 * Tests the touch stylesheet's left-handed rules as text, since layout needs a real browser.
 * With the left-handed layout the pad moves to the left, so Player 1's power meter must leave the bottom-left corner.
 * The rule moves it to the right corner, which the rival's meter leaves empty on touch screens.
 */
import { describe, expect, it } from 'vitest';
import { TOUCH_CSS } from './touchStyles';

describe('the touch stylesheet', () => {
  it('moves the pad left and Player 1 power meter right in the left-handed layout', () => {
    expect(TOUCH_CSS).toContain('.touch.left-handed .touch-pad { right: auto; left:');
    expect(TOUCH_CSS).toMatch(/body:has\(\.touch\.left-handed\) \.hud-power:not\(\.rival\) \{ left: auto; right:/);
  });
});
