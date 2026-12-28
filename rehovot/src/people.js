// pedestrians: they stay on real sidewalks, cross only when it is clear, jump away from cars, fall and get up
import { THREE, clamp, lerp, angDiff, pick } from './core.js';
import { Human } from './traffic.js';
const TALK = ['בוקר טוב! איזה יום יפה ברחובות.', 'טעמת כבר את הפלאפל ברחוב הרצל?', 'פעם כל האזור הזה היה פרדסים, ילד.', 'ראית את המגדל של מאיץ החלקיקים במכון ויצמן? נראה כמו חללית!', 'אני ממהר לאוטובוס, סליחה!', 'חתולי הרחוב פה הכי חמודים בארץ.', 'בסופר מחפשים קופאי, שמעת?', 'אם אתה רעב, במאפייה יש בורקס חם.', 'יאללה, נתראה!', 'הכלב שלי ברח לי פעם עד הפארק. מאז אני רץ יותר מהר.', 'בפרדס אפשר לקטוף תפוזים ולמכור אותם בשוק.', 'תיזהר בכביש, יש פה מלא מכוניות.', 'הנכד שלי לומד במכון ויצמן. מדען אמיתי!', 'שמעתי שבערב השקיעה פה מדהימה.', 'אחי, בוא לשחק כדורגל במגרש!', 'איזה חום... אני הולכת לקנות גלידה.'];
const G = 13;
export class Peds {
  constructor(scene, roads, src, n, solids, onRoad) {
    Object.assign(this, { scene, roads, src, solids, onRoad }); this.l = []; const W = ['#fff', '#9fc4e8', '#e8b9a0', '#b9d8a8', '#d8d0ff', '#ffe08a', '#444c58', '#a83a3a'];
    for (let i = 0; i < n; i++) { const k = ['man', 'woman', 'elder', 'man', 'woman', 'boy'][i % 6], p = new Human(src[k], { hue: Math.random() * 6.28, white: pick(W) }); p.k = k; p.g.scale.setScalar((.93 + Math.random() * .1) * (k === 'boy' ? .93 : 1)); p.g.rotation.order = 'YXZ'; p.g.visible = false; p.off = 1; p.y = .13; scene.add(p.g); this.l.push(p); }
  }
  free(x, z) { if (this.onRoad(x, z) || this.solids.inside(x, z)) return false; const q = { x, z }; return !this.solids.resolve(q, .3, .15) || Math.hypot(q.x - x, q.z - z) < .06; }
  // sidewalk of one side of a street: how far from the middle one can walk, every 4 metres. null = no sidewalk there
  path(e, side) {
    const k = side > 0 ? 'pR' : 'pL'; if (e[k] !== undefined) return e[k]; if (!e.ok || e.L < 16 || e.cls > 3) return e[k] = null; const a = []; let bad = 0; const n = Math.ceil(e.L / 4);
    for (let i = 0; i <= n; i++) { let v = NaN; for (const d of [1.35, 1.8, 2.4, 3.1, 4, 5]) { const q = this.roads.at(e, Math.min(e.L, i * 4), side * (e.w / 2 + d)); if (this.free(q.x, q.z)) { v = e.w / 2 + d; break; } } if (v !== v && i * 4 > e.w && i * 4 < e.L - e.w) bad++; a.push(v); }
    if (bad / n > .12) return e[k] = null; for (let i = 0; i <= n; i++) if (a[i] !== a[i]) { let j = 1; while (j <= n && !(a[i - j] === a[i - j] && a[i - j] !== undefined) && !(a[i + j] === a[i + j] && a[i + j] !== undefined)) j++; a[i] = a[i - j] === a[i - j] && a[i - j] !== undefined ? a[i - j] : a[i + j] ?? e.w / 2 + 1.5; }
    return e[k] = a;
  }
  pt(e, s, side) { const a = this.path(e, side), i = clamp(s / 4, 0, a.length - 1.001), k = Math.floor(i); return this.roads.at(e, s, side * lerp(a[k], a[k + 1], i - k)); }
  trim(e) { return Math.min(e.L * .4, 2.5 + e.w / 2); }
  roadLen(x, z, tx, tz) { const l = Math.hypot(tx - x, tz - z), n = Math.ceil(l / .7); let r = 0; for (let i = 0; i <= n; i++) if (this.onRoad(lerp(x, tx, i / n), lerp(z, tz, i / n))) r += l / n; return r; }
  next(p) {
    const nd = p.dir > 0 ? p.e.b : p.e.a, O = []; let sum = 0;
    for (const [, e, d] of this.roads.adj[nd]) for (const side of [1, -1]) { if (e === p.e && side === p.side || !this.path(e, side)) continue; const s = d > 0 ? this.trim(e) : e.L - this.trim(e), q = this.pt(e, s, side), l = Math.hypot(q.x - p.x, q.z - p.z); if (l > 45) continue; const r = this.roadLen(p.x, p.z, q.x, q.z), w = r < .5 ? 10 : r < 15 ? 1.2 : 0; if (w) { O.push({ e, dir: d, side, s, x: q.x, z: q.z, cross: r > .5, w }); sum += w; } }
    let k = Math.random() * sum; for (const o of O) if ((k -= o.w) <= 0) { p.go = o; p.wait = 0; return; } p.dir = -p.dir;
  }
  place(p, x, z, r0, r1) {
    for (let q = 0; q < 6; q++) { const a = Math.random() * 6.28, r = r0 + Math.random() * (r1 - r0), n = this.roads.near(x + Math.cos(a) * r, z + Math.sin(a) * r, 40, 3); if (!n) continue; const side = Math.random() < .5 ? 1 : -1, sd = this.path(n.e, side) ? side : this.path(n.e, -side) ? -side : 0; if (!sd) continue; const t = this.trim(n.e), s = clamp(n.s, t, n.e.L - t), o = this.pt(n.e, s, sd); if (Math.hypot(o.x - x, o.z - z) < r0 * .6 || !this.free(o.x, o.z)) continue;
      Object.assign(p, { e: n.e, s, side: sd, dir: Math.random() < .5 ? 1 : -1, go: null, ko: null, off: 0, x: o.x, z: o.z, y: .13, yaw: o.yaw, still: 0, sp: p.k === 'elder' ? 1 : 1.25 + Math.random() * .25 }); p.g.rotation.x = 0; p.g.visible = true; return; }
  }
  knock(p, vx, vz, vy = 3) { if (p.off) return; if (!p.ko) p.ko = { t: 0, a: 0 }; Object.assign(p.ko, { vx, vz, vy, t: 0, land: 0, held: 0 }); p.talk = 0; p.play('idle', .1); }
  fall(p, dt) {
    const k = p.ko; if (k.held) { k.a = lerp(k.a, .5, dt * 4); p.g.rotation.x = -k.a; return; } k.t += dt; const fl = Math.max(this.onRoad(p.x, p.z) ? 0 : .13, this.solids.floor(p.x, p.z, p.y));
    if (!k.up) { k.vy -= G * dt; p.y += k.vy * dt; p.x += k.vx * dt; p.z += k.vz * dt; if (p.y <= fl) { p.y = fl; k.vy = k.vy < -4 ? -k.vy * .25 : 0; const f = Math.exp(-dt * 5); k.vx *= f; k.vz *= f; k.land += dt; } const q = { x: p.x, z: p.z }; if (this.solids.resolve(q, .35, p.y + .2)) { k.vx *= -.2; k.vz *= -.2; p.x = q.x; p.z = q.z; } k.a = lerp(k.a, 1.5, Math.min(1, dt * 7)); if (k.land > 1.9) k.up = 1; }
    else { k.a = lerp(k.a, 0, Math.min(1, dt * 4)); if (k.a < .06) { p.ko = null; k.a = 0; const n = this.roads.near(p.x, p.z, 60, 3); let sd = 0; if (n) { const o = this.roads.at(n.e, n.s, 1); sd = Math.sign((o.x - p.x) ** 2 + (o.z - p.z) ** 2 - (this.roads.at(n.e, n.s, -1).x - p.x) ** 2 - (this.roads.at(n.e, n.s, -1).z - p.z) ** 2) < 0 ? 1 : -1; if (!this.path(n.e, sd)) sd = -sd; } if (n && this.path(n.e, sd)) { const s = clamp(n.s, this.trim(n.e), n.e.L - this.trim(n.e)), q = this.pt(n.e, s, sd); p.go = { e: n.e, dir: p.dir || 1, side: sd, s, x: q.x, z: q.z }; } else p.off = 2; } }
    p.g.rotation.x = -k.a;
  }
  tick(dt, P, cars, stop) {
    for (const p of this.l) {
      const d = p.off ? 999 : Math.hypot(p.x - P.x, p.z - P.z); if (d > 95) { p.off = 1; p.ko = null; p.g.visible = false; this.place(p, P.x, P.z, this.first ? 35 : 9, 78); continue; } if (stop && !p.ko?.held) continue; let v = 0;
      if (p.ko) this.fall(p, dt); else if (p.talk > 0) { p.talk -= dt; p.yaw += angDiff(p.yaw, Math.atan2(P.x - p.x, P.z - p.z)) * dt * 6; p.play('talk'); } else {
        // a car is coming straight at me: jump to the side
        for (const c of cars.dyn) { const cv = c.free ? 0 : Math.abs(c.v); if (cv < 3.5) continue; const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) + Math.abs(dz) > 26) continue; const sg = Math.sign(c.v), f = Math.sin(c.yaw) * sg, q = Math.cos(c.yaw) * sg, a = dx * f + dz * q, b = dx * q - dz * f; if (a > 0 && a < 3 + cv * .95 && Math.abs(b) < 1.7) { const s = b >= 0 ? 1 : -1; p.esc = { x: q * s, z: -f * s, t: .55 }; } }
        let tx, tz; if (p.esc) { p.esc.t -= dt; v = 4.6; tx = p.x + p.esc.x * 3; tz = p.z + p.esc.z * 3; if (p.esc.t < 0) p.esc = null; }
        else if (p.go) { tx = p.go.x; tz = p.go.z; v = p.sp * (p.go.cross ? 1.3 : 1); if (Math.hypot(tx - p.x, tz - p.z) < .5) { p.e = p.go.e; p.dir = p.go.dir; p.side = p.go.side; p.s = p.go.s; p.go = null; }
          else if (p.go.cross && !this.onRoad(p.x, p.z) && p.wait < 14) { const mx = (p.x + tx) / 2, mz = (p.z + tz) / 2; const near = this.onRoad(p.x + (tx - p.x) / Math.hypot(tx - p.x, tz - p.z) * 1.2, p.z + (tz - p.z) / Math.hypot(tx - p.x, tz - p.z) * 1.2); if (near && cars.dyn.some(c => !c.free && Math.abs(c.v) > 1 && Math.hypot(c.x + Math.sin(c.yaw) * c.v * 1.3 - mx, c.z + Math.cos(c.yaw) * c.v * 1.3 - mz) < 11)) { v = 0; p.wait += dt; } } }
        else { p.s += p.dir * p.sp * dt; const t = this.trim(p.e); if (p.dir > 0 ? p.s > p.e.L - t : p.s < t) { this.next(p); } const o = this.pt(p.e, clamp(p.s + p.dir * 1.2, 0, p.e.L), p.side); tx = o.x; tz = o.z; const m = Math.hypot(tx - p.x, tz - p.z); v = m > .15 ? p.sp * clamp(m / 1.2, .6, 1.5) : 0; }
        const dx = tx - p.x, dz = tz - p.z, m = Math.hypot(dx, dz), ox = p.x, oz = p.z; if (v && m > .05) { p.x += dx / m * v * dt; p.z += dz / m * v * dt; p.yaw += angDiff(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 7); }
        p.cross = !!(this.onRoad(p.x, p.z)); if (d < 45) this.solids.resolve(p, .26, .15); if (d < .75 && P.walk && !P.room) { const q = Math.max(.05, d); p.x += (p.x - P.x) / q * (.75 - q) * .6; p.z += (p.z - P.z) / q * (.75 - q) * .6; }
        const got = Math.hypot(p.x - ox, p.z - oz); if (v && got < v * dt * .25) { p.still += dt; if (p.still > 1.6) { p.still = 0; if (p.go) { p.go = null; p.dir = -p.dir; } else p.dir = -p.dir; if (d > 40) p.off = 2; } } else p.still = 0;
        p.y = this.onRoad(p.x, p.z) ? 0 : .13; if (v > .1) { p.play('walk'); if (p.a.walk) p.a.walk.timeScale = v / 1.25; } else p.play('idle');
      }
      p.g.position.set(p.x, p.y + (p.ko ? .14 * Math.min(1, p.ko.a) : 0), p.z); p.g.rotation.y = p.yaw; p.acc = (p.acc || 0) + dt; if (p.acc >= (d < 14 ? 0 : d < 32 ? .032 : d < 60 ? .065 : .13)) { p.mx.update(p.acc); p.acc = 0; }
    } this.first = true;
  }
  nearest(x, z, r) { let b = null; for (const p of this.l) if (!p.off && !p.ko) { const d = Math.hypot(p.x - x, p.z - z); if (d < r) { r = d; b = p; } } return b; }
  say(p) { p.talk = 5; return pick(TALK); }
}
