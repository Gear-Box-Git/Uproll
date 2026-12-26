# Progress log

## 1. Combat rules
- The simulation (`src/sim`) runs without a screen. `tools/duel.mjs` sails robot captains against every rival to measure fight length and damage.
- Snipe: a good robot sinks it in 38 s and claims it in 63 s. People are slower at lining up, which puts them near the concept's 45 s and 90 s.
- Kettle could not be sunk at first, because low shots bounce off and level shots stopped mattering once its guns were gone. Level shots now carry on into the hull after that, and a stunned Kettle takes full hull damage.

## 2. Pictures
- Sea, sky, ships and effects are all built in code. First screenshots sat close to the concept, but shade tones were too dark and shadows were striped. Both fixed.

## 3. First ten minutes and menus
- `tools/newcomer.mjs` plays the first voyage badly on purpose: sails away, never fires, never braces, sinks instead of claiming, ignores the choice. Lessons are now a list in order of urgency that return if ignored and always name the key for the device in use.
- A key that closed a menu also counted as an order in the same frame, so Space on "Carry on" braced the ship. Fixed, and `tools/menus.mjs` now guards against it.
- Steering straight at a wreck at full sail circled it for ever, because the pickup reach was smaller than the turning circle. Reach is wider and the choice waits up to 20 seconds while planks are floating nearby.
