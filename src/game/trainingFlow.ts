/**
 * The Training flow: pick a fighter, then fight a dummy that never ends the match, with a bar showing the dummy mode,
 * the combo readout and a Moves button, and a menu (on pause) to open the move list, switch the dummy, fill the power
 * meter, restart or quit.
 * The overlay's panels and buttons come from the pure training presenter and the tick rules from TrainingRules; this
 * module only wires them to the app shell, the match session and the DOM screens.
 * It also shows a move list on its own for the pause menu of other modes.
 */
import type { InputDevice } from '../input/controlScheme';
import { buttonLabels } from '../input/buttonLabels';
import type { Screen } from '../ui/screenKit';
import { trainingBar, trainingOverlayScreen, type OverlayButton, type TrainingBar } from '../ui/screens/trainingScreens';
import type { MatchPlan } from './matchPlan';
import type { MatchRules } from './matchRules';
import type { MatchSession } from './matchSession';
import { moveListFor, type MoveList } from './training/moveList';
import {
  BACK_LABEL, CLOSED_OVERLAY, fightRuns, overlayAfter, overlayItems, TrainingCommand, TrainingPanel, type OverlayState,
} from './training/trainingOverlay';
import { TRAINING_PLAYER_SLOT, TRAINING_SLOTS, trainingPlan } from './training/trainingPlan';
import { readoutText } from './training/trainingReadout';
import { DEFAULT_DUMMY, dummyLabel, nextDummyMode, TrainingRules, type DummyMode } from './training/trainingRules';

const MOVES_BUTTON = 'Moves';
const MENU_HEADING = 'TRAINING';
const MOVES_HEADING_SUFFIX = ': moves';
const BAR_SEPARATOR = ' · ';
const PAUSE_HINT_SUFFIX = ': menu';
/** Overlay commands that Escape or gamepad B press: leaving a move list, or resuming from the menu. */
const BACK_COMMANDS: ReadonlySet<TrainingCommand> = new Set([TrainingCommand.Back, TrainingCommand.Resume]);

/** What the flow needs from the app shell. */
export interface TrainingShell {
  /** Where the training bar is placed. */
  container: HTMLElement;
  showOverlay(make: (parent: HTMLElement) => Screen): void;
  /** Starts a session under rules whose pause input calls onPause instead of the pause menu, and returns it. */
  startTraining(plan: MatchPlan, rules: MatchRules, onPause: () => void): MatchSession;
  /** Closes the overlay and lets the session run again. */
  resume(): void;
  showTitle(): void;
  /** Shows the fighter picker. */
  pickFighter(onPick: (fighterId: string) => void, onBack: () => void): void;
  /** Player 1's input device under the current Controls setting. */
  device(): InputDevice;
  /** A fresh seed for the dummy's CPU mode. */
  seed(): number;
}

function heading(list: Readonly<MoveList>): string {
  return `${list.fighterName}${MOVES_HEADING_SUFFIX}`;
}

export class TrainingFlow {
  private bar: TrainingBar | null = null;
  private session: MatchSession | null = null;
  private rules: TrainingRules | null = null;
  private overlay: OverlayState = CLOSED_OVERLAY;
  private fighterId: string | null = null;
  private mode: DummyMode = DEFAULT_DUMMY;

  constructor(private readonly shell: TrainingShell) {}

  /** Opens the fighter picker; picking starts Training. */
  open(): void {
    this.shell.pickFighter((id) => this.play(id), () => this.shell.showTitle());
  }

  /** Removes the bar; the shell calls this whenever the current session ends or is replaced. */
  close(): void {
    this.bar?.root.remove();
    this.bar = null;
    this.session = null;
    this.rules = null;
    this.overlay = CLOSED_OVERLAY;
  }

  /** Shows a fighter's move list on its own (from another mode's pause menu); Back calls onBack. */
  showMoveList(fighterId: string, onBack: () => void): void {
    const list = moveListFor(fighterId, this.shell.device());
    this.shell.showOverlay((p) => trainingOverlayScreen(p, heading(list), list, [{ label: BACK_LABEL, primary: true, back: true, onClick: onBack }]));
  }

  private play(fighterId: string): void {
    this.fighterId = fighterId;
    const rules = new TrainingRules(TRAINING_SLOTS, TRAINING_PLAYER_SLOT, this.mode);
    const wrapped: MatchRules = {
      step: (state, inputs) => {
        const next = rules.step(state, inputs);
        this.refreshBar();
        return next;
      },
    };
    const plan = trainingPlan(fighterId, this.shell.seed());
    this.session = this.shell.startTraining(plan, wrapped, () => this.dispatch(TrainingCommand.Pause));
    this.rules = rules;
    this.overlay = CLOSED_OVERLAY;
    this.bar = trainingBar(this.shell.container, MOVES_BUTTON, () => this.dispatch(TrainingCommand.OpenMoves));
    this.refreshBar();
  }

  private refreshBar(): void {
    if (!this.bar || !this.rules) return;
    const pause = `${buttonLabels(this.shell.device()).pause}${PAUSE_HINT_SUFFIX}`;
    this.bar.setText([dummyLabel(this.mode), readoutText(this.rules.combo), pause].join(BAR_SEPARATOR));
  }

  /** Runs a command's side effect; true when it left the current session (restart or quit). */
  private perform(command: TrainingCommand): boolean {
    if (command === TrainingCommand.CycleDummy) {
      this.mode = nextDummyMode(this.mode);
      if (this.rules) this.rules.mode = this.mode;
      this.refreshBar();
    } else if (command === TrainingCommand.FillMeter) {
      this.rules?.requestMeterFill();
    } else if (command === TrainingCommand.Restart && this.fighterId) {
      this.play(this.fighterId);
      return true;
    } else if (command === TrainingCommand.Quit) {
      this.shell.showTitle();
      return true;
    }
    return false;
  }

  private dispatch(command: TrainingCommand): void {
    const before = this.overlay;
    this.overlay = overlayAfter(before, command);
    if (this.perform(command)) return;
    if (!fightRuns(this.overlay)) {
      if (this.session) this.session.paused = true;
      this.render();
    } else if (!fightRuns(before)) {
      this.shell.resume();
    }
  }

  private render(): void {
    const fighterId = this.fighterId;
    const list = this.overlay.panel === TrainingPanel.Moves && fighterId ? moveListFor(fighterId, this.shell.device()) : null;
    const buttons: OverlayButton[] = overlayItems(this.overlay, this.mode).map((i) => ({
      label: i.label, primary: i.primary, back: BACK_COMMANDS.has(i.command), onClick: () => this.dispatch(i.command),
    }));
    this.shell.showOverlay((p) => trainingOverlayScreen(p, list ? heading(list) : MENU_HEADING, list, buttons));
  }
}
