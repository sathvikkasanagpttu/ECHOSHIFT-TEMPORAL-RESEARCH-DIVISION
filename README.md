# EchoShift II — Temporal Research Division

**Your past is your party.**

EchoShift II is a cinematic single-player temporal puzzle game. Instead of controlling a team, you build one from your own past: record a 30-second timeline, rewind, and coordinate with as many as four echoes to unlock the next chamber.

![Version](https://img.shields.io/badge/version-2.0.0-55e4ff)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E)
[![Build and tests](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/actions/workflows/ci.yml/badge.svg)](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/tests-31%20passing-79e1af)
![Runtime](https://img.shields.io/badge/runtime-zero%20dependencies-79e1af)

[**Latest release · v2.0.0**](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/releases/tag/v2.0.0) · [Download offline game](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/releases/download/v2.0.0/EchoShift-v2.0.0-Play.html) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/issues)

![Rendered Event Horizon chamber](assets/gameplay-v2-preview.jpg)

*Event Horizon, the final advanced-sector chamber, rendered using the actual game's cinematic projection and original artwork.*

## Contents

- [What's new](#whats-new-in-20) · [Run the game](#run-the-game) · [Gameplay](#how-it-works)
- [Campaign](#campaign) · [Creator tools](#creator-tools) · [Account architecture](#account-architecture)
- [System design](#system-design) · [Project structure](#project-structure) · [Verification](#verification) · [Troubleshooting](#troubleshooting)

## What's new in 2.0

- **14 handcrafted chambers** across the original and advanced sectors, with verified deterministic solutions.
- **New mechanics:** synchronized pulse gates, moving security drones, and energy fragments that lock the exit until collected.
- **Account pages:** sign in, register, sign out, account-backed campaign progress, mission ratings, achievements, and daily results. Guest play remains available.
- **Chamber Studio:** paint a custom grid, place plates/gates/hazards/fragments, import an existing chamber, generate shareable ES2 codes, and test the result.
- **Daily challenge:** a shared rotating campaign chamber based on the UTC date. Daily results are stored separately from the campaign.
- **Replay Lab:** scrub or play past recordings on a separate canvas without changing your active run.
- **Cinematic view:** new original environment artwork and four-frame realistic chrononaut walking animation, holographic echoes, animated pulse gates, crystal fragments, drones, circuits, and rewind effects. Switch to a clear tactical overhead view anytime.
- **Progression:** three-star mission ratings, six achievements, local saves, and migration of existing v1 guest progress.
- Keyboard and touch controls, synthesized sound effects, offline guest build, and zero runtime dependencies.

## Run the game

Requires Node.js 20 or later. No npm install or API key is required.

```bash
git clone https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION.git
cd ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION
npm test
npm start
```

Open **http://localhost:5173**. Sign in or create a local account, or choose **Continue as guest**.

To update an existing Git checkout:

```bash
git pull origin main
npm test
npm start
```

### Offline guest play

```bash
npm run build
```

Open `dist/index.html` in a modern browser. The standalone version embeds the game, CSS and artwork. Account sign-in requires the Node server; offline and static-hosted play support guest progress only.

## Game modes

| Mode | What you can do |
|---|---|
| Campaign | Unlock 14 chambers across two sectors and earn up to three stars per mission. |
| Daily Challenge | Play the same rotating UTC-date challenge as other players; daily results are separate from campaign progress. |
| Chamber Studio | Paint room layouts, test your designs and generate portable ES2 share codes. |
| Replay Lab | Scrub previous recordings and inspect player and echo positions without changing the active timeline. |
| Operative Profile | Track completions, stars, daily missions and six achievements as a guest or signed-in player. |

## How it works

Every loop records the player's grid coordinates at a fixed 180 ms simulation interval. When you rewind, the recorded timeline becomes an echo and replays the exact coordinates, including waits. At the end of its recorded path, an echo stays in place. All matching pressure plates must be occupied simultaneously for their gate to open.

Pulse gates and security drones are calculated from the same fixed tick clock, ensuring that a puzzle has predictable timing. Energy fragments are collected only by the active player and must be collected again after a rewind. The visual renderer interpolates between ticks and displays walking frames independently from gameplay logic.

### First mission walkthrough

1. Move up twice from the spawn to the cyan pressure plate.
2. Press **R** to record the timeline and rewind.
3. Move right through the gate while your first echo holds the plate.
4. Reach the green exit to unlock Double Take.

Later chambers require multiple simultaneous plate signals, precise pulse windows, avoidance of moving security drones, and all energy fragments in the final loop. Retry preserves previous echoes; erasing an echo removes only the most recent recording.

### Controls

| Input | Action |
|---|---|
| WASD / arrows | Move |
| R | Record and rewind |
| T | Retry loop, keep echoes |
| Z | Erase last echo |
| Space / Esc | Pause / resume |
| Touch controls | Movement and timeline controls |
| Camera button | Switch cinematic and tactical views |
| Replay Lab | Inspect a recording at any tick |

## Campaign

| # | Chamber | Main mechanic |
|---:|---|---|
| 01 | First Contact | One echo, one gate |
| 02 | Double Take | Simultaneous plates |
| 03 | Relay Station | Sequential gate dependency |
| 04 | Fault Lines | Fracture tiles |
| 05 | Split Decision | Three timelines |
| 06 | Crossed Wires | Intersecting corridors |
| 07 | The Last Second | Four-echo finale |
| 08 | Pulse Protocol | Timed pulse gates |
| 09 | Patrol Sweep | Moving security drones |
| 10 | Fragment Vault | Collect energy fragments |
| 11 | Phase Relay | Multi-loop timing |
| 12 | Shattered Memory | Drones, fragments and simultaneous plates |
| 13 | Lost Signal | Multiple patrol routes |
| 14 | Event Horizon | Four echoes, pulse gate, fragments and patrols |

## Creator tools

Open **Chamber Studio** to design a puzzle. Select a tile from the palette, paint the grid, choose the echo limit, and press **Test Chamber**. The editor validates the grid structure, boundaries, paired plates/gates, safe path, echo limit, and pulse/patrol data. Structural validation is not a proof of custom-puzzle solvability; test your chamber before sharing it.

**Generate Code** produces a portable ES2 chamber code. Copy it to a friend who can import it in their own Studio. **Load Current** can turn a campaign or daily chamber into an editable template. Shared codes can contain preserved patrol paths from an imported chamber; painting tiles clears the paths so they cannot become invalid.

## Account architecture

The Node HTTP server provides local registration, login, session, logout and progress-save APIs. Accounts use salted scrypt password hashing, opaque random session tokens, HttpOnly/SameSite cookies, input validation, rate limiting, same-origin mutation checks, and atomic JSON account-store writes. Passwords and account data never belong in Git.

- Default bind address: `127.0.0.1:5173`
- Data directory: `.echo-data/` (ignored by Git). Set `ECHO_DATA_DIR` to choose another directory.
- Sessions expire after seven days and are invalidated by a server restart; account progress persists.
- Guest and authenticated progress are separate. Existing v1 guest progress is migrated locally.
- Accounts are intended for **local development or a controlled single-instance deployment**, not a production identity service. For an internet deployment, configure HTTPS, `ECHO_SECURE_COOKIES=1`, a trusted `ECHO_PUBLIC_ORIGIN`, durable storage and suitable deployment hardening. There is no email verification or password recovery. Client-submitted mission scores are personal progress, not anti-cheat verified leaderboard results.

### API reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/session` | Read the signed-in operative and saved progress. |
| POST | `/api/register` | Create an account using a username and password. |
| POST | `/api/login` | Validate credentials and establish a session cookie. |
| POST | `/api/logout` | Invalidate the session and clear the cookie. |
| PUT | `/api/progress` | Save authenticated campaign, daily, and achievement progress. |

JSON requests use `Content-Type: application/json`. Mutating requests are same-origin checked. Unauthenticated progress saves return HTTP 401. Usernames contain 3–24 permitted characters; passwords must contain 10–128 characters.

### Environment configuration

| Variable | Default / purpose |
|---|---|
| `PORT` | `5173` |
| `HOST` | `127.0.0.1` |
| `ECHO_DATA_DIR` | Local `.echo-data/` account directory |
| `ECHO_SECURE_COOKIES` | Set to `1` for HTTPS deployments |
| `ECHO_PUBLIC_ORIGIN` | Explicit trusted public origin for a controlled deployment |

## System design

```mermaid
flowchart TD
    UI[Browser interface] --> Engine[Fixed-step puzzle engine]
    Engine --> Mechanics[Pulse gates, patrols, fragments]
    Engine --> Renderer[Cinematic or tactical Canvas renderer]
    Studio[Chamber Studio] --> Engine
    Replay[Replay Lab] --> Renderer
    UI --> Guest[Guest local storage]
    UI --> API[Node account API]
    API --> Store[Local hashed accounts and progress]
```

The engine maintains gameplay state independently of the interface and renderer. This separation makes echo replay reproducible, allows the campaign to be checked by a time-expanded search, and lets the same mechanics power custom chambers and daily challenges.

### Technology stack

| Layer | Technology |
|---|---|
| Interface | HTML5, CSS, responsive layout, native browser events |
| Game simulation | JavaScript ES modules, deterministic fixed-step state machine |
| Graphics | Canvas 2D, isometric-style projection, image sprite atlas, interpolation |
| Audio | Web Audio API synthesized effects |
| Backend | Node.js HTTP and crypto APIs |
| Storage | LocalStorage for guests; atomic JSON store for accounts |
| Test & release | Node test runner; GitHub Actions; semantic version tags |

## Project structure

```text
index.html
src/
  main.mjs         UI, campaign, input, replay, Studio, profiles
  engine.mjs       Deterministic movement and timeline replay
  mechanics.mjs    Pulse gates, patrols, fragments, ratings
  levels.mjs       Fourteen chambers and daily rotation
  render.mjs       Cinematic canvas projection and walking atlas
  studio.mjs       Custom chamber validation and share codes
  auth.mjs         Account API client
  style.css        Responsive interface
backend/
  accounts.mjs     Account store, hashing, sessions and APIs
assets/            Original generated environment and character art
scripts/build.mjs  Offline HTML build
tests/             Engine, account, Studio and UI interaction tests
server.mjs         Dependency-free HTTP server
```

## Verification

```bash
npm test
npm run build
```

31 automated tests cover original and new gameplay, time-expanded search solutions for every campaign chamber, timed gate and patrol rules, fragment locking, daily rotation, ratings, custom-code validation, genuine account registration/login/progress persistence and a DOM/canvas contract smoke test of the real UI entry module. The cinematic and tactical renderers were exercised for all fourteen chambers with the actual artwork. A full cross-browser/mobile manual playthrough remains tracked in Issue #1.

GitHub Actions runs tests for pushes and pull requests. The release workflow publishes a new semantic-version tag only after tests pass.

## Troubleshooting

| Problem | Solution |
|---|---|
| Port 5173 is occupied | Stop the other server or use `PORT=5174 npm start` on macOS/Linux. |
| Login unavailable in downloaded HTML | Run `npm start` and open the local HTTP address; the offline build is guest-only. |
| A gate is not opening | Verify that every plate of the matching color is held at the same tick. |
| Exit remains locked | Collect all required fragments in your current loop. |
| Existing guest progress seems missing | Use the same browser profile and origin as before; account progress is separate. |
| Mobile or browser-specific issue | Include device, browser, chamber, steps to reproduce and expected behavior in the [issue tracker](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/issues). |

**Known verification gap:** [Issue #1](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/issues/1) tracks a full real-browser and mobile playthrough. The automated tests and UI-contract checks pass, but this does not replace cross-browser manual QA.

## Credits

Created by Sathvik Kasanagottu. Game-specific environment and character artwork created for EchoShift, including the four-frame walking atlas. No copied game art or music is embedded.
