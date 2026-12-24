// Small sculpting tools: smooth tubes, balls and boxes with colour and joint numbers baked in, kept to few triangles.
import * as THREE from '../../shared/vendor/three-kit.js';
// a second, plainer version of everything for when the camera is further out
let plain = false; export const simpler = (on, f) => { plain = on; try { return f(); } finally { plain = false; } }; let fine = false; export const finer = (on, f) => { fine = on; try { return f(); } finally { fine = false; } }; const S = (n) => (plain ? Math.max(5, Math.round(n * 0.62)) : fine ? Math.round(n * 1.7) : n);
export const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// t: which of the body's colours tints it (0 none, 1 clothes, 2 skin, 3 trousers, 4 hair). b: joint. s: when it shows. glow: lights up
export function tag(g, c = '#fff', o = {}) {
  const n = g.attributes.position.count, k = lin(c), had = g.attributes.color; if (!had) { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(k, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  const T = new Float32Array(n * 4), old = g.userData.t; for (let i = 0; i < n; i++) { T[i * 4] = o.b || 0; T[i * 4 + 1] = old ? old[i] : o.t || 0; T[i * 4 + 2] = o.s || 0; T[i * 4 + 3] = o.glow || 0; } g.setAttribute('tag', new THREE.BufferAttribute(T, 4)); for (const q of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'tag'].includes(q)) g.deleteAttribute(q);
  if (!g.index) { const a = new Uint16Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); } return g;
}
// a tube through rings [height, width, depth, { x, z, c, t }], squarer the higher p is
// rounder: a ring between every two, on a smooth curve through their neighbours
const round = (R) => R.flatMap((a, i) => { const b = R[i + 1]; if (!b) return [a]; const p = R[i - 1] || a, n = R[i + 2] || b, q = a[3] || {}, t = b[3] || {}; if (q.rag || t.rag || (q.c || '') !== (t.c || '') || (q.t ?? -1) !== (t.t ?? -1) || Math.abs(a[0] - b[0]) < 0.02) return [a]; const m = (g) => (9 * (g(a) + g(b)) - g(p) - g(n)) / 16, k = (g) => { const v = m(g), lo = Math.min(g(a), g(b)), hi = Math.max(g(a), g(b)); return Math.max(lo - (hi - lo) * 0.2, Math.min(hi * 1.06, v)); }; return [a, [(a[0] + b[0]) / 2, k((v) => v[1]), k((v) => v[2]), { ...q, x: ((q.x || 0) + (t.x || 0)) / 2, z: ((q.z || 0) + (t.z || 0)) / 2 }]]; });
export function loft(rings, o = {}) {
  if (fine && rings.length > 2) rings = round(rings);
  const n = S(o.n || 9), p = o.p || 2.6, P = [], C = [], T = [], I = [], base = o.c || '#fff', R = rings.length; const e = (v) => Math.sign(v) * Math.abs(v) ** (2 / p);
  for (const [y, w, d, q = {}] of rings) { const c = lin(q.c || base); for (let i = 0; i < n; i++) { const a = (i + (o.turn ?? 0.5)) / n * Math.PI * 2; P.push((q.x || 0) + e(Math.sin(a)) * w / 2, y + (q.rag || 0) * (i % 2 ? 1 : -1), (q.z || 0) + e(Math.cos(a)) * d / 2); C.push(...c); T.push(q.t ?? o.t ?? 0); } }
  const up = rings[R - 1][0] > rings[0][0]; for (let r = 0; r < R - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n, c = a + n, d = b + n; if (up) I.push(a, b, c, b, d, c); else I.push(a, c, b, b, c, d); }
  for (const [r, top] of [[0, !up], [R - 1, up]]) { if (o.open) break; const m = P.length / 3, [y, , , q = {}] = rings[r], c = lin(q.c || base); P.push(q.x || 0, y + (top ? 1 : -1) * Math.min(rings[r][1], rings[r][2]) * (o.dome ?? 0.12), q.z || 0); C.push(...c); T.push(q.t ?? o.t ?? 0); for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n; if (top) I.push(a, b, m); else I.push(b, a, m); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); g.userData.t = T; if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz); if (o.at) g.translate(...o.at); return tag(g, base, o);
}
export const ball = (x, y, z, r, c, o = {}) => { if (plain && r * Math.max(...(o.k || [1])) < 0.034 && !o.glow) return null; const g = plain && r < 0.06 ? new THREE.OctahedronGeometry(r * 1.15) : new THREE.SphereGeometry(r, S(o.n || 8), plain ? Math.max(3, (o.m || 6) - 2) : fine ? Math.round((o.m || 6) * 1.5) : o.m || 6); if (o.k) g.scale(...o.k); if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); return tag(g.translate(x, y, z), c, o); };
export const brick = (x, y, z, w, h, d, c, o = {}) => { if (plain && Math.max(w, h, d) < 0.075) return null; const g = new THREE.BoxGeometry(w, h, d); if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz); return tag(g.translate(x, y, z), c, o); };
export const rod = (x, y, z, r0, r1, l, c, o = {}) => { const g = new THREE.CylinderGeometry(r1, r0, l, plain ? 4 : o.n || 7, 1, plain && r0 < 0.03); if (o.rx) g.rotateX(o.rx); if (o.ry) g.rotateY(o.ry); if (o.rz) g.rotateZ(o.rz); return tag(g.translate(x, y, z), c, o); };
export const spike = (x, y, z, r, l, c, o = {}) => rod(x, y, z, r, 0, l, c, { n: 5, ...o });
export const cap = (x, y, z, r, c, o = {}) => { const g = new THREE.SphereGeometry(r, S(o.n || 10), plain ? 3 : 5, 0, Math.PI * 2, 0, o.arc || 1.55); if (o.k) g.scale(...o.k); if (o.rx) g.rotateX(o.rx); return tag(g.translate(x, y, z), c, o); };
export const weld = (list) => THREE.mergeGeometries(list.flat(9).filter(Boolean));
