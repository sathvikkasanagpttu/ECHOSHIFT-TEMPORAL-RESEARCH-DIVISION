# EchoShift III: Time Fracture
### Temporal Research Division

**Your past is your party.**

EchoShift III is a cinematic temporal puzzle adventure with three eras, a solo campaign and shared-screen co-op. Instead of controlling a team, you build one from your own past: record a 30-second timeline, rewind, and coordinate with as many as four echoes to unlock the next chamber.

![Version](https://img.shields.io/badge/version-3.0.0-55e4ff)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E)
[![Build and tests](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/actions/workflows/ci.yml/badge.svg)](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/tests-45%20passing-79e1af)
![Runtime](https://img.shields.io/badge/runtime-zero%20dependencies-79e1af)

[**Latest release · v3.0.0**](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/releases/tag/v3.0.0) · [Download offline game](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/releases/download/v3.0.0/EchoShift-v3.0.0-Play.html) · [Changelog](CHANGELOG.md) · [Report an issue](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/issues)

![Rendered Event Horizon chamber](assets/gameplay-v2-preview.jpg)

*Event Horizon, the final advanced-sector chamber, rendered using the actual game's cinematic projection and original artwork.*

## Contents

- [What's new](#whats-new-in-30) · [Run the game](#run-the-game) · [Game modes](#game-modes) · [Gameplay](#how-it-works)
- [Time Fracture guide](#time-fracture-guide) · [Echo protocols](#echo-protocols) · [Co-op guide](#co-op-guide)
- [Campaign](#campaign) · [Creator tools](#creator-tools) · [Workshop](#community-workshop) · [Account architecture](#account-architecture)
- [System design](#system-design) · [Project structure](#project-structure) · [Verification](#verification) · [Troubleshooting](#troubleshooting)

## What's new in 3.0

- **20 campaign chambers + two secret archives**: all fourteen original chambers remain, with six new story missions and alternate endings.
- **Time Fracture:** cycle Present → Future → Past. Era-specific gates restrict your path; repairing a console in the past restores a bridge in the present and future. Echoes replay their recorded era and can repair the bridge for you.
- **Programmable echoes:** before each run, select Hold (replay and stop), Repeat (replay back and forth), or Follow (replay then deterministically pursue Player 1 on safe tiles). This is rule-based game AI, not a machine-learning model.
- **Cinematic perspective:** animated perspective-projected 3D geometry, era-specific lighting, glowing barriers, original walking sprites, and tactical view. No external 3D-engine dependency.
- **Shared-screen co-op:** two live operatives, two sets of movement controls, and simultaneous echo recording. Both must reach the exit. This is local co-op, not internet multiplayer.
- **Community Workshop:** test and clear an authored puzzle, publish it to your Node server, browse community puzzles, and submit scores verified by server-side deterministic replay. Workshop is scoped to the running server.
- Retains accounts, guest saves, daily challenges, Chamber Studio, share codes, Replay Lab, mission ratings, achievements, pulse gates, moving security drones, and energy fragments.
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
| Campaign | Unlock 20 chambers across three sectors and earn up to three stars per mission. |
| Daily Challenge | Play the same rotating UTC-date challenge as other players; daily results are separate from campaign progress. |
| Chamber Studio | Paint room layouts, test your designs and generate ES2 or ES3 share codes. |
| Co-op | Two players share a screen and record both timelines together. |
| Workshop | Browse and publish custom chambers on the same server; verified scores. |
| Secret Archive | A bonus puzzle unlocks after selecting an ending. |
| Replay Lab | Scrub previous recordings and inspect player and echo positions without changing the active timeline. |
| Operative Profile | Track completions, stars, daily missions and seven achievements as a guest or signed-in player. |

## How it works

Every loop records the player's grid coordinates at a fixed 180 ms simulation interval. When you rewind, the recorded timeline becomes an echo and replays the exact coordinates, including waits. By default, an echo stays in place at the end of its path. Repeat and Follow protocols can be chosen before a loop. In fracture chambers, recorded era travels with each echo; pressure plates transmit their signal across eras. All matching pressure plates must be occupied simultaneously for their gate to open.

Pulse gates and security drones are calculated from the same fixed tick clock, ensuring that a puzzle has predictable timing. Energy fragments are collected only by active operatives and must be collected again after a rewind. The visual renderer interpolates between ticks and displays walking frames independently from gameplay logic.

### First mission walkthrough

1. Move up twice from the spawn to the cyan pressure plate.
2. Press **R** to record the timeline and rewind.
3. Move right through the gate while your first echo holds the plate.
4. Reach the green exit to unlock Double Take.

Later chambers require multiple simultaneous plate signals, precise pulse windows, avoidance of moving security drones, and all energy fragments in the final loop. Retry preserves previous echoes; erasing an echo removes the most recent recording (both recordings in co-op).

### Controls

| Input | Action |
|---|---|
| WASD / arrows | Move |
| E / Shift Era button | Cycle Present, Future, Past (fracture chambers only) |
| IJKL / second touch pad | Player 2 movement in co-op |
| R | Record and rewind |
| T | Retry loop, keep echoes |
| Z | Erase last echo |
| Space / Esc | Pause / resume |
| Touch controls | Movement and timeline controls |
| Camera button | Cycle cinematic, perspective 3D and tactical views |
| Replay Lab | Inspect a recording at any tick |

## Time Fracture guide

The new sector starts at Chamber 15. You can change the era of the current operative with **E** or the **Shift Era** button; every rewind begins again in the Present.

| Symbol | Meaning | Rule |
|---|---|---|
| `1` | Past gate | Only the Past player can cross it. |
| `2` | Present gate | Only the Present player can cross it. |
| `3` | Future gate | Only the Future player can cross it. |
| `!` | Repair console | Stand on it in the Past to restore a bridge. |
| `=` | Repairable bridge | Cross it in Present or Future after a Past repair. |

The Past has warm amber lighting, Present has cyan lighting, and Future has violet lighting. Era shifts are recorded with movement, so a past echo can activate a repair console in a later loop. Repair state resets on rewind and is restored when the recorded repair plays again. If an era shift is blocked while standing on a bridge or gate, step onto ordinary floor first.

**Chamber 15 tip:** press E twice from Present to enter Past, then cross the Past-only door. Chamber 16 introduces the repair console and causality across eras.

## Echo protocols

Once an echo has been recorded, select its behavior before beginning the next loop:

| Protocol | Behavior | Best use |
|---|---|---|
| Hold | Replays the original timeline, then remains at its endpoint. | Sustaining pressure plates. |
| Repeat | Retraces the recorded path back and forth. | Recurring movement patterns. |
| Follow | Replays the path, then attempts safe grid movement toward Player 1; obstacles may block it. | Repositioning an echo near the active operative. |

These protocols use deterministic rules rather than external AI services. Replay Lab lets you inspect the timeline without changing the active game.

## Co-op guide

Choose **Co-op** from the mode selector to enter Dual Operatives. Both players play on one device: Player 1 uses WASD or arrows, Player 2 uses IJKL or the second touch pad. Move both operatives onto the two cyan plates, press R to record both timelines, then guide both live operatives to the exit as their echoes hold the plates. Co-op is independent of single-player campaign progress. Internet multiplayer is not included in this version.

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
| 15 | Yesterday’s Door | Past-only gate |
| 16 | Bridge of Cause | Repair a bridge in the past |
| 17 | Borrowed Tomorrow | Live echo and two era gates |
| 18 | Echo of the Engineer | Repair via a past echo |
| 19 | Three Ages | Repair, replay, future barrier and fragment |
| 20 | The Paradox Engine | Four timelines, bridge and past gate, branching story conclusion |

Each conclusion unlocks a different secret archive: The Restored Archive or The Silent Archive. Revisit the finale to explore the other ending.

## Creator tools

Open **Chamber Studio** to design a puzzle. Select a tile from the palette, paint the grid (including era gates and repair consoles), choose the echo limit, and press **Test Chamber**. The editor validates the grid structure, boundaries, paired plates/gates, safe path, echo limit, and pulse/patrol data. Structural validation is not a proof of custom-puzzle solvability; test your chamber before sharing it.

**Generate Code** produces a portable ES2 code for classic tiles or ES3 code for temporal tiles. Copy it to a friend who can import it in their own Studio. **Load Current** can turn a campaign or daily chamber into an editable template. To publish in Workshop, sign in, test and complete your chamber, then use **Publish to Workshop**. The server verifies your solution by replaying the actions; it refuses unsolved submissions. Leaderboards rank fewer echoes first, then faster final-loop ticks. Valid replays are not a guarantee that a human played without automation. Shared codes can contain preserved patrol paths from an imported chamber; painting tiles clears the paths so they cannot become invalid.

## Community Workshop

1. Start the Node server and sign in to an operative account.
2. Open Chamber Studio and create or import a puzzle.
3. Select **Test Chamber** and complete the puzzle.
4. Choose **Publish to Workshop** from the completion panel.
5. Open Workshop to browse published chambers. Clear a workshop chamber and choose **Submit Verified Score** to enter its leaderboard.

The backend reconstructs the player's moves, era shifts, echo protocols and rewinds to verify that the puzzle was cleared. Rankings prioritize fewer echoes and then shorter final-loop time. Publication and scores persist in the server's data directory. Workshop is shared by users connected to the same running Node instance; a publicly hosted community service is not part of this release.

## Account architecture

The Node HTTP server provides local registration, login, session, logout and progress-save APIs. Accounts use salted scrypt password hashing, opaque random session tokens, HttpOnly/SameSite cookies, input validation, rate limiting, same-origin mutation checks, and atomic JSON account-store writes. Passwords and account data never belong in Git.

- Default bind address: `127.0.0.1:5173`
- Data directory: `.echo-data/` (ignored by Git). Set `ECHO_DATA_DIR` to choose another directory.
- Sessions expire after seven days and are invalidated by a server restart; account progress persists.
- Guest and authenticated progress are separate. Existing v1 and v2 guest progress is preserved. An account that finished all fourteen earlier chambers unlocks chamber 15 automatically.
- Accounts are intended for **local development or a controlled single-instance deployment**, not a production identity service. For an internet deployment, configure HTTPS, `ECHO_SECURE_COOKIES=1`, a trusted `ECHO_PUBLIC_ORIGIN`, durable storage and suitable deployment hardening. There is no email verification or password recovery. Campaign and daily scores are personal progress; Workshop scores are checked by replaying the submitted action sequence on the server. Published chambers and leaderboards are stored on the same local server.

### API reference

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/session` | Read the signed-in operative and saved progress. |
| POST | `/api/register` | Create an account using a username and password. |
| POST | `/api/login` | Validate credentials and establish a session cookie. |
| POST | `/api/logout` | Invalidate the session and clear the cookie. |
| PUT | `/api/progress` | Save authenticated campaign, daily, ending and achievement progress. |
| GET | `/api/workshop` | Browse published chambers and the top ten verified scores. |
| POST | `/api/workshop` | Publish a validated chamber code with a completed replay proof. |
| POST | `/api/workshop/score` | Submit a replay proof for a published chamber. |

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
    Engine --> Mechanics[Pulse gates, patrols, fragments, era rules]
    Engine --> Renderer[Cinematic, perspective or tactical Canvas renderer]
    Studio[Chamber Studio] --> Engine
    Replay[Replay Lab] --> Renderer
    UI --> Guest[Guest local storage]
    UI --> API[Node account and workshop API]
    API --> Engine
    API --> Store[Local hashed accounts, progress and workshop]
```

The engine maintains gameplay state independently of the interface and renderer. This separation makes echo replay reproducible, allows the campaign to be checked by a time-expanded search, and lets the same mechanics power custom chambers and daily challenges.

### Technology stack

| Layer | Technology |
|---|---|
| Interface | HTML5, CSS, responsive layout, native browser events |
| Game simulation | JavaScript ES modules, deterministic fixed-step state machine |
| Graphics | Canvas 2D, isometric and perspective-projected 3D geometry, image sprite atlas, interpolation |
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
  levels.mjs       Twenty chambers, secret archives, co-op and daily rotation
  render.mjs       Cinematic canvas projection and walking atlas
  studio.mjs       Custom chamber validation and share codes
  auth.mjs         Account API client
  style.css        Responsive interface
backend/
  accounts.mjs     Accounts, sessions, workshop persistence and replay verification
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

45 automated tests cover all 20 campaign solutions, two secret archive solutions, local co-op and echo protocols, legacy progression migration, era/bridge rules, workshop publication and replay validation, account persistence, Studio code compatibility and the UI entry module. The first fourteen solutions use time-expanded search; the new chambers use explicit deterministic action sequences. Both GitHub Actions workflows (tests and release) passed for v3.0.0. Full real-browser/mobile manual verification remains tracked in Issue #1.

GitHub Actions runs tests for pushes and pull requests. The release workflow publishes a new semantic-version tag only after tests pass.

## Troubleshooting

| Problem | Solution |
|---|---|
| Port 5173 is occupied | Stop the other server or use `PORT=5174 npm start` on macOS/Linux. |
| Login unavailable in downloaded HTML | Run `npm start` and open the local HTTP address; the offline build is guest-only. |
| A gate is not opening | Verify that every plate of the matching color is held at the same tick. |
| Exit remains locked | Collect all required fragments in your current loop. In co-op both operatives must enter the exit. |
| Era shift blocked | Step off an era gate or bridge before shifting. |
| Workshop unavailable | Start the same Node server; sign in to publish or submit a verified score. Offline sharing via chamber codes still works. |
| Existing guest progress seems missing | Use the same browser profile and origin as before; account progress is separate. |
| Mobile or browser-specific issue | Include device, browser, chamber, steps to reproduce and expected behavior in the [issue tracker](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/issues). |

**Known verification gap:** [Issue #1](https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION/issues/1) tracks a full real-browser and mobile playthrough. The automated tests and expanded UI-contract checks pass, but this does not replace cross-browser manual QA.

## Credits

Created by Sathvik Kasanagottu. Game-specific environment and character artwork created for EchoShift, including the four-frame walking atlas. No copied game art or music is embedded.

