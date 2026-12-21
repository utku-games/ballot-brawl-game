/**
 * Reads store-assets.json, the game's pin on the shared asset store: one store tag and the model ids fetched from it.
 * A malformed pin file raises AssetPinError with the field that is wrong, so a broken pin never fetches the wrong files.
 * Pure parsing with no file or network access; fetchStore.ts does the I/O.
 */

/** The store pin file is malformed, or the store clone it needs is missing. */
export class AssetPinError extends Error {}

/** The game's pin: a store release tag (vX.Y.Z) and the ids it fetches. */
export interface StorePins {
  tag: string;
  ids: string[];
}


const TAG_PATTERN = /^v\d+\.\d+\.\d+$/;
const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

export function parseStorePins(data: unknown): StorePins {
  if (typeof data !== 'object' || data === null) throw new AssetPinError('store-assets.json must hold an object');
  const { tag, ids } = data as { tag?: unknown; ids?: unknown };
  if (typeof tag !== 'string' || !TAG_PATTERN.test(tag)) throw new AssetPinError('tag must be a store release tag like v1.2.3');
  if (!Array.isArray(ids) || ids.length === 0) throw new AssetPinError('ids must be a non-empty list');
  for (const id of ids) if (typeof id !== 'string' || !ID_PATTERN.test(id)) throw new AssetPinError(`bad asset id: ${String(id)}`);
  if (new Set(ids).size !== ids.length) throw new AssetPinError('ids must not repeat');
  return { tag, ids: [...ids] as string[] };
}
