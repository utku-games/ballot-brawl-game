/**
 * The input display: a narrow column at the left edge of a fight listing Player 1's recent inputs, newest on top.
 * Each row is a stick arrow (one right-pointing arrow turned to the direction, a dot for neutral) and the button marks
 * (P punch, K kick, S special, D defend, T taunt, W swap); it is a visual aid and hidden from screen readers.
 * Thin DOM layer: the history comes from input/inputHistory.ts.
 */
import { make } from '@utku/engine';
import type { InputEntry } from '../input/inputHistory';
import { injectStyle } from './injectStyle';
import { THEME } from './theme';

const INPUT_CSS = `
.input-display { position: fixed; left: max(8px, env(safe-area-inset-left)); top: 34%; display: flex; flex-direction: column;
  gap: 3px; padding: 6px 8px; border-radius: 10px; background: rgba(10,8,30,0.62); pointer-events: none;
  font: 700 14px/1.2 ${THEME.bodyFont}; color: ${THEME.ink}; min-width: 64px; }
.input-display .input-row { display: flex; gap: 6px; align-items: center; }
.input-display .input-dir { display: inline-block; width: 16px; text-align: center; color: ${THEME.gold}; }
.input-display .input-row:first-child { color: ${THEME.gold}; }
@media (max-height: 500px) { .input-display { font-size: 11px; top: 28%; } }
`;
/** Points right; turned to the stick's direction. */
const ARROW = '\u2192';
const NEUTRAL = '\u00b7';
const BUTTON_JOIN = ' ';

export class InputDisplay {
  private root: HTMLElement | null = null;

  constructor(private readonly parent: HTMLElement) {}

  /** Shows the entries, creating the panel on first use. */
  show(entries: readonly InputEntry[]): void {
    if (!this.root) {
      injectStyle('input-display', INPUT_CSS);
      this.root = make('div', 'input-display', null, this.parent);
      this.root.setAttribute('aria-hidden', 'true');
    }
    this.root.replaceChildren();
    for (const entry of entries) {
      const row = make('div', 'input-row', null, this.root);
      const dir = make('span', 'input-dir', entry.direction === null ? NEUTRAL : ARROW, row);
      if (entry.direction !== null) dir.style.transform = `rotate(${-entry.direction}deg)`;
      make('span', '', entry.buttons.join(BUTTON_JOIN), row);
    }
  }

  /** Removes the panel. */
  hide(): void {
    this.root?.remove();
    this.root = null;
  }
}
