/**
 * Parses and validates the ICE server list (STUN and TURN relays) that WebRTC uses to find a route between players.
 * The list comes from a build-time setting, either a JSON array of RTCIceServer-like objects or a plain list of STUN
 * URLs, and a TURN relay from its own URL, username and credential settings.
 * Every malformed value throws NetConfigError, whose message never repeats a credential.
 */
import { NetConfigError } from '../core/errors';

/** One ICE server as RTCPeerConnection takes it; relays (turn:, turns:) always carry a username and credential. */
export interface IceServer {
  urls: string[];
  username?: string;
  credential?: string;
}

/** URL schemes WebRTC accepts for ICE servers. */
export enum IceScheme {
  Stun = 'stun:',
  Turn = 'turn:',
  Turns = 'turns:',
}

const RELAY_SCHEMES: readonly string[] = [IceScheme.Turn, IceScheme.Turns];
/** Separators of the plain list form: commas and whitespace. */
const LIST_SEPARATOR = /[\s,]+/;
const JSON_ARRAY_START = '[';
const NO_WHITESPACE = /^\S+$/;
const ALLOWED_KEYS: readonly string[] = ['urls', 'username', 'credential'];

function schemeOf(url: string): string {
  return url.slice(0, url.indexOf(':') + 1).toLowerCase();
}

/** True for a TURN relay URL (turn: or turns:). */
export function isRelayUrl(url: string): boolean {
  return RELAY_SCHEMES.includes(schemeOf(url));
}

/** Returns url when it is a stun:, turn: or turns: URL with an address and no whitespace. */
export function checkIceUrl(url: string): string {
  const scheme = schemeOf(url);
  const known = (Object.values(IceScheme) as string[]).includes(scheme);
  if (!known || url.length <= scheme.length || !NO_WHITESPACE.test(url)) {
    throw new NetConfigError(`ICE server URL must start with stun:, turn: or turns: and name a server: "${url}"`);
  }
  return url;
}

function splitList(raw: string): string[] {
  return raw.split(LIST_SEPARATOR).filter((part) => part.length > 0);
}

function requireCredentials(urls: readonly string[], username: unknown, credential: unknown): void {
  if (!urls.some(isRelayUrl)) return;
  const ok = typeof username === 'string' && username.length > 0 && typeof credential === 'string' && credential.length > 0;
  if (!ok) throw new NetConfigError(`TURN server ${urls.join(', ')} needs a username and a credential`);
}

function urlsOf(value: unknown): string[] {
  const list = typeof value === 'string' ? [value] : value;
  if (!Array.isArray(list) || list.length === 0 || !list.every((u): u is string => typeof u === 'string')) {
    throw new NetConfigError('Each ICE server needs "urls": a URL or a non-empty list of URLs');
  }
  return list.map(checkIceUrl);
}

function serverOf(entry: unknown): IceServer {
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    throw new NetConfigError('Each ICE server must be an object with "urls"');
  }
  const record = entry as Record<string, unknown>;
  const unknownKey = Object.keys(record).find((k) => !ALLOWED_KEYS.includes(k));
  if (unknownKey !== undefined) throw new NetConfigError(`Unknown ICE server field "${unknownKey}"`);
  const urls = urlsOf(record.urls);
  requireCredentials(urls, record.username, record.credential);
  for (const field of ['username', 'credential'] as const) {
    if (record[field] !== undefined && typeof record[field] !== 'string') {
      throw new NetConfigError(`ICE server "${field}" must be a string`);
    }
  }
  const server: IceServer = { urls };
  if (typeof record.username === 'string') server.username = record.username;
  if (typeof record.credential === 'string') server.credential = record.credential;
  return server;
}

function parseJsonList(raw: string): IceServer[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new NetConfigError('ICE server list is not valid JSON');
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new NetConfigError('ICE server JSON must be a non-empty array');
  }
  return parsed.map(serverOf);
}

/**
 * Parses the ICE server setting: a JSON array of {urls, username?, credential?} objects, or a comma or space
 * separated list of STUN URLs (a relay in the plain form has nowhere to put its credentials, so it is rejected).
 */
export function parseIceServers(raw: string): IceServer[] {
  if (raw.trimStart().startsWith(JSON_ARRAY_START)) return parseJsonList(raw);
  const urls = splitList(raw).map(checkIceUrl);
  if (urls.length === 0) throw new NetConfigError('ICE server list is empty');
  requireCredentials(urls, undefined, undefined);
  return urls.map((url) => ({ urls: [url] }));
}

/** Builds the TURN relay entry from its URL setting (one or more turn: or turns: URLs) and credentials. */
export function parseTurnServer(rawUrls: string, username: string | undefined, credential: string | undefined): IceServer {
  const urls = splitList(rawUrls).map(checkIceUrl);
  if (urls.length === 0) throw new NetConfigError('TURN URL is empty');
  const notRelay = urls.find((url) => !isRelayUrl(url));
  if (notRelay !== undefined) throw new NetConfigError(`TURN URL must start with turn: or turns: "${notRelay}"`);
  requireCredentials(urls, username, credential);
  return { urls, username, credential };
}
