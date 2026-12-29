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
const tipOf = id => TIPS.find(t => t.id === id) || TIPS[0];
const NAMES = ['טורבו', 'ספגטי', 'בוס', 'לאג', 'פינג', 'קומבו', 'ביסלי', 'ג׳ויסטיק', 'פיקסל', 'נודל', 'רספאון', 'סלואו', 'באג', 'קפיץ', 'אולטרה', 'במבה'];
const MAXPETS = 12;

/* ---------- save ---------- */
const KEY = 'gaming-snails-v1';
/* the first snail is the one from the photo: cream cord, loose loops in the middle */
let S = {
  coins: 0, done: 0, cream: 0, sound: true, taught: false,
  cords: ['white', 'black', 'red'], tips: ['silver', 'dark'],
  snails: [{ c: 'white', t: 'silver', s: [.95, 1, 1, .95, 1.5, 1.1, 1, 1.05, 1.5, 1, .95, 1.1, 1.05, 1, 1.15, 1, 1.1, 1], n: 'שרוך', q: 2 }]
};
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && Array.isArray(o.snails)) S = { ...S, ...o }; } catch { /* no storage */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* no storage */ } };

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
    const p = pts[i], a = ang(i), sd = i % 2 ? 1 : -1, sz = sizes[i] * (1 + (o.bulge ? o.bulge(i) : 0)), w = Math.min(sz, 1.22);
    const nx = -Math.sin(a), ny = Math.cos(a), at = (s, off, along, tw, L, W, c) =>
      sprite(x, lobe(colAt(cord, c, t)), p.x + nx * s * off * k + Math.cos(a) * along * k, p.y + ny * s * off * k + Math.sin(a) * along * k, a + s * tw, L * k, W * k);
    if (sz > 1.3) at(sd, 20 * (sz - .5), 0, 1.15, 38, 23, i + 1);      // a loose loop sticks out
    at(-sd, 6.5 * w, -3, .62, 31 * w, 20 * w, i + 1);
    at(sd, 6 * w, 4, .72, 35 * w, 22 * w, i);
  }
}
function fit(c, sizes, cord, tip, wave = 1) {
  const w = c.clientWidth, h = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!w) return;
  c.width = w * d; c.height = h * d; const x = c.getContext('2d'); x.scale(d, d);
  const k = Math.min(1.1, h / 78, (w - 20) / (sizes.length * 16 + 95)), len = (sizes.length - 1) * 16 * k, x0 = (w - len - 70 * k) / 2;
  drawSnail(x, sizes.map((_, i) => ({ x: x0 + i * 16 * k, y: h / 2 + Math.sin(i * .55) * 8 * k * wave })), sizes, cord, tip, k, 0, { dir: 0 });
}

/* ---------- couch ---------- */
let W = 0, H = 0, D = 1, couch;
function resize() {
  const ow = W, oh = H;
  W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, 2);
  stage.width = W * D; stage.height = H * D;
  if (ow) for (const p of [...pets, ...(mine ? [mine] : []), ...[...others.values()].map(o => o.p)]) for (const q of p.pts) { q.x *= W / ow; q.y *= H / oh; }
  couch = document.createElement('canvas'); couch.width = W; couch.height = H;
  const x = couch.getContext('2d'), l = x.createRadialGradient(W * .4, H * .5, 20, W * .45, H * .5, Math.max(W, H) * .75);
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

