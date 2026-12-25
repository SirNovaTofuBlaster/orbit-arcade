// Destruction. A shockwave rolls out from the blast; each cell is broken, bruised or left alone by the pressure that
// reaches it. Then every hit building is asked "can what's left still hold this up?" If not, it topples or pancakes,
// and whatever it lands on gets hit too.
import { MATS } from './city.js';
import { Flood, LEVEL } from './flood.js';
import { Frame } from './frame.js';
import { bowl, seedOf, lay, DEEP } from './sewer.js';
const G = 15, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const TILE = 6, RUB = 2.2;

export class World {
  constructor(city, max = 13000) {
    const n = city.n; this.c = city; city.wx = new Float32Array(n); city.wy = new Float32Array(n); city.wz = new Float32Array(n); this.alive = new Uint8Array(n).fill(1); this.hp = new Float32Array(n); this.str = new Float32Array(n); this.harm = new Float32Array(n); this.heat = new Float32Array(n); this.mats = city.MAT.map((k) => MATS[k]);
    let worth = 0; for (let i = 0; i < n; i++) worth += this.mats[city.mat[i]].value; this.rate = 3.6e6 / worth; // every city is worth the same, rich or poor
    for (let i = 0; i < n; i++) this.hp[i] = this.str[i] = this.mats[city.mat[i]].strength * (city.tough || 1);
    this.t = 0; this.money = 0; this.domino = 1; this.falling = false; this.quakes = []; this.flames = []; this.twist = null; this.lost = 0; this.events = []; this.dirty = new Set(); this.groups = []; this.checks = []; this.waves = []; this.fires = []; this.jobs = []; this.holes = []; this.count = 0; this.total = n;
    for (const b of city.buildings) { b.left = b.count; b.value = 0; b.load0 = b.lv0 = null; this.levels(b, true); b.kids = new Map(); for (const [on, e] of b.extras) { if (!b.kids.has(on)) b.kids.set(on, []); b.kids.get(on).push(e); } }
    // which buildings stand near a spot
    this.T = Math.ceil(city.size / TILE) + 2; this.tiles = Array.from({ length: this.T * this.T }, () => []); const at = (v) => clamp(Math.floor((v + city.half) / TILE) + 1, 0, this.T - 1);
    for (const b of city.buildings) for (let i = at(b.x - b.w / 2); i <= at(b.x + b.w / 2); i++) for (let k = at(b.z - b.d / 2); k <= at(b.z + b.d / 2); k++) this.tiles[i + k * this.T].push(b); this.tileOf = at;
    this.RN = Math.ceil(city.size * 1.3 / RUB); this.rub = new Float32Array(this.RN * this.RN); this.gnd = new Float32Array(this.RN * this.RN); { const h = this.RN * RUB / 2; if (!city.dryAll) for (let i = 0; i < this.RN; i++) for (let k = 0; k < this.RN; k++) { const x = (i + 0.5) * RUB - h, z = (k + 0.5) * RUB - h; if (Math.max(Math.abs(x), Math.abs(z)) < city.half && city.river(x, z) < 0.85) this.gnd[i + k * this.RN] = -5; } } // things that land in water sink
    this.flood = new Flood(this.RN, RUB, this.gnd); this.pipes = []; this.drift = []; this.worn = []; this.solid();
    // loose chunks
    this.max = max; const F = (k) => new Float32Array(max * k); this.P = F(3); this.V = F(3); this.Q = F(4); this.W = F(3); this.S = F(3); this.col = F(3); this.dat = F(4); this.st = new Uint8Array(max); this.shape = new Uint8Array(max); this.mass = F(1); this.next = 0; this.live = 0; this.used = 0;
    this.pr = city.props.map((p) => ({ ...p, y: 0, state: 0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, wx: 0, wz: 0, burnt: 0 })); this.prDirty = true; this.frame = city.fine && city.home ? new Frame(this, city.fine) : null;
  }
  ri(x, z) { const h = this.RN * RUB / 2, i = Math.floor((x + h) / RUB), k = Math.floor((z + h) / RUB); return i < 0 || k < 0 || i >= this.RN || k >= this.RN ? -1 : i + k * this.RN; }
  // how deep the loose water is here, and what it can't run through
  deep(x, z) { const i = this.ri(x, z); return i < 0 || this.flood.src[i] ? 0 : this.flood.h[i]; }
  solid() { const { wall, h } = this.flood, C = this.c, N = this.RN, H = N * RUB / 2, box = (x, z, w, d) => { const at = (v) => clamp(Math.floor((v + H) / RUB + 0.5), 0, N); for (let k = at(z - d); k < at(z + d); k++) for (let i = at(x - w); i < at(x + w); i++) { const o = i + k * N; if (this.gnd[o] > -0.6) { wall[o] = 1; h[o] = 0; } } }; wall.fill(0); for (const b of C.buildings) if (!b.bridge && b.left > b.count * 0.3) box(b.x, b.z, b.w / 2, b.d / 2); if (C.home) box(C.home.x, C.home.z, 6.5, 5); }
  bed(x, z) { const h = this.RN * RUB / 2, u = clamp((x + h) / RUB - 0.5, 0, this.RN - 1.01), v = clamp((z + h) / RUB - 0.5, 0, this.RN - 1.01), i = Math.floor(u), k = Math.floor(v), a = u - i, b = v - k, g = this.gnd, o = i + k * this.RN; return (g[o] * (1 - a) + g[o + 1] * a) * (1 - b) + (g[o + this.RN] * (1 - a) + g[o + this.RN + 1] * a) * b; }
  floor(x, z) { const i = this.ri(x, z); return i < 0 ? 0 : this.rub[i] + this.gnd[i]; }
  levels(b, first) { const n = new Float32Array(b.ny), { nx, nz } = b; for (let j = 0; j < b.ny; j++) for (let q = 0; q < nx * nz; q++) { const c = b.grid[q + nx * nz * j]; if (c >= 0 && this.alive[c] === 1) n[j] += 0.35 + 0.65 * this.hp[c] / this.str[c]; } const load = new Float32Array(b.ny); for (let j = b.ny - 2; j >= 0; j--) load[j] = load[j + 1] + n[j + 1]; if (first) { b.lv0 = n; b.load0 = load; } return [n, load]; }
  cellAt(x, y, z) {
    if (y < 0) return -1; for (const b of this.tiles[this.tileOf(x) + this.tileOf(z) * this.T]) { if (!b.left || y > b.base + b.h) continue; const i = Math.floor((x - b.x + b.w / 2) / (2 * b.hx)), k = Math.floor((z - b.z + b.d / 2) / (2 * b.hz)), j = Math.floor((y - b.base) / (2 * b.hy)); if (i < 0 || k < 0 || i >= b.nx || k >= b.nz || j < 0 || j >= b.ny) continue; const c = b.grid[i + b.nx * (k + b.nz * j)]; if (c >= 0 && this.alive[c] === 1) return c; } return -1;
  }

