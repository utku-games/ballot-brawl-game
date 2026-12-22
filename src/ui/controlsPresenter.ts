/**
 * Shows the right controls during a match: the on-screen touch buttons when touch is in use, otherwise a small legend of the keys or gamepad buttons (both players' in a local two-player match).
 * The legend sits on the bottom edge between the two corner power meters, clear of the fighters' feet, and fades out a few seconds after it appears; when the screen is too narrow for that gap it is lifted just above the meters (measured).
 * The device comes from the player's Controls setting, and for Auto from the device last used, so it can switch mid-match when a player picks up a pad or taps the screen.
 * Thin DOM layer; the rules live in input/controlScheme.ts.
 */
import { controlLegend, InputDevice, resolveDevice, type ControlScheme } from '../input/controlScheme';
import { injectStyle } from './injectStyle';

/** Seconds from the legend appearing until it has faded out, and the share of that time it stays fully visible. */
const LEGEND_SHOW_S = 7;
const LEGEND_HOLD_PERCENT = 75;

const LEGEND_CSS = `
.controls-legend { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(max(10px, env(safe-area-inset-bottom)) + 56px);
  max-width: 92vw; width: max-content; padding: 5px 12px; border-radius: 12px; background: rgba(10,12,20,0.55); color: #f2efe6;
  font: 600 13px/1.35 system-ui, sans-serif; letter-spacing: 0.02em; text-align: center; white-space: pre-line; pointer-events: none; display: none; }
.controls-legend.on { display: block; animation: legend-fade ${LEGEND_SHOW_S}s ease-in forwards; }
@keyframes legend-fade { 0%, ${LEGEND_HOLD_PERCENT}% { opacity: 1; } 100% { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .controls-legend.on { animation-timing-function: step-end; } }
@media (max-width: 760px), (max-height: 500px) { .controls-legend { font-size: 11px; } }
`;

/** The HUD's corner power meter blocks; the legend sits between them, or just above them when they leave no gap. */
const POWER_SELECTOR = '.hud-power';
/** Gap kept between the legend and a power meter block, pixels. */
const LEGEND_GAP = 6;

export class ControlsPresenter {
  private readonly legend: HTMLElement;
  private inMatch = false;
  private shown: InputDevice | null = null;
  private twoLocalPlayers = false;

  constructor(parent: HTMLElement, private readonly touchRoot: HTMLElement | null, private readonly coarsePointer: boolean) {
    injectStyle('controls-legend', LEGEND_CSS);
    this.legend = document.createElement('div');
    this.legend.className = 'controls-legend';
    parent.appendChild(this.legend);
    this.hideAll();
    window.addEventListener('resize', () => this.placeLegend());
  }

  /** A match started or ended; outside matches neither the buttons nor the legend show. */
  setInMatch(inMatch: boolean, twoLocalPlayers: boolean): void {
    this.inMatch = inMatch;
    this.twoLocalPlayers = twoLocalPlayers;
    this.shown = null;
    if (!inMatch) this.hideAll();
  }

  /** Call every frame with the setting and the last device used; touches the DOM only when the device changes. */
  update(scheme: ControlScheme, lastUsed: InputDevice | null): void {
    if (!this.inMatch) return;
    const device = resolveDevice(scheme, this.coarsePointer, lastUsed);
    if (device === this.shown) return;
    this.shown = device;
    if (this.touchRoot) this.touchRoot.style.display = device === InputDevice.Touch ? '' : 'none';
    const text = controlLegend(device, this.twoLocalPlayers);
    this.legend.textContent = text ?? '';
    this.legend.classList.remove('on');
    if (text !== null) {
      void this.legend.offsetWidth;
      this.legend.classList.add('on');
    }
    this.placeLegend();
  }

  /** Puts the legend on the bottom edge between the corner meters, or just above them when it would overlap one. */
  private placeLegend(): void {
    if (!this.legend.classList.contains('on')) return;
    const meters = Array.from(document.querySelectorAll(POWER_SELECTOR)).map((m) => m.getBoundingClientRect());
    if (meters.length === 0) return;
    this.legend.style.bottom = `${Math.max(0, window.innerHeight - Math.max(...meters.map((m) => m.bottom)))}px`;
    const own = this.legend.getBoundingClientRect();
    const overlaps = meters.some((m) => own.left < m.right + LEGEND_GAP && own.right > m.left - LEGEND_GAP);
    if (!overlaps) return;
    const top = Math.min(...meters.map((m) => m.top));
    this.legend.style.bottom = `${Math.max(0, window.innerHeight - top + LEGEND_GAP)}px`;
  }

  private hideAll(): void {
    if (this.touchRoot) this.touchRoot.style.display = 'none';
    this.legend.classList.remove('on');
  }
}
