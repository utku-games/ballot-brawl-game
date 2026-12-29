/**
 * The in-match arcade HUD: a square portrait and a long health bar per fighter, mirrored from the centre, each bar with
 * a lagging damage segment and a team-colour frame, and the timer over a KO badge that flashes when anyone drops below 20%.
 * A segmented power meter sits in each bottom corner (the player's side with its guard bar and "FINISHER READY" cue),
 * and a centre banner shows announcements. It only touches the DOM when a displayed value actually changes.
 */
import { make, restartAnimation } from '@utku/engine';
import { faceUrl } from '../core/assets';
import { GUARD_MAX, METER_MAX, TICK_RATE } from '../fight/fightConstants';
import type { FighterState, MatchState } from '../fight/fightTypes';
import { isAlive } from '../fight/matchQueries';
import { fighterById } from '../roster/roster';
import { injectStyle } from './injectStyle';
import { HUD_CSS } from './hudStyles';
import { teamMarker } from '../core/teamMarkers';
import { injectA11yStyle } from './a11yStyles';

const LOW_HEALTH = 0.3;
/** The power meter blocks in the bottom corners. */
const POWER_SELECTOR = '.hud-power';
/** Health share below which the KO badge under the timer flashes (art direction). */
export const KO_WARN = 0.2;
/** More rows than this in one column switch the HUD to its compact size. */
const COMPACT_ROWS = 2;

interface Row {
  root: HTMLElement;
  fill: HTMLElement;
  /** The lagging damage segment behind the fill, which follows it after a short delay. */
  lag: HTMLElement;
  /** The P1 or P2 tag, shown while a player controls this fighter. */
  tag: HTMLElement;
  shown: number;
}

/** How a player-controlled fighter is marked: the player's colour and label (P1, P2). */
export interface PlayerMark {
  css: string;
  label: string;
}

export class Hud {
  readonly root: HTMLElement;
  private readonly rows = new Map<string, Row>();
  private readonly timer: HTMLElement;
  private readonly meterFill: HTMLElement;
  private readonly rivalMeter: HTMLElement;
  private readonly guardFill: HTMLElement;
  private readonly ready: HTMLElement;
  private readonly ko: HTMLElement;
  private readonly banner: HTMLElement;
  private shownSeconds = -1;
  private readonly top: HTMLElement;

  constructor(parent: HTMLElement, state: Readonly<MatchState>) {
    injectStyle('hud', HUD_CSS);
    injectA11yStyle();
    this.root = make('div', 'hud', null, parent);
    const top = make('div', 'hud-top', null, this.root);
    this.top = top;
    const left = make('div', 'hud-team', null, top);
    const centre = make('div', 'hud-centre', null, top);
    this.timer = make('div', 'hud-timer', '', centre);
    this.ko = make('div', 'hud-ko', 'KO', centre);
    const right = make('div', 'hud-team right', null, top);
    for (const f of state.fighters) this.rows.set(f.slotId, this.buildRow(f.team % 2 === 0 ? left : right, f));
    if (Math.max(left.childElementCount, right.childElementCount) > COMPACT_ROWS) this.root.classList.add('compact');
    const power = make('div', 'hud-power', null, this.root);
    this.ready = make('div', 'hud-ready', 'FINISHER READY', power);
    this.meterFill = make('div', 'hud-fill', null, make('div', 'hud-bar meter', null, power));
    this.guardFill = make('div', 'hud-fill', null, make('div', 'hud-bar guard', null, power));
    const rival = make('div', 'hud-power rival', null, this.root);
    this.rivalMeter = make('div', 'hud-fill', null, make('div', 'hud-bar meter', null, rival));
    this.banner = make('div', 'hud-banner', '', this.root);
  }

  private buildRow(parent: HTMLElement, f: Readonly<FighterState>): Row {
    const def = fighterById(f.fighterId);
    const root = make('div', 'hud-row', null, parent);
    const marker = teamMarker(f.team);
    root.style.setProperty('--team', marker.css);
    const img = make('img', 'hud-face', null, root);
    img.src = faceUrl(def.id);
    img.alt = def.name;
    make('span', `team-badge ${marker.shape}`, marker.letter, root).title = marker.name;
    const info = make('div', 'hud-info', null, root);
    const name = make('div', 'hud-name', null, info);
    const tag = make('span', 'player-tag', '', name);
    tag.hidden = true;
    name.append(def.name);
    const bar = make('div', 'hud-bar', null, info);
    const lag = make('div', 'hud-lag', null, bar);
    const fill = make('div', 'hud-fill', null, bar);
    return { root, fill, lag, tag, shown: -1 };
  }

  /** Highlights the fighters players control with the player's colour and P1 or P2 tag; `players` maps slot id to the mark. */
  setPlayers(players: ReadonlyMap<string, PlayerMark>): void {
    for (const [slot, row] of this.rows) {
      const mark = players.get(slot);
      row.root.classList.toggle('player', mark !== undefined);
      row.tag.hidden = mark === undefined;
      if (!mark) continue;
      row.root.style.setProperty('--player', mark.css);
      row.tag.textContent = mark.label;
    }
  }

  update(state: Readonly<MatchState>, focusSlot: string | null): void {
    for (const f of state.fighters) {
      const row = this.rows.get(f.slotId);
      if (!row) continue;
      const fraction = f.health / f.profile.maxHealth;
      if (fraction !== row.shown) {
        row.shown = fraction;
        row.fill.style.transform = `scaleX(${fraction})`;
        row.lag.style.transform = `scaleX(${fraction})`;
        row.fill.classList.toggle('low', fraction < LOW_HEALTH);
        row.root.classList.toggle('down', !isAlive(f));
      }
    }
    const seconds = Math.ceil(state.ticksLeft / TICK_RATE);
    if (seconds !== this.shownSeconds) {
      this.shownSeconds = seconds;
      this.timer.textContent = String(seconds);
    }
    this.ko.classList.toggle('warn', state.fighters.some((f) => isAlive(f) && f.health / f.profile.maxHealth < KO_WARN));
    const focus = state.fighters.find((f) => f.slotId === focusSlot);
    const rival = state.fighters.find((f) => isAlive(f) && f.team !== (focus?.team ?? 0));
    this.rivalMeter.style.transform = `scaleX(${rival ? rival.meter / METER_MAX : 0})`;
    this.meterFill.style.transform = `scaleX(${focus ? focus.meter / METER_MAX : 0})`;
    this.guardFill.style.transform = `scaleX(${focus ? focus.guard / GUARD_MAX : 0})`;
    this.ready.classList.toggle('on', !!focus && focus.meter >= METER_MAX && isAlive(focus));
  }

  /** How far down the screen the health panels reach, in CSS pixels. */
  bottomEdge(): number {
    return this.top.getBoundingClientRect().bottom;
  }

  /** Pixels from the top of the screen to the top of the bottom power meters, the HUD's bottom band. */
  floorEdge(): number {
    const meters = [...this.root.querySelectorAll<HTMLElement>(POWER_SELECTOR)].map((m) => m.getBoundingClientRect()).filter((r) => r.height > 0);
    return meters.length === 0 ? window.innerHeight : Math.min(...meters.map((r) => r.top));
  }

  /** Shows a banner; `hold` keeps it on screen until the next call. */
  announce(text: string, small: boolean, hold: boolean): void {
    this.banner.textContent = text;
    this.banner.classList.toggle('small', small);
    this.banner.classList.toggle('hold', hold);
    if (!hold) restartAnimation(this.banner, 'show');
    else this.banner.classList.remove('show');
  }

  dispose(): void {
    this.root.remove();
  }
}
