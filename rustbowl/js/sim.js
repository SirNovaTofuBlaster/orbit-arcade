// Crash physics. No drawing here: it steps the world and reports what happened as events.
// The host runs the real one. Friends run a "ghost" copy between updates, so their own car answers
// at once: a ghost moves and bounces cars but never decides damage, power-ups or wrecks.
export const R = 40;                 // arena half-width (an octagon)
export const HL = 2.15, HW = 1.02;   // half a car
export const FACES = Array.from({ length: 8 }, (_, i) => [Math.sin(i * Math.PI / 4), Math.cos(i * Math.PI / 4)]);
export const MOUNDS = [[0, 0, 9, 1.9], [21, -17, 6.5, 1.5], [-19, 20, 6.5, 1.5], [-22, -16, 5.5, 1.2], [18, 21, 5.5, 1.2]];
export const ground = (x, z) => { let h = 0; for (const [mx, mz, r, a] of MOUNDS) { const d = Math.hypot(x - mx, z - mz) / r; if (d < 1) { const k = 1 - d * d; h += a * k * k; } } return h; };
export const STEP = 1 / 120;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const POWERS = {
  repair: { name: 'Welder', text: 'Patches up 35% of your car' }, nitro: { name: 'Nitro', text: '3 seconds of huge speed' },
  steel: { name: 'Steel skin', text: 'Take almost no damage for 6 seconds' }, ram: { name: 'Battering ram', text: 'Your next big hit does triple damage' },
  shock: { name: 'Shockwave', text: 'Throws every nearby car into the air' }, mine: { name: 'Mine', text: 'Drop it behind you' },
};
// levels 0-3 of each upgrade become plain numbers the physics uses
export function build(u = {}) {
  const l = (k) => u[k] || 0;
  const mass = 1 + 0.05 * l('ram') + 0.06 * l('sides') + 0.05 * l('rear') + 0.05 * l('cage');
  return {
    mass, power: (15 + 3.4 * l('engine')) / Math.sqrt(mass), top: 21 + 2.2 * l('engine') - 1.2 * (mass - 1) * 10 * 0.35, grip: 5.2 + 1.3 * l('tyres'), turn: 2.5 + 0.17 * l('steering'),
    ram: 1 + 0.22 * l('ram'), front: 1 - 0.13 * l('ram'), side: 1 - 0.16 * l('sides'), rear: 1 - 0.16 * l('rear'), all: 1 - 0.07 * l('cage'), blast: 1 - 0.22 * l('tank'), nitro: 1 + 0.35 * l('bottle'), weld: 0.35 * l('welder'),
  };
}

