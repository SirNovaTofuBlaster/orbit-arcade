// Draws the arena, the wreckage and the garage turntable. It shows whatever cars it is given and
// turns events (dents, wrecks, explosions) into bent metal, flying panels, smoke and fire.
import * as THREE from '../../shared/vendor/three-kit.js';
import { R, FACES, ground } from './sim.js';
import { makeCar } from './car.js';

const { RoomEnvironment } = THREE;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const flat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0.05, flatShading: true, ...o });
export const POWER_COL = { repair: '#4ad66d', nitro: '#38b6ff', steel: '#cfd6de', ram: '#ff7a1a', shock: '#c77dff', mine: '#ff3b30' };

function base(canvas, { span, el = 0.66, az = Math.PI / 4, shadow = 34, dpr, bg = '#17120e' }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(dpr || Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42;
  scene.add(new THREE.HemisphereLight('#e6ecf5', '#4a3a2e', 0.8)); const sun = new THREE.DirectionalLight('#fff0d8', 3.0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 140 }); scene.add(sun, sun.target);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 260), at = V(0, 0, 0), S = { w: 0, h: 0, span, pr: 1 };
  const place = (sx = 0, sy = 0) => {
    const w = canvas.clientWidth || 800, h = canvas.clientHeight || 600; if (w !== S.w || h !== S.h) { S.w = w; S.h = h; renderer.setSize(w, h, false); }
    const asp = w / h, half = S.span / 2 * Math.max(1, Math.min(1.25, asp / 1.6)) * (asp < 1 ? 0.62 : 1) * (w < 1000 && asp > 1 ? 0.88 : 1); cam.left = -half; cam.right = half; cam.top = half / asp; cam.bottom = -half / asp; cam.updateProjectionMatrix(); S.unit = h * renderer.getPixelRatio() / (2 * half / asp);
    cam.position.set(at.x + Math.sin(az) * Math.cos(el) * 110, at.y + Math.sin(el) * 110, at.z + Math.cos(az) * Math.cos(el) * 110); cam.lookAt(at); cam.translateX(sx); cam.translateY(sy); cam.updateMatrixWorld();
    sun.target.position.copy(at); sun.position.set(at.x - 26, at.y + 48, at.z + 14);
  };
  return { renderer, scene, cam, at, S, place, sun };
}

// ---------- smoke, fire, sparks and dust: soft round points ----------
function particles(scene, max, additive) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(max * 3), C = new Float32Array(max * 4), Z = new Float32Array(max), list = [];
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('tint', new THREE.BufferAttribute(C, 4)); g.setAttribute('size', new THREE.BufferAttribute(Z, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { unit: { value: 20 } }, vertexShader: 'attribute vec4 tint;attribute float size;uniform float unit;varying vec4 c;void main(){c=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size*unit;}', fragmentShader: `varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;float a=${additive ? '1.-smoothstep(.0,1.,d)' : '1.-smoothstep(.55,1.,d)'};if(a<=.01)discard;gl_FragColor=vec4(c.rgb,c.a*a);}` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
  return {
    clear() { list.length = 0; },
    add(o) { if (list.length >= max) list.shift(); list.push({ age: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 1, grow: 0, a: 1, ...o }); },
    step(dt, unit) {
      m.uniforms.unit.value = unit; let n = 0;
      for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; p.age += dt; if (p.age >= p.life) { list[i] = list[list.length - 1]; list.pop(); } }
      for (const p of list) { const e = Math.exp(-p.drag * dt); p.vx *= e; p.vz *= e; p.vy = p.vy * e - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const h = ground(p.x, p.z) + 0.05; if (p.g && p.y < h) { p.y = h; p.vy *= -0.35; } const k = p.age / p.life; P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; const c = p.to && k > 0 ? 1 - k : 1; C[n * 4] = p.c[0] * c + (p.to ? p.to[0] * k : 0); C[n * 4 + 1] = p.c[1] * c + (p.to ? p.to[1] * k : 0); C[n * 4 + 2] = p.c[2] * c + (p.to ? p.to[2] * k : 0); C[n * 4 + 3] = p.a * (k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88); Z[n] = p.size + p.grow * p.age; n++; }
      g.setDrawRange(0, n); for (const k in g.attributes) g.attributes[k].needsUpdate = true;
    },
  };
}

