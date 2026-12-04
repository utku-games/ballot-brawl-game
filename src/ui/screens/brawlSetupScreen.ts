/**
 * Brawl setup: two team panels with 1 to 4 slots each, a fighter per slot (tap to change, Random allowed) and a P2/CPU
 * toggle, plus CPU difficulty, the arena and the Start button.
 * The screen only edits a BrawlConfig through the pure brawlConfig functions and re-renders itself after each change.
 * Fighter picking itself is delegated to the shared fighter grid screen; every choice row is a named group of pressed
 * buttons and every icon-like control (- and +, P2/CPU) has a spoken label.
 */
import { make } from '@utku/engine';
import { Difficulty } from '../../ai/aiProfile';
import { MAX_TEAM_SIZE } from '../../fight/fightConstants';
import { Controller, RANDOM_FIGHTER, setTeamSize, togglePlayerTwo, type BrawlConfig } from '../../game/brawlConfig';
import { teamMarker } from '../../core/teamMarkers';
import { fighterById } from '../../roster/roster';
import { ARENA_ORDER, ARENA_STYLES } from '../../view/arenaKinds';
import { button, choiceGroup, focusFirst, group, markBack, openScreen, portrait, teamBadge, type Screen } from '../screenKit';

export interface BrawlSetupActions {
  onChange: (config: BrawlConfig) => void;
  onPickFighter: (team: 0 | 1, index: number) => void;
  onStart: () => void;
  onBack: () => void;
}

const TEAM_NAMES = ['Left team', 'Right team'] as const;
const CONTROLLER_LABEL: Readonly<Record<Controller, string>> = { [Controller.P1]: 'P1', [Controller.P2]: 'P2', [Controller.Cpu]: 'CPU' };
const DIFFICULTIES: readonly Difficulty[] = [Difficulty.Easy, Difficulty.Normal, Difficulty.Hard];
const SIZE_PRESETS: readonly number[] = [1, 2, 3, 4];
const RANDOM_TEXT = 'Random fighter (tap to choose)';

function sizePresets(parent: HTMLElement, config: BrawlConfig, actions: BrawlSetupActions): void {
  choiceGroup(parent, 'Team size', SIZE_PRESETS.map((n) => ({
    label: `${n}v${n}`,
    on: config.teams[0].length === n && config.teams[1].length === n,
    pick: () => actions.onChange(setTeamSize(setTeamSize(config, 0, n), 1, n)),
    allowed: true,
  })));
}

function slotRow(panel: HTMLElement, config: BrawlConfig, team: 0 | 1, i: number, actions: BrawlSetupActions): void {
  const slot = config.teams[team][i];
  const where = `${TEAM_NAMES[team]} fighter ${i + 1}`;
  const row = make('div', 'slot', null, panel);
  const pick = button(row, '', () => actions.onPickFighter(team, i));
  if (slot.fighterId === RANDOM_FIGHTER) {
    make('span', '', RANDOM_TEXT, pick);
    pick.setAttribute('aria-label', `${where}: ${RANDOM_TEXT}`);
  } else {
    const def = fighterById(slot.fighterId);
    portrait(pick, def.id, def.name);
    make('span', '', def.name, pick);
    pick.setAttribute('aria-label', `${where}: ${def.name}. Choose fighter`);
  }
  const who = button(row, CONTROLLER_LABEL[slot.controller], () => actions.onChange(togglePlayerTwo(config, team, i)), 'small who');
  who.setAttribute('aria-label', `${where} played by ${CONTROLLER_LABEL[slot.controller]}`);
  who.disabled = slot.controller === Controller.P1;
}

function teamPanel(parent: HTMLElement, config: BrawlConfig, team: 0 | 1, actions: BrawlSetupActions): void {
  const n = config.teams[team].length;
  const panel = group(parent, 'team', `${TEAM_NAMES[team]}, ${teamMarker(team).name}`);
  panel.style.setProperty('--team', teamMarker(team).css);
  const head = make('div', 'team-head', null, panel);
  const title = make('span', '', null, head);
  teamBadge(title, team);
  title.append(` ${TEAM_NAMES[team]} (${n})`);
  const size = make('div', 'menu-row', null, head);
  const fewer = button(size, '-', () => actions.onChange(setTeamSize(config, team, n - 1)), 'small');
  fewer.setAttribute('aria-label', `One fighter fewer on the ${TEAM_NAMES[team].toLowerCase()}`);
  fewer.disabled = n <= 1;
  const more = button(size, '+', () => actions.onChange(setTeamSize(config, team, n + 1)), 'small');
  more.setAttribute('aria-label', `One fighter more on the ${TEAM_NAMES[team].toLowerCase()}`);
  more.disabled = n >= MAX_TEAM_SIZE;
  config.teams[team].forEach((_, i) => slotRow(panel, config, team, i, actions));
}

export function brawlSetupScreen(parent: HTMLElement, config: BrawlConfig, actions: BrawlSetupActions): Screen {
  const root = openScreen(parent, false);
  make('h2', '', 'Brawl', root);
  sizePresets(root, config, actions);
  make('p', '', 'You (P1) control the first fighter on the left; CPU teammates fight with you and Swap jumps between them. '
    + 'Tap any fighter to choose who it is, use - and + for uneven teams, and tap CPU to give a slot to Player 2.', root);
  const teams = make('div', 'teams', null, root);
  teamPanel(teams, config, 0, actions);
  teamPanel(teams, config, 1, actions);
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
  button(row, 'START BRAWL', actions.onStart, 'primary');
  markBack(button(row, 'Back', actions.onBack, 'small'));
  focusFirst(root);
  return { root };
}
