// Streets, pavements, parks, yards, kerbs, markings, water, rails
import { THREE, U, noiseTex, Prop, propMat, Field, mergeGeometries } from './core.js';

const LAY = { asphalt: 0, walk: 1, grass: 2, dirt: 3, orchard: 4, pitch: 5, yard: 6, rail: 7, kerb: 8 };
const TEX = ['asphalt', 'pave', 'grass', 'dirt', 'soil'];
const loadImg = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
async function texArray(suffix, srgb, aniso) {
  const S = 1024, data = new Uint8Array(S * S * 4 * TEX.length), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
  const im = await Promise.all(TEX.map(t => loadImg(`tex/${t}_${suffix}.webp`)));
  im.forEach((m, i) => { g.drawImage(m, 0, 0, S, S); data.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); });
  const t = new THREE.DataArrayTexture(data, S, S, TEX.length); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export async function groundMaterial(aniso) {
  const [d, n] = await Promise.all([texArray('d', true, aniso), texArray('n', false, aniso)]);
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tD: { value: d }, tN: { value: n }, tZ: { value: noiseTex }, uWet: U.wet, uPast: U.past, uFut: U.fut, uNight: U.night, uTime: U.time });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 lay; varying vec2 vLay; varying vec3 vW; varying vec3 vGN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = lay; vW = (modelMatrix * vec4(position,1.)).xyz; vGN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tD, tN; uniform sampler2D tZ; uniform float uWet,uPast,uFut,uNight,uTime; vec3 gEm=vec3(0.); varying vec2 vLay; varying vec3 vW; varying vec3 vGN;
      float h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*37.7); }
      float fb(vec2 p){ return texture2D(tZ,p/32.).r; }
      vec4 tx(float l, vec2 p, float s){ return texture(tD, vec3(p/s, l)); }
      vec3 gCol, gNor; float gR;
      vec3 grassC(vec2 p){ vec3 a=tx(2.,p,2.6).rgb, b=tx(2.,p.yx+5.,7.3).rgb; float l=dot(mix(a,b,.4),vec3(.3,.6,.1)); float n=fb(p*.09);
        return mix(vec3(.10,.155,.04),vec3(.25,.25,.095),n)*(.35+l*2.3); }
      void ground(){
        vec2 p=vW.xz; float L=floor(vLay.x+.5), big=fb(p*.035), mid=fb(p*.3); float nl=0.; float ns=3.; float nk=1.;
        if(L<.5||L>8.5&&L<8.6){ gCol=tx(0.,p,4.).rgb*.42*(.82+big*.4); gCol*=1.-.16*smoothstep(.55,.8,mid); gR=.9; ns=4.; nk=.7; }
        else if(L<1.5){ gCol=tx(1.,p,1.9).rgb; gCol=mix(gCol,vec3(dot(gCol,vec3(.33))),.55)*1.55*(.85+big*.3)*(1.-.18*smoothstep(.5,.85,mid)); gR=.86; nl=1.; ns=1.9; }
        else if(L<2.5){ gCol=grassC(p); gR=.95; nl=2.; ns=2.6; }
        else if(L<3.5){ gCol=mix(tx(3.,p,3.).rgb*1.35,grassC(p),smoothstep(.45,.62,fb(p*.12))*.8); gR=.97; nl=3.; }
        else if(L<4.5){ gCol=tx(4.,p,3.2).rgb*1.5; gCol=mix(gCol,vec3(.42,.2,.09)*(.4+dot(gCol,vec3(1.2))),.6); gCol=mix(gCol,grassC(p),smoothstep(.5,.7,fb(p*.2))*.7); gR=.97; nl=4.; }
        else if(L<5.5){ vec3 g=grassC(p); gCol=mix(g,vec3(.07,.21,.045)*(.5+dot(g,vec3(1.6))),.7)*(mod(floor(p.x/4.),2.)<.5?1.:.88); gR=.95; nl=2.; }
        else if(L<6.5){ float k=smoothstep(.44,.56,fb(p*.07+3.)); vec3 pv=tx(1.,p+.4,2.4).rgb; pv=mix(pv,vec3(dot(pv,vec3(.33))),.3)*1.35;
          vec3 na=mix(tx(3.,p,3.).rgb*1.3,grassC(p),smoothstep(.35,.6,fb(p*.17))); gCol=mix(pv,na,k); gR=.93; nl=k>.5?2.:1.; ns=k>.5?2.6:2.4; }
        else if(L<7.5){ float g=h2(floor(p*11.)); gCol=vec3(.3,.27,.24)*(.55+g*.7); gR=.95; nl=3.; }
        else { float k=L-8., u=mod(floor(vLay.y/1.0),2.); vec3 c=vec3(.56,.55,.52); float w=smoothstep(.28,.5,fb(p*1.7));
          if(k>1.5) c=mix(c,u<.5?vec3(.05,.2,.52):vec3(.8),.45+.5*w); else if(k>.5) c=mix(c,u<.5?vec3(.55,.04,.03):vec3(.85,.72,.06),.45+.5*w);
          c*=1.-.5*smoothstep(.96,1.,fract(vLay.y+.02)); gCol=c*(.8+mid*.3); gR=.85; nk=.3; }
        if(uPast>.5){ float soft=smoothstep(.35,.65,fb(p*.13)), road=L<.5?1.:0.; vec3 sand=tx(3.,p,3.4).rgb*vec3(2.1,1.62,1.12)*(.8+big*.35); 
          if(L<.5||L>7.5){ gCol=sand*mix(1.,.8,smoothstep(.5,.7,fb(p*.5))); nl=3.; ns=3.4; if(L>7.5) gCol*=.8; } else if(L<1.5) { gCol=mix(sand*.92,grassC(p)*vec3(1.35,1.1,.8),soft*.7); nl=3.; ns=3.4; } else gCol=mix(gCol,mix(grassC(p)*vec3(1.4,1.12,.75),sand*.8,soft*.6),.75);
          gR=.96; nk=1.; }
        if(uFut>.5){ if(L<.5||L>8.5&&L<8.6){ gCol=vec3(.035,.042,.055)*(.85+big*.4); gR=.55; nk=.25; } else if(L<1.5){ vec2 q=abs(fract(p/1.6)-.5); gCol=vec3(.56,.6,.64)*(.9+.2*big)*(1.-.35*smoothstep(.485,.495,max(q.x,q.y))); gR=.6; nk=.15; }
          else if(L>7.5){ float u=fract(vLay.y*.045-uTime*.28); vec3 c=vec3(.08,.75,1.); gCol=c*.45; gEm=c*(.18+.55*uNight+1.1*smoothstep(.72,1.,u)*(.5+uNight)); } else if(L>5.5&&L<6.5){ vec2 q=abs(fract(p/2.4)-.5); float k=smoothstep(.44,.56,fb(p*.07+3.)); gCol=mix(vec3(.5,.54,.58)*(.9+.2*big)*(1.-.3*smoothstep(.485,.495,max(q.x,q.y))),grassC(p)*vec3(.9,1.12,.95),k); gR=.65; } else if(L<2.5) gCol*=vec3(.9,1.12,.95); }
        vec3 t=texture(tN,vec3(p/ns,nl)).xyz*2.-1.; float far=clamp(1.-length(vViewPosition)/70.,0.,1.); gNor=vec3(t.x,1.4/max(.25,nk),-t.y); gNor.xz*=far;
        if(uPast>.5&&L>7.5) gNor=vec3(0.,1.,0.); else if(vGN.y<.5) gNor=vGN;
        float pud=uWet*(L<1.5?smoothstep(.52,.6,fb(p*.16)):0.); gCol*=1.-.45*uWet; gR=mix(gR,.42,uWet*.7); gR=mix(gR,.04,pud); gNor=normalize(mix(normalize(gNor),vec3(0,1,0),pud));
      }`)
      .replace('#include <map_fragment>', 'ground(); diffuseColor.rgb = gCol;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gEm;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gNor, 0.)).xyz);');
  };
  return m;
}
export function buildGround(scene, C, bin, mat) {
  const waterGeo = [];
  for (const t of C.tiles) {
    let nv = 0, ni = 0; const ks = Object.keys(t.L);
    for (const k of ks) { const l = t.L[k]; if (k === 'water') continue; if (k === 'kerb') { nv += l[1] * 6; ni += l[1] * 12; } else { nv += l[1]; ni += l[3]; } }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv * 2), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let v = 0, q = 0;
    for (const k of ks) {
      const l = t.L[k];
      if (k === 'kerb') {
        const s = new Float32Array(bin, l[0], l[1] * 6);
        for (let i = 0; i < s.length; i += 6) {
          const [ax, az, bx, bz, u, kind] = s.subarray(i, i + 6), L = Math.hypot(bx - ax, bz - az), nx = (bz - az) / L, nz = -(bx - ax) / L, w = .17;   // asphalt on the left, outward right
          const pts = [[ax, 0, az], [bx, 0, bz], [ax, .15, az], [bx, .15, bz], [ax + nx * w, .15, az + nz * w], [bx + nx * w, .15, bz + nz * w]];
          pts.forEach((p, j) => { P.set(p, (v + j) * 3); N.set(j < 2 ? [-nx * .9, .4, -nz * .9] : [0, 1, 0], (v + j) * 3); A.set([8 + kind, u + (j % 2 ? L : 0)], (v + j) * 2); });
          I.set([v, v + 1, v + 2, v + 1, v + 3, v + 2, v + 2, v + 3, v + 4, v + 3, v + 5, v + 4], q); v += 6; q += 12;
        } continue;
      }
      const p = new Int16Array(bin, l[0], l[1] * 2), ix = new Uint16Array(bin, l[2], l[3]);
      if (k === 'water') {
        const g = new THREE.BufferGeometry(), a = new Float32Array(l[1] * 3); for (let i = 0; i < l[1]; i++) a.set([p[i * 2] / 100 + t.x, .06, p[i * 2 + 1] / 100 + t.z], i * 3);
        g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setIndex([...ix]); waterGeo.push(g); continue;
      }
      const y = k === 'asphalt' ? 0 : .13;
      for (let i = 0; i < l[1]; i++) { P.set([p[i * 2] / 100, y, p[i * 2 + 1] / 100], (v + i) * 3); N[(v + i) * 3 + 1] = 1; A[(v + i) * 2] = LAY[k]; }
      for (let i = 0; i < ix.length; i++) I[q + i] = ix[i] + v;
      v += l[1]; q += ix.length;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('lay', new THREE.BufferAttribute(A, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(g, mat); m.position.set(t.x, 0, t.z); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m);
  }
  // land outside the mapped city
  const [x0, z0, x1, z1] = C.b, o = new THREE.BufferGeometry(), R = 4000;
  const op = [], oi = []; for (const [a, b, c, d] of [[-R, -R, R, z0], [-R, z1, R, R], [-R, z0, x0, z1], [x1, z0, R, z1]]) { const k = op.length / 3; op.push(a, .13, b, c, .13, b, c, .13, d, a, .13, d); oi.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  o.setAttribute('position', new THREE.Float32BufferAttribute(op, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(op.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); o.setAttribute('lay', new THREE.Float32BufferAttribute(op.flatMap((_, i) => i % 3 ? [] : [3, 0]), 2)); o.setIndex(oi);
  const om = new THREE.Mesh(o, mat); om.receiveShadow = true; scene.add(om);
  if (waterGeo.length) {
    const wg = mergeGeometries(waterGeo); wg.computeVertexNormals();
    const wm = new THREE.MeshStandardMaterial({ color: '#3fb6cf', roughness: .05, metalness: .1 });
    wm.onBeforeCompile = s => {
      s.uniforms.uTime = U.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uTime;').replace('#include <normal_fragment_maps>', `vec2 q=vW.xz*2.; float t=uTime;
        vec3 wn=normalize(vec3(sin(q.x*1.7+t*1.3)*.05+sin(q.y*2.9-t*1.7+q.x)*.05,1.,cos(q.y*1.9+t*1.1)*.05+sin(q.x*3.1+t*2.+q.y*1.3)*.04)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
        float ca=pow(.5+.5*sin(q.x*3.+sin(q.y*2.+t)*2.)*sin(q.y*3.-t+sin(q.x*2.3-t)*2.),4.); diffuseColor.rgb+=ca*.16;`);
    };
    const w = new THREE.Mesh(wg, wm); w.receiveShadow = true; scene.add(w);
  }
  markings(scene, C); rails(scene, C);
}
function markings(scene, C) {
  const P = [], I = [], K = [];
  const quad = (x, z, fx, fz, l, w, c = 1) => {     // centre, forward, length, width
    const k = P.length / 3, rx = -fz * w / 2, rz = fx * w / 2; fx *= l / 2; fz *= l / 2;
    P.push(x - fx - rx, .012, z - fz - rz, x - fx + rx, .012, z - fz + rz, x + fx + rx, .012, z + fz + rz, x + fx - rx, .012, z + fz - rz); I.push(k, k + 1, k + 2, k, k + 2, k + 3); for (let i = 0; i < 4; i++) K.push(...(c === 1 ? [.82, .82, .8] : [.85, .62, .08]));
  };
  const deg = {}; for (const e of C.edges) { deg[e[0]] = (deg[e[0]] || 0) + 1; deg[e[1]] = (deg[e[1]] || 0) + 1; }
  for (const [a, b, w, ln, one, , c, g] of C.edges) {
    if (c > 2 && !(c === 3 && ln > 1)) continue;
    const n = g.length / 2; let L = 0; for (let i = 1; i < n; i++) L += Math.hypot(g[i * 2] - g[i * 2 - 2], g[i * 2 + 1] - g[i * 2 - 1]);
    const s0 = deg[a] > 2 ? 8 : 0, s1 = L - (deg[b] > 2 ? 8 : 0); let s = 0; const dash = 3, gap = 4.5;
    for (let i = 1; i < n; i++) {
      const ax = g[i * 2 - 2], az = g[i * 2 - 1], dx = g[i * 2] - ax, dz = g[i * 2 + 1] - az, l = Math.hypot(dx, dz); if (l < .1) continue; const fx = dx / l, fz = dz / l;
      if (one && ln > 1) for (let k = 1; k < ln; k++) { const o = -w / 2 + w * k / ln; for (let t = Math.ceil(s / (dash + gap)) * (dash + gap) - s; t < l; t += dash + gap) if (s + t > s0 + 2 && s + t < s1 - 2) quad(ax + fx * t - fz * o, az + fz * t + fx * o, fx, fz, dash, .12); }
      if (!one && c < 3) { const A = Math.max(s, s0) - s, B = Math.min(s + l, s1) - s; if (B > A) quad(ax + fx * (A + B) / 2, az + fz * (A + B) / 2, fx, fz, B - A, .12); }
      else if (!one) for (let t = Math.ceil(s / 9) * 9 - s; t < l; t += 9) if (s + t > s0 + 2 && s + t < s1 - 2) quad(ax + fx * t, az + fz * t, fx, fz, 3, .1);
      s += l;
    }
  }
  for (let i = 0; i < C.cross.length; i += 4) { const [x, z, y, w] = C.cross.slice(i, i + 4), fx = Math.sin(y), fz = Math.cos(y), n = Math.floor(w / 1); for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * 1; quad(x - fz * o, z + fx * o, fx, fz, 3.4, .5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide })); m.receiveShadow = true; m.userData.mod = 1; scene.add(m);
}
function rails(scene, C) {
  const p = new Prop(), items = [];
  for (const r of C.rails) for (let i = 2; i < r.length; i += 2) {
    const ax = r[i - 2], az = r[i - 1], dx = r[i] - ax, dz = r[i + 1] - az, l = Math.hypot(dx, dz), y = Math.atan2(dx, dz); if (l < .2) continue;
    for (const o of [-.72, .72]) p.box(.08, .16, l + .05, ax + dx / 2 - dz / l * o, .36, az + dz / 2 + dx / l * o, '#8d8278', y);
    for (let s = 0; s < l; s += .65) items.push({ x: ax + dx * s / l, z: az + dz * s / l, yaw: y });
  }
  if (!p.g.length) return; const m = new THREE.Mesh(p.build(), propMat); m.receiveShadow = true; scene.add(m);
  C.sleepers = new Field(scene, items, [{ r: 170, max: 3000, parts: [{ geo: new Prop().box(2.4, .16, .26, 0, .2, 0, '#8b8780').build(), mat: propMat }] }], { shadow: [false] });
}
