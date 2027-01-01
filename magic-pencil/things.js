'use strict';
/* What a drawing can become: recognition (point clouds compared with sample drawings) and the finished pictures. */
const circ = (x, y, rx, ry = rx, a = 0, b = 6.283) => Array.from({ length: 25 }, (_, i) => [x + Math.cos(a + (b - a) * i / 24) * rx, y + Math.sin(a + (b - a) * i / 24) * ry]);
const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
const rays = (x, y, a, b, n) => Array.from({ length: n }, (_, i) => { const q = i * 6.283 / n; return [[x + Math.cos(q) * a, y + Math.sin(q) * a], [x + Math.cos(q) * b, y + Math.sin(q) * b]]; });
const HEART = Array.from({ length: 33 }, (_, i) => { const q = i * 6.283 / 32; return [5 + 5 * Math.sin(q) ** 3, 4.5 - (13 * Math.cos(q) - 5 * Math.cos(2 * q) - 2 * Math.cos(3 * q) - Math.cos(4 * q)) * .3]; });
const CLOUD = [...circ(2.5, 4, 2, 2, 1.6, 4.9), ...circ(5, 2.8, 2.3, 2.2, 3.5, 5.9), ...circ(7.8, 4, 2, 2, 4.8, 7.8), [2.5, 6]];
const CARBODY = [[0, 6], [0, 3.5], [2, 3.5], [3.2, 1], [7, 1], [8.2, 3.5], [10, 3.5], [10, 6], [0, 6]];

