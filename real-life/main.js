import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { makeTextures, loadPhotoTextures, rnd } from './textures.js';
import { World, HOME, G, MYCAR } from './world.js';
import { Physics } from './physics.js';
import { Life } from './life.js';
import { Sound } from './sound.js';
import { initPowers } from './powers.js';
import { readKey, saveKey, readPlace, savePlace, REAL_PLACE, readWorldPref, saveWorldPref } from './realconfig.js';

const $ = (id) => document.getElementById(id);
const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
const params = new URLSearchParams(location.search);
let qualityName = params.get('q') || (() => { try { return localStorage.getItem('real-life-q'); } catch { return null; } })() || (isMobile ? 'low' : 'high');
const QUALITY = {
  low: { texSize: 512, grass: 9000, shadow: 2048, ao: false, ratio: 1, cars: 8, people: 14, msaa: 0 },
  high: { texSize: 512, grass: 20000, shadow: 4096, ao: true, ratio: Math.min(devicePixelRatio, 1.5), cars: 16, people: 40, msaa: 4 },
};
const Q = QUALITY[qualityName] || QUALITY.high;
// real world (Google Photorealistic 3D Tiles): only when a key is set (phone settings / ?gkey=); ?realmock=1 = synthetic test tiles
const gkey = readKey(), place = readPlace(), realMock = params.get('realmock') === '1', worldPref = readWorldPref();
let real = null, realFail = null, area = 'proc', procObjs = [], leaving = false; // area: 'proc' (no real world) | 'out' (real street) | 'in' (the flat)

const setLoad = (p, text) => { $('loadbar').style.width = `${p}%`; if (text) $('loadtext').textContent = text; };
const frame = () => new Promise((r) => setTimeout(r, 16));

// ---------- UI helpers given to the life sim ----------
const sound = new Sound();
const ui = {
  toast(text) {
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = text;
    $('toasts').appendChild(el); setTimeout(() => el.classList.add('out'), 3800); setTimeout(() => el.remove(), 4500);
  },
  notify(from, text) {
    const el = document.createElement('div'); el.className = 'toast note'; el.innerHTML = `<b></b><span></span>`;
    el.querySelector('b').textContent = from; el.querySelector('span').textContent = text;
    $('toasts').appendChild(el); sound.play('notify'); setTimeout(() => el.classList.add('out'), 5500); setTimeout(() => el.remove(), 6200);
  },
  fade(fn, text, snd) {
    const f = $('fade'); $('fadetext').textContent = text || '';
    f.classList.add('on'); if (snd) sound.play(snd);
    setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 900); }, 1100);
  },
  sound: (n) => sound.play(n),
  menu(title, items) {
    exitLook();
    const m = $('menu'); m.innerHTML = ''; const h = document.createElement('h3'); h.textContent = title; m.appendChild(h);
    for (const it of items) { const b = document.createElement('button'); b.textContent = it.label; b.onclick = () => it.run(); m.appendChild(b); }
    const c = document.createElement('button'); c.className = 'close'; c.textContent = 'סגור'; c.onclick = () => { m.classList.remove('on'); }; m.appendChild(c);
    m.classList.add('on');
  },
  teleportHome() { if (real && area !== 'in') setArea('in'); player.x = HOME.x - 2.7; player.z = HOME.z - 3.5; player.y = G; },
};

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Q.ratio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
// which GPU the browser gave us: software rendering (hardware acceleration off) makes everything crawl
const gpuName = (() => { try { const gl = renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info'); return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch { return ''; } })();
const softwareGL = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpuName);
$('view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.08, 4000);
scene.fog = new THREE.FogExp2(0xc9d3dc, 0.0034);

// sky
const sky = new Sky(); sky.scale.setScalar(3000); scene.add(sky);
const skyU = sky.material.uniforms;
skyU.skyGain = { value: 0.42 }; skyU.skyNight = { value: 0 };
// night: a deep blue sky with a faint city glow at the horizon instead of the model's muddy brown
sky.material.fragmentShader = 'uniform float skyGain; uniform float skyNight;\n' + sky.material.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );', 'vec3 nightCol = mix(vec3(0.085, 0.06, 0.045), vec3(0.008, 0.012, 0.026), smoothstep(0.0, 0.4, direction.y)); // city light pollution at the horizon\n gl_FragColor = vec4( mix(retColor * skyGain, nightCol, skyNight), 1.0 );');
skyU.turbidity.value = 4.5; skyU.rayleigh.value = 1.4; skyU.mieCoefficient.value = 0.004; skyU.mieDirectionalG.value = 0.82;
const envScene = new THREE.Scene(); const envSky = new Sky(); envSky.scale.setScalar(50); envSky.material = sky.material; envScene.add(envSky);
// the ground in the reflection probe: shiny things (car paint, glass, tiles) reflect a dark street below the horizon, not more sky
const envGround = new THREE.Mesh(new THREE.CircleGeometry(48, 48), new THREE.MeshBasicMaterial({ color: 0x404040, fog: false }));
envGround.rotation.x = -Math.PI / 2; envGround.position.y = -1.6; envScene.add(envGround);
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;

// sun & moon
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(Q.shadow, Q.shadow);
const SR = 55;
Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 400 });
sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035;
scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8fa6ff, 0); scene.add(moon, moon.target);
const ambientNight = new THREE.HemisphereLight(0x223355, 0x0a0a10, 0); scene.add(ambientNight);

// stars + moon disc
const starGeo = new THREE.BufferGeometry(); const sp = [], R = rnd(4);
for (let i = 0; i < 2500; i++) { const u = R() * 2 - 1, t = R() * Math.PI * 2, r = Math.sqrt(1 - u * u); if (u < 0.05) continue; sp.push(r * Math.cos(t) * 2500, u * 2500, r * Math.sin(t) * 2500); }
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
const stars = new THREE.Points(starGeo, starMat); scene.add(stars);
const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf2f0e6, fog: false, transparent: true }));
scene.add(moonDisc);

// world
let world, life, clouds, composer, gtao, bloom, grade, physics;
const player = { x: HOME.x - 8.6, z: HOME.z + 4.7, y: G, yaw: -Math.PI / 2, pitch: -0.05, vx: 0, vz: 0, bob: 0, stepD: 0, crouch: 0, vy: 0, jumpY: 0, pw: { speed: 1, jump: 1, size: 1, fly: false, noclip: false } };

