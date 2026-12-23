// Rubble: every kind of city builds, nothing in the physics blows up, and a career can never get stuck.
import assert from 'node:assert/strict';
import { makeCity, THEMES } from '../rubble/js/city.js';
import { World } from '../rubble/js/phys.js';
import { LIST, ARMS } from '../rubble/js/data.js';
import { ICONS } from '../rubble/js/icons.js';
import * as K from '../rubble/js/career.js';

for (const q of LIST) { assert(ICONS[q.id], `${q.id} has no icon`); for (const id of q.needs) assert(ARMS[id], `${q.id} needs ${id}`); if (q.id !== 'trebuchet') assert(q.cost > 1 && q.science && q.needs.length, q.id); }
assert.equal(new Set(LIST.map((q) => `${q.col}:${q.row}`)).size, LIST.length, 'two weapons share a place in the tree');

const run = (w, secs) => { for (let i = 0; i < secs * 60; i++) { w.step(1 / 60); for (const e of w.events.splice(0)) if (e.type === 'secondary') w.blast(e); if (i > 90 && !w.busy) return i / 60; } return null; };
for (const theme of Object.keys(THEMES)) for (const seed of [11, 12]) {
  const a = makeCity(seed, { theme, spots: 7 }), b = makeCity(seed, { theme, spots: 7 }); assert.equal(a.n, b.n); assert.deepEqual([...a.x.slice(0, 500)], [...b.x.slice(0, 500)], 'the same seed must build the same city'); assert.equal(a.spots.length, 7); assert(a.buildings.every((q) => q.count > 0), theme);
  const w = new World(a); w.blast({ x: 0, z: 0, R: 60 }); w.quake(80, 0, 40); w.ignite(-80, 0, 12, 6, 3); assert(run(w, 25) !== null, `${theme} never settles`); assert(w.money > 20000, `${theme} paid ${w.money}`); for (let i = 0; i < w.used * 3; i++) assert(Number.isFinite(w.P[i]));
  w.twist = { x: 60, z: 60, r: 20, t: 5, power: 1 }; assert(run(w, 25) !== null, 'tornado never ends'); w.erase(0, 4, 0, 90); assert(run(w, 25) !== null); w.openHole(0, 0, 190, 8); assert(run(w, 30) !== null, 'black hole never ends'); assert(w.money < 2e6);
}

// a crater beside the river fills from it; one far away stays dry
for (const [r, off, wetHere] of [[12, 14, true], [30, 28, true], [12, 70, false]]) {
  const c = makeCity(6, { theme: 'metro' }), w = new World(c); const at = (v) => (c.flip ? [v, 0] : [0, v]); let v = -c.half; while (c.river(...at(v)) >= 1) v += 0.5; v -= off; w.crater(...at(v), r); for (let i = 0; i < 60 * 60; i++) { w.step(1 / 60); w.events.length = 0; } const i = w.ri(...at(v)); assert.equal(w.flood.h[i] > 1, wetHere, `crater ${r} at ${off}`); assert(w.gnd[i] + w.flood.h[i] < 0.3, 'water stands above the ground'); for (const h of w.flood.h) assert(Number.isFinite(h) && h < 40);
}

// the worst player alive: misses everything, buys everything as soon as possible, spends every last dollar
const s = K.fresh(); let n = 0; while (LIST.some((q) => !s.have[q.id]) && n < 5000) { const p = K.payout(s, { smashed: 0, jackpots: 0, down: 0, of: 2000 }); assert(p.earned > 0); K.bank(s, p); n++; for (const id of ['cover', 'map', 'domino']) K.buyPerk(s, id); for (const q of LIST) K.research(s, q.id); assert(s.money >= 0); }
assert(LIST.every((q) => s.have[q.id]), 'stuck'); const top = K.tidy(JSON.parse(JSON.stringify(s))); assert.deepEqual(top, s); assert.deepEqual(K.tidy({ money: 'x', have: { nope: [9] }, key: 'blackhole' }), K.fresh()); assert.deepEqual(K.tidy(null), K.fresh());
assert(!K.research(K.fresh(), 'blackhole')); assert(!K.upgrade(K.fresh(), 'trebuchet', 0)); assert(!K.upgrade(s, 'trebuchet', 7));
console.log(`rubble: ${Object.keys(THEMES).length} kinds of city, ${LIST.length} weapons, nothing stuck (missing every shot still reaches the end, in ${n} cities)`);
