// The big horde, for one player with Ultra graphics: thousands at once. Zombies out in the streets are only a place, a speed and a
// flow map to follow, thought about every third step. Near the house, or as soon as anything hurts them, the full rules in sim.js take over.
import { hyp } from './hyp.js';
import { Flow } from './nav.js';
import { BOARDS, KINDS, PARTS, fierce, sized, round, tough } from './sim.js';
const TAU = Math.PI * 2, rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), W = 6.5, D = 5;
export const REACH = 140, MOST = 10000, SIZE = 1.3, GN = 224, GATES = 7; // how far out they come from, how many can be alive, and the squares they are sorted into
const EASY = new Set(['walker', 'runner', 'crawler']), ODD = new Set(['spitter', 'leaper', 'screamer', 'goliath']), out = [0, 0];
// how many come in which wave
const SIZES = [[1, 150], [5, 600], [10, 2000], [20, 5000], [30, 7500], [40, 10000], [60, 14000], [100, 20000]];
// how close two of them stand, as a share of their sizes. They push shoulder to shoulder
const TIGHT = 0.245, LIFT = 0.92, CROWDED = 13;
export class Swarm {
  constructor(sim, most = MOST) {
    this.s = sim; this.top = most; this.taken = new Uint8Array(65536); this.count = new Int32Array(GN * GN + 1); this.px = this.pz = this.pr = null; this.room(most + 1400); this.frame = 0; this.gates = []; this.owe = 0; this.rate = 40; this.alive = 0; this.left = 0; this.gate = 0; this.rush = new Float32Array(GATES); this.nextRush = 4; this.slot = 0; this.n = 0; this.busy = new Uint16Array(9); this.climb = new Uint8Array(9);
    const o = sim.nav; this.nav = new Flow({ x: sim.hx, z: sim.hz }, o.block, REACH); this.nav.build(sim.goals); sim.nav = this.nav;
  }
  room(n) { this.max = n; this.px = new Float32Array(n); this.pz = new Float32Array(n); this.pr = new Float32Array(n); this.pl = new Uint8Array(n); this.pi = new Int32Array(n); this.at = new Int32Array(n); }

