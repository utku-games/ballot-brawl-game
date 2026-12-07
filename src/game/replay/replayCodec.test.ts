/**
 * Tests for the replay link codec: round trips, URL safety, and rejection of every kind of bad link with a ReplayError.
 * Bad links cover damaged characters, truncation, flipped bytes, another format version, unknown fighters, arenas and
 * twists, impossible run lengths, trailing bytes and over-long text.
 * A fuzz pass checks that random damage and random sealed payloads never escape as anything but a ReplayError.
 */
import { createRng } from '@utku/engine';
import { describe, expect, it } from 'vitest';
import { ReplayError, ReplayFailure } from '../../core/errors';
import { EMPTY_FRAME, PlayerId } from '../../input/controlFrame';
import { Twist } from '../../rivalry/rivalryTypes';
import { ArenaKind } from '../../view/arenaKinds';
import { ByteWriter, fromBase64Url, toBase64Url } from './byteCodec';
import { writePlan } from './planCodec';
import { decodeReplay, encodeReplay, MAX_REPLAY_CHARS } from './replayCodec';
import { planOf } from './replayTestKit';
import { REPLAY_FORMAT_VERSION, type ReplayLog } from './replayTypes';
import { controlOf, CPU_CONTROL } from './slotControl';

const FUZZ_ROUNDS = 400;
const URL_SAFE = /^[A-Za-z0-9_-]+$/;

function sampleLog(): ReplayLog {
  const plan = { ...planOf([[PlayerId.One, null], [PlayerId.Two, null]], 4242, ArenaKind.Rooftop, Twist.Turbo), banner: null };
  const punch = controlOf({ ...EMPTY_FRAME, moveX: 0.5, moveY: -1, punch: true });
  const walk = controlOf({ ...EMPTY_FRAME, moveX: 1 });
  return {
    plan,
    ticks: 10,
    finalHash: 0xdeadbeef,
    slots: [
      [{ control: walk, length: 4 }, { control: punch, length: 1 }, { control: walk, length: 5 }],
      [{ control: CPU_CONTROL, length: 10 }],
      [{ control: punch, length: 10 }],
      [{ control: CPU_CONTROL, length: 6 }, { control: walk, length: 4 }],
    ],
  };
}

function failureOf(text: string): ReplayFailure | null {
  try {
    decodeReplay(text);
    return null;
  } catch (e) {
    if (e instanceof ReplayError) return e.failure;
    throw e;
  }
}

/** A sealed payload whose body is written by write. */
function sealedText(write: (w: ByteWriter) => void): string {
  const w = new ByteWriter();
  write(w);
  return toBase64Url(w.sealed());
}

/** The sample log's payload with its header written by header and its slots as recorded. */
function withHeader(header: (w: ByteWriter, log: ReplayLog) => void): string {
  const log = sampleLog();
  return sealedText((w) => {
    header(w, log);
    for (const runs of log.slots) {
      const palette = [...new Set(runs.map((r) => r.control))];
      w.varint(palette.length);
      for (const c of palette) w.varint(c);
      w.varint(runs.length);
      for (const r of runs) w.varint(r.length * palette.length + palette.indexOf(r.control));
    }
  });
}

function standardHeader(w: ByteWriter, log: ReplayLog): void {
  w.varint(REPLAY_FORMAT_VERSION);
  writePlan(w, log.plan);
  w.varint(log.ticks);
  w.varint(log.finalHash);
}

