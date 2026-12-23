// Rustbowl: physics sanity, tournament rules, whole rounds between computer drivers, and the lag hiding.
import assert from 'node:assert/strict';
import { Sim, R } from '../rustbowl/js/sim.js';
import * as M from '../rustbowl/js/match.js';
import { Feed, Pilot, Ghost, tidy } from '../rustbowl/js/wire.js';

let seed = 11; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const err = (fn) => assert.throws(fn, M.RuleError);

{ // a T-bone: momentum is kept, the car hit in the side comes off worse
  const s = new Sim({ cars: [{ bot: false }, { bot: false }] }), [a, b] = s.cars; s.props = []; s.t = 1; Object.assign(a, { x: 0, z: 12, a: 0, vz: 20 }); Object.assign(b, { x: 0, z: 18.6, a: Math.PI / 2, vx: 0, vz: 0 });
  let seen = null; for (let i = 0; i < 30 && !seen; i++) { const before = a.vz * a.b.mass + b.vz * b.b.mass; s.step(1 / 120); if (s.events.some((e) => e.type === 'crash')) seen = [before, a.vz * a.b.mass + b.vz * b.b.mass]; }
  assert(seen && Math.abs(seen[0] - seen[1]) < 0.4, `momentum ${seen}`); assert(b.hull < a.hull && b.hull < 97); assert(b.vz > 3);
}
{ // steering: right means right on screen, and armour helps
  const s = new Sim({ cars: [{ bot: false }] }), c = s.cars[0]; s.props = []; Object.assign(c, { x: 0, z: -25, a: 0 }); c.in = { t: 1, s: 1, hb: false }; s.advance(0.2); for (let i = 0; i < 8; i++) s.advance(0.1); assert(c.w < -0.5);
  const hit = (up) => { const s2 = new Sim({ cars: [{ bot: false }, { bot: false, up }] }), [x, y] = s2.cars; s2.props = []; Object.assign(x, { x: 0, z: 12, a: 0, vz: 20 }); Object.assign(y, { x: 0, z: 17, a: Math.PI / 2, vx: 0, vz: 0 }); for (let i = 0; i < 40; i++) s2.step(1 / 120); return 100 - y.hull; };
  assert(hit({ sides: 3, cage: 3 }) < hit({}) * 0.7);
}
{ // money and rounds
  const s = M.newLobby(); M.addPlayer(s, 'a', 'Ann<script>'); M.addPlayer(s, 'b', 'Bo'); assert.equal(M.driver(s, 'a').name, 'Annscript'); M.setRule(s, 'cars', 6); err(() => M.setRule(s, 'cars', 50)); M.start(s, 0); assert.equal(s.drivers.length, 6); assert.equal(s.phase, 'garage'); assert.equal(new Set(s.drivers.map((d) => d.paint)).size, 6);
  M.buy(s, 'a', 'ram'); M.buy(s, 'a', 'ram'); assert.equal(M.driver(s, 'a').cash, 0); err(() => M.buy(s, 'a', 'ram')); M.sell(s, 'a', 'ram'); assert.equal(M.driver(s, 'a').cash, 700); err(() => M.setRule(s, 'cars', 8));
  assert(!M.allReady(s)); M.setReady(s, 'a', true); M.setReady(s, 'b', true); assert(M.allReady(s)); const sim = M.race(s); assert.equal(sim.cars[0].up.ram, 1); err(() => M.buy(s, 'a', 'ram'));
  M.addPlayer(s, 'c', 'Late'); assert.equal(s.drivers.length, 6); assert(M.driver(s, 'c').late); assert(!M.carList(s).some((c) => c.id === 'c'));
  sim.wreck(sim.cars[1], sim.cars[0]); assert.equal(sim.cars[1].place, 6); assert.equal(sim.cars[0].wrecks, 1); M.settle(s, sim, 0); assert.equal(s.phase, 'results'); assert.equal(s.results[0].id, 'a'); assert(M.driver(s, 'a').cash > 1000); M.next(s, 0); assert.equal(s.round, 2); assert(M.carList(s).some((c) => c.id === 'c')); assert.equal(M.carList(s).length, 6);
  s.phase = 'results'; s.round = 5; M.next(s, 0); assert.equal(s.phase, 'over'); M.again(s); assert.equal(s.phase, 'lobby'); assert.equal(s.drivers.length, 3);
}
{ // whole tournaments between computer drivers
  const len = [], firsts = [], cash = [[], [], [], [], []], score = [];
  for (let g = 0; g < 6; g++) {
    const s = M.newLobby(); M.addPlayer(s, 'a', 'A'); M.start(s, 0);
    for (let r = 0; r < 5; r++) {
      const p = M.driver(s, 'a'); for (let i = 0; i < 8; i++) { const k = M.PARTS[Math.floor(Math.random() * 10)][0]; if (M.COST[p.up[k] || 0] <= p.cash) M.buy(s, 'a', k); }
      const sim = M.race(s); sim.cars[0].bot = true; let first = 0; while (!M.finished(sim)) { sim.advance(1 / 30); for (const e of sim.events.splice(0)) if (e.type === 'wreck' && !first) first = sim.t; for (const c of sim.cars) assert(Number.isFinite(c.x + c.y + c.z + c.a + c.roll + c.hull) && Math.hypot(c.x, c.z) < R + 6, 'a car left the arena'); if (sim.cars[0].out) sim.cars[0].human = false; }
      len.push(sim.t); firsts.push(first); assert.equal(new Set(sim.cars.map((c) => c.place).filter(Boolean)).size, sim.cars.filter((c) => c.out).length); score.push(sim.cars[0].score); M.settle(s, sim, 0); cash[r].push(p.cash); M.next(s, 0);
    }
  }
  const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0); console.log(`30 rounds: average ${avg(len)}s (${Math.min(...len).toFixed(0)}–${Math.max(...len).toFixed(0)}), first wreck ${avg(firsts)}s, score ${avg(score)}, cash after each round ${cash.map(avg).join(' ')}`); assert(avg(len) > 60);
}
for (const [ping, jitter] of [[0.03, 0], [0.12, 0.02], [0.25, 0.05]]) { // a friend with lag: how far is what they see from what the host decides?
  const s = M.newLobby(); M.addPlayer(s, 'h', 'H'); M.addPlayer(s, 'f', 'F'); M.setRule(s, 'cars', 8); M.start(s, 0); const sim = M.race(s); sim.cars[1].bot = false; sim.t = 0; const feed = new Feed(sim), pilot = new Pilot(), up = [], down = []; let when = 0, arrive = 0;
  const ghost = new Ghost(tidy(sim.cars.map(({ colour, up: u }) => ({ colour, up: u }))), 1, tidy(feed.whole())); const dt = 1 / 60, snap = []; let turnFelt = null;
  const mine = []; for (let t = 0; t < 40 && !sim.cars[1].out; t += dt) {
    while (up.length && up[0][0] <= t) pilot.push(up.shift()[1]); sim.advance(dt, () => pilot.tick(sim, sim.cars[1])); feed.note(sim.events.splice(0)); mine[pilot.ack] = [sim.cars[1].x, sim.cars[1].z];
    if (t >= when) { when += 0.05; arrive = Math.max(arrive, t + ping / 2 + Math.random() * jitter); down.push([arrive, JSON.stringify({ ...feed.take(), ack: pilot.ack })]); }
    while (down.length && down[0][0] <= t) { const m = JSON.parse(down.shift()[1]); ghost.apply(m, m.ack); }
    const input = { t: 1, s: Math.sin(t * 1.3), hb: false }; ghost.advance(dt, input, false); const out = ghost.flush(); if (out.length) up.push([t + ping / 2 + Math.random() * jitter, out]); snap.push([ghost.seq, ghost.car.x + ghost.off[1].x, ghost.car.z + ghost.off[1].z]);
    if (turnFelt === null && ghost.car.f > 3 && Math.abs(ghost.car.w) > 0.3) turnFelt = t;
  }
  const e = snap.filter(([n]) => mine[n]).map(([n, x, z]) => Math.hypot(x - mine[n][0], z - mine[n][1])).sort((a, b) => a - b); const mid = e[Math.floor(e.length / 2)], p95 = e[Math.floor(e.length * 0.95)]; console.log(`ping ${ping * 1000}ms: own car is off by ${mid.toFixed(2)} (typical) and ${p95.toFixed(2)} (worst 5%) metres`); assert(mid < 0.6, 'prediction drifts');
}
console.log('RUSTBOWL TESTS PASSED');
