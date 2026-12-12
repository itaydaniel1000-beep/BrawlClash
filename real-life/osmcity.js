// The real neighbourhood around the start address, built from OpenStreetMap data (© OpenStreetMap contributors, ODbL).
// data/osm-*.json holds building footprints (with levels / height), streets and gardens, already projected to metres
// around the data's origin (x = east, z = south). This file extrudes it into meshes that reuse the game's materials.
// realworld.js treats the result like streamed tiles (same BVH ground / wall / Rapier code), but it is lit normally.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd } from './textures.js';

export const OSM_DATA_URL = './data/osm-rehovot-eisenberg.json';
const CELL = 200;            // meshes are merged per 200 m cell and material (few draw calls, culling still works)
const FLOOR = 3.1;           // metres per storey

// metres per degree at the data's latitude (same formula as realworld.js)
function mPerDeg(lat) { const p = lat * Math.PI / 180; return { lat: 111132.92 - 559.82 * Math.cos(2 * p) + 1.175 * Math.cos(4 * p), lon: 111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p) }; }
export function osmOffset(data, place) { const m = mPerDeg(place.lat); return { x: (data.lon0 - place.lon) * m.lon, z: -(data.lat0 - place.lat) * m.lat }; }
export function osmCovers(data, place) { const o = osmOffset(data, place); return Math.hypot(o.x, o.z) < 150; }

const ROAD_W = { primary: 13, primary_link: 7, secondary: 11, secondary_link: 7, tertiary: 9, tertiary_link: 6, residential: 7, unclassified: 6, living_street: 5.5, service: 4, pedestrian: 6, footway: 2.2, path: 1.6, steps: 2.2, cycleway: 2, track: 3 };
const CAR = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'service']);
const ROAD_Y = { primary: 0.05, primary_link: 0.05, secondary: 0.048, tertiary: 0.046, tertiary_link: 0.046, residential: 0.042, unclassified: 0.042, living_street: 0.04, service: 0.036 };

function heightOf(b) {
  const [, levels, height, kind] = b;
  const h = parseFloat(height); if (h > 0) return h;
  const l = parseFloat(levels); if (l > 0) return l * FLOOR + 0.7;
  return { apartments: 4 * FLOOR + 0.7, detached: 2 * FLOOR + 0.5, house: 2 * FLOOR + 0.5, retail: 4.8, commercial: 9, office: 10, kindergarten: 4, school: 9, government: 10, construction: 5, garage: 3, shed: 2.6, synagogue: 8, yes: 7 }[kind] || 7;
}
function ringOf(r) { const pts = r.slice(); if (pts.length > 2 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts.pop(); return pts; }
function inPoly(x, z, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
function segDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1; let t = ((px - ax) * dx + (pz - az) * dz) / L; t = Math.max(0, Math.min(1, t)); return [Math.hypot(px - ax - dx * t, pz - az - dz * t), ax + dx * t, az + dz * t]; }

// split an ExtrudeGeometry (non-indexed, group 0 = caps, group 1 = walls) into two plain geometries
function splitGroups(g) {
  return g.groups.map(({ start, count }) => {
    const out = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; out.setAttribute(k, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize)); }
    return out;
  });
}

