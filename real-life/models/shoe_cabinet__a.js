// Entry-corner tilt-out shoe cabinet: white melamine flat-pack carcass with three full-overlay
// flip-down fronts (satin-nickel bar pulls), a recessed kick plinth and a separate top board with a
// small overhang. Above it, a black Victorian scroll-crest hook rail with four J hooks. Two long
// matte dark coats hang from the rightmost hook flat against the wall: their upper bodies settle
// on the back-right of the cabinet top and their tails fall down past the cabinet's right side.
// A green carrier bag with a pink item in it hangs from the second hook, and a slouched black bag
// lies on the left half of the top.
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
  const SIDE = 0.016, TOP_T = 0.018, TOP_OH = 0.006, TOP_SOH = 0.004;
  const PLINTH_H = 0.068, GAP = 0.004;
  const FW = W - 0.003;              // fronts leave a 1.5 mm sliver of side edge banding
  const Y0F = PLINTH_H + 0.004;      // bottom of the lowest front
  const Y1F = H - TOP_T - 0.003;     // top of the highest front
  const FH = (Y1F - Y0F - 2 * GAP) / 3;
  const frontY = [0, 1, 2].map((i) => Y0F + i * (FH + GAP));   // bottom edge of each front
  const HT = H;                      // top surface height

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
  // tileable value-noise height field
  const tileNoise = (N, scales) => {
    const out = new Float32Array(N * N);
    for (const [s, w] of scales) {
      const P = Math.round(N / s);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / s, fy = y / s, xi = Math.floor(fx), yi = Math.floor(fy), tx = fx - xi, ty = fy - yi;
        const ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
        const hh = (a, b) => hash(((a % P) + P) % P + s * 131, ((b % P) + P) % P - s * 71);
        const a = hh(xi, yi), b = hh(xi + 1, yi), c = hh(xi, yi + 1), d = hh(xi + 1, yi + 1);
        out[y * N + x] += w * (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy);
      }
    }
    return out;
  };
  const prep = (g, keepColor) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && !(keepColor && k === 'color')) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (keepColor && !g.attributes.color) { const a = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    return g;
  };
  const merged = (list, keepColor) => mergeGeometries(list.map((g) => prep(g, keepColor)), false);
  const add = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const rbox = (w, h, d, r, x, y, z, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, r).translate(x, y, z);
  const paint = (g, f) => {    // per-vertex colour from a function of position
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const v = f(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = v[0]; c[i * 3 + 1] = v[1]; c[i * 3 + 2] = v[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  };

  // planar UV over the cabinet front: u = x across W, v = y across H
  const planarUV = (g) => {
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + W / 2) / W, p.getY(i) / H);
    uv.needsUpdate = true; return g;
  };

  // ------------------------------------------------------------------ melamine textures
  const TW = 512, TH = 1280;
  const pxX = (x) => (x + W / 2) / W * TW, pxY = (y) => (1 - y / H) * TH;
  const melC = canvas(TW, TH), mctx = melC.getContext('2d');
  mctx.fillStyle = '#f0e9dc'; mctx.fillRect(0, 0, TW, TH);
  // tonal unevenness + overhead-light falloff (about 8 % darker toward the floor)
  {
    const img = mctx.getImageData(0, 0, TW, TH), d = img.data;
    for (let y = 0; y < TH; y++) {
      const yy = 1 - y / TH, fall = 0.925 + 0.075 * Math.pow(yy, 0.8);
      for (let x = 0; x < TW; x++) {
        const n = (fbm(x / 90, y / 90, 3) - 0.5) * 5 + (hash(x, y) - 0.5) * 2.0;
        const i = (y * TW + x) * 4;
        d[i] = d[i] * fall + n; d[i + 1] = d[i + 1] * fall + n; d[i + 2] = d[i + 2] * fall * 0.995 + n * 1.1;
      }
    }
    mctx.putImageData(img, 0, 0);
  }
  const blot = (x, y, rx, ry, col, a) => {
    mctx.save(); mctx.translate(pxX(x), pxY(y)); mctx.scale(rx / W * TW, ry / H * TH);
    const g = mctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
    mctx.fillStyle = g; mctx.beginPath(); mctx.arc(0, 0, 1, 0, Math.PI * 2); mctx.fill(); mctx.restore();
  };
  const band = (y0, y1, a0, a1, col = '60,52,44') => {   // vertical gradient strip across the width
    const g = mctx.createLinearGradient(0, pxY(y0), 0, pxY(y1));
    g.addColorStop(0, `rgba(${col},${a0})`); g.addColorStop(1, `rgba(${col},${a1})`);
    mctx.fillStyle = g; mctx.fillRect(0, Math.min(pxY(y0), pxY(y1)), TW, Math.abs(pxY(y1) - pxY(y0)) + 0.5);
  };
  // plinth: recessed and in shade under the bottom flap
  band(0, PLINTH_H, 0.22, 0.34);
  band(PLINTH_H - 0.012, PLINTH_H, 0.0, 0.30);
  for (let i = 0; i < 3; i++) {
    const yb = frontY[i], yt = yb + FH, yh = yt - 0.048;
    // contact shade along the gaps: under each front the gap is a dark slot; the front below
    // catches a hairline highlight on its banded top edge and then a short soft shadow
    band(yb, yb + 0.006, 0.34, 0.0);
    band(yt - 0.0035, yt - 0.0015, 0.0, 0.14);
    mctx.fillStyle = 'rgba(255,252,244,0.55)'; mctx.fillRect(0, pxY(yt), TW, 1.2);
    // finger smudges under / around the pull
    blot(0.0, yh - 0.012, 0.11, 0.035, '120,112,100', 0.10);
    for (let k = 0; k < 6; k++) blot((hash(i, k) - 0.5) * 0.16, yh - 0.02 - hash(k, i + 7) * 0.03, 0.012 + hash(k, i) * 0.01, 0.01, '110,100,90', 0.07);
    // soft handle stand-off shadow just under the bar
    blot(0.0, yh - 0.016, 0.085, 0.010, '70,62,54', 0.16);
    // lower corners greyer (pushed shut with knees / feet)
    blot(-W / 2 + 0.03, yb + 0.03, 0.08, 0.06, '120,112,100', 0.07);
    blot(W / 2 - 0.03, yb + 0.03, 0.08, 0.06, '120,112,100', 0.06);
    // edge banding slightly yellowed toward the corners
    mctx.strokeStyle = 'rgba(200,180,130,0.20)'; mctx.lineWidth = 1.5;
    mctx.strokeRect(pxX(-FW / 2) + 1, pxY(yt) + 1, (FW / W) * TW - 2, (FH / H) * TH - 2);
    for (const [cx, cy] of [[-FW / 2, yb], [FW / 2, yb], [-FW / 2, yt], [FW / 2, yt]]) blot(cx, cy, 0.025, 0.025, '190,165,110', 0.18);
  }
  // shoe scuffs on the plinth
  mctx.lineCap = 'round';
  for (let k = 0; k < 16; k++) {
    const x = (hash(k, 3) - 0.5) * 0.52, y = 0.010 + hash(k, 9) * 0.035, l = 0.006 + hash(k, 5) * 0.03;
    mctx.strokeStyle = `rgba(70,62,54,${0.05 + hash(k, 1) * 0.09})`; mctx.lineWidth = 1 + hash(k, 2) * 1.6;
    mctx.beginPath(); mctx.moveTo(pxX(x), pxY(y)); mctx.lineTo(pxX(x + l), pxY(y + (hash(k, 4) - 0.5) * 0.006)); mctx.stroke();
  }
  blot(0.05, 0.022, 0.3, 0.02, '100,90,80', 0.12);
  // tiny chip on the plinth's bottom-left corner
  mctx.fillStyle = 'rgba(150,130,100,0.6)'; mctx.beginPath(); mctx.moveTo(pxX(-W / 2 + 0.002), pxY(0.0)); mctx.lineTo(pxX(-W / 2 + 0.012), pxY(0.0)); mctx.lineTo(pxX(-W / 2 + 0.002), pxY(0.008)); mctx.fill();

  // roughness: ~0.5, smudges a touch glossier
  const roughC = canvas(TW / 2, TH / 2), rctx = roughC.getContext('2d');
  {
    const img = rctx.createImageData(TW / 2, TH / 2), d = img.data;
    for (let y = 0; y < TH / 2; y++) for (let x = 0; x < TW / 2; x++) {
      const v = 128 + (fbm(x / 20, y / 20, 3) - 0.5) * 22;
      const i = (y * TW / 2 + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    rctx.putImageData(img, 0, 0);
  }
  // orange-peel normal map (tileable)
  const NP = 256;
  const peelN = tex(normalFromHeight(tileNoise(NP, [[4, 0.6], [8, 0.4]]), NP, NP, 1.0), false, [6, 12]);

  const matFront = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: tex(melC, true), roughness: 1.04, roughnessMap: tex(roughC, false),
    normalMap: peelN, normalScale: new THREE.Vector2(0.07, 0.07), metalness: 0.0,
  });
  const matCarcass = new THREE.MeshStandardMaterial({ color: 0xe9e1d2, roughness: 0.52, metalness: 0, normalMap: peelN, normalScale: new THREE.Vector2(0.05, 0.05) });
  const matTop = new THREE.MeshStandardMaterial({ color: 0xece5d7, roughness: 0.48, metalness: 0, normalMap: peelN, normalScale: new THREE.Vector2(0.05, 0.05) });
  const matShadow = new THREE.MeshStandardMaterial({ color: 0x1f1c19, roughness: 0.95, metalness: 0 });

  // ------------------------------------------------------------------ carcass
  const carc = [];
  carc.push(rbox(SIDE, H - TOP_T, ZC - ZB, 0.0015, -W / 2 + SIDE / 2, (H - TOP_T) / 2, (ZC + ZB) / 2));
  carc.push(rbox(SIDE, H - TOP_T, ZC - ZB, 0.0015, W / 2 - SIDE / 2, (H - TOP_T) / 2, (ZC + ZB) / 2));
  // back hardboard (edge visible from the back)
  carc.push(box(W - 0.006, H - TOP_T - 0.004, 0.003, 0, (H - TOP_T) / 2, ZB + 0.0015));
  add(merged(carc), matCarcass, 'carcass');
  // separate top board: 18 mm, 6 mm front and 4 mm side overhang, banded rounded edges
  const topGeo = rbox(W + 2 * TOP_SOH, TOP_T, D + TOP_OH, 0.0022, 0, H - TOP_T / 2, ZB + (D + TOP_OH) / 2, 3);
  add(topGeo, matTop, 'top_board');

  // dark interior seen through the gaps between the fronts / above the plinth
  const inner = [box(W - 2 * SIDE, H - TOP_T - 0.01, 0.004, 0, (H - TOP_T) / 2, ZC - 0.008)];
  // carcass shelves visible deep in the gaps (dark edge of the hinge rails)
  for (let i = 1; i < 3; i++) inner.push(box(W - 2 * SIDE, 0.016, 0.012, 0, frontY[i] - GAP / 2 - 0.008, ZC - 0.004));
  add(merged(inner), matShadow, 'interior');

  // fronts + plinth (textured melamine, planar UV)
  const fronts = [];
  const PL_REC = 0.013;
  const plinthGeo = rbox(W - 2 * SIDE + 0.002, PLINTH_H, 0.016, 0.0012, 0, PLINTH_H / 2, ZF - FT - PL_REC);
  planarUV(prep(plinthGeo));
  const matPlinth = matFront.clone(); matPlinth.color.set(0xc9c7c3);
  add(plinthGeo, matPlinth, 'plinth');
  const tilts = [0.0028, 0.0036, 0.0024];        // top of each flap leans out ~1 mm
  const rolls = [0.0004, -0.0019, 0.0008];       // middle flap droops ~1 mm on one side
  const frontCentres = [];
  for (let i = 0; i < 3; i++) {
    const g = rbox(FW, FH, FT, 0.0019, 0, FH / 2, -FT / 2, 3);
    g.rotateX(-tilts[i]); g.rotateZ(rolls[i]);
    g.translate(0, frontY[i], ZF);
    fronts.push(g);
    frontCentres.push(frontY[i] + FH - 0.048);
  }
  const frontGeo = merged(fronts); planarUV(frontGeo);
  add(frontGeo, matFront, 'fronts');

  // soft floor contact shadow decal (AO where the cabinet meets the tiles)
  {
    const S = 256, c = canvas(S, S), x = c.getContext('2d');
    const ow = W + 0.10, od = D + 0.07;
    const rx = S * (0.05 / ow), rw = S * (W / ow), rh = S * ((D + 0.004) / od), ry = -S * 0.2;
    x.filter = 'blur(8px)'; x.fillStyle = 'rgba(30,24,18,0.55)';
    x.fillRect(rx, ry, rw, rh - ry);
    x.filter = 'blur(2.5px)'; x.fillStyle = 'rgba(20,16,12,0.5)';
    x.fillRect(rx - 2, ry, rw + 4, rh - ry + 2);
    const m = new THREE.MeshBasicMaterial({ map: tex(c, true), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const g = new THREE.PlaneGeometry(ow, od).rotateX(-Math.PI / 2).translate(0, 0.0008, ZB + od / 2);
    const decal = new THREE.Mesh(g, m); decal.name = 'contact_shadow'; decal.renderOrder = 1; group.add(decal);
    decal.castShadow = false; decal.receiveShadow = false;
    decal.onBeforeRender = () => { decal.castShadow = false; };
  }

  // ------------------------------------------------------------------ bar pulls (satin nickel)
  const matNickel = new THREE.MeshPhysicalMaterial({ color: 0xb9b7b1, metalness: 1.0, roughness: 0.35, anisotropy: 0.55, anisotropyRotation: Math.PI / 2 });
  const pulls = [];
  const BAR_L = 0.146, BAR_R = 0.0055, HOLE = 0.064, STAND = 0.027;
  const barProfile = [];
  {
    const c = 0.0014;
    barProfile.push(new THREE.Vector2(0.0001, -BAR_L / 2), new THREE.Vector2(BAR_R - c, -BAR_L / 2), new THREE.Vector2(BAR_R - c * 0.3, -BAR_L / 2 + c * 0.3), new THREE.Vector2(BAR_R, -BAR_L / 2 + c),
      new THREE.Vector2(BAR_R, BAR_L / 2 - c), new THREE.Vector2(BAR_R - c * 0.3, BAR_L / 2 - c * 0.3), new THREE.Vector2(BAR_R - c, BAR_L / 2), new THREE.Vector2(0.0001, BAR_L / 2));
  }
  const legProfile = [new THREE.Vector2(0.0001, 0), new THREE.Vector2(0.0062, 0), new THREE.Vector2(0.0062, 0.0012), new THREE.Vector2(0.0054, 0.0024),
    new THREE.Vector2(0.0047, STAND - 0.004), new THREE.Vector2(0.0047, STAND)];
  for (let i = 0; i < 3; i++) {
    const yh = frontCentres[i];
    const zf = ZF + 0.0005 + Math.sin(tilts[i]) * (FH - 0.048);
    pulls.push(new THREE.LatheGeometry(barProfile, 18).rotateZ(Math.PI / 2).translate(0, yh, zf + STAND));
    for (const s of [-1, 1]) pulls.push(new THREE.LatheGeometry(legProfile, 12).rotateX(Math.PI / 2).translate(s * HOLE, yh, zf - 0.0005));
  }
  add(merged(pulls), matNickel, 'pulls');

  // ------------------------------------------------------------------ hook rail (black cast iron)
  const ironN = tileNoise(128, [[4, 0.5], [12, 0.5]]);
  const ironRough = canvas(128, 128);
  {
    const x = ironRough.getContext('2d'), img = x.createImageData(128, 128), d = img.data;
    for (let i = 0; i < 128 * 128; i++) { const v = 150 + (ironN[i] - 0.5) * 120; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
    x.putImageData(img, 0, 0);
  }
  const matIron = new THREE.MeshStandardMaterial({
    color: 0x1e1c1b, roughness: 1.0, roughnessMap: tex(ironRough, false, [6, 6]), metalness: 0.3,
    normalMap: tex(normalFromHeight(ironN, 128, 128, 3.0), false, [6, 6]), normalScale: new THREE.Vector2(0.6, 0.6),
  });
  const RC = -0.03;                  // rail centre x (a little left of centre)
  const RW = 0.32;
  const BAR_BOT = 1.650, BAR_H = 0.018, ZW = ZB;   // wall plane
  const ZI = ZW + 0.0035;            // centre plane of the scroll strip
  const iron = [];
  iron.push(rbox(RW, BAR_H, 0.006, 0.0015, RC, BAR_BOT + BAR_H / 2, ZW + 0.003));
  for (const s of [-1, 1]) iron.push(new THREE.CylinderGeometry(0.0035, 0.0035, BAR_H + 0.004, 10).translate(RC + s * (RW / 2 + 0.001), BAR_BOT + BAR_H / 2, ZW + 0.0035));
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
  const YT = BAR_BOT + BAR_H;
  const LOOP_TOP = YT + 0.034;
  for (const s of [-1, 1]) {
    const X = (dx) => RC + s * dx;
    const dir = -s;
    const ang = (a) => (s > 0 ? a : Math.PI - a);
    const ecx = 0.137, ecy = YT + 0.019, er0 = 0.0175;
    const sweepPts = [[X(0.0035), LOOP_TOP + 0.006], [X(0.018), LOOP_TOP + 0.003], [X(0.036), YT + 0.030], [X(0.058), YT + 0.025],
      [X(0.080), YT + 0.029], [X(0.102), YT + 0.036], [X(0.122), YT + er0 + 0.019]];
    const vol = spiral(X(ecx), ecy, er0, 0.0035, ang(Math.PI / 2), 1.3, dir, 34);
    iron.push(strip([...sweepPts, ...vol.slice(1)], 0.0025, 80));
    iron.push(strip([[X(ecx), YT - 0.001], [X(ecx), ecy - er0 * 0.62]], 0.0024, 4));
    iron.push(strip([[X(0.058), YT - 0.001], [X(0.058), YT + 0.026]], 0.0023, 6));
    iron.push(new THREE.BoxGeometry(0.0055, 0.006, 0.0068).translate(X(0.058), YT + 0.024, ZI));
    iron.push(strip(spiral(X(0.0705), YT + 0.0125, 0.0125, 0.003, ang(Math.PI), 1.15, dir, 26), 0.0021, 36));
    const cc = spiral(X(0.030), YT + 0.0135, 0.0115, 0.0035, ang(-Math.PI * 0.5), 1.05, -dir, 24);
    iron.push(strip([[X(0.030), YT - 0.001], ...cc], 0.0021, 32));
    iron.push(new THREE.BoxGeometry(0.006, 0.005, 0.0068).translate(X(0.137), YT + 0.003, ZI));
  }
  {
    const loop = [];
    for (let i = 0; i <= 30; i++) {
      const a = -Math.PI / 2 + (i / 30) * Math.PI * 2;
      const r = 0.011 * (1 - 0.35 * Math.sin(a));
      loop.push([RC + Math.cos(a) * r * 0.85, YT + 0.026 + Math.sin(a) * r * 1.2]);
    }
    iron.push(strip(loop, 0.0024, 36));
    iron.push(strip([[RC, YT - 0.001], [RC, YT + 0.010]], 0.0026, 4));
    iron.push(strip([[RC, LOOP_TOP - 0.001], [RC, LOOP_TOP + 0.016]], 0.0024, 6));
    iron.push(new THREE.SphereGeometry(0.0052, 12, 8).translate(RC, LOOP_TOP + 0.020, ZI + 0.0005));
  }
  const hookX = [-1.5, -0.5, 0.5, 1.5].map((k) => RC + k * 0.076);
  const HOOK_LOW = BAR_BOT - 0.047;  // inside bottom of the J
  for (const hx of hookX) {
    const pts = [[0, BAR_BOT + 0.006, ZW + 0.004], [0, BAR_BOT - 0.012, ZW + 0.006], [0, BAR_BOT - 0.030, ZW + 0.011], [0, BAR_BOT - 0.042, ZW + 0.020],
      [0, BAR_BOT - 0.047, ZW + 0.033], [0, BAR_BOT - 0.043, ZW + 0.045], [0, BAR_BOT - 0.033, ZW + 0.052], [0, BAR_BOT - 0.022, ZW + 0.054]]
      .map(([x, y, z]) => new THREE.Vector3(hx + x, y, z));
    iron.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.0034, 8, false));
    iron.push(new THREE.SphereGeometry(0.0055, 10, 8).translate(hx, BAR_BOT - 0.019, ZW + 0.054));
    iron.push(new THREE.CylinderGeometry(0.006, 0.0045, 0.008, 10).translate(hx, BAR_BOT + 0.001, ZW + 0.004));
  }
  add(merged(iron), matIron, 'hook_rail');

  // ------------------------------------------------------------------ fabrics
  // fine woven / brushed normal map for the coats (tileable, very subtle)
  const FN = 256;
  const weave = tileNoise(FN, [[2, 0.35], [6, 0.35], [16, 0.3]]);
  const fabN = tex(normalFromHeight(weave, FN, FN, 2.0), false, [10, 14]);
  const matCoatA = new THREE.MeshPhysicalMaterial({ color: 0x1a1a1d, vertexColors: true, roughness: 0.82, metalness: 0, normalMap: fabN, normalScale: new THREE.Vector2(0.18, 0.18), sheen: 0.3, sheenColor: new THREE.Color(0x2c2e36), sheenRoughness: 0.7, side: THREE.DoubleSide });
  const matCoatB = new THREE.MeshPhysicalMaterial({ color: 0x1e1c1e, vertexColors: true, roughness: 0.93, metalness: 0, normalMap: fabN, normalScale: new THREE.Vector2(0.3, 0.3), sheen: 0.5, sheenColor: new THREE.Color(0x35323a), sheenRoughness: 0.8, side: THREE.DoubleSide });
  const matBag = new THREE.MeshStandardMaterial({ color: 0x161616, vertexColors: true, roughness: 0.88, metalness: 0, normalMap: fabN, normalScale: new THREE.Vector2(0.35, 0.35), side: THREE.DoubleSide });

  // Catmull-Rom through keyframes (sorted by descending y)
  const keyAt = (keys, y, f) => {
    let i = 0; while (i < keys.length - 2 && y < keys[i + 1][0]) i++;
    const k1 = keys[i], k2 = keys[i + 1], k0 = keys[Math.max(0, i - 1)], k3 = keys[Math.min(keys.length - 1, i + 2)];
    const t = clamp((k1[0] - y) / (k1[0] - k2[0]), 0, 1);
    const p0 = k0[f], p1 = k1[f], p2 = k2[f], p3 = k3[f];
    const t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  const CAB_X = W / 2 + TOP_SOH + 0.004;     // anything left of this and above the top must rest on it

  // A long coat hung by its loop: stacked horizontal cross-sections (flat back against the
  // wall, rounded front), long vertical folds, a slightly wavy hem with thickness. Where the
  // body reaches the cabinet top its left part settles onto the board, while the part beyond
  // the cabinet's right side keeps falling.
  // keys: [y, xl, xr, zOff(back from wall), depth]
  function coat(keys, o) {
    const NY = o.ny, NR = o.nr, yTop = keys[0][0], yBot = keys[keys.length - 1][0];
    const pos = [], col = [], idx = [];
    for (let i = 0; i <= NY; i++) {
      const v = i / NY, y0 = yTop + (yBot - yTop) * v;
      let xl = keyAt(keys, y0, 1), xr = keyAt(keys, y0, 2);
      const zo = keyAt(keys, y0, 3);
      let d = keyAt(keys, y0, 4);
      // settle onto the cabinet top: left edge slides to the cabinet's right side
      const settle = smooth(o.rest + 0.016, o.rest, y0);
      xl += 0.010 * Math.sin(y0 * 9 + o.seed) * (1 - settle) * smooth(yTop, yTop - 0.12, y0);
      xl += (o.tailXL - xl) * settle;
      // the part resting on the top flattens a little
      d *= 1 + 0.28 * smooth(o.rest + 0.16, o.rest + 0.03, y0) * (1 - smooth(o.rest + 0.01, o.rest - 0.04, y0)) * o.bunch;
      const A = o.fold * (0.25 + 0.75 * smooth(0.0, 0.45, v));
      const hemK = smooth(0.90, 1.0, v);
      d *= 1 - 0.55 * hemK;
      if (i === 0) { d *= 0.6; }
      if (i === NY) d = 0.004;
      const hw = (xr - xl) / 2, cx = (xl + xr) / 2;
      for (let j = 0; j <= NR; j++) {
        const th = (j / NR) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        let x = cx + hw * Math.sign(c) * Math.pow(Math.abs(c), 0.85);
        const F = Math.sin(x / o.lam * Math.PI * 2 + o.seed + y0 * 2.3) * 0.55
          + Math.sin(x / (o.lam * 0.43) * Math.PI * 2 + o.seed * 2.3 - y0 * 4.1) * 0.25
          + n3(x * 7 + o.seed, y0 * 1.5, o.seed) * 0.9;
        const wall = ZW + zo;
        let z;
        if (s >= 0) z = wall + d * (0.2 + 0.8 * Math.pow(s, 0.7)) + A * F * Math.pow(s, 0.5);
        else z = wall + d * 0.2 * (1 - Math.pow(-s, 0.3));
        z = Math.max(z, ZW + 0.001);
        // soft wavy side silhouette
        x += A * 0.8 * Math.sin(y0 * 17 + o.seed * 3 + (c > 0 ? 1.7 : 0)) * Math.pow(Math.abs(c), 4);
        // hem: gentle wave with thickness
        let y = y0 + (0.010 * Math.sin(x * 47 + o.seed) + 0.005 * Math.sin(x * 113 + o.seed * 2)) * smooth(0.7, 1.0, v);
        if (i === NY) y += 0.004;
        // never inside the cabinet: rest on the top, keep clear of its right side
        if (x < CAB_X && z < ZF + TOP_OH + 0.01) {
          if (y < HT + 0.002 && y0 > o.rest - 0.12) y = HT + 0.002 + (HT - y) * 0.15;
        }
        if (y < HT && z < ZF + 0.01) x = Math.max(x, CAB_X + 0.001);
        pos.push(x, y, z);
        // fold shading (valleys darker), wall side darker
        const sh = clamp(0.8 + 0.3 * F * (s > 0 ? 1 : 0) - (s < 0 ? 0.25 : 0) - 0.15 * hemK * (s > 0 ? 0 : 1), 0.45, 1.15);
        col.push(sh, sh, sh * 1.02);
      }
    }
    for (let i = 0; i < NY; i++) for (let j = 0; j < NR; j++) {
      const a = i * (NR + 1) + j, b = a + NR + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const nrm = g.attributes.normal;
    for (let i = 0; i <= NY; i++) {
      const a = i * (NR + 1), b = a + NR;
      const x = nrm.getX(a) + nrm.getX(b), y = nrm.getY(a) + nrm.getY(b), z = nrm.getZ(a) + nrm.getZ(b), l = Math.hypot(x, y, z) || 1;
      nrm.setXYZ(a, x / l, y / l, z / l); nrm.setXYZ(b, x / l, y / l, z / l);
    }
    // planar uv for the weave
    const uv = new Float32Array((NY + 1) * (NR + 1) * 2);
    for (let k = 0; k < pos.length / 3; k++) { uv[k * 2] = pos[k * 3] * 2.5 + pos[k * 3 + 2] * 2.5; uv[k * 2 + 1] = pos[k * 3 + 1] * 2.5; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }

  // generic swept soft tube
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
        const [a, b] = sec(t, th, t * len);
        const c = Math.cos(th), s = Math.sin(th);
        pos.push(P.x + N.x * a * c + B.x * b * s, P.y + N.y * a * c + B.y * b * s, P.z + N.z * a * c + B.z * b * s);
        uvs.push(j / nR, t * len * 3);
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
      const k = 1 + amp * n3(nx * freq + seed, ny * freq, nz * freq - seed) * 2;
      let X = x * sx * k, Y = y * sy * k, Z = z * sz * k;
      if (extra) [X, Y, Z] = extra(X, Y, Z, nx, ny, nz);
      p.setXYZ(i, X, Y, Z);
    }
    g.computeVertexNormals();
    return g;
  }

  const HX = hookX[3];               // rightmost hook carries both coats
  // --- coat B (behind): long wool coat, body slid to the right, hem lowest
  const coatB = coat([
    [HOOK_LOW + 0.004, HX - 0.016, HX + 0.018, 0.020, 0.030],
    [1.565, HX - 0.012, HX + 0.060, 0.008, 0.050],
    [1.490, HX + 0.006, 0.250, 0.004, 0.070],
    [1.400, 0.090, 0.405, 0.003, 0.080],
    [1.300, 0.120, 0.448, 0.003, 0.082],
    [1.150, 0.120, 0.452, 0.003, 0.078],
    [0.950, 0.120, 0.450, 0.003, 0.070],
    [0.790, 0.120, 0.444, 0.003, 0.060],
  ], { ny: 78, nr: 34, rest: HT - 0.012, bunch: 0.4, tailXL: CAB_X + 0.003, fold: 0.013, lam: 0.075, seed: 4.1 });
  // --- coat A (front): dark parka, wider at the shoulders, hem higher
  const coatA = coat([
    [HOOK_LOW + 0.006, HX - 0.020, HX + 0.020, 0.030, 0.034],
    [1.560, HX - 0.040, HX + 0.050, 0.016, 0.070],
    [1.500, 0.024, 0.215, 0.010, 0.100],
    [1.440, 0.012, 0.320, 0.008, 0.118],
    [1.370, 0.006, 0.395, 0.008, 0.126],
    [1.290, 0.004, 0.420, 0.008, 0.125],
    [1.200, 0.004, 0.424, 0.008, 0.118],
    [1.040, 0.008, 0.428, 0.008, 0.105],
    [0.905, 0.008, 0.424, 0.008, 0.090],
  ], { ny: 82, nr: 40, rest: HT - 0.012, bunch: 1, tailXL: CAB_X + 0.004, fold: 0.019, lam: 0.09, seed: 1.3 });
  // sleeve of coat A hanging in front of its right edge (smooth, soft creases, open cuff)
  const sleeve = sweep([
    new THREE.Vector3(0.355, 1.455, ZW + 0.105),
    new THREE.Vector3(0.392, 1.36, ZW + 0.140),
    new THREE.Vector3(0.402, 1.20, ZW + 0.150),
    new THREE.Vector3(0.398, 1.06, ZW + 0.148),
    new THREE.Vector3(0.392, 0.975, ZW + 0.142),
  ], 46, 18, (t, th) => {
    let r = (0.045 - 0.008 * t) * (1 + 0.10 * Math.sin(th * 3 + t * 5) * smooth(0.1, 0.4, t) + n3(Math.cos(th) * 1.5, Math.sin(th) * 1.5, t * 3) * 0.25);
    r *= 1 + 0.06 * smooth(0.9, 1.0, t);
    return [r * 0.72, r];
  });
  paint(sleeve, (x, y, z) => { const v = 0.78 + 0.25 * clamp((z - (ZW + 0.12)) / 0.07, 0, 1); return [v, v, v * 1.02]; });
  const cuffIn = new THREE.CircleGeometry(0.03, 12).rotateX(Math.PI / 2).scale(0.75, 1, 1).translate(0.392, 0.977, ZW + 0.142);
  paint(cuffIn, () => [0.25, 0.25, 0.26]);
  // hanger loops over the hook
  // parka hood falling from the collar over the back of the coat
  const hood = blob(0.095, 0.085, 0.022, 0.9, 0.18, 2.2, 12.7, 22, 16, (x, y, z, nx, ny, nz) => {
    const tip = smooth(0.2, -1.0, ny);                         // narrows to a soft point at the bottom
    return [x * (1 - 0.55 * tip), y, z * (1 - 0.3 * tip) + (nz > 0 ? 0.006 * Math.sin(nx * 6) : 0)];
  });
  hood.rotateZ(-0.2).rotateX(-0.12).translate(HX + 0.05, 1.475, ZW + 0.112);
  paint(hood, (x, y, z) => { const v = 0.7 + 0.2 * clamp((z - (ZW + 0.11)) / 0.03, 0, 1); return [v, v, v * 1.02]; });
  const loopA = new THREE.TorusGeometry(0.011, 0.0022, 6, 14).rotateY(Math.PI / 2).translate(HX, HOOK_LOW + 0.008, ZW + 0.034);
  const loopB = new THREE.TorusGeometry(0.010, 0.002, 6, 14).rotateY(Math.PI / 2).translate(HX + 0.004, HOOK_LOW + 0.007, ZW + 0.030);
  add(merged([coatA, hood, sleeve, cuffIn, loopA], true), matCoatA, 'coat_front');
  add(merged([coatB, loopB], true), matCoatB, 'coat_back');

  // --- slouched black bag lying on the left half of the top
  const BCX = -0.163, BCZ = 0.010, BSY = 0.088;
  const bag = blob(0.118, BSY, 0.078, 0.42, 0.045, 1.6, 3.1, 30, 22, (x, y, z, nx, ny, nz) => {
    const u = x / 0.118, w = z / 0.078;
    let Y = y;
    if (Y > 0) Y -= 0.034 * (1 - u * u) * (1 - 0.5 * w * w) * (Y / BSY);   // slumped, dished top
    const base = 1 + 0.13 * smooth(0.0, -0.07, Y) + 0.05 * Math.sin(nx * 5 + ny * 3);   // spreads at the base
    if (Y < -0.07) Y = -0.07 + (Y + 0.07) * 0.12;                           // flat bottom on the board
    const Z = z * base * (1 + 0.08 * smooth(-0.02, 0.06, Y) * (z > 0 ? 1 : 0));
    return [x * base, Y + 0.004 * Math.sin(nx * 11 + nz * 7), Z];
  });
  bag.rotateX(-0.08).rotateY(0.14).translate(BCX, HT + 0.0715, BCZ);
  paint(bag, (x, y, z) => { const v = 0.78 + 0.28 * clamp((y - HT) / 0.14, 0, 1) - 0.12 * smooth(HT + 0.03, HT + 0.0, y); return [v, v, v]; });
  const bagParts = [bag];
  // two soft strap handles flopped forward over the slumped top
  for (const [dz, up, k] of [[-0.018, 0.030, 0], [0.020, 0.018, 1]]) {
    const yTop = HT + 0.128;
    const hp = [[BCX - 0.062, yTop - 0.012, BCZ + dz], [BCX - 0.035, yTop + up * 0.8, BCZ + dz + 0.02 + k * 0.02], [BCX + 0.005, yTop + up, BCZ + dz + 0.035 + k * 0.03],
      [BCX + 0.04, yTop + up * 0.6, BCZ + dz + 0.02 + k * 0.02], [BCX + 0.062, yTop - 0.012, BCZ + dz]]
      .map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const hg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 18, 0.0065, 6, false);
    hg.scale(1, 1, 1);
    bagParts.push(paint(hg, () => [0.9, 0.9, 0.9]));
  }
  add(merged(bagParts, true), matBag, 'bag_on_top');

  // --- green carrier bag with a pink item in it, on the second hook
  const BX = hookX[1];
  const matPlastic = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.5, side: THREE.DoubleSide });
  const BCY = HOOK_LOW - 0.135, BZ = ZW + 0.048;
  const carrier = blob(0.072, 0.092, 0.036, 0.85, 0.12, 2.6, 23.7, 36, 26, (x, y, z, nx, ny, nz) => {
    const top = smooth(0.25, 1.0, ny);
    const crease = 1 - 0.06 * Math.abs(Math.sin(ny * 9 + nx * 3 + nz * 2)) - 0.05 * Math.abs(Math.sin(nx * 7 - ny * 5));
    return [x * (1 - 0.55 * top) * crease, y, z * (1 - 0.45 * top) * crease];
  });
  carrier.rotateZ(-0.08).translate(BX + 0.006, BCY, BZ);
  const green = [0.25, 0.37, 0.17], pinkC = [0.70, 0.22, 0.33];
  paint(carrier, (x, y, z) => {
    // pink item showing through the thin plastic in the lower front, printed band near the top
    const k = 0.6 * smooth(0.025, -0.04, y - BCY) * smooth(BZ - 0.01, BZ + 0.03, z) * smooth(0.07, 0.02, Math.abs(x - BX - 0.008));
    const n = 0.92 + 0.12 * (hash(Math.round(x * 400), Math.round(y * 400)) - 0.5);
    return [0, 1, 2].map((c) => (green[c] * (1 - k) + pinkC[c] * k) * n);
  });
  const bagHandles = [];
  for (const s of [-1, 1]) {
    const hp = [[BX + s * 0.030, BCY + 0.07, BZ + s * 0.006], [BX + s * 0.016, HOOK_LOW + 0.012, BZ - 0.004], [BX + s * 0.004, HOOK_LOW + 0.006, ZW + 0.034], [BX - s * 0.004, HOOK_LOW + 0.0, ZW + 0.03]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    bagHandles.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hp), 12, 0.0045, 5, false), () => green.map((c) => c * 0.95)));
  }
  // pink item peeking out of the bag opening
  const pink = blob(0.028, 0.016, 0.018, 0.8, 0.25, 3.0, 5.5, 16, 10);
  pink.rotateZ(0.3).translate(BX + 0.006, BCY + 0.064, BZ + 0.002);
  paint(pink, () => pinkC);
  add(merged([carrier, ...bagHandles, pink], true), matPlastic, 'carrier_bag');

  return group;
}
