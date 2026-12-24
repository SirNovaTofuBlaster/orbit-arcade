// The ground right outside: bodies piling up against the walls, the trench and the wrecked cars. Shared by the host's rules and friends' screens.
export const RAMP_WAVE = 10, RAMP = 1.7, LOW = 1.1, HIGH = 2.05, TRENCH = [3.4, 4.7];
const W = 6.5, D = 5, N = 46, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wide = (h) => 1.15 + h * 1.05;
// four wrecks a side: [x, z, turned, colour, side]
export const WRECKS = [[0, 1], [1, 0], [0, -1], [-1, 0]].flatMap(([sx, sz], s) => [-4.6, -1.3, 2.1, 5.3].map((u, i) => { const j = ((i * 7 + s * 5) % 5 - 2) * 0.17, out = 7.9 + j; return sx ? [sx * (W + out), u, j * 1.6, (i + s) % 5, s] : [u, sz * (D + out), Math.PI / 2 + j * 1.6, (i + s) % 5, s]; }));
export const TOWERS = [[10.6, -9.1], [-10.6, 9.1]], LAMPS = [[10.6, 9.1], [-10.6, -9.1]], PIT = [-7.45, 0];
export class Yard {
  constructor() { this.h = new Float32Array(N); this.fill = [0, 0, 0, 0]; this.stack = []; this.works = null; }
  // which metre of wall a spot belongs to, and how far out it is
  near(x, z) { const ox = Math.abs(x) - W, oz = Math.abs(z) - D, d = Math.hypot(Math.max(ox, 0), Math.max(oz, 0)); if (Math.max(ox, oz) < -0.3) return null; return oz > ox ? (z < 0 ? { i: clamp(x + W, 0, 12.99), d, s: 0, a: 0, b: 12 } : { i: 23 + clamp(W - x, 0, 12.99), d, s: 2, a: 23, b: 35 }) : x > 0 ? { i: 13 + clamp(z + D, 0, 9.99), d, s: 1, a: 13, b: 22 } : { i: 36 + clamp(D - z, 0, 9.99), d, s: 3, a: 36, b: 45 }; }
  top(q) { const f = q.i - 0.5, a = Math.floor(f), k = f - a; return this.h[(a + N) % N] * (1 - k) + this.h[(a + 1) % N] * k; }
  pile(x, z) { if (Math.abs(x) > W + 3.6 || Math.abs(z) > D + 3.6) return 0; const q = this.near(x, z); if (!q) return 0; const h = this.top(q); return h < 0.03 ? 0 : h * Math.max(0, 1 - q.d / wide(h)) ** 1.1; }
  ditch(x, z) { const d = Math.max(Math.abs(x) - W, Math.abs(z) - D); return d > TRENCH[0] && d < TRENCH[1] ? this.near(x, z)?.s ?? -1 : -1; }
  wreck(x, z) { const n = [0, 1, 2, 4][this.works?.cars || 0]; if (!n || Math.max(Math.abs(x) - W, Math.abs(z) - D) < 6) return 0; for (const [cx, cz, a, , s] of WRECKS) { if (s >= n) continue; const dx = x - cx, dz = z - cz, u = (dx * Math.sin(a) + dz * Math.cos(a)) / 1.75, v = (dx * Math.cos(a) - dz * Math.sin(a)) / 1.05, k = u * u + v * v; if (k < 1) return (1 - k * k) * 1.05; } return 0; }
  // how high the ground is; bodies lie on top of the trench rather than at the bottom
  ground(x, z, dead) { let y = this.pile(x, z) + this.wreck(x, z); if (this.works?.trench) { const s = this.ditch(x, z); if (s >= 0) y += dead ? -0.12 + this.fill[s] * 0.12 : -0.72 * (1 - this.fill[s]); } return y; }
  add(x, z, v, cap) { const q = this.near(x, z); if (!q || q.d > 3) return false; const i = Math.floor(q.i), h = this.h; for (const [k, m] of [[0, 0.5], [1, 0.25], [-1, 0.25]]) { const n = (i + k + N) % N; h[n] = Math.min(cap, h[n] + v * m); } for (let n = i - 4; n <= i + 4; n++) { const a = (n + N) % N, b = (n + 1 + N) % N, e = h[a] - h[b]; if (Math.abs(e) > 0.5) { const t = (Math.abs(e) - 0.5) / 2 * Math.sign(e); h[a] -= t; h[b] += t; } } return true; }
  // an explosion scatters the pile. Gives back the bodies that went with it
  dig(x, z, R, k = 0.75, most = 7) { let hit = false; for (let i = 0; i < N; i++) { const [px, pz] = this.spot(i), d = Math.hypot(px - x, pz - z); if (d < R + 0.8 && this.h[i] > 0.02) { this.h[i] *= 1 - k * (1 - d / (R + 0.8)); hit = true; } } if (!hit && !this.works?.trench) return []; const out = []; this.stack = this.stack.filter((q) => { if (out.length < most && Math.hypot(q.lx - x, q.lz - z) < R * 0.8) { out.push(q); return false; } return true; }); return out; }
  spot(i, out = 0.5) { return i < 13 ? [i + 0.5 - W, -D - out] : i < 23 ? [W + out, i - 13 + 0.5 - D] : i < 36 ? [W - (i - 23) - 0.5, D + out] : [-W - out, D - (i - 36) - 0.5]; }
  keep(q, hx, hz) { q.lx = q.x - hx; q.lz = q.z - hz; q.y = this.ground(q.lx, q.lz, true) - 0.05; this.stack.push(q); }
  // bodies sink with the pile, and the ones deep inside it can go
  settle(dt, most) { const list = this.stack; if (!list.length) return; for (const q of list) { q.deadT = Math.min(30, q.deadT + dt); const y = this.ground(q.lx, q.lz, true) - 0.05; if (q.y > y) q.y = Math.max(y, q.y - dt * 0.7); q.deep = y - q.y; q.bare = y < 0.02 && !(this.works?.trench && this.ditch(q.lx, q.lz) >= 0 && this.fill[this.ditch(q.lx, q.lz)] > 0.02) ? (q.bare || 0) + dt : 0; } this.stack = list.filter((q) => q.deep < 0.5 && q.bare < 6); while (this.stack.length > most) this.stack.shift(); }
  empty() { this.h.fill(0); this.fill = [0, 0, 0, 0]; this.stack = []; }
}