  // ---------- who comes ----------
  // Far more of them, but no more danger: each walker, runner and crawler is swapped for several weaker ones that share its health, its pay and what it leaves behind. The special ones stay as they are
  grow(list, w) {
    const n = list.length, i = Math.min(SIZES.length - 2, SIZES.findLastIndex((q) => q[0] <= w)), [a, b] = SIZES.slice(i, i + 2), all = Math.max(n, Math.round(a[1] + (b[1] - a[1]) * Math.min(1, (w - a[0]) / (b[0] - a[0])))), easy = list.reduce((s, k) => s + (EASY.has(k) ? 1 : 0), 0), k = clamp((all - (n - easy)) / Math.max(1, easy), 1, 24), o = []; let owe = 0;
    for (const kind of list) { if (!EASY.has(kind)) { o.push({ kind, w }); continue; } owe += k; while (owe >= 1) { owe--; o.push({ kind, w, share: 1 / k, harm: Math.max(1 / k, Math.min(1, n / 400)) }); } }
    this.rate = o.length / Math.max(n * Math.max(0.025, 0.24 - w * 0.024), o.length / (90 + Math.min(190, w * 9))); return o;
  }
  // somewhere far down a street that can't be seen
  place(a, b, turn, wide, unseen = true) {
    const { s } = this, F = s.fort?.front; if (F && a < 80) { const g = Math.max(...F.rect.map(Math.abs)); a = Math.max(a, g + 8); b = Math.max(b, g + 60); } const h = REACH - 4; for (let q = 0; q < 40; q++) { const t = turn + rnd(-wide, wide), r = rnd(a * 0.7, b), x = s.hx + Math.sin(t) * r, z = s.hz + Math.cos(t) * r; if (Math.abs(x - s.hx) > h || Math.abs(z - s.hz) > h || s.edge && (Math.abs(x) > s.edge || Math.abs(z) > s.edge)) continue; const d = this.nav.dist(x, z); if (!(d >= a && d < b * 1.45) || F && s.fort.out(x - s.hx, z - s.hz) < 6) continue; if (unseen && s.seen?.(x, z)) continue; return { x, z, d }; } return null;
  }
  open(i) {
    const t = i / GATES * TAU + rnd(-0.4, 0.4), g = this.place(88, 138, t, 0.45) || this.place(88, 138, t, Math.PI) || this.place(55, 138, t, Math.PI) || this.place(34, 138, t, Math.PI) || this.place(90, 138, t, Math.PI, false); if (!g) return null; g.until = this.s.t + rnd(5, 11); g.pull = rnd(0.25, 1) ** 2 + 0.05; return (this.gates[i] = g);
  }
  feed(dt, alive) {
    const { s } = this; this.owe = Math.min(12, this.owe + dt * this.rate * (0.72 + 0.5 * Math.sin(s.t * 0.9) * Math.sin(s.t * 0.37 + 2)));
    while (this.owe >= 1 && s.queue.length && alive < s.most) { this.owe--; if (this.left <= 0) { let best = 0, top = -1; for (let i = 0; i < GATES; i++) { let g = this.gates[i]; if (!g || g.until < s.t || s.seen?.(g.x, g.z)) g = this.open(i); const v = g ? g.pull * Math.random() : -1; if (v > top) { top = v; best = i; } } this.gate = best; this.left = 5 + Math.floor(rnd(16)); }
      const q = s.queue.shift(); this.left--; if (this.spawn(q)) alive++; else { s.queue.push(q); break; } }
  }
  spawn({ kind, w, share = 1, harm = 1, near }) {
    const { s } = this, g = near ? this.place(26, 60, rnd(TAU), Math.PI) || this.place(16, 45, rnd(TAU), Math.PI, false) : this.gates[this.gate]; if (!g) return false; const pack = kind === 'hound' ? 4 : 1;
    for (let n = 0; n < pack; n++) { let x = g.x, z = g.z; for (let q = 0; q < 6; q++) { const a = rnd(TAU), r = Math.sqrt(Math.random()) * 5, X = g.x + Math.cos(a) * r, Z = g.z + Math.sin(a) * r; if (this.nav.dist(X, Z) < Infinity && !(this.near && this.crowd(X, Z) > 5)) { x = X; z = Z; break; } } s.zombies.push(this.body(kind, w, share, harm, x, z, this.gate)); } return true;
  }
  id() { const { s, taken } = this; let id = s.id++ & 65535; while (taken[id]) id = s.id++ & 65535; taken[id] = 1; return id; }
  body(kind, w, share, harm, x, z, grp) {
    const K = KINDS[kind], id = this.id(), lost = {}, hp = K.hp * tough(w) * share, ph = {}; for (const p of PARTS) ph[p] = (p === 'head' ? 20 * (K.helmet || 1) : 13) * (K.tough || 1) * 1.135 ** (w - 1) * share; if (kind === 'crawler') { lost.legL = true; if (Math.random() < 0.6) lost.legR = true; }
    return this.adopt({ id, kind, w, K, share, harm, x, z, vx: 0, vz: 0, y: 0, hp, max: hp, might: fierce(w) * harm, size: sized(kind, id), speed: K.speed * rnd(0.82, 1.2) * Math.min(1.75, 1 + w * 0.035), face: Math.atan2(s0(this, x, z), out[1]), phase: rnd(TAU), lost, ph, state: 'walk', way: -1, cool: rnd(1), stun: 0, burn: 0, crawl: kind === 'crawler', look: rnd(1), wounds: 0, headless: 0, act: 0, air: 0, hop: 0, frozen: 0, mark: 0, rage: 0, side: rnd(-1, 1), maim: kind === 'crawler' }, grp);
  }
  // everything the horde needs to know about one of them, always in the same order so the browser can keep it fast
  adopt(q, grp = Math.floor(rnd(GATES))) { q.dead = false; q.deadT = 1e-9; q.gone = false; q.burst = false; q.pile = false; q.fall = 0; q.sawn = 1e-9; q.lit = 1e-9; q.zapped = 1e-9; q.dug = 0; q.by = null; q.burner = null; q.toxBy = null; q.climb = 1e-9; q.yell = 3 + 1e-9; q.shut = 0; q.maim = q.maim || false; q.mob = true; q.slot = this.slot = (this.slot + 1) % 60; q.grp = grp; q.wx = 1e-9; q.wz = 1e-9; q.turn = 1e-9; q.snag = 0; q.gy = Math.max(-8, this.s.floor(q.x, q.z)) + 1e-9; q.y = q.gy; q.lift = 1e-9; q.layer = 0; q.upT = 1e-9; q.hurry = 1e-9; q.cl = 1e-9; q.idle = rnd(3); q.px = q.x; q.pz = q.z; q.zap = 0; q.jolt = 0; q.toxic = 0; q.over = false; q.swing = 0; q.hy = 1e-9; q.weave = rnd(TAU); q.odd = ODD.has(q.kind); q.ring ??= 2; return q; }

