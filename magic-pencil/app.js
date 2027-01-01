'use strict';
const $ = id => document.getElementById(id);
const cv = $('c'), g = cv.getContext('2d');
const INKS = ['#00a99d', '#ff8a1f', '#e8447a', '#2f6fed'];
const DARK = '#24323a', LINE = 7, STEP = 14, SAVE = 'magicPencil1';
const touch = matchMedia('(pointer:coarse)').matches;

let W, H, t = 0, ink = INKS[0], magic = false;
let strokes = [];      // {c: color, p: [[x,y]...], box}
let pals = [];         // drawings that came alive
let history = [];      // functions that undo the last actions
let cur = null, erasing = null, pointerId = null;
let stars = 0, star = null, sparks = [];
const me = { x: 0, y: 0, vx: 0, vy: 0, face: 1, ground: true, drop: 0, walk: 0 };
const cam = { x: 0, y: 0 }, mouse = { x: 0, y: 0, on: false }, keys = {};

const world = () => [mouse.x - W / 2 + cam.x, mouse.y - H * .68 + cam.y];
function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d;
  g.setTransform(d, 0, 0, d, 0, 0); g.lineCap = g.lineJoin = 'round';
}
function measure(s) {
  const xs = s.p.map(a => a[0]), ys = s.p.map(a => a[1]);
  const lim = (a, f) => a.reduce((m, v) => f(m, v));
  s.box = [lim(xs, Math.min), lim(ys, Math.min), lim(xs, Math.max), lim(ys, Math.max)];
  return s;
}
function save() {
  try {
    localStorage.setItem(SAVE, JSON.stringify({ stars, strokes: strokes.map(s => ({ c: s.c, p: s.p.map(a => a.map(Math.round)) })) }));
  } catch (e) { /* storage full or blocked: the game still works */ }
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE));
    if (d) { stars = d.stars | 0; strokes = d.strokes.map(measure); }
  } catch (e) { strokes = []; }
}
function hint(text, ms = 5000) {
  $('hint').textContent = text; $('hint').style.opacity = 1;
  clearTimeout(hint.t); hint.t = setTimeout(() => $('hint').style.opacity = 0, ms);
}
function remember(f) { history.push(f); if (history.length > 60) history.shift(); }

// Highest walkable line at x between y=from and y=to (y grows downwards, the page floor is 0)
function floorAt(x, from, to, linesToo = true) {
  let best = to >= 0 ? 0 : null;
  if (linesToo) for (const s of cur ? [...strokes, cur] : strokes) {
    const b = s.box;
    if (x < b[0] || x > b[2] || b[3] < from || b[1] > to) continue;
    for (let i = 1; i < s.p.length; i++) {
      const [ax, ay] = s.p[i - 1], [bx, by] = s.p[i];
      if (ax === bx || x < Math.min(ax, bx) || x > Math.max(ax, bx)) continue;
      const y = ay + (by - ay) * (x - ax) / (bx - ax);
      if (y >= from && y <= to && (best === null || y < best)) best = y;
    }
  }
  return best;
}

