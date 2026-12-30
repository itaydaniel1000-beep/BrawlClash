'use strict';
{
const $ = id => document.getElementById(id);
const stage = $('stage'), g = stage.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- goods ---------- */
const CORDS = [
  { id: 'white', name: 'לבן', price: 0, cols: ['#f6ead6'] },
  { id: 'black', name: 'שחור', price: 0, cols: ['#4a4a52'] },
  { id: 'red', name: 'אדום', price: 0, cols: ['#e5383b'] },
  { id: 'blue', name: 'כחול חשמלי', price: 60, cols: ['#2f7bff'] },
  { id: 'lime', name: 'ירוק ליים', price: 90, cols: ['#a4e02a'] },
  { id: 'devil', name: 'שחור־אדום', price: 140, cols: ['#43434b', '#e5383b'] },
  { id: 'candy', name: 'תכלת־ורוד', price: 190, cols: ['#6fd3ff', '#ff86bd'] },
  { id: 'glow', name: 'זוהר בחושך', price: 280, cols: ['#c9ffa8'], glow: '#9dff6a' },
  { id: 'rgb', name: 'RGB', price: 450, rgb: true, cols: Array.from({ length: 16 }, (_, i) => `hsl(${i * 22.5} 95% 62%)`), glow: '#ffffff' }
];
const TIPS = [
  { id: 'silver', name: 'כסף', price: 0, c: ['#fff', '#aeb4bd', '#5e646e'] },
  { id: 'dark', name: 'שחור', price: 0, c: ['#9a9aa8', '#3a3a44', '#131318'] },
  { id: 'gold', name: 'זהב', price: 80, c: ['#fff4b8', '#eab22e', '#8a5a0a'] },
  { id: 'pink', name: 'ורוד מטאלי', price: 130, c: ['#ffe3f1', '#ff6fae', '#93265c'] },
  { id: 'laser', name: 'לייזר', price: 240, c: ['#fff', '#4dfff0', '#0a9c96'], glow: '#4dfff0' }
];
const cordOf = id => CORDS.find(c => c.id === id) || CORDS[0];
/* now and then a finished snail turns out rare; it keeps its cord id but looks like this */
const RARES = [
  { id: 'glass', name: 'שקוף', p: .05, worth: 50, cols: ['rgba(196,236,255,.42)', 'rgba(150,215,255,.42)'] },
  { id: 'gold', name: 'זהוב', p: .04, worth: 70, cols: ['#ffcf3a', '#ffe88a', '#e8a31c'], glow: '#ffb700' },
  { id: 'lava', name: 'לבה', p: .03, worth: 90, cols: ['#ff5a1f', '#4a1a14', '#ffb02e'], glow: '#ff4a10' },
  { id: 'galaxy', name: 'גלקסיה', p: .015, worth: 160, cols: ['#3b2a9c', '#7a45ff', '#241b66', '#d25cff'], glow: '#8a5cff' }
];
const lookOf = d => RARES.find(v => v.id === d.r) || cordOf(d.c);
/* knot kinds: one letter per knot, saved next to the sizes */
const KINDS = { n: 'רגיל', d: 'כפול', p: 'ספירלה', r: 'צמה' };
const tipOf = id => TIPS.find(t => t.id === id) || TIPS[0];
const NAMES = ['טורבו', 'ספגטי', 'בוס', 'לאג', 'פינג', 'קומבו', 'ביסלי', 'ג׳ויסטיק', 'פיקסל', 'נודל', 'רספאון', 'סלואו', 'באג', 'קפיץ', 'אולטרה', 'במבה'];
const MAXPETS = 12, MAXLVL = 10, MAXKNOTS = 34;
const TRICKS = [[3, 'קפיצה'], [5, 'סיבוב'], [8, 'זיקוקים']];

/* ---------- save ---------- */
const KEY = 'gaming-snails-v1';
/* the first snail is the one from the photo: cream cord, loose loops in the middle */
let S = {
  coins: 0, done: 0, cream: 0, sound: true, taught: false,
  cords: ['white', 'black', 'red'], tips: ['silver', 'dark'],
  snails: [{ c: 'white', t: 'silver', s: [.95, 1, 1, .95, 1.5, 1.1, 1, 1.05, 1.5, 1, .95, 1.1, 1.05, 1, 1.15, 1, 1.1, 1], n: 'שרוך', q: 2 }]
};
S.album = null; S.place = 'couch'; S.dry = 0;
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && Array.isArray(o.snails)) S = { ...S, ...o }; } catch { /* no storage */ }
if (!S.album || typeof S.album !== 'object') { S.album = {}; S.snails.forEach(d => S.album[d.r || d.c] = 1); }
let lastRaw = null; try { lastRaw = localStorage.getItem(KEY); } catch { /* no storage */ }
S.dev ||= Math.random().toString(36).slice(2, 12);
const save = () => { try { localStorage.setItem(KEY, lastRaw = JSON.stringify(S)); } catch { /* no storage */ } };
/* the game may be open in another tab: take what it saved instead of writing our old copy over it */
function syncStore() {
  let raw = null, o; try { raw = localStorage.getItem(KEY); if (!raw || raw === lastRaw) return; o = JSON.parse(raw); } catch { return; }
  if (!o || !Array.isArray(o.snails)) return;
  const wasNet = mode === 'net'; S = { ...S, ...o }; lastRaw = raw; held = null; if (mode !== 'work' && mode !== 'finish') show('home');
  pets = S.snails.map(d => pet(d)); show(mode); soundLabel(); if (mode === 'home') repaint(); if (wasNet) toast('המשחק ממשיך בלשונית השנייה');
}

/* ---------- sound ---------- */
let ac;
function tone(f, d = .12, type = 'triangle', v = .16, to = f, at = 0) {
  if (!S.sound) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
    a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d + .02);
  } catch { /* no audio */ }
}
const clink = () => { tone(2100, .18, 'sine', .14, 1900); tone(3300, .1, 'sine', .07, 3100); };
const cash = () => [880, 1175, 1568].forEach((f, i) => tone(f, .16, 'square', .05, f, i * .07));
const buzz = n => { try { navigator.vibrate?.(n); } catch { /* none */ } };

/* ---------- cord sprites ---------- */
const SW = 120, SH = 80, sprites = {};
function lobe(col) {
  if (sprites[col]) return sprites[col];
  const c = document.createElement('canvas'); c.width = SW; c.height = SH;
  const x = c.getContext('2d'), body = () => { x.beginPath(); x.roundRect(10, 12, SW - 20, SH - 24, 28); };
  x.strokeStyle = col; x.lineWidth = 1; x.globalAlpha = .55;
  for (let i = 0; i < 90; i++) {            // loose fibres round the edge
    const a = rnd(0, TAU), px = 60 + Math.cos(a) * 46, py = 40 + Math.sin(a) * 25;
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * 7, py + Math.sin(a) * 7, px + Math.cos(a + rnd(-1, 1)) * 11, py + Math.sin(a + rnd(-1, 1)) * 11); x.stroke();
  }
  x.globalAlpha = 1; x.fillStyle = col; body(); x.fill();
  x.save(); body(); x.clip();
  for (let i = -5; i < 24; i++) {           // twisted yarn
    x.lineWidth = 2.2; x.strokeStyle = 'rgba(40,15,0,.17)';
    x.beginPath(); x.moveTo(i * 7, 70); x.bezierCurveTo(i * 7 + 14, 55, i * 7 + 10, 28, i * 7 + 28, 8); x.stroke();
    x.lineWidth = 1.4; x.strokeStyle = 'rgba(255,255,255,.2)';
    x.beginPath(); x.moveTo(i * 7 + 3, 70); x.bezierCurveTo(i * 7 + 17, 55, i * 7 + 13, 28, i * 7 + 31, 8); x.stroke();
  }
  const s = x.createLinearGradient(0, 10, 0, 70);
  s.addColorStop(0, 'rgba(35,12,0,.42)'); s.addColorStop(.3, 'rgba(255,255,255,.2)'); s.addColorStop(.6, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(35,12,0,.55)');
  x.fillStyle = s; x.fillRect(0, 0, SW, SH); x.restore();
  return sprites[col] = c;
}
const halos = {};
function halo(col) {
  if (halos[col]) return halos[col];
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, col); r.addColorStop(1, 'transparent'); x.globalAlpha = .33; x.fillStyle = r; x.fillRect(0, 0, 64, 64);
  return halos[col] = c;
}
const colAt = (cord, i, t) => cord.rgb ? cord.cols[((Math.floor(i * 1.3 - t * 9) % 16) + 16) % 16] : cord.cols[i % cord.cols.length];

function drawTip(x, tip, px, py, a, k) {
  x.save(); x.translate(px, py); x.rotate(a); x.scale(k, k);
  if (tip.glow) x.drawImage(halo(tip.glow), -12, -30, 70, 60);
  const m = x.createLinearGradient(0, -4.5, 0, 4.5);
  m.addColorStop(0, tip.c[1]); m.addColorStop(.3, tip.c[0]); m.addColorStop(.55, tip.c[1]); m.addColorStop(1, tip.c[2]);
  x.fillStyle = m; x.beginPath(); x.roundRect(-4, -4, 40, 8, 3); x.fill();
  x.beginPath(); x.arc(36, 0, 5.2, 0, TAU); x.fill();
  x.fillStyle = tip.c[2]; x.fillRect(4, -4, 1.6, 8);
  x.restore();
}
function sprite(x, img, px, py, a, w, h) { x.save(); x.translate(px, py); x.rotate(a); x.drawImage(img, -w / 2, -h / 2, w, h); x.restore(); }

/* pts run from tail to head; k is the scale; on = which tips are attached */
function drawSnail(x, pts, sizes, cord, tip, k, t = 0, o = {}) {
  const n = pts.length; if (!n) return;
  const ang = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; return n < 2 ? (o.dir ?? -Math.PI / 2) : Math.atan2(b.y - a.y, b.x - a.x); };
  const H = pts[n - 1], ha = o.dir ?? ang(n - 1), wig = o.wig || 0;
  const horn = d => { const a = ha + d * (.42 + wig * .1) + wig * .08; return { a, x: H.x + Math.cos(a) * 19 * k, y: H.y + Math.sin(a) * 19 * k, tx: H.x + Math.cos(a) * 34 * k, ty: H.y + Math.sin(a) * 34 * k }; };
  const horns = o.noHead ? [] : [horn(-1), horn(1)];
  if (!o.noShadow) {
    x.save(); x.translate(5 * k, 8 * k); x.globalAlpha = .45; x.strokeStyle = '#0b0502'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 21 * k;
    x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)); x.lineTo(H.x + .1, H.y); x.stroke();
    x.lineWidth = 9 * k; horns.forEach(h => { x.beginPath(); x.moveTo(H.x, H.y); x.lineTo(h.x + Math.cos(h.a) * 46 * k, h.y + Math.sin(h.a) * 46 * k); x.stroke(); });
    x.restore();
  }
  if (cord.glow) { x.save(); x.globalCompositeOperation = 'lighter'; pts.forEach((p, i) => { const r = 44 * k; x.drawImage(halo(cord.rgb ? colAt(cord, i, t) : cord.glow), p.x - r, p.y - r, r * 2, r * 2); }); x.restore(); }
  horns.forEach((h, i) => {
    if (!o.on || o.on[i]) drawTip(x, tip, h.tx, h.ty, h.a, k);
    sprite(x, lobe(colAt(cord, n + i, t)), h.x, h.y, h.a, 40 * k, 21 * k);
  });
  for (let i = 0; i < n; i++) {
    const kind = o.k?.[i] || 'n', p = pts[i], a = ang(i), sd = i % 2 ? 1 : -1, sz = sizes[i] * (1 + (o.bulge ? o.bulge(i) : 0)), w = Math.min(sz, 1.22);
    const nx = -Math.sin(a), ny = Math.cos(a), at = (s, off, along, tw, L, W, c) =>
      sprite(x, lobe(colAt(cord, c, t)), p.x + nx * s * off * k + Math.cos(a) * along * k, p.y + ny * s * off * k + Math.sin(a) * along * k, a + s * tw, L * k, W * k);
    if (kind === 'p') { for (const u of [-7, 0, 7]) at(1, 0, u, 1.32, 37 * w, 13, i + (u ? 1 : 0)); continue; }     // coil
    if (kind === 'r') { at(-1, 10 * w, -3, .45, 30, 15, i); at(1, 10 * w, 1, .45, 30, 15, i + 1); at(1, 0, 4, .12, 29, 15, i + 2); continue; }   // braid
    if (kind === 'd') { at(-sd, 8 * w, -2, .75, 38 * w, 21, i + 1); at(sd, 8 * w, 2, .75, 38 * w, 21, i); at(-sd, 0, 0, .85, 34 * w, 12, i); at(sd, 0, 1, .85, 34 * w, 12, i + 1); continue; }
    if (sz > 1.3) at(sd, 20 * (sz - .5), 0, 1.15, 38, 23, i + 1);      // a loose loop sticks out
    at(-sd, 6.5 * w, -3, .62, 31 * w, 20 * w, i + 1);
    at(sd, 6 * w, 4, .72, 35 * w, 22 * w, i);
  }
  if (cord.worth) for (let i = 0; i < n; i += 2) {     // rare snails twinkle
    const f = Math.sin(t * 3 + i * 2.1); if (f < .3 && t) continue;
    const p = pts[i], z = 7 * k * (t ? f : .8), px = p.x + Math.sin(i * 5) * 9 * k, py = p.y + Math.cos(i * 3) * 9 * k;
    x.fillStyle = '#fff'; x.beginPath(); for (let q = 0; q < 8; q++) { const m = q % 2 ? z * .25 : z, b = q * Math.PI / 4; x.lineTo(px + Math.cos(b) * m, py + Math.sin(b) * m); } x.fill();
  }
}
function fit(c, sizes, cord, tip, wave = 1, kinds) {
  const w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w) return;
  c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.scale(d, d);
  const k = Math.min(1.1, h / 78, (w - 20) / (sizes.length * 16 + 95)), len = (sizes.length - 1) * 16 * k, x0 = (w - len - 70 * k) / 2;
  drawSnail(x, sizes.map((_, i) => ({ x: x0 + i * 16 * k, y: h / 2 + Math.sin(i * .55) * 8 * k * wave })), sizes, cord, tip, k, 0, { dir: 0, k: kinds });
}

