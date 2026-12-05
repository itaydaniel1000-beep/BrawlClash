// The REAL outdoor world: Google Photorealistic 3D Tiles streamed with NASA-AMMOS 3d-tiles-renderer.
// A chosen lat/lon becomes the local origin (Y up, metres). The tiles sit REAL_OX metres east of the procedural
// neighbourhood so their physics/colliders never overlap the flat's interior (which stays procedural).
//
// Local frame used by the game: +X = east, -Z = north, +Y = up, origin = REAL_PLACE (on the street), y = 0 at street level.
//
// Collision: three-mesh-bvh on the loaded tile meshes near the player (downward ray = ground, capsule = walls),
// and nearby tile triangles are fed to Rapier as static trimeshes so physics props land on the real ground.
//
// Google Map Tiles API policy: tiles are only streamed and rendered (no caching / export); the Google logo and
// the copyright string of the visible tiles are always on screen while real tiles are active.
import * as THREE from 'three';
import { TilesRenderer } from './vendor/3d-tiles-renderer/three/TilesRenderer.js';
import { GoogleCloudAuthPlugin } from './vendor/3d-tiles-renderer/plugins/three/GoogleCloudAuthPlugin.js';
import { ReorientationPlugin } from './vendor/3d-tiles-renderer/plugins/three/ReorientationPlugin.js';
import { GLTFExtensionsPlugin } from './vendor/3d-tiles-renderer/plugins/three/GLTFExtensionsPlugin.js';
import { TilesFadePlugin } from './vendor/3d-tiles-renderer/plugins/three/fade/TilesFadePlugin.js';
import { FAILED } from './vendor/3d-tiles-renderer/base/constants.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { buildOsmCity, osmOffset } from './osmcity.js';

import { REAL_OX, ls, placeId, K_SPOTS } from './realconfig.js';
const NEAR_R = 32;                        // tile meshes within this distance get a BVH for player collisions
const PHYS_R = 48;                        // triangles within this radius go into Rapier
const D = Math.PI / 180;

// ---------- unlit tile shading ----------
// Google tiles have the sun baked in. They are drawn unlit and run through an exact inverse of three.js's ACES
// filmic curve, so after the composer's tone mapping their pixels come out as the original photo colours
// (no double lighting, no tone-map crush). A tint dims them at night and warm pools mark the street lamps.
const U = {
  uTileTint: { value: new THREE.Color(1, 1, 1) },
  uTileExp: { value: 1 },
  uLamp: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
};
const FRAG_HEAD = /* glsl */`
uniform vec3 uTileTint; uniform float uTileExp; uniform vec4 uLamp[8]; varying vec3 vRlW;
vec3 rlInvACES(vec3 c) { // inverse of three r160 ACESFilmicToneMapping (exposure / 0.6, AP1 matrices, RRT+ODT fit)
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  vec3 y = clamp(inverse(O) * c, 0.0, 0.97);
  vec3 a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.4329510 * y, k = -0.000090537 - 0.238081 * y;
  vec3 v = (-b + sqrt(max(b * b - 4.0 * a * k, 0.0))) / (2.0 * a);
  return max(inverse(I) * v, 0.0) * (0.6 / uTileExp);
}
vec3 rlTile(vec3 c) {
  vec3 light = uTileTint;
  for (int i = 0; i < 8; i++) {
    vec4 L = uLamp[i]; if (L.w <= 0.0) continue;
    float f = 1.0 - smoothstep(0.0, 10.0, distance(vRlW.xz, L.xz));
    float dy = L.y - vRlW.y;
    light += vec3(1.0, 0.74, 0.46) * (L.w * f * f * step(-0.5, dy) * step(dy, 9.0));
  }
  return rlInvACES(min(c * light, vec3(1.0)));
}
`;
function tileShader(s) {
  s.uniforms.uTileTint = U.uTileTint; s.uniforms.uTileExp = U.uTileExp; s.uniforms.uLamp = U.uLamp;
  s.vertexShader = 'varying vec3 vRlW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRlW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  s.fragmentShader = FRAG_HEAD + s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = rlTile(gl_FragColor.rgb);');
}
function toUnlit(scene) {
  scene.traverse((o) => {
    if (!o.isMesh || o.userData.rlTile) return;
    const old = o.material;
    const m = new THREE.MeshBasicMaterial({ map: old?.map || null, color: old?.color ? old.color.clone() : 0xffffff });
    m.onBeforeCompile = tileShader;
    if (old) { old.map = null; old.dispose(); }
    o.material = m; o.castShadow = false; o.receiveShadow = false; o.userData.rlTile = true;
  });
}
function wrapAfterFade(scene) { // the fade plugin replaces onBeforeCompile: run its version, then ours
  scene.traverse((o) => {
    const m = o.material; if (!o.isMesh || !m || m.userData.rlWrapped) return;
    const f = m.onBeforeCompile; m.userData.rlWrapped = true;
    if (f === tileShader) return;
    m.onBeforeCompile = (s, r) => { f.call(m, s, r); tileShader(s); };
  });
}

