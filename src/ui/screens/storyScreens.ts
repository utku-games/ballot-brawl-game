/**
 * Story mode screens: the ladder of ten opponents before each fight, and the end screens.
 * The ladder shows beaten, current and upcoming opponents with the boss last, plus the running score and lives left.
 * The victory screen announces "You saved the world!" with the score breakdown and rank; the game over screen offers a restart.
 */
import { make } from '@utku/engine';
import { fighterById } from '../../roster/roster';
import type { ShareCard } from '../../share/shareCards';
import { currentStage, runScore, type StoryRun } from '../../story/storyRun';
import { button, focusFirst, markStatus, openScreen, portrait, type Screen } from '../screenKit';
import { shareResultButton } from '../shareButtons';
import { VISUALLY_HIDDEN_CLASS } from '../a11yStyles';

export const VICTORY_TEXT = 'YOU SAVED THE WORLD!';
/** Spoken before the rank letter, hidden on screen. */
const RANK_PREFIX = 'Rank ';
const LIST_ROLE = 'list';
const LIST_ITEM_ROLE = 'listitem';
const LADDER_LABEL = 'Opponents';
/** Spoken state of each ladder rung, which the screen shows by fading and scaling it. */
const RUNG_STATE: Readonly<Record<string, string>> = { beaten: 'Beaten', current: 'Next' };
const RUNG_UPCOMING = 'Upcoming';

export function ladderScreen(parent: HTMLElement, run: Readonly<StoryRun>, onFight: () => void, onQuit: () => void): Screen {
  const root = openScreen(parent, false);
  const stage = currentStage(run);
  const me = fighterById(run.fighterId);
  const foe = fighterById(stage.opponentId);
  make('h2', '', stage.boss ? 'FINAL BOSS' : `Stage ${run.stageIndex + 1} of ${run.stages.length}`, root);
  const vs = make('div', 'versus', null, root);
  portrait(vs, me.id, me.name);
  make('span', '', 'VS', vs);
  portrait(vs, foe.id, foe.name);
  markStatus(make('p', 'tagline', `${me.name} vs ${foe.name}, "${foe.nickname}"`, root));
  const ladder = make('div', 'ladder', null, root);
  ladder.setAttribute('role', LIST_ROLE);
  ladder.setAttribute('aria-label', LADDER_LABEL);
  run.stages.forEach((s, i) => {
    const def = fighterById(s.opponentId);
    const state = i < run.stageIndex ? 'beaten' : i === run.stageIndex ? 'current' : '';
    const rung = make('div', `rung ${state} ${s.boss ? 'boss' : ''}`.trim(), null, ladder);
    rung.setAttribute('role', LIST_ITEM_ROLE);
    make('span', VISUALLY_HIDDEN_CLASS, `${RUNG_STATE[state] ?? RUNG_UPCOMING}: `, rung);
    portrait(rung, def.id, def.name).alt = '';
    make('span', '', s.boss ? `BOSS: ${def.name}` : def.name, rung);
  });
  make('p', '', `Score so far: ${runScore(run).total}  |  Damage taken: ${run.totalDamage}  |  Lives: ${run.continuesLeft}`, root);
  const row = make('div', 'menu-row', null, root);
  button(row, 'FIGHT!', onFight, 'primary');
  button(row, 'Quit', onQuit, 'small');
  focusFirst(root);
  return { root };
}

function scoreTable(parent: HTMLElement, run: Readonly<StoryRun>): void {
  const s = runScore(run);
  const table = make('table', 'score-table', null, parent);
  const rows: Array<[string, string]> = [
    ['Stages cleared', `${run.stageIndex}`],
    ['Clear points', `+${s.clearPoints}`],
    ['Perfect fights', `+${s.perfectPoints}`],
    [`Damage taken (${run.totalDamage})`, `-${s.damagePenalty}`],
    ['Total', `${s.total}`],
  ];
  for (const [label, value] of rows) {
    const tr = make('tr', '', null, table);
    make('td', '', label, tr);
    make('td', '', value, tr);
  }
}

/** The end of a story run; `unlocked` names a boss the win just made playable, or null. */
export interface StoryEndInfo {
  won: boolean;
  newBest: boolean;
  /** Name of the boss this win unlocked, or null. */
  unlocked: string | null;
  card: ShareCard;
}

export function storyEndScreen(parent: HTMLElement, run: Readonly<StoryRun>, info: Readonly<StoryEndInfo>, onDone: () => void): Screen {
  const { won, newBest, unlocked } = info;
  const root = openScreen(parent, false);
  make('h1', '', won ? VICTORY_TEXT : 'GAME OVER', root);
  if (won) make('p', 'tagline', `${fighterById(run.fighterId).name} beat the whole ladder.`, root);
  const rank = markStatus(make('div', 'rank', null, root));
  make('span', VISUALLY_HIDDEN_CLASS, RANK_PREFIX, rank);
  rank.append(runScore(run).rank);
  scoreTable(root, run);
  if (newBest) markStatus(make('p', 'tagline', 'New best score!', root));
  if (unlocked) markStatus(make('p', 'tagline', `Unlocked: ${unlocked} is now playable in Brawl and Party!`, root));
  const row = make('div', 'menu-row', null, root);
  button(row, 'Continue', onDone, 'primary');
  shareResultButton(row, info.card);
  focusFirst(root);
  return { root };
}

export function fightResultScreen(parent: HTMLElement, won: boolean, damage: number, continuesLeft: number, onNext: () => void, onQuit: () => void): Screen {
  const root = openScreen(parent, true);
  make('h2', '', won ? 'YOU WIN!' : 'YOU LOST', root);
  markStatus(make('p', 'tagline', `Damage taken this fight: ${damage}`, root));
  if (!won) markStatus(make('p', '', continuesLeft === 1 ? 'Last life: one more loss ends the run.' : `Lives left: ${continuesLeft}`, root));
  const row = make('div', 'menu-row', null, root);
  button(row, won ? 'Next' : 'Retry', onNext, 'primary');
  button(row, 'Quit', onQuit, 'small');
  focusFirst(root);
  return { root };
}
