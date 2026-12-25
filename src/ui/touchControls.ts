/**
 * On-screen touch controls for phones and tablets: a floating joystick on the left half and big action buttons on the right.
 * Punch, Kick and Special (the Finisher with a full meter) register a press per tap; Defend counts while held; Taunt, Swap and Pause are small extra
 * buttons.
 * The left-handed layout mirrors everything (stick on the right, buttons on the left), each press buzzes briefly where
 * the phone can vibrate, and a portrait phone is asked to turn sideways.
 * The controls produce the same ControlFrame as the keyboard, so the match code does not know a touch screen is used.
 */
import { make } from '@utku/engine';
import { EMPTY_FRAME, type ControlFrame } from '../input/controlFrame';
import { TOUCH_LABELS } from '../input/buttonLabels';
import { inStickZone, knobOffset, PRESS_BUZZ_MS, stickVector, type ScreenPoint } from '../input/touchLogic';
import type { ScreenRect } from '../view/screenInsets';
import { injectStyle } from './injectStyle';
import { TOUCH_CSS } from './touchStyles';

/** The shared button's two labels: the signature special, or the Finisher once the meter is full. */
const SPECIAL_LABEL = TOUCH_LABELS.special;
const FINISH_LABEL = TOUCH_LABELS.finish;
const ROTATE_HINT = 'Turn your phone sideways to fight';
const LEFT_HANDED_CLASS = 'left-handed';

type Action = 'punch' | 'kick' | 'special' | 'taunt' | 'swap' | 'pause';

/** A short buzz where the browser can vibrate (Android Chrome); a no-op elsewhere. */
function buzz(): void {
  if (typeof navigator.vibrate === 'function') navigator.vibrate(PRESS_BUZZ_MS);
}

export class TouchControls {
  readonly root: HTMLElement;
  private readonly stick: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly finisher: HTMLElement;
  private readonly swapButton: HTMLElement;
  private readonly pad: HTMLElement;
  private readonly taunt: HTMLElement;
  private stickId: number | null = null;
  private anchor: ScreenPoint = { x: 0, y: 0 };
  private thumb: ScreenPoint = { x: 0, y: 0 };
  private presses = new Set<Action>();
  private defendTouches = new Set<number>();
  private leftHanded = false;

  constructor(parent: HTMLElement) {
    injectStyle('touch', TOUCH_CSS);
    this.root = make('div', 'touch', null, parent);
    this.stick = make('div', 'touch-stick', null, this.root);
    this.knob = make('div', 'touch-knob', null, this.stick);
    make('div', 'touch-hint', 'Drag here to move', this.root);
    make('div', 'touch-rotate', ROTATE_HINT, this.root);
    const pad = make('div', 'touch-pad', null, this.root);
    this.pad = pad;
    this.finisher = this.button(pad, 'touch-btn finisher', SPECIAL_LABEL, 'special');
    this.holdButton(pad, 'touch-btn defend', TOUCH_LABELS.defend);
    this.button(pad, 'touch-btn kick', TOUCH_LABELS.kick, 'kick');
    this.button(pad, 'touch-btn punch', TOUCH_LABELS.punch, 'punch');
    this.taunt = this.button(this.root, 'touch-btn touch-small touch-taunt', TOUCH_LABELS.taunt, 'taunt');
    this.swapButton = this.button(this.root, 'touch-btn touch-small touch-swap', TOUCH_LABELS.swap, 'swap');
    this.button(this.root, 'touch-btn touch-small touch-pause', TOUCH_LABELS.pause, 'pause');
    this.root.addEventListener('pointerdown', (e) => this.stickDown(e));
    this.root.addEventListener('pointermove', (e) => this.stickMove(e));
    this.root.addEventListener('pointerup', (e) => this.stickUp(e));
    this.root.addEventListener('pointercancel', (e) => this.stickUp(e));
  }

  /** The screen rectangle the fight buttons cover (pad, Taunt and Swap), or null while the controls are hidden. */
  coveredRect(): ScreenRect | null {
    const rects = [this.pad, this.taunt, this.swapButton].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    if (rects.length === 0) return null;
    return {
      left: Math.min(...rects.map((r) => r.left)),
      top: Math.min(...rects.map((r) => r.top)),
      right: Math.max(...rects.map((r) => r.right)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    };
  }

  /** Mirrors the layout for left-handed play: stick on the right, buttons on the left. */
  setLeftHanded(on: boolean): void {
    this.leftHanded = on;
    this.root.classList.toggle(LEFT_HANDED_CLASS, on);
  }

  private button(parent: HTMLElement, cls: string, label: string, action: Action): HTMLElement {
    const el = make('div', cls, label, parent);
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.presses.add(action);
      buzz();
      el.classList.add('down');
    });
    const release = (): void => el.classList.remove('down');
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('pointerleave', release);
    return el;
  }

  private holdButton(parent: HTMLElement, cls: string, label: string): void {
    const el = make('div', cls, label, parent);
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      this.defendTouches.add(e.pointerId);
      buzz();
      el.classList.add('down');
    });
    const release = (e: PointerEvent): void => {
      this.defendTouches.delete(e.pointerId);
      if (this.defendTouches.size === 0) el.classList.remove('down');
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  }

  private stickDown(e: PointerEvent): void {
    if (this.stickId !== null || !inStickZone(e.clientX, window.innerWidth, this.leftHanded)) return;
    this.stickId = e.pointerId;
    this.root.setPointerCapture(e.pointerId);
    this.anchor = { x: e.clientX, y: e.clientY };
    this.thumb = { ...this.anchor };
    this.stick.style.left = `${e.clientX}px`;
    this.stick.style.top = `${e.clientY}px`;
    this.stick.classList.add('on');
    this.drawKnob();
  }

  private stickMove(e: PointerEvent): void {
    if (e.pointerId !== this.stickId) return;
    this.thumb = { x: e.clientX, y: e.clientY };
    this.drawKnob();
  }

  private stickUp(e: PointerEvent): void {
    if (e.pointerId !== this.stickId) return;
    this.stickId = null;
    this.stick.classList.remove('on');
  }

  private drawKnob(): void {
    const k = knobOffset(this.anchor, this.thumb);
    this.knob.style.transform = `translate(${k.x}px, ${k.y}px)`;
  }

  /**
   * The SPECIAL button reads FINISH and glows gold with a full meter, lights up when the signature special has
   * recharged, and dims while it recharges; Swap shows only when there are teammates.
   */
  setState(finisherReady: boolean, specialReady: boolean, canSwap: boolean): void {
    this.finisher.textContent = finisherReady ? FINISH_LABEL : SPECIAL_LABEL;
    this.finisher.classList.toggle('ready', finisherReady);
    this.finisher.classList.toggle('special-ready', !finisherReady && specialReady);
    this.swapButton.style.display = canSwap ? '' : 'none';
  }

  /** Current frame; presses are reported once and then cleared. */
  takeFrame(): ControlFrame {
    const stick = this.stickId === null ? { x: 0, y: 0 } : stickVector(this.anchor, this.thumb);
    const p = this.presses;
    this.presses = new Set();
    return {
      ...EMPTY_FRAME,
      moveX: stick.x,
      moveY: stick.y,
      punch: p.has('punch'),
      kick: p.has('kick'),
      special: p.has('special'),
      taunt: p.has('taunt'),
      swap: p.has('swap'),
      pause: p.has('pause'),
      defend: this.defendTouches.size > 0,
    };
  }

  dispose(): void {
    this.root.remove();
  }
}
