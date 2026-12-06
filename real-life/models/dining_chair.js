// Cream painted cross-back ("X-back") farmhouse dining chair with a honey-lacquered
// solid wood seat and a dark-green tie-on seat pad. Units: metres, front faces +z.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE, opts = {}) {
  const withPad = opts.pad !== false;
  const tone = opts.tone ?? 1; // per-chair paint tone variation (about 0.97..1.03)
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---------------------------------------------------------------- utilities
  let seed = 1337;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function makeNoise(n, s) { // tiling value noise on an n x n lattice
    seed = s; const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd();
    return (x, y) => { // x, y in lattice units, wraps
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = (i, j) => g[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
      const p = a(xi, yi), q = a(xi + 1, yi), r = a(xi, yi + 1), t = a(xi + 1, yi + 1);
      return p + (q - p) * ux + (r - p) * uy + (p - q - r + t) * ux * uy;
    };
  }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, srgb, rx = 1, ry = 1) {
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function normalFromHeight(hf, w, h, strength) {
    const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const hx = hf[y * w + ((x + 1) % w)] - hf[y * w + ((x - 1 + w) % w)];
      const hy = hf[((y + 1) % h) * w + x] - hf[((y - 1 + h) % h) * w + x];
      let nx = -hx * strength, ny = hy * strength, nz = 1; const l = Math.hypot(nx, ny, nz);
      const i = (y * w + x) * 4; img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  }

  // ---------------------------------------------------------------- textures
  // Paint: opaque eggshell, faint grain telegraph along the member (canvas y = along length).
  const PW = 256, PH = 1024; // covers 0.2 m around x 0.8 m along
  const paintC = canvas(PW, PH), paintH = new Float32Array(PW * PH), paintR = canvas(PW, PH);
  {
    const nA = makeNoise(64, 11), nB = makeNoise(32, 23), nC = makeNoise(128, 5), nD = makeNoise(16, 77);
    const ctx = paintC.getContext('2d'), img = ctx.createImageData(PW, PH);
    const rctx = paintR.getContext('2d'), rim = rctx.createImageData(PW, PH);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const u = x / PW, v = y / PH;
      const wob = nD(u * 16, v * 4) * 6;
      const grain = nA(u * 64 + wob, v * 3) * 0.6 + nB(u * 32 + wob * 0.5, v * 2) * 0.4; // streaks along v
      const peel = nC(u * 128, v * 128 * (PW / PH) * 4);
      const mott = nD(u * 16, v * 16) * 0.6 + nB(u * 32, v * 32) * 0.4;
      paintH[y * PW + x] = grain * 0.9 + peel * 0.35;
      const k = 1 + (mott - 0.5) * 0.035 + (grain - 0.5) * 0.012;
      const i = (y * PW + x) * 4;
      img.data[i] = Math.min(255, 234 * k); img.data[i + 1] = Math.min(255, 222 * k); img.data[i + 2] = Math.min(255, 192 * k); img.data[i + 3] = 255;
      const r = 0.5 + (mott - 0.5) * 0.12 + (peel - 0.5) * 0.06; rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = r * 255; rim.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); rctx.putImageData(rim, 0, 0);
  }
  const paintMap = tex(paintC, true, 5, 1.25), paintRough = tex(paintR, false, 5, 1.25);
  const paintNormal = tex(normalFromHeight(paintH, PW, PH, 0.6), false, 5, 1.25);

  // Wood seat: clear-lacquered light oak/beech, pale and low contrast, grain front-to-back.
  const WS = 1024; // covers 0.48 m
  const woodC = canvas(WS, WS), woodH = new Float32Array(WS * WS), woodR = canvas(WS, WS);
  {
    const n1 = makeNoise(16, 3), n2 = makeNoise(64, 9), n3 = makeNoise(256, 31), n4 = makeNoise(8, 41), n5 = makeNoise(32, 57);
    const ctx = woodC.getContext('2d'), img = ctx.createImageData(WS, WS);
    const rctx = woodR.getContext('2d'), rim = rctx.createImageData(WS, WS);
    // glued-up panel: 4 boards of unequal width, each its own tone / ring spacing / figure
    const boards = [[0, 0.22, 1.0, 7.5, 0.0, 0.02], [0.22, 0.47, 0.965, 11, 3.1, -0.01], [0.47, 0.74, 1.025, 6, 6.7, 0.015], [0.74, 1.01, 0.985, 9.5, 9.3, 0]];
    for (let y = 0; y < WS; y++) for (let x = 0; x < WS; x++) {
      const u = x / WS, v = y / WS; // canvas y top = front of seat (flipY)
      const b = boards.find((q) => u >= q[0] && u < q[1]) || boards[0];
      const warp = n1(u * 16 + b[4], v * 2.2) * 2.2 + n4(u * 8 + b[4], v * 1.3) * 1.8 + n2(u * 64, v * 5) * 0.3 + n5(u * 8 + b[4] * 2, v * 3) * 1.2;
      const ph = u * b[3] + warp; const fr = ph - Math.floor(ph);
      const late = Math.pow(Math.max(0, Math.sin(fr * Math.PI)), 14) * (0.6 + 0.4 * n5(u * 32, v * 4)); // thin soft late-wood bands
      const fibre = n3(u * 256, v * 10), fl = n2(u * 64, v * 7), patch = n4(u * 8 + 3 + b[4], v * 4);
      let r = 203, g = 176, bl = 134;
      const k = b[2] * (1 - late * 0.075 - (fibre - 0.5) * 0.05 - (fl - 0.5) * 0.05 - (patch - 0.5) * 0.06);
      r *= k * (1 + b[5]); g *= k; bl *= k * (1 - b[5]);
      // wear: lighter, duller at the front-edge centre where legs rub; slight grey grime near the front edge
      const dx = (u - 0.5) / 0.24, dy = (v - 0.03) / 0.13, wear = Math.max(0, 1 - (dx * dx + dy * dy));
      r += wear * 14; g += wear * 13; bl += wear * 14;
      const i = (y * WS + x) * 4; img.data[i] = Math.min(255, r); img.data[i + 1] = Math.min(255, g); img.data[i + 2] = Math.min(255, bl); img.data[i + 3] = 255;
      woodH[y * WS + x] = late * 0.35 + fibre * 0.3;
      const rough = 0.42 + wear * 0.25 + (fl - 0.5) * 0.06 + late * 0.05; rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = Math.min(255, rough * 255); rim.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = 'rgba(110,80,45,0.28)'; ctx.lineWidth = 1.0;
    for (const u of [0.22, 0.47, 0.74]) { ctx.beginPath(); ctx.moveTo(u * WS, 0); ctx.lineTo(u * WS + 1.5, WS); ctx.stroke(); }
    seed = 99; ctx.lineWidth = 0.6;
    for (let i = 0; i < 70; i++) {
      const x = (0.1 + rnd() * 0.8) * WS, y = (0.02 + rnd() * 0.8) * WS, a = (rnd() - 0.5) * 2.8, l = 8 + rnd() * 45;
      ctx.strokeStyle = `rgba(240,225,195,${0.1 + rnd() * 0.16})`; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
    rctx.putImageData(rim, 0, 0);
  }
  const woodMap = tex(woodC, true), woodRough = tex(woodR, false), woodNormal = tex(normalFromHeight(woodH, WS, WS, 1.2), false);
  for (const t of [woodMap, woodRough, woodNormal]) { t.repeat.set(1 / 0.48, 1 / 0.48); t.offset.set(0.5, 0.5); }

  // Fabric: forest-green cotton twill.
  const FS = 512; // tile covers 0.1 m
  const fabC = canvas(FS, FS), fabH = new Float32Array(FS * FS);
  {
    const n1 = makeNoise(32, 13), n2 = makeNoise(128, 17), n3 = makeNoise(8, 19);
    const ctx = fabC.getContext('2d'), img = ctx.createImageData(FS, FS);
    for (let y = 0; y < FS; y++) for (let x = 0; x < FS; x++) {
      const tw = ((x + y) % 6) < 3 ? 1 : 0; // twill diagonal
      const th = 0.5 + 0.25 * Math.sin((x % 3) / 3 * Math.PI * 2) + 0.25 * Math.sin((y % 3) / 3 * Math.PI * 2);
      const slub = n2(x / 4, y / 32) * 0.6 + n1(x / 16, y / 16) * 0.4;
      const h = tw * 0.6 + th * 0.3 + slub * 0.3; fabH[y * FS + x] = h;
      const fade = n3(x / 64, y / 64);
      const k = 0.88 + h * 0.12 + (slub - 0.5) * 0.12 + (fade - 0.5) * 0.08;
      const i = (y * FS + x) * 4; img.data[i] = 35 * k; img.data[i + 1] = 61 * k; img.data[i + 2] = 46 * k; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const fabMap = tex(fabC, true, 1, 1), fabNormal = tex(normalFromHeight(fabH, FS, FS, 1.4), false, 1, 1);

  // ---------------------------------------------------------------- materials
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(1, 1, 1).multiplyScalar(tone), map: paintMap, roughnessMap: paintRough, normalMap: paintNormal,
    normalScale: new THREE.Vector2(0.2, 0.2), roughness: 1.0, metalness: 0, vertexColors: true,
    specularIntensity: 0.55, clearcoat: 0.1, clearcoatRoughness: 0.5,
  });
  // world-placed wear: grime on the feet, chips to bare wood on low edges, hand polish and smudges on the crest rail
  paintMat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec4 sec;\nvarying vec3 vObj; varying vec4 vSec; varying vec3 vObjN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vSec = sec; vObjN = normal;');
    sh.fragmentShader = `varying vec3 vObj; varying vec4 vSec; varying vec3 vObjN;
float wHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wNoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wHash(i), wHash(i + vec3(1,0,0)), f.x), mix(wHash(i + vec3(0,1,0)), wHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(wHash(i + vec3(0,0,1)), wHash(i + vec3(1,0,1)), f.x), mix(wHash(i + vec3(0,1,1)), wHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float wFbm(vec3 p){ return 0.5 * wNoise(p) + 0.25 * wNoise(p * 2.03 + 7.1) + 0.125 * wNoise(p * 4.01 + 3.3) + 0.0625 * wNoise(p * 8.1 + 1.7); }
` + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
  vec3 wP = vObj;
  float wdE = max(vSec.z - abs(vSec.x), vSec.w - abs(vSec.y));
  float wEdge = 1.0 - smoothstep(0.001, 0.0065, wdE);
  float wEdgeW = 1.0 - smoothstep(0.0, 0.011, wdE);
  float wLow = 1.0 - smoothstep(0.02, 0.16, wP.y);
  float wFst = (1.0 - smoothstep(0.008, 0.02, abs(wP.y - ${FST_Y.toFixed(3)}))) * step(0.17, wP.z);
  float wZone = max(wLow, wFst) * 0.85 + 0.15;
  float wCn = wFbm(wP * 160.0);
  float wChipV = wCn + 0.3 * wEdgeW * wZone - 0.08 * (1.0 - wZone);
  float wChip = smoothstep(0.85, 0.865, wChipV);
  float wChipRim = smoothstep(0.8, 0.85, wChipV) - wChip;
  float wG = pow(wLow, 1.3) * (0.55 + 0.8 * wFbm(wP * vec3(35.0, 90.0, 35.0))) + (1.0 - smoothstep(0.0, 0.014, wP.y)) * 0.9 + wEdge * wLow * 0.35
           + wFst * smoothstep(0.2, 0.8, vObjN.y + vObjN.z * 0.6) * (0.25 + 0.5 * wFbm(wP * 70.0));
  diffuseColor.rgb *= 1.0 + (wFbm(wP * 5.0) - 0.47) * 0.07;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.56, 0.51, 0.43), clamp(wG * 0.75, 0.0, 0.85));
  float wCrest = smoothstep(0.875, 0.9, wP.y);
  float wTop = wCrest * smoothstep(0.3, 0.9, vObjN.y);
  float wFp = smoothstep(0.58, 0.72, wFbm(wP * vec3(110.0, 110.0, 50.0) + 4.0)) * wCrest * (1.0 - smoothstep(0.03, 0.16, abs(wP.x)));
  diffuseColor.rgb *= (1.0 - 0.07 * wTop) * (1.0 - 0.045 * wFp) * (1.0 - 0.35 * wChipRim * wZone);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.47, 0.34, 0.18) * (0.8 + 0.4 * wNoise(wP * 900.0)) * (1.0 - 0.35 * wLow), wChip);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor + wG * 0.14 - wEdge * 0.06 - wTop * 0.14 - wFp * 0.12, 0.2, 1.0);
  roughnessFactor = mix(roughnessFactor, 0.85, wChip);`);
  };
  const woodMat = new THREE.MeshPhysicalMaterial({
    map: woodMap, roughnessMap: woodRough, roughness: 1.0, normalMap: woodNormal, normalScale: new THREE.Vector2(0.2, 0.2),
    clearcoat: 0.4, clearcoatRoughness: 0.4, metalness: 0, vertexColors: true,
  });
  const fabMat = new THREE.MeshPhysicalMaterial({
    map: fabMap, normalMap: fabNormal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.92, metalness: 0, vertexColors: true,
    sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(0.1, 0.15, 0.11),
  });
  const glideMat = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.7, metalness: 0 });

  // ---------------------------------------------------------------- loft (rounded-rect sweep)
  // ring: {c, hu, hv, r, k}; frames from the tangent + hint. Optional eased caps.
  function loft(rings, o = {}) {
    const S = o.seg ?? 3, colorFn = o.color || paintColor, uvs = o.uvScale ?? 1;
    const tint = o.color ? 1 : 1 + (rnd() - 0.5) * 0.028; // each painted part is a slightly different ivory
    for (let i = 0; i < rings.length; i++) {
      const a = rings[Math.max(0, i - 1)].c, b = rings[Math.min(rings.length - 1, i + 1)].c;
      const t = b.clone().sub(a).normalize(); const hint = rings[i].hint || o.hint || V(1, 0, 0);
      const u = hint.clone().sub(t.clone().multiplyScalar(t.dot(hint))).normalize();
      rings[i].t = t; rings[i].u = u; rings[i].v = t.clone().cross(u);
    }
    const vr = [];
    let len = 0;
    const pushRing = (R, off, shrink, ca, sa, len_) => vr.push({ ...R, c: R.c.clone().addScaledVector(R.t, off), hu: R.hu - shrink, hv: R.hv - shrink, r: Math.max(0.0004, R.r - shrink), nc: ca, ns: sa, len: len_, h0u: R.hu, h0v: R.hv });
    const caps = o.caps || [false, false];
    if (caps[0]) { const R = rings[0], e = Math.min(o.ease ?? R.r, R.hu * 0.9, R.hv * 0.9); for (const ph of [90, 60, 30]) { const p = ph * Math.PI / 180; pushRing(R, -e * Math.sin(p), e * (1 - Math.cos(p)), Math.cos(p), -Math.sin(p), -e * Math.sin(p)); } }
    for (let i = 0; i < rings.length; i++) { if (i) len += rings[i].c.distanceTo(rings[i - 1].c); pushRing(rings[i], 0, 0, 1, 0, len); }
    if (caps[1]) { const R = rings[rings.length - 1], e = Math.min(o.ease ?? R.r, R.hu * 0.9, R.hv * 0.9); for (const ph of [30, 60, 90]) { const p = ph * Math.PI / 180; pushRing(R, e * Math.sin(p), e * (1 - Math.cos(p)), Math.cos(p), Math.sin(p), len + e * Math.sin(p)); } }
    const pos = [], nor = [], uv = [], col = [], sec = [], idx = [];
    const quads = [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]];
    let M = 0;
    for (const R of vr) {
      const pts = [];
      for (const [su, sv, a0] of quads) for (let i = 0; i <= S; i++) { const a = (a0 + 90 * i / S) * Math.PI / 180; pts.push([su * (R.hu - R.r) + R.r * Math.cos(a), sv * (R.hv - R.r) + R.r * Math.sin(a), Math.cos(a), Math.sin(a)]); }
      pts.push(pts[0]); M = pts.length;
      let per = 0;
      for (let j = 0; j < pts.length; j++) {
        const [a, b, ca, sa] = pts[j]; if (j) per += Math.hypot(a - pts[j - 1][0], b - pts[j - 1][1]);
        const p = R.c.clone().addScaledVector(R.u, a).addScaledVector(R.v, b);
        const n = R.u.clone().multiplyScalar(ca * R.nc).addScaledVector(R.v, sa * R.nc).addScaledVector(R.t, R.ns).normalize();
        pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(per * uvs + (o.uOff || 0), R.len * uvs + (o.vOff || 0));
        const c = colorFn(p, n, R); col.push(c[0] * tint, c[1] * tint, c[2] * tint * (2 - tint) ** 0.5);
        // cross-section coords for edge detection in the shader; on caps the section shrinks -> treat as edge
        const capE = R.nc < 0.99 ? (R.h0u - R.hu) : 0;
        sec.push(a, b, R.hu - capE, R.hv - capE);
      }
    }
    for (let k = 0; k < vr.length - 1; k++) for (let j = 0; j < M - 1; j++) {
      const A = k * M + j, B = A + 1, C = B + M, D = A + M; idx.push(A, B, C, A, C, D);
    }
    const addCap = (ri, dir) => {
      const R = vr[ri], base = pos.length / 3, n = R.t.clone().multiplyScalar(dir);
      const cc = R.c; pos.push(cc.x, cc.y, cc.z); nor.push(n.x, n.y, n.z); uv.push(0, 0); const c0 = colorFn(cc, n, R); col.push(...c0); sec.push(0, 0, 0.01, 0.01);
      for (let j = 0; j < M; j++) { const s = (ri * M + j) * 3, s4 = (ri * M + j) * 4; pos.push(pos[s], pos[s + 1], pos[s + 2]); nor.push(n.x, n.y, n.z); uv.push(pos[s] * uvs * 3, pos[s + 2] * uvs * 3); col.push(col[s], col[s + 1], col[s + 2]); sec.push(sec[s4], sec[s4 + 1], sec[s4 + 2], sec[s4 + 3]); }
      for (let j = 0; j < M - 1; j++) dir < 0 ? idx.push(base, base + 2 + j, base + 1 + j) : idx.push(base, base + 1 + j, base + 2 + j);
    };
    if (caps[0]) addCap(0, -1); if (caps[1]) addCap(vr.length - 1, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('sec', new THREE.Float32BufferAttribute(sec, 4)); g.setIndex(idx);
    return g;
  }

  // ---------------------------------------------------------------- dimensions
  const SEAT_TOP = 0.45, SEAT_T = 0.021, SEAT_BOT = SEAT_TOP - SEAT_T;
  const AP_TOP = SEAT_BOT, AP_H = 0.065, AP_C = AP_TOP - AP_H / 2;
  const GL = 0.0025; // glide height
  const FL_OUT_X = 0.22, FL_FRONT_Z = 0.222;
  const RL_OUT_X = 0.2175, RL_Z_SEAT = -0.215, RL_Z_FOOT = -0.262;
  const FST_Y = 0.175, SST_Y = 0.13;

  // Paint vertex colour: ambient occlusion under the seat / in joints, grime on the stretcher tops.
  function paintColor(p, n, R) {
    let r = 1, g = 1, b = 1; const k = R.k ?? 1;
    if (p.y > 0.3 && p.y < SEAT_BOT + 0.002) { // under the seat: inner faces of aprons / legs, downward faces
      const rl = Math.hypot(p.x, p.z) || 1, inward = -(n.x * p.x + n.z * p.z) / rl;
      const depth = Math.min(1, (p.y - 0.3) / (SEAT_BOT - 0.3));
      let ao = 0; if (inward > 0.15) ao += 0.22 * depth; if (n.y < -0.5) ao += 0.12;
      r -= ao; g -= ao * 1.04; b -= ao * 1.1;
    }
    if (R.grime) { const f = R.grime * (n.y > 0.3 ? 1 : n.z > 0.5 ? 0.6 : 0.25); r -= f * 0.12; g -= f * 0.15; b -= f * 0.21; }
    return [r * k, g * k * 0.996, b * k * 0.988];
  }
  const DARK = 0.66; // joint hairline darkening (paint pooled into the joint)
  function member(A, B, o) {
    const L = A.distanceTo(B), dir = B.clone().sub(A).normalize();
    const st = new Map(); const add = (d, k) => { d = Math.min(L, Math.max(0, d)); const key = d.toFixed(5); if (!st.has(key) || k < st.get(key)) st.set(key, k); };
    add(0, o.j0 != null ? DARK : 1); add(L, o.j1 != null ? DARK : 1);
    const ao = o.ao ?? 0.86;
    if (o.j0 != null) { add(o.j0, DARK); add(o.j0 + 0.0022, ao); add(o.j0 + 0.02, 1); }
    if (o.j1 != null) { add(L - o.j1, DARK); add(L - o.j1 - 0.0022, ao); add(L - o.j1 - 0.02, 1); }
    for (const e of o.extra || []) add(e[0], e[1]);
    const ds = [...st.entries()].map(([d, k]) => [+d, k]).sort((a, b) => a[0] - b[0]);
    const rings = ds.map(([d, k]) => {
      const f = d / L, c = A.clone().addScaledVector(dir, d); if (o.offAt) c.add(o.offAt(f, d));
      return { c, hu: o.huAt ? o.huAt(f) : o.hu, hv: o.hvAt ? o.hvAt(f) : o.hv, r: o.r, k, grime: o.grime };
    });
    return loft(rings, { hint: o.hint, caps: o.caps, ease: o.ease, seg: o.seg });
  }

  // curved, raked back: s = height above the seat top; the posts lean back more toward the top
  const zBack = (s) => RL_Z_SEAT - (0.07 * s + 0.135 * s * s);
  const slope = (s) => 0.07 + 0.27 * s;
  const Nb = (s) => V(0, slope(s), 1).normalize(); // forward normal of the back at s
  const P = (x, s, t = 0) => V(x, SEAT_TOP + s, zBack(s)).addScaledVector(Nb(s), t);
  const POST_W = 0.0175, POST_X = RL_OUT_X - POST_W, XI = POST_X - POST_W;
  const postD = (s) => 0.019 - 0.0035 * Math.min(1, Math.max(0, s) / 0.5); // depth half, tapers toward the top
  const TOP_S1 = 0.505, TOP_S0 = TOP_S1 - 0.086, MID_S1 = TOP_S0 - 0.182, MID_S0 = MID_S1 - 0.042;

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const flHalf = (y) => 0.014 + 0.006 * Math.min(1, y / 0.36) ** 0.9;
  const flC = (sx, y) => { const h = flHalf(y); return V(sx * (FL_OUT_X - h), y, FL_FRONT_Z - h); };
  const rlHalf = (y) => 0.015 + 0.005 * Math.min(1, y / 0.36) ** 0.9;
  const rlC = (sx, y) => { const h = rlHalf(y), f = Math.min(1, y / SEAT_BOT); return V(sx * (RL_OUT_X - h), y, RL_Z_FOOT + (RL_Z_SEAT - RL_Z_FOOT) * f); };

  const paint = [], fabric = [];
  seed = 4242;

  for (const sx of [-1, 1]) {
    // front leg: square at the apron, tapering on the inner faces below
    const fr = [GL + 0.0045, 0.012, 0.03, 0.07, 0.12, 0.16, 0.2, 0.26, 0.32, 0.36, SEAT_BOT + 0.004].map((y) => ({ c: flC(sx, y), hu: flHalf(y), hv: flHalf(y), r: 0.0028, k: 1 }));
    paint.push(loft(fr, { hint: V(1, 0, 0), caps: [true, false], ease: 0.0045 }));
    // rear leg + back post, one piece, dogleg at the seat, curved rake above
    const rr = [GL + 0.0055, 0.012, 0.03, 0.07, 0.12, 0.16, 0.2, 0.26, 0.32, 0.36, 0.4, SEAT_BOT].map((y) => ({ c: rlC(sx, y), hu: rlHalf(y), hv: rlHalf(y), r: 0.0028, k: 1 }));
    rr.push({ c: P(sx * (RL_OUT_X - 0.0186), 0.004), hu: 0.0186, hv: 0.0189, r: 0.003, k: 1 });
    for (let s = 0.03; s < TOP_S1 - 0.01; s += 0.045) rr.push({ c: P(sx * POST_X, s), hu: POST_W, hv: postD(s), r: 0.003, k: 1 });
    rr.push({ c: P(sx * POST_X, TOP_S1 - 0.004), hu: POST_W, hv: postD(TOP_S1), r: 0.0032, k: 1 });
    paint.push(loft(rr, { hint: V(1, 0, 0), caps: [true, true], ease: 0.0055 }));
  }

  // aprons (all four sides, set 4 mm back from the leg faces)
  {
    const fh = flHalf(AP_C), rh = rlHalf(AP_C), fc = flC(1, AP_C), rc = rlC(1, AP_C);
    const zf = FL_FRONT_Z - 0.004 - 0.01;
    paint.push(member(V(-fc.x, AP_C, zf), V(fc.x, AP_C, zf), { hu: 0.01, hv: AP_H / 2, r: 0.0028, hint: V(0, 0, 1), j0: fh, j1: fh }));
    const zr = rc.z - rh + 0.004 + 0.01;
    paint.push(member(V(-rc.x, AP_C, zr), V(rc.x, AP_C, zr), { hu: 0.01, hv: AP_H / 2, r: 0.0028, hint: V(0, 0, 1), j0: rh, j1: rh }));
    for (const sx of [-1, 1]) {
      const A = V(sx * (FL_OUT_X - 0.014), AP_C, fc.z), B = V(sx * (RL_OUT_X - 0.014), AP_C, rc.z);
      paint.push(member(A, B, { hu: 0.01, hv: AP_H / 2, r: 0.0028, hint: V(1, 0, 0), j0: fh, j1: rh }));
    }
  }
  // stretchers: one low side stretcher each side, one front stretcher a little higher (slim, rounded rectangles)
  {
    const sec = { hu: 0.0095, hv: 0.0115, r: 0.0055, seg: 3 };
    for (const sx of [-1, 1]) {
      const y = SST_Y, a = flC(sx, y), b = rlC(sx, y);
      paint.push(member(a, b, { ...sec, hint: V(1, 0, 0), j0: flHalf(y), j1: rlHalf(y), grime: 0.15 }));
    }
    { const y = FST_Y, a = flC(-1, y), b = flC(1, y); paint.push(member(a.add(V(0, 0, 0.002)), b.add(V(0, 0, 0.002)), { ...sec, hint: V(0, 0, 1), j0: flHalf(y), j1: flHalf(y), grime: 0.5 })); }
  }

  // back: crest rail (curved in plan), mid rail, X-cross, slats -- all following the raked back
  {
    const sag = 0.015, topC = (TOP_S0 + TOP_S1) / 2, Nt = Nb(topC);
    const ext = []; for (let i = 1; i < 14; i++) ext.push([POST_W + (2 * XI) * i / 14, 1]);
    paint.push(member(P(-POST_X, topC), P(POST_X, topC), {
      hu: 0.0115, hv: (TOP_S1 - TOP_S0) / 2, r: 0.0065, hint: Nt, j0: POST_W, j1: POST_W, extra: ext, seg: 4, ao: 0.9,
      offAt: (f, d) => { const x = -POST_X + d; const q = Math.min(1, Math.abs(x) / XI); return Nt.clone().multiplyScalar(-sag * (1 - q * q)); },
    }));
    const midC = (MID_S0 + MID_S1) / 2;
    paint.push(member(P(-POST_X, midC), P(POST_X, midC), { hu: 0.011, hv: (MID_S1 - MID_S0) / 2, r: 0.004, hint: Nb(midC), j0: POST_W, j1: POST_W }));
    // X: two chunky flat bars, half-lapped; bar 1 stands ~0.8 mm proud so the lap reads as a seam/step
    const e = 0.03, W = 0.0215, Nx = Nb((TOP_S0 + MID_S1) / 2);
    const bar = (x0, s0, x1, s1, ht, toff) => {
      const A = P(x0, s0, toff), B = P(x1, s1, toff), dir = B.clone().sub(A).normalize();
      const A2 = A.clone().addScaledVector(dir, -e), B2 = B.clone().addScaledVector(dir, e), L = A2.distanceTo(B2);
      const h = L / 2, lap = W / Math.sin(2 * Math.atan2(TOP_S0 - MID_S1, 2 * XI));
      return member(A2, B2, { hu: ht, hv: W, r: 0.003, hint: Nx, extra: [[0, DARK], [e - 0.004, DARK], [e + 0.006, 0.82], [e + 0.03, 1], [L - e - 0.03, 1], [L - e - 0.006, 0.82], [L - e + 0.004, DARK], [L, DARK], [h - lap - 0.01, 1], [h - lap, toff > 0 ? 1 : 0.9], [h + lap, toff > 0 ? 1 : 0.9], [h + lap + 0.01, 1]] });
    };
    paint.push(bar(-XI, TOP_S0, XI, MID_S1, 0.0094, 0.0004));
    paint.push(bar(-XI, MID_S1, XI, TOP_S0, 0.0088, -0.0002));
    // lower slats, following the curve of the back, running into the seat
    const nS = 6, sw = 0.032, gap = (2 * XI - nS * sw) / (nS + 1);
    for (let i = 0; i < nS; i++) {
      const x = -XI + gap * (i + 1) + sw * i + sw / 2, rings = [];
      const ss = [-0.012, 0.0012, 0.0035, 0.012, 0.03, 0.06, 0.1, 0.14, MID_S0 - 0.03, MID_S0 - 0.012, MID_S0 - 0.0035, MID_S0 - 0.0012, MID_S0 + 0.01];
      const ks = [DARK, DARK, 0.8, 0.88, 0.96, 1, 1, 1, 1, 0.94, 0.86, DARK, DARK];
      ss.forEach((s, j) => rings.push({ c: P(x, s, -0.001), hu: 0.008, hv: sw / 2, r: 0.0026, k: ks[j], hint: Nb(s) }));
      paint.push(loft(rings, {}));
    }
  }

  // ---------------------------------------------------------------- seat board (natural wood)
  let seatGeo;
  {
    const FZ = 0.231, BZ = -0.236, FX = 0.2235, BX = 0.2175, NX = 0.1815, NZ = -0.196, cr = 0.016;
    const sh = new THREE.Shape(); // shape (x, -z)
    sh.moveTo(-FX + cr, -FZ);
    sh.lineTo(FX - cr, -FZ); sh.quadraticCurveTo(FX, -FZ, FX - 0.0002, -FZ + cr);
    sh.lineTo(BX, -NZ); sh.lineTo(NX, -NZ); sh.lineTo(NX, -BZ); sh.lineTo(-NX, -BZ); sh.lineTo(-NX, -NZ); sh.lineTo(-BX, -NZ);
    sh.lineTo(-FX + 0.0002, -FZ + cr); sh.quadraticCurveTo(-FX, -FZ, -FX + cr, -FZ);
    const bev = 0.0042;
    seatGeo = new THREE.ExtrudeGeometry(sh, { depth: SEAT_T - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.85, bevelSegments: 3, curveSegments: 6 });
    seatGeo.rotateX(-Math.PI / 2); seatGeo.translate(0, SEAT_BOT + bev, 0);
    seatGeo.computeVertexNormals();
    // vertex AO: darker underside and lower edge
    const p = seatGeo.attributes.position, c = [];
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = y < SEAT_BOT + 0.004 ? 0.55 : y < SEAT_TOP - 0.006 ? 0.86 : 1; c.push(k, k, k); }
    seatGeo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  }

  // ---------------------------------------------------------------- seat pad + ties
  if (withPad) {
    // outline (x, z): nearly the full seat, back corners notched around the posts
    const fillet = (verts, radii, nArc) => {
      const out = [];
      for (let i = 0; i < verts.length; i++) {
        const Pp = verts[i], A = verts[(i - 1 + verts.length) % verts.length], B = verts[(i + 1) % verts.length], r = radii[i];
        const u1 = [A[0] - Pp[0], A[1] - Pp[1]], u2 = [B[0] - Pp[0], B[1] - Pp[1]];
        const l1 = Math.hypot(...u1), l2 = Math.hypot(...u2); u1[0] /= l1; u1[1] /= l1; u2[0] /= l2; u2[1] /= l2;
        const th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2;
        const d = r / Math.tan(th), bis = [u1[0] + u2[0], u1[1] + u2[1]], bl = Math.hypot(...bis);
        const C = [Pp[0] + bis[0] / bl * r / Math.sin(th), Pp[1] + bis[1] / bl * r / Math.sin(th)];
        const T1 = [Pp[0] + u1[0] * d, Pp[1] + u1[1] * d], T2 = [Pp[0] + u2[0] * d, Pp[1] + u2[1] * d];
        let a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]), a2 = Math.atan2(T2[1] - C[1], T2[0] - C[0]), da = a2 - a1;
        while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        for (let k = 0; k <= nArc; k++) { const a = a1 + da * k / nArc; out.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]); }
      }
      return out;
    };
    const PX = 0.212, PZF = 0.224, PZB = -0.204, NXp = 0.178, NZp = -0.188;
    const poly = [[PX, PZF], [-PX, PZF], [-PX, NZp], [-NXp, NZp], [-NXp, PZB], [NXp, PZB], [NXp, NZp], [PX, NZp]];
    const dense = fillet(poly, [0.032, 0.032, 0.006, 0.004, 0.012, 0.012, 0.004, 0.006], 6);
    // resample by arc length
    const NP = 128, cum = [0];
    for (let i = 1; i <= dense.length; i++) { const a = dense[i - 1], b = dense[i % dense.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const per = cum[cum.length - 1], out = [];
    for (let j = 0, q = 0; j < NP; j++) {
      const L = per * j / NP; while (cum[q + 1] < L) q++;
      const a = dense[q], b = dense[(q + 1) % dense.length], f = (L - cum[q]) / (cum[q + 1] - cum[q]);
      out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    }
    const Cc = [0, 0.01];
    const nrm = out.map((p, j) => { const a = out[(j - 1 + NP) % NP], b = out[(j + 1) % NP]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz); nx /= l; nz /= l; if (nx * (p[0] - Cc[0]) + nz * (p[1] - Cc[1]) < 0) { nx = -nx; nz = -nz; } return [nx, nz]; });
    const nPad = makeNoise(16, 71), nPad2 = makeNoise(32, 83);
    const H = 0.026, HE = 0.0148, HS = 0.0085;
    const droop = (x, z) => 0.0055 * smooth(0.06, 0.226, z) + 0.004 * smooth(0.13, 0.215, Math.abs(x)) * smooth(0.12, 0.226, z);
    const creases = [[0.2, 0.215, 0.07, 0.07, 0.0016], [-0.195, 0.21, -0.06, 0.08, 0.0014], [0.03, 0.22, 0.0, 0.11, 0.0009], [0.2, -0.05, 0.1, 0.0, 0.0008]];
    const topY = (x, z, s) => {
      let y = HE + (H - HE) * Math.pow(1 - Math.pow(s, 2.4), 0.75);
      y -= 0.0055 * Math.exp(-((x / 0.11) ** 2 + ((z - 0.03) / 0.1) ** 2)); // compressed where people sit
      y -= droop(x, z) * Math.max(0.35, s);
      const wr = nPad2(x * 30 + z * 12, z * 22 - x * 6); // soft irregular wrinkles, strongest around the sitting dip
      y += (Math.pow(Math.abs(wr - 0.5) * 2, 0.6) - 0.5) * 0.0011 * Math.sin(Math.PI * Math.min(1, s * 1.15));
      y += (nPad(x * 18, z * 18) - 0.5) * 0.0022 * s;
      for (const [x0, z0, x1, z1, dep] of creases) { // compression folds running in from the corners
        const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2));
        const d = Math.hypot(x - x0 - dx * t, z - z0 - dz * t); y -= dep * Math.exp(-((d / 0.007) ** 2)) * Math.sin(Math.PI * t) * Math.min(1, s * 1.5);
      }
      return y;
    };
    // ring list: [kind, s or outward offset, y]
    const ringsDef = [];
    for (const s of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.68, 0.76, 0.83, 0.89, 0.935, 0.97, 1]) ringsDef.push(['top', s]);
    for (const [o, y] of [[0.0022, HE - 0.0028], [0.0034, HS + 0.002], [0.0036, HS], [0.003, 0.0055], [0.0015, 0.0018], [-0.0015, 0]]) ringsDef.push(['side', o, y]);
    for (const s of [0.96, 0.75, 0.45, 0.15, 0]) ringsDef.push(['bot', s]);
    const pos = [], col = [], uv = [], idx = [];
    for (const rd of ringsDef) for (let j = 0; j < NP; j++) {
      const [ox, oz] = out[j], [nx, nz] = nrm[j];
      let x, y, z, k;
      if (rd[0] === 'top') {
        x = Cc[0] + (ox - Cc[0]) * rd[1]; z = Cc[1] + (oz - Cc[1]) * rd[1]; y = topY(x, z, rd[1]);
        k = 1.05 - 0.15 * Math.pow(rd[1], 3) + (nPad2(x * 7 + 5, z * 7) - 0.5) * 0.17 + (nPad(x * 30, z * 30) - 0.5) * 0.05 - 0.06 * Math.exp(-((x / 0.1) ** 2 + ((z - 0.03) / 0.09) ** 2)); // sun-faded blotches, darker near the edge and in the sitting dip
      } else if (rd[0] === 'side') {
        const dro = droop(ox, oz); x = ox + nx * (rd[1] + dro * 0.25); z = oz + nz * (rd[1] + dro * 0.25); y = rd[2] * (1 - dro * 18) + (rd[2] > 0.001 ? -dro * 0.25 : 0);
        k = 0.82 - (1 - rd[2] / HE) * 0.25;
      } else { x = Cc[0] + (ox - Cc[0]) * rd[1]; z = Cc[1] + (oz - Cc[1]) * rd[1]; y = 0; k = 0.45; }
      pos.push(x, y, z); col.push(k, k * 1.01, k * 0.99); uv.push(x * 10, z * 10);
    }
    const R = ringsDef.length;
    for (let r = 0; r < R - 1; r++) for (let j = 0; j < NP; j++) {
      const a = r * NP + j, b = r * NP + (j + 1) % NP, c = (r + 1) * NP + (j + 1) % NP, d = (r + 1) * NP + j;
      idx.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    // fix winding so normals face outward (top face must point up)
    { const n = g.attributes.normal; let up = 0; for (let j = 0; j < NP; j++) up += n.getY(3 * NP + j); if (up < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); } }
    // piping cord round the seam
    const pr = [];
    for (let j = 0; j <= NP; j++) {
      const [ox, oz] = out[j % NP], [nx, nz] = nrm[j % NP], dro = droop(ox, oz), o = 0.0052 + dro * 0.25;
      pr.push({ c: V(ox + nx * o, HS * (1 - dro * 18) - dro * 0.25 + Math.sin(j * 1.9) * 0.0004, oz + nz * o), hu: 0.0026, hv: 0.0026, r: 0.0025, k: 0.78 + (j % 5) * 0.012, hint: V(0, 1, 0) });
    }
    const pip = loft(pr, { color: (pp, n, Rr) => { const v = Rr.k * (n.y > 0.5 ? 1.08 : n.y < -0.4 ? 0.7 : 1); return [v, v, v]; }, uvScale: 10, seg: 2 });
    const rot = 0.014;
    for (const q of [g, pip]) { q.rotateY(rot); q.translate(0.0012, SEAT_TOP + 0.0004, 0.002); fabric.push(q); }

    // ties: a band wrapping each rear post a little above the seat, a strap from the pad corner, bow + hanging tails behind
    const fabColor = (pp, n, Rr) => { const v = (Rr.k ?? 1) * (n.y < -0.3 ? 0.8 : 1); return [v, v, v]; };
    const ribbon = (pts, w, k, tw = 0) => {
      const rings = pts.map((p, i) => ({ c: p, hu: 0.0011, hv: w / 2, r: 0.001, k: k * (1 - 0.1 * i / pts.length), hint: V(Math.sin(tw * i / pts.length), 0, Math.cos(tw * i / pts.length)) }));
      return loft(rings, { color: fabColor, uvScale: 10, seg: 1, caps: [false, true], ease: 0.0008 });
    };
    for (const sx of [-1, 1]) {
      const s0 = 0.052, s1 = 0.068, sm = (s0 + s1) / 2, pd = postD(sm) + 0.0018, pw = POST_W + 0.0018;
      fabric.push(loft([{ c: P(sx * POST_X, s0), hu: pw, hv: pd, r: 0.004, k: 0.86 }, { c: P(sx * POST_X, sm), hu: pw + 0.0004, hv: pd + 0.0004, r: 0.0042, k: 0.92 }, { c: P(sx * POST_X, s1), hu: pw, hv: pd, r: 0.004, k: 0.9 }], { hint: V(1, 0, 0), color: fabColor, uvScale: 10, caps: [true, true], ease: 0.0012 }));
      // strap: pad back corner -> front-inner of the band, sagging slightly
      const a = V(sx * 0.181, SEAT_TOP + HE - 0.004, -0.19), b = P(sx * (POST_X - POST_W * 0.4), sm, pd + 0.0008);
      const strap = []; for (let i = 0; i <= 6; i++) { const f = i / 6; strap.push(a.clone().lerp(b, f).add(V(0, -0.004 * Math.sin(f * Math.PI), 0))); }
      fabric.push(loft(strap.map((c) => ({ c, hu: 0.0011, hv: 0.0072, r: 0.001, k: 0.92 })), { hint: V(0, 1, 0), color: fabColor, uvScale: 10, seg: 1 }));
      // knot on the back-outer corner of the post
      const knot = P(sx * (POST_X + POST_W * 0.35), sm, -pd - 0.0035);
      fabric.push(loft([{ c: knot.clone().add(V(0, -0.008, 0)), hu: 0.0065, hv: 0.005, r: 0.0035, k: 0.8 }, { c: knot.clone().add(V(0, 0.008, 0)), hu: 0.0065, hv: 0.005, r: 0.0035, k: 0.82 }], { hint: V(1, 0, 0), color: fabColor, caps: [true, true], ease: 0.003, uvScale: 10 }));
      for (const side of [-1, 1]) {
        // bow loop: a flat ribbon teardrop, drooping outward
        const lp = [];
        for (let i = 0; i <= 18; i++) {
          const a = i / 18 * Math.PI * 2, L = side > 0 ? 0.0135 : 0.012;
          lp.push(knot.clone().add(V(side * L * 0.62 * (1 - Math.cos(a)), 0.0072 * Math.sin(a) - 0.004 * (1 - Math.cos(a)) + 0.002, -L * 0.55 * (1 - Math.cos(a)) - 0.0012 * Math.sin(a * 2))));
        }
        fabric.push(loft(lp.map((c, i) => ({ c, hu: 0.0011, hv: 0.0068 - 0.0012 * Math.sin(i / 18 * Math.PI), r: 0.001, k: 0.92 - 0.08 * Math.sin(i / 18 * Math.PI), hint: V(0, 0, 1) })), { color: fabColor, uvScale: 10, seg: 1 }));
        // hanging tails under gravity, hugging the post back, then falling free past the seat line
        const len = side > 0 ? 0.088 : 0.068, pts = [], n = 9;
        for (let i = 0; i <= n; i++) {
          const f = i / n, dy = -len * f;
          const yy = knot.y - 0.004 + dy;
          const sPost = yy - SEAT_TOP, zPost = (sPost > 0 ? zBack(sPost) : RL_Z_SEAT + (RL_Z_SEAT - RL_Z_FOOT) * sPost / SEAT_BOT) - pd - 0.0018;
          pts.push(V(knot.x + side * (0.004 + 0.012 * f) + sx * 0.002 * f, yy, Math.min(knot.z, zPost) - 0.006 * f * f));
        }
        fabric.push(ribbon(pts, 0.0145, 1.0, side * 0.5));
      }
    }
    for (const fg of fabric) {
      if (!fg.attributes.color) { const c = new Float32Array(fg.attributes.position.count * 3).fill(1); fg.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
      if (fg.attributes.uv && fg.parameters && fg.parameters.radius) { const u = fg.attributes.uv; for (let j = 0; j < u.count; j++) u.setXY(j, u.getX(j) * 0.8, u.getY(j) * 0.15); }
    }
  }

  // ---------------------------------------------------------------- assemble
  const group = new THREE.Group(); group.name = 'dining_chair';
  const frame = new THREE.Mesh(mergeGeometries(paint), paintMat); frame.name = 'frame_paint'; group.add(frame);
  const seat = new THREE.Mesh(seatGeo, woodMat); seat.name = 'seat_wood'; group.add(seat);
  if (fabric.length) {
    const fixed = fabric.map((g) => { const ng = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) ng.deleteAttribute(k); return ng; });
    const pad = new THREE.Mesh(mergeGeometries(fixed), fabMat); pad.name = 'seat_pad'; group.add(pad);
  }
  // glides under the feet
  {
    const gg = [];
    for (const sx of [-1, 1]) for (const c of [flC(sx, 0), rlC(sx, 0)]) { const q = new THREE.CylinderGeometry(0.0115, 0.012, GL, 12); q.translate(c.x, GL / 2, c.z); gg.push(q); }
    const gl = new THREE.Mesh(mergeGeometries(gg), glideMat); gl.name = 'glides'; group.add(gl);
  }

  // soft contact shadows (ambient occlusion where the feet meet the floor, and where the pad sits on the seat)
  {
    const sc = canvas(128, 128), ctx = sc.getContext('2d');
    const gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, '#999'); gr.addColorStop(1, '#000');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128);
    const aTex = new THREE.CanvasTexture(sc);
    const kc = canvas(4, 4); const kctx = kc.getContext('2d'); kctx.fillStyle = '#000'; kctx.fillRect(0, 0, 4, 4);
    const noShadow = new THREE.MeshDepthMaterial({ alphaMap: new THREE.CanvasTexture(kc), alphaTest: 0.5 });
    const mk = (w, d, x, y, z, op, map = aTex, color = 0x1a140c) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color, alphaMap: map, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.customDepthMaterial = noShadow; m.castShadow = false; m.renderOrder = 1; group.add(m); return m;
    };
    for (const sx of [-1, 1]) { const f = flC(sx, 0), r = rlC(sx, 0); mk(0.06, 0.06, f.x, 0.0006, f.z, 0.6); mk(0.06, 0.06, r.x, 0.0006, r.z, 0.6); }
    mk(0.46, 0.5, 0, 0.0005, -0.015, 0.18);
    if (withPad) { // dark soft halo where the pad presses on the wood
      const pc = canvas(256, 256), p2 = pc.getContext('2d'); p2.fillStyle = '#000'; p2.fillRect(0, 0, 256, 256);
      p2.filter = 'blur(4px)'; p2.fillStyle = '#fff'; p2.beginPath(); p2.roundRect(12, 12, 232, 232, 18); p2.fill();
      mk(0.47, 0.47, 0.001, SEAT_TOP + 0.0003, 0.01, 0.55, new THREE.CanvasTexture(pc), 0x22160a);
    }
  }
  return group;
}