// move: how it behaves. top: you can stand on it. ride: you can get on it.
const THINGS = {
  ball: { he: 'כדור', move: 'ball', s: [[circ(5, 5, 5)]] },
  car: { he: 'מכונית', move: 'drive', ride: true, s: [[CARBODY, circ(2.5, 6.3, 1.3), circ(7.5, 6.3, 1.3)], [box(0, 3, 10, 3), box(2.5, 0, 5, 3), circ(2.5, 7, 1.2), circ(7.5, 7, 1.2)]] },
  plane: { he: 'מטוס', move: 'drive', ride: true, s: [[circ(5, 4, 5, 1.2), [[5, 4], [3, 8], [6.5, 4.5]], [[.5, 3.5], [0, 1], [2, 3]]], [circ(5, 4, 5, 1.2), [[4, 3], [3, 0], [6, 3]], [[4, 5], [3, 8], [6, 5]], [[.5, 3.5], [0, 1.5], [1.5, 3]]]] },
  balloon: { he: 'בלון', move: 'float', ride: true, s: [[circ(5, 3, 2.6, 3), [[5, 6], [5.3, 8], [4.8, 10]]]] },
  house: { he: 'בית', move: 'still', top: true, s: [[box(1, 4, 8, 6), [[0, 4], [5, 0], [10, 4]]], [box(1, 4, 8, 6), [[0, 4], [5, 0], [10, 4], [0, 4]], box(4, 7, 2, 3)], [box(1, 4, 8, 6), [[1, 4], [5, 0], [9, 4]], box(4, 7, 2, 3), box(2, 5, 1.5, 1.5), box(6.5, 5, 1.5, 1.5)]] },
  tree: { he: 'עץ', move: 'still', top: true, s: [[circ(5, 3, 3.3, 3), box(4.3, 6, 1.4, 4)], [circ(5, 3, 3.3, 3), [[5, 6], [5, 10]], [[4.5, 6], [4.5, 10]]], [[[5, 0], [1.5, 7], [8.5, 7], [5, 0]], box(4.3, 7, 1.4, 3)]] },
  ladder: { he: 'סולם', move: 'still', top: true, s: [3, 5].map(n => [[[3.3, 0], [3.3, 10]], [[6.7, 0], [6.7, 10]], ...Array.from({ length: n }, (_, i) => [[3.3, 10 * (i + .5) / n], [6.7, 10 * (i + .5) / n]])]) },
  flower: { he: 'פרח', move: 'still', s: [[circ(5, 2.5, .9), ...[0, 1, 2, 3, 4].map(i => circ(5 + Math.sin(i * 1.257) * 1.7, 2.5 - Math.cos(i * 1.257) * 1.7, .9)), [[5, 4.5], [5, 10]]], [circ(5, 2.5, .9), ...[0, 1, 2, 3, 4].map(i => circ(5 + Math.sin(i * 1.257) * 1.7, 2.5 - Math.cos(i * 1.257) * 1.7, .9)), [[5, 4.5], [5, 10]], [[5, 8], [7, 6.5], [5, 8]]]] },
  sun: { he: 'שמש', move: 'float', s: [[circ(5, 5, 2.7), ...rays(5, 5, 3.4, 5, 8)], [circ(5, 5, 2.5), ...rays(5, 5, 2.6, 5, 12)]] },
  cloud: { he: 'ענן', move: 'float', top: true, s: [[CLOUD]] },
  heart: { he: 'לב', move: 'float', s: [[HEART]] },
  fish: { he: 'דג', move: 'swim', s: [[circ(6, 5, 4, 2.3), [[2.2, 5], [0, 3], [0, 7], [2.2, 5]]], [circ(4, 5, 4, 2.3), [[7.8, 5], [10, 3], [10, 7], [7.8, 5]], circ(2, 4.5, .3)]] },
  cat: { he: 'חתול', move: 'walk', s: [[circ(5, 5.5, 4, 3.7), [[1.8, 3], [1.5, 0], [4, 2]], [[6, 2], [8.5, 0], [8.2, 3]]], [circ(5, 5.5, 4, 3.7), [[1.8, 3], [1.5, 0], [4, 2]], [[6, 2], [8.5, 0], [8.2, 3]], circ(3.5, 5, .4), circ(6.5, 5, .4), [[4, 7], [5, 7.5], [6, 7]]], [circ(7.5, 3, 2), [[6, 2], [6, 0], [7, 1]], [[8, 1], [9, 0], [9, 2]], circ(4, 6, 3.5, 1.8), [[2, 7.5], [2, 10]], [[6, 7.5], [6, 10]], [[.5, 6], [0, 3]]]] },
  person: { he: 'איש', move: 'walk', s: [[circ(5, 1.5, 1.5), [[5, 3], [5, 6.5]], [[3, 4.5], [7, 4.5]], [[5, 6.5], [3.3, 10]], [[5, 6.5], [6.7, 10]]], [circ(5, 1.5, 1.5), [[5, 3], [5, 6.5]], [[5, 3.7], [3, 5.5]], [[5, 3.7], [7, 5.5]], [[3.3, 10], [5, 6.5], [6.7, 10]]]] },
};

/* ---------- recognition ---------- */
const N = 48;
function cloudOf(strokes) {
  const len = s => s.slice(1).reduce((m, p, i) => m + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0);
  const gap = (strokes.reduce((m, s) => m + len(s), 0) || 1) / N, out = [];
  let left = gap / 2;
  for (const s of strokes) for (let i = 1; i < s.length; i++) {
    const [ax, ay] = s[i - 1], [bx, by] = s[i], d = Math.hypot(bx - ax, by - ay);
    let at = left;
    for (; at <= d && d; at += gap) out.push([ax + (bx - ax) * at / d, ay + (by - ay) * at / d]);
    left = at - d;
  }
  while (out.length < N) out.push(strokes[0][0]);
  out.length = N;
  const xs = out.map(p => p[0]), ys = out.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.max(x1 - x0, y1 - y0) || 1;
  return out.map(p => [(p[0] - (x0 + x1) / 2) / k, (p[1] - (y0 + y1) / 2) / k]);
}
// Average distance when every point is paired with the closest free point, tried both ways
function distance(a, b) {
  const one = (p, q) => {
    const pairs = [];
    p.forEach((u, i) => q.forEach((v, j) => pairs.push([Math.hypot(u[0] - v[0], u[1] - v[1]), i, j])));
    pairs.sort((m, n) => m[0] - n[0]);
    const ui = new Set(), uj = new Set(); let sum = 0;
    for (const [d, i, j] of pairs) if (!ui.has(i) && !uj.has(j)) { ui.add(i); uj.add(j); sum += d; }
    return sum / N;
  };
  return one(a, b);
}
const samples = [];
for (const k in THINGS) for (const s of THINGS[k].s) {
  const c = cloudOf(s); samples.push({ k, c });
  if (['car', 'plane', 'fish', 'cat'].includes(k)) samples.push({ k, c: c.map(p => [-p[0], p[1]]) });
}
// Returns all kinds, best match first
function recognize(strokes, learned = []) {
  const c = cloudOf(strokes), best = {};
  for (const s of [...samples, ...learned]) best[s.k] = Math.min(best[s.k] ?? 9, distance(c, s.c));
  return Object.keys(best).sort((a, b) => best[a] - best[b]);
}