async function init() {
  setLoad(5, 'מייצר טקסטורות (אבן, אספלט, אריחים)…'); await frame();
  const T = makeTextures(Q);
  setLoad(22, 'טוען טקסטורות מצולמות…'); await frame();
  await loadPhotoTextures(T, (f) => setLoad(22 + f * 12, 'טוען טקסטורות מצולמות…'));
  setLoad(35, 'בונה את השכונה…'); await frame();
  const baseKids = new Set(scene.children);
  world = new World(scene, T, Q);
  life = new Life(ui);
  world.life = life;
  world.onSound = (n) => sound.play(n);
  life.onSay = (p, line) => world.say(p, line.length > 60 ? line.slice(0, 58) + "…" : line, 5);
  powers = initPowers({ player, world, camera, scene, ui, get life() { return life; }, get physics() { return physics; }, setHour: (h) => { life.s.min = h * 60; updateSky(true); } });
  world.onDrive = enterCar;
  restoreCar();
  world.onSit = sit; world.onKick = kick; world.playerRef = player;
  setLoad(62, 'מפעיל פיזיקה…'); await frame();
  try { physics = new Physics(); await physics.init(world, scene, sound); } catch (e) { console.error('physics', e); physics = null; }
  // everything the procedural neighbourhood added (hidden while walking the real street; lights stay so shaders don't recompile)
  procObjs = scene.children.filter((o) => !baseKids.has(o) && !o.isLight && o !== world.myCar.g);
  setLoad(70, 'שמיים, עננים ותאורה…'); await frame();
  clouds = new THREE.Mesh(new THREE.SphereGeometry(2200, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: T.cloud, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  clouds.material.map.repeat.set(3, 1);
  scene.add(clouds);
  // post-processing
  const rt = new THREE.WebGLRenderTarget(innerWidth * Q.ratio, innerHeight * Q.ratio, { type: THREE.HalfFloatType, samples: Q.msaa });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  if (Q.ao) {
    gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
    gtao.blendIntensity = 1.0;
    gtao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.6, thickness: 2.5, scale: 1.0, samples: 8 });
    composer.addPass(gtao);
    // the AO pass renders with an override material that ignores our wind/grass shaders and alpha:
    // hide those objects while it builds its depth/normal buffers
    const gr = gtao.render.bind(gtao);
    gtao.render = (...a) => { const was = world.noAO.map((o) => o.visible); world.noAO.forEach((o) => (o.visible = false)); gr(...a); world.noAO.forEach((o, i) => (o.visible = was[i])); }; // put back what was there: hidden things stay hidden
  }
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.1, 0.1, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  // morphological AA on the final image smooths the alpha-cut edges of leaves, fronds and grass that MSAA leaves jagged
  composer.addPass(new SMAAPass(innerWidth * Q.ratio, innerHeight * Q.ratio));
  grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uWarm: { value: 0 }, uVig: { value: 0.32 }, uGrain: { value: 0.035 }, uRes: { value: new THREE.Vector2(innerWidth, innerHeight) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uWarm; uniform vec2 uRes; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec2 d = vUv - 0.5;
        float ca = dot(d,d) * 0.0035;
        vec3 c;
        c.r = texture2D(tDiffuse, vUv + d * ca * 1.0).r;
        c.g = texture2D(tDiffuse, vUv).g;
        c.b = texture2D(tDiffuse, vUv - d * ca * 1.0).b;
        float v = smoothstep(0.85, 0.25, length(d * vec2(1.0, 0.85)));
        c *= mix(1.0 - uVig, 1.0, v);
        c *= mix(vec3(1.0), vec3(1.14, 0.98, 0.8), uWarm);
        // subtle warm/cool split tone + contrast
        float l = dot(c, vec3(0.299,0.587,0.114));
        c = mix(c, c * vec3(1.02, 1.0, 0.97), smoothstep(0.4, 1.0, l));
        c = mix(c, c * vec3(0.97, 1.0, 1.03), smoothstep(0.4, 0.0, l));
        c += (h(vUv * uRes + fract(uTime * 7.13)) - 0.5) * uGrain;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  composer.addPass(grade);
  // outdoor world: Google 3D Tiles with a key; otherwise the real neighbourhood from OpenStreetMap (when the place is covered)
  let osm = null;
  if (!gkey && !realMock && worldPref === 'osm') {
    try {
      const { OSM_DATA_URL, osmCovers } = await import('./osmcity.js');
      const data = await (await fetch(OSM_DATA_URL)).json();
      if (osmCovers(data, place)) osm = data;
    } catch (e) { console.warn('OSM data unavailable:', e); }
  }
  if (gkey || realMock || osm) {
    setLoad(91, osm ? 'בונה את השכונה האמיתית…' : 'מתחבר ל-Google 3D Tiles…'); await frame();
    try {
      const { RealWorld } = await import('./realworld.js');
      real = new RealWorld({ scene, renderer, camera, key: gkey, place, mobile: isMobile, mock: realMock, osm, world });
      await real.start(physics, (p, txt) => setLoad(91 + p * 8, txt));
      enterRealWorld();
    } catch (e) {
      console.warn('real world unavailable, using the procedural city:', e);
      try { real?.dispose(); } catch { /* */ }
      real = null; realFail = e.message || String(e); area = 'proc';
    }
  }
  setLoad(90, 'כמעט מוכן…'); await frame();
  updateSky(true);
  renderer.compile(scene, camera);
  setLoad(100, 'מוכן'); await frame();
  $('loading').classList.add('done');
  $('start').classList.add('on');
  last = performance.now();
  requestAnimationFrame(loop);
}

// ---------- sun position (Tel Aviv-ish, spring) ----------
const LAT = 32.08 * Math.PI / 180, DEC = 12 * Math.PI / 180;
const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3(0, 1, 0);
let lastEnvUpdate = -999, nightF = 0, dayF = 1;
const tileTint = new THREE.Color(1, 1, 1), TINT_GOLD = new THREE.Color(1.08, 0.94, 0.8), TINT_NIGHT = new THREE.Color(0.075, 0.085, 0.13);
function updateSky(force) {
  const hour = life.hour;
  const H = (hour - 12.3) * 15 * Math.PI / 180;
  const sinE = Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H);
  const e = Math.asin(sinE);
  let A = Math.acos(Math.max(-1, Math.min(1, (Math.sin(DEC) - Math.sin(e) * Math.sin(LAT)) / (Math.cos(e) * Math.cos(LAT)))));
  if (H > 0) A = 2 * Math.PI - A;
  sunDir.set(Math.sin(A) * Math.cos(e), Math.sin(e), -Math.cos(A) * Math.cos(e));
  skyU.sunPosition.value.copy(sunDir).multiplyScalar(1000);
  const elev = e * 180 / Math.PI;
  dayF = THREE.MathUtils.smoothstep(elev, -4, 8);
  nightF = 1 - THREE.MathUtils.smoothstep(elev, -10, 1);
  const golden = THREE.MathUtils.smoothstep(elev, -2, 6) * (1 - THREE.MathUtils.smoothstep(elev, 6, 22));
  skyU.turbidity.value = 4.5 + golden * 5.5; skyU.rayleigh.value = 1.4 + golden * 1.2;
  // sun light
  sun.intensity = 3.4 * THREE.MathUtils.smoothstep(elev, -2, 4);
  sun.color.setRGB(1, 0.95 - golden * 0.5, 0.88 - golden * 0.76);
  sun.visible = elev > -1;
  // moon opposite-ish
  const md = new THREE.Vector3(-sunDir.x * 0.8 + 0.2, Math.max(0.25, -sunDir.y), -sunDir.z * 0.8).normalize();
  moon.intensity = 0.18 * nightF;
  moonDir.copy(md);
  moonDisc.position.copy(md).multiplyScalar(2400).add(camera.position);
  moonDisc.material.opacity = nightF;
  ambientNight.intensity = 0.16 * nightF; skyU.skyNight.value = Math.min(1, nightF * 1.1);
  starMat.opacity = nightF * 0.015;
  if (grade) grade.uniforms.uWarm.value = golden * 0.85;
  tileTint.setRGB(1, 1, 1).lerp(TINT_GOLD, golden * 0.5).lerp(TINT_NIGHT, nightF);
  // fog / haze colour follows the horizon
  const fogDay = new THREE.Color(0xbfcbd6), fogGold = new THREE.Color(0xd9a77c), fogNight = new THREE.Color(0x0e141f);
  const fc = fogDay.clone().lerp(fogGold, golden * 0.7).lerp(fogNight, nightF);
  scene.fog.color.copy(fc);
  // clouds lit by the sun
  if (clouds) {
    const cc = new THREE.Color(1.15, 1.15, 1.18).lerp(new THREE.Color(1.45, 0.72, 0.5), Math.min(1, golden * 1.4)).lerp(new THREE.Color(0.05, 0.06, 0.09), nightF);
    clouds.material.color.copy(cc);
  }
  // street lights + windows at night
  if (world.lampPoolMat) world.lampPoolMat.opacity = nightF * 0.24;
  for (const n of world.nightMats) n.mat.emissiveIntensity = (n.day || 0) + (n.base - (n.day || 0)) * nightF;
  if (force || Math.abs(hour - lastEnvUpdate) > 0.12) {
    lastEnvUpdate = hour;
    envGround.material.color.copy(fc).multiply(new THREE.Color(0.42, 0.41, 0.38)).multiplyScalar(1.4 * (1 - nightF * 0.6));
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0, 0.1, 100);
    scene.environment = envRT.texture;
  }
}

