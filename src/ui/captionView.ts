/**
 * The subtitle captions drawn over a fight: a short line per announced special or finisher, above the power bars.
 * It sits inside the HUD, below the banner and above the bottom power panel, so it never covers the health or meter areas.
 * It only touches the DOM when the caption texts change; Reduced motion turns its slide-in off through the shared styles.
 */
import { make } from '@utku/engine';
import { injectA11yStyle } from './a11yStyles';
import { HUD_CSS } from './hudStyles';
import { injectStyle } from './injectStyle';

const CONTAINER_CLASS = 'hud-captions';
const CAPTION_CLASS = 'hud-caption';
/** Joins caption texts into one key to spot changes. */
const KEY_SEPARATOR = '\n';

export class CaptionView {
  readonly root: HTMLElement;
  private shown = '';

  constructor(parent: HTMLElement) {
    injectStyle('hud', HUD_CSS);
    injectA11yStyle();
    this.root = make('div', CONTAINER_CLASS, null, parent);
  }

  /** Draws the captions, oldest first; a caption already on screen keeps its element (no second slide-in). */
  render(texts: readonly string[]): void {
    const key = texts.join(KEY_SEPARATOR);
    if (key === this.shown) return;
    this.shown = key;
    const kept = new Map<string, HTMLElement>();
    for (const el of [...this.root.children]) kept.set(el.textContent ?? '', el as HTMLElement);
    this.root.replaceChildren(...texts.map((t) => kept.get(t) ?? this.caption(t)));
  }

  private caption(text: string): HTMLElement {
    const el = document.createElement('div');
    el.className = CAPTION_CLASS;
    el.textContent = text;
    return el;
  }

  dispose(): void {
    this.root.remove();
  }
}