let mode = 'home', netPlace = { id: 'couch', t: 0 };
/* ---------- couch ---------- */
let W = 0, H = 0, D = 1, couch;
function resize() {
  const ow = W, oh = H;
  W = innerWidth || W || 390; H = innerHeight || H || 700;     // a page in the background may report 0 D = Math.min(devicePixelRatio || 1, 2);
  stage.width = W * D; stage.height = H * D;
  if (ow) for (const p of [...pets, ...(mine ? [mine] : []), ...[...others.values()].map(o => o.p)]) for (const q of p.pts) { q.x *= W / ow; q.y *= H / oh; }
  repaint();
}
const place = () => mode === 'net' ? netPlace.id : S.place;
function repaint() {
  couch = document.createElement('canvas'); couch.width = W; couch.height = H;
  trail = document.createElement('canvas'); trail.width = W; trail.height = H; keys = [];
  PLACES.find(p => p.id === place()).paint(couch.getContext('2d'), W, H, keys);
}

/* ---------- places ---------- */
let trail, keys = [];
function grain(x, W, H, n, a, b) { for (let i = 0; i < n; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(rnd(0, W), rnd(0, H), rnd(1, 2.4), rnd(1, 2.4)); } }
function paintCouch(x, W, H) {
  const l = x.createRadialGradient(W * .4, H * .5, 20, W * .45, H * .5, Math.max(W, H) * .75);
  l.addColorStop(0, '#7d5c45'); l.addColorStop(.5, '#523a2b'); l.addColorStop(1, '#24170f');
  x.fillStyle = l; x.fillRect(0, 0, W, H);
  x.lineCap = 'round';
  for (let i = 0; i < W * H / 260; i++) {         // leather grain
    x.fillStyle = Math.random() < .5 ? 'rgba(255,220,180,.045)' : 'rgba(0,0,0,.09)';
    x.beginPath(); x.ellipse(rnd(0, W), rnd(0, H), rnd(1, 4), rnd(.6, 2), rnd(0, 3), 0, TAU); x.fill();
  }
  for (let i = 0; i < 46; i++) {                  // creases
    let a = rnd(W * .3, W), b = rnd(H * .4, H), an = rnd(-.5, .7); x.beginPath(); x.moveTo(a, b);
    for (let j = 0; j < 5; j++) { an += rnd(-.45, .45); a += Math.cos(an) * 14; b += Math.sin(an) * 14; x.lineTo(a, b); }
    x.strokeStyle = 'rgba(15,6,0,.2)'; x.lineWidth = rnd(.7, 1.8); x.stroke();
  }
  const seam = dy => { x.beginPath(); x.moveTo(W * .42, -10 + dy); x.bezierCurveTo(W * .7, H * .05 + dy, W * .82, H * .16 + dy, W + 10, H * .27 + dy); };
  x.save(); seam(0); x.lineTo(W + 10, -10); x.closePath(); x.fillStyle = 'rgba(12,6,4,.62)'; x.fill(); x.restore();
  seam(0); x.strokeStyle = '#0c0604'; x.lineWidth = 9; x.stroke();
  seam(16); x.setLineDash([9, 7]); x.strokeStyle = 'rgba(255,220,175,.42)'; x.lineWidth = 2; x.stroke(); x.setLineDash([]);
}
function paintDesk(x, W, H, keys) {
  let l = x.createLinearGradient(0, 0, W * .4, H); l.addColorStop(0, '#1c2140'); l.addColorStop(1, '#0e1020'); x.fillStyle = l; x.fillRect(0, 0, W, H);
  grain(x, W, H, W * H / 160, 'rgba(255,255,255,.03)', 'rgba(0,0,0,.12)');
  const kw = Math.min(W * .94, 780), cols = 11, u = kw / (cols + .6), kh = u * 5 + u * .6, kx = (W - kw) / 2, ky = clamp(H * .5 - kh / 2, H * .3, H);
  const box = (a, b, w, h, q, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, q); x.fill(); };
  x.strokeStyle = 'rgba(255,79,163,.5)'; x.lineWidth = Math.max(1, W / 160); x.beginPath(); x.roundRect(W * .015, H * .015, W * .97, H * .97, W * .05); x.stroke();
  x.strokeStyle = '#080912'; x.lineWidth = Math.max(2, W / 70); x.beginPath(); x.moveTo(W * .5, ky); x.bezierCurveTo(W * .5, H * .15, W * .7, H * .2, W * .74, -5); x.stroke();
  box(kx + 4, ky + 9, kw, kh, u * .4, 'rgba(0,0,0,.5)'); box(kx, ky, kw, kh, u * .4, '#2b2f4c'); box(kx + 3, ky + 3, kw - 6, kh - 6, u * .35, '#151728');
  for (let q = 0; q < 5; q++) for (let c = 0; c < cols; c++) {
    if (q === 4 && c > 3 && c < 8) continue; const wide = q === 4 && c === 3 ? 5 : 1;
    const a = kx + u * .3 + c * u, b = ky + u * .3 + q * u, w = u * wide - u * .12, h = u * .88;
    box(a, b, w, h, u * .16, '#0b0c17'); box(a + 1, b, w - 2, h * .88, u * .15, '#383d61'); keys?.push({ x: a, y: b, w, h });
  }
  const mx = W * .84, my = Math.min(H * .84, ky + kh + W * .19), m = Math.min(W * .075, 46);
  if (H > 200) { x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(mx + 4, my + 8, m, m * 1.5, .2, 0, TAU); x.fill(); x.fillStyle = '#40456c'; x.beginPath(); x.ellipse(mx, my, m, m * 1.5, .2, 0, TAU); x.fill(); x.fillStyle = '#ff4fa3'; x.beginPath(); x.roundRect(mx + 4, my - m, m * .2, m * .5, 4); x.fill(); }
}
function paintBag(x, W, H) {
  const l = x.createLinearGradient(0, 0, W, H); l.addColorStop(0, '#1b6470'); l.addColorStop(1, '#0c3440'); x.fillStyle = l; x.fillRect(0, 0, W, H);
  x.lineWidth = 1; for (let i = -H; i < W; i += 5) { x.strokeStyle = 'rgba(0,0,0,.1)'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + H, H); x.stroke(); x.strokeStyle = 'rgba(255,255,255,.035)'; x.beginPath(); x.moveTo(i + H, 0); x.lineTo(i, H); x.stroke(); }
  const z = H * .27, u = clamp(W / 60, 3, 9);
  x.fillStyle = '#082730'; x.fillRect(0, 0, W, z); x.fillStyle = '#051a20'; x.fillRect(0, z - u * 2, W, u * 4);
  for (let i = 0; i < W; i += u * 1.6) { x.fillStyle = '#e2c46a'; x.fillRect(i, z - u, u * .9, u * 1.1); x.fillStyle = '#a9862f'; x.fillRect(i + u * .8, z, u * .9, u * 1.1); }
  x.fillStyle = '#f0d27a'; x.beginPath(); x.roundRect(W * .16, z - u * 1.6, u * 5, u * 3.2, u); x.fill(); x.strokeStyle = '#ff7a4d'; x.lineCap = 'round'; x.lineWidth = u * 1.3; x.beginPath(); x.moveTo(W * .16 + u, z + u); x.quadraticCurveTo(W * .1, z + u * 6, W * .15, z + u * 11); x.stroke();
  x.setLineDash([u * 1.6, u]); x.lineWidth = Math.max(1, u * .35); x.strokeStyle = '#bfe8df'; x.beginPath(); x.roundRect(W * .06, H * .62, W * .88, H * .6, W * .08); x.stroke(); x.setLineDash([]);
  const pin = (a, b, q, c) => { x.fillStyle = 'rgba(0,0,0,.4)'; x.beginPath(); x.arc(a + 2, b + 4, q, 0, TAU); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(a, b, q, 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = q * .1; x.beginPath(); x.arc(a, b, q * .85, 3.4, 4.9); x.stroke(); };
  const q = Math.min(W * .07, 40); pin(W * .82, H * .41, q, '#ff7a4d'); pin(W * .14, H * .55, q * .9, '#ffd24a');
  x.strokeStyle = '#3a1206'; x.lineWidth = q * .13; for (const d of [-1, 1]) { x.beginPath(); x.arc(W * .82 + d * q * .35, H * .41 - q * .15, q * .08, 0, TAU); x.stroke(); } x.beginPath(); x.arc(W * .82, H * .41 + q * .05, q * .45, .3, 2.84); x.stroke();
  x.fillStyle = '#4a2b00'; x.beginPath(); for (let i = 0; i < 6; i++) { const [a, b] = [[.1, -.6], [-.4, .1], [-.05, .1], [-.15, .6], [.4, -.12], [.05, -.12]][i]; x.lineTo(W * .14 + a * q, H * .55 + b * q); } x.fill();
}
function paintBeach(x, W, H) {
  let l = x.createLinearGradient(0, H * .2, 0, H); l.addColorStop(0, '#b98350'); l.addColorStop(.3, '#d9a868'); l.addColorStop(1, '#a8733f'); x.fillStyle = l; x.fillRect(0, 0, W, H);
  grain(x, W, H, W * H / 45, 'rgba(255,240,200,.22)', 'rgba(90,45,10,.2)');
  x.lineWidth = Math.max(1, W / 200); for (let i = 0; i < 9; i++) { const y = H * (.4 + i * .07); x.strokeStyle = i % 2 ? 'rgba(90,45,10,.14)' : 'rgba(255,240,200,.16)'; x.beginPath(); x.moveTo(0, y); for (let a = 0; a <= W; a += W / 6) x.quadraticCurveTo(a + W / 12, y + Math.sin(i + a) * 12, a + W / 6, y + Math.cos(i * 2 + a) * 5); x.stroke(); }
  const wave = (y, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, y); x.bezierCurveTo(W * .25, y + H * .05, W * .4, y - H * .04, W * .62, y + H * .01); x.bezierCurveTo(W * .8, y + H * .05, W * .9, y, W, y - H * .02); x.lineTo(W, 0); x.fill(); };
  wave(H * .295, 'rgba(80,40,10,.35)'); wave(H * .275, '#f4fbf6'); wave(H * .262, '#2a93a6'); wave(H * .2, '#176f89'); wave(H * .1, '#0d4f6b');
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = W * ((i * .37) % 1), y = H * (.03 + i * .021); x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo(a + W * .04, y - 4, a + W * .08, y); x.stroke(); }
  const shell = (a, b, q, c) => { x.save(); x.translate(a, b); x.rotate(a); x.fillStyle = 'rgba(70,30,5,.35)'; x.beginPath(); x.arc(3, 4, q, Math.PI, 0); x.lineTo(3, 4 + q * .7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(0, 0, q, Math.PI, 0); x.lineTo(0, q * .7); x.fill(); x.strokeStyle = 'rgba(120,40,30,.45)'; x.lineWidth = q * .08; for (let i = 1; i < 6; i++) { const b = Math.PI + i * Math.PI / 6; x.beginPath(); x.moveTo(0, q * .6); x.lineTo(Math.cos(b) * q * .95, Math.sin(b) * q * .95); x.stroke(); } x.restore(); };
  const q = Math.min(W * .045, 26); shell(W * .88, H * .42, q, '#ffd9cf'); shell(W * .1, H * .66, q * .8, '#fff1dc'); shell(W * .7, H * .74, q * .7, '#f7b8a8');
}
const PLACES = [{ id: 'couch', name: 'הספה', paint: paintCouch }, { id: 'desk', name: 'שולחן גיימינג', paint: paintDesk }, { id: 'bag', name: 'תיק בית ספר', paint: paintBag }, { id: 'beach', name: 'חול בים', paint: paintBeach }];
if (!PLACES.some(p => p.id === S.place)) S.place = 'couch';
let fadeAt = 0;
function living(list, t) {               // keys light up under a snail, sand keeps its track
  if (place() === 'desk') for (const [i, k] of keys.entries()) {
    const on = list.some(p => p.pts.some(q => q.x > k.x - 4 && q.x < k.x + k.w + 4 && q.y > k.y - 4 && q.y < k.y + k.h + 4));
    g.globalAlpha = on ? .95 : .2 + .1 * Math.sin(t * 2 - k.x / 60); g.fillStyle = `hsl(${(k.x / W * 300 + t * 40) % 360 | 0} 95% 62%)`;
    g.beginPath(); g.roundRect(k.x + 1, k.y, k.w - 2, k.h * .88, k.h * .16); g.fill(); g.globalAlpha = 1;
  }
  if (place() === 'beach') {
    const x = trail.getContext('2d'); if (performance.now() > fadeAt) { fadeAt = performance.now() + 250; x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.035)'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
    x.fillStyle = 'rgba(84,42,12,.1)'; for (const p of list) { const q = p.pts[0]; x.beginPath(); x.arc(q.x, q.y, 10 * PK(), 0, TAU); x.fill(); }
    g.drawImage(trail, 0, 0, W, H);
  }
}
function openPlaces() {
  const back = mode === 'net' ? 'net' : 'home';
  if (back === 'net') { $('placeBox').hidden = !$('placeBox').hidden; if ($('placeBox').hidden) return; } else show('places');
  const box = back === 'net' ? $('placeBox') : $('placeGrid');
  box.replaceChildren(...PLACES.map(p => { const b = document.createElement('button'), c = document.createElement('canvas'), n = document.createElement('span'); b.type = 'button'; b.setAttribute('aria-pressed', p.id === place()); n.textContent = p.name; c.width = 260; c.height = 190; p.paint(c.getContext('2d'), 260, 190); b.append(c, n);
    b.onclick = () => { if (back === 'net') { netPlace = { id: p.id, t: netPlace.t + 1 }; box.hidden = true; pulse(); } else { S.place = p.id; save(); show('home'); } repaint(); tone(600, .1, 'sine', .12, 800); }; return b; }));
}

