// Living-room aquarium "complete set": semi-gloss black melamine stand cabinet with two overlay doors
// and brushed bar handles, a glass tank in black ABS bottom/top frames with corner caps and a hinged
// black hood (feed flap, finger notch, hinge, cable cut-out), warm natural gravel with real pebbles,
// purple plastic plant with pink/red/white flower clusters, moss clump, red plant, driftwood, rocks,
// internal filter + heater, a dim LED under the hood with faint caustics.
// Glass/water: transmissive attenuating volume + additive Fresnel room reflections on the outside,
// total-internal-reflection silvering on the inside of the end panes, green float-glass edges,
// black silicone, green depth haze, limescale/algae/dust overlays.
// Units: metres. Bottom on y = 0, centred on x/z = 0, front faces +z.
import { RoundedBoxGeometry } from '../vendor/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function build(THREE) {
  const group = new THREE.Group();
  group.name = 'aquarium';

  // ------------------------------------------------------------------ dimensions
  const SW = 0.81, SD = 0.41, SH = 0.70;          // stand
  const SLAB = 0.028;                              // stand top slab
  const HW = SW / 2, HD = SD / 2;
  const TZ = -0.003;                               // tank sits a few mm back on the stand (front ledge ~9 mm)
  const TW = 0.80, TD = 0.40, THW = TW / 2, THD = TD / 2;
  const RUB = 0.0015;                              // rubber foot strip under the bottom frame
  const BF = 0.035;                                // bottom frame height
  const GY0 = SH + RUB + BF, GY1 = GY0 + 0.45;     // visible glass
  const RIM = 0.028, LID = 0.05;
  const TOP = GY1 + RIM + LID;                     // ~1.265
  const GT = 0.006;                                // glass thickness
  const GX = THW - 0.003, GZ = THD - 0.003;        // glass outer faces (frames 3 mm proud)
  const WL = GY1 - 0.025;                          // water line

  // ------------------------------------------------------------------ helpers
  let seed = 4127;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rr = (a, b) => a + (b - a) * rnd();
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.03; } return s / n; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tex = (c, srgb, rep) => {
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  function normalFromHeight(hf, w, h, strength, wrap = true) {
    const c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    const at = (x, y) => { if (wrap) { x = (x + w) % w; y = (y + h) % h; } else { x = clamp(x, 0, w - 1); y = clamp(y, 0, h - 1); } return hf[y * w + x]; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return c;
  }
  const geos = new Map();                          // material -> geometries (merged at the end)
  const add = (mat, g) => { if (!geos.has(mat)) geos.set(mat, []); geos.get(mat).push(g); };
  const box = (w, h, d, x, y, z, r = 0, seg = 2) => {
    const g = r > 0 ? new RoundedBoxGeometry(w, h, d, seg, r) : new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z); return g;
  };
  const toNonIndexed = (g) => (g.index ? g.toNonIndexed() : g);
  const clean = (g) => { g = toNonIndexed(g); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) { g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); } return g; };
  function shade(hex, k) {
    const c = new THREE.Color(hex); return '#' + new THREE.Color(clamp(c.r * k, 0, 1), clamp(c.g * k, 0, 1), clamp(c.b * k, 0, 1)).getHexString();
  }

  // ================================================================== ROOM REFLECTION CUBE
  // cream walls, cluster ring ceiling lamp, night balcony glass + curtain, dark TV, sofa side of the room
  function roomCube() {
    const S = 256, faces = [];
    const wall = (ctx, base) => { ctx.fillStyle = base; ctx.fillRect(0, 0, S, S); const g = ctx.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.25)'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S); };
    const floor = (ctx, y0) => { ctx.fillStyle = '#aaa396'; ctx.fillRect(0, y0, S, S - y0); ctx.strokeStyle = 'rgba(120,110,95,0.5)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * S / 5, y0); ctx.lineTo(i * S / 5 + (i - 2.5) * 30, S); ctx.stroke(); } };
    const rings = (ctx, cx, cy, r, lw) => {
      ctx.save(); ctx.lineWidth = lw; ctx.strokeStyle = '#ffffff'; ctx.shadowColor = '#fffbe8'; ctx.shadowBlur = lw * 2.5;
      for (const [x, y] of [[0, 0], [r * 1.9, r * 0.5], [r * 0.6, r * 1.9], [r * 2.2, -r * 1.4], [-r * 1.6, r * 1.2]]) { ctx.beginPath(); ctx.arc(cx + x, cy + y, r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    };
    for (let f = 0; f < 6; f++) {
      const c = canvas(S, S), ctx = c.getContext('2d');
      if (f === 2) {                                    // +y ceiling with ring-lamp cluster
        ctx.fillStyle = '#b4aea3'; ctx.fillRect(0, 0, S, S);
        rings(ctx, 110, 150, 15, 8);
      } else if (f === 3) {                             // -y floor
        floor(ctx, 0);
      } else {
        wall(ctx, '#a29b8f'); floor(ctx, 186);
        ctx.fillStyle = 'rgba(60,50,40,0.35)'; ctx.fillRect(0, 182, S, 5); // skirting
        if (f === 4) {                                  // +z: room in front (balcony doors, sofa, coffee table, lamp)
          ctx.fillStyle = '#1c2024'; ctx.fillRect(20, 36, 150, 150);          // night glass
          ctx.fillStyle = '#9a958c'; for (const x of [20, 70, 120, 168]) ctx.fillRect(x, 36, 4, 150);
          ctx.fillStyle = '#3b3632'; ctx.fillRect(26, 120, 40, 30);
          ctx.fillStyle = 'rgba(255,240,200,0.6)'; ctx.beginPath(); ctx.arc(90, 80, 7, 0, 7); ctx.fill();
          for (let x = 176; x < 236; x += 7) { ctx.fillStyle = (x / 7) % 2 ? '#efe9dc' : '#cfc6b4'; ctx.fillRect(x, 20, 7, 166); }
          ctx.fillStyle = '#2e2b2a'; ctx.fillRect(0, 150, 120, 40); ctx.fillStyle = '#b07a44'; ctx.fillRect(110, 168, 90, 20);
          rings(ctx, 80, 22, 14, 8);
        } else if (f === 1) {                           // -x: curtain + balcony glass
          ctx.fillStyle = '#23272b'; ctx.fillRect(0, 30, 140, 156);
          for (let x = 130; x < 220; x += 8) { ctx.fillStyle = (x / 8) % 2 ? '#efe9dc' : '#d0c8b6'; ctx.fillRect(x, 14, 8, 172); }
        } else if (f === 0) {                           // +x: TV on the wall + white console
          ctx.fillStyle = '#0d0f11'; ctx.fillRect(30, 40, 190, 110);
          ctx.fillStyle = '#e9e3d4'; ctx.fillRect(10, 150, 236, 36); ctx.fillStyle = '#b8814a'; ctx.fillRect(10, 146, 236, 6);
        } else {                                        // -z wall behind
          ctx.fillStyle = '#9e978b'; ctx.fillRect(0, 0, S, S); floor(ctx, 200);
        }
      }
      faces.push(c);
    }
    const t = new THREE.CubeTexture(faces); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  }
  const env = roomCube();

  // Additive Fresnel reflection layer (sits a hair outside a glass face). The interior behind the glass is
  // much darker than the room, so the mirror image of the room dominates, as in the photos.
  // tirMode: inside of an end pane; only mirrors when the eye looks in through the FRONT pane (frontZ, local)
  function fresnelReflect(envTex, f0, gain, tirMode = false, frontZ = 0) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.035, envMap: envTex, envMapIntensity: 1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    m.onBeforeCompile = (s) => {
      if (tirMode) {
        s.vertexShader = 'varying float vFrontVis;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          vFrontVis = dot(normalize(normalMatrix * vec3(0.0, 0.0, 1.0)), -(modelViewMatrix * vec4(0.0, 0.0, ${frontZ.toFixed(4)}, 1.0)).xyz);`);
        s.fragmentShader = 'varying float vFrontVis;\n' + s.fragmentShader;
      }
      s.fragmentShader = s.fragmentShader.replace('#include <tonemapping_fragment>', `
        {
          float ndv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
          float F = ${tirMode ? `smoothstep(0.80, 0.55, ndv) * ${f0.toFixed(3)} + 0.03` : `${f0.toFixed(3)} + (1.0 - ${f0.toFixed(3)}) * pow(1.0 - ndv, 5.0)`};
          gl_FragColor.rgb *= F * ${gain.toFixed(3)}${tirMode ? ' * step(0.0, vFrontVis)' : ''};
        }
        #include <tonemapping_fragment>`);
    };
    return m;
  }

  // ================================================================== TEXTURES
  // ---- black melamine: very faint wood-grain print, semi-gloss, smudges/fingerprints
  function melamine(w, h, opts = {}) {
    const col = canvas(w, h), rc = canvas(w, h), cc = col.getContext('2d'), rcx = rc.getContext('2d');
    const ci = cc.createImageData(w, h), ri = rcx.createImageData(w, h), hf = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h;
      const g = fbm(u * 3, v * 40 + fbm(u * 2, v * 3) * 6, 3);          // grain streaks
      const n = fbm(u * 60, v * 60, 2);
      let L = 15 + (g - 0.5) * 5 + (n - 0.5) * 2;
      let R = 0.30 + (n - 0.5) * 0.06 + (g - 0.5) * 0.05;
      if (opts.smudges) for (const s of opts.smudges) {
        const dx = (u - s[0]) / s[2], dy = (v - s[1]) / s[3], dd = dx * dx + dy * dy;
        if (dd < 1) {
          // fingerprint: whorl ridges inside the blob
          const ridge = 0.5 + 0.5 * Math.sin(Math.hypot(dx, dy) * 38 + fbm(u * 50, v * 50, 2) * 4);
          const k = (1 - dd) * (0.45 + 0.35 * ridge);
          R += k * s[4]; L += k * s[5];
        }
      }
      if (opts.dust) {
        const dk = opts.dust(u, v);
        const speck = hash(x * 3 + 7, y * 5 + 1) > 0.985 ? 1 : 0;
        L += dk * (14 + speck * 40) * (0.6 + 0.8 * fbm(u * 30, v * 30, 2)); R += dk * 0.4;
      }
      if (opts.rings) for (const s of opts.rings) {
        const d = Math.hypot((u - s[0]) * opts.aspect, v - s[1]);
        const ring = Math.exp(-Math.pow((d - s[2]) / 0.0025, 2)) * (0.6 + 0.4 * vnoise(Math.atan2(v - s[1], u - s[0]) * 6, 3));
        const fill = d < s[2] ? 0.15 * fbm(u * 200, v * 200, 1) : 0;
        L += (ring * 55 + fill * 20) * s[3]; R += (ring * 0.4 + fill * 0.2) * s[3];
      }
      if (opts.chips) for (const s of opts.chips) {                     // worn/chipped corners: lighter grey core board
        const d = Math.hypot((u - s[0]) / s[2], (v - s[1]) / s[3]);
        if (d < 1 && fbm(u * 300, v * 300, 2) > 0.45 + d * 0.3) { L = 70 + fbm(u * 500, v * 500, 1) * 30; R = 0.8; }
      }
      const i = (y * w + x) * 4; L = clamp(L, 0, 255);
      ci.data[i] = L; ci.data[i + 1] = L; ci.data[i + 2] = L * 1.02; ci.data[i + 3] = 255;
      const rv = clamp(R, 0.05, 1) * 255; ri.data[i] = rv; ri.data[i + 1] = rv; ri.data[i + 2] = rv; ri.data[i + 3] = 255;
      hf[y * w + x] = g * 0.6 + n * 0.4;
    }
    cc.putImageData(ci, 0, 0); rcx.putImageData(ri, 0, 0);
    return { map: tex(col, true), roughnessMap: tex(rc, false), normalMap: tex(normalFromHeight(hf, w, h, 0.6), false) };
  }
  const melCarcass = melamine(256, 512, { chips: [[0.02, 0.995, 0.03, 0.01], [0.97, 0.993, 0.04, 0.012]] });
  // fingerprint / palm smudges around the handle side of each door (u 0..1 across the door face)
  const melDoorL = melamine(256, 512, { smudges: [[0.88, 0.25, 0.10, 0.05, 0.22, 5], [0.93, 0.33, 0.05, 0.03, 0.2, 4], [0.80, 0.19, 0.05, 0.025, 0.24, 6], [0.7, 0.85, 0.2, 0.08, 0.12, 3]], chips: [[0.01, 0.995, 0.05, 0.008]] });
  const melDoorR = melamine(256, 512, { smudges: [[0.12, 0.27, 0.09, 0.05, 0.22, 6], [0.07, 0.36, 0.05, 0.03, 0.2, 4], [0.25, 0.2, 0.05, 0.025, 0.2, 5], [0.5, 0.92, 0.25, 0.05, 0.14, 4]] });
  // top slab: dust settled along the front ledge + limescale rings near the front edge
  const melTop = melamine(1024, 512, {
    aspect: SW / SD,
    dust: (u, v) => clamp((v - 0.93) / 0.07, 0, 1) * 0.9 + clamp((0.04 - v) / 0.04, 0, 1) * 0.7 + clamp((0.012 - Math.min(u, 1 - u)) / 0.012, 0, 1) * 0.6 + 0.06,
    rings: [[0.18, 0.965, 0.010, 1], [0.205, 0.972, 0.007, 0.7], [0.63, 0.962, 0.012, 0.8], [0.66, 0.975, 0.005, 0.6]],
  });

  // ---- black ABS plastic frames/lid: fine moulded texture
  function plastic(w, h, opts = {}) {
    const col = canvas(w, h), rc = canvas(w, h), cc = col.getContext('2d'), rcx = rc.getContext('2d');
    const ci = cc.createImageData(w, h), ri = rcx.createImageData(w, h), hf = new Float32Array(w * h);
    const r0 = opts.r ?? 0.5;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h, n = vnoise(x * 0.9, y * 0.9), m = fbm(u * 8, v * 8, 3);
      let L = 22 + (m - 0.5) * 4 + (n - 0.5) * 3, R = r0 + (n - 0.5) * 0.12 + (m - 0.5) * 0.08;
      if (opts.dust) { const k = opts.dust(u, v, m); const sp = hash(x * 7 + 3, y * 11 + 5) > 0.992 ? 1 : 0; L += k * (16 + sp * 50); R += k * 0.25; }
      if (opts.marks) for (const s of opts.marks) { const dx = (u - s[0]) / s[2], dy = (v - s[1]) / s[3], dd = dx * dx + dy * dy; if (dd < 1) { const ridge = 0.5 + 0.5 * Math.sin(Math.sqrt(dd) * 30); R -= (1 - dd) * 0.25 * ridge; L += (1 - dd) * 3; } }
      const i = (y * w + x) * 4; L = clamp(L, 0, 255);
      ci.data[i] = L; ci.data[i + 1] = L; ci.data[i + 2] = L; ci.data[i + 3] = 255;
      const rv = clamp(R, 0.05, 1) * 255; ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = rv; ri.data[i + 3] = 255;
      hf[y * w + x] = n;
    }
    cc.putImageData(ci, 0, 0); rcx.putImageData(ri, 0, 0);
    return { map: tex(col, true), roughnessMap: tex(rc, false), normalMap: tex(normalFromHeight(hf, w, h, 0.5), false) };
  }
  const plFrame = plastic(256, 256, { r: 0.36 });
  // lid top (RoundedBox top face uv: u along x, v along z, v = 0 at the back): dust heavier at the back and
  // in streaks, finger marks at the front flap
  const plLid = plastic(1024, 512, {
    r: 0.55,
    dust: (u, v, m) => clamp(0.15 + 0.55 * (1 - v) * m + 0.35 * Math.pow(fbm(u * 6, v * 2, 3), 3) * 2, 0, 1) * (v > 0.92 ? 0.4 : 1),
    marks: [[0.45, 0.88, 0.05, 0.05], [0.55, 0.9, 0.04, 0.04], [0.2, 0.86, 0.05, 0.05], [0.8, 0.84, 0.04, 0.05]],
  });

  // ---- brushed steel
  function brushed() {
    const w = 64, h = 512, c = canvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = 0.26 + (vnoise(x * 2.5, y * 0.03) - 0.5) * 0.16 + (hash(x, y >> 4) - 0.5) * 0.06;
      const i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = clamp(v, 0, 1) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0); return tex(c, false);
  }

  // ---- gravel: warm mixed natural pebbles 3-8 mm
  const PEB = ['#b8955e', '#a07a48', '#c9a876', '#8a6a44', '#d4bc90', '#6e5a40', '#a08a64', '#c2b08a', '#7d6c55', '#b09060', '#9a7a52', '#d8c8a4'];
  function drawPebbles(cc, hctx, w, h, ppm, density, smin, smax, wrap) {
    const n = Math.floor((w / ppm) * (h / ppm) / (0.006 * 0.005) * density);
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h;
      const s = (smin + Math.pow(rnd(), 1.6) * (smax - smin)) * ppm / 2;
      const ar = rr(0.6, 1), rot = rnd() * Math.PI;
      let colr = PEB[Math.floor(rnd() * PEB.length)];
      if (rnd() < 0.06) colr = '#3a3029'; if (rnd() < 0.04) colr = '#ece2cc'; if (rnd() < 0.05) colr = '#6a6660';
      const offs = wrap ? [0, -w, w] : [0], offsY = wrap ? [0, -h, h] : [0];
      for (const ox of offs) for (const oy of offsY) {
        const px = x + ox, py = y + oy;
        if (px < -s * 2 || px > w + s * 2 || py < -s * 2 || py > h + s * 2) continue;
        cc.save(); cc.translate(px, py); cc.rotate(rot); cc.scale(1, ar);
        // contact shadow / gap darkening
        cc.fillStyle = 'rgba(20,14,8,0.55)'; cc.beginPath(); cc.arc(s * 0.12, s * 0.18, s * 1.12, 0, Math.PI * 2); cc.fill();
        const g = cc.createRadialGradient(-s * 0.35, -s * 0.4, s * 0.05, 0, 0, s);
        g.addColorStop(0, shade(colr, 1.3)); g.addColorStop(0.5, colr); g.addColorStop(1, shade(colr, 0.5));
        cc.fillStyle = g; cc.beginPath(); cc.arc(0, 0, s, 0, Math.PI * 2); cc.fill();
        // speckle/veins on the stone
        if (rnd() < 0.4) { cc.strokeStyle = 'rgba(255,250,235,0.18)'; cc.lineWidth = Math.max(0.6, s * 0.12); cc.beginPath(); cc.moveTo(-s * 0.7, rr(-0.4, 0.4) * s); cc.lineTo(s * 0.7, rr(-0.4, 0.4) * s); cc.stroke(); }
        // tiny specular glint
        cc.fillStyle = 'rgba(255,255,245,0.35)'; cc.beginPath(); cc.arc(-s * 0.35, -s * 0.4, s * 0.18, 0, Math.PI * 2); cc.fill();
        cc.restore();
        if (hctx) {
          hctx.save(); hctx.translate(px, py); hctx.rotate(rot); hctx.scale(1, ar);
          const hg = hctx.createRadialGradient(0, 0, 0, 0, 0, s);
          hg.addColorStop(0, '#fff'); hg.addColorStop(0.6, '#bbb'); hg.addColorStop(1, '#000');
          hctx.globalCompositeOperation = 'lighten'; hctx.fillStyle = hg; hctx.beginPath(); hctx.arc(0, 0, s, 0, Math.PI * 2); hctx.fill(); hctx.restore();
        }
      }
    }
  }
  function gravelTex(w, h, wm) {
    const col = canvas(w, h), cc = col.getContext('2d');
    cc.fillStyle = '#2e251a'; cc.fillRect(0, 0, w, h);
    const ppm = w / wm;
    const hc = canvas(w, h), hctx = hc.getContext('2d'); hctx.fillStyle = '#000'; hctx.fillRect(0, 0, w, h);
    drawPebbles(cc, hctx, w, h, ppm, 1.5, 0.0035, 0.0095, true);
    // detritus/mulm specks in the low spots
    const hd0 = hctx.getImageData(0, 0, w, h).data, im = cc.getImageData(0, 0, w, h), d = im.data;
    for (let i = 0; i < w * h; i++) {
      const hv = hd0[i * 4] / 255, x = i % w, y = (i / w) | 0;
      const k = clamp((0.35 - hv) / 0.35, 0, 1) * (0.5 + 0.5 * fbm(x / 40, y / 40, 2));
      d[i * 4] *= 1 - k * 0.5; d[i * 4 + 1] *= 1 - k * 0.45; d[i * 4 + 2] *= 1 - k * 0.55;
    }
    cc.putImageData(im, 0, 0);
    const hf = new Float32Array(w * h); for (let i = 0; i < w * h; i++) hf[i] = hd0[i * 4] / 255;
    // faint caustic network (emissive), only meaningful with the hood light on
    const cv = canvas(256, 256), cx = cv.getContext('2d'), ci = cx.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const a = fbm(x / 22, y / 22, 3), b = fbm(x / 17 + 40, y / 17 + 9, 3);
      const l1 = Math.pow(1 - Math.abs(Math.sin(a * 18)), 10), l2 = Math.pow(1 - Math.abs(Math.sin(b * 15)), 10);
      const v = clamp(Math.max(l1, l2) * 0.9 + l1 * l2, 0, 1) * 255, i = (y * 256 + x) * 4;
      ci.data[i] = v * 0.9; ci.data[i + 1] = v; ci.data[i + 2] = v; ci.data[i + 3] = 255;
    }
    cx.putImageData(ci, 0, 0);
    return { map: tex(col, true), normalMap: tex(normalFromHeight(hf, w, h, 3.5), false), caustic: tex(cv, true) };
  }
  // dense side-section of gravel pressed against the glass (not tiled; 0.80 x 0.08 m)
  function gravelSection() {
    const w = 2048, h = 208, ppm = w / 0.80, c = canvas(w, h), cc = c.getContext('2d');
    cc.fillStyle = '#21190f'; cc.fillRect(0, 0, w, h);
    drawPebbles(cc, null, w, h, ppm, 2.4, 0.0035, 0.009, false);
    // flattened contact patches where stones touch the glass (slightly brighter, crisp)
    for (let i = 0; i < 500; i++) { const x = rnd() * w, y = rnd() * h, s = rr(2, 6); cc.fillStyle = `rgba(255,240,210,${rr(0.04, 0.12)})`; cc.beginPath(); cc.ellipse(x, y, s, s * 0.8, rnd() * 3, 0, 7); cc.fill(); }
    // greenish film near the bottom of the section
    const g = cc.createLinearGradient(0, h * 0.7, 0, h); g.addColorStop(0, 'rgba(40,60,30,0)'); g.addColorStop(1, 'rgba(40,60,30,0.35)'); cc.fillStyle = g; cc.fillRect(0, 0, w, h);
    const t = tex(c, true); t.wrapS = THREE.RepeatWrapping; return t;
  }

  // ================================================================== MATERIALS
  const M = {};
  const melOpts = (t, ns = 0.12) => ({ color: 0xffffff, ...t, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(ns, ns), clearcoat: 0.6, clearcoatRoughness: 0.07, envMap: env, envMapIntensity: 0.9 });
  M.melamine = new THREE.MeshPhysicalMaterial(melOpts(melCarcass, 0.15));
  M.doorL = new THREE.MeshPhysicalMaterial(melOpts(melDoorL));
  M.doorR = new THREE.MeshPhysicalMaterial(melOpts(melDoorR));
  M.top = new THREE.MeshPhysicalMaterial(melOpts(melTop));
  M.shadowGap = new THREE.MeshStandardMaterial({ color: 0x070707, roughness: 0.9 });
  M.carcassIn = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.6 });
  M.frame = new THREE.MeshPhysicalMaterial({ color: 0xffffff, ...plFrame, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(0.2, 0.2), clearcoat: 0.3, clearcoatRoughness: 0.25, envMap: env, envMapIntensity: 0.8 });
  M.cap = new THREE.MeshPhysicalMaterial({ color: 0x1c1c1c, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.12, envMap: env, envMapIntensity: 0.9 });
  M.lid = new THREE.MeshStandardMaterial({ color: 0xffffff, ...plLid, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(0.2, 0.2), envMap: env, envMapIntensity: 0.8 });
  M.rubber = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.95 });
  const br = brushed();
  M.steel = new THREE.MeshStandardMaterial({ color: 0xd0d0d0, metalness: 1, roughness: 1, roughnessMap: br, envMap: env, envMapIntensity: 1.7 });
  M.silicone = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.35 });
  M.glassEdge = new THREE.MeshPhysicalMaterial({ color: 0x3d6b52, emissive: 0x0e2418, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env });
  M.backFilm = new THREE.MeshStandardMaterial({ color: 0x0c0f12, roughness: 0.45 });

  // Water + front glass as one volume: green-grey attenuation (dimmed interior).
  M.water = new THREE.MeshPhysicalMaterial({
    color: 0x98aa9e, metalness: 0, roughness: 0.03, transmission: 1, ior: 1.33, thickness: 0.12,
    attenuationColor: new THREE.Color(0x6f8a78), attenuationDistance: 0.28,
    specularIntensity: 1, envMap: env, envMapIntensity: 1.0, depthWrite: false,
  });
  // dry glass above the water line
  M.glass = new THREE.MeshPhysicalMaterial({
    color: 0xeef6f0, metalness: 0, roughness: 0.03, transmission: 1, ior: 1.5, thickness: 0.006,
    attenuationColor: new THREE.Color(0x5f8a6a), attenuationDistance: 0.25, envMap: env, envMapIntensity: 1.0,
  });

  // ================================================================== STAND
  const ZDF = HD;                                   // door front
  const DT = 0.018, ZC = ZDF - DT - 0.001;          // carcass front plane (1 mm hinge clearance)
  const ST = 0.018, CY = SH - SLAB;                 // board thickness, carcass top
  const sideD = ZC + HD;
  // sides to floor (front edge flush with carcass front, edge band = rounded corner)
  add(M.melamine, box(ST, CY, sideD, -HW + ST / 2, CY / 2, (ZC - HD) / 2, 0.0012));
  add(M.melamine, box(ST, CY, sideD, HW - ST / 2, CY / 2, (ZC - HD) / 2, 0.0012));
  // top slab, ~0 overhang, 1.5 mm edge radius (edge band catches light)
  add(M.top, box(SW, SLAB, SD, 0, SH - SLAB / 2, 0, 0.0018, 3));
  // recessed plinth kick board, bottom shelf, interior + back panel
  add(M.melamine, box(SW - 2 * ST, 0.062, ST, 0, 0.031, ZC - 0.025 - ST / 2, 0.001));
  add(M.carcassIn, box(SW - 2 * ST, CY, 0.006, 0, CY / 2, -HD + 0.008));
  add(M.carcassIn, box(SW - 2 * ST, ST, sideD - 0.01, 0, 0.062 + ST / 2, (ZC - HD) / 2));
  add(M.carcassIn, box(SW - 2 * ST, ST, sideD - 0.03, 0, 0.34, (ZC - HD) / 2 - 0.01));      // shelf
  add(M.carcassIn, box(0.016, CY - 0.08, 0.05, 0, (CY + 0.08) / 2, ZC - 0.03));            // centre mullion behind gap
  // doors (overlay, 2.5 mm reveals); the right door sags very slightly (gap wider at the bottom)
  const DY0 = 0.066, DY1 = CY - 0.0025, DH = DY1 - DY0, DW = (SW - 0.0025 - 0.003) / 2;
  {
    const gl = new RoundedBoxGeometry(DW, DH, DT, 3, 0.0022); gl.translate(-0.00125 - DW / 2, DY0 + DH / 2, ZC + 0.001 + DT / 2); add(M.doorL, gl);
    const gr = new RoundedBoxGeometry(DW, DH, DT, 3, 0.0022); gr.rotateZ(0.0024); gr.translate(0.00125 + DW / 2 + 0.0004, DY0 + DH / 2, ZC + 0.001 + DT / 2); add(M.doorR, gr);
  }
  // bar handles near the meeting edges, ~0.17 m below the door top
  {
    const HL = 0.14, HR = 0.0055, SO = 0.027, hy = DY1 - 0.17;
    for (const hx of [-0.042, 0.046]) {
      const rod = new THREE.CylinderGeometry(HR, HR, HL, 16, 1); rod.translate(hx, hy, ZDF + SO); add(M.steel, rod);
      for (const s of [-1, 1]) {
        const st = new THREE.CylinderGeometry(0.0045, 0.005, SO, 12, 1); st.rotateX(Math.PI / 2); st.translate(hx, hy + s * (HL / 2 - 0.016), ZDF + SO / 2); add(M.steel, st);
        const ro = new THREE.CylinderGeometry(0.0075, 0.0075, 0.002, 16, 1); ro.rotateX(Math.PI / 2); ro.translate(hx, hy + s * (HL / 2 - 0.016), ZDF + 0.001); add(M.steel, ro);
        const cap = new THREE.SphereGeometry(HR, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.5, 1); if (s < 0) cap.rotateX(Math.PI); cap.translate(hx, hy + s * HL / 2, ZDF + SO); add(M.steel, cap);
      }
    }
  }

  // ================================================================== TANK FRAMES + LID
  const TY = SH + RUB;
  add(M.rubber, box(TW - 0.006, RUB + 0.0004, TD - 0.006, 0, SH + RUB / 2, TZ));
  // bottom channel with a slight chamfer step at the top + moulded corner caps
  add(M.frame, box(TW, BF - 0.004, TD, 0, TY + (BF - 0.004) / 2, TZ, 0.003));
  add(M.frame, box(TW - 0.004, 0.0045, TD - 0.004, 0, TY + BF - 0.00225, TZ, 0.0015));
  add(M.shadowGap, box(TW - 0.01, 0.0012, TD + 0.0004, 0, TY + 0.012, TZ));                 // moulding groove
  add(M.shadowGap, box(TW + 0.0004, 0.0012, TD - 0.01, 0, TY + 0.012, TZ));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add(M.cap, box(0.04, BF + 0.001, 0.04, sx * (THW - 0.0195), TY + BF / 2, TZ + sz * (THD - 0.0195), 0.004, 2));
    add(M.cap, box(0.036, RIM + 0.0015, 0.036, sx * (THW - 0.0175), GY1 + RIM / 2, TZ + sz * (THD - 0.0175), 0.004, 2));
  }
  // top rim: four bars around the glass
  const RY = GY1 + RIM / 2;
  add(M.frame, box(TW, RIM, 0.024, 0, RY, TZ + THD - 0.012, 0.003));
  add(M.frame, box(TW, RIM, 0.024, 0, RY, TZ - THD + 0.012, 0.003));
  add(M.frame, box(0.024, RIM, TD - 0.044, -THW + 0.012, RY, TZ, 0.003));
  add(M.frame, box(0.024, RIM, TD - 0.044, THW - 0.012, RY, TZ, 0.003));
  add(M.frame, box(TW - 0.04, 0.004, TD - 0.04, 0, GY1 + RIM - 0.002, TZ));        // lid seat (blocks the gap)
  add(M.shadowGap, box(TW + 0.0004, 0.0015, TD + 0.0004, 0, GY1 + RIM + 0.0006, TZ)); // rim/lid parting line
  // lid: fixed rear section + hinged front feed flap with a hairline gap, 4 mm edge radius
  const LY0 = GY1 + RIM + 0.0013, LH = LID - 0.0013;
  const FL = 0.13;                                   // flap depth
  const rearD = TD - FL - 0.002;
  add(M.lid, box(TW - 0.002, LH, rearD, 0, LY0 + LH / 2, TZ - THD + rearD / 2, 0.004, 3));
  add(M.lid, box(TW - 0.002, LH - 0.0015, FL, 0, LY0 + (LH - 0.0015) / 2, TZ + THD - FL / 2, 0.004, 3));
  add(M.shadowGap, box(TW - 0.012, LH - 0.004, 0.0025, 0, LY0 + (LH - 0.004) / 2, TZ + THD - FL - 0.001));
  // hinge barrels along the flap line
  for (const hx of [-0.25, 0.25]) { const hb = new THREE.CylinderGeometry(0.0035, 0.0035, 0.07, 10); hb.rotateZ(Math.PI / 2); hb.translate(hx, LY0 + LH - 0.0005, TZ + THD - FL - 0.001); add(M.cap, hb); }
  // finger notch at the front of the flap
  add(M.shadowGap, box(0.07, 0.0035, 0.016, 0, LY0 + LH - 0.0012, TZ + THD - 0.012, 0.0015));
  add(M.cap, box(0.074, 0.002, 0.0025, 0, LY0 + LH - 0.0005, TZ + THD - 0.0035, 0.0009));
  // vent slots on the rear section (light housing) + cable cut-out at the back right
  for (let k = 0; k < 7; k++) add(M.shadowGap, box(0.09, 0.0012, 0.004, -0.2 + k * 0.004 * 0 + 0, LY0 + LH + 0.0001, TZ - THD + 0.05 + k * 0.012));
  add(M.shadowGap, box(0.04, 0.02, 0.012, 0.32, LY0 + LH - 0.009, TZ - THD + 0.004, 0.002));
  // slightly lighter rear hinge strip (catches light, seen in 17.jpg)
  add(M.cap, box(TW * 0.86, 0.003, 0.016, 0, LY0 + LH + 0.001, TZ - THD + 0.022, 0.0012));

  // ================================================================== GLASS / WATER
  const iz0 = TZ - GZ, iz1 = TZ + GZ;               // glass outer z
  {
    const wg = new THREE.BoxGeometry(2 * GX, WL - GY0 + 0.004, 2 * GZ); wg.translate(0, (WL + GY0 - 0.004) / 2, TZ);
    const water = new THREE.Mesh(wg, M.water); water.name = 'water+glass'; water.renderOrder = 1; group.add(water);
    const bh = GY1 - WL + 0.003, by = (WL + GY1) / 2;
    const gb = mergeGeometries([
      box(2 * GX, bh, GT, 0, by, iz1 - GT / 2), box(2 * GX, bh, GT, 0, by, iz0 + GT / 2),
      box(GT, bh, 2 * GZ - 2 * GT, -GX + GT / 2, by, TZ), box(GT, bh, 2 * GZ - 2 * GT, GX - GT / 2, by, TZ),
    ].map(clean));
    const gm = new THREE.Mesh(gb, M.glass); group.add(gm);
  }
  add(M.backFilm, box(2 * GX - 0.002, GY1 - GY0, 0.0008, 0, (GY0 + GY1) / 2, iz0 - 0.0006));
  // green float-glass edges seen at the corners and at the frames
  for (const sx of [-1, 1]) {
    add(M.glassEdge, box(GT, GY1 - GY0, 0.0006, sx * (GX - GT / 2), (GY0 + GY1) / 2, iz1 + 0.0004));
    add(M.glassEdge, box(0.0006, GY1 - GY0, GT, sx * (GX + 0.0004), (GY0 + GY1) / 2, iz1 - GT / 2));
    add(M.glassEdge, box(0.0006, GY1 - GY0, GT, sx * (GX + 0.0004), (GY0 + GY1) / 2, iz0 + GT / 2));
    add(M.glassEdge, box(GT, GY1 - GY0, 0.0006, sx * (GX - GT / 2), (GY0 + GY1) / 2, iz0 - 0.0009));
  }
  for (const [y, s] of [[GY0 + 0.0015, 1], [GY1 - 0.0015, 1]]) add(M.glassEdge, box(2 * GX - 0.01, 0.003 * s, 0.0004, 0, y, iz1 + 0.0003));
  // black silicone beads in the four vertical inner corners + along the base
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const b = new THREE.CylinderGeometry(0.0045, 0.0045, GY1 - GY0 - 0.004, 4, 1);
    b.rotateY(Math.PI / 4); b.translate(sx * (GX - GT - 0.0012), (GY0 + GY1) / 2, TZ + sz * (GZ - GT - 0.0012)); add(M.silicone, b);
  }
  add(M.silicone, box(2 * GX - 2 * GT, 0.005, 0.005, 0, GY0 + 0.0025, iz1 - GT - 0.0025));
  add(M.silicone, box(2 * GX - 2 * GT, 0.005, 0.005, 0, GY0 + 0.0025, iz0 + GT + 0.0025));

  // ================================================================== GRAVEL
  const IX = GX - GT - 0.0005, IZ0 = iz0 + GT + 0.0005, IZ1 = iz1 - GT - 0.0005;
  const gH = (x, z) => {                             // gravel surface height above glass floor
    const t = (z - IZ1) / (IZ0 - IZ1);                // 0 front .. 1 back
    return 0.055 + t * 0.03 + (fbm(x * 9 + 3, z * 9, 3) - 0.5) * 0.016 + Math.exp(-Math.pow((x + 0.1) / 0.12, 2)) * 0.008 * t;
  };
  const gY = (x, z) => GY0 + 0.002 + gH(x, z);
  let caustic;
  {
    const gt = gravelTex(1024, 512, 0.40);
    caustic = gt.caustic;
    caustic.wrapS = caustic.wrapT = THREE.RepeatWrapping;
    M.gravel = new THREE.MeshStandardMaterial({ map: gt.map, normalMap: gt.normalMap, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.75, color: 0xffffff, emissive: 0x9fb8b0, emissiveMap: caustic, emissiveIntensity: 0.06 });
    [gt.map, gt.normalMap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
    const NX = 60, NZ = 28, w = 2 * IX, d = IZ1 - IZ0;
    const g = new THREE.PlaneGeometry(w, d, NX, NZ); g.rotateX(-Math.PI / 2); g.translate(0, 0, TZ);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, gY(x, z) + (hash(Math.round(x * 900), Math.round(z * 900)) - 0.5) * 0.003);
      uv.setXY(i, (x + IX) / 0.40, (z - IZ0) / 0.20);
    }
    g.computeVertexNormals(); add(M.gravel, g);
    // cross-section skirts pressed against the front and end glass (dense, un-tiled section texture)
    M.gravelSec = new THREE.MeshStandardMaterial({ map: gravelSection(), roughness: 0.7 });
    const skirt = (len, uoff, mk) => {
      const n = 120, pos = [], uvs = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const s = -len / 2 + (len * i) / n; const [x, z] = mk(s);
        const top = gY(x, z) - 0.001, u = (s + len / 2) / 0.80 + uoff;
        pos.push(x, GY0, z, x, top, z); uvs.push(u, 0, u, (top - GY0) / 0.08);
        if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); sg.setIndex(idx); sg.computeVertexNormals(); return sg;
    };
    add(M.gravelSec, skirt(w, 0, (s) => [s, IZ1]));
    add(M.gravelSec, skirt(d, 0.13, (s) => [-IX, TZ - s]));
    add(M.gravelSec, skirt(d, 0.57, (s) => [IX, TZ + s]));

    // real pebble geometry: on the surface (denser at the front) and a row along the glass edges
    const ico = new THREE.IcosahedronGeometry(1, 0), ip = ico.attributes.position;
    const P = [], N = [], C = [];
    const e = new THREE.Euler(), q = new THREE.Quaternion(), v = new THREE.Vector3(), nn = new THREE.Vector3(), cc = new THREE.Color();
    const pebble = (x, y, z, rx, ry, rz, yaw, tilt) => {
      e.set(tilt * rr(-1, 1), yaw, tilt * rr(-1, 1)); q.setFromEuler(e);
      let colr = PEB[Math.floor(rnd() * PEB.length)]; if (rnd() < 0.06) colr = '#3a3029'; if (rnd() < 0.05) colr = '#ece2cc'; if (rnd() < 0.05) colr = '#6a6660';
      cc.set(colr);
      const wob = [rr(0.85, 1.15), rr(0.85, 1.15), rr(0.85, 1.15)];
      for (let i = 0; i < ip.count; i++) {
        const ox = ip.getX(i), oy = ip.getY(i), oz = ip.getZ(i);
        const kx = rx * wob[0], ky = ry * wob[1], kz = rz * wob[2];
        v.set(ox * kx, oy * ky, oz * kz).applyQuaternion(q); P.push(v.x + x, v.y + y, v.z + z);
        nn.set(ox / kx, oy / ky, oz / kz).normalize().applyQuaternion(q); N.push(nn.x, nn.y, nn.z);
        const k = (0.8 + 0.2 * (oy + 1) * 0.5) * rr(0.95, 1.05); C.push(cc.r * k, cc.g * k, cc.b * k);
      }
    };
    const sz = () => { const r = 0.0018 + Math.pow(rnd(), 1.5) * 0.0028; return [r * rr(0.85, 1.3), r * rr(0.45, 0.65), r * rr(0.8, 1.1)]; };
    for (let i = 0; i < 380; i++) {
      const x = rr(-IX + 0.004, IX - 0.004), z = IZ1 - Math.pow(rnd(), 1.6) * (IZ1 - IZ0 - 0.004);
      const [a, b, c] = sz(); pebble(x, gY(x, z) + b * 0.15, z, a, b, c, rnd() * 6.28, 0.35);
    }
    for (let i = 0; i < 150; i++) {                   // front glass row, slightly pushed against the pane
      const x = -IX + 0.003 + (2 * IX - 0.006) * (i + rr(0.1, 0.9)) / 150;
      const [a, b, c] = sz(); pebble(x, gY(x, IZ1) - b * rr(0.1, 0.8), IZ1 - c * 0.85, a, b * 1.3, c, rnd() * 6.28, 0.5);
    }
    for (const sx of [-1, 1]) for (let i = 0; i < 40; i++) {
      const z = IZ0 + 0.004 + (IZ1 - IZ0 - 0.008) * (i + rr(0.1, 0.9)) / 40;
      const [a, b, c] = sz(); pebble(sx * (IX - a * 0.85), gY(sx * IX, z) - b * rr(0.1, 0.8), z, a, b * 1.3, c, rnd() * 6.28, 0.5);
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    M.pebbles = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0x9fb8b0, emissiveIntensity: 0.0 });
    const pm = new THREE.Mesh(pg, M.pebbles); pm.castShadow = true; pm.receiveShadow = true; group.add(pm);
  }

  // ================================================================== PLANTS & DECOR
  function frondTex(main, dark, tipCol) {
    const W = 128, H = 256, c = canvas(W, H), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = shade(dark, 0.8); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.quadraticCurveTo(W / 2 + 6, H / 2, W / 2, 4); ctx.stroke();
    for (let y = H - 8; y > 4; y -= 3) {
      const t = 1 - y / H, len = (16 + 38 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05))) * (0.75 + 0.45 * rnd());
      for (const s of [-1, 1]) {
        const ang = s * (0.5 + 0.5 * rnd()) - Math.PI / 2;
        const x0 = W / 2 + Math.sin(t * Math.PI) * 4, x1 = x0 + Math.cos(ang) * len * 0.9, y1 = y - Math.sin(-ang) * len * 0.5 - len * 0.35;
        const g = ctx.createLinearGradient(x0, y, x1, y1); g.addColorStop(0, dark); g.addColorStop(0.6, main); g.addColorStop(1, tipCol);
        ctx.strokeStyle = g; ctx.lineWidth = 3.2 + rnd() * 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo((x0 + x1) / 2, y - len * 0.1, x1, y1); ctx.stroke();
        // glossy ridge highlight on each needle
        ctx.strokeStyle = 'rgba(255,240,255,0.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y - 1); ctx.quadraticCurveTo((x0 + x1) / 2, y - len * 0.1 - 1, x1, y1 - 1); ctx.stroke();
      }
    }
    return tex(c, true);
  }
  function frondGeo(x0, z0, h, w, yaw, lean, bend) {
    const g = new THREE.PlaneGeometry(w, h, 2, 6); g.translate(0, h / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), t = y / h, x = p.getX(i);
      p.setZ(i, -bend * t * t * h + Math.abs(x) * 0.45); p.setX(i, x * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.1))));
    }
    g.computeVertexNormals();
    g.rotateX(-lean); g.rotateY(yaw); g.translate(x0, 0, z0); return g;
  }
  const plantBase = GY0 + 0.002;
  const plasticLeaf = (map, tint, em) => new THREE.MeshPhysicalMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2, color: tint, emissive: em, emissiveMap: map, emissiveIntensity: 0.25, sheen: 0.3, sheenColor: new THREE.Color(0xd8b0ff) });
  M.darkPlastic = new THREE.MeshStandardMaterial({ color: 0x1d1a1f, roughness: 0.6 });
  {
    M.frondA = plasticLeaf(frondTex('#6a3fb0', '#3a1f66', '#9a70e0'), 0xdcd0f0, 0x5a3a90);
    M.frondB = plasticLeaf(frondTex('#4b2a8a', '#2a1650', '#7a4cc0'), 0xd8ccec, 0x40206a);
    M.frondC = plasticLeaf(frondTex('#7d4cc8', '#432272', '#b48ae8'), 0xe0d4f0, 0x5a3a90);
    const px = -0.13, pz = TZ - 0.03;
    const fl = [];
    for (let i = 0; i < 100; i++) {
      const a = rnd() * Math.PI * 2, r = rr(0, 0.05), h = 0.15 + 0.22 * Math.sqrt(rnd()), x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r * 0.8;
      const yb = gY(x, z) - 0.012;
      const lean = (h < 0.24 ? rr(0.35, 0.7) : rr(0.08, 0.35)), yaw = a + Math.PI / 2 + rr(-0.5, 0.5);
      const g = frondGeo(0, 0, h, rr(0.09, 0.14), yaw, lean, rr(0.1, 0.3));
      g.rotateZ(0.06);
      g.translate(x, yb, z); add([M.frondA, M.frondB, M.frondC][i % 3], g);
      // remember a few frond tips for flower clusters
      if (rnd() < 0.3) { const tip = new THREE.Vector3(0, h * 0.75, -0.3 * 0.5625 * h).applyAxisAngle(new THREE.Vector3(1, 0, 0), -lean).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw); fl.push([x + tip.x, yb + tip.y, z + tip.z]); }
    }
    // pink/red/white flower clusters as small glossy blobs
    M.flowerPink = new THREE.MeshPhysicalMaterial({ color: 0xd060a0, roughness: 0.35, clearcoat: 0.5, emissive: 0x401028, emissiveIntensity: 0.4 });
    M.flowerRed = new THREE.MeshPhysicalMaterial({ color: 0xc0304a, roughness: 0.35, clearcoat: 0.5, emissive: 0x300810, emissiveIntensity: 0.4 });
    M.flowerWhite = new THREE.MeshPhysicalMaterial({ color: 0xe8d8e0, roughness: 0.4, clearcoat: 0.5 });
    const cl = [M.flowerPink, M.flowerRed, M.flowerWhite];
    fl.slice(0, 18).forEach(([x, y, z], k) => {
      const mat = cl[k % 3];
      for (let j = 0; j < 6; j++) { const b = new THREE.IcosahedronGeometry(rr(0.004, 0.0065), 0); b.translate(x + rr(-0.012, 0.012), y + rr(-0.012, 0.012), z + rr(-0.012, 0.012)); add(mat, b); }
    });
    const base = new THREE.CylinderGeometry(0.03, 0.035, 0.012, 14); base.translate(px, gY(px, pz) - 0.004, pz); add(M.darkPlastic, base);
  }
  // small red/pink plastic plant left of the purple one (seen in 17.jpg)
  {
    M.frondR = plasticLeaf(frondTex('#b0305a', '#601830', '#e06090'), 0xe8d0d8, 0x501020);
    const px = -0.27, pz = TZ + 0.02;
    for (let i = 0; i < 26; i++) {
      const a = rnd() * 6.28, x = px + Math.cos(a) * rr(0, 0.02), z = pz + Math.sin(a) * rr(0, 0.02);
      const g = frondGeo(0, 0, rr(0.08, 0.15), rr(0.06, 0.09), a, rr(0.2, 0.6), rr(0.1, 0.3)); g.translate(x, gY(x, z) - 0.01, z); add(M.frondR, g);
    }
  }
  // green clump at the plant's base: moss ball + a few plastic grass blades
  {
    const c = canvas(128, 128), ctx = c.getContext('2d'), img = ctx.createImageData(128, 128), hf = new Float32Array(128 * 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const n = fbm(x / 9, y / 9, 4), f = hash(x, y), i = (y * 128 + x) * 4;
      const k = 0.55 + 0.6 * n + (f - 0.5) * 0.35;
      img.data[i] = 0x40 * k; img.data[i + 1] = 0x9c * k; img.data[i + 2] = 0x3c * k; img.data[i + 3] = 255; hf[y * 128 + x] = n * 0.5 + f * 0.5;
    }
    ctx.putImageData(img, 0, 0);
    M.moss = new THREE.MeshStandardMaterial({ map: tex(c, true, [3, 2]), normalMap: tex(normalFromHeight(hf, 128, 128, 4), false, [3, 2]), roughness: 0.95, color: 0xb0c0aa });
    const g = new THREE.IcosahedronGeometry(0.045, 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = 1 + (fbm(v.x * 60 + 5, v.y * 60 + v.z * 40, 3) - 0.5) * 0.35; v.multiplyScalar(k); v.y *= 0.62; p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); const mx = -0.075, mz = TZ + 0.07; g.translate(mx, gY(mx, mz) + 0.016, mz); add(M.moss, g);
    M.grass = plasticLeaf(frondTex('#58b048', '#2f7a2c', '#8cdc6a'), 0xc8d8c0, 0x204a18);
    for (let i = 0; i < 8; i++) { const a = rnd() * 6.28, x = -0.03 + Math.cos(a) * 0.015, z = TZ + 0.08 + Math.sin(a) * 0.012; const fg = frondGeo(0, 0, rr(0.05, 0.085), 0.05, a, 0.3, 0.1); fg.translate(x, gY(x, z) - 0.005, z); add(M.grass, fg); }
  }
  // dark driftwood root + rocks in the middle
  {
    const c = canvas(64, 256), ctx = c.getContext('2d'), img = ctx.createImageData(64, 256), hf = new Float32Array(64 * 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const n = fbm(x / 3, y / 30, 4), i = (y * 64 + x) * 4, k = 0.6 + n * 0.8; img.data[i] = 0x4a * k; img.data[i + 1] = 0x34 * k; img.data[i + 2] = 0x30 * k; img.data[i + 3] = 255; hf[y * 64 + x] = n; }
    ctx.putImageData(img, 0, 0);
    M.wood = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, map: tex(c, true), normalMap: tex(normalFromHeight(hf, 64, 256, 3), false) });
    const branch = (pts, r0, r1) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(q[0], q[1], q[2])));
      const g = new THREE.TubeGeometry(curve, 16, 1, 7, false); const p = g.attributes.position, n = g.attributes.normal;
      const segs = 17, ring = 8;
      for (let s = 0; s < segs; s++) {
        const t = s / (segs - 1), cp = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
        for (let k = 0; k < ring; k++) { const i = s * ring + k; const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i); const wob = 1 + (hash(s, k) - 0.5) * 0.3; p.setXYZ(i, cp.x + nx * r * wob, cp.y + ny * r * wob, cp.z + nz * r * wob); }
      }
      g.computeVertexNormals(); return g;
    };
    const b0 = GY0 + 0.06;
    add(M.wood, branch([[0.0, b0, TZ - 0.02], [0.05, b0 + 0.03, TZ - 0.03], [0.1, b0 + 0.1, TZ - 0.06], [0.12, b0 + 0.19, TZ - 0.08]], 0.016, 0.005));
    add(M.wood, branch([[0.06, b0 + 0.035, TZ - 0.035], [0.04, b0 + 0.1, TZ - 0.02], [0.01, b0 + 0.15, TZ - 0.04]], 0.009, 0.003));
    add(M.wood, branch([[-0.03, b0 - 0.005, TZ + 0.02], [0.0, b0, TZ - 0.02], [0.04, b0 - 0.002, TZ + 0.03]], 0.012, 0.006));
    M.rock = new THREE.MeshStandardMaterial({ color: 0x5a4a44, roughness: 0.85, normalMap: M.wood.normalMap });
    M.rock2 = new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 0.8, normalMap: M.wood.normalMap });
    const rock = (x, z, r, sx, sy, mat, sd) => {
      const rg = new THREE.IcosahedronGeometry(r, 2); const rp = rg.attributes.position;
      for (let i = 0; i < rp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(rp, i); v.multiplyScalar(1 + (fbm(v.x / r * 1.5 + sd, v.y / r * 1.5 + v.z / r * 1.5, 3) - 0.5) * 0.6); v.y *= sy; v.x *= sx; rp.setXYZ(i, v.x, v.y, v.z); }
      rg.computeVertexNormals(); rg.translate(x, gY(x, z) + r * sy * 0.3, z); add(mat, rg);
    };
    rock(0.1, TZ - 0.08, 0.05, 1.3, 0.7, M.rock, 9);
    rock(-0.2, TZ + 0.05, 0.022, 1.2, 0.6, M.rock2, 3);
    rock(0.04, TZ + 0.07, 0.016, 1.3, 0.55, M.rock2, 7);
  }
  // black internal filter in the back-right corner + heater + outlet pipe
  {
    M.filter = new THREE.MeshStandardMaterial({ color: 0x141515, roughness: 0.5 });
    const fx = IX - 0.05, fz = IZ0 + 0.045, fy0 = GY0 + 0.07, fy1 = WL - 0.015;
    add(M.filter, box(0.09, fy1 - fy0, 0.08, fx, (fy0 + fy1) / 2, fz, 0.006));
    for (let k = 0; k < 11; k++) add(M.shadowGap, box(0.06, 0.004, 0.002, fx, fy0 + 0.04 + k * 0.022, fz + 0.04));
    add(M.filter, box(0.03, 0.03, 0.04, fx - 0.03, fy1 - 0.02, fz + 0.055, 0.004));
    const pipe = new THREE.CylinderGeometry(0.008, 0.008, 0.06, 10); pipe.rotateZ(Math.PI / 2); pipe.translate(fx - 0.07, fy1 - 0.02, fz + 0.06); add(M.filter, pipe);
    M.heaterGlass = new THREE.MeshStandardMaterial({ color: 0x5a6660, roughness: 0.15, metalness: 0.2 });
    const ht = new THREE.CylinderGeometry(0.011, 0.011, 0.24, 12); ht.rotateZ(0.08); ht.translate(fx - 0.085, WL - 0.14, IZ0 + 0.02); add(M.heaterGlass, ht);
    const hc = new THREE.CylinderGeometry(0.0125, 0.0125, 0.04, 12); hc.translate(fx - 0.095, WL - 0.02, IZ0 + 0.02); add(M.filter, hc);
  }
  // water surface: rippled, reflective, just below the waterline
  {
    const c = canvas(256, 256), hf = new Float32Array(256 * 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) hf[y * 256 + x] = fbm(x / 24, y / 24, 3);
    const ws = new THREE.PlaneGeometry(2 * IX, IZ1 - IZ0); ws.rotateX(-Math.PI / 2); ws.translate(0, WL - 0.0006, TZ);
    M.surface = new THREE.MeshStandardMaterial({ color: 0xa8b8b0, metalness: 0.9, roughness: 0.08, transparent: true, opacity: 0.55, envMap: env, side: THREE.DoubleSide, depthWrite: false, normalMap: tex(normalFromHeight(hf, 256, 256, 6), false, [3, 1.5]) });
    void c;
    const m = new THREE.Mesh(ws, M.surface); m.renderOrder = 3; group.add(m);
  }
  // dim LED under the hood: cool white, falls off before reaching the stand
  {
    const L = new THREE.SpotLight(0xe6efff, 0.55, 0.47, 1.05, 0.9, 1.4);
    L.position.set(0, WL - 0.004, TZ + 0.03); L.target.position.set(0, GY0, TZ - 0.02);
    group.add(L); group.add(L.target);
  }

  // ================================================================== DEPTH HAZE, TIR, REFLECTIONS, DIRT
  {
    // murky green-grey haze slices (back fades into darkness)
    M.haze = new THREE.MeshBasicMaterial({ color: 0x3e5246, transparent: true, opacity: 0.1, depthWrite: false });
    for (const fz of [0.25, 0.5, 0.72]) {
      const hp = new THREE.PlaneGeometry(2 * IX, WL - GY0 - 0.01); hp.translate(0, (WL + GY0) / 2, IZ0 + (IZ1 - IZ0) * fz);
      const hm = new THREE.Mesh(hp, M.haze); hm.renderOrder = 2; group.add(hm);
    }
    // end panes: green tint seen edge-on through the long water path (multiply)
    M.endTint = new THREE.MeshBasicMaterial({ color: 0x9cb8a6, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, depthWrite: false });
    for (const sx of [-1, 1]) {
      const p = new THREE.PlaneGeometry(2 * GZ - 0.002, WL - GY0); p.rotateY(sx * Math.PI / 2); p.translate(sx * (GX + 0.0006), (WL + GY0) / 2, TZ);
      const m = new THREE.Mesh(p, M.endTint); m.renderOrder = 2; group.add(m);
    }
    // interior TIR cube (what the inside of an end pane mirrors: gravel bed, green haze, purple plant)
    const S = 128, faces = [];
    const gsrc = M.gravel.map.image;
    for (let f = 0; f < 6; f++) {
      const c = canvas(S, S), ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#3a4a40'); g.addColorStop(1, '#141a17'); ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
      if (f === 3) ctx.drawImage(gsrc, 0, 0, S, S);
      else if (f !== 2) {
        ctx.globalAlpha = 0.7; ctx.drawImage(gsrc, 0, 0, gsrc.width, gsrc.height * 0.3, 0, S * 0.72, S, S * 0.28); ctx.globalAlpha = 1;
        if (f === 4 || f === 5 || f === 1) { ctx.fillStyle = '#3e2470'; ctx.beginPath(); ctx.ellipse(S * 0.35, S * 0.45, S * 0.12, S * 0.3, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#d070a0'; ctx.beginPath(); ctx.arc(S * 0.3, S * 0.35, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#4caa44'; ctx.beginPath(); ctx.ellipse(S * 0.42, S * 0.72, 12, 7, 0, 0, 7); ctx.fill(); }
        if (f === 0 || f === 5) { ctx.fillStyle = '#121414'; ctx.fillRect(S * 0.6, S * 0.1, S * 0.2, S * 0.62); }
      } else { ctx.fillStyle = '#c8d4cc'; ctx.fillRect(0, 0, S, S); }
      faces.push(c);
    }
    const tirEnv = new THREE.CubeTexture(faces); tirEnv.colorSpace = THREE.SRGBColorSpace; tirEnv.needsUpdate = true;
    M.tir = fresnelReflect(tirEnv, 0.6, 0.0, true, iz1);
    for (const sx of [-1, 1]) {
      const p = new THREE.PlaneGeometry(2 * GZ - 2 * GT - 0.004, WL - GY0 - 0.002); p.rotateY(-sx * Math.PI / 2); p.translate(sx * (GX - GT - 0.0006), (WL + GY0) / 2, TZ);
      const m = new THREE.Mesh(p, M.tir); m.renderOrder = 3; group.add(m);
    }
    // outside Fresnel room reflections on all four panes (front strongest)
    M.reflF = fresnelReflect(env, 0.065, 2.1);
    const fpl = new THREE.PlaneGeometry(2 * GX - 0.002, GY1 - GY0); fpl.translate(0, (GY0 + GY1) / 2, iz1 + 0.0012);
    const rf = new THREE.Mesh(fpl, M.reflF); rf.renderOrder = 5; group.add(rf);
    for (const sx of [-1, 1]) {
      const p = new THREE.PlaneGeometry(2 * GZ - 0.002, GY1 - GY0); p.rotateY(sx * Math.PI / 2); p.translate(sx * (GX + 0.0012), (GY0 + GY1) / 2, TZ);
      const m = new THREE.Mesh(p, M.reflF); m.renderOrder = 5; group.add(m);
    }
    const bp = new THREE.PlaneGeometry(2 * GX - 0.002, GY1 - GY0); bp.rotateY(Math.PI); bp.translate(0, (GY0 + GY1) / 2, iz0 - 0.0014);
    M.reflB = fresnelReflect(env, 0.04, 1.0);
    const rb = new THREE.Mesh(bp, M.reflB); rb.renderOrder = 5; group.add(rb);
  }
  function dirtTex(W, H, front) {
    const c = canvas(W, H), ctx = c.getContext('2d'); ctx.clearRect(0, 0, W, H);
    const wy = (1 - (WL - GY0) / (GY1 - GY0)) * H;
    for (let x = 0; x < W; x += 2) {
      const a = 0.3 + 0.35 * fbm(x / 20, 1, 3);
      ctx.fillStyle = `rgba(235,235,225,${a})`; ctx.fillRect(x, wy - 6 - fbm(x / 40, 2) * 7, 2, 3 + fbm(x / 13, 5) * 5);
      ctx.fillStyle = 'rgba(250,252,250,0.55)'; ctx.fillRect(x, wy - 1 + Math.sin(x / 9) * 0.8, 2, 2);          // meniscus line
      ctx.fillStyle = 'rgba(200,215,205,0.18)'; ctx.fillRect(x, wy + 1, 2, 4);
    }
    for (const cx of [0, W]) { const g = ctx.createRadialGradient(cx, H, 0, cx, H, W * 0.22); g.addColorStop(0, 'rgba(70,110,60,0.38)'); g.addColorStop(1, 'rgba(70,110,60,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    const g2 = ctx.createLinearGradient(0, H, 0, H * 0.82); g2.addColorStop(0, 'rgba(80,110,70,0.2)'); g2.addColorStop(1, 'rgba(80,110,70,0)'); ctx.fillStyle = g2; ctx.fillRect(0, H * 0.82, W, H * 0.18);
    for (let i = 0; i < (front ? 1100 : 300); i++) { ctx.fillStyle = `rgba(230,228,220,${rr(0.08, 0.3)})`; ctx.fillRect(rnd() * W, rnd() * H, 1, 1); }
    for (let i = 0; i < (front ? 45 : 12); i++) {
      const x = rnd() * W, y = H * (0.45 + 0.55 * Math.pow(rnd(), 0.7)), r = rr(2, 6);
      ctx.strokeStyle = `rgba(240,240,235,${rr(0.15, 0.35)})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, y, r, r * rr(0.7, 1), rnd() * 3, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(240,240,235,0.06)'; ctx.fill();
    }
    if (front) {
      ctx.filter = 'blur(10px)'; ctx.strokeStyle = 'rgba(235,235,230,0.04)'; ctx.lineWidth = 50; ctx.beginPath(); ctx.arc(W * 0.55, H * 1.1, W * 0.35, Math.PI * 1.15, Math.PI * 1.6); ctx.stroke(); ctx.filter = 'none';
    }
    return tex(c, true);
  }
  {
    M.dirtF = new THREE.MeshStandardMaterial({ map: dirtTex(1024, 512, true), transparent: true, depthWrite: false, roughness: 0.8 });
    M.dirtS = new THREE.MeshStandardMaterial({ map: dirtTex(512, 512, false), transparent: true, depthWrite: false, roughness: 0.8, side: THREE.DoubleSide });
    const fpl = new THREE.PlaneGeometry(2 * GX - 0.002, GY1 - GY0); fpl.translate(0, (GY0 + GY1) / 2, iz1 + 0.0009);
    const df = new THREE.Mesh(fpl, M.dirtF); df.renderOrder = 4; group.add(df);
    for (const sx of [-1, 1]) {
      const spl = new THREE.PlaneGeometry(2 * GZ - 0.002, GY1 - GY0); spl.rotateY(sx * Math.PI / 2); spl.translate(sx * (GX + 0.0009), (GY0 + GY1) / 2, TZ);
      const ds = new THREE.Mesh(spl, M.dirtS); ds.renderOrder = 4; group.add(ds);
    }
  }

  // ================================================================== ITEMS ON THE LID + CABLE
  {
    const tubTex = (body, band) => {
      const c = canvas(256, 128), ctx = c.getContext('2d');
      ctx.fillStyle = body; ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = band; ctx.fillRect(0, 40, 256, 52);
      ctx.fillStyle = '#f6e9b0'; ctx.fillRect(0, 44, 256, 3); ctx.fillRect(0, 85, 256, 3);
      ctx.fillStyle = '#2a5ea8'; ctx.beginPath(); ctx.ellipse(80, 66, 18, 10, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f2c81e'; for (let i = 0; i < 6; i++) ctx.fillRect(130 + i * 14, 58, 8, 16);
      for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(0,0,0,${rr(0, 0.05)})`; ctx.fillRect(rnd() * 256, rnd() * 128, 2, 2); }
      return tex(c, true);
    };
    const tubMat = new THREE.MeshPhysicalMaterial({ map: tubTex('#f2c81e', '#d0402a'), roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25 });
    const tubMat2 = new THREE.MeshPhysicalMaterial({ map: tubTex('#efc21a', '#e0662a'), roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xd8b014, roughness: 0.45 });
    const capMat2 = new THREE.MeshStandardMaterial({ color: 0xc23a22, roughness: 0.45 });
    const tub = (x, z, r, h, mb, mc) => {
      const b = new THREE.CylinderGeometry(r, r * 0.97, h, 24, 1, true); b.translate(x, TOP + h / 2, z); add(mb, b);
      const cap = new THREE.CylinderGeometry(r * 1.04, r * 1.04, h * 0.18, 24, 1); cap.translate(x, TOP + h + h * 0.09 - 0.002, z); add(mc, cap);
      const bot = new THREE.CircleGeometry(r * 0.97, 16); bot.rotateX(Math.PI / 2); bot.translate(x, TOP + 0.0005, z); add(mc, bot);
    };
    tub(-0.31, TZ - 0.02, 0.035, 0.1, tubMat, capMat);
    tub(-0.245, TZ + 0.0, 0.024, 0.068, tubMat2, capMat2);
    // small white test-kit box at the back right
    M.white = new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.5 });
    const wb = box(0.08, 0.022, 0.05, 0.22, TOP + 0.011, TZ - 0.1, 0.004); wb.rotateY(0.12); add(M.white, wb);
    // power cable out of the rear cut-out, down behind the stand, slack loop on the floor to a plug adapter
    M.cable = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.4 });
    const cz = TZ - THD;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.32, TOP - 0.015, cz + 0.006), new THREE.Vector3(0.322, TOP - 0.018, cz - 0.008), new THREE.Vector3(0.33, TOP - 0.06, cz - 0.016),
      new THREE.Vector3(0.335, 0.95, -HD - 0.016), new THREE.Vector3(0.33, 0.6, -HD - 0.018), new THREE.Vector3(0.34, 0.25, -HD - 0.02),
      new THREE.Vector3(0.355, 0.05, -HD - 0.025), new THREE.Vector3(0.37, 0.007, -HD - 0.045), new THREE.Vector3(0.33, 0.0058, -HD - 0.07),
      new THREE.Vector3(0.25, 0.0058, -HD - 0.065), new THREE.Vector3(0.19, 0.0058, -HD - 0.04),
    ]);
    add(M.cable, new THREE.TubeGeometry(curve, 90, 0.0032, 6, false));
    // plug adapter lying on the floor behind the stand
    add(M.cable, box(0.045, 0.03, 0.055, 0.155, 0.015, -HD - 0.035, 0.006));
  }

  // ================================================================== soft contact shadows
  {
    const c = canvas(128, 128), ctx = c.getContext('2d');
    const im = ctx.createImageData(128, 128); const e = (t) => clamp(Math.min(t, 1 - t) / 0.12, 0, 1);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const a = Math.pow(e((x + 0.5) / 128) * e((y + 0.5) / 128), 1.5) * 255, i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = a; im.data[i + 3] = 255; }
    ctx.putImageData(im, 0, 0);
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, alphaMap: tex(c, false), depthWrite: false });
    const pl = new THREE.PlaneGeometry(SW + 0.04, SD + 0.04); pl.rotateX(-Math.PI / 2); pl.translate(0, 0.0015, 0);
    const s = new THREE.Mesh(pl, m); s.renderOrder = -1; group.add(s);
    // darkening on the stand top just around the tank base
    const m2 = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, alphaMap: tex(c, false), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const p2 = new THREE.PlaneGeometry(TW + 0.03, TD + 0.03); p2.rotateX(-Math.PI / 2); p2.translate(0, SH + 0.0003, TZ);
    const s2 = new THREE.Mesh(p2, m2); s2.renderOrder = 0; group.add(s2);
  }

  // ================================================================== merge per material
  for (const [mat, list] of geos) {
    const g = mergeGeometries(list.map(clean), false);
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = !mat.transparent && mat !== M.silicone && mat !== M.glassEdge;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
