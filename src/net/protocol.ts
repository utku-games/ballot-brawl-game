/**
 * The online protocol: every message the host and its guests exchange, and parseMessage, which checks an incoming value.
 * Lobby messages carry seats, the room roster, fighter picks, presence, the host's mode, arena and items choice and the
 * start of a match; during a match guests send control frames and the host sends match states, and all sides ping.
 * Parsing rejects unknown kinds, wrong field types, unknown fighters or arenas and other protocol versions with NetProtocolError.
 */
import { NetProtocolError } from '../core/errors';
import { MAX_TEAM_SIZE, MAX_TEAMS, MIN_TEAMS } from '../fight/fightConstants';
import type { MatchState } from '../fight/fightTypes';
import type { ControlFrame } from '../input/controlFrame';
import { ROSTER } from '../roster/roster';
import { TOKEN_PATTERN } from './rejoinBook';
import { ArenaKind } from '../view/arenaKinds';

/**
 * Bumped whenever a message or the match state changes shape; all sides must match.
 * 6: signature specials and their cooldown. 7: rooms for up to four players (seats, roster, mode, group starts).
 * 8: rejoin tickets, so a guest that dropped mid-match can take its fighter back.
 */
export const PROTOCOL_VERSION = 8;

/** Most guests in one room besides the host. */
export const MAX_GUESTS = 3;
/** The host's seat in every room; guests get the following numbers in join order, never reused within a room. */
export const HOST_SEAT = 0;

export enum MsgKind {
  Hello = 'hello',
  Pick = 'pick',
  Settings = 'settings',
  /** Host: start offer for a 1v1 duel. */
  Start = 'start',
  Input = 'input',
  State = 'state',
  Leave = 'leave',
  /** Keep-alive, sent once a second. */
  Ping = 'ping',
  /** Whether the sender is on the lobby screen (not choosing a fighter or on a result), so the host only starts when all are. */
  Here = 'here',
  /** The sender's page was hidden (app switched, tab in background) or came back. */
  Away = 'away',
  /** A guest's answer to every start offer: accepted from the lobby screen, or declined while choosing a fighter. */
  Ready = 'ready',
  /** Host: the seat the guest holds in this room. */
  Welcome = 'welcome',
  /** Host: everyone in the room in join order, with their picks and presence. */
  Roster = 'roster',
  /** Host: the room's mode and, for a Party, its number of sides. */
  Mode = 'mode',
  /** Host: start offer for a 2v2 or Party match. */
  StartGroup = 'start-group',
  /** Host: the last start offer is withdrawn because another guest declined it or dropped out. */
  Cancel = 'cancel',
  /** Host: the room has no free seat (or a fight is under way); the guest is turned away. */
  Full = 'full',
  /** Host: the guest's secret for taking its seat back if its link drops during this match. */
  Ticket = 'ticket',
  /** Guest: right after Hello on a new link, asks for its dropped seat back with its ticket. */
  Rejoin = 'rejoin',
  /** Host: the match still running, sent to a guest that rejoined so it can show the fight again. */
  Resume = 'resume',
}

/** What the host's room plays: a 1v1 duel, two teams of two, or a Party free-for-all of three or four sides. */
export enum OnlineMode {
  Duel = 'duel',
  Teams = 'teams',
  Party = 'party',
}

/** Everything both sides need to build the same 1v1 duel. */
export interface StartInfo {
  hostFighter: string;
  guestFighter: string;
  arena: ArenaKind;
  extras: boolean;
  seed: number;
}

/** One slot of a group match: its fighter and the seat of the human playing it, or null for a CPU fighter. */
export interface LineupSlot {
  fighterId: string;
  seat: number | null;
}

/** Everything every page needs to build the same group match: the sides with their slots, arena, items and seed. */
export interface Lineup {
  teams: LineupSlot[][];
  arena: ArenaKind;
  extras: boolean;
  seed: number;
}

/** One person in the room: their seat, their pick (null while unchosen) and whether they are on the lobby screen. */
export interface RosterMember {
  seat: number;
  fighterId: string | null;
  here: boolean;
}

export type NetMessage =
  | { kind: MsgKind.Hello; version: number }
  | { kind: MsgKind.Pick; fighterId: string }
  | { kind: MsgKind.Settings; arena: ArenaKind; extras: boolean }
  | ({ kind: MsgKind.Start } & StartInfo)
  | { kind: MsgKind.Input; frame: ControlFrame }
  | { kind: MsgKind.State; state: MatchState }
  | { kind: MsgKind.Leave }
  | { kind: MsgKind.Ping }
  | { kind: MsgKind.Here; inLobby: boolean }
  | { kind: MsgKind.Away; away: boolean }
  | { kind: MsgKind.Ready; accepted: boolean }
  | { kind: MsgKind.Welcome; seat: number }
  | { kind: MsgKind.Roster; members: RosterMember[] }
  | { kind: MsgKind.Mode; mode: OnlineMode; sides: number }
  | ({ kind: MsgKind.StartGroup } & Lineup)
  | { kind: MsgKind.Cancel }
  | { kind: MsgKind.Full }
  | { kind: MsgKind.Ticket; token: string }
  | { kind: MsgKind.Rejoin; seat: number; token: string }
  | ({ kind: MsgKind.Resume } & Lineup);

type Fields = Record<string, unknown>;

const FRAME_NUMBERS = ['moveX', 'moveY'] as const;
const FRAME_FLAGS = ['punch', 'kick', 'special', 'taunt', 'swap', 'pause', 'defend'] as const;
const ARENAS: ReadonlySet<string> = new Set(Object.values(ArenaKind));
const MODES: ReadonlySet<string> = new Set(Object.values(OnlineMode));
/** Everyone a room can hold: the host and its guests. */
const MAX_MEMBERS = 1 + MAX_GUESTS;