  // ---------- who is where ----------
  sort() {
    const { count, at } = this, { hx, hz } = this.s, Z = this.s.zombies, n = Z.length; if (n > this.max) this.room(n + 1000); count.fill(0); this.busy.fill(0); this.climb.fill(0); let m = 0; const x0 = hx - GN / 2 * SIZE, z0 = hz - GN / 2 * SIZE, A = this.at;
    for (let i = 0; i < n; i++) { const q = Z[i]; if (q.dead) { A[i] = -1; continue; } const c = clamp(Math.floor((q.x - x0) / SIZE), 1, GN - 2) + clamp(Math.floor((q.z - z0) / SIZE), 1, GN - 2) * GN; A[i] = c; count[c]++; m++; if (q.way >= 0) { if (q.state === 'window') this.busy[q.way]++; else if (q.state === 'climb') this.climb[q.way] = 1; } }
    let sum = 0; for (let c = 0; c <= GN * GN; c++) { sum += count[c]; count[c] = sum; } // each square now ends where the next one starts, and filling from the back turns ends into starts
    const { px, pz, pr, pl, pi } = this; for (let i = n - 1; i >= 0; i--) { const c = A[i]; if (c < 0) continue; const k = --count[c], q = Z[i]; px[k] = q.x; pz[k] = q.z; pr[k] = q.air > 0 ? -9 : q.size; pl[k] = q.layer; pi[k] = i; } this.n = m; this.list = Z; this.near = true;
  }
  cell(x, z) { return clamp(Math.floor((x - this.s.hx) / SIZE + GN / 2), 1, GN - 2) + clamp(Math.floor((z - this.s.hz) / SIZE + GN / 2), 1, GN - 2) * GN; }
  // only so many can get at one window, however many there are
  fits(q) { return !q.layer && (q.odd || this.busy[q.way] < CROWDED && ++this.busy[q.way] > 0); }
  crowd(x, z) { const c = this.cell(x, z); return this.count[c + 1] - this.count[c]; }
  each(x, z, r, fn) { if (!this.near) return; const k = this.count, i0 = clamp(Math.floor((x - r - 0.7 - this.s.hx) / SIZE + GN / 2), 1, GN - 2), i1 = clamp(Math.floor((x + r + 0.7 - this.s.hx) / SIZE + GN / 2), 1, GN - 2), k0 = clamp(Math.floor((z - r - 0.7 - this.s.hz) / SIZE + GN / 2), 1, GN - 2), k1 = clamp(Math.floor((z + r + 0.7 - this.s.hz) / SIZE + GN / 2), 1, GN - 2), r2 = r * r; for (let j = k0; j <= k1; j++) for (let m = k[i0 + j * GN], e = k[i1 + 1 + j * GN]; m < e; m++) { const q = this.list[this.pi[m]]; if (q.dead) continue; const a = q.x - x, b = q.z - z; if (a * a + b * b < r2 && fn(q) === true) return; } }

