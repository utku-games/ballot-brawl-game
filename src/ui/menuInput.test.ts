/**
 * Tests for the mapping from keys and gamepad frames to menu commands.
 * Arrows move (also on auto-repeat), Enter and Space confirm and Escape goes back (not on auto-repeat); on a pad the
 * stick or D-pad moves once per push and repeats while held, A or X confirms and B goes back.
 * Idle frames and other keys produce no commands.
 */
import { describe, expect, it } from 'vitest';
import { EMPTY_FRAME, type ControlFrame } from '../input/controlFrame';
import { NavDirection } from './focusNav';
import { IDLE_PAD_NAV, keyCommand, MenuAction, NAV_REPEAT_SECONDS, NAV_THRESHOLD, padCommands, padDirection } from './menuInput';

const FRAME_SECONDS = 1 / 60;

function frame(over: Partial<ControlFrame>): ControlFrame {
  return { ...EMPTY_FRAME, ...over };
}

describe('keyCommand', () => {
  it.each([
    ['ArrowUp', NavDirection.Up], ['ArrowDown', NavDirection.Down], ['ArrowLeft', NavDirection.Left], ['ArrowRight', NavDirection.Right],
  ] as const)('moves %s', (key, direction) => {
    expect(keyCommand(key, false)).toEqual({ action: MenuAction.Move, direction });
    expect(keyCommand(key, true)).toEqual({ action: MenuAction.Move, direction });
  });

  it('confirms with Enter and Space, goes back with Escape', () => {
    expect(keyCommand('Enter', false)).toEqual({ action: MenuAction.Confirm });
    expect(keyCommand(' ', false)).toEqual({ action: MenuAction.Confirm });
    expect(keyCommand('Escape', false)).toEqual({ action: MenuAction.Back });
  });

  it('ignores auto-repeated confirm and back, and other keys', () => {
    expect(keyCommand('Enter', true)).toBeNull();
    expect(keyCommand('Escape', true)).toBeNull();
    expect(keyCommand('Tab', false)).toBeNull();
    expect(keyCommand('KeyJ', false)).toBeNull();
  });
});

describe('padDirection', () => {
  it('maps the D-pad and the stick to four directions, the stronger axis winning', () => {
    expect(padDirection(frame({ moveY: 1 }))).toBe(NavDirection.Up);
    expect(padDirection(frame({ moveY: -1 }))).toBe(NavDirection.Down);
    expect(padDirection(frame({ moveX: 1 }))).toBe(NavDirection.Right);
    expect(padDirection(frame({ moveX: -0.9, moveY: 0.5 }))).toBe(NavDirection.Left);
    expect(padDirection(frame({ moveX: 0.5, moveY: -0.9 }))).toBe(NavDirection.Down);
  });

  it('ignores a stick below the threshold', () => {
    expect(padDirection(frame({ moveX: NAV_THRESHOLD - 0.01 }))).toBeNull();
    expect(padDirection(EMPTY_FRAME)).toBeNull();
  });
});

describe('padCommands', () => {
  it('moves once on a push, repeats only after the repeat delay, and resets on release', () => {
    const push = frame({ moveY: -1 });
    let step = padCommands(push, IDLE_PAD_NAV, FRAME_SECONDS);
    expect(step.commands).toEqual([{ action: MenuAction.Move, direction: NavDirection.Down }]);
    step = padCommands(push, step.state, FRAME_SECONDS);
    expect(step.commands).toEqual([]);
    step = padCommands(push, step.state, NAV_REPEAT_SECONDS);
    expect(step.commands).toEqual([{ action: MenuAction.Move, direction: NavDirection.Down }]);
    step = padCommands(EMPTY_FRAME, step.state, FRAME_SECONDS);
    expect(step.state.cooldown).toBe(0);
    expect(padCommands(push, step.state, FRAME_SECONDS).commands).toHaveLength(1);
  });

  it('confirms with A (kick) or X (punch) and goes back with B (taunt)', () => {
    expect(padCommands(frame({ kick: true }), IDLE_PAD_NAV, FRAME_SECONDS).commands).toEqual([{ action: MenuAction.Confirm }]);
    expect(padCommands(frame({ punch: true }), IDLE_PAD_NAV, FRAME_SECONDS).commands).toEqual([{ action: MenuAction.Confirm }]);
    expect(padCommands(frame({ taunt: true }), IDLE_PAD_NAV, FRAME_SECONDS).commands).toEqual([{ action: MenuAction.Back }]);
  });

  it('does nothing for an idle frame', () => {
    expect(padCommands(EMPTY_FRAME, IDLE_PAD_NAV, FRAME_SECONDS).commands).toEqual([]);
  });
});
