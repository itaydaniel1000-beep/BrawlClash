'use strict';
/* בום! כל לחיצה מפעילה אפקט אחר. האפקטים יוצאים משקית מעורבבת,
   כך שאף אפקט לא חוזר לפני שראו את כולם. להוספת אפקט: עוד שורה ב-FX. */

const $ = id => document.getElementById(id);
const canvas = $('stage');
let ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
let W = 0, H = 0, U = 0, DPR = 1;

/* ---------- עזרים ---------- */
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i, n));
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const out = t => 1 - (1 - clamp(t)) ** 3;
const back = t => { t = clamp(t) - 1; return 1 + 2.7 * t ** 3 + 1.7 * t ** 2; };
const fade = (t, from = .75) => 1 - clamp((t - from) / (1 - from));
const shuffle = a => { for (let i = a.length; i > 1;) { const j = Math.random() * i-- | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dot = (x, y, r) => { if (r > 0) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); } };
const at = (x, y, rot, scale, f) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale); f(); ctx.restore(); };
const line = pts => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); };
const star = (r, inner, n) => { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI - Math.PI / 2, q = i % 2 ? r * inner : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.closePath(); };

/* ---------- צבעים ---------- */
const PALETTES = [
  { bg: '#ffd23f', ink: '#1d1a3a', c: ['#ef3e36', '#1766d6', '#ffffff', '#0b8f6a'] },
  { bg: '#1f2a68', ink: '#ffffff', c: ['#ff7a59', '#ffd23f', '#5fe0c5', '#ff9ed2'] },
  { bg: '#ff8fab', ink: '#3b0a2a', c: ['#ffffff', '#c1121f', '#ffe066', '#2b4cc4'] },
  { bg: '#0b6e4f', ink: '#ffffff', c: ['#ffd23f', '#ff8f6b', '#b8f2e6', '#ffffff'] },
  { bg: '#e8f1f2', ink: '#13293d', c: ['#ff5a36', '#0f7fc0', '#ffb400', '#8a3ffc'] },
  { bg: '#e63922', ink: '#ffffff', c: ['#ffd9a0', '#ffc21a', '#3a0f3d', '#ffffff'] },
  { bg: '#7fd8e8', ink: '#0d2b45', c: ['#ff4d6d', '#ffffff', '#ffd23f', '#234fb8'] }
];
let pal = 0, bg = PALETTES[0].bg;

