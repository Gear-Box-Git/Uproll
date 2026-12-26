import { game } from './play.mjs';
const g = await game(); await g.p.addScriptTag({ path: 'build/auto.js' }); await g.shot('c0'); await g.ev(() => { game.newGame(); AUTO(0.7, 1, 'claim'); });
const until = async (cond, max = 200) => g.ev(([c, m]) => { const f = new Function('v', 'w', 'p', 'return ' + c); let t = 0; while (t < m) { const v = game.voyage; if (!v) return 'novoyage ' + game.mode; if (f(v, v.world, v.world.player)) return t.toFixed(1); game.tick(1 / 30, false); t += 1 / 30; } return 'timeout ' + game.mode; }, [cond, max]);
const S = async (n, c, m) => { console.log(n, await until(c, m)); await g.shot(n); };
await S('c1', 'w.balls.some(b=>b.from===p&&b.t>b.T*.5)'); await S('c2', 'w.ships.some(s=>s.tell&&s.tell.t<.5)'); await S('c3', 'p.lastHitT>0&&w.t-p.lastHitT<.1'); await S('c4', 'w.live().some(s=>s.state=="crippled")'); await S('c5', 'w.claim&&w.claim.t>3'); await S('c6', 'v.phase=="choice"&&v.t>2.6'); await S('c7', 'v.phase=="fight"&&w.ships.some(s=>s.state=="sunk"||s.state=="crippled")');
console.log(await until('false', 300)); await g.run(1.5); await g.shot('c8'); await g.b.close();
