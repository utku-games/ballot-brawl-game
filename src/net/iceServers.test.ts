/**
 * Tests for the ICE server parser: the plain list and JSON forms, TURN relays with credentials, and every rejection.
 * Only stun:, turn: and turns: URLs pass, relays need a username and credential, and malformed JSON is a domain error.
 * Error messages are checked to never contain a credential.
 */
import { describe, expect, it } from 'vitest';
import { NetConfigError } from '../core/errors';
import { checkIceUrl, isRelayUrl, parseIceServers, parseTurnServer } from './iceServers';

const STUN_A = 'stun:stun.example.org:3478';
const STUN_B = 'stun:stun2.example.org:19302';
const TURN = 'turn:relay.example.org:3478';
const TURNS = 'turns:relay.example.org:5349';
const USER = 'player';
const SECRET = 'hunter2-secret';

describe('ICE URLs', () => {
  it('accepts stun, turn and turns in any case', () => {
    for (const url of [STUN_A, TURN, TURNS, 'STUN:stun.example.org']) expect(checkIceUrl(url)).toBe(url);
    expect(isRelayUrl(TURN)).toBe(true);
    expect(isRelayUrl(TURNS)).toBe(true);
    expect(isRelayUrl(STUN_A)).toBe(false);
  });

  it('rejects other schemes, bare hosts and empty addresses', () => {
    for (const url of ['http://relay.example.org', 'stuns:x', 'relay.example.org', 'turn:', 'stun: x', '']) {
      expect(() => checkIceUrl(url)).toThrow(NetConfigError);
    }
  });
});

describe('parseIceServers', () => {
  it('parses a single STUN URL', () => {
    expect(parseIceServers(STUN_A)).toEqual([{ urls: [STUN_A] }]);
  });

  it('parses a comma or space separated list', () => {
    expect(parseIceServers(`${STUN_A}, ${STUN_B}`)).toEqual([{ urls: [STUN_A] }, { urls: [STUN_B] }]);
    expect(parseIceServers(`${STUN_A} ${STUN_B}`)).toHaveLength(2);
  });

  it('parses JSON with several servers and a TURN relay', () => {
    const raw = JSON.stringify([
      { urls: STUN_A },
      { urls: [TURN, TURNS], username: USER, credential: SECRET },
    ]);
    expect(parseIceServers(raw)).toEqual([
      { urls: [STUN_A] },
      { urls: [TURN, TURNS], username: USER, credential: SECRET },
    ]);
  });

  it('rejects malformed JSON', () => {
    for (const raw of ['[{"urls": ', '[1, 2', '[}']) expect(() => parseIceServers(raw)).toThrow(NetConfigError);
  });

  it('rejects JSON of the wrong shape', () => {
    const bad = ['[]', '[1]', '[null]', '[[]]', '[{}]', '[{"urls": []}]', '[{"urls": [1]}]', '[{"urls": 5}]',
      `[{"urls": "${STUN_A}", "user": "x"}]`, `[{"urls": "${STUN_A}", "username": 5}]`];
    for (const raw of bad) expect(() => parseIceServers(raw)).toThrow(NetConfigError);
  });

  it('rejects a bad scheme in either form', () => {
    expect(() => parseIceServers('https://stun.example.org')).toThrow(NetConfigError);
    expect(() => parseIceServers('[{"urls": "http://stun.example.org"}]')).toThrow(NetConfigError);
  });

  it('rejects a relay without credentials', () => {
    expect(() => parseIceServers(TURN)).toThrow(NetConfigError);
    expect(() => parseIceServers(JSON.stringify([{ urls: TURN }]))).toThrow(NetConfigError);
    expect(() => parseIceServers(JSON.stringify([{ urls: TURN, username: USER }]))).toThrow(NetConfigError);
    expect(() => parseIceServers(JSON.stringify([{ urls: TURN, username: USER, credential: '' }]))).toThrow(NetConfigError);
  });

  it('rejects an empty list', () => {
    expect(() => parseIceServers(' , ')).toThrow(NetConfigError);
  });
});

describe('parseTurnServer', () => {
  it('builds a relay with credentials from one or more URLs', () => {
    expect(parseTurnServer(TURN, USER, SECRET)).toEqual({ urls: [TURN], username: USER, credential: SECRET });
    expect(parseTurnServer(`${TURN},${TURNS}`, USER, SECRET).urls).toEqual([TURN, TURNS]);
  });

  it('rejects missing credentials without repeating the credential', () => {
    expect(() => parseTurnServer(TURN, undefined, SECRET)).toThrow(NetConfigError);
    expect(() => parseTurnServer(TURN, USER, undefined)).toThrow(NetConfigError);
    try {
      parseTurnServer(TURN, '', SECRET);
    } catch (e) {
      expect((e as Error).message).not.toContain(SECRET);
    }
  });

  it('rejects a STUN or other URL in the TURN setting', () => {
    expect(() => parseTurnServer(STUN_A, USER, SECRET)).toThrow(NetConfigError);
    expect(() => parseTurnServer('http://relay.example.org', USER, SECRET)).toThrow(NetConfigError);
    expect(() => parseTurnServer(' ', USER, SECRET)).toThrow(NetConfigError);
  });
});
