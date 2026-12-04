/**
 * Daily Challenge screens: the briefing before today's fight and the result after it.
 * The briefing shows the date, both sides' portraits, the arena, twist, items and CPU difficulty and today's best score.
 * The result shows the score, whether it set today's best, and buttons to try again, share the card or the replay, or leave.
 */
import { make } from '@utku/engine';
import type { DailyChallenge, DailyRecord } from '../../daily/dailyTypes';
import { fighterById } from '../../roster/roster';
import type { ShareCard } from '../../share/shareCards';
import { ARENA_STYLES } from '../../view/arenaKinds';
import { button, focusFirst, markBack, markStatus, openScreen, portrait, type Screen } from '../screenKit';
import { shareReplayButton, shareResultButton } from '../shareButtons';
import { TWIST_LABEL } from './rivalryScreens';

const TITLE = 'Daily Challenge';
const PITCH = 'One fight, the same for everyone today. A new one starts at midnight UTC.';
const ITEMS_ON = 'Items and hazards: on';
const NO_BEST = 'No score yet today.';

export interface DailyBriefActions {
  onFight: () => void;
  onBack: () => void;
}

function matchup(parent: HTMLElement, challenge: Readonly<DailyChallenge>): void {
  const row = make('div', 'pair', null, parent);
  portrait(row, challenge.playerId, fighterById(challenge.playerId).name);
  make('span', '', 'VS', row);
  for (const id of challenge.opponentIds) portrait(row, id, fighterById(id).name);
  const foes = challenge.opponentIds.map((id) => fighterById(id).name).join(' & ');
  markStatus(make('p', 'tagline', `You: ${fighterById(challenge.playerId).name} - CPU: ${foes}`, parent));
}

/** The briefing for today's challenge; best is today's record or null. */
export function dailyBriefScreen(parent: HTMLElement, challenge: Readonly<DailyChallenge>, best: Readonly<DailyRecord> | null, actions: DailyBriefActions): Screen {
  const root = openScreen(parent, false);
  make('h2', '', `${TITLE} - ${challenge.date}`, root);
  make('p', '', PITCH, root);
  matchup(root, challenge);
  make('p', '', `Arena: ${ARENA_STYLES[challenge.arena].label} - CPU: ${challenge.difficulty.toUpperCase()}`, root);
  if (TWIST_LABEL[challenge.twist]) make('p', '', TWIST_LABEL[challenge.twist], root);
  if (challenge.extras) make('p', '', ITEMS_ON, root);
  make('p', 'tagline', best ? `Today's best: ${best.score} points` : NO_BEST, root);
  const col = make('div', 'menu-col', null, root);
  button(col, 'Fight', actions.onFight, 'primary');
  markBack(button(col, 'Back', actions.onBack, 'small'));
  focusFirst(root);
  return { root };
}

export interface DailyResultInfo {
  won: boolean;
  score: number;
  /** Today's best after this fight. */
  best: number;
  /** True when this fight set today's best. */
  improved: boolean;
  card: ShareCard;
  /** The fight's replay link text, or null when it is too long to share. */
  replay: string | null;
}

export interface DailyResultActions {
  onAgain: () => void;
  onMenu: () => void;
}

export function dailyResultScreen(parent: HTMLElement, info: Readonly<DailyResultInfo>, actions: DailyResultActions): Screen {
  const root = openScreen(parent, true);
  make('h2', '', info.won ? 'CHALLENGE WON!' : 'CHALLENGE LOST', root);
  markStatus(make('p', 'tagline', `${info.score} points`, root));
  markStatus(make('p', '', info.improved ? 'New best for today!' : `Today's best: ${info.best} points`, root));
  const col = make('div', 'menu-col', null, root);
  button(col, 'Try again', actions.onAgain, 'primary');
  shareResultButton(col, info.card);
  shareReplayButton(col, info.replay);
  button(col, 'Main menu', actions.onMenu);
  focusFirst(root);
  return { root };
}
