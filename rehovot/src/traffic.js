// Cars (parked, driven, traffic), buses, people walking, animals
import { THREE, U, Prop, propMat, Field, canvasTex, clamp, lerp, angDiff, pick, hash } from './core.js';
import { sigState } from './nature.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const L = new GLTFLoader(); export const load = n => L.loadAsync(`models/${n}.glb`);
export const PAINTS = ['#ffffff', '#ffffff', '#f4f4f2', '#c9ccce', '#8e9499', '#2a2d31', '#15171a', '#8c1c1c', '#1d3f7a', '#3e6f9a', '#6d7a5a', '#b9a98a'];
const bake = m => { m.updateWorldMatrix(true, false); const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); return g; };

// ---------------------------------------------------------------- road graph helpers
export class Roads {
  constructor(C) {
    this.C = C; this.out = C.nodes.map(() => []); this.grid = new Map(); const [x0, z0, x1, z1] = C.b, ins = (x, z) => x > x0 + 15 && x < x1 - 15 && z > z0 + 15 && z < z1 - 15;
    this.E = C.edges.map(([a, b, w, ln, one, name, cls, g], i) => {
      const cum = [0]; let ok = true; for (let k = 2; k < g.length; k += 2) cum.push(cum[cum.length - 1] + Math.hypot(g[k] - g[k - 2], g[k + 1] - g[k - 1])); for (let k = 0; k < g.length; k += 2) if (!ins(g[k], g[k + 1])) ok = false;
      const e = { i, a, b, w, ln, one, name, cls, g, cum, L: cum[cum.length - 1], ok };
      for (let k = 0; k < g.length - 2; k += 2) { const n = Math.ceil((cum[k / 2 + 1] - cum[k / 2]) / 20); for (let q = 0; q <= n; q++) { const x = lerp(g[k], g[k + 2], q / n), z = lerp(g[k + 1], g[k + 3], q / n), c = Math.floor(x / 40) + ',' + Math.floor(z / 40); const s = this.grid.get(c) || this.grid.set(c, new Set()).get(c); s.add(e); } }
      return e;
    });
    for (const e of this.E) if (e.ok) { this.out[e.a].push({ e, d: 1 }); if (!e.one) this.out[e.b].push({ e, d: -1 }); }
    this.adj = C.nodes.map(() => []); for (const e of this.E) { this.adj[e.a].push([e.b, e, 1]); this.adj[e.b].push([e.a, e, -1]); }
  }
  at(e, s, off = 0, d = 1, o = {}) {        // point on an edge, off = metres to the right of travel
    if (d < 0) s = e.L - s; s = clamp(s, 0, e.L); let k = 0; while (k < e.cum.length - 2 && e.cum[k + 1] < s) k++; const g = e.g, l = e.cum[k + 1] - e.cum[k] || 1, t = (s - e.cum[k]) / l; let dx = (g[k * 2 + 2] - g[k * 2]) / l, dz = (g[k * 2 + 3] - g[k * 2 + 1]) / l; const x = lerp(g[k * 2], g[k * 2 + 2], t), z = lerp(g[k * 2 + 1], g[k * 2 + 3], t); if (d < 0) { dx = -dx; dz = -dz; }
    o.x = x - dz * off; o.z = z + dx * off; o.yaw = Math.atan2(dx, dz); return o;
  }
  near(x, z, r = 40, maxCls = 4) {          // closest edge
    let b = null; const n = Math.ceil(r / 40); for (let i = Math.floor(x / 40) - n; i <= Math.floor(x / 40) + n; i++) for (let j = Math.floor(z / 40) - n; j <= Math.floor(z / 40) + n; j++) for (const e of this.grid.get(i + ',' + j) || []) {
      if (e.cls > maxCls) continue; const g = e.g; for (let k = 0; k < g.length - 2; k += 2) { const dx = g[k + 2] - g[k], dz = g[k + 3] - g[k + 1], t = clamp(((x - g[k]) * dx + (z - g[k + 1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(x - g[k] - dx * t, z - g[k + 1] - dz * t); if (!b || d < b.d) b = { e, d, s: e.cum[k / 2] + t * Math.hypot(dx, dz) }; }
    } return b && b.d < r ? b : null;
  }
  route(x, z, tx, tz) {        // A* that ignores one-way signs (good for walking and for the map line)
    const N = this.C.nodes; if (!this.adj) { this.adj = N.map(() => []); for (const e of this.E) { this.adj[e.a].push([e.b, e, 1]); this.adj[e.b].push([e.a, e, -1]); } }
    const nn = (x, z) => { let b = 0, bd = 1e9; N.forEach((n, i) => { const d = Math.hypot(n[0] - x, n[1] - z); if (d < bd && this.adj[i].length) { bd = d; b = i; } }); return b; }; const s = nn(x, z), t = nn(tx, tz), g = new Map([[s, 0]]), from = new Map(), open = new Map([[s, 0]]), done = new Set();
    while (open.size) { let c = -1, f = 1e9; for (const [k, v] of open) if (v < f) { f = v; c = k; } if (c === t) break; open.delete(c); done.add(c); for (const [m, e, d] of this.adj[c]) { if (done.has(m)) continue; const v = g.get(c) + e.L * (1 + e.cls * .05); if (v < (g.get(m) ?? 1e9)) { g.set(m, v); from.set(m, [c, e, d]); open.set(m, v + Math.hypot(N[m][0] - N[t][0], N[m][1] - N[t][1])); } } }
    const out = [[tx, tz]]; let c = t; while (from.has(c)) { const [p, e, d] = from.get(c), a = []; for (let k = 0; k < e.g.length; k += 2) a.push([e.g[k], e.g[k + 1]]); if (d > 0) a.reverse(); out.push(...a); c = p; } out.push([x, z]); return out.reverse();
  }
}
// ---------------------------------------------------------------- cars
export class Cars {
  constructor(scene, C, roads, solids, glb) {
    Object.assign(this, { scene, C, roads, solids }); this.T = {}; this.dyn = []; this.t = 0; this.mine = new Set();
    const plate = new THREE.MeshStandardMaterial({ roughness: .4, map: canvasTex(256, 58, g => { g.fillStyle = '#f7c600'; g.fillRect(0, 0, 256, 58); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 52); g.fillStyle = '#1746a2'; g.fillRect(5, 5, 28, 48); g.fillStyle = '#fff'; g.font = '700 15px Arial'; g.fillText('IL', 12, 46); g.fillStyle = '#111'; g.font = '800 42px Arial'; g.textAlign = 'center'; g.fillText('723-40-519', 144, 44); }) });
    for (const n of ['hatch', 'suv', 'bus']) {
      const o = {}; glb[n].scene.traverse(m => { if (m.isMesh) o[m.name] = m; }); const mat = o.body.material; mat.roughness = .38; mat.metalness = .12; mat.roughnessMap = mat.metalnessMap = null; mat.envMapIntensity = 1.2; if (mat.map) mat.map.anisotropy = 8;
      mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#ifdef USE_COLOR\n float cx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)), cn=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)); diffuseColor.rgb*=mix(vec3(1.),vColor,smoothstep(.3,.6,cn)*(1.-smoothstep(.06,.2,cx-cn)));\n#endif'); };
      const w = ['FL', 'FR', 'RL', 'RR'].map(k => o['wheel_' + k]), body = bake(o.body); body.computeBoundingBox(); const bb = body.boundingBox, H = bb.max.y, len = bb.max.z;
      const pg = new THREE.PlaneGeometry(.52, .12), p1 = pg.clone(), p2 = pg.clone(); p1.translate(0, n === 'bus' ? .7 : .52, len + .012); p2.rotateY(Math.PI); p2.translate(0, n === 'bus' ? 1.05 : n === 'suv' ? .62 : .8, bb.min.z - .012);
      const t = this.T[n] = { mat, body, wheels: w.map(m => m.geometry), wp: w.map(m => m.position.clone()), wbase: w[0].position.z - w[2].position.z, lod1: bake(o.lod1), lod2: bake(o.lod2), len, H, hw: Math.min(1.25, bb.max.x), plates: [p1, p2], plateMat: plate, r: w[0].position.y };
      const I = (g, m, c, sh = true) => { const x = new THREE.InstancedMesh(g, m, c); x.frustumCulled = false; x.castShadow = sh; x.receiveShadow = true; x.count = 0; x.setColorAt(0, new THREE.Color('#fff')); scene.add(x); return x; };
      t.iBody = I(body, mat, 70); t.iWheel = t.wheels.map(g => I(g, mat, 70)); t.iFar = I(t.lod1, mat, 70); t.iPl = t.plates.map(g => I(g, plate, 70, false));
    }
    // parked cars
    const A = C.cars, items = { hatch: [], suv: [], bus: [] }; for (let i = 0; i < A.length; i += 3) { const k = hash(i) < .56 ? 'hatch' : 'suv', it = { x: A[i], z: A[i + 1], yaw: A[i + 2], color: PAINTS[hash(i + 5) * PAINTS.length | 0], type: k }; items[k].push(it); this.block(it); }
    this.parked = {}; for (const k in items) { const t = this.T[k], wg = t.wheels.map((g, i) => { const q = g.clone(); q.translate(...t.wp[i].toArray()); return q; }); this.parked[k] = new Field(scene, items[k], [{ r: 26, max: 120, parts: [{ geo: t.body, mat: t.mat }, ...wg.map(g => ({ geo: g, mat: t.mat })), ...t.plates.map(g => ({ geo: g, mat: plate, shadow: false }))] }, { r: 85, max: 600, parts: [{ geo: t.lod1, mat: t.mat }] }, { r: 420, max: 3500, parts: [{ geo: t.lod2, mat: t.mat }] }], { shadow: [true, true, false], grow: true }); }
    // light glows
    const gl = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    this.glow = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: gl, size: 1.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true })); this.glow.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(900), 3)); this.glow.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(900), 3)); this.glow.frustumCulled = false; scene.add(this.glow);
    const bm = new THREE.PlaneGeometry(7, 15); bm.rotateX(-Math.PI / 2); bm.translate(0, .17, 9.5); this.beam = new THREE.InstancedMesh(bm, new THREE.MeshBasicMaterial({ map: gl, color: '#ffe9c0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 70); this.beam.frustumCulled = false; scene.add(this.beam);
  }
  block(it) { const s = Math.sin(it.yaw), c = Math.cos(it.yaw), k = it.s || 1; it.sol?.forEach(s => s.off = true); const bus = it.type === 'bus'; it.sol = (bus ? [-4, -2, 0, 2, 4] : [-1.25, 0, 1.25]).map(o => { const r = this.solids.round(it.x + s * o * k, it.z + c * o * k, (bus ? 1.25 : .88) * k, (it.y || 0) + (bus ? 3 : 1.35) * k); r.car = 1; return r; }); }
  // the flying car of 2120
  addHover(glb) {
    const o = {}; glb.scene.traverse(m => { if (m.isMesh) o[m.name] = m; }); const mat = o.body.material; mat.roughness = .3; mat.metalness = .15; mat.metalnessMap = mat.roughnessMap = null; mat.envMapIntensity = 1.2;
    mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvec3 hG;').replace('#include <color_fragment>', 'float cx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)), cn=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)); hG=vec3(.1,.85,1.)*smoothstep(.12,.3,min(diffuseColor.g,diffuseColor.b)-diffuseColor.r);\n#ifdef USE_COLOR\n diffuseColor.rgb*=mix(vec3(1.),vColor,smoothstep(.3,.6,cn)*(1.-smoothstep(.06,.2,cx-cn)));\n#endif').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=hG*1.3;'); };
    const g = n => { const q = bake(o[n]); q.translate(0, .32, 0); return q; }, t = this.T.hover = { mat, body: g('body'), lod1: g('lod1'), lod2: g('lod2'), wheels: [], wp: [], plates: [], wbase: 2.7, len: 2.25, H: 1.62, hw: 1, r: .4, top: 46, iWheel: [], iPl: [] }, I = (g, c) => { const x = new THREE.InstancedMesh(g, mat, c); x.frustumCulled = false; x.castShadow = x.receiveShadow = true; x.count = 0; x.setColorAt(0, new THREE.Color('#fff')); this.scene.add(x); return x; }; t.iBody = I(t.body, 70); t.iFar = I(t.lod1, 70);
  }
  addParkedHover(items) { const t = this.T.hover, mat = t.mat; this.parked.hover = new Field(this.scene, items, [{ r: 28, max: 90, parts: [{ geo: t.body, mat }] }, { r: 95, max: 500, parts: [{ geo: t.lod1, mat }] }, { r: 420, max: 2600, parts: [{ geo: t.lod2, mat }] }], { shadow: [true, true, false], grow: true }); }
  // the horse cart of the old days: legs and wheels move in the shader, so it stays one light object
  addCart(glb) {
    const o = {}; glb.scene.traverse(m => { if (m.isMesh) o[m.name] = m; }); const mat = o.body.material; mat.metalness = 0; mat.roughness = .85; mat.metalnessMap = mat.roughnessMap = null;
    mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING_COLOR
      { vec3 q=position; vec2 w=q.yz-vec2(.71,-1.18); float a=0.; vec2 o=vec2(0.);
        if(abs(q.x)>.7&&dot(w,w)<.5){ a=instanceColor.b; o=vec2(.71,-1.18); }
        else if(abs(q.x)<.62&&q.y<1.05&&q.z>-.86){ float f=q.z>.3?1.:0., l=q.x>-.16?1.:0.; a=-sin(instanceColor.r+3.1416*l+1.57*f)*instanceColor.g*smoothstep(1.05,.6,q.y); o=vec2(1.1,f>.5?.72:-.45); }
        if(a!=0.){ vec2 r=q.yz-o; float c=cos(a),n=sin(a); transformed.yz=o+vec2(c*r.x-n*r.y,n*r.x+c*r.y); } }
      #endif`); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', ''); };
    const t = this.T.cart = { mat, body: bake(o.body), lod1: bake(o.lod1), wheels: [], wp: [], plates: [], wbase: 2.2, len: 1.9, H: 2.5, hw: .95, r: .67, top: 8, iWheel: [], iPl: [] }, I = (g, c) => { const x = new THREE.InstancedMesh(g, mat, c); x.frustumCulled = false; x.castShadow = x.receiveShadow = true; x.count = 0; x.setColorAt(0, new THREE.Color('#fff')); this.scene.add(x); return x; }; t.iBody = I(t.body, 40); t.iFar = I(t.lod1, 40);
    this.parked.cart = new Field(this.scene, [], [{ r: 32, max: 30, parts: [{ geo: t.body, mat }] }, { r: 260, max: 90, parts: [{ geo: t.lod1, mat }] }], { shadow: [true, true], grow: true });
  }
  nearest(x, z, r = 3) { let b = null, bd = r; for (const k in this.parked) this.parked[k].near(x, z, r < 30 ? r * 3.5 : r, (it, d) => { d /= Math.max(1, (it.s || 1) * .9); if (d < bd) { bd = d; b = it; } }); return b; }
  take(it) { it.off = true; it.sol.forEach(s => s.off = true); this.parked[it.type].last = null; const c = this.make(it.type, it.x, it.z, it.yaw, it.color); c.mine = true; this.pass(it, c); c.sc = it.s || 1; c.y = it.y || 0; this.dyn.push(c); return c; }
  pass(a, b) { b.own = a.own; b.st = a.st; if (this.mine.delete(a)) this.mine.add(b); }
  leave(c) { this.dyn.splice(this.dyn.indexOf(c), 1); const it = { x: c.x, z: c.z, yaw: c.yaw, color: c.type === 'cart' ? '#000' : c.color, type: c.type, s: c.sc, y: c.type === 'hover' && c.y > .3 ? c.y : 0 }; this.pass(c, it); if (it.st) it.nd = 1; this.parked[c.type].add(it); this.block(it); if (this.onRoad?.(it.x, it.z)) (this.loose ||= []).push(it); return it; }
  make(type, x, z, yaw, color) { return { type, x, z, yaw, color, v: 0, spin: 0, steer: 0, y: 0, stuck: 0, sc: 1 }; }
  drive(c, inp, dt, onHit) {        // the player's car
    const S = c.sc, top = this.T[c.type].top || (c.type === 'bus' ? 16 : 31), g = inp.gas; if (g > 0) c.v += (c.v < 0 ? 14 : 6.8 * (1 - c.v / top)) * g * dt; else if (g < 0) c.v += (c.v > .3 ? -15 : -4 * (1 + c.v / 7)) * -g * dt; if (inp.brake) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 19 * dt); c.v -= c.v * (Math.abs(g) > .05 ? .02 : .35) * dt; c.braking = g < 0 && c.v > .3 || inp.brake;
    const mx = lerp(.6, .09, clamp(Math.abs(c.v) / 26, 0, 1)); c.steer += clamp(inp.turn * mx - c.steer, -2.4 * dt, 2.4 * dt); const wb = this.T[c.type].wbase * S; c.yaw += c.v / wb * Math.tan(c.steer) * dt; c.roll = lerp(c.roll || 0, -c.steer * c.v * .006, dt * 5); c.pitch = lerp(c.pitch || 0, (g > 0 && c.v < 18 ? -.012 : c.braking ? .025 : 0), dt * 5);
    const st = Math.max(1, Math.ceil(Math.abs(c.v) * dt / (.4 * clamp(S, .3, 1)))); let hit = 0; const o = this.T[c.type].len * .62 * S;
    for (let i = 0; i < st; i++) {
      c.x += Math.sin(c.yaw) * c.v * dt / st; c.z += Math.cos(c.yaw) * c.v * dt / st;
      for (const k of [o, 0, -o]) {
        const P = { x: c.x + Math.sin(c.yaw) * k, z: c.z + Math.cos(c.yaw) * k }, ox = P.x, oz = P.z; let h = this.solids.resolve(P, Math.min(3, .86 * S), .16 + (c.type === 'hover' ? c.y || 0 : 0) + Math.max(0, S - 1) * .6); for (const d of this.dyn) if (d !== c && d.sc > S * .55 && !d.free?.held && !(Math.abs((d.y || 0) - (c.y || 0)) > 1.5 * Math.max(S, d.sc))) for (const q of [-1.3 * d.sc, 0, 1.3 * d.sc]) { const ex = P.x - d.x - Math.sin(d.yaw) * q, ez = P.z - d.z - Math.cos(d.yaw) * q, m = Math.hypot(ex, ez); const R = .925 * (S + d.sc); if (m < R && m > .01) { P.x += ex / m * (R - m); P.z += ez / m * (R - m); h = true; d.v *= .5; } }
        if (h) { const dx = P.x - ox, dz = P.z - oz, m = Math.hypot(dx, dz); if (m > 1e-4) { c.x += dx; c.z += dz; const f = Math.sin(c.yaw), q = Math.cos(c.yaw), into = -(dx * f + dz * q) / m * Math.sign(c.v); if (k) c.yaw += clamp((dx * q - dz * f) * Math.sign(k) * .32, -.05, .05); if (into > .2) { hit = Math.max(hit, Math.abs(c.v) * into); c.v *= 1 - into * into * .8 * (1 - Math.exp(-dt / st * 60)); } } }
      }
    }
    if (hit > 2.5) onHit(hit); const [x0, z0, x1, z1] = this.C.b; if (c.x < x0 + 5 || c.x > x1 - 5 || c.z < z0 + 5 || c.z > z1 - 5) c.v *= -.3; c.x = clamp(c.x, x0 + 5, x1 - 5); c.z = clamp(c.z, z0 + 5, z1 - 5); c.spin += c.v * dt / (this.T[c.type].r * S);
  }
  launch(c, vx, vy, vz, spin = 0) { if (c.off === undefined && !this.dyn.includes(c)) c = this.take(c); else if (c.sol && !c.off) c = this.take(c); if (!c.e) c.mine = true; c.v = 0; const w = 1 / Math.max(.7, Math.sqrt(c.sc)); vx *= w; vy *= w; vz *= w; c.free = { god: this.god, vx, vy, vz, wy: spin, wp: vy > 3 ? (Math.random() - .5) * 4 : 0, wr: vy > 3 ? (Math.random() - .5) * 6 : 0, rest: 0, t: 0 }; return c; }
  freeTick(dt, hit) {
    for (let i = this.dyn.length - 1; i >= 0; i--) {
      const c = this.dyn[i], f = c.free; if (!f) continue; if (f.held) { c.roll = lerp(c.roll || 0, .12, dt * 3); c.yaw += dt * .6; continue; } f.t += dt; const fl = this.solids.floor(c.x, c.z, c.y || 0); f.vy -= 13 * dt; c.y = (c.y || 0) + f.vy * dt; c.x += f.vx * dt; c.z += f.vz * dt; c.yaw += f.wy * dt; let sp = Math.hypot(f.vx, f.vz);
      if (c.y <= fl) { c.y = fl; if (f.vy < -4) { hit('land', c, -f.vy); f.vy *= -.28; f.wp *= .4; f.wr *= .4; } else f.vy = 0; const k = Math.max(0, sp - 8 * dt) / (sp || 1); f.vx *= k; f.vz *= k; f.wy *= Math.exp(-dt * 2.2); sp *= k; const T = 6.2832, up = a => Math.round((a || 0) / T) * T; c.pitch = lerp(c.pitch || 0, up(c.pitch), Math.min(1, dt * 5)); c.roll = lerp(c.roll || 0, up(c.roll), Math.min(1, dt * 5)); f.rest = sp < .4 && Math.abs(f.vy) < .5 ? f.rest + dt : 0; } else { c.pitch = (c.pitch || 0) + f.wp * dt; c.roll = (c.roll || 0) + f.wr * dt; }
      const [x0, z0, x1, z1] = this.C.b; c.x = clamp(c.x, x0 + 6, x1 - 6); c.z = clamp(c.z, z0 + 6, z1 - 6); for (const k of [1.2 * c.sc, -1.2 * c.sc]) { const p = { x: c.x + Math.sin(c.yaw) * k, z: c.z + Math.cos(c.yaw) * k }, ox = p.x, oz = p.z; if (this.solids.resolve(p, Math.min(3, .95 * c.sc), c.y + .3 + Math.max(0, c.sc - 1) * .5)) { const dx = p.x - ox, dz = p.z - oz, m = Math.hypot(dx, dz) || 1, n = (f.vx * dx + f.vz * dz) / m; c.x += dx; c.z += dz; if (n < 0) { f.vx -= 1.35 * n * dx / m; f.vz -= 1.35 * n * dz / m; if (n < -3) hit('wall', c, -n); f.wy += (Math.random() - .5) * .8; } } }
      if (sp > 2.5 || f.vy < -4) hit('sweep', c, sp); if (f.rest > .5) { c.pitch = c.roll = 0; c.free = null; if (c.e && this.onRoad?.(c.x, c.z)) { c.mine = false; c.y = 0; c.halt = 1.5; } else if ((c.y || 0) < 1.2) this.leave(c); }
    }
  }
  side(e) {        // which side of the street the parked cars use
    if (this.era === 'p') return 0; if (e.pk !== undefined) return e.pk; let s = 0; const p = {}; if (e.cls === 3 || e.cls === 2) for (let k = 9; k < e.L; k += 6) { this.roads.at(e, k, 0, 1, p); for (const f of Object.values(this.parked)) f.near(p.x, p.z, e.w / 2 + .6, it => { s += Math.sign((it.x - p.x) * -Math.cos(p.yaw) + (it.z - p.z) * Math.sin(p.yaw)); }); } return e.pk = Math.sign(s);
  }
  offset(c) { return this.lane(c) + (c.dg || 0); }
  lane(c) { const { e, d } = c, pk = this.side(e) * d * (e.cls >= 2 ? 1 : 0); if (e.one && e.ln > 1) { const k = c.lane % e.ln; return -e.w / 2 + e.w * (k + .5) / e.ln - (pk ? pk * .6 : 0); } if (e.one) return -pk * 1.05; const w = e.w - (pk ? 2.2 : 0); return w / 4 - pk * 1.1; }
  spawn(px, pz, bus) {
    for (let q = 0; q < 12; q++) {
      const a = Math.random() * 6.28, r = 110 + Math.random() * 130, n = this.roads.near(px + Math.cos(a) * r, pz + Math.sin(a) * r, 40, bus ? 1 : 3); if (!n || !n.e.ok || n.e.L < 14) continue; const c = this.make(this.era === 'p' ? 'cart' : this.era === 'f' ? 'hover' : bus ? 'bus' : Math.random() < .55 ? 'hatch' : 'suv', 0, 0, 0, bus ? '#ffffff' : pick(PAINTS)); c.e = n.e; c.d = n.e.one || Math.random() < .5 ? 1 : -1; c.s = Math.random() * n.e.L; c.lane = Math.random() * 3 | 0; const p = this.roads.at(c.e, c.s, this.offset(c), c.d); c.x = p.x; c.z = p.z; c.yaw = p.yaw; c.v = 5;
      if (this.dyn.some(d => Math.hypot(d.x - c.x, d.z - c.z) < 14)) continue; this.dyn.push(c); return;
    }
  }
  tick(dt, P, peds, want, onHonk) {
    this.t += dt; const n = this.dyn.filter(c => !c.mine).length; if (this.loose) this.loose = this.loose.filter(i => !i.off); if (this.era === 'p') want = 9; if (n < want) this.spawn(P.x, P.z, !this.era && this.dyn.filter(c => c.type === 'bus' && !c.mine).length < 2); const o = {};
    for (let i = this.dyn.length - 1; i >= 0; i--) {
      const c = this.dyn[i]; if (c.mine || c.free) continue; const far0 = Math.hypot(c.x - P.x, c.z - P.z); if (far0 > 300) { this.dyn.splice(i, 1); continue; }
      const lim = this.era === 'p' ? 2.3 : [14, 13, 11, 8, 5][c.e.cls]; let dg = 0, tv = lim, left = c.e.L - c.s; if (left < 14) tv = Math.min(tv, 5.5); const f = Math.sin(c.yaw), q = Math.cos(c.yaw), hl = this.T[c.type].len * c.sc, sd = c.sc;
      const ahead = (x, z, w, gap) => { const dx = x - c.x, dz = z - c.z, a = dx * f + dz * q - hl, b = Math.abs(-dx * q + dz * f); if (a > -.5 && a < 4 + c.v * 1.5 && b < sd + w) { tv = Math.min(tv, Math.max(0, (a - gap) * .9)); return a; } };
      let blk = false; if (c.stuck < 9) for (const d of this.dyn) if (d !== c) { const h = this.T[d.type].len * d.sc, co = Math.cos(d.yaw - c.yaw); if (co < -.6 && !d.mine) continue; for (const k of [-h * .8, h * .8]) if (ahead(d.x + Math.sin(d.yaw) * k, d.z + Math.cos(d.yaw) * k, .85 * d.sc, 1.6) !== undefined) blk = true; }
      for (const it of this.loose || []) { const dx = it.x - c.x, dz = it.z - c.z, a = dx * f + dz * q, b = -dx * q + dz * f; if (a > -4 && a < 20 && Math.abs(b + (c.dg || 0)) < 2.4) { dg = -2.8; tv = Math.min(tv, 4.5); } } if (c.halt > 0) { c.halt -= dt; tv = 0; } c.dg = lerp(c.dg || 0, dg, Math.min(1, dt * 1.6)); if (P.walk && P.y < 2.5 && ahead(P.x, P.z, .7, 2) < 6 && c.v < 1 && Math.random() < dt * .25) onHonk(c); for (const p of peds) if (p.cross) ahead(p.x, p.z, .4, 1.5);
      if (this.era !== 'p') for (const s of this.C.sig) { const dx = s.nx - c.x, dz = s.nz - c.z; if (Math.abs(dx) + Math.abs(dz) > 28) continue; const a = dx * f + dz * q - hl; if (a > -1 && a < 16 && Math.abs(-dx * q + dz * f) < 5 && Math.abs(Math.cos(s.yaw - c.yaw)) > .8 && sigState(s, this.t) !== 2) tv = Math.min(tv, Math.max(0, (a - 1) * .8)); }
      c.braking = tv < c.v - .5; c.v += clamp(tv - c.v, -11 * dt, 3.2 * dt); if (c.v < .15) { c.v = Math.max(0, c.v); c.stuck += dt; } else c.stuck = c.stuck > 9 && c.stuck < 13 ? c.stuck + dt : 0;
      c.s += c.v * dt; if (c.s >= c.e.L) { const nd = c.d > 0 ? c.e.b : c.e.a, all = this.roads.out[nd].filter(x => x.e !== c.e && (c.type !== 'bus' || x.e.cls < 3) && x.e.cls < 4 && x.e.L > 1), far = x => x.d > 0 ? x.e.b : x.e.a, live = all.filter(x => this.roads.out[far(x)].some(y => y.e !== x.e && y.e.cls < 4)), opt = live.length ? live : all, H = c.hist ||= [], N = this.C.nodes; H.push(c.e); if (H.length > 40) H.shift(); c.hd ??= c.yaw; let nx = null, sum = 0; const W = opt.map(x => { const n = N[far(x)], a = Math.atan2(n[0] - N[nd][0], n[1] - N[nd][1]), k = Math.max(0, Math.cos(a - c.hd)); const w = (.12 + k * k) * (H.includes(x.e) ? .02 : 1) * [1.5, 1.3, 1, .6][x.e.cls]; sum += w; return w; }); let k = Math.random() * sum; opt.some((x, i) => (k -= W[i]) <= 0 && (nx = x)); if (live.length && Math.max(...W) < .1) c.hd = Math.random() * 6.28; if (!nx && far0 > 70) { this.dyn.splice(i, 1); continue; } nx ||= this.roads.out[nd].find(x => x.e === c.e && c.type !== 'bus'); if (!nx) { this.dyn.splice(i, 1); continue; } c.s -= c.e.L; c.e = nx.e; c.d = nx.d; }
      const la = 3.2 + c.v * .35; this.roads.at(c.e, c.s + la, this.offset(c), c.d, o); let tx = o.x, tz = o.z; if (c.s + la > c.e.L) { tx += Math.sin(o.yaw) * (c.s + la - c.e.L); tz += Math.cos(o.yaw) * (c.s + la - c.e.L); }
      const ty = Math.atan2(tx - c.x, tz - c.z), dy = clamp(angDiff(c.yaw, ty), -1.2, 1.2); c.steer = lerp(c.steer, clamp(dy, -.6, .6), dt * 8); c.yaw += clamp(dy, -1, 1) * Math.min(1, dt * (1 + c.v * .5)); c.x += Math.sin(c.yaw) * c.v * dt; c.z += Math.cos(c.yaw) * c.v * dt; c.spin += c.v * dt / (this.T[c.type].r * c.sc);
      this.roads.at(c.e, c.s, this.offset(c), c.d, o); const er = Math.hypot(o.x - c.x, o.z - c.z); if (er > .3) { const k = Math.min(1, dt * (er > 5 ? 2.5 : .9)) * Math.min(1, c.v / 2); c.x += (o.x - c.x) * k; c.z += (o.z - c.z) * k; }
    }
    this.draw(P);
  }
  place(c, M) { const E = this._e ||= new THREE.Euler(), q = this._q ||= new THREE.Quaternion(), v = this._v ||= new THREE.Vector3(), s = this._s ||= new THREE.Vector3(), k = c.sc ?? c.s ?? 1; return M.compose(v.set(c.x, (c.y || 0) + (c.type === 'hover' && !c.free ? Math.sin(U.time.value * 2 + c.color.charCodeAt(2)) * .045 : 0) + (c.free ? Math.abs(Math.sin(c.roll || 0)) * .85 + (1 - Math.cos(c.roll || 0)) * .7 + Math.abs(Math.sin(c.pitch || 0)) * 1.6 : 0) * k, c.z), q.setFromEuler(E.set(c.pitch || 0, c.yaw, c.roll || 0, 'YXZ')), s.set(k, k, k)); }
  draw(P) {
    const M = this._m ||= new THREE.Matrix4(), W = this._w ||= new THREE.Matrix4(), X = this._x ||= new THREE.Matrix4(), E = this._e ||= new THREE.Euler(), q = this._q ||= new THREE.Quaternion(), v = this._v ||= new THREE.Vector3(), one = this._1 ||= new THREE.Vector3(1, 1, 1), col = this._c ||= new THREE.Color(); let g = 0, b = 0; const gp = this.glow.geometry.attributes.position, gc = this.glow.geometry.attributes.color, night = U.night.value;
    for (const n in this.T) {
      const t = this.T[n]; let i = 0, f = 0;
      for (const c of this.dyn) {
        if (c.type !== n || i > (n === 'cart' ? 38 : 68)) continue; const near = c.mine || Math.hypot(c.x - P.x, c.z - P.z) < 45 * Math.max(1, c.sc); this.place(c, M); if (n === 'cart') { const a = clamp(Math.abs(c.v) / 1.6, 0, 1); col.r = c.spin * t.r * 3.3 % 6.2832; col.g = a * .46; col.b = c.spin % 6.2832; } else col.set(c.color);
        if (c.st) { } else if (near) { t.iBody.setMatrixAt(i, M); t.iBody.setColorAt(i, col); t.iPl.forEach(p => p.setMatrixAt(i, M)); t.iWheel.forEach((w, k) => { X.compose(t.wp[k], q.setFromEuler(E.set(c.spin % 6.2832, k < 2 ? c.steer * 1 : 0, 0, 'YXZ')), one); W.multiplyMatrices(M, X); w.setMatrixAt(i, W); }); i++; } else { t.iFar.setMatrixAt(f, M); t.iFar.setColorAt(f++, col); }
        if (n !== 'cart') for (const [sx, z, y, r, G, B, on] of [[.62, t.len * .97, .78, 1, .93, .8, night], [-.62, t.len * .97, .78, 1, .93, .8, night], [.66, -t.len, .95, 1, .06, .03, c.braking ? 1 : night * .4], [-.66, -t.len, .95, 1, .06, .03, c.braking ? 1 : night * .4]]) if (on > .05 && g < 298) { v.set(sx * (n === 'bus' ? 1.6 : 1), y * (n === 'suv' ? 1.1 : 1), z).applyMatrix4(M); gp.setXYZ(g, v.x, v.y, v.z); gc.setXYZ(g++, r * on, G * on, B * on); }
        if (night > .1 && b < 69 && n !== 'cart') this.beam.setMatrixAt(b++, M);
      }
      for (const m of [t.iBody, ...t.iWheel, ...t.iPl]) { m.count = i; m.instanceMatrix.needsUpdate = true; } t.iBody.instanceColor.needsUpdate = true; t.iFar.count = f; t.iFar.instanceMatrix.needsUpdate = true; t.iFar.instanceColor.needsUpdate = true;
    }
    this.glow.geometry.setDrawRange(0, g); gp.needsUpdate = gc.needsUpdate = true; this.beam.count = b; this.beam.instanceMatrix.needsUpdate = true; this.beam.material.opacity = night * .38;
  }
}
// ---------------------------------------------------------------- people
export function prepHuman(glb, h) {
  const clips = {}; for (const a of glb.animations) { const n = a.name.replace(/[_.].*$/, ''); a.tracks = a.tracks.filter(t => !t.name.endsWith('.scale')); for (const t of a.tracks) if (/hips?\.position/i.test(t.name) && !['sit', 'dance'].includes(n)) { const v = t.values, x = v[0], z = v[2]; for (let i = 0; i < v.length; i += 3) { v[i] = x; v[i + 2] = z; } } clips[n] = a; }
  const root = glb.scene; root.updateMatrixWorld(true); const box = new THREE.Box3(); root.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  return { root, clips, k: h / Math.max(.01, box.max.y - box.min.y), y0: box.min.y, h };
}
const HUE = 'vec3 hs(vec3 c,float a){ const vec3 k=vec3(.57735); float s=sin(a),q=cos(a); return c*q+cross(k,c)*s+k*dot(k,c)*(1.-q); }';
export class Human {
  constructor(src, look = {}) {
    this.g = new THREE.Group(); const o = this.o = skClone(src.root); o.scale.multiplyScalar(src.k); o.position.y = -src.y0 * src.k; this.g.add(o); this.u = { hue: { value: look.hue || 0 }, wt: { value: new THREE.Color(look.white || '#fff') } };
    o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; const u = this.u; m.material = m.material.clone(); m.material.roughness = .8; m.material.metalness = 0; m.material.metalnessMap = m.material.roughnessMap = null; m.material.onBeforeCompile = s => { s.uniforms.hue = u.hue; s.uniforms.wt = u.wt; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float hue,uPast,uFut; uniform vec3 wt;' + HUE).replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 c=diffuseColor.rgb; float cool=smoothstep(.0,.06,max(c.g,c.b)-c.r); c=mix(c,max(hs(c,hue),0.),cool); float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)); c*=mix(vec3(1.),wt,smoothstep(.42,.62,mn)*(1.-smoothstep(.1,.2,mx-mn))); diffuseColor.rgb=c; if(uPast>.5){ float l=dot(c,vec3(.33)); diffuseColor.rgb=mix(c,vec3(l)*vec3(1.16,.98,.74),.72*cool+.18); } if(uFut>.5){ float l=dot(c,vec3(.33)); diffuseColor.rgb=mix(c,vec3(.62,.68,.74)*(.45+l*1.5),.62*cool); } }'); s.uniforms.uPast = U.past; s.uniforms.uFut = U.fut; }; } });
    this.mx = new THREE.AnimationMixer(o); this.a = {}; for (const k in src.clips) this.a[k] = this.mx.clipAction(src.clips[k]); this.cur = null; this.play('idle', 0);
  }
  play(n, fade = .2, once) { if (this.cur === n || !this.a[n]) return; const a = this.a[n], p = this.a[this.cur]; a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = !!once; a.timeScale = 1; a.play(); if (p) { a.crossFadeFrom(p, fade); } this.cur = n; }
}
export class Pet {
  constructor(scene, glb, kind) { this.kind = kind; this.g = new THREE.Group(); this.m = glb.scene.clone(true); this.m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material.metalness = 0; o.material.roughness = .9; o.material.metalnessMap = o.material.roughnessMap = null; } }); this.g.add(this.m); scene.add(this.g); this.x = this.z = 0; this.t = Math.random() * 9; this.yaw = 0; }
  tick(dt, P, y) { const dx = P.x - Math.sin(P.yaw) * 1.1 + Math.cos(P.yaw) * (this.kind === 'cat' ? .8 : -.8) - this.x, dz = P.z - Math.cos(P.yaw) * 1.1 - Math.sin(P.yaw) * (this.kind === 'cat' ? .8 : -.8) - this.z, d = Math.hypot(dx, dz); if (d > 40) { this.x += dx; this.z += dz; } let v = d > .7 ? Math.min(9, d * 1.8) : 0; if (v) { this.x += dx / d * v * dt; this.z += dz / d * v * dt; this.yaw += angDiff(this.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 9); } this.t += dt * (3 + v * 2.6); const h = Math.min(1, v / 3); this.g.position.set(this.x, y + Math.abs(Math.sin(this.t)) * .07 * h, this.z); this.g.rotation.y = this.yaw; this.m.rotation.x = Math.sin(this.t) * .09 * h; this.m.rotation.z = Math.sin(this.t * .5) * .05 * h; const b = 1 + Math.sin(this.t * .7) * .008; this.m.scale.set(1, b, 1); }
}
