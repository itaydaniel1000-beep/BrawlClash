// הציורים: ים של קווי זהב שיוצר את השם, כדי הזמן, והגל שנשבר
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join()})`; };
export const theme = () => { const s = getComputedStyle(document.documentElement), g = k => s.getPropertyValue(k).trim(); return { bg: g('--bg'), gold: g('--gold'), ink: g('--ink') }; };
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const fit = c => { const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); const w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return [x, r.width, r.height]; };

export function loop(canvas, draw, fps = 30) {
  let raf, last = 0, seen = true, dead = false; const t0 = performance.now();
  const io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; }); io.observe(canvas);
  const step = n => { if (dead) return; raf = requestAnimationFrame(step); if (!seen || document.hidden || n - last < 1000 / fps - 2) return; last = n; draw((n - t0) / 1000); };
  raf = requestAnimationFrame(step); return () => { dead = true; cancelAnimationFrame(raf); io.disconnect(); };
}

export function sea(canvas, opt) {
  let mask = null, key = ''; const ptr = { x: -999, y: -999, f: 0 };
  const build = (w, h, word, size, cy) => {
    const c = document.createElement('canvas'), mw = Math.ceil(w / 2), mh = Math.ceil(h / 2); c.width = mw; c.height = mh;
    const x = c.getContext('2d', { willReadFrequently: true }); x.scale(.5, .5); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.direction = 'rtl';
    let fs = Math.min(h * size * 1.25, w * .86); x.font = `400 ${fs}px "Suez One"`; let m = x.measureText(word);
    if (m.width > w * .8) { fs *= w * .8 / m.width; x.font = `400 ${fs}px "Suez One"`; m = x.measureText(word); }
    x.fillText(word, w / 2, h * cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const d = x.getImageData(0, 0, mw, mh).data, a = new Float32Array(mw * mh); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
    return { a, mw, mh };
  };
  const at = (x, y) => { const i = Math.round(x / 2), j = Math.round(y / 2); return i < 0 || j < 0 || i >= mask.mw || j >= mask.mh ? 0 : mask.a[j * mask.mw + i]; };
  const mv = e => { const r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.f = 1; };
  addEventListener('pointermove', mv, { passive: true }); addEventListener('pointerdown', mv, { passive: true });
  const still = calm(); let ph = 0, pt = 0, sm = 0; // storm: כמה הים סוער, 0 עד 1
  const stop = loop(canvas, t => {
    const [x, w, h] = fit(canvas), o = opt(), th = theme(), k = [w, h, o.word, o.size, o.cy, document.fonts.check('20px "Suez One"')].join();
    if (k !== key) { mask = build(w, h, o.word || '', o.size || .5, o.cy || .5); key = k; }
    if (still) t = 9; ptr.f *= .965; sm += ((o.storm || 0) - sm) * .03; ph += Math.min(.1, t - pt) * (1 + sm * 1.1); pt = t; if (still) ph = 9; const big = sm * sm * h * .055 + sm * h * .012;
    const gap = w < 600 ? 5.6 : Math.max(6.6, h / 108), n = Math.ceil(h / gap) + 1, dx = w < 600 ? 2.5 : 3.5;
    x.clearRect(0, 0, w, h);
    const s = ((t * .09) % 1.6) - .3, g = x.createLinearGradient(0, 0, w, h * .35), dark = mix(th.gold, '#5a3410', .42), lite = mix(th.gold, '#fffbe8', .72);
    const st = [[0, dark], [.28, th.gold], [.5, lite], [.72, th.gold], [1, dark]]; for (const [p, c] of st) g.addColorStop(p, c);
    if (s > .02 && s < .98) { g.addColorStop(Math.max(0, s - .02), th.gold); g.addColorStop(s, '#fffdf0'); g.addColorStop(Math.min(1, s + .02), th.gold); }
    x.fillStyle = g;
    const up = new Float32Array(Math.ceil(w / dx) + 3), ww = new Float32Array(up.length);
    for (let i = 0; i < n; i++) {
      const y0 = i * gap; let any = 0;
      for (let j = 0, X = -dx; X <= w + dx; j++, X += dx) {
        const r = Math.max(0, Math.min(1, (t * 1.15 - (1 - X / w) * 1.3 - .25) * 1.4)), e = r * r * (3 - 2 * r);
        const m = (at(X, y0) * 2 + at(X - 2, y0) + at(X + 2, y0) + at(X, y0 - 2) + at(X, y0 + 2)) / 6 * e; if (m > any) any = m;
        const D = Math.hypot(X - ptr.x, y0 - ptr.y), rip = ptr.f * Math.exp(-D * D / 9000) * Math.sin(D * .09 - t * 6) * 5;
        const swell = Math.exp(-(((X / w) - (1.2 - ((t * .16) % 1.5))) ** 2) * 40) * 5;
        up[j] = y0 + Math.sin(X * .0085 + t * .55 + i * .33) * gap * .42 + Math.sin(X * .021 - t * .8 + i * .21) * gap * .2 + rip - swell * (1 - m * .7) + (big ? (Math.sin(X / w * 7.5 + ph * .95 + i * .05) + .5 * Math.sin(X / w * 15 - ph * 1.3 + i * .09)) * big * (o.word ? .22 + .78 * Math.min(1, Math.max(0, Math.abs(y0 / h - (o.cy || .5)) - (o.size || .5) * .55) / .4) : 1) : 0);
        ww[j] = .32 + sm * .42 + m * gap * .4;
      }
      x.globalAlpha = any > .05 ? 1 : .5 + sm * .3; x.beginPath(); let j = 0, X;
      for (X = -dx; X <= w + dx; X += dx, j++) j ? x.lineTo(X, up[j] - ww[j]) : x.moveTo(X, up[j] - ww[j]);
      for (j--, X -= dx; j >= 0; j--, X -= dx) x.lineTo(X, up[j] + ww[j]);
      x.closePath(); x.fill();
    }
    x.globalAlpha = 1; if (sm > .45 && !still) { x.fillStyle = lite; const c = Math.round((sm - .4) * 90); for (let i = 0; i < c; i++) { const a = (t * (.35 + (i % 7) * .05) + i * .377) % 1, X = ((i * 137.5) % 100) / 100 * w + Math.sin(i) * 40 * a, Y = h * (.35 + ((i * 61.8) % 60) / 100) - Math.sin(a * Math.PI) * h * .1 * sm; x.globalAlpha = (1 - a) * .8; x.beginPath(); x.arc(X, Y, 1 + (i % 3) * .8, 0, 7); x.fill(); } x.globalAlpha = 1; }
  });
  return () => { stop(); removeEventListener('pointermove', mv); removeEventListener('pointerdown', mv); };
}

// ארבעה כדי זמן: מפלס הזהב יורד ככל שהרגע מתקרב
export function tide(canvas, get) {
  const lv = [0, 0, 0, 0], still = calm();
  return loop(canvas, t => {
    const [x, w, h] = fit(canvas), th = theme(), { parts, fill, order = [3, 2, 1, 0] } = get(), gap = w * .035, bw = (w - gap * 3) / 4, bh = h - 24;
    x.clearRect(0, 0, w, h);
    ['ימים', 'שעות', 'דקות', 'שניות'].forEach((lab, i) => {
      const c = order.indexOf(i), X = w - (c + 1) * bw - c * gap; /* order: מימין לשמאל, לפי מה שהמנהל סידר */ lv[i] += (fill[i] - lv[i]) * (still ? 1 : .06);
      const arch = () => { x.beginPath(); x.moveTo(X + 1, bh); x.lineTo(X + 1, bw / 2 + 1); x.arc(X + bw / 2, bw / 2 + 1, bw / 2 - 1, Math.PI, 0); x.lineTo(X + bw - 1, bh); x.closePath(); };
      const fs = Math.min(bw * .46, 54), num = c => { x.fillStyle = c; x.font = `400 ${fs}px "Suez One"`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(parts[i]).padStart(2, '0'), X + bw / 2, bh * .6); };
      num(th.ink);
      x.save(); arch(); x.clip();
      const top = bh - lv[i] * (bh - bw * .16);
      for (const [off, al, sp] of [[-4, .35, .9], [0, 1, 1.3]]) {
        x.beginPath(); x.moveTo(X, bh); for (let a = 0; a <= bw; a += 2) x.lineTo(X + a, top + off + Math.sin(a * .085 + (still ? 0 : t * sp) + i * 1.7 + off) * 3.2); x.lineTo(X + bw, bh); x.closePath();
        if (al === 1) { x.save(); x.clip(); const g = x.createLinearGradient(0, top, 0, bh); g.addColorStop(0, mix(th.gold, '#fffbe8', .5)); g.addColorStop(.35, th.gold); g.addColorStop(1, mix(th.gold, '#5a3410', .35)); x.fillStyle = g; x.fillRect(X, 0, bw, bh); num(th.bg); x.restore(); }
        else { x.globalAlpha = al; x.fillStyle = th.gold; x.fill(); x.globalAlpha = 1; }
      }
      x.restore(); arch(); x.lineWidth = 1.2; x.strokeStyle = th.gold; x.stroke();
      x.fillStyle = th.ink; x.font = '600 15px Assistant'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(lab, X + bw / 2, h - 3);
    });
  });
}

// קונפטי וטיפות זהב
export function confetti(canvas, n = 160, from = 'top') {
  if (calm()) return () => {};
  const th = theme(), P = []; const [, w, h] = fit(canvas), C = [th.gold, mix(th.gold, '#ffffff', .6), th.ink, mix(th.gold, '#5a3410', .35), '#5fa8c4'];
  for (let i = 0; i < n; i++) { const b = from === 'burst', a = -Math.PI * (.12 + Math.random() * .76), v = b ? 380 + Math.random() * 720 : 0;
    P.push({ x: b ? w / 2 + (Math.random() - .5) * w * .7 : Math.random() * w, y: b ? h * .52 : -20 - Math.random() * h * .8, vx: b ? Math.cos(a) * v : (Math.random() - .5) * 60, vy: b ? Math.sin(a) * v : 90 + Math.random() * 120, r: Math.random() * 7, s: 4 + Math.random() * 6, w: 1 + Math.random() * 5, c: C[i % C.length], o: i % 3 === 0 }); }
  let p = 0; const stop = loop(canvas, t => { const [x, w, h] = fit(canvas), d = Math.min(.05, t - p); p = t; x.clearRect(0, 0, w, h); let live = 0;
    for (const q of P) { q.vy += (from === 'burst' ? 560 : 40) * d; q.vx *= 1 - .8 * d; if (q.vy > 260) q.vy = 260; q.x += (q.vx + Math.sin(t * 2 + q.r) * 24) * d; q.y += q.vy * d; if (q.y > h + 20) continue; live++;
      x.save(); x.translate(q.x, q.y); x.rotate(q.r + t * q.w); x.fillStyle = q.c; if (q.o) { x.beginPath(); x.arc(0, 0, q.s * .42, 0, 7); x.fill(); } else { x.scale(1, Math.cos(t * q.w * 1.6 + q.r)); x.fillRect(-q.s / 2, -q.s * .3, q.s, q.s * .6); } x.restore(); }
    if (!live) stop(); }, 60);
  return stop;
}

// גל זהב שעולה, מכסה את המסך ונשבר. cover נקרא כשהמסך מכוסה
export function breakWave(canvas, cover, done) {
  if (calm()) { cover(); done(); return () => {}; }
  const th = theme(); let hit = false, conf = null, timer;
  const stop = loop(canvas, t => { const [x, w, h] = fit(canvas); x.clearRect(0, 0, w, h);
    const up = Math.min(1, t / 1.9), e = up * up * (3 - 2 * up), fall = Math.max(0, Math.min(1, (t - 2.25) / .9)), f = fall * fall;
    for (let l = 0; l < 7; l++) { const y = h * 1.12 - e * h * 1.35 + l * h * .035 + f * h * 1.5; x.beginPath(); x.moveTo(0, h * 3); for (let a = 0; a <= w + 8; a += 8) x.lineTo(a, y + Math.sin(a * (.006 + l * .0012) + t * (2.2 + l * .3) + l) * (26 - l * 2) + Math.sin(a * .017 - t * 3) * 7); x.lineTo(w, h * 3); x.closePath();
      x.fillStyle = l % 2 ? mix(th.gold, th.bg, .12 + l * .03) : mix(th.gold, '#fffbe8', .62 - l * .1); x.fill(); }
    if (up === 1 && !hit) { hit = true; cover(); }
    if (fall === 1) { stop(); x.clearRect(0, 0, w, h); conf = confetti(canvas, w < 600 ? 170 : 300, 'burst'); timer = setTimeout(done, 5200); } }, 60);
  return () => { stop(); conf && conf(); clearTimeout(timer); };
}

// מפלס זהב שעולה עם הנענוע של כולם. get() -> 0..1
export function rising(canvas, get) { let lv = 0; return loop(canvas, t => { const [x, w, h] = fit(canvas), th = theme(); lv += (get() - lv) * .05; x.clearRect(0, 0, w, h);
  for (let l = 0; l < 5; l++) { const y = h * (1.02 - lv * .86) + l * h * .022; x.beginPath(); for (let a = 0; a <= w + 8; a += 8) x.lineTo(a, y + Math.sin(a / w * (6 + l) + t * (1.6 + l * .25 + lv) + l * 1.7) * h * (.012 + lv * .03)); x.lineTo(w, h); x.lineTo(0, h); x.closePath(); x.fillStyle = l % 2 ? mix(th.gold, th.bg, .3) : mix(th.gold, '#fffbe8', .4 - l * .1); x.globalAlpha = l < 2 ? .55 : 1; x.fill(); } x.globalAlpha = 1; }, 40); }
// תעודה לאורח: תמונה אחת לשמירה, השם מצויר בגלי זהב
export async function poster(c, { name, title, line, items, foot }) {
  await Promise.all(['400 80px "Suez One"', '700 60px "Bona Nova"', '600 30px Assistant'].map(f => document.fonts.load(f, 'גל 0123')));
  const W = c.width = 1080, H = c.height = 1350, x = c.getContext('2d'), th = theme(), k = document.createElement('canvas'); k.width = W; k.height = H; const m = k.getContext('2d', { willReadFrequently: true }); m.textAlign = 'center'; m.direction = 'rtl'; let fs = 330; do { m.font = `400 ${fs}px "Suez One"`; fs -= 6; } while (m.measureText(name).width > W * .82 && fs > 60); m.fillText(name, W / 2, 545 + fs * .32);
  const d = m.getImageData(0, 0, W, H).data, at = (X, Y) => X < 0 || Y < 0 || X >= W || Y >= H ? 0 : d[(Math.round(Y) * W + Math.round(X)) * 4 + 3] / 255; x.fillStyle = th.bg; x.fillRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 0, W, 300); [[0, mix(th.gold, '#5a3410', .3)], [.3, th.gold], [.5, mix(th.gold, '#fffbe8', .8)], [.7, th.gold], [1, mix(th.gold, '#5a3410', .3)]].forEach(([p, q]) => g.addColorStop(p, q)); x.fillStyle = g;
  for (let y0 = 250; y0 < 800; y0 += 8.4) { const e = Math.sin((y0 - 250) / 550 * Math.PI), up = [], dn = []; for (let X = 0; X <= W; X += 3) { const M = (at(X, y0) + at(X - 2, y0) + at(X + 2, y0)) / 3, y = y0 + Math.sin(X * .009 + y0 * .04) * 5, q = .4 + M * 3.5; up.push([X, y - q]); dn.push([X, y + q]); } x.globalAlpha = .35 + .65 * e; x.beginPath(); for (const [a, b] of up) x.lineTo(a, b); for (const [a, b] of dn.reverse()) x.lineTo(a, b); x.fill(); } x.globalAlpha = 1;
  x.textAlign = 'center'; x.direction = 'rtl'; const T = (t, y, f, col, mw = 900) => { let s = f; do { x.font = `700 ${s}px "Bona Nova"`; s -= 2; } while (x.measureText(t).width > mw && s > 20); x.fillStyle = col; x.fillText(t, W / 2, y); }; T(title, 170, 74, th.ink); T(line, 895, 58, th.ink);
  const cw = 900 / Math.max(1, items.length); items.forEach(([big, small], i) => { const X = W / 2 + ((items.length - 1) / 2 - i) * cw; x.fillStyle = th.gold; x.font = '400 92px "Suez One"'; x.fillText(big, X, 1065); x.fillStyle = th.ink; x.font = '600 33px Assistant'; x.fillText(small, X, 1120); });
  x.strokeStyle = th.gold; x.lineWidth = 3; x.beginPath(); for (let X = 330; X <= 750; X += 4) x.lineTo(X, 1195 + Math.sin((X - 330) / 420 * Math.PI * 8) * 9); x.stroke(); x.font = '600 36px Assistant'; x.fillStyle = th.ink; x.fillText(foot, W / 2, 1275);
}

// מסגרת זהב עם גלים. לתצוגה: border-image של 90x90 שמתחלק לתשע משבצות
export const frameUrl = t => { const d = mix(t.gold, '#5a3410', .3), l = mix(t.gold, '#fffbe8', .55), bg = mix(t.bg, '#000814', .2), wv = (y, c, w) => `<path d='M30 ${y}q7.5 -7 15 0t15 0' fill='none' stroke='${c}' stroke-width='${w}'/>`, side = `<rect x='30' width='30' height='30' fill='${bg}'/><path d='M30 2h30M30 28h30' stroke='${t.gold}' stroke-width='3'/>${wv(12, l, 2.6)}${wv(20, d, 2.6)}`, cor = `<rect width='30' height='30' fill='${bg}'/><path d='M30 2H2v28M30 28h-2v2' fill='none' stroke='${t.gold}' stroke-width='3'/><circle cx='15' cy='15' r='7.5' fill='none' stroke='${t.gold}' stroke-width='2'/><circle cx='15' cy='15' r='3.4' fill='${l}'/>`, g = [0, 90, 180, 270].map(a => `<g transform='rotate(${a} 45 45)'>${side}${cor}</g>`).join('');
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='90' height='90' viewBox='0 0 90 90'>${g}</svg>`)}")`; };
// לשמירה: התמונה עצמה עם המסגרת, השם והתאריך
export async function framePhoto(c, im, { title, foot }) { const th = theme(), r = Math.min(1, 1500 / Math.max(im.width, im.height)), w = Math.round(im.width * r), h = Math.round(im.height * r), b = Math.round(Math.min(w, h) * .075), cap = Math.round(b * 1.9), W = c.width = w + b * 2, H = c.height = h + b * 2 + cap, x = c.getContext('2d'), bg = mix(th.bg, '#000814', .2), l = mix(th.gold, '#fffbe8', .55), d = mix(th.gold, '#5a3410', .3); try { await document.fonts.load('700 40px "Bona Nova"', title); } catch {}
  x.fillStyle = bg; x.fillRect(0, 0, W, H); x.drawImage(im, b, b, w, h); x.strokeStyle = th.gold; x.lineWidth = Math.max(3, b * .09); x.strokeRect(b * .1, b * .1, W - b * .2, H - b * .2); x.strokeRect(b * .93, b * .93, w + b * .14, h + b * .14);
  const wave = (x0, y0, len, a, off, col) => { const n = Math.max(2, Math.round(len / (b * 1.1))), s = len / n; x.save(); x.translate(x0, y0); x.rotate(a); x.beginPath(); for (let i = 0; i <= len; i += 3) x.lineTo(i, off + Math.sin(i / s * Math.PI * 2) * b * .13); x.strokeStyle = col; x.lineWidth = Math.max(2, b * .075); x.stroke(); x.restore(); };
  for (const [o, col] of [[-.13, l], [.13, d]]) { wave(b, b * .5, w, 0, o * b, col); wave(b * .5, b, H - b * 2, Math.PI / 2, o * b, col); wave(W - b * .5, b, H - b * 2, Math.PI / 2, o * b, col); wave(b, H - b * .5, w, 0, o * b, col); }
  for (const X of [b * .5, W - b * .5]) for (const Y of [b * .5, H - b * .5]) { x.beginPath(); x.arc(X, Y, b * .25, 0, 7); x.fillStyle = bg; x.fill(); x.strokeStyle = th.gold; x.lineWidth = b * .06; x.stroke(); x.beginPath(); x.arc(X, Y, b * .11, 0, 7); x.fillStyle = l; x.fill(); }
  x.textAlign = 'center'; x.direction = 'rtl'; const txt = (t, y, px, f, col) => { x.font = f.replace('$', px); const m = x.measureText(t).width; if (m > w * .94) x.font = f.replace('$', px * w * .94 / m); x.fillStyle = col; x.fillText(t, W / 2, y); }; txt(title, b + h + cap * .55, b * .92, '700 $px "Bona Nova",serif', th.gold); txt(foot, b + h + cap * .93, b * .5, '600 $px Assistant,Arial,sans-serif', th.ink); }
