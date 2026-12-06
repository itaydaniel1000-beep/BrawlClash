// Low living-room coffee table (slab style). One thick 60 mm board top, 1.00 x 0.60 m,
// wrapped in a straight-grained orange-amber beech/oak veneer under a clear lacquer,
// standing on four 50 mm square cream-painted legs (matching the cream TV unit with its
// wood top in the same room) set flush with the corners. Softened 5 mm arrises, a dark
// glue/shadow seam where each leg meets the underside, chamfered feet on felt pads,
// a small grey-blue square sticker near the front, light wear along the front edge.
// Units: metres. Bottom on y = 0, centred on x/z = 0, front faces +z.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'coffee_table';

  // ------------------------------------------------------------ dimensions
  const L = 1.00, W = 0.64, T = 0.062, H = 0.44;
  const LEG = 0.05, PAD = 0.0025;
  const R_TOP = 0.0042, R_LEG = 0.0065;
  const YB = H - T;                        // underside of the top

  // ------------------------------------------------------------ noise helpers
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ------------------------------------------------------------ wood texture
  // One continuous orange-amber beech/oak veneer sheet: straight low-contrast grain along the
  // long axis, fine ray flecks, same veneer wrapped over the edges. u along the grain (length),
  // v across. Rows v 0..W+0.02 = top face, EB0.. = long-edge band, EB1.. = short-end band.
  const TU = 1.04, TV = 0.82;
  const TW = 2048, TH = 1616;
  const pxU = TW / TU, pxV = TH / TV;
  const ZOFF = W / 2 + 0.01;
  const EB0 = W + 0.03, EB1 = EB0 + T + 0.01;
  const colC = mkCanvas(TW, TH), rouC = mkCanvas(TW, TH), norC = mkCanvas(TW, TH);
  const cctx = colC.getContext('2d'), rctx = rouC.getContext('2d'), nctx = norC.getContext('2d');
  const cimg = cctx.createImageData(TW, TH), rimg = rctx.createImageData(TW, TH), nimg = nctx.createImageData(TW, TH);
  const hgt = new Float32Array(TW * TH);

  // neutral albedo: saturated orange-amber beech/oak veneer (one continuous sheet)
  const early = [216, 136, 72];
  const mid = [200, 116, 56];
  const lateC = [170, 90, 40];

  function woodAt(u, v, mode) {
    // straight, low-contrast grain along u; same veneer on the top and the wrapped edges
    const vs = mode === 0 ? v : v * 0.35 + 0.37 * mode;
    const wob = 0.0035 * (fbm(u * 1.6, vs * 5, 3) - 0.5) + 0.0012 * Math.sin(u * 4.1 + vs * 30);
    const spacing = 0.0055 + 0.0025 * fbm(vs * 9 + 3, 0.5, 2);
    let ring = (vs + wob + 0.004 * (fbm(u * 0.5, vs * 20, 2) - 0.5)) / spacing;
    ring += 0.25 * fbm(u * 1.2, ring * 0.04, 2);
    const band = ring - Math.floor(ring);
    const latewood = clamp(Math.pow(clamp((band - 0.6) / 0.4, 0, 1), 2) + 0.5 * Math.exp(-Math.pow((band - 0.96) / 0.035, 2)), 0, 1);
    // beech rays: tiny short darker flecks
    const ray = Math.max(0, vnoise(u * 900, vs * 420) - 0.88) * 4;
    const pore = Math.max(0, vnoise(u * 300, vs * 2600) - 0.9) * 3;
    const fibre = vnoise(u * 60, vs * 2400) - 0.5;
    const broad = fbm(u * 0.9 + 9, vs * 2.2, 3) - 0.5;
    const streak = fbm(u * 0.25, vs * 45, 3) - 0.5;
    const t = clamp(0.5 + broad * 0.35 + streak * 0.3, 0, 1);
    let r = mid[0] + (early[0] - mid[0]) * (t * 2 - 1), g = mid[1] + (early[1] - mid[1]) * (t * 2 - 1), b = mid[2] + (early[2] - mid[2]) * (t * 2 - 1);
    const lwAmt = 0.32 * latewood;
    r += (lateC[0] - r) * lwAmt; g += (lateC[1] - g) * lwAmt; b += (lateC[2] - b) * lwAmt;
    const f = 1 + fibre * 0.025 - pore * 0.12 - ray * 0.14;
    r *= f; g *= f * (1 + broad * 0.03); b *= f * (1 + broad * 0.05);
    if (mode !== 0) { r *= 1.05; g *= 1.05; b *= 1.04; }
    const h = -latewood * 0.25 + fibre * 0.3 - pore * 0.6 - ray * 0.4;
    return [r, g, b, h, latewood];
  }

  for (let py = 0; py < TH; py++) {
    const v = py / pxV;
    const mode = v < EB0 - 0.005 ? 0 : (v < EB1 - 0.005 ? 1 : 2);
    for (let px = 0; px < TW; px++) {
      const u = px / pxU;
      const [r, g, b, h, lw] = woodAt(u, v, mode);
      const i = (py * TW + px) * 4;
      cimg.data[i] = clamp(r, 0, 255); cimg.data[i + 1] = clamp(g, 0, 255); cimg.data[i + 2] = clamp(b, 0, 255); cimg.data[i + 3] = 255;
      hgt[py * TW + px] = h;
      // satin lacquer: 0.40..0.5 base with broad variation, smudges duller
      const big = fbm(u * 1.3 + 40, v * 1.7 + 7, 3);
      const smudge = Math.pow(Math.max(0, fbm(u * 7 + 11, v * 7 + 2, 3) - 0.55) / 0.45, 1.2);
      let ro = 0.3 + (big - 0.5) * 0.12 + smudge * 0.18 + lw * 0.02;
      ro = clamp(ro, 0.22, 0.6);
      const rv = Math.round(ro * 255);
      rimg.data[i] = rv; rimg.data[i + 1] = rv; rimg.data[i + 2] = rv; rimg.data[i + 3] = 255;
    }
  }
  for (let py = 0; py < TH; py++) {
    for (let px = 0; px < TW; px++) {
      const hl = hgt[py * TW + ((px - 1 + TW) % TW)], hr = hgt[py * TW + ((px + 1) % TW)];
      const hu = hgt[((py - 1 + TH) % TH) * TW + px], hd = hgt[((py + 1) % TH) * TW + px];
      const dx = (hl - hr) * 0.5, dy = (hu - hd) * 0.5;
      const len = Math.hypot(dx, dy, 1);
      const i = (py * TW + px) * 4;
      nimg.data[i] = (dx / len * 0.5 + 0.5) * 255;
      nimg.data[i + 1] = (dy / len * 0.5 + 0.5) * 255;
      nimg.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
      nimg.data[i + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0); rctx.putImageData(rimg, 0, 0); nctx.putImageData(nimg, 0, 0);

  let sd = 7;
  const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const X = (x) => (x + TU / 2) * pxU, Z = (z) => (z + ZOFF) * pxV;

  // ---- wear on the top face
  // paler, sun-faded / rubbed patches where hands and cups go (and their slightly polished sheen)
  for (const [x, z, rad, a] of [[-0.14, 0.07, 0.24, 0.16], [0.22, -0.04, 0.2, 0.12], [-0.34, 0.2, 0.12, 0.12], [0.36, 0.2, 0.1, 0.08]]) {
    cctx.globalCompositeOperation = 'soft-light';
    let gr = cctx.createRadialGradient(X(x), Z(z), 5, X(x), Z(z), rad * pxU);
    gr.addColorStop(0, `rgba(255,215,170,${a * 0.9})`); gr.addColorStop(1, 'rgba(255,215,170,0)');
    cctx.fillStyle = gr; cctx.fillRect(0, 0, TW, Z(W / 2) + 4);
    gr = rctx.createRadialGradient(X(x), Z(z), 5, X(x), Z(z), rad * pxU * 0.8);
    gr.addColorStop(0, `rgba(80,80,80,${a})`); gr.addColorStop(1, 'rgba(80,80,80,0)');
    rctx.fillStyle = gr; rctx.fillRect(0, 0, TW, Z(W / 2) + 4);
  }
  cctx.globalCompositeOperation = 'source-over';
  // grime/oil darkening in the last 3 cm before the front edge, uneven
  for (let k = 0; k < 40; k++) {
    const x = X(-0.5 + rnd()), y = Z(W / 2 - 0.004 - rnd() * 0.02);
    const gr = cctx.createRadialGradient(x, y, 1, x, y, 30 + rnd() * 50);
    gr.addColorStop(0, 'rgba(110,50,20,0.07)'); gr.addColorStop(1, 'rgba(95,55,28,0)');
    cctx.fillStyle = gr; cctx.fillRect(x - 80, y - 80, 160, 160);
  }
  // soft darker stains / spills soaked under worn lacquer + small dark marks
  for (const [x, z, rx, rz, a] of [[0.12, 0.05, 0.05, 0.03, 0.09], [-0.36, -0.12, 0.035, 0.028, 0.08], [0.33, -0.2, 0.06, 0.04, 0.06], [-0.05, 0.23, 0.07, 0.025, 0.07]]) {
    cctx.save(); cctx.translate(X(x), Z(z)); cctx.scale(rx / rz, 1);
    const gr = cctx.createRadialGradient(0, 0, 2, 0, 0, rz * pxV);
    gr.addColorStop(0, `rgba(120,55,20,${a})`); gr.addColorStop(0.7, `rgba(120,55,20,${a * 0.6})`); gr.addColorStop(1, 'rgba(120,55,20,0)');
    cctx.fillStyle = gr; cctx.beginPath(); cctx.arc(0, 0, rz * pxV, 0, 6.29); cctx.fill(); cctx.restore();
  }
  for (let k = 0; k < 22; k++) {
    const x = X((rnd() - 0.5) * 0.9), y = Z((rnd() - 0.5) * (W - 0.06));
    cctx.fillStyle = `rgba(70,38,18,${0.12 + rnd() * 0.2})`;
    cctx.beginPath(); cctx.ellipse(x, y, 1.5 + rnd() * 4, 1 + rnd() * 2.5, rnd() * 3, 0, 6.29); cctx.fill();
  }
  // dull, slightly hazy area around the sticker (rubbed with a cloth)
  {
    const gr = rctx.createRadialGradient(X(-0.17), Z(0.19), 10, X(-0.17), Z(0.19), 0.09 * pxU);
    gr.addColorStop(0, 'rgba(150,150,150,0.8)'); gr.addColorStop(1, 'rgba(150,150,150,0)');
    rctx.fillStyle = gr; rctx.fillRect(0, 0, TW, Z(W / 2) + 4);
    const g2 = cctx.createRadialGradient(X(-0.17), Z(0.19), 10, X(-0.17), Z(0.19), 0.08 * pxU);
    g2.addColorStop(0, 'rgba(235,190,140,0.12)'); g2.addColorStop(1, 'rgba(235,190,140,0)');
    cctx.fillStyle = g2; cctx.fillRect(0, 0, TW, Z(W / 2) + 4);
  }
  // faint cup rings (water-whitened lacquer, duller)
  for (const [x, z, rad] of [[0.27, 0.12, 0.036], [0.31, 0.15, 0.036], [-0.22, -0.1, 0.041]]) {
    const cx = X(x), cy = Z(z), rp = rad * pxU;
    for (let s = 0; s < 3; s++) {
      const a0 = rnd() * 6.28, a1 = a0 + 3.5 + rnd() * 2.5;
      cctx.strokeStyle = `rgba(240,200,160,${0.015 + rnd() * 0.02})`; cctx.lineWidth = 1.5 + rnd() * 1.5;
      cctx.beginPath(); cctx.arc(cx, cy, rp + s * 0.8, a0, a1); cctx.stroke();
      rctx.strokeStyle = 'rgba(140,140,140,0.35)'; rctx.lineWidth = 3;
      rctx.beginPath(); rctx.arc(cx, cy, rp + s * 0.8, a0, a1); rctx.stroke();
    }
  }
  // scratches: pale fine lines through the finish, mostly along the long axis
  for (let k = 0; k < 140; k++) {
    const x = (rnd() - 0.5) * 0.92, z = (rnd() - 0.5) * (W - 0.06);
    const len = 0.008 + rnd() * rnd() * 0.12, ang = (rnd() - 0.5) * (rnd() < 0.7 ? 0.5 : 3);
    const x0 = X(x), y0 = Z(z), x1 = x0 + Math.cos(ang) * len * pxU, y1 = y0 + Math.sin(ang) * len * pxV;
    const a = 0.03 + rnd() * 0.07;
    cctx.strokeStyle = `rgba(238,190,140,${a})`; cctx.lineWidth = 0.7 + rnd() * 0.8;
    cctx.beginPath(); cctx.moveTo(x0, y0); cctx.quadraticCurveTo((x0 + x1) / 2 + (rnd() - 0.5) * 6, (y0 + y1) / 2 + (rnd() - 0.5) * 6, x1, y1); cctx.stroke();
    rctx.strokeStyle = `rgba(165,165,165,0.5)`; rctx.lineWidth = 1.2;
    rctx.beginPath(); rctx.moveTo(x0, y0); rctx.lineTo(x1, y1); rctx.stroke();
  }
  // small dents (dark specks + normal dimple)
  for (let k = 0; k < 18; k++) {
    const x = X((rnd() - 0.5) * 0.9), y = Z((rnd() - 0.4) * (W - 0.05));
    cctx.fillStyle = `rgba(110,65,35,${0.2 + rnd() * 0.25})`;
    cctx.beginPath(); cctx.ellipse(x, y, 1 + rnd() * 2, 1 + rnd() * 1.5, rnd() * 3, 0, Math.PI * 2); cctx.fill();
    nctx.fillStyle = 'rgb(105,128,235)'; nctx.fillRect(x - 3, y - 1, 2, 2);
    nctx.fillStyle = 'rgb(151,128,235)'; nctx.fillRect(x + 1, y - 1, 2, 2);
  }
  // fingerprint smudges in roughness
  for (let k = 0; k < 26; k++) {
    const x = X((rnd() - 0.5) * 0.85), y = Z((rnd() - 0.15) * (W / 2 + 0.05));
    const gr = rctx.createRadialGradient(x, y, 1, x, y, 10 + rnd() * 14);
    gr.addColorStop(0, 'rgba(175,175,175,0.6)'); gr.addColorStop(1, 'rgba(175,175,175,0)');
    rctx.fillStyle = gr; rctx.fillRect(x - 30, y - 30, 60, 60);
  }

  // ---- edge bands (long edges EB0.., short ends EB1..): d = depth below the top surface
  for (const E of [EB0, EB1]) {
    const yv = (d) => (E + d) * pxV;
    // thin banding line just under the top arris + slightly darker lower arris
    // slightly paler rubbed veneer right on the arris, broken along its length
    for (let x = 0; x < TW; x += 6) {
      const a = 0.03 + 0.07 * Math.max(0, fbm(x * 0.004, E * 9, 2) - 0.35);
      cctx.fillStyle = `rgba(245,200,150,${a})`; cctx.fillRect(x, yv(0.0), 6, 0.004 * pxV);
    }
    cctx.globalCompositeOperation = 'multiply';
    const gr = cctx.createLinearGradient(0, yv(0), 0, yv(T));
    gr.addColorStop(0, 'rgb(255,255,255)'); gr.addColorStop(0.75, 'rgb(252,250,246)'); gr.addColorStop(1, 'rgb(238,232,224)');
    cctx.fillStyle = gr; cctx.fillRect(0, yv(0.004), TW, T * pxV);
    cctx.globalCompositeOperation = 'source-over';
    // dings and pale scuffs
    for (let k = 0; k < 16; k++) {
      const x = rnd() * TW, y = yv(0.006 + rnd() * (T - 0.01));
      cctx.fillStyle = `rgba(110,60,28,${0.15 + rnd() * 0.2})`;
      cctx.beginPath(); cctx.ellipse(x, y, 1.5 + rnd() * 3, 1 + rnd() * 1.5, 0, 0, Math.PI * 2); cctx.fill();
      nctx.fillStyle = 'rgb(128,150,235)'; nctx.beginPath(); nctx.ellipse(x, y - 1, 2.5, 1, 0, 0, Math.PI * 2); nctx.fill();
      nctx.fillStyle = 'rgb(128,106,235)'; nctx.beginPath(); nctx.ellipse(x, y + 1, 2.5, 1, 0, 0, Math.PI * 2); nctx.fill();
    }
    for (let k = 0; k < 14; k++) {
      const x = rnd() * TW, y = yv(T * (0.45 + rnd() * 0.5));
      cctx.strokeStyle = `rgba(235,200,155,${0.14 + rnd() * 0.12})`; cctx.lineWidth = 1.2;
      cctx.beginPath(); cctx.moveTo(x, y); cctx.lineTo(x + 10 + rnd() * 40, y + (rnd() - 0.5) * 4); cctx.stroke();
    }
  }

  const colTex = new THREE.CanvasTexture(colC); colTex.colorSpace = THREE.SRGBColorSpace;
  const rouTex = new THREE.CanvasTexture(rouC), norTex = new THREE.CanvasTexture(norC);
  for (const t of [colTex, rouTex, norTex]) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; }

  const wood = new THREE.MeshPhysicalMaterial({
    name: 'amber_veneer_satin_lacquer',
    map: colTex, roughnessMap: rouTex, roughness: 1.0,
    normalMap: norTex, normalScale: new THREE.Vector2(0.35, 0.35),
    metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.3,
    specularIntensity: 0.6, sheen: 0.15, sheenColor: new THREE.Color(0xffc890), sheenRoughness: 0.5,
  });

  // ------------------------------------------------------------ top slab
  const top = new RoundedBoxGeometry(L, T, W, 3, R_TOP);
  top.translate(0, H - T / 2, 0);
  {
    const p = top.attributes.position, n = top.attributes.normal, uv = top.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let a, b;
      if (ay >= ax && ay >= az) { a = x; b = z + ZOFF; }                           // top / underside
      else if (az >= ax) { a = x + (z < 0 ? 0.37 : 0); b = EB0 + (H - y); }         // long edges: grain along x
      else { a = z + (x < 0 ? 0.0 : 0.52); b = EB1 + (H - y); }                    // short ends: edge band along z
      uv.setXY(i, (a + TU / 2) / TU, 1 - b / TV);
    }
    uv.needsUpdate = true;
  }
  // flipY: canvas row 0 is texture v = 1, so map b metres down from the top row
  colTex.flipY = rouTex.flipY = norTex.flipY = true;
  const topMesh = new THREE.Mesh(top, wood);
  topMesh.name = 'table_top';
  topMesh.castShadow = topMesh.receiveShadow = true;
  group.add(topMesh);

  // ------------------------------------------------------------ cream painted legs
  const pS = 256;
  const pc = mkCanvas(pS, pS * 4), pn = mkCanvas(pS, pS * 4), pr = mkCanvas(pS, pS * 4);
  {
    const c = pc.getContext('2d'), nn = pn.getContext('2d'), rr = pr.getContext('2d');
    const ci = c.createImageData(pS, pS * 4), ni = nn.createImageData(pS, pS * 4), ri = rr.createImageData(pS, pS * 4);
    const hh = new Float32Array(pS * pS * 4);
    for (let y = 0; y < pS * 4; y++) for (let x = 0; x < pS; x++) {
      const i = y * pS + x;
      const orange = vnoise(x * 0.9, y * 0.9) * 0.6 + vnoise(x * 0.25, y * 0.25) * 0.4;  // paint orange-peel
      const tone = fbm(x * 0.02, y * 0.01, 3) - 0.5;
      const dirt = Math.pow(1 - y / (pS * 4), 6);  // canvas top row = leg foot -> grime at the foot
      const ao = Math.pow(clamp((y / (pS * 4) - 0.9) / 0.1, 0, 1), 2);   // occlusion just under the slab
      hh[i] = orange;
      const brush = (vnoise(x * 0.35, y * 0.012) - 0.5) + 0.5 * (vnoise(x * 1.1, y * 0.03) - 0.5);
      hh[i] = orange * 0.6 + brush * 0.8;
      const k = 1 + tone * 0.04 - dirt * 0.12 - ao * 0.18 + brush * 0.025;
      ci.data[i * 4] = clamp(240 * k, 0, 255); ci.data[i * 4 + 1] = clamp(232 * k * (1 - dirt * 0.03), 0, 255); ci.data[i * 4 + 2] = clamp(214 * k * (1 - dirt * 0.07), 0, 255); ci.data[i * 4 + 3] = 255;
      const rv = clamp(0.68 + (orange - 0.5) * 0.08 + brush * 0.05 + dirt * 0.12, 0, 1) * 255;
      ri.data[i * 4] = ri.data[i * 4 + 1] = ri.data[i * 4 + 2] = rv; ri.data[i * 4 + 3] = 255;
    }
    for (let y = 0; y < pS * 4; y++) for (let x = 0; x < pS; x++) {
      const i = y * pS + x;
      const dx = (hh[y * pS + ((x + pS - 1) % pS)] - hh[y * pS + ((x + 1) % pS)]) * 0.35;
      const dy = (hh[((y + pS * 4 - 1) % (pS * 4)) * pS + x] - hh[((y + 1) % (pS * 4)) * pS + x]) * 0.35;
      const len = Math.hypot(dx, dy, 1);
      ni.data[i * 4] = (dx / len * 0.5 + 0.5) * 255; ni.data[i * 4 + 1] = (dy / len * 0.5 + 0.5) * 255; ni.data[i * 4 + 2] = (1 / len * 0.5 + 0.5) * 255; ni.data[i * 4 + 3] = 255;
    }
    c.putImageData(ci, 0, 0); nn.putImageData(ni, 0, 0); rr.putImageData(ri, 0, 0);
    // a few tiny chips / scuffs low on the legs
    for (let k = 0; k < 8; k++) {
      const x = rnd() * pS, y = (0.03 + rnd() * 0.18) * pS * 4;
      c.fillStyle = `rgba(150,130,105,${0.25 + rnd() * 0.25})`;
      c.beginPath(); c.ellipse(x, y, 1 + rnd() * 2.5, 0.8 + rnd() * 1.5, rnd() * 3, 0, Math.PI * 2); c.fill();
    }
  }
  const legCol = new THREE.CanvasTexture(pc); legCol.colorSpace = THREE.SRGBColorSpace;
  const legNor = new THREE.CanvasTexture(pn), legRou = new THREE.CanvasTexture(pr);
  for (const t of [legCol, legNor, legRou]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; }
  const paint = new THREE.MeshPhysicalMaterial({
    name: 'cream_satin_paint', map: legCol, normalMap: legNor, normalScale: new THREE.Vector2(0.25, 0.25),
    roughnessMap: legRou, roughness: 1.0, metalness: 0, specularIntensity: 0.5,
  });

  const REV = 0.004;                 // 3 mm recessed reveal between leg top and underside
  const LEG_H = YB - PAD - REV;
  const legPos = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) legPos.push([sx * (L / 2 - LEG / 2 - 0.0015), sz * (W / 2 - LEG / 2 - 0.0015)]);
  const legGeos = [];
  for (const [lx, lz] of legPos) {
    const g = new RoundedBoxGeometry(LEG, LEG_H, LEG, 3, R_LEG);
    g.translate(lx, PAD + LEG_H / 2, lz);
    // UV: v runs up the leg (metres / 0.4), u around it; foot = v 0
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i));
      const a = ax > az ? p.getZ(i) : p.getX(i);
      uv.setXY(i, (a - lx - lz) / 0.2, (p.getY(i) - PAD) / 0.4 * 0.999);
    }
    legGeos.push(g);
  }
  const legs = new THREE.Mesh(mergeGeometries(legGeos, false), paint);
  legs.name = 'legs'; legs.castShadow = legs.receiveShadow = true;
  group.add(legs);

  // dark seam: a recessed dowel/glue block between leg top and underside (reads as a shadow line)
  const seamMat = new THREE.MeshStandardMaterial({ name: 'seam_shadow', color: 0x1e1712, roughness: 0.95, metalness: 0 });
  const seamGeos = legPos.map(([lx, lz]) => { const g = new THREE.BoxGeometry(LEG - 0.012, REV + 0.0004, LEG - 0.012); g.translate(lx, YB - REV / 2, lz); return g; });
  const seams = new THREE.Mesh(mergeGeometries(seamGeos, false), seamMat);
  seams.name = 'leg_seams';
  group.add(seams);

  // felt glide pads
  const feltMat = new THREE.MeshStandardMaterial({ name: 'felt_pad', color: 0x5e574e, roughness: 1.0, metalness: 0 });
  const padGeos = legPos.map(([lx, lz]) => { const g = new RoundedBoxGeometry(LEG - 0.008, PAD, LEG - 0.008, 1, 0.0008); g.translate(lx, PAD / 2, lz); return g; });
  const pads = new THREE.Mesh(mergeGeometries(padGeos, false), feltMat);
  pads.name = 'felt_pads'; pads.castShadow = true;
  group.add(pads);

  // ------------------------------------------------------------ matte paper sticker near the front-left
  // (a small blue-grey square label stuck on the top, as in photos 015/016; flat, matte,
  // printed abstract pattern only, one corner peeling up slightly)
  {
    const S = 256, sc = mkCanvas(S, S), c = sc.getContext('2d');
    const S2 = S;
    c.fillStyle = '#c9ccd0'; c.fillRect(0, 0, S, S2);                 // light silvery border
    c.fillStyle = '#7f8790'; c.fillRect(16, 16, S - 32, S2 - 32);     // grey-blue field
    const lg = c.createLinearGradient(0, 0, S, S2);
    lg.addColorStop(0, 'rgba(255,255,255,0.18)'); lg.addColorStop(0.5, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(20,30,50,0.15)');
    c.fillStyle = lg; c.fillRect(16, 16, S - 32, S2 - 32);
    c.fillStyle = '#a7b2bf'; c.fillRect(30, 30, S * 0.45, 26);
    c.fillStyle = '#5f6d7e';
    for (let k = 0; k < 6; k++) c.fillRect(30, 76 + k * 22, (S - 60) * (0.5 + 0.5 * hash(k, 3)), 8);
    c.strokeStyle = '#97a3b1'; c.lineWidth = 3; c.strokeRect(S - 92, S2 - 92, 60, 60);
    // paper fibre noise + rubbed print
    const id = c.getImageData(0, 0, S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, n = (hash(x, y + 999) - 0.5) * 14 + (fbm(x * 0.05, y * 0.05, 3) - 0.5) * 30;
      const wear = Math.max(0, fbm(x * 0.03 + 5, y * 0.03, 3) - 0.6) * 90;
      for (let ch = 0; ch < 3; ch++) id.data[i + ch] = clamp(id.data[i + ch] + n + wear, 0, 255);
    }
    c.putImageData(id, 0, 0);
    // dirt collected at the edges
    c.strokeStyle = 'rgba(70,60,50,0.35)'; c.lineWidth = 4; c.strokeRect(2, 2, S - 4, S - 4);
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.MeshPhysicalMaterial({ name: 'sticker_foil', map: st, roughness: 0.38, metalness: 0.15, clearcoat: 0.4, clearcoatRoughness: 0.25, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    const SZ = 0.05, sg = new THREE.PlaneGeometry(SZ * 1.4, SZ, 8, 6);
    sg.rotateX(-Math.PI / 2);
    const pp = sg.attributes.position;
    for (let k = 0; k < pp.count; k++) {
      // corner at (+x,+z) lifts: distance past a diagonal fold line
      const t = (pp.getX(k) / 1.4 + pp.getZ(k)) / SZ - 0.75;
      if (t > 0) pp.setY(k, t * t * 0.004);
    }
    sg.computeVertexNormals();
    sg.rotateY(0.12);
    const sticker = new THREE.Mesh(sg, sm);
    sticker.position.set(-0.17, H + 0.0003, 0.19);
    sticker.name = 'sticker'; sticker.receiveShadow = true; sticker.castShadow = true;
    group.add(sticker);
  }

  // ------------------------------------------------------------ underside: unfinished hardboard skin
  {
    const S = 512, uc = mkCanvas(S, S), c = uc.getContext('2d');
    const id = c.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const n = (hash(x, y + 77) - 0.5) * 18 + (fbm(x * 0.02, y * 0.02, 3) - 0.5) * 26 + (vnoise(x * 0.5, y * 0.05) - 0.5) * 10;
      id.data[i] = clamp(150 + n, 0, 255); id.data[i + 1] = clamp(112 + n * 0.85, 0, 255); id.data[i + 2] = clamp(78 + n * 0.7, 0, 255); id.data[i + 3] = 255;
    }
    c.putImageData(id, 0, 0);
    const ut = new THREE.CanvasTexture(uc); ut.colorSpace = THREE.SRGBColorSpace;
    const um = new THREE.MeshStandardMaterial({ name: 'underside_hardboard', map: ut, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
    const ug = new THREE.PlaneGeometry(L - 0.012, W - 0.012);
    ug.rotateX(Math.PI / 2);
    const under = new THREE.Mesh(ug, um);
    under.position.set(0, YB - 0.0006, 0);
    under.name = 'underside'; under.receiveShadow = true;
    group.add(under);
    // screw heads fixing each leg's hidden plate (4 per corner, just outside the leg)
    const steel = new THREE.MeshStandardMaterial({ name: 'screw_zinc', color: 0x9a9a96, roughness: 0.45, metalness: 0.9 });
    const sgeo = [];
    for (const [lx, lz] of legPos) for (const [ox, oz] of [[-1, 0], [0, -1]]) {
      const g = new THREE.CylinderGeometry(0.0038, 0.0038, 0.0012, 10);
      g.translate(lx - Math.sign(lx) * (LEG / 2 + 0.008) * (ox ? 1 : 0), YB - 0.0012, lz - Math.sign(lz) * (LEG / 2 + 0.008) * (oz ? 1 : 0));
      sgeo.push(g);
    }
    const screws = new THREE.Mesh(mergeGeometries(sgeo, false), steel);
    screws.name = 'screws';
    group.add(screws);
  }

  return group;
}
