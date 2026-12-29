// הלילה: ירח שמטפס, קרן אור שפוגעת בארמון שבים, והשערים שנפתחים
import { mix, theme, fit, loop, calm } from './sea.js?v=10';
const ez = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
// חלונות הארמון, אחד לכל אורח: [מרכז, תחתית, חצי רוחב, גובה, תור ההדלקה בפתיחה]. הסדר מפוזר כדי שהאור יתפזר בארמון
const WINS = [[0, 6.15, .42, 1.5, 2], [-6.3, 3.6, .36, 1.35, 1], [4.15, 2.3, .42, 1.7, 0], [-2.43, 1.5, .3, 1.25, 0], [6.3, 5.7, .36, 1.35, 3], [-1.5, 6, .36, 1.35, 2], [2.43, 3.9, .3, 1.25, 1], [-6.3, 5.7, .36, 1.35, 3], [6.3, 1.5, .36, 1.35, 0], [0, 9.2, .4, 1.4, 4], [-4.15, 2.3, .42, 1.7, 0], [2.43, 1.5, .3, 1.25, 0], [1.5, 6, .36, 1.35, 2], [-6.3, 1.5, .36, 1.35, 0], [-2.43, 3.9, .3, 1.25, 1], [6.3, 3.6, .36, 1.35, 1]];
// lit: כמה אורחים בפנים. seen: כמה כבר ראו כאן. מי שנכנס אחר כך מקבל רגע משלו: המצלמה מתקרבת לחלון שלו והצל מנופף
// get() -> {p: 0..1 כמה הירח טיפס, q: שניות מרגע הפתיחה או null, hz: גובה האופק}
export function night(canvas, get) {
  let P = null, H0 = null, n0 = null, ev = null; const still = calm();
  return loop(canvas, t => {
    const [x, w, h] = fit(canvas), o = get(), q = o.q ?? -1, th = theme(), g = th.gold, lite = mix(g, '#fffbe8', .72), mid = mix(g, th.bg, .45);
    P = P ?? o.p; H0 = H0 ?? o.hz; P += ((q >= 0 ? Math.max(o.p, ez(0, 1.7, q)) : o.p) - P) * (still ? 1 : q >= 0 ? .16 : .05); H0 += (o.hz - H0) * (still ? 1 : .06); if (q >= 1.75) P = 1; if (still) t = 4;
    const hz = h * H0, bh = Math.min(h * (o.k || .27), w * .52), cx = w / 2, beam = ez(1.7, 2.5, q), glow = ez(2.4, 3.7, q), doors = ez(3.9, 5.5, q), zoom = 1 + ez(4.6, 7.6, q) * 1.5, lum = .25 + P * .75;
    const r = Math.min(w, h) * .068, zy = Math.max(r * 1.6, Math.min(h * .1, hz - bh * 1.62 - r * 1.5)), a = .06 + P * (Math.PI / 2 - .06), mx = cx + Math.cos(a) * Math.min(w * .43, h * .7), my = hz - Math.sin(a) * (hz - zy);
    x.fillStyle = th.bg; x.fillRect(0, 0, w, h); x.save(); const gy = hz - bh * .12; x.translate(cx, gy); x.scale(zoom, zoom); x.translate(-cx, -gy);
    const lit = o.lit || 0; n0 = Math.min(n0 ?? o.seen ?? lit, lit); if (still || q >= 0) { n0 = lit; ev = null; } if (!ev && n0 < lit) { if (lit - n0 > 3) n0 = lit - 3; ev = { i: n0, t }; }
    let near = 0; if (ev) { const e = t - ev.t; if (e > 5.4 || ev.i >= lit) { n0 = Math.min(lit, ev.i + 1); ev = null; o.saw?.(n0); } else near = ez(.3, 1.5, e) * (1 - ez(4.2, 5.4, e)); }
    if (near) { const W = WINS[ev.i % WINS.length], u = bh / 10, Fx = cx + W[0] * u, Fy = hz - (W[1] + W[3] / 2) * u, z = 1 + (h * .34 / (W[3] * u) - 1) * near; x.translate(Fx + (cx - Fx) * near, Fy + (h * .46 - Fy) * near); x.scale(z, z); x.translate(-Fx, -Fy); }
    let G = x.createLinearGradient(0, 0, 0, hz); G.addColorStop(0, mix(th.bg, '#000814', .35)); G.addColorStop(1, mix(th.bg, '#2f6c9c', .12 + lum * .26)); x.fillStyle = G; x.fillRect(-w, -h, w * 3, h + hz);
    for (let i = 0; i < 90; i++) { const X = rnd(i) * w, Y = rnd(i + 200) * hz * .92; if (Math.hypot(X - mx, Y - my) < r * 2.2) continue; x.globalAlpha = (.25 + .6 * rnd(i + 400)) * (.65 + .35 * Math.sin(t * (1 + rnd(i) * 2) + i)); x.fillStyle = i % 5 ? th.ink : lite; const s = (.6 + rnd(i + 600) * 1.3) * (near ? 1 / (1 + near * 4) : 1); x.beginPath(); x.arc(X, Y, s, 0, 7); x.fill(); } x.globalAlpha = 1;
    // ירח
    G = x.createRadialGradient(mx, my, r * .8, mx, my, r * (4 + P * 3)); G.addColorStop(0, `rgba(255,244,208,${.2 + .22 * lum})`); G.addColorStop(1, 'rgba(255,244,208,0)'); x.fillStyle = G; x.fillRect(-w, -h, w * 3, h * 2);
    G = x.createRadialGradient(mx - r * .3, my - r * .35, r * .1, mx, my, r); G.addColorStop(0, '#fffdf1'); G.addColorStop(.7, '#f8ecc6'); G.addColorStop(1, mix(g, '#fff6d8', .55)); x.fillStyle = G; x.beginPath(); x.arc(mx, my, r, 0, 7); x.fill();
    x.save(); x.clip(); x.fillStyle = 'rgba(190,150,80,.17)'; for (const [a, b, c] of [[-.35, -.2, .3], [.25, .1, .22], [-.1, .45, .26], [.42, -.42, .14], [.05, -.55, .12]]) { x.beginPath(); x.arc(mx + a * r, my + b * r, c * r, 0, 7); x.fill(); } x.restore();
    // קרן האור
    const top = hz - bh * 1.5; if (beam > 0) { const e = my + r * .6 + (top - my - r * .6) * beam, W0 = r * .62, W1 = bh * .035; G = x.createLinearGradient(0, my, 0, top); G.addColorStop(0, 'rgba(255,246,214,.9)'); G.addColorStop(1, 'rgba(255,236,180,.75)'); x.fillStyle = G; const wa = W0 + (W1 - W0) * beam; x.beginPath(); x.moveTo(cx - W0, my + r * .5); x.lineTo(cx + W0, my + r * .5); x.lineTo(cx + wa, e); x.lineTo(cx - wa, e); x.closePath(); x.fill(); x.globalAlpha = .16; x.beginPath(); x.moveTo(cx - W0 * 1.5, my); x.lineTo(cx + W0 * 1.5, my); x.lineTo(cx + wa * 4, e); x.lineTo(cx - wa * 4, e); x.closePath(); x.fill(); x.globalAlpha = 1; }
    // הים: קווי זהב, מוארים מתחת לירח
    x.fillStyle = mix(th.bg, '#000814', .25); x.fillRect(-w, hz, w * 3, h * 2); const n = 26 + Math.round(h / 60);
    for (let i = 0; i < n; i++) { const k = i / n, y = hz + 3 + (h - hz) * 1.05 * k ** 1.45, A = .8 + k * 6; x.beginPath(); for (let X = -8; X <= w + 8; X += 7) { const Y = y + Math.sin(X * (.03 - k * .018) + t * (.8 + k * .5) + i * 1.9) * A + Math.sin(X * .008 - t * .4 + i) * A * .7; X < 0 ? x.moveTo(X, Y) : x.lineTo(X, Y); }
      const L = x.createLinearGradient(0, 0, w, 0), c = Math.max(.02, Math.min(.98, (mx + (cx - mx) * Math.max(0, beam)) / w)), sp = .1 + k * .13 + doors * .18, hot = `rgba(255,240,196,${(.35 + .6 * lum) * (1 - k * .35)})`, dim = `rgba(227,183,95,${.2 + .12 * lum})`; L.addColorStop(0, dim); if (c - sp > 0) L.addColorStop(c - sp, dim); L.addColorStop(c, hot); if (c + sp < 1) L.addColorStop(c + sp, dim); L.addColorStop(1, dim); x.strokeStyle = L; x.lineWidth = .7 + k * 1.7 + doors * (1 - k); x.stroke(); }
    palace(x, cx, hz, bh, { th, lite, mid, glow, doors, lum, beam, t, lit: ev ? ev.i : lit, ev: ev && { i: ev.i, on: ez(1.3, 1.9, t - ev.t), wave: ez(1.8, 2.3, t - ev.t) }, thin: 1 / (1 + near * 2.2) });
    x.restore();
    if (doors > 0) { const R = Math.hypot(w, h); G = x.createRadialGradient(cx, gy, 0, cx, gy, R * (.08 + doors * .62)); G.addColorStop(0, `rgba(255,248,220,${.75 * doors})`); G.addColorStop(1, 'rgba(255,232,170,0)'); x.fillStyle = G; x.fillRect(0, 0, w, h); }
  }, 40);
}
function palace(x, cx, base, H, { th, lite, mid, glow, doors, lum, beam, t, lit, ev, thin }) {
  const u = H / 10, wall = mix(th.bg, '#3f7ba8', .1 + lum * .13), wall2 = mix(th.bg, '#3f7ba8', .05 + lum * .09), line = glow > 0 ? mix(th.gold, '#fff3cf', glow * .6) : mid, X = a => cx + a * u, Y = b => base - b * u;
  x.lineWidth = Math.max(1.1, u * .13) * thin; x.lineJoin = 'round'; x.strokeStyle = line;
  const shape = (f, c) => { x.beginPath(); f(); x.closePath(); x.fillStyle = c; x.fill(); x.stroke(); }, rect = (a, b, c, d, col) => shape(() => x.rect(X(a), Y(b + d), c * u, d * u), col);
  const dome = (a, b, r, k, c) => shape(() => { x.moveTo(X(a - r), Y(b)); x.bezierCurveTo(X(a - r * 1.28), Y(b + r * .95 * k), X(a - r * .3), Y(b + r * 1.25 * k), X(a), Y(b + r * 1.75 * k)); x.bezierCurveTo(X(a + r * .3), Y(b + r * 1.25 * k), X(a + r * 1.28), Y(b + r * .95 * k), X(a + r), Y(b)); }, c);
  const win = ([a, b, w, h, i], n) => { const mine = n < lit ? 1 : ev && n === ev.i % WINS.length && ev.i < WINS.length ? ev.on : 0, on = Math.max(mine * .94, Math.min(1, glow * 2.2 - i * .17)), who = ev && n === ev.i % WINS.length ? ev.i : n; x.beginPath(); x.moveTo(X(a - w), Y(b)); x.lineTo(X(a - w), Y(b + h * .6)); x.quadraticCurveTo(X(a - w), Y(b + h * .9), X(a), Y(b + h)); x.quadraticCurveTo(X(a + w), Y(b + h * .9), X(a + w), Y(b + h * .6)); x.lineTo(X(a + w), Y(b)); x.closePath(); x.fillStyle = mix(th.bg, '#000814', .5); x.fill(); if (on) { x.globalAlpha = on * (.88 + .12 * Math.sin(t * 5 + i)); x.fillStyle = lite; x.shadowColor = th.gold; x.shadowBlur = u * 1.4; x.fill(); x.shadowBlur = 0; x.globalAlpha = 1; } if (mine) { x.save(); x.clip(); shade(x, X(a), Y(b), w * u, h * u, who, mine, ev?.i === who ? ev.wave : Math.max(0, Math.sin(t * .35 + n * 2.1) * 4 - 3), t, mix(th.bg, '#000814', .3)); x.restore(); } win.path(a, b, w, h); x.stroke(); };
  win.path = (a, b, w, h) => { x.beginPath(); x.moveTo(X(a - w), Y(b)); x.lineTo(X(a - w), Y(b + h * .6)); x.quadraticCurveTo(X(a - w), Y(b + h * .9), X(a), Y(b + h)); x.quadraticCurveTo(X(a + w), Y(b + h * .9), X(a + w), Y(b + h * .6)); x.lineTo(X(a + w), Y(b)); x.closePath(); };
  // סלע
  x.beginPath(); x.moveTo(X(-10), Y(-.35)); for (const [a, b] of [[-8.8, .5], [-7.2, .85], [7.2, .85], [8.9, .45], [10, -.35]]) x.lineTo(X(a), Y(b)); x.closePath(); x.fillStyle = mix(th.bg, '#000814', .35); x.fill(); x.stroke();
  for (const s of [-1, 1]) { rect(s * 6.3 - 1.05, .8, 2.1, 7.2, wall2); rect(s * 6.3 - 1.3, 7.6, 2.6, .55, wall); dome(s * 6.3, 8.15, 1.05, 1, wall); x.beginPath(); x.moveTo(X(s * 6.3), Y(9.95)); x.lineTo(X(s * 6.3), Y(10.7)); x.stroke(); }
  rect(-5.25, .8, 10.5, 4.9, wall2); for (let i = 0; i < 10; i++) rect(-5.25 + i * 1.08, 5.7, .66, .55, wall2);
  rect(-3.1, .8, 6.2, 7.3, wall); rect(-3.4, 7.9, 6.8, .6, wall); dome(0, 8.5, 2.55, 1, wall); for (const k of [-.45, 0, .45]) { x.beginPath(); x.moveTo(X(k * 5), Y(8.5)); x.quadraticCurveTo(X(k * 5.4), Y(11), X(0), Y(12.9)); x.globalAlpha = .5; x.stroke(); x.globalAlpha = 1; }
  WINS.forEach(win);
  // כוכב בראש הכיפה, שם הקרן פוגעת
  const sy = 14.15, R = 1.02; x.beginPath(); x.moveTo(X(0), Y(12.9)); x.lineTo(X(0), Y(sy - R)); x.stroke(); if (beam >= 1) { const f = .75 + .25 * Math.sin(t * 7), Q = x.createRadialGradient(X(0), Y(sy), 0, X(0), Y(sy), u * 5.5 * f); Q.addColorStop(0, 'rgba(255,252,235,.95)'); Q.addColorStop(.25, 'rgba(255,236,176,.5)'); Q.addColorStop(1, 'rgba(255,236,176,0)'); x.fillStyle = Q; x.beginPath(); x.arc(X(0), Y(sy), u * 5.5, 0, 7); x.fill(); }
  x.lineWidth = Math.max(1.3, u * .2); x.strokeStyle = beam >= 1 ? '#fffbe8' : th.gold; for (const d of [0, Math.PI]) { x.beginPath(); for (let i = 0; i < 3; i++) { const a = d - Math.PI / 2 + i * Math.PI * 2 / 3; x[i ? 'lineTo' : 'moveTo'](X(0) + Math.cos(a) * R * u, Y(sy) + Math.sin(a) * R * u); } x.closePath(); x.stroke(); }
  // השער
  const gw = 1.75, gh = 4.7, arch = () => { x.beginPath(); x.moveTo(X(-gw), Y(.8)); x.lineTo(X(-gw), Y(3.5)); x.quadraticCurveTo(X(-gw), Y(4.7), X(0), Y(.8 + gh)); x.quadraticCurveTo(X(gw), Y(4.7), X(gw), Y(3.5)); x.lineTo(X(gw), Y(.8)); x.closePath(); };
  x.lineWidth = Math.max(1.4, u * .22); x.strokeStyle = line; x.save(); arch(); x.fillStyle = doors ? '#fff6d6' : mix(th.bg, '#000814', .5); if (doors) { x.shadowColor = '#ffe7a6'; x.shadowBlur = u * 7 * doors; } x.fill(); x.shadowBlur = 0; arch(); x.clip();
  for (const s of [-1, 1]) { const d = gw * (1 - doors * .86); x.fillStyle = mix(th.bg, '#7a5520', .42 + lum * .12); x.beginPath(); x.moveTo(X(s * gw), Y(.8)); x.lineTo(X(s * (gw - d)), Y(.8 - doors * .35)); x.lineTo(X(s * (gw - d)), Y(6 + doors * .4)); x.lineTo(X(s * gw), Y(6)); x.closePath(); x.fill(); x.lineWidth = Math.max(1, u * .1); x.stroke(); for (const b of [1.7, 2.9, 4]) { x.beginPath(); x.moveTo(X(s * gw), Y(b)); x.lineTo(X(s * (gw - d)), Y(b)); x.stroke(); } x.fillStyle = th.gold; x.beginPath(); x.arc(X(s * (gw - d * .86)), Y(2.3), u * .17, 0, 7); x.fill(); }
  x.restore(); x.lineWidth = Math.max(1.4, u * .22); arch(); x.stroke();
}
// צל של אורח בחלון. כל אורח נראה קצת אחרת: גובה, שיער, כיפה או כובע
function shade(x, cx, base, w, h, id, a, wave, t, col) {
  const k = .82 + rnd(id + 31) * .26, r = w * .36 * (.94 + rnd(id + 5) * .14), sway = Math.sin(t * 1.7 + id) * w * .04, hy = base - h * .5 * k - (1 - a) * -h * .5, X = cx - w * .1 + sway, kind = id % 6;
  x.globalAlpha = a * .93; x.fillStyle = x.strokeStyle = col; x.lineCap = 'round';
  x.beginPath(); x.moveTo(X - w * .62, base + h); x.quadraticCurveTo(X - w * .66, hy + r * 1.35, X - r * .5, hy + r * 1.15); x.lineTo(X + r * .5, hy + r * 1.15); x.quadraticCurveTo(X + w * .66, hy + r * 1.35, X + w * .62, base + h); x.closePath(); x.fill();
  x.fillRect(X - r * .32, hy + r * .5, r * .64, r); x.beginPath(); x.ellipse(X, hy, r * .88, r, 0, 0, 7); x.fill();
  if (kind === 0) { x.beginPath(); x.ellipse(X - r * .1, hy - r * .82, r * .62, r * .3, -.15, 0, 7); x.fill(); } // כיפה
  else if (kind === 1) { x.beginPath(); x.ellipse(X, hy + r * .35, r * 1.18, r * 1.45, 0, 0, 7); x.fill(); } // שיער ארוך
  else if (kind === 2) for (let i = 0; i < 7; i++) { const g = Math.PI + i * Math.PI / 6; x.beginPath(); x.arc(X + Math.cos(g) * r * .85, hy + Math.sin(g) * r * .85, r * .34, 0, 7); x.fill(); } // תלתלים
  else if (kind === 3) { x.beginPath(); x.ellipse(X - r * 1.15, hy + r * .1 + Math.sin(t * 3 + id) * r * .08, r * .3, r * .85, .35, 0, 7); x.fill(); } // קוקו
  else if (kind === 4) { x.beginPath(); x.arc(X, hy - r * .25, r * .95, Math.PI, 0); x.fill(); x.fillRect(X, hy - r * .42, r * 1.45, r * .22); } // כובע
  else { x.beginPath(); x.arc(X, hy - r * 1.12, r * .42, 0, 7); x.fill(); } // פקעת
  if (wave > 0) { const sx = X + w * .42, sy = hy + r * 1.75, g = -1.15 + Math.sin(t * 9) * .38, ex = sx + w * .2 * wave, ey = sy - r * .1, hx = ex + Math.cos(g) * r * 1.7 * wave, hy2 = ey + Math.sin(g) * r * 1.9 * wave; x.lineWidth = r * .42; x.lineJoin = 'round'; x.beginPath(); x.moveTo(sx - r * .3, sy + r * .3); x.lineTo(ex, ey); x.lineTo(hx, hy2); x.stroke(); x.beginPath(); x.arc(hx, hy2, r * .34, 0, 7); x.fill(); }
  x.globalAlpha = 1;
}
