// Low living-room coffee table (slab style). One thick 60 mm veneered board top, 1.00 x 0.64 m,
// faced all round (top and the four edges) in one continuous straight-grained orange-amber
// beech veneer under a clear satin lacquer; the underside is unlacquered raw veneer with the
// leg mounting plates and screws. Four 50 mm square cream-painted legs (roller-painted MDF,
// matte) set flush with the corners, each with a recessed shadow reveal where it meets the
// underside, softened 4 mm arrises, small chamfered feet on felt pads. A small grey-blue
// semi-gloss label near the front, light wear: rubbed front edge, stains, dents, scratches.
// Units: metres. Bottom on y = 0, centred on x/z = 0, front faces +z.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'coffee_table';

  // ------------------------------------------------------------ dimensions
  const L = 1.00, W = 0.64, T = 0.058, H = 0.44;
  const LEG = 0.05, PAD = 0.0025;
  const R_TOP = 0.0042, R_LEG = 0.006;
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
  let sd = 7;
  const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);

  // ------------------------------------------------------------ veneer texture
  // u along the grain (table length), v across. Rows v 0..W+0.02 = top face,
  // EB0.. = long-edge band, EB1.. = short-end band (all the same veneer).
  const TU = 1.04, TV = 0.84;
  const TW = 2048, TH = 1654;
  const pxU = TW / TU, pxV = TH / TV;
  const ZOFF = W / 2 + 0.01;
  const EB0 = W + 0.03, EB1 = EB0 + T + 0.012;
  const colC = mkCanvas(TW, TH), rouC = mkCanvas(TW, TH), norC = mkCanvas(TW, TH);
  const cctx = colC.getContext('2d'), rctx = rouC.getContext('2d'), nctx = norC.getContext('2d');
  const cimg = cctx.createImageData(TW, TH), rimg = rctx.createImageData(TW, TH), nimg = nctx.createImageData(TW, TH);
  const hgt = new Float32Array(TW * TH);

  // neutral albedo of the saturated orange-amber (steamed beech, amber lacquer)
  const base = [193, 107, 51];
  const light = [206, 124, 63];
  const dark = [171, 89, 41];

  function veneerAt(u, v, mode) {
    // straight quarter-cut grain, gentle drift; edges use their own offset so lines don't repeat
    const vo = v + mode * 0.137;
    const drift = 0.004 * (fbm(u * 0.9 + mode * 3, vo * 3.0, 3) - 0.5) + 0.0015 * Math.sin(u * 3.1 + vo * 20);
    const spacing = 0.0026 + 0.0018 * fbm(vo * 9.0, 2.7 + mode, 2);
    let ring = (vo + drift) / spacing;
    ring += 0.25 * fbm(u * 2.0, vo * 40, 2);
    const band = ring - Math.floor(ring);
    const late = Math.pow(clamp((band - 0.6) / 0.4, 0, 1), 1.5);               // soft latewood line
    // broad, low-contrast lengthwise streaks (colour variation within the leaf)
    const streak = fbm(u * 0.35 + 11, vo * 18, 3) - 0.5;
    const cloud = fbm(u * 1.6 + 3, vo * 2.2 + 8, 3) - 0.5;
    // beech rays: tiny elongated reddish flecks, short across... aligned with grain
    const fl = vnoise(u * 900, vo * 2600);
    const fleck = Math.max(0, fl - 0.82) * 5.5;
    const fibre = vnoise(u * 60, vo * 3000) - 0.5;
    let t = 0.5 + streak * 0.55 + cloud * 0.35;
    t = clamp(t, 0, 1);
    let r, g, b;
    if (t > 0.5) { const k = (t - 0.5) * 2; r = base[0] + (light[0] - base[0]) * k; g = base[1] + (light[1] - base[1]) * k; b = base[2] + (light[2] - base[2]) * k; }
    else { const k = (0.5 - t) * 2 * 0.6; r = base[0] + (dark[0] - base[0]) * k; g = base[1] + (dark[1] - base[1]) * k; b = base[2] + (dark[2] - base[2]) * k; }
    const la = late * 0.32;
    r += (dark[0] - r) * la; g += (dark[1] - g) * la; b += (dark[2] - b) * la;
    const f = 1 + fibre * 0.025 - fleck * 0.12;
    r *= f; g *= f * (1 - fleck * 0.03); b *= f * (1 - fleck * 0.06);
    if (mode === 0) {
      // hand-oil darkening toward the front long edge, broken up along its length
      const dFront = (W + 0.01) - v;
      if (dFront > -0.002) { const k = 0.06 * Math.exp(-Math.max(0, dFront) / 0.018) * (0.4 + 0.9 * fbm(u * 6, v * 20, 3)); r *= 1 - k; g *= 1 - k * 1.15; b *= 1 - k * 1.3; }
    } else { r *= 1.05; g *= 1.05; b *= 1.04; }   // edge faces see less light: compensate slightly
    const h = -late * 0.25 + fibre * 0.35 - fleck * 0.5;
    return [r, g, b, h];
  }

  for (let py = 0; py < TH; py++) {
    const v = py / pxV;
    const mode = v < EB0 - 0.005 ? 0 : (v < EB1 - 0.006 ? 1 : 2);
    for (let px = 0; px < TW; px++) {
      const u = px / pxU;
      const [r, g, b, h] = veneerAt(u, v, mode);
      const i = (py * TW + px) * 4;
      cimg.data[i] = clamp(r, 0, 255); cimg.data[i + 1] = clamp(g, 0, 255); cimg.data[i + 2] = clamp(b, 0, 255); cimg.data[i + 3] = 255;
      hgt[py * TW + px] = h;
      // satin lacquer: very low-frequency gloss variation, faint wipe marks
      const big = fbm(u * 0.9 + 40, v * 1.2 + 7, 3);
      const wipe = Math.pow(Math.max(0, fbm(u * 3 + 11, v * 9 + 2, 3) - 0.55) / 0.45, 1.3);
      let ro = 0.30 + (big - 0.5) * 0.12 + wipe * 0.12;
      ro = clamp(ro, 0.22, 0.5);
      const rv = Math.round(ro * 255);
      rimg.data[i] = rv; rimg.data[i + 1] = rv; rimg.data[i + 2] = rv; rimg.data[i + 3] = 255;
    }
  }
  for (let py = 0; py < TH; py++) {
    for (let px = 0; px < TW; px++) {
      const hl = hgt[py * TW + ((px - 1 + TW) % TW)], hr = hgt[py * TW + ((px + 1) % TW)];
      const hu = hgt[Math.max(0, py - 1) * TW + px], hd = hgt[Math.min(TH - 1, py + 1) * TW + px];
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

  const X = (x) => (x + TU / 2) * pxU, Z = (z) => (z + ZOFF) * pxV;
  const topClip = () => { cctx.save(); cctx.beginPath(); cctx.rect(0, 0, TW, Z(W / 2) + 2); cctx.clip(); };

  // ---- wear on the top face
  topClip();
  // slightly paler rubbed/sun-faded areas where hands and objects move
  cctx.globalCompositeOperation = 'soft-light';
  for (const [x, z, rad, a] of [[-0.12, 0.08, 0.26, 0.12], [0.24, -0.02, 0.2, 0.09], [-0.36, -0.16, 0.14, 0.07]]) {
    const gr = cctx.createRadialGradient(X(x), Z(z), 5, X(x), Z(z), rad * pxU);
    gr.addColorStop(0, `rgba(255,236,205,${a * 1.6})`); gr.addColorStop(1, 'rgba(255,236,205,0)');
    cctx.fillStyle = gr; cctx.fillRect(0, 0, TW, TH);
  }
  cctx.globalCompositeOperation = 'source-over';
  // a few soft darker stains (spilled drink, dried)
  for (const [x, z, rx, ry, a] of [[0.30, 0.13, 0.03, 0.022, 0.10], [-0.05, -0.18, 0.022, 0.016, 0.08], [0.41, -0.22, 0.015, 0.012, 0.09]]) {
    cctx.save(); cctx.translate(X(x), Z(z)); cctx.scale(1, ry / rx);
    const gr = cctx.createRadialGradient(0, 0, rx * pxU * 0.2, 0, 0, rx * pxU);
    gr.addColorStop(0, `rgba(120,55,22,${a * 0.6})`); gr.addColorStop(0.85, `rgba(110,50,20,${a})`); gr.addColorStop(1, 'rgba(110,50,20,0)');
    cctx.fillStyle = gr; cctx.beginPath(); cctx.arc(0, 0, rx * pxU, 0, Math.PI * 2); cctx.fill(); cctx.restore();
  }
  // scattered tiny dark marks (dirt specks, pen dots)
  for (let k = 0; k < 40; k++) {
    const x = X((rnd() - 0.5) * 0.95), y = Z((rnd() - 0.5) * (W - 0.03));
    cctx.fillStyle = `rgba(80,40,18,${0.15 + rnd() * 0.3})`;
    cctx.beginPath(); cctx.ellipse(x, y, 0.8 + rnd() * 1.6, 0.6 + rnd() * 1.2, rnd() * 3, 0, Math.PI * 2); cctx.fill();
  }
  // fine pale scratches through the lacquer, mostly along the long axis
  for (let k = 0; k < 160; k++) {
    const x = (rnd() - 0.5) * 0.94, z = (rnd() - 0.5) * (W - 0.05);
    const len = 0.006 + rnd() * rnd() * 0.11, ang = (rnd() - 0.5) * (rnd() < 0.7 ? 0.5 : 3);
    const x0 = X(x), y0 = Z(z), x1 = x0 + Math.cos(ang) * len * pxU, y1 = y0 + Math.sin(ang) * len * pxV;
    cctx.strokeStyle = `rgba(240,190,140,${0.06 + rnd() * 0.12})`; cctx.lineWidth = 0.6 + rnd() * 0.7;
    cctx.beginPath(); cctx.moveTo(x0, y0); cctx.quadraticCurveTo((x0 + x1) / 2 + (rnd() - 0.5) * 6, (y0 + y1) / 2 + (rnd() - 0.5) * 6, x1, y1); cctx.stroke();
    rctx.strokeStyle = `rgba(150,150,150,0.8)`; rctx.lineWidth = 1.3;
    rctx.beginPath(); rctx.moveTo(x0, y0); rctx.lineTo(x1, y1); rctx.stroke();
  }
  cctx.restore();
  // dull handling area around the label + fingerprints + a dried cup ring (roughness only)
  {
    const gx = X(-0.17), gy = Z(0.19);
    const gr = rctx.createRadialGradient(gx, gy, 10, gx, gy, 0.09 * pxU);
    gr.addColorStop(0, 'rgba(140,140,140,0.75)'); gr.addColorStop(1, 'rgba(140,140,140,0)');
    rctx.fillStyle = gr; rctx.fillRect(gx - 200, gy - 200, 400, 400);
    for (let k = 0; k < 30; k++) {
      const x = X((rnd() - 0.5) * 0.9), y = Z((rnd() - 0.1) * (W / 2));
      const g2 = rctx.createRadialGradient(x, y, 1, x, y, 9 + rnd() * 12);
      g2.addColorStop(0, 'rgba(140,140,140,0.55)'); g2.addColorStop(1, 'rgba(140,140,140,0)');
      rctx.fillStyle = g2; rctx.fillRect(x - 25, y - 25, 50, 50);
    }
    rctx.strokeStyle = 'rgba(130,130,130,0.7)'; rctx.lineWidth = 4;
    rctx.beginPath(); rctx.arc(X(0.27), Z(0.10), 0.037 * pxU, 0.4, 5.2); rctx.stroke();
  }
  // small dents (dimples in the normal map + slight darkening)
  for (let k = 0; k < 14; k++) {
    const x = X((rnd() - 0.5) * 0.9), y = Z(rnd() < 0.6 ? W / 2 - 0.01 - rnd() * 0.08 : (rnd() - 0.5) * (W - 0.05));
    cctx.fillStyle = `rgba(110,52,22,${0.15 + rnd() * 0.15})`;
    cctx.beginPath(); cctx.ellipse(x, y, 1.5 + rnd() * 2, 1.2 + rnd() * 1.5, rnd() * 3, 0, Math.PI * 2); cctx.fill();
    nctx.fillStyle = 'rgb(100,128,230)'; nctx.fillRect(x - 3.5, y - 1.5, 3, 3);
    nctx.fillStyle = 'rgb(156,128,230)'; nctx.fillRect(x + 0.5, y - 1.5, 3, 3);
  }

  // ---- edge bands: d = depth below the top surface
  for (const E of [EB0, EB1]) {
    const yv = (d) => (E + d) * pxV;
    // very slightly lighter, rubbed arris on the top edge (veneer worn through the lacquer)
    const gr = cctx.createLinearGradient(0, yv(0), 0, yv(0.006));
    gr.addColorStop(0, 'rgba(232,160,100,0.12)'); gr.addColorStop(1, 'rgba(232,160,100,0)');
    cctx.fillStyle = gr; cctx.fillRect(0, yv(0), TW, 0.006 * pxV);
    for (let k = 0; k < 30; k++) {
      const x = rnd() * TW;
      cctx.fillStyle = `rgba(236,170,110,${0.05 + rnd() * 0.12})`;
      cctx.fillRect(x, yv(0.0005), 6 + rnd() * 40, 1 + rnd() * 1.5);
    }
    // grime gathering toward the lower arris
    const g2 = cctx.createLinearGradient(0, yv(T * 0.6), 0, yv(T));
    g2.addColorStop(0, 'rgba(90,45,20,0)'); g2.addColorStop(1, 'rgba(90,45,20,0.12)');
    cctx.fillStyle = g2; cctx.fillRect(0, yv(T * 0.6), TW, T * 0.4 * pxV);
    // dings
    for (let k = 0; k < 12; k++) {
      const x = rnd() * TW, y = yv(0.004 + rnd() * (T - 0.008));
      cctx.fillStyle = `rgba(105,50,22,${0.2 + rnd() * 0.25})`;
      cctx.beginPath(); cctx.ellipse(x, y, 1.2 + rnd() * 2.5, 0.8 + rnd() * 1.2, 0, 0, Math.PI * 2); cctx.fill();
      nctx.fillStyle = 'rgb(128,150,232)'; nctx.beginPath(); nctx.ellipse(x, y - 1, 2.5, 1, 0, 0, Math.PI * 2); nctx.fill();
      nctx.fillStyle = 'rgb(128,106,232)'; nctx.beginPath(); nctx.ellipse(x, y + 1, 2.5, 1, 0, 0, Math.PI * 2); nctx.fill();
    }
    // edge lacquer slightly duller than the face
    rctx.fillStyle = 'rgba(120,120,120,0.35)'; rctx.fillRect(0, yv(0), TW, T * pxV);
  }

  const colTex = new THREE.CanvasTexture(colC); colTex.colorSpace = THREE.SRGBColorSpace;
  const rouTex = new THREE.CanvasTexture(rouC), norTex = new THREE.CanvasTexture(norC);
  for (const t of [colTex, rouTex, norTex]) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.flipY = true; }

  const wood = new THREE.MeshPhysicalMaterial({
    name: 'beech_veneer_satin_lacquer',
    map: colTex, roughnessMap: rouTex, roughness: 1.0,
    normalMap: norTex, normalScale: new THREE.Vector2(0.25, 0.25),
    metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.28,
    specularIntensity: 0.6, specularColor: new THREE.Color(0xfff2e6),
    sheen: 0.12, sheenColor: new THREE.Color(0xffc090), sheenRoughness: 0.6,
  });

  // ------------------------------------------------------------ top slab
  const top = new RoundedBoxGeometry(L, T, W, 4, R_TOP);
  top.translate(0, H - T / 2, 0);
  {
    const p = top.attributes.position, n = top.attributes.normal, uv = top.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let a, b;
      if (ay >= ax && ay >= az) { a = x; b = z + ZOFF; }
      else if (az >= ax) { a = x + (z < 0 ? 0.37 : 0); b = EB0 + (H - y); }
      else { a = z + (x < 0 ? 0.0 : 0.52); b = EB1 + (H - y); }
      uv.setXY(i, (a + TU / 2) / TU, 1 - b / TV);
    }
    uv.needsUpdate = true;
  }
  const topMesh = new THREE.Mesh(top, wood);
  topMesh.name = 'table_top';
  topMesh.castShadow = topMesh.receiveShadow = true;
  group.add(topMesh);

  // ------------------------------------------------------------ unlacquered underside panel
  {
    const S = 1024, uc = mkCanvas(S, Math.round(S * W / L)), c = uc.getContext('2d');
    const UH = uc.height;
    const id = c.createImageData(S, UH);
    for (let y = 0; y < UH; y++) for (let x = 0; x < S; x++) {
      const u = x / S * L, v = y / UH * W;
      const g = (v + 0.003 * (fbm(u * 1.5, v * 4, 2) - 0.5)) / 0.004;
      const late = Math.pow(clamp(((g - Math.floor(g)) - 0.6) / 0.4, 0, 1), 1.5);
      const t = fbm(u * 0.5, v * 15, 3) - 0.5;
      const k = 1 + t * 0.1 - late * 0.07 + (hash(x, y) - 0.5) * 0.04;
      const i = (y * S + x) * 4;
      id.data[i] = clamp(196 * k, 0, 255); id.data[i + 1] = clamp(138 * k, 0, 255); id.data[i + 2] = clamp(88 * k, 0, 255); id.data[i + 3] = 255;
    }
    c.putImageData(id, 0, 0);
    // dust + darker band near the edges, pencil marks, mounting-plate dirt rings
    const UX = (x) => (x + L / 2) / L * S, UZ = (z) => (z + W / 2) / W * UH;
    c.strokeStyle = 'rgba(90,70,55,0.5)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(UX(-0.1), UZ(0.05)); c.lineTo(UX(0.05), UZ(0.04)); c.stroke();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = UX(sx * (L / 2 - LEG / 2)), cy = UZ(sz * (W / 2 - LEG / 2));
      const gr = c.createRadialGradient(cx, cy, 10, cx, cy, 70);
      gr.addColorStop(0, 'rgba(60,40,25,0.35)'); gr.addColorStop(1, 'rgba(60,40,25,0)');
      c.fillStyle = gr; c.fillRect(cx - 80, cy - 80, 160, 160);
    }
    const ut = new THREE.CanvasTexture(uc); ut.colorSpace = THREE.SRGBColorSpace;
    const um = new THREE.MeshStandardMaterial({ name: 'raw_veneer_underside', map: ut, roughness: 0.85, metalness: 0 });
    const ug = new THREE.PlaneGeometry(L - 2 * R_TOP - 0.001, W - 2 * R_TOP - 0.001);
    ug.rotateX(Math.PI / 2);
    const under = new THREE.Mesh(ug, um);
    under.position.y = YB - 0.0004;
    under.name = 'underside'; under.receiveShadow = true;
    group.add(under);
  }

  // ------------------------------------------------------------ cream painted legs (matte, rolled)
  const pS = 256, pH = pS * 4;
  const pc = mkCanvas(pS, pH), pn = mkCanvas(pS, pH), pr = mkCanvas(pS, pH);
  {
    const c = pc.getContext('2d'), nn = pn.getContext('2d'), rr = pr.getContext('2d');
    const ci = c.createImageData(pS, pH), ni = nn.createImageData(pS, pH), ri = rr.createImageData(pS, pH);
    const hh = new Float32Array(pS * pH);
    for (let y = 0; y < pH; y++) for (let x = 0; x < pS; x++) {
      const i = y * pS + x;
      const orange = vnoise(x * 0.8, y * 0.8) * 0.6 + vnoise(x * 0.22, y * 0.22) * 0.4;   // roller stipple
      const brush = vnoise(x * 0.6, y * 0.02) - 0.5;                                       // faint vertical strokes
      const tone = fbm(x * 0.02, y * 0.008, 3) - 0.5;
      const yy = y / pH;                                    // 0 = foot
      const dirt = Math.pow(clamp(1 - yy / 0.12, 0, 1), 2) * (0.7 + 0.3 * vnoise(x * 0.1, y * 0.1));
      const ao = Math.pow(clamp((yy - 0.93) / 0.07, 0, 1), 2);
      hh[i] = orange * 0.8 + brush * 0.6;
      const k = 1 + tone * 0.04 + brush * 0.02 - dirt * 0.12 - ao * 0.18;
      ci.data[i * 4] = clamp(242 * k, 0, 255); ci.data[i * 4 + 1] = clamp(234 * k * (1 - dirt * 0.02), 0, 255); ci.data[i * 4 + 2] = clamp(216 * k * (1 - dirt * 0.04), 0, 255); ci.data[i * 4 + 3] = 255;
      const rv = clamp(0.62 + (orange - 0.5) * 0.08 + dirt * 0.1, 0, 1) * 255;
      ri.data[i * 4] = ri.data[i * 4 + 1] = ri.data[i * 4 + 2] = rv; ri.data[i * 4 + 3] = 255;
    }
    for (let y = 0; y < pH; y++) for (let x = 0; x < pS; x++) {
      const i = y * pS + x;
      const dx = (hh[y * pS + ((x + pS - 1) % pS)] - hh[y * pS + ((x + 1) % pS)]) * 0.35;
      const dy = (hh[Math.max(0, y - 1) * pS + x] - hh[Math.min(pH - 1, y + 1) * pS + x]) * 0.35;
      const len = Math.hypot(dx, dy, 1);
      ni.data[i * 4] = (dx / len * 0.5 + 0.5) * 255; ni.data[i * 4 + 1] = (dy / len * 0.5 + 0.5) * 255; ni.data[i * 4 + 2] = (1 / len * 0.5 + 0.5) * 255; ni.data[i * 4 + 3] = 255;
    }
    c.putImageData(ci, 0, 0); nn.putImageData(ni, 0, 0); rr.putImageData(ri, 0, 0);
    // scuffs from shoes / vacuum low on the legs
    for (let k = 0; k < 10; k++) {
      const x = rnd() * pS, y = (0.02 + rnd() * 0.2) * pH;
      c.fillStyle = `rgba(120,105,90,${0.2 + rnd() * 0.25})`;
      c.beginPath(); c.ellipse(x, y, 1 + rnd() * 4, 0.6 + rnd() * 1.2, rnd() * 0.4, 0, Math.PI * 2); c.fill();
    }
  }
  const legCol = new THREE.CanvasTexture(pc); legCol.colorSpace = THREE.SRGBColorSpace;
  const legNor = new THREE.CanvasTexture(pn), legRou = new THREE.CanvasTexture(pr);
  for (const t of [legCol, legNor, legRou]) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.flipY = false; }
  const paint = new THREE.MeshStandardMaterial({
    name: 'cream_matte_paint', map: legCol, normalMap: legNor, normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: legRou, roughness: 1.0, metalness: 0,
  });

  const REV = 0.004;                 // recessed reveal between leg top and underside
  const LEG_H = YB - PAD - REV;
  const legPos = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) legPos.push([sx * (L / 2 - LEG / 2 - 0.001), sz * (W / 2 - LEG / 2 - 0.001)]);
  const legGeos = [];
  for (const [lx, lz] of legPos) {
    const g = new RoundedBoxGeometry(LEG, LEG_H, LEG, 4, R_LEG);
    // slight 1.5 mm chamfer-like taper at the very foot
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const yy = p.getY(i) + LEG_H / 2;
      if (yy < 0.004) { const s = 1 - 0.03 * (1 - yy / 0.004); p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); }
    }
    g.translate(lx, PAD + LEG_H / 2, lz);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i));
      const a = ax > az ? p.getZ(i) : p.getX(i);
      uv.setXY(i, (a - lx - lz) / 0.2, (p.getY(i) - PAD) / LEG_H * 0.999);
    }
    legGeos.push(g);
  }
  const legs = new THREE.Mesh(mergeGeometries(legGeos, false), paint);
  legs.name = 'legs'; legs.castShadow = legs.receiveShadow = true;
  group.add(legs);

  // recessed dark joint block (mounting plate) inside the reveal: reads as a shadow line
  const seamMat = new THREE.MeshStandardMaterial({ name: 'joint_shadow', color: 0x241b14, roughness: 0.9, metalness: 0 });
  const seamGeos = legPos.map(([lx, lz]) => { const g = new THREE.BoxGeometry(LEG - 0.012, REV + 0.0006, LEG - 0.012); g.translate(lx, YB - REV / 2, lz); return g; });
  const seams = new THREE.Mesh(mergeGeometries(seamGeos, false), seamMat);
  seams.name = 'leg_joints';
  group.add(seams);

  // zinc mounting plates + screw heads on the underside beside each leg
  {
    const steel = new THREE.MeshStandardMaterial({ name: 'zinc_plate', color: 0x9a9890, roughness: 0.45, metalness: 0.85 });
    const geos = [];
    for (const [lx, lz] of legPos) {
      const ix = -Math.sign(lx), iz = -Math.sign(lz);
      // L-shaped corner plate, 1.5 mm thick, on the inner sides of the leg
      const a = new THREE.BoxGeometry(0.03, 0.0015, 0.012); a.translate(lx + ix * (LEG / 2 + 0.015), YB - 0.0012, lz + iz * (LEG / 2 - 0.006)); geos.push(a);
      const b = new THREE.BoxGeometry(0.012, 0.0015, 0.03); b.translate(lx + ix * (LEG / 2 - 0.006), YB - 0.0012, lz + iz * (LEG / 2 + 0.015)); geos.push(b);
      for (const [dx, dz] of [[LEG / 2 + 0.022, LEG / 2 - 0.006], [LEG / 2 - 0.006, LEG / 2 + 0.022]]) {
        const s = new THREE.CylinderGeometry(0.0035, 0.0035, 0.0018, 10); s.translate(lx + ix * dx, YB - 0.0025, lz + iz * dz); geos.push(s);
      }
    }
    const m = new THREE.Mesh(mergeGeometries(geos, false), steel);
    m.name = 'mounting_hardware';
    group.add(m);
  }

  // felt glide pads
  const feltMat = new THREE.MeshStandardMaterial({ name: 'felt_pad', color: 0x6a6258, roughness: 1.0, metalness: 0 });
  const padGeos = legPos.map(([lx, lz]) => { const g = new RoundedBoxGeometry(LEG - 0.01, PAD, LEG - 0.01, 1, 0.0008); g.translate(lx, PAD / 2, lz); return g; });
  const pads = new THREE.Mesh(mergeGeometries(padGeos, false), feltMat);
  pads.name = 'felt_pads'; pads.castShadow = true;
  group.add(pads);

  // ------------------------------------------------------------ grey-blue semi-gloss label
  {
    const S = 256, sc = mkCanvas(S, S), c = sc.getContext('2d');
    c.fillStyle = '#b9c0c8'; c.fillRect(0, 0, S, S);              // lighter border
    c.fillStyle = '#6c7d90'; c.fillRect(18, 18, S - 36, S - 36);    // grey-blue field
    // abstract printed panel: gradient block + thin rules
    const g = c.createLinearGradient(0, 30, 0, 140); g.addColorStop(0, '#8797a8'); g.addColorStop(1, '#5d6e82');
    c.fillStyle = g; c.fillRect(32, 32, S - 64, 96);
    c.fillStyle = '#4a5a6c'; for (let k = 0; k < 5; k++) c.fillRect(34, 148 + k * 16, 120 + (k * 37) % 60, 5);
    c.fillStyle = '#a9b4c0'; c.beginPath(); c.arc(196, 196, 22, 0, Math.PI * 2); c.fill();
    const id = c.getImageData(0, 0, S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, n = (hash(x, y + 999) - 0.5) * 10;
      const wear = Math.max(0, fbm(x * 0.03 + 5, y * 0.03, 3) - 0.62) * 80;
      for (let ch = 0; ch < 3; ch++) id.data[i + ch] = clamp(id.data[i + ch] + n + wear, 0, 255);
    }
    c.putImageData(id, 0, 0);
    c.strokeStyle = 'rgba(80,70,60,0.35)'; c.lineWidth = 3; c.strokeRect(1.5, 1.5, S - 3, S - 3);
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.MeshPhysicalMaterial({ name: 'label_film', map: st, roughness: 0.32, metalness: 0.15, clearcoat: 0.4, clearcoatRoughness: 0.25, polygonOffset: true, polygonOffsetFactor: -2 });
    const SX = 0.05, SZ = 0.04, sg = new THREE.PlaneGeometry(SX, SZ, 6, 6);
    sg.rotateX(-Math.PI / 2);
    const pp = sg.attributes.position;
    for (let k = 0; k < pp.count; k++) {
      const t = (pp.getX(k) / SX + pp.getZ(k) / SZ) - 0.7;     // one corner barely lifting
      if (t > 0) pp.setY(k, t * t * 0.003);
    }
    sg.computeVertexNormals();
    sg.rotateY(0.1);
    const label = new THREE.Mesh(sg, sm);
    label.position.set(-0.17, H + 0.0003, 0.19);
    label.name = 'label'; label.receiveShadow = true;
    group.add(label);
  }

  return group;
}
