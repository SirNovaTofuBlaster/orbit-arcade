// The heavier strikes: what each one costs, where it may land and what it does to the horde. heavyfx.js draws them.
// t: seconds until it lands. R: how far it reaches. run: half the length of the ones that move along a line.
import { hyp } from './hyp.js';
import { soft } from './tier2.js';
export const HEAVY = {
  cluster: { name: 'Cluster missile', cost: 1000, t: 1.1, R: 13, n: 24, r: 3, out: 3 },
  gas: { name: 'Gas missile', cost: 1500, t: 1.2, R: 9.5, out: 4 },
  emp: { name: 'EMP missile', cost: 2200, t: 1.1, R: 24, out: 0 },
  phosphorus: { name: 'White phosphorus', cost: 2800, t: 1.1, R: 12.5, n: 9, r: 2.6, out: 5 },
  cruise: { name: 'Cruise missile', cost: 4200, t: 0.9, R: 10, run: 24, w: 3.4, pace: 40, out: 6 },
  cryo: { name: 'Cryo missile', cost: 6000, t: 1.2, R: 14, out: 3 },
  bunker: { name: 'Bunker buster', cost: 7000, t: 1, R: 15, core: 8, out: 7 },
  thermo: { name: 'Thermobaric missile', cost: 10000, t: 1.1, R: 19, out: 6 },
  rods: { name: 'Rods from orbit', cost: 12000, t: 0.8, R: 22, n: 8, r: 6.5, out: 5 },
  laser: { name: 'Orbital laser', cost: 15000, t: 0.7, R: 5, run: 32, w: 4.2, pace: 17, out: 5.5 },
  mirv: { name: 'Split warhead', cost: 25000, t: 1.7, R: 40, n: 7, r: 15, out: 12 },
  icbm: { name: 'Ballistic missile', cost: 40000, t: 2.8, R: 110, core: 70, out: 14 },
};
// never on the house: moved to just outside the nearest wall. x and z are measured from the middle of it
export function clearOf(x, z, m) { const ox = 6.5 + m - Math.abs(x), oz = 5 + m - Math.abs(z); return ox <= 0 || oz <= 0 ? [x, z] : ox < oz ? [(x < 0 ? -1 : 1) * (6.5 + m), z] : [x, (z < 0 ? -1 : 1) * (5 + m)]; }
// where the pieces of one come down. The same on every screen, so nobody has to send it
export function spots(k, x, z) { const h = HEAVY[k], out = [], turn = Math.abs(Math.sin(x * 12.9898 + z * 78.233)) * 6.28; for (let i = 0; i < h.n; i++) { const ring = h.n < 10, a = turn + (ring ? i / (h.n - 1) * 6.283 : i * 2.39996), d = (h.R - h.r) * (ring ? (i ? (i % 2 ? 1 : 0.72) : 0) : Math.sqrt((i + 0.4) / h.n)); out.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); } return out.map(([a, b]) => clearOf(a, b, Math.min(h.r * 0.8, 9))); }
// the line one flies or burns along, bending round the house
export const track = (k, x, z, a, s) => clearOf(x + Math.cos(a) * s, z - Math.sin(a) * s, HEAVY[k].out);
export const when = { cluster: (i) => 0.45 + i * 0.045, phosphorus: (i) => 0.7 + i * 0.06, rods: (i) => i * 0.3, mirv: (i) => 0.75 + i * 0.16 };

