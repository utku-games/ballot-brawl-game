/**
 * The texts of the Ranked screens: the ladder (season, tier, points to the next tier, record, next fight and rewards)
 * and the result after a fight (points won or lost, promotion), plus the season reward title of each tier.
 * A season's reward is the title of the highest tier reached in it, kept on the ladder and Trophies screens for good.
 * Pure presenter: the screens in ui/screens/rankedScreens.ts only draw these lines.
 */
import { fighterById } from '../roster/roster';
import { ARENA_STYLES } from '../view/arenaKinds';
import {
  hasPlayed, seasonLabel, Tier, TIER_LABEL, tierProgress, WIN_POINTS, type LadderChange, type LadderState, type SeasonReward,
} from './rankedLadder';
import type { RankedFight } from './rankedMatch';

/** The title each tier earns as a season reward. */
export const REWARD_TITLE: Readonly<Record<Tier, string>> = {
  [Tier.Bronze]: 'Backbencher',
  [Tier.Silver]: 'Spin Doctor',
  [Tier.Gold]: 'Kingmaker',
  [Tier.Platinum]: 'Power Broker',
  [Tier.Diamond]: 'Landslide',
  [Tier.Champion]: 'Leader of the Free Brawl',
};

const POINTS_UNIT = 'RP';
const TOP_TIER = 'Top tier: hold it until the season ends';
const NO_FIGHTS = 'No ranked fights yet this season.';
const NO_REWARDS = 'No season rewards yet.';

export interface LadderView {
  heading: string;
  tier: Tier;
  tierLine: string;
  progressLine: string;
  /** Share of the way to the next tier, 0 to 1 (1 at the top tier). */
  progress: number;
  recordLine: string;
  nextFightLine: string;
  rewardLine: string;
  /** One line per earlier season's reward, newest first. */
  rewardLines: string[];
}

export interface RankedResultView {
  heading: string;
  deltaLine: string;
  /** "Promoted to Gold!", or null. */
  promotedLine: string | null;
  tierLine: string;
}

/** "Gold (Kingmaker)". */
export function rewardText(tier: Tier): string {
  return `${TIER_LABEL[tier]} (${REWARD_TITLE[tier]})`;
}

/** One line per season reward, newest first. */
export function rewardLines(rewards: readonly SeasonReward[]): string[] {
  return [...rewards].reverse().map((r) => `${seasonLabel(r.season)}: ${rewardText(r.tier)}`);
}

function tierLine(points: number): string {
  return `${TIER_LABEL[tierProgress(points).tier]} - ${points} ${POINTS_UNIT}`;
}

function recordLine(state: Readonly<LadderState>): string {
  if (!hasPlayed(state)) return NO_FIGHTS;
  const streak = state.streak > 1 ? `, ${state.streak} wins in a row` : '';
  return `Record: ${state.wins} W - ${state.losses} L${streak}`;
}

/** The ladder screen's lines for a season and its next fight. */
export function ladderView(state: Readonly<LadderState>, next: Readonly<RankedFight>): LadderView {
  const p = tierProgress(state.points);
  const toGo = p.span === null ? null : p.span - p.into;
  return {
    heading: `Ranked - ${seasonLabel(state.season)}`,
    tier: p.tier,
    tierLine: tierLine(state.points),
    progressLine: p.next && toGo !== null ? `${toGo} ${POINTS_UNIT} to ${TIER_LABEL[p.next]}` : TOP_TIER,
    progress: p.span === null ? 1 : p.into / p.span,
    recordLine: recordLine(state),
    nextFightLine: `Next: ${fighterById(next.opponentId).name} at ${ARENA_STYLES[next.arena].label} - CPU: ${next.difficulty.toUpperCase()}`,
    rewardLine: `Season reward: the title of your best tier. Best so far: ${rewardText(state.peak)}`,
    rewardLines: state.rewards.length ? rewardLines(state.rewards) : [NO_REWARDS],
  };
}

/** The result screen's lines after a fight. */
export function rankedResultView(change: Readonly<LadderChange>, won: boolean): RankedResultView {
  const bonus = won ? change.delta - WIN_POINTS : 0;
  const sign = change.delta >= 0 ? '+' : '';
  const bonusText = bonus > 0 ? ` (streak bonus +${bonus})` : '';
  return {
    heading: won ? 'RANKED WIN' : 'RANKED LOSS',
    deltaLine: `${sign}${change.delta} ${POINTS_UNIT}${bonusText}`,
    promotedLine: change.promoted ? `Promoted to ${TIER_LABEL[change.promoted]}!` : null,
    tierLine: tierLine(change.state.points),
  };
}
