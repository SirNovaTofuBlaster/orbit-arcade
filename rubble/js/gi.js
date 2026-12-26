// Ultra only: light that bounces. What it really is: a small grid of light probes round the view (96 x 96, at four heights),
// each sending a fan of rays through a height map of the town. Where a ray lands it picks up what that spot sends back: the light
// falling there (moon, lamps, fires, explosions, the house) times its colour. The last frame's answer is fed back in, so light
// goes on bouncing. It's one-sample-per-cell and soft by nature: right colour and place, no fine detail (the corner shading does that).
// Per frame it costs about as much as two extra texture reads for each pixel of a full HD screen, whatever is on screen.
import * as THREE from '../../shared/vendor/three-kit.js';
import { SIZE } from './size.js';
const N = SIZE.probes, LM = SIZE.lm, SPOTS = SIZE.spots, FULL = SIZE.rays;
const Y = `float giL(float y){return clamp(y<1.5?(y-.35)/1.15:y<3.6?1.+(y-1.5)/2.1:2.+(y-3.6)/4.9,0.,3.);}`, YS = 'float giY(float l){return l<.5?.35:l<1.5?1.5:l<2.5?3.6:8.5;}';
// for the materials: what comes from all round onto a surface at p facing n
export const GIHEAD = `uniform sampler2D tGI;uniform vec4 uGI;uniform vec3 uSkyL;uniform float uGIk;${Y}
vec4 giT(vec2 u){return texture2D(tGI,vec2(u.x*${N * 4}./${LM}.,(${LM}.+u.y*${N * 2}.)/${LM + N * 2}.));}
// which way most of the small lights lie, and how bright they are
vec4 lbAt(vec2 u){return texture2D(tGI,vec2(u.x,min(u.y,${1 - 0.5 / LM})*${LM}./${LM + N * 2}.));}
vec3 giAt(vec3 p,vec3 n){vec3 q=p+n*(.55/(uGI.z*${N}.));vec2 u=(q.xz-uGI.xy)*uGI.z+.5,b=abs(u-.5);float ed=(1.-smoothstep(.42,.49,max(b.x,b.y)))*(1.-smoothstep(9.,16.,p.y))*uGIk;vec3 open=uSkyL*(.62+.38*n.y);if(ed<=0.)return open;float l=giL(q.y),i=min(floor(l),2.),f=l-i;vec2 c=clamp(u,.006,.994);
vec4 E=mix(giT(vec2((c.x+i)*.25,c.y*.5)),giT(vec2((c.x+i+1.)*.25,c.y*.5)),f),D=mix(giT(vec2((c.x+i)*.25,c.y*.5+.5)),giT(vec2((c.x+i+1.)*.25,c.y*.5+.5)),f);
return mix(open,E.rgb/max(E.a,.08)*clamp(1.+2.*dot(n,D.xyz)/max(D.w,1e-4),.12,2.6),ed);}`;
export const GILIT = `{vec3 gN=normalize((vec4(normal,0.)*viewMatrix).xyz);reflectedLight.indirectDiffuse+=giAt(vUW,gN)*uGI.w*material.diffuseColor;}`;

