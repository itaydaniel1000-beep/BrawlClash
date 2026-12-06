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
  const TOP_L = 2.0, TOP_D = 0.46, TOP_T = 0.04;
  const BODY_H = 0.52;                 // floor to underside of top
  const ZB = -0.23;                    // back plane (flush with top back)
  const ZF = 0.20;                     // face-frame front plane (2.5 cm under the top's front)
  const FT = 0.02;                     // face-frame thickness
  const XO = 0.975;                    // carcass half length
  const POST = 0.06, STILE = 0.03;
  // bay edges (left to right)
  const xs = [-0.975, -0.915, -0.47, -0.44, -0.015, 0.015, 0.44, 0.47, 0.915, 0.975];
  const Y_BOT0 = 0.10, Y_BOT1 = 0.13, Y_MID0 = 0.29, Y_MID1 = 0.31, Y_TOP0 = 0.49;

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
  const rbox = (x0, x1, y0, y1, z0, z1, r = 0.0016) => {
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
      const m = (fbm(x / 160, y / 160, 3) - 0.5) * 0.035 + (vnoise(x / 6, y / 6) - 0.5) * 0.012;
      const i = (y * PW + x) * 4;
      d[i] = clamp(240 * (1 + m), 0, 255); d[i + 1] = clamp(236 * (1 + m), 0, 255); d[i + 2] = clamp(227 * (1 + m * 1.1), 0, 255); d[i + 3] = 255;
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
    for (const [kx, ky] of [[-0.53, 0.40], [0.53, 0.40], [-0.2275, 0.21], [0.2275, 0.21]]) {
      const [px, py] = FP(kx, ky); const rg = g.createRadialGradient(px, py, 4, px, py, 46);
      rg.addColorStop(0, 'rgba(95,88,78,0.16)'); rg.addColorStop(0.5, 'rgba(105,98,88,0.07)'); rg.addColorStop(1, 'rgba(105,98,88,0)');
      g.fillStyle = rg; g.beginPath(); g.ellipse(px, py, 52, 40, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(90,82,72,${0.03 + rnd() * 0.05})`; g.beginPath(); g.ellipse(px + (rnd() - 0.5) * 60, py + (rnd() - 0.5) * 40, 3 + rnd() * 6, 2 + rnd() * 4, rnd() * 3, 0, 7); g.fill(); }
    }
    // small kid's ballpoint scribble on the left door's upper area (abstract loops, no text)
    {
      const [cx, cy] = FP(-0.83, 0.445); g.strokeStyle = 'rgba(40,45,85,0.55)'; g.lineWidth = 1.1; g.lineCap = 'round';
      g.beginPath(); let px = cx, py = cy; g.moveTo(px, py);
      for (let i = 0; i < 46; i++) { const t = i * 0.55; px = cx + Math.cos(t) * (6 + i * 0.35) + i * 0.6; py = cy + Math.sin(t * 1.3) * (5 + i * 0.12); g.lineTo(px, py); }
      g.stroke(); g.globalAlpha = 0.35; g.beginPath(); g.moveTo(cx + 34, cy - 6); g.quadraticCurveTo(cx + 44, cy + 14, cx + 22, cy + 18); g.stroke(); g.globalAlpha = 1;
    }
    // hairline paint cracks at a couple of rail/stile joints, darker hairlines at joints
    const crack = (x, y, dir, n) => { let [px, py] = FP(x, y); g.strokeStyle = 'rgba(120,110,95,0.45)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(px, py); for (let i = 0; i < n; i++) { px += dir[0] * (2 + rnd() * 2) + (rnd() - 0.5) * 1.5; py += dir[1] * (2 + rnd() * 2) + (rnd() - 0.5) * 1.5; g.lineTo(px, py); } g.stroke(); };
    crack(-0.44, Y_TOP0, [0, 1], 9); crack(0.47, Y_BOT1, [0, -1], 7); crack(0.015, Y_MID1, [1, 0.2], 6);
    g.strokeStyle = 'rgba(150,140,125,0.35)'; g.lineWidth = 0.6;
    for (const x of xs.slice(1, -1)) for (const [ya, yb] of [[Y_TOP0, 0.52], [Y_BOT0, Y_BOT1]]) { const [px, p0] = FP(x, ya), [, p1] = FP(x, yb); g.beginPath(); g.moveTo(px, p0); g.lineTo(px, p1); g.stroke(); }
    for (const x of [-0.44, -0.015, 0.015, 0.44]) { const [px, p0] = FP(x, Y_MID0), [, p1] = FP(x, Y_MID1); g.beginPath(); g.moveTo(px, p0); g.lineTo(px, p1); g.stroke(); }
    // dark oval cable cut-outs low on each niche back panel
    for (const cx of [-0.2275, 0.2275]) {
      const [px, py] = FP(cx + 0.06, 0.34); const rg = g.createRadialGradient(px, py, 2, px, py, 34);
      rg.addColorStop(0, 'rgba(25,22,20,0.95)'); rg.addColorStop(0.75, 'rgba(30,27,24,0.9)'); rg.addColorStop(0.9, 'rgba(90,82,72,0.3)'); rg.addColorStop(1, 'rgba(90,82,72,0)');
      g.save(); g.translate(px, py); g.scale(1, 0.62); g.translate(-px, -py); g.fillStyle = rg; g.beginPath(); g.arc(px, py, 34, 0, 7); g.fill(); g.restore();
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
  const gapMat = new THREE.MeshStandardMaterial({ color: 0x3b3631, roughness: 1 });
  const hardboardMat = new THREE.MeshStandardMaterial({ color: 0xd8d1c4, roughness: 0.8 });

  // ------------------------------------------------------------------ white carcass pieces
  const white = [];
  const add = (g) => { white.push(g); return g; };

  // corner posts that run into outward-flaring feet (flare towards the outer side and front/back)
  const flare = (y) => {
    const H = 0.165; if (y >= H) return 0;
    const t = y / H;
    return 0.023 * Math.pow(1 - t, 2.6) - 0.0022 * Math.exp(-Math.pow((t - 0.8) / 0.13, 2)) * (1 - Math.pow(1 - t, 6));
  };
  function legGeo(x0, x1, z0, z1, fx, fz) {
    const ys = [0, 0.0006, 0.0018, 0.0033, 0.005];
    for (let y = 0.008; y < 0.17; y += 0.006) ys.push(y);
    ys.push(0.18, 0.25, 0.35, 0.45, BODY_H);
    const R = 0.005, rc = 0.0022, seg = 3, pos = [], idx = [];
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
    const low = (x) => { const t = Math.abs(x) / hl; let y = 0.03 + archRise * (1 - t * t); const e = hl - Math.abs(x); if (e < 0.035) y -= 0.016 * Math.pow(1 - e / 0.035, 2.2); return y; };
    for (let i = 0; i <= n; i++) { const x = -hl + (len * i) / n; s.lineTo(x, low(x)); }
    s.lineTo(hl, Y_BOT1); s.lineTo(-hl, Y_BOT1);
    const b = 0.0016, g = new THREE.ExtrudeGeometry(s, { depth: FT - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, b); return g;
  }
  { const g = skirtGeo(xs[8] - xs[1] + 0.002, 0.017); g.translate(0, 0, ZF - FT); add(prep(g)); }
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
    add(rail(0.43, BODY_H));
    const fh = 0.43 - Y_BOT1, fw = zB - zA;
    const field = loftRect(fw, fh, [[0, -0.014], [0, 0, true], [0.002, -0.0012], [0.005, -0.0035], [0.008, -0.0048], [0.011, -0.005, true]], false);
    field.rotateY(sx * Math.PI / 2); field.translate(sx * xo, (Y_BOT1 + 0.43) / 2, (zA + zB) / 2);
    add(field);
    add(rbox(...xr(xo - 0.02, xo - 0.013), Y_BOT1, 0.43, zA, zB, 0.0005));
  }

  // doors: inset framed-panel (country style) with an ogee inner moulding
  const doorProf = [[0, 0], [0, 0.0172, true], [0.0005, 0.0184], [0.0016, 0.019], [0.063, 0.019], [0.0648, 0.0187], [0.0662, 0.0179],
    [0.0676, 0.0166], [0.0692, 0.0155], [0.0712, 0.0147], [0.0738, 0.0142], [0.0765, 0.0140, true], [0.08, 0.0140]];
  const drawerProf = [[0, 0], [0, 0.0158, true], [0.0005, 0.0171], [0.0015, 0.0178], [0.003, 0.018], [0.006, 0.018]];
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
  insetFront(doorProf, xs[1], xs[2], Y_BOT1, Y_TOP0, [0.0028, 0.0031, 0.0026, 0.0030], {});
  insetFront(doorProf, xs[7], xs[8], Y_BOT1, Y_TOP0, [0.0034, 0.0025, 0.0029, 0.0027], { dz: 0.0009, rotY: 0.0016 }); // sits slightly proud / twisted
  insetFront(drawerProf, xs[3], xs[4], Y_BOT1, Y_MID0, [0.0029, 0.0027, 0.0027, 0.0030], {});
  insetFront(drawerProf, xs[5], xs[6], Y_BOT1, Y_MID0, [0.0026, 0.0031, 0.0019, 0.0039], { dy: -0.0008 }); // drops ~1 mm

  // ------------------------------------------------------------------ merge white, project UVs, bake AO
  const wg = mergeGeometries(white);
  {
    const p = wg.attributes.position, n = wg.attributes.normal, cnt = p.count;
    const uv = new Float32Array(cnt * 2), col = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      if (nz > 0.6) { uv[i * 2] = (x + 1) / 2; uv[i * 2 + 1] = 0.5 + 0.5 * (y / 0.6); }
      else if (Math.abs(nx) > 0.6) { uv[i * 2] = (z + 1) / 2; uv[i * 2 + 1] = 0.5 * (y / 0.6); }
      else { uv[i * 2] = (x + 1) / 2; uv[i * 2 + 1] = 0.5 * ((z + 0.3) / 0.6); }
      let ao = 1;
      // niche interiors: strong occlusion towards the back
      if (Math.abs(x) <= 0.4401 && Math.abs(x) >= 0.0149 && y > Y_MID1 - 0.0005 && y < Y_TOP0 + 0.0005 && z < ZF - FT + 0.0005) {
        const t = clamp((z - ZI) / (ZF - FT - ZI), 0, 1); ao = 0.5 + 0.5 * Math.pow(t, 0.8);
        if (Math.abs(y - Y_TOP0) < 0.001) ao *= 0.88; // ceiling
      }
      if (Math.abs(x) <= 0.4401 && y >= Y_BOT1 - 0.001 && y <= Y_MID0 + 0.001 && z < ZF - 0.03) ao = 0.6; // drawer bay interiors
      if (y < 0.012) ao *= 0.78 + 0.22 * (y / 0.012);
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
    }
    wg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    wg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  group.add(new THREE.Mesh(wg, paintMat));
  group.add(new THREE.Mesh(mergeGeometries(cavity), gapMat));
  // thin hardboard back (visible from behind and through the gaps)
  group.add(new THREE.Mesh(prep(new THREE.BoxGeometry(xs[8] - xs[1], BODY_H - Y_BOT0 - 0.005, 0.004).translate(0, (BODY_H + Y_BOT0) / 2, ZB + 0.016)), hardboardMat));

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
        let R = zm * 95 + warp;
        // cathedral arches: ring lines bulge where a gaussian ridge grows along x
        for (const c of cats) {
          const dx = (xm - c.xa) * c.s, ramp = smooth(0, 0.42, dx) * (1 - smooth(0.55, 0.95, dx));
          if (ramp > 0) R += c.s * 4.5 * ramp * Math.exp(-Math.pow((zm - c.zc) / 0.045, 2));
        }
        const t = R - Math.floor(R);
        const late = smooth(0.62, 0.86, t) * (1 - smooth(0.9, 1.0, t));
        const amp = 0.3 + 0.4 * fbm(xm * 1.5 + 3, zm * 8, 2);
        const tone = (fbm(xm * 0.9 + 11, zm * 2.5, 3) - 0.5) * 0.16 + (vnoise(xm * 0.35, 0.5) - 0.5) * 0.08;
        // base light honey -> late-wood darker
        let r = 198, g = 141, b = 80;
        const k = late * amp;
        r += (150 - r) * k; g += (97 - g) * k; b += (48 - b) * k;
        r *= 1 + tone; g *= 1 + tone * 1.1; b *= 1 + tone * 1.3;
        // pores: fine dark dashes along the grain, denser in early wood
        const pn = vnoise(xm * 90, zm * 2100 + Math.floor(xm * 6) * 13.1);
        const pd = (1 - late) * 0.6 + 0.4;
        if (pn > 0.72) { const q = (pn - 0.72) / 0.28 * pd * 0.42; r *= 1 - q; g *= 1 - q * 1.15; b *= 1 - q * 1.4; }
        // medullary-ray flecks
        const rn = vnoise(xm * 260, zm * 700);
        if (rn > 0.955) { const q = (rn - 0.955) / 0.045 * 0.18; r *= 1 - q; g *= 1 - q; b *= 1 - q * 1.2; }
        const i = (py * OW + px) * 4;
        d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = 255;
        if ((px & 3) === 0 && (py & 3) === 0) hf[(py >> 2) * hw + (px >> 2)] = -k * 0.6 - (pn > 0.72 ? (pn - 0.72) * 2.5 : 0);
      }
    }
    ctx.putImageData(img, 0, 0);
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
    color: 0xffffff, map: oakTex, roughness: 1, roughnessMap: oakRough, normalMap: oakN, normalScale: new THREE.Vector2(0.35, 0.35),
    clearcoat: 0.35, clearcoatRoughness: 0.32, metalness: 0, vertexColors: true, shadowSide: THREE.BackSide,
  });
  const oakEdgeMat = new THREE.MeshPhysicalMaterial({ color: 0xf2ece6, map: oakTex, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4, vertexColors: true, shadowSide: THREE.BackSide });
  {
    const g = new RoundedBoxGeometry(TOP_L, TOP_T, TOP_D, 3, 0.0028);
    g.translate(0, BODY_H + TOP_T / 2, ZB + TOP_D / 2);
    const top = prep(g), p = top.attributes.position, n = top.attributes.normal, uv = top.attributes.uv, cnt = p.count;
    const col = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i);
      const zf = (z - ZB) / TOP_D, yf = (y - BODY_H) / TOP_T;
      let u = (x + TOP_L / 2) / TOP_L, v = zf, c = 1;
      if (Math.abs(ny) < 0.7) {
        if (Math.abs(nx) > 0.7) { u = x > 0 ? 0.999 - yf * 0.02 : 0.001 + yf * 0.02; c = 0.86; }
        else { v = zf > 0.5 ? 0.968 + yf * 0.031 : 0.001 + yf * 0.03; c = 0.94; }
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
    const base = new THREE.LatheGeometry(prof, 28); base.rotateX(Math.PI / 2);
    const knobs = [];
    for (const [x, y, dz] of [[-0.53, 0.40, 0], [0.53, 0.40, 0.0009], [-0.2275, 0.21, 0], [0.2275, 0.21 - 0.0008, 0]]) knobs.push(prep(base.clone().translate(x, y, ZF + dz)));
    const chrome = new THREE.MeshStandardMaterial({ color: 0xc9c9c6, metalness: 1, roughness: 0.24 });
    group.add(new THREE.Mesh(mergeGeometries(knobs), chrome));
  }

  // ------------------------------------------------------------------ cables over the back edge
  {
    const cab = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5 });
    const ytop = BODY_H + TOP_T, r = 0.0026;
    const mk = (pts, rad) => prep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), 60, rad, 6, false));
    const c1 = mk([[-0.31, 0.04, ZB + 0.010], [-0.305, 0.3, ZB + 0.009], [-0.30, ytop - 0.014, ZB - 0.0025], [-0.30, ytop + 0.0004, ZB - 0.0022], [-0.299, ytop + r, ZB + 0.008], [-0.297, ytop + r, ZB + 0.03],
      [-0.285, ytop + r, ZB + 0.065], [-0.25, ytop + r, ZB + 0.085], [-0.20, ytop + r, ZB + 0.088], [-0.16, ytop + r, ZB + 0.083]], r);
    const c2 = mk([[0.36, 0.04, ZB + 0.012], [0.352, 0.3, ZB + 0.010], [0.345, ytop - 0.014, ZB - 0.002], [0.345, ytop + 0.0003, ZB - 0.0018], [0.344, ytop + 0.0022, ZB + 0.007], [0.343, ytop + 0.0022, ZB + 0.025],
      [0.35, ytop + 0.0022, ZB + 0.05], [0.375, ytop + 0.0022, ZB + 0.062], [0.405, ytop + 0.0022, ZB + 0.058]], 0.0022);
    const plug1 = prep(new RoundedBoxGeometry(0.032, 0.010, 0.013, 2, 0.003).rotateY(0.1).translate(-0.145, ytop + 0.005, ZB + 0.0815));
    const plug2 = prep(new RoundedBoxGeometry(0.02, 0.0065, 0.009, 2, 0.002).rotateY(0.12).translate(0.414, ytop + 0.0033, ZB + 0.057));
    group.add(new THREE.Mesh(mergeGeometries([c1, c2, plug1, plug2]), cab));
  }

  // ------------------------------------------------------------------ soft contact/AO shadow on the floor
  {
    const c = canvas(512, 128), g = c.getContext('2d');
    const rg = g.createLinearGradient(0, 0, 0, 128);
    g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 18; i++) { const k = i / 18; g.fillStyle = `rgba(0,0,0,${0.05})`; const m = 4 + k * 26; g.beginPath(); g.roundRect(m * 1.2, m, 512 - m * 2.4, 128 - m * 2, 20); g.fill(); }
    const t = new THREE.CanvasTexture(c);
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: t, transparent: true, opacity: 0.7, depthWrite: false });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.99, 0.45), m);
    decal.rotation.x = -Math.PI / 2; decal.position.set(0, 0.0007, -0.004);
    decal.customDepthMaterial = new THREE.MeshDepthMaterial({ transparent: true, opacity: 0, alphaTest: 0.5 });
    decal.renderOrder = -1;
    group.add(decal);
  }

  return group;
}
