// Low "Provence / country" TV credenza: warm off-white painted MDF body with framed-panel
// doors at both ends, two open AV niches with a drawer below each, corner posts running
// down into flared feet, and a thick honey light-oak top. Units: metres, front faces +z,
// bottom on y = 0, centred on x = 0 / z = 0.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'tv_credenza';

  // ------------------------------------------------------------------ dimensions
  const TOP_L = 2.05, TOP_D = 0.475, TOP_T = 0.04;
  const BODY_H = 0.555;                // floor to underside of top
  const ZB = -0.2375;                   // back plane (flush with top back)
  const ZF = 0.1925;                    // face-frame front plane (2.5 cm under the top's front)
  const FT = 0.02;                     // face-frame thickness
  const XO = 0.975;                    // carcass half length
  const POST = 0.06, STILE = 0.03;
  // bay edges (left to right)
  const xs = [-0.975, -0.915, -0.545, -0.515, -0.015, 0.015, 0.515, 0.545, 0.915, 0.975];
  const Y_BOT0 = 0.075, Y_BOT1 = 0.095, Y_MID0 = 0.28, Y_MID1 = 0.305, Y_TOP0 = 0.525;
  const KD = [[-0.603, 0.435], [0.603, 0.435], [-0.265, 0.1875], [0.265, 0.1875]]; // knob centres (doors, drawers)

  // ------------------------------------------------------------------ helpers
  let seed = 9173;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; };
  const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  function normalFromHeight(hf, w, h, strength) {
    const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const hx = hf[y * w + Math.min(w - 1, x + 1)] - hf[y * w + Math.max(0, x - 1)];
      const hy = hf[Math.min(h - 1, y + 1) * w + x] - hf[Math.max(0, y - 1) * w + x];
      const nx = -hx * strength, ny = hy * strength, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
      d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  }
  const prep = (g) => { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; };
  const rbox = (x0, x1, y0, y1, z0, z1, r = 0.0026) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return prep(g);
  };

  // Rectangular loft: a profile [inset o, height z] swept round a w x h rectangle with
  // mitred corners (doors, drawer fronts, side fields). Points flagged `hard` split normals.
  function loftRect(w, h, prof, back = true) {
    const pos = [], nor = [], hw = w / 2, hh = h / 2;
    // per-point 2D normals (inward, z)
    const pn = prof.map((p, i) => {
      const segN = (a, b) => { const di = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(di, dz) || 1; return [-dz / l, di / l]; };
      const nPrev = i > 0 ? segN(prof[i - 1], p) : null, nNext = i < prof.length - 1 ? segN(p, prof[i + 1]) : null;
      return { prev: nPrev || nNext, next: nNext || nPrev, avg: (() => { const a = nPrev || nNext, b = nNext || nPrev; const s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(s[0], s[1]) || 1; return [s[0] / l, s[1] / l]; })() };
    });
    const ring = (o, z) => [[-hw + o, -hh + o, z], [hw - o, -hh + o, z], [hw - o, hh - o, z], [-hw + o, hh - o, z]];
    const outs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (let i = 0; i < prof.length - 1; i++) {
      const A = ring(prof[i][0], prof[i][1]), B = ring(prof[i + 1][0], prof[i + 1][1]);
      const na = prof[i][2] ? pn[i].next : pn[i].avg, nb = prof[i + 1][2] ? pn[i + 1].prev : pn[i + 1].avg;
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4, o = outs[k];
        const n1 = [-na[0] * o[0], -na[0] * o[1], na[1]], n2 = [-nb[0] * o[0], -nb[0] * o[1], nb[1]];
        const quad = [[A[k], n1], [A[k2], n1], [B[k2], n2], [A[k], n1], [B[k2], n2], [B[k], n2]];
        for (const [p, n] of quad) { pos.push(...p); nor.push(...n); }
      }
    }
    const L = prof[prof.length - 1], C = ring(L[0], L[1]);
    for (const idx of [0, 1, 2, 0, 2, 3]) { pos.push(...C[idx]); nor.push(0, 0, 1); }
    if (back) { const Bk = ring(prof[0][0], prof[0][1]); for (const idx of [0, 2, 1, 0, 3, 2]) { pos.push(...Bk[idx]); nor.push(0, 0, -1); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return prep(g);
  }

  // ------------------------------------------------------------------ paint textures
  // Atlas: top half = front projection (x in [-1,1] -> u, y in [0,0.6] -> v), bottom half = everything else.
  const PW = 2048, PH = 1024;
  const FP = (x, y) => [(x + 1) * 1024, 512 - (y / 0.6) * 512];
  const paintC = canvas(PW, PH), pctx = paintC.getContext('2d');
  {
    const img = pctx.createImageData(PW, PH), d = img.data;
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const m = (fbm(x / 160, y / 160, 3) - 0.5) * 0.05 + (fbm(x / 40, y / 12, 2) - 0.5) * 0.018 + (vnoise(x / 6, y / 6) - 0.5) * 0.012;
      const i = (y * PW + x) * 4;
      d[i] = clamp(240 * (1 + m), 0, 255); d[i + 1] = clamp(231 * (1 + m), 0, 255); d[i + 2] = clamp(210 * (1 + m * 1.15), 0, 255); d[i + 3] = 255;
    }
    pctx.putImageData(img, 0, 0);
    const g = pctx;
    // frieze: faint yellowing + soft shadow line right under the oak overhang
    let [fx0, fy0] = FP(-1, 0.52), [fx1, fy1] = FP(1, 0.485);
    let gr = g.createLinearGradient(0, fy0, 0, fy1); gr.addColorStop(0, 'rgba(120,95,55,0.20)'); gr.addColorStop(0.18, 'rgba(190,160,90,0.10)'); gr.addColorStop(1, 'rgba(200,170,100,0.0)');
    g.fillStyle = gr; g.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
    // grime and shoe scuffs along the feet and skirt (lower 10 cm)
    for (let i = 0; i < 120; i++) {
      const nearFoot = rnd() < 0.45, side = rnd() < 0.5 ? -1 : 1;
      const x = nearFoot ? side * (0.93 + rnd() * 0.05) : (rnd() * 1.84 - 0.92), y = Math.pow(rnd(), 2.4) * 0.10;
      const [px, py] = FP(x, y), len = 3 + rnd() * 18, a = rnd() * 0.5 - 0.25;
      g.strokeStyle = `rgba(${70 + rnd() * 40},${65 + rnd() * 35},${60 + rnd() * 30},${0.03 + rnd() * 0.07})`; g.lineWidth = 0.8 + rnd() * 1.6;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); g.stroke();
    }
    gr = g.createLinearGradient(0, FP(0, 0)[1], 0, FP(0, 0.12)[1]); gr.addColorStop(0, 'rgba(110,100,85,0.16)'); gr.addColorStop(1, 'rgba(110,100,85,0)');
    g.fillStyle = gr; g.fillRect(0, FP(0, 0.12)[1], PW, FP(0, 0)[1] - FP(0, 0.12)[1]);
    // greyish finger-grime halos around the knobs
    for (const [kx, ky] of KD) {
      const [px, py] = FP(kx, ky); const rg = g.createRadialGradient(px, py, 4, px, py, 46);
      rg.addColorStop(0, 'rgba(95,88,78,0.16)'); rg.addColorStop(0.5, 'rgba(105,98,88,0.07)'); rg.addColorStop(1, 'rgba(105,98,88,0)');
      g.fillStyle = rg; g.beginPath(); g.ellipse(px, py, 52, 40, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(90,82,72,${0.03 + rnd() * 0.05})`; g.beginPath(); g.ellipse(px + (rnd() - 0.5) * 60, py + (rnd() - 0.5) * 40, 3 + rnd() * 6, 2 + rnd() * 4, rnd() * 3, 0, 7); g.fill(); }
    }
    // small kid's ballpoint scribble on the left door's upper area (abstract loops, no text)
    {
      const [cx, cy] = FP(-0.80, 0.455); g.strokeStyle = 'rgba(40,45,85,0.55)'; g.lineWidth = 1.1; g.lineCap = 'round';
      g.beginPath(); let px = cx, py = cy; g.moveTo(px, py);
      for (let i = 0; i < 46; i++) { const t = i * 0.55; px = cx + Math.cos(t) * (6 + i * 0.35) + i * 0.6; py = cy + Math.sin(t * 1.3) * (5 + i * 0.12); g.lineTo(px, py); }
      g.stroke(); g.globalAlpha = 0.35; g.beginPath(); g.moveTo(cx + 34, cy - 6); g.quadraticCurveTo(cx + 44, cy + 14, cx + 22, cy + 18); g.stroke(); g.globalAlpha = 1;
    }
    // hairline paint cracks at a couple of rail/stile joints, darker hairlines at joints
    const crack = (x, y, dir, n) => { let [px, py] = FP(x, y); g.strokeStyle = 'rgba(120,110,95,0.45)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(px, py); for (let i = 0; i < n; i++) { px += dir[0] * (2 + rnd() * 2) + (rnd() - 0.5) * 1.5; py += dir[1] * (2 + rnd() * 2) + (rnd() - 0.5) * 1.5; g.lineTo(px, py); } g.stroke(); };
    crack(-0.515, Y_TOP0, [0, 1], 9); crack(0.545, Y_BOT1, [0, -1], 7); crack(0.015, Y_MID1, [1, 0.2], 6);
    g.strokeStyle = 'rgba(150,140,125,0.35)'; g.lineWidth = 0.6;
    for (const x of xs.slice(1, -1)) for (const [ya, yb] of [[Y_TOP0, 0.52], [Y_BOT0, Y_BOT1]]) { const [px, p0] = FP(x, ya), [, p1] = FP(x, yb); g.beginPath(); g.moveTo(px, p0); g.lineTo(px, p1); g.stroke(); }
    for (const x of [-0.515, -0.015, 0.015, 0.515]) { const [px, p0] = FP(x, Y_MID0), [, p1] = FP(x, Y_MID1); g.beginPath(); g.moveTo(px, p0); g.lineTo(px, p1); g.stroke(); }
    // soft contact shadow ring around each cable grommet
    for (const cx of [-0.265, 0.265]) {
      const [px, py] = FP(cx + 0.08, Y_MID1 + 0.034); const rg = g.createRadialGradient(px, py, 16, px, py, 30);
      rg.addColorStop(0, 'rgba(70,62,52,0.35)'); rg.addColorStop(1, 'rgba(70,62,52,0)'); g.fillStyle = rg; g.beginPath(); g.arc(px, py, 30, 0, 7); g.fill();
    }
    // soft occlusion where the recessed door panels meet the cove moulding, and in the shadow reveals
    const pxm = 1024; // px per metre in the front projection (x); y scale = 512/0.6
    const softRect = (x0, x1, y0, y1, w, a) => { // inner dark band of width w (m) fading inward
      for (let k = 0; k < 10; k++) { const e = (k / 10) * w; const [ax, ay] = FP(x0 + e, y1 - e), [bx, by] = FP(x1 - e, y0 + e);
        g.strokeStyle = `rgba(95,84,70,${a * Math.pow(1 - k / 10, 2)})`; g.lineWidth = Math.max(1, w * pxm / 10); g.strokeRect(ax, ay, bx - ax, by - ay); }
    };
    for (const [x0, x1] of [[xs[1], xs[2]], [xs[7], xs[8]]]) softRect(x0 + 0.003 + 0.078, x1 - 0.003 - 0.078, Y_BOT1 + 0.003 + 0.078, Y_TOP0 - 0.003 - 0.078, 0.024, 0.26);
    for (const [x0, x1] of [[xs[1], xs[2]], [xs[7], xs[8]], [xs[3], xs[4]], [xs[5], xs[6]]]) { const top = x1 - x0 > 0.45 ? Y_MID0 : Y_TOP0; softRect(x0 - 0.0035, x1 + 0.0035, Y_BOT1 - 0.0035, top + 0.0035, 0.012, 0.22); }
    // soft shadow band under the oak overhang
    gr = g.createLinearGradient(0, FP(0, BODY_H)[1], 0, FP(0, BODY_H - 0.035)[1]); gr.addColorStop(0, 'rgba(70,58,42,0.28)'); gr.addColorStop(1, 'rgba(70,58,42,0)');
    g.fillStyle = gr; g.fillRect(0, FP(0, BODY_H)[1], PW, FP(0, BODY_H - 0.035)[1] - FP(0, BODY_H)[1]);
    // a few small paint chips on post edges and the skirt (bare MDF showing)
    for (const [cx, cy, r] of [[-0.972, 0.055, 4], [0.917, 0.21, 3], [0.30, 0.032, 3.5], [-0.62, 0.079, 2.5], [0.973, 0.12, 3]]) {
      const [px, py] = FP(cx, cy); g.fillStyle = 'rgba(176,150,112,0.85)'; g.beginPath();
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = r * (0.6 + rnd() * 0.6); g.lineTo(px + Math.cos(a) * rr * 1.3, py + Math.sin(a) * rr * 0.8); } g.fill();
      g.strokeStyle = 'rgba(120,100,75,0.4)'; g.lineWidth = 0.6; g.stroke();
    }
  }
  const paintTex = tex(paintC, true);
  let paintN;
  {
    const w = 1024, h = 512, hf = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) hf[y * w + x] = vnoise(x / 2.2, y / 2.2) * 0.6 + vnoise(x / 5, y / 5) * 0.4;
    paintN = tex(normalFromHeight(hf, w, h, 1.2), false);
  }
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: paintTex, normalMap: paintN, normalScale: new THREE.Vector2(0.1, 0.1), roughness: 0.5, metalness: 0, vertexColors: true, shadowSide: THREE.BackSide });
  const gapMat = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1 });
  const hardboardMat = new THREE.MeshStandardMaterial({ color: 0xeee8dc, roughness: 0.7 });

  // ------------------------------------------------------------------ white carcass pieces
  const white = [];
  // every piece gets a slight individual tint (panels painted / aged a touch differently)
  const add = (g, tint) => {
    const t = tint || [1 + (rnd() - 0.5) * 0.022, 0, 0]; const k = t[0];
    const r = k * (1 + (rnd() - 0.5) * 0.006), gg = k * (1 + (rnd() - 0.5) * 0.006), b = k * (1 - rnd() * 0.012);
    const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) { c[i] = r; c[i + 1] = gg; c[i + 2] = b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); white.push(g); return g;
  };

  // corner posts that run into outward-flaring feet (flare towards the outer side and front/back)
  // S-curve: slight waist ~14 cm up, concave sweep, then a convex roll into a ~9 cm foot at the floor
  const flare = (y) => {
    // bracket/cabriole flare: a slight waist ~20 cm up, then a long concave sweep out to a foot
    // ~1.8x the post width, finishing with a short convex roll and a vertical toe at the floor
    const H = 0.235; if (y >= H) return 0;
    const yt = 0.014, u = clamp((H - y) / (H - yt), 0, 1);
    const sweep = 0.05 * Math.pow(u, 2.4) * (1 - 0.18 * Math.pow(u, 6));
    const waist = -0.0022 * Math.exp(-Math.pow((y - 0.205) / 0.022, 2));
    return (y < yt ? 0.05 * 0.82 : sweep) + waist;
  };
  function legGeo(x0, x1, z0, z1, fx, fz) {
    const ys = [0, 0.0006, 0.0018, 0.0033, 0.005];
    for (let y = 0.008; y < 0.24; y += 0.0065) ys.push(y);
    ys.push(0.25, 0.35, 0.45, BODY_H);
    const R = 0.006, rc = 0.0042, seg = 3, pos = [], idx = [];
    for (const y of ys) {
      const f = flare(y), s = y < R ? R - Math.sqrt(Math.max(0, R * R - (R - y) * (R - y))) : 0;
      const X0 = x0 - (fx < 0 ? f : 0) + s, X1 = x1 + (fx > 0 ? f : 0) - s, Z0 = z0 - (fz < 0 ? f : 0) + s, Z1 = z1 + (fz > 0 ? f : 0) - s;
      const cs = [[X1 - rc, Z1 - rc], [X1 - rc, Z0 + rc], [X0 + rc, Z0 + rc], [X0 + rc, Z1 - rc]];
      for (let k = 0; k < 4; k++) for (let i = 0; i <= seg; i++) { const th = (Math.PI / 2) * (1 - k - i / seg); pos.push(cs[k][0] + Math.cos(th) * rc, y, cs[k][1] + Math.sin(th) * rc); }
    }
    const N = 4 * (seg + 1);
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < N; i++) {
      const a = j * N + i, b = j * N + (i + 1) % N, c = (j + 1) * N + (i + 1) % N, d = (j + 1) * N + i;
      idx.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    // bottom cap
    const capP = [], capN = [];
    for (let i = 1; i < N - 1; i++) for (const k of [0, i + 1, i]) { capP.push(pos[k * 3], 0, pos[k * 3 + 2]); capN.push(0, -1, 0); }
    const cap = new THREE.BufferGeometry(); cap.setAttribute('position', new THREE.Float32BufferAttribute(capP, 3)); cap.setAttribute('normal', new THREE.Float32BufferAttribute(capN, 3));
    return mergeGeometries([prep(g), prep(cap)]);
  }
  add(legGeo(-XO, -XO + POST, ZF - POST, ZF, -1, 1));
  add(legGeo(XO - POST, XO, ZF - POST, ZF, 1, 1));
  add(legGeo(-XO, -XO + POST, ZB, ZB + POST, -1, 0));
  add(legGeo(XO - POST, XO, ZB, ZB + POST, 1, 0));

  // skirt + bottom rail as one flush board with a shallow arched lower edge, ending in small scallops into the feet
  function skirtGeo(len, archRise) {
    const s = new THREE.Shape(), hl = len / 2, n = 70;
    s.moveTo(-hl, Y_BOT1);
    const low = (x) => { const t = Math.abs(x) / hl; let y = 0.034 + archRise * (1 - t * t); const e = hl - Math.abs(x); const E = 0.07; if (e < E) { const k = 1 - e / E; y -= (y - 0.012) * k * k * (1.6 - 0.6 * k); } return y; };
    for (let i = 0; i <= n; i++) { const x = -hl + (len * i) / n; s.lineTo(x, low(x)); }
    s.lineTo(hl, Y_BOT1); s.lineTo(-hl, Y_BOT1);
    const b = 0.0028, g = new THREE.ExtrudeGeometry(s, { depth: FT - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 4 });
    g.translate(0, 0, b); return g;
  }
  { const g = skirtGeo(xs[8] - xs[1] + 0.002, 0.02); g.translate(0, 0, ZF - FT); add(prep(g)); }
  { const g = skirtGeo((ZF - POST) - (ZB + POST) + 0.002, 0.008); g.rotateY(Math.PI / 2); g.translate(XO - FT, 0, ((ZF - POST) + (ZB + POST)) / 2); add(prep(g)); }
  { const g = skirtGeo((ZF - POST) - (ZB + POST) + 0.002, 0.008); g.rotateY(-Math.PI / 2); g.translate(-XO + FT, 0, ((ZF - POST) + (ZB + POST)) / 2); add(prep(g)); }
  add(rbox(xs[1], xs[8], 0.035, Y_BOT0 + 0.01, ZB + 0.004, ZB + 0.022)); // back plinth

  // face frame
  add(rbox(xs[1] - 0.001, xs[8] + 0.001, Y_TOP0, BODY_H, ZF - FT, ZF));             // frieze rail
  for (const i of [2, 4, 6]) add(rbox(xs[i], xs[i + 1], Y_BOT1 - 0.001, Y_TOP0 + 0.001, ZF - FT, ZF)); // stiles
  for (const [a, b] of [[3, 4], [5, 6]]) add(rbox(xs[a] - 0.001, xs[b] + 0.001, Y_MID0, Y_MID1, ZF - FT, ZF)); // middle rails

  // carcass panels behind the frame
  const ZI = ZB + 0.022;              // inside face of back panel
  add(rbox(xs[1], xs[8], Y_BOT0 + 0.002, Y_BOT1, ZI, ZF - FT));                       // bottom
  for (const [a, b] of [[xs[1], xs[3]], [xs[3], xs[6]], [xs[6], xs[8]]]) add(rbox(a, b, Y_TOP0, BODY_H - 0.002, ZI, ZF - FT, 0.001)); // top panel (split so niche ceiling gets AO)
  add(rbox(xs[3], xs[6], Y_MID0, Y_MID1, ZI, ZF - FT, 0.001));                         // niche floors
  for (const [a, b] of [[xs[2], xs[3]], [xs[4], xs[5]], [xs[6], xs[7]]]) add(rbox(a, b, Y_BOT1, Y_TOP0, ZI, ZF - FT, 0.001)); // dividers
  for (const [a, b] of [[xs[3], xs[4]], [xs[5], xs[6]]]) add(rbox(a, b, Y_MID1, Y_TOP0, ZI - 0.004, ZI, 0.0005)); // niche back panels (painted)
  add(rbox(xs[3], xs[6], Y_BOT1, Y_MID0, ZI - 0.004, ZI, 0.0005));

  // side panels: flush frame rails with a recessed field and a soft cove
  for (const sx of [-1, 1]) {
    const zA = ZB + POST, zB = ZF - POST, xo = XO;
    const xr = (a, b) => (sx > 0 ? [a, b] : [-b, -a]);
    const rail = (y0, y1) => rbox(...xr(xo - 0.018, xo), y0, y1, zA - 0.001, zB + 0.001);
    add(rail(0.465, BODY_H));
    const fh = 0.465 - Y_BOT1, fw = zB - zA;
    const field = loftRect(fw, fh, [[0, -0.014], [0, 0, true], [0.002, -0.0012], [0.005, -0.0035], [0.008, -0.0048], [0.011, -0.005, true]], false);
    field.rotateY(sx * Math.PI / 2); field.translate(sx * xo, (Y_BOT1 + 0.465) / 2, (zA + zB) / 2);
    add(field);
    add(rbox(...xr(xo - 0.02, xo - 0.013), Y_BOT1, 0.465, zA, zB, 0.0005));
  }

  // doors: inset framed-panel (country style) with an ogee inner moulding
  // frame 60 mm, small bead, then an 8 mm deep cove down to the flat recessed panel
  const doorProf = [[0, 0], [0, 0.0158, true], [0.0009, 0.0177], [0.0022, 0.0187], [0.0034, 0.019], [0.0595, 0.019], [0.0610, 0.0188], [0.0621, 0.0181], [0.0627, 0.0170],
    [0.0634, 0.0156], [0.0645, 0.0143], [0.0661, 0.0131], [0.0683, 0.0121], [0.0710, 0.0115], [0.0742, 0.0111], [0.0775, 0.0110, true], [0.082, 0.0110]].map(([a, b, h]) => [a, b > 0.012 && b < 0.0189 && a > 0.05 ? b - (0.0189 - b) * 0.35 : (a >= 0.07 ? b - 0.002 : b), h]);
  // drawer front: plain field with a broad soft ogee round its edge
  const drawerProf = [[0, 0], [0, 0.0118, true], [0.0004, 0.0131], [0.0010, 0.0140], [0.0020, 0.0150], [0.0038, 0.0157], [0.0058, 0.0162], [0.0080, 0.0170], [0.0100, 0.0177],
    [0.0120, 0.0180, true], [0.016, 0.0180]];
  const cavity = [];
  function insetFront(prof, x0, x1, y0, y1, gaps, tweak) {
    const [gl, gr, gb, gt] = gaps, w = x1 - x0 - gl - gr, h = y1 - y0 - gb - gt;
    const g = loftRect(w, h, prof);
    const T = prof.reduce((m, p) => Math.max(m, p[1]), 0);
    if (tweak.rotY) g.rotateY(tweak.rotY);
    if (tweak.rotX) g.rotateX(tweak.rotX);
    g.translate(x0 + gl + w / 2, y0 + gb + h / 2 + (tweak.dy || 0), ZF - T + (tweak.dz || 0));
    add(g);
    cavity.push(prep(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.004).translate((x0 + x1) / 2, (y0 + y1) / 2, ZF - T - 0.004)));
  }
  insetFront(doorProf, xs[1], xs[2], Y_BOT1, Y_TOP0, [0.0034, 0.0038, 0.0032, 0.0036], {});
  insetFront(doorProf, xs[7], xs[8], Y_BOT1, Y_TOP0, [0.0040, 0.0031, 0.0035, 0.0033], { dz: 0.0009, rotY: 0.0016 }); // sits slightly proud / twisted
  insetFront(drawerProf, xs[3], xs[4], Y_BOT1, Y_MID0, [0.0035, 0.0033, 0.0033, 0.0036], {});
  insetFront(drawerProf, xs[5], xs[6], Y_BOT1, Y_MID0, [0.0032, 0.0037, 0.0026, 0.0045], { dy: -0.0008 }); // drops ~1 mm

  // finely subdivided liners inside the open niches so the baked occlusion can fall off into the corners
  function grid(o, u, v, nu, nv) {
    const pos = [], P = (a, b) => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];
    const n = new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).normalize(), nor = [];
    const ga = (i, N) => { const t = i / N; return t * t * (3 - 2 * t) * 0.6 + t * 0.4; }; // denser at the edges
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a0 = ga(i, nu), a1 = ga(i + 1, nu), b0 = ga(j, nv), b1 = ga(j + 1, nv);
      for (const [a, b] of [[a0, b0], [a1, b0], [a1, b1], [a0, b0], [a1, b1], [a0, b1]]) { pos.push(...P(a, b)); nor.push(n.x, n.y, n.z); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return prep(g);
  }
  const NZ0 = ZB + 0.022, NZ1 = ZF - FT, e = 0.0004;
  for (const [xa, xb] of [[xs[3], xs[4]], [xs[5], xs[6]]]) {
    const w = xb - xa, d = NZ1 - NZ0, h = Y_TOP0 - Y_MID1, tint = [1, 0, 0];
    add(grid([xa, Y_MID1 + e, NZ0], [0, 0, d], [w, 0, 0], 8, 12), tint);   // floor
    add(grid([xa, Y_TOP0 - e, NZ0], [w, 0, 0], [0, 0, d], 12, 8), tint);   // ceiling
    add(grid([xa + e, Y_MID1, NZ0], [0, h, 0], [0, 0, d], 6, 8), tint);    // left wall
    add(grid([xb - e, Y_MID1, NZ0], [0, 0, d], [0, h, 0], 8, 6), tint);    // right wall
    add(grid([xa, Y_MID1, NZ0 + e], [w, 0, 0], [0, h, 0], 12, 6), tint);   // back
  }

  // ------------------------------------------------------------------ merge white, project UVs, bake AO
  const wg = mergeGeometries(white);
  {
    const p = wg.attributes.position, n = wg.attributes.normal, cnt = p.count;
    const uv = new Float32Array(cnt * 2), col = wg.attributes.color.array;
    for (let i = 0; i < cnt; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      if (nz > 0.6) { uv[i * 2] = (x + 1) / 2; uv[i * 2 + 1] = 0.5 + 0.5 * (y / 0.6); }
      else if (Math.abs(nx) > 0.6) { uv[i * 2] = (z + 1) / 2; uv[i * 2 + 1] = 0.5 * (y / 0.6); }
      else { uv[i * 2] = (x + 1) / 2; uv[i * 2 + 1] = 0.5 * ((z + 0.3) / 0.6); }
      let ao = 1;
      // niche interiors: strong occlusion towards the back
      if (Math.abs(x) <= 0.5151 && Math.abs(x) >= 0.0149 && y > Y_MID1 - 0.0005 && y < Y_TOP0 + 0.0005 && z < ZF - FT + 0.0005) {
        const t = clamp((z - ZI) / (ZF - FT - ZI), 0, 1); ao = 0.46 + 0.54 * Math.pow(t, 0.8);
        if (Math.abs(y - Y_TOP0) < 0.0015) ao *= 0.86; // ceiling
        const xa = x < 0 ? xs[3] : xs[5], xb = x < 0 ? xs[4] : xs[6];
        const corner = (dd) => (dd < 0.0015 ? 1 : 1 - 0.32 * Math.exp(-dd / 0.028));
        ao *= corner(x - xa) * corner(xb - x) * corner(y - Y_MID1) * corner(Y_TOP0 - y) * corner(z - ZI);
      }
      if (Math.abs(x) <= 0.5151 && y >= Y_BOT1 - 0.001 && y <= Y_MID0 + 0.001 && z < ZF - 0.03) ao = 0.6; // drawer bay interiors
      if (y < 0.012) ao *= 0.78 + 0.22 * (y / 0.012);
      col[i * 3] *= ao; col[i * 3 + 1] *= ao; col[i * 3 + 2] *= ao * 0.985;
    }
    wg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  group.add(new THREE.Mesh(wg, paintMat));
  group.add(new THREE.Mesh(mergeGeometries(cavity), gapMat));
  // thin hardboard back (visible from behind and through the gaps)
  {
    // hardboard back: fine fibre speckle, white-foil face, nail heads along the carcass edges, two cable cut-outs
    const BW = 2048, BH = 512, bc = canvas(BW, BH), b = bc.getContext('2d'), img = b.createImageData(BW, BH), d = img.data;
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const m = (fbm(x / 120, y / 120, 3) - 0.5) * 0.06 + (hash(x, y) - 0.5) * 0.05 + (vnoise(x / 2.5, y / 9) - 0.5) * 0.03;
      const i = (y * BW + x) * 4; d[i] = clamp(226 * (1 + m), 0, 255); d[i + 1] = clamp(219 * (1 + m), 0, 255); d[i + 2] = clamp(204 * (1 + m), 0, 255); d[i + 3] = 255;
    }
    b.putImageData(img, 0, 0);
    const bw = xs[8] - xs[1], bh = BODY_H - Y_BOT0 - 0.005, y0 = Y_BOT0 + 0.0025;
    const BP = (x, y) => [(0.5 - x / bw) * BW, (1 - (y - y0) / bh) * BH]; // back face: u runs towards -x
    // nail heads along the edges and along the hidden shelves / dividers
    const nail = (x, y) => { const [px, py] = BP(x, y); b.fillStyle = 'rgba(95,92,86,0.75)'; b.beginPath(); b.arc(px, py, 2.2, 0, 7); b.fill(); b.fillStyle = 'rgba(200,198,190,0.6)'; b.beginPath(); b.arc(px - 0.6, py - 0.6, 0.9, 0, 7); b.fill(); };
    for (let x = -bw / 2 + 0.03; x < bw / 2 - 0.02; x += 0.15) { nail(x + (rnd() - 0.5) * 0.01, y0 + 0.012); nail(x + (rnd() - 0.5) * 0.01, BODY_H - 0.04); nail(x + (rnd() - 0.5) * 0.01, Y_MID0 + 0.006); }
    for (const x of [xs[2], xs[4], xs[6], xs[7]]) for (let y = y0 + 0.08; y < BODY_H - 0.05; y += 0.13) nail(x + 0.015, y);
    // faint carcass edge shading where the panel sits on the frame
    b.strokeStyle = 'rgba(80,72,60,0.25)'; b.lineWidth = 3; b.strokeRect(2, 2, BW - 4, BH - 4);
    // cable cut-outs (rounded rectangles) behind each niche, with a scuffed rim
    for (const cx of [-0.265, 0.265]) {
      const [px, py] = BP(cx, Y_MID1 + 0.07), w = 0.12 * BW / bw, h = 0.05 * BH / bh;
      b.fillStyle = '#14110e'; b.beginPath(); b.roundRect(px - w / 2, py - h / 2, w, h, h / 2); b.fill();
      b.strokeStyle = 'rgba(150,130,100,0.6)'; b.lineWidth = 2; b.stroke();
      b.strokeStyle = 'rgba(60,55,50,0.15)'; b.lineWidth = 10; b.beginPath(); b.roundRect(px - w / 2 - 6, py - h / 2 - 6, w + 12, h + 12, h / 2 + 6); b.stroke();
    }
    // a few dusty smudges / scuffs low down
    for (let i = 0; i < 40; i++) { b.fillStyle = `rgba(120,110,95,${0.02 + rnd() * 0.04})`; b.beginPath(); b.ellipse(rnd() * BW, BH - rnd() * 140, 10 + rnd() * 40, 3 + rnd() * 10, 0, 0, 7); b.fill(); }
    const backMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex(bc, true), roughness: 0.78 });
    const bg = new THREE.BoxGeometry(bw, bh, 0.004); bg.translate(0, y0 + bh / 2, ZB + 0.0025);
    group.add(new THREE.Mesh(prep(bg), backMat));
  }
  // cable grommets in the niche back panels: dark plastic ring + dark hole
  {
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xcfc9bd, roughness: 0.5 });
    const holeMat = new THREE.MeshStandardMaterial({ color: 0x1c1915, roughness: 1 });
    const rings = [], holes = [];
    for (const cx of [-0.265 + 0.08, 0.265 + 0.08]) {
      const r = new THREE.TorusGeometry(0.0185, 0.003, 6, 32); r.scale(1, 1, 0.6); r.translate(cx, Y_MID1 + 0.034, ZI + 0.0012); rings.push(prep(r));
      const h = new THREE.CircleGeometry(0.018, 32); h.translate(cx, Y_MID1 + 0.034, ZI + 0.0009); holes.push(prep(h));
    }
    group.add(new THREE.Mesh(mergeGeometries(rings), ringMat));
    group.add(new THREE.Mesh(mergeGeometries(holes), holeMat));
  }

  // ------------------------------------------------------------------ oak top
  const OW = 4096, OH = 1024;
  const oakC = canvas(OW, OH), oakR = canvas(2048, 512);
  let oakN;
  {
    const ctx = oakC.getContext('2d'), img = ctx.createImageData(OW, OH), d = img.data;
    const hw = 1024, hh = 256, hf = new Float32Array(hw * hh);
    const cats = [{ xa: 0.25, zc: 0.27, s: 1 }, { xa: 1.45, zc: 0.15, s: -1 }, { xa: 1.2, zc: 0.36, s: 1 }, { xa: 0.95, zc: 0.08, s: -1 }];
    for (let py = 0; py < OH; py++) {
      const zm = (1 - (py + 0.5) / OH) * TOP_D; // 0 = back, 0.46 = front
      for (let px = 0; px < OW; px++) {
        const xm = (px + 0.5) / OW * TOP_L;
        const warp = (fbm(xm * 0.45, zm * 2.2, 3) - 0.5) * 4.0 + (vnoise(xm * 3, zm * 40) - 0.5) * 0.5;
        let R = zm * 85 + warp * 0.8;
        // cathedral arches: ring lines bulge where a gaussian ridge grows along x
        for (const c of cats) {
          const dx = (xm - c.xa) * c.s, ramp = smooth(0, 0.42, dx) * (1 - smooth(0.55, 0.95, dx));
          if (ramp > 0) R += c.s * 4.5 * ramp * Math.exp(-Math.pow((zm - c.zc) / 0.045, 2));
        }
        const t = R - Math.floor(R);
        const late = smooth(0.55, 0.85, t) * (1 - smooth(0.88, 1.0, t));
        const amp = 0.3 + 0.4 * fbm(xm * 1.5 + 3, zm * 8, 2);
        // veneer leaves (~11-16 cm wide along z) with a gentle leaf-to-leaf tone shift, soft-blended (no hard seam)
        const leafF = zm / 0.135 + (fbm(xm * 0.3, 7.7, 2) - 0.5) * 0.25, leafI = Math.floor(leafF), lf = leafF - leafI;
        const lt0 = (hash(leafI, 31) - 0.5) * 0.09, lt1 = (hash(leafI + 1, 31) - 0.5) * 0.09;
        const leafTone = lt0 + (lt1 - lt0) * smooth(0.9, 1.0, lf);
        const tone = (fbm(xm * 0.9 + 11, zm * 2.5, 3) - 0.5) * 0.10 + (vnoise(xm * 0.35, 0.5) - 0.5) * 0.05 + leafTone;
        // fine secondary streaks: long thin lines along x
        const fine = vnoise(xm * 1.6, zm * 620 + warp * 3);
        const streak = smooth(0.62, 0.9, fine) * 0.35;
        // base light yellow honey -> late-wood darker amber-brown
        let r = 208, g = 156, b = 92;
        const k = Math.min(1, late * amp * 1.05 + streak * 0.5);
        r += (146 - r) * k; g += (96 - g) * k; b += (50 - b) * k;
        r *= 1 + tone; g *= 1 + tone * 1.1; b *= 1 + tone * 1.3;
        // pores: fine dark dashes along the grain, denser in early wood
        const pn = vnoise(xm * 90, zm * 2100 + Math.floor(xm * 6) * 13.1);
        const pd = (1 - late) * 0.6 + 0.4;
        if (pn > 0.70) { const q = (pn - 0.70) / 0.30 * pd * 0.30; r *= 1 - q; g *= 1 - q * 1.15; b *= 1 - q * 1.4; }
        // medullary-ray flecks
        const rn = vnoise(xm * 260, zm * 700);
        if (rn > 0.955) { const q = (rn - 0.955) / 0.045 * 0.18; r *= 1 - q; g *= 1 - q; b *= 1 - q * 1.2; }
        const i = (py * OW + px) * 4;
        d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = 255;
        if ((px & 3) === 0 && (py & 3) === 0) hf[(py >> 2) * hw + (px >> 2)] = -k * 0.5 - (pn > 0.70 ? (pn - 0.70) * 2.5 : 0);
      }
    }
    ctx.putImageData(img, 0, 0);
    // end-grain strips at both ends (sampled by the end faces): darker, flatter, with fine ring lines
    for (const x0 of [0, OW - 18]) {
      ctx.fillStyle = 'rgba(120,80,40,0.28)'; ctx.fillRect(x0, 0, 18, OH);
      for (let y = 0; y < OH; y += 3 + rnd() * 5) { ctx.fillStyle = `rgba(90,58,28,${0.1 + rnd() * 0.2})`; ctx.fillRect(x0, y, 18, 1 + rnd()); }
    }
    // faint dust film towards the back / near the wall
    let gr = ctx.createLinearGradient(0, OH, 0, OH * 0.7); gr.addColorStop(0, 'rgba(200,190,175,0.12)'); gr.addColorStop(1, 'rgba(200,190,175,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, OH * 0.7, OW, OH * 0.3);
    oakN = tex(normalFromHeight(hf, hw, hh, 2.2), false);

    // roughness: satin base, dust (rougher) at back, micro-scratches and swirl, water rings at the right end, worn front edge
    const rc = oakR.getContext('2d'), RW = 2048, RH = 512;
    const rimg = rc.createImageData(RW, RH), rd = rimg.data;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const zf = 1 - y / RH; // 0 back, 1 front
      let v = 0.36 + (fbm(x / 90, y / 90, 3) - 0.5) * 0.08 + (1 - smooth(0, 0.35, zf)) * 0.14 + smooth(0.94, 1, zf) * 0.06;
      const i = (y * RW + x) * 4; rd[i] = rd[i + 1] = rd[i + 2] = clamp(v * 255, 0, 255); rd[i + 3] = 255;
    }
    rc.putImageData(rimg, 0, 0);
    for (let i = 0; i < 900; i++) {
      const x = rnd() * RW, y = rnd() * RH, len = 4 + rnd() * 40, a = (rnd() - 0.5) * 0.9 + (rnd() < 0.3 ? Math.PI / 2 : 0);
      rc.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '40,40,40'},${0.05 + rnd() * 0.12})`; rc.lineWidth = 0.5 + rnd() * 0.6;
      rc.beginPath(); rc.moveTo(x, y); rc.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); rc.stroke();
    }
    for (let i = 0; i < 70; i++) { // wiping swirls
      const x = rnd() * RW, y = 120 + rnd() * (RH - 160), r = 20 + rnd() * 60;
      rc.strokeStyle = `rgba(230,230,230,${0.03 + rnd() * 0.05})`; rc.lineWidth = 0.6; rc.beginPath(); rc.arc(x, y, r, rnd() * 6, rnd() * 6 + 1.5); rc.stroke();
    }
    for (const [x, y, r] of [[1790, 300, 34], [1835, 268, 33], [1720, 360, 30]]) { // faint water rings (cup bottoms ~7 cm)
      rc.strokeStyle = 'rgba(255,255,255,0.18)'; rc.lineWidth = 2.5; rc.beginPath(); rc.arc(x, y, r, 0, Math.PI * (1.4 + rnd() * 0.6)); rc.stroke();
      rc.strokeStyle = 'rgba(255,255,255,0.08)'; rc.lineWidth = 6; rc.beginPath(); rc.arc(x, y, r - 2, 0.5, 4.5); rc.stroke();
      ctxRing(ctx, x * 2, y * 2, r * 2);
    }
  }
  function ctxRing(ctx, x, y, r) { ctx.strokeStyle = 'rgba(150,110,70,0.10)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0.3, 5.2); ctx.stroke(); }
  const oakTex = tex(oakC, true), oakRough = tex(oakR, false);
  const oakMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: oakTex, roughness: 1, roughnessMap: oakRough, normalMap: oakN, normalScale: new THREE.Vector2(0.18, 0.18),
    clearcoat: 0.75, clearcoatRoughness: 0.2, metalness: 0, vertexColors: true, shadowSide: THREE.BackSide,
  });
  const oakEdgeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: oakTex, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.26, vertexColors: true, shadowSide: THREE.BackSide });
  {
    const g = new RoundedBoxGeometry(TOP_L, TOP_T, TOP_D, 4, 0.0065);
    g.translate(0, BODY_H + TOP_T / 2, ZB + TOP_D / 2);
    const top = prep(g), p = top.attributes.position, n = top.attributes.normal, uv = top.attributes.uv, cnt = p.count;
    const col = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i);
      const zf = (z - ZB) / TOP_D, yf = (y - BODY_H) / TOP_T;
      let u = (x + TOP_L / 2) / TOP_L, v = zf, c = 1;
      if (Math.abs(ny) < 0.7) {
        // end faces: sample the darker end-grain strip; front/back edges: edge grain continuing from the face
        if (Math.abs(nx) > 0.7) { u = x > 0 ? 0.9995 - yf * 0.004 : 0.0005 + yf * 0.004; c = 0.9; }
        else { v = zf > 0.5 ? 0.955 + yf * 0.044 : 0.001 + yf * 0.04; c = 0.97; }
      }
      uv.setXY(i, clamp(u, 0, 1), clamp(v, 0, 1)); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
    }
    top.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // split: broad faces keep the pore normal map, edge faces (heavily stretched UVs) get a plain edge-band material
    const faces = [[], []], A = top.attributes;
    for (let t = 0; t < cnt; t += 3) { const ny = (n.getY(t) + n.getY(t + 1) + n.getY(t + 2)) / 3; faces[Math.abs(ny) > 0.7 ? 0 : 1].push(t); }
    for (const [list, mat] of [[faces[0], oakMat], [faces[1], oakEdgeMat]]) {
      const g = new THREE.BufferGeometry();
      for (const key of ['position', 'normal', 'uv', 'color']) {
        const src = A[key], sz = src.itemSize, arr = new Float32Array(list.length * 3 * sz);
        list.forEach((t, j) => { for (let q = 0; q < 3 * sz; q++) arr[j * 3 * sz + q] = src.array[t * sz + q]; });
        g.setAttribute(key, new THREE.BufferAttribute(arr, sz));
      }
      group.add(new THREE.Mesh(g, mat));
    }
  }

  // ------------------------------------------------------------------ chrome mushroom knobs
  {
    const prof = [[0.0001, 0], [0.0072, 0], [0.0074, 0.0012], [0.0058, 0.0028], [0.0049, 0.006], [0.0047, 0.011], [0.0058, 0.0145],
      [0.0095, 0.0168], [0.0127, 0.0185], [0.0136, 0.0198], [0.0134, 0.0213], [0.0118, 0.0229], [0.0085, 0.0242], [0.0045, 0.0249], [0.0001, 0.0251]]
      .map(([r, h]) => new THREE.Vector2(r, h));
    const base = new THREE.LatheGeometry(prof.map((v) => new THREE.Vector2(v.x * 1.12, v.y * 1.05)), 28); base.rotateX(Math.PI / 2);
    const knobs = [];
    for (const [x, y, dz] of [[...KD[0], 0], [...KD[1], 0.0009], [...KD[2], 0], [KD[3][0], KD[3][1] - 0.0008, 0]]) knobs.push(prep(base.clone().translate(x, y, ZF + dz)));
    const chrome = new THREE.MeshStandardMaterial({ color: 0xdcdcd8, metalness: 1, roughness: 0.4, envMapIntensity: 1.3 });
    group.add(new THREE.Mesh(mergeGeometries(knobs), chrome));
  }

  // ------------------------------------------------------------------ soft contact/AO shadow on the floor
  {
    const c = canvas(512, 128), g = c.getContext('2d');
    const rg = g.createLinearGradient(0, 0, 0, 128);
    g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 18; i++) { const k = i / 18; g.fillStyle = `rgba(0,0,0,${0.05})`; const m = 4 + k * 26; g.beginPath(); g.roundRect(m * 1.2, m, 512 - m * 2.4, 128 - m * 2, 20); g.fill(); }
    const t = new THREE.CanvasTexture(c);
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: t, transparent: true, opacity: 0.7, depthWrite: false });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.99, 0.44), m);
    decal.rotation.x = -Math.PI / 2; decal.position.set(0, 0.0007, -0.004);
    decal.customDepthMaterial = new THREE.MeshDepthMaterial({ transparent: true, opacity: 0, alphaTest: 0.5 });
    decal.renderOrder = -1;
    group.add(decal);
  }

  return group;
}
