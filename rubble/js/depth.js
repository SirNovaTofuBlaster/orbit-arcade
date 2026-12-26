// Ultra only: depth in the surfaces. The camera looks from one fixed angle, so parallax is the same slide for every pixel of a
// face and only needs a short walk through a height map. All of it is measured against the size of a pixel on the ground (uPx):
// once a joint or a pebble is smaller than a pixel the walk is skipped, so it costs nothing zoomed out.
//   walls and roofs   real/height.webp (photographed, already loaded by trim.js)
//   ground            real/ground.webp, four height maps in one picture's four channels: tarmac, paving, earth, broken rock
import * as THREE from '../../shared/vendor/three-kit.js';
import { waveTile } from './look.js';
import { POCKET, SIZE } from './size.js';
const PX = 512, SPOTS = SIZE.spots;

export function relief(U) {
  const t0 = new THREE.DataArrayTexture(new Uint8Array(8).fill(128), 1, 1, 2); t0.needsUpdate = true;
  Object.assign(U, { tRel: { value: t0 }, uRel: { value: 0 }, uEnv: { value: 0.2 }, uPx: { value: 0.03 }, uPom: { value: new THREE.Vector2(12, 5) }, uMoon: { value: new THREE.Vector4(-0.5, 0.72, 0.42, 1) }, uSp: { value: Array.from({ length: SPOTS }, () => new THREE.Vector4()) } });
  const im = new Image(); im.src = new URL('../real/ground.webp', import.meta.url).href;
  im.decode().then(() => {
    const c = document.createElement('canvas'); c.width = PX * 4; c.height = PX; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const a = x.getImageData(0, 0, PX * 4, PX).data, d = new Uint8Array(PX * PX * 8);
    for (let y = 0; y < PX; y++) for (let i = 0; i < PX; i++) for (let k = 0; k < 4; k++) d[(y * PX + i) * 4 + k] = a[(y * PX * 4 + k * PX + i) * 4];
    // second sheet: the wave tile, so that the ground spends one texture slot on both. A card only promises 16 for one surface
    const w = waveTile(), q = w.image.data, n = w.image.width, o0 = PX * PX * 4; for (let y = 0; y < PX; y++) for (let i = 0; i < PX; i++) { const fx = (i + 0.5) * n / PX - 0.5 + n, fy = (y + 0.5) * n / PX - 0.5 + n, a0 = Math.floor(fx), b0 = Math.floor(fy), u = fx - a0, v = fy - b0, at = (a1, b1, k) => q[((b1 % n) * n + a1 % n) * 4 + k]; for (let k = 0; k < 4; k++) d[o0 + (y * PX + i) * 4 + k] = (at(a0, b0, k) * (1 - u) + at(a0 + 1, b0, k) * u) * (1 - v) + (at(a0, b0 + 1, k) * (1 - u) + at(a0 + 1, b0 + 1, k) * u) * v; } w.dispose();
    const t = new THREE.DataArrayTexture(d, PX, PX, 2); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = 1008; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.tRel.value.dispose(); U.tRel.value = t; U.uRel.value = 1;
  }).catch((e) => console.warn('ground heights', e));
}

// where most of the light comes from here: the moon, the four real street lamps and the map of small lights, added up
const KEY = `uniform float uPx;uniform vec2 uPom;uniform vec4 uMoon,uSp[${SPOTS}];
vec3 keyAt(vec3 p){vec3 s=uMoon.xyz*uMoon.w;for(int i=0;i<${SPOTS};i++){vec3 d=uSp[i].xyz-p;float l=dot(d,d);s+=d*uSp[i].w/(l*sqrt(l)+1.)*step(l,484.);}vec2 u=(p.xz-uLM.xy)*uLM.z+.5;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)s+=lbAt(u).xyz;return normalize(s);}`;

// H is a line of GLSL that gives the height (0 to 1) at P. go: how far P slides, per unit of depth. lit: the same towards the light
const walk = (H) => POCKET ? `vec2 P=P0;float rh=${H};` : `float rn=floor(mix(4.,uPom.x,clamp(rk,0.,1.))),rd=0.,rs=1./rn,ph=1.;vec2 P=P0,Q=P0;float rh=${H};for(int i=0;i<14;i++){if(rh>=1.-rd||float(i)>=rn)break;ph=rh;Q=P;rd+=rs;P=P0-go*rd;rh=${H};}
  {float a=rh-(1.-rd),b=(1.-rd+rs)-ph,w=clamp(b/max(a+b,1e-4),0.,1.);P=mix(Q,P,rd>0.?w:1.);rh=${H};}`;
