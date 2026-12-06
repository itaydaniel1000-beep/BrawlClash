// Living-room aquarium "complete set": black melamine stand cabinet with two overlay doors and
// brushed bar handles, a glass tank in black ABS bottom/top frames with a hinged black lid,
// natural gravel, a purple plastic plant, moss clump, driftwood/rock, internal filter, a few fish.
// Water + glass are one transmissive volume (attenuating green-grey haze) with a Fresnel room
// reflection cube; green float-glass edges, black silicone, dirt/limescale overlays.
// Units: metres. Bottom on y = 0, centred on x/z = 0, front faces +z.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'aquarium';

  // ------------------------------------------------------------------ dimensions
  const SW = 0.822, SD = 0.412, SH = 0.70;        // stand (top slab overhangs the tank ~5 mm)
  const SLAB = 0.028;                              // stand top slab
  const HW = SW / 2, HD = SD / 2;
  const TZ = -0.004;                               // tank sits a few mm back on the stand
  const TW = 0.81, TD = 0.40, THW = TW / 2, THD = TD / 2;
  const BF = 0.035;                                // bottom frame height
  const GY0 = SH + BF, GY1 = GY0 + 0.45;           // visible glass
  const RIM = 0.03, LID = 0.055;
  const TOP = GY1 + RIM + LID;                     // 1.26
  const GT = 0.006;                                // glass thickness
  const GX = THW - 0.003, GZ = THD - 0.003;        // glass outer faces (frames 3 mm proud)
  const WL = GY1 - 0.025;                          // water line

  // ------------------------------------------------------------------ helpers
  let seed = 4127;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rr = (a, b) => a + (b - a) * rnd();
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tex = (c, srgb, rep) => {
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  function normalFromHeight(hf, w, h, strength, wrap = true) {
    const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    const at = (x, y) => { if (wrap) { x = (x + w) % w; y = (y + h) % h; } else { x = clamp(x, 0, w - 1); y = clamp(y, 0, h - 1); } return hf[y * w + x]; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  }
  const geos = new Map();                          // material -> geometries (merged at the end)
  const add = (mat, g) => { if (!geos.has(mat)) geos.set(mat, []); geos.get(mat).push(g); };
  const box = (w, h, d, x, y, z, r = 0, seg = 2) => {
    const g = r > 0 ? new RoundedBoxGeometry(w, h, d, seg, r) : new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z); return g;
  };
  const toNonIndexed = (g) => (g.index ? g.toNonIndexed() : g);
  const clean = (g) => { g = toNonIndexed(g); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) { g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); } return g; };

  // ================================================================== TEXTURES
  // ---- black melamine: very faint wood-grain print, satin sheen, smudges/fingerprints
  function melamine(w, h, opts = {}) {
    const col = canvas(w, h), rc = canvas(w, h), cc = col.getContext('2d'), rcx = rc.getContext('2d');
    const ci = cc.createImageData(w, h), ri = rcx.createImageData(w, h), hf = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h;
      const g = fbm(u * 3, v * 40 + fbm(u * 2, v * 3) * 6, 3);          // grain streaks (along door height)
      const n = fbm(u * 60, v * 60, 2);
      let L = 22 + (g - 0.5) * 5 + (n - 0.5) * 2;
      let R = 0.26 + (n - 0.5) * 0.05 + (g - 0.5) * 0.04;
      // smudges
      if (opts.smudges) for (const s of opts.smudges) {
        const dx = (u - s[0]) / s[2], dy = (v - s[1]) / s[3], dd = dx * dx + dy * dy;
        if (dd < 1) { const k = (1 - dd) * (0.5 + 0.5 * fbm(u * 90, v * 90, 2)); R += k * s[4]; L += k * s[5]; }
      }
      if (opts.dust) {
        const dk = opts.dust(u, v);
        const speck = hash(x * 3 + 7, y * 5 + 1) > 0.985 ? 1 : 0;
        L += dk * (14 + speck * 40) * (0.6 + 0.8 * fbm(u * 30, v * 30, 2)); R += dk * 0.35;
      }
      if (opts.rings) for (const s of opts.rings) {
        const d = Math.hypot((u - s[0]) * opts.aspect, v - s[1]);
        const ring = Math.exp(-Math.pow((d - s[2]) / 0.0025, 2)) * (0.6 + 0.4 * vnoise(Math.atan2(v - s[1], u - s[0]) * 6, 3));
        const fill = d < s[2] ? 0.15 * fbm(u * 200, v * 200, 1) : 0;
        L += (ring * 55 + fill * 20) * s[3]; R += (ring * 0.4 + fill * 0.2) * s[3];
      }
      const i = (y * w + x) * 4; L = clamp(L, 0, 255);
      ci.data[i] = L; ci.data[i + 1] = L; ci.data[i + 2] = L * 1.02; ci.data[i + 3] = 255;
      const rv = clamp(R, 0.05, 1) * 255; ri.data[i] = rv; ri.data[i + 1] = rv; ri.data[i + 2] = rv; ri.data[i + 3] = 255;
      hf[y * w + x] = g * 0.6 + n * 0.4;
    }
    cc.putImageData(ci, 0, 0); rcx.putImageData(ri, 0, 0);
    return { map: tex(col, true), roughnessMap: tex(rc, false), normalMap: tex(normalFromHeight(hf, w, h, 0.6), false) };
  }
  const melCarcass = melamine(256, 256);
  // fingerprint / palm smudges around the handle side of each door (u 0..1 across the door face)
  const melDoorL = melamine(256, 512, { smudges: [[0.88, 0.25, 0.12, 0.06, 0.18, 4], [0.92, 0.33, 0.06, 0.04, -0.12, 3], [0.80, 0.18, 0.05, 0.03, 0.2, 5], [0.7, 0.85, 0.2, 0.08, 0.1, 3]] });
  const melDoorR = melamine(256, 512, { smudges: [[0.12, 0.27, 0.10, 0.07, 0.2, 5], [0.07, 0.36, 0.05, 0.04, -0.1, 3], [0.25, 0.2, 0.06, 0.03, 0.15, 4], [0.5, 0.92, 0.25, 0.05, 0.12, 4]] });
  // top slab: dust settled along the front ledge + limescale rings near the front edge
  const melTop = melamine(1024, 512, {
    aspect: SW / SD,
    dust: (u, v) => clamp((v - 0.9) / 0.1, 0, 1) * 0.9 + clamp((0.06 - v) / 0.06, 0, 1) * 0.7 + 0.08,
    rings: [[0.18, 0.955, 0.012, 1], [0.205, 0.965, 0.008, 0.7], [0.63, 0.95, 0.015, 0.8], [0.66, 0.97, 0.006, 0.6]],
  });

  // ---- black ABS plastic frames/lid: fine moulded texture
  function plastic(w, h, opts = {}) {
    const col = canvas(w, h), rc = canvas(w, h), cc = col.getContext('2d'), rcx = rc.getContext('2d');
    const ci = cc.createImageData(w, h), ri = rcx.createImageData(w, h), hf = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h, n = vnoise(x * 0.9, y * 0.9), m = fbm(u * 8, v * 8, 3);
      let L = 24 + (m - 0.5) * 4 + (n - 0.5) * 3, R = 0.52 + (n - 0.5) * 0.12 + (m - 0.5) * 0.08;
      if (opts.dust) { const k = opts.dust(u, v, m); L += k * 14; R += k * 0.2; }
      if (opts.marks) for (const s of opts.marks) { const dx = (u - s[0]) / s[2], dy = (v - s[1]) / s[3], dd = dx * dx + dy * dy; if (dd < 1) { R -= (1 - dd) * 0.2; L += (1 - dd) * 2; } }
      const i = (y * w + x) * 4; L = clamp(L, 0, 255);
      ci.data[i] = L; ci.data[i + 1] = L; ci.data[i + 2] = L; ci.data[i + 3] = 255;
      const rv = clamp(R, 0.05, 1) * 255; ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = rv; ri.data[i + 3] = 255;
      hf[y * w + x] = n;
    }
    cc.putImageData(ci, 0, 0); rcx.putImageData(ri, 0, 0);
    return { map: tex(col, true), roughnessMap: tex(rc, false), normalMap: tex(normalFromHeight(hf, w, h, 0.5), false) };
  }
  const plFrame = plastic(256, 256);
  const plLid = plastic(512, 256, { dust: (u, v, m) => 0.25 + 0.5 * m * m, marks: [[0.3, 0.75, 0.1, 0.08], [0.7, 0.8, 0.08, 0.06]] });

  // ---- brushed steel
  function brushed() {
    const w = 64, h = 512, c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = 0.3 + (vnoise(x * 2.5, y * 0.03) - 0.5) * 0.18 + (hash(x, y >> 4) - 0.5) * 0.06;
      const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = clamp(v, 0, 1) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return tex(c, false);
  }

  // ---- gravel: mixed natural pebbles 3-8 mm
  const PEB = ['#b8955a', '#a07a46', '#cbab72', '#8a6a42', '#d8bf8a', '#6e5a40', '#a08c6a', '#e0cfa2', '#9a7a4e', '#c09a62', '#7a6a58', '#b0a088'];
  function gravelTex(w, h, wm, hm) {                // wm/hm = metres covered
    const col = canvas(w, h), cc = col.getContext('2d');
    const hf = new Float32Array(w * h);
    cc.fillStyle = '#1c160f'; cc.fillRect(0, 0, w, h);
    const ppm = w / wm;                              // px per metre
    const n = Math.floor((wm * hm) / (0.0065 * 0.0055) * 1.6);
    const hctx = canvas(w, h).getContext('2d');
    hctx.fillStyle = '#000'; hctx.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h;
      const s = (0.0038 + Math.pow(rnd(), 1.5) * 0.006) * ppm / 2;
      const ar = rr(0.65, 1), rot = rnd() * Math.PI;
      let colr = PEB[Math.floor(rnd() * PEB.length)];
      if (rnd() < 0.05) colr = '#3a332c'; if (rnd() < 0.03) colr = '#e2d8c4';
      for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) {
        const px = x + ox, py = y + oy;
        if (px < -s * 2 || px > w + s * 2 || py < -s * 2 || py > h + s * 2) continue;
        cc.save(); cc.translate(px, py); cc.rotate(rot); cc.scale(1, ar);
        const g = cc.createRadialGradient(-s * 0.35, -s * 0.4, s * 0.1, 0, 0, s);
        g.addColorStop(0, shade(colr, 1.3)); g.addColorStop(0.5, colr); g.addColorStop(0.85, shade(colr, 0.62)); g.addColorStop(1, shade(colr, 0.3));
        cc.fillStyle = g; cc.beginPath(); cc.arc(0, 0, s, 0, Math.PI * 2); cc.fill(); cc.restore();
        hctx.save(); hctx.translate(px, py); hctx.rotate(rot); hctx.scale(1, ar);
        const hg = hctx.createRadialGradient(0, 0, 0, 0, 0, s);
        hg.addColorStop(0, '#fff'); hg.addColorStop(0.6, '#bbb'); hg.addColorStop(1, '#000');
        hctx.globalCompositeOperation = 'lighten'; hctx.fillStyle = hg; hctx.beginPath(); hctx.arc(0, 0, s, 0, Math.PI * 2); hctx.fill(); hctx.restore();
      }
    }
    const hd = hctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < w * h; i++) hf[i] = hd[i * 4] / 255;
    // dark mulm / debris settled in the low spots between stones (tileable fbm)
    const ci = cc.getImageData(0, 0, w, h), cd = ci.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, low = 1 - hf[i], m = fbm(x / 40, y / 40, 3);
      const k = 1 - clamp((m - 0.55) * 2.2, 0, 1) * low * 0.75;
      cd[i * 4] *= k; cd[i * 4 + 1] *= k * 0.98; cd[i * 4 + 2] *= k * 0.95;
    }
    cc.putImageData(ci, 0, 0);
    return { map: tex(col, true), normalMap: tex(normalFromHeight(hf, w, h, 3.2), false) };
  }
  function shade(hex, k) {
    const c = new THREE.Color(hex); return '#' + new THREE.Color(clamp(c.r * k, 0, 1), clamp(c.g * k, 0, 1), clamp(c.b * k, 0, 1)).getHexString();
  }

  // ================================================================== MATERIALS
  const M = {};
  const env = roomCube(), envIn = interiorCube();
  const mel = (t, ns) => new THREE.MeshPhysicalMaterial({ color: 0xffffff, ...t, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(ns, ns), envMap: env, envMapIntensity: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.12 });
  M.melamine = mel(melCarcass, 0.12);
  M.doorL = mel(melDoorL, 0.1);
  M.doorR = mel(melDoorR, 0.1);
  M.top = mel(melTop, 0.1);
  M.shadowGap = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.9 });
  M.frame = new THREE.MeshStandardMaterial({ color: 0xffffff, ...plFrame, roughness: 0.62, metalness: 0, normalScale: new THREE.Vector2(0.2, 0.2), envMap: env, envMapIntensity: 0.8 });
  M.lid = new THREE.MeshStandardMaterial({ color: 0xffffff, ...plLid, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(0.25, 0.25), envMap: env, envMapIntensity: 0.8 });
  M.cap = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3, metalness: 0, envMap: env, envMapIntensity: 0.9 });
  const br = brushed();
  M.steel = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, metalness: 1, roughness: 0.8, roughnessMap: br, envMap: env, envMapIntensity: 1 });
  M.silicone = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.35 });
  M.glassEdge = new THREE.MeshPhysicalMaterial({ color: 0x2c4a3a, roughness: 0.1, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 });
  M.backFilm = new THREE.MeshStandardMaterial({ color: 0x0c0f12, roughness: 0.45 });

  // ---- room reflection cube (HDR float faces): cream walls, a ring-lamp cluster on the ceiling,
  // dark night balcony glass + curtain, sofa/table in front, dark TV. Used for glass, water, gloss.
  function roomCube() {
    const S = 128, faces = [];
    const floor = (ctx, y0) => { ctx.fillStyle = '#cfc8ba'; ctx.fillRect(0, y0, S, S - y0); ctx.strokeStyle = 'rgba(110,100,85,0.55)'; ctx.lineWidth = 1; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * S / 5, y0); ctx.lineTo(i * S / 5 + (i - 2.5) * 14, S); ctx.stroke(); } for (let k = 1; k < 4; k++) { const y = y0 + (S - y0) * k * k / 10; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke(); } };
    const lamps = [];                                   // [face, x, y, r] HDR ring emitters
    for (let f = 0; f < 6; f++) {
      const c = canvas(S, S), ctx = c.getContext('2d');
      ctx.fillStyle = '#e6e0d4'; ctx.fillRect(0, 0, S, S);
      const g = ctx.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(255,250,240,0.10)'); g.addColorStop(1, 'rgba(40,30,20,0.25)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
      if (f === 2) {                                    // +y ceiling
        ctx.fillStyle = '#ece7dd'; ctx.fillRect(0, 0, S, S);
        for (const [x, y] of [[54, 60], [72, 64], [62, 76], [76, 50]]) lamps.push([f, x, y, 8]);
      } else if (f === 3) { floor(ctx, 0); }
      else {
        floor(ctx, 98); ctx.fillStyle = 'rgba(70,60,50,0.5)'; ctx.fillRect(0, 95, S, 3);
        if (f === 4) {                                  // +z: room in front: sofa, coffee table, doorway, picture
          ctx.fillStyle = '#2f2b29'; ctx.fillRect(8, 66, 82, 34); ctx.fillStyle = '#3d3633'; ctx.fillRect(8, 58, 82, 12); ctx.fillRect(4, 58, 8, 42); ctx.fillRect(86, 58, 8, 42);
          ctx.fillStyle = '#b9824c'; ctx.fillRect(28, 100, 46, 9); ctx.fillStyle = '#6d4a2c'; ctx.fillRect(30, 109, 4, 12); ctx.fillRect(68, 109, 4, 12);
          ctx.fillStyle = '#6a5a4a'; ctx.fillRect(102, 26, 22, 72); ctx.fillStyle = '#1f2830'; ctx.fillRect(40, 24, 18, 22);
        } else if (f === 1) {                           // -x: night balcony glass + cream curtain
          ctx.fillStyle = '#23272b'; ctx.fillRect(0, 14, 70, 84); ctx.fillStyle = '#3a3f44'; ctx.fillRect(4, 18, 2, 80); ctx.fillRect(34, 18, 2, 80);
          ctx.fillStyle = '#8a7d66'; ctx.fillRect(10, 40, 14, 10); lamps.push([f, 20, 32, 2.5]);
          for (let x = 64; x < 112; x += 4) { ctx.fillStyle = (x / 4) % 2 ? '#efe8da' : '#d2c9b8'; ctx.fillRect(x, 8, 4, 90); }
        } else if (f === 0) {                           // +x: wall-mounted TV + white console
          ctx.fillStyle = '#0d0f11'; ctx.fillRect(18, 22, 90, 52);
          ctx.fillStyle = '#ece6d8'; ctx.fillRect(4, 78, 120, 20); ctx.fillStyle = '#b07a44'; ctx.fillRect(4, 76, 120, 4);
        } else {                                        // -z wall behind the tank
          ctx.fillStyle = '#dcd5c8'; ctx.fillRect(0, 0, S, 98);
        }
      }
      faces.push(c);
    }
    const toLin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const imgs = faces.map((c, f) => {
      const d = c.getContext('2d').getImageData(0, 0, S, S).data, out = new Float32Array(S * S * 4);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4; let e = 0;
        for (const [lf, lx, ly, lr] of lamps) if (lf === f) { const dd = Math.abs(Math.hypot(x - lx, y - ly) - lr); e += lr > 4 ? Math.exp(-dd * dd / 3) * 14 + Math.exp(-dd * dd / 40) * 1.2 : Math.exp(-(dd + lr) * (dd + lr) / 6) * 6; }
        out[i] = toLin(d[i]) + e; out[i + 1] = toLin(d[i + 1]) + e * 0.97; out[i + 2] = toLin(d[i + 2]) + e * 0.9; out[i + 3] = 1;
      }
      const t = new THREE.DataTexture(out, S, S, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
    });
    const t = new THREE.CubeTexture(imgs); t.type = THREE.FloatType; t.format = THREE.RGBAFormat; t.colorSpace = THREE.LinearSRGBColorSpace;
    t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }
  // ---- what the inside faces of the end panes mirror by total internal reflection: gravel band,
  // dim green water, dark back film, the purple plant
  function interiorCube() {
    const S = 64, imgs = [];
    for (let f = 0; f < 6; f++) {
      const out = new Float32Array(S * S * 4);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4, n = fbm(x / 3 + f * 7, y / 3, 2);
        let r = 0.018, g = 0.028, b = 0.024;
        if (f === 3 || (f !== 2 && y > S * 0.8)) { const k = 0.6 + 0.8 * n; r = 0.16 * k; g = 0.12 * k; b = 0.07 * k; }
        else if (f === 2) { r = 0.09; g = 0.11; b = 0.1; }
        else if ((f === 5 || f === 4) && Math.hypot((x - S * 0.35) / 10, (y - S * 0.5) / 18) < 1 && n > 0.4) { r = 0.07; g = 0.03; b = 0.13; }
        out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = 1;
      }
      const t = new THREE.DataTexture(out, S, S, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; imgs.push(t);
    }
    const t = new THREE.CubeTexture(imgs); t.type = THREE.FloatType; t.format = THREE.RGBAFormat; t.colorSpace = THREE.LinearSRGBColorSpace;
    t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }

  // Water + front glass as one volume: Fresnel reflection of the room, green-grey attenuation.
  M.water = new THREE.MeshPhysicalMaterial({
    color: 0xa9b8ae, metalness: 0, roughness: 0.02, transmission: 1, ior: 1.33, thickness: 0.07,
    attenuationColor: new THREE.Color(0x6f8a78), attenuationDistance: 0.55,
    specularIntensity: 0, envMap: env, envMapIntensity: 1, depthWrite: false,
  });
  // dry glass above the water line
  M.glass = new THREE.MeshPhysicalMaterial({
    color: 0xeef6f0, metalness: 0, roughness: 0.03, transmission: 1, ior: 1.5, thickness: 0.006,
    attenuationColor: new THREE.Color(0x5f8a6a), attenuationDistance: 0.25, specularIntensity: 0, envMap: env, envMapIntensity: 1, depthWrite: false,
  });
  // outer glass surface: additive Fresnel reflection of the room (physical F0 = 0.04 -> ~1 at grazing)
  M.reflect = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.015, metalness: 0, ior: 1.5, specularIntensity: 1,
    envMap: env, envMapIntensity: 30, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  // inner face of the end panes: total internal reflection of the tank interior at grazing angles
  M.tir = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, metalness: 0, ior: 1.5, specularIntensity: 1,
    envMap: envIn, envMapIntensity: 5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });

  // ================================================================== STAND
  const ZDF = HD;                                   // door front
  const DT = 0.018, ZC = ZDF - DT;                  // carcass front plane
  const ST = 0.018, SIDE_H = SH - SLAB;
  // sides to the floor (PVC edge band = 1.5 mm radius that catches light)
  for (const sx of [-1, 1]) add(M.melamine, box(ST, SIDE_H, ZC + HD - 0.004, sx * (HW - 0.003 - ST / 2), SIDE_H / 2, (ZC - HD + 0.004) / 2 + 0.0005, 0.0015, 3));
  // top slab, overhanging the sides by 3 mm
  add(M.top, box(SW, SLAB, SD, 0, SH - SLAB / 2, 0, 0.002, 3));
  // recessed plinth kick board, bottom shelf, back panel
  add(M.melamine, box(SW - 2 * ST - 0.008, 0.062, ST, 0, 0.031, ZC - 0.028 - ST / 2, 0.001));
  add(M.melamine, box(SW - 0.01, SIDE_H, 0.006, 0, SIDE_H / 2, -HD + 0.01));
  add(M.shadowGap, box(SW - 2 * ST - 0.01, 0.016, ZC + HD - 0.02, 0, 0.07, (ZC - HD) / 2));
  add(M.shadowGap, box(SW - 2 * ST - 0.01, SIDE_H - 0.08, 0.002, 0, SIDE_H / 2 + 0.03, ZC - 0.002));   // dark interior behind the reveals
  // two overlay doors, 3 mm reveals; the right door sags very slightly (gap wider at the bottom)
  const DY0 = 0.068, DY1 = SIDE_H - 0.003, DH = DY1 - DY0, DW = (SW - 0.006 - 0.003 - 0.006) / 2;
  {
    const gl = new RoundedBoxGeometry(DW, DH, DT, 3, 0.0018); gl.translate(-0.0015 - DW / 2, DY0 + DH / 2, ZC + DT / 2); add(M.doorL, gl);
    const gr = new RoundedBoxGeometry(DW, DH, DT, 3, 0.0018); gr.rotateZ(0.0025); gr.translate(0.0015 + DW / 2 + 0.0006, DY0 + DH / 2 - 0.0008, ZC + DT / 2); add(M.doorR, gr);
  }
  // bar handles near the meeting edges, ~0.18 m below the top
  {
    const HL = 0.14, HR = 0.0055, SO = 0.028, hy = DY1 - 0.17;
    for (const hx of [-0.04, 0.04]) {
      const rod = new THREE.CylinderGeometry(HR, HR, HL, 14, 1); rod.translate(hx, hy, ZDF + SO); add(M.steel, rod);
      for (const s of [-1, 1]) {
        const st = new THREE.CylinderGeometry(0.0048, 0.0052, SO, 12, 1); st.rotateX(Math.PI / 2); st.translate(hx, hy + s * (HL / 2 - 0.016), ZDF + SO / 2); add(M.steel, st);
        const cap = new THREE.SphereGeometry(HR, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); if (s < 0) cap.rotateX(Math.PI); cap.translate(hx, hy + s * HL / 2, ZDF + SO); add(M.steel, cap);
      }
    }
  }

  // ================================================================== TANK FRAMES + LID
  const TY = SH;
  // black rubber/ABS footing line, bottom channel with a slight chamfer step at the top
  add(M.shadowGap, box(TW - 0.006, 0.003, TD - 0.006, 0, TY + 0.0015, TZ));
  add(M.frame, box(TW, BF - 0.0075, TD, 0, TY + 0.003 + (BF - 0.0075) / 2, TZ, 0.003, 3));
  add(M.frame, box(TW - 0.005, 0.0055, TD - 0.005, 0, TY + BF - 0.00275, TZ, 0.002, 2));
  // moulded corner caps (glossier) on the bottom channel
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(M.cap, box(0.03, BF - 0.006, 0.03, sx * (THW - 0.0145), TY + 0.003 + (BF - 0.006) / 2, TZ + sz * (THD - 0.0145), 0.004, 3));
  // top rim: four bars around the glass, corner caps
  const RY = GY1 + RIM / 2;
  add(M.frame, box(TW, RIM, 0.026, 0, RY, TZ + THD - 0.013, 0.003, 3));
  add(M.frame, box(TW, RIM, 0.026, 0, RY, TZ - THD + 0.013, 0.003, 3));
  add(M.frame, box(0.026, RIM, TD - 0.048, -THW + 0.013, RY, TZ, 0.003, 3));
  add(M.frame, box(0.026, RIM, TD - 0.048, THW - 0.013, RY, TZ, 0.003, 3));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(M.cap, box(0.03, RIM + 0.001, 0.03, sx * (THW - 0.0145), RY, TZ + sz * (THD - 0.0145), 0.004, 3));
  add(M.frame, box(TW - 0.04, 0.004, TD - 0.04, 0, GY1 + RIM - 0.002, TZ));        // lid seat (blocks the gap)
  // lid: fixed rear section + hinged front feed flap; rounded 4-5 mm edges, hairline hinge gap
  const LY0 = GY1 + RIM + 0.0012, LH = LID - 0.0012;
  const FL = 0.13;                                   // flap depth
  const zSplit = TZ + THD - FL;
  {
    // rear section with a cable/filter cut-out notch at the back right
    const rd = TD - FL - 0.002, rz = TZ - THD + rd / 2;
    add(M.lid, box(TW - 0.002, LH, rd, 0, LY0 + LH / 2, rz, 0.0045, 3));
    add(M.shadowGap, box(0.05, 0.016, 0.014, 0.30, LY0 + 0.007, TZ - THD + 0.0065));      // cut-out
    // front flap slightly lower top surface, with a finger notch at the front centre
    add(M.lid, box(TW - 0.002, LH - 0.0025, FL - 0.002, 0, LY0 + (LH - 0.0025) / 2, TZ + THD - FL / 2 + 0.001, 0.0045, 3));
    add(M.shadowGap, box(TW - 0.016, LH - 0.006, 0.0022, 0, LY0 + (LH - 0.006) / 2 + 0.001, zSplit));
    // hinge knuckles along the split line
    for (const hx of [-0.3, -0.1, 0.1, 0.3]) { const k = new THREE.CylinderGeometry(0.0042, 0.0042, 0.05, 10); k.rotateZ(Math.PI / 2); k.translate(hx, LY0 + LH - 0.0035, zSplit); add(M.cap, k); }
    add(M.shadowGap, box(0.07, 0.011, 0.0012, 0, LY0 + LH - 0.0105, TZ + THD + 0.0004));    // finger notch (dark recess)
    add(M.cap, box(0.076, 0.002, 0.004, 0, LY0 + LH - 0.0165, TZ + THD + 0.001, 0.0008));   // notch lip catching light
  }

  // ================================================================== GLASS / WATER
  const iz0 = TZ - GZ, iz1 = TZ + GZ;               // glass outer z
  {
    const wg = new THREE.BoxGeometry(2 * GX, WL - GY0 + 0.004, 2 * GZ); wg.translate(0, (WL + GY0 - 0.004) / 2, TZ);
    const water = new THREE.Mesh(wg, M.water); water.name = 'water+glass'; water.renderOrder = 1; group.add(water);
    // dry glass band above the water line (front, back, ends)
    const bh = GY1 - WL + 0.003, by = (WL + GY1) / 2;
    const gb = mergeGeometries([
      box(2 * GX, bh, GT, 0, by, iz1 - GT / 2), box(2 * GX, bh, GT, 0, by, iz0 + GT / 2),
      box(GT, bh, 2 * GZ - 2 * GT, -GX + GT / 2, by, TZ), box(GT, bh, 2 * GZ - 2 * GT, GX - GT / 2, by, TZ),
    ].map(clean));
    const gm = new THREE.Mesh(gb, M.glass); group.add(gm);
  }
  // reflection skins on the outer glass faces + TIR mirrors on the inside of the end panes
  {
    const GHt = GY1 - GY0, gy = (GY0 + GY1) / 2, sk = [];
    const f = new THREE.PlaneGeometry(2 * GX, GHt); f.translate(0, gy, iz1 + 0.0003); sk.push(f);
    const bk = new THREE.PlaneGeometry(2 * GX, GHt); bk.rotateY(Math.PI); bk.translate(0, gy, iz0 - 0.0016); sk.push(bk);
    for (const sx of [-1, 1]) { const e = new THREE.PlaneGeometry(2 * GZ, GHt); e.rotateY(sx * Math.PI / 2); e.translate(sx * (GX + 0.0003), gy, TZ); sk.push(e); }
    const rm = new THREE.Mesh(mergeGeometries(sk.map(clean)), M.reflect); rm.renderOrder = 6; rm.name = 'glass-reflection'; group.add(rm);
    const ti = [];
    for (const sx of [-1, 1]) { const e = new THREE.PlaneGeometry(2 * GZ - 2 * GT, WL - GY0); e.rotateY(-sx * Math.PI / 2); e.translate(sx * (GX - GT - 0.0004), (WL + GY0) / 2, TZ); ti.push(e); }
    const tm = new THREE.Mesh(mergeGeometries(ti.map(clean)), M.tir); tm.renderOrder = 2; tm.name = 'tir'; group.add(tm);
  }
  // back background film on the outside of the back pane
  add(M.backFilm, box(2 * GX - 0.002, GY1 - GY0, 0.0008, 0, (GY0 + GY1) / 2, iz0 - 0.0006));
  // green float-glass edges seen at the corners (front pane edges and end-pane edges)
  for (const sx of [-1, 1]) {
    add(M.glassEdge, box(GT, GY1 - GY0, 0.0006, sx * (GX - GT / 2), (GY0 + GY1) / 2, iz1 + 0.0004));   // end-pane edge facing front
    add(M.glassEdge, box(0.0006, GY1 - GY0, GT, sx * (GX + 0.0004), (GY0 + GY1) / 2, iz1 - GT / 2));   // front-pane edge facing side
    add(M.glassEdge, box(0.0006, GY1 - GY0, GT, sx * (GX + 0.0004), (GY0 + GY1) / 2, iz0 + GT / 2));
    add(M.glassEdge, box(GT, GY1 - GY0, 0.0006, sx * (GX - GT / 2), (GY0 + GY1) / 2, iz0 - 0.0009));
  }
  // black silicone beads in the four vertical inner corners + along the base
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const b = new THREE.CylinderGeometry(0.0042, 0.0042, GY1 - GY0 - 0.004, 4, 1);
    b.rotateY(Math.PI / 4); b.translate(sx * (GX - GT - 0.0012), (GY0 + GY1) / 2, TZ + sz * (GZ - GT - 0.0012)); add(M.silicone, b);
  }
  add(M.silicone, box(2 * GX - 2 * GT, 0.005, 0.005, 0, GY0 + 0.0025, iz1 - GT - 0.0025));
  add(M.silicone, box(2 * GX - 2 * GT, 0.005, 0.005, 0, GY0 + 0.0025, iz0 + GT + 0.0025));

  // ================================================================== GRAVEL
  const IX = GX - GT - 0.0005, IZ0 = iz0 + GT + 0.0005, IZ1 = iz1 - GT - 0.0005;
  const gH = (x, z) => {                             // gravel surface height above glass floor
    const t = (z - IZ1) / (IZ0 - IZ1);                // 0 front .. 1 back
    return 0.052 + t * 0.03 + (fbm(x * 9 + 3, z * 9, 3) - 0.5) * 0.014 + Math.exp(-Math.pow((x + 0.1) / 0.12, 2)) * 0.006 * t;
  };
  {
    const gt = gravelTex(1024, 512, 0.40, 0.20);
    M.gravel = new THREE.MeshStandardMaterial({ map: gt.map, normalMap: gt.normalMap, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.7, color: 0xffffff });
    [gt.map, gt.normalMap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
    const NX = 96, NZ = 44, w = 2 * IX, d = IZ1 - IZ0;
    const g = new THREE.PlaneGeometry(w, d, NX, NZ); g.rotateX(-Math.PI / 2); g.translate(0, 0, TZ);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, GY0 + 0.002 + gH(x, z) + (hash(Math.round(x * 900), Math.round(z * 900)) - 0.5) * 0.002);
      uv.setXY(i, (x + IX) / 0.40, (z - IZ0) / 0.20);
    }
    g.computeVertexNormals(); add(M.gravel, g);
    // cross-section skirts pressed against the front and end glass
    const skirt = (len, along, mk) => {
      const n = 80, pos = [], uvs = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const s = -len / 2 + (len * i) / n; const [x, z, nx, nz] = mk(s);
        const top = GY0 + 0.002 + gH(x, z);
        pos.push(x, GY0, z, x, top, z); uvs.push((s + len / 2) / 0.40 + along, 0, (s + len / 2) / 0.40 + along, (top - GY0) / 0.20);
        if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); sg.setIndex(idx); sg.computeVertexNormals(); return sg;
    };
    const fs = skirt(w, 0, (s) => [s, IZ1, 0, 1]);
    add(M.gravel, fs);
    const lsk = skirt(d, 0.3, (s) => [-IX, TZ - s, -1, 0]); add(M.gravel, lsk);
    const rsk = skirt(d, 0.6, (s) => [IX, TZ + s, 1, 0]); add(M.gravel, rsk);
    // individual 3D pebbles: pressed flat against the front glass and lying on the surface
    const pc = canvas(16, 4), pctx = pc.getContext('2d');
    PEB.concat(['#3a3029', '#e8dcc4', '#5c4c3a', '#c8b48c']).forEach((c, i) => { pctx.fillStyle = c; pctx.fillRect(i, 0, 1, 4); });
    const ptex = tex(pc, true); ptex.magFilter = ptex.minFilter = THREE.NearestFilter; ptex.generateMipmaps = false;
    M.pebble = new THREE.MeshPhysicalMaterial({ map: ptex, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.35, color: 0xffffff });
    const base = new THREE.IcosahedronGeometry(1, 0);
    const pebble = (x, y, z, r, flatZ) => {
      const g = base.clone(), p = g.attributes.position, nrm = new Float32Array(p.count * 3), uvA = new Float32Array(p.count * 2);
      const sx = rr(0.8, 1.25), sy = rr(0.55, 0.85), sz = flatZ ? 0.55 : rr(0.8, 1.2), ci = Math.floor(rnd() * 16), rot = rnd() * Math.PI;
      for (let i = 0; i < p.count; i++) {
        let vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
        nrm[i * 3] = vx / sx; nrm[i * 3 + 1] = vy / sy; nrm[i * 3 + 2] = vz / sz;
        vx *= sx * r; vy *= sy * r; vz *= sz * r;
        const c = Math.cos(rot), sn = Math.sin(rot); const rx = vx * c - vy * sn * (flatZ ? 1 : 0), ry = flatZ ? vx * sn + vy * c : vy;
        const rz = flatZ ? vz : vz * c + vx * sn; const fx = flatZ ? rx : vx * c - vz * sn;
        p.setXYZ(i, fx + x, ry + y, (flatZ ? Math.min(rz, r * 0.25) : rz) + z); uvA[i * 2] = (ci + 0.5) / 16; uvA[i * 2 + 1] = 0.5;
      }
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.normalizeNormals(); g.setAttribute('uv', new THREE.BufferAttribute(uvA, 2));
      add(M.pebble, g);
    };
    for (let i = 0; i < 300; i++) {                  // against the front pane (seen in section)
      const x = rr(-IX + 0.005, IX - 0.005), top = gH(x, IZ1);
      const y = GY0 + 0.003 + Math.pow(rnd(), 0.7) * (top - 0.002);
      pebble(x, y, IZ1 - 0.0028, rr(0.0022, 0.0042), true);
    }
    for (let i = 0; i < 230; i++) {                  // loose on top, mostly in the front half
      const x = rr(-IX + 0.006, IX - 0.006), z = IZ1 - 0.004 - Math.pow(rnd(), 1.6) * (IZ1 - IZ0) * 0.8;
      pebble(x, GY0 + 0.002 + gH(x, z) + 0.0008, z, rr(0.0022, 0.0045), false);
    }
  }

  // ================================================================== PLANTS & DECOR
  // purple plastic plant: alpha-tested fronds on curved quads
  function frondTex(main, dark, tipCol, flowers) {
    const W = 128, H = 256, c = canvas(W, H), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = shade(dark, 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.quadraticCurveTo(W / 2 + 6, H / 2, W / 2, 4); ctx.stroke();
    for (let y = H - 8; y > 4; y -= 3) {
      const t = 1 - y / H, len = (16 + 38 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05)) ) * (0.75 + 0.45 * rnd());
      for (const s of [-1, 1]) {
        const ang = s * (0.5 + 0.5 * rnd()) - Math.PI / 2;
        const x0 = W / 2 + Math.sin(t * Math.PI) * 4, x1 = x0 + Math.cos(ang) * len * 0.9 * s * s, y1 = y - Math.sin(-ang) * len * 0.5 - len * 0.35;
        const g = ctx.createLinearGradient(x0, y, x1, y1); g.addColorStop(0, dark); g.addColorStop(0.6, main); g.addColorStop(1, tipCol);
        ctx.strokeStyle = g; ctx.lineWidth = 3.2 + rnd() * 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y - len * 0.1, x1, y1); ctx.stroke();
      }
    }
    if (flowers) for (let i = 0; i < 22; i++) {
      const x = W / 2 + rr(-44, 44), y = rr(10, H * 0.6), r = rr(4, 8);
      ctx.fillStyle = rnd() < 0.55 ? '#d070a0' : '#e8d8e0';
      for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(x + Math.cos(k * 1.256) * r * 0.8, y + Math.sin(k * 1.256) * r * 0.8, r * 0.7, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#f2e6a0'; ctx.beginPath(); ctx.arc(x, y, r * 0.35, 0, 7); ctx.fill();
    }
    return tex(c, true);
  }
  function frondGeo(x0, z0, h, w, yaw, lean, bend) {
    const g = new THREE.PlaneGeometry(w, h, 1, 6); g.translate(0, h / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), t = y / h, x = p.getX(i);
      p.setZ(i, -bend * t * t * h + Math.abs(x) * 0.3); p.setX(i, x * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.1))));
    }
    g.rotateX(-lean); g.rotateY(yaw); g.translate(x0, 0, z0); return g;
  }
  const plantBase = GY0 + 0.002;
  {
    M.frondA = new THREE.MeshStandardMaterial({ map: frondTex('#6a3fb0', '#3a1f66', '#8c62d0', false), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.5, color: 0xd8ccec });
    M.frondB = new THREE.MeshStandardMaterial({ map: frondTex('#4b2a8a', '#2a1650', '#7a4cc0', true), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.5, color: 0xd8ccec });
    const px = -0.13, pz = TZ - 0.03;
    for (let i = 0; i < 95; i++) {
      const a = rnd() * Math.PI * 2, r = rr(0, 0.045), h = 0.13 + 0.22 * Math.sqrt(rnd()), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r * 0.8;
      const yb = gH(x, z) + plantBase - 0.01;
      const g = frondGeo(0, 0, h, rr(0.09, 0.14), a + Math.PI / 2 + rr(-0.5, 0.5), (h < 0.22 ? rr(0.35, 0.7) : rr(0.08, 0.35)), rr(0.1, 0.3));
      g.rotateZ(0.06);                                   // whole plant leans slightly right
      g.translate(x, yb, z); add(i % 3 === 0 ? M.frondB : M.frondA, g);
    }
    // weighted base disc
    const base = new THREE.CylinderGeometry(0.03, 0.035, 0.012, 14); base.translate(px, gH(px, pz) + plantBase - 0.002, pz);
    M.darkPlastic = new THREE.MeshStandardMaterial({ color: 0x1d1a1f, roughness: 0.6 }); add(M.darkPlastic, base);
  }
  // green clump at the plant's base: moss ball + a few plastic grass blades
  {
    const c = canvas(128, 128), ctx = c.getContext('2d'), img = ctx.createImageData(128, 128), hf = new Float32Array(128 * 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const n = fbm(x / 9, y / 9, 4), f = hash(x, y), i = (y * 128 + x) * 4;
      const k = 0.55 + 0.6 * n + (f - 0.5) * 0.35;
      img.data[i] = 0x3c * k; img.data[i + 1] = 0x8c * k; img.data[i + 2] = 0x3a * k; img.data[i + 3] = 255; hf[y * 128 + x] = n * 0.5 + f * 0.5;
    }
    ctx.putImageData(img, 0, 0);
    M.moss = new THREE.MeshStandardMaterial({ map: tex(c, true, [3, 2]), normalMap: tex(normalFromHeight(hf, 128, 128, 4), false, [3, 2]), roughness: 0.95, color: 0x9aaa96 });
    const g = new THREE.IcosahedronGeometry(0.045, 3); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = 1 + (fbm(v.x * 60 + 5, v.y * 60 + v.z * 40, 3) - 0.5) * 0.35; v.multiplyScalar(k); v.y *= 0.62; p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); const mx = -0.075, mz = TZ + 0.06; g.translate(mx, gH(mx, mz) + plantBase + 0.018, mz); add(M.moss, g);
    M.grass = new THREE.MeshStandardMaterial({ map: frondTex('#58b048', '#2f7a2c', '#7ccc5a', false), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.5, color: 0xb8c8b0 });
    for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, x = -0.035 + Math.cos(a) * 0.015, z = TZ + 0.07 + Math.sin(a) * 0.012; const fg = frondGeo(0, 0, rr(0.05, 0.08), 0.05, a, 0.3, 0.1); fg.translate(x, gH(x, z) + plantBase - 0.005, z); add(M.grass, fg); }
  }
  // dark driftwood root + a rock in the middle
  {
    M.wood = new THREE.MeshStandardMaterial({ color: 0x3a2a2a, roughness: 0.85 });
    const c = canvas(64, 256), ctx = c.getContext('2d'), img = ctx.createImageData(64, 256), hf = new Float32Array(64 * 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const n = fbm(x / 3, y / 30, 4), i = (y * 64 + x) * 4, k = 0.6 + n * 0.8; img.data[i] = 0x4a * k; img.data[i + 1] = 0x34 * k; img.data[i + 2] = 0x30 * k; img.data[i + 3] = 255; hf[y * 64 + x] = n; }
    ctx.putImageData(img, 0, 0);
    M.wood.map = tex(c, true); M.wood.normalMap = tex(normalFromHeight(hf, 64, 256, 3), false); M.wood.color.set(0xffffff);
    const branch = (pts, r0, r1) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])));
      const g = new THREE.TubeGeometry(curve, 16, 1, 7, false); const p = g.attributes.position, n = g.attributes.normal;
      // taper: rebuild ring radii
      const segs = 17, ring = 8;
      for (let s = 0; s < segs; s++) {
        const t = s / (segs - 1), cp = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
        for (let k = 0; k < ring; k++) { const i = s * ring + k; const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i); const wob = 1 + (hash(s, k) - 0.5) * 0.3; p.setXYZ(i, cp.x + nx * r * wob, cp.y + ny * r * wob, cp.z + nz * r * wob); }
      }
      g.computeVertexNormals(); return g;
    };
    const b0 = GY0 + 0.055;
    add(M.wood, branch([[0.0, b0, TZ - 0.02], [0.05, b0 + 0.03, TZ - 0.03], [0.1, b0 + 0.09, TZ - 0.06], [0.12, b0 + 0.17, TZ - 0.08]], 0.016, 0.005));
    add(M.wood, branch([[0.06, b0 + 0.035, TZ - 0.035], [0.04, b0 + 0.09, TZ - 0.02], [0.01, b0 + 0.14, TZ - 0.04]], 0.009, 0.003));
    add(M.wood, branch([[-0.03, b0 - 0.005, TZ + 0.02], [0.0, b0, TZ - 0.02], [0.04, b0 - 0.002, TZ + 0.03]], 0.012, 0.006));
    M.rock = new THREE.MeshStandardMaterial({ color: 0x4a3c3a, roughness: 0.9, normalMap: M.wood.normalMap });
    const rg = new THREE.IcosahedronGeometry(0.05, 2); const rp = rg.attributes.position;
    for (let i = 0; i < rp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(rp, i); v.multiplyScalar(1 + (fbm(v.x * 30 + 9, v.y * 30 + v.z * 30, 3) - 0.5) * 0.6); v.y *= 0.7; v.x *= 1.3; rp.setXYZ(i, v.x, v.y, v.z); }
    rg.computeVertexNormals(); rg.translate(0.1, GY0 + 0.07, TZ - 0.08); add(M.rock, rg);
  }
  // black internal filter in the back-right corner + heater + outlet pipe
  {
    M.filter = new THREE.MeshStandardMaterial({ color: 0x141515, roughness: 0.5 });
    const fx = IX - 0.05, fz = IZ0 + 0.045, fy0 = GY0 + 0.06, fy1 = WL - 0.015;
    add(M.filter, box(0.09, fy1 - fy0, 0.08, fx, (fy0 + fy1) / 2, fz, 0.006));
    for (let k = 0; k < 9; k++) add(M.shadowGap, box(0.06, 0.004, 0.002, fx, fy0 + 0.04 + k * 0.022, fz + 0.04));
    add(M.filter, box(0.03, 0.03, 0.04, fx - 0.03, fy1 - 0.02, fz + 0.055, 0.004));
    const pipe = new THREE.CylinderGeometry(0.008, 0.008, 0.06, 10); pipe.rotateZ(Math.PI / 2); pipe.translate(fx - 0.07, fy1 - 0.02, fz + 0.06); add(M.filter, pipe);
    M.heaterGlass = new THREE.MeshStandardMaterial({ color: 0x5a6660, roughness: 0.15, metalness: 0.2 });
    const ht = new THREE.CylinderGeometry(0.011, 0.011, 0.22, 12); ht.rotateZ(0.08); ht.translate(fx - 0.085, WL - 0.13, IZ0 + 0.02); add(M.heaterGlass, ht);
    const hc = new THREE.CylinderGeometry(0.0125, 0.0125, 0.04, 12); hc.translate(fx - 0.092, WL - 0.02, IZ0 + 0.02); add(M.filter, hc);
  }
  // a few small fish
  {
    M.fishO = new THREE.MeshStandardMaterial({ color: 0xc8682a, roughness: 0.35, metalness: 0.1 });
    M.fishS = new THREE.MeshStandardMaterial({ color: 0x8c9aa0, roughness: 0.3, metalness: 0.3 });
    const fish = (x, y, z, yaw, L, mat) => {
      const b = new THREE.SphereGeometry(1, 10, 6); b.scale(L * 0.5, L * 0.2, L * 0.09);
      const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([-L * 0.45, 0, 0, -L * 0.75, L * 0.15, 0, -L * 0.75, -L * 0.15, 0], 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2)); t.computeVertexNormals();
      const tb = t.clone(); tb.index = null; const pa = tb.attributes.position; // back face
      const tb2 = new THREE.BufferGeometry(); tb2.setAttribute('position', new THREE.Float32BufferAttribute([pa.getX(0), pa.getY(0), 0, pa.getX(2), pa.getY(2), 0, pa.getX(1), pa.getY(1), 0], 3)); tb2.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2)); tb2.computeVertexNormals();
      const g = mergeGeometries([clean(b), clean(t), clean(tb2)]); g.rotateY(yaw); g.translate(x, y, z); add(mat, g);
    };
    fish(-0.25, GY0 + 0.21, TZ + 0.02, 0.3, 0.04, M.fishO);
    fish(0.02, GY0 + 0.27, TZ - 0.05, Math.PI + 0.2, 0.035, M.fishS);
    fish(0.2, GY0 + 0.17, TZ + 0.05, 0.1, 0.045, M.fishO);
    fish(-0.02, GY0 + 0.15, TZ + 0.08, Math.PI - 0.4, 0.03, M.fishS);
    fish(0.28, GY0 + 0.25, TZ - 0.02, Math.PI, 0.038, M.fishS);
  }
  // water surface (silvery, just below the waterline, seen only through the dry band)
  {
    const ws = new THREE.PlaneGeometry(2 * IX, IZ1 - IZ0); ws.rotateX(-Math.PI / 2); ws.translate(0, WL - 0.0006, TZ);
    M.surface = new THREE.MeshStandardMaterial({ color: 0x9aa8a0, metalness: 0.9, roughness: 0.15, transparent: true, opacity: 0.7, envMap: env, side: THREE.DoubleSide, depthWrite: false });
    const m = new THREE.Mesh(ws, M.surface); m.renderOrder = 3; group.add(m);
  }

  // ================================================================== DIRT OVERLAYS ON GLASS
  function dirtTex(W, H, wm, hm, front) {
    const c = canvas(W, H), ctx = c.getContext('2d'); ctx.clearRect(0, 0, W, H);
    const wy = (1 - (WL - GY0) / (GY1 - GY0)) * H;            // waterline in px from top
    // limescale / evaporation line + meniscus band
    for (let x = 0; x < W; x += 2) {
      const a = 0.35 + 0.35 * fbm(x / 20, 1, 3);
      ctx.fillStyle = `rgba(235,235,225,${a})`; ctx.fillRect(x, wy - 5 - fbm(x / 40, 2) * 6, 2, 3 + fbm(x / 13, 5) * 4);
      ctx.fillStyle = `rgba(250,252,250,${0.35})`; ctx.fillRect(x, wy - 1, 2, 2);
    }
    // algae / biofilm haze in the lower corners
    for (const cx of [0, W]) { const g = ctx.createRadialGradient(cx, H, 0, cx, H, W * 0.22); g.addColorStop(0, 'rgba(70,110,60,0.35)'); g.addColorStop(1, 'rgba(70,110,60,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    const g2 = ctx.createLinearGradient(0, H, 0, H * 0.82); g2.addColorStop(0, 'rgba(80,110,70,0.18)'); g2.addColorStop(1, 'rgba(80,110,70,0)'); ctx.fillStyle = g2; ctx.fillRect(0, H * 0.82, W, H * 0.18);
    // dust specks and dried water spots on the outside
    for (let i = 0; i < (front ? 900 : 300); i++) { ctx.fillStyle = `rgba(230,228,220,${rr(0.08, 0.3)})`; ctx.fillRect(rnd() * W, rnd() * H, 1, 1); }
    for (let i = 0; i < (front ? 40 : 12); i++) {
      const x = rnd() * W, y = H * (0.45 + 0.55 * Math.pow(rnd(), 0.7)), r = rr(2, 6);
      ctx.strokeStyle = `rgba(240,240,235,${rr(0.15, 0.35)})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, y, r, r * rr(0.7, 1), rnd() * 3, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(240,240,235,0.06)'; ctx.fill();
    }
    if (front) { // faint wiped smear arc
      ctx.filter = 'blur(10px)'; ctx.strokeStyle = 'rgba(235,235,230,0.035)'; ctx.lineWidth = 50; ctx.beginPath(); ctx.arc(W * 0.55, H * 1.1, W * 0.35, Math.PI * 1.15, Math.PI * 1.6); ctx.stroke(); ctx.filter = 'none';
    }
    return tex(c, true);
  }
  {
    M.dirtF = new THREE.MeshStandardMaterial({ map: dirtTex(1024, 512, 0.8, 0.38, true), transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1 });
    M.dirtS = new THREE.MeshStandardMaterial({ map: dirtTex(512, 512, 0.36, 0.38, false), transparent: true, depthWrite: false, roughness: 0.8, side: THREE.DoubleSide });
    const fpl = new THREE.PlaneGeometry(2 * GX - 0.002, GY1 - GY0); fpl.translate(0, (GY0 + GY1) / 2, iz1 + 0.0009);
    const df = new THREE.Mesh(fpl, M.dirtF); df.renderOrder = 4; group.add(df);
    for (const sx of [-1, 1]) {
      const spl = new THREE.PlaneGeometry(2 * GZ - 0.002, GY1 - GY0); spl.rotateY(sx * Math.PI / 2); spl.translate(sx * (GX + 0.0009), (GY0 + GY1) / 2, TZ);
      const ds = new THREE.Mesh(spl, M.dirtS); ds.renderOrder = 4; group.add(ds);
    }
  }

  // ================================================================== ITEMS ON THE LID + CABLE
  {
    // fish-food tubs: yellow body, red/orange printed band (abstract, no text), coloured cap
    const tubTex = (body, band) => {
      const c = canvas(256, 128), ctx = c.getContext('2d');
      ctx.fillStyle = body; ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = band; ctx.fillRect(0, 40, 256, 52);
      ctx.fillStyle = '#f6e9b0'; ctx.fillRect(0, 44, 256, 3); ctx.fillRect(0, 85, 256, 3);
      ctx.fillStyle = '#2a5ea8'; ctx.beginPath(); ctx.ellipse(80, 66, 18, 10, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f2c81e'; for (let i = 0; i < 6; i++) ctx.fillRect(130 + i * 14, 58, 8, 16);
      for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(0,0,0,${rr(0, 0.05)})`; ctx.fillRect(rnd() * 256, rnd() * 128, 2, 2); }
      return tex(c, true);
    };
    const tubMat = new THREE.MeshPhysicalMaterial({ map: tubTex('#f2c81e', '#d0402a'), roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3 });
    const tubMat2 = new THREE.MeshPhysicalMaterial({ map: tubTex('#efc21a', '#e0662a'), roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xd8b014, roughness: 0.45 });
    const capMat2 = new THREE.MeshStandardMaterial({ color: 0xc23a22, roughness: 0.45 });
    const tub = (x, z, r, h, mb, mc) => {
      const b = new THREE.CylinderGeometry(r, r * 0.97, h, 24, 1, true); b.translate(x, TOP + h / 2, z); add(mb, b);
      const cap = new THREE.CylinderGeometry(r * 1.04, r * 1.04, h * 0.18, 24, 1); cap.translate(x, TOP + h + h * 0.09 - 0.002, z); add(mc, cap);
      const bot = new THREE.CircleGeometry(r * 0.97, 16); bot.rotateX(Math.PI / 2); bot.translate(x, TOP + 0.0005, z); add(mc, bot);
    };
    tub(-0.31, TZ + 0.09, 0.035, 0.1, tubMat, capMat);
    tub(-0.245, TZ + 0.115, 0.024, 0.068, tubMat2, capMat2);
    M.white = new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.5 });
    const wb = box(0.075, 0.012, 0.045, 0.24, TOP + 0.006, TZ - 0.09, 0.003); wb.rotateY(0); add(M.white, wb);
    // power cable from the back-right of the lid, down behind the stand
    M.cable = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.45 });
    const cz = TZ - THD;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.33, TOP - 0.02, cz + 0.02), new THREE.Vector3(0.335, TOP - 0.01, cz - 0.01), new THREE.Vector3(0.34, TOP - 0.06, cz - 0.022),
      new THREE.Vector3(0.345, 0.9, -HD - 0.014), new THREE.Vector3(0.33, 0.5, -HD - 0.016), new THREE.Vector3(0.35, 0.12, -HD - 0.02), new THREE.Vector3(0.37, 0.012, -HD - 0.05), new THREE.Vector3(0.40, 0.0045, -HD - 0.065), new THREE.Vector3(0.43, 0.0045, -HD - 0.07),
    ]);
    add(M.cable, new THREE.TubeGeometry(curve, 60, 0.0035, 6, false));
  }

  // ================================================================== soft contact shadow
  {
    const c = canvas(128, 128), ctx = c.getContext('2d');
    const im = ctx.createImageData(128, 128); const e = (t) => clamp(Math.min(t, 1 - t) / 0.12, 0, 1);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const a = Math.pow(e((x + 0.5) / 128) * e((y + 0.5) / 128), 1.5) * 255, i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = a; im.data[i + 3] = 255; }
    ctx.putImageData(im, 0, 0);
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, alphaMap: tex(c, false), depthWrite: false });
    const pl = new THREE.PlaneGeometry(SW + 0.03, SD + 0.03); pl.rotateX(-Math.PI / 2); pl.translate(0, 0.0015, 0);
    const s = new THREE.Mesh(pl, m); s.renderOrder = -1; group.add(s);
  }

  // ================================================================== merge per material
  for (const [mat, list] of geos) {
    const g = mergeGeometries(list.map(clean), false);
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = !mat.transparent && mat !== M.silicone && mat !== M.glassEdge;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
