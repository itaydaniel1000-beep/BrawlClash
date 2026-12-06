// Carved Black Forest cuckoo clock (entrance wall), procedural, metres.
// Two-tier chalet case: pitched two-board roof with carved shingles and a leaf crest,
// upper storey with an arched cuckoo door and two cream round-topped windows, a moulded
// mid ledge, a wreath of undercut carved leaves (and acorns) around a dark wooden dial
// with applied bone numerals and filigree hands, a deep bowed base platform, two cast-iron
// pine-cone weights on brass link chains (free ends looped up onto a cup hook), and a
// leaf-bob pendulum. Back on z = 0, object in +z, centred on x = 0, lowest point y = 0.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const C = (h) => new THREE.Color(h);

  // ---------------------------------------------------------------- random / noise
  let s0 = 1234567;
  const rnd = () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; };
  const R = (a, b) => a + (b - a) * rnd();
  const hash = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; };
  const md = (a, p) => ((a % p) + p) % p;
  function vn(x, y, px, py, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(md(xi, px), md(yi, py), s), b = hash(md(xi + 1, px), md(yi, py), s);
    const c = hash(md(xi, px), md(yi + 1, py), s), d = hash(md(xi + 1, px), md(yi + 1, py), s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, px, py, s, oct = 4) { let t = 0, a = 0.5, f = 1, n = 0; for (let o = 0; o < oct; o++) { t += a * vn(x * f, y * f, px * f, py * f, s + o * 17); n += a; a *= 0.5; f *= 2; } return t / n; }

  // ---------------------------------------------------------------- textures
  function canvasTex(n, fill, srgb) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
    const img = g.createImageData(n, n); fill(img.data); g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  }
  function normalFrom(h, n, k) {
    return canvasTex(n, (d) => {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dx = (h[y * n + (x + 1) % n] - h[y * n + (x - 1 + n) % n]) * k;
        const dy = (h[((y - 1 + n) % n) * n + x] - h[((y + 1) % n) * n + x]) * k;
        const l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
        d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
      }
    }, false);
  }
  // fine lime-wood detail (grey multiplier) — grain runs along v
  const WN = 512, wh = new Float32Array(WN * WN), wl = new Float32Array(WN * WN);
  for (let y = 0; y < WN; y++) for (let x = 0; x < WN; x++) {
    const u = x / WN, v = y / WN;
    const warp = fbm(u * 6, v * 1.5, 6, 2, 3, 3) * 2.5;
    const gr = 0.5 + 0.5 * Math.sin(2 * Math.PI * (u * 90 + warp));
    const fine = vn(u * 260, v * 30, 260, 30, 9);
    const pore = hash(x, Math.floor(y / 3), 5) > 0.985 ? 1 : 0;
    const blot = fbm(u * 4, v * 4, 4, 4, 21, 3);
    wh[y * WN + x] = gr * 0.25 + fine * 0.3 - pore * 0.5 + blot * 0.3;
    wl[y * WN + x] = 0.82 + 0.045 * Math.pow(gr, 2) + 0.06 * fine - 0.12 * pore + 0.12 * (blot - 0.5);
  }
  const woodMap = canvasTex(WN, (d) => { for (let i = 0; i < WN * WN; i++) { const l = Math.min(1, wl[i]); d[i * 4] = l * 255; d[i * 4 + 1] = l * 0.97 * 255; d[i * 4 + 2] = l * 0.94 * 255; d[i * 4 + 3] = 255; } }, true);
  const woodRough = canvasTex(WN, (d) => { for (let i = 0; i < WN * WN; i++) { const r = 0.5 + 0.12 * (1 - wl[i]) + 0.05 * wh[i]; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.min(1, r) * 255; d[i * 4 + 3] = 255; } }, false);
  const woodNorm = normalFrom(wh, WN, 0.8);

  // carved shingles for roof top (rows along u = down-slope)
  const SN = 512, sh = new Float32Array(SN * SN), sl = new Float32Array(SN * SN);
  const ROWS = 11, PER = 7;
  for (let y = 0; y < SN; y++) for (let x = 0; x < SN; x++) {
    const ru = x / SN * ROWS, row = Math.floor(ru), fu = ru - row;
    const fvv = y / SN * PER + (row % 2) * 0.5 + (hash(row, 3, 7) - 0.5) * 0.15, cell = Math.floor(fvv), fv = fvv - cell;
    const d = (fv - 0.5) * 2, edge = 1 - 0.3 * d * d;
    let h, l;
    if (Math.abs(d) > 0.93) { h = 0.05; l = 0.45; }
    else if (fu < edge) { const t = fu / edge; h = 0.25 + 0.75 * Math.pow(t, 0.7) - 0.15 * Math.pow(t, 12); l = 0.72 + 0.22 * t + 0.08 * (hash(row, cell, 2) - 0.5); }
    else { h = 0.02; l = 0.4; }
    const n2 = vn(x / SN * 200, y / SN * 24, 200, 24, 4);
    sh[y * SN + x] = h + n2 * 0.08; sl[y * SN + x] = l * (0.9 + 0.1 * n2);
  }
  const shingleMap = canvasTex(SN, (d) => { for (let i = 0; i < SN * SN; i++) { const l = sl[i]; d[i * 4] = l * 255; d[i * 4 + 1] = l * 0.97 * 255; d[i * 4 + 2] = l * 0.94 * 255; d[i * 4 + 3] = 255; } }, true);
  const shingleRough = canvasTex(SN, (d) => { for (let i = 0; i < SN * SN; i++) { const r = 0.55 + 0.25 * (1 - sl[i]); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.min(1, r) * 255; d[i * 4 + 3] = 255; } }, false);
  const shingleNorm = normalFrom(sh, SN, 5);
  [shingleMap, shingleRough, shingleNorm].forEach((t) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; });

  // dial face: dark wood disc with applied bone roman numerals
  const dialTex = (() => {
    const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
    const img = g.createImageData(n, n), d = img.data;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n, v = y / n, r = Math.hypot(u - 0.5, v - 0.5) * 2;
      const gr = 0.5 + 0.5 * Math.sin(2 * Math.PI * (u * 30 + fbm(u * 5, v * 1.2, 5, 2, 31, 3) * 2));
      let l = 0.88 + 0.1 * gr + 0.06 * (vn(u * 300, v * 20, 300, 20, 2) - 0.5);
      l *= 1 - 0.25 * Math.pow(Math.min(1, r), 6);
      if (Math.abs(r - 0.93) < 0.008) l *= 0.55; // turned groove
      const i = (y * n + x) * 4; d[i] = 0x40 * l; d[i + 1] = 0x27 * l; d[i + 2] = 0x18 * l; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const H = 78, thick = 12, thin = 5;
    const glyphW = { I: 0.26 * H, V: 0.66 * H, X: 0.66 * H };
    function glyph(ch, x0, w) {
      g.beginPath();
      if (ch === 'I') { g.lineWidth = thick; g.moveTo(x0 + w / 2, -H / 2 + 3); g.lineTo(x0 + w / 2, H / 2 - 3); g.stroke(); }
      if (ch === 'V') { g.lineWidth = thick; g.moveTo(x0 + 6, -H / 2 + 3); g.lineTo(x0 + w / 2, H / 2 - 3); g.stroke(); g.beginPath(); g.lineWidth = thin; g.moveTo(x0 + w - 6, -H / 2 + 3); g.lineTo(x0 + w / 2, H / 2 - 3); g.stroke(); }
      if (ch === 'X') { g.lineWidth = thick; g.moveTo(x0 + 6, -H / 2 + 3); g.lineTo(x0 + w - 6, H / 2 - 3); g.stroke(); g.beginPath(); g.lineWidth = thin; g.moveTo(x0 + w - 6, -H / 2 + 3); g.lineTo(x0 + 6, H / 2 - 3); g.stroke(); }
    }
    const nums = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (const pass of [0, 1]) {
      for (let h = 0; h < 12; h++) {
        const s = nums[h], gap = 3; let W = 0; for (const ch of s) W += glyphW[ch] + gap; W -= gap;
        g.save(); g.translate(n / 2 + (pass ? 0 : 3), n / 2 + (pass ? 0 : 4)); g.rotate(h * Math.PI / 6); g.translate(0, -n * 0.385);
        g.strokeStyle = g.fillStyle = pass ? '#e9dfc4' : 'rgba(10,5,2,0.55)'; g.lineCap = 'butt';
        if (!pass) g.filter = 'blur(3px)';
        let x = -W / 2; for (const ch of s) { glyph(ch, x, glyphW[ch]); x += glyphW[ch] + gap; }
        g.fillRect(-W / 2 - 4, -H / 2, W + 8, thin); g.fillRect(-W / 2 - 4, H / 2 - thin, W + 8, thin);
        g.filter = 'none'; g.restore();
      }
    }
    // small bone pip ring at minutes 0/15/30/45 positions between numerals? (none on Black Forest dials) — keep plain
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();

  // ---------------------------------------------------------------- buckets
  const buckets = {};
  const WHITE = C(0xffffff);
  function add(name, geom, m4, color) {
    let g = geom.index ? geom.toNonIndexed() : geom.clone();
    g.clearGroups();
    if (m4) g.applyMatrix4(m4);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    if (!g.attributes.color) {
      const c = color || WHITE, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
    }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    (buckets[name] = buckets[name] || []).push(g);
  }
  const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
    new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ')), V3(sx, sy, sz));
  const scaleUV = (g, su, sv = su) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; };
  const swapUV = (g) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const a = uv.getX(i); uv.setX(i, uv.getY(i)); uv.setY(i, a); } return g; };
  const rbox = (w, h, d, r, seg = 1) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-5, h / 2 - 1e-5, d / 2 - 1e-5));

  // palette (sRGB, multiplied by the ~0.85 detail map)
  const W_MID = C(0x5a3522), W_DK = C(0x2a1810), W_LT = C(0x8c5e3e), W_RECESS = C(0x311c12);
  const ROOF = C(0x3c2416), CREAM = C(0xd2c094), BONE = C(0xe6dcc0);
  const BRASS = C(0xa88f55), BRASS_DK = C(0x7d6a3e), BRASS_LT = C(0xbaa064);
  const IRON = C(0x3b2c20), IRON_LT = C(0x6a5038), IRON_DK = C(0x1c140e);
  const woodC = (t) => W_MID.clone().lerp(t < 0 ? W_DK : W_LT, Math.abs(t));

  // ---------------------------------------------------------------- carved leaf generator
  // Leaf in local XY (base at origin, tip at +y), facing +z; faceted (flat normals) like knife cuts.
  function leafGeom(o) {
    const L = o.len, Wd = o.wid, lobes = o.lobes, ph = o.ph ?? R(0, 0.4), amp = o.amp ?? 0.35;
    const us = new Set([0, 1]);
    for (let j = 0; j <= 4 * lobes + 4; j++) { const u = (j / 4 - ph) / lobes; if (u > 0.02 && u < 0.98) us.add(+u.toFixed(4)); }
    const U = [...us].sort((a, b) => a - b);
    const Vs = [-1, -0.5, 0, 0.5, 1];
    const aL = amp * R(0.75, 1.25), aR = amp * R(0.75, 1.25), wph = R(0, 6.28);
    const tone = o.tone ?? R(-0.35, 0.12), thick = o.thick ?? 0.0035;
    const hw = (u, sd) => {
      const env = Math.pow(Math.sin(Math.PI * Math.pow(u, o.bp ?? 0.7)), 0.8);
      const a = sd < 0 ? aL : aR, lb = Math.pow(Math.abs(Math.sin(Math.PI * (lobes * u + ph))), 0.55);
      return Wd * 0.5 * env * (1 - a + a * lb);
    };
    const P = (u, v) => {
      const x = v * hw(u, v < 0 ? -1 : 1) + (o.bend || 0) * u * u * L, y = u * L;
      let z = (o.arch ?? 0.0022) * (1 - v * v) * Math.sin(Math.PI * Math.min(1, 0.15 + u)) - (v === 0 ? (o.groove ?? 0.0009) * Math.sin(Math.PI * Math.min(1, u * 1.1)) : 0);
      z += (o.curl ?? 0.25) * u * u * L * 0.25;
      z += (o.wave ?? 0.0015) * v * v * Math.sin(2 * Math.PI * (lobes * u + ph) + wph);
      z += (o.twist || 0) * v * u * Wd * 0.5;
      return [x, y, z];
    };
    const col = (u, v, part) => {
      const c = woodC(tone);
      if (part === 0) {
        const av = Math.abs(v);
        if (av < 0.01) c.lerp(W_DK, 0.55); else c.lerp(W_LT, 0.45 * av * av);
        if (u < 0.15) c.lerp(W_DK, 0.6 * (1 - u / 0.15));
        if (u > 0.8) c.lerp(W_LT, 0.45 * (u - 0.8) / 0.2);
      } else c.lerp(W_DK, part === 1 ? 0.5 : 0.75);
      return c;
    };
    const pos = [], cols = [];
    const tri = (a, b, c2, ca, cb, cc) => {
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]];
      const cr = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]);
      if (cr < 1e-11) return;
      pos.push(...a, ...b, ...c2); cols.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    };
    const G = U.map((u) => Vs.map((v) => P(u, v)));
    const GC = U.map((u) => Vs.map((v) => col(u, v, 0)));
    const down = (p, t = thick) => [p[0], p[1], p[2] - t];
    for (let i = 0; i < U.length - 1; i++) for (let j = 0; j < 4; j++) {
      const a = G[i][j], b = G[i][j + 1], c2 = G[i + 1][j + 1], d = G[i + 1][j];
      tri(a, b, c2, GC[i][j], GC[i][j + 1], GC[i + 1][j + 1]); tri(a, c2, d, GC[i][j], GC[i + 1][j + 1], GC[i + 1][j]);
      if (o.closed) { tri(down(a), down(c2), down(b), GC[i][j], GC[i + 1][j + 1], GC[i][j + 1]); tri(down(a), down(d), down(c2), GC[i][j], GC[i + 1][j], GC[i + 1][j + 1]); }
    }
    for (let i = 0; i < U.length - 1; i++) {
      const cs = col(U[i], 1, 1), cb = col(U[i], 1, 2);
      // right edge (+x)
      let T0 = G[i][4], T1 = G[i + 1][4];
      tri(T0, down(T0), T1, cs, cb, cs); tri(down(T0), down(T1), T1, cb, cb, cs);
      // left edge (-x)
      T0 = G[i][0]; T1 = G[i + 1][0];
      tri(T0, T1, down(T0), cs, cs, cb); tri(down(T0), T1, down(T1), cb, cs, cb);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 5 + 0.3, pos[i + 1] * 5);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  // place a leaf: base point, in-plane direction angle phi (0 = +x), tilt lifts tip off the panel
  function leaf(x, y, z, phi, tilt, opts, roll = 0) {
    const g = leafGeom(opts);
    const m = new THREE.Matrix4().makeTranslation(x, y, z)
      .multiply(new THREE.Matrix4().makeRotationZ(phi - Math.PI / 2))
      .multiply(new THREE.Matrix4().makeRotationX(tilt))
      .multiply(new THREE.Matrix4().makeRotationY(roll));
    add('wood', g, m);
  }
  function acorn(x, y, z, phi, s = 1) {
    const nut = new THREE.SphereGeometry(0.0055 * s, 9, 7); nut.scale(1, 1.45, 1); nut.translate(0, 0.006 * s, 0);
    const cup = new THREE.SphereGeometry(0.0062 * s, 9, 4, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5); cup.rotateX(Math.PI); cup.scale(1, 0.75, 1); cup.translate(0, 0.0012 * s, 0);
    const stem = new THREE.CylinderGeometry(0.0012 * s, 0.0015 * s, 0.006 * s, 5); stem.translate(0, -0.0035 * s, 0);
    const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(phi - Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationX(0.5));
    add('wood', nut, m, W_LT.clone().lerp(W_MID, 0.25));
    add('wood', cup, m, W_DK.clone().lerp(W_MID, 0.4));
    add('wood', stem, m, W_DK);
  }

  // ---------------------------------------------------------------- key dimensions (base underside = y 0)
  const PLAT_T = 0.022, CASE_HW = 0.115, CASE_D = 0.125, Y_EAVE = 0.29, PITCH = 37 * Math.PI / 180;
  const Y_APEX = Y_EAVE + CASE_HW * Math.tan(PITCH);
  const LEDGE_Y = 0.212, LEDGE_T = 0.012;
  const DIAL_Y = 0.122, DIAL_R = 0.056, DIAL_Z = 0.150;

  // ---------------------------------------------------------------- base platform (bowed front, notch for pendulum)
  {
    const sh = new THREE.Shape(), hx = 0.150 - 0.004, zb = 0.004, zf = 0.172 - 0.004, zc = 0.186 - 0.004, rc = 0.012;
    sh.moveTo(-hx, zb); sh.lineTo(-0.007, zb); sh.lineTo(-0.007, 0.024); sh.lineTo(0.007, 0.024); sh.lineTo(0.007, zb);
    sh.lineTo(hx, zb); sh.lineTo(hx, zf - rc); sh.quadraticCurveTo(hx, zf, hx - rc, zf + 0.0012);
    sh.bezierCurveTo(hx * 0.45, zc, -hx * 0.45, zc, -hx + rc, zf + 0.0012); sh.quadraticCurveTo(-hx, zf, -hx, zf - rc); sh.lineTo(-hx, zb);
    const g = new THREE.ExtrudeGeometry(sh, { depth: PLAT_T - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 10 });
    g.rotateX(Math.PI / 2); g.translate(0, PLAT_T - 0.004, 0);
    swapUV(scaleUV(g, 3.5));
    add('wood', g, null, woodC(0.12));
    // stepped plinth moulding between platform and case
    add('wood', rbox(0.252, 0.008, 0.142, 0.003), M(0, PLAT_T + 0.004, 0.071), woodC(-0.05));
    // brass bushings at chain holes + pendulum slot shadow on underside
    for (const hx2 of [-0.058, -0.042, 0.026, 0.042]) {
      const r = new THREE.TorusGeometry(0.0026, 0.0007, 4, 10); add('brass', r, M(hx2, -0.0004, 0.075, Math.PI / 2), BRASS_DK);
      const hole = new THREE.CircleGeometry(0.0022, 10); add('wood', hole, M(hx2, -0.0002, 0.075, Math.PI / 2), C(0x0a0604));
    }
  }

  // ---------------------------------------------------------------- case box
  const pent = (hw, y0, ye, ya) => { const s = new THREE.Shape(); s.moveTo(-hw, y0); s.lineTo(hw, y0); s.lineTo(hw, ye); s.lineTo(0, ya); s.lineTo(-hw, ye); s.lineTo(-hw, y0); return s; };
  {
    const y0 = PLAT_T + 0.008;
    const back = new THREE.ExtrudeGeometry(pent(CASE_HW, y0, Y_EAVE, Y_APEX), { depth: 0.004, bevelEnabled: false });
    scaleUV(back, 3.5); add('wood', back, null, woodC(-0.3));
    const front = new THREE.ExtrudeGeometry(pent(CASE_HW, y0, Y_EAVE, Y_APEX), { depth: 0.006, bevelEnabled: false });
    scaleUV(front, 3.5); add('wood', front, M(0, 0, CASE_D - 0.006), W_RECESS);
    for (const sx of [-1, 1]) {
      const side = rbox(0.006, Y_EAVE - y0, CASE_D - 0.004, 0.0012);
      add('wood', side, M(sx * (CASE_HW - 0.003), (Y_EAVE + y0) / 2, 0.004 + (CASE_D - 0.004) / 2), woodC(-0.1));
    }
    // corner pilasters on the upper storey and dial storey front edges
    for (const sx of [-1, 1]) {
      add('wood', rbox(0.009, Y_EAVE - (LEDGE_Y + LEDGE_T), 0.006, 0.002), M(sx * (CASE_HW - 0.0045), (Y_EAVE + LEDGE_Y + LEDGE_T) / 2, CASE_D + 0.002), woodC(0.05));
      add('wood', rbox(0.009, LEDGE_Y - y0, 0.006, 0.002), M(sx * (CASE_HW - 0.0045), (LEDGE_Y + y0) / 2, CASE_D + 0.002), woodC(-0.1));
    }
    // eave beam under roof front (fascia over upper storey)
    // mid ledge: rounded-front moulded shelf + cove beneath
    add('wood', rbox(0.272, LEDGE_T, 0.05, 0.0045, 2), M(0, LEDGE_Y + LEDGE_T / 2, 0.140), woodC(0.15));
    add('wood', rbox(0.25, 0.006, 0.014, 0.0025), M(0, LEDGE_Y - 0.003, CASE_D + 0.006), woodC(-0.1));
    // small carved bead row under the ledge
    for (let i = 0; i < 19; i++) {
      const b = new THREE.SphereGeometry(0.0034, 6, 4); b.scale(1, 0.8, 0.7);
      add('wood', b, M(-0.117 + i * 0.013, LEDGE_Y - 0.0085, CASE_D + 0.0105), woodC(R(-0.1, 0.2)));
    }
  }

  // ---------------------------------------------------------------- roof
  {
    const T = 0.009, D = 0.192, HALF = 0.182, L = HALF / Math.cos(PITCH);
    const dvec = V3(Math.cos(PITCH), -Math.sin(PITCH), 0), nvec = V3(Math.sin(PITCH), Math.cos(PITCH), 0);
    const ctr = V3(0, Y_APEX, 0).addScaledVector(dvec, L / 2).addScaledVector(nvec, T / 2);
    const mb = M(ctr.x, ctr.y, 0, 0, 0, -PITCH);
    const zc = new THREE.Matrix4().makeTranslation(0, 0, D / 2 + 0.0);
    const flip = new THREE.Matrix4().makeRotationY(Math.PI);
    const board = rbox(L, T, D, 0.0022, 2); scaleUV(board, 1, 1);
    const shg = new THREE.PlaneGeometry(L - 0.003, D - 0.004); shg.rotateX(-Math.PI / 2); shg.translate(0, T / 2 + 0.0002, 0);
    for (const side of [0, 1]) {
      const base = side ? zc.clone().multiply(flip).multiply(mb) : zc.clone().multiply(mb);
      add('wood', board, base, ROOF.clone().lerp(W_DK, 0.1));
      add('shingle', shg, base, ROOF);
    }
    // ridge cap strip
    const yT = (x) => Y_APEX + T / Math.cos(PITCH) - Math.abs(x) * Math.tan(PITCH), cw = 0.0115, ct = 0.0055;
    const capS = new THREE.Shape(); capS.moveTo(-cw, yT(cw) - 0.0004); capS.lineTo(0, yT(0) - 0.0004); capS.lineTo(cw, yT(cw) - 0.0004);
    capS.lineTo(cw, yT(cw) + ct); capS.lineTo(0, yT(0) + ct); capS.lineTo(-cw, yT(cw) + ct); capS.lineTo(-cw, yT(cw) - 0.0004);
    const capG = new THREE.ExtrudeGeometry(capS, { depth: D + 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.0008, bevelSegments: 1 });
    scaleUV(capG, 4); add('wood', capG, M(0, 0, 0.001), ROOF.clone().lerp(W_MID, 0.3));
    // turned pendant drops under the front eave tips
    const prof = [[0.0001, 0], [0.0035, 0.001], [0.0042, 0.004], [0.0026, 0.007], [0.0036, 0.011], [0.0048, 0.016], [0.0038, 0.021], [0.0018, 0.025], [0.0022, 0.028], [0.0001, 0.031]].map(([r, y]) => new THREE.Vector2(r, -y));
    const drop = new THREE.LatheGeometry(prof.reverse(), 10);
    const eaveY = Y_APEX - HALF * Math.tan(PITCH);
    for (const sx of [-1, 1]) add('wood', drop, M(sx * (HALF - 0.008), eaveY + 0.002, D - 0.012), W_LT.clone().lerp(C(0xa07850), 0.4));
    // ridge crest: carved block + standing leaf spray (two-sided)
    const ry = Y_APEX + T / Math.cos(PITCH) + 0.006;
    add('wood', rbox(0.022, 0.014, 0.018, 0.004), M(0, ry + 0.006, D - 0.022), woodC(0.05));
    const cz = D - 0.018;
    leaf(0, ry + 0.010, cz, Math.PI / 2, 0.08, { len: 0.058, wid: 0.03, lobes: 3, closed: true, thick: 0.004, curl: 0.12, tone: 0.2 });
    leaf(-0.004, ry + 0.009, cz - 0.003, Math.PI / 2 + 0.7, 0.05, { len: 0.046, wid: 0.026, lobes: 3, closed: true, thick: 0.004, curl: 0.15 });
    leaf(0.004, ry + 0.009, cz - 0.003, Math.PI / 2 - 0.65, 0.05, { len: 0.044, wid: 0.026, lobes: 3, closed: true, thick: 0.004, curl: 0.15 });
    leaf(-0.006, ry + 0.007, cz + 0.003, Math.PI / 2 + 1.25, 0.15, { len: 0.03, wid: 0.018, lobes: 2, closed: true, thick: 0.0035 });
    leaf(0.006, ry + 0.007, cz + 0.003, Math.PI / 2 - 1.3, 0.15, { len: 0.03, wid: 0.018, lobes: 2, closed: true, thick: 0.0035 });
  }

  // ---------------------------------------------------------------- upper storey: cuckoo door + cream windows
  const archShape = (w, h, inset = 0) => {
    const s = new THREE.Shape(), hw = w / 2 - inset, r = hw; s.moveTo(-hw, inset); s.lineTo(hw, inset); s.lineTo(hw, h - w / 2); s.absarc(0, h - w / 2, r, 0, Math.PI, false); s.lineTo(-hw, inset); return s;
  };
  const archPath = (w, h, inset) => { const p = new THREE.Path(), hw = w / 2 - inset; p.moveTo(-hw, inset); p.lineTo(-hw, h - w / 2); p.absarc(0, h - w / 2, hw, Math.PI, 0, true); p.lineTo(hw, inset); p.lineTo(-hw, inset); return p; };
  {
    // cuckoo door in the gable
    const dw = 0.034, dh = 0.045, dy = 0.300, fz = CASE_D;
    const frame = archShape(dw + 0.010, dh + 0.005); frame.holes.push(archPath(dw + 0.010, dh + 0.005, 0.005));
    const fg = new THREE.ExtrudeGeometry(frame, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1, curveSegments: 16 });
    scaleUV(fg, 4); add('wood', fg, M(0, dy - 0.004, fz + 0.0012), woodC(0.3));
    const door = new THREE.ExtrudeGeometry(archShape(dw, dh - 0.001), { depth: 0.0025, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 1, curveSegments: 16 });
    scaleUV(door, 4); add('wood', door, M(0, dy - 0.0005, fz + 0.0006), woodC(-0.05));
    // vertical board lines on door
    for (const bx of [-0.0085, 0.0085]) add('wood', new THREE.BoxGeometry(0.0007, dh - 0.016, 0.0006), M(bx, dy + (dh - 0.016) / 2 + 0.004, fz + 0.0037), W_DK);
    const knob = new THREE.SphereGeometry(0.0016, 6, 4); add('wood', knob, M(0.011, dy + 0.02, fz + 0.0045), W_LT);
    // carved leaf arch over door
    leaf(-0.004, dy + dh + 0.004, fz + 0.002, Math.PI - 0.35, 0.25, { len: 0.026, wid: 0.015, lobes: 2, amp: 0.3 });
    leaf(0.004, dy + dh + 0.004, fz + 0.002, 0.3, 0.25, { len: 0.025, wid: 0.015, lobes: 2, amp: 0.3 });
    leaf(0, dy + dh + 0.003, fz + 0.004, Math.PI / 2, 0.35, { len: 0.018, wid: 0.012, lobes: 2, amp: 0.3 });

    // windows
    const ww = 0.036, wh2 = 0.047, wy = LEDGE_Y + LEDGE_T + 0.010;
    for (const sx of [-1, 1]) {
      const wx = sx * 0.071;
      const fr = archShape(ww, wh2); fr.holes.push(archPath(ww, wh2, 0.0055));
      const fgeo = new THREE.ExtrudeGeometry(fr, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0007, bevelSegments: 1, curveSegments: 14 });
      add('cream', fgeo, M(wx, wy, fz + 0.0008), CREAM);
      const pane = new THREE.ShapeGeometry(archShape(ww - 0.008, wh2 - 0.004), 18);
      add('glass', pane, M(wx, wy + 0.0015, fz + 0.0005));
      add('cream', new THREE.BoxGeometry(0.0024, wh2 - 0.008, 0.002), M(wx, wy + (wh2 - 0.008) / 2 + 0.004, fz + 0.0015), CREAM.clone().lerp(C(0xc8b88e), 0.3));
      add('cream', new THREE.BoxGeometry(ww - 0.01, 0.0024, 0.002), M(wx, wy + 0.022, fz + 0.0015), CREAM.clone().lerp(C(0xc8b88e), 0.3));
      add('wood', rbox(ww + 0.010, 0.004, 0.010, 0.0015), M(wx, wy - 0.0015, fz + 0.004), woodC(0.2));
      // tiny leaf under sill
      leaf(wx, wy - 0.004, fz + 0.002, -Math.PI / 2 + sx * 0.2, 0.2, { len: 0.012, wid: 0.01, lobes: 1, amp: 0.2 });
    }
    // carved leaf garland following the gable just under the roof
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = sx * (0.034 + i * 0.021 + R(-0.002, 0.002)), y = Y_APEX - Math.abs(x) * Math.tan(PITCH) - 0.010 + R(-0.002, 0.002);
      const phi = (sx > 0 ? -PITCH : Math.PI + PITCH) + R(-0.35, 0.35) - sx * 0.25;
      leaf(x, y, fz + 0.001, phi, 0.2, { len: R(0.02, 0.026), wid: 0.014, lobes: 2, amp: 0.35, curl: 0.35 });
    }
    // centre spray between the windows
    const by = LEDGE_Y + LEDGE_T + 0.004;
    [[-0.95, 0.034], [-0.45, 0.044], [0, 0.05], [0.42, 0.045], [0.9, 0.035]].forEach(([a, l], i) =>
      leaf(R(-0.002, 0.002), by, fz + 0.001 + (i % 2) * 0.003, Math.PI / 2 + a, 0.12 + 0.12 * Math.abs(a), { len: l, wid: l * 0.5, lobes: 3, amp: 0.35, bend: -a * 0.08 }));
    acorn(-0.009, by + 0.014, fz + 0.008, Math.PI / 2 + 0.25, 0.8); acorn(0.01, by + 0.012, fz + 0.008, Math.PI / 2 - 0.3, 0.8);
  }

  // ---------------------------------------------------------------- dial storey: leaf wreath, dial, hands
  {
    const xMax = 0.158, yMin = PLAT_T + 0.012, yMax = LEDGE_Y - 0.008;
    const roomAlong = (bx, by, dx, dy) => {
      let t = 1;
      if (dx > 1e-6) t = Math.min(t, (xMax - bx) / dx); if (dx < -1e-6) t = Math.min(t, (-xMax - bx) / dx);
      if (dy > 1e-6) t = Math.min(t, (yMax - by) / dy); if (dy < -1e-6) t = Math.min(t, (yMin - by) / dy);
      return t;
    };
    const layers = [
      { n: 13, r0: 0.040, z: CASE_D + 0.001, tilt: 0.10, lf: 1.0, off: 0.0, wf: 0.6 },
      { n: 11, r0: 0.047, z: CASE_D + 0.007, tilt: 0.22, lf: 0.78, off: 0.5, wf: 0.58 },
      { n: 9, r0: 0.053, z: CASE_D + 0.013, tilt: 0.32, lf: 0.55, off: 0.23, wf: 0.6 },
    ];
    layers.forEach((Ly, li) => {
      for (let k = 0; k < Ly.n; k++) {
        const phi = (k + Ly.off) / Ly.n * Math.PI * 2 + R(-0.12, 0.12) + li * 0.11;
        const dx = Math.cos(phi), dy = Math.sin(phi);
        const bx = dx * Ly.r0, by = DIAL_Y + dy * Ly.r0;
        const room = roomAlong(bx, by, dx, dy);
        let len = Math.min(0.088, room * 0.97) * Ly.lf * R(0.88, 1.08);
        if (len < 0.022) len = 0.022;
        // leaves pointing up/down are short: make them broader & flatter so they still read
        const wid = len * Ly.wf * (Math.abs(dy) > 0.8 ? 1.15 : 1);
        leaf(bx + R(-0.002, 0.002), by + R(-0.002, 0.002), Ly.z, phi, Ly.tilt + R(-0.05, 0.08),
          { len, wid, lobes: len > 0.05 ? 4 : 3, amp: R(0.3, 0.45), curl: R(0.15, 0.4), twist: R(-0.25, 0.25), bend: R(-0.08, 0.08) }, R(-0.2, 0.2));
      }
    });
    // acorn clusters in the wreath
    [[0.6, 0.074], [2.5, 0.072], [3.55, 0.08], [5.75, 0.078], [-1.75, 0.068]].forEach(([a, r]) => {
      const x = Math.cos(a) * r, y = DIAL_Y + Math.sin(a) * r;
      if (y < yMin + 0.008 || y > yMax - 0.008) return;
      acorn(x, y, CASE_D + 0.016, a, 1.0); acorn(x + 0.007 * Math.cos(a + 1.6), y + 0.007 * Math.sin(a + 1.6), CASE_D + 0.014, a + 0.5, 0.9);
    });

    // dial disc: wood edge + textured face + carved bezel
    const edge = new THREE.CylinderGeometry(DIAL_R, DIAL_R, 0.006, 56, 1, true); edge.rotateX(Math.PI / 2);
    add('wood', edge, M(0, DIAL_Y, DIAL_Z - 0.003), woodC(-0.3));
    const back = new THREE.CircleGeometry(DIAL_R, 40); add('wood', back, M(0, DIAL_Y, DIAL_Z - 0.006, 0, Math.PI), W_DK);
    const face = new THREE.CircleGeometry(DIAL_R - 0.001, 56); add('dial', face, M(0, DIAL_Y, DIAL_Z));
    const bez = new THREE.TorusGeometry(DIAL_R - 0.0005, 0.0028, 6, 56); bez.scale(1, 1, 0.8);
    add('wood', bez, M(0, DIAL_Y, DIAL_Z + 0.0003), woodC(0.25));

    // filigree bone hands (10:09)
    const ext = (sh, d = 0.0009) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 10 });
    const poly = (pts) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]); return s; };
    const ring = (x, y, ro, ri) => { const s = new THREE.Shape(); s.absarc(x, y, ro, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(x, y, ri, 0, Math.PI * 2, true); s.holes.push(h); return s; };
    const disc = (x, y, r) => { const s = new THREE.Shape(); s.absarc(x, y, r, 0, Math.PI * 2, false); return s; };
    const handParts = (kind) => kind === 'min'
      ? [poly([[-0.0011, -0.009], [0.0011, -0.009], [0.0007, 0.044], [0, 0.0505], [-0.0007, 0.044]]), disc(0, 0, 0.0042), disc(0, -0.0105, 0.0026),
        ring(0, 0.021, 0.0042, 0.0027), poly([[0, 0.031], [0.0026, 0.0355], [0, 0.040], [-0.0026, 0.0355]]), ring(0, 0.0355, 0.0018, 0.0008)]
      : [poly([[-0.0017, -0.007], [0.0017, -0.007], [0.0011, 0.024], [-0.0011, 0.024]]), disc(0, 0, 0.0052), disc(0, -0.008, 0.003),
        ring(0, 0.0215, 0.0058, 0.0037), poly([[-0.0034, 0.0262], [0.0034, 0.0262], [0.0009, 0.031], [0, 0.0345], [-0.0009, 0.031]]),
        ring(-0.0042, 0.0255, 0.0018, 0.0008), ring(0.0042, 0.0255, 0.0018, 0.0008)];
    const ha = -(10 + 9 / 60) * Math.PI / 6, ma = -(9 / 60) * Math.PI * 2;
    for (const p of handParts('hour')) add('bone', ext(p), M(0, DIAL_Y, DIAL_Z + 0.0012, 0, 0, ha), BONE);
    for (const p of handParts('min')) add('bone', ext(p), M(0, DIAL_Y, DIAL_Z + 0.0026, 0, 0, ma), BONE);
    const nut = new THREE.CylinderGeometry(0.0024, 0.0026, 0.0028, 6); nut.rotateX(Math.PI / 2);
    add('brass', nut, M(0, DIAL_Y, DIAL_Z + 0.0048), BRASS_LT);
    const dome = new THREE.SphereGeometry(0.0013, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); dome.rotateX(Math.PI / 2);
    add('brass', dome, M(0, DIAL_Y, DIAL_Z + 0.0062), BRASS_LT);
  }

  // ---------------------------------------------------------------- pendulum (pale rod + carved leaf bob)
  {
    const rz = 0.014;
    add('pale', rbox(0.008, 0.200, 0.003, 0.0008, 1), M(0, -0.096, rz), C(0xb89870));
    const hook = new THREE.TorusGeometry(0.0022, 0.0005, 4, 10, Math.PI * 1.3); add('brass', hook, M(0, 0.003, rz, 0, Math.PI / 2, 0), BRASS);
    leaf(0, -0.168, rz + 0.0015 + 0.005, -Math.PI / 2, 0, { len: 0.068, wid: 0.05, lobes: 3, amp: 0.3, closed: true, thick: 0.005, curl: 0.02, arch: 0.003, tone: 0.1 });
    leaf(-0.012, -0.176, rz + 0.008, -Math.PI / 2 - 0.9, 0.05, { len: 0.03, wid: 0.018, lobes: 2, amp: 0.3, closed: true, thick: 0.003 });
    leaf(0.012, -0.176, rz + 0.008, -Math.PI / 2 + 0.9, 0.05, { len: 0.03, wid: 0.018, lobes: 2, amp: 0.3, closed: true, thick: 0.003 });
    const stud = new THREE.SphereGeometry(0.0035, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2); stud.rotateX(Math.PI / 2);
    add('brass', stud, M(0, -0.196, rz + 0.0115), BRASS_LT);
  }

  // ---------------------------------------------------------------- weights
  function pineCone(len, rmax) {
    const NA = 32, NS = 44, rows = 10, per = 7, pos = [], cols = [], idx = [];
    for (let i = 0; i <= NS; i++) {
      const s = i / NS;
      const f = s < 0.38 ? 0.48 + 0.52 * Math.sin(Math.PI / 2 * s / 0.38) : Math.pow(Math.cos(Math.PI / 2 * (s - 0.38) / 0.62), 0.75);
      for (let j = 0; j <= NA; j++) {
        const th = j / NA * Math.PI * 2;
        let hgt = 0, crack = 0;
        if (s > 0.05 && s < 0.97) {
          const ru = (s - 0.05) / 0.92 * rows, row = Math.floor(ru), fu = ru - row;
          const av = th / (Math.PI * 2) * per + row * 0.5 + s * 1.3, fv = av - Math.floor(av), d = (fv - 0.5) * 2, edge = 1 - 0.38 * d * d;
          if (fu < edge) { const t = fu / edge; hgt = Math.pow(t, 0.8) * (1 - Math.pow(t, 10) * 0.35); }
          else crack = 1;
        }
        const r = rmax * f * (0.80 + 0.26 * hgt) * (s >= 0.999 ? 0 : 1);
        pos.push(Math.cos(th) * r, -s * len, Math.sin(th) * r);
        const c = IRON.clone(); if (crack || hgt < 0.12) c.lerp(IRON_DK, 0.85); else c.lerp(IRON_LT, Math.pow(hgt, 3) * 0.9);
        cols.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals(); return g;
  }
  const WZ = 0.075;
  const weights = [{ x: -0.042, dy: 0 }, { x: 0.042, dy: -0.04 }];
  const cone = pineCone(0.14, 0.0185);
  const capProf = [[0.0001, 0.0062], [0.0028, 0.0058], [0.0062, 0.0042], [0.0092, 0.0016], [0.0098, 0.0004], [0.0088, -0.0012], [0.0001, -0.0012]].map(([r, y]) => new THREE.Vector2(r, y));
  const cap = new THREE.LatheGeometry(capProf.reverse(), 16);
  function sHook() {
    const pts = [[0, 0], [0.0028, -0.0012], [0.003, -0.0045], [0.0005, -0.0072], [-0.0022, -0.0095], [-0.0026, -0.0128], [0.0, -0.0145], [0.0024, -0.0132]].map(([x, y]) => V3(x, y, 0));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.00065, 4, false);
  }
  const weightInfo = [];
  for (const w of weights) {
    const yS = -0.022 + w.dy; // S-hook top
    add('brass', sHook(), M(w.x, yS, WZ, 0, Math.PI / 2, 0), BRASS);
    const loopC = yS - 0.0175;
    add('brass', new THREE.TorusGeometry(0.0034, 0.0008, 5, 12), M(w.x, loopC, WZ), BRASS);
    const capTop = loopC - 0.0032, coneTop = capTop - 0.0062 - 0.0005;
    add('brass', cap, M(w.x, coneTop, WZ), BRASS);
    add('iron', cone, M(w.x, coneTop + 0.001, WZ, 0, R(0, 6), 0));
    weightInfo.push({ x: w.x, z: WZ, top: yS, bot: coneTop - 0.14, chainBot: yS + 0.0005 });
  }

  // ---------------------------------------------------------------- chains (verlet-hung, real links)
  const linkGeo = new THREE.TorusGeometry(0.0019, 0.00048, 3, 6); linkGeo.rotateZ(Math.PI / 6); linkGeo.scale(1, 1.5, 1);
  const PITCHL = 2 * (0.0019 * 1.5 - 0.00048) * 0.98;
  function linksAlong(pts, tint = 0) {
    // resample polyline at link pitch
    const out = [pts[0].clone()]; let carry = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], segL = a.distanceTo(b); let t = PITCHL - carry;
      while (t <= segL) { out.push(a.clone().lerp(b, t / segL)); t += PITCHL; }
      carry = segL - (t - PITCHL);
    }
    for (let k = 0; k < out.length - 1; k++) {
      const a = out[k], b = out[k + 1], t = b.clone().sub(a).normalize(), mid = a.clone().add(b).multiplyScalar(0.5);
      const ref = Math.abs(t.z) < 0.9 ? V3(0, 0, 1) : V3(1, 0, 0);
      let xa = new THREE.Vector3().crossVectors(t, ref).normalize();
      if (k % 2) xa = new THREE.Vector3().crossVectors(xa, t).normalize();
      const za = new THREE.Vector3().crossVectors(xa, t).normalize();
      const m = new THREE.Matrix4().makeBasis(xa, t, za).setPosition(mid);
      const r = rnd(), c = r < 0.22 ? BRASS_DK.clone() : BRASS.clone().lerp(BRASS_DK, r * 0.3 + tint);
      add('brass', linkGeo, m, c);
    }
  }
  function simChain(A, B, len, colliders) {
    const n = Math.max(20, Math.round(len / 0.006)), seg = len / (n - 1), P = [], Q = [];
    const drop = len / 2;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), p = A.clone().lerp(B, t), dep = Math.min(t, 1 - t) * 2 * drop * 0.95;
      p.y -= dep; p.z += 0.004 * Math.sin(t * Math.PI); P.push(p); Q.push(p.clone());
    }
    const g = -0.0009;
    for (let it = 0; it < 700; it++) {
      for (let i = 1; i < n - 1; i++) { const v = P[i].clone().sub(Q[i]).multiplyScalar(0.96); Q[i].copy(P[i]); P[i].add(v); P[i].y += g * 0.01; }
      for (let k = 0; k < 18; k++) {
        for (let i = 0; i < n - 1; i++) {
          const d = P[i + 1].clone().sub(P[i]), dist = d.length() || 1e-9, diff = (dist - seg) / dist;
          const pi = i === 0, pj = i + 1 === n - 1;
          if (pi && !pj) P[i + 1].addScaledVector(d, -diff); else if (!pi && pj) P[i].addScaledVector(d, diff);
          else if (!pi && !pj) { P[i].addScaledVector(d, diff * 0.5); P[i + 1].addScaledVector(d, -diff * 0.5); }
        }
        for (let i = 1; i < n - 1; i++) {
          const p = P[i];
          for (const c of colliders) {
            if (p.y > c.top || p.y < c.bot - 0.01) continue;
            const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), rr = c.r;
            if (d < rr) { const k2 = d < 1e-6 ? 1 : rr / d; p.x = c.x + (d < 1e-6 ? rr : dx * k2); p.z = c.z + (d < 1e-6 ? 0 : dz * k2); }
          }
          if (p.z < 0.004) p.z = 0.004;
          if (p.y > -0.002) p.y = -0.002;
        }
      }
    }
    return P;
  }
  {
    const colliders = weightInfo.map((w) => ({ x: w.x, z: w.z, top: w.top - 0.004, bot: w.bot, r: 0.0215 }));
    // weight-side strands: taut, straight
    for (const w of weightInfo) linksAlong([V3(w.x, 0.006, w.z), V3(w.x, w.chainBot, w.z)]);
    // cup hook screwed into the platform underside, front-left; both pull rings hang on it
    const HX = -0.126, HZ = 0.122;
    const hp = [[0, 0.004], [0, -0.006], [0, -0.011], [0.0035, -0.0145], [0.0065, -0.0115], [0.007, -0.007]].map(([z, y]) => V3(HX, y, HZ + z));
    add('brass', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 16, 0.0009, 5, false), null, BRASS);
    add('brass', new THREE.CylinderGeometry(0.0022, 0.0022, 0.0012, 8), M(HX, -0.0006, HZ), BRASS);
    const ringR = 0.0095, hookBotY = -0.0148;
    const rings = [{ dx: -0.0012, rot: 0.25, dz: 0.0034 }, { dx: 0.0012, rot: -0.3, dz: 0.0028 }];
    const ends = rings.map((r) => {
      const cy = hookBotY - ringR + 0.0013;
      add('brass', new THREE.TorusGeometry(ringR, 0.0013, 6, 22), M(HX + r.dx, cy, HZ + r.dz, 0, Math.PI / 2 + r.rot, 0), BRASS_LT);
      return V3(HX + r.dx, cy - ringR + 0.0013, HZ + r.dz);
    });
    // free strands: from inner/outer holes, sag in long festoons, up to the rings
    const A1 = V3(-0.058, -0.001, WZ), A2 = V3(0.026, -0.001, WZ);
    const p1 = simChain(A1, ends[0], 0.60, colliders);
    const p2 = simChain(A2, ends[1], 0.64, colliders);
    linksAlong([V3(-0.058, 0.006, WZ), ...p1], 0.05);
    linksAlong([V3(0.026, 0.006, WZ), ...p2], 0.0);
  }

  // ---------------------------------------------------------------- dust on up-facing wood
  const DUST = C(0x8a8070);
  for (const name of ['wood', 'shingle', 'cream']) {
    for (const g of buckets[name] || []) {
      const nrm = g.attributes.normal, col = g.attributes.color;
      for (let i = 0; i < nrm.count; i++) {
        const ny = nrm.getY(i); if (ny < 0.55) continue;
        const k = 0.12 * (ny - 0.55) / 0.45, c = C(0).setRGB(col.getX(i), col.getY(i), col.getZ(i)).lerp(DUST, k);
        col.setXYZ(i, c.r, c.g, c.b);
      }
    }
  }

  // ---------------------------------------------------------------- materials + merge
  const mats = {
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, map: woodMap, roughnessMap: woodRough, roughness: 1.0, normalMap: woodNorm, normalScale: new THREE.Vector2(0.35, 0.35), metalness: 0 }),
    shingle: new THREE.MeshStandardMaterial({ vertexColors: true, map: shingleMap, roughnessMap: shingleRough, roughness: 1.0, normalMap: shingleNorm, normalScale: new THREE.Vector2(1, 1), metalness: 0 }),
    cream: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x140c08, roughness: 0.12, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.1 }),
    dial: new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.55, metalness: 0, vertexColors: true }),
    bone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0 }),
    brass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 1 }),
    iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }),
    pale: new THREE.MeshStandardMaterial({ vertexColors: true, map: woodMap, roughness: 0.6, metalness: 0 }),
  };
  const group = new THREE.Group(); group.name = 'cuckoo_clock';
  const merged = {};
  const box = new THREE.Box3(), tmp = new THREE.Box3();
  for (const [k, list] of Object.entries(buckets)) {
    const g = mergeGeometries(list, false); merged[k] = g; g.computeBoundingBox(); tmp.copy(g.boundingBox); box.union(tmp);
  }
  const dy = -box.min.y, dz = -box.min.z;
  for (const [k, g] of Object.entries(merged)) {
    g.translate(0, dy, dz);
    const m = new THREE.Mesh(g, mats[k]); m.name = k; m.castShadow = m.receiveShadow = true; group.add(m);
  }
  return group;
}
