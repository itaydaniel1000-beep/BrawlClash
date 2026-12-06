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
  function makeFabricMaps(N = 512, opt = {}) {
    const h = new Float32Array(N * N), w = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) w[i] = Math.random();
    // blur fibres (tileable)
    const at = (a, x, y) => a[((y + N) % N) * N + ((x + N) % N)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const f = (at(w, x, y) * 2 + at(w, x + 1, y) + at(w, x - 1, y) + at(w, x, y + 1) + at(w, x, y - 1) + at(w, x + 1, y + 1) * 0.5) / 6.5;
      const cell = opt.cell || 4;
      const gx = (x % cell) === 0 ? 1 : 0, gy = (y % cell) === 0 ? 1 : 0;
      const weave = ((Math.floor(x / cell) + Math.floor(y / cell)) % 2) ? 0.06 : -0.06;
      h[y * N + x] = f * 0.75 - (gx + gy) * (opt.grid || 0.12) + weave * (opt.weave || 1);
    }
    // larger soft blotches (pile crush), tileable via periodic noise
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * 8, v = y / N * 8;
      const p = (vnoise(u, v, 0.5) * (1 - x / N) + vnoise(u - 8, v, 0.5) * (x / N));
      const p2 = p * (1 - y / N) + (vnoise(u, v - 8, 0.5) * (1 - x / N) + vnoise(u - 8, v - 8, 0.5) * (x / N)) * (y / N);
      h[y * N + x] += (p2 - 0.5) * 0.25;
    }
    // brushed micro-suede streaks (soft, tileable)
    if (opt.streaks) {
      const st = new Float32Array(N * N);
      for (let k = 0; k < opt.streaks; k++) {
        const x0 = Math.random() * N, y0 = Math.random() * N, ang = (opt.dir || 0.3) + (Math.random() - 0.5) * 0.9, len = 20 + Math.random() * 70, amp = (Math.random() - 0.5) * 0.5, wd = 1 + Math.random() * 2.5;
        for (let t = 0; t < len; t++) for (let o = -wd; o <= wd; o++) {
          const x = Math.round(x0 + Math.cos(ang) * t - Math.sin(ang) * o), y = Math.round(y0 + Math.sin(ang) * t + Math.cos(ang) * o);
          st[((y % N + N) % N) * N + ((x % N + N) % N)] += amp * (1 - Math.abs(o) / (wd + 1)) * Math.sin(Math.PI * t / len);
        }
      }
      for (let i = 0; i < N * N; i++) h[i] += clamp(st[i], -0.4, 0.4) * 0.45;
    }
    const cc = document.createElement('canvas'); cc.width = cc.height = N; const cx = cc.getContext('2d'); const ci = cx.createImageData(N, N);
    const nc = document.createElement('canvas'); nc.width = nc.height = N; const nx = nc.getContext('2d'); const ni = nx.createImageData(N, N);
    const str = opt.normal || 2.2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, v = h[i];
      let c = 0.84 + v * (opt.contrast || 0.22);
      if (Math.random() < 0.0009) c += 0.12; // lint / pilling specks
      const o = i * 4; ci.data[o] = ci.data[o + 1] = ci.data[o + 2] = clamp(c * 255, 0, 255); ci.data[o + 3] = 255;
      const dx = (at(h, x + 1, y) - at(h, x - 1, y)) * str, dy = (at(h, x, y + 1) - at(h, x, y - 1)) * str;
      const l = Math.hypot(dx, dy, 1);
      ni.data[o] = (-dx / l * 0.5 + 0.5) * 255; ni.data[o + 1] = (dy / l * 0.5 + 0.5) * 255; ni.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; ni.data[o + 3] = 255;
    }
    cx.putImageData(ci, 0, 0); nx.putImageData(ni, 0, 0);
    const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace;
    const nrm = new THREE.CanvasTexture(nc);
    for (const t of [map, nrm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    return { map, nrm };
  }
  const fab = makeFabricMaps(512, { cell: 2, grid: 0.05, normal: 1.6, streaks: 700, contrast: 0.2, weave: 0.4 });
  const TILE = 0.16; // metres per texture tile
  const rep = (t, s) => { const c = t.clone(); c.repeat.set(1 / s, 1 / s); c.needsUpdate = true; return c; };

  function stripeMap() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d');
    const cols = ['#c9566c', '#e0844e', '#6f5585', '#8f8d90', '#d9667a', '#e89a5a', '#57456f', '#bdb8b4', '#c84a62', '#e6aa66'];
    let y = 0, k = 0; while (y < 512) { const hgt = 18 + ((k * 37) % 23); g.fillStyle = cols[k % cols.length]; g.fillRect(0, y, 64, hgt); y += hgt; k++; }
    const im = g.getImageData(0, 0, 64, 512); for (let i = 0; i < im.data.length; i += 4) { const n = (Math.random() - 0.5) * 18; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }

  // ------------------------------------------------------------------ materials
  const mats = {
    fabric: new THREE.MeshPhysicalMaterial({ color: 0x77716c, map: rep(fab.map, TILE), normalMap: rep(fab.nrm, TILE), normalScale: new THREE.Vector2(0.7, 0.7), roughness: 1.0, sheen: 0.3, sheenColor: new THREE.Color(0x8a847e), sheenRoughness: 0.95, specularIntensity: 0.04, vertexColors: true }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.55, vertexColors: true }),
    button: new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.35, metalness: 0.6, vertexColors: true }),
    blue: new THREE.MeshPhysicalMaterial({ color: 0x34496a, map: rep(fab.map, 0.06), normalMap: rep(fab.nrm, 0.06), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.9, sheen: 0.5, sheenColor: new THREE.Color(0x5a6f90), sheenRoughness: 0.6, specularIntensity: 0.15, vertexColors: true }),
    stripe: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: stripeMap(), normalMap: rep(fab.nrm, 0.06), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.95, sheen: 0.25, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.7, specularIntensity: 0.1, vertexColors: true }),
    green: new THREE.MeshPhysicalMaterial({ color: 0x163222, map: rep(fab.map, 0.06), roughness: 0.8, sheen: 1, sheenColor: new THREE.Color(0x3f7552), sheenRoughness: 0.4, specularIntensity: 0.15, vertexColors: true }),
    cable: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.4, vertexColors: true }),
  };
  const parts = []; // {geo, mat, col(x,y,z,nx,ny,nz)->mult}
  const add = (geo, mat, col) => { if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]); parts.push({ geo, mat, col }); return geo; };

  // ------------------------------------------------------------------ dimensions
  const W = 2.15, ARM = 0.27, IN = W / 2 - ARM; // inner half width 0.805
  const SW = (2 * IN) / 3; // seat width ~0.537
  const ZF = 0.49, ZB = -0.49;
  const seatX = [-SW, 0, SW];
  const pile = () => 0.95 + rnd() * 0.10;
  const mottle = (x, y, z) => 1 + (fbm(x * 5, y * 5, z * 5, 3) - 0.5) * 0.07 + (vnoise(x * 1.7 + 9, y * 1.7, z * 1.7) - 0.5) * 0.05;

  // ------------------------------------------------------------------ base / plinth (box under the seats, mostly hidden)
  add(softBox({ lo: [-IN - 0.005, 0.024, -0.47], hi: [IN + 0.005, 0.30, 0.455], r: { x: 0.01, y: 0.01, z: 0.01 }, step: [0.3, 0.1, 0.3], ne: 2, skip: ['y+', 'y-'] }),
    'fabric', (x, y, z) => 0.9 * mottle(x, y, z));

  // ------------------------------------------------------------------ footrest flaps: flush, softly padded, one per seat, thin split lines
  seatX.forEach((xc, si) => {
    const pl = pile();
    add(softBox({ lo: [xc - SW / 2 + (si === 0 ? -0.012 : 0.0025), 0.03, 0.40], hi: [xc + SW / 2 + (si === 2 ? 0.012 : -0.0025), 0.305, 0.472], r: { x: 0.014, y: [0.018, 0.02], z: [0.0, 0.016] }, step: [0.05, 0.035, 0.08], ne: 3, skip: ['z-'],
      deform: (P, N, U) => {
        const f = Math.max(0, N.z);
        P.z += f * (0.006 * (1 - U[0] ** 4) * (1 - U[1] ** 4) + 0.0015 * Math.sin(P.x * 37 + si * 2) * (1 - U[1] ** 2));
        P.z += f * 0.0012 * (fbm(P.x * 12 + si, P.y * 12, 0) - 0.5);
      },
    }), 'fabric', (x, y, z, nx, ny, nz) => pl * mottle(x, y, z) * (0.95 + 0.05 * sstep(0.03, 0.14, y)) * (si === 0 ? 1.02 : 1));
  });

  // ------------------------------------------------------------------ seat cushions (one per seat module, rounded nose overhanging the flap)
  seatX.forEach((xc, si) => {
    const pl = pile(), used = si === 0, mid = si === 1;
    add(softBox({ lo: [xc - SW / 2 - 0.008, 0.27, -0.36], hi: [xc + SW / 2 + 0.008, 0.445, ZF], r: { x: 0.012, y: [0.03, 0.045], z: [0.03, 0.075] }, step: [0.042, 0.08, 0.04], ne: 4, skip: ['y-', 'z-', ...(si === 0 ? [] : ['x-']), ...(si === 2 ? [] : ['x+'])],
      deform: (P, N, U) => {
        const up = Math.max(0, N.y);
        // crown, highest a little behind the nose
        P.y += 0.018 * up * (1 - U[0] ** 4) * (1 - Math.pow(Math.max(0, (U[2] - 0.15) / 1.15), 2) * 0.8);
        // nose: bulges forward and slightly down (overhang onto the flap)
        if (N.z > 0.2) { P.z += 0.008 * (1 - U[0] ** 4) * N.z; P.y -= 0.004 * N.z * (1 - U[0] ** 2); }
        // seam sides pinch in a little where neighbouring seats meet
        if (Math.abs(N.x) > 0.3) P.y -= 0.004 * sstep(0.85, 1, Math.abs(U[0]));
        // sitting dip
        const dx = P.x - xc, dz = P.z - 0.10;
        const r2 = (dx / 0.19) ** 2 + (dz / 0.21) ** 2;
        const dip = (used ? 0.032 : mid ? 0.018 : 0.014) * Math.exp(-r2);
        P.y -= dip * up;
        // radial creases around the dip
        const ang = Math.atan2(dz, dx), rr = Math.sqrt(r2);
        P.y -= up * (used ? 0.0028 : 0.0015) * Math.max(0, Math.sin(ang * 6 + fbm(P.x * 9, 0, P.z * 9) * 4)) ** 3 * sstep(0.6, 1.0, rr) * (1 - sstep(1.4, 2.3, rr));
        // fabric drawn toward the back: shallow longitudinal folds near the back
        P.y -= up * 0.0018 * Math.max(0, Math.sin(P.x * 55 + fbm(P.x * 5, si, 0) * 6)) ** 2 * sstep(0.0, -0.25, P.z);
        // fine wrinkles near arms
        const da = IN - Math.abs(P.x);
        if (da < 0.07) P.y -= up * 0.0025 * Math.max(0, Math.sin(P.z * 60 + P.x * 25)) ** 2 * (1 - da / 0.07);
        // soft uneven stuffing
        P.y += up * 0.005 * (fbm(P.x * 6 + si * 5, 0, P.z * 6) - 0.5);
        // seat tucks down where it disappears under the back
        P.y -= up * 0.028 * sstep(-0.02, -0.16, P.z);
      },
    }), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * mottle(x, y, z);
      if (used) m *= 1 + 0.06 * Math.exp(-(((x - xc) / 0.18) ** 2 + ((z - 0.10) / 0.2) ** 2)); // crushed pile lighter
      if (z > 0.42 && ny < 0.9) m *= 1 - 0.07 * sstep(0.6, 0.8, fbm(x * 14, y * 14, si * 3.1, 2)); // smudges on the nose
      return m;
    });
  });

  // ------------------------------------------------------------------ backs: one tall upholstered section per seat (headrest roll + lumbar, seam crease between)
  const frontZ = (y) => -0.105 - 0.055 * (y - 0.45) / 0.57
    + 0.058 * Math.exp(-(((y - 0.565) / 0.105) ** 2))
    + 0.042 * Math.exp(-(((y - 0.875) / 0.085) ** 2))
    - 0.034 * Math.exp(-(((y - 0.738) / 0.016) ** 2))
    - 0.03 * sstep(0.5, 0.42, y);
  const BACK_TOP = 1.02;
  seatX.forEach((xc, si) => {
    const pl = pile(), lean = (rnd() - 0.5) * 0.006;
    add(softBox({ lo: [xc - SW / 2, 0.035, ZB], hi: [xc + SW / 2, BACK_TOP, -0.20], r: { x: [0.03, 0.03], y: [0.02, 0.105], z: [0.05, 0.10] }, step: [0.08, 0.019, 0.14], ne: 4, skip: ['y-'],
      deform: (P, N, U) => {
        const z0 = P.z, w = sstep(-0.42, -0.21, z0); // 0 at rear, 1 at the front face
        // rear upright, top leans in slightly
        P.z += 0.025 * sstep(0.55, 1.0, P.y) * (1 - w);
        // front profile: lean back, lumbar bulge, seam crease, headrest roll
        const yy = Math.min(P.y, 0.985);
        P.z += (frontZ(yy) + 0.20) * w + lean * sstep(0.4, 1, P.y) * w;
        // pillowy: front face domed across the width, more toward the middle
        const dome = (1 - U[0] ** 4);
        P.z += w * dome * (0.024 * Math.exp(-(((P.y - 0.87) / 0.1) ** 2)) + 0.018 * Math.exp(-(((P.y - 0.57) / 0.12) ** 2)));
        // the crease is pulled deeper in the middle by the seam tape
        P.z -= w * 0.008 * dome * Math.exp(-(((P.y - 0.738) / 0.014) ** 2));
        // V-shaped split between backs: top front corners pulled apart
        const sx = Math.sign(P.x - xc);
        P.x -= sx * w * (0.013 * sstep(0.74, 1.0, P.y) + 0.006) * sstep(0.7, 1.0, Math.abs(U[0]));
        // headrest top slightly convex in plan + crowned
        if (N.y > 0.3) P.y += 0.008 * dome * N.y;
        // horizontal compression wrinkles on the lumbar zone
        const lm = Math.max(0, 1 - (U[0] / 0.8) ** 2) * sstep(0.47, 0.53, P.y) * (1 - sstep(0.64, 0.7, P.y));
        const ph = P.y * 75 + 4 * fbm(P.x * 4, si * 1.7, 0) + si * 2 + 2 * U[0] * U[0];
        P.z -= w * 0.004 * lm * Math.pow(Math.max(0, Math.sin(ph)), 5) * (0.4 + fbm(P.x * 6 + si, P.y * 3, 1));
        // diagonal tension folds from the seam corners
        for (const s2 of [-1, 1]) {
          const cx = xc + s2 * 0.22, dx = (P.x - cx) * s2, dy = P.y - 0.725;
          const d = Math.hypot(dx, dy), along = Math.abs(dx + dy * 1.1) / 1.48;
          P.z -= w * 0.0022 * Math.max(0, Math.cos(along * 95)) * Math.exp(-d / 0.06) * (dx < 0.02 ? 1 : 0.3);
        }
        // headrest pillow ripples
        P.z += w * 0.0012 * Math.sin(P.x * 38 + P.y * 13 + si) * sstep(0.76, 0.85, P.y);
        // rear panel stays fairly flat but softly bowed
        if (N.z < -0.5) P.z -= 0.006 * (1 - U[0] ** 4) * (1 - U[1] ** 4);
      },
    }), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * mottle(x, y, z);
      if (y > 0.745 && nz > -0.3) m *= 1.025; // headrest panel pile runs the other way
      if (ny > 0.4) m *= 1.02;
      return m;
    });
  });

  // ------------------------------------------------------------------ arms: upholstered box body + separate padded pillow top (track arm)
  const ARMZ0 = ZB, ARMZ1 = 0.462;
  const AR_TOP = 0.612;
  [-1, 1].forEach((s) => {
    const pl = pile();
    const flip = (g) => { if (s < 0) { g.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.index.needsUpdate = true; smoothNormals(g); } return g; };
    // body
    const body = softBox({ lo: [IN, 0.022, ARMZ0], hi: [IN + ARM, 0.50, ARMZ1], r: { x: 0.028, y: [0.012, 0.03], z: [0.035, 0.05] }, step: [0.06, 0.055, 0.1], ne: 5, skip: ['y+', 'y-'],
      deform: (P, N, U) => {
        const zz = (P.z - ARMZ0) / (ARMZ1 - ARMZ0);
        const vy = clamp((P.y - 0.02) / 0.48, 0, 1);
        if (N.x > 0.6) { // outer side: soft bulge + slight inward taper at the bottom
          P.x += 0.009 * Math.sin(Math.PI * vy) * Math.sin(Math.PI * clamp(zz, 0, 1)) ** 0.5 - 0.010 * (1 - vy) ** 1.5;
        }
        if (N.x < -0.6) { // inner side: bulge and creases into the seat
          P.x -= 0.007 * Math.sin(Math.PI * clamp((P.y - 0.25) / 0.25, 0, 1)) * Math.sin(Math.PI * clamp(zz, 0, 1)) ** 0.5;
          if (P.y < 0.5 && P.y > 0.4) P.x += 0.0025 * Math.max(0, Math.sin(P.z * 55 + P.y * 30)) ** 2;
        }
        if (N.z > 0.85) P.z += 0.007 * (1 - U[0] ** 2) * (1 - U[1] ** 4); // front panel slightly convex
        // welt ridge where the front panel meets the sides
        if (N.z > 0.15 && Math.abs(N.y) < 0.6) { const a = Math.atan2(Math.abs(N.x), N.z); const r = 0.0032 * Math.exp(-(((a - 0.78) / 0.13) ** 2)); P.x += N.x * r; P.z += N.z * r; }
        if (N.z < -0.6) P.z -= 0.004 * (1 - U[0] ** 2) * (1 - U[1] ** 2);
        // seam puckering along the welt
        P.z += 0.0006 * Math.sin(P.y * 314) * Math.max(0, N.z) * sstep(0.85, 0.95, Math.abs(U[0]));
      },
    });
    add(flip(body), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * mottle(x, y, z);
      if (nz > 0.15 && Math.abs(ny) < 0.6) { const a = Math.atan2(Math.abs(nx), nz); m *= 1 + 0.05 * Math.exp(-(((a - 0.78) / 0.12) ** 2)); }
      if (nz > 0.85) m *= 0.98;
      return m;
    });
    // pillow top: a stuffed loaf that overhangs toward the seat and past the front of the body
    const top = softBox({ lo: [IN - 0.028, 0.452, ARMZ0 + 0.005], hi: [IN + ARM + 0.012, AR_TOP, ARMZ1 + 0.022], r: { x: [0.07, 0.06], y: [0.045, 0.072], z: [0.05, 0.075] }, step: [0.05, 0.04, 0.085], ne: 5, skip: ['y-'],
      deform: (P, N, U) => {
        const zz = (P.z - ARMZ0) / (ARMZ1 - ARMZ0);
        // stuffed crown
        P.y += 0.011 * Math.max(0, N.y) * (1 - U[0] ** 2) * Math.sin(Math.PI * clamp(zz * 1.03, 0, 1)) ** 0.25;
        // sides bulge out
        if (Math.abs(N.x) > 0.5) P.x += Math.sign(N.x) * 0.006 * (1 - U[1] ** 2) * Math.sin(Math.PI * clamp(zz, 0, 1)) ** 0.3;
        // front end pillowy
        if (N.z > 0.5) P.z += 0.008 * (1 - U[0] ** 2) * (1 - U[1] ** 2);
        // bottom sinks onto the body (compressed)
        if (N.y < -0.5) P.y += 0.004 * (1 - U[0] ** 2);
        // double-needle topstitch dip along the top seam line (around the top panel)
        const ty = Math.max(0, N.y), ed = Math.max(Math.abs(U[0]), 0);
        P.y -= 0.0012 * ty * Math.exp(-(((ed - 0.62) / 0.03) ** 2));
        // seam pucker + soft random stuffing
        P.y += 0.0006 * Math.sin(P.z * 300) * ty;
        const d = 0.003 * (fbm(P.x * 9, P.y * 9 + 4, P.z * 9) - 0.5); P.x += N.x * d; P.y += N.y * d; P.z += N.z * d;
      },
    });
    add(flip(top), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * 1.015 * mottle(x, y, z);
      if (z > 0.3) m *= 1 + 0.045 * sstep(0.3, 0.47, z) * Math.max(0, ny); // burnished arm front tops
      const ed = (Math.abs(Math.abs(x) - (IN + ARM / 2 - 0.008)) / (ARM / 2 + 0.02));
      if (ny > 0.5) m *= 1 - 0.06 * Math.exp(-(((ed - 0.62) / 0.025) ** 2)); // topstitch line
      return m;
    });
  });

  // power cable from the left end, lying on the floor
  {
    const pts = [[-IN - ARM + 0.02, 0.03, -0.36], [-IN - ARM - 0.006, 0.012, -0.37], [-IN - ARM - 0.012, 0.003, -0.39], [-IN - ARM - 0.02, 0.003, -0.43], [-IN - ARM - 0.012, 0.003, -0.47], [-IN - ARM + 0.01, 0.003, -0.495], [-IN - ARM + 0.06, 0.003, -0.505]].map((p) => new V3(...p));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.0025, 5, false), 'cable', () => 1);
  }
  // hidden plastic feet
  for (const fx of [-IN + 0.08, -SW / 2, SW / 2, IN - 0.08]) for (const fz of [0.36, -0.38]) {
    const g = new THREE.BoxGeometry(0.06, 0.026, 0.06); g.translate(fx, 0.013, fz); add(g, 'plastic', () => 1);
  }
  for (const s of [-1, 1]) for (const fz of [0.36, -0.38]) { const g = new THREE.BoxGeometry(0.06, 0.024, 0.06); g.translate(s * (IN + ARM / 2), 0.012, fz); add(g, 'plastic', () => 1); }
  // power-button plate on the outer side of the right arm near the front
  {
    const x0 = IN + ARM - 0.002;
    const g = new RoundedBoxGeometry(0.008, 0.032, 0.07, 2, 0.003); g.translate(x0 - 0.001, 0.40, 0.33); add(g, 'plastic', () => 1);
    for (const dz of [-0.018, 0.018]) { const b = new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 14); b.rotateZ(Math.PI / 2); b.translate(x0 + 0.004, 0.40, 0.33 + dz); add(b, 'button', () => 1); }
  }

  // ------------------------------------------------------------------ clutter (soft cushions)
  function pillow(o) {
    const { w, h, t } = o;
    return softBox({ lo: [-w / 2, -h / 2, -t / 2], hi: [w / 2, h / 2, t / 2], r: { x: 0.04, y: 0.04, z: t / 2 - 0.002 }, step: o.step || 0.075, ne: 3, uvFn: o.uvFn,
      deform: (P, N, U) => {
        const f = Math.pow(Math.max(0, 1 - U[0] * U[0]), 0.8) * Math.pow(Math.max(0, 1 - U[1] * U[1]), 0.8);
        P.z *= 0.12 + 0.88 * f;
        const ce = (U[0] * U[0]) * (U[1] * U[1]); P.x *= 1 - 0.05 * ce; P.y *= 1 - 0.05 * ce;
        P.x *= 1 - 0.03 * (1 - U[1] * U[1]) * U[0] * U[0]; P.y *= 1 - 0.03 * (1 - U[0] * U[0]) * U[1] * U[1];
        const cw = Math.max(Math.abs(U[0]), Math.abs(U[1]));
        P.z += Math.sign(P.z) * 0.003 * Math.sin(Math.atan2(U[1], U[0]) * 9 + (o.ph || 0)) * sstep(0.6, 0.95, cw);
        P.z += Math.sign(P.z) * (fbm(P.x * 8 + (o.ph || 0), P.y * 8, 0) - 0.5) * 0.01;
        if (o.squash) o.squash(P, U);
      },
      matrix: o.matrix,
    });
  }
  const mk = (pos, rot, order = 'XYZ') => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, order)), new V3(1, 1, 1));
  // blue rectangular cushion lying across the left seat
  add(pillow({ w: 0.62, h: 0.36, t: 0.15, ph: 1, matrix: mk([-SW - 0.02, 0.475, 0.10], [-Math.PI / 2 + 0.12, 0, 0.12]),
    squash: (P) => { if (P.z < 0) P.z *= 0.55; } }), 'blue', (x, y, z) => mottle(x, y, z));
  // striped throw pillow leaning on the back between left and middle seats
  add(pillow({ w: 0.46, h: 0.44, t: 0.19, ph: 2, uvFn: (P) => [P.x / 0.46, (P.y + 0.22) / 0.44 + 0.012 * Math.sin(P.x * 9 + 1) + 0.006 * Math.sin(P.x * 23)], matrix: mk([-SW / 2 + 0.05, 0.66, 0.0], [-0.36, 0.12, 0.10]),
    squash: (P, U) => { if (P.z < 0) P.z *= 0.7; P.z += 0.03 * Math.max(0, U[1]) ** 2 - 0.015 * Math.max(0, -U[1]); P.z -= 0.01 * Math.exp(-((U[0] - 0.2) ** 2 + (U[1] + 0.1) ** 2) * 6) * (P.z > 0 ? 1 : 0); } }), 'stripe', () => 1);
  // dark green velvet cushion in the right corner
  add(pillow({ w: 0.42, h: 0.40, t: 0.18, ph: 3, matrix: mk([SW + 0.10, 0.655, -0.01], [-0.34, -0.45, -0.10]) }), 'green', (x, y, z) => mottle(x, y, z));

  // ------------------------------------------------------------------ global stuffing softness (low-frequency surface undulation)
  for (const part of parts) {
    if (!['fabric', 'blue', 'green', 'stripe', 'black'].includes(part.mat)) continue;
    const g = part.geo, p = g.attributes.position.array, n = g.attributes.normal.array;
    const amp = part.mat === 'fabric' ? 0.004 : 0.006;
    for (let i = 0; i < p.length; i += 3) {
      const d = amp * (fbm(p[i] * 9 + 3, p[i + 1] * 9, p[i + 2] * 9, 2) - 0.5) * 2;
      p[i] += n[i] * d; p[i + 1] += n[i + 1] * d; p[i + 2] += n[i + 2] * d;
    }
    smoothNormals(g);
  }

  // ------------------------------------------------------------------ vertex colours + baked ambient occlusion
  const VS = 0.01, BX0 = -1.3, BY0 = -0.03, BZ0 = -0.62, NX = Math.ceil(2.6 / VS), NY = Math.ceil(1.15 / VS), NZ = Math.ceil(1.25 / VS);
  let occ = new Uint8Array(NX * NY * NZ);
  const vid = (x, y, z) => { const i = Math.floor((x - BX0) / VS), j = Math.floor((y - BY0) / VS), k = Math.floor((z - BZ0) / VS); if (i < 0 || j < 0 || k < 0 || i >= NX || j >= NY || k >= NZ) return -1; return (k * NY + j) * NX + i; };
  for (const { geo, mat } of parts) {
    if (mat === 'piping' || mat === 'cable') continue;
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
  const dirs = []; { const n = 40, ga = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y); dirs.push([Math.cos(ga * i) * r, y, Math.sin(ga * i) * r]); } }
  const isOcc = (x, y, z) => { if (y < 0) return true; const v = vid(x, y, z); return v >= 0 && occ[v] === 1; };
  for (const part of parts) {
    const g = part.geo, p = g.attributes.position.array, n = g.attributes.normal.array, cnt = p.length / 3, col = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
      let m = part.col ? part.col(x, y, z, nx, ny, nz) : 1;
      if (part.mat === 'fabric' && nz < -0.3) m *= 1 + 0.32 * sstep(0.3, 0.9, -nz); // rear panels: same cloth, slightly lighter pile tone
      let sum = 0, wsum = 0;
      const sx = x + nx * 0.02, sy = y + ny * 0.02, sz = z + nz * 0.02;
      for (const d of dirs) {
        const c = d[0] * nx + d[1] * ny + d[2] * nz; if (c < 0.3) continue;
        let hit = 0;
        for (let t = 0; t < 0.25; t += 0.008) { if (isOcc(sx + d[0] * t, sy + d[1] * t, sz + d[2] * t)) { hit = 1 - t / 0.3; break; } }
        sum += hit * c; wsum += c;
      }
      const ao = 1 - 0.6 * (wsum > 0 ? sum / wsum : 0);
      // floor contact darkening
      const fl = 1 - 0.4 * Math.exp(-Math.max(0, y) / 0.025) * (ny < 0.5 ? 1 : 0.3);
      m *= Math.pow(ao, 1.15) * fl;
      col[i * 3] = m; col[i * 3 + 1] = m; col[i * 3 + 2] = m;
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }

  // ------------------------------------------------------------------ merge per material
  const byMat = {};
  for (const { geo, mat } of parts) {
    let gg = geo.index ? geo : geo;
    for (const k of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) gg.deleteAttribute(k);
    (byMat[mat] = byMat[mat] || []).push(gg);
  }
  for (const [k, list] of Object.entries(byMat)) {
    const merged = mergeGeometries(list, false);
    const mesh = new THREE.Mesh(merged, mats[k]); mesh.castShadow = mesh.receiveShadow = true; mesh.name = k;
    group.add(mesh);
  }
  return group;
}
