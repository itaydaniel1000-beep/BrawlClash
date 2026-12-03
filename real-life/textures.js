// Procedural PBR textures, all generated in code (no image files).
// Every texture returns { map, normalMap, roughnessMap } built from one height field.
import * as THREE from 'three';

function hash(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const mod = (a, p) => ((a % p) + p) % p;
function vnoise(x, y, p, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = mod(xi, p), x1 = mod(xi + 1, p), y0 = mod(yi, p), y1 = mod(yi + 1, p);
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// tileable fbm on [0,1)^2 with base period p
export function fbm(u, v, p = 4, oct = 5, s = 1) {
  let a = 0.5, f = 1, sum = 0, n = 0;
  for (let i = 0; i < oct; i++) {
    sum += a * vnoise(u * p * f, v * p * f, p * f, s + i * 17);
    n += a; a *= 0.5; f *= 2;
  }
  return sum / n;
}
export function rnd(seed) { // deterministic PRNG
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;

// fn(u, v, out) fills out = [r, g, b, height, rough] with r,g,b in 0..1 (sRGB)
function build(size, fn, { normalStrength = 2, repeat = [1, 1] } = {}) {
  const N = size * size;
  const col = new Uint8ClampedArray(N * 4);
  const rough = new Uint8ClampedArray(N * 4);
  const h = new Float32Array(N);
  const out = [0, 0, 0, 0, 1];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      fn(x / size, y / size, out);
      const i = y * size + x;
      col[i * 4] = out[0] * 255; col[i * 4 + 1] = out[1] * 255; col[i * 4 + 2] = out[2] * 255; col[i * 4 + 3] = 255;
      h[i] = out[3];
      const r = clamp(out[4]) * 255;
      rough[i * 4] = r; rough[i * 4 + 1] = r; rough[i * 4 + 2] = r; rough[i * 4 + 3] = 255;
    }
  }
  const nrm = new Uint8ClampedArray(N * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = h[y * size + mod(x - 1, size)], r = h[y * size + mod(x + 1, size)];
      const t = h[mod(y - 1, size) * size + x], b = h[mod(y + 1, size) * size + x];
      let nx = (l - r) * normalStrength, ny = (b - t) * normalStrength, nz = 1;
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
      const i = (y * size + x) * 4;
      nrm[i] = (nx * 0.5 + 0.5) * 255; nrm[i + 1] = (ny * 0.5 + 0.5) * 255; nrm[i + 2] = (nz * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
    }
  }
  const mk = (data, srgb) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: mk(col, true), normalMap: mk(nrm, false), roughnessMap: mk(rough, false) };
}

