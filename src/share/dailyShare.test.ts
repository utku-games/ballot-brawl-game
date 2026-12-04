/**
 * Tests for sharing a Daily Challenge result: the card's date, matchup and score, and the link it carries.
 * A won and a lost duel and a handicap match against two CPU fighters are described from the real roster names.
 * The daily link must round-trip through shareUrl and parseShareTarget and reject anything that is not a date.
 */
import { describe, expect, it } from 'vitest';
import { dailyChallenge } from '../daily/dailyChallenge';
import { dailyCard } from './shareCards';
import { parseShareTarget, shareUrl, ShareKind } from './shareLink';

const BASE = 'https://example.test/';
/** Thomas Edison against Larry the Cat. */
const DUEL = dailyChallenge('2026-12-04');
/** Erdogan against Oprah Winfrey and Taylor Swift. */
const HANDICAP = dailyChallenge('2028-02-29');

describe('daily share card', () => {
  it('shows the date, matchup and score of a win', () => {
    const card = dailyCard(DUEL, 1825, true);
    expect(card.headline).toBe('Daily Challenge 2026-12-04');
    expect(card.subtitle).toBe('Thomas Edison vs Larry the Cat - Won - 1825 points');
    expect(card.fighters).toEqual(['thomas-edison', 'larry']);
    expect(card.winnerIds).toEqual(['thomas-edison']);
    expect(card.text).toContain('1825 points as Thomas Edison against Larry the Cat');
    expect(card.text).toContain('2026-12-04');
    expect(card.target).toEqual({ kind: ShareKind.Daily, date: '2026-12-04' });
  });

  it('describes a lost handicap match', () => {
    const card = dailyCard(HANDICAP, 300, false);
    expect(card.subtitle).toMatch(/ vs .+ & .+ - Lost - 300 points$/);
    expect(card.fighters).toEqual([HANDICAP.playerId, ...HANDICAP.opponentIds]);
    expect(card.winnerIds).toEqual([]);
  });
});

describe('daily share link', () => {
  it('round-trips a daily link', () => {
    const url = shareUrl(BASE, { kind: ShareKind.Daily, date: '2026-12-04' });
    expect(url).toBe('https://example.test/?daily=2026-12-04');
    expect(parseShareTarget(new URL(url).search)).toEqual({ kind: ShareKind.Daily, date: '2026-12-04' });
  });

  it('rejects a daily link without a real date', () => {
    for (const bad of ['?daily=', '?daily=today', '?daily=2026-02-30']) expect(parseShareTarget(bad), bad).toBeNull();
  });
});
