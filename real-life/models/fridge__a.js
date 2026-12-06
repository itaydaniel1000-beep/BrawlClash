// Tall white freestanding top-freezer fridge (approx. 0.72 W x 1.82 H x 0.73 D).
// Construction: painted-steel cabinet on a recessed dark toe grille, plastic top lid,
// two slab doors (freezer over fridge) built as extruded plan sections with rounded
// vertical edges, plastic end caps, recessed side pocket grips on the right edge,
// dark magnetic gaskets, hinges on the LEFT (top cover, middle chrome pin, bottom bracket),
// dark condenser back. Units: metres, front faces +z, bottom on y = 0.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'fridge';

  // ------------------------------------------------------------------ dimensions
  const W = 0.72;              // cabinet width
  const HX = W / 2;
  const ZBK = -0.350;          // cabinet back
  const ZBF = 0.295;           // cabinet front (behind gaskets)
  const ZDB = 0.305;           // door back plane
  const DT = 0.060;            // door thickness
  const ZDF = ZDB + DT;        // door front plane (0.365)
  const DW = 0.714;            // door width (3 mm reveal per side)
  const Y_BASE = 0.012;        // underside of cabinet (on levelling feet)
  const Y_BODY0 = 0.080;       // bottom of main body / bottom of fridge door
  const Y_TOP = 1.808;         // top of body sides / top of freezer door
  const Y_LID = 1.820;         // top of lid
  const Y_GAP0 = 1.1415, Y_GAP1 = 1.1505;
  const RF = 0.012;            // door front vertical edge radius // horizontal gap between doors
  const FZ_STEP = 0.0015;      // freezer door stands slightly proud

  // ------------------------------------------------------------------ helpers
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  function valueNoise(w, h, cell, s) {
    // smooth value noise on a w*h grid, cell = lattice spacing in pixels
    const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2;
    const g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = rnd() * 2 - 1;
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const fy = y / cell, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < w; x++) {
        const fx = x / cell, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
        const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
        out[y * w + x] = (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy) * s;
      }
    }
    return out;
  }

  function softRect(px, py, x0, y0, x1, y1, f) {
    // 1 inside the rect, smooth falloff of width f outside
    const dx = Math.max(x0 - px, 0, px - x1), dy = Math.max(y0 - py, 0, py - y1);
    const d = Math.sqrt(dx * dx + dy * dy);
    return d >= f ? 0 : 1 - d / f;
  }

  const canvasTex = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };

  // Door front textures: colour (ghost rectangles, grime near grip), roughness, normal
  // (orange peel + low-frequency oil-canning). wM/hM in metres; rects/smudges in metres
  // in door-local coords (x from left edge, y from bottom edge).
  function frontMaps(wM, hM, rects, smudges, gripY0, gripY1, scuff) {
    const PPM = 640;
    const w = Math.round(wM * PPM), h = Math.round(hM * PPM);
    const fine = valueNoise(w, h, 1.6, 1.0);
    const fine2 = valueNoise(w, h, 3.1, 0.6);
    const low = valueNoise(w, h, 150, 1.0);
    const mid = valueNoise(w, h, 40, 1.0);
    const blot = valueNoise(w, h, 22, 1.0);

    const col = document.createElement('canvas'); col.width = w; col.height = h;
    const rgh = document.createElement('canvas'); rgh.width = w; rgh.height = h;
    const nrm = document.createElement('canvas'); nrm.width = w; nrm.height = h;
    const cd = col.getContext('2d').createImageData(w, h);
    const rd = rgh.getContext('2d').createImageData(w, h);
    const nd = nrm.getContext('2d').createImageData(w, h);
    const height = new Float32Array(w * h);

    const base = [226, 219, 201];
    for (let y = 0; y < h; y++) {
      const my = (h - 1 - y) / PPM; // metres from bottom
      for (let x = 0; x < w; x++) {
        const mx = x / PPM, i = y * w + x;
        let v = 1.0 + mid[i] * 0.012 + low[i] * 0.010;
        let r = 0.17 + mid[i] * 0.03 + fine2[i] * 0.012;
        let warm = 0;
        // ghost rectangles where magnets / papers once hung
        for (const q of rects) {
          const k = softRect(mx, my, q[0], q[1], q[0] + q[2], q[1] + q[3], 0.006);
          if (k > 0) {
            const edge = softRect(mx, my, q[0] + 0.004, q[1] + 0.004, q[0] + q[2] - 0.004, q[1] + q[3] - 0.004, 0.004);
            v += k * q[4] * 1.7 + (k - edge) * -0.02 + k * blot[i] * 0.008;
            r += k * q[5] * 1.5;
            warm += k * (q[4] < 0 ? 4 : -3.5);
          }
        }
        // hand-height grime near the grip edge (right side)
        const gx = Math.max(0, 1 - (wM - mx) / 0.16);
        if (gx > 0 && my > gripY0 - 0.12 && my < gripY1 + 0.12) {
          const gyk = Math.min(1, Math.min(my - (gripY0 - 0.12), gripY1 + 0.12 - my) / 0.1);
          const g = gx * gx * gyk * (0.6 + 0.4 * blot[i]);
          v -= g * 0.07; r += g * 0.16; warm += g * 5;
        }
        // fingerprint smudges
        for (const s of smudges) {
          const dx = (mx - s[0]) / s[2], dy = (my - s[1]) / s[3];
          const d2 = dx * dx + dy * dy;
          if (d2 < 1) {
            const k = (1 - d2) * (1 - d2) * (0.5 + 0.5 * Math.abs(blot[i]) + fine2[i] * 0.4);
            v -= k * s[4] * 2.2; r += k * 0.18; warm += k * 3;
          }
        }
        // slightly dustier at the very bottom of the door
        const bot = Math.max(0, 1 - my / 0.10);
        v -= bot * 0.05 * (0.6 + 0.6 * Math.max(0, blot[i]));
        // kick scuffs near the bottom of the lower door
        if (scuff && my < 0.16) {
          const sc = Math.max(0, fine2[i] * 1.6 + mid[i] * 0.8 - 0.55) * (1 - my / 0.16);
          v -= sc * 0.18; r += sc * 0.3; warm += sc * 6;
        }
        // overall faint yellowing, stronger towards the edges
        const ex = Math.abs(mx / wM * 2 - 1);
        warm += 2 + ex * ex * ex * 5;
        cd.data[i * 4] = Math.min(255, base[0] * v + warm);
        cd.data[i * 4 + 1] = Math.min(255, base[1] * v + warm * 0.4);
        cd.data[i * 4 + 2] = Math.min(255, base[2] * v - warm * 1.2);
        cd.data[i * 4 + 3] = 255;
        const rv = Math.max(0.1, Math.min(0.8, r)) * 255;
        rd.data[i * 4] = rd.data[i * 4 + 1] = rd.data[i * 4 + 2] = rv; rd.data[i * 4 + 3] = 255;
        // height: orange peel (fine) + oil-canning (low) + slight convex bow
        const bx = (mx / wM) * 2 - 1;
        height[i] = fine[i] * 0.030 + fine2[i] * 0.030 + low[i] * 4.5 + mid[i] * 0.35 - bx * bx * 9;
      }
    }
    // normals from height
    const S = 1.0;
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
    col.getContext('2d').putImageData(cd, 0, 0);
    rgh.getContext('2d').putImageData(rd, 0, 0);
    nrm.getContext('2d').putImageData(nd, 0, 0);
    return { map: canvasTex(col, true), roughnessMap: canvasTex(rgh, false), normalMap: canvasTex(nrm, false) };
  }

  function noiseTex(w, h, baseRGB, amp, cell, srgb, linesEvery) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    const id = ctx.createImageData(w, h);
    const n1 = valueNoise(w, h, cell, 1), n2 = valueNoise(w, h, cell * 8, 1);
    for (let i = 0; i < w * h; i++) {
      const v = 1 + n1[i] * amp + n2[i] * amp * 0.8;
      id.data[i * 4] = Math.min(255, baseRGB[0] * v);
      id.data[i * 4 + 1] = Math.min(255, baseRGB[1] * v);
      id.data[i * 4 + 2] = Math.min(255, baseRGB[2] * v);
      id.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(id, 0, 0);
    return canvasTex(cv, srgb);
  }

  // ------------------------------------------------------------------ materials
  const mDoorEdge = new THREE.MeshPhysicalMaterial({
    color: 0xe7e0cf, roughness: 0.17, clearcoat: 0.45, clearcoatRoughness: 0.12, metalness: 0,
  });
  const mCap = new THREE.MeshPhysicalMaterial({
    color: 0xdcd1b8, roughness: 0.36, clearcoat: 0.1, clearcoatRoughness: 0.4,
  });
  // cabinet sides: same enamel as the doors, a touch less gloss, faint yellowing/noise
  const bodyMap = noiseTex(256, 512, [228, 220, 202], 0.012, 6, true);
  const sideRough = noiseTex(128, 128, [64, 64, 64], 0.05, 16, false);
  const mBody = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: bodyMap, roughness: 1.0, roughnessMap: sideRough, clearcoat: 0.3, clearcoatRoughness: 0.18,
  });
  const lidMap = noiseTex(256, 256, [212, 203, 184], 0.03, 3, true);
  const mLid = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: lidMap, roughness: 0.5, clearcoat: 0.1, clearcoatRoughness: 0.5 });
  const mGasket = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.82 });
  const mMullion = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.95 });
  const mGrille = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.72 });
  const mGrilleDeep = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.98 });
  const mChrome = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, metalness: 1.0, roughness: 0.3 });
  const mHingeCap = new THREE.MeshPhysicalMaterial({ color: 0xdcd3be, roughness: 0.4, clearcoat: 0.15, clearcoatRoughness: 0.4 });
  const mGripDark = new THREE.MeshStandardMaterial({ color: 0x3a3732, roughness: 0.6 });
  const mFoot = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7 });
  const mBack = new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 0.6, metalness: 0.35 });
  const mCoil = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.5, metalness: 0.4 });
  const mCompressor = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.45, metalness: 0.5 });
  const mCopper = new THREE.MeshStandardMaterial({ color: 0xb87348, roughness: 0.35, metalness: 1.0 });
  const mTray = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.6 });

  // the large closed shells also write their front faces into shadow maps, so thin parts
  // behind them can never leak through as speckles
  for (const m of [mDoorEdge, mCap, mBody, mLid]) m.shadowSide = THREE.DoubleSide;

  // ------------------------------------------------------------------ plan section for doors
  function arcPts(pts, cx, cz, r, a0, a1, n) {
    for (let k = 0; k <= n; k++) {
      const a = a0 + (a1 - a0) * (k / n);
      pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]);
    }
  }
  // returns THREE.Shape in (x, -z) for extrusion; inset shrinks the outline
  function doorSection(zb, zf, notch, inset = 0) {
    const hw = DW / 2 - inset, b = zb + inset, f = zf - inset;
    const rf = Math.max(0.0015, RF - inset), rb = 0.0015;
    const pts = [];
    arcPts(pts, -hw + rf, f - rf, rf, Math.PI, Math.PI / 2, 8);
    arcPts(pts, hw - rf, f - rf, rf, Math.PI / 2, 0, 8);
    if (notch) {
      // recessed side pocket grip opening on the right edge: a lip at the front,
      // then a 25 mm deep rounded pocket running back towards the gasket side
      pts.push([hw, f - 0.0135]);
      pts.push([hw - 0.002, f - 0.0160]);
      pts.push([hw - 0.008, f - 0.0170]);
      arcPts(pts, hw - 0.022, f - 0.0250, 0.008, Math.PI / 2, Math.PI, 4);
      pts.push([hw - 0.030, f - 0.040]);
      arcPts(pts, hw - 0.019, f - 0.040, 0.011, Math.PI, Math.PI * 1.5, 4);
      pts.push([hw - 0.003, f - 0.0510]);
      pts.push([hw, f - 0.0530]);
    }
    arcPts(pts, hw - rb, b + rb, rb, 0, -Math.PI / 2, 2);
    arcPts(pts, -hw + rb, b + rb, rb, -Math.PI / 2, -Math.PI, 2);
    const s = new THREE.Shape();
    pts.forEach((p, i) => (i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])));
    s.closePath();
    return s;
  }
  function extrudeY(shape, y0, y1, bevel) {
    const opts = bevel
      ? { depth: (y1 - y0) - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: 0, bevelSegments: 2, curveSegments: 6 }
      : { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 };
    const g = new THREE.ExtrudeGeometry(shape, opts);
    g.rotateX(-Math.PI / 2);
    g.translate(0, y0 + (bevel || 0), 0);
    return g;
  }

  const doorSkinGeos = [], capGeos = [], gasketGeos = [], gapCapGeos = [], gripGeos = [];
  const frontPanels = [];

  function buildDoor(y0, y1, zOff, gripY0, gripY1, rects, smudges, tilt, gapAt) {
    const zb = ZDB + zOff, zf = ZDF + zOff;
    const CAP = 0.016, BV = 0.0018;
    const parts = [];
    // plastic end caps (bevel gives the 2 mm rounded horizontal edge + seam groove)
    const capShape = doorSection(zb, zf, false, BV);
    parts.push({ g: extrudeY(capShape, y0, y0 + CAP, BV), cap: gapAt === 'bottom' ? 'gap' : true });
    parts.push({ g: extrudeY(capShape, y1 - CAP, y1, BV), cap: gapAt === 'top' ? 'gap' : true });
    // steel skin in three runs: plain / pocket grip / plain
    const full = doorSection(zb, zf, false), notched = doorSection(zb, zf, true);
    const s0 = y0 + CAP, s1 = y1 - CAP;
    if (gripY0 > s0) parts.push({ g: extrudeY(full, s0, gripY0, 0) });
    parts.push({ g: extrudeY(notched, gripY0, gripY1, 0) });
    {
      // dark shadowed back wall of the pocket
      const lg = new RoundedBoxGeometry(0.023, gripY1 - gripY0 - 0.002, 0.030, 2, 0.004);
      lg.translate(DW / 2 - 0.0175, (gripY0 + gripY1) / 2, zf - 0.034);
      parts.push({ g: lg, grip: true });
    }
    if (gripY1 < s1) parts.push({ g: extrudeY(full, gripY1, s1, 0) });

    // magnetic gasket frame on the door back
    const go = new THREE.Shape();
    const gx = DW / 2 - 0.004, gy0 = y0 + 0.004, gy1 = y1 - 0.004, gt = 0.020;
    go.moveTo(-gx, gy0); go.lineTo(gx, gy0); go.lineTo(gx, gy1); go.lineTo(-gx, gy1); go.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-gx + gt, gy0 + gt); hole.lineTo(-gx + gt, gy1 - gt); hole.lineTo(gx - gt, gy1 - gt); hole.lineTo(gx - gt, gy0 + gt); hole.closePath();
    go.holes.push(hole);
    const gg = new THREE.ExtrudeGeometry(go, { depth: zb - ZBF, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0025, bevelSegments: 2 });
    gg.translate(0, 0, ZBF + 0.001);
    gg.scale(1, 1, 1);
    // squash the bevel so the gasket stays between body and door
    const pa = gg.attributes.position;
    for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.min(zb - 0.0005, Math.max(ZBF + 0.0005, pa.getZ(i))));

    // pivot about the hinge (left) for a tiny misalignment
    const piv = new THREE.Matrix4().makeTranslation(-HX, (y0 + y1) / 2, 0)
      .multiply(new THREE.Matrix4().makeRotationZ(tilt))
      .multiply(new THREE.Matrix4().makeTranslation(HX, -(y0 + y1) / 2, 0));
    for (const p of parts) { p.g.applyMatrix4(piv); (p.grip ? gripGeos : p.cap === 'gap' ? gapCapGeos : p.cap ? capGeos : doorSkinGeos).push(p.g); }
    gg.applyMatrix4(piv); gasketGeos.push(gasketGeosFix(gg));

    // textured front panel (flat region of the skin)
    const pw = DW - 2 * RF, ph = (s1 - s0);
    const maps = frontMaps(pw, ph, rects, smudges, gripY0 - s0, gripY1 - s0, gapAt === 'top');
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 1.0, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.12,
      map: maps.map, roughnessMap: maps.roughnessMap, normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const pg = new THREE.PlaneGeometry(pw, ph, 1, 1);
    pg.translate(0, (s0 + s1) / 2, zf + 0.0006);
    pg.applyMatrix4(piv);
    const pm = new THREE.Mesh(pg, mat);
    pm.receiveShadow = true;
    frontPanels.push(pm);
  }
  function gasketGeosFix(g) { g.computeVertexNormals(); return g; }

  // freezer door (top)
  buildDoor(Y_GAP1, Y_TOP, FZ_STEP, Y_GAP1 + 0.03, Y_GAP1 + 0.33,
    [ // x, y, w, h, dValue, dRough  (door-local metres)
      [0.17, 0.28, 0.25, 0.12, 0.022, 0.06],
      [0.46, 0.37, 0.15, 0.10, -0.018, 0.05],
      [0.12, 0.47, 0.09, 0.07, 0.015, 0.04],
      [0.40, 0.13, 0.11, 0.08, -0.012, 0.04],
    ],
    [[0.62, 0.12, 0.05, 0.07, 0.03], [0.55, 0.05, 0.06, 0.04, 0.02], [0.30, 0.10, 0.08, 0.05, 0.012]],
    0.0007, 'bottom');
  // fridge door (bottom)
  buildDoor(Y_BODY0, Y_GAP0, 0, Y_GAP0 - 0.36, Y_GAP0 - 0.04,
    [
      [0.18, 0.86, 0.20, 0.14, 0.020, 0.05],
      [0.41, 0.80, 0.14, 0.11, -0.016, 0.05],
      [0.30, 0.66, 0.17, 0.12, 0.016, 0.04],
      [0.08, 0.70, 0.11, 0.09, -0.012, 0.04],
      [0.47, 0.95, 0.10, 0.08, 0.013, 0.03],
    ],
    [[0.62, 0.84, 0.05, 0.08, 0.03], [0.58, 0.95, 0.04, 0.05, 0.025], [0.45, 0.45, 0.07, 0.05, 0.012], [0.20, 0.30, 0.10, 0.06, 0.01]],
    -0.0003, 'top');

  const addMesh = (geos, mat, name) => {
    const g = geos.length > 1 ? mergeGeometries(geos.map((x) => (x.index ? x.toNonIndexed() : x)), false) : geos[0];
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.name = name; m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  // Extrusions: keep their own normals (flat caps, smooth arcs); merge without recompute
  const addMeshKeep = (geos, mat, name) => {
    const g = mergeGeometries(geos.map((x) => {
      const y = x.index ? x.toNonIndexed() : x; y.clearGroups(); return y;
    }), false);
    const m = new THREE.Mesh(g, mat);
    m.name = name; m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    return m;
  };
  addMeshKeep(doorSkinGeos, mDoorEdge, 'door_skins');
  addMeshKeep(capGeos, mCap, 'door_caps');
  addMeshKeep(gasketGeos, mGasket, 'gaskets').userData.noShadow = true;
  addMeshKeep(gripGeos, mGripDark, 'grip_pockets').userData.noShadow = true;
  frontPanels.forEach((p) => group.add(p));
  // caps facing the door gap: their flat end faces sit in the shadowed 5 mm slot
  // (group 0 = end faces, group 1 = walls/bevels)
  const mGapEnd = new THREE.MeshStandardMaterial({ color: 0x141312, roughness: 0.8 });
  for (const g of gapCapGeos) {
    const m = new THREE.Mesh(g, [mGapEnd, mCap]);
    m.name = 'door_cap_gap'; m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }

  // ------------------------------------------------------------------ cabinet body
  const bodyD = ZBF - ZBK, bodyZ = (ZBF + ZBK) / 2;
  const bodyGeos = [];
  {
    const g = new RoundedBoxGeometry(W, Y_TOP - Y_BODY0 + 0.008, bodyD, 4, 0.007);
    g.translate(0, (Y_TOP + Y_BODY0) / 2, bodyZ);
    bodyGeos.push(g);
    // base: the white side panels run down to the floor line; the front is open for the grille
    for (const sx of [-1, 1]) {
      const b = new RoundedBoxGeometry(0.010, Y_BODY0 - Y_BASE + 0.01, bodyD - 0.004, 2, 0.003);
      b.translate(sx * (HX - 0.005), (Y_BODY0 + Y_BASE) / 2 + 0.004, bodyZ - 0.002);
      bodyGeos.push(b);
    }
    // back of the base (behind the compressor bay is open)
    const bb = new THREE.BoxGeometry(W - 0.02, 0.012, bodyD - 0.02);
    bb.translate(0, Y_BASE + 0.006, bodyZ);
    bodyGeos.push(bb);
  }
  addMesh(bodyGeos.map((g) => (g.index ? g.toNonIndexed() : g)), mBody, 'cabinet');

  // top lid (plastic, flush with the body, same rounding)
  {
    const g = new RoundedBoxGeometry(W, Y_LID - Y_TOP + 0.010, bodyD + 0.002, 3, 0.0055);
    g.translate(0, (Y_LID + Y_TOP) / 2 - 0.005, bodyZ + 0.001);
    addMesh([g], mLid, 'lid');
  }

  // dark mullion strip visible through the door gap
  {
    const a = new THREE.BoxGeometry(W - 0.006, 0.050, 0.008);
    a.translate(0, (Y_GAP0 + Y_GAP1) / 2, ZBF + 0.004);
    addMesh([a], mMullion, 'mullion').userData.noShadow = true;
  }

  // ------------------------------------------------------------------ toe grille
  {
    const zg = ZBF + 0.022; // about 4 cm behind the door front
    const deep = new THREE.BoxGeometry(W - 0.02, Y_BODY0 - Y_BASE, 0.004);
    deep.translate(0, (Y_BODY0 + Y_BASE) / 2, zg - 0.03);
    const deepTop = new THREE.BoxGeometry(W - 0.02, 0.004, 0.06);
    deepTop.translate(0, Y_BODY0 - 0.002, zg - 0.02);
    addMesh([deep.toNonIndexed(), deepTop.toNonIndexed()], mGrilleDeep, 'grille_back');
    const gs = [];
    const fw = W - 0.11, fx = 0.03, fy0 = Y_BASE + 0.006, fy1 = Y_BODY0 - 0.003;
    const fr = (w, h, x, y) => { const g = new RoundedBoxGeometry(w, h, 0.012, 1, 0.002); g.translate(x, y, zg); gs.push(g); };
    fr(fw, 0.009, fx, fy1 - 0.0045);
    fr(fw, 0.009, fx, fy0 + 0.0045);
    fr(0.016, fy1 - fy0, fx - fw / 2 + 0.008, (fy0 + fy1) / 2);
    fr(0.016, fy1 - fy0, fx + fw / 2 - 0.008, (fy0 + fy1) / 2);
    const nL = 6, ly0 = fy0 + 0.009, ly1 = fy1 - 0.009;
    for (let k = 0; k < nL; k++) {
      const y = ly0 + (ly1 - ly0) * ((k + 0.5) / nL);
      const g = new THREE.BoxGeometry(fw - 0.03, 0.0036, 0.010);
      g.rotateX(-0.45);
      g.translate(fx, y, zg - 0.001);
      gs.push(g);
    }
    for (const rx of [-0.12, 0.12]) {
      const rib = new THREE.BoxGeometry(0.006, ly1 - ly0, 0.010); rib.translate(fx + rx, (ly0 + ly1) / 2, zg - 0.001); gs.push(rib);
    }
    // left filler block next to the bottom hinge
    const fl = new RoundedBoxGeometry(0.05, fy1 - fy0, 0.012, 1, 0.002);
    fl.translate(-HX + 0.035, (fy0 + fy1) / 2, zg - 0.004); gs.push(fl);
    addMesh(gs.map((g) => (g.index ? g.toNonIndexed() : g)), mGrille, 'toe_grille');
  }

  // ------------------------------------------------------------------ levelling feet
  {
    const gs = [];
    const foot = (x, z, r) => { const g = new THREE.CylinderGeometry(r, r * 1.1, Y_BASE + 0.002, 14); g.translate(x, (Y_BASE + 0.002) / 2, z); gs.push(g); };
    foot(-HX + 0.04, ZBF - 0.05, 0.016);
    foot(HX - 0.04, ZBF - 0.05, 0.016);
    foot(-HX + 0.05, ZBK + 0.05, 0.014);
    foot(HX - 0.05, ZBK + 0.05, 0.014);
    addMesh(gs.map((g) => g.toNonIndexed()), mFoot, 'feet');
  }

  // ------------------------------------------------------------------ hinges (left side)
  {
    // top hinge cover: low plastic shell hugging the lid and the top of the freezer door
    const hc = [];
    const c1 = new RoundedBoxGeometry(0.052, 0.016, 0.10, 3, 0.006);
    c1.translate(-HX + 0.030, Y_LID + 0.004, ZBF - 0.04);
    hc.push(c1);
    const c2 = new RoundedBoxGeometry(0.052, Y_LID + 0.012 - (Y_TOP + 0.0015), 0.072, 3, 0.006);
    c2.translate(-HX + 0.030, (Y_LID + 0.012 + Y_TOP + 0.0015) / 2, ZDF + FZ_STEP - 0.033);
    hc.push(c2);
    addMesh(hc.map((g) => g.toNonIndexed()), mHingeCap, 'top_hinge_cover');

    // middle hinge: bracket plate in the gap + chrome pin
    const ch = [];
    const plate = new THREE.BoxGeometry(0.034, 0.0036, 0.05);
    plate.translate(-HX + 0.020, (Y_GAP0 + Y_GAP1) / 2, ZBF + 0.022);
    ch.push(plate);
    const pin = new THREE.CylinderGeometry(0.0055, 0.0055, 0.020, 16);
    pin.translate(-HX + 0.010, (Y_GAP0 + Y_GAP1) / 2, ZDB + 0.012);
    ch.push(pin);
    const bp = new THREE.BoxGeometry(0.045, 0.004, 0.07);
    bp.translate(-HX + 0.026, Y_BODY0 - 0.003, ZBF + 0.02);
    ch.push(bp);
    const bpin = new THREE.CylinderGeometry(0.005, 0.005, 0.014, 14);
    bpin.translate(-HX + 0.012, Y_BODY0 - 0.004, ZDB + 0.014);
    ch.push(bpin);
    addMesh(ch.map((g) => g.toNonIndexed()), mChrome, 'hinges');

    // flush plugs on the right of the lid (holes for reversing the hinge)
    const pl = new THREE.CylinderGeometry(0.006, 0.006, 0.0012, 14);
    pl.translate(HX - 0.03, Y_LID + 0.0005, ZBF - 0.03);
    const pl2 = pl.clone(); pl2.translate(0, 0, -0.04);
    addMesh([pl.toNonIndexed(), pl2.toNonIndexed()], mHingeCap, 'hinge_plugs');
  }

  // ------------------------------------------------------------------ back: condenser + compressor bay
  {
    const YB = 0.27; // top of compressor bay
    const bp = new THREE.PlaneGeometry(W - 0.02, Y_TOP - YB);
    bp.rotateY(Math.PI);
    bp.translate(0, (Y_TOP + YB) / 2, ZBK - 0.001);
    addMesh([bp], mBack, 'back_panel');

    // serpentine wire-on-tube condenser standing off the back
    const gs = [];
    const zc = ZBK - 0.024;
    const nT = 24, cy0 = YB + 0.08, cy1 = Y_TOP - 0.10, cw = W - 0.16;
    const sp = (cy1 - cy0) / (nT - 1), tr = 0.0032;
    for (let k = 0; k < nT; k++) {
      const y = cy0 + sp * k;
      const t = new THREE.CylinderGeometry(tr, tr, cw, 6, 1, false);
      t.rotateZ(Math.PI / 2); t.translate(0, y, zc); gs.push(t);
      if (k < nT - 1) {
        const side = k % 2 ? -1 : 1;
        const u = new THREE.TorusGeometry(sp / 2, tr, 6, 8, Math.PI);
        u.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
        u.translate(side * cw / 2, y + sp / 2, zc);
        gs.push(u);
      }
    }
    // inlet/outlet tubes running down to the compressor
    for (const x of [-cw / 2 - 0.01, cw / 2 + 0.01]) {
      const t = new THREE.CylinderGeometry(tr, tr, cy0 - 0.12, 6, 1, false);
      t.translate(x * 0.98, (cy0 + 0.12) / 2, zc); gs.push(t);
    }
    // fine wires welded across the tubes, both faces
    const nWire = 34;
    for (let k = 0; k < nWire; k++) {
      const x = -cw / 2 + 0.01 + (cw - 0.02) * (k / (nWire - 1));
      for (const dz of [-0.0040, 0.0040]) {
        const wv = new THREE.BoxGeometry(0.0018, cy1 - cy0 + 0.01, 0.0018);
        wv.translate(x, (cy0 + cy1) / 2, zc + dz); gs.push(wv);
      }
    }
    addMesh(gs.map((g) => (g.index ? g.toNonIndexed() : g)), mCoil, 'condenser').userData.noShadow = true;

    // stand-off brackets (painted like the back)
    const sb = [];
    for (const sx of [-1, 1]) {
      for (const y of [cy0 + 0.02, (cy0 + cy1) / 2, cy1 - 0.02]) {
        const b = new THREE.BoxGeometry(0.03, 0.012, 0.030);
        b.translate(sx * (cw / 2 - 0.04), y, ZBK - 0.016); sb.push(b);
      }
      const rail = new THREE.BoxGeometry(0.014, cy1 - cy0 + 0.04, 0.003);
      rail.translate(sx * (cw / 2 - 0.04), (cy0 + cy1) / 2, zc - 0.006); sb.push(rail);
    }
    // compressor bay: dark recessed box, step at the top
    const bayBack = new THREE.PlaneGeometry(W - 0.02, YB - Y_BASE - 0.012);
    bayBack.rotateY(Math.PI);
    bayBack.translate(0, (YB + Y_BASE + 0.012) / 2, ZBK + 0.17);
    const step = new THREE.PlaneGeometry(W - 0.02, 0.17);
    step.rotateX(Math.PI / 2);
    step.translate(0, YB, ZBK + 0.085);
    addMesh([...sb.map((g) => g.toNonIndexed()), bayBack, step], mBack, 'back_frame').userData.noShadow = true;

    // compressor dome on a base plate, drip tray on top, copper lines
    const cp = [];
    const dome = new THREE.SphereGeometry(1, 20, 14);
    dome.scale(0.095, 0.085, 0.080);
    dome.translate(-0.08, Y_BASE + 0.02 + 0.085, ZBK + 0.08);
    cp.push(dome);
    const relay = new THREE.BoxGeometry(0.05, 0.06, 0.04);
    relay.translate(0.04, Y_BASE + 0.12, ZBK + 0.07);
    cp.push(relay);
    const plate = new THREE.BoxGeometry(0.30, 0.008, 0.16);
    plate.translate(-0.06, Y_BASE + 0.016, ZBK + 0.08);
    cp.push(plate);
    addMesh(cp.map((g) => g.toNonIndexed()), mCompressor, 'compressor').userData.noShadow = true;
    const tray = new THREE.BoxGeometry(0.20, 0.035, 0.14);
    tray.translate(0.17, Y_BASE + 0.04, ZBK + 0.08);
    addMesh([tray], mTray, 'drip_tray').userData.noShadow = true;
    const cu = [];
    const path1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, Y_BASE + 0.18, ZBK + 0.07),
      new THREE.Vector3(-0.10, Y_BASE + 0.23, ZBK + 0.04),
      new THREE.Vector3(-cw / 2 - 0.005, YB - 0.01, ZBK - 0.01),
      new THREE.Vector3(-cw / 2 - 0.007, 0.13, zc),
    ]);
    cu.push(new THREE.TubeGeometry(path1, 20, 0.0035, 6, false));
    const path2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, Y_BASE + 0.15, ZBK + 0.06),
      new THREE.Vector3(0.10, Y_BASE + 0.20, ZBK + 0.03),
      new THREE.Vector3(cw / 2 + 0.005, YB - 0.01, ZBK - 0.01),
      new THREE.Vector3(cw / 2 + 0.007, 0.13, zc),
    ]);
    cu.push(new THREE.TubeGeometry(path2, 20, 0.0035, 6, false));
    addMesh(cu.map((g) => g.toNonIndexed()), mCopper, 'copper_lines').userData.noShadow = true;
  }

  group.traverse((o) => { if (o.isMesh && o.userData.noShadow) o.castShadow = false; });
  // draw the thin rear parts first so the big shells always win the depth test in front of them
  for (const n of ['condenser', 'back_frame', 'compressor', 'copper_lines', 'drip_tray', 'gaskets', 'mullion', 'grip_pockets']) {
    const o = group.getObjectByName(n); if (o) o.renderOrder = -1;
  }
  return group;
}
