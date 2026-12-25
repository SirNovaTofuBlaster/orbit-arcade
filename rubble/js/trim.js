// Ultra only: photographed surfaces for the walls and roofs, and the parts that make a box look like a house. They fall off when the building is hit.
import * as THREE from '../../shared/vendor/three-kit.js';
const N = 8, PX = 512;
export function surfaces(U) {
  U.tReal = { value: new THREE.DataArrayTexture(new Uint8Array(4 * N).fill(128), 1, 1, N) }; U.tReal.value.needsUpdate = true; U.uReal = { value: 0 }; U.uAvg = { value: Array.from({ length: N }, () => new THREE.Vector3(0.3, 0.3, 0.3)) };
  const pic = async (n) => { const im = new Image(); im.src = new URL(`../real/${n}.webp`, import.meta.url).href; await im.decode(); const c = document.createElement('canvas'); c.width = PX * 4; c.height = PX * 2; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return (i) => x.getImageData(i % 4 * PX, Math.floor(i / 4) * PX, PX, PX).data; };
  Promise.all([pic('colour'), pic('height')]).then(([c, h]) => {
    const n = PX * PX, d = new Uint8Array(n * 4 * N); for (let i = 0; i < N; i++) { const a = c(i), b = h(i), s = [0, 0, 0]; for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) { const f = (y * PX + x) * 4, t = (i * n + (PX - 1 - y) * PX + x) * 4; for (let k = 0; k < 3; k++) { d[t + k] = a[f + k]; s[k] += (a[f + k] / 255) ** 2.2; } d[t + 3] = b[f]; } U.uAvg.value[i].set(s[0] / n, s[1] / n, s[2] / n); }
    const t = new THREE.DataArrayTexture(d, PX, PX, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = 1008; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; U.tReal.value.dispose(); U.tReal.value = t; U.uReal.value = 1;
  }).catch((e) => console.warn('surfaces', e));
}
export function realWalls(f) {
  return f.replace('void main() {', 'uniform sampler2DArray tReal;uniform float uReal;uniform vec3 uAvg[8];\nvoid main() {')
    .replace('face=vLN.x*3.+vLN.z*7.;', `face=vLN.x*3.+vLN.z*7.;
if(uReal>.5){float ay=abs(vLN.y),L=-1.,ti=.5,am=.01;vec2 q=vec2(U,VV)*.5;vec3 kc=vCol;
if(ay>.12&&ay<.96){bool ax=abs(vLN.x)>abs(vLN.z);q=vec2(ax?vLP.z*vSz.z:vLP.x*vSz.x,vLP.y*length(vec2(vSz.y,.5*(ax?vSz.x:vSz.z))))*.42;bool warm=vCol.r>vCol.b*1.7;L=warm?4.:fract(sd*7.)<.5?5.:6.;ti=warm?.3:.25;am=.05;}
else if(side){if(sd>1.5){L=0.;ti=1.;am=.02;kc=vec3(.72,.67,.58);}else if(st<.5||st>7.25&&st<7.35){L=0.;ti=1.;am=.02;}else if(st<1.5||st>7.15&&st<7.25){L=fract(sd*5.)<.5?1.:2.;ti=.42;am=.022;}else if(st<2.5||st>7.35&&st<7.45){L=3.;ti=.8;am=.006;}}
if(L>-.5){vec4 x=texture(tReal,vec3(q+vec2(sd*3.,0.),L));vec3 t=pow(x.rgb,vec3(2.2)),av=uAvg[int(L)];col=mix(t*1.15,kc*t/max(av,vec3(.02)),ti);uH=(x.a-.5)*am*(1.-smoothstep(.01,.05,max(fwidth(q.x),fwidth(q.y))));}}`)
    .replace('if(st<1.5&&st>.5){vec2 q=vec2(U*3.2,VV*9.)', 'if(uReal<.5&&st<1.5&&st>.5){vec2 q=vec2(U*3.2,VV*9.)').replace('vec3 gl=st>2.5&&st<3.5?', 'uH*=1.-win;vec3 gl=st>2.5&&st<3.5?')
    .replace('if(st<1.5&&st>.5){vec2 q=vec2(U*3.2,VV*9.);q.x+=mod(floor(q.y),2.)*.5;vec2 qf=abs(fract(q)-.5);uH=', 'if(uReal>.5){}else if(st<1.5&&st>.5){vec2 q=vec2(U*3.2,VV*9.);q.x+=mod(floor(q.y),2.)*.5;vec2 qf=abs(fract(q)-.5);uH=').replace('if(st<.5){float lap', 'if(uReal<.5&&st<.5){float lap')
    .replace('if(roof){bool ax', 'if(roof&&uReal>.5){vec2 q3=vLP.xz*vSz.xz;c=mix(c,c*vec3(.4,.5,.28),smoothstep(.55,.8,fb(q3*.8+sd*5.))*.6);c*=.7+.5*n2(q3*.9+sd*3.);}else if(roof){bool ax');
}
// everything is a box: where, how big, what colour, what it's made of (7 painted, 7.2 brick, 7.3 boards, 7.4 concrete)
const WHITE = [0.62, 0.6, 0.55], DARK = [0.05, 0.05, 0.055], STONE = [0.3, 0.29, 0.27], DOORS = [[0.22, 0.03, 0.03], [0.03, 0.09, 0.13], [0.05, 0.12, 0.06], [0.16, 0.08, 0.035], [0.02, 0.02, 0.025]], BRICK = [0.34, 0.13, 0.08];
export function trim(city, wall, inst, group, reach = 74) {
  const big = [], small = [], own = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), h = city.home || { x: 0, z: 0 }, rnd = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  city.buildings.forEach((b, id) => {
    if (Math.hypot(b.x - h.x, b.z - h.z) > reach || !b.extras) return; const c0 = b.grid.find((c) => c >= 0); if (c0 === undefined) return; const mat = city.MAT[city.mat[c0]], r = (k) => rnd(id * 7.3 + k), w = b.w, d = b.d, y0 = b.base || 0, list = []; let top = y0; for (const c of b.grid) if (c >= 0) top = Math.max(top, city.y[c] + city.hy[c]); const H = top - y0, add = (l, x, y, z, sx, sy, sz, c, m = 7, rz = 0) => list.push([l, b.x + x, y0 + y, b.z + z, sx, sy, sz, c, m, rz]);
    if (b.grid.some((c) => c < 0)) return;
    // sills, frames and shutters around windows the walls already have
    const faces = [[0, 1, w, d / 2], [0, -1, w, d / 2], [1, 0, d, w / 2], [-1, 0, d, w / 2]], onto = (l, [nx, nz, , o], u, y, sw, sh, out, c, m) => add(l, nx ? nx * (o + out / 2) : u, y, nz ? nz * (o + out / 2) : u, nx ? out : sw, sh, nz ? out : sw, c, m);
    const block = city.lot.reduce((a, v) => (Math.abs(v + city.block / 2 - b.z) < Math.abs(a - b.z) ? v + city.block / 2 : a), 1e9), front = b.z >= block ? 0 : 1;
    const wins = (bw, fh, lo, hi, f) => faces.forEach((F, i) => { const nb = Math.max(1, Math.floor(F[2] / bw + 0.5)), nf = Math.max(1, Math.floor(H / fh + 0.5)), cw = F[2] / nb, ch = H / nf; for (let a = 0; a < nb; a++) for (let k = 0; k < nf; k++) f(F, (a + 0.5) * cw - F[2] / 2, k * ch, cw, ch, lo, hi, i, a, k, nb); });
    if (mat === 'house') {
      const roof = b.extras.map(([, c]) => c).find((c) => city.shape[c] === 2); if (roof === undefined) return; const rh = city.hy[roof] * 2, rw = city.hx[roof], rd = city.hz[roof], ang = Math.atan2(rh, rw), len = Math.hypot(rh, rw), shut = r(1) < 0.55, sc = DOORS[Math.floor(r(2) * 5)], dc = DOORS[Math.floor(r(3) * 5)];
      add(big, 0, 0.12, 0, w + 0.14, 0.24, d + 0.14, STONE, 7.4); for (const x of [-1, 1]) for (const z of [-1, 1]) add(small, x * w / 2, H / 2, z * d / 2, 0.13, H, 0.13, WHITE);
      wins(1.7, 1.75, [0.3, 0.3], [0.7, 0.72], (F, u, y, cw, ch, lo, hi, i, a, k, nb) => { const door = i === front && !k && a === Math.floor((nb - 1) / 2), y1 = y + lo[1] * ch, y2 = y + hi[1] * ch, ww = 0.4 * cw; if (door) { const s = F[1]; onto(small, F, u, 0.86, 0.92, 1.36, 0.07, WHITE); onto(small, F, u, 0.84, 0.72, 1.24, 0.11, dc); onto(small, F, u + 0.26, 0.82, 0.05, 0.05, 0.17, [0.5, 0.38, 0.12]); onto(small, F, u, 1.18, 0.4, 0.26, 0.13, DARK); onto(big, F, u, 0.16, 1.5, 0.22, 0.85, STONE, 7.4); onto(big, F, u, 0.06, 1.1, 0.12, 1.2, STONE, 7.4); onto(big, F, u, 1.66, 1.7, 0.1, 1.0, [0.16, 0.15, 0.15]); for (const x of [-0.72, 0.72]) add(small, u + x, 0.93, s * (d / 2 + 0.86), 0.1, 1.4, 0.1, WHITE); return; }
        onto(small, F, u, y1 - 0.04, ww + 0.26, 0.08, 0.16, WHITE); onto(small, F, u, y2 + 0.05, ww + 0.22, 0.1, 0.1, WHITE); for (const x of [-1, 1]) if (shut) onto(small, F, u + x * (ww / 2 + 0.15), (y1 + y2) / 2, 0.22, y2 - y1 + 0.06, 0.06, sc); else onto(small, F, u + x * (ww / 2 + 0.04), (y1 + y2) / 2, 0.08, y2 - y1, 0.07, WHITE); });
      for (const x of [-1, 1]) { add(small, x * (rw + 0.03), H + 0.0, 0, 0.13, 0.13, rd * 2 + 0.1, WHITE); add(small, x * (w / 2 + 0.07), H / 2, -(d / 2 - 0.12), 0.08, H, 0.08, WHITE); for (const z of [-1, 1]) add(big, x * rw / 2, H + rh / 2 + 0.03, z * (rd + 0.03), len + 0.06, 0.17, 0.09, WHITE, 7, -x * ang); }
      add(small, 0, H + rh + 0.02, 0, 0.2, 0.1, rd * 2 + 0.08, [0.12, 0.1, 0.1]); for (const z of [-1, 1]) { add(small, 0, H + rh * 0.36, z * (rd + 0.02), 0.6, 0.56, 0.07, WHITE); add(small, 0, H + rh * 0.36, z * (rd + 0.05), 0.42, 0.38, 0.07, DARK); }
      const cx = (r(4) < 0.5 ? -1 : 1) * w * 0.24, cz = (r(5) - 0.5) * d * 0.5; add(big, cx, H + rh * 0.72, cz, 0.5, rh * 1.05 + 0.3, 0.5, BRICK, 7.2); add(big, cx, H + rh * 1.25 + 0.17, cz, 0.62, 0.1, 0.62, STONE); for (const x of [-0.11, 0.11]) add(small, cx + x, H + rh * 1.25 + 0.31, cz, 0.13, 0.22, 0.13, [0.3, 0.12, 0.07]);
      if (r(6) < 0.5) { const s = r(7) < 0.5 ? 1 : -1; add(big, s * (w / 2 + 0.24), 0.36, d * 0.2, 0.4, 0.5, 0.62, [0.34, 0.35, 0.34]); add(small, s * (w / 2 + 0.45), 0.36, d * 0.2, 0.03, 0.36, 0.42, DARK); }
    } else if (mat === 'brick' || mat === 'concrete') {
      const brick = mat === 'brick', edge = brick ? [0.4, 0.36, 0.3] : [0.42, 0.41, 0.38], bw = brick ? 1.0 : 1.25; for (const F of faces) { onto(big, F, 0, H - 0.02, F[2] + 0.34, 0.2, 0.17, edge, 7.4); onto(big, F, 0, H + 0.24, F[2] + 0.02, 0.5, -0.16, edge, 7.4); if (brick) onto(small, F, 0, H - 0.2, F[2] + 0.16, 0.1, 0.09, edge, 7.4); onto(small, F, 0, 0.16, F[2] + 0.14, 0.32, 0.08, STONE, 7.4); }
      if (H < 16) wins(bw, 1.16, brick ? [0.26, 0.24] : [0.08, 0.32], brick ? [0.74, 0.82] : [0.92, 0.8], (F, u, y, cw, ch, lo, hi, i, a, k, nb) => { if (F[3] * 2 > 1e3) return; const ww = (hi[0] - lo[0]) * cw; onto(small, F, u, y + lo[1] * ch - 0.03, ww + 0.12, 0.06, 0.12, edge, 7.4); if (brick) onto(small, F, u, y + hi[1] * ch + 0.04, ww + 0.1, 0.1, 0.06, edge, 7.4); });
      const nb = Math.max(1, Math.floor(w / bw + 0.5)), u = (Math.floor(nb / 2) + 0.5) * w / nb - w / 2, F = faces[front]; onto(big, F, u, 0.72, 1.1, 1.44, 0.1, edge, 7.4); onto(small, F, u, 0.68, 0.86, 1.3, 0.14, DARK); onto(big, F, u, 1.52, 1.5, 0.09, 0.8, [0.1, 0.1, 0.1]); onto(big, F, u, 0.07, 1.4, 0.14, 0.7, STONE, 7.4);
      const rx = (r(1) - 0.5) * w * 0.4, rz = (r(2) - 0.5) * d * 0.4; add(big, rx, H + 0.55, rz, 1.5, 1.1, 1.3, brick ? BRICK : edge, brick ? 7.2 : 7.4); add(small, rx, H + 1.13, rz, 1.66, 0.08, 1.46, STONE); add(small, rx, H + 0.42, rz + 0.68, 0.6, 0.84, 0.05, DARK); for (let q = 0; q < 2; q++) { const x = (r(8 + q) - 0.5) * w * 0.7, z = (r(11 + q) - 0.5) * d * 0.7; add(big, x, H + 0.3, z, 0.8, 0.55, 0.6, [0.36, 0.37, 0.37]); add(small, x, H + 0.6, z, 0.5, 0.06, 0.4, DARK); }
    } else return;
    const mine = []; for (const [l, ...q] of list) { mine.push([l, l.length]); l.push([...q, id]); } own.set(b, mine);
  });
  const make = (l, cast) => { const m = inst(new THREE.BoxGeometry(1, 1, 1), wall, Math.max(1, l.length)); m.castShadow = cast; m.count = l.length; m.userData.small = !cast; l.forEach(([x, y, z, sx, sy, sz, c, mat, rz, id], i) => { M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, 0, rz)), S.set(Math.abs(sx), sy, Math.abs(sz))); M.toArray(m.instanceMatrix.array, i * 16); m.iCol.set(c, i * 3); m.iDat.set([mat, id * 0.618 % 1, 0, 0], i * 4); }); group.add(m); return m; };
  const meshes = new Map([[big, make(big, true)], [small, make(small, false)]]);
  return { n: big.length + small.length, drop(b) { const l = own.get(b); if (!l) return; own.delete(b); for (const [q, i] of l) { const m = meshes.get(q); m.instanceMatrix.array.fill(0, i * 16, i * 16 + 16); m.instanceMatrix.needsUpdate = true; } } };
}
