// Draws the base round the house (the rules are in fort.js): walls that rise section by section and fall the same way, and plots that fill up with buildings
import * as THREE from '../../shared/vendor/three-kit.js';
import { CON, OLD, IRN, WD, YEL, DRK, R, put, coil, tee, jersey, box, pal, hog, wood, bastion, mast, lampHead, tent, hut, block, windows, hangar, truck, jeep, tank, pad, chopper, green, watertank, crates, fuel, howitzer, nest, bagsRow, radar, pylon, solar, man, brick, rod, ball, weld } from './basekit.js';
import { HIGH, WALK, RISE } from './fort.js';
import { SPOT } from './arsenal.js';
const PI = Math.PI, each = (n, f) => Array.from({ length: n }, (_, i) => f(i)), COATS = ['#59644a', '#6d6a4b', '#4b5a66', '#7a4a3a'], ease = (k) => k * k * (3 - 2 * k);
// what stands on each plot: [things in matt, things in steel, things that glow, lamps]
const LOT = {
  2: {
    '1,0': () => [[put(hut(6, 11), -7, -3), put(hut(6, 11, '#7d8578'), 0.2, -3), put(truck(), 0.5, 7.2, PI / 2)], [], [], [[-3, 3.6, 4.5, 16]]],
    '-1,0': () => [[put(tent(5.2, 9), -6.4, -4.4), put(tent(5.2, 9), 0.4, -4.4), put(green(), -5.5, 6.6, PI / 2), put(green(), 4, 6.6, PI / 2)], [], [put([brick(0, 0, 0, 1.2, 0.4, 0.05, '#ff3a3a'), brick(0, 0, 0, 0.4, 1.2, 0.05, '#ff3a3a')], 0.4, 0.2, 0, 2.3)], [[-2, 3, 1.6, 13]]],
    '0,1': () => [[put(block(9, 7, 4.8), -4.6, -5), put(watertank(), 8, 0.4, 0, 0, 0.7), put(jeep(), -7.6, 1.6, 1.4)], [], [put(windows(9, 7, 4.8), -4.6, -5)], [[-3, 3.5, 1, 16]]],
  },
  3: {
    '0,1': () => [[put(block(13, 8.4, 7.2, '#a9a695'), -3, -5.4), put(watertank(), -6.8, 6.2, 0, 0, 0.85), put(jeep(), 0.6, 6.8, 1.5)], [put(pylon(17), 7.4, -6.6)], [put(windows(13, 8.4, 7.2), -3, -5.4)], [[0, 3.6, 2, 20]]],
    '2,2': () => [[put(pad(), 4.8, 4.8), put(chopper(), 4.8, 4.8, 0.5, 0.1), put(crates(6), 6.5, -7)], [], each(8, (i) => ball(4.8 + Math.cos(i * PI / 4) * 5.3, 0.2, 4.8 + Math.sin(i * PI / 4) * 5.3, 0.13, '#58d0ff')), [[2, 3, 2, 15, 0.6, 0.85, 1]]],
    '2,1': () => [[put(hangar(), 0, 0.6, -PI / 2)], [], [], [[-9, 2.4, 0, 16]]],
    '2,0': () => [each(6, (i) => put(tank(R(-0.4, 0.4)), -6.6 + (i % 3) * 6.4, i > 2 ? 4.6 : -5)), [], [], [[0, 4, 0, 22]]],
    '-2,-2': () => [[put(crates(9), -7.4, 6.6, 0.2), put(block(4.4, 3.6, 2.8, '#a5a294'), 7, -7), put(bagsRow(7, 2), -6.4, -8.6)], [], [put(windows(4.4, 3.6, 2.8), 7, -7)], [[4, 3, 4, 14]]],
    '2,-2': () => [each(3, (i) => { const [x, z] = [[-6.4, -6.2], [6.4, -6.2], [6.4, 6.2]][i]; return [put(howitzer(), x, z, PI * 0.75), put(bagsRow(4.4, 3), x + 1.6, z - 2.6, -PI * 0.25)]; }), [], [], [[0, 3, 5, 13]]],
    '-2,2': () => [[put(block(5, 4, 3, '#9d9b8c'), 6.4, 7), put(crates(6), -7.4, -7, 0.3)], [], [put(windows(5, 4, 3), 6.4, 7)], [[2, 3, 3, 14]]],
    '1,2': () => [each(6, (i) => put(tent(5, 8.6), -6.6 + (i % 3) * 6.6, i > 2 ? 5.2 : -5)), [], [], [[0, 2.6, 0.2, 15]]],
    '0,2': () => [[put(fuel(), -5, -5.4), put(solar(), 4.6, 1), put(crates(12), -6, 5.6)], [], [], [[-4, 3, 1, 14]]],
    '-2,0': () => [[put(hut(6.4, 14), -6.4, 0), put(hut(6.4, 14, '#7d8578'), 1, 0), put(truck('#6d6a4b'), 7.8, 3, 0.1)], [], [], [[-2.6, 3.6, 8.6, 16]]],
    '0,-2': () => [[put(radar(), 5, -3), put(block(8, 6, 4.8, '#9d9b8c'), -4.6, 5)], [], [put(windows(8, 6, 4.8), -4.6, 5)], [[3, 3, 5, 15]]],
  },
};
const spot = (r, side, u, off = 0) => { const [x0, x1, z0, z1] = r; return side === 0 ? [u, z0 - off, PI] : side === 1 ? [u, z1 + off, 0] : side === 2 ? [x0 - off, u, -PI / 2] : [x1 + off, u, PI / 2]; };
export class Base {
  constructor(scene, g, gear) { this.g = g; this.gear = gear; this.root = new THREE.Group(); scene.add(this.root); this.lit = new THREE.MeshBasicMaterial({ vertexColors: true }); this.clear(); }
  clear() { this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.root.clear(); this.stage = 0; this.sec = []; this.lots = []; this.lamps = []; this.fly = []; this.livedKey = ''; }
  mesh(parts, home) { const G = new THREE.Group(); for (const [l, m, sh] of [[parts[0], this.gear.mat, 1], [parts[1], this.gear.steel, 1], [parts[2], this.lit, 0]]) { if (!l || !l.flat(9).filter(Boolean).length) continue; const q = new THREE.Mesh(weld([l]), m); q.castShadow = q.receiveShadow = !!sh; G.add(q); } G.position.set(home.x, 0, home.z); this.root.add(G); return G; }
  // one section of wall with its guards; the ones across a wide road are gates
  section(ring, c, base) {
    const r = ring.rect, i = ring.i, m = [], s = [], g = [], len = c.b - c.a, roads = (c.side < 2 ? base.col : base.row), mid = (c.a + c.b) / 2, gate = i === 0 ? c.side === 1 && c.a < 0 && c.b > 0 : roads.some((v, k) => k && roads[k] - roads[k - 1] > 27 && (v + roads[k - 1]) / 2 >= c.a && (v + roads[k - 1]) / 2 < c.b), wall = [pal, jersey, tee][i], H = [3.4, 3.4, 6][i], at = (l, u, off = 0, a = 0, y = 0) => { const [x, z, t] = spot(r, c.side, u, off); return put(l, x, z, t + a, y); }, w = gate ? Math.min(8, len - 3) : 0;
    const run = (a, b) => { const n = Math.max(1, Math.round((b - a) / 3)), k = (b - a) / n / 3; for (let q = 0; q < n; q++) { const p = weld([wall()]).scale(k, 1, 1); m.push(at([p], a + (q + 0.5) * (b - a) / n)); } };
    if (i === 1 && !gate && c.k % 3 === 1) { m.push(at(box(), mid - 3), at(box(), mid + 3)); if (R() < 0.7) m.push(at(box(), mid + R(-2.6, 2.6), 0, 0.03, 2.5)); if (len > 12.2) run(c.a, mid - 6), run(mid + 6, c.b); }
    else if (gate) { run(c.a, mid - w / 2 - 0.9); run(mid + w / 2 + 0.9, c.b); const tone = [WD, IRN, CON[1]][i]; m.push(at([[-1, 1].map((k) => brick(k * (w / 2 + 0.5), H / 2, 0, 1, H, 1.2, tone)), i && brick(0, H - 0.1, 0, w + 2, 0.7, 1, tone), i > 1 && each(12, (k) => brick(-w / 2 + (k + 0.5) * w / 12, H - 0.1, 0.52, w / 12, 0.3, 0.03, k % 2 ? DRK : YEL))], mid)); s.push(at([[-1, 1].map((k) => [brick(k * w / 4, H * 0.38, 0, w / 2 - 0.1, H * 0.74, 0.16, ['#7a5533', '#66727a', '#56625c'][i]), each(4, (q) => brick(k * w / 4 + (q - 1.5) * w / 9, H * 0.38, 0.1, 0.12, H * 0.74, 0.08, IRN))]), coil(w, H * 0.8, 0.22)], mid)); for (const k of [-1, 1]) g.push(at([ball(k * (w / 2 + 0.5), H - 0.4, 0.7, 0.16, '#ff5a2a')], mid)); if (i) for (const k of [-1, 1]) m.push(at(nest(), mid + k * (w / 2 + 2.2), -4.4)); }
    else run(c.a, c.b);
    if (!gate) { if (i > 1) s.push(at([brick(0, 2.1, 0, len, 0.1, 1.2, '#5d666b'), each(Math.round(len / 3), (k) => rod(-len / 2 + (k + 0.5) * 3, 1.05, -0.5, 0.05, 0.05, 2.1, IRN)), rod(0, 3, -0.6, 0.03, 0.03, len, '#7d868d', { rz: PI / 2 })], mid, -1.2)); else m.push(at([brick(0, WALK[i] - 0.06, 0, len - 0.6, 0.12, 0.8, WD), each(Math.round(len / 2.4), (k) => brick(-len / 2 + 0.8 + k * 2.4, WALK[i] / 2, 0, 0.12, WALK[i], 0.7, '#6b4a2c'))], mid, -0.95));
      for (let u = c.a + 1.6; u < c.b - 1; u += [4.2, 4.4, 3.6][i]) if (R() < 0.8) m.push(at(man(COATS[Math.floor(R(4))]), u + R(-0.5, 0.5), [-0.95, -0.95, -1.1][i], R(-0.5, 0.5), WALK[i])); }
    if (i) for (let u = c.a + 2; u < c.b; u += 5.6) if (!gate || Math.abs(u - mid) > w / 2 + 1) s.push(at(hog(), u + R(-1, 1), 3.4 + R(0.6), R(6))); if (i > 1 && !gate) s.push(at(coil(len, 0.32, 0.36), mid, 5.6));
    if (i && c.k % 2 === 0) { const h = i > 1 ? 9 : 6.5, u = c.a + 1.2; s.push(at(mast(h), u, -2.8)); g.push(at(lampHead(h), u, -2.8)); const [x, z] = spot(r, c.side, u, 5); c.lamp = [x, 4, z, 26, 15, 1, 0.95, 0.82]; }
    return [m, s, g];
  }
  towers(ring) { const [x0, x1, z0, z1] = ring.rect, i = ring.i, m = [], g = [], d = i > 1 ? 0.6 : 1.8, l = []; for (const x of [x0, x1]) for (const z of [z0, z1]) l.push([x + (x < 0 ? d : -d), z + (z < 0 ? d : -d), Math.atan2(x, z)]); for (const [x, z, t] of l) { const a = i > 1 ? Math.round(t / (PI / 2)) * PI / 2 : t, h = i > 1 ? 7.1 : 5.8; m.push(put(i > 1 ? bastion() : wood(), x, z, a), put(man('#59644a'), x, z, a, i > 1 ? 5.25 : 4.1)); g.push(put([brick(0, h, i > 1 ? 2.3 : 1.5, 0.6, 0.4, 0.2, '#fff6d8')], x, z, a)); this.lamps.push({ i, at: [x + Math.sin(t) * 6, 3.4, z + Math.cos(t) * 6, 20, 14, 1, 0.94, 0.78] }); } return [m, [], g]; }
  // whatever stands where the base wants to build comes down: only that, so the rest of the street stays as it was. rects: [x0, z0, x1, z1] from home
  room(home, rects) { const W = this.g.world, C = this.g.city, hit = (x, z, a, b) => rects.some((q) => x + a > q[0] && x - a < q[2] && z + b > q[1] && z - b < q[3]); for (const b of C.buildings) if (!b.bridge && Math.abs(b.x - home.x) < 90 && Math.abs(b.z - home.z) < 90 && hit(b.x - home.x, b.z - home.z, b.w / 2 + 0.3, b.d / 2 + 0.3)) W.raze(b); this.sweep(home, (x, z) => hit(x, z, 1.1, 1.1)); }
  // the ground a pile of parts covers
  under(list, X, Z) { return (list || []).flat(9).filter(Boolean).map((q) => { q.computeBoundingBox(); const b = q.boundingBox; return [b.min.x + X - 0.4, b.min.z + Z - 0.4, b.max.x + X + 0.4, b.max.z + Z + 0.4]; }); }
  // houses inside the outer wall that still stand, with their front doors. near: those you can walk to in a straight line from ours
  homes(sim) {
    const F = sim.fort, r = F?.front || F?.rings[Math.max(0, F.stage - 1)]; if (!r || !F.stage) return []; const [x0, x1, z0, z1] = r.rect, { hx, hz } = sim, N = [[0, 1], [0, -1], [1, 0], [-1, 0]], l = [];
    for (const b of this.g.city.buildings) { if (b.mat !== 'house' || b.wing || b.razed || b.left < b.count * 0.7) continue; const x = b.x - hx, z = b.z - hz; if (x < x0 + 2 || x > x1 - 2 || z < z0 + 2 || z > z1 - 2) continue; const [nx, nz] = N[b.face ?? 0]; l.push({ b, x, z, w: b.w, d: b.d, h: b.h, n: [nx, nz], door: [x + nx * (b.w / 2 + 1.5), z + nz * (b.d / 2 + 1.5)], near: false }); }
    const free = (p, q, own) => { for (let k = 1; k < 20; k++) { const x = p[0] + (q[0] - p[0]) * k / 20, z = p[1] + (q[1] - p[1]) * k / 20; if (Math.abs(x) < 7 && Math.abs(z) < 5.6 || l.some((o) => o !== own && Math.abs(x - o.x) < o.w / 2 + 0.3 && Math.abs(z - o.z) < o.d / 2 + 0.3)) return false; } return true; }, out = [[7.6, 0], [-7.6, 0], [0, 6.6], [0, -6.6], [8, 7], [-8, 7], [8, -7], [-8, -7]];
    l.sort((a, b) => Math.hypot(...a.door) - Math.hypot(...b.door)); let n = 0; for (const h of l) { if (n >= 8) break; if (Math.hypot(...h.door) < 34 && out.some((p) => free(p, h.door))) { h.near = true; n++; } } return l;
  }
  // sandbags by the door, a light, somebody keeping watch
  settle(sim, home) { // all in one piece, made again when a house is lost
    const l = this.homes(sim), key = l.map((h) => h.b.id).join(); if (key === this.livedKey) return; const first = !this.livedKey; this.livedKey = key; const old = this.lots.find((q) => q.key === 'lived'); if (old) { this.root.remove(old.G); old.G.traverse((o) => o.geometry?.dispose()); this.lots = this.lots.filter((q) => q !== old); } if (!l.length) return; const m = [], g = [];
    for (const h of l) { const [nx, nz] = h.n, a = Math.atan2(nx, nz), o = nx ? h.w / 2 : h.d / 2, s = ((h.b.id * 7) % 10) / 10, at = (q, u, off, y = 0, t = 0) => put(q, h.x + nx * (o + off) + nz * u, h.z + nz * (o + off) - nx * u, a + t, y), w = nx ? h.d : h.w; m.push(at(bagsRow(1.7, 3), w * 0.24, 1.95), at(bagsRow(1.1, 2), -w * 0.34, 1.9, 0, 0.3)); g.push(at([ball(0, 0, 0, 0.075, '#ffd58a')], 0.62, 0.12, 1.34)); if (s < 0.6) m.push(at(man(COATS[h.b.id % 4]), w * 0.24, 1.4, 0, s - 0.3)); if (s > 0.35) m.push(at(crates(2), -w * 0.4, 1.3, 0, s)); }
    this.lots.push({ G: this.mesh([m, [], g], home), key: 'lived', k: first && sim.fort.rise < RISE - 1 ? 0 : 1, at: 0.4, high: 2.4 });
  }
  // cars and trees make way
  sweep(home, inside) { const W = this.g.world; for (const p of W.pr || []) if (p.state !== 3 && inside(p.x - home.x, p.z - home.z)) { p.state = 3; p.moved = true; W.prDirty = true; } }
  build(sim, n) {
    const F = sim.fort, home = this.g.city.home, base = this.g.city.base || F.grid, quick = F.rise >= RISE - 1;
    for (let k = this.stage + 1; k <= n; k++) {
      const ring = F.rings[k - 1], [x0, x1, z0, z1] = ring.rect, gap = k > 1 ? 4.4 : 2; this.sweep(home, (x, z) => { const d = Math.min(x - x0, x1 - x, z - z0, z1 - z); return d > (k === 1 ? -gap : -gap) && d < gap + 1 && !(Math.abs(x) < 9 && Math.abs(z) < 8); }); for (const c of ring.sec) { const G = this.mesh(this.section(ring, c, base), home); G.position.y = -9; this.sec.push({ G, c, i: k - 1, k: 0, high: HIGH[k - 1] + 2.5, tip: 0 }); } const T = this.mesh(this.towers(ring), home); this.lots.push({ G: T, k: quick ? 1 : 0, at: 0.05, high: 10 });
      if (k === 1) { this.sweep(home, (x, z) => x > x0 && x < x1 && z > z0 && z < z1 && !(Math.abs(x) < 10 && Math.abs(z) < 9)); const m = [put(crates(5), x0 + 4.6, z0 + 2.4), put(crates(4), x1 - 6.5, z0 + 2.4, 0.2)], g = []; for (const [x, z] of [[x0 + 2, 9], [x1 - 2, -10], [x0 + 5, z1 - 2]]) { m.push(put([rod(0, 0.45, 0, 0.3, 0.3, 0.9, '#6b3a22', { n: 12 })], x, z)); g.push(put([ball(0, 1, 0, 0.24, '#ff9a30', { k: [1, 1.6, 1] })], x, z)); this.lamps.push({ i: 0, fire: 1, at: [x, 1.4, z, 11, 8, 1, 0.5, 0.18] }); } this.lots.push({ G: this.mesh([m, [], g], home), k: quick ? 1 : 0, at: 0.3, high: 3 }); }
      for (const key in LOT[k] || {}) { const [a, b] = key.split(',').map(Number), X = base.col[a + 2], Z = base.row[b + 2]; const old = this.lots.find((l) => l.key === key); if (old) { old.gone = true; old.key = ''; } const parts = LOT[k][key](); this.room(home, this.under(parts.slice(0, 2), X, Z)); const G = this.mesh(parts.slice(0, 3), { x: home.x + X, z: home.z + Z }); this.lots.push({ G, key, k: quick ? 1 : 0, at: 0.12 + 0.6 * (this.lots.length % 7) / 7, high: 9, x: X, z: Z }); for (const [x, y, z, p, ...c] of parts[3]) this.lamps.push({ i: k - 1, at: [X + x, y, Z + z, p, 11, ...(c.length ? c : [1, 0.78, 0.5])] }); }
    }
    this.room(home, Object.entries(SPOT).filter(([k]) => k !== 'sonic' && k !== 'cryo').flatMap(([k, v]) => { const R = (k === 'silo' || k === 'pad' ? 2.4 : 1.7) * (n > 2 ? 1.8 : n > 1 ? 1.45 : 1); return (Array.isArray(v[0]) ? v : [v]).map(([x, z]) => [x - R, z - R, x + R, z + R]); }));
    this.stage = n; this.settle(sim, home); this.g.shadows();
  }
  draw(sim, dt) {
    const F = sim.fort; if (!F) return; if (F.stage > this.stage) this.build(sim, F.stage); if (!this.stage) return; let moved = false; const { hx, hz } = sim, dust = (x, z, n = 2) => { for (let i = 0; i < n; i++) this.g.fx.add({ x: hx + x + R(-2, 2), y: 0.3, z: hz + z + R(-1.5, 1.5), vx: R(-1.5, 1.5), vy: R(0.4, 1.4), vz: R(-1.5, 1.5), drag: 1.4, life: R(0.8, 1.7), size: R(0.5, 1), grow: 1.4, a: 0.3, c: [0.42, 0.38, 0.33], fadeIn: 0.2 }); };
    for (const s of this.sec) { const want = s.c.up ? 1 : 0; if (s.k === want) { continue; } const was = s.k; s.k = want > s.k ? Math.min(1, s.k + dt / (F.rise >= RISE && was === 0 && !s.seen ? 0.01 : 1.6)) : Math.max(0, s.k - dt / 0.7); s.seen = true; s.G.position.y = -s.high * (1 - ease(s.k)); s.G.visible = s.k > 0; moved = true; if (Math.random() < dt * 14) { const [x, z] = spot(F.rings[s.i].rect, s.c.side, R(s.c.a, s.c.b), 0.4); dust(x, z, want ? 1 : 4); } }
    if ((this.check = (this.check || 0) - dt) < 0) { this.check = 1.5; this.settle(sim, this.g.city.home); }
    const t = F.rise / RISE; for (const l of this.lots) { if (l.gone ? l.k > 0 : l.k < 1 && t > l.at) { l.k = l.gone ? Math.max(0, l.k - dt / 2) : Math.min(1, l.k + dt / 3.5); moved = true; if (l.x !== undefined && Math.random() < dt * 8) dust(l.x + R(-7, 7), l.z + R(-7, 7), 1); } l.G.position.y = -l.high * (1 - ease(l.k)); l.G.visible = l.k > 0; }
    if (this.lots.some((l) => l.gone && l.k <= 0)) this.lots = this.lots.filter((l) => { if (!l.gone || l.k > 0) return true; this.root.remove(l.G); l.G.traverse((o) => o.geometry?.dispose()); return false; });
    if (moved && (this.tick = (this.tick || 0) + 1) % 3 === 0 || this.moved && !moved) this.g.shadows(); this.moved = moved;
  }
  // light for Ultra: more at night
  glow(put, sim, night) { if (!this.stage) return; const k = 0.15 + night * 1.5, { hx, hz } = sim; for (const l of this.lamps) { const [x, y, z, p, r, ...c] = l.at; put(hx + x, y, hz + z, p * (l.fire ? 0.6 + 0.6 * night + 0.2 * Math.random() : k), r, ...c); } for (const s of this.sec) if (s.c.lamp && s.k > 0.9) { const [x, y, z, p, r, ...c] = s.c.lamp; put(hx + x, y, hz + z, p * k, r, ...c); } this.lit.color.setScalar(0.5 + 1.9 * night); }
}
