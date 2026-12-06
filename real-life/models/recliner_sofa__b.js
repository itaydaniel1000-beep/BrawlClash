// Three-seat grey-brown microfibre power-recliner sofa (procedural, metres, front = +z).
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';

export function build(THREE) {
  const group = new THREE.Group();
  const V3 = THREE.Vector3;

  // ------------------------------------------------------------------ noise
  function hash3(x, y, z) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
  }
  const fade = (t) => t * t * (3 - 2 * t);
  function vnoise(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
    const l = (a, b, t) => a + (b - a) * t;
    const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
    return l(l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
      l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf), zf);
  }
  function fbm(x, y, z, o = 3) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f, z * f); n += a; a *= 0.5; f *= 2.03; } return s / n; }
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  // ------------------------------------------------------------------ geometry helpers
  function smoothNormals(geo) {
    geo.computeVertexNormals();
    const p = geo.attributes.position.array, n = geo.attributes.normal.array, map = new Map();
    const key = (i) => `${Math.round(p[i] * 2e4)},${Math.round(p[i + 1] * 2e4)},${Math.round(p[i + 2] * 2e4)}`;
    for (let i = 0; i < p.length; i += 3) { const k = key(i); let a = map.get(k); if (!a) { a = [0, 0, 0]; map.set(k, a); } a[0] += n[i]; a[1] += n[i + 1]; a[2] += n[i + 2]; }
    for (let i = 0; i < p.length; i += 3) { const a = map.get(key(i)); const l = Math.hypot(a[0], a[1], a[2]) || 1; n[i] = a[0] / l; n[i + 1] = a[1] / l; n[i + 2] = a[2] / l; }
    geo.attributes.normal.needsUpdate = true; return geo;
  }
  function axisSamples(lo, hi, rlo, rhi, step, ne) {
    const out = [], a = lo + rlo, b = hi - rhi;
    if (rlo > 1e-5) for (let i = ne; i > 0; i--) out.push(a - rlo * Math.tan(i / ne * Math.PI / 4));
    const n = Math.max(1, Math.ceil((b - a) / step));
    for (let i = 0; i <= n; i++) out.push(a + (b - a) * i / n);
    if (rhi > 1e-5) for (let i = 1; i <= ne; i++) out.push(b + rhi * Math.tan(i / ne * Math.PI / 4));
    return out;
  }
  // Rounded, tessellated box (per-side radii) with a deformation callback; optional world matrix.
  function softBox(o) {
    const lo = o.lo, hi = o.hi, rr = o.r;
    const rl = [], rh = [];
    ['x', 'y', 'z'].forEach((ax, c) => { const v = typeof rr === 'number' ? rr : rr[ax]; if (typeof v === 'number') { rl[c] = v; rh[c] = v; } else { rl[c] = v[0]; rh[c] = v[1]; } });
    const step = o.step || 0.03, ne = o.ne || 5;
    const S = [0, 1, 2].map((c) => axisSamples(lo[c], hi[c], rl[c], rh[c], Array.isArray(step) ? step[c] : step, ne));
    const pos = [], uv = [], idx = [];
    const skip = o.skip || [];
    for (let k = 0; k < 3; k++) for (let side = 0; side < 2; side++) {
      if (skip.includes('xyz'[k] + (side ? '+' : '-'))) continue;
      const i = (k + 1) % 3, j = (k + 2) % 3, Si = S[i], Sj = S[j], v = side ? hi[k] : lo[k], base = pos.length / 3, nI = Si.length;
      for (let b = 0; b < Sj.length; b++) for (let a = 0; a < nI; a++) { const p = [0, 0, 0]; p[k] = v; p[i] = Si[a]; p[j] = Sj[b]; pos.push(p[0], p[1], p[2]); uv.push(Si[a], Sj[b]); }
      for (let b = 0; b < Sj.length - 1; b++) for (let a = 0; a < nI - 1; a++) {
        const A = base + b * nI + a, B = A + 1, C = A + nI + 1, D = A + nI;
        if (side) idx.push(A, B, C, A, C, D); else idx.push(A, C, B, A, D, C);
      }
    }
    const mid = [0, 1, 2].map((c) => (lo[c] + hi[c]) / 2), half = [0, 1, 2].map((c) => (hi[c] - lo[c]) / 2);
    const P = new V3(), N = new V3(), U = [0, 0, 0];
    for (let t = 0; t < pos.length; t += 3) {
      const p = [pos[t], pos[t + 1], pos[t + 2]], q = [], nn = [];
      for (let c = 0; c < 3; c++) {
        const a = lo[c] + rl[c], b = hi[c] - rh[c];
        q[c] = clamp(p[c], a, b); const d = p[c] - q[c]; const r = d < 0 ? rl[c] : rh[c];
        nn[c] = r > 1e-6 ? d / r : 0;
      }
      const L = Math.hypot(nn[0], nn[1], nn[2]);
      const nrm = [0, 0, 0];
      if (L > 1e-9) for (let c = 0; c < 3; c++) { const d = p[c] - q[c]; const r = d < 0 ? rl[c] : rh[c]; p[c] = q[c] + nn[c] / L * r; nrm[c] = r > 1e-6 ? nn[c] / L / r : 0; }
      P.set(p[0], p[1], p[2]); N.set(nrm[0], nrm[1], nrm[2]).normalize();
      for (let c = 0; c < 3; c++) U[c] = (p[c] - mid[c]) / half[c];
      if (o.uvFn) { const w = o.uvFn(P, N, U); uv[t / 3 * 2] = w[0]; uv[t / 3 * 2 + 1] = w[1]; }
      if (o.deform) o.deform(P, N, U);
      pos[t] = P.x; pos[t + 1] = P.y; pos[t + 2] = P.z;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    if (o.matrix) g.applyMatrix4(o.matrix);
    return smoothNormals(g);
  }

  // ------------------------------------------------------------------ textures
  // Micro-suede: very fine low-contrast nap + faint grid, soft brushed directionality (no long wrinkle streaks).
  function makeFabricMaps(N = 512, opt = {}) {
    const h = new Float32Array(N * N), w = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) w[i] = Math.random();
    const at = (a, x, y) => a[((y + N) % N) * N + ((x + N) % N)];
    const cell = opt.cell || 2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      // short directional blur = brushed nap
      const f = (at(w, x, y) * 2 + at(w, x + 1, y + 1) + at(w, x - 1, y - 1) + at(w, x + 2, y + 2) * 0.6 + at(w, x, y + 1) * 0.5) / 5.1;
      const gx = (x % cell) === 0 ? 1 : 0, gy = (y % cell) === 0 ? 1 : 0;
      h[y * N + x] = f * 0.7 - (gx + gy) * (opt.grid || 0.04);
    }
    // soft tileable pile blotches
    const tn = (u, v, oct) => {
      const p = vnoise(u, v, oct) * (1 - u / 8) + vnoise(u - 8, v, oct) * (u / 8);
      return p * (1 - v / 8) + (vnoise(u, v - 8, oct) * (1 - u / 8) + vnoise(u - 8, v - 8, oct) * (u / 8)) * (v / 8);
    };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * 8, v = y / N * 8;
      h[y * N + x] += (tn(u, v, 0.5) - 0.5) * (opt.blotch || 0.22);
    }
    // a few short brushed marks (very low amplitude)
    if (opt.streaks) {
      const st = new Float32Array(N * N);
      for (let k = 0; k < opt.streaks; k++) {
        const x0 = Math.random() * N, y0 = Math.random() * N, ang = (opt.dir || 0.8) + (Math.random() - 0.5) * 0.6, len = 8 + Math.random() * 26, amp = (Math.random() - 0.5) * 0.35, wd = 1 + Math.random() * 1.5;
        for (let t = 0; t < len; t++) for (let o = -wd; o <= wd; o++) {
          const x = Math.round(x0 + Math.cos(ang) * t - Math.sin(ang) * o), y = Math.round(y0 + Math.sin(ang) * t + Math.cos(ang) * o);
          st[((y % N + N) % N) * N + ((x % N + N) % N)] += amp * (1 - Math.abs(o) / (wd + 1)) * Math.sin(Math.PI * t / len);
        }
      }
      for (let i = 0; i < N * N; i++) h[i] += clamp(st[i], -0.3, 0.3) * 0.35;
    }
    const cc = document.createElement('canvas'); cc.width = cc.height = N; const cx = cc.getContext('2d'); const ci = cx.createImageData(N, N);
    const nc = document.createElement('canvas'); nc.width = nc.height = N; const nx = nc.getContext('2d'); const ni = nx.createImageData(N, N);
    const rc = document.createElement('canvas'); rc.width = rc.height = N; const rx = rc.getContext('2d'); const ri = rx.createImageData(N, N);
    const str = opt.normal || 1.0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, v = h[i];
      let c = 0.86 + v * (opt.contrast || 0.12);
      if (Math.random() < 0.0006) c += 0.10; // lint / pilling specks
      const o = i * 4; ci.data[o] = ci.data[o + 1] = ci.data[o + 2] = clamp(c * 255, 0, 255); ci.data[o + 3] = 255;
      const dx = (at(h, x + 1, y) - at(h, x - 1, y)) * str, dy = (at(h, x, y + 1) - at(h, x, y - 1)) * str;
      const l = Math.hypot(dx, dy, 1);
      ni.data[o] = (-dx / l * 0.5 + 0.5) * 255; ni.data[o + 1] = (dy / l * 0.5 + 0.5) * 255; ni.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; ni.data[o + 3] = 255;
      const r = clamp(0.93 - v * 0.15, 0.75, 1); ri.data[o] = ri.data[o + 1] = ri.data[o + 2] = r * 255; ri.data[o + 3] = 255;
    }
    cx.putImageData(ci, 0, 0); nx.putImageData(ni, 0, 0); rx.putImageData(ri, 0, 0);
    const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace;
    const nrm = new THREE.CanvasTexture(nc), rough = new THREE.CanvasTexture(rc);
    for (const t of [map, nrm, rough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    return { map, nrm, rough };
  }
  const fab = makeFabricMaps(512, { cell: 2, grid: 0.035, normal: 0.9, streaks: 420, contrast: 0.14, blotch: 0.45 });
  const TILE = 0.11; // metres per texture tile
  const rep = (t, s) => { const c = t.clone(); c.repeat.set(1 / s, 1 / s); c.needsUpdate = true; return c; };

  function stripeMap() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d');
    const cols = ['#d8476e', '#ee7b3b', '#7b5a8e', '#9b9798', '#e8657f', '#c9343f', '#f29a4a', '#5e4677', '#b8b2b0', '#e2526c', '#f08a44', '#8a6a9a'];
    let y = 0, k = 0; while (y < 512) { const hgt = 14 + ((k * 37) % 26); g.fillStyle = cols[k % cols.length]; g.fillRect(0, y, 64, hgt); y += hgt; k++; }
    // woven texture: horizontal threads
    const im = g.getImageData(0, 0, 64, 512);
    for (let yy = 0; yy < 512; yy++) for (let xx = 0; xx < 64; xx++) { const i = (yy * 64 + xx) * 4; const n = (Math.random() - 0.5) * 16 + ((yy + (xx >> 1)) % 3 === 0 ? -9 : 0); im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function denimMap() {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const im = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const tw = ((x + y) % 6 < 3) ? 1 : -1; // twill diagonals
      const slub = vnoise(x * 0.03, y * 0.4, 2) - 0.5;
      const v = 1 + tw * 0.06 + slub * 0.18 + (Math.random() - 0.5) * 0.12;
      const i = (y * N + x) * 4;
      im.data[i] = clamp(46 * v + (Math.random() < 0.08 ? 25 : 0), 0, 255); im.data[i + 1] = clamp(62 * v + (Math.random() < 0.08 ? 25 : 0), 0, 255); im.data[i + 2] = clamp(96 * v + (Math.random() < 0.08 ? 25 : 0), 0, 255); im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 0.05, 1 / 0.05); return t;
  }

  // ------------------------------------------------------------------ materials
  const mats = {
    fabric: new THREE.MeshPhysicalMaterial({ color: 0x67625d, map: rep(fab.map, TILE), normalMap: rep(fab.nrm, TILE), normalScale: new THREE.Vector2(0.35, 0.35), roughnessMap: rep(fab.rough, TILE), roughness: 1.0, sheen: 0.75, sheenColor: new THREE.Color(0xa29c96), sheenRoughness: 0.68, specularIntensity: 0.015, vertexColors: true }),
    welt: new THREE.MeshPhysicalMaterial({ color: 0x847e78, map: rep(fab.map, 0.05), roughness: 1.0, sheen: 1.0, sheenColor: new THREE.Color(0xb3aca5), sheenRoughness: 0.35, specularIntensity: 0.03, vertexColors: true }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6, vertexColors: true }),
    button: new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.35, metalness: 0.6, vertexColors: true }),
    blue: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: denimMap(), normalMap: rep(fab.nrm, 0.04), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.92, sheen: 0.4, sheenColor: new THREE.Color(0x52668a), sheenRoughness: 0.6, specularIntensity: 0.08, vertexColors: true }),
    stripe: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: stripeMap(), normalMap: rep(fab.nrm, 0.05), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.95, sheen: 0.3, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.7, specularIntensity: 0.08, vertexColors: true }),
    green: new THREE.MeshPhysicalMaterial({ color: 0x15301f, map: rep(fab.map, 0.05), roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0x4a7f5c), sheenRoughness: 0.4, specularIntensity: 0.1, vertexColors: true }),
    black: new THREE.MeshPhysicalMaterial({ color: 0x1c1c1e, map: rep(fab.map, 0.06), normalMap: rep(fab.nrm, 0.06), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.95, sheen: 0.7, sheenColor: new THREE.Color(0x4a4a50), sheenRoughness: 0.5, specularIntensity: 0.05, vertexColors: true }),
    cable: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.45, vertexColors: true }),
  };
  const parts = []; // {geo, mat, col(x,y,z,nx,ny,nz)->mult}
  const add = (geo, mat, col) => { if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]); parts.push({ geo, mat, col }); return geo; };

  // ------------------------------------------------------------------ dimensions
  const W = 2.15, ARM = 0.27, IN = W / 2 - ARM; // inner half width 0.805
  const SW = (2 * IN) / 3; // seat width ~0.537
  const ZF = 0.49, ZB = -0.49;
  const seatX = [-SW, 0, SW];
  const pile = () => 0.955 + rnd() * 0.09;
  const mottle = (x, y, z) => 1 + (fbm(x * 5, y * 5, z * 5, 3) - 0.5) * 0.06 + (vnoise(x * 1.7 + 9, y * 1.7, z * 1.7) - 0.5) * 0.05;
  const BASE = 0.03; // height of the recessed black plinth

  // ------------------------------------------------------------------ recessed black plinth / toe-kick
  add(softBox({ lo: [-W / 2 + 0.035, 0.0, -0.455], hi: [W / 2 - 0.035, BASE + 0.012, 0.425], r: 0.004, step: [0.6, 0.05, 0.4], ne: 1, skip: ['y-'] }), 'plastic', () => 1);

  // ------------------------------------------------------------------ base frame face (behind the footrests; shows in seams)
  add(softBox({ lo: [-IN - 0.005, BASE, -0.47], hi: [IN + 0.005, 0.30, 0.445], r: 0.01, step: [0.3, 0.1, 0.3], ne: 2, skip: ['y+', 'y-'] }),
    'fabric', (x, y, z) => 0.62 * mottle(x, y, z));

  // ------------------------------------------------------------------ footrest flaps: padded, fabric wraps softly into the split lines
  seatX.forEach((xc, si) => {
    const pl = pile();
    add(softBox({ lo: [xc - SW / 2 + (si === 0 ? -0.012 : 0.002), BASE + 0.008, 0.39], hi: [xc + SW / 2 + (si === 2 ? 0.012 : -0.002), 0.31, 0.474], r: { x: 0.022, y: [0.026, 0.02], z: [0.0, 0.024] }, step: [0.05, 0.03, 0.08], ne: 4, skip: ['z-'],
      deform: (P, N, U) => {
        const f = Math.max(0, N.z);
        P.z += f * (0.007 * (1 - U[0] ** 4) * (1 - U[1] ** 4) + 0.0012 * Math.sin(P.x * 31 + si * 2) * (1 - U[1] ** 2));
        P.z += f * 0.0015 * (fbm(P.x * 10 + si, P.y * 10, 0) - 0.5);
        // fabric gathered at the lower corners (soft folds pulling into the split)
        const cx = Math.abs(U[0]), lowc = sstep(0.75, 1, cx) * sstep(0.2, -0.9, U[1]);
        P.z -= f * 0.002 * lowc * Math.max(0, Math.sin((P.y * 2 + cx * 0.3) * 90));
      },
    }), 'fabric', (x, y, z, nx, ny, nz) => pl * mottle(x, y, z) * (0.95 + 0.05 * sstep(0.04, 0.16, y)) * (1 + 0.03 * Math.max(0, ny)));
  });

  // ------------------------------------------------------------------ seat cushions: crowned, rounded noses, pressed against each other
  seatX.forEach((xc, si) => {
    const pl = pile(), used = si === 0, mid = si === 1;
    add(softBox({ lo: [xc - SW / 2 - 0.024, 0.265, -0.36], hi: [xc + SW / 2 + 0.024, 0.448, ZF], r: { x: 0.04, y: [0.03, 0.06], z: [0.03, 0.092] }, step: [0.05, 0.08, 0.05], ne: 4, skip: ['y-', 'z-'],
      deform: (P, N, U) => {
        const up = Math.max(0, N.y);
        // crown, highest a little behind the nose
        P.y += 0.02 * up * (1 - U[0] ** 4) * (1 - Math.pow(Math.max(0, (U[2] - 0.1) / 1.1), 2) * 0.75);
        // nose: bulges forward and rolls down over the footrest seam
        if (N.z > 0.1) { P.z += 0.012 * (1 - U[0] ** 4) * N.z * sstep(0.2, 0.9, (P.y - 0.26) / 0.18); P.y -= 0.004 * N.z * (1 - U[0] ** 2); }
        // sitting dip
        const dx = P.x - xc, dz = P.z - 0.10;
        const r2 = (dx / 0.19) ** 2 + (dz / 0.21) ** 2;
        const dip = (used ? 0.03 : mid ? 0.017 : 0.013) * Math.exp(-r2);
        P.y -= dip * up;
        const ang = Math.atan2(dz, dx), rr = Math.sqrt(r2);
        P.y -= up * (used ? 0.0024 : 0.0013) * Math.max(0, Math.sin(ang * 6 + fbm(P.x * 9, 0, P.z * 9) * 4)) ** 3 * sstep(0.6, 1.0, rr) * (1 - sstep(1.4, 2.3, rr));
        // fine wrinkles near arms
        const da = IN - Math.abs(P.x);
        if (da < 0.07) P.y -= up * 0.002 * Math.max(0, Math.sin(P.z * 60 + P.x * 25)) ** 2 * (1 - da / 0.07);
        // soft uneven stuffing
        P.y += up * 0.004 * (fbm(P.x * 6 + si * 5, 0, P.z * 6) - 0.5);
        // seat tucks down where it disappears under the back
        P.y -= up * 0.03 * sstep(-0.02, -0.17, P.z);
        // stitched seam welt around the top panel edge (front roll)
        if (N.z > 0.3 && N.y > 0.2) { const a = Math.atan2(N.z, N.y); const r = 0.0018 * Math.exp(-(((a - 0.62) / 0.06) ** 2)); P.y += N.y * r; P.z += N.z * r; }
      },
    }), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * mottle(x, y, z);
      // crushed, lighter pile where people sit (front half of the seat), strongest in the favourite seat
      m *= 1 + (used ? 0.07 : 0.035) * Math.exp(-(((x - xc) / 0.2) ** 2 + ((z - 0.18) / 0.22) ** 2)) * Math.max(0, ny);
      // seat nose roll catches a little more light (burnished)
      if (nz > 0.2 && ny > 0.1) m *= 1.03;
      // topstitch line on the front roll
      if (nz > 0.3 && ny > 0.2) { const a = Math.atan2(nz, ny); m *= 1 - 0.07 * Math.exp(-(((a - 0.55) / 0.03) ** 2)) - 0.07 * Math.exp(-(((a - 0.69) / 0.03) ** 2)); }
      if (z > 0.42 && ny < 0.9) m *= 1 - 0.06 * sstep(0.62, 0.8, fbm(x * 14, y * 14, si * 3.1, 2)); // smudges on the nose
      return m;
    });
  });

  // ------------------------------------------------------------------ backs: puffy, overstuffed, pressed against each other
  // front profile (z of front face as function of height): lean back, lumbar bulge, deep seam groove, thick headrest roll
  const frontZ = (y) => -0.10 - 0.05 * (y - 0.45) / 0.57
    + 0.05 * Math.exp(-(((y - 0.565) / 0.11) ** 2))
    + 0.075 * Math.exp(-(((y - 0.88) / 0.095) ** 2))
    - 0.044 * Math.exp(-(((y - 0.738) / 0.02) ** 2))
    - 0.03 * sstep(0.5, 0.42, y);
  const BACK_TOP = 1.02;
  seatX.forEach((xc, si) => {
    const pl = pile(), lean = (rnd() - 0.5) * 0.006;
    const xl = xc - SW / 2 - (si === 0 ? 0.0 : 0.03), xh = xc + SW / 2 + (si === 2 ? 0.0 : 0.03);
    add(softBox({ lo: [xl, 0.04, ZB + 0.02], hi: [xh, BACK_TOP, -0.21], r: { x: [0.075, 0.075], y: [0.02, 0.13], z: [0.06, 0.11] }, step: [0.075, 0.026, 0.14], ne: 4, skip: ['y-'],
      deform: (P, N, U) => {
        const z0 = P.z, w = sstep(-0.42, -0.22, z0); // 0 at rear, 1 at the front face
        P.z += 0.022 * sstep(0.55, 1.0, P.y) * (1 - w); // rear top leans in slightly
        const yy = Math.min(P.y, 0.985);
        P.z += (frontZ(yy) + 0.21) * w + lean * sstep(0.4, 1, P.y) * w;
        // pillowy: front face domed across the width
        const dome = (1 - U[0] * U[0]);
        P.z += w * dome * (0.03 * Math.exp(-(((P.y - 0.88) / 0.1) ** 2)) + 0.024 * Math.exp(-(((P.y - 0.57) / 0.12) ** 2)));
        // sides bulge outward (stuffing presses against the neighbour)
        if (Math.abs(N.x) > 0.3) P.x += Math.sign(N.x) * 0.012 * Math.sin(Math.PI * clamp((P.y - 0.42) / 0.6, 0, 1)) * Math.abs(N.x) * w;
        // the groove is pulled deeper in the middle by the seam tape
        P.z -= w * 0.01 * dome * Math.exp(-(((P.y - 0.738) / 0.016) ** 2));
        // V split at the top only: upper outer corners pulled apart slightly
        const sx = Math.sign(P.x - xc);
        P.x -= sx * w * 0.004 * sstep(0.82, 1.02, P.y) * sstep(0.75, 1.0, Math.abs(U[0]));
        // headrest top crowned
        if (N.y > 0.3) P.y += 0.012 * dome * N.y;
        // horizontal compression wrinkles on the lumbar zone
        const lm = Math.max(0, 1 - (U[0] / 0.8) ** 2) * sstep(0.47, 0.53, P.y) * (1 - sstep(0.64, 0.7, P.y));
        const ph = P.y * 75 + 4 * fbm(P.x * 4, si * 1.7, 0) + si * 2 + 2 * U[0] * U[0];
        P.z -= w * 0.0035 * lm * Math.pow(Math.max(0, Math.sin(ph)), 5) * (0.4 + fbm(P.x * 6 + si, P.y * 3, 1));
        // tension folds radiating from the seam ends
        for (const s2 of [-1, 1]) {
          const cx = xc + s2 * 0.2, dx = (P.x - cx) * s2, dy = P.y - 0.73;
          const d = Math.hypot(dx, dy), along = Math.abs(dx + dy * 1.1) / 1.48;
          P.z -= w * 0.002 * Math.max(0, Math.cos(along * 95)) * Math.exp(-d / 0.06) * (dx < 0.02 ? 1 : 0.3);
        }
        // pucker along the seam (2 cm period)
        P.z += w * 0.0012 * Math.sin(P.x * 314) * Math.exp(-(((P.y - 0.752) / 0.008) ** 2));
        // rear panel softly bowed
        if (N.z < -0.5) P.z -= 0.008 * (1 - U[0] ** 4) * (1 - U[1] ** 4);
      },
    }), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * mottle(x, y, z);
      if (y > 0.745 && nz > -0.3) m *= 1.03; // headrest panel pile runs the other way
      if (ny > 0.4) m *= 1.025;
      // seam groove darker, double topstitch either side
      if (nz > 0.2) {
        m *= 1 - 0.22 * Math.exp(-(((y - 0.736) / 0.012) ** 2));
        m *= 1 - 0.06 * Math.exp(-(((y - 0.762) / 0.0025) ** 2)) - 0.06 * Math.exp(-(((y - 0.769) / 0.0025) ** 2));
      }
      return m;
    });
  });
  // continuous rear lower panel (one fabric skin across the back of the base)
  add(softBox({ lo: [-IN - 0.01, BASE, ZB - 0.004], hi: [IN + 0.01, 0.62, ZB + 0.09], r: { x: 0.02, y: [0.01, 0.04], z: 0.03 }, step: [0.1, 0.06, 0.1], ne: 3, skip: ['y-'],
    deform: (P, N, U) => { if (N.z < -0.5) P.z -= 0.006 * (1 - U[0] ** 2) * (1 - U[1] ** 2); P.z -= 0.0008 * Math.sin(P.x * 40) * Math.max(0, -N.z) * sstep(0.4, 0.6, P.y); },
  }), 'fabric', (x, y, z) => mottle(x, y, z) * 0.98);

  // ------------------------------------------------------------------ arms: lofted pillow-top rolls
  const ARMZ0 = ZB, ARMZ1 = 0.468;
  // cross-section (u = outward from the inner face, y up), traced clockwise from the inner bottom
  const PROF = [[0.006, BASE + 0.0], [0.0, 0.15], [-0.002, 0.30], [-0.008, 0.42], [-0.022, 0.495], [-0.02, 0.56], [0.012, 0.603], [0.08, 0.624], [0.17, 0.625], [0.236, 0.61], [0.272, 0.575], [0.282, 0.53], [0.279, 0.49], [0.268, 0.468], [0.263, 0.44], [0.266, 0.30], [0.264, 0.14], [0.258, 0.06], [0.245, BASE + 0.002], [0.13, BASE - 0.002]];
  function armGeometry() {
    const curve = new THREE.CatmullRomCurve3(PROF.map((p) => new V3(p[0], p[1], 0)), true, 'centripetal');
    const NP = 60, pts = curve.getSpacedPoints(NP).slice(0, NP);
    const prof = pts.map((p, i) => {
      const a = pts[(i + NP - 1) % NP], b = pts[(i + 1) % NP];
      let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty); tx /= l; ty /= l;
      return { u: p.x, y: p.y, nu: -ty, ny: tx };
    });
    let arc = 0; prof.forEach((p, i) => { if (i) arc += Math.hypot(p.u - prof[i - 1].u, p.y - prof[i - 1].y); p.s = arc; });
    const cu = prof.reduce((s, p) => s + p.u, 0) / NP, cy = prof.reduce((s, p) => s + p.y, 0) / NP;
    const rcF = prof.map((p) => (p.ny < -0.5 ? 0.012 : (p.u > 0.2 && p.y > 0.38 && p.y < 0.6) ? 0.03 : 0.05));
    const rcR = prof.map((p) => (p.ny < -0.5 ? 0.01 : 0.035));
    const zFront = prof.map((p) => ARMZ1 + 0.022 * sstep(0.44, 0.6, p.y) - 0.006 * sstep(0.3, 0.06, p.y));
    const rings = []; // each: array of [u, y, z] plus meta
    const ringAt = (fn) => prof.map((p, i) => fn(p, i));
    // rear cap fill (centre -> rim)
    const rearRim = ringAt((p, i) => [p.u - p.nu * rcR[i], p.y - p.ny * rcR[i], ARMZ0]);
    for (let j = 0; j <= 5; j++) { const a = j / 5 * Math.PI / 2; rings.push(ringAt((p, i) => { const d = rcR[i] * (1 - Math.sin(a)); return [p.u - p.nu * d, p.y - p.ny * d, ARMZ0 + rcR[i] * (1 - Math.cos(a))]; })); }
    const NB = 13;
    for (let k = 1; k < NB; k++) { const t = k / NB; rings.push(ringAt((p, i) => [p.u, p.y, ARMZ0 + rcR[i] + (zFront[i] - rcF[i] - ARMZ0 - rcR[i]) * t])); }
    for (let j = 0; j <= 9; j++) { const a = j / 9 * Math.PI / 2; rings.push(ringAt((p, i) => { const d = rcF[i] * (1 - Math.cos(a)); return [p.u - p.nu * d, p.y - p.ny * d, zFront[i] - rcF[i] + rcF[i] * Math.sin(a)]; })); }
    const rim = rings[rings.length - 1];
    const pos = [], uv = [], idx = [], meta = [];
    rings.forEach((r) => r.forEach((q, i) => { pos.push(IN + q[0], q[1], q[2]); uv.push(prof[i].s, q[2]); meta.push(i); }));
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < NP; i++) {
      const A = k * NP + i, B = k * NP + (i + 1) % NP, C = (k + 1) * NP + (i + 1) % NP, D = (k + 1) * NP + i;
      idx.push(A, B, C, A, C, D);
    }
    // close both poles
    // front face: flat-ish panel triangulated from the rim (added after the loft so normals stay crisp at the welt)
    const faceShape = new THREE.Shape(rim.map((q) => new THREE.Vector2(q[0], q[1])));
    const faceTri = THREE.ShapeUtils.triangulateShape(faceShape.getPoints(), []);
    const L = (rings.length - 1) * NP;
    for (const t of faceTri) idx.push(L + t[0], L + t[2], L + t[1]);
    const rearTri = THREE.ShapeUtils.triangulateShape(rearRim.map((q) => new THREE.Vector2(q[0], q[1])), []);
    for (const t of rearTri) idx.push(t[0], t[1], t[2]);
    // detail deformation (stuffing bulge, wrinkles, stitch dips)
    for (let v = 0; v < pos.length / 3; v++) {
      const i = meta[v]; if (i < 0) continue;
      const p = prof[i], x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      const tz = clamp((z - ARMZ0) / (ARMZ1 - ARMZ0), 0, 1), body = Math.sin(Math.PI * tz) ** 0.35;
      let d = 0;
      if (p.u > 0.25 && p.y < 0.45) d += 0.008 * Math.sin(Math.PI * clamp((p.y - BASE) / 0.43, 0, 1)) * body; // outer panel soft bulge
      if (p.y > 0.47) d += 0.007 * body * sstep(0.47, 0.6, p.y); // stuffed crown
      if (p.u < 0.02 && p.y > 0.4 && p.y < 0.5) d -= 0.0025 * Math.max(0, Math.sin(z * 55 + p.y * 30)) ** 2; // wrinkles at the seat
      if (p.u < 0.02 && p.y < 0.45) d -= 0.006 * sstep(0.45, 0.3, p.y); // inner face pinched by the seat
      // double topstitch along both shoulders of the roll
      for (const su of [0.03, 0.235]) d -= 0.0008 * Math.exp(-(((p.u - su) / 0.006) ** 2)) * (p.y > 0.55 ? 1 : 0);
      d += 0.0025 * (fbm(x * 9, y * 9 + 4, z * 9) - 0.5);
      d += 0.0005 * Math.sin(z * 300) * sstep(0.59, 0.62, p.y);
      pos[v * 3] += p.nu * d; pos[v * 3 + 1] += p.ny * d;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    smoothNormals(g);
    // orientation check: crown normal must point up
    const n = g.attributes.normal.array, P = g.attributes.position.array; let best = -1, by = -1;
    for (let v = 0; v < P.length / 3; v++) if (P[v * 3 + 1] > by) { by = P[v * 3 + 1]; best = v; }
    if (n[best * 3 + 1] < 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.index.needsUpdate = true; smoothNormals(g); }
    // welt piping: follows the front rim where the face meets the roll
    const a = 0.62 * Math.PI / 2, wp = [];
    for (let i = 0; i < NP; i++) {
      const p = prof[i]; if (p.y < BASE + 0.03 || p.ny < -0.5) continue;
      const d = rcF[i] * (1 - Math.cos(a)), off = 0.0035;
      wp.push([i, new V3(IN + p.u - p.nu * d + p.nu * Math.cos(a) * off, p.y - p.ny * d + p.ny * Math.cos(a) * off, zFront[i] - rcF[i] + rcF[i] * Math.sin(a) + Math.sin(a) * off)]);
    }
    // keep the longest contiguous run (inner bottom -> over the roll -> outer bottom)
    const runs = []; let cur = [];
    wp.forEach((e, k) => { if (k && e[0] !== wp[k - 1][0] + 1) { runs.push(cur); cur = []; } cur.push(e); }); runs.push(cur);
    if (runs.length > 1 && runs[runs.length - 1][runs[runs.length - 1].length - 1][0] === NP - 1 && runs[0][0][0] === 0) { runs[0] = runs.pop().concat(runs[0]); }
    runs.sort((A, B) => B.length - A.length);
    const weltPts = runs[0].map((e) => e[1]);
    const welt = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(weltPts), 110, 0.0036, 6, false);
    return { g, welt };
  }
  const flipX = (g) => { g.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.index.needsUpdate = true; smoothNormals(g); return g; };
  [-1, 1].forEach((s) => {
    const pl = pile();
    const { g, welt } = armGeometry();
    if (s < 0) { flipX(g); flipX(welt); }
    add(g, 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * mottle(x, y, z);
      const u = Math.abs(x) - IN;
      if (y > 0.5 && ny > 0.3) m *= 1 + 0.06 * sstep(0.2, 0.46, z) * ny; // burnished arm-top fronts
      if (y > 0.55) for (const su of [0.03, 0.235]) m *= 1 - 0.07 * Math.exp(-(((u - su) / 0.004) ** 2));
      if (nz > 0.6 && y < 0.55) m *= 0.985; // front face panel, pile the other way
      if (u > 0.24 && y > 0.44 && y < 0.49 && ny < 0) m *= 0.8; // tuck under the overhang
      return m;
    });
    add(welt, 'welt', (x, y, z) => mottle(x, y, z) * 1.04);
  });

  // power cable: leaves the frame under the rear left, runs back toward the wall socket
  {
    const pts = [[-0.86, 0.006, -0.40], [-0.86, 0.003, -0.47], [-0.85, 0.003, -0.51], [-0.82, 0.003, -0.54], [-0.80, 0.003, -0.565], [-0.76, 0.003, -0.575]].map((p) => new V3(...p));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.0026, 6, false), 'cable', () => 1);
  }
  // power-button plate on the outer side of the right arm near the front
  {
    const x0 = IN + 0.266;
    const g = new RoundedBoxGeometry(0.008, 0.032, 0.07, 2, 0.003); g.translate(x0 + 0.002, 0.36, 0.34); add(g, 'plastic', () => 1);
    for (const dz of [-0.018, 0.018]) { const b = new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 14); b.rotateZ(Math.PI / 2); b.translate(x0 + 0.007, 0.36, 0.34 + dz); add(b, 'button', () => 1); }
  }

  // ------------------------------------------------------------------ clutter (soft cushions)
  function pillow(o) {
    const { w, h, t } = o, rc = o.rc || 0.05;
    return softBox({ lo: [-w / 2, -h / 2, -t / 2], hi: [w / 2, h / 2, t / 2], r: { x: rc, y: rc, z: t / 2 - 0.002 }, step: o.step || 0.06, ne: 3, uvFn: o.uvFn,
      deform: (P, N, U) => {
        const f = Math.pow(Math.max(0, 1 - U[0] * U[0]), 0.8) * Math.pow(Math.max(0, 1 - U[1] * U[1]), 0.8);
        P.z *= (o.boxy || 0.12) + (1 - (o.boxy || 0.12)) * f;
        const ce = (U[0] * U[0]) * (U[1] * U[1]); P.x *= 1 - 0.05 * ce; P.y *= 1 - 0.05 * ce;
        P.x *= 1 - 0.04 * (1 - U[1] * U[1]) * U[0] * U[0]; P.y *= 1 - 0.04 * (1 - U[0] * U[0]) * U[1] * U[1];
        const cw = Math.max(Math.abs(U[0]), Math.abs(U[1]));
        P.z += Math.sign(P.z) * 0.003 * Math.sin(Math.atan2(U[1], U[0]) * 9 + (o.ph || 0)) * sstep(0.6, 0.95, cw);
        P.z += Math.sign(P.z) * (fbm(P.x * 8 + (o.ph || 0), P.y * 8, 0) - 0.5) * 0.012;
        if (o.squash) o.squash(P, U);
      },
      matrix: o.matrix,
    });
  }
  const mk = (pos, rot, order = 'XYZ') => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, order)), new V3(1, 1, 1));
  // long dark-blue denim cushion lying across the left seat, sagging into the seat dip
  add(pillow({ w: 0.64, h: 0.34, t: 0.17, ph: 1, rc: 0.07, boxy: 0.45, matrix: mk([-SW - 0.03, 0.492, 0.07], [-Math.PI / 2 + 0.06, 0, 0.16]),
    squash: (P, U) => { if (P.z < 0) P.z *= 0.55; P.z -= 0.01 * (1 - U[0] * U[0]); P.z -= 0.008 * Math.exp(-((U[0] + 0.1) ** 2) * 8) * (P.z > 0 ? 1 : 0); } }), 'blue', (x, y, z) => mottle(x, y, z));
  // striped throw pillow leaning on the back between left and middle seats
  add(pillow({ w: 0.46, h: 0.44, t: 0.17, ph: 2, rc: 0.06, uvFn: (P) => [P.x / 0.46, (P.y + 0.22 + 0.38 * P.x) / 0.44 + 0.012 * Math.sin(P.x * 9 + 1)], matrix: mk([-SW / 2 + 0.06, 0.64, -0.01], [-0.42, 0.14, 0.12]),
    squash: (P, U) => { if (P.z < 0) P.z *= 0.6; P.z += 0.03 * Math.max(0, U[1]) ** 2 - 0.02 * Math.max(0, -U[1]); P.z -= 0.012 * Math.exp(-((U[0] - 0.2) ** 2 + (U[1] + 0.1) ** 2) * 6) * (P.z > 0 ? 1 : 0); P.y -= 0.02 * (1 - U[0] * U[0]) * Math.max(0, -U[1]); } }), 'stripe', () => 1);
  // dark green velvet cushion slumped into the right corner, bent over the seat/back crease
  add(pillow({ w: 0.42, h: 0.40, t: 0.15, ph: 3, rc: 0.08, matrix: mk([SW + 0.12, 0.63, -0.03], [-0.62, -0.4, -0.12]),
    squash: (P, U) => { if (P.z < 0) P.z *= 0.55; const b = Math.max(0, -U[1]); P.z += 0.07 * b * b; P.y += 0.02 * b * b; P.x *= 1 + 0.05 * b; P.z -= 0.015 * Math.exp(-(U[0] * U[0] + (U[1] - 0.3) ** 2) * 5) * (P.z > 0 ? 1 : 0); } }), 'green', (x, y, z) => mottle(x, y, z));
  // ------------------------------------------------------------------ global stuffing softness (low-frequency surface undulation)
  for (const part of parts) {
    if (!['fabric', 'blue', 'green', 'stripe', 'black'].includes(part.mat)) continue;
    const g = part.geo, p = g.attributes.position.array, n = g.attributes.normal.array;
    const amp = part.mat === 'fabric' ? 0.004 : 0.005;
    for (let i = 0; i < p.length; i += 3) {
      const d = amp * (fbm(p[i] * 9 + 3, p[i + 1] * 9, p[i + 2] * 9, 2) - 0.5) * 2;
      p[i] += n[i] * d; p[i + 1] += n[i + 1] * d; p[i + 2] += n[i + 2] * d;
    }
    smoothNormals(g);
  }

  // ------------------------------------------------------------------ vertex colours + baked ambient occlusion
  const VS = 0.01, BX0 = -1.3, BY0 = -0.03, BZ0 = -0.75, NX = Math.ceil(2.6 / VS), NY = Math.ceil(1.15 / VS), NZ = Math.ceil(1.4 / VS);
  const occ = new Uint8Array(NX * NY * NZ);
  const vid = (x, y, z) => { const i = Math.floor((x - BX0) / VS), j = Math.floor((y - BY0) / VS), k = Math.floor((z - BZ0) / VS); if (i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ) return -1; return (k * NY + j) * NX + i; };
  for (const { geo, mat } of parts) {
    if (mat === 'welt' || mat === 'cable') continue;
    const p = geo.attributes.position.array, ix = geo.index.array;
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
      const e = Math.max(Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]), Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]), Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2]));
      const n = Math.max(1, Math.ceil(e / (VS * 0.7)));
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        const fu = u / n, fv = v / n, w = 1 - fu - fv;
        const id = vid(p[a] * w + p[b] * fu + p[c] * fv, p[a + 1] * w + p[b + 1] * fu + p[c + 1] * fv, p[a + 2] * w + p[b + 2] * fu + p[c + 2] * fv);
        if (id >= 0) occ[id] = 1;
      }
    }
  }
  const dirs = []; { const n = 48, ga = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y); dirs.push([Math.cos(ga * i) * r, y, Math.sin(ga * i) * r]); } }
  const isOcc = (x, y, z) => { if (y < 0) return true; const v = vid(x, y, z); return v >= 0 && occ[v] === 1; };
  for (const part of parts) {
    const g = part.geo, p = g.attributes.position.array, n = g.attributes.normal.array, cnt = p.length / 3, col = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
      let m = part.col ? part.col(x, y, z, nx, ny, nz) : 1;
      if ((part.mat === 'fabric' || part.mat === 'welt') && nz < -0.3 && z < -0.3) m *= 1 + 2.6 * sstep(0.25, 0.9, -nz) * sstep(-0.25, -0.4, z); // rear panels: same cloth, catches less light in the scene
      let sum = 0, wsum = 0;
      const sx = x + nx * 0.018, sy = y + ny * 0.018, sz = z + nz * 0.018;
      for (const d of dirs) {
        const c = d[0] * nx + d[1] * ny + d[2] * nz; if (c < 0.25) continue;
        let hit = 0;
        for (let t = 0; t < 0.22; t += 0.007) { if (isOcc(sx + d[0] * t, sy + d[1] * t, sz + d[2] * t)) { hit = 1 - t / 0.26; break; } }
        sum += hit * c; wsum += c;
      }
      const ao = 1 - 0.68 * (wsum > 0 ? sum / wsum : 0);
      const fl = 1 - 0.45 * Math.exp(-Math.max(0, y - BASE * 0.5) / 0.03) * (ny < 0.5 ? 1 : 0.3);
      m *= Math.pow(ao, 1.25) * fl;
      // AO tints toward a cooler, deeper brown-grey in crevices
      col[i * 3] = m * (0.97 + 0.03 * ao); col[i * 3 + 1] = m * (0.985 + 0.015 * ao); col[i * 3 + 2] = m;
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }

  // ------------------------------------------------------------------ merge per material
  const byMat = {};
  for (const { geo, mat } of parts) {
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
    (byMat[mat] = byMat[mat] || []).push(geo);
  }
  for (const [k, list] of Object.entries(byMat)) {
    const merged = mergeGeometries(list, false);
    const mesh = new THREE.Mesh(merged, mats[k]); mesh.castShadow = mesh.receiveShadow = true; mesh.name = k;
    group.add(mesh);
  }
  return group;
}
