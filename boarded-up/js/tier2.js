// The second tier of guns. None of them fires an ordinary bullet: each has its own way of killing, worked out here.
// dmg: flat damage. share: the part of a zombie's full health that goes with it, so they still bite on wave 80.
// per: damage a second for the shop, measured half way between one target and a crowd.
import { hyp } from './hyp.js';
const TAU = Math.PI * 2, rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), pick = (a) => a[Math.floor(Math.random() * a.length)], LIMBS = ['armL', 'armR', 'legL', 'legR'];
export const GUNS2 = {
  crossbow: { name: 'Crossbow', cost: 56000, per: 15000, dmg: 7300, share: 0.048, rate: 1.9, range: 21, fly: 34 },
  nailer: { name: 'Nail gun', cost: 62000, per: 17300, dmg: 1000, share: 0.0049, rate: 13, range: 17 },
  harpoon: { name: 'Harpoon gun', cost: 69000, per: 19600, dmg: 12000, share: 0.073, rate: 1.4, range: 22, fly: 32 },
  sawgun: { name: 'Saw launcher', cost: 77000, per: 23000, dmg: 6100, share: 0.032, rate: 1.3, range: 19, fly: 22, hops: 9 },
  melter: { name: 'Acid sprayer', cost: 86000, per: 26500, dmg: 1600, share: 0.0047, rate: 9, range: 13, arc: 0.24 },
  bow: { name: 'Explosive bow', cost: 96000, per: 29500, dmg: 5700, share: 0.028, rate: 1.3, range: 22, R: 2.1 },
  freezer: { name: 'Freeze cannon', cost: 108000, per: 35200, dmg: 1700, share: 0.008, rate: 8, range: 13, arc: 0.36 },
  firework: { name: 'Firework launcher', cost: 121000, per: 40000, dmg: 19000, share: 0.085, rate: 1.1, range: 23, R: 1.9 },
  sonic: { name: 'Sonic cannon', cost: 136000, per: 45400, dmg: 15000, share: 0.065, rate: 1.3, range: 18, arc: 0.52, fly: 24 },
  bees: { name: 'Bee launcher', cost: 153000, per: 50800, dmg: 3200, share: 0.013, rate: 0.6, range: 20 },
  scrap: { name: 'Scrap magnet', cost: 172000, per: 58900, dmg: 8300, share: 0.033, rate: 1.05, range: 15, fly: 26 },
  cutter: { name: 'Laser cutter', cost: 194000, per: 70100, dmg: 5000, share: 0.017, rate: 12, range: 24 },
  gravity: { name: 'Gravity hammer', cost: 220000, per: 80300, dmg: 57000, share: 0.2, rate: 0.6, range: 20, R: 4.4 },
  soul: { name: 'Soul cannon', cost: 250000, per: 92000, dmg: 65000, share: 0.21, rate: 0.85, range: 24, fly: 17 },
};
// the big ones don't go down to a share of their health so easily
export const soft = (q) => (q.kind === 'goliath' ? 0.05 : q.K.tough ? 0.35 : 1);
const near = (s, x, z, r) => s.zombies.filter((e) => !e.dead && hyp(e.x - x, e.z - z) < r);
// everyone along a line, nearest first
const along = (s, m, x0, z0, ux, uz, far, wide, sight = true) => { const l = []; for (const e of s.zombies) { if (e.dead) continue; const ex = e.x - x0, ez = e.z - z0, t = ex * ux + ez * uz; if (t > 0.2 && t < far && Math.abs(ex * uz - ez * ux) < 0.27 * e.size + wide && (!sight || s.clear(m, e))) l.push([t, e]); } return l.sort((a, b) => a[0] - b[0]); };
const cone = (s, m, x0, z0, want, far, arc, sight = true) => { const l = []; for (const e of s.zombies) { if (e.dead) continue; const ex = e.x - x0, ez = e.z - z0, d = hyp(ex, ez); if (d < far && (d < 1 || Math.abs(Math.atan2(Math.sin(Math.atan2(ex, ez) - want), Math.cos(Math.atan2(ex, ez) - want))) < arc) && (!sight || s.clear(m, e))) l.push([d, e]); } return l.sort((a, b) => a[0] - b[0]); };

