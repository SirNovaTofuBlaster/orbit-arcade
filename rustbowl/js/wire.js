// What travels between host and friends during a round, and the lag hiding on the friend's side.
// A friend's browser keeps a ghost copy of the crash physics. When an update arrives it rewinds the ghost
// to that moment and replays the inputs the host hasn't seen yet, so your car turns the instant you press.
import { Sim, STEP } from './sim.js';

const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
const ITEMS = ['repair', 'nitro', 'steel', 'ram', 'shock', 'mine'];
export const tidy = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? r3(v) : v)));

export function packCars(sim) {
  return sim.cars.map((c) => [r2(c.x), r2(c.y), r2(c.z), r3(c.a), r2(c.vx), r2(c.vy), r2(c.vz), r2(c.w), r3(c.pitch), r3(c.roll), r2(c.vp), r2(c.vr), (c.air ? 1 : 0) | (c.out ? 2 : 0) | (c.righting ? 4 : 0) | (c.in.hb ? 8 : 0) | (c.bot ? 16 : 0), r2(c.stun), r2(c.flip), r2(c.hull),
    Math.round(c.zone.f), Math.round(c.zone.b), Math.round(c.zone.l), Math.round(c.zone.r), r2(c.in.t), r2(c.in.s), c.item ? ITEMS.indexOf(c.item) : -1, r2(c.fx.nitro || 0), r2(c.fx.steel || 0), r2(c.fx.ram || 0), c.score, c.wrecks]);
}
function unpackCar(c, q) {
  [c.x, c.y, c.z, c.a, c.vx, c.vy, c.vz, c.w, c.pitch, c.roll, c.vp, c.vr] = q; const f = q[12]; c.air = !!(f & 1); c.out = !!(f & 2); c.righting = !!(f & 4); c.bot = !!(f & 16);
  c.stun = q[13]; c.flip = q[14]; c.hull = q[15]; c.zone = { f: q[16], b: q[17], l: q[18], r: q[19] }; c.in = { t: q[20], s: q[21], hb: !!(f & 8) }; c.item = ITEMS[q[22]] || null; c.fx = {}; if (q[23]) c.fx.nitro = q[23]; if (q[24]) c.fx.steel = q[24]; if (q[25]) c.fx.ram = q[25]; c.score = q[26]; c.wrecks = q[27];
}
const packProp = (p, i) => [i, r2(p.x), r2(p.y), r2(p.z), r2(p.vx), r2(p.vy), r2(p.vz), r2(p.rx), r2(p.rz), r2(p.wx), r2(p.wz), (p.live ? 1 : 0) | (p.still ? 2 : 0)];
function unpackProp(ps, q) { const p = ps[q[0]]; if (!p) return; [, p.x, p.y, p.z, p.vx, p.vy, p.vz, p.rx, p.rz, p.wx, p.wz] = q; p.live = !!(q[11] & 1); p.still = !!(q[11] & 2); }

