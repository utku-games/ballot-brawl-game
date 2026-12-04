/**
 * Builds what the online lobby shows from the room state: every side's slots with who plays them, the host's mode
 * buttons (those that cannot seat everyone are disabled), whether the host can start and, if not, why.
 * People take slots in join order as the room rules say; a slot nobody holds shows as a Random CPU fighter.
 * Pure, so labels and the start rule are tested without a page.
 */
import { HOST_SEAT, OnlineMode, type RosterMember } from '../net/protocol';
import type { LobbyEntry, LobbyView, ModeChoice } from '../ui/screens/onlineScreens';
import { PARTY_MAX_SIDES, PARTY_MIN_SIDES } from './brawlConfig';
import { canStart, MIN_MEMBERS, roomConfig, seatOrder, setMode, TWO_SIDES, type RoomState } from './onlineRoom';

const YOU_LABEL = 'You';
const HOST_LABEL = 'Host';
const GUEST_LABEL = 'Guest';
const CPU_LABEL = 'CPU';
const WAIT_JOIN = 'Waiting for players to join with the room code...';
const WAIT_PICK = 'Waiting for everyone to choose a fighter...';
const WAIT_BACK = 'Waiting for everyone to come back to the lobby...';

/** The words for a mode and side count, on the host's buttons and in the guests' summary. */
export function modeLabel(mode: OnlineMode, sides: number): string {
  if (mode === OnlineMode.Teams) return '2v2';
  if (mode === OnlineMode.Party) return `Party of ${sides}`;
  return '1v1';
}

/** Every mode the host can choose, in button order. */
function allModes(): { mode: OnlineMode; sides: number }[] {
  const out = [{ mode: OnlineMode.Duel, sides: TWO_SIDES }, { mode: OnlineMode.Teams, sides: TWO_SIDES }];
  for (let n = PARTY_MIN_SIDES; n <= PARTY_MAX_SIDES; n += 1) out.push({ mode: OnlineMode.Party, sides: n });
  return out;
}

function modeChoices(room: Readonly<RoomState>): ModeChoice[] {
  return allModes().map(({ mode, sides }) => ({
    label: modeLabel(mode, sides),
    mode,
    sides,
    on: room.mode === mode && room.sides === sides,
    allowed: setMode(room, mode, sides) !== null,
  }));
}

function labelOf(member: Readonly<RosterMember>, position: number, mySeat: number | null): string {
  if (member.seat === mySeat) return YOU_LABEL;
  if (member.seat === HOST_SEAT) return HOST_LABEL;
  return `${GUEST_LABEL} ${position}`;
}

/** Each side's slots: members in join order on their slots, CPU fighters on the rest. */
export function lobbySides(room: Readonly<RoomState>, mySeat: number | null): LobbyEntry[][] {
  const teams = roomConfig(room).teams;
  const sides: LobbyEntry[][] = teams.map((t) => t.map(() => ({ label: CPU_LABEL, fighterId: null, human: false, here: true })));
  const order = seatOrder(teams.map((t) => t.length));
  room.members.forEach((m, position) => {
    const at = order[position];
    if (at) sides[at.team][at.index] = { label: labelOf(m, position, mySeat), fighterId: m.fighterId, human: true, here: m.here };
  });
  return sides;
}

/** Why the host cannot start yet, or null when it can. */
export function waitingReason(room: Readonly<RoomState>): string | null {
  if (canStart(room)) return null;
  if (room.members.length < MIN_MEMBERS) return WAIT_JOIN;
  if (room.members.some((m) => m.fighterId === null)) return WAIT_PICK;
  return WAIT_BACK;
}

/** Everything the lobby screen shows on the page holding mySeat. */
export function lobbyView(room: Readonly<RoomState>, mySeat: number | null, host: boolean, code: string | null): LobbyView {
  return {
    host,
    code,
    mine: room.members.find((m) => m.seat === mySeat)?.fighterId ?? null,
    sides: lobbySides(room, mySeat),
    modeLabel: modeLabel(room.mode, room.sides),
    modes: host ? modeChoices(room) : [],
    canStart: canStart(room),
    waiting: host ? waitingReason(room) : null,
    arena: room.arena,
    extras: room.extras,
  };
}
