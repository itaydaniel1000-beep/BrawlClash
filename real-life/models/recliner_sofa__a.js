// Three-seat grey-taupe microsuede power-recliner sofa (procedural, metres, front = +z).
// Built from lofted upholstery profiles: puffy split backs with a pinched headrest seam,
// one long crowned seat with a rolled nose, wide padded roll arms with welted front faces.
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  const V3 = THREE.Vector3;

  // ------------------------------------------------------------------ noise / utils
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
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const gauss = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));

  function smoothNormals(geo) {
    geo.computeVertexNormals();
    const p = geo.attributes.position.array, n = geo.attributes.normal.array, map = new Map();
    const key = (i) => `${Math.round(p[i] * 2e4)},${Math.round(p[i + 1] * 2e4)},${Math.round(p[i + 2] * 2e4)}`;
    for (let i = 0; i < p.length; i += 3) { const k = key(i); let a = map.get(k); if (!a) { a = [0, 0, 0]; map.set(k, a); } a[0] += n[i]; a[1] += n[i + 1]; a[2] += n[i + 2]; }
    for (let i = 0; i < p.length; i += 3) { const a = map.get(key(i)); const l = Math.hypot(a[0], a[1], a[2]) || 1; n[i] = a[0] / l; n[i + 1] = a[1] / l; n[i + 2] = a[2] / l; }
    geo.attributes.normal.needsUpdate = true; return geo;
  }
  function fixWinding(pos, idx) {
    let vol = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
    }
    if (vol < 0) for (let t = 0; t < idx.length; t += 3) { const k = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = k; }
  }

  // Closed 2D polygon with a fillet radius per vertex: V = [[a, b, r, edgeStep?], ...]
  function roundPoly(V, step = 0.025, angStep = 0.2) {
    const n = V.length, arcs = [];
    for (let i = 0; i < n; i++) {
      const P = V[i], A = V[(i - 1 + n) % n], B = V[(i + 1) % n];
      let ux = A[0] - P[0], uy = A[1] - P[1], wx = B[0] - P[0], wy = B[1] - P[1];
      const lu = Math.hypot(ux, uy), lw = Math.hypot(wx, wy); ux /= lu; uy /= lu; wx /= lw; wy /= lw;
      const th = Math.acos(clamp(ux * wx + uy * wy, -1, 1));
      const r = P[2] || 0;
      if (r < 1e-5 || th > Math.PI - 1e-3) { arcs.push([[P[0], P[1]]]); continue; }
      let td = r / Math.tan(th / 2); td = Math.min(td, 0.49 * lu, 0.49 * lw);
      const re = td * Math.tan(th / 2);
      let bx = ux + wx, by = uy + wy; const lb = Math.hypot(bx, by); bx /= lb; by /= lb;
      const cd = re / Math.sin(th / 2), cx = P[0] + bx * cd, cy = P[1] + by * cd;
      const p1 = [P[0] + ux * td, P[1] + uy * td], p2 = [P[0] + wx * td, P[1] + wy * td];
      const a1 = Math.atan2(p1[1] - cy, p1[0] - cx); let da = Math.atan2(p2[1] - cy, p2[0] - cx) - a1;
      while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      const m = Math.max(1, Math.ceil(Math.abs(da) / angStep)), pts = [];
      for (let k = 0; k <= m; k++) pts.push([cx + re * Math.cos(a1 + da * k / m), cy + re * Math.sin(a1 + da * k / m)]);
      arcs.push(pts);
    }
    const out = [];
    for (let i = 0; i < n; i++) {
      const arc = arcs[i]; for (const p of arc) out.push(p);
      const e = arc[arc.length - 1], s = arcs[(i + 1) % n][0], st = V[i][3] || step;
      const L = Math.hypot(s[0] - e[0], s[1] - e[1]), m = Math.ceil(L / st);
      for (let k = 1; k < m; k++) out.push([e[0] + (s[0] - e[0]) * k / m, e[1] + (s[1] - e[1]) * k / m]);
    }
    return out;
  }

  // Loft a closed profile along an axis with rounded (offset) end caps.
  function loft(o) {
    const prof = o.prof, M = prof.length, ne = o.ne || 5, map = o.map;
    let area = 0; for (let i = 0; i < M; i++) { const p = prof[i], q = prof[(i + 1) % M]; area += p[0] * q[1] - q[0] * p[1]; }
    const sg = area > 0 ? 1 : -1, n2 = [], sArr = [0];
    for (let i = 0; i < M; i++) {
      const p = prof[(i - 1 + M) % M], q = prof[(i + 1) % M], tx = q[0] - p[0], ty = q[1] - p[1], l = Math.hypot(tx, ty) || 1;
      n2.push([sg * ty / l, -sg * tx / l]);
      if (i > 0) sArr.push(sArr[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
    }
    const S = sArr[M - 1] + Math.hypot(prof[0][0] - prof[M - 1][0], prof[0][1] - prof[M - 1][1]);
    const { t0, t1 } = o, r0 = o.r0 || 0, r1 = o.r1 || 0, R = [];
    for (let k = ne; k >= 1 && r0 > 0; k--) { const g = k / ne * Math.PI / 2; R.push({ t: t0 + r0 * (1 - Math.sin(g)), d: r0 * (1 - Math.cos(g)), nc: Math.cos(g), nt: -Math.sin(g), cap: -1 }); }
    const a = t0 + r0, b = t1 - r1;
    const ts = o.ts ? o.ts.filter((t) => t >= a - 1e-6 && t <= b + 1e-6) : null;
    if (ts) for (const t of ts) R.push({ t, d: 0, nc: 1, nt: 0, cap: 0 });
    else { const nT = Math.max(1, Math.ceil((b - a) / (o.stepT || 0.04))); for (let i = 0; i <= nT; i++) R.push({ t: a + (b - a) * i / nT, d: 0, nc: 1, nt: 0, cap: 0 }); }
    for (let k = 1; k <= ne && r1 > 0; k++) { const g = k / ne * Math.PI / 2; R.push({ t: t1 - r1 + r1 * Math.sin(g), d: r1 * (1 - Math.cos(g)), nc: Math.cos(g), nt: Math.sin(g), cap: 1 }); }
    const pos = [], uv = [], idx = [];
    const P = new V3(), N = new V3(), I = { tn: 0, s: 0, cap: 0, t: 0 };
    const mid = (t0 + t1) / 2, half = (t1 - t0) / 2;
    const push = (aa, bb, t, na, nb, nt, s, cap) => {
      const p = map(aa, bb, t), d = map(na, nb, nt);
      P.set(p[0], p[1], p[2]); N.set(d[0], d[1], d[2]).normalize();
      I.tn = (t - mid) / half; I.s = s; I.cap = cap; I.t = t;
      if (o.deform) o.deform(P, N, I);
      pos.push(P.x, P.y, P.z); uv.push(o.uvSwap ? t : s * S, o.uvSwap ? s * S : t);
    };
    R.forEach((ring) => { for (let i = 0; i < M; i++) push(prof[i][0] - n2[i][0] * ring.d, prof[i][1] - n2[i][1] * ring.d, ring.t, n2[i][0] * ring.nc, n2[i][1] * ring.nc, ring.nt, sArr[i] / S, ring.cap); });
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < M; i++) {
      const A = j * M + i, B = j * M + (i + 1) % M, C = (j + 1) * M + (i + 1) % M, D = (j + 1) * M + i;
      idx.push(A, B, C, A, C, D);
    }
    for (const [ri, nt, cap] of [[0, -1, -1], [R.length - 1, 1, 1]]) {
      if ((cap < 0 && o.noCap0) || (cap > 0 && o.noCap1)) continue;
      const ring = R[ri], ra = [], rb = []; let ca = 0, cb = 0;
      for (let i = 0; i < M; i++) { ra.push(prof[i][0] - n2[i][0] * ring.d); rb.push(prof[i][1] - n2[i][1] * ring.d); ca += ra[i]; cb += rb[i]; }
      ca /= M; cb /= M;
      // concentric inner rings so the cap shades and deforms smoothly
      let prev = ri * M;
      const nIn = o.capRings || 3;
      for (let k = 1; k <= nIn; k++) {
        const f = 1 - k / (nIn + 1), base = pos.length / 3;
        for (let i = 0; i < M; i++) { push(ca + (ra[i] - ca) * f, cb + (rb[i] - cb) * f, ring.t, 0, 0, nt, sArr[i] / S, cap); uv[uv.length - 2] = ca + (ra[i] - ca) * f; uv[uv.length - 1] = cb + (rb[i] - cb) * f; }
        for (let i = 0; i < M; i++) {
          const A = prev + i, B = prev + (i + 1) % M, C = base + (i + 1) % M, D = base + i;
          if (cap > 0) idx.push(A, B, C, A, C, D); else idx.push(A, C, B, A, D, C);
        }
        prev = base;
      }
      const c = pos.length / 3; push(ca, cb, ring.t, 0, 0, nt, 0.5, cap); uv[uv.length - 2] = ca; uv[uv.length - 1] = cb;
      for (let i = 0; i < M; i++) { if (cap > 0) idx.push(c, prev + i, prev + (i + 1) % M); else idx.push(c, prev + (i + 1) % M, prev + i); }
    }
    fixWinding(pos, idx);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return smoothNormals(g);
  }

  // Rounded tessellated box (used for the pillows / small parts)
  function axisSamples(lo, hi, r, step, ne) {
    const out = [], a = lo + r, b = hi - r;
    if (r > 1e-5) for (let i = ne; i > 0; i--) out.push(a - r * Math.tan(i / ne * Math.PI / 4));
    const n = Math.max(1, Math.ceil((b - a) / step)); for (let i = 0; i <= n; i++) out.push(a + (b - a) * i / n);
    if (r > 1e-5) for (let i = 1; i <= ne; i++) out.push(b + r * Math.tan(i / ne * Math.PI / 4));
    return out;
  }
  function softBox(o) {
    const lo = o.lo, hi = o.hi, rr = [o.r.x, o.r.y, o.r.z], step = o.step || 0.03, ne = o.ne || 4;
    const S = [0, 1, 2].map((c) => axisSamples(lo[c], hi[c], rr[c], Array.isArray(step) ? step[c] : step, ne));
    const pos = [], uv = [], idx = [];
    for (let k = 0; k < 3; k++) for (let side = 0; side < 2; side++) {
      const i = (k + 1) % 3, j = (k + 2) % 3, Si = S[i], Sj = S[j], v = side ? hi[k] : lo[k], base = pos.length / 3, nI = Si.length;
      for (let bb = 0; bb < Sj.length; bb++) for (let aa = 0; aa < nI; aa++) { const p = [0, 0, 0]; p[k] = v; p[i] = Si[aa]; p[j] = Sj[bb]; pos.push(p[0], p[1], p[2]); uv.push(Si[aa], Sj[bb]); }
      for (let bb = 0; bb < Sj.length - 1; bb++) for (let aa = 0; aa < nI - 1; aa++) { const A = base + bb * nI + aa, B = A + 1, C = A + nI + 1, D = A + nI; if (side) idx.push(A, B, C, A, C, D); else idx.push(A, C, B, A, D, C); }
    }
    const mid = [0, 1, 2].map((c) => (lo[c] + hi[c]) / 2), half = [0, 1, 2].map((c) => (hi[c] - lo[c]) / 2);
    const P = new V3(), N = new V3(), U = [0, 0, 0];
    for (let t = 0; t < pos.length; t += 3) {
      const p = [pos[t], pos[t + 1], pos[t + 2]], q = [], nn = [];
      for (let c = 0; c < 3; c++) { q[c] = clamp(p[c], lo[c] + rr[c], hi[c] - rr[c]); const d = p[c] - q[c]; nn[c] = rr[c] > 1e-6 ? d / rr[c] : 0; }
      const L = Math.hypot(nn[0], nn[1], nn[2]), nrm = [0, 0, 0];
      if (L > 1e-9) for (let c = 0; c < 3; c++) { p[c] = q[c] + nn[c] / L * rr[c]; nrm[c] = rr[c] > 1e-6 ? nn[c] / L / rr[c] : 0; }
      P.set(p[0], p[1], p[2]); N.set(nrm[0], nrm[1], nrm[2]).normalize();
      for (let c = 0; c < 3; c++) U[c] = (p[c] - mid[c]) / half[c];
      if (o.uvFn) { const w = o.uvFn(P, N, U); uv[t / 3 * 2] = w[0]; uv[t / 3 * 2 + 1] = w[1]; }
      if (o.deform) o.deform(P, N, U);
      pos[t] = P.x; pos[t + 1] = P.y; pos[t + 2] = P.z;
    }
    fixWinding(pos, idx);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    if (o.matrix) g.applyMatrix4(o.matrix);
    return smoothNormals(g);
  }

  // ------------------------------------------------------------------ textures
  function tileNoise(N, freq, ox) { // periodic value noise sampled on an N x N grid
    const out = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * freq, v = y / N * freq, fx = x / N, fy = y / N;
      const a = vnoise(u, v, ox), b = vnoise(u - freq, v, ox), c = vnoise(u, v - freq, ox), d = vnoise(u - freq, v - freq, ox);
      out[y * N + x] = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
    }
    return out;
  }
  function blur(a, N, passes) {
    let s = a, t = new Float32Array(N * N);
    for (let p = 0; p < passes; p++) {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let acc = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) acc += s[((y + dy + N) % N) * N + ((x + dx + N) % N)] * (dx === 0 && dy === 0 ? 4 : (dx === 0 || dy === 0) ? 2 : 1);
        t[y * N + x] = acc / 16;
      }
      const k = s; s = t; t = k === a ? new Float32Array(N * N) : k;
    }
    return s;
  }
  function makeMicrosuede(N = 512) {
    const r = new Float32Array(N * N); for (let i = 0; i < N * N; i++) r[i] = Math.random();
    const nap = blur(r, N, 1), nap2 = blur(r, N, 3);
    const low = tileNoise(N, 6, 0.3), mid = tileNoise(N, 22, 1.7);
    const h = new Float32Array(N * N), col = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const weave = (((x >> 1) + (y >> 1)) & 1) ? 0.5 : -0.5;
      h[i] = (nap[i] - 0.5) * 1.0 + (nap2[i] - 0.5) * 1.2 + weave * 0.05 + (mid[i] - 0.5) * 0.3;
      col[i] = (nap[i] - 0.5) * 0.35 + (nap2[i] - 0.5) * 0.6 + (low[i] - 0.5) * 0.35 + (mid[i] - 0.5) * 0.25;
    }
    const cc = document.createElement('canvas'); cc.width = cc.height = N; const cx = cc.getContext('2d'); const ci = cx.createImageData(N, N);
    const nc = document.createElement('canvas'); nc.width = nc.height = N; const nx = nc.getContext('2d'); const ni = nx.createImageData(N, N);
    const rc = document.createElement('canvas'); rc.width = rc.height = N; const rx = rc.getContext('2d'); const ri = rx.createImageData(N, N);
    const at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, o = i * 4;
      let c = 0.86 + col[i] * 0.16; if (Math.random() < 0.0006) c += 0.07;
      ci.data[o] = ci.data[o + 1] = ci.data[o + 2] = clamp(c * 255, 0, 255); ci.data[o + 3] = 255;
      const dx = (at(x + 1, y) - at(x - 1, y)) * 0.9, dy = (at(x, y + 1) - at(x, y - 1)) * 0.9, l = Math.hypot(dx, dy, 1);
      ni.data[o] = (-dx / l * 0.5 + 0.5) * 255; ni.data[o + 1] = (dy / l * 0.5 + 0.5) * 255; ni.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; ni.data[o + 3] = 255;
      const rv = clamp(0.9 + (low[i] - 0.5) * 0.12 - (nap2[i] - 0.5) * 0.1, 0.75, 1);
      ri.data[o] = ri.data[o + 1] = ri.data[o + 2] = rv * 255; ri.data[o + 3] = 255;
    }
    cx.putImageData(ci, 0, 0); nx.putImageData(ni, 0, 0); rx.putImageData(ri, 0, 0);
    const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace;
    const nrm = new THREE.CanvasTexture(nc), rough = new THREE.CanvasTexture(rc);
    for (const t of [map, nrm, rough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    return { map, nrm, rough };
  }
  const fab = makeMicrosuede(512);
  const rep = (t, s) => { const c = t.clone(); c.repeat.set(1 / s, 1 / s); c.needsUpdate = true; return c; };

  function stripeMap() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
    const cols = ['#d42e57', '#ef6a35', '#e8517b', '#7c4b8e', '#a3a09e', '#f39a45', '#c3243f', '#ea7aa0', '#5a4a7a', '#f2b05a', '#d8445e', '#8d8a8c'];
    g.fillStyle = cols[0]; g.fillRect(0, 0, 512, 512);
    g.save(); g.translate(256, 256); g.rotate(-0.22); g.translate(-400, -400);
    let y = 0, k = 0; while (y < 800) { const hgt = 16 + ((k * 37) % 26); g.fillStyle = cols[k % cols.length]; g.fillRect(0, y, 800, hgt); y += hgt; k++; }
    g.restore();
    const im = g.getImageData(0, 0, 512, 512);
    for (let i = 0; i < im.data.length; i += 4) { const px = (i / 4) % 512, py = Math.floor(i / 4 / 512); const n = (Math.random() - 0.5) * 16 + (((px + py) & 3) === 0 ? -8 : 0); im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function denimMap() {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const im = g.createImageData(N, N);
    const low = tileNoise(N, 4, 5.5);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = (y * N + x) * 4, tw = ((x + y) % 4) < 2 ? 1 : 0, slub = vnoise(x * 0.9, y * 0.05, 3) - 0.5;
      const v = 0.86 + tw * 0.08 + slub * 0.12 + (low[y * N + x] - 0.5) * 0.15 + (Math.random() - 0.5) * 0.08;
      im.data[o] = 52 * v; im.data[o + 1] = 74 * v; im.data[o + 2] = 112 * v; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 0.03, 1 / 0.03); return t;
  }

  // ------------------------------------------------------------------ materials
  const TILE = 0.11;
  const mats = {
    fabric: new THREE.MeshPhysicalMaterial({ color: 0x77726f, map: rep(fab.map, TILE), normalMap: rep(fab.nrm, TILE), normalScale: new THREE.Vector2(0.45, 0.45), roughnessMap: rep(fab.rough, TILE), roughness: 1.0, sheen: 0.85, sheenColor: new THREE.Color(0x8e8984), sheenRoughness: 0.42, specularIntensity: 0.18, vertexColors: true }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.6, vertexColors: true }),
    button: new THREE.MeshStandardMaterial({ color: 0x9a9a9a, roughness: 0.35, metalness: 0.6, vertexColors: true }),
    blue: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: denimMap(), normalMap: rep(fab.nrm, 0.05), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.92, sheen: 0.4, sheenColor: new THREE.Color(0x5d7398), sheenRoughness: 0.6, specularIntensity: 0.2, vertexColors: true }),
    stripe: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: stripeMap(), normalMap: rep(fab.nrm, 0.05), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.95, sheen: 0.35, sheenColor: new THREE.Color(0xffd8d0), sheenRoughness: 0.6, specularIntensity: 0.15, vertexColors: true }),
    green: new THREE.MeshPhysicalMaterial({ color: 0x173523, map: rep(fab.map, 0.05), normalMap: rep(fab.nrm, 0.05), normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.85, sheen: 1, sheenColor: new THREE.Color(0x4b8a62), sheenRoughness: 0.35, specularIntensity: 0.12, vertexColors: true }),
    cable: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.45, vertexColors: true }),
  };
  const parts = [];
  const add = (geo, mat, col) => { if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]); parts.push({ geo, mat, col }); return geo; };

  // ------------------------------------------------------------------ dimensions
  const W = 2.17, ARM = 0.27, IN = W / 2 - ARM; // inner half width 0.815
  const SW = (2 * IN) / 3;
  const ZB = -0.49, ZF = 0.49;
  const seatX = [-SW, 0, SW], seams = [-SW / 2, SW / 2];
  const pile = () => 0.96 + rnd() * 0.08;
  const mottle = (x, y, z) => 1 + (fbm(x * 5, y * 5, z * 5, 3) - 0.5) * 0.06 + (vnoise(x * 1.7 + 9, y * 1.7, z * 1.7) - 0.5) * 0.05;
  const seatOf = (x) => (x < -SW / 2 ? 0 : x > SW / 2 ? 2 : 1);
  const mapX = (a, b, t) => [t, b, a];

  // sampling along x, dense around the seat seams
  function xSamples(x0, x1, base) {
    const s = new Set();
    const n = Math.ceil((x1 - x0) / base); for (let i = 0; i <= n; i++) s.add(+(x0 + (x1 - x0) * i / n).toFixed(5));
    for (const xs of seams) for (const d of [-0.03, -0.016, -0.007, 0, 0.007, 0.016, 0.03]) if (xs + d > x0 && xs + d < x1) s.add(+(xs + d).toFixed(5));
    return [...s].sort((a, b) => a - b).filter((v, i, arr) => i === 0 || v - arr[i - 1] > 0.004);
  }

  // ------------------------------------------------------------------ recessed black plinth (toe-kick)
  { const g = new THREE.BoxGeometry(W - 0.07, 0.032, 0.86); g.translate(0, 0.016, -0.015); add(g, 'plastic', () => 0.8); }

  // ------------------------------------------------------------------ front base / footrest face (continuous fabric, soft seams)
  {
    const prof = roundPoly([[0.30, 0.03, 0], [0.452, 0.03, 0.016, 0.02], [0.458, 0.31, 0.012], [0.30, 0.31, 0]], 0.06);
    add(loft({ prof, map: mapX, t0: -IN - 0.01, t1: IN + 0.01, ts: xSamples(-IN - 0.01, IN + 0.01, 0.06), noCap0: false,
      deform: (P, N) => {
        const f = Math.max(0, N.z), si = seatOf(P.x), u = (P.x - seatX[si]) / (SW / 2);
        const vy = clamp((P.y - 0.03) / 0.28, 0, 1);
        P.z += f * (0.007 * (1 - u ** 4) * Math.sin(Math.PI * vy) ** 0.7); // padded panel puff
        for (const xs of seams) P.z -= f * 0.006 * gauss(P.x, xs, 0.008); // soft seam where panels meet
        P.z += f * 0.0012 * (fbm(P.x * 10, P.y * 10, 2) - 0.5);
      } }), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = 0.97 * mottle(x, y, z) * [1.02, 0.985, 1.0][seatOf(x)];
      for (const xs of seams) m *= 1 - 0.22 * gauss(x, xs, 0.007);
      return m;
    });
  }

  // ------------------------------------------------------------------ seat: one long cushion top with rolled nose, faint seat divisions
  {
    const prof = roundPoly([[-0.34, 0.30, 0, 0.1], [0.452, 0.29, 0.03], [0.493, 0.365, 0.05], [0.485, 0.452, 0.065], [0.10, 0.463, 0.35], [-0.34, 0.43, 0.04, 0.08]], 0.03, 0.22);
    add(loft({ prof, map: mapX, t0: -IN - 0.02, t1: IN + 0.02, r0: 0.03, r1: 0.03, ne: 3, ts: xSamples(-IN + 0.01, IN - 0.01, 0.042),
      deform: (P, N) => {
        const up = Math.max(0, N.y), fz = Math.max(0, N.z), si = seatOf(P.x), xc = seatX[si], u = (P.x - xc) / (SW / 2);
        const ff = sstep(-0.32, 0.0, P.z);
        P.y += up * 0.016 * Math.pow(Math.max(0, 1 - u * u), 0.6) * ff; // crowned per seat
        P.z += fz * 0.009 * (1 - u ** 4); // nose swells forward
        P.y -= fz * 0.003 * (1 - u * u);
        for (const xs of seams) { const g = gauss(P.x, xs, 0.011); P.y -= up * 0.008 * g; P.z -= fz * 0.008 * g; }
        // sitting dips + crushed radial creases
        const dx = P.x - xc, dz = P.z - 0.12, r2 = (dx / 0.19) ** 2 + (dz / 0.2) ** 2;
        const dip = [0.024, 0.012, 0.010][si];
        P.y -= up * dip * Math.exp(-r2);
        const ang = Math.atan2(dz, dx), rr = Math.sqrt(r2);
        P.y -= up * (si === 0 ? 0.0024 : 0.0012) * Math.max(0, Math.sin(ang * 6 + fbm(P.x * 9, 0, P.z * 9) * 4)) ** 3 * sstep(0.6, 1.0, rr) * (1 - sstep(1.4, 2.3, rr));
        // tucks down next to the arms and under the backs
        P.y -= up * 0.014 * sstep(IN - 0.06, IN + 0.01, Math.abs(P.x));
        P.y -= up * 0.022 * sstep(-0.04, -0.2, P.z);
        const da = IN - Math.abs(P.x); if (da < 0.07) P.y -= up * 0.002 * Math.max(0, Math.sin(P.z * 60 + P.x * 25)) ** 2 * (1 - clamp(da / 0.07, 0, 1));
        P.y += up * 0.004 * (fbm(P.x * 6, 0, P.z * 6) - 0.5);
      } }), 'fabric', (x, y, z, nx, ny, nz) => {
      const si = seatOf(x), xc = seatX[si];
      let m = mottle(x, y, z) * [1.0, 0.985, 1.01][si];
      if (si === 0) m *= 1 + 0.06 * Math.exp(-(((x - xc) / 0.18) ** 2 + ((z - 0.12) / 0.22) ** 2)); // crushed pile lighter
      if (z > 0.40) m *= 1 + 0.035 * Math.max(0, ny) * (1 - ((x - xc) / (SW / 2)) ** 2); // burnished nose top
      if (z > 0.44 && ny < 0.8) m *= 1 - 0.06 * sstep(0.6, 0.8, fbm(x * 14, y * 14, si * 3.1, 2)); // smudges
      for (const xs of seams) m *= 1 - 0.18 * gauss(x, xs, 0.008);
      return m;
    });
  }

  // ------------------------------------------------------------------ continuous rear panel
  add(softBox({ lo: [-IN - 0.01, 0.03, ZB], hi: [IN + 0.01, 0.92, -0.425], r: { x: 0.01, y: 0.03, z: 0.025 }, step: [0.3, 0.2, 0.1], ne: 3,
    deform: (P, N, U) => { if (N.z < -0.5) P.z -= 0.006 * (1 - U[0] ** 2) * (1 - U[1] ** 4); } }),
  'fabric', (x, y, z) => mottle(x, y, z) * 0.98);

  // ------------------------------------------------------------------ backs: puffy split cushions with headrest roll, pinched seam and lumbar bulge
  const SEAM_Y = 0.715;
  const backProf = roundPoly([
    [-0.455, 0.30, 0, 0.1], [-0.27, 0.30, 0.02, 0.06], [-0.105, 0.455, 0.06, 0.03], [-0.055, 0.585, 0.10, 0.02],
    [-0.118, SEAM_Y, 0.014, 0.016], [-0.083, 0.765, 0.03, 0.02], [-0.10, 1.02, 0.115, 0.03], [-0.455, 1.02, 0.10, 0.06],
  ], 0.03, 0.17);
  seatX.forEach((xc, si) => {
    const pl = pile(), lean = (rnd() - 0.5) * 0.008;
    add(loft({ prof: backProf, map: mapX, t0: xc - SW / 2 - 0.007, t1: xc + SW / 2 + 0.007, r0: 0.075, r1: 0.075, ne: 5, stepT: 0.05,
      deform: (P, N) => {
        const w = sstep(-0.36, -0.22, P.z), u = (P.x - xc) / (SW / 2), dome = Math.max(0, 1 - u * u);
        P.z += w * dome * (0.024 * gauss(P.y, 0.89, 0.09) + 0.02 * gauss(P.y, 0.575, 0.1));
        P.z += w * lean * sstep(0.5, 1.0, P.y);
        if (N.y > 0.2) P.y += 0.012 * dome * N.y * sstep(0.9, 1.0, P.y);
        P.z -= w * 0.007 * dome * gauss(P.y, SEAM_Y, 0.014);
        // compression wrinkles across the lumbar and tension folds off the seam ends
        const lm = Math.max(0, 1 - (u / 0.8) ** 2) * sstep(0.47, 0.52, P.y) * (1 - sstep(0.63, 0.68, P.y));
        const ph = P.y * 72 + 4 * fbm(P.x * 4, si * 1.7, 0) + si * 2 + 2 * u * u;
        P.z -= w * 0.0035 * lm * Math.pow(Math.max(0, Math.sin(ph)), 5) * (0.4 + fbm(P.x * 6 + si, P.y * 3, 1));
        for (const s2 of [-1, 1]) {
          const cx = xc + s2 * 0.2, dx = (P.x - cx) * s2, dy = P.y - (SEAM_Y + 0.01);
          const d = Math.hypot(dx, dy), along = Math.abs(dx + dy * 1.1) / 1.48;
          P.z -= w * 0.002 * Math.max(0, Math.cos(along * 95)) * Math.exp(-d / 0.06) * (dx < 0.02 ? 1 : 0.3);
        }
        P.z += w * 0.001 * Math.sin(P.x * 38 + P.y * 13 + si) * sstep(0.78, 0.86, P.y);
        if (N.z < -0.5) P.z -= 0.004 * dome;
        const d = 0.003 * (fbm(P.x * 7 + si, P.y * 7, P.z * 7) - 0.5); P.x += N.x * d; P.y += N.y * d; P.z += N.z * d;
      } }), 'fabric', (x, y, z, nx, ny, nz) => {
      let m = pl * mottle(x, y, z);
      if (nz > -0.2) {
        m *= 1 - 0.32 * gauss(y, SEAM_Y, 0.011); // pinched seam groove
        m *= 1 - 0.07 * (gauss(y, SEAM_Y + 0.016, 0.0028) + gauss(y, SEAM_Y - 0.016, 0.0028)); // topstitch rows
        if (y > SEAM_Y) m *= 1.025; // headrest panel pile runs the other way
      }
      if (ny > 0.5 && y > 0.95) m *= 1.03;
      return m;
    });
  });

  // ------------------------------------------------------------------ arms: wide padded roll on a tapered side panel, welted front face
  const ARMZ1 = 0.462;
  [-1, 1].forEach((s) => {
    const pl = pile(), xo = IN + ARM;
    const prof = roundPoly([
      [IN + 0.012, 0.03, 0.05, 0.1], [xo - 0.012, 0.03, 0.05, 0.04], [xo, 0.40, 0.05, 0.03], [xo - 0.004, 0.462, 0.016, 0.015],
      [xo + 0.013, 0.625, 0.105, 0.02], [IN - 0.022, 0.625, 0.105, 0.02], [IN - 0.018, 0.49, 0.045, 0.015], [IN + 0.004, 0.455, 0.014, 0.06],
    ], 0.035, 0.22);
    const mapA = (a, b, t) => [s * a, b, t];
    const deform = (P, N) => {
      const ax = Math.abs(P.x), sxN = s * N.x, zz = clamp((P.z - ZB) / (ARMZ1 - ZB), 0, 1), vy = clamp((P.y - 0.03) / 0.43, 0, 1);
      const xn = (ax - (IN + ARM / 2)) / (ARM / 2 + 0.02);
      if (sxN > 0.6 && P.y < 0.47) P.x += s * 0.008 * Math.sin(Math.PI * vy) * Math.sin(Math.PI * zz) ** 0.5;
      if (sxN < -0.6 && P.y < 0.47) {
        P.x -= s * 0.006 * Math.sin(Math.PI * clamp((P.y - 0.28) / 0.2, 0, 1)) * Math.sin(Math.PI * zz) ** 0.5;
        if (P.y < 0.46 && P.y > 0.38) P.x += s * 0.002 * Math.max(0, Math.sin(P.z * 55 + P.y * 30)) ** 2;
      }
      P.y += Math.max(0, N.y) * 0.009 * Math.max(0, 1 - xn * xn) * Math.sin(Math.PI * zz) ** 0.25;
      const f = Math.max(0, N.z);
      P.z += f * (0.008 * Math.max(0, 1 - xn * xn) * (1 - vy * 0.3) + 0.014 * sstep(0.47, 0.56, P.y) * Math.max(0, 1 - xn * xn)); // front swells, roll most
      P.y += f * 0.0005 * Math.sin(P.x * 300);
      const d = 0.0025 * (fbm(P.x * 9, P.y * 9 + 4, P.z * 9) - 0.5); P.x += N.x * d; P.y += N.y * d; P.z += N.z * d;
    };
    const rF = 0.05;
    add(loft({ prof, map: mapA, t0: ZB, t1: ARMZ1, r0: 0.03, r1: rF, ne: 5, stepT: 0.085, deform }), 'fabric', (x, y, z, nx, ny, nz) => {
      const ax = Math.abs(x);
      let m = pl * mottle(x, y, z);
      if (ny > 0.3 && z > 0.2) m *= 1 + 0.05 * sstep(0.2, 0.44, z) * ny; // burnished arm-front tops
      if (y > 0.52) m *= 1 - 0.07 * (gauss(ax, IN + 0.028, 0.004) + gauss(ax, xo - 0.03, 0.004)); // top-panel topstitch
      if (y < 0.48 && y > 0.43) m *= 1 - 0.18 * gauss(y, 0.462, 0.008) * (s * nx > 0.3 ? 1 : 0); // tuck under the roll
      return m;
    });
    // welt / piping around the front face
    const g45 = Math.PI / 4, pts = [];
    let area = 0; for (let i = 0; i < prof.length; i++) { const p = prof[i], q = prof[(i + 1) % prof.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const sg = area > 0 ? 1 : -1, Pp = new V3(), Nn = new V3();
    for (let i = 0; i < prof.length; i++) {
      const p = prof[i]; if (p[1] < 0.045) continue;
      const pm = prof[(i - 1 + prof.length) % prof.length], pn = prof[(i + 1) % prof.length];
      const tx = pn[0] - pm[0], ty = pn[1] - pm[1], l = Math.hypot(tx, ty); const na = sg * ty / l, nb = -sg * tx / l;
      const d = rF * (1 - Math.cos(g45));
      const P0 = mapA(p[0] - na * d, p[1] - nb * d, ARMZ1 - rF + rF * Math.sin(g45)), N0 = mapA(na * Math.cos(g45), nb * Math.cos(g45), Math.sin(g45));
      Pp.set(...P0); Nn.set(...N0).normalize(); deform(Pp, Nn); Pp.addScaledVector(Nn, 0.0015);
      pts.push(Pp.clone());
    }
    // order the path from the floor on one side, over the roll, to the floor on the other
    let cut = 0; for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(pts[i - 1]) > 0.08) cut = i;
    const path = pts.slice(cut).concat(pts.slice(0, cut));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 120, 0.0042, 6, false), 'fabric', (x, y, z) => pl * 1.08 * mottle(x, y, z));
  });

  // power-button plate on the inner face of the right arm, near the front
  {
    const x0 = IN + 0.004;
    const g = new THREE.BoxGeometry(0.008, 0.03, 0.065); g.translate(x0 - 0.002, 0.40, 0.36); add(g, 'plastic', () => 1);
    for (const dz of [-0.017, 0.017]) { const b = new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12); b.rotateZ(Math.PI / 2); b.translate(x0 - 0.007, 0.40, 0.36 + dz); add(b, 'button', () => 1); }
  }
  // power cable: leaves the frame underneath at the rear and runs back to the wall socket
  {
    const pts = [[-0.62, 0.02, -0.40], [-0.64, 0.004, -0.47], [-0.66, 0.003, -0.53], [-0.72, 0.003, -0.58], [-0.86, 0.003, -0.6], [-1.0, 0.003, -0.605]].map((p) => new V3(...p));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0028, 6, false), 'cable', () => 1);
  }

  // ------------------------------------------------------------------ clutter: soft cushions that squash against the upholstery
  const seatTopY = (x, z) => {
    const si = seatOf(x), u = (x - seatX[si]) / (SW / 2);
    return 0.452 + 0.014 * Math.max(0, 1 - u * u) - [0.024, 0.012, 0.01][si] * Math.exp(-(((x - seatX[si]) / 0.19) ** 2 + ((z - 0.12) / 0.2) ** 2)) - 0.02 * sstep(-0.04, -0.2, z);
  };
  const backFrontZ = (x, y) => {
    const tab = [[0.40, -0.16], [0.47, -0.10], [0.585, -0.04], [0.66, -0.08], [SEAM_Y, -0.118], [0.765, -0.085], [0.89, -0.075], [1.0, -0.12]];
    let z = tab[0][1]; for (let i = 0; i < tab.length - 1; i++) if (y >= tab[i][0] && y <= tab[i + 1][0]) { const f = (y - tab[i][0]) / (tab[i + 1][0] - tab[i][0]); z = tab[i][1] + (tab[i + 1][1] - tab[i][1]) * f; }
    if (y > 1.0) z = -0.2;
    return z;
  };
  function pillow(o) {
    const { w, h, t } = o;
    const g = softBox({ lo: [-w / 2, -h / 2, -t / 2], hi: [w / 2, h / 2, t / 2], r: { x: 0.03, y: 0.03, z: t / 2 - 0.002 }, step: o.step || 0.05, ne: 3, uvFn: o.uvFn,
      deform: (P, N, U) => {
        const f = Math.pow(Math.max(0, 1 - U[0] * U[0]), 0.7) * Math.pow(Math.max(0, 1 - U[1] * U[1]), 0.7);
        P.z *= 0.1 + 0.9 * f;
        const ce = (U[0] * U[0]) * (U[1] * U[1]); P.x *= 1 - 0.04 * ce; P.y *= 1 - 0.04 * ce;
        P.x *= 1 - 0.05 * (1 - U[1] * U[1]) * U[0] * U[0]; P.y *= 1 - 0.05 * (1 - U[0] * U[0]) * U[1] * U[1];
        const cw = Math.max(Math.abs(U[0]), Math.abs(U[1]));
        P.z += Math.sign(P.z) * 0.004 * Math.sin(Math.atan2(U[1], U[0]) * 9 + (o.ph || 0)) * sstep(0.55, 0.95, cw);
        P.z += Math.sign(P.z) * (fbm(P.x * 7 + (o.ph || 0), P.y * 7, 0) - 0.5) * 0.014;
        if (o.squash) o.squash(P, U);
      },
      matrix: o.matrix });
    // collide with the seat top and back faces (pillow flattens against them)
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      const sy = seatTopY(x, z) + 0.004; if (y < sy && z > -0.2) p[i + 1] = sy + (sy - y) * 0.15;
      const bz = backFrontZ(x, p[i + 1]) + 0.006; if (p[i + 2] < bz && p[i + 1] > 0.44) p[i + 2] = bz + (bz - p[i + 2]) * 0.12;
      if (Math.abs(x) > IN - 0.01 && y < 0.62) p[i] = Math.sign(x) * (IN - 0.01);
    }
    return smoothNormals(g);
  }
  const mk = (pos, rot, order = 'XYZ') => new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, order)), new V3(1, 1, 1));
  // long blue denim cushion lying across the left seat
  add(pillow({ w: 0.66, h: 0.40, t: 0.13, ph: 1, step: 0.045, matrix: mk([-SW - 0.03, 0.50, 0.12], [-Math.PI / 2 + 0.06, 0, 0.14]),
    squash: (P) => { if (P.z < 0) P.z *= 0.5; } }), 'blue', (x, y, z) => mottle(x, y, z));
  // striped throw pillow leaning into the back between the left and middle seats
  add(pillow({ w: 0.46, h: 0.44, t: 0.18, ph: 2, uvFn: (P) => [(P.x + 0.23) / 0.46, (P.y + 0.22) / 0.44], matrix: mk([-SW / 2 + 0.06, 0.68, -0.03], [-0.30, 0.18, 0.12]),
    squash: (P, U) => { P.z += 0.02 * Math.max(0, U[1]) ** 2; } }), 'stripe', () => 1);
  // dark green velvet cushion slumped into the right corner
  add(pillow({ w: 0.42, h: 0.40, t: 0.16, ph: 3, matrix: mk([SW + 0.13, 0.66, -0.04], [-0.38, -0.5, -0.16]),
    squash: (P, U) => { P.z -= 0.02 * Math.max(0, -U[1]) ** 2; } }), 'green', (x, y, z) => mottle(x, y, z));

  // ------------------------------------------------------------------ vertex colours + baked ambient occlusion
  const VS = 0.01, BX0 = -1.3, BY0 = -0.03, BZ0 = -0.62, NX = Math.ceil(2.6 / VS), NY = Math.ceil(1.15 / VS), NZ = Math.ceil(1.25 / VS);
  const occ = new Uint8Array(NX * NY * NZ);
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
  const dirs = []; { const n = 48, ga = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y); dirs.push([Math.cos(ga * i) * r, y, Math.sin(ga * i) * r]); } }
  const isOcc = (x, y, z) => { if (y < 0) return true; const v = vid(x, y, z); return v >= 0 && occ[v] === 1; };
  for (const part of parts) {
    const g = part.geo, p = g.attributes.position.array, n = g.attributes.normal.array, cnt = p.length / 3, col = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
      let m = part.col ? part.col(x, y, z, nx, ny, nz) : 1;
      if (part.mat === 'fabric' && nz < -0.3 && z < -0.4) m *= 1 + 0.75 * sstep(0.3, 0.9, -nz); // rear: compensate for the wall-side shadow
      let sum = 0, wsum = 0;
      const sx = x + nx * 0.018, sy = y + ny * 0.018, sz = z + nz * 0.018;
      for (const d of dirs) {
        const c = d[0] * nx + d[1] * ny + d[2] * nz; if (c < 0.25) continue;
        let hit = 0;
        for (let t = 0; t < 0.22; t += 0.007) { if (isOcc(sx + d[0] * t, sy + d[1] * t, sz + d[2] * t)) { hit = 1 - t / 0.26; break; } }
        sum += hit * c; wsum += c;
      }
      const ao = 1 - 0.65 * (wsum > 0 ? sum / wsum : 0);
      const fl = 1 - 0.35 * Math.exp(-Math.max(0, y) / 0.03) * (ny < 0.5 ? 1 : 0.3);
      m *= Math.pow(ao, 1.25) * fl;
      col[i * 3] = m; col[i * 3 + 1] = m; col[i * 3 + 2] = m;
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }

  console.error('TRIS', parts.map((p, i) => i + ':' + p.mat + ':' + (p.geo.index.count / 3)).join(' '));
  // ------------------------------------------------------------------ merge per material
  const byMat = {};
  for (const { geo, mat } of parts) {
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
    (byMat[mat] = byMat[mat] || []).push(geo.index ? geo : geo);
  }
  for (const [k, list] of Object.entries(byMat)) {
    const merged = mergeGeometries(list, false);
    const mesh = new THREE.Mesh(merged, mats[k]); mesh.castShadow = mesh.receiveShadow = true; mesh.name = k;
    group.add(mesh);
  }
  return group;
}