/* ---------- snails on the couch ---------- */
let mine = null; const others = new Map();     // the shared couch
let pets = [], crumbs = [], held = null, chosen = null;
const PK = () => clamp(Math.min(W, H) / 560, .72, 1.05);
function pet(d, px = rnd(W * .12, W * .88), py = rnd(H * .33, H * .72), a = rnd(0, TAU)) {
  const L = 16 * PK();
  return { d, a, ph: rnd(0, 9), food: [], hop: 0, pts: d.s.map((_, i) => ({ x: px - Math.cos(a) * L * (d.s.length - 1 - i), y: py - Math.sin(a) * L * (d.s.length - 1 - i) })) };
}
function chain(p, k, L) {
  const s = p.pts, tug = (a, b, l) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; b.x = a.x + dx / d * l; b.y = a.y + dy / d * l; };
  const len = i => L * (1 + (calm.matches ? 0 : .16 * Math.sin(p.ph * 4 - i * .7)));
  for (let i = k - 1; i >= 0; i--) tug(s[i + 1], s[i], len(i));
  for (let i = k + 1; i < s.length; i++) tug(s[i - 1], s[i], len(i));
}
function crawl(p, dt) {
  p.ph += dt; p.hop = Math.max(0, p.hop - dt * 2);
  const n = p.pts.length - 1, h = p.pts[n], L = 16 * PK();
  if (held?.p === p) { p.pts[held.i].x = held.x; p.pts[held.i].y = held.y; chain(p, held.i, L); p.a = Math.atan2(h.y - p.pts[Math.max(0, n - 1)].y, h.x - p.pts[Math.max(0, n - 1)].x); return; }
  let go = null, best = 1e9;
  for (const c of crumbs) { const d = Math.hypot(c.x - h.x, c.y - h.y); if (d < best) { best = d; go = c; } }
  let want = p.a + Math.sin(p.ph * .7 + p.d.s.length) * .6;
  const top = H * .3, bot = H - 165;
  if (go) want = Math.atan2(go.y - h.y, go.x - h.x);
  else if (h.x < 60 || h.x > W - 60 || h.y < top || h.y > bot) want = Math.atan2(H * .52 - h.y, W / 2 - h.x);
  const diff = Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a));
  p.a += clamp(diff, -2.4 * dt, 2.4 * dt);
  const v = (go ? 62 : 24) * (1 + p.hop * 4) * (1 + .5 * Math.sin(p.ph * 4)) * (calm.matches ? (go ? 1 : 0) : 1);
  h.x += Math.cos(p.a) * v * dt; h.y += Math.sin(p.a) * v * dt;
  chain(p, n, L);
  if (go && best < 40 * PK()) { crumbs.splice(crumbs.indexOf(go), 1); p.food.push(n + 1); tone(300, .08, 'square', .06, 160); tone(260, .08, 'square', .06, 130, .1); }
  p.food = p.food.map(f => f - dt * 6).filter(f => f > -2);
}
const petDraw = (p, t) => drawSnail(g, p.pts, p.d.s, cordOf(p.d.c), tipOf(p.d.t), PK(), t, {
  dir: p.a, wig: calm.matches ? 0 : Math.sin(p.ph * 3), bulge: i => p.food.reduce((s, f) => s + .28 * Math.exp(-((f - i) ** 2)), 0)
});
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
const SCREENS = ['home', 'order', 'work', 'finish', 'shop', 'join', 'net'];
let mode = 'home', order = null, choice = {}, job = null, prize = null;
function show(m) {
  if (mode === 'net' && m !== 'net') closeNet();
  mode = m; SCREENS.forEach(s => $(s).hidden = s !== m);
  $('coinNum').textContent = S.coins; held = null; choosePet(null);
  if (m === 'home') $('goFree').disabled = pets.length >= MAXPETS;
}
function swatch(c) {
  return c.rgb ? 'conic-gradient(red,#ff0,lime,cyan,blue,magenta,red)' : c.c ? `linear-gradient(135deg,${c.c[0]},${c.c[1]} 50%,${c.c[2]})` : c.cols[1] ? `linear-gradient(135deg,${c.cols[0]} 50%,${c.cols[1]} 50%)` : c.cols[0];
}
function openOrder(free) {
  if (free) order = { free: true };
  else {
    const n = 6 + Math.min(10, Math.floor(S.done * .7)) + Math.floor(rnd(0, 3)), s = Array(n).fill(1);
    let b = S.done < 1 ? 1 : 1 + Math.floor(rnd(0, Math.min(4, 1 + S.done / 3)));
    const want = b; while (b) { const i = 1 + Math.floor(rnd(0, n - 2)); if (s[i] === 1 && s[i - 1] === 1 && s[i + 1] === 1) { s[i] = 1.5; b--; } else if (Math.random() < .02) break; }
    order = { s, bumps: want - b, c: pick(S.cords), t: pick(S.tips), who: pick(KIDS), why: pick(WHY) };
  }
  choice = {}; show('order'); $('plan').hidden = !!free;
  $('face').innerHTML = face();
  if (free) { $('who').textContent = 'שבלול בשבילי'; $('want').textContent = 'בוחרים שרוך וקצוות, וקושרים כמה קשרים שרוצים. בסוף הוא עובר לגור על הספה.'; }
  else {
    $('who').textContent = order.who;
    $('want').textContent = `${order.why} שרוך ${cordOf(order.c).name}, קצוות בצבע ${tipOf(order.t).name}, ${order.s.length} קשרים ו${order.bumps === 1 ? 'לולאה גדולה אחת' : order.bumps + ' לולאות גדולות'}.`;
    fit($('plan'), order.s, cordOf(order.c), tipOf(order.t));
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
  const n = order.free ? 24 : order.s.length;
  job = { plan: order.free ? null : order.s, n, s: [], q: [], c: cordOf(choice.c), t: tipOf(choice.t), pts: [], side: -1, pull: null, key: 0, time: 0, limit: n * 3.6 + 4, combo: 0, fx: [], stage: 'knot', on: [false, false], flash: 0 };
  show('work'); $('mini').hidden = $('time').hidden = order.free; $('done').hidden = true;
  if (!order.free) fit($('mini'), order.s, job.c, job.t);
  nextKnot();
  $('say').textContent = 'גוררים את הלולאה דרך הטבעת, ועוזבים בתוך הפס הכתום.';
}
function nextKnot() {
  const j = job; j.pull = null; j.key = 0; j.side *= -1;
  j.big = j.plan ? j.plan[j.s.length] > 1.3 : false;
  j.base = j.plan ? (j.big ? .42 : rnd(.68, .84)) : .72;
  j.drift = j.plan && S.done > 3 ? Math.min(.13, .03 + (S.done - 3) * .012) : 0;
  j.w = Math.max(.1, .17 - S.done * .005) + S.cream * .02;
  $('prog').textContent = j.plan ? `קשר ${j.s.length + 1} מתוך ${j.n}${j.big ? ', לולאה גדולה' : ''}` : `${j.s.length} קשרים`;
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
  if (q > .5) { tone(330 * 2 ** (Math.min(j.combo, 14) / 12), .16, 'triangle', .2, 440 * 2 ** (Math.min(j.combo, 14) / 12)); buzz(12); } else { tone(150, .2, 'sawtooth', .08, 90); buzz([20, 30, 20]); }
  j.s.push(size); j.q.push(q); j.flash = 1;
  const { cx, cy } = geo(); j.pts.push({ x: cx, y: cy, px: cx, py: cy - 5 });
  if (!S.taught) { S.taught = true; save(); }
  $('say').textContent = j.plan ? '' : 'משיכה קצרה עושה לולאה גדולה, משיכה ארוכה עושה קשר הדוק.';
  $('done').hidden = !!j.plan || j.s.length < 5;
  if (j.s.length >= j.n) toTips(); else nextKnot();
}
function toTips() { job.stage = 'tips'; job.pull = null; $('done').hidden = true; $('prog').textContent = 'קצוות'; $('say').textContent = 'לוחצים על שני קצות השרוך כדי להלביש את המתכת.'; }
function clip(i) {
  const j = job; if (j.on[i]) return; j.on[i] = true; clink(); buzz(20);
  if (j.on[0] && j.on[1]) { j.stage = 'out'; $('say').textContent = ''; setTimeout(() => { if (job === j && mode === 'work') finish(); }, 650); }
}
const hornAt = i => { const { cx, cy } = geo(), k = 1.5, a = -Math.PI / 2 + (i ? .42 : -.42); return { x: cx + Math.cos(a) * 42 * k, y: cy + Math.sin(a) * 42 * k }; };

function drawWork(dt, t) {
  const j = job, { cx, cy, R } = geo(), k0 = 1.3, room = H - cy - 150;
  const k = Math.min(k0, room / ((j.plan ? j.n : Math.max(12, j.s.length)) * 16)), L = 16 * k;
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
    drawSnail(g, P, j.s, j.c, j.t, k, t, { dir: -Math.PI / 2, noHead: true });
    drawSnail(g, [{ x: cx, y: cy }], [j.s[n - 1]], j.c, j.t, 1.5, t, { dir: -Math.PI / 2, on: j.on, noShadow: true });
    j.on.forEach((v, i) => { if (v) return; const h = hornAt(i); g.strokeStyle = '#ff8a3c'; g.lineWidth = 4; g.beginPath(); g.arc(h.x, h.y, 21 + Math.sin(t * 5) * 3, 0, TAU); g.stroke(); });
  } else {
    const dir = -j.side, X = p => cx + dir * p * R, z = zone();
    // the track, stitched into the leather, with the band to stop in
    g.lineCap = 'round'; g.strokeStyle = 'rgba(255,225,185,.5)'; g.lineWidth = 2.5; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(X(.12), cy); g.lineTo(X(1.12), cy); g.stroke(); g.setLineDash([]);
    if (j.plan) {
      const band = (w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(X(z) - w * R, cy - h / 2, 2 * w * R, h, 9); g.fill(); };
      band(j.w, 116, 'rgba(255,138,60,.42)'); band(j.w * .42, 116, '#ff8a3c');
    }
    drawSnail(g, P, j.s, j.c, j.t, k, t, { dir: -Math.PI / 2, noHead: true });
    const cord = (pts, c, w) => {
      const path = () => { g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 4) g.bezierCurveTo(...pts[1], ...pts[2], ...pts[3]); else g.quadraticCurveTo(...pts[1], ...pts[2]); };
      g.save(); g.translate(3, 6); path(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = w; g.stroke(); g.restore();
      path(); g.strokeStyle = 'rgba(30,12,4,.75)'; g.lineWidth = w + 2; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke();
      g.save(); g.strokeStyle = 'rgba(40,15,0,.22)'; g.lineWidth = w; g.setLineDash([2, 5]); g.lineCap = 'butt'; path(); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.38)'; g.lineWidth = w * .3; g.setLineDash([]); g.lineCap = 'round'; path(); g.stroke(); g.restore();
    };
    const far = W < 700 ? [W / 2 + 20, cy - 122] : [R * 1.15, -30];   // on phones the strands leave sideways, clear of the order
    const i = j.s.length, A = colAt(j.c, i, t), B = colAt(j.c, i + 1, t), s = j.side;
    const pull = j.pull, end = pull ? { x: pull.x, y: pull.y } : { x: cx + s * R * .82, y: cy + Math.sin(t * 3) * 3 };
    const p = dir * (end.x - cx) / R, thr = pull?.through, rr = clamp(37 - (thr ? Math.max(0, p) * 23 : 0), 15, 37);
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
    if (thr && p > 0) { g.lineWidth = 3; g.beginPath(); g.moveTo(end.x, cy - 68); g.lineTo(end.x, cy + 68); g.stroke(); }
    if (!pull && !S.taught && !calm.matches) { const f = (t * .55) % 1, e = f * f * (3 - 2 * f), x = cx + s * R * .82 + (X(z) - cx - s * R * .82) * e; g.globalAlpha = 1 - f * .6; g.fillStyle = '#fff'; g.beginPath(); g.arc(x, cy, 12, 0, TAU); g.fill(); g.globalAlpha = 1; }
    if (j.key) { j.key += dt * .8; pull.x = cx + s * R * .82 + dir * (j.key - .001) * R * 1.5; pull.y = cy; if (dir * (pull.x - cx) > 0) pull.through = true; }
    if (thr && p > 1.14) tie(p);
  }
  g.textAlign = 'center'; g.font = '700 32px Fredoka, Arial'; g.lineJoin = 'round';
  j.fx = j.fx.filter(f => (f.a -= dt * 1.1) > 0);
  j.fx.forEach(f => { g.globalAlpha = Math.min(1, f.a * 2); g.lineWidth = 7; g.strokeStyle = '#24160e'; const y = f.y - (1 - f.a) * 22; g.strokeText(f.t, f.x, y); g.fillStyle = f.c; g.fillText(f.t, f.x, y); }); g.globalAlpha = 1;
}