/* ---------- drawing ---------- */
function addPoint() {
  const [x, y] = world(), p = [x, Math.min(y, 0)], last = cur.p[cur.p.length - 1];
  if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 4) return;
  cur.p.push(p);
  const b = cur.box;
  cur.box = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])];
}
function endStroke() {
  const s = cur; cur = null;
  if (!s) return;
  if (s.p.length < 2) s.p.push([s.p[0][0] + 1, s.p[0][1]]);
  measure(s);
  const pal = magic && comeAlive(s);
  if (pal) {
    pals.push(pal); burst(pal.x, pal.y - pal.h / 2, s.c);
    remember(() => pals = pals.filter(a => a !== pal));
  } else {
    if (magic) hint('כדי שציור יתעורר לחיים, סגרו אותו: סיימו איפה שהתחלתם.');
    strokes.push(s); remember(() => strokes = strokes.filter(a => a !== s)); save();
  }
}
function comeAlive(s) {
  const a = s.p[0], z = s.p[s.p.length - 1], w = s.box[2] - s.box[0], h = s.box[3] - s.box[1];
  if (Math.min(w, h) < 24 || Math.hypot(a[0] - z[0], a[1] - z[1]) > Math.max(30, (w + h) * .2)) return null;
  const x = (s.box[0] + s.box[2]) / 2, y = (s.box[1] + s.box[3]) / 2;
  const radii = s.p.map(q => Math.hypot(q[0] - x, q[1] - y)), r = radii.reduce((m, v) => m + v) / radii.length;
  const spread = Math.sqrt(radii.reduce((m, v) => m + (v - r) ** 2, 0) / radii.length) / r;
  const ball = spread < .1;
  return { ball, c: s.c, p: s.p.map(q => [q[0] - x, q[1] - y]), w, h: ball ? r * 2 : h, r, x, y: y + (ball ? r : h / 2), vx: 0, vy: 0, a: 0, ground: false };
}
function erase() {
  const [x, y] = world(), R = 16;
  const hit = s => s.p.some((b, i) => {
    const a = s.p[Math.max(0, i - 1)], dx = b[0] - a[0], dy = b[1] - a[1];
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(a[0] + dx * k - x, a[1] + dy * k - y) < R;
  });
  strokes = strokes.filter(s => !hit(s) || (erasing.s.push(s), false));
  pals = pals.filter(p => !(Math.abs(p.x - x) < p.w / 2 && y < p.y && y > p.y - p.h) || (erasing.p.push(p), false));
}
function endErase() {
  const e = erasing; erasing = null;
  if (!e || !(e.s.length + e.p.length)) return;
  remember(() => { strokes.push(...e.s); pals.push(...e.p); }); save();
}
const place = e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; };
cv.addEventListener('pointerdown', e => {
  if (pointerId !== null || (e.button !== 0 && e.button !== 2)) return;
  pointerId = e.pointerId; cv.setPointerCapture(pointerId); place(e);
  if (e.button === 2) { erasing = { s: [], p: [] }; erase(); return; }
  const [x, y] = world(), q = Math.min(y, 0);
  cur = { c: ink, p: [[x, q]], box: [x, q, x, q] };
});
cv.addEventListener('pointermove', e => {
  if (pointerId !== null && e.pointerId !== pointerId) return;
  for (const q of e.getCoalescedEvents?.() || []) { place(q); if (cur) addPoint(); }
  place(e); if (cur) addPoint(); if (erasing) erase();
});
const up = e => { if (e.pointerId !== pointerId) return; pointerId = null; endStroke(); endErase(); };
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- controls ---------- */
const MAP = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'jump', ArrowUp: 'jump', Space: 'jump', KeyS: 'down', ArrowDown: 'down' };
addEventListener('keydown', e => {
  if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undo(); return; }
  if (e.code === 'KeyM' && !e.repeat) toggleMagic();
  if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
});
addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
for (const b of document.querySelectorAll('#pad button')) {
  b.onpointerdown = () => keys[b.dataset.k] = true;
  b.onpointerup = b.onpointercancel = b.onpointerleave = () => keys[b.dataset.k] = false;
}
function undo() { const f = history.pop(); if (f) { f(); save(); } }
function toggleMagic() {
  magic = !magic; $('magic').setAttribute('aria-pressed', magic);
  hint(magic ? 'ציור סגור מתעורר לחיים: עיגול הופך לכדור, וכל צורה אחרת הופכת לחבר שהולך אחריכם.' : 'הקווים נשארים במקום, ואפשר לטפס עליהם.');
}
function newPage() {
  const s = strokes, p = pals;
  if (!s.length && !p.length) return;
  strokes = []; pals = []; remember(() => { strokes = s.concat(strokes); pals = p.concat(pals); }); save();
  hint('הדף נקי. "ביטול" מחזיר את הציורים.');
}
// Blur after a click, so that Space jumps and does not press the button again
const click = (b, f) => b.onclick = () => { f(); b.blur(); };
click($('undo'), undo); click($('clear'), newPage); click($('magic'), toggleMagic);
INKS.forEach((c, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.style.setProperty('--ink', c);
  b.setAttribute('aria-label', ['טורקיז', 'כתום', 'ורוד', 'כחול'][i]); b.setAttribute('aria-pressed', !i);
  click(b, () => { ink = c; for (const o of $('inks').children) o.setAttribute('aria-pressed', o === b); });
  $('inks').append(b);
});

