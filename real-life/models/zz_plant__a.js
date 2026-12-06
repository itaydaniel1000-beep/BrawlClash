// ZZ plant (Zamioculcas zamiifolia) in a big ribbed off-white glazed pot with a
// separate saucer. Pot: tapered fluted shell (68 soft half-round ribs, plain lip and
// base band), satin ivory glaze with orange-peel, dust and grime; dark inner wall with
// a soil-tide ring; lumpy potting mix with perlite and bark. Plant: 14 compound leaves
// (swollen-based rachises, 6-9 pairs of thick glossy leaflets each), two-tone mature /
// new-growth colour, leaning towards the front-left (the room). Units metres, front +z.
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
  const Y0 = 0.0058;           // body bottom (sits on the saucer floor)
  const H = 0.2627;            // body height
  const RB = 0.1290, RT = 0.1385;   // ~7% taper: almost cylindrical
  const A = 0.0024;            // rib relief
  const rAt = (y) => RB + (y - Y0) * (RT - RB) / H;
  const YTOP = Y0 + H;         // 0.2685
  const WALL = 0.0072;
  const YSOIL = 0.238;
  const NRIB = 68, SEG = 3, NS = NRIB * SEG;

  // ------------------------------------------------------------ pot textures
  const potMap = canvas(1024, 512), potRough = canvas(1024, 512);
  {
    const n1 = makeNoise(32, 11), n2 = makeNoise(64, 12), n3 = makeNoise(128, 13);
    const ctx = potMap.getContext('2d'), img = ctx.createImageData(1024, 512);
    const rctx = potRough.getContext('2d'), rim = rctx.createImageData(1024, 512);
    const base = [240, 231, 214];
    for (let y = 0; y < 512; y++) for (let x = 0; x < 1024; x++) {
      const v = 1 - y / 511; // 0 at body bottom, 1 at rim top
      const u = x / 1024;
      const m = fbm(n1, u * 16, v * 6, 4) - 0.5;            // broad glaze mottle
      const f = n3(u * 128, v * 64) - 0.5;                   // fine grain
      const dustTop = smooth(0.955, 1.0, v) * Math.pow(n2(u * 64, v * 40), 3) * 1.2;
      const grime = smooth(0.18, 0.0, v) * (0.5 + n2(u * 32, v * 8)) * 0.6;
      const streak = Math.max(0, n2(u * 220, 3.5) - 0.78) * smooth(0.9, 0.5, v) * 0.6; // faint vertical drip streaks
      let k = 1 + m * 0.035 + f * 0.012 - grime * 0.07 - streak * 0.08;
      let r = base[0] * k, g = base[1] * k, b = base[2] * k * (1 - grime * 0.02);
      r = r * (1 - dustTop) + 205 * dustTop; g = g * (1 - dustTop) + 198 * dustTop; b = b * (1 - dustTop) + 186 * dustTop;
      // occasional glaze pinhole
      if (n3(u * 900, v * 450) > 0.985) { r *= 0.86; g *= 0.85; b *= 0.83; }
      const i = (y * 1024 + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
      const ro = 0.40 + m * 0.08 + dustTop * 0.35 + grime * 0.1 + streak * 0.1;
      rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = Math.min(255, ro * 255); rim.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); rctx.putImageData(rim, 0, 0);
  }
  // orange peel glaze normal
  const peel = (() => {
    const W = 256, n = makeNoise(64, 31), n2 = makeNoise(16, 32), h = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) h[y * W + x] = n(x / 4, y / 4) * 0.7 + n2(x / 16, y / 16) * 0.3;
    return normalFromHeight(h, W, W, 1.4);
  })();
  const peelTex = tex(peel, false, 10, 4);

  const potMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, vertexColors: true, map: tex(potMap, true), roughnessMap: tex(potRough, false),
    roughness: 1.0, metalness: 0, normalMap: peelTex, normalScale: new THREE.Vector2(0.12, 0.12),
    clearcoat: 0.22, clearcoatRoughness: 0.32,
  });

  // ------------------------------------------------------------ fluted outer shell
  {
    // [y, radial offset, rib envelope]
    const rows = [
      [Y0, -0.0060, 0], [Y0 + 0.0009, -0.0037, 0], [Y0 + 0.0028, -0.0016, 0], [Y0 + 0.0060, -0.0004, 0], // rounded foot, rolling in
      [Y0 + 0.0110, 0, 0], [Y0 + 0.0175, 0, 0.45], [Y0 + 0.0215, 0, 1],
      [0.2550, 0, 1], [0.2585, 0, 0.45], [0.2605, 0.0002, 0], // ribs fade just under the lip
      [0.2622, 0.0010, 0], [0.2655, 0.0011, 0], [0.2673, 0.0003, 0], [0.2681, -0.0011, 0], [YTOP, -0.0030, 0], // thin rolled lip
    ];
    const pos = [], uv = [], col = [], idx = [];
    // slight irregularity of rib pitch
    const warp = (t) => t + 0.0012 * Math.sin(t * 3 + 0.7) + 0.0008 * Math.sin(t * 7 + 2.1);
    for (let i = 0; i < rows.length; i++) {
      const [y, off, e] = rows[i];
      for (let j = 0; j <= NS; j++) {
        const t = (j / NS) * Math.PI * 2;
        const f = (j % SEG) / SEG; // position within a rib, 0 at groove
        const prof = Math.pow(Math.sin(Math.PI * f), 0.6); // soft half-round crest, narrow rounded groove
        const groove = 1 - prof;
        const relief = A * (1 + 0.08 * Math.sin(j * 0.37)); // tiny relief variation
        const R = rAt(y) + A + off - e * relief * groove;
        const tt = warp(t);
        pos.push(R * Math.sin(tt), y, R * Math.cos(tt));
        uv.push(j / NS, (y - Y0) / H);
        const ao = 1 - e * groove * 0.13;
        col.push(ao, ao, ao * 0.995);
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
    // check winding so normals face outwards
    const pa = V(pos[0], pos[1], pos[2]), pb = V(pos[3], pos[4], pos[5]), pd = V(pos[(W + 1) * 3], pos[(W + 1) * 3 + 1], pos[(W + 1) * 3 + 2]);
    const nrm = pb.clone().sub(pa).cross(pd.clone().sub(pa));
    if (nrm.dot(V(pa.x, 0, pa.z)) < 0) for (let k = 0; k < idx.length; k += 3) { const tmp = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = tmp; }
    g.setIndex(idx);
    g.computeVertexNormals();
    // seam normals: average first/last column
    const n = g.attributes.normal;
    for (let i = 0; i < rows.length; i++) {
      const a = i * W, b = i * W + NS;
      const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z);
      n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
    }
    const m = new THREE.Mesh(g, potMat); m.name = 'pot_body'; group.add(m);
  }

  // ------------------------------------------------------------ inner wall + rim top
  {
    const rT = rAt(YTOP) + A;
    const pts = [
      [rT - 0.0030, YTOP], [rT - 0.0048, YTOP + 0.0001], [rT - 0.0062, YTOP - 0.0006], [rT - WALL, YTOP - 0.0022],
      [rAt(0.262) + A - WALL - 0.0002, 0.262], [rAt(0.252) + A - WALL - 0.0004, 0.252], [rAt(0.246) + A - WALL - 0.0005, 0.246],
      [rAt(0.241) + A - WALL - 0.0006, 0.241], [rAt(YSOIL) + A - WALL - 0.0006, YSOIL], [rAt(0.22) + A - WALL - 0.0008, 0.22],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(pts, 80);
    const nz = makeNoise(32, 77);
    colorize(g, (x, y, z, c) => {
      const a = Math.atan2(x, z);
      const top = y > YTOP - 0.0015;
      let base = hex('#ECE3D1');
      if (!top) {
        // inner wall gets darker deeper down (shadowed interior is handled by lighting; albedo stays glaze-ish but slightly grimy)
        const d = smooth(0.266, 0.238, y);
        base.lerp(hex('#D2C8B5'), d * 0.6);
        const ring = smooth(0.2495, 0.2425, y) * (0.55 + 0.45 * nz(a * 6, 1.3));
        base.lerp(hex('#8A7A62'), ring * 0.55);
      } else {
        const dust = Math.pow(nz(a * 20, 4.1), 2) * 0.35;
        base.lerp(hex('#C9C2B4'), dust);
      }
      c.copy(base);
    });
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.48, clearcoat: 0.15, clearcoatRoughness: 0.4, normalMap: peelTex, normalScale: new THREE.Vector2(0.08, 0.08) }));
    m.name = 'pot_inner'; group.add(m);
  }

  // ------------------------------------------------------------ saucer
  {
    // shallow tray: flat floor, short near-vertical wall, rounded lip
    const pts = [
      [0.001, 0.0], [0.1420, 0.0], [0.1458, 0.0010], [0.1474, 0.0040], [0.1480, 0.0090], [0.1481, 0.0215],
      [0.1477, 0.0250], [0.1466, 0.0270], [0.1450, 0.0277], [0.1434, 0.0270], [0.1426, 0.0250],
      [0.1423, 0.0110], [0.1416, 0.0072], [0.1398, 0.0058], [0.1370, 0.0055], [0.001, 0.0055],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(pts, 80);
    const nz = makeNoise(64, 91);
    colorize(g, (x, y, z, c) => {
      const a = Math.atan2(x, z), r = Math.hypot(x, z);
      c.copy(hex('#F1EADB'));
      if (y > 0.025 && r > 0.144) c.lerp(hex('#CFC8B9'), Math.pow(nz(a * 30, 2.2), 2.5) * 0.6); // dust on rim
      if (y < 0.007 && r < 0.141 && r > 0.115) c.lerp(hex('#D3CCBC'), 0.35 + 0.35 * nz(a * 12, 7.7)); // limescale / water mark on floor
      if (y < 0.012 && r > 0.137 && r < 0.1425) c.lerp(hex('#B8AE9B'), 0.35); // grime collects in the corner
      if (y < 0.0015) c.lerp(hex('#9E978A'), 0.4); // underside
    });
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.22, normalMap: peelTex, normalScale: new THREE.Vector2(0.06, 0.06) }));
    m.name = 'saucer'; group.add(m);
  }

  // ------------------------------------------------------------ contact shadow on the worktop
  {
    const c = canvas(256, 256), ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.72, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.78, 'rgba(0,0,0,0.32)');
    gr.addColorStop(0.88, 'rgba(0,0,0,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    const m = noShadow(new THREE.Mesh(new THREE.CircleGeometry(0.180, 48).rotateX(-Math.PI / 2).translate(0, 0.0006, 0),
      new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })));
    m.material.alphaMap = null; m.material.map = t; m.material.color.set(0xffffff);
    m.material.blending = THREE.CustomBlending; m.material.blendSrc = THREE.ZeroFactor; m.material.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.renderOrder = 1; m.name = 'contact_shadow'; group.add(m);
  }

  // ------------------------------------------------------------ soil
  const RS = rAt(YSOIL) + A - WALL + 0.0006;
  const soilH = (() => {
    const n1 = makeNoise(32, 101), n2 = makeNoise(64, 102);
    return (x, z) => {
      const r = Math.hypot(x, z) / RS;
      const mound = 0.011 * Math.pow(Math.max(0, 1 - r * r), 1.6);
      const edge = 0.002 * smooth(0.85, 1.0, r);
      const lump = (fbm(n1, x * 60 + 5, z * 60 + 5, 3) - 0.5) * 0.006 + (n2(x * 300, z * 300) - 0.5) * 0.0015;
      return YSOIL + mound + edge + lump;
    };
  })();
  {
    const NR = 12, NA = 72, pos = [], uv = [], idx = [];
    pos.push(0, soilH(0, 0), 0); uv.push(0.5, 0.5);
    for (let i = 1; i <= NR; i++) {
      const r = RS * Math.pow(i / NR, 0.8);
      for (let j = 0; j < NA; j++) {
        const a = (j / NA) * Math.PI * 2, x = r * Math.sin(a), z = r * Math.cos(a);
        pos.push(x, i === NR ? YSOIL + 0.0025 : soilH(x, z), z); uv.push(0.5 + x / (2 * RS), 0.5 + z / (2 * RS));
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
    // soil texture: dark mix, perlite, bark chips
    const S = 512, cc = canvas(S, S), ctx = cc.getContext('2d'), img = ctx.createImageData(S, S), hf = new Float32Array(S * S);
    const n1 = makeNoise(64, 201), n2 = makeNoise(128, 202);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const a = fbm(n1, x / 10, y / 10, 4), b = n2(x / 2.2, y / 2.2);
      const k = 0.75 + a * 0.4 + (b - 0.5) * 0.3;
      const i = (y * S + x) * 4;
      img.data[i] = 44 * k; img.data[i + 1] = 32 * k; img.data[i + 2] = 23 * k; img.data[i + 3] = 255;
      hf[y * S + x] = a * 0.6 + b * 0.4;
    }
    ctx.putImageData(img, 0, 0);
    seed = 999;
    for (let k = 0; k < 70; k++) { // bark chips
      const x = rr(0, S), y = rr(0, S), w = rr(3, 9), h = rr(2, 5), an = rr(0, Math.PI);
      ctx.save(); ctx.translate(x, y); ctx.rotate(an); ctx.fillStyle = `rgb(${rr(70, 105) | 0},${rr(42, 60) | 0},${rr(25, 35) | 0})`;
      ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore();
      for (let yy = -3; yy <= 3; yy++) for (let xx = -4; xx <= 4; xx++) { const X = ((x + xx) | 0 + S) % S, Y = ((y + yy) | 0 + S) % S; if (X >= 0 && Y >= 0) hf[Y * S + X] += 0.15; }
    }
    for (let k = 0; k < 30; k++) { // perlite specks (2-4 mm, texture ~0.52 mm/px)
      const x = rr(0, S), y = rr(0, S), r = rr(1.0, 2.2), l = rr(150, 190) | 0;
      ctx.fillStyle = `rgb(${l},${l - 4},${l - 12})`; ctx.beginPath();
      ctx.ellipse(x, y, r, r * rr(0.6, 1), rr(0, 3), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(80,70,60,0.35)'; ctx.beginPath(); ctx.arc(x + r * 0.3, y + r * 0.3, r * 0.45, 0, Math.PI * 2); ctx.fill();
      for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) { if (xx * xx + yy * yy > r * r) continue; const X = (x + xx) | 0, Y = (y + yy) | 0; if (X >= 0 && Y >= 0 && X < S && Y < S) hf[Y * S + X] += 0.35; }
    }
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex(cc, true), normalMap: tex(normalFromHeight(hf, S, S, 3.5), false), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 1, metalness: 0 }));
    m.name = 'soil'; group.add(m);
  }

  // ------------------------------------------------------------ plant: stems + rhizomes
  seed = 2027;
  const leafNrm = (() => {
    // faint soft midrib groove + very faint lateral veins; u = across (x), v = along (y)
    const W = 128, Hh = 256, h = new Float32Array(W * Hh), n = makeNoise(32, 303);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const dx = (x / W - 0.5);
      const mid = -Math.exp(-(dx * dx) / 0.0012) * 0.6;
      const vein = Math.sin((y / Hh) * 60 - Math.abs(dx) * 80) * 0.006;
      h[y * W + x] = mid + vein + n(x / 10, y / 10) * 0.025;
    }
    return tex(normalFromHeight(h, W, Hh, 1.6), false);
  })();

  const stemGeos = [], leafTop = [], leafBot = [];
  const stems = [];
  // azimuth: 0 = +z (front), -90 = -x (left, towards the TV / over the vase).
  // [az(deg), tilt(deg), length, droop, young]
  const stemDefs = [
    [-50, 5, 0.72, 0.08, false],   // dominant leader, ~1 m overall
    [150, 8, 0.56, 0.14, false],   // second tall one, behind
    [-125, 14, 0.52, 0.20, false],
    [35, 18, 0.46, 0.30, false],
    [-15, 24, 0.42, 0.30, true],   // fresh flush, front
    [100, 28, 0.42, 0.35, false],
    [-165, 22, 0.46, 0.30, false],
    [-85, 42, 0.56, 0.62, false],  // long one arching left over the vase, tip drooping
    [15, 38, 0.36, 0.50, true],    // fresh flush, front-right low
    [65, 40, 0.36, 0.50, false],
    [-40, 32, 0.44, 0.40, false],
    [195, 30, 0.38, 0.45, false],
    [-100, 20, 0.50, 0.25, false],
    [125, 18, 0.44, 0.25, false],
    [-145, 36, 0.40, 0.45, false],
    [80, 12, 0.50, 0.15, false],
  ];
  const lean = V(-0.11, 0, 0.03); // whole-plant lean towards the left / light
  for (const [azD, tiltD, len, droopK, young] of stemDefs) {
    const az = THREE.MathUtils.degToRad(azD + rr(-6, 6)), tilt = THREE.MathUtils.degToRad(tiltD + rr(-3, 3));
    const out = V(Math.sin(az), 0, Math.cos(az));
    const r0 = rr(0.012, 0.022) + tiltD / 1100;  // outer stems emerge further from the centre
    const p = V(out.x * r0 - 0.006, YSOIL - 0.008, out.z * r0);
    const d = V(out.x * Math.sin(tilt), Math.cos(tilt), out.z * Math.sin(tilt)).add(lean.clone().multiplyScalar(0.4 + tiltD / 80)).normalize();
    const N = 16, ds = len / N, pts = [p.clone()];
    const curl = rr(-0.12, 0.12);
    for (let k = 1; k <= N; k++) {
      const t = k / N;
      d.y -= droopK * ds * (0.2 + 2.2 * t * t) * 1.6;
      d.x += curl * ds * out.z; d.z -= curl * ds * out.x;
      d.normalize(); p.addScaledVector(d, ds); pts.push(p.clone());
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const pairs = Math.max(6, Math.min(10, Math.round(len * 13 + rr(-0.6, 0.6))));
    stems.push({ curve, len, pairs, young, out, tiltD });
  }

  // stem tube: swollen bulbous base (1.6-1.9 cm), quick taper to ~8 mm, ~3 mm at the tip
  const stemRad = (t, s) => {
    const k = s ? Math.min(1.15, 0.8 + s.len * 0.45) : 1;
    const bulb = 0.0050 * Math.exp(-Math.pow(t / 0.09, 2));
    return k * (0.0015 + 0.0028 * Math.pow(1 - t, 1.5) + bulb);
  };
  for (const s of stems) {
    const NSeg = 14, NRad = 7;
    const fr = s.curve.computeFrenetFrames(NSeg, false);
    const pos = [], nor = [], uv = [], col = [], idx = [];
    const baseCol = hex('#7C8C4C'), midCol = s.young ? hex('#5E9A36') : hex('#4D7A2E'), dark = hex('#3C5524');
    const nz = makeNoise(16, (rnd() * 1000) | 0);
    for (let i = 0; i <= NSeg; i++) {
      const t = Math.pow(i / NSeg, 1.3), c = s.curve.getPointAt(t), r = stemRad(t, s);
      const fi = Math.round(t * NSeg), N = fr.normals[fi], B = fr.binormals[fi];
      for (let j = 0; j <= NRad; j++) {
        const a = (j / NRad) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const n = N.clone().multiplyScalar(ca).addScaledVector(B, sa);
        pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); nor.push(n.x, n.y, n.z); uv.push(j / NRad, t);
        const cc = baseCol.clone().lerp(midCol, smooth(0.02, 0.4, t));
        const mott = nz(j * 1.3, t * 36) * smooth(0.55, 0.05, t);
        cc.lerp(dark, Math.max(0, mott - 0.5) * 1.3);
        if (t < 0.02) cc.lerp(hex('#6A5A36'), 0.5); // soil-stained foot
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
  // swollen rhizome tops just breaking the soil around the clump
  for (let k = 0; k < 5; k++) {
    const a = rr(0, Math.PI * 2), r = rr(0.02, 0.05);
    const g = new THREE.SphereGeometry(1, 10, 6);
    g.scale(rr(0.014, 0.02), rr(0.008, 0.012), rr(0.012, 0.018)).rotateY(rr(0, 3)).translate(Math.sin(a) * r - 0.006, YSOIL + 0.003, Math.cos(a) * r);
    colorize(g, (x, y, z, c) => { c.copy(hex('#86804C')).lerp(hex('#4E3F28'), smooth(YSOIL + 0.01, YSOIL + 0.002, y)); });
    stemGeos.push(g);
  }
  const stemMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  { const m = new THREE.Mesh(mergeGeometries(stemGeos), stemMat); m.name = 'stems'; group.add(m); }

  // ------------------------------------------------------------ leaflets
  // thick, fleshy, gently domed ovate leaflets: smooth outline (10 segments along), rounded base, short acute tip
  const US = [0, 0.035, 0.10, 0.20, 0.33, 0.48, 0.63, 0.78, 0.91, 1];
  const VS = [-1, -0.55, 0, 0.55, 1], VB = [-1, 0, 1];
  const prof = (u) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.78))), 0.62); // ovate, widest ~38%
  const matureCols = ['#367224', '#3C7A28', '#41802B', '#3A7626', '#44832D'].map(hex);
  const youngCols = ['#4E9030', '#559834', '#4B8C2F'].map(hex);
  const tan = hex('#B09A4A'), brown = hex('#7A5A2E'), underTint = hex('#7A9A5A');
  function leaflet(L, Wd, base, M, tipBrown, cup, bend) {
    const nu = US.length;
    const surf = (u, v, under) => {
      const w = Wd * prof(u) + (u === 0 ? 0.0010 : 0);
      const x = u * L, z = v * w * 0.5;
      // cup across, slight lengthwise arch (rises then curves down), domed thickness
      let y = cup * v * v * w * 0.5 + L * (0.10 * u - bend * u * u);
      const thick = 0.0008 * (1 - v * v) * Math.min(1, u * 8, (1 - u) * 5 + 0.15);
      y += under ? -thick * 0.45 : thick * 0.55;
      return [x, y, z];
    };
    const build = (vs, under) => {
      const nv = vs.length, p = [], uvs = [], cl = [], ix = [];
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const u = US[i], v = vs[j];
        p.push(...surf(u, v, under)); uvs.push(v * 0.5 + 0.5, u);
        const c = base.clone().multiplyScalar(0.94 + 0.08 * Math.sin(Math.PI * u) + (Math.abs(v) < 0.1 ? 0.03 : 0) - 0.05 * Math.abs(v) * Math.abs(v));
        if (tipBrown && u > 0.78) c.lerp(u > 0.96 ? brown : tan, smooth(0.78, 1.0, u) * 0.85);
        if (under) c.lerp(underTint, 0.22);
        cl.push(c.r, c.g, c.b);
      }
      for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) {
        const a = i * nv + j, b = a + 1, c = a + nv, d = c + 1;
        if (under) ix.push(a, d, b, a, c, d); else ix.push(a, b, d, a, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(ix); g.computeVertexNormals();
      // make sure top faces local +y, underside -y
      const ny = g.attributes.normal.getY(4 * nv + ((nv - 1) >> 1));
      if ((ny < 0) !== under) { const arr = g.index.array; for (let k = 0; k < arr.length; k += 3) { const t = arr[k + 1]; arr[k + 1] = arr[k + 2]; arr[k + 2] = t; } g.computeVertexNormals(); }
      g.applyMatrix4(M); return g;
    };
    leafTop.push(build(VS, false)); leafBot.push(build(VB, true));
  }

  let leafCount = 0;
  for (const s of stems) {
    const { curve, pairs, young } = s;
    const t0 = rr(0.36, 0.44);
    const palette = young ? youngCols : matureCols;
    const stemTint = palette[(rnd() * palette.length) | 0];
    for (let k = 0; k <= pairs; k++) {
      const isTip = k === pairs;
      const sides = isTip ? [0] : [1, -1];
      for (const side of sides) {
        if (!isTip && !young && k < 2 && rnd() < 0.18) continue; // older stems lose a few low leaflets
        let t = isTip ? 0.99 : t0 + (0.95 - t0) * Math.pow(k / pairs, 0.92) + (side < 0 ? rr(0.0, 0.02) : 0);
        t = Math.min(0.99, t);
        const P = curve.getPointAt(t), T = curve.getTangentAt(t).normalize();
        // leaf blade plane faces outward-up
        let F = s.out.clone().multiplyScalar(0.75).add(V(0, 0.65, 0)).addScaledVector(V(-0.4, 0, 0.5), 0.35);
        F.addScaledVector(T, -F.dot(T)).normalize();
        const S = T.clone().cross(F).normalize();
        const rel = k / pairs;
        const sizeK = isTip ? 0.78 : (0.66 + 0.40 * Math.pow(Math.sin(Math.PI * Math.min(1, rel * 0.85 + 0.15)), 0.8)) * rr(0.88, 1.1);
        const L = Math.min(0.095, 0.080 * sizeK * (0.72 + 0.5 * s.len / 0.5)), Wd = L * rr(0.52, 0.60);
        const ang = isTip ? 0 : THREE.MathUtils.degToRad(rr(34, 52) + rel * 6);
        const dir = T.clone().multiplyScalar(Math.cos(ang)).addScaledVector(S, side * Math.sin(ang));
        dir.applyAxisAngle(F, THREE.MathUtils.degToRad(rr(-8, 8))).normalize();
        // leaflets sag slightly under their weight
        dir.y -= rr(0.05, 0.2) * (1 - Math.abs(dir.y)); dir.normalize();
        let Nn = F.clone().addScaledVector(dir, -F.dot(dir)).normalize();
        Nn.applyAxisAngle(dir, THREE.MathUtils.degToRad(side * rr(0, 24) + rr(-12, 12)));
        const Z = dir.clone().cross(Nn).normalize();
        const M = new THREE.Matrix4().makeBasis(dir, Nn, Z);
        const off = P.clone().addScaledVector(dir, stemRad(t, s) * 0.6);
        M.setPosition(off);
        const col = stemTint.clone().lerp(palette[(rnd() * palette.length) | 0], 0.35).multiplyScalar(rr(0.94, 1.06));
        if (young && rel > 0.55) col.lerp(hex('#7DBA45'), 0.25 * (rel - 0.55) / 0.45);
        const tipB = !young && (leafCount === 23 || leafCount === 131);
        leaflet(L, Wd, col, M, tipB, rr(0.10, 0.20), rr(0.16, 0.28));
        leafCount++;
      }
    }
  }
  // reflection environment for the waxy leaves: dim warm room with a few bright ceiling lamps / a window,
  // so the glossy leaflets pick up the sharp white streaks seen in the photos
  const leafEnv = (() => {
    const W = 512, Hh = 256, c = canvas(W, Hh), ctx = c.getContext('2d');
    const gr = ctx.createLinearGradient(0, 0, 0, Hh);
    gr.addColorStop(0, '#8c877c'); gr.addColorStop(0.45, '#77726a'); gr.addColorStop(0.55, '#5a554c'); gr.addColorStop(1, '#3a362f');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, Hh);
    const blob = (x, y, rx, ry, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, rx); g.addColorStop(0, `rgba(255,250,238,${a})`); g.addColorStop(0.5, `rgba(255,246,230,${a * 0.85})`); g.addColorStop(1, 'rgba(255,240,220,0)'); ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.translate(-x, -y); ctx.fillStyle = g; ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2); ctx.restore(); };
    blob(120, 40, 30, 16, 1); blob(300, 30, 34, 14, 1); blob(420, 60, 26, 14, 1); blob(30, 70, 24, 12, 0.9); blob(210, 66, 40, 10, 0.9);
    ctx.fillStyle = 'rgba(255,248,236,0.55)'; for (let x = 0; x < W; x += 64) ctx.fillRect(x + 10, 92, 34, 6); // band of bright fixtures / reflections
    ctx.fillStyle = 'rgba(235,240,245,0.85)'; ctx.fillRect(200, 80, 60, 50); // window
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const topMat = new THREE.MeshPhysicalMaterial({ envMap: leafEnv,
    vertexColors: true, roughness: 0.3, metalness: 0, clearcoat: 1.0, clearcoatRoughness: 0.04,
    specularIntensity: 1.0, envMapIntensity: 1.8,
    normalMap: leafNrm, normalScale: new THREE.Vector2(0.3, 0.3),
  });
  const botMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35, normalMap: leafNrm, normalScale: new THREE.Vector2(0.2, 0.2) });
  { const m = new THREE.Mesh(mergeGeometries(leafTop), topMat); m.name = 'leaflets_top'; group.add(m); }
  { const m = new THREE.Mesh(mergeGeometries(leafBot), botMat); m.name = 'leaflets_under'; group.add(m); }
  group.userData.leaflets = leafCount;
  return group;
}
