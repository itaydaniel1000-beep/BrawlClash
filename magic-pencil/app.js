'use strict';
const $ = id => document.getElementById(id);
const cv = $('c'), g = cv.getContext('2d');
const INKS = ['#00a99d', '#ff8a1f', '#e8447a', '#2f6fed'];
const DARK = '#24323a', MAN = 120, LINE = 7, STEP = 14, SAVE = 'magicPencil1';
const touch = matchMedia('(pointer:coarse)').matches;

let W, H, t = 0, ink = INKS[0], tool = 'pen';
let strokes = [];      // {c: color, p: [[x,y]...], box}
let pals = [];         // drawings that became real: {k: kind, c, x, y (bottom), w, h, vx, vy, face, a}
let learned = [];      // drawings the player named
let choice = null, riding = null, reach = 0;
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
    localStorage.setItem(SAVE, JSON.stringify({ stars, learned: learned.map(({ k, c }) => ({ k, c })), pals: pals.map(({ k, c, x, y, w, h, face, name, shape }) => ({ k, c, x, y, w, h, face, name, shape })), strokes: strokes.map(s => ({ c: s.c, p: s.p.map(a => a.map(Math.round)) })) }));
  } catch (e) { /* storage full or blocked: the game still works */ }
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE));
    if (d) { stars = d.stars | 0; strokes = d.strokes.map(measure); pals = (d.pals || []).filter(p => THINGS[p.k]).map(p => ({ ...p, vx: 0, vy: 0, a: 0 })); learned = d.learned || []; }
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
  if (linesToo) for (const p of pals) {
    const y = p.y - p.h;
    if (THINGS[p.k].top && Math.abs(x - p.x) < p.w * .46 && y >= from && y <= to && (best === null || y < best)) best = y;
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
  strokes.push(s); remember(() => strokes = strokes.filter(a => a !== s)); save();
}
/* ---------- a drawing becomes the thing ---------- */
const gapTo = (s, x, y) => s.p.reduce((m, q) => Math.min(m, Math.hypot(q[0] - x, q[1] - y)), 1e9);
const touching = (a, b) => a.box[0] - 25 < b.box[2] && b.box[0] - 25 < a.box[2] && a.box[1] - 25 < b.box[3] && b.box[1] - 25 < a.box[3]
  && (a.p.some(q => gapTo(b, ...q) < 25) || inside(a, b) || inside(b, a));