/* ---------- snails on the couch ---------- */
let mine = null; const others = new Map();     // the shared couch
let pets = [], crumbs = [], held = null, chosen = null;
const PK = () => clamp(Math.min(W, H) / 560, .72, 1.05);
function pet(d, px = rnd(W * .12, W * .88), py = rnd(H * .33, H * .72), a = rnd(0, TAU)) {
  const L = 16 * PK();
  return { d, a, ph: rnd(0, 9), food: [], hop: 0, pts: d.s.map((_, i) => ({ x: px - Math.cos(a) * L * (d.s.length - 1 - i), y: py - Math.sin(a) * L * (d.s.length - 1 - i) })) };
}
const sync = p => { const n = p.d.s.length; while (p.pts.length < n) p.pts.unshift({ x: p.pts[0].x + 1, y: p.pts[0].y + 1 }); if (p.pts.length > n) p.pts.splice(0, p.pts.length - n); };
const lvl = d => d.l || 1, need = d => 4 + lvl(d) * 2;
const known = d => TRICKS.map((v, i) => i).filter(i => lvl(d) >= TRICKS[i][0]);
function feed(d) {
  if (!S.snails.includes(d) || lvl(d) >= MAXLVL) return; d.x = (d.x || 0) + 1;
  if (d.x >= need(d)) {
    d.x = 0; d.l = lvl(d) + 1; const tr = TRICKS.find(v => v[0] === d.l);
    if (!tr && d.s.length < MAXKNOTS) { d.k = 'n' + (d.k || 'n'.repeat(d.s.length)); d.s.unshift(1); }
    toast(`${d.n} ברמה ${d.l}! ${tr ? `טריק חדש: ${tr[1]}. לוחצים עליו כדי לראות.` : 'גדל לו עוד קשר.'}`);
    [523, 659, 880].forEach((f, i) => tone(f, .16, 'triangle', .15, f, i * .08));
  }
  save(); if (chosen?.d === d) choosePet(chosen);
}
let toastT; function toast(m) { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 3800); }
let sparks = [];
function trick(p, i) {
  p.hop = 1; if (i === undefined) return; p.tr = { i, at: performance.now() }; tone(400, .3, 'sine', .14, 1100);
  if (i === 2) for (let n = 0; n < 36; n++) { const q = pick(p.pts), a = rnd(0, TAU), v = rnd(60, 220); sparks.push({ x: q.x, y: q.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: 1, c: `hsl(${rnd(0, 360) | 0} 95% 65%)` }); }
}
function drawSparks(dt) { sparks = sparks.filter(p => (p.a -= dt * 1.1) > 0); for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .97; p.vy *= .97; g.globalAlpha = p.a; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, 4, 0, TAU); g.fill(); } g.globalAlpha = 1; }
function chain(p, k, L) {
  const s = p.pts, tug = (a, b, l) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; b.x = a.x + dx / d * l; b.y = a.y + dy / d * l; };
  const len = i => L * (1 + (calm.matches ? 0 : .16 * Math.sin(p.ph * 4 - i * .7)));
  for (let i = k - 1; i >= 0; i--) tug(s[i + 1], s[i], len(i));
  for (let i = k + 1; i < s.length; i++) tug(s[i - 1], s[i], len(i));
}
let lamp = null, threat = null, lastThreat = null, brainPet = null;
function senses(p, h) {
  const u = 6.5 * PK(), out = { eyeL: 0, eyeR: 0, antL: 0, antR: 0, loom: 0 };
  for (const [k, s] of [['antL', -1], ['antR', 1]]) {
    const x = h.x + (Math.cos(p.a) * 5 + Math.cos(p.a + s * Math.PI / 2) * 4) * u, y = h.y + (Math.sin(p.a) * 5 + Math.sin(p.a + s * Math.PI / 2) * 4) * u;
    for (const c of crumbs) out[k] = Math.max(out[k], Math.exp(-((x - c.x) ** 2 + (y - c.y) ** 2) / (2 * (24 * u) ** 2)));
  }
  if (lamp) { const dx = (lamp.x - h.x) / u, dy = (lamp.y - h.y) / u, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), l = Math.min(1, 900 / (d * d + 300)) + .25; out.eyeL = Math.max(0, Math.cos(a - p.a + .7)) * l; out.eyeR = Math.max(0, Math.cos(a - p.a - .7)) * l; }
  if (threat) out.loom = threat.loom * clamp(1.5 - Math.hypot(threat.x - h.x, threat.y - h.y) / (45 * u), 0, 1);
  return out;
}
function crawl(p, dt) {
  sync(p); p.ph += dt; p.hop = Math.max(0, p.hop - dt * 2);
  const n = p.pts.length - 1, h = p.pts[n], L = 16 * PK();
  if (held?.p === p) { p.pts[held.i].x = held.x; p.pts[held.i].y = held.y; chain(p, held.i, L); p.a = Math.atan2(h.y - p.pts[Math.max(0, n - 1)].y, h.x - p.pts[Math.max(0, n - 1)].x); return; }
  // the fly brain decides: it smells crumbs with the two tips, sees the lamp, and runs from a threat
  const b = p.brain ||= Brain.make(), sense = senses(p, h), full = p === brainPet && Brain.live();
  if (p === brainPet) Brain.feel(sense);
  const out = Brain.step(b, sense, dt, full ? Brain.full.hz : undefined);
  let go = null, best = 1e9; for (const c of crumbs) { const d = Math.hypot(c.x - h.x, c.y - h.y); if (d < best) { best = d; go = c; } }
  b.rest = Math.max(0, b.rest - dt); b.dash = Math.max(0, (b.dash || 0) - dt);
  if (out.escape && !b.rest) {
    const s = threat || lastThreat; p.a = s ? Math.atan2(h.y - s.y, h.x - s.x) : p.a + Math.PI; b.dash = .55; b.rest = 1.5; b.ran = (b.ran || 0) + 1;
    p.tr = { i: 0, at: performance.now() }; tone(900, .18, 'sawtooth', .07, 300);
  }
  const top = mode === 'brain' ? 120 : H * .3, bot = mode === 'brain' ? H - $('brainBox').offsetHeight - 40 : H - 225;
  p.a += out.yaw * 4 * dt;
  if (h.x < 45 || h.x > W - 45 || h.y < top || h.y > bot) {       // touching the edge turns the body, not the brain
    const want = Math.atan2((top + bot) / 2 - h.y, W / 2 - h.x); p.a += clamp(Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a)), -4 * dt, 4 * dt);
  }
  const still = calm.matches && !go && !lamp && !b.dash, v = still ? 0 : (14 + 66 * out.fwd) * PK() * (1 + p.hop * 2) * (1 + .4 * Math.sin(p.ph * 4)) + b.dash * 520;
  h.x = clamp(h.x + Math.cos(p.a) * v * dt, 8, W - 8); h.y = clamp(h.y + Math.sin(p.a) * v * dt, 60, H - 60);
  chain(p, n, L);
  if (go && best < 40 * PK()) { crumbs.splice(crumbs.indexOf(go), 1); p.food.push(n + 1); feed(p.d); tone(300, .08, 'square', .06, 160); tone(260, .08, 'square', .06, 130, .1); }
  p.food = p.food.map(f => f - dt * 6).filter(f => f > -2);
}
function petDraw(p, t) {
  sync(p); const f = p.tr ? (performance.now() - p.tr.at) / 900 : 1, on = f < 1 && p.tr.i < 2;
  if (on) {
    const c = p.pts[p.pts.length >> 1], up = Math.sin(f * Math.PI); g.save(); g.translate(c.x, c.y - (p.tr.i ? 0 : up * 60));
    if (p.tr.i) g.rotate(TAU * (f * f * (3 - 2 * f))); else g.scale(1 + up * .3, 1 + up * .3); g.translate(-c.x, -c.y);
  }
  drawSnail(g, p.pts, p.d.s, lookOf(p.d), tipOf(p.d.t), PK(), t, { dir: p.a, k: p.d.k, wig: calm.matches ? 0 : Math.sin(p.ph * 3), bulge: i => p.food.reduce((s, f) => s + .28 * Math.exp(-((f - i) ** 2)), 0) });
  if (on) g.restore();
}
function crumb(x, y) {
  if (crumbs.length > 14) crumbs.shift();
  crumbs.push({ x, y, r: rnd(4, 7), a: rnd(0, 6), s: Array.from({ length: 7 }, () => rnd(.65, 1.2)) }); tone(520, .05, 'sine', .08, 380);
}
function drawCrumb(c) {
  const shape = (dx, dy, f) => { g.fillStyle = f; g.beginPath(); c.s.forEach((s, i) => g.lineTo(c.x + dx + Math.cos(c.a + i * TAU / 7) * c.r * s, c.y + dy + Math.sin(c.a + i * TAU / 7) * c.r * s)); g.fill(); };
  shape(2, 3, 'rgba(0,0,0,.5)'); shape(0, 0, '#ff8a3c'); g.fillStyle = '#ffc58f'; g.beginPath(); g.arc(c.x - 1.5, c.y - 1.5, c.r * .3, 0, TAU); g.fill();
}

/* ---------- customers ---------- */
const KIDS = ['נועם', 'יובל', 'עומר', 'שחר', 'ליאור', 'רוני', 'אריאל', 'גל', 'טל', 'עדי', 'אורי', 'דניאל'];
const WHY = ['השרוך של הקפוצ׳ון שלי נעלם. עכשיו בא לי עליו שבלול:', 'כולם בכיתה כבר עם אחד. אני רוצה:', 'צריך משהו למעוך בין משחק למשחק:', 'הקודם נכנס לכביסה ולא חזר. תכינו לי:', 'זו מתנה, אז שיצא יפה:', 'השבלול שלי צריך חבר:'];
function face() {
  const skin = pick(['#f6cfae', '#e3a97f', '#b97a50', '#8a5636']), hair = pick(['#2a1a12', '#5b3520', '#c98a3a', '#1c1c26', '#b2452a']), top = pick(['#3d7bff', '#ff5c7a', '#7b5cff', '#1fa99a', '#f0a81e']);
  const cut = pick([
    '<path d="M27 46C22 14 78 14 73 46C68 34 58 31 50 33C40 30 31 36 27 46Z"/>',
    '<path d="M26 64C16 16 84 16 74 64L70 64C73 44 66 34 48 35C36 36 29 44 30 64Z"/>',
    '<g><circle cx="31" cy="34" r="10"/><circle cx="42" cy="25" r="11"/><circle cx="57" cy="25" r="11"/><circle cx="69" cy="34" r="10"/><circle cx="50" cy="30" r="10"/></g>',
    '<path d="M27 44L29 24L38 29L43 16L51 27L60 15L63 28L73 24L73 44C64 34 38 34 27 44Z"/>']);
  const mouth = pick(['M41 60Q50 70 59 60', 'M43 62Q50 66 57 62', 'M42 59Q50 73 58 59Z']);
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#7d5c45"/><path d="M10 100C10 76 30 72 50 72C70 72 90 76 90 100Z" fill="${top}"/><path d="M30 78C36 94 64 94 70 78L62 72H38Z" fill="#0004"/><circle cx="40" cy="90" r="2.4" fill="#24160e"/><circle cx="60" cy="90" r="2.4" fill="#24160e"/><rect x="43" y="64" width="14" height="16" rx="7" fill="${skin}"/><ellipse cx="50" cy="49" rx="23" ry="25" fill="${skin}"/><g fill="${hair}">${cut}</g><circle cx="41" cy="50" r="3" fill="#24160e"/><circle cx="59" cy="50" r="3" fill="#24160e"/><circle cx="42" cy="49" r="1" fill="#fff"/><circle cx="60" cy="49" r="1" fill="#fff"/><path d="${mouth}" stroke="#24160e" stroke-width="2.4" stroke-linecap="round" fill="#a33a3a"${mouth.endsWith('Z') ? '' : ' fill-opacity="0"'}/></svg>`;
}

