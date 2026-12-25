/**
 * Tests the Training overlay presenter: the pause input opens the menu, the move list opens from the menu or straight
 * from the fight and Back returns to where it was opened, and every other command returns to the fight.
 * The menu's buttons name the current dummy mode, and each panel's first button is the primary one.
 * Pure state; the same commands come from keyboard, gamepad and touch.
 */
import { describe, expect, it } from 'vitest';
import {
  BACK_LABEL, CLOSED_OVERLAY, fightRuns, overlayAfter, overlayItems, TrainingCommand, TrainingPanel, type OverlayState,
} from './trainingOverlay';
import { dummyLabel, DummyMode } from './trainingRules';

function after(...commands: TrainingCommand[]): OverlayState {
  return commands.reduce<OverlayState>((s, c) => overlayAfter(s, c), CLOSED_OVERLAY);
}

describe('training overlay', () => {
  it('starts with the fight running and no buttons', () => {
    expect(fightRuns(CLOSED_OVERLAY)).toBe(true);
    expect(overlayItems(CLOSED_OVERLAY, DummyMode.Stand)).toEqual([]);
  });

  it('opens the menu on pause, with the move list one button away', () => {
    const menu = after(TrainingCommand.Pause);
    expect(menu.panel).toBe(TrainingPanel.Menu);
    expect(fightRuns(menu)).toBe(false);
    const items = overlayItems(menu, DummyMode.Block);
    expect(items[0]).toEqual({ label: 'Resume', command: TrainingCommand.Resume, primary: true });
    expect(items.map((i) => i.command)).toEqual([
      TrainingCommand.Resume, TrainingCommand.OpenMoves, TrainingCommand.NextTrial, TrainingCommand.CycleDummy, TrainingCommand.FillMeter,
      TrainingCommand.Restart, TrainingCommand.Quit,
    ]);
    expect(items[3].label).toBe(dummyLabel(DummyMode.Block));
    expect(after(TrainingCommand.Pause, TrainingCommand.Pause)).toEqual(menu);
  });

  it('opens the move list from the menu and goes back to the menu', () => {
    const moves = after(TrainingCommand.Pause, TrainingCommand.OpenMoves);
    expect(moves.panel).toBe(TrainingPanel.Moves);
    expect(overlayItems(moves, DummyMode.Stand).map((i) => i.label)).toEqual([BACK_LABEL, 'Resume']);
    expect(overlayAfter(moves, TrainingCommand.Back).panel).toBe(TrainingPanel.Menu);
    expect(fightRuns(overlayAfter(moves, TrainingCommand.Resume))).toBe(true);
  });

  it('opens the move list straight from the fight and goes back to the fight', () => {
    const moves = after(TrainingCommand.OpenMoves);
    expect(moves.panel).toBe(TrainingPanel.Moves);
    expect(overlayItems(moves, DummyMode.Stand)).toEqual([{ label: 'Back to fight', command: TrainingCommand.Back, primary: true }]);
    expect(fightRuns(overlayAfter(moves, TrainingCommand.Back))).toBe(true);
    expect(overlayAfter(moves, TrainingCommand.OpenMoves)).toEqual(moves);
  });

  it('stays in the menu when the dummy changes and returns to the fight otherwise', () => {
    expect(after(TrainingCommand.Pause, TrainingCommand.CycleDummy).panel).toBe(TrainingPanel.Menu);
    for (const c of [TrainingCommand.Resume, TrainingCommand.NextTrial, TrainingCommand.FillMeter, TrainingCommand.Restart, TrainingCommand.Quit]) {
      expect(fightRuns(after(TrainingCommand.Pause, c))).toBe(true);
    }
    expect(fightRuns(after(TrainingCommand.Back))).toBe(true);
  });
});
