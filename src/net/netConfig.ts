/**
 * Turns the build-time online settings (Vite VITE_* variables) into the options passed to the PeerJS constructor.
 * Nothing set gives empty options, which is exactly PeerJS's own default: its free public signalling server and its
 * default STUN and TURN list; set values pick a self-hosted signalling server and custom ICE servers or a TURN relay.
 * Parsing is pure and strict (NetConfigError on any malformed value); loadNetConfig falls back to the defaults with a
 * warning instead, so a bad build setting can never stop the game.
 */
import { GameError, NetConfigError } from '../core/errors';
import { checkIceUrl, parseIceServers, parseTurnServer, type IceServer } from './iceServers';

/** Every build-time setting this module reads. */
export enum NetEnvKey {
  PeerHost = 'VITE_PEER_HOST',
  PeerPort = 'VITE_PEER_PORT',
  PeerPath = 'VITE_PEER_PATH',
  PeerSecure = 'VITE_PEER_SECURE',
  PeerKey = 'VITE_PEER_KEY',
  IceServers = 'VITE_ICE_SERVERS',
  TurnUrl = 'VITE_TURN_URL',
  TurnUsername = 'VITE_TURN_USERNAME',
  TurnCredential = 'VITE_TURN_CREDENTIAL',
}

/** The settings that are set: trimmed, non-empty strings by key. */
export type NetEnv = Readonly<Partial<Record<NetEnvKey, string>>>;

/** The subset of PeerJS's PeerOptions this game sets; an absent field keeps PeerJS's default. */
export interface PeerSettings {
  host?: string;
  port?: number;
  path?: string;
  secure?: boolean;
  key?: string;
  config?: { iceServers: IceServer[] };
}

/** No options at all: PeerJS then uses its public signalling server (0.peerjs.com:443) and default ICE list. */
export const DEFAULT_PEER_SETTINGS: Readonly<PeerSettings> = Object.freeze({});

/** The STUN server put before a TURN relay when no ICE list is set; it is the first entry of PeerJS's default list. */
export const DEFAULT_STUN_URL = 'stun:stun.l.google.com:19302';

const MIN_PORT = 1;
const MAX_PORT = 65_535;
const DIGITS = /^\d+$/;
/** A host name or IP address, or "/" for the page's own host (PeerJS accepts both). */
const HOST_PATTERN = /^(\/|[A-Za-z0-9.-]+|\[[0-9A-Fa-f:.]+\])$/;
const PATH_START = '/';
const NO_WHITESPACE = /^\S+$/;
const TRUE_TEXT = 'true';
const FALSE_TEXT = 'false';
const UNEXPECTED_NOTE = 'Online settings could not be read';
const FALLBACK_NOTE = 'Online play uses the default PeerJS servers instead.';

/** Keeps the settings this module reads that are non-empty strings, trimmed; Vite gives "" for "VAR=". */
export function pickNetEnv(source: Readonly<Record<string, unknown>>): NetEnv {
  const env: Partial<Record<NetEnvKey, string>> = {};
  for (const key of Object.values(NetEnvKey)) {
    const value = source[key];
    if (typeof value === 'string' && value.trim().length > 0) env[key] = value.trim();
  }
  return env;
}

function parseHost(raw: string): string {
  if (!HOST_PATTERN.test(raw)) throw new NetConfigError(`${NetEnvKey.PeerHost} must be a bare host name: "${raw}"`);
  return raw;
}

function parsePort(raw: string): number {
  const port = DIGITS.test(raw) ? Number(raw) : Number.NaN;
  if (!(port >= MIN_PORT && port <= MAX_PORT)) {
    throw new NetConfigError(`${NetEnvKey.PeerPort} must be a whole number from ${MIN_PORT} to ${MAX_PORT}: "${raw}"`);
  }
  return port;
}

function parsePath(raw: string): string {
  if (!raw.startsWith(PATH_START) || !NO_WHITESPACE.test(raw)) {
    throw new NetConfigError(`${NetEnvKey.PeerPath} must start with "/": "${raw}"`);
  }
  return raw;
}

function parseSecure(raw: string): boolean {
  const text = raw.toLowerCase();
  if (text !== TRUE_TEXT && text !== FALSE_TEXT) {
    throw new NetConfigError(`${NetEnvKey.PeerSecure} must be true or false: "${raw}"`);
  }
  return text === TRUE_TEXT;
}

function parseKey(raw: string): string {
  if (!NO_WHITESPACE.test(raw)) throw new NetConfigError(`${NetEnvKey.PeerKey} must not contain spaces`);
  return raw;
}

/** The ICE list: the configured list or the default STUN server, plus the TURN relay when one is set. */
function parseIce(env: NetEnv): IceServer[] | null {
  const turnUrl = env[NetEnvKey.TurnUrl];
  const hasCredentials = env[NetEnvKey.TurnUsername] !== undefined || env[NetEnvKey.TurnCredential] !== undefined;
  if (turnUrl === undefined && hasCredentials) {
    throw new NetConfigError(`TURN credentials are set without ${NetEnvKey.TurnUrl}`);
  }
  const list = env[NetEnvKey.IceServers];
  if (list === undefined && turnUrl === undefined) return null;
  const servers = list === undefined ? [{ urls: [checkIceUrl(DEFAULT_STUN_URL)] }] : parseIceServers(list);
  if (turnUrl !== undefined) {
    servers.push(parseTurnServer(turnUrl, env[NetEnvKey.TurnUsername], env[NetEnvKey.TurnCredential]));
  }
  return servers;
}

/** Parses the settings into PeerJS options; throws NetConfigError on the first malformed value. */
export function parseNetConfig(env: NetEnv): PeerSettings {
  const settings: PeerSettings = {};
  const host = env[NetEnvKey.PeerHost];
  const port = env[NetEnvKey.PeerPort];
  const path = env[NetEnvKey.PeerPath];
  const secure = env[NetEnvKey.PeerSecure];
  const key = env[NetEnvKey.PeerKey];
  if (host !== undefined) settings.host = parseHost(host);
  if (port !== undefined) settings.port = parsePort(port);
  if (path !== undefined) settings.path = parsePath(path);
  if (secure !== undefined) settings.secure = parseSecure(secure);
  if (key !== undefined) settings.key = parseKey(key);
  const iceServers = parseIce(env);
  if (iceServers !== null) settings.config = { iceServers };
  return settings;
}

/**
 * Reads the settings from source (import.meta.env in the app) and parses them. A malformed value never fails the
 * game: warn receives the reason and the result is DEFAULT_PEER_SETTINGS, so online play behaves as with nothing set.
 * This is the boundary between build settings and the game, so even an unexpected error falls back the same way.
 */
export function loadNetConfig(source: Readonly<Record<string, unknown>>, warn: (message: string) => void): PeerSettings {
  try {
    return parseNetConfig(pickNetEnv(source));
  } catch (e) {
    const reason = e instanceof GameError ? e.message : `${UNEXPECTED_NOTE}: ${String(e)}`;
    warn(`${reason}. ${FALLBACK_NOTE}`);
    return { ...DEFAULT_PEER_SETTINGS };
  }
}
