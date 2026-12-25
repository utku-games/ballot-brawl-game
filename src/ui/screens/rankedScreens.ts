/**
 * Ranked screens: the ladder (season, tier badge, progress bar to the next tier, record, next fight and season rewards)
 * and the result after a ranked fight (points won or lost and any promotion).
 * Each tier's badge has its own colour and also its name in text, so the tier never depends on colour alone.
 * Thin DOM layer: ranked/rankedView.ts decides every line; these functions only draw them.
 */
import { make } from '@utku/engine';
import { Tier } from '../../ranked/rankedLadder';
import type { LadderView, RankedResultView } from '../../ranked/rankedView';
import { injectStyle } from '../injectStyle';
import { button, focusFirst, markBack, markStatus, openScreen, type Screen } from '../screenKit';
import { THEME } from '../theme';

const RANKED_CSS = `
.ranked-badge { display: inline-block; padding: 4px 14px; border-radius: 999px; font: 700 18px/1.3 ${THEME.font};
  color: #1a1030; border: 2px solid rgba(255,255,255,0.7); }
.ranked-badge.bronze { background: #d08a4e; } .ranked-badge.silver { background: #c9d1dc; }
.ranked-badge.gold { background: #ffd23a; } .ranked-badge.platinum { background: #8fe3d6; }
.ranked-badge.diamond { background: #9cc4ff; } .ranked-badge.champion { background: #ff8ad8; }
.ranked-bar { width: min(420px, 86vw); height: 12px; border-radius: 6px; background: ${THEME.panel};
  border: 1px solid ${THEME.panelEdge}; overflow: hidden; }
.ranked-bar > div { height: 100%; background: ${THEME.gold}; }
.ranked-rewards { list-style: none; margin: 0; padding: 0; color: ${THEME.inkSoft}; }
`;
const PERCENT = 100;
const REWARDS_HEADING = 'Season rewards';

export interface LadderActions {
  onFight: () => void;
  onBack: () => void;
}

function badge(parent: HTMLElement, tier: Tier, text: string): void {
  markStatus(make('div', `ranked-badge ${tier}`, text, parent));
}

function progressBar(parent: HTMLElement, share: number, label: string): void {
  const bar = make('div', 'ranked-bar', null, parent);
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', String(PERCENT));
  bar.setAttribute('aria-valuenow', String(Math.round(share * PERCENT)));
  bar.setAttribute('aria-label', label);
  make('div', '', null, bar).style.width = `${Math.round(share * PERCENT)}%`;
}

/** The ladder for the current season. */
export function rankedLadderScreen(parent: HTMLElement, view: Readonly<LadderView>, actions: LadderActions): Screen {
  injectStyle('ranked', RANKED_CSS);
  const root = openScreen(parent, false);
  make('h2', '', view.heading, root);
  badge(root, view.tier, view.tierLine);
  progressBar(root, view.progress, view.progressLine);
  make('p', '', view.progressLine, root);
  make('p', '', view.recordLine, root);
  make('p', 'tagline', view.nextFightLine, root);
  make('p', '', view.rewardLine, root);
  make('h3', '', REWARDS_HEADING, root);
  const list = make('ul', 'ranked-rewards', null, root);
  for (const line of view.rewardLines) make('li', '', line, list);
  const col = make('div', 'menu-col', null, root);
  button(col, 'Pick fighter and fight', actions.onFight, 'primary');
  markBack(button(col, 'Back', actions.onBack, 'small'));
  focusFirst(root);
  return { root };
}

export interface RankedResultActions {
  onAgain: () => void;
  onLadder: () => void;
  onMenu: () => void;
}

/** The result of a ranked fight, over the arena. */
export function rankedResultScreen(parent: HTMLElement, view: Readonly<RankedResultView>, actions: RankedResultActions): Screen {
  injectStyle('ranked', RANKED_CSS);
  const root = openScreen(parent, true);
  make('h2', '', view.heading, root);
  markStatus(make('p', 'tagline', view.deltaLine, root));
  if (view.promotedLine) markStatus(make('p', 'tagline', view.promotedLine, root));
  make('p', '', view.tierLine, root);
  const col = make('div', 'menu-col', null, root);
  button(col, 'Next fight, same fighter', actions.onAgain, 'primary');
  button(col, 'Ladder', actions.onLadder);
  button(col, 'Main menu', actions.onMenu);
  focusFirst(root);
  return { root };
}
