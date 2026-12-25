// snow that settles on whatever faces the sky, and leaves and grass that turn with the season. One set of dials for every surface
import * as THREE from '../../shared/vendor/three-kit.js';
export const DIAL = { uSnow: { value: 0 }, uLeafA: { value: new THREE.Color('#4c6a26') }, uLeafB: { value: new THREE.Color('#6a8a35') }, uLeafK: { value: 0 }, uGrass: { value: new THREE.Color('#5f8038') }, uGrassK: { value: 0 }, uCaus: { value: 0 }, uSunD: { value: new THREE.Vector3(-0.5, 0.72, 0.42) }, uSunC: { value: new THREE.Vector3() }, uRim: { value: new THREE.Vector3() }, uIn: { value: new THREE.Vector4(0, 0, -1, -1) } };
export const HEAD = 'uniform float uSnow,uLeafK;uniform vec3 uLeafA,uLeafB;uniform vec4 uIn;uniform vec3 uSunD,uSunC;';
export function weathered(m, leaf) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (s, r) => { was?.call(m, s, r); Object.assign(s.uniforms, DIAL); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (/uniform float[^;]*uSnow/.test(s.fragmentShader) ? HEAD.replace('uSnow,', '') : HEAD)).replace('#include <lights_physical_fragment>', `{vec3 wp=transpose(mat3(viewMatrix))*(-vViewPosition-viewMatrix[3].xyz);
    ${leaf ? 'float gn=smoothstep(1.02,1.2,diffuseColor.g/max(.001,max(diffuseColor.r,diffuseColor.b)))*uLeafK;vec2 lc=floor(wp.xz/2.8);float lh=fract(sin(dot(lc,vec2(127.1,311.7)))*43758.5);diffuseColor.rgb=mix(diffuseColor.rgb,mix(uLeafA,uLeafB,lh)*(.35+dot(diffuseColor.rgb,vec3(.3,.6,.1))*4.2),gn);float bk=max(0.,.3-.7*dot(normal,(viewMatrix*vec4(uSunD,0.)).xyz));totalEmissiveRadiance+=diffuseColor.rgb*uSunC*bk*.2*smoothstep(.95,1.1,diffuseColor.g/max(.001,diffuseColor.b));' : ''}
    if(uSnow>0.){float up=dot(normal,viewMatrix[1].xyz);bool inside=abs(wp.x-uIn.x)<uIn.z&&abs(wp.z-uIn.y)<uIn.w;if(!inside){float sn=uSnow*smoothstep(${leaf ? '-.1,.75' : '.35,.8'},up)*.88;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.68,.74),sn);totalEmissiveRadiance+=sn*uSunC*vec3(.010,.019,.032);}}}
    #include <lights_physical_fragment>`); };
  m.customProgramCacheKey = () => (key ? key() : '') + (leaf ? 'snowleaf' : 'snow'); return m;
}