// facade: 4 bays x 4 storeys of windows with shutters and balcony slabs; a second canvas lights some of them at night
function facadeTextures() {
  const S = 512, bays = 4, fl = 4, R = rnd(4242);
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  const ev = document.createElement('canvas'); ev.width = ev.height = S; const e = ev.getContext('2d');
  g.fillStyle = '#efe9dc'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { const v = 225 + R() * 30 | 0; g.fillStyle = `rgba(${v},${v - 3},${v - 8},0.35)`; g.fillRect(R() * S, R() * S, 2, 2); }
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  const bw = S / bays, fh = S / fl;
  for (let y = 0; y < fl; y++) for (let x = 0; x < bays; x++) {
    const x0 = x * bw, y0 = y * fh, wide = (x + y) % 3 === 0;
    const ww = bw * (wide ? 0.66 : 0.42), wh = fh * 0.5, wx = x0 + (bw - ww) / 2, wy = y0 + fh * 0.2;
    g.fillStyle = '#c9c4b8'; g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);                 // frame
    g.fillStyle = '#2b3036'; g.fillRect(wx, wy, ww, wh);                                 // glass
    g.fillStyle = 'rgba(160,190,215,0.25)'; g.fillRect(wx, wy, ww * 0.45, wh);            // sky reflection
    if (R() < 0.45) { g.fillStyle = '#b9b2a4'; g.fillRect(wx, wy, ww, wh * (0.3 + R() * 0.6)); for (let k = wy; k < wy + wh * 0.9; k += 5) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(wx, k, ww, 1); } } // shutter
    if (wide) { // balcony: slab, a recessed shadow behind the railing, and the railing bars
      g.fillStyle = 'rgba(60,50,40,0.28)'; g.fillRect(x0 + 4, wy + wh * 0.55, bw - 8, fh * 0.97 - (wy - y0) - wh * 0.55);
      g.fillStyle = '#ddd6c8'; g.fillRect(x0 + 2, y0 + fh * 0.93, bw - 4, fh * 0.07);
      g.fillStyle = '#e8e4dc'; g.fillRect(x0 + 4, wy + wh * 0.62, bw - 8, 4);
      for (let k = x0 + 8; k < x0 + bw - 6; k += 9) g.fillRect(k, wy + wh * 0.62, 2, fh * 0.93 - (wy - y0) - wh * 0.62);
    }
    if (R() < 0.38) { e.fillStyle = ['#ffcf96', '#fff1d8', '#cfe0ff', '#ffb878'][R() * 4 | 0]; e.fillRect(wx, wy, ww, wh); }
  }
  const mk = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1 / (3.2 * bays), 1 / (FLOOR * fl)); return t; };
  return { map: mk(cv), emissiveMap: mk(ev) };
}