// ---------- input ----------
const keys = {};
let locked = false, started = false, phoneOpen = false, powers = null;
addEventListener('keydown', (e) => {
  if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'SELECT') return; // typing in the phone settings
  keys[e.code] = true;
  if (!started) return;
  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && powers && !phoneOpen) { keys[e.code] = false; powers.show(!powers.open); return; }
  if (e.code === 'KeyE') { if (drive) exitCar(); else if (seat) stand(); else if (physics?.held) physics.drop(); else tryInteract(); }
  if (e.code === 'KeyF' && !drive) useThing();
  if (e.code === 'KeyR' && physics?.held) physics.held.rotY += Math.PI / 2;
  if (e.code === 'KeyH' && drive) sound.horn?.();
  if (e.code === 'Tab' || e.code === 'KeyP') { e.preventDefault(); togglePhone(); }
  if (e.code === 'Escape' && $('menu').classList.contains('on')) $('menu').classList.remove('on');
  if (e.code === 'Space' && player.jumpY <= 0.001 && !drive && !player.pw.fly) player.vy = 3.4 * player.pw.jump;
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
const canvas = renderer.domElement;
function exitLook() { if (document.pointerLockElement) document.exitPointerLock(); }
$('startbtn').onclick = () => {
  powers?.startUi();
  scheduleBatch(5000);
  started = true; $('start').classList.remove('on'); sound.init();
  if (realFail) ui.toast(gkey ? 'לא הצלחתי לטעון את הרחוב האמיתי מ-Google — משחקים בעיר המדומה. בדוק את המפתח בהגדרות הטלפון.' : 'לא הצלחתי לבנות את השכונה האמיתית — משחקים בעיר המדומה.');
  if (!isMobile) canvas.requestPointerLock();
  else $('touch').classList.add('on');
  if (softwareGL) setTimeout(() => ui.toast('⚠️ הדפדפן לא משתמש בכרטיס המסך (האצת חומרה כבויה), ולכן המשחק איטי. בהגדרות הדפדפן: מערכת ← "השתמש בהאצת גרפיקה" ← הפעלה מחדש.'), 1500);
};
canvas.addEventListener('click', () => { if (started && !isMobile && !phoneOpen && !$('menu').classList.contains('on')) canvas.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; $('hint').style.display = locked || isMobile || !started ? 'none' : 'block'; });
let sens = 0.0022;
addEventListener('mousemove', (e) => {
  if (!locked) return;
  if (drive) { drive.camYaw -= e.movementX * sens; drive.camPitch = Math.max(-0.6, Math.min(0.15, drive.camPitch - e.movementY * sens)); drive.look = t; return; }
  player.yaw -= e.movementX * sens; player.pitch -= e.movementY * sens;
  player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch));
});
// touch: left stick to move, right side drag to look
const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 }, look = { id: null, x: 0, y: 0 };
let touchRun = false;
$('touch').addEventListener('touchstart', (e) => {
  for (const t of e.changedTouches) {
    if (t.target.closest('button')) continue;
    if (t.clientX < innerWidth * 0.45 && stick.id === null) { stick.id = t.identifier; stick.x = t.clientX; stick.y = t.clientY; stick.dx = stick.dy = 0; $('stick').style.cssText = `display:block;left:${t.clientX - 60}px;top:${t.clientY - 60}px`; }
    else if (look.id === null) { look.id = t.identifier; look.x = t.clientX; look.y = t.clientY; }
  }
  e.preventDefault();
}, { passive: false });
$('touch').addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) {
      stick.dx = Math.max(-1, Math.min(1, (t.clientX - stick.x) / 55)); stick.dy = Math.max(-1, Math.min(1, (t.clientY - stick.y) / 55));
      $('knob').style.transform = `translate(${stick.dx * 40}px, ${stick.dy * 40}px)`;
    } else if (t.identifier === look.id) {
      player.yaw -= (t.clientX - look.x) * 0.006; player.pitch -= (t.clientY - look.y) * 0.006;
      player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch)); look.x = t.clientX; look.y = t.clientY;
    }
  }
  e.preventDefault();
}, { passive: false });
$('touch').addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === stick.id) { stick.id = null; stick.dx = stick.dy = 0; $('stick').style.display = 'none'; $('knob').style.transform = ''; }
    if (t.identifier === look.id) look.id = null;
  }
});
$('t-use').onclick = () => { if (physics?.held) physics.drop(); else tryInteract(); };
$('t-throw').onclick = () => throwHeld();
$('t-f').onclick = () => useThing();
$('t-phone').onclick = () => togglePhone();
$('t-run').onclick = () => { touchRun = !touchRun; $('t-run').classList.toggle('active', touchRun); };
$('phonebtn').onclick = () => togglePhone();

