import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export { THREE, mergeGeometries };

export const U = { fut: { value: 0 }, past: { value: 0 }, night: { value: 0 }, wet: { value: 0 }, time: { value: 0 } };   // shared shader uniforms
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
export const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const pick = (a) => a[Math.random() * a.length | 0];
export function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

// tiling smooth noise baked once into a texture (much cheaper than computing it per pixel)
export const noiseTex = (() => {
  const S = 256, d = new Uint8Array(S * S * 4), R = rng(77), g = [32, 64, 128].map(n => Float32Array.from({ length: n * n }, () => R())), s = (k, n, x, y) => { x *= n / S; y *= n / S; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = (i, j) => g[k][(j % n) * n + (i % n)]; return lerp(lerp(a(i, j), a(i + 1, j), u), lerp(a(i, j + 1), a(i + 1, j + 1), u), v); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = s(0, 32, x, y), i = (y * S + x) * 4; d[i] = 255 * (a * .55 + s(1, 64, x, y) * .3 + s(2, 128, x, y) * .15); d[i + 1] = 255 * a; d[i + 2] = 255 * R(); d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();

// geometry pieces with vertex colours, merged into one prop
export class Prop {
  constructor() { this.g = []; }
  add(g, color, glow = 0) {
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3), e = new Float32Array(n).fill(glow);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('glow', new THREE.BufferAttribute(e, 1));
    g.deleteAttribute('uv'); this.g.push(g); return this;
  }
  box(w, h, d, x, y, z, color, ry = 0, rx = 0, glow = 0) {
    const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z); return this.add(g, color, glow);
  }
  cyl(r1, r2, h, x, y, z, color, seg = 10, rx = 0, rz = 0, glow = 0) {
    const g = new THREE.CylinderGeometry(r1, r2, h, seg); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return this.add(g, color, glow);
  }
  ball(r, x, y, z, color, sx = 1, sy = 1, sz = 1, glow = 0) {
    const g = new THREE.SphereGeometry(r, 16, 12); g.scale(sx, sy, sz); g.translate(x, y, z); return this.add(g, color, glow);
  }
  build() { return mergeGeometries(this.g); }
}
// one material for every vertex-coloured prop; "glow" parts light up at night
export const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .08 });
propMat.onBeforeCompile = s => {
  s.uniforms.uNight = U.night;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight; varying float vGlow;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vGlow * (vGlow > 5. ? .25 : max(uNight, .0));');
};

