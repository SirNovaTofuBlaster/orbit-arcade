// Run: node test/nova-sim.mjs
import assert from 'node:assert/strict';
import * as E from '../nova-imperium/js/engine.js';
import { UNITS, SHIP_KEYS, DEF_KEYS, BUILDING_KEYS, TECH_KEYS } from '../nova-imperium/js/data.js';

function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }

// ---- battle sanity ----
{
  const rng = seeded(1);
  let w = 0; for (let i = 0; i < 50; i++) if (E.battle({ fighter: 100 }, {}, { missile: 10 }, {}, rng).winner === 'attacker') w++;
  assert.ok(w >= 45, `100 fighters should beat 10 missiles (${w}/50)`);
  let d = 0; for (let i = 0; i < 50; i++) if (E.battle({ fighter: 2 }, {}, { missile: 40 }, {}, rng).winner === 'defender') d++;
  assert.ok(d >= 45, `2 fighters should lose to 40 missiles (${d}/50)`);
  const even = { a: 0, d: 0 };
  for (let i = 0; i < 200; i++) { const r = E.battle({ frigate: 10 }, {}, { frigate: 10 }, {}, rng); if (r.winner === 'attacker') even.a++; if (r.winner === 'defender') even.d++; }
  const teched = { a: 0 };
  for (let i = 0; i < 200; i++) if (E.battle({ frigate: 10 }, { weapons: 5, shields: 5, armour: 5 }, { frigate: 10 }, {}, rng).winner === 'attacker') teched.a++;
  assert.ok(teched.a > even.a + 40, `tech should help (${teched.a} vs ${even.a})`);
  const scouts = E.battle({ scout: 5 }, {}, { missile: 1 }, {}, rng);
  assert.equal(scouts.winner, 'defender');
  console.log('battles: ok', even, teched);
}

// ---- full bot games ----
function botStep(s, now, rng) {
  for (const pl of s.players) {
    if (pl.out) continue;
    const mine = E.owned(s, pl.id);
    const tryA = (a) => { try { E.apply(s, a, pl.id, now, rng); return true; } catch (e) { if (!(e instanceof E.RuleError)) throw e; return false; } };
    for (const pt of mine) {
      if (!pt.build) {
        const order = rng() < 0.5 ? ['mine', 'hub', 'fusion', 'shipyard', 'lab'] : ['shipyard', 'lab', 'fusion', 'mine', 'hub'];
        for (const k of order) if (tryA({ type: 'build', planet: pt.id, key: k })) break;
      }
      if (pt.queue.length < 2 && rng() < 0.4) {
        const opts = [...SHIP_KEYS, ...DEF_KEYS];
        const k = opts[Math.floor(rng() * opts.length)];
        tryA({ type: 'units', planet: pt.id, unit: k, count: 1 + Math.floor(rng() * 6) });
      }
    }
    if (!pl.research) tryA({ type: 'research', tech: TECH_KEYS[Math.floor(rng() * TECH_KEYS.length)] });
    if (rng() < 0.15) {
      const from = mine[Math.floor(rng() * mine.length)];
      if (from && Object.keys(from.ships).length) {
        const targets = s.planets.filter((p) => p.id !== from.id);
        const to = targets[Math.floor(rng() * targets.length)];
        const mission = to.owner === pl.id ? 'deploy' : !to.owner ? 'colonize' : ['attack', 'invade', 'spy'][Math.floor(rng() * 3)];
        const ships = {};
        for (const [k, n] of Object.entries(from.ships)) ships[k] = Math.ceil(n * (0.5 + rng() * 0.5));
        tryA({ type: 'send', from: from.id, to: to.id, mission, ships });
      }
    }
    if (rng() < 0.03) { const f = s.fleets.find((x) => x.owner === pl.id && !x.returning); if (f) tryA({ type: 'recall', fleet: f.id }); }
  }
}

function check(s) {
  for (const pl of s.players) {
    assert.ok(pl.res.min > -1 && pl.res.cr > -1, `negative resources for ${pl.name}: ${JSON.stringify(pl.res)}`);
    assert.ok(Number.isFinite(pl.res.min) && Number.isFinite(pl.res.cr));
  }
  for (const pt of s.planets) {
    for (const o of [pt.ships, pt.defs]) for (const [k, n] of Object.entries(o)) assert.ok(Number.isInteger(n) && n > 0 && UNITS[k], `bad unit count ${k}=${n}`);
    if (pt.owner) assert.ok(E.player(s, pt.owner) && !E.player(s, pt.owner).out, 'planet owned by fallen player');
    for (const k of BUILDING_KEYS) assert.ok(pt.b[k] >= 0);
  }
  for (const f of s.fleets) {
    assert.ok(Object.values(f.ships).every((n) => Number.isInteger(n) && n > 0), 'bad fleet');
    assert.ok(!E.player(s, f.owner).out, 'fleet of fallen player');
  }
}