export function buildOsmCity(data, world, offset = { x: 0, z: 0 }) {
  const M = world.M, R = rnd(31337);
  const group = new THREE.Group(); group.name = 'osm-city';
  const scenes = [];                  // groups whose meshes take part in collisions (like tile scenes)
  const cells = new Map();
  const cellOf = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  const push = (key, x, z, geo) => { const k = `${key}|${cellOf(x, z)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(geo); };

  // ---------- materials ----------
  const fac = facadeTextures();
  const wallCols = [0xf1e9da, 0xe6d8bd, 0xd8d0c0, 0xeee2cb, 0xdcd3c2]; // cream / Jerusalem-stone / light grey, like the street
  const walls = wallCols.map((c) => new THREE.MeshStandardMaterial({ map: fac.map, color: c, roughness: 0.9, emissive: 0xffffff, emissiveMap: fac.emissiveMap, emissiveIntensity: 0, normalMap: world.T.plaster.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) }));
  for (const m of walls) world.nightMats.push({ mat: m, base: 0.9 });
  const roof = new THREE.MeshStandardMaterial({ color: 0xd6d1c7, roughness: 0.95, normalMap: world.T.plaster.normalMap, normalScale: new THREE.Vector2(0.4, 0.4) }); // roofs and the slab over the pilotis: pale concrete
  const pav = M.sidewalk.clone(); pav.color.set(0xcf8f78);                  // the red-brown interlocking pavers of Rehovot's pavements
  const kerb = M.stone.clone(); kerb.color.set(0xd2cdc4);
  const pil = new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.9, normalMap: world.T.plaster.normalMap, normalScale: new THREE.Vector2(0.4, 0.4) }); // pilotis columns + lobby
  const mats = { roof, ...Object.fromEntries(walls.map((m, i) => [`wall${i}`, m])), pil, asphalt: M.asphalt, walk: pav, pav, kerb, hedge: M.hedge, lawn: M.lawn, line: new THREE.MeshStandardMaterial({ color: 0xe9e8e2, roughness: 0.6 }) };

  // ---------- buildings ----------
  const footprints = [];
  for (const b of data.b) {
    const pts = ringOf(b[0]); if (pts.length < 3 || b[3] === 'roof') continue;
    const h = heightOf(b);
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    // apartment blocks of 4+ storeys stand on pilotis (an open ground floor with columns and a small lobby), as on the street
    const pilotis = b[3] === 'apartments' && h >= 4 * FLOOR && pts.length <= 24 ? 2.9 : 0;
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    let geo; try { geo = new THREE.ExtrudeGeometry(shape, { depth: h - pilotis, bevelEnabled: false }); } catch { continue; }
    geo.rotateX(-Math.PI / 2); geo.translate(0, pilotis, 0); // (x, -z, depth) -> (x, depth, z)
    const [caps, sides] = splitGroups(geo); geo.dispose();
    push('roof', cx, cz, caps); push(`wall${Math.floor(R() * walls.length)}`, cx, cz, sides);
    if (pilotis) {
      for (let i = 0; i < pts.length; i++) { // a column inside each corner, and along long walls
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 6));
        for (let k = 0; k < n; k++) {
          const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, l = Math.hypot(cx - x, cz - z) || 1;
          const c = new THREE.BoxGeometry(0.4, pilotis, 0.4); c.translate(x + (cx - x) / l * 0.45, pilotis / 2, z + (cz - z) / l * 0.45); push('pil', cx, cz, c.toNonIndexed());
        }
      }
      const core = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(cx + (x - cx) * 0.32, -(cz + (z - cz) * 0.32)))); // stair / lobby core
      try { const cg = new THREE.ExtrudeGeometry(core, { depth: pilotis, bevelEnabled: false }); cg.rotateX(-Math.PI / 2); const [, cs] = splitGroups(cg); cg.dispose(); push('pil', cx, cz, cs); } catch { /* odd shape */ }
    }
    footprints.push({ pts, cx, cz, h, retail: b[3] === 'retail' || !!b[6] || b[3] === 'commercial', name: b[4] || b[6] || '' });
  }
  const inBuilding = (x, z) => footprints.some((f) => Math.abs(f.cx - x) < 60 && Math.abs(f.cz - z) < 60 && inPoly(x, z, f.pts));

  // ---------- streets ----------
  const carSegs = [];
  const ribbon = (pts, w, y, key, uvAlong = true) => {
    const pos = [], uv = [], idx = []; let dist = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      if (i > 0) dist += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      const nx = -dz, nz = dx;
      pos.push(p[0] + nx * w / 2, y, p[1] + nz * w / 2, p[0] - nx * w / 2, y, p[1] - nz * w / 2);
      uv.push(0, uvAlong ? dist : 0, w, uvAlong ? dist : 0);
      if (i > 0) { const k = (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } // counter-clockwise seen from above
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals();
    const mid = pts[pts.length >> 1]; push(key, mid[0], mid[1], g.toNonIndexed());
  };
  const disc = (x, z, r, y, key) => { const g = new THREE.CircleGeometry(r, 14); g.rotateX(-Math.PI / 2); g.translate(x, y, z); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (u.getX(i) - 0.5) * r * 2, (u.getY(i) - 0.5) * r * 2); push(key, x, z, g.toNonIndexed()); };
  // real widths: the width tag, else lanes, plus a parking lane on residential streets (as on Eisenberg)
  const widthOf = (kind, width, lanes) => {
    const park = kind === 'residential' || kind === 'living_street' ? 2.2 : 0;
    if (parseFloat(width) > 0) return parseFloat(width) + park;
    if (parseFloat(lanes) > 0) return parseFloat(lanes) * 3.1 + (park || 0.6);
    return ROAD_W[kind] || 3;
  };
  const cars = [];
  data.h.forEach(([pts, kind, , width, lanes], wi) => {
    if (pts.length < 2) return;
    const w = widthOf(kind, width, lanes);
    if (CAR.has(kind)) {
      cars.push({ pts, kind, w, wi });
      for (let i = 1; i < pts.length; i++) carSegs.push([pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], w, kind, wi]);
    } else ribbon(pts, w, kind === 'pedestrian' ? 0.13 : 0.135, 'pav');
  });
  // is (x, z) on the asphalt of a street other than way `wi` (pad metres of margin)?
  const onOtherRoad = (x, z, wi, pad) => carSegs.some(([ax, az, bx, bz, w, , id]) => id !== wi && Math.abs(ax - x) + Math.abs(az - z) < 200 && segDist(x, z, ax, az, bx, bz)[0] < w / 2 + pad);
  // a straight piece of something along a street edge, built only where it doesn't cross another street
  const along = (ax, az, bx, bz, off, step, fn) => {
    const L = Math.hypot(bx - ax, bz - az); if (L < 0.5) return;
    const dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx;
    for (let s0 = 0; s0 < L; s0 += step) {
      const s1 = Math.min(L, s0 + step), sm = (s0 + s1) / 2;
      fn(ax + dx * s0 + nx * off, az + dz * s0 + nz * off, ax + dx * s1 + nx * off, az + dz * s1 + nz * off, ax + dx * sm + nx * off, az + dz * sm + nz * off);
    }
  };
  const inB = (x, z) => footprints.some((f) => Math.abs(f.cx - x) < 60 && Math.abs(f.cz - z) < 60 && inPoly(x, z, f.pts));
  for (const { pts, kind, w, wi } of cars) {
    const y = ROAD_Y[kind] || 0.04;
    ribbon(pts, w, y, 'asphalt');
    for (const p of pts) disc(p[0], p[1], w / 2, y - 0.002, 'asphalt');
    // pavements (raised 13 cm, red pavers) with a concrete kerb, and a hedge / garden wall behind them
    const walkW = kind.startsWith('primary') || kind.startsWith('secondary') ? 4 : kind === 'service' ? 0 : 3;
    if (walkW) for (let i = 1; i < pts.length; i++) for (const side of [-1, 1]) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
      along(ax, az, bx, bz, side * (w / 2 + walkW / 2), 2, (x0, z0, x1, z1, mx, mz) => {
        if (onOtherRoad(mx, mz, wi, 0.4)) return;
        ribbon([[x0, z0], [x1, z1]], walkW + 0.05, 0.13, 'pav');
      });
      along(ax, az, bx, bz, side * (w / 2 + 0.1), 2, (x0, z0, x1, z1, mx, mz) => {
        if (onOtherRoad(mx, mz, wi, 0.2)) return;
        ribbon([[x0, z0], [x1, z1]], 0.22, 0.145, 'kerb');
      });
      if (kind !== 'primary' && kind !== 'primary_link') along(ax, az, bx, bz, side * (w / 2 + walkW + 0.4), 2.2, (x0, z0, x1, z1, mx, mz) => {
        if (R() < 0.12 || onOtherRoad(mx, mz, wi, 1.2) || inB(mx, mz)) return; // gaps = gates and paths
        const L = Math.hypot(x1 - x0, z1 - z0), hgt = 0.85 + R() * 0.3;
        const hb = new THREE.BoxGeometry(L, hgt, 0.65); hb.rotateY(-Math.atan2(z1 - z0, x1 - x0)); hb.translate(mx, hgt / 2, mz);
        const u = hb.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * L, u.getY(k) * hgt);
        push('hedge', mx, mz, hb.toNonIndexed());
      });
    }
    // centre line: dashed on local streets, solid on the main roads (not on one-lane streets)
    if (w >= 6.5 && kind !== 'residential' || w >= 8.5) {
      const solid = kind.startsWith('primary') || kind.startsWith('secondary');
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az);
        const step = solid ? L : 4.5, dash = solid ? L : 2;
        for (let s = 1; s + dash < L - 1; s += step) ribbon([[ax + (bx - ax) * s / L, az + (bz - az) * s / L], [ax + (bx - ax) * (s + dash) / L, az + (bz - az) * (s + dash) / L]], 0.13, y + 0.006, 'line', false);
      }
    }
  }
  // gardens / parks / parking
  for (const [pts0, kind] of data.g) {
    const pts = ringOf(pts0); if (pts.length < 3) continue;
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))));
    g.rotateX(-Math.PI / 2); g.translate(0, kind === 'parking' ? 0.03 : 0.02, 0);
    const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i), p.getZ(i));
    const cx = pts[0][0], cz = pts[0][1]; push(kind === 'parking' ? 'asphalt' : 'lawn', cx, cz, g.toNonIndexed());
  }

  // ---------- ground: gardens / yards everywhere off the street, subdivided so Rapier can crop it around the player ----------
  const ground = new THREE.PlaneGeometry(1400, 1400, 140, 140); ground.rotateX(-Math.PI / 2);
  { const u = ground.attributes.uv, p = ground.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); }
  const yard = M.lawn.clone(); yard.color.set(0x9fb978); const gm = new THREE.Mesh(ground, yard); gm.receiveShadow = true; gm.name = 'osm-ground';
  const gs = new THREE.Group(); gs.add(gm); group.add(gs); scenes.push(gs);

  // ---------- merge per cell ----------
  for (const [k, list] of cells) {
    const key = k.split('|')[0];
    const geo = mergeGeometries(list, false); list.forEach((g) => g.dispose()); if (!geo) continue;
    const mesh = new THREE.Mesh(geo, mats[key]);
    const solid = key === 'roof' || key.startsWith('wall') || key === 'pil';
    mesh.castShadow = solid || key === 'hedge'; mesh.receiveShadow = true;
    if (key === 'hedge') world.noAO?.push(mesh);
    mesh.userData.building = solid; // the door finder looks at buildings only (not trees / cars)
    const s = new THREE.Group(); s.add(mesh); group.add(s);
    if (solid || key === 'pav') scenes.push(s); // walls collide, pavements carry you 13 cm up; roads / lawns / hedges stay out
  }

  // ---------- street trees + lamps along the car streets ----------
  const nearRoad = (x, z, pad) => carSegs.some(([ax, az, bx, bz, w]) => Math.abs(ax - x) + Math.abs(az - z) < 160 && segDist(x, z, ax, az, bx, bz)[0] < w / 2 + pad);
  const trees = [], lamps = [], parked = [];
  const onOtherRoadSeg = (x, z, ax, az, pad) => carSegs.some(([sx, sz, ex, ez, w]) => !(sx === ax && sz === az) && Math.abs(sx - x) + Math.abs(sz - z) < 120 && segDist(x, z, sx, sz, ex, ez)[0] < w / 2 + pad);
  for (const [ax, az, bx, bz, w, kind] of carSegs) {
    if (kind === 'service') continue;
    const L = Math.hypot(bx - ax, bz - az); if (L < 6) continue;
    const dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx;
    for (const side of [-1, 1]) {
      for (let s = 3 + R() * 4; s < L - 2; s += 7 + R() * 4) { // big ficus trees over the pavements
        const off = w / 2 + 1.9 + R() * 0.5, x = ax + dx * s + nx * off * side, z = az + dz * s + nz * off * side;
        if (Math.hypot(x, z) > 420 || inBuilding(x, z) || nearRoad(x, z, 0.8)) continue;
        if (trees.some(([tx, tz]) => Math.abs(tx - x) < 4.5 && Math.abs(tz - z) < 4.5)) continue;
        trees.push([x, z, 1.15 + R() * 0.5]);
      }
      // parked cars in the parking lane of residential streets
      if (kind === 'residential' && side === 1 && w >= 5.5) for (let s = 6 + R() * 4; s < L - 6; s += 5.4 + R() * 1.5) {
        if (R() < 0.3) continue;
        const off = w / 2 - 1.15, x = ax + dx * s + nx * off * side, z = az + dz * s + nz * off * side;
        if (Math.hypot(x, z) > 160 || onOtherRoadSeg(x, z, ax, az, 3)) continue;
        parked.push([x, z, -Math.atan2(dz, dx)]);
      }
      for (let s = 8; s < L - 4; s += 28) {
        if (side > 0 && s < 20) continue;
        const off = w / 2 + 0.7, x = ax + dx * (s + (side > 0 ? 14 : 0)) + nx * off * side, z = az + dz * (s + (side > 0 ? 14 : 0)) + nz * off * side;
        if (Math.hypot(x, z) > 420 || inBuilding(x, z) || nearRoad(x, z, 0.3)) continue;
        if (lamps.some(([lx, , lz]) => Math.abs(lx - x) < 9 && Math.abs(lz - z) < 9)) continue;
        lamps.push([x, 0, z, Math.atan2(-nx * side, -nz * side)]);
      }
    }
  }
  for (const t of data.t) if (!inBuilding(t[0], t[1])) trees.push([t[0], t[1], 1]);
  if (world.treeGeo && trees.length) {
    const n = Math.min(trees.length, 900), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    const tIM = new THREE.InstancedMesh(world.treeGeo.trunkGeo, M.bark, n), lIM = new THREE.InstancedMesh(world.treeGeo.leafGeo, M.leaves, n);
    const trunks = [];
    for (let i = 0; i < n; i++) {
      const [x, z, s] = trees[i];
      m4.compose(new THREE.Vector3(x, 0, z), q.setFromEuler(new THREE.Euler(0, R() * 6.28, 0)), new THREE.Vector3(s, s * (0.9 + R() * 0.2), s));
      tIM.setMatrixAt(i, m4); lIM.setMatrixAt(i, m4); lIM.setColorAt(i, col.setHSL(0.24 + R() * 0.05, 0.45 + R() * 0.2, 0.46 + R() * 0.14));
      const b = new THREE.BoxGeometry(0.45, 2.6, 0.45); b.translate(x, 1.3, z); trunks.push(b);
    }
    for (const im of [tIM, lIM]) { im.castShadow = im === lIM; im.receiveShadow = true; group.add(im); }
    world.noAO?.push(lIM);
    const low = world.treeLow || (world.treeLow = lowTree(world.treeGeo));
    lodInstances(world, group, [tIM, lIM], trees.slice(0, n), 350, [low.trunk, low.leaf], 110);
    const tc = new THREE.Mesh(mergeGeometries(trunks.map((g) => g.toNonIndexed()), false), new THREE.MeshBasicMaterial({ visible: false })); // trunks are solid
    const ts = new THREE.Group(); ts.add(tc); group.add(ts); scenes.push(ts);
  }
  // palms in the front gardens, a few per block
  if (world.palmGeo) {
    const palms = [];
    for (const f of footprints) {
      if (R() > 0.35 || Math.hypot(f.cx, f.cz) > 380) continue;
      const [vx, vz] = f.pts[Math.floor(R() * f.pts.length)], l = Math.hypot(vx - f.cx, vz - f.cz) || 1, d = 2.5 + R() * 2.5;
      const x = vx + (vx - f.cx) / l * d, z = vz + (vz - f.cz) / l * d;
      if (inBuilding(x, z) || nearRoad(x, z, 3.5)) continue;
      palms.push([x, z, 0.9 + R() * 0.6]);
    }
    if (palms.length) {
      const pIM = new THREE.InstancedMesh(world.palmGeo.ptG, M.palm, palms.length), fIM = new THREE.InstancedMesh(world.palmGeo.frG, M.frond, palms.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      palms.forEach(([x, z, s], i) => { m4.compose(new THREE.Vector3(x, 0, z), q.setFromEuler(new THREE.Euler(0, R() * 6.28, 0)), new THREE.Vector3(s, s * (0.8 + R() * 0.5), s)); pIM.setMatrixAt(i, m4); fIM.setMatrixAt(i, m4); });
      for (const im of [pIM, fIM]) { im.castShadow = true; im.receiveShadow = true; group.add(im); }
      world.noAO?.push(fIM);
      lodInstances(world, group, [pIM, fIM], palms, 300);
    }
  }
  // parked cars (the game's own car models), closest to the start first; solid through an invisible box each
  const carBoxes = [];
  parked.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  const carR = rnd(77);
  for (const [x, z, ry] of parked.slice(0, 34)) {
    const c = world.makeCar(world.carColor(carR), true, world.carType(carR));
    c.removeFromParent(); c.position.set(x, 0, z); c.rotation.y = ry; group.add(c);
    const b = new THREE.BoxGeometry(4.4, 1.4, 1.85); b.rotateY(ry); b.translate(x, 0.7, z); carBoxes.push(b.toNonIndexed());
  }
  if (carBoxes.length) { const cb = new THREE.Mesh(mergeGeometries(carBoxes, false), new THREE.MeshBasicMaterial({ visible: false })); const cs = new THREE.Group(); cs.add(cb); group.add(cs); scenes.push(cs); }
  const lampSpots = [];
  if (lamps.length) {
    const poles = [], heads = [];
    for (const [x, , z, ry] of lamps) {
      const p = new THREE.CylinderGeometry(0.06, 0.09, 6, 8); p.translate(0, 3, 0);
      const arm = new THREE.BoxGeometry(0.08, 0.08, 1.3); arm.translate(0, 5.95, 0.6);
      const head = new THREE.BoxGeometry(0.3, 0.12, 0.55); head.translate(0, 5.86, 1.2);
      for (const g of [p, arm, head]) { g.rotateY(ry); g.translate(x, 0, z); }
      poles.push(p.toNonIndexed(), arm.toNonIndexed()); heads.push(head.toNonIndexed());
      lampSpots.push(new THREE.Vector3(x + Math.sin(ry) * 1.2, 5.6, z + Math.cos(ry) * 1.2));
    }
    const pm = new THREE.Mesh(mergeGeometries(poles, false), M.darkMetal), hm = new THREE.Mesh(mergeGeometries(heads, false), M.lampHead);
    pm.castShadow = true; group.add(pm, hm);
  }

  // where the grocery marker goes by default: the facade of the nearest shop / retail building
  const shopNear = (x, z) => {
    let best = null;
    for (const f of footprints) { if (!f.retail) continue; const d = Math.hypot(f.cx - x, f.cz - z); if (!best || d < best.d) best = { f, d }; }
    if (!best || best.d > 250) return null;
    let bp = null; const pts = best.f.pts;
    for (let i = 0; i < pts.length; i++) { const [a, b] = [pts[i], pts[(i + 1) % pts.length]]; const [d, px, pz] = segDist(x, z, a[0], a[1], b[0], b[1]); if (!bp || d < bp[0]) bp = [d, px, pz]; }
    const ox = x - bp[1], oz = z - bp[2], l = Math.hypot(ox, oz) || 1;
    return { x: bp[1] + ox / l * 0.9, z: bp[2] + oz / l * 0.9, name: best.f.name };
  };

  // start spot: on the pavement of the car street nearest to (x, z), facing along it (the direction closest to `heading`)
  const streetSpot = (x, z, heading) => {
    let best = null;
    for (const [ax, az, bx, bz, w, kind] of carSegs) { if (kind === 'service') continue; const [d, px, pz] = segDist(x, z, ax, az, bx, bz); if (!best || d < best.d) best = { d, px, pz, w, dx: bx - ax, dz: bz - az }; }
    if (!best) return null;
    const ox = x - best.px, oz = z - best.pz, l = Math.hypot(ox, oz) || 1;
    const dl = Math.hypot(best.dx, best.dz) || 1, ux = best.dx / dl, uz = best.dz / dl;
    let sx = best.px + ox / l * (best.w / 2 + 1.3), sz = best.pz + oz / l * (best.w / 2 + 1.3);
    if (inBuilding(sx, sz)) { sx = best.px + ox / l * (best.w / 2 - 0.6); sz = best.pz + oz / l * (best.w / 2 - 0.6); }
    // slide along the pavement until clear of tree trunks, lamp posts and parked cars
    const clear = (x, z) => !trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 1.3) && !lamps.some(([lx, , lz]) => Math.hypot(lx - x, lz - z) < 1) && !parked.some(([px, pz]) => Math.hypot(px - x, pz - z) < 3);
    for (const k of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6]) if (clear(sx + ux * k, sz + uz * k)) { sx += ux * k; sz += uz * k; break; }
    let h = Math.atan2(best.dx, -best.dz) * 180 / Math.PI; // compass heading of the segment (x east, -z north)
    const diff = ((h - heading) % 360 + 540) % 360 - 180; if (Math.abs(diff) > 90) h += 180;
    return { x: sx, z: sz, heading: (h + 360) % 360 };
  };

  group.position.set(offset.x, 0, offset.z);
  return { group, scenes, lampSpots, streetSpot: (x, z, h) => { const s = streetSpot(x - offset.x, z - offset.z, h); return s && { ...s, x: s.x + offset.x, z: s.z + offset.z }; }, shopNear: (x, z) => { const s = shopNear(x - offset.x, z - offset.z); return s && { ...s, x: s.x + offset.x, z: s.z + offset.z }; }, stats: { buildings: footprints.length, trees: trees.length, lamps: lamps.length, parked: Math.min(parked.length, 34), cells: cells.size } };
}

// FPS: instanced trees/palms beyond `range` metres (deep in the fog) are left out of the draw; refreshed twice a second.
// With `lowGeos`, trees farther than `nearR` use a cheap version (fewer leaf cards, the main trunk only, no shadow).
function lodInstances(world, group, ims, spots, range, lowGeos = null, nearR = 0) {
  if (!world.updaters) return;
  const all = ims.map((im) => ({ m: im.instanceMatrix.array.slice(), c: im.instanceColor ? im.instanceColor.array.slice() : null }));
  for (const im of ims) { im.computeBoundingSphere(); im.computeBoundingBox?.(); im.userData.lod = true; }   // keep the full-size bounds for culling
  const lows = lowGeos ? ims.map((im, k) => {
    const l = new THREE.InstancedMesh(lowGeos[k], im.material, spots.length);
    l.instanceMatrix.array.set(all[k].m); if (all[k].c) { l.instanceColor = new THREE.InstancedBufferAttribute(all[k].c.slice(), 3); }
    l.computeBoundingSphere(); l.userData.lod = true; l.castShadow = false; l.receiveShadow = true; l.count = 0; group.add(l);
    if (world.noAO?.includes(im)) world.noAO.push(l);
    return l;
  }) : null;
  const v = new THREE.Vector3(); let tm = 0, lx = Infinity, lz = Infinity;
  world.updaters.push((dt) => {
    if ((tm -= dt) > 0 || !group.visible) return; tm = 0.5;
    const c = world.grassUniforms?.uCenter.value; if (!c) return;
    group.updateMatrixWorld(); v.copy(c); group.worldToLocal(v);
    if (Math.hypot(v.x - lx, v.z - lz) < 15) return; lx = v.x; lz = v.z;
    let j = 0, jl = 0; const r2 = range * range, n2 = nearR * nearR;
    const put = (set, i, at) => set.forEach((im, k) => { im.instanceMatrix.array.set(all[k].m.subarray(i * 16, i * 16 + 16), at * 16); if (all[k].c) im.instanceColor.array.set(all[k].c.subarray(i * 3, i * 3 + 3), at * 3); });
    for (let i = 0; i < spots.length; i++) {
      const dx = spots[i][0] - v.x, dz = spots[i][1] - v.z, d2 = dx * dx + dz * dz; if (d2 > r2) continue;
      if (lows && d2 > n2) put(lows, i, jl++); else put(ims, i, j++);
    }
    for (const im of ims) { im.count = j; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    if (lows) for (const im of lows) { im.count = jl; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  });
}

// a far-away tree: the main trunk only and every second leaf card (sharing the full tree's vertex buffers)
function lowTree({ trunkGeo, leafGeo }) {
  const sub = (g, keep) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); const idx = g.index ? g.index.array : null, nt = (idx ? idx.length : g.attributes.position.count) / 3, out = [];
    for (let t = 0; t < nt; t++) if (keep(t)) out.push(...(idx ? [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]] : [t * 3, t * 3 + 1, t * 3 + 2])); o.setIndex(out); o.computeBoundingSphere(); return o; };
  return { trunk: sub(trunkGeo, (t) => t < 24), leaf: sub(leafGeo, (t) => Math.floor(t / 2) % 2 === 0) };
}
