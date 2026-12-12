// The neighbourhood: streets, stone apartment blocks, the player's flat, a grocery,
// a park, trees, grass, cars and people. All geometry is built in code.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rnd, fbm } from './textures.js';

export const G = 0.15;                // kerb / block level
const ROADS = [-200, -120, -40, 40, 120, 200];
const CENTERS = [-160, -80, 0, 80, 160];
const BLOCK_HALF = 36.5;              // slab half size incl. sidewalk
const INNER_HALF = 33;                // inside the sidewalk
export const HOME = { x: 0, z: -14 }; // centre of the home building
export const GAS = { x: 74, z: -25 };              // fuel station, north part of the grocery block
export const MYCAR = { x: -7.5, z: 37.55, ry: 0 }; // the player's parking spot on the street south of home

// ---------- geometry helpers ----------
export function boxM(w, h, d) { // box with UVs in metres
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
  }
  return g;
}
function planeM(w, d) {
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
  return g;
}
function cylM(rt, rb, h, seg = 16) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  const uv = g.attributes.uv, c = Math.PI * (rt + rb);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * c, uv.getY(i) * h);
  return g;
}
const CAR_TYPES = {
  sedan: { L: 2.3, W: 0.88, roof: 1.46, wf0: 1.08, wf1: 0.2, wb0: -0.82, wb1: -1.62, hood: 0.66, beltR: 0.94, bot: 0.27, wx: 1.38, wr: 0.34, sideF: 0.94, sideB: -1.5, pillar: -0.3 },
  hatch: { L: 2.0, W: 0.84, roof: 1.5, wf0: 0.98, wf1: 0.12, wb0: -1.45, wb1: -1.97, hood: 0.66, beltR: 0.94, bot: 0.27, wx: 1.27, wr: 0.325, sideF: 0.8, sideB: -1.66, pillar: -0.42 },
  suv: { L: 2.33, W: 0.93, roof: 1.76, wf0: 1.28, wf1: 0.45, wb0: -2.02, wb1: -2.36, hood: 0.88, beltR: 1.12, bot: 0.42, wx: 1.47, wr: 0.39, sideF: 1.06, sideB: -2.02, pillar: -0.44 },
};
const NAMES_M = ['יוסי', 'אבי', 'משה', 'דוד', 'רוני', 'עמית', 'איתי', 'אורי', 'שלומי', 'יעקב', 'נועם', 'אלון', 'גיל', 'מאיר', 'רפי', 'אריאל', 'עידו', 'חיים', 'דני', 'שמעון'];
const NAMES_F = ['מירב', 'רחל', 'שירה', 'נועה', 'מיכל', 'אורית', 'יעל', 'תמר', 'ליאת', 'אסתר', 'דנה', 'הילה', 'רותי', 'סיגל', 'מאיה', 'גלית', 'אפרת', 'חן', 'ענבל', 'שושנה'];
const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => {
  if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
  g.translate(x, y, z); return g;
};
function strip(g, keep = ['position', 'normal', 'uv']) { // keep only shared attributes so geometries merge
  for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
  return g.index ? g.toNonIndexed() : g;
}
// vertex colours survive the merge when every part has them
const merge = (list) => { const keep = ['position', 'normal', 'uv']; if (list.every((g) => g.attributes.color)) keep.push('color'); return mergeGeometries(list.map((g) => strip(g, keep)), false); };