// ---------- host side: one of these per round ----------
export class Feed {
  constructor(sim) { this.sim = sim; this.n = 0; this.history = []; this.fresh = []; this.moved = new Set(); this.items = -1; }
  note(events) { for (const e of events) { const t = tidy(e); this.fresh.push(t); if (e.type === 'dent' || e.type === 'wreck' || (e.type === 'use' && e.kind === 'repair')) this.history.push(t); } }
  // the shared part of an update; each friend's copy adds the last input we've used from them
  take() {
    const s = this.sim, props = []; s.props.forEach((p, i) => { const busy = p.live && !p.still; if (busy || this.moved.has(i)) props.push(packProp(p, i)); if (busy) this.moved.add(i); else this.moved.delete(i); });
    const m = { n: ++this.n, t: r3(s.t), left: r2(s.left), cars: packCars(s), props, ev: this.fresh }; this.fresh = []; if (this.items !== s.itemRev) { this.items = s.itemRev; m.items = this.itemList(); } return m;
  }
  itemList() { return { pickups: this.sim.pickups.map((p) => ({ kind: p.kind, x: r2(p.x), z: r2(p.z) })), mines: this.sim.mines.map((p) => ({ x: r2(p.x), z: r2(p.z), by: p.by, arm: 0 })) }; }
  whole() { const s = this.sim; return { t: r3(s.t), left: r2(s.left), cars: packCars(s), props: s.props.map(packProp), items: this.itemList(), history: this.history, ev: [] }; }
}
// inputs from a friend, used one per tick so nothing is skipped or doubled
export class Pilot {
  constructor() { this.q = []; this.ack = 0; this.now = { t: 0, s: 0, hb: false }; this.heard = 0; }
  push(list) { for (const i of list) { if (!Array.isArray(i) || !(i[0] > this.heard)) continue; this.heard = i[0]; this.q.push(i); } if (this.q.length > 30) this.q.splice(0, this.q.length - 30); }
  tick(sim, c) {
    if (this.q.length > 7) this.eat(sim, c); // running behind: catch up by one
    if (this.q.length) this.eat(sim, c); c.in = this.now;
  }
  eat(sim, c) { const [n, t, s, f] = this.q.shift(), cl = (v) => Math.max(-1, Math.min(1, Number(v) || 0)); this.ack = n; this.now = { t: cl(t), s: cl(s), hb: !!(f & 1) }; if (f & 2) sim.use(c); }
}

// ---------- friend side ----------
export class Ghost {
  constructor(cars, me, start) {
    this.sim = new Sim({ cars, ghost: true }); this.me = me; this.seq = 0; this.sent = []; this.out = []; this.last = null; this.off = this.sim.cars.map(() => ({ x: 0, y: 0, z: 0, a: 0 })); this.events = []; this.lag = 0; this.apply(start, 0, true);
  }
  get car() { return this.sim.cars[this.me]; }
  apply(m, ack, first) {
    const s = this.sim, was = s.cars.map((c, i) => ({ x: c.x + this.off[i].x, y: c.y + this.off[i].y, z: c.z + this.off[i].z, a: c.a + this.off[i].a }));
    m.cars.forEach((q, i) => s.cars[i] && unpackCar(s.cars[i], q)); for (const q of m.props) unpackProp(s.props, q); s.t = m.t; s.left = m.left;
    if (m.items) { // keep the same objects for things still lying there, so they don't flicker
      const same = (old, list) => list.map((n) => old.find((o) => o.x === n.x && o.z === n.z && o.kind === n.kind) || n); s.pickups = same(s.pickups, m.items.pickups); s.mines = same(s.mines, m.items.mines);
    }
    this.events.push(...m.ev); this.sent = this.sent.filter((i) => i[0] > ack); this.lag = this.sent.length;
    const ahead = this.me >= 0 ? this.sent.slice(-24) : []; for (const i of ahead) { this.steer(i); s.step(STEP); s.step(STEP); }
    s.cars.forEach((c, i) => { const o = this.off[i], w = was[i]; o.x = w.x - c.x; o.y = w.y - c.y; o.z = w.z - c.z; o.a = Math.atan2(Math.sin(w.a - c.a), Math.cos(w.a - c.a)); if (first || o.x * o.x + o.z * o.z > 30 || (c.out && !c.air)) Object.assign(o, { x: 0, y: 0, z: 0, a: 0 }); });
  }
  steer(i) { const c = this.car; if (c && !c.out) c.in = { t: i[1], s: i[2], hb: !!(i[3] & 1) }; }
  // once per frame: record what I'm pressing, move the ghost on, and let old corrections fade
  advance(dt, input, useNow) {
    let use = useNow; this.sim.advance(dt, () => { if (this.me < 0) return; const i = [++this.seq, r2(input.t), r2(input.s), (input.hb ? 1 : 0) | (use ? 2 : 0)]; use = false; this.sent.push(i); this.out.push(i); if (this.sent.length > 90) this.sent.shift(); this.steer(i); });
    const k = Math.exp(-dt * 11); for (const o of this.off) { o.x *= k; o.y *= k; o.z *= k; o.a *= k; } return use;
  }
  flush() { const o = this.out; this.out = []; return o; }
}
