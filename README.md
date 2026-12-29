# curling-20261229-0702

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/stfu-onad/curling-20261229-0702/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/stfu-onad/curling-20261229-0702/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**House & Hammer** — a complete curling game seen from above, in plain
static files with no build step and no network requests. Draw, guard,
raise and take out on pebbled ice: stones slide with friction, curl
late as they slow, collide elastically, and sweeping visibly carries a
stone farther while straightening its line, leaving a frosty brush
trail. Full match rules: 8 stones a side per end, hammer to the team
that did not score, blank ends keep the hammer, free-guard-zone
protection, extra end if tied. Play a match against a rival skip
(Club / Pro / World) that reads the house and calls draws, guards and
takeouts, a quick 4-end game, 2-player hotseat, or practice draws
scored by ring. Synthesised WebAudio rink sounds (rumble, granite
clack, brush swish), keyboard + mouse controls, on-screen scoreboard
with per-end scores, hammer and stones in hand.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand in / build the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node tests/physics.test.mjs
```

Controls: mouse aims (←/→ fine-tune), weight slider or W/S, Q/E set
the handle, Space delivers — then hold Space or the mouse to sweep.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
