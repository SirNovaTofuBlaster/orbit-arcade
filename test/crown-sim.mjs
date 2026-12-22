// Crownbreak rules tests, then whole sieges played by AI allies.
import assert from 'node:assert/strict';
import * as E from '../crownbreak/js/engine.js';
import { CLASSES, WALLS, CAMP_CAP } from '../crownbreak/js/data.js';
import { play, seeded } from './crown-lib.mjs';
const start = (n = 2) => { const s = E.newLobby(); for (let i = 0; i < n; i++) E.addPlayer(s, `p${i}`, `P${i}`); E.startGame(s, 0); return s; };
const run = (s, secs, rng = seeded(3)) => { for (let i = 0; i < secs; i++) E.tick(s, s.last + 1000, rng); };

{ // data
  assert.equal(CLASSES.length, 8); for (const c of CLASSES) { assert.equal(c.b.length, 3); assert.equal(c.tree.length, 7); } assert.equal(WALLS.length, 5);
}
{ // lobby
  const s = E.newLobby(); for (let i = 0; i < 4; i++) E.addPlayer(s, `p${i}`, 'x'); assert.throws(() => E.addPlayer(s, 'p9', 'x'), /full/); assert.equal(new Set(s.players.map((p) => p.cls)).size, 4);
}
{ // sending, stores and one job at a time
  const s = start(); const p = s.players[0]; p.men = 20;
  assert.throws(() => E.apply(s, { type: 'send', n: 25 }, 'p0'), /Only 20/); E.apply(s, { type: 'send', n: 10 }, 'p0'); assert.equal(p.men, 10);
  s.stone = 1000; E.apply(s, { type: 'shared', i: 0 }, 'p0'); assert.throws(() => E.apply(s, { type: 'shared', i: 1 }, 'p0'), /one building/); assert.throws(() => E.apply(s, { type: 'shared', i: 0 }, 'p1'), /already working/);
  run(s, 95); assert.equal(s.sh[0], 2); s.stone = 0; assert.throws(() => E.apply(s, { type: 'engine', n: 1 }, 'p0'), /stone/);
  for (const bad of [{ type: 'send', n: -5 }, { type: 'send', n: 'x' }, { type: 'learn', i: 99 }, { type: 'class', i: 7 }, { type: 'shared', i: -1 }, { type: 'nope' }]) assert.throws(() => E.apply(s, bad, 'p0'), E.RuleError);
}
{ // skill tree order and cost
  const s = start(1); const p = s.players[0]; p.pts = 8; assert.throws(() => E.apply(s, { type: 'learn', i: 3 }, 'p0'), /open/); assert.throws(() => E.apply(s, { type: 'learn', i: 6 }, 'p0'), /open/);
  for (const i of [0, 3, 1, 4, 6]) E.apply(s, { type: 'learn', i }, 'p0'); assert.equal(p.pts, 2); assert.throws(() => E.apply(s, { type: 'learn', i: 6 }, 'p0'), /open/);
}
{ // going away: the standing order, waiting men, the stand-in and coming back
  const s = start(2); const p = s.players[0]; E.hello(s, 'p1', 0);
  for (let i = 0; i < 500; i++) { E.hello(s, 'p1', s.last); E.tick(s, s.last + 1000, () => 0.99); }
  assert.ok(p.away, 'counted as away'); assert.ok(!s.players[1].away); assert.ok(p.awaySent >= 5, `men still march (${p.awaySent})`); assert.ok(p.men > 5 && p.men <= CAMP_CAP, 'the rest wait'); assert.ok(!p.standin);
  for (let i = 0; i < 200; i++) E.tick(s, s.last + 1000, () => 0.99); assert.ok(p.standin, 'AI stands in after 10 minutes');
  E.hello(s, 'p0', s.last); assert.ok(!p.away && !p.standin); assert.ok(p.back.secs > 600); E.apply(s, { type: 'send', n: 'all' }, 'p0', s.last); assert.equal(p.back, null);
  p.online = false; for (let i = 0; i < 190; i++) E.tick(s, s.last + 1000, () => 0.99); assert.ok(p.standin, 'disconnected: stand-in after 3 minutes');
  const q = start(1); q.stone = q.food = q.gold = 0; q.food = q.gold = -1e9; run(q, 61, () => 0.99); assert.ok(q.march.some((g) => g.men === 1), 'one man a minute even with empty stores');
}
{ // pausing and sleeping laptops
  const s = start(1); run(s, 30); E.pause(s, s.last); const t = s.t; E.tick(s, s.last + 600000); assert.equal(s.t, t); E.resume(s, s.last + 1); assert.ok(!s.players[0].away); E.tick(s, s.last + 3600000, () => 0.99); assert.equal(s.t, t + 90, 'long gaps are skipped');
}
{ // answering an attack makes it hurt less
  const hurt = (answers) => { const s = start(2); s.attack = { kind: 'raid', at: 1, from: 0, answers }; run(s, 1, () => 0.5); return 100 - s.camp; }; assert.ok(hurt(['p0', 'p1']) < hurt([]) * 0.4);
}
{ // breaches, the win and the losses
  const s = start(1); s.front.men = 1e6; run(s, 400); assert.equal(s.phase, 'over'); assert.ok(s.result.win); assert.equal(s.breaches.length, 5); assert.throws(() => E.apply(s, { type: 'send', n: 1 }, 'p0'), /not running/);
  const l = start(1); l.morale = 0.0001; run(l, 60, () => 0.99); assert.equal(l.result.why, 'morale'); const u = start(1); u.t = 7199; run(u, 2, () => 0.99); assert.equal(u.result.why, 'time');
}
{ // a latecomer takes an AI ally's seat
  const s = E.newLobby(); E.addPlayer(s, 'h', 'H'); const a = E.addAlly(s); E.startGame(s, 0); E.takeSeat(s, a.id, 'Zoe', 5); assert.equal(a.name, 'Zoe'); assert.ok(!a.ai); assert.throws(() => E.takeSeat(s, 'h', 'x', 5), /taken/);
}
console.log('crownbreak rules: ok');
let w = 0; let same = 0; const N = 60; const why = {}; const rnd = seeded(9);
for (let i = 0; i < N; i++) {
  const team = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [rnd(), c]).sort((a, b) => a[0] - b[0]).slice(0, 4).map((x) => x[1]);
  const s = play(team, { seed: i, onStep: (g) => { for (const k of ['stone', 'food', 'morale', 'hp']) assert.ok(Number.isFinite(g[k]), k); assert.ok(g.front.men >= 0 && g.front.eng >= 0 && g.stone > -1 && g.food > -1); } });
  JSON.parse(JSON.stringify(s)); w += s.result.win; why[s.result.why] = (why[s.result.why] || 0) + 1; same += play([i % 8, i % 8, i % 8, i % 8], { seed: i }).result.win;
}
console.log('sieges on Knight:', { mixed: w / N, same: same / N, why });
assert.ok(w / N > 0.45 && w / N < 0.95, 'mixed bands usually win'); assert.ok(same < w, 'variety pays');
console.log('CROWNBREAK TESTS PASSED');
