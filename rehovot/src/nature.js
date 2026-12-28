// Trees, street furniture, sky, sun, weather
import { THREE, U, Prop, propMat, Field, rng, canvasTex, clamp, lerp, smooth } from './core.js';

// ---------------------------------------------------------------- foliage atlas (512 cells): 0 broad leaves, 1 citrus, 2 fine needles, 3 frond, 4 blossoms, 5 bark
function atlas() {
  const S = 512, R = rng(5);
  return canvasTex(S * 3, S * 2, g => {
    const leaf = (x, y, a, l, w, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, l * .45, 0, l); g.quadraticCurveTo(-w, l * .45, 0, 0); g.fill(); g.strokeStyle = 'rgba(255,255,220,.16)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, l * .9); g.stroke(); g.restore(); };
    const shade = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
    const cluster = (ox, oy, n, h, s, l0, l1, len, wd, extra) => { g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip(); for (let i = 0; i < n; i++) { const r = Math.sqrt(R()) * S * .4, a = R() * 7, k = i / n; leaf(ox + S / 2 + Math.cos(a) * r, oy + S / 2 + Math.sin(a) * r, R() * 7, len * (.7 + R() * .6), wd * (.7 + R() * .6), shade(h + R() * 14 - 7, s, lerp(l0, l1, k * .7 + R() * .3))); } extra && extra(ox, oy); g.restore(); };
    cluster(0, 0, 330, 92, 42, 15, 40, 62, 17);
    cluster(S, 0, 300, 104, 50, 14, 36, 66, 21, (x, y) => { for (let i = 0; i < 9; i++) { const a = R() * 7, r = Math.sqrt(R()) * S * .34, X = x + S / 2 + Math.cos(a) * r, Y = y + S / 2 + Math.sin(a) * r, q = g.createRadialGradient(X - 7, Y - 8, 2, X, Y, 24); q.addColorStop(0, '#ffc24d'); q.addColorStop(.5, '#f58a12'); q.addColorStop(1, '#a84f04'); g.fillStyle = q; g.beginPath(); g.arc(X, Y, 23, 0, 7); g.fill(); } });
    cluster(S * 2, 0, 1100, 118, 34, 10, 30, 44, 4);
    g.save(); g.translate(S / 2, S); g.strokeStyle = '#7f8a45'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, S - 4); g.lineTo(0, 14); g.stroke();       // palm frond, tip up
    for (let i = 0; i < 74; i++) { const y = 20 + i * 6.3, l = Math.sin(Math.min(1, (y + 20) / 330) * Math.PI * .5) * 235 * (y > 400 ? (500 - y) / 100 + .15 : 1); for (const s of [-1, 1]) { g.strokeStyle = shade(82 + R() * 14, 38, 24 + R() * 16); g.lineWidth = 6.5; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(s * l * .5, y - 26, s * l, y - 4 + l * .12); g.stroke(); } } g.restore();
    g.save(); g.translate(S, S); g.translate(-S, -S); g.restore();
    cluster(S, S, 260, 100, 38, 18, 34, 46, 14, (x, y) => { for (let i = 0; i < 420; i++) { const a = R() * 7, r = Math.sqrt(R()) * S * .4; g.fillStyle = `hsl(0,0%,${70 + R() * 30}%)`; g.beginPath(); g.ellipse(x + S / 2 + Math.cos(a) * r, y + S / 2 + Math.sin(a) * r, 13, 8, R() * 7, 0, 7); g.fill(); } });
    for (let i = 0; i < 1500; i++) { g.fillStyle = shade(28 + R() * 10, 18, 40 + R() * 28); g.fillRect(S * 2 + R() * S, S + R() * S, 3 + R() * 5, 30 + R() * 70); }
  });
}
const cellUV = [[0, 1], [1, 1], [2, 1], [0, 0], [1, 0], [2, 0]];
class TreeGeo {
  constructor() { this.P = []; this.N = []; this.UV = []; this.C = []; this.W = []; this.I = []; }
  quad(c, x, y, n, w, h, cell, col, sway) {      // centre, axes
    const k = this.P.length / 3, [cx, cy] = cellUV[cell];
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.P.push(c.x + x.x * u * w + y.x * v * h, c.y + x.y * u * w + y.y * v * h, c.z + x.z * u * w + y.z * v * h); this.N.push(n.x, n.y, n.z); this.UV.push((cx + .5 + u * .49) / 3, (cy + .5 + v * .49) / 2); this.C.push(...col); this.W.push(sway); }
    this.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tube(pts, seg = 7) {
    const base = this.P.length / 3; pts.forEach(([x, y, z, r], i) => { for (let s = 0; s <= seg; s++) { const a = s / seg * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); this.P.push(x + c * r, y, z + q * r); this.N.push(c, 0, q); this.UV.push((2.08 + s / seg * .8) / 3, (.06 + (y * .28) % .85) / 2); this.C.push(1, 1, 1); this.W.push(0); } });
    for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < seg; s++) { const a = base + i * (seg + 1) + s, b = a + seg + 1; this.I.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  build() { const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.P, 3); f('normal', this.N, 3); f('uv', this.UV, 2); f('color', this.C, 3); f('sway', this.W, 1); g.setIndex(this.I); return g; }
}
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
function crown(t, R, n, blobs, size, cell, tint, lod, sway = 1) {
  const cnt = Math.ceil(n * [1, .3, .07][lod]), sz = size * [1, 1.65, 2.9][lod];
  for (let i = 0; i < cnt; i++) {
    const [bx, by, bz, rx, ry] = blobs[i % blobs.length], a = R() * Math.PI * 2, u = R() * 1.75 - .75, q = Math.sqrt(1 - u * u), d = v3(Math.cos(a) * q, u, Math.sin(a) * q), r = .62 + R() * .36;
    const c = v3(bx + d.x * rx * r, by + d.y * ry * r, bz + d.z * rx * r), n1 = v3(d.x, d.y * .8 + .35, d.z).normalize(), tilt = v3(R() - .5, R() - .5, R() - .5).multiplyScalar(1.5).add(d).normalize();
    const x = v3(0, 1, 0).cross(tilt).normalize(), y = tilt.clone().cross(x), k = .5 + .5 * smooth(-1, .9, d.y) * (r > .8 ? 1 : .8), s = sz * (.8 + R() * .4);
    t.quad(c, x, y, n1, s, s, cell, tint.map(v => v * k * (.88 + R() * .24)), sway);
  }
}
export function species(sp, lod) {
  const t = new TreeGeo(), R = rng(sp * 31 + 9);
  const br = (h, r, blobs) => { t.tube([[0, 0, 0, r * 1.5], [.02, .4, .02, r], [.06, h * .55, -.04, r * .85], [0, h, 0, r * .7]], lod ? 5 : 9); if (!lod) blobs.forEach(([x, y, z]) => { if (Math.hypot(x, z) > .3) t.tube([[0, h * .8, 0, r * .6], [x * .5, (h + y) / 2, z * .5, r * .42], [x, y, z, r * .15]], 6); }); };
  if (sp === 0) { const b = [[0, 5, 0, 2.1, 1.7], [1.4, 4.5, .5, 1.6, 1.3], [-1.3, 4.6, .6, 1.6, 1.3], [.2, 4.5, -1.5, 1.6, 1.3], [-.3, 4.3, 1.4, 1.5, 1.2]]; br(3.2, .2, b); crown(t, R, 330, b, .62, 0, [.85, .95, .75], lod); }
  if (sp === 1) { const b = [[0, 1.75, 0, 1.45, 1.25]]; br(.9, .09, b); crown(t, R, 130, b, .5, 1, [1, 1, 1], lod, .5); }
  if (sp === 2) {
    const h = 7.5; t.tube([[0, 0, 0, .3], [.04, 1, 0, .2], [.1, h * .5, .05, .17], [0, h, 0, .19]], lod ? 6 : 10); const n = lod ? 13 : 34;
    for (let i = 0; i < n; i++) { const a = i * 2.4, up = 1.05 - i / n * 1.75, L = 1.75; let p = v3(0, h, 0), dir = v3(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)); const sg = lod ? 1 : 3, k = t; for (let s = 0; s < sg; s++) { const l = L / sg, side = v3(-Math.sin(a), 0, Math.cos(a)), c = p.clone().addScaledVector(dir, l), nn = side.clone().cross(dir).normalize(); if (nn.y < 0) nn.negate(); const b = t.P.length / 3, u0 = s / sg, u1 = (s + 1) / sg, w = .55, q = p.clone().addScaledVector(dir, l * 2); const br = .7 + .4 * (1 - i / n); for (const [pt, v] of [[p, u0], [q, u1]]) for (const u of [-1, 1]) { t.P.push(pt.x + side.x * u * w, pt.y - .1 * Math.abs(u) * v, pt.z + side.z * u * w); t.N.push(nn.x, nn.y, nn.z); t.UV.push((.5 + u * .49) / 3, (.01 + v * .98) / 2); t.C.push(br, br, br); t.W.push(.4 + v); } t.I.push(b, b + 1, b + 3, b, b + 3, b + 2); p = q; dir = dir.clone().add(v3(0, -.5, 0)).normalize(); } }
  }
  if (sp === 3) { const b = []; for (let i = 0; i < 7; i++) b.push([0, 1.4 + i * 1.05, 0, .75 - Math.abs(i - 2) * .085, .95]); t.tube([[0, 0, 0, .14], [0, 6, 0, .05]], 5); crown(t, R, 260, b, .42, 2, [.8, .95, .8], lod, .35); }
  if (sp === 4) { const b = [[0, 5, 0, 1.8, 1.2], [1.7, 4.7, .2, 1.5, 1], [-1.5, 4.9, .7, 1.5, 1], [.1, 4.7, -1.7, 1.5, 1]]; br(3.2, .16, b); crown(t, R, 260, b, .6, 4, [.5, .34, .86], lod); }
  if (sp === 5) { const b = [[0, 9, 0, 1.7, 2], [1.4, 7.4, .4, 1.4, 1.6], [-1.3, 7.8, -.5, 1.4, 1.5], [.2, 6.3, 1.2, 1.2, 1.3]]; br(6.6, .24, b); crown(t, R, 290, b, .68, 0, [.78, .9, .85], lod, 1.4); }
  if (sp === 6) { const b = [[0, .9, 0, 1.05, .95], [.6, 1.5, .1, .7, .6]]; crown(t, R, 110, b, .42, 4, [1.25, .22, .72], lod, .4); }
  if (sp === 7) { const b = [[0, 3, 0, 1.4, 1.1], [.9, 2.7, .4, 1, .8], [-.8, 2.8, -.4, 1, .8]]; br(1.7, .22, b); crown(t, R, 210, b, .46, 0, [1.02, 1.1, 1.12], lod); }
  if (sp === 8) crown(t, R, 80, [[0, .55, 0, .85, .65]], .38, 0, [.85, 1.05, .7], lod, .3);
  return t.build();
}
export function treeMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, alphaTest: .42, side: THREE.DoubleSide, roughness: .78 });
  m.onBeforeCompile = s => {
    s.uniforms.uTime = U.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway; uniform float uTime; varying float vSw;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vSw=sway;
      #ifdef USE_INSTANCING
      float ph=instanceMatrix[3].x*.31+instanceMatrix[3].z*.17; transformed.x+=sway*(sin(uTime*1.1+ph)*.035*position.y*.4+sin(uTime*3.7+ph+position.y*3.+position.x*2.)*.018); transformed.z+=sway*(cos(uTime*.9+ph)*.03*position.y*.35+sin(uTime*4.1+position.x*4.)*.015);
      #endif`);
    // leaves let some sun through; never flip the soft normals
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSw;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(vSw>0.) normal=normalize(vNormal);')
      .replace('#include <alphatest_fragment>', 'diffuseColor.a=vSw>0.?clamp((diffuseColor.a-.42)/max(fwidth(diffuseColor.a),.0001)+.5,0.,1.):1.; if(diffuseColor.a<.35) discard; diffuseColor.a=1.;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\nif(vSw>0.){ vec3 ld=directionalLights[0].direction; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.1,.5)*directionalLights[0].color*.06*(pow(max(0.,dot(normalize(vViewPosition),-ld)),2.)*1.3+.32); }\n#endif');
  };
  return m;
}
export function buildTrees(scene, C, solids, mat, planted = []) {
  solids.tag = 'tree';
  C.fTree = []; const by = Array.from({ length: 9 }, () => []), T = C.trees, R = rng(3);
  for (let i = 0; i < T.length; i += 4) { const s = T[i + 3]; by[T[i + 2]].push({ x: T[i], z: T[i + 1], y: .1, yaw: R() * 6.28, s, sy: s * (.9 + R() * .25), color: new THREE.Color().setHSL(.2 + R() * .08, .12 + R() * .2, .8 + R() * .14).getHex(), sp: T[i + 2] }); if (T[i + 2] !== 8 && T[i + 2] !== 6) solids.round(T[i], T[i + 1], .26 * s, 5); }
  by.forEach((it, sp) => { const f = new Field(scene, it, [{ r: 42, max: 700, parts: [{ geo: species(sp, 0), mat }] }, { r: 130, max: 3000, parts: [{ geo: species(sp, 1), mat }] }, { r: 720, max: 14000, parts: [{ geo: species(sp, 2), mat }] }], { shadow: [true, true, false], cell: 60 }); C.fTree.push(f); }); solids.tag = 'new';
}
// ---------------------------------------------------------------- street furniture
export function buildStreet(scene, C, solids, wallMat) {
  const L = [], ar = (a, k) => { const r = []; for (let i = 0; i < a.length; i += k) r.push(a.slice(i, i + k)); return r; };
  const lamp = new Prop().cyl(.055, .1, 7.2, 0, 3.6, 0, '#6d7477', 9).box(.07, .07, 1.7, 0, 7.2, .8, '#6d7477').box(.26, .09, .62, 0, 7.17, 1.65, '#8a9194').box(.2, .02, .5, 0, 7.11, 1.65, '#fff2d0', 0, 0, 3).build();
  for (const [x, z, y] of ar(C.lamps, 3)) { L.push({ x, z, yaw: y }); solids.round(x, z, .1); }
  C.fLamp = new Field(scene, L, [{ r: 260, max: 2000, parts: [{ geo: lamp, mat: propMat }] }], { shadow: [true] });
  const pool = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,196,110,1)'); r.addColorStop(.35, 'rgba(255,180,90,.42)'); r.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const pg = new THREE.PlaneGeometry(15, 15); pg.rotateX(-Math.PI / 2); pg.translate(0, .17, 2); C.poolMat = pool; C.fPool = new Field(scene, L, [{ r: 230, max: 1200, parts: [{ geo: pg, mat: pool, shadow: false, receive: false }] }], { shadow: [false] });
  const kinds = {
    bench: new Prop().box(1.6, .06, .16, 0, .45, -.18, '#9a6a3c').box(1.6, .06, .16, 0, .45, 0, '#9a6a3c').box(1.6, .06, .16, 0, .45, .18, '#9a6a3c').box(1.6, .14, .04, 0, .68, -.28, '#9a6a3c').box(1.6, .14, .04, 0, .87, -.31, '#9a6a3c').box(.06, .9, .5, -.68, .45, -.05, '#3d4244').box(.06, .9, .5, .68, .45, -.05, '#3d4244'),
    bin: new Prop().cyl(.24, .2, .75, 0, .42, 0, '#2f6b45', 12).cyl(.26, .26, .05, 0, .82, 0, '#24513a', 12),
    rec: new Prop().box(1.5, 1.35, 1.1, 0, .72, 0, '#e07b1a').box(1.56, .1, 1.16, 0, 1.42, 0, '#b85f0e').box(.5, .16, .02, 0, 1.15, .56, '#222').box(.9, .3, .02, 0, .75, .56, '#fff').box(1.2, 1.2, 1, 1.7, .65, 0, '#2d7a3c').box(1.24, .1, 1.05, 1.7, 1.3, 0, '#24602f', 0, .06),
    tap: new Prop().cyl(.16, .2, .9, 0, .45, 0, '#8d9396', 10).cyl(.24, .2, .1, 0, .93, 0, '#b9bec0', 12),
    play: new Prop().box(.12, 2.2, .12, -1.2, 1.1, -1.2, '#e4b21c').box(.12, 2.2, .12, 1.2, 1.1, -1.2, '#e4b21c').box(.12, 2.2, .12, -1.2, 1.1, 1.2, '#e4b21c').box(.12, 2.2, .12, 1.2, 1.1, 1.2, '#e4b21c').box(2.6, .1, 2.6, 0, 1.3, 0, '#d8483a').box(3, .1, 1.5, 0, 2.75, -.7, '#2f78c4', 0, -.6).box(3, .1, 1.5, 0, 2.75, .7, '#2f78c4', 0, .6).box(.9, .07, 3.4, 0, .7, 2.75, '#f2c230', 0, .42).box(.07, .3, 3.4, -.45, .82, 2.75, '#f2c230', 0, .42).box(.07, .3, 3.4, .45, .82, 2.75, '#f2c230', 0, .42)
      .box(.1, 2.6, .1, 3.4, 1.3, -1.6, '#3a8a4a').box(.1, 2.6, .1, 3.4, 1.3, 1.6, '#3a8a4a').box(.1, .1, 3.3, 3.4, 2.55, 0, '#3a8a4a').box(.03, 1.9, .03, 3.4, 1.55, -.95, '#777').box(.03, 1.9, .03, 3.4, 1.55, -.45, '#777').box(.22, .05, .55, 3.4, .6, -.7, '#222').box(.03, 1.9, .03, 3.4, 1.55, .95, '#777').box(.03, 1.9, .03, 3.4, 1.55, .45, '#777').box(.22, .05, .55, 3.4, .6, .7, '#222')
  };
  for (const k in kinds) { const it = C.poi.filter(p => p[0] === k).map(p => ({ x: p[1], z: p[2], y: .13, yaw: p[3] })); for (const i of it) if (k !== 'tap') solids.round(i.x, i.z, k === 'play' ? 1.6 : k === 'rec' ? .9 : .35, 1.3); C['f_' + k] = new Field(scene, it, [{ r: k === 'play' ? 350 : 170, max: 900, parts: [{ geo: kinds[k].build(), mat: propMat }] }]); }
  const stop = new Prop().box(3.4, .1, 1.5, 0, 2.5, -.2, '#3d4a52').box(.08, 2.5, .08, -1.6, 1.25, -.85, '#59646a').box(.08, 2.5, .08, 1.6, 1.25, -.85, '#59646a').box(3.2, 1.9, .04, 0, 1.4, -.88, '#9fc3cf').box(2.2, .08, .4, 0, .48, -.6, '#8d6a42').box(.05, .48, .3, -.9, .24, -.6, '#555').box(.05, .48, .3, .9, .24, -.6, '#555').cyl(.04, .04, 2.9, 2.2, 1.45, .3, '#777', 8).box(.5, .6, .05, 2.2, 2.7, .3, '#f2c414').box(.32, .2, .06, 2.2, 2.75, .3, '#222');
  C.busStops = ar(C.stops, 3).map(([x, z, a]) => ({ x, z, yaw: a, y: .13 })); C.busStops.forEach(s => { const c = Math.cos(s.yaw), q = Math.sin(s.yaw), P = (u, d) => [s.x + c * u + q * d, s.z - q * u + c * d]; solids.seg(...P(-1.6, -.88), ...P(1.6, -.88), 2.5); });
  C.fStop = new Field(scene, C.busStops, [{ r: 330, parts: [{ geo: stop.build(), mat: propMat }] }]);
  // traffic lights
  C.sig = ar(C.lights, 5).map(([x, z, yaw, w, e], i) => { const rx = -Math.cos(yaw), rz = Math.sin(yaw); return { x: x + rx * w, z: z + rz * w, nx: x, nz: z, yaw: yaw + Math.PI, y: .13, e, ph: hashPhase(x, z, yaw) }; }); C.sig.forEach(s => solids.round(s.x, s.z, .12));
  C.fSig = new Field(scene, C.sig, [{ r: 330, parts: [{ geo: new Prop().cyl(.07, .09, 3.4, 0, 1.7, 0, '#4a4f52', 9).box(.36, 1.05, .28, 0, 3.6, .05, '#1c1f20').build(), mat: propMat }] }]);
  const bg = new THREE.CircleGeometry(.12, 14), bm = new THREE.MeshBasicMaterial({ toneMapped: false }); C.bulbs = new THREE.InstancedMesh(bg, bm, C.sig.length * 3); C.bulbs.frustumCulled = false; const o = new THREE.Object3D();
  C.sig.forEach((s, i) => { for (let k = 0; k < 3; k++) { o.position.set(s.x + Math.sin(s.yaw) * .2, 4.05 - k * .32 + .0, s.z + Math.cos(s.yaw) * .2); o.rotation.y = s.yaw; o.updateMatrix(); C.bulbs.setMatrixAt(i * 3 + k, o.matrix); C.bulbs.setColorAt(i * 3 + k, new THREE.Color('#222')); } }); scene.add(C.bulbs);
  // garden walls and hedges
  const wg = { P: [], N: [], F: [], S: [], K: [], I: [] }, hedges = [];
  for (const [ax, az, bx, bz, k] of ar(C.walls, 5)) {
    const l = Math.hypot(bx - ax, bz - az), fx = (bx - ax) / l, fz = (bz - az) / l, h = k === 0 ? .95 : k === 1 ? 1.35 : .5, w = .13; solids.seg(ax, az, bx, bz, h);
    const nx = -fz * w, nz = fx * w, sd = k === 0 ? .1 : .6, c = k === 0 ? [.86, .8, .68] : [.9, .88, .82];
    const f = (p, n, u) => { const s = wg.P.length / 3; p.forEach((q, i) => { wg.P.push(...q); wg.N.push(...n); wg.F.push(...u[i]); wg.S.push(0, 0, 0, sd); wg.K.push(...c); }); wg.I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
    f([[ax + nx, 0, az + nz], [bx + nx, 0, bz + nz], [bx + nx, h, bz + nz], [ax + nx, h, az + nz]], [-fz, 0, fx], [[0, 0], [l, 0], [l, h], [0, h]]); f([[bx - nx, 0, bz - nz], [ax - nx, 0, az - nz], [ax - nx, h, az - nz], [bx - nx, h, bz - nz]], [fz, 0, -fx], [[0, 0], [l, 0], [l, h], [0, h]]);
    f([[ax + nx, h, az + nz], [bx + nx, h, bz + nz], [bx - nx, h, bz - nz], [ax - nx, h, az - nz]], [0, 1, 0], [[0, 0], [l, 0], [l, .2], [0, .2]]); f([[ax - nx, 0, az - nz], [ax + nx, 0, az + nz], [ax + nx, h, az + nz], [ax - nx, h, az - nz]], [-fx, 0, -fz], [[0, 0], [.2, 0], [.2, h], [0, h]]); f([[bx + nx, 0, bz + nz], [bx - nx, 0, bz - nz], [bx - nx, h, bz - nz], [bx + nx, h, bz + nz]], [fx, 0, fz], [[0, 0], [.2, 0], [.2, h], [0, h]]);
    if (k === 2) for (let s = .4; s < l; s += .75) hedges.push({ x: ax + fx * s, z: az + fz * s, yaw: s * 9, s: .75, sy: 1.25, y: .1, color: '#cfe0b8' });
  }
  const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', wg.P, 3); F('normal', wg.N, 3); F('fuv', wg.F, 2); F('fs', wg.S, 4); F('color', wg.K, 3); g.setIndex(wg.I); const m = new THREE.Mesh(g, wallMat); m.castShadow = m.receiveShadow = true; scene.add(m);
  C.fHedge = new Field(scene, hedges, [{ r: 32, max: 900, parts: [{ geo: species(8, 0), mat: C.treeMat }] }, { r: 90, max: 2500, parts: [{ geo: species(8, 1), mat: C.treeMat }] }, { r: 260, max: 7000, parts: [{ geo: species(8, 2), mat: C.treeMat }] }], { shadow: [true, false, false] });
}
const hashPhase = (x, z, yaw) => { const a = Math.abs(Math.sin(yaw)) > .7 ? 0 : 1; return { off: Math.floor(x / 60) * 7 + Math.floor(z / 60) * 3, a }; };
export const sigState = (s, t) => { const c = ((t + s.ph.off) % 24 + 24) % 24, k = s.ph.a ? (c + 12) % 24 : c; return k < 9 ? 2 : k < 11 ? 1 : 0; };   // 2 green 1 yellow 0 red
export function tickSignals(C, t) {
  if (C.fSig.hide) return; const c = new THREE.Color(); C.sig.forEach((s, i) => { const st = sigState(s, t); if (s.st === st) return; s.st = st; for (let k = 0; k < 3; k++) C.bulbs.setColorAt(i * 3 + k, c.set(2 - k === st ? ['#ff2a1a', '#ffb000', '#1dff6a'][st] : '#191b1c')); C.bulbs.instanceColor.needsUpdate = true; });
}
// ---------------------------------------------------------------- sky
export class Sky {
  constructor(scene, renderer, q) {
    this.scene = scene; this.cheap = !q.ao && q.shadow < 2000; this.u = { sun: { value: new THREE.Vector3() }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sc: { value: new THREE.Color() }, night: U.night, time: U.time, cloud: { value: .45 }, env: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: `
      varying vec3 d; uniform vec3 sun,top,hor,sc; uniform float night,time,cloud,env;
      float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*37.7);} float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){ float a=0.,s=.5; for(int i=0;i<6;i++){ a+=n(p)*s; p=p*2.07+vec2(1.7,9.2); s*=.5;} return a; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,sun),0.); vec3 c=mix(hor,top,1.-pow(1.-y,3.2)); c+=sc*(pow(s,6.)*.12+pow(s,60.)*.22)*(1.-night); c=mix(c,hor,smoothstep(.09,0.,v.y)*.85);
        if(y>.012){ vec2 p=v.xz/(y+.16)*1.15+time*.0035; float a=fb(p), b=fb(p+sun.xz*.12); float th=1.-cloud; float m=smoothstep(th*.62,th*.62+.22,a)*smoothstep(.012,.2,y); float li=clamp(.62+(a-b)*3.2,0.,1.35); vec3 cc=mix(hor*.72,vec3(1.)*(sc*.55+.5),li)*(1.-night*.93); cc=mix(cc,sc,pow(s,8.)*.3); c=mix(c,cc,m*.88); }
        if(env<.5){ float k=smoothstep(.99962,.99985,s)*(1.-night)*step(0.,v.y); c+=sc*k*22.; if(night>.2&&v.y>0.){ vec2 q=floor(v.xz/(v.y+.35)*170.); float st=step(.9965,h(q))*h(q+7.); c+=st*night*.75*smoothstep(0.,.25,v.y); float mo=smoothstep(.9994,.99955,dot(v,normalize(vec3(-sun.x,max(.35,-sun.y),-sun.z)))); c+=vec3(.9,.93,1.)*mo*night*1.3; } }
        gl_FragColor=vec4(c,1.); }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.envScene = new THREE.Scene(); this.envDome = new THREE.Mesh(this.dome.geometry, mat); this.envDome.frustumCulled = false; this.envScene.add(this.envDome); const fl = new THREE.Mesh(new THREE.CircleGeometry(9, 24), this.floor = new THREE.MeshBasicMaterial({ color: '#777' })); fl.rotation.x = -Math.PI / 2; fl.position.y = -.6; this.envScene.add(fl);
    this.pm = new THREE.PMREMGenerator(renderer); this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; const S = this.sun.shadow; S.mapSize.set(q.shadow, q.shadow); this.R = q.shadowR; Object.assign(S.camera, { left: -this.R, right: this.R, top: this.R, bottom: -this.R, near: 10, far: 700 }); S.bias = -.0002; S.normalBias = Math.max(.045, this.R * 2.8 / q.shadow); S.radius = 2.2;
    scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#bcd4ff', '#8d7a5e', .3); scene.add(this.hemi); scene.fog = new THREE.FogExp2('#bcd', .0007); this.rain = 0; this.want = 0; this.lastEnv = -9;
    const n = 5000, P = new Float32Array(n * 6), A = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random() * 40 - 20, y = Math.random() * 22, z = Math.random() * 40 - 20; P.set([x, y, z, x, y, z], i * 6); A.set([0, 1], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('e', new THREE.BufferAttribute(A, 1));
    this.rainM = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.time, c: { value: new THREE.Vector3() }, o: { value: 0 } }, vertexShader: 'attribute float e; uniform float t; uniform vec3 c; void main(){ vec3 p=position; p.y=mod(p.y-t*17.,22.)-4.; p.xz=mod(p.xz-c.xz+20.,40.)-20.; p.y+=e*.5; p.x+=e*.05; gl_Position=projectionMatrix*viewMatrix*vec4(p+c,1.); }', fragmentShader: 'uniform float o; void main(){ gl_FragColor=vec4(.75,.82,.9,.3*o); }' })); this.rainM.frustumCulled = false; this.rainM.visible = false; scene.add(this.rainM);
  }
  set(h) {      // hour 0..24
    const a = (h - 6) / 12 * Math.PI, el = Math.sin(a), az = Math.cos(a); const s = this.u.sun.value.set(az * .85, el * .92, .42 + .1 * el).normalize(); const day = smooth(-.08, .28, el), gold = smooth(-.12, .08, el) * (1 - smooth(.12, .48, el)), r = this.rain, night = 1 - smooth(-.14, .1, el); U.night.value = night;
    const C = (x) => new THREE.Color(x); const top = C('#0b1838').lerp(C('#1f5fb4'), day).lerp(C('#39508c'), gold * .6), hor = C('#27344f').lerp(C('#b5d0e6'), day).lerp(C('#f0a05c'), gold * .75), sc = C('#fff3dc').lerp(C('#ff9440'), gold);
    top.lerp(C('#59646f').multiplyScalar(.15 + .85 * day), r * .85); hor.lerp(C('#9aa3ab').multiplyScalar(.15 + .85 * day), r * .85);
    this.u.top.value.copy(top); this.u.hor.value.copy(hor); this.u.sc.value.copy(sc); this.u.cloud.value = lerp(.42, .95, r); this.scene.fog.color.copy(hor).multiplyScalar(.96); this.scene.fog.density = lerp(.00062, .0019, r);
    const moon = night > .85; this.dir = moon ? new THREE.Vector3(-s.x, .7, -s.z).normalize() : s; this.sun.color.copy(moon ? C('#8fb0ff') : sc); this.sun.intensity = moon ? 1 : 4.1 * smooth(-.02, .3, el) * (1 - r * .86); this.hemi.intensity = lerp(.55, .45, day); if (this.cheap) { const k = Math.PI * lerp(1.5, .78, day); this.hemi.color.set('#bcd4ff').multiplyScalar(.45).add(hor.clone().lerp(top, .5).multiplyScalar(k)); this.hemi.groundColor.set('#8d7a5e').multiplyScalar(.45).add(C('#8f8672').multiplyScalar((.06 + day * .75 * (1 - r * .4)) * k * .8).add(hor.clone().multiplyScalar(.25))); this.hemi.intensity = 1; } this.day = day;
    if (Math.abs(h - this.lastEnv) > (h > 5 && h < 7.5 || h > 16 && h < 19.6 ? .16 : .5) || Math.abs(r - this.lastR) > .2) { this.lastEnv = h; this.lastR = r; this.u.env.value = 1; this.floor.color.set('#8f8672').multiplyScalar(.06 + day * .75 * (1 - r * .4)); const old = this.rt; this.rt = this.pm.fromScene(this.envScene, 0, .1, 20); this.scene.environment = this.rt.texture; this.scene.environmentIntensity = lerp(1.5, .78, day); old && old.dispose(); this.u.env.value = 0; }
  }
  follow(p, cam, dt) {
    this.dome.position.copy(cam.position); this.rain += clamp(this.want - this.rain, -dt * .12, dt * .12); U.wet.value = clamp(U.wet.value + (this.rain > .4 ? dt * .08 : -dt * .015), 0, 1);
    this.rainM.visible = this.rain > .1; this.rainM.material.uniforms.c.value.copy(cam.position); this.rainM.material.uniforms.o.value = this.rain;
    const tx = this.R * 2 / this.sun.shadow.mapSize.x, f = new THREE.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize(); const c = f.multiplyScalar(this.R * .55).add(p), d = this.dir;
    const X = new THREE.Vector3(0, 1, 0).cross(d).normalize(), Y = d.clone().cross(X), a = Math.round(c.dot(X) / tx) * tx, b = Math.round(c.dot(Y) / tx) * tx; c.copy(X).multiplyScalar(a).addScaledVector(Y, b).addScaledVector(d, c.dot(d)); const k = X.clone().multiplyScalar(a).addScaledVector(Y, b).addScaledVector(d, d.dot(p)); this.sun.target.position.copy(k); this.sun.position.copy(k).addScaledVector(d, 350);
  }
}