describe('replay codec', () => {
  it('round-trips a log through URL-safe text', () => {
    const text = encodeReplay(sampleLog());
    expect(text).toMatch(URL_SAFE);
    expect(decodeReplay(text)).toEqual(sampleLog());
  });

  it('round-trips fractional seeds, CPU levels and damage scales exactly', () => {
    const log = sampleLog();
    const plan = { ...log.plan, seed: 0.123456789, teams: log.plan.teams.map((t) => t.map((s) => ({ ...s, cpuLevel: 1 / 3, damageScale: 1.25, boss: true }))) };
    expect(decodeReplay(encodeReplay({ ...log, plan })).plan).toEqual(plan);
  });

  it('matches the hand-written layout', () => {
    expect(withHeader(standardHeader)).toBe(encodeReplay(sampleLog()));
  });

  it('rejects damaged text as corrupt', () => {
    const text = encodeReplay(sampleLog());
    const flipped = `${text.slice(0, 20)}${text[20] === 'A' ? 'B' : 'A'}${text.slice(21)}`;
    expect(failureOf(flipped)).toBe(ReplayFailure.Corrupt);
    expect(failureOf(`${text.slice(0, 10)}!${text.slice(11)}`)).toBe(ReplayFailure.Corrupt);
    expect(failureOf(`${text} `)).toBe(ReplayFailure.Corrupt);
    expect(failureOf('')).toBe(ReplayFailure.Corrupt);
    expect(failureOf('A')).toBe(ReplayFailure.Corrupt);
  });

  it('rejects truncated text as corrupt at every length', () => {
    const text = encodeReplay(sampleLog());
    for (let n = 0; n < text.length; n += 1) expect(failureOf(text.slice(0, n))).toBe(ReplayFailure.Corrupt);
  });

  it('rejects links from before press buffering (format 1) as incompatible', () => {
    expect(REPLAY_FORMAT_VERSION).toBe(2);
    const old = withHeader((w, log) => {
      w.varint(1);
      writePlan(w, log.plan);
      w.varint(log.ticks);
      w.varint(log.finalHash);
    });
    expect(failureOf(old)).toBe(ReplayFailure.Incompatible);
  });

  it('rejects another format version as incompatible', () => {
    const next = withHeader((w, log) => {
      w.varint(REPLAY_FORMAT_VERSION + 1);
      writePlan(w, log.plan);
      w.varint(log.ticks);
      w.varint(log.finalHash);
    });
    expect(failureOf(next)).toBe(ReplayFailure.Incompatible);
  });

  it('rejects unknown fighters, arenas and twists as incompatible', () => {
    const log = sampleLog();
    const teams = log.plan.teams.map((t) => t.map((s) => ({ ...s, fighterId: 'nobody' })));
    expect(failureOf(encodeReplay({ ...log, plan: { ...log.plan, teams } }))).toBe(ReplayFailure.Incompatible);
    expect(failureOf(encodeReplay({ ...log, plan: { ...log.plan, arena: 'moon' as ArenaKind } }))).toBe(ReplayFailure.Incompatible);
    expect(failureOf(encodeReplay({ ...log, plan: { ...log.plan, twist: 'gravity' as Twist } }))).toBe(ReplayFailure.Incompatible);
  });

  it('rejects impossible content as corrupt', () => {
    const log = sampleLog();
    expect(failureOf(encodeReplay({ ...log, ticks: log.ticks + 1 }))).toBe(ReplayFailure.Corrupt);
    expect(failureOf(encodeReplay({ ...log, ticks: log.ticks - 1 }))).toBe(ReplayFailure.Corrupt);
    expect(failureOf(encodeReplay({ ...log, slots: log.slots.slice(1) }))).toBe(ReplayFailure.Corrupt);
    const tooMany = log.plan.teams.map((t) => [...t, ...t, ...t]);
    expect(failureOf(encodeReplay({ ...log, plan: { ...log.plan, teams: tooMany } }))).toBe(ReplayFailure.Corrupt);
    const badLevel = log.plan.teams.map((t) => t.map((s) => ({ ...s, cpuLevel: Number.NaN })));
    expect(failureOf(encodeReplay({ ...log, plan: { ...log.plan, teams: badLevel } }))).toBe(ReplayFailure.Corrupt);
    expect(failureOf(withHeader((w, l) => {
      standardHeader(w, l);
      w.varint(1);
    }))).toBe(ReplayFailure.Corrupt);
  });

  it('rejects trailing bytes as corrupt', () => {
    const log = sampleLog();
    const text = sealedText((w) => {
      standardHeader(w, log);
      for (const runs of log.slots) {
        w.varint(1);
        w.varint(runs[0].control);
        w.varint(1);
        w.varint(log.ticks);
      }
      w.varint(0);
    });
    expect(failureOf(text)).toBe(ReplayFailure.Corrupt);
  });

  it('rejects text longer than the budget as too long', () => {
    expect(failureOf('A'.repeat(MAX_REPLAY_CHARS + 1))).toBe(ReplayFailure.TooLong);
  });

  it('turns random damage into ReplayError only', () => {
    const rng = createRng(99);
    const bytes = fromBase64Url(encodeReplay(sampleLog()));
    for (let i = 0; i < FUZZ_ROUNDS; i += 1) {
      const damaged = bytes.slice(0, 1 + Math.floor(rng() * bytes.length));
      damaged[Math.floor(rng() * damaged.length)] ^= 1 + Math.floor(rng() * 255);
      expect(failureOf(toBase64Url(damaged))).not.toBeNull();
    }
  });

  it('turns random sealed payloads into ReplayError or a valid log', () => {
    const rng = createRng(7);
    for (let i = 0; i < FUZZ_ROUNDS; i += 1) {
      const text = sealedText((w) => {
        w.varint(REPLAY_FORMAT_VERSION);
        const length = Math.floor(rng() * 60);
        for (let b = 0; b < length; b += 1) w.varint(Math.floor(rng() * 300));
      });
      expect(() => failureOf(text)).not.toThrow();
    }
  });
});