/* ---------- צליל ---------- */
let ac, master, noiseBuf, soundOn = true;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const note = i => 220 * 2 ** (SCALE[i % SCALE.length] / 12);
function wake() {
  if (!soundOn) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ac) {
    ac = new AC();
    master = ac.createGain(); master.gain.value = .35;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
function env(vol, when, dur) {
  const g = ac.createGain();
  g.gain.setValueAtTime(.0001, when);
  g.gain.exponentialRampToValueAtTime(vol, when + .008);
  g.gain.exponentialRampToValueAtTime(.0001, when + dur);
  g.connect(master); return g;
}
function tone(f, dur = .4, type = 'triangle', to = f, delay = 0, vol = .5) {
  const t = ac.currentTime + delay, o = ac.createOscillator();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(env(vol, t, dur)); o.start(t); o.stop(t + dur + .02);
}
function hiss(dur = .3, from = 4000, to = 300, delay = 0, vol = .5) {
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter();
  s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = .8;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(f); f.connect(env(vol, t, dur)); s.start(t); s.stop(t + dur + .02);
}
const SND = {
  pluck: n => { tone(note(n), .5); tone(note(n + 2), .5, 'sine', note(n + 2), .07); },
  arp: n => { for (let i = 0; i < 5; i++) tone(note(n + i), .3, 'triangle', note(n + i), i * .07, .4); },
  down: n => { for (let i = 0; i < 5; i++) tone(note(9 - i), .3, 'square', note(9 - i), i * .07, .12); },
  boom: () => { tone(150, .6, 'sine', 35, 0, 1); hiss(.4, 1500, 100); },
  zap: () => { hiss(.25, 7000, 700, 0, .8); tone(1400, .25, 'sawtooth', 60, 0, .3); tone(90, .7, 'sine', 30, .1, .8); },
  pop: n => { for (let i = 0; i < 6; i++) tone(300 + rnd(400), .09, 'sine', 900 + rnd(500), i * .09 + rnd(.04), .4); },
  up: () => { tone(180, .7, 'sine', 1300, 0, .4); hiss(.7, 400, 4000, 0, .2); },
  suck: () => { tone(700, 1, 'sine', 40, 0, .6); hiss(1, 3000, 80, 0, .3); },
  glass: () => { hiss(.15, 8000, 5000, 0, .8); for (let i = 0; i < 6; i++) tone(rnd(1800, 4200), .3, 'sine', rnd(1800, 4200), .03 + i * .05, .12); },
  splat: () => { hiss(.2, 900, 200, 0, 1); tone(240, .2, 'sine', 60, 0, .7); },
  sea: () => { hiss(1.8, 300, 1400, 0, .7); },
  rocket: () => { hiss(.6, 800, 3500, 0, .3); tone(120, .6, 'sine', 30, .6, 1); hiss(.5, 3000, 200, .6, .7); },
  steps: () => { for (let i = 0; i < 6; i++) tone(i % 2 ? 330 : 280, .08, 'sine', 180, i * .14, .5); },
  bounce: () => { [0, .5, .85, 1.1, 1.27].forEach((d, i) => tone(200 + i * 50, .14, 'sine', 110, d, .6)); }
};

/* ---------- אפקטים ----------
   make(x, y, c, p) מחזיר draw(t, s): t הוא 0 עד 1, s הוא זמן בשניות. */
const FX = [
  ['קונפטי', 'arp', 2.6, (x, y, c) => {
    const ps = many(110, () => { const a = rnd(TAU), v = rnd(.2, 1.5) * U; return { vx: Math.cos(a) * v, vy: Math.sin(a) * v - U * .7, w: rnd(.025, .05) * U, h: rnd(.014, .026) * U, r: rnd(TAU), q: rnd(-9, 9), c: pick(c), f: rnd(4, 11) }; });
    return (t, s) => { ctx.globalAlpha = fade(t); const d = (1 - Math.exp(-2.2 * s)) / 2.2;
      for (const p of ps) { ctx.fillStyle = p.c; at(x + p.vx * d, y + p.vy * d + U * .28 * s * s, p.r + p.q * s, 1, () => { const h = p.h * Math.cos(p.f * s); ctx.fillRect(-p.w / 2, -h / 2, p.w, h); }); } };
  }],
  ['זיקוקים', 'rocket', 2.6, (x, y, c) => {
    const ps = many(72, i => ({ a: i / 24 * TAU + (i / 24 | 0) * .13, v: [.55, .38, .2][i / 24 | 0] * U, c: c[(i / 24 | 0)] })), sx = x + rnd(-.2, .2) * U;
    return (t, s) => { ctx.lineCap = 'round';
      if (s < .6) { const k = out(s / .6), k0 = out(s / .6 - .18); ctx.strokeStyle = c[1]; ctx.lineWidth = U * .012; line([[sx + (x - sx) * k0, H + (y - H) * k0], [sx + (x - sx) * k, H + (y - H) * k]]); ctx.stroke(); return; }
      const q = s - .6, d = z => 1 - Math.exp(-3 * Math.max(0, z)); ctx.globalAlpha = fade(t, .6); ctx.lineWidth = U * .012;
      for (const p of ps) { const r1 = p.v * d(q), r0 = p.v * d(q - .13), g = U * .1 * q * q, X = Math.cos(p.a), Y = Math.sin(p.a); ctx.strokeStyle = p.c; line([[x + X * r0, y + Y * r0 + g * .8], [x + X * r1, y + Y * r1 + g]]); ctx.stroke(); } };
  }],
  ['צבע חדש', 'up', .8, null], // מטופל ב-flood
  ['ברק', 'zap', .9, (x, y, c) => {
    const bolt = (x0, y0, x1, y1, w) => { const n = 14, pts = many(n + 1, i => { const k = i / n, e = i && i < n ? U * w : 0; return [x0 + (x1 - x0) * k + rnd(-e, e), y0 + (y1 - y0) * k + rnd(-e, e) * .4]; }); return pts; };
    const main = bolt(x + rnd(-.3, .3) * U, -10, x, y, .05), arms = many(5, () => { const p = pick(main.slice(2, 12)); return bolt(p[0], p[1], p[0] + rnd(-.35, .35) * U, p[1] + rnd(.1, .3) * U, .02); });
    const flash = performance.now() - lastFlash > 1000; if (flash) lastFlash = performance.now(); // לא מהבהבים מהר
    const rays = many(12, i => [i / 12 * TAU + rnd(.3), rnd(.08, .2) * U]);
    return (t, s) => { if (flash && !calm.matches && s < .07) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(0, 0, W, H); }
      ctx.globalAlpha = fade(t, .35); ctx.lineJoin = ctx.lineCap = 'round';
      for (const [col, m] of [[PALETTES[pal].ink, 2.1], [c[1], 1]]) { ctx.strokeStyle = col; ctx.lineWidth = U * .017 * m; line(main); ctx.stroke(); ctx.lineWidth = U * .007 * m; arms.forEach(a => { line(a); ctx.stroke(); }); rays.forEach(([a, r]) => { const k = out(t * 3); line([[x + Math.cos(a) * r * k * .4, y + Math.sin(a) * r * k * .4], [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]]); ctx.stroke(); }); } };
  }],
  ['בועות', 'pop', 3, (x, y, c) => {
    const bs = many(26, () => ({ x: rnd(-.2, .2) * U, r: rnd(.015, .075) * U, v: rnd(.2, .5) * U, d: rnd(.5), w: rnd(TAU), end: rnd(1.2, 2.5), c: pick(c) }));
    return (t, s) => { for (const b of bs) { const q = s - b.d; if (q < 0) continue; const X = x + b.x * out(q * 2) + Math.sin(q * 3 + b.w) * U * .02, Y = y - b.v * q; ctx.strokeStyle = ctx.fillStyle = b.c;
      if (q < b.end) { const r = b.r * back(q * 3); if (r <= 0) continue; ctx.globalAlpha = .3; dot(X, Y, r); ctx.globalAlpha = 1; ctx.lineWidth = U * .006; ctx.beginPath(); ctx.arc(X, Y, r, 0, TAU); ctx.stroke(); dot(X - r * .4, Y - r * .4, r * .16); }
      else if (q < b.end + .2) { const k = (q - b.end) / .2; ctx.globalAlpha = 1 - k; ctx.lineWidth = U * .008; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = b.r * (1 + k * .6); line([[X + Math.cos(a) * r, Y + Math.sin(a) * r], [X + Math.cos(a) * r * 1.25, Y + Math.sin(a) * r * 1.25]]); ctx.stroke(); } } } };
  }],
  ['חור שחור', 'suck', 2.4, (x, y, c) => {
    const ps = many(150, () => ({ a: rnd(TAU), r: rnd(.3, .9) * U, d: rnd(.9), z: rnd(.004, .013) * U, c: pick(c) }));
    return (t, s) => { const R = U * .13 * (t < .8 ? back(t * 4) : 1 - out((t - .8) * 5));
      ctx.lineCap = 'round'; for (const p of ps) { const k = clamp((s - p.d) / 1.1); if (!k || k === 1) continue; const f = q => { const r = p.r * (1 - q ** 2), a = p.a + q * q * 5; return [x + Math.cos(a) * r, y + Math.sin(a) * r * .8]; }; ctx.globalAlpha = Math.min(1, k * 5); ctx.strokeStyle = p.c; ctx.lineWidth = p.z; line([f(Math.max(0, k - .06)), f(k - .03 > 0 ? k - .03 : 0), f(k)]); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.fillStyle = c[1]; dot(x, y, R * 1.18); ctx.fillStyle = '#0a0612'; dot(x, y, R); };
  }],
  ['פרח', 'pluck', 2.4, (x, y, c) => {
    const n = 7 + (rnd(5) | 0), r0 = rnd(TAU), R = rnd(.22, .32) * U;
    return (t, s) => { const go = t > .8 ? 1 - out((t - .8) * 5) : 1; at(x, y, r0 + s * .35, go, () => { for (let ring = 0; ring < 3; ring++) { ctx.fillStyle = c[ring]; for (let i = 0; i < n; i++) { const k = back((s - ring * .16 - i * .035) * 2.4), r = R * (1 - ring * .27) * k; if (r <= 0) continue; ctx.save(); ctx.rotate((i + ring * .5) / n * TAU); ctx.beginPath(); ctx.ellipse(r * .55, 0, r * .5, r * 1.7 / n + r * .04, 0, 0, TAU); ctx.fill(); ctx.restore(); } } ctx.fillStyle = c[3]; dot(0, 0, R * .2 * back(s * 3)); }); };
  }],
  ['כתם צבע', 'splat', 3, (x, y, c) => {
    const col = pick(c), n = 22, R = rnd(.11, .16) * U, blob = many(n, i => [i / n * TAU, R * rnd(.75, 1.25)]), drops = many(24, () => ({ a: rnd(TAU), d: rnd(1.2, 3) * R, r: rnd(.03, .18) * R })), drips = many(5, () => ({ x: rnd(-.75, .75) * R, w: rnd(.07, .16) * R, l: rnd(1, 3.4) * R }));
    return (t, s) => { ctx.globalAlpha = fade(t, .8); ctx.fillStyle = ctx.strokeStyle = col; const k = back(s * 6); ctx.beginPath();
      for (let i = 0; i <= n; i++) { const [a, r] = blob[i % n], [b, q] = blob[(i + 1) % n], X = x + Math.cos(a) * r * k, Y = y + Math.sin(a) * r * k, X2 = x + Math.cos(b) * q * k, Y2 = y + Math.sin(b) * q * k; i ? ctx.quadraticCurveTo(X, Y, (X + X2) / 2, (Y + Y2) / 2) : ctx.moveTo((X + X2) / 2, (Y + Y2) / 2); } ctx.fill();
      const e = out(s * 5); drops.forEach(p => dot(x + Math.cos(p.a) * p.d * e, y + Math.sin(p.a) * p.d * e, p.r)); ctx.lineCap = 'round'; const g = out((s - .15) / 2); if (g) drips.forEach(p => { ctx.lineWidth = p.w; line([[x + p.x, y], [x + p.x, y + R * .5 + p.l * g]]); ctx.stroke(); dot(x + p.x, y + R * .5 + p.l * g, p.w * .75); }); };
  }],
  ['זכוכית שבורה', 'glass', 2.4, (x, y, c) => {
    const n = 11, far = Math.hypot(W, H), as = many(n, i => (i + rnd(-.3, .3)) / n * TAU), rs = [0, .09, .22, .42, .75].map(r => many(n, () => r * U * rnd(.8, 1.2))), sh = [];
    for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, P = (a, q) => [Math.cos(as[a]) * rs[q][a], Math.sin(as[a]) * rs[q][a]], p = [P(i, r), P(i, r + 1), P(j, r + 1), P(j, r)], cx = p.reduce((s, v) => s + v[0], 0) / 4, cy = p.reduce((s, v) => s + v[1], 0) / 4; sh.push({ p: p.map(v => [v[0] - cx, v[1] - cy]), cx, cy, d: .35 + r * .12 + rnd(.2), q: rnd(-3, 3), vx: rnd(-.12, .12) * U, c: pick(c), o: rnd(.35, .85), r }); }
    return (t, s) => { for (const p of sh) { if (s < p.r * .03) continue; const q = Math.max(0, s - p.d), Y = y + p.cy + U * 1.1 * q * q; if (Y > H + far * .3) continue; at(x + p.cx + p.vx * q, Y, p.q * q, 1, () => { line(p.p); ctx.closePath(); ctx.globalAlpha = p.o; ctx.fillStyle = p.c; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = U * .004; ctx.stroke(); }); } };
  }],
  ['תמנון', 'down', 3, (x, y, c) => {
    const arms = many(8, i => ({ a: i / 8 * TAU + .2, w: rnd(TAU), l: rnd(.3, .42) * U })), col = c[0];
    return (t, s) => { const k = t > .8 ? 1 - out((t - .8) * 5) : back(s * 1.6), X = x + Math.sin(s * 2) * U * .02; if (k <= 0) return; ctx.fillStyle = col;
      for (const m of arms) for (let i = 0; i < 80; i++) { const q = i / 80, a = m.a + Math.sin(s * 5 - q * 5 + m.w) * .55 * q, r = m.l * q * k; dot(X + Math.cos(a) * r, y + Math.sin(a) * r, U * .032 * (1 - q * .8) * k); }
      dot(X, y, U * .115 * k); for (const e of [-1, 1]) { const ex = X + e * U * .042, shut = s % 1.3 > 1.2; ctx.fillStyle = '#fff'; if (!shut) { dot(ex, y - U * .015, U * .032 * k); ctx.fillStyle = '#16122b'; dot(ex + Math.cos(s * 3) * U * .01, y - U * .015 + Math.sin(s * 3) * U * .01, U * .016 * k); } else ctx.fillRect(ex - U * .028, y - U * .018, U * .056, U * .007); }
      ctx.strokeStyle = '#16122b'; ctx.lineWidth = U * .008; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(X, y + U * .03, U * .025 * k, .2, Math.PI - .2); ctx.stroke(); };
  }],
  ['מערבולת', 'up', 2.2, (x, y, c) => {
    const dir = pick([-1, 1]);
    return (t, s) => { const R = Math.hypot(W, H) * .6 * out(t * 1.2); ctx.globalAlpha = fade(t, .6); at(x, y, dir * s * 3, 1, () => { for (let a = 0; a < 8; a++) { ctx.fillStyle = c[a % 4]; ctx.beginPath(); for (let i = 0; i <= 30; i++) { const q = i / 30, g = a / 8 * TAU - dir * q * 3; ctx.lineTo(Math.cos(g) * R * q, Math.sin(g) * R * q); } for (let i = 30; i >= 0; i--) { const q = i / 30, g = a / 8 * TAU + .4 - dir * q * 3; ctx.lineTo(Math.cos(g) * R * q, Math.sin(g) * R * q); } ctx.fill(); } }); };
  }],
  ['מזרקת אימוג׳ים', 'pop', 2.8, (x, y) => {
    const set = pick([['🍕', '🍔', '🍟', '🍩'], ['😂', '🤪', '😎', '🥳'], ['🐸', '🐙', '🦄', '🐝'], ['⚽', '🏀', '🎾', '🏐'], ['👻', '🎃', '👽', '🤖']]);
    const ps = many(30, i => ({ e: pick(set), vx: rnd(-.45, .45) * U, vy: -rnd(.75, 1.35) * U, d: i * .03, z: rnd(.06, .12) * U, q: rnd(-4, 4) }));
    return (t, s) => { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; for (const p of ps) { const q = s - p.d; if (q < 0) continue; const Y = y + p.vy * q + U * .95 * q * q; if (Y > H + U * .2) continue; ctx.font = `${p.z}px sans-serif`; at(x + p.vx * q, Y, p.q * q, Math.min(1, q * 6), () => ctx.fillText(p.e, 0, 0)); } };
  }],
  ['כדורים קופצים', 'bounce', 4, (x, y, c) => {
    const bs = many(14, () => ({ x, y, vx: rnd(-.7, .7) * U, vy: rnd(-1, .1) * U, r: rnd(.025, .06) * U, c: pick(c), sq: 0 })); let last = 0;
    return (t, s) => { const dt = clamp(s - last, 0, .05); last = s; ctx.globalAlpha = fade(t, .85);
      for (const b of bs) { b.vy += U * 2.4 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.sq *= Math.exp(-9 * dt); if (b.y > H - b.r) { b.y = H - b.r; if (b.vy > U * .15) b.sq = Math.min(.45, b.vy / U * .28); b.vy *= -.78; } if (b.x < b.r || b.x > W - b.r) { b.x = clamp(b.x, b.r, W - b.r); b.vx *= -.9; } ctx.fillStyle = b.c; ctx.beginPath(); ctx.ellipse(b.x, b.y + b.r * b.sq, b.r * (1 + b.sq), b.r * (1 - b.sq), 0, 0, TAU); ctx.fill(); } };
  }],
  ['אדוות', 'pluck', 1.8, (x, y, c) => {
    const n = pick([3, 4, 6, 60]), r0 = rnd(TAU);
    return (t, s) => { for (let i = 0; i < 9; i++) { const k = clamp((s - i * .09) / 1.05); if (!k || k === 1) continue; ctx.strokeStyle = c[i % 4]; ctx.lineWidth = U * .045 * (1 - k); at(x, y, r0 + k * (n < 60 ? 1.3 : 0), 1, () => { ctx.beginPath(); for (let j = 0; j < n; j++) { const a = j / n * TAU, r = U * .85 * out(k); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.stroke(); }); } };
  }],
  ['פיקסלים', 'arp', 1.9, (x, y, c) => {
    const z = Math.max(26, U * .075), cols = Math.ceil(W / z), rows = Math.ceil(H / z), far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)), g = [];
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const X = (i + .5) * z, Y = (j + .5) * z; g.push([X, Y, Math.hypot(X - x, Y - y) / far * 1.1 + rnd(.1), c[(i + j * 3 + (rnd(2) | 0)) % 4]]); }
    return (t, s) => { for (const [X, Y, d, col] of g) { const k = (s - d) / .65; if (k <= 0 || k >= 1) continue; const q = Math.sin(k * Math.PI) * z; ctx.fillStyle = col; ctx.fillRect(X - q / 2, Y - q / 2, q, q); } };
  }],
  ['קומיקס', 'boom', 1.7, (x, y, c) => {
    const w = pick(['בום!', 'פאו!', 'טראח!', 'וואו!', 'זבנג!', 'פלופ!']), r = rnd(-.25, .25), R = U * .3, X = clamp(x, Math.min(R, W / 2), Math.max(W - R, W / 2)), Y = clamp(y, R, H - R);
    return (t, s) => { const k = t > .82 ? 1 - out((t - .82) * 5.6) : back(s * 4.5); if (k <= 0) return; at(X, Y, r + Math.sin(s * 22) * .03 * fade(t, .1), k, () => { ctx.fillStyle = '#16122b'; at(U * .015, U * .02, 0, 1, () => { star(R, .68, 13); ctx.fill(); }); ctx.fillStyle = c[0]; star(R, .68, 13); ctx.fill(); ctx.fillStyle = '#fff'; star(R * .8, .7, 13); ctx.fill(); ctx.font = `900 ${U * .13}px Boom,Arial,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl'; ctx.fillStyle = '#16122b'; ctx.fillText(w, 0, U * .008); }); };
  }],
  ['טיל לירח', 'rocket', 2.4, (x, y, c) => {
    const puffs = many(46, i => ({ k: i / 46, dx: rnd(-.03, .03) * U, r: rnd(.02, .055) * U, c: pick(c) })), tilt = rnd(-.25, .25), L = y + U * .4, pos = q => { const d = L * q * q; return [x + Math.sin(tilt) * d, y - Math.cos(tilt) * d]; };
    return (t, s) => { const q = Math.max(0, s - .4) / 1.1; for (const p of puffs) { const age = q - p.k; if (age <= 0) continue; const [X, Y] = pos(p.k), a = clamp(age * 1.1); ctx.globalAlpha = 1 - a; ctx.fillStyle = p.c; dot(X + p.dx * (1 + age * 4), Y + U * .09 + age * U * .08, p.r * (.5 + age * 1.4)); }
      ctx.globalAlpha = 1; if (q > 1.05) return; const [X, Y] = pos(q), sh = q ? 0 : Math.sin(s * 70) * U * .004; at(X + sh, Y, tilt, U * .0011 * back(s * 4), () => { ctx.fillStyle = '#ffb400'; line([[-22, 70], [0, 120 + rnd(40)], [22, 70]]); ctx.fill(); ctx.fillStyle = c[0]; line([[-30, 25], [-62, 85], [-22, 68]]); ctx.fill(); line([[30, 25], [62, 85], [22, 68]]); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -100); ctx.quadraticCurveTo(60, -20, 26, 72); ctx.lineTo(-26, 72); ctx.quadraticCurveTo(-60, -20, 0, -100); ctx.fill(); ctx.strokeStyle = '#16122b'; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = c[3]; dot(0, -15, 17); ctx.stroke(); }); };
  }],
  ['עץ', 'arp', 3, (x, y, c) => {
    const segs = [], leaves = []; (function grow(X, Y, a, l, d) { const X2 = X + Math.cos(a) * l, Y2 = Y + Math.sin(a) * l; segs.push([X, Y, X2, Y2, d]); if (d === 7) return leaves.push([X2, Y2, rnd(.014, .032) * U, pick(c), rnd(-.1, .1) * U]); grow(X2, Y2, a - rnd(.2, .55), l * rnd(.7, .86), d + 1); grow(X2, Y2, a + rnd(.2, .55), l * rnd(.7, .86), d + 1); })(x, y, -Math.PI / 2, U * .11, 0);
    const ink = PALETTES[pal].ink;
    return (t, s) => { ctx.lineCap = 'round'; ctx.strokeStyle = ink; ctx.globalAlpha = fade(t, .85); for (let d = 0; d < 8; d++) { const k = clamp((s - d * .12) / .16); if (!k) break; ctx.lineWidth = U * .02 * .72 ** d; ctx.beginPath(); for (const g of segs) if (g[4] === d) { ctx.moveTo(g[0], g[1]); ctx.lineTo(g[0] + (g[2] - g[0]) * k, g[1] + (g[3] - g[1]) * k); } ctx.stroke(); }
      leaves.forEach((l, i) => { const q = Math.max(0, s - 1.8 - (i % 9) * .07); ctx.fillStyle = l[3]; dot(l[0] + l[4] * q * 2 + Math.sin(q * 6 + i) * U * .02 * Math.min(1, q), l[1] + U * .45 * q * q, l[2] * back((s - .95 - (i % 7) * .04) * 4)); }); };
  }],
  ['להקת דגים', 'pop', 3, (x, y, c) => {
    const fs = many(34, () => ({ a: rnd(TAU), v: rnd(.25, .6) * U, w: rnd(TAU), z: rnd(.018, .042) * U, b: rnd(-.5, .5), c: pick(c) }));
    return (t, s) => { ctx.globalAlpha = fade(t, .85); for (const f of fs) { const a = f.a + f.b * s + Math.sin(s * 4 + f.w) * .2, d = f.v * s, wag = Math.sin(s * 16 + f.w) * .5; at(x + Math.cos(f.a + f.b * s * .5) * d, y + Math.sin(f.a + f.b * s * .5) * d, a, f.z * Math.min(1, s * 4), () => { ctx.fillStyle = f.c; ctx.beginPath(); ctx.ellipse(0, 0, 1, .5, 0, 0, TAU); ctx.fill(); line([[-.7, 0], [-1.6, -.55 + wag], [-1.6, .55 + wag]]); ctx.fill(); ctx.fillStyle = '#16122b'; dot(.55, -.1, .11); }); } };
  }],
  ['צונאמי', 'sea', 3.2, (x, y, c) => {
    return (t, s) => { const h = Math.sin(clamp(t) * Math.PI) ** .8 * Math.max(H * .3, H - y); for (let i = 0; i < 3; i++) { const top = H - h * (1 - i * .2) + (h < 1 ? 9 : 0); ctx.globalAlpha = [.75, .85, 1][i]; ctx.fillStyle = [c[2], c[1], c[3]][i]; ctx.beginPath(); ctx.moveTo(0, H + 9); for (let X = 0; X <= W + 12; X += 12) ctx.lineTo(X, top + Math.sin(X / U * 7 + s * (3 + i) * (i % 2 ? -1 : 1) + i * 2) * Math.min(h * .2, U * .035)); ctx.lineTo(W + 12, H + 9); ctx.fill(); } };
  }],
  ['כוכבים נופלים', 'down', 2.4, (x, y, c) => {
    const ps = many(24, i => ({ dx: i ? rnd(-.8, .8) * U : 0, dy: i ? rnd(-.6, .6) * U : 0, d: i * .055, z: rnd(.022, .055) * U * (i ? 1 : 1.5), c: pick(c), q: rnd(-6, 6) }));
    return (t, s) => { for (const p of ps) { const k = (s - p.d) / .45; if (k <= 0 || k > 2.2) continue; const X = x + p.dx, Y = y + p.dy, e = out(k), off = U * .9 * (1 - e), g = clamp(k - 1.2); ctx.fillStyle = p.c; ctx.globalAlpha = (1 - g) * .45; line([[X + off + U * .3 * (1 - e * .95), Y - off - U * .3 * (1 - e * .95)], [X + off - p.z * .5, Y - off - p.z * .5], [X + off + p.z * .5, Y - off + p.z * .5]]); ctx.fill(); ctx.globalAlpha = 1 - g; at(X + off, Y - off, p.q * (1 - e), 1 + g * .8, () => { star(p.z, .45, 5); ctx.fill(); }); } };
  }],
  ['קשת בענן', 'arp', 2.6, (x, y) => {
    const cs = ['#e5383b', '#ff8c1a', '#ffd60a', '#2fb457', '#1c7ed6', '#7b3fe4'], R = U * .4;
    return (t, s) => { const go = clamp((s - 1.8) / .7); ctx.lineWidth = R * .092; cs.forEach((col, i) => { const e = out((s - i * .06) / .8); if (e <= 0 || go >= 1) return; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(x, y, R * (1 - i * .09), Math.PI * (1 + out(go)), Math.PI * (1 + e)); ctx.stroke(); });
      const k = t > .85 ? 1 - out((t - .85) * 7) : back(s * 3); ctx.fillStyle = '#fff'; for (const e of [-1, 1]) { const q = e < 0 ? k : k * back((s - .6) * 3); for (const [a, b, r] of [[0, 0, .085], [-.075, .02, .06], [.075, .02, .06], [.03, -.04, .055]]) dot(x + e * R * .78 + a * U * q, y + b * U * q, r * U * q); } };
  }],
  ['תקלה במסך', 'zap', 1.1, (x, y, c) => {
    let next = 0, bars = [];
    return (t, s) => { if (s >= next) { next = s + (calm.matches ? .3 : .08); bars = many(16, () => ({ y: y + rnd(-.5, .5) * U * (1.1 - t), h: rnd(.008, .07) * U, dx: rnd(-.18, .18) * U * (1 - t), x: rnd(-.2, .7) * W, w: rnd(.1, .6) * W, c: pick(c), solid: Math.random() < .6 })); }
      for (const b of bars) { const sy = clamp(b.y, 0, H - b.h - 1); ctx.drawImage(canvas, 0, sy * DPR, canvas.width, b.h * DPR, b.dx, sy, W, b.h); if (b.solid) { ctx.fillStyle = b.c; ctx.fillRect(b.x, sy, b.w, b.h * .6); } } };
  }],
  ['חתול עבר פה', 'steps', 3.2, (x, y, c) => {
    const a = rnd(TAU), n = 12, st = U * .115, ink = c[pick([0, 1, 3])], ps = many(n, i => { const d = (i - 5) * st, e = i % 2 ? 1 : -1; return [x + Math.cos(a) * d - Math.sin(a) * e * U * .045, y + Math.sin(a) * d + Math.cos(a) * e * U * .045, i * .14]; });
    return (t, s) => { ctx.fillStyle = ink; for (const [X, Y, d] of ps) { const q = s - d; if (q < 0) continue; ctx.globalAlpha = 1 - clamp((q - 1.1) / .6); at(X, Y, a + Math.PI / 2, U * .036 * back(q * 6), () => { ctx.beginPath(); ctx.ellipse(0, .25, .8, .65, 0, 0, TAU); ctx.fill(); dot(-.95, -.5, .3); dot(-.35, -.95, .33); dot(.35, -.95, .33); dot(.95, -.5, .3); }); } };
  }]
];

/* ---------- הפעלה ---------- */
let lastFlash = -9e9;
let live = [], floods = [], bag = [], clicks = 0, shakeT = 0, prev = 0, raf = 0;
const FLOOD = 2;

function flood(x, y) {
  pal = (pal + 1 + (Math.random() * (PALETTES.length - 1) | 0)) % PALETTES.length;
  floods.push({ x, y, c: PALETTES[pal].bg, t0: performance.now() });
  document.documentElement.style.setProperty('--ink', PALETTES[pal].ink);
}
function run(i, x, y) {
  if (i === FLOOD) return flood(x, y);
  const [, , dur, make] = FX[i];
  live.push({ dur, draw: make(x, y, shuffle([...PALETTES[pal].c]), pal), t0: performance.now() });
  if (live.length > 24) live.shift();
}
function boom(x, y) {
  wake();
  clicks++;
  $('hint').classList.add('gone');
  let name, snd;
  if (clicks % (FX.length + 1) === 0) { // אחרי שראו את כולם: הפתעה
    name = 'הכול ביחד!'; snd = 'boom'; flood(x, y);
    ['זיקוקים', 'קונפטי', 'אדוות', 'מזרקת אימוג׳ים', 'כוכבים נופלים'].forEach(n => run(FX.findIndex(f => f[0] === n), rnd(.2, .8) * W, rnd(.2, .6) * H));
  } else {
    if (!bag.length) bag = shuffle(FX.map((_, i) => i));
    const i = bag.pop(); [name, snd] = FX[i]; run(i, x, y);
  }
  if (snd === 'boom' || snd === 'zap' || snd === 'glass') shakeT = 1;
  if (ac && soundOn) SND[snd](clicks * 3 % 5);
  if (navigator.vibrate) navigator.vibrate(12);
  if (mode !== 'aim') show(name, clicks);
  wakeFrame();
}
function wakeFrame() { if (!raf) { prev = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
  const dt = Math.min(.05, (now - prev) / 1000); prev = now;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalAlpha = 1; ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  if (mode === 'ink') drawInk(now);
  floods = floods.filter(f => {
    const k = (now - f.t0) / 700; ctx.fillStyle = f.c;
    if (k >= 1) { bg = f.c; ctx.fillRect(0, 0, W, H); document.documentElement.style.setProperty('--bg', bg); document.querySelector('[name=theme-color]').content = bg; return false; }
    dot(f.x, f.y, Math.hypot(W, H) * out(k)); return true;
  });
  shakeT = Math.max(0, shakeT - dt * 2.5);
  if (shakeT && !calm.matches) ctx.translate(rnd(-1, 1) * shakeT * U * .018, rnd(-1, 1) * shakeT * U * .018);
  live = live.filter(e => {
    const s = Math.max(0, now - e.t0) / 1000; if (s >= e.dur) return false;
    ctx.save(); e.draw(s / e.dur, s); ctx.restore(); return true;
  });
  raf = live.length || floods.length || shakeT || blobs.length ? requestAnimationFrame(frame) : 0;
}
function paint() { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); if (mode === 'ink') drawInk(performance.now()); }
function resize() {
  DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; U = clamp(Math.min(W, H) * 1.15, 320, 1000);
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  if (mode === 'ink') { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(layer, 0, 0, c.width, c.height); layer.width = c.width; layer.height = c.height; layer.getContext('2d').drawImage(c, 0, 0); }
  paint();
}

/* ---------- מצבי משחק ---------- */
const HINTS = { free: ['לחצו', 'פה'], hold: ['לחצו', 'והחזיקו'], time: ['לחצו', 'הכי מהר'], aim: ['תפסו את', 'המטרה'], ink: ['תשחירו', 'הכול'] };
const ROUND = 10000, LIVES = 3;
let mode = 'free', over = false, endsAt = 0, tick = 0, score = 0, lives = 0, target = null, aimRaf = 0;

function show(text, n) { $('name').textContent = text; $('count').hidden = false; $('count').textContent = n; }
function setLook(b, ink) { const r = document.documentElement.style; r.setProperty('--bg', b); r.setProperty('--ink', ink); document.querySelector('[name=theme-color]').content = b; }
function setMode(m) {
  live = []; floods = []; clearInk();
  document.body.classList.toggle('ink', m === 'ink');
  const look = m === 'ink' ? { bg: '#ffffff', ink: '#000000' } : PALETTES[pal];
  bg = look.bg; setLook(bg, look.ink);
  mode = m; paint(); over = false; clicks = score = endsAt = 0; lives = LIVES; target = null;
  stopHolds(); clearInterval(tick); cancelAnimationFrame(aimRaf);
  setBusy(false);
  for (const id of ['end', 'big', 'target', 'count']) $(id).hidden = true;
  $('name').textContent = '';
  $('hint').replaceChildren(HINTS[m][0], document.createElement('br'), HINTS[m][1]);
  $('hint').className = m === 'free' ? '' : m === 'aim' ? 'long high' : 'long';
  if (m === 'aim') { show(`נשארו ${lives} טעויות`, 0); placeTarget(true); }
}
function best(n, fewer) { // השיא נשמר במכשיר, אם הדפדפן מרשה
  const key = 'boom-best-' + mode; let old = 0;
  try { old = +localStorage.getItem(key) || 0; if (!old || (fewer ? n < old : n > old)) localStorage.setItem(key, n); } catch {}
  return old;
}
function finish(n, text, fewer) {
  over = true; stopHolds(); clearInterval(tick); cancelAnimationFrame(aimRaf);
  $('big').hidden = $('target').hidden = $('count').hidden = true; $('name').textContent = '';
  const old = best(n, fewer); setBusy(false);
  $('endScore').textContent = text;
  $('endBest').textContent = (fewer ? !old || n < old : n > old) ? 'שיא חדש!' : `השיא שלך: ${old}`;
  $('end').hidden = false;
  $('endBoard').hidden = mode !== 'time'; $('nameForm').hidden = true;
  if (mode === 'time' && n) Board.played(n);
  // רגע של המתנה, שלא יילחץ בטעות באמצע רצף לחיצות
  $('again').disabled = true; setTimeout(() => { $('again').disabled = false; if (over && $('nameForm').hidden && !document.querySelector('dialog[open]')) $('again').focus({ preventScroll: true }); }, 800);
}

/* לחיצה ארוכה: כל אצבע יורה אפקטים ומאיצה, גם תוך כדי גרירה */
const holds = new Map();
function startHold(id, x, y) {
  stopHold(id);
  const h = { x, y, wait: 170, timer: 0 }; holds.set(id, h);
  const fire = first => {
    const j = first ? 0 : U * .1;
    boom(clamp(h.x + rnd(-j, j), 0, W), clamp(h.y + rnd(-j, j), 0, H));
    h.wait = Math.max(70, h.wait * .93); h.timer = setTimeout(fire, h.wait);
  };
  fire(true);
}
function stopHold(id) { const h = holds.get(id); if (h) { clearTimeout(h.timer); holds.delete(id); } }
function stopHolds() { [...holds.keys()].forEach(stopHold); }

/* 10 שניות: השעון מתחיל בלחיצה הראשונה */
function tapTime(x, y) {
  if (!endsAt) {
    endsAt = performance.now() + ROUND; $('big').textContent = ROUND / 1000; $('big').hidden = false;
    tick = setInterval(() => { const left = endsAt - performance.now(); if (left <= 0) finish(clicks, `${clicks} לחיצות`); else $('big').textContent = Math.ceil(left / 1000); }, 50);
  }
  if (performance.now() < endsAt) boom(x, y);
}

/* מטרות: המטרה מתכווצת, וכל תפיסה מזרזת את הבאה */
function placeTarget(first) {
  const r = clamp(Math.min(W, H) * .13, 40, 80), top = 24, low = H - 80;
  target = { r, x: first ? W / 2 : rnd(r + 10, W - r - 10), y: first ? H * .66 : rnd(top + r, Math.max(top + r + 1, low - r)), t0: performance.now(), life: first ? Infinity : Math.max(650, 1900 * .96 ** score) };
  const s = $('target').style; s.width = s.height = r * 2 + 'px'; s.fontSize = r / 4 + 'px'; $('target').hidden = false;
  cancelAnimationFrame(aimRaf); aimStep();
}
function aimStep() {
  const k = (performance.now() - target.t0) / target.life;
  if (k >= 1) return miss();
  $('target').style.transform = `translate(${target.x - target.r}px,${target.y - target.r}px) scale(${1 - k * .8})`;
  aimRaf = requestAnimationFrame(aimStep);
}
function miss() {
  lives--; show(lives === 1 ? 'נשארה טעות אחת' : `נשארו ${lives} טעויות`, score);
  if (soundOn && ac) tone(160, .3, 'square', 70, 0, .2);
  if (lives) placeTarget(); else finish(score, score === 1 ? 'מטרה אחת' : `${score} מטרות`);
}
function tapAim(x, y) {
  if (Math.hypot(x - target.x, y - target.y) <= target.r * 1.15) { score++; boom(target.x, target.y); show($('name').textContent, score); placeTarget(); }
  else if (score) { wake(); miss(); } // לפני התפיסה הראשונה לא נענשים
}

/* שחור לבן: כל לחיצה משאירה צורה שחורה, עד שאין יותר לבן */
const layer = document.createElement('canvas'), small = document.createElement('canvas'), GRID = 90;
let blobs = [], lastInk = -1;
const INK = [
  (r, q) => { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; ctx.lineTo(Math.cos(a) * r * (1 + q[i % 40]), Math.sin(a) * r * (1 + q[i % 40])); } ctx.fill(); q.forEach((v, i) => dot(Math.cos(i * 2.4) * r * (1.25 + v * 3), Math.sin(i * 2.4) * r * (1.25 + v * 3), r * Math.abs(v) * .5)); },
  r => dot(0, 0, r * 1.1),
  r => ctx.fillRect(-r, -r, r * 2, r * 2),
  r => { star(r * 1.6, .6, 5); ctx.fill(); },
  r => { star(r * 1.4, .72, 14); ctx.fill(); },
  r => { dot(-r * .45, -r * .3, r * .66); dot(r * .45, -r * .3, r * .66); line([[-r * 1.02, .03 * r], [0, r * 1.3], [r * 1.02, .03 * r], [0, -r * .5]]); ctx.fill(); },
  r => { for (let i = 0; i < 6; i++) dot(Math.cos(i * TAU / 6) * r * .8, Math.sin(i * TAU / 6) * r * .8, r * .52); dot(0, 0, r * .7); }
];
function drawBlob(b, k) { ctx.fillStyle = '#000'; at(b.x, b.y, b.a, k, () => INK[b.i](b.r, b.q)); }
function clearInk() { blobs = []; layer.width = canvas.width; layer.height = canvas.height; small.width = small.height = GRID; }
function onto(c, f) { const keep = ctx; ctx = c.getContext('2d', { willReadFrequently: c === small }); ctx.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); f(); ctx = keep; }
function drawInk(now) { // צורה שסיימה לגדול נשמרת בשכבה, והשאר מצוירות מעליה
  blobs = blobs.filter(b => { if (now - b.t0 < 350) return true; onto(layer, () => drawBlob(b, 1)); return false; });
  ctx.drawImage(layer, 0, 0, W, H);
  blobs.forEach(b => drawBlob(b, Math.max(0, back((now - b.t0) / 350))));
}
function tapInk(x, y) {
  wake(); $('hint').classList.add('gone'); clicks++;
  let i; do i = Math.random() * INK.length | 0; while (i === lastInk);
  lastInk = i;
  const b = { x, y, i, a: rnd(-.5, .5), r: U * rnd(.15, .21), q: many(40, () => rnd(-.13, .13)), t0: performance.now() };
  blobs.push(b);
  if (ac && soundOn) { SND.splat(); tone(note(clicks % 5), .25, 'sine', note(clicks % 5), 0, .3); }
  if (navigator.vibrate) navigator.vibrate(12);
  // כמה שחור כבר יש: מציירים את אותה צורה גם על עותק קטן וסופרים פיקסלים
  let d, n = 0; onto(small, () => { drawBlob(b, 1); d = ctx.getImageData(0, 0, GRID, GRID).data; });
  for (let j = 3; j < d.length; j += 4) if (d[j] > 127) n++;
  const pc = n / GRID ** 2; show(`${Math.min(99, pc * 100 | 0)}% שחור`, clicks);
  wakeFrame();
  if (pc >= .97) { over = true; const c = clicks; setTimeout(() => { if (mode !== 'ink' || !over) return; setLook('#000000', '#ffffff'); finish(c, 'הכול שחור!', true); $('endBest').textContent = `ב-${c} לחיצות. ` + $('endBest').textContent; }, 700); $('name').textContent = '100% שחור'; }
}

function press(x, y, id) {
  if (over) return;
  setBusy(true);
  if (mode === 'hold') startHold(id, x, y);
  else if (mode === 'time') tapTime(x, y);
  else if (mode === 'aim') tapAim(x, y);
  else if (mode === 'ink') tapInk(x, y);
  else boom(x, y);
}
canvas.addEventListener('pointerdown', e => { if (e.button) return; try { canvas.setPointerCapture(e.pointerId); } catch {} press(e.clientX, e.clientY, e.pointerId); });
canvas.addEventListener('pointermove', e => { const h = holds.get(e.pointerId); if (h) { h.x = e.clientX; h.y = e.clientY; } });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, e => stopHold(e.pointerId));
canvas.addEventListener('keyup', () => stopHold('key'));
canvas.addEventListener('blur', () => stopHold('key'));
addEventListener('blur', stopHolds);
document.addEventListener('visibilitychange', () => { if (document.hidden) stopHolds(); });

/* ---------- תפריט ----------
   בזמן משחק הכפתור שקוף ולחיצות עוברות דרכו. הוא חוזר אחרי שנייה וחצי בלי לחיצות,
   ובמצבים עם תוצאה רק כשהסיבוב נגמר. */
let busyTimer = 0;
function setBusy(on) {
  clearTimeout(busyTimer); document.body.classList.toggle('busy', on);
  if (on) busyTimer = setTimeout(function calmDown() { if (holds.size || endsAt || (mode === 'aim' && score)) busyTimer = setTimeout(calmDown, 500); else setBusy(false); }, 1500);
}
const plural = { time: n => `${n} לחיצות`, aim: n => `${n} מטרות`, ink: n => `${n} לחיצות` };
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
function openMenu() {
  if (document.querySelector('dialog[open]')) return;
  stopHolds();
  if (!over && (endsAt || (mode === 'aim' && score))) setMode(mode); // יצאו באמצע סיבוב
  document.querySelectorAll('[data-best]').forEach(e => { const n = +read('boom-best-' + e.dataset.best); e.textContent = n ? 'שיא: ' + plural[e.dataset.best](n) : ''; });
  $('menu').showModal(); $('menu').scrollTop = 0;
}
$('menuBtn').addEventListener('click', openMenu);
addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); openMenu(); } });
$('packs').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) { $('menu').close(); setMode(b.dataset.mode); canvas.focus({ preventScroll: true }); } });
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

/* ---------- לוח המובילים ----------
   בלי שרת משלנו: כל מכשיר משאיר את השיא שלו כהודעה שמורה (MQTT retained) בשרתי
   הודעות ציבוריים, כמו בעולם הפוקימון. שולחים לכולם וקוראים מכולם, כך שאם שרת אחד
   נופל או מתנקה הלוח ממשיך. כל מכשיר שולח שוב את השיא שלו בכל פתיחה של הלוח. */
const ROOT = 'boom-itay-v1';
const BROKERS = new URLSearchParams(location.search).get('mqtt')?.split(',') // לבדיקות
  || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];

/* לקוח MQTT 3.1.1 קטן: מתחבר, שולח הודעות שמורות, קורא את כל מה ששמור תחת sub, ומתנתק */
function mqttTrade(url, pubs, sub) {
  return new Promise((ok, fail) => {
    const enc = new TextEncoder(), dec = new TextDecoder(), got = new Map();
    let ws, buf = new Uint8Array(0), acks = 0, ready = !sub, quiet = 0, done = false;
    try { ws = new WebSocket(url, 'mqtt'); } catch (e) { return fail(e); }
    ws.binaryType = 'arraybuffer';
    const end = (f, v) => { if (done) return; done = true; clearTimeout(limit); clearTimeout(quiet); try { if (ws.readyState === 1) ws.send(new Uint8Array([0xE0, 0])); ws.close(); } catch {} f(v); };
    const limit = setTimeout(() => ready && acks >= pubs.length ? end(ok, got) : end(fail, Error('timeout')), 8000);
    const str = t => { const b = enc.encode(t); return [b.length >> 8, b.length & 255, ...b]; };
    const send = (head, body) => { const len = []; let n = body.length; do { len.push(n % 128 | (n > 127 ? 128 : 0)); n = n >> 7; } while (n); ws.send(new Uint8Array([head, ...len, ...body])); };
    const settle = () => { clearTimeout(quiet); if (ready && acks >= pubs.length) quiet = setTimeout(() => end(ok, got), sub ? 700 : 0); };
    ws.onerror = ws.onclose = () => end(fail, Error('net'));
    ws.onopen = () => send(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str('boom' + Math.random().toString(36).slice(2, 14))]);
    ws.onmessage = e => {
      const more = new Uint8Array(e.data), all = new Uint8Array(buf.length + more.length); all.set(buf); all.set(more, buf.length); buf = all;
      while (!done && buf.length > 1) {
        let len = 0, k = 1, shift = 0, b;
        do { if (k >= buf.length) return; b = buf[k++]; len += (b & 127) << shift; shift += 7; } while (b & 128);
        if (buf.length < k + len) return;
        const type = buf[0] >> 4, qos = buf[0] >> 1 & 3, body = buf.slice(k, k + len); buf = buf.slice(k + len);
        if (type === 2) { // CONNACK
          if (body[1]) return end(fail, Error('refused'));
          pubs.forEach(([topic, msg], i) => send(0x33, [...str(topic), 0, i + 1, ...enc.encode(msg)]));
          if (sub) send(0x82, [0, 99, ...str(sub), 0]);
        } else if (type === 4) acks++;
        else if (type === 9) { if (body[2] === 128) return end(fail, Error('refused')); ready = true; }
        else if (type === 3) { const n = body[0] << 8 | body[1], at = 2 + n + (qos ? 2 : 0); got.set(dec.decode(body.slice(2, 2 + n)), dec.decode(body.slice(at))); }
        settle();
      }
    };
  });
}

const Board = (() => {
  const MAX = 400, TOP = 20; // יותר מ-400 לחיצות ב-10 שניות זה לא אמיתי
  let tab = 'day', turn = 0;
  let id = read('boom-id'); if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); write('boom-id', id); }
  const dayOf = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const today = () => dayOf(new Date());
  const path = t => `${ROOT}/${t === 'all' ? 'all' : 'day/' + today()}`;
  const mine = t => t === 'all' ? +read('boom-best-time') || 0 : (([d, n]) => d === today() ? +n : 0)((read('boom-day') || '').split('|'));
  const entry = t => ({ name: read('boom-name'), score: Math.min(MAX, mine(t)) });
  function outbox() {
    if (!read('boom-name')) return [];
    const out = ['all', 'day'].filter(mine).map(t => [`${path(t)}/${id}`, JSON.stringify(entry(t))]);
    const old = read('boom-posted'); // מנקים את השורה של היום הקודם ששיחקנו בו
    if (old && old !== today()) out.push([`${ROOT}/day/${old}/${id}`, '']);
    return out;
  }
  const posted = () => { if (read('boom-name') && mine('day')) write('boom-posted', today()); };
  const sync = () => { const box = outbox(); return Promise.any(BROKERS.map(b => mqttTrade(b, box))).then(posted); };

  function render(t, seen) {
    const all = new Map(seen); if (read('boom-name') && mine(t)) all.set(id, entry(t));
    const list = [...all].sort((a, b) => b[1].score - a[1].score || (a[0] < b[0] ? -1 : 1));
    $('boardMsg').textContent = list.length ? '' : t === 'day' ? 'עוד אין תוצאות היום. שחקו 10 שניות ותהיו ראשונים.' : 'עוד אין תוצאות. שחקו 10 שניות ותהיו ראשונים.';
    $('rows').replaceChildren(...list.flatMap(([k, v], i) => {
      if (i >= TOP && k !== id) return [];
      const li = document.createElement('li'), name = document.createElement('bdi'), n = document.createElement('span');
      name.textContent = v.name; n.textContent = v.score; if (k === id) li.className = 'me';
      li.append(String(i + 1), name, n); return [li];
    }));
  }
  async function load() {
    const my = ++turn, t = tab, base = path(t), seen = new Map(), box = outbox();
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === t));
    $('rows').replaceChildren(); $('retry').hidden = true; $('rename').hidden = !read('boom-name'); $('boardMsg').textContent = 'טוען…';
    let good = 0;
    await Promise.allSettled(BROKERS.map(b => mqttTrade(b, box, base + '/+').then(got => {
      good++; posted(); if (my !== turn) return;
      for (const [topic, msg] of got) {
        const k = topic.slice(base.length + 1); let v; try { v = JSON.parse(msg); } catch { continue; }
        const name = typeof v?.name === 'string' ? v.name.trim().slice(0, 12) : '';
        if (!name || !Number.isInteger(v.score) || v.score < 1 || v.score > MAX) continue;
        if (!(seen.get(k)?.score >= v.score)) seen.set(k, { name, score: v.score });
      }
      render(t, seen);
    })));
    if (my !== turn || good) return;
    const n = mine(t);
    $('boardMsg').textContent = 'הלוח לא נטען. בדקו את החיבור לאינטרנט ונסו שוב.' + (n ? ` השיא שלך במכשיר הזה: ${n}.` : '');
    $('retry').hidden = false;
  }
  function open(t) { tab = t || 'day'; $('menu').close(); if (!$('board').open) $('board').showModal(); load(); }
  function played(n) {
    if (n > mine('day')) write('boom-day', today() + '|' + n);
    if (read('boom-name')) return sync().catch(() => {}); // לא הצליח? יישלח בפתיחה הבאה של הלוח
    askName();
  }
  function askName() { $('nameForm').hidden = false; $('nick').value = read('boom-name') || ''; }
  $('nameForm').addEventListener('submit', e => { e.preventDefault(); const v = $('nick').value.replace(/\s+/g, ' ').trim().slice(0, 12); if (!v) return $('nick').focus(); write('boom-name', v); $('nameForm').hidden = true; $('nick').blur(); open(); });
  $('openBoard').addEventListener('click', () => open()); $('endBoard').addEventListener('click', () => open());
  $('retry').addEventListener('click', load);
  $('rename').addEventListener('click', () => {
    $('board').close(); if (mode !== 'time') setMode('time');
    if (!over) { const n = mine('all'); over = true; $('hint').classList.add('gone'); $('endScore').textContent = 'שינוי כינוי'; $('endBest').textContent = n ? `השיא שלך: ${n}` : ''; $('endBoard').hidden = false; $('again').disabled = false; $('end').hidden = false; }
    askName(); $('nick').focus();
  });
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; load(); } });
  return { played };
})();
$('again').addEventListener('click', () => { setMode(mode); canvas.focus({ preventScroll: true }); });
// אייפון מרשה צליל רק בסוף נגיעה
addEventListener('pointerup', wake); addEventListener('touchend', wake);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); if (mode !== 'aim') press(rnd(.2, .8) * W, rnd(.25, .75) * H, 'key'); } });
$('sound').addEventListener('click', () => {
  soundOn = !soundOn; $('sound').setAttribute('aria-pressed', soundOn); $('sound').textContent = soundOn ? 'צליל פועל' : 'צליל כבוי';
  if (soundOn) wake(); else if (ac) ac.suspend();
});
addEventListener('resize', resize);
resize();
