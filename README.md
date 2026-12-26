# Uproll

A ship combat game where the sea aims your guns. Fire as the swell lifts your side and you hit sails. Fire level and you hit guns. Fire as it drops and you hit the hull. Win ships, take their planks, and nail them onto your own.

## Play
Unzip the Windows build and run `Uproll.exe`. Nothing to install, and it never uses the network.

From source, with Node 22 or newer: `npm install`, then `npm start`.

| | Keyboard and mouse | Controller |
|---|---|---|
| Steer | A, D | Left stick |
| Full sail, half sail | W, S | A, B |
| Look | Mouse, or Q and E | Right stick, LB and RB |
| Fire | Left click or F | RT |
| Brace | Space or right click | LT |
| Patch a hole | R | X |
| Pause | Esc | Start |

Left alone, the view follows the nearest rival. Keys can be changed in Settings.

## Code
- `src/sim`: the whole game as rules, with no drawing. Numbers to tune are in `data.js`.
- `src/view`: pictures, all built from code. `src/audio`: sound and music, all synthesised.
- `src/ui`, `src/tutor.js`, `src/input.js`, `src/main.js`: menus, lessons, controls and the main loop.
- `electron`: the desktop window.

## Test
- `npm test`: rules, saves, and full voyages through every water.
- `npm run duel`, `npm run campaign`: robot captains, for tuning fights and the economy.
- `node tools/build.mjs --dev`, then `node tools/menus.mjs`: works every menu with mouse, keyboard and a pretend controller, and checks the layout at eight window sizes.
- `node tools/newcomer.mjs good` (or `sinker`, `runaway`, `idle`, `nobrace`, `pad`...): plays the first voyage with real key presses and prints every lesson the game gives.
- `node tools/build.mjs --dev`, then `node tools/voyage-shots.mjs` or `node tools/scenes.mjs a`: play the real game in headless Chrome and save pictures to `shots/`.
- `node tools/levels.mjs` measures the sound (build with `--dev` first), `node tools/drums.mjs` checks the drums against the roll.

See `docs/PROGRESS.md`, `docs/DECISIONS.md` and `docs/SOUND.md`.
