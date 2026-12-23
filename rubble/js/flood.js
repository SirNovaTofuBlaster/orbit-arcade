// Running water. Rivers and the sea never run dry; everywhere else water lies on the ground and flows downhill
// from cell to cell. Only the part of the map that has loose water in it is worked out.
export const LEVEL = -0.15; // where the river's surface sits
const G = 15, MIN = 0.03;
export class Flood {
  constructor(n, cell, bed) { this.n = n; this.L = cell; this.bed = bed; const k = n * n; this.h = new Float32Array(k); this.qx = new Float32Array(k); this.qz = new Float32Array(k); this.src = new Uint8Array(k); this.box = null; this.on = false; this.calm = 0; this.drawn = [0, 0, n - 1, n - 1]; this.fast = []; for (let i = 0; i < k; i++) if (bed[i] < -4) { this.src[i] = 1; this.h[i] = LEVEL - bed[i]; } }
  wet(i) { return this.src[i] === 1 || this.h[i] > 0.25; }
  wake(a, b, c, d) { const N = this.n - 2, q = this.box, t = (v) => Math.max(1, Math.min(N, Math.floor(v))); this.box = q ? [Math.min(q[0], t(a)), Math.min(q[1], t(b)), Math.max(q[2], t(c)), Math.max(q[3], t(d))] : [t(a), t(b), t(c), t(d)]; this.on = true; this.calm = 0; }
  mark(a, b, c, d) { const q = this.drawn, N = this.n - 1, t = (v) => Math.max(0, Math.min(N, Math.floor(v))); this.drawn = q ? [Math.min(q[0], t(a)), Math.min(q[1], t(b)), Math.max(q[2], t(c)), Math.max(q[3], t(d))] : [t(a), t(b), t(c), t(d)]; }
  step(dt) {
    if (!this.on) return; const { n, L, bed, h, qx, qz, src } = this, [x0, z0, x1, z1] = this.box, push = dt * G * L * 0.42, slow = Math.exp(-dt * 0.5), area = L * L; let most = 0, edge = false; this.fast.length = 0;
    for (let k = z0; k <= z1; k++) for (let i = x0, c = x0 + k * n; i <= x1; i++, c++) { // speed the water up between neighbours
      const a = bed[c] + h[c]; for (let s = 0; s < 2; s++) { const q = s ? qz : qx, e = s ? c + n : c + 1, b = bed[e] + h[e]; let f = q[c] * slow + push * (a - b); if (f > 0 ? h[c] < MIN || a <= bed[e] : h[e] < MIN || b <= bed[c]) f = 0; if (src[c] && src[e]) f = 0; const deep = f > 0 ? h[c] : h[e], cap = deep * L * 9; q[c] = f > cap ? cap : f < -cap ? -cap : f; }
    }
    for (let k = z0; k <= z1; k++) for (let i = x0, c = x0 + k * n; i <= x1; i++, c++) { // never pour out more than is there
      if (src[c]) continue; const out = Math.max(0, qx[c]) + Math.max(0, qz[c]) + Math.max(0, -qx[c - 1]) + Math.max(0, -qz[c - n]); if (out * dt <= h[c] * area) continue; const s = h[c] * area / (out * dt || 1); if (qx[c] > 0) qx[c] *= s; if (qz[c] > 0) qz[c] *= s; if (qx[c - 1] < 0) qx[c - 1] *= s; if (qz[c - n] < 0) qz[c - n] *= s;
    }
    for (let k = z0; k <= z1; k++) for (let i = x0, c = x0 + k * n; i <= x1; i++, c++) {
      if (src[c]) continue; const d = (qx[c - 1] - qx[c] + qz[c - n] - qz[c]) * dt / area; if (d || h[c]) { h[c] = Math.max(0, h[c] + d); if (h[c] < MIN && d <= 0) h[c] = Math.max(0, h[c] - dt * 0.02); const m = Math.abs(d); if (m > most) most = m; if (h[c] > MIN && (i === x0 || i === x1 || k === z0 || k === z1)) edge = true; if (h[c] > 0.15 && this.fast.length < 40 && (qx[c] * qx[c] + qz[c] * qz[c]) > (h[c] * L * 3.4) ** 2 && Math.random() < 0.08) this.fast.push(c); }
    }
    if (edge) this.wake(x0 - 3, z0 - 3, x1 + 3, z1 + 3); this.mark(x0 - 1, z0 - 1, x1 + 1, z1 + 1); this.calm = most < 0.0012 ? this.calm + dt : 0; if (this.calm > 1.5) { this.on = false; this.box = null; qx.fill(0); qz.fill(0); }
  }
}
