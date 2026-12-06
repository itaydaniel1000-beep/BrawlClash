// ZZ plant (Zamioculcas zamiifolia) in a tall ribbed off-white glazed pot standing in a deep
// matching saucer. Pot: tapered shell with 44 bold rounded flutes between a plain lip band and
// base band, satin ivory glaze with orange-peel, dust, groove grime and a tidemark; dark inner
// wall with a soil ring; lumpy potting mix with bark chunks, perlite and rhizome tops. Plant: 15
// compound leaves (thick swollen mottled rachises, 7-10 pairs of broad folded glossy leaflets),
// deep green, leaning towards the front-left (the room). Units metres, front +z.
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'zz_plant';
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ------------------------------------------------------------ utilities
  let seed = 4242;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rr = (a, b) => a + (b - a) * rnd();
  function makeNoise(n, s) {
    const old = seed; seed = s; const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd(); seed = old;
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      const a = (i, j) => g[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
      const p = a(xi, yi), q = a(xi + 1, yi), r = a(xi, yi + 1), t = a(xi + 1, yi + 1);
      return p + (q - p) * ux + (r - p) * uy + (p - q - r + t) * ux * uy;
    };
  }
  const fbm = (nz, x, y, o = 5) => { let a = 0, f = 1, w = 0.5, s = 0; for (let i = 0; i < o; i++) { a += nz(x * f, y * f) * w; s += w; f *= 2; w *= 0.5; } return a / s; };
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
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
  const noShadow = (m) => { Object.defineProperty(m, 'castShadow', { get: () => false, set: () => {} }); Object.defineProperty(m, 'receiveShadow', { get: () => false, set: () => {} }); return m; };
  const hex = (h) => new THREE.Color(h); // sRGB hex -> linear working colour
  function colorize(geo, fn) {
    const p = geo.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
    for (let i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i), col, i); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
  }

  // ------------------------------------------------------------ dimensions
  const Y0 = 0.005;            // body bottom (sits on the saucer floor)
  const H = 0.292;             // body height
  const RB = 0.1035, RT = 0.1290; // groove radius at base / top (taper ~5 deg)
  const A = 0.0058;            // flute relief (bold, rounded)
  const LIP = 0.0014;          // lip band stands proud of the flute crests
  const rAt = (y) => RB + (y - Y0) * (RT - RB) / H;
  const YTOP = Y0 + H;
  const WALL = 0.0075;
  const YSOIL = YTOP - 0.032;
  const NRIB = 44, SEG = 5, NS = NRIB * SEG;
  const YF0 = Y0 + 0.014, YF1 = YTOP - 0.014; // flutes run between plain base band and lip band

  // ------------------------------------------------------------ pot textures
  const potMap = canvas(1024, 512), potRough = canvas(1024, 512);
  {
    const n1 = makeNoise(32, 11), n2 = makeNoise(64, 12), n3 = makeNoise(128, 13);
    const ctx = potMap.getContext('2d'), img = ctx.createImageData(1024, 512);
    const rctx = potRough.getContext('2d'), rim = rctx.createImageData(1024, 512);
    const base = [238, 233, 222];
    for (let y = 0; y < 512; y++) for (let x = 0; x < 1024; x++) {
      const v = 1 - y / 511; // 0 at body bottom, 1 at rim top
      const u = x / 1024;
      const m = fbm(n1, u * 16, v * 6, 4) - 0.5;            // broad glaze mottle
      const f = n3(u * 128, v * 64) - 0.5;                   // fine grain
      const dustTop = smooth(0.95, 1.0, v) * Math.pow(n2(u * 64, v * 40), 2.5) * 0.9;
      const grime = smooth(0.12, 0.0, v) * (0.5 + n2(u * 32, v * 8)) * 0.7;
      const tide = Math.exp(-Math.pow((v - 0.075) / 0.012, 2)) * (0.45 + 0.55 * n2(u * 40, 2.0)); // water tidemark
      const streak = Math.max(0, n2(u * 220, 3.5) - 0.74) * smooth(0.95, 0.4, v) * 0.7; // faint vertical drip streaks
      let k = 1 + m * 0.03 + f * 0.012 - grime * 0.07 - streak * 0.07 - tide * 0.05;
      let r = base[0] * k, g = base[1] * k, b = base[2] * k * (1 - grime * 0.03 - tide * 0.04);
      r = r * (1 - dustTop) + 200 * dustTop; g = g * (1 - dustTop) + 193 * dustTop; b = b * (1 - dustTop) + 180 * dustTop;
      if (n3(u * 900, v * 450) > 0.986) { r *= 0.88; g *= 0.87; b *= 0.85; } // glaze pinholes
      const i = (y * 1024 + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
      const ro = 0.40 + m * 0.10 + dustTop * 0.35 + grime * 0.12 + streak * 0.1 + tide * 0.15;
      rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = Math.min(255, ro * 255); rim.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); rctx.putImageData(rim, 0, 0);
  }
  const peel = (() => {
    const W = 256, n = makeNoise(64, 31), n2 = makeNoise(16, 32), h = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) h[y * W + x] = n(x / 4, y / 4) * 0.7 + n2(x / 16, y / 16) * 0.3;
    return normalFromHeight(h, W, W, 1.4);
  })();
  const peelTex = tex(peel, false, 10, 4);

  const potMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, vertexColors: true, map: tex(potMap, true), roughnessMap: tex(potRough, false),
    roughness: 1.0, metalness: 0, normalMap: peelTex, normalScale: new THREE.Vector2(0.12, 0.12),
    clearcoat: 0.2, clearcoatRoughness: 0.3,
  });

  // ------------------------------------------------------------ fluted outer shell
  {
    // [y, radial offset relative to crest radius, flute envelope]
    const rows = [
      [Y0, -0.0040, 0], [Y0 + 0.0010, -0.0016, 0], [Y0 + 0.0035, -0.0003, 0], [Y0 + 0.0060, 0, 0], // rounded bottom edge
      [YF0 - 0.003, 0, 0], [YF0 - 0.001, 0, 0.35], [YF0 + 0.0015, 0, 0.8], [YF0 + 0.004, 0, 1],
      [YF1 - 0.004, 0, 1], [YF1 - 0.0015, 0, 0.75], [YF1 + 0.0005, 0, 0.3], [YF1 + 0.0018, 0.0002, 0],
      [YF1 + 0.0030, LIP, 0], // small step up into the lip band
      [YTOP - 0.004, LIP, 0], [YTOP - 0.0018, LIP - 0.0004, 0], [YTOP - 0.0006, LIP - 0.0014, 0], [YTOP, LIP - 0.0030, 0],
    ];
    const pos = [], uv = [], col = [], idx = [];
    const warp = (t) => t + 0.0035 * Math.sin(t * 3 + 0.7) + 0.0025 * Math.sin(t * 7 + 2.1); // slight pitch irregularity
    for (let i = 0; i < rows.length; i++) {
      const [y, off, e] = rows[i];
      for (let j = 0; j <= NS; j++) {
        const t = (j / NS) * Math.PI * 2;
        const f = (j % SEG) / SEG;           // 0 at groove
        const prof = Math.pow(Math.sin(Math.PI * f), 0.55); // rounded convex flute, narrow groove
        const groove = 1 - prof;
        const relief = A * (1 + 0.07 * Math.sin(j * 0.37 + 1.3));
        const R = rAt(y) + A + off - e * relief * groove;
        const tt = warp(t);
        pos.push(R * Math.sin(tt), y, R * Math.cos(tt));
        uv.push(j / NS, (y - Y0) / H);
        const low = smooth(0.08, 0.0, (y - Y0) / H);
        const ao = 1 - e * groove * (0.16 + 0.1 * low);
        col.push(ao, ao * (1 - e * groove * 0.01), ao * (1 - e * groove * 0.03));
      }
    }
    const W = NS + 1;
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < NS; j++) {
      const a = i * W + j, b = a + 1, c = a + W, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const pa = V(pos[W * 6 * 3], pos[W * 6 * 3 + 1], pos[W * 6 * 3 + 2]);
    const pb = V(pos[(W * 6 + 1) * 3], pos[(W * 6 + 1) * 3 + 1], pos[(W * 6 + 1) * 3 + 2]);
    const pd = V(pos[(W * 7 + 1) * 3], pos[(W * 7 + 1) * 3 + 1], pos[(W * 7 + 1) * 3 + 2]);
    const nrm = pb.clone().sub(pa).cross(pd.clone().sub(pa));
    if (nrm.dot(V(pa.x, 0, pa.z)) < 0) for (let k = 0; k < idx.length; k += 3) { const tmp = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = tmp; }
    g.setIndex(idx);
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < rows.length; i++) {
      const a = i * W, b = i * W + NS;
      const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z);
      n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
    }
    const m = new THREE.Mesh(g, potMat); m.name = 'pot_body'; group.add(m);
  }

  // ------------------------------------------------------------ inner wall + rounded rim top
  {
    const rT = rAt(YTOP) + A + LIP;
    const ri = (y) => rAt(y) + A - WALL - 0.0004;
    const pts = [
      [rT - 0.0030, YTOP], [rT - 0.0046, YTOP + 0.0002], [rT - 0.0062, YTOP - 0.0004], [ri(YTOP - 0.0022), YTOP - 0.0022],
      [ri(YTOP - 0.008), YTOP - 0.008], [ri(YTOP - 0.018), YTOP - 0.018], [ri(YSOIL + 0.009), YSOIL + 0.009],
      [ri(YSOIL + 0.004), YSOIL + 0.004], [ri(YSOIL), YSOIL], [ri(YSOIL - 0.02), YSOIL - 0.02],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(pts, 72);
    const nz = makeNoise(32, 77);
    colorize(g, (x, y, z, c) => {
      const a = Math.atan2(x, z);
      const top = y > YTOP - 0.0015;
      const base = hex('#ECE6DA');
      if (!top) {
        const d = smooth(YTOP - 0.003, YSOIL + 0.002, y);
        base.lerp(hex('#B5AC9A'), d * 0.65);
        const ring = smooth(YSOIL + 0.010, YSOIL + 0.003, y) * (0.55 + 0.45 * nz(a * 6, 1.3));
        base.lerp(hex('#8A7A62'), ring * 0.6);
      } else {
        base.lerp(hex('#C7BFB0'), Math.pow(nz(a * 20, 4.1), 2) * 0.4); // dust on the rim top
      }
      c.copy(base);
    });
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.45, clearcoat: 0.15, clearcoatRoughness: 0.4, normalMap: peelTex, normalScale: new THREE.Vector2(0.08, 0.08), side: THREE.DoubleSide }));
    m.name = 'pot_inner'; group.add(m);
  }

  // ------------------------------------------------------------ saucer (deep matching tray hugging the base)
  const RSA = rAt(Y0) + A + 0.0085; // saucer inner-wall radius at the floor
  {
    const o = RSA;
    const pts = [
      [0.001, 0.0], [o + 0.0005, 0.0], [o + 0.0040, 0.0008], [o + 0.0058, 0.0030], [o + 0.0066, 0.0080], [o + 0.0078, 0.0205],
      [o + 0.0076, 0.0228], [o + 0.0066, 0.0243], [o + 0.0050, 0.0248], [o + 0.0034, 0.0242], [o + 0.0024, 0.0226],
      [o + 0.0014, 0.0120], [o + 0.0004, 0.0070], [o - 0.0012, 0.0052], [o - 0.004, 0.0048], [o - 0.02, 0.0048], [0.001, 0.0048],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(pts, 72);
    const nz = makeNoise(64, 91);
    colorize(g, (x, y, z, c) => {
      const a = Math.atan2(x, z), r = Math.hypot(x, z);
      c.copy(hex('#F1EBDF'));
      if (y > 0.022 && r > o + 0.002) c.lerp(hex('#CBC4B5'), Math.pow(nz(a * 30, 2.2), 2.5) * 0.55); // dust on rim
      if (y < 0.0065 && r < o + 0.002 && r > o - 0.012) c.lerp(hex('#A79C86'), 0.45 + 0.3 * nz(a * 12, 7.7)); // grime / limescale in the corner
      if (y < 0.0015) c.lerp(hex('#9E978A'), 0.4);
    });
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.35, clearcoatRoughness: 0.2, normalMap: peelTex, normalScale: new THREE.Vector2(0.05, 0.05) }));
    m.name = 'saucer'; group.add(m);
  }

  // ------------------------------------------------------------ contact shadow on the worktop
  {
    const c = canvas(256, 256), ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.74, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.80, 'rgba(0,0,0,0.30)');
    gr.addColorStop(0.9, 'rgba(0,0,0,0.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    const m = noShadow(new THREE.Mesh(new THREE.CircleGeometry(RSA + 0.03, 48).rotateX(-Math.PI / 2).translate(0, 0.0006, 0),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })));
    m.material.blending = THREE.CustomBlending; m.material.blendSrc = THREE.ZeroFactor; m.material.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.renderOrder = 1; m.name = 'contact_shadow'; group.add(m);
  }

  // ------------------------------------------------------------ soil
  const RS = rAt(YSOIL) + A - WALL;
  const soilH = (() => {
    const n1 = makeNoise(32, 101), n2 = makeNoise(64, 102);
    return (x, z) => {
      const r = Math.hypot(x, z) / RS;
      const mound = 0.014 * Math.pow(Math.max(0, 1 - r * r), 1.8);
      const edge = 0.0025 * smooth(0.85, 1.0, r);
      const lump = (fbm(n1, x * 45 + 5, z * 45 + 5, 3) - 0.5) * 0.012 + (n2(x * 260, z * 260) - 0.5) * 0.0025;
      return YSOIL + mound + edge + lump;
    };
  })();
  {
    const NR = 11, NA = 64, pos = [], uv = [], idx = [];
    pos.push(0, soilH(0, 0), 0); uv.push(0.5, 0.5);
    for (let i = 1; i <= NR; i++) {
      const r = RS * Math.pow(i / NR, 0.8);
      for (let j = 0; j < NA; j++) {
        const a = (j / NA) * Math.PI * 2, x = r * Math.sin(a), z = r * Math.cos(a);
        pos.push(x, i === NR ? YSOIL + 0.003 : soilH(x, z), z); uv.push(0.5 + x / (2 * RS), 0.5 + z / (2 * RS));
      }
    }
    for (let j = 0; j < NA; j++) idx.push(0, 1 + j, 1 + ((j + 1) % NA));
    for (let i = 1; i < NR; i++) for (let j = 0; j < NA; j++) {
      const a = 1 + (i - 1) * NA + j, b = 1 + (i - 1) * NA + ((j + 1) % NA), c = a + NA, d = b + NA;
      idx.push(a, c, d, a, d, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.computeVertexNormals(); }
    const S = 512, cc = canvas(S, S), ctx = cc.getContext('2d'), img = ctx.createImageData(S, S), hf = new Float32Array(S * S);
    const n1 = makeNoise(64, 201), n2 = makeNoise(128, 202);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = fbm(n1, x / 10, y / 10, 4), b = n2(x / 2.2, y / 2.2);
      const k = 0.72 + a * 0.45 + (b - 0.5) * 0.35;
      const i = (y * S + x) * 4;
      img.data[i] = 56 * k; img.data[i + 1] = 40 * k; img.data[i + 2] = 29 * k; img.data[i + 3] = 255;
      hf[y * S + x] = a * 0.6 + b * 0.4;
    }
    ctx.putImageData(img, 0, 0);
    seed = 999;
    for (let k = 0; k < 140; k++) { // fine bark bits
      const x = rr(0, S), y = rr(0, S), w = rr(3, 9), h = rr(2, 5), an = rr(0, Math.PI);
      ctx.save(); ctx.translate(x, y); ctx.rotate(an); ctx.fillStyle = `rgb(${rr(60, 90) | 0},${rr(40, 55) | 0},${rr(26, 34) | 0})`;
      ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore();
      for (let yy = -3; yy <= 3; yy++) for (let xx = -4; xx <= 4; xx++) { const X = (x + xx) | 0, Y = (y + yy) | 0; if (X >= 0 && Y >= 0 && X < S && Y < S) hf[Y * S + X] += 0.15; }
    }
    for (let k = 0; k < 60; k++) { // perlite specks
      const x = rr(0, S), y = rr(0, S), r = rr(1.2, 2.6), l = rr(185, 220) | 0;
      ctx.fillStyle = `rgb(${l},${l - 4},${l - 12})`; ctx.beginPath();
      ctx.ellipse(x, y, r, r * rr(0.6, 1), rr(0, 3), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(80,70,60,0.35)'; ctx.beginPath(); ctx.arc(x + r * 0.3, y + r * 0.3, r * 0.45, 0, Math.PI * 2); ctx.fill();
      for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) { if (xx * xx + yy * yy > r * r) continue; const X = (x + xx) | 0, Y = (y + yy) | 0; if (X >= 0 && Y >= 0 && X < S && Y < S) hf[Y * S + X] += 0.35; }
    }
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex(cc, true), normalMap: tex(normalFromHeight(hf, S, S, 3.5), false), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 1, metalness: 0 }));
    m.name = 'soil'; group.add(m);
    // chunky bark / mulch pieces and perlite lumps sitting on the surface
    const bits = [];
    seed = 1234;
    for (let k = 0; k < 26; k++) {
      const a = rr(0, Math.PI * 2), r = rr(0.05, RS - 0.012), x = Math.sin(a) * r, z = Math.cos(a) * r;
      const isPerl = k % 3 === 0;
      let gg;
      if (isPerl) { gg = new THREE.IcosahedronGeometry(rr(0.0018, 0.0032), 0); }
      else { gg = new THREE.BoxGeometry(rr(0.008, 0.018), rr(0.0018, 0.0035), rr(0.005, 0.010)); }
      gg = gg.toNonIndexed();
      gg.rotateX(rr(-0.3, 0.3)).rotateZ(rr(-0.3, 0.3)).rotateY(rr(0, 3.1)).translate(x, soilH(x, z) + 0.0008, z);
      const cb = isPerl ? hex('#DAD6CC') : hex(['#5A3E26', '#6B4A2C', '#4A3220', '#7A5634'][k % 4]);
      colorize(gg, (px, py, pz, c) => { c.copy(cb).multiplyScalar(0.85 + 0.3 * rnd()); });
      gg.deleteAttribute('uv');
      bits.push(gg);
    }
    const bm = new THREE.Mesh(mergeGeometries(bits), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
    bm.name = 'mulch'; group.add(bm);
  }

  // ------------------------------------------------------------ plant: stems (rachises) + rhizomes
  seed = 7311;
  const UP = V(0, 1, 0);
  const LEAN = V(-0.45, 0, 0.9).normalize(); // whole plant leans to the room / left
  const leafNrm = (() => {
    const W = 128, Hh = 256, h = new Float32Array(W * Hh), n = makeNoise(32, 303), n2 = makeNoise(64, 304);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const dx = (x / W - 0.5), vy = y / Hh;
      const mid = -Math.exp(-(dx * dx) / 0.0006) * 0.5 * smooth(1.0, 0.8, vy);
      const vein = Math.sin(vy * 40 - Math.abs(dx) * 36) * 0.005 * smooth(0.03, 0.12, Math.abs(dx));
      h[y * W + x] = mid + vein + n(x / 12, y / 12) * 0.025 + n2(x / 3, y / 3) * 0.004;
    }
    return tex(normalFromHeight(h, W, Hh, 1.6), false);
  })();

  // azimuth: 0 = +z (front/room), +90 = +x (right), -90 = -x (left / TV side), 180 = back (wall)
  // [az, tilt at base (deg from vertical), extra bend towards tip (deg), length, pairs, tone 0 mature / 1 newer]
  const stemDefs = [
    [-70, 4, 6, 0.43, 10, 0],     // dominant leader
    [-150, 12, 8, 0.39, 9, 0],
    [-25, 14, 10, 0.40, 9, 0],
    [160, 20, 12, 0.35, 8, 0],
    [105, 24, 14, 0.34, 8, 0],
    [-100, 22, 14, 0.38, 9, 0],
    [-48, 30, 30, 0.42, 9, 0],    // long one arching out to the front-left over the vase
    [15, 24, 16, 0.33, 8, 1],
    [62, 30, 18, 0.30, 7, 1],
    [-175, 18, 12, 0.36, 8, 0],
    [-5, 8, 6, 0.39, 9, 0],
    [135, 30, 18, 0.30, 7, 0],
    [40, 12, 8, 0.37, 8, 1],
    [-125, 30, 20, 0.32, 7, 0],
    [80, 14, 10, 0.38, 8, 0],
  ];
  const stems = [];
  for (let si = 0; si < stemDefs.length; si++) {
    const [azD, tiltD, bendD, len, pairs, tone] = stemDefs[si];
    const az = THREE.MathUtils.degToRad(azD + rr(-6, 6));
    const out = V(Math.sin(az), 0, Math.cos(az));
    const side = V(out.z, 0, -out.x);
    const r0 = si === 0 ? 0.006 : rr(0.014, 0.038) * (0.7 + tiltD / 50);
    const az0 = az + rr(-0.4, 0.4);
    const p = V(Math.sin(az0) * r0, YSOIL - 0.006, Math.cos(az0) * r0);
    const N = 20, ds = len / N, pts = [p.clone()];
    const wob = rr(-0.06, 0.06), ph = rr(0, 6);
    for (let k = 1; k <= N; k++) {
      const t = k / N;
      const th = THREE.MathUtils.degToRad(tiltD + bendD * Math.pow(t, 1.8));
      const d = UP.clone().multiplyScalar(Math.cos(th)).addScaledVector(out, Math.sin(th)).addScaledVector(LEAN, 0.07 * t);
      d.addScaledVector(side, wob * Math.sin(t * 3 + ph)).normalize();
      p.addScaledVector(d, ds); pts.push(p.clone());
    }
    stems.push({ curve: new THREE.CatmullRomCurve3(pts), len, pairs, tone, out, tiltD, si });
  }

  // tapered rachis with a swollen, bulbous base (~19 mm at the soil, ~7 mm at 30 %, ~3 mm at the tip)
  const stemRad = (s, t) => {
    const k = 0.85 + 0.3 * (s.len / 0.43);
    const l = t * s.len;
    return k * (0.0015 + 0.0033 * Math.pow(1 - t, 1.3) + 0.0048 * Math.exp(-Math.pow(l / 0.038, 2)));
  };
  const stemGeos = [];
  for (const s of stems) {
    const NSeg = 16, NRad = 7;
    const fr = s.curve.computeFrenetFrames(NSeg, false);
    const pos = [], nor = [], uv = [], col = [], idx = [];
    const baseCol = hex('#7A8A4C'), midCol = s.tone ? hex('#4C7630') : hex('#42662A'), dark = hex('#24381A');
    const nz = makeNoise(32, (rnd() * 1000) | 0);
    for (let i = 0; i <= NSeg; i++) {
      const t = i / NSeg, c = s.curve.getPointAt(t), r = stemRad(s, t), Nn = fr.normals[i], B = fr.binormals[i];
      for (let j = 0; j <= NRad; j++) {
        const a = (j / NRad) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const n = Nn.clone().multiplyScalar(ca).addScaledVector(B, sa);
        pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); nor.push(n.x, n.y, n.z); uv.push(j / NRad, t);
        const cc = baseCol.clone().lerp(midCol, smooth(0.0, 0.22, t));
        const mott = nz(j * 2.3, t * 70) * smooth(0.7, 0.05, t);       // dark mottled flecks on the lower stem
        cc.lerp(dark, Math.max(0, mott - 0.45) * 1.6);
        if (t < 0.025) cc.lerp(hex('#5E4E34'), 0.5);  // soil-stained foot
        col.push(cc.r, cc.g, cc.b);
      }
    }
    for (let i = 0; i < NSeg; i++) for (let j = 0; j < NRad; j++) {
      const a = i * (NRad + 1) + j, b = a + 1, c = a + NRad + 1, d = c + 1;
      idx.push(a, c, d, a, d, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const p0 = V(pos[0], pos[1], pos[2]), p1 = V(pos[3], pos[4], pos[5]), p2 = V(pos[(NRad + 2) * 3], pos[(NRad + 2) * 3 + 1], pos[(NRad + 2) * 3 + 2]);
    const fn = p2.clone().sub(p0).cross(p1.clone().sub(p0));
    if (fn.dot(V(nor[0], nor[1], nor[2])) < 0) for (let k = 0; k < idx.length; k += 3) { const tmp = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = tmp; }
    g.setIndex(idx);
    stemGeos.push(g);
  }
  // swollen rhizome tops breaking the soil
  for (let k = 0; k < 4; k++) {
    const a = rr(0, Math.PI * 2), r = rr(0.02, 0.05);
    const g = new THREE.SphereGeometry(1, 12, 7);
    g.scale(rr(0.016, 0.026), rr(0.008, 0.013), rr(0.013, 0.02)).rotateY(rr(0, 3)).translate(Math.sin(a) * r, YSOIL + 0.003, Math.cos(a) * r);
    colorize(g, (x, y, z, c) => { c.copy(hex('#5F6634')).lerp(hex('#3E3024'), smooth(YSOIL + 0.011, YSOIL + 0.003, y)); });
    stemGeos.push(g);
  }
  const stemMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, clearcoat: 0.55, clearcoatRoughness: 0.18 });
  { const m = new THREE.Mesh(mergeGeometries(stemGeos), stemMat); m.name = 'stems'; group.add(m); }

  // ------------------------------------------------------------ leaflets (thick, folded, ovate; lens-shaped solid)
  const US = [0, 0.05, 0.18, 0.36, 0.56, 0.76, 0.9, 1];
  const VT = [-1, -0.5, 0, 0.5, 1], VB = [-1, 0, 1];
  const outline = (u) => {             // half-width: rounded short base, widest ~40 %, acute pointed tip
    const um = 0.40;
    if (u <= um) { const q = (um - u) / (um + 0.05); return Math.sqrt(Math.max(0, 1 - q * q)); }
    const t = (u - um) / (1 - um); return Math.pow(Math.cos(Math.PI * 0.5 * t), 0.85);
  };
  const matureCols = ['#335F1E', '#376521', '#3B6B23', '#3F7126', '#447828', '#396822'].map(hex);
  const youngCols = ['#3E7A24', '#437F27', '#48852B'].map(hex);
  const tan = hex('#A89040'), brown = hex('#6E522A'), underTint = hex('#5C8442');
  const leafTop = [], leafBot = [];
  function leaflet(L, Wd, base, M, tipBrown, fold, roll, bend, twist) {
    const top = [], bot = [], uvT = [], uvB = [], cT = [], cB = [];
    const surf = (u, v) => {
      const w = Wd * 0.5 * (u === 0 ? 0.05 : outline(u));
      const x = u * L, z = v * w;
      const av = Math.abs(v);
      let y = fold * av * w - roll * Math.pow(Math.max(0, av - 0.5) * 2, 2) * w;   // V-fold along the midrib, margins rolling down
      y += L * (0.07 * u - bend * u * u - 0.05 * Math.pow(u, 4)) + twist * z * u;   // lengthwise bow + down-curled tip
      const th = 0.0008 * (1 - v * v) * Math.min(1, u * 8, (1 - u) * 5);
      return [x, y, z, th];
    };
    for (const u of US) {
      for (const v of VT) {
        const [x, y, z] = surf(u, v); top.push(x, y, z); uvT.push(v * 0.5 + 0.5, u);
        const c = base.clone().multiplyScalar(0.96 + 0.06 * Math.sin(Math.PI * u));
        if (tipBrown && u > 0.75) c.lerp(u > 0.97 ? brown : tan, smooth(0.75, 1.0, u) * 0.85);
        cT.push(c.r, c.g, c.b);
      }
      for (const v of VB) {
        const [x, y, z, th] = surf(u, v); bot.push(x, y - th, z); uvB.push(v * 0.5 + 0.5, u);
        const c = base.clone().lerp(underTint, 0.3); cB.push(c.r, c.g, c.b);
      }
    }
    const grid = (nv, flip) => { const ix = []; for (let i = 0; i < US.length - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j, b = a + 1, c = a + nv, d = c + 1; if (flip) ix.push(a, d, b, a, c, d); else ix.push(a, b, d, a, d, c); } return ix; };
    const mk = (p, uvs, cl, ix) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
    };
    let gt = mk(top, uvT, cT, grid(5, false));
    if (gt.attributes.normal.getY(5 * 3 + 2) < 0) gt = mk(top, uvT, cT, grid(5, true));
    let gb = mk(bot, uvB, cB, grid(3, true));
    if (gb.attributes.normal.getY(3 * 3 + 1) > 0) gb = mk(bot, uvB, cB, grid(3, false));
    gt.applyMatrix4(M); gb.applyMatrix4(M);
    leafTop.push(gt); leafBot.push(gb);
  }

  let leafCount = 0;
  const faceBias = V(-0.3, 0, 0.8).normalize(); // fronds turn their faces towards the room and the light
  for (const s of stems) {
    const { curve, pairs, tone, len } = s;
    const t0 = rr(0.34, 0.40);
    const palette = tone ? youngCols : matureCols;
    const stemTint = palette[(rnd() * palette.length) | 0];
    s.roll = THREE.MathUtils.degToRad(rr(-25, 25));
    const pairRoll = []; for (let k = 0; k <= pairs; k++) pairRoll.push(THREE.MathUtils.degToRad(rr(-14, 14)) + (k / pairs) * THREE.MathUtils.degToRad(rr(-20, 20)));
    for (let k = 0; k <= pairs; k++) {
      const isTip = k === pairs;
      const sides = isTip ? [0] : [1, -1];
      const rel = k / pairs;
      const tPair = isTip ? 0.985 : t0 + (0.94 - t0) * Math.pow(rel, 0.95);
      for (const side of sides) {
        if (!isTip && !tone && rel < 0.3 && rnd() < 0.07) continue; // missing lower leaflets on older stems
        const t = Math.min(0.99, tPair + (side < 0 ? rr(0, 0.02) : 0));
        const P = curve.getPointAt(t), T = curve.getTangentAt(t).normalize();
        const perpUp = UP.clone().addScaledVector(T, -T.y);
        const a = Math.min(1, perpUp.length() * 1.6);
        let F = faceBias.clone().addScaledVector(s.out, 0.7).normalize().multiplyScalar(1 - a).addScaledVector(perpUp.normalize(), a);
        F.addScaledVector(T, -F.dot(T)).normalize();
        F.applyAxisAngle(T, s.roll + pairRoll[k]).normalize();
        const S = T.clone().cross(F).normalize();
        const sizeK = isTip ? 0.82 : (0.72 + 0.32 * Math.sin(Math.PI * Math.min(1, 0.12 + rel * 0.88))) * rr(0.9, 1.08);
        const L = 0.088 * sizeK * (0.88 + 0.12 * len / 0.43), Wd = L * rr(0.55, 0.64);
        const ang = isTip ? THREE.MathUtils.degToRad(rr(-6, 6)) : THREE.MathUtils.degToRad(rr(32, 50));
        const dir = T.clone().multiplyScalar(Math.cos(ang)).addScaledVector(S, side * Math.sin(ang));
        dir.addScaledVector(F, rr(0.12, 0.35)).normalize();                 // lifted up out of the frond plane (herringbone V)
        dir.applyAxisAngle(F, THREE.MathUtils.degToRad(rr(-10, 10))).normalize();
        const Nn = F.clone().addScaledVector(dir, -F.dot(dir)).normalize();
        Nn.applyAxisAngle(dir, THREE.MathUtils.degToRad(side * rr(6, 20) + rr(-12, 12)));
        const Z = dir.clone().cross(Nn).normalize();
        const M = new THREE.Matrix4().makeBasis(dir, Nn, Z);
        M.setPosition(P.clone().addScaledVector(dir, stemRad(s, t) * 0.5));
        const col = stemTint.clone().lerp(palette[(rnd() * palette.length) | 0], 0.5).multiplyScalar(rr(0.95, 1.05));
        if (tone && rel > 0.6) col.lerp(hex('#56922F'), 0.35 * (rel - 0.6) / 0.4);
        const tipB = leafCount === 23 || leafCount === 131 || leafCount === 207;
        leaflet(L, Wd, col, M, tipB, rr(0.2, 0.34), rr(0.12, 0.22), rr(0.06, 0.16), rr(-0.08, 0.08));
        leafCount++;
      }
    }
  }
  // subtle leaf albedo detail: faint midrib line, lateral veins, waxy mottle
  const leafAlb = (() => {
    const W = 128, Hh = 256, c = canvas(W, Hh), ctx = c.getContext('2d'), img = ctx.createImageData(W, Hh);
    const n = makeNoise(32, 501), n2 = makeNoise(64, 502);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const dx = x / W - 0.5, vy = y / Hh;
      const mid = Math.exp(-(dx * dx) / 0.0003) * 0.07 * smooth(1.0, 0.7, vy);
      const vein = Math.max(0, Math.sin(vy * 40 - Math.abs(dx) * 36) - 0.93) * 0.2 * smooth(0.03, 0.15, Math.abs(dx));
      const k = 0.95 + mid + vein + (fbm(n, x / 14, y / 14, 3) - 0.5) * 0.08 + (n2(x / 2, y / 2) - 0.5) * 0.025;
      const i = (y * W + x) * 4; img.data[i] = Math.min(255, 255 * k); img.data[i + 1] = Math.min(255, 255 * k); img.data[i + 2] = Math.min(255, 255 * k * 0.97); img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return tex(c, true);
  })();
  // gloss variation: waxy patches and slightly duller zones
  const leafRough = (() => {
    const W = 128, Hh = 256, c = canvas(W, Hh), ctx = c.getContext('2d'), img = ctx.createImageData(W, Hh), n = makeNoise(16, 601);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const k = 0.55 + (fbm(n, x / 20, y / 20, 3) - 0.5) * 0.7;
      const i = (y * W + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, k * 255)); img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return tex(c, false);
  })();
  const topMat = new THREE.MeshPhysicalMaterial({
    map: leafAlb, vertexColors: true, roughness: 0.42, roughnessMap: leafRough, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.07,
    specularIntensity: 0.6, normalMap: leafNrm, normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const botMat = new THREE.MeshPhysicalMaterial({ map: leafAlb, vertexColors: true, emissive: 0x0b1a06, emissiveIntensity: 1.0, roughness: 0.45, clearcoat: 0.25, clearcoatRoughness: 0.35, normalMap: leafNrm, normalScale: new THREE.Vector2(0.2, 0.2) });
  { const m = new THREE.Mesh(mergeGeometries(leafTop), topMat); m.name = 'leaflets_top'; group.add(m); }
  { const m = new THREE.Mesh(mergeGeometries(leafBot), botMat); m.name = 'leaflets_under'; group.add(m); }
  group.userData.leaflets = leafCount;
  return group;
}
