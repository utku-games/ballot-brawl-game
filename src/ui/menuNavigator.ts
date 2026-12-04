/**
 * Drives the top menu screen from the keyboard and gamepads: arrows or the stick move focus (left and right step a
 * focused slider instead), Enter, A or X confirm, Escape or B press the screen's Back control, and a move plays the
 * menu sound through the given callback.
 * When a screen opens it gets its name, the remembered focus of its last visit (until the next match starts) and a
 * polite announcement; confirm and Back are ignored briefly after it opens so mashing at a knockout skips nothing.
 * The game owns which screen is on top; this class only acts on the root element it is handed.
 */
import type { ControlFrame } from '../input/controlFrame';
import { injectA11yStyle, NAV_FOCUS_CLASS } from './a11yStyles';
import type { SavedFocus } from './focusNav';
import { announce } from './liveRegion';
import { screenAnnouncement, type ScreenSummary } from './menuAnnouncement';
import { activateFocus, goBack, labelScreen, moveFocus, rememberFocus, restoreFocus, screenSummary } from './menuFocus';
import { IDLE_PAD_NAV, keyCommand, MenuAction, padCommands, type MenuCommand, type PadNavState } from './menuInput';
import { adjustFocusedSlider, focusedSlider } from './sliderControl';

/** Seconds after a menu appears during which confirm and Back presses are ignored. */
export const MENU_CONFIRM_LOCK_SECONDS = 0.7;

export class MenuNavigator {
  private pad: PadNavState = { ...IDLE_PAD_NAV };
  private confirmLock = 0;
  /** Focus of screens left behind, by heading; cleared when a match starts. */
  private readonly memory = new Map<string, SavedFocus>();
  private summary: ScreenSummary | null = null;

  constructor(private readonly onMove: () => void) {
    injectA11yStyle();
    window.addEventListener('pointerdown', () => document.documentElement.classList.remove(NAV_FOCUS_CLASS));
  }

  /** Handles a key press for the screen on top (null when no menu is showing); arrows never also nudge a native slider. */
  key(e: KeyboardEvent, root: HTMLElement | null): void {
    const command = root ? keyCommand(e.key, e.repeat) : null;
    if (!root || !command) return;
    if (command.action === MenuAction.Move && focusedSlider(root)) e.preventDefault();
    this.run(command, root);
  }

  /** Handles Player 1's polled frame for the screen on top, dt seconds after the last one. */
  frame(dt: number, frame: Readonly<ControlFrame>, root: HTMLElement | null): void {
    this.confirmLock = Math.max(0, this.confirmLock - dt);
    if (!root) {
      this.pad = { ...IDLE_PAD_NAV };
      return;
    }
    const next = padCommands(frame, this.pad, dt);
    this.pad = next.state;
    for (const command of next.commands) this.run(command, root);
  }

  /** Call before a screen is removed: remembers its focused control. */
  leave(root: HTMLElement | null): void {
    if (!root) return;
    const saved = rememberFocus(root);
    const heading = screenSummary(root).heading;
    if (saved && heading) this.memory.set(heading, saved);
  }

  /** Call after a screen is built: names it, restores its remembered focus and announces it. */
  enter(root: HTMLElement): void {
    this.confirmLock = MENU_CONFIRM_LOCK_SECONDS;
    labelScreen(root);
    const summary = screenSummary(root);
    const saved = this.memory.get(summary.heading);
    if (saved) restoreFocus(root, saved);
    const text = screenAnnouncement(this.summary, summary);
    if (text) announce(text);
    this.summary = summary;
  }

  /** Forgets every remembered focus, so screens after a match start from their first control. */
  reset(): void {
    this.memory.clear();
    this.summary = null;
  }

  private run(command: MenuCommand, root: HTMLElement): void {
    if (command.action === MenuAction.Move) {
      document.documentElement.classList.add(NAV_FOCUS_CLASS);
      if (!adjustFocusedSlider(root, command.direction)) moveFocus(root, command.direction);
      this.onMove();
      return;
    }
    if (this.confirmLock > 0) return;
    document.documentElement.classList.add(NAV_FOCUS_CLASS);
    if (command.action === MenuAction.Confirm) activateFocus(root);
    else goBack(root);
  }
}
