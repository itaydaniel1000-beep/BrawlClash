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
  const R_TOP = 0.0028, R_LEG = 0.0045;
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
  // Glued solid-pine / knotty light-oak panel: 5 strips of uneven width across the top,
  // each flat- or rift-sawn (cathedral arches or straight lines), with readable latewood,
  // open pore flecks, small dark knots with swirled grain, and fine glue seams.
  // u along the grain (table length), v across. Rows v 0..W+0.02 = top face,
  // EB0.. = long-edge band, EB1.. = short-end band.
  const TU = 1.04, TV = 0.82;
  const TW = 2048, TH = 1616;
  const pxU = TW / TU, pxV = TH / TV;
  const ZOFF = W / 2 + 0.01;
  const EB0 = W + 0.03, EB1 = EB0 + T + 0.01;
  const colC = mkCanvas(TW, TH), rouC = mkCanvas(TW, TH), norC = mkCanvas(TW, TH);
  const cctx = colC.getContext('2d'), rctx = rouC.getContext('2d'), nctx = norC.getContext('2d');
  const cimg = cctx.createImageData(TW, TH), rimg = rctx.createImageData(TW, TH), nimg = nctx.createImageData(TW, TH);
  const hgt = new Float32Array(TW * TH);

  // neutral daylight albedo: honey knotty pine / light oak
  const early = [214, 165, 112];   // pale early-wood
  const mid = [198, 142, 88];      // #C9955F
  const lateC = [150, 92, 48];    // latewood lines

  // strips across the top face (v in metres from the back edge of the texture's top region)
  const strips = [];
  {
    const widths = [0.115, 0.15, 0.125, 0.14, 0.135];
    let v0 = 0;
    const kinds = ['flat', 'rift', 'flat', 'flat', 'rift'];
    const tones = [0.02, -0.035, 0.045, -0.01, 0.025];
    const hues = [0.0, 0.02, -0.015, 0.01, -0.02];
    for (let s = 0; s < widths.length; s++) {
      strips.push({ v0, v1: v0 + widths[s], kind: kinds[s], tone: tones[s], hue: hues[s],
        vc: v0 + widths[s] * (0.35 + 0.3 * hash(s, 3)), d0: 0.012 + 0.02 * hash(s, 5),
        slope: (hash(s, 7) - 0.5) * 0.09, uc: 0.2 + 0.6 * hash(s, 9), spacing: 0.0042 + 0.0022 * hash(s, 11) });
      v0 += widths[s];
    }
  }
  const knots = [
    [-0.31, 0.075, 0.0065], [-0.10, 0.09, 0.0050], [0.17, 0.065, 0.0072], [0.39, 0.085, 0.0045],
    [-0.40, -0.19, 0.0055], [0.04, -0.205, 0.0040], [0.29, -0.12, 0.0060],
  ].map(([x, z, r]) => ({ u: x + TU / 2, v: z + ZOFF, r: r * 1.35 }));

  function woodAt(u, v, mode) {
    // mode 0: top face; 1: long-edge band (straight grain); 2: short ends (straight, darker)
    let st, ring, kn = 0, knotDark = 0;
    if (mode === 0) {
      const vv = clamp(v - 0.01, 0, W - 1e-6);
      st = strips[0];
      for (const s of strips) if (vv >= s.v0 && vv < s.v1) st = s;
      for (const k of knots) {
        const dx = (u - k.u), dy = (v - k.v);
        const d2 = (dx * dx * 0.35 + dy * dy) / (k.r * k.r);
        kn += 2.2 * k.r * Math.exp(-d2 * 0.12);
        const dd = Math.sqrt(dx * dx + dy * dy) / k.r;
        knotDark = Math.max(knotDark, dd < 1 ? 1 - 0.25 * dd * dd : Math.exp(-(dd - 1) * 1.1) * 0.6);
      }
      const wob = 0.003 * (fbm(u * 2.2 + st.v0 * 40, v * 6, 3) - 0.5) + 0.0008 * Math.sin(u * 9 + st.v0 * 50);
      if (st.kind === 'flat') {
        const du = u - st.uc;
        const d = st.d0 + st.slope * du + 0.006 * (fbm(u * 0.8 + st.v0 * 13, 1.3, 2) - 0.5);
        const dv = (v - st.vc) + wob;
        ring = Math.sqrt(dv * dv + d * d) - kn;
      } else {
        ring = (v + wob * 1.5) * 0.85 - kn * 0.8;
      }
      ring /= st.spacing;
    } else {
      st = { tone: mode === 2 ? -0.05 : -0.015, hue: 0.01, v0: 0.3 };
      const wob = 0.0025 * (fbm(u * 2.5 + mode * 7, v * 9, 3) - 0.5);
      ring = (v * 0.8 + wob + 0.004 * fbm(u * 0.7 + mode, v * 30, 2)) / (0.0042 + 0.0015 * Math.sin(v * 900 + u * 2));
    }
    ring += 0.35 * fbm(u * 1.5, ring * 0.05, 2);
    const band = ring - Math.floor(ring);
    // sharp-ish latewood line, softer early->late transition
    const lw = Math.pow(clamp((band - 0.55) / 0.45, 0, 1), 1.7) + 0.6 * Math.exp(-Math.pow((band - 0.97) / 0.03, 2));
    const latewood = clamp(lw, 0, 1);
    // pores: short dark dashes along the grain, denser in latewood
    const pore = Math.max(0, vnoise(u * 260, v * 2600) - (0.86 - latewood * 0.12)) * 6;
    const fibre = vnoise(u * 50, v * 2200) - 0.5;
    const broad = fbm(u * 1.1 + 9 + st.v0 * 21, v * 3.0, 3) - 0.5;   // yellow-beige paler zones
    const streak = fbm(u * 0.3 + st.v0 * 5, v * 70, 3) - 0.5;
    let t = 0.5 + broad * 0.5 + streak * 0.35 + st.tone * 3;
    t = clamp(t, 0, 1);
    let r = mid[0] + (early[0] - mid[0]) * (t * 2 - 1), g = mid[1] + (early[1] - mid[1]) * (t * 2 - 1), b = mid[2] + (early[2] - mid[2]) * (t * 2 - 1);
    const lwAmt = (mode === 0 ? 0.6 : 0.38) * latewood;
    r += (lateC[0] - r) * lwAmt; g += (lateC[1] - g) * lwAmt; b += (lateC[2] - b) * lwAmt;
    const f = 1 + fibre * 0.03 - pore * 0.22;
    r *= f; g *= f * (1 - st.hue); b *= f * (1 - st.hue * 2.5);
    if (knotDark > 0) {
      const kd = knotDark;
      const kc = [90, 53, 32];
      const a = Math.min(1, kd * 1.05);
      r += (kc[0] - r) * a; g += (kc[1] - g) * a; b += (kc[2] - b) * a;
    }
    const h = -latewood * 0.35 + fibre * 0.4 - pore * 0.8 - (knotDark > 0.7 ? 0.2 : 0);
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
      let ro = 0.42 + (big - 0.5) * 0.14 + smudge * 0.16 + lw * 0.03;
      ro = clamp(ro, 0.3, 0.62);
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

  // glue seams between strips: a fine dark line + a groove in the normal map
  for (const s of strips.slice(1)) {
    const y = (s.v0 + 0.01) * pxV;
    cctx.strokeStyle = 'rgba(95,58,30,0.55)'; cctx.lineWidth = 1.1;
    cctx.beginPath();
    for (let x = 0; x <= TW; x += 32) cctx.lineTo(x, y + (vnoise(x * 0.01, s.v0 * 99) - 0.5) * 0.8);
    cctx.stroke();
    nctx.fillStyle = 'rgb(128,105,240)'; nctx.fillRect(0, y - 1.5, TW, 1.2);
    nctx.fillStyle = 'rgb(128,151,240)'; nctx.fillRect(0, y + 0.4, TW, 1.2);
    rctx.fillStyle = 'rgba(160,160,160,0.6)'; rctx.fillRect(0, y - 1, TW, 2);
  }
  // knots: cracked dark centre ring + slightly glossier resin
  for (const k of knots) {
    const x = k.u * pxU, y = k.v * pxV, rr = k.r * pxU;
    cctx.strokeStyle = 'rgba(55,30,16,0.6)'; cctx.lineWidth = 1.4;
    cctx.beginPath(); cctx.ellipse(x, y, rr * 0.95, rr * 0.85, 0.1, 0, Math.PI * 2); cctx.stroke();
    cctx.fillStyle = 'rgba(60,34,18,0.35)';
    cctx.beginPath(); cctx.ellipse(x, y, rr * 0.45, rr * 0.4, 0, 0, Math.PI * 2); cctx.fill();
    const gr = rctx.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, 'rgba(80,80,80,0.6)'); gr.addColorStop(1, 'rgba(80,80,80,0)');
    rctx.fillStyle = gr; rctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }

  // ---- wear on the top face
  // paler, sun-faded / rubbed patches where hands and cups go (and their slightly polished sheen)
  for (const [x, z, rad, a] of [[-0.14, 0.07, 0.24, 0.16], [0.22, -0.04, 0.2, 0.12], [-0.34, 0.2, 0.12, 0.12], [0.36, 0.2, 0.1, 0.08]]) {
    cctx.globalCompositeOperation = 'soft-light';
    let gr = cctx.createRadialGradient(X(x), Z(z), 5, X(x), Z(z), rad * pxU);
    gr.addColorStop(0, `rgba(255,240,215,${a * 1.6})`); gr.addColorStop(1, 'rgba(255,240,215,0)');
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
    gr.addColorStop(0, 'rgba(95,55,28,0.05)'); gr.addColorStop(1, 'rgba(95,55,28,0)');
    cctx.fillStyle = gr; cctx.fillRect(x - 80, y - 80, 160, 160);
  }
  // faint cup rings (water-whitened lacquer, duller)
  for (const [x, z, rad] of [[0.27, 0.12, 0.036], [0.31, 0.15, 0.036], [-0.22, -0.1, 0.041]]) {
    const cx = X(x), cy = Z(z), rp = rad * pxU;
    for (let s = 0; s < 3; s++) {
      const a0 = rnd() * 6.28, a1 = a0 + 3.5 + rnd() * 2.5;
      cctx.strokeStyle = `rgba(240,220,190,${0.05 + rnd() * 0.05})`; cctx.lineWidth = 1.5 + rnd() * 1.5;
      cctx.beginPath(); cctx.arc(cx, cy, rp + s * 0.8, a0, a1); cctx.stroke();
      rctx.strokeStyle = 'rgba(170,170,170,0.7)'; rctx.lineWidth = 4;
      rctx.beginPath(); rctx.arc(cx, cy, rp + s * 0.8, a0, a1); rctx.stroke();
    }
  }
  // scratches: pale fine lines through the finish, mostly along the long axis
  for (let k = 0; k < 140; k++) {
    const x = (rnd() - 0.5) * 0.92, z = (rnd() - 0.5) * (W - 0.06);
    const len = 0.008 + rnd() * rnd() * 0.12, ang = (rnd() - 0.5) * (rnd() < 0.7 ? 0.5 : 3);
    const x0 = X(x), y0 = Z(z), x1 = x0 + Math.cos(ang) * len * pxU, y1 = y0 + Math.sin(ang) * len * pxV;
    const a = 0.08 + rnd() * 0.16;
    cctx.strokeStyle = `rgba(238,205,160,${a})`; cctx.lineWidth = 0.7 + rnd() * 0.8;
    cctx.beginPath(); cctx.moveTo(x0, y0); cctx.quadraticCurveTo((x0 + x1) / 2 + (rnd() - 0.5) * 6, (y0 + y1) / 2 + (rnd() - 0.5) * 6, x1, y1); cctx.stroke();
    rctx.strokeStyle = `rgba(175,175,175,0.8)`; rctx.lineWidth = 1.4;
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
    cctx.fillStyle = 'rgba(80,46,22,0.5)'; cctx.fillRect(0, yv(0.0032), TW, 1.3);
    cctx.fillStyle = 'rgba(255,235,205,0.25)'; cctx.fillRect(0, yv(0.0014), TW, 1.2);
    nctx.fillStyle = 'rgb(128,108,240)'; nctx.fillRect(0, yv(0.0032) - 1, TW, 1.2);
    cctx.globalCompositeOperation = 'multiply';
    const gr = cctx.createLinearGradient(0, yv(0), 0, yv(T));
    gr.addColorStop(0, 'rgb(250,246,238)'); gr.addColorStop(0.65, 'rgb(246,240,230)'); gr.addColorStop(1, 'rgb(225,214,200)');
    cctx.fillStyle = gr; cctx.fillRect(0, yv(0.004), TW, T * pxV);
    cctx.globalCompositeOperation = 'source-over';
    // dings and pale scuffs
    for (let k = 0; k < 16; k++) {
      const x = rnd() * TW, y = yv(0.006 + rnd() * (T - 0.01));
      cctx.fillStyle = `rgba(96,56,30,${0.25 + rnd() * 0.25})`;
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
    name: 'knotty_pine_satin_lacquer',
    map: colTex, roughnessMap: rouTex, roughness: 1.0,
    normalMap: norTex, normalScale: new THREE.Vector2(0.35, 0.35),
    metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.38,
    specularIntensity: 0.45,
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
      const k = 1 + tone * 0.05 - dirt * 0.14 - ao * 0.16 + (vnoise(x * 0.05, y * 0.4) - 0.5) * 0.025;
      ci.data[i * 4] = clamp(232 * k, 0, 255); ci.data[i * 4 + 1] = clamp(224 * k, 0, 255); ci.data[i * 4 + 2] = clamp(208 * k * 0.99, 0, 255); ci.data[i * 4 + 3] = 255;
      const rv = clamp(0.42 + (orange - 0.5) * 0.08 + dirt * 0.15, 0, 1) * 255;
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
    name: 'cream_satin_paint', map: legCol, normalMap: legNor, normalScale: new THREE.Vector2(0.15, 0.15),
    roughnessMap: legRou, roughness: 1.0, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.4,
  });

  const REV = 0.003;                 // 3 mm recessed reveal between leg top and underside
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
  const seamGeos = legPos.map(([lx, lz]) => { const g = new THREE.BoxGeometry(LEG - 0.008, REV + 0.0004, LEG - 0.008); g.translate(lx, YB - REV / 2, lz); return g; });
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
    c.fillStyle = '#6a7a8e'; c.fillRect(0, 0, S, S);
    c.fillStyle = '#56677c'; c.fillRect(14, 14, S - 28, S - 28);
    c.fillStyle = '#8796a8'; c.fillRect(30, 30, S - 60, 60);
    c.fillStyle = '#3f4f63';
    for (let k = 0; k < 9; k++) c.fillRect(34 + k * 21, 120, 9 + (k % 3) * 3, 90);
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
    const sm = new THREE.MeshStandardMaterial({ name: 'sticker_paper', map: st, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    const SZ = 0.045, sg = new THREE.PlaneGeometry(SZ, SZ, 6, 6);
    sg.rotateX(-Math.PI / 2);
    const pp = sg.attributes.position;
    for (let k = 0; k < pp.count; k++) {
      // corner at (+x,+z) lifts: distance past a diagonal fold line
      const t = (pp.getX(k) + pp.getZ(k)) / SZ - 0.62;
      if (t > 0) pp.setY(k, t * t * 0.006);
    }
    sg.computeVertexNormals();
    sg.rotateY(0.12);
    const sticker = new THREE.Mesh(sg, sm);
    sticker.position.set(-0.17, H + 0.0003, 0.19);
    sticker.name = 'sticker'; sticker.receiveShadow = true; sticker.castShadow = true;
    group.add(sticker);
  }

  return group;
}
