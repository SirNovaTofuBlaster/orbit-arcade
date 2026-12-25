// The second eight survivors: what makes each one different, their skills, and when the computer uses them. sim.js calls in here;
// like the rest of the rules nothing draws, it only reports. Places are measured from the middle of the house.
import { hyp } from './hyp.js';
const W = 6.5, D = 5, TAU = Math.PI * 2, rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), pick = (a) => a[Math.floor(Math.random() * a.length)], out = (x, z) => Math.max(Math.abs(x) - W, Math.abs(z) - D);
export const HEROES = {
  scavenger: { name: 'Scavenger', hp: 125, speed: 5, armour: 0, colour: '#ffd24a', passive: ['Own kills pay 50% more', 'Wave bonus is 25% bigger for everyone'], skills: [['dash', 'Grapple', 9], ['loot', 'Supply crate', 24], ['torch', 'Headlamp', 16]] },
  k9: { name: 'K9 Handler', hp: 130, speed: 4.4, armour: 0.05, colour: '#6cc274', passive: ['His dog hunts on its own', 'The dog gets fallen friends up'], skills: [['sic', 'Attack', 15], ['bark', 'Bark', 18], ['scent', 'Track', 20]] },
  pyro: { name: 'Pyro', hp: 145, speed: 4.1, armour: 0.1, colour: '#e8493f', passive: ['Whatever he shoots catches fire', 'Burning zombies hurt him 60% less'], skills: [['firewall', 'Wall of fire', 15], ['backdraft', 'Backdraft', 12], ['ring', 'Napalm ring', 20]] },
  commander: { name: 'Commander', hp: 135, speed: 4.2, armour: 0.1, colour: '#d2b46a', passive: ['Everyone shoots 10% faster', 'Strikes cost 20% less'], skills: [['barrage', 'Artillery', 20], ['rally', 'Rally', 22], ['fallback', 'Fall back', 20]] },
  brawler: { name: 'Brawler', hp: 220, speed: 4.7, armour: 0.25, colour: '#dd8c4e', passive: ['Sledgehammer throws back anything close', 'Hits up to twice as hard when hurt'], skills: [['pound', 'Hammer drop', 11], ['charge', 'Charge', 15], ['roar', 'Roar', 20]] },
  trapper: { name: 'Trapper', hp: 125, speed: 4.5, armour: 0, colour: '#a59a63', passive: ['Lays a bear trap outside every 7 seconds', 'Trapped zombies take 30% more damage'], skills: [['wires', 'Tripwires', 15], ['net', 'Net', 14], ['snares', 'Bear traps', 24]] },
  gunslinger: { name: 'Gunslinger', hp: 120, speed: 4.8, armour: 0, colour: '#cf5a3e', passive: ['Two revolvers, stronger with every gun he buys', 'Every sixth revolver shot does triple'], skills: [['fan', 'Fan the hammer', 10], ['quickdraw', 'Quickdraw', 14], ['ricochet', 'Ricochet', 18]] },
  volt: { name: 'Volt', hp: 120, speed: 4.4, armour: 0, colour: '#4fc6f0', passive: ['Shots jump to 3 more zombies', 'Whoever hits him gets shocked'], skills: [['overload', 'Overload', 18], ['orb', 'Ball lightning', 16], ['live', 'Live windows', 22]] },
};
export const BUFF2 = ['dash', 'torch', 'sic', 'rally', 'drill', 'roar', 'fan', 'ricochet'];
export const fresh = () => ({ pup: null, traps: [], nets: [], orbs: [], live: 0, spoils: 0, soon: [] });
const has = (s, k) => s.team.includes(k), F = (s) => s.force, far = (s, m, q) => hyp(q.x - s.hx - m.x, q.z - s.hz - m.z), off = (s, q) => out(q.x - s.hx, q.z - s.hz), up = (s) => s.zombies.filter((q) => !q.dead), later = (s, t, go) => s.hero.soon.push({ t, go });
// a blow that keeps up with the gun in his hand, for the weapons that are always there
const heft = (s, m, base, g) => (base + g.dmg * Math.min(6, g.rate) * 0.35) * (1 + m.level * 0.25) * (m.buff.serum > 0 ? 1.6 : 1);
const hit = (s, m, q, dmg, o = {}) => { const d = far(s, m, q) || 1; s.hurt(q, dmg, { dx: (q.x - s.hx - m.x) / d, dz: (q.z - s.hz - m.z) / d, by: m, part: 'torso', ...o }); };
const daze = (q, t) => { if (!q.dead && q.kind !== 'goliath') q.stun = Math.max(q.stun, t); };
// how busy each window is, busiest first
const busy = (s) => { const n = s.ways.map(() => 0); for (const q of s.zombies) if (!q.dead && q.way >= 0 && (q.state !== 'walk' || off(s, q) < 5)) n[q.way] += q.state === 'climb' ? 3 : 1; return n.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]); };
const side = (s) => { const n = [0, 0, 0, 0]; for (const q of s.zombies) { if (q.dead || q.state === 'in') continue; const x = q.x - s.hx, z = q.z - s.hz; if (out(x, z) < 9) n[Math.abs(x) - W > Math.abs(z) - D ? (x > 0 ? 1 : 3) : z > 0 ? 2 : 0]++; } return n.indexOf(Math.max(...n)); };
export const lap = (u, d) => { const a = W + d, b = D + d, L = 4 * (a + b); u = (u % L + L) % L; return u < 2 * a ? [u - a, -b] : (u -= 2 * a) < 2 * b ? [a, u - b] : (u -= 2 * b) < 2 * a ? [a - u, b] : [-a, b - (u - 2 * a)]; };

