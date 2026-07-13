# protonvpn-merlin

Proton VPN client connection manager on Asus Merlin router firmware.

Picks the least-loaded ProtonVPN server for a country and reconfigures the
router's VPN client to connect to it. Meant to run once a day (e.g. via cron)
and, since it defaults every prompt, works with the enter key alone.

## How it works

1. Exchanges the long-lived Proton refresh token for a short-lived auth
   token (`auth.js`). Proton rotates the refresh token on every use, so the
   new one is written back to `.env` automatically (`env-store.js`) - this is
   what keeps the daily run working unattended.
2. Fetches the full ProtonVPN server list and filters it down to servers you
   can actually use: online, on the paid tier, with the streaming feature,
   excluding Secure Core/Tor (`servers.js`).
3. Prompts for country, protocol, and server, defaulting to FR / Wireguard /
   lowest-load server - so pressing enter three times connects you to the
   best available FR server over Wireguard.
4. Hands the choice off to `create-ssh-script-ovpn.sh` or
   `create-ssh-script-wg.sh`, which SSH into the router and reconfigure the
   VPN client via `nvram`.

## Requirements

- Node.js 24+ (uses `--env-file` and native `fetch`)
- SSH access to the router (the `create-ssh-script-*.sh` scripts assume
  `ronan@192.168.50.1 -p 55555` - edit them if your router differs)

## Setup

Copy `.env.example` to `.env` and fill in:

- `AUTH_PM_UID` - the `{uid}` suffix from the `AUTH-{uid}` cookie
- `REFRESH_TOKEN` - the value of the `REFRESH-{uid}` cookie

Both are found by logging into [account.protonvpn.com](https://account.protonvpn.com),
opening DevTools → Application/Storage → Cookies, and copying the values
exactly as shown (no manual encoding/decoding).

## Usage

```sh
npm start
```

Or directly:

```sh
node --env-file=.env select-server.js
```

## Files

| File | Purpose |
|---|---|
| `select-server.js` | Entry point / orchestration |
| `auth.js` | Proton auth token refresh |
| `servers.js` | Server list fetching, filtering, sorting |
| `prompts.js` | CLI prompts |
| `connect.js` | Runs the router SSH scripts |
| `env-store.js` | Persists the rotated refresh token to `.env` |
| `create-ssh-script-ovpn.sh` / `create-ssh-script-wg.sh` | Router-side `nvram` reconfiguration over SSH |
