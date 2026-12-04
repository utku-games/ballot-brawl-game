/**
 * Tests for the link failure rules: PeerJS error types map to the failure the screens explain, and timeouts map to
 * Unreachable. The connect deadline fires once with the stage's failure unless settled first, and reports a late settle.
 * A fake scheduler stands in for setTimeout, so no real timers run.
 */
import { describe, expect, it } from 'vitest';
import {
  CONNECT_TIMEOUT_MS, ConnectDeadline, ConnectStage, failureForConnectivity, failureOfPeerError, LinkFailure, timeoutFailure, type Scheduler,
} from './linkFailure';

/** A scheduler that records the pending callback and its delay; fire() runs it, as the timer would. */
function fakeScheduler(): { schedule: Scheduler; fire: () => void; delay: () => number | null; cancelled: () => boolean } {
  let pending: (() => void) | null = null;
  let delayMs: number | null = null;
  let cancelled = false;
  const schedule: Scheduler = (run, ms) => {
    pending = run;
    delayMs = ms;
    return () => {
      cancelled = true;
      pending = null;
    };
  };
  return { schedule, fire: () => pending?.(), delay: () => delayMs, cancelled: () => cancelled };
}

describe('failureOfPeerError', () => {
  it('maps the known PeerJS error types', () => {
    expect(failureOfPeerError('unavailable-id')).toBe(LinkFailure.CodeTaken);
    expect(failureOfPeerError('peer-unavailable')).toBe(LinkFailure.RoomNotFound);
    expect(failureOfPeerError('webrtc')).toBe(LinkFailure.Unreachable);
  });

  it('treats every other type as a network failure', () => {
    for (const type of ['network', 'server-error', 'socket-error', 'socket-closed', 'toString', '']) {
      expect(failureOfPeerError(type)).toBe(LinkFailure.Network);
    }
  });
});

describe('connect timeouts', () => {
  it('report Unreachable for every stage', () => {
    for (const stage of Object.values(ConnectStage)) expect(timeoutFailure(stage)).toBe(LinkFailure.Unreachable);
  });

  it('fire once with the stage failure after the stage limit', () => {
    const timer = fakeScheduler();
    const failures: LinkFailure[] = [];
    const deadline = new ConnectDeadline(ConnectStage.Channel, timer.schedule, (f) => failures.push(f));
    expect(timer.delay()).toBe(CONNECT_TIMEOUT_MS[ConnectStage.Channel]);
    timer.fire();
    timer.fire();
    expect(failures).toEqual([LinkFailure.Unreachable]);
    expect(deadline.settle()).toBe(false);
  });

  it('never fire once settled', () => {
    const timer = fakeScheduler();
    const failures: LinkFailure[] = [];
    const deadline = new ConnectDeadline(ConnectStage.Signalling, timer.schedule, (f) => failures.push(f));
    expect(timer.delay()).toBe(CONNECT_TIMEOUT_MS[ConnectStage.Signalling]);
    expect(deadline.settle()).toBe(true);
    expect(timer.cancelled()).toBe(true);
    expect(deadline.settle()).toBe(false);
    timer.fire();
    expect(failures).toEqual([]);
  });
});

describe('failureForConnectivity', () => {
  it('reports every failure as Offline when the device has no connection', () => {
    for (const failure of Object.values(LinkFailure)) expect(failureForConnectivity(failure, false)).toBe(LinkFailure.Offline);
  });

  it('keeps the failure when the device is online', () => {
    for (const failure of Object.values(LinkFailure)) expect(failureForConnectivity(failure, true)).toBe(failure);
  });
});