export function makeTextures(Q) {
  const S = Q.texSize; // 512 or 1024
  const T = {};

  // Asphalt: aggregate grains, oil stains, fine cracks
  T.asphalt = build(S, (u, v, o) => {
    const n = fbm(u, v, 8, 5, 3);
    const g = hash(Math.floor(u * S), Math.floor(v * S), 9);
    const g2 = hash(Math.floor(u * S / 2), Math.floor(v * S / 2), 11);
    const stain = fbm(u, v, 2, 4, 21);
    const crackN = Math.abs(fbm(u, v, 4, 3, 33) - 0.5);
    const crack = crackN < 0.0035 && fbm(u, v, 2, 2, 34) > 0.55 ? 1 : 0;
    let c = 0.22 + n * 0.06 + (g > 0.9 ? 0.1 : 0) + (g2 > 0.96 ? 0.06 : 0) - (g < 0.06 ? 0.05 : 0);
    c *= mix(0.88, 1.04, clamp(stain * 1.4 - 0.1));
    c *= crack ? 0.6 : 1;
    o[0] = c; o[1] = c; o[2] = c * 1.02;
    o[3] = g * 0.5 + n * 0.5 - crack * 0.8;
    o[4] = 0.92 - (stain < 0.35 ? 0.25 : 0);
  }, { normalStrength: 3 });

  // Sidewalk: 4x4 grey square pavers with grooves and dirt
  T.sidewalk = build(S, (u, v, o) => {
    const k = 4, fu = (u * k) % 1, fv = (v * k) % 1;
    const tu = Math.floor(u * k), tv = Math.floor(v * k);
    const edge = Math.min(fu, 1 - fu, fv, 1 - fv);
    const groove = clamp(edge / 0.025);
    const tileTone = hash(tu, tv, 5) * 0.08;
    const n = fbm(u, v, 16, 4, 7);
    const dirt = fbm(u, v, 3, 4, 8);
    const speck = hash(Math.floor(u * S), Math.floor(v * S), 2);
    let c = 0.56 + tileTone + n * 0.10 + (speck > 0.9 ? 0.05 : 0);
    c *= mix(0.55, 1, groove);
    c *= mix(0.8, 1, clamp(1.4 - dirt * 1.6));
    o[0] = c; o[1] = c * 0.99; o[2] = c * 0.96;
    o[3] = groove * 0.8 + n * 0.2;
    o[4] = 0.85;
  }, { normalStrength: 4 });

  // Light limestone cladding: running bond blocks, warm beige, weathered
  T.stone = build(S, (u, v, o) => {
    const rows = 8, cols = 4;
    const r = Math.floor(v * rows), off = (r % 2) * 0.5;
    const uu = u * cols + off, c = Math.floor(uu);
    const fu = uu - c, fv = v * rows - r;
    const edge = Math.min(fu * 2, (1 - fu) * 2, fv, 1 - fv);
    const mortar = clamp(edge / 0.06);
    const tone = hash(mod(c, cols), r, 3);
    const n = fbm(u, v, 12, 5, 4);
    const pits = hash(Math.floor(u * S), Math.floor(v * S), 6) > 0.985 ? 1 : 0;
    const chisel = fbm(u * 3, v, 16, 3, 9);
    const grime = clamp(fbm(u, v, 2, 4, 41) * 1.5 - 0.45);
    let R = 0.80 + tone * 0.08 + n * 0.08, G = 0.74 + tone * 0.07 + n * 0.07, B = 0.62 + tone * 0.05 + n * 0.06;
    const m = mix(0.78, 1, mortar);
    const gr = mix(1, 0.78, grime);
    o[0] = R * m * gr - pits * 0.1; o[1] = G * m * gr - pits * 0.1; o[2] = B * m * gr - pits * 0.1;
    o[3] = mortar * 0.6 + chisel * 0.3 + n * 0.1 - pits * 0.4;
    o[4] = 0.88;
  }, { normalStrength: 5 });

  // Painted plaster (shpritz) with vertical rain grime streaks
  T.plaster = build(S, (u, v, o) => {
    const n = fbm(u, v, 32, 3, 12);
    const bump = hash(Math.floor(u * S), Math.floor(v * S), 13);
    const streak = fbm(u * 1, v * 0.08, 24, 3, 14);
    const sDark = clamp((streak - 0.5) * 3) * clamp(1 - v * 0.6 + 0.2);
    const blotch = fbm(u, v, 3, 4, 15);
    let c = 0.76 + n * 0.06 + bump * 0.03;
    c *= 1 - sDark * 0.22 - clamp(blotch - 0.6) * 0.2;
    o[0] = c; o[1] = c * 0.975; o[2] = c * 0.93;
    o[3] = n * 0.6 + bump * 0.4;
    o[4] = 0.95;
  }, { normalStrength: 2.5 });

  // Ground dirt with some dry grass (for under grass blades and empty lots)
  T.ground = build(S, (u, v, o) => {
    const n = fbm(u, v, 6, 5, 17);
    const g = fbm(u, v, 3, 4, 18);
    const pebble = hash(Math.floor(u * S / 2), Math.floor(v * S / 2), 19);
    const green = clamp(g * 1.8 - 0.55);
    let R = mix(0.42, 0.25, green) + n * 0.08, G = mix(0.34, 0.33, green) + n * 0.07, B = mix(0.24, 0.13, green) + n * 0.04;
    if (pebble > 0.993) { R += 0.08; G += 0.07; B += 0.06; }
    o[0] = R; o[1] = G; o[2] = B;
    o[3] = n + (pebble > 0.993 ? 0.3 : 0);
    o[4] = 0.97;
  }, { normalStrength: 3 });

  // Big glazed ceramic floor tiles (60x60 look), light, with grout
  T.tiles = build(S, (u, v, o) => {
    const k = 2, fu = (u * k) % 1, fv = (v * k) % 1;
    const edge = Math.min(fu, 1 - fu, fv, 1 - fv);
    const grout = clamp(edge / 0.008);
    const tone = hash(Math.floor(u * k), Math.floor(v * k), 23) * 0.03;
    const marble = fbm(u + fbm(u, v, 3, 3, 24) * 0.3, v, 4, 5, 25);
    let c = 0.83 + tone + marble * 0.08;
    c *= mix(0.6, 1, grout);
    o[0] = c; o[1] = c * 0.96; o[2] = c * 0.9;
    o[3] = grout;
    o[4] = mix(0.9, 0.3 + marble * 0.12, grout); // glazed but not a mirror
  }, { normalStrength: 3 });

  // Wood planks (oak) for furniture/doors
  T.wood = build(S, (u, v, o) => {
    const planks = 6, p = Math.floor(u * planks), fu = (u * planks) % 1;
    const sh = hash(p, 1, 27);
    const vv = (v + sh * 3) % 1;
    const ring = Math.sin((fbm(fu * 0.2 + sh, vv * 0.3, 4, 4, 28) * 18 + fu * 4) * 3.14);
    const fine = fbm(fu * 0.3, vv * 6, 32, 3, 29);
    const seam = clamp(Math.min(fu, 1 - fu) / 0.015);
    let R = 0.55 + ring * 0.05 + fine * 0.1 + sh * 0.08, G = 0.38 + ring * 0.04 + fine * 0.07 + sh * 0.05, B = 0.22 + ring * 0.02 + fine * 0.04;
    const m = mix(0.5, 1, seam);
    o[0] = R * m; o[1] = G * m; o[2] = B * m;
    o[3] = seam * 0.5 + fine * 0.3;
    o[4] = 0.55 + fine * 0.2;
  }, { normalStrength: 2 });

  // Interior wall paint, off-white with roller texture
  T.paint = build(256, (u, v, o) => {
    const n = fbm(u, v, 32, 3, 31);
    const c = 0.9 + n * 0.03;
    o[0] = c; o[1] = c * 0.975; o[2] = c * 0.94;
    o[3] = n * 0.3; o[4] = 0.9;
  }, { normalStrength: 0.4 });

  // Tree bark
  T.bark = build(256, (u, v, o) => {
    const n = fbm(u * 1, v * 0.25, 16, 5, 35);
    const ridge = Math.abs(n - 0.5) * 2;
    const c = 0.22 + ridge * 0.22;
    o[0] = c * 1.05; o[1] = c * 0.92; o[2] = c * 0.78;
    o[3] = ridge; o[4] = 0.95;
  }, { normalStrength: 6 });

  // Palm trunk: stacked leaf-base rings
  T.palm = build(256, (u, v, o) => {
    const rows = 14, r = Math.floor(v * rows), off = (r % 2) * 0.5;
    const cu = (u * 6 + off) % 1, cv2 = (v * rows) % 1;
    const n = fbm(u, v, 8, 4, 37);
    const d = Math.min(1, Math.hypot(cu - 0.5, (cv2 - 0.65) * 1.4) * 1.6) + (fbm(u, v, 8, 3, 38) - 0.5) * 0.5;
    const c = 0.26 + (1 - d) * 0.14 + n * 0.14;
    o[0] = c * 1.1; o[1] = c * 0.95; o[2] = c * 0.75;
    o[3] = 1 - d; o[4] = 0.95;
  }, { normalStrength: 6 });

  // Fabric for sofa / bedding
  T.fabric = build(256, (u, v, o) => {
    const wx = Math.sin(u * 256 * 3.14) * 0.5 + 0.5, wy = Math.sin(v * 256 * 3.14) * 0.5 + 0.5;
    const n = fbm(u, v, 16, 3, 39);
    const c = 0.8 + (wx * wy) * 0.15 + n * 0.08;
    o[0] = c; o[1] = c; o[2] = c;
    o[3] = wx * wy * 0.5 + n * 0.5; o[4] = 1;
  }, { normalStrength: 2 });

  // Cloth folds for clothing: soft, mostly horizontal creases with drape noise (normal map only)
  T.cloth = build(256, (u, v, o) => {
    const warp = fbm(u, v, 3, 3, 52);
    const crease = Math.pow(Math.sin((v * 5 + warp * 1.8 + Math.sin(u * 6.283 * 2) * 0.15) * Math.PI * 2) * 0.5 + 0.5, 3);
    const n = fbm(u, v, 6, 4, 51);
    o[0] = o[1] = o[2] = 1; o[3] = crease * 0.55 + n * 0.45; o[4] = 0.9;
  }, { normalStrength: 2.5 });
  // Hair: fine strands running along v, grouped into locks (normal + roughness only; colour comes from the material)
  T.hair = build(256, (u, v, o) => {
    const lock = fbm(u, v * 0.15, 8, 3, 61), strand = hash(Math.floor(u * 256), 0, 62);
    o[0] = o[1] = o[2] = 0.85 + strand * 0.15; o[3] = lock * 0.6 + strand * 0.4; o[4] = 0.45 + strand * 0.25;
  }, { normalStrength: 3 });
  T.windows = [0, 1, 2, 3].map(makeWindowTexture);
  T.hedge = makeHedgeTexture();
  T.leaves = makeLeafTexture(Q, 'broad');
  T.frond = makeLeafTexture(Q, 'frond');
  T.cloud = makeCloudTexture();
  return T;
}