/* ---------- world ---------- */
function newStar() {
  const side = Math.random() < .5 ? -1 : 1;
  star = { x: me.x + side * (220 + Math.random() * 380), y: -(210 + Math.random() * 260) };
}
function burst(x, y, c) {
  for (let i = 0; i < 18; i++) sparks.push({ x, y, c, vx: (Math.random() - .5) * 9, vy: -Math.random() * 8, l: 40 });
}
function fall(o, linesToo) {
  const from = o.y, was = o.ground;
  o.vy = Math.min(o.vy + .6, 18); o.ground = false;
  if (o.vy < 0) { o.y += o.vy; return; }
  const f = floorAt(o.x, from - STEP, Math.max(from + o.vy, was ? from + STEP : from), linesToo);
  if (f === null) o.y += o.vy; else { o.y = f; o.ground = true; }
}
function step() {
  t++;
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  me.vx += (dir * 5 - me.vx) * .2; if (dir) me.face = dir;
  me.x += me.vx; me.walk += Math.abs(me.vx) * .05;
  if (keys.down && me.ground) me.drop = 12;
  if (me.drop) me.drop--;
  if (keys.jump && me.ground) { me.vy = -12.5; me.ground = false; }
  fall(me, !me.drop); if (me.ground) me.vy = 0;

  for (const p of pals) {
    const dx = me.x - p.x, near = Math.abs(dx) < p.w / 2 + 20 && me.y > p.y - p.h - 10 && me.y - 80 < p.y;
    if (p.ball) {
      if (near) { p.vx = -Math.sign(dx || -me.face) * (4 + Math.abs(me.vx)); if (p.ground) p.vy = -7; }
      p.vx *= .992; p.a += p.vx / p.r;
    } else {
      p.vx += ((Math.abs(dx) > p.w / 2 + 70 ? Math.sign(dx) * 3.4 : 0) - p.vx) * .1;
      if (p.ground && Math.abs(p.vx) > 1) p.vy = -4;
    }
    p.x += p.vx;
    const v = p.vy; fall(p, true);
    if (p.ground) p.vy = p.ball && v > 3 ? -v * .6 : 0;
    if (p.vy < 0) p.ground = false;
  }
  if (Math.hypot(star.x - me.x, star.y - me.y + 45) < 58) {
    stars++; burst(star.x, star.y, '#ffc02e'); newStar(); save(); $('n').textContent = stars;
  }
  for (const s of sparks) { s.x += s.vx; s.y += s.vy; s.vy += .3; s.l--; }
  sparks = sparks.filter(s => s.l > 0);
  // The page holds still while you draw, unless you walk
  cam.x += (me.x - cam.x) * .1; cam.y += (Math.min(0, me.y + 60) - cam.y) * .1;
  if (cur) addPoint(); if (erasing) erase();
}

