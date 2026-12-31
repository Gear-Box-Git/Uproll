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
14. **Friends connect directly, by code.** No server means no account, no bill and nothing to shut down. The price is that each friend sends one reply code back. A short room code would need a small server.
15. **Every copy runs the whole fight, and the host only decides which orders happen on which step.** Ships, waves and shots can't disagree, and four players need very little bandwidth. Copies compare notes every two seconds, and one that has drifted is sent the whole game.
16. **With friends, the swells are anchored between the captains.** Alone, your roll is perfectly steady. Together, everyone has to see the same sea, so it speeds up and slows down a little as you move apart.
17. **In a battle the host's orders wait about as long as the slowest friend's,** so hosting is little advantage.
18. **A loaded broadside pointing at you shows the same red mark as a rival about to fire.** People give no other warning.
19. **Everyone keeps the whole hold after a voyage together,** so nobody loses by helping.
20. **Rivals sail round the home island, and it is solid.** They look ahead by about a turning circle and follow the shore. If something still puts a hull on the beach, `src/sim/land.js` moves it off. The leader's own ship needs no wall, because the harbour takes it in, or the island keeps its distance, before it touches.
21. **The campaign with friends has its own captain and save.** Friends can start from the beginning together without anyone losing the ship they play alone. A copy of the solo captain can be brought along instead.
22. **Each player keeps their own ship and planks, and the host's chart leads.** Any mix of friends can sail together, on any evening, and whoever hosts can carry on. Friends who come along get the host's open waters.
23. **The harbour waits for everyone, but not for ever.** Friends press Ready. The host is told who is still building and can press again to sail anyway.
24. **If the line drops, the voyage goes back to the last choice** on every computer. Before 1.4.0 the hold was sent home instead, which could now bring the same planks home twice.
25. **Each extra captain makes rivals 60% tougher and their shots 5% harder.** At 75% and 15% two to four robots beat Largo about half as often as one alone.