const shade = (H) => POCKET ? '' : `if(uPom.y>.5&&rk>.5){float o=0.,h0=rh;vec2 P1=P;for(int i=1;i<=6;i++){if(float(i)>uPom.y)break;float t=float(i)/uPom.y;t*=t;P=P1+lit*t*(1.-h0);float r=h0+t*(1.-h0);o=max(o,(${H}-r-.03)*(1.35-t)*4.);}P=P1;rSh=1.-clamp(o,0.,1.)*.75*min(1.,rk-.5);}`;

const WALL = `{vec2 P0=q+vec2(sd*3.,0.);float rs2=L>3.5?.42:.5,dm2=L<.5?.050:L<2.5?.048:L<3.5?.018:L<5.5?.115:.075;
  float rk=dm2*.8/uPx-.35,lod=max(0.,log2(uPx*rs2*${PX}.));vec3 rT,rB,rN=normalize(vLN/max(vSz,vec3(1e-3)));bool xf=abs(vLN.x)>abs(vLN.z);
  rT=xf?vec3(0.,0.,1.):vec3(1.,0.,0.);rB=L>3.5?normalize(xf?vec3(-sign(vLN.x)*.5*vSz.x,vSz.y,0.):vec3(0.,vSz.y,-sign(vLN.z)*.5*vSz.z)):vec3(0.,1.,0.);
  vec3 el=vec3(dot(vR0,uEye),dot(vR1,uEye),dot(vR2,uEye));vec2 gx=dFdx(P0),gy=dFdy(P0);vec2 PF=P0;
  ${POCKET ? '' : `if(rk>0.&&uPom.x>.5){vec2 go=vec2(dot(el,rT),dot(el,rB))/max(dot(el,rN),.18)*dm2*rs2;${walk('textureLod(tReal,vec3(P,L),lod).a')}
    vec3 K=keyAt(vUW),kl=vec3(dot(vR0,K),dot(vR1,K),dot(vR2,K));float kn=dot(kl,rN);if(kn>.05){vec2 lit=vec2(dot(kl,rT),dot(kl,rB))/max(kn,.22)*dm2*rs2;${shade('textureLod(tReal,vec3(P,L),lod).a')}}
    PF=P;}`}
  x=textureGrad(tReal,vec3(PF,L),gx,gy);
  if(uPx<.05){float e=max(1.3/${PX}.,uPx*rs2*.8);vec2 G=vec2(textureLod(tReal,vec3(PF+vec2(e,0.),L),lod).a-textureLod(tReal,vec3(PF-vec2(e,0.),L),lod).a,textureLod(tReal,vec3(PF+vec2(0.,e),L),lod).a-textureLod(tReal,vec3(PF-vec2(0.,e),L),lod).a)*dm2*rs2/(2.*e);
    G=clamp(G,-1.6,1.6)*(1.-smoothstep(.025,.05,uPx));vec3 b=-(G.x*rT+G.y*rB);uB=vR0*b.x+vR1*b.y+vR2*b.z;x.rgb*=mix(1.,.62+.5*x.a,L<3.5?.6:.35);}}`;

