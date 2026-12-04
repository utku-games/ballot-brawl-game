/**
 * Tests for the online lobby view: members appear on their slots in join order with You, Host and Guest labels, and
 * free slots show as Random CPU fighters.
 * The host sees every mode, with those that cannot seat the room disabled, and a reason while it cannot start.
 * Guests see no mode buttons and the mode in words.
 */
import { describe, expect, it } from 'vitest';
import { HOST_SEAT, OnlineMode } from '../net/protocol';
import { lobbyView, modeLabel, waitingReason } from './onlineLobbyView';
import { newRoom, seatGuest, setHere, setMode, setPick, type RoomState } from './onlineRoom';

function teamsRoom(): RoomState {
  let room = setMode(newRoom(), OnlineMode.Teams, 2) as RoomState;
  room = seatGuest(seatGuest(room, 1) as RoomState, 2) as RoomState;
  return setPick(setPick(room, HOST_SEAT, 'goat'), 1, 'pig');
}

describe('online lobby view', () => {
  it('shows members on their slots and CPU fighters on the free ones', () => {
    const view = lobbyView(teamsRoom(), 2, false, 'ABCDE');
    expect(view.sides.map((s) => s.map((e) => e.label))).toEqual([['Host', 'You'], ['Guest 1', 'CPU']]);
    expect(view.sides[0][0].fighterId).toBe('goat');
    expect(view.sides[1][1]).toEqual({ label: 'CPU', fighterId: null, human: false, here: true });
    expect([view.mine, view.code, view.modes, view.waiting, view.modeLabel]).toEqual([null, 'ABCDE', [], null, '2v2']);
  });

  it('offers the host every mode and disables those too small for the room', () => {
    const view = lobbyView(teamsRoom(), HOST_SEAT, true, null);
    const allowed = Object.fromEntries(view.modes.map((m) => [m.label, m.allowed]));
    expect(allowed).toEqual({ '1v1': false, '2v2': true, 'Party of 3': true, 'Party of 4': true });
    expect(view.modes.find((m) => m.on)?.mode).toBe(OnlineMode.Teams);
    expect(view.mine).toBe('goat');
    expect(view.canStart).toBe(false);
  });

  it('says why the host cannot start yet', () => {
    expect(waitingReason(newRoom())).toMatch(/join/);
    expect(waitingReason(teamsRoom())).toMatch(/choose/);
    const picked = setPick(teamsRoom(), 2, 'bull');
    expect(waitingReason(setHere(picked, 1, false))).toMatch(/back/);
    expect(waitingReason(picked)).toBeNull();
  });

  it('names the modes', () => {
    expect([modeLabel(OnlineMode.Duel, 2), modeLabel(OnlineMode.Teams, 2), modeLabel(OnlineMode.Party, 3)]).toEqual(['1v1', '2v2', 'Party of 3']);
  });
});
