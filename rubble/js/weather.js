// Ultra only: the weather. It turns with the clock on the wall and the number of the city, so friends in one game get the same sky at
// the same moment with nothing sent between them (a few seconds apart if their clocks are). It changes slowly, and thins out near the house.
import * as THREE from '../../shared/vendor/three-kit.js';
const SLOT = 95, TURN = 32, mixv = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), chance = (n, k) => { let a = (n * 2654435761 + k * 40503) >>> 0; a = Math.imul(a ^ (a >>> 15), 2246822519); a = Math.imul(a ^ (a >>> 13), 3266489917); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
// thick: how much is in the air. fall: how fast it thins with height. patch: how uneven. glow: how much lamps and fires light it up.
// rain, wet, moon, sky: strength. air: colour of the haze by itself. far: extra haze towards the back of the view
const SKIES = {
  clear: { thick: 0.012, fall: 0.5, patch: 0.7, glow: 0.8, rain: 0, wet: 0.3, moon: 1.45, sky: 1.05, far: 0.3, wind: 0.03, storm: 0, air: [0.024, 0.036, 0.066] },
  haze: { thick: 0.05, fall: 0.17, patch: 0.35, glow: 1.25, rain: 0, wet: 0.38, moon: 0.95, sky: 1.0, far: 1.0, wind: 0.04, storm: 0, air: [0.052, 0.050, 0.056] },
  fog: { thick: 0.13, fall: 0.5, patch: 1.3, glow: 1.15, rain: 0, wet: 0.7, moon: 0.7, sky: 1.1, far: 2.4, wind: 0.05, storm: 0, air: [0.050, 0.060, 0.074] },
  rain: { thick: 0.036, fall: 0.42, patch: 1, glow: 1, rain: 0.75, wet: 1, moon: 0.75, sky: 0.95, far: 0.9, wind: 0.09, storm: 0, air: [0.030, 0.040, 0.062] },
  storm: { thick: 0.046, fall: 0.3, patch: 1.1, glow: 1, rain: 1, wet: 1, moon: 0.5, sky: 0.85, far: 1.2, wind: 0.2, storm: 1, air: [0.026, 0.036, 0.056] },
  snow: { thick: 0.03, fall: 0.35, patch: 0.8, glow: 1.1, rain: 0, wet: 0.35, moon: 0.9, sky: 1.15, far: 1.0, wind: 0.05, storm: 0, air: [0.046, 0.054, 0.070] },
  blizzard: { thick: 0.085, fall: 0.25, patch: 1.2, glow: 1.2, rain: 0, wet: 0.35, moon: 0.7, sky: 1.2, far: 2.0, wind: 0.32, storm: 0, air: [0.056, 0.064, 0.080] },
};
const ORDER = ['clear', 'haze', 'rain', 'fog', 'storm', 'rain', 'clear', 'fog'], KEYS = Object.keys(SKIES.clear).filter((k) => k !== 'air');

export class Weather {
  constructor(scene, U) {
    this.U = U; this.scene = scene; this.now = { ...SKIES.rain, air: [...SKIES.rain.air] }; this.held = null; this.seed = 1; this.smoke = 0; this.ash = 0; this.flash = 0; this.wet = null; this.calm = matchMedia('(prefers-reduced-motion: reduce)'); this.sky = new THREE.Color();
    Object.assign(U, { uRain: { value: 1 }, uAir: { value: new THREE.Vector4(0.42, 1, 1, 0) }, uAirC: { value: new THREE.Vector3(0.03, 0.04, 0.062) }, uWind: { value: new THREE.Vector2() } });
    // ash: flakes that drift down after a lot has burned
    const n = 1500, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = 0;
    this.flakes = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, box: { value: new THREE.Vector4() }, sky: { value: this.sky } }, vertexShader: `attribute vec4 s;uniform vec4 box;uniform vec3 uLM,sky;uniform float uClock;uniform sampler2D uLA;varying vec2 q;varying vec3 c;varying float hot;void main(){float H=9.,t=uClock*(.35+.5*s.w);float y=H*(1.-fract(s.y+t/H));vec2 p=box.xy+(fract(s.xz-box.xy/box.zw)-.5)*box.zw+vec2(sin(t*2.1+s.x*40.),cos(t*1.7+s.z*40.))*.5;vec4 v=viewMatrix*vec4(p.x,y,p.y,1.);float r=t*3.+s.w*9.,k=.5+.5*abs(sin(t*4.+s.x*20.));q=position.xy;v.xy+=mat2(cos(r),sin(r),-sin(r),cos(r))*(position.xy*vec2(1.,k))*(.012+.022*s.w)*(box.z/46.+.55);gl_Position=projectionMatrix*v;hot=step(.93,s.w);c=(sky*3.+min(texture2D(uLA,(p-uLM.xy)*uLM.z+.5).rgb,vec3(6.))*.09*exp(-y*.1))*.55+hot*vec3(1.6,.42,.07)*(.5+.5*sin(t*9.));}`, fragmentShader: 'varying vec2 q;varying vec3 c;varying float hot;void main(){float a=1.-smoothstep(.4,1.,length(q));if(a<.02)discard;gl_FragColor=vec4(c,a*.85);}' }));
    this.flakes.frustumCulled = false; this.flakes.renderOrder = 6; this.flakes.visible = false; scene.add(this.flakes);
  }
  // a new city: same sky for everyone who loads it
  load(c) { this.seed = (c.seed || 1) >>> 0; this.wet = null; this.smoke = 0; this.cur = null; const f = (t) => this.scene.children.find((o) => o[t]); this.sun = f('isDirectionalLight'); this.hemi = f('isHemisphereLight'); this.base = { sun: this.sun?.intensity || 1, hemi: this.hemi?.intensity || 0.6, env: this.scene.environmentIntensity, col: this.sun?.color.clone() }; }
  // for pictures and tests: hold one kind (and a moment of a lightning strike), or null to let it run
  hold(k, bolt = 0) { this.held = k; this.bolt = bolt; this.wet = null; return this; }
  kind(i) { return ORDER[Math.floor(chance(i + this.seed * 13, 3) * ORDER.length)]; }
  // or let a game decide: it slides to that sky, and D says how strong the sun, the sky and the street lamps are at this hour
  follow(k, D) { this.plan = k; this.dial = D; }
  want(s, dt) { if (this.held) return SKIES[this.held]; if (this.plan) { const b = SKIES[this.plan], c = this.cur ||= { ...b, air: [...b.air] }, e = 1 - Math.exp(-dt / 9); for (const q of KEYS) c[q] += (b[q] - c[q]) * e; b.air.forEach((v, i) => { c.air[i] += (v - c.air[i]) * e; }); this.name = this.plan; return c; } const i = Math.floor(s / SLOT), k = clamp((s / SLOT - i) * SLOT / TURN, 0, 1), e = k * k * (3 - 2 * k), a = SKIES[this.kind(i - 1)], b = SKIES[this.kind(i)], o = {}; this.name = this.kind(i); if (a === b || e >= 1) return b; for (const q of KEYS) o[q] = mixv(a[q], b[q], e); o.air = a.air.map((v, q) => mixv(v, b.air[q], e)); return o; }
  // lightning: which moments of this storm it strikes at, and how it flickers
  strike(s) { if (this.held) return this.bolt || 0; const n = Math.floor(s / 7), at = n * 7 + chance(n + this.seed, 9) * 5.8, d = s - at; if (chance(n + this.seed, 4) > 0.62 || d < 0 || d > 0.9) return 0; return Math.exp(-d * 7) + 0.75 * Math.exp(-(((d - 0.22) / 0.035) ** 2)) + 0.4 * Math.exp(-(((d - 0.41) / 0.06) ** 2)); }
  step(dt, view, fires, burst) {
    const s = Date.now() / 1000, w = this.want(s, dt), n = this.now, U = this.U, B = this.base; for (const q of KEYS) n[q] = w[q]; for (let i = 0; i < 3; i++) n.air[i] = w.air[i];
    this.wet = this.wet === null ? w.wet : this.wet + clamp(w.wet - this.wet, -dt / 90, dt / 22); // streets wet quickly and dry slowly
    this.smoke = clamp(this.smoke + dt * (Math.min(1.4, fires * 0.05 + burst * 0.0006) * 0.05 - 0.011), 0, 1); this.ash += (Math.max(0, this.smoke - 0.18) / 0.82 - this.ash) * Math.min(1, dt * 0.4); const ash = this.held ? this.smoke : this.ash, dry = 1 - 0.8 * n.rain;
    const bolt = Math.min(this.calm.matches ? 0.15 : 1.3, this.strike(s)) * n.storm; this.flash = bolt;
    U.uWetness.value = this.wet; U.uRain.value = n.rain; const p = [n.air[0] + ash * 0.030, n.air[1] + ash * 0.014, n.air[2] - ash * 0.012]; U.uAirC.value.set(p[0] + bolt * 0.09, p[1] + bolt * 0.11, p[2] + bolt * 0.15); U.uAir.value.set(n.fall * (1 - 0.35 * ash), n.patch, n.glow, n.far); this.thick = n.thick + ash * 0.03; U.uWind.value.x = (U.uWind.value.x + dt * n.wind) % 997; U.uWind.value.y = (U.uWind.value.y + dt * n.wind * 0.6) % 997;
    U.uSkyL.value.setRGB((0.0145 + ash * 0.012) * n.sky + bolt * 0.12, (0.021 + ash * 0.004) * n.sky + bolt * 0.15, (0.036 - ash * 0.010) * n.sky + bolt * 0.21); this.sky.setRGB(0.02 + bolt * 0.2, 0.03 + bolt * 0.25, 0.05 + bolt * 0.35);
    if (B && this.sun) { this.sun.intensity = B.sun * n.moon * (1 - 0.4 * ash) + bolt * 7; this.sun.color.copy(B.col).lerp(this.white ||= new THREE.Color(0.82, 0.9, 1), Math.min(1, bolt * 2)); this.hemi.intensity = B.hemi * (0.27 * n.sky + bolt * 0.8); U.uEnv.value = this.scene.environmentIntensity = B.env * (0.62 * n.sky + bolt); const d = this.dir ||= new THREE.Vector3(); d.copy(this.sun.position).sub(this.sun.target.position); if (d.lengthSq() < 1) d.set(-0.5, 0.72, 0.42); d.normalize(); U.uMoon.value.set(d.x, d.y, d.z, this.sun.intensity); }
    const D = this.dial; if (D && B && this.sun) { // the hour of the day on top of the weather
      const [ms, mh, me, mk] = D.mul, day = 1 - Math.min(1, D.night * 1.25), c = U.uSkyL.value, a = U.uAirC.value; this.sun.intensity = D.p * n.moon * ms * (1 - 0.4 * ash) + bolt * 7; this.sun.color.setRGB(...D.sun); this.hemi.intensity = D.fill * (0.27 * n.sky + bolt * 0.8) * mh; U.uEnv.value = this.scene.environmentIntensity = D.env * (0.62 * n.sky + bolt) * me; c.set(c.r * mk * D.skyc[0], c.g * mk * D.skyc[1], c.b * mk * D.skyc[2]); a.multiplyScalar(1 + day * 1.4); a.x += (D.sun[0] - D.sun[2]) * 0.03 * day; this.thick *= 1 - 0.55 * day; U.uMoon.value.w = this.sun.intensity; }
    const f = this.flakes, q = ash * dry; f.visible = q > 0.02 && view.span < 90; if (f.visible) { f.geometry.instanceCount = Math.floor(1500 * Math.min(1, q)); const h = clamp(view.span * 1.25, 24, 100); f.material.uniforms.box.value.set(view.x, view.z, h, h); }
  }
}
