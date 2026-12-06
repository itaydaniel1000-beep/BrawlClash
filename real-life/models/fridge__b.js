// Tall white freestanding top-freezer fridge (approx. 0.72 W x 1.82 H x 0.73 D), aged.
// Construction: enamel-painted steel cabinet (sides same warm white as the doors),
// plastic top lid with dust film, two slab doors (freezer over fridge) lofted from
// plan sections with ~12 mm rounded vertical front edges and 3 mm rounded plastic end
// caps, deep recessed side pocket grips on the right edge (dark plastic inserts),
// dark magnetic gaskets and a crisp dark 9 mm door gap, hinges on the LEFT (dark top
// hinge cover, chrome middle pin, bottom bracket), recessed black toe grille,
// back with tan steel panel, serpentine condenser coil on wire stand-offs and an open
// compressor bay. Units: metres, front faces +z, bottom on y = 0.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'fridge';

  // ------------------------------------------------------------------ dimensions
  const W = 0.72;
  const HX = W / 2;
  const ZBK = -0.365;          // cabinet back
  const ZBF = 0.295;           // cabinet front (behind gaskets)
  const ZDB = 0.305;           // door back plane
  const DT = 0.060;            // door thickness
  const ZDF = ZDB + DT;        // door front plane (0.365)
  const DW = 0.714;            // door width (3 mm reveal per side)
  const RF = 0.012;            // door vertical front-edge radius
  const Y_BASE = 0.012;        // underside of cabinet (on levelling feet)
  const Y_BODY0 = 0.078;       // bottom of fridge door / top of toe recess
  const Y_TOP = 1.806;         // top of body sides / top of freezer door
  const Y_LID = 1.818;         // top of lid
  const Y_GAP0 = 1.1405, Y_GAP1 = 1.1495; // 9 mm horizontal gap between doors
  const FZ_STEP = 0.0016;      // freezer door stands slightly proud
  const Y_BAY = 0.255;         // top of the open compressor bay at the back

  // ------------------------------------------------------------------ helpers
  let seed = 7331;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  function valueNoise(w, h, cellX, s, cellY) {
    cellY = cellY || cellX;
    const gw = Math.ceil(w / cellX) + 2, gh = Math.ceil(h / cellY) + 2;
    const g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = rnd() * 2 - 1;
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const fy = y / cellY, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < w; x++) {
        const fx = x / cellX, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
        const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
        out[y * w + x] = (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy) * s;
      }
    }
    return out;
  }
  const softRect = (px, py, x0, y0, x1, y1, f) => {
    const dx = Math.max(x0 - px, 0, px - x1), dy = Math.max(y0 - py, 0, py - y1);
    const d = Math.sqrt(dx * dx + dy * dy);
    return d >= f ? 0 : 1 - d / f;
  };
  const canvasTex = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function heightToNormal(height, w, h, S) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d'); const nd = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const xl = height[y * w + Math.max(0, x - 1)], xr = height[y * w + Math.min(w - 1, x + 1)];
        const yu = height[Math.max(0, y - 1) * w + x], yd = height[Math.min(h - 1, y + 1) * w + x];
        let nx = (xl - xr) * S, ny = (yd - yu) * S, nz = 1;
        const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        nd.data[i * 4] = (nx * 0.5 + 0.5) * 255;
        nd.data[i * 4 + 1] = (ny * 0.5 + 0.5) * 255;
        nd.data[i * 4 + 2] = (nz * 0.5 + 0.5) * 255;
        nd.data[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(nd, 0, 0);
    return canvasTex(cv, false);
  }

  // aged warm-white enamel (sRGB)
  const ENAMEL = [229, 221, 201];

  // Door front maps: colour (yellowed cream, pale ghost rectangles, grime, scuffs, baked AO
  // near the gap), roughness, normal (orange peel + oil-canning + bow).
  // wM/hM metres; rects/smudges in door-local metres (x from left, y from bottom).
  function frontMaps(o) {
    const { wM, hM, rects, smudges, gripY0, gripY1, gapTop, gapBottom, scuffs } = o;
    const PPM = 600;
    const w = Math.round(wM * PPM), h = Math.round(hM * PPM);
    const fine = valueNoise(w, h, 1.5, 1.0);
    const fine2 = valueNoise(w, h, 3.0, 0.6);
    const low = valueNoise(w, h, 170, 1.0);
    const low2 = valueNoise(w, h, 70, 1.0, 260);
    const mid = valueNoise(w, h, 36, 1.0);
    const blot = valueNoise(w, h, 14, 1.0);
    const streak = valueNoise(w, h, 90, 1.0, 6);

    const col = document.createElement('canvas'); col.width = w; col.height = h;
    const rgh = document.createElement('canvas'); rgh.width = w; rgh.height = h;
    const cd = col.getContext('2d').createImageData(w, h);
    const rd = rgh.getContext('2d').createImageData(w, h);
    const height = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const my = (h - 1 - y) / PPM;
      for (let x = 0; x < w; x++) {
        const mx = x / PPM, i = y * w + x;
        let v = 1.0 + mid[i] * 0.010 + low[i] * 0.012 + streak[i] * 0.004;
        let r = 0.19 + mid[i] * 0.025 + fine2[i] * 0.015;
        let warm = 4 + low[i] * 3;          // >0 = more yellow
        // ghost rectangles: cleaner, whiter patches with a faint dirt outline / tape residue
        for (const q of rects) {
          const k = softRect(mx, my, q[0], q[1], q[0] + q[2], q[1] + q[3], 0.012);
          if (k > 0) {
            const inner = softRect(mx, my, q[0] + 0.003, q[1] + 0.003, q[0] + q[2] - 0.003, q[1] + q[3] - 0.003, 0.010);
            const rim = Math.max(0, k - inner);
            v += inner * q[4] * 0.55 - rim * 0.022 + inner * blot[i] * 0.008;
            r += inner * q[5] + rim * 0.08;
            warm += inner * (q[4] > 0 ? -5 : 5) + rim * 5;
            if (q[6]) { // adhesive residue at the corners / along the top edge
              const t = softRect(mx, my, q[0] - 0.004, q[1] + q[3] - 0.012, q[0] + q[2] + 0.004, q[1] + q[3] + 0.004, 0.004);
              const res = t * (0.5 + 0.5 * blot[i]);
              v -= res * 0.05; r += res * 0.25; warm += res * 8;
            }
          }
        }
        // hand-height grime near the grip edge (right side)
        const gx = Math.max(0, 1 - (wM - mx) / 0.20);
        if (gx > 0 && my > gripY0 - 0.15 && my < gripY1 + 0.15) {
          const gyk = Math.min(1, Math.min(my - (gripY0 - 0.15), gripY1 + 0.15 - my) / 0.12);
          const g = gx * gx * gyk * (0.55 + 0.45 * blot[i]);
          v -= g * 0.075; r += g * 0.16; warm += g * 10;
        }
        // fingerprint smudges
        for (const s of smudges) {
          const dx = (mx - s[0]) / s[2], dy = (my - s[1]) / s[3];
          const d2 = dx * dx + dy * dy;
          if (d2 < 1) {
            const k = (1 - d2) * (1 - d2) * (0.45 + 0.55 * Math.abs(blot[i]) + fine2[i] * 0.4);
            v -= k * s[4]; r += k * 0.2; warm += k * 4;
          }
        }
        // kick scuffs (grey streaks) near the bottom of the fridge door
        if (scuffs) {
          for (const s of scuffs) {
            const dx = (mx - s[0]) / s[2], dy = (my - s[1]) / s[3];
            const d2 = dx * dx + dy * dy;
            if (d2 < 1) { const k = (1 - d2) * (0.6 + 0.4 * fine2[i]); v -= k * s[4]; r += k * 0.1; warm -= k * 4; }
          }
          v -= Math.max(0, 1 - my / 0.10) * (0.03 + 0.02 * blot[i]);
        }
        // baked AO / dust line along edges next to the gap and the lid
        if (gapTop) v -= Math.exp(-(hM - my) / 0.012) * 0.06;
        if (gapBottom) v -= Math.exp(-my / 0.012) * 0.06;
        v -= (1 - my / hM) * 0.03 * (hM > 0.8 ? 1 : 0.6); // floor-facing lower part reads darker
        v -= Math.exp(-mx / 0.02) * 0.012 + Math.exp(-(wM - mx) / 0.02) * 0.015;
        const R = ENAMEL[0] * v + warm * 0.5, G = ENAMEL[1] * v + warm * 0.1, B = ENAMEL[2] * v - warm * 1.4;
        cd.data[i * 4] = clamp(R, 0, 255);
        cd.data[i * 4 + 1] = clamp(G, 0, 255);
        cd.data[i * 4 + 2] = clamp(B, 0, 255);
        cd.data[i * 4 + 3] = 255;
        const rv = clamp(r, 0.1, 0.8) * 255;
        rd.data[i * 4] = rd.data[i * 4 + 1] = rd.data[i * 4 + 2] = rv; rd.data[i * 4 + 3] = 255;
        // height: orange peel + oil-canning (low freq) + slight convex bow
        const bx = (mx / wM) * 2 - 1;
        height[i] = fine[i] * 0.022 + fine2[i] * 0.03 + low[i] * 7.0 + low2[i] * 3.0 + mid[i] * 0.25 - bx * bx * 9.0;
      }
    }
    col.getContext('2d').putImageData(cd, 0, 0);
    rgh.getContext('2d').putImageData(rd, 0, 0);
    return { map: canvasTex(col, true), roughnessMap: canvasTex(rgh, false), normalMap: heightToNormal(height, w, h, 1.0) };
  }

  // painted cabinet side / lid maps (BoxGeometry face UVs: v runs bottom -> top)
  function cabinetMaps(w, h, base, opt) {
    const n1 = valueNoise(w, h, 3, 1), n2 = valueNoise(w, h, 40, 1), st = valueNoise(w, h, 30, 1, 3);
    const lo = valueNoise(w, h, 120, 1), sp = valueNoise(w, h, 1.2, 1);
    const col = document.createElement('canvas'); col.width = w; col.height = h;
    const rgh = document.createElement('canvas'); rgh.width = w; rgh.height = h;
    const cd = col.getContext('2d').createImageData(w, h), rd = rgh.getContext('2d').createImageData(w, h);
    const height = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const t = 1 - y / (h - 1);
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        let v = 1 + n2[i] * 0.012 + lo[i] * 0.014 + st[i] * (opt.streak || 0.006) + n1[i] * 0.004;
        let warm = 5 + lo[i] * 3;
        let r = opt.rough + n2[i] * 0.03 + n1[i] * 0.02;
        if (opt.grimeBottom) { const g = Math.max(0, 1 - t / 0.12); v -= g * (0.05 + 0.03 * n2[i]); r += g * 0.2; warm += g * 6; }
        if (opt.yellowTop) { const g = Math.max(0, 1 - (1 - t) / 0.25); warm += g * 5; v -= g * 0.01; }
        if (opt.dust) { const d = 0.5 + 0.5 * n2[i]; v -= d * 0.05 + Math.max(0, sp[i] - 0.82) * 0.6; r += d * 0.25; warm += d * 5; }
        cd.data[i * 4] = clamp(base[0] * v + warm * 0.5, 0, 255);
        cd.data[i * 4 + 1] = clamp(base[1] * v + warm * 0.1, 0, 255);
        cd.data[i * 4 + 2] = clamp(base[2] * v - warm * 1.4, 0, 255);
        cd.data[i * 4 + 3] = 255;
        rd.data[i * 4] = rd.data[i * 4 + 1] = rd.data[i * 4 + 2] = clamp(r, 0.1, 0.95) * 255; rd.data[i * 4 + 3] = 255;
        height[i] = n1[i] * 0.03 + lo[i] * 4 + n2[i] * 0.3;
      }
    }
    col.getContext('2d').putImageData(cd, 0, 0); rgh.getContext('2d').putImageData(rd, 0, 0);
    return { map: canvasTex(col, true), roughnessMap: canvasTex(rgh, false), normalMap: heightToNormal(height, w, h, 1.0) };
  }

  function noiseTex(w, h, baseRGB, amp, cell, srgb) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    const id = ctx.createImageData(w, h);
    const n1 = valueNoise(w, h, cell, 1), n2 = valueNoise(w, h, cell * 8, 1);
    for (let i = 0; i < w * h; i++) {
      const v = 1 + n1[i] * amp + n2[i] * amp * 0.8;
      id.data[i * 4] = clamp(baseRGB[0] * v, 0, 255);
      id.data[i * 4 + 1] = clamp(baseRGB[1] * v, 0, 255);
      id.data[i * 4 + 2] = clamp(baseRGB[2] * v, 0, 255);
      id.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(id, 0, 0);
    return canvasTex(cv, srgb);
  }

  // ------------------------------------------------------------------ materials
  // door side profile / rounded edges: slightly glossier, a touch lighter plastic-coated steel
  const mDoorEdge = new THREE.MeshPhysicalMaterial({
    color: 0xe9e1cc, roughness: 0.2, clearcoat: 0.4, clearcoatRoughness: 0.15, metalness: 0,
  });
  // plastic end caps: yellowed more than the enamel
  const mCap = new THREE.MeshPhysicalMaterial({
    color: 0xe0d5bb, roughness: 0.34, clearcoat: 0.15, clearcoatRoughness: 0.35,
  });
  const cab = cabinetMaps(256, 1024, [226, 218, 199], { rough: 0.3, grimeBottom: true, yellowTop: true });
  const mBody = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: cab.map, roughness: 1.0, roughnessMap: cab.roughnessMap,
    // normalMap: cab.normalMap,
    clearcoat: 0.18, clearcoatRoughness: 0.3,
  });
  mBody.shadowSide = THREE.BackSide; // avoids shadow acne speckle on the large side panels
  const lid = cabinetMaps(256, 256, [221, 213, 195], { rough: 0.45, dust: true, streak: 0.002 });
  const mLid = new THREE.MeshStandardMaterial({ color: 0xffffff, map: lid.map, roughness: 1.0, roughnessMap: lid.roughnessMap });
  const mGasket = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.82 });
  const mMullion = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.95 });
  const mGrilleMap = noiseTex(128, 128, [46, 46, 45], 0.12, 1.5, true);
  const mGrille = new THREE.MeshStandardMaterial({ color: 0xffffff, map: mGrilleMap, roughness: 0.72 });
  const mGrilleDeep = new THREE.MeshStandardMaterial({ color: 0x070707, roughness: 0.98 });
  const mChrome = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, metalness: 1.0, roughness: 0.3 });
  const mHingeCap = new THREE.MeshPhysicalMaterial({ color: 0x3b3936, roughness: 0.45, clearcoat: 0.2, clearcoatRoughness: 0.4 });
  const mPocket = new THREE.MeshStandardMaterial({ color: 0x45413b, roughness: 0.6 });
  const mFoot = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7 });
  const backMap = noiseTex(256, 256, [140, 133, 117], 0.05, 2, true);
  const mBack = new THREE.MeshStandardMaterial({ color: 0xffffff, map: backMap, roughness: 0.62, metalness: 0.15 });
  const mCoil = new THREE.MeshStandardMaterial({ color: 0x1d1d1d, roughness: 0.5, metalness: 0.5 });
  const mCompressor = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.42, metalness: 0.3 });
  const mCopper = new THREE.MeshStandardMaterial({ color: 0xb87348, roughness: 0.38, metalness: 1.0 });
  const mTray = new THREE.MeshStandardMaterial({ color: 0xbdb8ac, roughness: 0.6 });
  const mBayInner = new THREE.MeshStandardMaterial({ color: 0x55524c, roughness: 0.7, metalness: 0.1 });
  const mGapEnd = new THREE.MeshStandardMaterial({ color: 0x1e1d1b, roughness: 0.7 });

  // ------------------------------------------------------------------ plan sections + loft
  function arcPts(pts, cx, cz, r, a0, a1, n) {
    for (let k = 0; k <= n; k++) {
      const a = a0 + (a1 - a0) * (k / n);
      pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]);
    }
  }
  // plan outline (x, z), clockwise seen from above: left side -> front -> right side -> back
  function sectionPts(zb, zf, notch, inset = 0) {
    const hw = DW / 2 - inset, b = zb + inset, f = zf - inset;
    const rf = Math.max(0.001, RF - inset), rb = Math.max(0.0008, 0.004 - inset);
    const pts = [];
    pts.push([-hw, b + rb + 0.002]);
    arcPts(pts, -hw + rf, f - rf, rf, Math.PI, Math.PI / 2, 9);
    arcPts(pts, hw - rf, f - rf, rf, Math.PI / 2, 0, 9);
    let n0 = -1, n1 = -1;
    if (notch) {
      // deep pocket grip opening in the right side face
      pts.push([hw, f - 0.0155]);
      n0 = pts.length - 1;
      pts.push([hw - 0.0016, f - 0.0178]);
      pts.push([hw - 0.0045, f - 0.0188]);
      arcPts(pts, hw - 0.025, f - 0.0248, 0.006, Math.PI / 2, Math.PI, 4);
      pts.push([hw - 0.031, f - 0.040]);
      arcPts(pts, hw - 0.023, f - 0.040, 0.008, Math.PI, Math.PI * 1.5, 4);
      pts.push([hw - 0.004, f - 0.048]);
      pts.push([hw, f - 0.0512]);
      n1 = pts.length - 1;
    }
    arcPts(pts, hw - rb, b + rb, rb, 0, -Math.PI / 2, 2);
    arcPts(pts, -hw + rb, b + rb, rb, -Math.PI / 2, -Math.PI, 2);
    pts.notch = [n0, n1];
    return pts;
  }

  function segNormals(pts) {
    const N = pts.length, sn = [];
    for (let i = 0; i < N; i++) {
      const a = pts[i], c = pts[(i + 1) % N];
      const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
      sn.push([-dz / l, dx / l]);
    }
    return sn;
  }
  const COS_SMOOTH = Math.cos(40 * Math.PI / 180);
  // vertex normal of point i when used by segment s (s = i or i-1)
  function vNormal(sn, i, s) {
    const N = sn.length, p = sn[(i - 1 + N) % N], n = sn[i];
    if (p[0] * n[0] + p[1] * n[1] > COS_SMOOTH) {
      const x = p[0] + n[0], z = p[1] + n[1], l = Math.hypot(x, z);
      return [x / l, z / l];
    }
    return sn[s];
  }
  // rings: [{pts, y, a}] (a = normal elevation angle in radians); same point count per ring.
  // returns { main, alt } (alt collects segments flagged by altSeg(i))
  function loft(rings, altSeg) {
    const P = { main: [], alt: [] }, Nn = { main: [], alt: [] };
    for (let r = 0; r < rings.length - 1; r++) {
      const A = rings[r], B = rings[r + 1];
      const snA = segNormals(A.pts), snB = segNormals(B.pts), N = A.pts.length;
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        const key = altSeg && altSeg(i) ? 'alt' : 'main';
        const nAi = vNormal(snA, i, i), nAj = vNormal(snA, j, i), nBi = vNormal(snB, i, i), nBj = vNormal(snB, j, i);
        const ca = Math.cos(A.a), sa = Math.sin(A.a), cb = Math.cos(B.a), sb = Math.sin(B.a);
        const va = [A.pts[i][0], A.y, A.pts[i][1]], vb = [A.pts[j][0], A.y, A.pts[j][1]];
        const vc = [B.pts[j][0], B.y, B.pts[j][1]], vd = [B.pts[i][0], B.y, B.pts[i][1]];
        const na = [nAi[0] * ca, sa, nAi[1] * ca], nb = [nAj[0] * ca, sa, nAj[1] * ca];
        const nc = [nBj[0] * cb, sb, nBj[1] * cb], nd = [nBi[0] * cb, sb, nBi[1] * cb];
        // CCW from outside: a, b, c / a, c, d (B above A)
        const up = B.y >= A.y;
        const tri = up ? [[va, na], [vb, nb], [vc, nc], [va, na], [vc, nc], [vd, nd]]
          : [[va, na], [vc, nc], [vb, nb], [va, na], [vd, nd], [vc, nc]];
        for (const [v, n] of tri) { P[key].push(...v); Nn[key].push(...n); }
      }
    }
    const mk = (k) => {
      if (!P[k].length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P[k], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn[k], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P[k].length / 3 * 2), 2));
      return g;
    };
    return { main: mk('main'), alt: mk('alt') };
  }
  function capGeo(pts, y, up) {
    const contour = pts.map((p) => new THREE.Vector2(p[0], p[1]));
    const tris = THREE.ShapeUtils.triangulateShape(contour, []);
    const P = [], Nn = [];
    for (const t of tris) {
      const a = pts[t[0]], b = pts[t[1]], c = pts[t[2]];
      // normal y of triangle (a,b,c) in (x,y,z) with points (x, y, z)
      const ny = (c[0] - a[0]) * (b[1] - a[1]) - (b[0] - a[0]) * (c[1] - a[1]);
      let o = [a, b, c];
      if ((ny > 0) !== up) o = [a, c, b];
      for (const p of o) { P.push(p[0], y, p[1]); Nn.push(0, up ? 1 : -1, 0); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
    return g;
  }

  const doorSkinGeos = [], capGeos = [], gasketGeos = [], gapFaceGeos = [], pocketGeos = [];
  const frontPanels = [];

  function buildDoor(o) {
    const { y0, y1, zOff, gripY0, gripY1, tilt, gapAt } = o;
    const zb = ZDB + zOff, zf = ZDF + zOff;
    const CAP = 0.016, BR = 0.003, SEAM = 0.0005;
    const out = [];
    // plastic end caps with 3 mm rounded horizontal edges
    const capRings = (yFace, dir) => {
      const rings = [];
      for (let k = 0; k <= 4; k++) {
        const phi = (k / 4) * Math.PI / 2;
        rings.push({ pts: sectionPts(zb, zf, false, SEAM + BR * (1 - Math.sin(phi))), y: yFace + dir * BR * (1 - Math.cos(phi)), a: -dir * (Math.PI / 2 - phi) });
      }
      rings.push({ pts: sectionPts(zb, zf, false, SEAM), y: yFace + dir * CAP, a: 0 });
      return rings;
    };
    const bot = capRings(y0, 1), top = capRings(y1, -1);
    out.push([loft(bot).main, 'cap'], [loft(top).main, 'cap']);
    out.push([capGeo(bot[0].pts, y0, false), gapAt === 'bottom' ? 'gap' : 'cap']);
    out.push([capGeo(top[0].pts, y1, true), gapAt === 'top' ? 'gap' : 'cap']);
    // steel skin: plain / pocket grip / plain
    const full = sectionPts(zb, zf, false), notched = sectionPts(zb, zf, true);
    const s0 = y0 + CAP, s1 = y1 - CAP;
    const ring = (p, y) => ({ pts: p, y, a: 0 });
    out.push([loft([ring(full, s0), ring(full, gripY0)]).main, 'skin']);
    out.push([loft([ring(full, gripY1), ring(full, s1)]).main, 'skin']);
    const [n0, n1] = notched.notch;
    const lg = loft([ring(notched, gripY0), ring(notched, gripY1)], (i) => i >= n0 + 1 && i < n1 - 1);
    out.push([lg.main, 'skin'], [lg.alt, 'pocket']);
    out.push([capGeo(full, gripY1, false), 'pocket'], [capGeo(full, gripY0, true), 'pocket']);

    // magnetic gasket frame on the door back
    const go = new THREE.Shape();
    const gx = DW / 2 - 0.004, gy0 = y0 + 0.004, gy1 = y1 - 0.004, gt = 0.020;
    go.moveTo(-gx, gy0); go.lineTo(gx, gy0); go.lineTo(gx, gy1); go.lineTo(-gx, gy1); go.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-gx + gt, gy0 + gt); hole.lineTo(-gx + gt, gy1 - gt); hole.lineTo(gx - gt, gy1 - gt); hole.lineTo(gx - gt, gy0 + gt); hole.closePath();
    go.holes.push(hole);
    const gg = new THREE.ExtrudeGeometry(go, { depth: zb - ZBF, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0025, bevelSegments: 2 });
    gg.translate(0, 0, ZBF + 0.001);
    const pa = gg.attributes.position;
    for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.min(zb - 0.0005, Math.max(ZBF + 0.0005, pa.getZ(i))));
    gg.computeVertexNormals();

    const piv = new THREE.Matrix4().makeTranslation(-HX, (y0 + y1) / 2, 0)
      .multiply(new THREE.Matrix4().makeRotationZ(tilt))
      .multiply(new THREE.Matrix4().makeTranslation(HX, -(y0 + y1) / 2, 0));
    for (const [g, kind] of out) {
      if (!g) continue;
      g.applyMatrix4(piv);
      ({ cap: capGeos, gap: gapFaceGeos, skin: doorSkinGeos, pocket: pocketGeos })[kind].push(g);
    }
    gg.applyMatrix4(piv); gasketGeos.push(gg);

    // textured front panel over the flat region of the skin
    const pw = DW - 2 * RF, ph = (s1 - s0);
    const maps = frontMaps({
      wM: pw, hM: ph, rects: o.rects, smudges: o.smudges, scuffs: o.scuffs,
      gripY0: gripY0 - s0, gripY1: gripY1 - s0, gapTop: gapAt === 'top', gapBottom: gapAt === 'bottom',
    });
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 1.0, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.12,
      map: maps.map, roughnessMap: maps.roughnessMap, normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      clearcoatNormalMap: maps.normalMap, clearcoatNormalScale: new THREE.Vector2(0.5, 0.5),
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const pg = new THREE.PlaneGeometry(pw, ph, 1, 1);
    pg.translate(0, (s0 + s1) / 2, zf + 0.0002);
    pg.applyMatrix4(piv);
    const pm = new THREE.Mesh(pg, mat);
    pm.name = 'door_front'; pm.receiveShadow = true;
    frontPanels.push(pm);
  }

  // freezer door (top). rect: x, y, w, h, dValue, dRough, residue
  buildDoor({
    y0: Y_GAP1, y1: Y_TOP, zOff: FZ_STEP, gripY0: Y_GAP1 + 0.035, gripY1: Y_GAP1 + 0.355, tilt: 0.0007, gapAt: 'bottom',
    rects: [
      [0.16, 0.27, 0.25, 0.12, 0.05, -0.04, 1],
      [0.45, 0.36, 0.15, 0.10, 0.045, -0.03, 0],
      [0.09, 0.45, 0.09, 0.07, 0.04, -0.03, 0],
      [0.38, 0.12, 0.11, 0.08, -0.03, 0.05, 0],
      [0.27, 0.43, 0.06, 0.06, 0.035, -0.02, 1],
    ],
    smudges: [[0.63, 0.13, 0.06, 0.08, 0.05], [0.56, 0.05, 0.07, 0.04, 0.035], [0.30, 0.09, 0.09, 0.05, 0.02], [0.66, 0.30, 0.04, 0.06, 0.03]],
  });
  // fridge door (bottom)
  buildDoor({
    y0: Y_BODY0, y1: Y_GAP0, zOff: 0, gripY0: Y_GAP0 - 0.37, gripY1: Y_GAP0 - 0.045, tilt: -0.0004, gapAt: 'top',
    rects: [
      [0.17, 0.85, 0.20, 0.14, 0.05, -0.04, 1],
      [0.40, 0.79, 0.14, 0.11, 0.045, -0.035, 0],
      [0.29, 0.64, 0.17, 0.12, 0.04, -0.03, 1],
      [0.07, 0.69, 0.11, 0.09, -0.03, 0.05, 0],
      [0.46, 0.94, 0.10, 0.08, 0.04, -0.03, 0],
      [0.11, 0.52, 0.08, 0.06, 0.035, -0.02, 0],
    ],
    smudges: [[0.63, 0.84, 0.06, 0.09, 0.05], [0.59, 0.95, 0.05, 0.06, 0.04], [0.45, 0.45, 0.08, 0.05, 0.02], [0.20, 0.30, 0.10, 0.06, 0.015], [0.66, 0.62, 0.04, 0.08, 0.03]],
    scuffs: [[0.22, 0.04, 0.05, 0.008, 0.08], [0.31, 0.06, 0.03, 0.006, 0.06], [0.48, 0.03, 0.06, 0.01, 0.07], [0.12, 0.08, 0.025, 0.005, 0.05], [0.40, 0.11, 0.02, 0.005, 0.04]],
  });

  const prep = (g) => { const y = g.index ? g.toNonIndexed() : g; y.clearGroups(); for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k); if (!y.attributes.uv) y.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(y.attributes.position.count * 2), 2)); return y; };
  const addMesh = (geos, mat, name, recompute) => {
    const g = geos.length > 1 ? mergeGeometries(geos.map(prep), false) : prep(geos[0]);
    if (recompute) g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.name = name; m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  addMesh(doorSkinGeos, mDoorEdge, 'door_skins');
  addMesh(capGeos, mCap, 'door_caps');
  addMesh(gapFaceGeos, mGapEnd, 'door_gap_faces');
  addMesh(pocketGeos, mPocket, 'grip_pockets');
  addMesh(gasketGeos, mGasket, 'gaskets');
  frontPanels.forEach((p) => group.add(p));

  // ------------------------------------------------------------------ cabinet body
  const bodyD = ZBF - ZBK, bodyZ = (ZBF + ZBK) / 2;
  {
    const gs = [];
    // core box (full depth) above the compressor bay
    const g = new RoundedBoxGeometry(W - 0.006, Y_TOP - Y_BAY, bodyD, 3, 0.004);
    g.translate(0, (Y_TOP + Y_BAY) / 2, bodyZ);
    gs.push(g);
    // lower front block (behind toe grille, in front of the bay)
    const zl0 = ZBK + 0.20, zl1 = ZBF - 0.004;
    const lb = new THREE.BoxGeometry(W - 0.006, Y_BAY - Y_BASE + 0.004, zl1 - zl0);
    lb.translate(0, (Y_BAY + Y_BASE) / 2, (zl0 + zl1) / 2);
    gs.push(lb);
    // full-height painted side panels (wrap over the bay and the toe), rounded edges
    for (const sx of [-1, 1]) {
      const sp = new THREE.BoxGeometry(0.006, Y_TOP - Y_BASE, bodyD);
      sp.translate(sx * (HX - 0.003), (Y_TOP + Y_BASE) / 2, bodyZ);
      gs.push(sp);
    }
    addMesh(gs, mBody, 'cabinet');
  }

  // top lid (plastic, flush with the sides, dust film)
  {
    const g = new RoundedBoxGeometry(W - 0.001, Y_LID - Y_TOP + 0.006, bodyD - 0.002, 3, 0.005);
    g.translate(0, (Y_LID + Y_TOP) / 2 - 0.003, bodyZ);
    addMesh([g], mLid, 'lid');
  }

  // dark mullion strip visible through the door gap
  {
    const a = new THREE.BoxGeometry(W - 0.008, 0.050, 0.006);
    a.translate(0, (Y_GAP0 + Y_GAP1) / 2, ZBF + 0.003);
    addMesh([a], mMullion, 'mullion');
  }

  // ------------------------------------------------------------------ toe grille
  {
    const zg = ZDF - 0.024;
    const fy0 = Y_BASE + 0.002, fy1 = Y_BODY0 - 0.002;
    const deep = new THREE.BoxGeometry(W - 0.01, fy1 - fy0, 0.004);
    deep.translate(0, (fy0 + fy1) / 2, zg - 0.014);
    addMesh([deep], mGrilleDeep, 'grille_back');
    const gs = [];
    const fw = W - 0.012;
    const fr = (w, h, x, y) => { const g = new RoundedBoxGeometry(w, h, 0.012, 1, 0.0015); g.translate(x, y, zg); gs.push(g); };
    fr(fw, 0.009, 0, fy1 - 0.0045);
    fr(fw, 0.007, 0, fy0 + 0.0035);
    fr(0.022, fy1 - fy0, -fw / 2 + 0.011, (fy0 + fy1) / 2);
    fr(0.022, fy1 - fy0, fw / 2 - 0.011, (fy0 + fy1) / 2);
    const nL = 6, ly0 = fy0 + 0.008, ly1 = fy1 - 0.010;
    for (let k = 0; k < nL; k++) {
      const y = ly0 + (ly1 - ly0) * ((k + 0.5) / nL);
      const g = new THREE.BoxGeometry(fw - 0.044, 0.0036, 0.010);
      g.rotateX(-0.45);
      g.translate(0, y, zg - 0.002);
      gs.push(g);
    }
    for (const rx of [-0.12, 0.12]) {
      const rib = new THREE.BoxGeometry(0.007, ly1 - ly0, 0.010); rib.translate(rx, (ly0 + ly1) / 2, zg - 0.001); gs.push(rib);
    }
    // hood returns from the grille back to the cabinet front
    for (const sx of [-1, 1]) {
      const r = new THREE.BoxGeometry(0.004, fy1 - fy0, zg - ZBF + 0.01);
      r.translate(sx * (fw / 2 - 0.002), (fy0 + fy1) / 2, (zg + ZBF) / 2 - 0.004); gs.push(r);
    }
    const lidg = new THREE.BoxGeometry(fw, 0.004, zg - ZBF + 0.01);
    lidg.translate(0, fy1 - 0.002, (zg + ZBF) / 2 - 0.004); gs.push(lidg);
    addMesh(gs, mGrille, 'toe_grille');
  }

  // ------------------------------------------------------------------ levelling feet / rollers
  {
    const gs = [];
    const foot = (x, z, r) => { const g = new THREE.CylinderGeometry(r, r * 1.1, Y_BASE + 0.002, 14); g.translate(x, (Y_BASE + 0.002) / 2, z); gs.push(g); };
    foot(-HX + 0.04, ZBF - 0.05, 0.016);
    foot(HX - 0.04, ZBF - 0.05, 0.016);
    foot(-HX + 0.05, ZBK + 0.05, 0.014);
    foot(HX - 0.05, ZBK + 0.05, 0.014);
    addMesh(gs, mFoot, 'feet');
  }

  // ------------------------------------------------------------------ hinges (left side)
  {
    // top hinge cover: rounded dark plastic, rear part hugging the lid, front part stepping
    // down over the hinge plate onto the freezer door top
    const hc = [];
    const c1 = new RoundedBoxGeometry(0.052, 0.020, 0.085, 3, 0.006);
    c1.translate(-HX + 0.030, Y_LID - 0.003, ZBF - 0.03);
    hc.push(c1);
    const c2 = new RoundedBoxGeometry(0.052, Y_LID + 0.007 - (Y_TOP + 0.001), 0.072, 3, 0.006);
    c2.translate(-HX + 0.030, (Y_LID + 0.007 + Y_TOP + 0.001) / 2, ZDF - 0.040);
    hc.push(c2);
    addMesh(hc, mHingeCap, 'top_hinge_cover');

    const ch = [];
    const yg = (Y_GAP0 + Y_GAP1) / 2;
    const plate = new THREE.BoxGeometry(0.036, 0.004, 0.055);
    plate.translate(-HX + 0.021, yg, ZBF + 0.024);
    ch.push(plate);
    const pin = new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 18);
    pin.translate(-HX + 0.012, yg, ZDB + 0.016);
    ch.push(pin);
    const bp = new THREE.BoxGeometry(0.045, 0.004, 0.07);
    bp.translate(-HX + 0.026, Y_BODY0 - 0.004, ZBF + 0.02);
    ch.push(bp);
    const bpin = new THREE.CylinderGeometry(0.005, 0.005, 0.014, 14);
    bpin.translate(-HX + 0.013, Y_BODY0 - 0.005, ZDB + 0.016);
    ch.push(bpin);
    addMesh(ch, mChrome, 'hinges');

    // small plugs on the right of the lid (holes for reversing the hinge)
    const pl = new THREE.CylinderGeometry(0.006, 0.006, 0.0015, 14);
    pl.translate(HX - 0.03, Y_LID + 0.0005, ZBF - 0.03);
    const pl2 = pl.clone(); pl2.translate(0, 0, -0.04);
    addMesh([pl, pl2], mLid, 'hinge_plugs');
  }

  // ------------------------------------------------------------------ back: condenser coil + compressor bay
  {
    const bp = new THREE.PlaneGeometry(W - 0.012, Y_TOP - Y_BAY - 0.02);
    bp.rotateY(Math.PI);
    bp.translate(0, (Y_TOP + Y_BAY) / 2, ZBK - 0.0008);
    addMesh([bp], mBack, 'back_panel');

    // serpentine condenser: horizontal tubes joined by U-bends, on vertical wire fins
    const gs = [];
    const zc = ZBK - 0.020, tr = 0.0042;
    const nT = 18, cy0 = Y_BAY + 0.10, cy1 = Y_TOP - 0.10, sp = (cy1 - cy0) / (nT - 1);
    const xL = -HX + 0.075, xR = HX - 0.075;
    for (let k = 0; k < nT; k++) {
      const y = cy0 + sp * k;
      const t = new THREE.CylinderGeometry(tr, tr, xR - xL, 8, 12, true);
      t.rotateZ(Math.PI / 2); t.translate((xL + xR) / 2, y, zc); gs.push(t);
      if (k < nT - 1) {
        const bend = new THREE.TorusGeometry(sp / 2, tr, 8, 10, Math.PI);
        const right = k % 2 === 0;
        bend.rotateZ(right ? -Math.PI / 2 : Math.PI / 2);
        bend.translate(right ? xR : xL, y + sp / 2, zc);
        gs.push(bend);
      }
    }
    // vertical wire fins on both faces of the tube run: alpha-tested planes (cheap, no slivers)
    {
      const nW = 34, tw = 512, th = 8;
      const cv = document.createElement('canvas'); cv.width = tw; cv.height = th;
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, tw, th);
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < nW; k++) { const x = (k + 0.5) / nW * tw; ctx.fillRect(Math.round(x - 1.5), 0, 3, th); }
      const tex = canvasTex(cv, true);
      const mWire = new THREE.MeshStandardMaterial({ color: 0x232323, roughness: 0.5, metalness: 0.5, alphaMap: tex, transparent: true, side: THREE.DoubleSide });
      const wg = [];
      for (const dz of [-0.0055, 0.0055]) {
        const pl = new THREE.PlaneGeometry(xR - xL - 0.01, cy1 - cy0 + 0.03);
        pl.translate((xL + xR) / 2, (cy0 + cy1) / 2, zc + dz); wg.push(pl);
      }
      const m = addMesh(wg, mWire, 'condenser_wires');
      m.castShadow = false;
    }
    // stand-off brackets to the back panel
    for (const sx of [-1, 1]) for (const yy of [cy0 + 0.05, cy1 - 0.05, (cy0 + cy1) / 2]) {
      const b = new THREE.BoxGeometry(0.014, 0.02, 0.022);
      b.translate(sx * (HX - 0.06), yy, ZBK - 0.011); gs.push(b);
    }
    // inlet / outlet tubes running down into the bay
    const down = new THREE.CylinderGeometry(tr, tr, cy0 - 0.12, 8, 6, true);
    down.translate(xL, (cy0 + 0.12) / 2, zc); gs.push(down);
    addMesh(gs, mCoil, 'condenser');

    // compressor bay: inner walls, compressor, copper pipes, drip tray
    const bi = [];
    const zFrontWall = ZBK + 0.20;
    const fw = new THREE.PlaneGeometry(W - 0.01, Y_BAY - Y_BASE);
    fw.rotateY(Math.PI); fw.translate(0, (Y_BAY + Y_BASE) / 2, zFrontWall - 0.001); bi.push(fw);
    const fl = new THREE.PlaneGeometry(W - 0.01, 0.20);
    fl.rotateX(-Math.PI / 2); fl.translate(0, Y_BASE + 0.003, ZBK + 0.10); bi.push(fl);
    const cl = new THREE.PlaneGeometry(W - 0.01, 0.20);
    cl.rotateX(Math.PI / 2); cl.translate(0, Y_BAY - 0.001, ZBK + 0.10); bi.push(cl);
    const rail = new THREE.BoxGeometry(W - 0.01, 0.012, 0.012);
    rail.translate(0, Y_BAY - 0.006, ZBK + 0.006); bi.push(rail);
    addMesh(bi, mBayInner, 'bay_inner');

    const cp = [];
    const body = new THREE.CylinderGeometry(0.068, 0.072, 0.11, 24);
    body.translate(0.10, Y_BASE + 0.022 + 0.055, ZBK + 0.10); cp.push(body);
    const dome = new THREE.SphereGeometry(0.068, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    dome.scale(1, 0.45, 1); dome.translate(0.10, Y_BASE + 0.022 + 0.11, ZBK + 0.10); cp.push(dome);
    const base = new THREE.BoxGeometry(0.17, 0.008, 0.15);
    base.translate(0.10, Y_BASE + 0.012, ZBK + 0.10); cp.push(base);
    for (const [dx, dz] of [[-0.065, -0.055], [0.065, -0.055], [-0.065, 0.055], [0.065, 0.055]]) {
      const gr = new THREE.CylinderGeometry(0.011, 0.011, 0.014, 10);
      gr.translate(0.10 + dx, Y_BASE + 0.023, ZBK + 0.10 + dz); cp.push(gr);
    }
    // relay / starter box on the side of the compressor
    const relay = new RoundedBoxGeometry(0.045, 0.05, 0.03, 2, 0.004);
    relay.translate(0.10, Y_BASE + 0.075, ZBK + 0.022); cp.push(relay);
    addMesh(cp, mCompressor, 'compressor');

    const cu = [];
    const pipe = (pts) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      cu.push(new THREE.TubeGeometry(curve, 24, 0.0035, 6, false));
    };
    pipe([[0.10, Y_BASE + 0.15, ZBK + 0.10], [0.05, Y_BASE + 0.19, ZBK + 0.08], [-0.08, Y_BASE + 0.20, ZBK + 0.06], [xL, 0.12, zc + 0.01]]);
    pipe([[0.15, Y_BASE + 0.12, ZBK + 0.12], [0.20, Y_BASE + 0.17, ZBK + 0.14], [0.22, Y_BAY - 0.01, ZBK + 0.16]]);
    pipe([[0.06, Y_BASE + 0.12, ZBK + 0.13], [-0.02, Y_BASE + 0.10, ZBK + 0.16], [-0.14, Y_BASE + 0.14, ZBK + 0.15], [-0.20, Y_BAY - 0.01, ZBK + 0.14]]);
    addMesh(cu, mCopper, 'copper_pipes');

    const tray = new RoundedBoxGeometry(0.20, 0.035, 0.12, 2, 0.006);
    tray.translate(-0.14, Y_BASE + 0.03, ZBK + 0.09);
    addMesh([tray], mTray, 'drip_tray');
  }

  return group;
}
