# Emberdeep — a lantern maze

![bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/mietrea519-cyber/best-maze-game-entry/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/mietrea519-cyber/best-maze-game-entry/reward.svg)

An entry for the [make.fun "Make the best maze game" bounty](https://make.fun/c/best-maze-game-20261212-1200).

Eight sunken procedural mazes. One lantern, always dying. Carry the light
down through Verdigris Halls, the Emberdeep, Violet Gloom and beyond to the
glowing exit beacon — before the dark takes you.

- **A map that fills as you go** — the sidebar map reveals cell by cell as
  your lantern explores; the exit beacon is always marked on it.
- **Timed and counted** — every run shows its clock (against par), move
  count and score; depth-complete screens award up to three stars.
- **Tools that change the route** — brass keys open locked gates that bar
  the short way, a compass pulse (C, −25 score) lights a trail to the exit
  or the key you need, and oil flasks feed the lantern.
- **Wrong turns cost** — thorn traps add +4 seconds, the lantern drains
  toward a game over, and embers (+150, +500 for them all) make detours pay.
- **Keyboard and mouse** — arrows/WASD walk with smooth gliding; click any
  corridor and the bearer pathfinds there.
- **Original everything** — procedural mazes, hand-drawn canvas art, and
  WebAudio-synthesized sound. No libraries, no assets, no network.

## Play

Serve `game/` with any static server and open it in a desktop browser:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

## Layout

- `game/index.html` — the page; `game/src/` — one module per job
  (maze generation, pathfinding, renderer, minimap, HUD, screens, audio…)
- `screenshots/` — real renders of the game (see `shots.json`)
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program