let over = 0; let battles = 0; let captures = 0; let colonies = 0;
for (let g = 0; g < 40; g++) {
  const rng = seeded(100 + g);
  const s = E.newLobby();
  const n = 2 + (g % 3);
  for (let i = 0; i < n; i++) E.addPlayer(s, `p${i}`, `P${i}`);
  E.setRules(s, { speed: 8, minutes: 30 });
  let now = 1e12;
  E.startGame(s, now, rng);
  while (s.phase === 'playing') {
    now += 2000 + Math.floor(rng() * 4000);
    E.tick(s, now, rng);
    if (s.phase !== 'playing') break;
    botStep(s, now, rng);
    check(s);
    if (rng() < 0.01) { const v = E.view(s, 'p0'); assert.ok(v.players.every((p) => p.id === 'p0' || p.res === null)); }
  }
  over++;
  battles += s.reports.filter((r) => r.kind === 'battle').length;
  captures += s.log.filter((l) => /invaded/.test(l.text)).length;
  colonies += s.log.filter((l) => /colonized/.test(l.text)).length;
  JSON.stringify(s);
}
console.log(`games finished: ${over}, battles (last reports): ${battles}, invasions: ${captures}, colonies: ${colonies}`);

// ---- pause shifts timers ----
{
  const s = E.newLobby(); E.addPlayer(s, 'a', 'A'); E.addPlayer(s, 'b', 'B');
  E.startGame(s, 0, seeded(3));
  const cap = E.owned(s, 'a')[0];
  E.apply(s, { type: 'build', planet: cap.id, key: 'mine' }, 'a', 1000);
  const end = cap.build.endsAt;
  E.pause(s, 2000); E.resume(s, 62000);
  assert.equal(cap.build.endsAt, end + 60000);
  const before = E.player(s, 'a').res.min;
  E.tick(s, 62000);
  assert.ok(Math.abs(E.player(s, 'a').res.min - before) < 1, 'no income while paused');
  console.log('pause: ok');
}
console.log('ALL NOVA TESTS PASSED');

// ---- invasion captures a planet, capital needs 5 carriers ----
{
  const s = E.newLobby(); E.addPlayer(s, 'a', 'A'); E.addPlayer(s, 'b', 'B'); E.setRules(s, { minutes: 0 });
  E.startGame(s, 0, seeded(5));
  const ca = E.owned(s, 'a')[0]; const cb = E.owned(s, 'b')[0];
  E.player(s, 'a').techs = {};
  ca.ships = { frigate: 20, carrier: 4 };
  E.apply(s, { type: 'send', from: ca.id, to: cb.id, mission: 'invade', ships: { frigate: 20, carrier: 4 } }, 'a', 1000);
  E.tick(s, 10_000_000, seeded(6));
  assert.equal(cb.owner, 'b', 'capital needs 5 carriers');
  const rep = s.reports.find((r) => r.kind === 'battle');
  assert.equal(rep.winner, 'attacker'); assert.equal(rep.captured, false);
  // a colony needs fewer
  const col = s.planets.find((p) => !p.owner);
  col.owner = 'b';
  const ca2 = E.owned(s, 'a')[0];
  ca2.ships = { frigate: 5, carrier: 1 };
  E.apply(s, { type: 'send', from: ca2.id, to: col.id, mission: 'invade', ships: { frigate: 5, carrier: 1 } }, 'a', 10_000_000);
  E.tick(s, 20_000_000, seeded(7));
  assert.equal(col.owner, 'a', 'colony captured');
  // take the capital too: b falls and a wins
  const ca3 = E.owned(s, 'a')[0];
  ca3.ships = { frigate: 30, carrier: 6 };
  E.apply(s, { type: 'send', from: ca3.id, to: cb.id, mission: 'invade', ships: { frigate: 30, carrier: 6 } }, 'a', 20_000_000);
  E.tick(s, 30_000_000, seeded(8));
  assert.equal(cb.owner, 'a'); assert.equal(s.phase, 'over'); assert.equal(s.winner, 'a');
  console.log('invasion + conquest win: ok');
}
{
  // pacing at speed 1: how long a fresh empire takes to afford things
  const s = E.newLobby(); E.addPlayer(s, 'a', 'A'); E.addPlayer(s, 'b', 'B'); E.setRules(s, { speed: 1, minutes: 0 });
  E.startGame(s, 0, seeded(9));
  const pl = E.player(s, 'a'); const cap = E.owned(s, 'a')[0];
  const r = E.rates(s, 'a');
  console.log('start income/min:', Math.round(r.min), 'minerals', Math.round(r.cr), 'credits');
  console.log('mine 1->2 costs', E.buildingCost('mine', 1), 'takes', Math.round(E.buildMs(E.buildingCost('mine', 1), 1) / 1000), 's');
  console.log('shipyard 0->1', E.buildingCost('shipyard', 0), Math.round(E.buildMs(E.buildingCost('shipyard', 0), 1) / 1000), 's');
  console.log('travel corner to corner, fighters:', Math.round(E.travelMs(800, 120, 1) / 1000), 's at speed 1');
  void pl; void cap;
}
console.log('ALL NOVA TESTS PASSED (2)');
