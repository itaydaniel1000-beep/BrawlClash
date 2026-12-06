// Black Forest style cuckoo clock (entrance wall). Dark walnut-stained carved lime wood:
// pitched two-board roof with leaf crest, recessed gable with a cream round-topped cuckoo
// door, moulded mid ledge, wreath of undercut hand-carved oak leaves around a dark wooden
// dial with bone numerals and filigree hands, deep rounded base platform, two cast-iron
// pine-cone weights on brass link chains (free ends looped up and hooked) and a carved
// leaf pendulum bob. Units: metres. Back on z = 0, front toward +z, lowest point y = 0.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'cuckoo_clock';
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  // ------------------------------------------------------------------ random + noise
  let seed = 90731;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rr = (a, b) => a + (b - a) * rnd();
  const hash = (i, j, s) => {
    let h = (i * 374761393 + j * 668265263 + s * 982451653) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295;
  };
  const md = (a, p) => ((a % p) + p) % p;
  function vnoise(x, y, px, py, s) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(md(xi, px), md(yi, py), s), b = hash(md(xi + 1, px), md(yi, py), s);
    const c = hash(md(xi, px), md(yi + 1, py), s), d = hash(md(xi + 1, px), md(yi + 1, py), s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, px, py, s, oct = 4) {
    let a = 0, w = 0.5, t = 0, f = 1;
    for (let o = 0; o < oct; o++) { a += vnoise(x * f, y * f, px * f, py * f, s + o * 17) * w; t += w; w *= 0.5; f *= 2; }
    return a / t;
  }
  const lin = (hex) => new THREE.Color(hex); // sRGB hex -> linear working colour
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function tex(c, srgb, rx = 1, ry = 1) {
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
    t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function normalCanvas(hf, w, h, strength) {
    const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const hx = hf[y * w + ((x + 1) % w)] - hf[y * w + ((x - 1 + w) % w)];
      const hy = hf[((y + 1) % h) * w + x] - hf[((y - 1 + h) % h) * w + x];
      const nx = -hx * strength, ny = hy * strength, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
      img.data[i] = (nx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  }

  // ------------------------------------------------------------------ textures
  // Stained lime wood: fine, tight vertical grain (canvas v = grain direction).
  const WT = 512;
  const woodC = canvas(WT, WT), woodR = canvas(WT, WT), woodH = new Float32Array(WT * WT);
  {
    const ci = woodC.getContext('2d').createImageData(WT, WT), ri = woodR.getContext('2d').createImageData(WT, WT);
    const base = [0x4a, 0x2c, 0x1c];
    for (let Y = 0; Y < WT; Y++) for (let X = 0; X < WT; X++) {
      const u = X / WT, v = Y / WT;
      const g = fbm(u * 64, v * 2, 64, 2, 3, 4);
      const warp = fbm(u * 4, v * 2, 4, 2, 11, 3);
      const ring = 0.5 + 0.5 * Math.sin(2 * Math.PI * (u * 18 + warp * 2.2));
      const blot = fbm(u * 5, v * 5, 5, 5, 23, 3);
      const pore = hash(X, Y, 5) > 0.987 ? 1 : 0;
      const k = 1 + 0.22 * (g - 0.5) + 0.16 * (blot - 0.5) + 0.07 * (ring - 0.5) - 0.12 * pore;
      const i = (Y * WT + X) * 4;
      ci.data[i] = Math.min(255, base[0] * k); ci.data[i + 1] = Math.min(255, base[1] * k * (1 + 0.03 * (blot - 0.5))); ci.data[i + 2] = Math.min(255, base[2] * k); ci.data[i + 3] = 255;
      woodH[Y * WT + X] = g * 0.7 + ring * 0.15 - pore * 0.4;
      const r = 0.5 + 0.12 * (g - 0.5) + 0.08 * (blot - 0.5) + 0.15 * pore;
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = r * 255; ri.data[i + 3] = 255;
    }
    woodC.getContext('2d').putImageData(ci, 0, 0); woodR.getContext('2d').putImageData(ri, 0, 0);
  }
  const woodNC = normalCanvas(woodH, WT, WT, 1.6);
  const woodMap = tex(woodC, true), woodRough = tex(woodR, false), woodNorm = tex(woodNC, false);

  // Carved leaf surface (uv: u along leaf, v across): knife facets + V-cut veins.
  const LT = 256, leafH = new Float32Array(LT * LT);
  {
    const cells = []; for (let k = 0; k < 70; k++) cells.push([rnd(), rnd(), rr(-1, 1), rr(-1, 1)]);
    for (let Y = 0; Y < LT; Y++) for (let X = 0; X < LT; X++) {
      const u = X / LT, s = Y / LT * 2 - 1, as = Math.abs(s);
      let best = 9, bc = null;
      for (const c of cells) { let dx = u - c[0], dy = Y / LT - c[1]; dx -= Math.round(dx); dy -= Math.round(dy); const d = dx * dx + dy * dy; if (d < best) { best = d; bc = [c, dx, dy]; } }
      let h = (bc[0][2] * bc[1] + bc[0][3] * bc[2]) * 2.2; // planar facet per cell
      const vk = (u - as * 0.55) * 7; const fv = vk - Math.floor(vk); const dv = Math.min(fv, 1 - fv);
      if (as > 0.12 && u > 0.05 && u < 0.92) h -= Math.max(0, 1 - dv / 0.06) * 0.35 * Math.min(1, (as - 0.12) * 6) * (1 - as * 0.6);
      h -= Math.max(0, 1 - as / 0.05) * 0.25; // midrib cut
      leafH[Y * LT + X] = h;
    }
  }
  const leafNorm = tex(normalCanvas(leafH, LT, LT, 9), false);

  // Gouged background of the carved front: overlapping scooped chisel cuts.
  const BT = 256, bgH = new Float32Array(BT * BT), bgC = canvas(BT, BT);
  {
    const cells = []; for (let k = 0; k < 90; k++) cells.push([rnd(), rnd(), rr(0, Math.PI)]);
    const ci = bgC.getContext('2d').createImageData(BT, BT);
    for (let Y = 0; Y < BT; Y++) for (let X = 0; X < BT; X++) {
      let best = 9, b2 = 9, ang = 0; const u = X / BT, v = Y / BT;
      for (const c of cells) { let dx = u - c[0], dy = v - c[1]; dx -= Math.round(dx); dy -= Math.round(dy); const ca = Math.cos(c[2]), sa = Math.sin(c[2]); const a = dx * ca + dy * sa, b = (-dx * sa + dy * ca) * 1.8; const d = a * a + b * b; if (d < best) { b2 = best; best = d; ang = c[2]; } else if (d < b2) b2 = d; }
      const h = -best * 60 + fbm(u * 16, v * 16, 16, 16, 41, 2) * 0.15; bgH[Y * BT + X] = h;
      const ridge = Math.max(0, 1 - (Math.sqrt(b2) - Math.sqrt(best)) * 40);
      const k = 0.85 + 0.25 * ridge + 0.12 * (fbm(u * 8, v * 8, 8, 8, 43, 3) - 0.5);
      const i = (Y * BT + X) * 4; ci.data[i] = 0x2e * k; ci.data[i + 1] = 0x1b * k; ci.data[i + 2] = 0x12 * k; ci.data[i + 3] = 255;
    }
    bgC.getContext('2d').putImageData(ci, 0, 0);
  }
  const bgMap = tex(bgC, true), bgNorm = tex(normalCanvas(bgH, BT, BT, 2.2), false);

  // Small generic noise (cast iron / paint) normal map.
  const NT = 128, nH = new Float32Array(NT * NT);
  for (let Y = 0; Y < NT; Y++) for (let X = 0; X < NT; X++) nH[Y * NT + X] = fbm(X / NT * 16, Y / NT * 16, 16, 16, 77, 3);
  const noiseNorm = tex(normalCanvas(nH, NT, NT, 3), false);

  // Dial: dark wooden disc, applied bone Roman numerals, dotted minute ring.
  const DT = 512, dialC = canvas(DT, DT), dialHC = canvas(DT, DT);
  {
    const ctx = dialC.getContext('2d'), img = ctx.createImageData(DT, DT);
    for (let Y = 0; Y < DT; Y++) for (let X = 0; X < DT; X++) {
      const g = fbm(X / DT * 50, Y / DT * 2, 50, 2, 91, 4), b = fbm(X / DT * 4, Y / DT * 4, 4, 4, 93, 3);
      const k = 1 + 0.25 * (g - 0.5) + 0.15 * (b - 0.5), i = (Y * DT + X) * 4;
      img.data[i] = 0x3e * k; img.data[i + 1] = 0x26 * k; img.data[i + 2] = 0x18 * k; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const hctx = dialHC.getContext('2d'); hctx.fillStyle = '#000'; hctx.fillRect(0, 0, DT, DT);
    const R = DT / 2, nums = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    const glyph = (c, ch, x, h, w) => { // draw one roman letter, baseline at y=0 (pointing up = -y)
      c.lineCap = 'butt';
      if (ch === 'I') { c.lineWidth = w; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, -h); c.stroke(); c.lineWidth = w * 0.35; c.beginPath(); c.moveTo(x - w * 0.9, 0); c.lineTo(x + w * 0.9, 0); c.moveTo(x - w * 0.9, -h); c.lineTo(x + w * 0.9, -h); c.stroke(); return w * 1.9; }
      const hw = h * 0.36;
      if (ch === 'V') { c.lineWidth = w; c.beginPath(); c.moveTo(x - hw, -h); c.lineTo(x, 0); c.stroke(); c.lineWidth = w * 0.4; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + hw, -h); c.stroke(); c.beginPath(); c.moveTo(x - hw - w * 0.7, -h); c.lineTo(x - hw + w * 0.7, -h); c.moveTo(x + hw - w * 0.6, -h); c.lineTo(x + hw + w * 0.6, -h); c.stroke(); return hw * 2 + w * 0.6; }
      c.lineWidth = w; c.beginPath(); c.moveTo(x - hw, -h); c.lineTo(x + hw, 0); c.stroke(); c.lineWidth = w * 0.4; c.beginPath(); c.moveTo(x + hw, -h); c.lineTo(x - hw, 0); c.stroke();
      c.beginPath(); c.moveTo(x - hw - w * 0.6, -h); c.lineTo(x - hw + w * 0.6, -h); c.moveTo(x + hw - w * 0.6, -h); c.lineTo(x + hw + w * 0.6, -h); c.moveTo(x - hw - w * 0.6, 0); c.lineTo(x - hw + w * 0.6, 0); c.moveTo(x + hw - w * 0.6, 0); c.lineTo(x + hw + w * 0.6, 0); c.stroke(); return hw * 2 + w * 0.6;
    };
    for (const [c, col] of [[ctx, '#e3d8bb'], [hctx, '#fff']]) {
      c.strokeStyle = col; c.fillStyle = col;
      for (let k = 0; k < 12; k++) {
        c.save(); c.translate(R, R); c.rotate(k * Math.PI / 6); c.translate(0, -R * 0.66);
        const h = R * 0.2, w = R * 0.034, gap = w * 0.5, s = nums[k];
        let tw = 0; const ws = []; for (const ch of s) { const ww = ch === 'I' ? w * 1.9 : h * 0.72 + w * 0.6; ws.push(ww); tw += ww + gap; } tw -= gap;
        let x = -tw / 2; for (let q = 0; q < s.length; q++) { glyph(c, s[q], x + ws[q] / 2, h, w); x += ws[q] + gap; }
        c.restore();
      }
      for (let m = 0; m < 60; m++) { const a = m * Math.PI / 30, rr2 = R * 0.9, big = m % 5 === 0; c.beginPath(); c.arc(R + Math.sin(a) * rr2, R - Math.cos(a) * rr2, big ? R * 0.022 : R * 0.011, 0, Math.PI * 2); c.fill(); }
      c.lineWidth = R * 0.008; c.beginPath(); c.arc(R, R, R * 0.95, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(R, R, R * 0.85, 0, Math.PI * 2); c.stroke();
    }
  }
  const dialHD = dialHC.getContext('2d').getImageData(0, 0, DT, DT).data, dialHF = new Float32Array(DT * DT);
  for (let i = 0; i < DT * DT; i++) dialHF[i] = dialHD[i * 4] / 255 + nH[(i % NT) + NT * (Math.floor(i / DT) % NT)] * 0.05;
  const dialMap = tex(dialC, true), dialNorm = tex(normalCanvas(dialHF, DT, DT, 6), false);

  // ------------------------------------------------------------------ materials
  const mats = {
    wood: new THREE.MeshStandardMaterial({ map: woodMap, normalMap: woodNorm, normalScale: new THREE.Vector2(0.35, 0.35), roughnessMap: woodRough, roughness: 1.0, vertexColors: true }),
    roof: new THREE.MeshStandardMaterial({ map: woodMap, normalMap: woodNorm, normalScale: new THREE.Vector2(0.5, 0.5), roughnessMap: woodRough, roughness: 1.2, vertexColors: true }),
    leaf: new THREE.MeshStandardMaterial({ map: woodMap, normalMap: leafNorm, normalScale: new THREE.Vector2(0.9, 0.9), roughnessMap: woodRough, roughness: 1.05, vertexColors: true }),
    bg: new THREE.MeshStandardMaterial({ map: bgMap, normalMap: bgNorm, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.8, vertexColors: true }),
    cream: new THREE.MeshStandardMaterial({ color: 0xd9c9a0, roughness: 0.8, normalMap: noiseNorm, normalScale: new THREE.Vector2(0.3, 0.3), vertexColors: true }),
    dial: new THREE.MeshStandardMaterial({ map: dialMap, normalMap: dialNorm, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.5 }),
    bone: new THREE.MeshStandardMaterial({ color: 0xe6dcc0, roughness: 0.42, vertexColors: true }),
    brass: new THREE.MeshStandardMaterial({ color: 0xa88f55, metalness: 1, roughness: 0.45, vertexColors: true }),
    iron: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.25, roughness: 0.6, normalMap: noiseNorm, normalScale: new THREE.Vector2(0.4, 0.4), vertexColors: true }),
    pale: new THREE.MeshStandardMaterial({ map: woodMap, color: 0xffffff, roughness: 0.55, vertexColors: true }),
    dark: new THREE.MeshStandardMaterial({ color: 0x120a06, roughness: 0.9 }),
  };
  // pale natural wood: re-tint the walnut texture up toward #b89870 via vertex colour
  const PALE = [2.9, 3.6, 4.6];

  // ------------------------------------------------------------------ geometry buckets
  const buckets = {};
  const DUST = lin(0x8a8070);
  function boxUV(g, horiz, scale = 4) { // planar projection from dominant normal (world-consistent texel size)
    const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      let a, b; const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (az >= ax && az >= ay) { a = x; b = y; } else if (ax >= ay) { a = z; b = y; } else { a = x; b = z; }
      if (horiz) { const t = a; a = b; b = t; }
      uv[i * 2] = a * scale + 0.37; uv[i * 2 + 1] = b * scale + 0.11;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  function put(name, geo, mtx, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (o.uv === 'local' || o.uv === 'localH') boxUV(g, o.uv === 'localH', o.uvScale);
    if (mtx) g.applyMatrix4(mtx);
    if (o.uv === 'world' || o.uv === 'worldH') boxUV(g, o.uv === 'worldH', o.uvScale);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const n = g.attributes.position.count, p = g.attributes.position, nr = g.attributes.normal;
    if (!g.attributes.color) { const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 1; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    const col = g.attributes.color, tint = o.tint || [1, 1, 1];
    for (let i = 0; i < n; i++) {
      let r = col.getX(i) * tint[0], gg = col.getY(i) * tint[1], b = col.getZ(i) * tint[2];
      if (o.fn) { const f = o.fn(p.getX(i), p.getY(i), p.getZ(i), nr.getX(i), nr.getY(i), nr.getZ(i)); r *= f; gg *= f; b *= f; }
      if (o.dust) { const ny = nr.getY(i); if (ny > 0.35) { const k = o.dust * Math.min(1, (ny - 0.35) / 0.5); const ref = o.dustRef || [0.069, 0.025, 0.011]; r = r * (1 - k) + k * DUST.r / ref[0]; gg = gg * (1 - k) + k * DUST.g / ref[1]; b = b * (1 - k) + k * DUST.b / ref[2]; } }
      col.setXYZ(i, r, gg, b);
    }
    (buckets[name] ||= []).push(g);
  }
  const mtx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
    new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(sx, sy, sz));

  // ------------------------------------------------------------------ carved leaf generator
  // Leaf lies in local XY with petiole at origin pointing +x, front +z, back plane at z = -D.
  function leafGeo(o) {
    const L = o.L, W = o.W, R = o.rows || 20, S = [-1, -0.62, -0.2, 0, 0.2, 0.62, 1], C = S.length;
    const ph1 = o.ph1 ?? rnd(), ph2 = o.ph2 ?? rnd(), lobes = o.lobes ?? 4.5, ld = o.lobeDepth ?? 0.42;
    const hw = (u, ph) => {
      if (u <= 0 || u >= 1) return 0;
      let env;
      if (o.type === 'lance') env = Math.pow(Math.sin(Math.PI * u), 0.75) * (1.05 - 0.35 * u) * (1 - 0.1 * Math.pow(Math.abs(Math.sin(Math.PI * (u * 11 + ph))), 0.5));
      else {
        env = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.6) * (0.55 + 0.6 * u) * (u > 0.8 ? 1 - (u - 0.8) * 1.2 : 1);
        const t = Math.abs(Math.sin(Math.PI * (u * lobes + ph)));
        env *= 1 - ld * Math.pow(1 - t, 2.2) * Math.min(1, u * 5);
      }
      return W * 0.5 * env;
    };
    const Hd = o.H ?? W * 0.22, groove = Hd * 0.45, curl = o.curl ?? 0, edgeT = o.edgeT ?? 0.0012, D = o.D ?? 0.006;
    const front = [], fuv = [], fcol = [];
    const zf = (u, s) => {
      const as = Math.abs(s);
      let z = edgeT + Hd * Math.pow(Math.max(0, 1 - s * s), 0.8) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)), 0.5);
      z -= groove * Math.max(0, 1 - as / 0.2) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.04)), 0.3);
      z += curl * u * u + Hd * 0.35 * Math.sin(u * lobes * 2 * Math.PI + (s > 0 ? ph1 : ph2) * 6) * as * as;
      return z;
    };
    for (let i = 0; i <= R; i++) {
      const u = i / R;
      for (let j = 0; j < C; j++) {
        const s = S[j], w = s >= 0 ? hw(u, ph1) : hw(u, ph2);
        let z = zf(u, s); if (j > 0 && j < C - 1 && i > 0 && i < R) z += rr(-0.25, 0.25) * 0.0006;
        front.push(u * L, s * w, z); fuv.push(u, (s + 1) / 2);
        const hn = Math.max(0, Math.min(1, (z - edgeT) / (Hd * 1.1)));
        const c = 0.72 + 0.6 * hn - (Math.abs(s) < 0.1 ? 0.15 : 0); fcol.push(c, c, c);
      }
    }
    const fi = [];
    for (let i = 0; i < R; i++) for (let j = 0; j < C - 1; j++) { const a = i * C + j, b = (i + 1) * C + j, c = (i + 1) * C + j + 1, d = i * C + j + 1; fi.push(a, b, c, a, c, d); }
    const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(front, 3)); gf.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2)); gf.setAttribute('color', new THREE.Float32BufferAttribute(fcol, 3)); gf.setIndex(fi); gf.computeVertexNormals();
    // outline loop (CCW from +z)
    const loop = [];
    for (let i = 0; i <= R; i++) loop.push(i * C);
    for (let i = R - 1; i >= 1; i--) loop.push(i * C + C - 1);
    const cx = L * 0.45, ins = o.inset ?? 0.8, sp = [], scol = [], suv = [], bp = [], bcol = [];
    const P = (k) => V3(front[k * 3], front[k * 3 + 1], front[k * 3 + 2]);
    const B = (k) => { const p = P(k); return V3(cx + (p.x - cx) * ins, p.y * ins, -D); };
    for (let q = 0; q < loop.length; q++) {
      const a = loop[q], b = loop[(q + 1) % loop.length], pa = P(a), pb = P(b), qa = B(a), qb = B(b);
      for (const v of [pa, qa, qb, pa, qb, pb]) sp.push(v.x, v.y, v.z);
      scol.push(0.62, 0.62, 0.62, 0.32, 0.32, 0.32, 0.32, 0.32, 0.32, 0.62, 0.62, 0.62, 0.32, 0.32, 0.32, 0.62, 0.62, 0.62);
      for (let t = 0; t < 6; t++) suv.push(q / loop.length, t % 2);
      const cb = V3(cx, 0, -D);
      for (const v of [cb, qb, qa]) { bp.push(v.x, v.y, v.z); bcol.push(0.3, 0.3, 0.3); }
    }
    const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); gs.setAttribute('uv', new THREE.Float32BufferAttribute(suv, 2)); gs.setAttribute('color', new THREE.Float32BufferAttribute(scol, 3)); gs.computeVertexNormals();
    const gb = new THREE.BufferGeometry(); gb.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); gb.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(bp.length / 3 * 2), 2)); gb.setAttribute('color', new THREE.Float32BufferAttribute(bcol, 3)); gb.computeVertexNormals();
    return mergeGeometries([gf.toNonIndexed(), gs, gb]);
  }
  // place a leaf: origin (x,y) on a panel whose front is at z0, pointing at angle ang (rad, in the wall plane)
  function leaf(x, y, z0, ang, o) {
    const D = o.D ?? 0.006, g = leafGeo({ ...o, D });
    const m = new THREE.Matrix4().makeTranslation(x, y, z0 + D)
      .multiply(new THREE.Matrix4().makeRotationZ(ang))
      .multiply(new THREE.Matrix4().makeRotationY(-(o.lift ?? 0)))
      .multiply(new THREE.Matrix4().makeRotationX(o.roll ?? 0));
    const zp = o.zPanel ?? z0;
    put(o.mat || 'leaf', g, m, { fn: (px, py, pz) => 0.55 + 0.55 * Math.max(0, Math.min(1, (pz - zp) / 0.026)), dust: 0.05, dustRef: [0.069, 0.025, 0.011], tint: o.tint });
  }

  // ------------------------------------------------------------------ case dimensions (case-local, base bottom y = 0)
  const P = 38 * Math.PI / 180, tanP = Math.tan(P), cosP = Math.cos(P), sinP = Math.sin(P);
  const halfW = 0.12, zFront = 0.125, ridgeY = 0.38, roofT = 0.009, roofHalf = 0.185, roofDepth = 0.212;
  const roofTop = (x) => ridgeY - Math.abs(x) * tanP, roofUnder = (x) => roofTop(x) - roofT / cosP;
  const baseT = 0.022, midY = 0.222, midT = 0.012, dialY = 0.135, dialR = 0.056;
  const caseG = []; // collected per-material for the tilted case subgroup
  const caseBuckets = buckets; // case goes in buckets; hanging parts use hb
  const woodDust = { dust: 0.1 };

  // back board + front board (pentagon) + sides
  const pent = (y0, inset = 0) => { const s = new THREE.Shape(), gy = roofUnder(halfW) - 0.002, gt = roofUnder(0) - 0.002; s.moveTo(-halfW + inset, y0); s.lineTo(halfW - inset, y0); s.lineTo(halfW - inset, gy); s.lineTo(0, gt); s.lineTo(-halfW + inset, gy); s.closePath(); return s; };
  put('wood', new THREE.ExtrudeGeometry(pent(baseT), { depth: 0.004, bevelEnabled: false }), mtx(0, 0, 0), { uv: 'world' });
  put('wood', new THREE.ExtrudeGeometry(pent(baseT, 0.0005), { depth: 0.006, bevelEnabled: false }), mtx(0, 0, zFront - 0.006), { uv: 'world' });
  for (const sx of [-1, 1]) {
    const h = roofUnder(halfW) - baseT - 0.002;
    put('wood', new RoundedBoxGeometry(0.006, h, zFront - 0.0045, 1, 0.0008), mtx(sx * (halfW - 0.003 + 0.0004), baseT + h / 2, 0.0045 + (zFront - 0.0045) / 2 - 0.0005), { uv: 'world', ...woodDust });
  }
  // keyhole hanging slot on the back
  put('dark', new THREE.BoxGeometry(0.006, 0.016, 0.0005), mtx(0, 0.33, -0.0001));
  put('dark', new THREE.CylinderGeometry(0.0055, 0.0055, 0.0005, 12), mtx(0, 0.322, -0.0001, Math.PI / 2));

  // carved backgrounds: dial zone + gable relief
  put('bg', new THREE.BoxGeometry(0.236, midY - baseT, 0.014), mtx(0, baseT + (midY - baseT) / 2, zFront + 0.007), { uv: 'world', uvScale: 14, fn: (x, y, z, nx, ny, nz) => (nz > 0.5 ? 0.85 : 0.6) });
  {
    const s = new THREE.Shape(), gy = roofUnder(halfW) - 0.003, gt = roofUnder(0) - 0.003; s.moveTo(-halfW + 0.002, midY + midT); s.lineTo(halfW - 0.002, midY + midT); s.lineTo(halfW - 0.002, gy); s.lineTo(0, gt); s.lineTo(-halfW + 0.002, gy); s.closePath();
    put('bg', new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: false }), mtx(0, 0, zFront), { uv: 'world', uvScale: 14, fn: () => 0.8 });
  }

  // ledges: plan shape -> extrude upward with rounded (bevelled) edges
  function ledge(w, d, t, rc, bow, y0, bev) {
    const s = new THREE.Shape(), hw = w / 2 - bev, zb = bev, zf = d - bev; // shape y = -z
    s.moveTo(-hw, -zb); s.lineTo(hw, -zb); s.lineTo(hw, -(zf - rc));
    s.quadraticCurveTo(hw, -zf, hw - rc, -zf + 0.002);
    s.bezierCurveTo(hw * 0.4, -zf - bow, -hw * 0.4, -zf - bow, -hw + rc, -zf + 0.002);
    s.quadraticCurveTo(-hw, -zf, -hw, -(zf - rc)); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 8 });
    return [g, mtx(0, y0 + bev, 0, -Math.PI / 2)];
  }
  { const [g, m] = ledge(0.30, 0.18, baseT, 0.03, 0.008, 0, 0.0055); put('wood', g, m, { uv: 'worldH', dust: 0.12, fn: (x, y, z, nx, ny, nz) => (1 + 0.22 * Math.max(0, Math.min(1, (z - 0.155) / 0.025)) * (ny > -0.5 ? 1 : 0)) * (ny < -0.5 ? 0.75 : 1) }); }
  { const [g, m] = ledge(0.272, 0.168, midT, 0.022, 0.006, midY, 0.004); put('wood', g, m, { uv: 'worldH', dust: 0.12, fn: (x, y, z, nx, ny) => (ny < -0.5 ? 0.75 : 1) }); }
  // small cove moulding under the mid ledge front
  put('wood', new RoundedBoxGeometry(0.25, 0.008, 0.012, 2, 0.003), mtx(0, midY - 0.004, zFront + 0.013), { uv: 'worldH' });

  // roof boards, ridge cap
  {
    const len = roofHalf / cosP + 0.004;
    for (const sx of [-1, 1]) {
      const d = len / 2 - 0.004, cx = sx * d * cosP, cy = ridgeY - d * sinP;
      const nx = sx * sinP, ny = cosP;
      const g = new RoundedBoxGeometry(len, roofT, roofDepth, 2, 0.0018);
      put('roof', g, mtx(cx - nx * roofT / 2, cy - ny * roofT / 2, roofDepth / 2, 0, 0, -sx * P), { uv: 'localH', tint: [0.6, 0.58, 0.58], dust: 0.14, dustRef: [0.04, 0.014, 0.006], fn: (x, y, z, nx, ny) => (ny < -0.3 ? 5 : 1) });
    }
    put('roof', new RoundedBoxGeometry(0.018, 0.007, roofDepth + 0.004, 2, 0.0025), mtx(0, ridgeY + 0.0015, roofDepth / 2 + 0.001), { uv: 'local', tint: [0.75, 0.72, 0.72], dust: 0.1 });
  }

  // ------------------------------------------------------------------ dial, hands
  const zPanel = zFront + 0.014, dialZ = zPanel + 0.009;
  put('wood', new THREE.CylinderGeometry(dialR * 0.9, dialR * 0.9, dialZ - zPanel, 40, 1, true), mtx(0, dialY, (dialZ + zPanel) / 2, Math.PI / 2), { tint: [0.5, 0.5, 0.5] });
  put('wood', new THREE.CylinderGeometry(dialR, dialR, 0.004, 64, 1, true), mtx(0, dialY, dialZ + 0.002, Math.PI / 2), { tint: [0.8, 0.8, 0.8] });
  put('wood', new THREE.TorusGeometry(dialR - 0.001, 0.0012, 4, 64), mtx(0, dialY, dialZ + 0.0035), { tint: [0.9, 0.85, 0.85] });
  { const g = new THREE.CircleGeometry(dialR - 0.0002, 64); put('dial', g, mtx(0, dialY, dialZ + 0.004, 0, 0, 0.13)); }
  function handShape(pts, holes) {
    const s = new THREE.Shape(); const all = pts.concat(pts.slice().reverse().map(([x, y]) => [-x, y]));
    s.moveTo(all[0][0] / 1000, all[0][1] / 1000); for (const [x, y] of all.slice(1)) s.lineTo(x / 1000, y / 1000); s.closePath();
    for (const [x, y, r] of holes) { const h = new THREE.Path(); h.absarc(x / 1000, y / 1000, r / 1000, 0, Math.PI * 2, true); s.holes.push(h); }
    return s;
  }
  const hourS = handShape([[-1.1, 2], [-0.8, 13], [-2.4, 15.5], [-4.6, 18.5], [-4.8, 21.5], [-3.2, 24], [-1.2, 25.5], [-0.7, 29], [-1.6, 30.5], [-0.3, 33.5], [0, 36]], [[0, 20, 1.7], [-2.6, 18.6, 0.8], [2.6, 18.6, 0.8]]);
  const minS = handShape([[-1.6, -11], [-2.8, -7.5], [-1.4, -4], [-0.9, 2], [-0.6, 30], [-2.4, 34], [-2.5, 36.5], [-0.9, 38.5], [-0.4, 43], [0, 50]], [[0, -7.6, 1.2], [0, 35.4, 1.1]]);
  const hub = new THREE.Shape(); hub.absarc(0, 0, 0.0042, 0, Math.PI * 2, false); { const h = new THREE.Path(); h.absarc(0, 0, 0.0012, 0, Math.PI * 2, true); hub.holes.push(h); }
  const tH = -(5 + 32 / 60) / 12 * Math.PI * 2, tM = -32 / 60 * Math.PI * 2; // 5:32
  put('bone', new THREE.ExtrudeGeometry(hourS, { depth: 0.0008, bevelEnabled: false }), mtx(0, dialY, dialZ + 0.0052, 0, 0, tH));
  put('bone', new THREE.ExtrudeGeometry(hub, { depth: 0.0008, bevelEnabled: false, curveSegments: 10 }), mtx(0, dialY, dialZ + 0.0052));
  put('bone', new THREE.ExtrudeGeometry(minS, { depth: 0.0008, bevelEnabled: false }), mtx(0, dialY, dialZ + 0.0066, 0, 0, tM));
  put('brass', new THREE.CylinderGeometry(0.0021, 0.0024, 0.0022, 12), mtx(0, dialY, dialZ + 0.0085, Math.PI / 2), { tint: [1.1, 1.08, 1] });
  put('brass', new THREE.SphereGeometry(0.0019, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mtx(0, dialY, dialZ + 0.0095, Math.PI / 2), { tint: [1.15, 1.1, 1] });

  // ------------------------------------------------------------------ carved leaf wreath (dial zone)
  seed = 4417;
  const yMaxDial = midY - 0.003, xSpill = 0.156, yMinDial = baseT + 0.006;
  const fit = (x, y, dir, L, lift) => { // shrink L until the tip stays inside the carving zone
    for (let it = 0; it < 10; it++) { const c = Math.cos(lift) * L, tx = x + Math.cos(dir) * c, ty = y + Math.sin(dir) * c; const mx = x + Math.cos(dir) * c * 0.55, my = y + Math.sin(dir) * c * 0.55; if (ty > yMaxDial || my > yMaxDial || ty < yMinDial || Math.abs(tx) > xSpill) L *= 0.88; else break; }
    return L;
  };
  // back layer: big oak leaves radiating from behind the dial rim, reaching the corners and past the case sides
  const nB = 10;
  for (let k = 0; k < nB; k++) {
    const a = (k / nB) * Math.PI * 2 + 0.33 + rr(-0.15, 0.15), r0 = dialR - 0.006;
    const x = Math.cos(a) * r0, y = dialY + Math.sin(a) * r0;
    let dir = a + rr(-0.35, 0.35), want = rr(0.064, 0.08), lift = rr(0.06, 0.2);
    let L = fit(x, y, dir, want, lift);
    if (L < want * 0.7) { for (const alt of [a + 0.9, a - 0.9, a + 1.3, a - 1.3]) { const L2 = fit(x, y, alt, want, lift); if (L2 > L) { L = L2; dir = alt; } } }
    leaf(x, y, zPanel, dir, { L, W: L * rr(0.6, 0.72), lift, roll: rr(-0.3, 0.3), D: rr(0.0025, 0.0045), curl: rr(-0.006, 0.004), lobes: rr(4.2, 5.4), lobeDepth: rr(0.38, 0.5), rows: 20, H: L * rr(0.12, 0.16) });
  }
  // front layer: smaller leaves on the dial rim, leaning tangentially, lifted, undercut
  const nF = 13;
  for (let k = 0; k < nF; k++) {
    const a = ((k + 0.5) / nF) * Math.PI * 2 + 0.2 + rr(-0.12, 0.12), r0 = dialR + rr(0.001, 0.005);
    const x = Math.cos(a) * r0, y = dialY + Math.sin(a) * r0;
    let dir = a + (k % 2 ? 0.6 : -0.55) + rr(-0.25, 0.25), want = rr(0.042, 0.054), lift = rr(0.25, 0.5);
    let L = fit(x, y, dir, want, lift);
    if (L < want * 0.7) { for (const alt of [a + 1.2, a - 1.2, a + 1.5, a - 1.5]) { const L2 = fit(x, y, alt, want, lift); if (L2 > L) { L = L2; dir = alt; } } }
    leaf(x, y, zPanel, dir, { L, W: L * rr(0.56, 0.68), lift, roll: rr(-0.4, 0.4), D: rr(0.008, 0.012), curl: rr(-0.005, 0.007), lobes: rr(3.6, 4.8), rows: 18, H: L * rr(0.13, 0.18) });
  }
  // small lance leaves filling gaps
  const small = [[-0.07, 0.2, 2.6], [0.06, 0.205, 0.5], [0.0, 0.205, 1.6], [-0.002, 0.06, -1.6]];
  for (const [x, y, dir] of small) leaf(x, y, zPanel, dir + rr(-0.2, 0.2), { type: 'lance', L: rr(0.026, 0.034), W: rr(0.011, 0.014), lift: rr(0.1, 0.3), roll: rr(-0.4, 0.4), D: rr(0.007, 0.011), rows: 12, curl: rr(-0.003, 0.003) });

  // acorns
  function acorn(x, y, z, ang, s = 1) {
    const m = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(ang));
    put('leaf', new THREE.SphereGeometry(0.0055 * s, 9, 7), m.clone().multiply(mtx(-0.002 * s, 0, 0, 0, 0, 0, 1.45, 1, 0.9)), { tint: [1.35, 1.3, 1.25] });
    put('bg', new THREE.SphereGeometry(0.006 * s, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), m.clone().multiply(mtx(0.0045 * s, 0, 0, 0, 0, -Math.PI / 2, 1, 0.9, 0.95)), { uv: 'world', uvScale: 30 });
    put('leaf', new THREE.CylinderGeometry(0.0011, 0.0013, 0.007 * s, 5), m.clone().multiply(mtx(0.012 * s, 0, 0, 0, 0, Math.PI / 2)), { tint: [0.6, 0.6, 0.6] });
  }
  acorn(0.074, 0.05, zPanel + 0.017, -2.1); acorn(0.083, 0.058, zPanel + 0.014, -1.6, 0.9);
  acorn(-0.078, 0.198, zPanel + 0.016, 0.9); acorn(-0.088, 0.19, zPanel + 0.012, 1.5, 0.85);
  acorn(0.105, 0.162, zPanel + 0.015, 2.6); acorn(-0.05, 0.034, zPanel + 0.016, -0.4, 0.9);

  // ------------------------------------------------------------------ gable: cuckoo door + relief leaves
  {
    const dw = 0.038, dh = 0.05, y0 = midY + midT + 0.016, r = dw / 2;
    const door = (inflate) => { const s = new THREE.Shape(), w = r + inflate; s.moveTo(-w, y0 - inflate); s.lineTo(w, y0 - inflate); s.lineTo(w, y0 + dh - r); s.absarc(0, y0 + dh - r, w, 0, Math.PI, false); s.closePath(); return s; };
    const frame = door(0.0055); { const h = new THREE.Path(); const w = r + 0.0003; h.moveTo(-w, y0 - 0.0003); h.absarc(0, y0 + dh - r, w, Math.PI, 0, true); h.lineTo(w, y0 - 0.0003); h.closePath(); frame.holes.push(h); }
    put('wood', new THREE.ExtrudeGeometry(frame, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1, curveSegments: 12 }), mtx(0, 0, zFront + 0.003), { uv: 'world', tint: [1.1, 1.1, 1.1], dust: 0.08 });
    // cream door with slightly uneven painted edge (vertex jitter)
    const dg = new THREE.ExtrudeGeometry(door(0), { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 1, curveSegments: 14 });
    put('cream', dg, mtx(0, 0, zFront + 0.0035), { fn: (x, y) => 0.92 + 0.12 * fbm(x * 400, y * 400, 400, 400, 3, 2) });
    put('brass', new THREE.SphereGeometry(0.0013, 6, 4), mtx(0.012, y0 + 0.02, zFront + 0.0065)); // tiny knob
    seed = 777;
    const zg = zFront + 0.003;
    // relief leaves fanning out from the door frame, two layers, filling the gable triangle
    const gl = [
      [-0.05, 0.262, Math.PI - 0.22, 0.062, 0.003], [0.05, 0.259, 0.18, 0.064, 0.003], [-0.03, 0.3, Math.PI - 0.9, 0.05, 0.003], [0.03, 0.298, 0.85, 0.052, 0.003],
      [-0.025, 0.25, Math.PI + 0.12, 0.05, 0.008], [-0.024, 0.284, Math.PI - 0.38, 0.046, 0.009], [-0.016, 0.312, Math.PI - 0.8, 0.04, 0.009],
      [0.025, 0.248, -0.08, 0.052, 0.008], [0.024, 0.282, 0.4, 0.045, 0.009], [0.016, 0.314, 0.78, 0.04, 0.009],
      [0.0, 0.318, Math.PI / 2 + 0.1, 0.034, 0.007], [-0.072, 0.243, Math.PI + 0.06, 0.044, 0.006], [0.074, 0.241, -0.05, 0.045, 0.006],
    ];
    for (const [x, y, d0, L0, D] of gl) {
      const dir = d0 + rr(-0.12, 0.12), lift = D > 0.005 ? rr(0.2, 0.4) : rr(0.05, 0.15);
      let L = L0 * rr(0.92, 1.05);
      for (let it = 0; it < 8; it++) { const c = Math.cos(lift) * L, tx = x + Math.cos(dir) * c, ty = y + Math.sin(dir) * c, mx = x + Math.cos(dir) * c * 0.6, my = y + Math.sin(dir) * c * 0.6; if (ty > roofUnder(tx) - 0.005 || my > roofUnder(mx) - 0.007 || Math.abs(tx) > 0.132 || ty < midY + midT + 0.002) L *= 0.88; }
      leaf(x, y, zg, dir, { L, W: L * rr(0.6, 0.7), lift, roll: rr(-0.3, 0.3), D, lobes: rr(3.8, 4.8), rows: 16, zPanel: zg, H: L * 0.15 });
    }
  }

  // ------------------------------------------------------------------ ridge crest + eave pendants
  {
    seed = 3131;
    const zc = roofDepth - 0.022, yc = ridgeY + 0.004;
    const crest = [[Math.PI / 2, 0.06, 0.03], [Math.PI / 2 + 0.75, 0.042, 0.026], [Math.PI / 2 - 0.72, 0.044, 0.026], [Math.PI / 2 + 1.25, 0.03, 0.02], [Math.PI / 2 - 1.3, 0.032, 0.02]];
    for (const [dir, L, W] of crest) leaf(0, yc, zc, dir + rr(-0.08, 0.08), { L, W, lift: rr(-0.15, 0.15), roll: rr(-0.25, 0.25), D: 0.003, rows: 16, lobes: rr(3.5, 4.2), inset: 0.92, zPanel: zc - 0.02 });
    put('leaf', new THREE.SphereGeometry(0.006, 8, 6), mtx(0, yc + 0.002, zc + 0.002, 0, 0, 0, 1.3, 0.8, 1));
    const prof = [[0, 0], [0.0035, -0.002], [0.0045, -0.006], [0.003, -0.01], [0.0052, -0.016], [0.0045, -0.022], [0.002, -0.027], [0, -0.03]].map(([r, y]) => new THREE.Vector2(r, y));
    for (const sx of [-1, 1]) {
      const x = sx * (roofHalf - 0.012);
      put('pale', new THREE.LatheGeometry(prof, 10), mtx(x, roofUnder(x) + 0.001, roofDepth - 0.012, 0, 0, sx * 0.012), { tint: PALE.map((v) => v * 0.85) });
    }
  }

  // ------------------------------------------------------------------ build case meshes (tilted subgroup)
  const caseGroup = new THREE.Group();
  function flush(target, bk) {
    for (const [name, list] of Object.entries(bk)) {
      const g = mergeGeometries(list); const m = new THREE.Mesh(g, mats[name]); m.name = name; m.castShadow = m.receiveShadow = true; target.add(m);
    }
  }
  flush(caseGroup, buckets);
  for (const k of Object.keys(buckets)) delete buckets[k];

  // ------------------------------------------------------------------ hanging parts (plumb, not tilted)
  // pine-cone weight
  function pineCone(cx, topY, cz, sd) {
    const L = 0.14, Rm = 0.0165, NA = 28, NTt = 50, rows = 10, per = 7;
    const prof = (t) => t < 0.4 ? 0.5 + 0.5 * Math.pow(Math.sin(t / 0.4 * Math.PI / 2), 0.7) : Math.pow(Math.max(0, Math.cos((t - 0.4) / 0.6 * Math.PI / 2)), 0.62);
    const pos = [], col = [], uv = [], idx = [];
    const cCrev = lin(0x1c140e), cBase = lin(0x3b2c20), cTip = lin(0x6a5038);
    for (let i = 0; i <= NTt; i++) {
      const t = i / NTt, rb = Rm * prof(t), rowF = t * rows, ri = Math.floor(rowF), fr = rowF - ri;
      for (let j = 0; j <= NA; j++) {
        const a = j / NA, c = a * per + ri * 0.5 + ri * 0.11 + hash(ri, 0, sd) * 0.05, fc = c - Math.floor(c);
        const e = 0.95 - 0.55 * Math.pow(2 * fc - 1, 2);
        let b = fr < e ? Math.pow(fr / e, 1.4) : 0.12;
        b *= 0.45 + 0.55 * (1 - Math.pow(Math.abs(2 * fc - 1), 5));
        const amp = Math.min(1, Math.sin(Math.PI * Math.min(1, t * 1.05)) * 1.6);
        const jit = (hash(ri * 31 + Math.floor(c), 7, sd) - 0.5) * 0.06;
        const r = t >= 1 ? 0 : rb * (0.8 + (0.3 + jit) * b * amp) + 0.0005 * amp;
        const th = a * Math.PI * 2;
        pos.push(cx + Math.cos(th) * r, topY - t * L, cz + Math.sin(th) * r);
        uv.push(a * 4, t * 8);
        const cc = b < 0.2 ? cCrev.clone().lerp(cBase, b / 0.2) : cBase.clone().lerp(cTip, Math.pow((b - 0.2) / 0.8, 2.2));
        col.push(cc.r, cc.g, cc.b);
      }
    }
    for (let i = 0; i < NTt; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    put('iron', g, null);
    // brass top cap + loop
    const cp = [[0, 0.0042], [0.0028, 0.004], [0.0058, 0.0026], [0.0083, -0.0004], [0.0092, -0.004], [0.0086, -0.0055], [0.0075, -0.006]].map(([r, y]) => new THREE.Vector2(r, y));
    put('brass', new THREE.LatheGeometry(cp, 16), mtx(cx, topY + 0.001, cz), { tint: [0.95, 0.93, 0.9] });
    put('brass', new THREE.TorusGeometry(0.0045, 0.0011, 5, 12), mtx(cx, topY + 0.0095, cz, 0, Math.PI / 2, 0), { tint: [0.9, 0.88, 0.85] });
    return V3(cx, topY + 0.0135, cz); // top of loop
  }
  const zW = 0.075;
  const loopL = pineCone(-0.056, -0.049, zW, 3);
  const loopR = pineCone(0.056, -0.089, zW + 0.004, 8);

  // S-hooks
  function sHook(top, bottomLoop) {
    const pts = [V3(0, 0.0, 0), V3(0.003, -0.002, 0), V3(0.003, -0.005, 0), V3(0, -0.007, 0), V3(-0.003, -0.009, 0), V3(-0.003, -0.012, 0), V3(0, -0.014, 0), V3(0.0015, -0.0125, 0)];
    const c = new THREE.CatmullRomCurve3(pts.map((p) => p.clone().add(top)));
    put('brass', new THREE.TubeGeometry(c, 16, 0.0007, 4), null, { tint: [0.85, 0.83, 0.8] });
  }

  // chains: instanced-style merged links along a path
  const linkGeo = new THREE.TorusGeometry(0.0016, 0.00045, 3, 5); linkGeo.scale(1.45, 1, 1);
  function chain(points, tarnishSeed) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const len = curve.getLength(), pitch = 0.0039, n = Math.floor(len / pitch);
    const up = V3(0, 0, 1), lgs = [];
    let prevN = null;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, p = curve.getPointAt(t), T = curve.getTangentAt(t).normalize();
      let N = new THREE.Vector3().crossVectors(T, up); if (N.lengthSq() < 1e-6) N.set(1, 0, 0); N.normalize();
      if (prevN && N.dot(prevN) < 0) N.negate(); prevN = N.clone();
      const twist = (k % 2 ? Math.PI / 2 : 0) + (hash(k, 3, tarnishSeed) - 0.5) * 0.4;
      N.applyAxisAngle(T, twist); const Bv = new THREE.Vector3().crossVectors(T, N);
      const m = new THREE.Matrix4().makeBasis(T, N, Bv).setPosition(p);
      const g = linkGeo.clone().toNonIndexed(); g.applyMatrix4(m);
      const tn = hash(k, 9, tarnishSeed), fade = 0.8 + 0.3 * fbm(k * 0.05, 0, 1000, 1, tarnishSeed, 2);
      const c = tn > 0.85 ? [0.68, 0.66, 0.6] : [fade, fade * 0.98, fade * 0.94];
      const cc = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < cc.length; i += 3) cc.set(c, i);
      g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); lgs.push(g);
    }
    put('brass', mergeGeometries(lgs), null);
    return curve;
  }
  function ring(at, ang) { put('brass', new THREE.TorusGeometry(0.0085, 0.00125, 5, 20), mtx(at.x, at.y, at.z, 0, ang, 0), { tint: [1.12, 1.08, 1.0] }); }

  // left (cuckoo train): weight side + free side looping down and hooked back on the weight loop
  chain([V3(-0.056, 0.0, zW), V3(-0.056, -0.012, zW), V3(-0.056, -0.0215, zW)], 11);
  sHook(V3(-0.056, -0.022, zW));
  chain([V3(-0.071, 0.0, zW), V3(-0.073, -0.04, zW + 0.004), V3(-0.0775, -0.1, zW + 0.006), V3(-0.08, -0.17, zW + 0.004), V3(-0.087, -0.25, zW + 0.002),
    V3(-0.098, -0.3, zW), V3(-0.106, -0.313, zW + 0.002), V3(-0.113, -0.305, zW + 0.006), V3(-0.117, -0.27, zW + 0.012), V3(-0.115, -0.2, zW + 0.018),
    V3(-0.104, -0.12, zW + 0.021), V3(-0.088, -0.065, zW + 0.018), V3(-0.072, -0.044, zW + 0.012), V3(-0.064, -0.038, zW + 0.008)], 12);
  ring(V3(-0.059, -0.032, zW + 0.004), Math.PI / 2 - 0.4);
  // right (time train)
  chain([V3(0.056, 0.0, zW + 0.004), V3(0.056, -0.03, zW + 0.004), V3(0.056, -0.0615, zW + 0.004)], 13);
  sHook(V3(0.056, -0.062, zW + 0.004));
  chain([V3(0.071, 0.0, zW + 0.002), V3(0.073, -0.06, zW + 0.005), V3(0.0775, -0.14, zW + 0.008), V3(0.072, -0.2, zW + 0.012), V3(0.056, -0.255, zW + 0.015),
    V3(0.036, -0.288, zW + 0.017), V3(0.026, -0.297, zW + 0.019), V3(0.02, -0.288, zW + 0.021), V3(0.022, -0.25, zW + 0.024), V3(0.032, -0.19, zW + 0.026),
    V3(0.045, -0.13, zW + 0.026), V3(0.052, -0.095, zW + 0.022), V3(0.056, -0.08, zW + 0.016), V3(0.058, -0.076, zW + 0.012)], 14);
  ring(V3(0.0585, -0.072, zW + 0.008), Math.PI / 2 + 0.35);

  // pendulum: brass wire hanger, pale wooden rod, carved leaf bob with brass stud
  {
    const zp = 0.026;
    put('brass', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 0.01, zp - 0.004), V3(0, -0.004, zp), V3(0, -0.026, zp), V3(0.0015, -0.03, zp)]), 8, 0.0006, 4), null);
    put('pale', new RoundedBoxGeometry(0.008, 0.19, 0.003, 1, 0.0008), mtx(0, -0.029 - 0.095, zp), { uv: 'local', tint: PALE });
    put('brass', new THREE.CylinderGeometry(0.0014, 0.0014, 0.005, 6), mtx(0, -0.031, zp + 0.002, Math.PI / 2));
    seed = 5150;
    leaf(0, -0.196, zp - 0.002, -Math.PI / 2, { L: 0.066, W: 0.05, D: 0.0025, lift: 0, roll: 0, rows: 22, lobes: 4.2, lobeDepth: 0.38, H: 0.004, zPanel: zp - 0.012, inset: 0.97 });
    put('brass', new THREE.SphereGeometry(0.0042, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.4), mtx(0, -0.228, zp + 0.0035, Math.PI / 2), { tint: [1.05, 1.02, 0.95] });
  }

  const hangGroup = new THREE.Group();
  flush(hangGroup, buckets);

  // ------------------------------------------------------------------ assemble: slight forward tilt + not quite level
  const root = new THREE.Group();
  const pivot = new THREE.Group(); pivot.position.set(0, 0.33, 0); // top-back hanging point (keyhole)
  caseGroup.position.set(0, -0.33, 0); pivot.add(caseGroup);
  pivot.rotation.set(-0.012, 0, 0.009);
  root.add(pivot, hangGroup);
  group.add(root);
  root.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(root);
  root.position.set(0, -bb.min.y, -bb.min.z);
  return group;
}
