// The 3D board: a space station seen from above at an angle. Draws whatever it is told
// (owners, buildings, pieces) and plays the dice and movement animations. No game rules here.
import * as THREE from '../../shared/vendor/three-kit.js';
import { TILES, COLORS } from '../../orbit-estates/js/board.js';

const { RoomEnvironment, RoundedBoxGeometry, mergeGeometries } = THREE;

const W = 1.16, D = 2.15, L = 9 * W + 2 * D, H = L / 2, TOP = 0.2;
const TXT = 0.98, BAND = 0.13;            // depth of the lettered part and the colour band
const TAU = Math.PI * 2;

// ---------- materials ----------
const mats = {};
const std = (key, o) => (mats[key] ||= new THREE.MeshStandardMaterial(o));
const metal = (c, r = 0.45, m = 0.55) => std(`m${c}${r}${m}`, { color: c, roughness: r, metalness: m });
const matte = (c) => std(`t${c}`, { color: c, roughness: 0.8, metalness: 0.05 });
const glow = (c, i = 1.6) => std(`g${c}${i}`, { color: '#05070c', emissive: c, emissiveIntensity: 0.62 + i * 0.22, roughness: 0.6 });
const glass = (c) => std(`l${c}`, { color: c, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.34, depthWrite: false, envMapIntensity: 1.8 });
const HULL = '#46566f', DARK = '#222d40', PALE = '#c9d3e2', WARM = '#ffd08a', TEAL = '#4fd1c5';

// ---------- small builder: collects parts, bakes them into one mesh per material ----------
class Kit {
  constructor() { this.parts = new Map(); this.stack = [new THREE.Matrix4()]; }
  at(x, y, z, fn, ry = 0, s = 1) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
    this.stack.push(this.stack.at(-1).clone().multiply(m)); fn(this); this.stack.pop(); return this;
  }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    g.applyMatrix4(this.stack.at(-1));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g); return this;
  }
  box(m, x, y, z, w, h, d, r = 0.03, ry = 0) { return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y + h / 2, z, 0, ry); }
  cyl(m, x, y, z, r1, r2, h, n = 24) { return this.add(new THREE.CylinderGeometry(r1, r2, h, n), m, x, y + h / 2, z); }
  ball(m, x, y, z, r, sy = 1) { return this.add(new THREE.SphereGeometry(r, 24, 16), m, x, y, z, 0, 0, 0, 1, sy, 1); }
  dome(m, x, y, z, r, sy = 1) { return this.add(new THREE.SphereGeometry(r, 26, 12, 0, TAU, 0, Math.PI / 2), m, x, y, z, 0, 0, 0, 1, sy, 1); }
  ring(m, x, y, z, r, t, flat = true) { return this.add(new THREE.TorusGeometry(r, t, 8, 40), m, x, y, z, flat ? Math.PI / 2 : 0); }
  bake() {
    const g = new THREE.Group();
    for (const [mat, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = !mat.transparent; mesh.receiveShadow = !mat.transparent; g.add(mesh);
    }
    return g;
  }
}
const kit = (fn) => { const k = new Kit(); fn(k); return k.bake(); };

// ---------- district props (what stands on an empty plot) ----------
const PROPS = {
  brown(k) {
    k.box(metal('#8a5a3c', 0.8, 0.4), -0.2, 0, 0.02, 0.36, 0.26, 0.4, 0.04, 0.3); k.box(metal('#6d6f78', 0.7), 0.16, 0, 0.12, 0.3, 0.16, 0.26, 0.03, -0.4);
    k.box(metal('#a7683f', 0.8, 0.4), -0.14, 0.26, 0, 0.22, 0.14, 0.26, 0.03, -0.5); k.cyl(metal('#4b505c'), 0.26, 0, -0.24, 0.05, 0.07, 0.72);
    k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 8), metal('#e0a23c'), 0.05, 0.72, -0.24, 0, 0, Math.PI / 2 - 0.12); k.box(metal('#e0a23c'), -0.22, 0.44, -0.24, 0.12, 0.12, 0.12);
  },
  lblue(k) {
    for (const x of [-0.27, 0, 0.27]) { k.cyl(metal(PALE), x, 0, 0, 0.13, 0.13, 0.08); k.cyl(std('kelp', { color: '#3fae7c', roughness: 0.6 }), x, 0.08, 0, 0.07, 0.1, 0.34); k.cyl(glass('#8fdcff'), x, 0.08, 0, 0.12, 0.12, 0.5); k.cyl(metal(PALE), x, 0.56, 0, 0.13, 0.13, 0.06); }
    k.box(metal('#7cc7e8'), 0, 0.02, -0.26, 0.8, 0.07, 0.07);
  },
  pink(k) {
    k.box(matte('#3a2350'), 0, 0, 0, 0.72, 0.36, 0.44, 0.04); k.box(glow('#ff62c4', 1.5), 0, 0.12, 0.23, 0.5, 0.12, 0.02, 0.005); k.box(matte('#24183a'), 0.1, 0.36, -0.06, 0.4, 0.34, 0.28, 0.03);
    k.ring(glow('#ff62c4', 1.5), -0.2, 0.56, 0.02, 0.14, 0.022, false); k.box(glow('#6ee7ff', 1.4), 0.1, 0.5, 0.09, 0.28, 0.07, 0.02, 0.005);
  },
  orange(k) {
    const c = ['#f29a4a', '#d96b3b', '#5d8fb8', '#e9b44c'];
    [[-0.22, 0, 0.1], [0.22, 0, 0.1], [-0.22, 0, -0.18], [0.22, 0, -0.18], [-0.1, 0.2, -0.04], [0.26, 0.2, -0.16]].forEach(([x, y, z], i) => { k.box(metal(c[i % 4], 0.6, 0.25), x, y, z, 0.4, 0.19, 0.22, 0.015); k.box(metal(DARK), x, y + 0.03, z + 0.112, 0.3, 0.13, 0.006, 0.002); });
  },
  red(k) {
    for (const x of [-0.24, 0.24]) { k.cyl(metal(PALE), x, 0, 0, 0.03, 0.05, 0.34); k.add(new RoundedBoxGeometry(0.42, 0.025, 0.5, 1, 0.01), std('solar', { color: '#1d3f94', roughness: 0.18, metalness: 0.6 }), x, 0.38, 0, 0.5); k.add(new RoundedBoxGeometry(0.44, 0.018, 0.52, 1, 0.008), metal('#e5534b'), x, 0.365, 0, 0.5); }
  },
  yellow(k) {
    const g = std('gold', { color: '#f0b93a', roughness: 0.28, metalness: 0.85 });
    [[-0.16, 0.18, 0, 0.24], [0.2, 0.13, 0.1, 0.17], [0.12, 0.12, -0.22, 0.15]].forEach(([x, y, z, r], i) => k.add(new THREE.IcosahedronGeometry(r, 0), i ? g : metal('#7a6a55', 0.9, 0.1), x, y, z, i, i * 2));
    k.add(new THREE.OctahedronGeometry(0.09), g, -0.1, 0.39, 0.05); k.add(new THREE.OctahedronGeometry(0.07), g, -0.27, 0.31, 0.12);
  },
  green(k) {
    const leaf = [matte('#3f9e5f'), matte('#5fc27c'), matte('#2f8452')];
    k.cyl(matte('#6b4a34'), 0, 0, 0, 0.42, 0.44, 0.06, 32); k.cyl(matte('#3b7d4c'), 0, 0.05, 0, 0.4, 0.4, 0.03, 32);
    [[-0.18, 0.04, 0.17], [0.16, 0.14, 0.13], [0.06, -0.18, 0.2]].forEach(([x, z, r], i) => { k.cyl(matte('#7a5539'), x, 0.05, z, 0.025, 0.035, 0.2, 8); k.add(new THREE.IcosahedronGeometry(r, 1), leaf[i], x, 0.26 + r * 0.6, z); });
  },
  dblue(k) {
    k.cyl(metal(PALE), 0, 0, 0, 0.34, 0.4, 0.16, 8); k.cyl(metal('#3d5cc4'), 0, 0.16, 0, 0.24, 0.3, 0.14, 8); k.box(glow('#bcd4ff', 1.2), 0, 0.2, 0.27, 0.3, 0.05, 0.02, 0.005);
    k.cyl(metal(PALE), 0, 0.3, 0, 0.03, 0.04, 0.2); k.add(new THREE.SphereGeometry(0.25, 24, 10, 0, TAU, 0, 1), metal('#e8eef8', 0.3), 0, 0.77, -0.06, Math.PI - 0.75); k.ball(glow('#7fa2ff', 2), 0.02, 0.68, 0.1, 0.035);
  },
};