// Dense clipped-hedge foliage: thousands of small overlapping leaves, tileable, with a height-derived normal map.
function makeHedgeTexture() {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), R = rnd(515);
  g.fillStyle = '#16240e'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) {
    const depth = i / 5200; // later leaves sit on top and are lit more
    const x = R() * S, y = R() * S, ang = R() * Math.PI * 2, len = 9 + R() * 9, w = len * 0.45;
    const hue = 78 + R() * 34, light = 10 + depth * 22 + R() * 8, sat = 28 + R() * 26;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const px = x + ox, py = y + oy; if (px < -30 || px > S + 30 || py < -30 || py > S + 30) continue;
      g.save(); g.translate(px, py); g.rotate(ang);
      g.fillStyle = `hsl(${hue},${sat}%,${light}%)`;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, len * 0.45, 0, len); g.quadraticCurveTo(-w, len * 0.45, 0, 0); g.fill();
      g.restore();
    }
  }
  const src = g.getImageData(0, 0, S, S).data, N = S * S;
  const col = new Uint8ClampedArray(N * 4), rough = new Uint8ClampedArray(N * 4), nrm = new Uint8ClampedArray(N * 4), h = new Float32Array(N);
  for (let i = 0; i < N; i++) { col[i * 4] = src[i * 4]; col[i * 4 + 1] = src[i * 4 + 1]; col[i * 4 + 2] = src[i * 4 + 2]; col[i * 4 + 3] = 255; h[i] = (src[i * 4] + src[i * 4 + 1] * 2) / 765; rough.fill(200, i * 4, i * 4 + 3); rough[i * 4 + 3] = 255; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const l = h[y * S + mod(x - 1, S)], r = h[y * S + mod(x + 1, S)], t = h[mod(y - 1, S) * S + x], b = h[mod(y + 1, S) * S + x];
    let nx = (l - r) * 6, ny = (b - t) * 6, nz = 1; const len = Math.hypot(nx, ny, nz);
    const i = (y * S + x) * 4; nrm[i] = (nx / len * 0.5 + 0.5) * 255; nrm[i + 1] = (ny / len * 0.5 + 0.5) * 255; nrm[i + 2] = (nz / len * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  const mk = (data, srgb) => { const t = new THREE.DataTexture(data, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(col, true), normalMap: mk(nrm, false), roughnessMap: mk(rough, false) };
}

export function makeLeafTexture(Q, kind, atlas) {
  const S = kind === 'broad' ? 1024 : 512;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const R = rnd(kind === 'broad' ? 77 : 88);
  if (kind === 'broad') {
    // a cluster of small leaves on twigs
    g.strokeStyle = '#4a3a25'; g.lineWidth = 8;
    g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, S * 0.2); g.stroke();
    // a few dark masses underneath give the cluster volume
    for (let k = 0; k < 6; k++) {
      const cx = S * (0.3 + R() * 0.4), cy = S * (0.3 + R() * 0.4), rr = S * (0.12 + R() * 0.1);
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      gr.addColorStop(0, 'rgba(22,38,14,0.95)'); gr.addColorStop(0.75, 'rgba(28,46,18,0.9)'); gr.addColorStop(1, 'rgba(28,46,18,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.fill();
    }
    if (atlas) { // photographed leaves (8 cells of 128x256 in the atlas), tinted and shaded per leaf
      for (let i = 0; i < 260; i++) {
        const rr2 = Math.sqrt(R()) * 0.42, aa = R() * 6.283, edge = rr2 / 0.42;
        const cx = S * (0.5 + Math.cos(aa) * rr2), cy = S * (0.5 + Math.sin(aa) * rr2);
        const len = 70 + R() * 50, k = Math.floor(R() * 8);
        g.save(); g.translate(cx, cy); g.rotate(R() * Math.PI * 2);
        g.filter = `brightness(${(0.36 + edge * 0.3 + R() * 0.18).toFixed(2)}) saturate(${(1.3 + R() * 0.4).toFixed(2)}) hue-rotate(${(8 + R() * 18).toFixed(0)}deg)`;
        g.drawImage(atlas, k * 128, 0, 128, 256, -len * 0.25, -len * 0.08, len * 0.5, len);
        g.restore();
      }
      g.filter = 'none';
    } else for (let i = 0; i < 300; i++) {
      const rr2 = Math.sqrt(R()) * 0.42, aa = R() * 6.283;
      const cx = S * (0.5 + Math.cos(aa) * rr2), cy = S * (0.5 + Math.sin(aa) * rr2);
      const ang = R() * Math.PI * 2, len = 54 + R() * 40, w = len * 0.4;
      const edge = rr2 / 0.42;
      const hue = 80 + R() * 30, light = 14 + R() * 12 + edge * 16, sat = 30 + R() * 25;
      g.save(); g.translate(cx, cy); g.rotate(ang);
      g.fillStyle = `hsl(${hue},${sat}%,${light}%)`;
      g.beginPath(); g.moveTo(0, 0);
      g.quadraticCurveTo(w, len * 0.4, 0, len); g.quadraticCurveTo(-w, len * 0.4, 0, 0); g.fill();
      g.strokeStyle = `hsla(${hue},30%,${light + 15}%,0.5)`; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 2); g.lineTo(0, len - 3); g.stroke();
      g.restore();
    }
  } else {
    // palm frond: a stiff rachis with many narrow, separate leaflets (gaps between them), lighter at the tips
    g.strokeStyle = '#7a7442'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.stroke();
    g.lineCap = 'round';
    for (let i = 0; i < 120; i++) {
      const x = (i / 120) * S * 0.97 + 8;
      const L = S * 0.44 * Math.pow(Math.sin(Math.min(1, (i / 120) * 1.1) * Math.PI), 0.7) + 14;
      for (const side of [-1, 1]) {
        if (R() < 0.08) continue; // a few missing leaflets
        const hue = 62 + R() * 22, light = 20 + R() * 12, sat = 28 + R() * 18;
        const tx = x + 18 + R() * 26, ty = S / 2 + side * L * (0.9 + R() * 0.12);
        const gr = g.createLinearGradient(x, S / 2, tx, ty);
        gr.addColorStop(0, `hsl(${hue},${sat}%,${light}%)`); gr.addColorStop(1, `hsl(${hue - 6},${sat - 6}%,${light + 14}%)`);
        g.strokeStyle = gr; g.lineWidth = 2.2 + R() * 1.4;
        g.beginPath(); g.moveTo(x, S / 2);
        g.quadraticCurveTo(x + 6, S / 2 + side * L * 0.45, tx, ty);
        g.stroke();
      }
    }
  }
  // Un-premultiplied copy whose transparent texels carry foliage colour, so filtering and
  // mipmaps never bleed dark fringes into the leaf edges.
  const src = g.getImageData(0, 0, S, S).data, data = new Uint8Array(S * S * 4);
  let ar = 0, ag = 0, ab = 0, an = 0;
  for (let i = 0; i < S * S * 4; i += 4) if (src[i + 3] > 200) { ar += src[i]; ag += src[i + 1]; ab += src[i + 2]; an++; }
  ar /= an; ag /= an; ab /= an;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, o = ((S - 1 - y) * S + x) * 4, a = src[i + 3], k = a / 255;
    data[o] = a ? src[i] * k + ar * (1 - k) : ar; data[o + 1] = a ? src[i + 1] * k + ag * (1 - k) : ag; data[o + 2] = a ? src[i + 2] * k + ab * (1 - k) : ab; data[o + 3] = a;
  }
  const t = new THREE.DataTexture(data, S, S);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeCloudTexture() {
  const W = 1024, H = 512;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H;
      const n = fbm(u, v * 0.5, 6, 6, 51);
      const d = fbm(u, v * 0.5, 12, 4, 52);
      let a = clamp((n - 0.5) * 3.2 + (d - 0.5) * 0.6);
      a *= clamp((1 - v) * 3) * clamp(v * 6); // fade near zenith seam and horizon
      const sh = clamp(1 - (d - 0.3) * 0.8);
      const i = (y * W + x) * 4;
      img.data[i] = 255 * (0.82 + 0.18 * sh); img.data[i + 1] = 255 * (0.84 + 0.16 * sh); img.data[i + 2] = 255 * (0.88 + 0.12 * sh);
      img.data[i + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// What you see through a window: dark room, curtains, blinds, half-drawn curtain.
function makeWindowTexture(kind) {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'), R = rnd(500 + kind);
  const room = g.createLinearGradient(0, 0, 0, S);
  room.addColorStop(0, '#2a2622'); room.addColorStop(0.6, '#1c1916'); room.addColorStop(1, '#12100e');
  g.fillStyle = room; g.fillRect(0, 0, S, S);
  // faint furniture silhouettes / far wall
  g.fillStyle = 'rgba(80,70,60,0.35)'; g.fillRect(S * 0.1, S * 0.55, S * 0.35, S * 0.45);
  g.fillStyle = 'rgba(120,110,95,0.25)'; g.fillRect(S * 0.6, S * 0.2, S * 0.25, S * 0.3);
  if (kind === 1 || kind === 3) {
    const x0 = kind === 3 ? S * 0.55 : 0;
    const tone = 200 + R() * 40;
    for (let x = x0; x < S; x += 2) {
      const f = 0.75 + 0.25 * Math.sin(x * 0.35 + R() * 0.2) * Math.sin(x * 0.07);
      g.fillStyle = `rgba(${tone * f | 0},${(tone - 8) * f | 0},${(tone - 22) * f | 0},0.92)`;
      g.fillRect(x, 0, 2, S);
    }
  }
  if (kind === 2) {
    for (let y = 0; y < S * 0.8; y += 8) {
      g.fillStyle = '#c9c6bf'; g.fillRect(0, y, S, 6);
      g.fillStyle = '#9d9a94'; g.fillRect(0, y + 5, S, 1.5);
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// Photo-scanned PBR sets (CC0, Poly Haven - see assets/tex/CREDITS.txt). Each set swaps in for the procedural one
// of the same role; if a file fails to load, the procedural texture stays.
export async function loadPhotoTextures(T, onProgress) {
  const names = ['asphalt', 'pavers', 'stone', 'plaster', 'lawn', 'bark'];
  const atlas = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = 'assets/tex/leaf_atlas.png'; });
  if (atlas) { T.leaves.dispose(); T.leaves = makeLeafTexture(null, 'broad', atlas); }
  const role = { pavers: 'sidewalk' };
  const loader = new THREE.TextureLoader();
  const get = (url) => new Promise((res) => loader.load(url, res, undefined, () => res(null)));
  let done = 0;
  await Promise.all(names.map(async (n) => {
    const [d, nm, r] = await Promise.all(['d', 'n', 'r'].map((s) => get(`assets/tex/${n}_${s}.jpg`)));
    onProgress?.(++done / names.length);
    if (!d || !nm || !r) return;
    for (const t of [d, nm, r]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
    d.colorSpace = THREE.SRGBColorSpace;
    T[role[n] || n] = { map: d, normalMap: nm, roughnessMap: r, photo: true };
  }));
  return T;
}