/* ---------- picture ---------- */
function path(p, close) {
  g.beginPath(); g.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  g.lineTo(...p[p.length - 1]); if (close) g.closePath();
}
function dot(x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function line(c, w, ...p) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(q => g.lineTo(...q)); g.stroke(); }
function drawStar(x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .5 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath(); g.fillStyle = '#ffc02e'; g.fill(); g.strokeStyle = '#d98a00'; g.lineWidth = 3; g.stroke();
}
// Kashkush: a small furry ink creature in a yellow raincoat, with two antennae
function drawMe() {
  g.save(); g.translate(me.x, me.y); g.scale(me.face, 1);
  const s = me.ground ? Math.sin(me.walk * 4) * Math.min(1, Math.abs(me.vx) / 2) * 9 : 6;
  line('#3c4f8f', 9, [-8, -20], [-8 + s, -4]); line('#3c4f8f', 9, [8, -20], [8 - s, -4]);
  line('#e2483d', 9, [-9 + s, -4], [-2 + s, -4]); line('#e2483d', 9, [7 - s, -4], [14 - s, -4]);
  g.fillStyle = '#ffd23e'; g.strokeStyle = DARK; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-12, -48); g.lineTo(12, -48); g.lineTo(21, -16); g.lineTo(-21, -16); g.closePath(); g.fill(); g.stroke();
  dot(3, -38, 2.2, DARK); dot(4, -27, 2.2, DARK);
  const bob = Math.sin(t * .08) * 2;
  line(DARK, 3, [-8, -82], [-15, -100 + bob]); line(DARK, 3, [8, -82], [15, -100 - bob]);
  dot(-15, -101 + bob, 5, '#ff8a1f'); dot(15, -101 - bob, 5, '#ff8a1f');
  g.fillStyle = '#5f78c9'; g.beginPath();
  for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2, r = i % 2 ? 24 : 21; g.lineTo(Math.cos(a) * r, -65 + Math.sin(a) * r * .9); }
  g.closePath(); g.fill(); g.strokeStyle = DARK; g.lineWidth = 3; g.stroke();
  const shut = t % 210 < 7;
  for (const x of [1, 15]) if (shut) line(DARK, 3, [x - 4, -67], [x + 4, -67]); else { dot(x, -67, 6, '#fff'); dot(x + 1.5, -67, 3, DARK); }
  g.beginPath(); g.arc(8, -58, 5, .2, 2.9); g.stroke();
  g.restore();
  // The arm points to the pen
  const [x, y] = world(), a = mouse.on ? Math.atan2(y - me.y + 40, x - me.x) : .6;
  line('#ffd23e', 9, [me.x, me.y - 40], [me.x + Math.cos(a) * 24, me.y - 40 + Math.sin(a) * 24]);
  dot(me.x + Math.cos(a) * 27, me.y - 40 + Math.sin(a) * 27, 5.5, '#5f78c9');
}
function drawPal(p) {
  g.save(); g.translate(p.x, p.y - (p.ball ? p.r : p.h / 2)); if (p.ball) g.rotate(p.a);
  path(p.p, true); g.globalAlpha = .22; g.fillStyle = p.c; g.fill(); g.globalAlpha = 1;
  g.strokeStyle = p.c; g.lineWidth = LINE; g.stroke();
  if (!p.ball) {
    const e = Math.max(4, Math.min(p.w, p.h) * .1), look = Math.sign(me.x - p.x) * e * .3;
    for (const k of [-1, 1]) { dot(k * e * 1.4, -e * .5, e, '#fff'); g.strokeStyle = DARK; g.lineWidth = 2; g.stroke(); dot(k * e * 1.4 + look, -e * .5, e * .5, DARK); }
    g.beginPath(); g.arc(0, e * 1.1, e * .8, .2, 2.9); g.stroke();
  }
  g.restore();
}
function drawPen() {
  g.save(); g.translate(mouse.x, mouse.y);
  if (erasing) { g.strokeStyle = DARK; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.stroke(); g.restore(); return; }
  g.rotate(.6); // a chunky marker, tip at the pointer
  g.fillStyle = ink; g.beginPath(); g.moveTo(0, 0); g.lineTo(-6, -14); g.lineTo(6, -14); g.fill();
  g.fillStyle = DARK; g.fillRect(-9, -24, 18, 11);
  g.fillStyle = '#fff'; g.strokeStyle = DARK; g.lineWidth = 3; g.fillRect(-9, -66, 18, 42); g.strokeRect(-9, -66, 18, 42);
  g.fillStyle = ink; g.fillRect(-7.5, -52, 15, 10);
  g.restore();
}
function draw() {
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2 - cam.x, H * .68 - cam.y);
  line('#c9d3d8', 3, [cam.x - W, 2], [cam.x + W, 2]);
  for (const s of cur ? [...strokes, cur] : strokes) {
    if (s.box[2] < cam.x - W || s.box[0] > cam.x + W) continue;
    path(s.p); g.strokeStyle = s.c; g.lineWidth = LINE; g.stroke();
  }
  pals.forEach(drawPal);
  drawStar(star.x, star.y + Math.sin(t * .05) * 5, 22);
  drawMe();
  for (const s of sparks) { g.globalAlpha = s.l / 40; dot(s.x, s.y, 4, s.c); } g.globalAlpha = 1;
  g.restore();
  // An arrow at the edge when the star is off the screen
  const sx = star.x - cam.x + W / 2, sy = star.y - cam.y + H * .68;
  const top = W < 620 ? 145 : 90; // below the buttons
  if (sx < 0 || sx > W || sy < top - 20 || sy > H) {
    const x = Math.max(34, Math.min(W - 34, sx)), y = Math.max(top, Math.min(H - 40, sy)), a = Math.atan2(sy - y, sx - x);
    drawStar(x, y, 12);
    line('#d98a00', 4, [x + Math.cos(a - .5) * 18, y + Math.sin(a - .5) * 18], [x + Math.cos(a) * 26, y + Math.sin(a) * 26], [x + Math.cos(a + .5) * 18, y + Math.sin(a + .5) * 18]);
  }
  if (mouse.on && (!touch || pointerId !== null)) drawPen();
}

let last = 0, acc = 0;
function frame(now) {
  acc = Math.min(acc + now - last, 100); last = now;
  while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
  draw(); requestAnimationFrame(frame);
}
addEventListener('resize', resize);
resize(); load(); newStar(); $('n').textContent = stars;
hint(touch ? 'ציירו עם האצבע, וטפסו על הקווים עד הכוכב.' : 'לחיצה שמאלית מציירת, ימנית מוחקת. הולכים עם A ו-D, קופצים עם רווח, יורדים מקו עם S.', 12000);
requestAnimationFrame(frame);
