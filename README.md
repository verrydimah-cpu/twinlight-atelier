# twinlight-atelier

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/verrydimah-cpu/twinlight-atelier/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/verrydimah-cpu/twinlight-atelier/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

# Twinlight Atelier — The Forger’s Alterations

You are the night restorer at a twin-light atelier where a forger alters one of each pair of paintings before dawn, and you must ring every alteration before the gallery opens.

![Twinlight Atelier — the gallery wall](screenshots/1-cover.jpg)

Six paintings hang in pairs under the twin lamps: the **ORIGINAL** on the left, the forger’s **ALTERED COPY** on the right. Somewhere between them, details have been stolen, repainted, moved or invented. Click either panel to ring an alteration in gold; ring them all before the four-minute dawn clock runs out.

## Features

- **Six hand-painted scenes, all procedural** — every harbor, teapot, lantern and snowman is drawn on canvas in code. No image files, no fonts, no network requests; the game runs fully offline.
- **44 alterations** of varied kinds: objects missing or added, colours changed, counts altered, patterns redrawn, clock hands reset.
- **A proper gallery HUD** — “3 of 7 alterations found — 4 remain”, find pips, dawn countdown, score, false-ring tally and three hints per painting (a hint pulses a ring near a hidden alteration, for −100 points).
- **Forgiving but tense scoring** — finds pay 200+ with a speed bonus and a dawn bonus for time to spare; a false ring costs 75 points and 5 seconds. Stars (1–3) reward clean, quick, hint-free restorations.
- **The loupe** — hold Shift (or toggle it) for a ×2 magnifying glass over either painting.
- **Keyboard play** — arrow/WASD crosshair with a mirrored marker on the twin panel, Space to ring.
- **Synthesized sound** — WebAudio chimes, thuds, hint shimmers, a completion fanfare and a soft ambient pad. No audio files.
- **Campaign progression** — paintings unlock in sequence, best scores and stars persist, and dawn brings a rank from Lamp Lighter to Master of the Twin Light.

## How to play

- **Mouse:** click a painting card to begin, then click either panel where the two pictures disagree. A correct ring appears in gold on **both** panels; a wrong click leaves a red ripple.
- **Keyboard:** `1`–`6` choose a painting, arrows/WASD move the crosshair, `Tab` swaps panels, `Space`/`Enter` rings, `H` hint, `P` pause, `R` restart, `L` loupe, `M` mute, `Esc` pause/gallery.
- **Loupe:** hold `Shift` while hovering a panel to inspect it at ×2.
- Finish a painting to unlock the next. If dawn breaks first, retry — the forger keeps office hours.

## The paintings

1. **Harbor at Dusk** — 7 alterations. The lighthouse lamp burns the wrong colour…
2. **Conservatory Tea** — 7 alterations. Tea for two, poured at four; the clock disagrees.
3. **Night Market** — 8 alterations. Lanterns, spice and oranges — and a drum that walked away.
4. **Observatory Roof** — 7 alterations. The astronomer swears the comet was not there at supper.
5. **Bakery Window** — 7 alterations. Warm bread, a sleeping cat, one loaf short of a dozen.
6. **Alpine Cabin** — 8 alterations. Snow, woodsmoke, and a deer dressed for the weather.

## Run it

Requires Node 22 (standard library only — nothing to install).

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

Headless logic tests:

```sh
node smoke.mjs
```

Rehearse the make.fun hand-in (copies `game/` and `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/` — the static game: `index.html` plus ES modules in `game/src/` (`scenes.js` paints the six pictures and lists their alterations, `engine.js` is the pure, testable game logic, `audio.js` synthesizes every sound, `main.js` is the canvas UI).
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` is the make.fun dossier library, copied unchanged.
- `serve.ts` — a tiny static server for `game/` on port 8080.
- `smoke.mjs` — headless tests over the engine and scene data.
- `screenshots/` — four 1280×720 renders (`?shot=cover|play|scene|complete` reproduces them deterministically).

## License

MIT — see [LICENSE](LICENSE).

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