// ---------- what they're always doing ----------
export const pace = (m) => (m.buff.dash > 0 ? 5 : m.buff.rally > 0 ? 1.4 : 1);
export const quick = (s) => (has(s, 'commander') ? 1.1 : 1);
export const takes = (m, z) => (m.buff.dash > 0 ? 0 : 1) * (m.buff.rally > 0 ? 0.4 : 1) * (m.buff.roar > 0 ? 0.5 : 1) * (m.k === 'pyro' && z && (z.burn > 0 || z.kind === 'ember') ? 0.4 : 1);
export function bitten(s, m, z) { if (m.k !== 'volt' || !z || z.dead || (m.back || 0) > s.t) return; m.back = s.t + 0.4; s.say('jolt', { m, ends: [[z.x - s.hx, z.z - s.hz]] }); daze(z, 1.5); hit(s, m, z, 80 * F(s), { kind: 'zap' }); }
// whoever he just fired at
export function shot(s, m, q, dmg) {
  if (m.k === 'pyro') { if (q.kind !== 'ember') { q.burn = Math.max(q.burn, 2.6); q.burner = m; } }
  else if (m.k === 'volt' && (m.arc || 0) <= s.t) { m.arc = s.t + 0.3; const near = s.zombies.filter((e) => e !== q && !e.dead && Math.abs(e.x - q.x) < 4 && Math.abs(e.z - q.z) < 4).slice(0, 3); if (!near.length) return; s.say('jolt', { x: q.x, z: q.z, ends: near.map((e) => [e.x - s.hx, e.z - s.hz]) }); const d = Math.max(dmg * 0.4, heft(s, m, 26, m.g) * 0.55); for (const e of near) { daze(e, 0.35); hit(s, m, e, d, { kind: 'zap' }); } }
}
export function bounce(s, m, q, dmg) { let at = q; const ends = [[q.x - s.hx, q.z - s.hz]], seen = new Set([q]); for (let i = 0; i < 2; i++) { const e = s.zombies.find((o) => !o.dead && !seen.has(o) && Math.abs(o.x - at.x) < 4.5 && Math.abs(o.z - at.z) < 4.5); if (!e) break; seen.add(e); ends.push([e.x - s.hx, e.z - s.hz]); s.hurt(e, dmg * 0.4, { by: m, kind: 'bounce', push: 0.6 }); at = e; } if (ends.length > 1) s.say('bounce', { ends }); }
function hammer(s, m, dt) {
  m.cut = (m.cut || 0) - dt * (m.buff.roar > 0 ? 2 : 1); if (m.cut > 0) return; const near = s.zombies.filter((q) => !q.dead && far(s, m, q) < 2.35 + q.size * 0.25); if (!near.length) { m.cut = 0.1; return; } m.cut = 0.78; m.swung = s.t; const dmg = heft(s, m, 85, m.g) * 1.25 * (2 - m.hp / m.max); s.say('hammer', { m, a: Math.atan2(near[0].x - s.hx - m.x, near[0].z - s.hz - m.z) });
  for (const q of near.slice(0, 12)) { hit(s, m, q, dmg, { push: 8, rip: 1.6, kind: 'blunt' }); daze(q, 0.8); if (!q.dead && !q.K.tough && Math.random() < 0.15) s.sever(q, pick(['head', 'armL', 'armR']), 0, 0, 5, m); }
}
// the gunslinger: two revolvers from the start, stronger with every gun he owns
export function outfit(m) { if (m.k === 'gunslinger') Object.assign(m, { gun: 'revolver', off: 'revolver', dual: true, own: m.own | 2 }); }
export const pair = (m, gun) => m.k === 'gunslinger' && gun === 'revolver';
// his other hand comes free, so it does less until everybody can buy one
export function iron(m, gun, h) { const o = h && m.k === 'gunslinger' && m.level < 10 ? 0.35 : 1; if (!pair(m, gun)) return o; let n = -2; for (let b = m.own; b; b &= b - 1) n++; m.six = ((m.six || 0) + 1) % 6; return o * (1 + 0.3 * Math.max(0, n)) * (m.six ? 1 : 3); }
export const fanned = (m) => (m.buff.fan > 0 ? 2.6 : 1);
// ---------- the dog ----------
// he goes round the war table, not through it
const TABLE = [-1.1, 0.2, 1.7, 1.1], beside = (x, z) => { const a = x - TABLE[0], b = z - TABLE[1], p = TABLE[2] - Math.abs(a), q = TABLE[3] - Math.abs(b); return p <= 0 || q <= 0 ? [x, z] : p < q ? [TABLE[0] + (a < 0 ? -1 : 1) * TABLE[2], z] : [x, TABLE[1] + (b < 0 ? -1 : 1) * TABLE[3]]; };
function dog(s, m, dt) {
  const H = s.hero, d = H.pup ||= { x: m.x + 0.9, z: m.z + 0.5, f: 0, y: 0, mode: 0, bite: 0, look: 0, q: null, still: 0, over: null }, wild = m.buff.sic > 0, inn = (x, z) => out(x, z) < 0; d.bite -= dt; d.look -= dt; if (d.loud > 0) d.loud -= dt;
  if (d.over) { const o = d.over; o.k += dt / 0.4; const k = Math.min(1, o.k); d.x = o.a[0] + (o.b[0] - o.a[0]) * k; d.z = o.a[1] + (o.b[1] - o.a[1]) * k; d.y = Math.sin(k * Math.PI) * 1.05; d.mode = 1; if (k >= 1) { d.over = null; d.y = 0; } return; }
  if (d.look <= 0 || (d.q && (d.q.dead || d.q.gone))) { d.look = 0.35; let best = null, top = 1e9; for (const q of s.zombies) { if (q.dead || q.headless || q.air > 0 || q.state === 'climb') continue; const x = q.x - s.hx, z = q.z - s.hz, o = out(x, z), l = hyp(x - d.x, z - d.z); if (q.state !== 'in' && (o > (wild ? 11 : 8) || o < 0.2) || (q.kind === 'goliath' && !wild)) continue; const v = l - (q.state === 'in' ? 12 : 0) - (wild ? Math.min(14, q.hp / (60 * F(s))) : 0) + (q.stun > 0.5 ? 1.5 : 0); if (v < top) { top = v; best = q; } } d.q = best; }
  const hurt = s.men.find((o) => o.down), q = hurt && !(d.q && d.q.state === 'in') ? null : d.q; let tx, tz, near = 1.05; if (q) { tx = q.x - s.hx; tz = q.z - s.hz; near = 0.75 + q.size * 0.25; } else if (hurt) { tx = hurt.x + 0.7; tz = hurt.z + 0.3; near = 0.3; } else { const a = m.face + 2.2; tx = Math.max(-5.6, Math.min(5.6, m.x + Math.sin(a) * 1.15)); tz = Math.max(-4.1, Math.min(4.1, m.z + Math.cos(a) * 1.15)); near = d.still > 0 ? 0.9 : 0.25; }
  if (!q) [tx, tz] = beside(tx, tz);
  const v = (wild ? 11 : 7.6) * dt; if (inn(d.x, d.z) !== inn(tx, tz)) { const w = s.ways.map((p, i) => [hyp(p.x - d.x, p.z - d.z) + hyp(p.x - tx, p.z - tz) + s.boards(i) * 0.35 - (p.door ? 1.5 : 0), p]).sort((a, b) => a[0] - b[0])[0][1], e = inn(d.x, d.z) ? -1 : 1; tx = w.x + w.nx * 0.95 * e; tz = w.z + w.nz * 0.95 * e; if (hyp(tx - d.x, tz - d.z) < 0.45) { d.over = { k: 0, a: [d.x, d.z], b: [w.x - w.nx * 1.05 * e, w.z - w.nz * 1.05 * e] }; d.f = Math.atan2(d.over.b[0] - d.x, d.over.b[1] - d.z); d.still = 0; return; } near = 0; }
  const x = tx - d.x, z = tz - d.z, l = hyp(x, z); if (l > near + 0.05) { const g = Math.min(v, l), i = inn(d.x, d.z); d.x += x / l * g; d.z += z / l * g; d.f = Math.atan2(x, z); d.still = 0; d.mode = 1; if (i) { d.x = Math.max(-5.9, Math.min(5.9, d.x)); d.z = Math.max(-4.4, Math.min(4.4, d.z)); const [bx, bz] = beside(d.x, d.z); if (bz !== d.z && (tz - TABLE[1]) * (bz - TABLE[1]) < 0) d.x += Math.sign(d.x - TABLE[0] || 1) * g; else if (bx !== d.x && (tx - TABLE[0]) * (bx - TABLE[0]) < 0) d.z += Math.sign(d.z - TABLE[1] || 1) * g; else d.x = bx; if (bz !== d.z) d.z = bz; else if (bx !== d.x) d.x = bx; } else if (out(d.x, d.z) < 0.75) { if (Math.abs(d.x) - W > Math.abs(d.z) - D) { d.x = Math.sign(d.x) * (W + 0.75); d.z += Math.sign(z || 1) * g * 0.6; } else { d.z = Math.sign(d.z) * (D + 0.75); d.x += Math.sign(x || 1) * g * 0.6; } } }
  else { d.still += dt; if (q) { d.f = Math.atan2(x, z); d.mode = 2; if (d.bite <= 0) { d.bite = wild ? 0.3 : 0.5; const n = hyp(x, z) || 1; s.say('maul', { z: q, dx: x / n, dz: z / n }); q.vx -= x / n * 1.6; q.vz -= z / n * 1.6; if (!q.K.tough && Math.random() < 0.22) s.sever(q, pick(['legL', 'legR', 'armL', 'armR']), x / n, z / n, 3, m); if (!q.dead) s.hurt(q, (wild ? 330 : 120) * F(s), { by: m, part: 'torso', kind: 'maul' }); daze(q, 1); } } else { if (!hurt) d.f += Math.atan2(Math.sin(m.face - d.f), Math.cos(m.face - d.f)) * Math.min(1, dt * 3); d.mode = d.still > 1.6 ? 3 : 0; } }
  if (d.loud > 0 && d.mode !== 1) d.mode = 4;
}
// the dog counts as someone standing by
export const nosed = (s, m) => { const d = s.hero.pup; return d && !d.over && hyp(d.x - m.x, d.z - m.z) < 1.4; };

