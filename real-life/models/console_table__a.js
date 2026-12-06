// Shabby-chic / Louis-style hallway console: warm-cream painted carcass with three inset
// drawers (applied bead panels, dark bronze bail pulls), a serpentine scalloped front skirt,
// slender simplified-cabriole legs and a light honey-oak planked top. Underneath sits a
// grey linen-look storage ottoman with an off-white polka-dot print and a padded lid.
// Units: metres. Front faces +z, bottom on y = 0, centred on x = 0 / z = 0.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'console_table__a';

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
      const n3 = vnoise(x / 64, y * 0.9) * 0.6 + vnoise(x / 23, y * 2.3) * 0.4;   // faint brush drag
      const m = (n1 - 0.5) * 0.06 + (n2 - 0.5) * 0.012 + (n3 - 0.5) * 0.02, i = (y * 512 + x) * 4;
      d[i] = clamp(233 * (1 + m), 0, 255); d[i + 1] = clamp(222 * (1 + m), 0, 255); d[i + 2] = clamp(197 * (1 + m * 1.2), 0, 255); d[i + 3] = 255;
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
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: paintMap, normalMap: paintN, normalScale: new THREE.Vector2(0.05, 0.05), roughness: 0.47, metalness: 0, vertexColors: true });
  const cavityMat = new THREE.MeshStandardMaterial({ color: 0x3b332a, roughness: 1 });
  const rawMat = new THREE.MeshStandardMaterial({ color: 0x5a4f43, roughness: 0.95 });

  // paint tint: grime on the feet, faint yellowing on the frieze, scuffs low on the legs
  const paintTint = (x, y, z, nx, ny, nz) => {
    let r = 1, g = 1, b = 1;
    if (y < 0.24) {
      const k = Math.pow(1 - y / 0.24, 2.4) * (0.22 + 0.10 * fbm(x * 20 + z * 20, y * 8, 2));
      r -= k * 0.95; g -= k; b -= k * 1.08;
    }
    if (y < 0.012) { r *= 0.86; g *= 0.85; b *= 0.83; }
    // scuffs/kicks on the front faces of the front legs
    if (y < 0.3 && nz > 0.5) { const s = vnoise(x * 300, y * 300); if (s > 0.86) { const k = (s - 0.86) * 0.5; r -= k; g -= k; b -= k * 1.1; } }
    // slightly warmer / yellowed under the overhang and on upward faces near the top
    if (y > 0.74) { const k = 0.02; b -= k * 2; g -= k * 0.6; }
    // paint chips / worn primer on the lower legs (where mops and shoes hit)
    if (y < 0.09) { const s = vnoise(x * 420 + z * 380, y * 420); if (s > 0.88) { const k = Math.min(1, (s - 0.83) * 9) * (1 - y / 0.09); r -= k * 0.30; g -= k * 0.36; b -= k * 0.44; } }
    // occlusion on the underside of the skirt / band and on the inner faces under the top
    if (ny < -0.5 && y > 0.45 && y < 0.79) { r *= 0.80; g *= 0.79; b *= 0.77; }
    if (nz < -0.5 && y > 0.5 && y < 0.78 && z > 0) { r *= 0.78; g *= 0.77; b *= 0.75; }
    // grime collecting in the cusp corners and along the lower apron edge
    if (nz > 0.5 && y > 0.49 && y < 0.62) { const e = smooth(0.012, 0.0, y - skirtY(Math.min(Math.abs(x), 0.53))); r -= e * 0.07; g -= e * 0.075; b -= e * 0.085; }
    // back rail: dusty / scuffed against the wall, darker toward its lower edge
    if (nz < -0.5 && z < -0.15) { const k = 0.05 + 0.06 * smooth(Y_BAND0 + 0.05, Y_BAND0, y) + 0.04 * fbm(x * 12, y * 30, 2); r -= k; g -= k; b -= k * 1.1; }
    // large-scale dinginess: dust settles on upper faces, hands grey the front corners
    { const gN = fbm(x * 7 + 3, y * 5 + z * 4, 3); const k = (gN - 0.5) * 0.09; r -= k; g -= k; b -= k * 1.2;
      const yl = fbm(x * 3 - 7, y * 3 + z * 2, 3); const kk = (yl - 0.4) * 0.07; b -= kk * 1.6; g -= kk * 0.35; }
    // softened edges catch light (worn satin) - slight lift on rounded arrises
    { const arr = Math.min(Math.abs(nx) + Math.abs(ny) * 0.5, Math.abs(nz) + Math.abs(ny) * 0.5); if (arr > 0.35 && arr < 0.75) { r += 0.025; g += 0.022; b += 0.015; } }
    if (ny > 0.6 && y < 0.7) { r *= 0.93; g *= 0.92; b *= 0.89; }
    // legs: soft darkening at the knees (hands/bags) and small isolated edge chips only
    if (Math.abs(x) > 0.44 && y < 0.64) {
      const knee = Math.exp(-(((y - 0.55) / 0.05) ** 2)) * 0.035;
      r -= knee; g -= knee * 1.05; b -= knee * 1.2;
      const edge = Math.min(Math.abs(nx), Math.abs(nz)) > 0.3 && Math.abs(ny) < 0.6;
      if (edge) { const ch = hash(Math.floor(y * 160), Math.floor((x + z) * 40) + 7); if (ch > 0.93 && y < 0.45) { const k = 0.18 + 0.2 * (1 - y / 0.45); r -= k * 0.8; g -= k * 0.9; b -= k; } }
    }
    // grubby touch zone at the front corners of the frieze / top of the front legs
    if (nz > 0.5 && y > 0.6 && Math.abs(x) > 0.47) { const k = 0.06 * smooth(0.47, 0.55, Math.abs(x)) * (0.6 + 0.8 * vnoise(x * 80, y * 80)); r -= k; g -= k * 1.05; b -= k * 1.15; }
    // drip of yellowing toward the top (old varnish/sun)
    if (y > 0.62) { const k = 0.025 * smooth(0.62, 0.78, y); b -= k * 1.6; g -= k * 0.4; }
    return [r, g, b];
  };

  // ================================================================== LEGS
  // outward offset of the outer faces and section width as functions of height
  // simplified cabriole: knee swells out under the apron, shaft sweeps in to a slim ankle,
  // then kicks out again into a small pad foot
  const legO = spline([[0, -0.0030], [0.005, 0.0008], [0.014, 0.0018], [0.028, -0.0035], [0.050, -0.0125], [0.080, -0.0180], [0.15, -0.0200], [0.29, -0.0145], [0.41, -0.0030], [0.49, 0.0100], [0.54, 0.0170], [0.578, 0.0190], [0.608, 0.0105], [0.635, 0.0], [0.70, 0], [0.78, 0]]);
  const legWf = spline([[0, 0.0340], [0.005, 0.0415], [0.014, 0.0430], [0.028, 0.0385], [0.050, 0.0335], [0.080, 0.0310], [0.15, 0.0320], [0.29, 0.0370], [0.41, 0.0450], [0.49, 0.0550], [0.54, 0.0640], [0.578, 0.0660], [0.608, 0.0560], [0.635, 0.045], [0.70, 0.045], [0.78, 0.045]]);
  function legGeom(sx, sz) {
    const ys = [];
    ys.push(0, 0.0015, 0.004, 0.008);
    for (let y = 0.012; y <= 0.13; y += 0.007) ys.push(y);
    for (let y = 0.14; y < 0.40; y += 0.025) ys.push(y);
    for (let y = 0.40; y <= 0.65; y += 0.008) ys.push(y);
    ys.push(0.68, 0.72, Y_TOP0 + 0.004);
    const CS = 3, ring = [];
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    const pos = [];
    for (const y of ys) {
      const o = legO(y), w = legWf(y), hw = w / 2;
      const R = 0.004 + (w * 0.30 - 0.004) * (1 - smooth(0.60, 0.64, y));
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
  // centre lobe hangs lowest, deep scallops either side, sharp cusps, then a long bracket into each knee
  const skirtY = spline([[0, 0.548], [0.05, 0.551], [0.10, 0.562], [0.14, 0.578], [0.165, 0.590], [0.178, 0.584], [0.20, 0.566], [0.25, 0.552], [0.31, 0.550], [0.37, 0.560], [0.405, 0.580], [0.425, 0.590], [0.440, 0.582], [0.465, 0.560], [0.49, 0.535], [0.51, 0.515], [0.53, 0.500]]);
  const paintGeoms = [];
  {
    const sh = new THREE.Shape(), X1 = 0.53;
    sh.moveTo(-X1, Y_TOP0 + 0.004); sh.lineTo(X1, Y_TOP0 + 0.004);
    const N = 200;
    for (let i = 0; i <= N; i++) { const x = X1 - (2 * X1 * i) / N; sh.lineTo(x, skirtY(Math.abs(x))); }
    sh.lineTo(-X1, Y_TOP0 + 0.004);
    for (const ox of openX) {
      const hp = new THREE.Path(), x0 = ox - OPEN_W / 2, x1 = ox + OPEN_W / 2;
      hp.moveTo(x0, OPEN_Y0); hp.lineTo(x0, OPEN_Y1); hp.lineTo(x1, OPEN_Y1); hp.lineTo(x1, OPEN_Y0); hp.lineTo(x0, OPEN_Y0);
      sh.holes.push(hp);
    }
    const bev = 0.0045;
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
      rg.addColorStop(0, 'rgba(96,86,72,0.16)'); rg.addColorStop(0.5, 'rgba(105,95,80,0.07)'); rg.addColorStop(1, 'rgba(105,95,80,0)');
      g.save(); g.translate(hx, hy); g.scale(1.25, 0.8); g.translate(-hx, -hy); g.fillStyle = rg; g.fillRect(0, 0, cw, ch); g.restore();
    }
    g.globalAlpha = 1;
    // paint pooled / dirt along both sides of the applied bead and in its corners
    const ins = 0.017, bwd = 0.0055;
    for (const [o, a] of [[ins - 0.0004, 0.10], [ins + bwd + 0.0004, 0.12]]) {
      g.strokeStyle = `rgba(92,82,68,${a})`; g.lineWidth = Math.max(1.5, 0.0013 * ppm);
      g.strokeRect(o * ppm, o * ppm, cw - 2 * o * ppm, ch - 2 * o * ppm);
      g.fillStyle = `rgba(92,82,68,${a * 0.9})`;
      for (const [qx, qy] of [[o, o], [w - o, o], [o, h - o], [w - o, h - o]]) { g.beginPath(); g.arc(qx * ppm, qy * ppm, 0.0022 * ppm, 0, 7); g.fill(); }
    }
    // dark 1 px reveal shading right at the outer edge
    g.strokeStyle = 'rgba(70,62,52,0.35)'; g.lineWidth = 3; g.strokeRect(1, 1, cw - 2, ch - 2);
    for (let k = 0; k < Math.round(60 * gw); k++) { g.fillStyle = `rgba(85,76,64,${0.025 + rnd() * 0.05})`; g.beginPath(); g.ellipse(hx + (rnd() - 0.5) * 0.09 * ppm, hy + (rnd() - 0.2) * 0.05 * ppm, 2 + rnd() * 5, 1.5 + rnd() * 3.5, rnd() * 3, 0, 7); g.fill(); }
    // contact shadow / tarnish ring around each backplate, and a dull rub mark where the bail knocks
    {
      const px0 = cw / 2 + [0.0007, -0.0005, 0.0010][i] * 0, py0 = ch / 2 - 0.010 * ppm, spx = 0.0275 * 1.15 * ppm;
      for (const sgn of [-1, 1]) {
        const rg = g.createRadialGradient(px0 + sgn * spx, py0 + 0.001 * ppm, 0.006 * ppm, px0 + sgn * spx, py0 + 0.001 * ppm, 0.0145 * ppm);
        rg.addColorStop(0, 'rgba(40,32,24,0.55)'); rg.addColorStop(0.35, 'rgba(60,50,40,0.22)'); rg.addColorStop(1, 'rgba(60,50,40,0)');
        g.fillStyle = rg; g.fillRect(0, 0, cw, ch);
      }
      g.save(); g.translate(px0, py0 + 0.028 * ppm); g.scale(1, 0.32);
      const rb = g.createRadialGradient(0, 0, 0, 0, 0, 0.026 * ppm); rb.addColorStop(0, 'rgba(70,60,48,0.22)'); rb.addColorStop(1, 'rgba(70,60,48,0)');
      g.fillStyle = rb; g.beginPath(); g.arc(0, 0, 0.026 * ppm, 0, 7); g.fill(); g.restore();
    }
    // grime along the lower edge and the side edges (where fingers pull)
    let lg = g.createLinearGradient(0, ch, 0, ch - 0.012 * ppm); lg.addColorStop(0, 'rgba(100,90,76,0.16)'); lg.addColorStop(1, 'rgba(100,90,76,0)'); g.fillStyle = lg; g.fillRect(0, 0, cw, ch);
    for (const side of [0, 1]) { lg = g.createLinearGradient(side ? cw : 0, 0, side ? cw - 0.01 * ppm : 0.01 * ppm, 0); lg.addColorStop(0, 'rgba(100,90,76,0.10)'); lg.addColorStop(1, 'rgba(100,90,76,0)'); g.fillStyle = lg; g.fillRect(0, 0, cw, ch); }
    const n = paintN.clone(); n.repeat.set(w / 0.08, h / 0.08); n.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex(c, true), normalMap: n, normalScale: new THREE.Vector2(0.05, 0.05), roughness: 0.47 });
  }
  const GAP = 0.0026, DF_T = 0.018;
  const pullSpots = [];
  openX.forEach((ox, i) => {
    const w = OPEN_W - 2 * GAP, h = (OPEN_Y1 - OPEN_Y0) - 2 * GAP, cy = (OPEN_Y0 + OPEN_Y1) / 2;
    const proud = i === 1 ? 0.0022 : (i === 0 ? 0.0006 : -0.0004);   // centre drawer sits slightly proud
    const zf = ZF + proud;
    // each drawer sits a little differently in its opening (uneven reveals, tiny rack)
    const dx = [0.0007, -0.0005, 0.0010][i], dy = [-0.0006, 0.0005, -0.0002][i], rz = [0.0022, -0.0012, 0.0030][i];
    const f = new RoundedBoxGeometry(w, h, DF_T, 3, 0.0024); f.translate(0, 0, -DF_T / 2);
    const fm = new THREE.Mesh(f, drawerMat(i, w, h)); fm.position.set(ox + dx, cy + dy, zf); fm.rotation.z = rz; group.add(fm);
    const inset = 0.017, bw = 0.0055;
    const m = beadFrame(w / 2 - inset - bw / 2, h / 2 - inset - bw / 2, bw, 0.0013, 4); m.rotateZ(rz); m.translate(ox + dx, cy + dy, zf); paintGeoms.push(prep(m));
    pullSpots.push([ox + dx, cy + dy, zf]);
  });
  // drawer cavity (dark, seen through reveal gaps) and the deck under the drawers
  const cav = [];
  cav.push(rbox(-XI, XI, OPEN_Y0 - 0.002, OPEN_Y1 + 0.002, ZF - DF_T - 0.03, ZF - DF_T - 0.012, 0.0005));
  for (const ox of openX) for (const s of [-1, 1]) cav.push(rbox(ox + s * (OPEN_W / 2) - 0.0005 - (s > 0 ? 0 : 0.002) + (s > 0 ? 0.0005 : 0), ox + s * (OPEN_W / 2) + (s > 0 ? 0.002 : 0), OPEN_Y0, OPEN_Y1, ZF - DF_T - 0.012, ZF - APRON_T + 0.001, 0.0002));
  for (const s of [-1, 1]) cav.push(rbox(s * XI - 0.0006, s * XI + 0.0006, Y_BAND0 - 0.01, Y_TOP0 - 0.002, ZF - 0.002, ZF + 0.0003, 0.0002));
  cav.push(rbox(-CX + 0.004, CX - 0.004, Y_TOP0 - 0.0012, Y_TOP0 + 0.0004, ZF - 0.002, ZF + 0.0004, 0.0002));
  // back: hairline joints where the back rail meets the legs, and four dark fixing screws
  for (const s of [-1, 1]) cav.push(rbox(s * XI - 0.0006, s * XI + 0.0006, Y_BAND0 + 0.002, Y_TOP0 - 0.002, ZB - 0.0004, ZB + 0.002, 0.0002));
  for (const sx of [-0.42, -0.14, 0.14, 0.42]) { const c = new THREE.CylinderGeometry(0.0038, 0.0042, 0.0012, 10); c.rotateX(Math.PI / 2); c.translate(sx, Y_BAND0 + 0.075, ZB); cav.push(prep(c)); }
  const cavG = mergeGeometries(cav); worldUV(cavG);
  const cavMesh = new THREE.Mesh(cavG, cavityMat); group.add(cavMesh);
  const deck = worldUV(rbox(-XI, XI, Y_BAND0 + 0.002, OPEN_Y0 - 0.001, ZB + 0.018, ZF - APRON_T + 0.0005, 0.0005));
  group.add(new THREE.Mesh(deck, rawMat));

  const paintG = mergeGeometries(paintGeoms);
  worldUV(paintG); colorize(paintG, paintTint);
  const paintMesh = new THREE.Mesh(paintG, paintMat); paintMesh.name = 'painted_carcass'; group.add(paintMesh);

  // ================================================================== BRONZE BAIL PULLS
  {
    const bronze = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.7, roughness: 0.55, vertexColors: true });
    const parts = [];
    const tilts = [0.24, 0.10, 0.33], rolls = [0.03, -0.015, -0.04];
    pullSpots.forEach(([x, y, z], i) => {
      const PS = 1.32, py = y + 0.010, sp = 0.0275, p0 = parts.length;
      for (const s of [-1, 1]) {
        // round rosette backplate with a stepped edge, a domed post boss on it
        const r = new THREE.CylinderGeometry(0.0072, 0.0078, 0.0014, 20, 1); r.rotateX(Math.PI / 2); r.translate(x + s * sp, py, z + 0.0009); parts.push(prep(r));
        const r2 = new THREE.CylinderGeometry(0.0058, 0.0068, 0.0012, 20, 1); r2.rotateX(Math.PI / 2); r2.translate(x + s * sp, py, z + 0.0022); parts.push(prep(r2));
        const b = new THREE.CylinderGeometry(0.0040, 0.0047, 0.0058, 14, 1); b.rotateX(Math.PI / 2); b.translate(x + s * sp, py, z + 0.0054); parts.push(prep(b));
        const dm = new THREE.SphereGeometry(0.0040, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); dm.scale(1, 1, 0.5); dm.rotateX(Math.PI / 2); dm.translate(x + s * sp, py, z + 0.0083); parts.push(prep(dm));
      }
      // bail loop pivoting in the bosses, each hanging at a slightly different angle
      const pts = [
        new THREE.Vector3(-sp + 0.0025, 0, 0), new THREE.Vector3(-sp - 0.0038, -0.005, 0), new THREE.Vector3(-sp - 0.0025, -0.0135, 0),
        new THREE.Vector3(-0.015, -0.0212, 0), new THREE.Vector3(0, -0.0232, 0), new THREE.Vector3(0.015, -0.0212, 0),
        new THREE.Vector3(sp + 0.0025, -0.0135, 0), new THREE.Vector3(sp + 0.0038, -0.005, 0), new THREE.Vector3(sp - 0.0025, 0, 0)];
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0031, 8, false);
      tube.rotateX(tilts[i]); tube.rotateZ(rolls[i]); tube.translate(x, py, z + 0.0058);
      parts.push(prep(tube));
      for (let k = p0; k < parts.length; k++) { parts[k].translate(-x, -py, -z); parts[k].scale(PS, PS, PS); parts[k].translate(x, py, z); }
    });
    const g = mergeGeometries(parts); worldUV(g);
    // antique bronze: dark oil-rubbed base, warm bronze rubbed through on the high points
    colorize(g, (x, y, z, nx, ny, nz) => {
      const n = vnoise(x * 900 + z * 700, y * 900);
      const hi = smooth(0.55, 0.95, nz) * 0.5 + smooth(0.4, 0.9, ny) * 0.35 + (n - 0.5) * 0.3;
      const k = clamp(hi, 0, 1);
      return [0.032 + 0.10 * k * k, 0.027 + 0.07 * k * k, 0.024 + 0.045 * k * k];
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
    const base = [192, 148, 92], light = [212, 172, 116], dark = [160, 116, 66];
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
        let t = 0.52 + (broad - 0.5) * 0.55 - late * 0.26 + (streak - 0.5) * 0.10 - (pore > 0.8 ? (pore - 0.8) * 0.8 : 0) + (fleck > 0.86 ? (fleck - 0.86) * 0.9 : 0);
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
    // handling grime: darker band along the front edge and the two ends (hands, sleeves, keys)
    { let lg = tctx.createLinearGradient(0, 0, 0, 0.045 / D * TH); lg.addColorStop(0, 'rgba(92,62,32,0.26)'); lg.addColorStop(0.35, 'rgba(92,62,32,0.10)'); lg.addColorStop(1, 'rgba(92,62,32,0)'); tctx.fillStyle = lg; tctx.fillRect(0, 0, TW, TH);
      for (const sd of [0, 1]) { lg = tctx.createLinearGradient(sd ? TW : 0, 0, sd ? TW - 0.05 / W * TW : 0.05 / W * TW, 0); lg.addColorStop(0, 'rgba(92,62,32,0.16)'); lg.addColorStop(1, 'rgba(92,62,32,0)'); tctx.fillStyle = lg; tctx.fillRect(0, 0, TW, TH); }
      lg = tctx.createLinearGradient(0, TH, 0, TH - 0.03 / D * TH); lg.addColorStop(0, 'rgba(110,80,45,0.12)'); lg.addColorStop(1, 'rgba(110,80,45,0)'); tctx.fillStyle = lg; tctx.fillRect(0, 0, TW, TH); }
    // more water/cup rings and faint drink stains, plus a greyish damp mark where a bottle stood
    for (const [x, z, r, a] of [[-0.43, 0.06, 28, 0.10], [-0.395, 0.09, 26, 0.07], [0.05, -0.1, 36, 0.06], [0.18, 0.01, 22, 0.09], [-0.21, -0.03, 31, 0.05]]) {
      tctx.fillStyle = `rgba(130,96,58,${a * 0.35})`; tctx.beginPath(); tctx.arc(px(x), pz(z), r, 0, 7); tctx.fill();
      tctx.strokeStyle = `rgba(105,74,40,${a + 0.04})`; tctx.lineWidth = 2.5; tctx.beginPath(); tctx.arc(px(x), pz(z), r, rnd() * 1.5, 4.5 + rnd() * 1.8); tctx.stroke();
    }
    { const rg = tctx.createRadialGradient(px(0.47), pz(0.0), 10, px(0.47), pz(0.0), 140); rg.addColorStop(0, 'rgba(120,110,95,0.16)'); rg.addColorStop(1, 'rgba(120,110,95,0)'); tctx.fillStyle = rg; tctx.fillRect(0, 0, TW, TH); }
    // fine sliding scratches (lighter, lacquer abraded) concentrated in the used middle
    for (let i = 0; i < 140; i++) { const x0 = TW * (0.15 + rnd() * 0.7), y0 = rnd() * TH * 0.8; tctx.strokeStyle = `rgba(236,214,172,${0.04 + rnd() * 0.08})`; tctx.lineWidth = 0.6 + rnd() * 0.6; tctx.beginPath(); tctx.moveTo(x0, y0); tctx.lineTo(x0 + (rnd() - 0.5) * 70, y0 + (rnd() - 0.5) * 18); tctx.stroke(); }
    // dents / dings along the front edge
    for (let i = 0; i < 18; i++) { tctx.fillStyle = `rgba(95,64,34,${0.12 + rnd() * 0.15})`; tctx.beginPath(); tctx.ellipse(rnd() * TW, rnd() * 14, 1.5 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, 7); tctx.fill(); }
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
    const g = prep(new RoundedBoxGeometry(W, TOP_T, D, 4, 0.0065));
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
      if (ny > 0.25 && ny < 0.97) return [1.06, 1.03, 0.98];            // rubbed-through lacquer on the arris
      if (Math.abs(nx) > 0.6) return [0.80, 0.76, 0.71];
      if (ny < -0.6) return [0.80, 0.78, 0.76];
      if (Math.abs(ny) < 0.6) return [0.84, 0.78, 0.70];
      return [1, 1, 1];
    });
    const m = new THREE.Mesh(g, oakMat); m.name = 'oak_top'; group.add(m);
  }

  // ================================================================== STORAGE OTTOMAN
  {
    // print tile: 0.40 m square = 6 x 6 cells of 6.67 cm, two dots per cell on a half-drop
    // lattice (~4.7 cm apart). Hand-screen-printed look: dots wander off the grid, vary in
    // size, ink density and roundness, and have soft bled edges. Low contrast off-white on warm grey.
    const TS = 1024, NC = 6, tileM = 0.40, CELL = tileM / NC;
    const fc = canvas(TS, TS), fctx = fc.getContext('2d'), fimg = fctx.createImageData(TS, TS), fd = fimg.data;
    const buckets = Array.from({ length: NC * NC }, () => []);
    for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) for (const [ox, oy] of [[0, 0], [0.5, 0.5]]) {
      const id = j * 2 * NC + i * 2 + (ox ? 1 : 0);
      const cx = (i + ox) * CELL + (hash(id, 3) - 0.5) * 0.009 + Math.sin(j * 1.7 + i * 0.4) * 0.002;
      const cy = (j + oy) * CELL + (hash(id, 7) - 0.5) * 0.009;
      const dot = [cx, cy, 0.0044 * (0.8 + hash(id, 11) * 0.4), 0.60 + hash(id, 13) * 0.28, 0.85 + hash(id, 17) * 0.3, hash(id, 19) * 3.14];
      const bi = Math.floor(((cx / CELL) % NC + NC) % NC), bj = Math.floor(((cy / CELL) % NC + NC) % NC);
      buckets[bj * NC + bi].push(dot);
    }
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const um = (x / TS) * tileM, vm = (y / TS) * tileM;
      // slub / heathered yarn variation (tileable via periodic hash)
      const sl = hash(y % TS, 21) * 0.5 + hash(Math.floor(x / 3) % 341, Math.floor(y / 2) % 512) * 0.5;
      const mot = vnoise((x % TS) / 80, (y % TS) / 80) * 0.6 + vnoise(x / 170, y / 170) * 0.4;
      let dot = 0;
      const ci = Math.floor(um / CELL), cj = Math.floor(vm / CELL);
      for (let bj = cj - 1; bj <= cj + 1; bj++) for (let bi = ci - 1; bi <= ci + 1; bi++) {
        for (const [cx, cy, r, op, el, an] of buckets[((bj % NC + NC) % NC) * NC + ((bi % NC + NC) % NC)]) {
          let dx = um - cx, dy = vm - cy; dx -= Math.round(dx / tileM) * tileM; dy -= Math.round(dy / tileM) * tileM;
          if (Math.abs(dx) > 0.009 || Math.abs(dy) > 0.009) continue;
          const ca = Math.cos(an), sa = Math.sin(an), rx = dx * ca + dy * sa, ry = (-dx * sa + dy * ca) * el;
          const dd = Math.hypot(rx, ry) + (hash(x, y) - 0.5) * 0.0008 + (vnoise(x / 3, y / 3) - 0.5) * 0.0007;
          const ink = op * (0.85 + 0.15 * vnoise(x / 5 + cx * 99, y / 5));
          dot = Math.max(dot, ink * (1 - smooth(r - 0.0024, r + 0.0016, dd)));
        }
      }
      const hth = hash(x, y * 3 + 1) - 0.5, hth2 = vnoise(x / 1.5, y / 9) - 0.5;   // heather: mixed light/dark fibres
      const tone = 0.97 + (sl - 0.5) * 0.10 + (mot - 0.5) * 0.07 + hth * 0.07 + hth2 * 0.06;
      const gR = 136 * tone, gG = 131 * tone, gB = 123 * tone;
      const wR = 192 * (0.96 + sl * 0.04 + hth * 0.04), wG = 187 * (0.96 + sl * 0.04 + hth * 0.04), wB = 176 * (0.96 + sl * 0.04 + hth * 0.04);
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
    const fabric = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: fabMap, normalMap: fabN, normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.92, sheen: 0.45, sheenRoughness: 0.75, sheenColor: new THREE.Color(0x9c978f), vertexColors: true });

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
          const wu = (fbm(p0[0] * 4 + p0[2] * 3, p0[1] * 4 + cy * 9, 2) - 0.5) * 0.014, wv = (fbm(p0[0] * 3 - 5, p0[2] * 4 + p0[1] * 3, 2) - 0.5) * 0.014;
          const fo = o.uvOff ? (o.uvOff[f] || [0, 0]) : [0, 0];
          if (f === 'py' || f === 'ny') uvs.push(p[0] + wu + fo[0], p[2] + wv + fo[1]); else uvs.push(perimU(p0[0], p0[2], f) + wu + fo[0], p[1] + cy + wv + fo[1]);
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

    const OZ = 0.006;                         // ottoman front about flush with the top's front edge
    // box body
    const bx = 0.478, bz = 0.184, bh = 0.330;
    const body = softBox({
      hx: bx, hy: bh / 2, hz: bz, rv: 0.024, rt: 0.006, rb: 0.009, cy: bh / 2, faces: ['pz', 'nz', 'px', 'nx'], uvOff: { pz: [0.011, 0.017], px: [0.029, 0.006], nx: [-0.017, 0.031], nz: [0.05, 0.02] },
      deform: (p) => {
        const xn = clamp(p[0] / bx, -1, 1), yn = clamp(p[1] / (bh / 2), -1, 1), zn = clamp(p[2] / bz, -1, 1);
        const by = (1 - yn * yn);
        // slumped upholstery: belly low on each panel, fabric drawn in just under the lid
        const sl = (Math.exp(-(((yn + 0.2) / 0.62) ** 2)) - 0.45 * Math.exp(-(((yn - 0.85) / 0.22) ** 2))) * by;
        const dx = 0.007 * xn * (1 - zn * zn) * sl * (0.8 + 0.4 * vnoise(p[2] * 6 + 9, p[1] * 3)), dz = 0.012 * zn * Math.pow(1 - xn * xn, 0.6) * sl * (0.75 + 0.5 * vnoise(p[0] * 4 + 4, p[1] * 2 + 2.5)) * (zn < 0 ? 0.4 : 1);
        // tiny irregular waviness (foam / board unevenness)
        let w = (fbm(p[0] * 9 + 3, p[1] * 9 + p[2] * 5, 2) - 0.5) * 0.0025 * by;
        // fabric slack: soft diagonal draw folds running up from the lower corners, faint vertical ease
        const along = Math.abs(p[0]) > bx - 0.02 ? p[2] : p[0];
        const cdist = Math.min(bx - Math.abs(p[0]), bz - Math.abs(p[2])) < 0.02 ? 0 : 1;
        w += 0.0011 * Math.sin(along * 38 + p[1] * 22) * Math.exp(-((p[1] + bh / 2) / 0.12)) * cdist;
        w += 0.0007 * Math.sin(along * 17 + 1.3) * by;
        // vertical creases / pulls bunching toward each vertical corner (stronger top and bottom)
        { const sd = Math.max(bx - Math.abs(p[0]), bz - Math.abs(p[2]));
          const ends = 0.45 + 0.55 * Math.max(smooth(0.3, 1, yn), smooth(-0.4, -1, yn));
          w -= 0.0042 * Math.sin(sd * 120 + p[1] * 11) * Math.exp(-sd / 0.035) * ends; }
        const nl = Math.hypot(p[0] / bx, p[2] / bz) || 1;
        return [p[0] + dx + w * (p[0] / bx) / nl, p[1], p[2] + dz + w * (p[2] / bz) / nl];
      },
    });
    // padded lid
    const lx = bx + 0.006, lz = bz + 0.007, lh = 0.096, ly0 = bh - 0.002;
    const LRV = 0.034, LRT = 0.028;
    const lidDeform = (p) => {
        const xn = clamp(p[0] / lx, -1, 1), zn = clamp(p[2] / lz, -1, 1), yn = clamp(p[1] / (lh / 2), -1, 1);
        const up = Math.max(0, yn);
        let dy = 0;
        dy += 0.019 * Math.pow(up, 1.5) * Math.pow((1 - xn * xn) * (1 - zn * zn), 0.7);   // crown
        dy -= 0.017 * Math.pow(up, 2) * Math.exp(-(((p[0] + 0.10) / 0.24) ** 2) - (((p[2] - 0.01) / 0.12) ** 2));   // sat-in dip
        dy -= 0.008 * Math.pow(up, 2) * Math.exp(-(((p[0] - 0.24) / 0.16) ** 2) - (((p[2] + 0.02) / 0.11) ** 2));
        dy += (fbm(p[0] * 6, p[2] * 6, 2) - 0.5) * 0.006 * up;
        // the rim of the cushion wanders (foam not perfectly cut, fabric pulled unevenly)
        dy += 0.004 * (fbm(p[0] * 5 + p[2] * 5, 3.3, 2) - 0.5) * 2 * up * (1 - (1 - xn * xn) * (1 - zn * zn));
        // side faces bulge a little, lid sides pillow
        const by = Math.max(0, 1 - yn * yn);
        let dx = 0.011 * xn * (1 - zn * zn) * by, dz = 0.017 * zn * Math.pow(1 - xn * xn, 0.5) * by * (zn < 0 ? 0.35 : 1);
        // tension wrinkles radiating from the four top corners
        const cxd = lx - Math.abs(p[0]), czd = lz - Math.abs(p[2]);
        const cd = Math.hypot(cxd, czd);
        if (cd < 0.14 && yn > -0.3) {
          const ang = Math.atan2(czd, cxd);
          const wr = Math.sin(ang * 11 + cd * 45) * 0.0032 * Math.exp(-cd / 0.05) * smooth(-0.3, 0.6, yn);
          dy += wr * up; const s = 1 - up; dx += wr * s * Math.sign(p[0]) * 0.6; dz += wr * s * Math.sign(p[2]) * 0.6;
        }
        return [p[0] + dx, p[1] + dy, p[2] + dz];
      };
    const lid = softBox({ hx: lx, hy: lh / 2, hz: lz, rv: LRV, rt: LRT, rb: 0.024, cy: ly0 + lh / 2, faces: ['pz', 'nz', 'px', 'nx', 'py', 'ny'], deform: lidDeform, uvOff: { pz: [0.027, 0.009], py: [0.013, 0.021], px: [0.003, 0.019], nx: [0.031, 0.012] } });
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
      let k = 1 + 0.3 * Math.max(0, -nz) + 0.08 * Math.abs(nx);
      k *= 0.96 + 0.08 * fbm(x * 2.5 + z * 3, y * 2.5, 3);
      if (y < ly0 && nx > 0.6) k *= 1.03; if (y < ly0 && nx < -0.6) k *= 0.97;
      // ground occlusion
      if (y < 0.07) k *= 0.62 + 0.38 * smooth(0, 0.07, y);
      // vertical corner seams (faint darker line on the corner arcs)
      const ax = Math.abs(x) - (bx - 0.024), az = Math.abs(z - OZ) - (bz - 0.024);
      if (ax > 0 && az > 0) { const a = Math.atan2(az, ax); k *= 1 - 0.10 * Math.exp(-(((a - Math.PI / 4) / 0.18) ** 2)); }
      // shadow line under the lid overhang
      if (y > bh - 0.035 && y < ly0 + 0.006 && ny < 0.5) k *= 0.58 + 0.42 * smooth(ly0 + 0.006, bh - 0.035, y);
      if (ny >= 0.5 && y > bh - 0.01 && y < bh + 0.002) k *= 0.45;
      if (ny < -0.15 && y > bh - 0.01 && y < ly0 + 0.03) k *= 0.6 + 0.4 * smooth(-0.15, 0.1, ny);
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

  // ================================================================== CONTACT SHADOWS (soft AO decals on the floor)
  {
    const S = 128;
    const aoTex = (hxN, hzN, soft, peak) => {      // rounded-rect falloff, half-sizes in [0..0.5] of the canvas
      const c = canvas(S, S), ctx = c.getContext('2d'), img = ctx.createImageData(S, S), d = img.data;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = (x + 0.5) / S - 0.5, v = (y + 0.5) / S - 0.5;
        const qx = Math.max(Math.abs(u) - hxN, 0), qz = Math.max(Math.abs(v) - hzN, 0), dd = Math.hypot(qx, qz);
        const inside = Math.max(Math.abs(u) - hxN, Math.abs(v) - hzN);
        let a = inside < 0 ? peak : peak * Math.exp(-((dd / soft) ** 2) * 2.2);
        const i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = clamp(a * 255, 0, 255);
      }
      ctx.putImageData(img, 0, 0); return tex(c, false);
    };
    const decal = (t, w, dpt, x, z, y) => {
      const g = new THREE.PlaneGeometry(w, dpt); g.rotateX(-Math.PI / 2); g.translate(x, y, z);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }));
      m.renderOrder = 1; Object.defineProperty(m, 'castShadow', { get: () => false, set: () => {} }); Object.defineProperty(m, 'receiveShadow', { get: () => false, set: () => {} }); group.add(m);
    };
    // under the ottoman: dense core + soft halo hugging the base
    decal(aoTex(0.425, 0.43, 0.075, 0.62), 1.07, 0.40, 0, 0.004, 0.0006);
    // under each foot
    const ft = aoTex(0.10, 0.10, 0.2, 0.5);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const fx = sx * (CX - 0.030), fz = sz > 0 ? ZF - 0.022 : ZB + 0.030;
      decal(ft, 0.06, 0.06, fx, fz, 0.0008);
    }
  }

  return group;
}
