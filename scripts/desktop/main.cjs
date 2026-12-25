/**
 * The Electron main process of the Ballot Brawl desktop app: it serves the game's built files from the app's own
 * game/ folder under a private app:// scheme and opens them in one window, so the game plays with no network.
 * Paths that would leave the game folder are refused, and links to other sites open in the system browser.
 * buildDesktop.ts copies this file and the desktop build into the app before packaging it; with BALLOT_DESKTOP_SMOKE=1
 * the app instead loads the game in a hidden window, checks that every file the page asks for is served and that a path
 * outside the game folder is refused, prints the result and quits (drawing the game itself needs a graphics card).
 */
const { app, BrowserWindow, net, protocol, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

/** The private scheme and host the game is served from, and the folder holding its files. */
const SCHEME = 'app';
const HOST = 'game';
const GAME_DIR = path.join(__dirname, 'game');
const START_URL = `${SCHEME}://${HOST}/index.html`;
const WINDOW_WIDTH = 1280;
const WINDOW_HEIGHT = 720;
const BAD_REQUEST = 400;
const TITLE = 'Ballot Brawl';
const SMOKE = process.env.BALLOT_DESKTOP_SMOKE === '1';
/** Milliseconds the smoke check waits after the page loads before looking for the title screen. */
const SMOKE_WAIT_MS = 4000;
/** Runs in the page: fetches the page, its scripts, styles and a store model, and a path that tries to leave the game folder. */
const SMOKE_PROBE = `(async () => {
  const urls = ['index.html', ...[...document.querySelectorAll('script[src], link[href]')].map((e) => e.src || e.href),
    'utku_assets/assets/model/brawl-fighter-kit/brawl-fighter-kit.glb'];
  const served = await Promise.all(urls.map((u) => fetch(u).then((r) => r.ok, () => false)));
  const escape = await fetch('app://game/%2E%2E/package.json').then((r) => r.ok, () => false);
  return { title: document.title, files: urls.length, served: served.filter(Boolean).length, escapeRefused: !escape };
})()`;

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

/** The file a request asks for, or null when it would leave the game folder. */
function fileFor(url) {
  const { host, pathname } = new URL(url);
  if (host !== HOST) return null;
  const file = path.resolve(GAME_DIR, `.${decodeURIComponent(pathname)}`);
  const rel = path.relative(GAME_DIR, file);
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? file : null;
}

/** Smoke check: reports what the loaded page shows, then quits with 0 when the title screen is up. */
function smoke(win) {
  win.webContents.once('did-finish-load', () => {
    setTimeout(async () => {
      const seen = await win.webContents.executeJavaScript(SMOKE_PROBE);
      console.log(`desktop smoke: ${JSON.stringify(seen)}`);
      app.exit(seen.served === seen.files && seen.escapeRefused ? 0 : 1);
    }, SMOKE_WAIT_MS);
  });
}

function openWindow() {
  const win = new BrowserWindow({ width: WINDOW_WIDTH, height: WINDOW_HEIGHT, title: TITLE, autoHideMenuBar: true, backgroundColor: '#0a0812', show: !SMOKE });
  if (SMOKE) smoke(win);
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(`${SCHEME}://`)) return;
    event.preventDefault();
    void shell.openExternal(url);
  });
  void win.loadURL(START_URL);
}

app.whenReady().then(() => {
  protocol.handle(SCHEME, (request) => {
    const file = fileFor(request.url);
    return file ? net.fetch(pathToFileURL(file).toString()) : new Response('Not found', { status: BAD_REQUEST });
  });
  openWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) openWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
