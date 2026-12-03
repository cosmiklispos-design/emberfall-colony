[![make.fun](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200) [![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/cosmiklispos-design/emberfall-colony/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200) [![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/cosmiklispos-design/emberfall-colony/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)

# Emberfall Colony

A top-down colony sim for the [make.fun best colony sim bounty](https://make.fun/bounty/best-colony-sim-game-20261203-0200). Five settlers found Emberfall on the ember frontier. Build farms, mines, lumber camps, houses and workshops, keep your settlers fed through four seasons, and grow the settlement — or watch the last ember fade.

## How it plays

- **Named settlers, visible work** — Mira, Bram, Sef and the rest walk to jobs, chop timber, mine stone, farm plots and haul goods back to the stockpile. Their names show above them while they work.
- **Build menu over the map** — press `B`, pick a building (keys `1`–`6`), click a meadow plot to found it. A settler walks over and builds it.
- **Resources with counts** — Wood, Stone, Food and Gold across the top bar, with a day and season readout (5 days a season: Spring, Summer, Autumn, Winter) and a sun track for the day.
- **Dawn matters** — each dawn the colony eats, and most mornings bring an event: a trader, a bumper harvest, a storm, a wandering settler, or wolves. Food runs out for two days and settlers start leaving; lose them all and the colony falls.
- **Winter bites** — farms grow half as much food in Winter, so stock up in Autumn.

## Controls

| Key / mouse | Does |
| --- | --- |
| Click a plot | Select it — see what is there in the sidebar |
| `B` | Open / close the build menu |
| `1`–`6` | Pick Farm, Mine, Lumber Camp, House, Workshop, Well |
| Click a plot with a building picked | Found it there (Mines go on rock plots) |
| `F` | Cycle game speed 1× / 2× / 3× |
| `Space` / `P` | Pause / resume (also starts and restarts) |
| `Esc` | Close the menu / clear the selection |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain static files under `game/` — no build step, no network request. `main.ts` (Node 22, standard library only) hands it in: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.

## Screenshots

`shots.json` stages the three scenes (`?shot=start|play|end` with `&seed=7`): the founding, a working colony with the build menu open, and the fall. `tools/shot.mjs` takes them with headless Chrome over CDP.