// ---------- scratch ----------
const DOWN = new THREE.Vector3(0, -1, 0);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _w0 = new THREE.Vector3(), _dir = new THREE.Vector3(), _tp = new THREE.Vector3(), _cp = new THREE.Vector3(), _up = new THREE.Vector3(), _n = new THREE.Vector3();
const _inv = new THREE.Matrix4(), _seg = new THREE.Line3(), _box = new THREE.Box3(), _sph = new THREE.Sphere();
const _ray = new THREE.Raycaster(); _ray.firstHitOnly = true;
const _rayAll = new THREE.Raycaster();
const _hits = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function label(text, bg) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d'); g.fillStyle = bg; g.beginPath(); g.roundRect(8, 16, 496, 96, 40); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 56px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthWrite: false, transparent: true }));
  s.scale.set(1.8, 0.45, 1); return s;
}

export class RealWorld {
  // source: 'google' (Photorealistic 3D Tiles, needs key) | 'osm' (OpenStreetMap neighbourhood, data file) | 'mock' (tests)
  constructor({ scene, renderer, camera, key, place, mobile, mock, osm, world }) {
    this.scene = scene; this.renderer = renderer; this.camera = camera; this.key = key; this.mock = !!mock; this.world = world;
    this.kind = mock ? 'mock' : osm ? 'osm' : 'google';
    this.place = place; this.mobile = mobile; this.paused = false;
    this.root = new THREE.Group(); this.root.name = 'real-root';
    this.root.position.set(REAL_OX, 0, 0); this.root.rotation.y = Math.PI; // ReorientationPlugin gives X=west, Z=north -> turn to X=east, -Z=north
    scene.add(this.root); this.root.updateMatrixWorld(true);
    this.near = []; this.cols = new Map(); this.lampSpots = []; this.spots = {}; this.markers = {};
    this.nearT = 0; this.physT = 0; this.attrT = 0; this.attrText = '';
    this.markerGroup = new THREE.Group(); scene.add(this.markerGroup);
    const lat = place.lat * D, m1 = 111132.92 - 559.82 * Math.cos(2 * lat) + 1.175 * Math.cos(4 * lat), m2 = 111412.84 * Math.cos(lat) - 93.5 * Math.cos(3 * lat);
    this.mLat = m1; this.mLon = m2;
    if (this.kind === 'mock') this.buildMock(); else if (this.kind === 'osm') this.buildOsm(osm); else this.buildTiles();
  }

  // ---------- geo <-> local ----------
  toLocal(lat, lon) { return { x: REAL_OX + (lon - this.place.lon) * this.mLon, z: -(lat - this.place.lat) * this.mLat }; }
  toGeo(x, z) { return { lat: this.place.lat - z / this.mLat, lon: this.place.lon + (x - REAL_OX) / this.mLon }; }
  get yaw() { return -(this.place.heading || 0) * D; } // player.yaw that faces the configured heading

