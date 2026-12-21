/**
 * Command line: fetches the models pinned in store-assets.json from the shared asset store (utku-assets) into public/utku_assets.
 * It runs the store's own fetch.py at the pinned tag, which writes the files and a filtered manifest.json the engine's AssetLibrary reads.
 * --release refuses placeholder assets, as release builds must; the folder is ignored by git and rebuilt by every fetch.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { AssetPinError, parseStorePins } from './storePins.ts';

const PINS_FILE = 'store-assets.json';
/** Where the page loads the store from (see STORE_BASE_URL in src/view/stageProps.ts). */
const DEST = join('public', 'utku_assets');
/** Local utku-assets clone; override with UTKU_ASSETS_DIR. Default: a sibling folder of this repository. */
const STORE_DIR = resolve(process.env.UTKU_ASSETS_DIR ?? '../utku-assets');
const PYTHON = process.env.PYTHON ?? 'python3';
const FETCH_SCRIPT = join('scripts', 'fetch.py');
const RELEASE_FLAG = '--release';
const FAILED = 1;

function main(): number {
  const pins = parseStorePins(JSON.parse(readFileSync(PINS_FILE, 'utf8')));
  const script = join(STORE_DIR, FETCH_SCRIPT);
  if (!existsSync(script)) throw new AssetPinError(`no utku-assets clone at ${STORE_DIR}: clone it there or set UTKU_ASSETS_DIR`);
  rmSync(DEST, { recursive: true, force: true });
  const release = process.argv.includes(RELEASE_FLAG);
  const args = [script, '--tag', pins.tag, '--ids', pins.ids.join(','), '--dest', DEST, '--repo', STORE_DIR, ...(release ? [RELEASE_FLAG] : [])];
  const run = spawnSync(PYTHON, args, { stdio: 'inherit' });
  if (run.status !== 0) {
    console.error(`fetch.py failed at ${pins.tag} (run "git fetch --tags" in ${STORE_DIR}?)`);
    return FAILED;
  }
  console.log(`fetched ${pins.ids.length} models from utku-assets ${pins.tag} into ${DEST}/`);
  return 0;
}

process.exitCode = main();
