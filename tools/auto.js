// Lets the robot captain play the real game in a browser test.
import { autopilot } from './campaign.mjs';
window.AUTO = (skill = 0.7, greed = 3, goal = null, real = false) => { const st = { goal: goal ? new Proxy({}, { get: () => goal, set: () => true }) : undefined }; const g = window.game; g.input.poll = (dt) => { const v = g.voyage; if (g.mode === 'sea' && v && !v.done && v.phase !== 'over') autopilot(v, st, Math.max(dt, 1 / 60), { skill, greed, real }); return { steer: v ? v.world.player.steer : 0, lx: 0, ly: 0, menu: [] }; }; };