/* ---------- screens ---------- */
const SCREENS = ['home', 'order', 'work', 'finish', 'shop', 'join', 'net', 'album', 'places', 'brain'];
let order = null, choice = {}, job = null, prize = null;
function show(m) {
  if (mode === 'net' && m !== 'net') closeNet();
  if (mode === 'brain' && m !== 'brain') closeBrain();
  const was = place(); mode = m; if (place() !== was) repaint(); SCREENS.forEach(s => $(s).hidden = s !== m);
  $('coinNum').textContent = S.coins; held = null; choosePet(null); $('toast').hidden = true;
  if (m === 'home') $('goFree').disabled = pets.length >= MAXPETS;
}
function swatch(c) {
  return c.rgb ? 'conic-gradient(red,#ff0,lime,cyan,blue,magenta,red)' : c.c ? `linear-gradient(135deg,${c.c[0]},${c.c[1]} 50%,${c.c[2]})` : c.cols[1] ? `linear-gradient(135deg,${c.cols[0]} 50%,${c.cols[1]} 50%)` : c.cols[0];
}
const extras = k => [['d', 'קשר כפול אחד', 'קשרים כפולים'], ['p', 'ספירלה אחת', 'ספירלות'], ['r', 'צמה אחת', 'צמות']].map(([c, one, many]) => { const n = k.split(c).length - 1; return n ? `, ${n > 1 ? `${n} ${many}` : one}` : ''; }).join('');
function openOrder(free) {
  if (free) order = { free: true, n: 6 + Math.floor(Math.random() * 19) };
  else {
    const n = 6 + Math.min(10, Math.floor(S.done * .7)) + Math.floor(rnd(0, 3)), s = Array(n).fill(1);
    let b = S.done < 1 ? 1 : 1 + Math.floor(rnd(0, Math.min(4, 1 + S.done / 3)));
    const want = b; while (b) { const i = 1 + Math.floor(rnd(0, n - 2)); if (s[i] === 1 && s[i - 1] === 1 && s[i + 1] === 1) { s[i] = 1.5; b--; } else if (Math.random() < .02) break; }
    const open = [S.done >= 1 && 'd', S.done >= 3 && 'p', S.done >= 5 && 'r'].filter(Boolean), k = Array(n).fill('n');
    if (open.length) for (let q = 1 + Math.floor(rnd(0, Math.min(4, 1 + S.done / 4))); q--;) { const i = Math.floor(rnd(0, n)); if (s[i] === 1) k[i] = S.done < 6 ? open[open.length - 1] : pick(open); }
    order = { s, k: k.join(''), bumps: want - b, c: pick(S.cords), t: pick(S.tips), who: pick(KIDS), why: pick(WHY) };
  }
  choice = {}; show('order'); $('plan').hidden = !!free;
  $('face').innerHTML = face();
  if (free) { $('who').textContent = 'שבלול בשבילי'; $('want').textContent = 'בוחרים שרוך וקצוות, ובכל קשר בוחרים איך לקשור. האורך יוצא אקראי בכל פעם, בין 6 ל־24 קשרים.'; }
  else {
    $('who').textContent = order.who;
    $('want').textContent = `${order.why} שרוך ${cordOf(order.c).name}, קצוות בצבע ${tipOf(order.t).name}, ${order.s.length} קשרים ו${order.bumps === 1 ? 'לולאה גדולה אחת' : order.bumps + ' לולאות גדולות'}${extras(order.k)}.`;
    fit($('plan'), order.s, cordOf(order.c), tipOf(order.t), 1, order.k);
  }
  const fill = (box, list, own, key) => {
    $(box).innerHTML = list.filter(c => own.includes(c.id)).map(c => `<button type="button" data-id="${c.id}" aria-pressed="false"><i class="sw" style="background:${swatch(c)}"></i>${c.name}</button>`).join('');
    $(box).onclick = e => {
      const b = e.target.closest('button'); if (!b) return; choice[key] = b.dataset.id; tone(600, .06);
      for (const o of $(box).children) o.setAttribute('aria-pressed', o === b);
      $('start').disabled = !(choice.c && choice.t);
    };
  };
  fill('cords', CORDS, S.cords, 'c'); fill('tips', TIPS, S.tips, 't'); $('start').disabled = true; $('order').scrollTop = 0;
}

/* ---------- knotting ---------- */
/* one knot: drag the open loop from its side, through the ring, and let go inside the orange band */
function begin() {
  const n = order.free ? order.n : order.s.length;
  job = { plan: order.free ? null : order.s, kinds: order.k, n, s: [], q: [], k: '', free: 'n', c: cordOf(choice.c), t: tipOf(choice.t), pts: [], side: -1, pull: null, key: 0, time: 0, limit: n * 3.6 + 4 + (order.free ? 0 : order.k.replace(/n/g, '').length * 3.5), combo: 0, fx: [], stage: 'knot', on: [false, false], flash: 0 };
  show('work'); $('mini').hidden = $('time').hidden = order.free; $('done').hidden = true;
  if (!order.free) fit($('mini'), order.s, job.c, job.t, 1, order.k);
  $('kinds').hidden = !order.free; kindButtons(); nextKnot();
}
const HINT = {
  n: 'גוררים את הלולאה דרך הטבעת, ועוזבים בתוך הפס הכתום.',
  d: 'קשר כפול: עוברים דרך הטבעת עד הפס, חוזרים בלי להרים את האצבע, ועוזבים בפס בצד השני.',
  p: 'ספירלה: מקיפים את האמצע פעמיים, לאורך העיגול הכתום.',
  r: 'צמה: גוררים את הקצה המסומן אל העיגול שבאמצע, שלוש פעמים.'
};
function kindButtons() {
  $('kinds').innerHTML = Object.entries(KINDS).map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${job.free === k}">${n}</button>`).join('');
  $('kinds').onclick = e => { const b = e.target.closest('button'); if (!b || !job || job.stage !== 'knot' || job.pull) return; b.blur(); job.free = b.dataset.k; tone(600, .06); kindButtons(); setKind(); };
}
function setKind() {
  const j = job; j.pull = null; j.key = 0; j.step = 0; j.devs = [];
  j.kind = j.plan ? j.kinds[j.s.length] : j.free; const { cx, cy, R } = geo();
  j.ends = [-1, 0, 1].map((v, i) => ({ x: cx + v * R * .72, y: cy + 14, slot: i, c: i }));
  $('say').textContent = j.kind !== 'n' || !S.taught || !j.s.length ? HINT[j.kind] : '';
}
function nextKnot() {
  const j = job; j.side *= -1; setKind();
  j.big = j.plan ? j.plan[j.s.length] > 1.3 : false;
  j.base = j.plan ? (j.big ? .42 : rnd(.68, .84)) : .72;
  j.drift = j.plan && S.done > 3 ? Math.min(.13, .03 + (S.done - 3) * .012) : 0;
  j.w = Math.max(.1, .17 - S.done * .005) + S.cream * .02;
  $('prog').textContent = `קשר ${j.s.length + 1} מתוך ${j.n}${j.big ? ', לולאה גדולה' : j.plan && j.kind !== 'n' ? `, ${KINDS[j.kind]}` : ''}`;
}
/* which way the hand should go now: a double knot turns back after its first half */
const way = () => -job.side * (job.pull?.leg ? -1 : 1);
const rad = () => geo().R * .62;
const handle = () => { const { cx, cy, R } = geo(), j = job; if (j.kind === 'r') { const e = braidEnd(); return { x: e.x, y: e.y }; } return { x: cx + j.side * (j.kind === 'p' ? rad() : R * .82), y: cy }; };
const braidEnd = () => job.ends.find(e => e.slot === (job.step % 2 ? 2 : 0));
/* one place for every finger or key movement */
function moveTo(x, y) {
  const j = job, P = j.pull, { cx, cy, R } = geo(); if (!P) return;
  if (j.kind === 'p') {
    const a = Math.atan2(P.y - cy, P.x - cx), b = Math.atan2(y - cy, x - cx); P.turn += Math.atan2(Math.sin(b - a), Math.cos(b - a));
    j.devs.push(Math.abs(Math.hypot(x - cx, y - cy) - rad()) / rad()); P.x = x; P.y = y;
    const half = Math.floor(Math.abs(P.turn) / Math.PI); if (half > P.half) { P.half = half; tone(360 + half * 90, .07, 'sine', .1); }
    if (Math.abs(P.turn) >= TAU * 2) { const d = j.devs.reduce((a, b) => a + b, 0) / j.devs.length, w = 1 + S.cream * .12; tieSpecial(d < .17 * w ? 1 : d < .34 * w ? .75 : .25); }
    return;
  }
  if (j.kind === 'r') { P.x = x; P.y = y; const e = braidEnd(); e.x = x; e.y = y; return; }
  const was = way() * (P.x - cx) > 0, now = way() * (x - cx) > 0;
  if (!was && now) { const cross = P.y + (y - P.y) * ((cx - P.x) / ((x - P.x) || 1)); P.through = Math.abs(cross - cy) < 85; if (P.through) tone(420, .07, 'sine', .1, 620); else $('say').textContent = 'צריך לעבור דרך הטבעת שבאמצע.'; }
  if (!now) P.through = false;
  P.x = x; P.y = y; const p = way() * (x - cx) / R;
  if (j.kind === 'd' && !P.leg && P.through && p > zone() - j.w * .42) { P.leg = 1; P.through = false; tone(620, .1, 'sine', .14, 820); buzz(10); }
  else if (P.through && p > 1.14) tie(p);
}
function letGo(ok) {
  const j = job, P = j.pull, { cx, cy, R } = geo(); j.key = 0; if (!P) return;
  if (j.kind === 'r') {
    const d = Math.hypot(P.x - cx, P.y - (cy + 14)), e = braidEnd(); j.pull = null;
    if (ok && d < R * .45) {
      const mid = j.ends.find(v => v.slot === 1), s = e.slot; e.slot = 1; mid.slot = s; j.devs.push(d); j.step++; tone(380 + j.step * 110, .1, 'triangle', .16);
      if (j.step === 3) { const m = j.devs.reduce((a, b) => a + b, 0) / 3, w = 1 + S.cream * .15; tieSpecial(m < 17 * w ? 1 : m < 34 * w ? .75 : .25); }
    }
    return;
  }
  const p = way() * (P.x - cx) / R;
  if (j.kind !== 'p' && ok && P.through && p > .15 && (j.kind === 'n' || P.leg)) tie(p); else { j.pull = null; j.devs = []; }
}
function tieSpecial(q) {
  const j = job; if (q === 1) { j.combo++; say(j.plan && j.combo > 2 ? `מושלם ×${j.combo}` : 'מושלם', '#ffb27a'); } else { j.combo = 0; say(q > .5 ? 'טוב' : 'קצת עקום', q > .5 ? '#fff3df' : '#ff9c9c'); }
  knotDone(q, q < .5 ? .8 : 1);
}
const geo = () => ({ cx: W / 2, cy: clamp(H * .4, 215, 420), R: Math.min(W * .37, 210) });
const zone = () => job.base + (calm.matches ? 0 : Math.sin(job.time * 2.1) * job.drift);
const say = (t, c = '#fff3df') => { const { cx, cy } = geo(); job.fx = [{ t, c, x: cx, y: cy - 46, a: 1 }]; };
function tie(p) {
  const j = job, z = zone(), e = p - z, off = Math.abs(e);
  let q, size = j.big ? 1.5 : 1;
  if (!j.plan) { q = 1; size = clamp(1.75 - p, .78, 1.6); j.combo++; say(size > 1.3 ? 'לולאה גדולה' : size < .9 ? 'הדוק' : 'יפה'); }
  else if (off < j.w * .42) { q = 1; j.combo++; say(j.combo > 2 ? `מושלם ×${j.combo}` : 'מושלם', '#ffb27a'); }
  else if (off < j.w) { q = .75; j.combo = 0; say('טוב'); }
  else { q = .25; j.combo = 0; size = e < 0 ? (j.big ? 1.72 : 1.42) : (j.big ? 1.05 : .74); say(e < 0 ? 'רפוי מדי' : 'הדוק מדי', '#ff9c9c'); }
  knotDone(q, size);
}
function knotDone(q, size) {
  const j = job;
  if (q > .5) { tone(330 * 2 ** (Math.min(j.combo, 14) / 12), .16, 'triangle', .2, 440 * 2 ** (Math.min(j.combo, 14) / 12)); buzz(12); } else { tone(150, .2, 'sawtooth', .08, 90); buzz([20, 30, 20]); }
  j.s.push(size); j.q.push(q); j.k += j.kind; j.flash = 1;
  const { cx, cy } = geo(); j.pts.push({ x: cx, y: cy, px: cx, py: cy - 5 });
  if (!S.taught) { S.taught = true; save(); }
  $('done').hidden = !!j.plan || j.s.length < 5;
  if (j.s.length >= j.n) toTips(); else nextKnot();
}
function toTips() { job.fx = []; $('kinds').hidden = true; job.stage = 'tips'; job.pull = null; $('done').hidden = true; $('prog').textContent = 'קצוות'; $('say').textContent = 'לוחצים על שני קצות השרוך כדי להלביש את המתכת.'; }
function clip(i) {
  const j = job; if (j.on[i]) return; j.on[i] = true; clink(); buzz(20);
  if (j.on[0] && j.on[1]) { j.stage = 'out'; $('say').textContent = ''; setTimeout(() => { if (job === j && mode === 'work') finish(); }, 650); }
}
const hornAt = i => { const { cx, cy } = geo(), k = 1.5, a = -Math.PI / 2 + (i ? .42 : -.42); return { x: cx + Math.cos(a) * 42 * k, y: cy + Math.sin(a) * 42 * k }; };