// ---------- phone ----------
const gDraft = { key: gkey, lat: String(place.lat), lon: String(place.lon), heading: String(place.heading ?? 0), name: place.name || '' };
function togglePhone() {
  phoneOpen = !phoneOpen;
  $('phone').classList.toggle('on', phoneOpen);
  if (phoneOpen) { exitLook(); renderPhone(); sound.play('tap'); }
}
function bar(label, v, skill) {
  const c = skill ? '#4c8dff' : v < 20 ? '#e5484d' : v < 45 ? '#f5a524' : '#46a758';
  return `<div class="need"><span>${label}</span><div class="b"><i style="width:${Math.max(0, v).toFixed(0)}%;background:${c}"></i></div></div>`;
}
function renderPhone() {
  const s = life.s;
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  $('phonebody').innerHTML = `
    <div class="ph-time">${life.clock()}</div>
    <div class="ph-date">יום ${life.dayName()} · יום ${s.day + 1} בחיים החדשים</div>
    <div class="card bank"><div class="lbl">בנק · עו"ש</div><div class="amt ${s.money < 0 ? 'neg' : ''}">₪${Math.round(s.money).toLocaleString('he-IL')}</div>
      <div class="sub">ארוחות בבית: ${s.food} · שעות עבודה היום: ${s.workedToday}/9</div></div>
    <div class="card">${bar('רעב', s.hunger)}${bar('צמא', s.thirst)}${bar('אנרגיה', s.energy)}${bar('שירותים', s.bladder)}${bar('היגיינה', s.hygiene)}${bar('הנאה', s.fun)}${bar('חברה', s.social)}${bar('בריאות', s.health)}</div>
    <div class="card"><div class="lbl">עבודה</div><div class="sub"><b>${life.rank()[1]}</b> · ₪${Math.round(life.wage())} לשעה<br>${life.nextRank() ? `עוד ${Math.max(0, life.nextRank()[0] - s.totalWorked)} שעות עבודה לקידום ל${life.nextRank()[1]}` : 'הגעת לתפקיד הבכיר ביותר!'}</div></div>
    <div class="card"><div class="lbl">כישורים</div>${bar('בישול', s.skills.cook * 10, 1)}${bar('תכנות', s.skills.code * 10, 1)}${bar('כושר', s.skills.fit * 10, 1)}
      <div class="sub">חברים בשכונה: ${Object.entries(s.friends).filter(([k, v]) => k !== '_day' && v >= 3).length}</div></div>
    <div class="card"><div class="lbl">יעדי השבוע</div>${life.goalRows().map((g) => `<div class="goal ${g.done ? 'done' : ''}"><span>${g.done ? '✓ ' : ''}${esc(g.text)}</span><small>₪${g.reward}</small><i><b style="width:${(g.p * 100).toFixed(0)}%"></b></i></div>`).join('') || '<div class="sub">היעדים יגיעו בקרוב.</div>'}</div>
    <div class="card"><div class="lbl">הרכב שלי</div>${bar('דלק', s.fuel / 40 * 100)}<div class="sub">${s.fuel.toFixed(1)} ליטר מתוך 40 · נסעת ${(s.odo / 1000).toFixed(1)} ק״מ<br>תחנת הדלק: ליד המכולת, ₪7.62 לליטר</div>${s.fuel < 8 ? '<button id="jerry">ג׳ריקן 6 ליטר עד הרכב — ₪95</button>' : ''}</div>
    <div class="card"><div class="lbl">משלוחים מהסופר</div><div class="sub">${s.orders.length ? 'ההזמנה בדרך אלייך 🛵' : 'סל שבועי (7 ארוחות) עד הבית — ₪245'}</div>${s.orders.length ? '' : '<button id="order">להזמין משלוח</button>'}</div>
    <div class="card msgs"><div class="lbl">תנועות בחשבון</div>${(s.bank || []).slice(0, 5).map((b) => `<div class="m">${esc(b.what)} <b style="color:${b.amount < 0 ? '#e5484d' : '#46a758'}">${b.amount < 0 ? '-' : '+'}₪${Math.abs(b.amount).toLocaleString('he-IL')}</b> <small>${esc(b.t)}</small></div>`).join('') || '<div class="m">אין עדיין תנועות.</div>'}</div>
    <div class="card msgs"><div class="lbl">הודעות</div>${s.msgs.slice(0, 6).map((m) => `<div class="m"><b>${esc(m.from)}</b> <small>${esc(m.t)}</small><br>${esc(m.text)}</div>`).join('')}</div>
    <div class="card set"><div class="lbl">הגדרות</div>
      <label><input type="checkbox" id="rt" ${s.realtime ? 'checked' : ''}> זמן אמיתי 1:1 (השעון של המכשיר)</label>
      <div class="sub">כרטיס מסך: ${esc(gpuName || 'לא ידוע')}${softwareGL ? ' ⚠️ האצת חומרה כבויה' : ''} · ${Math.round(perf.fps)} FPS · רמת חיסכון ${perf.level}/${LEVELS.length - 1}</div>
      <label>איכות גרפיקה <select id="ql"><option value="high" ${qualityName === 'high' ? 'selected' : ''}>גבוהה</option><option value="low" ${qualityName === 'low' ? 'selected' : ''}>נמוכה (טלפון)</option></select></label>
      <button id="rs">להתחיל חיים מחדש</button></div>
    <div class="card set"><div class="lbl">רחוב אמיתי · Google 3D</div>
      <div class="sub">${real ? `פעיל: ${esc(place.name || `${place.lat}, ${place.lon}`)} · ${real.kind === 'osm' ? 'שכונה מ-OpenStreetMap' : real.kind === 'mock' ? 'בדיקה' : 'Google 3D'}` : gkey ? 'המפתח לא עבד — מוצגת העיר המדומה' : worldPref === 'proc' ? 'מוצגת העיר המדומה' : 'אין נתוני OpenStreetMap למקום הזה — מוצגת העיר המדומה'}</div>
      ${!gkey ? `<button id="gworld" class="ok">${worldPref === 'proc' ? 'לעבור לשכונה האמיתית (OpenStreetMap)' : 'לעבור לעיר המדומה'}</button>` : ''}
      <form onsubmit="return false"><label>מפתח Google Maps <input id="gk" type="password" autocomplete="off" spellcheck="false" placeholder="AIza…"></label>
      <label>קו רוחב (lat) <input id="glat" type="text" inputmode="decimal"></label>
      <label>קו אורך (lon) <input id="glon" type="text" inputmode="decimal"></label>
      <label>כיוון מבט (0=צפון, 90=מזרח) <input id="ghd" type="text" inputmode="decimal"></label>
      <label>שם המקום <input id="gnm" type="text" dir="rtl" style="direction:rtl"></label>
      <button id="gsave" class="ok">שמור וטען מחדש</button></form>
      <button id="gdef" class="ok">חזרה ל${esc(REAL_PLACE.name)}</button>
      ${real && area === 'out' ? `<div class="sub">עמוד במקום ולחץ כדי להזיז אליו:</div>
      <button id="sp-home" class="ok">🏠 דלת הבית כאן</button><button id="sp-shop" class="ok">🛒 המכולת כאן</button><button id="sp-fuel" class="ok">⛽ תחנת הדלק כאן</button>
      <button id="sp-reset" class="ok">מיקומי ברירת מחדל</button>` : ''}
      ${gkey ? '<button id="gdel">למחוק את המפתח</button>' : ''}
      <div class="sub">בלי מפתח: השכונה האמיתית מ-OpenStreetMap (רק סביב אהרון אייזנברג). עם מפתח: Google 3D. המפתח נשמר רק בדפדפן הזה (localStorage), אפשר גם ‎?gkey=… בכתובת.</div></div>
    <div class="help">WASD / חצים – הליכה · Shift – ריצה · E – פעולה · Tab – טלפון${real ? ' · 🏠 הבית / 🛒 / ⛽ – שלטים ברחוב' : ''}</div>`;
  // the phone re-renders twice a second: keep what's being typed in a draft
  for (const [id, k] of [['gk', 'key'], ['glat', 'lat'], ['glon', 'lon'], ['ghd', 'heading'], ['gnm', 'name']]) {
    const el = $(id); el.value = gDraft[k]; el.oninput = () => { gDraft[k] = el.value; };
  }
  $('gsave').onclick = () => {
    const lat = parseFloat(gDraft.lat), lon = parseFloat(gDraft.lon), heading = parseFloat(gDraft.heading) || 0;
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 85 || Math.abs(lon) > 180) return ui.toast('קואורדינטות לא תקינות');
    saveKey(gDraft.key); savePlace({ lat, lon, heading, name: gDraft.name.trim() || `${lat}, ${lon}` }); location.reload();
  };
  $('gdef').onclick = () => { savePlace(null); location.reload(); };
  if ($('gworld')) $('gworld').onclick = () => { saveWorldPref(worldPref === 'proc' ? 'osm' : 'proc'); location.reload(); };
  if ($('gdel')) $('gdel').onclick = () => { if (confirm('למחוק את מפתח Google מהדפדפן?')) { saveKey(''); location.reload(); } };
  for (const k of ['home', 'shop', 'fuel']) if ($(`sp-${k}`)) $(`sp-${k}`).onclick = () => { real.moveSpot(k, player.x, player.z); ui.toast('נשמר ✓'); };
  if ($('sp-reset')) $('sp-reset').onclick = () => { real.resetSpots(); ui.toast('חזרה למיקומי ברירת המחדל'); };
  if ($('order')) $('order').onclick = () => { life.orderDelivery(); renderPhone(); };
  if ($('jerry')) $('jerry').onclick = () => { life.jerrycan(); renderPhone(); };
  $('rt').onchange = (e) => { s.realtime = e.target.checked; life.save(); };
  $('ql').onchange = (e) => { try { localStorage.setItem('real-life-q', e.target.value); } catch { /* */ } location.reload(); };
  $('rs').onclick = () => { if (confirm('למחוק את כל ההתקדמות?')) { life.reset(); location.reload(); } };
}

// ---------- interaction ----------
const ray = new THREE.Raycaster(); ray.far = 2.4;
let focus = null, focusMesh = null;
function findFocus() {
  if (drive) { focus = null; const p = $('prompt'); p.textContent = `${isMobile ? '' : 'E · '}לצאת מהרכב`; p.classList.add('on'); $('t-use').classList.add('on'); return; }
  ray.setFromCamera(new THREE.Vector2(0, 0), camera);
  const p = $('prompt');
  const held = physics?.held;
  $('t-throw').classList.toggle('on', !!held); $('t-f').classList.toggle('on', !!(held?.use));
  if (held) { focus = null; focusMesh = null; p.textContent = isMobile ? `מחזיק ${held.name}` : `מחזיק ${held.name} · קליק – לזרוק · E – להניח · R – לסובב${held.use ? ` · F – ${held.use.label}` : ''}`; p.classList.add('on'); $('t-use').classList.add('on'); return; }
  const hits = ray.intersectObjects(world.interact, false);
  focusMesh = hits.length ? hits[0].object : null;
  focus = focusMesh ? focusMesh.userData.action : null;
  if (focus && !phoneOpen) { p.textContent = `${isMobile ? '' : 'E · '}${focus.label()}`; p.classList.add('on'); $('t-use').classList.add('on'); }
  else { p.classList.remove('on'); $('t-use').classList.remove('on'); }
}
function throwHeld() { if (physics?.held) physics.drop(camera.getWorldDirection(new THREE.Vector3()), 9); }
function useThing() {
  if (!physics || life.busy) return;
  if (physics.held) return physics.useHeld();
  const p = focusMesh?.userData.propOf; if (p?.use) { const keep = p.use.run(p); if (keep === false) physics.remove(p); }
}
canvas.addEventListener('mousedown', (e) => { if (locked && e.button === 0 && physics?.held) throwHeld(); });
function tryInteract() { if (drive) return exitCar(); if (focus && !life.busy) focus.run(); }

