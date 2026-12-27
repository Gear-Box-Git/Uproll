# Design decisions

1. **Web technology inside a Windows app.** Three.js for drawing, Electron for the exe. One codebase, no engine licence, and the whole game can be tested automatically.
2. **The sea follows the player's beat.** The phase of the swell under the player depends on time alone. A steady course gives a steady roll, so drums can land on the top of every roll. Two swells at right angles mean every heading rolls.
3. **The music is conducted by the roll.** One line of music is one roll. Turning shifts the roll, so the band bends its tempo by up to a fifth to meet it, then holds or cuts a beat. The big drum never bends: it always lands on the true top, and the side you are looking along gets the deeper drum.
4. **The aiming lines never lie.** They are drawn from `World.aim`, which the guns fire with. Zone is decided by gun angle at the moment you press. Shot flies straight out from the side and hits whatever is on its line. Range, a narrow target and your spread decide how many balls connect.
5. **Turning towards a ship lifts the guns facing it, and turning away drops them.** This is how you make your own roll.
6. **Holes cost planks. Sails and guns mend themselves.** Slowly in a fight, quickly in between.
7. **Claiming starts by itself** when you come alongside a crippled ship at half sail. Full sail cuts the ropes. No extra button.
8. **Hauling can bring a second ship** from the second leg on, so sinking stays worth considering.
9. **Every fourth ship in a water is its captain,** and beating it opens the next water.
10. **Extra parts.** The concept lists six. Hush, its captain and the Bakery captain needed something to win, so there are three more: Feather keel, Fog bell and Sourdough shot.
11. **After the boss:** the Long Way Round (every leg a new water), rematches, and a rising tide that makes everyone tougher.
12. **The rival is always on the left of the picture.** Swapping shoulders as a ship passed ahead hid it behind our own sails at the worst moment.
13. **One patch every six seconds while a rival is about,** so a full hold is not a second hull.
