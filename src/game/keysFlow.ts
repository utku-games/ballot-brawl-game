/**
 * The Keys flow: shows the Keys screen, waits for a key when an action is picked, binds it and saves the layouts.
 * While it waits it catches the next key press before the menus and the fight input see it, so Escape only cancels
 * and arrows or Enter can be bound without moving the menu focus.
 * The binding rules are the pure keyRemap functions; this module only wires them to the window, the save and the screen.
 */
import { PlayerId } from '../input/controlFrame';
import { activeLayouts, setActiveLayouts } from '../input/keyBindings';
import { keyName } from '../input/keyNames';
import { ACTION_LABEL, bindKey, defaultLayouts, type KeyAction } from '../input/keyRemap';
import type { Screen } from '../ui/screenKit';
import { keysScreen, type KeysScreen, type KeysView } from '../ui/screens/keysScreen';
import type { ArenaKind } from '../view/arenaKinds';
import { storeKeys } from './keySave';

const CANCEL_KEY = 'Escape';
/** The status line before anything changes (the screen already shows the hint). */
const NO_STATUS = '';
const CANCELLED = 'Cancelled; nothing changed.';
const RESERVED = 'That key stays for pausing and the menus; pick another.';
const RESET = 'All keys are back to the defaults.';
const PLAYER_SHORT: Readonly<Record<PlayerId, string>> = { [PlayerId.One]: 'P1', [PlayerId.Two]: 'P2' };

/** What the flow needs from the app shell. */
export interface KeysShell {
  show(make: (parent: HTMLElement) => Screen, arena: ArenaKind | null): void;
}

export class KeysFlow {
  private screen: KeysScreen | null = null;
  private listening: { player: PlayerId; action: KeyAction } | null = null;
  private message = NO_STATUS;
  private readonly onKey = (e: KeyboardEvent): void => this.capture(e);

  constructor(private readonly shell: KeysShell, private readonly target: Window) {}

  /** Shows the Keys screen; Back calls onBack. */
  open(onBack: () => void): void {
    this.stopListening();
    this.message = NO_STATUS;
    this.shell.show((p) => {
      this.screen = keysScreen(p, this.view(), {
        onPick: (player, action) => this.listen(player, action),
        onReset: () => this.reset(),
        onBack: () => {
          this.stopListening();
          this.screen = null;
          onBack();
        },
      });
      return this.screen;
    }, null);
  }

  private view(): KeysView {
    return { layouts: activeLayouts(), listening: this.listening, message: this.message };
  }

  private refresh(): void {
    this.screen?.update(this.view());
  }

  private listen(player: PlayerId, action: KeyAction): void {
    this.stopListening();
    this.listening = { player, action };
    this.message = `${PLAYER_SHORT[player]} ${ACTION_LABEL[action]}: press a key (Esc cancels)`;
    this.target.addEventListener('keydown', this.onKey, { capture: true });
    this.refresh();
  }

  private stopListening(): void {
    this.target.removeEventListener('keydown', this.onKey, { capture: true });
    this.listening = null;
  }

  private capture(e: KeyboardEvent): void {
    const waiting = this.listening;
    if (!waiting || e.repeat) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.stopListening();
    this.message = e.code === CANCEL_KEY ? CANCELLED : this.bind(waiting.player, waiting.action, e.code);
    this.refresh();
  }

  /** Binds and saves a key; returns the status line. */
  private bind(player: PlayerId, action: KeyAction, code: string): string {
    const bound = bindKey(activeLayouts(), player, action, code);
    if (!bound) return RESERVED;
    setActiveLayouts(bound.layouts);
    storeKeys(bound.layouts);
    const line = `${PLAYER_SHORT[player]} ${ACTION_LABEL[action]}: ${keyName(code)}`;
    if (!bound.swapped) return line;
    const old = bound.layouts[bound.swapped.player][bound.swapped.action];
    return `${line}; ${PLAYER_SHORT[bound.swapped.player]} ${ACTION_LABEL[bound.swapped.action]} moved to ${keyName(old)}`;
  }

  private reset(): void {
    this.stopListening();
    setActiveLayouts(defaultLayouts());
    storeKeys(defaultLayouts());
    this.message = RESET;
    this.refresh();
  }
}
