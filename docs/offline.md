# Offline play

Production builds ship a service worker (`sw.js`) that caches the game and every face image, so after one online
visit the game (and the home-screen app the manifest describes) starts without a connection and loads from the cache
on later visits. `npm run dev` never registers it.

## How caching works

- **Build step.** `scripts/sw/serviceWorkerPlugin.ts` (a Vite plugin, `vite build` only) lists every file of the
  rendered bundle (hashed scripts, `index.html`) and of `public/` (manifest, icons, `faces/`), digests each one and
  turns the list into a precache manifest with `scripts/sw/precacheList.ts`. Source maps, hidden folders and `sw.js`
  itself are left out. The manifest's version is a hash of every path and digest, so any changed file gives a new
  version and an identical build keeps the old one. The plugin then bundles `src/offline/serviceWorker.ts` on its own
  with the manifest injected and writes it as `dist/sw.js`.
- **Install.** The worker fetches every listed file (bypassing the HTTP cache) into `ballot-brawl-precache-<version>`.
- **Requests** (`src/offline/fetchRoute.ts`):

  | Request | Strategy |
  |---|---|
  | Page navigations, `/`, `index.html` (also with a `?replay=` or other share query) | Network first, with a 3 second limit; the cached `index.html` answers when the network fails or is too slow. Network pages are not stored, so the cached page always matches the cached build files. |
  | Precached files and anything under `faces/` | Cache first; a miss is fetched and stored. |
  | Other methods, other origins (Google Fonts, the PeerJS server, TURN), any path with a `peerjs` segment, unknown same-origin files | Not handled: the browser fetches them and nothing is cached. |

- **Activate.** The new worker deletes the game's older caches (`src/offline/cacheNames.ts`); caches of other apps on
  the same origin are left alone.
- **Online play** needs a connection. Offline, the Online menu says so, and hosting, joining or opening an invite link
  stops at once with that message (`LinkFailure.Offline`); a link failure while the device is offline is explained the
  same way.

## Updates

The page registers the worker only in production builds on secure contexts (HTTPS or localhost) where the browser
supports it (`src/offline/registrationGuard.ts`). It checks for a new `sw.js` at start and whenever the page is shown
again. A new version installs in the background and waits; `src/game/updateFlow.ts` then shows an "Update available"
banner with Reload and Later on the menus (`src/offline/updatePrompt.ts`). The banner never shows during a match,
replay or Training session (including its pause menu and result screen); a version found then is offered when the
player is back on the menus. Reload tells the waiting worker to take over, and the page reloads once it has. Later
hides the banner until another version is found. Saves are in local storage and survive the reload.

### Forcing an update

- Players: choose Reload on the banner, or close every tab (and the home-screen app) of the game and open it again.
- Developers: in Chrome DevTools, Application, Service workers, tick "Update on reload" or press "skipWaiting"; or
  "Clear site data" in Application, Storage to remove the worker and its caches.

## Testing

Unit tests cover the list builder, versioning, routing, cache cleanup, the prompt state machine, the registration
guard, the update flow and the offline message; `scripts/sw/buildOutput.test.ts` runs a real production build into a
temporary folder and checks that `sw.js` names every built file and carries that build's version.

To check it in a browser:

1. `npm run build && npm run preview` and open the printed `http://localhost:4173/` (localhost counts as secure).
2. In DevTools, Application, Service workers, the worker for `sw.js` should be activated, and Cache storage should
   hold `ballot-brawl-precache-<version>` with the scripts, `index.html`, manifest, icons and faces.
3. Reload once (the worker now controls the page), then tick Offline in the Network panel and reload: the title
   screen appears and Story, Brawl and the other local modes play with faces.
4. Still offline, open Online: the menu says online play needs a connection.
5. To see the update banner, go back online, make any change, stop the preview, run `npm run build && npm run preview`
   again while the tab stays open, then reload the tab (or switch away and back): the banner offers Reload, which
   switches to the new build and removes the old cache.
