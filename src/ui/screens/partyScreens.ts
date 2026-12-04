/**
 * Party setup: a free-for-all of three or four fighters, each on their own side, with a fighter and a P2/CPU toggle
 * per side, plus CPU difficulty, items and hazards, and the arena (The Rooftop adds ring-outs).
 * The screen only edits the setup through the pure brawlConfig functions and re-renders itself after each change.
 * Fighter picking reuses the shared fighter grid screen; each side shows its team badge (colour, shape and letter).
 */
import { make } from '@utku/engine';
import { Difficulty } from '../../ai/aiProfile';
import { Controller, PARTY_MAX_SIDES, PARTY_MIN_SIDES, RANDOM_FIGHTER, setPartySides, togglePlayerTwo, type BrawlConfig } from '../../game/brawlConfig';
import { teamMarker } from '../../core/teamMarkers';
import { fighterById } from '../../roster/roster';
import { ARENA_ORDER, ARENA_STYLES } from '../../view/arenaKinds';
import { button, choiceGroup, focusFirst, group, markBack, openScreen, portrait, teamBadge, type Screen } from '../screenKit';

export interface PartySetupActions {
  onChange: (config: BrawlConfig) => void;
  onPickFighter: (side: number) => void;
  onStart: () => void;
  onBack: () => void;
}

const CONTROLLER_LABEL: Readonly<Record<Controller, string>> = { [Controller.P1]: 'P1', [Controller.P2]: 'P2', [Controller.Cpu]: 'CPU' };
const DIFFICULTIES: readonly Difficulty[] = [Difficulty.Easy, Difficulty.Normal, Difficulty.Hard];
const SIDE_BORDER = '6px solid';
const RANDOM_TEXT = 'Random fighter (tap to choose)';

function sideRow(parent: HTMLElement, config: BrawlConfig, side: number, actions: PartySetupActions): void {
  const slot = config.teams[side][0];
  const marker = teamMarker(side);
  const row = make('div', 'slot', null, parent);
  row.style.setProperty('--team', marker.css);
  row.style.borderLeft = `${SIDE_BORDER} ${marker.css}`;
  teamBadge(row, side);
  const pick = button(row, '', () => actions.onPickFighter(side));
  const name = slot.fighterId === RANDOM_FIGHTER ? RANDOM_TEXT : fighterById(slot.fighterId).name;
  if (slot.fighterId !== RANDOM_FIGHTER) portrait(pick, slot.fighterId, name);
  make('span', '', name, pick);
  pick.setAttribute('aria-label', `${marker.name}: ${name}`);
  const who = button(row, CONTROLLER_LABEL[slot.controller], () => actions.onChange(togglePlayerTwo(config, side, 0)), 'small who');
  who.setAttribute('aria-label', `${marker.name} played by ${CONTROLLER_LABEL[slot.controller]}`);
  who.disabled = slot.controller === Controller.P1;
}

export function partySetupScreen(parent: HTMLElement, config: BrawlConfig, actions: PartySetupActions): Screen {
  const root = openScreen(parent, false);
  make('h2', '', 'Party', root);
  make('p', '', 'Every fighter for themselves. The last one standing wins. Tap CPU to give a fighter to Player 2.', root);
  const sizes: number[] = [];
  for (let n = PARTY_MIN_SIDES; n <= PARTY_MAX_SIDES; n += 1) sizes.push(n);
  choiceGroup(root, 'Fighters', sizes.map((n) => ({
    label: `${n} fighters`, on: config.teams.length === n, pick: () => actions.onChange(setPartySides(config, n)), allowed: true,
  })));
  const sides = group(root, 'team', 'Sides');
  config.teams.forEach((_, side) => sideRow(sides, config, side, actions));
  choiceGroup(root, 'CPU difficulty', DIFFICULTIES.map((d) => ({
    label: d.toUpperCase(), on: config.difficulty === d, pick: () => actions.onChange({ ...config, difficulty: d }), allowed: true,
  })));
  choiceGroup(root, 'Items and hazards', [true, false].map((on) => ({
    label: on ? 'ON' : 'OFF', on: config.extras === on, pick: () => actions.onChange({ ...config, extras: on }), allowed: true,
  })));
  choiceGroup(root, 'Arena', ARENA_ORDER.map((a) => ({
    label: ARENA_STYLES[a].label, on: config.arena === a, pick: () => actions.onChange({ ...config, arena: a }), allowed: true,
  })));
  const row = make('div', 'menu-row', null, root);
  button(row, 'START PARTY', actions.onStart, 'primary');
  markBack(button(row, 'Back', actions.onBack, 'small'));
  focusFirst(root);
  return { root };
}