  buildTiles() {
    const tiles = this.tiles = new TilesRenderer();
    tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: this.key, autoRefreshToken: true }));
    tiles.registerPlugin(new ReorientationPlugin({ lat: this.place.lat * D, lon: this.place.lon * D, height: 0, recenter: true }));
    const draco = new DRACOLoader().setDecoderPath(new URL('./vendor/addons/libs/draco/gltf/', import.meta.url).href);
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco, metadata: false, rtc: true }));
    tiles.addEventListener('load-model', (e) => toUnlit(e.scene));            // before the fade plugin
    tiles.registerPlugin(new TilesFadePlugin({ fadeDuration: 350, maximumFadeOutTiles: this.mobile ? 30 : 60 }));
    tiles.addEventListener('load-model', (e) => wrapAfterFade(e.scene));      // after it
    tiles.addEventListener('dispose-model', (e) => this.forget(e.scene));
    // quality at pedestrian eye height (1.66 m): the screen-space error target decides how fine the nearby tiles get
    tiles.errorTarget = this.mobile ? 26 : 14;
    tiles.downloadQueue.maxJobs = this.mobile ? 12 : 24; tiles.parseQueue.maxJobs = this.mobile ? 4 : 8;
    tiles.lruCache.minBytesSize = (this.mobile ? 0.18 : 0.35) * 2 ** 30; tiles.lruCache.maxBytesSize = (this.mobile ? 0.26 : 0.5) * 2 ** 30;
    tiles.lruCache.minSize = this.mobile ? 600 : 1500; tiles.lruCache.maxSize = this.mobile ? 900 : 2400;
    this.root.add(tiles.group);
    tiles.setCamera(this.camera); tiles.setResolutionFromRenderer(this.camera, this.renderer);
  }

  // Synthetic "tiles" for automated tests (?realmock=1): sloped ground, a kerb and some buildings, run through
  // exactly the same material / BVH / Rapier code as the Google tiles.
  buildMock() {
    const g = new THREE.Group(); g.name = 'mock-tiles';
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#8a8a84' : '#6d6c66'; c.fillRect(x * 8, y * 8, 8, 8); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(40, 40);
    const ground = new THREE.PlaneGeometry(240, 240, 60, 60); ground.rotateX(-Math.PI / 2);
    const p = ground.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 41.3 + x * 0.03 + (Math.abs(z) > 7 ? 0.15 : 0)); } // origin ~41 m "ellipsoid height", gentle slope, kerbs
    ground.computeVertexNormals();
    const gm = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ map: tex })); g.add(gm);
    const bm = new THREE.MeshStandardMaterial({ color: 0xd9cdb4 });
    for (const [x, z, w, d, h] of [[0, -16, 18, 12, 14], [24, -16, 16, 12, 20], [-24, -15, 14, 10, 9], [0, 16, 20, 12, 11], [26, 18, 12, 14, 16]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, 4, 4, 4), bm); b.position.set(x, 41.3 + x * 0.03 + h / 2, z); g.add(b);
    }
    g.rotation.y = Math.PI; // the root turns the frame by 180°, undo it so the layout reads east/north like the real thing
    this.mockGroup = g; this.root.add(g); toUnlit(g);
    this.mockScenes = [...g.children].map((m) => { const s = new THREE.Group(); g.add(s); s.add(m); return s; });
  }

  // the real neighbourhood from OpenStreetMap: lit like the rest of the game, collisions through the same BVH/Rapier path
  buildOsm(data) {
    const holder = new THREE.Group(); holder.rotation.y = Math.PI; // cancel the root's turn: holder axes = world axes, origin = REAL_OX
    const city = buildOsmCity(data, this.world, osmOffset(data, this.place));
    holder.add(city.group); this.root.add(holder); this.root.updateMatrixWorld(true);
    this.osmScenes = city.scenes; this.osmStats = city.stats; this.osmDate = (data.ts || '').slice(0, 10);
    this.lampHint = city.lampSpots.map((p) => p.clone().setX(p.x + REAL_OX));
    this.streetHint = (x, z, h) => { const r = city.streetSpot(x - REAL_OX, z, h); return r && { ...r, x: r.x + REAL_OX }; };
    this.shopHint = (x, z) => { const r = city.shopNear(x - REAL_OX, z); return r && { ...r, x: r.x + REAL_OX }; };
  }

  scenes() { return this.kind === 'mock' ? this.mockScenes : this.kind === 'osm' ? this.osmScenes : this.tiles.group.children; }

  // ---------- start: wait for the street, find the ground, settle the spawn ----------
  async start(physics, onP = () => {}) {
    this.physics = physics;
    const cam = this.camera, t0 = performance.now();
    const step = async () => { cam.updateMatrixWorld(); this.root.updateMatrixWorld(true); if (this.tiles) this.tiles.update(); await sleep(this.tiles ? 40 : 0); };
    // 1) from 350 m up, looking down at the origin, until something under the origin is loaded
    cam.position.set(REAL_OX, 350, 60); cam.lookAt(REAL_OX, 0, 0);
    let samples = null;
    while (!samples) {
      await step();
      const el = (performance.now() - t0) / 1000;
      if (this.tiles?.rootLoadingState === FAILED) throw new Error('root tileset failed (key / network / Map Tiles API not enabled)');
      if (el > 35) throw new Error('timeout loading tiles');
      onP(Math.min(0.45, el / 20), this.tiles ? 'מוריד את הרחוב האמיתי מ-Google…' : 'בונה את השכונה האמיתית…');
      if (this.scenes().length === 0 || (this.tiles && this.tiles.stats.downloading > 4 && el < 12)) continue;
      if (this.streetHint) { // OSM: flat ground at y = 0, start on the pavement in front of the address
        const h = this.streetHint(REAL_OX, 0, this.place.heading || 0);
        if (h) { this.place = { ...this.place, heading: h.heading }; samples = [{ x: h.x, z: h.z, y: 0, r: 0 }]; break; }
      }
      samples = this.sampleRing(0, 0, 45, 3000);
    }
    // 2) street level = the lowest surface around the address; the spawn is the open spot closest to it
    let sp = this.pickSpawn(samples);
    this.root.position.y -= sp.y; this.root.updateMatrixWorld(true); sp = { ...sp, y: 0 };
    // 3) stand at eye height and let the fine tiles stream in
    const yaw = this.yaw;
    const place = () => { cam.position.set(sp.x, 1.66, sp.z); cam.rotation.set(-0.05, yaw, 0, 'YXZ'); };
    place();
    let calm = 0; const t1 = performance.now();
    while (true) {
      await step();
      const el = (performance.now() - t1) / 1000, s = this.tiles?.stats;
      calm = !s || s.downloading + s.parsing === 0 ? calm + 1 : 0;
      onP(0.45 + Math.min(0.5, el / 14), 'טוען פרטים ברמת הרחוב…');
      if (calm > 8 || el > 16) break;
    }
    // 4) refine with the fine tiles: re-sample closer, then ground exactly under the spawn
    if (!this.streetHint) { sp = this.pickSpawn(this.sampleRing(sp.x - REAL_OX, sp.z, 14, 120), sp); place(); }
    this.refreshNear(sp.x, sp.z); this.buildBVHs(Infinity);
    const gy = this.groundAt(sp.x, sp.z, sp.y + 1.2); if (gy !== null) sp.y = gy;
    this.spawn = sp;
    this.buildLamps(); this.loadSpots();
    for (let i = 0; i < 40 && this.syncPhysics(sp.x, sp.z, true); i++) { /* build every collider around the spawn now */ }
    onP(1, 'מוכן');
    return sp;
  }

  // ring of downward rays (lowest hit per ray = ground if open, roof if a building)
  sampleRing(cx, cz, R, fromY) {
    this.refreshNear(REAL_OX + cx, cz, R + 40); this.buildBVHs(Infinity);
    const out = [];
    for (let r = 0; r <= R; r += 3) {
      const n = r === 0 ? 1 : Math.max(8, Math.round(r * 1.2));
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, x = REAL_OX + cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        const y = this.lowestHit(x, z, fromY);
        if (y !== null) out.push({ x, z, y, r });
      }
    }
    return out;
  }
  pickSpawn(s, prev) {
    if (!s.length) { if (prev) return prev; throw new Error('no ground under the address'); }
    // "open ground" = within 0.8 m of the lowest surface around it (8 m), so roofs and treetops drop out even on a sloping street;
    // big flat roofs are excluded by staying near the low part of the whole sample
    // street level ~ the lowest 10% of the hits; allow for a slope (6%) further out. Roofs are metres above that.
    const ys = s.map((p) => p.y).sort((a, b) => a - b), street = ys[Math.floor(ys.length * 0.1)];
    let best = null;
    for (const p of s) {
      if (p.y > street + 1.5 + 0.06 * p.r || (best && p.r >= best.r)) continue;
      let lo = p.y; for (const q of s) if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 64 && q.y < lo) lo = q.y;
      if (p.y - lo < 0.8) best = p;
    }
    return best || s.reduce((a, b) => (a.y < b.y ? a : b));
  }

  // ---------- BVH bookkeeping ----------
  refreshNear(px, pz, R = NEAR_R) {
    this.near.length = 0;
    for (const sc of this.scenes()) sc.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position) return;
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      _sph.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
      const dx = _sph.center.x - px, dz = _sph.center.z - pz, r = _sph.radius + R;
      if (dx * dx + dz * dz < r * r) { (o.userData.rlSph ||= new THREE.Sphere()).copy(_sph); this.near.push(o); }
    });
  }
  buildBVHs(budgetMs = 5) {
    const t0 = performance.now(); let n = 0;
    for (const m of this.near) {
      if (m.geometry.boundsTree) continue;
      if (n > 0 && performance.now() - t0 > budgetMs) break;
      try { m.geometry.boundsTree = new MeshBVH(m.geometry, { maxLeafTris: 8 }); m.raycast = acceleratedRaycast; } catch (e) { m.userData.rlNoBVH = true; }
      n++;
    }
    return n;
  }
  forget(scene) { // a tile was unloaded
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const rec = this.cols.get(o); if (rec) { this.physics?.removeStatic(rec.col); this.cols.delete(o); }
      if (o.geometry?.boundsTree) o.geometry.boundsTree = null;
      const i = this.near.indexOf(o); if (i >= 0) this.near.splice(i, 1);
    });
  }
  ready(m) { return m.geometry.boundsTree && m.parent; }

  // ---------- queries ----------
  groundAt(x, z, fromY, far = 60) { // highest surface below fromY
    _ray.set(_v.set(x, fromY, z), DOWN); _ray.far = far; let best = null;
    for (const m of this.near) {
      if (!this.ready(m)) continue;
      const s = m.userData.rlSph, dx = s.center.x - x, dz = s.center.z - z; if (dx * dx + dz * dz > s.radius * s.radius) continue;
      _hits.length = 0; m.raycast(_ray, _hits);
      for (const h of _hits) if (best === null || h.point.y > best) best = h.point.y;
    }
    return best;
  }
  lowestHit(x, z, fromY) {
    _rayAll.set(_v.set(x, fromY, z), DOWN); _rayAll.far = fromY + 2000; let lo = null;
    for (const m of this.near) {
      if (!this.ready(m)) continue;
      const s = m.userData.rlSph, dx = s.center.x - x, dz = s.center.z - z; if (dx * dx + dz * dz > s.radius * s.radius) continue;
      _hits.length = 0; m.raycast(_rayAll, _hits);
      for (const h of _hits) if (lo === null || h.point.y < lo) lo = h.point.y;
    }
    return lo;
  }
  groundNear(x, z, refY) { // the surface closest to refY (markers: street level, not roofs or treetops)
    _rayAll.set(_v.set(x, refY + 40, z), DOWN); _rayAll.far = 90; let best = null;
    for (const m of this.near) {
      if (!this.ready(m)) continue;
      _hits.length = 0; m.raycast(_rayAll, _hits);
      for (const h of _hits) if (best === null || Math.abs(h.point.y - refY) < Math.abs(best - refY)) best = h.point.y;
    }
    return best;
  }
  rayDist(origin, dir, far, only) {
    _ray.set(origin, dir); _ray.far = far; let best = far;
    for (const m of this.near) { if (!this.ready(m) || (only && !only(m))) continue; _hits.length = 0; m.raycast(_ray, _hits); for (const h of _hits) best = Math.min(best, h.distance); }
    return best;
  }
  // horizontal push-out of a vertical capsule (feet y, radius r, from y+lo to y+hi) from every nearby tile triangle
  pushOut(x, y, z, r, lo, hi) {
    let px = x, pz = z;
    if (hi - lo < 2 * r) { const mid = (lo + hi) / 2; lo = hi = mid; lo -= r; hi += r; } // keep the capsule inside its band
    for (let pass = 0; pass < 2; pass++) for (const m of this.near) {
      if (!this.ready(m)) continue;
      const s = m.userData.rlSph, dx = s.center.x - px, dz = s.center.z - pz, rr = s.radius + r + 0.1;
      if (dx * dx + dz * dz > rr * rr || y + hi < s.center.y - s.radius || y + lo > s.center.y + s.radius) continue;
      _inv.copy(m.matrixWorld).invert();
      _seg.start.set(px, y + lo + r, pz).applyMatrix4(_inv); _seg.end.set(px, y + hi - r, pz).applyMatrix4(_inv);
      _w0.copy(_seg.start);
      _up.set(0, 1, 0).transformDirection(_inv);
      _box.makeEmpty(); _box.expandByPoint(_seg.start); _box.expandByPoint(_seg.end); _box.expandByScalar(r);
      let moved = false;
      m.geometry.boundsTree.shapecast({
        intersectsBounds: (b) => b.intersectsBox(_box),
        intersectsTriangle: (tri) => {
          tri.getNormal(_n); if (Math.abs(_n.dot(_up)) > 0.7) return; // floors / kerb tops / ceilings: only walls push (the ground ray handles the rest)
          const d = tri.closestPointToSegment(_seg, _tp, _cp);
          if (d >= r) return;
          _dir.subVectors(_cp, _tp); _dir.addScaledVector(_up, -_dir.dot(_up)); // push horizontally only
          const l = _dir.length(); if (l < 1e-5) return; _dir.divideScalar(l);
          const depth = r - d; _seg.start.addScaledVector(_dir, depth); _seg.end.addScaledVector(_dir, depth); moved = true;
        },
      });
      if (!moved) continue;
      _w.copy(_seg.start).applyMatrix4(m.matrixWorld); _w0.applyMatrix4(m.matrixWorld);
      px += _w.x - _w0.x; pz += _w.z - _w0.z;
    }
    return [px - x, pz - z];
  }

  // ---------- Rapier: nearby tile triangles as static trimeshes ----------
  syncPhysics(px, pz, force) {
    const ph = this.physics; if (!ph) return false;
    const now = performance.now();
    const want = [];
    for (const m of this.near) {
      if (!this.ready(m)) continue;
      const s = m.userData.rlSph, dx = s.center.x - px, dz = s.center.z - pz, r = s.radius + PHYS_R;
      if (dx * dx + dz * dz < r * r) want.push([m, dx * dx + dz * dz]);
    }
    want.sort((a, b) => a[1] - b[1]);
    const wantSet = new Set(want.map((w) => w[0]));
    for (const [m, rec] of this.cols) { // drop: unloaded/hidden or far for a while (a short grace covers LOD swaps)
      const stale = !wantSet.has(m) || Math.hypot(rec.cx - px, rec.cz - pz) > PHYS_R * 0.55;
      if (!stale) { rec.since = 0; continue; }
      rec.since ||= now;
      if (force || now - rec.since > 2500 || !m.parent) { ph.removeStatic(rec.col); this.cols.delete(m); }
    }
    for (const [m] of want) { // add one per call (it can take a few ms)
      if (this.cols.has(m)) continue;
      this.cols.set(m, { col: this.trimesh(m, px, pz), cx: px, cz: pz, since: 0 });
      return true;
    }
    return false;
  }
  trimesh(m, px, pz) {
    const g = m.geometry, pos = g.attributes.position, idx = g.index, R2 = PHYS_R * PHYS_R;
    m.updateWorldMatrix(true, false);
    const verts = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { _v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); verts[i * 3] = _v.x; verts[i * 3 + 1] = _v.y; verts[i * 3 + 2] = _v.z; }
    const tri = idx ? idx.count / 3 : pos.count / 3, out = [];
    for (let t = 0; t < tri; t++) {
      const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      const cx = (verts[a * 3] + verts[b * 3] + verts[c * 3]) / 3 - px, cz = (verts[a * 3 + 2] + verts[b * 3 + 2] + verts[c * 3 + 2]) / 3 - pz;
      if (cx * cx + cz * cz < R2) out.push(a, b, c);
    }
    if (!out.length) return null;
    return this.physics.addStatic(verts, new Uint32Array(out));
  }

  // ---------- street lamps (warm pools on the tiles + the point-light pool for props) ----------
  buildLamps() {
    if (this.lampHint) { this.lampSpots = this.lampHint; return; }
    const sp = this.spawn, h = (this.place.heading || 0) * D;
    const fx = Math.sin(h), fz = -Math.cos(h), rx = -fz, rz = fx; // forward along the street, and across it
    this.lampSpots = [];
    for (let i = -14; i <= 14; i++) for (const side of [-1, 1]) {
      this.lampSpots.push(new THREE.Vector3(sp.x + fx * i * 24 + rx * side * 6.5 + fx * (side > 0 ? 12 : 0), 5.6, sp.z + fz * i * 24 + rz * side * 6.5 + fz * (side > 0 ? 12 : 0)));
    }
  }

  // ---------- interaction spots: home door, grocery, fuel station ----------
  loadSpots() {
    let all = {}; try { all = JSON.parse(ls.get(K_SPOTS) || '{}') || {}; } catch { /* */ }
    const saved = all[placeId(this.place)] || {};
    const sp = this.spawn, h = (this.place.heading || 0) * D, fx = Math.sin(h), fz = -Math.cos(h);
    // default door: where a ray from the spawn towards the address meets the facade
    // default door: the facade towards the address point (or, if we stand on it, the nearest facade left/right/ahead/behind)
    const ox = REAL_OX - sp.x, oz = -sp.z, ol = Math.hypot(ox, oz), eye = new THREE.Vector3(sp.x, sp.y + 1.4, sp.z);
    const dirs = (ol > 0.5 ? [[ox / ol, oz / ol, ol + 25]] : []).concat([[-fz, fx], [fz, -fx], [fx, fz], [-fx, -fz]].map(([a, b]) => [a, b, 25]));
    let door = { x: sp.x - fz * 3, z: sp.z + fx * 3 }, bestD = Infinity;
    for (const [a, b, far] of dirs) {
      const dist = this.rayDist(eye, new THREE.Vector3(a, 0, b), far, this.kind === 'osm' ? (m) => m.userData.building : null);
      if (dist < far && dist < bestD) { bestD = dist; const k = Math.max(0, dist - 0.7); door = { x: sp.x + a * k, z: sp.z + b * k }; if (far > 25) break; }
    }
    const def = { home: door, shop: this.shopHint?.(sp.x, sp.z) || { x: sp.x + fx * 30, z: sp.z + fz * 30 }, fuel: { x: sp.x - fx * 55, z: sp.z - fz * 55 } };
    for (const k of ['home', 'shop', 'fuel']) {
      const s = saved[k];
      this.spots[k] = s && isFinite(s.lat) ? this.toLocal(s.lat, s.lon) : def[k];
    }
  }
  saveSpot(k, x, z) {
    let all = {}; try { all = JSON.parse(ls.get(K_SPOTS) || '{}') || {}; } catch { /* */ }
    const id = placeId(this.place); all[id] ||= {};
    if (x === undefined) delete all[id][k]; else all[id][k] = this.toGeo(x, z);
    ls.set(K_SPOTS, JSON.stringify(all));
  }
  resetSpots() { for (const k of ['home', 'shop', 'fuel']) this.saveSpot(k); this.loadSpots(); for (const k in this.markers) this.placeMarker(k); }
  addMarker(k, text, color, action, interact) {
    const g = new THREE.Group(), s = label(text, color); s.position.y = 2.7; g.add(s);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.3, 1.6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.15; hit.userData.noPhys = true; hit.userData.action = action; g.add(hit); interact.push(hit);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
    this.markerGroup.add(g); this.markers[k] = { g, grounded: false };
    this.world?.noAO?.push(s, ring); // GTAO's normal pass would paint sprites black
    this.placeMarker(k);
  }
  placeMarker(k) {
    const mk = this.markers[k], s = this.spots[k]; if (!mk || !s) return;
    mk.g.position.set(s.x, this.spawn.y, s.z); mk.grounded = false;
  }
  moveSpot(k, x, z) { this.spots[k] = { x, z }; this.saveSpot(k, x, z); this.placeMarker(k); }

  // ---------- per frame ----------
  update(dt, player, camera, night) {
    if (this.paused) return;
    if (this.tiles) {
      this.tiles.setCamera(camera); // no-op when already set
      this.tiles.update();
    }
    this.nearT -= dt; this.physT -= dt; this.attrT -= dt;
    if (this.nearT <= 0) { this.nearT = 0.25; this.refreshNear(player.x, player.z); }
    this.buildBVHs(this.mobile ? 3 : 5);
    if (this.physT <= 0) { this.physT = 0.3; this.syncPhysics(player.x, player.z); }
    // lamp pools on the tiles: the 8 lamps nearest the player
    const L = U.uLamp.value;
    if (night > 0.02) {
      const nearL = this.lampSpots.map((p) => [p, (p.x - player.x) ** 2 + (p.z - player.z) ** 2]).sort((a, b) => a[1] - b[1]);
      for (let i = 0; i < 8; i++) { const p = nearL[i]?.[0]; if (p) L[i].set(p.x, player.y + 5.6, p.z, 0.5 * night); else L[i].w = 0; }
    } else for (const l of L) l.w = 0;
    // markers settle onto the street once the tiles under them are in
    for (const k in this.markers) {
      const mk = this.markers[k]; if (mk.grounded) continue;
      const p = mk.g.position; if (Math.hypot(p.x - player.x, p.z - player.z) > NEAR_R) continue;
      const y = this.groundNear(p.x, p.z, player.y); if (y !== null) { p.y = y; mk.grounded = true; }
    }
    if (this.attrT <= 0) { this.attrT = 1; this.attrText = this.kind === 'mock' ? 'נתוני בדיקה (לא Google)' : this.kind === 'osm' ? `© OpenStreetMap contributors${this.osmDate ? ` · ${this.osmDate}` : ''}` : this.tiles.getAttributions().filter((a) => a.type === 'string').map((a) => a.value).join(' ') || 'Google'; }
  }
  setTint(c, exposure) { U.uTileTint.value.copy(c); U.uTileExp.value = exposure; }
  resize() { if (this.tiles) this.tiles.setResolutionFromRenderer(this.camera, this.renderer); }
  dispose() {
    for (const [, rec] of this.cols) this.physics?.removeStatic(rec.col);
    this.cols.clear();
    this.tiles?.dispose(); this.root.removeFromParent(); this.markerGroup.removeFromParent();
  }
}