function fail(why: string): never {
  throw new NetProtocolError(`Bad message: ${why}`);
}

function fighter(v: unknown): string {
  if (typeof v !== 'string' || !ROSTER.some((f) => f.id === v)) fail('unknown fighter');
  return v;
}

function arena(v: unknown): ArenaKind {
  if (typeof v !== 'string' || !ARENAS.has(v)) fail('unknown arena');
  return v as ArenaKind;
}

function flag(v: unknown): boolean {
  if (typeof v !== 'boolean') fail('expected a boolean');
  return v;
}

function finite(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail('expected a number');
  return v;
}

/** A seat number: a non-negative safe integer. */
function seat(v: unknown): number {
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) fail('bad seat');
  return v;
}

/** A list of between min and max entries. */
function list(v: unknown, min: number, max: number): unknown[] {
  if (!Array.isArray(v) || v.length < min || v.length > max) fail('bad list');
  return v;
}

function object(v: unknown): Fields {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) fail('expected an object');
  return v as Fields;
}

function frame(v: unknown): ControlFrame {
  if (typeof v !== 'object' || v === null) fail('missing frame');
  const f = v as Fields;
  const out = {} as Record<string, number | boolean>;
  for (const k of FRAME_NUMBERS) out[k] = Math.max(-1, Math.min(1, finite(f[k])));
  for (const k of FRAME_FLAGS) out[k] = flag(f[k]);
  return out as unknown as ControlFrame;
}

function state(v: unknown): MatchState {
  const s = v as Fields | null;
  if (typeof s !== 'object' || s === null || !Array.isArray(s.fighters) || !Array.isArray(s.events)) fail('bad state');
  finite(s.tick);
  return s as unknown as MatchState;
}

function parseStart(m: Fields): NetMessage {
  return {
    kind: MsgKind.Start,
    hostFighter: fighter(m.hostFighter),
    guestFighter: fighter(m.guestFighter),
    arena: arena(m.arena),
    extras: flag(m.extras),
    seed: finite(m.seed),
  };
}

function lineupSlot(v: unknown): LineupSlot {
  const s = object(v);
  return { fighterId: fighter(s.fighterId), seat: s.seat === null ? null : seat(s.seat) };
}

function parseLineup(m: Fields): Lineup {
  const teams = list(m.teams, MIN_TEAMS, MAX_TEAMS).map((t) => list(t, 1, MAX_TEAM_SIZE).map(lineupSlot));
  return { teams, arena: arena(m.arena), extras: flag(m.extras), seed: finite(m.seed) };
}

function token(v: unknown): string {
  if (typeof v !== 'string' || !TOKEN_PATTERN.test(v)) fail('bad rejoin token');
  return v;
}

function rosterMember(v: unknown): RosterMember {
  const r = object(v);
  return { seat: seat(r.seat), fighterId: r.fighterId === null ? null : fighter(r.fighterId), here: flag(r.here) };
}

function parseMode(m: Fields): NetMessage {
  if (typeof m.mode !== 'string' || !MODES.has(m.mode)) fail('unknown mode');
  const sides = finite(m.sides);
  if (!Number.isInteger(sides) || sides < MIN_TEAMS || sides > MAX_TEAMS) fail('bad number of sides');
  return { kind: MsgKind.Mode, mode: m.mode as OnlineMode, sides };
}

function parseHello(m: Fields): NetMessage {
  const version = finite(m.version);
  if (version !== PROTOCOL_VERSION) fail('other game version');
  return { kind: MsgKind.Hello, version };
}

/** Checks an incoming value and returns it as a typed message; throws NetProtocolError when it is not one. */
export function parseMessage(data: unknown): NetMessage {
  if (typeof data !== 'object' || data === null) fail('not an object');
  const m = data as Fields;
  switch (m.kind) {
    case MsgKind.Hello: return parseHello(m);
    case MsgKind.Pick: return { kind: MsgKind.Pick, fighterId: fighter(m.fighterId) };
    case MsgKind.Settings: return { kind: MsgKind.Settings, arena: arena(m.arena), extras: flag(m.extras) };
    case MsgKind.Start: return parseStart(m);
    case MsgKind.Input: return { kind: MsgKind.Input, frame: frame(m.frame) };
    case MsgKind.State: return { kind: MsgKind.State, state: state(m.state) };
    case MsgKind.Leave: return { kind: MsgKind.Leave };
    case MsgKind.Ping: return { kind: MsgKind.Ping };
    case MsgKind.Here: return { kind: MsgKind.Here, inLobby: flag(m.inLobby) };
    case MsgKind.Away: return { kind: MsgKind.Away, away: flag(m.away) };
    case MsgKind.Ready: return { kind: MsgKind.Ready, accepted: flag(m.accepted) };
    case MsgKind.Welcome: return { kind: MsgKind.Welcome, seat: seat(m.seat) };
    case MsgKind.Roster: return { kind: MsgKind.Roster, members: list(m.members, 1, MAX_MEMBERS).map(rosterMember) };
    case MsgKind.Mode: return parseMode(m);
    case MsgKind.StartGroup: return { kind: MsgKind.StartGroup, ...parseLineup(m) };
    case MsgKind.Cancel: return { kind: MsgKind.Cancel };
    case MsgKind.Full: return { kind: MsgKind.Full };
    case MsgKind.Ticket: return { kind: MsgKind.Ticket, token: token(m.token) };
    case MsgKind.Rejoin: return { kind: MsgKind.Rejoin, seat: seat(m.seat), token: token(m.token) };
    case MsgKind.Resume: return { kind: MsgKind.Resume, ...parseLineup(m) };
    default: return fail('unknown kind');
  }
}