// ---------- traps, nets, lightning: everything left lying about ----------
const spotAt = (w, o, u) => [w.x + w.nx * o + w.nz * u, w.z + w.nz * o + w.nx * u];
function bear(s, i, o = rnd(1.5, 3.1), u = rnd(-1.1, 1.1)) { const T = s.hero.traps, [x, z] = spotAt(s.ways[i], o, u); if (T.some((t) => !t.w && hyp(t.x - x, t.z - z) < 0.7)) return; const n = T.filter((t) => !t.w); if (n.length >= 16) T.splice(T.indexOf(n[0]), 1); T.push({ x, z, w: 0, a: rnd(TAU) }); }
export function step(s, dt) {
  const H = s.hero; if (s.over) return; for (const q of H.soon) if ((q.t -= dt) <= 0) q.go(); if (H.soon.length) H.soon = H.soon.filter((q) => q.t > 0);
  for (const m of s.men) {
    if (m.zip && !(m.buff.dash > 0)) land(s, m); if (m.k === 'k9') dog(s, m, dt); if (m.down) continue;
    if (m.zip) { const f = F(s); for (const q of s.zombies) if (!q.dead && q.state === 'in' && !m.zip.has(q) && far(s, m, q) < 1.5) { m.zip.add(q); hit(s, m, q, 170 * f, { push: 7, kind: 'blunt' }); daze(q, 1.3); } }
    if (m.k === 'brawler') hammer(s, m, dt); else if (m.k === 'trapper' && (m.lay = (m.lay ?? 1) - dt) <= 0) { m.lay = 7; bear(s, s.rest > 0 ? Math.floor(rnd(9)) : busy(s)[Math.floor(rnd(3))][1]); }
    if (m.buff.torch > 0) for (const q of s.zombies) { if (q.dead || q.kind === 'goliath') continue; const x = q.x - s.hx - m.x, z = q.z - s.hz - m.z, l = hyp(x, z); if (l > 18 || Math.abs(Math.atan2(Math.sin(Math.atan2(x, z) - m.face), Math.cos(Math.atan2(x, z) - m.face))) > 0.5) continue; q.lit = s.t + 0.3; q.snag = Math.max(q.snag || 0, 0.7); }
  }
  if (H.traps.length) H.traps = H.traps.filter((t) => { let live = true; s.near(s.hx + t.x, s.hz + t.z, 1.9, (q) => { const x = q.x - s.hx - t.x, z = q.z - s.hz - t.z; if (x > 1.5 || x < -1.5 || z > 1.5 || z < -1.5 || q.dead || q.air > 0 || q.state === 'in' || q.state === 'climb') return; if (t.w) { if (Math.abs(x * t.nx + z * t.nz) > 0.4) return; const X = s.hx + t.x, Z = s.hz + t.z; live = false; s.blast(X, Z, 3, 300 * F(s), { by: t.by }); return true; } if (hyp(x, z) > 0.62 || q.pin > 0) return; s.say('snap', { x: s.hx + t.x, z: s.hz + t.z }); if (q.kind !== 'goliath') q.pin = 3.5; const m = s.men.find((o) => o.k === 'trapper'); s.hurt(q, 170 * F(s), { by: m, part: 'torso', kind: 'maul' }); if (!q.dead && !q.K.tough && Math.random() < 0.4) s.sever(q, pick(['legL', 'legR']), 0, 0, 2, m); live = false; return true; }); return live; });
  for (const n of H.nets) { n.t -= dt; s.near(s.hx + n.x, s.hz + n.z, n.r, (q) => { if (!q.dead && q.kind !== 'goliath' && q.state !== 'in' && q.state !== 'climb' && !(q.air > 0) && hyp(q.x - s.hx - n.x, q.z - s.hz - n.z) < n.r) q.pin = Math.max(q.pin || 0, 0.15); }); } H.nets = H.nets.filter((n) => n.t > 0);
  for (const o of H.orbs) { o.t -= dt; o.u += 7.5 * dt; [o.x, o.z] = lap(o.u, 2); if ((o.z0 -= dt) <= 0) { o.z0 = 0.22; const near = s.zombies.filter((q) => !q.dead && q.state !== 'in' && Math.abs(q.x - s.hx - o.x) < 3 && Math.abs(q.z - s.hz - o.z) < 3).slice(0, 7); if (near.length) { s.say('jolt', { x: s.hx + o.x, z: s.hz + o.z, ends: near.map((q) => [q.x - s.hx, q.z - s.hz]) }); for (const q of near) { daze(q, 0.7); s.hurt(q, 95 * F(s), { by: o.by, part: 'torso', kind: 'zap' }); } } } } H.orbs = H.orbs.filter((o) => o.t > 0);
  if (H.live > 0) { H.live -= dt; if ((H.liveT = (H.liveT || 0) - dt) <= 0) { H.liveT = 0.5; const near = s.zombies.filter((q) => !q.dead && (q.state === 'window' || q.state === 'climb')).slice(0, 26); if (near.length) { s.say('sizzle', { ends: near.slice(0, 9).map((q) => [q.x - s.hx, q.z - s.hz]) }); for (const q of near) { daze(q, 0.55); s.hurt(q, 95 * F(s), { by: H.liveBy, part: 'torso', kind: 'zap' }); } } } }
}
function land(s, m) { // the end of a grapple or a jump
  const id = m.zip.id, i = m.zip.i; m.zip = null; if (m.down) return; if (id === 'charge') { const all = up(s), f = F(s); let n = 0; for (const q of all) { const x = q.x - s.hx, z = q.z - s.hz, o = x * i[0] + z * i[1] - (i[0] ? W : D); if (q.state === 'in' ? far(s, m, q) > 4 : o < 0 || o > 6 || Math.abs(i[0] ? z : x) > (i[0] ? D : W) + 1.5) continue; n++; if (q.state === 'window') q.state = 'walk'; s.hurt(q, 160 * f, { dx: i[0], dz: i[1], push: 34, by: m, part: 'torso', kind: 'blunt' }); daze(q, 1.4); } s.say('shoved', { m, dx: i[0], dz: i[1] }); return; } if (id === 'pound') { s.say('quake', { m }); for (const q of up(s)) { const d = far(s, m, q); if (d > 3.9) continue; hit(s, m, q, 330 * F(s) * (1.2 - d / 8), { push: 11, kind: d < 2 ? 'blast' : 'blunt' }); daze(q, 1.7); } return; }
  const v0 = s.ways.map((w, n) => [hyp(w.x - m.x, w.z - m.z), n]).sort((a, b) => a[0] - b[0])[0]; if (v0[0] > 2.4) return; const w = s.ways[v0[1]]; for (let n = 0; n < 3; n++) { const b = w.boards.findIndex((v) => v < s.plank); if (b < 0) break; w.boards[b] = s.plank; s.say('plank', { way: v0[1], b, m }); }
}
const zip = (s, m, id, w) => { if (w) s.move(m, w.x - w.nx * 1.1, w.z - w.nz * 1.1); m.zip = new Set(); m.zip.id = id; m.buff.dash = 0.55; };

