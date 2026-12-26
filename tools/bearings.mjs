// Puts a rival at every bearing and three ranges to check it can be seen past our own sails.
// node tools/bearings.mjs [kind] [water] [half]
import { open } from './shot.mjs'; import { execFileSync } from 'node:child_process';
const [kind = 'snipe', water = 'nursery', half] = process.argv.slice(2); const { b, p } = await open('lab.html', { width: 1280, height: 720 }); await p.waitForFunction('window.ready');
const D = kind === 'nocturne' ? [44, 80] : [25, 45, 80], names = [];
for (const d of D) for (let i = 0; i < 12; i++) {
  await p.evaluate(([kind, water, d, i, half]) => { const a = i * Math.PI / 6; if (!window.w || w.sea.name !== water) { lab.start({ water, seed: 3 }); } w.ships.splice(1); w.balls.length = 0; if (half) w.player.sail = 0.5; const q = w.player; w.sea.t = 1; const s = w.spawn(kind, q.x + Math.sin(q.heading + a) * d, q.z + Math.cos(q.heading + a) * d, q.heading + a + 1.7); st.look.yaw = q.heading + a; st.snap = true; s.reveal = 1; w.sea.step(0, q); st.resize(480, 270, 1); const v = { light: { x: 900, z: 900, rise: 1 }, leg: 0, water, phase: 'fight' }; for (let k = 0; k < 40; k++) st.update(1 / 30, v); st.render(); }, [kind, water, d, i, half]);
  const n = `shots/br_${names.length}.jpg`; await p.screenshot({ path: n, type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: 480, height: 270 } }); names.push(n);
}
await b.close(); execFileSync('python3', ['-c', `import sys
from PIL import Image
n=sys.argv[2:]; W,H=480,270; o=Image.new('RGB',(W*4,H*((len(n)+3)//4)))
for i,f in enumerate(n): o.paste(Image.open(f),((i%4)*W,i//4*H))
o.save(sys.argv[1])`, `shots/bearings_${kind}.jpg`, ...names]);