/* ---------- pictures: each is drawn in a 100x100 box, x from -50 to 50, y from -100 up to 0 ---------- */
function picture(g, o, time) {
  const OUT = '#24323a', kx = o.w / 100, ky = o.h / 100;
  const shape = (pts, fill, close = true, lw = 3, col = OUT) => {
    g.beginPath(); pts.forEach(p => g.lineTo(p[0] * kx, p[1] * ky)); if (close) g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.strokeStyle = col; g.lineWidth = lw; g.stroke(); }
  };
  const oval = (x, y, rx, ry, fill, lw = 3) => shape(circ(x, y, rx, ry), fill, true, lw);
  const round = (x, y, r, fill, lw = 3) => { g.beginPath(); g.arc(x * kx, y * ky, r * Math.min(kx, ky), 0, 7); g.fillStyle = fill; g.fill(); if (lw) { g.strokeStyle = OUT; g.lineWidth = lw; g.stroke(); } };
  const rect = (x, y, w, h, fill) => shape(box(x, y, w, h), fill);
  const eye = (x, y, r = 4) => round(x, y, r, OUT, 0);
  const c = o.c, swing = Math.sin(time * .25) * Math.min(1, Math.abs(o.vx || 0)) * 8;
  ({
    ball() { oval(0, -50, 50, 50, '#fff'); shape([...circ(0, -50, 50, 50, -.5, .5), ...circ(0, -50, 50, 50, 2.64, 3.64)], c); oval(0, -50, 14, 14, c); },
    car() {
      shape([[-50, -18], [-50, -52], [-30, -56], [-16, -96], [22, -96], [36, -56], [50, -48], [50, -18]], c);
      shape([[-22, -56], [-12, -87], [0, -87], [0, -56]], '#d9f1fb'); shape([[6, -56], [6, -87], [19, -87], [28, -56]], '#d9f1fb');
      for (const x of [-28, 28]) { round(x, -17, 17, OUT); round(x, -17, 7, '#dfe6ea', 0); } round(46, -42, 5, '#ffe27a');
    },
    plane() {
      shape([[-46, -50], [-50, -98], [-36, -98], [-22, -60]], c); oval(0, -48, 50, 24, '#fff');
      shape([[-4, -44], [-22, -2], [-6, -2], [20, -44]], c); for (const x of [-16, 0, 16]) round(x, -56, 6, '#bfe6f7', 2); shape([[30, -64], [44, -54], [28, -52]], '#bfe6f7');
    },
    balloon() { shape([[0, -42], [5, -28], [-4, -14], [0, 0]], null, false, 2); shape([[-6, -36], [0, -44], [6, -36]], c); oval(0, -71, 48, 29, c); oval(-18, -82, 8, 6, '#ffffff99', 0); },
    house() { rect(-40, -60, 80, 60, '#fff3dc'); shape([[-50, -60], [0, -100], [50, -60]], c); rect(-9, -34, 18, 34, '#9b6237'); round(5, -16, 2, '#ffd23e', 0); for (const x of [-32, 16]) rect(x, -48, 16, 16, '#bfe6f7'); },
    tree() { rect(-9, -45, 18, 45, '#9b6237'); for (const [x, y] of [[-24, -56], [24, -56], [0, -72]]) oval(x, y, 26, 26, '#58b368'); oval(0, -60, 28, 20, '#58b368', 0); for (const [x, y] of [[-24, -60], [4, -78], [24, -54]]) round(x, y, 5, c, 2); },
    ladder() { for (let y = -90; y < 0; y += 16) rect(-40, y, 80, 5, '#e0a45c'); for (const x of [-50, 38]) rect(x, -100, 12, 100, '#c9853a'); },
    flower() { shape([[0, -60], [0, 0]], null, false, 6, '#3f9a52'); shape([[0, -22], [30, -42], [34, -28], [0, -14]], '#58b368'); for (let i = 0; i < 6; i++) oval(Math.sin(i * 1.047) * 28, -72 - Math.cos(i * 1.047) * 17, 20, 12, c, 2); oval(0, -72, 17, 10, '#ffd23e'); },
    sun() { for (const r of rays(0, -50, 36, 49, 12)) { const q = time * .01, turn = ([x, y]) => [x * Math.cos(q) - (y + 50) * Math.sin(q), x * Math.sin(q) + (y + 50) * Math.cos(q) - 50]; shape(r.map(turn), null, false, 6, '#ffb52e'); } oval(0, -50, 30, 30, '#ffd23e'); eye(-10, -54); eye(10, -54); shape(circ(0, -47, 12, 9, .3, 2.84), null, false); },
    cloud() { const b = [[-26, -40, 24, 38], [0, -58, 27, 42], [27, -40, 23, 38]]; b.forEach(a => oval(...a, '#eaf4fa')); for (const [x, y, rx, ry] of b) oval(x, y, rx * .93, ry * .93, '#eaf4fa', 0); },
    heart() { shape(HEART.map(([x, y]) => [x * 10 - 50, (y - 9.6) * 10.5]), c); oval(-22, -74, 8, 7, '#ffffff99', 0); },
    fish() { shape([[-26, -50], [-50, -90 + swing], [-44, -50], [-50, -10 - swing]], c); oval(8, -50, 42, 44, c); shape([[0, -50], [-14, -32], [4, -30]], '#ffffff88'); round(30, -60, 8, '#fff', 2); eye(32, -60); },
    cat() {
      shape([[-32, -36], [-48, -56], [-42, -82]], null, false, 7, c); for (const x of [-26, -12, 10, 22]) shape([[x, -24], [x + (x % 4 ? swing : -swing), -2]], null, false, 8, c);
      oval(-4, -34, 34, 18, c); for (const x of [12, 38]) shape([[x - 8, -74], [x, -100], [x + 8, -74]], c); oval(25, -62, 24, 24, c);
      for (const x of [17, 34]) { round(x, -66, 5, '#fff', 0); eye(x + 1, -66, 3); } shape([[22, -56], [28, -56], [25, -52]], '#ffb3c4', true, 2);
    },
    person() {
      for (const d of [-1, 1]) { shape([[d * 8, -32], [d * (12 + swing), -2]], null, false, 8, '#6a5a8c'); shape([[d * 14, -62], [d * 42, -44 + swing * d]], null, false, 7, '#c98d62'); }
      shape([[-18, -68], [18, -68], [22, -28], [-22, -28]], c); round(0, -83, 16, '#c98d62'); eye(-5, -84, 2); eye(6, -84, 2); shape(circ(0, -80, 7, 4, .3, 2.84), null, false, 2);
    },
  })[o.k]();
}
