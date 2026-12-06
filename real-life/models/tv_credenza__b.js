// Low "Provence / country" TV credenza: warm cream painted MDF body with framed-panel
// doors at both ends, two open AV niches with a drawer below each, corner posts running
// down into strongly flared S-curve feet, a shallow arched apron, and a thick honey
// light-oak top. Units: metres, front faces +z, bottom on y = 0, centred on x = 0 / z = 0.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'tv_credenza';

  // ------------------------------------------------------------------ dimensions
  const TOP_L = 2.05, TOP_D = 0.475, TOP_T = 0.04;
  const BODY_H = 0.555;                // floor to underside of top
  const ZB = -0.2375;                  // back plane (flush with top back)
  const ZF = 0.1975;                   // face-frame front plane (4 cm under the top's front)
  const FT = 0.02;                     // face-frame thickness
  const XO = 0.98;                     // carcass half length
  const POST = 0.06;
  // bay edges (left to right)
  const xs = [-0.98, -0.92, -0.548, -0.518, -0.015, 0.015, 0.518, 0.548, 0.92, 0.98];
  const Y_BOT0 = 0.08, Y_BOT1 = 0.10, Y_MID0 = 0.285, Y_MID1 = 0.31, Y_TOP0 = 0.525;
  const KD = [[-0.606, 0.437], [0.606, 0.437], [-0.2665, 0.1925], [0.2665, 0.1925]]; // knob centres (doors, drawers)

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
  const rbox = (x0, x1, y0, y1, z0, z1, r = 0.0045, seg = 3) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return prep(g);
  };

  // Rectangular loft: a profile [inset o, height z] swept round a w x h rectangle with
  // mitred corners (doors, drawer fronts, side fields). Points flagged `hard` split normals.
  function loftRect(w, h, prof, back = true) {
    const pos = [], nor = [], hw = w / 2, hh = h / 2;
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
  // Atlas: top half = front projection (x in [-1,1] -> u, y in [0,0.6] -> v), bottom half = sides / everything else.
  const PW = 2048, PH = 1024;
  const FP = (x, y) => [(x + 1) * 1024, 512 - (y / 0.6) * 512];
  const SP = (z, y) => [(z + 1) * 1024, 1024 - (y / 0.6) * 512]; // side projection (bottom half)
  const paintC = canvas(PW, PH), pctx = paintC.getContext('2d');
  {
    const img = pctx.createImageData(PW, PH), d = img.data;
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      // broad warm/cool cloudiness of a rolled-on satin coat + fine stipple
      const m = (fbm(x / 220, y / 220, 3) - 0.5) * 0.05 + (fbm(x / 40, y / 40, 2) - 0.5) * 0.018 + (vnoise(x / 3, y / 3) - 0.5) * 0.012;
      const warm = (fbm(x / 300 + 7, y / 300, 2) - 0.5) * 0.04;
      const i = (y * PW + x) * 4;
      d[i] = clamp(240 * (1 + m + warm * 0.3), 0, 255); d[i + 1] = clamp(230 * (1 + m), 0, 255); d[i + 2] = clamp(209 * (1 + m * 1.1 - warm * 0.6), 0, 255); d[i + 3] = 255;
    }
    pctx.putImageData(img, 0, 0);
    const g = pctx;
    // faint vertical brush/roller streaks
    for (let i = 0; i < 900; i++) {
      const x = rnd() * PW, y = rnd() * PH, len = 30 + rnd() * 160;
      g.strokeStyle = `rgba(${rnd() < 0.5 ? '255,250,240' : '150,135,110'},${0.02 + rnd() * 0.035})`; g.lineWidth = 2 + rnd() * 6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, y + len); g.stroke();
    }
    // frieze: faint yellowing + soft shadow line right under the oak overhang
    let [fx0, fy0] = FP(-1, 0.555), [fx1, fy1] = FP(1, 0.49);
    let gr = g.createLinearGradient(0, fy0, 0, fy1); gr.addColorStop(0, 'rgba(120,95,55,0.26)'); gr.addColorStop(0.25, 'rgba(190,160,90,0.10)'); gr.addColorStop(1, 'rgba(200,170,100,0.0)');
    g.fillStyle = gr; g.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
    // grime and shoe scuffs along the feet and the apron (lower 12 cm), front and sides
    const scuffs = (P, xa, xb, feet, n) => {
      for (let i = 0; i < n; i++) {
        const nearFoot = rnd() < 0.45, side = rnd() < 0.5 ? -1 : 1;
        const x = nearFoot ? side * feet[0] + (rnd() - 0.5) * feet[1] : xa + rnd() * (xb - xa), y = Math.pow(rnd(), 2.2) * 0.12;
        const [px, py] = P(x, y), len = 3 + rnd() * 22, a = rnd() * 0.6 - 0.3;
        g.strokeStyle = `rgba(${60 + rnd() * 40},${56 + rnd() * 35},${52 + rnd() * 30},${0.04 + rnd() * 0.10})`; g.lineWidth = 0.8 + rnd() * 2;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); g.stroke();
      }
    };
    scuffs(FP, -0.92, 0.92, [0.96, 0.1], 220);
    scuffs(SP, -0.24, 0.24, [0.2, 0.08], 120);
    for (const [P, a, b] of [[FP, 0, 0.14], [SP, 0, 0.14]]) {
      gr = g.createLinearGradient(0, P(0, a)[1], 0, P(0, b)[1]); gr.addColorStop(0, 'rgba(105,95,80,0.22)'); gr.addColorStop(1, 'rgba(105,95,80,0)');
      g.fillStyle = gr; g.fillRect(P === FP ? 0 : 0, P(0, b)[1], PW, P(0, a)[1] - P(0, b)[1]);
    }
    // worn top edge of the bottom rail (toe kicks): greyish smudges along y ~ 0.09-0.10
    for (let i = 0; i < 60; i++) {
      const [px, py] = FP(-0.9 + rnd() * 1.8, 0.088 + rnd() * 0.012);
      g.fillStyle = `rgba(95,88,78,${0.04 + rnd() * 0.06})`; g.beginPath(); g.ellipse(px, py, 4 + rnd() * 16, 1 + rnd() * 2.5, 0, 0, 7); g.fill();
    }
    // greyish finger-grime halos around the knobs
    for (const [kx, ky] of KD) {
      const [px, py] = FP(kx, ky); const rg = g.createRadialGradient(px, py, 4, px, py, 50);
      rg.addColorStop(0, 'rgba(95,88,78,0.20)'); rg.addColorStop(0.5, 'rgba(105,98,88,0.08)'); rg.addColorStop(1, 'rgba(105,98,88,0)');
      g.fillStyle = rg; g.beginPath(); g.ellipse(px, py, 56, 42, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(90,82,72,${0.03 + rnd() * 0.06})`; g.beginPath(); g.ellipse(px + (rnd() - 0.5) * 64, py + (rnd() - 0.5) * 44, 3 + rnd() * 6, 2 + rnd() * 4, rnd() * 3, 0, 7); g.fill(); }
    }
    // small kid's ballpoint scribble on the left door's upper area (abstract loops, no text)
    {
      const [cx, cy] = FP(-0.82, 0.462); g.strokeStyle = 'rgba(40,45,85,0.5)'; g.lineWidth = 1.1; g.lineCap = 'round';
      g.beginPath(); let px = cx, py = cy; g.moveTo(px, py);
      for (let i = 0; i < 46; i++) { const t = i * 0.55; px = cx + Math.cos(t) * (6 + i * 0.35) + i * 0.6; py = cy + Math.sin(t * 1.3) * (5 + i * 0.12); g.lineTo(px, py); }
      g.stroke(); g.globalAlpha = 0.35; g.beginPath(); g.moveTo(cx + 34, cy - 6); g.quadraticCurveTo(cx + 44, cy + 14, cx + 22, cy + 18); g.stroke(); g.globalAlpha = 1;
    }
    // hairline paint cracks at a couple of rail/stile joints, darker hairlines at joints
    const crack = (x, y, dir, n) => { let [px, py] = FP(x, y); g.strokeStyle = 'rgba(120,110,95,0.5)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(px, py); for (let i = 0; i < n; i++) { px += dir[0] * (2 + rnd() * 2) + (rnd() - 0.5) * 1.5; py += dir[1] * (2 + rnd() * 2) + (rnd() - 0.5) * 1.5; g.lineTo(px, py); } g.stroke(); };
    crack(xs[3], Y_TOP0, [0, 1], 9); crack(xs[6], Y_BOT1, [0, -1], 7); crack(0.015, Y_MID1, [1, 0.2], 6);
    g.strokeStyle = 'rgba(140,128,110,0.45)'; g.lineWidth = 0.8;
    for (const x of xs.slice(1, -1)) for (const [ya, yb] of [[Y_TOP0, 0.555], [0.06, Y_BOT1]]) { const [px, p0] = FP(x, ya), [, p1] = FP(x, yb); g.beginPath(); g.moveTo(px, p0); g.lineTo(px, p1); g.stroke(); }
    for (const x of [xs[3], xs[4], xs[5], xs[6]]) { const [px, p0] = FP(x, Y_MID0), [, p1] = FP(x, Y_MID1); g.beginPath(); g.moveTo(px, p0); g.lineTo(px, p1); g.stroke(); }
    // soft occlusion in the cove of the door panels and around the shadow reveals
    const pxm = 1024;
    const softRect = (x0, x1, y0, y1, w, a, col = '85,74,60') => {
      for (let k = 0; k < 12; k++) { const e = (k / 12) * w; const [ax, ay] = FP(x0 + e, y1 - e), [bx, by] = FP(x1 - e, y0 + e);
        g.strokeStyle = `rgba(${col},${a * Math.pow(1 - k / 12, 2)})`; g.lineWidth = Math.max(1, w * pxm / 12); g.strokeRect(ax, ay, bx - ax, by - ay); }
    };
    for (const [x0, x1] of [[xs[1], xs[2]], [xs[7], xs[8]]]) softRect(x0 + 0.0036 + 0.0765, x1 - 0.0036 - 0.0765, Y_BOT1 + 0.0036 + 0.0765, Y_TOP0 - 0.0036 - 0.0765, 0.03, 0.34);
    for (const [x0, x1, top] of [[xs[1], xs[2], Y_TOP0], [xs[7], xs[8], Y_TOP0], [xs[3], xs[4], Y_MID0], [xs[5], xs[6], Y_MID0]]) {
      softRect(x0 - 0.006, x1 + 0.006, Y_BOT1 - 0.006, top + 0.006, 0.012, 0.16); // frame side of the reveal
      softRect(x0 + 0.003, x1 - 0.003, Y_BOT1 + 0.003, top - 0.003, 0.01, 0.12); // door edge side
    }
    // directional reveal shading: the door/drawer's top edge sits in the frame's shadow, lower frame lip catches light
    for (const [x0, x1, top] of [[xs[1], xs[2], Y_TOP0], [xs[7], xs[8], Y_TOP0], [xs[3], xs[4], Y_MID0], [xs[5], xs[6], Y_MID0]]) {
      const [ax, ay] = FP(x0, top - 0.0035), [bx, by] = FP(x1, top - 0.02);
      let q = g.createLinearGradient(0, ay, 0, by); q.addColorStop(0, 'rgba(80,68,52,0.32)'); q.addColorStop(1, 'rgba(80,68,52,0)'); g.fillStyle = q; g.fillRect(ax, ay, bx - ax, by - ay);
      const [cx0, cy0] = FP(x0, Y_BOT1 - 0.0005), [cx1, cy1] = FP(x1, Y_BOT1 - 0.008);
      q = g.createLinearGradient(0, cy0, 0, cy1); q.addColorStop(0, 'rgba(255,252,244,0.35)'); q.addColorStop(1, 'rgba(255,252,244,0)'); g.fillStyle = q; g.fillRect(cx0, cy1, cx1 - cx0, cy0 - cy1);
    }
    // niche openings: a touch of occlusion on the frame lip around them
    for (const [x0, x1] of [[xs[3], xs[4]], [xs[5], xs[6]]]) softRect(x0 - 0.004, x1 + 0.004, Y_MID1 - 0.004, Y_TOP0 + 0.004, 0.008, 0.10);
    // soft shadow band under the oak overhang
    gr = g.createLinearGradient(0, FP(0, BODY_H)[1], 0, FP(0, BODY_H - 0.04)[1]); gr.addColorStop(0, 'rgba(70,58,42,0.34)'); gr.addColorStop(1, 'rgba(70,58,42,0)');
    g.fillStyle = gr; g.fillRect(0, FP(0, BODY_H)[1], PW, FP(0, BODY_H - 0.04)[1] - FP(0, BODY_H)[1]);
    gr = g.createLinearGradient(0, SP(0, BODY_H)[1], 0, SP(0, BODY_H - 0.04)[1]); gr.addColorStop(0, 'rgba(70,58,42,0.30)'); gr.addColorStop(1, 'rgba(70,58,42,0)');
    g.fillStyle = gr; g.fillRect(0, SP(0, BODY_H)[1], PW, SP(0, BODY_H - 0.04)[1] - SP(0, BODY_H)[1]);
    // a few small paint chips on post edges and the apron (bare MDF showing)
    for (const [cx, cy, r] of [[-0.976, 0.045, 4], [0.922, 0.21, 3], [0.30, 0.062, 3.5], [-0.62, 0.097, 2.5], [0.978, 0.12, 3], [-0.93, 0.02, 3]]) {
      const [px, py] = FP(cx, cy); g.fillStyle = 'rgba(176,150,112,0.85)'; g.beginPath();
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, rr = r * (0.6 + rnd() * 0.6); g.lineTo(px + Math.cos(a) * rr * 1.3, py + Math.sin(a) * rr * 0.8); } g.fill();
      g.strokeStyle = 'rgba(120,100,75,0.4)'; g.lineWidth = 0.6; g.stroke();
    }
  }
  const paintTex = tex(paintC, true);
  let paintN, paintR;
  {
    const w = 1024, h = 512, hf = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) hf[y * w + x] = vnoise(x / 1.8, y / 1.8) * 0.45 + vnoise(x / 4.5, y / 4.5) * 0.4 + vnoise(x / 1.2, y / 14) * 0.25;
    paintN = tex(normalFromHeight(hf, w, h, 1.4), false);
    const rc = canvas(512, 256), rx = rc.getContext('2d'), ri = rx.createImageData(512, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) { const v = 0.46 + (fbm(x / 30, y / 30, 3) - 0.5) * 0.14 + (y < 128 && y > 118 ? 0.06 : 0); const i = (y * 512 + x) * 4; ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = clamp(v * 255, 0, 255); ri.data[i + 3] = 255; }
    rx.putImageData(ri, 0, 0); paintR = tex(rc, false);
  }
  const paintMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: paintTex, normalMap: paintN, normalScale: new THREE.Vector2(0.09, 0.09), roughness: 1.15, roughnessMap: paintR, metalness: 0,
    clearcoat: 0.22, clearcoatRoughness: 0.42, clearcoatNormalMap: paintN, clearcoatNormalScale: new THREE.Vector2(0.12, 0.12), vertexColors: true, shadowSide: THREE.BackSide });
  const gapMat = new THREE.MeshStandardMaterial({ color: 0x2b2723, roughness: 1 });

  // ------------------------------------------------------------------ white carcass pieces
  const white = [];
  const add = (g, tint) => {
    const t = tint || [1 + (rnd() - 0.5) * 0.022, 0, 0]; const k = t[0];
    const r = k * (1 + (rnd() - 0.5) * 0.006), gg = k * (1 + (rnd() - 0.5) * 0.006), b = k * (1 - rnd() * 0.012);
    const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) { c[i] = r; c[i + 1] = gg; c[i + 2] = b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); white.push(g); return g;
  };

  // corner posts that run into strongly flared S-curve (cabriole-like) feet.
  // Straight to ~31 cm, a slight waist, then a concave sweep out and a soft convex roll at the floor.
  const FH = 0.31;
  const flare = (y, A) => {
    if (y >= FH) return 0;
    const t = 1 - y / FH;                        // 0 at flare start, 1 at floor
    const sweep = Math.pow(t, 2.6);              // concave trumpet
    const roll = 1 - 0.10 * smooth(0.9, 1.0, t); // convex tuck right at the floor
    const waist = -0.06 * Math.exp(-Math.pow((t - 0.28) / 0.13, 2)) * smooth(0, 0.12, t);
    return A * (sweep * roll + waist);
  };
  function legGeo(x0, x1, z0, z1, fx, fz, Ax, Az) {
    const ys = [0, 0.0008, 0.0024, 0.0045, 0.007];
    for (let y = 0.010; y < FH; y += 0.008) ys.push(y);
    ys.push(FH, 0.38, 0.45, BODY_H);
    const R = 0.006, rc = 0.011, seg = 4, pos = [], idx = [];
    for (const y of ys) {
      const fX = flare(y, Ax), fZ = flare(y, Az), s = y < R ? R - Math.sqrt(Math.max(0, R * R - (R - y) * (R - y))) : 0;
      const X0 = x0 - (fx < 0 ? fX : 0) + s, X1 = x1 + (fx > 0 ? fX : 0) - s, Z0 = z0 - (fz < 0 ? fZ : 0) + s, Z1 = z1 + (fz > 0 ? fZ : 0) - s;
      const cs = [[X1 - rc, Z1 - rc], [X1 - rc, Z0 + rc], [X0 + rc, Z0 + rc], [X0 + rc, Z1 - rc]];
      for (let k = 0; k < 4; k++) for (let i = 0; i <= seg; i++) { const th = (Math.PI / 2) * (1 - k - i / seg); pos.push(cs[k][0] + Math.cos(th) * rc, y, cs[k][1] + Math.sin(th) * rc); }
    }
    const N = 4 * (seg + 1);
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < N; i++) {
      const a = j * N + i, b = j * N + (i + 1) % N, c = (j + 1) * N + (i + 1) % N, d = (j + 1) * N + i;
      idx.push(a, b, c, a, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const capP = [], capN = [];
    for (let i = 1; i < N - 1; i++) for (const k of [0, i + 1, i]) { capP.push(pos[k * 3], 0, pos[k * 3 + 2]); capN.push(0, -1, 0); }
    const cap = new THREE.BufferGeometry(); cap.setAttribute('position', new THREE.Float32BufferAttribute(capP, 3)); cap.setAttribute('normal', new THREE.Float32BufferAttribute(capN, 3));
    return mergeGeometries([prep(g), prep(cap)]);
  }
  const AX = 0.044, AZ = 0.036;
  add(legGeo(-XO, -XO + POST, ZF - POST, ZF, -1, 1, AX, AZ));
  add(legGeo(XO - POST, XO, ZF - POST, ZF, 1, 1, AX, AZ));
  add(legGeo(-XO, -XO + POST, ZB, ZB + POST, -1, 0, AX, 0));
  add(legGeo(XO - POST, XO, ZB, ZB + POST, 1, 0, AX, 0));

  // apron + bottom rail as one flush board: shallow arched lower edge that sweeps down into the feet
  function skirtGeo(len, archRise, base) {
    const s = new THREE.Shape(), hl = len / 2, n = 90;
    const low = (x) => {
      const t = Math.abs(x) / hl; let y = base + archRise * (1 - t * t);
      const e = hl - Math.abs(x), E = 0.075;
      if (e < E) { const q = 1 - e / E; y -= (base - 0.012) * (1 - Math.sqrt(Math.max(0, 1 - q * q))); } // cove into the foot
      return y;
    };
    s.moveTo(-hl, Y_BOT1);
    for (let i = 0; i <= n; i++) { const x = -hl + (len * i) / n; s.lineTo(x, low(x)); }
    s.lineTo(hl, Y_BOT1); s.lineTo(-hl, Y_BOT1);
    const b = 0.003, g = new THREE.ExtrudeGeometry(s, { depth: FT - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, b); return g;
  }
  { const g = skirtGeo(xs[8] - xs[1] + 0.004, 0.02, 0.034); g.translate(0, 0, ZF - FT); add(prep(g)); }
  for (const sx of [-1, 1]) { const g = skirtGeo((ZF - POST) - (ZB + POST) + 0.004, 0.012, 0.036); g.rotateY(sx * Math.PI / 2); g.translate(sx * (XO - FT + 0.0001) + (sx < 0 ? 0 : 0), 0, ((ZF - POST) + (ZB + POST)) / 2); if (sx < 0) g.translate(-0.0002 + 0 , 0, 0); add(prep(g)); }
  add(rbox(xs[1], xs[8], 0.045, Y_BOT0 + 0.01, ZB + 0.004, ZB + 0.022)); // back plinth

  // face frame
  add(rbox(xs[1] - 0.001, xs[8] + 0.001, Y_TOP0, BODY_H, ZF - FT, ZF, 0.005));             // frieze rail
  for (const i of [2, 4, 6]) add(rbox(xs[i], xs[i + 1], Y_BOT1 - 0.001, Y_TOP0 + 0.001, ZF - FT, ZF, 0.0045)); // stiles
  for (const [a, b] of [[3, 4], [5, 6]]) add(rbox(xs[a] - 0.001, xs[b] + 0.001, Y_MID0, Y_MID1, ZF - FT, ZF, 0.0055)); // middle rails (shelf fronts)

  // carcass panels behind the frame
  const ZI = ZB + 0.022;              // inside face of back panel
  add(rbox(xs[1], xs[8], Y_BOT0 + 0.002, Y_BOT1, ZI, ZF - FT, 0.001));
  for (const [a, b] of [[xs[1], xs[3]], [xs[3], xs[6]], [xs[6], xs[8]]]) add(rbox(a, b, Y_TOP0, BODY_H - 0.002, ZI, ZF - FT, 0.001));
  add(rbox(xs[3], xs[6], Y_MID0, Y_MID1, ZI, ZF - FT, 0.001));                         // niche floors (shelves)
  for (const [a, b] of [[xs[2], xs[3]], [xs[4], xs[5]], [xs[6], xs[7]]]) add(rbox(a, b, Y_BOT1, Y_TOP0, ZI, ZF - FT, 0.001)); // dividers
  for (const [a, b] of [[xs[3], xs[4]], [xs[5], xs[6]]]) add(rbox(a, b, Y_MID1, Y_TOP0, ZI - 0.004, ZI, 0.0005)); // niche back panels (painted)
  add(rbox(xs[3], xs[6], Y_BOT1, Y_MID0, ZI - 0.004, ZI, 0.0005));
  // shelf front lip: a slightly proud, rounded edge-banded nosing on each niche floor

  // side panels: flush frame rails with a recessed field and a soft cove
  for (const sx of [-1, 1]) {
    const zA = ZB + POST, zB = ZF - POST, xo = XO;
    const xr = (a, b) => (sx > 0 ? [a, b] : [-b, -a]);
    add(rbox(...xr(xo - 0.018, xo), 0.462, BODY_H, zA - 0.001, zB + 0.001, 0.003));
    const fh = 0.462 - Y_BOT1, fw = zB - zA;
    const field = loftRect(fw, fh, [[0, -0.016], [0, 0, true], [0.0025, -0.0016], [0.006, -0.0045], [0.009, -0.0062], [0.013, -0.0068, true]], false);
    field.rotateY(sx * Math.PI / 2); field.translate(sx * xo, (Y_BOT1 + 0.462) / 2, (zA + zB) / 2);
    add(field);
    add(rbox(...xr(xo - 0.022, xo - 0.015), Y_BOT1, 0.462, zA, zB, 0.0005));
  }

  // doors: inset framed-panel (country style) with a deep ogee/cove inner moulding
  // 4 mm rounded outer arris, ~56 mm frame face, then a ~16 mm cove dropping 11 mm to the flat panel
  const doorProf = [[0, 0], [0, 0.0140, true], [0.0009, 0.0170], [0.0026, 0.0189], [0.0058, 0.0200], [0.0530, 0.0200], [0.0544, 0.0197], [0.0553, 0.0188],
    [0.0556, 0.0172, true], [0.0558, 0.0162, true], [0.0586, 0.0160], [0.0602, 0.0152], [0.0614, 0.0138], [0.0624, 0.0120], [0.0638, 0.0104], [0.0660, 0.0092],
    [0.0690, 0.0084], [0.0725, 0.0079], [0.0765, 0.0077, true], [0.085, 0.0077]];
  // drawer front: flat field with a broad rounded/ogee edge
  const drawerProf = [[0, 0], [0, 0.0115, true], [0.0010, 0.0146], [0.0028, 0.0167], [0.0055, 0.0180], [0.0090, 0.0187], [0.0125, 0.0190],
    [0.0150, 0.0190, true], [0.018, 0.0190]];
  const cavity = [];
  function insetFront(prof, x0, x1, y0, y1, gaps, tweak) {
    const [gl, gr, gb, gt] = gaps, w = x1 - x0 - gl - gr, h = y1 - y0 - gb - gt;
    const g = loftRect(w, h, prof);
    const T = prof.reduce((m, p) => Math.max(m, p[1]), 0);
    if (tweak.rotY) g.rotateY(tweak.rotY);
    g.translate(x0 + gl + w / 2, y0 + gb + h / 2 + (tweak.dy || 0), ZF - T + (tweak.dz || 0));
    add(g);
    cavity.push(prep(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.004).translate((x0 + x1) / 2, (y0 + y1) / 2, ZF - T - 0.004)));
  }
  insetFront(doorProf, xs[1], xs[2], Y_BOT1, Y_TOP0, [0.0035, 0.0039, 0.0034, 0.0037], {});
  insetFront(doorProf, xs[7], xs[8], Y_BOT1, Y_TOP0, [0.0042, 0.0033, 0.0036, 0.0035], { dz: 0.0010, rotY: 0.0016 }); // sits slightly proud / twisted
  insetFront(drawerProf, xs[3], xs[4], Y_BOT1, Y_MID0, [0.0036, 0.0034, 0.0034, 0.0037], {});
  insetFront(drawerProf, xs[5], xs[6], Y_BOT1, Y_MID0, [0.0033, 0.0038, 0.0027, 0.0046], { dy: -0.0009 }); // drops ~1 mm

  // finely subdivided liners inside the open niches so the baked occlusion falls off into the corners
  function grid(o, u, v, nu, nv) {
    const pos = [], P = (a, b) => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];
    const n = new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).normalize(), nor = [];
    const ga = (i, N) => { const t = i / N; return t * t * (3 - 2 * t) * 0.6 + t * 0.4; };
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
    add(grid([xa, Y_MID1 + e, NZ0], [0, 0, d], [w, 0, 0], 10, 12), tint);  // floor
    add(grid([xa, Y_TOP0 - e, NZ0], [w, 0, 0], [0, 0, d], 12, 10), tint);   // ceiling
    add(grid([xa + e, Y_MID1, NZ0], [0, h, 0], [0, 0, d], 8, 10), tint);    // left wall
    add(grid([xb - e, Y_MID1, NZ0], [0, 0, d], [0, h, 0], 10, 8), tint);    // right wall
    add(grid([xa, Y_MID1, NZ0 + e], [w, 0, 0], [0, h, 0], 12, 8), tint);    // back
  }

  // ------------------------------------------------------------------ merge white, project UVs, bake AO
  const wg = mergeGeometries(white);
  {
    const p = wg.attributes.position, n = wg.attributes.normal, cnt = p.count;
    const uv = new Float32Array(cnt * 2), col = wg.attributes.color.array;
    for (let i = 0; i < cnt; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), nz = n.getZ(i);
      if (nz > 0.6) { uv[i * 2] = (x + 1) / 2; uv[i * 2 + 1] = 0.5 + 0.5 * (y / 0.6); }
      else if (Math.abs(nx) > 0.6) { uv[i * 2] = (z + 1) / 2; uv[i * 2 + 1] = 0.5 * (y / 0.6); }
      else { uv[i * 2] = (x + 1) / 2; uv[i * 2 + 1] = 0.5 * ((z + 0.3) / 0.6) * 0.8 + 0.1; }
      let ao = 1;
      // niche interiors: strong occlusion towards the back and into the corners
      if (Math.abs(x) <= xs[6] + 0.0001 && Math.abs(x) >= 0.0149 && y > Y_MID1 - 0.0005 && y < Y_TOP0 + 0.0005 && z < ZF - FT + 0.0005) {
        const t = clamp((z - ZI) / (ZF - FT - ZI), 0, 1); ao = 0.36 + 0.64 * Math.pow(t, 1.1);
        if (Math.abs(y - Y_TOP0) < 0.0015) ao *= 0.66 + 0.2 * t; // ceiling sees less light
        const yt = clamp((y - Y_MID1) / (Y_TOP0 - Y_MID1), 0, 1); ao *= 1 - 0.18 * yt * (1 - t);
        const xa = x < 0 ? xs[3] : xs[5], xb = x < 0 ? xs[4] : xs[6];
        const corner = (dd) => (dd < 0.0012 ? 1 : 1 - 0.42 * Math.exp(-dd / 0.035));
        ao *= corner(x - xa) * corner(xb - x) * corner(y - Y_MID1) * corner(Y_TOP0 - y) * corner(z - ZI);
      }
      if (Math.abs(x) <= xs[6] && y >= Y_BOT1 - 0.001 && y <= Y_MID0 + 0.001 && z < ZF - 0.03) ao = 0.55; // drawer bay interiors
      if (y < 0.02) ao *= 0.74 + 0.26 * (y / 0.02);
      // inside of the flare/foot meets the apron
      col[i * 3] *= ao; col[i * 3 + 1] *= ao; col[i * 3 + 2] *= ao * 0.98;
    }
    wg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  group.add(new THREE.Mesh(wg, paintMat));
  group.add(new THREE.Mesh(mergeGeometries(cavity), gapMat));

  // cable grommets in each niche back panel: moulded plastic ring + dark hole
  {
    const ringProf = [[0.013, 0], [0.0175, 0], [0.0182, 0.0006], [0.018, 0.0013], [0.017, 0.0017], [0.0138, 0.0017], [0.013, 0.0012], [0.013, -0.012]].map(([r, h]) => new THREE.Vector2(r, h));
    const rg = new THREE.LatheGeometry(ringProf, 32); rg.rotateX(Math.PI / 2);
    const rings = [], holes = [];
    for (const cx of [-0.2665, 0.2665]) {
      const gx = cx + Math.sign(cx) * 0.2, gy = Y_MID1 + 0.026;
      rings.push(prep(rg.clone().translate(gx, gy, NZ0 + e)));
      holes.push(prep(new THREE.CircleGeometry(0.0132, 24).translate(gx, gy, NZ0 - 0.006)));
    }
    group.add(new THREE.Mesh(mergeGeometries(rings), new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.45, metalness: 0 })));
    group.add(new THREE.Mesh(mergeGeometries(holes), new THREE.MeshStandardMaterial({ color: 0x0d0c0b, roughness: 1 })));
  }

  // thin hardboard back with nail rows, a joiner strip and two cable cut-outs
  {
    const BW = 2048, BH = 512, bc = canvas(BW, BH), b = bc.getContext('2d'), img = b.createImageData(BW, BH), d = img.data;
    const bx0 = xs[1], bx1 = xs[8], by0 = 0.088, by1 = BODY_H - 0.026;
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const m = (fbm(x / 60, y / 60, 3) - 0.5) * 0.05 + (vnoise(x / 1.5, y / 1.5) - 0.5) * 0.02;
      const i = (y * BW + x) * 4; d[i] = clamp(226 * (1 + m), 0, 255); d[i + 1] = clamp(219 * (1 + m), 0, 255); d[i + 2] = clamp(204 * (1 + m), 0, 255); d[i + 3] = 255;
    }
    b.putImageData(img, 0, 0);
    // back canvas is viewed from behind: u runs from +x (left on canvas) to -x
    const BP = (x, y) => [(bx1 - x) / (bx1 - bx0) * BW, (1 - (y - by0) / (by1 - by0)) * BH];
    // two sheets meeting at the centre: thin seam + faint edge shading
    { const [sx] = BP(0, 0); b.fillStyle = 'rgba(70,60,48,0.55)'; b.fillRect(sx - 1, 0, 2, BH); const gr = b.createLinearGradient(sx - 14, 0, sx + 14, 0); gr.addColorStop(0, 'rgba(90,80,65,0)'); gr.addColorStop(0.5, 'rgba(90,80,65,0.12)'); gr.addColorStop(1, 'rgba(90,80,65,0)'); b.fillStyle = gr; b.fillRect(sx - 14, 0, 28, BH); }
    // nail rows along the edges and over the dividers/shelves
    const nail = (x, y) => { const [px, py] = BP(x, y); b.fillStyle = 'rgba(60,58,55,0.75)'; b.beginPath(); b.arc(px, py, 1.6, 0, 7); b.fill(); b.fillStyle = 'rgba(120,110,95,0.25)'; b.beginPath(); b.arc(px, py, 3.2, 0, 7); b.fill(); };
    for (let x = bx0 + 0.04; x < bx1 - 0.02; x += 0.12 + rnd() * 0.02) { nail(x, by1 - 0.012); nail(x, by0 + 0.012); nail(x + 0.03, Y_MID0 + 0.012); }
    for (const xd of [bx0 + 0.008, xs[2] + 0.015, -0.0, xs[6] + 0.015, bx1 - 0.008]) for (let y = by0 + 0.06; y < by1 - 0.04; y += 0.11) nail(xd, y);
    // cable cut-outs (rounded rectangles behind each niche)
    for (const cx of [-0.2665, 0.2665]) {
      const [px, py] = BP(cx + Math.sign(cx) * 0.2, Y_MID1 + 0.03), wpx = 0.11 / (bx1 - bx0) * BW, hpx = 0.06 / (by1 - by0) * BH;
      b.fillStyle = '#121010'; b.beginPath(); b.roundRect(px - wpx / 2, py - hpx / 2, wpx, hpx, 10); b.fill();
      b.strokeStyle = 'rgba(150,130,100,0.6)'; b.lineWidth = 1.5; b.stroke();
    }
    // smudges where it was handled / pushed against the wall
    for (let i = 0; i < 14; i++) { b.fillStyle = `rgba(110,100,85,${0.02 + rnd() * 0.03})`; b.beginPath(); b.ellipse(rnd() * BW, rnd() * BH, 10 + rnd() * 40, 6 + rnd() * 20, rnd() * 3, 0, 7); b.fill(); }
    const hbN = (() => { const w = 512, h = 128, hf = new Float32Array(w * h); for (let i = 0; i < w * h; i++) hf[i] = vnoise((i % w) / 1.3, Math.floor(i / w) / 1.3); return tex(normalFromHeight(hf, w, h, 0.9), false); })();
    hbN.wrapS = hbN.wrapT = THREE.RepeatWrapping; hbN.repeat.set(4, 1);
    const hbMat = new THREE.MeshStandardMaterial({ color: 0xfff8ee, map: tex(bc, true), normalMap: hbN, normalScale: new THREE.Vector2(0.12, 0.12), roughness: 0.82, metalness: 0 });
    const hb = new THREE.BoxGeometry(bx1 - bx0, by1 - by0, 0.004).translate((bx0 + bx1) / 2, (by0 + by1) / 2, ZB + 0.008);
    group.add(new THREE.Mesh(prep(hb), hbMat));
    // painted rear frame rails visible around the hardboard (top rail under the oak, plinth below)
    const rear = [rbox(bx0 - 0.002, bx1 + 0.002, by1 - 0.0005, BODY_H, ZB, ZB + 0.018, 0.004), rbox(bx0 - 0.002, bx1 + 0.002, 0.045, by0 + 0.0005, ZB, ZB + 0.018, 0.004)];
    const rg = mergeGeometries(rear.map((q) => { const c = new Float32Array(q.attributes.position.count * 3).fill(0.93); q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q; }));
    group.add(new THREE.Mesh(rg, paintMat));
  }

  // ------------------------------------------------------------------ AV gear living in the niches
  // left: a full-size black AV receiver; right: a slim player with a small router on top. Cables run to the grommets.
  {
    const faceTex = (w, h, kind) => {
      const W = 768, H = Math.round(W * h / w), c = canvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // horizontally brushed dark anodised aluminium
        const v = 30 + (vnoise(x / 60, y * 3.1) - 0.5) * 10 + (vnoise(x / 4, y * 1.7) - 0.5) * 7 + (fbm(x / 120, y / 40, 2) - 0.5) * 6;
        const i = (y * W + x) * 4; d[i] = v; d[i + 1] = v; d[i + 2] = v + 1; d[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      const px = (m) => (m / w) * W;
      if (kind === 'rx') {
        g.fillStyle = '#060707'; g.beginPath(); g.roundRect(px(0.13), H * 0.22, px(0.17), H * 0.24, 6); g.fill();       // display window
        g.fillStyle = 'rgba(70,150,190,0.55)'; g.fillRect(px(0.145), H * 0.31, px(0.07), H * 0.03); g.fillRect(px(0.23), H * 0.31, px(0.025), H * 0.03);
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(px(0.13), H * 0.22, px(0.17), H * 0.04);
        g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, H * 0.70); g.lineTo(W, H * 0.70); g.stroke();  // lower flap seam
        g.strokeStyle = 'rgba(120,120,120,0.18)'; g.beginPath(); g.moveTo(0, H * 0.705 + 2); g.lineTo(W, H * 0.705 + 2); g.stroke();
        for (let k = 0; k < 6; k++) { g.fillStyle = '#111'; g.beginPath(); g.arc(px(0.14 + k * 0.028), H * 0.58, 5, 0, 7); g.fill(); g.fillStyle = 'rgba(160,160,160,0.25)'; g.beginPath(); g.arc(px(0.14 + k * 0.028) - 1, H * 0.58 - 1, 2, 0, 7); g.fill(); }
        g.fillStyle = '#0b0b0b'; g.beginPath(); g.arc(px(0.03), H * 0.84, 6, 0, 7); g.fill();   // headphone jack
        g.fillStyle = 'rgba(200,40,30,0.8)'; g.beginPath(); g.arc(px(0.03), H * 0.3, 2.5, 0, 7); g.fill(); // standby led
      } else if (kind === 'pl') {
        g.fillStyle = '#070707'; g.fillRect(px(0.03), H * 0.30, px(0.22), H * 0.10);        // disc tray slot
        g.fillStyle = '#050606'; g.beginPath(); g.roundRect(px(0.29), H * 0.3, px(0.09), H * 0.35, 4); g.fill();
        for (let k = 0; k < 3; k++) { g.fillStyle = '#111'; g.beginPath(); g.arc(px(0.32 + k * 0.03), H * 0.82, 4, 0, 7); g.fill(); }
      } else {
        for (let k = 0; k < 5; k++) { g.fillStyle = k < 3 ? 'rgba(110,220,120,0.9)' : 'rgba(255,255,255,0.15)'; g.beginPath(); g.arc(px(0.03 + k * 0.022), H * 0.5, 3, 0, 7); g.fill(); }
      }
      return tex(c, true);
    };
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x141414, metalness: 0.55, roughness: 0.48 });
    const plasticMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1b, metalness: 0, roughness: 0.38 });
    const knobMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.9, roughness: 0.32 });
    const bodies = [], plastics = [], knobsG = [];
    const zFront = NZ1 - 0.03;
    const device = (cx, y0, w, h, dp, kind, zf, list) => {
      const g = new RoundedBoxGeometry(w, h, dp, 2, 0.003); g.translate(cx, y0 + h / 2, zf - dp / 2); list.push(prep(g));
      const fm = new THREE.MeshStandardMaterial({ map: faceTex(w, h, kind), metalness: kind === 'rt' ? 0 : 0.6, roughness: kind === 'rt' ? 0.4 : 0.42 });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.004, h - 0.004).translate(cx, y0 + h / 2, zf + 0.0004), fm); group.add(face);
      for (const sx of [-1, 1]) for (const dz of [0.04, dp - 0.04]) bodies.push(prep(new THREE.CylinderGeometry(0.014, 0.016, y0 - Y_MID1 + 0.001, 12).translate(cx + sx * (w / 2 - 0.05), (Y_MID1 + y0) / 2, zf - dz)));
    };
    // receiver
    const rxX = -0.2665 + 0.004, rxW = 0.435, rxH = 0.152, rxY = Y_MID1 + 0.014;
    device(rxX, rxY, rxW, rxH, 0.335, 'rx', zFront, bodies);
    const vk = new THREE.CylinderGeometry(0.023, 0.024, 0.018, 36); vk.rotateX(Math.PI / 2);
    knobsG.push(prep(vk.clone().translate(rxX + rxW / 2 - 0.07, rxY + rxH * 0.62, zFront + 0.009)));
    const ik = new THREE.CylinderGeometry(0.015, 0.016, 0.014, 28); ik.rotateX(Math.PI / 2);
    knobsG.push(prep(ik.clone().translate(rxX - rxW / 2 + 0.05, rxY + rxH * 0.62, zFront + 0.007)));
    // player + router
    const plX = 0.2665 - 0.01, plY = Y_MID1 + 0.01, plH = 0.062;
    device(plX, plY, 0.43, plH, 0.30, 'pl', zFront - 0.012, bodies);
    const rtW = 0.21, rtH = 0.034, rtY = plY + plH + 0.006;
    device(plX + 0.05, rtY, rtW, rtH, 0.15, 'rt', zFront - 0.06, plastics);
    for (const dx of [-0.08, 0.08]) { const a = new THREE.CylinderGeometry(0.005, 0.0065, 0.12, 10); a.rotateZ(dx * 0.6); a.translate(plX + 0.05 + dx, rtY + rtH / 2 + 0.06, zFront - 0.06 - 0.15 - 0.004); plastics.push(prep(a)); }
    group.add(new THREE.Mesh(mergeGeometries(bodies), bodyMat));
    group.add(new THREE.Mesh(mergeGeometries(plastics), plasticMat));
    group.add(new THREE.Mesh(mergeGeometries(knobsG), knobMat));
    // cables: from the back of each device, sagging over the niche floor, into the grommet
    const cab = [], cabMat = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.55, metalness: 0 });
    const zBackRx = zFront - 0.335, zBackPl = zFront - 0.012 - 0.30;
    const tube = (pts, r) => cab.push(prep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 30, r, 6, false)));
    const gL = [-0.2665 - 0.2, Y_MID1 + 0.026, NZ0 - 0.01], gR = [0.2665 + 0.2, Y_MID1 + 0.026, NZ0 - 0.01];
    for (const [k, r] of [[0, 0.0035], [1, 0.0025], [2, 0.0045], [3, 0.0022]]) {
      const sx = rxX - 0.15 + k * 0.08, sy = rxY + 0.03 + k * 0.025;
      tube([[sx, sy, zBackRx], [sx - 0.01, sy - 0.01, zBackRx - 0.025], [sx - 0.03 - k * 0.01, Y_MID1 + r + 0.001, zBackRx - 0.04], [gL[0] + 0.03 + k * 0.006, Y_MID1 + r + 0.002, NZ0 + 0.02], [gL[0] + k * 0.004, gL[1] - 0.004 + k * 0.003, gL[2] + 0.01], [gL[0], gL[1], ZB + 0.012]], r);
    }
    for (const [k, r] of [[0, 0.003], [1, 0.0022], [2, 0.004]]) {
      const sx = plX + 0.1 - k * 0.06, sy = (k === 2 ? rtY + 0.015 : plY + 0.03);
      const zb = k === 2 ? zFront - 0.06 - 0.15 : zBackPl;
      tube([[sx, sy, zb], [sx + 0.01, sy - 0.005, zb - 0.02], [sx + 0.04, Y_MID1 + r + 0.001, NZ0 + 0.03 + k * 0.01], [gR[0] - 0.03 - k * 0.005, Y_MID1 + r + 0.002, NZ0 + 0.015], [gR[0], gR[1], gR[2] + 0.01], [gR[0], gR[1], ZB + 0.012]], r);
    }
    // a cable from the left receiver across into the right niche through the divider gap (HDMI to the TV via the back)
    group.add(new THREE.Mesh(mergeGeometries(cab), cabMat));
    // dust shadow / occlusion under the devices on the niche floor
    const sc = canvas(128, 128), sg = sc.getContext('2d'); sg.filter = 'blur(7px)'; sg.fillStyle = '#fff'; sg.fillRect(16, 16, 96, 96);
    const sm = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: new THREE.CanvasTexture(sc), transparent: true, opacity: 0.55, depthWrite: false });
    const pads = [new THREE.PlaneGeometry(rxW + 0.04, 0.34 + 0.04).rotateX(-Math.PI / 2).translate(rxX, Y_MID1 + 0.0012, zFront - 0.335 / 2), new THREE.PlaneGeometry(0.47, 0.34).rotateX(-Math.PI / 2).translate(plX, Y_MID1 + 0.0012, zFront - 0.012 - 0.15)];
    group.add(new THREE.Mesh(mergeGeometries(pads), sm));
  }

  // ------------------------------------------------------------------ oak top
  // glued-up solid light oak: three boards across the depth, long flat-sawn grain with cathedrals
  const OW = 4096, OH = 1024;
  const oakC = canvas(OW, OH), oakR = canvas(2048, 512);
  const boards = [{ z0: 0, z1: 0.112, tone: 0.05, f: 120, ph: 0.3, cz: 0.06, hue: 0.02 }, { z0: 0.112, z1: 0.231, tone: -0.07, f: 165, ph: 0.71, cz: 0.17, hue: -0.03 },
    { z0: 0.231, z1: 0.352, tone: 0.025, f: 95, ph: 0.12, cz: 0.29, hue: 0.035 }, { z0: 0.352, z1: 0.476, tone: -0.025, f: 140, ph: 0.52, cz: 0.415, hue: -0.01 }];
  const boardOf = (zm) => (zm < boards[0].z1 ? 0 : zm < boards[1].z1 ? 1 : zm < boards[2].z1 ? 2 : 3);
  // shared wood colour function (also used for the edge band texture)
  const oakColour = (xm, zm, out) => {
    const bi = boardOf(zm), B = boards[bi];
    const warp = (fbm(xm * 0.35 + bi * 5, zm * 2.4, 3) - 0.5) * 3.2 + (vnoise(xm * 2.2 + bi, zm * 30) - 0.5) * 0.6;
    let R = (zm - B.z0) * B.f + warp + B.ph * 10;
    // cathedral arches: rings bulge into long pointed arcs
    const cats = [[[0.35, 1], [1.55, -1]], [[1.1, 1], [0.45, -1], [1.85, 1]], [[0.8, -1], [1.62, 1]], [[0.25, 1], [1.25, -1]]][bi];
    for (const [xa, s] of cats) {
      const dx = (xm - xa) * s, ramp = smooth(-0.05, 0.5, dx) * (1 - smooth(0.6, 1.1, dx));
      if (ramp > 0) R += s * 9.0 * ramp * Math.exp(-Math.pow((zm - B.cz) / 0.045, 2));
    }
    const t = R - Math.floor(R);
    const late = smooth(0.55, 0.82, t) * (1 - smooth(0.88, 1.0, t));
    const amp = 0.45 + 0.55 * fbm(xm * 1.2 + 3 + bi, zm * 6, 2);
    // fine straight streaks running the full length
    const st = vnoise(xm * 1.6 + bi * 9, zm * 700), streak = smooth(0.62, 0.9, st) * 0.55;
    const tone = (fbm(xm * 0.7 + 11, zm * 3.5, 3) - 0.5) * 0.09 + B.tone + (vnoise(xm * 0.3, bi * 3.3) - 0.5) * 0.04;
    let r = 214, g = 146, b = 74;                         // early wood: saturated honey
    const k = clamp(late * amp * 0.62 + streak * 0.28, 0, 1);
    r += (160 - r) * k; g += (92 - g) * k; b += (40 - b) * k;  // late wood: amber-brown
    r *= 1 + tone + B.hue * 0.5; g *= 1 + tone * 1.08; b *= 1 + tone * 1.3 - B.hue;
    const pn = vnoise(xm * 80, zm * 2200 + Math.floor(xm * 5) * 13.1);
    let pore = 0;
    if (pn > 0.7) { pore = (pn - 0.7) / 0.3 * ((1 - late) * 0.5 + 0.5) * 0.26; r *= 1 - pore; g *= 1 - pore * 1.15; b *= 1 - pore * 1.4; }
    const rn = vnoise(xm * 240, zm * 650);
    if (rn > 0.95) { const q = (rn - 0.95) / 0.05 * 0.16; r *= 1 + q * 0.4; g *= 1 + q * 0.4; b *= 1 + q * 0.3; } // silvery ray flecks
    // slight desaturation toward warm grey
    const L = (r + g + b) / 3; r += (L - r) * 0.02; g += (L - g) * 0.02; b += (L - b) * 0.02;
    out[0] = r; out[1] = g; out[2] = b; return k * 0.7 + pore * 2;
  };
  let oakN;
  {
    const ctx = oakC.getContext('2d'), img = ctx.createImageData(OW, OH), d = img.data;
    const hw = 1024, hh = 256, hf = new Float32Array(hw * hh), c3 = [0, 0, 0];
    for (let py = 0; py < OH; py++) {
      const zm = (1 - (py + 0.5) / OH) * TOP_D; // 0 = back, 0.475 = front
      for (let px = 0; px < OW; px++) {
        const xm = (px + 0.5) / OW * TOP_L;
        const hgt = oakColour(xm, zm, c3);
        // board seams: faint glue line + tiny shading
        let s = 1; for (const bz of [boards[0].z1, boards[1].z1, boards[2].z1]) { const dz = Math.abs(zm - bz); if (dz < 0.0012) s *= 0.9 + 0.1 * dz / 0.0012; }
        // lighter, sun-touched front edge zone
        const fe = -smooth(0.455, 0.475, zm) * 0.06;
        const i = (py * OW + px) * 4;
        d[i] = clamp(c3[0] * s * (1 + fe), 0, 255); d[i + 1] = clamp(c3[1] * s * (1 + fe), 0, 255); d[i + 2] = clamp(c3[2] * s * (1 + fe * 0.8), 0, 255); d[i + 3] = 255;
        if ((px & 3) === 0 && (py & 3) === 0) hf[(py >> 2) * hw + (px >> 2)] = -hgt * 0.7 - (s < 1 ? (1 - s) * 4 : 0);
      }
    }
    ctx.putImageData(img, 0, 0);
    let gr = ctx.createLinearGradient(0, OH, 0, OH * 0.72); gr.addColorStop(0, 'rgba(150,110,70,0.06)'); gr.addColorStop(1, 'rgba(205,195,180,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, OH * 0.72, OW, OH * 0.28);
    oakN = tex(normalFromHeight(hf, hw, hh, 2.6), false);

    const rc = oakR.getContext('2d'), RW = 2048, RH = 512;
    const rimg = rc.createImageData(RW, RH), rd = rimg.data;
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      const zf = 1 - y / RH;
      let v = 0.40 + (fbm(x / 90, y / 90, 3) - 0.5) * 0.10 + (1 - smooth(0, 0.35, zf)) * 0.14 - smooth(0.9, 1, zf) * 0.07;
      const i = (y * RW + x) * 4; rd[i] = rd[i + 1] = rd[i + 2] = clamp(v * 255, 0, 255); rd[i + 3] = 255;
    }
    rc.putImageData(rimg, 0, 0);
    for (let i = 0; i < 1100; i++) {
      const x = rnd() * RW, y = rnd() * RH, len = 4 + rnd() * 40, a = (rnd() - 0.5) * 0.9 + (rnd() < 0.3 ? Math.PI / 2 : 0);
      rc.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '40,40,40'},${0.05 + rnd() * 0.12})`; rc.lineWidth = 0.5 + rnd() * 0.6;
      rc.beginPath(); rc.moveTo(x, y); rc.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); rc.stroke();
    }
    for (let i = 0; i < 80; i++) {
      const x = rnd() * RW, y = 120 + rnd() * (RH - 160), r = 20 + rnd() * 60;
      rc.strokeStyle = `rgba(230,230,230,${0.03 + rnd() * 0.05})`; rc.lineWidth = 0.6; rc.beginPath(); rc.arc(x, y, r, rnd() * 6, rnd() * 6 + 1.5); rc.stroke();
    }
    for (const [x, y, r] of [[1790, 300, 34], [1835, 268, 33], [1720, 360, 30]]) {
      rc.strokeStyle = 'rgba(255,255,255,0.18)'; rc.lineWidth = 2.5; rc.beginPath(); rc.arc(x, y, r, 0, Math.PI * (1.4 + rnd() * 0.6)); rc.stroke();
      rc.strokeStyle = 'rgba(255,255,255,0.08)'; rc.lineWidth = 6; rc.beginPath(); rc.arc(x, y, r - 2, 0.5, 4.5); rc.stroke();
      ctx.strokeStyle = 'rgba(150,115,70,0.10)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x * 2, y * 2, r * 2, 0.3, 5.2); ctx.stroke();
    }
  }
  // edge texture: front/back edge (u = x along length) with grain lines; ends (end grain) packed in the right strip
  const EW = 4096, EH = 128, edgeC = canvas(EW, EH);
  {
    const ctx = edgeC.getContext('2d'), img = ctx.createImageData(EW, EH), d = img.data, c3 = [0, 0, 0];
    const SPLIT = 3584; // [0,SPLIT) long edge, [SPLIT,EW) end grain
    for (let py = 0; py < EH; py++) for (let px = 0; px < EW; px++) {
      const yf = py / EH, i = (py * EW + px) * 4;
      if (px < SPLIT) {
        const xm = px / SPLIT * TOP_L;
        oakColour(xm, 0.47 - yf * 0.012 + (fbm(xm * 3, yf * 2, 2) - 0.5) * 0.004, c3);
        const k = 0.92 * (1 - 0.08 * Math.pow(Math.abs(yf - 0.5) * 2, 4)); d[i] = c3[0] * k; d[i + 1] = c3[1] * k; d[i + 2] = c3[2] * k;
      } else {
        // end grain: growth-ring arcs and dense pores, a little darker
        const u = (px - SPLIT) / (EW - SPLIT) * TOP_D, v = yf * TOP_T;
        const bi = boardOf(u), B = boards[bi];
        const rr = Math.hypot((u - B.cz) * 1.0, v + 0.06 + bi * 0.02) * 140 + fbm(u * 40, v * 40, 2) * 1.5;
        const t = rr - Math.floor(rr), late = smooth(0.6, 0.85, t) * (1 - smooth(0.9, 1, t));
        const pn = vnoise(u * 900, v * 900) > 0.72 ? 0.12 : 0;
        const k = 0.86 * (1 - late * 0.22 - pn) * (1 + B.tone);
        d[i] = 190 * k; d[i + 1] = 122 * k; d[i + 2] = 60 * k;
      }
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const oakTex = tex(oakC, true), oakRough = tex(oakR, false), edgeTex = tex(edgeC, true);
  const oakMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: oakTex, roughness: 1.15, roughnessMap: oakRough, normalMap: oakN, normalScale: new THREE.Vector2(0.3, 0.3),
    clearcoat: 0.55, clearcoatRoughness: 0.22, sheen: 0.0, metalness: 0, vertexColors: true, shadowSide: THREE.BackSide,
  });
  const oakEdgeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: edgeTex, roughness: 0.48, clearcoat: 0.5, clearcoatRoughness: 0.3, vertexColors: true, shadowSide: THREE.BackSide });
  {
    const RAD = 0.0075;
    const g = new RoundedBoxGeometry(TOP_L, TOP_T, TOP_D, 4, RAD);
    g.translate(0, BODY_H + TOP_T / 2, ZB + TOP_D / 2);
    const top = prep(g), p = top.attributes.position, n = top.attributes.normal, uv = top.attributes.uv, cnt = p.count;
    const col = new Float32Array(cnt * 3);
    // classify per triangle by its average normal so a triangle never mixes mappings
    const faces = [[], []];
    for (let t = 0; t < cnt; t += 3) {
      let ax = 0, ay = 0; for (let q = 0; q < 3; q++) { ax += n.getX(t + q); ay += n.getY(t + q); }
      ax /= 3; ay /= 3;
      const broad = Math.abs(ay) > 0.75, endFace = !broad && Math.abs(ax) > 0.7;
      faces[broad ? 0 : 1].push(t);
      for (let q = 0; q < 3; q++) {
        const i = t + q, x = p.getX(i), y = p.getY(i), z = p.getZ(i), zf = (z - ZB) / TOP_D, yf = clamp((y - BODY_H) / TOP_T, 0, 1);
        let u, v, c = 1;
        if (broad) { u = (x + TOP_L / 2) / TOP_L; v = zf; c = ay < 0 ? 0.8 : 1; }
        else if (endFace) { u = 3584 / 4096 + clamp(zf, 0, 1) * (512 / 4096); v = yf; c = 0.95; }
        else { u = clamp((x + TOP_L / 2) / TOP_L, 0, 1) * (3584 / 4096); v = yf; c = zf > 0.5 ? 1 : 0.85; }
        uv.setXY(i, clamp(u, 0, 1), clamp(v, 0, 1)); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c;
      }
    }
    top.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const A = top.attributes;
    for (const [list, mat] of [[faces[0], oakMat], [faces[1], oakEdgeMat]]) {
      const gg = new THREE.BufferGeometry();
      for (const key of ['position', 'normal', 'uv', 'color']) {
        const src = A[key], sz = src.itemSize, arr = new Float32Array(list.length * 3 * sz);
        list.forEach((t, j) => { for (let q = 0; q < 3 * sz; q++) arr[j * 3 * sz + q] = src.array[t * sz + q]; });
        gg.setAttribute(key, new THREE.BufferAttribute(arr, sz));
      }
      group.add(new THREE.Mesh(gg, mat));
    }
  }

  // ------------------------------------------------------------------ brushed-nickel mushroom knobs
  {
    const prof = [[0.0001, 0], [0.0085, 0], [0.0087, 0.0012], [0.0068, 0.003], [0.0054, 0.0065], [0.0051, 0.0115], [0.0064, 0.015],
      [0.0105, 0.0172], [0.0141, 0.0190], [0.0152, 0.0204], [0.0150, 0.0220], [0.0132, 0.0237], [0.0095, 0.0251], [0.005, 0.0259], [0.0001, 0.0261]]
      .map(([r, h]) => new THREE.Vector2(r, h));
    const base = new THREE.LatheGeometry(prof, 32); base.rotateX(Math.PI / 2);
    const knobs = [];
    for (const [x, y, dz] of [[...KD[0], 0], [...KD[1], 0.001], [...KD[2], 0], [KD[3][0], KD[3][1] - 0.0009, 0]]) knobs.push(prep(base.clone().translate(x, y, ZF + dz)));
    // concentric brushing as a fine radial-ish roughness variation
    const kc = canvas(256, 64), kx = kc.getContext('2d'); kx.fillStyle = '#6a6a6a'; kx.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 64; i++) { kx.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.05 + rnd() * 0.1})`; kx.fillRect(0, i, 256, 1); }
    const nickel = new THREE.MeshStandardMaterial({ color: 0xd8d7d2, metalness: 1, roughness: 0.62, roughnessMap: tex(kc, false), envMapIntensity: 1.2 });
    group.add(new THREE.Mesh(mergeGeometries(knobs), nickel));
  }

  // ------------------------------------------------------------------ soft contact/AO shadow on the floor
  {
    const c = canvas(512, 128), g = c.getContext('2d');
    for (let i = 0; i < 18; i++) { const k = i / 18; g.fillStyle = 'rgba(255,255,255,0.05)'; const m = 4 + k * 26; g.beginPath(); g.roundRect(m * 1.2, m, 512 - m * 2.4, 128 - m * 2, 20); g.fill(); }
    const t = new THREE.CanvasTexture(c);
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: t, transparent: true, opacity: 0.45, depthWrite: false });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.45), m);
    decal.rotation.x = -Math.PI / 2; decal.position.set(0, 0.0007, -0.004);
    decal.renderOrder = -1;
    group.add(decal);
    // small dark contact pads under each foot
    const fc = canvas(64, 64), fg = fc.getContext('2d'), rg = fg.createRadialGradient(32, 32, 4, 32, 32, 31); rg.addColorStop(0, 'rgba(255,255,255,0.8)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    fg.fillStyle = rg; fg.fillRect(0, 0, 64, 64);
    const fm = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: new THREE.CanvasTexture(fc), transparent: true, opacity: 0.3, depthWrite: false });
    const pads = [];
    for (const [x, z] of [[-XO + 0.02, ZF - 0.02], [XO - 0.02, ZF - 0.02], [-XO + 0.02, ZB + 0.05], [XO - 0.02, ZB + 0.05]]) pads.push(new THREE.PlaneGeometry(0.085, 0.085).rotateX(-Math.PI / 2).translate(x, 0.0009, z));
    const pm = new THREE.Mesh(mergeGeometries(pads), fm); pm.renderOrder = -1; group.add(pm);
  }

  return group;
}