function keyStep(dt) {              // holding space moves the hand by itself
  const j = job, P = j.pull, { cx, cy, R } = geo();
  if (j.kind === 'p') { const a = Math.atan2(P.y - cy, P.x - cx) + dt * 5; moveTo(cx + Math.cos(a) * rad(), cy + Math.sin(a) * rad()); }
  else if (j.kind === 'r') moveTo(P.x + (braidEnd().slot ? -1 : 1) * R * dt * .9, cy + 14);
  else moveTo(P.x + way() * R * 1.2 * dt, cy);
}
function mark(x, y, on, t) { g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.beginPath(); g.arc(x, y, on ? 15 : 21 + Math.sin(t * 5) * 3, 0, TAU); g.stroke(); }
function drawBraid(cord, i, t) {
  const j = job, { cx, cy, R } = geo(), y0 = cy + 14, slot = [-1, 0, 1].map(v => cx + v * R * .72);
  for (const e of j.ends) if (!(j.pull && e === braidEnd())) { e.x += (slot[e.slot] - e.x) * .22; e.y += (y0 - e.y) * .22; }
  const order = [...j.ends].sort((a, b) => (a === braidEnd()) - (b === braidEnd()));
  for (const e of order) { cord([[cx + (e.c - 1) * R * .8, -30], [e.x + (cx - e.x) * -.2, cy - 90], [e.x, e.y]], colAt(j.c, i + e.c, t), 15); cord([[e.x, e.y], [(e.x + cx) / 2, y0 + 30], [cx, cy + 24]], colAt(j.c, i + e.c, t), 13); }
  g.strokeStyle = 'rgba(255,138,60,.45)'; g.lineWidth = 20; g.beginPath(); g.arc(cx, y0, 27, 0, TAU); g.stroke(); g.strokeStyle = '#ff8a3c'; g.lineWidth = 6; g.beginPath(); g.arc(cx, y0, 17, 0, TAU); g.stroke();
  const h = braidEnd(); mark(h.x, h.y, j.pull, t);
}
function drawSpiral(cord, i, t) {
  const j = job, { cx, cy, R } = geo(), P = j.pull, h = P || handle(), A = colAt(j.c, i, t), B = colAt(j.c, i + 1, t), turns = P ? Math.abs(P.turn) / TAU : 0;
  cord([[cx - j.side * 26, -30], [cx - j.side * 14, cy - 90], [cx, cy + 22]], B, 17);
  for (let q = 0; q < Math.ceil(turns * 2); q++) cord([[cx - 19, cy + 16 - q * 9], [cx, cy + 26 - q * 9], [cx + 19, cy + 12 - q * 9]], A, 11);
  cord([[cx, cy + 10 - turns * 14], [(cx + h.x) / 2 + (h.y - cy) * .25, (cy + h.y) / 2 - (h.x - cx) * .25], [h.x, h.y]], A, 15);
  mark(h.x, h.y, P, t);
  if (P) { g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; const a = j.side > 0 ? 0 : Math.PI, f = clamp(Math.abs(P.turn) / (TAU * 2), 0, 1) * TAU * Math.sign(P.turn || 1); g.beginPath(); g.arc(cx, cy, rad() * 1.42, a, a + f, f < 0); g.stroke(); }
}
function drawWork(dt, t) {
  const j = job, { cx, cy, R } = geo(), k0 = 1.3, room = H - cy - 150;
  const k = Math.min(k0, room / (j.n * 16)), L = 16 * k;
  j.time += dt; j.flash = Math.max(0, j.flash - dt * 4);
  if (j.plan && j.stage === 'knot') $('time').firstChild.style.transform = `scaleX(${clamp(1 - j.time / j.limit, 0, 1)})`;
  // hanging body: gravity plus fixed lengths, newest knot pinned to the ring
  const P = j.pts, n = P.length, jerk = j.pull ? (j.pull.x - cx) * .05 : 0;
  for (const p of P) { const vx = (p.x - p.px) * .96, vy = (p.y - p.py) * .96; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + 900 * dt * dt; }
  for (let r = 0; r < 14 && n; r++) {
    P[n - 1].x = cx + jerk; P[n - 1].y = cy + (j.stage === 'knot' ? 20 : 0);
    for (let i = n - 1; i > 0; i--) { const a = P[i], b = P[i - 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - L) / d, top = i === n - 1; if (!top) { a.x += dx * f / 2; a.y += dy * f / 2; } b.x -= dx * f * (top ? 1 : .5); b.y -= dy * f * (top ? 1 : .5); }
  }
  g.fillStyle = 'rgba(20,10,5,.42)'; g.fillRect(0, 0, W, H);
  if (j.stage !== 'knot') {
    drawSnail(g, P, j.s, j.c, j.t, k, t, { dir: -Math.PI / 2, noHead: true, k: j.k });
    drawSnail(g, [{ x: cx, y: cy }], [j.s[n - 1]], j.c, j.t, 1.5, t, { dir: -Math.PI / 2, on: j.on, noShadow: true, k: j.k[n - 1] });
    j.on.forEach((v, i) => { if (v) return; const h = hornAt(i); g.strokeStyle = '#ff8a3c'; g.lineWidth = 4; g.beginPath(); g.arc(h.x, h.y, 21 + Math.sin(t * 5) * 3, 0, TAU); g.stroke(); });
  } else {
    const dir = way(), X = p => cx + dir * p * R, z = zone();
    // the track, stitched into the leather, with the band to stop in
    if (j.kind === 'n' || j.kind === 'd') { g.lineCap = 'round'; g.strokeStyle = 'rgba(255,225,185,.5)'; g.lineWidth = 2.5; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(X(.12), cy); g.lineTo(X(1.12), cy); g.stroke(); g.setLineDash([]); }
    if (j.kind === 'n' || j.kind === 'd') {
    if (j.plan) {
      const band = (w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(X(z) - w * R, cy - h / 2, 2 * w * R, h, 9); g.fill(); };
      band(j.w, 116, 'rgba(255,138,60,.42)'); band(j.w * .42, 116, '#ff8a3c');
    }}
    if (j.kind === 'p') { g.beginPath(); g.arc(cx, cy, rad(), 0, TAU); g.strokeStyle = 'rgba(255,138,60,.4)'; g.lineWidth = rad() * .62; g.stroke(); g.strokeStyle = '#ff8a3c'; g.lineWidth = rad() * .2; g.stroke(); }
    drawSnail(g, P, j.s, j.c, j.t, k, t, { dir: -Math.PI / 2, noHead: true, k: j.k });
    const cord = (pts, c, w) => {
      const path = () => { g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 4) g.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); else g.quadraticCurveTo(...pts[1], ...pts[2]); };
      g.save(); g.translate(3, 6); path(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = w; g.stroke(); g.restore();
      path(); g.strokeStyle = 'rgba(30,12,4,.75)'; g.lineWidth = w + 2; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke();
      g.save(); g.strokeStyle = 'rgba(40,15,0,.22)'; g.lineWidth = w; g.setLineDash([2, 5]); g.lineCap = 'butt'; path(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.38)'; g.lineWidth = w * .3; g.setLineDash([]); g.lineCap = 'round'; path(); g.stroke(); g.restore();
    };
    const far = W < 700 ? [W / 2 + 20, cy - 122] : [R * 1.15, -30];   // on phones the strands leave sideways, clear of the order
    const i = j.s.length, A = colAt(j.c, i, t), B = colAt(j.c, i + 1, t), s = j.side;
    const pull = j.pull; if (j.key) keyStep(dt); if (job !== j || j.stage !== 'knot' || j.pull !== pull) { /* the knot has just been tied */ } else if (j.kind === 'r') drawBraid(cord, i, t); else if (j.kind === 'p') drawSpiral(cord, i, t); else {
    const end = pull ? { x: pull.x, y: pull.y } : { x: cx + s * R * .82, y: cy + Math.sin(t * 3) * 3 };
    const p = dir * (end.x - cx) / R, thr = pull && (pull.through || pull.leg), rr = clamp(37 - (thr ? Math.min(1, Math.abs(p)) * 23 : 0), 15, 37);
    // far half of the ring, the pulled strand, then the near half: the loop really goes through
    cord([[cx - s * 14, cy + 14], [cx - s * 60, cy - 90], [cx - s * R * .6, cy - 122], [cx - s * far[0], far[1]]], B, 15);
    const ring = (a, b) => { for (const [c, w] of [['rgba(30,12,4,.8)', 18], [B, 15], ['rgba(255,255,255,.35)', 4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(cx, cy, rr * .62, rr, 0, a, b); g.stroke(); } };
    const back = thr ? [cx, cy] : [cx + s * R * .5, cy - 40];
    ring(s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5);
    const dx = end.x - back[0], dy = end.y - back[1], d = Math.hypot(dx, dy) || 1, ux = -dy / d * 13, uy = dx / d * 13;
    if (thr) cord([[cx + s * far[0], far[1]], [cx + s * R * .5, cy - 100], [cx, cy]], A, 15);
    cord(thr ? [[back[0], back[1] - 4], [(back[0] + end.x) / 2 + ux, (back[1] + end.y) / 2 + uy], [end.x + ux, end.y + uy], [end.x, end.y]] : [[cx + s * far[0], far[1]], [end.x + s * 34, cy - 90], [end.x + s * 26, end.y + 18], [end.x, end.y]], A, 15);
    cord(thr ? [[back[0], back[1] + 4], [(back[0] + end.x) / 2 - ux, (back[1] + end.y) / 2 - uy], [end.x - ux, end.y - uy], [end.x, end.y]] : [[cx + s * 10, cy + 22], [cx + s * R * .3, cy + 58], [end.x - s * 6, end.y + 44], [end.x, end.y]], A, 15);
    ring(s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2);
    g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.beginPath(); g.arc(end.x, end.y, pull ? 15 : 21 + Math.sin(t * 5) * 3, 0, TAU); g.stroke();
    if (pull?.through && p > 0) { g.lineWidth = 3; g.beginPath(); g.moveTo(end.x, cy - 68); g.lineTo(end.x, cy + 68); g.stroke(); }
    if (!pull && j.kind === 'n' && !S.taught && !calm.matches) { const f = (t * .55) % 1, e = f * f * (3 - 2 * f), x = cx + s * R * .82 + (X(z) - cx - s * R * .82) * e; g.globalAlpha = 1 - f * .6; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, cy, 12, 0, TAU); g.fill(); g.globalAlpha = 1; }
    }
  }
  g.textAlign = 'center'; g.font = '700 32px Fredoka, Arial'; g.lineJoin = 'round';
  j.fx = j.fx.filter(f => (f.a -= dt * 1.1) > 0);
  j.fx.forEach(f => { g.globalAlpha = Math.min(1, f.a * 2); g.lineWidth = 7; g.strokeStyle = '#24160e'; const y = f.y - (1 - f.a) * 22; g.strokeText(f.t, f.x, y); g.fillStyle = f.c; g.fillText(f.t, f.x, y); }); g.globalAlpha = 1;
}

