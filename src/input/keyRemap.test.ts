/**
 * Tests the key remapping rules: binding a free key, swapping with a key already in use by either player, refusing
 * the menu keys, and reading stored layouts back safely.
 * Also checks that the live bindings drive the key legend, the button labels and the captured keys, and that the
 * default legends still read as before.
 * Pure apart from the live bindings, which are reset to the defaults after each test.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { buttonLabels } from './buttonLabels';
import { PlayerId } from './controlFrame';
import { controlLegend, InputDevice, PLAYER_TWO_KEYS } from './controlScheme';
import { activeLayouts, LIVE_CAPTURED_KEYS, setActiveLayouts } from './keyBindings';
import { KEY_LAYOUTS } from './keyboardMapping';
import { bindKey, defaultLayouts, findKey, isDefault, legendLine, moveKeys, parseLayouts, RESERVED_KEYS } from './keyRemap';

const ONE = PlayerId.One;
const TWO = PlayerId.Two;

afterEach(() => setActiveLayouts(defaultLayouts()));

describe('key remapping', () => {
  it('binds a free key', () => {
    const bound = bindKey(defaultLayouts(), ONE, 'punch', 'KeyF');
    expect(bound?.layouts[ONE].punch).toBe('KeyF');
    expect(bound?.swapped).toBeNull();
    expect(isDefault(bound!.layouts)).toBe(false);
  });

  it('swaps with an action already using the key, on either player', () => {
    const own = bindKey(defaultLayouts(), ONE, 'punch', KEY_LAYOUTS[ONE].kick);
    expect(own?.layouts[ONE]).toMatchObject({ punch: KEY_LAYOUTS[ONE].kick, kick: KEY_LAYOUTS[ONE].punch });
    expect(own?.swapped).toEqual({ player: ONE, action: 'kick' });
    const other = bindKey(defaultLayouts(), ONE, 'special', KEY_LAYOUTS[TWO].punch);
    expect(other?.layouts[TWO].punch).toBe(KEY_LAYOUTS[ONE].special);
    expect(other?.swapped).toEqual({ player: TWO, action: 'punch' });
    expect(bindKey(defaultLayouts(), ONE, 'punch', KEY_LAYOUTS[ONE].punch)?.swapped).toBeNull();
  });

  it('keeps the menu keys free', () => {
    for (const code of RESERVED_KEYS) expect(bindKey(defaultLayouts(), ONE, 'punch', code)).toBeNull();
  });

  it('reads stored layouts back, falling back for anything invalid', () => {
    const custom = bindKey(defaultLayouts(), TWO, 'kick', 'KeyM')!.layouts;
    expect(parseLayouts(JSON.parse(JSON.stringify(custom)))).toEqual(custom);
    expect(parseLayouts(null)).toEqual(defaultLayouts());
    expect(parseLayouts({ [ONE]: { punch: 'Escape', kick: 7 } })).toEqual(defaultLayouts());
    expect(parseLayouts({ [ONE]: { punch: KEY_LAYOUTS[ONE].kick } })).toEqual(defaultLayouts());
    expect(findKey(defaultLayouts(), 'F9')).toBeNull();
  });
});

describe('live key bindings', () => {
  it('keeps the default legends as they read before remapping existed', () => {
    expect(legendLine(KEY_LAYOUTS[ONE], ' · ')).toBe('WASD move · J punch · K kick · L defend · I special · H taunt · U swap');
    expect(PLAYER_TWO_KEYS).toBe('Arrows move · , punch · . kick · / defend · R-Shift special · ; taunt · \' swap');
    expect(moveKeys({ ...KEY_LAYOUTS[ONE], up: 'Numpad8' })).toBe('Num 8/A/S/D');
  });

  it('drives the labels, the legend and the captured keys', () => {
    const bound = bindKey(activeLayouts(), ONE, 'punch', 'KeyF')!;
    setActiveLayouts(bound.layouts);
    expect(buttonLabels(InputDevice.Keyboard).punch).toBe('F');
    expect(controlLegend(InputDevice.Keyboard, false)).toContain('F punch');
    expect(controlLegend(InputDevice.Keyboard, true)).toContain('P2  Arrows move');
    expect(LIVE_CAPTURED_KEYS.has('KeyF')).toBe(true);
    expect(LIVE_CAPTURED_KEYS.has(KEY_LAYOUTS[ONE].punch)).toBe(false);
  });
});
