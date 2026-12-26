# AURALIS — Wilds of the Sunken Crown

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/xexdartono-prog/makefun-best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/xexdartono-prog/makefun-best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

An original open-world game for the [make.fun](https://make.fun/bounty/best-open-world-game-20261224-0000)
"best open world game" bounty. New to make.fun? Join with referral
[6k6wxasr](https://make.fun/r/6k6wxasr).

You are Wren Solace, ranger of Auralis: six districts around a drowned crown.
Cross the whole continent on foot or by dune skimmer — Coral Port, Mistwood
Hollow, the Jade Highlands, Crystal Falls, the Obsidian Barrens, Windmill
Flats, and the Sunken Crown itself in the middle of the lake.

## Play

Open `game/index.html` in desktop Chrome (any static server works; no network
requests, no build step). Or hand the entry in locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- **W A S D / arrows** — move / drive · **Shift** — sprint / boost
- **E** — talk, ring bells, use the altar · **F** — ride / leave the skimmer
- **M** — world map with the gold route · **click** — drop a waypoint
- **wheel** — camera zoom · **H** — handbook · **P** — pause · **X** — clear waypoint

## The world

- A seeded 3600×2600 continent: biomes, a river, a lake ring with plank
  bridges and a stone causeway, dirt roads, and a route graph the gold line
  follows (Dijkstra over landmark junctions).
- A six-task quest chain that crosses every district: tide-medicine delivery,
  five sunshards, a stranded cartographer rescue by skimmer, three bell
  towers, and the altar of the Sunken Crown.
- Townsfolk with names and lines, 40 lore motes, 7 discoverable landmarks,
  day cycle from dawn to firefly night, passing rain, swimming, stamina,
  coins, a circular minimap, compass, satchel and synthesized WebAudio music
  and foley. No assets, no libraries — everything is drawn and sounded in code.

## Layout

- `main.ts` — Node 22 entry program; copies `game/` + `screenshots/` to the
  output and writes `dossier.json` via `vendor/makefun-game.ts` (kit copy).
- `game/src/world.js` — continent generation, biomes, roads, routing.
- `game/src/quests.js` — townsfolk and the quest chain.
- `game/src/render.js` — terrain painting and the living frame.
- `game/src/hud.js` — quest card, minimap, world map, screens.
- `game/src/main.js` — game loop, movement, vehicle, interactions.
- `game/src/audio.js`, `game/src/input.js`, `game/src/random.js` — sound,
  keyboard/mouse, seeded randomness.

MIT licensed. Screenshots in `screenshots/` are real renders of the game.
