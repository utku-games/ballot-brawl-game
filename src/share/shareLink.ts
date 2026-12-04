/**
 * Share links as pure data: a link opens one rivalry's side picker, a one-on-one Brawl, an online room, the Daily Challenge or a replay.
 * shareUrl writes the target into a query string on the game's address, and parseShareTarget reads it back.
 * Parsing accepts only known rivalries, two different non-boss fighters, valid room codes and calendar dates, and passes
 * replay text through for the replay decoder to judge, so a damaged replay link gets an explanation; anything else opens the title.
 */
import { isDateKey } from '../daily/dailyChallenge';
import { RIVALRIES } from '../rivalry/rivalries';
import { normalizeRoomCode } from '../net/roomCode';
import { ROSTER } from '../roster/roster';

export enum ShareKind {
  Rivalry = 'rivalry',
  Duel = 'duel',
  Join = 'join',
  Daily = 'daily',
  Replay = 'replay',
}

/**
 * What a shared link opens: a rivalry by id, a duel of two fighter ids (left is Player 1), a room code, or the Daily
 * Challenge (the date is the sharer's; the game always opens today's challenge), or a replay's encoded text.
 */
export type ShareTarget =
  | { kind: ShareKind.Rivalry; rivalryId: string }
  | { kind: ShareKind.Duel; left: string; right: string }
  | { kind: ShareKind.Join; code: string }
  | { kind: ShareKind.Daily; date: string }
  | { kind: ShareKind.Replay; data: string };

/** Query parameter names and the separator between the two duel fighters. */
export const RIVALRY_PARAM = 'rivalry';
export const DUEL_PARAM = 'duel';
export const DUEL_SEPARATOR = '~';
export const JOIN_PARAM = 'join';
export const DAILY_PARAM = 'daily';
export const REPLAY_PARAM = 'replay';

function isRivalry(id: string): boolean {
  return RIVALRIES.some((r) => r.id === id);
}

function isDuelFighter(id: string): boolean {
  return ROSTER.some((f) => f.id === id && !f.boss);
}

function queryPair(target: Readonly<ShareTarget>): [string, string] {
  switch (target.kind) {
    case ShareKind.Rivalry: return [RIVALRY_PARAM, target.rivalryId];
    case ShareKind.Join: return [JOIN_PARAM, target.code];
    case ShareKind.Daily: return [DAILY_PARAM, target.date];
    case ShareKind.Replay: return [REPLAY_PARAM, target.data];
    case ShareKind.Duel: return [DUEL_PARAM, `${target.left}${DUEL_SEPARATOR}${target.right}`];
  }
}

/** The address that opens target, built on base (the game's origin and path, without a query). */
export function shareUrl(base: string, target: Readonly<ShareTarget>): string {
  const [name, value] = queryPair(target);
  return `${base}?${name}=${encodeURIComponent(value)}`;
}

/** Reads a share target from a query string such as location.search; null when there is none or it is invalid. */
export function parseShareTarget(search: string): ShareTarget | null {
  const params = new URLSearchParams(search);
  const rivalryId = params.get(RIVALRY_PARAM);
  if (rivalryId !== null) return isRivalry(rivalryId) ? { kind: ShareKind.Rivalry, rivalryId } : null;
  const join = params.get(JOIN_PARAM);
  if (join !== null) {
    const code = normalizeRoomCode(join);
    return code ? { kind: ShareKind.Join, code } : null;
  }
  const daily = params.get(DAILY_PARAM);
  if (daily !== null) return isDateKey(daily) ? { kind: ShareKind.Daily, date: daily } : null;
  const replay = params.get(REPLAY_PARAM);
  if (replay !== null) return { kind: ShareKind.Replay, data: replay };
  const duel = params.get(DUEL_PARAM);
  if (duel === null) return null;
  const parts = duel.split(DUEL_SEPARATOR);
  if (parts.length !== 2) return null;
  const [left, right] = parts;
  if (left === right || !isDuelFighter(left) || !isDuelFighter(right)) return null;
  return { kind: ShareKind.Duel, left, right };
}
