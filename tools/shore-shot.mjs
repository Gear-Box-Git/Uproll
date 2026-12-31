// Pictures of a rival meeting the home island: seen from our ship, then from high above.
import { game } from './play.mjs';
const g = await game(), kind = process.argv[2] || 'snipe';
await g.ev((kind) => { game.newGame(); const p = game.profile; p.taught = { done: 1, steer: 1, claimed2: 1, iron: 1 }; game.sail('nursery', true); const v = game.voyage, w = v.world; w.ships.splice(1); const s = w.spawn(kind, 0, 165, Math.PI); v.next = [s]; v.phase = 'fight'; s.def.flee = 0; game.stage.look.yaw = 0; w.setSail(false); v.light = { x: 0, z: 90, rise: 1 }; window.trail = []; }, kind);
const track = (sec) => g.run(sec, 'p.hull=p.maxHull;p.steer=0;p.speed=0;p.x=p.z=0;g.voyage.light.x=0;g.voyage.light.z=90;const s=g.voyage.next[0];if(Math.round(t*30)%15===0)trail.push([+s.x.toFixed(0),+s.z.toFixed(0)]);');
for (let i = 1; i <= 5; i++) { await track(3); await g.shot(`shore-${kind}-${i}`); await g.p.evaluate(() => { const st = game.stage, c = st.cam, L = game.voyage.light; c.position.set(L.x - 30, 120, L.z - 80); c.lookAt(L.x, 0, L.z); c.updateMatrixWorld(); st.render(); }); await g.p.screenshot({ path: `shots/shore-${kind}-${i}-above.jpg`, type: 'jpeg', quality: 82 }); }
console.log(JSON.stringify(await g.ev(() => trail)), g.p.errs); await g.b.close();
