// Entry-corner tilt-out shoe cabinet: white melamine flat-pack carcass with three full-overlay
// flip-down fronts (satin-nickel bar pulls), a set-back kick plinth, and above it a black
// Victorian scroll-crest hook rail with four J hooks. A black nylon puffer jacket hangs from the
// rightmost hook, drapes over the top-right corner and falls down the right side; a translucent
// green carrier bag with something pink inside hangs from a middle hook; a black bag and a
// crumpled dark fabric heap are piled on the cabinet top.
// Units: metres. Front faces +z, bottom on y = 0, cabinet centred on x = 0 / z = 0.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'shoe_cabinet';

  // ------------------------------------------------------------------ dimensions
  const W = 0.60, H = 1.20, D = 0.25;
  const ZB = -D / 2;                 // back plane (= wall)
  const FT = 0.018;                  // front thickness
  const ZF = D / 2;                  // front face plane
  const ZC = ZF - FT;                // carcass front edge plane
  const SIDE = 0.016, TOP_T = 0.018;
  const PLINTH_H = 0.068, GAP = 0.003;
  const FW = W - 0.003;              // fronts leave a 1.5 mm sliver of side edge banding
  const Y0F = PLINTH_H + 0.003;      // bottom of the lowest front
  const Y1F = H - TOP_T - 0.002;     // top of the highest front
  const FH = (Y1F - Y0F - 2 * GAP) / 3;
  const frontY = [0, 1, 2].map((i) => Y0F + i * (FH + GAP));   // bottom edge of each front

  // ------------------------------------------------------------------ helpers
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; };
  const n3 = (x, y, z) => fbm(x + z * 1.7, y - z * 1.3, 3) - 0.5;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tex = (c, srgb, repeat) => {
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  function normalFromHeight(hf, w, h, strength) {
    const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    const at = (x, y) => hf[((y + h) % h) * w + ((x + w) % w)];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const hx = at(x + 1, y) - at(x - 1, y), hy = at(x, y + 1) - at(x, y - 1);
      const nx = -hx * strength, ny = hy * strength, l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
      d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  }
  const prep = (g) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    return g;
  };
  const merged = (list) => mergeGeometries(list.map(prep), false);
  const add = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const rbox = (w, h, d, r, x, y, z) => new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y, z);

  // planar UV over the cabinet front: u = x across W, v = y across H
  const planarUV = (g) => {
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + W / 2) / W, p.getY(i) / H);
    uv.needsUpdate = true; return g;
  };

  // ------------------------------------------------------------------ melamine textures
  const TW = 512, TH = 1024;
  const pxX = (x) => (x + W / 2) / W * TW, pxY = (y) => (1 - y / H) * TH;
  const melC = canvas(TW, TH), mctx = melC.getContext('2d');
  mctx.fillStyle = '#efebe3'; mctx.fillRect(0, 0, TW, TH);
  // faint large-scale tonal unevenness
  {
    const img = mctx.getImageData(0, 0, TW, TH), d = img.data;
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
      const n = (fbm(x / 90, y / 90, 3) - 0.5) * 5 + (hash(x, y) - 0.5) * 2.2;
      const i = (y * TW + x) * 4; d[i] += n; d[i + 1] += n; d[i + 2] += n * 1.1;
    }
    mctx.putImageData(img, 0, 0);
  }
  const blot = (x, y, rx, ry, col, a) => {
    mctx.save(); mctx.translate(pxX(x), pxY(y)); mctx.scale(rx / W * TW, ry / H * TH);
    const g = mctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
    mctx.fillStyle = g; mctx.beginPath(); mctx.arc(0, 0, 1, 0, Math.PI * 2); mctx.fill(); mctx.restore();
  };
  for (let i = 0; i < 3; i++) {
    const yb = frontY[i], yt = yb + FH, yh = yt - 0.048;
    // finger smudges under / around the pull
    blot(0.0, yh - 0.012, 0.11, 0.035, '120,112,100', 0.10);
    for (let k = 0; k < 6; k++) blot((hash(i, k) - 0.5) * 0.16, yh - 0.02 - hash(k, i + 7) * 0.03, 0.012 + hash(k, i) * 0.01, 0.01, '110,100,90', 0.07);
    // lower corners greyer (pushed shut with knees / feet)
    blot(-W / 2 + 0.03, yb + 0.03, 0.08, 0.06, '120,112,100', 0.07);
    blot(W / 2 - 0.03, yb + 0.03, 0.08, 0.06, '120,112,100', 0.06);
    // slightly yellowed edge banding toward corners
    mctx.strokeStyle = 'rgba(200,180,130,0.22)'; mctx.lineWidth = 2;
    mctx.strokeRect(pxX(-FW / 2) + 1, pxY(yt) + 1, (FW / W) * TW - 2, (FH / H) * TH - 2);
    for (const [cx, cy] of [[-FW / 2, yb], [FW / 2, yb], [-FW / 2, yt], [FW / 2, yt]]) blot(cx, cy, 0.025, 0.025, '190,165,110', 0.18);
  }
  // shoe scuffs on the plinth
  mctx.lineCap = 'round';
  for (let k = 0; k < 14; k++) {
    const x = (hash(k, 3) - 0.5) * 0.52, y = 0.012 + hash(k, 9) * 0.03, l = 0.006 + hash(k, 5) * 0.025;
    mctx.strokeStyle = `rgba(80,72,64,${0.04 + hash(k, 1) * 0.07})`; mctx.lineWidth = 1 + hash(k, 2) * 1.5;
    mctx.beginPath(); mctx.moveTo(pxX(x), pxY(y)); mctx.lineTo(pxX(x + l), pxY(y + (hash(k, 4) - 0.5) * 0.006)); mctx.stroke();
  }
  blot(0.05, 0.03, 0.3, 0.025, '100,90,80', 0.10);
  // roughness: base 0.5, smudges a touch glossier
  const roughC = canvas(TW / 2, TH / 2), rctx = roughC.getContext('2d');
  rctx.fillStyle = 'rgb(128,128,128)'; rctx.fillRect(0, 0, TW / 2, TH / 2);
  {
    const img = rctx.getImageData(0, 0, TW / 2, TH / 2), d = img.data;
    for (let y = 0; y < TH / 2; y++) for (let x = 0; x < TW / 2; x++) {
      const v = 128 + (fbm(x / 20, y / 20, 3) - 0.5) * 22;
      const i = (y * TW / 2 + x) * 4; d[i] = d[i + 1] = d[i + 2] = v;
    }
    rctx.putImageData(img, 0, 0);
  }
  // orange-peel normal map (tiled)
  const NP = 256, hpeel = new Float32Array(NP * NP);
  for (let y = 0; y < NP; y++) for (let x = 0; x < NP; x++) {
    const a = vnoise(x / 3.1, y / 3.1), b = vnoise((x + 37) / 7.3, (y + 11) / 7.3);
    hpeel[y * NP + x] = a * 0.6 + b * 0.4;
  }
  // make it tileable by blending with wrapped copies
  const peel = new Float32Array(NP * NP);
  for (let y = 0; y < NP; y++) for (let x = 0; x < NP; x++) {
    const wx = x / NP, wy = y / NP;
    const s = (xx, yy) => hpeel[((yy + NP) % NP) * NP + ((xx + NP) % NP)];
    peel[y * NP + x] = s(x, y) * (1 - wx) * (1 - wy) + s(x - NP / 2, y) * wx * (1 - wy) + s(x, y - NP / 2) * (1 - wx) * wy + s(x - NP / 2, y - NP / 2) * wx * wy;
  }
  const peelN = tex(normalFromHeight(peel, NP, NP, 1.0), false, [6, 12]);

  const matFront = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: tex(melC, true), roughness: 1.0, roughnessMap: tex(roughC, false),
    normalMap: peelN, normalScale: new THREE.Vector2(0.06, 0.06), metalness: 0.0, envMapIntensity: 0.9,
  });
  matFront.roughness = 0.52 / 0.5;   // roughness map centred on mid grey -> ~0.52
  const matCarcass = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.52, metalness: 0, normalMap: peelN, normalScale: new THREE.Vector2(0.05, 0.05) });
  const matShadow = new THREE.MeshStandardMaterial({ color: 0x2b2723, roughness: 0.95, metalness: 0 });

  // ------------------------------------------------------------------ carcass
  const carc = [];
  // side panels (front edge banding shows as a hairline beside the fronts)
  carc.push(rbox(SIDE, H - TOP_T, ZC - ZB, 0.0012, -W / 2 + SIDE / 2, (H - TOP_T) / 2, (ZC + ZB) / 2));
  carc.push(rbox(SIDE, H - TOP_T, ZC - ZB, 0.0012, W / 2 - SIDE / 2, (H - TOP_T) / 2, (ZC + ZB) / 2));
  // top panel, 3 mm front overhang, softened banded edges
  carc.push(rbox(W, TOP_T, D + 0.003, 0.0015, 0, H - TOP_T / 2, 0.0015));
  // back hardboard (just visible edge from the back view)
  carc.push(box(W - 0.006, H - TOP_T - 0.004, 0.003, 0, (H - TOP_T) / 2, ZB + 0.0015));
  add(merged(carc), matCarcass, 'carcass');

  // dark interior seen through the gaps between the fronts / above the plinth
  add(merged([box(W - 2 * SIDE, H - TOP_T - 0.01, 0.004, 0, (H - TOP_T) / 2, ZC - 0.006),
    box(W - 2 * SIDE, 0.004, 0.02, 0, PLINTH_H + 0.0015, ZC - 0.014)]), matShadow, 'interior');

  // fronts + plinth (textured melamine, planar UV)
  const fronts = [];
  const plinth = rbox(FW, PLINTH_H, 0.016, 0.0012, 0, PLINTH_H / 2, ZF - 0.004 - 0.008);
  fronts.push(plinth);
  const tilts = [0.0026, 0.0034, 0.0022];        // top of each flap leans out ~1 mm
  const rolls = [0.0004, -0.0018, 0.0007];       // middle flap droops ~1 mm on one side
  const frontCentres = [];
  for (let i = 0; i < 3; i++) {
    const g = rbox(FW, FH, FT, 0.0014, 0, FH / 2, -FT / 2);
    // slight bow: push centre of the face out ~0.6 mm
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k);
      const bx = 1 - (2 * x / FW) ** 2, by = 1 - ((2 * y / FH) - 1) ** 2;
      p.setZ(k, p.getZ(k) + 0.0006 * clamp(bx, 0, 1) * clamp(by, 0, 1));
    }
    g.rotateX(-tilts[i]); g.rotateZ(rolls[i]);
    g.translate(0, frontY[i], ZF);
    fronts.push(g);
    frontCentres.push(frontY[i] + FH - 0.048);
  }
  // RoundedBox only has corner vertices: subdivide fronts would be costly, the bow is cosmetic.
  const frontGeo = merged(fronts); planarUV(frontGeo); frontGeo.computeVertexNormals();
  add(frontGeo, matFront, 'fronts');

  // ------------------------------------------------------------------ bar pulls (satin nickel)
  const matNickel = new THREE.MeshPhysicalMaterial({ color: 0xb9b7b1, metalness: 1.0, roughness: 0.34, anisotropy: 0.55, anisotropyRotation: Math.PI / 2 });
  const pulls = [];
  const BAR_L = 0.146, BAR_R = 0.0056, HOLE = 0.064, STAND = 0.028;
  const barProfile = [];
  {
    const c = 0.0012;
    barProfile.push(new THREE.Vector2(0.0001, -BAR_L / 2), new THREE.Vector2(BAR_R - c, -BAR_L / 2), new THREE.Vector2(BAR_R, -BAR_L / 2 + c),
      new THREE.Vector2(BAR_R, BAR_L / 2 - c), new THREE.Vector2(BAR_R - c, BAR_L / 2), new THREE.Vector2(0.0001, BAR_L / 2));
  }
  const legProfile = [new THREE.Vector2(0.0001, 0), new THREE.Vector2(0.0062, 0), new THREE.Vector2(0.0062, 0.0015), new THREE.Vector2(0.0052, 0.0025),
    new THREE.Vector2(0.0048, STAND - 0.004), new THREE.Vector2(0.0048, STAND)];
  for (let i = 0; i < 3; i++) {
    const yh = frontCentres[i];
    const zf = ZF + 0.001 + Math.sin(tilts[i]) * (FH - 0.048);
    const bar = new THREE.LatheGeometry(barProfile, 20).rotateZ(Math.PI / 2).translate(0, yh, zf + STAND);
    pulls.push(bar);
    for (const s of [-1, 1]) pulls.push(new THREE.LatheGeometry(legProfile, 14).rotateX(Math.PI / 2).translate(s * HOLE, yh, zf - 0.0005));
  }
  add(merged(pulls), matNickel, 'pulls');

  // ------------------------------------------------------------------ hook rail (black cast iron)
  const matIron = new THREE.MeshStandardMaterial({ color: 0x1e1c1b, roughness: 0.6, metalness: 0.35 });
  {
    const hc = canvas(128, 128), hctx = hc.getContext('2d'), hf = new Float32Array(128 * 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) hf[y * 128 + x] = fbm(x / 6, y / 6, 3);
    matIron.normalMap = tex(normalFromHeight(hf, 128, 128, 2.5), false, [3, 3]);
    matIron.normalScale = new THREE.Vector2(0.4, 0.4);
    void hctx;
  }
  const RC = -0.05;                  // rail centre x (shifted left of centre)
  const RW = 0.32;
  const BAR_BOT = 1.650, BAR_H = 0.018, ZW = ZB;   // wall plane
  const ZI = ZW + 0.0035;            // centre plane of the scroll strip
  const iron = [];
  iron.push(rbox(RW, BAR_H, 0.006, 0.0015, RC, BAR_BOT + BAR_H / 2, ZW + 0.003));
  // small rolled ends on the bar
  for (const s of [-1, 1]) iron.push(new THREE.CylinderGeometry(0.0035, 0.0035, BAR_H + 0.004, 10).translate(RC + s * (RW / 2 + 0.001), BAR_BOT + BAR_H / 2, ZW + 0.0035));
  // screws through the bar ends (painted black)
  for (const s of [-1, 1]) iron.push(new THREE.SphereGeometry(0.0042, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(RC + s * (RW / 2 - 0.012), BAR_BOT + BAR_H / 2, ZW + 0.006));
  const strip = (pts2, r = 0.0026, seg) => {
    const curve = new THREE.CatmullRomCurve3(pts2.map(([x, y]) => new THREE.Vector3(x, y, ZI)));
    return new THREE.TubeGeometry(curve, seg || Math.max(12, pts2.length * 3), r, 5, false);
  };
  const spiral = (cx, cy, r0, r1, a0, turns, dir, n = 28) => {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = a0 + dir * turns * Math.PI * 2 * t, r = r0 + (r1 - r0) * t;
      out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return out;
  };
  const YT = BAR_BOT + BAR_H;        // bar top
  const LOOP_TOP = YT + 0.034;
  for (const s of [-1, 1]) {
    const X = (dx) => RC + s * dx;
    const dir = -s;                  // curl direction (clockwise on the right side, mirrored on the left)
    const ang = (a) => (s > 0 ? a : Math.PI - a);
    // one continuous C/S scroll: from the centre finial stem, dipping, rising over the end and
    // curling down and inward into the end volute
    const ecx = 0.137, ecy = YT + 0.019, er0 = 0.0175;
    const sweepPts = [[X(0.0035), LOOP_TOP + 0.006], [X(0.018), LOOP_TOP + 0.003], [X(0.036), YT + 0.030], [X(0.058), YT + 0.025],
      [X(0.080), YT + 0.029], [X(0.102), YT + 0.036], [X(0.122), YT + er0 + 0.019]];
    const vol = spiral(X(ecx), ecy, er0, 0.0035, ang(Math.PI / 2), 1.3, dir, 34);
    iron.push(strip([...sweepPts, ...vol.slice(1)], 0.0025, 90));
    // stem from the bar to the bottom of the volute
    iron.push(strip([[X(ecx), YT - 0.001], [X(ecx), ecy - er0 * 0.62]], 0.0024, 4));
    // stem from the bar up to the low point of the S, with a small inward curl hanging off it
    iron.push(strip([[X(0.058), YT - 0.001], [X(0.058), YT + 0.026]], 0.0023, 6));
    iron.push(new THREE.BoxGeometry(0.0055, 0.006, 0.0068).translate(X(0.058), YT + 0.024, ZI));
    const curl = spiral(X(0.0705), YT + 0.0125, 0.0125, 0.003, ang(Math.PI), 1.15, dir, 26);
    iron.push(strip(curl, 0.0021, 40));
    // small C rising from the bar beside the centre loop, touching the S sweep
    const cc = spiral(X(0.030), YT + 0.0135, 0.0115, 0.0035, ang(-Math.PI * 0.5), 1.05, -dir, 24);
    iron.push(strip([[X(0.030), YT - 0.001], ...cc], 0.0021, 36));
    // collar where the volute stem meets the bar
    iron.push(new THREE.BoxGeometry(0.006, 0.005, 0.0068).translate(X(0.137), YT + 0.003, ZI));
  }
  // centre peak: teardrop loop on a short stem with a ball finial above
  {
    const loop = [];
    for (let i = 0; i <= 30; i++) {
      const a = -Math.PI / 2 + (i / 30) * Math.PI * 2;
      const r = 0.011 * (1 - 0.35 * Math.sin(a));
      loop.push([RC + Math.cos(a) * r * 0.85, YT + 0.026 + Math.sin(a) * r * 1.2]);
    }
    iron.push(strip(loop, 0.0024, 40));
    iron.push(strip([[RC, YT - 0.001], [RC, YT + 0.010]], 0.0026, 4));
    iron.push(strip([[RC, LOOP_TOP - 0.001], [RC, LOOP_TOP + 0.016]], 0.0024, 6));
    iron.push(new THREE.SphereGeometry(0.0052, 12, 8).translate(RC, LOOP_TOP + 0.020, ZI + 0.0005));
  }
  // J hooks under the bar
  const hookX = [-1.5, -0.5, 0.5, 1.5].map((k) => RC + k * 0.076);
  for (const hx of hookX) {
    const pts = [[0, BAR_BOT + 0.006, ZW + 0.004], [0, BAR_BOT - 0.012, ZW + 0.006], [0, BAR_BOT - 0.030, ZW + 0.011], [0, BAR_BOT - 0.042, ZW + 0.020],
      [0, BAR_BOT - 0.047, ZW + 0.033], [0, BAR_BOT - 0.043, ZW + 0.045], [0, BAR_BOT - 0.033, ZW + 0.052], [0, BAR_BOT - 0.022, ZW + 0.054]]
      .map(([x, y, z]) => new THREE.Vector3(hx + x, y, z));
    iron.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.0034, 8, false));
    iron.push(new THREE.SphereGeometry(0.0055, 10, 8).translate(hx, BAR_BOT - 0.019, ZW + 0.054));
    iron.push(new THREE.CylinderGeometry(0.006, 0.0045, 0.008, 10).translate(hx, BAR_BOT + 0.001, ZW + 0.004));
  }
  add(merged(iron), matIron, 'hook_rail');

  // ------------------------------------------------------------------ fabrics
  // crinkled nylon normal map
  const FN = 256, hfab = new Float32Array(FN * FN);
  for (let y = 0; y < FN; y++) for (let x = 0; x < FN; x++) {
    const u = x / FN * Math.PI * 2, v = y / FN * Math.PI * 2;
    const tw = (fx, fy, s) => vnoise(Math.cos(u) * fx + s, Math.sin(u) * fx + Math.cos(v) * fy) * 0.5 + vnoise(Math.sin(v) * fy + s, Math.cos(u) * fx * 0.7 + 3);
    hfab[y * FN + x] = tw(3, 3, 0) * 0.6 + tw(9, 9, 5) * 0.3 + (hash(x, y) * 0.08);
  }
  const fabN = tex(normalFromHeight(hfab, FN, FN, 3.0), false, [5, 8]);
  const matNylon = new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.55, metalness: 0, normalMap: fabN, normalScale: new THREE.Vector2(0.22, 0.22), sheen: 0.35, sheenColor: new THREE.Color(0x30333d), sheenRoughness: 0.55, side: THREE.DoubleSide });
  const matBlack = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.85, metalness: 0, normalMap: fabN, normalScale: new THREE.Vector2(0.5, 0.5), side: THREE.DoubleSide });

  // generic swept soft tube: curve + elliptic cross-section with deformation callback
  function sweep(points, nT, nR, sec, ref = new THREE.Vector3(0, 0, 1)) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const len = curve.getLength();
    const pos = [], uvs = [], idx = [];
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3();
    for (let i = 0; i <= nT; i++) {
      const t = i / nT;
      curve.getPointAt(t, P); curve.getTangentAt(t, T);
      N.copy(ref).addScaledVector(T, -ref.dot(T)).normalize(); B.crossVectors(T, N).normalize();
      for (let j = 0; j <= nR; j++) {
        const th = (j / nR) * Math.PI * 2;
        const [a, b, dn, db, dt] = sec(t, th, t * len);
        const c = Math.cos(th), s = Math.sin(th);
        pos.push(P.x + N.x * (a * c + dn) + B.x * (b * s + db) + T.x * dt,
          P.y + N.y * (a * c + dn) + B.y * (b * s + db) + T.y * dt,
          P.z + N.z * (a * c + dn) + B.z * (b * s + db) + T.z * dt);
        uvs.push(j / nR, t * len * 2);
      }
    }
    for (let i = 0; i < nT; i++) for (let j = 0; j < nR; j++) {
      const a = i * (nR + 1) + j, b = a + nR + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx); g.computeVertexNormals();
    // weld the seam normals
    const nrm = g.attributes.normal;
    for (let i = 0; i <= nT; i++) {
      const a = i * (nR + 1), b = a + nR;
      const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b), l = Math.hypot(x, y, z) || 1;
      nrm.setXYZ(a, x / l, y / l, z / l); nrm.setXYZ(b, x / l, y / l, z / l);
    }
    return g;
  }

  // blob from a sphere: superellipsoid + noise
  function blob(sx, sy, sz, e, amp, freq, seed, wSeg = 36, hSeg = 26, extra) {
    const g = new THREE.SphereGeometry(1, wSeg, hSeg);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const nx = x, ny = y, nz = z;
      x = Math.sign(x) * Math.abs(x) ** e; y = Math.sign(y) * Math.abs(y) ** e; z = Math.sign(z) * Math.abs(z) ** e;
      const n = n3(nx * freq + seed, ny * freq, nz * freq - seed) * 2;
      const k = 1 + amp * n;
      let X = x * sx * k, Y = y * sy * k, Z = z * sz * k;
      if (extra) [X, Y, Z] = extra(X, Y, Z, nx, ny, nz);
      p.setXYZ(i, X, Y, Z);
    }
    g.computeVertexNormals();
    return g;
  }

  // --- (a) black puffer jacket on the rightmost hook
  const HX = hookX[3];
  const hookY = BAR_BOT - 0.040, hookZ = ZW + 0.040;
  const jacketPath = [
    new THREE.Vector3(HX, hookY + 0.01, hookZ - 0.005),
    new THREE.Vector3(HX + 0.03, hookY - 0.07, ZW + 0.085),
    new THREE.Vector3(HX + 0.09, hookY - 0.20, ZW + 0.13),
    new THREE.Vector3(HX + 0.16, 1.33, ZW + 0.15),
    new THREE.Vector3(0.300, 1.215, ZW + 0.135),
    new THREE.Vector3(0.365, 1.08, ZW + 0.12),
    new THREE.Vector3(0.385, 0.92, ZW + 0.115),
    new THREE.Vector3(0.39, 0.775, ZW + 0.11),
  ];
  const jacket = sweep(jacketPath, 110, 44, (t, th, s) => {
    // width (b) across, thickness (a) out from wall
    const top = smooth(0.0, 0.16, t);                    // collar -> shoulders
    const tail = smooth(0.42, 0.66, t);
    let b = 0.035 + top * 0.165 - tail * 0.085;          // 0.20 half-width bulk, 0.115 tail
    let a = 0.025 + top * 0.080 + tail * 0.010;
    // puffer baffles: pinched seams every ~11 cm along the length
    const baff = Math.pow(1 - Math.abs(Math.sin(Math.PI * s / 0.105)), 4);
    const k = 1 - 0.11 * baff * smooth(0.04, 0.12, t);
    // vertical draped folds + lumpy noise
    const fold = 0.012 * Math.sin(th * 4 + t * 7) + 0.008 * Math.sin(th * 9 - t * 13);
    const lump = n3(Math.cos(th) * 1.3 + 4, Math.sin(th) * 1.3, t * 5) * 0.16;
    a *= k * (1 + lump); b *= k * (1 + lump * 0.6);
    // irregular hem at the bottom
    const hem = smooth(0.94, 1.0, t) * (0.03 * Math.sin(th * 3 + 1) + 0.02 * Math.sin(th * 7));
    // flatten the side facing the wall a bit
    const c = Math.cos(th); if (c < 0) a *= 0.75;
    // collar pinch into the hanger loop
    const pinch = smooth(0.0, 0.06, t);
    return [a * (0.35 + 0.65 * pinch), b * (0.3 + 0.7 * pinch), fold * top, 0, hem];
  });
  // sleeve hanging off the shoulder, down in front of the right side
  const sleevePath = [
    new THREE.Vector3(HX + 0.17, 1.47, ZW + 0.13),
    new THREE.Vector3(0.31, 1.37, ZW + 0.20),
    new THREE.Vector3(0.335, 1.22, ZW + 0.25),
    new THREE.Vector3(0.345, 1.08, ZW + 0.232),
    new THREE.Vector3(0.338, 0.97, ZW + 0.222),
  ];
  const sleeve = sweep(sleevePath, 60, 22, (t, th, s) => {
    const baff = Math.pow(1 - Math.abs(Math.sin(Math.PI * s / 0.075)), 5);
    let r = (0.046 - 0.014 * t) * (1 - 0.13 * baff) * (1 + n3(Math.cos(th) * 2, Math.sin(th) * 2, t * 6) * 0.3);
    const cuff = smooth(0.93, 1.0, t);
    r *= 1 - cuff * 0.15;
    return [r * 0.75, r * 0.95, 0, 0, 0];
  });
  // hanger loop
  const loop = new THREE.TorusGeometry(0.012, 0.0022, 6, 16).rotateY(Math.PI / 2).translate(HX, hookY + 0.002, hookZ - 0.006);
  add(merged([jacket, sleeve, loop]), matNylon, 'jacket');

  // --- (c) pile on the cabinet top
  const pile = [];
  // black bag / backpack, rounded upright form, slumped
  const bag = blob(0.115, 0.115, 0.085, 0.55, 0.06, 1.6, 3.1, 34, 24, (x, y, z) => {
    const sl = y < 0 ? 1 + (-y / 0.115) * 0.12 : 1 - (y / 0.115) * 0.12;  // wider at the base
    return [x * sl, y < -0.09 ? -0.09 + (y + 0.09) * 0.3 : y, z * sl + (y > 0 ? -y * 0.15 : 0)];
  });
  bag.rotateY(0.25).rotateZ(0.06).translate(-0.17, H + 0.088, -0.005);
  pile.push(bag);
  // front flap/pocket on the bag
  const pocket = blob(0.075, 0.05, 0.03, 0.6, 0.06, 2.0, 7.7, 20, 14);
  pocket.rotateY(0.25).translate(-0.155, H + 0.055, 0.075);
  pile.push(pocket);
  // carry handle over the top of the bag
  {
    const hp = [[-0.04, 0], [-0.03, 0.035], [0, 0.048], [0.03, 0.035], [0.042, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    const hg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 16, 0.008, 7, false);
    hg.rotateY(0.25 + 0.2).rotateZ(-0.15).translate(-0.175, H + 0.19, -0.01);
    pile.push(hg);
    const strapPts = [[-0.24, H + 0.17, 0.02], [-0.27, H + 0.08, 0.06], [-0.255, H + 0.03, 0.105], [-0.20, H + 0.035, 0.12]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    pile.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strapPts), 20, 0.009, 6, false).scale(1, 1, 1));
  }
  add(merged(pile), matBlack, 'bag');

  // crumpled dark fabric heap, right of the bag, merging into the jacket
  const heap = blob(0.16, 0.075, 0.11, 0.85, 0.13, 2.0, 11.3, 44, 28, (x, y, z, nx, ny, nz) => {
    const f = 0.010 * Math.sin(nx * 8 + nz * 4) + 0.006 * Math.sin(nz * 11 - nx * 3);
    return [x, Math.max(y + f, -0.06), z];
  });
  heap.rotateY(-0.15).translate(0.09, H + 0.06, 0.0);
  const heap2 = blob(0.09, 0.06, 0.08, 0.8, 0.15, 2.2, 19.1, 28, 20);
  heap2.rotateZ(0.3).translate(0.225, H + 0.05, 0.035);
  add(merged([heap, heap2]), matNylon, 'heap');

  // --- (b) translucent carrier bag with a pink item inside, on a middle hook
  const BX = hookX[2];
  const matPlastic = new THREE.MeshPhysicalMaterial({ color: 0x9fb889, roughness: 0.3, metalness: 0, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, clearcoat: 0.3 });
  const carrier = blob(0.085, 0.11, 0.055, 0.85, 0.14, 2.4, 23.7, 48, 36, (x, y, z, nx, ny, nz) => {
    const top = smooth(0.2, 1.0, ny);
    const crease = 1 - 0.07 * Math.abs(Math.sin(ny * 8 + nx * 3 + nz * 2)) - 0.05 * Math.abs(Math.sin(nx * 6 - ny * 4));
    return [x * (1 - 0.65 * top) * crease, y, z * (1 - 0.5 * top) * crease];
  });
  carrier.rotateZ(-0.12).translate(BX + 0.012, BAR_BOT - 0.155, ZW + 0.075);
  const bagHandles = [];
  for (const s of [-1, 1]) {
    const hp = [[BX + s * 0.035, BAR_BOT - 0.075, ZW + 0.07 + s * 0.006], [BX + s * 0.018, BAR_BOT - 0.04, ZW + 0.058], [BX, BAR_BOT - 0.028, ZW + 0.05], [BX - s * 0.004, BAR_BOT - 0.036, ZW + 0.045]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    bagHandles.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 12, 0.004, 5, false));
  }
  add(merged([carrier, ...bagHandles]), matPlastic, 'carrier_bag').renderOrder = 2;
  const matPink = new THREE.MeshStandardMaterial({ color: 0xd98aa6, roughness: 0.85, metalness: 0 });
  const pink = blob(0.06, 0.065, 0.035, 0.8, 0.18, 3.0, 5.5, 22, 16);
  pink.translate(BX + 0.018, BAR_BOT - 0.185, ZW + 0.075);
  add(prep(pink), matPink, 'pink_item');

  return group;
}
