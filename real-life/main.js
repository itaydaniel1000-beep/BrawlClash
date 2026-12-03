import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { makeTextures, rnd } from './textures.js';
import { World, HOME, G } from './world.js';
import { Life } from './life.js';
import { Sound } from './sound.js';
import { GOOGLE_MAPS_KEY, CESIUM_ION_TOKEN, CITY } from './config.js';

const $ = (id) => document.getElementById(id);
const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
const params = new URLSearchParams(location.search);
let qualityName = params.get('q') || (() => { try { return localStorage.getItem('real-life-q'); } catch { return null; } })() || (isMobile ? 'low' : 'high');
const QUALITY = {
  low: { texSize: 512, grass: 9000, shadow: 2048, ao: false, ratio: 1, cars: 8, people: 14, msaa: 0 },
  high: { texSize: 512, grass: 32000, shadow: 4096, ao: true, ratio: Math.min(devicePixelRatio, 1.5), cars: 16, people: 40, msaa: 4 },
};
const Q = QUALITY[qualityName] || QUALITY.high;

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
  teleportHome() { inCity = false; player.x = HOME.x - 2.7; player.z = HOME.z - 3.5; player.y = G; },
};

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Q.ratio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
$('view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.08, 4000);
scene.fog = new THREE.FogExp2(0xc9d3dc, 0.0034);

// sky
const sky = new Sky(); sky.scale.setScalar(3000); scene.add(sky);
const skyU = sky.material.uniforms;
skyU.skyGain = { value: 0.42 };
sky.material.fragmentShader = 'uniform float skyGain;\n' + sky.material.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );', 'gl_FragColor = vec4( retColor * skyGain, 1.0 );');
skyU.turbidity.value = 4.5; skyU.rayleigh.value = 1.4; skyU.mieCoefficient.value = 0.004; skyU.mieDirectionalG.value = 0.82;
const envScene = new THREE.Scene(); const envSky = new Sky(); envSky.scale.setScalar(50); envSky.material = sky.material; envScene.add(envSky);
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
let world, life, clouds, composer, gtao, bloom, grade;
// ---------- real city (Google Photorealistic 3D Tiles) ----------
let city = null, inCity = false, cityBusy = false;
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { return null; } return null; };
const cityKey = () => params.get('gkey') || ls('real-life-gkey') || GOOGLE_MAPS_KEY || CESIUM_ION_TOKEN;
const cityOn = () => ls('real-life-city') !== 'off';
async function goCity() {
  if (!city || cityBusy) return; cityBusy = true;
  const f = $('fade'); $('fadetext').textContent = `יוצאים לרחוב ב${CITY.name}…`; f.classList.add('on'); sound.play('door');
  try {
    if (!city.ready) {
      inCity = true; player.x = city.root.position.x; player.z = city.root.position.z; player.y = 120; // look down from here while streaming
      const pitch = player.pitch; player.pitch = -1.45; city.pitchBefore = pitch;
      camera.position.set(player.x, 60, player.z);
      const spot = await city.settle((st) => { $('fadetext').textContent = `טוען את ${CITY.name} בתלת-ממד… (${st.downloading + st.parsing})`; });
      city.spawn = spot; player.pitch = pitch;
    }
    inCity = true; player.x = city.spawn.x; player.z = city.spawn.z; player.vx = player.vz = 0;
    player.y = city.heightAt(player.x, player.z, 200) ?? 0;
    ui.toast(`ברוך הבא ל${CITY.name}. הביתה חוזרים דרך הטלפון (Tab).`);
  } catch (e) {
    inCity = false; if (city.pitchBefore !== undefined) player.pitch = city.pitchBefore; ui.teleportHome(); ui.toast('העיר האמיתית לא נטענה: ' + e.message); console.error(e);
  }
  setTimeout(() => f.classList.remove('on'), 300); cityBusy = false;
}

const player = { x: HOME.x - 5, z: HOME.z + 3, y: G, yaw: Math.PI * 0.62, pitch: -0.05, vx: 0, vz: 0, bob: 0, stepD: 0, crouch: 0, vy: 0, jumpY: 0 };