/* ---------- finish ---------- */
const STAR = f => `<svg viewBox="0 0 50 50"><path d="M25 4l6.5 13.6 15 2-11 10.300 2.700 14.900L25 37.500 11.800 44.800l2.700-14.900-11-10.300 15-2z" fill="${f ? '#ffc83d' : '#0004'}" stroke="${f ? '#ffe6a0' : '#0000'}" stroke-width="2" stroke-linejoin="round"/></svg>`;
const worth = d => Math.round((8 + d.s.length * 1.2 + (d.k || '').replace(/n/g, '').length * 2 + cordOf(d.c).price * .06 + tipOf(d.t).price * .06) * [.4, .4, .7, 1][d.q]) + (RARES.find(v => v.id === d.r)?.worth || 0) + (lvl(d) - 1) * 3;
function finish() {
  const j = job, d = { c: j.c.id, t: j.t.id, s: j.s.map(v => Math.round(v * 100) / 100), k: j.k, q: 3, n: pick(NAMES.filter(n => !S.snails.some(s => s.n === n))) || 'טורבו' };
  const avg = j.q.reduce((a, b) => a + b, 0) / j.q.length, perfect = j.q.filter(q => q === 1).length, notes = [];
  if (j.plan) {
    let st = avg > .87 ? 3 : avg > .6 ? 2 : 1;
    if (d.c !== order.c) { st--; notes.push('השרוך לא בצבע שהוזמן.'); }
    if (d.t !== order.t) { st--; notes.push('הקצוות לא כמו שהוזמנו.'); }
    d.q = Math.max(1, st);
  }
  const luck = (j.plan ? (d.q === 3 ? 1 : .4) : .7), roll = Math.random() / luck; let sum = 0;
  if (++S.dry >= 12) d.r = 'glass'; else for (const v of [...RARES].reverse()) if (roll < (sum += v.p)) { d.r = v.id; break; }
  const rare = RARES.find(v => v.id === d.r); if (rare) { S.dry = 0; notes.push('שבלול נדיר!'); }
  const fresh = found(d); if (fresh) notes.push('נוסף לאלבום.');
  const base = worth(d), tip = j.plan ? Math.round(clamp(1 - j.time / j.limit, 0, 1) * 14 * avg) : 0;
  prize = { d, pay: base + tip, free: !j.plan }; job = null;
  if (j.plan) S.done++;
  save(); show('finish');
  $('stars').hidden = !j.plan; $('stars').innerHTML = [1, 2, 3].map(i => STAR(i <= d.q)).join(''); $('stars').setAttribute('aria-label', `${d.q} מתוך 3 כוכבים`);
  $('verdict').textContent = rare ? `וואו, יצא שבלול ${rare.name}!` : j.plan ? ['', 'יצא קצת עקום, אבל זוחל', 'שבלול טוב', 'שבלול מושלם'][d.q] : `נעים להכיר, קוראים לו ${d.n}`;
  if (j.plan) notes.unshift(`${perfect} קשרים מושלמים מתוך ${j.n}.`); if (tip) notes.push(`${tip} מטבעות טיפ על המהירות.`);
  $('detail').textContent = notes.join(' ') || `${d.s.length} קשרים, והוא כבר מחפש פירורים.`;
  $('give').textContent = j.plan ? `למסור ולקבל ${prize.pay} מטבעות` : 'לספה';
  $('keep').hidden = false; $('keep').disabled = j.plan && pets.length >= MAXPETS;
  $('keep').textContent = j.plan ? (pets.length >= MAXPETS ? 'הספה מלאה' : 'לשמור אותו אצלי') : `למכור ב־${prize.pay} מטבעות`;
  prize.pet = pet(d, W / 2 + d.s.length * 8 * PK(), H * .3, 0); prize.pet.ph = 0;
  if (rare) { trick(prize.pet, 2); prize.pet.hop = 0; }
  [523, 659, 784, 1047].slice(0, d.q + 1).forEach((f, i) => tone(f, .25, 'triangle', .16, f, i * .1));
}
function found(d) { const id = d.r || d.c; if (S.album[id]) return false; S.album[id] = 1; return true; }
function settle(sell) {
  const p = prize; if (!p) return; prize = null;
  if (sell) { S.coins += p.pay; cash(); } else { S.snails.push(p.d); pets.push(p.pet); }
  save(); show('home');
}
$('give').onclick = () => settle(!prize?.free);
$('keep').onclick = () => settle(!!prize?.free);

/* ---------- looking into the brain ---------- */
let tool = 'crumb', pulses = [];
function openBrain() { const p = chosen || pets[0]; if (!p) return; show('brain'); brainPet = p; pulses = []; setTool('crumb'); fullUI(); $('brainBox').scrollTop = 0;
  const h = p.pts[p.pts.length - 1], dx = W / 2 - h.x, dy = (110 + H - $('brainBox').offsetHeight) / 2 - h.y; for (const q of p.pts) { q.x += dx; q.y += dy; }     // bring it above the panel
}
function closeBrain() { Brain.stop(); lamp = threat = lastThreat = brainPet = null; }
const SAY = { crumb: 'לוחצים למעלה כדי לשים פירור, והמחושים מריחים אותו.', lamp: 'לוחצים למעלה כדי להדליק פנס, והעיניים נמשכות לאור.', threat: 'לוחצים ליד השבלול. צל שגדל מהר גורם לו לברוח.' };
function setTool(t) { tool = t; for (const b of $('tools').children) b.setAttribute('aria-pressed', b.dataset.t === t); $('brainSay').textContent = SAY[t]; }
$('tools').onclick = e => { const b = e.target.closest('button'); if (b) { setTool(b.dataset.t); tone(600, .06); } };
function fullUI() {
  const f = Brain.full, on = f.state === 'on'; $('fullBtn').textContent = f.state === 'off' || f.state === 'error' ? 'לחבר את המוח המלא' : 'לנתק את המוח המלא';
  $('fullSay').textContent = on ? `המוח המלא (138,639 תאי עצב) מחליט מתי לברוח. תא הבריחה: ${Math.round(f.hz)} יריות בשנייה.` : f.text || 'במוח המלא יש 138,639 תאי עצב. ההורדה 21MB, והוא מעמיס על הטלפון.';
}
$('fullBtn').onclick = () => { if (['off', 'error'].includes(Brain.full.state)) Brain.start(fullUI); else { Brain.stop(); fullUI(); } };
$('goBrain').onclick = openBrain;
function drawWorld(dt, t) {
  if (lamp) { const r = 150 + Math.sin(t * 3) * 6, l = g.createRadialGradient(lamp.x, lamp.y, 4, lamp.x, lamp.y, r); l.addColorStop(0, 'rgba(255,240,170,.85)'); l.addColorStop(.25, 'rgba(255,225,120,.35)'); l.addColorStop(1, 'rgba(255,225,120,0)'); g.fillStyle = l; g.beginPath(); g.arc(lamp.x, lamp.y, r, 0, TAU); g.fill(); g.fillStyle = '#fffbe0'; g.beginPath(); g.arc(lamp.x, lamp.y, 11, 0, TAU); g.fill(); }
  if (threat) {
    threat.age += dt; const f = threat.age / 1.6; threat.loom = clamp(f * f * 2.2, 0, 1); const r = 14 + f ** 3 * 100;
    g.fillStyle = `rgba(8,3,2,${.35 + f * .4})`; g.beginPath(); g.ellipse(threat.x, threat.y, r, r * .8, 0, 0, TAU); g.fill();
    for (let i = 0; i < 4; i++) { const a = -2.2 + i * .42; g.beginPath(); g.ellipse(threat.x + Math.cos(a) * r * 1.15, threat.y + Math.sin(a) * r * 1.1, r * .5, r * .2, a, 0, TAU); g.fill(); }
    if (f >= 1) { lastThreat = threat; threat = null; }
  }
}
function drawBrain(dt) {
  const c = $('brainMap'), w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2), A = brainPet.brain?.A; if (!w || !A) return;
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
  const at = {}; for (let l = 0; l < 5; l++) { const col = Brain.NODES.filter(n => n.layer === l); col.forEach((n, i) => at[n.id] = { x: w - 38 - l / 4 * (w - 76), y: 14 + (i + .5) / col.length * (h - 34) }); }
  const curve = (p, q, f) => { const m = (p.x + q.x) / 2, e = 1 - f; return [e ** 3 * p.x + 3 * e * e * f * m + 3 * e * f * f * m + f ** 3 * q.x, e ** 3 * p.y + 3 * e * e * f * p.y + 3 * e * f * f * q.y + f ** 3 * q.y]; };
  for (const s of Brain.SYN) {
    const p = at[s[0]], q = at[s[1]], a = A[s[0]], m = (p.x + q.x) / 2; x.strokeStyle = s[2] < 0 ? `rgba(255,95,95,${.1 + a * .55})` : `rgba(255,243,223,${.1 + a * .5})`; x.lineWidth = .7 + Math.abs(s[2]) * a * 1.1;
    x.beginPath(); x.moveTo(p.x, p.y); x.bezierCurveTo(m, p.y, m, q.y, q.x, q.y); x.stroke();
    if (!calm.matches && pulses.length < 160 && Math.random() < a * Math.abs(s[2]) * dt * 3) pulses.push({ s, f: 0 });
  }
  pulses = pulses.filter(p => (p.f += dt * 1.8) < 1); for (const p of pulses) { const [a, b] = curve(at[p.s[0]], at[p.s[1]], p.f); x.fillStyle = p.s[2] < 0 ? '#ff6b6b' : '#fff'; x.beginPath(); x.arc(a, b, 2, 0, TAU); x.fill(); }
  x.textAlign = 'center'; x.direction = 'rtl'; x.lineJoin = 'round';
  for (const n of Brain.NODES) {
    const p = at[n.id], a = A[n.id], r = 7 + a * 6; if (a > .15) { x.fillStyle = `rgba(255,138,60,${a * .35})`; x.beginPath(); x.arc(p.x, p.y, r + 8, 0, TAU); x.fill(); }
    x.fillStyle = '#5a4031'; x.beginPath(); x.arc(p.x, p.y, r, 0, TAU); x.fill(); x.globalAlpha = clamp(a * 1.2, 0, 1); x.fillStyle = '#ff8a3c'; x.fill(); x.globalAlpha = 1;
    x.strokeStyle = n.id === 'gf' && Brain.live() ? '#7ff0ff' : '#fff3df'; x.lineWidth = n.id === 'gf' && Brain.live() ? 3 : 1.5; x.stroke();
    x.font = '500 13px Fredoka, Arial'; x.lineWidth = 4; x.strokeStyle = '#2a1c14'; x.strokeText(n.name, p.x, p.y + r + 14); x.fillStyle = '#fff3df'; x.fillText(n.name, p.x, p.y + r + 14);
  }
}

/* ---------- album ---------- */
function openAlbum() {
  show('album'); const list = [...CORDS, ...RARES], got = list.filter(c => S.album[c.id]).length;
  $('albumCount').textContent = `${got} מתוך ${list.length}. שבלולים נדירים יוצאים במזל, ושבלול מושלם מעלה את הסיכוי.`;
  $('cards').innerHTML = list.map(c => `<div class="good${S.album[c.id] ? '' : ' off'}"><canvas aria-hidden="true"></canvas><b>${c.name}</b><span>${S.album[c.id] ? (c.worth ? 'נדיר, אצלך באלבום' : 'אצלך באלבום') : c.worth ? 'נדיר, עוד לא יצא' : S.cords.includes(c.id) ? 'עוד לא הוכן' : 'השרוך בחנות'}</span></div>`).join('');
  [...$('cards').children].forEach((el, i) => fit(el.querySelector('canvas'), [1, 1, 1, 1, 1], S.album[list[i].id] ? list[i] : { cols: ['#1d130d'] }, S.album[list[i].id] ? TIPS[0] : { c: ['#1d130d', '#1d130d', '#140c08'] }, .5));
}
$('goAlbum').onclick = openAlbum; $('goPlaces').onclick = openPlaces; $('netPlaceBtn').onclick = openPlaces;

/* ---------- shop ---------- */
function openShop() {
  show('shop');
  const items = [
    ...CORDS.filter(c => c.price).map(c => ({ k: 'cords', id: c.id, name: `שרוך ${c.name}`, price: c.price, have: S.cords.includes(c.id), c, t: TIPS[0] })),
    ...TIPS.filter(c => c.price).map(t => ({ k: 'tips', id: t.id, name: `קצוות ${t.name}`, price: t.price, have: S.tips.includes(t.id), c: CORDS[0], t })),
    { k: 'cream', id: 'cream', name: 'קרם ידיים', price: 70 * (S.cream + 1), have: S.cream >= 3, note: `מרחיב את הפס הכתום. רמה ${S.cream} מתוך 3.` }
  ];
  $('goods').innerHTML = items.map((o, i) => `<div class="good">${o.c ? '<canvas aria-hidden="true"></canvas>' : '<svg viewBox="0 0 120 74" height="74" aria-hidden="true"><path d="M44 24h32l5 40q0 6-6 6H45q-6 0-6-6z" fill="#fff3df"/><path d="M40 52h40l1 12q0 6-6 6H45q-6 0-6-6z" fill="#ff8a3c"/><rect x="48" y="8" width="24" height="16" rx="4" fill="#ff8a3c"/></svg>'}<b>${o.name}</b>${o.note ? `<span>${o.note}</span>` : ''}<button type="button" class="price" data-i="${i}" aria-label="${o.have ? 'כבר אצלך' : `לקנות ${o.name} ב־${o.price} מטבעות`}" ${o.have || S.coins < o.price ? 'disabled' : ''}>${o.have ? 'אצלך' : `<i></i>${o.price}`}</button></div>`).join('');
  [...$('goods').children].forEach((el, i) => { const c = el.querySelector('canvas'); if (c) fit(c, [1, 1, 1, 1], items[i].c, items[i].t, .5); });
  $('goods').onclick = e => {
    const o = items[e.target.closest('button')?.dataset.i]; if (!o || o.have || S.coins < o.price) return;
    S.coins -= o.price; if (o.k === 'cream') S.cream++; else S[o.k].push(o.id);
    cash(); save(); const y = $('shop').scrollTop; openShop(); $('shop').scrollTop = y;
  };
}