// the host's side of it. Big bangs also shove the horde through the city's own shockwaves
export function rain(s, k, X, Z, a) {
  const h = HEAVY[k]; let [x, z] = clearOf(X - s.hx, Z - s.hz, h.out); const all = (px, pz, r, run) => { const l = []; s.near(s.hx + px, s.hz + pz, r, (q) => { if (q.state !== 'in') l.push(q); }); for (const q of l) if (!q.dead) run(q, hyp(q.x - s.hx - px, q.z - s.hz - pz)); }, smite = (px, pz, r, share) => all(px, pz, r, (q, d) => { const f = Math.min(1, 1.25 - d / r * 0.75); s.shock(q, s.hx + px, s.hz + pz, f, (180 * s.force + share * q.max * soft(q)) * 2, null); });
  if (k === 'cluster') spots(k, x, z).forEach(([p, q], i) => s.soon(h.t + when[k](i), () => smite(p, q, h.r, 0.5)));
  else if (k === 'gas') s.soon(h.t, () => s.acid.push({ x: s.hx + x, z: s.hz + z, r: h.R, t: 13, gas: 1 }));
  else if (k === 'emp') s.soon(h.t, () => all(x, z, h.R, (q) => { if (q.kind === 'goliath') return s.hurtBy(q, q.max * 0.05, 'zap'); q.stun = Math.max(q.stun, 6.5); s.hurt(q, 60 * s.force + q.max * 0.3 * soft(q), { part: 'torso', kind: 'zap' }); }));
  else if (k === 'phosphorus') { s.soon(h.t, () => smite(x, z, h.R * 0.8, 0.12)); spots(k, x, z).forEach(([p, q], i) => s.soon(h.t + when[k](i), () => { s.fires.push({ x: s.hx + p, z: s.hz + q, r: h.r + 0.9, t: 10, white: 1 }); smite(p, q, h.r, 0.25); })); }
  else if (k === 'cruise') { const T = 2 * h.run / h.pace; for (let i = 0; i < 12; i++) s.soon(h.t + T * i / 12, () => { const [p, q] = track(k, x, z, a, -h.run + 2 * h.run * i / 12); smite(p, q, h.w, 0.3); }); s.soon(h.t + T, () => smite(...track(k, x, z, a, h.run), h.R, 1.2)); }
  else if (k === 'cryo') { let ice = []; s.soon(h.t, () => all(x, z, h.R, (q) => { q.frozen = q.kind === 'goliath' ? 1 : 4.2; if (q.kind !== 'goliath') ice.push(q); })); s.soon(h.t + 3.4, () => { for (const q of ice) if (!q.dead) { const d = hyp(q.x - s.hx - x, q.z - s.hz - z) || 1; s.hurt(q, (120 * s.force + q.max * 1.15 * soft(q)) * 1.45, { dx: (q.x - s.hx - x) / d, dz: (q.z - s.hz - z) / d, push: 2, part: 'torso', kind: 'blast' }); } }); }
  else if (k === 'bunker') { s.soon(h.t, () => smite(x, z, 3, 0.8)); s.soon(h.t + 1.3, () => { smite(x, z, h.R, 0.55); smite(x, z, h.core, 1.4); all(x, z, h.R, (q, d) => { const v = 14 * (1.2 - d / h.R) / Math.max(1, q.K.size ** 2); if (q.kind !== 'goliath') { q.vx += (q.x - s.hx - x) / (d || 1) * v; q.vz += (q.z - s.hz - z) / (d || 1) * v; } }); }); }
  else if (k === 'thermo') { for (let i = 1; i < 5; i++) s.soon(h.t + i * 0.35, () => all(x, z, h.R, (q) => { q.snag = 0.6; q.stun = Math.max(q.stun, 0.3); })); s.soon(h.t + 1.7, () => { smite(x, z, h.R, 1); all(x, z, h.R * 1.2, (q) => { if (q.kind !== 'ember') q.burn = Math.max(q.burn, 4); }); }); }
  else if (k === 'rods') spots(k, x, z).forEach(([p, q], i) => s.soon(h.t + when[k](i), () => smite(p, q, h.r, 1.3)));
  else if (k === 'laser') { const T = 2 * h.run / h.pace, n = 30; for (let i = 0; i < n; i++) s.soon(h.t + T * i / n, () => { const [p, q] = track(k, x, z, a, -h.run + 2 * h.run * i / n); all(p, q, h.w, (e) => { e.burn = Math.max(e.burn, 3); s.hurt(e, 90 * s.force + 1.1 * e.max * soft(e), { part: 'torso', kind: Math.random() < 0.4 ? 'blast' : 'fire', push: 0.3 }); }); }); }
  else if (k === 'mirv') spots(k, x, z).forEach(([p, q], i) => s.soon(h.t + when[k](i), () => smite(p, q, h.r, 1.6)));
  else if (k === 'icbm') s.soon(h.t, () => { smite(x, z, h.R, 0.8); smite(x, z, h.core, 2.4); });
}