// ---------- skills ----------
export function cast(s, m, id) {
  const H = s.hero, f = F(s), all = up(s);
  if (id === 'dash') { const go = hyp(m.tx - m.x, m.tz - m.z) > 1.2 && !m.bot; zip(s, m, id, go ? null : s.ways.map((w, i) => [s.boards(i) - busyAt(s, i) * 0.05, w]).sort((a, b) => a[0] - b[0])[0][1]); }
  else if (id === 'loot') { if (H.spoils < 1) return false; const n = Math.round(H.spoils * 0.07); H.spoils = 0; for (const o of s.men) { o.cash += n; if (!o.down) o.hp = Math.min(o.max, o.hp + o.max * 0.15); } s.pot += n; s.say('loot', { n, m }); }
  else if (id === 'torch') m.buff.torch = 7;
  else if (id === 'sic') { m.buff.sic = 7; if (H.pup) H.pup.look = 0; }
  else if (id === 'bark') { const p = H.pup || m; if (H.pup) H.pup.loud = 1; for (const q of all) if (q.kind !== 'goliath' && hyp(q.x - s.hx - p.x, q.z - s.hz - p.z) < 13) { if (q.state === 'in' || q.state === 'climb') daze(q, 2.5); else q.fear = 4; } }
  else if (id === 'scent') { const l = all.filter((q) => q.kind !== 'walker' && q.kind !== 'crawler' && far(s, m, q) < 32).sort((a, b) => b.hp - a.hp).slice(0, 20); if (!l.length) return false; for (const q of l) { q.mark = 9; s.say('mark', { z: q }); } }
  else if (id === 'firewall') { const i = side(s), n = i % 2 ? 4 : 5; for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * 2.7, [x, z] = i % 2 ? [(i === 1 ? 1 : -1) * (W + 1.7), u] : [u, (i === 2 ? 1 : -1) * (D + 1.7)]; H.soon.push({ t: 0.01 + k * 0.09, go: () => { s.fires.push({ x: s.hx + x, z: s.hz + z, r: 1.65, t: 9, by: m }); s.say('flame', { x: s.hx + x, z: s.hz + z }); } }); } }
  else if (id === 'backdraft') { const l = all.filter((q) => q.burn > 0 && q.state !== 'in' && far(s, m, q) < 24).sort(() => Math.random() - 0.5).slice(0, 14); if (!l.length) return false; l.forEach((q, i) => later(s, 0.02 + i * 0.05, () => s.blast(q.x, q.z, 2.1, 210 * f, { by: m, small: i % 3 > 0 }))); }
  else if (id === 'ring') for (const q of all) { const o = off(s, q); if (q.state === 'in' || o > 8.5) continue; later(s, 0.02 + Math.max(0, o) * 0.07, () => { if (q.dead) return; if (q.kind !== 'ember') { q.burn = Math.max(q.burn, 5); q.burner = m; } hit(s, m, q, 150 * f, { push: 7, kind: 'fire' }); }); }
  else if (id === 'barrage') { const q = s.crowdAt(m, 26, 4); if (!q) return false; const a = rnd(TAU); for (let n = 0; n < 9; n++) { const x = q.x + rnd(-4, 4), z = q.z + rnd(-4, 4); s.shells.push({ by: m, x: x - Math.cos(a) * 26, z: z - Math.sin(a) * 26, x0: x - Math.cos(a) * 26, z0: z - Math.sin(a) * 26, tx: x, tz: z, t: -0.3 - n * 0.24, full: 0.9, R: 3.2, dmg: 230 * f, kind: 'grenade' }); } }
  else if (id === 'rally') for (const o of s.men) { o.buff.drill = 8; if (!o.down) o.hp = Math.min(o.max, o.hp + o.max * 0.3); }
  else if (id === 'fallback') { for (const o of s.men) { o.buff.rally = 7; if (o.bot && !o.down) s.move(o, o.x * 0.35, o.z * 0.35); } for (const q of all) if (q.state === 'in' || q.state === 'climb' || q.state === 'window') daze(q, 3); s.say('smoke', { m }); }
  else if (id === 'pound') { const inside = all.filter((q) => q.state === 'in').sort((a, b) => far(s, m, a) - far(s, m, b))[0]; if (inside) s.move(m, inside.x - s.hx, inside.z - s.hz); zip(s, m, id, inside ? null : s.ways[busy(s)[0][1]]); }
  else if (id === 'charge') { const i = Math.abs(m.x) / W > Math.abs(m.z) / D ? (m.x > 0 ? [1, 0] : [-1, 0]) : m.z > 0 ? [0, 1] : [0, -1]; if (!all.some((q) => { const x = q.x - s.hx, z = q.z - s.hz, o = x * i[0] + z * i[1] - (i[0] ? W : D); return q.state === 'in' || o >= 0 && o < 6 && Math.abs(i[0] ? z : x) < (i[0] ? D : W) + 1.5; })) return false; s.move(m, i[0] ? i[0] * 5.4 : m.x, i[0] ? m.z : i[1] * 3.9); zip(s, m, id, null); m.zip.i = i; }
  else if (id === 'roar') m.buff.roar = 8;
  else if (id === 'wires') { for (const [, i] of busy(s).slice(0, 3)) { const w = s.ways[i], [x, z] = spotAt(w, 2.5, 0), old = H.traps.findIndex((t) => t.w && t.x === x && t.z === z); if (old >= 0) H.traps.splice(old, 1); H.traps.push({ x, z, w: 1, a: Math.atan2(w.nx, w.nz), nx: w.nx, nz: w.nz, by: m }); } }
  else if (id === 'net') { let best = null, most = 0; const l = all.filter((q) => q.state !== 'in' && off(s, q) > 1 && far(s, m, q) < 22); for (let i = 0; i < Math.min(24, l.length); i++) { const q = pick(l); let n = 0; for (const o of l) if (Math.abs(o.x - q.x) < 3.4 && Math.abs(o.z - q.z) < 3.4) n++; if (n > most) { most = n; best = q; } } if (!best) return false; H.nets.push({ x: best.x - s.hx, z: best.z - s.hz, r: 3.9, t: 6 }); s.say('netted', { m, x: best.x, z: best.z }); }
  else if (id === 'snares') s.ways.forEach((w, i) => { bear(s, i, 1.5, rnd(-0.5, 0.5)); if (i < 5) bear(s, busy(s)[i][1], 2.6, rnd(-1, 1)); });
  else if (id === 'fan') m.buff.fan = 2.4;
  else if (id === 'quickdraw') { const l = all.filter((q) => far(s, m, q) < 28).sort((a, b) => b.hp * (s.clear(m, b) ? 2 : 1) - a.hp * (s.clear(m, a) ? 2 : 1)).slice(0, 6); if (!l.length) return false; const ends = l.map((q) => { const d = far(s, m, q) || 1; return [(q.x - s.hx - m.x) / d, (q.z - s.hz - m.z) / d, d]; }); m.face = Math.atan2(ends[0][0], ends[0][1]); s.say('draw', { m, ends }); for (const q of l) { hit(s, m, q, 620 * f, { part: 'head', rip: 3, push: 4, kind: 'draw' }); daze(q, 1); } }
  else if (id === 'ricochet') m.buff.ricochet = 8;
  else if (id === 'overload') { const l = all.sort((a, b) => far(s, m, a) - far(s, m, b)).filter((q) => far(s, m, q) < 24).slice(0, 34); if (!l.length) return false; s.say('storm', { m, ends: l.slice(0, 22).map((q) => [q.x - s.hx, q.z - s.hz]) }); for (const q of l) { daze(q, 2.8); hit(s, m, q, 170 * f, { kind: 'zap' }); } }
  else if (id === 'orb') { const b = busy(s)[0][1], w = s.ways[b]; let u = 0, near = 1e9; for (let i = 0; i < 60; i++) { const p = lap(i, 2), d = hyp(p[0] - w.x, p[1] - w.z); if (d < near) { near = d; u = i; } } H.orbs.push({ u: u - 5, t: 8, z0: 0.1, by: m, x: 0, z: 0 }); [H.orbs.at(-1).x, H.orbs.at(-1).z] = lap(u - 5, 2); }
  else if (id === 'live') { H.live = 8; H.liveT = 0; H.liveBy = m; }
  else return false; return true;
}
const busyAt = (s, i) => busy(s).find((v) => v[1] === i)[0];
// the computer's survivors
export function mind(s, m, crowd, inside) {
  const k = m.k, go = (i) => s.skill(m, i), open = s.ways.filter((w, i) => s.boards(i) < 3).length;
  if (k === 'scavenger') { if (open || inside) go(0); if (s.hero.spoils > 150 + s.wave * 60 || s.rest > 0) go(1); if (crowd > 9) go(2); }
  else if (k === 'k9') { if (crowd > 6) go(0); if (open > 1 || inside > 2) go(1); if (crowd > 10) go(2); }
  else if (k === 'pyro') { if (crowd > 7) go(0); if (s.zombies.filter((q) => !q.dead && q.burn > 0).length > 5) go(1); if (crowd > 14 || open > 2) go(2); }
  else if (k === 'commander') { if (crowd > 7) go(0); if (crowd > 12 || s.men.some((o) => !o.down && o.hp < o.max * 0.5)) go(1); if (inside > 2 || s.men.some((o) => o.down)) go(2); }
  else if (k === 'brawler') { const q = s.zombies.filter((o) => !o.dead && o.state === 'in').sort((a, b) => far(s, m, a) - far(s, m, b))[0], b = busy(s)[0]; if (q) s.move(m, q.x - s.hx, q.z - s.hz); else if (b[0] > 2) s.move(m, s.ways[b[1]].x - s.ways[b[1]].nx * 0.95, s.ways[b[1]].z - s.ways[b[1]].nz * 0.95); if (inside || b[0] > 4) go(0); if (b[0] > 5 && hyp(m.x - m.tx, m.z - m.tz) < 1) go(1); if (inside > 1 || crowd > 12) go(2); }
  else if (k === 'trapper') { if (crowd > 3) go(0); if (crowd > 8) go(1); if (crowd > 6) go(2); }
  else if (k === 'gunslinger') { if (crowd > 5) go(0); if (crowd > 3) go(1); if (crowd > 9) go(2); }
  else if (k === 'volt') { if (open > 1 || inside > 1 || crowd > 18) go(0); if (crowd > 7) go(1); if (busy(s)[0][0] > 4) go(2); }
}
// what a friend's screen needs: the dog, traps, nets, ball lightning, live windows
const r2 = (v) => Math.round(v * 100) / 100;
export const packed = (h) => [h.pup ? [r2(h.pup.x), r2(h.pup.z), r2(h.pup.f % TAU), h.pup.mode, r2(h.pup.y)] : 0, h.traps.map((t) => [r2(t.x), r2(t.z), t.w, r2(t.a)]), h.nets.map((n) => [r2(n.x), r2(n.z), n.r, r2(n.t)]), h.orbs.map((o) => [r2(o.x), r2(o.z)]), h.live > 0 ? 1 : 0];
export function unpacked(h, v) { if (!v) return; const [p, t, n, o, l] = v; h.pup = p ? { x: p[0], z: p[1], f: p[2], mode: p[3], y: p[4] } : null; h.traps = t.map(([x, z, w, a]) => ({ x, z, w, a })); h.nets = n.map(([x, z, r, t2]) => ({ x, z, r, t: t2 })); h.orbs = o.map(([x, z]) => ({ x, z })); h.live = l; }
