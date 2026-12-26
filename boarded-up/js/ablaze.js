// the rest of the city: cars and shops on fire here and there, each with a leaning column of smoke. All of it is moved by the graphics card,
// so it costs next to nothing however many there are
import * as THREE from '../../shared/vendor/three-kit.js';
const TONGUES = 5, PUFFS = 13, EACH = 1 + TONGUES + PUFFS;
const rng = (n) => () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const VERT = `attribute vec4 at;attribute vec3 who;uniform float t;varying vec2 u;varying float kind,seed,age,hot;
float ha(float n){return fract(sin(n*127.1)*43758.5);}
void main(){u=position.xy;kind=who.x;seed=who.y*37.+who.z*3.7;age=0.;float s=at.w;vec3 p=at.xyz;float flare=pow(max(0.,sin(t*.21+who.y*40.)),60.);hot=.8+.2*sin(t*9.+seed)*sin(t*5.3+seed*2.)+flare*1.4;
vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
if(s<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
if(kind<.5){p+=vec3(position.x,0.,position.y)*s*(5.5+flare*5.);p.y+=.12;}
else if(kind<1.5){float a=fract(t*(.75+.3*ha(seed))+ha(seed+1.));age=a;float w=s*(.95-.5*a)*(1.+flare*.8);p+=vec3((ha(seed+2.)-.5)*1.5,0.,(ha(seed+3.)-.5)*1.5)*s*(1.-a*.6);p.y+=s*(.35+a*2.3*(1.+flare));p+=R*position.x*w+vec3(0.,1.,0.)*position.y*w*1.7;}
else{float a=fract(t*.028+who.z/${PUFFS}.+ha(who.y*9.)*.07);age=a;float h=s*(1.6+a*(11.+5.*ha(who.y*5.))),w=s*(.9+a*2.8);p.y+=h;float d=a*a;p+=vec3(.85,0.,.4)*d*s*8.+vec3(sin(seed+a*5.),0.,cos(seed*1.3+a*4.))*s*(.3+a*1.6);float r=seed+t*.05*(ha(seed)>.5?1.:-1.);vec2 q=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy;p+=(R*q.x+U*q.y)*w;}
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const FRAG = `uniform float t,dusk;varying vec2 u;varying float kind,seed,age,hot;
float ha(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(u);if(r>1.)discard;
if(kind<.5){float a=pow(1.-r,2.4)*.75*hot;gl_FragColor=vec4(vec3(1.,.36,.09)*a,0.);}
else if(kind<1.5){float n=no(vec2(u.x*2.2+seed,u.y*1.6-t*2.6))*.65+no(vec2(u.x*5.+seed,u.y*3.4-t*4.4))*.35,e=1.-abs(u.x)*(1.25+.7*u.y),a=smoothstep(.22,.75,n*e*(1.-max(0.,u.y)*.75)*1.7*(1.-r*.35))*smoothstep(0.,.12,age)*(1.-age);gl_FragColor=vec4(mix(vec3(1.5,.32,.04),vec3(3.2,1.75,.5),a*(1.-age))*a*1.25*hot,a*.25);}
else{float n=no(u*1.7+seed)*.6+no(u*4.1+seed*2.)*.4,a=(1.-smoothstep(.3,1.,r+(n-.4)*.7))*smoothstep(0.,.05,age)*pow(1.-age,1.1)*.62;vec3 c=mix(vec3(.05,.045,.045),vec3(.165,.155,.15),clamp(age*.9+n*.35,0.,1.))*dusk*(.75+.5*n*(.6+.4*u.y))+vec3(1.,.33,.07)*pow(max(0.,1.-age*4.5),3.)*.8*hot;gl_FragColor=vec4(c*a,a);}}`;
export class Ablaze {
  // city: where the parked cars are. floor: how deep the ground is there now, so a fire that loses its street goes out
  constructor(scene, city, floor, many) {
    const r = rng(city.seed * 97 + 5), h = city.home, cars = city.props.filter((p) => p.kind === 'car'), l = []; let tries = 0;
    while (l.length < many && tries++ < many * 40) { const p = cars[Math.floor(r() * cars.length)]; if (!p) break; const d = Math.hypot(p.x - h.x, p.z - h.z), near = 30 + 250 * Math.sqrt(l.length / many); if (d < 34 || d < near - 45 || d > near + 45 || l.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 22)) continue; l.push({ x: p.x, z: p.z, s: (d < 60 ? 1.7 : r() < 0.2 ? 5.5 : 3.5) * (0.8 + r() * 0.5), id: r() }); }
    // the city is nearly quiet at first: two fires, and it gets worse wave by wave
    [...l].sort((a, b) => a.id - b.id).forEach((q, i) => { q.wave = i < 2 ? 0 : (i - 1) * 1.3; });
    const g = new THREE.InstancedBufferGeometry(), n = l.length * EACH, at = new Float32Array(n * 4), who = new Float32Array(n * 3), order = []; for (const kind of [0, 2, 1]) l.forEach((q, i) => { for (let k = 0; k < (kind ? kind > 1 ? PUFFS : TONGUES : 1); k++) order.push([i, kind, k]); });
    order.forEach(([i, kind, k], j) => who.set([kind, l[i].id, k], j * 3)); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.at = new THREE.InstancedBufferAttribute(at, 4); g.setAttribute('at', this.at); g.setAttribute('who', new THREE.InstancedBufferAttribute(who, 3)); g.instanceCount = n;
    this.u = { t: { value: 0 }, dusk: { value: 1 } }; this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: 201, blendDst: 205 })); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m); Object.assign(this, { scene, city, l, order, floor, wait: 0 });
  }
  draw(dt, wave = 0) { this.u.t.value += dt; if ((this.wait -= dt) > 0) return; this.wait = 0.5; let any = !this.set; this.set = true; for (const q of this.l) { if (!!q.lit !== q.wave <= wave) { q.lit = !q.lit; any = true; } const y = this.floor(q.x, q.z); if (q.y === undefined || Math.abs(y - q.y) > 0.05) { q.y = y; q.out ||= y < -1.2; any = true; } } if (!any) return; const a = this.at.array; this.order.forEach(([i], j) => { const q = this.l[i]; a[j * 4] = q.x; a[j * 4 + 1] = q.y; a[j * 4 + 2] = q.z; a[j * 4 + 3] = q.out || !q.lit ? 0 : q.s; }); this.at.needsUpdate = true; }
  gone() { this.scene.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); }
}
