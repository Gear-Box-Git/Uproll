# Progress log

## 1. Combat rules
- The simulation (`src/sim`) runs without a screen. `tools/duel.mjs` sails robot captains against every rival to measure fight length and damage.
- Snipe: a good robot sinks it in 38 s and claims it in 63 s. People are slower at lining up, which puts them near the concept's 45 s and 90 s.
- Kettle could not be sunk at first, because low shots bounce off and level shots stopped mattering once its guns were gone. Level shots now carry on into the hull after that, and a stunned Kettle takes full hull damage.

## 2. Pictures
- Sea, sky, ships and effects are all built in code. First screenshots sat close to the concept, but shade tones were too dark and shadows were striped. Both fixed.
- Second pass, picture by picture against the concept art: ragged hull foam and streaked wakes, fatter foam crescents, clean two-tone shadows, chunky crew who haul, duck at the rail and cheer, masts that snap and leave sails draped over the rail, holes that pour water, a brush cabin for the Combs, candles for Hush, a loaf shop for the Bakery, gold for captains, and a harbour crane that rolls along the quay.
