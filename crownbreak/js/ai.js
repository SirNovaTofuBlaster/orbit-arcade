// AI allies, and the stand-in for players who have left.
import * as E from './engine.js';
import { CLASSES, SHARED_MAX, CLASS_MAX, ENGINE_COST } from './data.js';

export const runs = (p) => p.ai || p.standin;

export function aiStep(s, p, rng = Math.random) {
  if (s.phase !== 'playing' || s.paused) return;
  const act = (a) => { try { E.apply(s, a, p.id); return true; } catch (e) { if (!(e instanceof E.RuleError)) throw e; return false; } };
  if (p.men >= 6) { const k = Math.floor(p.men); if (act({ type: 'send', n: 'all' }) && p.away) p.awaySent += k; }
  if (s.attack && s.t - s.attack.from > 12 && !s.attack.answers.includes(p.id) && rng() < 0.25) act({ type: 'answer' });
  // research: finish a path, then start the next
  const path = (p.id.charCodeAt(p.id.length - 1) + p.cls) % 3;
  const order = [0, 1, 2].map((k) => (path + k) % 3).flatMap((k) => [k, k + 3]);
  for (const i of [6, ...order]) if (E.skillOpen(p, i) && p.pts >= E.skillCost(i)) { act({ type: 'learn', i }); break; }
  // stone is shared, so an AI only ever spends its own fair share of it
  const spent = p.spent.eng + p.spent.build; const mine = Math.min(s.stone, p.quota - spent);
  const want = s.t < 4200 ? 0.6 : 0.3; const buildTurn = p.spent.build <= want * spent;
  if (!p.job && buildTurn) {
    const busy = (kind, i) => s.players.some((q) => q.job && q.job.kind === kind && q.job.i === i && (kind === 'sh' || q.cls === p.cls)); const opts = [];
    for (let i = 0; i < 4; i++) if (s.sh[i] < SHARED_MAX && !busy('sh', i)) opts.push([E.sharedCost(s, i, E.discount(s)), i === 2 ? 1.6 : 1, { type: 'shared', i }]);
    for (let i = 0; i < CLASSES[p.cls].b.length; i++) if (s.cl[p.cls][i] < CLASS_MAX && !busy('cl', i)) opts.push([E.classCost(s, p.cls, i, E.discount(s, p.cls)), 1, { type: 'class', i }]);
    opts.sort((a, b) => a[0] * a[1] - b[0] * b[1]);
    if (opts.length) { if (mine >= opts[0][0]) act(opts[0][2]); return; }
  }
  if (mine >= ENGINE_COST && (!buildTurn || p.job)) act({ type: 'engine', n: 1 });
}
