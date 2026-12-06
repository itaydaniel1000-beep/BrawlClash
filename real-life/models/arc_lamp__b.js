// Arc floor lamp: a GENERIC design based on common real arc lamps.
// The reference photos of the flat do not show any arc lamp, so nothing here is
// matched to a real item in that room.
// Build: honed Carrara marble drum base (40 cm x 8 cm) on a recessed felt pad, black
// powder-coated socket with a clamp knob, a three-section telescoping steel stem
// (25 / 22 / 19 mm, satin black powder coat, satin-nickel locking collars). The stem
// rises almost vertical, bends into a smooth constant-curvature arc and ends in a
// short shepherd's-hook bend so the shade hangs from a vertical drop: nickel ferrule,
// swivel knuckle, crown cap, then a 40 cm spun-steel dome (rolled bead rim, faint
// lathe rings, black satin outside, warm-white enamel inside) holding a lit G95 globe
// bulb. A black braided cord leaves the back of the base at floor level, runs about
// 2.2 m along the floor through an inline foot switch and ends in a two-pin plug.
// Units: metres, front faces +z, the arc reaches along +x.
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';

export function build(THREE) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const V2 = (x, y) => new THREE.Vector2(x, y);
  const group = new THREE.Group();
  group.name = 'arc_lamp';

  // ------------------------------------------------------------ utilities
  let seed = 7331;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function makeNoise(n, s) {
    seed = s; const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd();
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = (i, j) => g[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
      const p = a(xi, yi), q = a(xi + 1, yi), r = a(xi, yi + 1), t = a(xi + 1, yi + 1);
      return p + (q - p) * ux + (r - p) * uy + (p - q - r + t) * ux * uy;
    };
  }
  const fbm = (nz, x, y, o = 5) => { let a = 0, f = 1, w = 0.5, s = 0; for (let i = 0; i < o; i++) { a += nz(x * f, y * f) * w; s += w; f *= 2; w *= 0.5; } return a / s; };
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, srgb, rx = 1, ry = 1) {
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function normalFromHeight(hf, w, h, strength) {
    const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const hx = hf[y * w + ((x + 1) % w)] - hf[y * w + ((x - 1 + w) % w)];
      const hy = hf[((y + 1) % h) * w + x] - hf[((y - 1 + h) % h) * w + x];
      const nx = -hx * strength, ny = hy * strength, nz = 1, l = Math.hypot(nx, ny, nz);
      const i = (y * w + x) * 4; img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  }
  const noShadow = (m) => { Object.defineProperty(m, 'castShadow', { get: () => false, set: () => {} }); return m; };

  // ------------------------------------------------------------ dimensions
  const R = 0.200, FELT = 0.005, H = 0.080, RISE = 0.006;   // base radius, felt height, marble side top, top dome rise
  const R1 = 0.0125, R2 = 0.0110, R3 = 0.0095;              // tube radii (25 / 22 / 19 mm)
  const J1 = 0.21, J2 = 0.535;                              // telescoping joints (fraction of stem length)

  // ------------------------------------------------------------ stem spine
  // One continuous bow, the way a long tube comes off a bending former: the tube
  // leaves the socket almost plumb, and its curvature rises and falls as one smooth
  // bell over the whole length (no constant-radius section, no separate hook). The
  // tube ends pointing about 45 degrees below horizontal, into a hinge from which the
  // shade hangs. Total turn, bell centre and width set the character; length and the
  // short plumb lower part are solved to hit the peak height and tip height.
  const domeY = (r) => H + RISE * (1 - Math.pow(Math.min(1, r / (R - 0.010)), 2));
  const SOCK_Y = domeY(0.045) - 0.002;
  const STEM_Y0 = SOCK_Y + 0.100;
  const PEAK = 2.075, TIPY = 1.83, LEAN = 0.010, TURN = 2.36, MU = 0.70, SIG = 0.55;
  let spinePts;
  {
    const N = 900, g = []; let S = 0;
    for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; const v = Math.exp(-(((u - MU) / SIG) ** 2)) * smooth(0, 0.2, u); g.push(v); S += v / N; }
    const unit = [V(0, 0, 0)]; let x = 0, y = 0, th = LEAN, pk = 0;
    for (let i = 0; i < N; i++) { th += (TURN - LEAN) * g[i] / S / N; x += Math.sin(th) / N; y += Math.cos(th) / N; unit.push(V(x, y, 0)); pk = Math.max(pk, y); }
    const L = (PEAK - TIPY) / (pk - y), sV = PEAK - STEM_Y0 - L * pk;
    const raw = [];
    const nS = Math.max(2, Math.ceil(sV / 0.04));
    for (let i = 0; i < nS; i++) { const s = sV * i / nS; raw.push(V(Math.sin(LEAN) * s, Math.cos(LEAN) * s, 0)); }
    const o = V(Math.sin(LEAN) * sV, Math.cos(LEAN) * sV, 0);
    for (let i = 0; i <= N; i += 6) raw.push(V(o.x + unit[i].x * L, o.y + unit[i].y * L, 0));
    // a little sag of the overhang under its own weight, a hair of sideways drift
    const XM = raw[raw.length - 1].x;
    spinePts = raw.map((p, i) => { const f = p.x / XM; return V(p.x, STEM_Y0 + p.y - Math.pow(Math.max(0, f), 2.2) * 0.012, Math.pow(Math.max(0, f), 2) * 0.007); });
  }
  const spine = new THREE.CatmullRomCurve3(spinePts, false, 'centripetal');
  class Arc extends THREE.Curve {
    constructor(t0, t1) { super(); this.t0 = t0; this.t1 = t1; }
    getPoint(t, out = new THREE.Vector3()) {
      const s = this.t0 + (this.t1 - this.t0) * t;
      if (s < 0) { spine.getPointAt(0, out); out.y += s * LEN0; return out; }
      return spine.getPointAt(Math.min(1, s), out);
    }
  }
  const LEN0 = spine.getLength();
  const full = new Arc(0, 1);
  const LEN = LEN0;

  // ------------------------------------------------------------ textures
  // Small-part powder coat: fine orange peel, tiled.
  const PW = 128;
  const pcR = canvas(PW, PW), pcH = new Float32Array(PW * PW);
  {
    const nF = makeNoise(64, 5);
    const rctx = pcR.getContext('2d'), rim = rctx.createImageData(PW, PW);
    for (let y = 0; y < PW; y++) for (let x = 0; x < PW; x++) {
      const u = x / PW, v = y / PW; const peel = nF(u * 32, v * 32) * 0.6 + nF(u * 16 + 7, v * 16 + 3) * 0.4;
      pcH[y * PW + x] = peel; const i = (y * PW + x) * 4;
      rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = clamp01(0.44 + (peel - 0.5) * 0.06) * 255; rim.data[i + 3] = 255;
    }
    rctx.putImageData(rim, 0, 0);
  }
  const pcN = normalFromHeight(pcH, PW, PW, 1.2);

  // Stem powder coat: one map spanning the whole stem (x = along, y = around), holding
  // the real colour (material colour is white). Each telescoping section was coated in
  // its own batch, so tone and sheen differ slightly between them. Glossier streaks run
  // lengthwise, the coat is hand-polished just below each joint, there are greasy
  // fingerprints at hand height, a grey-brown grime band over the lowest 12 cm, and a
  // faint film of dust on the upper face of the arc. Orange peel lives in the normal map.
  const SW = 2048, SHh = 64;
  const stC = canvas(SW, SHh), stR = canvas(SW, SHh), stH = new Float32Array(SW * SHh);
  {
    const nL = makeNoise(32, 11), nA = makeNoise(16, 29), nP = makeNoise(128, 37), nW = makeNoise(64, 53), nD = makeNoise(128, 61);
    const cctx = stC.getContext('2d'), cimg = cctx.createImageData(SW, SHh);
    const rctx = stR.getContext('2d'), rimg = rctx.createImageData(SW, SHh);
    const mPerPx = LEN / SW;
    const joints = [J1, J2];
    const secTone = [[31, 31, 32], [27, 27, 28.5], [33, 32, 31]], secRough = [0.33, 0.27, 0.36];
    for (let y = 0; y < SHh; y++) for (let x = 0; x < SW; x++) {
      const s = x / SW, a = y / SHh, sm = s * LEN;
      const sec = s < J1 ? 0 : s < J2 ? 1 : 2;
      const large = fbm(nL, s * 14, a * 2, 3);
      const streak = fbm(nA, s * 3, a * 16, 3);
      const peel = nP(x * mPerPx / 0.0018, a * 40) * 0.6 + nP(x * mPerPx / 0.0011 + 9, a * 70 + 5) * 0.4;
      let wear = 0;
      for (const j of joints) { const d = (j - s) * LEN; if (d > -0.004 && d < 0.10) wear = Math.max(wear, Math.exp(-Math.pow((d - 0.03) / 0.03, 2)) * smooth(0.35, 0.75, fbm(nW, x * 0.08, a * 8, 3))); }
      const finger = Math.max(0, fbm(nW, x * mPerPx * 60, a * 6 + 3, 3) - 0.6) * 4 * (Math.exp(-Math.pow((sm - 0.95) / 0.12, 2)) + Math.exp(-Math.pow((sm - 0.2) / 0.06, 2)));
      const grime = (1 - smooth(0.02, 0.14, sm)) * smooth(0.3, 0.7, fbm(nW, x * 0.3, a * 5 + 11, 4));
      const up = Math.max(0, Math.cos((a - 0.25) * Math.PI * 2)) * smooth(0.45, 0.6, s) * (1 - smooth(0.93, 0.99, s));
      const dust = up * smooth(0.35, 0.75, fbm(nD, x * mPerPx * 120, a * 30, 3));
      stH[y * SW + x] = peel;
      const i = (y * SW + x) * 4, t = secTone[sec], v = 1 + (large - 0.5) * 0.10 + wear * 0.10;
      const mix = (c, g, d) => c * v * (1 - grime * 0.55 - dust * 0.5) + g * grime * 0.55 + d * dust * 0.5;
      cimg.data[i] = mix(t[0], 58, 92); cimg.data[i + 1] = mix(t[1], 52, 90); cimg.data[i + 2] = mix(t[2], 46, 86); cimg.data[i + 3] = 255;
      const r = secRough[sec] + (large - 0.5) * 0.14 - Math.max(0, streak - 0.5) * 0.18 + (peel - 0.5) * 0.06 - wear * 0.12 - finger * 0.10 + grime * 0.30 + dust * 0.35;
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = clamp01(r) * 255; rimg.data[i + 3] = 255;
    }
    cctx.putImageData(cimg, 0, 0); rctx.putImageData(rimg, 0, 0);
  }
  const stN = normalFromHeight(stH, SW, SHh, 1.0);

  // Spun-steel shade (canvas y = along the profile, canvas top = crown). The spinning
  // tool leaves fine concentric ridges that telegraph through the black paint; the
  // paint has orange peel, fingerprints low on the skirt where it gets aimed, and
  // dust settled on the crown and shoulder. The map holds the real colour.
  const RW = 512, RH = 1024;
  const shC = canvas(RW, RH), shR = canvas(RW, RH), shH = new Float32Array(RW * RH);
  {
    const ring = new Float32Array(RH), ring2 = new Float32Array(RH); let acc = 0.5, acc2 = 0.5;
    for (let y = 0; y < RH; y++) { acc = acc * 0.5 + rnd() * 0.5; ring[y] = acc; acc2 = acc2 * 0.92 + rnd() * 0.08; ring2[y] = acc2; }
    const nP = makeNoise(128, 77), nS = makeNoise(16, 83), nF = makeNoise(32, 97), nD = makeNoise(128, 101), nT = makeNoise(64, 107);
    const cctx = shC.getContext('2d'), cimg = cctx.createImageData(RW, RH);
    const rctx = shR.getContext('2d'), rimg = rctx.createImageData(RW, RH);
    for (let y = 0; y < RH; y++) {
      const v = 1 - y / RH;
      const band = 0.5 + 0.5 * Math.sin(v * 420 + Math.sin(v * 23) * 3);
      for (let x = 0; x < RW; x++) {
        const u = x / RW;
        const peel = nP(u * 256, v * 512) * 0.55 + nP(u * 128 + 31, v * 256 + 7) * 0.45;
        const sheen = fbm(nS, u * 16, v * 6, 3);
        const smudge = Math.max(0, fbm(nF, u * 48, v * 30, 3) - 0.58) * 3.5 * (Math.exp(-Math.pow((v - 0.10) / 0.07, 2)) * smooth(0.3, 0.6, fbm(nS, u * 4 + 5, 2, 2)));
        const dust = smooth(0.55, 0.98, v) * smooth(0.3, 0.8, fbm(nD, u * 200, v * 120, 3)) * (0.6 + 0.4 * fbm(nT, u * 8, v * 4, 2));
        const h = ring[y] * 0.35 + band * 0.25 + ring2[y] * 0.3 + peel * 0.35; shH[y * RW + x] = h;
        const i = (y * RW + x) * 4, k = 1 + (ring2[y] - 0.5) * 0.12 + (sheen - 0.5) * 0.08;
        const d = dust * 0.45;
        cimg.data[i] = 27 * k * (1 - d) + 96 * d; cimg.data[i + 1] = 27 * k * (1 - d) + 93 * d; cimg.data[i + 2] = 28 * k * (1 - d) + 88 * d; cimg.data[i + 3] = 255;
        rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = clamp01(0.40 + (sheen - 0.5) * 0.12 + (ring[y] - 0.5) * 0.10 + (band - 0.5) * 0.05 + (peel - 0.5) * 0.06 + dust * 0.4 - smudge * 0.16) * 255; rimg.data[i + 3] = 255;
      }
    }
    cctx.putImageData(cimg, 0, 0); rctx.putImageData(rimg, 0, 0);
  }
  const shN = normalFromHeight(shH, RW, RH, 2.2);

  // Rolled bead (torus: u around the rim, v around the curl). Paint worn off in broken
  // patches along the outer crest, where it gets knocked: there the steel shows.
  const BDW = 1024, BDH = 32, bdC = canvas(BDW, BDH), bdM = canvas(BDW, BDH), bdR = canvas(BDW, BDH);
  {
    const nB = makeNoise(256, 131);
    const c1 = bdC.getContext('2d'), i1 = c1.createImageData(BDW, BDH), c2 = bdM.getContext('2d'), i2 = c2.createImageData(BDW, BDH), c3 = bdR.getContext('2d'), i3 = c3.createImageData(BDW, BDH);
    for (let y = 0; y < BDH; y++) for (let x = 0; x < BDW; x++) {
      const u = x / BDW, v = y / BDH;
      const crest = Math.exp(-Math.pow(Math.min(Math.abs(v - 0.0), Math.abs(v - 1)) / 0.09, 2)) + 0.6 * Math.exp(-Math.pow((v - 0.75) / 0.08, 2));
      const w = clamp01(crest * smooth(0.48, 0.66, fbm(nB, u * 260, v * 4, 4)));
      const i = (y * BDW + x) * 4;
      i1.data[i] = 26 + (150 - 26) * w; i1.data[i + 1] = 26 + (148 - 26) * w; i1.data[i + 2] = 27 + (144 - 27) * w; i1.data[i + 3] = 255;
      i2.data[i] = i2.data[i + 1] = i2.data[i + 2] = w * 255; i2.data[i + 3] = 255;
      i3.data[i] = i3.data[i + 1] = i3.data[i + 2] = (0.30 - w * 0.08) * 255; i3.data[i + 3] = 255;
    }
    c1.putImageData(i1, 0, 0); c2.putImageData(i2, 0, 0); c3.putImageData(i3, 0, 0);
  }

  // Brushed nickel for collars, ferrule, screws (streaks along canvas x)
  const BW = 32, BH = 256, brR = canvas(BW, BH), brH = new Float32Array(BW * BH);
  {
    const ctx = brR.getContext('2d'), img = ctx.createImageData(BW, BH);
    const line = new Float32Array(BH); for (let y = 0; y < BH; y++) line[y] = rnd();
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const s = line[y] * 0.7 + line[(y + 1) % BH] * 0.3; brH[y * BW + x] = s;
      const i = (y * BW + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = (0.26 + (s - 0.5) * 0.14) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const brN = normalFromHeight(brH, BW, BH, 0.8);

  // Carrara marble, honed. Cool grey-white ground with low-contrast clouds, soft
  // feathered primary veins of varying width that fade in and out, fainter secondary
  // veins, a slight crystalline grain, and scuffs around the outer ring (base edge).
  const MW = 512;
  const mC = canvas(MW, MW), mR = canvas(MW, MW), mH = new Float32Array(MW * MW);
  {
    const nA = makeNoise(8, 31), nB = makeNoise(16, 47), nC = makeNoise(128, 13), nD = makeNoise(4, 71), nE = makeNoise(32, 91), nG = makeNoise(8, 61);
    const ctx = mC.getContext('2d'), img = ctx.createImageData(MW, MW);
    const rctx = mR.getContext('2d'), rim = rctx.createImageData(MW, MW);
    for (let y = 0; y < MW; y++) for (let x = 0; x < MW; x++) {
      const u = x / MW, v = y / MW;
      // Carrara: turbulent domain-warped diagonal field; the vein sharpness itself is
      // modulated so veins swell, thin, fork and fade instead of keeping one width.
      const warp = fbm(nA, u * 2.2, v * 2.2, 6) * 2.6 + fbm(nB, u * 9 + 3, v * 9 + 1, 4) * 0.35;
      const p1 = (u * 0.85 + v * 1.55) * 2.0 + warp;
      const s1 = 1 - Math.abs(Math.sin(p1 * Math.PI));
      const sharp1 = 3 + 26 * Math.pow(fbm(nG, u * 4, v * 4, 4), 2.0);
      const gate1 = smooth(0.26, 0.56, fbm(nG, u * 2.2 + 11, v * 2.2 + 7, 5));
      const core1 = Math.pow(s1, sharp1), halo1 = Math.pow(s1, 1.6);
      const p2 = (u * 1.9 - v * 0.7) * 4.5 + fbm(nE, u * 4 + 5, v * 4 + 2, 6) * 3.2 + warp * 0.4;
      const s2 = 1 - Math.abs(Math.sin(p2 * Math.PI));
      const core2 = Math.pow(s2, 8 + 30 * fbm(nE, u * 7, v * 7, 3)), gate2 = smooth(0.50, 0.72, fbm(nE, u * 3 + 9, v * 3 + 4, 5));
      const cloud = fbm(nD, u * 2.5, v * 2.5, 6), cloud2 = fbm(nB, u * 6 + 17, v * 6 + 5, 5), grain = nC(u * 128, v * 128);
      const dark = core1 * gate1 * 0.42 + halo1 * gate1 * 0.12 + core2 * gate2 * 0.16 + smooth(0.40, 0.8, cloud) * 0.24 + (cloud2 - 0.5) * 0.10 + (grain - 0.5) * 0.04;
      mH[y * MW + x] = grain * 0.4 - (core1 * gate1 + core2 * gate2 * 0.4) * 0.12;
      const i = (y * MW + x) * 4;
      const base = [216, 215, 211], vc = [104, 110, 120];
      const d = clamp01(dark);
      const cool = (cloud - 0.5) * 10;
      img.data[i] = base[0] + (vc[0] - base[0]) * d - cool; img.data[i + 1] = base[1] + (vc[1] - base[1]) * d - cool * 0.5; img.data[i + 2] = base[2] + (vc[2] - base[2]) * d + cool * 0.2; img.data[i + 3] = 255;
      const r = 0.38 + (grain - 0.5) * 0.10 + core1 * gate1 * 0.05 + (cloud2 - 0.5) * 0.10;
      rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = r * 255; rim.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); rctx.putImageData(rim, 0, 0);
    for (let k = 0; k < 60; k++) {
      const a = rnd() * Math.PI * 2, rr = 0.44 + rnd() * 0.055, l = 0.005 + rnd() * 0.02;
      const cx = (0.5 + Math.cos(a) * rr) * MW, cy = (0.5 + Math.sin(a) * rr) * MW, b = a + 1.4 + (rnd() - 0.5);
      ctx.globalAlpha = 0.08 + rnd() * 0.10; ctx.strokeStyle = '#8f8c86'; ctx.lineWidth = 0.4 + rnd() * 0.8;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(b) * l * MW, cy + Math.sin(b) * l * MW); ctx.stroke();
      rctx.globalAlpha = 0.3; rctx.strokeStyle = '#a8a8a8'; rctx.lineWidth = 1 + rnd();
      rctx.beginPath(); rctx.moveTo(cx, cy); rctx.lineTo(cx + Math.cos(b) * l * MW, cy + Math.sin(b) * l * MW); rctx.stroke();
    }
    ctx.globalAlpha = 1; rctx.globalAlpha = 1;
  }
  const mN = normalFromHeight(mH, MW, MW, 0.6);

  // Braided cable
  const FW = 64, fabC = canvas(FW, FW);
  {
    const ctx = fabC.getContext('2d'), img = ctx.createImageData(FW, FW);
    for (let y = 0; y < FW; y++) for (let x = 0; x < FW; x++) {
      const w = (Math.sin((x + y) / FW * Math.PI * 16) * 0.5 + 0.5) * 0.6 + (Math.sin((x - y) / FW * Math.PI * 16) * 0.5 + 0.5) * 0.4;
      const k = 0.7 + w * 0.45 + (rnd() - 0.5) * 0.1; const i = (y * FW + x) * 4;
      img.data[i] = 36 * k; img.data[i + 1] = 35 * k; img.data[i + 2] = 34 * k; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // Shade interior: faint emissive bounce, brightest around the socket, falling off to
  // the rim (lathe v = 0 at the rim, 1 at the crown; canvas top = crown).
  const glowC = canvas(4, 128);
  {
    const ctx = glowC.getContext('2d'), gr = ctx.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0.0, '#fff4e2'); gr.addColorStop(0.18, '#f6dcb6'); gr.addColorStop(0.45, '#9c8160'); gr.addColorStop(0.8, '#3c3024'); gr.addColorStop(1.0, '#1c1712');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 4, 128);
  }

  // Contact shadow: dense right at the marble edge, then a broad soft falloff.
  const AOEXT = 0.13, AOS = R + AOEXT;
  const aoC = canvas(256, 256);
  {
    const ctx = aoC.getContext('2d'), gr = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    const st = (r) => Math.min(1, r / AOS);
    gr.addColorStop(0, '#f0f0f0'); gr.addColorStop(st(R - 0.01), '#f0f0f0'); gr.addColorStop(st(R + 0.002), '#d8d8d8');
    gr.addColorStop(st(R + 0.010), '#707070'); gr.addColorStop(st(R + 0.03), '#303030'); gr.addColorStop(st(R + 0.07), '#121212'); gr.addColorStop(1, '#000000');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 256, 256);
  }

  // ------------------------------------------------------------ materials
  const coat = new THREE.MeshPhysicalMaterial({ color: 0x1d1d1d, metalness: 0, roughness: 1, roughnessMap: tex(pcR, false, 3, 3), normalMap: tex(pcN, false, 3, 3), normalScale: V2(0.05, 0.05), clearcoat: 0.3, clearcoatRoughness: 0.35 });
  const stemCoat = new THREE.MeshPhysicalMaterial({ color: 0x1f1f1f, metalness: 0, roughness: 1, map: tex(stC, true), roughnessMap: tex(stR, false), normalMap: tex(stN, false), normalScale: V2(0.05, 0.05), clearcoat: 0.45, clearcoatRoughness: 0.22 });
  const shadeCoat = new THREE.MeshPhysicalMaterial({ color: 0x1c1c1c, metalness: 0.35, roughness: 1, map: tex(shC, true), roughnessMap: tex(shR, false), normalMap: tex(shN, false), normalScale: V2(0.06, 0.06), clearcoat: 0.12, clearcoatRoughness: 0.28 });
  const nickel = new THREE.MeshStandardMaterial({ color: 0xd2cfc8, metalness: 1, roughness: 0.75, roughnessMap: tex(brR, false, 1, 1), normalMap: tex(brN, false, 1, 1), normalScale: V2(0.2, 0.2), envMapIntensity: 1.8 });
  const enamel = new THREE.MeshPhysicalMaterial({ color: 0xefe9dd, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.15, emissive: 0xffe0b8, emissiveIntensity: 0.55, emissiveMap: tex(glowC, true) });
  const marble = new THREE.MeshPhysicalMaterial({ color: 0xdedede, map: tex(mC, true), roughnessMap: tex(mR, false), roughness: 1, normalMap: tex(mN, false), normalScale: V2(0.25, 0.25), clearcoat: 0.1, clearcoatRoughness: 0.45 });
  // darker, worn satin nickel for the small hanging hardware (ferrule, crown trim)
  const hw = new THREE.MeshStandardMaterial({ color: 0x9c9890, metalness: 1, roughness: 0.85, roughnessMap: tex(brR, false, 1, 1), normalMap: tex(brN, false, 1, 1), normalScale: V2(0.2, 0.2) });
  const beadMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: tex(bdC, true), metalness: 1, metalnessMap: tex(bdM, false), roughness: 1, roughnessMap: tex(bdR, false), clearcoat: 0.2, clearcoatRoughness: 0.3 });
  const felt = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 1 });
  const fabric = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex(fabC, true, 120, 2), roughness: 0.85 });
  const blackPlastic = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.4 });
  const whitePlastic = new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 0.45 });
  const bulbGlass = new THREE.MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.5, emissive: 0xffcf96, emissiveIntensity: 5 });

  const parts = new Map();
  const add = (mat, geo) => { if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(geo.index ? geo.toNonIndexed() : geo); return geo; };
  const lathe = (pts, seg, keep = false) => { const q = (!keep && pts[0][1] > pts[pts.length - 1][1]) ? pts.slice().reverse() : pts; return new THREE.LatheGeometry(q.map((p) => V2(p[0], p[1])), seg); };

  // ------------------------------------------------------------ base
  {
    // side band: rounded bottom arris + vertical face, mirrored cylindrical UV
    const side = lathe([[R - 0.008, FELT], [R - 0.0045, FELT + 0.0006], [R - 0.002, FELT + 0.002], [R - 0.0006, FELT + 0.0045], [R, FELT + 0.008], [R, H - 0.009]], 96);
    const sp = side.attributes.position, su = side.attributes.uv;
    for (let i = 0; i < sp.count; i++) { const a = Math.atan2(sp.getZ(i), sp.getX(i)); const f = a / (Math.PI * 2) + 0.5; su.setXY(i, 1 - Math.abs(2 * f - 1), sp.getY(i) / 0.40 + 0.31); }
    add(marble, side);
    const top = [[R, H - 0.009], [R - 0.0004, H - 0.0076], [R - 0.0076, H - 0.0004], [R - 0.009, H]];
    for (let i = 1; i <= 14; i++) { const r = (R - 0.010) * (1 - i / 14); top.push([r, domeY(r)]); }
    const tg = lathe(top, 96);
    const tp = tg.attributes.position, tu = tg.attributes.uv;
    for (let i = 0; i < tp.count; i++) tu.setXY(i, 0.5 + tp.getX(i) / (2 * R) * 0.99, 0.5 + tp.getZ(i) / (2 * R) * 0.99);
    add(marble, tg);
    // marble underside + felt pad recessed 12 mm, leaving a dark shadow gap all round
    const under = new THREE.RingGeometry(R - 0.024, R - 0.008, 64); under.rotateX(Math.PI / 2); under.translate(0, FELT, 0); add(marble, under);
    const pad = new THREE.CylinderGeometry(R - 0.012, R - 0.012, FELT, 64, 1, true); pad.translate(0, FELT / 2, 0); add(felt, pad);
    const padBot = new THREE.CircleGeometry(R - 0.012, 48); padBot.rotateX(Math.PI / 2); padBot.translate(0, 0.0003, 0); add(felt, padBot);
    // contact shadow decal on the floor (luminance alpha mask)
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(2 * AOS, 2 * AOS), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, opacity: 0.9, alphaMap: tex(aoC, false) }));
    ao.rotation.x = -Math.PI / 2; ao.position.y = 0.0008; ao.renderOrder = -1; noShadow(ao); ao.receiveShadow = false;
    group.add(ao);
  }

  // socket on the base: black flange, tapered body, clamp ring and T-knob
  {
    const sock = lathe([[0.0001, SOCK_Y + 0.004], [0.045, SOCK_Y], [0.046, SOCK_Y + 0.003], [0.044, SOCK_Y + 0.007], [0.034, SOCK_Y + 0.012], [0.024, SOCK_Y + 0.022], [0.0205, SOCK_Y + 0.030], [0.0195, SOCK_Y + 0.088], [0.0205, SOCK_Y + 0.090], [0.0205, SOCK_Y + 0.104], [0.0175, SOCK_Y + 0.108], [0.0001, SOCK_Y + 0.108]], 48);
    add(coat, sock);
    add(nickel, lathe([[0.0200, SOCK_Y + 0.086], [0.0214, SOCK_Y + 0.0868], [0.0214, SOCK_Y + 0.0922], [0.0200, SOCK_Y + 0.093]], 40));
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.9; const b = lathe([[0.0001, 0.0022], [0.0035, 0.0018], [0.0042, 0.0006], [0.0042, 0]], 12); b.translate(Math.cos(a) * 0.037, SOCK_Y + 0.0065, Math.sin(a) * 0.037); add(nickel, b); }
    const ka = Math.PI * 0.62; const dir = V(Math.cos(ka), 0, Math.sin(ka));
    const shaft = new THREE.CylinderGeometry(0.004, 0.004, 0.016, 12); shaft.rotateZ(Math.PI / 2); shaft.rotateY(-ka); shaft.translate(dir.x * 0.026, SOCK_Y + 0.066, dir.z * 0.026); add(nickel, shaft);
    const knob = lathe([[0.0001, 0], [0.011, 0], [0.012, 0.002], [0.012, 0.009], [0.010, 0.012], [0.0001, 0.012]], 18);
    knob.rotateZ(-Math.PI / 2); knob.rotateY(-ka); knob.translate(dir.x * 0.033, SOCK_Y + 0.066, dir.z * 0.033); add(blackPlastic, knob);
  }

  // ------------------------------------------------------------ stem
  const dj = 0.003 / LEN, din = 0.04 / LEN;
  const sections = [[-0.03, J1 - dj, R1], [J1 - din, J2 - dj, R2], [J2 - din, 1.0, R3]];
  for (const [a, b, r] of sections) {
    const segs = Math.round(130 * (b - a)) + (b === 1 ? 40 : 8);
    const g = new THREE.TubeGeometry(new Arc(a, b), segs, r, 16, false);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, a + (b - a) * uv.getX(i));
    add(stemCoat, g);
  }
  function placeAlong(geo, s, off = 0) {
    const ss = Math.min(1, Math.max(0, s));
    const p = full.getPoint(ss), t = full.getTangent(ss);
    const zAxis = V(0, 0, 1), xAxis = new THREE.Vector3().crossVectors(t, zAxis).normalize(), z2 = new THREE.Vector3().crossVectors(xAxis, t).normalize();
    const m = new THREE.Matrix4().makeBasis(xAxis, t, z2).setPosition(p.x + t.x * off, p.y + t.y * off, p.z + t.z * off);
    geo.applyMatrix4(m); return geo;
  }
  // telescoping joints: satin-nickel locking collar on the outer tube end (a clear,
  // bright band with chamfered ends) and a black knurled thumb screw facing +z
  for (const [s, r] of [[J1, R1], [J2, R2]]) {
    const RC = r + 0.0035, Lc = 0.042;
    add(nickel, placeAlong(lathe([[r - 0.0002, -Lc], [RC - 0.0016, -Lc], [RC, -Lc + 0.0018], [RC, -0.003], [RC - 0.0012, 0.0], [r - 0.0013, 0.0007], [r - 0.0018, 0.0007]], 28), s));
    // fine groove line on the collar
    add(coat, placeAlong(lathe([[RC - 0.0004, -Lc + 0.0062], [RC + 0.0001, -Lc + 0.0064], [RC + 0.0001, -Lc + 0.0080], [RC - 0.0004, -Lc + 0.0082]], 28), s));
    const shaft = new THREE.CylinderGeometry(0.0026, 0.0026, 0.007, 10); shaft.rotateX(Math.PI / 2); shaft.translate(0, -0.022, RC + 0.003); add(nickel, placeAlong(shaft, s));
    const head = new THREE.CylinderGeometry(0.0068, 0.0068, 0.007, 20); head.rotateX(Math.PI / 2); head.translate(0, -0.022, RC + 0.008);
    const hp = head.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i) + 0.022; const a = Math.atan2(y, x), rr = Math.hypot(x, y); if (rr > 0.0058) { const k = 1 + 0.06 * Math.cos(a * 20); hp.setXY(i, x * k, y * k - 0.022); } }
    add(blackPlastic, placeAlong(head, s));
  }

  // ------------------------------------------------------------ hanging assembly + shade
  // The tube ends 45 degrees below horizontal. A ferrule on the tube end carries a
  // flat black tongue; a forked yoke pivots on it (bolt + knurled tension knob, axis
  // across the arc) so the shade hangs plumb from a 9 cm drop rod and can be aimed.
  const T1 = full.getTangent(1).normalize();
  {
    add(hw, placeAlong(lathe([[R3 - 0.0004, -0.024], [R3 + 0.0010, -0.0236], [R3 + 0.0017, -0.0225], [R3 + 0.0017, 0.002], [R3 + 0.0008, 0.0042], [0.0060, 0.0050], [0.0001, 0.0050]], 28), 1));
    const tg = new RoundedBoxGeometry(0.015, 0.028, 0.0076, 2, 0.0025); tg.translate(0, 0.017, 0); add(coat, placeAlong(tg, 1));
    const te = new THREE.CylinderGeometry(0.0078, 0.0078, 0.0076, 24); te.rotateX(Math.PI / 2); te.translate(0, 0.031, 0); add(coat, placeAlong(te, 1));
  }
  const PIV = full.getPoint(1).add(T1.clone().multiplyScalar(0.031));
  const TILT = -0.045;   // opening turned a touch back toward the seat / base side
  const shadeM = new THREE.Matrix4().makeRotationZ(TILT).setPosition(PIV.x, PIV.y, PIV.z);
  const sAdd = (mat, geo) => add(mat, geo.applyMatrix4(shadeM));
  const ROD_B = -0.104, CAP_H = 0.040, CROWN = ROD_B - 0.003 - CAP_H, SH_R = 0.195, SH_D = 0.205;
  {
    // yoke: two cheeks on the pivot, a block below them, then the drop rod
    for (const sz of [-1, 1]) { const ch = new THREE.CylinderGeometry(0.0105, 0.0105, 0.0034, 28); ch.rotateX(Math.PI / 2); ch.translate(0, 0, sz * 0.0057); sAdd(coat, ch); }
    const blk = new RoundedBoxGeometry(0.019, 0.020, 0.0148, 2, 0.003); blk.translate(0, -0.0145, 0); sAdd(coat, blk);
    const bolt = new THREE.CylinderGeometry(0.0030, 0.0030, 0.0185, 12); bolt.rotateX(Math.PI / 2); sAdd(nickel, bolt);
    const bh = lathe([[0.0001, 0.0012], [0.0046, 0.0010], [0.0052, 0.0003], [0.0052, 0]], 16); bh.rotateX(-Math.PI / 2); bh.translate(0, 0, -0.0074); sAdd(nickel, bh);
    const kn = new THREE.CylinderGeometry(0.0085, 0.0085, 0.0075, 24); kn.rotateX(Math.PI / 2);
    { const kp = kn.attributes.position; for (let i = 0; i < kp.count; i++) { const x = kp.getX(i), y = kp.getY(i); const r = Math.hypot(x, y); if (r > 0.007) { const k = 1 + 0.05 * Math.cos(Math.atan2(y, x) * 18); kp.setXY(i, x * k, y * k); } } }
    kn.translate(0, 0, 0.0112); sAdd(blackPlastic, kn);
    sAdd(coat, lathe([[0.0001, -0.0225], [0.0062, -0.0225], [0.0054, -0.0245], [0.0052, ROD_B + 0.004], [0.0058, ROD_B + 0.002], [0.0058, ROD_B], [0.0001, ROD_B]], 20));
    sAdd(hw, lathe([[0.0001, ROD_B + 0.001], [0.0088, ROD_B + 0.001], [0.0088, ROD_B - 0.004], [0.0001, ROD_B - 0.004]], 6));
    // crown cap: spun cup with a rounded shoulder, dark trim ring where it meets the shade
    const c0 = ROD_B - 0.003;
    sAdd(coat, lathe([[0.0001, c0], [0.0150, c0], [0.0185, c0 - 0.0015], [0.0205, c0 - 0.005], [0.0215, c0 - 0.010], [0.0255, c0 - 0.025], [0.034, CROWN + 0.007], [0.040, CROWN + 0.002], [0.042, CROWN], [0.0001, CROWN]], 48));
    sAdd(hw, lathe([[0.0400, CROWN + 0.0035], [0.0436, CROWN + 0.0012], [0.0440, CROWN - 0.0006], [0.0426, CROWN - 0.0016]], 48));
  }
  {
    // spun dome: superellipse profile (flatter crown, fuller shoulder than a
    // hemisphere), a slight flare in the last few cm and a rolled bead rim
    const N = 48, n = 2.35, outer = [], inner = [];
    const ph0 = Math.asin(Math.pow(0.042 / SH_R, n / 2));
    for (let i = 0; i <= N; i++) {
      const t = i / N, ph = ph0 + (Math.PI / 2 - ph0) * Math.pow(t, 0.9);
      let r = SH_R * Math.pow(Math.sin(ph), 2 / n), y = -SH_D * (1 - Math.pow(Math.cos(ph), 2 / n));
      r += 0.006 * Math.pow(smooth(0.72, 1, t), 2);
      outer.push([r, CROWN - 0.001 + y + SH_D * 0.0]);
    }
    for (let i = 0; i <= N; i++) {
      const a = outer[Math.max(0, i - 1)], b = outer[Math.min(N, i + 1)];
      const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty);
      inner.push([Math.max(0.028, outer[i][0] + (ty / l) * 0.0012), outer[i][1] - (tx / l) * 0.0012]);
    }
    // two shallow dents and a faint out-of-round, applied to both skins
    const dents = [[2.1, 0.55, 0.0011, 0.30, 0.10], [4.6, 0.82, 0.0008, 0.22, 0.07]];
    const dentify = (geo) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), y = p.getY(i), r = Math.hypot(x, z); if (r < 0.05) continue;
        const a = Math.atan2(z, x), v = clamp01((CROWN - y) / SH_D);
        let d = 0.0006 * Math.cos(2 * a + 0.7) * v;
        for (const [da, dv, dd, wa, wv] of dents) { let aa = Math.abs(a - da); aa = Math.min(aa, Math.PI * 2 - aa); d -= dd * Math.exp(-((aa / wa) ** 2) - (((v - dv) / wv) ** 2)); }
        const k = (r + d) / r; p.setX(i, x * k); p.setZ(i, z * k);
      }
      geo.computeVertexNormals(); return geo;
    };
    const go = dentify(lathe(outer.slice().reverse(), 72)); sAdd(shadeCoat, go);
    const gi = lathe(inner, 72, true);
    { const uv = gi.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
    sAdd(enamel, dentify(gi));
    const crownDisk = new THREE.CircleGeometry(inner[0][0] + 0.001, 36); crownDisk.rotateX(Math.PI / 2); crownDisk.translate(0, inner[0][1] - 0.0005, 0); sAdd(enamel, crownDisk);
    // rolled bead: the sheet edge curled outward into a 5.5 mm lip, paint worn thin on its crest
    const rimR = outer[N][0], rimY = outer[N][1];
    const bead = new THREE.TorusGeometry(rimR + 0.0016, 0.0028, 12, 160); bead.rotateX(Math.PI / 2); bead.translate(0, rimY + 0.0006, 0); sAdd(beadMat, bead);
    // E27 socket: white thermoplastic with a shade ring
    sAdd(whitePlastic, lathe([[0.0001, CROWN - 0.002], [0.020, CROWN - 0.002], [0.020, CROWN - 0.009], [0.025, CROWN - 0.010], [0.025, CROWN - 0.013], [0.0195, CROWN - 0.014], [0.0195, CROWN - 0.044], [0.0175, CROWN - 0.047], [0.0001, CROWN - 0.047]], 32));
    // G80 opal globe, kept up inside the dome so a seated eye line sees the enamel, not the bulb
    const bp = [], NECK = CROWN - 0.047, BR = 0.040, GC = NECK - 0.016 - BR;
    bp.push([0.0001, NECK + 0.001], [0.0135, NECK + 0.001], [0.0140, NECK - 0.007]);
    for (let i = 0; i <= 18; i++) { const a = Math.asin(0.0145 / BR) + (Math.PI - Math.asin(0.0145 / BR)) * (i / 18); bp.push([Math.max(0.0001, Math.sin(a) * BR), GC + Math.cos(a) * BR]); }
    sAdd(bulbGlass, lathe(bp, 32));
    const bc = V(0, GC, 0).applyMatrix4(shadeM);
    const inside = new THREE.PointLight(0xffd8a8, 0.05, 0.5, 2); inside.position.copy(bc); group.add(inside);
    const bulbBottom = V(0, GC - BR - 0.005, 0).applyMatrix4(shadeM), aim = V(0, -2, 0).applyMatrix4(shadeM);
    const spot = new THREE.SpotLight(0xffc27e, 30, 0, Math.PI * 0.26, 0.45, 2);
    spot.position.copy(bulbBottom); spot.target.position.copy(aim);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = 0.02; spot.shadow.bias = -0.0005;
    group.add(spot); group.add(spot.target);
  }

  // ------------------------------------------------------------ cord
  {
    const CR = 0.0032;
    // emerges from under the back edge of the base at floor level, runs back toward
    // the wall, then along it under the arc, through the foot switch, to the plug
    const pts = [V(-0.02, CR, -R + 0.03), V(-0.022, CR, -R - 0.03), V(-0.01, CR, -0.33), V(0.06, CR, -0.42), V(0.22, CR, -0.46), V(0.45, CR, -0.44), V(0.70, CR, -0.48), V(0.95, CR, -0.50), V(1.18, CR, -0.47), V(1.40, CR, -0.50), V(1.58, CR, -0.53), V(1.72, CR, -0.51)];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const L = curve.getLength(), sw = 0.95 / L;
    const SWL = 0.072, gap = (SWL * 0.5 - 0.004) / L;
    const NP = 400, sp = curve.getSpacedPoints(NP);
    const i1 = Math.round(NP * (sw - gap)), i2 = Math.round(NP * (sw + gap));
    add(fabric, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp.slice(0, i1 + 1)), 90, CR, 6, false));
    const plugS = 1 - 0.03 / L, i3 = Math.round(NP * plugS);
    add(fabric, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp.slice(i2, i3 + 1)), 170, CR, 6, false));
    // rubber strain relief where the cord leaves the base
    { const t = curve.getTangentAt(0.04), p = curve.getPointAt(0.04); const sr = lathe([[0.0048, -0.012], [0.0060, -0.012], [0.0055, 0.0], [0.0038, 0.010]], 12);
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), t); sr.applyQuaternion(q); sr.translate(p.x, p.y + 0.001, p.z); add(blackPlastic, sr); }
    // inline rocker foot switch
    const p = curve.getPointAt(sw), t = curve.getTangentAt(sw);
    const yaw = Math.atan2(t.x, t.z);
    const swM = new THREE.Matrix4().makeRotationY(yaw).setPosition(p.x, 0, p.z);
    const body = new RoundedBoxGeometry(0.046, 0.022, SWL, 3, 0.009); body.translate(0, 0.011, 0); add(blackPlastic, body.applyMatrix4(swM));
    for (const sz of [-1, 1]) { const sr = lathe([[0.0040, 0], [0.0062, 0.0], [0.0058, 0.006], [0.0044, 0.012], [0.0036, 0.014]], 12); sr.rotateX(sz * Math.PI / 2); sr.translate(0, CR, sz * (SWL / 2 - 0.004)); add(blackPlastic, sr.applyMatrix4(swM)); }
    const rocker = new RoundedBoxGeometry(0.032, 0.006, 0.040, 2, 0.0025); rocker.rotateX(0.10); rocker.translate(0, 0.0235, 0.002); add(blackPlastic, rocker.applyMatrix4(swM));
    const dot = new THREE.CylinderGeometry(0.0022, 0.0022, 0.0008, 12); dot.rotateX(0.10); dot.translate(0, 0.0272, 0.014); add(whitePlastic, dot.applyMatrix4(swM));
    // two-pin plug lying on the floor at the cord end
    const pe = curve.getPointAt(plugS), te = curve.getTangentAt(plugS);
    const pyaw = Math.atan2(te.x, te.z);
    const pM = new THREE.Matrix4().makeRotationY(pyaw).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    pM.setPosition(pe.x, 0.0185, pe.z);
    const pbody = lathe([[0.0001, -0.006], [0.0045, -0.006], [0.0065, 0.004], [0.0105, 0.016], [0.0175, 0.028], [0.0185, 0.034], [0.0185, 0.050], [0.0170, 0.053], [0.0001, 0.053]], 24);
    add(blackPlastic, pbody.applyMatrix4(pM));
    for (const sx of [-1, 1]) { const pin2 = new THREE.CylinderGeometry(0.0024, 0.0024, 0.019, 10); pin2.translate(sx * 0.0095, 0.062, 0); add(nickel, pin2.applyMatrix4(pM)); }
  }

  // ------------------------------------------------------------ assemble
  for (const [mat, geos] of parts) {
    const geo = mergeGeometries(geos.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }), false);
    geo.computeBoundingBox();
    const m = new THREE.Mesh(geo, mat); m.name = mat === bulbGlass ? 'bulb' : '';
    if (mat === bulbGlass) noShadow(m);
    group.add(m);
  }

  // centre the footprint on x/z = 0, rest on y = 0 (lights and decal move with it)
  const box = new THREE.Box3();
  for (const ch of group.children) if (ch.isMesh && ch.geometry.boundingBox) box.union(ch.geometry.boundingBox.clone().applyMatrix4(ch.matrix));
  const c = box.getCenter(new THREE.Vector3());
  for (const ch of group.children) { ch.position.x -= c.x; ch.position.z -= c.z; ch.position.y -= box.min.y; }
  return group;
}