  // ---------- breaking things ----------
  chunk(x, y, z, vx, vy, vz, sx, sy, sz, src, shape, mass) {
    let i = this.next, tries = 0; while (this.st[i] === 1 && tries++ < 40) i = (i + 1) % this.max; if (this.st[i] === 1) return -1; this.next = (i + 1) % this.max; this.used = Math.max(this.used, i + 1); const c = this.c, j = i * 3;
    this.P[j] = x; this.P[j + 1] = y; this.P[j + 2] = z; this.V[j] = vx; this.V[j + 1] = vy; this.V[j + 2] = vz; this.S[j] = sx; this.S[j + 1] = sy; this.S[j + 2] = sz; const s = 1.6 / Math.max(0.5, sx + sy + sz) * (0.4 + Math.min(4, Math.hypot(vx, vy, vz) * 0.13)); this.W[j] = rnd(-3, 3) * s; this.W[j + 1] = rnd(-1.5, 1.5) * s; this.W[j + 2] = rnd(-3, 3) * s; this.Q.set([0, 0, 0, 1], i * 4);
    this.col.set([c.col[src * 3], c.col[src * 3 + 1], c.col[src * 3 + 2]], j); this.dat.set([this.mats[c.mat[src]].style, (src * 0.618) % 1, 1, this.heat[src]], i * 4); this.shape[i] = shape; this.mass[i] = mass; this.st[i] = 1; this.live++; this.cdirty = true; return i;
  }
  pay(c) { const b = this.c.buildings[this.c.b[c]], v = this.mats[this.c.mat[c]].value * this.rate; this.money += this.falling ? v * this.domino : v; b.value += v; this.count++; if (this.c.g[c] >= 0) b.left--; if (b.jackpot !== null && b.left < b.count * 0.55) this.jackpot(b.jackpot); }
  jackpot(i) { const s = this.c.spots[i]; if (s.hit) return; const need = s.ids.length > 1 ? 0.34 : 1; if (s.ids.filter((id) => this.c.buildings[id].left < this.c.buildings[id].count * 0.55).length < s.ids.length * need) return; s.hit = true; this.money += s.pay; this.events.push({ type: 'jackpot', x: s.x, y: s.y, z: s.z, name: s.name, pay: s.pay, sparkle: s.sparkle }); if (s.boom) this.later(0.12, () => this.events.push({ type: 'secondary', x: s.x, y: 2.5, z: s.z, R: s.boom, sparkle: s.sparkle })); }
  later(t, fn) { this.jobs.push({ t: this.t + t, fn }); }
  // take a cell out of its building. ash: gone for good, nothing left to fly
  loose(c, vx, vy, vz, ash) {
    if (this.alive[c] !== 1) return; const C = this.c, b = C.buildings[C.b[c]]; if (b.fine) return void this.frame.poke(c, 99, vx, vy, vz, 0, ash); this.alive[c] = 0; this.dirty.add(c); this.pay(c); const kids = b.kids.get(c); if (kids) for (const k of kids) if (this.alive[k] === 1) this.loose(k, vx * 1.1 + rnd(-1, 1), vy + rnd(1, 3), vz * 1.1 + rnd(-1, 1), ash);
    const x = C.x[c], y = C.y[c], z = C.z[c]; this.puff(x, y, z, C.hx[c], ash ? 0.5 : 0.35, vx * 0.3, vy * 0.25, vz * 0.3); if (ash || this.frame?.crumble(c, vx, vy, vz)) return; const m = this.mats[C.mat[c]], busy = this.live / this.max, hx = C.hx[c], hy = C.hy[c], hz = C.hz[c];
    if (C.g[c] < 0 || busy > 0.75) { this.chunk(x, y, z, vx, vy, vz, hx, hy, hz, c, C.shape[c], m.mass); return; }
    // split into a few uneven lumps that keep the building's face on them
    const long = hy > hx * 1.4, n = busy > 0.45 ? 1 : 2; for (let q = 0; q < n; q++) { const s = n === 1 ? 0 : q ? 0.5 : -0.5, k = n === 1 ? 0.86 : rnd(0.42, 0.52), ax = (c + q) % 2 && !long; this.chunk(x + (ax ? s * hx : 0), y + (long ? s * hy : 0), z + (!ax && !long ? s * hz : 0), vx * rnd(0.8, 1.15) + rnd(-1.2, 1.2), vy * rnd(0.8, 1.2) + rnd(0, 1.4), vz * rnd(0.8, 1.15) + rnd(-1.2, 1.2), hx * (ax ? k : 0.9), hy * (long ? k : 0.88), hz * (!ax && !long ? k : 0.9), c, C.shape[c], m.mass); }
    if (busy < 0.6) for (let q = 0; q < 2; q++) this.chunk(x + rnd(-hx, hx), y + rnd(-hy, hy), z + rnd(-hz, hz), vx * rnd(0.9, 1.7) + rnd(-3, 3), vy * rnd(0.8, 1.5) + rnd(0, 4), vz * rnd(0.9, 1.7) + rnd(-3, 3), rnd(0.12, 0.38), rnd(0.12, 0.4), rnd(0.12, 0.38), c, 0, 0.2);
  }
  puff(x, y, z, s, a, vx = 0, vy = 0, vz = 0) { this.dust = (this.dust || 0) + 1; if (this.dust > 260 && rnd() < 0.85) return; this.events.push({ type: 'dust', x, y, z, s, a, vx, vy, vz }); }
  hit(c, p, vx, vy, vz, hot = 0) { // p: how hard. Returns true if the cell broke
    if (this.alive[c] !== 1) return false; if (this.frame && this.c.buildings[this.c.b[c]].fine) return this.frame.poke(c, p, vx, vy, vz, hot); if (hot) { this.heat[c] = Math.min(1, this.heat[c] + hot); this.dirty.add(c); } this.hp[c] -= p; const s = this.str[c];
    if (this.hp[c] <= 0) { this.loose(c, vx, vy, vz, p > s * 26); return true; } const h = clamp(1 - this.hp[c] / s, 0, 1); if (h > this.harm[c] + 0.04) { this.harm[c] = h; this.dirty.add(c); } return false;
  }
  check(b, wait = rnd(0.1, 0.45)) { if (b.left > 0 && !b.due) { b.due = true; this.checks.push({ t: this.t + wait, b }); } }

