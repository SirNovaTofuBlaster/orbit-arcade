// Which way to the house? A distance map over the streets, so zombies walk round buildings, and over them once they're rubble.
export const SPAN = 100, N = SPAN * 2;
export class Nav {
  constructor(home, block) { this.x = home.x - SPAN; this.z = home.z - SPAN; this.block = block; this.d = new Float32Array(N * N).fill(Infinity); this.solid = new Uint8Array(N * N); }
  at(x, z) { const i = Math.floor(x - this.x), k = Math.floor(z - this.z); return i < 1 || k < 1 || i >= N - 1 || k >= N - 1 ? -1 : i + k * N; }
  build(goals) {
    const { d, solid } = this; solid.fill(0); this.block((x0, z0, x1, z1) => { const a = Math.max(0, Math.floor(x0 - this.x)), b = Math.min(N - 1, Math.floor(x1 - this.x)), c = Math.max(0, Math.floor(z0 - this.z)), e = Math.min(N - 1, Math.floor(z1 - this.z)); for (let k = c; k <= e; k++) for (let i = a; i <= b; i++) solid[i + k * N] = 1; });
    d.fill(Infinity); const B = Array.from({ length: 16 }, () => []); let left = 0; for (const [x, z] of goals) { const c = this.at(x, z); if (c >= 0) { d[c] = 0; solid[c] = 0; B[0].push(c); left++; } }
    const near = [[1, 10], [-1, 10], [N, 10], [-N, 10], [N + 1, 14], [N - 1, 14], [1 - N, 14], [-N - 1, 14]]; for (let at = 0; left > 0; at++) { const b = B[at % 16]; for (let q = 0; q < b.length; q++) { const c = b[q]; left--; if (d[c] < at) continue; const i = c % N, k = (c / N) | 0; if (i < 1 || k < 1 || i >= N - 1 || k >= N - 1) continue; for (const [o, w] of near) { const e = c + o; if (solid[e] || (w === 14 && (solid[c + (e % N) - i] || solid[c + (((e / N) | 0) - k) * N]))) continue; if (at + w < d[e]) { d[e] = at + w; B[(at + w) % 16].push(e); left++; } } } b.length = 0; }
  }
  dist(x, z) { const c = this.at(x, z); return c < 0 ? Infinity : this.d[c] / 10; }
  way(x, z) { const c = this.at(x, z); if (c < 0) return null; let best = this.d[c], o = 0; for (const e of [1, -1, N, -N, N + 1, N - 1, 1 - N, -N - 1]) if (this.d[c + e] < best) { best = this.d[c + e]; o = e; } if (!o) return null; const i = c % N, k = (c / N) | 0, e = c + o; return [this.x + (e % N) + 0.5 - x, this.z + ((e / N) | 0) + 0.5 - z]; }
}
