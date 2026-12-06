// Three-seat grey-brown microfibre power-recliner sofa (procedural, metres, front = +z).
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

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
  // Closed 2D path (array of [x,y]) resampled to points. Segments: {line:[x,y]} or {arc:[cx,cy,r,a0,a1]}
  function samplePath(start, segs, stepLine, stepArc) {
    const pts = [start.slice()]; let cur = start.slice();
    for (const s of segs) {
      if (s.line) { const [x, y] = s.line, L = Math.hypot(x - cur[0], y - cur[1]), n = Math.max(1, Math.round(L / (s.step || stepLine))); for (let i = 1; i <= n; i++) pts.push([cur[0] + (x - cur[0]) * i / n, cur[1] + (y - cur[1]) * i / n]); cur = [x, y]; }
      else { const [cx, cy, r, a0, a1] = s.arc, L = Math.abs(a1 - a0) * r, n = Math.max(2, Math.round(L / (s.step || stepArc))); for (let i = 1; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } cur = pts[pts.length - 1].slice(); }
    }
    const f = pts[0], l = pts[pts.length - 1]; if (Math.hypot(f[0] - l[0], f[1] - l[1]) < 1e-6) pts.pop();
    return pts;
  }
  // Extrude a closed (star-shaped about c) 2D profile along z, with bevelled, slightly domed end caps.
  function softExtrude(o) {
    const prof = o.profile, M = prof.length, c = o.center, z0 = o.z0, z1 = o.z1, b = o.bevel;
    // outward 2D normals
    const n2 = prof.map((p, i) => { const a = prof[(i - 1 + M) % M], q = prof[(i + 1) % M]; const tx = q[0] - a[0], ty = q[1] - a[1]; const l = Math.hypot(tx, ty) || 1; return [ty / l, -tx / l]; });
    // ensure outward (compare with centre direction)
    let sgn = 0; for (let i = 0; i < M; i++) sgn += n2[i][0] * (prof[i][0] - c[0]) + n2[i][1] * (prof[i][1] - c[1]); if (sgn < 0) n2.forEach((n) => { n[0] = -n[0]; n[1] = -n[1]; });
    const rings = []; // each ring: {s (scale toward centre), off (inset), z, cap}
    const capN = o.capRings || 6, bevN = o.bevelRings || 4;
    for (let i = capN; i >= 1; i--) rings.push({ s: i / capN * 0, t: i / capN, off: b, z: z0, cap: -1 });
    for (let i = 0; i <= bevN; i++) { const a = i / bevN * Math.PI / 2; rings.push({ t: 0, off: b * (1 - Math.sin(a)), z: z0 + b - b * Math.cos(a), cap: 0 }); }
    const nz = Math.max(1, Math.ceil((z1 - z0 - 2 * b) / (o.zstep || 0.04)));
    for (let i = 1; i < nz; i++) rings.push({ t: 0, off: 0, z: z0 + b + (z1 - z0 - 2 * b) * i / nz, cap: 0 });
    for (let i = 0; i <= bevN; i++) { const a = i / bevN * Math.PI / 2; rings.push({ t: 0, off: b * (1 - Math.cos(a)), z: z1 - b + b * Math.sin(a), cap: 0 }); }
    for (let i = 1; i <= capN; i++) rings.push({ t: i / capN, off: b, z: z1, cap: 1 });
    const pos = [], uv = [], idx = [];
    const P = new V3();
    const per = []; let acc = 0; for (let i = 0; i < M; i++) { per.push(acc); const q = prof[(i + 1) % M]; acc += Math.hypot(q[0] - prof[i][0], q[1] - prof[i][1]); }
    for (const r of rings) {
      for (let i = 0; i < M; i++) {
        let x = prof[i][0] - n2[i][0] * r.off, y = prof[i][1] - n2[i][1] * r.off;
        const k = 1 - fade(r.t) * 0.999; // shrink toward centre on caps
        if (r.cap) { const hy = o.capSpan || 0, tx = c[0], ty = clamp(y, c[1] - hy, c[1] + hy); x = tx + (x - tx) * (1 - r.t); y = ty + (y - ty) * (1 - r.t); }
        P.set(x, y, r.z);
        const info = { i, t: r.t, cap: r.cap, n2: n2[i], s: per[i], ring: r };
        if (o.deform) o.deform(P, info);
        pos.push(P.x, P.y, P.z);
        if (r.cap) uv.push(x, y); else uv.push(per[i], r.z);
        void k;
      }
    }
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < M; i++) {
      const A = r * M + i, B = r * M + (i + 1) % M, C = (r + 1) * M + (i + 1) % M, D = (r + 1) * M + i;
      idx.push(A, B, C, A, C, D);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    // fix winding: check a side quad normal against outward
    g.computeVertexNormals();
    const midRing = Math.floor(rings.length / 2) * M, nrm = g.attributes.normal;
    let dot = 0; for (let i = 0; i < M; i++) dot += nrm.getX(midRing + i) * n2[i][0] + nrm.getY(midRing + i) * n2[i][1];
    if (dot < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); }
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
      let c = (opt.base || 0.92) + v * (opt.contrast || 0.22);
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
  const fab = makeFabricMaps(512, { cell: 4, grid: 0.06, weave: 0.6, normal: 1.3, streaks: 700, contrast: 0.12 });
  const knit = makeFabricMaps(256, { cell: 3, grid: 0.25, weave: 2.5, normal: 3, contrast: 0.2 });
  const TILE = 0.12; // metres per texture tile
  const rep = (t, s) => { const c = t.clone(); c.repeat.set(1 / s, 1 / s); c.needsUpdate = true; return c; };

  function stripeMap() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d');
    const cols = ['#d23e62', '#ea7a33', '#6a3f86', '#8e8d90', '#e0507a', '#f09a3e', '#4f3a72', '#c2bcb8', '#c83457', '#f0a95a'];
    let y = 0, k = 0; while (y < 512) { const hgt = 18 + ((k * 37) % 23); g.fillStyle = cols[k % cols.length]; g.fillRect(0, y, 64, hgt); y += hgt; k++; }
    const im = g.getImageData(0, 0, 64, 512); for (let i = 0; i < im.data.length; i += 4) { const n = (Math.random() - 0.5) * 18; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }

  // ------------------------------------------------------------------ materials
  // Upholstery: matte brushed microfibre, mid grey with a slight warm cast. Barely any specular, faint velvety sheen.
  const mats = {
    fabric: new THREE.MeshPhysicalMaterial({ color: 0x625f5b, map: rep(fab.map, TILE), normalMap: rep(fab.nrm, TILE), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.97, sheen: 0.18, sheenColor: new THREE.Color(0x6e6a66), sheenRoughness: 0.9, specularIntensity: 0.08, vertexColors: true }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.55, vertexColors: true }),
    blue: new THREE.MeshPhysicalMaterial({ color: 0x3a5076, map: rep(fab.map, 0.08), normalMap: rep(fab.nrm, 0.08), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.9, sheen: 0.35, sheenColor: new THREE.Color(0x5d6f8e), sheenRoughness: 0.7, specularIntensity: 0.1, vertexColors: true }),
    stripe: new THREE.MeshPhysicalMaterial({ color: 0xf2f2f2, map: stripeMap(), normalMap: rep(knit.nrm, 0.05), normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.95, sheen: 0.2, sheenColor: new THREE.Color(0xdddddd), sheenRoughness: 0.8, specularIntensity: 0.1, vertexColors: true }),
    green: new THREE.MeshPhysicalMaterial({ color: 0x1b3a28, map: rep(fab.map, 0.1), roughness: 0.8, sheen: 0.8, sheenColor: new THREE.Color(0x426f52), sheenRoughness: 0.45, specularIntensity: 0.15, vertexColors: true }),
    black: new THREE.MeshPhysicalMaterial({ color: 0x1c1c1e, map: rep(knit.map, 0.04), normalMap: rep(knit.nrm, 0.04), normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.95, sheen: 0.5, sheenColor: new THREE.Color(0x44454a), sheenRoughness: 0.6, specularIntensity: 0.1, side: THREE.DoubleSide, vertexColors: true }),
    cable: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.4, vertexColors: true }),
  };
  const parts = []; // {geo, mat, col(x,y,z,nx,ny,nz)->mult}
  const add = (geo, mat, col) => { parts.push({ geo, mat, col }); return geo; };

  // ------------------------------------------------------------------ dimensions
  const W = 2.15, ARM = 0.265, IN = 0.805; // inner half width
  const SW = (2 * IN) / 3; // seat width
  const ZF = 0.49;
  const seatX = [-SW, 0, SW];
  const pile = () => 0.97 + rnd() * 0.06; // per-panel pile-direction shade
  const mottle = (x, y, z) => 1 + (fbm(x * 5, y * 5, z * 5, 3) - 0.5) * 0.07 + (vnoise(x * 1.7 + 9, y * 1.7, z * 1.7) - 0.5) * 0.05;
  void W;

  // ------------------------------------------------------------------ base / plinth (continuous fabric box between the arms)
  add(softBox({ lo: [-IN, 0.022, -0.46], hi: [IN, 0.30, 0.455], r: { x: 0.02, y: [0.012, 0.02], z: 0.02 }, step: [0.2, 0.06, 0.2], ne: 3, skip: ['y+', 'y-'],
  }), 'fabric', (x, y, z) => 0.97 * mottle(x, y, z) * (y < 0.035 ? 0.7 : 1));
  // rear panel of the base, up to just below the back units
  add(softBox({ lo: [-IN - 0.005, 0.03, -0.478], hi: [IN + 0.005, 0.60, -0.40], r: { x: 0.02, y: [0.015, 0.04], z: 0.02 }, step: [0.14, 0.1, 0.1], ne: 2, skip: ['z+', 'y-'],
    deform: (P, N, U) => { if (N.z < -0.5) P.z -= 0.005 * (1 - U[0] ** 8) * (1 - U[1] * U[1]); },
  }), 'fabric', (x, y, z) => 0.96 * mottle(x, y, z));
  // footrest flaps: almost flush with the seat nose, one soft upholstered face per seat, separated only by hairline splits
  seatX.forEach((xc, si) => {
    const pl = pile();
    add(softBox({ lo: [si === 0 ? -IN - 0.008 : xc - SW / 2 + 0.0012, 0.034, 0.43], hi: [si === 2 ? IN + 0.008 : xc + SW / 2 - 0.0012, 0.262, 0.484], r: { x: 0.008, y: [0.02, 0.012], z: [0, 0.012] }, step: [0.05, 0.04, 0.05], ne: 3, skip: ['z-'],
      deform: (P, N, U) => { if (N.z > 0.3) { P.z += 0.003 * (1 - U[0] ** 4) * (1 - U[1] ** 4) + 0.0008 * Math.sin(P.x * 37 + si * 2) * (1 - U[1] * U[1]); } },
    }), 'fabric', (x, y, z) => pl * mottle(x, y, z) * (0.95 + 0.05 * sstep(0.03, 0.12, y)));
  });

  // ------------------------------------------------------------------ seat: one long cushion top with faint stitched divisions
  {
    const pls = seatX.map(() => pile());
    add(softBox({ lo: [-IN - 0.012, 0.266, -0.34], hi: [IN + 0.012, 0.442, ZF], r: { x: 0.006, y: [0.012, 0.05], z: [0.03, 0.075] }, step: [0.034, 0.06, 0.036], ne: 5, skip: ['y-', 'x-', 'x+', 'z-'],
      deform: (P, N) => {
        const up = Math.max(0, N.y), fz = Math.max(0, N.z);
        const si = P.x < -SW / 2 ? 0 : P.x > SW / 2 ? 2 : 1, xc = seatX[si], ux = (P.x - xc) / (SW / 2);
        const uz = (P.z - 0.075) / 0.415; // -1 back .. 1 front
        // crown of each seat (higher in the middle)
        P.y += 0.016 * up * (1 - ux * ux * 0.85) * (1 - Math.max(0, uz) ** 6 * 0.5) * (1 - Math.max(0, -uz) ** 2 * 0.6);
        // nose bulges forward between the divisions
        P.z += 0.009 * fz * (1 - ux * ux * 0.8);
        // stitched division lines at the seat boundaries (top and down the nose)
        for (const b of [-SW / 2, SW / 2]) { const g = Math.exp(-(((P.x - b) / 0.014) ** 2)); P.y -= up * 0.008 * g; P.z -= fz * 0.007 * g; }
        // sitting dips: the left (window) seat is used most
        const used = si === 0 ? 1 : si === 1 ? 0.55 : 0.4;
        const dx = P.x - xc, dz = P.z - 0.13, r2 = (dx / 0.17) ** 2 + (dz / 0.2) ** 2;
        P.y -= up * 0.02 * used * Math.exp(-r2);
        // shallow radial creases around the dip
        const ang = Math.atan2(dz, dx), rr = Math.sqrt(r2);
        P.y -= up * 0.0018 * used * Math.max(0, Math.sin(ang * 6 + fbm(P.x * 9, 0, P.z * 9) * 4)) ** 3 * sstep(0.6, 1.1, rr) * (1 - sstep(1.4, 2.3, rr));
        // nose sags a little in front of the used seat
        if (fz > 0.2) P.y -= 0.006 * used * Math.exp(-((dx / 0.2) ** 2)) * fz;
        // fine wrinkles where the seat meets the inner arm
        const da = IN - Math.abs(P.x);
        if (da < 0.06) P.y -= up * 0.0025 * Math.max(0, Math.sin(P.z * 55 + P.x * 15)) ** 2 * (1 - da / 0.06);
        // uneven stuffing
        P.y += up * 0.004 * (fbm(P.x * 6 + 3, 0, P.z * 6) - 0.5);
        // pulled down at the back where it tucks under the back cushions
        P.y -= up * 0.024 * sstep(-0.04, -0.22, P.z);
        // fabric pulled toward the back: faint fore-aft tension lines
        P.y -= up * 0.0012 * Math.max(0, Math.sin(P.x * 70 + fbm(P.x * 3, 1, P.z * 3) * 6)) ** 4 * sstep(0.0, -0.2, P.z);
      },
    }), 'fabric', (x, y, z, nx, ny, nz) => {
      const si = x < -SW / 2 ? 0 : x > SW / 2 ? 2 : 1, xc = seatX[si];
      let m = pls[si] * mottle(x, y, z);
      if (si === 0) m *= 1 + 0.07 * Math.exp(-(((x - xc) / 0.18) ** 2 + ((z - 0.13) / 0.2) ** 2)); // crushed pile reads lighter
      if (z > 0.42 && ny < 0.9) m *= 1 - 0.07 * sstep(0.6, 0.8, fbm(x * 12, y * 12, 3.1, 2)); // faint smudges on the nose
      return m;
    });
  }

  // ------------------------------------------------------------------ backs: one tall unit per seat (headrest roll over a lumbar body)
  const tilt = -0.12, pivY = 0.42, pivZ = -0.30;
  const backM = new THREE.Matrix4().makeTranslation(0, pivY, pivZ).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeTranslation(0, -pivY, -pivZ));
  const BH = SW / 2 + 0.0015; // half width of each back unit (units touch)
  seatX.forEach((xc, si) => {
    const pl = pile(), pl2 = pl * (0.97 + rnd() * 0.05);
    // rear shell (lower part of each unit's rear face; the headrest continues it upward)
    add(softBox({ lo: [xc - BH, 0.30, -0.421], hi: [xc + BH, 0.80, -0.27], r: { x: 0.035, y: [0.02, 0.03], z: [0.02, 0.02] }, step: [0.08, 0.08, 0.08], ne: 3, skip: ['y-', 'z+'], matrix: backM,
      deform: (P, N, U) => { if (N.z < -0.5) P.z -= 0.004 * (1 - U[0] ** 4) * (1 - U[1] ** 4); },
    }), 'fabric', (x, y, z) => pl * mottle(x, y, z));
    // lumbar / body cushion
    add(softBox({ lo: [xc - BH, 0.37, -0.34], hi: [xc + BH, 0.735, -0.09], r: { x: 0.04, y: [0.07, 0.06], z: [0.03, 0.08] }, step: [0.045, 0.024, 0.1], ne: 4, skip: ['z-', 'y-'], matrix: backM,
      deform: (P, N, U) => {
        const fz = Math.max(0, N.z);
        const vy = (P.y - 0.37) / 0.365; // 0 bottom .. 1 top
        const prof = Math.sin(Math.PI * clamp(vy * 0.9 + 0.05, 0, 1)) ** 0.8;
        P.z += fz * (0.03 * (1 - U[0] * U[0]) ** 0.6 * prof + 0.006);
        // soft horizontal compression folds where people lean
        const wmask = Math.max(0, 1 - (U[0] / 0.8) ** 2) * sstep(0.12, 0.3, vy) * (1 - sstep(0.62, 0.8, vy));
        const ph = P.y * 48 + 3 * fbm(P.x * 3, si * 1.7, 0) + si * 2 + 1.2 * (U[0] * U[0]);
        P.z -= fz * 0.0035 * wmask * (0.5 + 0.5 * Math.sin(ph)) ** 3 * (0.4 + fbm(P.x * 5 + si, P.y * 3, 1));
        // tension folds from the upper corners
        for (const sx of [-1, 1]) {
          const cx = xc + sx * 0.23, dx = (P.x - cx) * sx, dy = P.y - 0.69;
          const d = Math.hypot(dx, dy), along = Math.abs(dx + dy * 1.1) / 1.48;
          P.z -= fz * 0.002 * (0.5 + 0.5 * Math.cos(along * 70)) ** 2 * Math.exp(-d / 0.07) * (dx < 0.02 ? 1 : 0.3);
        }
        // tucks in at the top, under the headrest fold
        P.z -= 0.014 * sstep(0.84, 1.0, vy) * fz;
      },
    }), 'fabric', (x, y, z) => pl2 * mottle(x, y, z));
    // headrest roll: full bolster, rear face continues the shell
    add(softBox({ lo: [xc - BH, 0.70, -0.4245], hi: [xc + BH, 1.02, -0.14], r: { x: 0.045, y: [0.05, 0.11], z: [0.018, 0.10] }, step: [0.045, 0.04, 0.06], ne: 4, skip: ['y-'], matrix: backM,
      deform: (P, N, U) => {
        const fz = Math.max(0, N.z), up = Math.max(0, N.y);
        P.z += fz * 0.024 * (1 - U[0] * U[0]) ** 0.7 * (1 - U[1] * U[1] * 0.6);
        P.y += up * 0.012 * (1 - U[0] * U[0]); // convex top
        P.z += up * 0.01 * (1 - U[0] * U[0]) * Math.max(0, U[2]);
        // bottom of the roll folds into the horizontal crease
        P.z -= 0.016 * sstep(-0.5, -1, U[1]) * fz;
        // faint pillow waviness
        P.z += fz * 0.0012 * Math.sin(P.x * 31 + P.y * 13 + si);
      },
    }), 'fabric', (x, y, z, nx, ny) => pl * mottle(x, y, z) * (1 + 0.025 * Math.max(0, ny)));
  });

  // ------------------------------------------------------------------ arms: modern track arms with a thick padded pillow top
  [-1, 1].forEach((s) => {
    const pl = pile(), pl2 = pl * (0.97 + rnd() * 0.05);
    const x0 = IN + 0.004, x1 = IN + ARM, xm = (x0 + x1) / 2;
    const mir = (g) => { if (s > 0) return g; g.scale(-1, 1, 1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.index.needsUpdate = true; return smoothNormals(g); };
    // arm body: near-rectangular box, softly rounded front, outer panel slightly bulged and tapering in at the bottom
    add(mir(softBox({ lo: [x0, 0.018, -0.47], hi: [x1, 0.50, 0.47], r: { x: [0.02, 0.03], y: [0.012, 0.02], z: [0.03, 0.055] }, step: [0.06, 0.06, 0.09], ne: 3, skip: ['y+'],
      deform: (P, N, U) => {
        const vy = (P.y - 0.018) / 0.482, uz = U[2];
        if (N.x > 0.5) { P.x += 0.008 * Math.sin(Math.PI * clamp(vy, 0, 1)) * (1 - uz ** 6) - 0.01 * (1 - vy); }
        if (N.x < -0.5) { P.x -= 0.005 * Math.sin(Math.PI * clamp((vy - 0.5) * 2, 0, 1)) * (1 - uz ** 6); if (vy > 0.85) P.x += 0.002 * Math.max(0, Math.sin(P.z * 50)) * sstep(0.85, 1, vy); }
        if (N.z > 0.5) { P.z += 0.008 * (1 - U[0] ** 2) * Math.sin(Math.PI * clamp(vy, 0, 1)); }
        // welt seam outlining the front face: shallow groove just inside the rounded vertical edges
        if (P.z > 0.38) { const ex = Math.abs(U[0]); const g = Math.exp(-(((ex - 0.86) / 0.035) ** 2)); P.z -= 0.003 * g * Math.max(0, N.z); }
      },
    })), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * mottle(x, y, z);
      if (nz > 0.5) m *= 0.985; // front panel pile runs a different way
      return m;
    });
    // pillow top: rounded loaf overhanging toward the seat and slightly past the outer panel
    add(mir(softBox({ lo: [IN - 0.03, 0.455, -0.462], hi: [x1 + 0.014, 0.625, 0.478], r: { x: [0.07, 0.06], y: [0.035, 0.075], z: [0.05, 0.08] }, step: [0.045, 0.035, 0.06], ne: 4,
      deform: (P, N, U) => {
        const up = Math.max(0, N.y);
        // stuffed crown, flattening near the ends
        P.y += up * 0.012 * (1 - U[0] * U[0]) * (1 - U[2] ** 8);
        // sides bulge
        P.x += N.x * 0.006 * (1 - U[1] * U[1]) * (1 - U[2] ** 6);
        // front bulges
        if (N.z > 0.3) P.z += 0.008 * (1 - U[0] * U[0]) * (1 - U[1] * U[1]);
        // worn dip where forearms rest (front third)
        P.y -= up * 0.005 * Math.exp(-(((P.z - 0.25) / 0.14) ** 2)) * (1 - U[0] * U[0]);
        // seam puckering along the top/side seam lines
        const e = Math.abs(N.y - 0.55);
        P.y += 0.0007 * Math.sin(P.z * 300) * Math.exp(-((e / 0.12) ** 2));
        // underside pulled tight onto the body
        if (N.y < -0.5) P.y += 0.01;
      },
    })), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl2 * mottle(x, y, z);
      m *= 1 + 0.05 * sstep(0.25, 0.47, z) * Math.max(0, ny); // burnished arm front
      // double-needle topstitch rows along the seam where top panel turns down (darker thread line on lit fabric)
      const e = Math.abs(ny - 0.5);
      m *= 1 - 0.06 * Math.exp(-((e / 0.06) ** 2));
      return m;
    });
  });

  // power cable from the left end, lying on the floor
  {
    const pts = [[-IN - 0.05, 0.05, -0.30], [-IN - ARM - 0.005, 0.02, -0.32], [-IN - ARM - 0.04, 0.003, -0.33], [-IN - ARM - 0.07, 0.003, -0.40], [-IN - ARM - 0.06, 0.003, -0.47], [-IN - ARM - 0.02, 0.003, -0.52]].map((p) => new V3(...p));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.0025, 5, false), 'cable', () => 1);
  }
  // hidden plastic feet
  for (const fx of [-IN + 0.08, -SW / 2, SW / 2, IN - 0.08]) for (const fz of [0.40, -0.38]) {
    const g = new THREE.BoxGeometry(0.06, 0.024, 0.06); g.translate(fx, 0.012, fz); add(g, 'plastic', () => 1);
  }
  for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.05, 0.02, 0.8); g.translate(s * (IN + ARM / 2), 0.01, 0); add(g, 'plastic', () => 1); }
  // power-button plate on the outer side panel of the right arm near the front (3 buttons)
  {
    const g = softBox({ lo: [IN + ARM - 0.004, 0.344, 0.3275], hi: [IN + ARM + 0.0085, 0.376, 0.3925], r: 0.003, step: 0.03, ne: 2 }); add(g, 'plastic', () => 1);
    for (let k = 0; k < 3; k++) { const b = new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 10); b.rotateZ(Math.PI / 2); b.translate(IN + ARM + 0.0095, 0.36, 0.342 + k * 0.018); add(b, 'plastic', () => (k === 1 ? 1.6 : 1.25)); }
  }

  // ------------------------------------------------------------------ clutter
  function pillow(o) {
    const { w, h, t } = o;
    return softBox({ lo: [-w / 2, -h / 2, -t / 2], hi: [w / 2, h / 2, t / 2], r: { x: 0.04, y: 0.04, z: t / 2 - 0.002 }, step: o.step || 0.06, ne: 3, uvFn: o.uvFn,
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
  add(pillow({ w: 0.62, h: 0.36, t: 0.15, ph: 1, matrix: mk([-SW - 0.02, 0.495, 0.10], [-Math.PI / 2 + 0.14, 0, 0.12]),
    squash: (P) => { if (P.z < 0) P.z *= 0.55; } }), 'blue', (x, y, z) => mottle(x, y, z));
  // striped throw pillow leaning on the back between left and middle seats
  add(pillow({ w: 0.46, h: 0.44, t: 0.19, ph: 2, uvFn: (P) => [P.x / 0.46, (P.y + 0.22) / 0.44 + 0.012 * Math.sin(P.x * 9 + 1) + 0.006 * Math.sin(P.x * 23)], matrix: mk([-SW / 2 + 0.05, 0.665, -0.04], [-0.42, 0.12, 0.10]),
    squash: (P, U) => { if (P.z < 0) P.z *= 0.75; P.z += 0.035 * Math.max(0, U[1]) ** 2 - 0.015 * Math.max(0, -U[1]); P.z -= 0.01 * Math.exp(-((U[0] - 0.2) ** 2 + (U[1] + 0.1) ** 2) * 6) * (P.z > 0 ? 1 : 0); } }), 'stripe', () => 1);
  // dark green velvet cushion in the right corner
  add(pillow({ w: 0.42, h: 0.40, t: 0.18, ph: 3, matrix: mk([SW + 0.10, 0.66, -0.07], [-0.38, -0.5, -0.12]) }), 'green', (x, y, z) => mottle(x, y, z));

  // black fleece blanket, folded in four, draped over the right arm: a thick cloth slab following the arm, with sagging folds
  function thickDrape(path, z0, z1, nz, t, fn) {
    const sl = [0]; for (let i = 1; i < path.length; i++) sl.push(sl[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const total = sl[sl.length - 1], cols = path.length, rows = nz + 1;
    const outer = [], inner = [];
    for (let j = 0; j < rows; j++) {
      const v = j / nz, z = z0 + (z1 - z0) * v;
      for (let i = 0; i < cols; i++) {
        const [x, y] = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(cols - 1, i + 1)];
        const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty), n2 = [ty / tl, -tx / tl];
        const P = new V3(x, y, z); fn(P, n2, sl[i], total, v);
        // edges taper thinner (rolled hem)
        const ed = Math.min(1, Math.min(j, nz - j, i, cols - 1 - i) / 1.5);
        const tt = t * (0.45 + 0.55 * ed);
        outer.push([P.x, P.y, P.z]); inner.push([P.x - n2[0] * tt, P.y - n2[1] * tt, P.z]);
      }
    }
    const pos = [], idx = [];
    const pushGrid = (G, flip) => { const base = pos.length / 3; for (const p of G) pos.push(...p); for (let j = 0; j < nz; j++) for (let i = 0; i < cols - 1; i++) { const A = base + j * cols + i, B = A + 1, C = A + cols + 1, D = A + cols; if (flip) idx.push(A, C, B, A, D, C); else idx.push(A, B, C, A, C, D); } };
    pushGrid(outer, false); pushGrid(inner, true);
    const strip = (ids) => { const base = pos.length / 3; for (const k of ids) { pos.push(...outer[k]); pos.push(...inner[k]); } for (let q = 0; q < ids.length - 1; q++) { const A = base + q * 2; idx.push(A, A + 1, A + 3, A, A + 3, A + 2); } };
    const r0 = [], r1 = [], c0 = [], c1 = [];
    for (let i = 0; i < cols; i++) { r0.push(i); r1.push(nz * cols + i); }
    for (let j = 0; j < rows; j++) { c0.push(j * cols); c1.push(j * cols + cols - 1); }
    strip(r0); strip(r1); strip(c0); strip(c1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.map((v, k) => v).filter((v, k) => k % 3 !== 1), 2)); g.setIndex(idx);
    return smoothNormals(g);
  }
  {
    const xi = IN - 0.03, xo = IN + ARM + 0.014, rt = 0.072, yt = 0.637, off = 0.004;
    // cross-section: lies on the seat edge, climbs the inner face of the pillow top, over the crown, hangs down the outer side
    const path = samplePath([xi - 0.10, 0.462], [
      { line: [xi - 0.03, 0.466] }, { arc: [xi - 0.03, 0.466 + 0.03 + off, 0.03 + off, -Math.PI / 2, -0.1] },
      { line: [xi + off, yt - rt] }, { arc: [xi + rt, yt - rt, rt + off, Math.PI, Math.PI / 2] }, { line: [xo - rt, yt + off] },
      { arc: [xo - rt, yt - rt, rt + off, Math.PI / 2, 0] }, { line: [xo + off, 0.50] }, { line: [xo + off - 0.004, 0.30] },
    ], 0.02, 0.012);
    const g = thickDrape(path, -0.30, 0.06, 11, 0.03, (P, n2, s, total, v) => {
      const hang = sstep(total - 0.30, total, s), seat = 1 - sstep(0, 0.10, s);
      const fold = Math.sin(P.z * 26 + 1.3 + fbm(P.z * 4, s * 3, 0) * 2.5);
      const d = 0.0025 * Math.sin(P.z * 60 + s * 9) + 0.008 * (fbm(P.x * 8, P.y * 8, P.z * 8) - 0.5) + (0.03 * hang + 0.008 * seat) * fold + 0.012 * hang * Math.sin(P.z * 47 + s * 5);
      P.x += n2[0] * d; P.y += n2[1] * d;
      // hanging part gathers (narrower at the hem), hem uneven
      const zc = -0.12; P.z = zc + (P.z - zc) * (1 - 0.18 * hang);
      if (v === 0 || v === 1) P.z += (v ? 1 : -1) * 0.025 * (fbm(s * 5, v * 7, 0) - 0.5) * 2;
      if (s > total - 0.02) P.y += 0.07 * (fbm(P.z * 7, 2, 0) - 0.3) + 0.015 * Math.sin(P.z * 30);
      // the outer hanging part swings a little away from the panel
      P.x += Math.sign(n2[0]) * 0.012 * hang * hang;
      P.z += 0.018 * hang * Math.sin(s * 14 + v * 2) * (0.3 + 0.7 * Math.abs(v - 0.5) * 2);
      if (v > 0.85) { P.y -= 0.02 * (v - 0.85) / 0.15 * Math.sin(s * 9 + 1) ** 2; }
    });
    add(g, 'black', (x, y, z) => mottle(x * 2, y * 2, z * 2));
  }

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
    if (mat === 'cable') continue;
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
      if (part.mat === 'fabric') m *= 1 + 2.4 * sstep(0.2, 0.8, -nz); // rear faces: same fabric tone despite facing away from the key light
      let sum = 0, wsum = 0;
      const sx = x + nx * 0.02, sy = y + ny * 0.02, sz = z + nz * 0.02;
      for (const d of dirs) {
        const c = d[0] * nx + d[1] * ny + d[2] * nz; if (c < 0.3) continue;
        let hit = 0;
        for (let t = 0; t < 0.25; t += 0.008) { if (isOcc(sx + d[0] * t, sy + d[1] * t, sz + d[2] * t)) { hit = 1 - t / 0.3; break; } }
        sum += hit * c; wsum += c;
      }
      const ao = 1 - 0.8 * (wsum > 0 ? sum / wsum : 0);
      // floor contact darkening
      const fl = 1 - 0.45 * Math.exp(-Math.max(0, y) / 0.025) * (ny < 0.5 ? 1 : 0.3);
      m *= Math.pow(ao, 1.3) * fl;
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