// ---------- tyre marks, scorch and oil stay on the dirt ----------
function marks(scene, max) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(max * 18), C = new Float32Array(max * 24); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 4));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); mesh.frustumCulled = false; mesh.renderOrder = 1; scene.add(mesh); let n = 0;
  const quad = (pts, c, a) => { const i = n++ % max; [0, 1, 2, 0, 2, 3].forEach((q, k) => { const [x, z] = pts[q]; P.set([x, ground(x, z) + 0.06, z], i * 18 + k * 3); C.set([...c, Array.isArray(a) ? a[q] : a], i * 24 + k * 4); }); for (const k in g.attributes) { const at = g.attributes[k]; at.needsUpdate = true; } g.setDrawRange(0, Math.min(n, max) * 6); };
  return { quad, clear() { n = 0; g.setDrawRange(0, 0); }, blot(x, z, r, c, a) { const m = 14; for (let i = 0; i < m; i++) { const A = i / m * TAU, B = (i + 1) / m * TAU, q = r * (0.8 + 0.35 * Math.abs(Math.sin(i * 7.3 + x))), w = r * (0.8 + 0.35 * Math.abs(Math.sin((i + 1) % m * 7.3 + x))); quad([[x, z], [x + Math.sin(A) * q, z + Math.cos(A) * q], [x + Math.sin(B) * w, z + Math.cos(B) * w], [x, z]], c, [a, 0, 0, a]); } } };
}

function arena(scene) {
  const G = new THREE.Group(); scene.add(G); const box = (m, x, y, z, w, h, d, ry = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  // dirt
  const n = 150, g = new THREE.PlaneGeometry(130, 130, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color('#a08464'), b = new THREE.Color('#7f6549'), o = new THREE.Color('#4b4037'), t = new THREE.Color();
  const noise = (x, z) => Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2) * 0.5 + Math.sin(z * 0.47 + Math.sin(x * 0.19) * 2.4) * 0.5;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), ins = Math.max(...FACES.map((f) => x * f[0] + z * f[1])), h = ground(x, z); p.setY(i, ins < R + 1 ? h : -0.02); t.copy(a).lerp(b, 0.5 + 0.35 * noise(x, z) + rnd(-0.12, 0.12)); const ring = Math.abs(Math.hypot(x, z) - 27); if (ring < 6) t.lerp(b, 0.35 * (1 - ring / 6)); if (h > 0.05) t.lerp(new THREE.Color('#bda07c'), Math.min(0.6, h * 0.4)); if (ins > R + 0.5) t.copy(o).multiplyScalar(rnd(0.75, 1)); c.set([t.r, t.g, t.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const floor = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); floor.receiveShadow = true; G.add(floor);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), flat('#3d342d')); far.position.y = -0.06; G.add(far);
  // walls: striped concrete blocks. The two sides nearest the viewer stay low.
  const con = flat('#b9b4aa'), red = flat('#d6331f'), wht = flat('#ece6d8'), yel = flat('#f2b81c'), blk = flat('#22201f'), len = 2 * R * Math.tan(Math.PI / 8);
  FACES.forEach(([nx, nz], f) => { const ry = Math.atan2(nx, nz), tx = nz, tz = -nx, k = 9, w = len / k, far = nx + nz < 0.9; for (let i = 0; i < k; i++) { const s = (i - (k - 1) / 2) * w, x = nx * (R + 0.6) + tx * s, z = nz * (R + 0.6) + tz * s; box(con, x, 0, z, w - 0.06, 0.95, 1.1, ry); box(i % 2 ? red : wht, x, 0.95, z, w - 0.06, 0.32, 1.12, ry); }
    if (!far) return;
    // stands with a crowd on the far sides
    for (let s = 0; s < 5; s++) box(s % 2 ? flat('#4a5058') : flat('#5b626b'), nx * (R + 4.4 + s * 1.7), 0, nz * (R + 4.4 + s * 1.7), len * 0.9 + s * 0.9, 1.3 + s * 1.05, 1.7, ry);
    box(blk, nx * (R + 2.1), 0, nz * (R + 2.1), len * 0.94, 2.0, 0.25, ry); for (let i = 0; i < 6; i++) box([yel, red, wht][(i + f) % 3], nx * (R + 1.95) + tx * (i - 2.5) * len * 0.15, 0.6, nz * (R + 1.95) + tz * (i - 2.5) * len * 0.15, len * 0.13, 1.1, 0.1, ry);
  });
  const fans = []; FACES.forEach(([nx, nz]) => { if (nx + nz >= 0.9) return; for (let s = 0; s < 5; s++) for (let i = 0; i < 27; i++) if (rnd() < 0.86) { const q = (i - 13) / 13 * len * 0.44 + rnd(-0.2, 0.2), r = R + 4.4 + s * 1.7; fans.push([nx * r + nz * q, 1.3 + s * 1.05, nz * r - nx * q, Math.atan2(-nx, -nz), rnd(TAU)]); } });
  const crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.95, 0.4), flat('#ffffff'), fans.length), heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), flat('#ffffff'), fans.length), pal = ['#d6331f', '#f2b81c', '#2f7fe0', '#ece6d8', '#3f8f4f', '#22201f', '#e07a2f', '#7d5bbf'], skin = ['#e9b48c', '#c98a5e', '#8a5a3c', '#f0c9a4'];
  fans.forEach((q, i) => { crowd.setColorAt(i, t.set(pal[Math.floor(rnd(pal.length))])); heads.setColorAt(i, t.set(skin[Math.floor(rnd(4))])); }); G.add(crowd, heads);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = V(1, 1, 1), up = V(0, 1, 0);
  // floodlights, scrap piles and crushed cars outside
  const lamp = new THREE.MeshBasicMaterial({ color: '#fff4cf' }); for (const k of [3.5, 4.5, 5.5]) { const A = k * Math.PI / 4, x = Math.sin(A) * (R + 15), z = Math.cos(A) * (R + 15); box(blk, x, 0, z, 0.6, 17, 0.6); const h = box(blk, x, 15.5, z, 5.4, 3, 0.5, A); h.rotation.x = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const l = box(lamp, x - Math.sin(A) * 0.4 + Math.cos(A) * (i - 1.5) * 1.25, 15.8 + j * 1.3, z - Math.cos(A) * 0.4 - Math.sin(A) * (i - 1.5) * 1.25, 1, 1, 0.3, A); l.castShadow = false; } }
  const rust = ['#8b4a2b', '#6f4a3a', '#54606b', '#7d3a2a', '#a06a2c', '#3f5a63'].map((k) => flat(k)); for (let i = 0; i < 150; i++) { const A = rnd(-0.55, 2.1), r = R + rnd(4, 17), x = Math.sin(A) * r * 1.06, z = Math.cos(A) * r * 1.06; if (Math.max(...FACES.map((f) => x * f[0] + z * f[1])) < R + 3.2) continue; const w = rnd(1.2, 2.6); for (let k = 0; k < 1 + rnd(2); k++) box(rust[Math.floor(rnd(6))], x + rnd(-0.3, 0.3), k * 1.1, z + rnd(-0.3, 0.3), w, 1.05, rnd(1.2, 2.4), rnd(3)); }
  const at = V(0, 0, 0); let turn = 0;
  return (s, hype) => { // half the crowd moves each frame, which nobody notices and costs half as much
    turn ^= 1; for (let i = turn; i < fans.length; i += 2) { const q = fans[i], j = Math.max(0, Math.sin(s * (5 + hype * 5) + q[4])) * (0.12 + hype * 0.6); Q.setFromAxisAngle(up, q[3]); crowd.setMatrixAt(i, M.compose(at.set(q[0], q[1] + 0.47 + j, q[2]), Q, one)); heads.setMatrixAt(i, M.compose(at.set(q[0], q[1] + 1.15 + j, q[2]), Q, one)); }
    crowd.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  };
}