async function init() {
  setLoad(5, 'מייצר טקסטורות (אבן, אספלט, אריחים)…'); await frame();
  const T = makeTextures(Q);
  setLoad(35, 'בונה את השכונה…'); await frame();
  world = new World(scene, T, Q);
  life = new Life(ui);
  world.life = life;
  world.onSound = (n) => sound.play(n);
  if (cityKey() && cityOn()) {
    const { RealCity } = await import('./google3d.js');
    city = new RealCity(scene, camera, renderer, cityKey(), CITY);
  }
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
    gtao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.6, thickness: 2.5, scale: 1.0, samples: 12 });
    composer.addPass(gtao);
    // the AO pass renders with an override material that ignores our wind/grass shaders and alpha:
    // hide those objects while it builds its depth/normal buffers
    const gr = gtao.render.bind(gtao);
    gtao.render = (...a) => { world.noAO.forEach((o) => (o.visible = false)); gr(...a); world.noAO.forEach((o) => (o.visible = true)); };
  }
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.12, 0.35, 0.95);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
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
const sunDir = new THREE.Vector3();
const skyAnchor = new THREE.Vector3();
let lastEnvUpdate = -999, nightF = 0, dayF = 1, goldenF = 0;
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
  const golden = THREE.MathUtils.smoothstep(elev, -2, 6) * (1 - THREE.MathUtils.smoothstep(elev, 6, 22)); goldenF = golden;
  skyU.turbidity.value = 4.5 + golden * 5.5; skyU.rayleigh.value = 1.4 + golden * 1.2;
  // sun light
  sun.intensity = 3.4 * THREE.MathUtils.smoothstep(elev, -2, 4);
  sun.color.setRGB(1, 0.95 - golden * 0.45, 0.88 - golden * 0.7);
  sun.visible = elev > -1;
  // moon opposite-ish
  const md = new THREE.Vector3(-sunDir.x * 0.8 + 0.2, Math.max(0.25, -sunDir.y), -sunDir.z * 0.8).normalize();
  moon.intensity = 0.18 * nightF;
  moon.position.copy(md).multiplyScalar(100);
  moonDisc.position.copy(md).multiplyScalar(2400).add(skyAnchor);
  moonDisc.material.opacity = nightF;
  ambientNight.intensity = 0.35 * nightF;
  starMat.opacity = nightF * 0.03;
  if (grade) grade.uniforms.uWarm.value = golden * 0.85;
  // fog / haze colour follows the horizon
  const fogDay = new THREE.Color(0xbfcbd6), fogGold = new THREE.Color(0xd9a77c), fogNight = new THREE.Color(0x1d1813);
  const fc = fogDay.clone().lerp(fogGold, golden * 0.7).lerp(fogNight, nightF);
  scene.fog.color.copy(fc);
  // clouds lit by the sun
  if (clouds) {
    const cc = new THREE.Color(1.15, 1.15, 1.18).lerp(new THREE.Color(1.45, 0.72, 0.5), Math.min(1, golden * 1.4)).lerp(new THREE.Color(0.05, 0.06, 0.09), nightF);
    clouds.material.color.copy(cc);
  }
  // street lights + windows at night
  for (const n of world.nightMats) n.mat.emissiveIntensity = (n.day || 0) + (n.base - (n.day || 0)) * nightF;
  if (force || Math.abs(hour - lastEnvUpdate) > 0.12) {
    lastEnvUpdate = hour;
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0, 0.1, 100);
    scene.environment = envRT.texture;
  }
}

