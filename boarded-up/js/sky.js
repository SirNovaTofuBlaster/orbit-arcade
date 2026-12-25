// day, night, seasons and what falls from the sky. It slides from one hour to the next over most of a minute instead of switching
import * as THREE from '../../shared/vendor/three-kit.js';
import { DIAL } from '../../rubble/js/season.js';
import { hour, season, sky } from './clock.js';
// sun .. tint: the light itself. mul: sun, sky light, reflections and haze light in Ultra. street: how bright the street lamps burn.
// grade: colour of the finished picture up close, far: the same from high above, where all the lamps would otherwise turn night into day
const HOUR = {
  day: { sun: '#fff4e4', p: 3.5, dir: [-0.42, 0.85, 0.32], sky: '#cfe0f5', land: '#6b6658', fill: 1.05, night: 0.05, amb: '#a3acbd', key: '#fff0dc', env: 0.7, tint: [0.98, 1, 1.03], mul: [0.62, 1.5, 0.9, 2.2], skyc: [0.95, 1, 1.1], street: 0.02, grade: [0.95, 1.03, 1.16], far: [0.95, 1.03, 1.16], sat: 1, beam: 0.12 },
  evening: { sun: '#ffb070', p: 3.4, dir: [-0.72, 0.4, 0.5], sky: '#b0b6d8', land: '#5b4634', fill: 0.8, night: 0.45, amb: '#8a90a8', key: '#ffd9a8', env: 0.6, tint: [1.03, 1, 0.97], mul: [0.85, 1.2, 0.8, 1.3], skyc: [1.5, 1, 0.8], street: 0.3, grade: [1.0, 0.82, 0.66], far: [1.0, 0.8, 0.62], sat: 1, beam: 0.6 },
  night: { sun: '#8fa8ff', p: 1.15, dir: [-0.55, 0.7, 0.45], sky: '#5a70ad', land: '#2b2c3a', fill: 0.75, night: 0.8, amb: '#4e587c', key: '#8ea2dc', env: 0.3, tint: [0.96, 0.99, 1.08], mul: [1.05, 0.6, 0.6, 0.7], skyc: [0.85, 0.95, 1.2], street: 0.6, grade: [0.84, 0.92, 1.12], far: [0.36, 0.45, 0.66], sat: 0.95, beam: 1 },
  dawn: { sun: '#ffb9a0', p: 2.3, dir: [0.72, 0.4, 0.4], sky: '#a9b4dc', land: '#4b4450', fill: 0.9, night: 0.4, amb: '#8a90a8', key: '#ffd0c0', env: 0.5, tint: [1.02, 0.99, 1.03], mul: [1, 1.2, 0.8, 1.3], skyc: [1.2, 0.95, 1.15], street: 0.25, grade: [0.86, 0.8, 0.96], far: [0.74, 0.68, 0.84], sat: 1, beam: 0.6 },
};
const YEAR = {
  spring: { leafA: '#7ea544', leafB: '#d48ea6', leaf: 0.85, grass: '#6b9440', grassK: 0.55, snow: 0 }, summer: { leafA: '#4c6a26', leafB: '#6a8a35', leaf: 0, grass: '#5f8038', grassK: 0, snow: 0 },
  autumn: { leafA: '#b5541c', leafB: '#c98a1e', leaf: 0.95, grass: '#8a7436', grassK: 0.8, snow: 0 }, winter: { leafA: '#5a4a3a', leafB: '#6b5f4e', leaf: 0.9, grass: '#7a7458', grassK: 0.7, snow: 1 },
};
const AIR = { clear: [0, 0, 0], haze: [0, 0, 0.1], fog: [0, 0, 0.42], rain: [0.7, 0, 0.08], storm: [1, 0, 0.12], snow: [0, 0.55, 0.06], blizzard: [0, 1, 0.26] };
const C = (v) => typeof v === 'string' ? new THREE.Color(v).toArray() : Array.isArray(v) ? [...v] : v, flat = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, C(v)]));
const H = Object.fromEntries(Object.entries(HOUR).map(([k, v]) => [k, flat(v)])), Y = Object.fromEntries(Object.entries(YEAR).map(([k, v]) => [k, flat(v)]));
const slide = (a, b, e) => { let far = 0; for (const k in b) if (Array.isArray(b[k])) for (let i = 0; i < b[k].length; i++) { const d = b[k][i] - a[k][i]; far = Math.max(far, Math.abs(d)); a[k][i] += d * e; } else { const d = b[k] - a[k]; far = Math.max(far, Math.abs(d)); a[k] += d * e; } return far; };
const COUNT = 3200;
export class Sky {
  constructor(scene, g, opt) {
    Object.assign(this, { scene, g, ultra: !!g.ultra, held: null, wait: 0, now: null });
    const n = opt.lite ? 1400 : COUNT, q = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); this.u = { t: { value: 0 }, box: { value: new THREE.Vector4() }, lit: { value: new THREE.Vector3(1, 1, 1) }, snow: { value: 1 }, gust: { value: 0 } }; this.n = n;
    this.m = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: `attribute vec4 s;uniform vec4 box;uniform float t,snow,gust;varying vec2 q;varying float k;void main(){float H=box.w,v=mix(26.,1.6+1.5*s.w+gust*3.,snow);float y=H*(1.-fract(s.y+t*v/H));vec2 p=box.xy+(fract(s.xz+vec2(t*(.6+gust*7.)*snow/box.z,0.)-box.xy/box.z)-.5)*box.z+snow*vec2(sin(t*1.7+s.x*40.),cos(t*1.3+s.z*40.))*.4;vec4 c=viewMatrix*vec4(p.x,y,p.y,1.);q=position.xy;float w=box.z/60.;c.xy+=mix(vec2(q.x*.018*w,q.y*.55),q*(.03+.04*s.w)*w*(1.+gust*.4),snow);gl_Position=projectionMatrix*c;k=mix(.3,.55+.45*s.w,snow);}`, fragmentShader: 'uniform vec3 lit;uniform float snow;varying vec2 q;varying float k;void main(){float a=mix((1.-abs(q.x))*(1.-abs(q.y)),1.-smoothstep(.35,1.,length(q)),snow);if(a<.02)discard;gl_FragColor=vec4(lit,a*k);}' })); this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.visible = false; scene.add(this.m);
  }
  load() { this.now = null; const h = this.g.city.home; DIAL.uIn.value.set(h.x, h.z, 6.6, 5.1); }
  want(sim) { const w = Math.max(1, sim?.wave || 1), o = this.held || {}; return [o.hour || hour(w), o.season || season(w), o.sky || sky(this.g.city.seed, w)]; }
  hold(o) { this.held = o; this.now = null; }
  draw(dt, sim, wet = 0) {
    const g = this.g, [h, y, s] = this.want(sim), first = !this.now, v = g.view; if (first) this.now = { h: structuredClone(H[h]), y: structuredClone(Y[y]), a: [...AIR[s]] };
    const n = this.now; this.u.t.value += dt; this.name = s; this.hour = h; this.season = y; if (first || (this.wait -= dt) < 0) { const e = first ? 1 : 1 - Math.exp(-0.25 / 13); this.wait = 0.25; const moved = slide(n.h, H[h], e); slide(n.y, Y[y], first ? 1 : 1 - Math.exp(-0.25 / 22)); slide(n, { a: AIR[s] }, first ? 1 : 1 - Math.exp(-0.25 / 9)); if (first || moved > 0.004) g.clock(n.h);
      const D = DIAL, q = n.y; D.uLeafA.value.fromArray(q.leafA); D.uLeafB.value.fromArray(q.leafB); D.uLeafK.value = q.leaf; D.uGrass.value.fromArray(q.grass); D.uGrassK.value = q.grassK; { const L = n.h, day = Math.max(0, 1 - L.night * 1.3), d = Math.hypot(...L.dir), rim = 0.10 + 0.34 * L.night; D.uSunD.value.set(...L.dir.map((v) => v / d)); D.uSunC.value.set(...L.sun.map((v) => v * (0.25 + 0.75 * day))); D.uRim.value.set(...L.sun.map((v) => v * rim)); D.uCaus.value = (0.15 + 0.85 * day) * (n.a[0] > 0.4 ? 0.3 : 1); } D.uSnow.value = Math.max(q.snow < 0.01 ? 0 : q.snow, g.city.theme.snow || 0); g.ultra?.air?.follow(s, n.h); }
    const far = Math.max(0, Math.min(1, (v.span - 45) / 110)), G = g.look; if (this.ultra) { G.gr.value.set(...n.h.grade.map((q, i) => q + (n.h.far[i] - q) * far)); G.sat.value = n.h.sat; }
    const [rain, snow, haze] = n.a, l = n.h.night; G.haze.value.set(...(this.ultra ? [0, 0, 0, 0] : [0.42 - 0.3 * l, 0.45 - 0.31 * l, 0.5 - 0.3 * l, haze]));
    const fall = this.ultra ? snow : Math.max(snow, rain); this.m.visible = fall > 0.02 && v.span < 230 && !wet; if (this.m.visible) { this.m.geometry.instanceCount = Math.floor(this.n * fall); this.u.snow.value = this.ultra || snow >= rain ? 1 : 0; this.u.gust.value = Math.max(0, snow - 0.55) * 2; const b = Math.max(26, v.span * 1.35); this.u.box.value.set(v.x, v.z, b, 9 + b * 0.12); const q = this.ultra ? 1.5 - 1.05 * l : 1.1 - 0.6 * l; this.u.lit.value.set(q * 0.94, q * 0.98, q * 1.06); }
    return n;
  }
}
