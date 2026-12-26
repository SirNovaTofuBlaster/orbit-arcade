// Ultra only: less work for what's small, far off or out of sight, and a watch on the frame time.
import * as THREE from '../../shared/vendor/three-kit.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// each step down gives up the dearest thing that's least missed: walk through the height maps, rays per light probe, samples through the haze
import { POCKET } from './size.js';
const STEPS = POCKET ? [[0, 0, 6, 3, 6], [0, 0, 6, 5, 5], [0, 0, 4, 8, 4]] : [[12, 5, 14, 1, 22], [8, 3, 14, 1, 16], [6, 0, 9, 2, 12], [0, 0, 8, 3, 9], [0, 0, 6, 4, 7]], FAR = POCKET ? [0.037, 0.045] : [0.075, 0.085];

// a tree or a car seen from far off: the same outline in a few dozen triangles
function plain(geo, tree) {
  geo.computeBoundingBox(); const b = geo.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z, parts = [], add = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); parts.push(g); };
  const P = geo.attributes.position, C = geo.attributes.color, avg = (f) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < P.count; i += 3) if (f((P.getY(i) - b.min.y) / h)) { s[0] += C.getX(i); s[1] += C.getY(i); s[2] += C.getZ(i); n++; } return n ? s.map((v) => v / n) : [0.5, 0.5, 0.5]; };
  if (tree) { add(new THREE.CylinderGeometry(w * 0.04, w * 0.06, h * 0.45, 4).translate(0, b.min.y + h * 0.22, 0), avg((y) => y < 0.25)); const c = avg((y) => y > 0.45), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, lump = (x, y, z, r, k) => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = 0.86 + 0.24 * Math.abs(Math.sin(p.getX(i) * 5.1 + x * 9) * Math.cos(p.getZ(i) * 4.3 + p.getY(i) * 3.7 + r)); p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q); } add(g.scale(w * r, h * r * 0.8, d * r).translate(cx + x * w, b.min.y + y * h, cz + z * d), c.map((v) => v * k)); }; lump(-0.12, 0.6, 0.06, 0.3, 0.42); lump(0.15, 0.56, -0.08, 0.28, 0.36); lump(0.02, 0.78, 0.02, 0.24, 0.6); } else { add(new THREE.BoxGeometry(w * 0.94, h * 0.45, d * 0.98).translate(0, b.min.y + h * 0.36, 0), avg((y) => y > 0.3 && y < 0.6)); add(new THREE.BoxGeometry(w * 0.8, h * 0.36, d * 0.5).translate(0, b.min.y + h * 0.76, 0), avg((y) => y > 0.65)); }
  const g = THREE.mergeGeometries(parts); g.computeVertexNormals(); return g;
}

export class Governor {
  constructor() { this.level = 1; this.held = null; this.load(); this.swap = new Map(); }
  load() { this.kids = null; this.last = 0; this.ms = 16; this.slow = this.fast = 0; this.wait = 6; }
  // it opens one step down, so a slower card never starts with a stutter. Frame time: a second of slow frames takes one step off, a good spell puts it back. If that was too much, it waits longer next time
  time() {
    const t = performance.now(), d = t - this.last; this.last = t; if (this.held !== null) { this.level = this.held; return; } if (d > 250 || d <= 0) return; this.ms += (d - this.ms) * 0.08; const s = d / 1000;
    if (this.ms > 20.6) { this.slow += s; this.fast = 0; } else if (this.ms < 18) { this.fast += s; this.slow = 0; } else this.slow = Math.max(0, this.slow - s);
    if (this.slow > 0.9 && this.level < STEPS.length - 1) { this.level++; this.slow = 0; this.ms = 17; if (this.up && t - this.up < 9000) this.wait = Math.min(90, this.wait * 2); this.up = 0; } else if (this.fast > this.wait && this.level > 0) { this.level--; this.fast = 0; this.up = t; }
  }
  step(view, wide, { U, gi, fog, scene, turf }) {
    this.time(); const [walk, shade, rays, every, steps] = STEPS[this.level], px = view.span / Math.max(300, wide); U.uPx.value = px; U.uPom.value.set(walk, shade); gi.rays.value = rays; gi.every = every; fog.steps.value = px > 0.1 ? Math.min(steps, 12) : steps;
    // grass: fewer blades as they shrink, none once they're a blur
    for (const t of turf || []) { t.full ||= t.count; t.visible = px < 0.1; t.count = Math.ceil(t.full * clamp(0.034 / px, 0.12, 1) * (this.level > 2 ? 0.6 : 1)); }
    const far = px > FAR[0], tiny = px > FAR[1], key = `${far}${tiny}`; if (!this.kids || this.kids.scene !== scene || this.tick++ > 200) { this.kids = this.find(scene); this.tick = 0; this.was = ''; } if (key === this.was) return; this.was = key;
    for (const m of this.kids.things) { if (!m.fine) m.fine = m.geometry; if (far) { if (!this.swap.has(m.fine)) this.swap.set(m.fine, plain(m.fine, m.tree)); m.geometry = this.swap.get(m.fine); } else m.geometry = m.fine; if (m.shadeOf) { m.shadeOf.visible = !far; m.castShadow = far; } }
    for (const m of this.kids.small) m.visible = !tiny; // sills, gutters, door knobs
  }
  find(scene) { const things = [], small = []; scene.traverse((o) => { if (o.userData.small) small.push(o); if (o.userData.prop) { o.tree = o.userData.prop === 'tree'; things.push(o); } }); return { scene, things, small }; }
}