function building(set, level) {
  const c = COLORS[set];
  return kit((k) => {
    if (!level) return PROPS[set](k);
    if (level < 5) {
      const spots = [[-0.25, 0.22], [0.25, 0.22], [-0.25, -0.24], [0.25, -0.24]];
      for (let i = 0; i < level; i++) {
        const [x, z] = spots[i];
        k.cyl(metal(PALE), x, 0, z, 0.225, 0.24, 0.08, 28); k.ring(glow(c, 1), x, 0.08, z, 0.215, 0.018);
        k.cyl(metal(c, 0.5, 0.2), x - 0.05, 0.08, z, 0.07, 0.08, 0.17, 12); k.box(glow(WARM, 1.2), x + 0.08, 0.08, z + 0.02, 0.07, 0.1, 0.08, 0.01);
        k.dome(glass('#bfe6ff'), x, 0.08, z, 0.21, 1.15); k.ball(metal(PALE), x, 0.325, z, 0.022);
      }
      if (level < 4) for (let i = level; i < 4; i++) k.ring(metal('#5c6f8f'), spots[i][0], 0.012, spots[i][1], 0.2, 0.01);
    } else {
      k.cyl(metal(PALE), 0, 0, 0, 0.46, 0.5, 0.1, 8);
      [[0.36, 0.42], [0.29, 0.42], [0.22, 0.42], [0.15, 0.3]].reduce((y, [r, h]) => {
        k.cyl(metal('#33415c', 0.35, 0.6), 0, y, 0, r * 0.92, r, h, 8);
        for (let j = 0; j < 3; j++) k.cyl(glow(WARM, 1), 0, y + 0.08 + j * h * 0.27, 0, r * 0.95, r * 0.965, 0.025, 8);
        k.cyl(glow(c, 1.1), 0, y + h, 0, r * 0.98, r * 0.98, 0.035, 8); return y + h + 0.035;
      }, 0.1);
      k.cyl(metal(PALE), 0, 1.8, 0, 0.012, 0.03, 0.36, 8); k.ball(glow(c, 2.4), 0, 2.18, 0, 0.045);
    }
  });
}

const freighter = () => kit((k) => {
  k.box(metal('#dfe6f0', 0.4), 0, 0.02, 0.1, 0.42, 0.26, 1.0, 0.1); k.box(metal('#33415c'), 0, 0.26, 0.34, 0.26, 0.12, 0.26, 0.05); k.box(glow('#8fe9ff', 1.2), 0, 0.3, 0.47, 0.2, 0.05, 0.02, 0.005);
  for (const x of [-0.31, 0.31]) { k.box(metal('#f29a4a', 0.6, 0.3), x, 0.04, 0.04, 0.17, 0.18, 0.52, 0.03); k.add(new THREE.CylinderGeometry(0.085, 0.1, 0.34, 16), metal('#5a6a86'), x * 0.75, 0.13, -0.46, Math.PI / 2); k.add(new THREE.CylinderGeometry(0.075, 0.03, 0.12, 16), glow('#6fd6ff', 2.2), x * 0.75, 0.13, -0.66, Math.PI / 2); }
});