const wheelGeo = () => { const g = new THREE.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2).toNonIndexed(), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) c.push(0.05, 0.05, 0.055); const hub = new THREE.CylinderGeometry(0.55, 0.55, 1.06, 6).rotateZ(Math.PI / 2).toNonIndexed(), P = [...p.array, ...hub.attributes.position.array]; for (let i = 0; i < hub.attributes.position.count; i++) c.push(0.72, 0.73, 0.75); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); o.computeVertexNormals(); return o; };
const WHEELS = [[1, 1.3], [-1, 1.3], [1, -1.32], [-1, -1.32]];

// ---------- the match ----------
export function createArena(canvas, opt = {}) {
  const K = base(canvas, { span: opt.span || 44, dpr: opt.dpr }), { scene, at } = K, crowd = arena(scene), smoke = particles(scene, 1100, false), fire = particles(scene, 900, true), dirt = marks(scene, 5200);
  let sim = null, models = [], world = null, wheels = null, barrels = [], tyres = [], barrelMesh = null, band = null, tyreMesh = null, off = null; const wGeo = wheelGeo(), wMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
  const drumGeo = new THREE.CylinderGeometry(0.48, 0.48, 1.25, 12).translate(0, 0.625, 0), bandGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12).translate(0, 0.625, 0), tyreGeo = new THREE.TorusGeometry(0.42, 0.2, 6, 12).rotateX(Math.PI / 2).translate(0, 0.2, 0), drumMat = flat('#c8281a', { metalness: 0.3, roughness: 0.5 }), bandMat = flat('#f2b81c'), tyreMat = flat('#26262a');
  const scraps = [], picks = new Map(), mines = new Map(), rings = []; let quiet = false, shake = 0, hype = 0, time = 0, me = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // a new round: clear away the old cars, scrap and marks
  function load(s, mine, offsets = null) {
    if (world) { world.traverse((o) => { if (o.geometry && o.geometry !== wGeo && o.geometry !== drumGeo && o.geometry !== bandGeo && o.geometry !== tyreGeo && o.geometry !== pickGeo && o.geometry !== ringGeo) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); scene.remove(world); }
    world = new THREE.Group(); scene.add(world); scraps.length = rings.length = 0; picks.clear(); mines.clear(); smoke.clear(); fire.clear(); dirt.clear(); shake = hype = 0; sim = s; me = mine; off = offsets;
    models = sim.cars.map((c, i) => { const m = makeCar({ colour: c.colour, stripe: c.stripe, number: c.number, style: c.style, up: c.up }), g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(m.mesh); world.add(g); return { ...m, g, spin: 0, lost: [], prev: null, i }; });
    barrels = sim.props.filter((p) => p.kind === 'barrel'); tyres = sim.props.filter((p) => p.kind === 'tyre');
    wheels = new THREE.InstancedMesh(wGeo, wMat, sim.cars.length * 4); barrelMesh = new THREE.InstancedMesh(drumGeo, drumMat, barrels.length); band = new THREE.InstancedMesh(bandGeo, bandMat, barrels.length); tyreMesh = new THREE.InstancedMesh(tyreGeo, tyreMat, tyres.length);
    for (const m of [wheels, barrelMesh, band, tyreMesh]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; world.add(m); }
    const c = sim.cars[me]; if (c) { at.x = c.x * 0.8; at.z = c.z * 0.8; }
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), T = V(0, 0, 0), S1 = V(1, 1, 1), zero = V(0, 0, 0), loc = new THREE.Matrix4();
  const spark = (x, y, z, n, v) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(0.3, 1) * v; fire.add({ x, y, z, vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: rnd(0.2, 0.9) * v, g: 20, drag: 0.6, life: rnd(0.25, 0.7), size: rnd(0.14, 0.32), c: [1, 0.85, 0.45], to: [1, 0.3, 0.05] }); } };
  const puff = (x, y, z, dark, size, vy = 1.5, life = 1.6) => { const k = dark ? rnd(0.06, 0.14) : rnd(0.68, 0.8); smoke.add({ x, y, z, vx: rnd(-0.6, 0.6), vz: rnd(-0.6, 0.6), vy, drag: 0.7, life: rnd(0.7, 1) * life, size, grow: 1.5, a: dark ? 0.62 : 0.4, c: [k, k * 0.98, k * 0.96] }); };
  const dust = (x, z, size, a = 0.35, vx = 0, vz = 0) => smoke.add({ x, y: ground(x, z) + 0.3, z, vx: vx + rnd(-1, 1), vz: vz + rnd(-1, 1), vy: rnd(0.4, 1.3), drag: 2, life: rnd(0.5, 1.1), size, grow: 2.4, a, c: [0.74, 0.56, 0.38] });
  function throwPart(m, c, p, dx, dz, power) {
    const t = m.tear(p); if (!t) return; T.set(...t.at).applyMatrix4(m.g.matrixWorld);
    if (t.glass) { for (let i = 0; i < 26; i++) smoke.add({ x: T.x + rnd(-0.8, 0.8), y: T.y, z: T.z + rnd(-0.8, 0.8), vx: c.vx * 0.5 + rnd(-6, 6), vy: rnd(1, 7), vz: c.vz * 0.5 + rnd(-6, 6), g: 20, drag: 0.4, life: rnd(0.8, 1.8), size: rnd(0.12, 0.24), a: 1, c: [0.75, 0.92, 1] }); return; }
    t.mesh.position.copy(T); t.mesh.quaternion.copy(m.g.quaternion); world.add(t.mesh); const s = Math.min(1, power / 20);
    scraps.push({ m: t.mesh, vx: c.vx * 0.6 + dx * 7 * s + rnd(-3, 3), vz: c.vz * 0.6 + dz * 7 * s + rnd(-3, 3), vy: rnd(3.5, 8) * (0.6 + s * 0.6), ax: V(rnd(-1, 1), rnd(-0.4, 0.4), rnd(-1, 1)).normalize(), w: rnd(4, 13), r: 0.9 }); if (scraps.length > 90) { const o = scraps.shift(); world.remove(o.m); o.m.geometry.dispose(); }
  }
  function boomFx(x, y, z, r) {
    for (let i = 0; i < 46; i++) { const a = rnd(TAU), s = rnd(2, 11); fire.add({ x, y: y + 0.6, z, vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: rnd(1, 10), drag: 2.6, life: rnd(0.35, 0.95), size: rnd(1.4, 3.6), grow: 1.5, a: 0.85, c: [1, 0.62, 0.2], to: [0.75, 0.12, 0.02] }); }
    for (let i = 0; i < 24; i++) puff(x + rnd(-1.6, 1.6), y + rnd(0.5, 2.4), z + rnd(-1.6, 1.6), true, rnd(1.4, 2.8), rnd(2, 6), 2.6); spark(x, y + 0.8, z, 40, 15); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; dust(x + Math.sin(a) * 2, z + Math.cos(a) * 2, 1.8, 0.5, Math.sin(a) * 11, Math.cos(a) * 11); }
    dirt.blot(x, z, r * 0.55, [0.05, 0.04, 0.035], 0.75); ringFx(x, z, r * 1.25, '#ffd9a0');
  }
  function ringFx(x, z, r, c) { const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.position.set(x, ground(x, z) + 0.4, z); world.add(m); rings.push({ m, t: 0, r }); }
  const near = (x, z) => Math.max(0, 1 - Math.hypot(x - at.x, z - at.z) / 32);
  function handle(e, silent) {
    if (silent && e.type !== 'dent' && e.type !== 'wreck' && e.type !== 'use') return;
    const c = sim.cars[e.car], m = models[e.car];
    if (e.type === 'dent') { const off = m.dent(e.lx, e.roof ? 1.5 : 0.68, e.lz, e.dx, e.dz, e.power, e.zone, e.roof), s = Math.sin(c.a), k = Math.cos(c.a); for (const p of off) throwPart(m, c, p, e.dx * k + e.dz * s, -e.dx * s + e.dz * k, e.power); if (c.zone[e.zone] < 8 && !m.lost.length && e.power > 9) loseWheel(m, c, e.zone); } else if (e.type === 'crash') { spark(e.x, e.y, e.z, Math.min(46, e.power * 2), 5 + e.power * 0.45); if (e.power > 8) for (let i = 0; i < e.power * 0.5; i++) dust(e.x + rnd(-1, 1), e.z + rnd(-1, 1), 1.2, 0.4); shake = Math.max(shake, Math.min(0.9, e.power / 28) * near(e.x, e.z)); if (e.power > 15) hype = 1; } else if (e.type === 'land') { for (let i = 0; i < 9; i++) dust(e.x + rnd(-1.6, 1.6), e.z + rnd(-1.6, 1.6), 1.3, 0.45); } else if (e.type === 'boom') { boomFx(e.x, e.y, e.z, e.r); shake = Math.max(shake, 1.1 * near(e.x, e.z)); hype = 1; } else if (e.type === 'wreck') { for (const p of m.parts) if (p.on && p.strength < 1e8 && rnd() < 0.8) throwPart(m, c, p, rnd(-1, 1), rnd(-1, 1), 24); while (m.lost.length < 2) loseWheel(m, c, rnd() < 0.5 ? 'l' : 'r'); m.burn(); m.fire = 9; } else if (e.type === 'use') { ringFx(e.x, e.z, e.kind === 'shock' ? 11 : 3.4, POWER_COL[e.kind]); if (e.kind === 'repair') m.mend(0.55); if (e.kind === 'shock') { shake = Math.max(shake, 0.6 * near(e.x, e.z)); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; dust(e.x + Math.sin(a) * 3, e.z + Math.cos(a) * 3, 1.8, 0.5, Math.sin(a) * 17, Math.cos(a) * 17); } } } else if (e.type === 'pick') ringFx(e.x, e.z, 2.6, POWER_COL[e.kind]);
  }
    function loseWheel(m, c, zone) { const pick = WHEELS.findIndex(([sx, z], i) => !m.lost.includes(i) && (zone === 'f' ? z > 0 : zone === 'b' ? z < 0 : zone === 'l' ? sx > 0 : sx < 0)); if (pick < 0) return m.lost.push(-1); m.lost.push(pick); const [sx, z] = WHEELS[pick], w = new THREE.Mesh(wGeo, wMat); w.scale.set(m.wheel.w, m.wheel.r, m.wheel.r); w.castShadow = true; T.set(sx, 0.5, z).applyMatrix4(m.g.matrixWorld); w.position.copy(T); w.quaternion.copy(m.g.quaternion); world.add(w); const out = V(sx, 0, 0).applyQuaternion(m.g.quaternion); scraps.push({ m: w, vx: c.vx + out.x * 5, vz: c.vz + out.z * 5, vy: rnd(3, 6), ax: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), w: rnd(6, 14), r: 0.45 }); }

  const pickGeo = new THREE.OctahedronGeometry(0.75), ringGeo = new THREE.TorusGeometry(1.35, 0.08, 6, 30).rotateX(Math.PI / 2);
  function syncItems(s) {
    for (const p of sim.pickups) if (!picks.has(p)) { const g = new THREE.Group(), c = POWER_COL[p.kind], m = new THREE.Mesh(pickGeo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, flatShading: true, roughness: 0.3 })), r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: c })), beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 7, 20, 1, true).translate(0, 3.5, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.castShadow = true; g.add(m, r, beam); g.position.set(p.x, ground(p.x, p.z) + 0.1, p.z); world.add(g); picks.set(p, g); }
    for (const [p, g] of picks) { if (!sim.pickups.includes(p)) { world.remove(g); picks.delete(p); continue; } g.children[0].position.y = 1.35 + Math.sin(s * 3 + p.x) * 0.2; g.children[0].rotation.y = s * 2; }
    for (const p of sim.mines) if (!mines.has(p)) { const g = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 0.3, 10), new THREE.MeshStandardMaterial({ color: '#2a2c30', emissive: '#ff2010', emissiveIntensity: 0.5, flatShading: true })); g.position.set(p.x, ground(p.x, p.z) + 0.15, p.z); world.add(g); mines.set(p, g); }
    for (const [p, g] of mines) { if (!sim.mines.includes(p)) { world.remove(g); mines.delete(p); } else g.material.emissiveIntensity = Math.sin(s * 9) > 0 ? 1.4 : 0.15; }
  }
  const shown = [];
  function draw(dt, input) {
    if (!sim) return; const ahead = Math.min(sim.acc || 0, 0.02);
    time += dt; hype = Math.max(0, hype - dt * 0.5); shake = Math.max(0, shake - dt * 2.4);
        sim.cars.forEach((r, i) => {
      const o = off?.[i], c = shown[i] ||= {}; Object.assign(c, r); c.x += r.vx * ahead + (o ? o.x : 0); c.z += r.vz * ahead + (o ? o.z : 0); c.y += o ? o.y : 0; c.a += r.w * ahead + (o ? o.a : 0); if (i === me && input && !c.out) c.in = input;
      const m = models[i], s = Math.sin(c.a), k = Math.cos(c.a), sl = c.air ? 0 : Math.atan2(ground(c.x + s * 1.5, c.z + k * 1.5) - ground(c.x - s * 1.5, c.z - k * 1.5), 3), sr = c.air ? 0 : Math.atan2(ground(c.x + k, c.z - s) - ground(c.x - k, c.z + s), 2);
      const roof = Math.max(0, -Math.cos(c.roll)) * 1.45, mis = m.lost.length ? 0.07 * m.lost.length : 0; m.g.position.set(c.x, c.y + roof - (c.air ? 0 : mis * 0.6), c.z); m.g.rotation.set(c.pitch - sl, c.a, c.roll + sr + (m.lost.some((q) => q % 2 === 0) ? -mis : mis)); m.g.updateMatrixWorld();
      m.spin += (c.f || 0) * dt / m.wheel.r; const steer = -c.in.s * 0.45;
      WHEELS.forEach(([sx, z], w) => { const gone = m.lost.includes(w); E.set(0, z > 0 && !c.out ? steer : 0, 0); Q.setFromEuler(E); loc.compose(T.set(sx * 0.93, m.wheel.r - (c.air ? 0.14 : 0), z), Q, gone ? zero : V(m.wheel.w, m.wheel.r, m.wheel.r)); M.makeRotationX(m.spin); loc.multiply(M); M.multiplyMatrices(m.g.matrixWorld, loc); wheels.setMatrixAt(i * 4 + w, M); });
      // tyre marks, dust, smoke and flames say how the car is doing
      const sp = Math.hypot(c.vx, c.vz);
      if (!c.air && dt > 0) { const slide = c.slip > 1.3 || (c.in.hb && sp > 6); const back = [[c.x - s * 1.32 + k * 0.93, c.z - k * 1.32 - s * 0.93], [c.x - s * 1.32 - k * 0.93, c.z - k * 1.32 + s * 0.93]]; if (slide && m.prev && Math.hypot(back[0][0] - m.prev[0][0], back[0][1] - m.prev[0][1]) > 0.32) { back.forEach((q, j) => { const o = m.prev[j], L = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, x = (q[1] - o[1]) / L * 0.17, z = -(q[0] - o[0]) / L * 0.17; if (L < 4) dirt.quad([[o[0] - x, o[1] - z], [o[0] + x, o[1] + z], [q[0] + x, q[1] + z], [q[0] - x, q[1] - z]], [0.12, 0.08, 0.055], 0.55); }); m.prev = back; } else if (!slide || !m.prev) m.prev = back; if (rnd() < dt * (slide ? 26 : sp > 9 ? 9 : 0)) { const q = back[rnd() < 0.5 ? 0 : 1]; dust(q[0], q[1], slide ? 1.1 : 0.7, slide ? 0.42 : 0.26); } } else m.prev = null;
      const px = c.x + s * 1.5, pz = c.z + k * 1.5, hurt = c.out ? 1 : 1 - c.hull / 100;
      if (!c.out && (hurt > 0.45 || c.zone.f < 25) && rnd() < dt * (6 + hurt * 22)) puff(px, c.y + 1.2, pz, hurt > 0.7, 0.7 + hurt * 0.7, 2.4); if (!c.out && hurt > 0.8 && rnd() < dt * 30) fire.add({ x: px + rnd(-0.4, 0.4), y: c.y + 1, z: pz + rnd(-0.4, 0.4), vy: rnd(1.5, 3.5), life: 0.45, size: rnd(0.6, 1.2), a: 0.8, c: [1, 0.6, 0.15], to: [0.8, 0.1, 0] });
      if (m.fire > 0) { m.fire -= dt; const q = Math.min(1, m.fire / 4); if (rnd() < dt * 55 * q) fire.add({ x: c.x + rnd(-0.9, 0.9), y: c.y + rnd(0.5, 1.4), z: c.z + rnd(-1.3, 1.3), vy: rnd(1.5, 4.5), life: rnd(0.35, 0.7), size: rnd(0.8, 1.9), a: 0.8, c: [1, 0.55, 0.12], to: [0.8, 0.1, 0] }); if (rnd() < dt * 20) puff(c.x + rnd(-0.6, 0.6), c.y + 1.6, c.z + rnd(-0.6, 0.6), true, 1.3, 3.4, 2.8); }
      if (c.fx.nitro) for (const j of [-0.45, 0.45]) fire.add({ x: c.x - s * 2.4 + k * j, y: c.y + 0.5, z: c.z - k * 2.4 - s * j, vx: c.vx * 0.5 - s * 7, vz: c.vz * 0.5 - k * 7, life: 0.24, size: 0.9, c: [0.35, 0.7, 1], to: [0.1, 0.2, 1] });
      const tint = c.fx.steel ? 0.5 : c.fx.ram ? 0.35 : 0; if (tint && !m.aura) { m.aura = new THREE.Mesh(new THREE.SphereGeometry(2.7, 18, 12).scale(0.72, 0.6, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.aura.position.y = 0.8; m.g.add(m.aura); } if (m.aura) { m.aura.visible = !!tint; m.aura.material.color.set(c.fx.steel ? '#cfe6ff' : '#ff6a10'); m.aura.material.opacity = tint * (0.45 + 0.15 * Math.sin(time * 12)); }
    }); wheels.instanceMatrix.needsUpdate = true;
    for (const p of scraps) { if (p.done) continue; p.vy -= 21 * dt; const o = p.m.position; o.x += p.vx * dt; o.y += p.vy * dt; o.z += p.vz * dt; Q.setFromAxisAngle(p.ax, p.w * dt); p.m.quaternion.premultiply(Q); const h = ground(o.x, o.z) + 0.16; if (o.y < h) { o.y = h; if (p.vy < -4) spark(o.x, o.y, o.z, 3, 4); p.vy = p.vy < -2.5 ? -p.vy * 0.38 : 0; p.vx *= 0.72; p.vz *= 0.72; p.w *= 0.62; if (!p.vy && Math.hypot(p.vx, p.vz) < 0.25) { p.vx = p.vz = 0; p.w = 0; } } for (const [nx, nz] of FACES) { const d = o.x * nx + o.z * nz - R; if (d > 0 && o.y < 1.4) { o.x -= nx * d; o.z -= nz * d; const v = p.vx * nx + p.vz * nz; if (v > 0) { p.vx -= 1.5 * v * nx; p.vz -= 1.5 * v * nz; } } }
      for (const c of sim.cars) { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), sp = Math.hypot(c.vx, c.vz); if (d < 2 && sp > 4 && Math.abs(o.y - c.y) < 1.2) { p.vx = c.vx * 1.1 + dx * 2; p.vz = c.vz * 1.1 + dz * 2; p.vy = sp * 0.22; p.w = rnd(4, 11); } } }
    for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.t += dt * 2.2; q.m.scale.setScalar(0.3 + q.r * Math.sqrt(q.t)); q.m.material.opacity = Math.max(0, 0.8 * (1 - q.t)); if (q.t >= 1) { world.remove(q.m); q.m.geometry.dispose(); rings.splice(i, 1); } }
    barrels.forEach((p, i) => { E.set(p.rx, 0, p.rz); M.compose(T.set(p.x, p.y, p.z), Q.setFromEuler(E), p.live ? S1 : zero); barrelMesh.setMatrixAt(i, M); band.setMatrixAt(i, M); }); tyres.forEach((p, i) => { E.set(p.rx, 0, p.rz); M.compose(T.set(p.x, p.y, p.z), Q.setFromEuler(E), S1); tyreMesh.setMatrixAt(i, M); }); for (const m of [barrelMesh, band, tyreMesh]) m.instanceMatrix.needsUpdate = true;
    syncItems(time); crowd(time, hype); const hz = K.S.unit || 20; smoke.step(dt, hz); fire.step(dt, hz);
    const c = shown[me] || shown[0], tx = c.x + c.vx * 0.28, tz = c.z + c.vz * 0.28, e = dt ? 1 - Math.exp(-dt * 4.5) : 1, lim = R * 0.72; at.x += (Math.max(-lim, Math.min(lim, tx)) - at.x) * e; at.z += (Math.max(-lim, Math.min(lim, tz)) - at.z) * e; K.place(rnd(-1, 1) * shake * (calm.matches ? 0 : 0.7), rnd(-1, 1) * shake * (calm.matches ? 0 : 0.7)); if (!quiet) K.renderer.render(scene, K.cam);
  }
  const p3 = V(0, 0, 0);
  return {
    load, draw, get sim() { return sim; }, get models() { return models; }, watch(i) { me = i; },
    events(list) { for (const e of list) handle(e); },
    // someone who joins mid-round gets the damage so far, without the fireworks
    replay(list) { quiet = true; const s = [smoke.add, fire.add]; smoke.add = fire.add = () => {}; draw(0); for (const e of list) handle(e, true); [smoke.add, fire.add] = s; quiet = false; for (const m of models) { m.fire = 0; m.prev = null; } for (const q of rings.splice(0)) world.remove(q.m); shake = hype = 0; },
    skip(sec, step) { quiet = true; for (let q = 0; q < sec; q += 1 / 30) { step(1 / 30); draw(1 / 30); } quiet = false; },
    screen(i, up = 2.3) { const c = shown[i]; if (!c) return [-99, -99]; p3.set(c.x, c.y + up, c.z).project(K.cam); return [(p3.x + 1) / 2 * K.S.w, (1 - p3.y) / 2 * K.S.h]; },
    // turn "go that way on the screen" into throttle and steering for the car I'm in
    aim(dx, dy, near = 0) {
      const c = sim.cars[me]; if (!c) return { t: 0, s: 0, hb: false }; const y = dy / Math.sin(0.66), k = Math.SQRT1_2, e = Math.atan2((dx + y) * k, (-dx + y) * k) - c.a, a = Math.atan2(Math.sin(e), Math.cos(e)), back = Math.abs(a) > 2.5 && Math.hypot(dx, y) < near; return { t: back ? -1 : 1, s: Math.max(-1, Math.min(1, -a * 2)) * (back ? -1 : 1), hb: false };
    },
    slower() { if (K.renderer.getPixelRatio() <= 1) return false; K.renderer.setPixelRatio(1); K.S.w = 0; return true; },
  };
}

