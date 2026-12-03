// Real city mode: Google Photorealistic 3D Tiles (Map Tiles API) streamed around the player.
// Rendered through the official Map Tiles API with the user's own API key and on-screen attribution,
// as Google's terms require. Nothing from Google is copied into this repository.
import * as THREE from 'three';
import { TilesRenderer, GoogleCloudAuthPlugin, CesiumIonAuthPlugin } from './vendor/3d-tiles/index.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const DEG = Math.PI / 180;
// Cesium ion's asset id for Google Photorealistic 3D Tiles
const GOOGLE_3D_ION_ASSET = 2275207;
export const CITY_OFFSET = new THREE.Vector3(6000, 0, 0); // the real city lives far from the flat's interior set

export class RealCity {
  constructor(scene, camera, renderer, key, loc) {
    this.loc = loc; this.camera = camera; this.ready = false; this.error = null;
    this.uDay = { value: 1 }; this.uTint = { value: new THREE.Color(1, 1, 1) };
    this.root = new THREE.Group(); this.root.position.copy(CITY_OFFSET); this.root.rotation.y = Math.PI / 2; // north = -Z, east = +X
    scene.add(this.root);
    const tiles = (this.tiles = new TilesRenderer());
    // a Google key starts with "AIza"; anything else is a Cesium ion token (free, no billing needed)
    this.viaCesium = !/^AIza/.test(key);
    if (this.viaCesium) tiles.registerPlugin(new CesiumIonAuthPlugin({ apiToken: key, assetId: GOOGLE_3D_ION_ASSET, autoRefreshToken: true }));
    else tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key }));
    const draco = new DRACOLoader().setDecoderPath('./vendor/addons/libs/draco/gltf/');
    const gltf = new GLTFLoader(tiles.manager); gltf.setDRACOLoader(draco);
    tiles.manager.addHandler(/\.(gltf|glb)$/g, gltf);
    tiles.errorTarget = 12; // street-level detail (the plugin default of 40 is tuned for aerial views)
    // via Cesium ion the Google plugin is added later and resets errorTarget to 40, so set it again
    tiles.addEventListener('load-tile-set', () => { tiles.errorTarget = 12; });
    tiles.setLatLonToYUp(loc.lat * DEG, loc.lon * DEG);
    tiles.setCamera(camera); tiles.setResolutionFromRenderer(camera, renderer);
    this.root.add(tiles.group);
    // photogrammetry already has daylight baked in: draw it unlit, dimmed and tinted with the time of day
    tiles.addEventListener('load-model', ({ scene: s }) => s.traverse((o) => {
      if (!o.isMesh) return;
      // Google's tiles ship without normals; the AO pass needs them or the city renders black
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      const old = o.material, m = new THREE.MeshBasicMaterial({ map: old.map || null });
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uDay = this.uDay; sh.uniforms.uTint = this.uTint;
        sh.fragmentShader = 'uniform float uDay; uniform vec3 uTint;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= uTint * uDay;');
      };
      m.customProgramCacheKey = () => 'realcity';
      o.material = m; old.dispose?.(); o.castShadow = false; o.receiveShadow = false;
    }));
    this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    this._v = new THREE.Vector3(); this._d = new THREE.Vector3();
    this.groundY = 0; this._gt = 0;
  }
  // height of the real surface below (x, z), or null if nothing is loaded there yet
  heightAt(x, z, from = 400) {
    this.ray.set(this._v.set(x, from, z), this._d.set(0, -1, 0)); this.ray.far = from + 800; // must reach below street level even when cast from high up
    const h = this.ray.intersectObject(this.tiles.group, true)[0];
    return h ? h.point.y : null;
  }
  // true if a wall of a real building blocks the step from (x0,z0) to (x1,z1) at body height
  blocked(x0, z0, x1, z1, y) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz); if (len < 1e-5) return false;
    for (const hy of [0.5, 1.3]) {
      this.ray.set(this._v.set(x0, y + hy, z0), this._d.set(dx / len, 0, dz / len)); this.ray.far = len + 0.3;
      if (this.ray.intersectObject(this.tiles.group, true).length) return true;
    }
    return false;
  }
  // after tiles stream in: lower the city so its street level sits at y = 0, and pick a spot on the street
  async settle(onProgress) {
    const t0 = performance.now();
    const busy = () => { const s = this.tiles.stats; return s.downloading + s.parsing > 0; };
    while (performance.now() - t0 < 25000) {
      await new Promise((r) => setTimeout(r, 400));
      onProgress?.(this.tiles.stats);
      if (performance.now() - t0 > 4000 && !busy()) break;
    }
    // the lowest point in a ring around the target is street, not a roof
    let best = null;
    for (let r = 0; r <= 60; r += 6) for (let a = 0; a < (r ? 16 : 1); a++) {
      const x = CITY_OFFSET.x + Math.cos(a * Math.PI / 8) * r, z = CITY_OFFSET.z + Math.sin(a * Math.PI / 8) * r;
      const y = this.heightAt(x, z, 2000); if (y === null) continue;
      if (!best || y < best.y - 0.5 || (Math.abs(y - best.y) <= 0.5 && r < best.r)) best = { x, z, y, r };
    }
    if (!best) throw new Error(this.viaCesium
      ? 'לא נטענו נתוני תלת-ממד (בדוק את ה-token של Cesium ion)'
      : 'לא נטענו נתוני תלת-ממד של גוגל עבור המיקום (בדוק את המפתח ואת Map Tiles API)');
    this.root.position.y -= best.y; this.root.updateMatrixWorld(true);
    this.ready = true;
    return { x: best.x, z: best.z };
  }
  update(camera, dayF, golden, nightF) {
    this.uDay.value = 0.14 + 0.86 * Math.min(1, dayF * 1.15);
    this.uTint.value.setRGB(1 + golden * 0.18, 1 + golden * 0.02, 1 - golden * 0.12).lerp(new THREE.Color(0.75, 0.82, 1.1), nightF * 0.6);
    camera.updateMatrixWorld();
    this.tiles.update();
  }
  attributions() {
    const out = []; this.tiles.getAttributions?.(out);
    const txt = out.filter((a) => a.type === 'string').map((a) => a.value).join(' · ');
    return this.viaCesium ? (txt ? txt + ' · ' : '') + 'Cesium ion' : txt;
  }
}
