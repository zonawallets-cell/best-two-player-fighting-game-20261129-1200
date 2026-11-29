# Ember & Iron — Clash at the Ember Forge

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zonawallets-cell/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zonawallets-cell/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

[![make.fun](https://img.shields.io/badge/make.fun-bounty-orange)](https://make.fun)
[![Bounty](https://img.shields.io/badge/bounty-Make%20the%20best%20two--player%20fighting%20game-blue)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

A complete, original two-player fighting game that runs offline in a desktop
browser from static files — no network, no downloads, no borrowed characters.

**Rue Ember**, the Ember Calligrapher, faces **Bram Ironhide**, the Scrapyard
Brawler, in the Ember Forge. Best of 3 rounds, 60 seconds on the clock.

## How to play

| | P1 — Rue Ember | P2 — Bram Ironhide |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch | S | ↓ |
| Light attack | F | K |
| Heavy attack | G | L |
| Special (50 meter) | H | ; |
| Block | Hold away from your foe | Hold away from your foe |

Mouse: click FIGHT, HOW TO PLAY, pause and rematch buttons. `Esc`/`P` pauses,
`M` toggles sound, `Enter` starts and rematches.

## The fight

- **Light** — fast, short reach: poke, interrupt, build meter.
- **Heavy** — slow, long reach, big knockback and screen shake: punish whiffs.
- **Special** — Rue hurls a fireball; Bram slams a ground shockwave. The two
  projectiles cancel each other in a CLASH when they meet mid-screen.
- **Block** — hold away: chip damage only, no hitstun. A blocked heavy is safe;
  a whiffed heavy is a free punish.
- Hitstop, hit sparks, damage numbers, drifting forge embers, synthesized
  WebAudio sound effects and a forge-groove music loop.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Requires Node.js 22.18+. Screenshots are staged by the game's own engine
(`game/src/shots.js`) — see `shots.json` for the four scenes.

## Entry

Built for the make.fun bounty
[Make the best two-player fighting game](https://make.fun/c/best-two-player-fighting-game-20261129-1200).
`main.ts` hands the game in; `vendor/makefun-game.ts` is the kit's copy, unchanged.
Licensed MIT.
