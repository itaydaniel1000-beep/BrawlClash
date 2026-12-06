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
  const PLINTH_H = 0.068, GAP = 0.0035;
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
  mctx.fillStyle = '#eee8dc'; mctx.fillRect(0, 0, TW, TH);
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
  // gentle top-to-bottom tonal fall-off and contact shading at each gap
  {
    const g = mctx.createLinearGradient(0, 0, 0, TH);
    g.addColorStop(0, 'rgba(255,250,240,0.05)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(70,60,50,0.06)');
    mctx.fillStyle = g; mctx.fillRect(0, 0, TW, TH);
    for (let i = 0; i < 3; i++) {
      const yb = frontY[i], yt = yb + FH;
      // shadow cast downward by the proud front above onto this front's top edge
      if (i < 2) { const a = mctx.createLinearGradient(0, pxY(yt), 0, pxY(yt - 0.016)); a.addColorStop(0, 'rgba(60,50,40,0.20)'); a.addColorStop(1, 'rgba(60,50,40,0)'); mctx.fillStyle = a; mctx.fillRect(0, pxY(yt), TW, pxY(yt - 0.016) - pxY(yt)); }
      // occlusion at this front's lower edge
      const b = mctx.createLinearGradient(0, pxY(yb), 0, pxY(yb + 0.010)); b.addColorStop(0, 'rgba(60,50,40,0.16)'); b.addColorStop(1, 'rgba(60,50,40,0)'); mctx.fillStyle = b; mctx.fillRect(0, pxY(yb + 0.010), TW, pxY(yb) - pxY(yb + 0.010));
    }
    // recessed plinth: darker, shaded under the bottom flap's overhang, dirtier toward the floor
    const p = mctx.createLinearGradient(0, pxY(PLINTH_H), 0, pxY(0));
    p.addColorStop(0, 'rgba(50,42,34,0.34)'); p.addColorStop(0.3, 'rgba(60,52,44,0.14)'); p.addColorStop(0.8, 'rgba(70,62,52,0.06)'); p.addColorStop(1, 'rgba(50,44,36,0.14)');
    mctx.fillStyle = p; mctx.fillRect(0, pxY(PLINTH_H + 0.002), TW, pxY(0) - pxY(PLINTH_H + 0.002));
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
  const matCarcass = new THREE.MeshStandardMaterial({ color: 0xe6dfd1, roughness: 0.52, metalness: 0, normalMap: peelN, normalScale: new THREE.Vector2(0.05, 0.05) });
  const matShadow = new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 1.0, metalness: 0 });

  // ------------------------------------------------------------------ carcass
  const carc = [];
  // side panels (front edge banding shows as a hairline beside the fronts)
  carc.push(rbox(SIDE, H - TOP_T, ZC - ZB, 0.002, -W / 2 + SIDE / 2, (H - TOP_T) / 2, (ZC + ZB) / 2));
  carc.push(rbox(SIDE, H - TOP_T, ZC - ZB, 0.002, W / 2 - SIDE / 2, (H - TOP_T) / 2, (ZC + ZB) / 2));
  // top panel, 3 mm front overhang, softened banded edges
  carc.push(rbox(W + 0.008, TOP_T, D + 0.006, 0.0022, 0, H - TOP_T / 2, 0.003));
  // back hardboard (just visible edge from the back view)
  carc.push(box(W - 0.006, H - TOP_T - 0.004, 0.003, 0, (H - TOP_T) / 2, ZB + 0.0015));
  add(merged(carc), matCarcass, 'carcass');

  // dark interior seen through the gaps between the fronts / above the plinth
  add(merged([box(W - 2 * SIDE, H - TOP_T - 0.01, 0.004, 0, (H - TOP_T) / 2, ZC - 0.006),
    box(W - 2 * SIDE, 0.004, 0.02, 0, PLINTH_H + 0.0015, ZC - 0.014)]), matShadow, 'interior');

  // fronts + plinth (textured melamine, planar UV)
  const fronts = [];
  const plinth = rbox(W - 2 * SIDE + 0.002, PLINTH_H, 0.016, 0.0015, 0, PLINTH_H / 2, ZF - 0.012 - 0.008);
  const plinthGeo = planarUV(prep(plinth));
  const tilts = [0.0055, 0.0068, 0.0048];        // top of each flap leans out ~1 mm
  const rolls = [0.0005, -0.0028, 0.0009];       // middle flap droops ~1 mm on one side
  const frontCentres = [];
  for (let i = 0; i < 3; i++) {
    const g = rbox(FW, FH, FT, 0.0022, 0, FH / 2, -FT / 2);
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
  // recessed kick plinth: same board, sits in the shadow of the bottom flap's overhang
  const matPlinth = matFront.clone(); matPlinth.color.set(0xd6cfc1);
  add(plinthGeo, matPlinth, "plinth");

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
    matIron.normalScale = new THREE.Vector2(0.7, 0.7);
    // forged / powder-coat mottling: slightly lighter worn highs, glossier rubbed spots
    const ic = canvas(128, 128), ix = ic.getContext('2d'), ii = ix.createImageData(128, 128);
    const rc = canvas(128, 128), rx = rc.getContext('2d'), ri = rx.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const n = fbm(x / 9, y / 9, 4), sp = hash(x * 5, y * 3);
      const v = 28 + (n - 0.5) * 16 + (sp > 0.985 ? 22 : 0), k = (y * 128 + x) * 4;
      ii.data[k] = v; ii.data[k + 1] = v * 0.96; ii.data[k + 2] = v * 0.93; ii.data[k + 3] = 255;
      const r = 150 + (n - 0.5) * 90; ri.data[k] = ri.data[k + 1] = ri.data[k + 2] = r; ri.data[k + 3] = 255;
    }
    ix.putImageData(ii, 0, 0); rx.putImageData(ri, 0, 0);
    matIron.map = tex(ic, true, [4, 2]); matIron.color.set(0xffffff);
    matIron.roughnessMap = tex(rc, false, [4, 2]); matIron.roughness = 1.0;
    void hctx;
  }
  const RC = -0.065;                  // rail centre x (shifted left of centre)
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
  const hookX = [-1.5, -0.5, 0.5, 1.5].map((k) => RC + k * 0.074);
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
  // matte wool / cotton-twill: fine diagonal twill + soft wrinkle field (tileable)
  const FN = 256, hfab = new Float32Array(FN * FN);
  for (let y = 0; y < FN; y++) for (let x = 0; x < FN; x++) {
    const u = x / FN * Math.PI * 2, v = y / FN * Math.PI * 2;
    const tw = (fx, fy, s) => vnoise(Math.cos(u) * fx + s, Math.sin(u) * fx + Math.cos(v) * fy) * 0.5 + vnoise(Math.sin(v) * fy + s, Math.cos(u) * fx * 0.7 + 3);
    const twill = 0.5 + 0.5 * Math.sin(((x + y) % 8) / 8 * Math.PI * 2);
    hfab[y * FN + x] = tw(2, 2, 0) * 0.5 + tw(6, 6, 5) * 0.2 + twill * 0.10 + hash(x, y) * 0.06;
  }
  const fabN = tex(normalFromHeight(hfab, FN, FN, 2.2), false, [6, 6]);
  // colour map: very dark charcoal with slight fibre mottling and lint
  const fabCol = (base, w = 256) => {
    const c = canvas(w, w), x2 = c.getContext('2d'), img = x2.createImageData(w, w), d = img.data;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const n = (fbm(x / 24, y / 24, 3) - 0.5) * 7 + (hash(x * 3, y * 7) - 0.5) * 5;
      const i = (y * w + x) * 4; d[i] = base[0] + n; d[i + 1] = base[1] + n; d[i + 2] = base[2] + n * 1.1; d[i + 3] = 255;
    }
    x2.putImageData(img, 0, 0);
    for (let k = 0; k < 90; k++) { x2.fillStyle = `rgba(150,150,155,${0.05 + hash(k, 77) * 0.08})`; x2.fillRect(hash(k, 1) * w, hash(k, 2) * w, 1 + hash(k, 3) * 2, 1); }
    return tex(c, true, [6, 6]);
  };
  const matCoatA = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: fabCol([24, 24, 27]), roughness: 0.9, metalness: 0, normalMap: fabN, normalScale: new THREE.Vector2(0.35, 0.35), sheen: 0.5, sheenColor: new THREE.Color(0x2a2b30), sheenRoughness: 0.8, side: THREE.DoubleSide });
  const matCoatB = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: fabCol([19, 19, 22]), roughness: 0.82, metalness: 0, normalMap: fabN, normalScale: new THREE.Vector2(0.25, 0.25), sheen: 0.35, sheenColor: new THREE.Color(0x303440), sheenRoughness: 0.6, side: THREE.DoubleSide });
  const matBlack = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: fabCol([22, 22, 22]), roughness: 0.88, metalness: 0, normalMap: fabN, normalScale: new THREE.Vector2(0.45, 0.45), sheen: 0.3, sheenColor: new THREE.Color(0x2a2a2a), sheenRoughness: 0.8, side: THREE.DoubleSide });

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
        uvs.push(j / nR * 0.4, t * len);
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
    weldSeam(g, nT, nR);
    return g;
  }
  function weldSeam(g, nRows, nR) {
    const nrm = g.attributes.normal;
    for (let i = 0; i <= nRows; i++) {
      const a = i * (nR + 1), b = a + nR;
      const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b), l = Math.hypot(x, y, z) || 1;
      nrm.setXYZ(a, x / l, y / l, z / l); nrm.setXYZ(b, x / l, y / l, z / l);
    }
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

  // Hanging coat: horizontal cross-sections stacked down from the hook. The back is flattened
  // against the wall (or the coat behind), the front carries long vertical drape folds, the
  // hem closes with a rounded edge and a gentle wave. `deform` lets the part that lands on the
  // cabinet top pile up there instead of passing through it.
  function coat(o) {
    const nV = o.nV, nT = o.nT, pos = [], uvs = [], idx = [];
    for (let i = 0; i <= nV; i++) {
      const v = i / nV;
      for (let j = 0; j <= nT; j++) {
        const th = (j / nT) * Math.PI * 2 - Math.PI;     // seam at the back centre
        const s = Math.sin(th), c = Math.cos(th);
        const Lx = o.lx(v), Rx = o.rx(v), W = (Rx - Lx) / 2, xc = (Rx + Lx) / 2;
        let D = o.d(v, s), DB = o.db;
        // rounded hem
        const k = v > o.v0 ? Math.sqrt(Math.max(0, 1 - ((v - o.v0) / (1 - o.v0)) ** 2)) : 1;
        D = 0.004 + (D - 0.004) * k; DB = 0.002 + (DB - 0.002) * k;
        const deep = smooth(0.12, 1.0, v);
        const fan = 0.7 + 0.3 * v;
        let fold = o.fold * deep * (0.5 * Math.sin(s * Math.PI * o.f1 * fan + o.seed) + 0.3 * Math.sin(s * Math.PI * o.f2 * fan + o.seed * 2.1 + v * 1.5) + 0.2 * Math.sin(s * Math.PI * 11 * fan + o.seed * 0.7 - v * 3));
        if (o.plk !== undefined) fold += smooth(0.08, 0.2, v) * (-0.007 * Math.exp(-(((s - o.plk) / 0.05) ** 2)) + 0.004 * smooth(o.plk - 0.02, o.plk + 0.06, s));
        const lump = n3(s * 2 + o.seed, v * 4, o.seed) * 0.25;
        let x = xc + W * s * (1 + 0.03 * Math.sin(v * 9 + o.seed)) + (c > 0 ? 0 : 0);
        let z = o.zb + DB;
        if (c >= 0) z += (D * (1 + lump) + fold) * Math.pow(c, 0.6);
        else z += DB * c;
        // sloping shoulders + wavy hem
        let y = o.yTop - v * o.L;
        y -= o.shoulder * s * s * smooth(0.0, 0.25, v) * (1 - smooth(0.25, 0.5, v));
        y -= (o.hem1 * Math.sin(s * Math.PI * 1.6 + o.seed) + o.hem2 * Math.sin(s * Math.PI * 4.3 + o.seed * 3)) * v ** 4;
        if (o.deform) [x, y, z] = o.deform(x, y, z, s, c, v);
        pos.push(x, y, z);
        uvs.push(j / nT * 0.9, v * o.L);
      }
    }
    for (let i = 0; i < nV; i++) for (let j = 0; j < nT; j++) {
      const a = i * (nT + 1) + j, b = a + nT + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx); g.computeVertexNormals(); weldSeam(g, nV, nT);
    return g;
  }

  const HX = hookX[3];                     // rightmost hook
  const hookY = BAR_BOT - 0.038, hookZ = ZW + 0.040;
  const XR = W / 2 + 0.004;                // cabinet top's right edge (with overhang)
  // fabric that would sink into the cabinet top piles up on it and slides a little forward
  // the part below the top surface is laid forward over the top and folded back on itself
  // (accordion), its thickness turning into height: a crumpled pile resting on the board
  const pileOnTop = (zb, Lz) => (x, y, z) => {
    const floor = H + 0.004;
    if (y < floor && x < XR - 0.004) {
      const drop = floor - y, t = Math.max(0, z - zb);
      // tucked under the crumpled heap modelled separately below
      return [x, floor + 0.002 + t * 0.4, zb + 0.008 + Math.min(drop, Lz) * 0.55 + t * 0.3];
    }
    if (y < floor && x < XR + 0.012) return [XR + 0.012 + (x - XR + 0.004) * 0.15, y, z];
    return [x, y, z];
  };

  // --- (a1) rear coat: long, narrow, hangs flat against the wall past the cabinet's right side
  const coatB = coat({
    nV: 64, nT: 44, yTop: hookY + 0.022, L: hookY + 0.022 - 0.735, v0: 0.975, zb: ZW + 0.002, db: 0.006,
    lx: (v) => HX - 0.004 + (0.296 - HX) * smooth(0.0, 0.45, v),
    rx: (v) => HX + 0.022 + (0.462 - HX) * Math.pow(smooth(0.0, 0.32, v), 0.8),
    d: (v) => 0.008 + 0.034 * smooth(0.0, 0.15, v),
    fold: 0.010, f1: 2.2, f2: 5.1, seed: 4.3, shoulder: 0.02, hem1: 0.012, hem2: 0.005,
    deform: pileOnTop(ZW + 0.002, 0.12),
  });
  add(coatB, matCoatB, 'coat_rear');

  // --- (a2) front coat: wider, partly piled on the cabinet's top-right, falls down the right side
  const ZA = ZW + 0.034;
  const coatA = coat({
    nV: 70, nT: 52, yTop: hookY + 0.030, L: hookY + 0.030 - 0.800, v0: 0.972, zb: ZA, db: 0.012,
    lx: (v) => HX - 0.012 - 0.022 * smooth(0.02, 0.2, v) + 0.01 * smooth(0.3, 0.6, v),
    rx: (v) => HX + 0.014 + (0.438 - HX) * Math.pow(smooth(0.0, 0.34, v), 0.75),
    d: (v, s) => (0.012 + 0.050 * smooth(0.0, 0.18, v)) * (1 - 0.25 * s * s),
    fold: 0.024, f1: 2.7, f2: 6.3, seed: 1.7, plk: 0.25, shoulder: 0.012, hem1: 0.018, hem2: 0.007,
    deform: pileOnTop(ZA, 0.17),
  });
  // hanging sleeve down the front of the coat's right half, beside the cabinet
  const sleevePath = [
    new THREE.Vector3(0.388, 1.42, ZA + 0.025),
    new THREE.Vector3(0.392, 1.28, ZA + 0.064),
    new THREE.Vector3(0.386, 1.10, ZA + 0.068),
    new THREE.Vector3(0.378, 0.95, ZA + 0.062),
  ];
  const sleeve = sweep(sleevePath, 40, 18, (t, th) => {
    let r = (0.050 - 0.014 * t);
    const fold = 0.004 * Math.sin(th * 3 + 1.2 + t * 4) + 0.003 * Math.sin(th * 7 - t * 9) + 0.004 * n3(Math.cos(th), Math.sin(th), t * 8);
    const cap = t > 0.96 ? Math.sqrt(Math.max(0, 1 - ((t - 0.96) / 0.04) ** 2)) : 1;
    const r0 = smooth(0.0, 0.18, t) * 0.85 + 0.15;
    r = (r + fold) * Math.max(0.15, Math.min(cap, r0));
    return [r * 0.32, r * (1 + 0.12 * smooth(0.86, 0.93, t) * (1 - smooth(0.95, 0.99, t))), 0, 0, 0];
  });
  // hanger loop over the hook (fabric tape)
  const loopA = new THREE.TorusGeometry(0.013, 0.0024, 6, 16).rotateY(Math.PI / 2).translate(HX, hookY + 0.004, hookZ - 0.008);
  // collar roll gathered under the hook
  const collar = blob(0.032, 0.024, 0.03, 0.9, 0.12, 2.5, 8.1, 20, 14).translate(HX + 0.010, hookY - 0.010, ZA + 0.022);
  // hood hanging down the back of the collar, folded forward
  const hood = blob(0.055, 0.085, 0.032, 0.8, 0.14, 2.2, 14.2, 28, 22, (x, y, z, nx, ny, nz) => {
    const tip = smooth(-0.2, 1, ny);
    return [x * (1 - 0.45 * tip) + 0.012 * Math.sin(ny * 5), y, z * (1 - 0.3 * tip) + (nz > 0 ? 0.008 * Math.sin(nx * 8 + ny * 3) : 0)];
  }).rotateZ(-0.35).translate(HX + 0.045, hookY - 0.085, ZA + 0.055);
  const pileA = blob(0.135, 0.05, 0.10, 0.75, 0.14, 2.2, 31.7, 46, 26, (x, y, z, nx, ny, nz) => {
    const up = ny > -0.2 ? 1 : 0;
    const ridge = 0.016 * Math.sin(nx * 7.5 + nz * 3.2 + 0.6) + 0.010 * Math.sin(nz * 9.0 - nx * 4.1) + 0.006 * Math.sin(nx * 17 + nz * 11);
    const rise = 0.02 * smooth(0.0, 1.0, nx) * smooth(-0.8, 0.2, -nz);   // climbs into the hanging part
    return [x, Math.max(y + (ridge + rise) * up * smooth(-0.4, 0.6, ny), -0.046), z];
  }).rotateY(0.12).translate(0.165, H + 0.050, -0.012);
  add(merged([coatA, sleeve, loopA, collar, hood, pileA]), matCoatA, 'coat_front');

  // --- (c) pile on the cabinet top
  // slouched black tote / shoulder bag on the left half: flat-bottomed, sagging, matte
  const bag = blob(0.105, 0.085, 0.095, 0.6, 0.07, 1.7, 3.1, 36, 24, (x, y, z, nx, ny, nz) => {
    const base = -0.085 + 0.004;
    let Y = y;
    if (Y < base + 0.02) Y = base + (Y - base) * 0.2 + 0.016;          // flat, spread base
    const sag = Y > 0 ? 1 - 0.35 * (Y / 0.085) : 1 + 0.10 * (-Y / 0.085);  // slumps outwards at the bottom
    const dent = 0.012 * Math.exp(-((nx - 0.1) ** 2 + (nz) ** 2) * 6) * (ny > 0 ? 1 : 0);
    return [x * sag, Y - dent - (ny > 0.5 ? 0.012 * Math.sin(nx * 6) : 0), z * sag];
  });
  bag.rotateY(0.18).translate(-0.175, H + 0.081, -0.012);
  const pile = [bag];
  // folded-over top flap
  const flap = blob(0.09, 0.012, 0.06, 0.7, 0.10, 2.5, 6.6, 22, 10, (x, y, z) => [x, y - 0.25 * (z / 0.06) ** 2 * 0.06, z]);
  flap.rotateY(0.18).rotateX(0.35).translate(-0.17, H + 0.135, 0.050);
  pile.push(flap);
  // flat shoulder strap lying across the top and spilling over the front-left
  {
    const sp = [[-0.10, H + 0.155, -0.05], [-0.16, H + 0.165, -0.02], [-0.24, H + 0.135, 0.02], [-0.275, H + 0.06, 0.06], [-0.265, H + 0.012, 0.10], [-0.20, H + 0.009, 0.118], [-0.13, H + 0.03, 0.10]]
      .map(([x, y, z]) => new THREE.Vector3(x, y, z));
    pile.push(sweep(sp, 40, 8, () => [0.003, 0.014, 0, 0, 0], new THREE.Vector3(0, 1, 0)));
  }
  add(merged(pile), matBlack, 'bag');

  // crumpled dark fabric (folded scarf / hoodie) between the bag and the coat
  const heap = blob(0.06, 0.042, 0.08, 0.8, 0.16, 2.3, 11.3, 34, 20, (x, y, z, nx, ny, nz) => {
    const f = 0.008 * Math.sin(nx * 7 + nz * 3) + 0.005 * Math.sin(nz * 10 - nx * 4);
    return [x, Math.max(y + f * (ny > 0 ? 1 : 0), -0.038), z];
  });
  heap.rotateY(-0.3).translate(-0.02, H + 0.040, 0.01);
  add(heap, matCoatB, 'heap');

  // --- (b) green carrier bag with a pink item showing, on a middle hook (clear of the coats)
  const BX = hookX[2];
  const bagPlastic = (() => {
    const w = 256, c = canvas(w, w), x2 = c.getContext('2d');
    x2.fillStyle = '#a3b78f'; x2.fillRect(0, 0, w, w);
    const img = x2.getImageData(0, 0, w, w), d = img.data;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const n = (fbm(x / 30, y / 50, 3) - 0.5) * 16 + (Math.abs(Math.sin((x * 0.3 + y * 0.1) / 9 + fbm(x / 25, y / 25) * 5)) < 0.08 ? -10 : 0);
      const i = (y * w + x) * 4; d[i] += n; d[i + 1] += n; d[i + 2] += n * 0.9;
    }
    x2.putImageData(img, 0, 0);
    return tex(c, true);
  })();
  const crinkle = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) crinkle[y * 128 + x] = Math.abs(fbm(x / 9, y / 9, 4) - 0.5) * 2;
  const matPlastic = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: bagPlastic, roughness: 0.42, metalness: 0, normalMap: tex(normalFromHeight(crinkle, 128, 128, 1.5), false, [1, 1]), normalScale: new THREE.Vector2(0.15, 0.15), clearcoat: 0.25, clearcoatRoughness: 0.4, side: THREE.DoubleSide });
  const carrier = blob(0.062, 0.105, 0.045, 0.85, 0.07, 1.6, 23.7, 40, 30, (x, y, z, nx, ny, nz) => {
    const top = smooth(0.25, 1.0, ny);
    const crease = 1 - 0.05 * Math.abs(Math.sin(ny * 6 + nx * 2 + nz * 2)) - 0.03 * Math.abs(Math.sin(nx * 5 - ny * 3));
    return [x * (1 - 0.6 * top) * crease, y, z * (1 - 0.55 * top) * crease];
  });
  const BCY = BAR_BOT - 0.165, BCZ = ZW + 0.062;
  carrier.rotateZ(-0.05).translate(BX, BCY, BCZ);
  const bagHandles = [];
  for (const s of [-1, 1]) {
    const hp = [[BX + s * 0.026, BCY + 0.085, BCZ + s * 0.004], [BX + s * 0.016, BAR_BOT - 0.04, ZW + 0.052], [BX, BAR_BOT - 0.026, ZW + 0.050], [BX - s * 0.004, BAR_BOT - 0.034, ZW + 0.045]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    bagHandles.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 12, 0.0045, 5, false).scale(1, 1, 1));
  }
  add(merged([carrier, ...bagHandles]), matPlastic, 'carrier_bag');
  // pink knitted item bunched in the opening and bulging out of the bag's front
  const matPink = new THREE.MeshPhysicalMaterial({ color: 0xd98aa6, roughness: 0.92, metalness: 0, sheen: 0.6, sheenColor: new THREE.Color(0xf0b8c8), sheenRoughness: 0.7, normalMap: fabN, normalScale: new THREE.Vector2(0.6, 0.6) });
  const pink = blob(0.036, 0.034, 0.026, 0.85, 0.2, 3.0, 5.5, 22, 16);
  pink.translate(BX + 0.003, BCY + 0.064, BCZ + 0.012);
  add(prep(pink), matPink, 'pink_item');

  return group;
}
