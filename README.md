# EchoShift — Temporal Research Division

**Your past is your party.**

![Version](https://img.shields.io/badge/version-1.0.0-55e4ff)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E)
![Runtime](https://img.shields.io/badge/runtime-zero%20dependencies-79e1af)

EchoShift is an original single-player sci-fi puzzle game. Record your movement in a 30-second timeline, rewind, and cooperate with the echoes of your past selves to open gates and escape a temporal laboratory. Each chamber adds a new coordination challenge.

![Rendered gameplay — First Contact](assets/gameplay-preview.jpg)

## Quick start

Requires Node.js 20 or later. No dependency installation or API keys needed.

```bash
git clone https://github.com/sathvikkasanagpttu/ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION.git
cd ECHOSHIFT-TEMPORAL-RESEARCH-DIVISION
npm test
npm start
```

Open **http://localhost:5173**. To generate a self-contained offline HTML game, run `npm run build` and open `dist/index.html`.

## How to play

1. Move to a colored pressure plate using WASD, arrow keys, or touch controls.
2. Press **R** to record and rewind. Your previous self repeats its precise movements during the next loop, then holds its final position.
3. Activate all matching pressure plates simultaneously to open their gate.
4. Reach the green exit before the 30-second loop expires.

| Control | Action |
|---|---|
| WASD / arrows | Move |
| R | Record and rewind |
| T | Retry while keeping existing echoes |
| Z | Erase last echo |
| Space / Esc | Pause / resume |
| Touch controls | Move and control the timeline |

## Features

- Seven handcrafted chambers, each verified solvable with deterministic gameplay tests.
- Fixed-step replay engine and simultaneous multi-plate gate logic.
- Hazard tiles, echo limits, retry, rewind, undo and campaign unlocking.
- Original sci-fi lab and character art, isometric canvas rendering, animated movement, holographic trails and portal effects.
- Responsive interface with keyboard and touch controls, local progression and sound preferences.
- Dependency-free JavaScript, HTML, CSS and Node.js development server.

## Campaign

| Chamber | Challenge |
|---|---|
| 01 — First Contact | One echo, one gate |
| 02 — Double Take | Two simultaneous pressure plates |
| 03 — Relay Station | Sequential gate dependencies |
| 04 — Fault Lines | Navigate fracture hazards |
| 05 — Split Decision | Three cooperating timelines |
| 06 — Crossed Wires | Intersecting corridors and independent gates |
| 07 — The Last Second | Four echoes and the final escape |

## Architecture

```
index.html
src/
  main.mjs      # UI, inputs, fixed-step loop, progression
  engine.mjs    # Deterministic gameplay and replay state
  levels.mjs    # Seven chamber layouts
  render.mjs    # Canvas projection, sprites and effects
  style.css     # Responsive interface
assets/         # Original game art
scripts/        # Standalone HTML builder
tests/          # Engine and campaign solvability tests
server.mjs      # Local HTTP server
```

The simulation records grid positions at a fixed 180 ms interval. Each echo uses the same tick-indexed path and holds its last position after its recording ends. Gate state is computed from simultaneous player and echo positions. Rendering interpolates movement between simulation steps, so visuals do not alter deterministic game logic.

## Testing

`npm test` runs 12 automated tests covering collisions, replay fidelity, plate signaling, limits, recovery and all seven chamber solutions. `npm run build` creates the portable offline game.

## Version 1.0.0

First playable release. Includes seven chambers, complete time-loop gameplay, original environment and character art, and automated verification. The game is ready for player feedback and cross-browser testing.

## Credits

Created by Sathvik Kasanagottu. Original game-specific AI-generated environment and character artwork. No third-party game art or music is embedded.
