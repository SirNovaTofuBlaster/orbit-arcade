// Draws the pieces that frame.js moves about. Each one remembers which bit of which wall it was, so an opened house still
// wears its own windows, bricks and tiles outside, wallpaper inside and raw edges where it broke.
import * as THREE from '../../shared/vendor/three-kit.js';
import { facade } from './look.js';
const BANK = 1600, HEAD = 'attribute vec4 iOff,iBig,iInn;attribute vec3 iEdge;varying float vIn;varying vec2 vGab;\n';
export function skin(uni, X) {
  const m = facade(uni), was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    was(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', HEAD + '#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\n//piece\n').replace('length(instanceMatrix[2].xyz));', `length(instanceMatrix[2].xyz));vIn=0.;vGab=vec2(0.,-1.);
      if(iBig.w>.5){float kd=iBig.w,c=cos(iOff.w),z=sin(iOff.w);vec3 q=position*vSz,n=normal;q.xy=vec2(c*q.x-z*q.y,z*q.x+c*q.y);n.xy=vec2(c*n.x-z*n.y,z*n.x+c*n.y);q=(q+iOff.xyz)/iBig.xyz;if(kd>7.5){vGab=q.xy;kd-=5.;}
        bool face=kd>4.5&&kd<5.5?normal.y>.5:abs(dot(q,n))>.4985;vec3 od=kd<1.5?vec3(1.,0.,0.):kd<2.5?vec3(-1.,0.,0.):kd<3.5?vec3(0.,0.,1.):kd<4.5?vec3(0.,0.,-1.):vec3(0.);
        if(face){vLP=q;vLN=n;vSz=iBig.xyz;}else if(dot(normal,od)<-.5){vLP=q;vSz=iBig.xyz;vCol=iInn.rgb;vDat.x=7.;vIn=1.;}else{vCol=iEdge;vDat.x=iInn.w;}}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 'varying float vIn;varying vec2 vGab;\n#include <common>').replace('glow=vec3(0.);bool side', `glow=vec3(0.);if(2.*abs(vGab.x)+vGab.y>.5)discard;if(vIn>.5){float u=abs(vLN.x)>abs(vLN.z)?vLP.z*vSz.z:vLP.x*vSz.x,v=(vLP.y+.5)*vSz.y;float aw=1.-smoothstep(.1,.5,fwidth(u)*4.);col*=1.-.22*aw*step(.5,fract(u*4.));col=mix(col,vec3(.5,.48,.43),step(fract(v/1.75),.07));}bool side`);
  }; m.customProgramCacheKey = () => 'piece'; X?.dress(m, 'wall'); return m;
}
export class Framed {
  constructor(frame, group, inst, uni, X, trim) {
    this.f = frame; this.mat = skin(uni, X); this.banks = []; frame.real = !!X; this.make = (n, cast) => { const m = inst(new THREE.BoxGeometry(1, 1, 1), this.mat, n), g = m.geometry; g.deleteAttribute('uv'); m.count = 0; m.castShadow = cast; m.extra = [['iOff', 4], ['iBig', 4], ['iInn', 4], ['iEdge', 3]].map(([k, w]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * w), w); g.setAttribute(k, a); return a; }); m.lo = 1e9; m.hi = -1; m.fresh = false; group.add(m); return m; };
    this.bits = this.make(frame.bitMax, false); this.scraps = this.make(frame.scrapMax, true); this.M = new THREE.Matrix4(); this.age = 0;
    frame.extras = (b) => trim?.count(b) || 0; frame.strip = (b) => { this.hide?.(b); return trim?.take(b) || []; };
  }
  put(m, k, p) {
    const a = m.instanceMatrix.array, o = k * 16; m.lo = Math.min(m.lo, k); m.hi = Math.max(m.hi, k); if (!p.state) { a.fill(0, o, o + 16); return; } const [x, y, z, w] = p.q, X = 2 * p.s[0], Y = 2 * p.s[1], Z = 2 * p.s[2]; a[o] = (1 - 2 * (y * y + z * z)) * X; a[o + 1] = 2 * (x * y + z * w) * X; a[o + 2] = 2 * (x * z - y * w) * X; a[o + 4] = 2 * (x * y - z * w) * Y; a[o + 5] = (1 - 2 * (x * x + z * z)) * Y; a[o + 6] = 2 * (y * z + x * w) * Y; a[o + 8] = 2 * (x * z + y * w) * Z; a[o + 9] = 2 * (y * z - x * w) * Z; a[o + 10] = (1 - 2 * (x * x + y * y)) * Z; a[o + 12] = p.x; a[o + 13] = p.y; a[o + 14] = p.z; a[o + 15] = 1;
    m.iDat[k * 4 + 2] = p.harm; m.iDat[k * 4 + 3] = p.heat; if (!p.fresh) return; p.fresh = false; m.fresh = true; m.iCol.set(p.col, k * 3); m.iDat[k * 4] = p.style; m.iDat[k * 4 + 1] = p.sd; const [A, B, C, D] = m.extra; A.array.set([...p.off, p.tilt || 0], k * 4); B.array.set([...p.big, p.kd], k * 4); C.array.set([...p.inn, p.ek], k * 4); D.array.set(p.edge, k * 3);
  }
  sync() { // true if anything moved
    const T = this.f.touched; if (!T.size) return false; for (const p of T) { const own = p.bit ? this.bits : p.scrap ? this.scraps : null; if (own) { this.put(own, p.id, p); own.count = Math.max(own.count, p.id + 1); continue; } let m = this.banks[this.f.banks.indexOf(p.bank)]; if (!m) { m = this.banks[this.f.banks.indexOf(p.bank)] = this.make(BANK, true); m.bank = p.bank; } this.put(m, p.id, p); m.count = p.bank.n; } T.clear();
    for (const m of [...this.banks, this.bits, this.scraps]) { if (!m || m.hi < 0) continue; for (const a of [m.instanceMatrix, m.aD, ...(m.fresh ? [m.aC, ...m.extra] : [])]) { a.clearUpdateRanges(); a.addUpdateRange(m.lo * a.itemSize, (m.hi - m.lo + 1) * a.itemSize); a.needsUpdate = true; } m.moved = true; m.fresh = false; m.lo = 1e9; m.hi = -1; }
    if (++this.age % 20 === 1) for (const m of this.banks) if (m?.moved) this.bound(m); return true;
  }
  bound(m) { m.moved = false; const a = m.instanceMatrix.array; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < m.count; i++) { const o = i * 16; if (!a[o + 15]) continue; x0 = Math.min(x0, a[o + 12]); x1 = Math.max(x1, a[o + 12]); z0 = Math.min(z0, a[o + 14]); z1 = Math.max(z1, a[o + 14]); } if (x1 < x0) return; m.frustumCulled = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 2, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0) / 2 + 9); }
}