/* ---------- shared couch ---------- */
/* everyone sends their own snail a few times a second; the others just follow it */
const PHRASES = ['היי!', 'איזה שבלול!', 'מי מביא פירורים?', 'מרוץ!', 'חחח', 'תודה!', 'ביי'];
const HE = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 12) : '';
const num = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : null;
function cleanSnail(d) {            // never trust what comes from outside
  if (!d || !CORDS.some(c => c.id === d.c) || !TIPS.some(t => t.id === d.t) || !Array.isArray(d.s) || d.s.length < 1 || d.s.length > MAXKNOTS) return null;
  const s = d.s.map(v => num(v, .6, 1.8)); if (s.includes(null)) return null;
  const l = Number.isInteger(d.l) ? clamp(d.l, 1, MAXLVL) : 1, k = typeof d.k === 'string' && d.k.length === s.length && /^[ndpr]+$/.test(d.k) ? d.k : 'n'.repeat(s.length);
  return { ...(RARES.some(v => v.id === d.r) ? { r: d.r } : {}), k, l, x: Number.isInteger(d.x) ? clamp(d.x, 0, 3 + l * 2) : 0, c: d.c, t: d.t, s, n: HE(d.n) || 'שבלול', q: num(d.q, 1, 3) === null ? 1 : Math.round(clamp(d.q, 1, 3)) };
}
const MAXOTHERS = 11, yTop = () => H * .2, ySpan = () => H - 200 - yTop();
const pack = d => ({ c: d.c, t: d.t, s: d.s, k: d.k, r: d.r, l: lvl(d), x: d.x || 0, n: d.n, q: d.q });
let room = '', bringing = 0, deal = null, tricked = { i: -1, n: 0 }, saying = { i: -1, n: 0, t: 0 }, sentAt = 0, joinTurn = 0;
const note = t => { $('who2').textContent = t; note.until = performance.now() + 3500; };
function openJoin() {
  if (!S.snails.length) { openOrder(true); return; }
  show('join'); $('nick').value = S.nick || ''; $('joinMsg').textContent = ''; $('enter').disabled = false; bringing = clamp(bringing, 0, S.snails.length - 1);
  if (!$('code').value) $('code').value = HE(new URLSearchParams(location.search).get('couch'));
  snailButtons($('bring'), S.snails.map((d, i) => i), i => { bringing = i; for (const b of $('bring').children) b.setAttribute('aria-pressed', +b.dataset.i === i); });
  for (const b of $('bring').children) b.setAttribute('aria-pressed', +b.dataset.i === bringing);
}
const portrait = d => { const c = document.createElement('canvas'); c.snail = d; return c; };
const shoot = box => box.querySelectorAll('canvas').forEach(c => c.snail && fit(c, c.snail.s, lookOf(c.snail), tipOf(c.snail.t), .4, c.snail.k));
function snailButtons(box, list, go) {
  box.replaceChildren(...list.map(i => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.className = 'pic'; b.append(portrait(S.snails[i]), `${S.snails[i].n}, רמה ${lvl(S.snails[i])}`); b.onclick = () => go(i); return b;
  }));
  shoot(box);
}
$('joinForm').onsubmit = async e => {
  e.preventDefault(); const nick = HE($('nick').value); if (!nick) return $('nick').focus();
  S.nick = nick; save(); document.activeElement?.blur(); const my = ++joinTurn, code = HE($('code').value).toLowerCase();
  $('enter').disabled = true; $('joinMsg').textContent = 'מתחברים…'; others.clear();
  seat = code ? 'c-' + code : 'all'; away = false;
  try { await Net.join(seat, onNet); }
  catch { if (my === joinTurn && mode === 'join') { $('joinMsg').textContent = 'לא הצלחנו להתחבר. בודקים את האינטרנט ומנסים שוב.'; $('enter').disabled = false; } return; }
  if (my !== joinTurn || mode !== 'join') { if (my === joinTurn) Net.leave(); return; }
  room = code; crumbs = []; mine = pet(S.snails[bringing]); saying = { i: -1, n: 0, t: 0 }; note.until = 0; netPlace = { id: S.place, t: 0 }; tricked = { i: -1, n: 0 }; show('net'); repaint(); cash();
};
function closeNet() { joinTurn++; away = false; Net.leave(); others.clear(); mine = null; crumbs = []; deal = null; $('gift').hidden = $('placeBox').hidden = true; }
let tickAt = performance.now(), settleUntil = 0, hiddenAt = 0, away = false, seat = '';
const LONG = 15000;
/* after a sleep everything that piled up arrives at once: skip old positions and wait for fresh ones */
function tick() {
  const now = performance.now(); if (now - tickAt > 3000) settleUntil = now + 1200; tickAt = now;
  if (mode === 'net' && document.hidden && !away && hiddenAt && now - hiddenAt > LONG) { away = true; Net.leave(); }
  if (!away) { pulse(); if (mode === 'net') askOut(); }
}
function woke(gap) { if (deal) { deal.until += gap; deal.next = 0; } const now = performance.now(); for (const o of others.values()) o.at = Math.min(now, Math.max(o.at, now - 2000)); }
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { hiddenAt = performance.now(); return; }
  const slept = hiddenAt ? performance.now() - hiddenAt : 0; hiddenAt = 0; syncStore(); if (mode !== 'net' || !away && slept < LONG) return;
  away = false; others.clear(); const my = ++joinTurn; note('חוזרים לספה…');
  try { await Net.join(seat, onNet); } catch { if (my === joinTurn && mode === 'net') { show('home'); toast('החיבור לספה נותק'); } return; }
  if (my === joinTurn && mode !== 'net') Net.leave();
});
addEventListener('storage', e => { if (e.key === KEY) syncStore(); });
function pulse() {
  if (mode !== 'net' || !mine) return; const h = mine.pts[mine.pts.length - 1], d = mine.d; sentAt = performance.now();
  Net.send({ s: Net.session(), dv: S.dev, name: S.nick, d: pack(d), pl: netPlace.id, pt: netPlace.t, ti: tricked.i, tn: tricked.n, x: +(h.x / W).toFixed(3), y: +((h.y - yTop()) / ySpan()).toFixed(3), a: +mine.a.toFixed(2), si: saying.i, sn: saying.n });
}
setInterval(tick, 350);
function onNet(from, m) {
  if (m.bye) {
    const o = others.get(from); if (!o || o.s !== m.s) return;        // a late goodbye from an earlier visit
    if (m.w) { o.at = Math.min(o.at, performance.now() - 6000); return; }     // one server lost them; the other may still have them
    others.delete(from); if (deal?.with === from) endDeal('השחקן יצא, שום דבר לא עבר'); return; }
  if (mode !== 'net' && mode !== 'join') return;
  const old = performance.now() < settleUntil || performance.now() - tickAt > 3000; if (old && !m.op) return;
  if (m.d) {
    const d = cleanSnail(m.d), name = HE(m.name), x = num(m.x, 0, 1), y = num(m.y, -.2, 1.1), a = num(m.a, -1e4, 1e4); if (!d || !name || x === null || y === null || a === null) return;
    let o = others.get(from);
    if (!o) { for (const [id, v] of others) if (performance.now() - v.at > (m.dv && v.dv === m.dv ? 1500 : 9000)) others.delete(id);      // the same phone coming back
      if (others.size >= MAXOTHERS) return; o = { p: pet(d, x * W, yTop() + y * ySpan(), a), sn: m.sn, tn: m.tn, say: -1, st: 0 }; others.set(from, o); tone(660, .12, 'sine', .1, 880); }
    o.p.d = d; sync(o.p);
    if (mode === 'net' && Number.isInteger(m.pt) && m.pt < 1e6 && PLACES.some(p => p.id === m.pl) && (m.pt > netPlace.t || m.pt === netPlace.t && m.pl > netPlace.id)) { netPlace = { id: m.pl, t: m.pt }; repaint(); }
    if (m.tn !== o.tn) { o.tn = m.tn; trick(o.p, [0, 1, 2].includes(m.ti) ? m.ti : undefined); }
    Object.assign(o, { name, x, y, a, s: m.s, dv: m.dv, at: performance.now() });
    if (m.sn !== o.sn) { o.sn = m.sn; if (PHRASES[m.si]) { o.say = m.si; o.st = performance.now(); tone(740, .08, 'sine', .1, 900); } }
  } else if (mode === 'net' && Array.isArray(m.crumb)) {
    const x = num(m.crumb[0], 0, 1), y = num(m.crumb[1], -.2, 1.1); if (x !== null && y !== null) crumb(x * W, yTop() + y * ySpan());
  } else if (mode === 'net' && m.to === Net.id && typeof m.g === 'string' && m.g.length < 40 && others.has(from)) onDeal(from, m);
}
/* gifts and swaps. Messages can get lost, so each side repeats its last one until it is answered,
   and a finished deal keeps its answer. If the line drops midway both keep what they had */
const nameOf = id => others.get(id)?.name || 'השחקן';
const tell = (to, g, op, d) => Net.send({ to, g, op, ...(d ? { d2: pack(d) } : {}) });
/* both lists are saved with the game, so a sleep, a lost message or a reload cannot leave a snail on both sides:
   S.ans = what we answered to a deal, S.out = snails we sent off and got no answer about yet */
