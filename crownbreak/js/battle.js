// The live battlefield: the painted castle, with an army, engines and damage that follow the real game.
// Everything is a function of t (an 8 second loop), so it never needs to be synced between players.
import { WALLS } from './data.js';

const url = (n) => new URL(`../img/${n}.webp`, import.meta.url).href;
const IM = {};
const need = (n) => { if (IM[n] === undefined) { IM[n] = null; const i = new Image(); i.onload = () => { IM[n] = i; }; i.src = url(n); } return IM[n]; };
const TORCH = [[1154,572,1.0],[1246,572,1.0],[1134,922,1.0],[1266,922,1.0],[530,905,1.1],[670,905,1.1],[1730,905,1.1],[1870,905,1.1],[805,905,1.1],[1595,905,1.1],[1054,950,0.8],[864,950,0.8],[674,950,0.8],[484,950,0.8],[294,950,0.8],[104,950,0.8],[1414,950,0.8],[1604,950,0.8],[1794,950,0.8],[1984,950,0.8],[2174,950,0.8],[2364,950,0.8]];
const TORCH_BROKEN = [[1154,572,1.0],[1246,572,1.0],[1134,922,1.0],[1266,922,1.0],[530,905,1.1],[670,905,1.1],[1730,905,1.1],[1870,905,1.1],[805,905,1.1],[1595,905,1.1]];
const TEAM = ['#3d87ad', '#d9a03a', '#5c9659', '#9560ad'];
// where engine shots land and where the castle's men stand, wall by wall
const AIM = [[[700, 1000], [1700, 1000], [900, 1010], [1500, 1010]], [[905, 790], [1505, 800], [1010, 830], [1420, 810]], [[1010, 720], [1420, 700], [900, 760], [1300, 770]], [[960, 540], [1440, 530], [1080, 560], [1330, 540]], [[1130, 330], [1270, 340], [1160, 420], [1235, 400]]];
const FIRES = [[], [[510, 1000, 0.8]], [[1655, 812, 1], [1880, 830, 0.7], [730, 830, 0.8]], [[770, 700, 0.8], [1430, 742, 0.8], [1090, 760, 0.6], [1655, 812, 0.6], [1250, 720, 0.7]], [[980, 500, 0.8], [1430, 500, 0.9], [770, 700, 0.6], [1430, 742, 0.6]]];

export class Battle {
  constructor() {
    need('bg0'); need('spr'); this.v = null; this.el = null; this.flash = 0; this.setup();
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    const loop = (ms) => { requestAnimationFrame(loop); if (!this.el?.isConnected || (this.still.matches && this.drawn)) return; this.draw(this.still.matches ? 1.9 : (ms / 1000) % 8, ms); };
    requestAnimationFrame(loop);
  }
  attach(el) { if (el !== this.el) { this.el = el; this.drawn = false; } }
  set(v) {
    if (this.v && this.v.wall !== v.wall) this.flash = performance.now();
    this.v = { wall: v.wall ?? 0, n: v.players.length, men: v.front?.men ?? 0, eng: v.front?.eng ?? 0, storm: v.storm > v.t, win: v.result?.win, paused: v.paused,
      hit: v.full ? Math.round((v.dps?.eng || 0) / 60 * WALLS[v.wall].hp / v.full * 8) : 0 };
    need(`bg${this.v.wall}`); if (this.v.wall < 4) need(`bg${this.v.wall + 1}`); this.drawn = false;
  }
  setup() {
    let s = 7; const R = this.R = (a = 1, b) => { s = (s * 16807) % 2147483647; const u = s / 2147483647; return b === undefined ? u * a : a + u * (b - a); };
    this.men = [];
    for (let row = 0; row < 6; row++) {
      const y = 1102 + row * 27, sc = 0.62 + 0.13 * row, n = Math.floor(2400 / (25 + row * 4));
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5 + R(-0.25, 0.25)) * 2400 / n;
        if (Math.abs(x - 1200) < 74 + row * 30) continue;
        this.men.push({ x, y: y + R(-4, 4), sc, k: [0, 0, 1, 2][Math.floor(R(4))], ph: R(6.28), sp: R() < 0.5 ? 3 : 4, tor: R() < 0.03, z: R() });
      }
    }
    this.treb = [[330, 1128, 1, 1, 0.2], [2080, 1128, 1, -1, 2.2], [560, 1090, 0.62, 1, 1.2], [1850, 1090, 0.62, -1, 3.2]];
    this.hits = []; for (let w = 0; w < 5; w++) this.treb.forEach(([x, y, z, f, t0], i) => { for (const k of [0, 4]) { const [X, Y] = AIM[w][i]; this.shot(x + f * 112 * z, y - 226 * z, X + (k ? f * 30 : 0), Y + (k ? 25 : 0), 200 + w * 25, t0 + k, 1.35, 9, 1, w, i); } });
    for (const [x, y, X, Y, t] of [[905, 440, 640, 1165, 0.9], [1495, 440, 1800, 1175, 4.6], [1200, 330, 1010, 1190, 6.4]]) this.shot(x, y, X, Y, 170, t, 1.4, 8, 0, -1, -1);
    for (const h of this.hits) if (!h.wall) h.men = this.men.filter((m) => Math.hypot(m.x - h.x, (m.y - h.y) * 2) < 95);
    this.arr = [];
    const volley = (t0, x0, x1, y0, tx0, tx1, ty, n, w, up) => { for (let i = 0; i < n; i++) { const u = R(); this.arr.push({ w, up, z: R(), t: (t0 + R(0.5)) % 8, x: x0 + (x1 - x0) * u, y: y0 + R(-16, 16), X: tx0 + (tx1 - tx0) * u + R(-30, 30), Y: ty + R(-24, 24), h: R(120, 210), d: R(0.95, 1.25) }); } };
    for (const w of [0, 1]) { volley(0.4, 250, 1000, 1080, 420, 1010, 815, 30, w, 1); volley(3.1, 1400, 2150, 1080, 1390, 1980, 815, 30, w, 1); volley(5.6, 300, 1000, 1080, 420, 1010, 815, 26, w, 1); volley(1.8, 420, 1000, 805, 260, 960, 1120, 24, w); volley(4.5, 1400, 1980, 805, 1440, 2140, 1120, 24, w); volley(7, 1390, 1980, 805, 1440, 2100, 1120, 20, w); }
    volley(1, 950, 1450, 780, 940, 1460, 500, 22, 2, 1); volley(3, 920, 1480, 485, 900, 1500, 770, 26, 2); volley(6, 920, 1480, 485, 900, 1500, 770, 26, 2);
    volley(0.5, 850, 1550, 800, 930, 1470, 490, 30, 3, 1); volley(4.5, 850, 1550, 800, 930, 1470, 490, 30, 3, 1); volley(2.4, 920, 1480, 485, 880, 1520, 760, 30, 3); volley(6.4, 920, 1480, 485, 880, 1520, 760, 30, 3);
    volley(1, 1000, 1400, 600, 1100, 1300, 320, 20, 4, 1); volley(5, 1000, 1400, 600, 1100, 1300, 320, 20, 4, 1); volley(3, 1100, 1300, 315, 1000, 1400, 590, 18, 4);
    this.def = [[], [], [], [], []];
    for (let x = 390; x < 2030; x += 41) if (Math.abs(x - 1200) > 165) for (const w of [0, 1]) this.def[w].push({ x: x + R(-8, 8), ph: R(8), sp: [1, 2, 2, 3][Math.floor(R(4))] });
    for (let x = 945; x < 1470; x += 30) if (Math.abs(x - 1200) > 95 && Math.abs(Math.abs(x - 1200) - 150) > 38) for (const w of [2, 3]) this.def[w].push({ x: x + R(-5, 5), ph: R(8), sp: 2 });
    for (const x of [1112, 1132, 1268, 1288]) this.def[4].push({ x, ph: R(8), sp: 2 });
    this.road = []; for (let i = 0; i < 20; i++) this.road.push({ o: i / 20, l: R(-1, 1), k: Math.floor(R(3)), tm: Math.floor(R(4)) });
    this.up = []; for (let i = 0; i < 60; i++) this.up.push({ x: R(-1, 1), y: R(), k: Math.floor(R(3)), tm: Math.floor(R(4)), ph: R(6.28), z: R() }); this.up.sort((a, b) => a.y - b.y);
    this.emb = []; for (let i = 0; i < 90; i++) this.emb.push({ x: R(2400), y: R(500, 1240), r: R(0.9, 2.6), v: R(180, 420), o: R(), w: R(6.28), n: R() < 0.5 ? 1 : 2 });
    this.drops = []; for (let i = 0; i < 260; i++) this.drops.push([R(2600), R(1300), R(0.6, 1.3)]);
    this.army = []; for (const r of [2, 4]) for (let q = 0; q < 4; q++) this.army.push([(q + 0.5) * 600 + R(-90, 90), 1102 + r * 27, 150 * (0.62 + 0.13 * r), q, 1.5 * (0.62 + 0.13 * r), q < 2 ? 1 : -1, r]);
    this.glow = {}; for (const [k, c] of [['f', '255,138,42'], ['w', '255,226,160'], ['s', '40,26,36']]) { const e = document.createElement('canvas'); e.width = e.height = 128; const g = e.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, `rgba(${c},1)`); q.addColorStop(0.35, `rgba(${c},.42)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); this.glow[k] = e; }
  }
  shot(x, y, X, Y, h, t, d, r, wall, w, i) { this.hits.push({ x: X, y: Y, x0: x, y0: y, h, t: t % 8, d, r, wall, w, i, a: Array.from({ length: 12 }, () => [this.R(-3, 0.1), this.R(90, 260), this.R(4, 11)]), q: this.R(0.75, 1.25) }); }
  gl(k, x, y, r, a) { const g = this.g; g.globalAlpha = a; g.drawImage(this.glow[k], x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; }
  man(tm, k, x, y, s, rot = 0) { const g = this.g, z = s / 1.45; g.save(); g.translate(x, y); if (rot) { g.translate(0, -24 * s); g.rotate(rot); g.translate(0, 24 * s); } g.drawImage(IM.spr, (tm * 3 + k) * 64, 0, 64, 160, -32 * z, -150 * z, 64 * z, 160 * z); g.restore(); }
  flame(x, y, s, t, ph) {
    const g = this.g;
    for (const [w, h, c] of [[6, 21, '#f2641c'], [4, 14, '#ffa92e'], [2.2, 8, '#fff0b0']]) { const k = 1 + 0.22 * Math.sin(t * Math.PI * 4 + ph) + 0.12 * Math.sin(t * Math.PI * 7 + ph * 2), d = 4 * s * Math.sin(t * Math.PI * 3 + ph); g.fillStyle = c; g.beginPath(); g.moveTo(x - w * s, y); g.bezierCurveTo(x - w * s, y - h * 0.5 * s * k, x - w * 0.2 * s + d * 0.4, y - h * 0.6 * s * k, x + d, y - h * s * k); g.bezierCurveTo(x + w * 0.6 * s + d * 0.4, y - h * 0.5 * s * k, x + w * s, y - h * 0.3 * s * k, x + w * s, y); g.fill(); }
  }
  flag([x, y, h, c, s, f], t) {
    const g = this.g, L = 48 * s * f, top = y - h + 2, w = (u, o) => Math.sin(t * Math.PI * 2.5 - u * 5 + x + o) * 5 * s * u;
    g.fillStyle = '#1c1016'; g.fillRect(x - 1.5 * s, y - h, 3 * s, h); g.beginPath(); g.moveTo(x, top);
    for (let i = 1; i <= 8; i++) g.lineTo(x + L * i / 8, top + w(i / 8, 0) + 2 * s * i / 8);
    g.lineTo(x + L * 0.78, top + 12 * s + w(0.78, 0.2)); for (let i = 8; i >= 0; i--) g.lineTo(x + L * i / 8, top + 23 * s + w(i / 8, 0.3));
    g.closePath(); g.fillStyle = c; g.fill(); g.save(); g.clip(); for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(20,8,16,${0.16 + 0.14 * Math.sin(t * Math.PI * 2.5 - i * 1.1 + x)})`; g.fillRect(x + L * i / 5, top - 8 * s, L / 5, 42 * s); } g.restore();
  }
  draw(t, ms) {
    const V = this.v; const sp = need('spr'); if (!V || !sp) return;
    const bg = need(`bg${V.wall}`) || IM.bg0; if (!bg) return; this.drawn = true;
    const g = this.g = this.el.getContext('2d'), P = Math.PI, since = (a) => (t - a + 16) % 8, W = V.wall, fighting = V.men >= 1;
    const guns = V.eng >= 14 ? 4 : V.eng >= 7 ? 3 : V.eng >= 3 ? 2 : V.eng >= 0.8 ? 1 : 0;
    const hits = this.hits.filter((h) => (h.wall ? h.w === W && h.i < guns && fighting : fighting));
    const team = (k) => k % V.n; const crowd = Math.min(1, Math.sqrt(V.men / 170));
    let sh = 0; for (const h of hits) { const q = since(h.t + h.d); if (q < 0.3) sh += (0.3 - q) * (h.wall ? 13 : 9); }
    const boom = this.flash ? (ms - this.flash) / 1600 : 1; if (boom < 1) sh += (1 - boom) * 14;
    g.setTransform(2 / 3, 0, 0, 2 / 3, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#15101a'; g.fillRect(0, 0, 2400, 1241);
    g.translate(sh * Math.sin(t * 90), sh * Math.cos(t * 77)); g.drawImage(bg, -8, -4, 2416, 1248);
    // the castle's men
    const top = W < 2 ? [700, 116, 852, 0.92] : W < 4 ? [380, 98, 502, 0.62] : [220, 88, 331, 0.55];
    g.save(); g.beginPath(); g.rect(0, top[0], 2400, top[1]); g.clip(); for (const d of this.def[W]) { const u = Math.sin(t * P * 2 * d.sp / 8 + d.ph); if (u > -0.55) this.man(4, 2, d.x, top[2] - 14 * top[3] * Math.min(1, (u + 0.55) * 3), top[3]); } g.restore();
    for (const [x, y, s] of FIRES[W]) { for (let i = 0; i < 18; i++) { const u = (t / 4 + i / 18) % 1; this.gl('s', x + u * 75 * s + 14 * s * Math.sin(i * 2.4), y - u * 270 * s, (32 + 80 * u) * s, 0.34 * (1 - u) * Math.min(1, u * 6)); } for (let i = 0; i < 9; i++) this.flame(x + (i - 4) * 7 * s, y + (i % 3) * 4 * s, s * (1.2 + (i * 7 % 5) * 0.22), t, i * 1.9); }
    g.globalCompositeOperation = 'lighter'; for (const [x, y, s] of FIRES[W]) this.gl('f', x, y, 190 * s, 0.5 + 0.07 * Math.sin(t * P * 5 + x)); g.globalCompositeOperation = 'source-over';
    const tor = W ? TORCH_BROKEN : TORCH;
    for (const [x, y, s] of tor) this.flame(x, y, s, t, x);
    g.globalCompositeOperation = 'lighter'; for (const [x, y, s] of tor) this.gl('f', x, y - 6 * s, 74 * s, 0.5 + 0.09 * Math.sin(t * P * 6 + x)); g.globalCompositeOperation = 'source-over';
    // flags: the king's, then yours on everything you have taken
    const red = '#c8402f', F = [[1200, 58, 48, V.win ? TEAM[0] : red, 0.95, 1], [1082, 153, 46, V.win ? TEAM[team(1)] : red, 0.8, 1], [1318, 153, 46, V.win ? TEAM[team(2)] : red, 0.8, 1], [700, 862, 59, TEAM[0], 1.04, 1], [1700, 862, 59, TEAM[team(1)], 1.04, -1]];
    if (W >= 2) [320, 600, 1800, 2080].forEach((x, i) => F.push([x, 668, 60, TEAM[team(i)], 1.1, i < 2 ? 1 : -1]));
    if (W >= 4) F.push([900, 322, 50, TEAM[team(0)], 0.9, 1]);
    for (const f of F) this.flag(f, t);
    if (W === 0 && fighting) { for (const [lx, o] of [[930, 0], [1480, 0.13]]) for (let i = 0; i < 4; i++) { const u = (t / 4 + i / 4 + o) % 1; g.globalAlpha = Math.min(1, (1 - u) * 6, u * 8); this.man(team(lx < 1200 ? 1 : 2), 1, lx + 2 * Math.sin(u * 40), 1094 - u * 102, 0.62); } g.globalAlpha = 1; }
    // fighting further up the hill
    if (W >= 2 && fighting) { const [cx, w0, y0, hh, z] = W === 2 ? [1200, 420, 705, 85, 0.5] : W === 3 ? [1200, 330, 628, 60, 0.46] : [1200, 170, 486, 34, 0.4]; for (const m of this.up) if (m.z < crowd * (W === 4 ? 0.6 : 1)) { const u = Math.sin(t * P * 2 * (2 + m.tm % 2) / 8 + m.ph); this.man(team(m.tm), m.k, cx + m.x * w0 + u * 9, y0 + m.y * hh - Math.abs(Math.sin(t * P * 1.5 + m.ph)) * 5, z, 0.12 * u); } }
    // the road and the ram
    const ram = (t % 2) / 2, push = ram < 0.72 ? ram / 0.72 * 22 : 22 - (ram - 0.72) / 0.28 * 34, hitR = (t % 2) < 0.35 ? 1 - (t % 2) / 0.35 : 0;
    const ramAt = fighting && V.eng >= 0.8 && (W === 1 ? [1200, 1056, 1] : W === 3 ? [1200, 646, 0.56] : null);
    if (ramAt) { const [x, y, z] = ramAt; g.drawImage(sp, 590, 262, 200, 190, x - 66 * z, y - 124 * z + push * 0.8 * z, 132 * z, 125 * z); if (hitR) { g.globalCompositeOperation = 'lighter'; this.gl('w', x, y - 98 * z, 90 * z, 0.7 * hitR); g.globalCompositeOperation = 'source-over'; } }
    const far = W >= 2 ? 226 : 172;
    this.road.filter((m, i) => i / 20 < Math.max(0.15, crowd)).map((m) => ({ ...m, u: (m.o + t / 8) % 1 })).sort((a, b) => b.u - a.u).forEach((m) => { const y = 1236 - far * m.u, s = 1.3 - 0.72 * m.u; g.globalAlpha = Math.min(1, (1 - m.u) * 9, m.u * 12); this.man(team(m.tm), m.k, 1200 + m.l * (150 - 105 * m.u), y - Math.abs(Math.sin(m.u * 95)) * 9 * s, s, 0.08 * Math.sin(m.u * 95)); g.globalAlpha = 1; });
    this.treb.slice(0, guns).forEach(([x, y, z, f, t0]) => {
      const q = (t - t0 + 8) % 4; let a; const A = -0.76, B = -3.76;
      if (q > 3.75) a = B + (A - B) * Math.pow((q - 3.75) / 0.25, 2); else if (q < 0.5) a = A + 0.22 * Math.sin(q * 16) * (0.5 - q) * 2; else if (q < 3) { const u = (q - 0.5) / 2.5; a = A + (B - A) * u * u * (3 - 2 * u); } else a = B;
      g.save(); g.translate(x, y); g.scale(f * z, z); g.drawImage(sp, 30, 285, 220, 165, -110, -135, 220, 165);
      g.save(); g.translate(0, -120); g.rotate(a); g.drawImage(sp, 270, 285, 245, 30, -80, -15, 245, 30); g.restore();
      g.drawImage(sp, 318, 358, 48, 50, -70 * Math.cos(a) - 24, -120 - 70 * Math.sin(a) - 4, 48, 50);
      if (q > 3 || q < 0.05) { const X = 154 * Math.cos(a), Y = -120 + 154 * Math.sin(a); g.fillStyle = '#ffd37a'; g.beginPath(); g.arc(X, Y, 9, 0, 7); g.fill(); g.globalCompositeOperation = 'lighter'; this.gl('f', X, Y, 60, 0.8); }
      g.restore(); g.globalCompositeOperation = 'source-over';
    });
    // the army: as many as are really there
    const thrown = new Map();
    for (const h of hits) if (!h.wall) { const q = since(h.t + h.d); if (q < 1.1) for (const m of h.men) thrown.set(m, [q / 1.1, (m.x - h.x) / 95]); }
    for (const m of this.men) {
      if (m.z > crowd) continue; const tm = Math.min(V.n - 1, Math.floor(m.x / 2400 * V.n));
      const th = thrown.get(m), b = Math.max(0, Math.sin(t * P * 2 * m.sp / 4 + m.ph)) * 5 * m.sc;
      if (th) { const [u, d] = th; this.man(tm, m.k, m.x + d * 60 * Math.sin(u * P), m.y - 330 * u * (1 - u) * (1.2 - Math.abs(d) * 0.6), m.sc, u * P * 2 * (d < 0 ? -1 : 1)); } else this.man(tm, m.k, m.x, m.y - b, m.sc, 0.05 * Math.sin(t * P * 2 * m.sp / 4 + m.ph));
      if (m.tor && !th) { this.flame(m.x + 13 * m.sc, m.y - 50 * m.sc - b, m.sc, t, m.ph); g.globalCompositeOperation = 'lighter'; this.gl('f', m.x + 13 * m.sc, m.y - 56 * m.sc - b, 70 * m.sc, 0.5); g.globalCompositeOperation = 'source-over'; }
    }
    for (const [x, y, h, q, s, f] of this.army) this.flag([x, y, h, TEAM[Math.min(V.n - 1, Math.floor(x / 2400 * V.n))], s, f], t);
    g.strokeStyle = 'rgba(255,228,184,.85)'; g.lineWidth = 2; g.beginPath();
    if (fighting) for (const a of this.arr) { if (a.w !== W || (a.up && a.z > crowd + 0.1)) continue; const u = since(a.t) / a.d; if (u < 1) { const pt = (v) => [a.x + (a.X - a.x) * v, a.y + (a.Y - a.y) * v - a.h * 4 * v * (1 - v)], [x, y] = pt(u), [x2, y2] = pt(u + 0.02), l = Math.hypot(x2 - x, y2 - y) || 1; g.moveTo(x, y); g.lineTo(x + (x2 - x) / l * 20, y + (y2 - y) / l * 20); } } g.stroke();
    for (const h of hits) {
      const q = since(h.t);
      if (q < h.d) for (let i = 16; i >= 0; i--) { const u = (q - i * 0.022) / h.d; if (u < 0) continue; const x = h.x0 + (h.x - h.x0) * u, y = h.y0 + (h.y - h.y0) * u - h.h * 4 * u * (1 - u), k = 1 - i / 17; if (i % 3 === 0 && i) this.gl('s', x, y - i, h.r * (1 + i * 0.16), 0.3 * k); g.globalAlpha = i ? 0.6 * k * k : 1; g.fillStyle = i ? '#ff8a30' : '#fff0c0'; g.beginPath(); g.arc(x, y, h.r * (i ? 0.95 * k : 1), 0, 7); g.fill(); g.globalAlpha = 1; if (!i) { g.globalCompositeOperation = 'lighter'; this.gl('f', x, y, h.r * 10, 0.9); g.globalCompositeOperation = 'source-over'; } }
      const e = since(h.t + h.d);
      if (e < 1.5) {
        for (let i = 0; i < 6; i++) { const u = e / 1.5; this.gl('s', h.x + (i - 2.5) * 22 * (0.5 + u), h.y - u * 90 - (i % 3) * 16, 30 + 60 * u, 0.45 * (1 - u)); }
        for (const [a, v, r] of h.a) { g.globalAlpha = Math.max(0, 1 - e / 1.2); g.fillStyle = h.wall ? '#9d8a98' : '#6b4a3a'; g.fillRect(h.x + Math.cos(a) * v * e - r / 2, h.y + Math.sin(a) * v * e + 260 * e * e - r / 2, r, r); } g.globalAlpha = 1;
        if (e < 0.45) { const u = e / 0.45; g.globalCompositeOperation = 'lighter'; this.gl('w', h.x, h.y, 60 + 90 * u, 1 - u); this.gl('f', h.x, h.y, 130 + 130 * u, 1 - u); g.globalCompositeOperation = 'source-over'; }
        const d = Math.round(V.hit * h.q / (2 * guns));
        if (h.wall && d > 0) { g.globalAlpha = Math.min(1, (1.5 - e) * 2); g.font = "800 34px 'Alegreya Sans', sans-serif"; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#2a1018'; g.strokeText('-' + d, h.x, h.y - 40 - e * 55); g.fillStyle = '#ffd98a'; g.fillText('-' + d, h.x, h.y - 40 - e * 55); g.globalAlpha = 1; }
      }
    }
    for (const m of this.emb) { const u = (t / 8 * m.n + m.o) % 1; g.globalAlpha = Math.sin(u * P) * 0.85; g.fillStyle = '#ffb455'; g.beginPath(); g.arc(m.x + 34 * Math.sin(u * 6.28 + m.w), m.y - u * m.v, m.r, 0, 7); g.fill(); }
    g.globalAlpha = 1; const q = g.createLinearGradient(0, 1080, 0, 1240); q.addColorStop(0, 'rgba(14,8,18,0)'); q.addColorStop(1, 'rgba(14,8,18,.5)'); g.fillStyle = q; g.fillRect(-10, 1080, 2420, 180);
    if (V.storm) { g.fillStyle = 'rgba(20,24,48,.42)'; g.fillRect(-20, -20, 2440, 1290); g.strokeStyle = 'rgba(190,205,235,.4)'; g.lineWidth = 2; g.beginPath(); for (const [x, y, k] of this.drops) { const Y = (y + t * 1300) % 1300, X = (x - Y * 0.18 + 2600) % 2600 - 100; g.moveTo(X, Y); g.lineTo(X - 7 * k, Y + 38 * k); } g.stroke(); }
    if (boom < 1) { g.fillStyle = `rgba(255,214,140,${0.75 * (1 - boom) ** 2})`; g.fillRect(-20, -20, 2440, 1290); }
  }
}
