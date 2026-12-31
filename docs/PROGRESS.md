# Progress log

## 1. Combat rules
- The simulation (`src/sim`) runs without a screen. `tools/duel.mjs` sails robot captains against every rival to measure fight length and damage.
- Snipe: a good robot sinks it in 38 s and claims it in 63 s. People are slower at lining up, which puts them near the concept's 45 s and 90 s.
- Kettle could not be sunk at first, because low shots bounce off and level shots stopped mattering once its guns were gone. Level shots now carry on into the hull after that, and a stunned Kettle takes full hull damage.

## 2. Pictures
- Sea, sky, ships and effects are all built in code. First screenshots sat close to the concept, but shade tones were too dark and shadows were striped. Both fixed.

## 3. Bug hunt
- 1,800 seeded robot voyages now all finish. The stuck ones were partly the robot dithering between two prizes, and partly real: a fleeing Snipe could be chased for ever. Now a runner left unhit for 40 seconds gets away.
- `tests/voyage.test.mjs` holds one test for each way a voyage used to go wrong, plus careless play on every fit of parts.
## 4. Feel
- A second robot captain (`human` in `tools/bot.mjs`) sees late, steers with keys, fires late and forgets to brace. All tuning now uses it: `tools/dance.mjs` measures the rhythm of a fight, `tools/voyages.mjs` sails whole voyages with likely kit.
- The camera sits over the left shoulder. Our ship is always on the right and the rival always clear on the left, checked at every bearing with `tools/bearings.mjs`. `tools/reel.mjs` lays frames out in order.
- Rivals steer clear of us, take turns to fire, go about if nobody's guns have borne for five seconds, and hurry back if they fall behind. A Snipe only bolts when left alone.
- Ropes swing our ship out before drawing it in, at a gentle speed. Before, it could cut through the prize.
- Going home in the middle of a fight takes a long, steady run at the light. Robots kept leaving captains by accident.
- Second pass, picture by picture against the concept art: ragged hull foam and streaked wakes, fatter foam crescents, clean two-tone shadows, chunky crew who haul, duck at the rail and cheer, masts that snap and leave sails draped over the rail, holes that pour water, a brush cabin for the Combs, candles for Hush, a loaf shop for the Bakery, gold for captains, and a harbour crane that rolls along the quay.
## 5. First ten minutes and menus
- `tools/newcomer.mjs` plays the first voyage badly on purpose: sails away, never fires, never braces, sinks instead of claiming, ignores the choice. Lessons are now a list in order of urgency that return if ignored and always name the key for the device in use.
- A key that closed a menu also counted as an order in the same frame, so Space on "Carry on" braced the ship. Fixed, and `tools/menus.mjs` now guards against it.
- Steering straight at a wreck at full sail circled it for ever, because the pickup reach was smaller than the turning circle. Reach is wider and the choice waits up to 20 seconds while planks are floating nearby.

## 6. Merge and 1.0.1
- All five strands of work merged. 47 tests pass. Human-like robots get home from 144 of 150 voyages across the five waters, and beat Largo in 23 of 27 tries.
- Watched the boss fight, the claim and the ending in the real game. Fixed the plank count on the ending screen, names overlapping when a new water appears at a choice, where "Brace!" sits, and gave new players four seconds to see their first shots land.
- `node tools/package.mjs` makes the Windows build. The packaged game code was run in desktop Electron on Linux. The Windows exe itself has not been run by us.

## 7. Aiming lines (1.1.0)
- Player feedback: the roll dial was distracting and too arcadey. It is gone. Pale arcs now run from each gun to where the shot will land, and rise and fall with the ship, much like the broadside aim in Assassin's Creed.
- The lines and the shots share one calculation, `World.aim`, and a test checks they agree. The lines leave out the lead on a moving ship, so they end on the part of her that will be hit.
- They are faint while that side loads, fall short into the sea when a ship is out of reach, fade into the fog around a hidden Hush, and go away when there is nothing to aim at. Settings can hide them.

## 8. Straight guns and a ship that earns its patches (1.2.0)
- Player feedback: too much auto aim. Our guns now fire straight out from the side. Each gun hits whatever is on its own line, and shots carry the ship's own motion. Rivals still point their guns, as before.
- Rebalanced with the human-like robot: faster shot (150 m/s, so a crossing ship needs only a little lead), 1.25 damage, never fewer than two working guns, guns mend faster in a fight, softer Pan and a weaker Hush, crates hurt less, and the helm tips the ship further on the flat Pan.
- She starts neat: red planks, one yellow stripe, plain sails. Each repair at sea nails on boards from the ships you robbed. The harbour mends the rest with odd timber, and torn sails come back with squares of cloth. It is all kept in the save (`mends` in `profile.js`).

## 9. Playing with friends (1.3.0)
- Up to four players, in battles or voyages together. Alone, the game plays exactly as before: 48 sets of robot fights gave the same numbers before and after.
- Tested with pretend lines (90 ms each way, 30% of packets lost, four players at different frame rates), with real copies of the game joined through the menus, and between two simulated home routers, including a reply pasted more than three minutes late.
- Robots: a battle round lasts about 50 seconds. Two or four robots get home from most voyages, except Largo's Deep, where about half do.

## 10. A solid home island
- Player feedback: rivals sailed straight through home. In 160 robot fights held beside the island they spent 495 seconds inside it. Now none do: they steer round it, and the shore stops anything that drifts in.
- `node tools/ashore.mjs` counts it, and `node tools/shore-shot.mjs snipe` takes pictures.

## 11. The campaign with friends (1.4.0)
- Voyages together became the whole campaign: lessons, harbour, parts, thicker hulls, every water and captain, Largo, the ending, the Long Way Round and the tide.
- Robots play it from a bare ship to Largo with one to four captains, usually in 6 to 14 voyages and one to two hours, about the same as alone, also when every voyage is broken off and carried on from the save.
- `node tools/friends.mjs fleet 3` joins three real copies through the menus and goes through harbour, voyage, building, saving, carrying on and the ending. For Largo it skips ahead and starts the fight nearly won.

## Known shortfalls
- The harbour shows only your own ship. Friends' ships are a list with their parts.
- Games with friends have not been played by people, or between two real homes. Some networks (many phones, some offices and schools) block direct games, and there is no relay to fall back on.
- A friend who loses the line can't rejoin a fight that is under way. They wait in harbour for the next one, or the host can call everyone back and carry on from the last choice.
- The music has been measured but we have not heard it.
- Not yet tried with a physical controller. We have not run the Windows build ourselves.
- The Pan is the slowest water. A robot needs about 17 minutes a voyage, because a flat sea makes you swing the guns by hand.
- Sinking your very first ship brings home too few planks for a part, so it takes a second ship.
- Hush's faces overlap a little while half faded. The harbour cards cover part of the ship.
