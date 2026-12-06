// Black-and-green "racing style" gaming chair (generic budget clone): winged high back with
// harness slots, bucket seat with bolsters, headrest + lumbar pillows, T armrests, gas lift in a
// telescopic shroud, nylon 5-star base with twin-wheel casters. Units: metres, front faces +z.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const PI = Math.PI;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const gauss = (v, s) => Math.exp(-(v * v) / (2 * s * s));
  const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };
  const prof = (t) => { const u = 1 - clamp(t); return Math.sqrt(1 - u * u); };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const M4 = (px, py, pz, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V3(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(1, 1, 1));

  function hash(i, j, s) {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295;
  }
  function vn(x, y, s = 0) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tex = (c, srgb, rep = 1) => {
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
    t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  function normalCanvas(hgt, W, H, sx, sy, k) {
    const c = canvas(W, H), ctx = c.getContext('2d'), im = ctx.createImageData(W, H), d = im.data;
    for (let y = 0; y < H; y++) {
      const y0 = (y - 1 + H) % H, y1 = (y + 1) % H;
      for (let x = 0; x < W; x++) {
        const x0 = (x - 1 + W) % W, x1 = (x + 1) % W;
        const nx = -(hgt[y * W + x1] - hgt[y * W + x0]) / (2 * sx) * k;
        const ny = (hgt[y1 * W + x] - hgt[y0 * W + x]) / (2 * sy) * k;
        const l = Math.hypot(nx, ny, 1), i = (y * W + x) * 4;
        d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
      }
    }
    ctx.putImageData(im, 0, 0); return c;
  }

  // =====================================================================================
  // Upholstery atlas: 4 regions side by side, each covering 0.6 m (x: -0.3..0.3) by 0.9 m.
  //  R0 backrest front (x, y from back bottom)   R1 plain PU (back covers, seat bottom, piping)
  //  R2 seat top (x, z: ly-0.3)                  R3 pillows (upper: headrest, middle: lumbar) + arm pads (bottom strip)
  // =====================================================================================
  const AW = 4096, AH = 2048, RW = 1024;
  const SXm = 0.6 / RW, SYm = 0.9 / AH;
  const uvR = (reg, x, ly) => [(reg + (x + 0.3) / 0.6) * 0.25, ly / 0.9];
  const atlas = (() => {
    const hgt = new Float32Array(AW * AH);
    const cC = canvas(AW, AH), cR = canvas(AW, AH);
    const xC = cC.getContext('2d'), xR = cR.getContext('2d');
    const iC = xC.createImageData(AW, AH), iR = xR.createImageData(AW, AH);
    const dC = iC.data, dR = iR.data;
    const BK = [25, 25, 27], GN = [30, 150, 72], TH = [52, 52, 50], GREY = [108, 106, 102];
    let r, g, b, h, ro;
    const setc = (c) => { r = c[0]; g = c[1]; b = c[2]; };
    const seam = (dist, along, fade = 1) => {
      const a = Math.abs(dist); if (a > 0.006 || fade <= 0) return;
      h -= 2.6 * fade * Math.exp(-a * a / (2 * 0.0016 * 0.0016));
      if (a < 0.0014) { const k = 1 - fade * (1 - (0.45 + 0.55 * a / 0.0014)); r *= k; g *= k; b *= k; ro += 0.08 * fade; }
      const sd = Math.abs(a - 0.0032);
      if (sd < 0.00055 && (((along % 0.0036) + 0.0036) % 0.0036) < 0.0025 && fade > 0.5) { h += 0.3; setc(TH); ro = 0.78; }
    };
    const perf = (x, y) => {
      const p = 0.0068, row = Math.round(y / p), off = (row & 1) ? p / 2 : 0;
      const cx = Math.round((x - off) / p) * p + off, dd = Math.hypot(x - cx, y - row * p);
      if (dd < 0.0011) { const k = 1 - dd / 0.0011; h -= 0.7 * k; r *= 1 - 0.75 * k; g *= 1 - 0.75 * k; b *= 1 - 0.75 * k; ro += 0.2 * k; }
    };
    const rrect = (x, y, hx, hy, rad) => { // signed distance to rounded rect
      const qx = Math.abs(x) - (hx - rad), qy = Math.abs(y) - (hy - rad);
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad;
    };
    for (let py = 0; py < AH; py++) {
      const ly = (1 - (py + 0.5) / AH) * 0.9;
      for (let px = 0; px < AW; px++) {
        const reg = px >> 10, x = ((px & 1023) + 0.5) / RW * 0.6 - 0.3, c = Math.abs(x);
        setc(BK); h = 0; ro = 0.52;
        if (reg === 0) {
          const y = ly;
          if (c < 0.085) h += 2.2 * Math.cos(PI / 2 * c / 0.085);
          else if (c < 0.135) { setc(GN); h += 1.6 * Math.sin(PI * (c - 0.085) / 0.05); ro = 0.48; }
          else if (c < 0.185 && y < 0.55) h += 1.4 * Math.sin(PI * (c - 0.135) / 0.05) * (1 - sstep(0.5, 0.55, y));
          if (c < 0.135) h -= 1.4 * gauss(y - 0.575, 0.012);
          if (c < 0.077 && ((y > 0.05 && y < 0.56) || (y > 0.592 && y < 0.79))) perf(x, y);
          // lumbar sitting creases and loose fabric inside the wings
          if (c < 0.135 && y > 0.08 && y < 0.34) {
            const w = Math.sin(y * 2 * PI / 0.021 + 5 * vn(x * 30, y * 9, 11));
            if (w > 0.86) h -= (w - 0.86) * 9 * vn(x * 14, y * 14, 12) * (1 - sstep(0.24, 0.34, y));
          }
          if (c > 0.14 && c < 0.2 && y > 0.12 && y < 0.46) {
            const w = Math.sin((y + c * 1.6) * 2 * PI / 0.05 + 9 * vn(c * 25, y * 7, 13));
            if (w > 0.88) h -= (w - 0.88) * 5 * sstep(0.45, 0.8, vn(c * 12, y * 5, 14));
          }
          seam(c - 0.085, y); seam(c - 0.135, y);
          seam(c - 0.185, y, 1 - sstep(0.515, 0.54, y));
          if (c < 0.135) seam(y - 0.575, x);
        } else if (reg === 1) {
          if (ly < 0.83) { // rear cover: inset welt seam following the outline
            const d = backO.d(x, ly);
            if (d < 0.05) { seam(d - 0.032, x + ly, 0.8); h += 1.2 * sstep(0.0, 0.03, d); }
          }
        } else if (reg === 2) {
          const z = ly - 0.3;
          if (c < 0.085) h += 2.0 * Math.cos(PI / 2 * c / 0.085);
          else if (c < 0.135) { setc(GN); h += 1.5 * Math.sin(PI * (c - 0.085) / 0.05); ro = 0.48; }
          else if (c < 0.185) h += 1.3 * Math.sin(PI * (c - 0.135) / 0.05);
          if (c < 0.135) h -= 1.2 * gauss(z + 0.18, 0.01);
          if (c < 0.077 && z > -0.165 && z < 0.2) perf(x, z);
          // front roll creases (where the thighs press) and bolster-top creases
          if (z > 0.12) {
            const w = Math.sin(z * 2 * PI / 0.012 + 6 * vn(x * 24, z * 12, 21));
            const amp = sstep(0.12, 0.24, z) * (0.5 + vn(x * 9, z * 6, 22));
            if (w > 0.8) h -= (w - 0.8) * 3.5 * amp * sstep(0.35, 0.7, vn(x * 18, z * 8, 28));
          }
          if (c > 0.185 && c < 0.27 && z > -0.15 && z < 0.2) {
            const w = Math.sin((z * 0.6 + c) * 2 * PI / 0.022 + 5 * vn(c * 30, z * 12, 23));
            if (w > 0.85) h -= (w - 0.85) * 6 * vn(c * 15, z * 9, 24);
            ro -= 0.1 * sstep(0.19, 0.22, c) * (1 - sstep(0.24, 0.27, c));
          }
          seam(c - 0.085, z); seam(c - 0.135, z);
          seam(c - 0.185, z, 1 - sstep(0.2, 0.225, z));
          if (c < 0.135) seam(z + 0.18, x);
          // crackle / flaking along the front edge of the seat
          if (z > 0.215 && c < 0.24) {
            const m = vn(x * 45, z * 45, 25) * sstep(0.215, 0.245, z);
            if (m > 0.66) {
              const cl = vn(x * 700, z * 700, 26), k = sstep(0.66, 0.78, m);
              if (Math.abs(cl - 0.5) < 0.025) { h -= 0.2 * k; r += 14 * k; g += 14 * k; b += 14 * k; ro += 0.12 * k; }
              if (vn(x * 320, z * 320, 27) > 0.86 && m > 0.74) { setc(GREY); h -= 0.15; ro = 0.92; }
            }
          }
        } else if (reg === 3) {
          if (ly > 0.45) { // headrest pillow
            const yy = ly - 0.675, d = rrect(x, yy, 0.14, 0.085, 0.05);
            if (d > -0.026 && d < -0.012) { setc(GN); ro = 0.48; h += 1.2 * Math.sin(PI * (-d - 0.012) / 0.014); }
            else h += 1.5 * clamp(-d / 0.05);
            seam(d + 0.012, x + yy); seam(d + 0.026, x + yy);
            if (d < -0.026) { seam(yy, x, 0.6); }
          } else if (ly > 0.11) { // lumbar pillow
            const yy = ly - 0.225, d = rrect(x, yy, 0.205, 0.1, 0.06);
            if (Math.abs(yy) < 0.022 && d < -0.008) { setc(GN); ro = 0.48; }
            h += 1.6 * Math.cos(PI / 2 * clamp(Math.abs(Math.abs(yy) - 0.022) / 0.08)) * (Math.abs(yy) < 0.022 ? 0.5 : 1);
            seam(Math.abs(yy) - 0.022, x); seam(d + 0.01, x + yy, 0.7);
          } else { // armrest pad top: x along pad (front +), y across
            const yy = ly - 0.05;
            setc([22, 22, 23]); ro = 0.6;
            h += 0.5 * Math.sin(yy * 2 * PI / 0.006) * 0.3;
            const m = vn(x * 50, yy * 50, 31) * sstep(0.04, 0.1, x);
            if (m > 0.5) {
              const cl = vn(x * 800, yy * 800, 32), k = sstep(0.5, 0.65, m);
              if (Math.abs(cl - 0.5) < 0.04) { h -= 0.3 * k; r += 30 * k; g += 30 * k; b += 30 * k; }
              if (vn(x * 300, yy * 300, 33) > 0.82 && m > 0.6) { setc(GREY); h -= 0.25; ro = 0.92; }
            }
          }
        }
        // PU pebble grain + mottling, common to all regions
        const gx = x * 1000, gy = ly * 1000;
        const gr = vn(gx / 1.5, gy / 1.5, 7 + reg);
        h += 0.16 * sstep(0.3, 0.8, gr) + 0.06 * vn(gx / 4, gy / 4, 3);
        const mo = vn(x * 22, ly * 22, 5 + reg) - 0.5, mo2 = vn(x * 140, ly * 140, 9) - 0.5;
        const k = 1 + 0.07 * mo + 0.035 * mo2 + 0.05 * (gr - 0.5);
        const i = (py * AW + px) * 4;
        dC[i] = clamp(r * k, 0, 255); dC[i + 1] = clamp(g * k, 0, 255); dC[i + 2] = clamp(b * k, 0, 255); dC[i + 3] = 255;
        const rr = clamp(ro + 0.05 * mo - 0.06 * (gr - 0.5), 0.2, 1) * 255;
        dR[i] = dR[i + 1] = dR[i + 2] = rr; dR[i + 3] = 255;
        hgt[py * AW + px] = h;
      }
    }
    xC.putImageData(iC, 0, 0); xR.putImageData(iR, 0, 0);
    const cN = normalCanvas(hgt, AW, AH, SXm * 1000, SYm * 1000, 0.9);
    // alpha: harness slots through the backrest (front R0 and rear R1)
    const cA = canvas(1024, 512), xA = cA.getContext('2d');
    xA.fillStyle = '#fff'; xA.fillRect(0, 0, 1024, 512); xA.fillStyle = '#000';
    for (const reg of [0, 1]) for (const s of [-1, 1]) {
      const x0 = SLOT.x * s - SLOT.w / 2, y1 = SLOT.y + SLOT.h / 2;
      const px0 = (reg + (x0 + 0.3) / 0.6) * 256, py0 = (1 - y1 / 0.9) * 512;
      xA.beginPath(); xA.roundRect(px0, py0, SLOT.w / 0.6 * 256, SLOT.h / 0.9 * 512, 0.015 / 0.6 * 256); xA.fill();
    }
    return { map: tex(cC, true), normal: tex(cN, false), rough: tex(cR, false), alpha: tex(cA, false) };
  });

  // =====================================================================================
  // Cushion builder: an upholstered pad whose outline is x in [-hw(y), hw(y)], y in [y0, y1];
  // front/back sheets meet at the outline (the piping seam).
  // =====================================================================================
  function makeOutline(hw, y0, y1) {
    const d = (x, y) => {
      const w = hw(y), e = 1e-4;
      const dw = (hw(Math.min(y1, y + e)) - hw(Math.max(y0, y - e))) / (2 * e);
      const dx = (w - Math.abs(x)) / Math.sqrt(1 + dw * dw);
      return Math.max(0, smin(smin(dx, y - y0, 0.01), y1 - y, 0.01));
    };
    return { hw, y0, y1, d };
  }
  function sheet(o, I, J, zfn, uvfn, flip, ax = 0.55, ay = 0.45) {
    const n = (I + 1) * (J + 1), P = new Float32Array(n * 3), U = new Float32Array(n * 2), idx = [];
    let k = 0;
    for (let j = 0; j <= J; j++) {
      const tt = j / J * 2 - 1, ty = tt * (1 - ay) + ay * Math.sin(PI / 2 * tt);
      const y = o.y0 + (ty + 1) * 0.5 * (o.y1 - o.y0), w = o.hw(y);
      for (let i = 0; i <= I; i++) {
        const ss = i / I * 2 - 1, u = ss * (1 - ax) + ax * Math.sin(PI / 2 * ss), x = u * w;
        const z = zfn(x, y, o.d(x, y)); P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z;
        const t = uvfn(x, y); U[k * 2] = t[0]; U[k * 2 + 1] = t[1]; k++;
      }
    }
    for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) {
      const a = j * (I + 1) + i, b = a + 1, c = a + I + 2, d = a + I + 1;
      if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function outlinePts(o, zfn, n) {
    const pts = [], N = n >> 2;
    for (let i = 0; i < N; i++) { const y = o.y0 + (o.y1 - o.y0) * i / N; const x = o.hw(y); pts.push(V3(x, y, zfn(x, y))); }
    for (let i = 0; i < N; i++) { const w = o.hw(o.y1), x = w - 2 * w * i / N; pts.push(V3(x, o.y1, zfn(x, o.y1))); }
    for (let i = 0; i < N; i++) { const y = o.y1 - (o.y1 - o.y0) * i / N; const x = -o.hw(y); pts.push(V3(x, y, zfn(x, y))); }
    for (let i = 0; i < N; i++) { const w = o.hw(o.y0), x = -w + 2 * w * i / N; pts.push(V3(x, o.y0, zfn(x, o.y0))); }
    return pts;
  }
  function piping(pts, rad, seg) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), seg, rad, 5, true);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.252 + 0.006 * uv.getY(i), 0.08 + 0.8 * uv.getX(i));
    return g;
  }
  function interp(P, y) { // cubic Hermite through [y, v] control points
    if (y <= P[0][0]) return P[0][1]; const n = P.length; if (y >= P[n - 1][0]) return P[n - 1][1];
    let i = 0; while (P[i + 1][0] < y) i++;
    const tan = (k) => { const a = P[Math.max(0, k - 1)], b = P[Math.min(n - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
    const y0 = P[i][0], y1 = P[i + 1][0], hh = y1 - y0, t = (y - y0) / hh;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * hh * tan(i) + (-2 * t3 + 3 * t2) * P[i + 1][1] + (t3 - t2) * hh * tan(i + 1);
  }
  const roundCorners = (base, y0, y1, rb, rt) => (y) => {
    let w = base(y);
    if (y > y1 - rt) { const wt = base(y1 - rt), dy = y - (y1 - rt); w = Math.min(w, wt - rt + Math.sqrt(Math.max(0, rt * rt - dy * dy))); }
    if (y < y0 + rb) { const wb = base(y0 + rb), dy = y0 + rb - y; w = Math.min(w, wb - rb + Math.sqrt(Math.max(0, rb * rb - dy * dy))); }
    return w;
  };

  // ---- collections per material
  const parts = { pu: [], plastic: [], steel: [], chrome: [], wheel: [] };
  const tmpV = new THREE.Vector3(), tmpN = new THREE.Vector3();
  function add(mat, geo, m, colFn) {
    let g = geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (g.index) g = g.toNonIndexed();
    if (m) g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const n = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const C = new Float32Array(n * 3).fill(1);
    if (colFn) {
      const P = g.attributes.position, N = g.attributes.normal;
      for (let i = 0; i < n; i++) { tmpV.fromBufferAttribute(P, i); tmpN.fromBufferAttribute(N, i); const c = colFn(tmpV, tmpN); C[i * 3] = c[0]; C[i * 3 + 1] = c[1]; C[i * 3 + 2] = c[2]; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    parts[mat].push(g);
  }
  const gray = (v) => [v, v, v];

  // =====================================================================================
  // BACKREST (local: x across, y up from bottom edge, z forward)
  // =====================================================================================
  const BH = 0.83;
  const SLOT = { x: 0.104, y: 0.652, w: 0.035, h: 0.10 };
  const BP = [[0, 0.232], [0.05, 0.243], [0.18, 0.250], [0.32, 0.253], [0.42, 0.261], [0.48, 0.269], [0.515, 0.270],
    [0.55, 0.252], [0.578, 0.214], [0.603, 0.178], [0.628, 0.161], [0.665, 0.156], [0.83, 0.151]];
  const backO = makeOutline(roundCorners((y) => interp(BP, y), 0, BH, 0.045, 0.075), 0, BH);
  const wingY = (y) => sstep(0.02, 0.15, y) * (1 - sstep(0.42, 0.55, y));
  const wingX = (x) => sstep(0.148, 0.245, Math.abs(x)) * (x < 0 ? 0.94 : 1);
  const bzc = (x, y) => 0.022 * gauss(y - 0.2, 0.08) + 0.074 * wingX(x) * wingY(y) + 0.024 * sstep(0.52, 0.8, y);
  const bFront = (x, y, d) => bzc(x, y) + (0.058 + 0.026 * wingX(x) * wingY(y) - 0.006 * gauss(x, 0.07) * gauss(y - 0.3, 0.12)) * prof(d / 0.045);
  const bBack = (x, y, d) => bzc(x, y) - 0.044 * prof(d / 0.026);
  const bFrontAt = (x, y) => bFront(x, y, backO.d(x, y));
  const bBackAt = (x, y) => bBack(x, y, backO.d(x, y));
  const backM = M4(0, 0.43, -0.305, -0.2, 0, 0);
  const backAO = (p, n) => gray(0.62 + 0.38 * sstep(0.43, 0.56, p.y));
  {
    add('pu', sheet(backO, 48, 80, bFront, (x, y) => uvR(0, x, y), false), backM, backAO);
    add('pu', sheet(backO, 26, 44, bBack, (x, y) => uvR(1, x, y), true), backM, backAO);
    add('pu', piping(outlinePts(backO, bzc, 160), 0.0042, 150), backM);
    // harness slot grommets
    for (const s of [-1, 1]) {
      const x = SLOT.x * s, zf = bFrontAt(x, SLOT.y), zb = bBackAt(x, SLOT.y);
      const rr = (sh, hx, hy, r) => { sh.moveTo(-hx + r, -hy); sh.lineTo(hx - r, -hy); sh.quadraticCurveTo(hx, -hy, hx, -hy + r); sh.lineTo(hx, hy - r); sh.quadraticCurveTo(hx, hy, hx - r, hy); sh.lineTo(-hx + r, hy); sh.quadraticCurveTo(-hx, hy, -hx, hy - r); sh.lineTo(-hx, -hy + r); sh.quadraticCurveTo(-hx, -hy, -hx + r, -hy); };
      const outer = new THREE.Shape(); rr(outer, SLOT.w / 2 + 0.005, SLOT.h / 2 + 0.005, 0.019);
      const hole = new THREE.Path(); rr(hole, SLOT.w / 2 - 0.001, SLOT.h / 2 - 0.001, 0.014); outer.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(outer, { depth: zf - zb + 0.002, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0015, bevelSegments: 2, curveSegments: 4 });
      g.translate(x, SLOT.y, zb - 0.001);
      add('plastic', g, backM, () => gray(0.8));
    }
  }

  // =====================================================================================
  // SEAT (local: x across, y = -world z (front at y=-0.26), z = up); placed by seatM
  // =====================================================================================
  const seatO = makeOutline(roundCorners((ys) => 0.258 - 0.024 * sstep(-0.05, 0.24, ys), -0.26, 0.24, 0.08, 0.05), -0.26, 0.24);
  const sTop = (x, ys, d) => {
    const zs = -ys, c = Math.abs(x);
    const bolZ = (1 - sstep(0.08, 0.235, zs)) * (0.55 + 0.45 * sstep(-0.24, -0.12, zs));
    const bol = 0.034 * sstep(0.12, 0.215, c) * bolZ * (x < 0 ? 0.92 : 1);
    const dip = 0.013 * gauss(x, 0.085) * gauss(zs + 0.02, 0.1);
    const fall = 0.012 * sstep(0.1, 0.26, zs);
    return prof(d / 0.045) * (0.064 + bol - dip - fall);
  };
  const sBot = (x, ys, d) => -0.036 * prof(d / 0.022);
  const seatM = M4(0, 0.42, 0.02, -PI / 2, 0, 0);
  {
    add('pu', sheet(seatO, 42, 44, sTop, (x, ys) => uvR(2, x, -ys + 0.3), false), seatM,
      (p, n) => gray(n.y < 0.2 ? 0.75 : 0.8 + 0.2 * sstep(-0.24, -0.15, p.z)));
    add('pu', sheet(seatO, 22, 22, sBot, (x, ys) => uvR(1, x, -ys + 0.3), true), seatM, () => gray(0.55));
    add('pu', piping(outlinePts(seatO, () => 0, 120), 0.0042, 120), seatM, () => gray(0.8));
  }

  // =====================================================================================
  // PILLOWS (built in backrest local space so they recline with it)
  // =====================================================================================
  function pillow(hx, hy, rad, T, R, cx, cy, squash, rz, reg, ly0, I, J) {
    const base = (y) => hx - 0.012 * (1 - (y / hy) ** 2);
    const o = makeOutline(roundCorners(base, -hy, hy, rad, rad), -hy, hy);
    const cz = bFrontAt(cx, cy) + squash;
    const back = (x, y, d) => Math.max(-T * 0.85 * prof(d / R), bFrontAt(x + cx, y + cy) - cz);
    const front = (x, y, d) => Math.max(T * prof(d / R), back(x, y, d) + 0.004 * prof(d / 0.02));
    const uv = (x, y) => uvR(3, x, ly0 + y);
    const m = backM.clone().multiply(M4(cx, cy, cz, 0, 0, rz));
    add('pu', sheet(o, I, J, front, uv, false, 0.5, 0.5), m, (p, n) => gray(0.9));
    add('pu', sheet(o, Math.round(I * 0.6), Math.round(J * 0.6), back, uv, true, 0.5, 0.5), m, () => gray(0.6));
    add('pu', piping(outlinePts(o, (x, y) => back(x, y, 0), 72), 0.0035, 72), m, () => gray(0.85));
    return { o, cz, m };
  }
  const HP = { cx: 0.014, cy: 0.738 };
  pillow(0.14, 0.085, 0.05, 0.042, 0.08, HP.cx, HP.cy, 0.03, 0.05, 3, 0.675, 22, 16);
  pillow(0.205, 0.1, 0.06, 0.046, 0.09, -0.004, 0.168, 0.034, -0.015, 3, 0.225, 26, 16);
  // headrest elastic strap around the head section (slightly twisted / off level)
  {
    const yS = HP.cy + 0.004, hwS = backO.hw(yS), pts = [], off = 0.0028;
    const surfPt = (x, front, dy) => { const z = front ? bFrontAt(x, yS) + off : bBackAt(x, yS) - off; const ex = Math.abs(x) > hwS - 0.004 ? Math.sign(x) * off : 0; return V3(x + ex, yS + dy, z); };
    for (let i = 0; i <= 6; i++) pts.push(surfPt(-hwS + 0.04 - 0.04 * i / 6 * (i < 6 ? 1 : 0.999), true, 0.002));
    for (let i = 1; i < 20; i++) { const x = -hwS + 2 * hwS * i / 20; pts.push(surfPt(x, false, 0.002 - 0.004 * i / 20)); }
    for (let i = 0; i <= 6; i++) pts.push(surfPt(hwS * 0.999 - 0.04 * i / 6, true, -0.002));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const N = 60, P = [], idx = [], wS = 0.0125, th = 0.0018;
    for (let i = 0; i <= N; i++) {
      const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N);
      const nrm = V3(t.z, 0, -t.x).normalize(); const tw = 0.15 * Math.sin(i / N * PI * 3);
      const up = V3(0, 1, 0).applyAxisAngle(t, tw);
      for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const q = p.clone().addScaledVector(nrm, a * th).addScaledVector(up, b * wS); P.push(q.x, q.y, q.z); }
    }
    for (let i = 0; i < N; i++) for (let s = 0; s < 4; s++) {
      const a = i * 4 + s, b = i * 4 + (s + 1) % 4, c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
    add('plastic', g, backM, () => gray(1.15));
  }

  // =====================================================================================
  // HINGES, BRACKETS, MECHANISM, LEVERS
  // =====================================================================================
  for (const s of [-1, 1]) {
    // back side plates (bolted to the lower sides of the backrest)
    add('steel', new RoundedBoxGeometry(0.006, 0.22, 0.045, 1, 0.002), backM.clone().multiply(M4(s * (backO.hw(0.08) + 0.004), 0.07, 0.035)));
    // seat-side L bracket from the mechanism to the hinge
    add('steel', new RoundedBoxGeometry(0.17, 0.008, 0.045, 1, 0.002), M4(s * 0.19, 0.372, -0.17));
    add('steel', new RoundedBoxGeometry(0.006, 0.1, 0.045, 1, 0.002), M4(s * (backO.hw(0.08) + 0.004), 0.415, -0.215, 0.35, 0, 0));
    // round plastic hinge covers
    const cap = new THREE.LatheGeometry([[0, 0.016], [0.022, 0.0155], [0.032, 0.013], [0.038, 0.008], [0.041, 0.002], [0.041, -0.006], [0.039, -0.008], [0, -0.008]].map(([a, b]) => new THREE.Vector2(a, b)), 20);
    add('plastic', cap, M4(s * (backO.hw(0.08) + 0.012), 0.448, -0.262, 0, 0, -s * PI / 2), () => gray(0.95));
    // armrest: steel strap under the seat, plastic post with base shroud, button, pad
    add('steel', new RoundedBoxGeometry(0.2, 0.007, 0.05, 1, 0.002), M4(s * 0.2, 0.3735, -0.03));
    const post = new RoundedBoxGeometry(0.038, 0.3, 0.064, 2, 0.009);
    { const p = post.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 0.15) / 0.3; p.setZ(i, p.getZ(i) * (1 - 0.18 * t) - 0.012 * t); p.setX(i, p.getX(i) * (1 - 0.1 * t)); } post.computeVertexNormals(); }
    add('plastic', post, M4(s * 0.302, 0.51, -0.035), (p) => gray(0.85 + 0.15 * sstep(0.4, 0.6, p.y)));
    add('plastic', new RoundedBoxGeometry(0.05, 0.075, 0.082, 2, 0.012), M4(s * 0.302, 0.398, -0.035), () => gray(0.9));
    add('plastic', new RoundedBoxGeometry(0.009, 0.028, 0.016, 2, 0.003), M4(s * 0.323, 0.6, -0.04));
    add('plastic', new RoundedBoxGeometry(0.075, 0.014, 0.23, 2, 0.005), M4(s * 0.302, 0.653, -0.045), () => gray(0.9));
    const padO = makeOutline(roundCorners(() => 0.045, -0.125, 0.125, 0.04, 0.04), -0.125, 0.125);
    const padM = M4(s * 0.302, 0.664, -0.045, -PI / 2, 0, 0);
    add('pu', sheet(padO, 10, 22, (x, y, d) => 0.024 * prof(d / 0.03), (x, y) => uvR(3, -y * 0.9, 0.05 + x), false, 0.5, 0.5), padM);
    add('pu', sheet(padO, 6, 12, (x, y, d) => -0.004 * prof(d / 0.006), (x, y) => uvR(1, x, 0.3 + y), true, 0.5, 0.5), padM, () => gray(0.6));
  }
  // tilt mechanism under the seat
  add('steel', new RoundedBoxGeometry(0.25, 0.012, 0.21, 1, 0.003), M4(0, 0.376, 0.0), () => gray(0.9));
  add('steel', new RoundedBoxGeometry(0.13, 0.05, 0.17, 2, 0.008), M4(0, 0.347, -0.005), () => gray(0.8));
  add('steel', new THREE.CylinderGeometry(0.02, 0.02, 0.06, 16).rotateX(PI / 2), M4(0, 0.335, 0.095));
  add('plastic', new THREE.CylinderGeometry(0.027, 0.025, 0.032, 20), M4(0, 0.305, 0.11), () => gray(1.0));
  // gas lever (chair's right = -x) and recline lever
  {
    const rod = new THREE.CylinderGeometry(0.0045, 0.0045, 0.19, 8).rotateZ(PI / 2);
    add('chrome', rod, M4(-0.155, 0.352, 0.05, 0, 0.15, -0.06));
    add('plastic', new RoundedBoxGeometry(0.06, 0.016, 0.026, 3, 0.007), M4(-0.265, 0.358, 0.064, 0, 0.15, -0.06));
    const rod2 = new THREE.CylinderGeometry(0.005, 0.005, 0.15, 8).rotateX(PI / 2);
    add('steel', rod2, M4(-0.288, 0.405, -0.17, 0.08, 0, 0));
    add('plastic', new RoundedBoxGeometry(0.022, 0.024, 0.075, 3, 0.01), M4(-0.29, 0.41, -0.085, 0.08, 0, 0));
  }

  // =====================================================================================
  // GAS LIFT + BASE + CASTERS
  // =====================================================================================
  {
    const pts = [];
    const ribbed = (r, ya, yb, n) => { for (let i = 0; i <= n; i++) { const y = ya + (yb - ya) * i / n; pts.push([r + (i % 2 ? 0.0012 : 0), y]); } };
    pts.push([0.0, 0.12], [0.031, 0.12]); ribbed(0.032, 0.125, 0.232, 12); pts.push([0.0325, 0.236], [0.0295, 0.238]);
    ribbed(0.0285, 0.24, 0.29, 8); pts.push([0.029, 0.293], [0.0265, 0.295]); ribbed(0.026, 0.297, 0.33, 6); pts.push([0.0265, 0.333], [0.02, 0.334], [0.0, 0.334]);
    const sh = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 20);
    add('plastic', sh, null, (p) => gray(0.85 + 0.25 * sstep(0.2, 0.33, p.y)));
    add('chrome', new THREE.CylinderGeometry(0.0145, 0.0145, 0.02, 20), M4(0, 0.335, 0));
  }
  const hub = new THREE.LatheGeometry([[0, 0.159], [0.03, 0.159], [0.04, 0.157], [0.048, 0.151], [0.052, 0.14], [0.053, 0.095], [0.049, 0.087], [0.036, 0.084], [0, 0.084]].map(([a, b]) => new THREE.Vector2(a, b)), 32);
  add('plastic', hub, null, (p, n) => gray(n.y > 0.5 ? 1.25 : 0.85));
  const armAngles = [0.31, 0.31 + 2 * PI / 5, 0.31 + 4 * PI / 5, 0.31 + 6 * PI / 5, 0.31 + 8 * PI / 5];
  const swivel = [0.5, 2.3, -1.1, 3.0, 1.2];
  const RT = 0.312;
  // one arm along +x, then rotated
  const armGeo = (() => {
    const N = 20, M = 14, P = [], U = [], idx = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N, r = 0.035 + t * (RT - 0.035);
      const w = 0.062 - 0.017 * t, th = 0.048 - 0.016 * t, top = 0.152 - 0.040 * Math.pow(t, 0.85);
      for (let m = 0; m < M; m++) {
        const a = m / M * 2 * PI, ca = Math.cos(a), sa = Math.sin(a);
        const X = w / 2 * Math.sign(ca) * Math.pow(Math.abs(ca), 0.55);
        let Y = th / 2 * Math.sign(sa) * Math.pow(Math.abs(sa), sa > 0 ? 0.7 : 0.25);
        P.push(r, top - th / 2 + Y, X); U.push(t, m / M);
      }
    }
    for (let k = 0; k < N; k++) for (let m = 0; m < M; m++) {
      const a = k * M + m, b = k * M + (m + 1) % M, c = a + M, d = b + M; idx.push(a, b, d, a, d, c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  const boss = new THREE.LatheGeometry([[0, 0.119], [0.016, 0.118], [0.022, 0.114], [0.0255, 0.106], [0.0255, 0.083], [0.022, 0.0785], [0.008, 0.078], [0, 0.078]].map(([a, b]) => new THREE.Vector2(a, b)), 16);
  // caster (local: stem at origin, trailing direction +x, axle along z)
  const caster = (() => {
    const out = { plastic: [], wheel: [], chrome: [] };
    const AX = 0.021, AY = 0.03;
    const tyre = new THREE.LatheGeometry([[0.006, -0.0085], [0.021, -0.0085], [0.027, -0.0078], [0.0298, -0.0045], [0.0302, 0], [0.0298, 0.0045], [0.027, 0.0078], [0.021, 0.0085], [0.006, 0.0085]].map(([a, b]) => new THREE.Vector2(a, b)), 14);
    tyre.rotateX(PI / 2);
    for (const s of [-1, 1]) out.wheel.push(tyre.clone().translate(AX, AY, s * 0.0185));
    const hood = new THREE.Shape(), Ro = 0.0355, Ri = 0.0315;
    for (let i = 0; i <= 12; i++) { const a = (-25 + 230 * i / 12) * PI / 180; const p = [AX + Ro * Math.cos(a), AY + Ro * Math.sin(a)]; i ? hood.lineTo(...p) : hood.moveTo(...p); }
    for (let i = 12; i >= 0; i--) { const a = (-25 + 230 * i / 12) * PI / 180; hood.lineTo(AX + Ri * Math.cos(a), AY + Ri * Math.sin(a)); }
    const hg = new THREE.ExtrudeGeometry(hood, { depth: 0.052, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 4 });
    hg.translate(0, 0, -0.026); out.plastic.push(hg);
    const body = new THREE.Shape();
    for (let i = 0; i <= 10; i++) { const a = (-40 + 260 * i / 10) * PI / 180; const p = [AX + 0.025 * Math.cos(a), AY + 0.025 * Math.sin(a)]; i ? body.lineTo(...p) : body.moveTo(...p); }
    const bg = new THREE.ExtrudeGeometry(body, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 });
    bg.translate(0, 0, -0.007); out.plastic.push(bg);
    out.plastic.push(new THREE.CylinderGeometry(0.013, 0.015, 0.012, 16).translate(0, 0.068, 0));
    out.chrome.push(new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 8).translate(0, 0.079, 0));
    out.chrome.push(new THREE.CylinderGeometry(0.0062, 0.0062, 0.05, 8).rotateX(PI / 2).translate(AX, AY, 0));
    return out;
  })();
  armAngles.forEach((a, i) => {
    const dx = Math.sin(a), dz = Math.cos(a);
    const m = M4(0, 0, 0, 0, a - PI / 2, 0);
    add('plastic', armGeo.clone(), m, (p, n) => gray(n.y > 0.3 ? 1.18 + 0.12 * vn(p.x * 40, p.z * 40, i) : n.y < -0.3 ? 0.55 : 0.95));
    const tip = M4(dx * RT, 0, dz * RT);
    add('plastic', boss.clone(), tip, (p, n) => { const sc = vn(p.x * 300, p.y * 300, 40 + i) > 0.72 && n.y < 0.5 && p.y < 0.1; return gray(sc ? 1.9 : n.y > 0.5 ? 1.2 : 0.95); });
    const cm = M4(dx * RT, 0, dz * RT, 0, swivel[i], 0);
    for (const k of Object.keys(caster)) for (const g of caster[k]) add(k, g.clone(), cm, k === 'plastic' ? (p, n) => gray(n.y > 0.4 ? 1.35 : 0.9) : null);
  });

  // =====================================================================================
  // MATERIALS + MERGE
  // =====================================================================================
  const tiny = (() => { // fine matte texture for moulded plastic / powder coat
    const W = 256, hgt = new Float32Array(W * W), cR = canvas(W, W), xr = cR.getContext('2d'), ir = xr.createImageData(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const v = vn(x / 2, y / 2, 61) * 0.6 + vn(x / 6, y / 6, 62) * 0.4; hgt[y * W + x] = v;
      const i = (y * W + x) * 4; ir.data[i] = ir.data[i + 1] = ir.data[i + 2] = 200 + v * 55; ir.data[i + 3] = 255;
    }
    xr.putImageData(ir, 0, 0);
    return { n: tex(normalCanvas(hgt, W, W, 1, 1, 0.35), false, 6), r: tex(cR, false, 6) };
  })();
  const A = atlas();
  const mats = {
    pu: new THREE.MeshPhysicalMaterial({ map: A.map, normalMap: A.normal, roughnessMap: A.rough, alphaMap: A.alpha, alphaTest: 0.5, roughness: 1, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.4, vertexColors: true, name: 'pu_leatherette' }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.72, metalness: 0, normalMap: tiny.n, roughnessMap: tiny.r, vertexColors: true, name: 'black_pp' }),
    steel: new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.5, metalness: 0.5, normalMap: tiny.n, vertexColors: true, name: 'powder_coat' }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd8d8dc, roughness: 0.15, metalness: 1, vertexColors: true, name: 'chrome' }),
    wheel: new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.42, metalness: 0, vertexColors: true, name: 'caster_wheel' }),
  };
  const inner = new THREE.Group();
  for (const [k, list] of Object.entries(parts)) {
    if (!list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), mats[k]); mesh.name = k; inner.add(mesh);
  }
  const box = new THREE.Box3().setFromObject(inner), ctr = box.getCenter(new THREE.Vector3());
  inner.position.set(-ctr.x, -box.min.y, -ctr.z);
  const root = new THREE.Group(); root.name = 'gaming_chair'; root.add(inner);
  return root;
}
