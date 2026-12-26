// The base that grows round the house: first the street, then nine blocks, then twenty-five. Each ring is a wall in sections. Zombies that reach a
// standing section chew on it until it falls, and guards on top shoot back. When a ring falls, everyone drops back to the next one in.
import { hyp } from './hyp.js';
import { SPOT } from './arsenal.js';
import { WORKS, eff } from './works.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const FROM = [10, 22, 38], NAMES = ['The house', 'The street', 'The neighbourhood', 'The military base'], RISE = 16, HIGH = [2.3, 2.6, 4.6], WALK = [0.9, 1.1, 2.2];
export const stageOf = (w) => FROM.filter((v) => w >= v).length;
// where the walls and the middles of the blocks are, from the middle of the house. The city hands over its own; this is for tests
export const GRID = { rect: [[-15.4, 19, -15.4, 19], [-37.4, 41, -37.4, 41], [-63.4, 67, -63.4, 67]], col: [-52, -26, 0, 29.5, 55.5], row: [-52, -26, 0, 29.5, 55.5] };
// blocks where the base puts its own buildings once it reaches them. Until then people live there: how many blocks across and down from the house, and from which stage
export const PLOTS = [[1, 0, 2], [0, 1, 2], [-1, 0, 2], [2, 2, 3], [2, 0, 3], [-2, -2, 3], [2, -2, 3], [-2, 2, 3], [0, -2, 3], [0, 2, 3], [-2, 0, 3], [2, 1, 3], [1, 2, 3]];
const SOLID = { '1,0': [[-7, -3, 3, 5.5], [0.2, -3, 3, 5.5]], '-1,0': [[-6.4, -4.4, 2.6, 4.5], [0.4, -4.4, 2.6, 4.5]], '0,1': [[-4, -5, 5.5, 3.8]], '2,1': [[0, 0.6, 7.5, 6.5]], '2,0': [[0, -5, 8.4, 2.6], [0, 4.6, 8.4, 2.6]], '1,2': [[0, -5, 9.2, 4.3], [0, 5.2, 9.2, 4.3]], '0,2': [[-5, -5.4, 4, 3.2]], '-2,0': [[-6.4, 0, 3.2, 7], [1, 0, 3.2, 7]], '0,-2': [[5, -3, 2.2, 2.2], [-4.6, 5, 4, 3]] };
const START = structuredClone(SPOT), put = (k, v) => { const a = SPOT[k]; if (Array.isArray(a[0])) a.forEach((q, i) => { [q[0], q[1]] = v[i]; }); else [a[0], a[1]] = v; };
// every big upgrade moves out to its own plot as the base grows
export function settle(stage, G = GRID) {
  for (const k in START) put(k, START[k]); if (!stage) return; const [x0, x1, z0, z1] = G.rect[stage - 1], c = (i, j) => [G.col[i + 2], G.row[j + 2]], by = (p, x, z) => [p[0] + x, p[1] + z];
  if (stage === 1) { const L = x0 + 2.6, R = x1 - 2.8, T = z0 + 2.4, B = z1 - 2.8; for (const [k, v] of Object.entries({ tesla: [[L, B - 6], [R, T + 7]], squad: [3, B - 0.6], rail: [L, 3], silo: [R - 0.4, B - 6], siren: [-4, T], swarm: [-6, B], uplink: [L, -5], gravity: [6, T], pad: [R - 0.6, 1.5], command: [0.9, T], reactor: [9.5, B] })) put(k, v); return; }
  if (stage === 2) { for (const [k, v] of Object.entries({ tesla: [[x0 + 4, z0 + 4], [x1 - 4, z1 - 4]], squad: [G.col[3] - 15, z1 - 5], rail: by(c(1, 0), 7, 6), silo: by(c(-1, 0), 7, -7), siren: by(c(0, 1), 7.5, -7.5), swarm: by(c(0, 1), 4, 7), uplink: by(c(-1, 0), 7.5, 1), gravity: by(c(0, 1), -7.5, 7), pad: by(c(1, 0), 7, -6.5), command: by(c(0, 1), 0.5, 2.5), reactor: by(c(1, 0), -7, 7) })) put(k, v); return; }
  for (const [k, v] of Object.entries({ tesla: [[x0 + 5, c(-1, -1)[1] - 13], [x1 - 5, c(1, 1)[1] + 13]], squad: [G.col[3] - 15, z1 - 6], rail: by(c(2, -2), 0, 0), silo: c(-2, -2), siren: by(c(-2, -2), 6, 7), swarm: by(c(2, -2), -7.5, 7.5), uplink: by(c(0, -2), -7, -6), gravity: by(c(-2, 2), 5, -5), pad: by(c(2, 2), -5, -5), command: by(c(0, 1), 7, 3), reactor: by(c(-2, 2), -5, 5) })) put(k, v);
}
// one ring: its sections, side by side. side 0 back, 1 front, 2 left, 3 right
function ring([x0, x1, z0, z1], i) { const sec = []; for (let side = 0; side < 4; side++) { const a = side < 2 ? x0 : z0, b = side < 2 ? x1 : z1, n = Math.max(3, Math.round((b - a) / (i ? 13 : 8.6))); for (let k = 0; k < n; k++) sec.push({ side, k, a: a + (b - a) * k / n, b: a + (b - a) * (k + 1) / n, hp: 0, max: 1, press: 0, bite: 0, up: false, i: sec.length }); } return { i, rect: [x0, x1, z0, z1], sec, on: false, per: [0, 1, 2, 3].map((s) => sec.filter((q) => q.side === s)) }; }
export class Fort {
  constructor(sim, grid = GRID) { this.s = sim; this.grid = grid; this.stage = 0; this.rise = RISE; this.rings = grid.rect.map(ring); this.fireT = 0; this.front = null; this.shots = 0; settle(0, grid); }
  strength(i) { const s = this.s; return 1.075 ** Math.max(0, s.wave - 1) * [1500, 2300, 3200][i] * (1 + 0.14 * eff(s.works.walls)); }
  // the ring that still stands furthest out
  look() { this.front = null; for (const r of this.rings) if (r.on && r.sec.some((q) => q.up)) { const down = r.sec.filter((q) => !q.up && q.was).length; r.torn = down; if (down < r.sec.length * 0.4) this.front = r; } }
  grow(w) { const n = stageOf(w); if (n <= this.stage) return false; this.stage = n; this.rise = 0; this.rings.forEach((r) => { r.on = r.i < n; }); settle(n, this.grid); this.s.dirty = true; this.s.stale = 9; this.s.say('grow', { n }); return true; }
  // between waves everything is put back up
  mend(w) { this.grow(w); for (const r of this.rings) if (r.on) for (const q of r.sec) { q.max = this.strength(r.i); if (q.up || this.rise >= RISE) { q.hp = q.max; q.up = true; q.was = true; } q.bite = 0; } this.look(); }
  out(x, z, r = this.front) { return r ? Math.max(r.rect[0] - x, x - r.rect[1], r.rect[2] - z, z - r.rect[3]) : 99; } // how far outside a ring
  at(r, x, z) { const [x0, x1, z0, z1] = r.rect, d = [z - z0, z1 - z, x - x0, x1 - x]; let s = 0; for (let i = 1; i < 4; i++) if (d[i] < d[s]) s = i; const l = r.per[s], u = s < 2 ? x : z; return l[clamp(Math.floor((u - l[0].a) / (l[0].b - l[0].a)), 0, l.length - 1)]; }
  // a spot just behind the wall, where the fighting is worst
  post(n) { const r = this.front; if (!r) return null; const l = r.sec.filter((q) => q.up).sort((a, b) => b.press - a.press), q = l[Math.min(n >> 1, l.length - 1)]; if (!q || q.press < 1) return null; const u = (q.a + q.b) / 2 + (n % 2 ? 1.6 : -1.6), [x0, x1, z0, z1] = r.rect; return q.side === 0 ? [u, z0 + 1.7] : q.side === 1 ? [u, z1 - 1.7] : q.side === 2 ? [x0 + 1.7, u] : [x1 - 1.7, u]; }
  bound(x, z) { const r = this.front || this.rings[Math.max(0, this.stage - 1)], [x0, x1, z0, z1] = r.rect; return [clamp(x, x0 + 1.6, x1 - 1.6), clamp(z, z0 + 1.6, z1 - 1.6)]; }
  get integrity() { let a = 0, b = 0; for (const r of this.rings) if (r.on) for (const q of r.sec) { b++; a += q.up ? q.hp / q.max : 0; } return b ? a / b : 1; }
  step(dt) {
    const s = this.s; if (!this.stage) return; if (this.rise < RISE) { const was = this.rise; this.rise += dt; for (const r of this.rings) if (r.on) for (const q of r.sec) if (!q.was && this.rise / RISE > 0.1 + 0.8 * q.i / r.sec.length) { q.max = this.strength(r.i); q.hp = q.max; q.up = q.was = true; } if (was < RISE && this.rise >= RISE) s.dirty = true; this.look(); }
    const { hx, hz } = s, Z = s.zombies, R = this.rings, by = Z.length > 1500 ? 2 : 1; this.turn = ((this.turn || 0) + 1) % by; for (const r of R) if (r.on) for (const q of r.sec) { q.count = 0; q.hurt = 0; }
    for (let n = this.turn; n < Z.length; n += by) { const q = Z[n]; if (q.dead || q.ring === -1 || q.state === 'in' || q.state === 'climb') continue; let i = q.ring ?? 2; while (i >= 0 && !R[i].on) i--; if (i < 0) continue; const r = R[i], [x0, x1, z0, z1] = r.rect, x = q.x - hx, z = q.z - hz, d = Math.min(x - x0, x1 - x, z - z0, z1 - z); if (d < -0.7) continue; if (d > 3) { q.ring = i - 1; continue; }
      const c = this.at(r, x, z); if (!c.up) { if (d > 1) q.ring = i - 1; continue; } const side = c.side, big = q.K.tough ? 6 : 1; q.idle = 0; q.px = q.x; q.pz = q.z; // it stands against the wall, and drifts towards the nearest hole in it
      if (d > -0.55) { const o = 0.55 + (q.id % 5) * 0.05; if (side === 0) q.z = hz + z0 - o; else if (side === 1) q.z = hz + z1 + o; else if (side === 2) q.x = hx + x0 - o; else q.x = hx + x1 + o; if (q.wx !== undefined) { if (side < 2) q.wz = 0; else q.wx = 0; } }
      c.count += by; if (c.count <= 16 && !(q.stun > 0.1 || q.frozen > 0)) c.hurt += by * q.K.dmg * q.might * big * (q.lost.armL && q.lost.armR ? 0.4 : 1); if (c.gap) { const v = c.gap * 1.5 * dt * by; if (side < 2) q.x += v; else q.z += v; } }
    let fell = false; for (const r of R) if (r.on) for (const c of r.sec) { c.press += (c.count - c.press) * Math.min(1, dt * 3); if (!c.up || !c.hurt) continue; c.hp -= c.hurt * 0.9 * dt; if ((c.bite -= dt) < 0) { c.bite = rnd(0.3, 0.6); s.say('gnaw', { r: r.i, c: c.i }); } if (c.hp <= 0) { c.up = false; c.hp = 0; fell = true; s.say('fell', { r: r.i, c: c.i }); } }
    if (fell) { const was = this.front; this.look(); for (const r of R) for (const l of r.per) for (const c of l) { const o = l.filter((q) => !q.up).sort((a, b) => Math.abs(a.k - c.k) - Math.abs(b.k - c.k))[0]; c.gap = o && Math.abs(o.k - c.k) <= 2 ? Math.sign(o.k - c.k) : 0; } if (was && this.front !== was) s.say('lost', { r: was.i }); }
    this.guards(dt); this.neighbours(dt);
  }
  // the houses inside the walls that still stand. People live in them, and shoot from the windows at whatever comes near
  neighbours(dt) {
    const s = this.s, r = this.front; if (!s.homes || !r) { this.lived = []; return; } if ((this.lookT = (this.lookT || 0) - dt) <= 0) { this.lookT = 1; this.lived = s.homes(); } const l = this.lived || []; if (!l.length || s.over || (this.homeT = (this.homeT || 0) - dt) > 0) return; this.homeT = Math.max(0.16, 2.2 / l.length);
    for (let n = 0; n < 3; n++) { const h = l[Math.floor(Math.random() * l.length)]; let q = null; const a = Math.atan2(h.x, h.z) + rnd(-0.9, 0.9), far = rnd(5, 12); s.near(s.hx + h.x + Math.sin(a) * far, s.hz + h.z + Math.cos(a) * far, 3.4, (e) => { q = e; return true; }); if (!q) continue; const x = q.x - s.hx, z = q.z - s.hz, d = hyp(x - h.x, z - h.z) || 1, ux = (x - h.x) / d, uz = (z - h.z) / d, k = Math.min(h.w / 2 / Math.max(0.01, Math.abs(ux)), h.d / 2 / Math.max(0.01, Math.abs(uz)));
      s.say('guard', { x: h.x + ux * k, z: h.z + uz * k, y: h.h * 0.62, tx: x, tz: z }); s.hurt(q, s.arms.dmg * [0.9, 1, 1.2][r.i], { dx: ux, dz: uz, push: 0.8, rip: 1.2 }); return; }
  }
  // guards: a few for each section that is under attack, or has something in sight
  guards(dt) {
    const s = this.s, r = this.front; if (!r || s.over || (this.fireT -= dt) > 0) return; this.fireT = [0.3, 0.2, 0.13][r.i]; const l = r.sec.filter((q) => q.up && q.press > 0.5); const c = l.length ? l[Math.floor(Math.random() * l.length)] : null; if (!c) return;
    const u = rnd(c.a, c.b), [x0, x1, z0, z1] = r.rect, p = c.side === 0 ? [u, z0] : c.side === 1 ? [u, z1] : c.side === 2 ? [x0, u] : [x1, u], n = [[0, -1], [0, 1], [-1, 0], [1, 0]][c.side], far = rnd(1, 9); let best = null, d0 = 1e9; s.near(s.hx + p[0] + n[0] * far, s.hz + p[1] + n[1] * far, 2.6, (q) => { const d = hyp(q.x - s.hx - p[0], q.z - s.hz - p[1]); if (d < d0) { d0 = d; best = q; } }); if (!best) return;
    s.say('guard', { x: p[0] - n[0] * 0.9, z: p[1] - n[1] * 0.9, y: WALK[r.i] + 1.35, tx: best.x - s.hx, tz: best.z - s.hz }); s.hurt(best, s.arms.dmg * [1.1, 1.3, 1.5][r.i], { dx: n[0], dz: n[1], push: 1, rip: 1.4 });
  }
  // big buildings on the plots are in the way
  block(put) { if (this.stage < 2) return; const { hx, hz } = this.s, G = this.grid; for (const [i, j, from] of PLOTS) if (this.stage >= from) for (const [x, z, a, b] of SOLID[i + ',' + j] || []) { const X = hx + G.col[i + 2] + x, Z = hz + G.row[j + 2] + z; put(X - a, Z - b, X + a, Z + b); } }
  pack() { return [this.stage, Math.round(Math.min(this.rise, RISE) * 5), this.rings.filter((r) => r.on).map((r) => r.sec.map((q) => (q.up ? String.fromCharCode(49 + Math.round(8 * q.hp / q.max)) : q.was ? '0' : '-')).join('')).join('|'), this.front ? this.front.i : -1]; }
  unpack([n, rise, t, f]) { if (n !== this.stage) { this.stage = n; settle(n, this.grid); this.rings.forEach((r) => { r.on = r.i < n; }); } this.rise = rise / 5; const l = t ? t.split('|') : []; this.rings.forEach((r, i) => r.on && r.sec.forEach((q, k) => { const c = l[i]?.[k] || '-'; q.was = c !== '-'; q.up = c > '0'; q.max = 1; q.hp = q.up ? (c.charCodeAt(0) - 49) / 8 : 0; })); this.front = f >= 0 ? this.rings[f] : null; }
}
