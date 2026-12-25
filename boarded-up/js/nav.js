// Which way to the house? A distance map over the streets, so zombies walk round buildings, and over them once they're rubble.
export const SPAN = 100, N = SPAN * 2;
export class Nav {
  constructor(home, block, span = SPAN) { const N = this.n = span * 2; this.x = home.x - span; this.z = home.z - span; this.block = block; this.d = new Float32Array(N * N).fill(Infinity); this.solid = new Uint8Array(N * N); }
  at(x, z) { const N = this.n, i = Math.floor(x - this.x), k = Math.floor(z - this.z); return i < 1 || k < 1 || i >= N - 1 || k >= N - 1 ? -1 : i + k * N; }
  build(goals) {
    const { d, solid, n: N } = this; solid.fill(0); this.block((x0, z0, x1, z1) => { const a = Math.max(0, Math.floor(x0 - this.x)), b = Math.min(N - 1, Math.floor(x1 - this.x)), c = Math.max(0, Math.floor(z0 - this.z)), e = Math.min(N - 1, Math.floor(z1 - this.z)); for (let k = c; k <= e; k++) for (let i = a; i <= b; i++) solid[i + k * N] = 1; });
    d.fill(Infinity); const B = Array.from({ length: 16 }, () => []); let left = 0; for (const [x, z] of goals) { const c = this.at(x, z); if (c >= 0) { d[c] = 0; solid[c] = 0; B[0].push(c); left++; } }
    const near = [[1, 10], [-1, 10], [N, 10], [-N, 10], [N + 1, 14], [N - 1, 14], [1 - N, 14], [-N - 1, 14]]; for (let at = 0; left > 0; at++) { const b = B[at % 16]; for (let q = 0; q < b.length; q++) { const c = b[q]; left--; if (d[c] < at) continue; const i = c % N, k = (c / N) | 0; if (i < 1 || k < 1 || i >= N - 1 || k >= N - 1) continue; for (const [o, w] of near) { const e = c + o; if (solid[e] || (w === 14 && (solid[c + (e % N) - i] || solid[c + (((e / N) | 0) - k) * N]))) continue; if (at + w < d[e]) { d[e] = at + w; B[(at + w) % 16].push(e); left++; } } } b.length = 0; }
  }
  dist(x, z) { const c = this.at(x, z); return c < 0 ? Infinity : this.d[c] / 10; }
  way(x, z) { const N = this.n, c = this.at(x, z); if (c < 0) return null; let best = this.d[c], o = 0; for (const e of [1, -1, N, -N, N + 1, N - 1, 1 - N, -N - 1]) if (this.d[c + e] < best) { best = this.d[c + e]; o = e; } if (!o) return null; const i = c % N, k = (c / N) | 0, e = c + o; return [this.x + (e % N) + 0.5 - x, this.z + ((e / N) | 0) + 0.5 - z]; }
}

