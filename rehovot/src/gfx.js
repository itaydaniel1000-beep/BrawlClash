import { THREE } from './core.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export const QUAL = {
  high: { shadow: 4096, shadowR: 125, ao: true, bloom: true, pr: 1.5, dist: 1, msaa: 4 },
  mid: { shadow: 2048, shadowR: 80, ao: false, bloom: false, pr: 1, dist: .72, msaa: 2 },
  low: { shadow: 1024, shadowR: 45, ao: false, bloom: false, pr: 1, dist: .5, msaa: 0 }
};
// draws the scene once (with MSAA + depth texture), the depth is reused for ambient occlusion
class ScenePass extends Pass {
  constructor(cam, msaa) {
    super(); this.camera = cam; this.needsSwap = false; const d = new THREE.DepthTexture(4, 4); d.type = THREE.UnsignedIntType;
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: msaa, depthTexture: d });
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: this.rt.texture } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u; uniform sampler2D t; void main(){ gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(30.)),1.); }', depthTest: false, depthWrite: false }));
  }
  setSize(w, h) { this.rt.setSize(w, h); }
  render(r, w, read) { r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.camera); r.setRenderTarget(read); this.q.render(r); }
}
// weak computers: same materials, much cheaper light. One sun without the glossy maths, the sky light only as a colour,
// and reflections only on things that really shine (glass, cars, water)
function cheapLight() {
  const S = THREE.ShaderChunk;
  S.lights_physical_pars_fragment = S.lights_physical_pars_fragment.replace('reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', 'if(material.roughness<.45){ vec3 hv=normalize(directLight.direction+geometryViewDir); float n=mix(220.,24.,material.roughness/.45); reflectedLight.directSpecular += irradiance*material.specularColor*pow(saturate(dot(geometryNormal,hv)),n)*n*.04; }');
  // soft shadow edge from 4 smart samples instead of 17
  S.shadowmap_pars_fragment = S.shadowmap_pars_fragment.replace(/#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)/, `#if defined( SHADOWMAP_TYPE_PCF )
      vec2 ts=vec2(1.)/shadowMapSize, uv=shadowCoord.xy*shadowMapSize-.5, f=fract(uv); uv=(floor(uv)+.5)*ts;
      shadow=mix(mix(texture2DCompare(shadowMap,uv,shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(ts.x,0.),shadowCoord.z),f.x),mix(texture2DCompare(shadowMap,uv+vec2(0.,ts.y),shadowCoord.z),texture2DCompare(shadowMap,uv+ts,shadowCoord.z),f.x),f.y);
    #elif defined( SHADOWMAP_TYPE_PCF_SOFT )`);
  S.lights_fragment_maps = `#if defined(USE_ENVMAP) && defined(STANDARD)
    if(material.roughness<.45) radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness); else radiance+=irradiance*.2;
  #endif`;
}
export class Gfx {
  constructor(canvas, q) {
    this.q = q; if (!q.ao && q.shadow < 2000) cheapLight(); const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = q.ao ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .82; r.info.autoReset = false;
    this.cam = new THREE.PerspectiveCamera(62, 1, .25, 4200); this.scale = 1;
    if (!q.ao) { this.light(); addEventListener('resize', () => this.size()); return; }
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, }); this.c = new EffectComposer(r, rt);
    this.rp = new ScenePass(this.cam, q.msaa); this.c.addPass(this.rp);
    if (q.ao) { this.ao = new GTAOPass(new THREE.Scene(), this.cam, 4, 4); this.ao.setGBuffer(this.rp.rt.depthTexture); this.ao.updateGtaoMaterial({ radius: .9, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 16 }); this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 9, rings: 2, samples: 16 }); this.ao.blendIntensity = .85; { const f = this.ao.setSize.bind(this.ao); this.ao.setSize = (w, h) => f(Math.ceil(w * .6), Math.ceil(h * .6)); } this.c.addPass(this.ao); }
    if (q.bloom) { this.bl = new UnrealBloomPass(new THREE.Vector2(4, 4), .16, .5, 1.0); this.c.addPass(this.bl); }
    this.c.addPass(new OutputPass());
    this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u; uniform sampler2D tDiffuse; void main(){ vec3 c=texture2D(tDiffuse,u).rgb; float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.22); vec2 q=u-.5; c*=1.-dot(q,q)*.32; gl_FragColor=vec4(c,1.); }' }); this.c.addPass(this.grade);
    this.size(); addEventListener('resize', () => this.size());
  }
  // light path: scene into one buffer (only a part of it when the computer is slow, so changing resolution never re-allocates anything), then one full screen pass
  light() {
    if (this.direct) return; const d = new THREE.DepthTexture(4, 4); d.type = THREE.UnsignedIntType; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.q.msaa, depthTexture: d });
    this.fin = new FullScreenQuad(new THREE.ShaderMaterial({ toneMapped: true, depthTest: false, depthWrite: false, uniforms: { t: { value: this.rt.texture }, s: { value: new THREE.Vector2(1, 1) }, px: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 u; uniform sampler2D t; uniform vec2 s,px; void main(){ vec2 p=min(u*s,s-px*.6); vec3 c=min(texture2D(t,p).rgb,vec3(30.));
        if(s.x<.97){ vec3 n=min(texture2D(t,p+vec2(0.,px.y)).rgb,vec3(30.))+min(texture2D(t,p-vec2(px.x,0.)).rgb,vec3(30.))+min(texture2D(t,min(p+vec2(px.x,0.),s-px*.6)).rgb,vec3(30.))+min(texture2D(t,p-vec2(0.,px.y)).rgb,vec3(30.)); vec3 a=n*.25; c=max(c+clamp((c-a)*.35,-.12,.12),0.); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        c=gl_FragColor.rgb; float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.22); vec2 q=u-.5; c*=1.-dot(q,q)*.32; gl_FragColor=vec4(c,1.); }` }));
    this.direct = true; this.size(); this.scale = this.q.shadow < 2000 ? Math.min(1, Math.max(.6, Math.sqrt(1.25e6 / (this.w * this.h)))) : 1;
  }
  size() {
    const w = innerWidth, h = innerHeight; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const pr = Math.min(devicePixelRatio, this.q.pr); this.r.setPixelRatio(pr); this.r.setSize(w, h, false);
    if (this.direct) { this.w = Math.floor(w * pr); this.h = Math.floor(h * pr); this.rt.setSize(this.w, this.h); this.fin.material.uniforms.px.value.set(1 / this.w, 1 / this.h); } else { this.c.setPixelRatio(pr); this.c.setSize(w, h); }
  }
  render(scene, shadow = true) {
    const r = this.r; r.shadowMap.autoUpdate = false; if (shadow || scene !== this.last) r.shadowMap.needsUpdate = true; this.last = scene; r.info.reset();
    if (!this.direct) { this.rp.scene = scene; this.c.render(); return; }
    const w = Math.max(64, Math.round(this.w * this.scale)), h = Math.max(64, Math.round(this.h * this.scale)); this.rt.viewport.set(0, 0, w, h); this.rt.scissor.set(0, 0, w, h); this.rt.scissorTest = true; this.fin.material.uniforms.s.value.set(w / this.w, h / this.h);
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, this.cam); r.setRenderTarget(null); this.fin.render(r);
  }
}
