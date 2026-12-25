// The survivors as real people (Microsoft Rocketbox, MIT, see ../people/LICENSE.txt), moved by the same joints as the sculpted ones they replace.
import * as THREE from '../../shared/vendor/three-kit.js';
import { bodyOf, joint } from './folk.js';
const DIR = new URL('../crew/', import.meta.url); let files = null;
const load = async (k) => {
  files ||= Promise.all([fetch(new URL('bodies.json', DIR)).then((r) => r.json()), fetch(new URL('bodies.bin', DIR)).then((r) => r.arrayBuffer())]); const [meta, bin] = await files, im = new Image(); im.src = new URL(k + '.webp', DIR).href; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(im, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { rig: meta[k].rig, lod: meta[k].lod, bin, tex: t };
};
const HEAD = `attribute vec2 tuv;attribute vec3 bend;uniform mat4 uM[10];uniform vec3 uJ[10];varying vec2 vTU;varying vec3 vRest;
void crew(inout vec3 p,inout vec3 n){int a=int(bend.x+.5),b=int(bend.y+.5);float w=bend.z;vRest=p;vTU=tuv;vec3 q=p,m=n;p=mix((uM[b]*vec4(q-uJ[b],1.)).xyz,(uM[a]*vec4(q-uJ[a],1.)).xyz,w);n=normalize(mix(mat3(uM[b])*m,mat3(uM[a])*m,w));}
`;
const bent = (m, U, key, extra) => { m.customProgramCacheKey = () => key; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); const nor = s.vertexShader.includes('#include <beginnormal_vertex>'); s.vertexShader = s.vertexShader.replace('void main() {', HEAD + 'void main() {').replace('#include <beginnormal_vertex>', 'vec3 cp=position,objectNormal=normal;crew(cp,objectNormal);').replace('#include <begin_vertex>', nor && extra ? 'vec3 transformed=cp;' : 'vec3 transformed=position,cn=normal;crew(transformed,cn);'); extra?.(s); }; return m; };
// p: what person() built. Keeps its joints, swaps what hangs on them
export async function realise(p, k, armour) {
  const f = await load(k), r = f.rig, U = { uM: { value: [p.hip, p.head, ...p.arm.flat(), ...p.leg.flat()].map((n) => n.matrixWorld) }, uJ: { value: Array.from({ length: 10 }, (_, b) => new THREE.Vector3(...joint(r, b))) }, uSkin: { value: f.tex } };
  for (const n of [p.hip, p.head, ...p.arm.flat(), ...p.leg.flat()]) for (const c of [...n.children]) if (c.isMesh) n.remove(c);
  p.head.position.set(...joint(r, 1)); p.arm.forEach(([a, e], i) => { a.position.set(...joint(r, 2 + i * 2)); e.position.set(0, -r.ul * r.pr[0], 0); }); p.leg.forEach(([a, e], i) => { a.position.set(...joint(r, 6 + i * 2)); e.position.set(0, -r.ll * r.pr[1], 0); }); p.tall = 0.749; p.lift.position.set(0, r.sy - 0.35, 0.05); p.g.scale.setScalar(k === 'tank' ? 1.3 : 1.22);
  const mat = bent(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }), U, 'crew', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTU;varying vec3 vRest;uniform sampler2D uSkin;').replace('#include <color_fragment>', '{vec4 x=texture2D(uSkin,vTU);if(x.a<.42)discard;diffuseColor.rgb*=x.rgb;}').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.09;'); });
  const mesh = new THREE.Mesh(bodyOf(f, true), mat), shade = new THREE.Mesh(bodyOf(f, false), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); shade.customDepthMaterial = bent(new THREE.MeshDepthMaterial(), U, 'crewd'); shade.customDistanceMaterial = bent(new THREE.MeshDistanceMaterial(), U, 'crewp'); mesh.receiveShadow = true; shade.castShadow = true; shade.onBeforeRender = () => { shade.geometry.setDrawRange(0, 0); }; shade.onBeforeShadow = () => { shade.geometry.setDrawRange(0, Infinity); };
  for (const m of [mesh, shade]) { m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; p.out.add(m); } armour?.(r); p.real = true; return p;
}
