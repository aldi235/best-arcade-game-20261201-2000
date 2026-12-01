# VOID HARVEST

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![make.fun rank](https://make.fun/badge/best-arcade-game-20261201-2000/aldi235/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![make.fun reward](https://make.fun/badge/best-arcade-game-20261201-2000/aldi235/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original arcade harvester built for the [best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000) bounty on make.fun.

## The game

Fly your harvester through a spore nebula. Catch glowing **green spores** to score — chain them without a miss to raise your **combo multiplier**. Grab a **golden nova** for 250 points and a **shield ring** to survive one hit. Dodge **void mines** and **shards**: one hit costs a life. You have 3 lives; each wave you clear spawns faster, denser hazards.

- **Score** at the top, **lives** in the top-left corner, **wave number** top-right, combo shown under the score.
- **Dash** (SPACE / click) bursts through danger with a short cooldown — shown as a bar at the bottom-left.
- **Game over** shows your final score, wave reached and best combo. ENTER restarts instantly.
- WebAudio synth bleeps (no audio files), particle bursts, screen shake, a scrolling starfield and a nebula backdrop — everything drawn in code, no external assets, no network requests.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys or mouse | Fly |
| SPACE / click | Dash (brief invulnerability) |
| ENTER | Start / restart instantly |
| M | Mute / unmute |

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome, e.g. `node serve.ts` (not included) or `python3 -m http.server` from `game/`. Or open the file directly — it needs no network.

## Files

- `game/index.html` — page shell, HUD and overlay
- `game/style.css` — cabinet styling, HUD, overlay
- `game/audio.js` — WebAudio synth sounds (collect, nova, dash, hit, wave, game over)
- `game/entities.js` — seeded RNG, starfield, spores, mines, shards, particles
- `game/game.js` — game loop, input, waves, scoring, HUD, screens, screenshot modes
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game in Chromium (title, mid-wave play, game over)

## Build the hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Run it twice and diff the outputs — both runs must be byte-identical.

## License

MIT — see [LICENSE](LICENSE).