// ---------- movement & collisions ----------
const RAD = 0.28;
const outside = () => real && area === 'out';
// eye height: about the height of the light switches (the player is about 1.35 m tall)
const EYE = 1.25;
function collide() {
  if (outside()) { // real street: capsule vs the tile triangles (three-mesh-bvh), plus your own parked car
    const [dx, dz] = real.pushOut(player.x, player.y + player.jumpY, player.z, RAD, 0.55, 1.75 - player.crouch * 0.6);
    player.x += dx; player.z += dz;
    if (!drive) pushFromCar(world.myCar);
    return;
  }
  for (let pass = 0; pass < 2; pass++) for (const c of world.colliders) {
    if (!c.on) continue;
    const nx = Math.max(c.x0, Math.min(player.x, c.x1)), nz = Math.max(c.z0, Math.min(player.z, c.z1));
    const dx = player.x - nx, dz = player.z - nz, d2 = dx * dx + dz * dz;
    if (d2 < RAD * RAD) {
      if (d2 > 1e-8) { const d = Math.sqrt(d2), push = RAD - d; player.x += dx / d * push; player.z += dz / d * push; }
      else { // centre inside the box: push out along the shortest axis
        const l = player.x - c.x0, r = c.x1 - player.x, b = player.z - c.z0, t = c.z1 - player.z, m = Math.min(l, r, b, t);
        if (m === l) player.x = c.x0 - RAD; else if (m === r) player.x = c.x1 + RAD; else if (m === b) player.z = c.z0 - RAD; else player.z = c.z1 + RAD;
      }
    }
  }
  for (const car of drive ? world.cars : [...world.cars, world.myCar]) pushFromCar(car); // cars are solid too
}
function pushFromCar(car) {
  {
    const dx = player.x - car.g.position.x, dz = player.z - car.g.position.z;
    const ca = Math.cos(-car.g.rotation.y), sa = Math.sin(-car.g.rotation.y);
    const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
    if (Math.abs(lx) < 2.3 + RAD && Math.abs(lz) < 0.95 + RAD) {
      const px = 2.3 + RAD - Math.abs(lx), pz = 0.95 + RAD - Math.abs(lz);
      let ox = 0, oz = 0; if (px < pz) ox = Math.sign(lx) * px; else oz = Math.sign(lz) * pz;
      player.x += ox * ca + oz * sa; player.z += -ox * sa + oz * ca;
    }
  }
}
// ground height under (x, z): real tiles (downward BVH ray from just above the feet, so steps up to 0.6 m are climbed) or the procedural kerbs
function groundY(x, z, fromY) {
  if (outside()) { const g = real.groundAt(x, z, fromY + 0.6); return g === null ? fromY : g; }
  return world.groundAt(x, z);
}
function inside(b) { return b && player.x > b.x0 && player.x < b.x1 && player.z > b.z0 && player.z < b.z1; }

// ---------- sitting (chairs anywhere they've been moved to, park benches) ----------
let seat = null;
function sit(o) {
  if (life.busy || seat) return;
  if (o.prop) {
    const p = o.prop; if (physics?.held === p) physics.drop();
    const r = p.body.rotation(), q = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    if (new THREE.Vector3(0, 1, 0).applyQuaternion(q).y < 0.85) return ui.toast('הכיסא הפוך — צריך להעמיד אותו קודם.');
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q), t = p.body.translation();
    seat = { prop: p, y: t.y - p.size.y / 2 + 0.47, yaw: Math.atan2(f.x, f.z) + Math.PI };
  } else seat = { ...o.seat, yaw: o.seat.yaw + Math.PI };
  seat.from = { x: player.x, z: player.z };
  player.yaw = seat.yaw; player.pitch = -0.05; player.vx = player.vz = 0;
  ui.toast('יושב 🪑 · W או E – לקום');
}
function stand() {
  if (!seat) return;
  const sx = seat.prop ? seat.prop.body.translation().x : seat.x, sz = seat.prop ? seat.prop.body.translation().z : seat.z;
  const fx = -Math.sin(seat.yaw), fz = -Math.cos(seat.yaw);
  player.x = sx + fx * 0.65; player.z = sz + fz * 0.65; collide();
  if (Math.hypot(player.x - sx - fx * 0.65, player.z - sz - fz * 0.65) > 0.3) { player.x = seat.from.x; player.z = seat.from.z; }
  seat = null;
}
function kick(p) {
  if (physics?.held === p) physics.drop();
  const d = camera.getWorldDirection(new THREE.Vector3()); d.y = 0; d.normalize();
  p.body.setLinvel({ x: d.x * 9, y: 2.2, z: d.z * 9 }, true);
  p.body.setAngvel({ x: d.z * 25, y: 0, z: -d.x * 25 }, true);
  sound.knock(0.6, 'ball');
}

function move(dt) {
  if (seat) {
    let wantUp = !phoneOpen && (keys.KeyW || keys.ArrowUp || keys.KeyS || keys.ArrowDown || Math.abs(stick.dx) + Math.abs(stick.dy) > 0.4);
    if (wantUp) stand();
    else {
      let sx = seat.x, sz = seat.z, sy = seat.y;
      if (seat.prop) { const t = seat.prop.body.translation(); sx = t.x; sz = t.z; sy = t.y - seat.prop.size.y / 2 + 0.47; }
      camera.position.set(sx, sy + 0.55, sz);
      camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
      return { running: false, moving: false, sitting: true, indoor: inside(world.homeBounds) || inside(world.shopBounds) };
    }
  }
  let f = 0, s = 0;
  if (!phoneOpen && !$('menu').classList.contains('on') && !life.busy) {
    if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD || keys.ArrowRight) s += 1; if (keys.KeyA || keys.ArrowLeft) s -= 1;
    f -= stick.dy; s += stick.dx;
  }
  const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
  const running = (keys.ShiftLeft || keys.ShiftRight || touchRun) && f > 0.3 && life.s.energy > 5;
  const pw = player.pw, crouch = !pw.fly && (keys.KeyC || keys.ControlLeft);
  const speed = (running ? 4.2 : crouch ? 0.8 : 1.45) * pw.speed * (pw.fly ? 2.5 : 1);
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  const tx = (-sin * f + cos * s) * speed, tz = (-cos * f - sin * s) * speed;
  const acc = 1 - Math.exp(-dt * 9);
  player.vx += (tx - player.vx) * acc; player.vz += (tz - player.vz) * acc;
  player.x += player.vx * dt; player.z += player.vz * dt;
  if (!pw.noclip) collide();
  const sp = Math.hypot(player.vx, player.vz);
  // ground + kerb step smoothing
  const gy = groundY(player.x, player.z, player.y);
  player.y += (gy - player.y) * Math.min(1, dt * 14);
  if (real && area === 'in' && !leaving) { // walked out of the flat (front door in the west wall) -> back to the real street
    const hb = world.homeBounds;
    if (player.z > hb.z1 + 0.3 || player.z < hb.z0 - 0.5 || player.x < hb.x0 - 0.5 || player.x > hb.x1 + 0.5) goOutside();
  }
  if (pw.fly) { // flying: Space up, C / Ctrl down, no gravity
    const up = (keys.Space ? 1 : 0) - (keys.KeyC || keys.ControlLeft ? 1 : 0); player.vy += (up * 6 * Math.max(1, pw.speed) - player.vy) * acc; player.jumpY = Math.max(0, player.jumpY + player.vy * dt);
  } else { player.vy -= 9.8 * dt; player.jumpY = Math.max(0, player.jumpY + player.vy * dt); if (player.jumpY === 0) player.vy = Math.max(player.vy, 0); }
  player.crouch += ((crouch ? 1 : 0) - player.crouch) * Math.min(1, dt * 8);
  // head bob + footsteps
  player.bob += sp * dt * (running ? 1.9 : 2.1);
  player.stepD += sp * dt;
  const stride = running ? 1.25 : 0.72;
  const indoor = inside(world.homeBounds) || inside(world.shopBounds);
  if (player.stepD > stride && player.jumpY === 0) { player.stepD = 0; sound.step(indoor ? 'tile' : outside() ? 'asphalt' : world.inBlock(player.x, player.z) ? 'stone' : 'asphalt', running); }
  const bobA = Math.min(1, sp / 1.4) * (running ? 0.045 : 0.028);
  const eye = (EYE - player.crouch * 0.45) * pw.size;
  camera.position.set(player.x + Math.cos(player.bob) * bobA * 0.5 * Math.cos(player.yaw), player.y + eye + Math.abs(Math.sin(player.bob)) * bobA - bobA * 0.5 + player.jumpY, player.z - Math.cos(player.bob) * bobA * 0.5 * Math.sin(player.yaw));
  camera.rotation.set(player.pitch, player.yaw, Math.sin(player.bob) * bobA * 0.12, 'YXZ');
  return { running: running && sp > 2, moving: sp > 0.3, indoor };
}

