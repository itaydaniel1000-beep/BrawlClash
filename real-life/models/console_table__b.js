// Shabby-chic / Louis-style hallway console: warm-cream painted carcass with three inset
// drawers (applied bead panels, dark bronze bail pulls), a serpentine scalloped front skirt,
// slender simplified-cabriole legs and a light honey-oak planked top. Underneath sits a
// grey linen-look storage ottoman with an off-white polka-dot print and a padded lid.
// Units: metres. Front faces +z, bottom on y = 0, centred on x = 0 / z = 0.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'console_table';

  // ------------------------------------------------------------------ dimensions
  const W = 1.15, D = 0.38, TOP_T = 0.025, H = 0.80;
  const Y_TOP0 = H - TOP_T;            // underside of top (0.775)
  const ZBK = -0.19;                   // back of the top
  const CX = 0.555;                    // carcass / leg outer half-width (2 cm side overhang)
  const ZF = 0.168;                    // carcass front plane (2.2 cm front overhang)
  const ZB = -0.186;                   // carcass back plane
  const LEG = 0.045;
  const Y_BAND0 = 0.625;               // bottom of drawer band
  const RAIL = 0.025;
  const OPEN_Y0 = Y_BAND0 + RAIL, OPEN_Y1 = Y_TOP0 - RAIL;       // drawer openings 0.65..0.75
  const XI = CX - LEG;                 // leg inner face (0.51)
  const END_STILE = 0.022, DIV = 0.035;
  const OPEN_W = (2 * XI - 2 * END_STILE - 2 * DIV) / 3;
  const openX = [-1, 0, 1].map((k) => k * (OPEN_W + DIV));
  const APRON_T = 0.02;

  // ------------------------------------------------------------------ helpers
  let seed = 42017;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tex = (c, srgb, repeat) => {
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); } else t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  function normalFromHeight(hf, w, h, strength, wrap) {
    const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    const at = (x, y) => { if (wrap) { x = (x + w) % w; y = (y + h) % h; } else { x = clamp(x, 0, w - 1); y = clamp(y, 0, h - 1); } return hf[y * w + x]; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const hx = at(x + 1, y) - at(x - 1, y), hy = at(x, y + 1) - at(x, y - 1);
      const nx = -hx * strength, ny = hy * strength, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
      d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  }
  // keep only position + normal, non-indexed (uv / colour are computed after merging)
  const prep = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); return g; };
  const rbox = (x0, x1, y0, y1, z0, z1, r = 0.0015) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return prep(g);
  };
  // planar world-scale UVs (metres) by dominant normal axis
  function worldUV(g) {
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ay >= ax && ay >= az) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); }
      else if (ax >= az) { uv[i * 2] = p.getZ(i); uv[i * 2 + 1] = p.getY(i); }
      else { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getY(i); }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
  }
  function colorize(g, fn) {
    const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const [r, gg, b] = fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  }
  // Cubic Hermite (Catmull-Rom tangents) through knots [[t, v], ...] sorted by t
  function spline(knots) {
    return (t) => {
      if (t <= knots[0][0]) return knots[0][1];
      const n = knots.length; if (t >= knots[n - 1][0]) return knots[n - 1][1];
      let i = 0; while (knots[i + 1][0] < t) i++;
      const [t0, v0] = knots[i], [t1, v1] = knots[i + 1];
      const m = (j) => { const a = knots[Math.max(0, j - 1)], b = knots[Math.min(n - 1, j + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
      const h = t1 - t0, s = (t - t0) / h, m0 = m(i) * h, m1 = m(i + 1) * h;
      const s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * v0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * v1 + (s3 - s2) * m1;
    };
  }

  // ================================================================== PAINT MATERIAL
  // colour: very subtle mottling (tile = 0.5 m); normal: fine orange peel (tile = 0.08 m)
  const paintC = canvas(512, 512);
  {
    const ctx = paintC.getContext('2d'), img = ctx.createImageData(512, 512), d = img.data;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
      // tileable mottling: blend of noise sampled on a torus-ish wrap
      const u = x / 512, v = y / 512;
      const n1 = fbm(Math.cos(u * 6.283) * 2 + 5, Math.sin(u * 6.283) * 2 + Math.cos(v * 6.283) * 2, 3);
      const n2 = vnoise(x / 3, y / 3);
      const m = (n1 - 0.5) * 0.035 + (n2 - 0.5) * 0.01, i = (y * 512 + x) * 4;
      d[i] = clamp(234 * (1 + m), 0, 255); d[i + 1] = clamp(225 * (1 + m), 0, 255); d[i + 2] = clamp(205 * (1 + m * 1.2), 0, 255); d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const PN = 256, peel = new Float32Array(PN * PN);
  for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) {
    // tileable by wrapping noise lattice period
    const f = (sx, sy, per) => { const xi = Math.floor(sx), yi = Math.floor(sy), fx = sx - xi, fy = sy - yi; const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy); const hh = (a, b) => hash(((a % per) + per) % per, ((b % per) + per) % per); const a = hh(xi, yi), b = hh(xi + 1, yi), c = hh(xi, yi + 1), dd = hh(xi + 1, yi + 1); return a + (b - a) * ux + (c - a) * uy + (a - b - c + dd) * ux * uy; };
    peel[y * PN + x] = f(x / 8, y / 8, 32) * 0.7 + f(x / 4, y / 4, 64) * 0.3;
  }
  const paintMap = tex(paintC, true, [2, 2]);
  const paintN = tex(normalFromHeight(peel, PN, PN, 2.2, true), false, [12.5, 12.5]);
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: paintMap, normalMap: paintN, normalScale: new THREE.Vector2(0.12, 0.12), roughness: 0.47, metalness: 0, vertexColors: true });
  const cavityMat = new THREE.MeshStandardMaterial({ color: 0x4a4036, roughness: 1 });
  const rawMat = new THREE.MeshStandardMaterial({ color: 0x5a4f43, roughness: 0.95 });

  // paint tint: grime on the feet, faint yellowing on the frieze, scuffs low on the legs
  const paintTint = (x, y, z, nx, ny, nz) => {
    let r = 1, g = 1, b = 1;
    if (y < 0.12) {
      const k = Math.pow(1 - y / 0.12, 2.2) * (0.16 + 0.12 * fbm(x * 60 + z * 40, y * 90, 2));
      r -= k * 0.95; g -= k; b -= k * 1.08;
    }
    if (y < 0.012) { r *= 0.86; g *= 0.85; b *= 0.83; }
    // scuffs/kicks on the front faces of the front legs
    if (y < 0.3 && nz > 0.5) { const s = vnoise(x * 300, y * 70); if (s > 0.8) { const k = (s - 0.8) * 0.5; r -= k; g -= k; b -= k * 1.1; } }
    // slightly warmer / yellowed under the overhang and on upward faces near the top
    if (y > 0.74) { const k = 0.02; b -= k * 2; g -= k * 0.6; }
    return [r, g, b];
  };

  // ================================================================== LEGS
  // outward offset of the outer faces and section width as functions of height
  const legO = spline([[0, -0.0035], [0.016, -0.004], [0.045, -0.0095], [0.10, -0.0115], [0.25, -0.0095], [0.42, -0.0035], [0.53, 0.0035], [0.585, 0.0055], [0.625, 0.0], [0.70, 0], [0.78, 0]]);
  const legWf = spline([[0, 0.0325], [0.016, 0.0325], [0.045, 0.0300], [0.10, 0.0300], [0.25, 0.0325], [0.42, 0.0365], [0.53, 0.0415], [0.585, 0.0455], [0.625, 0.045], [0.70, 0.045], [0.78, 0.045]]);
  function legGeom(sx, sz) {
    const ys = [];
    for (let y = 0; y <= 0.13; y += 0.008) ys.push(y);
    for (let y = 0.14; y < 0.50; y += 0.03) ys.push(y);
    for (let y = 0.50; y <= 0.64; y += 0.008) ys.push(y);
    ys.push(0.68, 0.72, Y_TOP0 + 0.004);
    const R = 0.0035, CS = 3, ring = [];
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    const pos = [];
    for (const y of ys) {
      const o = legO(y), w = legWf(y), hw = w / 2;
      const ox = CX + o, oz = (sz > 0 ? ZF : -ZB) + o;           // outer face distance
      const cx = sx * (ox - hw), cz = sz * (oz - hw);
      for (let k = 0; k < 4; k++) {
        const [qx, qz] = corners[k], a0 = Math.atan2(qz, qx) - Math.PI / 4;
        for (let j = 0; j <= CS; j++) {
          const a = a0 + (j / CS) * (Math.PI / 2);
          pos.push(cx + qx * (hw - R) + Math.cos(a) * R, y, cz + qz * (hw - R) + Math.sin(a) * R);
        }
      }
    }
    const per = 4 * (CS + 1), idx = [];
    for (let r = 0; r < ys.length - 1; r++) for (let k = 0; k < per; k++) {
      const a = r * per + k, b = r * per + (k + 1) % per, c = a + per, d = b + per;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // ensure outward normals
    const n = g.attributes.normal, p = g.attributes.position;
    let cxm = 0; for (let i = 0; i < per; i++) cxm += p.getX(i) / per;
    if ((p.getX(0) - cxm) * n.getX(0) < 0) { const ii = g.index.array; for (let i = 0; i < ii.length; i += 3) { const t = ii[i + 1]; ii[i + 1] = ii[i + 2]; ii[i + 2] = t; } g.computeVertexNormals(); }
    return prep(g);
  }

  // ================================================================== APRONS
  // serpentine front skirt: lower edge height as a function of |x|
  const skirtY = spline([[0, 0.600], [0.06, 0.5965], [0.14, 0.581], [0.19, 0.5725], [0.215, 0.5745], [0.27, 0.587], [0.33, 0.5945], [0.385, 0.5905], [0.43, 0.578], [0.465, 0.5665], [0.49, 0.5585], [0.503, 0.550], [0.511, 0.538], [0.516, 0.525], [0.53, 0.515]]);
  const paintGeoms = [];
  {
    const sh = new THREE.Shape(), X1 = 0.53;
    sh.moveTo(-X1, Y_TOP0 + 0.004); sh.lineTo(X1, Y_TOP0 + 0.004);
    const N = 160;
    for (let i = 0; i <= N; i++) { const x = X1 - (2 * X1 * i) / N; sh.lineTo(x, skirtY(Math.abs(x))); }
    sh.lineTo(-X1, Y_TOP0 + 0.004);
    for (const ox of openX) {
      const hp = new THREE.Path(), x0 = ox - OPEN_W / 2, x1 = ox + OPEN_W / 2;
      hp.moveTo(x0, OPEN_Y0); hp.lineTo(x0, OPEN_Y1); hp.lineTo(x1, OPEN_Y1); hp.lineTo(x1, OPEN_Y0); hp.lineTo(x0, OPEN_Y0);
      sh.holes.push(hp);
    }
    const bev = 0.0016;
    const g = new THREE.ExtrudeGeometry(sh, { depth: APRON_T - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.9, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, ZF - 0.0005 - APRON_T + bev);
    paintGeoms.push(prep(g));
  }
  // side aprons: gently arched lower edge with small brackets into the legs
  {
    const zA = ZB + LEG - 0.02, zB = ZF - LEG + 0.02, zm = (zA + zB) / 2, half = (zB - zA) / 2;
    const sideY = spline([[0, 0.614], [0.5, 0.611], [0.75, 0.604], [0.87, 0.596], [0.94, 0.586], [0.98, 0.574], [1.0, 0.566]]);
    const sh = new THREE.Shape();
    sh.moveTo(zA, Y_TOP0 + 0.004); sh.lineTo(zB, Y_TOP0 + 0.004);
    const N = 60;
    for (let i = 0; i <= N; i++) { const z = zB - (2 * half * i) / N; sh.lineTo(z, sideY(Math.abs(z - zm) / half)); }
    sh.lineTo(zA, Y_TOP0 + 0.004);
    const bev = 0.0015, T = 0.018;
    for (const s of [-1, 1]) {
      const g = new THREE.ExtrudeGeometry(sh, { depth: T - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.9, bevelSegments: 2 });
      g.translate(0, 0, bev); g.rotateY(-Math.PI / 2);        // local x -> world z, extrusion -> world -x
      g.translate(s < 0 ? -CX + T + 0.0005 : CX - 0.0005, 0, 0);
      paintGeoms.push(prep(g));
    }
  }
  // back apron
  paintGeoms.push(rbox(-0.53, 0.53, Y_BAND0, Y_TOP0 + 0.004, ZB + 0.0005, ZB + 0.018, 0.001));
  // legs
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) paintGeoms.push(legGeom(sx, sz));

  // drawer fronts with applied bead moulding (local frame, then placed)
  function beadFrame(hw, hh, width, height, segs = 6) {
    const prof = [];
    for (let i = 0; i <= segs; i++) { const a = (i / segs) * Math.PI; prof.push({ o: -width / 2 * Math.cos(a), z: height * Math.sin(a) * 0.98 + 0.0002, no: -Math.cos(a) / (width / 2), nz: Math.sin(a) / height }); }
    for (const p of prof) { const l = Math.hypot(p.no, p.nz); p.no /= l; p.nz /= l; }
    const ring = (o) => [[-(hw + o), -(hh + o)], [hw + o, -(hh + o)], [hw + o, hh + o], [-(hw + o), hh + o]];
    const outs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const pos = [], nor = [];
    for (let i = 0; i < prof.length - 1; i++) {
      const A = ring(prof[i].o), B = ring(prof[i + 1].o), pa = prof[i], pb = prof[i + 1];
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4, o = outs[k];
        const na = [pa.no * o[0], pa.no * o[1], pa.nz], nb = [pb.no * o[0], pb.no * o[1], pb.nz];
        const quad = [[A[k], pa.z, na], [B[k2], pb.z, nb], [A[k2], pa.z, na], [A[k], pa.z, na], [B[k], pb.z, nb], [B[k2], pb.z, nb]];
        for (const [p2, z, n] of quad) { pos.push(p2[0], p2[1], z); nor.push(...n); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  }
  // per-drawer paint texture: base cream + finger grime round the pull + darker grab edges
  function drawerMat(i, w, h) {
    const cw = 512, ch = Math.round(512 * h / w), c = canvas(cw, ch), g = c.getContext('2d');
    g.drawImage(paintC, i * 60, 40, cw * (w / 0.5) , ch * (w / 0.5), 0, 0, cw, ch);
    const ppm = cw / w, cx = cw / 2, cy = ch / 2;
    const hx = cx, hy = cy - 0.002 * ppm;
    for (let k = 0; k < 2; k++) {
      const rg = g.createRadialGradient(hx, hy, 0.006 * ppm, hx, hy, 0.065 * ppm);
      rg.addColorStop(0, 'rgba(96,86,72,0.16)'); rg.addColorStop(0.5, 'rgba(105,95,80,0.07)'); rg.addColorStop(1, 'rgba(105,95,80,0)');
      g.save(); g.translate(hx, hy); g.scale(1.25, 0.8); g.translate(-hx, -hy); g.fillStyle = rg; g.fillRect(0, 0, cw, ch); g.restore();
    }
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(85,76,64,${0.025 + rnd() * 0.05})`; g.beginPath(); g.ellipse(hx + (rnd() - 0.5) * 0.09 * ppm, hy + (rnd() - 0.2) * 0.05 * ppm, 2 + rnd() * 5, 1.5 + rnd() * 3.5, rnd() * 3, 0, 7); g.fill(); }
    // grime along the lower edge and the side edges (where fingers pull)
    let lg = g.createLinearGradient(0, ch, 0, ch - 0.012 * ppm); lg.addColorStop(0, 'rgba(100,90,76,0.16)'); lg.addColorStop(1, 'rgba(100,90,76,0)'); g.fillStyle = lg; g.fillRect(0, 0, cw, ch);
    for (const side of [0, 1]) { lg = g.createLinearGradient(side ? cw : 0, 0, side ? cw - 0.01 * ppm : 0.01 * ppm, 0); lg.addColorStop(0, 'rgba(100,90,76,0.10)'); lg.addColorStop(1, 'rgba(100,90,76,0)'); g.fillStyle = lg; g.fillRect(0, 0, cw, ch); }
    const n = paintN.clone(); n.repeat.set(w / 0.08, h / 0.08); n.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex(c, true), normalMap: n, normalScale: new THREE.Vector2(0.12, 0.12), roughness: 0.47 });
  }
  const GAP = 0.0026, DF_T = 0.018;
  const pullSpots = [];
  openX.forEach((ox, i) => {
    const w = OPEN_W - 2 * GAP, h = (OPEN_Y1 - OPEN_Y0) - 2 * GAP, cy = (OPEN_Y0 + OPEN_Y1) / 2;
    const proud = i === 1 ? 0.0022 : (i === 0 ? 0.0006 : -0.0004);   // centre drawer sits slightly proud
    const zf = ZF + proud;
    const f = new RoundedBoxGeometry(w, h, DF_T, 2, 0.0014); f.translate(ox, cy, zf - DF_T / 2);
    group.add(new THREE.Mesh(f, drawerMat(i, w, h)));
    const inset = 0.019, bw = 0.0085;
    const m = beadFrame(w / 2 - inset - bw / 2, h / 2 - inset - bw / 2, bw, 0.0038); m.translate(ox, cy, zf); paintGeoms.push(prep(m));
    pullSpots.push([ox, cy, zf]);
  });
  // drawer cavity (dark, seen through reveal gaps) and the deck under the drawers
  const cav = [];
  cav.push(rbox(-XI, XI, OPEN_Y0 - 0.002, OPEN_Y1 + 0.002, ZF - DF_T - 0.03, ZF - DF_T - 0.012, 0.0005));
  for (const ox of openX) for (const s of [-1, 1]) cav.push(rbox(ox + s * (OPEN_W / 2) - 0.0005 - (s > 0 ? 0 : 0.002) + (s > 0 ? 0.0005 : 0), ox + s * (OPEN_W / 2) + (s > 0 ? 0.002 : 0), OPEN_Y0, OPEN_Y1, ZF - DF_T - 0.012, ZF - APRON_T + 0.001, 0.0002));
  const cavG = mergeGeometries(cav); worldUV(cavG);
  const cavMesh = new THREE.Mesh(cavG, cavityMat); group.add(cavMesh);
  const deck = worldUV(rbox(-XI, XI, Y_BAND0 + 0.002, OPEN_Y0 - 0.001, ZB + 0.018, ZF - APRON_T + 0.0005, 0.0005));
  group.add(new THREE.Mesh(deck, rawMat));

  const paintG = mergeGeometries(paintGeoms);
  worldUV(paintG); colorize(paintG, paintTint);
  const paintMesh = new THREE.Mesh(paintG, paintMat); paintMesh.name = 'painted_carcass'; group.add(paintMesh);

  // ================================================================== BRONZE BAIL PULLS
  {
    const bronze = new THREE.MeshStandardMaterial({ color: 0x2c2520, metalness: 0.8, roughness: 0.42 });
    const parts = [];
    const tilts = [0.22, 0.12, 0.30], rolls = [0.025, -0.012, -0.035];
    pullSpots.forEach(([x, y, z], i) => {
      const py = y + 0.011, sp = 0.033;
      for (const s of [-1, 1]) {
        const b = new THREE.CylinderGeometry(0.0058, 0.0064, 0.008, 16, 1); b.rotateX(Math.PI / 2); b.translate(x + s * sp, py, z + 0.004 + 0.0038); parts.push(prep(b));
        const dm = new THREE.SphereGeometry(0.0058, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); dm.scale(1, 1, 0.45); dm.rotateX(Math.PI / 2); dm.translate(x + s * sp, py, z + 0.0118); parts.push(prep(dm));
        // small rosette washer
        const r = new THREE.CylinderGeometry(0.0085, 0.009, 0.0016, 18, 1); r.rotateX(Math.PI / 2); r.translate(x + s * sp, py, z + 0.0046); parts.push(prep(r));
      }
      // bail loop, built around the pivot axis then tilted/rolled so each hangs a bit differently
      const pts = [
        new THREE.Vector3(-sp + 0.003, 0, 0), new THREE.Vector3(-sp - 0.0045, -0.006, 0), new THREE.Vector3(-sp - 0.003, -0.016, 0),
        new THREE.Vector3(-0.018, -0.0255, 0), new THREE.Vector3(0, -0.028, 0), new THREE.Vector3(0.018, -0.0255, 0),
        new THREE.Vector3(sp + 0.003, -0.016, 0), new THREE.Vector3(sp + 0.0045, -0.006, 0), new THREE.Vector3(sp - 0.003, 0, 0)];
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0027, 8, false);
      tube.rotateX(tilts[i]); tube.rotateZ(rolls[i]); tube.translate(x, py, z + 0.0095);
      parts.push(prep(tube));
    });
    const g = mergeGeometries(parts); worldUV(g);
    group.add(new THREE.Mesh(g, bronze));
  }

  // ================================================================== OAK TOP
  {
    const TW = 2048, TH = 680, img = new ImageData(TW, TH), d = img.data, hgt = new Float32Array(TW * TH);
    const rough = canvas(512, 170), rctx = rough.getContext('2d'), rimg = rctx.createImageData(512, 170), rd = rimg.data;
    const staves = [{ z0: 0, z1: 0.335, tone: 1.0, xc: 0.31, zc: 0.18, k: 52 }, { z0: 0.335, z1: 0.672, tone: 0.965, xc: 0.74, zc: 0.52, k: 44 }, { z0: 0.672, z1: 1, tone: 1.025, xc: 0.46, zc: 0.82, k: 58 }];
    const base = [190, 148, 94], light = [205, 168, 116], dark = [152, 110, 64];
    for (let py = 0; py < TH; py++) {
      const v = py / TH;                       // 0 = front edge (canvas top), 1 = back
      const st = staves.find((s) => v >= s.z0 && v < s.z1) || staves[2];
      for (let px = 0; px < TW; px++) {
        const u = px / TW, xm = u * W, zm = v * D;
        const warp = (fbm(xm * 1.6, zm * 6 + st.k, 3) - 0.5) * 0.9;
        const dz = (v - st.zc) * D, dx = (u - st.xc) * W;
        const r = Math.abs(dz) * st.k * 2.2 + dx * dx * 2.4 + warp * 2.8;
        const fr = r - Math.floor(r);
        const late = smooth(0.62, 0.9, fr) * (1 - smooth(0.93, 1.0, fr));
        const streak = vnoise(xm * 9, zm * 420) * 0.6 + vnoise(xm * 3, zm * 160) * 0.4;
        const pore = vnoise(xm * 160, zm * 1100);
        const broad = fbm(xm * 2.2, zm * 4, 3);
        let t = 0.5 + (broad - 0.5) * 0.5 - late * 0.30 + (streak - 0.5) * 0.22 - (pore > 0.78 ? (pore - 0.78) * 0.9 : 0);
        t = clamp(t, 0, 1);
        const mix = (a, b, k) => a + (b - a) * k;
        let R, G, B;
        if (t > 0.5) { const k = (t - 0.5) * 2; R = mix(base[0], light[0], k); G = mix(base[1], light[1], k); B = mix(base[2], light[2], k); }
        else { const k = (0.5 - t) * 2; R = mix(base[0], dark[0], k); G = mix(base[1], dark[1], k); B = mix(base[2], dark[2], k); }
        R *= st.tone; G *= st.tone; B *= st.tone * 0.995;
        // stave joint: thin darker line
        const jd = Math.min(Math.abs(v - 0.335), Math.abs(v - 0.672)) * TH;
        if (jd < 1.6) { const k = (1 - jd / 1.6) * 0.16; R *= 1 - k; G *= 1 - k; B *= 1 - k; }
        const i = (py * TW + px) * 4;
        d[i] = clamp(R, 0, 255); d[i + 1] = clamp(G, 0, 255); d[i + 2] = clamp(B, 0, 255); d[i + 3] = 255;
        hgt[py * TW + px] = -late * 0.4 - (pore > 0.78 ? (pore - 0.78) * 2.5 : 0) - (jd < 1.2 ? 0.6 : 0);
      }
    }
    const top = canvas(TW, TH), tctx = top.getContext('2d'); tctx.putImageData(img, 0, 0);
    // wear: lighter worn zones where things slide, faint water rings, a few dents
    const px = (x) => (x / W + 0.5) * TW, pz = (z) => (0.5 - z / D) * TH;      // z: +front -> canvas top
    for (const [x, z, rx, rz] of [[-0.28, 0.02, 230, 90], [0.22, 0.05, 260, 80], [0.42, -0.06, 150, 70]]) {
      const rg = tctx.createRadialGradient(px(x), pz(z), 5, px(x), pz(z), rx);
      rg.addColorStop(0, 'rgba(232,206,160,0.16)'); rg.addColorStop(1, 'rgba(232,206,160,0)');
      tctx.save(); tctx.translate(px(x), pz(z)); tctx.scale(1, rz / rx); tctx.translate(-px(x), -pz(z)); tctx.fillStyle = rg; tctx.fillRect(px(x) - rx, pz(z) - rx, rx * 2, rx * 2); tctx.restore();
    }
    for (const [x, z, r] of [[0.31, -0.02, 33], [0.355, 0.035, 30], [-0.12, -0.07, 40]]) {
      for (let k = 0; k < 2; k++) { tctx.strokeStyle = `rgba(120,88,50,${0.07 + k * 0.03})`; tctx.lineWidth = 2.2 - k; tctx.beginPath(); tctx.arc(px(x) + k, pz(z), r - k * 2, rnd() * 2, 6 + rnd() * 1.5); tctx.stroke(); }
    }
    for (let i = 0; i < 26; i++) { tctx.fillStyle = `rgba(110,78,45,${0.08 + rnd() * 0.1})`; tctx.beginPath(); tctx.ellipse(rnd() * TW, rnd() * TH * 0.7, 1 + rnd() * 2.5, 0.8 + rnd() * 1.5, rnd() * 3, 0, 7); tctx.fill(); }
    for (let i = 0; i < 40; i++) { const x0 = rnd() * TW, y0 = rnd() * TH; tctx.strokeStyle = `rgba(240,220,180,${0.05 + rnd() * 0.07})`; tctx.lineWidth = 0.7; tctx.beginPath(); tctx.moveTo(x0, y0); tctx.lineTo(x0 + (rnd() - 0.5) * 120, y0 + (rnd() - 0.5) * 14); tctx.stroke(); }
    // front edge slightly darker (handled with vertex colour too)
    for (let y = 0; y < 170; y++) for (let x = 0; x < 512; x++) {
      const n = fbm(x / 40, y / 25, 3), i = (y * 512 + x) * 4;
      let r = 0.56 + (n - 0.5) * 0.12;
      const wx = x / 512, wy = y / 170;
      r -= 0.05 * (1 - smooth(0.3, 1.0, Math.hypot((wx - 0.25) / 0.2, (wy - 0.45) / 0.3))) + 0.04 * (1 - smooth(0.3, 1.0, Math.hypot((wx - 0.69) / 0.22, (wy - 0.4) / 0.25)));   // polished by use
      rd[i] = rd[i + 1] = rd[i + 2] = clamp(r * 255, 0, 255); rd[i + 3] = 255;
    }
    rctx.putImageData(rimg, 0, 0);
    // downsampled height for the normal map
    const NW = 1024, NH = 340, h2 = new Float32Array(NW * NH);
    for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) h2[y * NW + x] = (hgt[(y * 2) * TW + x * 2] + hgt[(y * 2 + 1) * TW + x * 2 + 1]) * 0.5;
    const oakMap = tex(top, true), oakRough = tex(rough, false), oakN = tex(normalFromHeight(h2, NW, NH, 1.4, false), false);
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: oakMap, roughness: 1, roughnessMap: oakRough, normalMap: oakN, normalScale: new THREE.Vector2(0.35, 0.35), vertexColors: true });
    const g = prep(new RoundedBoxGeometry(W, TOP_T, D, 3, 0.003));
    g.translate(0, H - TOP_T / 2, ZBK + D / 2);
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i) - (ZBK + D / 2), ny = n.getY(i), nx = n.getX(i);
      let u = x / W + 0.5, v = z / D + 0.5;           // v = 1 at front -> canvas top (flipY)
      if (Math.abs(ny) < 0.5) {
        if (Math.abs(nx) > 0.7) { /* end grain: keep (u at edge, v along depth) */ }
        else if (n.getZ(i) > 0) v = 1 - (H - y) / D * 0.6;
        else v = (H - y) / D * 0.6;
      }
      uv[i * 2] = u; uv[i * 2 + 1] = v;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    colorize(g, (x, y, z, nx, ny, nz) => {
      if (Math.abs(nx) > 0.6) return [0.84, 0.80, 0.75];
      if (ny < -0.6) return [0.9, 0.88, 0.86];
      if (Math.abs(ny) < 0.6) return [0.9, 0.86, 0.80];
      return [1, 1, 1];
    });
    const m = new THREE.Mesh(g, oakMat); m.name = 'oak_top'; group.add(m);
  }

  // ================================================================== STORAGE OTTOMAN
  {
    // fabric tile: 0.064 m square, staggered dot lattice (pitch 3.2 cm -> 4.5 cm diagonals)
    const TS = 512, tileM = 0.054;
    const fc = canvas(TS, TS), fctx = fc.getContext('2d'), fimg = fctx.createImageData(TS, TS), fd = fimg.data;
    const weave = new Float32Array(TS * TS);
    const dotsC = [[0, 0], [0.5, 0.5], [1, 0], [0, 1], [1, 1]];
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const u = x / TS, v = y / TS;
      // plain weave: warp/weft over-under, ~0.45 mm threads (7 px per thread)
      const tx = Math.floor(x / 8), ty = Math.floor(y / 8), fx = (x % 8) / 8, fy = (y % 8) / 8;
      const over = (tx + ty) % 2 === 0;
      const bump = over ? Math.sin(fx * Math.PI) * 0.8 + 0.2 * Math.sin(fy * Math.PI) : Math.sin(fy * Math.PI) * 0.8 + 0.2 * Math.sin(fx * Math.PI);
      const slub = hash(over ? ty : tx, over ? 7 : 13) * 0.5 + hash(tx * 3 + ty, 5) * 0.2;
      weave[y * TS + x] = bump * 0.7 + slub * 0.3;
      let dd = 9;
      for (const [cx, cy] of dotsC) dd = Math.min(dd, Math.hypot(u - cx, v - cy));
      const dotR = 0.0044 / tileM;                 // ~9 mm dots
      const edge = 0.0009 / tileM;
      const dot = 1 - smooth(dotR - edge, dotR + edge, dd + (hash(x, y) - 0.5) * 0.004);
      const tone = 0.93 + bump * 0.07 + (slub - 0.35) * 0.08;
      const gR = 114 * tone, gG = 110 * tone, gB = 103 * tone;
      const wR = 228 * (0.95 + bump * 0.05), wG = 224 * (0.95 + bump * 0.05), wB = 214 * (0.95 + bump * 0.05);
      const i = (y * TS + x) * 4;
      fd[i] = gR + (wR - gR) * dot; fd[i + 1] = gG + (wG - gG) * dot; fd[i + 2] = gB + (wB - gB) * dot; fd[i + 3] = 255;
    }
    fctx.putImageData(fimg, 0, 0);
    const fabMap = tex(fc, true, [1 / tileM, 1 / tileM]);
    const fabN = tex(normalFromHeight(weave, TS, TS, 1.6, true), false, [1 / tileM, 1 / tileM]);
    const fabric = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: fabMap, normalMap: fabN, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.92, sheen: 0.7, sheenRoughness: 0.75, sheenColor: new THREE.Color(0xb8b2aa), vertexColors: true });

    // axis sample arrays: dense on the rounding, graded near the corners
    function samples(h, r0, r1, nr, mid) {
      const a = [];
      for (let i = 0; i < nr; i++) a.push(-h + (r0 * i) / nr);
      const s0 = -h + r0, s1 = h - r1;
      const grad = [0.006, 0.013, 0.022, 0.034];
      let s = s0, gi = 0;
      const left = [s0]; while (true) { const step = gi < grad.length ? grad[gi] - (gi ? grad[gi - 1] : 0) : mid; gi++; if (s + step > (s0 + s1) / 2) break; s += step; left.push(s); }
      const right = left.map((q) => s0 + s1 - q).reverse();
      a.push(...left, ...right.filter((q) => q > left[left.length - 1] + mid * 0.4));
      for (let i = 1; i <= nr; i++) a.push(s1 + (r1 * i) / nr);
      return a;
    }
    // softBox: rounded (elliptical-corner) box, per-face grids, deformation, perimeter UVs
    function softBox(o) {
      const { hx, hy, hz, rv, rt, rb, faces, deform, cy } = o;
      const xs = samples(hx, rv, rv, 4, 0.04), zs = samples(hz, rv, rv, 4, 0.04);
      const ys = samples(hy, rb, rt, rb > 0.012 ? 4 : 3, 0.04);
      const inner = (p) => [clamp(p[0], -hx + rv, hx - rv), clamp(p[1], -hy + rb, hy - rt), clamp(p[2], -hz + rv, hz - rv)];
      const per = 2 * (2 * hx + 2 * hz);
      const pos = [], uvs = [];
      const project = (p) => {
        const q = inner(p), d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
        const ry = d[1] > 0 ? rt : rb, sc = [rv, ry, rv];
        const dn = [d[0] / sc[0], d[1] / (sc[1] || 1), d[2] / sc[2]], l = Math.hypot(dn[0], dn[1], dn[2]);
        if (l < 1e-9) return p.slice();
        return [q[0] + sc[0] * dn[0] / l, q[1] + sc[1] * dn[1] / l, q[2] + sc[2] * dn[2] / l];
      };
      const perimU = (x, z, f) => {   // continuous around the four sides, starting front-left
        if (f === 'pz') return x + hx; if (f === 'px') return 2 * hx + (hz - z); if (f === 'nz') return 2 * hx + 2 * hz + (hx - x); return 4 * hx + 2 * hz + (z + hz);
      };
      const tris = [];
      const addGrid = (A, B, mk, f, outward) => {
        const base = pos.length / 3;
        for (const b of B) for (const a of A) {
          const p0 = mk(a, b), p = deform(project(p0), p0);
          pos.push(p[0], p[1] + cy, p[2]);
          if (f === 'py' || f === 'ny') uvs.push(p0[0], p0[2]); else uvs.push(perimU(p0[0], p0[2], f), p0[1] + cy);
        }
        const nA = A.length;
        for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < nA - 1; i++) {
          const a = base + j * nA + i, b = a + 1, c = a + nA, d = c + 1;
          for (const t of [[a, b, d], [a, d, c]]) {
            const P = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
            const p0 = P(t[0]), p1 = P(t[1]), p2 = P(t[2]);
            const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
            const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
            if (cr[0] * outward[0] + cr[1] * outward[1] + cr[2] * outward[2] < 0) tris.push(t[0], t[2], t[1]); else tris.push(...t);
          }
        }
      };
      if (faces.includes('pz')) addGrid(xs, ys, (a, b) => [a, b, hz], 'pz', [0, 0, 1]);
      if (faces.includes('nz')) addGrid(xs, ys, (a, b) => [a, b, -hz], 'nz', [0, 0, -1]);
      if (faces.includes('px')) addGrid(zs, ys, (a, b) => [hx, b, a], 'px', [1, 0, 0]);
      if (faces.includes('nx')) addGrid(zs, ys, (a, b) => [-hx, b, a], 'nx', [-1, 0, 0]);
      if (faces.includes('py')) addGrid(xs, zs, (a, b) => [a, hy, b], 'py', [0, 1, 0]);
      if (faces.includes('ny')) addGrid(xs, zs, (a, b) => [a, -hy, b], 'ny', [0, -1, 0]);
      // welded smooth normals by quantised position
      const key = (k) => `${Math.round(pos[k * 3] * 2e4)},${Math.round(pos[k * 3 + 1] * 2e4)},${Math.round(pos[k * 3 + 2] * 2e4)}`;
      const acc = new Map();
      for (let t = 0; t < tris.length; t += 3) {
        const [i0, i1, i2] = [tris[t], tris[t + 1], tris[t + 2]];
        const e1 = [pos[i1 * 3] - pos[i0 * 3], pos[i1 * 3 + 1] - pos[i0 * 3 + 1], pos[i1 * 3 + 2] - pos[i0 * 3 + 2]];
        const e2 = [pos[i2 * 3] - pos[i0 * 3], pos[i2 * 3 + 1] - pos[i0 * 3 + 1], pos[i2 * 3 + 2] - pos[i0 * 3 + 2]];
        const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        for (const i of [i0, i1, i2]) { const k = key(i); const v = acc.get(k) || [0, 0, 0]; v[0] += cr[0]; v[1] += cr[1]; v[2] += cr[2]; acc.set(k, v); }
      }
      const nor = new Float32Array(pos.length);
      for (let i = 0; i < pos.length / 3; i++) { const v = acc.get(key(i)), l = Math.hypot(v[0], v[1], v[2]) || 1; nor[i * 3] = v[0] / l; nor[i * 3 + 1] = v[1] / l; nor[i * 3 + 2] = v[2] / l; }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(tris);
      return g.toNonIndexed();
    }

    const OZ = 0.012;                       // ottoman sits ~1-3 cm forward of the carcass front
    // box body
    const bx = 0.478, bz = 0.188, bh = 0.362;
    const body = softBox({
      hx: bx, hy: bh / 2, hz: bz, rv: 0.018, rt: 0.006, rb: 0.008, cy: bh / 2, faces: ['pz', 'nz', 'px', 'nx'],
      deform: (p) => {
        const xn = clamp(p[0] / bx, -1, 1), yn = clamp(p[1] / (bh / 2), -1, 1), zn = clamp(p[2] / bz, -1, 1);
        const by = (1 - yn * yn);
        const dx = 0.006 * xn * (1 - zn * zn) * by, dz = 0.008 * zn * (1 - xn * xn) * by;
        // tiny irregular waviness (foam / board unevenness)
        const w = (fbm(p[0] * 9 + 3, p[1] * 9 + p[2] * 5, 2) - 0.5) * 0.0025 * by;
        const nl = Math.hypot(p[0] / bx, p[2] / bz) || 1;
        return [p[0] + dx + w * (p[0] / bx) / nl, p[1], p[2] + dz + w * (p[2] / bz) / nl];
      },
    });
    // padded lid
    const lx = bx + 0.007, lz = bz + 0.007, lh = 0.098, ly0 = bh - 0.004;
    const lid = softBox({
      hx: lx, hy: lh / 2, hz: lz, rv: 0.026, rt: 0.036, rb: 0.009, cy: ly0 + lh / 2, faces: ['pz', 'nz', 'px', 'nx', 'py', 'ny'],
      deform: (p) => {
        const xn = clamp(p[0] / lx, -1, 1), zn = clamp(p[2] / lz, -1, 1), yn = clamp(p[1] / (lh / 2), -1, 1);
        const up = Math.max(0, yn);
        let dy = 0;
        dy += 0.017 * Math.pow(up, 1.5) * (1 - xn * xn) * (1 - zn * zn);                  // crown
        dy -= 0.0045 * Math.pow(up, 2) * Math.exp(-(((p[0] + 0.06) / 0.22) ** 2) - (((p[2] - 0.02) / 0.13) ** 2));   // sat-in dip
        dy += (fbm(p[0] * 6, p[2] * 6, 2) - 0.5) * 0.004 * up;
        // side faces bulge a little, lid sides pillow
        const by = Math.max(0, 1 - yn * yn);
        let dx = 0.004 * xn * (1 - zn * zn) * by, dz = 0.005 * zn * (1 - xn * xn) * by;
        // tension wrinkles radiating from the four top corners
        const cxd = lx - Math.abs(p[0]), czd = lz - Math.abs(p[2]);
        const cd = Math.hypot(cxd, czd);
        if (cd < 0.11 && yn > -0.3) {
          const ang = Math.atan2(czd, cxd);
          const wr = Math.sin(ang * 14 + cd * 40) * 0.0016 * Math.exp(-cd / 0.045) * smooth(-0.3, 0.6, yn);
          dy += wr * up; const s = 1 - up; dx += wr * s * Math.sign(p[0]) * 0.6; dz += wr * s * Math.sign(p[2]) * 0.6;
        }
        return [p[0] + dx, p[1] + dy, p[2] + dz];
      },
    });
    for (const g of [body, lid]) g.translate(0, 0, OZ);
    const fabTint = (x, y, z, nx, ny, nz) => {
      let k = 1;
      // ground occlusion
      if (y < 0.05) k *= 0.80 + 0.20 * (y / 0.05);
      // vertical corner seams (faint darker line on the corner arcs)
      const ax = Math.abs(x) - (bx - 0.018), az = Math.abs(z - OZ) - (bz - 0.018);
      if (ax > 0 && az > 0) { const a = Math.atan2(az, ax); k *= 1 - 0.10 * Math.exp(-(((a - Math.PI / 4) / 0.18) ** 2)); }
      // shadow line under the lid overhang
      if (y > bh - 0.03 && y < ly0 + 0.004 && ny < 0.5) k *= 0.82 + 0.18 * smooth(ly0 + 0.004, bh - 0.03, y);
      // pilled / dulled front top edge (slightly lighter)
      let lift = 0;
      if (y > ly0 + lh - 0.035 && nz > 0.3) lift = 0.05 * smooth(0.3, 0.8, nz) * (1 - Math.abs(x) / lx);
      // a little dust on the lid top
      const dust = ny > 0.8 ? 0.02 * fbm(x * 8, z * 8, 2) : 0;
      return [k + lift + dust, k + lift + dust, k + lift * 0.95 + dust * 0.9];
    };
    const og = mergeGeometries([body, lid]); colorize(og, fabTint);
    const om = new THREE.Mesh(og, fabric); om.name = 'storage_ottoman'; group.add(om);
    // thin dark base / plastic glides under the ottoman (barely visible)
    const glideMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 });
    const gl = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = new THREE.CylinderGeometry(0.012, 0.012, 0.004, 12); c.translate(sx * (bx - 0.04), 0.002, OZ + sz * (bz - 0.04)); gl.push(prep(c)); }
    const glg = mergeGeometries(gl); worldUV(glg); group.add(new THREE.Mesh(glg, glideMat));
  }

  return group;
}
