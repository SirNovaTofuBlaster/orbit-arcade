// How the house is holding up, worked out from what every player already has: boards, walls, survivors and zombies.
import { BOARDS, plankHp, wallHp, HOUSE } from './sim.js';
export const SIDES = ['North', 'East', 'South', 'West'], sideOf = (w) => (w.nz < 0 ? 0 : w.nx > 0 ? 1 : w.nz > 0 ? 2 : 3);
const WINDOW = 8, KILLS = 20, cap = (v) => Math.max(0, Math.min(1, v));
export class Intel {
  constructor() { this.reset(); }
  reset() { this.t0 = null; this.was = null; this.log = []; this.line = []; this.wave = -1; this.day = { hurt: 0, fixed: 0, broken: 0, low: 100 }; this.now = null; }
  // t: seconds, any steady clock. Looks twice a second
  feed(s, t) {
    if (this.now && t - this.last < 0.5) return this.now; const plank = plankHp(s.works.windows), wallMax = wallHp(s.works.walls), full = BOARDS * plank + wallMax, ways = s.ways.map((w) => ({ hp: w.boards.reduce((a, b) => a + Math.max(0, b), 0) + Math.max(0, w.wall), boards: w.boards.filter((b) => b > 0).length, wall: w.wall, side: sideOf(w) }));
    if (this.wave !== s.wave) { this.wave = s.wave; this.day = { hurt: 0, fixed: 0, broken: 0, low: 100 }; }
    const hurt = ways.map(() => 0), fixed = ways.map(() => 0); let broke = 0; if (this.was && this.full === full) ways.forEach((w, i) => { const d = w.hp - this.was[i].hp; if (d < 0) hurt[i] = -d; else fixed[i] = d; broke += Math.max(0, this.was[i].boards - w.boards); });
    this.was = ways; this.full = full; this.last = t; this.log.push({ t, hurt, fixed, kills: s.kills }); while (this.log.length > 1 && t - this.log[0].t > KILLS) this.log.shift();
    const near = this.log.filter((q) => t - q.t <= WINDOW), span = Math.max(1, t - near[0].t), rate = (k, i) => near.slice(1).reduce((a, q) => a + q[k][i], 0) / span, all = Math.max(1, t - this.log[0].t);
    // where they are coming from
    const press = [0, 0, 0, 0]; let inside = 0, out = 0; for (const q of s.zombies) { if (q.dead) continue; const x = q.x - s.hx, z = q.z - s.hz; if (q.state === 'in' || Math.abs(x) < HOUSE.w / 2 - 0.3 && Math.abs(z) < HOUSE.d / 2 - 0.3) { inside++; continue; } out++; if (Math.abs(x) > 45 || Math.abs(z) > 45) continue; const a = x / HOUSE.w, b = z / HOUSE.d; press[Math.abs(a) > Math.abs(b) ? (a > 0 ? 1 : 3) : b > 0 ? 2 : 0]++; }
    const shares = ways.map((w) => cap(w.hp / full)), sides = SIDES.map((name, i) => { const mine = ways.map((w, k) => k).filter((k) => ways[k].side === i), each = mine.map((k) => shares[k]), loss = mine.reduce((a, k) => a + rate('hurt', k), 0), fix = mine.reduce((a, k) => a + rate('fixed', k), 0); let eta = Infinity; for (const k of mine) { const net = rate('hurt', k) - rate('fixed', k); if (ways[k].hp <= 0) eta = 0; else if (net > 0.5) eta = Math.min(eta, ways[k].hp / net); } return { name, share: each.reduce((a, b) => a + b, 0) / each.length, weak: Math.min(...each), loss, fix, eta, open: mine.some((k) => ways[k].hp <= 0), near: press[i] }; });
    // the weakest window matters most: that's where they get in
    const house = 0.6 * shares.reduce((a, b) => a + b, 0) / shares.length + 0.4 * Math.min(...shares), hp = s.men.reduce((a, m) => a + (m.down ? 0 : Math.max(0, m.hp)), 0), crew = cap(hp / s.men.reduce((a, m) => a + m.max, 0)), total = s.over ? 0 : Math.round(100 * cap(0.75 * house + 0.25 * crew - Math.min(0.3, inside * 0.015)) * (s.fort?.stage ? 0.5 + 0.5 * s.fort.integrity : 1));
    const d = this.day; d.hurt += hurt.reduce((a, b) => a + b, 0); d.fixed += fixed.reduce((a, b) => a + b, 0); d.broken += broke; d.low = Math.min(d.low, total); if (!this.line.length || t - this.lineT >= 1) { this.lineT = t; this.line.push(total); if (this.line.length > 60) this.line.shift(); }
    const kills = Math.max(0, s.kills - this.log[0].kills) / all, left = out + inside + (s.remote ? s.left || 0 : s.queue.length), first = sides.reduce((a, b) => (b.eta < a.eta ? b : a)), worst = sides.reduce((a, b) => (b.near > a.near ? b : a)), closeBy = press.reduce((a, b) => a + b, 0), resting = s.rest > 0;
    const state = total >= 70 && !sides.some((q) => q.open) ? 'Green' : total >= 40 ? 'Amber' : 'Red', alert = s.over ? '' : inside > 2 ? `${inside} zombies inside` : resting ? '' : first.eta > 0 && first.eta < 20 ? `${first.name} side breaks in ${Math.max(1, Math.round(first.eta))}s` : first.eta === 0 ? `${sides.filter((q) => q.open).sort((a, b) => b.near - a.near)[0].name} side is open` : closeBy > 12 && worst.near > closeBy * 0.38 ? `Horde coming from the ${worst.name.toLowerCase()}` : '';
    return this.now = { total, state, house, crew, inside, sides, shares, first, alert, kills: kills * 60, clear: !resting && kills > 0.05 && left ? left / kills : null, loss: sides.reduce((a, q) => a + q.loss, 0), fix: sides.reduce((a, q) => a + q.fix, 0), wave: { ...d }, line: this.line };
  }
}
