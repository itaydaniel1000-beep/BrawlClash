// Arc floor lamp: a GENERIC design, invented from common real arc lamps.
// The reference photos of the flat do not show any arc lamp, so nothing here is
// matched to a real item in that room.
// Build: heavy honed Carrara marble drum base (42 cm x 9.7 cm, about 33 kg) with a
// chamfered edge and a low domed top, black powder-coated steel socket with a clamp
// knob, a three-section telescoping arc stem (27/24/21 mm tubes, black satin powder
// coat, nickel locking collars), a hinged yoke and a spun-steel dome shade (black
// outside, gloss white enamel inside) holding a lit G95 globe bulb. A black braided
// cable leaves the back of the base, passes through an inline rocker foot switch
// and ends in a plug. Units: metres, front faces +z, the arc reaches along +x.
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

  // ------------------------------------------------------------ textures
  // Powder coat: fine orange-peel bumps, soft roughness clouds and a few glossier
  // hand-rubbed smudges (fingerprints / wear).
  const PW = 256;
  const pcC = canvas(PW, PW), pcR = canvas(PW, PW), pcH = new Float32Array(PW * PW);
  {
    const nF = makeNoise(64, 5), nM = makeNoise(16, 17), nS = makeNoise(8, 23);
    const ctx = pcC.getContext('2d'), img = ctx.createImageData(PW, PW);
    const rctx = pcR.getContext('2d'), rim = rctx.createImageData(PW, PW);
    for (let y = 0; y < PW; y++) for (let x = 0; x < PW; x++) {
      const u = x / PW, v = y / PW;
      const peel = nF(u * 64, v * 64) * 0.6 + nF(u * 32 + 7, v * 32 + 3) * 0.4;
      const cloud = fbm(nM, u * 16, v * 16, 3), smudge = Math.max(0, fbm(nS, u * 8, v * 8, 3) - 0.56) * 3;
      pcH[y * PW + x] = peel;
      const i = (y * PW + x) * 4;
      const k = 1 + (cloud - 0.5) * 0.025 + smudge * 0.02;
      img.data[i] = 255 * Math.min(1, 0.92 * k); img.data[i + 1] = 255 * Math.min(1, 0.92 * k); img.data[i + 2] = 255 * Math.min(1, 0.92 * k); img.data[i + 3] = 255;
      const r = 0.50 + (cloud - 0.5) * 0.04 + (peel - 0.5) * 0.04 - smudge * 0.06;
      rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = Math.max(0, Math.min(1, r)) * 255; rim.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); rctx.putImageData(rim, 0, 0);
  }
  const pcN = normalFromHeight(pcH, PW, PW, 1.4);

  // Brushed nickel for collars, knobs and plug pins (streaks along canvas x)
  const BW = 32, BH = 256, brR = canvas(BW, BH), brH = new Float32Array(BW * BH);
  {
    const ctx = brR.getContext('2d'), img = ctx.createImageData(BW, BH);
    const line = new Float32Array(BH); for (let y = 0; y < BH; y++) line[y] = rnd();
    for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
      const s = line[y] * 0.7 + line[(y + 1) % BH] * 0.3; brH[y * BW + x] = s;
      const i = (y * BW + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = (0.30 + (s - 0.5) * 0.14) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const brN = normalFromHeight(brH, BW, BH, 0.8);

  // Carrara marble, honed: grey ground with strong branching veins, cloudy patches,
  // and scuffs / small chips around the outer ring of the planar map (base edge).
  const MW = 512;
  const mC = canvas(MW, MW), mR = canvas(MW, MW), mH = new Float32Array(MW * MW);
  {
    const nA = makeNoise(8, 31), nB = makeNoise(16, 47), nC = makeNoise(64, 13), nD = makeNoise(4, 71), nE = makeNoise(32, 91);
    const ctx = mC.getContext('2d'), img = ctx.createImageData(MW, MW);
    const rctx = mR.getContext('2d'), rim = rctx.createImageData(MW, MW);
    for (let y = 0; y < MW; y++) for (let x = 0; x < MW; x++) {
      const u = x / MW, v = y / MW;
      const warp = fbm(nA, u * 4, v * 4, 4) * 1.25 + fbm(nB, u * 12, v * 12, 3) * 0.22;
      const s1 = Math.abs(Math.sin((u * 1.0 + v * 2.0 + warp) * Math.PI * 2.0));
      const s2 = Math.abs(Math.sin((u * 2.0 + v * 1.0 + warp * 1.3 + 0.37) * Math.PI * 3.0));
      const s3 = Math.abs(Math.sin((u * 1.0 + v * 2.0 + warp * 0.8 + 0.21) * Math.PI * 1.0));
      const branch = Math.max(0, fbm(nE, u * 6, v * 6, 3) - 0.45) * 2.2;
      const vein = Math.pow(1 - s1, 70) * 0.55 + Math.pow(1 - s1, 14) * 0.30 + (Math.pow(1 - s2, 90) * 0.45 + Math.pow(1 - s2, 20) * 0.2) * branch + Math.pow(1 - s3, 6) * 0.25;
      const cloud = fbm(nD, u * 4, v * 4, 4), fine = nC(u * 64, v * 64), mid = fbm(nE, u * 32, v * 32, 2);
      const dark = Math.min(1, vein * (0.55 + cloud * 0.6) + (cloud - 0.5) * 0.16 + (mid - 0.5) * 0.07 + (fine - 0.5) * 0.04);
      mH[y * MW + x] = fine * 0.3 - vein * 0.25;
      const i = (y * MW + x) * 4;
      const base = [232, 230, 225], vc = [96, 99, 106];
      const d = Math.max(0, dark);
      img.data[i] = base[0] + (vc[0] - base[0]) * d; img.data[i + 1] = base[1] + (vc[1] - base[1]) * d; img.data[i + 2] = base[2] + (vc[2] - base[2]) * d; img.data[i + 3] = 255;
      const r = 0.40 + (fine - 0.5) * 0.08 + vein * 0.08 + (cloud - 0.5) * 0.06;
      rim.data[i] = rim.data[i + 1] = rim.data[i + 2] = r * 255; rim.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); rctx.putImageData(rim, 0, 0);
    // edge scuffs (grey marks) and dust-dulled patches near the rim
    for (let k = 0; k < 70; k++) {
      const a = rnd() * Math.PI * 2, rr = 0.43 + rnd() * 0.07, l = 0.006 + rnd() * 0.025;
      const cx = (0.5 + Math.cos(a) * rr) * MW, cy = (0.5 + Math.sin(a) * rr) * MW, b = a + 1.4 + (rnd() - 0.5);
      ctx.globalAlpha = 0.10 + rnd() * 0.12; ctx.strokeStyle = '#9a9790'; ctx.lineWidth = 0.4 + rnd() * 0.8;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(b) * l * MW, cy + Math.sin(b) * l * MW); ctx.stroke();
      rctx.globalAlpha = 0.35; rctx.strokeStyle = '#b0b0b0'; rctx.lineWidth = 1 + rnd();
      rctx.beginPath(); rctx.moveTo(cx, cy); rctx.lineTo(cx + Math.cos(b) * l * MW, cy + Math.sin(b) * l * MW); rctx.stroke();
    }
    ctx.globalAlpha = 1; rctx.globalAlpha = 1;
  }
  const mN = normalFromHeight(mH, MW, MW, 0.7);

  // Braided cable
  const FW = 64, fabC = canvas(FW, FW);
  {
    const ctx = fabC.getContext('2d'), img = ctx.createImageData(FW, FW);
    for (let y = 0; y < FW; y++) for (let x = 0; x < FW; x++) {
      const w = (Math.sin((x + y) / FW * Math.PI * 16) * 0.5 + 0.5) * 0.6 + (Math.sin((x - y) / FW * Math.PI * 16) * 0.5 + 0.5) * 0.4;
      const k = 0.7 + w * 0.45 + (rnd() - 0.5) * 0.1; const i = (y * FW + x) * 4;
      img.data[i] = 34 * k; img.data[i + 1] = 33 * k; img.data[i + 2] = 32 * k; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // Shade interior: emissive gradient faking the bulb lighting the white enamel
  // (lathe v = 0 at the crown, 1 at the rim; CanvasTexture flips Y, so canvas top = rim).
  const glowC = canvas(4, 128);
  {
    const ctx = glowC.getContext('2d'), gr = ctx.createLinearGradient(0, 128, 0, 0);
    gr.addColorStop(0.0, '#ffffff'); gr.addColorStop(0.25, '#fff2dc'); gr.addColorStop(0.55, '#e8c89a'); gr.addColorStop(0.85, '#a8865e'); gr.addColorStop(1.0, '#7a5f42');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 4, 128);
  }

  // Soft contact shadow under the base
  const aoC = canvas(128, 128);
  {
    const ctx = aoC.getContext('2d'), gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0.0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.80, 'rgba(0,0,0,0.70)'); gr.addColorStop(0.86, 'rgba(0,0,0,0.35)'); gr.addColorStop(0.94, 'rgba(0,0,0,0.08)'); gr.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128);
  }

  // ------------------------------------------------------------ materials
  const coatMaps = (rx, ry) => ({ map: tex(pcC, true, rx, ry), roughnessMap: tex(pcR, false, rx, ry), normalMap: tex(pcN, false, rx, ry) });
  const coat = new THREE.MeshPhysicalMaterial({ color: 0x232323, metalness: 0, roughness: 1, ...coatMaps(6, 1), normalScale: V2(0.06, 0.06), clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const coatShade = new THREE.MeshPhysicalMaterial({ color: 0x232323, metalness: 0, roughness: 1, ...coatMaps(10, 4), normalScale: V2(0.035, 0.035), clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const nickel = new THREE.MeshStandardMaterial({ color: 0xc9c7c2, metalness: 1, roughness: 1, roughnessMap: tex(brR, false, 1, 1), normalMap: tex(brN, false, 1, 1), normalScale: V2(0.2, 0.2), envMapIntensity: 1.4 });
  const enamel = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.12, emissive: 0xffd9a8, emissiveIntensity: 0.9, emissiveMap: tex(glowC, true) });
  const marble = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: tex(mC, true), roughnessMap: tex(mR, false), roughness: 1, normalMap: tex(mN, false), normalScale: V2(0.3, 0.3), clearcoat: 0.12, clearcoatRoughness: 0.5 });
  const felt = new THREE.MeshStandardMaterial({ color: 0x2e2b28, roughness: 1 });
  const fabric = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex(fabC, true, 80, 2), roughness: 0.85 });
  const blackPlastic = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.42 });
  const whitePlastic = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.4 });
  const bulbGlass = new THREE.MeshStandardMaterial({ color: 0xfff6e6, roughness: 0.5, emissive: 0xffc98c, emissiveIntensity: 6 });

  const parts = new Map();
  const add = (mat, geo) => { if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(geo.index ? geo.toNonIndexed() : geo); return geo; };
  // profiles are flipped to run bottom-to-top so normals face outward (keep=true leaves them as given)
  const lathe = (pts, seg, keep = false) => { const q = (!keep && pts[0][1] > pts[pts.length - 1][1]) ? pts.slice().reverse() : pts; return new THREE.LatheGeometry(q.map((p) => V2(p[0], p[1])), seg); };

  // ------------------------------------------------------------ base
  const R = 0.21, FELT = 0.004, H = 0.089, RISE = 0.010;   // marble side top at H, dome centre at H + RISE
  const domeY = (r) => H + RISE * (1 - Math.pow(Math.min(1, r / (R - 0.011)), 2));
  {
    // side band: rounded bottom arris + vertical face, mirrored cylindrical UV (no seam)
    const side = lathe([[R - 0.010, FELT], [R - 0.006, FELT + 0.0006], [R - 0.003, FELT + 0.0022], [R - 0.001, FELT + 0.005], [R, FELT + 0.009], [R, H - 0.011]], 96);
    const sp = side.attributes.position, su = side.attributes.uv;
    for (let i = 0; i < sp.count; i++) { const a = Math.atan2(sp.getZ(i), sp.getX(i)); const f = a / (Math.PI * 2) + 0.5; su.setXY(i, 1 - Math.abs(2 * f - 1), sp.getY(i) / 0.42 + 0.31); }
    add(marble, side);
    // top: 8 mm chamfer with eased arrises, then the low dome, planar UV
    const top = [[R, H - 0.011], [R - 0.0004, H - 0.0094], [R - 0.0094, H - 0.0004], [R - 0.011, H]];
    for (let i = 1; i <= 14; i++) { const r = (R - 0.011) * (1 - i / 14); top.push([r, domeY(r)]); }
    const tg = lathe(top, 96);
    const tp = tg.attributes.position, tu = tg.attributes.uv;
    for (let i = 0; i < tp.count; i++) tu.setXY(i, 0.5 + tp.getX(i) / (2 * R) * 0.99, 0.5 + tp.getZ(i) / (2 * R) * 0.99);
    add(marble, tg);
    // marble underside (barely seen) + recessed felt pad leaving a dark shadow gap
    const under = new THREE.CircleGeometry(R - 0.010, 48); under.rotateX(Math.PI / 2); under.translate(0, FELT, 0); add(marble, under);
    const pad = new THREE.CylinderGeometry(R - 0.022, R - 0.022, FELT, 48, 1, true); pad.translate(0, FELT / 2, 0); add(felt, pad);
    // contact shadow decal on the floor
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(2 * R + 0.05, 2 * R + 0.05), new THREE.MeshBasicMaterial({ map: tex(aoC, false), transparent: true, depthWrite: false, color: 0x000000, alphaMap: null, opacity: 0.85 }));
    ao.material.map = null; ao.material.alphaMap = tex(aoC, false); // alpha from the gradient's alpha channel via green? use opacity map below
    ao.rotation.x = -Math.PI / 2; ao.position.y = 0.0008; ao.renderOrder = -1; noShadow(ao); ao.receiveShadow = false;
    // alphaMap reads the green channel: rebuild as luminance mask
    { const c = canvas(128, 128), ctx = c.getContext('2d'), g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0.0, '#9a9a9a'); g.addColorStop(0.80, '#8c8c8c'); g.addColorStop(0.87, '#404040'); g.addColorStop(0.95, '#0c0c0c'); g.addColorStop(1, '#000');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128); ao.material.alphaMap = tex(c, false); }
    group.add(ao);
  }

  // socket on the base: black flange, tapered body, clamp ring and T-knob
  const SOCK_Y = domeY(0.046) - 0.002;
  {
    const sock = lathe([[0.0001, SOCK_Y + 0.004], [0.047, SOCK_Y], [0.048, SOCK_Y + 0.003], [0.046, SOCK_Y + 0.007], [0.036, SOCK_Y + 0.012], [0.025, SOCK_Y + 0.022], [0.0215, SOCK_Y + 0.030], [0.0205, SOCK_Y + 0.095], [0.0215, SOCK_Y + 0.097], [0.0215, SOCK_Y + 0.112], [0.0185, SOCK_Y + 0.116], [0.0001, SOCK_Y + 0.116]], 48);
    add(coat, sock);
    const ring = lathe([[0.0222, SOCK_Y + 0.093], [0.0232, SOCK_Y + 0.094], [0.0232, SOCK_Y + 0.099], [0.0222, SOCK_Y + 0.100]], 40); add(nickel, ring);
    // three flange screws
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.9; const b = lathe([[0.0001, 0.0022], [0.0035, 0.0018], [0.0042, 0.0006], [0.0042, 0]], 12); b.translate(Math.cos(a) * 0.039, SOCK_Y + 0.0065, Math.sin(a) * 0.039); add(nickel, b); }
    // clamp knob (front-left side so it reads in the front view)
    const ka = Math.PI * 0.62; const dir = V(Math.cos(ka), 0, Math.sin(ka));
    const shaft = new THREE.CylinderGeometry(0.004, 0.004, 0.016, 12); shaft.rotateZ(Math.PI / 2); shaft.rotateY(-ka); shaft.translate(dir.x * 0.027, SOCK_Y + 0.072, dir.z * 0.027); add(nickel, shaft);
    const knob = lathe([[0.0001, 0], [0.011, 0], [0.012, 0.002], [0.012, 0.009], [0.010, 0.012], [0.0001, 0.012]], 18);
    knob.rotateZ(-Math.PI / 2); knob.rotateY(-ka); knob.translate(dir.x * 0.034, SOCK_Y + 0.072, dir.z * 0.034); add(blackPlastic, knob);
  }

  // ------------------------------------------------------------ stem
  // Tangent angle grows smoothly from vertical along the length (curvature rises
  // gently from low on the stem), then the shape is scaled to the target reach and
  // height. A small sag and sideways drift keep it off-true.
  const STEM_Y0 = SOCK_Y + 0.105;
  const REACH = 1.62, PEAK = 2.13;
  const spinePts = [];
  {
    const L = 3.0, t0 = 0.015, tm = 2.12, p = 1.45, n = 400; let x = 0, y = 0;
    const raw = [V(0, 0, 0)];
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; const th = t0 + (tm - t0) * Math.pow(u, p); x += Math.sin(th) * L / n; y += Math.cos(th) * L / n; raw.push(V(x, y, 0)); }
    const pk = Math.max(...raw.map((q) => q.y)), tipX = raw[raw.length - 1].x;
    for (let i = 0; i < raw.length; i += 10) { const q = raw[i]; spinePts.push(V(q.x * REACH / tipX, STEM_Y0 + q.y * (PEAK - STEM_Y0) / pk, 0)); }
    const q = raw[raw.length - 1]; spinePts.push(V(q.x * REACH / tipX, STEM_Y0 + q.y * (PEAK - STEM_Y0) / pk, 0));
  }
  const spine = new THREE.CatmullRomCurve3(spinePts, false, 'centripetal');
  class Arc extends THREE.Curve {
    constructor(t0, t1) { super(); this.t0 = t0; this.t1 = t1; }
    getPoint(t, out = new THREE.Vector3()) {
      const s = this.t0 + (this.t1 - this.t0) * t;
      spine.getPointAt(Math.min(1, Math.max(0, s)), out);
      out.y -= Math.sin(Math.PI * Math.max(0, (s - 0.45) / 0.55)) * 0.012;
      out.z += Math.pow(s, 2) * 0.008 + Math.sin(s * 9) * 0.0008;
      return out;
    }
  }
  const full = new Arc(0, 1);
  const LEN = full.getLength();
  const J1 = 0.34, J2 = 0.66;
  const sections = [[-0.012, J1 + 0.01, 0.0135], [J1 - 0.004, J2 + 0.01, 0.0120], [J2 - 0.004, 1.0, 0.0105]];
  for (const [a, b, r] of sections) {
    const g = new THREE.TubeGeometry(new Arc(a, b), Math.round(170 * (b - a)) + 8, r, 16, false);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (b - a) * LEN / 0.09);
    add(coat, g);
  }
  const up = V(0, 1, 0);
  function placeAlong(geo, s, off = 0) {
    const p = full.getPoint(Math.min(1, Math.max(0, s))), t = full.getTangent(Math.min(1, Math.max(0, s)));
    // keep a stable "side" axis (+z) for the knobs
    const zAxis = V(0, 0, 1), xAxis = new THREE.Vector3().crossVectors(t, zAxis).normalize(), z2 = new THREE.Vector3().crossVectors(xAxis, t).normalize();
    const m = new THREE.Matrix4().makeBasis(xAxis, t, z2).setPosition(p.x + t.x * off, p.y + t.y * off, p.z + t.z * off);
    geo.applyMatrix4(m); return geo;
  }
  // telescoping joints: black sleeve on the outer tube end, nickel trim ring, knurled thumb screw facing +z
  for (const [s, r] of [[J1, 0.0135], [J2, 0.0120]]) {
    const R2 = r + 0.0042, Lc = 0.052;
    add(coat, placeAlong(lathe([[r - 0.0002, -Lc], [R2 - 0.0012, -Lc], [R2, -Lc + 0.003], [R2, -0.006], [R2 - 0.001, -0.004], [r + 0.0012, 0.0], [r - 0.0012, 0.0005]], 24), s));
    add(nickel, placeAlong(lathe([[R2 - 0.0003, -0.0105], [R2 + 0.0009, -0.0098], [R2 + 0.0009, -0.0068], [R2 - 0.0003, -0.006]], 24), s));
    // thumb screw: shaft + knurled head on the +z side
    const shaft = new THREE.CylinderGeometry(0.0028, 0.0028, 0.008, 10); shaft.rotateX(Math.PI / 2); shaft.translate(0, -0.028, R2 + 0.003); add(nickel, placeAlong(shaft, s));
    const head = new THREE.CylinderGeometry(0.0072, 0.0072, 0.0075, 18); head.rotateX(Math.PI / 2); head.translate(0, -0.028, R2 + 0.0085);
    const hp = head.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i) + 0.028; const a = Math.atan2(y, x), rr = Math.hypot(x, y); if (rr > 0.006) { const k = 1 + 0.06 * Math.cos(a * 18); hp.setXY(i, x * k, y * k - 0.028); } }
    add(blackPlastic, placeAlong(head, s));
  }

  // ------------------------------------------------------------ yoke + shade
  const tip = full.getPoint(1), tipT = full.getTangent(1);
  // end cap on the tube
  add(coat, placeAlong(lathe([[0.0001, 0.0], [0.0118, 0.0], [0.0122, 0.003], [0.0122, 0.016], [0.0112, 0.019], [0.0001, 0.019]], 20), 1, -0.016));
  // knuckle: a ball elbow on the tube end, a short drop link and a fork whose
  // cheek plates carry a pin running along x, so the shade can tip forward/back
  const elbow = tip.clone().addScaledVector(tipT, 0.012);
  const pin = V(elbow.x, elbow.y - 0.050, elbow.z);
  {
    add(coat, new THREE.SphereGeometry(0.0158, 20, 14).translate(elbow.x, elbow.y, elbow.z));
    add(coat, lathe([[0.0001, -0.046], [0.0085, -0.046], [0.0085, -0.004], [0.0110, 0.000], [0.0001, 0.000]], 18).translate(elbow.x, elbow.y, elbow.z));
    add(coat, new RoundedBoxGeometry(0.012, 0.026, 0.022, 2, 0.004).translate(pin.x, pin.y + 0.004, pin.z));
    for (const sx of [-1, 1]) {
      const head = lathe([[0.0001, 0.003], [0.0062, 0.0025], [0.0075, 0.0008], [0.0075, 0]], 18); head.rotateZ(-sx * Math.PI / 2);
      head.translate(pin.x + sx * 0.0175, pin.y, pin.z); add(nickel, head);
    }
  }
  // shade assembly built around the pin (local y down from the pin), slightly tilted toward the seat
  const TILT_X = -0.21, TILT_Z = -0.05; // tipped toward the front (+z) and slightly back toward the seat
  const shadeM = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(TILT_X, 0, TILT_Z, 'XYZ')).setPosition(pin.x, pin.y, pin.z);
  const sAdd = (mat, geo) => add(mat, geo.applyMatrix4(shadeM));
  const CUP_TOP = -0.050, CROWN = -0.092, SH_R = 0.198, SH_D = 0.205;
  const RIM_Y = CROWN - SH_D;
  {
    // fork: two cheek plates around the link, bridge block, crown cup with a nickel ring
    for (const sx of [-1, 1]) sAdd(coat, new RoundedBoxGeometry(0.0045, 0.046, 0.028, 2, 0.0018).translate(sx * 0.0125, -0.014, 0));
    sAdd(coat, new RoundedBoxGeometry(0.032, 0.012, 0.028, 2, 0.004).translate(0, -0.040, 0));
    sAdd(coat, lathe([[0.0001, CUP_TOP + 0.006], [0.0095, CUP_TOP + 0.006], [0.0095, CUP_TOP - 0.006], [0.030, CUP_TOP - 0.010], [0.034, CUP_TOP - 0.014], [0.036, CUP_TOP - 0.032], [0.040, CROWN + 0.004], [0.046, CROWN], [0.0001, CROWN]], 40));
    sAdd(nickel, lathe([[0.0362, CUP_TOP - 0.020], [0.0380, CUP_TOP - 0.021], [0.0380, CUP_TOP - 0.028], [0.0364, CUP_TOP - 0.029]], 40));
  }
  {
    // spun dome profile: rounded crown shoulder, softly flaring skirt, rolled rim
    const N = 36, outer = [], inner = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const r = 0.044 + (SH_R - 0.044) * Math.sin(t * Math.PI / 2) * (0.94 + 0.06 * t);
      const y = CROWN - SH_D * (1 - Math.cos(t * Math.PI / 2)) * (0.86 + 0.14 * t);
      outer.push([r, y]); inner.push([Math.max(0.03, r - 0.0012), y - 0.001]);
    }
    const go = lathe(outer.slice().reverse(), 72); sAdd(coatShade, go);
    // inner (gloss white enamel), front-facing toward the inside
    const gi = lathe(inner, 72, true); sAdd(enamel, gi);
    const crownDisk = new THREE.CircleGeometry(0.031, 36); crownDisk.rotateX(Math.PI / 2); crownDisk.translate(0, CROWN - 0.0015, 0); sAdd(enamel, crownDisk);
    const rimR = outer[N][0], rimY = outer[N][1];
    const bead = new THREE.TorusGeometry(rimR - 0.0004, 0.0024, 8, 120); bead.rotateX(Math.PI / 2); bead.translate(0, rimY + 0.0008, 0); sAdd(coatShade, bead);
    // E27 socket (white thermoplastic with a ribbed shade ring)
    sAdd(whitePlastic, lathe([[0.0001, CROWN - 0.001], [0.021, CROWN - 0.001], [0.021, CROWN - 0.010], [0.026, CROWN - 0.011], [0.026, CROWN - 0.016], [0.0195, CROWN - 0.017], [0.0195, CROWN - 0.060], [0.0175, CROWN - 0.064], [0.0001, CROWN - 0.064]], 32));
    // G95 frosted globe bulb, glowing
    const bp = [];
    const NECK = CROWN - 0.064, GC = NECK - 0.020 - 0.0475;
    bp.push([0.0001, NECK], [0.0135, NECK], [0.0140, NECK - 0.008]);
    for (let i = 0; i <= 18; i++) { const a = Math.asin(0.016 / 0.0475) + (Math.PI - Math.asin(0.016 / 0.0475)) * (i / 18); bp.push([Math.max(0.0001, Math.sin(a) * 0.0475), GC + Math.cos(a) * 0.0475]); }
    const bulb = lathe(bp, 32); sAdd(bulbGlass, bulb);
  }
  // warm light pool from the bulb (shadow-casting so the stem and base read in it)
  {
    const bulbBottom = V(0, CROWN - 0.064 - 0.020 - 0.095 - 0.004, 0).applyMatrix4(shadeM);
    const aim = V(0, -2, 0).applyMatrix4(shadeM);
    const spot = new THREE.SpotLight(0xffc68a, 24, 0, Math.PI * 0.25, 0.55, 2);
    spot.position.copy(bulbBottom); spot.target.position.copy(aim);
    spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = 0.02; spot.shadow.bias = -0.0005;
    group.add(spot); group.add(spot.target);
    // faint fill so the lit shade interior brightens nearby surfaces a little
    const fill = new THREE.PointLight(0xffd2a0, 0.6, 1.2, 2); fill.position.copy(bulbBottom).add(V(0, -0.05, 0)); group.add(fill);
  }

  // ------------------------------------------------------------ cable
  {
    const CR = 0.0034;
    // exits a grommet low on the back of the marble, drops to the floor, wanders toward the wall
    const ex = V(-0.03, 0.026, -R + 0.0005);
    const pts = [ex, V(-0.032, 0.016, -R - 0.018), V(-0.04, CR, -R - 0.06), V(-0.08, CR, -0.36), V(-0.16, CR, -0.50), V(-0.21, CR, -0.66), V(-0.19, CR, -0.82), V(-0.13, CR, -0.96), V(-0.13, CR, -1.08), V(-0.20, CR, -1.18), V(-0.33, CR, -1.22)];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const L = curve.getLength(), sw = 0.30 / L * 0 + Math.min(0.62, 0.9 / L); // foot switch about 0.9 m along the cord
    const SWL = 0.072, gap = (SWL * 0.5 - 0.004) / L;
    const sp = curve.getSpacedPoints(240);
    const i1 = Math.round(240 * (sw - gap)), i2 = Math.round(240 * (sw + gap));
    add(fabric, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp.slice(0, i1 + 1)), 110, CR, 8, false));
    const plugS = 1 - 0.05 / L, i3 = Math.round(240 * plugS);
    add(fabric, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sp.slice(i2, i3 + 1)), 90, CR, 8, false));
    // grommet in the marble
    const gr = new THREE.TorusGeometry(0.0048, 0.0018, 8, 16); gr.translate(ex.x, ex.y, ex.z); add(blackPlastic, gr);
    // inline rocker foot switch: body, strain reliefs, tilted rocker paddle
    const p = curve.getPointAt(sw), t = curve.getTangentAt(sw);
    const yaw = Math.atan2(t.x, t.z);
    const swM = new THREE.Matrix4().makeRotationY(yaw).setPosition(p.x, 0, p.z);
    const body = new RoundedBoxGeometry(0.046, 0.022, SWL, 3, 0.009); body.translate(0, 0.011, 0); add(blackPlastic, body.applyMatrix4(swM));
    for (const sz of [-1, 1]) { const sr = lathe([[0.0040, 0], [0.0062, 0.0], [0.0058, 0.006], [0.0044, 0.012], [0.0036, 0.014]], 12); sr.rotateX(sz * Math.PI / 2); sr.translate(0, CR, sz * (SWL / 2 - 0.004)); add(blackPlastic, sr.applyMatrix4(swM)); }
    const rocker = new RoundedBoxGeometry(0.032, 0.006, 0.040, 2, 0.0025); rocker.rotateX(0.10); rocker.translate(0, 0.0235, 0.002); add(blackPlastic, rocker.applyMatrix4(swM));
    const dot = new THREE.CylinderGeometry(0.0022, 0.0022, 0.0008, 12); dot.rotateX(0.10); dot.translate(0, 0.0272, 0.014); add(whitePlastic, dot.applyMatrix4(swM));
    // plug lying on the floor at the end of the cord (round two-pin body)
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

  // centre footprint on x/z = 0, rest on y = 0 (lights and decal move with it)
  const box = new THREE.Box3();
  for (const ch of group.children) if (ch.isMesh && ch.geometry.boundingBox) box.union(ch.geometry.boundingBox.clone().applyMatrix4(ch.matrix));
  const c = box.getCenter(new THREE.Vector3());
  for (const ch of group.children) { ch.position.x -= c.x; ch.position.z -= c.z; ch.position.y -= box.min.y; }
  return group;
}
