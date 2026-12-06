// Black-and-green "racing style" gaming chair (generic budget clone) with a pale striped throw
// draped over the seat. Units: metres, bottom on y = 0, front faces +z.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  let seed = 4242;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rr = (a, b) => a + (b - a) * rnd();
  function makeNoise(n, s) {
    let sd = s; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r();
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = (i, j) => g[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
      const p = a(xi, yi), q = a(xi + 1, yi), s2 = a(xi, yi + 1), t = a(xi + 1, yi + 1);
      return p + (q - p) * ux + (s2 - p) * uy + (p - q - s2 + t) * ux * uy;
    };
  }
  const nzA = makeNoise(32, 77), nzB = makeNoise(64, 991), nzC = makeNoise(16, 31);
  const fbm = (nz, x, y, o = 4) => { let a = 0, f = 1, w = 0.5, t = 0; for (let i = 0; i < o; i++) { a += nz(x * f, y * f) * w; t += w; f *= 2.03; w *= 0.5; } return a / t; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tex = (c, srgb, rx = 1, ry = 1) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  function normalCanvas(hf, w, h, k) {
    const c = canvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const hx = hf[y * w + ((x + 1) % w)] - hf[y * w + ((x - 1 + w) % w)];
      const hy = hf[((y + 1) % h) * w + x] - hf[((y - 1 + h) % h) * w + x];
      const nx = -hx * k, ny = hy * k, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
      d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); return c;
  }
  function worley(size, nc, s) { // tiling pebble-grain height (0..1)
    let sd = s; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const cs = size / nc, fx = new Float32Array(nc * nc), fy = new Float32Array(nc * nc);
    for (let j = 0; j < nc; j++) for (let i = 0; i < nc; i++) { fx[j * nc + i] = (i + 0.1 + 0.8 * r()) * cs; fy[j * nc + i] = (j + 0.1 + 0.8 * r()) * cs; }
    const out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const gi = Math.floor(x / cs), gj = Math.floor(y / cs); let d1 = 1e9, d2 = 1e9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = (gi + di + nc) % nc, jj = (gj + dj + nc) % nc; let dx = fx[jj * nc + ii] - x, dy = fy[jj * nc + ii] - y;
        dx -= Math.round(dx / size) * size; dy -= Math.round(dy / size) * size;
        const dd = dx * dx + dy * dy; if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
      }
      const e = (Math.sqrt(d2) - Math.sqrt(d1)) / cs; out[y * size + x] = Math.min(1, e * 2.4) ** 0.55 * (1 - 0.3 * Math.sqrt(d1) / cs);
    }
    return out;
  }
  const PEB = worley(256, 104, 555); // ~2.5 px cells
  function curve(pts) { // monotone-ish cubic through [x,y]
    const n = pts.length, m = [];
    for (let i = 0; i < n; i++) { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)]; m.push((q[1] - p[1]) / (q[0] - p[0])); }
    return (x) => {
      if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
      let i = 0; while (x > pts[i + 1][0]) i++;
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m[i + 1];
    };
  }

  // ------------------------------------------------------------ upholstery panel baking
  function offsetLine(pts, d) {
    return pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [p[0] - ty / l * d, p[1] + tx / l * d];
    });
  }
  function bakePanel(o) {
    const W = o.w, H = o.h, X = (x) => (x - o.x0) / (o.x1 - o.x0) * W, Y = (v) => (1 - (v - o.v0) / (o.v1 - o.v0)) * H;
    const mpp = (o.x1 - o.x0) / W, px = (m) => m / mpp;
    const layer = () => { const c = canvas(W, H), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round'; return [c, g]; };
    const path = (g, pts, close) => { g.beginPath(); pts.forEach(([x, v], i) => (i ? g.lineTo(X(x), Y(v)) : g.moveTo(X(x), Y(v)))); if (close) g.closePath(); };
    // seam grooves
    const [sc, sg] = layer(); sg.strokeStyle = '#fff'; sg.filter = `blur(${px(0.0011)}px)`; sg.lineWidth = px(0.0035);
    for (const s of o.seams) { path(sg, s); sg.stroke(); }
    // panel puff
    const [p1, pg1] = layer(); pg1.fillStyle = '#fff'; pg1.fillRect(0, 0, W, H); pg1.strokeStyle = '#000'; pg1.lineWidth = px(0.012);
    for (const s of o.seams) { path(pg1, s); pg1.stroke(); }
    const [pc, pg] = layer(); pg.filter = `blur(${px(0.010)}px)`; pg.drawImage(p1, 0, 0);
    // topstitching (double needle, 3 mm off each seam)
    const [tc, tg] = layer(); tg.strokeStyle = '#fff'; tg.lineWidth = px(0.0011); tg.lineCap = 'butt'; tg.setLineDash([px(0.0027), px(0.0010)]);
    for (const s of (o.stitch || o.seams)) for (const d of [-0.0032, 0.0032]) { path(tg, offsetLine(s, d)); tg.stroke(); }
    // green accent panels
    const [gc, gg] = layer(); gg.fillStyle = '#fff'; gg.filter = `blur(${px(0.0006)}px)`; for (const p of o.green) { path(gg, p, true); gg.fill(); }
    // perforation
    const [fc, fg] = layer(); fg.fillStyle = '#fff';
    for (const p of o.perf || []) {
      fg.save(); path(fg, p, true); fg.clip(); const pit = 0.0068;
      for (let v = o.v0, row = 0; v < o.v1; v += pit * 0.866, row++) for (let x = o.x0 + (row % 2) * pit / 2; x < o.x1; x += pit) { fg.beginPath(); fg.arc(X(x), Y(v), px(0.00085), 0, 6.283); fg.fill(); }
      fg.restore();
    }
    // wrinkles: red = ridge, green = valley
    const [wc, wg] = layer(); wg.globalCompositeOperation = 'lighter';
    for (const w of o.wrinkles || []) {
      wg.filter = `blur(${px(w.w * 0.55)}px)`; wg.lineWidth = px(w.w);
      wg.strokeStyle = `rgba(255,0,0,${w.a})`; path(wg, w.pts); wg.stroke();
      wg.strokeStyle = `rgba(0,255,0,${w.a})`; path(wg, offsetLine(w.pts, w.w * 0.9)); wg.stroke();
    }
    // wear: red = flaked top coat (fabric backing), green = cracks; blue = polish
    const [kc, kg] = layer(); kg.globalCompositeOperation = 'lighter';
    for (const f of o.flakes || []) {
      for (let i = 0; i < f.n; i++) {
        const a = rnd() * 6.283, d = Math.sqrt(rnd()) * f.r, cx = f.x + Math.cos(a) * d * 1.6, cv = f.v + Math.sin(a) * d * 0.7, s = rr(0.0008, 0.0035) * (1 - d / f.r * 0.6);
        kg.fillStyle = 'rgba(255,0,0,1)'; kg.beginPath();
        for (let k = 0; k < 7; k++) { const aa = k / 7 * 6.283, q = s * rr(0.5, 1.2); const xx = X(cx + Math.cos(aa) * q), yy = Y(cv + Math.sin(aa) * q * 0.8); k ? kg.lineTo(xx, yy) : kg.moveTo(xx, yy); }
        kg.closePath(); kg.fill();
      }
      kg.strokeStyle = 'rgba(0,255,0,0.9)'; kg.lineWidth = px(0.0004);
      for (let i = 0; i < f.n * 1.6; i++) {
        let x = f.x + rr(-1.8, 1.8) * f.r, v = f.v + rr(-1, 1) * f.r * 0.9; kg.beginPath(); kg.moveTo(X(x), Y(v));
        const dir = rnd() * 6.283; for (let k = 0; k < 4; k++) { x += Math.cos(dir + rr(-0.8, 0.8)) * 0.003; v += Math.sin(dir + rr(-0.8, 0.8)) * 0.003; kg.lineTo(X(x), Y(v)); }
        kg.stroke();
      }
    }
    for (const p of o.polish || []) {
      const gr = kg.createRadialGradient(X(p.x), Y(p.v), 0, X(p.x), Y(p.v), px(p.r)); gr.addColorStop(0, `rgba(0,0,255,${p.a})`); gr.addColorStop(1, 'rgba(0,0,255,0)');
      kg.save(); kg.translate(X(p.x), Y(p.v)); kg.scale(1, p.sy || 1); kg.translate(-X(p.x), -Y(p.v)); kg.fillStyle = gr; kg.fillRect(0, 0, W, H); kg.restore();
    }
    const rd = (c) => c.getContext('2d').getImageData(0, 0, W, H).data;
    const S = rd(sc), P = rd(pc), T = rd(tc), G = rd(gc), F = rd(fc), Wr = rd(wc), K = rd(kc);
    const hf = new Float32Array(W * H), cc = canvas(W, H), cimg = cc.getContext('2d').createImageData(W, H), cd = cimg.data;
    const rc = canvas(W, H), rimg = rc.getContext('2d').createImageData(W, H), rdat = rimg.data;
    const gcol = o.greenCol || [27, 138, 64];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, i4 = i * 4;
      const seam = S[i4] / 255, puff = P[i4] / 255, st = T[i4] / 255, gm = G[i4] / 255, pf = F[i4] / 255;
      const ridge = Wr[i4] / 255, val = Wr[i4 + 1] / 255, fl = K[i4] / 255, ck = K[i4 + 1] / 255, pol = K[i4 + 2] / 255;
      const peb = PEB[(y & 255) * 256 + (x & 255)], lf = fbm(nzA, x / W * 9, y / H * 9 * H / W, 3) - 0.5, mf = nzB(x / 9, y / 9) - 0.5;
      hf[i] = 0.5 + 0.22 * puff - 0.5 * seam + 0.14 * st - 0.18 * pf + 0.075 * (peb - 0.5) * (1 - pf) * (1 - fl) + 0.3 * (ridge - val) - 0.12 * fl - 0.08 * ck;
      let b = (o.base || 21) + lf * 7 + mf * 2 + (peb - 0.5) * 4;
      let r = b, g = b, bl = b + 2;
      const gk = 0.92 + lf * 0.25 + (peb - 0.5) * 0.06;
      r = lerp(r, gcol[0] * gk, gm); g = lerp(g, gcol[1] * gk, gm); bl = lerp(bl, gcol[2] * gk, gm);
      const ao = (1 - 0.7 * seam) * (0.86 + 0.14 * puff) * (1 - 0.45 * pf) * (1 - 0.3 * val + 0.18 * ridge);
      r *= ao; g *= ao; bl *= ao;
      const th = gm > 0.5 ? [22, 92, 46] : (o.thread || [44, 44, 47]), sa = st * 0.85; r = lerp(r, th[0], sa); g = lerp(g, th[1], sa); bl = lerp(bl, th[2], sa);
      r += 4 * pol; g += 4 * pol; bl += 4 * pol;
      const fb = 92 + mf * 30; r = lerp(r, fb, fl); g = lerp(g, fb, fl); bl = lerp(bl, fb - 3, fl);
      r *= 1 - 0.55 * ck; g *= 1 - 0.55 * ck; bl *= 1 - 0.55 * ck;
      cd[i4] = r; cd[i4 + 1] = g; cd[i4 + 2] = bl; cd[i4 + 3] = 255;
      const ro = clamp((o.rough || 0.5) + lf * 0.1 + 0.2 * seam + 0.04 * pf - 0.12 * pol + 0.38 * fl + 0.1 * val + 0.05 * st, 0.2, 1) * 255;
      rdat[i4] = rdat[i4 + 1] = rdat[i4 + 2] = ro; rdat[i4 + 3] = 255;
    }
    cc.getContext('2d').putImageData(cimg, 0, 0); rc.getContext('2d').putImageData(rimg, 0, 0);
    const map = tex(cc, true), nrm = tex(normalCanvas(hf, W, H, 5.5), false), rough = tex(rc, false);
    for (const t of [map, nrm, rough]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1 / (o.x1 - o.x0), 1 / (o.v1 - o.v0)); t.offset.set(-o.x0 / (o.x1 - o.x0), -o.v0 / (o.v1 - o.v0)); }
    return { map, nrm, rough };
  }

  // tiled black PU (sides, back shell)
  function tilePU(size, metres, s) {
    const peb = worley(size, Math.round(metres / 0.0012), s), hf = new Float32Array(size * size);
    const c = canvas(size, size), img = c.getContext('2d').createImageData(size, size), d = img.data;
    const r2 = canvas(size, size), im2 = r2.getContext('2d').createImageData(size, size), d2 = im2.data;
    const nz = makeNoise(8, s + 1);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x, lf = fbm(nz, x / size * 8, y / size * 8, 3) - 0.5, p = peb[i];
      hf[i] = p * 0.5; const b = 21 + lf * 8 + (p - 0.5) * 5;
      d[i * 4] = b; d[i * 4 + 1] = b; d[i * 4 + 2] = b + 2; d[i * 4 + 3] = 255;
      d2[i * 4] = d2[i * 4 + 1] = d2[i * 4 + 2] = clamp(0.52 + lf * 0.14 - (p - 0.5) * 0.06, 0, 1) * 255; d2[i * 4 + 3] = 255;
    }
    c.getContext('2d').putImageData(img, 0, 0); r2.getContext('2d').putImageData(im2, 0, 0);
    const k = 1 / metres;
    return { map: tex(c, true, k, k), nrm: tex(normalCanvas(hf, size, size, 2.2), false, k, k), rough: tex(r2, false, k, k) };
  }
  function tileNoiseNormal(size, metres, s, amp, cellsFine) { // matte plastic / powder coat micro texture
    const nz = makeNoise(cellsFine, s), hf = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) hf[y * size + x] = fbm(nz, x / size * cellsFine, y / size * cellsFine, 3) * amp;
    const t = tex(normalCanvas(hf, size, size, 1), false, 1 / metres, 1 / metres); return t;
  }

  // ------------------------------------------------------------ geometry helpers
  const bins = {};
  function add(key, g, m) { if (m) g.applyMatrix4(m); (bins[key] = bins[key] || []).push(g); return g; }
  const mat4 = (p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], order = 'XYZ') => new THREE.Matrix4().compose(V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], order)), V3(...s));
  function vcol(g, fn) {
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), a = V3(), b = V3();
    for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); if (n) b.fromBufferAttribute(n, i); else b.set(0, 1, 0); const k = fn(a, b); c[i * 3] = k[0]; c[i * 3 + 1] = k[1]; c[i * 3 + 2] = k[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  }
  function lathe(pts, seg = 32) { return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); }
  function sweep(secs, M) { // secs: {c, ax, ay, w, hT, hB, e}
    const pos = [], uv = [], idx = []; let acc = 0;
    secs.forEach((s, i) => {
      if (i) acc += s.c.distanceTo(secs[i - 1].c);
      for (let k = 0; k < M; k++) {
        const a = k / M * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), e = 2 / (s.e || 2.5);
        const x = s.w * Math.sign(cs) * Math.abs(cs) ** e, y = (sn >= 0 ? s.hT : s.hB) * Math.sign(sn) * Math.abs(sn) ** e;
        pos.push(s.c.x + s.ax.x * x + s.ay.x * y, s.c.y + s.ax.y * x + s.ay.y * y, s.c.z + s.ax.z * x + s.ay.z * y); uv.push(k / M * 0.2, acc);
      }
    });
    for (let i = 0; i < secs.length - 1; i++) for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + (k + 1) % M, c = a + M, d = b + M; idx.push(a, b, d, a, d, c); }
    const cap = (i, flip) => {
      const c0 = pos.length / 3, s = secs[i]; pos.push(s.c.x, s.c.y, s.c.z); uv.push(0, 0);
      for (let k = 0; k < M; k++) { const a = i * M + k, b = i * M + (k + 1) % M; flip ? idx.push(c0, b, a) : idx.push(c0, a, b); }
    };
    cap(0, false); cap(secs.length - 1, true);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    // orientation check: make normals point away from section centre
    const p = g.attributes.position, n = g.attributes.normal, s0 = secs[Math.floor(secs.length / 2)], i0 = Math.floor(secs.length / 2) * M;
    const out = V3(p.getX(i0) - s0.c.x, p.getY(i0) - s0.c.y, p.getZ(i0) - s0.c.z);
    if (out.dot(V3(n.getX(i0), n.getY(i0), n.getZ(i0))) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    return g;
  }

  // Upholstered loft: rows along L, each row a rounded "pillow" section (front, right rim, back, left rim).
  function loft(P) {
    const rows = [];
    for (let k = P.n0; k >= 1; k--) { const f = k / P.n0 * Math.PI / 2; rows.push({ L: P.Ls[0] - P.R0 * Math.sin(f), Lc: P.Ls[0], sh: P.R0 * (1 - Math.cos(f)), sq: Math.cos(f), cl: -1 }); }
    for (const L of P.Ls) rows.push({ L, Lc: L, sh: 0, sq: 1, cl: 0 });
    const Le = P.Ls[P.Ls.length - 1];
    for (let k = 1; k <= P.n1; k++) { const f = k / P.n1 * Math.PI / 2; rows.push({ L: Le + P.R1 * Math.sin(f), Lc: Le, sh: P.R1 * (1 - Math.cos(f)), sq: Math.cos(f), cl: 1 }); }
    const { nF, nR, nB } = P, N = nF + nB + 2 * nR, NR = rows.length;
    const G = [], SX = [];
    for (const row of rows) {
      const Lc = row.Lc, Wd = P.W(Lc), a0 = Wd - P.rr, a = Math.max(a0 - row.sh, 0.002);
      const hf = (x) => { const t = Math.min(Math.abs(x) / a0, 1), T = P.Ht(x, t, Lc), B = P.Hb(x, t, Lc), m = (T + B) / 2; return [m + (T - m) * row.sq, m + (B - m) * row.sq]; };
      const sec = [];
      for (let i = 0; i <= nF; i++) { const x = -a + 2 * a * i / nF; sec.push([x, hf(x)[0]]); }
      { const [t, b] = hf(a), m = (t + b) / 2, h = (t - b) / 2; for (let k = 1; k < nR; k++) { const th = Math.PI / 2 - Math.PI * k / nR; sec.push([a + P.rr * Math.cos(th), m + h * Math.sin(th)]); } }
      for (let i = 0; i <= nB; i++) { const x = a - 2 * a * i / nB; sec.push([x, hf(x)[1]]); }
      { const [t, b] = hf(-a), m = (t + b) / 2, h = (t - b) / 2; for (let k = 1; k < nR; k++) { const th = -Math.PI / 2 + Math.PI * k / nR; sec.push([-a - P.rr * Math.cos(th), m + h * Math.sin(th)]); } }
      G.push(sec.map(([x, h]) => P.map(x, h, row.L))); SX.push(sec.map((s) => s[0]));
    }
    // v coordinate: L in body, column arclength in closures
    const VV = rows.map((r) => new Float32Array(N));
    const i0 = P.n0, i1 = P.n0 + P.Ls.length - 1;
    for (let j = 0; j < N; j++) {
      for (let i = i0; i <= i1; i++) VV[i][j] = rows[i].L;
      let acc = 0; for (let i = i0 - 1; i >= 0; i--) { acc += G[i][j].distanceTo(G[i + 1][j]); VV[i][j] = rows[i0].L - acc; }
      acc = 0; for (let i = i1 + 1; i < NR; i++) { acc += G[i][j].distanceTo(G[i - 1][j]); VV[i][j] = rows[i1].L + acc; }
    }
    // ring arclength (signed, 0 at j = 0)
    const RU = rows.map((r, i) => { const u = new Float32Array(N); let acc = 0; for (let j = 1; j < N; j++) { acc += G[i][j].distanceTo(G[i][j - 1]); u[j] = acc; } const tot = acc + G[i][0].distanceTo(G[i][N - 1]); for (let j = 0; j < N; j++) if (j > N / 2) u[j] -= tot; return u; });
    // normals
    const NM = rows.map(() => new Array(N)), tmp = V3(), dS = V3(), dL = V3();
    const ic = Math.floor((i0 + i1) / 2), jc = Math.floor(nF / 2);
    dS.subVectors(G[ic][jc + 1], G[ic][jc - 1]); dL.subVectors(G[ic + 1][jc], G[ic - 1][jc]);
    const outRef = P.map(0, 1, rows[ic].L).sub(P.map(0, 0, rows[ic].L));
    const sgn = tmp.crossVectors(dS, dL).dot(outRef) > 0 ? 1 : -1;
    for (let i = 0; i < NR; i++) for (let j = 0; j < N; j++) {
      dS.subVectors(G[i][(j + 1) % N], G[i][(j - 1 + N) % N]); dL.subVectors(G[Math.min(NR - 1, i + 1)][j], G[Math.max(0, i - 1)][j]);
      const n = V3().crossVectors(dS, dL).multiplyScalar(sgn);
      if (n.lengthSq() < 1e-12) { if (i === 0) n.subVectors(G[0][j], G[1][j]); else n.subVectors(G[i][j], G[i - 1][j]); }
      NM[i][j] = n.normalize();
    }
    function region(qTest, uvFn) {
      const map = new Map(), pos = [], nor = [], uv = [], idx = [];
      const vid = (i, j) => { const key = i * N + j; let v = map.get(key); if (v === undefined) { v = pos.length / 3; map.set(key, v); const p = G[i][j], n = NM[i][j]; pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(...uvFn(i, j)); } return v; };
      for (let i = 0; i < NR - 1; i++) for (let j = 0; j < N; j++) {
        if (!qTest(j)) continue; const j2 = (j + 1) % N;
        const a = vid(i, j), b = vid(i, j2), c = vid(i + 1, j), d = vid(i + 1, j2);
        if (sgn > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
    }
    const front = region((j) => j < nF, (i, j) => [SX[i][j], VV[i][j]]);
    const back = region((j) => j >= nF + nR && j < nF + nR + nB, (i, j) => [SX[i][j], VV[i][j]]);
    const rim = region((j) => (j >= nF && j < nF + nR) || j >= nF + nR + nB, (i, j) => [RU[i][j], VV[i][j]]);
    // piping welt loop
    function welt(r, off) {
      const jR = nF + Math.round(nR * 5 / 6), jL = nF + nR + nB + Math.round(nR / 6), pts = [];
      const pushP = (i, j) => { const p = G[i][j].clone().addScaledVector(NM[i][j], off); if (!pts.length || pts[pts.length - 1].distanceTo(p) > 0.004) pts.push(p); };
      for (let i = 0; i < NR; i++) pushP(i, jR);
      for (let j = nF + nR; j <= nF + nR + nB; j += 2) pushP(NR - 1, j);
      for (let i = NR - 1; i >= 0; i--) pushP(i, jL);
      for (let j = nF + nR + nB; j >= nF + nR; j -= 2) pushP(0, j);
      if (pts[0].distanceTo(pts[pts.length - 1]) < 0.004) pts.pop();
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), Math.round(pts.length * 1.3), r, 5, true);
    }
    return { front, back, rim, welt, G, NM, rows };
  }

  // ======================================================================== layout
  // ---------------- seat cushion (L = z)
  const SEAT = { zb: -0.22, zf: 0.20, bot: 0.358 };
  const sW = (L) => 0.258 - 0.008 * sstep(0.0, 0.2, L);
  const sRR = 0.032;
  const sBol = (L, x) => 0.042 * (1 - 0.55 * sstep(0.0, 0.2, L)) * (x < 0 ? 0.86 : 1);
  const sHt = (x, t, L) => 0.468 + sBol(L, x) * sstep(0.5, 0.98, t) - 0.014 * Math.exp(-(((x + 0.01) / 0.12) ** 2)) * Math.exp(-(((L + 0.03) / 0.14) ** 2))
    + 0.004 * (1 - t ** 4) - 0.008 * sstep(0.05, 0.2, L) + 0.0025 * (nzC(x * 20, L * 20) - 0.5);
  const sHb = (x, t, L) => SEAT.bot + 0.004 * (1 - t * t);
  const sLs = []; for (let i = 0; i <= 32; i++) sLs.push(lerp(SEAT.zb, SEAT.zf, i / 32));
  const seat = loft({ Ls: sLs, W: sW, rr: sRR, Ht: sHt, Hb: sHb, R0: 0.03, n0: 4, R1: 0.05, n1: 7, nF: 32, nR: 9, nB: 8, map: (x, h, L) => V3(x, h, L) });

  // ---------------- backrest (local: x, L up, h toward front)
  const LT = 0.84, RC = 0.04;
  const bWc = curve([[0, 0.25], [0.12, 0.245], [0.28, 0.248], [0.42, 0.262], [0.53, 0.271], [0.60, 0.265], [0.645, 0.24], [0.675, 0.2], [0.70, 0.172], [0.725, 0.16], [0.76, 0.158]]);
  const bW = (L) => { let w = bWc(L); if (L > LT - RC) { const d = L - (LT - RC); w = w - RC + Math.sqrt(Math.max(RC * RC - d * d, 0)); } return w; };
  const bRR = 0.034;
  const wf = (L) => (0.072 * (1 - sstep(0.58, 0.70, L)) + 0.012) * (0.75 + 0.25 * sstep(0, 0.12, L));
  const bHt = (x, t, L) => 0.044 + wf(L) * sstep(0.42, 1.0, t) ** 1.3 + 0.03 * Math.exp(-(((L - 0.2) / 0.11) ** 2)) * (1 - t * t) + 0.007 * (1 - t ** 4) + 0.002 * (nzC(x * 15 + 5, L * 15) - 0.5);
  const bHb = (x, t, L) => -0.052 - 0.006 * (1 - t * t) + 0.45 * wf(L) * sstep(0.5, 1, t) ** 1.5;
  const bLs = []; for (let i = 0; i <= 46; i++) bLs.push(lerp(0.03, 0.81, i / 46)); bLs.push(0.82, 0.828, 0.834, 0.838, 0.84);
  const back = loft({ Ls: bLs, W: bW, rr: bRR, Ht: bHt, Hb: bHb, R0: 0.03, n0: 4, R1: 0.035, n1: 7, nF: 34, nR: 9, nB: 12, map: (x, h, L) => V3(x, L, h) });
  const RECL = -0.18, BACKM = mat4([0, 0.40, -0.30], [RECL, 0, 0]);

  // ---------------- panel textures
  const sample = (f, a, b, n) => { const o = []; for (let i = 0; i <= n; i++) { const v = lerp(a, b, i / n); o.push([f(v), v]); } return o; };
  const bc = (L) => lerp(0.095, 0.058, sstep(0.55, 0.68, L)), bce = (L) => bc(L) + 0.042;
  const BV0 = -0.07, BV1 = 0.955, SLOT = { L: 0.585, x: 0.162, h: 0.10, w: 0.035 };
  const backPanel = (() => {
    const seams = [], green = [], perf = [], wr = [];
    for (const s of [-1, 1]) {
      seams.push(sample((L) => s * bc(L), BV0, BV1, 120)); seams.push(sample((L) => s * bce(L), BV0, BV1, 120));
      green.push([...sample((L) => s * bc(L), BV0, BV1, 120), ...sample((L) => s * bce(L), BV1, BV0, 120)]);
      for (let k = 0; k < 7; k++) { const L0 = rr(0.08, 0.5), x0 = s * (bce(L0) + rr(0.012, 0.05)); wr.push({ pts: sample((L) => x0 + s * 0.003 * Math.sin((L - L0) * 50), L0, L0 + rr(0.04, 0.09), 8), w: 0.006, a: rr(0.12, 0.25) }); }
      for (let L = 0.02; L < 0.78; L += rr(0.03, 0.05)) for (const xs of [bc(L), bce(L)]) wr.push({ pts: [[s * xs - 0.006, L], [s * xs + 0.006, L + rr(-0.004, 0.004)]], w: 0.003, a: 0.25 });
    }
    seams.push([[-bc(0.62) - 0.002, 0.62], [bc(0.62) + 0.002, 0.62]]);
    seams.push([[-bc(0.30), 0.30], [bc(0.30), 0.30]]);
    perf.push([...sample((L) => -bc(L) + 0.008, 0.31, 0.61, 30), ...sample((L) => bc(L) - 0.008, 0.61, 0.31, 30)]);
    perf.push([...sample((L) => -bc(L) + 0.008, 0.0, 0.29, 30), ...sample((L) => bc(L) - 0.008, 0.29, 0.0, 30)]);
    return bakePanel({ w: 1024, h: 2048, x0: -0.256, x1: 0.256, v0: BV0, v1: BV1, seams, green, perf, wrinkles: wr, polish: [{ x: 0, v: 0.25, r: 0.1, a: 0.12, sy: 1.6 }, { x: 0, v: 0.72, r: 0.06, a: 0.1 }] });
  })();
  const SV0 = -0.30, SV1 = 0.40;
  const seatPanel = (() => {
    const c = 0.10, ce = 0.145, seams = [], green = [], wr = [];
    for (const s of [-1, 1]) {
      seams.push([[s * c, SV0], [s * c, SV1]], [[s * ce, SV0], [s * ce, SV1]]);
      green.push([[s * c, SV0], [s * c, SV1], [s * ce, SV1], [s * ce, SV0]]);
      for (let z = -0.2; z < 0.3; z += rr(0.03, 0.05)) for (const xs of [c, ce]) wr.push({ pts: [[s * xs - 0.006, z], [s * xs + 0.006, z + rr(-0.004, 0.004)]], w: 0.003, a: 0.25 });
      for (let k = 0; k < 6; k++) { const z0 = rr(0.02, 0.2), x0 = s * rr(0.16, 0.22); wr.push({ pts: [[x0, z0], [x0 + s * rr(0.01, 0.03), z0 + rr(0.02, 0.05)]], w: 0.004, a: rr(0.3, 0.6) }); }
    }
    for (let k = 0; k < 14; k++) { const v0 = rr(0.215, 0.31), x0 = rr(-0.22, 0.12), len = rr(0.04, 0.16); wr.push({ pts: sample((v) => v, 0, 1, 10).map(([, t]) => [x0 + t * len, v0 + 0.006 * Math.sin(t * 7 + k) + rr(-0.002, 0.002)]), w: rr(0.003, 0.006), a: rr(0.35, 0.8) }); }
    seams.push([[-c, -0.205], [c, -0.205]]);
    const perf = [[[-c + 0.008, -0.195], [c - 0.008, -0.195], [c - 0.008, 0.30], [-c + 0.008, 0.30]]];
    const flakes = [{ x: -0.065, v: 0.262, r: 0.012, n: 34 }, { x: 0.118, v: 0.272, r: 0.007, n: 14 }, { x: -0.19, v: 0.25, r: 0.006, n: 10 }, { x: 0.03, v: 0.285, r: 0.004, n: 6 }];
    return bakePanel({ w: 1024, h: 1472, x0: -0.245, x1: 0.245, v0: SV0, v1: SV1, seams, green, perf, wrinkles: wr, flakes, polish: [{ x: -0.01, v: -0.02, r: 0.14, a: 0.55, sy: 1.2 }, { x: 0, v: 0.24, r: 0.12, a: 0.4, sy: 0.5 }] });
  })();
  // slot alpha (shared by front and back faces of the backrest)
  const slotAlpha = (() => {
    const W = 256, H = 512, c = canvas(W, H), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#000';
    const X = (x) => (x - -0.256) / 0.512 * W, Y = (v) => (1 - (v - BV0) / (BV1 - BV0)) * H;
    for (const s of [-1, 1]) { const x0 = X(s * SLOT.x - SLOT.w / 2), x1 = X(s * SLOT.x + SLOT.w / 2), y0 = Y(SLOT.L + SLOT.h / 2), y1 = Y(SLOT.L - SLOT.h / 2); g.beginPath(); g.roundRect(x0, y0, x1 - x0, y1 - y0, (x1 - x0) / 2); g.fill(); }
    const t = tex(c, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1 / 0.512, 1 / (BV1 - BV0)); t.offset.set(0.256 / 0.512, -BV0 / (BV1 - BV0)); return t;
  })();
  const puT = tilePU(512, 0.06, 808);
  const backShell = (() => {
    const ins = (L) => bW(L) - bRR - 0.028, seams = [], wr = [];
    for (const s of [-1, 1]) {
      seams.push(sample((L) => s * ins(L), 0.0, 0.66, 80));
      for (let k = 0; k < 5; k++) { const L0 = rr(0.05, 0.6), x0 = s * rr(0.05, 0.18); wr.push({ pts: [[x0, L0], [x0 + rr(-0.03, 0.03), L0 + rr(0.04, 0.1)]], w: 0.008, a: rr(0.1, 0.25) }); }
    }
    seams.push(sample((x) => x, -ins(0.66), ins(0.66), 2).map(([x]) => [x, 0.66]));
    return bakePanel({ w: 512, h: 1024, x0: -0.256, x1: 0.256, v0: BV0, v1: BV1, seams, green: [], wrinkles: wr, polish: [], base: 30, thread: [70, 70, 74], rough: 0.36 });
  })();

  // ------------------------------------------------------------ materials
  const puBase = { roughness: 1, clearcoat: 0.18, clearcoatRoughness: 0.42, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(0x404044) };
  const M = {};
  M.backFront = new THREE.MeshPhysicalMaterial({ ...puBase, map: backPanel.map, normalMap: backPanel.nrm, roughnessMap: backPanel.rough, normalScale: new THREE.Vector2(0.8, 0.8), alphaMap: slotAlpha, alphaTest: 0.5 });
  M.seatFront = new THREE.MeshPhysicalMaterial({ ...puBase, map: seatPanel.map, normalMap: seatPanel.nrm, roughnessMap: seatPanel.rough, normalScale: new THREE.Vector2(0.8, 0.8) });
  M.pu = new THREE.MeshPhysicalMaterial({ ...puBase, map: puT.map, normalMap: puT.nrm, roughnessMap: puT.rough, normalScale: new THREE.Vector2(0.7, 0.7) });
  M.puBack = new THREE.MeshPhysicalMaterial({ ...puBase, map: backShell.map, normalMap: backShell.nrm, roughnessMap: backShell.rough, normalScale: new THREE.Vector2(0.7, 0.7), alphaMap: slotAlpha, alphaTest: 0.5 });
  M.slot = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.7, side: THREE.DoubleSide });
  const plasticN = tileNoiseNormal(256, 0.03, 61, 2.2, 48);
  M.plastic = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.62, metalness: 0, normalMap: plasticN, normalScale: new THREE.Vector2(0.35, 0.35) });
  M.wheel = new THREE.MeshPhysicalMaterial({ color: 0x0e0e0f, roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const steelN = tileNoiseNormal(256, 0.05, 71, 3, 24);
  M.steel = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.5, metalness: 0.35, normalMap: steelN, normalScale: new THREE.Vector2(0.25, 0.25) });
  M.chrome = new THREE.MeshStandardMaterial({ color: 0xe8e8ea, metalness: 1, roughness: 0.14 });
  M.green = new THREE.MeshPhysicalMaterial({ color: 0x1f9e4a, roughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.4 });
  M.strap = new THREE.MeshStandardMaterial({ color: 0x111112, roughness: 0.85 });

  // ------------------------------------------------------------ upholstery meshes
  add('seatFront', seat.front); add('pu', seat.rim); add('pu', seat.back); add('pu', seat.welt(0.0042, 0.0015));
  add('backFront', back.front, BACKM); add('pu', back.rim, BACKM); add('puBack', back.back, BACKM); add('pu', back.welt(0.0045, 0.0015), BACKM);
  // harness slot walls
  for (const s of [-1, 1]) {
    const pos = [], idx = [], n = 28;
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2, r = SLOT.w / 2, hh = SLOT.h / 2 - r; let x = s * SLOT.x + Math.cos(a) * r, L = SLOT.L + Math.sin(a) * r + (Math.sin(a) >= 0 ? hh : -hh);
      const a0 = bW(L) - bRR, t = Math.min(Math.abs(x) / a0, 1);
      pos.push(x, L, bHt(x, t, L) - 0.001, x, L, bHb(x, t, L) + 0.001);
    }
    for (let k = 0; k < n; k++) { const a = k * 2, b = ((k + 1) % n) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    add('slot', g, BACKM);
  }

  // ---------------- headrest pillow (in backrest frame)
  {
    const A = 0.14, B = 0.085, C = 0.042, sg = new THREE.SphereGeometry(1, 36, 24), p = sg.attributes.position, uv = sg.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const nx = p.getX(i), ny = p.getY(i), nz = p.getZ(i);
      const xn = Math.sign(nx) * Math.abs(nx) ** 0.32, yn = Math.sign(ny) * Math.abs(ny) ** 0.32, m = Math.max(Math.abs(xn), Math.abs(yn));
      const z = C * Math.sign(nz) * Math.abs(nz) ** 0.75 * (1 - 0.55 * m ** 6) * (1 + 0.08 * (nzC(xn * 3, yn * 3) - 0.5));
      p.setXYZ(i, xn * A * (1 + 0.04 * (1 - yn * yn)), yn * B, z); uv.setXY(i, xn * 0.5 + 0.5, yn * 0.5 + 0.5);
    }
    sg.computeVertexNormals();
    // pillow panel texture
    const pc = bakePanel({ w: 512, h: 320, x0: -0.15, x1: 0.15, v0: -0.094, v1: 0.094, seams: [], stitch: [[[-0.115, -0.06], [0.115, -0.06]], [[-0.115, 0.06], [0.115, 0.06]]], green: [[[-0.2, -0.009], [0.2, -0.009], [0.2, 0.009], [-0.2, 0.009]]],
      wrinkles: [{ pts: [[-0.13, 0.02], [-0.1, 0.03], [-0.07, 0.025]], w: 0.006, a: 0.6 }, { pts: [[0.08, -0.04], [0.12, -0.03]], w: 0.005, a: 0.5 }, { pts: [[-0.12, -0.05], [-0.09, -0.07]], w: 0.005, a: 0.5 }] });
    for (const t of [pc.map, pc.nrm, pc.rough]) { t.repeat.set(1 / 0.3 * 0.28 / 1, 1 / 0.188 * 0.17); t.offset.set(0.5 - 0.5 * t.repeat.x, 0.5 - 0.5 * t.repeat.y); }
    M.pillow = new THREE.MeshPhysicalMaterial({ ...puBase, map: pc.map, normalMap: pc.nrm, roughnessMap: pc.rough, normalScale: new THREE.Vector2(0.8, 0.8) });
    const PL = 0.748, ph = bHt(0, 0, PL) + 0.036;
    const pm = new THREE.Matrix4().multiplyMatrices(BACKM, mat4([0.014, PL, ph], [-0.06, 0.03, -0.045]));
    add('pillow', sg, pm);
    const wp = []; for (let k = 0; k < 96; k++) { const a = k / 96 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); const xn = Math.sign(c) * Math.abs(c) ** 0.32, yn = Math.sign(s) * Math.abs(s) ** 0.32; wp.push(V3(xn * A * (1 + 0.04 * (1 - yn * yn)) * 1.005, yn * B * 1.01, 0)); }
    add('green', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wp, true), 90, 0.0042, 5, true), pm);
    // elastic strap around the head section (slightly twisted)
    const sp = [[-0.112, 0.07], [-0.146, 0.05], [-0.163, 0.0], [-0.156, -0.048], [-0.11, -0.066], [0, -0.07], [0.11, -0.066], [0.156, -0.048], [0.165, 0.0], [0.15, 0.05], [0.118, 0.068]]
      .map(([x, h], i) => V3(x, PL - 0.002 + 0.004 * Math.sin(i), h));
    const cv = new THREE.CatmullRomCurve3(sp, false, 'centripetal'), ns = 60, pos = [], idx = [];
    for (let i = 0; i <= ns; i++) {
      const u = i / ns, p0 = cv.getPointAt(u), T = cv.getTangentAt(u), tw = 0.35 * Math.sin(u * Math.PI * 2.2 + 0.5);
      const Bv = V3(0, Math.cos(tw), 0).addScaledVector(T, 0).add(V3().crossVectors(T, V3(0, 1, 0)).multiplyScalar(Math.sin(tw))).normalize();
      const Nv = V3().crossVectors(T, Bv).normalize();
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = p0.clone().addScaledVector(Bv, a * 0.0125).addScaledVector(Nv, b * 0.0012); pos.push(q.x, q.y, q.z); }
    }
    for (let i = 0; i < ns; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, b, b + 4, a, b + 4, a + 4); }
    const sgm = new THREE.BufferGeometry(); sgm.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sgm.setIndex(idx); sgm.computeVertexNormals();
    sgm.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    add('strap', sgm, BACKM);
  }

  // ------------------------------------------------------------ plastic & steel hardware
  const BLK = 0.0058;
  const dustNz = makeNoise(32, 5150);
  const plasticCol = (dust = 0) => (p, n) => {
    const up = Math.max(0, n.y) ** 2, d = dust * up * (0.15 + 0.85 * sstep(0.35, 0.7, fbm(dustNz, p.x * 9 + 3, p.z * 9 + 1, 3)));
    const v = BLK * (0.9 + 0.2 * dustNz(p.x * 40, p.y * 40 + p.z * 40)) + d * 0.09; return [v, v, v * 1.02];
  };
  // ---- base: hub + 5 arms
  const baseRot = 0.31;
  {
    const hub = lathe([[0, 0.104], [0.043, 0.104], [0.051, 0.112], [0.053, 0.128], [0.052, 0.148], [0.047, 0.158], [0.036, 0.166], [0.031, 0.168], [0.03, 0.172]], 24);
    add('plastic', vcol(hub, plasticCol(0.6)));
    for (let k = 0; k < 5; k++) {
      const a = baseRot + k * Math.PI * 2 / 5, d = V3(Math.cos(a), 0, Math.sin(a)), side = V3(-Math.sin(a), 0, Math.cos(a)), secs = [];
      const rs = [0.03, 0.06, 0.1, 0.15, 0.2, 0.245, 0.28, 0.30, 0.312, 0.322, 0.328, 0.331];
      for (const r of rs) {
        const t = (r - 0.03) / 0.28, tip = r > 0.3 ? Math.sqrt(Math.max(0.04, 1 - ((r - 0.3) / 0.0315) ** 2)) : 1;
        const y = lerp(0.139, 0.104, sstep(0, 1, t)) + 0.004 * Math.sin(t * Math.PI);
        secs.push({ c: d.clone().multiplyScalar(r).setY(y), ax: side, ay: V3(0, 1, 0), w: lerp(0.031, 0.0225, t) * tip, hT: lerp(0.02, 0.0155, t) * tip, hB: 0.011 * tip, e: 3.2 });
      }
      const arm = sweep(secs, 16);
      add('plastic', vcol(arm, (p, n) => { const c = plasticCol(1)(p, n), r = Math.hypot(p.x, p.z), sc = sstep(0.29, 0.33, r) * Math.max(0, n.y + 0.3) * (0.4 + 0.6 * dustNz(p.x * 80, p.z * 80)); return c.map((v) => v + sc * 0.03); }));
      // caster socket boss under the tip
      const boss = new THREE.CylinderGeometry(0.0145, 0.016, 0.02, 18); add('plastic', vcol(boss, plasticCol(0)), mat4([d.x * 0.312, 0.088, d.z * 0.312]));
      // ---- caster
      const ca = rr(0, Math.PI * 2), cm = new THREE.Matrix4().multiplyMatrices(mat4([d.x * 0.312, 0, d.z * 0.312]), mat4([0, 0, 0], [0, ca, 0]));
      const tyre = lathe([[0.006, -0.0085], [0.022, -0.0085], [0.0275, -0.0075], [0.0298, -0.004], [0.0302, 0], [0.0298, 0.004], [0.0275, 0.0075], [0.022, 0.0085], [0.006, 0.0085]], 16);
      for (const sx of [-1, 1]) {
        add('wheel', tyre.clone(), new THREE.Matrix4().multiplyMatrices(cm, mat4([sx * 0.0195, 0.0302, -0.022], [0, 0, Math.PI / 2])));
        add('plastic', vcol(new THREE.CylinderGeometry(0.012, 0.014, 0.003, 18), plasticCol(0)), new THREE.Matrix4().multiplyMatrices(cm, mat4([sx * 0.0285, 0.0302, -0.022], [0, 0, Math.PI / 2])));
      }
      const body = new THREE.Shape(); const zc = -0.022, yc = 0.0302, R = 0.0345;
      for (let i = 0; i <= 10; i++) { const th = (-15 + i * 7.5) * Math.PI / 180; const px = zc + R * Math.cos(th), py = yc + R * Math.sin(th); i ? body.lineTo(px, py) : body.moveTo(px, py); }
      body.lineTo(0.011, 0.077); body.lineTo(-0.009, 0.079);
      for (let i = 0; i <= 10; i++) { const th = (115 + i * 8) * Math.PI / 180; body.lineTo(zc + R * Math.cos(th), yc + R * Math.sin(th)); }
      const bg = new THREE.ExtrudeGeometry(body, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 6 });
      add('plastic', vcol(bg, plasticCol(0.8)), new THREE.Matrix4().multiplyMatrices(cm, mat4([0.011, 0, 0], [0, -Math.PI / 2, 0])));
      const hood = new THREE.Shape(); for (let i = 0; i <= 16; i++) { const th = (12 + i * 9.8) * Math.PI / 180; const px = zc + 0.0372 * Math.cos(th), py = yc + 0.0372 * Math.sin(th); i ? hood.lineTo(px, py) : hood.moveTo(px, py); }
      for (let i = 16; i >= 0; i--) { const th = (12 + i * 9.8) * Math.PI / 180; hood.lineTo(zc + 0.0335 * Math.cos(th), yc + 0.0335 * Math.sin(th)); }
      const hg = new THREE.ExtrudeGeometry(hood, { depth: 0.058, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.001, bevelSegments: 1, curveSegments: 4 });
      add('plastic', vcol(hg, plasticCol(0.9)), new THREE.Matrix4().multiplyMatrices(cm, mat4([0.029, 0, 0], [0, -Math.PI / 2, 0])));
      add('steel', new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 16), new THREE.Matrix4().multiplyMatrices(cm, mat4([0, 0.081, 0])));
    }
  }
  // ---- gas lift: ribbed telescopic shroud + chrome rod
  {
    const pts = [[0.0, 0.165], [0.031, 0.165]];
    for (let y = 0.17; y < 0.228; y += 0.006) pts.push([0.0305, y], [0.0292, y + 0.003]);
    pts.push([0.0305, 0.228], [0.0305, 0.232], [0.0272, 0.234]);
    for (let y = 0.236; y < 0.285; y += 0.006) pts.push([0.0272, y], [0.0262, y + 0.003]);
    pts.push([0.027, 0.287], [0.025, 0.29], [0.0, 0.29]);
    add('plastic', vcol(lathe(pts, 20), plasticCol(0.25)));
    add('chrome', new THREE.CylinderGeometry(0.0128, 0.0128, 0.05, 24), mat4([0, 0.31, 0]));
  }
  // ---- seat tilt mechanism, levers, knob
  {
    add('steel', new RoundedBoxGeometry(0.26, 0.012, 0.22, 2, 0.004), mat4([0, 0.352, 0.0]));
    add('steel', new RoundedBoxGeometry(0.17, 0.045, 0.15, 2, 0.01), mat4([0, 0.324, 0.0]));
    add('steel', new THREE.CylinderGeometry(0.03, 0.033, 0.02, 20), mat4([0, 0.296, 0]));
    // gas lever (right side) with plastic paddle
    add('steel', new THREE.CylinderGeometry(0.0045, 0.0045, 0.16, 10), mat4([0.155, 0.318, 0.03], [0, 0, Math.PI / 2]));
    add('plastic', vcol(new RoundedBoxGeometry(0.055, 0.012, 0.026, 2, 0.005), plasticCol(0)), mat4([0.255, 0.322, 0.035], [0, 0, 0.12]));
    // tilt tension knob (front underneath)
    add('steel', new THREE.CylinderGeometry(0.005, 0.005, 0.07, 10), mat4([0, 0.3, 0.1], [Math.PI / 2 - 0.35, 0, 0]));
    const knob = new THREE.CylinderGeometry(0.024, 0.024, 0.032, 24, 1); const kp = knob.attributes.position;
    for (let i = 0; i < kp.count; i++) { const a = Math.atan2(kp.getZ(i), kp.getX(i)), r = Math.hypot(kp.getX(i), kp.getZ(i)); if (r > 0.02) { const f = 1 + 0.06 * Math.cos(a * 12); kp.setX(i, kp.getX(i) * f); kp.setZ(i, kp.getZ(i) * f); } }
    knob.computeVertexNormals(); add('plastic', vcol(knob, plasticCol(0.4)), mat4([0, 0.288, 0.142], [Math.PI / 2 - 0.35, 0, 0]));
    // seat-side frame rails
    for (const s of [-1, 1]) add('steel', new RoundedBoxGeometry(0.03, 0.02, 0.42, 2, 0.006), mat4([s * 0.17, 0.352, -0.02]));
  }
  // ---- armrests
  for (const s of [-1, 1]) {
    const xp = s * 0.286, zp = -0.035;
    add('steel', new RoundedBoxGeometry(0.21, 0.009, 0.056, 2, 0.003), mat4([s * 0.19, 0.343, zp]));
    add('steel', new RoundedBoxGeometry(0.03, 0.04, 0.06, 2, 0.006), mat4([xp, 0.352, zp]));
    const secs = [];
    for (const y of [0.335, 0.36, 0.42, 0.5, 0.57, 0.62, 0.64, 0.652, 0.66]) {
      const t = (y - 0.335) / 0.3, fl = sstep(0.6, 0.66, y);
      secs.push({ c: V3(xp - s * 0.008 * t, y, zp + 0.025 * t), ax: V3(1, 0, 0), ay: V3(0, 0, 1), w: lerp(0.021, 0.016, t) + 0.012 * fl, hT: lerp(0.033, 0.026, t) + 0.06 * fl, hB: lerp(0.033, 0.026, t) + 0.05 * fl, e: 3 });
    }
    add('plastic', vcol(sweep(secs, 24), plasticCol(0.3)));
    add('plastic', vcol(new RoundedBoxGeometry(0.008, 0.03, 0.018, 2, 0.003), plasticCol(0)), mat4([xp + s * 0.019, 0.6, zp + 0.02]));
    // pad
    const pad = new RoundedBoxGeometry(0.09, 0.034, 0.25, 3, 0.013), pp = pad.attributes.position;
    for (let i = 0; i < pp.count; i++) if (pp.getY(i) > 0) pp.setY(i, pp.getY(i) + 0.004 * (1 - (pp.getX(i) / 0.045) ** 2) * (1 - (pp.getZ(i) / 0.125) ** 4));
    pad.computeVertexNormals();
    add('pad', pad, mat4([xp - s * 0.004, 0.668, zp + 0.035], [0, s * 0.02, 0]));
  }
  // arm pad PU (crackle at the front end)
  {
    const pc = bakePanel({ w: 256, h: 512, x0: 0, x1: 1, v0: 0, v1: 1, seams: [], green: [], wrinkles: [{ pts: [[0.2, 0.85], [0.8, 0.86]], w: 0.03, a: 0.4 }],
      flakes: [{ x: 0.4, v: 0.92, r: 0.06, n: 26 }, { x: 0.65, v: 0.12, r: 0.04, n: 12 }, { x: 0.3, v: 0.6, r: 0.025, n: 6 }], polish: [{ x: 0.5, v: 0.5, r: 0.5, a: 0.4, sy: 0.4 }] });
    M.pad = new THREE.MeshPhysicalMaterial({ ...puBase, map: pc.map, normalMap: pc.nrm, roughnessMap: pc.rough, normalScale: new THREE.Vector2(0.3, 0.3) });
  }
  // ---- recline hinge brackets + round covers, recline lever
  {
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape(); sh.moveTo(0.12, -0.012); sh.lineTo(-0.02, -0.012); sh.quadraticCurveTo(-0.05, -0.01, -0.05, 0.03); sh.lineTo(-0.05, 0.12); sh.quadraticCurveTo(-0.05, 0.14, -0.03, 0.14); sh.lineTo(-0.01, 0.14); sh.quadraticCurveTo(0.01, 0.14, 0.01, 0.12); sh.lineTo(0.01, 0.05); sh.quadraticCurveTo(0.012, 0.022, 0.04, 0.02); sh.lineTo(0.12, 0.02); sh.closePath();
      const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 6 });
      // plate in (z,y) of backrest frame, origin near pivot
      add('steel', bg, new THREE.Matrix4().multiplyMatrices(BACKM, mat4([s * 0.254 + (s > 0 ? 0.006 : 0), 0.03, 0.0], [0, -Math.PI / 2, 0])));
      const cap = lathe([[0, 0.016], [0.02, 0.0155], [0.033, 0.012], [0.039, 0.006], [0.041, 0.0], [0.0, 0.0]], 32);
      add('plastic', vcol(cap, plasticCol(0.2)), new THREE.Matrix4().multiplyMatrices(BACKM, mat4([s * 0.27, 0.06, -0.01], [0, 0, -s * Math.PI / 2])));
      add('steel', new RoundedBoxGeometry(0.012, 0.025, 0.2, 2, 0.004), mat4([s * 0.262, 0.373, -0.15]));
    }
    add('steel', new THREE.CylinderGeometry(0.005, 0.005, 0.14, 10), mat4([0.288, 0.39, -0.12], [Math.PI / 2 - 0.1, 0, 0]));
    add('plastic', vcol(new RoundedBoxGeometry(0.014, 0.022, 0.06, 2, 0.006), plasticCol(0)), mat4([0.29, 0.396, -0.04], [-0.1, 0, 0]));
  }

  // ------------------------------------------------------------ striped throw draped over the seat
  {
    const nu = 32, nt = 46, U = 0.31, TL = 0.64, zs = -0.19, zr = SEAT.zf, off = 0.005;
    const Pt = [], NMt = [], UVt = [];
    const top = (x, z) => { const a0 = sW(z) - sRR, t = Math.min(Math.abs(x) / a0, 1), h = sHt(clamp(x, -a0, a0), t, z), cr = sHt(Math.sign(x || 1) * a0, 1, z); return h + 0.5 * (cr - h) * (1 - t) ** 0.5 * 0.9; };
    for (let j = 0; j <= nt; j++) {
      const row = [], t = j / nt * TL;
      for (let i = 0; i <= nu; i++) {
        const u = -U + 2 * U * i / nu; let xw = u + 0.025 + 0.06 * (t - 0.3);
        let y, z, hang = 0; const zt = zs + t;
        const a0 = sW(Math.min(zt, zr)) - sRR, ax = Math.abs(xw);
        const ymid = (sHt(0, 0, zr) + sHb(0, 0, zr)) / 2, Ry = sHt(clamp(xw, -a0, a0), Math.min(ax / a0, 1), zr) - ymid + off, Rz = 0.05 + off + 0.008;
        const arcQ = Math.PI / 4 * (Ry + Rz);
        if (zt <= zr) { z = zt; y = top(xw, zt) + off; }
        else {
          const d = zt - zr;
          if (d < arcQ) { const f = d / arcQ * Math.PI / 2; z = zr + Rz * Math.sin(f); y = ymid + Ry * Math.cos(f); }
          else { const e = d - arcQ; hang = e; z = zr + Rz + 0.004 + 0.07 * e + (0.1 * e) * (0.55 * Math.sin(u * 2 * Math.PI / 0.13 + 0.7) + 0.3 * Math.sin(u * 2 * Math.PI / 0.071 + 2.1)); y = ymid - e; xw *= 1 + 0.12 * e; }
        }
        // side wrap over the bolster rim
        let x = xw; const ex = ax - a0;
        if (ex > 0) {
          const zz = Math.min(zt, zr), cr = sHt(Math.sign(xw) * a0, 1, zz), mid = (cr + SEAT.bot) / 2, Rr = sRR + off, Ryy = cr - mid + off, aq = Math.PI / 4 * (Rr + Ryy);
          const fade = 1;
          let dx, dy; if (ex < aq) { const f = ex / aq * Math.PI / 2; dx = Rr * Math.sin(f); dy = Ryy * (1 - Math.cos(f)); } else { dx = Rr + 0.05 * (ex - aq); dy = Ryy + (ex - aq); }
          x = Math.sign(xw) * (a0 + dx * fade + (ex) * (1 - fade)); y -= dy * fade;
        }
        // soft folds and a diagonal ridge on the seat
        y += 0.004 * (fbm(nzB, u * 9 + 3, t * 9, 3) - 0.5) + 0.007 * Math.exp(-(((u * 0.7 + t - 0.22) / 0.025) ** 2)) * (1 - hang * 6) * (zt < zr ? 1 : 0);
        y += 0.006 * Math.sin(u * 40 + 1) * sstep(0.1, 0.2, hang);
        if (zt < zr + 0.02) { // a couple of soft folds lying across the seat
          y += 0.009 * Math.exp(-(((u * 0.35 - t + 0.36) / 0.018) ** 2)) * sstep(-0.3, -0.1, u) + 0.006 * Math.exp(-(((u * -0.5 - t + 0.12) / 0.015) ** 2)) * sstep(-0.05, 0.15, u);
          y += 0.004 * Math.exp(-(((t - 0.03) / 0.02) ** 2)); // rolled back edge
        }
        row.push(V3(x, y, z)); UVt.push(u, t);
      }
      Pt.push(row);
    }
    for (let j = 0; j <= nt; j++) { const r = []; for (let i = 0; i <= nu; i++) {
      const du = V3().subVectors(Pt[j][Math.min(nu, i + 1)], Pt[j][Math.max(0, i - 1)]), dv = V3().subVectors(Pt[Math.min(nt, j + 1)][i], Pt[Math.max(0, j - 1)][i]);
      r.push(V3().crossVectors(dv, du).normalize()); } NMt.push(r); }
    const pos = [], nor = [], uvs = [], idx = [], th = 0.0035;
    const pushV = (p, n, u, v) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uvs.push(u, v); return pos.length / 3 - 1; };
    const topI = [], botI = [];
    for (let j = 0; j <= nt; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i; topI.push(pushV(Pt[j][i], NMt[j][i], UVt[k * 2], UVt[k * 2 + 1])); }
    for (let j = 0; j <= nt; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i, n = NMt[j][i]; botI.push(pushV(Pt[j][i].clone().addScaledVector(n, -th), n.clone().negate(), UVt[k * 2], UVt[k * 2 + 1])); }
    const id = (j, i) => j * (nu + 1) + i;
    for (let j = 0; j < nt; j++) for (let i = 0; i < nu; i++) {
      const a = id(j, i), b = id(j, i + 1), c = id(j + 1, i), d = id(j + 1, i + 1);
      idx.push(topI[a], topI[d], topI[b], topI[a], topI[c], topI[d]);
    }
    const edge = (list) => { for (let k = 0; k < list.length - 1; k++) { const [a, b] = [list[k], list[k + 1]]; const p0 = Pt[a[0]][a[1]], p1 = Pt[b[0]][b[1]]; const n = V3().subVectors(p1, p0).cross(NMt[a[0]][a[1]]).normalize();
      const i0 = pushV(p0, n, 0, 0), i1 = pushV(p1, n, 0.01, 0), i2 = pushV(p1.clone().addScaledVector(NMt[b[0]][b[1]], -th), n, 0.01, 0.003), i3 = pushV(p0.clone().addScaledVector(NMt[a[0]][a[1]], -th), n, 0, 0.003); idx.push(i0, i3, i2, i0, i2, i1); } };
    const e1 = [], e2 = [], e3 = [], e4 = [];
    for (let i = 0; i <= nu; i++) { e1.push([0, nu - i]); e3.push([nt, i]); } for (let j = 0; j <= nt; j++) { e2.push([j, 0]); e4.push([nt - j, nu]); }
    edge(e3); edge(e1); edge(e2); edge(e4);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
    add('throw', g);
    // fabric textures: stripes (colour) + weave (normal)
    const S = 512, c = canvas(S, S), cg = c.getContext('2d'), img = cg.createImageData(S, S), dd = img.data;
    const band = (v) => { // v in 0..1 across one 0.24 m repeat
      const m = v * 0.24; let col = [201, 165, 150];
      if (m > 0.03 && m < 0.068) col = [227, 207, 196]; if (Math.abs(m - 0.026) < 0.0022 || Math.abs(m - 0.072) < 0.0022) col = [155, 116, 102];
      if (m > 0.15 && m < 0.162) col = [218, 194, 182]; if (Math.abs(m - 0.19) < 0.0012) col = [170, 132, 118]; return col;
    };
    const hf = new Float32Array(S * S), nzS = makeNoise(64, 3131);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const col = band(y / S), yarn = 0.94 + 0.08 * nzS(x / 1.5, y / 40) + 0.05 * (nzS(x / 30, y / 2) - 0.5), lf = 0.96 + 0.06 * fbm(nzS, x / 60, y / 60, 3);
      const i = (y * S + x) * 4; dd[i] = col[0] * yarn * lf; dd[i + 1] = col[1] * yarn * lf; dd[i + 2] = col[2] * yarn * lf; dd[i + 3] = 255;
    }
    cg.putImageData(img, 0, 0);
    const W2 = 256; for (let y = 0; y < W2; y++) for (let x = 0; x < W2; x++) { // twill weave, 16 threads per tile
      const tx = Math.floor(x / 16), ty = Math.floor(y / 16), fx = (x % 16) / 16, fy = (y % 16) / 16, over = ((tx + ty) % 4) < 2;
      hf[y * W2 + x] = over ? Math.sin(fy * Math.PI) * 0.6 + 0.4 * Math.sin(fx * Math.PI) : Math.sin(fx * Math.PI) * 0.6 + 0.4 * Math.sin(fy * Math.PI) - 0.15;
    }
    const ft = tex(c, true, 1 / 0.24, 1 / 0.24), fn = tex(normalCanvas(hf, W2, W2, 1.6), false, 1 / 0.016, 1 / 0.016);
    M.throw = new THREE.MeshPhysicalMaterial({ map: ft, normalMap: fn, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.88, sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xf2dcd0), side: THREE.DoubleSide });
  }

  // ------------------------------------------------------------ assemble (merge per material)
  const group = new THREE.Group(); group.name = 'gaming_chair';
  for (const [key, list] of Object.entries(bins)) {
    const mat = M[key], needC = !!mat.vertexColors;
    const gs = list.map((g0) => {
      let g = g0; if (!g.index) { const n = g.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (needC && !g.attributes.color) vcol(g, () => [BLK, BLK, BLK]);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(needC ? ['color'] : [])].includes(k)) g.deleteAttribute(k);
      return g;
    });
    const merged = mergeGeometries(gs, false); if (!merged) { console.error('merge failed', key); continue; }
    const mesh = new THREE.Mesh(merged, mat); mesh.name = key; group.add(mesh); console.error('TRI', key, merged.index.count / 3);
  }
  // centre the footprint on x = 0 / z = 0, bottom on y = 0
  const bb = new THREE.Box3().setFromObject(group), cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  for (const m of group.children) m.position.set(-cx, -bb.min.y, -cz);
  return group;
}