// ---------- driving your own car ----------
// Kinematic bicycle model: throttle/brake on W/S, steering on A/D, chase camera that the mouse can orbit.
let drive = null;
const CAR_L = 2.05, CAR_W = 0.9, WHEELBASE = 2.5;
const headLamp = new THREE.SpotLight(0xfff1dc, 0, 45, 0.5, 0.6, 1.6); scene.add(headLamp, headLamp.target);
function restoreCar() {
  const c = life.s.car; const my = world.myCar;
  if (c && isFinite(c.x)) { my.g.position.set(c.x, world.groundAt(c.x, c.z) * 0.6, c.z); my.g.rotation.y = c.ry; }
}
function enterCar() {
  if (life.busy || drive) return;
  const my = world.myCar;
  drive = { my, v: 0, steer: 0, dist: 0, camYaw: 0, camPitch: -0.12, overT: 0, finedAt: -1e9, hitT: 0 };
  my.driving = true; my.setLights(nightF > 0.15, false);
  player.vx = player.vz = 0;
  $('speedo').classList.add('on');
  sound.play('door');
  ui.toast('W/S – גז ובלם · A/D – היגוי · H – צופר · E – לצאת');
}
function exitCar() {
  const d = drive, my = d.my;
  if (Math.abs(d.v) > 1.5) return ui.toast('צריך לעצור לפני שיוצאים מהרכב.');
  const ry = my.g.rotation.y, fx = Math.cos(ry), fz = -Math.sin(ry);
  // driver door is on the left (local -z); try left, then right, then behind
  const P = my.g.position;
  for (const [x, z] of [[P.x + fz * 1.7, P.z - fx * 1.7], [P.x - fz * 1.7, P.z + fx * 1.7], [P.x - fx * 3.2, P.z - fz * 3.2]]) {
    player.x = x; player.z = z; collide();
    if (Math.hypot(player.x - x, player.z - z) < 0.05) break;
  }
  player.yaw = ry - Math.PI / 2; player.pitch = -0.05; player.y = groundY(player.x, player.z, my.g.position.y + 0.5);
  if (outside()) life.s.carReal = { x: my.g.position.x, z: my.g.position.z, ry, pid: placeKey() };
  else life.s.car = { x: my.g.position.x, z: my.g.position.z, ry };
  my.driving = false; my.speed = 0; my.setLights(false, false);
  drive = null; $('speedo').classList.remove('on');
  sound.play('door'); life.save();
}
function carHit(x, z, ry) { // push the car's three body circles out of every collider; returns the push vector
  const fx = Math.cos(ry), fz = -Math.sin(ry); let px = 0, pz = 0;
  for (const o of [-1.25, 0, 1.25]) {
    let cx = x + fx * o + px, cz = z + fz * o + pz; const r = CAR_W;
    for (const c of world.colliders) {
      if (!c.on || cx < c.x0 - r || cx > c.x1 + r || cz < c.z0 - r || cz > c.z1 + r) continue;
      const nx = Math.max(c.x0, Math.min(cx, c.x1)), nz = Math.max(c.z0, Math.min(cz, c.z1));
      const dx = cx - nx, dz = cz - nz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      let ox, oz;
      if (d2 > 1e-8) { const dd = Math.sqrt(d2); ox = dx / dd * (r - dd); oz = dz / dd * (r - dd); }
      else { const l = cx - c.x0, rr = c.x1 - cx, b = cz - c.z0, t2 = c.z1 - cz, m = Math.min(l, rr, b, t2); ox = m === l ? -(l + r) : m === rr ? rr + r : 0; oz = m === b ? -(b + r) : m === t2 ? t2 + r : 0; }
      px += ox; pz += oz; cx += ox; cz += oz;
    }
    for (const car of world.cars) { // traffic: oriented boxes
      const dx = cx - car.g.position.x, dz = cz - car.g.position.z;
      const ca = Math.cos(-car.g.rotation.y), sa = Math.sin(-car.g.rotation.y);
      const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
      if (Math.abs(lx) < 2.3 + r * 0.8 && Math.abs(lz) < 0.95 + r * 0.8) {
        const qx = 2.3 + r * 0.8 - Math.abs(lx), qz = 0.95 + r * 0.8 - Math.abs(lz);
        let ox = 0, oz = 0; if (qx < qz) ox = Math.sign(lx) * qx; else oz = Math.sign(lz) * qz;
        const wx = ox * ca + oz * sa, wz = -ox * sa + oz * ca; px += wx; pz += wz; cx += wx; cz += wz;
      }
    }
  }
  return [px, pz];
}
function realCarHit(x, z, ry, y) { // 2 x 4 body circles vs the tile walls (kerbs stay below the 0.4 m band)
  const fx = Math.cos(ry), fz = -Math.sin(ry); let px = 0, pz = 0;
  for (const o of [-1.6, -0.55, 0.55, 1.6]) for (const s of [-0.45, 0.45]) {
    const [dx, dz] = real.pushOut(x + fx * o - fz * s + px, y, z + fz * o + fx * s + pz, 0.47, 0.4, 1.4); px += dx; pz += dz;
  }
  return [px, pz];
}
function driveStep(dt) {
  const d = drive, my = d.my, g = my.g;
  let thr = 0, st = 0;
  if (!phoneOpen && !$('menu').classList.contains('on')) {
    if (keys.KeyW || keys.ArrowUp) thr += 1; if (keys.KeyS || keys.ArrowDown) thr -= 1;
    if (keys.KeyA || keys.ArrowLeft) st += 1; if (keys.KeyD || keys.ArrowRight) st -= 1;
    thr -= stick.dy; st -= stick.dx;
  }
  thr = Math.max(-1, Math.min(1, thr)); st = Math.max(-1, Math.min(1, st));
  if (life.s.fuel <= 0 && thr !== 0 && Math.abs(d.v) < 0.3) thr = 0; // empty tank: you can only coast
  if (life.s.fuel <= 0 && thr > 0) thr = 0;
  const kerb = !outside() && world.inBlock(g.position.x, g.position.z);
  const vmax = kerb ? 4 : 19.5, vrev = 4.5;
  let braking = false;
  if (thr > 0) d.v += (d.v < 0 ? 9 : 3.6 * (1 - Math.max(0, d.v) / vmax)) * thr * dt;
  else if (thr < 0) { if (d.v > 0.2) { d.v -= 9 * dt; braking = true; } else d.v = Math.max(-vrev, d.v - 2.5 * dt); }
  else d.v -= Math.sign(d.v) * Math.min(Math.abs(d.v), (0.6 + Math.abs(d.v) * 0.05) * dt);
  if (keys.Space) { d.v -= Math.sign(d.v) * Math.min(Math.abs(d.v), 11 * dt); braking = Math.abs(d.v) > 0.1; }
  if (kerb && d.v > vmax) d.v -= Math.min(d.v - vmax, 10 * dt);
  const maxSteer = 0.5 / (1 + Math.abs(d.v) * 0.1);
  d.steer += (st * maxSteer - d.steer) * Math.min(1, dt * 5);
  let ry = g.rotation.y + d.v / WHEELBASE * Math.tan(d.steer) * dt;
  const fx = Math.cos(ry), fz = -Math.sin(ry);
  let x = g.position.x + fx * d.v * dt, z = g.position.z + fz * d.v * dt;
  const [px, pz] = outside() ? realCarHit(x, z, ry, g.position.y) : carHit(x, z, ry);
  const pl = Math.hypot(px, pz);
  if (pl > 0.001) {
    x += px; z += pz;
    const into = -(px * fx + pz * fz) / pl * Math.sign(d.v || 1); // >0 when the push opposes our motion
    if (into > 0.3) {
      const imp = Math.abs(d.v);
      if (imp > 4 && d.hitT <= 0) {
        sound.play('crash'); d.hitT = 1;
        if (imp > 7) { const cost = Math.round(imp * 45); life.pay(-cost, 'פחחות אחרי תאונה'); ui.toast(`בום! תיקון הרכב עלה ₪${cost}`); life.s.fun = Math.max(0, life.s.fun - 8); }
      }
      d.v *= -0.15;
    } else d.v *= 1 - Math.min(1, dt * 3); // scraping along a wall
  }
  d.hitT -= dt;
  const moved = Math.hypot(x - g.position.x, z - g.position.z); d.dist += moved; life.burn(moved);
  const gy = outside() ? groundY(x, z, g.position.y + 0.4) : world.groundAt(x, z) * 0.6; // tyres climb the kerb
  g.position.set(x, g.position.y + (gy - g.position.y) * Math.min(1, dt * 10), z); g.rotation.y = ry;
  g.rotation.z += ((thr > 0 && d.v >= 0 ? 0.008 : braking ? -0.014 : 0) - g.rotation.z) * Math.min(1, dt * 6); // pitch under load
  my.speed = Math.abs(d.v);
  my.setLights(nightF > 0.15, braking);
  // the player rides along (shadows, lamps, traffic awareness all key off player.x/z)
  player.x = x; player.z = z; player.y = g.position.y;
  // speeding: a speed camera snaps you above 70 km/h after a couple of seconds
  const kmh = Math.abs(d.v) * 3.6;
  d.overT = kmh > 70 ? d.overT + dt : 0;
  if (d.overT > 2.5 && t - d.finedAt > 90) { d.finedAt = t; life.pay(-250, 'דו״ח מהירות (מצלמה)'); life.msg('משטרת ישראל', `נקלטת במצלמת מהירות: ${Math.round(kmh)} קמ״ש באזור 50. קנס: ₪250.`); }
  $('speedo').innerHTML = `${Math.round(kmh)}<small>קמ״ש</small><i class="fuel ${life.s.fuel < 5 ? 'low' : ''}"><b style="width:${(life.s.fuel / 40 * 100).toFixed(0)}%"></b></i>`;
  $('speedo').classList.toggle('fast', kmh > 55);
  // headlight beam at night
  headLamp.intensity = nightF > 0.15 ? 60 * nightF : 0;
  headLamp.position.set(x + fx * 2.2, g.position.y + 0.7, z + fz * 2.2);
  headLamp.target.position.set(x + fx * 14, 0, z + fz * 14);
  // chase camera: drifts back behind the car; mouse orbits it
  if (!d.look || t - d.look > 1.6) d.camYaw *= 1 - Math.min(1, dt * 1.5);
  const back = d.v < -0.5 ? -1 : 1;
  const cy = ry + d.camYaw + (back < 0 ? Math.PI : 0);
  const dist = 7.2 + Math.abs(d.v) * 0.1, h = 2.6 + Math.sin(-d.camPitch) * 4;
  const want = new THREE.Vector3(x - Math.cos(cy) * dist, g.position.y + h, z + Math.sin(cy) * dist);
  // keep the camera out of walls: pull it in while the line from the car hits a collider
  if (outside()) {
    const o = new THREE.Vector3(x, g.position.y + 1.4, z), dv = want.clone().sub(o), L = dv.length(); dv.divideScalar(L);
    const hit = real.rayDist(o, dv, L); if (hit < L) want.copy(o).addScaledVector(dv, Math.max(0.6, hit - 0.35));
  } else for (let k = 0; k < 6; k++) {
    let blocked = false;
    for (const c of world.colliders) if (c.on && want.x > c.x0 && want.x < c.x1 && want.z > c.z0 && want.z < c.z1) { blocked = true; break; }
    if (!blocked) break;
    want.x = x + (want.x - x) * 0.7; want.z = z + (want.z - z) * 0.7; want.y += 0.3;
  }
  if (!d.camInit) { camera.position.copy(want); d.camInit = true; }
  camera.position.lerp(want, Math.min(1, dt * 6));
  camera.lookAt(x + fx * 2 * back, g.position.y + 1.1, z + fz * 2 * back);
  return { running: false, moving: false, indoor: false, driving: true };
}

