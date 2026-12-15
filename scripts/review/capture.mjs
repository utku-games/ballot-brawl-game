/**
 * Captures the four fixed review cameras of docs/art-direction.md from the running dev server as 1280x720 JPEGs.
 * Each camera opens a share link or the lineup page with a pinned clock and random seed, drives the same menu clicks
 * and key presses every run, then screenshots the frame and samples the frame rate, writing the shots and perf.json into the output folder.
 * Usage: node scripts/review/capture.mjs <out-dir> [camera ids]; needs `npm run dev -- --port 5185` running (REVIEW_PORT
 * overrides the port) and playwright-core, taken from the global agent-browser install unless PLAYWRIGHT_FROM says otherwise.
 */
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const PORT = process.env.REVIEW_PORT ?? '5185';
const PLAYWRIGHT_FROM = process.env.PLAYWRIGHT_FROM ?? '/opt/homebrew/lib/node_modules/agent-browser/';
const VIEWPORT = { width: 1280, height: 720 };
const GPU_FLAGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const JPEG_QUALITY = '85';
const LOAD_MS = 2500;
const FPS_SAMPLE_MS = 3000;
const MS_PER_SECOND = 1000;
const PUNCH_GAP_MS = 150;
const START_BUTTON = 'START BRAWL';
/**
 * Fixed page clock: the game seeds its random numbers (CPU teammates, AI choices) from Date.now() at start-up, so the
 * page's Date.now() reads this instant, advancing only once a minute; Math.random gets a seeded generator too.
 */
const FIXED_CLOCK = { epochMs: 1797292800000, stepMs: 60000, randomSeed: 20261215 };

/** Pins Date.now() and seeds Math.random (mulberry32) in the page before any game code runs. */
function fixClock(clock) {
  const realNow = performance.now.bind(performance);
  Date.now = () => clock.epochMs + Math.floor(realNow() / clock.stepMs) * clock.stepMs;
  let state = clock.randomSeed >>> 0;
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Walks toward the rival with D held, punching with J, for the given number of punches. */
async function pressureRival(page, punches) {
  await page.keyboard.down('d');
  for (let i = 0; i < punches; i++) {
    await page.keyboard.press('j');
    await page.waitForTimeout(PUNCH_GAP_MS);
  }
  await page.keyboard.up('d');
}

/** Opens a duel link, applies the setup clicks, starts the fight and waits settleMs. */
async function startDuel(page, duel, clicks, settleMs) {
  await page.goto(`http://localhost:${PORT}/?duel=${duel}`);
  await page.waitForTimeout(LOAD_MS);
  for (const name of clicks) await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: START_BUTTON }).click();
  await page.waitForTimeout(settleMs);
}

/** The four review cameras; every value is fixed so a run reproduces the same frame. */
const CAMERAS = {
  'chamber-intro': (page) => startDuel(page, 'boris-johnson~keir-starmer', ['The Chamber'], 1200),
  'trading-exchange': async (page) => {
    await startDuel(page, 'cristiano-ronaldo~lionel-messi', ['The Trading Floor'], 3500);
    await pressureRival(page, 10);
  },
  'rooftop-team': async (page) => {
    await startDuel(page, 'albert-einstein~nikola-tesla', ['2v2', 'The Rooftop'], 4000);
    await pressureRival(page, 3);
  },
  'lineup-legends': async (page) => {
    await page.goto(`http://localhost:${PORT}/lineup.html?category=legends&pose=idle`);
    await page.waitForTimeout(LOAD_MS);
  },
};

/** Counts animation frames over FPS_SAMPLE_MS in the page and returns frames per second. */
async function sampleFps(page) {
  return page.evaluate((ms) => new Promise((done) => {
    let frames = 0;
    const start = performance.now();
    const tick = (now) => {
      frames += 1;
      if (now - start < ms) requestAnimationFrame(tick);
      else done(Math.round((frames * 1000) / (now - start)));
    };
    requestAnimationFrame(tick);
  }), FPS_SAMPLE_MS);
}

const [outDir, ...picked] = process.argv.slice(2);
if (!outDir) {
  console.error('usage: node scripts/review/capture.mjs <out-dir> [camera ids]');
  process.exit(1);
}
const ids = picked.length > 0 ? picked : Object.keys(CAMERAS);
const { chromium } = createRequire(PLAYWRIGHT_FROM)('playwright-core');
const browser = await chromium.launch({ headless: true, args: GPU_FLAGS });
const tmp = mkdtempSync(join(tmpdir(), 'ballot-review-'));
mkdirSync(outDir, { recursive: true });
const perf = {};
for (const id of ids) {
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('PAGEERROR', id, e.message));
  await page.addInitScript(fixClock, FIXED_CLOCK);
  await CAMERAS[id](page);
  const png = join(tmp, `${id}.png`);
  await page.screenshot({ path: png });
  perf[id] = { fps: await sampleFps(page), sampleSeconds: FPS_SAMPLE_MS / MS_PER_SECOND };
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', JPEG_QUALITY, png, '--out', join(outDir, `${id}.jpg`)], { stdio: 'ignore' });
  console.log(id, JSON.stringify(perf[id]));
  await page.close();
}
writeFileSync(join(outDir, 'perf.json'), `${JSON.stringify(perf, null, 2)}\n`);
await browser.close();
rmSync(tmp, { recursive: true, force: true });