  // ---------- can it still stand? ----------
  settle(b) {
    b.due = false; if (b.left <= 0 || b.fine) return; const { nx, ny, nz } = b, N = nx * nz, seen = new Uint8Array(N * ny), q = []; for (let i = 0; i < N; i++) { const c = b.grid[i]; if (c >= 0 && this.alive[c] === 1) { seen[i] = 3; q.push(i); } }
    for (let h = 0; h < q.length; h++) { const id = q[h], s = seen[id], j = Math.floor(id / N), i = id % nx, k = Math.floor((id % N) / nx), go = (o, v) => { const c = b.grid[o]; if (c >= 0 && this.alive[c] === 1 && seen[o] < v) { seen[o] = v; q.push(o); } }; if (j < ny - 1) go(id + N, 3); if (s > 1) { if (i > 0) go(id - 1, s - 1); if (i < nx - 1) go(id + 1, s - 1); if (k > 0) go(id - nx, s - 1); if (k < nz - 1) go(id + nx, s - 1); } }
    let fell = 0; for (let id = 0; id < N * ny; id++) { const c = b.grid[id]; if (c >= 0 && this.alive[c] === 1 && !seen[id]) { this.loose(c, rnd(-0.8, 0.8), rnd(-1, 0), rnd(-0.8, 0.8)); fell++; } } if (b.left <= 0) return;
    const [n, load] = this.levels(b); for (let j = 0; j < ny - 1; j++) { if (load[j] <= 0 || !b.load0[j]) continue; const can = n[j] / b.lv0[j], must = load[j] / b.load0[j]; if (can < must * 0.52) { this.drop(b, j); return; } } if (fell) this.check(b, 0.4);
  }
  // everything above floor j comes away in one piece and falls towards its weak side
  drop(b, j) {
    const C = this.c, N = b.nx * b.nz, cells = []; let sx = 0, sz = 0, sn = 0, mx = 0, mz = 0, my = 0; for (let q = 0; q < N; q++) { const c = b.grid[q + N * j]; if (c >= 0 && this.alive[c] === 1) { const w = this.hp[c] / this.str[c]; sx += C.x[c] * w; sz += C.z[c] * w; sn += w; } }
    for (let id = N * (j + 1); id < N * b.ny; id++) { const c = b.grid[id]; if (c >= 0 && this.alive[c] === 1) { cells.push(c); mx += C.x[c]; mz += C.z[c]; my = Math.max(my, C.y[c]); } } if (!cells.length) return; mx /= cells.length; mz /= cells.length;
    for (const c of cells) { this.alive[c] = 2; const kids = b.kids.get(c); if (kids) for (const k of kids) if (this.alive[k] === 1) { this.alive[k] = 2; cells.push(k); } } const y0 = b.base + (j + 1) * 2 * b.hy; let ox = sn ? mx - sx / sn : rnd(-1, 1), oz = sn ? mz - sz / sn : rnd(-1, 1); const off = Math.hypot(ox, oz), tall = my - y0;
    if (off < 0.2) { const a = rnd(6.28); ox = Math.cos(a); oz = Math.sin(a); } const l = Math.hypot(ox, oz); ox /= l; oz /= l; const r = Math.abs(ox) * b.w / 2 + Math.abs(oz) * b.d / 2, tip = tall > r * 1.3 && (off > 0.32 || rnd() < 0.35);
    this.groups.push({ b, cells, ox, oz, px: b.x + ox * r * 0.7, py: y0, pz: b.z + oz * r * 0.7, a: 0, w: tip ? 0.05 : 0, tip, lean: 0.05 + off * 0.05, y: 0, vy: 0, h: Math.max(3, tall), base: y0 }); this.events.push({ type: 'groan', x: b.x, z: b.z, n: cells.length });
  }
  moveGroup(g, dt) {
    this.falling = true; const C = this.c; g.age = (g.age || 0) + dt; if (g.tip) { g.w += G * 0.95 / g.h * Math.sin(g.a + g.lean) * dt * 1.5; g.a += g.w * dt; } const low = this.floor(g.px, g.pz); if (g.py + g.y > low + 0.3) { g.vy -= G * (g.tip ? 0.32 : 0.85) * dt; g.y += g.vy * dt; } else { g.vy *= 0.5; g.rest = (g.rest || 0) + dt; } const worn = g.age > 11 || (g.rest > 0.9 && !g.tip) || g.rest > 5;
    const s = Math.sin(g.a), k = Math.cos(g.a), keep = [], apart = g.tip ? Math.max(0, g.a - 0.75) * 0.9 : 0; let broke = 0;
    for (const c of g.cells) {
      if (this.alive[c] !== 2) continue; const dx = C.x[c] - g.px, dz = C.z[c] - g.pz, dy = C.y[c] - g.py, f = dx * g.ox + dz * g.oz, nf = f * k + dy * s, ny = -f * s + dy * k, x = C.x[c] + g.ox * (nf - f), z = C.z[c] + g.oz * (nf - f), y = g.py + g.y + ny; C.wx[c] = x; C.wy[c] = y; C.wz[c] = z;
      const v = g.w * Math.hypot(nf, ny), vx = g.ox * g.w * ny, vz = g.oz * g.w * ny, vy = g.vy - g.w * nf, sp = Math.hypot(v, g.vy); let out = y - C.hy[c] < this.floor(x, z) - 0.25; const into = out ? -1 : this.cellAt(x, y - C.hy[c] * 0.6, z);
      if (into >= 0 && C.b[into] !== g.b.id) { const o = C.buildings[C.b[into]]; this.hit(into, 0.12 + sp * 0.1, vx * 0.5, vy * 0.3, vz * 0.5); this.check(o); out = true; g.w *= 0.997; } else if (into >= 0 && !g.tip) { this.hit(into, 0.3 + sp * 0.08, rnd(-3, 3), rnd(-1, 2), rnd(-3, 3)); if (C.g[c] >= 0 && rnd() < 0.5) out = true; g.vy *= 0.985; }
      if (out || rnd() < apart * dt * 3 || (worn && rnd() < dt * 3)) { this.alive[c] = 1; const sx = C.x[c], sy = C.y[c], sz = C.z[c]; C.x[c] = x; C.y[c] = Math.max(y, this.floor(x, z) + 0.3); C.z[c] = z; this.loose(c, vx * 0.75 + rnd(-2, 2), Math.abs(vy) * 0.18 + rnd(0, 2.5), vz * 0.75 + rnd(-2, 2)); C.x[c] = sx; C.y[c] = sy; C.z[c] = sz; broke++; } else { keep.push(c); this.dirty.add(c); }
    } g.cells = keep; if (broke > 5) this.events.push({ type: 'thud', x: g.px + g.ox * g.h * s, z: g.pz + g.oz * g.h * s, n: broke }); this.falling = false; return keep.length > 0;
  }

