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
  const fab = makeFabricMaps(512, { cell: 4, grid: 0.10, normal: 2.4, streaks: 900, contrast: 0.24 });
  const knit = makeFabricMaps(256, { cell: 3, grid: 0.25, weave: 2.5, normal: 3, contrast: 0.2 });
  const TILE = 0.12; // metres per texture tile
  const rep = (t, s) => { const c = t.clone(); c.repeat.set(1 / s, 1 / s); c.needsUpdate = true; return c; };

  function stripeMap() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 512; const g = c.getContext('2d');
    const cols = ['#d8566e', '#e98a4a', '#7c5a8e', '#9b9a9c', '#e5677d', '#f0a35c', '#5f4a78', '#c9c4c0', '#d34a65', '#f2b56b'];
    let y = 0, k = 0; while (y < 512) { const hgt = 18 + ((k * 37) % 23); g.fillStyle = cols[k % cols.length]; g.fillRect(0, y, 64, hgt); y += hgt; k++; }
    const im = g.getImageData(0, 0, 64, 512); for (let i = 0; i < im.data.length; i += 4) { const n = (Math.random() - 0.5) * 18; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }

  // ------------------------------------------------------------------ materials
  const mats = {
    fabric: new THREE.MeshPhysicalMaterial({ color: 0x675f59, map: rep(fab.map, TILE), normalMap: rep(fab.nrm, TILE), normalScale: new THREE.Vector2(1.0, 1.0), roughness: 0.93, sheen: 0.45, sheenColor: new THREE.Color(0x8f867e), sheenRoughness: 0.75, specularIntensity: 0.3, vertexColors: true }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.55, vertexColors: true }),
    piping: new THREE.MeshPhysicalMaterial({ color: 0x6c645e, map: rep(fab.map, 0.05), roughness: 0.85, sheen: 0.35, sheenColor: new THREE.Color(0x9a9088), sheenRoughness: 0.6, specularIntensity: 0.3, vertexColors: true }),
    blue: new THREE.MeshPhysicalMaterial({ color: 0x34496a, map: rep(fab.map, 0.08), normalMap: rep(fab.nrm, 0.08), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color(0x6a7fa0), sheenRoughness: 0.5, specularIntensity: 0.3, vertexColors: true }),
    stripe: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: stripeMap(), normalMap: rep(fab.nrm, 0.1), normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.9, sheen: 0.3, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.6, specularIntensity: 0.3, vertexColors: true }),
    green: new THREE.MeshPhysicalMaterial({ color: 0x173524, map: rep(fab.map, 0.1), roughness: 0.75, sheen: 1, sheenColor: new THREE.Color(0x4f8a63), sheenRoughness: 0.35, specularIntensity: 0.3, vertexColors: true }),
    black: new THREE.MeshPhysicalMaterial({ color: 0x141414, map: rep(fab.map, 0.1), normalMap: rep(fab.nrm, 0.06), roughness: 0.9, sheen: 0.8, sheenColor: new THREE.Color(0x3a3a3a), sheenRoughness: 0.5, specularIntensity: 0.3, vertexColors: true }),
    grey: new THREE.MeshPhysicalMaterial({ color: 0x75777b, map: rep(knit.map, 0.03), normalMap: rep(knit.nrm, 0.03), normalScale: new THREE.Vector2(1, 1), roughness: 0.92, sheen: 0.4, sheenColor: new THREE.Color(0xb0b2b6), sheenRoughness: 0.6, side: THREE.DoubleSide, specularIntensity: 0.3, vertexColors: true }),
    cable: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.4, vertexColors: true }),
  };
  const parts = []; // {geo, mat, col(x,y,z,nx,ny,nz)->mult}
  const add = (geo, mat, col) => { parts.push({ geo, mat, col }); return geo; };

  // ------------------------------------------------------------------ dimensions
  const W = 2.15, ARM = 0.27, IN = W / 2 - ARM; // inner half width 0.805
  const SW = (2 * IN) / 3; // seat width
  const ZF = 0.49, ZB = -0.49;
  const seatX = [-SW, 0, SW];
  const pile = () => 0.96 + rnd() * 0.08;
  const mottle = (x, y, z) => 1 + (fbm(x * 5, y * 5, z * 5, 3) - 0.5) * 0.10 + (vnoise(x * 1.7 + 9, y * 1.7, z * 1.7) - 0.5) * 0.06;

  // ------------------------------------------------------------------ base / plinth
  add(softBox({ lo: [-IN - 0.01, 0.022, -0.46], hi: [IN + 0.01, 0.31, 0.466], r: { x: 0.02, y: [0.012, 0.02], z: 0.02 }, step: [0.2, 0.06, 0.2], ne: 3, skip: ['y+', 'y-'],
    deform: (P, N) => { if (N.z > 0.5) P.z += 0.003 * (1 - P.y * P.y * 0); },
  }), 'fabric', (x, y, z, nx, ny, nz) => {
    let m = 0.97 * mottle(x, y, z);
    if (nz < -0.5) m *= 0.72; // darker non-woven rear
    if (y < 0.04) m *= 0.55; // dark kick strip
    // dark seams around footrest panels
    if (nz > 0.5 && y < 0.27) { for (const xc of seatX) { const dx = Math.abs(x - xc) - 0.25, dy = Math.max(0.035 - y, y - 0.255); const d = Math.max(dx, dy); if (d > -0.004 && d < 0.006) m *= 0.4; } }
    return m;
  });
  // continuous rear panel behind the back modules
  add(softBox({ lo: [-IN - 0.005, 0.03, -0.482], hi: [IN + 0.005, 0.78, -0.40], r: { x: 0.02, y: [0.015, 0.04], z: 0.02 }, step: [0.14, 0.12, 0.1], ne: 2, skip: ['z+', 'y-'],
    deform: (P, N, U) => { if (N.z < -0.5) P.z -= 0.006 * (1 - U[0] ** 8) * (1 - U[1] * U[1]) + 0.002 * Math.sin(P.x * 11.7); },
  }), 'fabric', (x, y, z, nx, ny, nz) => (nz < -0.5 ? (y < 0.4 ? 0.62 : 0.8) : 1) * mottle(x, y, z));
  // footrest panels
  seatX.forEach((xc, si) => {
    const pl = pile();
    add(softBox({ lo: [xc - 0.25, 0.036, 0.42], hi: [xc + 0.25, 0.254, 0.474], r: { x: 0.03, y: 0.03, z: [0, 0.012] }, step: [0.06, 0.05, 0.05], ne: 3, skip: ['z-'],
      deform: (P, N, U) => { if (N.z > 0.3) { P.z += 0.006 * (1 - U[0] * U[0]) * (1 - U[1] * U[1]) + 0.0012 * Math.sin(P.x * 90 + si) * (1 - U[1] * U[1]); } },
    }), 'fabric', (x, y, z, nx, ny, nz) => pl * mottle(x, y, z) * (0.94 + 0.06 * sstep(0.03, 0.12, y)));
  });

  // ------------------------------------------------------------------ seat cushions
  seatX.forEach((xc, si) => {
    const pl = pile(), used = si === 0;
    add(softBox({ lo: [xc - SW / 2 - 0.006, 0.285, -0.34], hi: [xc + SW / 2 + 0.006, 0.442, ZF], r: { x: 0.008, y: [0.03, 0.04], z: [0.03, 0.072] }, step: [0.035, 0.07, 0.035], ne: 4, skip: ['y-', 'x-', 'x+', 'z-'],
      deform: (P, N, U) => {
        const up = Math.max(0, N.y);
        // crown
        P.y += 0.016 * up * (1 - U[0] * U[0]) * (1 - Math.pow(Math.max(0, (U[2] - 0.1) / 1.1), 2) * 0.7);
        // general soft bulge of front nose
        if (N.z > 0.3) P.z += 0.006 * (1 - U[0] * U[0]) * N.z;
        // sitting dip
        const dx = P.x - xc, dz = P.z - 0.12;
        const r2 = (dx / 0.17) ** 2 + (dz / 0.19) ** 2;
        const dip = (used ? 0.02 : 0.008) * Math.exp(-r2);
        P.y -= dip * up;
        // radial creases around the dip
        const ang = Math.atan2(dz, dx), rr = Math.sqrt(r2);
        P.y -= up * (used ? 0.0022 : 0.001) * Math.max(0, Math.sin(ang * 7 + fbm(P.x * 9, 0, P.z * 9) * 4)) ** 3 * sstep(0.5, 1.0, rr) * (1 - sstep(1.4, 2.4, rr));
        // fine wrinkles near arms
        const da = IN - Math.abs(P.x);
        if (da < 0.06) P.y -= up * 0.002 * Math.max(0, Math.sin(P.z * 70 + P.x * 20)) * (1 - da / 0.06);
        // soft uneven stuffing
        P.y += up * 0.004 * (fbm(P.x * 7 + si * 5, 0, P.z * 7) - 0.5);
        // welt seam where the seat top rolls over into the nose
        if (P.z > 0.3) { const ang = Math.atan2(N.y, N.z); const sg = Math.exp(-(((ang - 0.95) / 0.12) ** 2)); P.x -= N.x * 0; P.y -= N.y * 0.0025 * sg; P.z -= N.z * 0.0025 * sg; }
        // seat pulled down at back where it tucks under the back cushion
        P.y -= up * 0.02 * sstep(-0.05, -0.2, P.z);
      },
    }), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * mottle(x, y, z);
      if (used) m *= 1 + 0.06 * Math.exp(-(((x - xc) / 0.18) ** 2 + ((z - 0.12) / 0.2) ** 2)); // crushed pile lighter
      if (z > 0.3) { const ang = Math.atan2(ny, nz); m *= 1 - 0.18 * Math.exp(-(((ang - 0.95) / 0.1) ** 2)); }
      // smudges on nose
      if (z > 0.42 && ny < 0.9) m *= 1 - 0.08 * sstep(0.62, 0.8, fbm(x * 14, y * 14, si * 3.1, 2));
      return m;
    });
  });

  // ------------------------------------------------------------------ backs
  const tilt = -0.12, pivY = 0.42, pivZ = -0.30;
  const backM = new THREE.Matrix4().makeTranslation(0, pivY, pivZ).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeTranslation(0, -pivY, -pivZ));
  seatX.forEach((xc, si) => {
    const pl = pile(), pl2 = pl * (0.97 + rnd() * 0.06);
    // rear shell
    add(softBox({ lo: [xc - 0.272, 0.30, -0.425], hi: [xc + 0.272, 0.93, -0.28], r: { x: 0.035, y: [0.02, 0.05], z: [0.03, 0.03] }, step: [0.08, 0.08, 0.08], ne: 3, skip: ['y-', 'z+'], matrix: backM,
      deform: (P, N, U) => { if (N.z < -0.5) P.z -= 0.007 * (1 - U[0] * U[0]) * (1 - U[1] * U[1]); },
    }), 'fabric', (x, y, z, nx, ny, nz) => pl * mottle(x, y, z) * (nz < -0.5 && y < 0.55 ? 0.8 : 1));
    // lumbar / body cushion
    add(softBox({ lo: [xc - 0.272, 0.38, -0.34], hi: [xc + 0.272, 0.735, -0.085], r: { x: 0.05, y: [0.07, 0.065], z: [0.03, 0.085] }, step: [0.045, 0.016, 0.1], ne: 4, skip: ['z-', 'y-'], matrix: backM,
      deform: (P, N, U) => {
        const fz = Math.max(0, N.z);
        const vy = (P.y - 0.38) / 0.355; // 0 bottom .. 1 top
        const prof = Math.sin(Math.PI * clamp(vy * 0.9 + 0.05, 0, 1)) ** 0.8;
        P.z += fz * (0.028 * (1 - U[0] * U[0]) ** 0.7 * prof + 0.006);
        // horizontal compression wrinkles where people lean
        const wmask = Math.max(0, 1 - (U[0] / 0.75) ** 2) * sstep(0.15, 0.35, vy) * (1 - sstep(0.6, 0.8, vy));
        const ph = P.y * 70 + 4 * fbm(P.x * 4, si * 1.7, 0) + si * 2 + 1.5 * (U[0] * U[0]);
        P.z -= fz * 0.0045 * wmask * Math.pow(Math.max(0, Math.sin(ph)), 6) * (0.4 + fbm(P.x * 6 + si, P.y * 3, 1));
        // diagonal tension folds from the upper corners
        for (const sx of [-1, 1]) {
          const cx = xc + sx * 0.22, dx = (P.x - cx) * sx, dy = P.y - 0.70;
          const d = Math.hypot(dx, dy), along = Math.abs(dx + dy * 1.1) / 1.48;
          P.z -= fz * 0.0026 * Math.max(0, Math.cos(along * 95)) * Math.exp(-d / 0.07) * (dx < 0.02 ? 1 : 0.3);
        }
        // tuck at top under the headrest
        P.z -= 0.012 * sstep(0.85, 1.0, vy) * fz;
      },
    }), 'fabric', (x, y, z, nx, ny, nz) => pl2 * mottle(x, y, z));
    // headrest roll
    add(softBox({ lo: [xc - 0.271, 0.70, -0.385], hi: [xc + 0.271, 1.03, -0.13], r: { x: 0.065, y: [0.06, 0.115], z: [0.06, 0.11] }, step: [0.05, 0.045, 0.07], ne: 4, skip: ['y-'], matrix: backM,
      deform: (P, N, U) => {
        const fz = Math.max(0, N.z), up = Math.max(0, N.y);
        P.z += fz * 0.022 * (1 - U[0] * U[0]) * (1 - U[1] * U[1] * 0.7);
        P.y += up * 0.012 * (1 - U[0] * U[0]); // convex top
        P.z += up * 0.008 * (1 - U[0] * U[0]) * Math.max(0, U[2]);
        // headrest bottom tucks into the crease
        P.z -= 0.014 * sstep(-0.55, -1, U[1]) * fz;
        // faint pillow waviness
        P.z += fz * 0.0015 * Math.sin(P.x * 40 + P.y * 15 + si);
      },
    }), 'fabric', (x, y, z, nx, ny, nz) => pl * mottle(x, y, z) * (1 + 0.03 * Math.max(0, ny)));
  });

  // ------------------------------------------------------------------ arms (extruded profile with welted front panel)
  function armProfile() {
    const xi = IN, xo = IN + ARM, rt = 0.105, yt = 0.625, xb = xo;
    return samplePath([xb - 0.012, 0.02], [
      { line: [xi + 0.012, 0.02], step: 0.06 },
      { arc: [xi + 0.012, 0.032, 0.012, -Math.PI / 2, -Math.PI], step: 0.01 },
      { line: [xi, yt - rt], step: 0.06 },
      { arc: [xi + rt, yt - rt, rt, Math.PI, Math.PI / 2], step: 0.012 },
      { line: [xo - rt, yt], step: 0.03 },
      { arc: [xo - rt, yt - rt, rt, Math.PI / 2, 0], step: 0.012 },
      { line: [xo, 0.515], step: 0.03 },
      { line: [xo, 0.44], step: 0.009 },
      { line: [xb, 0.032], step: 0.06 },
      { arc: [xb - 0.012, 0.032, 0.012, 0, -Math.PI / 2], step: 0.01 },
    ], 0.04, 0.012);
  }
  const armProf = armProfile();
  // overhang of the arm-top roll: everything on the outer side below it is pulled in ~3 cm, with a tucked seam
  const tuck = (x, y) => -(0.028 * sstep(0.505, 0.462, y) + 0.005 * Math.exp(-(((y - 0.474) / 0.008) ** 2))) * sstep(IN + ARM - 0.085, IN + ARM - 0.004, x);
  const ARMZ0 = -0.47, ARMZ1 = 0.468;
  [-1, 1].forEach((s) => {
    const pl = pile();
    const prof = armProf.map(([x, y]) => [x, y]);
    const g = softExtrude({ profile: prof, center: [IN + ARM / 2, 0.3225], capSpan: 0.167, z0: ARMZ0, z1: ARMZ1, bevel: 0.022, zstep: 0.075, capRings: 4, bevelRings: 3,
      deform: (P, info) => {
        const top = P.y > 0.5 ? sstep(0.5, 0.62, P.y) : 0;
        const ux = (P.x - (IN + ARM / 2)) / (ARM / 2);
        const zz = (P.z - ARMZ0) / (ARMZ1 - ARMZ0);
        if (!info.cap) {
          const n2 = info.n2;
          // stuffed crown of the arm top roll
          P.y += 0.012 * top * Math.max(0, n2[1]) * Math.sin(Math.PI * clamp(zz * 1.05, 0, 1)) ** 0.3;
          // outer side panel bulge + taper
          P.x += tuck(P.x, P.y);
          if (n2[0] > 0.7 && P.y < 0.47) { P.x += 0.008 * Math.sin(Math.PI * clamp((P.y - 0.03) / 0.44, 0, 1)) * Math.sin(Math.PI * zz) ** 0.5; P.x -= 0.01 * (1 - P.y / 0.47); }
          // inner side bulge and creases where it meets the seat
          if (n2[0] < -0.7) { P.x -= 0.006 * Math.sin(Math.PI * clamp((P.y - 0.3) / 0.3, 0, 1)) * Math.sin(Math.PI * zz) ** 0.5; if (P.y < 0.52) P.x += 0.002 * Math.max(0, Math.sin(P.z * 60 + P.y * 30)) * sstep(0.52, 0.44, P.y); }
          // seam puckering along the top seam
          P.y += top * 0.0007 * Math.sin(P.z * 314) * Math.max(0, n2[1]);
        } else if (info.cap > 0) {
          // front panel slightly convex
          P.x += tuck(P.x, P.y);
        } else {
          
        }
        void ux;
        if (s < 0) P.x = -P.x;
      },
    });
    if (s < 0) { // mirrored: flip winding
      const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.index.needsUpdate = true; smoothNormals(g);
    }
    add(g, 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * mottle(x, y, z);
      if (z > 0.3 && y > 0.5) m *= 1 + 0.05 * sstep(0.3, 0.47, z) * sstep(0.5, 0.62, y); // burnished arm fronts
       // tucked seam under overhang
      return m;
    });
    // welt piping round the front panel (front outline excluding the bottom)
    const pts = prof.filter(([x, y]) => y > 0.03).map(([x, y]) => {
      const cx = IN + ARM / 2, cy = 0.36; const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy);
      return [x - dx / l * 0.003 + tuck(x, y), y - dy / l * 0.003];
    });
    // order: path goes along bottom first -> drop those (y<=0.03 removed); keep sequence starting from inner bottom
    const curvePts = pts.map(([x, y]) => new V3(s * x, y, ARMZ1 - 0.006 + 0.0 * y));
    const curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.2);
    const tg = new THREE.TubeGeometry(curve, 100, 0.0042, 5, false);
    // pucker along the welt
    add(tg, 'piping', (x, y, z) => 1.0 * mottle(x, y, z));
  });

  // power cable from the left end, lying on the floor
  {
    const pts = [[-IN - 0.05, 0.05, -0.30], [-IN - ARM - 0.005, 0.02, -0.32], [-IN - ARM - 0.04, 0.003, -0.33], [-IN - ARM - 0.06, 0.003, -0.38], [-IN - ARM - 0.05, 0.003, -0.45], [-IN - ARM - 0.02, 0.003, -0.5]].map((p) => new V3(...p));
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.0025, 4, false);
    tg.translate(0, 0.0, 0);
    add(tg, 'cable', () => 1);
  }
  // hidden plastic feet
  for (const fx of [-IN + 0.08, -SW / 2, SW / 2, IN - 0.08]) for (const fz of [0.40, -0.38]) {
    const g = new THREE.BoxGeometry(0.06, 0.024, 0.06); g.translate(fx, 0.012, fz); add(g, 'plastic', () => 1);
  }
  for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.05, 0.022, 0.8); g.translate(s * (IN + ARM / 2), 0.011, 0); add(g, 'plastic', () => 1); }
  // power-button plate on the outer side of the right arm near the front
  { const g = new THREE.BoxGeometry(0.006, 0.03, 0.06); g.translate(IN + ARM - 0.024 + 0.002, 0.38, 0.33); add(g, 'plastic', (x, y, z) => 1); }

  // ------------------------------------------------------------------ clutter
  function pillow(o) {
    const { w, h, t } = o;
    return softBox({ lo: [-w / 2, -h / 2, -t / 2], hi: [w / 2, h / 2, t / 2], r: { x: 0.04, y: 0.04, z: t / 2 - 0.002 }, step: o.step || 0.065, ne: 3, uvFn: o.uvFn,
      deform: (P, N, U) => {
        const f = Math.pow(Math.max(0, 1 - U[0] * U[0]), 0.8) * Math.pow(Math.max(0, 1 - U[1] * U[1]), 0.8);
        P.z *= 0.12 + 0.88 * f;
        // corners pull in (dog ears) and edges sag slightly
        const ce = (U[0] * U[0]) * (U[1] * U[1]); P.x *= 1 - 0.05 * ce; P.y *= 1 - 0.05 * ce;
        P.x *= 1 - 0.03 * (1 - U[1] * U[1]) * U[0] * U[0]; P.y *= 1 - 0.03 * (1 - U[0] * U[0]) * U[1] * U[1];
        // corner wrinkles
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
  add(pillow({ w: 0.62, h: 0.36, t: 0.16, ph: 1, matrix: mk([-SW - 0.02, 0.50, 0.12], [-Math.PI / 2 + 0.16, 0, 0.12]),
    squash: (P) => { if (P.z < 0) P.z *= 0.6; } }), 'blue', (x, y, z) => mottle(x, y, z));
  // striped throw pillow leaning on the back between left and middle seats
  add(pillow({ w: 0.46, h: 0.44, t: 0.2, ph: 2, uvFn: (P) => [P.x / 0.46, (P.y + 0.22) / 0.44 + 0.012 * Math.sin(P.x * 9 + 1) + 0.006 * Math.sin(P.x * 23)], matrix: mk([-SW / 2 + 0.05, 0.665, -0.035], [-0.42, 0.12, 0.10]),
    squash: (P, U) => { if (P.z < 0) P.z *= 0.75; P.z += 0.035 * Math.max(0, U[1]) ** 2 - 0.015 * Math.max(0, -U[1]); P.z -= 0.01 * Math.exp(-((U[0] - 0.2) ** 2 + (U[1] + 0.1) ** 2) * 6) * (P.z > 0 ? 1 : 0); } }), 'stripe', () => 1);
  // dark green velvet cushion in the right corner
  add(pillow({ w: 0.42, h: 0.40, t: 0.19, ph: 3, matrix: mk([SW + 0.12, 0.66, -0.06], [-0.38, -0.5, -0.12]) }), 'green', (x, y, z) => mottle(x, y, z));
  // black folded blanket on the right arm / back corner
  add(softBox({ lo: [-0.2, -0.05, -0.17], hi: [0.2, 0.05, 0.17], r: { x: 0.03, y: 0.045, z: 0.03 }, step: 0.055, ne: 3,
    deform: (P, N, U) => { P.y += (fbm(P.x * 7, 0, P.z * 7) - 0.5) * 0.025 * Math.sign(P.y); P.y -= 0.05 * Math.max(0, Math.abs(U[0]) - 0.3) ** 2 * 2; P.z += 0.004 * Math.sin(P.y * 120) * Math.sign(P.z); P.x += 0.003 * Math.sin(P.y * 140 + P.z * 20) * Math.sign(P.x); },
    matrix: mk([IN + ARM / 2 - 0.005, 0.685, -0.27], [0.03, 0.15, -0.04]) }), 'black', (x, y, z) => mottle(x, y, z));
  // grey sweatshirt draped over the right arm: body panel + one hanging sleeve
  function drape(path, z0, z1, nz, fn) {
    const sl = [0]; for (let i = 1; i < path.length; i++) sl.push(sl[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const total = sl[sl.length - 1], cols = path.length, pos = [], uv = [], idx = [];
    for (let j = 0; j <= nz; j++) {
      const v = j / nz, z = z0 + (z1 - z0) * v;
      for (let i = 0; i < cols; i++) {
        const [x, y] = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(cols - 1, i + 1)];
        const tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty);
        const P = new V3(x, y, z); fn(P, [-ty / tl, tx / tl], sl[i], total, v);
        pos.push(P.x, P.y, P.z); uv.push(sl[i], z);
      }
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < cols - 1; i++) { const A = j * cols + i, B = A + 1, C = A + cols + 1, D = A + cols; idx.push(A, B, C, A, C, D); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals();
    const n = g.attributes.normal; let up = 0; for (let i = 0; i < n.count; i++) up += n.getY(i); if (up < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    return g;
  }
  {
    const xi = IN, xo = IN + ARM, rt = 0.105, yt = 0.625, off = 0.022;
    // cross-section: lies on the seat edge, climbs the inner arm, over the roll, hangs down the outer side
    const path = samplePath([xi - 0.12, 0.468], [
      { line: [xi - 0.035, 0.47] }, { arc: [xi - 0.035, 0.47 + 0.035 + off, 0.035 + off, -Math.PI / 2, 0] },
      { line: [xi + off * 0.2 - 0.0, yt - rt] }, { arc: [xi + rt, yt - rt, rt + off, Math.PI, Math.PI / 2] }, { line: [xo - rt, yt + off] },
      { arc: [xo - rt, yt - rt, rt + off, Math.PI / 2, 0] }, { line: [xo + off, 0.47] }, { line: [xo + off - 0.006, 0.20] },
    ], 0.022, 0.014);
    const g = drape(path, 0.10, 0.44, 17, (P, n2, s, total, v) => {
      const hang = sstep(total - 0.33, total, s), seat = 1 - sstep(0, 0.12, s);
      const fold = Math.sin(P.z * 30 + 1.3 + fbm(P.z * 4, s * 3, 0) * 2.5);
      let d = 0.003 * Math.sin(P.z * 70 + s * 9) + 0.008 * (fbm(P.x * 8, P.y * 8, P.z * 8) - 0.5) + (0.018 * hang + 0.01 * seat) * fold;
      P.x += n2[0] * d; P.y += n2[1] * d;
      // hanging part gathers inward (narrower at the hem) and the hem is uneven
      const zc = 0.27; P.z = zc + (P.z - zc) * (1 - 0.22 * hang);
      if (v === 0 || v === 1) P.z += (v ? 1 : -1) * 0.03 * (fbm(s * 5, v * 7, 0) - 0.5) * 2;
      P.x += n2[0] * 0.02 * hang * Math.sin(P.z * 22 + 2) ; P.y += n2[1] * 0.012 * hang * Math.sin(P.z * 22 + 2);
      if (s > total - 0.02) P.y += 0.05 * fbm(P.z * 6, 2, 0);
      if (s < 0.02) P.x += 0.03 * (fbm(P.z * 7, 5, 0) - 0.5);
      // seat portion follows the cushion crown
      P.y += seat * 0.006 * Math.sin(P.z * 9);
    });
    add(g, 'grey', (x, y, z) => mottle(x * 2, y * 2, z * 2));
    // a flattened sleeve lying over the body panel and hanging lower down the outer side
    const off2 = off + 0.014;
    const path2 = samplePath([xi + off2 * 0.2, yt - rt - 0.02], [
      { line: [xi + off2 * 0.2, yt - rt] }, { arc: [xi + rt, yt - rt, rt + off2, Math.PI, Math.PI / 2] }, { line: [xo - rt, yt + off2] },
      { arc: [xo - rt, yt - rt, rt + off2, Math.PI / 2, 0] }, { line: [xo + off2, 0.47] }, { line: [xo + off2 - 0.01, 0.11] },
    ], 0.025, 0.016);
    const g2 = drape(path2, 0.30, 0.42, 6, (P, n2, s, total, v) => {
      const hang = sstep(0.25, total, s);
      // sleeve tube: puffed in the middle of its width, swings slightly toward the front as it hangs
      const puff = 0.012 * Math.sin(Math.PI * v);
      P.x += n2[0] * puff; P.y += n2[1] * puff;
      P.z += hang * (0.035 * Math.sin(s * 6) + 0.02) + 0.01 * (fbm(s * 8, v, 3) - 0.5);
      P.z = 0.36 + (P.z - 0.36) * (1 - 0.25 * hang);
      const w = 0.004 * Math.sin(s * 60 + v * 3); P.x += n2[0] * w; P.y += n2[1] * w;
    });
    add(g2, 'grey', (x, y, z) => mottle(x * 2, y * 2, z * 2) * (y < 0.17 ? 0.85 : 0.97));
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