const SPECIAL = {
  signal(k) { k.cyl(metal(DARK), 0, 0, 0, 0.3, 0.36, 0.1); k.cyl(metal(PALE), 0, 0.1, 0, 0.025, 0.05, 0.5); k.ball(glow('#c39bff', 2), 0, 0.64, 0, 0.07); for (const r of [0.16, 0.26]) k.ring(glow('#c39bff', 1.4), 0, 0.64, 0, r, 0.014); },
  cargo(k) { k.box(metal('#7cc7e8', 0.5, 0.3), 0, 0.03, 0, 0.5, 0.4, 0.42, 0.04, 0.35); k.box(metal('#e9b44c', 0.4), 0, 0.02, 0, 0.53, 0.42, 0.1, 0.02, 0.35); k.box(metal('#e9b44c', 0.4), 0, 0.02, 0, 0.1, 0.425, 0.45, 0.02, 0.35); },
  tax(k) { for (let i = 0; i < 5; i++) k.cyl(std('coin', { color: '#e9c15a', roughness: 0.3, metalness: 0.85 }), -0.14, i * 0.07, 0.02, 0.18, 0.18, 0.055, 28); for (let i = 0; i < 3; i++) k.cyl(mats.coin, 0.24, i * 0.07, 0.1, 0.15, 0.15, 0.055, 28); },
  reactor(k) { k.cyl(metal(DARK), 0, 0, 0, 0.36, 0.4, 0.12); k.cyl(glow('#f2cc4a', 1.5), 0, 0.12, 0, 0.13, 0.13, 0.5); k.cyl(glass('#ffe9a8'), 0, 0.12, 0, 0.2, 0.2, 0.5); for (const y of [0.18, 0.37, 0.56]) k.ring(metal(PALE), 0, y, 0, 0.24, 0.03); k.cyl(metal(PALE), 0, 0.62, 0, 0.14, 0.24, 0.1); },
  oxygen(k) { for (const [x, z, r] of [[-0.2, 0.06, 0.2], [0.22, 0.1, 0.16], [0.08, -0.22, 0.18]]) { k.cyl(metal(DARK), x, 0, z, r * 0.6, r * 0.8, 0.1); k.ball(metal('#a9def2', 0.25, 0.3), x, 0.1 + r * 0.9, z, r); k.ring(metal(PALE), x, 0.1 + r * 0.9, z, r, 0.015); } },
};
const CORNER = {
  launch(k) {
    k.cyl(metal(DARK), 0, 0, 0, 0.72, 0.78, 0.08, 36); k.ring(glow(TEAL, 1.4), 0, 0.09, 0, 0.62, 0.02); k.box(metal('#b14b3e'), -0.42, 0.06, -0.2, 0.14, 1.25, 0.14, 0.02);
    for (const y of [0.4, 0.85]) k.box(metal('#b14b3e'), -0.25, y, -0.12, 0.3, 0.05, 0.06, 0.01, -0.5);
    k.cyl(metal('#f1f4f9', 0.35, 0.2), 0, 0.2, 0, 0.17, 0.2, 0.8); k.add(new THREE.ConeGeometry(0.17, 0.36, 24), metal('#e5534b', 0.4, 0.2), 0, 1.18, 0); k.ball(glow('#8fe9ff', 1.2), 0.05, 0.78, 0.15, 0.06);
    for (let i = 0; i < 4; i++) k.add(new RoundedBoxGeometry(0.03, 0.3, 0.2, 1, 0.01), metal('#e5534b', 0.4, 0.2), Math.cos(i * TAU / 4 + 0.7) * 0.23, 0.27, Math.sin(i * TAU / 4 + 0.7) * 0.23, 0, Math.PI / 2 - i * TAU / 4 - 0.7);
    k.cyl(metal('#4b505c'), 0, 0.08, 0, 0.1, 0.14, 0.12);
  },
  airlock(k) {
    k.box(metal('#5b6a83'), 0, 0, 0, 1.25, 0.12, 1.25, 0.04); k.cyl(glass('#ffb59f'), 0, 0.12, 0, 0.48, 0.48, 0.66, 36); for (const y of [0.13, 0.78]) k.ring(metal('#f0a08c', 0.4, 0.4), 0, y, 0, 0.5, 0.05);
    for (let i = 0; i < 12; i++) k.cyl(metal(PALE), Math.cos(i * TAU / 12) * 0.49, 0.12, Math.sin(i * TAU / 12) * 0.49, 0.022, 0.022, 0.66, 8); k.cyl(metal(DARK), 0, 0.8, 0, 0.3, 0.42, 0.1); k.ball(glow('#ff7a5c', 2), 0, 0.94, 0, 0.07);
  },
  lounge(k) {
    k.cyl(metal(PALE), 0, 0, 0, 0.74, 0.78, 0.1, 40); k.cyl(matte('#58406f'), 0, 0.1, 0, 0.66, 0.66, 0.02, 40); k.cyl(glow('#48d6e6', 0.7), 0.12, 0.11, 0.1, 0.3, 0.3, 0.03, 32);
    for (const [x, z] of [[-0.35, -0.15], [-0.1, -0.42], [-0.32, 0.25]]) { k.cyl(matte('#7a5539'), x, 0.1, z, 0.02, 0.03, 0.26, 8); k.add(new THREE.IcosahedronGeometry(0.13, 1), matte('#5fc27c'), x, 0.42, z); }
    k.ball(glow('#f2cc4a', 1.2), 0.32, 0.42, -0.25, 0.11); k.dome(glass('#ffe9b0'), 0, 0.1, 0, 0.68, 0.9); k.ring(glow('#f2cc4a', 1.1), 0, 0.11, 0, 0.7, 0.025);
  },
  breach(k) {
    k.box(metal('#4a2630', 0.6), 0, 0, 0, 1.25, 0.12, 1.25, 0.04);
    for (let i = 0; i < 6; i++) k.box(i % 2 ? matte('#f2cc4a') : matte('#1a1f2b'), -0.5 + i * 0.2, 0.12, 0.5, 0.18, 0.1, 0.14, 0.02);
    for (const x of [-0.36, 0.36]) { k.box(metal(PALE), x, 0.12, -0.06, 0.2, 0.75, 0.24, 0.03); k.cyl(glow('#ff3b30', 2.4), x, 0.87, -0.06, 0.07, 0.08, 0.12); }
    for (const y of [0.24, 0.42, 0.6]) k.box(glow('#ff4d42', 1.6), 0, y, -0.06, 0.54, 0.03, 0.03, 0.01);
  },
};

// ---------- player pieces ----------
const PIECES = {
  comet(k, c) { k.ball(metal(c, 0.35, 0.1), 0.14, 0.5, 0, 0.21); k.cyl(metal(PALE), 0.14, 0.1, 0, 0.02, 0.03, 0.2, 8); k.add(new THREE.ConeGeometry(0.2, 0.75, 20, 1, true), glass(c), -0.2, 0.66, 0, 0, 0, 1.12); k.add(new THREE.ConeGeometry(0.1, 0.62, 16), glow('#ffffff', 0.8), -0.14, 0.63, 0, 0, 0, 1.12); },
  rocket(k, c) { k.cyl(metal('#f1f4f9', 0.3, 0.2), 0, 0.24, 0, 0.15, 0.18, 0.46); k.add(new THREE.ConeGeometry(0.15, 0.32, 24), metal(c, 0.35, 0.25), 0, 0.86, 0); k.ball(glow('#8fe9ff', 1.3), 0, 0.56, 0.14, 0.06); for (let i = 0; i < 3; i++) k.add(new RoundedBoxGeometry(0.035, 0.28, 0.2, 1, 0.01), metal(c, 0.35, 0.25), Math.cos(i * TAU / 3) * 0.2, 0.26, Math.sin(i * TAU / 3) * 0.2, 0, Math.PI / 2 - i * TAU / 3); k.cyl(metal(DARK), 0, 0.14, 0, 0.1, 0.13, 0.1); },
  ufo(k, c) { k.add(new THREE.SphereGeometry(0.36, 32, 16), metal(c, 0.3, 0.5), 0, 0.5, 0, 0, 0, 0, 1, 0.3, 1); k.ring(metal(PALE), 0, 0.5, 0, 0.35, 0.025); k.dome(glass('#d8f3ff'), 0, 0.56, 0, 0.19); k.ball(glow('#7dffb0', 0.9), 0, 0.63, 0, 0.08); for (let i = 0; i < 8; i++) k.ball(glow(WARM, 2), Math.cos(i * TAU / 8) * 0.28, 0.44, Math.sin(i * TAU / 8) * 0.28, 0.026); k.cyl(glass(c), 0, 0.06, 0, 0.12, 0.24, 0.36); },
  helmet(k, c) { k.cyl(metal(c, 0.4, 0.2), 0, 0.12, 0, 0.17, 0.25, 0.24); k.ball(metal('#f1f4f9', 0.3, 0.15), 0, 0.56, 0, 0.27); k.add(new THREE.SphereGeometry(0.2, 24, 16), std('visor', { color: '#e8a63a', roughness: 0.08, metalness: 0.9 }), 0, 0.57, 0.11, 0, 0, 0, 1, 0.78, 0.95); k.ring(metal(c, 0.4, 0.2), 0, 0.35, 0, 0.2, 0.035); for (const x of [-0.27, 0.27]) k.add(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16), metal(c, 0.4, 0.2), x, 0.56, 0, 0, 0, Math.PI / 2); },
  satellite(k, c) { k.box(metal(c, 0.4, 0.4), 0, 0.4, 0, 0.2, 0.3, 0.2, 0.03); for (const x of [-0.34, 0.34]) { k.box(std('solar', { color: '#1d3f94', roughness: 0.18, metalness: 0.6 }), x, 0.42, 0, 0.34, 0.24, 0.025, 0.008); } k.cyl(metal(PALE), 0, 0.12, 0, 0.02, 0.03, 0.3, 8); k.add(new THREE.SphereGeometry(0.15, 20, 8, 0, TAU, 0, 1), metal('#f1f4f9', 0.3), 0, 0.62, 0.12, Math.PI / 2 - 0.2); k.cyl(metal(PALE), 0, 0.55, 0, 0.012, 0.012, 0.3, 8); k.ball(glow(c, 2), 0, 0.87, 0, 0.03); },
  moon(k, c) { k.ball(metal(c, 0.85, 0), 0, 0.48, 0, 0.3); for (const [a, b, r] of [[0.3, 0.3, 0.2], [1.2, 0.1, 0.16], [-0.5, -0.2, 0.18], [0.5, -0.45, 0.15], [2, 0.5, 0.2]]) { const v = new THREE.Vector3().setFromSphericalCoords(0.307 - r, Math.PI / 2 - b, a); k.ball(metal(c, 1, 0.3), v.x, 0.48 + v.y, v.z, r); } k.cyl(metal(DARK), 0, 0.1, 0, 0.08, 0.15, 0.12); },
  alien(k, c) { k.cyl(metal(DARK), 0, 0.1, 0, 0.09, 0.2, 0.16); k.add(new THREE.SphereGeometry(0.27, 28, 20), metal(c, 0.5, 0.05), 0, 0.54, 0, 0, 0, 0, 1, 1.12, 0.9); for (const s of [-1, 1]) { k.add(new THREE.SphereGeometry(0.09, 16, 12), std('eye', { color: '#0b0f18', roughness: 0.05 }), s * 0.11, 0.54, 0.2, 0, 0, s * 0.5, 0.75, 1.2, 0.5); k.add(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), metal(c, 0.5, 0.05), s * 0.12, 0.9, 0, 0, 0, -s * 0.35); k.ball(glow(c, 1.6), s * 0.155, 1.0, 0, 0.035); } },
  planet(k, c) { k.ball(metal(c, 0.6, 0.05), 0, 0.5, 0, 0.23); k.add(new THREE.TorusGeometry(0.36, 0.035, 8, 48), metal('#f2cc4a', 0.35, 0.5), 0, 0.5, 0, Math.PI / 2 - 0.35, 0.2, 0, 1, 1, 0.5); k.cyl(metal(DARK), 0, 0.1, 0, 0.05, 0.14, 0.18); },
};
function piece(kind, colour) {
  return kit((k) => { k.cyl(metal(DARK), 0, 0, 0, 0.27, 0.3, 0.06, 32); k.ring(glow(colour, 1.5), 0, 0.07, 0, 0.26, 0.022); k.cyl(metal('#5a6a86'), 0, 0.05, 0, 0.23, 0.25, 0.05, 32); (PIECES[kind] || PIECES.comet)(k, colour); });
}