  // ---------- shockwaves ----------
  // R: how far away a brick wall still just breaks. hot: how far things scorch
  blast({ x, y = 1, z, R, hot = 0.5, speed = 75, dig = 1, lift = 1, power = 1 }) {
    const list = this.c.buildings.filter((b) => b.left > 0 && !b.fine).map((b) => { const dx = Math.max(0, Math.abs(b.x - x) - b.w / 2), dz = Math.max(0, Math.abs(b.z - z) - b.d / 2); return [Math.hypot(dx, dz), b]; }).filter((q) => q[0] < R * 3.4).sort((a, b) => a[0] - b[0]);
    const trees = this.pr.map((p) => [Math.hypot(p.x - x, p.z - z), p]).filter((q) => q[0] < R * 4.2 && q[1].state < 3).sort((a, b) => a[0] - b[0]); this.waves.push({ x, y, z, R, hot, power, speed, lift, r: 0, i: 0, j: 0, list, trees, shade: new Float32Array(180).fill(1) }); this.frame?.blast(this.waves.at(-1)); if (y < Math.max(3, R * 0.2)) { const d = this.flood.stir(x, z, Math.min(26, R * 0.5)); if (d > 0.12) this.events.push({ type: 'splash', x, z, R, d }); } if (dig && y < Math.max(3, R * 0.2)) this.crater(x, z, R * 0.45 * dig);
  }
  // if there's water close to a fresh crater, the bank between them gives way and it pours in
  nearWater(x, z, r) { const F = this.flood, N = this.RN, reach = r + Math.max(5, r * 0.45) + 2; for (let i = -reach; i <= reach; i += RUB) for (let k = -reach; k <= reach; k += RUB) { if (i * i + k * k > reach * reach) continue; const o = this.ri(x + i, z + k); if (o >= 0 && F.wet(o)) return true; } return false; }
  breach(x, z, r) {
    const F = this.flood, N = this.RN, h = N * RUB / 2, ci = Math.floor((x + h) / RUB), ck = Math.floor((z + h) / RUB), reach = r + Math.max(5, r * 0.45), n = Math.ceil(reach / RUB); let best = reach * reach, wx = 0, wz = 0, any = false, flood = false;
    for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) { const a = ci + i, b = ck + k; if (a < 1 || b < 1 || a >= N - 1 || b >= N - 1) continue; if (!F.wet(a + b * N)) continue; const px = (a + 0.5) * RUB - h, pz = (b + 0.5) * RUB - h, d = (px - x) ** 2 + (pz - z) ** 2; if (d < best) { best = d; wx = px; wz = pz; any = true; } } if (!any) return;
    const d = Math.sqrt(best), tr = clamp(r * 0.22, 2.6, 9), m = Math.ceil(r * 1.6 / RUB) + 4; if (d > r * 0.55) { const ux = (x - wx) / d, uz = (z - wz) / d; for (let q = -tr; q < d - r * 0.45; q += tr * 0.55) { this.dig(wx + ux * q, wz + uz * q, tr, 1.3 + tr * 0.22, true); flood = true; } }
    F.wake(Math.min(ci, (wx + h) / RUB) - m, Math.min(ck, (wz + h) / RUB) - m, Math.max(ci, (wx + h) / RUB) + m, Math.max(ck, (wz + h) / RUB) + m); return flood;
  }
  dig(x, z, r, deep, plain) {
    const h = this.RN * RUB / 2, n = Math.ceil(r * 1.7 / RUB) + 1, ci = Math.floor((x + h) / RUB), ck = Math.floor((z + h) / RUB), F = this.flood, sd = seedOf(x, z) * 40; let wet = false; this.events.push({ type: 'crater', x, z, r, deep, plain, sd }); F.mark(ci - n, ck - n, ci + n, ck + n);
    for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) { const a = ci + i, b = ck + k; if (a < 0 || b < 0 || a >= this.RN || b >= this.RN) continue; const qx = (a + 0.5) * RUB - h - x, qz = (b + 0.5) * RUB - h - z, o = a + b * this.RN; if (F.src[o] || qx * qx + qz * qz > r * r * 2.9) continue; const H = this.c.home; let hold = 1; if (H) { hold = Math.max(Math.abs((a + 0.5) * RUB - h - H.x) - 6.5, Math.abs((b + 0.5) * RUB - h - H.z) - 5); hold = clamp((hold - 9.3) / 3.2, 0, 1); hold *= hold * (3 - 2 * hold); if (!hold) continue; } const [down, up] = bowl(qx, qz, r, deep, sd); if (down > 0.05) { this.gnd[o] = Math.min(this.gnd[o], -down * hold); if (F.h[o] > 0.02) wet = true; } else if (!plain && up > 0.08 && this.gnd[o] >= 0) this.gnd[o] = Math.max(this.gnd[o], up * hold); }
    if (wet) F.wake(ci - n, ck - n, ci + n, ck + n); // water round a new hole falls into it
  }
  // a hole in the ground: wider and deeper the bigger the bang. Whatever stood on it loses its footing
  crater(x, z, r, deep = Math.min(15, r * 0.34)) {
    const was = this.ri(x, z), here = was < 0 || this.flood.src[was] ? 0 : -this.gnd[was]; if (here > deep * 0.5 && deep < 9) deep = Math.max(deep, Math.min(9, r * 0.6, here + deep * 0.35)); // hit it again and it only gets deeper
    if (deep >= DEEP && r > 6) { if (this.sewers !== false) this.later(0.7, () => lay(this, x, z, r, deep)); } else if (r < 14) { let q = this.worn.find((p) => Math.hypot(p.x - x, p.z - z) < 9); if (!q) { this.worn.push(q = { x, z, v: 0, n: 0 }); if (this.worn.length > 60) this.worn.shift(); } const v = r * r * deep, k = v / (q.v + v); q.x += (x - q.x) * k; q.z += (z - q.z) * k; q.v += v; if (++q.n > 2 && q.v > 260) { q.v = -1e9; const a = Math.round(q.x), b = Math.round(q.z); this.later(0.5, () => this.crater(a, b, 10, 5.4)); } } // battered long enough, the street falls into the sewer
    this.dig(x, z, r, deep); if (this.nearWater(x, z, r)) this.later(r > 6 ? 4.4 : 1.4, () => this.breach(x, z, r));
    this.frame?.crater(x, z, r); if (r > 2.5) for (const b of this.c.buildings) { if (b.fine || b.left <= 0 || Math.abs(b.x - x) > r + b.w || Math.abs(b.z - z) > r + b.d) continue; let any = false; for (let q = 0; q < b.nx * b.nz; q++) { const c = b.grid[q]; if (c >= 0 && this.alive[c] === 1 && Math.hypot(this.c.x[c] - x, this.c.z[c] - z) < r * 0.85) { this.loose(c, rnd(-3, 3), rnd(1, 5), rnd(-3, 3)); any = true; } } if (any) this.check(b, 0.1); }
    const near = r * 1.3 + 0.5; for (const p of this.pr) { if (p.state === 3 || p.state === 1 || Math.abs(p.x - x) > near) continue; const d = Math.hypot(p.x - x, p.z - z); if (d > near) continue; if (!p.state) this.money += p.kind === 'car' ? 15 : 2; if (d < r) p.state = 3; else { p.state = 1; p.vx = (p.x - x) / d * rnd(2, 6); p.vz = (p.z - z) / d * rnd(2, 6); p.vy = rnd(2, 5); p.wx = rnd(-4, 4); p.wz = rnd(-4, 4); } this.prDirty = true; }
    if (r > 2) for (let i = 0; i < this.used; i++) if (this.st[i] === 2 && Math.abs(this.P[i * 3] - x) < near && Math.hypot(this.P[i * 3] - x, this.P[i * 3 + 2] - z) < near) { this.st[i] = 1; this.V[i * 3 + 1] = Math.max(0, this.V[i * 3 + 1]); } // rubble lying there falls in
  }
  moveWave(w, dt) {
    const fast = 1 + 2.2 * Math.exp(-w.r / (w.R * 0.5)); w.r += w.speed * fast * dt; const C = this.c;
    while (w.i < w.list.length && w.list[w.i][0] < w.r) {
      const [near, b] = w.list[w.i++]; if (b.left <= 0) continue; const sect = Math.floor(((Math.atan2(b.z - w.z, b.x - w.x) / 6.2832 + 1) % 1) * 180), wide = Math.min(20, Math.ceil(Math.max(b.w, b.d) / Math.max(4, near) * 14)), shade = w.y > 8 ? Math.max(0.8, w.shade[sect]) : w.shade[sect]; let broke = 0, some = false;
      for (let q = 0; q < b.grid.length; q++) {
        const c = b.grid[q]; if (c < 0 || this.alive[c] !== 1) continue; const dx = C.x[c] - w.x, dy = C.y[c] - w.y, dz = C.z[c] - w.z, d = Math.max(1, Math.hypot(dx, dy, dz)); let p = Math.min(60, (w.R / d) ** 2.3); if (p < 0.05) continue;
        // rooms behind other rooms are partly sheltered
        const i = q % b.nx, k = Math.floor((q % (b.nx * b.nz)) / b.nx), deep = Math.min(dx > 0 ? i : b.nx - 1 - i, dz > 0 ? k : b.nz - 1 - k); p *= 0.8 ** Math.max(0, deep) * shade * w.power * rnd(0.72, 1.22); some = true;
        const s = this.str[c], v = Math.min(46, 7.5 * Math.sqrt(p / s)) / Math.sqrt(this.mats[C.mat[c]].mass), hot = d < w.R * w.hot ? (1 - d / (w.R * w.hot)) * 1.3 : 0; if (this.hit(c, p, dx / d * v, (Math.max(0.12, dy / d) * v * 0.55 + rnd(1, 4)) * w.lift, dz / d * v, hot)) broke++;
      }
      if (some) { this.check(b, rnd(0.12, 0.6)); if (near < w.R * w.hot * 1.2 && b.left > 0 && rnd() < 0.5) this.fires.push({ x: b.x + rnd(-b.w / 3, b.w / 3), y: rnd(0.5, Math.min(b.h, 14)), z: b.z + rnd(-b.d / 3, b.d / 3), t: rnd(5, 14), s: rnd(0.7, 1.6), b }); } if (b.left > b.count * 0.4) for (let q = -wide; q <= wide; q++) w.shade[(sect + q + 180) % 180] *= 0.87;
    }
    this.frame?.wave(w); for (let q = 0; q < 180; q++) w.shade[q] += (1 - w.shade[q]) * dt * 0.8;
    while (w.j < w.trees.length && w.trees[w.j][0] < w.r) { const [d, p] = w.trees[w.j++], q = Math.min(30, (w.R / Math.max(1.5, d)) ** 2); if (d < w.R * w.hot * 1.3) p.burnt = 1; if (q < (p.kind === 'car' ? 0.2 : 0.13)) continue; const v = Math.min(40, 6 * Math.sqrt(q)), dx = (p.x - w.x) / Math.max(1, d), dz = (p.z - w.z) / Math.max(1, d); if (p.state === 0) { this.money += p.kind === 'car' ? 15 : 2; } p.state = 1; p.vx = dx * v + rnd(-2, 2); p.vz = dz * v + rnd(-2, 2); p.vy = rnd(0.4, 0.95) * v * 0.7 + 1; p.wx = rnd(-7, 7); p.wz = rnd(-7, 7); this.prDirty = true; }
    return w.r < w.R * 4.2;
  }

  // ---------- earthquake: kicks the legs out from under everything it passes ----------
  quake(x, z, R, power = 1) { const list = this.c.buildings.filter((b) => b.left > 0).map((b) => [Math.hypot(b.x - x, b.z - z), b]).filter((q) => q[0] < R).sort((a, b) => a[0] - b[0]); this.quakes.push({ x, z, R, power, r: 0, i: 0, list }); }
  moveQuakes(dt) {
    this.quakes = this.quakes.filter((w) => { w.r += dt * 42; const C = this.c; while (w.i < w.list.length && w.list[w.i][0] < w.r) { const [d, b] = w.list[w.i++], k = (1.25 - d / w.R) * 1.5 * w.power, N = b.nx * b.nz, a = Math.atan2(b.z - w.z, b.x - w.x), lean = rnd(6.28); for (let q = 0; q < Math.min(N * 2, b.grid.length); q++) { const c = b.grid[q]; if (c < 0) continue; const side = Math.cos(lean) * (C.x[c] - b.x) + Math.sin(lean) * (C.z[c] - b.z) > 0 ? 1.7 : 0.55; this.hit(c, k * side * rnd(0.5, 1.2), Math.cos(a) * 3 + rnd(-2, 2), rnd(1, 4), Math.sin(a) * 3 + rnd(-2, 2)); } this.check(b, rnd(0.05, 0.9)); if (rnd() < 0.4) this.events.push({ type: 'thump', x: b.x, y: 0, z: b.z, s: rnd(0.6, 1.4) }); } return w.r < w.R; });
  }
  // ---------- burning oil: eats walls and jumps to whatever is close ----------
  ignite(x, z, r, secs, jumps, power = 1) { for (const b of this.c.buildings) if (b.left > 0 && Math.abs(b.x - x) < b.w / 2 + r && Math.abs(b.z - z) < b.d / 2 + r) this.light(b, secs, jumps, power); for (const p of this.pr) if (Math.hypot(p.x - x, p.z - z) < r) p.burnt ||= 1; this.prDirty = true; }
  light(b, secs, jumps, power) { if (b.lit) return; b.lit = true; if (b.fine) return this.frame.light(b, secs); this.flames.push({ b, t: secs, full: secs, jumps, power }); for (let q = 0; q < 3; q++) this.fires.push({ x: b.x + rnd(-b.w / 2, b.w / 2), y: rnd(0.5, Math.min(b.h, 14)), z: b.z + rnd(-b.d / 2, b.d / 2), t: secs * rnd(0.7, 1.1), s: rnd(1, 1.9), b }); }
  moveFlames(dt) {
    if (!this.flames.length) return; const now = [...this.flames]; for (const f of now) { f.t -= dt; const b = f.b; if (b.left <= 0) { f.t = 0; continue; } const n = b.grid.length, tries = dt * (10 + n * 0.75); for (let q = 0; q < tries; q++) { if (q + 1 > tries && rnd() > tries % 1) break; const c = b.grid[Math.floor(rnd() * rnd() * n)]; if (c >= 0) this.hit(c, 0.42 * f.power, rnd(-2, 2), rnd(0, 2), rnd(-2, 2), 0.3); } if (rnd() < dt * 2) this.check(b, 0.1);
      if (f.jumps > 0 && rnd() < dt * 0.9) { const near = this.c.buildings.filter((o) => o.left > 0 && !o.lit && Math.abs(o.x - b.x) < (o.w + b.w) / 2 + 3.5 && Math.abs(o.z - b.z) < (o.d + b.d) / 2 + 3.5); if (near.length) { f.jumps--; this.light(near[Math.floor(rnd(near.length))], f.full * 0.85, f.jumps, f.power); } } }
    this.flames = this.flames.filter((f) => f.t > 0);
  }
  // ---------- tornado: strips buildings from the outside and carries the pieces up ----------
  moveTwist(dt) {
    const w = this.twist; if (!w) return; w.t -= dt; if (w.t <= 0) { this.twist = null; return; } w.next = (w.next || 0) - dt; const C = this.c;
    for (const p of this.pr) if (p.state < 3) { const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1; if (d > w.r * 1.5) continue; if (!p.state) { p.state = 1; this.money += p.kind === 'car' ? 15 : 2; p.wx = rnd(-5, 5); p.wz = rnd(-5, 5); } if (p.y < 45) { const k = Math.min(1, dt * 3); p.vx += (-dz / d * 22 - dx * 0.8 - p.vx) * k; p.vz += (dx / d * 22 - dz * 0.8 - p.vz) * k; p.vy += (G + 11) * dt; } }
    if (w.next > 0) return; w.next = 0.07;
    for (const b of C.buildings) { if (b.left <= 0) continue; const dx = Math.max(0, Math.abs(b.x - w.x) - b.w / 2), dz = Math.max(0, Math.abs(b.z - w.z) - b.d / 2), d = Math.hypot(dx, dz); if (d > w.r) continue; const n = b.grid.length, k = 1 - d / w.r; for (let q = 0; q < 5 + n * 0.09; q++) { const c = b.grid[Math.floor(rnd(n))]; if (c < 0 || this.alive[c] !== 1) continue; const ex = C.x[c] - w.x, ez = C.z[c] - w.z, e = Math.hypot(ex, ez) || 1; if (e > w.r * 1.1) continue; this.hit(c, (0.35 + k * 0.6) * w.power, -ez / e * 16, rnd(4, 10), ex / e * 16); } if (rnd() < 0.3) this.check(b, 0.15); }
  }
  // ---------- antimatter: everything inside the sphere is simply gone ----------
  erase(x, y, z, r, from = 0) {
    const C = this.c; for (const b of C.buildings) { if (b.left <= 0) continue; const d = Math.hypot(b.x - x, b.z - z), far = Math.hypot(b.w, b.d) / 2; if (d - far > r || d + far + b.h < from) continue; let any = false; for (const c of b.grid) if (c >= 0 && this.alive[c] === 1 && Math.hypot(C.x[c] - x, C.y[c] - y, C.z[c] - z) < r) { this.heat[c] = 0; this.loose(c, 0, 0, 0, true); any = true; } if (any) this.check(b, 0.5); }
    for (let i = 0; i < this.used; i++) if (this.st[i] && Math.hypot(this.P[i * 3] - x, this.P[i * 3 + 1] - y, this.P[i * 3 + 2] - z) < r) { this.st[i] = 0; this.cdirty = true; }
    for (const p of this.pr) if (p.state < 3 && Math.hypot(p.x - x, p.z - z) < r) { if (!p.state) this.money += p.kind === 'car' ? 15 : 2; p.state = 3; this.prDirty = true; }
  }

  // ---------- things that shove through: boulders, slugs, falling moons ----------
  ram(x, y, z, r, vx, vz, power = 1, edge = 2.5) {
    const m = Math.ceil((r + edge) / TILE), seen = new Set(), C = this.c, i0 = this.tileOf(x), k0 = this.tileOf(z); let broke = 0; for (let i = -m; i <= m; i++) for (let k = -m; k <= m; k++) { const t = this.tiles[i0 + i + (k0 + k) * this.T]; if (t && i0 + i >= 0 && i0 + i < this.T) for (const b of t) seen.add(b); }
    for (const b of seen) { if (b.left <= 0 || y - r - edge > b.base + b.h || Math.abs(b.x - x) > b.w / 2 + r + edge || Math.abs(b.z - z) > b.d / 2 + r + edge) continue; let any = false; for (const c of b.grid) { if (c < 0 || this.alive[c] !== 1) continue; const d = Math.hypot(C.x[c] - x, C.y[c] - y, C.z[c] - z); if (d > r + edge) continue; if (this.hit(c, d < r + 0.6 ? 99 * power : 0.5 * power, vx * 0.6 + rnd(-4, 4), rnd(1, 7), vz * 0.6 + rnd(-4, 4))) broke++; any = true; } if (any) this.check(b, 0.2); }
    for (const p of this.pr) if (p.state === 0 && Math.abs(p.x - x) < r + 1 && Math.abs(p.z - z) < r + 1 && y - r < 2) { p.state = 1; this.money += p.kind === 'car' ? 15 : 2; p.vx = vx * 0.7 + rnd(-3, 3); p.vz = vz * 0.7 + rnd(-3, 3); p.vy = rnd(3, 8); p.wx = rnd(-7, 7); p.wz = rnd(-7, 7); this.prDirty = true; } return broke;
  }
  // ---------- tsunami: a strip of water from s0 to s1 along (dx, dz) hits whatever is in it, and stays behind in every hole ----------
  sweep(x, z, dx, dz, wide, s0, s1, high, power) {
    const C = this.c; for (const b of C.buildings) { if (b.left <= 0) continue; const ex = b.x - x, ez = b.z - z, s = ex * dx + ez * dz, half = (b.w + b.d) / 2; if (s + half < s0 || s - half > s1 || Math.abs(ex * dz - ez * dx) > wide) continue; if (this.frame) { this.frame.soak(b, dx, dz, high, power); continue; } let any = false; for (const c of b.grid) { if (c < 0 || this.alive[c] !== 1 || C.y[c] > high) continue; const q = (C.x[c] - x) * dx + (C.z[c] - z) * dz; if (q < s0 || q > s1) continue; this.hit(c, power * (1.5 - C.y[c] / high) * rnd(0.6, 1.25), dx * 13 + rnd(-2, 2), rnd(1, 5), dz * 13 + rnd(-2, 2)); any = true; } if (any) this.check(b, rnd(0.05, 0.4)); }
    for (const p of this.pr) if (p.state === 0) { const ex = p.x - x, ez = p.z - z, s = ex * dx + ez * dz; if (s < s0 || s > s1 || Math.abs(ex * dz - ez * dx) > wide) continue; p.state = 1; this.money += p.kind === 'car' ? 15 : 2; p.vx = dx * rnd(12, 24); p.vz = dz * rnd(12, 24); p.vy = rnd(3, 9); p.wx = rnd(-5, 5); p.wz = rnd(-5, 5); this.prDirty = true; }
    // knee to chest high water comes with it, at speed, then runs off by itself
    const F = this.flood, N = this.RN, h = N * RUB / 2, lay = 1.25 * Math.min(1, high / 12); for (let s = s0; s < s1; s += RUB * 0.9) for (let w = -wide; w <= wide; w += RUB * 0.9) { const i = Math.floor((x + dx * s + dz * w + h) / RUB), k = Math.floor((z + dz * s - dx * w + h) / RUB); if (i < 1 || k < 1 || i >= N - 1 || k >= N - 1) continue; const o = i + k * N; if (F.src[o] || F.wall[o]) continue; const d = this.gnd[o] < -0.6 ? 1.6 + lay : lay; if (F.h[o] < d) F.h[o] = d; F.qx[o] = dx * d * 7; F.qz[o] = dz * d * 7; F.f[o] = 0.8; F.wakeCell(o); if (this.drift.length < 70 && rnd() < 0.012) this.drift.push({ x: x + dx * s + dz * w, z: z + dz * s - dx * w, vx: dx * 9, vz: dz * 9 }); }
  }

  // ---------- one step ----------
  step(dt) {
    this.t += dt; this.dust = 0; if ((this.tick = (this.tick || 0) + 1) % 2 === 0) { if (this.flood.on && this.tick % 60 === 0) this.solid(); this.flood.step(1 / 30); for (const c of this.flood.fast) this.events.push({ type: 'spray', x: (c % this.RN + 0.5) * RUB - this.RN * RUB / 2, y: this.gnd[c] + this.flood.h[c], z: (Math.floor(c / this.RN) + 0.5) * RUB - this.RN * RUB / 2 }); this.flood.fast.length = 0; } if (this.jobs.length) { const now = this.jobs.filter((j) => j.t <= this.t); this.jobs = this.jobs.filter((j) => j.t > this.t); for (const j of now) j.fn(); }
    this.waves = this.waves.filter((w) => this.moveWave(w, dt)); if (this.checks.length) { const now = this.checks.filter((c) => c.t <= this.t); this.checks = this.checks.filter((c) => c.t > this.t); for (const c of now) this.settle(c.b); } this.groups = this.groups.filter((g) => this.moveGroup(g, dt)); this.pull(dt); this.moveQuakes(dt); this.moveFlames(dt); this.moveTwist(dt); this.moveChunks(dt); this.frame?.step(dt); this.moveProps(dt); for (const f of this.fires) f.t -= dt; this.fires = this.fires.filter((f) => f.t > 0).slice(-140);
  }
  moveChunks(dt) {
    const { P, V, Q, W, S, st } = this; let live = 0; const h = this.hole, tw = this.twist;
    for (let i = 0; i < this.used; i++) {
      if (st[i] !== 1) continue; live++; const j = i * 3, q = i * 4; V[j + 1] -= (h ? G * 0.15 : G) * dt; if (tw && P[j + 1] < 70) { const dx = P[j] - tw.x, dz = P[j + 2] - tw.z, d = Math.hypot(dx, dz) || 1; if (d < tw.r * 2.2) { const k = Math.min(1, dt * 3.2) * (1 - d / (tw.r * 2.4)) * 2, want = 3 + P[j + 1] * 0.3, tv = 26; V[j] += ((-dz / d) * tv - dx / d * (d - want) * 1.6 - V[j]) * k; V[j + 2] += ((dx / d) * tv - dz / d * (d - want) * 1.6 - V[j + 2]) * k; V[j + 1] += (G + 13) * dt * (P[j + 1] < 52 ? 1 : 0.4); } } const sp2 = V[j] * V[j] + V[j + 1] * V[j + 1] + V[j + 2] * V[j + 2], drag = 1 - Math.min(0.2, (0.02 + 0.0016 * Math.sqrt(sp2) / Math.max(0.2, S[j])) * dt * 3); V[j] *= drag; V[j + 1] *= drag; V[j + 2] *= drag; let x = P[j] + V[j] * dt, y = P[j + 1] + V[j + 1] * dt, z = P[j + 2] + V[j + 2] * dt; const big = Math.max(S[j], S[j + 1], S[j + 2]), flo = this.floor(x, z) + Math.min(S[j], S[j + 1], S[j + 2]) * 0.8;
      if (y < flo) { // hit the ground: bounce, scrape, crack, and in the end pile up
        const hard = -V[j + 1]; y = flo; V[j + 1] = hard > 3 ? hard * 0.24 : 0; const f = hard > 3 ? 0.62 : Math.exp(-5 * dt); V[j] *= f; V[j + 2] *= f; W[j] *= f; W[j + 1] *= f; W[j + 2] *= f; if (hard > 9 && big > 0.8) { this.puff(x, y, z, big, 0.3); if (this.live < this.max * 0.55 && rnd() < 0.6) { S[j] *= 0.72; S[j + 1] *= 0.8; S[j + 2] *= 0.72; const n = this.chunkLike(i, x, y + 0.4, z); if (n >= 0) { V[n * 3] = V[j] + rnd(-3, 3); V[n * 3 + 1] = rnd(1, 4); V[n * 3 + 2] = V[j + 2] + rnd(-3, 3); } } }
        if (V[j] * V[j] + V[j + 2] * V[j + 2] < 0.35 && Math.abs(V[j + 1]) < 0.6 && !h) { st[i] = 2; const o = this.ri(x, z); if (o >= 0) this.rub[o] = Math.min(9, this.rub[o] + S[j] * S[j + 1] * S[j + 2] * 8 / (RUB * RUB) * 0.6); }
      } else if (sp2 > 18 && big > 0.5) { const c = this.cellAt(x, y, z); if (c >= 0) { const sp = Math.sqrt(sp2), m = this.mass[i] * S[j] * S[j + 1] * S[j + 2]; if (!this.hit(c, sp * m * 0.021, V[j] * 0.4, V[j + 1] * 0.3, V[j + 2] * 0.4)) { V[j] *= -0.25; V[j + 2] *= -0.25; x = P[j]; z = P[j + 2]; } else { V[j] *= 0.6; V[j + 1] *= 0.7; V[j + 2] *= 0.6; } this.check(this.c.buildings[this.c.b[c]]); } }
      P[j] = x; P[j + 1] = y; P[j + 2] = z; const a = Q[q], b = Q[q + 1], c = Q[q + 2], d = Q[q + 3], wx = W[j] * dt * 0.5, wy = W[j + 1] * dt * 0.5, wz = W[j + 2] * dt * 0.5; let na = a + wx * d + wy * c - wz * b, nb = b + wy * d + wz * a - wx * c, nc = c + wz * d + wx * b - wy * a, nd = d - wx * a - wy * b - wz * c; const l = 1 / Math.hypot(na, nb, nc, nd); Q[q] = na * l; Q[q + 1] = nb * l; Q[q + 2] = nc * l; Q[q + 3] = nd * l;
    } this.live = live; if (live) this.cdirty = true;
  }
  chunkLike(i, x, y, z) { let n = this.next, t = 0; while (this.st[n] === 1 && t++ < 20) n = (n + 1) % this.max; if (this.st[n] === 1) return -1; this.next = (n + 1) % this.max; this.used = Math.max(this.used, n + 1); const a = i * 3, b = n * 3; for (let q = 0; q < 3; q++) { this.S[b + q] = this.S[a + q] * 0.62; this.col[b + q] = this.col[a + q]; this.W[b + q] = -this.W[a + q] + rnd(-2, 2); } this.P[b] = x; this.P[b + 1] = y; this.P[b + 2] = z; for (let q = 0; q < 4; q++) { this.Q[n * 4 + q] = this.Q[i * 4 + q]; this.dat[n * 4 + q] = this.dat[i * 4 + q]; } this.shape[n] = 0; this.mass[n] = this.mass[i]; this.st[n] = 1; this.live++; return n; }
  moveProps(dt) { for (const p of this.pr) { if (p.state !== 1) continue; this.prDirty = true; if (this.hole) this.suck(p, dt); p.vy -= (this.hole ? 3 : G) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.rz += p.wz * dt; const f = this.floor(p.x, p.z); if (p.y < f) { p.y = f; p.vy = p.vy < -4 ? -p.vy * 0.3 : 0; const e = Math.exp(-4 * dt); p.vx *= e; p.vz *= e; p.wx *= e; p.wz *= e; if (!p.vy && p.vx * p.vx + p.vz * p.vz < 0.2 && !this.hole) p.state = 2; } } }

  // ---------- black hole: gravity that climbs until buildings come apart from the edge inwards ----------
  suck(p, dt) { const h = this.hole, dx = h.x - p.x, dy = h.y - p.y, dz = h.z - p.z, d = Math.hypot(dx, dy, dz); if (d < h.r * 1.25) { p.state = 3; return; } const a = Math.min(130, h.g / Math.max(4, d)); p.vx += (dx / d * a - dz / d * a * 0.55) * dt; p.vy += dy / d * a * dt; p.vz += (dz / d * a + dx / d * a * 0.55) * dt; }
  pull(dt) {
    const h = this.hole; if (!h) return; h.age += dt; const C = this.c; h.reach = h.R * Math.min(1, (h.age / h.life) ** 0.8 * 1.15); h.g = 1500 * Math.min(1, h.age / 1.2); while (h.i < h.list.length && h.list[h.i][0] < h.reach) { const b = h.list[h.i++][1]; if (b.left > 0) h.busy.push({ b, next: 0 }); }
    for (const q of h.busy) { q.next -= dt; if (q.next > 0 || q.b.left <= 0) continue; q.next = 0.09; const b = q.b, order = []; for (const c of b.grid) if (c >= 0 && this.alive[c] === 1) order.push([Math.hypot(C.x[c] - h.x, C.y[c] - h.y, C.z[c] - h.z) - C.y[c] * 0.4 + rnd(3), c]); order.sort((m, n) => m[0] - n[0]); for (const [, c] of order.slice(0, Math.max(3, Math.ceil(b.count / 11)))) { const dx = h.x - C.x[c], dz = h.z - C.z[c], d = Math.hypot(dx, dz) || 1; this.loose(c, dx / d * 5 - dz / d * 4, 5, dz / d * 5 + dx / d * 4); } } h.busy = h.busy.filter((q) => q.b.left > 0);
    const { P, V, st } = this; for (let i = 0; i < this.used; i++) { if (!st[i]) continue; const j = i * 3, dx = h.x - P[j], dy = h.y - P[j + 1], dz = h.z - P[j + 2], d = Math.hypot(dx, dy, dz); if (d < h.r * 1.2) { st[i] = 0; this.S[j] = this.S[j + 1] = this.S[j + 2] = 0; this.cdirty = true; h.fed++; continue; } if (d > h.reach * 1.25) continue; st[i] = 1; const a = Math.min(150, h.g / Math.max(4, d)); V[j] += (dx / d * a - dz / d * a * 0.5) * dt; V[j + 1] += dy / d * a * dt; V[j + 2] += (dz / d * a + dx / d * a * 0.5) * dt; const damp = 1 - 0.55 * dt; V[j] *= damp; V[j + 1] *= damp; V[j + 2] *= damp; if (d < 26) { this.S[j] *= 1 - 0.25 * dt; this.S[j + 2] *= 1 - 0.25 * dt; } }
    for (const p of this.pr) if (p.state < 3 && Math.hypot(p.x - h.x, p.z - h.z) < h.reach) { if (!p.state) this.money += p.kind === 'car' ? 15 : 2; p.state = 1; } if (h.age > h.life) { this.hole = null; this.events.push({ type: 'holeEnd', x: h.x, y: h.y, z: h.z, fed: h.fed, end: h.end, R: h.R }); }
  }
  openHole(x, z, R, life) { const list = this.c.buildings.filter((b) => b.left > 0).map((b) => [Math.hypot(b.x - x, b.z - z), b]).filter((q) => q[0] < R).sort((a, b) => a[0] - b[0]); this.hole = { x, y: 17, z, R, r: 6.5, life, age: 0, i: 0, g: 0, list, busy: [], fed: 0, reach: 0 }; }

  // ---------- solid shot: ploughs through walls until it runs out of push ----------
  shot(s, dt) {
    const n = 6, h = dt / n; for (let q = 0; q < n; q++) {
      s.vy -= G * h; s.x += s.vx * h; s.y += s.vy * h; s.z += s.vz * h; const sp = Math.hypot(s.vx, s.vy, s.vz); s.roll = (s.roll || 0) + sp * h / s.r; const f = this.floor(s.x, s.z) + s.r * 0.8; if (s.y < f) { if (s.vy < -6) { this.events.push({ type: 'thump', x: s.x, y: f - s.r, z: s.z, s: s.r * Math.min(2, -s.vy / 16) }); if (!s.dug) { s.dug = true; this.crater(s.x, s.z, s.r * 2.2, s.r * 0.5); } } s.y = f; s.vy = -s.vy * 0.34; if (s.vy < 1.4) s.vy = 0; const e = s.vy ? 0.8 : Math.exp(-0.55 * h); s.vx *= e; s.vz *= e; }
      for (const [ox, oy, oz] of [[0, 0, 0], [s.r, 0, 0], [-s.r, 0, 0], [0, 0, s.r], [0, 0, -s.r], [0, s.r, 0], [0, -s.r * 0.6, 0]]) { const c = this.cellAt(s.x + ox, s.y + oy, s.z + oz); if (c < 0 || sp < 3) continue; const str = this.hp[c] * this.mats[this.c.mat[c]].mass, need = str * s.tough / s.mass, k = Math.max(0, 1 - need / sp); this.hit(c, sp * s.mass * 0.09, s.vx * 0.55 + rnd(-3, 3), Math.abs(s.vy) * 0.2 + rnd(1, 5), s.vz * 0.55 + rnd(-3, 3)); s.vx *= k; s.vy *= k; s.vz *= k; this.check(this.c.buildings[this.c.b[c]], 0.25); if (!s.told || this.t - s.told > 0.12) { s.told = this.t; this.events.push({ type: 'smash', x: s.x, y: s.y, z: s.z, s: s.r }); for (let e = 0; e < 14; e++) { const g = rnd(6.28), u = rnd(-1, 1), far = s.r + rnd(0.6, 3.2), o = this.cellAt(s.x + Math.cos(g) * far, s.y + u * far, s.z + Math.sin(g) * far); if (o >= 0) this.hit(o, sp * s.mass * 0.0021, s.vx * 0.3 + rnd(-4, 4), rnd(1, 5), s.vz * 0.3 + rnd(-4, 4)); } } }
      if (Math.hypot(s.vx, s.vz) < 0.8 && !s.vy && s.y <= f + 0.1) { s.done = true; return; } if (Math.max(Math.abs(s.x), Math.abs(s.z)) > this.c.half * 1.25) { s.done = true; return; }
    }
  }
  // ---------- laser: burns a line; anything the beam crosses is gone and its neighbours glow ----------
  burn(x, z, r) { const seen = new Set(); for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) for (const b of this.tiles[this.tileOf(x + i * TILE) + this.tileOf(z + k * TILE) * this.T]) seen.add(b); const C = this.c; for (const b of seen) { if (b.left <= 0 || Math.abs(b.x - x) > b.w / 2 + r + 3 || Math.abs(b.z - z) > b.d / 2 + r + 3) continue; let any = 0; for (const c of b.grid) { if (c < 0 || this.alive[c] !== 1) continue; const d = Math.hypot(C.x[c] - x, C.z[c] - z); if (d < r + C.hx[c] * 0.6) { this.hit(c, 99, rnd(-3, 3), rnd(2, 9), rnd(-3, 3), 1); any++; } else if (d < r + 7) this.hit(c, 0.07 * (1 - (d - r) / 7), rnd(-4, 4), rnd(1, 5), rnd(-4, 4), 0.03); } if (any) { this.check(b, 0.2); if (rnd() < 0.12) this.fires.push({ x: b.x, y: rnd(1, 9), z: b.z, t: rnd(4, 9), s: rnd(0.8, 1.6), b }); } } for (const p of this.pr) if (p.state < 3 && Math.hypot(p.x - x, p.z - z) < r + 1) { if (!p.state) this.money += p.kind === 'car' ? 15 : 2; p.state = 3; this.prDirty = true; } }

  get busy() { return this.waves.length + this.groups.length + this.checks.length + this.jobs.length + this.quakes.length + this.flames.length > 0 || this.live > 40 || !!this.hole || !!this.twist; }
}
