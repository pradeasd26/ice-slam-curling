# ice-slam-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/pradeasd26/ice-slam-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/pradeasd26/ice-slam-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Ice Slam Curling** — a festival-night curling game on a frozen lake, drawn entirely in code on a single 2D canvas. You play Red against an AI Yellow in a three-end match: aim from the hack, pull back to set power, release, and hold **S** to sweep the stone into the house.

![Ice Slam Curling](screenshots/1-cover.jpg)

## How to play

- **Aim**: move the mouse — the red dashed line shows the path from the hack and the landing circle.
- **Power**: hold the left mouse button and drag, then release to throw.
- **Sweep**: hold **S** while the stone is sliding to reduce its curl and carry it further.
- **Mute**: press **M**.
- Hammer: the team that did not score throws last. Closest stone to the button scores.

## Run it

```sh
node serve.ts
```

Then open <http://localhost:8080>. No dependencies: the game is plain ES modules in `game/` (physics, AI, audio and rendering are all hand-written), served by a tiny Node 22 static server.

## Build the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`. Run the tests with `node --test tests/game.test.mjs`.

## What is inside

- `game/` — the playable game: `index.html`, `src/main.mjs` (loop, input, flow, HUD state), `src/render.mjs` (camera, ice, house, stones, sweepers, night-festival backdrop and HUD), `src/physics.mjs` (friction, curl and collisions), `src/ai.mjs` (grid search over angle and weight with the real physics), `src/audio.mjs` (WebAudio sound effects), `src/demo.mjs` (scripted demo scenes).
- `screenshots/` — four captures of the real game: cover, aiming, sweeping and the end-of-end score card.
- `tests/` — physics, rules and demo regression tests.
- `serve.ts`, `main.ts`, `vendor/` — local server and hand-in builder.

## License

MIT — see [LICENSE](LICENSE).

<sub>Entered on [make.fun](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