// The same map, but wider, smoother and worked out a bit at a time, for thousands of zombies coming from far away.
const FAN = []; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (a || b) FAN.push([a, b, Math.sqrt(a * a + b * b)]);
export class Flow extends Nav {
  constructor(home, block, span) { super(home, block, span); const n = this.n * this.n; this.d2 = new Float32Array(n); this.fx = new Float32Array(n); this.fz = new Float32Array(n); this.stamp = new Uint16Array(n); this.v = 1; this.job = null; }
  // the first one is needed at once, later ones can take a few frames
  build(goals) { this.start(goals); if (!this.ready) { this.ready = true; this.work(1e9); } }
  start(goals) {
    const N = this.n, { solid, d2: d } = this; solid.fill(0); this.block((x0, z0, x1, z1) => { const a = Math.max(0, Math.floor(x0 - this.x)), b = Math.min(N - 1, Math.floor(x1 - this.x)), c = Math.max(0, Math.floor(z0 - this.z)), e = Math.min(N - 1, Math.floor(z1 - this.z)); for (let k = c; k <= e; k++) for (let i = a; i <= b; i++) solid[i + k * N] = 1; }, N / 2);
    d.fill(Infinity); const B = Array.from({ length: 16 }, () => []); let left = 0; for (const [x, z] of goals) { const c = this.at(x, z); if (c >= 0) { d[c] = 0; solid[c] = 0; B[0].push(c); left++; } } this.job = { B, at: 0, left };
  }
  work(most) {
    const J = this.job; if (!J) return; const N = this.n, { solid, d2: d } = this, B = J.B, near = [[1, 10], [-1, 10], [N, 10], [-N, 10], [N + 1, 14], [N - 1, 14], [1 - N, 14], [-N - 1, 14]];
    for (; J.left > 0; J.at++) { if (most <= 0) return; const at = J.at, b = B[at % 16]; for (let q = 0; q < b.length; q++) { const c = b[q]; J.left--; most--; if (d[c] < at) continue; const i = c % N, k = (c / N) | 0; if (i < 1 || k < 1 || i >= N - 1 || k >= N - 1) continue; for (let m = 0; m < 8; m++) { const o = near[m][0], w = near[m][1], e = c + o; if (solid[e] || (w === 14 && (solid[c + (e % N) - i] || solid[c + (((e / N) | 0) - k) * N]))) continue; if (at + w < d[e]) { d[e] = at + w; B[(at + w) % 16].push(e); J.left++; } } } b.length = 0; }
    this.job = null; this.d2 = this.d; this.d = d; this.v = this.v % 65535 + 1;
  }
  // downhill at one square metre, leaning away from walls. Only worked out where somebody walks
  slope(c) {
    const N = this.n, { d, fx, fz } = this, h = d[c]; this.stamp[c] = this.v; let x = 0, z = 0; const i = c % N, k = (c / N) | 0; if (i < 2 || k < 2 || i > N - 3 || k > N - 3) { fx[c] = Math.sign(N / 2 - i); fz[c] = Math.sign(N / 2 - k); return; }
    if (h < Infinity) for (let m = 0; m < 24; m++) { const [a, b, l] = FAN[m], e = d[c + a + b * N], v = e < Infinity ? (h - e) / (l * l) : l < 1.5 ? -5 / l : 0; x += a * v; z += b * v; }
    else { let best = Infinity; for (let m = 0; m < 24; m++) { const [a, b] = FAN[m], e = d[c + a + b * N]; if (e < best) { best = e; x = a; z = b; } } } // inside a wall: straight out
    const l = Math.sqrt(x * x + z * z) || 1; fx[c] = x / l; fz[c] = z / l;
  }
  // smooth direction at a spot, into out[0], out[1]
  flow(x, z, out) {
    const N = this.n, u = x - this.x - 0.5, w = z - this.z - 0.5, i = Math.floor(u), k = Math.floor(w); if (i < 1 || k < 1 || i > N - 3 || k > N - 3) { const a = N / 2 - u, b = N / 2 - w, l = Math.sqrt(a * a + b * b) || 1; out[0] = a / l; out[1] = b / l; return; }
    const { fx, fz, stamp, v, d } = this, f = u - i, g = w - k, c = i + k * N; let X = 0, Z = 0; for (let m = 0; m < 4; m++) { const e = c + (m & 1) + (m >> 1) * N; if (stamp[e] !== v) this.slope(e); const t = ((m & 1) ? f : 1 - f) * ((m >> 1) ? g : 1 - g) * (d[e] < Infinity ? 1 : 0.25); X += fx[e] * t; Z += fz[e] * t; }
    const l = Math.sqrt(X * X + Z * Z) || 1; out[0] = X / l; out[1] = Z / l;
  }
  way(x, z) { const o = [0, 0]; if (this.at(x, z) < 0) return null; this.flow(x, z, o); return o; }
}