export class Sim {
  constructor({ cars, time = 180, ghost = false, wait = 0 }) {
    this.ghost = ghost; this.acc = 0; this.half = 0; this.itemRev = 0; this.t = -wait; this.left = time; this.events = []; this.props = []; this.pickups = []; this.mines = []; this.nextDrop = 2;
    this.cars = cars.map((c, i) => {
      const a = i / cars.length * Math.PI * 2 + 0.2, r = R * 0.76;
      return { id: i, bot: true, up: {}, skill: 1, ...c, b: build(c.up), x: Math.sin(a) * r, z: Math.cos(a) * r, y: 0, a: a + Math.PI, vx: 0, vy: 0, vz: 0, w: 0, pitch: 0, roll: 0, vp: 0, vr: 0, air: false, stun: 0, hull: 100, zone: { f: 100, b: 100, l: 100, r: 100 }, out: false, score: 0, wrecks: 0, in: { t: 0, s: 0, hb: false }, item: null, fx: {}, mind: { until: 0, back: 0, seed: rnd(10) }, last: null, flip: 0 };
    });
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.35, r = i % 2 ? 27 : 16; this.prop('barrel', Math.sin(a) * r, Math.cos(a) * r); }
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8, x = Math.sin(a) * (R * 1.02), z = Math.cos(a) * (R * 1.02); for (const [dx, dz] of [[0, 0], [1.4, 0], [0, 1.4], [-1.4, 0], [0, -1.4]]) for (let h = 0; h < 3; h++) if (FACES.every((f) => f[0] * (x + dx) + f[1] * (z + dz) < R - 0.4)) this.prop('tyre', x + dx, z + dz, h * 0.42); }
    for (const [x, z] of [[9, 24], [-26, 3], [26, 1], [-6, -27]]) for (const [dx, dz] of [[0, 0], [1.3, 0.2], [0.5, 1.2]]) for (let h = 0; h < 3; h++) this.prop('tyre', x + dx, z + dz, h * 0.42);
  }
  prop(kind, x, z, up = 0) { this.props.push({ kind, x, z, y: ground(x, z) + up, vx: 0, vy: 0, vz: 0, r: kind === 'barrel' ? 0.5 : 0.62, rx: 0, rz: 0, wx: 0, wz: 0, live: true, still: true }); }
  say(type, o) { if (!this.ghost) this.events.push({ type, ...o }); }

  step(dt) {
    this.t += dt; if (this.t > 0) this.left = Math.max(0, this.left - dt);
    for (const c of this.cars) { if (!this.ghost) { c.pvx = c.vx; c.pvz = c.vz; if (!c.out && c.bot) this.think(c, dt); } this.drive(c, dt); }
    for (let i = 0; i < this.cars.length; i++) for (let j = i + 1; j < this.cars.length; j++) this.crash(this.cars[i], this.cars[j]);
    for (const c of this.cars) { this.walls(c); if (!this.ghost) this.hitProps(c); }
    this.moveProps(dt); if (!this.ghost) this.items();
  }

  // ---------- driving ----------
  drive(c, dt) {
    const b = c.b, s = Math.sin(c.a), k = Math.cos(c.a); let f = c.vx * s + c.vz * k, l = c.vx * k - c.vz * s;
    for (const n of Object.keys(c.fx)) { c.fx[n] -= dt; if (c.fx[n] <= 0) delete c.fx[n]; }
    c.stun = Math.max(0, c.stun - dt); if (b.weld && !c.out && c.hull < 100) c.hull = Math.min(100, c.hull + b.weld * dt);
    const g = ground(c.x, c.z);
    if (!c.air) {
      const upright = !c.flip, live = !c.out && upright && this.t > 0, z = c.zone;
      const weak = 0.62 + 0.38 * Math.min(1, z.f / 45), nitro = c.fx.nitro ? 1.7 : 1, top = b.top * weak * (c.fx.nitro ? 1.45 : 1), t = live ? c.in.t : 0;
      if (t > 0) f += b.power * weak * nitro * t * Math.max(0, 1 - f / top) * dt * (f < 0 ? 2.2 : 1); else if (t < 0) f += (f > 0 ? 26 : b.power * 0.85 * Math.max(0, 1 + f / (top * 0.6))) * t * dt;
      f *= Math.exp(-(c.flip ? 1.6 : c.out ? 1.5 : t ? 0.12 : 0.55) * dt);
      const grip = (c.out ? 1.6 : c.in.hb && live ? 1.1 : b.grip * (0.55 + 0.45 * Math.min(z.l, z.r) / 100)) * (1 - 0.75 * Math.min(1, c.stun * 1.6)); l *= Math.exp(-grip * dt);
      const pull = live ? ((z.l < 25 ? 0.16 : 0) - (z.r < 25 ? 0.16 : 0)) : 0;
      const want = live ? (-c.in.s + pull) * b.turn * clamp(f / 7, -1, 1) * (c.in.hb ? 1.45 : 1) * (1 - 0.25 * clamp(Math.abs(f) / 30, 0, 1)) : 0;
      c.w += (want - c.w) * Math.min(1, (c.out ? 2 : c.stun > 0 ? 1.4 : 9) * dt);
      c.vx = f * s + l * k; c.vz = f * k - l * s; c.slip = Math.abs(l); c.f = f;
      const rise = (ground(c.x + c.vx * dt, c.z + c.vz * dt) - g) / dt; // follow the dirt; leave it when it drops away
      if (c.vy > rise + 1.4) c.air = true; else { c.y = g; c.vy = rise; }
    }
    if (c.air) { c.vy -= 21 * dt; c.y += c.vy * dt; if (c.y <= g && c.vy < 6) this.land(c, g); }
    c.x += c.vx * dt; c.z += c.vz * dt; c.a = wrap(c.a + c.w * dt);
    if (c.air) { c.pitch += c.vp * dt; c.roll += c.vr * dt; } else {
      const rest = c.flip ? Math.PI : 0, turn = c.flip ? 0 : clamp(c.w * (c.f || 0) * 0.006, -0.16, 0.16), squat = c.flip || c.out ? 0 : -c.in.t * 0.028;
      c.vr += ((rest + turn - c.roll) * 90 - c.vr * 9) * dt; c.vp += ((squat - c.pitch) * 90 - c.vp * 9) * dt; c.roll += c.vr * dt; c.pitch += c.vp * dt;
      if (c.flip) { c.flip -= dt; if (c.flip <= 0 && !c.out) { c.flip = 0; c.vy = 7; c.air = true; c.y += 0.05; c.vr = (c.roll > 0 ? -1 : 1) * Math.PI / 0.7; c.vp = 0; c.righting = true; } else if (c.out) c.flip = 1; }
    }
  }
  land(c, g) {
    const v = -c.vy; c.y = g; c.air = false; c.roll = wrap(c.roll); c.pitch = wrap(c.pitch);
    if (Math.abs(c.pitch) > Math.PI / 2) { c.pitch = wrap(c.pitch + Math.PI); c.roll = wrap(c.roll + Math.PI); c.a = wrap(c.a + Math.PI); }
    if (Math.abs(c.roll) > 1.5 && !c.righting) { c.flip = 1.6; if (c.roll < 0) c.roll += Math.PI * 2; this.harm(c, null, 7, 0, 0, v * 1.1, 'roof'); } else { c.flip = 0; c.righting = false; }
    c.vy = 0; c.vp *= 0.3; c.vr *= 0.3; if (v > 5) { this.say('land', { x: c.x, y: g, z: c.z, power: v, car: c.id }); c.vp += rnd(-1, 1); if (v > 9) this.harm(c, null, (v - 9) * 1.1, 0, rnd() < 0.5 ? 2 : -2, v); }
  }

  // ---------- car against car ----------
  crash(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 23 || Math.abs(a.y - b.y) > 1.15) return;
    const ax = [[Math.sin(a.a), Math.cos(a.a)], [Math.cos(a.a), -Math.sin(a.a)], [Math.sin(b.a), Math.cos(b.a)], [Math.cos(b.a), -Math.sin(b.a)]]; let pen = 9, nx = 0, nz = 0;
    for (const [x, z] of ax) {
      const ra = HL * Math.abs(x * ax[0][0] + z * ax[0][1]) + HW * Math.abs(x * ax[1][0] + z * ax[1][1]), rb = HL * Math.abs(x * ax[2][0] + z * ax[2][1]) + HW * Math.abs(x * ax[3][0] + z * ax[3][1]);
      const d = dx * x + dz * z, o = ra + rb - Math.abs(d); if (o <= 0) return; if (o < pen) { pen = o; const s = d < 0 ? -1 : 1; nx = x * s; nz = z * s; }
    }
    let px = 0, pz = 0, n = 0; const add = (p, q) => { for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const s = Math.sin(p.a), k = Math.cos(p.a), x = p.x + s * HL * i + k * HW * j, z = p.z + k * HL * i - s * HW * j, rx = x - q.x, rz = z - q.z; if (Math.abs(rx * Math.sin(q.a) + rz * Math.cos(q.a)) < HL + 0.06 && Math.abs(rx * Math.cos(q.a) - rz * Math.sin(q.a)) < HW + 0.06) { px += x; pz += z; n++; } } };
    add(a, b); add(b, a); if (n) { px /= n; pz /= n; } else { px = (a.x + b.x) / 2; pz = (a.z + b.z) / 2; }
    const ma = a.b.mass * (a.out ? 0.8 : 1), mb = b.b.mass * (b.out ? 0.8 : 1), ia = ma * 1.9, ib = mb * 1.9, sh = pen * 0.85 / (ma + mb); a.x -= nx * sh * mb; a.z -= nz * sh * mb; b.x += nx * sh * ma; b.z += nz * sh * ma;
    const ra = [px - a.x, pz - a.z], rb = [px - b.x, pz - b.z], ca = ra[1] * nx - ra[0] * nz, cb = rb[1] * nx - rb[0] * nz; // yaw arm: torque about +y is r.z*F.x - r.x*F.z
    const vax = a.vx + a.w * ra[1], vaz = a.vz - a.w * ra[0], vbx = b.vx + b.w * rb[1], vbz = b.vz - b.w * rb[0], vn = (vax - vbx) * nx + (vaz - vbz) * nz; if (vn <= 0) return;
    const J = 1.28 * vn / (1 / ma + 1 / mb + ca * ca / ia + cb * cb / ib);
    const tx = -nz, tz = nx, vt = (vax - vbx) * tx + (vaz - vbz) * tz, ta = ra[1] * tx - ra[0] * tz, tb = rb[1] * tx - rb[0] * tz, Jt = clamp(vt / (1 / ma + 1 / mb + ta * ta / ia + tb * tb / ib), -J * 0.3, J * 0.3);
    a.vx -= (J * nx + Jt * tx) / ma; a.vz -= (J * nz + Jt * tz) / ma; a.w -= (J * ca + Jt * ta) / ia; b.vx += (J * nx + Jt * tx) / mb; b.vz += (J * nz + Jt * tz) / mb; b.w += (J * cb + Jt * tb) / ib;
    a.w = clamp(a.w, -9, 9); b.w = clamp(b.w, -9, 9);
    if (vn < 2.6) return;
    if (this.ghost) { const q = Math.min(1, vn / 22); for (const c of [a, b]) c.stun = Math.max(c.stun, 0.15 + q * 0.75); return; }
    const aim = Math.max(0, a.pvx * nx + a.pvz * nz), bim = Math.max(0, -(b.pvx * nx + b.pvz * nz)), sum = aim + bim + 0.01, base = (vn - 2.2) ** 1.25 * 0.44;
    const kick = Math.min(1, vn / 22);
    for (const [c, o, sx, sz, mine] of [[a, b, -nx, -nz, aim / sum], [b, a, nx, nz, bim / sum]]) {
      c.stun = Math.max(c.stun, 0.15 + kick * 0.75); const f = sx * Math.sin(c.a) + sz * Math.cos(c.a), l = sx * Math.cos(c.a) - sz * Math.sin(c.a); c.vp += f * kick * 3.2; c.vr -= l * kick * 6.5;
      if (vn > 11 && !c.air) { c.vy = Math.max(c.vy, kick * 5.2 * (1 - mine * 0.5)); c.air = true; c.y += 0.03; if (Math.abs(l) > 0.7 && vn > 20 && rnd() < 0.35) { c.vr = -Math.sign(l) * 5.4; c.vy = 7; } }
      const boost = o.fx.ram && vn > 6 ? 3 : 1, ram = this.zoneAt(o, px, pz) === 'f' ? o.b.ram : 1;
      this.harm(c, o, base * (1.25 - 0.95 * mine) * ram * boost * (o.b.mass / c.b.mass), px, pz, vn * (boost > 1 ? 1.4 : 1), 'at', [sx, sz]);
    }
    if (vn > 6) { delete a.fx.ram; delete b.fx.ram; }
    this.say('crash', { x: px, y: (a.y + b.y) / 2 + 0.6, z: pz, nx, nz, power: vn, a: a.id, b: b.id });
  }
  zoneAt(c, px, pz) { const s = Math.sin(c.a), k = Math.cos(c.a), dx = px - c.x, dz = pz - c.z, f = dx * s + dz * k, l = dx * k - dz * s; return Math.abs(f) / HL > Math.abs(l) / HW ? (f > 0 ? 'f' : 'b') : l > 0 ? 'l' : 'r'; }

  // where: 'at' = world point; otherwise a point on the car itself
  harm(c, by, amount, px, pz, power, where, push) {
    if (this.ghost) return;
    const s = Math.sin(c.a), k = Math.cos(c.a); let lx, lz, dx, dz;
    if (where === 'at') { const x = px - c.x, z = pz - c.z; lx = clamp(x * k - z * s, -HW, HW); lz = clamp(x * s + z * k, -HL, HL); dx = push[0] * k - push[1] * s; dz = push[0] * s + push[1] * k; } else { lx = px; lz = pz; dx = 0; dz = -Math.sign(pz); }
    const zone = where === 'roof' ? null : Math.abs(lz) / HL > Math.abs(lx) / HW ? (lz > 0 ? 'f' : 'b') : lx > 0 ? 'l' : 'r';
    let d = amount * c.b.all * (zone === 'f' ? c.b.front : zone === 'b' ? c.b.rear : zone ? c.b.side : 1) * (c.fx.steel ? 0.12 : 1);
    this.say('dent', { car: c.id, lx, lz, dx, dz, power: power * (c.fx.steel ? 0.25 : 1), zone, roof: where === 'roof' });
    if (c.out) return; const had = zone ? c.zone[zone] : 50; if (zone) c.zone[zone] = Math.max(0, had - d * 1.7);
    d *= zone ? (had > 0 ? 0.62 : 1.15) : 1; d = Math.min(d, c.hull); c.hull -= d; if (by) { c.last = by.id; by.score += Math.round(d * 10); if (d > 5) this.say('points', { car: by.id, n: Math.round(d * 10) }); }
    if (c.hull <= 0) this.wreck(c, by);
  }
  wreck(c, by) {
    c.out = true; c.hull = 0; c.place = this.cars.filter((o) => !o.out).length + 1; c.outAt = this.t; c.item = null; const k = by || this.cars[c.last]; if (k && k !== c) { k.score += 500; k.wrecks++; }
    this.say('wreck', { car: c.id, by: k ? k.id : null, x: c.x, y: c.y, z: c.z }); this.boom(c.x, c.z, 7, 8 * c.b.blast, 14 * c.b.blast, c, k); c.vy = 8.5; c.air = true; c.y += 0.05; c.vr = rnd(-7, 7); c.vp = rnd(-3, 3); c.w += rnd(-3, 3);
  }
  boom(x, z, r, force, dmg, skip, by) {
    this.say('boom', { x, y: ground(x, z), z, r });
    for (const c of this.cars) { if (c === skip) continue; const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz) || 1; if (d > r + 1.5) continue; const k = 1 - d / (r + 2.5); c.vx += dx / d * force * k * 1.3; c.vz += dz / d * force * k * 1.3; c.vy = Math.max(c.vy, force * k * 1.25); c.air = true; c.y += 0.05; c.vr += rnd(-5, 5) * k; c.vp += rnd(-2, 2) * k; c.w += rnd(-3, 3) * k; c.stun = 0.7; this.harm(c, by, dmg * k * c.b.blast, x, z, 12 * k, 'at', [dx / d, dz / d]); }
    for (const p of this.props) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; if (!p.live || d > r + 2) continue; const k = 1 - d / (r + 3); p.vx += dx / d * force * k * 2; p.vz += dz / d * force * k * 2; p.vy += force * k * 1.5; p.wx = rnd(-9, 9); p.wz = rnd(-9, 9); p.still = false; if (p.kind === 'barrel' && d < r * 0.7 && !p.fuse) p.fuse = 0.18; }
  }
  walls(c) {
    if (c.y > 4) return; const s = Math.sin(c.a), k = Math.cos(c.a);
    for (const [nx, nz] of FACES) {
      if (c.x * nx + c.z * nz < R - 2.5) continue; let far = -9, px = 0, pz = 0, m = 0;
      for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = c.x + s * HL * i + k * HW * j, z = c.z + k * HL * i - s * HW * j, d = x * nx + z * nz - R; if (d > far + 0.08) { far = d; px = x; pz = z; m = 1; } else if (d > far - 0.08) { px += x; pz += z; m++; } }
      if (far <= 0) continue; px /= m; pz /= m; c.x -= nx * far; c.z -= nz * far; const rx = px - c.x, rz = pz - c.z, vx = c.vx + c.w * rz, vz = c.vz - c.w * rx, vn = vx * nx + vz * nz; if (vn <= 0) continue;
      const arm = rz * nx - rx * nz, M = c.b.mass, I = M * 1.9, J = 1.3 * vn / (1 / M + arm * arm / I), tx = -nz, tz = nx, vt = vx * tx + vz * tz, Jt = clamp(vt * M * 0.3, -J * 0.2, J * 0.2);
      c.vx -= (J * nx + Jt * tx) / M; c.vz -= (J * nz + Jt * tz) / M; c.w = clamp(c.w - J * arm / I, -7, 7);
      if (vn > 7) { c.stun = 0.25; this.harm(c, null, (vn - 6) * 0.8, px, pz, vn * 0.8, 'at', [-nx, -nz]); this.say('crash', { x: px, y: c.y + 0.6, z: pz, nx, nz, power: vn * 0.8, a: c.id }); }
    }
  }
  hitProps(c) {
    const s = Math.sin(c.a), k = Math.cos(c.a);
    for (const p of this.props) {
      if (!p.live || Math.abs(p.y - c.y) > 1.5) continue; const dx = p.x - c.x, dz = p.z - c.z; if (dx * dx + dz * dz > 9) continue;
      const f = dx * s + dz * k, l = dx * k - dz * s, cf = clamp(f, -HL, HL), cl = clamp(l, -HW, HW), ex = f - cf, ey = l - cl, d = Math.hypot(ex, ey); if (d > p.r) continue;
      const nf = d ? ex / d : Math.sign(f) || 1, nl = d ? ey / d : 0, nx = nf * s + nl * k, nz = nf * k - nl * s, vn = (c.vx - p.vx) * nx + (c.vz - p.vz) * nz; p.x += nx * (p.r - d); p.z += nz * (p.r - d); if (vn <= 0) continue; p.still = false;
      p.vx += nx * vn * 1.35; p.vz += nz * vn * 1.35; c.vx -= nx * vn * 0.05; c.vz -= nz * vn * 0.05; if (vn > 5) { p.vy += vn * rnd(0.2, 0.5); p.wx = rnd(-8, 8); p.wz = rnd(-8, 8); }
      if (p.kind === 'barrel' && vn > 7 && !p.fuse) { p.fuse = 0.05; p.by = c; }
    }
  }
  moveProps(dt) {
    for (const p of this.props) {
      if (!p.live) continue; if (p.fuse && !this.ghost) { p.fuse -= dt; if (p.fuse <= 0) { p.live = false; this.boom(p.x, p.z, 7.5, 9, 17, null, p.by); continue; } } if (p.still) continue;
      p.vy -= 21 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.rz += p.wz * dt; const g = ground(p.x, p.z);
      if (p.y <= g) { p.y = g; p.vy = p.vy < -3 ? -p.vy * 0.4 : 0; const e = Math.exp(-2.6 * dt); p.vx *= e; p.vz *= e; p.wx *= Math.exp(-6 * dt); p.wz *= Math.exp(-6 * dt); if (!p.vy) { p.rx += (Math.round(p.rx / Math.PI) * Math.PI - p.rx) * Math.min(1, 9 * dt); p.rz += (Math.round(p.rz / Math.PI) * Math.PI - p.rz) * Math.min(1, 9 * dt); } if (Math.hypot(p.vx, p.vz) < 0.1 && !p.vy) { p.vx = p.vz = 0; if (Math.abs(p.wx) + Math.abs(p.wz) < 0.05) p.still = true; } }
      for (const [nx, nz] of FACES) { const d = p.x * nx + p.z * nz - R + p.r; if (d > 0 && p.y < 2.5) { p.x -= nx * d; p.z -= nz * d; const v = p.vx * nx + p.vz * nz; if (v > 0) { p.vx -= 1.5 * v * nx; p.vz -= 1.5 * v * nz; } } }
    }
  }

  // ---------- power-ups ----------
  items() {
    if (this.t > this.nextDrop && this.pickups.length < 6) { this.nextDrop = this.t + 4.5; const a = rnd(Math.PI * 2), r = rnd(8, R * 0.8), kinds = Object.keys(POWERS), x = Math.sin(a) * r, z = Math.cos(a) * r; this.itemRev++; this.pickups.push({ kind: kinds[Math.floor(rnd(kinds.length))], x, z, born: this.t }); }
    for (const c of this.cars) { if (c.out) continue; for (const p of this.pickups) if (!p.gone && Math.hypot(p.x - c.x, p.z - c.z) < 2.4 && c.y < ground(p.x, p.z) + 1.5 && !c.item) { p.gone = true; this.itemRev++; c.item = p.kind; this.say('pick', { car: c.id, kind: p.kind, x: p.x, z: p.z }); } for (const m of this.mines) if (!m.gone && this.t > m.arm && Math.hypot(m.x - c.x, m.z - c.z) < 1.9 && c.y < 1.2 + ground(m.x, m.z)) { m.gone = true; this.itemRev++; this.boom(m.x, m.z, 5.5, 11, 24, null, this.cars[m.by]); } }
    this.pickups = this.pickups.filter((p) => !p.gone); this.mines = this.mines.filter((p) => !p.gone);
  }
  use(c) {
    const k = c.item; if (!k || c.out) return; c.item = null; this.say('use', { car: c.id, kind: k, x: c.x, z: c.z });
    if (k === 'repair') { c.hull = Math.min(100, c.hull + 35); for (const z in c.zone) c.zone[z] = Math.min(100, c.zone[z] + 45); } else if (k === 'nitro') c.fx.nitro = 3 * c.b.nitro; else if (k === 'steel') c.fx.steel = 6; else if (k === 'ram') c.fx.ram = 8;
    else if (k === 'mine') this.itemRev++, this.mines.push({ x: c.x - Math.sin(c.a) * 3.4, z: c.z - Math.cos(c.a) * 3.4, by: c.id, arm: this.t + 0.8 });
    else for (const o of this.cars) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (o === c || d > 11) continue; const f = 1 - d / 14; o.vx += dx / d * 15 * f; o.vz += dz / d * 15 * f; o.vy = 7 * f; o.air = true; o.y += 0.05; o.vr = rnd(-4, 4); o.w += rnd(-5, 5); o.stun = 0.9; this.harm(o, c, 8 * f, o.x - dx / d, o.z - dz / d, 9 * f, 'at', [dx / d, dz / d]); }
  }

  // ---------- computer drivers: pick someone, line up their side, hit them flat out ----------
  think(c, dt) {
    const m = c.mind, k = c.skill, foes = this.cars.filter((o) => o !== c && !o.out); if (!foes.length) { c.in = { t: 0, s: 0, hb: false }; return; }
    if (this.t > m.until || !m.foe || m.foe.out) { m.until = this.t + rnd(3, 7); const val = (o) => Math.hypot(o.x - c.x, o.z - c.z) * rnd(0.7, 1.3) + o.hull * 0.12 - (o.id === c.last ? 9 : 0); m.foe = foes.reduce((p, o) => (val(o) < val(p) ? o : p)); }
    let o = m.foe, d = Math.hypot(o.x - c.x, o.z - c.z), lead = clamp(d / 22, 0, 0.9) * [0, 0.7, 1][k], tx = o.x + o.vx * lead, tz = o.z + o.vz * lead;
    if (d > 9) { const side = Math.sign((c.x - o.x) * Math.cos(o.a) - (c.z - o.z) * Math.sin(o.a)) || 1; tx += Math.cos(o.a) * side * Math.min(5, d * 0.25); tz -= Math.sin(o.a) * side * Math.min(5, d * 0.25); }
    if (!c.item) for (const p of this.pickups) if (Math.hypot(p.x - c.x, p.z - c.z) < 11) { tx = p.x; tz = p.z; d = 20; break; }
    // circling each other gets nowhere: peel off across the arena, then come back at full speed
    const off = Math.abs(wrap(Math.atan2(o.x - c.x, o.z - c.z) - c.a)); m.ring = d < 9 && off > 0.7 ? (m.ring || 0) + dt : Math.max(0, (m.ring || 0) - dt);
    if (m.ring > 0.8 && this.t > (m.away || 0)) { m.ring = 0; m.away = this.t + rnd(1.3, 2.6); const g = c.a + rnd(-0.9, 0.9); m.px = clamp(c.x + Math.sin(g) * 30, -26, 26); m.pz = clamp(c.z + Math.cos(g) * 30, -26, 26); }
    if (this.t < (m.away || 0)) { tx = m.px; tz = m.pz; d = 20; if (Math.hypot(tx - c.x, tz - c.z) < 5) m.away = 0; }
    const sp = Math.hypot(c.vx, c.vz), ahead = R - Math.max(...FACES.map(([x, z]) => (c.x + c.vx * 0.55) * x + (c.z + c.vz * 0.55) * z)); if (ahead < 1.5 && d > 7) { tx = 0; tz = 0; }
    const e = wrap(Math.atan2(tx - c.x, tz - c.z) - c.a);
    if (sp < 1.6 && !c.air) m.stuck = (m.stuck || 0) + dt; else m.stuck = 0; if (m.stuck > 0.55) { m.back = this.t + rnd(0.7, 1.5); m.stuck = 0; m.dir = rnd() < 0.5 ? -1 : 1; }
    if (this.t < m.back) { c.in = { t: -1, s: clamp(Math.abs(e) > 0.3 ? Math.sign(e) : m.dir, -1, 1), hb: false }; return; }
    c.in = { t: (Math.abs(e) > 2.2 ? 0.55 : 1) * [0.74, 0.92, 1][k], s: clamp(-e * [1.3, 2, 2.4][k], -1, 1), hb: Math.abs(e) > 1.5 && sp > 11 };
    if (c.item && rnd() < dt * [0.3, 0.8, 1.6][k]) { const i = c.item; if (i === 'repair' ? c.hull < 65 : i === 'shock' ? d < 8 : i === 'nitro' || i === 'ram' ? Math.abs(e) < 0.3 : true) this.use(c); }
  }
  // fixed small steps keep fast crashes solid; every second one is an "input tick" (60 a second)
  advance(dt, onTick) { this.acc += Math.min(dt, 0.25); while (this.acc >= STEP) { this.acc -= STEP; if (this.half ^= 1) onTick?.(); this.step(STEP); } }
}
