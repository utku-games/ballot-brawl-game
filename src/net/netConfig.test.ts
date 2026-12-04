/**
 * Tests for the build-time online settings: nothing set gives PeerJS's defaults and set values reach the PeerJS options.
 * Malformed values are rejected with NetConfigError by the parser.
 * loadNetConfig is checked to fall back to the defaults with one warning instead of throwing.
 */
import { describe, expect, it } from 'vitest';
import { NetConfigError } from '../core/errors';
import {
  DEFAULT_PEER_SETTINGS, DEFAULT_STUN_URL, loadNetConfig, NetEnvKey, parseNetConfig, pickNetEnv, type NetEnv,
} from './netConfig';

const TURN = 'turns:relay.example.org:5349';
const STUN = 'stun:stun.example.org:3478';
const USER = 'player';
const SECRET = 'hunter2-secret';

function warnings(): { warn: (m: string) => void; seen: string[] } {
  const seen: string[] = [];
  return { warn: (m) => seen.push(m), seen };
}

describe('defaults', () => {
  it('gives empty PeerJS options when nothing is set', () => {
    expect(parseNetConfig({})).toEqual({});
    expect(DEFAULT_PEER_SETTINGS).toEqual({});
    const { warn, seen } = warnings();
    expect(loadNetConfig({ BASE_URL: '/', DEV: true }, warn)).toEqual({});
    expect(seen).toEqual([]);
  });

  it('treats blank values as unset and ignores non-strings', () => {
    const source = { [NetEnvKey.PeerHost]: '  ', [NetEnvKey.PeerPort]: 9000, [NetEnvKey.PeerPath]: ' /peer ' };
    expect(pickNetEnv(source)).toEqual({ [NetEnvKey.PeerPath]: '/peer' });
  });
});

describe('signalling server', () => {
  it('passes host, port, path, secure and key through', () => {
    const env: NetEnv = {
      [NetEnvKey.PeerHost]: 'peer.example.org',
      [NetEnvKey.PeerPort]: '9000',
      [NetEnvKey.PeerPath]: '/brawl',
      [NetEnvKey.PeerSecure]: 'TRUE',
      [NetEnvKey.PeerKey]: 'ballot',
    };
    expect(parseNetConfig(env)).toEqual({ host: 'peer.example.org', port: 9000, path: '/brawl', secure: true, key: 'ballot' });
    expect(parseNetConfig({ [NetEnvKey.PeerSecure]: 'false' })).toEqual({ secure: false });
    expect(parseNetConfig({ [NetEnvKey.PeerHost]: '/' })).toEqual({ host: '/' });
  });

  it('rejects a bad port', () => {
    for (const port of ['0', '65536', 'abc', '80.5', '-1', '1e3', '0x50']) {
      expect(() => parseNetConfig({ [NetEnvKey.PeerPort]: port })).toThrow(NetConfigError);
    }
    expect(parseNetConfig({ [NetEnvKey.PeerPort]: '65535' })).toEqual({ port: 65_535 });
  });

  it('rejects a host with a scheme or path, a relative path, a bad secure flag and a key with spaces', () => {
    const bad: NetEnv[] = [
      { [NetEnvKey.PeerHost]: 'https://peer.example.org' },
      { [NetEnvKey.PeerHost]: 'peer.example.org/x' },
      { [NetEnvKey.PeerPath]: 'brawl' },
      { [NetEnvKey.PeerSecure]: 'yes' },
      { [NetEnvKey.PeerKey]: 'two words' },
    ];
    for (const env of bad) expect(() => parseNetConfig(env)).toThrow(NetConfigError);
  });
});

describe('ICE servers', () => {
  it('uses a single configured STUN server', () => {
    expect(parseNetConfig({ [NetEnvKey.IceServers]: STUN })).toEqual({ config: { iceServers: [{ urls: [STUN] }] } });
  });

  it('uses several servers from JSON, TURN included', () => {
    const raw = JSON.stringify([{ urls: STUN }, { urls: TURN, username: USER, credential: SECRET }]);
    expect(parseNetConfig({ [NetEnvKey.IceServers]: raw }).config?.iceServers).toEqual([
      { urls: [STUN] },
      { urls: [TURN], username: USER, credential: SECRET },
    ]);
  });

  it('puts a TURN relay after the default STUN server when no list is set', () => {
    const env: NetEnv = { [NetEnvKey.TurnUrl]: TURN, [NetEnvKey.TurnUsername]: USER, [NetEnvKey.TurnCredential]: SECRET };
    expect(parseNetConfig(env)).toEqual({
      config: { iceServers: [{ urls: [DEFAULT_STUN_URL] }, { urls: [TURN], username: USER, credential: SECRET }] },
    });
  });

  it('puts a TURN relay after the configured list', () => {
    const env: NetEnv = {
      [NetEnvKey.IceServers]: STUN, [NetEnvKey.TurnUrl]: TURN, [NetEnvKey.TurnUsername]: USER, [NetEnvKey.TurnCredential]: SECRET,
    };
    expect(parseNetConfig(env).config?.iceServers.map((s) => s.urls[0])).toEqual([STUN, TURN]);
  });

  it('rejects malformed JSON, bad schemes and TURN without credentials', () => {
    const bad: NetEnv[] = [
      { [NetEnvKey.IceServers]: '[{"urls": "stun:x"' },
      { [NetEnvKey.IceServers]: 'http://stun.example.org' },
      { [NetEnvKey.TurnUrl]: 'http://relay.example.org', [NetEnvKey.TurnUsername]: USER, [NetEnvKey.TurnCredential]: SECRET },
      { [NetEnvKey.TurnUrl]: TURN },
      { [NetEnvKey.TurnUrl]: TURN, [NetEnvKey.TurnUsername]: USER },
      { [NetEnvKey.TurnUsername]: USER, [NetEnvKey.TurnCredential]: SECRET },
    ];
    for (const env of bad) expect(() => parseNetConfig(env)).toThrow(NetConfigError);
  });
});

describe('loadNetConfig', () => {
  it('reads set values from the source', () => {
    const { warn, seen } = warnings();
    expect(loadNetConfig({ [NetEnvKey.PeerHost]: 'peer.example.org', MODE: 'production' }, warn)).toEqual({ host: 'peer.example.org' });
    expect(seen).toEqual([]);
  });

  it('falls back to the defaults with one warning on a malformed value', () => {
    const { warn, seen } = warnings();
    const source = { [NetEnvKey.PeerHost]: 'peer.example.org', [NetEnvKey.PeerPort]: 'eighty' };
    expect(loadNetConfig(source, warn)).toEqual(DEFAULT_PEER_SETTINGS);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toContain(NetEnvKey.PeerPort);
  });

  it('never puts a credential in the warning', () => {
    const { warn, seen } = warnings();
    loadNetConfig({ [NetEnvKey.TurnUrl]: TURN, [NetEnvKey.TurnCredential]: SECRET }, warn);
    loadNetConfig({ [NetEnvKey.IceServers]: `[{"urls": "${TURN}", "credential": "${SECRET}"` }, warn);
    expect(seen).toHaveLength(2);
    for (const message of seen) expect(message).not.toContain(SECRET);
  });

  it('falls back even on an unexpected error while reading', () => {
    const { warn, seen } = warnings();
    const source = Object.defineProperty({}, NetEnvKey.PeerHost, {
      enumerable: true,
      get: () => {
        throw new TypeError('unreadable');
      },
    });
    expect(loadNetConfig(source, warn)).toEqual(DEFAULT_PEER_SETTINGS);
    expect(seen).toHaveLength(1);
  });
});
