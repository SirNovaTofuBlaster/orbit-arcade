// Running water. Rivers and the sea never run dry; everywhere else water lies on the ground, runs downhill, sloshes, bounces off
// walls and settles. Shallow-water flow between neighbouring cells (with inertia, so waves travel), worked out only in the
// 16 by 16 tiles where something is moving.
export const LEVEL = -0.15; // where the river's surface sits
const G = 15, MIN = 0.02, T = 16, ROUGH = G * 0.0016, STILL = 0.0005;
export class Flood {
  constructor(n, cell, bed) {
    this.n = n; this.L = cell; this.bed = bed; const k = n * n, F = () => new Float32Array(k); this.h = F(); this.qx = F(); this.qz = F(); this.f = F(); this.src = new Uint8Array(k); this.wall = new Uint8Array(k); // depth, flow to the right and down (m2/s), foam, endless water, what water can't enter
    this.tn = Math.ceil(n / T); const m = this.tn * this.tn; this.act = new Uint8Array(m); this.rest = new Float32Array(m); this.fresh = new Uint8Array(m).fill(1); this.live = []; this.feeds = []; this.on = false; this.fast = []; this.ms = 0;
    for (let i = 0; i < k; i++) if (bed[i] < -4) { this.src[i] = 1; this.h[i] = LEVEL - bed[i]; }
  }
  wet(i) { return this.src[i] === 1 || (this.h[i] > 0.25 && this.bed[i] < -0.6); }
  at(x, z) { const n = this.n, h = n * this.L / 2, i = Math.floor((x + h) / this.L), k = Math.floor((z + h) / this.L); return i < 1 || k < 1 || i > n - 2 || k > n - 2 ? -1 : i + k * n; }
  start(t) { this.rest[t] = 0; this.on = true; if (this.act[t]) return; this.act[t] = 1; this.live.push(t); }
  wakeCell(c) { this.start(Math.floor(c % this.n / T) + Math.floor(c / this.n / T) * this.tn); }
  over(a, b, c, d, fn) { const N = this.tn - 1, t = (v) => Math.max(0, Math.min(N, Math.floor(v / T))); for (let k = t(b); k <= t(d); k++) for (let i = t(a); i <= t(c); i++) fn(i + k * this.tn); }
  wake(a, b, c, d) { this.over(a, b, c, d, (t) => this.start(t)); }
  mark(a, b, c, d) { this.over(a, b, c, d, (t) => { this.fresh[t] = 1; }); }
  // something heavy or explosive lands in it: a hollow in the middle, a ring of water thrown up round it
  stir(x, z, r, k = 1) {
    const { n, L, h, src, wall } = this, H = n * L / 2, m = Math.ceil(r * 1.5 / L), ci = Math.floor((x + H) / L), ck = Math.floor((z + H) / L); let took = 0, any = 0, deep = 0; const ring = [];
    for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) { const i = ci + a, j = ck + b; if (i < 1 || j < 1 || i > n - 2 || j > n - 2) continue; const c = i + j * n, d = Math.hypot((i + 0.5) * L - H - x, (j + 0.5) * L - H - z) / r; if (h[c] < 0.08 || src[c] || wall[c]) continue; any++; deep = Math.max(deep, h[c]); if (d < 0.8) { const v = h[c] * Math.min(0.9, 0.75 * k) * (1 - d / 0.8); h[c] -= v; took += v; this.f[c] = 1; } else if (d < 1.5) ring.push(c); }
    for (const c of ring) { h[c] += Math.min(1.6, took / ring.length); this.f[c] = 1; } if (any) this.wake(ci - m - 1, ck - m - 1, ci + m + 1, ck + m + 1); return any * L * L > 6 ? deep : 0;
  }
  feed(x, z, rate, to, pit) { const i = this.at(x, z); if (i < 0) return null; const q = { i, rate, to, pit: pit ?? i, run: true }; // pours in at one spot until the water in the pit stands that high
    this.feeds.push(q); this.wakeCell(i); return q; }
  step(dt) {
    for (const q of this.feeds) { const c = q.i; q.run = this.bed[q.pit] + this.h[q.pit] < q.to; if (!q.run) continue; const d = q.rate * dt / (this.L * this.L); this.h[c] += d; this.f[c] = 1; this.wakeCell(c); }
    if (!this.on) return; const t0 = performance.now(), { n, L, bed, h, f, qx, qz, src, wall, tn, act, live, rest } = this, k0 = G * dt / L, k1 = dt / L, damp = Math.exp(-dt * 0.13), fade = Math.exp(-dt * 0.8), rub = ROUGH * dt; this.fast.length = 0;
    for (let a = 0; a < live.length; a++) { // speed the water up between neighbours. Tiles it reaches join the end of the list
      const t = live[a], tx = t % tn, tz = Math.floor(t / tn), x0 = Math.max(1, tx * T), z0 = Math.max(1, tz * T), x1 = Math.min(n - 2, tx * T + T - 1), z1 = Math.min(n - 2, tz * T + T - 1), left = tx > 0 && !act[t - 1], up = tz > 0 && !act[t - tn];
      for (let k = z0; k <= z1; k++) for (let i = x0, c = x0 + k * n; i <= x1; i++, c++) {
        const hc = h[c], ba = bed[c], ea = ba + hc; if (hc > MIN) { if (left && i === x0 && !wall[c - 1] && ea > bed[c - 1] + h[c - 1] + 0.01 && !act[t - 1]) this.start(t - 1); if (up && k === z0 && !wall[c - n] && ea > bed[c - n] + h[c - n] + 0.01 && !act[t - tn]) this.start(t - tn); }
        for (let s = 0; s < 2; s++) {
          const q = s ? qz : qx, st = s ? n : 1, e = c + st, he = h[e]; if ((hc < MIN && he < MIN) || wall[c] || wall[e] || (src[c] && src[e])) { if (q[c]) q[c] = 0; continue; }
          const bb = bed[e], eb = bb + he, hf = (ea > eb ? ea : eb) - (ba > bb ? ba : bb); if (hf < MIN) { q[c] = 0; continue; }
          let v = 0.88 * q[c] + 0.06 * (q[c - st] + q[e]); v = (v * damp - k0 * hf * (eb - ea)) / (1 + rub * Math.abs(v) / (hf * hf * Math.sqrt(Math.sqrt(hf)))); const cap = hf * Math.min(11, 1.6 * Math.sqrt(G * hf)); if (v > cap) v = cap; else if (v < -cap) v = -cap;
          if (s ? k === z1 && k < n - 2 : i === x1 && i < n - 2) { const o = s ? t + tn : t + 1; if (!act[o]) { if (v < 0.004 && v > -0.004) v = 0; else this.start(o); } } q[c] = v;
        }
      }
    }
    for (const t of live) { // never pour out more than is there
      const tx = t % tn, tz = Math.floor(t / tn), x0 = Math.max(1, tx * T), z0 = Math.max(1, tz * T), x1 = Math.min(n - 2, tx * T + T - 1), z1 = Math.min(n - 2, tz * T + T - 1);
      for (let k = z0; k <= z1; k++) for (let i = x0, c = x0 + k * n; i <= x1; i++, c++) { if (src[c]) continue; const a = qx[c], b = qz[c], d = qx[c - 1], e = qz[c - n], out = ((a > 0 ? a : 0) + (b > 0 ? b : 0) - (d < 0 ? d : 0) - (e < 0 ? e : 0)) * k1; if (out <= h[c]) continue; const s = h[c] / out; if (a > 0) qx[c] = a * s; if (b > 0) qz[c] = b * s; if (d < 0) qx[c - 1] = d * s; if (e < 0) qz[c - n] = e * s; }
    }
    for (const t of live) {
      const tx = t % tn, tz = Math.floor(t / tn), x0 = Math.max(1, tx * T), z0 = Math.max(1, tz * T), x1 = Math.min(n - 2, tx * T + T - 1), z1 = Math.min(n - 2, tz * T + T - 1); let most = 0, wet = false;
      for (let k = z0; k <= z1; k++) for (let i = x0, c = x0 + k * n; i <= x1; i++, c++) {
        if (src[c]) continue; const a = qx[c], b = qz[c], p = qx[c - 1], r = qz[c - n], d = (p - a + r - b) * k1; let v = h[c] + d; if (v <= 0) { if (h[c]) { h[c] = 0; f[c] = 0; } continue; } const flat = bed[c] > -0.5; if (flat) v -= dt * (0.008 + 0.06 * v); else if (v < MIN && d <= 0) v -= dt * 0.02; if (v < 0) v = 0; h[c] = v; wet = true; const m = d < 0 ? -d : d; if (m > most) most = m; if (flat && v > 0.004) most = 1; // streets drain
        const ux = (p + a) * 0.5 / (v > 0.05 ? v : 0.05), uz = (r + b) * 0.5 / (v > 0.05 ? v : 0.05), sp = Math.sqrt(ux * ux + uz * uz); let w = f[c]; w += k1 * (ux > 0 ? ux * (f[c - 1] - w) : -ux * (f[c + 1] - w)) + k1 * (uz > 0 ? uz * (f[c - n] - w) : -uz * (f[c + n] - w)); w *= fade; // foam: made where it's fast or runs into something, carried along, gone in a few seconds
        if (sp > 3) w += (sp - 3) * dt * 0.3; if (d > 0.015) w += d * 1.6; if (sp > 0.9 && (wall[c - 1] || wall[c + 1] || wall[c - n] || wall[c + n])) w += dt * sp * 0.7; f[c] = w > 1 ? 1 : w < 0.004 ? 0 : w; if (sp > 3.4 && v > 0.15 && this.fast.length < 40 && Math.random() < 0.06) this.fast.push(c);
      }
      const R = this.fresh; R[t] = 1; if (tx) R[t - 1] = 1; if (tz) R[t - tn] = 1; if (tx < tn - 1) R[t + 1] = 1; if (tz < tn - 1) R[t + tn] = 1; if (most < STILL) rest[t] += dt; else rest[t] = 0; if (!wet) rest[t] = 9;
    }
    let j = 0; for (const t of live) { if (rest[t] < 1.6) { live[j++] = t; continue; } act[t] = 0; const tx = t % tn, tz = Math.floor(t / tn), e = Math.min(n, tx * T + T), g = Math.min(n, tz * T + T); for (let k = tz * T; k < g; k++) { qx.fill(0, tx * T + k * n, e + k * n); qz.fill(0, tx * T + k * n, e + k * n); f.fill(0, tx * T + k * n, e + k * n); } } live.length = j; this.on = j > 0; this.ms += (performance.now() - t0 - this.ms) * 0.05;
  }
}
