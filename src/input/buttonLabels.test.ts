/**
 * Tests Player 1's printed button names: they come from the live keyboard layout and gamepad mapping and agree with the
 * in-match key legend the controls presenter shows, and touch uses the on-screen buttons' captions.
 * Key codes print without their "Key", "Digit" or "Arrow" prefix, symbols as the symbol and Escape as Esc.
 * Pure data; no DOM.
 */
import { describe, expect, it } from 'vitest';
import { buttonLabels, keyName, TOUCH_LABELS } from './buttonLabels';
import { PlayerId } from './controlFrame';
import { CONTROL_LEGENDS, InputDevice } from './controlScheme';
import { KEY_LAYOUTS } from './keyboardMapping';

const LEGEND_ACTIONS = ['punch', 'kick', 'defend', 'special', 'taunt'] as const;

describe('button labels', () => {
  it('prints key codes as the key on the keycap', () => {
    expect(keyName('KeyJ')).toBe('J');
    expect(keyName('Escape')).toBe('Esc');
    expect(keyName('Comma')).toBe(',');
    expect(keyName('ArrowUp')).toBe('Up');
    expect(keyName('Digit4')).toBe('4');
    expect(keyName('Numpad8')).toBe('Num 8');
    expect(keyName('F7')).toBe('F7');
  });

  it('follows Player 1\'s keyboard layout', () => {
    const labels = buttonLabels(InputDevice.Keyboard);
    expect(labels.punch).toBe(keyName(KEY_LAYOUTS[PlayerId.One].punch));
    expect(labels.move).toBe('WASD');
    expect(labels.pause).toBe('Esc');
  });

  it.each([InputDevice.Keyboard, InputDevice.Gamepad])('agrees with the %s legend shown in matches', (device) => {
    const labels = buttonLabels(device);
    const legend = CONTROL_LEGENDS[device] ?? '';
    for (const action of LEGEND_ACTIONS) expect(legend).toContain(`${labels[action]} ${action}`);
    expect(legend).toContain(`${labels.move} move`);
  });

  it('names the gamepad face buttons', () => {
    const labels = buttonLabels(InputDevice.Gamepad);
    expect([labels.punch, labels.kick, labels.special, labels.defend, labels.pause]).toEqual(['X', 'A', 'Y', 'RB', 'Start']);
  });

  it('uses the touch buttons\' captions on touch', () => {
    const labels = buttonLabels(InputDevice.Touch);
    expect(labels.punch).toBe(TOUCH_LABELS.punch);
    expect(labels.special).toBe(TOUCH_LABELS.special);
    expect(labels.pause).toBe(TOUCH_LABELS.pause);
  });
});
