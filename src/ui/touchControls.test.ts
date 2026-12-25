/**
 * Tests the touch controls on real DOM: a press on a fight button counts once and buzzes the phone where it can vibrate.
 * The left-handed layout moves the joystick to the right half of the screen and marks the controls for the mirrored styles.
 * A portrait hint element is always present, and only the stylesheet decides when it shows.
 *
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRESS_BUZZ_MS } from '../input/touchLogic';
import { TouchControls } from './touchControls';

function pointer(type: string, x: number, id = 1): PointerEvent {
  const e = new Event(type, { bubbles: true }) as PointerEvent;
  Object.assign(e, { clientX: x, clientY: 200, pointerId: id });
  return e;
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('TouchControls', () => {
  it('counts a press once and buzzes', () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { ...navigator, vibrate });
    const touch = new TouchControls(document.body);
    touch.root.querySelector('.punch')?.dispatchEvent(pointer('pointerdown', 700));
    expect(touch.takeFrame().punch).toBe(true);
    expect(touch.takeFrame().punch).toBe(false);
    expect(vibrate).toHaveBeenCalledWith(PRESS_BUZZ_MS);
    expect(touch.root.querySelector('.touch-rotate')).not.toBeNull();
  });

  it('puts the stick on the right half when left-handed', () => {
    const touch = new TouchControls(document.body);
    touch.root.setPointerCapture = () => undefined;
    const right = window.innerWidth * 0.9;
    touch.root.dispatchEvent(pointer('pointerdown', right));
    touch.root.dispatchEvent(pointer('pointermove', right + 60));
    expect(touch.takeFrame().moveX).toBe(0);
    touch.root.dispatchEvent(pointer('pointerup', right));
    touch.setLeftHanded(true);
    expect(touch.root.classList.contains('left-handed')).toBe(true);
    touch.root.dispatchEvent(pointer('pointerdown', right, 2));
    touch.root.dispatchEvent(pointer('pointermove', right + 60, 2));
    expect(touch.takeFrame().moveX).toBeGreaterThan(0);
  });
});