const inside = (a, b) => a.box[0] > b.box[0] && a.box[1] > b.box[1] && a.box[2] < b.box[2] && a.box[3] < b.box[3];
const palAt = (x, y) => pals.findLast(p => Math.abs(p.x - x) < p.w / 2 + 8 && y < p.y + 8 && y > p.y - p.h - 8);
function bringToLife() {
  const [x, y] = world();
  const old = palAt(x, y);
  let seed = strokes.findLast(s => gapTo(s, x, y) < 25);
  if (!seed && old) return showChoice(old, old.guess || ['dog', 'car', 'house', 'tree', 'bird', 'ball']);
  seed ||= strokes.findLast(s => x > s.box[0] && x < s.box[2] && y > s.box[1] && y < s.box[3]);
  if (!seed) return hint('לחצו על ציור כדי להפוך אותו לדבר אמיתי.');
  const group = [seed];
  for (const a of group) for (const b of strokes) if (!group.includes(b) && touching(a, b)) group.push(b);
  const lim = (i, f) => f(...group.map(s => s.box[i]));
  const x0 = lim(0, Math.min), y0 = lim(1, Math.min), w = lim(2, Math.max) - x0, h = lim(3, Math.max) - y0;
  if (Math.max(w, h) < 20) return hint('הציור קטן מדי. ציירו אותו גדול יותר.');
  const lines = group.map(s => s.p), guess = recognize(lines, learned);
  const p = { k: guess[0], guess, lines, c: seed.c, x: x0 + w / 2, y: y0 + h, w: Math.max(w, 24), h: Math.max(h, 24), vx: 0, vy: 0, a: 0, face: 1, ground: false };
  const every = Math.ceil(lines.flat().length / 200);
  p.shape = lines.map(l => l.filter((_, i) => i % every === 0 || i === l.length - 1).map(q => [Math.round((q[0] - p.x) / p.w * 1000) / 10, Math.round((q[1] - p.y) / p.h * 1000) / 10]));
  p.w0 = p.w; p.h0 = p.h; fit(p);
  strokes = strokes.filter(s => !group.includes(s)); pals.push(p);
  burst(p.x, p.y - p.h / 2, p.c); save();
  remember(() => { pals = pals.filter(a => a !== p); if (riding === p) riding = null; if (choice === p) hideChoice(); strokes.push(...group); });
  showChoice(p, guess);
}
function fit(p) {
  p.w = p.w0 ||= p.w; p.h = p.h0 ||= p.h;
  if (p.k === 'ball') p.w = p.h = (p.w + p.h) / 2;
  const img = THINGS[p.k].emoji && sprite(p.k);
  if (img) { const size = Math.max(p.w, p.h, 40) / Math.max(img.width, img.height); p.w = img.width * size; p.h = img.height * size; }
}
function hideChoice() { choice = null; $('choice').hidden = true; $('name').value = ''; $('name').blur(); }
function become(p, k, name) {
  if (riding === p) riding = null;
  p.k = k; p.name = name; p.a = 0; fit(p); burst(p.x, p.y - p.h / 2, p.c);
  if (p.lines && k !== 'own') { // remember this drawing, so the next one like it is recognized
    learned = learned.filter(l => l.of !== p.lines); learned.push({ k, c: cloudOf(p.lines).map(q => q.map(v => +v.toFixed(3))), of: p.lines });
    if (learned.length > 40) learned.shift();
  }
  save(); hideChoice();
}
function showChoice(p, order) {
  choice = p; $('choice').hidden = false; $('name').value = '';
  $('what').textContent = `זה ${p.name || THINGS[p.k].he}! ציירתם משהו אחר?`;
  const chip = (text, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = f; return b; };
  const list = () => {
    const q = $('name').value.trim(), all = Object.keys(THINGS).filter(k => k !== 'own');
    const rank = k => { const h = THINGS[k].he; return h === q ? 0 : h.startsWith(q) ? 1 : 2; };
    const found = (q ? all.filter(k => THINGS[k].he.includes(q)).sort((a, b) => rank(a) - rank(b)) : order.filter(k => k !== p.k)).slice(0, q ? 12 : 6);
    const chips = found.map(k => chip(THINGS[k].he, () => become(p, k)));
    if (q && !found.some(k => THINGS[k].he === q)) chips.push(chip(`הציור שלי: ${q}`, () => become(p, 'own', q)));
    $('kinds').replaceChildren(...chips); $('kinds').scrollLeft = 0;
  };
  list(); wait();
  $('name').oninput = () => { list(); clearTimeout(showChoice.t); };
  $('name').onfocus = () => clearTimeout(showChoice.t);
  $('name').onkeydown = e => { if (e.key === 'Enter') $('kinds').firstChild?.click(); if (e.key === 'Escape') hideChoice(); };
}
function wait() { clearTimeout(showChoice.t); showChoice.t = setTimeout(hideChoice, 9000); }
function erase() {
  const [x, y] = world(), R = 16;
  const hit = s => s.p.some((b, i) => {
    const a = s.p[Math.max(0, i - 1)], dx = b[0] - a[0], dy = b[1] - a[1];
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(a[0] + dx * k - x, a[1] + dy * k - y) < R;
  });
  strokes = strokes.filter(s => !hit(s) || (erasing.s.push(s), false));
  pals = pals.filter(p => !(Math.abs(p.x - x) < p.w / 2 && y < p.y && y > p.y - p.h) || (erasing.p.push(p), false));
  if (!pals.includes(riding)) riding = null;
  if (choice && !pals.includes(choice)) hideChoice();
}
function endErase() {
  const e = erasing; erasing = null;
  if (!e || !(e.s.length + e.p.length)) return;
  remember(() => { strokes.push(...e.s); pals.push(...e.p); }); save();
}
const place = e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; };
cv.addEventListener('pointerdown', e => {
  if (pointerId !== null || (e.button !== 0 && e.button !== 2)) return;
  place(e); $('name').blur();
  if (e.button === 2 || tool === 'live') { bringToLife(); return; }
  pointerId = e.pointerId; cv.setPointerCapture(pointerId);
  if (tool === 'erase') { erasing = { s: [], p: [] }; erase(); return; }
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
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undo(); return; }
  if (e.code === 'KeyE' && !e.repeat) getOn();
  if (MAP[e.code]) { keys[MAP[e.code]] = true; e.preventDefault(); }
});
addEventListener('keyup', e => { if (MAP[e.code]) keys[MAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
for (const b of document.querySelectorAll('#pad [data-k]')) {
  b.onpointerdown = () => keys[b.dataset.k] = true;
  b.onpointerup = b.onpointercancel = b.onpointerleave = () => keys[b.dataset.k] = false;
}
function undo() { const f = history.pop(); if (f) { f(); save(); } }
function pick(name) {
  tool = tool === name ? 'pen' : name;
  for (const id of ['live', 'erase']) $(id).setAttribute('aria-pressed', tool === id);
  hint({ pen: 'חזרתם לציור.', live: 'לחצו על ציור כדי להפוך אותו לדבר אמיתי.', erase: 'גררו על ציור כדי למחוק אותו.' }[tool]);
}
const rideable = () => pals.find(p => THINGS[p.k].ride && Math.abs(p.x - me.x) < p.w / 2 + 35 && me.y > p.y - p.h - 20 && me.y - 130 < p.y);
function getOn() {
  if (riding) { riding.vx = 0; riding = null; me.vy = -6; me.ground = false; return; }
  riding = rideable() || null;
  if (riding) hint({ car: 'נוסעים עם ימינה ושמאלה, יורדים עם E.', air: 'טסים עם כל החצים, יורדים עם E.', balloon: 'הבלון עולה. S מוריד אותו, E עוזב אותו.' }[THINGS[riding.k].go].replace(/E/g, touch ? 'הכפתור' : 'E'));
}
function newPage() {
  const s = strokes, p = pals;
  if (!s.length && !p.length) return;
  strokes = []; pals = []; riding = null; hideChoice(); remember(() => { strokes = s.concat(strokes); pals = p.concat(pals); }); save();
  hint('הדף נקי. "ביטול" מחזיר את הציורים.');
}
// Blur after a click, so that Space jumps and does not press the button again
const click = (b, f) => b.onclick = () => { f(); b.blur(); };
click($('undo'), undo); click($('clear'), newPage); click($('live'), () => pick('live')); click($('erase'), () => pick('erase'));
$('ride').onclick = getOn;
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
function walk(dir) {
  me.vx += (dir * 5 - me.vx) * .2; me.x += me.vx; me.walk += Math.abs(me.vx) * .05;
  if (keys.down && me.ground) me.drop = 12;
  if (me.drop) me.drop--;
  const up = keys.jump && pals.find(p => p.k === 'ladder' && Math.abs(p.x - me.x) < p.w / 2 + 12 && me.y > p.y - p.h + 1 && me.y <= p.y + 6);
  if (up) { me.y = Math.max(up.y - up.h, me.y - 4); me.vy = 0; me.walk += .08; me.ground = false; me.climbed = true; return; }
  if (!keys.jump) me.climbed = false;
  if (keys.jump && me.ground && !me.climbed) { me.vy = -12.5; me.ground = false; }
  fall(me, !me.drop); if (me.ground) me.vy = 0;
}
function ride(dir) {
  const p = riding, go = THINGS[p.k].go, up = (keys.down ? 1 : 0) - (keys.jump ? 1 : 0);
  if (dir) p.face = dir;
  p.vx += (dir * (go === 'balloon' ? 4 : 9) - p.vx) * .08; p.x += p.vx;
  if (go === 'car') { if (keys.jump && p.ground) { p.vy = -11; p.ground = false; } fall(p, !keys.down); if (p.ground) p.vy = 0; }
  else { p.vy += ((go === 'air' ? up * 6 : keys.down ? 3 : -2) - p.vy) * .1; p.y = Math.min(go === 'balloon' ? -MAN + 15 : 0, p.y + p.vy); }
  me.x = p.x; me.y = go === 'balloon' ? p.y + MAN - 15 : p.y - p.h * .3; me.vx = me.vy = 0; me.ground = true;
}
function live(p) {
  const kind = THINGS[p.k].move, dx = me.x - p.x;
  if (kind === 'float') { p.bob = (p.bob || 0) + .03; p.y += Math.cos(p.bob) * .15; p.vy = 0; return; }
  if (kind === 'ball') {
    if (Math.abs(dx) < p.w / 2 + 18 && me.y > p.y - p.h - 10 && me.y - MAN < p.y) { p.vx = -Math.sign(dx || -me.face) * (4 + Math.abs(me.vx)); if (p.ground) p.vy = -7; }
    p.vx *= .992; p.a += p.vx / (p.w / 2);
  } else if (kind === 'walk' || kind === 'swim' || kind === 'fly') {
    p.vx += ((Math.abs(dx) > p.w / 2 + 70 ? Math.sign(dx) * 3.6 : 0) - p.vx) * .1;
    if (Math.abs(p.vx) > .3) p.face = Math.sign(p.vx);
  } else p.vx *= .9;
  p.x += p.vx;
  if (kind === 'swim' || kind === 'fly') { p.y += (Math.min(-10, me.y - (kind === 'fly' ? 150 : 60) + Math.sin(t * .04) * 25) - p.y) * .02; return; }
  const v = p.vy; fall(p, true);
  if (p.ground) { p.vy = kind === 'ball' && v > 3 ? -v * .6 : 0; if (p.vy < 0) p.ground = false; }
}
function step() {
  t++;
  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (dir) me.face = dir;
  reach += ((cur || erasing ? 1 : 0) - reach) * .45;
  if (riding) ride(dir); else walk(dir);
  for (const p of pals) if (p !== riding) live(p);
  const r = !!(riding || rideable());
  if ($('ride').hidden === r) $('ride').hidden = !r;
  if (Math.hypot(star.x - me.x, star.y - me.y + 60) < 68) {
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
// Uri: a grown man with black hair, glasses and a blue shirt
const SKIN = '#f6d3b8', SHIRT = '#2f6fd6', HAIR = '#1d1d22';
function drawMe() {
  g.save(); g.translate(me.x, me.y); g.scale(me.face, 1);
  const s = me.ground ? Math.sin(me.walk * 4) * Math.min(1, Math.abs(me.vx) / 2) * 12 : 5;
  for (const [x, d] of [[-6, s], [6, -s]]) { line(DARK, 14, [x, -48], [x + d, -7]); line('#58616e', 10, [x, -48], [x + d, -7]); line('#7a4a2b', 9, [x + d - 2, -4], [x + d + 7, -4]); }
  line(DARK, 12, [-11, -80], [-17 - s * .4, -52]); line(SHIRT, 8, [-11, -80], [-17 - s * .4, -56]); dot(-17 - s * .4, -50, 5, SKIN);
  g.fillStyle = SHIRT; g.strokeStyle = DARK; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-10, -88); g.lineTo(10, -88); g.quadraticCurveTo(17, -86, 16, -76); g.lineTo(14, -45); g.lineTo(-14, -45); g.lineTo(-16, -76); g.quadraticCurveTo(-17, -86, -10, -88); g.closePath(); g.fill(); g.stroke();
  line('#fff', 2, [3, -84], [3, -48]);
  line(SKIN, 9, [1, -92], [1, -87]);
  g.fillStyle = SKIN; g.strokeStyle = DARK; g.lineWidth = 3; g.beginPath(); g.ellipse(2, -104, 13, 15, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = HAIR;
  g.beginPath(); for (const q of [[-10, -101], [-14, -110], [-11, -118], [-5, -122], [-3, -126], [2, -122], [7, -126], [10, -121], [16, -121], [15, -112], [10, -114], [6, -111], [1, -114], [-4, -111], [-6, -103]]) g.lineTo(...q); g.closePath(); g.fill();
  g.strokeStyle = DARK; g.lineWidth = 2; g.beginPath(); g.arc(7, -98, 4, .3, 2.6); g.stroke();
  for (const x of [3, 11]) { if (t % 210 < 7) line(DARK, 2, [x - 2, -105], [x + 2, -105]); else dot(x, -105, 1.8, DARK); g.strokeStyle = DARK; g.lineWidth = 1.5; g.beginPath(); g.arc(x, -105, 4, 0, 7); g.stroke(); }
  g.restore();
}
// The pen is always in his hand and points at the pointer. While he draws, ink sparks fly from its tip to the line.
function drawArm() {
  const sx = me.x + me.face * 6, sy = me.y - 79, [x, y] = world();
  const a = mouse.on ? Math.atan2(y - sy, x - sx) : me.face > 0 ? .5 : 2.64, PEN = 40;
  const tip = [sx + Math.cos(a) * 72, sy + Math.sin(a) * 72];
  const far = Math.hypot(x - tip[0], y - tip[1]);
  if (reach > .05 && !erasing && mouse.on) for (let d = t * 3 % 16; d < far; d += 16) {
    g.globalAlpha = reach * .6; dot(tip[0] + (x - tip[0]) * d / far, tip[1] + (y - tip[1]) * d / far, 2.5, ink);
  }
  g.globalAlpha = 1;
  const hand = [tip[0] - Math.cos(a) * PEN, tip[1] - Math.sin(a) * PEN];
  const arm = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo((sx + hand[0]) / 2, (sy + hand[1]) / 2 + 8, ...hand); g.stroke(); };
  arm(DARK, 13); arm(SHIRT, 9);
  g.save(); g.translate(...tip); g.rotate(a + Math.PI / 2);
  g.fillStyle = ink; g.beginPath(); g.moveTo(0, 0); g.lineTo(-4, -2 + 12); g.lineTo(4, 10); g.fill();
  g.fillStyle = DARK; g.fillRect(-6, 10, 12, 7);
  g.fillStyle = '#fff'; g.strokeStyle = DARK; g.lineWidth = 2.5; g.fillRect(-6, 17, 12, 36); g.strokeRect(-6, 17, 12, 36);
  g.fillStyle = ink; g.fillRect(-5, 22, 10, 6);
  g.restore();
  dot(...hand, 8.5, DARK); dot(...hand, 6, SKIN);
}
function drawPal(p) {
  const kind = THINGS[p.k], moves = ['walk', 'swim', 'fly', 'drive'].includes(kind.move);
  g.save(); g.translate(p.x, p.y);
  if (kind.move === 'ball') { g.translate(0, -p.h / 2); g.rotate(p.a); g.translate(0, p.h / 2); }
  else if (kind.emoji) { if (moves && sprite(p.k)) g.scale(-(p.face || 1), 1); } // animals and vehicles in emoji look left
  else g.scale(p.face || 1, 1);
  picture(g, p, t); g.restore();
  if (p.name) { g.font = '600 16px Fredoka,sans-serif'; g.textAlign = 'center'; g.fillStyle = DARK; g.fillText(p.name, p.x, p.y - p.h - 12); }
}
function drawPointer() {
  g.strokeStyle = tool === 'pen' ? ink : DARK; g.lineWidth = 2.5; g.beginPath();
  g.arc(mouse.x, mouse.y, erasing || tool === 'erase' ? 16 : 6, 0, 7); g.stroke();
}
function draw() {
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2 - cam.x, H * .68 - cam.y);
  line('#c9d3d8', 3, [cam.x - W, 2], [cam.x + W, 2]);
  for (const s of cur ? [...strokes, cur] : strokes) {
    if (s.box[2] < cam.x - W || s.box[0] > cam.x + W) continue;
    path(s.p); g.strokeStyle = s.c; g.lineWidth = LINE; g.stroke();
  }
  for (const p of pals) if (p !== riding) drawPal(p);
  drawStar(star.x, star.y + Math.sin(t * .05) * 5, 22);
  drawMe(); if (riding) drawPal(riding); drawArm();
  const near = !touch && !riding && rideable();
  if (near) { g.font = '600 18px Fredoka,sans-serif'; g.textAlign = 'center'; g.fillStyle = DARK; g.fillText('E כדי לעלות', near.x, near.y - near.h - 14); }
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
  if (mouse.on && !touch && !cur) drawPointer();
}

let last = 0, acc = 0;
function frame(now) {
  acc = Math.min(acc + now - last, 100); last = now;
  while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
  draw(); requestAnimationFrame(frame);
}
addEventListener('resize', resize);
resize(); load(); newStar(); $('n').textContent = stars;
hint(touch ? 'ציירו עם האצבע, ואז בחרו "להחיות" ולחצו על הציור.' : 'לחיצה שמאלית מציירת, לחיצה ימנית על ציור הופכת אותו לדבר אמיתי. הולכים עם A ו-D, קופצים עם רווח, יורדים מקו עם S.', 12000);
requestAnimationFrame(frame);