/* ---------- finish ---------- */
const STAR = f => `<svg viewBox="0 0 50 50"><path d="M25 4l6.5 13.6 15 2-11 10.300 2.700 14.900L25 37.500 11.800 44.800l2.700-14.900-11-10.300 15-2z" fill="${f ? '#ffc83d' : '#0004'}" stroke="${f ? '#ffe6a0' : '#0000'}" stroke-width="2" stroke-linejoin="round"/></svg>`;
const worth = d => Math.round((8 + d.s.length * 1.2 + cordOf(d.c).price * .06 + tipOf(d.t).price * .06) * [.4, .4, .7, 1][d.q]);
function finish() {
  const j = job, d = { c: j.c.id, t: j.t.id, s: j.s.map(v => Math.round(v * 100) / 100), q: 3, n: pick(NAMES.filter(n => !S.snails.some(s => s.n === n))) || 'טורבו' };
  const avg = j.q.reduce((a, b) => a + b, 0) / j.q.length, perfect = j.q.filter(q => q === 1).length, notes = [];
  if (j.plan) {
    let st = avg > .87 ? 3 : avg > .6 ? 2 : 1;
    if (d.c !== order.c) { st--; notes.push('השרוך לא בצבע שהוזמן.'); }
    if (d.t !== order.t) { st--; notes.push('הקצוות לא כמו שהוזמנו.'); }
    d.q = Math.max(1, st);
  }
  const base = worth(d), tip = j.plan ? Math.round(clamp(1 - j.time / j.limit, 0, 1) * 14 * avg) : 0;
  prize = { d, pay: base + tip, free: !j.plan }; job = null;
  if (j.plan) S.done++;
  save(); show('finish');
  $('stars').hidden = !j.plan; $('stars').innerHTML = [1, 2, 3].map(i => STAR(i <= d.q)).join(''); $('stars').setAttribute('aria-label', `${d.q} מתוך 3 כוכבים`);
  $('verdict').textContent = j.plan ? ['', 'יצא קצת עקום, אבל זוחל', 'שבלול טוב', 'שבלול מושלם'][d.q] : `נעים להכיר, קוראים לו ${d.n}`;
  if (j.plan) notes.unshift(`${perfect} קשרים מושלמים מתוך ${j.n}.`); if (tip) notes.push(`${tip} מטבעות טיפ על המהירות.`);
  $('detail').textContent = notes.join(' ') || `${d.s.length} קשרים, והוא כבר מחפש פירורים.`;
  $('give').textContent = j.plan ? `למסור ולקבל ${prize.pay} מטבעות` : 'לספה';
  $('keep').hidden = false; $('keep').disabled = j.plan && pets.length >= MAXPETS;
  $('keep').textContent = j.plan ? (pets.length >= MAXPETS ? 'הספה מלאה' : 'לשמור אותו אצלי') : `למכור ב־${prize.pay} מטבעות`;
  prize.pet = pet(d, W / 2 + d.s.length * 8 * PK(), H * .3, 0); prize.pet.ph = 0;
  [523, 659, 784, 1047].slice(0, d.q + 1).forEach((f, i) => tone(f, .25, 'triangle', .16, f, i * .1));
}
function settle(sell) {
  const p = prize; if (!p) return; prize = null;
  if (sell) { S.coins += p.pay; cash(); } else { S.snails.push(p.d); pets.push(p.pet); }
  save(); show('home');
}
$('give').onclick = () => settle(!prize?.free);
$('keep').onclick = () => settle(!!prize?.free);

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
  if (!d || !CORDS.some(c => c.id === d.c) || !TIPS.some(t => t.id === d.t) || !Array.isArray(d.s) || d.s.length < 1 || d.s.length > 24) return null;
  const s = d.s.map(v => num(v, .6, 1.8)); if (s.includes(null)) return null;
  return { c: d.c, t: d.t, s, n: HE(d.n) || 'שבלול', q: num(d.q, 1, 3) === null ? 1 : Math.round(clamp(d.q, 1, 3)) };
}
const MAXOTHERS = 11, yTop = () => H * .2, ySpan = () => H - 200 - yTop();
let room = '', bringing = 0, offer = null, asked = null, saying = { i: -1, n: 0, t: 0 }, sentAt = 0, joinTurn = 0, gone = new Set();
const note = t => { $('who2').textContent = t; note.until = performance.now() + 3500; };
function openJoin() {
  if (!S.snails.length) { openOrder(true); return; }
  show('join'); $('nick').value = S.nick || ''; $('joinMsg').textContent = ''; $('enter').disabled = false; bringing = clamp(bringing, 0, S.snails.length - 1);
  if (!$('code').value) $('code').value = HE(new URLSearchParams(location.search).get('couch'));
  snailButtons($('bring'), S.snails.map((d, i) => i), i => { bringing = i; for (const b of $('bring').children) b.setAttribute('aria-pressed', +b.dataset.i === i); });
  for (const b of $('bring').children) b.setAttribute('aria-pressed', +b.dataset.i === bringing);
}
function snailButtons(box, list, go) {
  box.replaceChildren(...list.map(i => {
    const d = S.snails[i], b = document.createElement('button'), sw = document.createElement('i');
    b.type = 'button'; b.dataset.i = i; sw.className = 'sw'; sw.style.background = swatch(cordOf(d.c)); b.append(sw, d.n); b.onclick = () => go(i); return b;
  }));
}
$('joinForm').onsubmit = async e => {
  e.preventDefault(); const nick = HE($('nick').value); if (!nick) return $('nick').focus();
  S.nick = nick; save(); document.activeElement?.blur(); const my = ++joinTurn, code = HE($('code').value).toLowerCase();
  $('enter').disabled = true; $('joinMsg').textContent = 'מתחברים…'; others.clear(); gone.clear();
  try { await Net.join(code ? 'c-' + code : 'all', onNet); }
  catch { if (my === joinTurn && mode === 'join') { $('joinMsg').textContent = 'לא הצלחנו להתחבר. בודקים את האינטרנט ומנסים שוב.'; $('enter').disabled = false; } return; }
  if (my !== joinTurn || mode !== 'join') { if (my === joinTurn) Net.leave(); return; }
  room = code; crumbs = []; mine = pet(S.snails[bringing]); saying = { i: -1, n: 0, t: 0 }; note.until = 0; show('net'); cash();
};
function closeNet() { Net.leave(); others.clear(); mine = null; crumbs = []; asked = offer = null; $('gift').hidden = true; }
function pulse() {
  if (mode !== 'net' || !mine) return; const h = mine.pts[mine.pts.length - 1], d = mine.d; sentAt = performance.now();
  Net.send({ name: S.nick, d: { c: d.c, t: d.t, s: d.s, n: d.n, q: d.q }, x: +(h.x / W).toFixed(3), y: +((h.y - yTop()) / ySpan()).toFixed(3), a: +mine.a.toFixed(2), si: saying.i, sn: saying.n });
}
setInterval(pulse, 350);
function onNet(from, m) {
  if (m.bye) { others.delete(from); if (asked?.from === from) closeGift(); return; }
  if (mode !== 'net' && mode !== 'join') return;
  if (m.d) {
    const d = cleanSnail(m.d), name = HE(m.name), x = num(m.x, 0, 1), y = num(m.y, -.2, 1.1), a = num(m.a, -1e4, 1e4); if (!d || !name || x === null || y === null || a === null) return;
    let o = others.get(from);
    if (!o) { if (others.size >= MAXOTHERS) return; o = { p: pet(d, x * W, yTop() + y * ySpan(), a), sn: m.sn, say: -1, st: 0 }; others.set(from, o); tone(660, .12, 'sine', .1, 880); }
    if (JSON.stringify(o.p.d) !== JSON.stringify(d)) o.p = pet(d, x * W, yTop() + y * ySpan(), a);
    Object.assign(o, { name, x, y, a, at: performance.now() });
    if (m.sn !== o.sn) { o.sn = m.sn; if (PHRASES[m.si]) { o.say = m.si; o.st = performance.now(); tone(740, .08, 'sine', .1, 900); } }
  } else if (mode === 'net' && Array.isArray(m.crumb)) {
    const x = num(m.crumb[0], 0, 1), y = num(m.crumb[1], -.2, 1.1); if (x !== null && y !== null) crumb(x * W, yTop() + y * ySpan());
  } else if (mode === 'net' && m.to === Net.id && typeof m.g === 'string' && m.g.length < 40) {
    if (m.d2) {                                   // someone offers me a snail
      const d = cleanSnail(m.d2), o = others.get(from); if (!d || !o) return;
      if (gone.has(m.g)) return Net.send({ to: from, g: m.g, ok: gone.yes?.has(m.g) ? 1 : 0 });
      if (asked || offer) return; if (S.snails.length >= MAXPETS) { gone.add(m.g); return Net.send({ to: from, g: m.g, ok: 0 }); }
      asked = { from, g: m.g, until: performance.now() + 15000 }; $('gift').hidden = false; $('giftTitle').textContent = `${o.name} רוצה לתת לך את ${d.n} במתנה`; clink();
      const b = (t, yes) => { const e = document.createElement('button'); e.type = 'button'; e.textContent = t; e.onclick = () => {
        if (!asked) return; const q = asked; gone.add(q.g); if (yes) { (gone.yes ||= new Set()).add(q.g); S.snails.push(d); pets.push(pet(d)); save(); cash(); note(`${d.n} עבר לגור אצלך`); }
        Net.send({ to: q.from, g: q.g, ok: yes ? 1 : 0 }); closeGift(); }; return e; };
      $('giftList').replaceChildren(b('לקבל', true), b('לא, תודה', false));
    } else if (offer?.g === m.g && offer.to === from) {   // the answer to my gift
      const i = S.snails.indexOf(offer.d), name = others.get(from)?.name || 'השחקן';
      if (m.ok === 1 && i >= 0) { S.snails.splice(i, 1); pets.splice(i, 1); bringing = Math.max(0, S.snails.indexOf(mine.d)); save(); cash(); note(`${offer.d.n} עבר אל ${name}`); }
      else note(`${name} לא לקח את השבלול`);
      offer = null;
    }
  }
}
function closeGift() { asked = null; $('gift').hidden = true; }
function openGift(id) {
  if (offer || asked) return; const o = others.get(id), list = S.snails.map((d, i) => i).filter(i => S.snails[i] !== mine.d);
  $('gift').hidden = false;
  $('giftTitle').textContent = list.length ? `איזה שבלול לתת ל${o.name.match(/^[א-ת]/) ? '' : '־'}${o.name}?` : 'כדי לתת מתנה צריך עוד שבלול חוץ מזה שהבאת.';
  snailButtons($('giftList'), list, i => {
    $('gift').hidden = true; if (!others.has(id)) return;
    offer = { to: id, d: S.snails[i], g: Net.id + '-' + Date.now().toString(36), until: performance.now() + 20000, next: 0 }; note('שלחנו. מחכים לתשובה…');
  });
}
function netDown(x, y) {
  let best = 36, hit = null, who = null;
  mine.pts.forEach((q, i) => { const d = Math.hypot(q.x - x, q.y - y); if (d < best) { best = d; hit = i; } });
  for (const [id, o] of others) for (const q of o.p.pts) { const d = Math.hypot(q.x - x, q.y - y); if (d < best) { best = d; who = id; } }
  if (who) return openGift(who);
  if (!asked) $('gift').hidden = true;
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
  crumbs.forEach(drawCrumb); crawl(mine, dt);
  for (const [id, o] of others) {
    if (now - o.at > 9000) { others.delete(id); if (asked?.from === id) closeGift(); continue; }
    const p = o.p, h = p.pts[p.pts.length - 1], f = 1 - Math.exp(-dt * 7); p.ph += dt;
    h.x += (o.x * W - h.x) * f; h.y += (yTop() + o.y * ySpan() - h.y) * f; p.a += Math.atan2(Math.sin(o.a - p.a), Math.cos(o.a - p.a)) * f; chain(p, p.pts.length - 1, L);
    const c = crumbs.findIndex(c => Math.hypot(c.x - h.x, c.y - h.y) < 40 * PK()); if (c >= 0) { crumbs.splice(c, 1); p.food.push(p.pts.length); }
    p.food = p.food.map(f => f - dt * 6).filter(f => f > -2); petDraw(p, t);
  }
  petDraw(mine, t);
  for (const o of others.values()) label(o.p, o.name, now - o.st < 4000 ? PHRASES[o.say] : '');
  label(mine, S.nick, now - saying.t < 4000 ? PHRASES[saying.i] : '');
  if (offer) { if (now > offer.until || !others.has(offer.to)) { offer = null; note('לא הגיעה תשובה, השבלול נשאר אצלך'); } else if (now > offer.next) { offer.next = now + 1500; const d = offer.d; Net.send({ to: offer.to, g: offer.g, d2: { c: d.c, t: d.t, s: d.s, n: d.n, q: d.q } }); } }
  if (asked && now > asked.until) { gone.add(asked.g); Net.send({ to: asked.from, g: asked.g, ok: 0 }); closeGift(); }
  if (now > (note.until || 0)) {
    const where = room ? `ספה ${room}` : 'הספה של כולם', txt = !Net.up() ? 'החיבור נפל, מתחברים שוב…' : others.size ? `${where}: ${others.size + 1} שחקנים. לחיצה על שבלול של מישהו נותנת מתנה.` : `${where}: רק אתם כאן בינתיים. שלחו קישור לחברים.`;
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
  chosen = p; $('pet').hidden = !p; if (!p) return;
  $('petName').textContent = p.d.n; $('sell').textContent = `למכור ב־${worth(p.d)}`;
}
$('sell').onclick = () => {
  if (!chosen) return; const i = pets.indexOf(chosen); S.coins += worth(chosen.d); pets.splice(i, 1); S.snails.splice(i, 1); cash(); save(); show('home');
};
let finger = null;
stage.addEventListener('pointerdown', e => {
  if (finger !== null) return;
  const x = e.clientX, y = e.clientY; finger = e.pointerId; try { stage.setPointerCapture(finger); } catch { /* gone */ }
  if (mode === 'net') return netDown(x, y);
  if (mode === 'home' || mode === 'finish') {
    let best = 34, hit = null;
    for (const p of mode === 'home' ? pets : [prize.pet]) p.pts.forEach((q, i) => { const d = Math.hypot(q.x - x, q.y - y); if (d < best) { best = d; hit = { p, i, x, y, sx: x, sy: y, moved: false }; } });
    if (hit) { held = hit; tone(240, .1, 'sine', .12, 420); } else { choosePet(null); if (mode === 'home') crumb(x, y); }
  } else if (mode === 'work') {
    const { cx, cy, R } = geo();
    if (job.stage === 'tips') { const i = [0, 1].map(i => { const h = hornAt(i); return Math.hypot(h.x - x, h.y - y); }), k = i[0] < i[1] ? 0 : 1; if (i[k] < 48) clip(k); }
    else if (job.stage === 'knot' && !job.key && Math.hypot(x - (cx + job.side * R * .82), y - cy) < 62) { job.pull = { x, y, through: false }; tone(200, .06, 'sine', .1); }
  }
});
stage.addEventListener('pointermove', e => {
  if (e.pointerId !== finger) return; const x = e.clientX, y = e.clientY;
  if (held) { held.x = x; held.y = y; if (Math.hypot(x - held.sx, y - held.sy) > 9) held.moved = true; }
  if (mode === 'work' && job?.pull && !job.key) {
    const { cx, cy } = geo(), P = job.pull, was = -job.side * (P.x - cx) > 0, now = -job.side * (x - cx) > 0;
    if (!was && now) { const cross = P.y + (y - P.y) * ((cx - P.x) / ((x - P.x) || 1)); P.through = Math.abs(cross - cy) < 85; if (P.through) tone(420, .07, 'sine', .1, 620); else $('say').textContent = 'צריך לעבור דרך הטבעת שבאמצע.'; }
    if (!now) P.through = false;
    P.x = x; P.y = y;
  }
});
function up(e) {
  if (e.pointerId !== finger) return; finger = null;
  if (held) { const h = held; held = null; if (!h.moved && mode === 'home') { h.p.hop = 1; tone(500, .14, 'sine', .14, 900); choosePet(h.p); } if (!h.moved && mode === 'net') h.p.hop = 1; }
  if (mode === 'work' && job?.pull && !job.key) {
    const { cx, R } = geo(), P = job.pull, p = -job.side * (P.x - cx) / R;
    if (e.type === 'pointerup' && P.through && p > .15) tie(p); else job.pull = null;
  }
}
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
const isGo = e => (e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button');
addEventListener('keydown', e => {
  if (e.target.matches?.('input')) return;
  if (e.key === 'Escape' && mode !== 'home' && mode !== 'finish') { job = null; show('home'); return; }
  if (mode !== 'work' || !isGo(e) || e.repeat || !job) return; e.preventDefault();
  if (job.stage === 'tips') clip(job.on[0] ? 1 : 0);
  else if (job.stage === 'knot' && !job.pull) { const { cx, cy, R } = geo(); job.pull = { x: cx + job.side * R * .82, y: cy, through: false }; job.key = .001; }
});
addEventListener('keyup', e => {
  if (mode !== 'work' || !isGo(e) || !job?.key) return;
  const { cx, R } = geo(), p = -job.side * (job.pull.x - cx) / R; job.key = 0; if (job.pull.through && p > .15) tie(p); else job.pull = null;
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
  const dt = Math.min(.033, (ms - last) / 1000 || 0), t = calm.matches ? 0 : ms / 1000; last = ms;
  g.setTransform(D, 0, 0, D, 0, 0); g.drawImage(couch, 0, 0, W, H);
  if (mode === 'work' && job) return drawWork(dt, t);
  if (mode === 'finish' && prize) { const p = prize.pet; p.ph += dt; if (held) crawl(p, dt); else chain(p, p.pts.length - 1, 16 * PK()); return petDraw(p, t); }
  if (mode === 'net') return drawNet(dt, t);
  crumbs.forEach(drawCrumb);
  pets.forEach(p => { if (mode === 'home') crawl(p, dt); petDraw(p, t); });
}
resize(); addEventListener('resize', resize);
pets = S.snails.map((d, i) => i ? pet(d) : pet(d, W * .5 + Math.min(W * .3, 150), H * .47, -.35));
if (!S.done) [[.8, .36], [.84, .385]].forEach(([x, y]) => crumbs.push({ x: W * x, y: H * y, r: 6, a: x * 9, s: [1, .7, 1.1, .8, 1.2, .9, .7] }));
soundLabel(); show('home'); if (new URLSearchParams(location.search).has('couch')) openJoin(); requestAnimationFrame(frame);
}
