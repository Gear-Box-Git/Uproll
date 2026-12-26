// Plays the real game and lays frames out in order, to judge movement and timing.
// node tools/reel.mjs out water leg start gap count [goal] [untilCondition]
import { game } from './play.mjs'; import { execFileSync } from 'node:child_process';
const [out, water, leg, start, gap, count, goal = 'claim', cond = ''] = process.argv.slice(2); const g = await game({ width: 1280, height: 720 }); await g.p.addScriptTag({ path: 'build/auto.js' });
await g.ev(([w, leg, goal]) => { game.newGame(); const p = game.profile; p.taught = { done: 1, steer: 1, claimed2: 1, iron: 1 }; p.unlocked = 5; p.hullLvl = +leg; p.voyage = null; game.sail(w, true); const v = game.voyage; if (+leg) { v.leg = leg - 1; v.world.ships.splice(1); v.offer(); v.engage(); for (const s of v.next) { const q = 0.35; s.x = v.world.player.x + (s.x - v.world.player.x) * q; s.z = v.world.player.z + (s.z - v.world.player.z) * q; } } AUTO(0.5, 9, goal, true); }, [water, leg, goal]);
await g.run(+start); if (cond) console.log(await g.ev((c) => { const f = new Function('v', 'w', 'p', 'return ' + c); let t = 0; while (t < 200 && !f(game.voyage, game.voyage.world, game.voyage.world.player)) { game.tick(1 / 60, false); t += 1 / 60; } return 'at ' + t.toFixed(1); }, cond.replace(/^fire$/, 'w.balls.some(b=>b.from===p)')));
const names = []; let last = null, whip = 0, info = [];
for (let i = 0; i < +count; i++) {
  const r = await g.ev((gap) => { const S = game.stage, n = Math.max(1, Math.round(gap * 60)); let m = 0; for (let k = 0; k < n; k++) { const a = S.lookNow; game.tick(1 / 60, false); let d = Math.abs(S.lookNow - a) % 6.283; if (d > 3.14) d = 6.283 - d; m = Math.max(m, d * 60); } const w = game.voyage?.world, p = w?.player; game.stage.render(); return [m, w?.t.toFixed(2), p && (p.roll * 57).toFixed(0)]; }, +gap); whip = Math.max(whip, r[0]); info.push(`${i}: t${r[1]} roll ${r[2]} look ${r[0].toFixed(1)}`);
  const n = `shots/reel_${i}.jpg`; await g.p.screenshot({ path: n, type: 'jpeg', quality: 80 }); names.push(n);
}
console.log(info.join(' | '), '\nfastest look', whip.toFixed(2), 'rad/s'); await g.b.close();
execFileSync('python3', ['-c', `import sys
from PIL import Image
n=sys.argv[2:]; W,H=480,270; o=Image.new('RGB',(W*4,H*((len(n)+3)//4)))
for i,f in enumerate(n): o.paste(Image.open(f).resize((W,H)),((i%4)*W,i//4*H))
o.save(sys.argv[1])`, `shots/${out}.jpg`, ...names]);
