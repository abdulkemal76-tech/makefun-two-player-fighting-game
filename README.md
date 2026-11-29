# Silat Senja: Duel di Pasar Malam

[![make.fun bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/abdulkemal76-tech/makefun-two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/abdulkemal76-tech/makefun-two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

A two-player pencak silat fighting game set at an Indonesian night market at dusk. Entry for the [make.fun bounty "Make the best two-player fighting game"](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

## The duel

**Bara** (red sash, Jurus Harimau) faces **Bayu** (blue sash, Jurus Garuda) between the stalls of a pasar malam — string lights overhead, satay smoke in the air, a kite seller's stall waiting to be smashed.

- **Two players, one keyboard.** Player 1: WASD to move, F light / G heavy, Q/E switch stance, J Jurus. Player 2: arrow keys, K light / L heavy, `,`/`.` switch stance, M Jurus. Hold back to block. Mouse works for the menus.
- **Stance + Flow system.** Three kuda-kuda (Rendah / Tengah / Tinggi), each with its own reach, speed and move set. Landing hits in rhythm builds Flow; a full Flow meter unlocks a signature Jurus — a named finishing combination. Whiff a Jurus and your Flow drains while you stand open.
- **Breakable stalls.** Knock your opponent into a stall and it shatters for bonus damage in a shower of goods.
- **Best of 3 rounds**, 60-second timer, health bars, round pips, winner screen and rematch.

## Play it

Serve `game/` with any static server and open `index.html` in desktop Chrome — it plays fully offline, no network requests. Sounds are synthesised with WebAudio.

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Screenshot staging: `?shot=start|play|end&seed=N` jumps to a real game state (title, mid-duel, winner screen).

## Files

- `game/` — the playable game (plain HTML + ES modules, no build step, no libraries)
  - `src/game.js` — game loop, rounds, HUD, screens, `?shot=` staging
  - `src/fighters.js` — fighter state, movement, attacks, blocking, Jurus
  - `src/stances.js` — the three kuda-kuda, Flow rules, Jurus Harimau / Jurus Garuda
  - `src/stage.js` — night-market rendering, stalls, particles, fighter + HUD drawing
  - `src/audio.js` — WebAudio synth (hits, gong, market murmur)
  - `src/input.js` — keyboard mapping for both players + mouse
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — real renders of the game's own code

## License

MIT — see [LICENSE](LICENSE).