// ---------- street-light pool & indoor lights ----------
const lampPool = Array.from({ length: isMobile ? 4 : 8 }, () => { const l = new THREE.PointLight(0xffc98a, 0, 15, 2.0); scene.add(l); return l; });
function updateLights(indoor) {
  if (nightF > 0.02) {
    const near = (outside() ? real.lampSpots : world.lampSpots).map((p) => [p, (p.x - player.x) ** 2 + (p.z - player.z) ** 2]).sort((a, b) => a[1] - b[1]);
    lampPool.forEach((l, i) => { if (near[i]) { l.position.copy(near[i][0]); l.intensity = 300 * nightF; } });
  } else lampPool.forEach((l) => (l.intensity = 0));
  const homeIn = inside(world.homeBounds);
  const want = world.lightsOff ? 0 : homeIn ? (dayF > 0.6 ? 1.2 : 6) : nightF > 0.5 ? 3 : 0;
  world.indoorLights.forEach((l) => { const w = l.userData.fill ? want * 0.12 : want; l.intensity += (w - l.intensity) * 0.08; });
  world.gasLight.intensity = 150 * nightF; world.gasPanel.emissiveIntensity = 1.4 + nightF * 3;
  world.ceilLampMat.emissiveIntensity = world.indoorLights[0].intensity * 0.12;
  if (world.planeLampMat) world.planeLampMat.emissiveIntensity = world.lightsOff ? 0 : world.indoorLights[0].intensity * 0.25;
  if (world.globeLampMat) world.globeLampMat.emissiveIntensity = world.lightsOff ? 0 : world.indoorLights[0].intensity * 0.3;
  world.bedLampMat.emissiveIntensity = nightF * (homeIn ? 1.5 : 0.8);
  // monitors stay dark (no screen content); the photographed shutter glows with daylight
  if (world.shutterMat) world.shutterMat.emissiveIntensity = 0.04 + 0.4 * dayF
  if (world.shutterMat2) world.shutterMat2.emissiveIntensity = 0.04 + 0.4 * dayF
  for (const pm of world.photoMats || []) pm.emissiveIntensity = (world.lightsOff ? 0.04 : 0.12) + 0.25 * dayF
}

// ---------- the real street (Google 3D Tiles) <-> the flat ----------
const placeKey = () => `${(+place.lat).toFixed(5)},${(+place.lon).toFixed(5)}`;
// merge the static furniture/buildings into a few big meshes once the models have loaded (and again after every area change)
let batchTimer = 0;
function scheduleBatch(ms) {
  clearTimeout(batchTimer);
  batchTimer = setTimeout(() => world?.batchStatic((physics?.props || []).map((p) => p.obj)).then((r) => { window.__rl && (window.__rl.batchInfo = r); }), ms);
}
function setArea(a) {
  if (started) scheduleBatch(3000);
  area = a; const out = a === 'out';
  for (const o of procObjs) o.visible = !out;
  real.root.visible = out; real.markerGroup.visible = out; real.paused = !out;
  world.npcOff = out;
  const tiles = out && real.kind !== 'osm';        // Google tiles are unlit photos; the OSM neighbourhood is lit like the rest
  scene.fog.density = !out ? 0.0034 : tiles ? 0.0011 : 0.0024; // real streets: see further (OSM data ends ~330 m out)
  if (gtao) gtao.enabled = !tiles;                  // the tiles' lighting already has its occlusion baked in
  if (bloom) bloom.threshold = tiles ? 4 : 1;       // inverse-tone-mapped white walls must not glow
  if (out) { real.refreshNear(player.x, player.z); real.buildBVHs(Infinity); }
}
function goInside() {
  if (life.busy || area !== 'out') return;
  if (physics?.held) physics.drop();
  ui.fade(() => { setArea('in'); player.x = HOME.x - 8.6; player.z = HOME.z + 4.7; player.y = G; player.vx = player.vz = 0; player.yaw = -Math.PI / 2; player.pitch = -0.05; }, 'הביתה', 'door'); // just inside the front door (west wall)
}
function goOutside() {
  if (leaving) return; leaving = true;
  if (physics?.held) physics.drop();
  ui.fade(() => {
    const d = real.spots.home, sp = real.spawn;
    let ox = sp.x - d.x, oz = sp.z - d.z; const l = Math.hypot(ox, oz) || 1; ox /= l; oz /= l; // step out towards the street
    player.x = d.x + ox * 1.4; player.z = d.z + oz * 1.4; player.vx = player.vz = 0;
    player.yaw = Math.atan2(-ox, -oz); player.pitch = -0.05;
    setArea('out');
    const y = real.groundNear(player.x, player.z, sp.y); player.y = y === null ? sp.y : y;
    leaving = false;
  }, '', 'door');
}
function enterRealWorld() {
  const sp = real.spawn, H = (real.place.heading || 0) * Math.PI / 180; // OSM may have turned it to run along the street
  const fx = Math.sin(H), fz = -Math.cos(H), rx = Math.cos(H), rz = Math.sin(H); // along / across the street
  player.x = sp.x; player.z = sp.z; player.y = sp.y; player.yaw = real.yaw; player.pitch = -0.05;
  const I = world.interact;
  real.addMarker('home', '🏠 הבית', '#2b6cb0', { label: () => 'להיכנס הביתה', run: () => goInside() }, I);
  real.addMarker('shop', '🛒 מכולת', '#2f855a', { label: () => 'לקנות במכולת', run: () => life.openShop() }, I);
  real.addMarker('fuel', '⛽ תחנת דלק', '#c05621', { label: () => 'תחנת דלק', run: () => ui.menu('תחנת דלק', [
    { label: life.fuelLabel(), run: () => { $('menu').classList.remove('on'); const f = real.spots.fuel; world.refuelAt(f.x, f.z); } },
    { label: 'לקנות במרכול של התחנה', run: () => life.kiosk() },
  ]) }, I);
  // your car: where you left it on this street, else a clear spot by the kerb
  const my = world.myCar, ry0 = Math.PI / 2 - H, cr = life.s.carReal;
  const clear = (x, z, ry) => { const y = real.groundAt(x, z, sp.y + 1.5); if (y === null || Math.abs(y - sp.y) > 1.2) return null; const [a, b] = realCarHit(x, z, ry, y); return Math.hypot(a, b) < 0.05 ? y : null; };
  let car = null;
  if (cr && cr.pid === placeKey() && isFinite(cr.x)) car = { x: cr.x, z: cr.z, ry: cr.ry, y: real.groundAt(cr.x, cr.z, sp.y + 1.5) ?? sp.y };
  for (const side of [3.2, -3.2, 4.5, -4.5, 2.2, -2.2, 6, -6]) for (const along of [-6, 6, -12, 12, 0]) {
    if (car) break;
    const x = sp.x + rx * side + fx * along, z = sp.z + rz * side + fz * along, y = clear(x, z, ry0);
    if (y !== null) car = { x, z, ry: ry0, y };
  }
  car ||= { x: sp.x + rx * 3.2 - fx * 6, z: sp.z + rz * 3.2 - fz * 6, ry: ry0, y: sp.y };
  my.g.position.set(car.x, car.y, car.z); my.g.rotation.y = car.ry;
  // a football on the real pavement (lands on the real ground through the tile trimeshes)
  if (physics) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), new THREE.MeshStandardMaterial({ map: world.ballTex(), roughness: 0.45 }));
    ball.castShadow = true;
    const bx = sp.x + fx * 2.5 - rx * 0.6, bz = sp.z + fz * 2.5 - rz * 0.6, by = real.groundAt(bx, bz, sp.y + 1.5) ?? sp.y;
    ball.position.set(bx, by + 0.5, bz); scene.add(ball);
    physics.addProp({ obj: ball, name: 'כדורגל', mass: 0.43, shape: 'ball', mat: 'ball', use: { label: 'לבעוט', run: (p) => kick(p) } });
  }
  $('gattr').classList.add('on'); $('gattr').classList.toggle('nologo', real.kind !== 'google');
  $('startsub').textContent = `${place.name || 'הרחוב האמיתי'} · העולם האמיתי, 1:1. עבודה, קניות, שינה, חשבונות.`;
  setArea('out');
}