// ---------- one car on a turntable, for the garage ----------
export function createGarage(canvas, opt = {}) {
  const K = base(canvas, { span: opt.span || 8.4, el: 0.46, az: 0.6, shadow: 7, dpr: opt.dpr, bg: opt.bg || '#241f1b' }), { scene, at } = K; let g = null, want = 1.45, a = 1.45, pop = 1, key = ''; const inset = { r: 0, b: 0, t: 0 }, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.5, 0.3, 48), flat('#4a433c', { flatShading: false })); pad.position.y = -0.15; pad.receiveShadow = true; const rim = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.05, 6, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2b81c' })); rim.position.y = 0.01; const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), flat('#3a332d')); fl.position.y = -0.3; fl.receiveShadow = true; scene.add(pad, rim, fl); at.set(0, 0.75, 0);
  const W = wheelGeo(), wm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true });
  const api = {
    show(car) { const k = JSON.stringify(car); if (k === key) return; const first = !key; key = k; if (g) { scene.remove(g); g.children[0].geometry.dispose(); } g = new THREE.Group(); const m = makeCar(car); g.add(m.mesh); for (const [sx, z] of WHEELS) { const w = new THREE.Mesh(W, wm); w.scale.set(m.wheel.w, m.wheel.r, m.wheel.r); w.position.set(sx * 0.93, m.wheel.r, z); w.castShadow = true; g.add(w); } g.rotation.y = a; scene.add(g); pop = first ? 1 : 0; },
    spin(d) { want += d; }, insets(o) { Object.assign(inset, o); },
    draw(dt) {
      if (!calm.matches && !api.held) want += dt * 0.3; a += (want - a) * Math.min(1, dt * 8); if (g) { g.rotation.y = a; pop = Math.min(1, pop + dt * 4); g.position.y = Math.sin(pop * Math.PI) * 0.18; }
      // keep the car in the middle of whatever the panels leave free
      const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, fw = Math.max(200, w - inset.r), fh = Math.max(160, h - inset.b - inset.t); K.S.span = Math.max(8.6 * w / fw, 6.2 * w / fh) / (w / h < 1 ? 0.62 : 1) / (w < 1000 && w > h ? 0.88 : 1); const u = K.cam.right * 2 / w; K.place(inset.r / 2 * u, (inset.t - inset.b) / 2 * u); K.renderer.render(scene, K.cam);
    },
  };
  return api;
}