// ---------- input ----------
const keys = {};
let locked = false, started = false, phoneOpen = false;
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!started) return;
  if (e.code === 'KeyE') tryInteract();
  if (e.code === 'Tab' || e.code === 'KeyP') { e.preventDefault(); togglePhone(); }
  if (e.code === 'Escape' && $('menu').classList.contains('on')) $('menu').classList.remove('on');
  if (e.code === 'Space' && player.jumpY <= 0.001) player.vy = 3.4;
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
const canvas = renderer.domElement;
function exitLook() { if (document.pointerLockElement) document.exitPointerLock(); }
$('startbtn').onclick = () => {
  started = true; $('start').classList.remove('on'); sound.init();
  if (!isMobile) canvas.requestPointerLock();
  else $('touch').classList.add('on');
};
canvas.addEventListener('click', () => { if (started && !isMobile && !phoneOpen && !$('menu').classList.contains('on')) canvas.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; $('hint').style.display = locked || isMobile || !started ? 'none' : 'block'; });
let sens = 0.0022;
addEventListener('mousemove', (e) => {
  if (!locked) return;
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
$('t-use').onclick = () => tryInteract();
$('t-phone').onclick = () => togglePhone();
$('t-run').onclick = () => { touchRun = !touchRun; $('t-run').classList.toggle('active', touchRun); };
$('phonebtn').onclick = () => togglePhone();

// ---------- phone ----------
function togglePhone() {
  phoneOpen = !phoneOpen;
  $('phone').classList.toggle('on', phoneOpen);
  if (phoneOpen) { exitLook(); renderPhone(); sound.play('tap'); }
}
function bar(label, v) {
  const c = v < 20 ? '#e5484d' : v < 45 ? '#f5a524' : '#46a758';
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
    <div class="card">${bar('רעב', s.hunger)}${bar('צמא', s.thirst)}${bar('אנרגיה', s.energy)}${bar('שירותים', s.bladder)}${bar('היגיינה', s.hygiene)}${bar('הנאה', s.fun)}${bar('בריאות', s.health)}</div>
    <div class="card msgs"><div class="lbl">הודעות</div>${s.msgs.slice(0, 6).map((m) => `<div class="m"><b>${esc(m.from)}</b> <small>${esc(m.t)}</small><br>${esc(m.text)}</div>`).join('')}</div>
    ${city ? `<div class="card"><div class="lbl">${CITY.name} האמיתית</div>${inCity ? '<button id="gohome" class="pbtn">🏠 לחזור הביתה</button>' : '<div class="sub">יוצאים מדלת הדירה כדי להגיע לרחוב</div>'}<button id="deliv" class="pbtn">🛒 משלוח מהמכולת</button></div>` : ''}
    <div class="card set"><div class="lbl">הגדרות</div>
      <label>מפתח עיר אמיתית (Cesium ion / Google) <input id="gk" type="password" placeholder="eyJ… / AIza…" value="${ls('real-life-gkey') ? '••••' : ''}" style="width:110px"></label>
      ${cityKey() ? `<label><input type="checkbox" id="cy" ${cityOn() ? 'checked' : ''}> ${CITY.name} האמיתית (Google 3D)</label>` : ''}
      <label><input type="checkbox" id="rt" ${s.realtime ? 'checked' : ''}> זמן אמיתי 1:1 (השעון של המכשיר)</label>
      <label>איכות גרפיקה <select id="ql"><option value="high" ${qualityName === 'high' ? 'selected' : ''}>גבוהה</option><option value="low" ${qualityName === 'low' ? 'selected' : ''}>נמוכה (טלפון)</option></select></label>
      <button id="rs">להתחיל חיים מחדש</button></div>
    <div class="help">WASD / חצים – הליכה · Shift – ריצה · E – פעולה · Tab – טלפון</div>`;
  $('rt').onchange = (e) => { s.realtime = e.target.checked; life.save(); };
  $('gk').onchange = (e) => { const v = e.target.value.trim(); if (v === '••••') return; ls('real-life-gkey', v || null); location.reload(); };
  if ($('cy')) $('cy').onchange = (e) => { ls('real-life-city', e.target.checked ? 'on' : 'off'); location.reload(); };
  if ($('gohome')) $('gohome').onclick = () => { togglePhone(); ui.fade(() => ui.teleportHome(), 'הביתה…', 'door'); };
  if ($('deliv')) $('deliv').onclick = () => { togglePhone(); life.openShop(); };
  $('ql').onchange = (e) => { try { localStorage.setItem('real-life-q', e.target.value); } catch { /* */ } location.reload(); };
  $('rs').onclick = () => { if (confirm('למחוק את כל ההתקדמות?')) { life.reset(); location.reload(); } };
}

// ---------- interaction ----------
const ray = new THREE.Raycaster(); ray.far = 2.4;
let focus = null;
function findFocus() {
  ray.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hits = ray.intersectObjects(world.interact, false);
  focus = hits.length ? hits[0].object.userData.action : null;
  const p = $('prompt');
  if (focus && !phoneOpen) { p.textContent = `${isMobile ? '' : 'E · '}${focus.label()}`; p.classList.add('on'); $('t-use').classList.add('on'); }
  else { p.classList.remove('on'); $('t-use').classList.remove('on'); }
}
function tryInteract() { if (focus && !life.busy) focus.run(); }

// ---------- movement & collisions ----------
const RAD = 0.28;
function collide() {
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
  for (const car of world.cars) { // cars are solid too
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
function inside(b) { return b && player.x > b.x0 && player.x < b.x1 && player.z > b.z0 && player.z < b.z1; }

function move(dt) {
  let f = 0, s = 0;
  if (!phoneOpen && !$('menu').classList.contains('on') && !life.busy) {
    if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD || keys.ArrowRight) s += 1; if (keys.KeyA || keys.ArrowLeft) s -= 1;
    f -= stick.dy; s += stick.dx;
  }
  const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
  const running = (keys.ShiftLeft || keys.ShiftRight || touchRun) && f > 0.3 && life.s.energy > 5;
  const crouch = keys.KeyC || keys.ControlLeft;
  const speed = running ? 4.2 : crouch ? 0.8 : 1.45;
  const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
  const tx = (-sin * f + cos * s) * speed, tz = (-cos * f - sin * s) * speed;
  const acc = 1 - Math.exp(-dt * 9);
  player.vx += (tx - player.vx) * acc; player.vz += (tz - player.vz) * acc;
  let gy;
  if (inCity && !city.ready) gy = player.y; // still streaming: hover above the city
  else if (inCity) { // walk on the real surface; real walls stop you
    const ox = player.x, oz = player.z, nx = ox + player.vx * dt, nz = oz + player.vz * dt;
    const ok = (x, z) => { if (city.blocked(ox, oz, x, z, player.y)) return false; const h = city.heightAt(x, z, player.y + 1.2); return h === null || h < player.y + 0.6; };
    if (ok(nx, nz)) { player.x = nx; player.z = nz; } else if (ok(nx, oz)) player.x = nx; else if (ok(ox, nz)) player.z = nz; else { player.vx *= 0.3; player.vz *= 0.3; }
    const h = city.heightAt(player.x, player.z, player.y + 1.2);
    gy = h ?? player.y;
  } else {
    player.x += player.vx * dt; player.z += player.vz * dt;
    collide();
    // walking out of the flat's front door leads to the real city
    if (city && !cityBusy && player.z > HOME.z + 6.5 && Math.abs(player.x - (HOME.x - 2.7)) < 1.6) goCity();
  }
  const sp = Math.hypot(player.vx, player.vz);
  // ground + kerb step smoothing
  if (gy === undefined) gy = world.groundAt(player.x, player.z);
  player.y += (gy - player.y) * Math.min(1, dt * 14);
  player.vy -= 9.8 * dt; player.jumpY = Math.max(0, player.jumpY + player.vy * dt); if (player.jumpY === 0) player.vy = Math.max(player.vy, 0);
  player.crouch += ((crouch ? 1 : 0) - player.crouch) * Math.min(1, dt * 8);
  // head bob + footsteps
  player.bob += sp * dt * (running ? 1.9 : 2.1);
  player.stepD += sp * dt;
  const stride = running ? 1.25 : 0.72;
  const indoor = inside(world.homeBounds) || inside(world.shopBounds);
  if (player.stepD > stride && player.jumpY === 0) { player.stepD = 0; sound.step(indoor ? 'tile' : inCity ? 'stone' : world.inBlock(player.x, player.z) ? 'stone' : 'asphalt', running); }
  const bobA = Math.min(1, sp / 1.4) * (running ? 0.045 : 0.028);
  const eye = 1.66 - player.crouch * 0.6;
  camera.position.set(player.x + Math.cos(player.bob) * bobA * 0.5 * Math.cos(player.yaw), player.y + eye + Math.abs(Math.sin(player.bob)) * bobA - bobA * 0.5 + player.jumpY, player.z - Math.cos(player.bob) * bobA * 0.5 * Math.sin(player.yaw));
  camera.rotation.set(player.pitch, player.yaw, Math.sin(player.bob) * bobA * 0.12, 'YXZ');
  return { running: running && sp > 2, moving: sp > 0.3, indoor };
}

// ---------- street-light pool & indoor lights ----------
const lampPool = Array.from({ length: isMobile ? 4 : 8 }, () => { const l = new THREE.PointLight(0xffc98a, 0, 26, 1.7); scene.add(l); return l; });
function updateLights(indoor) {
  if (nightF > 0.02) {
    const near = world.lampSpots.map((p) => [p, (p.x - player.x) ** 2 + (p.z - player.z) ** 2]).sort((a, b) => a[1] - b[1]);
    lampPool.forEach((l, i) => { if (near[i]) { l.position.copy(near[i][0]); l.intensity = 520 * nightF; } });
  } else lampPool.forEach((l) => (l.intensity = 0));
  const homeIn = inside(world.homeBounds);
  const want = homeIn ? (dayF > 0.6 ? 1.2 : 6) : nightF > 0.5 ? 3 : 0;
  world.indoorLights.forEach((l) => { const w = l.userData.fill ? want * 0.12 : want; l.intensity += (w - l.intensity) * 0.08; });
  world.ceilLampMat.emissiveIntensity = world.indoorLights[0].intensity * 0.12;
  world.bedLampMat.emissiveIntensity = nightF * (homeIn ? 1.5 : 0.8);
  world.pcMat.emissive.setHex(homeIn ? 0x2d4a6a : 0x000000); world.pcMat.emissiveIntensity = homeIn ? 1.2 : 0;
}

// ---------- main loop ----------
let last = 0, t = 0, exposure = 1;
const dummy = new THREE.Vector3();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  const ctx = started ? move(dt) : (() => { // idle orbit on the title screen
    camera.position.set(HOME.x - 4 + Math.sin(t * 0.05) * 2, G + 1.66, HOME.z + 26); camera.lookAt(HOME.x - 4, G + 4, HOME.z); return { indoor: false };
  })();
  if (started) life.tick(dt, ctx);
  updateSky(false);
  world.update(dt, t, player, camera);
  if (city && inCity) { city.update(camera, dayF, goldenF, nightF); if (Math.floor(t) !== Math.floor(t - dt)) $('credit').textContent = 'Google · ' + city.attributions(); }
  $('credit').style.display = city && inCity ? 'block' : 'none';
  updateLights(ctx.indoor);
  // shadow camera follows the player, snapped to texels to stop shimmering
  const snap = (2 * SR) / Q.shadow;
  dummy.set(Math.round(player.x / snap) * snap, 0, Math.round(player.z / snap) * snap);
  sun.target.position.copy(dummy);
  sun.position.copy(dummy).addScaledVector(sunDir, 150);
  moon.target.position.copy(dummy);
  clouds.rotation.y += dt * 0.0012;
  // sky, clouds, stars and moon are centred on the camera (the real city is 6 km from the flat)
  sky.position.set(camera.position.x, 0, camera.position.z);
  clouds.position.x = stars.position.x = camera.position.x; clouds.position.z = stars.position.z = camera.position.z;
  moonDisc.position.x += camera.position.x - skyAnchor.x; moonDisc.position.z += camera.position.z - skyAnchor.z;
  skyAnchor.set(camera.position.x, 0, camera.position.z);
  // simple eye adaptation: brighter indoors and at night
  const target = (ctx.indoor ? 1.35 : 1.0) * (1 + nightF * 0.45);
  exposure += (target - exposure) * Math.min(1, dt * 1.2);
  renderer.toneMappingExposure = exposure;
  grade.uniforms.uTime.value = t;
  if (started) { findFocus(); sound.update(dt, { indoor: ctx.indoor, night: nightF, cars: inCity ? [] : world.cars, player, tv: world.tvOn }); }
  $('clock').textContent = `${life.clock()} · ${life.dayName()}`;
  $('money').textContent = `₪${Math.round(life.s.money).toLocaleString('he-IL')}`;
  if (phoneOpen && Math.floor(t * 2) !== Math.floor((t - dt) * 2)) renderPhone();
  composer.render(dt);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer?.setSize(innerWidth, innerHeight);
  grade?.uniforms.uRes.value.set(innerWidth, innerHeight);
});

// debug hooks for automated screenshots
window.__rl = { get city() { return city; }, goCity: () => goCity(), player, get life() { return life; }, get world() { return world; }, camera, setHour: (h) => { life.s.min = h * 60; updateSky(true); }, start: () => $('startbtn').onclick() };

init().catch((e) => { $('loadtext').textContent = 'שגיאה: ' + e.message; console.error(e); });