// ---------- lettering ----------
function label(lines, w, d, { size = 40, colour = '#eef3fb', sub, subColour = '#f2cc4a' } = {}) {
  const px = 256, c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(d * px);
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  const F = (s) => `700 ${s}px "Space Grotesk", "Arial Narrow", Arial, sans-serif`;
  let s = size; const fit = () => Math.max(...lines.map((t) => { g.font = F(s); return g.measureText(t).width; })) > c.width * 0.9;
  while (fit()) s -= 1;
  const lh = s * 1.08, sh = sub ? 44 * 1.15 : 0; let y = (c.height - lh * lines.length - sh) / 2 + lh / 2;
  g.fillStyle = colour; for (const t of lines) { g.fillText(t, c.width / 2, y); y += lh; }
  if (sub) { g.font = F(44); g.fillStyle = subColour; g.fillText(sub, c.width / 2, y + 6); }
  const tx = new THREE.CanvasTexture(c); tx.anisotropy = 8; tx.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false }));
  return m;
}
const split = (n) => { const w = n.toUpperCase().split(' '); return w.length > 2 ? [w[0], w.slice(1).join(' ')] : w; };

function hullTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); let r = 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#2b3850'; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 128) for (let x = 0; x < 1024;) { const w = 64 * (1 + Math.floor(R() * 3)); const v = Math.floor(R() * 16); g.fillStyle = `rgb(${36 + v},${48 + v},${70 + v})`; g.fillRect(x + 2, y + 2, w - 4, 124); g.fillStyle = 'rgba(150,175,215,.35)'; for (const [a, b] of [[8, 10], [w - 10, 10], [8, 116], [w - 10, 116]]) g.fillRect(x + a, y + b, 3, 3); if (R() > 0.72) { g.fillStyle = 'rgba(12,18,30,.55)'; for (let i = 0; i < 5; i++) g.fillRect(x + 16, y + 34 + i * 12, Math.min(w - 32, 60), 5); } x += w; }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- space behind the station, drawn once per size ----------
const SKY = `precision highp float; varying vec2 v; uniform vec2 res;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<7;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){ vec2 q=(v-.5)*vec2(res.x/res.y,1.); float asp=res.x/res.y;
 vec3 c=mix(vec3(.018,.028,.055),vec3(.05,.045,.10),smoothstep(-.6,.7,q.x+q.y));
 c+=vec3(.10,.07,.19)*pow(fb(q*2.3+4.),3.)*1.8+vec3(.02,.10,.13)*pow(fb(q*1.7-7.),3.)*1.5;
 vec2 g=floor(v*res/2.); float s=h(g); c*=.62; if(s>.9978) c+=vec3(.75,.85,1.)*pow(h(g+7.),3.)*1.1;
 vec2 ce=vec2(-asp*.5+.10,.62); float R=.62; vec2 d=(q-ce)/R; float r=length(d);
 vec3 L=normalize(vec3(.75,-.25,.5));
 c+=vec3(.10,.36,.7)*exp(-max(r-1.,0.)*16.)*max(dot(normalize(vec3(d,.2)),L)+.25,0.)*.7;
 if(r<1.){ vec3 N=vec3(d,sqrt(1.-r*r)); vec2 p=d*(1.+.35*r*r)*2.2; float w=fb(p*1.3+fb(p*2.)*1.1); float land=smoothstep(.5,.56,w);
  vec3 sea=mix(vec3(.03,.14,.26),vec3(.05,.30,.40),fb(p*3.)); vec3 ld=mix(vec3(.32,.24,.17),vec3(.20,.30,.20),fb(p*4.+9.));
  vec3 a=mix(sea,ld,land); float cl=smoothstep(.5,.78,fb(p*vec2(1.6,2.6)+fb(p*1.5+3.)*1.6)); a=mix(a,vec3(.82,.88,.95),cl*.85);
  float li=max(dot(N,L),0.); vec3 pc=a*(li*1.05+.02); pc+=vec3(.18,.5,.85)*pow(1.-N.z,3.)*(li*.9+.06); c=mix(c,pc,smoothstep(1.,.99,r)); }
 gl_FragColor=vec4(c,1.); }`;

