// A car is one mesh made of many small faces. Hits push the corner points of those faces about,
// so every dent is real geometry. Panels remember which points are theirs and can be torn off.
import * as THREE from '../../shared/vendor/three-kit.js';

const hash = (x, y, z) => { const v = Math.sin(Math.round(x * 50) * 12.9898 + Math.round(y * 50) * 78.233 + Math.round(z * 50) * 37.719) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
const col = (c) => new THREE.Color(c);
const STEEL = '#8d9299', DARK = '#23252a', RUST = '#8b4a2b', GLASS = '#1b2f3d', CHROME = '#d8dde2';

class Body {
  constructor() { this.pos = []; this.col = []; this.parts = []; }
  part(name, zone, strength, fn, o = {}) { const from = this.pos.length / 3; fn(); this.parts.push({ name, zone, strength, from, to: this.pos.length / 3, hp: strength, on: true, ...o }); }
  // a box cut into small quads; shape() bends each point, paint() colours each quad
  box(x, y, z, w, h, d, n, colour, shape, paint) {
    const [nx, ny, nz] = n, base = col(colour), P = (i, j, k) => { const p = [x + (i / nx - 0.5) * w, y + (j / ny) * h, z + (k / nz - 0.5) * d]; return shape ? shape(p, i / nx, j / ny, k / nz) : p; };
    const quad = (a, b, c, e) => { const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], k = paint ? col(paint(m) || colour) : base; for (const v of [a, b, c, a, c, e]) { this.pos.push(...v); this.col.push(k.r, k.g, k.b); } };
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { quad(P(i, ny, k), P(i, ny, k + 1), P(i + 1, ny, k + 1), P(i + 1, ny, k)); quad(P(i, 0, k), P(i + 1, 0, k), P(i + 1, 0, k + 1), P(i, 0, k + 1)); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { quad(P(i, j, nz), P(i + 1, j, nz), P(i + 1, j + 1, nz), P(i, j + 1, nz)); quad(P(i, j, 0), P(i, j + 1, 0), P(i + 1, j + 1, 0), P(i + 1, j, 0)); }
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { quad(P(nx, j, k), P(nx, j + 1, k), P(nx, j + 1, k + 1), P(nx, j, k + 1)); quad(P(0, j, k), P(0, j, k + 1), P(0, j + 1, k + 1), P(0, j + 1, k)); }
  }
  bar(x, y, z, w, h, d, c) { this.box(x, y, z, w, h, d, [1, 1, 1], c); }
}
const DIGIT = ['757', '262', '71747', '71717', '55711', '74717', '74757', '71111', '75757', '75717'].map((s, i) => (i === 0 ? '75557' : i === 1 ? '26227' : s));

export function makeCar({ colour = '#e2402c', stripe = '#f5efe0', number = 7, style = 0, up = {}, lift = 0 }) {
  const B = new Body(), L = (k) => up[k] || 0, S = [{ hood: 1.04, c0: -1.15, c1: 0.72, top: 1.62, tail: 1.04 }, { hood: 1.05, c0: -2.0, c1: 0.62, top: 1.74, tail: 1.0 }, { hood: 1.08, c0: -0.55, c1: 0.92, top: 1.78, tail: 0.9 }][style % 3];
  const side = (p) => (Math.abs(p[0]) < 0.24 ? stripe : null), dark = col(colour).multiplyScalar(0.72).getStyle();
  // the shell narrows a little towards the nose and tail
  const nose = (p) => { const k = Math.max(0, Math.abs(p[2]) - 1.35) / 0.8; p[0] *= 1 - 0.1 * k * k; if (p[1] < 0.5) p[0] *= 0.93; return p; };
  B.part('hull', null, 1e9, () => {
    B.box(0, 0.34, 0, 1.94, 0.58, 4.12, [7, 3, 16], colour, nose, (p) => (p[1] < 0.5 ? dark : Math.abs(p[0]) > 0.86 && p[1] > 0.56 && p[1] < 0.72 ? stripe : p[1] > 0.9 ? DARK : null));
    for (const sx of [-1, 1]) for (const z of [-1.32, 1.3]) B.box(sx * 0.93, 0.3, z, 0.14, 0.52, 1.02, [1, 2, 4], '#15161a');
    B.box(0, 0.88, 1.2, 1.1, 0.08, 0.9, [3, 1, 3], '#4b4f55'); // engine block, seen once the bonnet is gone
    for (const x of [-0.25, 0.25]) B.bar(x, 0.95, 1.2, 0.16, 0.05, 0.7, RUST);
  });
  B.part('bonnet', 'f', 34, () => B.box(0, S.hood - 0.03, (S.c1 + 2.02) / 2, 1.74, 0.07, 2.02 - S.c1, [6, 1, 6], colour, (p) => { p[1] -= Math.max(0, p[2] - 1.3) * 0.12; return nose(p); }, side), { hinge: [S.hood, S.c1, -1] });
  if (style % 3 !== 1) B.part('boot', 'b', 34, () => { if (style % 3 === 2) { for (const x of [-0.86, 0.86]) B.box(x, 0.9, (S.c0 - 2.02) / 2, 0.12, 0.3, 2.02 + S.c0, [1, 2, 5], colour, nose); B.box(0, 0.9, -1.98, 1.7, 0.3, 0.1, [5, 2, 1], colour); } else B.box(0, S.tail - 0.06, (S.c0 - 2.02) / 2, 1.74, 0.07, 2.02 + S.c0, [6, 1, 4], colour, nose, side); }, { hinge: [S.tail, S.c0, 1] });
  B.part('frontbumper', 'f', 20, () => { B.box(0, 0.42, 2.12, 1.86, 0.22, 0.16, [7, 1, 1], CHROME); for (const x of [-0.66, 0.66]) B.box(x, 0.68, 2.05, 0.36, 0.18, 0.08, [2, 1, 1], '#fff3c4'); B.box(0, 0.66, 2.05, 0.78, 0.22, 0.06, [3, 1, 1], DARK); });
  B.part('rearbumper', 'b', 20, () => { B.box(0, 0.42, -2.12, 1.86, 0.22, 0.16, [7, 1, 1], CHROME); for (const x of [-0.7, 0.7]) B.box(x, 0.68, -2.05, 0.34, 0.16, 0.08, [2, 1, 1], '#ff2d1c'); });
  const mid = (S.c0 + S.c1) / 2, len = S.c1 - S.c0, H = S.top - 0.9;
  const cab = (p, i, j) => { const t = j; p[0] *= 1 - 0.17 * t; p[2] = mid + (p[2] - mid) * (1 - (0.3 / Math.max(1, len / 1.9)) * t); return p; };
  B.part('cabin', null, 1e9, () => {
    B.box(0, 0.9, mid, 1.66, H, len, [5, 4, 7], colour, cab, (p) => (p[1] > S.top - 0.03 ? (Math.abs(p[0]) < 0.24 ? stripe : null) : p[1] > 0.9 + H * 0.26 && p[1] < 0.9 + H * 0.74 && (Math.abs(p[0]) < 0.5 || Math.abs(p[2] - mid) < len * 0.33) ? '#0c0e11' : null));
    const s = String(number), w = s.length * 0.52 - 0.12; [...s].forEach((d, n) => DIGIT[d].split('').forEach((row, r) => { for (let b = 0; b < 3; b++) if (+row & (4 >> b)) B.bar(-(-w / 2 + n * 0.52 + b * 0.13 + 0.06), S.top, mid + 0.28 - r * 0.13, 0.13, 0.035, 0.13, '#101114'); }));
  });
  B.part('glass', null, 24, () => {
    const g = (p, i, j) => { const q = cab([p[0], p[1], p[2]], i, (p[1] - 0.9) / H); return q; }, y = 0.9 + H * 0.24, h = H * 0.56;
    B.box(0, y, S.c1 + 0.02, 1.42, h, 0.03, [4, 2, 1], GLASS, g); B.box(0, y, S.c0 - 0.02, 1.42, h, 0.03, [4, 2, 1], GLASS, g);
    for (const sx of [-1, 1]) B.box(sx * 0.845, y, mid, 0.03, h, len * 0.8, [1, 2, 5], GLASS, g);
  });
  for (const [n, sx, z] of [['doorL', 1, 'l'], ['doorR', -1, 'r']]) B.part(n, z, 30, () => { const dz = Math.max(mid, -0.35); B.box(sx * 1.0, 0.44, dz, 0.07, 0.48, 1.25, [1, 3, 5], colour, null, (p) => (p[1] > 0.58 && p[1] < 0.74 ? stripe : null)); B.bar(sx * 1.045, 0.8, dz - 0.4, 0.03, 0.05, 0.2, DARK); }, { hinge: 'door', sx });
  for (const [n, sx, z] of [['wingL', 1, 'l'], ['wingR', -1, 'r']]) B.part(n, z, 46, () => { for (const wz of [1.3, -1.32]) B.box(sx * 0.98, 0.76, wz, 0.12, 0.13, 1.08, [1, 1, 5], dark, (p, i, j, k) => { p[1] -= Math.abs(k - 0.5) ** 2 * 0.5; return p; }); });

  // ---- what the garage bolts on ----
  if (L('ram')) B.part('ram', 'f', 60 + L('ram') * 40, () => {
    if (L('ram') === 1) { for (const y of [0.42, 0.72, 1.0]) B.box(0, y, 2.32, 1.7, 0.09, 0.1, [6, 1, 1], STEEL); for (const x of [-0.6, 0.6]) B.bar(x, 0.36, 2.28, 0.1, 0.74, 0.12, STEEL); } else {
      B.box(0, 0.24, 2.4, 2.1, 0.72, 0.16, [8, 3, 1], STEEL, (p) => { p[2] += 0.42 * (1 - Math.abs(p[0]) / 1.05) - (p[1] - 0.24) * 0.35; return p; }, (p) => (Math.floor((p[0] + p[1] + 9) * 2.6) % 2 ? '#e8b21e' : null));
      if (L('ram') === 3) for (const x of [-0.85, -0.45, 0, 0.45, 0.85]) B.box(x, 0.44, 2.82 - Math.abs(x) * 0.42, 0.16, 0.16, 0.6, [1, 1, 3], CHROME, (p, i, j, k) => { p[0] = x + (p[0] - x) * (1 - k * 0.95); p[1] = 0.52 + (p[1] - 0.52) * (1 - k * 0.95); return p; });
    }
  });
  if (L('sides')) for (const sx of [-1, 1]) B.part(sx > 0 ? 'plateL' : 'plateR', sx > 0 ? 'l' : 'r', 50 + L('sides') * 35, () => {
    B.box(sx * 1.13, 0.36, 0, 0.08, 0.34 + L('sides') * 0.1, 1.55 + L('sides') * 0.12, [1, 3, 6], L('sides') > 1 ? '#70757c' : RUST); for (const z of [-0.65, 0, 0.65]) B.bar(sx * 1.19, 0.56, z, 0.05, 0.08, 0.08, CHROME);
    if (L('sides') === 3) for (const z of [-0.45, 0, 0.45]) B.box(sx * 1.36, 0.42, z, 0.44, 0.14, 0.14, [3, 1, 1], CHROME, (p, i) => { const k = sx > 0 ? i : 1 - i; p[1] = 0.49 + (p[1] - 0.49) * (1 - k * 0.95); p[2] = z + (p[2] - z) * (1 - k * 0.95); return p; });
  });
  if (L('rear')) B.part('rearguard', 'b', 50 + L('rear') * 35, () => {
    B.box(0, 0.32, -2.32, 1.96, 0.3 + L('rear') * 0.12, 0.12, [7, 2, 1], L('rear') > 1 ? '#70757c' : RUST, null, (p) => (L('rear') > 1 && Math.floor((p[0] + 9) * 2.4) % 2 ? '#e8b21e' : null));
    if (L('rear') === 3) for (const x of [-0.7, 0, 0.7]) B.box(x, 0.46, -2.6, 0.15, 0.15, 0.5, [1, 1, 3], CHROME, (p, i, j, k) => { const q = 1 - k; p[0] = x + (p[0] - x) * (1 - q * 0.95); p[1] = 0.53 + (p[1] - 0.53) * (1 - q * 0.95); return p; });
  });
  if (L('cage')) B.part('cage', null, 1e9, () => {
    const c = L('cage') > 1 ? '#e8b21e' : STEEL; for (const z of [S.c0 + 0.32, S.c1 - 0.34]) { B.box(0, S.top + 0.05, z, 1.6, 0.09, 0.09, [5, 1, 1], c); for (const x of [-0.84, 0.84]) B.box(x, 0.88, z, 0.09, S.top - 0.8, 0.09, [1, 4, 1], c); }
    if (L('cage') > 1) for (const x of [-0.76, 0.76]) B.box(x, S.top + 0.05, mid, 0.09, 0.09, len - 0.6, [1, 1, 5], c);
    if (L('cage') > 2) for (const x of [-0.45, -0.15, 0.15, 0.45]) B.box(x, 1.02, S.c1 + 0.03, 0.06, H * 0.74, 0.06, [1, 3, 1], STEEL, cab);
  });
  if (L('engine')) B.part('blower', 'f', 44, () => { const y = S.hood + 0.03; B.box(0, y, 1.28, 0.56, 0.14 + L('engine') * 0.07, 0.7, [2, 1, 3], CHROME); if (L('engine') > 1) { B.box(0, y + 0.28, 1.34, 0.66, 0.2, 0.42, [2, 1, 2], '#d6331f'); B.bar(0, y + 0.32, 1.56, 0.54, 0.12, 0.03, DARK); } if (L('engine') > 2) for (const sx of [-1, 1]) for (const z of [0.95, 1.2, 1.45]) B.box(sx * 0.72, y + 0.02, z, 0.5, 0.1, 0.1, [2, 1, 1], CHROME, (p) => { p[1] += Math.abs(p[0]) * 0.22; return p; }); });
  if (L('bottle')) B.part('bottle', 'b', 60, () => { for (let i = 0; i < L('bottle'); i++) B.box(-0.42 + i * 0.42, S.tail + 0.03, -1.6, 0.28, 0.26, 0.74, [2, 2, 3], '#2f7fe0', null, (p) => (p[2] > -1.4 ? CHROME : null)); });
  if (lift) for (let i = 1; i < B.pos.length; i += 3) B.pos[i] += lift;

  const geo = new THREE.BufferGeometry(), rest = new Float32Array(B.pos), pos = new THREE.BufferAttribute(new Float32Array(B.pos), 3), colr = new THREE.BufferAttribute(new Float32Array(B.col), 3);
  pos.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', pos); geo.setAttribute('color', colr); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 4);
  const mesh = new THREE.Mesh(geo, SHELL); mesh.castShadow = mesh.receiveShadow = true;
  const scrape = col('#77706a');

  function eachPart(p, fn) { for (let i = p.from; i < p.to; i++) fn(i, i * 3); }
  // push in everything near the hit, crumple it, scrape the paint, then see what comes loose
  function dent(lx, ly, lz, dx, dz, power, zone, roof) {
    const P = pos.array, C = colr.array, deep = Math.min(0.62, 0.035 * power), rad = 0.75 + Math.min(1.25, power * 0.062), off = []; let changed = false;
    for (const p of B.parts) {
      if (!p.on) continue;
      eachPart(p, (i, j) => {
        const x = P[j] - lx, y = (P[j + 1] - ly) * 0.75, z = P[j + 2] - lz, d = Math.sqrt(x * x + y * y + z * z); if (d > rad) return;
        const k = (1 - d / rad) ** 1.4, rx = rest[j], ry = rest[j + 1], rz = rest[j + 2], n1 = hash(rx, ry, rz), n2 = hash(rz, rx, ry), n3 = hash(ry, rz, rx), have = Math.hypot(P[j] - rx, P[j + 1] - ry, P[j + 2] - rz), cr = deep * 0.34 * k * Math.max(0, 1 - have / 0.42);
        let nx = P[j] + dx * deep * k + n1 * cr, ny = P[j + 1] + (roof ? -deep * k * 0.9 : (ry > 0.85 ? 0.22 : -0.05) * deep * k * (0.8 + n2 * 0.4)) + n2 * cr * 0.6, nz = P[j + 2] + dz * deep * k + n3 * cr;
        const ox = nx - rx, oy = ny - ry, oz = nz - rz, o = Math.sqrt(ox * ox + oy * oy + oz * oz), m = 0.72; if (o > m) { nx = rx + ox / o * m; ny = ry + oy / o * m; nz = rz + oz / o * m; } if (ny < 0.12) ny = 0.12;
        P[j] = nx; P[j + 1] = ny; P[j + 2] = nz; const f = Math.min(0.75, k * power * 0.035); if (n1 > -0.2) { C[j] += (scrape.r - C[j]) * f; C[j + 1] += (scrape.g - C[j + 1]) * f; C[j + 2] += (scrape.b - C[j + 2]) * f; } changed = true;
      });
      if (p.strength < 1e8 && (p.zone === zone || p.name === 'glass' || roof)) {
        p.hp -= power * (p.name === 'glass' ? 1 : p.zone === zone ? 1.15 : 0.4); if (p.hp <= 0) off.push(p); else if (p.hinge && !p.bent && p.hp < p.strength * 0.55) { p.bent = true; bend(p); }
      }
    }
    if (changed) { pos.needsUpdate = colr.needsUpdate = true; } return off;
  }
  function bend(p) { // a panel springs open on its hinge before it goes altogether
    const P = pos.array; eachPart(p, (i, j) => {
      if (p.hinge === 'door') { const z = P[j + 2] - 0.3, a = 0.42, x = P[j] - p.sx; P[j] = p.sx + x * Math.cos(a) - z * p.sx * Math.sin(a) * 1; P[j + 2] = 0.3 + z * Math.cos(a); return; }
      const [hy, hz, sg] = p.hinge, a = 0.34, y = P[j + 1] - hy, z = P[j + 2] - hz; P[j + 1] = hy + y * Math.cos(a) + Math.abs(z) * Math.sin(a); P[j + 2] = hz + z * Math.cos(a) + sg * y * Math.sin(a);
    });
  }
  // cut a panel out of the car and hand it back as loose scrap
  function tear(p) {
    const P = pos.array, C = colr.array, n = p.to - p.from, a = new Float32Array(n * 3), c = new Float32Array(n * 3); let mx = 0, my = 0, mz = 0; p.on = false;
    eachPart(p, (i, j) => { mx += P[j]; my += P[j + 1]; mz += P[j + 2]; }); mx /= n; my /= n; mz /= n;
    eachPart(p, (i, j) => { const q = (i - p.from) * 3; a[q] = P[j] - mx; a[q + 1] = P[j + 1] - my; a[q + 2] = P[j + 2] - mz; c[q] = C[j]; c[q + 1] = C[j + 1]; c[q + 2] = C[j + 2]; P[j] = P[j + 1] = P[j + 2] = 0; if (p.name !== 'glass') P[j + 1] = 0.4; });
    pos.needsUpdate = true; if (p.name === 'glass') return { glass: true, at: [mx, my, mz] };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(g, SHELL); m.castShadow = true; return { mesh: m, at: [mx, my, mz], name: p.name };
  }
  function burn() { const C = colr.array; for (let j = 0; j < C.length; j += 3) { const k = 0.05 + 0.05 * Math.abs(hash(rest[j], rest[j + 1], rest[j + 2])); C[j] = C[j] * 0.13 + k; C[j + 1] = C[j + 1] * 0.11 + k * 0.85; C[j + 2] = C[j + 2] * 0.1 + k * 0.75; } colr.needsUpdate = true; }
  function mend(k) { const P = pos.array; for (let j = 0; j < P.length; j++) P[j] += (rest[j] - P[j]) * k; for (const p of B.parts) if (!p.on) eachPart(p, (i, j) => { P[j] = 0; P[j + 1] = p.name === 'glass' ? 0 : 0.4; P[j + 2] = 0; }); else p.hp = Math.min(p.strength, p.hp + p.strength * k); pos.needsUpdate = true; }
  return { mesh, parts: B.parts, dent, tear, burn, mend, wheel: { r: 0.42 + 0.03 * L('tyres'), w: 0.34 + 0.05 * L('tyres') }, count: B.pos.length / 9 };
}
export const SHELL = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide });
