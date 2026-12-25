/**
 * What Training shows over the fight: nothing, its menu (with a skip to the next combo trial) or the move list, and
 * the buttons each panel offers.
 * Every device reaches it the same way: the pause key, Start or the on-screen pause button open the menu, the bar's
 * Moves button opens the move list straight from the fight, and menu buttons are clicked, tapped or confirmed.
 * Pure state and presenter: commands move between panels and the menu's buttons follow the panel and dummy mode.
 */
import { dummyLabel, type DummyMode } from './trainingRules';

export enum TrainingPanel {
  Closed = 'closed',
  Menu = 'menu',
  Moves = 'moves',
}

export enum TrainingCommand {
  /** The fight's pause input. */
  Pause = 'pause',
  Resume = 'resume',
  OpenMoves = 'openMoves',
  /** Skips to the next combo trial and goes back to the fight. */
  NextTrial = 'nextTrial',
  /** Leaves the move list for where it was opened from. */
  Back = 'back',
  CycleDummy = 'cycleDummy',
  FillMeter = 'fillMeter',
  Restart = 'restart',
  Quit = 'quit',
}

export interface OverlayState {
  panel: TrainingPanel;
  /** Where Back from the move list goes: the menu, or straight back to the fight. */
  backTo: TrainingPanel;
}

/** The fight is running. */
export const CLOSED_OVERLAY: Readonly<OverlayState> = { panel: TrainingPanel.Closed, backTo: TrainingPanel.Closed };

export interface OverlayItem {
  label: string;
  command: TrainingCommand;
  primary: boolean;
}

const RESUME = 'Resume';
const MOVE_LIST = 'Move list';
const NEXT_TRIAL = 'Next combo trial';
const FILL_METER = 'Fill power meter';
const RESTART = 'Restart';
const QUIT = 'Quit to menu';
/** Label of the button that leaves a move list. */
export const BACK_LABEL = 'Back';
const BACK_TO_FIGHT = 'Back to fight';

/** The overlay after a command. */
export function overlayAfter(s: Readonly<OverlayState>, command: TrainingCommand): OverlayState {
  if (command === TrainingCommand.Pause) return s.panel === TrainingPanel.Closed ? { panel: TrainingPanel.Menu, backTo: TrainingPanel.Closed } : { ...s };
  if (command === TrainingCommand.OpenMoves) return { panel: TrainingPanel.Moves, backTo: s.panel === TrainingPanel.Moves ? s.backTo : s.panel };
  if (command === TrainingCommand.Back) return s.panel === TrainingPanel.Moves ? { panel: s.backTo, backTo: TrainingPanel.Closed } : { ...CLOSED_OVERLAY };
  if (command === TrainingCommand.CycleDummy) return { ...s };
  return { ...CLOSED_OVERLAY };
}

/** True while the fight runs (no panel over it). */
export function fightRuns(s: Readonly<OverlayState>): boolean {
  return s.panel === TrainingPanel.Closed;
}

function item(label: string, command: TrainingCommand, primary: boolean): OverlayItem {
  return { label, command, primary };
}

/** The buttons a panel shows, first one focused; the Dummy button names the current mode. */
export function overlayItems(s: Readonly<OverlayState>, dummy: DummyMode): OverlayItem[] {
  if (s.panel === TrainingPanel.Menu) {
    return [
      item(RESUME, TrainingCommand.Resume, true),
      item(MOVE_LIST, TrainingCommand.OpenMoves, false),
      item(NEXT_TRIAL, TrainingCommand.NextTrial, false),
      item(dummyLabel(dummy), TrainingCommand.CycleDummy, false),
      item(FILL_METER, TrainingCommand.FillMeter, false),
      item(RESTART, TrainingCommand.Restart, false),
      item(QUIT, TrainingCommand.Quit, false),
    ];
  }
  if (s.panel === TrainingPanel.Moves) {
    if (s.backTo === TrainingPanel.Closed) return [item(BACK_TO_FIGHT, TrainingCommand.Back, true)];
    return [item(BACK_LABEL, TrainingCommand.Back, true), item(RESUME, TrainingCommand.Resume, false)];
  }
  return [];
}
