/**
 * The screen effect of a super (meter finisher): the screen edge flashes in the attacker's team colour behind radial speed lines.
 * It is one click-through layer at the back of the HUD (removed with it) that replays a short CSS animation, so it costs no draw calls.
 * Its strength follows the match's flash setting, so Reduced motion keeps only a faint edge glow.
 */
import { make, restartAnimation } from '@utku/engine';
import { injectStyle } from './injectStyle';

const ROOT_CLASS = 'super-flash';
const PLAY_CLASS = 'super-flash-play';
/** Length of the flash, milliseconds: the same as the camera push-in of a super (cameraDirector.ts SUPER_SECONDS). */
export const SUPER_FLASH_MS = 1150;
/** Reduced motion drops the speed lines; below this strength they are not drawn. */
const LINES_MIN_STRENGTH = 0.5;

const SUPER_FLASH_CSS = `
.${ROOT_CLASS} {
  position: absolute; inset: 0; pointer-events: none; opacity: 0;
  --super-color: #ffd23a; --super-strength: 1;
}
.${ROOT_CLASS}::before, .${ROOT_CLASS}::after { content: ''; position: absolute; inset: 0; }
.${ROOT_CLASS}::before {
  box-shadow: inset 0 0 9vmin 3vmin var(--super-color), inset 0 0 2vmin 0.6vmin #fff8e0;
}
.${ROOT_CLASS}.with-lines::after {
  background: repeating-conic-gradient(from 3deg at 50% 50%, transparent 0deg 5deg, rgba(255, 248, 224, 0.7) 5deg 6deg);
  -webkit-mask: radial-gradient(ellipse at center, transparent 38%, #000 78%);
  mask: radial-gradient(ellipse at center, transparent 38%, #000 78%);
}
.${ROOT_CLASS}.${PLAY_CLASS} { animation: super-flash ${SUPER_FLASH_MS}ms ease-out both; }
.${ROOT_CLASS}.${PLAY_CLASS}.with-lines::after { animation: super-lines ${SUPER_FLASH_MS}ms linear both; }
@keyframes super-flash {
  0% { opacity: 0; }
  8% { opacity: var(--super-strength); }
  55% { opacity: calc(var(--super-strength) * 0.7); }
  100% { opacity: 0; }
}
@keyframes super-lines {
  0% { transform: scale(1.25) rotate(0deg); }
  100% { transform: scale(1) rotate(4deg); }
}
`;

export class SuperFlash {
  private readonly root: HTMLElement;

  constructor(parent: HTMLElement, private readonly strength: number) {
    injectStyle(ROOT_CLASS, SUPER_FLASH_CSS);
    this.root = make('div', ROOT_CLASS, null);
    parent.prepend(this.root);
    this.root.setAttribute('aria-hidden', 'true');
    this.root.style.setProperty('--super-strength', String(strength));
    this.root.classList.toggle('with-lines', strength >= LINES_MIN_STRENGTH);
  }

  /** Plays the flash in a CSS colour; a new super restarts it. Does nothing at strength 0. */
  play(color: string): void {
    if (this.strength <= 0) return;
    this.root.style.setProperty('--super-color', color);
    restartAnimation(this.root, PLAY_CLASS);
  }
}
