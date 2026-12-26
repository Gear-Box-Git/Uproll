# Sound

All synthesised live. `audio.js` is the mixer and effects, `voices.js` the instruments, `band.js` plays the tunes, `roll.js` looks ahead at the roll, `tunes.js` is the music.

## How the band follows the sea
- `roll.js` reads the ship's roll, helm and lean and works out where the next tops will be.
- The big drum is placed on the true top, less the sound card's delay. The side you look along gets the deep drum, the other side a lighter one. Higher tops are louder.
- The tune aims to finish each half roll with the drum. It may stretch a step by 22% or shrink it by 16%, no more. Past that it holds or cuts a beat.
- The Crossing's two swells make a seven-beat line, 2 + 3 + 2, with the giant on one. A tom roll announces it.
- Any warning drops the tune (not the drums) by about 7 dB for a second.
- Madame Largo's chord and scale hush the melody, and the band sits on C minor while she plays.

## Measured
`node tools/levels.mjs` (about a minute) and `node tools/drums.mjs` (no browser). Default volumes.

| | Before | After |
|---|---|---|
| Full measuring pass | never finished in 100 s | about a minute |
| Drum to true top, straight course, 95% | 3 to 8 ms, but 1307 ms in The Crossing | under 4 ms in all five |
| Same, circling at full helm (full sail) | 85 to 2773 ms | 5 to 17 ms |
| Same, weaving (full sail) | 125 to 2612 ms | 4 to 17 ms |
| Calm tunes, LUFS | -23.4 to -30.1 | -23.3 to -28.9 |
| Fight tunes, LUFS | -21.4 to -28.4 | -21.4 to -26.9 |
| Music energy above 5 kHz | up to 3.1% | under 0.3% |
| Highest peak | 1.23, clipped | 0.92, never clips |
| Warnings over fight music, best third octave | 3 to 21 dB | 11 to 27 dB |
| Third octaves a warning clears by 6 dB | 0 to 5 | 4 to 15 |
| Sources sounding, five minutes of heavy fire | not measured (2 min: peak 87) | peak 126, level from start to end |

Rendering runs 22 to 48 times faster than real time for music, and 4 to 6 times in a barrage far busier than the game.

## Still true
- If the helm is thrown over suddenly, a top can be ended early by the player. The drum then comes up to 40 ms late, and now and then one sounds for a top that was cancelled.
- The Pan and other nearly flat rolls give flat tops, where 20 to 40 ms makes no visible difference.
- Nobody has judged this by ear yet.
