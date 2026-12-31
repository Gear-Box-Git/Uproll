# Uproll

A ship combat game where the sea aims your guns. Fire as the swell lifts your side and you hit sails. Fire level and you hit guns. Fire as it drops and you hit the hull. Win ships, take their planks, and nail them onto your own.

## Play
Unzip the Windows build and run `Uproll.exe`. Nothing to install. It only goes online if you choose **Play with friends**.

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

## Play with friends
Up to four captains, each on their own computer with the same version of Uproll.

1. The host picks **Play with friends**, **Host a game**, **Invite a friend**, and sends the code it copies.
2. The friend picks **Join a game**, pastes the invite, and sends back the reply code it copies.
3. The host pastes the reply. Repeat for each friend, then **Set off**.

- **Battle:** captain against captain. The last one afloat wins the round. Everyone has the same hull and can fit any parts.
- **Campaign:** the whole game together, from the Nursery to Madame Largo and the Long Way Round. The host leads at sea and plans the course. Everyone brings home every plank, and between voyages everyone builds on their own ship in the harbour, then presses **Ready**.

For the campaign you have a second captain, saved apart from the one you play alone. Under **Your captain** you can start a new one or copy your own. The host's chart decides which waters are open, and friends who sail along get those waters too. A voyage is saved on every computer at each choice between home and the next ship, so any of you can host and carry on from there. Someone who joins while you are at sea waits in harbour and sails on the next voyage.

It works on one home network or over the internet. The game goes straight between the players' computers and is encrypted. Making a code asks a public address service (Cloudflare or Google STUN) how the computer looks from outside, so a code holds your internet address: send it only to people you trust. Some work, school and phone networks block direct games.

## Code
- `src/sim`: the whole game as rules, with no drawing. Numbers to tune are in `data.js`.
- `src/view`: pictures, all built from code. `src/audio`: sound and music, all synthesised.
- `src/ui`, `src/tutor.js`, `src/input.js`, `src/main.js`: menus, lessons, controls and the main loop.
- `src/sim/match.js`: the rules for games with friends. `src/net`: invite codes, the line between players, and keeping every copy in step.
- `electron`: the desktop window.

## Test
- `npm test`: rules, saves, and full voyages through every water.
- `npm run duel`, `npm run campaign`: robot captains, for tuning fights and the economy.
- `node tools/build.mjs --dev`, then `node tools/menus.mjs`: works every menu with mouse, keyboard and a pretend controller, and checks the layout at eight window sizes.
- `node tools/newcomer.mjs good` (or `sinker`, `runaway`, `idle`, `nobrace`, `pad`...): plays the first voyage with real key presses and prints every lesson the game gives.
- `node tools/build.mjs --dev`, then `node tools/voyage-shots.mjs` or `node tools/scenes.mjs a`: play the real game in headless Chrome and save pictures to `shots/`.
- `node tools/levels.mjs` measures the sound (build with `--dev` first), `node tools/drums.mjs` checks the drums against the roll.
- `node tools/build.mjs --dev`, then `node tools/friends.mjs battle 3` or `node tools/friends.mjs fleet 2 85 nursery --end`: several copies of the real game join by code and play. `node tools/crews.mjs` tunes those fights with robots, and `node tools/crews.mjs campaign` sails the whole campaign with one to four.

## Build and release
GitHub Actions builds the Windows game (`.github/workflows/windows.yml`). Nothing needs building on your own PC.
- Every pull request and every change to `main` is tested, packaged, then opened and closed on Windows. The finished `Uproll-Windows.zip` and single-file `Uproll.exe` are at the bottom of the run's page for 90 days.
- To publish, raise the version in `package.json` and `src/main.js`, merge, then open Actions > Windows build > Run workflow, tick **Publish a release** and run it on `main`. A version that is already out is never replaced.

See `docs/PROGRESS.md`, `docs/DECISIONS.md` and `docs/SOUND.md`.
