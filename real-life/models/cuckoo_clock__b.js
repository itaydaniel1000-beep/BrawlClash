// Black Forest chalet-style cuckoo clock, carved dark-walnut-stained lime wood.
// Deep pitched roof with carved shingles, set-back gable with cuckoo door and a cream D-topped
// shutter, rounded mid ledge, a dense undercut oak-leaf wreath around a dark wooden dial with
// applied bone numerals and filigree hands, a bowed base platform, two cast-iron pine-cone
// weights on brass link chains (free strands festooned), and a carved-leaf pendulum.
// Units: metres. Back on z = 0, object in +z, centred on x = 0, lowest point y = 0.
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'cuckoo_clock';

  // ------------------------------------------------------------ random + noise
  let seed = 90210;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const rr = (a, b) => a + (b - a) * rnd();
  function makeNoise(s) {
    const P = new Float32Array(65536); let t = s >>> 0;
    for (let i = 0; i < P.length; i++) { t = (t * 1103515245 + 12345) >>> 0; P[i] = ((t >>> 8) & 0xffff) / 65535; }
    return (x, y, px = 256, py = 256) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
      const a = P[(y0 & 255) * 256 + (x0 & 255)], b = P[(y0 & 255) * 256 + (x1 & 255)];
      const c = P[(y1 & 255) * 256 + (x0 & 255)], d = P[(y1 & 255) * 256 + (x1 & 255)];
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
  }
  const fbm = (n, x, y, px, py, oct) => { let s = 0, a = 0.5, f = 1, tot = 0; for (let o = 0; o < oct; o++) { s += a * n(x * f, y * f, px * f, py * f); tot += a; a *= 0.5; f *= 2; } return s / tot; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const frac = (v) => v - Math.floor(v);

  // ------------------------------------------------------------ canvas helpers
  function canvasTex(w, h, fn, srgb) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); const img = ctx.createImageData(w, h); fn(img.data, w, h); ctx.putImageData(img, 0, 0);
    return wrapTex(c, srgb);
  }
  function wrapTex(c, srgb) {
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function normalFromHeight(H, w, h, str) {
    return canvasTex(w, h, (d) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const xl = (x - 1 + w) % w, xr = (x + 1) % w, yu = (y - 1 + h) % h, yd = (y + 1) % h;
        const dx = (H[y * w + xr] - H[y * w + xl]) * str, dy = (H[yu * w + x] - H[yd * w + x]) * str;
        const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
        d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
      }
    }, false);
  }
  function greyTex(R, w, h) {
    return canvasTex(w, h, (d) => { for (let i = 0; i < w * h; i++) { const v = clamp(R[i], 0, 1) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; } }, false);
  }

  // Wood texture set; grain streaks run along v (texture vertical). Tile = 0.2 m.
  function woodSet(base, opt = {}) {
    const W = 512, Hh = 512, n1 = makeNoise(opt.seed || 11), n2 = makeNoise((opt.seed || 11) + 7), n3 = makeNoise((opt.seed || 11) + 13);
    const col = new Float32Array(W * Hh * 3), H = new Float32Array(W * Hh), R = new Float32Array(W * Hh);
    const contrast = opt.contrast ?? 1, rough = opt.rough ?? 0.5;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = y / Hh, i = y * W + x;
      const warp = fbm(n1, u * 4, v * 2, 4, 2, 3);
      const g = fbm(n2, u * 40 + warp * 5, v * 3, 40, 3, 3);
      const ring = 0.5 + 0.5 * Math.sin((u * 18 + warp * 2.2 + g * 0.4) * Math.PI * 2);
      const fine = n3(u * 220, v * 10, 220, 10);
      const mott = fbm(n1, u * 6 + 3.3, v * 6 + 1.7, 6, 6, 3);
      let val = 0.45 * g + 0.3 * ring + 0.25 * fine;
      let k = 1 + contrast * (0.3 * (val - 0.5) + 0.18 * (mott - 0.5));
      if (fine > 0.82) k *= 0.86;                     // tiny open pores
      const warmth = 1 + contrast * 0.06 * (mott - 0.5);
      col[i * 3] = base[0] * k * warmth; col[i * 3 + 1] = base[1] * k; col[i * 3 + 2] = base[2] * k / warmth;
      H[i] = val * 0.7 + fine * 0.3;
      R[i] = rough + 0.1 * (0.5 - val) * contrast + 0.06 * (mott - 0.5);
    }
    const map = canvasTex(W, Hh, (d) => { for (let i = 0; i < W * Hh; i++) { d[i * 4] = clamp(col[i * 3], 0, 255); d[i * 4 + 1] = clamp(col[i * 3 + 1], 0, 255); d[i * 4 + 2] = clamp(col[i * 3 + 2], 0, 255); d[i * 4 + 3] = 255; } }, true);
    return { map, nrm: normalFromHeight(H, W, Hh, opt.nstr ?? 1.6), rough: greyTex(R, W, Hh) };
  }

  // Carved leaf: u across (0..1), v along (0 stem .. 1 tip). V-groove veins + knife facets.
  function leafSet() {
    const W = 256, Hh = 512, n = makeNoise(5);
    const H = new Float32Array(W * Hh), col = new Float32Array(W * Hh * 3), R = new Float32Array(W * Hh);
    const pts = []; for (let k = 0; k < 90; k++) pts.push([rnd() * W, rnd() * Hh, rr(-1, 1) * 0.006, rr(-1, 1) * 0.004]);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = 1 - y / Hh, i = y * W + x, d = Math.abs(u - 0.5);
      let h = 0.45 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
      const mid = Math.max(0, 1 - d / 0.022); h -= 0.32 * mid;
      const p = (v - d * 1.1) * 6.5, f = frac(p), fd = Math.min(f, 1 - f);
      const side = Math.max(0, 1 - fd / 0.05) * clamp((d - 0.03) / 0.03, 0, 1) * (1 - d * 1.4);
      h -= 0.22 * side;
      // nearest facet plane
      let best = 1e9, bp = null;
      for (const q of pts) { const dx = x - q[0], dy = y - q[1], dd = dx * dx + dy * dy; if (dd < best) { best = dd; bp = q; } }
      h += bp[2] * (x - bp[0]) + bp[3] * (y - bp[1]);
      h += 0.04 * n(u * 30, v * 60, 30, 60);
      H[i] = h;
      const groove = Math.max(mid, side);
      const nn = n(u * 8, v * 16, 8, 16);
      const k = (0.9 + 0.2 * nn) * (1 - 0.55 * groove) * (1 + 0.1 * clamp(h * 2, 0, 1));
      col[i * 3] = 76 * k; col[i * 3 + 1] = 46 * k; col[i * 3 + 2] = 30 * k;
      R[i] = 0.6 + 0.22 * groove + 0.06 * (nn - 0.5);
    }
    const map = canvasTex(W, Hh, (d) => { for (let i = 0; i < W * Hh; i++) { d[i * 4] = col[i * 3]; d[i * 4 + 1] = col[i * 3 + 1]; d[i * 4 + 2] = col[i * 3 + 2]; d[i * 4 + 3] = 255; } }, true);
    return { map, nrm: normalFromHeight(H, W, Hh, 9), rough: greyTex(R, W, Hh) };
  }

  // Carving ground: dark-stained lime cut away with overlapping U-gouge scoops (tool marks), tile 0.2 m.
  function groundSet() {
    const W = 512, n = makeNoise(77), n2 = makeNoise(79), H = new Float32Array(W * W), C = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = y / W;
      H[y * W + x] = 0.05 * fbm(n, u * 30, v * 6, 30, 6, 3);
      C[y * W + x] = 0.9 + 0.2 * fbm(n2, u * 50 + 3 * fbm(n, u * 4, v * 4, 4, 4, 2), v * 5, 50, 5, 3);
    }
    for (let k = 0; k < 2600; k++) {
      const cx = rnd() * W, cy = rnd() * W, a = rnd() * Math.PI, L = rr(9, 22), Wd = rr(3.5, 7), dep = rr(0.25, 0.5);
      const ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(L) + 1;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const al = (dx * ca + dy * sa) / L, ac = (-dx * sa + dy * ca) / Wd; const q = al * al + ac * ac; if (q > 1) continue;
        const xi = ((Math.floor(cx) + dx) % W + W) % W, yi = ((Math.floor(cy) + dy) % W + W) % W, j = yi * W + xi;
        const hh = -dep * (1 - ac * ac) * (0.6 + 0.4 * al);     // scoop deepest at the exit end, crisp side walls
        if (hh < H[j]) H[j] = hh; C[j] = Math.min(C[j], 0.82 + 0.25 * (1 - q));
      }
    }
    const map = canvasTex(W, W, (d) => { for (let i = 0; i < W * W; i++) { const k = C[i] * (0.85 + 0.35 * (H[i] + 0.5)); d[i * 4] = clamp(54 * k, 0, 255); d[i * 4 + 1] = clamp(33 * k, 0, 255); d[i * 4 + 2] = clamp(21 * k, 0, 255); d[i * 4 + 3] = 255; } }, true);
    const R = new Float32Array(W * W); for (let i = 0; i < W * W; i++) R[i] = 0.72 - 0.1 * (H[i] + 0.25);
    return { map, nrm: normalFromHeight(H, W, W, 7), rough: greyTex(R, W, W) };
  }

  // Carved shingles for the roof top: rows run along u, stacked along v (towards ridge). Tile 0.2 m.
  function shingleSet() {
    const W = 512, rows = 10, cols = 8, n = makeNoise(31), n2 = makeNoise(37);
    const H = new Float32Array(W * W), col = new Float32Array(W * W * 3), R = new Float32Array(W * W);
    const hash = (a, b) => frac(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
    const shingleAt = (u, vRow, row) => {
      const off = row % 2 ? 0.5 : 0; const su = u * cols + off + 0.18 * (hash(row, 1) - 0.5);
      const ci = Math.floor(su), sx = su - ci; const id = ((ci % cols) + cols) % cols;
      const b = 0.3 * (1 - Math.sqrt(Math.max(0, 1 - (2 * sx - 1) ** 2)));
      return { b, sx, id };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = 1 - y / W, i = y * W + x;
      const rv = v * rows, row = Math.floor(rv), fv = rv - row;
      let s = shingleAt(u, fv, row), h, edge, id, r2 = row, sxv;
      if (fv >= s.b) { h = 1 - 0.55 * (fv - s.b); edge = fv - s.b; id = s.id; sxv = s.sx; }
      else { const s2 = shingleAt(u, fv + 1, row - 1); h = 1 - 0.55 * (fv + 1 - s2.b) - 0.05; edge = fv + 1 - s2.b; id = s2.id; r2 = row - 1; sxv = s2.sx; }
      const side = Math.min(sxv, 1 - sxv); // gap between shingles
      if (side < 0.025) h -= 0.25 * (1 - side / 0.025);
      const gr = fbm(n, u * 60, v * 4, 60, 4, 2);
      h += 0.06 * gr;
      H[i] = h;
      const tint = 0.86 + 0.24 * hash(r2 * 13 + 3, id + 1);
      let k = tint * (0.85 + 0.3 * gr) * (0.55 + 0.45 * clamp(edge * 6, 0, 1));
      if (side < 0.025) k *= 0.6;
      const dust = 0.035 * fbm(n2, u * 10, v * 10, 10, 10, 2);
      col[i * 3] = 50 * k + dust * 120; col[i * 3 + 1] = 30 * k + dust * 110; col[i * 3 + 2] = 19 * k + dust * 95;
      R[i] = 0.62 + 0.12 * (1 - clamp(edge * 6, 0, 1));
    }
    const map = canvasTex(W, W, (d) => { for (let i = 0; i < W * W; i++) { d[i * 4] = col[i * 3]; d[i * 4 + 1] = col[i * 3 + 1]; d[i * 4 + 2] = col[i * 3 + 2]; d[i * 4 + 3] = 255; } }, true);
    return { map, nrm: normalFromHeight(H, W, W, 6), rough: greyTex(R, W, W) };
  }

  // Cream painted shutter: brushed paint, faint boards, grime at edges.
  function creamSet() {
    const W = 256, n = makeNoise(41), col = new Float32Array(W * W * 3), H = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = y / W, i = y * W + x;
      const brush = fbm(n, u * 40, v * 3, 40, 3, 3), blot = fbm(n, u * 5 + 9, v * 5, 5, 5, 3);
      const k = 0.94 + 0.08 * brush - 0.1 * Math.max(0, blot - 0.55);
      col[i * 3] = 217 * k; col[i * 3 + 1] = 201 * k; col[i * 3 + 2] = 160 * k * (0.98 + 0.04 * blot);
      H[i] = brush * 0.5;
    }
    const map = canvasTex(W, W, (d) => { for (let i = 0; i < W * W; i++) { d[i * 4] = clamp(col[i * 3], 0, 255); d[i * 4 + 1] = clamp(col[i * 3 + 1], 0, 255); d[i * 4 + 2] = clamp(col[i * 3 + 2], 0, 255); d[i * 4 + 3] = 255; } }, true);
    return { map, nrm: normalFromHeight(H, W, W, 2) };
  }

  // Dial face: dark wood disc, applied bone roman numerals (strokes), dot track.
  function dialSet() {
    const W = 512, n = makeNoise(53), n2 = makeNoise(59);
    const c = document.createElement('canvas'); c.width = c.height = W; const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = x / W, v = y / W, i = (y * W + x) * 4;
      const g = fbm(n, u * 3, v * 30 + fbm(n2, u * 3, v * 3, 3, 3, 2) * 4, 3, 30, 3);
      const rad = Math.hypot(u - 0.5, v - 0.5) * 2;
      const k = (0.85 + 0.35 * g) * (1.08 - 0.25 * rad * rad);
      img.data[i] = clamp(84 * k, 0, 255); img.data[i + 1] = clamp(54 * k, 0, 255); img.data[i + 2] = clamp(34 * k, 0, 255); img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const hc = document.createElement('canvas'); hc.width = hc.height = W; const hx = hc.getContext('2d');
    hx.fillStyle = '#000'; hx.fillRect(0, 0, W, W);
    const glyphs = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    const gh = 38, rNum = W * 0.355;
    const drawGlyph = (g2, s, color, lw) => {
      g2.strokeStyle = color; g2.lineCap = 'butt';
      const widths = { I: 7, V: 22, X: 22 }, gap = 4;
      let tot = 0; for (const ch of s) tot += widths[ch] + gap; tot -= gap;
      let x = -tot / 2;
      for (const ch of s) {
        const w = widths[ch]; g2.lineWidth = lw;
        g2.beginPath();
        if (ch === 'I') { g2.moveTo(x + w / 2, -gh / 2); g2.lineTo(x + w / 2, gh / 2); }
        else if (ch === 'V') { g2.moveTo(x, -gh / 2); g2.lineTo(x + w / 2, gh / 2); g2.lineTo(x + w, -gh / 2); }
        else { g2.moveTo(x, -gh / 2); g2.lineTo(x + w, gh / 2); g2.moveTo(x + w, -gh / 2); g2.lineTo(x, gh / 2); }
        g2.stroke();
        x += w + gap;
      }
      g2.lineWidth = lw * 0.55; g2.beginPath(); g2.moveTo(-tot / 2 - 3, -gh / 2); g2.lineTo(tot / 2 + 3, -gh / 2); g2.moveTo(-tot / 2 - 3, gh / 2); g2.lineTo(tot / 2 + 3, gh / 2); g2.stroke();
    };
    for (let h = 0; h < 12; h++) {
      for (const [g2, colr, shadow] of [[ctx, '#e6dcc0', true], [hx, '#fff', false]]) {
        g2.save(); g2.translate(W / 2, W / 2); g2.rotate(h * Math.PI / 6); g2.translate(0, -rNum);
        if (shadow) { g2.shadowColor = 'rgba(10,5,2,0.75)'; g2.shadowBlur = 4; g2.shadowOffsetY = 2; }
        drawGlyph(g2, glyphs[h], colr, 6.5);
        g2.restore();
      }
    }
    for (let m = 0; m < 60; m++) {
      const a = m * Math.PI / 30, r = W * 0.455, big = m % 5 === 0;
      for (const [g2, colr] of [[ctx, '#d9cfb2'], [hx, '#aaa']]) {
        g2.fillStyle = colr; g2.beginPath(); g2.arc(W / 2 + Math.sin(a) * r, W / 2 - Math.cos(a) * r, big ? 4.5 : 2.2, 0, Math.PI * 2); g2.fill();
      }
    }
    ctx.strokeStyle = 'rgba(20,10,5,0.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W / 2, W / 2, W * 0.49, 0, Math.PI * 2); ctx.stroke();
    const hd = hx.getImageData(0, 0, W, W).data, H = new Float32Array(W * W);
    for (let i = 0; i < W * W; i++) H[i] = hd[i * 4] / 255;
    const map = wrapTex(c, true);
    return { map, nrm: normalFromHeight(H, W, W, 3) };
  }

  // Cast-iron pine-cone scales: u around (7 scales), v along (11 rows). Painted bronze-brown, rubbed tips.
  function coneSet() {
    const W = 256, Hh = 512, n = makeNoise(97), H = new Float32Array(W * Hh), col = new Float32Array(W * Hh * 3), R = new Float32Array(W * Hh);
    const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
    const cB = hex(0x3b2c20), cT = hex(0x7a5c3e), cC = hex(0x150f0a);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const t = y / Hh, i = y * W + x;
      const rv = t * 11 + 0.3, row = Math.floor(rv), fb = rv - row;
      const fa = frac(x / W * 7 + (row % 2) * 0.5 + 0.13 * Math.sin(row * 1.7));
      const across = Math.sqrt(Math.max(0, 1 - (2 * fa - 1) ** 2));
      const bEdge = 1 - 0.45 * (1 - across);                     // rounded lower lip
      const below = fb > bEdge;
      const lift = below ? 0.08 * (fb - bEdge) : Math.pow(fb / bEdge, 1.3);
      const edge = below ? clamp((fb - bEdge) / 0.06, 0, 1) * 0.6 : clamp(Math.min((bEdge - fb) / 0.05, across / 0.2), 0, 1);
      const nn = fbm(n, x / W * 16, y / Hh * 32, 16, 32, 3);
      H[i] = lift * Math.pow(across, 0.4) * edge + 0.05 * nn;
      const w = clamp(Math.pow(lift * across, 2.2) * 1.1 + (nn - 0.5) * 0.3, 0, 1), cr = 1 - edge;
      for (let c = 0; c < 3; c++) col[i * 3 + c] = ((cB[c] * (1 - w) + cT[c] * w) * (1 - cr) + cC[c] * cr) * (0.9 + 0.2 * nn);
      R[i] = 0.62 - 0.18 * w + 0.15 * cr;
    }
    const map = canvasTex(W, Hh, (d) => { for (let i = 0; i < W * Hh; i++) { d[i * 4] = col[i * 3]; d[i * 4 + 1] = col[i * 3 + 1]; d[i * 4 + 2] = col[i * 3 + 2]; d[i * 4 + 3] = 255; } }, true);
    return { map, nrm: normalFromHeight(H, W, Hh, 7), rough: greyTex(R, W, Hh) };
  }

  // ------------------------------------------------------------ materials
  // Wood finish shader: large-scale stain blotching (breaks tiling), worn lighter lacquer on rounded edges,
  // grime on down-facing faces, dust on up-facing faces.
  function addDust(m, amt = 0.14, edge = 1) {
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWNd; varying vec3 vWPd;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPd = (modelMatrix * vec4(transformed,1.0)).xyz;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvWNd = normalize(mat3(modelMatrix) * objectNormal);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWNd; varying vec3 vWPd;
        float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
        float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 nW = normalize(vWNd);
          float st = vn(vWPd*14.0)*0.6 + vn(vWPd*41.0)*0.4;
          diffuseColor.rgb *= 0.84 + 0.32*st;
          vec3 an = abs(nW); float bev = 1.0 - max(an.x, max(an.y, an.z));
          float wear = smoothstep(0.06, 0.24, bev) * (0.6 + 0.6*vn(vWPd*160.0)) * ${edge.toFixed(2)};
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.55,1.45,1.35), clamp(wear,0.0,1.0));
          diffuseColor.rgb *= 1.0 - 0.3*smoothstep(0.3, 0.9, -nW.y);
          float dUp = smoothstep(0.45, 0.95, nW.y);
          float dN = h3(floor(vWPd*900.0));
          float dP = 0.85 + 0.15*sin(vWPd.x*310.0+vWPd.z*170.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.54,0.50,0.44), dUp*${amt.toFixed(3)}*(0.6+0.5*dN)*dP*(0.7+0.6*vn(vWPd*25.0)));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, smoothstep(0.45, 0.95, normalize(vWNd).y)*0.5);');
    };
    m.customProgramCacheKey = () => 'dust' + amt + '_' + edge;
    return m;
  }
  const wCase = woodSet([78, 47, 30], { seed: 11, contrast: 0.9, rough: 0.5 });
  const wRoof = woodSet([54, 33, 21], { seed: 21, contrast: 0.8, rough: 0.6 });
  const wPly = woodSet([150, 118, 82], { seed: 31, contrast: 1.2, rough: 0.75 });
  const wUnder = woodSet([104, 72, 48], { seed: 51, contrast: 0.8, rough: 0.7 });
  const wPale = woodSet([184, 152, 112], { seed: 41, contrast: 0.7, rough: 0.55 });
  const cn = coneSet(), lf = leafSet(), gr = groundSet(), sh = shingleSet(), cr = creamSet(), dl = dialSet();

  const matCase = addDust(new THREE.MeshStandardMaterial({ map: wCase.map, normalMap: wCase.nrm, normalScale: new THREE.Vector2(0.35, 0.35), roughnessMap: wCase.rough, roughness: 1, metalness: 0 }));
  const matRoof = addDust(new THREE.MeshStandardMaterial({ map: wRoof.map, normalMap: wRoof.nrm, normalScale: new THREE.Vector2(0.4, 0.4), roughnessMap: wRoof.rough, roughness: 1 }));
  const matShingle = addDust(new THREE.MeshStandardMaterial({ map: sh.map, normalMap: sh.nrm, normalScale: new THREE.Vector2(1.2, 1.2), roughnessMap: sh.rough, roughness: 1 }), 0.1);
  const matCarve = addDust(new THREE.MeshStandardMaterial({ map: lf.map, normalMap: lf.nrm, normalScale: new THREE.Vector2(1, 1), roughnessMap: lf.rough, roughness: 1, vertexColors: true }), 0.07, 0);
  const matGround = addDust(new THREE.MeshStandardMaterial({ map: gr.map, normalMap: gr.nrm, normalScale: new THREE.Vector2(1, 1), roughnessMap: gr.rough, roughness: 1 }), 0.04, 0);
  const matCream = new THREE.MeshStandardMaterial({ map: cr.map, normalMap: cr.nrm, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.8 });
  const matDial = new THREE.MeshStandardMaterial({ map: dl.map, normalMap: dl.nrm, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.5 });
  const matBone = new THREE.MeshStandardMaterial({ color: 0xe6dcc0, roughness: 0.42 });
  const matBrass = new THREE.MeshStandardMaterial({ color: 0xa88f55, metalness: 1, roughness: 0.45, vertexColors: true });
  const matIron = new THREE.MeshStandardMaterial({ map: cn.map, normalMap: cn.nrm, normalScale: new THREE.Vector2(1, 1), roughnessMap: cn.rough, roughness: 1, metalness: 0.3, vertexColors: true });
  const matBlack = new THREE.MeshStandardMaterial({ color: 0x0e0805, roughness: 0.95 });
  const matUnder = new THREE.MeshStandardMaterial({ map: wUnder.map, normalMap: wUnder.nrm, normalScale: new THREE.Vector2(0.3, 0.3), roughnessMap: wUnder.rough, roughness: 1 });
  const matPly = new THREE.MeshStandardMaterial({ map: wPly.map, normalMap: wPly.nrm, normalScale: new THREE.Vector2(0.3, 0.3), roughnessMap: wPly.rough, roughness: 1 });
  const matPale = new THREE.MeshStandardMaterial({ map: wPale.map, normalMap: wPale.nrm, normalScale: new THREE.Vector2(0.3, 0.3), roughnessMap: wPale.rough, roughness: 1 });

  const buckets = new Map();
  const bucket = (mat, vc = false) => { if (!buckets.has(mat)) buckets.set(mat, { mat, vc, geos: [] }); return buckets.get(mat); };

  // ------------------------------------------------------------ case transform (slight tilt + roll)
  const PIV = new THREE.Vector3(0, 0.37, 0);
  const Mcase = new THREE.Matrix4().makeTranslation(PIV.x, PIV.y, PIV.z)
    .multiply(new THREE.Matrix4().makeRotationZ(-0.011))
    .multiply(new THREE.Matrix4().makeRotationX(-0.012))
    .multiply(new THREE.Matrix4().makeTranslation(-PIV.x, -PIV.y, -PIV.z));

  function projUV(g, grain = 'y', S = 0.2) {
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    const ou = rnd() * 5, ov = rnd() * 5;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let a, b; const fz = az >= ax && az >= ay, fx = !fz && ax >= ay;
      if (grain === 'x') { if (fz) { a = y; b = x; } else if (fx) { a = z; b = y; } else { a = z; b = x; } }
      else if (grain === 'z') { if (fz) { a = x; b = y; } else if (fx) { a = y; b = z; } else { a = x; b = z; } }
      else { if (fz) { a = x; b = y; } else if (fx) { a = z; b = y; } else { a = x; b = z; } }
      uv[i * 2] = a / S + ou; uv[i * 2 + 1] = b / S + ov;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  function add(mat, geo, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!o.keepUV) projUV(g, o.grain || 'y', o.S || 0.2);
    if (o.m) g.applyMatrix4(o.m);
    if (o.caseT !== false) g.applyMatrix4(Mcase);
    const b = bucket(mat, mat.vertexColors);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (b.vc && !g.attributes.color) { const c = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    if (!b.vc && g.attributes.color) g.deleteAttribute('color');
    b.geos.push(g);
    return g;
  }
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const rbox = (w, h, d, x, y, z, r = 0.0015, sg = 2) => new RoundedBoxGeometry(w, h, d, sg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(x, y, z);
  const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

  // ------------------------------------------------------------ dimensions (local: y = 0 at base-ledge bottom)
  const HW = 0.125;           // case half width
  const ZB = 0.005;           // back board front face
  const ZF = 0.135;           // carcass front
  const PITCH = 38 * Math.PI / 180, TP = Math.tan(PITCH);
  const RIDGE = 0.378, RT = 0.009;                       // roof top at ridge, board thickness
  const UNDER0 = RIDGE - RT / Math.cos(PITCH);           // underside at centre
  const SHOULDER = UNDER0 - HW * TP;                     // where case sides meet roof
  const BASE_T = 0.022, MID_Y = 0.205, MID_T = 0.012;
  const DIAL_Y = 0.122, DIAL_R = 0.057;
  const ZG = 0.147;           // carved ground surface (dial zone)

  // ------------------------------------------------------------ carcass
  const pent = (hw, y0, ysh, yr) => { const s = new THREE.Shape(); s.moveTo(-hw, y0); s.lineTo(hw, y0); s.lineTo(hw, ysh); s.lineTo(0, yr); s.lineTo(-hw, ysh); s.closePath(); return s; };
  // back board (raw ply) with keyhole slot
  add(matPly, new THREE.ExtrudeGeometry(pent(HW, BASE_T, SHOULDER, UNDER0), { depth: ZB, bevelEnabled: false }));
  add(matBlack, new THREE.CylinderGeometry(0.0045, 0.0045, 0.0004, 14).rotateX(Math.PI / 2).translate(0, 0.300, -0.0001));
  add(matBlack, box(0.0035, 0.012, 0.0004, 0, 0.308, -0.0001));
  // back: ply seam, four screws, a pencilled-looking pale batten, and a centre slot for the pendulum hanger
  add(matBlack, box(0.0006, SHOULDER - BASE_T - 0.01, 0.0004, 0.031, (SHOULDER + BASE_T) / 2, -0.0001));
  for (const [sx2, sy2] of [[-0.11, 0.04], [0.11, 0.04], [-0.11, SHOULDER - 0.015], [0.11, SHOULDER - 0.015], [0, 0.04]]) {
    add(matBrass, new THREE.CylinderGeometry(0.0022, 0.0022, 0.0006, 8).rotateX(Math.PI / 2).translate(sx2, sy2, -0.0002));
    add(matBlack, box(0.0032, 0.0005, 0.0003, sx2, sy2, -0.0006));
  }
  add(matBlack, box(0.05, 0.035, 0.0004, -0.055, 0.16, -0.0001));
  add(matPale, box(0.047, 0.032, 0.0006, -0.055, 0.16, -0.0004));   // blank paper maker's label (no print)
  // sides (6 mm), floor, interior shadow box
  for (const s of [-1, 1]) {
    add(matCase, rbox(0.006, SHOULDER - BASE_T - 0.004, ZF - ZB - 0.0005, s * (HW - 0.003), (SHOULDER + BASE_T) / 2 - 0.002, (ZF + ZB) / 2 - 0.0002, 0.0018), { grain: 'y' });
    // gable-end triangle of the side wall up under the roof
      // raised frame moulding on the side panel (4 rounded strips) with a mitred look
    const fx = s * (HW + 0.0012), y0 = BASE_T + 0.012, y1 = SHOULDER - 0.012, z0 = ZB + 0.012, z1 = ZF - 0.012;
    add(matCase, rbox(0.004, 0.007, z1 - z0, fx, y0, (z0 + z1) / 2, 0.0016), { grain: 'z' });
    add(matCase, rbox(0.004, 0.007, z1 - z0, fx, y1, (z0 + z1) / 2, 0.0016), { grain: 'z' });
    for (const zz of [z0, z1]) add(matCase, rbox(0.004, y1 - y0 + 0.007, 0.007, fx, (y0 + y1) / 2, zz, 0.0016));
    // access door inside the frame: hairline seams + a small turned knob
    const dz0 = z0 + 0.016, dz1 = z1 - 0.016, dy0 = y0 + 0.02, dy1 = y1 - 0.02, sx = s * (HW + 0.0001);
    add(matBlack, box(0.0004, dy1 - dy0, 0.0008, sx, (dy0 + dy1) / 2, dz0)); add(matBlack, box(0.0004, dy1 - dy0, 0.0008, sx, (dy0 + dy1) / 2, dz1));
    add(matBlack, box(0.0004, 0.0008, dz1 - dz0, sx, dy0, (dz0 + dz1) / 2)); add(matBlack, box(0.0004, 0.0008, dz1 - dz0, sx, dy1, (dz0 + dz1) / 2));
    add(matCase, new THREE.SphereGeometry(0.0028, 8, 6).scale(0.8, 1, 1).translate(s * (HW + 0.002), (dy0 + dy1) / 2, dz1 - 0.008));
    for (const yy of [dy0 + 0.012, dy1 - 0.012]) add(matBrass, new THREE.CylinderGeometry(0.0012, 0.0012, 0.009, 6).translate(s * (HW + 0.0006), yy, dz0 + 0.0008));
    // front corner posts: rounded pilasters with turned collars top and bottom
    const px = s * (HW - 0.001), pz = ZF + 0.006;
    add(matCase, rbox(0.012, MID_Y - BASE_T, 0.014, px, (MID_Y + BASE_T) / 2, pz, 0.004, 3), { grain: 'y' });
    for (const yy of [BASE_T + 0.007, MID_Y - 0.007]) add(matCase, new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 10).scale(1, 1, 1.1).translate(px, yy, pz), { grain: 'y' });
    add(matCase, rbox(0.01, SHOULDER - MID_Y - MID_T - 0.004, 0.01, s * (HW - 0.002), (SHOULDER + MID_Y + MID_T) / 2 - 0.002, ZF + 0.003, 0.0035, 2), { grain: 'y' });
  }
  add(matBlack, box(2 * HW - 0.012, SHOULDER - BASE_T - 0.01, ZF - ZB - 0.004, 0, (SHOULDER + BASE_T) / 2, (ZF + ZB) / 2));
  // gable front (upper storey), set back under the roof
  add(matCase, new THREE.ExtrudeGeometry(pent(HW, MID_Y + MID_T, SHOULDER, UNDER0 - 0.002), { depth: 0.006, bevelEnabled: false }).translate(0, 0, ZF - 0.0045));
  // dial-zone front board + carved ground panel
  add(matCase, box(2 * HW, MID_Y - BASE_T, 0.006, 0, (MID_Y + BASE_T) / 2, ZF + 0.003));
  {
    const s = new THREE.Shape(); const pts = [];
    const N = 40; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; const rx = 0.118 + 0.006 * Math.sin(a * 5 + 1), ry = 0.086 + 0.004 * Math.sin(a * 7); pts.push(new THREE.Vector2(Math.cos(a) * rx, DIAL_Y + 0.0 + Math.sin(a) * ry)); }
    s.setFromPoints(pts);
    add(matGround, new THREE.ExtrudeGeometry(s, { depth: ZG - ZF - 0.006 - 0.0015, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.002, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, ZF + 0.006 + 0.0015), { S: 0.2 });
  }
  // gable carving ground
  add(matGround, new THREE.ExtrudeGeometry(pent(HW - 0.008, MID_Y + MID_T + 0.004, SHOULDER - 0.004, UNDER0 - 0.012), { depth: 0.003, bevelEnabled: false }).translate(0, 0, ZF + 0.0015));

  // ------------------------------------------------------------ ledges
  function ledgeShape(hw, z0, z1, r, bow) {
    const s = new THREE.Shape(); s.moveTo(-hw, z0); s.lineTo(hw, z0); s.lineTo(hw, z1 - r);
    s.quadraticCurveTo(hw, z1, hw - r, z1); s.quadraticCurveTo(0, z1 + bow * 2, -hw + r, z1); s.quadraticCurveTo(-hw, z1, -hw, z1 - r); s.closePath(); return s;
  }
  function ledge(hw, z0, z1, r, bow, y0, t, bev) {
    const g = new THREE.ExtrudeGeometry(ledgeShape(hw - bev, z0, z1 - bev, r, bow), { depth: t - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 10 });
    g.rotateX(Math.PI / 2); g.translate(0, y0 + t - bev, 0); return g;
  }
  // base platform: rounded top slab over a narrower stepped lower board, then a carved scalloped apron
  add(matCase, ledge(0.152, ZB, 0.192, 0.035, 0.012, 0.0085, BASE_T - 0.0085, 0.0045), { grain: 'x' });
  add(matCase, ledge(0.141, ZB, 0.181, 0.03, 0.011, 0, 0.009, 0.003), { grain: 'x' });
  {
    const aw = 0.112, ah = 0.014, sc = new THREE.Shape(); sc.moveTo(-aw, 0); sc.lineTo(aw, 0); sc.lineTo(aw, -0.004);
    const nS = 9; for (let i = 0; i < nS; i++) { const x0 = aw - i * 2 * aw / nS, x1 = x0 - 2 * aw / nS, dip = (i === 4 ? 1.0 : 0.55 + 0.12 * Math.cos(i)) * ah;
      sc.quadraticCurveTo(x0, -dip, (x0 + x1) / 2, -dip); sc.quadraticCurveTo(x1, -dip, x1, -0.004); }
    sc.lineTo(-aw, 0);
    for (let i = 0; i < nS; i++) { const cx = aw - (i + 0.5) * 2 * aw / nS, hp = new THREE.Path(); hp.absarc(cx, -0.0055, 0.0018, 0, Math.PI * 2, true); sc.holes.push(hp); }
    add(matCase, new THREE.ExtrudeGeometry(sc, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 1, curveSegments: 4 }).translate(0, 0.0005, 0.162), { grain: 'x' });
  }
  add(matCase, ledge(0.142, ZB, 0.172, 0.02, 0.006, MID_Y, MID_T, 0.0035), { grain: 'x' });
  // small cove moulding under the mid ledge
  add(matCase, new THREE.CylinderGeometry(0.004, 0.004, 0.25, 8, 1).rotateZ(Math.PI / 2).translate(0, MID_Y - 0.002, ZF + 0.008), { grain: 'x' });
  // base underside details: chain grommets, pendulum slot
  const holes = [[-0.038, 0.08], [-0.054, 0.09], [0.042, 0.08], [0.026, 0.09]];
  for (const [hx, hz] of holes) {
    add(matBrass, new THREE.TorusGeometry(0.0032, 0.0009, 4, 10).rotateX(Math.PI / 2).translate(hx, -0.0004, hz));
    add(matBlack, new THREE.CircleGeometry(0.0026, 10).rotateX(Math.PI / 2).translate(hx, -0.0002, hz));
  }
  add(matBlack, box(0.012, 0.0004, 0.006, 0, -0.0003, 0.035));

  // ------------------------------------------------------------ roof
  {
    const L = 0.18 / Math.cos(PITCH) + 0.004, ZR0 = 0.0, ZR1 = 0.208, D = ZR1 - ZR0;
    for (const s of [-1, 1]) {
      const topC = new THREE.Vector3(s * (0.18 / 2 - 0.002), RIDGE - (0.18 / 2 - 0.002) * TP, 0);
      const nrm = new THREE.Vector3(s * Math.sin(PITCH), Math.cos(PITCH), 0);
      const c = topC.clone().addScaledVector(nrm, -RT / 2);
      let m;
      if (s < 0) m = T(c.x, c.y, (ZR0 + ZR1) / 2).multiply(new THREE.Matrix4().makeRotationZ(PITCH));
      else m = T(c.x, c.y, (ZR0 + ZR1) / 2).multiply(new THREE.Matrix4().makeRotationZ(-PITCH)).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
      const zf = s < 0 ? 1 : -1;   // local z sign of the FRONT edge
      add(matRoof, new THREE.BoxGeometry(L, RT, D), { grain: 'x', m });
      // shingle skin on top, paler less-stained underside
      add(matShingle, new THREE.PlaneGeometry(L - 0.002, D - 0.002).rotateX(-Math.PI / 2).translate(0, RT / 2 + 0.0004, 0), { grain: 'x', m });
      add(matUnder, new THREE.PlaneGeometry(L - 0.004, D - 0.004).rotateX(Math.PI / 2).translate(0, -RT / 2 - 0.0003, 0), { grain: 'x', m });
      // front bargeboard (straight dark band) under the front edge, and a thin back fascia
      add(matRoof, new THREE.BoxGeometry(L - 0.01, 0.018, 0.008).translate(0.004, -RT / 2 - 0.009, zf * (D / 2 - 0.006)), { grain: 'x', m });
      // eave pendant drop (cream painted, turned) hanging from the bargeboard tip
      const tip = new THREE.Vector3(-L / 2 + 0.014, -RT / 2 - 0.018, zf * (D / 2 - 0.006)).applyMatrix4(m);
      const prof = [[0, 0.003], [0.0042, 0.002], [0.006, -0.006], [0.0035, -0.011], [0.005, -0.015], [0.003, -0.02], [0.0012, -0.026], [0, -0.028]].map(([r, y]) => new THREE.Vector2(r, y));
      add(matCream, new THREE.LatheGeometry(prof, 10).translate(tip.x, tip.y + 0.004, tip.z), { S: 0.05 });
    }
    // ridge cap
    add(matRoof, new THREE.BoxGeometry(0.018, 0.007, D + 0.004).translate(0, RIDGE + 0.002, (ZR0 + ZR1) / 2), { grain: 'z' });
    // ridge knob
    const kp = [[0, 0], [0.006, 0.001], [0.007, 0.006], [0.004, 0.01], [0.006, 0.016], [0.002, 0.024], [0, 0.026]].map(([r, y]) => new THREE.Vector2(r, y));
    add(matCase, new THREE.LatheGeometry(kp, 10).translate(0, RIDGE + 0.004, ZR1 - 0.012));
  }

  // ------------------------------------------------------------ leaves
  const leafRecords = [];
  function leafGeo(o) {
    const L = o.L, Wd = o.W, nu = L < 0.036 ? 10 : 13, nv = L < 0.036 ? 5 : 6;
    const P = [], UV = [], U = [];
    const prof = (u, side) => {
      let b = Math.pow(Math.sin(Math.PI * Math.min(u * 1.02, 1)), 0.75) * (1 - 0.2 * u);
      const ph = o.phase + (side > 0 ? o.asym : 0);
      if (o.type === 0) b *= 0.68 + 0.32 * Math.abs(Math.sin(Math.PI * (u * o.lobes + ph)));
      else if (o.type === 1) { const t = Math.abs(2 * frac(u * o.lobes + ph) - 1); b *= 0.62 + 0.38 * Math.pow(t, 1.4); }
      else { const t = Math.abs(2 * frac(u * 9 + ph) - 1); b *= 0.93 + 0.07 * t; }
      return b * Wd / 2;
    };
    for (let i = 0; i < nu; i++) {
      const u = i / (nu - 1), hl = prof(u, -1), hr = prof(u, 1);
      for (let j = 0; j < nv; j++) {
        const v = -1 + 2 * j / (nv - 1), hw = v < 0 ? hl : hr;
        let x = v * hw, y = u * L;
        let z = (o.thick ?? 1) * 0.0042 * Math.sqrt(Math.max(0, 1 - v * v)) * Math.pow(Math.sin(Math.PI * Math.min(u, 0.999) * 0.5 + 0.5), 1) * (Wd / 0.03)
          + o.curl * L * u * u - o.cup * hw * v * v + (o.wave ?? 1) * 0.0015 * Math.sin(u * Math.PI * 5 + o.phase * 6) * Math.abs(v);
        const tw = o.twist * u, cx = x * Math.cos(tw) - z * Math.sin(tw), cz = x * Math.sin(tw) + z * Math.cos(tw);
        P.push(cx, y, cz); UV.push((v + 1) / 2, u); U.push(u, 1);
      }
    }
    const idx = [];
    for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j, b = a + 1, c = a + nv, d = c + 1; idx.push(a, b, d, a, d, c); }
    const front = new THREE.BufferGeometry();
    front.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); front.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); front.setAttribute('aU', new THREE.Float32BufferAttribute(U, 2));
    front.setIndex(idx); front.computeVertexNormals();
    // skirt: undercut wall from the outline back into the ground
    const SP = [], SUV = [], SU = [], sidx = [];
    const edges = [Array.from({ length: nu }, (_, i) => i * nv), Array.from({ length: nu }, (_, i) => i * nv + nv - 1).reverse()];
    let base = 0;
    for (const e of edges) {
      for (const k of e) {
        const x = P[k * 3], y = P[k * 3 + 1], z = P[k * 3 + 2];
        SP.push(x, y, z, x * 0.7, y * 0.97 + 0.002, -0.007); SUV.push(UV[k * 2], UV[k * 2 + 1], UV[k * 2], UV[k * 2 + 1]); SU.push(U[k * 2], 0.6, U[k * 2], 0);
      }
      for (let i = 0; i < e.length - 1; i++) { const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3; sidx.push(a, b, d, a, d, c); }
      base += e.length * 2;
    }
    const skirt = new THREE.BufferGeometry();
    skirt.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3)); skirt.setAttribute('uv', new THREE.Float32BufferAttribute(SUV, 2)); skirt.setAttribute('aU', new THREE.Float32BufferAttribute(SU, 2));
    skirt.setIndex(sidx); skirt.computeVertexNormals();
    // fix skirt orientation: normals should face away from the leaf axis
    {
      const n = skirt.attributes.normal, p = skirt.attributes.position; let dot = 0;
      for (let i = 0; i < p.count; i++) dot += n.getX(i) * p.getX(i);
      if (dot < 0) { const ix = skirt.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } skirt.computeVertexNormals(); }
    }
    return mergeGeometries([front.toNonIndexed(), skirt.toNonIndexed()]);
  }
  // place a leaf: base (x,y) on ground z0, direction ang (rad from +x), lift (tip out of panel), roll
  function leaf(x, y, z0, ang, o, mat = matCarve, extraM = null, twoSided = false) {
    const g = leafGeo(o);
    const m = T(x, y, z0).multiply(new THREE.Matrix4().makeRotationZ(ang - Math.PI / 2))
      .multiply(new THREE.Matrix4().makeRotationX(o.lift || 0)).multiply(new THREE.Matrix4().makeRotationY(o.roll || 0));
    if (extraM) m.premultiply(extraM);
    const parts = [g];
    if (twoSided) { const b = g.clone().applyMatrix4(new THREE.Matrix4().makeScale(1, 1, -1)); const ix = b.attributes.position; // flip winding
      const pa = b.attributes.position.array, na = b.attributes.normal.array, ua = b.attributes.uv.array, aa = b.attributes.aU.array;
      for (let i = 0; i < ix.count; i += 3) for (const [arr, k] of [[pa, 3], [na, 3], [ua, 2], [aa, 2]]) for (let c = 0; c < k; c++) { const t = arr[(i + 1) * k + c]; arr[(i + 1) * k + c] = arr[(i + 2) * k + c]; arr[(i + 2) * k + c] = t; }
      parts.push(b); }
    const gg = parts.length > 1 ? mergeGeometries(parts) : g;
    gg.applyMatrix4(m);
    // vertex colour: cavity/AO by height above ground, worn lighter tips, per-leaf tint
    const p = gg.attributes.position, a = gg.attributes.aU, col = new Float32Array(p.count * 3), tint = rr(0.88, 1.1), ground = o.groundZ ?? z0;
    for (let i = 0; i < p.count; i++) {
      const h = clamp((p.getZ(i) - ground + 0.002) / 0.014, 0, 1), front = a.getY(i), u = a.getX(i);
      let k = (0.32 + 0.68 * Math.pow(h, 0.8)) * (0.4 + 0.6 * front) * tint;
      k *= 1 + 0.25 * Math.pow(u, 4) * front;
      if (twoSided) k = (0.42 + 0.4 * front) * tint * (1 + 0.15 * Math.pow(u, 4));
      col[i * 3] = k * 1.03; col[i * 3 + 1] = k; col[i * 3 + 2] = k * 0.97;
    }
    gg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    gg.deleteAttribute('aU');
    add(mat, gg, { keepUV: true });
    leafRecords.push(1);
  }
  const lo = (L, W, extra = {}) => Object.assign({ L, W, type: rnd() < 0.7 ? 0 : 1, lobes: rr(3, 4.3), phase: rnd(), asym: rr(0.1, 0.4), curl: rr(-0.04, 0.22), cup: rr(0.1, 0.45), twist: rr(-0.5, 0.5), lift: rr(-0.05, 0.42), roll: rr(-0.25, 0.25) }, extra);

  // dial wreath — hand-carved, deliberately not mirror symmetric
  {
    const N = 30;
    for (let k = 0; k < N; k++) {
      const a = k / N * Math.PI * 2 + rr(-0.12, 0.12) + 0.2;
      const r0 = DIAL_R + rr(0.004, 0.014);
      const bx = Math.cos(a) * r0, by = DIAL_Y + Math.sin(a) * r0 * 0.95;
      let dir = a + rr(-0.6, 0.6) + (k % 2 ? 0.5 : -0.5);
      let L = rr(0.04, 0.062);
      // keep tips inside the zone between base ledge and mid ledge
      const tipY = by + Math.sin(dir) * L;
      if (tipY > MID_Y - 0.006) L = Math.max(0.02, (MID_Y - 0.006 - by) / Math.max(0.2, Math.sin(dir)));
      if (tipY < BASE_T + 0.004) L = Math.max(0.02, (by - BASE_T - 0.004) / Math.max(0.2, -Math.sin(dir)));
      leaf(bx, by, ZG + rr(-0.002, 0.004), dir, lo(L, L * rr(0.5, 0.65), { groundZ: ZG }));
    }
    // big lower-corner clusters that spill past the case sides
    for (const s of [-1, 1]) {
      const cnt = s < 0 ? 6 : 5;
      for (let k = 0; k < cnt; k++) {
        const bx = s * rr(0.07, 0.095), by = rr(0.045, 0.07);
        const dir = (s < 0 ? Math.PI : 0) + s * rr(-0.5, 0.55);
        leaf(bx, by, ZG + rr(0.0, 0.005), dir, lo(rr(0.05, 0.068), rr(0.03, 0.04), { groundZ: ZG, lift: rr(0, 0.35) }));
      }
      for (let k = 0; k < 4; k++) {
        const bx = s * rr(0.06, 0.095), by = rr(0.145, 0.188);
        const dir = (s < 0 ? Math.PI : 0) + s * rr(-0.2, 0.4);
        leaf(bx, by, ZG + rr(0.0, 0.004), dir, lo(rr(0.04, 0.055), rr(0.024, 0.032), { groundZ: ZG }));
      }
    }
    // a few small leaves on top of the bezel gaps
    for (let k = 0; k < 14; k++) { const a = rr(0, Math.PI * 2), r0 = DIAL_R + rr(0.012, 0.03); leaf(Math.cos(a) * r0, DIAL_Y + Math.sin(a) * r0, ZG + 0.006, a + rr(-1.2, 1.2), lo(rr(0.022, 0.03), rr(0.012, 0.018), { groundZ: ZG, type: 2 })); }
  }
  // acorn clusters (nut + textured cup)
  function acorn(x, y, z, ang) {
    const m = T(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(ang)).multiply(new THREE.Matrix4().makeRotationX(0.5));
    add(matCase, new THREE.SphereGeometry(0.0055, 10, 8).scale(1, 1.35, 1).translate(0, -0.004, 0), { m });
    add(matGround, new THREE.SphereGeometry(0.0062, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.0005, 0), { m, S: 0.05 });
    add(matCase, new THREE.CylinderGeometry(0.0008, 0.001, 0.005, 5).translate(0, 0.008, 0), { m });
  }
  acorn(-0.085, 0.075, ZG + 0.012, 0.3); acorn(-0.075, 0.068, ZG + 0.014, -0.2); acorn(-0.093, 0.064, ZG + 0.01, 0.6);
  acorn(0.088, 0.072, ZG + 0.012, -0.4); acorn(0.079, 0.083, ZG + 0.01, 0.1);
  acorn(0.0, 0.035, ZG + 0.012, Math.PI + 0.2); acorn(0.012, 0.038, ZG + 0.01, Math.PI - 0.4);

  // gable: carved vines with leaves sprouting around the cuckoo door and shutter
  {
    const zg = ZF + 0.0045;
    const inRect = (x, y) => (Math.abs(x) < 0.031 && y > 0.246 && y < 0.324) || (x > 0.049 && x < 0.109 && y > 0.212 && y < 0.278);
    const ok = (x, y) => !inRect(x, y) && y < UNDER0 - Math.abs(x) * TP - 0.005 && y > MID_Y + MID_T + 0.002 && Math.abs(x) < HW + 0.003;
    const vines = [
      [[-0.115, 0.222], [-0.085, 0.238], [-0.06, 0.262], [-0.045, 0.295], [-0.025, 0.333]],
      [[0.104, 0.27], [0.08, 0.288], [0.055, 0.305], [0.032, 0.334]],
      [[-0.04, 0.226], [-0.01, 0.236], [0.02, 0.23], [0.042, 0.236]],
      [[-0.118, 0.255], [-0.1, 0.262], [-0.085, 0.275]],
    ];
    for (const v of vines) {
      const curve = new THREE.CatmullRomCurve3(v.map(([x, y]) => new THREE.Vector3(x, y, zg + 0.0015)));
      add(matCase, new THREE.TubeGeometry(curve, 14, 0.0016, 4, false));
      const len = curve.getLength(), cnt = Math.max(3, Math.round(len / 0.0105));
      for (let k = 0; k <= cnt; k++) {
        const t = clamp(k / cnt + rr(-0.03, 0.03), 0, 1), p = curve.getPointAt(t), tg = curve.getTangentAt(t);
        const side = k % 2 ? 1 : -1, ta = Math.atan2(tg.y, tg.x);
        for (let tries = 0; tries < 6; tries++) {
          const dir = ta + side * rr(0.5, 1.2), L = rr(0.018, 0.03);
          const tx = p.x + Math.cos(dir) * L, ty = p.y + Math.sin(dir) * L;
          if (ok(tx, ty) && ok((p.x + tx) / 2, (p.y + ty) / 2) && !inRect(p.x, p.y)) { leaf(p.x, p.y, zg + 0.001, dir, lo(L, L * rr(0.5, 0.62), { groundZ: zg, lift: rr(-0.05, 0.3) })); break; }
        }
      }
    }
  }
  // cuckoo door: arched frame + plank door with a bone knob
  function archShape(w, h, cx, cy) {
    const s = new THREE.Shape(); s.moveTo(cx - w / 2, cy - h / 2); s.lineTo(cx + w / 2, cy - h / 2); s.lineTo(cx + w / 2, cy + h / 2 - w / 2);
    s.absarc(cx, cy + h / 2 - w / 2, w / 2, 0, Math.PI, false); s.lineTo(cx - w / 2, cy - h / 2); return s;
  }
  function archPath(w, h, cx, cy) {
    const s = new THREE.Path(); s.moveTo(cx - w / 2, cy - h / 2); s.lineTo(cx - w / 2, cy + h / 2 - w / 2);
    s.absarc(cx, cy + h / 2 - w / 2, w / 2, Math.PI, 0, true); s.lineTo(cx + w / 2, cy - h / 2); s.lineTo(cx - w / 2, cy - h / 2); return s;
  }
  {
    const cy = 0.285, zf = ZF + 0.0015;
    const fr = archShape(0.056, 0.066, 0, cy); fr.holes.push(archPath(0.042, 0.054, 0, cy - 0.003));
    add(matCase, new THREE.ExtrudeGeometry(fr, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, zf));
    add(matCase, new THREE.ExtrudeGeometry(archShape(0.041, 0.053, 0, cy - 0.003), { depth: 0.003, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, zf + 0.0005), { grain: 'y' });
    for (const gx of [-0.0105, 0.0, 0.0105]) add(matBlack, box(0.0008, 0.047, 0.0006, gx, cy - 0.006, zf + 0.0036));
    add(matBone, new THREE.SphereGeometry(0.0022, 8, 6).translate(0.014, cy - 0.006, zf + 0.0045));
    add(matCase, box(0.07, 0.006, 0.012, 0, cy - 0.036, zf + 0.004), { grain: 'x' });   // little sill under the door
  }
  // cream D-topped shutter (right of centre)
  {
    const cx = 0.079, cy = 0.245, zf = ZF + 0.0015;
    const fr = archShape(0.05, 0.058, cx, cy); fr.holes.push(archPath(0.038, 0.048, cx, cy - 0.002));
    add(matCase, new THREE.ExtrudeGeometry(fr, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, zf));
    const sh2 = archShape(0.037, 0.047, cx, cy - 0.002);
    add(matCream, new THREE.ExtrudeGeometry(sh2, { depth: 0.0025, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, zf + 0.0008), { S: 0.06 });
    add(matBlack, box(0.0009, 0.046, 0.0005, cx, cy - 0.003, zf + 0.004));
    for (const gx of [-0.009, 0.009]) add(matCase, box(0.0015, 0.04, 0.0006, cx + gx, cy - 0.006, zf + 0.0039));
    add(matCase, box(0.058, 0.005, 0.01, cx, cy - 0.03, zf + 0.004), { grain: 'x' });
  }
  // ridge crest: fan of three carved leaves
  {
    const zc = 0.196;
    leaf(0, RIDGE + 0.006, zc, Math.PI / 2, lo(0.05, 0.03, { type: 0, lift: 0, roll: 0, curl: 0.04, cup: 0.1, twist: 0.1 }), matCarve, null, true);
    leaf(-0.004, RIDGE + 0.004, zc - 0.002, Math.PI / 2 + 0.75, lo(0.038, 0.022, { type: 1, lift: 0, roll: 0, curl: 0.06, twist: -0.2 }), matCarve, null, true);
    leaf(0.004, RIDGE + 0.004, zc - 0.002, Math.PI / 2 - 0.7, lo(0.036, 0.022, { type: 1, lift: 0, roll: 0, curl: 0.05, twist: 0.25 }), matCarve, null, true);
  }

  // ------------------------------------------------------------ dial
  {
    const zf = ZG + 0.006;
    add(matDial, new THREE.CircleGeometry(DIAL_R, 48).translate(0, DIAL_Y, zf), { keepUV: true });
    add(matCase, new THREE.CylinderGeometry(DIAL_R, DIAL_R, 0.008, 48, 1, true).rotateX(Math.PI / 2).translate(0, DIAL_Y, zf - 0.004));
    add(matCase, new THREE.TorusGeometry(DIAL_R + 0.002, 0.0028, 6, 56).translate(0, DIAL_Y, zf + 0.0002));
    // filigree hands
    function hand(L, spY, spR, ang, z) {
      const parts = [];
      const ex = (s, d = 0.0011) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 });
      const boss = new THREE.Shape(); boss.absarc(0, 0, 0.0042, 0, Math.PI * 2, false); const bh = new THREE.Path(); bh.absarc(0, 0, 0.0015, 0, Math.PI * 2, true); boss.holes.push(bh); parts.push(ex(boss));
      const shaft = new THREE.Shape(); shaft.moveTo(-0.0009, 0.003); shaft.lineTo(0.0009, 0.003); shaft.lineTo(0.0007, spY - spR); shaft.lineTo(-0.0007, spY - spR); shaft.closePath(); parts.push(ex(shaft));
      const sp = new THREE.Shape(); sp.moveTo(0, spY - spR * 1.1); sp.quadraticCurveTo(spR * 1.5, spY - spR * 0.1, 0, spY + spR * 1.5); sp.quadraticCurveTo(-spR * 1.5, spY - spR * 0.1, 0, spY - spR * 1.1);
      const hp = new THREE.Path(); const q = 0.5; hp.moveTo(0, spY - spR * 1.1 * q); hp.quadraticCurveTo(-spR * 1.5 * q, spY - spR * 0.1 * q, 0, spY + spR * 1.4 * q); hp.quadraticCurveTo(spR * 1.5 * q, spY - spR * 0.1 * q, 0, spY - spR * 1.1 * q); sp.holes.push(hp); parts.push(ex(sp));
      const tip = new THREE.Shape(); tip.moveTo(-0.0007, spY + spR * 1.3); tip.lineTo(0.0007, spY + spR * 1.3); tip.lineTo(0, L); tip.closePath(); parts.push(ex(tip));
      const tail = new THREE.Shape(); tail.absarc(0, -0.008, 0.0028, 0, Math.PI * 2, false); const th = new THREE.Path(); th.absarc(0, -0.008, 0.0012, 0, Math.PI * 2, true); tail.holes.push(th); parts.push(ex(tail));
      const tl = new THREE.Shape(); tl.moveTo(-0.0008, -0.003); tl.lineTo(0.0008, -0.003); tl.lineTo(0.0008, -0.0055); tl.lineTo(-0.0008, -0.0055); tl.closePath(); parts.push(ex(tl));
      const m = T(0, DIAL_Y, z).multiply(new THREE.Matrix4().makeRotationZ(ang));
      for (const p of parts) add(matBone, p.toNonIndexed(), { m });
    }
    hand(0.034, 0.021, 0.0042, -(10 + 9 / 60) * Math.PI / 6, zf + 0.0012);
    hand(0.049, 0.032, 0.0036, -9 / 60 * Math.PI * 2, zf + 0.0026);
    add(matBrass, new THREE.CylinderGeometry(0.0022, 0.0026, 0.003, 6).rotateX(Math.PI / 2).translate(0, DIAL_Y, zf + 0.004));
    add(matBrass, new THREE.SphereGeometry(0.0018, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, DIAL_Y, zf + 0.0055));
  }

  // ------------------------------------------------------------ hanging parts (plumb; anchors follow the tilted case)
  const P = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(Mcase);
  const brassCol = (k) => [k, k * 0.98, k * 0.94];
  function brassify(g, k = 1) { const n = g.attributes.position.count, c = new Float32Array(n * 3); const [r, gg, b] = brassCol(k); for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = gg; c[i * 3 + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
  // chain from links along a curve
  const linkBase = new THREE.TorusGeometry(0.0018, 0.0005, 3, 6).scale(1, 1.45, 1).toNonIndexed();
  const lbP = linkBase.attributes.position.array, lbN = linkBase.attributes.normal.array;
  function chain(points, startRot = 0) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const len = curve.getLength(), pitch = 0.0045, n = Math.floor(len / pitch);
    const pos = new Float32Array(n * lbP.length), nor = new Float32Array(n * lbP.length), col = new Float32Array(n * lbP.length);
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, p = curve.getPointAt(t), tg = curve.getTangentAt(t);
      q.setFromUnitVectors(up, tg); q2.setFromAxisAngle(tg, startRot + (k % 2) * Math.PI / 2 + rr(-0.15, 0.15)); q.premultiply(q2);
      m.compose(p, q, new THREE.Vector3(1, 1, 1)); nm.getNormalMatrix(m);
      const shade = rnd() < 0.18 ? rr(0.66, 0.76) : rr(0.86, 1.04);
      for (let i = 0; i < lbP.length; i += 3) {
        v.set(lbP[i], lbP[i + 1], lbP[i + 2]).applyMatrix4(m); pos[k * lbP.length + i] = v.x; pos[k * lbP.length + i + 1] = v.y; pos[k * lbP.length + i + 2] = v.z;
        v.set(lbN[i], lbN[i + 1], lbN[i + 2]).applyMatrix3(nm).normalize(); nor[k * lbP.length + i] = v.x; nor[k * lbP.length + i + 1] = v.y; nor[k * lbP.length + i + 2] = v.z;
        col[k * lbP.length + i] = shade; col[k * lbP.length + i + 1] = shade * 0.98; col[k * lbP.length + i + 2] = shade * 0.93;
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * lbP.length / 3 * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    add(matBrass, g, { keepUV: true, caseT: false });
  }
  // pine cone weight (top of hook loop at y = 0 locally)
  function pineCone(x, yTop, z, rotY) {
    const Lc = 0.14, R = 0.0165, ns = 28, nr = 44;
    const profile = (t) => { const tt = Math.pow(t, 0.72); return R * Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.06 + 0.94 * tt)), 0.62) * (t > 0.93 ? 1 - (t - 0.93) * 5 : 1); };
    // phyllotactic scale centres (golden angle), in (theta, t)
    const pos = [], col = [], idx = [], uvs = [];
    const lin = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map((v) => Math.pow(v, 2.2));
    const cBody = lin(0x3b2c20), cTip = lin(0x6a5038), cCrack = lin(0x1c140e);
    for (let i = 0; i <= nr; i++) {
      const t = i / nr, base = profile(t);
      for (let j = 0; j <= ns; j++) {
        const th = j / ns * Math.PI * 2;
        const rows = 11, per = 7, rv = t * rows + 0.3, row = Math.floor(rv), fb = rv - row;
        const fa = frac(th / (Math.PI * 2) * per + (row % 2) * 0.5 + 0.13 * Math.sin(row * 1.7));
        const across = Math.sqrt(Math.max(0, 1 - (2 * fa - 1) ** 2));
        const lift = Math.pow(fb, 1.25);                     // scale thickens toward its lower lip
        const edge = clamp(Math.min((1 - fb) / 0.12, across / 0.35), 0, 1);
        const env = Math.sin(Math.PI * clamp(t * 1.04, 0, 1));
        const lobe = lift * Math.pow(across, 0.5);
        const r = Math.max(0.0012, base * (0.78 + 0.32 * lobe * env));
        pos.push(Math.cos(th) * r, -t * Lc, Math.sin(th) * r);
        const ao = 0.75 + 0.25 * clamp(lobe * 1.3, 0, 1); col.push(ao, ao, ao); uvs.push(j / ns, 1 - t);
      }
    }
    for (let i = 0; i < nr; i++) for (let j = 0; j < ns; j++) { const a = i * (ns + 1) + j, b = a + 1, c = a + ns + 1, d = c + 1; idx.push(a, c, d, a, d, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const m = T(x, yTop - 0.017, z).multiply(new THREE.Matrix4().makeRotationY(rotY));
    add(matIron, g, { keepUV: true, caseT: false, m });
    // brass cap + loop
    const cap = new THREE.LatheGeometry([[0.0, 0.006], [0.004, 0.0055], [0.0085, 0.002], [0.0098, -0.003], [0.0092, -0.005], [0.006, -0.004]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
    add(matBrass, brassify(cap, 0.92), { keepUV: true, caseT: false, m });
    add(matBrass, brassify(new THREE.TorusGeometry(0.0045, 0.0011, 5, 12).translate(0, 0.0105, 0), 0.9), { keepUV: true, caseT: false, m });
    return new THREE.Vector3(x, yTop - 0.017 + 0.015, z);
  }
  // S-hook between chain and weight loop
  function sHook(top, bottom) {
    const mid = top.clone().lerp(bottom, 0.5), r = top.distanceTo(bottom) / 4;
    const a1 = new THREE.TorusGeometry(r, 0.0007, 4, 8, Math.PI * 1.25).rotateZ(-0.12).translate(0, r, 0);
    const a2 = new THREE.TorusGeometry(r, 0.0007, 4, 8, Math.PI * 1.25).rotateZ(Math.PI - 0.12).translate(0, -r, 0);
    for (const a of [a1, a2]) add(matBrass, brassify(a.translate(mid.x, mid.y, mid.z).toNonIndexed(), 0.85), { keepUV: true, caseT: false });
  }
  const zW = 0.08;
  const hLw = P(-0.038, 0, zW), hLf = P(-0.054, 0, 0.09), hRw = P(0.042, 0, zW), hRf = P(0.026, 0, 0.09);
  // weights: left wound slightly higher
  const loopL = pineCone(hLw.x, -0.03, zW, 0.4);
  const loopR = pineCone(hRw.x, -0.068, zW, 1.7);
  const hookTopL = new THREE.Vector3(hLw.x, loopL.y + 0.016, zW), hookTopR = new THREE.Vector3(hRw.x, loopR.y + 0.016, zW);
  sHook(hookTopL, loopL.clone().add(new THREE.Vector3(0, 0.004, 0))); sHook(hookTopR, loopR.clone().add(new THREE.Vector3(0, 0.004, 0)));
  chain([hLw, hLw.clone().lerp(hookTopL, 0.5), hookTopL]);
  chain([hRw, hRw.clone().lerp(hookTopR, 0.5), hookTopR], 0.4);
  // free strands: long festoons drifting left, slightly brushing toward the wall
  const wig = (p, a) => new THREE.Vector3(p[0] + rr(-a, a), p[1], p[2] + rr(-a, a));
  const strandL = [hLf, [hLf.x - 0.001, -0.06, 0.092], [hLf.x - 0.004, -0.14, 0.094], [hLf.x - 0.009, -0.22, 0.09], [hLf.x - 0.016, -0.275, 0.086], [-0.078, -0.312, 0.08], [-0.094, -0.318, 0.074], [-0.108, -0.305, 0.07], [-0.114, -0.27, 0.07], [-0.108, -0.2, 0.074], [-0.094, -0.15, 0.08], [-0.078, -0.143, 0.087], [hLf.x - 0.006, -0.138, 0.092]];
  chain(strandL.map((p, i) => (p.isVector3 ? p : wig(p, i > 1 ? 0.0015 : 0))));
  const ringL = new THREE.Vector3(hLf.x - 0.004, -0.128, 0.093);
  add(matBrass, brassify(new THREE.TorusGeometry(0.0095, 0.0013, 6, 22).rotateY(1.25).translate(ringL.x, ringL.y, ringL.z).toNonIndexed(), 1.12), { keepUV: true, caseT: false });
  const strandR = [hRf, [hRf.x - 0.001, -0.07, 0.098], [hRf.x - 0.003, -0.16, 0.1], [hRf.x - 0.006, -0.225, 0.098], [hRf.x - 0.016, -0.27, 0.094], [0.0, -0.293, 0.09], [-0.02, -0.296, 0.088], [-0.034, -0.28, 0.092], [-0.037, -0.235, 0.1], [-0.037, -0.16, 0.101], [hLw.x + 0.004, -0.08, 0.101], [hLw.x + 0.003, -0.052, 0.098]];
  chain(strandR.map((p, i) => (p.isVector3 ? p : wig(p, i > 1 ? 0.0015 : 0))), 0.8);
  const ringR = new THREE.Vector3(hLw.x + 0.003, -0.034, zW + 0.01);
  add(matBrass, brassify(new THREE.TorusGeometry(0.0095, 0.0013, 6, 22).rotateY(Math.PI / 2).rotateX(0.5).translate(ringR.x, ringR.y, ringR.z).toNonIndexed(), 1.1), { keepUV: true, caseT: false });

  // pendulum: brass hanger, pale wood rod, carved leaf bob with brass stud
  {
    const top = P(0, 0, 0.035), zp = top.z;
    add(matBrass, brassify(new THREE.CylinderGeometry(0.0006, 0.0006, 0.02, 5).translate(top.x, top.y - 0.008, zp).toNonIndexed(), 0.9), { keepUV: true, caseT: false });
    add(matBrass, brassify(new THREE.TorusGeometry(0.0022, 0.0006, 4, 8).translate(top.x, top.y - 0.019, zp).toNonIndexed(), 0.9), { keepUV: true, caseT: false });
    const rodL = 0.165;
    add(matPale, box(0.008, rodL, 0.003, top.x, top.y - 0.02 - rodL / 2, zp), { caseT: false });
    const by = top.y - 0.02 - rodL + 0.012;
    leaf(top.x, by, zp, -Math.PI / 2, { L: 0.066, W: 0.05, type: 0, lobes: 2.6, phase: 0.15, asym: 0.1, curl: 0.0, cup: 0.04, thick: 0.3, wave: 0.3, twist: 0, lift: 0, roll: 0, groundZ: zp - 0.004 }, matCarve, null, true);
    add(matBrass, brassify(new THREE.SphereGeometry(0.004, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(top.x, by - 0.02, zp + 0.004).toNonIndexed(), 1.05), { keepUV: true, caseT: false });
  }

  // ------------------------------------------------------------ merge per material
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    if (!merged) { console.error('merge failed for', b.mat.type); continue; }
    merged.computeBoundingBox(); merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, b.mat); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  }
  // final placement: lowest point y = 0, back on z = 0, case centred on x = 0
  const bb = new THREE.Box3().setFromObject(group);
  for (const c of group.children) c.geometry.translate(0, -bb.min.y, -bb.min.z);
  return group;
}
