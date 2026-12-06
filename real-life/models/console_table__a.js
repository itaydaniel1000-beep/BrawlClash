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
  const APRON_T = 0.022;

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
  const cavityMat = new THREE.MeshStandardMaterial({ color: 0x1e1915, roughness: 1 });
  const rawMat = new THREE.MeshStandardMaterial({ color: 0x5a4f43, roughness: 0.95 });

  // paint tint: grime on the feet, faint yellowing on the frieze, scuffs low on the legs
  const paintTint = (x, y, z, nx, ny, nz) => {
    let r = 1, g = 1, b = 1;
    // aged, slightly yellowed cream with broad uneven mottling (hand-brushed, handled daily)
    const mo = fbm(x * 4.5 + z * 3.1, y * 4.5 + z * 2.3, 3);
    r -= (mo - 0.5) * 0.05; g -= (mo - 0.5) * 0.055 + 0.008; b -= (mo - 0.5) * 0.065 + 0.03;
    // floor dirt, mop marks and kick grime climbing the legs
    if (y < 0.20) {
      const k = Math.pow(1 - y / 0.20, 1.8) * (0.22 + 0.22 * fbm(x * 60 + z * 40, y * 90, 3));
      r -= k * 0.92; g -= k; b -= k * 1.12;
    }
    if (y < 0.014) { r *= 0.74; g *= 0.72; b *= 0.69; }
    // scuffs/kicks on the front faces of the front legs and the ottoman-facing inner faces
    if (y < 0.36 && (nz > 0.5 || Math.abs(nx) > 0.5)) { const s = vnoise(x * 260 + z * 200, y * 55); if (s > 0.72) { const k = (s - 0.72) * 0.75; r -= k; g -= k * 1.02; b -= k * 1.12; } }
    // slightly warmer / yellowed under the overhang and near the top
    if (y > 0.70) { const k = 0.03 * smooth(0.70, 0.78, y); b -= k * 2; g -= k * 0.6; }
    // paint chips / worn primer on the lower legs (where mops and shoes hit)
    if (y < 0.12) { const s = vnoise(x * 380 + z * 340, y * 220); if (s > 0.78) { const k = Math.min(1, (s - 0.78) * 7) * (1 - y / 0.12); r -= k * 0.36; g -= k * 0.42; b -= k * 0.52; } }
    // occlusion on the underside of the skirt / band and on the inner faces under the top
    if (ny < -0.5 && y > 0.45 && y < 0.79) { r *= 0.74; g *= 0.72; b *= 0.69; }
    if (nz < -0.5 && y > 0.5 && y < 0.78 && z > 0) { r *= 0.74; g *= 0.73; b *= 0.70; }
    // grime collecting in the cusp corners and along the lower apron edge
    if (nz > 0.3 && y > 0.49 && y < 0.62) { const e = smooth(0.016, 0.0, y - skirtY(Math.min(Math.abs(x), 0.53))) * (0.7 + 0.6 * fbm(x * 30, y * 30, 2)); r -= e * 0.10; g -= e * 0.11; b -= e * 0.13; }
    // finger-worn grey at the top corners of the carcass sides and front stiles
    if (y > 0.62 && Math.abs(x) > 0.50) { const k = 0.05 * fbm(x * 50, y * 50 + z * 30, 2); r -= k; g -= k; b -= k * 1.1; }
    // dusty back face (against the wall)
    if (nz < -0.5 && z < -0.15) { const k = 0.05 + 0.04 * fbm(x * 8, y * 20, 2); r -= k; g -= k; b -= k * 1.05; }
    return [r, g, b];
  };

  // ================================================================== LEGS
  // outward offset of the outer faces and section width as functions of height
  // simplified cabriole: knee swells out under the apron, shaft sweeps in to a slim ankle,
  // then kicks out again into a small pad foot
  const legO = spline([[0, -0.0010], [0.008, 0.0012], [0.020, -0.0012], [0.040, -0.0085], [0.075, -0.0140], [0.15, -0.0160], [0.30, -0.0110], [0.42, -0.0005], [0.50, 0.0095], [0.548, 0.0160], [0.588, 0.0150], [0.618, 0.0055], [0.645, 0.0], [0.70, 0], [0.78, 0]]);
  const legWf = spline([[0, 0.0400], [0.008, 0.0430], [0.020, 0.0405], [0.040, 0.0360], [0.075, 0.0342], [0.15, 0.0345], [0.30, 0.0370], [0.42, 0.0425], [0.50, 0.0510], [0.548, 0.0575], [0.588, 0.0585], [0.618, 0.0515], [0.645, 0.045], [0.70, 0.045], [0.78, 0.045]]);
  function legGeom(sx, sz) {
    const ys = [];
    ys.push(0, 0.003, 0.007);
    for (let y = 0.012; y <= 0.13; y += 0.009) ys.push(y);
    for (let y = 0.14; y < 0.40; y += 0.025) ys.push(y);
    for (let y = 0.40; y <= 0.65; y += 0.010) ys.push(y);
    ys.push(0.68, 0.72, Y_TOP0 + 0.004);
    const R = 0.0042, CS = 3, ring = [];
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    const pos = [];
    for (const y of ys) {
      const o = legO(y), w = legWf(y), hw = w / 2;
      const ox = CX + o, oz = sz > 0 ? ZF + o : -ZB + Math.min(o, 0.0025);           // outer face distance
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
  // Louis apron: pointed cusps between shallow scallops, a hanging centre lobe, and a
  // bracket that sweeps down into each leg knee (lower edge height as a function of |x|)
  const skirtSeg = [[0.15, 0.19, 0.556, 0.556, -0.0055], [0.19, 0.42, 0.556, 0.553, 0.024], [0.42, 0.445, 0.553, 0.556, -0.004]];
  const skirtY = (ax) => {
    if (ax < 0.15) return 0.556 + 0.033 * Math.cos(Math.PI / 2 * ax / 0.15);
    for (const [x0, x1, yA, yB, amp] of skirtSeg) if (ax <= x1) { const t = (ax - x0) / (x1 - x0); return yA + (yB - yA) * t + amp * Math.sin(Math.PI * t); }
    const t = clamp((ax - 0.445) / 0.085, 0, 1); return 0.556 - 0.05 * Math.pow(t, 1.7);
  };
  const paintGeoms = [];
  {
    const sh = new THREE.Shape(), X1 = 0.53;
    sh.moveTo(-X1, Y_TOP0 + 0.004); sh.lineTo(X1, Y_TOP0 + 0.004);
    const N = 220;
    for (let i = 0; i <= N; i++) { const x = X1 - (2 * X1 * i) / N; sh.lineTo(x, skirtY(Math.abs(x))); }
    sh.lineTo(-X1, Y_TOP0 + 0.004);
    for (const ox of openX) {
      const hp = new THREE.Path(), x0 = ox - OPEN_W / 2, x1 = ox + OPEN_W / 2;
      hp.moveTo(x0, OPEN_Y0); hp.lineTo(x0, OPEN_Y1); hp.lineTo(x1, OPEN_Y1); hp.lineTo(x1, OPEN_Y0); hp.lineTo(x0, OPEN_Y0);
      sh.holes.push(hp);
    }
    const bev = 0.0038;
    const g = new THREE.ExtrudeGeometry(sh, { depth: APRON_T - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.9, bevelSegments: 3, curveSegments: 4 });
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
  // half-round astragal bead separating the drawer band from the shaped skirt
  {
    const bd = new THREE.CylinderGeometry(0.0042, 0.0042, 2 * XI - 0.004, 10, 1, false, 0, Math.PI);
    bd.rotateZ(Math.PI / 2); bd.rotateX(Math.PI / 2); bd.translate(0, Y_BAND0 + 0.0015, ZF - 0.0004); paintGeoms.push(prep(bd));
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
    const gw = [1.0, 1.55, 0.65][i];
    const hx = cx + [0.006, -0.004, 0.012][i] * ppm, hy = cy - 0.002 * ppm;
    g.globalAlpha = Math.min(1, gw);
    for (let k = 0; k < (i === 1 ? 3 : 2); k++) {
      const rg = g.createRadialGradient(hx, hy, 0.006 * ppm, hx, hy, 0.065 * ppm);
      rg.addColorStop(0, 'rgba(96,86,72,0.22)'); rg.addColorStop(0.5, 'rgba(105,95,80,0.10)'); rg.addColorStop(1, 'rgba(105,95,80,0)');
      g.save(); g.translate(hx, hy); g.scale(1.25, 0.8); g.translate(-hx, -hy); g.fillStyle = rg; g.fillRect(0, 0, cw, ch); g.restore();
    }
    g.globalAlpha = 1;
    // paint pooled / dirt along both sides of the applied bead and in its corners
    const ins = 0.019, bwd = 0.0085;
    for (const [o, a] of [[ins - 0.0006, 0.22], [ins + bwd + 0.0006, 0.26]]) {
      g.strokeStyle = `rgba(92,82,68,${a})`; g.lineWidth = Math.max(1.5, 0.0013 * ppm);
      g.strokeRect(o * ppm, o * ppm, cw - 2 * o * ppm, ch - 2 * o * ppm);
      g.fillStyle = `rgba(92,82,68,${a * 0.9})`;
      for (const [qx, qy] of [[o, o], [w - o, o], [o, h - o], [w - o, h - o]]) { g.beginPath(); g.arc(qx * ppm, qy * ppm, 0.0022 * ppm, 0, 7); g.fill(); }
    }
    // dark 1 px reveal shading right at the outer edge
    g.strokeStyle = 'rgba(70,62,52,0.45)'; g.lineWidth = 4; g.strokeRect(1, 1, cw - 2, ch - 2);
    for (let k = 0; k < Math.round(60 * gw); k++) { g.fillStyle = `rgba(85,76,64,${0.025 + rnd() * 0.05})`; g.beginPath(); g.ellipse(hx + (rnd() - 0.5) * 0.09 * ppm, hy + (rnd() - 0.2) * 0.05 * ppm, 2 + rnd() * 5, 1.5 + rnd() * 3.5, rnd() * 3, 0, 7); g.fill(); }
    // grime along the lower edge and the side edges (where fingers pull)
    let lg = g.createLinearGradient(0, ch, 0, ch - 0.012 * ppm); lg.addColorStop(0, 'rgba(100,90,76,0.26)'); lg.addColorStop(1, 'rgba(100,90,76,0)'); g.fillStyle = lg; g.fillRect(0, 0, cw, ch);
    for (const side of [0, 1]) { lg = g.createLinearGradient(side ? cw : 0, 0, side ? cw - 0.01 * ppm : 0.01 * ppm, 0); lg.addColorStop(0, 'rgba(100,90,76,0.10)'); lg.addColorStop(1, 'rgba(100,90,76,0)'); g.fillStyle = lg; g.fillRect(0, 0, cw, ch); }
    // contact shadow / tarnish ring around each pull rosette and a faint swing mark of the bail
    for (const s of [-1, 1]) {
      const rx = cx + s * 0.0316 * ppm, ry = cy - 0.0085 * ppm;
      const rg = g.createRadialGradient(rx, ry + 0.0012 * ppm, 0.006 * ppm, rx, ry + 0.0012 * ppm, 0.016 * ppm);
      rg.addColorStop(0, 'rgba(50,42,34,0.45)'); rg.addColorStop(1, 'rgba(50,42,34,0)'); g.fillStyle = rg; g.fillRect(0, 0, cw, ch);
    }
    g.strokeStyle = 'rgba(80,70,58,0.10)'; g.lineWidth = 0.006 * ppm; g.beginPath(); g.ellipse(cx, cy - 0.006 * ppm, 0.034 * ppm, 0.026 * ppm, 0, 0.25, Math.PI - 0.25); g.stroke();
    // edge chips: paint knocked off the arrises showing darker filler/wood, plus grey dents
    for (let k = 0; k < 9; k++) {
      const side = Math.floor(rnd() * 4), t = rnd();
      let ex = side < 2 ? t * cw : (side === 2 ? 2 : cw - 2), ey = side < 2 ? (side === 0 ? 2 : ch - 2) : t * ch;
      const sz = (0.0008 + rnd() * 0.0018) * ppm;
      g.fillStyle = `rgba(${120 + rnd() * 30},${100 + rnd() * 20},${75 + rnd() * 15},${0.55 + rnd() * 0.3})`;
      g.beginPath(); g.ellipse(ex, ey, sz * (1 + rnd()), sz, rnd() * 3, 0, 7); g.fill();
    }
    for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(110,100,86,${0.06 + rnd() * 0.08})`; g.beginPath(); g.ellipse(rnd() * cw, rnd() * ch, 1 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); }
    const n = paintN.clone(); n.repeat.set(w / 0.08, h / 0.08); n.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex(c, true), normalMap: n, normalScale: new THREE.Vector2(0.12, 0.12), roughness: 0.47 });
  }
  const GAP = 0.0036, DF_T = 0.018;
  const pullSpots = [];
  openX.forEach((ox, i) => {
    const w = OPEN_W - 2 * GAP, h = (OPEN_Y1 - OPEN_Y0) - 2 * GAP, cy = (OPEN_Y0 + OPEN_Y1) / 2;
    const proud = i === 1 ? 0.0022 : (i === 0 ? 0.0006 : -0.0004);   // centre drawer sits slightly proud
    const zf = ZF + proud;
    // each drawer sits a little differently in its opening (uneven reveals, tiny rack)
    const dx = [0.0007, -0.0005, 0.0010][i], dy = [-0.0006, 0.0005, -0.0002][i], rz = [0.0022, -0.0012, 0.0030][i];
    const f = new RoundedBoxGeometry(w, h, DF_T, 3, 0.0040); f.translate(0, 0, -DF_T / 2);
    const fm = new THREE.Mesh(f, drawerMat(i, w, h)); fm.position.set(ox + dx, cy + dy, zf); fm.rotation.z = rz; group.add(fm);
    const inset = 0.019, bw = 0.0085;
    const m = beadFrame(w / 2 - inset - bw / 2, h / 2 - inset - bw / 2, bw, 0.0038); m.rotateZ(rz); m.translate(ox + dx, cy + dy, zf); paintGeoms.push(prep(m));
    pullSpots.push([ox + dx, cy + dy, zf]);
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
    const bronze = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.45, vertexColors: true });
    const parts = [];
    const tilts = [0.24, 0.10, 0.33], rolls = [0.03, -0.015, -0.04];
    pullSpots.forEach(([x, y, z], i) => {
      const parts0 = parts.length;
      const py = y + 0.009, sp = 0.0275;
      for (const s of [-1, 1]) {
        // round rosette backplate with a stepped edge, a domed post boss on it
        const r = new THREE.CylinderGeometry(0.0072, 0.0078, 0.0014, 20, 1); r.rotateX(Math.PI / 2); r.translate(x + s * sp, py, z + 0.0043); parts.push(prep(r));
        const r2 = new THREE.CylinderGeometry(0.0058, 0.0068, 0.0012, 20, 1); r2.rotateX(Math.PI / 2); r2.translate(x + s * sp, py, z + 0.0056); parts.push(prep(r2));
        const b = new THREE.CylinderGeometry(0.0040, 0.0047, 0.0058, 14, 1); b.rotateX(Math.PI / 2); b.translate(x + s * sp, py, z + 0.0088); parts.push(prep(b));
        const dm = new THREE.SphereGeometry(0.0040, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); dm.scale(1, 1, 0.5); dm.rotateX(Math.PI / 2); dm.translate(x + s * sp, py, z + 0.0117); parts.push(prep(dm));
      }
      // bail loop pivoting in the bosses, each hanging at a slightly different angle
      const pts = [
        new THREE.Vector3(-sp + 0.0025, 0, 0), new THREE.Vector3(-sp - 0.0038, -0.005, 0), new THREE.Vector3(-sp - 0.0025, -0.0135, 0),
        new THREE.Vector3(-0.015, -0.0212, 0), new THREE.Vector3(0, -0.0232, 0), new THREE.Vector3(0.015, -0.0212, 0),
        new THREE.Vector3(sp + 0.0025, -0.0135, 0), new THREE.Vector3(sp + 0.0038, -0.005, 0), new THREE.Vector3(sp - 0.0025, 0, 0)];
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0021, 8, false);
      tube.rotateX(tilts[i]); tube.rotateZ(rolls[i]); tube.translate(x, py, z + 0.0092);
      parts.push(prep(tube));
      // ~15 % larger hardware than the first pass (matches b/001, b/004)
      for (let k = parts0; k < parts.length; k++) { const q = parts[k]; q.translate(-x, -py, -z); q.scale(1.15, 1.15, 1.15); q.translate(x, py, z); }
    });
    const g = mergeGeometries(parts); worldUV(g);
    // antique bronze: dark oil-rubbed base, warm bronze rubbed through on the high points
    colorize(g, (x, y, z, nx, ny, nz) => {
      const n = vnoise(x * 900 + z * 700, y * 900);
      const hi = smooth(0.55, 0.95, nz) * 0.5 + smooth(0.4, 0.9, ny) * 0.35 + (n - 0.5) * 0.3;
      const k = clamp(hi, 0, 1);
      return [0.065 + 0.20 * k, 0.052 + 0.13 * k, 0.042 + 0.08 * k];
    });
    group.add(new THREE.Mesh(g, bronze));
  }

  // ================================================================== OAK TOP
  {
    const TW = 2048, TH = 680, img = new ImageData(TW, TH), d = img.data, hgt = new Float32Array(TW * TH);
    const rough = canvas(512, 170), rctx = rough.getContext('2d'), rimg = rctx.createImageData(512, 170), rd = rimg.data;
    const staves = [
      { z0: 0, z1: 0.33, tone: [1.0, 1.0, 1.0], zc: 0.17, h0: 0.030, sl: 0.055, ph: 0.3 },
      { z0: 0.33, z1: 0.665, tone: [0.955, 0.945, 0.93], zc: 0.48, h0: 0.052, sl: -0.04, ph: 1.7 },
      { z0: 0.665, z1: 1, tone: [1.03, 1.025, 1.035], zc: 0.85, h0: 0.022, sl: 0.07, ph: 2.9 }];
    const base = [180, 151, 112], light = [199, 173, 134], dark = [146, 117, 82];
    const mix = (a, b, k) => a + (b - a) * k;
    for (let py = 0; py < TH; py++) {
      const v = py / TH;                       // 0 = front edge (canvas top), 1 = back
      const st = staves.find((s) => v >= s.z0 && v < s.z1) || staves[2];
      for (let px = 0; px < TW; px++) {
        const u = px / TW, xm = u * W, zm = v * D;
        // flat-sawn oak: rings r = sqrt(dz^2 + h(x)^2), h tapers along the board -> cathedral arches
        const wz = (fbm(xm * 1.3 + st.ph * 7, zm * 5 + st.ph, 3) - 0.5) * 0.022 + Math.sin(xm * 2.1 + st.ph) * 0.006;
        const dz = (v - st.zc) * D + wz;
        const hh = st.h0 + st.sl * (xm - 0.55) + (fbm(xm * 0.8, st.ph * 3, 2) - 0.5) * 0.02;
        let r = Math.sqrt(dz * dz + hh * hh);
        r += (fbm(r * 180, st.ph, 2) - 0.5) * 0.0025;            // uneven ring widths
        const ring = r / 0.0042;
        const fr = ring - Math.floor(ring);
        const late = smooth(0.55, 0.85, fr) * (1 - smooth(0.88, 1.0, fr)) * (0.6 + 0.4 * vnoise(ring * 0.7, st.ph));
        const streak = vnoise(xm * 6, zm * 380 + st.ph * 50) * 0.6 + vnoise(xm * 2, zm * 120) * 0.4;
        const pore = vnoise(xm * 140, zm * 1300 + st.ph * 90);
        const fleck = vnoise(xm * 55 + st.ph * 9, zm * 700);
        const broad = fbm(xm * 1.6 + st.ph, zm * 3.5, 3);
        let t = 0.52 + (broad - 0.5) * 0.75 - late * 0.26 + (streak - 0.5) * 0.10 - (pore > 0.8 ? (pore - 0.8) * 0.8 : 0) + (fleck > 0.86 ? (fleck - 0.86) * 0.9 : 0);
        t = clamp(t, 0, 1);
        let R, G, B;
        if (t > 0.5) { const k = (t - 0.5) * 2; R = mix(base[0], light[0], k); G = mix(base[1], light[1], k); B = mix(base[2], light[2], k); }
        else { const k = (0.5 - t) * 2; R = mix(base[0], dark[0], k); G = mix(base[1], dark[1], k); B = mix(base[2], dark[2], k); }
        R *= st.tone[0]; G *= st.tone[1]; B *= st.tone[2];
        // stave joint: thin darker line
        const jd = Math.min(Math.abs(v - 0.33), Math.abs(v - 0.665)) * TH;
        if (jd < 1.5) { const k = (1 - jd / 1.5) * 0.13; R *= 1 - k; G *= 1 - k; B *= 1 - k; }
        const i = (py * TW + px) * 4;
        d[i] = clamp(R, 0, 255); d[i + 1] = clamp(G, 0, 255); d[i + 2] = clamp(B, 0, 255); d[i + 3] = 255;
        hgt[py * TW + px] = -late * 0.3 - (pore > 0.8 ? (pore - 0.8) * 2.5 : 0) - (jd < 1.2 ? 0.6 : 0);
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
    // darker grimy band round the perimeter (hands, oils), denser at the front edge
    {
      const bands = [[0, 0, TW, 40, 0, 1, 0.30], [0, TH - 18, TW, 18, 0, -1, 0.14], [0, 0, 34, TH, 1, 0, 0.22], [TW - 34, 0, 34, TH, -1, 0, 0.22]];
      for (const [x0, y0, w0, h0, dx, dy, a] of bands) {
        const lg = dy ? tctx.createLinearGradient(0, dy > 0 ? 0 : TH, 0, dy > 0 ? h0 : TH - h0) : tctx.createLinearGradient(dx > 0 ? 0 : TW, 0, dx > 0 ? w0 : TW - w0, 0);
        lg.addColorStop(0, `rgba(96,66,34,${a})`); lg.addColorStop(1, 'rgba(96,66,34,0)'); tctx.fillStyle = lg; tctx.fillRect(x0, y0, w0, h0);
      }
      // worn-through lacquer along the front arris: pale rubbed patches and tiny dents
      for (let i = 0; i < 70; i++) { const x0 = rnd() * TW; tctx.fillStyle = `rgba(226,200,152,${0.10 + rnd() * 0.18})`; tctx.beginPath(); tctx.ellipse(x0, 2 + rnd() * 6, 4 + rnd() * 22, 1 + rnd() * 2.5, 0, 0, 7); tctx.fill(); }
      for (let i = 0; i < 30; i++) { tctx.fillStyle = `rgba(90,62,34,${0.18 + rnd() * 0.2})`; tctx.beginPath(); tctx.ellipse(rnd() * TW, 1 + rnd() * 10, 1 + rnd() * 2, 0.8 + rnd() * 1.4, rnd() * 3, 0, 7); tctx.fill(); }
      // more cup / bottle rings and a faint dark sticky patch where the clutter stands
      for (const [x, z, r] of [[-0.40, -0.05, 26], [-0.36, -0.09, 24], [0.05, -0.10, 36], [0.48, 0.0, 28], [-0.2, 0.06, 22]]) {
        tctx.strokeStyle = `rgba(110,80,46,${0.10 + rnd() * 0.06})`; tctx.lineWidth = 1.5 + rnd() * 1.5; tctx.beginPath(); tctx.arc(px(x), pz(z), r, rnd() * 2, 5 + rnd() * 2); tctx.stroke();
      }
      for (const [x, z, rx, a] of [[0.12, -0.06, 180, 0.07], [-0.33, -0.08, 120, 0.06]]) {
        const rg = tctx.createRadialGradient(px(x), pz(z), 4, px(x), pz(z), rx); rg.addColorStop(0, `rgba(120,86,48,${a})`); rg.addColorStop(1, 'rgba(120,86,48,0)'); tctx.fillStyle = rg; tctx.fillRect(px(x) - rx, pz(z) - rx, rx * 2, rx * 2);
      }
    }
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
    const g = prep(new RoundedBoxGeometry(W, TOP_T, D, 3, 0.0042));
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
      const e = fbm(x * 40, y * 300 + z * 40, 2);
      if (Math.abs(nx) > 0.6) return [0.80, 0.76, 0.71];
      if (ny < -0.6) return [0.80, 0.78, 0.76];
      if (Math.abs(ny) < 0.6) { const k = 0.80 + 0.14 * e; return [k, k * 0.96, k * 0.91]; }
      return [1, 1, 1];
    });
    const m = new THREE.Mesh(g, oakMat); m.name = 'oak_top'; group.add(m);
  }

  // ================================================================== STORAGE OTTOMAN
  {
    // print tile: 0.264 m square = 4 x 4 cells of 6.6 cm, two dots per cell on a half-drop
    // lattice (4.7 cm between neighbours), each dot slightly jittered / resized, soft printed edge
    const TS = 1024, tileM = 0.264, CELL = 0.066;
    const fc = canvas(TS, TS), fctx = fc.getContext('2d'), fimg = fctx.createImageData(TS, TS), fd = fimg.data;
    const dots = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) for (const [ox, oy] of [[0, 0], [0.5, 0.5]]) {
      const id = j * 8 + i * 2 + (ox ? 1 : 0);
      dots.push([(i + ox) * CELL + (hash(id, 3) - 0.5) * 0.0065, (j + oy) * CELL + (hash(id, 7) - 0.5) * 0.0065, 0.0050 * (0.82 + hash(id, 11) * 0.36), 0.70 + hash(id, 13) * 0.25]);
    }
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const um = (x / TS) * tileM, vm = (y / TS) * tileM;
      // slub / heathered yarn variation (tileable via periodic hash)
      const sl = hash(y % TS, 21) * 0.5 + hash(Math.floor(x / 3) % 341, Math.floor(y / 2) % 512) * 0.5;
      const mot = vnoise((x % TS) / 64, (y % TS) / 64);
      let dot = 0;
      for (const [cx, cy, r, op] of dots) {
        let dx = um - cx, dy = vm - cy; dx -= Math.round(dx / tileM) * tileM; dy -= Math.round(dy / tileM) * tileM;
        if (Math.abs(dx) > 0.0095 || Math.abs(dy) > 0.0095) continue;
        const dd = Math.hypot(dx * 1.06, dy) + (hash(x, y) - 0.5) * 0.0009 + (vnoise(x / 6, y / 6) - 0.5) * 0.0012;
        dot = Math.max(dot, op * (1 - smooth(r - 0.0017, r + 0.0015, dd)));
      }
      const mot2 = vnoise((x % TS) / 200 + 3, (y % TS) / 200);
      const tone = 0.95 + (sl - 0.5) * 0.10 + (mot - 0.5) * 0.05 + (mot2 - 0.5) * 0.05;
      const gR = 136 * tone, gG = 131 * tone, gB = 124 * tone;
      const wR = 214 * (0.96 + sl * 0.04), wG = 209 * (0.96 + sl * 0.04), wB = 197 * (0.96 + sl * 0.04);
      const i = (y * TS + x) * 4;
      fd[i] = gR + (wR - gR) * dot; fd[i + 1] = gG + (wG - gG) * dot; fd[i + 2] = gB + (wB - gB) * dot; fd[i + 3] = 255;
    }
    fctx.putImageData(fimg, 0, 0);
    // plain-weave normal tile (0.6 mm threads), repeated separately
    const WS = 256, WM = 0.0192, weave = new Float32Array(WS * WS);
    for (let y = 0; y < WS; y++) for (let x = 0; x < WS; x++) {
      const tx = Math.floor(x / 8), ty = Math.floor(y / 8), fx = (x % 8) / 8, fy = (y % 8) / 8;
      const over = (tx + ty) % 2 === 0;
      const bump = over ? Math.sin(fx * Math.PI) * 0.8 + 0.2 * Math.sin(fy * Math.PI) : Math.sin(fy * Math.PI) * 0.8 + 0.2 * Math.sin(fx * Math.PI);
      weave[y * WS + x] = bump * 0.75 + hash(over ? ty : tx, over ? 7 : 13) * 0.25;
    }
    const fabMap = tex(fc, true, [1 / tileM, 1 / tileM]);
    const fabN = tex(normalFromHeight(weave, WS, WS, 1.4, true), false, [1 / WM, 1 / WM]);
    const fabric = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: fabMap, normalMap: fabN, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.9, sheen: 1.0, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xcfcac2), vertexColors: true });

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
          const wu = (fbm(p0[0] * 4 + p0[2] * 3, p0[1] * 4 + cy * 9, 2) - 0.5) * 0.008, wv = (fbm(p0[0] * 3 - 5, p0[2] * 4 + p0[1] * 3, 2) - 0.5) * 0.008;
          let U, V;
          if (f === 'py' || f === 'ny') { U = p[0] + wu; V = p[2] + wv; } else { U = perimU(p0[0], p0[2], f) + wu; V = p[1] + cy + wv; }
          // each fabric panel is cut separately: its own offset and a slight skew, so the print
          // never lines up across seams (corner diagonals, lid / body)
          const fi = ['pz', 'px', 'nz', 'nx', 'py', 'ny'].indexOf(f) + Math.round(cy * 100) * 7;
          const ang = (hash(fi, 41) - 0.5) * 0.05, ou = hash(fi, 43) * 0.07, ov = hash(fi, 47) * 0.07;
          uvs.push(U * Math.cos(ang) - V * Math.sin(ang) + ou, U * Math.sin(ang) + V * Math.cos(ang) + ov);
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

    const OZ = 0.004;                       // ottoman front about flush with the top's front edge
    // box body
    const bx = 0.462, bz = 0.181, bh = 0.352;
    const body = softBox({
      hx: bx, hy: bh / 2, hz: bz, rv: 0.022, rt: 0.006, rb: 0.010, cy: bh / 2, faces: ['pz', 'nz', 'px', 'nx'],
      deform: (p) => {
        const xn = clamp(p[0] / bx, -1, 1), yn = clamp(p[1] / (bh / 2), -1, 1), zn = clamp(p[2] / bz, -1, 1);
        const by = (1 - yn * yn);
        const dx = 0.008 * xn * (1 - zn * zn) * by, dz = 0.012 * zn * Math.pow(1 - xn * xn, 0.7) * by;
        // tiny irregular waviness (foam / board unevenness)
        let w = (fbm(p[0] * 9 + 3, p[1] * 9 + p[2] * 5, 2) - 0.5) * 0.0025 * by;
        // fabric slack: soft diagonal draw folds running up from the lower corners, faint vertical ease
        const along = Math.abs(p[0]) > bx - 0.02 ? p[2] : p[0];
        const cdist = Math.min(bx - Math.abs(p[0]), bz - Math.abs(p[2])) < 0.02 ? 0 : 1;
        w += 0.0011 * Math.sin(along * 38 + p[1] * 22) * Math.exp(-((p[1] + bh / 2) / 0.12)) * cdist;
        w += 0.0007 * Math.sin(along * 17 + 1.3) * by;
        // vertical ease creases beside each rounded corner, where the fabric is pulled round
        const cdx = Math.abs(p[0]) > bx - 0.03 ? bz - Math.abs(p[2]) : bx - Math.abs(p[0]);
        if (cdx < 0.09) w -= 0.0024 * Math.pow(Math.sin(cdx * 70 + p[1] * 3), 2) * Math.exp(-cdx / 0.035) * (0.4 + 0.6 * smooth(-bh / 2, bh / 2, p[1]));
        // slight cave-in just below the lid where the board edge rolls
        w -= 0.003 * smooth(bh / 2 - 0.04, bh / 2, p[1]) * (1 - Math.max(Math.abs(xn), Math.abs(zn)) ** 6);
        const nl = Math.hypot(p[0] / bx, p[2] / bz) || 1;
        return [p[0] + dx + w * (p[0] / bx) / nl, p[1], p[2] + dz + w * (p[2] / bz) / nl];
      },
    });
    // padded lid
    const lx = bx + 0.009, lz = bz + 0.009, lh = 0.100, ly0 = bh - 0.002;
    const LRV = 0.026, LRT = 0.018;
    const lidDeform = (p) => {
        const xn = clamp(p[0] / lx, -1, 1), zn = clamp(p[2] / lz, -1, 1), yn = clamp(p[1] / (lh / 2), -1, 1);
        const up = Math.max(0, yn);
        let dy = 0;
        dy += 0.021 * Math.pow(up, 1.5) * (1 - xn * xn) * (1 - zn * zn);                  // crown
        dy -= 0.0045 * Math.pow(up, 2) * Math.exp(-(((p[0] + 0.06) / 0.22) ** 2) - (((p[2] - 0.02) / 0.13) ** 2));   // sat-in dip
        dy += (fbm(p[0] * 6, p[2] * 6, 2) - 0.5) * 0.004 * up;
        // side faces bulge a little, lid sides pillow
        const by = Math.max(0, 1 - yn * yn);
        let dx = 0.006 * xn * (1 - zn * zn) * by, dz = 0.007 * zn * (1 - xn * xn) * by;
        // tension wrinkles radiating from the four top corners
        const cxd = lx - Math.abs(p[0]), czd = lz - Math.abs(p[2]);
        const cd = Math.hypot(cxd, czd);
        if (cd < 0.11 && yn > -0.3) {
          const ang = Math.atan2(czd, cxd);
          const wr = Math.sin(ang * 14 + cd * 40) * 0.0016 * Math.exp(-cd / 0.045) * smooth(-0.3, 0.6, yn);
          dy += wr * up; const s = 1 - up; dx += wr * s * Math.sign(p[0]) * 0.6; dz += wr * s * Math.sign(p[2]) * 0.6;
        }
        return [p[0] + dx, p[1] + dy, p[2] + dz];
      };
    const lid = softBox({ hx: lx, hy: lh / 2, hz: lz, rv: LRV, rt: LRT, rb: 0.017, cy: ly0 + lh / 2, faces: ['pz', 'nz', 'px', 'nx', 'py', 'ny'], deform: lidDeform });
    // self-fabric piping welt along the seam where the lid's top panel meets its side band
    const pipe = (() => {
      const ax = lx - LRV, az = lz - LRV, rr = LRV * 0.72 + 0.0022, yl = lh / 2 - LRT + LRT * 0.72 + 0.0016;
      const pts = [];
      const seg = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]); } };
      const loop = [];
      seg(-ax, az + rr, ax, az + rr, 64); for (let i = 0; i < 8; i++) { const a = Math.PI / 2 - (i / 8) * Math.PI / 2; pts.push([ax + Math.cos(a) * rr, az + Math.sin(a) * rr]); }
      seg(ax + rr, az, ax + rr, -az, 28); for (let i = 0; i < 8; i++) { const a = -(i / 8) * Math.PI / 2; pts.push([ax + Math.cos(a) * rr, -az + Math.sin(a) * rr]); }
      seg(ax, -az - rr, -ax, -az - rr, 64); for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 - (i / 8) * Math.PI / 2; pts.push([-ax + Math.cos(a) * rr, -az + Math.sin(a) * rr]); }
      seg(-ax - rr, -az, -ax - rr, az, 28); for (let i = 0; i < 8; i++) { const a = Math.PI - (i / 8) * Math.PI / 2; pts.push([-ax + Math.cos(a) * rr, az + Math.sin(a) * rr]); }
      for (const [x, z] of pts) { const q = lidDeform([x, yl, z]); loop.push(new THREE.Vector3(q[0], q[1] + ly0 + lh / 2 + 0.0006, q[2])); }
      const curve = new THREE.CatmullRomCurve3(loop, true);
      const tg = new THREE.TubeGeometry(curve, 200, 0.0048, 6, true);
      // perimeter-ish UVs so the print runs along the welt
      const p = tg.attributes.position, uv = tg.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.8, p.getY(i) + uv.getY(i) * 0.026);
      const ng = tg.toNonIndexed(); return ng;
    })();
    for (const g of [body, lid, pipe]) g.translate(0, 0, OZ);
    const fabTint = (x, y, z, nx, ny, nz) => {
      // light linen-grey keeps some bounce light in shade (wall/floor bounce), so the faces
      // turned away from the key light do not sink to velvet-black
      let k = 1 + 0.5 * Math.max(0, -nz) + 0.1 * Math.abs(nx);
      k *= 0.94 + 0.10 * fbm(x * 5 + 2, y * 5 + z * 3, 3);
      // ground occlusion
      if (y < 0.05) k *= 0.80 + 0.20 * (y / 0.05);
      // vertical corner seams (faint darker line on the corner arcs)
      const ax = Math.abs(x) - (bx - 0.018), az = Math.abs(z - OZ) - (bz - 0.018);
      if (ax > 0 && az > 0) { const a = Math.atan2(az, ax); k *= 1 - 0.10 * Math.exp(-(((a - Math.PI / 4) / 0.18) ** 2)); }
      // shadow line under the lid overhang
      if (y > bh - 0.035 && y < ly0 + 0.006 && ny < 0.5) k *= 0.55 + 0.45 * smooth(ly0 + 0.006, bh - 0.035, y);
      if (y > ly0 && y < ly0 + 0.014 && ny < -0.2) k *= 0.6;
      // pilled / dulled front top edge (slightly lighter)
      let lift = 0;
      if (y > ly0 + lh - 0.035 && nz > 0.3) lift = 0.05 * smooth(0.3, 0.8, nz) * (1 - Math.abs(x) / lx);
      // a little dust on the lid top
      const dust = ny > 0.8 ? 0.02 * fbm(x * 8, z * 8, 2) : 0;
      return [k + lift + dust, k + lift + dust, k + lift * 0.95 + dust * 0.9];
    };
    const og = mergeGeometries([body, lid, pipe]); colorize(og, fabTint);
    const om = new THREE.Mesh(og, fabric); om.name = 'storage_ottoman'; group.add(om);
    // thin dark base / plastic glides under the ottoman (barely visible)
    const glideMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 });
    const gl = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = new THREE.CylinderGeometry(0.012, 0.012, 0.004, 12); c.translate(sx * (bx - 0.04), 0.002, OZ + sz * (bz - 0.04)); gl.push(prep(c)); }
    const glg = mergeGeometries(gl); worldUV(glg); group.add(new THREE.Mesh(glg, glideMat));
  }

  return group;
}