  // ---------- one step ----------
  move(dt) {
    const { s } = this, Z = s.zombies, { hx, hz } = s; this.frame++; this.dug = s.works.cars || s.works.trench || s.works.fence; this.nav.work(9000); this.surge(dt); if (Z.length < 2500 || !this.near || this.frame % 2 === 0) this.sort(); /* a big crowd is sorted into its squares every other frame */ const n = Z.length, F = this.frame, ease = 1 - Math.exp(-dt * 9), decay = Math.exp(-dt * 5); let alive = 0;
    for (let i = 0; i < n; i++) {
      const q = Z[i]; if (q.dead) continue; alive++; if (!q.mob) this.adopt(q); const lx = q.x - hx, lz = q.z - hz, far = lx > 24 || lx < -24 || lz > 24 || lz < -24;
      if (q.state !== 'walk' || q.stun > 0 || q.burn > 0 || q.air > 0 || q.headless || q.frozen > 0 || q.pin > 0 || q.fear > 0 || q.float > 0 || q.toxic > 0 || q.act > 0 || q.swing > 0 || q.odd && !far) { s.shamble(q, dt); if (q.layer && q.state !== 'walk') q.layer = 0; if (q.dead) continue; q.lift += (q.layer * LIFT - q.lift) * ease; if (q.state === 'walk' && !q.over) { q.gy = q.y - q.hop; q.y += q.lift; } q.hurry *= 0.96; continue; }
      const P = !far ? 2 : n > 2500 && (lx > 48 || lx < -48 || lz > 48 || lz < -48) ? 6 : n > 5000 ? 4 : 3; if ((q.slot + F) % P === 0) { this.steer(q, dt * P, lx, lz); if (q.gone) continue; }
      if (q.vx || q.vz) { q.vx *= decay; q.vz *= decay; q.x += q.vx * dt; q.z += q.vz * dt; if (q.vx * q.vx + q.vz * q.vz < 1e-4) q.vx = q.vz = 0; }
      const k = 1 - q.snag, vx = q.wx * k, vz = q.wz * k; q.x += vx * dt; q.z += vz * dt; q.phase += (Math.sqrt(vx * vx + vz * vz) + 0.12) * dt * 5.2 / q.size; q.face += q.turn * dt; q.lift += (q.layer * LIFT - q.lift) * ease; q.y += (q.gy + q.lift - q.y) * ease;
    } this.alive = alive;
  }
  // now and then one stream breaks into a run
  surge(dt) { if ((this.nextRush -= dt) > 0) return; this.nextRush = rnd(1.5, 5); this.rush[Math.floor(rnd(GATES))] = this.s.t + rnd(2.2, 4.5); }
  steer(q, h, lx, lz) {
    const { s, nav, count, px, pz, pr, pl } = this, { hx, hz, t } = s, ox = Math.abs(lx) - W, oz = Math.abs(lz) - D, d = ox > oz ? ox : oz; let gx, gz, sp = q.speed * (q.crawl ? 0.5 : 1) * s.feel.dead, run = 0, dist = 0, goal = 9;
    if (q.rage > 0) { q.rage = Math.max(0, q.rage - h); sp *= 1.6; } if (q.mark > 0) q.mark = Math.max(0, q.mark - h); if (q.way < 0) { dist = Math.min(999, nav.dist(q.x, q.z)); if (dist < 13) this.pick(q, lx, lz); }
    if (q.way >= 0) {
      if (d < 1.6 && s.leap(q, lx, lz)) { q.layer = 0; return; } const w = s.ways[q.way], back = 0.75 + Math.abs(q.side) * 0.35, tx = w.x + w.nx * back + w.nz * q.side * 0.95, tz = w.z + w.nz * back + w.nx * q.side * 0.95; gx = tx - lx; gz = tz - lz; goal = hyp(gx, gz); q.cool -= h; if (goal < 0.45 && this.fits(q)) { q.state = 'window'; q.wx = q.wz = 0; return; }
      if ((lx - w.x) * w.nx + (lz - w.z) * w.nz < 0.45) [gx, gz] = round(lx, lz, tx, tz); const g = hyp(gx, gz) || 1; gx /= g; gz /= g;
    } else {
      nav.flow(q.x, q.z, out); gx = out[0]; gz = out[1]; run = clamp((dist - 30) / 22, 0, 1); const a = 0.3 * Math.sin(t * 0.55 + q.weave) + 0.26 * Math.sin(dist * 0.21 + q.weave * 2.3), c = Math.cos(a), n = Math.sin(a), X = gx * c - gz * n; gz = gx * n + gz * c; gx = X; // everyone weaves a little, so no two take the same line
      sp *= 1 + 0.2 * Math.sin(dist * 0.24 + t * 0.9 + q.grp * 2); // thicker and thinner bands
    }
    if (this.rush[q.grp] > t && d > 5) run = Math.max(run, 0.75); if (run > 0) { const top = Math.max(sp * 1.25, 6.4 + 1.5 * Math.sin(q.weave * 5)) * (q.crawl ? 0.6 : 1); sp += (top - sp) * run; }
    // room ahead, and on which side
    const sx = gz * 1.35, sz = -gx * 1.35, step = goal < 1.3 ? goal : 1.3, ax = q.x + gx * step, az = q.z + gz * step; let c = this.cell(ax, az); const ahead = count[c + 1] - count[c]; c = this.cell(ax + sx, az + sz); const a1 = count[c + 1] - count[c]; c = this.cell(ax - sx, az - sz); const b1 = count[c + 1] - count[c]; if (ahead > 2 && goal > 2) { const v = clamp((b1 - a1) * 0.13, -0.6, 0.6); gx += sx * v; gz += sz * v; } const full = 9 + q.layer * 6; if (ahead > 4) sp *= Math.max(0, Math.min(1, (full - ahead) / (full - 4)));
    // shoulders
    let bx = 0, bz = 0, press = 0, under = 0; const L = q.layer, S = q.size, x = q.x, z = q.z, c0 = this.cell(x, z); for (let r = -GN; r <= GN; r += GN) for (let m = count[c0 + r - 1], e = count[c0 + r + 2]; m < e; m++) { const os = pr[m]; if (os < 0) continue; const ux = x - px[m], uz = z - pz[m], rr = TIGHT * (S + os), l2 = ux * ux + uz * uz; if (l2 >= rr * rr || l2 < 1e-5) continue; if (pl[m] !== L) { if (pl[m] < L) under++; continue; } const l = Math.sqrt(l2), v = (rr - l) / rr; if (v < 0.05) continue; const p = v * (os > S * 1.5 ? 1.8 : S > os * 1.5 ? 0.15 : 1) / l; bx += ux * p; bz += uz * p; if (ux * gx + uz * gz < 0) press += v; }
    // too tight and nobody moving: climb over the ones in front
    q.upT -= h; if (d < 11 && d > 0.7 && !q.crawl && q.K.size < 1.2 && L < 2) { if (press > 0.55 && d < 6.5 - L * 2.2 && q.upT <= 0 && Math.random() < h * (d < 3.6 ? 0.9 : 0.35)) { q.layer = L + 1; q.upT = rnd(1.2, 2.4); } } if (L && (!under || d > 11) && q.upT < 0.9) { q.layer = L - 1; q.upT = 0.7; } if (L) { sp *= 0.8; if (d < 0.75 + (2 - L) * 0.1 && goal > 0.8) sp *= 0.3; }
    sp *= Math.max(0, 1 - press * 0.9); let vx = gx * sp + bx * 5.5, vz = gz * sp + bz * 5.5; const v2 = Math.sqrt(vx * vx + vz * vz), top = Math.max(sp * 1.35, 2.6); if (v2 > top) { vx *= top / v2; vz *= top / v2; } const k = 1 - Math.exp(-h * 7); q.wx += (vx - q.wx) * k; q.wz += (vz - q.wz) * k;
    // never through a wall
    { const N = nav.n, i = Math.floor(x - nav.x), j = Math.floor(z - nav.z); if (i > 1 && j > 1 && i < N - 2 && j < N - 2 && !nav.solid[i + j * N]) { const i2 = Math.floor(x + q.wx * h * 1.5 + Math.sign(q.wx) * 0.2 - nav.x), j2 = Math.floor(z + q.wz * h * 1.5 + Math.sign(q.wz) * 0.2 - nav.z); if (i2 !== i && nav.solid[i2 + j * N] && d > 1.2) q.wx = 0; if (j2 !== j && nav.solid[i + j2 * N] && d > 1.2) q.wz = 0; } }
    if (Math.abs(lx) < W + 0.5 && Math.abs(lz) < D + 0.5) { if (W + 0.5 - Math.abs(lx) < D + 0.5 - Math.abs(lz)) q.x = hx + Math.sign(lx) * (W + 0.5); else q.z = hz + Math.sign(lz) * (D + 0.5); }
    const w2 = q.wx * q.wx + q.wz * q.wz, fx = w2 > 0.09 ? q.wx * 0.7 + gx * 0.6 : gx, fz = w2 > 0.09 ? q.wz * 0.7 + gz * 0.6 : gz, turn = Math.atan2(fx, fz) - q.face; q.turn = Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1 / h, 6); const fast = Math.sqrt(w2) * (1 - q.snag); q.hurry += (clamp((fast - 3.1) / 2.6, 0, 1) - q.hurry) * 0.3; q.gy = d < 3.7 || d < 10.5 && this.dug ? s.ground(q) : Math.max(-8, s.floor(q.x, q.z)); q.cl += ((L || q.gy + L * LIFT - q.y > 0.12 ? 0.9 : q.gy + L * LIFT - q.y < -0.25 ? -0.8 : 0) - q.cl) * 0.3;
    // shut in by rubble, or wandering about in a dead end: come back another way, but never while anyone is looking
    if ((q.idle += h) > 5) { q.idle = 0; if (hyp(x - q.px, z - q.pz) < 1.2 && d > 9 && (dist === 999 || ahead < 4)) { if (dist === 999 ? (q.shut = (q.shut || 0) + 1) > 2 || !s.seen?.(x, z) : !s.seen?.(x, z)) { if (q.way >= 0) s.ways[q.way].by--; q.gone = true; s.queue.push({ kind: q.kind, w: q.w, share: q.share, harm: q.harm, near: true }); } else q.weave = rnd(TAU); } q.px = x; q.pz = z; }
  }
  pick(q, lx, lz) { const { ways } = this.s; let best = 0, s0 = 1e9; for (let i = 0; i < ways.length; i++) { const w = ways[i]; let up = 0; for (let b = 0; b < BOARDS; b++) if (w.boards[b] > 0) up++; const v = hyp(w.x - lx, w.z - lz) + w.by * 0.45 - (BOARDS - up) * 0.35; if (v < s0) { s0 = v; best = i; } } q.way = best; ways[best].by++; }
  // the same jostling for the ones under the full rules
  shove(q, dt) { const { count, px, pz, pr, pl } = this, S = q.size, L = q.layer, c0 = this.cell(q.x, q.z), k = Math.min(0.5, dt * 5); for (let r = -GN; r <= GN; r += GN) for (let m = count[c0 + r - 1], e = count[c0 + r + 2]; m < e; m++) { const os = pr[m]; if (os < 0 || pl[m] !== L) continue; const ux = q.x - px[m], uz = q.z - pz[m], rr = TIGHT * (S + os), l2 = ux * ux + uz * uz; if (l2 >= rr * rr || l2 < 1e-4) continue; const l = Math.sqrt(l2), p = (rr - l) / l * k * (os > S * 1.5 ? 1.8 : S > os * 1.5 ? 0.1 : 1); q.x += ux * p; q.z += uz * p; } }
  // the dead: the oldest sink away first when there are too many
  bury() { const Z = this.s.zombies; if (Z.length > 2500 && this.frame % 4) return; let n = 0, gone = 0; for (let i = Z.length - 1; i >= 0; i--) { const q = Z[i]; if (q.dead && !q.gone) { if (++n > 420 && q.deadT < 36 && !q.burst) q.deadT = 36; if (n > 700 || q.deadT > 40) q.gone = true; } if (q.gone) { gone++; this.taken[q.id] = 0; } } if (gone) this.s.zombies = Z.filter((q) => !q.gone); }
}
function s0(m, x, z) { m.nav.flow(x, z, out); return out[0]; }
