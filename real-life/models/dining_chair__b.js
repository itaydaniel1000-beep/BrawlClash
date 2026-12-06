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
    const nA = makeNoise(64, 11), nB = makeNoise(32, 23), nC = makeNoise(128, 5), nD = makeNoise(16, 77), nE = makeNoise(32, 91), nF = makeNoise(256, 13);
    const ctx = paintC.getContext('2d'), img = ctx.createImageData(PW, PH);
    const rctx = paintR.getContext('2d'), rim = rctx.createImageData(PW, PH);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const u = x / PW, v = y / PH;
      const wob = nD(u * 16, v * 4) * 6;
      const grain = nA(u * 64 + wob, v * 3) * 0.6 + nB(u * 32 + wob * 0.5, v * 2) * 0.4; // streaks along v
      const peel = nC(u * 128, v * 128 * (PW / PH) * 4);
      const mott = nD(u * 16, v * 16) * 0.6 + nB(u * 32, v * 32) * 0.4;
      // brush strokes: bristle ridges along the member, fading in and out along each stroke
      const sl = nE(u * 24, v * 1.5), br = nF(u * 256 + nD(u * 16, v * 8) * 3, v * 2.5);
      const brush = (br - 0.5) * (0.5 + sl);
      const sag = Math.max(0, nB(u * 32, v * 6) - 0.72) * 3; // paint runs / thick spots
      paintH[y * PW + x] = grain * 0.6 + peel * 0.3 + brush * 0.9 + sag * 0.4;
      const yel = nD(u * 16 + 3, v * 16 + 9);
      const k = 1 + (mott - 0.5) * 0.07 + (grain - 0.5) * 0.008 + brush * 0.01 - sag * 0.02;
      const i = (y * PW + x) * 4;
      img.data[i] = Math.min(255, 236 * k); img.data[i + 1] = Math.min(255, (219 - yel * 7) * k); img.data[i + 2] = Math.min(255, (176 - yel * 16) * k); img.data[i + 3] = 255;
      const r = 0.55 + (mott - 0.5) * 0.22 + (peel - 0.5) * 0.08 - brush * 0.18 - sag * 0.1 + (grain - 0.5) * 0.1; rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = r * 255; rim.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); rctx.putImageData(rim, 0, 0);
  }
  const paintMap = tex(paintC, true, 5, 1.25), paintRough = tex(paintR, false, 5, 1.25);
  const paintNormal = tex(normalFromHeight(paintH, PW, PH, 0.9), false, 5, 1.25);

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
      let r = 176, g = 127, bl = 76;
      const k = b[2] * (1 - late * 0.26 - (fibre - 0.5) * 0.12 - (fl - 0.5) * 0.08 - (patch - 0.5) * 0.08);
      r *= k * (1 + b[5]); g *= k; bl *= k * (1 - b[5]);
      // wear: lighter, duller at the front-edge centre where legs rub; slight grey grime near the front edge
      const dx = (u - 0.5) / 0.24, dy = (v - 0.03) / 0.13, wear = Math.max(0, 1 - (dx * dx + dy * dy));
      r += wear * 8; g += wear * 8; bl += wear * 9;
      const i = (y * WS + x) * 4; img.data[i] = Math.min(255, r); img.data[i + 1] = Math.min(255, g); img.data[i + 2] = Math.min(255, bl); img.data[i + 3] = 255;
      woodH[y * WS + x] = late * 0.5 + fibre * 0.35;
      const rough = 0.42 + wear * 0.25 + (fl - 0.5) * 0.06 + late * 0.05; rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = Math.min(255, rough * 255); rim.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = 'rgba(110,80,45,0.28)'; ctx.lineWidth = 1.0;
    for (const u of [0.22, 0.47, 0.74]) { ctx.beginPath(); ctx.moveTo(u * WS, 0); ctx.lineTo(u * WS + 1.5, WS); ctx.stroke(); }
    seed = 99; ctx.lineWidth = 0.6;
    for (let i = 0; i < 70; i++) {
      const x = (0.1 + rnd() * 0.8) * WS, y = (0.02 + rnd() * 0.8) * WS, a = (rnd() - 0.5) * 2.8, l = 8 + rnd() * 45;
      ctx.strokeStyle = `rgba(235,205,160,${0.06 + rnd() * 0.1})`; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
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
      const i = (y * FS + x) * 4; img.data[i] = 18 * k; img.data[i + 1] = 47 * k; img.data[i + 2] = 28 * k; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const fabMap = tex(fabC, true, 1, 1), fabNormal = tex(normalFromHeight(fabH, FS, FS, 1.4), false, 1, 1);

  // ---------------------------------------------------------------- materials
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(1.0, 0.99, 0.98).multiplyScalar(tone), map: paintMap, roughnessMap: paintRough, normalMap: paintNormal,
    normalScale: new THREE.Vector2(0.32, 0.32), roughness: 1.0, metalness: 0, vertexColors: true,
    specularIntensity: 0.4, clearcoat: 0.0,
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
  float wLow = 1.0 - smoothstep(0.02, 0.2, wP.y);
  float wFst = (1.0 - smoothstep(0.008, 0.02, abs(wP.y - ${FST_Y.toFixed(3)}))) * step(0.17, wP.z);
  float wZone = max(wLow, wFst) * 0.85 + 0.15;
  float wCn = wFbm(wP * 160.0);
  float wFoot = 1.0 - smoothstep(0.015, 0.05, wP.y);
  float wSeatF = (1.0 - smoothstep(0.0, 0.02, abs(wP.y - 0.42))) * step(0.2, wP.z);
  float wChipV = (wCn + 0.32) * wEdge * max(wFoot, wSeatF) * (1.0 - smoothstep(0.0012, 0.004, wdE)) + wFbm(wP * 23.0) * 0.0;
  float wChip = smoothstep(0.79, 0.81, wChipV);
  float wChipRim = smoothstep(0.75, 0.79, wChipV) - wChip;
  float wG = pow(wLow, 2.0) * (0.3 + 0.15 * wFbm(wP * vec3(6.0, 14.0, 6.0))) + (1.0 - smoothstep(0.0, 0.014, wP.y)) * 0.9 + wEdge * wLow * 0.35
           + wFst * smoothstep(0.2, 0.8, vObjN.y + vObjN.z * 0.6) * (0.12 + 0.1 * wFbm(wP * 8.0));
  diffuseColor.rgb *= 1.0 + (wFbm(wP * 5.0) - 0.47) * 0.09;
  // scuff marks: short grey streaks on the lower legs / stretchers
  float wSc = smoothstep(0.62, 0.75, wFbm(wP * vec3(260.0, 30.0, 260.0) + 11.0)) * wZone * (0.4 + 0.6 * wLow);
  diffuseColor.rgb *= 1.0 - 0.0 * wSc;
  // handling grime on edges (slightly greyer, warmer)
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.93, 0.91, 0.86), wEdgeW * (0.6 + 0.4 * wFbm(wP * 9.0)));
  diffuseColor.rgb *= 1.0 + (wFbm(wP * vec3(8.0, 2.0, 8.0) + 3.0) - 0.5) * 0.06;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.52, 0.47, 0.39), clamp(wG * 0.45, 0.0, 0.4));
  float wCrest = smoothstep(0.86, 0.885, wP.y);
  float wTop = wCrest * smoothstep(0.3, 0.9, vObjN.y);
  float wFp = smoothstep(0.58, 0.72, wFbm(wP * vec3(110.0, 110.0, 50.0) + 4.0)) * wCrest * (1.0 - smoothstep(0.03, 0.16, abs(wP.x)));
  diffuseColor.rgb *= (1.0 - 0.07 * wTop) * (1.0 - 0.045 * wFp) * (1.0 - 0.25 * wChipRim);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.74, 0.54) * (0.92 + 0.12 * wNoise(wP * 900.0)), wChip);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = clamp(roughnessFactor + wG * 0.1 + (wFbm(wP * 3.0 + 9.0) - 0.5) * 0.22 + (wFbm(wP * vec3(4.0, 40.0, 4.0)) - 0.5) * 0.12 - wEdge * 0.08 - wTop * 0.14 - wFp * 0.12, 0.2, 1.0);
  roughnessFactor = mix(roughnessFactor, 0.85, wChip);`);
  };
  const woodMat = new THREE.MeshPhysicalMaterial({
    map: woodMap, roughnessMap: woodRough, roughness: 1.0, normalMap: woodNormal, normalScale: new THREE.Vector2(0.3, 0.3),
    clearcoat: 0.4, clearcoatRoughness: 0.32, metalness: 0, vertexColors: true, specularIntensity: 0.6,
  });
  const fabMat = new THREE.MeshPhysicalMaterial({
    map: fabMap, normalMap: fabNormal, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.92, metalness: 0, vertexColors: true,
    sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.12, 0.17, 0.13),
  });
  const glideMat = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.7, metalness: 0 });

  // ---------------------------------------------------------------- loft (rounded-rect sweep)
  // ring: {c, hu, hv, r, k}; frames from the tangent + hint. Optional eased caps.
  function loft(rings, o = {}) {
    const S = o.seg ?? 3, colorFn = o.color || paintColor, uvs = o.uvScale ?? 1;
    if (!o.color && o.uOff == null) { o.uOff = rnd() * 4; o.vOff = rnd() * 3; }
    const tint = o.color ? 1 : 1 + (rnd() - 0.5) * 0.06; const tintB = o.color ? 1 : 1 + (rnd() - 0.5) * 0.06; // each painted part is a slightly different ivory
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
        const c = colorFn(p, n, R); col.push(c[0] * tint, c[1] * tint * (1 + (tintB - 1) * 0.3), c[2] * tint * tintB);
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
  const FST_Y = 0.19, SST_Y = 0.14;

  // Paint vertex colour: ambient occlusion under the seat / in joints, grime on the stretcher tops.
  function paintColor(p, n, R) {
    let r = 1, g = 1, b = 1; const k = R.k ?? 1;
    if (p.y > 0.3 && p.y < SEAT_BOT + 0.002) { // under the seat: inner faces of aprons / legs, downward faces
      const rl = Math.hypot(p.x, p.z) || 1, inward = -(n.x * p.x + n.z * p.z) / rl;
      const depth = Math.min(1, (p.y - 0.3) / (SEAT_BOT - 0.3));
      let ao = 0; if (inward > 0.15) ao += 0.22 * depth; if (n.y < -0.5) ao += 0.12;
      r -= ao; g -= ao * 1.04; b -= ao * 1.1;
    }
    if (R.side) { const ax = Math.abs(n.x); if (ax > 0.5) { const f = 1 - R.side * (ax - 0.5) * 2; r *= f; g *= f; b *= f * 0.98; } }
    if (R.grime) { const f = R.grime * (n.y > 0.3 ? 1 : n.z > 0.5 ? 0.6 : 0.25); r -= f * 0.12; g -= f * 0.15; b -= f * 0.21; }
    return [r * k, g * Math.pow(k, 1.15) * 0.996, b * Math.pow(k, 1.7) * 0.988];
  }
  const DARK = 0.56; // joint hairline darkening (paint pooled into the joint)
  function member(A, B, o) {
    const L = A.distanceTo(B), dir = B.clone().sub(A).normalize();
    const st = new Map(); const add = (d, k) => { d = Math.min(L, Math.max(0, d)); const key = d.toFixed(5); if (!st.has(key) || k < st.get(key)) st.set(key, k); };
    add(0, o.j0 != null ? DARK : 1); add(L, o.j1 != null ? DARK : 1);
    const ao = o.ao ?? 0.86;
    if (o.j0 != null) { add(o.j0, DARK); add(o.j0 + 0.0016, DARK + 0.12); add(o.j0 + 0.0045, ao); add(o.j0 + 0.025, 1); }
    if (o.j1 != null) { add(L - o.j1, DARK); add(L - o.j1 - 0.0016, DARK + 0.12); add(L - o.j1 - 0.0045, ao); add(L - o.j1 - 0.025, 1); }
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
  const TOP_S1 = 0.466, TOP_S0 = TOP_S1 - 0.078, MID_S1 = TOP_S0 - 0.128, MID_S0 = MID_S1 - 0.036;

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const flHalf = (y) => 0.0145 + 0.0055 * Math.min(1, y / 0.36) ** 0.8;
  const flC = (sx, y) => { const h = flHalf(y); return V(sx * (FL_OUT_X - h), y, FL_FRONT_Z - h); };
  const rlHalf = (y) => 0.0155 + 0.0045 * Math.min(1, y / 0.36) ** 0.8;
  const rlC = (sx, y) => { const h = rlHalf(y), f = Math.min(1, y / SEAT_BOT); return V(sx * (RL_OUT_X - h), y, RL_Z_FOOT + (RL_Z_SEAT - RL_Z_FOOT) * f); };

  const paint = [], fabric = []; let padBody = null, padMat = null;
  seed = 4242;

  for (const sx of [-1, 1]) {
    // front leg: square at the apron, tapering on the inner faces below
    const fr = [GL + 0.0045, 0.012, 0.03, 0.07, 0.12, 0.16, 0.2, 0.26, 0.32, 0.36, SEAT_BOT + 0.004].map((y) => ({ c: flC(sx, y), hu: flHalf(y), hv: flHalf(y), r: 0.0048, k: 1 }));
    paint.push(loft(fr, { hint: V(1, 0, 0), caps: [true, false], ease: 0.0045 }));
    // rear leg + back post, one piece, dogleg at the seat, curved rake above
    const rr = [GL + 0.0055, 0.012, 0.03, 0.07, 0.12, 0.16, 0.2, 0.26, 0.32, 0.36, 0.4, SEAT_BOT].map((y) => ({ c: rlC(sx, y), hu: rlHalf(y), hv: rlHalf(y), r: 0.0048, k: 1 }));
    rr.push({ c: P(sx * (RL_OUT_X - 0.0186), 0.004), hu: 0.0186, hv: 0.0189, r: 0.0048, k: 1 });
    for (let s = 0.03; s < TOP_S1 - 0.01; s += 0.045) rr.push({ c: P(sx * POST_X, s), hu: POST_W, hv: postD(s), r: 0.0046, k: 1 });
    rr.push({ c: P(sx * POST_X, TOP_S1 - 0.004), hu: POST_W, hv: postD(TOP_S1), r: 0.0046, k: 1 });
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
    const sec = { hu: 0.0125, hv: 0.0165, r: 0.0045, seg: 3 };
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
      hu: 0.0125, hv: (TOP_S1 - TOP_S0) / 2, hvAt: (f) => (TOP_S1 - TOP_S0) / 2 + 0.003 * Math.sin(Math.PI * f) - 0.003, r: 0.0105, hint: Nt, j0: POST_W, j1: POST_W, extra: ext, seg: 5, ao: 0.9,
      offAt: (f, d) => { const x = -POST_X + d; const q = Math.min(1, Math.abs(x) / XI); return Nt.clone().multiplyScalar(-sag * (1 - q * q)).add(Nt.clone().cross(V(1, 0, 0)).multiplyScalar(0.003 * Math.sin(Math.PI * f) - 0.003)); },
    }));
    const midC = (MID_S0 + MID_S1) / 2;
    paint.push(member(P(-POST_X, midC), P(POST_X, midC), { hu: 0.011, hv: (MID_S1 - MID_S0) / 2, r: 0.004, hint: Nb(midC), j0: POST_W, j1: POST_W }));
    // X: two chunky flat bars, half-lapped; bar 1 stands ~0.8 mm proud so the lap reads as a seam/step
    const e = 0.03, W = 0.0205, Nx = Nb((TOP_S0 + MID_S1) / 2);
    const bar = (x0, s0, x1, s1, ht, toff) => {
      const A = P(x0, s0, toff), B = P(x1, s1, toff), dir = B.clone().sub(A).normalize();
      const A2 = A.clone().addScaledVector(dir, -e), B2 = B.clone().addScaledVector(dir, e), L = A2.distanceTo(B2);
      const h = L / 2, lap = W / Math.sin(2 * Math.atan2(TOP_S0 - MID_S1, 2 * XI));
      return member(A2, B2, { hu: ht, hv: W, r: 0.003, hint: Nx, extra: [[0, DARK], [e - 0.004, DARK], [e + 0.006, 0.82], [e + 0.03, 1], [L - e - 0.03, 1], [L - e - 0.006, 0.82], [L - e + 0.004, DARK], [L, DARK], [h - lap - 0.01, 1], [h - lap, 1], [h + lap, 1], [h + lap + 0.01, 1]] });
    };
    paint.push(bar(-XI, TOP_S0, XI, MID_S1, 0.0098, 0));
    paint.push(bar(-XI, MID_S1, XI, TOP_S0, 0.0091, 0));
    // half-lap seam: hairlines where one bar's edges cross the other (front: bar 1 on top, back: bar 2 on top)
    {
      const mid = P(-XI, TOP_S0).add(P(XI, MID_S1)).multiplyScalar(0.5);
      const d1 = P(XI, MID_S1).sub(P(-XI, TOP_S0)).normalize(), d2 = P(XI, TOP_S0).sub(P(-XI, MID_S1)).normalize();
      const p1 = d1.clone().cross(Nx).normalize(), p2 = d2.clone().cross(Nx).normalize();
      const seam = (dA, pA, pB, depth) => {
        for (const sgn of [-1, 1]) {
          const pts = [];
          for (let t = -0.12; t <= 0.12; t += 0.0005) {
            const q = pA.clone().multiplyScalar(sgn * W).addScaledVector(dA, t);
            if (Math.abs(q.dot(pB)) <= W - 0.0005) pts.push(mid.clone().add(q).addScaledVector(Nx, depth));
          }
          if (pts.length < 2) continue;
          const a = pts[0], b = pts[pts.length - 1];
          paint.push(loft([a, a.clone().lerp(b, 0.5), b].map((c) => ({ c, hu: 0.0005, hv: 0.0006, r: 0.0003, k: 0.6 })), { hint: Nx, seg: 1 }));
        }
      };
      seam(d1, p1, p2, 0.0098 - 0.0003);
      seam(d1, p1, p2, -(0.0098 - 0.0003));
    }
    // lower slats, following the curve of the back, running into the seat
    const nS = 5, sw = 0.035, gap = (2 * XI - nS * sw) / (nS + 1);
    for (let i = 0; i < nS; i++) {
      const x = -XI + gap * (i + 1) + sw * i + sw / 2, rings = [];
      const ss = [-0.012, 0.0012, 0.0035, 0.012, 0.03, 0.06, 0.1, 0.14, MID_S0 - 0.03, MID_S0 - 0.012, MID_S0 - 0.0035, MID_S0 - 0.0012, MID_S0 + 0.01];
      const ks = [DARK, DARK, 0.8, 0.88, 0.96, 1, 1, 1, 1, 0.94, 0.86, DARK, DARK];
      ss.forEach((s, j) => rings.push({ c: P(x, s, -0.001), hu: 0.0078, hv: sw / 2, r: 0.003, k: ks[j], hint: Nb(s), side: 0.08 }));
      paint.push(loft(rings, {}));
    }
  }

  // ---------------------------------------------------------------- seat board (natural wood)
  let seatGeo;
  {
    const FZ = 0.231, BZ = -0.236, FX = 0.2235, BX = 0.2175, NX = 0.1815, NZ = -0.196, cr = 0.016;
    const sh = new THREE.Shape(); // shape (x, -z)
    sh.moveTo(-FX + cr, -FZ);
    const seg = (x0, y0, x1, y1, n) => { for (let i = 1; i <= n; i++) sh.lineTo(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); };
    seg(-FX + cr, -FZ, FX - cr, -FZ, 18); sh.quadraticCurveTo(FX, -FZ, FX - 0.0002, -FZ + cr);
    seg(FX - 0.0002, -FZ + cr, BX, -NZ, 16); sh.lineTo(NX, -NZ); sh.lineTo(NX, -BZ); sh.lineTo(-NX, -BZ); sh.lineTo(-NX, -NZ); sh.lineTo(-BX, -NZ);
    seg(-BX, -NZ, -FX + 0.0002, -FZ + cr, 16); sh.quadraticCurveTo(-FX, -FZ, -FX + cr, -FZ);
    const bev = 0.0062;
    seatGeo = new THREE.ExtrudeGeometry(sh, { depth: SEAT_T - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 4, curveSegments: 6 });
    seatGeo.rotateX(-Math.PI / 2); seatGeo.translate(0, SEAT_BOT + bev, 0);
    seatGeo.computeVertexNormals();
    { const pp = seatGeo.attributes.position, uu = seatGeo.attributes.uv, nn = seatGeo.attributes.normal; for (let i = 0; i < pp.count; i++) if (Math.abs(nn.getY(i)) < 0.95) uu.setXY(i, pp.getX(i) * 0.98 + 0.003, -pp.getZ(i) * 0.9 + 0.02); }
    // vertex AO: darker underside and lower edge
    const p = seatGeo.attributes.position, c = [];
    const nn = seatGeo.attributes.normal, ne = makeNoise(32, 515);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = nn.getY(i), nz = nn.getZ(i);
      let r = 1, g = 1, b = 1;
      if (y < SEAT_BOT + 0.0035 && ny < -0.5) { r = g = b = 0.55; }
      else if (ny < 0.95) {
        let k = 0.93 + (ne(x * 60, y * 400) - 0.5) * 0.1;
        if (Math.abs(nz) > 0.6) k *= 0.8 + (ne(x * 160, 7) - 0.5) * 0.16; // end grain at the front and back edges soaks up more lacquer
        const corner = Math.max(0, 1 - Math.min(Math.abs(Math.abs(x) - 0.2235), Math.abs(z - 0.231)) / 0.025);
        k *= 1 - 0.12 * corner * (Math.abs(x) > 0.18 && z > 0.18 ? 1 : 0);
        const fw = z > 0.2 ? Math.max(0, 1 - Math.abs(x) / 0.14) * smooth(SEAT_TOP - 0.012, SEAT_TOP - 0.002, y) : 0; // worn front edge
        r = k * (1 + 0.14 * fw); g = k * (1 + 0.15 * fw); b = k * (1 + 0.2 * fw);
        if (y < SEAT_BOT + 0.006) { r *= 0.85; g *= 0.85; b *= 0.85; }
      }
      c.push(r, g, b);
    }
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
    const H = 0.031, HE = 0.0125, HS = 0.0072;
    const droop = (x, z) => 0.005 * smooth(0.06, 0.226, z) + 0.0035 * smooth(0.13, 0.215, Math.abs(x)) * smooth(0.12, 0.226, z);
    // compression folds: radiating from the back corners (pulled by the ties) and the front corners
    const creases = [[0.172, -0.18, 0.1, -0.1, 0.0016], [0.17, -0.172, 0.13, -0.06, 0.0012], [-0.172, -0.18, -0.09, -0.11, 0.0017], [-0.168, -0.17, -0.14, -0.07, 0.0011],
      [0.2, 0.215, 0.09, 0.08, 0.0014], [-0.195, 0.21, -0.07, 0.09, 0.0013], [0.03, 0.22, 0.0, 0.12, 0.0008], [0.2, -0.05, 0.11, 0.0, 0.0008], [-0.205, 0.02, -0.12, 0.04, 0.0007]];
    const topY = (x, z, s) => {
      let y = HE + (H - HE) * Math.pow(Math.max(0, 1 - Math.pow(s, 2.2)), 0.42);
      y -= 0.0075 * Math.exp(-((x / 0.12) ** 2 + ((z - 0.03) / 0.11) ** 2)); // compressed where people sit
      y -= droop(x, z) * Math.max(0.35, s);
      const wr = nPad2(x * 30 + z * 12, z * 22 - x * 6);
      y += (Math.pow(Math.abs(wr - 0.5) * 2, 0.6) - 0.5) * 0.0012 * Math.sin(Math.PI * Math.min(1, s * 1.15));
      y += (nPad(x * 18, z * 18) - 0.5) * 0.0034 * s;
      for (const [x0, z0, x1, z1, dep] of creases) {
        const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / L2));
        const d = Math.hypot(x - x0 - dx * t, z - z0 - dz * t); y -= dep * Math.exp(-((d / 0.0055) ** 2)) * Math.pow(1 - t, 0.7) * 1.8 * Math.min(1, s * 1.5);
      }
      y -= 0.0008 * Math.exp(-(((s - 0.957) / 0.006) ** 2)); // top-stitch groove
      return y;
    };
    const ringsDef = [];
    for (const s of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.78, 0.85, 0.9, 0.93, 0.945, 0.957, 0.968, 0.98, 0.991, 1]) ringsDef.push(['top', s]);
    for (const [o, y] of [[0.0016, HE - 0.0018], [0.0028, HS + 0.0032], [0.0024, HS + 0.0009], [0.0024, HS - 0.0009], [0.0028, HS - 0.003], [0.0018, 0.0016], [0, 0.0002], [-0.002, 0]]) ringsDef.push(['side', o, y]);
    for (const s of [0.96, 0.75, 0.45, 0.15, 0]) ringsDef.push(['bot', s]);
    const pos = [], col = [], uv = [], idx = [];
    for (const rd of ringsDef) for (let j = 0; j < NP; j++) {
      const [ox, oz] = out[j], [nx, nz] = nrm[j];
      let x, y, z, k;
      if (rd[0] === 'top') {
        x = Cc[0] + (ox - Cc[0]) * rd[1]; z = Cc[1] + (oz - Cc[1]) * rd[1]; y = topY(x, z, rd[1]);
        k = 1.0 - 0.34 * Math.pow(rd[1], 4);
      } else if (rd[0] === 'side') {
        const dro = droop(ox, oz), w = (nPad(j * 0.37, 3.1) - 0.5) * 0.0012; x = ox + nx * (rd[1] + dro * 0.25 + w); z = oz + nz * (rd[1] + dro * 0.25 + w); y = rd[2] * (1 - dro * 18) + (rd[2] > 0.001 ? -dro * 0.25 : 0);
        k = 0.6 - (1 - rd[2] / HE) * 0.22;
      } else { x = Cc[0] + (ox - Cc[0]) * rd[1]; z = Cc[1] + (oz - Cc[1]) * rd[1]; y = 0; k = 0.5; }
      pos.push(x, y, z); col.push(k, k, k); uv.push((x + 0.24) / 0.48, 1 - (z + 0.24) / 0.48);
    }
    const R = ringsDef.length;
    for (let r = 0; r < R - 1; r++) for (let j = 0; j < NP; j++) {
      const a = r * NP + j, b = r * NP + (j + 1) % NP, c = (r + 1) * NP + (j + 1) % NP, d = (r + 1) * NP + j;
      idx.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    { const n = g.attributes.normal; let up = 0; for (let j = 0; j < NP; j++) up += n.getY(3 * NP + j); if (up < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); } }
    { const n = g.attributes.normal, c = g.attributes.color; for (let i = 0; i < c.count; i++) { const ny = Math.max(0, n.getY(i)); const f = 0.88 + 0.12 * Math.pow(ny, 4); c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f); } }

    // pad cover texture (planar over the pad): twill, sun-fading, a worn/pilled sitting patch, top-stitching
    {
      const N = 2048, pc = canvas(N, N), ctx = pc.getContext('2d'), img = ctx.createImageData(N, N);
      const f1 = makeNoise(8, 201), f2 = makeNoise(32, 203), f3 = makeNoise(128, 207), f4 = makeNoise(256, 211);
      for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
        const x = px / N * 0.48 - 0.24, z = py / N * 0.48 - 0.24;
        const tw = ((px + py) % 6) < 3 ? 1 : 0;
        const th = 0.5 + 0.25 * Math.sin((px % 3) / 3 * Math.PI * 2) + 0.25 * Math.sin((py % 3) / 3 * Math.PI * 2);
        const slub = f4(px / 8, py / 64) * 0.6 + f3(px / 16, py / 16) * 0.4;
        const h = tw * 0.6 + th * 0.3 + slub * 0.3;
        const fade = f1(px / 256, py / 256) * 0.6 + f2(px / 64, py / 64) * 0.4;
        const wear = Math.exp(-(((x) / 0.1) ** 2 + ((z - 0.04) / 0.095) ** 2)) * (0.75 + 0.5 * f2(px / 40 + 7, py / 40));
        const frontW = smooth(0.17, 0.215, z) * (0.6 + 0.4 * f3(px / 20, 3)) * 0.5;
        const pill = f4(px / 3, py / 3) > 0.72 ? (wear + frontW) * 0.5 : 0;
        const k = (0.88 + h * 0.14 + (slub - 0.5) * 0.12 + (fade - 0.5) * 0.12) * (1 + 0.14 * wear + 0.08 * frontW + pill * 0.2);
        const grey = Math.min(1, 0.35 * wear + 0.15 * frontW); // worn fibres lose dye toward grey-green
        let r = 14 * k, gg = 40 * k, b = 24 * k; const L = (r + gg + b) / 3;
        r += (L * 1.05 - r) * grey; gg += (L * 1.05 - gg) * grey; b += (L * 1.0 - b) * grey;
        const i = (py * N + px) * 4; img.data[i] = Math.min(255, r); img.data[i + 1] = Math.min(255, gg); img.data[i + 2] = Math.min(255, b); img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      const toPx = (x, z) => [(x + 0.24) / 0.48 * N, (z + 0.24) / 0.48 * N];
      const stitchPath = (inset) => { ctx.beginPath(); out.forEach(([ox, oz], j) => { const [nx, nz] = nrm[j], q = toPx(Cc[0] + (ox - Cc[0]) * 0.957, Cc[1] + (oz - Cc[1]) * 0.957); j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); };
      ctx.lineCap = 'round';
      stitchPath(); ctx.setLineDash([]); ctx.strokeStyle = 'rgba(8,16,11,0.45)'; ctx.lineWidth = 6; ctx.stroke();
      stitchPath(); ctx.setLineDash([8, 5]); ctx.strokeStyle = 'rgba(66,94,74,0.95)'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.setLineDash([]);
      const padMap = new THREE.CanvasTexture(pc); padMap.colorSpace = THREE.SRGBColorSpace; padMap.anisotropy = 8;
      const padNormal = fabNormal.clone(); padNormal.repeat.set(4.8, 4.8); padNormal.needsUpdate = true;
      padMat = new THREE.MeshPhysicalMaterial({
        map: padMap, normalMap: padNormal, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.9, metalness: 0, vertexColors: true,
        sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.1, 0.14, 0.11),
      });
    }
    // piping cord round the seam
    const pr = [];
    for (let j = 0; j <= NP; j++) {
      const [ox, oz] = out[j % NP], [nx, nz] = nrm[j % NP], dro = droop(ox, oz), o = 0.0052 + dro * 0.25 + (nPad((j % NP) * 0.37, 3.1) - 0.5) * 0.0012;
      pr.push({ c: V(ox + nx * o, HS * (1 - dro * 18) - dro * 0.25 + Math.sin(j * 1.9) * 0.0003, oz + nz * o), hu: 0.0029, hv: 0.0029, r: 0.0028, k: 0.95 + (j % 5) * 0.01, hint: V(0, 1, 0) });
    }
    const pip = loft(pr, { color: (pp, n, Rr) => { const v = Rr.k * (n.y > 0.5 ? 1.05 : n.y < -0.4 ? 0.75 : 1); return [v, v, v]; }, uvScale: 10, seg: 2 });
    const rot = 0.014;
    for (const q of [g, pip]) { q.rotateY(rot); q.translate(0.0012, SEAT_TOP + 0.0004, 0.002); }
    padBody = g; fabric.push(pip);

    // ties: band round each rear post just above the seat, strap from the pad corner, soft bow with drooping loops and hanging tails
    const fabColor = (pp, n, Rr) => { const v = (Rr.k ?? 1) * (n.y < -0.3 ? 0.88 : 1); return [v, v, v]; };
    const ribbon = (pts, w, k, hintFn, capEnd = true) => {
      const rings = pts.map((p, i) => ({ c: p, hu: 0.0008, hv: typeof w === 'function' ? w(i / (pts.length - 1)) : w / 2, r: 0.0007, k: k * (1 - 0.06 * i / pts.length), hint: hintFn(i / (pts.length - 1)) }));
      return loft(rings, { color: fabColor, uvScale: 10, seg: 1, caps: [false, capEnd], ease: 0.0006 });
    };
    for (const sx of [-1, 1]) {
      const s0 = 0.052, s1 = 0.061, sm = (s0 + s1) / 2, pd = postD(sm) + 0.0012, pw = POST_W + 0.0012;
      { // tape wrapped twice round the post, slightly spiralling and pulled tight (follows the post section)
        const Nm = Nb(sm), Ax = V(1, 0, 0), up = Nm.clone().cross(Ax).multiplyScalar(-1).normalize();
        const pts = [], hints = [], nT = 64, turns = 1.85;
        for (let i = 0; i <= nT; i++) {
          const th = Math.PI * 0.5 + sx * turns * Math.PI * 2 * i / nT, c = Math.cos(th), sn = Math.sin(th);
          const a = pw + 0.0009 + 0.0006 * i / nT, b = pd + 0.0009 + 0.0006 * i / nT;
          const ex = Math.sign(c) * Math.pow(Math.abs(c), 0.22), ez = Math.sign(sn) * Math.pow(Math.abs(sn), 0.22);
          const ctr = P(sx * POST_X, sm - 0.0035 + 0.0075 * i / nT + 0.0008 * Math.sin(th * 2.0));
          pts.push(ctr.clone().addScaledVector(Ax, a * ex).addScaledVector(Nm, b * ez));
          hints.push(Ax.clone().multiplyScalar(ex / a).addScaledVector(Nm, ez / b).normalize());
        }
        fabric.push(ribbon(pts, (f) => 0.0105 + 0.0008 * Math.sin(f * 9), 1.0, (f) => hints[Math.round(f * nT)], true));
      }
      // strap: pad back corner -> front-inner of the band, sagging slightly
      const a = V(sx * 0.181, SEAT_TOP + HE - 0.004, -0.19), b = P(sx * (POST_X - POST_W * 0.4), sm, pd + 0.0006);
      const strap = []; for (let i = 0; i <= 6; i++) { const f = i / 6; strap.push(a.clone().lerp(b, f).add(V(0, -0.004 * Math.sin(f * Math.PI), 0))); }
      fabric.push(loft(strap.map((c) => ({ c, hu: 0.0008, hv: 0.0048, r: 0.0007, k: 0.96 })), { hint: V(0, 1, 0), color: fabColor, uvScale: 10, seg: 1 }));
      // knot on the back-outer corner of the post (a small wrapped bundle)
      const knot = P(sx * (POST_X + POST_W * 0.3), sm - 0.001, -pd - 0.0028);
      fabric.push(loft([{ c: knot.clone().add(V(0, -0.0055, 0)), hu: 0.0042, hv: 0.0032, r: 0.0026, k: 0.9 }, { c: knot.clone().add(V(0, 0.0055, 0)), hu: 0.0045, hv: 0.0034, r: 0.0028, k: 0.95 }], { hint: V(1, 0, 0), color: fabColor, caps: [true, true], ease: 0.0024, uvScale: 10 }));
      for (const side of [-1, 1]) {
        // hanging tails: soft, slightly curling strips that fall against the post and leg
        const len = side > 0 ? 0.085 : 0.066, pts = [], n = 12;
        for (let i = 0; i <= n; i++) {
          const f = i / n, yy = knot.y - 0.003 - len * f;
          const sPost = yy - SEAT_TOP, zPost = (sPost > 0 ? zBack(sPost) : RL_Z_SEAT + (RL_Z_SEAT - RL_Z_FOOT) * sPost / SEAT_BOT) - pd - 0.0016;
          const swing = side * (0.0035 + 0.008 * Math.sin(f * 1.6)) + sx * 0.0015 * f;
          pts.push(V(knot.x + swing, yy, Math.min(knot.z - 0.0008 * f, zPost) - 0.0035 * Math.sin(f * Math.PI) * f));
        }
        fabric.push(ribbon(pts, (f) => 0.0092 - 0.0012 * f, 1.0, (f) => V(side * 0.75 * Math.sin(f * 2.6 + side), 0.25 * Math.cos(f * 3), 1).normalize()));
      }
    }
    for (const fg of fabric) {
      if (!fg.attributes.color) { const c = new Float32Array(fg.attributes.position.count * 3).fill(1); fg.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    }
  }

  // ---------------------------------------------------------------- assemble
  const group = new THREE.Group(); group.name = 'dining_chair';
  const frame = new THREE.Mesh(mergeGeometries(paint), paintMat); frame.name = 'frame_paint'; group.add(frame);
  const seat = new THREE.Mesh(seatGeo, woodMat); seat.name = 'seat_wood'; group.add(seat);
  if (fabric.length) {
    const fixed = fabric.map((g) => { const ng = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) ng.deleteAttribute(k); return ng; });
    const ties = new THREE.Mesh(mergeGeometries(fixed), fabMat); ties.name = 'pad_piping_ties'; group.add(ties);
    const pad = new THREE.Mesh(padBody, padMat); pad.name = 'seat_pad'; group.add(pad);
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
    for (const sx of [-1, 1]) { const f = flC(sx, 0), r = rlC(sx, 0); mk(0.08, 0.08, f.x, 0.0006, f.z, 0.92); mk(0.08, 0.08, r.x, 0.0006, r.z, 0.92); mk(0.035, 0.035, f.x, 0.0008, f.z, 0.9); mk(0.035, 0.035, r.x, 0.0008, r.z, 0.9); }
    mk(0.46, 0.52, 0, 0.0005, -0.02, 0.4);
    if (withPad) { // dark soft halo where the pad presses on the wood
      const pc = canvas(256, 256), p2 = pc.getContext('2d'); p2.fillStyle = '#000'; p2.fillRect(0, 0, 256, 256);
      p2.filter = 'blur(4px)'; p2.fillStyle = '#fff'; p2.beginPath(); p2.roundRect(12, 12, 232, 232, 18); p2.fill();
      mk(0.47, 0.47, 0.001, SEAT_TOP + 0.0003, 0.01, 0.55, new THREE.CanvasTexture(pc), 0x22160a);
    }
  }
  return group;
}
