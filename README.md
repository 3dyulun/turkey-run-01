# Gobble Escape — A Turkey's Thanksgiving Break

[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01) [![rank](https://make.fun/badge/turkey-run-game-01/3dyulun/turkey-run-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01) [![reward](https://make.fun/badge/turkey-run-game-01/3dyulun/turkey-run-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

A [make.fun](https://make.fun/bounty/turkey-run-game-01) `turkey-run-game-01` entry. A turkey is on the run from becoming
Thanksgiving dinner: outrun the farmer across the farmyard, the barn and the
kitchen, dodge his thrown carving knives, mind the oven and the stove, and
hide in the haystacks — but not for too long, or he digs you out. Reach the
forest gate at the end of the kitchen to escape.

## How to play

- **← → or A / D** — run
- **Space / ↑ / W, or click** — jump
- **↓ / S** — duck and hide in a haystack
- **P** — pause

Corn is 10 points, a golden feather is 50, and each stage cleared is 250.
Three lives; the farmer, his knives and the hot ovens each cost one.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain static files under `game/` (ES modules, canvas 2D,
WebAudio-synthesised sound, no libraries, no network requests). `main.ts`
(Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun
library (`vendor/makefun-game.ts`, copied from the kit unchanged):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, staged with
`?shot=start|play|kitchen|end&seed=N` (see `shots.json`).