const GROUND = `float rOn=0.,rH=.5;if(uRel>.5&&uPx<.075&&riv<.5&&o<0.){vec2 w0=wb,Xr=road(w0.x),Zr=road(w0.y);vec3 c0=diffuseColor.rgb;float onr=max(step(abs(Xr.x),Xr.y),step(abs(Zr.x),Zr.y)),dug=max(gone,smoothstep(.2,.6,sc.b)*(1.-onr)),gs=smoothstep(1.06,1.25,c0.g/max(c0.r,.001))*(1.-onr)*(1.-dug),ex=min(abs(Xr.x)-Xr.y,abs(Zr.x)-Zr.y);
  float pave=(1.-onr)*(1.-gs)*(1.-dug)*step(.28,ex)*step(ex,1.78),tar=(1.-dug)*(1.-gs)*(1.-pave),deep=dug*smoothstep(.25,.75,n2(w0*.5+3.)*.6+min(1.,sc.r*.5));vec4 mk=vec4(tar,pave,gs+dug-deep,deep);float am=dot(mk,vec4(.026,.055,.10,.24));
  float rk=am*.8/uPx-.35,lod=max(0.,log2(uPx*${PX}./3.));vec2 P0=w0/3.;vec2 go=uEye.xz/uEye.y*am/3.;
  if(deep>.5){P0*=.8;}
  ${POCKET ? '' : `if(uPom.x>.5&&rk>0.){${walk('dot(textureLod(tRel,vec3(P,0.),lod),mk)')}vec3 K=keyAt(vUW);vec2 lit=K.xz/max(K.y,.22)*am/3.;${shade('dot(textureLod(tRel,vec3(P,0.),lod),mk)')}P0=P;rH=rh;}else `}rH=dot(textureLod(tRel,vec3(P0,0.),lod),mk);
  float e=max(1.2/${PX}.,uPx*.27);vec2 G=vec2(dot(textureLod(tRel,vec3(P0+vec2(e,0.),0.),lod)-textureLod(tRel,vec3(P0-vec2(e,0.),0.),lod),mk),dot(textureLod(tRel,vec3(P0+vec2(0.,e),0.),lod)-textureLod(tRel,vec3(P0-vec2(0.,e),0.),lod),mk))*am/(6.*e);rOn=1.-smoothstep(.04,.075,uPx);
  G=clamp(G,-1.5,1.5)*rOn;uB=vec3(-G.x,0.,-G.y);float cav=dot(mk,vec4(.62+.76*rH,.42+.72*rH,.55+.8*rH,.34+1.05*rH));diffuseColor.rgb*=mix(1.,cav,rOn);}`;

// the player's own house: boards underfoot, brick outside, plaster inside
const HOME = `if(uReal>.5&&uPx<.05&&uHome.z>0.){vec3 hp=vUW-vec3(uHome.x,0.,uHome.y),hn=normalize((vec4(vNormal,0.)*viewMatrix).xyz);float k=1.-smoothstep(.025,.05,uPx);vec3 c=diffuseColor.rgb;
  if(hn.y>.9&&hp.y<.068&&hp.y>.03&&abs(hp.x)<6.5&&abs(hp.z)<5.&&c.r>c.b*1.4){float d=(hp.z+5.)/.5,id=floor(d),b=fract(d);float o=h1(vec3(id,3.,1.));vec2 q=vec2(hp.x*.4+o*7.,(mod(id,8.)+.14+.72*b)/8.);vec3 e=vec3(1.4/512.,0.,.4);float l0=texture(tReal,vec3(q,0.)).g,l1=texture(tReal,vec3(q+vec2(0.,.004),0.)).g,l2=texture(tReal,vec3(q+vec2(.004,0.),0.)).g;diffuseColor.rgb*=mix(1.,.25+1.15*l0*l0,k);uB=vec3((l0-l2)*.5,0.,(l0-l1)*1.6)*k;roughnessFactor=mix(roughnessFactor,.42+.35*(1.-l0),k);uH*=.4;}
  else if(abs(hn.y)<.3&&hp.y>.02&&hp.y<2.6){vec2 b=abs(hp.xz)-vec2(6.,4.5);if(max(b.x,b.y)<.95&&max(b.x,b.y)>.3){bool xf=abs(hn.x)>abs(hn.z),br=c.r>c.b*1.8&&c.r>c.g*1.6,pl=abs(c.r-c.b)<.12&&c.g>c.r*1.02;if(br||pl){float L=br?1.:7.,s=br?.62:.4;vec2 q=vec2(xf?hp.z:hp.x,hp.y)*s;vec4 x=texture(tReal,vec3(q,L));float e=.0035,d=br?.05:.025;vec2 G=vec2(x.a-texture(tReal,vec3(q+vec2(e,0.),L)).a,x.a-texture(tReal,vec3(q+vec2(0.,e),L)).a)*d*s/e;G=clamp(G,-1.2,1.2)*k;uB=(xf?vec3(0.,G.y,G.x):vec3(G.x,G.y,0.));vec3 t=pow(x.rgb,vec3(2.2))/max(uAvg[int(L)],vec3(.02));diffuseColor.rgb*=mix(vec3(1.),t*(.6+.55*x.a),k*(br?.9:.5));uH*=.3;}}}}`;