// ---------- the scene ----------
export function create(canvas, opt = {}) {
  const FAR = 23.6, NEAR = 6.5;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(opt.dpr || Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0; renderer.autoClear = false;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.75;
  const sun = new THREE.DirectionalLight('#fff1dc', 3.1); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 }); scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#5aa9ff', 0.9); scene.add(rim);

  const skyScene = new THREE.Scene(), skyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const skyMat = new THREE.ShaderMaterial({ uniforms: { res: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: SKY, depthTest: false, depthWrite: false });
  const skyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat); skyScene.add(skyQuad);
  let skyRT = null; const blit = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, toneMapped: false });

  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120), EL = 0.68;
  const view = { az: Math.PI / 4, span: FAR, x: 0, y: 0, z: 0 }, goal = { ...view };
  let dirty = true, W0 = 1, H0 = 1; const inset = { t: 0, r: 0, b: 0, l: 0 }, shift = { x: 0, y: 0 };
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const world = new THREE.Group(); scene.add(world);
  const spin = [], tiles = [], facing = []; let ready = false;

  function buildBoard() {
    const deck = new THREE.MeshStandardMaterial({ map: hullTexture(), roughness: 0.55, metalness: 0.45 });
    // hull below the board
    world.add(kit((k) => {
      k.box(metal('#36455e'), 0, -0.55, 0, L + 0.36, 0.55, L + 0.36, 0.16); k.box(metal(DARK), 0, -1.0, 0, L - 0.8, 0.5, L - 0.8, 0.12); k.box(metal('#36455e'), 0, -1.7, 0, 7, 0.8, 7, 0.2); k.cyl(metal(DARK), 0, -3.2, 0, 2.2, 1.0, 1.6, 8); k.cyl(glow(TEAL, 1.4), 0, -3.3, 0, 0.9, 0.7, 0.12, 24);
      for (let s = 0; s < 4; s++) k.at(0, 0, 0, () => {
        k.box(glow('#58c9ff', 0.9), 0, -0.3, H + 0.18, L - 1.2, 0.035, 0.02, 0.005);
        for (let i = 0; i < 26; i++) if ((i * 7 + s * 3) % 5) k.box(glow(WARM, 1.1), -6.4 + i * 0.51, -0.72, H - 0.4, 0.16, 0.09, 0.02, 0.005);
        for (const x of [-4.6, 4.6]) { k.box(metal('#5a6a86'), x, -1.5, H - 0.9, 0.9, 0.6, 0.9, 0.12); k.add(new THREE.CylinderGeometry(0.3, 0.38, 0.35, 20), metal('#7587a5'), x, -1.65, H - 0.9); k.cyl(glow('#6fd6ff', 1.8), x, -1.88, H - 0.9, 0.3, 0.3, 0.05, 20); }
      }, s * Math.PI / 2);
    }));
    const floor = new THREE.Mesh(new RoundedBoxGeometry(L - 2 * D, 0.16, L - 2 * D, 2, 0.04), deck); floor.position.y = -0.04; floor.receiveShadow = true; world.add(floor);

    TILES.forEach((t, i) => {
      const side = Math.floor(i / 10), k0 = i % 10, corner = !k0, th = [0, -Math.PI / 2, Math.PI, Math.PI / 2][side];
      const g = new THREE.Group(); g.rotation.y = th;
      const lx = corner ? H - D / 2 : H - D - (k0 - 0.5) * W; const p = new THREE.Vector3(lx, 0, H - D / 2).applyAxisAngle(new THREE.Vector3(0, 1, 0), th); g.position.copy(p); world.add(g);
      const w = corner ? D : W, tone = corner ? '#3d4d68' : i % 2 ? '#3a4963' : '#34425b';
      g.add(kit((k) => k.box(metal(tone, 0.55, 0.4), 0, 0, 0, w - 0.05, TOP, D - 0.05, 0.05)));
      const T = { i, t, g, side, corner, level: 0, owner: null, normal: new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), th) };
      const hit = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, D), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.15; hit.userData.i = i; g.add(hit); T.hit = hit;
      const hl = new THREE.Mesh(new RoundedBoxGeometry(w - 0.02, 0.03, D - 0.02, 1, 0.01), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); hl.position.y = TOP + 0.005; g.add(hl); T.hl = hl;
      if (t.price) { T.mort = new THREE.Mesh(new RoundedBoxGeometry(w - 0.06, 0.02, D - 0.06, 1, 0.008), new THREE.MeshBasicMaterial({ color: '#0a0e18', transparent: true, opacity: 0.62, depthWrite: false })); T.mort.position.y = TOP + 0.02; T.mort.visible = false; T.mort.renderOrder = 2; g.add(T.mort); }
      if (corner) {
        const c = { launch: '#4fd1c5', airlock: '#f0a08c', lounge: '#f2cc4a', breach: '#ff7a70' }[t.type];
        T.body = kit(CORNER[t.type]); T.body.scale.setScalar(0.86); T.text = label(split(t.name), 1.5, 0.62, { size: 60, colour: c });
      } else {
        const col = t.set ? COLORS[t.set] : { signal: '#c39bff', cargo: '#7cc7e8', tax: '#e9c15a', dock: '#dfe6f0', utility: '#f2cc4a' }[t.type];
        const pad = new THREE.Group(); T.pad = pad; T.body = pad;
        pad.add(kit((k) => { k.box(metal('#2a364b', 0.6), 0, 0, 0, W - 0.14, 0.03, D - TXT - BAND - 0.12, 0.012); }));
        T.band = kit((k) => k.box(t.set ? glow(col, 0.55) : metal(col, 0.5, 0.2), 0, 0, 0, W - 0.07, 0.05, BAND, 0.015));
        T.text = label(split(t.name), W - 0.06, TXT - 0.04, { size: 46, sub: t.price ? `₵${t.price}` : t.amount ? `−₵${t.amount}` : undefined });
        if (t.type === 'dock') { // arm and freighter stand off the edge of the station
          g.add(kit((k) => { k.box(metal('#5a6a86'), 0, -0.12, D / 2 + 0.45, 0.24, 0.12, 0.95, 0.03); k.ring(glow('#58c9ff', 1.2), 0, 0.02, D / 2 + 0.82, 0.16, 0.02); }));
          const ship = freighter(); ship.position.set(0, 0.06, D / 2 + 1.35); ship.rotation.y = Math.PI / 2; g.add(ship); spin.push((s) => { ship.position.y = 0.08 + Math.sin(s * 0.9 + i) * 0.035; });
          pad.add(kit((k) => { k.ring(metal(PALE), 0, 0.05, 0, 0.36, 0.05); k.ring(glow('#58c9ff', 1.2), 0, 0.07, 0, 0.27, 0.018); k.cyl(metal(DARK), 0, 0, 0, 0.25, 0.25, 0.05); k.box(metal(PALE), 0.36, 0, -0.3, 0.12, 0.5, 0.12, 0.02); k.ball(glow('#ff6b5c', 2), 0.36, 0.55, -0.3, 0.04); }));
        } else if (!t.set) pad.add(kit(SPECIAL[t.type === 'utility' ? (i === 12 ? 'reactor' : 'oxygen') : t.type]));
        g.add(T.band);
      }
      g.add(T.body, T.text); T.text.position.y = TOP + 0.012; tiles.push(T);
    });
    centre(deck);
    tiles.forEach((T) => { if (T.t.set) setLevel(T.i, 0); });
    arrange(true);
  }

  function centre() {
    const y = 0.12;
    world.add(kit((k) => {
      k.cyl(metal('#3f4f6b'), 0, y, 0, 2.5, 2.62, 0.1, 64); k.ring(glow(TEAL, 1.2), 0, y + 0.11, 0, 2.42, 0.025); k.cyl(metal(DARK), 0, y + 0.1, 0, 2.1, 2.2, 0.08, 64); k.cyl(metal('#5a6a86'), 0, y + 0.18, 0, 0.62, 0.85, 0.22, 48); k.cyl(glow('#8ff3ff', 1.6), 0, y + 0.4, 0, 0.42, 0.46, 0.03, 40);
      for (let i = 0; i < 24; i++) { const a = i * TAU / 24; k.box(i % 3 ? metal('#7587a5') : glow('#58c9ff', 1.2), Math.cos(a) * 1.62, y + 0.18, Math.sin(a) * 1.62, 0.07, 0.025, 0.3, 0.01, Math.PI / 2 - a); }
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8; k.box(metal('#4d5e7c'), Math.cos(a) * 4.1, y - 0.01, Math.sin(a) * 4.1, 0.62, 0.07, 3.1, 0.03, Math.PI / 2 - a); for (const s of [-0.24, 0.24]) k.box(glow('#58c9ff', 0.9), Math.cos(a) * 4.1 + Math.sin(a) * s, y + 0.055, Math.sin(a) * 4.1 - Math.cos(a) * s, 0.03, 0.02, 3.0, 0.008, Math.PI / 2 - a); }
    }));
    // hologram planet
    const holo = new THREE.Group(); holo.position.y = 1.75; world.add(holo);
    const hm = (c, o, x = {}) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...x });
    holo.add(new THREE.Mesh(new THREE.SphereGeometry(0.82, 40, 24), hm('#2aa7c9', 0.34)), new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(0.83, 20, 12)), new THREE.LineBasicMaterial({ color: '#8ff3ff', transparent: true, opacity: 0.3 })));
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.5, 72), hm('#f2cc4a', 0.6, { side: THREE.DoubleSide })); ring.rotation.x = Math.PI / 2 - 0.32; holo.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.4, 0.95, 40, 1, true), hm('#4fd1e5', 0.13, { side: THREE.DoubleSide })); beam.position.y = 1.0; world.add(beam);
    spin.push((s) => { holo.children[1].rotation.y = s * 0.25; holo.position.y = 1.75 + Math.sin(s * 0.8) * 0.05; });
    // two card decks and the name, turned to whoever is looking
    const cards = (name, c) => { const g = kit((k) => { k.box(metal(DARK), 0, 0, 0, 1.7, 0.1, 1.15, 0.05); for (let i = 0; i < 6; i++) k.box(i % 2 ? matte('#1b2436') : matte('#e6ecf5'), (i % 3) * 0.012, 0.1 + i * 0.045, 0, 1.4, 0.043, 0.88, 0.015); k.box(glow(c, 0.35), 0, 0.37, 0, 1.4, 0.03, 0.88, 0.012); }); const tx = label([name], 1.3, 0.6, { size: 74, colour: '#10182a' }); tx.position.y = 0.408; g.add(tx); return g; };
    const a = cards('SIGNAL', '#c39bff'), b = cards('CARGO', '#7cc7e8'); a.position.set(-3.45, y, 0.4); b.position.set(3.45, y, 0.4);
    const name = label(['ORBIT ESTATES'], 5.4, 0.8, { size: 170, colour: '#dbe7f7' }); name.position.set(0, y + 0.012, 3.65);
    const g = new THREE.Group(); g.add(a, b, name); world.add(g); facing.push(g);
  }

  function setLevel(i, lv) {
    const T = tiles[i]; if (T.build && T.level === lv) return;
    if (T.build) { T.pad.remove(T.build); T.build.traverse((o) => o.geometry?.dispose()); }
    const grew = ready && lv > T.level; T.level = lv; T.build = building(T.t.set, lv); T.build.position.y = 0.03; T.pad.add(T.build); if (grew) T.pop = 0; dirty = true;
  }
  function setOwner(i, colour) {
    const T = tiles[i]; if (T.owner === colour) return; if (T.flag) T.g.remove(T.flag); T.flag = null; T.owner = colour;
    if (colour) { T.flag = kit((k) => k.box(glow(colour, 1.1), 0, 0, 0, W - 0.12, 0.05, 0.075, 0.015)); T.g.add(T.flag); placeFlag(T); } dirty = true;
  }
  function near(T) { return T.normal.x * Math.sin(view.q) + T.normal.z * Math.cos(view.q) > 0; }
  function placeFlag(T) { if (T.flag) T.flag.position.set(0, TOP, (T.near ? 1 : -1) * (D / 2 - 0.08)); }
  function arrange(now) { // keep names in front of buildings from whichever side you look
    const q = Math.floor(goal.az / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4; if (view.q === q && !now) return; view.q = q;
    for (const T of tiles) {
      T.near = near(T);
      if (T.corner) { const a = q - T.g.rotation.y; T.text.rotation.y = a; T.text.position.x = Math.sin(a) * 0.86; T.text.position.z = Math.cos(a) * 0.86; T.body.position.set(-Math.sin(a) * 0.3, TOP, -Math.cos(a) * 0.3); T.body.rotation.y = a; continue; }
      const s = T.near ? 1 : -1; T.text.rotation.y = T.near ? 0 : Math.PI; T.text.position.z = s * (D / 2 - TXT / 2 - 0.06); T.band.position.set(0, TOP, s * (D / 2 - TXT - BAND / 2 - 0.05)); T.pad.position.set(0, TOP, -s * (D / 2 - (D - TXT - BAND) / 2 + 0.02)); T.pad.rotation.y = T.near ? 0 : Math.PI; placeFlag(T);
    }
    for (const g of facing) g.rotation.y = q - Math.PI / 4;
    seatAll(!ready); dirty = true;
  }

  // ---------- animation: every move is a short tween; finish() jumps to the end ----------
  const tweens = []; let instant = false;
  const run = (secs, step) => new Promise((done) => {
    if (instant || reduce?.matches) { step(1); dirty = true; done(); return; }
    tweens.push({ t: 0, secs, step, done });
  });
  function finish(on) { instant = on; if (on) for (const w of tweens.splice(0)) { w.step(1); w.done(); } dirty = true; }

  // ---------- pieces on the board ----------
  const pieces = new Map(); let mover = null;
  // where a piece stands: alone in the middle, or sharing the space; prisoners go inside the Airlock cage
  function place(P) {
    const T = tiles[P.pos], mates = [...pieces.values()].filter((o) => o.pos === P.pos && o.jail === P.jail && o !== mover), n = mates.includes(P) ? mates.length : 1, k = Math.max(0, mates.indexOf(P));
    const v = new THREE.Vector3(); let s = 1.12;
    if (T.corner) {
      const a = view.q - T.g.rotation.y; let side, fwd;
      if (P.jail) { const r = n > 1 ? 0.2 : 0; side = Math.cos(k * TAU / n) * r; fwd = -0.3 + Math.sin(k * TAU / n) * r; s = n > 1 ? 0.42 : 0.62; } else { side = (k - (n - 1) / 2) * 0.56; fwd = 0.42 - Math.abs(side) * 0.25; s = n > 2 ? 0.8 : 0.95; }
      v.set(Math.cos(a) * side + Math.sin(a) * fwd, P.jail ? 0.12 : 0, -Math.sin(a) * side + Math.cos(a) * fwd);
    } else {
      const f = T.near ? 1 : -1; if (n === 1) v.set(0, 0, f * 0.42); else { s = n > 2 ? 0.74 : 0.84; v.set((k % 2 ? 0.27 : -0.27), 0, f * (n > 2 ? (k < 2 ? 0.2 : 0.72) : 0.42)); }
    }
    v.applyAxisAngle(new THREE.Vector3(0, 1, 0), T.g.rotation.y).add(T.g.position); v.y += TOP + 0.02; return { v, s };
  }
  function seatAll(now) { for (const P of pieces.values()) { if (P === mover) continue; P.seat = place(P); if (now) { P.g.position.copy(P.seat.v); P.g.scale.setScalar(P.seat.s); P.g.rotation.y = view.q; } } dirty = true; }
  function setPieces(list) {
    const ids = new Set(list.map((p) => p.id)); let fresh = false;
    for (const [id, P] of pieces) if (!ids.has(id)) { world.remove(P.g); pieces.delete(id); }
    for (const p of list) {
      let P = pieces.get(p.id); if (P && P.look !== p.kind + p.colour) { world.remove(P.g); pieces.delete(p.id); P = null; }
      if (!P) { P = { id: p.id, look: p.kind + p.colour, g: piece(p.kind, p.colour) }; world.add(P.g); pieces.set(p.id, P); fresh = true; }
      P.pos = p.pos; P.jail = !!p.jail;
    }
    seatAll(fresh);
  }
  async function hop(P, to, secs, high) {
    P.pos = to; const from = P.g.position.clone(), s0 = P.g.scale.x, { v, s } = place(P), r0 = P.g.rotation.y, turn = Math.atan2(Math.sin(view.q - r0), Math.cos(view.q - r0));
    seatAll();
    await run(secs, (k) => {
      const air = Math.sin(Math.PI * k), e = k * k * (3 - 2 * k); P.g.position.lerpVectors(from, v, e); P.g.position.y += air * high; P.g.rotation.y = r0 + turn * e;
      const sq = 1 + air * 0.12 - (k > 0.88 ? (k - 0.88) * 1.6 * (1 - k) * 12 : 0), sc = s0 + (s - s0) * k; P.g.scale.set(sc / Math.sqrt(sq), sc * sq, sc / Math.sqrt(sq)); dirty = true;
    });
    P.g.scale.setScalar(s);
  }
  async function go(id, to, how) {
    const P = pieces.get(id); if (!P) return; mover = P; const dir = how === 'back' ? -1 : 1; seatAll();
    if (how === 'jail') { P.jail = true; await hop(P, to, 1.1, 3.2); } else {
      const steps = ((to - P.pos) * dir + 40) % 40, secs = steps > 12 ? 0.13 : 0.25; P.jail = false;
      for (let i = 0; i < steps; i++) { opt.onStep?.(id, steps - i); await hop(P, (P.pos + dir + 40) % 40, i === steps - 1 ? secs * 1.3 : secs, i === steps - 1 ? 0.7 : 0.5); }
      opt.onStep?.(id, 0);
    }
    mover = null; seatAll();
  }

  // ---------- dice ----------
  const dice = [];
  for (let d = 0; d < 2; d++) {
    const g = kit((k) => {
      k.box(metal('#f4f7fc', 0.3, 0.05), 0, -0.21, 0, 0.42, 0.42, 0.42, 0.07); const pip = matte('#142038'), o = 0.192, a = 0.105;
      const F = { 1: [[0, 0]], 2: [[-a, -a], [a, a]], 3: [[-a, -a], [0, 0], [a, a]], 4: [[-a, -a], [a, a], [-a, a], [a, -a]], 5: [[-a, -a], [a, a], [-a, a], [a, -a], [0, 0]], 6: [[-a, -a], [a, a], [-a, a], [a, -a], [-a, 0], [a, 0]] };
      const put = (n, f) => F[n].forEach(([u, v]) => k.ball(pip, ...f(u, v), 0.036));
      put(1, (u, v) => [u, o, v]); put(6, (u, v) => [u, -o, v]); put(2, (u, v) => [u, v, o]); put(5, (u, v) => [u, v, -o]); put(3, (u, v) => [o, u, v]); put(4, (u, v) => [-o, u, v]);
    });
    g.scale.setScalar(1.45); world.add(g); dice.push({ g, x: 0, y: 0, z: 0, rest: new THREE.Quaternion() });
  }
  const FACE = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [-Math.PI / 2, 0, 0], 5: [Math.PI / 2, 0, 0], 3: [0, 0, Math.PI / 2], 4: [0, 0, -Math.PI / 2] };
  const LIE = 0.5; // resting height of a die's centre
  function putDice() { // positions are kept relative to the viewer, so the dice always lie in front
    const a = view.az - Math.PI / 4, c = Math.cos(a), s = Math.sin(a); dice.forEach((d) => d.g.position.set(d.x * c + d.z * s, d.y, -d.x * s + d.z * c)); dirty = true;
  }
  function setDice(a, b) {
    [a, b].forEach((n, i) => { const d = dice[i]; d.rest.setFromEuler(new THREE.Euler(0, 0.45 + i * 0.75, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...FACE[n]))); d.g.quaternion.copy(d.rest); d.x = 3.05 + i * 0.9; d.z = 3.35 - i * 1.05; d.y = LIE; }); putDice();
  }
  // thrown in from the near corner: each bounce is lower, and the tumble dies out exactly on the rolled face
  async function roll(a, b) {
    setDice(a, b); const q = new THREE.Quaternion();
    const set = dice.map((d, i) => ({ d, x: d.x, z: d.z, fx: d.x + 1.9 + i * 0.6, fz: d.z + 2.7 - i * 0.9, ax: new THREE.Vector3(0.9 - i * 0.5, 0.25 + i * 0.3, -0.8 - i * 0.2).normalize(), spin: 15 + i * 4 }));
    await run(1.55, (k) => {
      set.forEach(({ d, x, z, fx, fz, ax, spin: turns }, i) => {
        const t = Math.min(1, k * (1.06 - i * 0.06)), left = (1 - t) ** 2.2; d.x = x + (fx - x) * left; d.z = z + (fz - z) * left;
        const edges = [0, 0.38, 0.64, 0.82, 0.93, 1], high = [2.3, 1.05, 0.42, 0.14, 0.03]; let j = 0; while (j < 4 && t > edges[j + 1]) j++;
        const u = Math.min(1, (t - edges[j]) / (edges[j + 1] - edges[j])); d.y = LIE + (j ? 4 * u * (1 - u) * high[j] : (1 - u * u) * high[0]);
        d.g.quaternion.copy(q.setFromAxisAngle(ax, turns * left)).multiply(d.rest);
      }); putDice();
    });
    setDice(a, b);
  }

  // ---------- frame ----------
  function size() {
    const w = canvas.clientWidth || 800, h = canvas.clientHeight || 600; if (w === W0 && h === H0) return; W0 = w; H0 = h; renderer.setSize(w, h, false);
    const pr = renderer.getPixelRatio(); skyRT?.dispose(); skyRT = new THREE.WebGLRenderTarget(Math.round(w * pr), Math.round(h * pr)); skyMat.uniforms.res.value.set(w, h);
    skyQuad.material = skyMat; renderer.setRenderTarget(skyRT); renderer.render(skyScene, skyCam); renderer.setRenderTarget(null); blit.map = skyRT.texture; blit.needsUpdate = true; skyQuad.material = blit;
  }
  function camera() {
    // fit the span inside the part of the screen the panels leave free
    const asp = W0 / H0, fw = Math.max(120, W0 - inset.l - inset.r), fh = Math.max(120, H0 - inset.t - inset.b), half = view.span / 2 * Math.max(W0 / fw, asp * 0.625 * H0 / fh); cam.left = -half; cam.right = half; cam.top = half / asp; cam.bottom = -half / asp; cam.updateProjectionMatrix();
    const o = new THREE.Vector3(Math.sin(view.az) * Math.cos(EL), Math.sin(EL), Math.cos(view.az) * Math.cos(EL)); cam.position.set(view.x, view.y, view.z).addScaledVector(o, 50); cam.lookAt(view.x, view.y, view.z);
    const u = half * 2 / W0; shift.x = (inset.r - inset.l) / 2 * u; shift.y = (inset.t - inset.b) / 2 * u; cam.translateX(shift.x); cam.translateY(shift.y);
    const la = view.az; sun.position.set(Math.sin(la - 1.15) * 18, 20, Math.cos(la - 1.15) * 18); rim.position.set(Math.sin(la + 2.4) * 10, 5, Math.cos(la + 2.4) * 10); cam.updateMatrixWorld();
  }
  let lastAz = null, slow = 0, seen = 0, follow = null;
  function frame(dt, s) {
    size();
    for (const f of spin) f(reduce?.matches ? 0 : s);
    const F = follow && (mover || pieces.get(follow)); if (F) { goal.x = F.g.position.x * 0.94; goal.z = F.g.position.z * 0.94; }
    const e = reduce?.matches ? 1 : 1 - Math.exp(-dt * 5); for (const k of ['az', 'span', 'x', 'y', 'z']) view[k] += (goal[k] - view[k]) * e;
    arrange();
    for (const w of [...tweens]) { w.t += dt / w.secs; const k = Math.min(1, w.t); w.step(k); if (k >= 1) { tweens.splice(tweens.indexOf(w), 1); w.done(); } }
    for (const P of pieces.values()) if (P !== mover && P.seat && P.g.position.distanceToSquared(P.seat.v) > 1e-5) { const k = Math.min(1, dt * 9); P.g.position.lerp(P.seat.v, k); const sc = P.g.scale.x + (P.seat.s - P.g.scale.x) * k; P.g.scale.setScalar(sc); P.g.rotation.y = view.q; dirty = true; }
    if (lastAz !== null && Math.abs(lastAz - view.az) > 1e-5) putDice();
    for (const T of tiles) {
      if (T.pop !== undefined) { T.pop = Math.min(1, T.pop + dt * 2.2); const k = T.pop; T.build.scale.setScalar(Math.max(0.01, 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2)); dirty = true; if (k >= 1) delete T.pop; }
      const o = T.i === sel ? 0.24 : T.i === hov ? 0.12 : 0; T.hl.material.opacity += (o - T.hl.material.opacity) * Math.min(1, dt * 14); T.hl.visible = T.hl.material.opacity > 0.004;
    }
    camera(); if (lastAz === null || Math.abs(lastAz - view.az) > 1e-5) { dirty = true; lastAz = view.az; }
    if (dirty) { renderer.shadowMap.needsUpdate = true; dirty = false; }
    renderer.clear(); renderer.render(skyScene, skyCam); renderer.render(scene, cam); opt.onFrame?.(api);
  }

  // ---------- pointer: drag turns, wheel or pinch zooms, click picks a space ----------
  let sel = -1, hov = -1; const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), down = new Map(); let drag = null, pinch = 0;
  const aim = (x, y) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), cam); };
  const pick = (e) => { aim(e.clientX, e.clientY); const h = ray.intersectObjects(tiles.map((T) => T.hit))[0]; return h ? h.object.userData.i : -1; };
  function zoomAt(x, y, f) {
    const next = Math.min(FAR, Math.max(NEAR, goal.span * f)); if (next === goal.span) return; const was = !!follow; follow = null; aim(x, y); const p = ray.ray.intersectPlane(ground, new THREE.Vector3());
    const k = 1 - next / goal.span; if (p) { goal.x += (p.x - goal.x) * k; goal.z += (p.z - goal.z) * k; } goal.span = next;
    const lim = (1 - next / FAR) * H * 1.2; goal.x = Math.min(lim, Math.max(-lim, goal.x)); goal.z = Math.min(lim, Math.max(-lim, goal.z)); opt.onZoom?.(next < FAR - 0.1, was);
  }
  canvas.addEventListener('pointerdown', (e) => { down.set(e.pointerId, e); drag = down.size === 1 ? { x: e.clientX, y: e.clientY, az: goal.az, moved: false } : null; pinch = 0; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine */ } });
  canvas.addEventListener('pointermove', (e) => {
    if (!down.has(e.pointerId)) { hov = pick(e); canvas.style.cursor = hov >= 0 ? 'pointer' : 'grab'; return; }
    down.set(e.pointerId, e);
    if (down.size === 2) { const [a, b] = [...down.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) zoomAt((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2, pinch / d); pinch = d; return; }
    if (drag) { const dx = e.clientX - drag.x; if (Math.hypot(dx, e.clientY - drag.y) > 6) drag.moved = true; if (drag.moved) goal.az = drag.az - dx * 0.006; }
  });
  const lift = (e) => { down.delete(e.pointerId); if (drag && !drag.moved && e.type === 'pointerup') { const i = pick(e); if (i >= 0) opt.onSelect?.(i); } drag = null; };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('pointerleave', () => { hov = -1; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.004)); }, { passive: false });

  let raf = 0, last = 0;
  const loop = (t) => {
    raf = requestAnimationFrame(loop); const gap = (t - last) / 1000 || 0;
    const still = !tweens.length && !down.size && Math.abs(goal.span - view.span) + Math.abs(goal.az - view.az) + Math.abs(goal.x - view.x) < 0.01;
    if (still && gap < (reduce?.matches && !dirty ? 0.25 : 0.03)) return; // nothing is moving: half the frames, half the battery
    last = t; frame(Math.min(0.1, gap), t / 1000);
    if (!still && ++seen > 5 && !down.size) { slow = slow * 0.9 + gap * 0.1; if (slow > 0.05 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); W0 = 0; slow = 0; seen = 0; } } // struggling: draw fewer pixels
  };
  const project = (p, up) => { const v = p.clone(); v.y += up; v.project(cam); return [(v.x + 1) / 2 * W0, (1 - v.y) / 2 * H0]; };
  const api = {
    setLevel, setOwner, setPieces, setDice, roll, go, finish,
    setMortgaged: (i, on) => { const m = tiles[i].mort; if (m.visible !== on) { m.visible = on; dirty = true; } },
    turn: (d) => { goal.az = (Math.round((goal.az - Math.PI / 4) / (Math.PI / 2)) + d) * (Math.PI / 2) + Math.PI / 4; },
    follow: (id) => { if (id === follow) return; if (id && !follow) goal.span = 9; follow = id; if (!id) { goal.span = FAR; goal.x = goal.z = 0; } },
    insets: (o) => Object.assign(inset, o), select: (i) => { sel = i ?? -1; },
    where: (id) => { const P = pieces.get(id); return P && project(P.g.position, 1.05 * P.g.scale.x + 0.12); }, dicePoint: () => project(dice[0].g.position.clone().lerp(dice[1].g.position, 0.5), 0.9),
    start: () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }, stop: () => { cancelAnimationFrame(raf); raf = 0; },
    size: () => [W0, H0],
  };
  buildBoard(); setDice(3, 4); ready = true; return api;
}
