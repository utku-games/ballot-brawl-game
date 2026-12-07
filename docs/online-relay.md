# Online relay and signalling servers

Online play connects browsers directly over WebRTC. Two kinds of servers help them find each other:

- A **signalling server** (PeerJS's PeerServer) introduces the players. By default the game uses PeerJS's free public
  server, `0.peerjs.com`.
- **ICE servers** find a network route. STUN servers tell each browser its public address; a **TURN** server relays
  the traffic when no direct route exists. By default the game uses PeerJS's built-in list: Google's public STUN
  server and PeerJS's own shared TURN relays, which are free, best effort and often busy.

Players behind strict networks (symmetric NAT on many office, school and mobile networks) can only connect through a
TURN relay. When a connection does not open in time the game now says so and suggests another network, but the real
fix is a reliable TURN relay of your own.

All settings are read at build time from `VITE_*` variables (Vite). They are optional; with none set the game
behaves exactly as before. `.env.example` lists every variable with its format. A malformed value logs a console
warning and the build uses the defaults instead, so a typo never breaks the game.

## Owner steps

These are not done by the code; each costs money or needs an account.

1. Pick a TURN relay (below), note its URLs, username and credential.
2. Put the variables in a local `.env.local` at the repository root. `npm run deploy` builds on this machine and
   uploads the finished files (`scripts/deploy.sh`), so Vercel's own Environment Variables are never read; the local
   file is what reaches the build. Never commit it: `.env` and `.env.*` are gitignored.
3. Redeploy, then test from two different networks (for example home Wi-Fi and a phone hotspot with Wi-Fi off).
   In Chrome, `chrome://webrtc-internals` shows whether the selected candidate pair is `relay`.

## Option A: a hosted TURN service

Services such as Metered (Open Relay), Twilio Network Traversal or Cloudflare's TURN service offer TURN with a free tier
or per-gigabyte pricing. Use the URLs and credentials they give you:

```bash
VITE_TURN_URL=turn:relay.example.com:3478,turns:relay.example.com:5349
VITE_TURN_USERNAME=your-user
VITE_TURN_CREDENTIAL=your-credential
```

With only the TURN variables set, the ICE list is `stun:stun.l.google.com:19302` followed by your relay (PeerJS's
shared relays are no longer used). To control the whole list, set `VITE_ICE_SERVERS` as a JSON array instead (see
`.env.example`); the TURN variables are then appended after it.

## Option B: run coturn yourself

[coturn](https://github.com/coturn/coturn) is the standard open-source TURN server. On a small VPS with a public IP:

```bash
sudo apt install coturn
```

A minimal `/etc/turnserver.conf` with a static user:

```ini
listening-port=3478
tls-listening-port=5349
fingerprint
lt-cred-mech
user=brawl:CHANGE_ME
realm=relay.example.com
cert=/etc/letsencrypt/live/relay.example.com/fullchain.pem
pkey=/etc/letsencrypt/live/relay.example.com/privkey.pem
no-cli
```

Open UDP and TCP 3478, TCP 5349 and the relay port range (UDP 49152-65535 by default) in the firewall, enable the
service, then set `VITE_TURN_URL=turn:relay.example.com:3478,turns:relay.example.com:5349` with that user.

## Credentials are public

`VITE_*` values are compiled into the JavaScript bundle, so any player can read a static TURN credential. Use an
account that only serves this game, watch its traffic, and rotate the credential if it is abused. Short-lived
credentials fetched from a backend would avoid this but are out of scope for now (see `techdebt.md`).

## Self-hosting the signalling server

The public PeerJS server has no uptime guarantee. To run your own, use
[PeerServer](https://github.com/peers/peerjs-server):

```bash
npm install -g peer
peerjs --port 9000 --path /brawl
```

Put it behind HTTPS (a reverse proxy with a certificate, or a platform such as Fly.io or Render), then set:

```bash
VITE_PEER_HOST=peer.example.com
VITE_PEER_PORT=443
VITE_PEER_PATH=/brawl
VITE_PEER_SECURE=true
```

`VITE_PEER_KEY` is only needed if the server was started with a non-default `--key`. Every player must use a build
pointing at the same signalling server, or they will not find each other's rooms.

## How it works in the code

`src/net/netConfig.ts` (with `src/net/iceServers.ts`) parses and validates the variables into PeerJS options;
`src/net/peerLink.ts` passes them to the `Peer` constructor. `src/net/linkFailure.ts` gives the signalling step and the
data channel each a time limit, and a step that does not finish becomes the `Unreachable` failure whose message
(`src/game/linkFailureText.ts`) mentions strict networks.