// puts it into a finished shader. Every hook is a plain text swap: if a line has moved, that part is simply left out
const swap = (f, a, b) => { if (!f.includes(a)) { console.warn('depth.js: hook missing:', a.slice(0, 50)); return f; } return f.replace(a, () => b); };
export const VERT = { head: 'varying vec3 vR0,vR1,vR2;', body: 'vR0=normalize(instanceMatrix[0].xyz);vR1=normalize(instanceMatrix[1].xyz);vR2=normalize(instanceMatrix[2].xyz);' };
export function deepen(f, kind, plain) {
  const wall = kind === 'wall', ground = kind === 'ground', home = !kind && plain; f = swap(f, 'void main() {', `${KEY}${wall ? VERT.head : ''}${ground ? 'uniform float uRel,uEnv;' : ''}${home ? 'uniform sampler2DArray tReal;uniform float uReal;uniform vec3 uAvg[8];' : ''}\nvoid main() {vec3 uB=vec3(0.);float rSh=1.;`);
  if (wall) { f = swap(f, 'vec4 x=texture(tReal,vec3(q+vec2(sd*3.,0.),L));', `vec4 x;${WALL}`); f = swap(f, 'uH=(x.a-.5)*am*(1.-smoothstep(.01,.05,max(fwidth(q.x),fwidth(q.y))));', ''); f = swap(f, 'uH*=1.-win;', 'uH*=1.-win;uB*=1.-win;rSh=mix(rSh,1.,win);'); }
  if (ground) {
    // two slots saved: waves come from the same picture as the heights, and the far sky is a plain colour here (puddles mirror the real scene anyway)
    f = f.replace('uniform sampler2D tWave;', 'uniform highp sampler2DArray tRel;').replaceAll('texture2D(tWave,', 'wavT(').replace('vec4 waves(', 'vec4 wavT(vec2 u){return texture(tRel,vec3(u,1.));}\nvec4 waves(');
    f = '#undef USE_ENVMAP\n' + swap(f, '#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=material.diffuseColor*vec3(.42,.47,.60)*uEnv;reflectedLight.indirectSpecular+=vec3(.03,.037,.052)*uEnv*(1.-roughnessFactor*.6);');
    f = swap(f, '{vec2 g=w,X=road(wb.x)', `${GROUND}{vec2 g=w,X=road(wb.x)`); f = swap(f, 'smoothstep(.52,.60,big+', 'smoothstep(.52,.60,big+(.5-rH)*.16*rOn+'); // water lies in the low places first
    f = swap(f, 'c*=mix(1.,.62+.8*sp,fine*.75)', 'c*=mix(1.,.62+.8*sp,fine*.75*(1.-.75*rOn))'); f = swap(f, 'uH+=sp*.006*fine;}\n        else if', 'uH+=sp*.006*fine*(1.-rOn);}\n        else if'); f = swap(f, 'roughnessFactor=mix(mix(roughnessFactor,.42,wet),.05,pd);', 'uB*=1.-pd;rSh=mix(rSh,1.,pd);roughnessFactor=mix(mix(roughnessFactor,.42,wet),.05,pd);');
  }
  if (ground) f = swap(f, 'uH*=1.-ww;', 'uH*=1.-ww;uB*=1.-ww;rSh=mix(rSh,1.,ww);'); // standing water is flat
  if (home) f = swap(f, '#include <normal_fragment_begin>', `${HOME}\n#include <normal_fragment_begin>`);
  f = swap(f, '#include <clearcoat_normal_fragment_begin>', 'normal=normalize(normal+(viewMatrix*vec4(uB,0.)).xyz);\n#include <clearcoat_normal_fragment_begin>');
  return swap(f, '#include <lights_fragment_end>', 'reflectedLight.directDiffuse*=rSh;reflectedLight.directSpecular*=rSh;\n#include <lights_fragment_end>');
}