export function bounce(renderer, U) {
  const HF = THREE.HalfFloatType, rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }), S = rt(N * 2, N * 2), P = rt(N * 4, N, { count: 2 }), K = [rt(N * 4, N * 2), rt(N * 4, N * 2)], OUT = rt(LM, LM + N * 2);
  const cells = new Uint8Array(N * N * 4), occ = new THREE.DataTexture(cells, N, N); occ.magFilter = occ.minFilter = THREE.NearestFilter; occ.needsUpdate = true;
  Object.assign(U, { tGI: { value: OUT.texture }, uGI: { value: new THREE.Vector4(0, 0, 0.02, 1) }, uSkyL: { value: new THREE.Color(0.012, 0.02, 0.048) }, uGIk: { value: 0 } });
  const spU = {}; for (let i = 0; i < SPOTS; i++) { spU['s' + i] = { value: null }; spU['m' + i] = { value: new THREE.Matrix4() }; spU['k' + i] = { value: new THREE.Vector3() }; }
  const V = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', V3 = 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', none = { depthTest: false, depthWrite: false };
  const same = { uGI: U.uGI, uLA: U.uLA, uLB: U.uLB, uLM: U.uLM, uHome: U.uHome, uSkyL: { value: new THREE.Color() }, tOcc: { value: occ }, uSp: U.uSp, bp: { value: new THREE.Vector4() }, bc: { value: new THREE.Vector3() }, hp: { value: new THREE.Vector4() }, hc: { value: new THREE.Vector3() } };
  // 1. what every spot of ground and roof sends back up
  const sm = new THREE.ShaderMaterial({ ...none, vertexShader: V, uniforms: { ...same, ...spU, sun: { value: null }, sunM: { value: new THREE.Matrix4() }, sunC: { value: new THREE.Vector4() }, tMap: { value: null }, tScar: { value: null }, uHalf: { value: 100 }, uWetness: U.uWetness }, fragmentShader: `varying vec2 v;uniform vec4 uGI,uHome,bp,hp,sunC,uSp[${SPOTS}];uniform vec3 uLM,bc,hc;uniform sampler2D uLA,tOcc,tMap,tScar;uniform float uHalf,uWetness;uniform highp sampler2DShadow sun;uniform mat4 sunM;${Array.from({ length: SPOTS }, (_, i) => `uniform highp sampler2DShadow s${i};uniform mat4 m${i};uniform vec3 k${i};`).join('')}
    float road(float p){p+=uHalf;float q=mod(p,107.5),b=abs(q-2.5)-2.5;b=min(b,abs(q-28.5)-2.5);b=min(b,abs(q-56.25)-4.25);b=min(b,abs(q-84.)-2.5);return min(b,abs(q-110.)-2.5);}
    vec3 spot(highp sampler2DShadow s,mat4 m,vec3 k,vec4 p,vec3 q){if(p.w<=0.)return vec3(0.);vec3 d=p.xyz-q;float l=dot(d,d);if(l>400.)return vec3(0.);vec4 h=m*vec4(q,1.);h.xyz/=h.w;if(h.w<=0.||h.x<0.||h.x>1.||h.y<0.||h.y>1.)return vec3(0.);return k*p.w*texture(s,h.xyz-vec3(0.,0.,.002))*max(0.,d.y)/(l*sqrt(l))*smoothstep(.40,.7,d.y/sqrt(l));}
    void main(){vec2 w=(v-.5)/uGI.z+uGI.xy;vec4 o=texture2D(tOcc,v);float h=o.a*64.;vec3 al=o.rgb*o.rgb;if(h<.2){h=0.;vec2 mu=vec2(w.x,-w.y)/(2.*uHalf)+.5;al=textureLod(tMap,mu,3.).rgb;if(al.b>max(al.r,al.g)*1.4)al=vec3(.03,.06,.07);if(min(road(w.x),road(w.y))<0.)al=vec3(.075);vec4 sc=textureLod(tScar,w/(2.*uHalf)+.5,0.);al=mix(al,vec3(.2,.145,.095),smoothstep(.12,.6,sc.b));al*=1.-.85*min(1.,sc.a);h=-min(sc.r,6.);al*=1.-.3*uWetness;}
      vec3 p=vec3(w.x,h+.06,w.y),E=vec3(0.);bool in0=abs(w.x-uHome.x)<uHome.z&&abs(w.y-uHome.y)<uHome.w;vec4 q=sunM*vec4(p,1.);q.xyz/=q.w;float sh=q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.?texture(sun,q.xyz-vec3(0.,0.,.0008)):1.;E+=sunC.rgb*sunC.w*sh;
      ${Array.from({ length: SPOTS }, (_, i) => `E+=spot(s${i},m${i},k${i},uSp[${i}],p);`).join('')}
      if(h<3.){vec3 la=texture2D(uLA,(w-uLM.xy)*uLM.z+.5).rgb;la/=1.+max(la.r,max(la.g,la.b))*.085;E+=la*2.2;}
      vec3 d=bp.xyz-p;float l=dot(d,d)+1.;E+=bc*bp.w*max(.15,d.y/sqrt(l))/l;
      if(in0){al=vec3(.24,.13,.07);d=hp.xyz-p;l=dot(d,d)+.3;E+=hc*hp.w*max(.2,d.y/sqrt(l))/l;}
      gl_FragColor=vec4(min(al*E*.3183,vec3(12.)),o.a*64.);}` });
  // 2. the probes
  const pm = new THREE.ShaderMaterial({ ...none, glslVersion: THREE.GLSL3, vertexShader: V3, uniforms: { ...same, tS: { value: S.texture }, tOld: { value: null }, old: { value: new THREE.Vector4() }, keep: { value: 0 }, rays: { value: FULL } }, fragmentShader: `precision highp float;in vec2 v;layout(location=0) out vec4 A;layout(location=1) out vec4 B;uniform sampler2D tS,tOld,tOcc,uLA;uniform vec4 uGI,uHome,old;uniform vec3 uLM,uSkyL;uniform float keep,rays;${Y}${YS}
    vec4 had(float l,vec3 p,float row){vec2 u=(p.xz-old.xy)*old.z+.5;if(min(u.x,u.y)<0.||max(u.x,u.y)>1.)return vec4(0.);u=clamp(u,.006,.994);return texture(tOld,vec2((u.x+l)*.25,(u.y+row)*.5));}
    void main(){float l=floor(v.x*4.);vec2 u=vec2(fract(v.x*4.),v.y);vec3 p=vec3((u.x-.5)/uGI.z+uGI.x,giY(l),(u.y-.5)/uGI.z+uGI.y);float here=texture(tS,u).a;if(here>p.y+.1){A=B=vec4(0.);return;}
      float cell=1./(uGI.z*${N}.);bool in0=abs(p.x-uHome.x)<uHome.z&&abs(p.z-uHome.y)<uHome.w&&p.y<2.4;vec3 E=vec3(0.),D=vec3(0.);float W=0.;
      for(int i=0;i<${FULL};i++){if(float(i)>=rays)break;float y=1.-(float(i)+.5)*2./rays,a=float(i)*2.39996+l*1.1,r=sqrt(1.-y*y);vec3 d=vec3(cos(a)*r,y,sin(a)*r);float t=cell*.9,gone=1.;vec3 L=vec3(0.);bool hit=false;vec3 was=p;float end=d.y<0.?p.y/-d.y:60.;
        for(int k=0;k<10;k++){float tt=min(t,end);vec3 q=p+d*tt;vec2 s=(q.xz-uGI.xy)*uGI.z+.5;if(min(s.x,s.y)<0.||max(s.x,s.y)>1.)break;bool in1=abs(q.x-uHome.x)<uHome.z&&abs(q.z-uHome.y)<uHome.w&&q.y<2.4;if(in1!=in0&&(q.y<2.3||was.y<2.3)&&gone>.9)gone=.42;vec4 g=texture(tS,s);
          if(g.a>q.y&&g.a>.2){hit=true;if(was.y>=g.a-.3)L=g.rgb;else{vec3 c=texture(tOcc,s).rgb;c*=c;vec3 e=had(giL(was.y),was,0.).rgb*step(.5,keep);vec4 la=texture(uLA,(was.xz-uLM.xy)*uLM.z+.5);la.rgb/=1.+max(la.r,max(la.g,la.b))*.085;L=c*(e+la.rgb*.3183*1.*exp(-max(0.,q.y-4.5)*.14));}break;}
          if(t>=end){hit=true;L=g.rgb;break;}was=q;t=t*1.42+cell*.35;}
        if(!hit)L=d.y>0.?uSkyL*(.75+.5*d.y):uSkyL*.12;L*=gone;L=min(L,vec3(6.));E+=L;float lu=dot(L,vec3(.3,.5,.2));D+=d*lu;W+=1.;}
      E/=W;D/=W;vec4 e=vec4(E,1.),b=vec4(D,dot(E,vec3(.3,.5,.2)));vec4 e0=had(l,p,0.),b0=had(l,p,1.);float k=e0.a>.5?keep:0.;A=mix(e,e0/max(e0.a,.01),k);B=mix(b,b0,k);A.a=1.;}` });
  // 3. smoothed, both halves side by side in one picture, so that materials spend one texture slot on it
  const km = new THREE.ShaderMaterial({ ...none, vertexShader: V, uniforms: { a: { value: P.textures[0] }, b: { value: P.textures[1] } }, fragmentShader: `varying vec2 v;uniform sampler2D a,b;void main(){float l=floor(v.x*4.);bool up=v.y>.5;vec2 u=vec2(v.x,fract(v.y*2.));vec4 s=vec4(0.);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=u+vec2(float(x)/${N * 4}.,float(y)/${N}.);if(floor(q.x*4.)!=l||q.y<0.||q.y>1.)continue;float ok=texture2D(a,q).a,k=(x==0?2.:1.)*(y==0?2.:1.);vec4 c=up?texture2D(b,q):texture2D(a,q);s+=c*ok*k;w+=ok*k;}gl_FragColor=w>0.?s/w:vec4(0.);if(w<=0.)gl_FragColor.a=0.;}` });
  const cp = new THREE.ShaderMaterial({ ...none, vertexShader: V, uniforms: { t: { value: null } }, fragmentShader: 'varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}' }), lay = (t, y, w, h) => { cp.uniforms.t.value = t; OUT.viewport.set(0, y, w, h); OUT.scissor.set(0, y, w, h); OUT.scissorTest = true; pass(cp, OUT); };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sm), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; sc.add(quad); const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); };
  let city = null, flip = 0, seen = '', tick = 0, due = 0, sun = null, fresh = 0; const col = [];

  function map(world, x0, z0, cell) { // the town from above: how high, and what colour its walls are
    cells.fill(0); const c = city, half = cell * N / 2; for (const b of c.buildings) {
      if (b.left <= 0 || Math.abs(b.x - x0) > half + b.w || Math.abs(b.z - z0) > half + b.d) continue; const n = b.nx * b.nz;
      for (let i = 0; i < n; i++) { let top = -1; for (let j = b.ny - 1; j >= 0; j--) { const q = b.grid[i + n * j]; if (q >= 0 && world.alive[q] === 1) { top = q; break; } } if (top < 0) continue; const x = c.x[top], z = c.z[top], hx = c.hx[top], hz = c.hz[top], u0 = Math.max(0, Math.round((x - hx - x0) / cell + N / 2)), u1 = Math.min(N, Math.round((x + hx - x0) / cell + N / 2)), v0 = Math.max(0, Math.round((z - hz - z0) / cell + N / 2)), v1 = Math.min(N, Math.round((z + hz - z0) / cell + N / 2)), h = Math.min(255, Math.round((c.y[top] + c.hy[top]) * 4)); for (let k = 0; k < 3; k++) col[k] = Math.round(255 * Math.sqrt(Math.min(1, c.col[top * 3 + k] * 0.85))); for (let a = v0; a < v1; a++) for (let e = u0; e < u1; e++) { const o = (a * N + e) * 4; cells[o] = col[0]; cells[o + 1] = col[1]; cells[o + 2] = col[2]; cells[o + 3] = h; } }
    } occ.needsUpdate = true;
  }
  return {
    // every frame, even when the probes rest: the materials read the small lights' directions from here
    share() { const live = renderer.shadowMap.needsUpdate, auto = renderer.autoClear; renderer.shadowMap.needsUpdate = false; renderer.autoClear = false; lay(U.uLB.value, 0, LM, LM); lay(K[flip].texture, LM, N * 4, N * 2); renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = live; renderer.autoClear = auto; },
    load(c) { city = c; fresh = 0; seen = ''; U.uGIk.value = 0; }, rays: pm.uniforms.rays, every: 1, gain: 4, // stronger than life: real streets are dark and give back little, and the glow round a fire is worth seeing
    S, K,
    step(view, world, { spots, boom, hearth, scene, ground }) {
      tick++; if (this.every > 1 && tick % this.every && fresh) return; sun ||= scene.children.find((o) => o.isDirectionalLight); if (!city || !sun) return; const g = U.uGI.value, cell = Math.min(3.2, Math.max(0.4, view.span * 1.46 / N)), s = 1 / (cell * N), x = Math.round(view.x / cell) * cell, z = Math.round(view.z / cell) * cell;
      const old = pm.uniforms.old.value.copy(g); g.set(x, z, s, this.gain); const key = `${x.toFixed(2)},${z.toFixed(2)},${cell.toFixed(3)}`; if (key !== seen || tick >= due) { seen = key; due = tick + 24; map(world, x, z, cell); } const jump = !fresh || Math.hypot(old.x - x, old.y - z) > 0.4 / s || Math.abs(old.z / s - 1) > 0.6;
      spots.forEach((l, i) => { const m = l.shadow.map; sm.uniforms['s' + i].value = m?.depthTexture || null; sm.uniforms['m' + i].value.copy(l.shadow.matrix); sm.uniforms['k' + i].value.set(l.color.r, l.color.g, l.color.b); U.uSp.value[i].set(l.position.x, l.position.y, l.position.z, m ? l.intensity : 0); });
      same.uSkyL.value.copy(U.uSkyL.value).multiplyScalar(1 / Math.max(0.1, this.gain)); const q = sm.uniforms, M = U.uMoon.value; q.sun.value = sun.shadow.map?.depthTexture || null; q.sunM.value.copy(sun.shadow.matrix); q.sunC.value.set(sun.color.r, sun.color.g, sun.color.b, sun.shadow.map ? sun.intensity * M.y : 0); q.bp.value.set(boom.position.x, boom.position.y, boom.position.z, boom.intensity); q.bc.value.set(boom.color.r, boom.color.g, boom.color.b); q.hp.value.set(hearth.position.x, hearth.position.y, hearth.position.z, hearth.intensity); q.hc.value.set(hearth.color.r, hearth.color.g, hearth.color.b); q.uHalf.value = city.half;
      if (ground) { q.tMap.value = ground.tMap?.value || null; q.tScar.value = ground.tScar?.value || null; }
      const live = renderer.shadowMap.needsUpdate, auto = renderer.autoClear; renderer.shadowMap.needsUpdate = false; renderer.autoClear = false; pass(sm, S);
      for (let i = jump ? 5 : 1; i > 0; i--) { pm.uniforms.keep.value = jump && i === 5 ? 0 : 0.55; pm.uniforms.tOld.value = K[flip].texture; pass(pm, P); flip ^= 1; pass(km, K[flip]); old.copy(g); } U.uGIk.value = 1; fresh = sun.shadow.map ? 1 : 0;
      renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = live; renderer.autoClear = auto;
    },
  };
}