function textTexture(lines, { w = 1024, h = 256, bg = '#ffffff', fg = '#111', font = 'bold 120px Arial', border = null } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = border; g.lineWidth = h * 0.08; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.12 > 0 ? h - h * 0.12 : h); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  const arr = Array.isArray(lines) ? lines : [lines];
  arr.forEach((l, i) => {
    g.font = l.font || font;
    g.fillText(l.text || l, w / 2, h * (i + 0.5) / arr.length);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- World ----------
export class World {
  constructor(scene, T, Q) {
    this.scene = scene; this.T = T; this.Q = Q;
    this.colliders = [];      // {x0,z0,x1,z1,on}
    this.propDefs = [];       // loose objects for physics.js {obj, name, mass, shape, mat, use, breakable}
    this.CENTERS = CENTERS; this.BLOCK_HALF = BLOCK_HALF; this.G = G;
    this.interact = [];       // meshes with userData.action
    this.updaters = [];       // fn(dt, t)
    this.interiorMats = [];
    this.nightMats = [];      // {mat, base} emissive that turns on at night
    this.lampSpots = [];      // street light head positions
    this.indoorLights = [];
    this.windAnim = [];       // shaders with uTime
    this.cars = []; this.people = []; this.noAO = [];
    this.R = rnd(1234);
    this.makeMaterials();
    this.inst = {};           // instanced decoration buckets
    this.buildGround();
    this.buildCity();
    this.buildHome();
    { // ad-hoc interior prop materials get the dim interior reflections too
      const shared = new Set(Object.values(this.M));
      this.homeGroup.traverse((o) => { const m = o.material; if (m && m.isMeshStandardMaterial && !shared.has(m) && m.envMapIntensity === 1) m.envMapIntensity = 0.3; });
    }
    this.buildGrocery();
    this.buildGasStation();
    this.buildLitter();
    this.buildPark();
    this.makeTrees();
    this.streetProps();
    this.flushInstances();
    if (this._pipes) this.mesh(merge(this._pipes), new THREE.MeshStandardMaterial({ color: 0x8d9094, roughness: 0.55 }));
    this.buildTraffic();
    this.buildPeople();
  }

  // a repeating canvas texture; `metres` is how much surface one tile covers (geometry UVs are in metres)
  canvasTex(S, draw, metres = 1) {
    const cv = document.createElement('canvas'); cv.width = cv.height = S; draw(cv.getContext('2d'), S);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(1 / metres, 1 / metres);
    return t;
  }
  // ---------- materials ----------
  makeMaterials() {
    const T = this.T;
    const setRep = (set, r) => { for (const k of ['map', 'normalMap', 'roughnessMap']) set[k].repeat.set(r, r); };
    // photo sets are scaled to their real-world size; procedural ones keep their old tiling
    setRep(T.asphalt, T.asphalt.photo ? 1 / 4.5 : 1 / 7); setRep(T.sidewalk, T.sidewalk.photo ? 1 / 1.8 : 1 / 1.6);
    setRep(T.stone, T.stone.photo ? 1 / 2.6 : 1 / 2.4); setRep(T.plaster, T.plaster.photo ? 1 / 1.4 : 1 / 4);
    if (T.lawn) setRep(T.lawn, 1 / 2.2);
    setRep(T.ground, 1 / 5); setRep(T.tiles, 1 / 1.2); setRep(T.wood, 1 / 1.2); setRep(T.paint, 1 / 2);
    setRep(T.bark, 1 / 1); setRep(T.palm, 1 / 3); setRep(T.fabric, 1 / 0.6);
    const pbr = (set, o = {}) => new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap, roughness: 1, ...o });
    const M = this.M = {};
    M.asphalt = pbr(T.asphalt, { normalScale: new THREE.Vector2(0.8, 0.8) });
    M.sidewalk = pbr(T.sidewalk);
    M.stone = pbr(T.stone);
    M.stoneWarm = pbr(T.stone, { color: 0xf2e2c8 });
    M.plaster = pbr(T.plaster);
    M.plasterCream = pbr(T.plaster, { color: 0xf3e6cf });
    M.plasterGrey = pbr(T.plaster, { color: 0xd8d6d0 });
    M.plinth = pbr(T.stone, { color: 0x9c9384 });
    for (const m of [M.stone, M.stoneWarm, M.plaster, M.plasterCream, M.plasterGrey, M.plinth]) this.addWeathering(m);
    M.hedge = pbr(T.hedge, { color: 0xc8d8b0, normalScale: new THREE.Vector2(1.5, 1.5) });
    M.ground = pbr(T.ground);
    M.lawn = T.lawn ? pbr(T.lawn, { color: 0x92d47a }) : pbr(T.ground, { color: 0x6f8a3e });
    M.tiles = pbr(T.tiles); this.interiorMats.push(M.tiles);
    M.wood = pbr(T.wood); this.interiorMats.push(M.wood);
    M.woodDark = pbr(T.wood, { color: 0x6a5446 }); this.interiorMats.push(M.woodDark);
    M.paint = pbr(T.paint); this.interiorMats.push(M.paint);
    M.paintWarm = pbr(T.paint, { color: 0xf1e8dc }); this.interiorMats.push(M.paintWarm);
    M.bark = pbr(T.bark);
    M.palm = pbr(T.palm);
    M.fabric = pbr(T.fabric, { color: 0x6f7378 }); this.interiorMats.push(M.fabric);
    M.fabricBed = pbr(T.fabric, { color: 0xe8e4dc }); this.interiorMats.push(M.fabricBed);
    M.fabricBlue = pbr(T.fabric, { color: 0x3f5670 }); this.interiorMats.push(M.fabricBlue);
    M.rug = pbr(T.fabric, { color: 0x9a8a78 }); this.interiorMats.push(M.rug);
    M.whiteGloss = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.25 }); this.interiorMats.push(M.whiteGloss);
    M.ceramic = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08 }); this.interiorMats.push(M.ceramic);
    M.steel = new THREE.MeshStandardMaterial({ color: 0xc8c8c8, metalness: 1, roughness: 0.3 });
    M.alu = new THREE.MeshStandardMaterial({ color: 0xbfc2c4, metalness: 0.9, roughness: 0.45 });
    M.darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, metalness: 0.7, roughness: 0.5 });
    M.black = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
    // quartz (Caesarstone-style) worktop: light grey with fine speckles and a soft polish
    M.counter = new THREE.MeshStandardMaterial({ map: this.canvasTex(512, (g, S) => {
      g.fillStyle = '#d9d7d2'; g.fillRect(0, 0, S, S); const R = rnd(71);
      for (let i = 0; i < 9000; i++) { const v = 120 + R() * 110 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 8},${0.25 + R() * 0.5})`; g.fillRect(R() * S, R() * S, 1 + R() * 2.5, 1 + R() * 2.5); }
    }, 0.9), roughness: 0.22, metalness: 0 }); this.interiorMats.push(M.counter);
    // backsplash: 10x10 white glazed tiles with grey grout, each tile a little different
    M.splash = new THREE.MeshStandardMaterial({ map: this.canvasTex(512, (g, S) => {
      g.fillStyle = '#b9b6ae'; g.fillRect(0, 0, S, S); const R = rnd(72), n = 8, t = S / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 236 + R() * 14 | 0; g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(x * t + 2, y * t + 2, t - 4, t - 4); }
    }, 0.8), roughness: 0.12 }); this.interiorMats.push(M.splash);
    M.cabinet = new THREE.MeshStandardMaterial({ color: 0xe9e6e0, roughness: 0.5 }); this.interiorMats.push(M.cabinet);
    M.glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, transmission: 0, transparent: true, opacity: 0.18, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false });
    M.winGlass = new THREE.MeshPhysicalMaterial({ color: 0x1a1d20, roughness: 0.5, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 });
    // lit windows differ at night: warm bulb, cool LED, a blue TV glow, a dim lamp
    const litCol = [[0xffc58a, 2.2], [0xe6eeff, 1.8], [0x8fb0ff, 0.9], [0xffa860, 1.1]];
    this.winMats = T.windows.map((tex, k) => [
      new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.7, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 }),
      new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.7, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, emissive: litCol[k][0], emissiveMap: tex, emissiveIntensity: 0 }),
    ]);
    this.winMats.forEach(([, lit], k) => this.nightMats.push({ mat: lit, base: litCol[k][1] }));
    M.winLit = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.06, metalness: 0.6, emissive: 0xffc98a, emissiveIntensity: 0 });
    this.nightMats.push({ mat: M.winLit, base: 0.9 });
    M.frame = new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.4, metalness: 0.3 });
    M.shutter = new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.6, metalness: 0.2 });
    M.rubber = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.85 });
    M.chrome = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.15 });
    M.alloy = new THREE.MeshStandardMaterial({ color: 0x8e9296, metalness: 0.85, roughness: 0.35 });
    M.alloyDark = new THREE.MeshStandardMaterial({ color: 0x55585c, metalness: 0.8, roughness: 0.4 });
    M.plastic = new THREE.MeshStandardMaterial({ color: 0x1a1b1c, roughness: 0.7 });
    M.headlight = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 0.2, roughness: 0.1 });
    this.nightMats.push({ mat: M.headlight, base: 6, day: 0.2 });
    M.taillight = new THREE.MeshStandardMaterial({ color: 0x8a0d0d, emissive: 0xff1a10, emissiveIntensity: 0.3, roughness: 0.2 });
    this.nightMats.push({ mat: M.taillight, base: 2.5, day: 0.3 });
    M.headOff = new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.05, metalness: 0.5 });
    M.tailOff = new THREE.MeshStandardMaterial({ color: 0x6a0c0c, roughness: 0.15 });
    // Israeli number plates: yellow, black digits, blue IL band; a few different numbers
    M.plates = [0, 1, 2, 3, 4, 5].map((k) => {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 56; const g = cv.getContext('2d'), PR = rnd(900 + k);
      g.fillStyle = '#f2c400'; g.fillRect(0, 0, 256, 56); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 52);
      g.fillStyle = '#1d4fa8'; g.fillRect(4, 4, 34, 48); g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.fillText('IL', 12, 46);
      const d = () => Math.floor(PR() * 10); g.fillStyle = '#111'; g.font = 'bold 38px Arial, sans-serif'; g.textBaseline = 'middle';
      g.fillText(`${d()}${d()}-${d()}${d()}${d()}-${d()}${d()}`, 48, 30);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 });
    });
    M.plate = M.plates[0];
    M.carGlass = new THREE.MeshStandardMaterial({ color: 0x0e1216, roughness: 0.03, metalness: 0.9 });
    M.solarPanel = new THREE.MeshStandardMaterial({ color: 0x14202e, roughness: 0.15, metalness: 0.7 });
    M.tank = new THREE.MeshStandardMaterial({ color: 0xe6e6e2, roughness: 0.35, metalness: 0.3 });
    M.lampHead = new THREE.MeshStandardMaterial({ color: 0x3a3c3e, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.4, metalness: 0.5 }); // dark housing: its own street light sits right under it and would blow it out
    this.nightMats.push({ mat: M.lampHead, base: 3.0 });
    M.kerbRW = this.stripeMat('#a8473c', '#d9d6cc');
    M.kerbBW = this.stripeMat('#1f4fa0', '#eeeeea');
    M.kerb = this.stripeMat('#b9b6ad', '#a9a69e');
    M.paintLine = new THREE.MeshStandardMaterial({ color: 0xe8e8e0, roughness: 0.7 });
    M.paintYellow = new THREE.MeshStandardMaterial({ color: 0xd9b31a, roughness: 0.7 });
    M.dumpster = new THREE.MeshStandardMaterial({ color: 0x2f5a35, roughness: 0.55, metalness: 0.5 });
    M.leaves = new THREE.MeshStandardMaterial({ map: T.leaves, alphaTest: 0.02, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.85 });
    M.frond = new THREE.MeshStandardMaterial({ map: T.frond, alphaTest: 0.02, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.7 });
    this.addWind(M.leaves, 0.08); this.addWind(M.frond, 0.12);
    for (const m of this.interiorMats) m.envMapIntensity = 0.22;
  }
  stripeMat(a, b) {
    // 8 m of kerb: 1 m painted segments, each faded differently, with chips showing the concrete and road grime
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 64;
    const g = cv.getContext('2d'), R = rnd(a.length * 31 + b.charCodeAt(1));
    g.fillStyle = '#9d9a92'; g.fillRect(0, 0, 1024, 64);
    for (let k = 0; k < 8; k++) {
      g.globalAlpha = 0.72 + R() * 0.28; g.fillStyle = k % 2 ? b : a; g.fillRect(k * 128, 0, 128, 64);
      g.globalAlpha = 1; g.fillStyle = '#9d9a92';
      for (let i = 0; i < 18; i++) { g.globalAlpha = 0.4 + R() * 0.6; g.beginPath(); g.ellipse(k * 128 + R() * 128, R() * 64, 1 + R() * 6, 1 + R() * 4, R() * 3, 0, 7); g.fill(); }
      g.globalAlpha = 0.12 + R() * 0.12; g.fillStyle = '#3a342c'; g.fillRect(k * 128, 0, 128, 64);
    }
    g.globalAlpha = 1;
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / 8, 1); t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, normalMap: this.T.sidewalk.normalMap });
  }
  grimeMat() {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const g = cv.getContext('2d'); const R = rnd(71);
    for (let i = 0; i < 26; i++) {
      const x = 10 + R() * 108, w = 2 + R() * 9, len = 60 + R() * 190;
      const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, `rgba(55,48,38,${0.25 + R() * 0.3})`); gr.addColorStop(1, 'rgba(55,48,38,0)');
      g.fillStyle = gr; g.fillRect(x, 0, w, len);
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 });
  }
  // Facades age unevenly: broad sun-bleached / sooty patches, rising damp near the ground,
  // and faint vertical rain streaks, all from world position so no two walls look alike.
  addWeathering(mat) {
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vec4 wp4 = vec4(transformed, 1.0);\n #ifdef USE_INSTANCING\n wp4 = instanceMatrix * wp4;\n #endif\n vWP = (modelMatrix * wp4).xyz;');
      sh.fragmentShader = `varying vec3 vWP;
        float wh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
        float wf(vec2 p) { return wn(p) * 0.55 + wn(p * 2.1) * 0.3 + wn(p * 4.3) * 0.15; }
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        {
          float u = vWP.x + vWP.z;
          float patchN = wf(vec2(u * 0.09, vWP.y * 0.07));
          diffuseColor.rgb *= mix(0.84, 1.06, patchN);
          float damp = 1.0 - smoothstep(0.25, 0.35 + 0.9 * wn(vec2(u * 0.6, 3.1)), vWP.y);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.72, 0.7, 0.62), damp * 0.8);
          float streak = pow(wn(vec2(u * 2.3, vWP.y * 0.12 + wn(vec2(u * 0.5, 1.0)) * 2.0)), 4.0);
          diffuseColor.rgb *= 1.0 - streak * 0.14;
        }`);
    };
    mat.customProgramCacheKey = () => 'weathered';
  }
  addWind(mat, amp) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = { value: 0 };
      this.windAnim.push(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);')
        // leaf cards: almost no specular, otherwise grazing cards turn sky-grey
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.specularColor = vec3(0.01); material.specularF90 = 0.1;')
        // keep canopies full at a distance (mip alpha scaling) and give edges anti-aliased, crisp coverage
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec3 gfn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
          diffuseColor.a *= smoothstep(0.06, 0.32, abs(dot(gfn, normalize(vViewPosition)))); // hide edge-on cards
          float mipL = max(0.0, log2(max(length(dFdx(vMapUv)), length(dFdy(vMapUv))) * 512.0));
          diffuseColor.a *= 1.0 + mipL * 0.32;
          diffuseColor.a = clamp((diffuseColor.a - 0.45) / max(fwidth(diffuseColor.a) * 1.8, 0.0001) + 0.5, 0.0, 1.0);`);
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float hgt = max(position.y, 0.0);
        #ifdef USE_INSTANCING
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ip = vec3(modelMatrix[3][0], 0.0, modelMatrix[3][2]);
        #endif
        float ph = ip.x * 0.37 + ip.z * 0.21;
        float sway = sin(uTime * 1.3 + ph) * 0.6 + sin(uTime * 2.9 + ph * 1.7 + position.x) * 0.25 + sin(uTime * 7.0 + position.x * 3.0 + position.z * 2.0) * 0.12;
        transformed.x += sway * ${amp.toFixed(3)} * hgt;
        transformed.z += sin(uTime * 1.1 + ph * 0.8) * ${(amp * 0.6).toFixed(3)} * hgt;
      `);
    };
  }

  mesh(geo, mat, { cast = true, recv = true, parent = this.scene } = {}) {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; parent.add(m); return m;
  }
  prop(obj, name, mass, o = {}) { const d = { obj, name, mass, ...o }; this.propDefs.push(d); return d; }
  box(x0, z0, x1, z1) { const c = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), on: true }; this.colliders.push(c); return c; }
  addInst(key, matrix, extra) { (this.inst[key] ||= []).push(extra ? { matrix, ...extra } : { matrix }); }

  // ---------- ground & streets ----------
  buildGround() {
    const M = this.M;
    const far = this.mesh(planeM(3000, 3000), M.ground, { cast: false });
    far.position.y = -0.25; // well below the asphalt so the two never z-fight at a distance
    const asphalt = this.mesh(planeM(420, 420), M.asphalt, { cast: false }); asphalt.position.y = 0;

    const kerbs = [], sw = [], dashes = [], zebra = [], stopLines = [];
    for (const bx of CENTERS) for (const bz of CENTERS) {
      // sidewalk slab
      const top = planeM(BLOCK_HALF * 2, BLOCK_HALF * 2); top.translate(bx, G, bz); sw.push(top);
      // kerb faces (stripes near the home, plain elsewhere)
      for (let s = 0; s < 4; s++) {
        const g = boxM(BLOCK_HALF * 2, G, 0.18);
        const ang = s * Math.PI / 2;
        g.rotateY(ang);
        const dx = Math.sin(ang) * BLOCK_HALF, dz = Math.cos(ang) * BLOCK_HALF;
        g.translate(bx + dx, G / 2, bz + dz);
        kerbs.push(g);
      }
    }
    this.mesh(merge(sw), M.sidewalk, { cast: false });
    { // asphalt repair patches (darker, fresher tar) and oil stains where cars park
      const ragged = (round) => this.canvasTex(256, (g, S) => {
        const R = rnd(round ? 81 : 82), img = g.createImageData(S, S);
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const u = x / S, v = y / S, e = round ? 0.5 - Math.hypot(u - 0.5, v - 0.5) : Math.min(u, 1 - u, v, 1 - v);
          const a = Math.max(0, Math.min(1, (e - 0.05 + (fbm(u, v, 6, 3, round ? 91 : 92) - 0.5) * 0.25) / 0.04)) * (round ? 0.55 + fbm(u, v, 4, 3, 93) * 0.45 : 1);
          const i = (y * S + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255 * a; img.data[i + 3] = 255;
        }
        g.putImageData(img, 0, 0);
      });
      const patchMat = new THREE.MeshStandardMaterial({ map: this.T.asphalt.map, normalMap: this.T.asphalt.normalMap, color: 0x77777a, roughness: 0.85, alphaMap: ragged(false), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const oilMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.35, alphaMap: ragged(true), transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
      const R = rnd(83), pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
      const mk = (mat, n, sz) => {
        const im = new THREE.InstancedMesh(pg, mat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
        let k = 0;
        while (k < n) {
          const x = (R() - 0.5) * 260, z = (R() - 0.5) * 260;
          if (this.inBlock(x, z)) continue;
          const [w, d] = sz(); q.setFromAxisAngle(up, Math.floor(R() * 4) * Math.PI / 2 + (R() - 0.5) * 0.1);
          im.setMatrixAt(k++, m.compose(new THREE.Vector3(x, 0.006, z), q, new THREE.Vector3(w, 1, d)));
        }
        im.receiveShadow = true; this.scene.add(im); this.noAO.push(im);
      };
      mk(patchMat, 320, () => [1 + R() * 3.5, 0.6 + R() * 2.5]);
      mk(oilMat, 520, () => { const r = 0.4 + R() * 0.9; return [r, r * (0.7 + R() * 0.6)]; });
    }
    this.mesh(merge(kerbs), M.kerbRW, { cast: false });

    // road markings: dashed centre lines and zebra crossings
    const L = ROADS[ROADS.length - 1] - ROADS[0];
    for (const r of ROADS) {
      for (let p = ROADS[0]; p < ROADS[ROADS.length - 1]; p += 6) {
        const near = ROADS.some((q) => Math.abs(p + 1.5 - q) < 9);
        if (near) continue;
        dashes.push(at(planeM(0.12, 3), r, 0.012, p + 1.5));
        dashes.push(at(planeM(3, 0.12), p + 1.5, 0.012, r));
      }
    }
    for (const rx of ROADS) for (const rz of ROADS) {
      for (let k = -2.75; k <= 2.75; k += 0.92) {
        zebra.push(at(planeM(0.5, 3), rx + k, 0.013, rz + 5.6));
        zebra.push(at(planeM(0.5, 3), rx + k, 0.013, rz - 5.6));
        zebra.push(at(planeM(3, 0.5), rx + 5.6, 0.013, rz + k));
        zebra.push(at(planeM(3, 0.5), rx - 5.6, 0.013, rz + k));
      }
    }
    this.mesh(merge(dashes), M.paintLine, { cast: false });
    this.mesh(merge(zebra), M.paintLine, { cast: false });

    // street lights along every road, both sides staggered
    const poles = [], arms = [], heads = [];
    for (const r of ROADS) for (let p = ROADS[0] + 12; p < ROADS[ROADS.length - 1]; p += 26) {
      if (ROADS.some((q) => Math.abs(p - q) < 8)) continue;
      for (const [x, z, ry] of [[r + 4.0, p, Math.PI / 2], [p + 13, r - 4.0, Math.PI]]) {
        if (Math.abs(x) > 205 || Math.abs(z) > 205) continue;
        poles.push(at(cylM(0.07, 0.11, 8, 10), x, G + 4, z));
        const dir = ry === Math.PI / 2 ? [-1, 0] : [0, 1];
        const ax = x + dir[0] * 0.9, az = z + dir[1] * 0.9;
        arms.push(at(cylM(0.04, 0.04, 1.8, 6), ax, G + 7.9, az, ry === Math.PI ? Math.PI / 2 : 0, 0, Math.PI / 2));
        const hx = x + dir[0] * 1.7, hz = z + dir[1] * 1.7;
        heads.push(at(boxM(0.6, 0.12, 0.3), hx, G + 7.8, hz, ry === Math.PI ? Math.PI / 2 : 0));
        this.lampSpots.push(new THREE.Vector3(hx, G + 7.6, hz));
        this.colliders.push({ x0: x - 0.15, z0: z - 0.15, x1: x + 0.15, z1: z + 0.15, on: true });
      }
    }
    this.mesh(merge(poles), M.darkMetal);
    { // warm pools of light on the ground under each street lamp (cheap stand-in for many real lights)
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
      const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
      this.lampPoolMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: 0xffb36b, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -4 });
      const pg = new THREE.PlaneGeometry(13, 13); pg.rotateX(-Math.PI / 2);
      const im = new THREE.InstancedMesh(pg, this.lampPoolMat, this.lampSpots.length), mt = new THREE.Matrix4();
      this.lampSpots.forEach((p, i) => im.setMatrixAt(i, mt.makeTranslation(p.x, G + 0.02, p.z)));
      im.receiveShadow = false; im.castShadow = false; this.scene.add(im); this.noAO.push(im);
    }
    this.mesh(merge(arms), M.darkMetal);
    this.mesh(merge(heads), M.lampHead, { cast: false });
  }

  inBlock(x, z) {
    for (const bx of CENTERS) for (const bz of CENTERS)
      if (Math.abs(x - bx) < BLOCK_HALF && Math.abs(z - bz) < BLOCK_HALF) return true;
    return false;
  }
  groundAt(x, z) { return this.inBlock(x, z) ? G : 0; }

  // ---------- generic apartment block ----------
  apartment(cx, cz, w, d, floors, ry, opt = {}) {
    const M = this.M, R = this.R;
    const FH = 3.0;
    const mat = opt.mat || [M.stone, M.stoneWarm, M.plasterCream, M.stone, M.plaster][Math.floor(R() * 5)];
    const pil = opt.pilotis ?? R() < 0.45;
    const base = G + (pil ? 3.0 : 0);
    const H = floors * FH;
    const grp = new THREE.Group(); grp.position.set(cx, 0, cz); grp.rotation.y = ry; this.scene.add(grp);
    const add = (geo, m, o) => this.mesh(geo, m, { parent: grp, ...o });
    if (!opt.skipBody) add(at(boxM(w, H, d), 0, base + H / 2, 0), mat);
    if (!pil && !opt.skipBody) add(at(boxM(w + 0.06, 0.6, d + 0.06), 0, G + 0.3, 0), M.plinth);
    if (!opt.skipBody) { // grey PVC rain/drain pipes running down the facades, with brackets
      this._pipes ||= [];
      const top = base + H + 0.5;
      for (const [px, pz] of [[w / 2 - 0.4, d / 2 + 0.07], [-w / 2 + 0.4, -d / 2 - 0.07], [w * (R() - 0.5) * 0.6, d / 2 + 0.07]]) {
        const g = cylM(0.055, 0.055, top - G, 8); g.translate(px, (top + G) / 2, pz); g.applyMatrix4(this.local(grp, 0, 0, 0, 0)); this._pipes.push(g);
        for (let y = G + 1.5; y < top; y += 3) { const b = boxM(0.16, 0.04, 0.08); b.translate(px, y, pz - Math.sign(pz) * 0.04); b.applyMatrix4(this.local(grp, 0, 0, 0, 0)); this._pipes.push(b); }
      }
    }
    // roof parapet
    const par = [];
    par.push(at(boxM(w, 0.9, 0.2), 0, base + H + 0.45, d / 2 - 0.1));
    par.push(at(boxM(w, 0.9, 0.2), 0, base + H + 0.45, -d / 2 + 0.1));
    par.push(at(boxM(0.2, 0.9, d), w / 2 - 0.1, base + H + 0.45, 0));
    par.push(at(boxM(0.2, 0.9, d), -w / 2 + 0.1, base + H + 0.45, 0));
    add(merge(par), mat);
    // pilotis: columns + a lobby box
    if (pil) {
      const cols = [];
      const nx = Math.max(2, Math.round(w / 5)), nz = 2;
      for (let i = 0; i <= nx; i++) for (let j = 0; j < nz; j++) {
        const x = -w / 2 + 0.4 + (w - 0.8) * i / nx, z = j ? d / 2 - 0.4 : -d / 2 + 0.4;
        cols.push(at(boxM(0.5, 3, 0.5), x, G + 1.5, z));
        this.colliderLocal(grp, x - 0.25, z - 0.25, x + 0.25, z + 0.25);
      }
      add(merge(cols), M.plasterGrey);
      add(at(boxM(5, 3, 4), 0, G + 1.5, 0), M.stone);
      this.colliderLocal(grp, -2.5, -2, 2.5, 2);
      this.addDoor(grp, 0, G, 2.02, 0);
    } else if (!opt.skipBody) {
      this.colliderLocal(grp, -w / 2, -d / 2, w / 2, d / 2);
      this.addDoor(grp, w * 0.18, G, d / 2 + 0.01, 0);
    }
    // windows on all 4 faces, balconies on the front and back
    const faces = [
      { n: [0, 1], len: w, off: d / 2, balc: true },
      { n: [0, -1], len: w, off: d / 2, balc: true },
      { n: [1, 0], len: d, off: w / 2, balc: false },
      { n: [-1, 0], len: d, off: w / 2, balc: false },
    ];
    const f0 = opt.firstFloor ?? 0;
    for (const f of faces) {
      const count = Math.max(1, Math.floor((f.len - 1.5) / 3.2));
      const step = f.len / count;
      for (let fl = f0; fl < floors; fl++) {
        for (let i = 0; i < count; i++) {
          const u = -f.len / 2 + step * (i + 0.5);
          const y = base + fl * FH + 1.55;
          const lx = f.n[0] ? f.n[0] * f.off : u, lz = f.n[1] ? f.n[1] * f.off : u;
          const rotY = Math.atan2(f.n[0], f.n[1]);
          const isBalc = f.balc && (i % 3 === 1) && R() < 0.85;
          this.windowAt(grp, lx, y, lz, rotY, isBalc);
          if (!isBalc && R() < 0.18) this.acUnit(grp, lx, y - 1.15, lz, rotY, u > 0 ? 1 : -1);
        }
      }
    }
    // rooftop solar water heaters (one per flat) and a water tank
    const flats = floors * 2 + 2;
    const per = Math.max(1, Math.floor((w - 2) / 2.3));
    for (let k = 0; k < flats; k++) {
      const row = Math.floor(k / per), col = k % per;
      const x = -w / 2 + 1.6 + col * 2.3, z = -d / 2 + 1.5 + row * 2.6;
      if (z > d / 2 - 1.5) break;
      this.solarHeater(grp, x, base + H, z);
    }
    if (R() < 0.6) {
      const ant = at(cylM(0.02, 0.02, 2.5, 4), w / 2 - 1, base + H + 1.25, d / 2 - 1);
      add(ant, M.darkMetal);
    }
    grp.updateMatrixWorld(true);
    return grp;
  }
  colliderLocal(grp, x0, z0, x1, z1) {
    const ry = grp.rotation.y, c = Math.cos(ry), s = Math.sin(ry);
    const pts = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => [grp.position.x + x * c + z * s, grp.position.z - x * s + z * c]);
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    return this.box(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
  }
  local(grp, x, y, z, ry) { // returns a world matrix for a local transform in grp
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
    grp.updateMatrixWorld(true);
    return new THREE.Matrix4().multiplyMatrices(grp.matrixWorld, m);
  }
  windowAt(grp, x, y, z, ry, balcony) {
    const R = this.R;
    const m = this.local(grp, x, y, z, ry);
    if (balcony) {
      this.addInst('balcGlass', m);
      this.addInst('balcSlab', m);
      this.addInst('balcRail', m);
      this.addInst('doorFrame', m);
      if (R() < 0.35) this.addInst('laundry', m);
      if (R() < 0.5) this.addInst('pot', m);
    } else {
      this.addInst('frame', m);
      this.addInst('sill', m);
      this.addInst('reveal', m);
    }
    this.addInst(`win${Math.floor(R() * 4)}${R() < 0.38 ? 'L' : ''}`, m, { balcony });
    if (R() < 0.55) this.addInst('grime', m);
    const down = R() < 0.3 ? R() : R() * 0.35; // shutter amount
    if (down > 0.04) {
      const s = new THREE.Matrix4().makeScale(1, down, 1);
      const off = new THREE.Matrix4().makeTranslation(0, (balcony ? 2.25 : 1.45) * 0.5 * (1 - down) + (balcony ? 0.3 : 0), 0);
      this.addInst(balcony ? 'shutterTall' : 'shutter', m.clone().multiply(off).multiply(s));
    }
    this.addInst(balcony ? 'shutterBoxTall' : 'shutterBox', m);
  }
  acUnit(grp, x, y, z, ry, side) {
    const m = this.local(grp, x + (Math.abs(Math.sin(ry)) > 0.5 ? 0 : side * 1.1), y, z + (Math.abs(Math.sin(ry)) > 0.5 ? side * 1.1 : 0), ry);
    this.addInst('ac', m);
  }
  solarHeater(grp, x, y, z) { this.addInst('solar', this.local(grp, x, y, z, 0)); }
  addDoor(grp, x, y, z, ry) { this.addInst('lobbyDoor', this.local(grp, x, y, z, ry)); }

  // build all instanced decoration meshes at once
  flushInstances() {
    const M = this.M;
    const tpl = {};
    // window (1.4 wide x 1.45 tall), local +z faces outward, origin at window centre on the wall surface
    tpl.frame = [merge([at(boxM(1.5, 0.07, 0.08), 0, 0.72, 0.04), at(boxM(1.5, 0.07, 0.08), 0, -0.72, 0.04), at(boxM(0.07, 1.5, 0.08), -0.72, 0, 0.04), at(boxM(0.07, 1.5, 0.08), 0.72, 0, 0.04), at(boxM(0.04, 1.4, 0.06), 0, 0, 0.04)]), M.frame];
    tpl.sill = [at(boxM(1.7, 0.06, 0.2), 0, -0.79, 0.08), M.stone];
    tpl.reveal = [merge([at(boxM(1.62, 0.08, 0.16), 0, 0.77, 0.08), at(boxM(0.08, 1.62, 0.16), -0.77, 0, 0.08), at(boxM(0.08, 1.62, 0.16), 0.77, 0, 0.08)]), M.plinth];
    for (let k = 0; k < 4; k++) {
      tpl[`win${k}`] = [at(new THREE.PlaneGeometry(1.4, 1.4), 0, 0, 0.02), this.winMats[k][0]];
      tpl[`win${k}L`] = [at(new THREE.PlaneGeometry(1.4, 1.4), 0, 0, 0.02), this.winMats[k][1]];
    }
    tpl.shutter = [at(boxM(1.42, 1.45, 0.03), 0, 0, 0.06), M.shutter];
    tpl.shutterBox = [at(boxM(1.55, 0.2, 0.16), 0, 0.84, 0.08), M.shutter];
    // balcony variants: a tall sliding door and a projecting slab with glass railing
    tpl.balcSlab = [at(boxM(3.0, 0.18, 1.3), 0, -1.55 + 0.09, 0.65), M.plasterGrey];
    tpl.balcRail = [merge([at(boxM(3.0, 0.05, 0.05), 0, -1.55 + 1.05, 1.28), at(boxM(0.05, 1.05, 1.3), -1.48, -1.55 + 0.6, 0.65), at(boxM(0.05, 1.05, 1.3), 1.48, -1.55 + 0.6, 0.65)]), M.alu];
    tpl.balcGlass = [merge([at(new THREE.PlaneGeometry(2.9, 0.9), 0, -1.55 + 0.6, 1.28)]), M.glass];
    tpl.doorFrame = [merge([at(boxM(2.2, 0.07, 0.08), 0, 0.72, 0.04), at(boxM(0.07, 2.3, 0.08), -1.08, -0.42, 0.04), at(boxM(0.07, 2.3, 0.08), 1.08, -0.42, 0.04), at(boxM(0.05, 2.3, 0.06), 0, -0.42, 0.05)]), M.frame];
    tpl.shutterTall = [at(boxM(2.15, 2.25, 0.03), 0, -0.42 - 0.3, 0.07), M.shutter];
    tpl.shutterBoxTall = [at(boxM(2.25, 0.22, 0.18), 0, 0.85, 0.09), M.shutter];
    tpl.laundry = [(() => {
      const tint = (g, c) => { const col = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
      const sag = (w, h) => { const g = new THREE.PlaneGeometry(w, h, 4, 4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w + 0.5) * Math.PI) * 0.03 + Math.sin(p.getY(i) * 11) * 0.008); g.computeVertexNormals(); return g; };
      return merge([
        tint(at(cylM(0.006, 0.006, 2.6, 4), 0, -0.45, 1.18, 0, 0, Math.PI / 2), 0x9a9a9a), tint(at(cylM(0.006, 0.006, 2.6, 4), 0, -0.45, 0.9, 0, 0, Math.PI / 2), 0x9a9a9a),
        tint(at(sag(0.5, 0.62), -0.85, -0.77, 1.18), 0xe9e6df), tint(at(sag(0.42, 0.5), -0.25, -0.71, 1.18), 0x3d5a80),
        tint(at(sag(0.36, 0.72), 0.3, -0.82, 1.18), 0xc0392b), tint(at(sag(0.3, 0.3), 0.75, -0.6, 1.18), 0xf2d16b),
        tint(at(sag(0.7, 0.45), -0.4, -0.68, 0.9), 0x7fb3a6), tint(at(sag(0.25, 0.35), 0.5, -0.63, 0.9), 0x2b2b2b),
      ]);
    })(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })];
    tpl.pot = [merge([at(cylM(0.22, 0.16, 0.4, 10), 1.0, -1.55 + 0.38, 0.9), at(new THREE.IcosahedronGeometry(0.38, 1), 1.0, -1.55 + 0.85, 0.9)]), new THREE.MeshStandardMaterial({ color: 0x5f6e3a, roughness: 0.9 })];
    tpl.grime = [at(new THREE.PlaneGeometry(1.5, 2.2), 0, -1.95, 0.012), this.grimeMat()];
    tpl.ac = [merge([at(boxM(0.8, 0.55, 0.3), 0, 0, 0.17), at(boxM(0.04, 0.04, 0.35), -0.3, -0.29, 0.17), at(boxM(0.04, 0.04, 0.35), 0.3, -0.29, 0.17)]), new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.5 })];
    tpl.acFan = [at(new THREE.CircleGeometry(0.2, 16), -0.12, 0, 0.325), M.black];
    tpl.acStain = [at(new THREE.PlaneGeometry(0.7, 2.6), 0.1, -1.55, 0.011), this.grimeMat()]; // condensate drip streak down the wall
    tpl.reveal = [merge([at(boxM(1.66, 0.1, 0.24), 0, 0.78, 0.12), at(boxM(0.1, 1.66, 0.24), -0.78, 0, 0.12), at(boxM(0.1, 1.66, 0.24), 0.78, 0, 0.12)]), M.plinth]; // deeper reveals: windows sit back in shadow
    tpl.lobbyDoor = [merge([at(boxM(1.8, 2.4, 0.08), 0, 1.2, 0.04)]), M.winGlass];
    tpl.lobbyFrame = [merge([at(boxM(2.0, 0.12, 0.15), 0, 2.45, 0.07), at(boxM(0.1, 2.5, 0.15), -0.95, 1.25, 0.07), at(boxM(0.1, 2.5, 0.15), 0.95, 1.25, 0.07), at(boxM(2.6, 0.12, 1.0), 0, 2.75, 0.45)]), M.darkMetal];
    // solar water heater: horizontal tank + two tilted collectors on a frame
    const panel = [], tank = [], rack = [];
    for (const px of [-0.55, 0.55]) {
      const p = boxM(1.0, 0.06, 1.9); p.rotateX(-0.75); p.translate(px, 0.85, 0.15); panel.push(p);
    }
    const t = cylM(0.28, 0.28, 1.7, 14); t.rotateZ(Math.PI / 2); t.translate(0, 1.55, -0.6); tank.push(t);
    rack.push(at(boxM(0.04, 1.4, 0.04), -0.8, 0.7, -0.6), at(boxM(0.04, 1.4, 0.04), 0.8, 0.7, -0.6), at(boxM(0.04, 0.04, 1.8), -0.8, 0.5, 0.1, 0, -0.75), at(boxM(0.04, 0.04, 1.8), 0.8, 0.5, 0.1, 0, -0.75));
    tpl.solar = [merge(panel), M.solarPanel];
    tpl.solarTank = [merge(tank), M.tank];
    tpl.solarRack = [merge(rack), M.alu];
    const alias = { acFan: 'ac', acStain: 'ac', lobbyFrame: 'lobbyDoor', solarTank: 'solar', solarRack: 'solar' };
    for (const key of Object.keys(tpl)) {
      const list = this.inst[alias[key] || key];
      if (!list || !list.length) continue;
      const [geo, mat] = tpl[key];
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => im.setMatrixAt(i, it.matrix));
      im.castShadow = !key.startsWith('win') && !['balcGlass', 'acFan', 'grime', 'acStain'].includes(key);
      im.receiveShadow = true;
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      this.scene.add(im);
    }
    // balcony windows need a taller glass: scale the glass instances that sit on a balcony
    // (done by adding a second glass bucket offset downwards)
    const balc = Object.keys(this.inst).filter((k) => k.startsWith('win')).flatMap((k) => this.inst[k].filter((g) => g.balcony));
    if (balc.length) {
      const geo = at(new THREE.PlaneGeometry(2.1, 0.85), 0, -1.12, 0.021);
      const im = new THREE.InstancedMesh(geo, M.winGlass, balc.length);
      balc.forEach((it, i) => im.setMatrixAt(i, it.matrix));
      im.receiveShadow = true; this.scene.add(im);
      const geo2 = at(new THREE.PlaneGeometry(2.1, 1.4), 0, 0, 0.012);
      const im2 = new THREE.InstancedMesh(geo2, M.winGlass, balc.length);
      balc.forEach((it, i) => im2.setMatrixAt(i, it.matrix));
      this.scene.add(im2);
    }
  }

  // ---------- city blocks ----------
  buildCity() {
    const R = this.R;
    this.treeSpots = []; this.palmSpots = []; this.grassPatches = []; this.parked = [];
    for (const bx of CENTERS) for (const bz of CENTERS) {
      const key = `${bx},${bz}`;
      // street trees on the sidewalk
      for (let s = 0; s < 4; s++) for (let p = -28; p <= 28; p += 14) {
        const off = BLOCK_HALF - 1.4;
        const [x, z] = s === 0 ? [bx + p, bz + off] : s === 1 ? [bx + p, bz - off] : s === 2 ? [bx + off, bz + p] : [bx - off, bz + p];
        if (R() < 0.75) (R() < 0.25 ? this.palmSpots : this.treeSpots).push([x, z, 0.8 + R() * 0.5]);
      }
      // parked cars along the kerbs
      for (let s = 0; s < 4; s++) for (let p = -30; p <= 30; p += 5.6) {
        if (R() < 0.4) continue;
        const off = BLOCK_HALF + 1.05;
        const [x, z, ry] = s === 0 ? [bx + p, bz + off, 0] : s === 1 ? [bx + p, bz - off, Math.PI] : s === 2 ? [bx + off, bz + p, Math.PI / 2] : [bx - off, bz + p, -Math.PI / 2];
        this.parked.push([x, z, ry + (R() < 0.5 ? Math.PI : 0)]);
      }
      if (key === '0,0' || key === '80,0' || key === '0,80') continue;
      // ground inside the block
      const inner = this.mesh(planeM(INNER_HALF * 2, INNER_HALF * 2), this.M.ground, { cast: false });
      inner.position.set(bx, G + 0.003, bz);
      const far = Math.abs(bx) > 100 || Math.abs(bz) > 100;
      // 2-4 buildings per block
      const layout = R();
      if (layout < 0.5) {
        this.apartment(bx - 14, bz - 14, 22, 12, 3 + Math.floor(R() * 3), 0);
        this.apartment(bx + 14, bz + 14, 22, 12, 3 + Math.floor(R() * 3), Math.PI);
        this.apartment(bx + 16, bz - 16, 12, 18, 4 + Math.floor(R() * 4), Math.PI / 2);
        this.apartment(bx - 16, bz + 15, 12, 20, 4, -Math.PI / 2);
      } else {
        this.apartment(bx, bz - 15, 40, 12, far ? 6 + Math.floor(R() * 5) : 4 + Math.floor(R() * 3), 0);
        this.apartment(bx, bz + 15, 40, 12, far ? 6 + Math.floor(R() * 5) : 4 + Math.floor(R() * 3), Math.PI);
      }
      if (!far) {
        this.gardenWall(bx, bz, [0, 1, 2, 3].map((side) => ({ side, at: -10 + this.R() * 20, w: 3 })));
        this.grassPatches.push([bx - 6, bz, 14, 6]);
        for (let k = 0; k < 4; k++) this.treeSpots.push([bx - 12 + R() * 24, bz - 3 + R() * 6, 1 + R() * 0.4]);
        this.dumpster(bx + 24, bz + 1.5);
      }
    }
    this.makeParkedCars();
    this.makeMyCar();
  }

  // low stone garden wall with a hedge behind it around a block; gaps = [{side, at, w}]
  gardenWall(bx, bz, gaps = []) {
    const M = this.M, walls = [], hedges = [], cards = [], h = INNER_HALF;
    for (let side = 0; side < 4; side++) {
      const gs = gaps.filter((g) => g.side === side).sort((a, b) => a.at - b.at);
      let cur = -h;
      const run = (a, b) => {
        if (b - a < 0.2) return;
        const len = b - a, mid = (a + b) / 2;
        const horiz = side < 2, sign = side % 2 === 0 ? 1 : -1;
        const wx = horiz ? bx + mid : bx + sign * h, wz = horiz ? bz + sign * h : bz + mid;
        const gw = horiz ? boxM(len, 0.55, 0.32) : boxM(0.32, 0.55, len);
        gw.translate(wx, G + 0.275, wz); walls.push(gw);
        const cap = horiz ? boxM(len, 0.05, 0.38) : boxM(0.38, 0.05, len); cap.translate(wx, G + 0.575, wz); walls.push(cap);
        const hx = horiz ? wx : wx - sign * 0.55, hz = horiz ? wz - sign * 0.55 : wz;
        const hg = horiz ? new RoundedBoxGeometry(len, 1.1, 0.7, 2, 0.25) : new RoundedBoxGeometry(0.7, 1.1, len, 2, 0.25);
        hg.translate(hx, G + 0.55, hz); hedges.push(hg);
        const n = Math.floor(len * 22);
        for (let k = 0; k < n; k++) {
          const t = a + (b - a) * this.R(), y = G + 0.1 + this.R() * 1.05, off = (this.R() < 0.5 ? -1 : 1) * 0.33 * (y > G + 1.0 ? this.R() : 1);
          cards.push(horiz ? [bx + t, y, hz + off] : [hx + off, y, bz + t]);
        }
        if (horiz) this.box(bx + a, wz - 0.2, bx + b, wz + 0.2); else this.box(wx - 0.2, bz + a, wx + 0.2, bz + b);
        if (horiz) this.box(bx + a, hz - 0.35, bx + b, hz + 0.35); else this.box(hx - 0.35, bz + a, hx + 0.35, bz + b);
      };
      for (const g of gs) { run(cur, g.at - g.w / 2); cur = g.at + g.w / 2; }
      run(cur, h);
    }
    this.mesh(merge(walls), M.stoneWarm);
    const hgeo = merge(hedges), hp = hgeo.attributes.position, huv = hgeo.attributes.uv;
    for (let i = 0; i < hp.count; i++) huv.setXY(i, (hp.getX(i) + hp.getZ(i)) * 0.9, hp.getY(i) * 0.9);
    this.mesh(hgeo, M.hedge);
    if (cards.length) {
      const pg = new THREE.PlaneGeometry(0.42, 0.42);
      const im = new THREE.InstancedMesh(pg, M.leaves, cards.length);
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
      cards.forEach(([x, y, z], i) => { e.set((this.R() - 0.5) * 2, this.R() * 6.28, (this.R() - 0.5) * 2); q.setFromEuler(e); mtx.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, mtx); im.setColorAt(i, col.setHSL(0.24, 0.3, 0.6 + this.R() * 0.3)); });
      im.receiveShadow = true; im.castShadow = false; this.scene.add(im); this.noAO.push(im);
    }
  }

  // Street life: bins, garbage bags, scooters, cats, street-name signs, a bus stop, litter and gum stains.
  streetProps() {
    const M = this.M, R = rnd(404);
    const mm = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const near = [[0, 0], [80, 0], [0, 80], [-80, 0], [0, -80], [80, 80], [-80, 80], [80, -80], [-80, -80]];
    const bins = [], binPoles = [], bags = [], scootDeck = [], scootMetal = [], scootWheel = [], litter = [], gum = [];
    const sidewalkPoint = (bx, bz, side, p, off) => side === 0 ? [bx + p, bz + off] : side === 1 ? [bx + p, bz - off] : side === 2 ? [bx + off, bz + p] : [bx - off, bz + p];
    for (const [bx, bz] of near) {
      for (let side = 0; side < 4; side++) {
        // a bin on a pole per side
        const [x, z] = sidewalkPoint(bx, bz, side, -20 + R() * 40, BLOCK_HALF - 0.6);
        binPoles.push(at(cylM(0.03, 0.03, 0.9, 6), x, G + 0.45, z));
        bins.push(at(cylM(0.22, 0.19, 0.55, 14), x, G + 0.75, z));
        this.box(x - 0.25, z - 0.25, x + 0.25, z + 0.25);
        // scooters / bikes parked on the sidewalk
        if (R() < 0.6) {
          const [sx, sz] = sidewalkPoint(bx, bz, side, -25 + R() * 50, BLOCK_HALF - 2.6);
          const ry = side < 2 ? R() * 0.6 - 0.3 : Math.PI / 2 + R() * 0.6 - 0.3;
          const rot = new THREE.Matrix4().makeRotationY(ry), tr = new THREE.Matrix4().makeTranslation(sx, G, sz);
          const T = (g) => g.applyMatrix4(rot).applyMatrix4(tr);
          scootDeck.push(T(boxM(0.85, 0.05, 0.16).translate(0, 0.12, 0)));
          scootMetal.push(T(cylM(0.018, 0.018, 1.05, 6).rotateZ(-0.25).translate(0.48, 0.6, 0)), T(cylM(0.015, 0.015, 0.45, 6).rotateX(Math.PI / 2).translate(0.6, 1.1, 0)));
          for (const wx of [-0.38, 0.42]) scootWheel.push(T(cylM(0.1, 0.1, 0.04, 14).rotateX(Math.PI / 2).translate(wx, 0.1, 0)));
        }
        // litter and gum stains
        for (let k = 0; k < 25; k++) { const [lx, lz] = sidewalkPoint(bx, bz, side, (R() * 2 - 1) * 34, BLOCK_HALF - R() * 3.4); gum.push(at(new THREE.CircleGeometry(0.02 + R() * 0.03, 6).rotateX(-Math.PI / 2), lx, G + 0.004, lz)); }
        for (let k = 0; k < 5; k++) { const [lx, lz] = sidewalkPoint(bx, bz, side, (R() * 2 - 1) * 34, BLOCK_HALF - R() * 3.4); litter.push(at(planeM(0.06 + R() * 0.08, 0.05 + R() * 0.06).rotateY(R() * 6), lx, G + 0.006, lz)); }
      }
      // garbage bags next to the dumpster
      for (let k = 0; k < 4; k++) { const g = new THREE.SphereGeometry(0.28, 10, 8); g.scale(1, 0.75 + R() * 0.3, 0.9); bags.push(at(g, bx + 24 + (R() - 0.5) * 2.4, G + 0.22, bz + 3 + R() * 0.6)); }
    }
    const put = (list, mat, cast = true) => list.length && this.mesh(merge(list), mat, { cast });
    put(binPoles, M.darkMetal); put(bins, mm(0x5f6b5a, 0.5, 0.4));
    put(bags, mm(0x0e0e0e, 0.25)); put(scootDeck, mm(0x1b1b1b, 0.5)); put(scootMetal, mm(0x9aa0a6, 0.3, 0.8)); put(scootWheel, M.rubber);
    put(gum, mm(0x3a3835, 0.9), false); put(litter, mm(0xe8e4da, 0.9), false);
    // street-name signs at the corners near home
    const names = ['רחוב הזית', 'רחוב הדקל', 'שדרות הגפן', 'רחוב התאנה', 'רחוב הרימון'];
    const signs = [];
    [[-40, -40], [40, -40], [40, 40], [-40, 40], [120, 40], [40, 120]].forEach(([cx, cz], i) => {
      const x = cx + 4.2, z = cz + 4.2;
      signs.push(at(cylM(0.035, 0.035, 2.6, 8), x, G + 1.3, z));
      const t = new THREE.CanvasTexture((() => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#1f3f8a'; g.lineWidth = 10; g.strokeRect(8, 8, 496, 112); g.fillStyle = '#1f3f8a'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(names[i % names.length], 256, 66); return cv; })());
      t.colorSpace = THREE.SRGBColorSpace;
      const sm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 });
      const sg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 0.02), [M.alu, M.alu, M.alu, M.alu, sm, sm]);
      sg.position.set(x, G + 2.5, z); sg.rotation.y = i % 2 ? Math.PI / 4 : -Math.PI / 4; sg.castShadow = true; this.scene.add(sg);
      this.box(x - 0.1, z - 0.1, x + 0.1, z + 0.1);
    });
    put(signs, M.darkMetal);
    // bus stop on the home street
    const bs = new THREE.Group(); bs.position.set(10, G, 35.3); this.scene.add(bs);
    this.mesh(merge([at(boxM(3.2, 0.06, 1.4), 0, 2.4, 0), at(cylM(0.04, 0.04, 2.4, 8), -1.5, 1.2, -0.6), at(cylM(0.04, 0.04, 2.4, 8), 1.5, 1.2, -0.6)]), M.darkMetal, { parent: bs });
    this.mesh(at(new THREE.PlaneGeometry(3.0, 1.9), 0, 1.3, -0.62), M.glass, { parent: bs, cast: false });
    this.mesh(merge([at(boxM(2.4, 0.05, 0.4), 0, 0.48, -0.35), at(boxM(0.05, 0.45, 0.05), -1.0, 0.24, -0.35), at(boxM(0.05, 0.45, 0.05), 1.0, 0.24, -0.35)]), M.alu, { parent: bs });
    this.box(8.4, 34.5, 11.6, 34.8);
    // cats: a few sit or wander near the dumpsters and walls
    const catMat = [mm(0xd18c4a, 0.9), mm(0x2a2522, 0.9), mm(0xd8d2c8, 0.9), mm(0x7a6e62, 0.9)];
    this.cats = [];
    for (let i = 0; i < 7; i++) {
      const [bx, bz] = near[i % near.length], g = new THREE.Group(), m = catMat[i % 4];
      const part = (geo, x, y, z) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.castShadow = true; g.add(p); return p; };
      part(new THREE.CapsuleGeometry(0.08, 0.25, 4, 8), 0, 0.17, 0).rotation.x = Math.PI / 2;
      part(new THREE.SphereGeometry(0.07, 10, 8), 0, 0.27, 0.2);
      for (const ex of [-0.035, 0.035]) part(new THREE.ConeGeometry(0.025, 0.05, 4), ex, 0.34, 0.2);
      const tail = part(new THREE.CapsuleGeometry(0.015, 0.25, 3, 6), 0, 0.25, -0.22); tail.rotation.x = -0.7;
      for (const [lx, lz] of [[-0.04, 0.12], [0.04, 0.12], [-0.04, -0.1], [0.04, -0.1]]) part(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 5), lx, 0.06, lz);
      const x0 = bx + 22 + R() * 4, z0 = bz + 1 + R() * 4;
      g.position.set(x0, G, z0); g.rotation.y = R() * 6.28; this.scene.add(g);
      this.cats.push({ g, tail, home: [x0, z0], t: R() * 10, target: null });
    }
    this.updaters.push((dt, t) => {
      for (const c of this.cats) {
        c.tail.rotation.z = Math.sin(t * 2 + c.t) * 0.4;
        c.t -= dt;
        if (c.t < 0) { c.t = 4 + Math.random() * 8; c.target = Math.random() < 0.5 ? [c.home[0] + (Math.random() - 0.5) * 6, c.home[1] + (Math.random() - 0.5) * 6] : null; }
        if (c.target) {
          const dx = c.target[0] - c.g.position.x, dz = c.target[1] - c.g.position.z, d = Math.hypot(dx, dz);
          if (d > 0.1) { c.g.position.x += dx / d * 0.5 * dt; c.g.position.z += dz / d * 0.5 * dt; c.g.rotation.y = Math.atan2(dx, dz); } else c.target = null;
        }
      }
    });
  }

  dumpster(x, z) {
    const g = merge([at(boxM(1.8, 1.1, 1.2), 0, G + 0.75, 0), at(boxM(1.9, 0.08, 1.3), 0, G + 1.35, 0, 0, 0.1)]);
    this.mesh(g, this.M.dumpster).position.set(x, 0, z);
    const w = merge([0, 1, 2, 3].map((i) => at(cylM(0.1, 0.1, 0.06, 10), (i % 2 ? 0.75 : -0.75), G + 0.1, (i < 2 ? 0.5 : -0.5), 0, Math.PI / 2)));
    this.mesh(w, this.M.rubber).position.set(x, 0, z);
    this.box(x - 0.95, z - 0.65, x + 0.95, z + 0.65);
  }

  // ---------- trees ----------
  makeTrees() {
    const M = this.M, R = rnd(99);
    // broadleaf (ficus-like): trunk + branches + leaf cards
    const trunk = [], leaves = [];
    const branch = (x, y, z, dx, dy, dz, len, r, depth) => {
      const g = depth >= 2 ? cylM(r * 0.7, r, len, 6) : new THREE.CylinderGeometry(r * 0.7, r, len, 4, 1, true);
      g.translate(0, len / 2, 0);
      const dir = new THREE.Vector3(dx, dy, dz).normalize();
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
      g.translate(x, y, z); trunk.push(g);
      const ex = x + dir.x * len, ey = y + dir.y * len, ez = z + dir.z * len;
      if (depth === 0) {
        for (let k = 0; k < 9; k++) {
          const p = new THREE.PlaneGeometry(1.1, 1.1);
          p.rotateY(R() * Math.PI); p.rotateX((R() - 0.5) * 1.2);
          p.translate(ex + (R() - 0.5) * 1.6, ey + (R() - 0.3) * 1.1, ez + (R() - 0.5) * 1.6);
          leaves.push(p);
        }
        return;
      }
      const n = depth > 1 ? 3 : 3;
      for (let i = 0; i < n; i++) {
        const a = R() * Math.PI * 2;
        branch(ex, ey, ez, dir.x * 0.5 + Math.cos(a) * 0.8, 0.6 + R() * 0.5, dir.z * 0.5 + Math.sin(a) * 0.8, len * (0.62 + R() * 0.15), r * 0.6, depth - 1);
      }
    };
    branch(0, -0.2, 0, 0, 1, 0, 2.6, 0.2, 3);
    const trunkGeo = merge(trunk), leafGeo = merge(leaves);
    this.treeGeo = { trunkGeo, leafGeo }; // reused by the OpenStreetMap neighbourhood (osmcity.js)
    // leaf normals point away from crown centre for soft, rounded lighting
    const pos = leafGeo.attributes.position, nrm = leafGeo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3(pos.getX(i), pos.getY(i) - 4.2, pos.getZ(i)).normalize();
      nrm.setXYZ(i, v.x, v.y * 0.8 + 0.3, v.z);
    }
    const list = this.treeSpots;
    const tIM = new THREE.InstancedMesh(trunkGeo, M.bark, list.length);
    const lIM = new THREE.InstancedMesh(leafGeo, M.leaves, list.length);
    const col = new THREE.Color();
    list.forEach(([x, z, s], i) => {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, this.groundAt(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6.28, 0)), new THREE.Vector3(s, s * (0.9 + R() * 0.2), s));
      tIM.setMatrixAt(i, m); lIM.setMatrixAt(i, m);
      lIM.setColorAt(i, col.setHSL(0.24 + R() * 0.05, 0.45 + R() * 0.2, 0.46 + R() * 0.14));
      this.colliders.push({ x0: x - 0.25, z0: z - 0.25, x1: x + 0.25, z1: z + 0.25, on: true });
    });
    for (const im of [tIM, lIM]) { im.castShadow = im === lIM; im.receiveShadow = true; this.scene.add(im); }
    this.noAO.push(lIM);
    // tree pits around street trees
    // palms
    const ptrunk = [], fronds = [];
    const H = 7;
    for (let k = 0; k < 8; k++) {
      const y0 = k * H / 8, g = cylM(0.2 - k * 0.006, 0.22 - k * 0.006, H / 8 + 0.02, 9);
      g.translate(Math.sin(k / 8 * 1.2) * 0.4, y0 + H / 16, 0); ptrunk.push(g);
    }
    const topX = Math.sin(1.2) * 0.4;
    // date-palm crown: three tiers of keeled (V-folded) fronds, the lowest a skirt of dry brown ones
    const frond = (a, lift, droop, L, dead) => {
      const geo = new THREE.PlaneGeometry(L, 1.5, 14, 2), p = geo.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const t = (p.getX(j) + L / 2) / L, w = p.getY(j) * (1 - t * 0.6);
        const along = t * L;
        p.setXYZ(j, along, lift * along - t * t * droop * L * 0.85 + Math.abs(w) * 0.35, w);
      }
      geo.computeVertexNormals();
      const c = dead ? [1.25, 0.82, 0.42] : [1, 1, 1], col = new Float32Array(p.count * 3);
      for (let j = 0; j < p.count; j++) col.set(c, j * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.rotateY(a); geo.translate(topX, H - (dead ? 0.35 : 0), 0);
      return geo;
    };
    for (let i = 0; i < 12; i++) fronds.push(frond(i / 12 * Math.PI * 2 + R() * 0.3, 0.75, 0.35 + R() * 0.2, 3.4, false)); // upper, rising
    for (let i = 0; i < 12; i++) fronds.push(frond((i + 0.5) / 12 * Math.PI * 2 + R() * 0.3, 0.25, 0.75 + R() * 0.3, 3.7, false)); // middle, arching
    for (let i = 0; i < 9; i++) fronds.push(frond(i / 9 * Math.PI * 2 + R() * 0.4, -1.4, 0.1, 2.4, true)); // dry skirt hanging down
    M.frond.vertexColors = true; M.frond.needsUpdate = true;
    const ptG = merge(ptrunk), frG = merge(fronds);
    this.palmGeo = { ptG, frG }; // reused by the OpenStreetMap neighbourhood
    const pl = this.palmSpots;
    const ptIM = new THREE.InstancedMesh(ptG, M.palm, pl.length), frIM = new THREE.InstancedMesh(frG, M.frond, pl.length);
    pl.forEach(([x, z, s], i) => {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, this.groundAt(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6.28, 0)), new THREE.Vector3(s, s * (0.8 + R() * 0.5), s));
      ptIM.setMatrixAt(i, m); frIM.setMatrixAt(i, m);
      this.colliders.push({ x0: x - 0.25, z0: z - 0.25, x1: x + 0.25, z1: z + 0.25, on: true });
    });
    for (const im of [ptIM, frIM]) { im.castShadow = true; im.receiveShadow = true; this.scene.add(im); }
    this.noAO.push(frIM);
    this.makeGrass();
  }

  // break up the photo texture's repeat: large soft patches of lusher / drier / trodden lawn in world space
  lawnVariation(mat, ox, oz) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uOff = { value: new THREE.Vector2(ox, oz) };
      sh.fragmentShader = 'uniform vec2 uOff;\nfloat lh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat ln(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lh(i), lh(i + vec2(1, 0)), f.x), mix(lh(i + vec2(0, 1)), lh(i + vec2(1, 1)), f.x), f.y); }\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 w = vMapUv * 2.2 + uOff;
          float a = ln(w * 0.11) * 0.6 + ln(w * 0.37) * 0.3 + ln(w * 1.3) * 0.1;
          float dry = smoothstep(0.55, 0.8, ln(w * 0.07 + 7.3));
          diffuseColor.rgb *= mix(0.78, 1.12, a);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.05, 0.7), dry * 0.55); }`);
    };
    mat.customProgramCacheKey = () => 'lawn';
  }
  makeGrass() {
    // A field of grass clumps that travels with the player; blades only appear on lawn patches.
    const Q = this.Q, R = rnd(5);
    const S = Q.grass > 20000 ? 36 : 26;
    const rects = this.grassPatches.map(([x, z, hw, hd]) => new THREE.Vector4(x - hw, z - hd, x + hw, z + hd));
    for (const [x, z, hw, hd] of this.grassPatches) {
      const g = this.mesh(planeM(hw * 2, hd * 2), this.grassGroundMat ||= (() => {
        const m = this.M.lawn.clone();
        // ragged, soft lawn edges blending into the dirt instead of a hard rectangle
        const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), img = c.createImageData(N, N);
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          const u = x / N, v = y / N, e = Math.min(u, 1 - u, v, 1 - v);
          const a = Math.max(0, Math.min(1, (e - 0.01 + (fbm(u, v, 9, 3, 61) - 0.5) * 0.09) / 0.07));
          const i = (y * N + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = 255 * a; img.data[i + 3] = 255;
        }
        c.putImageData(img, 0, 0); m.alphaMap = new THREE.CanvasTexture(cv); m.transparent = true; m.depthWrite = false;
        return m;
      })(), { cast: false });
      // the plane's UVs are in metres: give each patch its own alpha transform so the edge mask spans it once
      g.material = g.material.clone(); g.material.alphaMap = g.material.alphaMap.clone(); this.lawnVariation(g.material, x, z); g.material.alphaMap.repeat.set(1 / (hw * 2), 1 / (hd * 2)); g.material.alphaMap.needsUpdate = true;
      g.position.set(x, G + 0.006, z);
    }
    const blades = [];
    for (let k = 0; k < 10; k++) {
      const h = 0.045 + R() * 0.05, w = 0.006 + R() * 0.004, bend = 0.008 + R() * 0.02; // mown lawn: short, fine blades
      const g = new THREE.BufferGeometry();
      const v = [-w, 0, 0, w, 0, 0, -w * 0.6, h * 0.55, bend * 0.4, w * 0.6, h * 0.55, bend * 0.4, 0, h, bend];
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const n = []; for (let i = 0; i < 5; i++) n.push(0, 1, 0.25);
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 0.55, 1, 0.55, 0.5, 1], 2));
      g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
      g.rotateY(R() * Math.PI * 2);
      g.translate((R() - 0.5) * 0.34, 0, (R() - 0.5) * 0.34);
      blades.push(g.toNonIndexed());
    }
    const clump = mergeGeometries(blades);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide });
    const uni = { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uSize: { value: S }, uRects: { value: rects.length ? rects : [new THREE.Vector4()] }, uCount: { value: rects.length } };
    this.grassUniforms = uni;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni); this.windAnim.push(sh);
      sh.vertexShader = `uniform float uTime; uniform vec3 uCenter; uniform float uSize; uniform vec4 uRects[${Math.max(1, rects.length)}]; uniform int uCount; varying float vH;
        float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      ` + sh.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vH = uv.y;
        vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        vec2 wp = uCenter.xz + mod(ip.xz - uCenter.xz + uSize * 0.5, uSize) - uSize * 0.5;
        float on = 0.0;
        for (int i = 0; i < ${Math.max(1, rects.length)}; i++) { if (i >= uCount) break; vec4 r = uRects[i]; float e = min(min(wp.x - r.x, r.z - wp.x), min(wp.y - r.y, r.w - wp.y)); on = max(on, smoothstep(0.0, 2.2, e + (gh(floor(wp * 3.0)) - 0.5) * 1.6)); }
        float d = length(wp - uCenter.xz);
        float fade = smoothstep(uSize * 0.5, uSize * 0.5 - 6.0, d);
        float rnd = gh(floor(wp * 7.0));
        float pch = sin(wp.x * 0.31 + sin(wp.y * 0.23) * 2.0) * sin(wp.y * 0.27 + sin(wp.x * 0.19) * 2.0) + sin(wp.x * 1.3 + wp.y * 0.9) * 0.3;
        float sc = on * fade * (0.7 + rnd * 0.5) * (0.85 + 0.25 * smoothstep(-1.0, 0.6, pch)); // even mown carpet, slightly longer in patches
        float a = rnd * 6.2831;
        transformed = vec3(cos(a) * transformed.x - sin(a) * transformed.z, transformed.y, sin(a) * transformed.x + cos(a) * transformed.z) * sc;
        float wv = sin(uTime * 1.6 + wp.x * 0.35 + wp.y * 0.2) * 0.6 + sin(uTime * 3.3 + wp.x * 1.7 + wp.y) * 0.25;
        transformed.x += wv * 0.25 * transformed.y * transformed.y * 9.0;
        transformed.z += wv * 0.1 * transformed.y * transformed.y * 9.0;
        transformed.xz += wp - ip.xz;
      `);
      sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        diffuseColor.rgb *= mix(0.55, 1.0, vH);
      `);
    };
    const n = Q.grass;
    const im = new THREE.InstancedMesh(clump, mat, n);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      m.makeTranslation(R() * S, G, R() * S);
      im.setMatrixAt(i, m);
      const dry = R() * R() * R(), t = R();
      im.setColorAt(i, c.setRGB(0.10 + t * 0.04 + dry * 0.22, 0.20 + t * 0.06 + dry * 0.1, 0.045 + t * 0.02 + dry * 0.03));
    }
    im.receiveShadow = true; im.castShadow = false; im.frustumCulled = false;
    this.scene.add(im); this.noAO.push(im);
    this.updaters.push(() => {   // no lawn within reach of the travelling grass field: skip its 400k triangles
      const c = this.grassUniforms?.uCenter.value; if (!c) return; const h = S * 0.75;
      im.layers.mask = !this.indoor && rects.some((r) => c.x > r.x - h && c.x < r.z + h && c.z > r.y - h && c.z < r.w + h) ? 1 : 0;
    });
  }

  // ---------- cars ----------
  carTemplate(type = 'sedan') {
    this._carTpl ||= {};
    if (this._carTpl[type]) return this._carTpl[type];
    const P = CAR_TYPES[type];
    const { bodyG, wells, surfX } = this.loftCar(P);
    // a flat part hugging the curved nose/tail: spans z0..z1 at height y
    const hug = (w, h, d, z0, z1, y, sgn, out) => { const xa = surfX(z0, sgn), xb = surfX(z1, sgn); const g = boxM(d, h, Math.hypot(z1 - z0, xb - xa)); g.rotateY(Math.atan2(xb - xa, z1 - z0)); g.translate((xa + xb) / 2 + sgn * (out ?? -d * 0.3), y, (z0 + z1) / 2); return g; };
    const { L, W, wx, wr, bot: yb, beltR, hood, sideF, pillar } = P;
    const tires = [], rims = [], hubs = [];
    const tz = W - 0.025, rr = wr * 0.64; // wheels flush with the body sides
    for (const [x, z] of [[wx, tz], [wx, -tz], [-wx, tz], [-wx, -tz]]) {
      const side = Math.sign(z);
      const tr = new THREE.CylinderGeometry(wr, wr, 0.21, 28, 1, true); tr.rotateX(Math.PI / 2); tr.translate(x, wr, z); tires.push(tr);
      for (const o of [-0.105, 0.105]) { const r = new THREE.RingGeometry(rr, wr, 28); if (o * side < 0) r.rotateY(Math.PI); r.translate(x, wr, z + o); tires.push(r); }
      const rm = new THREE.CylinderGeometry(rr, rr, 0.17, 20); rm.rotateX(Math.PI / 2); rm.translate(x, wr, z - side * 0.01); rims.push(rm);
      const nsp = type === 'suv' ? 6 : 5;
      for (let k = 0; k < nsp; k++) { const sp = boxM(0.045, rr * 1.75, 0.03); sp.rotateZ(k * Math.PI * 2 / nsp); sp.translate(x, wr, z + side * 0.085); hubs.push(sp); }
      const hb = new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12); hb.rotateX(Math.PI / 2); hb.translate(x, wr, z + side * 0.09); hubs.push(hb);
    }
    const sz = W + 0.005, seamY = (yb + beltR) / 2 + 0.03, seamH = (beltR - yb) * 0.75;
    const bw = 2 * W - 0.22;
    const trim = [
      at(boxM(2 * wx - 0.95, 0.07, 0.03), 0, yb + 0.09, sz), at(boxM(2 * wx - 0.95, 0.07, 0.03), 0, yb + 0.09, -sz),
      hug(0, 0.1, 0.05, -W * 0.36, W * 0.36, yb + 0.27, 1),
      at(boxM(0.16, 0.1, 0.14), sideF, beltR + 0.06, W + 0.04), at(boxM(0.16, 0.1, 0.14), sideF, beltR + 0.06, -(W + 0.04)),
      at(boxM(0.012, seamH, 0.01), sideF, seamY, sz - 0.003), at(boxM(0.012, seamH, 0.01), pillar, seamY, sz - 0.003),
      at(boxM(0.012, seamH, 0.01), sideF, seamY, -(sz - 0.003)), at(boxM(0.012, seamH, 0.01), pillar, seamY, -(sz - 0.003)),
    ];
    // lower bumper lips and intakes following the rounded ends
    for (const sg of [1, -1]) for (let k = 0; k < 6; k++) { const z0 = -bw / 2 + bw * k / 6, z1 = z0 + bw / 6; trim.push(hug(0, 0.06, 0.05, z0, z1, yb + 0.03, sg)); }
    trim.push(hug(0, 0.07, 0.04, -W * 0.45, W * 0.45, yb + 0.12, 1));
    if (type === 'suv') { // roof rails and plastic wheel arches
      trim.push(at(boxM(1.9, 0.04, 0.04), -0.55, P.roof + 0.03, W * 0.62), at(boxM(1.9, 0.04, 0.04), -0.55, P.roof + 0.03, -W * 0.62));
      for (const x of [wx, -wx]) for (const s of [1, -1]) { const a = new THREE.RingGeometry(wr + 0.06, wr + 0.13, 20, 1, 0, Math.PI); if (s < 0) a.rotateY(Math.PI); a.translate(x, wr - 0.02, s * (W + 0.008)); trim.push(a); }
    }
    // windscreen wipers resting at the base of the windscreen
    for (const z of [0.05, -W * 0.5]) { const wp = boxM(0.025, 0.018, W * 0.55); wp.rotateY(0.12); wp.translate(P.wf0 - 0.06, beltR + 0.035, z); trim.push(wp); }
    const hY = beltR - 0.1;
    const handles = [pillar + 0.68, pillar - 0.62].flatMap((x) => [at(boxM(0.14, 0.025, 0.02), x, hY, sz), at(boxM(0.14, 0.025, 0.02), x, hY, -sz)]);
    const head = merge([hug(0, 0.08, 0.05, W * 0.42, W * 0.72, hood - 0.04, 1, 0.0), hug(0, 0.08, 0.05, -W * 0.72, -W * 0.42, hood - 0.04, 1, 0.0)]);
    const tail = merge([hug(0, 0.11, 0.05, W * 0.46, W * 0.78, beltR - 0.13, -1, 0.0), hug(0, 0.11, 0.05, -W * 0.78, -W * 0.46, beltR - 0.13, -1, 0.0)]);
    const plate = (sg, y) => { const g = new THREE.PlaneGeometry(0.52, 0.114); g.rotateY(sg * Math.PI / 2); g.translate(surfX(0.26, sg) + sg * 0.012, y, 0); return g; };
    trim.push(hug(0, 0.13, 0.02, -0.28, 0.28, yb + 0.14, 1), hug(0, 0.13, 0.02, -0.28, 0.28, yb + 0.27, -1));
    const plates = merge([plate(1, yb + 0.14), plate(-1, yb + 0.27)]);
    const under = at(boxM(2 * L - 0.5, 0.12, 2 * W - 0.22), 0, yb - 0.01, 0);
    const shadow = new THREE.PlaneGeometry(2 * L + 0.1, 2 * W + 0.28); shadow.rotateX(-Math.PI / 2); shadow.translate(0, 0.015, 0);
    return (this._carTpl[type] = { bodyG, wells, tires: merge(tires), rims: merge(rims), hubs: merge(hubs), trim: merge(trim), handles: merge(handles), head, tail, plates, under, shadow });
  }
  // Smooth car body: cross-sections lofted along the length. Windows are painted by the shader.
  loftCar(P) {
    const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const { L } = P, NX = 56, NP = 22;
    const belt = (x) => P.hood + (P.beltR - P.hood) * ss(L, L - 1.1, x);
    const top = (x) => {
      const b = belt(x);
      const up = ss(P.wf0, P.wf1, x) * (1 - ss(P.wb0, P.wb1, x));
      return b + 0.02 + up * (P.roof - b - 0.02);
    };
    const bot = (x) => P.bot + 0.07 * ss(L - 0.45, L, x) + 0.09 * ss(-(L - 0.4), -L, x);
    const halfW = (x) => P.W * (1 - 0.22 * Math.pow(Math.abs(x) / (L + 0.05), 5));
    const prof = (x) => { // half profile from bottom centre to top centre, (z, y)
      const yb = bot(x), yB = belt(x), yt = top(x), w = halfW(x), wt = w * 0.8;
      const cab = yt - yB > 0.1;
      return [[0, yb], [w * 0.8, yb], [w * 0.97, yb + 0.06], [w, yb + 0.16], [w, (yb + yB) / 2], [w * 0.995, yB - 0.08], [w * 0.97, yB - 0.01],
        [cab ? w * 0.9 : w * 0.88, yB + 0.015], [cab ? wt * 1.0 : w * 0.72, cab ? yB + 0.05 : yB + 0.02], [cab ? wt * 0.94 : w * 0.45, cab ? yt - 0.12 : yt],
        [cab ? wt * 0.8 : w * 0.2, yt - (cab ? 0.02 : 0)], [0, yt]];
    };
    const rows = [], xs = [];
    for (let i = 0; i <= NX; i++) xs.push(-L + (2 * L) * (0.5 - 0.5 * Math.cos(Math.PI * i / NX)));
    xs.forEach((x) => {
      const half = prof(x);
      const seg = []; let tot = 0;
      for (let k = 1; k < half.length; k++) { const d = Math.hypot(half[k][0] - half[k - 1][0], half[k][1] - half[k - 1][1]); seg.push(d); tot += d; }
      const pts = [];
      for (let k = 0; k <= NP; k++) {
        let d = tot * k / NP, m = 0; while (m < seg.length - 1 && d > seg[m]) { d -= seg[m]; m++; }
        const t = Math.min(1, d / seg[m]);
        pts.push([half[m][0] + (half[m + 1][0] - half[m][0]) * t, half[m][1] + (half[m + 1][1] - half[m][1]) * t]);
      }
      const e = Math.abs(x) / L, pinch = 1 - 0.38 * Math.pow(Math.max(0, (e - 0.94) / 0.06), 2);
      const full = [];
      for (let k = NP; k >= 0; k--) full.push([-pts[k][0] * pinch, pts[k][1]]);
      for (let k = 1; k <= NP; k++) full.push([pts[k][0] * pinch, pts[k][1]]);
      rows.push(full.map(([z, y]) => [x, y, z]));
    });
    const NR = rows[0].length, verts = [], idx = [];
    rows.forEach((r) => r.forEach((p) => verts.push(...p)));
    for (let i = 0; i < NX; i++) for (let k = 0; k < NR - 1; k++) {
      const a = i * NR + k, b = (i + 1) * NR + k, c = b + 1, d = a + 1;
      idx.push(a, b, c, a, c, d);
    }
    // close the nose and tail with fans to the section centroid (both windings: cheap and safe)
    for (const i of [0, NX]) {
      let cy = 0, cz = 0; rows[i].forEach((p) => { cy += p[1]; cz += p[2]; });
      const ci = verts.length / 3; verts.push(xs[i], cy / NR, cz / NR);
      for (let k = 0; k < NR - 1; k++) { const a = i * NR + k; idx.push(a, a + 1, ci, a + 1, a, ci); }
    }
    const bodyG = new THREE.BufferGeometry();
    bodyG.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    bodyG.setIndex(idx); bodyG.computeVertexNormals();
    bodyG.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((verts.length / 3) * 2), 2));
    const wells = [];
    for (const wx of [P.wx, -P.wx]) for (const sd of [1, -1]) {
      const c = new THREE.CircleGeometry(P.wr + 0.035, 24, 0, Math.PI); if (sd < 0) c.rotateY(Math.PI); c.translate(wx, P.wr - 0.02, sd * (halfW(wx) + 0.003)); wells.push(c);
    }
    // x of the body surface (front if sgn>0) at lateral offset z, around bumper/lamp height
    const surfX = (z, sgn = 1) => { for (let x = L; x > 0; x -= 0.004) { const e = x / L, pinch = 1 - 0.38 * Math.pow(Math.max(0, (e - 0.94) / 0.06), 2); if (halfW(x) * 0.97 * pinch >= Math.abs(z)) return sgn * x; } return 0; };
    return { bodyG, wells: merge(wells), surfX };
  }
  carMat(color, type = 'sedan') {
    this._carMats ||= {};
    const key = color + type;
    if (this._carMats[key]) return this._carMats[key];
    const P = CAR_TYPES[type], f = (v) => v.toFixed(4);
    // solid paints (white, red, beige) are dielectric; greys, silvers and dark blues are metallic flake paints
    const c = new THREE.Color(color), hsl = c.getHSL({}), metallic = hsl.s < 0.25 && hsl.l > 0.12 && hsl.l < 0.85 || (hsl.h > 0.55 && hsl.h < 0.7);
    if (hsl.l > 0.85) c.multiplyScalar(0.86); // real white paint is ~0.8 albedo, not paper white
    const m = new THREE.MeshPhysicalMaterial({ color: c, metalness: metallic ? 0.65 : 0.0, roughness: metallic ? 0.38 : 0.42, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.25 });
    // windows are painted procedurally in object space so their edges stay crisp and smooth
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 vObj; varying vec3 vObjN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj = position; vObjN = normal;');
      sh.fragmentShader = `varying vec3 vObj; varying vec3 vObjN;
        float S(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
        float gTrim = 0.0;
        float winMask() {
          float x = vObj.x, y = vObj.y, z = vObj.z;
          if (abs(x) > ${f(P.L - 0.02)}) return 0.0;
          float b = ${f(P.hood)} + ${f(P.beltR - P.hood)} * S(${f(P.L)}, ${f(P.L - 1.1)}, x);
          float t = b + 0.02 + S(${f(P.wf0)}, ${f(P.wf1)}, x) * (1.0 - S(${f(P.wb0)}, ${f(P.wb1)}, x)) * (${f(P.roof)} - b - 0.02);
          float wt = 0.8 * ${f(P.W)} * (1.0 - 0.22 * pow(abs(x) / ${f(P.L + 0.05)}, 5.0));
          float e = 0.006, m;
          if (abs(vObjN.z) > 0.55) { // side glass: a band below the roof line, between the A and C pillars
            if (t - b < 0.15) return 0.0;
            m = S(b + 0.06, b + 0.06 + e, y) * S(t - 0.075, t - 0.081, y);
            m *= S(${f(P.sideF)}, ${f(P.sideF - 0.006)}, x) * S(${f(P.sideB)}, ${f(P.sideB + 0.006)}, x);
            // black B-pillar and a thin black seal around the side glass
            float pil = 1.0 - S(0.05, 0.056, abs(x - ${f(P.pillar)}));
            float seal = m * (1.0 - S(b + 0.075, b + 0.085, y) * S(t - 0.088, t - 0.098, y) * S(${f(P.sideF - 0.012)}, ${f(P.sideF - 0.02)}, x) * S(${f(P.sideB + 0.012)}, ${f(P.sideB + 0.02)}, x));
            gTrim = max(m * pil, seal);
            m *= 1.0 - pil;
          } else { // windscreen and rear screen: the sloped spans of the roof line, inside the pillars
            float fw = S(${f(P.wf0 - 0.04)}, ${f(P.wf0 - 0.046)}, x) * S(${f(P.wf1 + 0.035)}, ${f(P.wf1 + 0.029)}, x);
            float rw = S(${f(P.wb0 - 0.035)}, ${f(P.wb0 - 0.041)}, x) * S(${f(P.wb1 + 0.03)}, ${f(P.wb1 + 0.024)}, x);
            m = max(fw, rw) * S(b + 0.05, b + 0.056, y) * S(wt * 0.8, wt * 0.8 - e, abs(z));
            // black ceramic frit band around the screen edge
            gTrim = max(fw, rw) * S(b + 0.03, b + 0.036, y) * S(wt * 0.86, wt * 0.86 - e, abs(z)) * (1.0 - m);
          }
          return m;
        }
      ` + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n float dust = (1.0 - smoothstep(0.25, 0.62, vObj.y)) * 0.45; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.38, 0.32) * 0.8, dust * smoothstep(0.3, 0.9, dot(diffuseColor.rgb, vec3(0.33))));\n float wm = winMask(); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.014, 0.016), max(wm, gTrim)); wm = max(wm, gTrim * 0.6);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.06, wm);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 0.0, wm);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= 1.0 - wm * 0.85; material.specularF90 = mix(material.specularF90, 0.45, wm);');
    };
    m.customProgramCacheKey = () => 'carpaint-' + type;
    return (this._carMats[key] = m);
  }
  carType(R) { const r = R(); return r < 0.48 ? 'sedan' : r < 0.8 ? 'hatch' : 'suv'; }
  makeCar(color, parked = false, type = 'sedan') {
    const t = this.carTemplate(type), M = this.M, g = new THREE.Group();
    const add = (geo, m, cast = true) => { const x = new THREE.Mesh(geo, m); x.castShadow = cast; x.receiveShadow = true; g.add(x); return x; };
    add(t.bodyG, this.carMat(color, type)); add(t.tires, M.rubber); add(t.rims, M.alloy); add(t.hubs, M.alloyDark); add(t.trim, M.plastic); add(t.handles, M.chrome, false);
    add(t.wells, M.black, false); add(t.head, parked ? M.headOff : M.headlight, false); add(t.tail, parked ? M.tailOff : M.taillight, false); add(t.plates, M.plates[(this._plateK = ((this._plateK || 0) + 1) % M.plates.length)], false); add(t.under, M.black, false);
    this._shadowMat ||= new THREE.MeshBasicMaterial({ map: this.blobTex(), transparent: true, depthWrite: false, opacity: 0.85 });
    add(t.shadow, this._shadowMat, false).receiveShadow = false;
    this.scene.add(g); return g;
  }
  blobTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv);
  }
  carColor(R) {
    const pal = [0xf0f0ee, 0xf0f0ee, 0xb8bcc0, 0xa9adb1, 0x7d8186, 0x55595e, 0x2a2c30, 0x111214, 0x1d2f4f, 0x2c4a6e, 0x7a1515, 0x9b8c74, 0x4a4f3c, 0x6e2a2a, 0x2f3d33];
    return pal[Math.floor(R() * pal.length)];
  }
  makeParkedCars() {
    const R = rnd(42);
    for (const [x, z, ry] of this.parked) {
      if (Math.abs(x) > 130 || Math.abs(z) > 130) continue;
      if (Math.hypot(x - MYCAR.x, z - MYCAR.z) < 9) continue; // keep the player's own spot free
      if (Math.abs(x - GAS.x) < 13 && Math.abs(z - (GAS.z - 12.5)) < 3) continue; // station driveway
      const c = this.makeCar(this.carColor(R), true, this.carType(R));
      c.position.set(x, 0, z); c.rotation.y = ry;
      const along = Math.abs(Math.cos(ry)) > 0.5; // length along x
      if (along) this.box(x - 2.3, z - 0.95, x + 2.3, z + 0.95); else this.box(x - 0.95, z - 2.3, x + 0.95, z + 2.3);
    }
  }

  // the player's own car: parked by the front path, drivable (main.js runs the physics)
  makeMyCar() {
    const g = this.makeCar(0x2c4a6e, true, 'hatch');
    g.position.set(MYCAR.x, 0, MYCAR.z); g.rotation.y = MYCAR.ry;
    const M = this.M, my = { g, speed: 0, driving: false };
    my.head = g.children.find((c) => c.material === M.headOff);
    my.tail = g.children.find((c) => c.material === M.tailOff);
    my.setLights = (on, brake) => {
      if (my.head) my.head.material = on ? M.headlight : M.headOff;
      if (my.tail) my.tail.material = on || brake ? M.taillight : M.tailOff;
    };
    const act = { label: () => 'לנהוג ברכב שלך', run: () => this.onDrive?.() };
    g.children.forEach((c) => { if (c.isMesh && c.material !== this._shadowMat) { c.userData.action = act; this.interact.push(c); } });
    this.myCar = my;
  }

  buildTraffic() {
    const R = rnd(7);
    const loops = [[0, 0], [80, 0], [-80, 0], [0, 80], [0, -80], [80, 80], [-80, -80]];
    const n = this.Q.cars;
    for (let i = 0; i < n; i++) {
      const [bx, bz] = loops[i % loops.length];
      const o = 40 - 1.75, rr = 7;
      // clockwise around the block so it's on the car's right (right-hand traffic)
      const corners = [[bx - o, bz - o], [bx + o, bz - o], [bx + o, bz + o], [bx - o, bz + o]];
      const path = [];
      for (let k = 0; k < 4; k++) {
        const a = corners[k], b = corners[(k + 1) % 4], c = corners[(k + 2) % 4];
        const dx = Math.sign(b[0] - a[0]), dz = Math.sign(b[1] - a[1]);
        const ex = Math.sign(c[0] - b[0]), ez = Math.sign(c[1] - b[1]);
        path.push([a[0] + dx * rr, a[1] + dz * rr]);
        for (let s = 0; s <= 6; s++) {
          const t = s / 6;
          const p0 = [b[0] - dx * rr, b[1] - dz * rr], p2 = [b[0] + ex * rr, b[1] + ez * rr];
          const x = (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * b[0] + t * t * p2[0];
          const z = (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * b[1] + t * t * p2[1];
          path.push([x, z]);
        }
      }
      const lens = [0]; for (let k = 1; k <= path.length; k++) { const a = path[k - 1], b = path[k % path.length]; lens.push(lens[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
      const g = this.makeCar(this.carColor(R), false, this.carType(R));
      const car = { g, path, lens, total: lens[lens.length - 1], d: R() * lens[lens.length - 1], v: 0, vmax: 8 + R() * 4, hdg: new THREE.Vector2(), stopT: 0 };
      this.cars.push(car);
    }
  }
  carPos(c, d) {
    d = ((d % c.total) + c.total) % c.total;
    let k = 0; while (c.lens[k + 1] < d) k++;
    const a = c.path[k], b = c.path[(k + 1) % c.path.length];
    const t = (d - c.lens[k]) / (c.lens[k + 1] - c.lens[k]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  updateCars(dt, player) {
    for (const c of this.cars) {
      const [x, z] = this.carPos(c, c.d);
      const [x2, z2] = this.carPos(c, c.d + 2);
      const hx = x2 - x, hz = z2 - z, hl = Math.hypot(hx, hz) || 1;
      c.hdg.set(hx / hl, hz / hl);
      // look ahead for obstacles (player, other cars)
      let block = 99;
      const check = (ox, oz, rad) => {
        const rx = ox - x, rz = oz - z;
        const fwd = rx * c.hdg.x + rz * c.hdg.y, lat = Math.abs(-rx * c.hdg.y + rz * c.hdg.x);
        if (fwd > 0 && fwd < 14 && lat < rad) block = Math.min(block, fwd);
      };
      check(player.x, player.z, 1.6);
      for (const o of this.cars) if (o !== c) check(o.g.position.x, o.g.position.z, 1.3);
      if (this.myCar && !this.myCar.driving) check(this.myCar.g.position.x, this.myCar.g.position.z, 1.3);
      const target = block < 6 ? 0 : block < 14 ? c.vmax * (block - 6) / 8 : c.vmax;
      c.v += Math.max(-9 * dt, Math.min(2.2 * dt, target - c.v));
      c.d += c.v * dt;
      c.g.position.set(x, 0, z);
      c.g.rotation.y = Math.atan2(-c.hdg.y, c.hdg.x);
      c.speed = c.v;
    }
  }

  // ---------- people ----------
  // One continuous, skinned body per pedestrian: rings of vertices along a skeleton, weighted across
  // the joints so shoulders, elbows, hips and knees bend smoothly with no visible seams. Clothes are
  // vertex colours on the same skin, so each person is a single draw call plus head details.
  makePerson(R) {
    const pick = (a) => a[Math.floor(R() * a.length)];
    const female = R() < 0.5;
    const C = (h) => new THREE.Color(h);
    const skin = C(pick([0xe8c4a8, 0xd6a988, 0xb58060, 0x8a5a3c, 0xf1d2bc, 0xc89878])).multiplyScalar(0.84); // real skin albedo is well below paper white
    const shirt = C(pick([0xffffff, 0xf2f0ea, 0x2a3d5c, 0x222222, 0x8d2b2b, 0x6b7f5a, 0xc9b59a, 0x5a6b7a, 0xd8a24a, 0x9fb7c9, 0x7a4a6a]));
    const pants = C(pick([0x1f2a3a, 0x2b2b2b, 0x6a5a48, 0x3b4b63, 0xbdb5a5, 0x4f6b8a, 0x2f3b2c]));
    const shoeC = C(pick([0x1b1b1b, 0xf0f0f0, 0x5a4030, 0x2a3d5c]));
    const hairC = pick([0x1a1410, 0x2e2018, 0x5a4030, 0x888076, 0x9a6a3a, 0x0e0c0a]);
    const shortSleeve = R() < 0.65, shorts = R() < (female ? 0.2 : 0.4), skirt = female && !shorts && R() < 0.35;
    const skirtC = C(pick([0x2b2b2b, 0x6a3b5a, 0x3b4b63, 0xc9a46a]));
    const sw = female ? 0.165 : 0.195, ww = female ? 0.115 : 0.145, hw = female ? 0.17 : 0.155, cz = female ? 0.1 : 0.115;
    // skeleton (absolute rest positions)
    const ax = sw + 0.025;
    const B = {
      root: [null, 0, 0, 0], hips: ['root', 0, 0.95, 0], spine: ['hips', 0, 1.15, 0], chest: ['spine', 0, 1.36, 0], neck: ['chest', 0, 1.52, 0], head: ['neck', 0, 1.62, 0],
      upL: ['chest', -ax, 1.46, 0], foreL: ['upL', -ax - 0.02, 1.18, 0], handL: ['foreL', -ax - 0.03, 0.92, 0],
      upR: ['chest', ax, 1.46, 0], foreR: ['upR', ax + 0.02, 1.18, 0], handR: ['foreR', ax + 0.03, 0.92, 0],
      thL: ['hips', -0.088, 0.92, 0], shL: ['thL', -0.092, 0.49, 0], ftL: ['shL', -0.095, 0.07, 0],
      thR: ['hips', 0.088, 0.92, 0], shR: ['thR', 0.092, 0.49, 0], ftR: ['shR', 0.095, 0.07, 0],
    };
    const names = Object.keys(B), bones = {}, idx = {};
    names.forEach((n, i) => { const b = new THREE.Bone(); bones[n] = b; idx[n] = i; const [par, x, y, z] = B[n]; if (par) { const P = B[par]; b.position.set(x - P[1], y - P[2], z - P[3]); bones[par].add(b); } });
    // tubes: rings [y, x, rx, rz, colour, boneA, boneB, t, zOff]
    const pos = [], col = [], si = [], sw4 = [], index = [], uvs = [];
    const tube = (rings0, capTop = true, capBot = true) => {
      // a colour change gets a doubled ring so clothing edges (sleeves, hems) stay crisp instead of blending
      const rings = [];
      rings0.forEach((r, i) => { if (i && r[4] !== rings0[i - 1][4]) { const d = r.slice(); d[4] = rings0[i - 1][4]; d[0] += 0.004; rings.push(d); } rings.push(r); });
      const N = 14, base = pos.length / 3;
      for (const [y, x, rx, rz, c, a, b, t, zo = 0] of rings) for (let k = 0; k < N; k++) {
        const ang = k / N * Math.PI * 2, cxk = Math.cos(ang);
        // occlusion: limb sides that face the body, and the torso flanks under the arms, are darker
        const ao = x ? 1 - 0.22 * Math.max(0, -Math.sign(x) * cxk) : 1 - 0.12 * Math.pow(Math.abs(cxk), 3) * (y > 1.0 && y < 1.45 ? 1 : 0.3);
        pos.push(x + cxk * rx, y, zo + Math.sin(ang) * rz); col.push(c.r * ao, c.g * ao, c.b * ao); uvs.push(k / N, y * 2.2);
        si.push(idx[a], idx[b], 0, 0); sw4.push(1 - t, t, 0, 0);
      }
      for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < N; k++) {
        const a = base + r * N + k, b = base + r * N + (k + 1) % N, c = a + N, d = b + N;
        index.push(a, c, b, b, c, d);
      }
      const cap = (r, up) => { const ci = pos.length / 3, [y, x, , , c, a, b, t, zo = 0] = rings[r]; pos.push(x, y, zo); col.push(c.r, c.g, c.b); uvs.push(0.5, y * 2.2); si.push(idx[a], idx[b], 0, 0); sw4.push(1 - t, t, 0, 0);
        for (let k = 0; k < N; k++) { const p = base + r * N + k, q = base + r * N + (k + 1) % N; if (up) index.push(ci, q, p); else index.push(ci, p, q); } };
      if (capTop) cap(0, true); if (capBot) cap(rings.length - 1, false);
    };
    const sh = shirt, sk = skin, pa = skirt ? skirtC : pants;
    // torso: neck → shoulders → chest → waist → hips (top to bottom)
    tube([
      [1.6, 0, 0.045, 0.048, sk, 'neck', 'head', 0.5, 0.0], [1.53, 0, 0.052, 0.054, sk, 'neck', 'neck', 0, 0.0],
      [1.5, 0, 0.12, 0.075, sh, 'chest', 'neck', 0.2], [1.47, 0, sw * 0.95, 0.095, sh, 'chest', 'chest', 0], [1.4, 0, sw, cz, sh, 'chest', 'chest', 0, female ? 0.012 : 0],
      [1.3, 0, sw * 0.9, cz * 0.98, sh, 'chest', 'spine', 0.4, female ? 0.01 : 0], [1.18, 0, ww * 1.02, cz * 0.86, sh, 'spine', 'spine', 0], [1.08, 0, ww * 1.04, cz * 0.86, sh, 'spine', 'hips', 0.6],
      [1.04, 0, ww * 1.07, cz * 0.88, pa, 'hips', 'hips', 0], [0.96, 0, hw, cz * 1.0, pa, 'hips', 'hips', 0, -0.008], [0.88, 0, hw * 0.88, cz * 0.92, pa, 'hips', 'hips', 0, -0.01],
    ], true, true);
    // legs (thigh → knee → calf → ankle)
    for (const s of [-1, 1]) {
      const th = s < 0 ? 'thL' : 'thR', sn = s < 0 ? 'shL' : 'shR', ft = s < 0 ? 'ftL' : 'ftR';
      const up = skirt ? sk : pants, lo = shorts || skirt ? sk : pants, x0 = s * 0.088, x1 = s * 0.095;
      const cut = shorts ? up : lo;
      tube([
        [0.96, x0, 0.085, 0.088, up, th, 'hips', 0.3], [0.85, x0, 0.083, 0.085, up, th, th, 0], [0.68, s * 0.09, 0.07, 0.072, shorts ? up : lo, th, th, 0],
        [0.6, s * 0.091, 0.062, 0.064, cut, th, th, 0], [0.5, s * 0.092, 0.053, 0.056, lo, th, sn, 0.5], [0.38, s * 0.093, 0.056, 0.06, lo, sn, sn, 0, -0.008],
        [0.2, s * 0.094, 0.042, 0.045, lo, sn, sn, 0], [0.09, x1, 0.035, 0.037, lo, sn, ft, 0.5],
      ], false, true);
    }
    // arms (shoulder → elbow → wrist → hand)
    for (const s of [-1, 1]) {
      const u = s < 0 ? 'upL' : 'upR', f = s < 0 ? 'foreL' : 'foreR', h = s < 0 ? 'handL' : 'handR';
      const sl = shortSleeve ? sk : sh;
      tube([
        [1.49, s * ax * 0.95, 0.06, 0.062, sh, u, 'chest', 0.35], [1.4, s * ax, 0.058, 0.058, sh, u, u, 0], [1.31, s * (ax + 0.005), 0.05, 0.052, shortSleeve ? sh : sl, u, u, 0],
        [1.29, s * (ax + 0.006), 0.044, 0.046, sl, u, u, 0], [1.18, s * (ax + 0.02), 0.039, 0.041, sl, u, f, 0.5], [1.06, s * (ax + 0.025), 0.039, 0.041, sl, f, f, 0],
        [0.95, s * (ax + 0.03), 0.028, 0.032, sk, f, h, 0.4], [0.89, s * (ax + 0.031), 0.021, 0.042, sk, h, h, 0], [0.84, s * (ax + 0.032), 0.019, 0.044, sk, h, h, 0], [0.79, s * (ax + 0.033), 0.015, 0.036, sk, h, h, 0], [0.765, s * (ax + 0.033), 0.009, 0.022, sk, h, h, 0],
      ], false, true);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw4, 4));
    geo.setIndex(index); geo.computeVertexNormals();
    this._personMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, normalMap: this.T.cloth.normalMap, normalScale: new THREE.Vector2(0.9, 0.9) });
    const body = new THREE.SkinnedMesh(geo, this._personMat);
    body.add(bones.root); body.bind(new THREE.Skeleton(names.map((n) => bones[n])));
    body.castShadow = true; body.receiveShadow = true; body.frustumCulled = false;
    const g = new THREE.Group(); g.add(body);
    { const hgt = (female ? 0.92 : 0.98) + R() * 0.1, build = 0.9 + R() * 0.28; g.scale.set(hgt * build, hgt, hgt * (0.95 + (build - 0.9) * 0.8)); }
    // head details, rigid on the head bone (head bone sits at y 1.62)
    const m = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const mSkin = m(skin.getHex(), 0.55), mHair = m(hairC, 0.6); mHair.map = this.T.hair.map; mHair.normalMap = this.T.hair.normalMap; mHair.roughnessMap = this.T.hair.roughnessMap; mHair.roughness = 1;
    const hp = (geo2, mat, x, y, z) => { const p = new THREE.Mesh(geo2, mat); p.position.set(x, y - 1.62, z); p.castShadow = true; bones.head.add(p); return p; };
    // head: an egg with a narrower jaw and chin, its face painted on (eyes, brows, lips, shading)
    this._headGeo ||= (() => {
      const hg = new THREE.SphereGeometry(0.098, 28, 20), q = hg.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const y = q.getY(i) / 0.098, front = Math.max(0, q.getZ(i) / 0.098);
        const jaw = y < 0 ? 1 - 0.28 * Math.pow(-y, 1.3) : 1 - 0.06 * y * y;
        q.setX(i, q.getX(i) * jaw); q.setZ(i, q.getZ(i) * (y < -0.4 ? 1 - 0.18 * (-y - 0.4) * (1 - front) : 1));
        if (y < -0.55) q.setY(i, q.getY(i) * (1 + (-y - 0.55) * 0.18)); // chin a little lower
      }
      hg.computeVertexNormals(); return hg;
    })();
    const mFace = m(0xffffff, 0.55); mFace.map = this.faceTexture(skin, hairC, female, R);
    const head = hp(this._headGeo, mFace, 0, 1.71, 0); head.scale.set(0.86, 1.1, 0.98);
    const nose = hp(this._noseGeo ||= (() => { const ng = new THREE.ConeGeometry(0.013, 0.036, 4); ng.rotateY(Math.PI / 4); ng.scale(0.8, 1, 0.75); return ng; })(), mSkin, 0, 1.692, 0.088); nose.rotation.x = Math.PI / 2 - 0.35;
    for (const ex of [-0.088, 0.088]) hp(new THREE.SphereGeometry(0.02, 8, 6), mSkin, ex, 1.705, 0).scale.set(0.5, 1, 1);
    const style = female ? pick(['long', 'long', 'pony', 'bob']) : pick(['short', 'short', 'short', 'bald', 'curly']);
    if (style !== 'bald') {
      // hair cap with a real hairline: high over the forehead, down over the ears and the nape
      const key = style === 'curly' ? 'c' : female ? 'f' : 'm';
      this._hairGeo ||= {};
      const hg = this._hairGeo[key] ||= (() => {
        const r = style === 'curly' ? 0.11 : 0.103, g2 = new THREE.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI * (female ? 0.66 : 0.6)), q = g2.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < q.count; i++) {
          v.fromBufferAttribute(q, i); const th = Math.acos(THREE.MathUtils.clamp(v.y / r, -1, 1)), ph = Math.atan2(v.z, -v.x);
          const front = Math.max(0, Math.sin(ph)), th2 = th * (1 - (female ? 0.5 : 0.56) * Math.pow(front, 1.4));
          q.setXYZ(i, -r * Math.cos(ph) * Math.sin(th2), r * Math.cos(th2), r * Math.sin(ph) * Math.sin(th2));
        }
        g2.computeVertexNormals(); return g2;
      })();
      hp(hg, mHair, 0, 1.722, -0.006).scale.set(0.92, 1.08, 1.03);
    }
    if (style === 'long') hp(new THREE.CapsuleGeometry(0.09, 0.2, 4, 10), mHair, 0, 1.6, -0.06).scale.set(1.05, 1, 0.5);
    if (style === 'bob') { const bob = hp(new THREE.CylinderGeometry(0.1, 0.112, 0.13, 16, 1, true, 1.05, Math.PI * 2 - 2.1), mHair, 0, 1.67, -0.012); bob.material = bob.material.clone(); bob.material.side = THREE.DoubleSide; } // open at the face
    if (style === 'pony') hp(new THREE.CapsuleGeometry(0.034, 0.15, 4, 8), mHair, 0, 1.64, -0.105).rotation.x = 0.35;
    if (!female && R() < 0.3) hp(new THREE.SphereGeometry(0.072, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), mHair, 0, 1.665, 0.028).scale.set(1.05, 0.75, 1);
    if (R() < 0.18) hp(new THREE.SphereGeometry(0.106, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), m(pick([0x1f2a3a, 0xc0392b, 0xf2f0ea, 0x2f3b2c])), 0, 1.735, 0);
    if (R() < 0.2) hp(new THREE.BoxGeometry(0.11, 0.025, 0.01), m(0x0c0c0c, 0.1), 0, 1.718, 0.098);
    if (R() < 0.3) { const bp = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.32, 0.12, 2, 0.03), m(pick([0x2b2b2b, 0x3b4b63, 0x8a5a3c, 0x6b7f5a]))); bp.position.set(0, 1.25 - 1.36, -0.17); bp.castShadow = true; bones.chest.add(bp); }
    let phone = false;
    if (R() < 0.2) { const ph = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.01), m(0x0e0e10, 0.2)); ph.position.set(0, -0.06, 0.04); bones.handR.add(ph); phone = true; }
    bones.upL.rotation.z = -0.06; bones.upR.rotation.z = 0.06;
    this._shoeGeo ||= new RoundedBoxGeometry(0.1, 0.075, 0.255, 2, 0.032);
    const mShoe = m(shoeC.getHex(), 0.5);
    for (const f of [bones.ftL, bones.ftR]) { const sh2 = new THREE.Mesh(this._shoeGeo, mShoe); sh2.position.set(0, -0.032, 0.05); sh2.castShadow = true; f.add(sh2); }
    // thumbs: a small capsule on the inner front edge of each hand
    this._thumbGeo ||= new THREE.CapsuleGeometry(0.0105, 0.032, 3, 6);
    for (const [hb, sx] of [[bones.handL, 1], [bones.handR, -1]]) { const th = new THREE.Mesh(this._thumbGeo, mSkin); th.position.set(sx * 0.008, -0.055, 0.034); th.rotation.set(-0.35, 0, sx * 0.25); hb.add(th); }
    bones.foreR.userData.phone = phone;
    this.scene.add(g);
    return { female, g, hips: bones.hips, spine: bones.spine, armL: bones.upL, armR: bones.upR, foreL: bones.foreL, foreR: bones.foreR, legL: bones.thL, legR: bones.thR, shinL: bones.shL, shinR: bones.shR, footL: bones.ftL, footR: bones.ftR, neck: bones.neck, head: bones.head };
  }
  faceTexture(skin, hairC, female, R) {
    const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), sk = '#' + skin.getHexString(), cx = W * 0.25;
    const shade = (k, a = 1) => { const c = skin.clone().multiplyScalar(k); return `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${a})`; };
    g.fillStyle = sk; g.fillRect(0, 0, W, H);
    const blob = (x, y, rx, ry, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(x, y); g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); g.translate(-x, -y); g.fillStyle = gr; g.beginPath(); g.arc(x, y, Math.max(rx, ry), 0, 7); g.fill(); g.restore(); };
    // soft modelling: warm cheeks, darker eye sockets, temples and under the jaw
    for (const sx of [-1, 1]) {
      blob(cx + sx * 34, H * 0.56, 18, 14, female ? 'rgba(205,110,100,0.28)' : 'rgba(190,105,90,0.18)');
      blob(cx + sx * 31, H * 0.465, 17, 10, shade(0.78, 0.55));
      blob(cx + sx * 62, H * 0.45, 22, 30, shade(0.88, 0.5));
    }
    blob(cx, H * 0.78, 60, 16, shade(0.75, 0.6));
    blob(cx, H * 0.56, 7, 18, shade(0.86, 0.45)); // nose bridge / side shading
    if (!female && R() < 0.45) blob(cx, H * 0.66, 50, 26, 'rgba(40,32,28,0.32)'); // stubble
    // eyes: almond whites, iris, lash line
    for (const sx of [-1, 1]) {
      const ex = cx + sx * 31, ey = H * 0.47;
      g.fillStyle = 'rgba(240,236,228,0.95)'; g.beginPath(); g.ellipse(ex, ey, 9, 3.6, 0, 0, 7); g.fill();
      g.fillStyle = '#' + new THREE.Color([0x3a2a1c, 0x2a1d14, 0x4a3a22, 0x3d5a4a, 0x40607a][Math.floor(R() * 5)]).getHexString();
      g.beginPath(); g.arc(ex + sx * 0.5, ey, 3.5, 0, 7); g.fill();
      g.fillStyle = '#0b0806'; g.beginPath(); g.arc(ex + sx * 0.5, ey, 1.5, 0, 7); g.fill();
      g.strokeStyle = 'rgba(25,18,14,0.9)'; g.lineWidth = female ? 2.2 : 1.6; g.beginPath(); g.ellipse(ex, ey, 9.5, 4, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      // brows
      g.strokeStyle = '#' + new THREE.Color(hairC).getHexString(); g.lineWidth = female ? 2.2 : 3.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(ex - sx * 10, ey - 9); g.quadraticCurveTo(ex, ey - 13, ex + sx * 11, ey - 9); g.stroke();
    }
    // mouth and nostrils
    g.fillStyle = female ? 'rgba(170,80,85,0.85)' : shade(0.72, 0.85);
    g.beginPath(); g.ellipse(cx, H * 0.655, 12, 2.6, 0, 0, 7); g.fill();
    g.strokeStyle = shade(0.45, 0.7); g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - 12, H * 0.655); g.quadraticCurveTo(cx, H * 0.662, cx + 12, H * 0.655); g.stroke();
    g.fillStyle = shade(0.5, 0.6); for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(cx + sx * 5, H * 0.6, 2.4, 1.4, 0, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  buildPeople() {
    const R = rnd(31);
    const blocks = [[0, 0], [80, 0], [0, 80], [-80, 0], [0, -80], [80, 80]];
    for (let i = 0; i < this.Q.people; i++) {
      const [bx, bz] = blocks[i % blocks.length];
      const o = BLOCK_HALF - (1.2 + R() * 1.0);
      const pts = [[bx - o, bz - o], [bx + o, bz - o], [bx + o, bz + o], [bx - o, bz + o]];
      if (R() < 0.5) pts.reverse();
      const p = this.makePerson(R);
      p.id = i; p.name = (p.female ? NAMES_F : NAMES_M)[i % (p.female ? NAMES_F : NAMES_M).length];
      // invisible capsule so the player can talk to them (E)
      this._hitMat ||= new THREE.MeshBasicMaterial({ visible: false });
      const hit = new THREE.Mesh(this._hitGeo ||= new THREE.CylinderGeometry(0.3, 0.3, 1.8, 6).translate(0, 0.9, 0), this._hitMat);
      p.g.add(hit); hit.userData.action = { label: () => `לדבר עם ${this.life.knows(p) ? p.name : 'השכן/ה'}`, run: () => { p.talkT = 7; this.life.talk(p); } };
      this.interact.push(hit);
      p.pts = pts; p.seg = Math.floor(R() * 4); p.t = R(); p.speed = 1.1 + R() * 0.5; p.phase = R() * 6;
      p.len = 2 * o; p.pause = 0;
      // temperament drives how they react to the player and to each other
      p.temper = ['friendly', 'friendly', 'grumpy', 'shy', 'busy', 'chatty', 'elder'][Math.floor(R() * 7)];
      if (p.temper === 'elder') p.speed = 0.65 + R() * 0.2; if (p.temper === 'busy') p.speed = 1.6 + R() * 0.3;
      p.cool = 0; p.side = 0; p.sideT = 0; p.wave = 0; p.look = 0; p.nightOwl = R() < 0.25;
      this.people.push(p);
    }
  }
  // a short speech bubble over a person's head
  say(p, text, sec = 2.5) {
    if (p.bubble) { p.g.remove(p.bubble); p.bubble.material.map.dispose(); p.bubble.material.dispose(); }
    const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = 'bold 40px Arial';
    let lines = [text];
    if (text.length > 24) { const m = text.length / 2; let cut = -1; for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (cut < 0 || Math.abs(i - m) < Math.abs(cut - m))) cut = i; if (cut > 0) lines = [text.slice(0, cut), text.slice(cut + 1)]; }
    const w = Math.min(1000, Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + 50), h = 24 + lines.length * 48; c.width = w; c.height = h;
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 30); g.fill();
    g.fillStyle = '#1b1b1b'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    lines.forEach((l, i) => g.fillText(l, w / 2, 14 + 24 + i * 48));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false }));
    sp.scale.set(0.34 * w / 72, 0.34 * h / 72, 1); sp.position.y = 2.05 + 0.17 * h / 72; sp.renderOrder = 5; p.g.add(sp); p.bubble = sp; p.bubbleT = sec;
  }
  updatePeople(dt, time, player) {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    // player speed (on foot or driving) from frame-to-frame motion
    const pp = this._pp || (this._pp = { x: player.x, z: player.z, v: 0 });
    const pv = Math.hypot(player.x - pp.x, player.z - pp.z) / Math.max(dt, 1e-3); pp.v += ((pv > 30 ? 0 : pv) - pp.v) * Math.min(1, dt * 6); pp.x = player.x; pp.z = player.z;
    const hour = this.life?.hour ?? 12, late = hour >= 23 || hour < 5.5;
    // now and then two passers-by who like to talk stop for a chat
    this._chatT = (this._chatT || 0) - dt;
    if (this._chatT <= 0) { this._chatT = 0.5;
      for (let i = 0; i < this.people.length; i++) for (let j = i + 1; j < this.people.length; j++) {
        const A = this.people[i], B = this.people[j];
        if (A.chatT > 0 || B.chatT > 0 || A.talkT > 0 || B.talkT > 0 || A.away || B.away || A.cool > 0 || B.cool > 0) continue;
        if (!['friendly', 'chatty', 'elder'].includes(A.temper) || !['friendly', 'chatty', 'elder'].includes(B.temper)) continue;
        if (Math.hypot(A.g.position.x - B.g.position.x, A.g.position.z - B.g.position.z) > 1.6 || Math.random() > 0.15) continue;
        A.chatT = B.chatT = 5 + Math.random() * 5; A.mate = B; B.mate = A; A.cool = B.cool = 40;
        this.say(A, pick(['מה נשמע?', 'היי! מה קורה?', 'איזה חום היום...', 'ראית מה קרה אתמול?'])); setTimeout(() => this.say(B, pick(['הכל טוב, ברוך השם', 'סבבה, ואצלך?', 'אל תשאל...', 'מה, מה קרה?'])), 1800);
      }
    }
    for (const p of this.people) {
      const a = p.pts[p.seg], b = p.pts[(p.seg + 1) % 4];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      const fx = dx / L, fz = dz / L;
      // late at night most people are at home
      p.away = late && !p.nightOwl;
      if (p.away) { p.g.position.y = -50; continue; }
      p.cool = Math.max(0, p.cool - dt);
      if (p.bubble && (p.bubbleT -= dt) <= 0) { p.g.remove(p.bubble); p.bubble.material.map.dispose(); p.bubble.material.dispose(); p.bubble = null; }
      // side-step offset (dodging the player or a car) eases back to the path
      p.sideT = Math.max(0, p.sideT - dt); const sideGoal = p.sideT > 0 ? p.side : 0;
      p.off = (p.off || 0) + (sideGoal - (p.off || 0)) * Math.min(1, dt * 4);
      const x = a[0] + dx * p.t - fz * p.off, z = a[1] + dz * p.t + fx * p.off;
      const tx = player.x - x, tz = player.z - z, near = Math.hypot(tx, tz);
      const ahead = tx * fx + tz * fz, lateral = -tx * fz + tz * fx;
      let v = p.speed;
      // reactions to the player
      if (p.cool <= 0 && near < 7 && pp.v > 6) { // a car (or something) coming fast: jump aside
        p.side = lateral > 0 ? -1.4 : 1.4; p.sideT = 2.5; p.cool = 6; p.wave = p.temper === 'grumpy' ? -1.6 : 0;
        this.say(p, { grumpy: 'היי! תאט, משוגע!', elder: 'אוי ואבוי! לאט!', shy: '!!', busy: 'וואו... כמעט', friendly: 'וואו, לאט לאט!', chatty: 'תיזהר, יש פה ילדים!' }[p.temper]);
        this.onSound?.('shout');
      } else if (p.cool <= 0 && near < 0.75 && pp.v < 6) { // bumped into
        p.side = lateral > 0 ? -0.8 : 0.8; p.sideT = 1.5; p.cool = 6;
        this.say(p, { grumpy: pick(['תסתכל לאן אתה הולך!', 'נו באמת...']), elder: 'לאט, בחור צעיר', shy: '...סליחה', busy: 'סליחה, ממהר', friendly: 'אופס, סליחה 🙂', chatty: 'אופס! נתקלנו, הא?' }[p.temper]);
      } else if (p.cool <= 0 && near < 2.2 && pp.v > 3 && pp.v < 6 && p.temper === 'elder') { // someone running past
        p.cool = 10; this.say(p, 'לאן כולם רצים היום?');
      } else if (!p.greeted && near < 4.5 && ahead > 0 && (p.temper === 'friendly' || p.temper === 'chatty' || (p.temper === 'elder' && this.life?.knows(p)))) {
        p.greeted = true; p.wave = 1.3;
        const knows = this.life?.knows(p);
        this.say(p, knows ? pick(['היי! מה שלומך?', 'אהלן שכן!', 'מה העניינים?']) : pick(['שלום!', 'היי', 'בוקר טוב'].map((t) => t === 'בוקר טוב' && hour >= 12 ? 'ערב טוב' : t)));
      }
      if (near > 12) p.greeted = false;
      if (near < 1.4 && ahead > 0) v = 0;                        // let the player pass
      if (p.talkT > 0) { p.talkT -= dt; v = 0; }                  // stops for a chat with the player
      if (p.chatT > 0) { p.chatT -= dt; v = 0; }                  // chatting with a neighbour
      if (p.pause > 0) { p.pause -= dt; v = 0; } else if (Math.random() < dt * 0.01) p.pause = 2 + Math.random() * 4; // stops to look around / check the phone
      p.t += (v * dt) / L;
      if (p.t >= 1) { p.t = 0; p.seg = (p.seg + 1) % 4; }
      p.g.position.set(x, G, z);
      const faceYaw = p.talkT > 0 ? Math.atan2(tx, tz) : p.chatT > 0 && p.mate ? Math.atan2(p.mate.g.position.x - x, p.mate.g.position.z - z) : Math.atan2(fx, fz);
      p.g.rotation.y = faceYaw;
      // the head turns to watch the player when close (shy people glance and look away; busy ones stay on the phone)
      let lookGoal = 0;
      if (p.talkT <= 0 && near < 6 && p.temper !== 'busy') { let d = Math.atan2(tx, tz) - faceYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1.6) lookGoal = Math.max(-1.0, Math.min(1.0, d)); if (p.temper === 'shy' && (time % 4) > 1.2) lookGoal = -lookGoal * 0.4; }
      p.look += (lookGoal - p.look) * Math.min(1, dt * 3); if (p.neck) p.neck.rotation.y = p.look * 0.55; if (p.head) p.head.rotation.y = p.look * 0.45;
      p.phase += dt * v * 3.6;
      const s = Math.sin(p.phase) * (v > 0 ? 0.45 : 0);
      p.legL.rotation.x = s; p.legR.rotation.x = -s; p.armL.rotation.x = -s * 0.7; p.armR.rotation.x = p.foreR.userData.phone ? -0.2 : s * 0.7;
      // a wave (or a raised fist) on the right arm
      if (Math.abs(p.wave) > 0.01) { const up = Math.min(1, Math.abs(p.wave) * 2); p.armR.rotation.x = -2.6 * up; p.armR.rotation.z = p.wave > 0 ? Math.sin(time * 12) * 0.35 * up : 0; p.wave -= Math.sign(p.wave) * Math.min(Math.abs(p.wave), dt); } else p.armR.rotation.z = 0;
      // knees bend on the swing-through, elbows stay softly bent
      const mv = v > 0 ? 1 : 0;
      p.shinL.rotation.x = mv * Math.max(0, -Math.sin(p.phase + 0.6)) * 0.9; p.shinR.rotation.x = mv * Math.max(0, Math.sin(p.phase + 0.6)) * 0.9;
      p.foreL.rotation.x = -0.25 - mv * Math.max(0, s) * 0.3; p.foreR.rotation.x = p.foreR.userData.phone ? -1.35 : Math.abs(p.wave) > 0.01 ? -0.9 : -0.25 - mv * Math.max(0, -s) * 0.3;
      p.hips.position.y = 0.95 + Math.abs(Math.cos(p.phase)) * 0.02 * mv; p.hips.rotation.y = -s * 0.1; p.spine.rotation.y = s * 0.18;
      p.footL.rotation.x = -p.shinL.rotation.x * 0.5; p.footR.rotation.x = -p.shinR.rotation.x * 0.5;
    }
  }


  // ---------- the player's flat ----------
  buildHome() {
    const M = this.M;
    const ox = HOME.x, oz = HOME.z;
    const grp = new THREE.Group(); grp.position.set(ox, G, oz); this.scene.add(grp);
    this.homeGroup = grp;
    const add = (geo, m, o = {}) => this.mesh(geo, m, { parent: grp, ...o });
    const C = (x0, z0, x1, z1) => this.box(ox + x0, oz + z0, ox + x1, oz + z1);
    // courtyard ground + grass
    const inner = this.mesh(planeM(INNER_HALF * 2, INNER_HALF * 2), M.ground, { cast: false }); inner.position.set(0, G + 0.003, 0);
    this.grassPatches.push([-15, 12, 10.6, 6], [16, 12, 9, 6]);
    this.gardenWall(0, 0, [{ side: 0, at: -4.35, w: 2.6 }, { side: 1, at: 10, w: 3 }, { side: 2, at: 0, w: 3 }, { side: 3, at: 5, w: 3 }]);
    // paved path from the street to the door
    const path = this.mesh(planeM(2.2, 28), M.sidewalk, { cast: false }); path.position.set(-4.35, G + 0.008, 20);
    // ... and on through the courtyard round the building's west corner to the front door in the west wall
    for (const [x, z, w, d] of [[-4.35, -0.8, 2.2, 13.6], [-8.85, -7.0, 11.2, 1.8], [-13.35, -8.4, 1.8, 3.6]]) { const pp = this.mesh(planeM(w, d), M.sidewalk, { cast: false }); pp.position.set(x, G + 0.008, z); }
    for (const [x, z] of [[-10, 16], [-20, 8], [12, 18], [22, 9], [-26, 22], [26, 24]]) this.treeSpots.push([x, z, 1.1]);
    this.palmSpots.push([5, 8, 1.1], [-8, 26, 1.0]);

    // upper floors (4 floors above the flat) - solid box with windows
    const FH = 3.0, floorsUp = 4;
    add(at(boxM(24, floorsUp * FH, 12), 0, 3.0 + floorsUp * FH / 2, 0), M.stone);
    // the rest of the ground floor (neighbour flat + lobby)
    add(at(boxM(13, 3.0, 12), 5.5, 1.5, 0), M.stone);
    C(-1, -6, 12, 6);
    const apt = this.apartment(ox, oz, 24, 12, floorsUp + 1, 0, { skipBody: true, pilotis: false, firstFloor: 1, mat: M.stone });
    // ground-floor windows on the neighbour part
    for (const x of [2.5, 9]) this.windowAt(apt, x, G + 1.55, 6, 0, false);
    for (const x of [2.5, 9]) this.windowAt(apt, x, G + 1.55, -6, Math.PI, false);
    this.addDoor(apt, 5.2, G, 6.01, 0);

    // ----- walls with openings -----
    const H = 3.0, CEIL = 2.75;
    const wallsOut = [], wallsIn = [];
    // segment builder along x (z fixed) or along z (x fixed)
    const seg = (axis, fixed, a, b, y0, y1, t, list) => {
      if (b - a < 0.001 || y1 - y0 < 0.001) return;
      const len = b - a, mid = (a + b) / 2;
      const g = axis === 'x' ? boxM(len, y1 - y0, t) : boxM(t, y1 - y0, len);
      if (axis === 'x') g.translate(mid, (y0 + y1) / 2, fixed); else g.translate(fixed, (y0 + y1) / 2, mid);
      list.push(g);
    };
    const wall = (axis, fixed, a, b, t, ops, list, collide = true) => {
      ops = ops.slice().sort((p, q) => p.a - q.a);
      let cur = a;
      for (const o of ops) {
        seg(axis, fixed, cur, o.a, 0, H, t, list);
        seg(axis, fixed, o.a, o.b, 0, o.y0, t, list);
        seg(axis, fixed, o.a, o.b, o.y1, H, t, list);
        if (collide) (axis === 'x') ? C(cur, fixed - t / 2, o.a, fixed + t / 2) : C(fixed - t / 2, cur, fixed + t / 2, o.a);
        if (collide && o.y0 > 0.05) (axis === 'x') ? C(o.a, fixed - t / 2, o.b, fixed + t / 2) : C(fixed - t / 2, o.a, fixed + t / 2, o.b);
        cur = o.b;
      }
      seg(axis, fixed, cur, b, 0, H, t, list);
      if (collide) (axis === 'x') ? C(cur, fixed - t / 2, b, fixed + t / 2) : C(fixed - t / 2, cur, fixed + t / 2, b);
    };
    const T = 0.3;
    const front = [{ a: -3.05, b: -1.3, y0: 1.0, y1: 2.45, open: true }];   // the balcony's open railing
    const back = [{ a: -10.5, b: -9.0, y0: 1.1, y1: 2.2 }, { a: -3.55, b: -1.32, y0: 0.88, y1: 2.3 }];
    const left = [{ a: 0.6, b: 1.55, y0: 1.05, y1: 2.15 }, { a: 4.05, b: 5.05, y0: 0, y1: 2.15, door: true }];   // kitchen window over the sink, front door
    // exterior: outside skin stone, inside skin paint -> build two thin layers
    const outer = (axis, fixed, a, b, ops, sign) => {
      wall(axis, fixed + sign * 0.1, a, b, 0.1, ops, wallsOut, false);
      wall(axis, fixed - sign * 0.05, a, b, 0.2, ops, wallsIn, true);
    };
    outer('x', 6 - 0.15, -12, -1, front, 1);
    outer('x', -6 + 0.15, -12, -1, back, -1);
    outer('z', -12 + 0.15, -6, 6, left, -1);
    // window reveals (jambs) so the openings have depth
    const reveals = [];
    for (const [axis, fixed, list] of [['x', 6 - 0.15, front], ['x', -6 + 0.15, back], ['z', -12 + 0.15, left]]) {
      for (const o of list) {
        if (axis === 'x') { seg('x', fixed, o.a, o.b, o.y0 - 0.01, o.y0 + 0.01, 0.32, reveals); }
        else { seg('z', fixed, o.a, o.b, o.y0 - 0.01, o.y0 + 0.01, 0.32, reveals); }
      }
    }
    add(merge(reveals), M.stone);
    // interior walls
    const ti = 0.12;
    wall('x', 0, -12, -1, ti, [{ a: -5.62, b: -4.9, y0: 0, y1: 2.1 }], wallsIn);   // the hallway opens off the dining area
    wall('z', -4.8, -6, 0, ti, [{ a: -1.15, b: -0.35, y0: 0, y1: 2.1 }], wallsIn);
    // the hallway: south from the dining area past the bedroom and bathroom doors, then west to the study at its end;
    // the other children's room (closed) lies south of it
    wall('z', -5.72, -2.9, 0, ti, [{ a: -1.9, b: -1.15, y0: 0, y1: 2.05 }], wallsIn);
    wall('x', -2.84, -8.46, -5.66, ti, [], wallsIn);
    wall('z', -8.4, -6, 0, ti, [{ a: -3.68, b: -2.94, y0: 0, y1: 2.1 }], wallsIn);
    wall('x', -3.78, -8.46, -4.8, ti, [], wallsIn);
    wall('z', -1 - 0.06, -6, 6, ti, [], wallsIn);
    // the public half, as in the walkthrough videos: the front door in the west wall with the entrance wall running
    // from it to the galley kitchen; the dining table ahead with the hallway opening at its far corner; the living
    // room to the right of the entrance, its sofa wall stopping short (a passage under a lowered AC bulkhead) and a
    // sliding door at its far end onto the balcony; the dining area continues behind the sofa wall
    wall('x', 2.34, -7.2, -1.06, ti, [], wallsIn);   // sofa wall (the dining area runs behind it to the east wall)
    wall('z', -3.14, 2.4, 5.85, ti, [{ a: 2.9, b: 5.1, y0: 0, y1: 2.35 }], wallsIn);   // balcony sliding door
    wall('z', -10.1, 5.25, 5.85, ti, [], wallsIn);   // the short pier between the entrance and the living room
    seg('x', 2.34, -10.1, -7.2, 2.42, H, 0.62, wallsIn);   // the lowered bulkhead over the passage
    add(merge(wallsOut), M.stone);
    add(merge(wallsIn), M.paintWarm);
    // floor + ceiling + skirting
    const floor = add(planeM(11, 12), M.tiles, { cast: false }); floor.position.set(-6.5, 0.012, 0);
        const ceil = add(planeM(11, 12), M.paint, { cast: false }); ceil.rotation.x = Math.PI; ceil.position.set(-6.5, CEIL, 0);
    add(at(boxM(11, 0.3, 12), -6.5, CEIL + 0.15, 0), M.paint);
    // glass panes in the openings
    const panes = [];
    for (const [axis, fixed, list] of [['x', 6 - 0.15, front], ['x', -6 + 0.15, back], ['z', -12 + 0.15, left]]) {
      for (const o of list) {
        if (o.door || o.open) continue;
        const w = o.b - o.a, h = o.y1 - o.y0, mid = (o.a + o.b) / 2;
        const p = new THREE.PlaneGeometry(w, h);
        if (axis === 'z') p.rotateY(Math.PI / 2);
        if (axis === 'x') p.translate(mid, (o.y0 + o.y1) / 2, fixed); else p.translate(fixed, (o.y0 + o.y1) / 2, mid);
        panes.push(p);
        // frames
        const fr = [];
        const fw = 0.06;
        if (axis === 'x') {
          fr.push(at(boxM(w, fw, 0.08), mid, o.y0 + fw / 2, fixed), at(boxM(w, fw, 0.08), mid, o.y1 - fw / 2, fixed), at(boxM(fw, h, 0.08), o.a + fw / 2, (o.y0 + o.y1) / 2, fixed), at(boxM(fw, h, 0.08), o.b - fw / 2, (o.y0 + o.y1) / 2, fixed), at(boxM(fw, h, 0.1), mid, (o.y0 + o.y1) / 2, fixed));
        } else {
          fr.push(at(boxM(0.08, fw, w), fixed, o.y0 + fw / 2, mid), at(boxM(0.08, fw, w), fixed, o.y1 - fw / 2, mid), at(boxM(0.08, h, fw), fixed, (o.y0 + o.y1) / 2, o.a + fw / 2), at(boxM(0.08, h, fw), fixed, (o.y0 + o.y1) / 2, o.b - fw / 2), at(boxM(0.1, h, fw), fixed, (o.y0 + o.y1) / 2, mid));
        }
        add(merge(fr), M.frame);
        if (axis === 'x' && !o.win) add(at(boxM(w + 0.2, 0.04, 0.32), mid, o.y0 - 0.02, fixed + (fixed > 0 ? 0.05 : -0.05)), M.ceramic);
      }
    }
    add(merge(panes), M.glass, { cast: false });
    // front door (hinged, animated)
    const doorPivot = new THREE.Group(); doorPivot.position.set(-12 + 0.15, 0, 4.05); doorPivot.rotation.y = -Math.PI / 2; grp.add(doorPivot);
    const door = this.mesh(at(boxM(1.0, 2.15, 0.06), 0.5, 1.075, 0), M.woodDark, { parent: doorPivot });
    // the real front door wears a long waterfall poster on its inside
    { const t = new THREE.TextureLoader().load('assets/living/waterfall.jpg'); t.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3 }); (this.photoMats = this.photoMats || []).push(pm);
      const ps = this.mesh(new THREE.PlaneGeometry(0.62, 1.95), pm, { parent: doorPivot, cast: false }); ps.position.set(0.5, 1.1, -0.031); ps.rotation.y = Math.PI; ps.userData.noPhys = true; }
    this.mesh(at(new THREE.SphereGeometry(0.035, 10, 8), 0.88, 1.0, 0.07), M.steel, { parent: doorPivot });
    this.mesh(at(new THREE.SphereGeometry(0.035, 10, 8), 0.88, 1.0, -0.07), M.steel, { parent: doorPivot });
    const doorCol = C(-12 + 0.1, 4.05, -12 + 0.2, 5.05);
    const dstate = { open: false, a: 0 };
    door.userData.action = { label: () => dstate.open ? 'לסגור את הדלת' : 'לפתוח את הדלת', run: () => { dstate.open = !dstate.open; doorCol.on = !dstate.open; this.onSound?.('door'); } };
    this.interact.push(door);
    this.updaters.push((dt) => { const tgt = dstate.open ? -1.75 : 0; dstate.a += (tgt - dstate.a) * Math.min(1, dt * 4); doorPivot.rotation.y = -Math.PI / 2 + dstate.a; });
    // door number + doormat
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshStandardMaterial({ map: textTexture('3', { w: 128, h: 80, bg: '#c9c4b8', fg: '#2a2a2a', font: 'bold 60px Arial' }) }));
    num.position.set(0.5, 1.7, 0.035); doorPivot.add(num);
    const mat = add(planeM(0.9, 0.55), new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: 1, normalMap: this.T.fabric.normalMap }), { cast: false }); mat.position.set(-12.4, 0.02, 4.55); mat.rotation.y = Math.PI / 2;
    // name sign by the lobby door
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshStandardMaterial({ map: textTexture('רחוב הזית 12', { w: 512, h: 128, bg: '#f4f1e8', fg: '#1d3557', font: 'bold 64px Arial' }) }));
    sign.position.set(5.2 + 1.5, 2.0, 6.02); grp.add(sign);

    this.buildFurniture(grp, add);
  }

  buildFurniture(grp, add) {
    const add0 = add;
    const M = this.M;
    const ox = HOME.x, oz = HOME.z;
    const C = (x0, z0, x1, z1) => this.box(ox + x0, oz + z0, ox + x1, oz + z1);
    const act = (mesh, label, run) => { mesh.userData.action = { label, run }; this.interact.push(mesh); return mesh; };
    const Cbase = C;
    const rb = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, r);
    const self = this;
    const L = { do: (a) => self.life.do(a), get s() { return self.life.s; } };
    // realistic procedural models (real-life/models/*.js, each exports build(THREE)); loaded async, built once, cloned per use.
    // The group is placed now (colliders stay the hand-placed boxes); the model is centred in x, sits on y=0, and is
    // centred in z or (back) has its back on the group's z=0. `hide` lists the old stand-in meshes to hide once it arrives.
    const mcache = new Map();
    const model = (file, parent, { x = 0, y = 0, z = 0, ry = 0, back = false, top = null, minX = null, hide = [] } = {}) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
      if (!mcache.has(file)) mcache.set(file, import(`./models/${file}.js`).then((m) => { const o = m.build(THREE); o.traverse((c) => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; c.userData.noPhys = true; } }); return { o, b: new THREE.Box3().setFromObject(o) }; }));
      mcache.get(file).then(({ o, b }) => {
        const k = o.parent ? o.clone() : o; const w = new THREE.Group(); w.add(k);
        w.position.set(minX != null ? minX - b.min.x : -(b.min.x + b.max.x) / 2, top != null ? top - b.max.y : -b.min.y, back ? -b.min.z : -(b.min.z + b.max.z) / 2);
        g.add(w); for (const h of hide) h.visible = false;
      }).catch((e) => console.warn('model', file, e));
      return g;
    };
    // --- living room: rebuilt from frames of the real one. Sliding balcony door in the west wall (computer desk
    // and lake picture on one side, aquarium on the other), TV on the south wall over a white/oak credenza,
    // recliner sofa under three gold circles on the north wall, a separate recliner with the dining table
    // behind it, the entrance wall (intercom, key shelf, cuckoo clock, green crates, dresser) by the front door.
    // No people, no logos, no character merchandise; the TV and monitor stay dark.
    {
      const R3 = rnd(31);
      const tl = new THREE.TextureLoader();
      this.photoMats = this.photoMats || [];
      const photo = (file) => { const t = tl.load(`assets/living/${file}`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const photoMat = (file, o = {}) => { const t = photo(file); const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, ...o }); this.photoMats.push(m); return m; };
      const sm = (c, r = 0.5, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
      const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      // each cluster below was modelled in the old room's frame; xf() re-places a whole cluster (rotation about y +
      // offset) into the real floor plan, applied to geometry, colliders, decals and groups alike
      let XF = null; const _v = new THREE.Vector3(), C0 = Cbase;
      const xf = (th, dx, dz, dy = 0) => { XF = { th, m: new THREE.Matrix4().makeTranslation(dx, dy, dz).multiply(new THREE.Matrix4().makeRotationY(th)) }; };
      const xg = (g) => { if (XF) g.applyMatrix4(XF.m); return g; };
      const add = (g, m, o) => add0(xg(g), m, o);
      const C = (x0, z0, x1, z1) => { if (!XF) return C0(x0, z0, x1, z1); const a = _v.set(x0, 0, z0).applyMatrix4(XF.m).clone(), b = _v.set(x1, 0, z1).applyMatrix4(XF.m); return C0(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)); };
      const pl = (o) => { if (XF) { o.position.applyMatrix4(XF.m); o.rotation.y += XF.th; } return o; };
      const E = (dz, dy = 0) => xf(-Math.PI / 2, -6.0, dz, dy);   // entrance wall: the old north wall -> the west wall
      const deco = (geo, mat, x, y, z, ry = 0) => { const m = add0(geo, mat, { cast: false }); m.position.set(x, y, z); m.rotation.y = ry; pl(m); m.userData.noPhys = true; return m; };
      const bucket = new Map();
      const st = (g, mat) => { if (!bucket.has(mat)) bucket.set(mat, []); bucket.get(mat).push(xg(g)); return g; };
      const W0 = -11.7, W1 = -1.12, S = 0.06, N = 5.7;   // inner faces: west, east, south (TV wall), north (sofa wall)
      const sofaF = sm(0xa39586, 0.95, 0, { normalMap: this.T.fabric.normalMap, normalScale: new THREE.Vector2(0.8, 0.8) });
      const white = sm(0xf3f2ee, 0.45), cream = sm(0xefe6cf, 0.5), oak = sm(0xc9964f, 0.45), black = sm(0x141516, 0.5), bronze = sm(0x4a3f33, 0.45, 0.35);
      const gold = sm(0xc9a54e, 0.35, 0.8), mint = sm(0x8ccaa6, 0.6);

      // ---- sliding balcony door (west wall, z 0.8..3.7): dark three-panel frame, shutter box, curtain on a rod ----
      xf(Math.PI, -14.9, 5.76);   // -> the east end wall (x -3.2), door z 5.1..2.9
      const DZ0 = 0.66, DZ1 = 2.86, DH = 2.35;
      for (const z of [DZ0 + (DZ1 - DZ0) / 3, DZ0 + 2 * (DZ1 - DZ0) / 3]) st(at(boxM(0.06, DH - 0.1, 0.06), W0 - 0.05, DH / 2, z), bronze);
      st(at(boxM(0.08, 0.07, DZ1 - DZ0), W0 - 0.04, DH - 0.03, (DZ0 + DZ1) / 2), bronze); st(at(boxM(0.08, 0.05, DZ1 - DZ0), W0 - 0.04, 0.06, (DZ0 + DZ1) / 2), bronze);
      for (const z of [DZ0 + 0.03, DZ1 - 0.03]) st(at(boxM(0.08, DH, 0.06), W0 - 0.04, DH / 2, z), bronze);
      st(at(boxM(0.06, 2.75 - DH, DZ1 - DZ0 + 0.1), W0 + 0.03, (2.75 + DH) / 2, (DZ0 + DZ1) / 2), sm(0x6d6255, 0.5, 0.2));   // shutter box
      st(at(cylM(0.012, 0.012, DZ1 - DZ0 + 0.9, 8), W0 + 0.14, 2.5, (DZ0 + DZ1) / 2, 0, Math.PI / 2), M.steel);
      for (const z of [DZ0 - 0.4, DZ1 + 0.4]) st(at(boxM(0.14, 0.02, 0.02), W0 + 0.07, 2.5, z), M.steel);
      const curtain = new THREE.MeshStandardMaterial({ color: 0xece5d6, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.9, normalMap: this.T.fabric.normalMap });
      this.interiorMats.push(curtain); curtain.envMapIntensity = 0.22;
      const pleat = (w, h, f = 30) => { const g = new THREE.PlaneGeometry(w, h, 32, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * f) * 0.04); g.computeVertexNormals(); return g; };
      deco(pleat(0.55, 2.42), curtain, W0 + 0.16, 1.25, DZ0 + 0.05, Math.PI / 2);   // bunched on the aquarium side

      // ---- west wall by the corner: the lake picture; the computer desk in front of the left door panel ----
      xf(Math.PI, -14.9, 7.43);
      deco(new THREE.PlaneGeometry(0.42, 0.62), photoMat('lake.jpg'), W0 + 0.012, 1.55, 4.75, Math.PI / 2);
      st(at(boxM(0.01, 0.64, 0.44), W0 + 0.005, 1.55, 4.75), black);
      xf(Math.PI, -14.9, 6.25);
      { const X = W0 + 0.08, Z0 = 2.75, Z1 = 3.65, Y = 0.74, D = 0.55;
        st(at(boxM(D, 0.03, Z1 - Z0), X + D / 2, Y, (Z0 + Z1) / 2), white);
        for (const x of [X + 0.03, X + D - 0.03]) for (const z of [Z0 + 0.03, Z1 - 0.03]) st(at(boxM(0.035, Y, 0.035), x, Y / 2, z), white);
        st(at(boxM(0.02, 0.05, (Z1 - Z0) / 2), X + D, Y - 0.04, Z0 + (Z1 - Z0) * 0.25), sm(0x27b45a, 0.5)); st(at(boxM(0.02, 0.05, (Z1 - Z0) / 2), X + D, Y - 0.04, Z0 + (Z1 - Z0) * 0.75), sm(0x2f6fd0, 0.5));
        st(at(boxM(D - 0.08, 0.02, Z1 - Z0 - 0.08), X + D / 2, 0.2, (Z0 + Z1) / 2), white);
        // monitor (dark), a white music keyboard, a desk lamp on an arm
        st(at(boxM(0.18, 0.015, 0.2), X + 0.12, Y + 0.02, 3.3), black); st(at(boxM(0.03, 0.3, 0.04), X + 0.1, Y + 0.17, 3.3), black);
        st(at(boxM(0.03, 0.32, 0.55), X + 0.1, Y + 0.45, 3.3), black);
        deco(new THREE.PlaneGeometry(0.52, 0.29), this.pcMat || black, X + 0.117, Y + 0.45, 3.3, Math.PI / 2);
        const keys = cv(512, 64, (g, w, h) => { g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#9a9a9a'; for (let k = 0; k <= 36; k++) g.fillRect(k * w / 36, 18, 1.5, h); g.fillStyle = '#1a1a1a'; for (let k = 0; k < 36; k++) if ([1, 2, 4, 5, 6].includes(k % 7)) g.fillRect(k * w / 36 - 4, 18, 8, 26); g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, w, 16); });
        st(at(boxM(0.22, 0.06, 0.82), X + 0.36, Y + 0.045, 3.2), white);
        deco(at(new THREE.PlaneGeometry(0.8, 0.2), 0, 0, 0, 0, -Math.PI / 2), new THREE.MeshStandardMaterial({ map: keys, roughness: 0.4 }), X + 0.36, Y + 0.077, 3.2, Math.PI / 2);
        st(at(cylM(0.05, 0.06, 0.03, 12), X + 0.08, Y + 0.03, 2.86), black); st(at(cylM(0.008, 0.008, 0.42, 6), X + 0.1, Y + 0.24, 2.9, 0, 0.35), black);
        st(at(new THREE.CylinderGeometry(0.02, 0.05, 0.1, 12, 1, true), X + 0.2, Y + 0.42, 2.98, 0, 0, 0.9), black);
        C(X, Z0, X + D, Z1);
      }

      // ---- aquarium in the corner by the curtain: black cabinet, glass tank, gravel, purple plants ----
      xf(Math.PI, -14.9, 5.76);
      { const AX0 = W0 + 0.04, AX1 = W0 + 0.72, AZ0 = S + 0.04, AZ1 = S + 0.44, CB = 0.72, TH = 0.45, ax = (AX0 + AX1) / 2, az = (AZ0 + AZ1) / 2;
        pl(model('aquarium__b', grp, { x: W0 + 0.45, z: S, back: true }));
        C(W0, S, W0 + 0.88, S + 0.52);
      }

      // ---- TV wall: credenza (white body, oak top, AV boxes in the open shelves), big dark TV above ----
      xf(Math.PI, -15.2, 5.76);   // TV on the front wall, across from the sofa
      const CX0 = -10.85, CX1 = -8.95, CZ1 = S + 0.46, CY = 0.6, cx = (CX0 + CX1) / 2;
      pl(model('tv_credenza__b', grp, { x: cx, z: S, back: true }));
      C(cx - 1.03, S, cx + 1.03, S + 0.48);
      st(at(boxM(1.47, 0.86, 0.035), cx, 1.36, S + 0.03), black);
      this.tvMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.15, metalness: 0.2, emissive: 0x000000 });
      const tv = deco(new THREE.PlaneGeometry(1.43, 0.81), this.tvMat, cx, 1.36, S + 0.049);
      act(tv, () => this.tvOn ? 'לכבות את הטלוויזיה' : 'לראות טלוויזיה', () => L.do('tv'));
      // on the credenza: rainbow lamp, router, weather display, a dark handheld console, brick-built flowers
      { [[0.11, 0xe8452c, 0.05], [0.085, 0xf2a03a, 0.054], [0.06, 0x3fae49, 0.058], [0.038, 0x2f6fd0, 0.062]].forEach(([r, c, d]) => st(at(new THREE.CylinderGeometry(r, r, d, 20, 1, false, -Math.PI / 2, Math.PI), -10.68, CY + 0.005, S + 0.25, 0, -Math.PI / 2), sm(c, 0.6)));
        st(at(boxM(0.2, 0.04, 0.13), -10.4, CY + 0.02, S + 0.2), black); for (const x of [-10.47, -10.33]) st(at(cylM(0.006, 0.006, 0.17, 6), x, CY + 0.12, S + 0.14), black);
        const wx = cv(160, 176, (g, w, h) => { g.fillStyle = '#05080c'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a7bff'; g.fillRect(8, 8, 30, 12); g.fillRect(w - 38, 8, 30, 12); g.fillStyle = '#7fd0ff'; g.font = 'bold 14px monospace'; g.fillText('13:48', 56, 19); g.font = 'bold 40px monospace'; g.fillText('13°', 84, 70); g.beginPath(); g.arc(34, 58, 13, 0, 7); g.arc(52, 54, 16, 0, 7); g.arc(66, 62, 11, 0, 7); g.fill(); g.fillStyle = '#2a7bff'; for (let k = 0; k < 4; k++) { g.fillRect(10 + k * 37, 100, 28, 12); g.fillRect(14 + k * 37, 118, 20, 44); } });
        st(at(boxM(0.21, 0.23, 0.02), -10.1, CY + 0.12, S + 0.22), black);
        deco(new THREE.PlaneGeometry(0.19, 0.21), new THREE.MeshStandardMaterial({ map: wx, emissive: 0xffffff, emissiveMap: wx, emissiveIntensity: 0.8, roughness: 0.3 }), -10.1, CY + 0.12 + 0.012, S + 0.233);
        this.prop(add(at(boxM(0.24, 0.1, 0.02), -9.72, CY + 0.06, S + 0.3, 0, -0.1), black), 'קונסולה', 0.4, { mat: 'plastic' });
        // brick flowers in a white vase: red roses, yellow tulips, blue and lilac sprigs
        st(at(cylM(0.05, 0.04, 0.16, 12), -9.25, CY + 0.08, S + 0.28), white);
        const fl = []; for (let k = 0; k < 16; k++) { const a = R3() * 6.28, r = 0.03 + R3() * 0.1, h = 0.22 + R3() * 0.2; fl.push([-9.25 + Math.cos(a) * r, CY + 0.12 + h, S + 0.28 + Math.sin(a) * r * 0.6, k]); }
        const stems = fl.map(([x, y, z]) => { const g = new THREE.CylinderGeometry(0.004, 0.004, y - CY - 0.12, 4); g.translate(0, (y - CY - 0.12) / 2, 0); g.translate(x, CY + 0.12, z); return g; });
        st(merge(stems), sm(0x2e8a3a, 0.6));
        const fc = [0xd8202c, 0xd8202c, 0xd8202c, 0xf3d23a, 0xf3d23a, 0x2f5fd0, 0x9a6fd0, 0xf4f4f0];
        for (let c = 0; c < fc.length; c++) { const gs = fl.filter((f) => f[3] % fc.length === c).map(([x, y, z]) => at(c < 3 ? new THREE.IcosahedronGeometry(0.032, 0) : c < 5 ? new THREE.SphereGeometry(0.025, 8, 6).scale(1, 1.4, 1) : new THREE.IcosahedronGeometry(0.02, 0), x, y, z)); if (gs.length) st(merge(gs), sm(fc[c], 0.5)); }
      }
      // the big ribbed white pot with a ZZ plant at the end of the credenza
      { const px = -8.6, pz = S + 0.3;
        pl(model('zz_plant__b', grp, { x: px, z: pz }));
        C(px - 0.22, pz - 0.22, px + 0.22, pz + 0.22);
      }

      // ---- north wall: three gold circles with branches over the recliner sofa ----
      xf(Math.PI, -15.2, 8.1);   // sofa wall (z 2.4)
      for (const [f, r, x, y] of [['circle_small.png', 0.17, -10.9, 1.56], ['circle_mid.png', 0.22, -10.3, 1.74], ['circle_big.png', 0.3, -9.6, 1.6]])
        deco(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshStandardMaterial({ map: photo(f), color: 0xffffff, metalness: 0.5, roughness: 0.35, transparent: true, alphaTest: 0.3, emissive: 0xb08a30, emissiveIntensity: 0.45 }), x, y, N - 0.006, Math.PI);
      // recliner sofa (three seats, padded arms, tall split backs)
      const sofa = new THREE.Group(); sofa.position.set(-9.9, 0, N - 0.48); pl(sofa); grp.add(sofa);
      { const so = (g, m = sofaF) => this.mesh(g, m, { parent: sofa }); const SW = 2.3;
        so(at(rb(SW, 0.3, 0.9, 0.06), 0, 0.2, 0.0));
        for (const x of [-0.65, 0, 0.65]) { so(at(rb(0.64, 0.17, 0.62, 0.07), x, 0.42, -0.1)); so(at(rb(0.62, 0.42, 0.2, 0.09), x, 0.72, 0.3)); so(at(rb(0.62, 0.22, 0.18, 0.08), x, 1.0, 0.32)); }
        for (const s of [-1, 1]) so(at(rb(0.22, 0.42, 0.92, 0.09), s * (SW / 2 - 0.11), 0.48, 0.0));
        so(at(rb(SW, 0.55, 0.16, 0.06), 0, 0.5, 0.37));
        const cush = so(at(rb(0.48, 0.12, 0.4, 0.05), 0.4, 0.56, -0.12, 0.2), sm(0x2c3e62, 0.95)); this.prop(cush, 'כרית', 0.5, { mat: 'soft' });
        model('recliner_sofa__a', sofa, { ry: Math.PI, back: true, z: 0.47, hide: sofa.children.filter((c) => c !== cush) });
        act(sofa.children[0], () => 'לשבת ולנוח', () => L.do('rest'));
        C(-9.9 - SW / 2, N - 0.95, -9.9 + SW / 2, N);
      }
      // the separate recliner, its back to the dining table, facing the balcony door
      xf(Math.PI, -16.65, 7.3);   // by the passage, its back to the dining table
      const arm = new THREE.Group(); arm.position.set(-7.95, 0, 3.7); arm.rotation.y = Math.PI / 2 - 0.15; pl(arm); grp.add(arm);
      { const am = (g, m = sofaF) => this.mesh(g, m, { parent: arm });
        am(at(rb(0.95, 0.3, 0.9, 0.06), 0, 0.2, 0)); am(at(rb(0.56, 0.17, 0.62, 0.07), 0, 0.42, -0.1)); am(at(rb(0.56, 0.45, 0.2, 0.09), 0, 0.73, 0.3)); am(at(rb(0.58, 0.22, 0.18, 0.08), 0, 1.02, 0.32));
        for (const s of [-1, 1]) am(at(rb(0.2, 0.42, 0.92, 0.09), s * 0.375, 0.48, 0)); am(at(rb(0.95, 0.55, 0.16, 0.06), 0, 0.5, 0.37));
        act(arm.children[0], () => 'לשבת ולנוח', () => L.do('rest'));
        C(-8.43, 3.22, -7.47, 4.18);
      }
      // light-oak coffee table
      xf(Math.PI, -15.2, 8.05);
      pl(model('coffee_table__b', grp, { x: -9.9, z: 3.85 }));
      C(-10.45, 3.55, -9.35, 4.15);
      // arc floor lamp from behind the sofa's end over the coffee table
      xf(Math.PI, -15.2, 8.1);
      { const bx = -8.5, bz = 5.45; pl(model('arc_lamp__b', grp, { x: bx, z: bz, ry: Math.PI, minX: -0.2 })); C(bx - 0.2, bz - 0.2, bx + 0.2, bz + 0.2); }
      // ceiling: four LED rings, small black speakers in the corners, an AC grille over the kitchen passage
      xf(Math.PI, -15.3, 7.0);
      this.ceilLampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1dd, emissiveIntensity: 0, roughness: 0.4 });
      { const rx = -9.7, rz = 2.9; st(at(cylM(0.006, 0.006, 0.22, 6), rx, 2.64, rz), black); st(at(boxM(0.5, 0.02, 0.04), rx, 2.53, rz), white);
        const rings = []; for (const [dx, dz] of [[-0.19, -0.1], [0.19, -0.1], [-0.05, 0.16], [0.24, 0.17]]) rings.push(at(new THREE.TorusGeometry(0.14, 0.03, 8, 32), rx + dx, 2.5, rz + dz, 0, Math.PI / 2));
        add(merge(rings), this.ceilLampMat, { cast: false }).userData.noPhys = true; }
      XF = null;
      st(merge([[-3.28, 2.5, 5.62], [-7.0, 2.55, 5.63], [-3.28, 2.5, 2.5]].map(([x, y, z]) => at(new THREE.SphereGeometry(0.065, 12, 10), x, y, z))), black);
      { const gr = [at(boxM(0.5, 0.18, 0.02), -8.65, 2.58, 2.66)]; for (let k = 0; k < 7; k++) gr.push(at(boxM(0.46, 0.012, 0.025), -8.65, 2.51 + k * 0.022, 2.67)); st(merge(gr), M.whiteGloss); }

      // ---- entrance (front door at x -4.85..-3.85 on the north wall). West of it: switches, the yellow intercom,
      // the key shelf with little houses, the cuckoo clock, a sketch, a chore board, two mint crates over a cream
      // console table with a storage ottoman, bags and an exercise bike. East of it: a white shoe cabinet with coats. ----
      E(8.97);
      st(at(boxM(0.12, 0.2, 0.05), -5.22, 1.35, N - 0.025), sm(0xe6c84a, 0.45)); st(at(boxM(0.07, 0.06, 0.006), -5.22, 1.4, N - 0.052), sm(0x30332f, 0.3));
      st(at(boxM(0.028, 0.1, 0.03), -5.26, 1.24, N - 0.065), sm(0xe6c84a, 0.45));
      E(9.1);
      st(at(boxM(0.4, 0.05, 0.1), -5.75, 1.58, N - 0.05), sm(0xb8863d, 0.6));
      [[0x5a7fd0, -5.88], [0x9a9ad8, -5.76], [0xf0b0a8, -5.62]].forEach(([c, x]) => { st(at(boxM(0.08, 0.1, 0.03), x, 1.66, N - 0.04), sm(c, 0.6)); st(at(new THREE.ConeGeometry(0.065, 0.06, 4), x, 1.74, N - 0.04, Math.PI / 4), sm(c, 0.6)); });
      for (const x of [-5.87, -5.65]) { st(at(cylM(0.004, 0.004, 0.04, 5), x, 1.53, N - 0.06, 0, Math.PI / 2), M.steel); st(at(boxM(0.025, 0.06, 0.006), x, 1.49, N - 0.075), black); }
      E(9.15);
      pl(model('cuckoo_clock__b', grp, { x: -6.3, z: N, ry: Math.PI, back: true, top: 2.2 }));
      const sketch = cv(256, 200, (g, w, h) => { g.fillStyle = '#f7f6f2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(40,40,40,0.55)'; g.lineWidth = 2; for (let k = 0; k < 14; k++) { g.beginPath(); const x = 60 + R3() * 140, y = 40 + R3() * 120; g.moveTo(x, y); g.bezierCurveTo(x + 30 * (R3() - 0.5), y - 40 * R3(), x + 60 * (R3() - 0.5), y + 40 * R3(), x + 40 * (R3() - 0.5), y + 20 * (R3() - 0.5)); g.stroke(); } });
      E(10.15, 0.44);
      st(at(boxM(0.38, 0.3, 0.02), -6.8, 1.66, N - 0.01), black); deco(new THREE.PlaneGeometry(0.34, 0.26), new THREE.MeshStandardMaterial({ map: sketch, roughness: 0.8 }), -6.8, 1.66, N - 0.021, Math.PI);
      const chores = cv(160, 230, (g, w, h) => { g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h); g.fillStyle = '#9aa0a6'; for (let k = 0; k < 9; k++) { g.fillRect(20, 26 + k * 22, 70 + R3() * 50, 4); g.fillRect(126, 22 + k * 22, 12, 12); } });
      E(9.82);
      st(at(boxM(0.3, 0.42, 0.02), -7.2, 1.62, N - 0.01), sm(0xf2f2ee, 0.5)); deco(new THREE.PlaneGeometry(0.26, 0.38), new THREE.MeshStandardMaterial({ map: chores, roughness: 0.8 }), -7.2, 1.62, N - 0.021, Math.PI);
      E(11.1);
      for (const [x, y] of [[-7.6, 1.2], [-8.12, 1.2]]) {
        st(merge([at(boxM(0.46, 0.3, 0.015), x, y, N - 0.008), at(boxM(0.46, 0.015, 0.24), x, y - 0.142, N - 0.12), at(boxM(0.46, 0.015, 0.24), x, y + 0.142, N - 0.12), at(boxM(0.015, 0.3, 0.24), x - 0.222, y, N - 0.12), at(boxM(0.015, 0.3, 0.24), x + 0.222, y, N - 0.12)]), mint);
        for (let k = 0; k < 5; k++) st(at(new THREE.SphereGeometry(0.035 + R3() * 0.025, 8, 6), x - 0.16 + k * 0.08, y - 0.1, N - 0.12), sm([0xe8452c, 0x3fae49, 0xf3d23a, 0x9a6fd0, 0x2fb3c9][k], 0.5));
      }
      const bagTex = cv(128, 128, (g, w, h) => { g.fillStyle = '#1f4f7a'; g.fillRect(0, 0, w, h); for (let k = 0; k < 18; k++) { g.fillStyle = ['#e8d23a', '#e8457a', '#3fc0d0', '#f4f4f0'][k % 4]; g.beginPath(); g.ellipse(R3() * w, R3() * h, 8 + R3() * 10, 4 + R3() * 6, R3() * 3, 0, 7); g.fill(); } });
      E(9.4);
      this.prop(add(at(rb(0.36, 0.42, 0.12, 0.04), -5.6, 0.22, N - 0.1, 0.05), new THREE.MeshStandardMaterial({ map: bagTex, roughness: 0.9 })), 'תיק', 0.8, { mat: 'soft' });
      this.prop(add(at(rb(0.28, 0.36, 0.1, 0.04), -5.95, 0.19, N - 0.09, -0.1), sm(0x2fb3c9, 0.9)), 'תיק', 0.6, { mat: 'soft' });
      xf(0, -2.95, -0.05);   // the exercise bike by the pier, in the living room
      { const bx = -6.75, bz = N - 0.45; const bk = [];
        bk.push(at(boxM(0.5, 0.05, 0.08), bx, 0.03, bz - 0.3), at(boxM(0.5, 0.05, 0.08), bx, 0.03, bz + 0.3), at(boxM(0.06, 0.05, 0.62), bx, 0.04, bz));
        bk.push(at(boxM(0.07, 0.95, 0.07), bx, 0.5, bz - 0.1, 0, 0.25), at(boxM(0.05, 0.6, 0.05), bx, 0.45, bz + 0.18, 0, -0.2));
        bk.push(at(boxM(0.5, 0.04, 0.04), bx, 1.08, bz - 0.22), at(rb(0.26, 0.06, 0.18, 0.03), bx, 0.82, bz + 0.25));
        bk.push(at(cylM(0.18, 0.18, 0.05, 20), bx, 0.32, bz - 0.15, 0, 0, Math.PI / 2));
        st(merge(bk), black);
        const towel = new THREE.PlaneGeometry(0.42, 0.5, 6, 8); const tp = towel.attributes.position; for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); tp.setZ(i, -Math.abs(y) * 0.6 + Math.sin(tp.getX(i) * 12) * 0.02); } towel.computeVertexNormals();
        deco(towel, new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 1, side: THREE.DoubleSide }), bx, 1.02, bz - 0.22, Math.PI);
        C(bx - 0.26, bz - 0.36, bx + 0.26, bz + 0.36);
      }
      // cream console table with an oak top and curved legs, a grey polka-dot ottoman under it, a broom beside it
      E(11.1);
      { const X0 = -8.35, X1 = -7.45, Z0 = N - 0.4, TY = 0.8, xm = (X0 + X1) / 2;
        pl(model('console_table__b', grp, { x: xm, z: N, ry: Math.PI, back: true }));
        add(at(rb(0.3, 0.14, 0.2, 0.03), xm + 0.15, TY + 0.07, N - 0.2), sm(0xd88ab5, 0.7));
        st(merge([at(cylM(0.012, 0.012, 1.0, 6), X1 + 0.1, 0.55, N - 0.1, 0, -0.1), at(boxM(0.22, 0.12, 0.04), X1 + 0.1, 0.06, N - 0.16)]), sm(0xd8202c, 0.5));
        C(xm - 0.58, N - 0.41, xm + 0.58, N);
      }
      // white three-drawer shoe cabinet east of the door, coats on hooks above it; a pendant with yellow glass shades
      E(8.88);   // shoe cabinet in the corner by the door
      { const X0 = -3.78, X1 = -3.18, Z0 = N - 0.3, xm = (X0 + X1) / 2;
        pl(model('shoe_cabinet__b', grp, { x: xm - 0.09, z: N, ry: Math.PI, back: true }));
        C(X0, Z0, X1, N); }
      E(8.9);
      { const px = -4.35, pz = N - 0.9; st(at(cylM(0.006, 0.006, 0.3, 4), px, 2.6, pz), black); st(at(cylM(0.12, 0.12, 0.02, 14), px, 2.74, pz), white);
        const amber = new THREE.MeshStandardMaterial({ color: 0xf2d27a, emissive: 0xffc860, emissiveIntensity: 0.25, roughness: 0.2, transparent: true, opacity: 0.85 });
        add(merge([[-0.12, 0], [0.1, 0.07], [0.0, -0.12]].map(([dx, dz]) => at(new THREE.CylinderGeometry(0.07, 0.08, 0.13, 16, 1, true), px + dx, 2.4 - Math.abs(dx) * 0.4, pz + dz))), amber, { cast: false }).userData.noPhys = true;
        this.nightMats.push({ mat: amber, base: 1.2 }); }

      // ---- the long dining table (eight seats) in front of the door, the black-and-white poster on the wall behind it ----
      const cloth = cv(256, 256, (g, w, h) => { g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h); for (let k = 0; k < 90; k++) { const x = R3() * w, y = R3() * h; g.fillStyle = k % 3 ? '#4a5a7a' : '#8a96b0'; for (let j = 0; j < 3; j++) { g.beginPath(); g.ellipse(x + j * 5, y + (j % 2) * 4, 4, 2, j, 0, 7); g.fill(); } } });
      cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(2, 3);
      xf(Math.PI / 2, -8.85, -4.95);   // the table runs along the poster wall
      const TX = -6.2, TZ = 1.95, TW = 0.95, TD = 2.4;
      st(at(boxM(TW, 0.03, TD), TX, 0.74, TZ), oak);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) st(at(boxM(0.06, 0.73, 0.06), TX + x * (TW / 2 - 0.07), 0.365, TZ + z * (TD / 2 - 0.07)), black);
      { const g = new THREE.BoxGeometry(TW + 0.3, 0.26, TD + 0.3, 8, 2, 16); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 9 + p.getZ(i) * 7) * 0.03); g.computeVertexNormals(); g.translate(TX, 0.635, TZ);
        const clM = new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.9, side: THREE.DoubleSide }), none = new THREE.MeshBasicMaterial({ visible: false });
        add(g, [clM, clM, clM, none, clM, clM], { cast: true }).userData.noPhys = true; }
      C(TX - TW / 2 - 0.15, TZ - TD / 2 - 0.15, TX + TW / 2 + 0.15, TZ + TD / 2 + 0.15);
      const seats = [];
      for (const z of [TZ - 0.8, TZ, TZ + 0.8]) { seats.push([TX - 0.68, z, Math.PI / 2], [TX + 0.68, z, -Math.PI / 2]); }
      seats.push([TX, TZ + TD / 2 + 0.38, Math.PI]);
      for (const [x, z, r] of seats) {
        const ch = new THREE.Group(); ch.position.set(x, 0, z); ch.rotation.y = r; pl(ch); grp.add(ch);
        const cm = (g2) => this.mesh(g2, cream, { parent: ch });
        cm(at(rb(0.42, 0.04, 0.42, 0.01), 0, 0.46, 0));
        for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) cm(at(boxM(0.035, 0.46, 0.035), a, 0.23, b));
        for (const s of [-1, 1]) cm(at(boxM(0.035, 0.5, 0.035), s * 0.18, 0.72, -0.19));
        cm(at(boxM(0.4, 0.05, 0.025), 0, 0.95, -0.19)); cm(at(boxM(0.4, 0.035, 0.025), 0, 0.52, -0.19));
        cm(at(boxM(0.025, 0.5, 0.02), 0, 0.73, -0.19, 0, 0, 0.66)); cm(at(boxM(0.025, 0.5, 0.02), 0, 0.73, -0.19, 0, 0, -0.66));
        model('dining_chair__b', ch, { hide: [...ch.children] });
        this.prop(ch, 'כיסא', 4.5, { mat: 'wood', use: { label: 'לשבת', run: (p) => this.onSit?.({ prop: p }) } });
      }
      XF = null;
      deco(new THREE.PlaneGeometry(1.2, 0.7), photoMat('poster_bw.jpg', { roughness: 0.4 }), -6.9, 1.62, S + 0.018);
      st(at(boxM(1.22, 0.72, 0.015), -6.9, 1.62, S + 0.008), black);
      for (const [m, list] of bucket) add(merge(list), m);
    }
    this.looseThings(grp, add);
    // --- galley kitchen beside the entrance (x -11.7..-8.45, z 0.06..2.4), open to the dining table on the east:
    // tall columns (fridge, oven, pantry) along its south side, backs to the entrance; the sink under the window on
    // the west wall; the long run on the north wall with the hob, air fryer and cereal dispensers under green spice
    // shelves; a tall pantry and a white pillar where it meets the dining area ---
    {
      const sm = (c, r = 0.5, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
      const cab = sm(0xf1f0ec, 0.35), top = sm(0x5f5d5a, 0.3), bar = sm(0xb9bcc0, 0.3, 0.85), blk = sm(0x151617, 0.4);
      const parts = new Map(); const st = (g, m) => { if (!parts.has(m)) parts.set(m, []); parts.get(m).push(g); };
      const KX0 = -11.7, KZ0 = 0.06, KZ1 = 2.4, D = 0.62, CT = 0.9;
      const WZ1 = KZ1 - D - 0.02, NX1 = -9.35;   // west run z KZ0..WZ1, north run x KX0+D..NX1
      st(at(boxM(D, CT - 0.04, WZ1 - KZ0), KX0 + D / 2, (CT - 0.04) / 2, (KZ0 + WZ1) / 2), cab);
      st(at(boxM(NX1 - KX0 - D, CT - 0.04, D), (KX0 + D + NX1) / 2, (CT - 0.04) / 2, KZ0 + D / 2), cab);
      st(at(boxM(D + 0.02, 0.04, WZ1 - KZ0), KX0 + D / 2 + 0.01, CT - 0.02, (KZ0 + WZ1) / 2), top);
      st(at(boxM(NX1 - KX0 - D, 0.04, D + 0.02), (KX0 + D + NX1) / 2, CT - 0.02, KZ0 + D / 2 + 0.01), top);
      for (let z = KZ0 + D + 0.3; z < WZ1; z += 0.6) { st(at(boxM(0.02, 0.015, 0.36), KX0 + D + 0.012, CT - 0.12, z), bar); st(at(boxM(0.004, CT - 0.1, 0.01), KX0 + D + 0.003, (CT - 0.1) / 2 + 0.06, z + 0.3), sm(0x8a8984, 0.8)); }
      for (let x = KX0 + D + 0.3; x < NX1; x += 0.6) { st(at(boxM(0.36, 0.015, 0.02), x, CT - 0.12, KZ0 + D + 0.012), bar); st(at(boxM(0.01, CT - 0.1, 0.004), x + 0.3, (CT - 0.1) / 2 + 0.06, KZ0 + D + 0.003), sm(0x8a8984, 0.8)); }
      st(at(boxM(NX1 - KX0 - D, 0.08, 0.02), (KX0 + D + NX1) / 2, 0.04, KZ0 + D - 0.05), sm(0xd8d6d0, 0.5)); st(at(boxM(0.02, 0.08, WZ1 - KZ0 - D), KX0 + D - 0.05, 0.04, (KZ0 + D + WZ1) / 2), sm(0xd8d6d0, 0.5));
      // white brick tiles: a full band behind the north run, a low band under the window on the west wall
      const brick = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c9c6bf'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#f5f3ee'; for (let r = 0; r < 4; r++) for (let k = -1; k < 3; k++) g.fillRect(k * 128 + (r % 2) * 64 + 2, r * 32 + 2, 124, 28); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
      const tileM = new THREE.MeshStandardMaterial({ map: brick, roughness: 0.2 });
      const tiles = (w, h) => { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 0.5, uv.getY(i) * h / 0.25); return g; };
      { const g = tiles(NX1 - KX0, 0.62); g.translate((KX0 + NX1) / 2, CT + 0.31, KZ0 + 0.004); add(g, tileM, { cast: false }).userData.noPhys = true; }
      { const g = tiles(WZ1 - KZ0, 0.14); g.rotateY(Math.PI / 2); g.translate(KX0 + 0.004, CT + 0.07, (KZ0 + WZ1) / 2); add(g, tileM, { cast: false }).userData.noPhys = true; }
      // wall cabinets over the hob end of the north run
      st(at(boxM(1.0, 0.72, 0.35), -10.58, 1.9, KZ0 + 0.175), cab);
      for (const x of [-10.83, -10.33]) st(at(boxM(0.34, 0.015, 0.02), x, 1.6, KZ0 + 0.36), bar);
      C(KX0, KZ0, KX0 + D, WZ1); C(KX0 + D, KZ0, NX1, KZ0 + D);
      // sink + pull-out tap under the window
      const SZ = 1.2;
      this.sinkPos = { x: HOME.x + KX0 + 0.32, z: HOME.z + SZ };
      st(at(boxM(0.44, 0.012, 0.6), KX0 + 0.32, CT + 0.004, SZ), sm(0x6b6965, 0.4));
      st(merge([at(cylM(0.018, 0.022, 0.32, 10), KX0 + 0.1, CT + 0.16, SZ + 0.25), at(new THREE.TorusGeometry(0.1, 0.014, 6, 14, Math.PI), KX0 + 0.2, CT + 0.32, SZ + 0.25, Math.PI / 2, 0, 0)]), M.chrome);
      act(this.mesh(at(boxM(0.44, 0.03, 0.6), KX0 + 0.32, CT - 0.01, SZ), sm(0x4a4845, 0.4), { parent: grp }), () => 'לשתות מים', () => L.do('drink'));
      // hob, a pot and a pan on it
      const HX = -10.75;
      st(at(boxM(0.6, 0.01, 0.52), HX, CT + 0.005, KZ0 + 0.33), blk);
      act(this.mesh(at(boxM(0.6, 0.6, 0.02), HX, 0.45, KZ0 + D + 0.012), cab, { parent: grp }), () => 'לבשל ארוחה', () => L.do('cook'));
      { const pot = new THREE.Group(); grp.add(pot);
        this.mesh(at(cylM(0.11, 0.1, 0.14, 20), HX + 0.15, CT + 0.08, KZ0 + 0.42), M.steel, { parent: pot }); this.mesh(at(cylM(0.115, 0.115, 0.015, 20), HX + 0.15, CT + 0.16, KZ0 + 0.42), M.steel, { parent: pot });
        this.prop(pot, 'סיר', 1.4, { mat: 'metal' });
        const pan = new THREE.Group(); grp.add(pan);
        this.mesh(at(cylM(0.13, 0.11, 0.04, 20), HX - 0.15, CT + 0.03, KZ0 + 0.3), blk, { parent: pan }); this.mesh(at(boxM(0.03, 0.02, 0.2), HX - 0.18, CT + 0.04, KZ0 + 0.5, 0.2), blk, { parent: pan });
        this.prop(pan, 'מחבת', 1.1, { mat: 'metal' }); }
      // on the counters: coffee machine in the corner, dish rack by the sink, kettle, air fryer, two cereal
      // dispensers under the spice shelves, paper towels, a bright cup
      st(at(rb(0.26, 0.36, 0.38, 0.03), KX0 + 0.25, CT + 0.18, KZ0 + 0.3), sm(0xe9e9e6, 0.35)); st(at(boxM(0.02, 0.12, 0.16), KX0 + 0.39, CT + 0.24, KZ0 + 0.3), sm(0x9a9da0, 0.3, 0.7));
      add(merge([at(boxM(0.3, 0.1, 0.36), KX0 + 0.3, CT + 0.05, 0.7)]), new THREE.MeshStandardMaterial({ color: 0xbfc3c6, metalness: 0.8, roughness: 0.35, wireframe: true }));
      st(merge([0, 1, 2, 3].map((k) => at(cylM(0.11, 0.11, 0.012, 20), KX0 + 0.3, CT + 0.13, 0.6 + k * 0.07, 0, Math.PI / 2 - 0.15))), sm(0xf3f1ec, 0.15));
      st(merge([at(cylM(0.08, 0.09, 0.2, 16), KX0 + 0.3, CT + 0.1, 1.62)]), M.steel);
      st(at(rb(0.34, 0.3, 0.3, 0.04), -10.27, CT + 0.15, KZ0 + 0.25), sm(0x2a2b2d, 0.4, 0.3)); st(at(boxM(0.18, 0.1, 0.02), -10.27, CT + 0.17, KZ0 + 0.41), sm(0x8a8d90, 0.3, 0.7));
      for (const x of [-9.95, -9.72]) { st(at(boxM(0.16, 0.1, 0.16), x, CT + 0.05, KZ0 + 0.2), blk); add(at(cylM(0.07, 0.07, 0.28, 16), x, CT + 0.25, KZ0 + 0.2), sm(0xf2f2f2, 0.05, 0, { transparent: true, opacity: 0.45 }), { cast: false }); st(at(cylM(0.065, 0.065, 0.16, 12), x, CT + 0.19, KZ0 + 0.2), sm(0xd8a64a, 0.9)); st(at(cylM(0.075, 0.075, 0.03, 16), x, CT + 0.4, KZ0 + 0.2), blk); }
      st(merge([at(cylM(0.06, 0.06, 0.27, 12), -9.5, CT + 0.15, KZ0 + 0.18), at(cylM(0.01, 0.01, 0.32, 6), -9.5, CT + 0.16, KZ0 + 0.18)]), sm(0xf4f4f0, 0.9));
      this.prop(add(at(cylM(0.045, 0.035, 0.12, 14), -9.62, CT + 0.06, KZ0 + 0.45), sm(0x9be22d, 0.4)), 'כוס', 0.2, { shape: 'cyl', mat: 'plastic' });
      const mint = sm(0x8ccaa6, 0.6);
      for (const y of [1.35, 1.75]) { st(at(boxM(0.5, 0.015, 0.16), -9.85, y, KZ0 + 0.08), mint); st(at(boxM(0.5, 0.06, 0.012), -9.85, y + 0.03, KZ0 + 0.16), mint); for (let k = 0; k < 5; k++) st(at(cylM(0.022, 0.022, 0.09, 8), -10.04 + k * 0.095, y + 0.055, KZ0 + 0.08), sm([0xc0392b, 0xe9c46a, 0x6a994e, 0xf4f1de, 0x8d5524][k], 0.5)); }
      // tall pantry and the white pillar at the opening to the dining area
      st(at(boxM(0.6, 2.4, D), -9.05, 1.2, KZ0 + D / 2), cab); st(at(boxM(0.02, 0.9, 0.025), -8.82, 1.1, KZ0 + D + 0.012), bar);
      add(at(boxM(0.4, 2.75, 0.44), -8.55, 1.375, KZ0 + 0.22), M.paintWarm);
      C(-9.35, KZ0, -8.35, KZ0 + D);
      // tall columns along the south side: built-in fridge (opens), oven column with towels on the bar, pantry
      const TH = 2.4, FZ = KZ1 - D, CX1 = -9.85;
      st(at(boxM(CX1 - KX0, TH, 0.02), (KX0 + CX1) / 2, TH / 2, KZ1 - 0.01), cab);
      st(at(boxM(0.6, TH - 1.86, D), KX0 + 0.31, 1.86 + (TH - 1.86) / 2, KZ1 - D / 2), cab); st(at(boxM(0.02, TH, D), KX0 + 0.01, TH / 2, KZ1 - D / 2), cab); st(at(boxM(0.02, TH, D), KX0 + 0.61, TH / 2, KZ1 - D / 2), cab);
      const inner = new THREE.MeshStandardMaterial({ color: 0xf4f6f6, roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0 });
      const fr = add(merge([0.05, 0.55, 1.0, 1.42, 1.84].map((y) => at(boxM(0.56, 0.02, 0.56), KX0 + 0.31, y, KZ1 - 0.31))), inner, { cast: false });
      const fm = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
      const foodM = [fm(0xd9c9a3, 0.6), fm(0x9c2f25, 0.5), fm(0x3f7d3a, 0.6), fm(0xf0f0ec, 0.3), fm(0xd18a2c, 0.5)];
      const foods = [];
      for (let i = 0; i < 10; i++) { const sh = [0.56, 1.01, 1.43][i % 3], x = KX0 + 0.12 + Math.floor(i / 3) * 0.13; foods.push(add(at(boxM(0.1, 0.1 + (i % 2) * 0.05, 0.14), x, sh + 0.06 + (i % 2) * 0.025, KZ1 - 0.3), foodM[i % 5], { cast: false })); }
      const doorPv = new THREE.Group(); doorPv.position.set(KX0 + 0.6, 0, FZ); doorPv.rotation.y = Math.PI; grp.add(doorPv);
      const door = this.mesh(at(rb(0.58, 1.8, 0.04, 0.01), 0.29, 0.93, 0), cab, { parent: doorPv });
      const hnd = this.mesh(at(boxM(0.02, 0.9, 0.025), 0.53, 0.95, 0.035), bar, { parent: doorPv });
      door.userData.noPhys = hnd.userData.noPhys = true;
      const fst = { open: false, a: 0 };
      act(door, () => fst.open ? 'לסגור את המקרר' : `לפתוח את המקרר (${L.s.food} ארוחות)`, () => { fst.open = !fst.open; this.onSound?.('door'); });
      hnd.userData.action = door.userData.action; this.interact.push(hnd);
      for (let k = 0; k < 5; k++) { const mg = this.mesh(at(boxM(0.05, 0.06, 0.006), 0.12 + k * 0.08, 1.35 + (k % 2) * 0.12, 0.024), sm([0xe63946, 0x457b9d, 0xf4a261, 0x2a9d8f, 0xffd23f][k], 0.4), { parent: doorPv }); mg.userData.noPhys = true; mg.userData.action = door.userData.action; this.interact.push(mg); }
      const eatAct = { label: () => L.s.food > 0 ? `לאכול מהמקרר (${L.s.food} ארוחות)` : 'המקרר ריק', run: () => L.do('eat') };
      [fr, ...foods].forEach((m) => { m.userData.action = eatAct; this.interact.push(m); });
      this.updaters.push((dt) => { fst.a += ((fst.open ? 1 : 0) - fst.a) * Math.min(1, dt * 6); doorPv.rotation.y = Math.PI - fst.a * 1.75; inner.emissiveIntensity = fst.a * 0.6; foods.forEach((f, i) => (f.visible = i < (this.life?.s.food || 0))); });
      const OX = KX0 + 0.92;
      st(at(boxM(0.6, TH, D), OX, TH / 2, KZ1 - D / 2), cab);
      st(at(boxM(0.58, 0.6, 0.02), OX, 1.15, FZ - 0.005), blk); st(at(boxM(0.2, 0.03, 0.004), OX, 1.38, FZ - 0.017), sm(0x0a2a3a, 0.3, 0, { emissive: 0x2fd0ff, emissiveIntensity: 0.6 }));
      st(at(cylM(0.01, 0.01, 0.52, 8), OX, 0.84, FZ - 0.05, 0, 0, Math.PI / 2), bar);
      [0xb5c43a, 0x2f5f7f, 0x3f8a4a, 0x9a9a9a].forEach((c, k) => { const tw = new THREE.PlaneGeometry(0.12, 0.42, 3, 6); const tp = tw.attributes.position; for (let i = 0; i < tp.count; i++) tp.setZ(i, Math.sin(tp.getY(i) * 10 + k) * 0.01); tw.computeVertexNormals(); tw.translate(OX - 0.2 + k * 0.13, 0.63, FZ - 0.065); st(tw, sm(c, 0.95, 0, { side: THREE.DoubleSide })); });
      for (const y of [0.3, 2.0]) st(at(boxM(0.34, 0.015, 0.02), OX, y, FZ - 0.012), bar);
      st(at(boxM(CX1 - OX - 0.3, TH, D), (OX + 0.3 + CX1) / 2, TH / 2, KZ1 - D / 2), cab); st(at(boxM(0.02, 0.9, 0.025), CX1 - 0.05, 1.1, FZ - 0.012), bar);
      C(KX0, FZ, CX1, KZ1);
      // the pink step stool, and the bin at the end of the entrance wall by the fridge
      this.prop(add(merge([at(cylM(0.15, 0.17, 0.05, 16), 0, 0.27, 0), at(cylM(0.1, 0.13, 0.24, 12), 0, 0.12, 0)]).translate(-9.3, 0, 1.25), sm(0xe8287f, 0.5)), 'שרפרף', 1, { mat: 'plastic' });
      st(at(rb(0.36, 0.62, 0.32, 0.04), -11.5, 0.32, 2.59), sm(0x8e9093, 0.35, 0.6)); C(-11.68, 2.43, -11.32, 2.75);
      for (const [m, list] of parts) add(merge(list), m);
    }

    // --- the balcony (x -3.08..-1.12, z 2.46..5.7): an open railing on the front, a plant and the robot-building workbench ---
    {
      add(at(boxM(1.75, 0.05, 0.06), -2.175, 1.0, 5.72), M.steel);
      add(merge([at(cylM(0.2, 0.15, 0.4, 16), -1.45, 0.2, 5.35), at(new THREE.IcosahedronGeometry(0.32, 1), -1.45, 0.65, 5.35)]), new THREE.MeshStandardMaterial({ color: 0x3f8a3a, roughness: 0.8 }));
      // robot-building workbench against the east wall (a stand-in until there are photos of the real corner)
      const wood = new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: 0.75 }), blk = new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.5 });
      const bench = [at(boxM(0.62, 0.035, 1.5), -1.45, 0.76, 3.95)];
      for (const [dx, dz] of [[-0.27, -0.7], [0.27, -0.7], [-0.27, 0.7], [0.27, 0.7]]) bench.push(at(boxM(0.04, 0.74, 0.04), -1.45 + dx, 0.37, 3.95 + dz));
      bench.push(at(boxM(0.58, 0.02, 1.42), -1.45, 0.18, 3.95));
      add(merge(bench), wood); C(-1.77, 3.18, -1.13, 4.72);
      // pegboard with tools on the wall above it
      add(at(boxM(0.012, 0.6, 1.2), -1.126, 1.25, 3.95), new THREE.MeshStandardMaterial({ color: 0xc9b48e, roughness: 0.85 }));
      const tools = []; for (let k = 0; k < 7; k++) tools.push(at(boxM(0.02, 0.16 + (k % 3) * 0.05, 0.025), -1.14, 1.3 - (k % 2) * 0.12, 3.5 + k * 0.14));
      add(merge(tools), blk);
      // robot chassis in progress: plate, four wheels, a small board and an arm
      const robot = [at(boxM(0.26, 0.02, 0.34), -1.5, 0.8, 3.85)];
      for (const [dx, dz] of [[-0.14, -0.12], [0.14, -0.12], [-0.14, 0.12], [0.14, 0.12]]) robot.push(at(cylM(0.045, 0.045, 0.03, 16), -1.5 + dx, 0.82, 3.85 + dz, 0, 0, Math.PI / 2));
      robot.push(at(boxM(0.03, 0.18, 0.03), -1.5, 0.9, 3.95), at(boxM(0.03, 0.03, 0.14), -1.5, 0.99, 3.9));
      add(merge(robot), blk);
      add(at(boxM(0.1, 0.015, 0.07), -1.5, 0.82, 3.78), new THREE.MeshStandardMaterial({ color: 0x1f6b3a, roughness: 0.5 }));
      // parts boxes and a soldering stand
      add(merge([at(boxM(0.2, 0.06, 0.14), -1.4, 0.81, 4.45), at(boxM(0.2, 0.06, 0.14), -1.4, 0.87, 4.45)]), new THREE.MeshStandardMaterial({ color: 0x3a6fb0, roughness: 0.4 }));
      add(merge([at(cylM(0.05, 0.06, 0.02, 12), -1.55, 0.79, 3.4), at(cylM(0.006, 0.006, 0.14, 6), -1.55, 0.86, 3.4)]), M.steel);
      // a stool
      add(merge([at(cylM(0.16, 0.16, 0.04, 16), -2.05, 0.6, 3.95), at(cylM(0.02, 0.02, 0.58, 6), -2.05, 0.29, 3.95), at(cylM(0.18, 0.18, 0.02, 16), -2.05, 0.01, 3.95)]), blk);
    }

    // --- bathroom off the hallway (x -8.34..-5.78, z -2.78..-0.06): toilet, basin with mirror, glass shower corner ---
    {
      const BX0 = -8.34, BX1 = -5.78, BZ0 = -2.78, BZ1 = -0.06;
      const tl = add(planeM(BX1 - BX0, BZ1 - BZ0), M.tiles, { cast: false }); tl.position.set((BX0 + BX1) / 2, 0.016, (BZ0 + BZ1) / 2); tl.userData.noPhys = true;
      const toilet = add(merge([at(rb(0.38, 0.4, 0.5, 0.08), -7.7, 0.2, BZ1 - 0.35), at(rb(0.4, 0.4, 0.2, 0.04), -7.7, 0.6, BZ1 - 0.1)]), M.ceramic);
      act(toilet, () => 'שירותים', () => L.do('toilet'));
      this.prop(add(at(cylM(0.055, 0.055, 0.1, 16), -7.4, 0.86, BZ1 - 0.1), M.whiteGloss || M.ceramic), 'נייר טואלט', 0.12, { shape: 'cyl', mat: 'soft' });
      C(-7.9, BZ1 - 0.6, -7.5, BZ1);
      add(at(rb(0.4, 0.15, 0.5, 0.05), BX0 + 0.22, 0.85, -1.45), M.ceramic); add(at(cylM(0.06, 0.08, 0.8, 10), BX0 + 0.12, 0.4, -1.45), M.ceramic);
      add(at(boxM(0.02, 0.7, 0.5), BX0 + 0.012, 1.5, -1.45), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.02 }));
      act(this.mesh(at(rb(0.4, 0.16, 0.52, 0.05), BX0 + 0.22, 0.86, -1.45), M.ceramic, { parent: grp }), () => 'לשטוף ידיים ופנים', () => L.do('wash'));
      C(BX0, -1.72, BX0 + 0.44, -1.18);
      add(at(boxM(1.0, 0.06, 1.0), BX0 + 0.5, 0.03, BZ0 + 0.5), M.ceramic);
      add(merge([at(new THREE.PlaneGeometry(1.0, 2.0), BX0 + 0.5, 1.05, BZ0 + 1.0), at(new THREE.PlaneGeometry(1.0, 2.0), BX0 + 1.0, 1.05, BZ0 + 0.5, Math.PI / 2)]), M.glass, { cast: false });
      add(merge([at(cylM(0.012, 0.012, 1.0, 6), BX0 + 0.12, 1.6, BZ0 + 0.12), at(cylM(0.1, 0.1, 0.02, 14), BX0 + 0.25, 2.1, BZ0 + 0.25)]), M.chrome);
      act(add(at(boxM(0.6, 2.0, 0.02), BX0 + 0.5, 1.05, BZ0 + 1.01), M.glass, { cast: false }), () => 'להתקלח', () => L.do('shower'));
      C(BX0, BZ0, BX0 + 1.0, BZ0 + 1.0);
      add(merge([at(boxM(BX1 - BX0, 1.4, 0.01), (BX0 + BX1) / 2, 0.7, BZ0 + 0.006), at(boxM(0.01, 1.4, BZ1 - BZ0), BX0 + 0.006, 0.7, (BZ0 + BZ1) / 2)]), new THREE.MeshStandardMaterial({ color: 0xdfe6e8, roughness: 0.1 }));
      add(at(boxM(0.04, 0.6, 0.35), BX1 - 0.03, 1.2, -0.6), new THREE.MeshStandardMaterial({ color: 0x8fb8c9, roughness: 1 }));
    }

    // --- the hallway: a closed white door to the other children's room on its south side ---
    {
      const pd = [at(boxM(0.8, 2.05, 0.04), -6.6, 1.025, -3.7), at(boxM(0.07, 2.12, 0.03), -7.04, 1.06, -3.69), at(boxM(0.07, 2.12, 0.03), -6.16, 1.06, -3.69), at(boxM(0.95, 0.07, 0.03), -6.6, 2.1, -3.69)];
      add(merge(pd), new THREE.MeshStandardMaterial({ color: 0xf4f3ef, roughness: 0.4 }));
      add(merge([at(boxM(0.13, 0.025, 0.05), -6.3, 1.0, -3.665), at(cylM(0.025, 0.025, 0.03, 12), -6.25, 1.0, -3.67, 0, Math.PI / 2)]), M.chrome);
      add(merge([[-6.75, 1.5, 0xff8fb8], [-6.5, 1.62, 0x8fd0ff], [-6.62, 1.32, 0xffd23f], [-6.4, 1.4, 0xa0e080]].map(([x, y]) => at(boxM(0.1, 0.08, 0.004), x, y, -3.678))), new THREE.MeshStandardMaterial({ color: 0xf4a0c0, roughness: 0.6 }));
    }

    // --- the study / maker room at the end of the hallway (x -11.7..-8.46, z -5.7..-0.06): white quilted wallpaper,
    // a long orange-topped desk with dark monitors and a big desk mat, metal racks with 3D printers and filament,
    // a hex pegboard, a green gaming chair, a second black glass desk, a drying rack, a ball, a bookcase, a globe lamp ---
    {
      const R4 = rnd(44);
      const sm = (c, r = 0.5, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
      const parts = new Map(); const st = (g, m) => { if (!parts.has(m)) parts.set(m, []); parts.get(m).push(g); };
      const deco = (geo, mat, x, y, z, ry = 0) => { const m = add(geo, mat, { cast: false }); m.position.set(x, y, z); m.rotation.y = ry; m.userData.noPhys = true; return m; };
      const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const X0 = -11.7, X1 = -8.46, Z0 = -5.7, Z1 = -0.06, CH = 2.75;
      const black = sm(0x161718, 0.5), steelR = sm(0xb8bcc0, 0.35, 0.8), white = sm(0xf2f2ef, 0.45);
      // quilted white wallpaper (diamond tufts) on all four walls
      const quilt = cv(256, 256, (g, w, h) => { g.fillStyle = '#efefec'; g.fillRect(0, 0, w, h); for (let i = -1; i < 3; i++) for (let j = -1; j < 3; j++) { const cx = i * 128 + (j % 2 ? 64 : 0), cy = j * 64; const gr = g.createRadialGradient(cx + 64, cy + 32, 4, cx + 64, cy + 32, 70); gr.addColorStop(0, '#fbfbf9'); gr.addColorStop(1, '#d9d9d4'); g.fillStyle = gr; g.beginPath(); g.moveTo(cx + 64, cy - 32); g.lineTo(cx + 128, cy + 32); g.lineTo(cx + 64, cy + 96); g.lineTo(cx, cy + 32); g.closePath(); g.fill(); } });
      quilt.wrapS = quilt.wrapT = THREE.RepeatWrapping;
      const wallM = new THREE.MeshStandardMaterial({ map: quilt, roughness: 0.9 });
      const skin = (w, x, z, ry, y0 = 0, y1 = CH) => { const g = new THREE.PlaneGeometry(w, y1 - y0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 0.45, uv.getY(i) * (y1 - y0) / 0.45); deco(g, wallM, x, (y0 + y1) / 2, z, ry); };
      skin(Z1 - Z0, X0 + 0.004, (Z0 + Z1) / 2, Math.PI / 2);
      skin(X1 - X0, (X0 + X1) / 2, Z1 - 0.004, Math.PI);
      skin(-10.5 - X0, (X0 - 10.5) / 2, Z0 + 0.004, 0); skin(X1 + 9.0, (X1 - 9.0) / 2, Z0 + 0.004, 0); skin(1.5, -9.75, Z0 + 0.004, 0, 0, 1.1); skin(1.5, -9.75, Z0 + 0.004, 0, 2.2, CH);
      skin(Z1 + 2.94, X1 - 0.004, (Z1 - 2.94) / 2, -Math.PI / 2); skin(-3.68 - Z0, X1 - 0.004, (Z0 - 3.68) / 2, -Math.PI / 2); skin(0.74, X1 - 0.004, -3.31, -Math.PI / 2, 2.1, CH);
      // shutter down behind the window glass
      const sh = cv(64, 256, (g, w, h) => { for (let y = 0; y < h; y += 8) { g.fillStyle = '#c9c3b6'; g.fillRect(0, y, w, 6); g.fillStyle = '#8f897d'; g.fillRect(0, y + 6, w, 2); } });
      deco(new THREE.PlaneGeometry(1.5, 1.1), new THREE.MeshStandardMaterial({ map: sh, roughness: 0.6 }), -9.75, 1.65, Z0 - 0.16);
      // long desk along the west wall: black frame, orange-red top, desk mat with a pixel landscape
      const DZ0 = -4.9, DZ1 = -1.3, DX = X0 + 0.75, DY = 0.75;
      st(at(boxM(0.75, 0.03, DZ1 - DZ0), X0 + 0.375, DY, (DZ0 + DZ1) / 2), sm(0xc8442a, 0.45));
      for (const z of [DZ0 + 0.05, (DZ0 + DZ1) / 2, DZ1 - 0.05]) { st(at(boxM(0.6, 0.04, 0.05), X0 + 0.375, 0.03, z), black); st(at(boxM(0.06, DY - 0.03, 0.06), X0 + 0.375, (DY - 0.03) / 2, z), black); }
      const mat = cv(512, 192, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5fb8f0'); gr.addColorStop(0.55, '#a8e0ff'); gr.addColorStop(0.56, '#4caf50'); gr.addColorStop(1, '#2e7d32'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let k = 0; k < 40; k++) { g.fillStyle = ['#1b5e20', '#66bb6a', '#8d6e63', '#ffffff'][k % 4]; const x = (k * 53) % w, y = 110 + (k * 29) % 80; g.fillRect(x, y, 12 + (k % 3) * 8, 8); } for (let k = 0; k < 6; k++) { g.fillStyle = '#ffffff'; g.fillRect(40 + k * 80, 24 + (k % 2) * 16, 34, 10); } });
      deco(at(new THREE.PlaneGeometry(1.4, 0.5), 0, 0, 0, 0, -Math.PI / 2), new THREE.MeshStandardMaterial({ map: mat, roughness: 0.9 }), X0 + 0.42, DY + 0.017, -3.1, Math.PI / 2);
      // three dark monitors on arms, an RGB keyboard, a mouse, a PC tower under the desk, a big speaker
      const pcM = this.pcMat || black;
      for (const [z, w] of [[-3.85, 0.62], [-3.1, 0.7], [-2.35, 0.62]]) { st(at(boxM(0.03, 0.38, w), X0 + 0.12, DY + 0.42, z), black); deco(new THREE.PlaneGeometry(w - 0.03, 0.35), pcM, X0 + 0.136, DY + 0.42, z, Math.PI / 2); st(at(boxM(0.04, 0.2, 0.04), X0 + 0.08, DY + 0.12, z), black); }
      const keys = cv(256, 64, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let k = 0; k < 15; k++) { g.fillStyle = `hsl(${250 + k * 8},90%,${50 + r * 5}%)`; g.fillRect(4 + k * 17, 6 + r * 15, 13, 11); } });
      st(at(boxM(0.15, 0.03, 0.45), X0 + 0.45, DY + 0.03, -3.1), black);
      deco(at(new THREE.PlaneGeometry(0.43, 0.13), 0, 0, 0, 0, -Math.PI / 2), new THREE.MeshStandardMaterial({ map: keys, emissive: 0xffffff, emissiveMap: keys, emissiveIntensity: 0.5, roughness: 0.4 }), X0 + 0.45, DY + 0.046, -3.1, Math.PI / 2);
      add(at(rb(0.1, 0.035, 0.06, 0.015), X0 + 0.45, DY + 0.035, -2.65), black);
      st(at(boxM(0.45, 0.45, 0.2), X0 + 0.3, 0.24, -1.6), black); st(at(boxM(0.002, 0.3, 0.12), X0 + 0.526, 0.3, -1.6), sm(0x7a3fff, 0.3, 0, { emissive: 0x7a3fff, emissiveIntensity: 0.9 }));
      C(X0, DZ0, X0 + 0.75, DZ1);
      { const sp = new THREE.Group(); sp.position.set(X1 - 0.3, 0, -2.5); grp.add(sp); this.mesh(at(rb(0.38, 0.62, 0.34, 0.05), 0, 0.31, 0), black, { parent: sp }); this.mesh(at(cylM(0.12, 0.12, 0.01, 20), 0, 0.22, -0.172, 0, Math.PI / 2), sm(0x2a2a2a, 0.8), { parent: sp }); this.mesh(at(cylM(0.06, 0.06, 0.01, 16), 0, 0.48, -0.172, 0, Math.PI / 2), sm(0x2a2a2a, 0.8), { parent: sp }); this.prop(sp, 'רמקול', 8, { mat: 'plastic' }); }
      // green gaming chair at the desk
      { const gc = new THREE.Group(); gc.position.set(X0 + 1.15, 0.03, -3.1); gc.rotation.y = -Math.PI / 2; grp.add(gc); const gm = sm(0x2f5a3a, 0.9), cm = (g, m = gm) => this.mesh(g, m, { parent: gc });
        for (let k = 0; k < 5; k++) { const a = k * 1.2566; cm(at(boxM(0.045, 0.035, 0.32), Math.sin(a) * 0.16, 0.07, Math.cos(a) * 0.16, a), black); }
        cm(at(cylM(0.028, 0.028, 0.35, 10), 0, 0.25, 0), black); cm(at(rb(0.52, 0.1, 0.5, 0.04), 0, 0.47, 0.02)); cm(at(rb(0.5, 0.75, 0.1, 0.05), 0, 0.95, -0.25, 0, -0.1)); cm(at(rb(0.34, 0.2, 0.08, 0.04), 0, 1.42, -0.29, 0, -0.1));
        for (const s of [-1, 1]) cm(at(rb(0.06, 0.03, 0.26, 0.012), s * 0.3, 0.68, 0.02), black);
        model('gaming_chair__a', gc, { y: -0.03, hide: [...gc.children] });
        this.prop(gc, 'כיסא גיימינג', 13, { mat: 'plastic', use: { label: 'לשבת', run: (p) => this.onSit?.({ prop: p }) } }); }
      // metal racks on the north wall: enclosed 3D printers, rows of colourful filament spools, boxes
      for (const [rx0, rx1] of [[-11.05, -10.15], [-10.1, -9.2]]) {
        const rd = 0.45, rz = Z1 - rd / 2, rm = (rx0 + rx1) / 2; const fr = [];
        for (const x of [rx0 + 0.015, rx1 - 0.015]) for (const z of [Z1 - 0.02, Z1 - rd + 0.02]) fr.push(at(boxM(0.025, 2.0, 0.025), x, 1.0, z));
        for (const y of [0.1, 0.62, 1.12, 1.55, 1.95]) fr.push(at(boxM(rx1 - rx0, 0.02, rd), rm, y, rz));
        st(merge(fr), steelR);
        st(at(boxM(0.42, 0.42, 0.4), rm - 0.2, 0.84, rz), black); st(at(boxM(0.38, 0.32, 0.005), rm - 0.2, 0.86, rz - 0.203), sm(0x223344, 0.05, 0.2, { transparent: true, opacity: 0.6 }));
        st(at(boxM(0.36, 0.38, 0.36), rm + 0.24, 0.82, rz), sm(0x2a2a2c, 0.4));
        for (const y of [1.14, 1.57]) for (let k = 0; k < 5; k++) { st(at(cylM(0.09, 0.09, 0.07, 18), rx0 + 0.1 + k * 0.17, y + 0.1, rz, 0, Math.PI / 2), sm([0xe24ad8, 0xff8a1c, 0x3fd07a, 0x9a4aff, 0xf2f2f2, 0x2fb3c9][(k + (y > 1.3 ? 2 : 0)) % 6], 0.4)); }
        st(at(boxM(0.36, 0.22, 0.32), rm - 0.2, 0.23, rz), sm(0xc9a77a, 0.9)); st(at(boxM(0.3, 0.2, 0.3), rm + 0.22, 1.97 + 0.1, rz), sm(0xc9a77a, 0.9)); st(at(boxM(0.28, 0.18, 0.32), rm - 0.2, 2.06, rz), sm(0x2fb38a, 0.6));
        C(rx0, Z1 - rd, rx1, Z1);
      }
      // hex pegboard with a few tools, next to the racks
      const hex = cv(128, 256, (g, w, h) => { g.fillStyle = '#d9c38f'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2622'; for (let y = 6; y < h; y += 14) for (let x = (y / 14) % 2 ? 6 : 13; x < w; x += 14) { g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k * 1.047) * 5, y + Math.sin(k * 1.047) * 5); g.fill(); } });
      deco(new THREE.PlaneGeometry(0.5, 1.4), new THREE.MeshStandardMaterial({ map: hex, roughness: 0.8 }), -11.42, 1.45, Z1 - 0.012, Math.PI);
      for (let k = 0; k < 4; k++) st(at(boxM(0.04, 0.2 + k * 0.03, 0.03), -11.6 + k * 0.11, 1.5, Z1 - 0.04), sm([0xf2c418, 0xd8202c, 0x2f6fd0, 0x222222][k], 0.5));
      // second desk on the east wall: black glass top, plastic storage boxes, a lamp, empty photo frames
      { const ex = X1 - 0.33, ez0 = -1.35, ez1 = -0.15;
        add(at(boxM(0.6, 0.02, ez1 - ez0), ex, 0.74, (ez0 + ez1) / 2), sm(0x0d0e10, 0.05, 0.3, { transparent: true, opacity: 0.85 }));
        for (const z of [ez0 + 0.04, ez1 - 0.04]) for (const x of [ex - 0.26, ex + 0.26]) st(at(boxM(0.03, 0.73, 0.03), x, 0.365, z), black);
        for (const [z, y] of [[-1.1, 0.83], [-0.6, 0.83], [-0.85, 0.99]]) add(at(boxM(0.36, 0.16, 0.26), ex - 0.02, y, z), sm(0xe8f4f8, 0.1, 0, { transparent: true, opacity: 0.6 }), { cast: false });
        for (const z of [-0.35, -0.22]) st(at(boxM(0.02, 0.16, 0.12), X1 - 0.04, 0.84, z, 0.2), sm(0xf0eadc, 0.6));
        C(ex - 0.3, ez0, X1, ez1);
        const ergo = new THREE.Group(); ergo.position.set(ex - 0.55, 0.03, -0.75); ergo.rotation.y = Math.PI / 2; grp.add(ergo);
        const em = (g, m = white) => this.mesh(g, m, { parent: ergo });
        for (let k = 0; k < 5; k++) { const a = k * 1.2566; em(at(boxM(0.04, 0.03, 0.3), Math.sin(a) * 0.15, 0.06, Math.cos(a) * 0.15, a)); }
        em(at(cylM(0.026, 0.026, 0.35, 10), 0, 0.24, 0)); em(at(rb(0.48, 0.08, 0.46, 0.03), 0, 0.46, 0), sm(0x2a2a2a, 0.8)); em(at(rb(0.46, 0.66, 0.06, 0.03), 0, 0.9, -0.24, 0, -0.08), sm(0x333333, 0.9));
        for (const s of [-1, 1]) em(at(boxM(0.04, 0.7, 0.05), s * 0.25, 0.9, -0.26, 0, -0.08));
        this.prop(ergo, 'כיסא', 9, { mat: 'plastic', use: { label: 'לשבת', run: (p) => this.onSit?.({ prop: p }) } }); }
      // by the window: a cream cross-back chair with a bag on it, a bright board-game poster leaning on the wall
      { const ch = new THREE.Group(); ch.position.set(-10.2, 0, Z0 + 0.35); grp.add(ch); const cr = sm(0xefe6cf, 0.5), cm = (g) => this.mesh(g, cr, { parent: ch });
        cm(at(rb(0.42, 0.04, 0.42, 0.01), 0, 0.46, 0)); for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) cm(at(boxM(0.035, 0.46, 0.035), a, 0.23, b));
        for (const s of [-1, 1]) cm(at(boxM(0.035, 0.5, 0.035), s * 0.18, 0.72, -0.19)); cm(at(boxM(0.4, 0.05, 0.025), 0, 0.95, -0.19)); cm(at(boxM(0.025, 0.5, 0.02), 0, 0.73, -0.19, 0, 0, 0.66)); cm(at(boxM(0.025, 0.5, 0.02), 0, 0.73, -0.19, 0, 0, -0.66));
        this.mesh(at(rb(0.34, 0.14, 0.24, 0.04), 0, 0.55, 0.02), sm(0x2f3640, 0.8), { parent: ch });
        this.prop(ch, 'כיסא', 4.5, { mat: 'wood', use: { label: 'לשבת', run: (p) => this.onSit?.({ prop: p }) } }); }
      const board = cv(256, 320, (g, w, h) => { g.fillStyle = '#ff3d8b'; g.fillRect(0, 0, w, 40); g.fillStyle = '#9be22d'; g.fillRect(0, 40, w, h - 40); for (let k = 0; k < 60; k++) { g.fillStyle = ['#2f9e44', '#f9d71c', '#3fa7ff', '#ff7a1a', '#ffffff'][k % 5]; g.beginPath(); g.arc(R4() * w, 50 + R4() * (h - 60), 4 + R4() * 10, 0, 7); g.fill(); } g.strokeStyle = '#6b4b2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 300); for (let k = 0; k < 10; k++) g.lineTo(20 + R4() * 216, 60 + R4() * 240); g.stroke(); });
      { const b = deco(new THREE.PlaneGeometry(0.55, 0.7), new THREE.MeshStandardMaterial({ map: board, roughness: 0.7 }), -10.85, 0.36, Z0 + 0.1); b.rotation.x = -0.12; }
      // white drying rack with dark clothes, a blue exercise ball, a bookcase of games and boxes in the south-east corner
      { const rk = []; const rx = -9.1, rz = -4.6; for (let k = 0; k < 9; k++) rk.push(at(cylM(0.005, 0.005, 1.1, 4), rx - 0.4 + k * 0.1, 0.9, rz, 0, Math.PI / 2));
        for (const s of [-1, 1]) { rk.push(at(boxM(0.9, 0.02, 0.02), rx, 0.9, rz + s * 0.55)); rk.push(at(boxM(0.02, 0.95, 0.02), rx - 0.45, 0.45, rz + s * 0.45, 0, s * 0.25)); rk.push(at(boxM(0.02, 0.95, 0.02), rx + 0.45, 0.45, rz + s * 0.45, 0, s * 0.25)); }
        st(merge(rk), sm(0xf4f4f2, 0.4)); st(at(boxM(0.6, 0.06, 0.4), rx, 0.94, rz - 0.15), sm(0x1d1e22, 0.95)); st(at(boxM(0.3, 0.04, 0.5), rx + 0.2, 0.93, rz + 0.25), sm(0xf2f2ee, 0.9));
        C(rx - 0.48, rz - 0.58, rx + 0.48, rz + 0.58); }
      { const ball = add(new THREE.SphereGeometry(0.3, 24, 16), sm(0x2457c9, 0.35)); ball.position.set(-9.0, 0.31, -5.3); this.prop(ball, 'כדור פיזיו', 1.2, { shape: 'ball', mat: 'ball' }); }
      { const bx0 = X1 - 0.34, bz0 = -2.0, bz1 = -1.45; st(merge([at(boxM(0.34, 2.0, 0.02), X1 - 0.17, 1.0, bz0), at(boxM(0.34, 2.0, 0.02), X1 - 0.17, 1.0, bz1), ...[0.02, 0.42, 0.82, 1.22, 1.62, 1.99].map((y) => at(boxM(0.34, 0.02, bz1 - bz0), X1 - 0.17, y, (bz0 + bz1) / 2))]), white);
        for (let s = 0; s < 4; s++) for (let k = 0; k < 4; k++) st(at(boxM(0.26, 0.12 + R4() * 0.18, 0.1), X1 - 0.18, 0.04 + s * 0.4 + 0.12, bz0 + 0.08 + k * 0.12), sm([0x2f6fd0, 0xe8452c, 0xf3d23a, 0x3fae49, 0x9a6fd0, 0xf4f4f0][(s * 4 + k) % 6], 0.6));
        C(bx0, bz0, X1, bz1); }
      // a bunting of little flags along the east wall, a big glowing globe lamp
      { const fl = []; for (let k = 0; k < 14; k++) { const t = k / 13, z = -5.4 + t * 2.0, y = 2.35 - Math.sin(t * Math.PI) * 0.12; const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -0.05), new THREE.Vector3(0, 0, 0.05), new THREE.Vector3(0, -0.13, 0)]); g.computeVertexNormals(); g.translate(X1 - 0.01, y, z); fl.push(g); }
        add(merge(fl), new THREE.MeshStandardMaterial({ color: 0x9fd8c0, roughness: 0.8, side: THREE.DoubleSide }), { cast: false }).userData.noPhys = true; }
      { const gm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f4ff, emissiveIntensity: 0, roughness: 0.3 }); this.globeLampMat = gm;
        add(at(new THREE.SphereGeometry(0.2, 24, 16), -10.1, 2.25, -2.9), gm, { cast: false }).userData.noPhys = true; st(at(cylM(0.004, 0.004, 0.3, 4), -10.1, 2.6, -2.9), black); }
      for (const [m, list] of parts) add(merge(list), m);
    }
    // --- bedroom: rebuilt from photos of the real room (3.6 x 5.6 m). Desk under the shuttered window, a
    // second window round the corner, two single beds, wardrobe + bookcase on the far wall, door in the
    // west wall by the north corner. No people, screens off, no name plaque, no brand logos or cartoon stickers.
    {
      const R2 = rnd(21);
      const X0 = -4.74, X1 = -1.127, Z0 = -5.7, Z1 = -0.06, CH = 2.75, N = Z1 + 1.4; // N: how far the north-wall furniture moved when the room grew
      const tl = new THREE.TextureLoader();
      const photo = (file, rx = 1, ry = 1) => { const t = tl.load(`assets/room/${file}`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rx !== 1 || ry !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } return t; };
      // photos already carry the room's light, so they glow a little on their own (dimmed at night in main.js)
      this.photoMats = this.photoMats || [];
      const photoMat = (file, o = {}) => { const t = photo(file); const mm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, ...o }); this.photoMats.push(mm); return mm; };
      const sm = (c, r = 0.5, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
      const white = sm(0xf2f1ec, 0.45), cream = sm(0xebe3cf, 0.5), greyLam = sm(0xd6d6d2, 0.4), oak = sm(0xdcc8a6, 0.55);
      const black = sm(0x18191b, 0.55), red = sm(0xc81e32, 0.5), bronze = sm(0x5b4d3d, 0.45, 0.35), steel = sm(0xb9bcc0, 0.3, 0.9);
      const glassM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.9, transparent: true, opacity: 0.15, depthWrite: false });
      const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
      const fab = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.92, normalMap: this.T.fabric.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), ...o });
      // static parts are batched per material and merged at the end of the block
      const bucket = new Map();
      const st = (g, mat) => { if (!bucket.has(mat)) bucket.set(mat, []); bucket.get(mat).push(g); return g; };
      const deco = (geo, mat, x, y, z, ry = 0) => { const m = add(geo, mat, { cast: false }); m.position.set(x, y, z); m.rotation.y = ry; m.userData.noPhys = true; return m; };
      // crumpled cloth: a subdivided slab whose top is pushed around by noise and whose edges droop
      const crumple = (w, d, h, seed, droop = 0.06) => {
        const g = new THREE.BoxGeometry(w, h, d, 20, 1, 22), p = g.attributes.position, Rn = rnd(seed);
        const waves = Array.from({ length: 6 }, () => [Rn() * 9 + 3, Rn() * 9 + 3, Rn() * 6, 0.008 + Rn() * 0.018]);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i); let y = p.getY(i);
          let n = 0; for (const [a, b, ph, amp] of waves) n += Math.sin(x * a + ph) * Math.cos(z * b - ph) * amp;
          const edge = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2));
          if (y > 0) y += n + 0.02; y -= Math.pow(Math.max(0, edge - 0.82) / 0.18, 2) * droop;
          p.setY(i, y);
        }
        g.computeVertexNormals(); return g;
      };
      // a heap of cloth: crumpled slab, then lumps on top
      const heap = (w, d, seed) => { const g = crumple(w, d, 0.04, seed, 0.09), p = g.attributes.position, Rn = rnd(seed + 5); const bumps = Array.from({ length: 4 }, () => [(Rn() - 0.5) * w * 0.6, (Rn() - 0.5) * d * 0.6, 0.05 + Rn() * 0.07]); for (let i = 0; i < p.count; i++) { if (p.getY(i) <= 0) continue; let h = 0; for (const [bx, bz, a] of bumps) h += a * Math.exp(-((p.getX(i) - bx) ** 2 + (p.getZ(i) - bz) ** 2) / (0.02 * (w + d))); p.setY(i, p.getY(i) + h); } g.computeVertexNormals(); return g; };

      // ---- walls, floor, ceiling ----
      const wpaint = new THREE.MeshStandardMaterial({ color: 0xf3f3f1, roughness: 0.92, normalMap: this.T.paint?.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) });
      const skin = (w, h, x, y, z, ry) => deco(new THREE.PlaneGeometry(w, h), wpaint, x, y, z, ry);
      // west wall, door at z DA..DB by the north corner
      const DA = -1.15, DB = -0.35;
      skin(DA - Z0, CH, X0 + 0.003, CH / 2, (Z0 + DA) / 2, Math.PI / 2); skin(Z1 - DB, CH, X0 + 0.003, CH / 2, (Z1 + DB) / 2, Math.PI / 2);
      skin(DB - DA, CH - 2.1, X0 + 0.003, (CH + 2.1) / 2, (DA + DB) / 2, Math.PI / 2);
      skin(Z1 - Z0, CH, X1 - 0.003, CH / 2, (Z0 + Z1) / 2, -Math.PI / 2);   // east wall
      skin(X1 - X0, CH, (X0 + X1) / 2, CH / 2, Z1 - 0.003, Math.PI);      // north wall
      // south wall around the window (x -3.55..-1.32, y 0.88..2.3)
      skin(-3.55 - X0, CH, (X0 - 3.55) / 2, CH / 2, Z0 + 0.003, 0); skin(X1 + 1.32, CH, (X1 - 1.32) / 2, CH / 2, Z0 + 0.003, 0);
      skin(2.23, 0.88, -2.435, 0.44, Z0 + 0.003, 0); skin(2.23, CH - 2.3, -2.435, (CH + 2.3) / 2, Z0 + 0.003, 0);
      // the real ceiling reads bright white: a little self-light stands in for bounce light (dims with the lights)
      const ceilM = wpaint.clone(); ceilM.emissive = new THREE.Color(0x8c8c8c); this.photoMats.push(ceilM);
      { const c = deco(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), ceilM, (X0 + X1) / 2, CH - 0.004, (Z0 + Z1) / 2); c.rotation.x = Math.PI / 2; }
      // cream 45 cm ceramic tiles with grey grout
      const tileTex = cv(512, 512, (g, w, h) => { g.fillStyle = '#c8c0b1'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 228 + Math.round(R2() * 8); g.fillStyle = `rgb(${v},${v - 6},${v - 17})`; g.fillRect(i * 256 + 2, j * 256 + 2, 252, 252); for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(${R2() < 0.5 ? '255,255,255' : '150,140,125'},0.06)`; g.fillRect(i * 256 + 2 + R2() * 250, j * 256 + 2 + R2() * 250, 3, 3); } } });
      tileTex.repeat.set(1 / 0.9, 1 / 0.9);
      { const f = deco(planeM(X1 - X0, Z1 - Z0), new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.25, metalness: 0.0 }), (X0 + X1) / 2, 0.016, (Z0 + Z1) / 2); f.receiveShadow = true; }
      // tile skirting
      const skirtM = sm(0xe6dfd1, 0.3);
      st(at(boxM(X1 - X0, 0.07, 0.012), (X0 + X1) / 2, 0.035, Z1 - 0.006), skirtM);
      st(at(boxM(-3.55 - X0 + 2.23 + X1 + 1.32, 0.07, 0.012), (X0 + X1) / 2, 0.035, Z0 + 0.006), skirtM);
      st(at(boxM(0.012, 0.07, Z1 - Z0), X1 - 0.006, 0.035, (Z0 + Z1) / 2), skirtM);
      st(at(boxM(0.012, 0.07, DA - Z0), X0 + 0.006, 0.035, (Z0 + DA) / 2), skirtM); st(at(boxM(0.012, 0.07, Z1 - DB), X0 + 0.006, 0.035, (Z1 + DB) / 2), skirtM);

      // ---- main window: bronze two-pane sliding frame, roller shutter down behind the glass ----
      this.shutterMat = photoMat('shutter.jpg', { roughness: 0.35 }); this.photoMats.pop();
      deco(new THREE.PlaneGeometry(2.2, 1.4), this.shutterMat, -2.435, 1.59, -5.836);
      const wx0 = -3.55, wx1 = -1.32, wy0 = 0.88, wy1 = 2.3, wz = -5.79, ww = wx1 - wx0, wm = (wx0 + wx1) / 2;
      st(at(boxM(ww, 0.075, 0.12), wm, wy0 + 0.037, wz - 0.01), bronze); st(at(boxM(ww, 0.075, 0.12), wm, wy1 - 0.037, wz - 0.01), bronze);
      st(at(boxM(0.075, wy1 - wy0, 0.12), wx0 + 0.037, (wy0 + wy1) / 2, wz - 0.01), bronze); st(at(boxM(0.075, wy1 - wy0, 0.12), wx1 - 0.037, (wy0 + wy1) / 2, wz - 0.01), bronze);
      for (const [x, dz] of [[wm - 0.03, 0.025], [wm + 0.03, -0.025]]) st(at(boxM(0.06, wy1 - wy0 - 0.1, 0.045), x, (wy0 + wy1) / 2, wz + dz), bronze);
      st(at(boxM(0.025, 0.12, 0.02), wx0 + 0.09, 1.55, wz + 0.06), bronze); st(at(boxM(0.025, 0.12, 0.02), wx1 - 0.09, 1.55, wz + 0.06), bronze);
      st(at(boxM(ww + 0.14, CH - wy1 - 0.05, 0.04), wm, (wy1 + CH - 0.05) / 2, Z0 + 0.02), bronze);   // shutter box
      st(at(boxM(ww + 0.04, 0.03, 0.2), wm, wy0 - 0.015, Z0 - 0.06), sm(0xe9e4da, 0.3));          // sill
      // ---- second window on the east wall by the corner (shutter down; it backs onto the neighbours) ----
      const shutter2 = photoMat('shutter.jpg', { roughness: 0.35 }); this.photoMats.pop(); this.shutterMat2 = shutter2;
      const v0 = -5.55, v1 = -4.6, vm = (v0 + v1) / 2, vw = v1 - v0, vx = X1 - 0.004;
      deco(new THREE.PlaneGeometry(vw, wy1 - wy0), shutter2, vx, (wy0 + wy1) / 2, vm, -Math.PI / 2);
      deco(new THREE.PlaneGeometry(vw, wy1 - wy0), glassM, X1 - 0.05, (wy0 + wy1) / 2, vm, -Math.PI / 2);
      st(at(boxM(0.1, 0.05, vw + 0.1), X1 - 0.05, wy0, vm), bronze); st(at(boxM(0.1, 0.05, vw + 0.1), X1 - 0.05, wy1, vm), bronze);
      st(at(boxM(0.1, wy1 - wy0, 0.05), X1 - 0.05, (wy0 + wy1) / 2, v0 - 0.025), bronze); st(at(boxM(0.1, wy1 - wy0, 0.05), X1 - 0.05, (wy0 + wy1) / 2, v1 + 0.025), bronze);
      st(at(boxM(0.045, wy1 - wy0, 0.06), X1 - 0.06, (wy0 + wy1) / 2, vm), bronze);
      st(at(boxM(0.04, CH - wy1 - 0.05, vw + 0.14), X1 - 0.02, (wy1 + CH - 0.05) / 2, vm), bronze);
      // ---- the pillar between the window and bed A, two sockets on it ----
      const PZ0 = -4.38, PZ1 = -4.0, PX = X1 - 0.2;
      st(at(boxM(0.2, CH, PZ1 - PZ0), X1 - 0.1, CH / 2, (PZ0 + PZ1) / 2), wpaint);
      C(PX, PZ0, X1, PZ1);
      const plates = [];
      const plate = (x, y, z, ry, w = 0.075, h = 0.12) => plates.push(at(boxM(w, h, 0.012), x, y, z, ry));
      plate(PX - 0.006, 1.0, -4.23, Math.PI / 2); plate(PX - 0.006, 1.0, -4.15, Math.PI / 2);

      // ---- door in the west wall by the north corner: white leaf, lever handle, standing open into the room ----
      st(at(boxM(0.03, 2.1, 0.07), X0 + 0.015, 1.05, DA - 0.035), white); st(at(boxM(0.03, 2.1, 0.07), X0 + 0.015, 1.05, DB + 0.035), white);
      st(at(boxM(0.03, 0.07, DB - DA + 0.14), X0 + 0.015, 2.135, (DA + DB) / 2), white);
      st(at(boxM(0.12, 2.1, 0.03), X0 - 0.06, 1.05, DA + 0.015), white); st(at(boxM(0.12, 2.1, 0.03), X0 - 0.06, 1.05, DB - 0.015), white);
      const dpv = new THREE.Group(); dpv.position.set(X0, 0, DB - 0.02); grp.add(dpv);
      const leaf = this.mesh(at(boxM(0.04, 2.02, 0.76), 0, 1.02, -0.39), white, { parent: dpv });
      for (const s of [-1, 1]) { this.mesh(at(cylM(0.022, 0.022, 0.03, 12), s * 0.03, 1.0, -0.69, 0, 0, Math.PI / 2), steel, { parent: dpv }); this.mesh(at(boxM(0.025, 0.02, 0.13), s * 0.05, 1.0, -0.63), steel, { parent: dpv }); this.mesh(at(cylM(0.009, 0.009, 0.02, 8), s * 0.025, 0.92, -0.69, 0, 0, Math.PI / 2), steel, { parent: dpv }); }
      const doorCol = C(X0 - 0.06, DA, X0 + 0.02, DB);
      const dst = { open: true, a: 1 }; doorCol.on = false;
      const dact = { label: () => dst.open ? 'לסגור את הדלת' : 'לפתוח את הדלת', run: () => { dst.open = !dst.open; doorCol.on = !dst.open; this.onSound?.('door'); } };
      dpv.children.forEach((m) => { m.userData.action = dact; m.userData.noPhys = true; this.interact.push(m); });
      this.updaters.push((dt) => { dst.a += ((dst.open ? 1 : 0) - dst.a) * Math.min(1, dt * 4); dpv.rotation.y = -dst.a * 1.53; });
      // AC vent above the door, light switches, earth sticker by the window
      const vent = [at(boxM(0.02, 0.17, 0.5), X0 + 0.01, 2.5, (DA + DB) / 2)]; for (let k = 0; k < 7; k++) vent.push(at(boxM(0.025, 0.01, 0.46), X0 + 0.02, 2.44 + k * 0.02, (DA + DB) / 2));
      st(merge(vent), M.whiteGloss);
      const swPlates = [at(boxM(0.012, 0.12, 0.075), X0 + 0.006, 1.22, DA - 0.14), at(boxM(0.012, 0.12, 0.075), X0 + 0.006, 1.12, -4.78), at(boxM(0.012, 0.13, 0.13), X1 - 0.006, 1.3, -3.88)];
      act(add(merge(swPlates), M.whiteGloss, { cast: false }), () => this.lightsOff ? 'להדליק את האור' : 'לכבות את האור', () => { this.lightsOff = !this.lightsOff; this.onSound?.('tap'); });
      deco(new THREE.PlaneGeometry(0.55, 0.55), photoMat('earth.png', { transparent: true, alphaTest: 0.05 }), -3.98, 1.95, Z0 + 0.006, 0);
      // three sockets low by bed A's pillow, one by the pillar
      for (const z of [-2.3, -2.39, -2.48]) plate(X1 - 0.006, 0.72, z + N, -Math.PI / 2, 0.075); plate(X1 - 0.006, 0.3, -3.9, -Math.PI / 2, 0.08, 0.08);
      st(merge(plates), M.whiteGloss);
      // the poster wall over bed A (photographed): red pixel-art canvas, creeper, painting, dreamcatcher
      const canvasOn = (file, w, h, z, y, d = 0.02) => { st(at(boxM(d, h, w), X1 - d / 2 - 0.001, y, z), sm(0xf4f1ea, 0.8)); deco(new THREE.PlaneGeometry(w, h), photoMat(file, { roughness: 0.85 }), X1 - d - 0.002, y, z, -Math.PI / 2); };
      canvasOn('poster_red.jpg', 0.3, 0.3, -2.35, 1.62, 0.03); canvasOn('poster_green.jpg', 0.24, 0.26, -1.73, 1.62); canvasOn('poster_color.jpg', 0.19, 0.27, -1.315, 1.62, 0.025);
      deco(new THREE.PlaneGeometry(0.2, 0.33), photoMat('dreamcatcher.png', { transparent: true, alphaTest: 0.1, side: THREE.DoubleSide }), X1 - 0.008, 1.58, -0.92, -Math.PI / 2);

      // ---- beds ----
      const sideMat = photoMat('bed_side.jpg', { roughness: 0.5 });
      // single bed along z: frame, side panel (photographed mint trundle on bed B), head/foot boards
      const bedAt = (cx, cz, side, frame, sheet, duvet, pillowM, pillowEnd, headH, drawers) => {
        const g = new THREE.Group(); g.position.set(cx, 0, cz); grp.add(g);
        const m = (geo, mat) => this.mesh(geo, mat, { parent: g });
        m(at(boxM(0.95, 0.34, 1.9), 0, 0.17, 0), frame);
        if (drawers) { const sp = m(new THREE.PlaneGeometry(1.86, 0.3), sideMat); sp.position.set(side * 0.477, 0.17, 0); sp.rotation.y = side * Math.PI / 2; sp.userData.noPhys = true; }
        else for (const z of [-0.48, 0.48]) m(at(boxM(0.01, 0.2, 0.86), side * 0.478, 0.17, z), sm(0xe9e9e5, 0.4));
        for (const [z, h] of [[pillowEnd * 0.965, headH], [-pillowEnd * 0.965, 0.58]]) {
          m(at(boxM(0.95, h - 0.3, 0.035), 0, 0.3 + (h - 0.3) / 2, z), frame);
          for (const s of [-1, 1]) m(at(boxM(0.05, h + 0.02, 0.05), s * 0.455, (h + 0.02) / 2, z), frame);
        }
        const mat = m(at(rb(0.9, 0.17, 1.86, 0.05), 0, 0.43, 0), sheet);
        const duv = duvet ? m(at(crumple(0.98, 1.0, 0.05, 7 + side), 0, 0.54, -pillowEnd * 0.35), duvet) : null; if (duv) duv.rotation.y = 0.04;
        const pil = m(at(rb(0.6, 0.13, 0.4, 0.06), 0, 0.585, pillowEnd * 0.68), pillowM);
        return { g, mat, pil };
      };
      const sheetA = fab(null, { color: 0x9fb2e6 }), fleeceA = fab(photo('blanket_teal.jpg', 2, 3)), lilacB = fab(photo('bedding_lilac.jpg', 2, 4));
      // bed A: white, along the east wall, head at the wardrobe; bed B: cream with the mint trundle, head by the window
      const A = bedAt(X1 - 0.475, -3.01 + N, -1, white, sheetA, null, sm(0xf1f1ee, 0.9), 1, 0.7, false);
      const B = bedAt(X0 + 0.475, -3.825, 1, cream, lilacB, null, sm(0x22b1a2, 0.85), -1, 0.82, true);
      act(A.mat, () => 'ללכת לישון', () => L.do('sleep')); act(B.mat, () => 'ללכת לישון', () => L.do('sleep'));
      this.prop(A.pil, 'כרית', 0.6, { mat: 'soft' }); this.prop(B.pil, 'כרית', 0.6, { mat: 'soft' });
      C(X1 - 0.95, -3.97 + N, X1, -2.02 + N); C(X0, -4.8, X0 + 0.95, -2.85);
      // bed A: blue fleece blanket in a heap, a plastic bag with a white box on it
      add(at(heap(0.75, 0.7, 41), X1 - 0.5, 0.535, -3.45 + N), fleeceA, { cast: true }).userData.noPhys = true;
      add(at(heap(0.5, 0.4, 43), X1 - 0.55, 0.535, -2.88 + N), fleeceA).userData.noPhys = true;
      this.prop(add(at(boxM(0.3, 0.08, 0.24), X1 - 0.5, 0.56, -3.75 + N, 0.3), sm(0xf6f6f4, 0.6)), 'קופסה לבנה', 0.4, { mat: 'wood' });
      add(at(heap(0.42, 0.36, 47), X1 - 0.5, 0.56, -3.72 + N), sm(0xffffff, 0.15, 0, { transparent: true, opacity: 0.35, depthWrite: false }), { cast: false }).userData.noPhys = true;
      // bed B: grey blanket, turquoise clothes, the black glass box with schoolbooks at the foot
      add(at(heap(0.55, 0.6, 51), X0 + 0.5, 0.535, -3.66), fab(null, { color: 0xc9c7c2 })).userData.noPhys = true;
      this.prop(add(at(heap(0.42, 0.4, 53), X0 + 0.42, 0.545, -4.05), fab(null, { color: 0x1fb5c9 })), 'בגדים', 0.5, { mat: 'soft' });
      const bx = new THREE.Group(); grp.add(bx);
      this.mesh(at(boxM(0.36, 0.22, 0.42), X0 + 0.5, 0.63, -3.15), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.1, transparent: true, opacity: 0.82 }), { parent: bx });
      const books = [0x2f6fd0, 0xf4f4f0, 0x6bbf4a, 0xe8d24a, 0xf4f4f0];
      books.forEach((c, k) => this.mesh(at(boxM(0.3 - k * 0.01, 0.022, 0.4 - k * 0.012), X0 + 0.5 + (R2() - 0.5) * 0.03, 0.752 + k * 0.023, -3.15, (R2() - 0.5) * 0.25), sm(c, 0.7), { parent: bx }));
      this.prop(bx, 'קופסה עם ספרים', 3, { mat: 'plastic' });

      // ---- wardrobe in the north-east corner: open shelf column (photographed) + sliding door ----
      const WX0 = -2.55, WZ0 = Z1 - 0.6, WT = 2.5;
      const carc = [at(boxM(0.02, WT, 0.6), WX0 + 0.01, WT / 2, (WZ0 + Z1) / 2), at(boxM(0.02, WT, 0.6), X1 - 0.01, WT / 2, (WZ0 + Z1) / 2), at(boxM(0.02, WT, 0.58), -1.75, WT / 2, (WZ0 + Z1) / 2 + 0.01),
        at(boxM(X1 - WX0, 0.025, 0.6), (WX0 + X1) / 2, WT - 0.012, (WZ0 + Z1) / 2), at(boxM(X1 - WX0, 0.06, 0.58), (WX0 + X1) / 2, 0.03, (WZ0 + Z1) / 2 + 0.01), at(boxM(X1 - WX0, WT, 0.01), (WX0 + X1) / 2, WT / 2, Z1 - 0.005)];
      for (let k = 1; k < 6; k++) carc.push(at(boxM(0.11, 0.018, 0.55), (WX0 + 0.02 + -2.42) / 2, k * 0.42, (WZ0 + Z1) / 2));
      st(merge(carc), greyLam);
      st(at(boxM(X1 - WX0, 0.03, 0.03), (WX0 + X1) / 2, WT - 0.04, WZ0 + 0.015), sm(0xa9acb0, 0.3, 0.7));   // door track
      deco(new THREE.PlaneGeometry(0.58, 2.24), photoMat('shelves_open.jpg', { roughness: 0.8 }), -1.44, 1.32, WZ0 + 0.06, Math.PI);
      st(at(boxM(0.58, 0.14, 0.01), -1.44, 0.13, WZ0 + 0.3), sm(0x2a2b2e, 0.9));
      // hanging clothes behind the sliding door
      const hang = []; for (let k = 0; k < 9; k++) hang.push(at(boxM(0.04, 0.7 + R2() * 0.3, 0.44), -2.4 + k * 0.07, 1.6, (WZ0 + Z1) / 2));
      st(merge(hang), sm(0x3d4654, 0.95)); st(at(cylM(0.012, 0.012, 0.8, 8), -2.12, 2.1, (WZ0 + Z1) / 2, 0, 0, Math.PI / 2), M.chrome);
      const wdoor = new THREE.Group(); wdoor.position.set(-2.1, 0, WZ0 - 0.015); grp.add(wdoor);
      const wd1 = this.mesh(at(boxM(0.62, 2.36, 0.02), 0, 1.24, 0), sm(0xd7cfbb, 0.35), { parent: wdoor });
      const wd2 = this.mesh(new THREE.PlaneGeometry(0.62, 2.36), photoMat('wardrobe_door.jpg', { roughness: 0.3 }), { parent: wdoor, cast: false }); wd2.position.set(0, 1.24, -0.0105); wd2.rotation.y = Math.PI;
      for (const s of [-1, 1]) this.mesh(at(boxM(0.015, 2.36, 0.03), s * 0.31, 1.24, 0), sm(0xa9acb0, 0.3, 0.7), { parent: wdoor });
      const wst = { open: false, a: 0 };
      const wact = { label: () => wst.open ? 'לסגור את הארון' : 'לפתוח את הארון', run: () => { wst.open = !wst.open; this.onSound?.('door'); } };
      wdoor.children.forEach((m) => { m.userData.action = wact; m.userData.noPhys = true; this.interact.push(m); });
      this.updaters.push((dt) => { wst.a += ((wst.open ? 1 : 0) - wst.a) * Math.min(1, dt * 5); wdoor.position.x = -2.1 + wst.a * 0.62; wdoor.position.z = WZ0 - 0.015 - wst.a * 0.03; });
      C(WX0, WZ0 - 0.03, X1, Z1);
      // ---- bookcase in the corner niche (photographed books), a pink basket and papers on top ----
      const BX0 = -3.17, BX1 = -2.56, BZ = Z1 - 0.3, BH = 1.62;
      st(merge([at(boxM(0.02, BH, 0.3), BX0 + 0.01, BH / 2, Z1 - 0.15), at(boxM(0.02, BH, 0.3), BX1 - 0.01, BH / 2, Z1 - 0.15), at(boxM(BX1 - BX0, 0.025, 0.3), (BX0 + BX1) / 2, BH - 0.012, Z1 - 0.15), at(boxM(BX1 - BX0, 0.05, 0.3), (BX0 + BX1) / 2, 0.025, Z1 - 0.15)]), white);
      deco(new THREE.PlaneGeometry(BX1 - BX0 - 0.03, BH - 0.06), photoMat('bookcase.jpg', { roughness: 0.8 }), (BX0 + BX1) / 2, BH / 2, BZ - 0.005, Math.PI);
      add(at(rb(0.34, 0.15, 0.24, 0.02), -2.95, BH + 0.08, Z1 - 0.15), sm(0xd8344d, 0.5));
      add(at(heap(0.3, 0.24, 61), -2.72, BH + 0.02, Z1 - 0.16), sm(0xf0f0ee, 0.3, 0, { transparent: true, opacity: 0.6 }), { cast: false }).userData.noPhys = true;
      st(at(boxM(0.26, 0.04, 0.2), -2.7, BH + 0.02, Z1 - 0.15), sm(0xf3f1ea, 0.8));
      C(BX0, BZ, BX1, Z1);

      // ---- desks under the window: white frames, light-oak tops, lower shelves, a riser shelf along the sill ----
      const DX0 = -3.5, DX1 = -1.72, DZ0 = Z0 + 0.02, DZ1 = Z0 + 0.62, DY = 0.75;
      st(at(boxM(DX1 - DX0, 0.025, DZ1 - DZ0), (DX0 + DX1) / 2, DY - 0.012, (DZ0 + DZ1) / 2), oak);
      for (const x of [DX0 + 0.03, -2.62, DX1 - 0.03]) {
        for (const z of [DZ0 + 0.04, DZ1 - 0.04]) st(at(boxM(0.035, DY - 0.03, 0.035), x, (DY - 0.03) / 2, z), white);
        st(at(boxM(0.035, 0.035, DZ1 - DZ0 - 0.06), x, 0.03, (DZ0 + DZ1) / 2), white); st(at(boxM(0.035, 0.035, DZ1 - DZ0 - 0.06), x, DY - 0.05, (DZ0 + DZ1) / 2), white);
      }
      for (const [a, b] of [[DX0 + 0.05, -2.64], [-2.6, DX1 - 0.05]]) { st(at(boxM(b - a, 0.02, 0.22), (a + b) / 2, 0.14, DZ0 + 0.13), oak); st(at(boxM(b - a, 0.02, 0.22), (a + b) / 2, 0.42, DZ0 + 0.13), oak); }
      // riser shelf on white posts, a wire grid panel on the right
      const RY = 1.0, RZ = DZ0 + 0.11;
      st(at(boxM(DX1 - DX0 - 0.04, 0.02, 0.2), (DX0 + DX1) / 2, RY, RZ), oak);
      for (const x of [DX0 + 0.05, -2.62, DX1 - 0.05]) st(at(boxM(0.025, RY - DY, 0.025), x, (RY + DY) / 2, RZ), white);
      const grid = []; for (let k = 0; k < 7; k++) grid.push(at(boxM(0.006, 0.3, 0.006), -2.5 + k * 0.06, 1.17, DZ0 + 0.05)); for (let k = 0; k < 6; k++) grid.push(at(boxM(0.36, 0.006, 0.006), -2.32, 1.03 + k * 0.06, DZ0 + 0.05));
      st(merge(grid), white);
      // things on the riser: deodorant, glue sticks, a small black box, sticky notes, a little figure
      const can = (x, h, c) => st(at(cylM(0.024, 0.024, h, 12), x, RY + 0.01 + h / 2, RZ), sm(c, 0.3, 0.4));
      can(-3.3, 0.15, 0x1d2a2e); can(-2.98, 0.11, 0x1f4fd8); can(-2.7, 0.11, 0x1f4fd8); can(-1.95, 0.08, 0xe4e6ea);
      st(at(boxM(0.22, 0.09, 0.08), -3.37 + 0.25, RY + 0.055, RZ), black); st(at(boxM(0.08, 0.06, 0.08), -2.2, RY + 0.04, RZ), sm(0xe93a5b, 0.6));
      st(at(boxM(0.08, 0.004, 0.08), -3.45, RY + 0.012, RZ + 0.03), sm(0xff6fa8, 0.9));
      st(at(cylM(0.004, 0.004, 0.25, 6), -3.44, RY + 0.13, RZ - 0.04), white); st(at(new THREE.SphereGeometry(0.025, 10, 8), -3.44, RY + 0.26, RZ - 0.04), red);
      // a white drawer cabinet at the west end with a laptop on it
      st(at(boxM(0.45, 0.72, 0.5), -3.74, 0.36, Z0 + 0.27), white);
      for (let k = 0; k < 3; k++) { st(at(boxM(0.41, 0.2, 0.01), -3.74, 0.13 + k * 0.23, Z0 + 0.525), sm(0xf7f7f4, 0.35)); st(at(boxM(0.1, 0.012, 0.012), -3.74, 0.21 + k * 0.23, Z0 + 0.535), steel); }
      this.pcMat = new THREE.MeshStandardMaterial({ color: 0x050607, emissive: 0x000000, roughness: 0.12, metalness: 0.2 });
      const laptop = (x, z, ry, kbGlow) => {
        const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; grp.add(g);
        const y = x < -3.5 ? 0.725 : DY;
        this.mesh(at(boxM(0.36, 0.02, 0.25), 0, y + 0.01, 0), black, { parent: g });
        if (kbGlow) this.mesh(at(new THREE.PlaneGeometry(0.3, 0.1), 0, y + 0.0205, 0.0, 0, -Math.PI / 2), sm(0x0a2a3a, 0.4, 0, { emissive: 0x28b8ff, emissiveIntensity: 0.35 }), { parent: g, cast: false });
        const lid = new THREE.Group(); lid.position.set(0, y + 0.02, -0.125); lid.rotation.x = -0.25; g.add(lid);
        this.mesh(at(boxM(0.36, 0.24, 0.012), 0, 0.12, 0), black, { parent: lid });
        this.mesh(at(new THREE.PlaneGeometry(0.33, 0.2), 0, 0.125, 0.0065), this.pcMat, { parent: lid, cast: false });
      };
      laptop(-3.74, -5.33, 0.15, false); laptop(-1.92, -5.28, -0.1, true);
      const scr = (w, h, x, z, ry) => {
        const g = new THREE.Group(); g.position.set(x, DY, z); g.rotation.y = ry; grp.add(g);
        this.mesh(at(boxM(0.24, 0.015, 0.18), 0, 0.008, 0), black, { parent: g });
        this.mesh(at(boxM(0.04, 0.32, 0.03), 0, 0.17, -0.05), black, { parent: g });
        this.mesh(at(boxM(w + 0.016, h + 0.016, 0.025), 0, 0.19 + h / 2, -0.03), black, { parent: g });
        return this.mesh(at(new THREE.PlaneGeometry(w, h), 0, 0.19 + h / 2, -0.0165), this.pcMat, { parent: g, cast: false });
      };
      const pc = scr(0.53, 0.3, -3.05, -5.42, 0.08); scr(0.6, 0.35, -2.25, -5.42, -0.05);
      act(pc, () => 'לעבוד מהמחשב', () => L.do('work'));
      // desk mats, keyboards (RGB), a stream-deck style key pad, mouse, a notebook; a desk fan between the screens
      st(at(boxM(0.7, 0.004, 0.32), -3.05, DY + 0.002, -5.26), sm(0x16181b, 0.9)); st(at(boxM(0.75, 0.004, 0.32), -2.2, DY + 0.002, -5.26), sm(0x16181b, 0.9));
      const keyTex = (glow) => cv(256, 64, (g) => { g.fillStyle = '#121214'; g.fillRect(0, 0, 256, 64); for (let r = 0; r < 4; r++) for (let k = 0; k < 15; k++) { g.fillStyle = glow ? `hsl(${190 + k * 4},90%,${45 + r * 5}%)` : '#e9e9ee'; g.fillRect(4 + k * 17, 6 + r * 15, 13, 11); } });
      for (const [x, glow] of [[-3.05, true], [-2.25, false]]) {
        st(at(boxM(0.44, 0.025, 0.14), x, DY + 0.016, -5.2), black);
        const kt = keyTex(glow), km = new THREE.MeshStandardMaterial({ map: kt, roughness: 0.4, emissive: 0xffffff, emissiveMap: kt, emissiveIntensity: glow ? 0.45 : 0.08 });
        deco(at(new THREE.PlaneGeometry(0.42, 0.12), 0, 0, 0, 0, -Math.PI / 2), km, x, DY + 0.03, -5.2);
      }
      st(at(boxM(0.13, 0.03, 0.1), -2.58, DY + 0.02, -5.2, 0.15), black);
      deco(at(new THREE.PlaneGeometry(0.11, 0.08), 0, 0, 0, 0, -Math.PI / 2), new THREE.MeshStandardMaterial({ map: cv(64, 48, (g) => { g.fillStyle = '#0d0f10'; g.fillRect(0, 0, 64, 48); for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) { g.fillStyle = ['#2ee6a0', '#38bdf8', '#f472b6', '#facc15'][(r + k) % 4]; g.fillRect(3 + k * 12, 4 + r * 14, 9, 10); } }), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0.0, roughness: 0.4 }), -2.58, DY + 0.036, -5.2, 0.15);
      st(at(boxM(0.14, 0.006, 0.004), -2.58, DY + 0.007, -5.145, 0.15), sm(0x30ff7a, 0.4, 0, { emissive: 0x30ff7a, emissiveIntensity: 0.9 }));
      add(at(rb(0.06, 0.03, 0.1, 0.014), -2.74, DY + 0.017, -5.2), black);
      st(at(boxM(0.2, 0.012, 0.28), -3.42, DY + 0.008, -5.25, 0.3), sm(0xf3f1e6, 0.8)); st(at(boxM(0.09, 0.003, 0.05), -3.44, DY + 0.016, -5.27, 0.3), sm(0xf5e94a, 0.8));
      const fan = new THREE.Group(); fan.position.set(-2.62, DY, -5.5); grp.add(fan);
      st(at(boxM(0.2, 0.06, 0.12), -2.62, DY + 0.03, -5.5), black);
      this.mesh(at(new THREE.TorusGeometry(0.11, 0.018, 8, 28), 0, 0.26, 0), black, { parent: fan });
      this.mesh(at(new THREE.CylinderGeometry(0.105, 0.105, 0.06, 24, 1, true), 0, 0.26, 0, 0, Math.PI / 2), sm(0x2a2c30, 0.6, 0, { side: THREE.DoubleSide, wireframe: true }), { parent: fan, cast: false });
      this.mesh(at(cylM(0.035, 0.035, 0.07, 14), 0, 0.26, 0, 0, Math.PI / 2), black, { parent: fan });
      // headphones hanging on the hook between the desks, a grey bin and a power strip below
      st(at(boxM(0.02, 0.1, 0.02), -2.62, DY - 0.12, DZ1 - 0.02), black);
      const hp = new THREE.Group(); hp.position.set(-2.62, DY - 0.2, DZ1 - 0.0); grp.add(hp);
      this.mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 20, Math.PI), black, { parent: hp });
      this.mesh(at(cylM(0.05, 0.05, 0.04, 14), -0.09, -0.02, 0, 0, 0, Math.PI / 2), sm(0x1c8fd6, 0.5), { parent: hp });
      this.mesh(at(cylM(0.05, 0.05, 0.04, 14), 0.09, -0.02, 0, 0, 0, Math.PI / 2), red, { parent: hp });
      hp.children.forEach((m) => (m.userData.noPhys = true));
      const bin = new THREE.Group(); bin.position.set(-3.1, 0, -5.24); grp.add(bin);
      this.mesh(at(new THREE.CylinderGeometry(0.15, 0.13, 0.36, 4, 1, true), 0, 0.2, 0, Math.PI / 4), sm(0x9ea4a8, 0.6, 0, { side: THREE.DoubleSide }), { parent: bin });
      this.mesh(at(boxM(0.2, 0.01, 0.2), 0, 0.02, 0), sm(0x9ea4a8, 0.6), { parent: bin });
      this.mesh(at(boxM(0.23, 0.03, 0.23), 0, 0.37, 0), sm(0xf2f2f0, 0.5), { parent: bin });
      this.prop(bin, 'פח', 1.2, { mat: 'plastic' });
      st(at(boxM(0.3, 0.04, 0.06), -2.4, 0.04, -5.55), sm(0xf0f0ee, 0.5));
      // a little LED strip under the riser (lights up at night, like the old bedside lamp)
      this.bedLampMat = new THREE.MeshStandardMaterial({ color: 0xf2eadb, emissive: 0xffe2b8, emissiveIntensity: 0, roughness: 0.9, side: THREE.DoubleSide });
      st(at(boxM(DX1 - DX0 - 0.1, 0.006, 0.012), (DX0 + DX1) / 2, RY - 0.013, RZ + 0.08), this.bedLampMat);
      C(-3.97, Z0, DX1, DZ1);

      // ---- red/black racing chair (movable, sittable) ----
      const gc = new THREE.Group(); gc.position.set(-2.55, 0.03, -4.62); gc.rotation.y = Math.PI + 0.15; grp.add(gc);
      const cm = (geo, mat) => this.mesh(geo, mat, { parent: gc });
      for (let k = 0; k < 5; k++) { const a = k * 1.2566; cm(at(boxM(0.045, 0.035, 0.32), Math.sin(a) * 0.16, 0.07, Math.cos(a) * 0.16, a), black); cm(at(new THREE.SphereGeometry(0.03, 8, 6), Math.sin(a) * 0.32, 0.03, Math.cos(a) * 0.32), black); }
      cm(at(cylM(0.028, 0.028, 0.35, 10), 0, 0.25, 0), black);
      cm(at(rb(0.5, 0.09, 0.5, 0.03), 0, 0.47, 0.02), black);
      for (const s of [-1, 1]) cm(at(rb(0.09, 0.13, 0.5, 0.04), s * 0.25, 0.51, 0.02), red);
      cm(at(rb(0.36, 0.86, 0.08, 0.03), 0, 0.98, -0.25, 0, -0.1), black);
      for (const s of [-1, 1]) cm(at(rb(0.1, 0.9, 0.12, 0.045), s * 0.22, 0.98, -0.23, s * -0.25, -0.1), red);
      cm(at(rb(0.42, 0.22, 0.1, 0.05), 0, 1.5, -0.3, 0, -0.1), black);
      for (const s of [-1, 1]) cm(at(rb(0.07, 0.07, 0.11, 0.02), s * 0.08, 1.4, -0.28, 0, -0.1), sm(0x050505, 0.9));
      for (const s of [-1, 1]) { cm(at(rb(0.07, 0.03, 0.26, 0.012), s * 0.3, 0.7, 0.02), black); cm(at(boxM(0.03, 0.2, 0.03), s * 0.3, 0.6, 0.02), black); }
      this.prop(gc, 'כיסא גיימינג', 14, { mat: 'plastic', use: { label: 'לשבת', run: (p) => this.onSit?.({ prop: p }) } });

      // ---- floor clutter: three backpacks by the wardrobe, a game box, a cardboard box by bed A's foot ----
      const packs = [[-2.33, -2.25 + N, 0.4, 0x16171a, true], [-2.66, -2.42 + N, -0.3, 0x1b1c20, false], [-2.95, -2.2 + N, 0.15, 0x3a4250, false]];
      for (const [x, z, r, c, stripe] of packs) {
        const bp = new THREE.Group(); bp.position.set(x, 0, z); bp.rotation.y = r; grp.add(bp);
        this.mesh(at(rb(0.32, 0.42, 0.2, 0.07), 0, 0.215, 0), sm(c, 0.85), { parent: bp });
        this.mesh(at(rb(0.26, 0.2, 0.06, 0.04), 0, 0.15, 0.11), sm(c, 0.85), { parent: bp });
        if (stripe) this.mesh(at(boxM(0.14, 0.04, 0.005), 0, 0.24, 0.142), sm(0xe2462e, 0.7), { parent: bp });
        this.mesh(at(new THREE.TorusGeometry(0.05, 0.008, 5, 12, Math.PI), 0, 0.43, 0), black, { parent: bp });
        this.prop(bp, 'תיק גב', 3, { mat: 'soft' });
      }
      const gb = new THREE.Group(); gb.position.set(-2.6, 0, -2.95 + N); gb.rotation.y = 0.35; grp.add(gb);
      this.mesh(at(boxM(0.42, 0.07, 0.34), 0, 0.037, 0), black, { parent: gb });
      this.mesh(at(boxM(0.42, 0.012, 0.035), 0, 0.074, 0.14), sm(0x9be22d, 0.6), { parent: gb });
      this.prop(gb, 'קופסת משחק', 1.2, { mat: 'wood' });
      this.prop(add(at(boxM(0.36, 0.3, 0.3), -1.62, 0.152, -4.2, 0.1), sm(0xb08a5a, 0.9)), 'קרטון', 1.5, { mat: 'wood' });

      // ---- the airplane pendant lamp (white fuselage, blue wings) ----
      const LX = -2.93, LZ = -2.9, LY = 2.3;
      st(at(cylM(0.07, 0.07, 0.04, 6), LX, CH - 0.02, LZ), sm(0x8fd1b8, 0.6));
      st(at(cylM(0.004, 0.004, CH - LY - 0.1, 4), LX, (CH + LY) / 2 + 0.03, LZ), black);
      const plane = new THREE.Group(); plane.position.set(LX, LY, LZ); plane.rotation.y = 0.6; grp.add(plane);
      const pm = (geo, mat) => { const m = this.mesh(geo, mat, { parent: plane, cast: false }); m.userData.noPhys = true; return m; };
      const lampGlow = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e6, emissiveIntensity: 0, roughness: 0.4 }); this.planeLampMat = lampGlow;
      pm(at(new THREE.CapsuleGeometry(0.07, 0.36, 6, 14), 0, 0, 0, 0, 0, Math.PI / 2), lampGlow);
      const blue = sm(0x2f7fd6, 0.45);
      pm(at(boxM(0.1, 0.012, 0.6), 0.04, 0.0, 0), blue); pm(at(boxM(0.06, 0.01, 0.24), -0.24, 0.02, 0), blue);
      pm(at(boxM(0.07, 0.12, 0.01), -0.25, 0.08, 0), blue); pm(at(boxM(0.01, 0.2, 0.025), 0.26, 0, 0), blue);
      pm(at(cylM(0.02, 0.02, 0.02, 10), 0.25, 0, 0, 0, 0, Math.PI / 2), sm(0x8fd1b8, 0.6));

      for (const [m, list] of bucket) add(merge(list), m);
    }
    // ----- clutter that makes a flat look lived in -----
    const PRM = rnd(21);
    const mm = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    // framed pictures
    const art = (w, h, x, y, z, ry, hue) => {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = Math.round(256 * h / w); const g = cv.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, cv.height); gr.addColorStop(0, `hsl(${hue},45%,70%)`); gr.addColorStop(0.55, `hsl(${hue + 20},40%,55%)`); gr.addColorStop(1, `hsl(${hue + 40},35%,30%)`);
      g.fillStyle = gr; g.fillRect(0, 0, 256, cv.height);
      for (let i = 0; i < 40; i++) { g.fillStyle = `hsla(${hue + PRM() * 80},50%,${30 + PRM() * 50}%,0.35)`; g.beginPath(); g.arc(PRM() * 256, cv.height * (0.5 + PRM() * 0.5), 10 + PRM() * 40, 0, 7); g.fill(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      const fr = new THREE.Group(); fr.position.set(x, y, z); fr.rotation.y = ry; grp.add(fr);
      this.mesh(boxM(w + 0.06, h + 0.06, 0.03), M.black, { parent: fr });
      const pic = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); pic.envMapIntensity = 0.22;
      this.mesh(at(new THREE.PlaneGeometry(w, h), 0, 0, 0.017), pic, { parent: fr, cast: false });
    };
    // bedroom rug, a towel in the bathroom, slippers
    add(merge([at(rb(0.11, 0.04, 0.26, 0.02), -3.25, 0.03, -2.3), at(rb(0.11, 0.04, 0.26, 0.02), -3.1, 0.03, -2.25)]), mm(0x3d4c5c, 1));
    // mail on the dining table, a laptop on the coffee table
    add(at(boxM(0.22, 0.004, 0.11), -5.95, 0.772, 1.05), mm(0xf4f1ea, 0.9));
    add(merge([at(boxM(0.34, 0.015, 0.24), -5.55, 0.428, 4.15), at(boxM(0.34, 0.22, 0.01), -5.55, 0.54, 4.27, 0, -0.25)]), mm(0x9a9ea3, 0.35, 0.8));
    // skirting boards along the walls, power sockets, a split AC unit
    const sk = [];
    const skirt = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0); const g = boxM(x1 !== x0 ? len : 0.015, 0.08, z1 !== z0 ? len : 0.015); g.translate((x0 + x1) / 2, 0.04, (z0 + z1) / 2); sk.push(g); };
    skirt(-11.84, 0.07, -11.84, 4.0); skirt(-11.84, 5.1, -11.84, 5.84); skirt(-11.84, 5.84, -3.2, 5.84); skirt(-8.35, 0.07, -5.62, 0.07);
    skirt(-11.84, -5.84, -7.07, -5.84); skirt(-4.73, -5.84, -1.13, -5.84); skirt(-1.13, -5.84, -1.13, -0.07); skirt(-4.73, -5.84, -4.73, -0.07);
    add(merge(sk), M.ceramic, { cast: false });
    const sockets = [];
    for (const [x, y, z, ry] of [[-1.14, 0.3, 2.0, Math.PI / 2], [-11.694, 0.3, 3.9, Math.PI / 2], [-7.08, 1.1, -3.5, Math.PI / 2], [-1.14, 0.3, -2.0, Math.PI / 2], [-3.9, 1.1, -5.83, 0], [-1.8, 0.3, 5.694, 0]]) sockets.push(at(boxM(0.08, 0.08, 0.012), x, y, z, ry));
    add(merge(sockets), M.whiteGloss, { cast: false });
    // light switches by the doors, a shoe rack by the entrance, a wall shelf with things on it
    const sw = [];
    for (const [x, y, z, ry = 0] of [[-11.694, 1.1, 3.93, Math.PI / 2], [-11.694, 1.24, 3.93, Math.PI / 2], [-5.75, 1.1, 0.07], [-3.45, 1.2, 0.07]]) sw.push(at(boxM(0.08, 0.12, 0.012), x, y, z, ry));
    act(add(merge(sw), M.whiteGloss, { cast: false }), () => this.lightsOff ? 'להדליק את האור' : 'לכבות את האור', () => { this.lightsOff = !this.lightsOff; this.onSound?.('tap'); });
    const shoeM = mm(0x2b2622, 0.7), sneakM = mm(0xe9e7e2, 0.6);
    for (let k = 0; k < 4; k++) this.prop(add(at(rb(0.1, 0.07, 0.25, 0.03), -11.25 + k * 0.13, 0.04, 5.45, 0.2), k < 2 ? shoeM : sneakM), 'נעל', 0.4, { mat: 'soft' });
    // soft contact shadows where furniture meets the floor (ambient light can't reach under/behind it)
    {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
      c.filter = 'blur(12px)'; c.fillStyle = '#000'; c.fillRect(26, 26, 76, 76);
      const tex = new THREE.CanvasTexture(cv);
      const mat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: tex, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const blobs = [[-5.3, 2.88, 2.3, 0.9], [-8.7, 3.6, 0.9, 0.95], [-5.3, 5.47, 1.9, 0.45], [-3.58, 5.46, 0.68, 0.4], [-6.9, 1.25, 2.6, 1.2, 0.35], [-11.47, 3.2, 0.4, 0.85], [-10.77, 2.09, 1.85, 0.62], [-11.39, 0.91, 0.62, 1.7], [-10.2, 0.37, 1.7, 0.62], [-11.32, -3.1, 0.75, 3.6], [-10.1, -0.28, 1.9, 0.45], [-5.3, 4.2, 1.1, 0.6, 0.3], [-9.1, -4.6, 0.9, 1.1, 0.3], [-11.55, 5.4, 0.3, 0.6], [-1.47, 0.4, 0.6, 0.6]];
      for (const [x, z, w, d, o] of blobs) {
        const g = new THREE.PlaneGeometry((w + 0.3) * 1.68, (d + 0.3) * 1.68); g.rotateX(-Math.PI / 2); g.translate(x, 0.012, z);
        const m = add(g, o ? mat.clone() : mat, { cast: false }); if (o) m.material.opacity = o; m.receiveShadow = false;
      }
    }
    // ceiling lights (fixtures + real lights)
    const fixtures = [[-5.6, 4.1], [-10.1, -2.9], [-2.93, -2.9], [-7.06, -1.42], [-10.1, 1.2]];
    this.ceilLampMat = this.ceilLampMat || new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1dd, emissiveIntensity: 0, roughness: 0.4 });
    for (const [x, z] of fixtures) {
      if (x !== -2.93 && x !== -5.6 && !(x === -10.1 && z < 0)) add(at(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 20), x, 2.72, z), this.ceilLampMat, { cast: false }); // the bedroom has its airplane lamp
      const l = new THREE.PointLight(0xffe7cc, 0, 9, 1.6); l.position.set(x, 2.55, z); grp.add(l); this.indoorLights.push(l);
      const fill = new THREE.PointLight(0xfff0e0, 0, 5.5, 0); fill.position.set(x, 1.3, z); fill.userData.fill = true; grp.add(fill); this.indoorLights.push(fill);
    }
    // the room bounds for "inside" detection (world)
    this.homeBounds = { x0: ox - 12, x1: ox - 1, z0: oz - 6, z1: oz + 6 };
  }

  // ---------- grocery (makolet) ----------
  buildGrocery() {
    const M = this.M, bx = 80, bz = 0;
    const inner = this.mesh(planeM(INNER_HALF * 2, INNER_HALF * 2), M.ground, { cast: false }); inner.position.set(bx, G + 0.003, bz);
    // a two-storey commercial strip facing west (towards home), shop at the north end
    const grp = new THREE.Group(); grp.position.set(bx - 22, G, bz); this.scene.add(grp);
    const add = (geo, m, o) => this.mesh(geo, m, { parent: grp, ...o });
    const W = 10, D = 30, H = 4.2;
    // shell of the shop: x local -5..5 (front at x=-5, west), z -15..15 ; shop interior z 5..15
    const walls = [];
    const wl = (w, h, d, x, y, z) => walls.push(at(boxM(w, h, d), x, y, z));
    wl(0.3, H, 10, 4.85, H / 2, 10);             // back
    wl(10, H, 0.3, 0, H / 2, 15);                // north
    wl(10, H, 0.3, 0, H / 2, 5);                 // south (shared)
    wl(0.3, 1.0, 10, -4.85, 0.5, 10);            // front low wall under shop windows
    wl(0.3, 1.0, 10, -4.85, H - 0.5, 10);        // front header
    add(merge(walls), M.plasterCream);
    // door gap in the front: shop windows from z 5.3..8.6 and 10.0..14.7, door 8.6..10.0
    add(merge([at(new THREE.PlaneGeometry(3.3, 2.2), -4.85, 2.1, 6.95, -Math.PI / 2), at(new THREE.PlaneGeometry(4.7, 2.2), -4.85, 2.1, 12.35, -Math.PI / 2)]), M.glass, { cast: false });
    const C = (x0, z0, x1, z1) => this.box(grp.position.x + x0, grp.position.z + z0, grp.position.x + x1, grp.position.z + z1);
    C(4.7, 5, 5, 15); C(-5, 14.85, 5, 15.15); C(-5, 4.85, 5, 5.15); C(-5, 5, -4.7, 8.6); C(-5, 10.0, -4.7, 15);
    // rest of the strip (closed shops) with roller shutters
    add(at(boxM(10, H, 20), 0, H / 2, -5), M.plasterCream); C(-5, -15, 5, 5);
    add(at(boxM(10.2, 0.3, 30.2), 0, H + 0.15, 0), M.plasterGrey);
    // upper offices
    add(at(boxM(10, 3.2, 30), 0, H + 0.3 + 1.6, 0), M.stone);
    const up = new THREE.Group(); up.position.copy(grp.position); this.scene.add(up); up.updateMatrixWorld(true);
    for (let z = -12; z <= 12; z += 3.2) this.windowAt(up, -5, H + 0.3 + 1.6, z, -Math.PI / 2, false);
    for (const z of [-9, 1]) add(at(boxM(0.06, 3.0, 8), -5.03, 1.6, z), M.shutter);
    // shop floor, ceiling, lights
    add(at(planeM(9.4, 9.4), 0, 0.01, 10), M.tiles, { cast: false });
    const ceil = add(planeM(9.4, 9.4), M.paint, { cast: false }); ceil.rotation.x = Math.PI; ceil.position.set(0, H - 0.05, 10);
    for (const z of [7.5, 12.5]) {
      add(at(boxM(1.2, 0.05, 0.3), 0, H - 0.08, z), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2.5 }), { cast: false });
      const l = new THREE.PointLight(0xf4f7ff, 6, 10, 1.4); l.position.set(0, H - 0.4, z); grp.add(l);
    }
    // sign + awning
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.9), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'מכולת השכונה', font: 'bold 150px Arial' }], { w: 1600, h: 220, bg: '#a8cf45', fg: '#1d5a1e' }), emissive: 0xffffff, emissiveIntensity: 0.0, emissiveMap: null }));
    sign.position.set(-5.02, H - 0.5, 10); sign.rotation.y = -Math.PI / 2; grp.add(sign);
    sign.material.emissiveMap = sign.material.map; this.nightMats.push({ mat: sign.material, base: 1.2, day: 0.05 });
    // street front copied from a photo of a real Israeli makolet: striped canvas awning with a lettered valance,
    // stepped fruit-and-vegetable stands under it, stacked plastic crates, an ice-cream freezer by the door and a
    // steel mesh grille over the right-hand window
    { const cvs = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const stripes = cvs(512, 64, (g, w, h) => { for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? '#f0c63a' : '#3d5f8f'; g.fillRect(k * w / 16, 0, w / 16, h); } g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1); });
      const awn = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.9, side: THREE.DoubleSide });
      const a = new THREE.PlaneGeometry(10, 1.7); a.rotateX(-Math.PI / 2); a.rotateY(Math.PI / 2); a.rotateZ(0.32);
      add(at(a, -5.8, 3.05, 10), awn, { cast: true });
      const val = cvs(1024, 64, (g, w, h) => { g.fillStyle = '#f0c63a'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d5f8f'; g.font = 'bold 44px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const x of [0.2, 0.5, 0.8]) g.fillText('מכולת', x * w, h / 2); });
      add(at(new THREE.PlaneGeometry(10, 0.28), -6.6, 2.65, 10, -Math.PI / 2), new THREE.MeshStandardMaterial({ map: val, roughness: 0.9, side: THREE.DoubleSide }));
      const steel = new THREE.MeshStandardMaterial({ color: 0x8c9196, roughness: 0.5, metalness: 0.6 });
      for (const z of [5.4, 14.6]) add(at(cylM(0.03, 0.03, 2.6, 8), -6.6, 1.3, z), steel);
      // stepped produce stands (three tiers of tilted crates) in front of the left window
      const crateCol = [0x2f8f3a, 0xc8342c, 0x2f8f3a, 0xd9a032];
      const prodM = [0xf28c1e, 0xd8302a, 0x7cb342, 0xf5d03b, 0x8e3b6e, 0xe2563a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 }));
      const PRR = rnd(77), stand = [], crates = [], fruit = prodM.map(() => []);
      for (const [z0, z1] of [[5.5, 7.0], [7.1, 8.5]]) {
        const zm = (z0 + z1) / 2, zl = z1 - z0;
        for (const s of [-1, 1]) stand.push(at(boxM(0.9, 0.04, 0.04), -5.55, 0.02, zm + s * zl / 2), at(boxM(0.04, 1.2, 0.04), -5.15, 0.6, zm + s * zl / 2), at(boxM(0.04, 0.45, 0.04), -5.95, 0.22, zm + s * zl / 2));
        for (let t = 0; t < 3; t++) {
          const x = -5.85 + t * 0.3, y = 0.42 + t * 0.32;
          crates.push([at(boxM(0.32, 0.14, zl), x, y, zm, 0, 0, 0.18), crateCol[(t + (z0 > 6 ? 1 : 0)) % crateCol.length]]);
          const kind = Math.floor(PRR() * prodM.length);
          for (let k = 0; k < 14; k++) fruit[kind].push(at(new THREE.IcosahedronGeometry(0.045 + PRR() * 0.015, 1), x - 0.1 + PRR() * 0.2, y + 0.09 + PRR() * 0.03, z0 + 0.08 + PRR() * (zl - 0.16)));
        }
        C(-6.1, z0, -5.1, z1);
      }
      add(merge(stand), steel);
      for (const c of [...new Set(crates.map((q) => q[1]))]) add(merge(crates.filter((q) => q[1] === c).map((q) => q[0])), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
      fruit.forEach((list, k) => { if (list.length) add(merge(list), prodM[k], { cast: false }); });
      // a stack of plastic crates on the pavement and a cardboard box
      const stack = [[0xc8342c, 0], [0xc8342c, 1], [0x2f8f3a, 2], [0x2f8f3a, 0]];
      stack.forEach(([c, k], n) => add(at(boxM(0.55, 0.3, 0.38), -5.45 - (n === 3 ? 0.6 : 0), 0.15 + (n === 3 ? 0 : k * 0.3), 8.75), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })));
      add(at(boxM(0.45, 0.3, 0.35), -6.05, 0.45, 8.75), new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.9 }));
      C(-6.35, 8.55, -5.15, 8.95);
      // ice-cream freezer by the door: white chest with a sliding glass lid and a plain photo-style panel
      const fz = cvs(256, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2c2a3a'); gr.addColorStop(1, '#6a4a3a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#f2e6d0'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(40 + k * 45, 80, 16, 0, 6.3); g.fill(); } g.fillStyle = '#e8c06a'; g.font = 'bold 26px Arial'; g.textAlign = 'center'; g.fillText('גלידה', w / 2, 34); });
      add(at(new RoundedBoxGeometry(0.65, 0.85, 1.1, 3, 0.03), -5.55, 0.425, 10.75), new THREE.MeshStandardMaterial({ color: 0xf2f2ef, roughness: 0.4 }));
      add(at(new THREE.PlaneGeometry(1.0, 0.5), -5.885, 0.45, 10.75, -Math.PI / 2), new THREE.MeshStandardMaterial({ map: fz, roughness: 0.5 }));
      add(at(boxM(0.6, 0.01, 1.05), -5.55, 0.855, 10.75), M.glass, { cast: false });
      C(-5.9, 10.2, -5.2, 11.3);
      // steel mesh grille over the right-hand window, rolled half down
      const mesh = cvs(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#9aa0a6'; g.lineWidth = 3; for (let k = -w; k < w * 2; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke(); } });
      mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping; mesh.repeat.set(12, 4);
      add(at(new THREE.PlaneGeometry(4.7, 1.6), -4.97, 2.4, 12.35, -Math.PI / 2), new THREE.MeshStandardMaterial({ map: mesh, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.5 }), { cast: false });
      add(at(boxM(0.25, 0.25, 4.8), -5.0, 3.32, 12.35), steel);
      // paved sidewalk along the whole strip with a red-and-white kerb at its edge
      add(at(boxM(5, 0.06, 30.4), -7.5, 0.03, 0), M.sidewalk, { cast: false });
      add(at(boxM(0.18, 0.16, 30.4), -10.0, 0.08, 0), M.kerbRW);
    }
    // shelves with products
    const shelves = [], prods = [];
    const PR = rnd(11);
    const prodColors = [0xd62828, 0xf77f00, 0xfcbf49, 0x2a9d8f, 0x264653, 0xe9c46a, 0xffffff, 0x3a86ff, 0x8338ec, 0x6a994e];
    const pi = [];
    for (const z of [8, 11.5]) {
      shelves.push(at(boxM(5, 1.8, 0.05), 0.5, 0.9, z));
      for (let s = 0; s < 4; s++) {
        for (const side of [-1, 1]) {
          shelves.push(at(boxM(5, 0.03, 0.4), 0.5, 0.15 + s * 0.45, z + side * 0.22));
          for (let k = 0; k < 18; k++) {
            const h = 0.12 + PR() * 0.2, w = 0.12 + PR() * 0.1;
            pi.push([0.5 - 2.4 + k * 0.27, 0.17 + s * 0.45 + h / 2, z + side * 0.25, w, h, prodColors[Math.floor(PR() * prodColors.length)]]);
          }
        }
      }
      C(-2.05, z - 0.45, 3.05, z + 0.45);
    }
    // back-wall drinks fridge with glowing doors
    shelves.push(at(boxM(0.7, 2.0, 6), 4.3, 1.0, 10));
    add(merge(shelves), M.cabinet);
    add(at(new THREE.PlaneGeometry(5.8, 1.8), 3.94, 1.05, 10, -Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xbfe0ff, emissive: 0xcfe8ff, emissiveIntensity: 0.6, roughness: 0.05 }), { cast: false });
    for (let r = 0; r < 4; r++) for (let k = 0; k < 20; k++) pi.push([3.85, 0.3 + r * 0.42, 7.2 + k * 0.29, 0.07, 0.25, prodColors[(k + r) % prodColors.length]]);
    C(3.9, 7, 4.7, 13);
    const pg = new THREE.BoxGeometry(1, 1, 1);
    const pim = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ roughness: 0.5 }), pi.length);
    const mm = new THREE.Matrix4(), cc = new THREE.Color();
    grp.updateMatrixWorld(true);
    pi.forEach(([x, y, z, w, h, c], i) => { mm.makeScale(w, h, 0.12).setPosition(x, y, z); mm.premultiply(grp.matrixWorld); pim.setMatrixAt(i, mm); pim.setColorAt(i, cc.set(c)); });
    pim.castShadow = true; pim.receiveShadow = true; this.scene.add(pim);
    // cashier counter near the door with a shopkeeper
    add(at(boxM(0.7, 1.0, 2.2), -2.6, 0.5, 13.3), M.woodDark);
    add(at(boxM(0.75, 0.04, 2.25), -2.6, 1.02, 13.3), M.counter);
    const reg = add(at(boxM(0.35, 0.25, 0.4), -2.6, 1.17, 13.0), M.black);
    C(-2.95, 12.2, -2.25, 14.4);
    const keeper = this.makePerson(rnd(5));
    keeper.g.position.set(grp.position.x - 1.9, G, grp.position.z + 13.4); keeper.g.rotation.y = -Math.PI / 2;
    this.shopKeeper = keeper;
    reg.userData.action = { label: () => 'לקנות בקופה', run: () => this.life.openShop() };
    this.interact.push(reg);
    keeper.g.children.forEach((c) => { if (c.isMesh) { c.userData.action = reg.userData.action; this.interact.push(c); } });
    this.shopBounds = { x0: grp.position.x - 5, x1: grp.position.x + 5, z0: grp.position.z + 5, z1: grp.position.z + 15 };
    // other buildings in this block
    this.apartment(bx + 12, bz - 16, 18, 12, 5, Math.PI / 2);
    this.apartment(bx + 12, bz + 18, 18, 12, 4, Math.PI / 2);
    this.grassPatches.push([bx + 2, bz + 2, 4, 10]);
  }

  // ---------- loose objects you can pick up (physics props) ----------
  looseThings(grp, add) {
    const M = this.M, L = () => this.life;
    const mat = (c, r = 0.5, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
    // dining table: plates, apples, a bottle of water, a book
    for (const [x, z] of [[-7.55, 1.45], [-6.25, 1.05]]) this.prop(add(at(cylM(0.13, 0.1, 0.02, 24), x, 0.78, z), M.ceramic), 'צלחת', 0.35, { shape: 'cyl', mat: 'ceramic', breakable: true });
    const apple = mat(0xa8231b, 0.35);
    for (const [x, z] of [[-6.9, 1.25], [-6.82, 1.33], [-6.96, 1.37]]) {
      const a = add(new THREE.SphereGeometry(0.04, 14, 10), apple); a.position.set(x, 0.805, z); a.scale.set(1, 0.92, 1);
      this.prop(a, 'תפוח', 0.18, { shape: 'ball', mat: 'food', use: { label: 'לאכול', run: () => { const s = L().s; s.hunger = Math.min(100, s.hunger + 12); L().ui.sound('cook'); L().ui.toast('אכלת תפוח. טעים!'); return false; } } });
    }
    const bottle = add(at(cylM(0.035, 0.035, 0.24, 14), -6.55, 0.885, 1.5), mat(0x9fd3ff, 0.05, 0, { transparent: true, opacity: 0.55 }));
    bottle.userData.full = 1;
    this.prop(bottle, 'בקבוק מים', 0.6, { shape: 'cyl', mat: 'plastic', use: { label: 'לשתות', run: () => { const s = L().s; const sk = this.sinkPos, pl = this.playerRef; if (bottle.userData.full <= 0 && sk && pl && Math.hypot(pl.x - sk.x, pl.z - sk.z) < 1.6) { bottle.userData.full = 1; L().ui.sound('water'); L().ui.toast('מילאת את הבקבוק בברז.'); return; } if (bottle.userData.full <= 0) { L().ui.toast('הבקבוק ריק. אפשר למלא בברז במטבח (להחזיק אותו ליד הכיור וללחוץ F).'); return; } bottle.userData.full -= 0.5; s.thirst = Math.min(100, s.thirst + 35); L().ui.sound('water'); L().ui.toast('שתית מים.'); } } });
    const book = add(at(boxM(0.16, 0.035, 0.23), -7.85, 0.785, 1.0), mat(0x2d4f7c, 0.7));
    this.prop(book, 'ספר', 0.5, { mat: 'wood', use: { label: 'לקרוא', run: () => { L().readBook(); } } });
    // a remote on the coffee table, a football on the living-room floor
    this.prop(add(at(boxM(0.05, 0.02, 0.17), -5.0, 0.43, 4.1), mat(0x151515, 0.4)), 'שלט', 0.15, { mat: 'plastic', use: { label: 'להדליק/לכבות טלוויזיה', run: () => { this.tvOn = !this.tvOn; this.tvMat.emissive.setHex(this.tvOn ? 0x6688aa : 0); this.onSound?.('tap'); } } });
    const ball = add(new THREE.SphereGeometry(0.11, 24, 16), new THREE.MeshStandardMaterial({ map: this.ballTex(), roughness: 0.45 })); ball.position.set(-7.4, 0.12, 4.6);
    this.prop(ball, 'כדורגל', 0.43, { shape: 'ball', mat: 'ball', use: { label: 'לבעוט', run: (p) => this.onKick?.(p) } });
  }
  ballTex() {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#16181b';
    for (let i = 0; i < 12; i++) { const x = (i % 6) * 43 + (i > 5 ? 21 : 0), y = i > 5 ? 90 : 38; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 - Math.PI / 2; g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); } g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // street litter + a plastic-bottle recycling cage by the home's front path
  buildLitter() {
    const R = rnd(77), cans = [0xc8102e, 0x1d4f9c, 0x2e7d32, 0xd9a400, 0xb0b4b8];
    const cage = { x: -5.6, z: 34.6 };
    this.cage = cage;
    const wire = new THREE.MeshStandardMaterial({ color: 0x8a9096, metalness: 0.7, roughness: 0.4, wireframe: true });
    const cg = this.mesh(new THREE.BoxGeometry(1.0, 1.6, 1.0, 4, 6, 4).translate(cage.x, G + 0.8, cage.z), wire, { cast: false });
    cg.userData.noPhys = true;
    this.mesh(at(boxM(1.04, 0.06, 1.04), cage.x, G + 1.62, cage.z), new THREE.MeshStandardMaterial({ color: 0x2f7d3b, roughness: 0.5 }));
    const sign = this.mesh(new THREE.PlaneGeometry(0.8, 0.3), new THREE.MeshStandardMaterial({ map: textTexture('מיחזור בקבוקים', { w: 512, h: 192, bg: '#2f7d3b', fg: '#fff', font: 'bold 72px Arial' }) }), { cast: false });
    sign.position.set(cage.x, G + 1.3, cage.z + 0.52);
    this.box(cage.x - 0.5, cage.z - 0.5, cage.x + 0.5, cage.z + 0.5);
    for (let i = 0; i < 16; i++) {
      // along the sidewalks of the home block and the park
      const side = Math.floor(R() * 4), t = -30 + R() * 60, bx = 0, bz = R() < 0.65 ? 0 : 80, off = 35.3 + R() * 0.8;
      const [x, z] = side === 0 ? [bx + t, bz + off] : side === 1 ? [bx + t, bz - off] : side === 2 ? [bx + off, bz + t] : [bx - off, bz + t];
      const isBottle = R() < 0.45;
      const m = isBottle
        ? this.mesh(at(cylM(0.04, 0.04, 0.26, 12), 0, 0, 0), new THREE.MeshStandardMaterial({ color: 0xbfe3f5, roughness: 0.08, transparent: true, opacity: 0.6 }))
        : this.mesh(at(cylM(0.033, 0.033, 0.12, 12), 0, 0, 0), new THREE.MeshStandardMaterial({ color: cans[Math.floor(R() * cans.length)], roughness: 0.3, metalness: 0.8 }));
      m.position.set(x, G + 0.05, z); m.rotation.set(Math.PI / 2, R() * 6, 0);
      this.prop(m, isBottle ? 'בקבוק ריק' : 'פחית ריקה', isBottle ? 0.03 : 0.015, { mat: isBottle ? 'plastic' : 'metal', litter: true });
    }
  }

  // ---------- fuel station ----------
  buildGasStation() {
    const M = this.M, { x: gx, z: gz } = GAS;
    const add = (geo, m, o) => this.mesh(geo, m, o);
    // concrete forecourt + asphalt driveway over the sidewalk
    const slab = add(planeM(22, 21), new THREE.MeshStandardMaterial({ color: 0x8e8c86, roughness: 0.92, normalMap: this.T.asphalt.normalMap, normalScale: new THREE.Vector2(0.3, 0.3) }), { cast: false });
    slab.position.set(gx, G + 0.006, gz - 0.5);
    const drive = add(planeM(12, 4), M.asphalt, { cast: false }); drive.position.set(gx, G + 0.007, gz - 12.5);
    // canopy on four columns, with light panels underneath
    const white = new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.45 });
    const band = new THREE.MeshStandardMaterial({ color: 0x1f7a4d, roughness: 0.4 });
    add(at(boxM(15, 0.55, 10), gx, G + 5.0, gz), white);
    add(merge([at(boxM(15.05, 0.3, 0.02), gx, G + 5.05, gz - 5.01), at(boxM(15.05, 0.3, 0.02), gx, G + 5.05, gz + 5.01), at(boxM(0.02, 0.3, 10.05), gx - 7.51, G + 5.05, gz), at(boxM(0.02, 0.3, 10.05), gx + 7.51, G + 5.05, gz)]), band, { cast: false });
    const panel = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e2, emissiveIntensity: 1.4 });
    const pans = []; for (const px of [-4.5, -1.5, 1.5, 4.5]) for (const pz of [-2.5, 2.5]) pans.push(at(boxM(1.6, 0.04, 0.9), gx + px, G + 4.71, gz + pz));
    add(merge(pans), panel, { cast: false });
    this.gasPanel = panel;
    this.gasLight = new THREE.PointLight(0xfff4e2, 0, 22, 1.6); this.gasLight.position.set(gx, G + 4.4, gz); this.scene.add(this.gasLight);
    const cols = [];
    for (const cx of [-6.2, 6.2]) for (const cz of [-3.2, 3.2]) { cols.push(at(boxM(0.4, 4.75, 0.4), gx + cx, G + 2.37, gz + cz)); this.box(gx + cx - 0.25, gz + cz - 0.25, gx + cx + 0.25, gz + cz + 0.25); }
    add(merge(cols), white);
    // two pump islands (cars stop alongside), a pump on each
    const kerbM = new THREE.MeshStandardMaterial({ color: 0xc9c6bd, roughness: 0.8 });
    const pumpTex = textTexture([{ text: 'תחנת הדקלים', font: 'bold 64px Arial' }, { text: '95 · 98 · סולר', font: 'bold 54px Arial' }], { w: 512, h: 256, bg: '#1f7a4d', fg: '#fff' });
    const pumpFace = new THREE.MeshStandardMaterial({ map: pumpTex, roughness: 0.5 });
    const screen = new THREE.MeshStandardMaterial({ color: 0x0b1410, emissive: 0x4fe08a, emissiveIntensity: 0.6, roughness: 0.2 });
    this.pumps = [];
    for (const ix of [-2.4, 2.4]) {
      const x = gx + ix;
      add(at(boxM(1.0, 0.18, 5.2), x, G + 0.09, gz), kerbM);
      this.box(x - 0.55, gz - 2.65, x + 0.55, gz + 2.65);
      const pump = add(at(boxM(0.55, 1.75, 0.9), x, G + 0.18 + 0.875, gz), M.steel);
      for (const sx of [-1, 1]) {
        const face = add(new THREE.PlaneGeometry(0.85, 0.42), pumpFace, { cast: false });
        face.position.set(x + sx * 0.28, G + 1.6, gz); face.rotation.y = sx * Math.PI / 2;
        const scr = add(new THREE.PlaneGeometry(0.4, 0.22), screen, { cast: false });
        scr.position.set(x + sx * 0.28, G + 1.15, gz); scr.rotation.y = sx * Math.PI / 2;
        scr.userData.action = pump.userData.action; this.interact.push(face, scr);
        face.userData.action = scr.userData.action = { label: () => this.life.fuelLabel(), run: () => this.refuelAt(x, gz) };
      }
      add(merge([at(cylM(0.035, 0.035, 0.9, 8), x + 0.32, G + 0.9, gz + 0.3), at(cylM(0.035, 0.035, 0.9, 8), x - 0.32, G + 0.9, gz - 0.3)]), M.black);
      pump.userData.action = { label: () => this.life.fuelLabel(), run: () => this.refuelAt(x, gz) }; this.interact.push(pump);
      this.pumps.push([x, gz]);
    }
    // the kiosk / convenience store behind the pumps
    const kx = gx, kz = gz + 10;
    add(at(boxM(9, 3.4, 4.5), kx, G + 1.7, kz), M.plasterCream);
    add(at(boxM(9.3, 0.5, 4.8), kx, G + 3.6, kz), band);
    const glass = add(new THREE.PlaneGeometry(6.5, 2.2), M.glass, { cast: false }); glass.position.set(kx, G + 1.3, kz - 2.26); glass.rotation.y = Math.PI;
    const shopSign = add(new THREE.PlaneGeometry(5, 0.45), new THREE.MeshStandardMaterial({ map: textTexture('מרכול 24/7 · קפה', { w: 1024, h: 92, bg: '#1f7a4d', fg: '#fff', font: 'bold 70px Arial' }), emissive: 0xffffff, emissiveIntensity: 0.25 }), { cast: false });
    shopSign.position.set(kx, G + 3.6, kz - 2.42); shopSign.rotation.y = Math.PI;
    this.box(kx - 4.5, kz - 2.25, kx + 4.5, kz + 2.25);
    const win = add(new THREE.PlaneGeometry(1.4, 1.0), new THREE.MeshStandardMaterial({ map: textTexture(['קפה ומאפה', 'פתוח 24 שעות'], { w: 512, h: 360, bg: '#f5efe2', fg: '#1f4a35', font: 'bold 70px Arial' }) }), { cast: false });
    win.position.set(kx + 3.6, G + 1.25, kz - 2.27); win.rotation.y = Math.PI;
    glass.userData.action = win.userData.action = { label: () => 'לקנות במרכול של התחנה', run: () => this.life.kiosk() };
    this.interact.push(glass, win);
    // price pylon by the driveway
    const pyl = add(new THREE.PlaneGeometry(1.6, 3.4), new THREE.MeshStandardMaterial({ map: textTexture([{ text: 'תחנת הדקלים', font: 'bold 70px Arial' }, { text: '95  7.62', font: 'bold 96px Arial' }, { text: '98  8.31', font: 'bold 96px Arial' }, { text: 'סולר  7.48', font: 'bold 90px Arial' }], { w: 512, h: 1088, bg: '#1f7a4d', fg: '#fff' }), emissive: 0xffffff, emissiveIntensity: 0.15 }), { cast: false });
    pyl.position.set(gx + 9, G + 2.6, gz - 10.3); pyl.rotation.y = Math.PI;
    add(at(boxM(1.8, 4.4, 0.25), gx + 9, G + 2.2, gz - 10.15), M.darkMetal);
    this.box(gx + 8.1, gz - 10.3, gx + 9.9, gz - 10.0);
  }
  refuelAt(x, z) {
    const c = this.myCar.g.position;
    this.life.refuel(!this.myCar.driving && Math.hypot(c.x - x, c.z - z) < 4.5);
  }

  // ---------- park ----------
  buildPark() {
    const M = this.M, bx = 0, bz = 80;
    const inner = this.mesh(planeM(INNER_HALF * 2, INNER_HALF * 2), M.ground, { cast: false }); inner.position.set(bx, G + 0.003, bz);
    this.grassPatches.push([bx - 16, bz - 14, 14, 12], [bx + 16, bz - 14, 14, 12], [bx - 16, bz + 16, 14, 13], [bx + 16, bz + 16, 14, 13]);
    // cross paths
    for (const g of [planeM(3.2, 66), planeM(66, 3.2)]) { const p = this.mesh(g, M.sidewalk, { cast: false }); p.position.set(bx, G + 0.007, bz); }
    const R = rnd(8);
    for (let i = 0; i < 18; i++) this.treeSpots.push([bx - 30 + R() * 60, bz - 30 + R() * 60, 1 + R() * 0.5]);
    for (let i = 0; i < 8; i++) this.palmSpots.push([bx + (R() < 0.5 ? -1 : 1) * (3 + R() * 2), bz - 28 + i * 8, 1 + R() * 0.3]);
    // benches along the paths
    const bench = [], legs = [];
    for (const [x, z, r] of [[-4, 8, Math.PI / 2], [-4, -10, Math.PI / 2], [4, 14, -Math.PI / 2], [10, -3, 0], [-14, 3, Math.PI]]) {
      for (let k = 0; k < 4; k++) bench.push(at(boxM(1.8, 0.03, 0.09), 0, 0.45, -0.18 + k * 0.12, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(r)).translate(bx + x, G, bz + z));
      for (let k = 0; k < 3; k++) bench.push(at(boxM(1.8, 0.09, 0.03), 0, 0.6 + k * 0.12, -0.24, 0, -0.15).applyMatrix4(new THREE.Matrix4().makeRotationY(r)).translate(bx + x, G, bz + z));
      for (const s of [-0.75, 0.75]) legs.push(at(boxM(0.06, 0.45, 0.45), s, 0.225, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(r)).translate(bx + x, G, bz + z));
      this.box(bx + x - 1, bz + z - 1, bx + x + 1, bz + z + 1);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 0.5), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(bx + x, G + 0.55, bz + z); hit.rotation.y = r; hit.userData.noPhys = true; this.scene.add(hit);
      // the bench's seat faces local +z (rotated by r): sit 0.1 m in front of the middle
      const seat = { x: bx + x + Math.sin(r) * 0.05, z: bz + z + Math.cos(r) * 0.05, y: G + 0.45, yaw: r };
      hit.userData.action = { label: () => 'לשבת על הספסל', run: () => this.onSit?.({ seat }) }; this.interact.push(hit);
    }
    { const ball = this.mesh(new THREE.SphereGeometry(0.11, 24, 16), new THREE.MeshStandardMaterial({ map: this.ballTex(), roughness: 0.45 })); ball.position.set(bx + 8, G + 0.12, bz + 8);
      this.prop(ball, 'כדורגל', 0.43, { shape: 'ball', mat: 'ball', use: { label: 'לבעוט', run: (p) => this.onKick?.(p) } }); }
    this.mesh(merge(bench), M.wood); this.mesh(merge(legs), M.darkMetal);
    // playground: slide + swing frame + sand
    const sand = this.mesh(planeM(12, 10), new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 1, normalMap: this.T.ground.normalMap }), { cast: false });
    sand.position.set(bx + 18, G + 0.009, bz + 18);
    const pm = new THREE.MeshStandardMaterial({ color: 0x2f6db5, roughness: 0.5, metalness: 0.3 });
    const red = new THREE.MeshStandardMaterial({ color: 0xc23b22, roughness: 0.4 });
    this.mesh(merge([at(cylM(0.05, 0.05, 2.6, 8), -1.5, 1.3, -0.8, 0, 0, 0.25), at(cylM(0.05, 0.05, 2.6, 8), -1.5, 1.3, 0.8, 0, 0, 0.25), at(cylM(0.05, 0.05, 2.6, 8), 1.5, 1.3, -0.8, 0, 0, -0.25), at(cylM(0.05, 0.05, 2.6, 8), 1.5, 1.3, 0.8, 0, 0, -0.25), at(cylM(0.05, 0.05, 3.2, 8), 0, 2.55, 0, 0, Math.PI / 2, 0).rotateY(0)]), pm).position.set(bx + 15, G, bz + 16);
    const swings = [];
    for (const z of [-0.5, 0.5]) {
      const pivot = new THREE.Group(); pivot.position.set(bx + 15 + z * 1.4, G + 2.5, bz + 16); this.scene.add(pivot);
      this.mesh(merge([at(cylM(0.01, 0.01, 1.9, 4), -0.2, -0.95, 0), at(cylM(0.01, 0.01, 1.9, 4), 0.2, -0.95, 0)]), M.darkMetal, { parent: pivot });
      this.mesh(at(boxM(0.5, 0.04, 0.2), 0, -1.9, 0), red, { parent: pivot });
      swings.push(pivot);
    }
    this.updaters.push((dt, t) => swings.forEach((s, i) => s.rotation.x = Math.sin(t * 1.6 + i * 2) * 0.12));
    this.mesh(merge([at(boxM(0.8, 1.5, 0.8), 0, 0.75, 0), at(boxM(0.7, 0.04, 2.6), 0, 0.82, 1.6, 0, 0.55)]), red).position.set(bx + 21, G, bz + 19);
    this.box(bx + 13, bz + 15, bx + 17, bz + 17); this.box(bx + 20.5, bz + 18.5, bx + 21.5, bz + 19.5);
    // drinking fountain
    const fountain = this.mesh(merge([at(cylM(0.18, 0.22, 0.9, 12), 0, 0.45, 0), at(cylM(0.25, 0.2, 0.08, 14), 0, 0.92, 0)]), M.steel);
    fountain.position.set(bx + 3, G, bz + 3);
    fountain.userData.action = { label: () => 'לשתות מהברזייה', run: () => this.life.do('drink') }; this.interact.push(fountain);
    this.box(bx + 2.7, bz + 2.7, bx + 3.3, bz + 3.3);
    // park name sign
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: textTexture('גן הדקלים', { w: 768, h: 192, bg: '#2d5a27', fg: '#ffffff', font: 'bold 110px Arial' }) }));
    sign.position.set(bx, G + 2.0, bz - 34); this.scene.add(sign);
    this.mesh(merge([at(cylM(0.04, 0.04, 2.3, 6), -1.0, 1.15, 0), at(cylM(0.04, 0.04, 2.3, 6), 1.0, 1.15, 0)]), M.darkMetal).position.set(bx, G, bz - 34.05);
  }

  // FPS: small things far from the camera are taken off the render layer (main, shadow and AO passes all skip them),
  // and tiny things stop casting sun shadows. The list is rebuilt every few seconds so late-loading models join it.
  cullSmall(dt, camera) {
    if (!camera) return;
    this._cullT = (this._cullT ?? 0) - dt;
    if (this._cullT <= 0 || !this._cull) {
      this._cullT = 10; const list = []; const v = new THREE.Vector3();
      this.scene.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.frustumCulled === false || !o.geometry || o.userData.batched || o.userData.noBatch) return;
        const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
        o.getWorldScale(v); const r = g.boundingSphere.radius * Math.max(v.x, v.y, v.z);
        if (!(r < 1.0)) return;
        if (r < 0.25 && o.castShadow) o.castShadow = false;
        if (o.userData.cullMask === undefined) o.userData.cullMask = o.layers.mask || 1;
        list.push([o, Math.max(12, r * 150) ** 2]);
      });
      this._cull = list; this._ci = 0;
    }
    const L = this._cull, n = Math.ceil(L.length / 6), c = camera.position, w = this._cv || (this._cv = new THREE.Vector3());
    for (let k = 0; k < n && L.length; k++) {   // a sixth of the list per frame
      const [o, d2] = L[this._ci = (this._ci + 1) % L.length];
      w.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
      if (!o.userData.batched) o.layers.mask = w.distanceToSquared(c) > d2 ? 0 : o.userData.cullMask;
    }
  }
  // FPS: static meshes that share a material are merged into one mesh per 24 m cell (thousands of draw calls -> hundreds).
  // The originals stay in the scene, off the render layer. If one of them later moves, is hidden/shown or gets a new
  // material, its batch is dissolved back into the originals, so doors, lamps and anything code changes keep working.
  batchStatic(exclude = []) {
    const sc = this.scene; sc.updateMatrixWorld(true); this._matSig = matSig;
    const dbg = { mesh: 0, mat: 0, hidden: 0, cand: 0, moved: 0, single: 0 };
    const ex = new Set([...exclude, ...this.people.map((p) => p.g), ...this.cars.map((c) => c.g), this.myCar?.g, ...this.noAO, ...this.interact].filter(Boolean));
    const cand = [];
    sc.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.batched || o.userData.noBatch) return;
      const m = o.material, g = o.geometry;
      dbg.mesh++;
      const tri = (g?.index ? g.index.count : g?.attributes.position?.count || 0) / 3;   // big detailed meshes are one draw already: copying them only costs memory
      if (!m || Array.isArray(m) || m.transparent || !g || tri > 3000 || g.groups.length || Object.keys(g.morphAttributes).length || (o.layers.mask === 0 && o.userData.cullMask === undefined)) { dbg.mat++; return; }
      for (let a = o; a && a !== sc; a = a.parent) if (!a.visible || ex.has(a)) { dbg.hidden++; return; }
      dbg.cand++;
      cand.push([o, o.matrixWorld.elements.slice()]);
    });
    return new Promise((ok) => setTimeout(() => {   // watch for 2 s: whatever moves on its own is left alone
      sc.updateMatrixWorld(true);
      const groups = new Map(), v = new THREE.Vector3();
      for (const [o, e0] of cand) {
        if (!o.parent || o.material.transparent || !same(o.matrixWorld.elements, e0)) { dbg.moved++; continue; }
        let top = o; while (top.parent && top.parent !== sc) top = top.parent;
        const host = top === o ? sc : top;
        const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
        v.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
        const sig = Object.keys(g.attributes).sort().join(',') + (g.index ? 'i' : 'n');
        const ms = matSig(o.material); if (!ms) continue;
        const k = `${host.uuid}|${ms}|${o.castShadow}|${o.receiveShadow}|${sig}|${Math.floor(v.x / 24)},${Math.floor(v.z / 24)}`;
        (groups.get(k) || groups.set(k, { host, list: [] }).get(k)).list.push(o);
      }
      const inv = new THREE.Matrix4(), mtx = new THREE.Matrix4(); let made = 0, merged = 0;
      for (const { host, list } of groups.values()) {
        if (list.length < 2) { dbg.single++; continue; }
        host.updateMatrixWorld(true); inv.copy(host.matrixWorld).invert();
        const geos = list.map((o) => { const c = o.geometry.clone(); c.applyMatrix4(mtx.multiplyMatrices(inv, o.matrixWorld)); return c; });
        let mg = null; try { mg = mergeGeometries(geos, false); } catch { mg = null; }
        geos.forEach((c) => c.dispose());
        if (!mg) continue;
        const bm = new THREE.Mesh(mg, list[0].material); bm.castShadow = list[0].castShadow; bm.receiveShadow = list[0].receiveShadow;
        bm.matrixAutoUpdate = false; bm.userData.noPhys = true; bm.userData.noBatch = true; bm.name = 'batch';
        host.add(bm); bm.updateMatrix();
        const rec = { bm, list, snap: list.map((o) => o.matrixWorld.elements.slice()), sig: matSig(list[0].material), host };
        for (const o of list) { o.userData.batched = rec; o.userData.cullMask0 = o.layers.mask; o.layers.mask = 0; this.trapBatch(o, rec); }
        (this.batches || (this.batches = [])).push(rec); made++; merged += list.length;
      }
      ok({ batches: made, merged, ...dbg });
    }, 2000));
    // equal-looking materials (same colours, maps and settings) share one batch even if they are separate objects
    function matSig(m) {
      if (m.isShaderMaterial || m.onBeforeCompile?.toString() !== THREE.Material.prototype.onBeforeCompile.toString() || m.userData.shader) return m.uuid;
      const c = (x) => (x ? x.getHexString() : ''), t = (x) => (x ? x.uuid : '');
      return [m.type, c(m.color), c(m.emissive), m.emissiveIntensity, m.roughness, m.metalness, m.opacity, m.side, m.vertexColors, m.flatShading, m.envMapIntensity,
        t(m.map), t(m.normalMap), t(m.roughnessMap), t(m.metalnessMap), t(m.aoMap), t(m.emissiveMap), t(m.alphaMap), t(m.bumpMap), m.bumpScale, m.normalScale?.x,
        m.clearcoat, m.sheen, m.transmission, m.fog, m.toneMapped, m.wireframe, m.alphaTest, m.polygonOffset, m.polygonOffsetFactor, m.depthWrite].join('|');
    }
    function same(a, b) { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-5) return false; return true; }
  }
  trapBatch(o, rec) {
    const sc = this.scene;
    for (let a = o; a && a !== sc && a !== rec.host; a = a.parent) {
      for (const prop of a === o ? ['visible', 'material'] : ['visible']) {
        const ud = a.userData; ud.batchRecs = ud.batchRecs || new Set(); ud.batchRecs.add(rec);
        if (ud['trap_' + prop]) continue; ud['trap_' + prop] = true;
        let val = a[prop]; const world = this;
        Object.defineProperty(a, prop, { configurable: true, get: () => val, set(nv) { if (nv !== val) { val = nv; for (const r of [...ud.batchRecs]) world.unbatch(r); } } });
      }
    }
  }
  unbatch(rec) {
    if (rec.dead) return; rec.dead = true;
    rec.bm.removeFromParent(); rec.bm.geometry.dispose();
    for (const o of rec.list) { o.userData.batched = null; o.layers.mask = o.userData.cullMask0 || 1; }
    this.batches = this.batches.filter((r) => r !== rec);
  }
  checkBatches() {   // a few batches a frame: if an original moved, give it back
    const B = this.batches; if (!B?.length) return;
    for (let k = 0; k < 4; k++) {
      const rec = B[this._bi = ((this._bi || 0) + 1) % B.length]; if (!rec) return;
      for (let i = 0; i < rec.list.length; i++) {
        const a = rec.list[i].matrixWorld.elements, b = rec.snap[i];
        let moved = !rec.list[i].parent || this._matSig(rec.list[i].material) !== rec.sig; for (let j = 0; j < 16 && !moved; j++) moved = Math.abs(a[j] - b[j]) > 1e-4;
        if (moved) { this.unbatch(rec); break; }
      }
    }
  }
  // FPS: every static instanced set of the neighbourhood (window frames, balconies, trees, hedges…) only draws the
  // instances within `range` of the camera; refreshed when the camera has moved 15 m.
  lodAll(range = 260) {
    const sets = [];
    this.scene.traverse((o) => {
      if (!o.isInstancedMesh || o.frustumCulled === false || o.userData.lod || o.count < 40) return;
      o.userData.lod = true; o.updateMatrixWorld(true); o.computeBoundingSphere();
      const m = o.instanceMatrix.array.slice(), c = o.instanceColor ? o.instanceColor.array.slice() : null, n = o.count, xz = new Float32Array(n * 2), v = new THREE.Vector3();
      for (let i = 0; i < n; i++) { v.set(m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14]).applyMatrix4(o.matrixWorld); xz[i * 2] = v.x; xz[i * 2 + 1] = v.z; }
      sets.push({ o, m, c, n, xz });
    });
    this._lodSets = sets; this._lodR2 = range * range; this._lodAt = null;
  }
  lodStep(camera) {
    const S = this._lodSets; if (!S || !camera) return;
    const p = camera.position, a = this._lodAt, R = this.indoor ? 90 : 200;   // indoors only the windows' view matters
    if (a && Math.hypot(p.x - a.x, p.z - a.z) < 15 && a.R === R) return;
    this._lodAt = { x: p.x, z: p.z, R }; this._lodR2 = R * R;
    for (const { o, m, c, n, xz } of S) {
      let j = 0;
      for (let i = 0; i < n; i++) {
        const dx = xz[i * 2] - p.x, dz = xz[i * 2 + 1] - p.z; if (dx * dx + dz * dz > this._lodR2) continue;
        o.instanceMatrix.array.set(m.subarray(i * 16, i * 16 + 16), j * 16); if (c) o.instanceColor.array.set(c.subarray(i * 3, i * 3 + 3), j * 3);
        j++;
      }
      if (j === n && o.count === n) continue;
      o.count = j; o.instanceMatrix.needsUpdate = true; if (c) o.instanceColor.needsUpdate = true;
    }
  }
  update(dt, t, player, camera) {
    if (!this._lodSets) this.lodAll();
    this.lodStep(camera);
    this.cullSmall(dt, camera);
    this.checkBatches();
    for (const sh of this.windAnim) sh.uniforms.uTime.value = t;
    if (this.grassUniforms && camera) this.grassUniforms.uCenter.value.set(camera.position.x, 0, camera.position.z);
    for (const u of this.updaters) u(dt, t);
    if (this.npcOff) return; // outdoors on the real Google tiles the procedural traffic and pedestrians are switched off
    this.updateCars(dt, player);
    this.updatePeople(dt, t, player);
    for (const u of this.afterUpdaters || []) u(dt, t, player);
  }
}
