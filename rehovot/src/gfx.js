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
  low: { shadow: 1024, shadowR: 60, ao: false, bloom: false, pr: .85, dist: .45, msaa: 0 }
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
export class Gfx {
  constructor(canvas, q) {
    this.q = q; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = q.ao ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .82; r.info.autoReset = false;
    this.cam = new THREE.PerspectiveCamera(62, 1, .25, 4200); this.scale = 1;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, }); this.c = new EffectComposer(r, rt);
    this.rp = new ScenePass(this.cam, q.msaa); this.c.addPass(this.rp);
    if (q.ao) { this.ao = new GTAOPass(new THREE.Scene(), this.cam, 4, 4); this.ao.setGBuffer(this.rp.rt.depthTexture); this.ao.updateGtaoMaterial({ radius: .9, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 16 }); this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 9, rings: 2, samples: 16 }); this.ao.blendIntensity = .85; { const f = this.ao.setSize.bind(this.ao); this.ao.setSize = (w, h) => f(Math.ceil(w * .6), Math.ceil(h * .6)); } this.c.addPass(this.ao); }
    if (q.bloom) { this.bl = new UnrealBloomPass(new THREE.Vector2(4, 4), .16, .5, 1.0); this.c.addPass(this.bl); }
    this.c.addPass(new OutputPass());
    this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u; uniform sampler2D tDiffuse; void main(){ vec3 c=texture2D(tDiffuse,u).rgb; float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.22); vec2 q=u-.5; c*=1.-dot(q,q)*.32; gl_FragColor=vec4(c,1.); }' }); this.c.addPass(this.grade);
    this.size(); addEventListener('resize', () => this.size());
  }
  size() { const w = innerWidth, h = innerHeight; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); const pr = Math.min(devicePixelRatio, this.q.pr) * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.c.setPixelRatio(pr); this.c.setSize(w, h); }
  render(scene) { this.r.shadowMap.autoUpdate = false; if (this.q.ao || scene !== this.last || (this.n = (this.n || 0) + 1) % 2) this.r.shadowMap.needsUpdate = true; this.last = scene; this.r.info.reset(); this.rp.scene = scene; this.c.render(); }
}
