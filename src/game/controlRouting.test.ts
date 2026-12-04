/**
 * Tests for routing controls to fighters: local players drive their assigned slots and online guests' frames drive
 * theirs, while every other slot is left to the CPU.
 * Online, only Player 1 is local, so a second keyboard player can never steer a guest's fighter.
 * The drop rule is checked on a simulated room: a guest that leaves mid-match loses its frames and its fighter gets a CPU level.
 */
import { createRng } from '@utku/engine';
import { describe, expect, it } from 'vitest';
import { EMPTY_FRAME, PlayerId, type ControlFrame } from '../input/controlFrame';
import { HOST_SEAT, OnlineMode } from '../net/protocol';
import { RemoteInputs } from '../net/remoteInputs';
import { framesBySlot } from './controlAssignment';
import { cpuLevels } from './matchPlan';
import { lineupPlan, ONLINE_CPU_LEVEL, seatSlots } from './onlinePlan';
import { DropEffect, dropEffect, newRoom, roomLineup, seatGuest, setMode, setPick, type RoomState } from './onlineRoom';

const P1_FRAME: ControlFrame = { ...EMPTY_FRAME, punch: true };
const P2_FRAME: ControlFrame = { ...EMPTY_FRAME, kick: true };
const FRAMES: Readonly<Record<PlayerId, ControlFrame>> = { [PlayerId.One]: P1_FRAME, [PlayerId.Two]: P2_FRAME };
const SEED = 4;

describe('frames by slot', () => {
  it('gives local players their assigned slots', () => {
    const assignment = new Map([[PlayerId.One, 't0s0'], [PlayerId.Two, 't1s0']]);
    const out = framesBySlot(assignment, FRAMES, [PlayerId.One, PlayerId.Two], new Map());
    expect([...out]).toEqual([['t0s0', P1_FRAME], ['t1s0', P2_FRAME]]);
  });

  it('online, takes only Player 1 locally and every guest from its remote frames', () => {
    const assignment = new Map([[PlayerId.One, 't0s0'], [PlayerId.Two, 't1s0']]);
    const guestFrame = { ...EMPTY_FRAME, moveX: 1 };
    const out = framesBySlot(assignment, FRAMES, [PlayerId.One], new Map([['t0s1', guestFrame]]));
    expect([...out]).toEqual([['t0s0', P1_FRAME], ['t0s1', guestFrame]]);
  });
});

describe('guest drop on a simulated room', () => {
  it('hands the dropped guest fighter to the CPU and keeps the others playing', () => {
    let room: RoomState = setMode(newRoom(), OnlineMode.Teams, 2) as RoomState;
    for (const seat of [1, 2, 3]) room = seatGuest(room, seat) as RoomState;
    ['goat', 'pig', 'bull', 'beyonce'].forEach((id, i) => { room = setPick(room, room.members[i].seat, id); });
    const lineup = roomLineup(room, createRng(SEED));
    const plan = lineupPlan(lineup, HOST_SEAT);
    const guests = new Map([...seatSlots(lineup)].filter(([seat]) => seat !== HOST_SEAT));
    const remote = new RemoteInputs(guests);
    expect(dropEffect(room.mode, true)).toBe(DropEffect.CpuTakesOver);
    remote.drop(2);
    const out = framesBySlot(new Map([[PlayerId.One, 't0s0']]), FRAMES, [PlayerId.One], remote.take());
    expect([...out.keys()].sort()).toEqual(['t0s0', 't1s0', 't1s1']);
    expect(cpuLevels(plan).get('t0s1')).toBe(ONLINE_CPU_LEVEL);
  });
});