// ---------- main loop ----------
let last = 0, t = 0, exposure = 1;
const dummy = new THREE.Vector3();
// ---------- adaptive quality: when the GPU can't keep up, drop the costly effects, then the resolution ----------
const LEVELS = [
  { ratio: Q.ratio, ao: true, bloom: true, shadow: 1 },
  { ratio: Q.ratio, ao: false, bloom: true, shadow: 1 },
  { ratio: Math.min(Q.ratio, 1), ao: false, bloom: true, shadow: 2 },
  { ratio: 0.8, ao: false, bloom: false, shadow: 2 },
  { ratio: 0.65, ao: false, bloom: false, shadow: 3 },
  { ratio: 0.5, ao: false, bloom: false, shadow: 4 },
];
const perf = { acc: 0, n: 0, level: 0, cool: 4, frame: 0, fps: 0 };
function applyLevel(l) {
  const L = LEVELS[l]; perf.level = l;
  if (gtao) gtao.enabled = L.ao;
  if (bloom) bloom.enabled = L.bloom;
  renderer.setPixelRatio(L.ratio); composer.setPixelRatio(L.ratio); composer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.autoUpdate = L.shadow === 1;
}
function adapt(raw) {
  if (document.hidden || raw > 0.5) return; // a hidden tab or a hitch says nothing about the GPU
  perf.acc += raw; perf.n++; perf.cool -= raw;
  if (perf.acc < 2) return;
  perf.fps = perf.n / perf.acc; perf.acc = 0; perf.n = 0;
  if (perf.cool > 0) return;
  if (perf.fps < 45 && perf.level < LEVELS.length - 1) { applyLevel(perf.level + 1); perf.cool = 3; }
  else if (perf.fps > 58 && perf.level > 0) { applyLevel(perf.level - 1); perf.cool = 12; }
}
function loop(now) {
  requestAnimationFrame(loop);
  adapt((now - last) / 1000);
  if (!renderer.shadowMap.autoUpdate && ++perf.frame % LEVELS[perf.level].shadow === 0) renderer.shadowMap.needsUpdate = true;
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  const ctx = started ? (drive ? driveStep(dt) : move(dt)) : outside() ? (() => { // title screen on the real street
    const sp = real.spawn; camera.position.set(sp.x + Math.sin(t * 0.05) * 1.2, sp.y + 1.66, sp.z + Math.cos(t * 0.05) * 1.2);
    camera.rotation.set(-0.02, real.yaw + Math.sin(t * 0.06) * 0.3, 0, 'YXZ'); return { indoor: false };
  })() : (() => { // idle orbit on the title screen
    camera.position.set(HOME.x - 4 + Math.sin(t * 0.05) * 2, G + 1.66, HOME.z + 26); camera.lookAt(HOME.x - 4, G + 4, HOME.z); return { indoor: false };
  })();
  world.indoor = !!ctx.indoor;
  if (started) life.tick(dt, ctx);
  if (started && physics) physics.step(dt, player, camera);
  updateSky(false);
  world.update(dt, t, player, camera);
  if (outside()) {
    real.update(dt, player, camera, nightF);
    real.setTint(tileTint, renderer.toneMappingExposure);
    if ($('gattr-t').textContent !== real.attrText) $('gattr-t').textContent = real.attrText;
  }
  updateLights(ctx.indoor);
  // shadow camera follows the player, snapped to texels to stop shimmering
  const snap = (2 * SR) / Q.shadow;
  dummy.set(Math.round(player.x / snap) * snap, 0, Math.round(player.z / snap) * snap);
  sun.target.position.copy(dummy);
  sun.position.copy(dummy).addScaledVector(sunDir, 150);
  moon.target.position.copy(dummy); moon.position.copy(dummy).addScaledVector(moonDir, 100);
  clouds.rotation.y += dt * 0.0012;
  // the sky dome, clouds and stars travel with the camera (the real street is 3 km from the procedural origin)
  sky.position.copy(camera.position); clouds.position.set(camera.position.x, 0, camera.position.z); stars.position.copy(camera.position);
  moonDisc.position.copy(moonDir).multiplyScalar(2400).add(camera.position);
  // simple eye adaptation: brighter indoors and at night
  const target = (ctx.indoor ? 1.35 : 1.0) * (1 + nightF * 0.2);
  exposure += (target - exposure) * Math.min(1, dt * 1.2);
  renderer.toneMappingExposure = exposure;
  grade.uniforms.uTime.value = t;
  if (started) { findFocus(); sound.update(dt, { indoor: ctx.indoor, night: nightF, cars: outside() ? (drive ? [world.myCar] : []) : drive ? [...world.cars, world.myCar] : world.cars, player, tv: world.tvOn }); }
  $('clock').textContent = `${life.clock()} · ${life.dayName()}`;
  $('money').textContent = `₪${Math.round(life.s.money).toLocaleString('he-IL')}`;
  if (phoneOpen && Math.floor(t * 2) !== Math.floor((t - dt) * 2) && !$('phone').contains(document.activeElement?.tagName === 'INPUT' ? document.activeElement : null)) renderPhone();
  composer.render(dt);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer?.setSize(innerWidth, innerHeight);
  grade?.uniforms.uRes.value.set(innerWidth, innerHeight);
  real?.resize();
});

// debug hooks for automated screenshots
window.__rl = { get powers() { return powers; }, player, get seat() { return seat; }, stand: () => stand(), get physics() { return physics; }, get drive() { return drive; }, enterCar: () => enterCar(), exitCar: () => exitCar(), keys, driveStep: (dt) => drive && driveStep(dt), get life() { return life; }, get composer() { return composer; }, get world() { return world; }, camera, setHour: (h) => { life.s.min = h * 60; updateSky(true); }, start: () => $('startbtn').onclick(),
  get real() { return real; }, get area() { return area; }, get realFail() { return realFail; }, setArea: (a) => setArea(a), goInside: () => goInside(), goOutside: () => goOutside(), move: (dt) => move(dt), collide: () => collide(), groundY: (x, z, y) => groundY(x, z, y), perf };

init().catch((e) => { $('loadtext').textContent = 'שגיאה: ' + e.message; console.error(e); });
