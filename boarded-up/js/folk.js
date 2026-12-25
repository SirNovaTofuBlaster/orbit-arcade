// Real scanned people for Ultra (Microsoft Rocketbox, MIT, see ../people/LICENSE.txt), fitted to the same joints as the sculpted zombies.
import * as THREE from '../../shared/vendor/three-kit.js';
const DIR = new URL('../people/', import.meta.url), REAL = [0.76, 1.13, 1.4];
export const FOLK = ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9'];
// where each joint sits on a body standing straight, measured from the hips
const joint = (r, b) => { const s = b < 6 ? (b < 4 ? 1 : -1) : b < 8 ? 1 : -1; if (!b) return [0, 0, 0]; if (b === 1) return [0, r.neck, r.nz]; if (b < 6) return [s * r.sx, r.sy - (b % 2 ? r.ul * REAL[1] : 0), r.az]; return [s * r.hx, 0.01 - (b % 2 ? r.ll * REAL[2] : 0), 0]; };
export async function loadFolk(aniso = 8) {
  const [meta, bin] = await Promise.all([fetch(new URL('bodies.json', DIR)).then((r) => r.json()), fetch(new URL('bodies.bin', DIR)).then((r) => r.arrayBuffer())]), folk = {};
  await Promise.all(Object.keys(meta).map(async (k) => { const im = new Image(); im.src = new URL(k + '.webp', DIR).href; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; folk[k] = { rig: meta[k].rig, tex: t, lod: meta[k].lod, bin }; }));
  return folk;
}
// extra: sculpted pieces that go on top (stumps, a riot shield)
export function bodyOf(f, near, extra) {
  const [at, n, m] = f.lod[near ? 0 : 1], d = new DataView(f.bin, at, n * 16), e = extra ? extra.attributes.position.count : 0, N = n + e, P = new Float32Array(N * 3), Q = new Float32Array(N * 3), C = new Float32Array(N * 3).fill(1), U = new Float32Array(N * 2), T = new Float32Array(N * 4), B = new Float32Array(N * 3), ix = new Uint16Array(m + (extra ? extra.index.count : 0));
  for (let i = 0; i < n; i++) { const o = i * 16; for (let a = 0; a < 3; a++) { P[i * 3 + a] = d.getInt16(o + a * 2, true) / 16000; Q[i * 3 + a] = d.getInt8(o + 10 + a) / 127; } U[i * 2] = d.getUint16(o + 6, true) / 65535; U[i * 2 + 1] = d.getUint16(o + 8, true) / 65535; T[i * 4] = d.getUint8(o + 13); T[i * 4 + 1] = 9; const w = d.getUint8(o + 14); B[i * 3] = w >> 4; B[i * 3 + 1] = w & 15; B[i * 3 + 2] = d.getUint8(o + 15) / 255; }
  ix.set(new Uint16Array(f.bin, at + n * 16, m));
  if (extra) { const a = extra.attributes; Q.set(a.normal.array, n * 3); C.set(a.color.array, n * 3); T.set(a.tag.array, n * 4); for (let i = 0; i < e; i++) { const b = a.tag.array[i * 4], j = joint(f.rig, b); for (let q = 0; q < 3; q++) P[(n + i) * 3 + q] = a.position.array[i * 3 + q] + j[q]; B.set([b, b, 1], (n + i) * 3); } for (let i = 0; i < extra.index.count; i++) ix[m + i] = extra.index.array[i] + n; }
  const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', P, 3], ['normal', Q, 3], ['color', C, 3], ['tag', T, 4], ['tuv', U, 2], ['bend', B, 3]]) g.setAttribute(k, new THREE.BufferAttribute(v, s)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
// two joints share the skin around an elbow or a knee, so it bends instead of folding like a doll
export const SOFT = { attr: 'attribute vec2 tuv;attribute vec3 bend;uniform float armZ;varying vec2 vTU;varying vec4 vSd;\n', joints: `vec3 jnt(float b){if(b<.5)return vec3(0.);if(b<1.5)return vec3(0.,rigA.w,rigB.z);float o=mod(b,2.);if(b<5.5)return vec3((b<3.5?1.:-1.)*rigA.x,rigA.y-o*rigB.x*prop.y,rigB.w);return vec3((b<7.5?1.:-1.)*rigA.z,.01-o*rigB.y*prop.z,0.);}\n`,
  call: `vTU=tuv;vSd=vec4(fract(i8.x*.000137),fract(i8.y*.000211),fract(i8.z*.000173),0.);{vec3 q0=p,m0=n,q2=p-jnt(bend.y),m2=n;p=q0-jnt(bend.x);limb(bend.x,p,n,RU,RL);if(bend.z<.996){limb(bend.y,q2,m2,RU,RL);p=mix(q2,p,bend.z);n=normalize(mix(m2,n,bend.z));}}\n` };
export function skin(s, f, hot) {
  s.uniforms.uSkin = { value: f.tex }; s.uniforms.uHot = { value: hot };
  s.fragmentShader = s.fragmentShader.replace('varying vec3 vGlow;', `varying vec3 vGlow,vHL;varying vec4 vHT,vSd;varying float vHW;varying vec2 vTU;uniform sampler2D uSkin;uniform float uHot;float gHot=0.;
float hh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float hn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float hf(vec3 p){return hn(p)*.5+hn(p*2.03+7.)*.27+hn(p*4.1+3.)*.15+hn(p*8.3)*.08;}`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
{vec3 q=vHL*1.25+vSd.xyz*vec3(31.,17.,23.);vec3 c=diffuseColor.rgb;float n=hf(q*8.),wet=0.,fw=length(fwidth(vHL)),mid=1.-smoothstep(.02,.09,fw);
if(vHT.y>8.5){vec4 x=texture2D(uSkin,vTU);if(x.a<.42)discard;c=pow(x.rgb,vec3(.88))+.008;float l=dot(c,vec3(.3,.59,.11)),mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),hue=(c.g-c.b)/max(c.r-c.b,.001);
float sk=smoothstep(.12,.3,(mx-mn)/max(mx,.001))*step(c.b,c.g)*step(c.g,c.r)*smoothstep(.02,.07,l)*(1.-smoothstep(.62,.8,hue));
vec3 rot=mix(vec3(.52,.58,.45),vec3(.41,.43,.48),hf(q*6.))*pow(l,1.05)*1.35;rot=mix(rot,rot*vec3(.62,.42,.5),smoothstep(.5,.66,hf(q*11.+3.)));
vec3 dye=.62+.6*vSd.xyz;dye/=dot(dye,vec3(.33));vec3 cl=mix(vec3(l),c,.78)*mix(vec3(1.),dye,.38)*(.72+.45*vSd.y);c=mix(cl,rot,sk*.94);c*=.5+.95*n;c=mix(c,vec3(.075,.055,.038),smoothstep(.5,.72,hf(q*4.+2.))*.32);roughnessFactor=.82;uH+=n*.004*mid;
float b=hf(q*5.+20.)*.62+hf(q*vec3(34.,34.,20.))*.36+smoothstep(0.,.5,.4-abs(vHL.y-.42))*.07+(vHT.x>.5&&vHT.x<1.5?.02:0.),h=.655-min(vHW,2.)*.032;c=mix(c,c*vec3(.45,.12,.1),smoothstep(h-.08,h,b)*.8);wet=smoothstep(h,h+.018,b);c*=diffuseColor.rgb;
if(uHot>0.){float v=1.-smoothstep(.0,.022,abs(hf(q*5.+9.)-.5));c*=mix(1.,.35,smoothstep(.45,.6,n));gHot=v*uHot*smoothstep(.45,.6,hf(q*3.+40.));}}
else{if(c.r>c.g*2.5){c*=.5+.5*n;wet=.5;}}
c=mix(c,mix(vec3(.075,.005,.004),vec3(.018,.002,.002),smoothstep(.4,.7,n)),wet*.93);roughnessFactor=mix(roughnessFactor,.2,wet);uH+=wet*.004*mid;roughnessFactor=mix(roughnessFactor,roughnessFactor*.62,smoothstep(.3,.9,(vec4(normalize(vNormal),0.)*viewMatrix).y)*uWetness);diffuseColor.rgb=c;}`).replace('totalEmissiveRadiance+=vGlow;', 'totalEmissiveRadiance+=vGlow+gHot*vec3(4.,1.25,.2)+(vHT.y>8.5?diffuseColor.rgb*vec3(.05,.06,.085):vec3(0.));');
}
