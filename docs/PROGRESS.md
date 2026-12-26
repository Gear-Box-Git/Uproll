# Progress log

## 1. Combat rules
- The simulation (`src/sim`) runs without a screen. `tools/duel.mjs` sails robot captains against every rival to measure fight length and damage.
- Snipe: a good robot sinks it in 38 s and claims it in 63 s. People are slower at lining up, which puts them near the concept's 45 s and 90 s.
- Kettle could not be sunk at first, because low shots bounce off and level shots stopped mattering once its guns were gone. Level shots now carry on into the hull after that, and a stunned Kettle takes full hull damage.

## 2. Pictures
- Sea, sky, ships and effects are all built in code. First screenshots sat close to the concept, but shade tones were too dark and shadows were striped. Both fixed.

## Bug hunt
- 1,800 seeded robot voyages now all finish. The stuck ones were partly the robot dithering between two prizes, and partly real: a fleeing Snipe could be chased for ever. Now a runner left unhit for 40 seconds gets away.
- `tests/voyage.test.mjs` holds one test for each way a voyage used to go wrong, plus careless play on every fit of parts.
## 3. Feel
- A second robot captain (`human` in `tools/bot.mjs`) sees late, steers with keys, fires late and forgets to brace. All tuning now uses it: `tools/dance.mjs` measures the rhythm of a fight, `tools/voyages.mjs` sails whole voyages with likely kit.
- The camera sits over the left shoulder. Our ship is always on the right and the rival always clear on the left, checked at every bearing with `tools/bearings.mjs`. `tools/reel.mjs` lays frames out in order.
- Rivals steer clear of us, take turns to fire, go about if nobody's guns have borne for five seconds, and hurry back if they fall behind. A Snipe only bolts when left alone.
- Ropes swing our ship out before drawing it in, at a gentle speed. Before, it could cut through the prize.
- Going home in the middle of a fight takes a long, steady run at the light. Robots kept leaving captains by accident.
- Second pass, picture by picture against the concept art: ragged hull foam and streaked wakes, fatter foam crescents, clean two-tone shadows, chunky crew who haul, duck at the rail and cheer, masts that snap and leave sails draped over the rail, holes that pour water, a brush cabin for the Combs, candles for Hush, a loaf shop for the Bakery, gold for captains, and a harbour crane that rolls along the quay.
## 3. First ten minutes and menus
- `tools/newcomer.mjs` plays the first voyage badly on purpose: sails away, never fires, never braces, sinks instead of claiming, ignores the choice. Lessons are now a list in order of urgency that return if ignored and always name the key for the device in use.
- A key that closed a menu also counted as an order in the same frame, so Space on "Carry on" braced the ship. Fixed, and `tools/menus.mjs` now guards against it.
- Steering straight at a wreck at full sail circled it for ever, because the pickup reach was smaller than the turning circle. Reach is wider and the choice waits up to 20 seconds while planks are floating nearby.
