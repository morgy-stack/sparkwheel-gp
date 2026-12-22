# Sparkwheel GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/morgy-stack/sparkwheel-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/morgy-stack/sparkwheel-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original pseudo-3D kart racer for the desktop browser: plain static files, no libraries, no
network requests, no image or audio files (all art is drawn and all sound synthesised in code).

- **3 circuits**: Sunpetal Bay (seaside), Ember Dunes (desert canyon), Frostpine Pass (snow),
  each with a dirt shortcut that only pays off if you hold your line, boost pads and three rows of
  item boxes.
- **8 karts** on a starting grid, 3 laps, a three-light countdown with a launch boost.
- **Drifting**: hop into a drift, hold it through the bend, and release for a mini-turbo; the
  sparks go blue, then orange, then purple as the charge builds.
- **5 items**, weighted by race position so the back of the pack gets the comeback items:
  Turbo Pepper (boost), Goo Puddle (dropped trap), Bolt Puck (straight shot), Seeker Comet
  (homes in on the kart ahead of you) and Bubble Shield (blocks one hit). A hit spins you exactly once.
- HUD: lap counter, race position, item slot with roulette, standings, minimap, speed and drift
  meter. A results table follows the finish, then race again or move to the next circuit.

## Controls

| Action | Keyboard | Mouse |
| --- | --- | --- |
| Accelerate / brake | ↑ / ↓ or W / S | |
| Steer | ← / → or A / D | move the mouse left / right |
| Hop & drift | Shift (or K) | right button |
| Use item | Space (or J) | left click |
| Pause | P / Esc | |
| Mute | M | |

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

`?demo=0|1|2` watches the player's kart race itself; `?shot=cover|grid|chaos|finish|title`
renders the screenshot scenes (see `tools/capture.sh`).

## Layout

`game/src/` holds one job per file: `race.js` (the simulation step), `kartPhysics.js`,
`rivalAI.js`, `items.js`, `lapTracker.js`, `trackData.js` and `trackBuilder.js` (circuits),
`groundRenderer.js` (Mode-7 ground and sky), `sceneRenderer.js` and `kartModel.js` (3D objects),
`spriteFactory.js`, `particles.js`, `hud.js`, `itemIcons.js`, `menus.js`, `input.js`, `audio.js`,
`camera.js`, `shotDirector.js` and `main.js` (game loop and screens).

`main.ts` hands the game in for make.fun: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