const answered = { has: g => (S.ans || []).some(a => a[0] === g), get: g => (S.ans || []).find(a => a[0] === g)?.[1] };
const answer = (id, g, op) => { S.ans = [...(S.ans || []).filter(a => a[0] !== g), [g, op]].slice(-200); save(); tell(id, g, op); };
function sendOff(cur) {
  const dv = others.get(cur.with)?.dv; if (!dv) return; cur.mine.u ||= cur.g;
  S.out = [...(S.out || []), { g: cur.g, dv, u: cur.mine.u, ...(cur.theirs ? { theirs: cur.theirs } : {}) }].slice(-40); save();
}
let askedAt = 0;
function askOut() {
  if (!S.out?.length || performance.now() - askedAt < 1500) return; askedAt = performance.now();
  for (const e of S.out) if (deal?.g !== e.g) for (const [id, o] of others) if (o.dv === e.dv) tell(id, e.g, 'ask');
}
function lateDone(e, name) {
  const d = S.snails.find(d => d.u === e.u); if (!d) return; const inn = e.theirs && cleanSnail(e.theirs);
  if (inn) { swap(d, inn); return note(`${inn.n} עבר אליך`); }
  give(d); if (!S.snails.length) { save(); return show('home'); }
  if (mine.d === d) { const h = mine.pts[mine.pts.length - 1]; mine = pet(S.snails[0], h.x, h.y, mine.a); held = null; }
  settled(); note(`${d.n} עבר אל ${name}`);
}
function endDeal(text) { deal = null; $('gift').hidden = true; if (text) note(text); }
function panel(title, pics, buttons) {
  $('placeBox').hidden = true; $('gift').hidden = false; $('giftTitle').textContent = title; $('giftPics').replaceChildren(...pics.map(portrait)); shoot($('giftPics'));
  $('giftList').replaceChildren(...buttons.map(([t, go]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = go; return b; }));
}
function take(d) { S.snails.push(d); pets.push(pet(d)); found(d); }
function give(d) { const i = S.snails.indexOf(d); if (i < 0) return false; S.snails.splice(i, 1); pets.splice(i, 1); return true; }
function swap(out, inn) {
  give(out); take(inn); if (mine.d === out) { const h = mine.pts[mine.pts.length - 1]; mine = pet(inn, h.x, h.y, mine.a); held = null; }
  settled();
}
function settled() { bringing = Math.max(0, S.snails.indexOf(mine.d)); save(); cash(); }
function openDeal(id) {
  if (deal) return note('קודם מסיימים את ההחלפה הנוכחית'); const name = nameOf(id), spare = S.snails.map((d, i) => i).filter(i => S.snails[i] !== mine.d);
  const choose = (kind, list, title) => { panel(title, [], []); snailButtons($('giftList'), list, i => {
    $('gift').hidden = true; if (!others.has(id) || deal) return; const d = S.snails[i];
    deal = { kind, with: id, g: Net.id + '-' + Date.now().toString(36), mine: d, msg: kind, until: performance.now() + 26000, next: 0 }; if (kind === 'gift') sendOff(deal); note(`שלחנו אל ${name}. מחכים לתשובה…`);
  }); };
  panel(`מה עושים עם ${name}?`, [others.get(id).p.d], [
    ['להחליף שבלולים', () => choose('trade', S.snails.map((d, i) => i), 'איזה שבלול מציעים להחלפה?')],
    ...(spare.length ? [['לתת מתנה', () => choose('gift', spare, 'איזה שבלול נותנים במתנה?')]] : []), ['סגירה', () => $('gift').hidden = true]]);
}
function onDeal(from, m) {
  const now = performance.now(), name = nameOf(from), cur = deal?.g === m.g && deal.with === from ? deal : null;
  const out = ['done', 'no', 'busy', 'full'].includes(m.op) && S.out?.find(e => e.g === m.g && e.dv === others.get(from).dv);
  if (out) { S.out = S.out.filter(e => e !== out); save(); if (!cur) return m.op === 'done' ? lateDone(out, name) : undefined; }
  if (m.op === 'ask') {                               // they lost track of this deal: what we answered stands, no answer means no
    if (answered.has(m.g)) return tell(from, m.g, answered.get(m.g)); answer(from, m.g, 'no'); if (cur) endDeal('ההצעה בוטלה');
  } else if (m.op === 'gift' || m.op === 'trade') {
    if (answered.has(m.g)) return tell(from, m.g, answered.get(m.g)); if (cur) return; if (deal) return answer(from, m.g, 'busy');
    const d = cleanSnail(m.d2); if (!d) return; if (m.op === 'gift' && S.snails.length >= MAXPETS) return answer(from, m.g, 'full');
    deal = { kind: m.op, guest: true, with: from, g: m.g, theirs: d, until: now + 20000 }; clink();
    const no = ['לא, תודה', () => { answer(from, m.g, 'no'); endDeal(); }];
    if (m.op === 'gift') panel(`מתנה מ־${name}: ${d.n}`, [d], [['לקבל', () => { if (deal?.g !== m.g) return; take(d); settled(); answer(from, m.g, 'done'); endDeal(`${d.n} עבר לגור אצלך`); }], no]);
    else panel(`הצעת החלפה מ־${name}: ${d.n}`, [d], [['לבחור מה לתת תמורתו', () => {
      panel(`מה נותנים תמורת ${d.n}?`, [d], []); snailButtons($('giftList'), S.snails.map((d, i) => i), i => { if (deal?.g !== m.g) return; Object.assign(deal, { mine: S.snails[i], msg: 'pick', next: 0, until: performance.now() + 32000 }); $('gift').hidden = true; note(`מחכים לאישור של ${name}…`); });
    }], no]);
  } else if (m.op === 'pick') {                       // they chose what to give; the first side approves
    if (answered.has(m.g)) return tell(from, m.g, answered.get(m.g)); if (!cur || cur.guest || cur.theirs) return;
    const d = cleanSnail(m.d2); if (!d) return; Object.assign(cur, { theirs: d, msg: null, until: now + 22000 }); clink();
    panel(`התשובה של ${name}: ${d.n} תמורת ${cur.mine.n}`, [cur.mine, d], [['להחליף', () => { if (deal !== cur) return; Object.assign(cur, { msg: 'ok', next: 0, until: performance.now() + 9000 }); sendOff(cur); $('gift').hidden = true; }], ['לא, תודה', () => { answer(from, m.g, 'no'); endDeal(); }]]);
  } else if (m.op === 'ok') {
    if (cur?.guest && cur.mine && cur.kind === 'trade') { swap(cur.mine, cur.theirs); answer(from, m.g, 'done'); endDeal(`${cur.theirs.n} עבר אליך`); } else tell(from, m.g, answered.get(m.g) || 'no');
  } else if (cur && m.op === 'done' && !cur.guest) {
    if (cur.kind === 'gift') { give(cur.mine); settled(); endDeal(`${cur.mine.n} עבר אל ${name}`); } else if (cur.msg === 'ok') { swap(cur.mine, cur.theirs); endDeal(`${cur.theirs.n} עבר אליך`); }
  } else if (cur && ['no', 'busy', 'full'].includes(m.op)) endDeal({ no: `ההצעה אל ${name} לא התקבלה`, busy: `אצל ${name} כבר פתוחה החלפה אחרת`, full: `אצל ${name} אין מקום לעוד שבלול` }[m.op]);
}
function netDown(x, y) {
  let best = 36, hit = null, who = null;
  mine.pts.forEach((q, i) => { const d = Math.hypot(q.x - x, q.y - y); if (d < best) { best = d; hit = i; } });
  for (const [id, o] of others) for (const q of o.p.pts) { const d = Math.hypot(q.x - x, q.y - y); if (d < best) { best = d; who = id; } }
  $('placeBox').hidden = true; if (who) return openDeal(who);
  if (!deal) $('gift').hidden = true;
  if (hit !== null) { held = { p: mine, i: hit, x, y, sx: x, sy: y, moved: false }; tone(240, .1, 'sine', .12, 420); return; }
  crumb(x, y); Net.send({ crumb: [+(x / W).toFixed(3), +((y - yTop()) / ySpan()).toFixed(3)] });
}
function label(p, name, say) {
  const h = p.pts[p.pts.length - 1], x = clamp(h.x, 50, W - 50); g.textAlign = 'center'; g.direction = 'rtl'; g.lineJoin = 'round';
  g.font = '600 16px Fredoka, Arial'; g.lineWidth = 4; g.strokeStyle = '#24160e'; g.strokeText(name, x, h.y + 46); g.fillStyle = '#fff3df'; g.fillText(name, x, h.y + 46);
  if (!say) return;
  g.font = '600 18px Fredoka, Arial'; const w = g.measureText(say).width + 26, cx = clamp(h.x, w / 2 + 6, W - w / 2 - 6), y = h.y - 84;
  g.fillStyle = '#fff3df'; g.beginPath(); g.roundRect(cx - w / 2, y, w, 34, 17); g.fill(); g.beginPath(); g.moveTo(h.x - 7, y + 32); g.lineTo(h.x + 7, y + 32); g.lineTo(h.x, y + 44); g.fill(); g.fillStyle = '#24160e'; g.fillText(say, cx, y + 23);
}
function drawNet(dt, t) {
  const now = performance.now(), L = 16 * PK();
  living([mine, ...[...others.values()].map(o => o.p)], t); crumbs.forEach(drawCrumb); crawl(mine, dt);
  for (const [id, o] of others) {
    if (now - o.at > 9000) { others.delete(id); if (deal?.with === id) endDeal('השחקן יצא, שום דבר לא עבר'); continue; }
    const p = o.p, h = p.pts[p.pts.length - 1], f = 1 - Math.exp(-dt * 7); p.ph += dt;
    h.x += (o.x * W - h.x) * f; h.y += (yTop() + o.y * ySpan() - h.y) * f; sync(p); p.a += Math.atan2(Math.sin(o.a - p.a), Math.cos(o.a - p.a)) * f; chain(p, p.pts.length - 1, L);
    const c = crumbs.findIndex(c => Math.hypot(c.x - h.x, c.y - h.y) < 40 * PK()); if (c >= 0) { crumbs.splice(c, 1); p.food.push(p.pts.length); }
    p.food = p.food.map(f => f - dt * 6).filter(f => f > -2); petDraw(p, t);
  }
  petDraw(mine, t); drawSparks(dt);
  for (const o of others.values()) label(o.p, o.name, now - o.st < 4000 ? PHRASES[o.say] : '');
  label(mine, S.nick, now - saying.t < 4000 ? PHRASES[saying.i] : '');
  if (deal) {
    if (now > deal.until) { if (deal.guest) answer(deal.with, deal.g, 'no'); endDeal('לא הגיעה תשובה, שום דבר לא עבר'); }
    else if (deal.msg && now > deal.next) { deal.next = now + 1300; tell(deal.with, deal.g, deal.msg, deal.msg === 'ok' ? null : deal.mine); }
  }
  if (now > (note.until || 0)) {
    const where = room ? `ספה ${room}` : 'הספה של כולם', txt = !Net.up() ? 'החיבור נפל, מתחברים שוב…' : others.size ? `${where}: ${others.size + 1} שחקנים. לוחצים על שבלול של מישהו כדי להחליף או לתת מתנה.` : `${where}: רק אתם כאן בינתיים. שלחו קישור לחברים.`;
    if ($('who2').textContent !== txt) $('who2').textContent = txt;
  }
}
$('goNet').onclick = openJoin;
$('phrases').innerHTML = PHRASES.map((p, i) => `<button type="button" data-i="${i}">${p}</button>`).join('');
$('phrases').onclick = e => { const b = e.target.closest('button'); if (!b || performance.now() - saying.t < 700) return; saying = { i: +b.dataset.i, n: saying.n + 1, t: performance.now() }; tone(600, .08); pulse(); };
$('copy').onclick = async () => {
  const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('couch', room || ''); if (!room) u.search = '?couch';
  try { await navigator.clipboard.writeText(u.href); note('הקישור הועתק'); } catch { note(u.href); }
};
addEventListener('pagehide', () => { if (mode === 'net') show('home'); });

/* ---------- input ---------- */
function choosePet(p) {
  chosen = p; $('pet').hidden = !p; $('goBrain').disabled = !pets.length; if (!p) return;
  $('petName').textContent = `${p.d.n}, רמה ${lvl(p.d)}`; $('petXp').textContent = lvl(p.d) >= MAXLVL ? 'הרמה הכי גבוהה' : `עוד ${need(p.d) - (p.d.x || 0)} פירורים לרמה הבאה`; $('sell').textContent = `למכור ב־${worth(p.d)}`;
}
$('sell').onclick = () => {
  if (!chosen) return; const i = pets.indexOf(chosen); S.coins += worth(chosen.d); pets.splice(i, 1); S.snails.splice(i, 1); cash(); save(); show('home');
};
let finger = null;
stage.addEventListener('pointerdown', e => {
  if (finger !== null) return;
  const x = e.clientX, y = e.clientY; finger = e.pointerId; try { stage.setPointerCapture(finger); } catch { /* gone */ }
  if (mode === 'net') return netDown(x, y);
  if (mode === 'brain' && tool !== 'crumb') {
    if (tool === 'lamp') { lamp = lamp && Math.hypot(lamp.x - x, lamp.y - y) < 45 ? null : { x, y }; tone(700, .08, 'sine', .1, lamp ? 1000 : 400); }
    else if (!threat) { threat = { x, y, age: 0, loom: 0 }; tone(90, 1, 'sawtooth', .07, 160); }
    return;
  }
  if (mode === 'home' || mode === 'finish' || mode === 'brain') {
    let best = 34, hit = null;
    for (const p of mode === 'finish' ? [prize.pet] : pets) p.pts.forEach((q, i) => { const d = Math.hypot(q.x - x, q.y - y); if (d < best) { best = d; hit = { p, i, x, y, sx: x, sy: y, moved: false }; } });
    if (hit) { held = hit; tone(240, .1, 'sine', .12, 420); } else { choosePet(null); if (mode !== 'finish') crumb(x, y); }
  } else if (mode === 'work') {
    if (job.stage === 'tips') { const i = [0, 1].map(i => { const h = hornAt(i); return Math.hypot(h.x - x, h.y - y); }), k = i[0] < i[1] ? 0 : 1; if (i[k] < 48) clip(k); }
    else if (job.stage === 'knot' && !job.key) { const h = handle(); if (Math.hypot(x - h.x, y - h.y) < 62) { job.pull = { x, y, through: false, leg: 0, turn: 0, half: 0 }; tone(200, .06, 'sine', .1); } }
  }
});
stage.addEventListener('pointermove', e => {
  if (e.pointerId !== finger) return; const x = e.clientX, y = e.clientY;
  if (held) { held.x = x; held.y = y; if (Math.hypot(x - held.sx, y - held.sy) > 9) held.moved = true; }
  if (mode === 'work' && job?.pull && !job.key) moveTo(x, y);
});
function up(e) {
  if (e.pointerId !== finger) return; finger = null;
  if (held) { const h = held; held = null; if (!h.moved && mode !== 'finish') { const i = pick(known(h.p.d)); trick(h.p, i); tone(500, .14, 'sine', .14, 900); if (mode === 'home') choosePet(h.p); else if (mode === 'brain') brainPet = h.p; else { tricked = { i: i ?? -1, n: tricked.n + 1 }; pulse(); } } }
  if (mode === 'work' && job?.pull && !job.key) letGo(e.type === 'pointerup');
}
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
const isGo = e => (e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button');
addEventListener('keydown', e => {
  if (e.target.matches?.('input')) return;
  if (e.key === 'Escape' && mode !== 'home' && mode !== 'finish') { job = null; show('home'); return; }
  if (mode !== 'work' || !isGo(e) || e.repeat || !job) return; e.preventDefault();
  if (job.stage === 'tips') clip(job.on[0] ? 1 : 0);
  else if (job.stage === 'knot' && !job.pull) { job.pull = { ...handle(), through: false, leg: 0, turn: 0, half: 0 }; job.key = 1; }
});
addEventListener('keyup', e => {
  if (mode !== 'work' || !isGo(e) || !job?.key) return;
  letGo(true);
});
$('goOrder').onclick = () => openOrder(false);
$('goFree').onclick = () => openOrder(true);
$('goShop').onclick = openShop;
$('start').onclick = e => { e.currentTarget.blur(); begin(); };
$('done').onclick = e => { e.currentTarget.blur(); if (job?.stage === 'knot') toTips(); };
document.querySelectorAll('.back').forEach(b => b.onclick = () => { job = null; show('home'); });
const soundLabel = () => { $('sound').textContent = S.sound ? 'צליל פועל' : 'צליל כבוי'; $('sound').setAttribute('aria-pressed', S.sound); };
$('sound').onclick = () => { S.sound = !S.sound; soundLabel(); save(); tone(700, .1); };

/* ---------- loop ---------- */
let last = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  if (last && ms - last > 1500) woke(ms - last);
  const dt = Math.min(.033, (ms - last) / 1000 || 0), t = calm.matches ? 0 : ms / 1000; last = ms;
  g.setTransform(D, 0, 0, D, 0, 0); g.drawImage(couch, 0, 0, W, H);
  if (mode === 'work' && job) return drawWork(dt, t);
  if (mode === 'finish' && prize) { const p = prize.pet; p.ph += dt; if (held) crawl(p, dt); else chain(p, p.pts.length - 1, 16 * PK()); petDraw(p, t); return drawSparks(dt); }
  if (mode === 'net') return drawNet(dt, t);
  living(pets, t); if (mode === 'brain') drawWorld(dt, t); crumbs.forEach(drawCrumb);
  pets.forEach(p => { if (mode === 'home' || mode === 'brain') crawl(p, dt); petDraw(p, t); }); drawSparks(dt);
  if (mode === 'brain') { label(brainPet, brainPet.d.n, ''); drawBrain(dt); }
}
resize(); addEventListener('resize', resize);
pets = S.snails.map((d, i) => i ? pet(d) : pet(d, W * .5 + Math.min(W * .3, 150), H * .47, -.35));
if (!S.done) [[.8, .36], [.84, .385]].forEach(([x, y]) => crumbs.push({ x: W * x, y: H * y, r: 6, a: x * 9, s: [1, .7, 1.1, .8, 1.2, .9, .7] }));
soundLabel(); show('home'); if (new URLSearchParams(location.search).has('couch')) openJoin(); requestAnimationFrame(frame);
}