// thousands of identical things: only those near the player are uploaded to the GPU
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color();
export class Field {
  // lods: [{mesh parts:[{geo,mat}], r}], items: {x,z,y,yaw,s,sy,color}
  constructor(scene, items, lods, { cell = 60, shadow = [true], max = 6000, grow = false } = {}) {
    this.items = items; this.cell = cell; this.grid = new Map(); this.lods = lods; this.last = null; this.scene = scene;
    items.forEach((it, i) => this.link(it, i));
    lods.forEach((l, k) => {
      const cap = grow ? l.max || max : Math.min(items.length + 16, l.max || max);
      l.mesh = l.parts.map(p => {
        const m = new THREE.InstancedMesh(p.geo, p.mat, cap); m.frustumCulled = false; m.count = 0;
        m.castShadow = !!(shadow[k]) && p.shadow !== false; m.receiveShadow = p.receive !== false; m.cap = cap;
        if (grow || items.some(i => i.color !== undefined)) m.setColorAt(0, COL.set('#fff'));
        if (p.setup) p.setup(m); scene.add(m); return m;
      });
    });
  }
  link(it, i) { const k = Math.floor(it.x / this.cell) + ',' + Math.floor(it.z / this.cell); (this.grid.get(k) || this.grid.set(k, []).get(k)).push(it); }
  add(it) { this.items.push(it); this.link(it); this.last = null; }
  near(x, z, r, f) {
    if (this.hide) return; const c = this.cell;
    for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) {
      const a = this.grid.get(i + ',' + j); if (a) for (const it of a) { const d = Math.hypot(it.x - x, it.z - z); if (d < r && !it.off) f(it, d); }
    }
  }
  stale(x, z, step) { return !this.last ? 1e9 : Math.hypot(x - this.last[0], z - this.last[1]) - step; }
  update(x, z, step = 10, scale = 1) {
    if (this.stale(x, z, step) < 0) return false;
    this.last = [x, z]; const L = this.lods, n = L.map(() => 0), R = L.map(l => l.r * scale), col = L.some(l => l.mesh.some(m => m.instanceColor));
    this.near(x, z, R[R.length - 1], (it, d) => {
      if (it.nd) return; let k = 0; while (d > R[k]) k++;
      const ms = L[k].mesh, i = n[k]; if (i >= ms[0].cap) return; n[k]++; it._i = i; it._k = k;
      if (!it._m || it._y !== it.yaw || it._x !== it.x) { const s = it.s ?? 1; M.compose(V.set(it.x, it.y || 0, it.z), Q.setFromAxisAngle(UP, it.yaw || 0), SC.set(s, it.sy ?? s, s)); it._m = new Float32Array(M.elements); it._y = it.yaw; it._x = it.x; }
      if (col && !it._c) { COL.set(it.color ?? '#fff'); it._c = [COL.r, COL.g, COL.b]; }
      for (const m of ms) { m.instanceMatrix.array.set(it._m, i * 16); if (m.instanceColor) m.instanceColor.array.set(it._c, i * 3); }
    });
    L.forEach((l, k) => l.mesh.forEach(m => { m.count = n[k]; m.visible = n[k] > 0; if (!n[k]) return; for (const [q, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (q) { q.clearUpdateRanges(); q.addUpdateRange(0, n[k] * w); q.needsUpdate = true; } })); return true;
  }
  // one thing changed its size: only its own matrix is sent, not the whole field
  touch(it) {
    const s = it.s ?? 1; if (!it._m || it._k === undefined || !this.last) { it._m = null; this.last = null; return; } M.compose(V.set(it.x, it.y || 0, it.z), Q.setFromAxisAngle(UP, it.yaw || 0), SC.set(s, it.sy ?? s, s)); it._m.set(M.elements);
    for (const m of this.lods[it._k].mesh) if (it._i < m.count) { m.instanceMatrix.array.set(it._m, it._i * 16); m.instanceMatrix.addUpdateRange(it._i * 16, 16); m.instanceMatrix.needsUpdate = true; }
  }
  set visible(v) { this.lods.forEach(l => l.mesh.forEach(m => m.material.visible = v)); }
}

// 2D collision: wall segments + round obstacles in a hash grid; y range so you can stand under things
const CS = 8;
export class Solids {
  constructor() { this.g = new Map(); this.polys = new Map(); }
  _put(m, x0, z0, x1, z1, o, c = CS) {
    for (let i = Math.floor(Math.min(x0, x1) / c); i <= Math.floor(Math.max(x0, x1) / c); i++) for (let j = Math.floor(Math.min(z0, z1) / c); j <= Math.floor(Math.max(z0, z1) / c); j++) {
      const k = i * 100003 + j; (m.get(k) || m.set(k, []).get(k)).push(o);
    }
  }
  seg(ax, az, bx, bz, h = 99) { const o = { ax, az, bx, bz, h, tag: this.tag }; this._put(this.g, ax, az, bx, bz, o); return o; }
  round(x, z, r, h = 99) { const o = { x, z, r, h, c: 1, tag: this.tag }; this._put(this.g, x - r, z - r, x + r, z + r, o); return o; }
  poly(p, h, ref) {   // flat [x,z,...]
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); }
    const o = { p, h, ref, tag: this.tag }; this._put(this.polys, a, b, c, d, o, 24); return o;
  }
  at(x, z) { for (const o of this.g.get(Math.floor(x / CS) * 100003 + Math.floor(z / CS)) || []) if (o.c && !o.off && !o.gone && Math.abs(o.x - x) < .02 && Math.abs(o.z - z) < .02) return o; return null; }
  // time travel: things that do not exist in this year are not solid
  era(f) { for (const m of [this.g, this.polys]) for (const l of m.values()) for (const o of l) o.gone = f ? f(o) : false; }
  inside(x, z, y = 0) {
    const l = this.polys.get(Math.floor(x / 24) * 100003 + Math.floor(z / 24)); if (!l) return null;
    for (const o of l) {
      if (o.h < y || o.off || o.gone) continue; const p = o.p; let c = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c;
      if (c) return o;
    } return null;
  }
  // highest thing under the feet: a roof or the top of a car
  floor(x, z, y) {
    let h = 0; for (const o of this.polys.get(Math.floor(x / 24) * 100003 + Math.floor(z / 24)) || []) { if (o.h > y + .45 || o.h <= h || o.off || o.gone) continue; const p = o.p; let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; if (c) h = o.h; }
    for (const o of this.g.get(Math.floor(x / CS) * 100003 + Math.floor(z / CS)) || []) if (o.c && !o.off && !o.gone && o.h < 3 && o.h <= y + .3 && o.h > h && Math.hypot(o.x - x, o.z - z) < o.r + .1) h = o.h;
    return h;
  }
  // push a circle out of everything; returns true when something was hit
  resolve(P, r, y = 0, skip = null) {
    let hit = false;
    for (let it = 0; it < 3; it++) {
      let any = false;
      for (let i = Math.floor((P.x - r) / CS); i <= Math.floor((P.x + r) / CS); i++) for (let j = Math.floor((P.z - r) / CS); j <= Math.floor((P.z + r) / CS); j++) {
        const l = this.g.get(i * 100003 + j); if (!l) continue;
        for (const o of l) {
          if (o.off || o.gone || o.h <= y || (skip && o === skip)) continue;
          let cx, cz, R = r;
          if (o.c) { cx = o.x; cz = o.z; R += o.r; }
          else { const dx = o.bx - o.ax, dz = o.bz - o.az, t = clamp(((P.x - o.ax) * dx + (P.z - o.az) * dz) / (dx * dx + dz * dz || 1), 0, 1); cx = o.ax + dx * t; cz = o.az + dz * t; }
          const ex = P.x - cx, ez = P.z - cz, d = Math.hypot(ex, ez);
          if (d < R && d > 1e-5) { P.x = cx + ex / d * R; P.z = cz + ez / d * R; any = hit = true; }
        }
      }
      if (!any) break;
    } return hit;
  }
}
export async function gz(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b.buffer;          // the server already unpacked it
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export function canvasTex(w, h, draw, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = opt.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 8;
  if (opt.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