// s: the game, m: who, q: at what. k: damage multiplier. h: which hand
export function shootTwo(s, m, key, q, { g, want, d, far, k, x0, z0, h }) {
  const ux = Math.sin(want), uz = Math.cos(want), hit = (e, f = 1, o = {}) => s.hurt(e, (g.dmg + e.max * g.share * soft(e)) * k * f, { by: m, ...o }), rel = (x, z) => [x - s.hx, z - s.hz], say = (o) => s.say('shot', { m, gun: key, d, h, ...o });
  ({
    crossbow() { // a heavy bolt goes through four and leaves each one nailed to the ground
      const l = along(s, m, x0, z0, ux, uz, far, 0.12).slice(0, 4); say({ ends: [[ux, uz, l.length > 3 ? l[3][0] : far]] }); for (const [t, e] of l) s.soon(t / g.fly, () => { if (e.dead) return; s.say('pin', { z: e, g: 0, a: want }); hit(e, 1, { dx: ux, dz: uz, push: 0.4, rip: 2.5 }); e.stun = Math.max(e.stun, 2.4); });
    },
    nailer() { // nails stay in, and every fifth one takes something off
      const a = want + rnd(-0.05, 0.05), X = Math.sin(a), Z = Math.cos(a), l = along(s, m, x0, z0, X, Z, far, 0).slice(0, 3); say({ ends: [[X, Z, l.length > 2 ? l[2][0] : far]] }); for (const [, e] of l) { e.nails = (e.nails || 0) + 1; if (e.nails % 2) s.say('pin', { z: e, g: 1, a }); hit(e, 1, { dx: X, dz: Z, push: 0.5, rip: 0.4 }); if (e.nails > 4 && !e.dead) { e.nails = 0; hit(e, 3, { dx: X, dz: Z, push: 2.5, part: 'torso', kind: 'blade' }); if (!e.dead && !e.K.tough) s.sever(e, pick(LIMBS), X, Z, 4, m); } }
    },
    harpoon() { // spears a whole line and carries it away
      const l = along(s, m, x0, z0, ux, uz, far, 0.28).slice(0, 7); say({ ends: [[ux, uz, Math.min(far, (l.at(-1)?.[0] || far) + 4)]] }); for (const [t, e] of l) s.soon(t / g.fly, () => { if (e.dead) return; const v = 24 / Math.max(1, e.K.size ** 2); hit(e, 1, { dx: ux, dz: uz, push: 9, part: 'torso', kind: 'blade' }); if (e.kind !== 'goliath' && e.state !== 'in') { e.vx = ux * v; e.vz = uz * v; e.stun = Math.max(e.stun, 1.6); } });
    },
    sawgun() { // jumps from one to the next, and grinds if there's no next
      const path = [rel(x0, z0)], seen = new Map(); let at = q, t = d / g.fly; for (let n = 0; n < g.hops && at; n++) { const e = at, a = path.at(-1), b = rel(e.x, e.z), l = hyp(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; if (n) t += Math.max(0.09, l / g.fly); path.push(b); seen.set(e, n); s.soon(t, () => { if (e.dead) return; s.say('saw', { z: e, dx, dz }); if (!e.K.tough && Math.random() < 0.6) s.sever(e, pick(LIMBS), dx, dz, 5, m); if (!e.dead) hit(e, 1, { dx, dz, push: 1.6, part: 'torso', kind: 'blade' }); }); let best = null, far2 = 5; for (const o of s.zombies) { if (o.dead || o === e || n - (seen.get(o) ?? -9) < 3) continue; const v = hyp(o.x - e.x, o.z - e.z) + (seen.has(o) ? 2.5 : 0); if (v < far2) { far2 = v; best = o; } } at = best || (n < 3 ? e : null); } say({ path });
    },
    melter() { // burns through armour and leaves puddles
      const l = cone(s, m, x0, z0, want, far, g.arc).slice(0, 10); say({}); for (const [, e] of l) { e.melt = s.t + 5; hit(e, 1, { dx: ux, dz: uz, push: 0.2, part: 'torso', kind: 'acid' }); } m.drip = (m.drip || 0) + 1; if (m.drip % 5 === 0) { const mine = s.acid.filter((a) => a.drip === m); if (mine.length > 7) mine[0].t = 0; s.acid.push({ x: q.x + rnd(-0.6, 0.6), z: q.z + rnd(-0.6, 0.6), r: 1.7, t: 5, by: m, k: 0.1, drip: m }); }
    },
    bow() { // three arrows with a lit fuse
      const l = near(s, q.x, q.z, 4).filter((e) => e !== q), at = [q, l.length ? pick(l) : q, l.length ? pick(l) : q], full = 0.25 + d * 0.022; say({ pts: at.map((e) => rel(e.x, e.z)), full }); at.forEach((e, i) => { const x = e.x, z = e.z; s.soon(full + i * 0.05, () => { if (!e.dead) { s.say('pin', { z: e, g: 2, a: want }); e.stun = Math.max(e.stun, 0.4); } s.soon(0.55 + i * 0.12, () => { const [X, Z] = e.dead || e.state === 'in' ? [x, z] : [e.x, e.z]; s.blast(X, Z, g.R * (m.k === 'bomber' ? 1.25 : 1), g.dmg * k, { by: m, share: g.share * k }); }); }); });
    },
    freezer() { // three or four breaths and they're ice. Ice breaks, and cuts whoever stands next to it
      const l = cone(s, m, x0, z0, want, far, g.arc).slice(0, 16); say({}); for (const [, e] of l) { const ice = e.frozen > 0; e.chill = (e.chill || 0) + 0.3; e.snag = Math.max(e.snag || 0, 0.6); hit(e, 1, { dx: ux, dz: uz, push: 0.1, part: 'torso', kind: 'zap' }); if (e.dead) { if (ice) for (const o of near(s, e.x, e.z, 1.9)) { o.chill = (o.chill || 0) + 0.5; hit(o, 2, { dx: 0, dz: 0, part: 'torso', kind: 'blade' }); } } else if (e.chill >= 1) { e.chill = 0; e.frozen = Math.max(e.frozen, e.kind === 'goliath' ? 0.4 : e.K.tough ? 1.4 : 3.2); } }
    },
    firework() { // one big bang, then a handful of stars that set everything alight
      const x = q.x, z = q.z, c = Math.floor(rnd(5)), full = 0.45 + d * 0.02, R = g.R * (m.k === 'bomber' ? 1.25 : 1); say({ pts: [rel(x, z)], full, c }); s.soon(full, () => { s.say('stars', { x, z, c }); s.blast(x, z, R, g.dmg * k, { by: m, share: g.share * k, small: true, quiet: true }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rnd(0.5), r = rnd(1.6, 3.4), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; s.soon(0.25 + rnd(0.45), () => { s.say('pop', { x: X, z: Z, c: (c + i) % 5 }); s.blast(X, Z, R * 0.75, g.dmg * k * 0.4, { by: m, share: g.share * k * 0.4, small: true, quiet: true }); for (const e of near(s, X, Z, 1.3)) if (e.kind !== 'ember') { e.burn = Math.max(e.burn, 2.5); e.burner = m; } }); } });
    },
    sonic() { // goes through walls, throws them back and bursts heads
      say({}); for (const [l, e] of cone(s, m, x0, z0, want, far, g.arc, false)) s.soon(l / g.fly, () => { if (e.dead) return; const dx = (e.x - x0) / (l || 1), dz = (e.z - z0) / (l || 1); if (e.hp < e.max * 0.35 && !e.K.tough && !e.lost.head && Math.random() < 0.5) s.sever(e, 'head', dx, dz, 6, m); if (e.dead) return; hit(e, 1, { dx, dz, push: e.state === 'in' ? 2 : 8, part: 'torso', kind: 'bang' }); e.stun = Math.max(e.stun, 0.9); });
    },
    bees() { const x = q.x, z = q.z, full = 0.35 + d * 0.03; say({ pts: [rel(x, z)], full }); s.soon(full, () => { const mine = s.swarms.filter((b) => b.by === m); if (mine.length > 3) mine[0].t = 0; s.swarms.push({ x, z, t: 8, by: m, hit: (e, f) => hit(e, f, { part: 'torso', kind: 'sting' }), next: 0 }); }); },
    scrap() { // a faceful of junk, and then the magnet calls it all home through their backs
      const ends = []; for (let i = 0; i < 15; i++) { const a = want + (i / 14 - 0.5) * 0.62 + rnd(-0.02, 0.02), X = Math.sin(a), Z = Math.cos(a), l = along(s, m, x0, z0, X, Z, far, 0.05).slice(0, 3); ends.push([X, Z, far * rnd(0.85, 1)]); for (const [t, e] of l) { s.soon(t / g.fly, () => { if (!e.dead) hit(e, 0.5, { dx: X, dz: Z, push: 0.7, rip: 1.6 }); }); s.soon(0.75 + (far - t) / g.fly * 0.8, () => { if (!e.dead) hit(e, 0.6, { dx: -X, dz: -Z, push: 0.8, rip: 2.4, kind: 'blade' }); }); } } say({ ends });
    },
    cutter() { // stays on, swings from side to side and gets hotter
      m.heat = m.aim === m.hotOn ? Math.min(2, (m.heat || 1) + 0.05) : Math.max(1, (m.heat || 1) - 0.15); m.hotOn = m.aim; const a = want + Math.sin(s.t * 6) * 0.13, X = Math.sin(a), Z = Math.cos(a), l = along(s, m, x0, z0, X, Z, far, 0.16); say({ ends: [[X, Z, far]], w: m.heat }); for (const [, e] of l) { if (!e.K.tough && Math.random() < 0.05) s.sever(e, pick(LIMBS), X, Z, 1, m); if (!e.dead) hit(e, m.heat, { dx: X, dz: Z, push: 0.1, part: 'torso', kind: 'blade' }); }
    },
    gravity() { // up they go, and down
      const x = q.x, z = q.z, full = 0.25 + d * 0.012; say({ pts: [rel(x, z)], full }); s.soon(full, () => { s.say('lift', { x, z, r: g.R }); for (const e of near(s, x, z, g.R)) if (e.kind !== 'goliath' && e.state !== 'in' && e.state !== 'climb' && !(e.air > 0)) { e.float = 0.95; e.fx = x; e.fz = z; } s.soon(0.95, () => { s.say('drop', { x, z, r: g.R }); s.blast(x, z, g.R, g.dmg * k, { by: m, share: g.share * k, quiet: true }); }); });
    },
    soul() { // every kill lets another one out
      let left = 16; const send = (x, z, e, f, t0) => { if (left-- <= 0) return; const l = hyp(e.x - x, e.z - z), t = Math.max(0.12, l / g.fly); s.say('soul', { p: [...rel(x, z), ...rel(e.x, e.z)], full: t, m: t0 ? m : undefined, h }); s.soon(t, () => { const X = e.x, Z = e.z, was = e.dead; if (!was) hit(e, f, { part: 'torso', kind: 'soul', push: 0.4 }); const on = near(s, X, Z, 7).filter((o) => o !== e); for (let i = 0; i < (e.dead && !was ? 3 : t0 ? 2 : 1) && on.length; i++) send(X, Z, on.splice(Math.floor(rnd(on.length)), 1)[0], f * 0.92, false); }); }; say({}); send(x0, z0, q, 1, true);
    },
  })[key]();
}
// bees look for company
export function swarm(s, dt) {
  for (const b of s.swarms) { b.t -= dt; if ((b.look = (b.look || 0) - dt) <= 0 || !b.at || b.at.dead) { b.look = 0.5; let best = null, far = 14; for (const e of s.zombies) { if (e.dead) continue; const d = hyp(e.x - b.x, e.z - b.z) + rnd(2.5) + s.swarms.filter((o) => o !== b && o.at === e).length * 5; if (d < far) { far = d; best = e; } } b.at = best; } if (b.at) { const x = b.at.x - b.x, z = b.at.z - b.z, d = hyp(x, z) || 1, v = Math.min(d, 6.5 * dt); b.x += x / d * v; b.z += z / d * v; } if ((b.next -= dt) <= 0) { b.next = 0.25; for (const e of near(s, b.x, b.z, 2).slice(0, 12)) { b.hit(e, 1); if (!e.dead) e.stun = Math.max(e.stun, 0.12); } } } s.swarms = s.swarms.filter((b) => b.t > 0);
}
