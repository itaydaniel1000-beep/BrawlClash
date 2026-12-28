// pedestrians: they stay on real sidewalks, cross only when it is clear, jump away from cars, fall and get up
import { THREE, Prop, propMat, clamp, lerp, angDiff, pick, hash } from './core.js';
import { Human } from './traffic.js';
const TALK = ['בוקר טוב! איזה יום יפה ברחובות.', 'טעמת כבר את הפלאפל ברחוב הרצל?', 'פעם כל האזור הזה היה פרדסים, ילד.', 'ראית את המגדל של מאיץ החלקיקים במכון ויצמן? נראה כמו חללית!', 'אני ממהר לאוטובוס, סליחה!', 'חתולי הרחוב פה הכי חמודים בארץ.', 'בסופר מחפשים קופאי, שמעת?', 'אם אתה רעב, במאפייה יש בורקס חם.', 'יאללה, נתראה!', 'הכלב שלי ברח לי פעם עד הפארק. מאז אני רץ יותר מהר.', 'בפרדס אפשר לקטוף תפוזים ולמכור אותם בשוק.', 'תיזהר בכביש, יש פה מלא מכוניות.', 'הנכד שלי לומד במכון ויצמן. מדען אמיתי!', 'שמעתי שבערב השקיעה פה מדהימה.', 'אחי, בוא לשחק כדורגל במגרש!', 'איזה חום... אני הולכת לקנות גלידה.'];
const OLD = ['שלום ילד! באת לעזור בקטיף?', 'התפוזים האלה נוסעים בעגלה עד הנמל ביפו.', 'שאבנו היום מים מהבאר. קרים כמו קרח!', 'מכונית? שמעתי שיש אחת בתל אביב.', 'הסוס שלי הולך הביתה לבד, הוא מכיר את הדרך.', 'בלילה מדליקים פה עששית. חשמל? מה זה?', 'בגדים מוזרים יש לך. מאיפה הגעת?', 'שתלנו את הפרדס הזה במו ידינו.', 'אומרים שיום אחד תהיה פה עיר גדולה. נו, באמת!', 'הברושים שומרים על התפוזים מהרוח.', 'הדרך ליפו לוקחת חצי יום בעגלה.', 'תשתה מים, חם היום בפרדס.'];
const NAMES = { man: ['דוד', 'יוסי', 'משה', 'אבי', 'רון', 'עומר', 'גיא', 'אלון'], woman: ['רותי', 'מיכל', 'שרה', 'נועה', 'דנה', 'יעל', 'תמר', 'אורלי'], elder: ['סבא חיים', 'זאב', 'מרדכי', 'שלמה'], boy: ['איתן', 'נועם', 'עידו', 'יונתן'] }, NAMES0 = { man: ['מנחם', 'יעקב', 'אהרון', 'זלמן', 'בנימין', 'גרשון', 'נחום', 'פנחס'], woman: ['רבקה', 'חנה', 'פניה', 'דבורה', 'ציפורה', 'שושנה', 'מלכה', 'ברכה'], elder: ['סבא ברוך', 'אליהו', 'יחיאל', 'שמעון'], boy: ['יוסל׳ה', 'אשר', 'נפתלי', 'גדעון'] };
// what they remember, and what they say about it: [phone, when they like you, when they are afraid]
export const WHY = {
  talk: ['דיברת איתי', 'היי! כיף לראות אותך שוב!'], flowers: ['נתת לי פרחים', 'היי! הפרחים שלך עדיין יפים!'], sorry: ['ביקשת סליחה', 'שלום! הכול בסדר בינינו.'], big: ['הגדלת אותי', 'היי! היה מדהים להיות ענק!'],
  run: ['דרסת אותי', '', 'זה הנהג שדרס אותי! לברוח!'], car: ['עפה עליי מכונית', '', 'שוב הוא! ייפלו מכוניות!'], blast: ['העפת אותי באוויר', '', 'זה הוא! תברחו לפני שנעוף!'], grab: ['הרמת אותי באוויר', '', 'לא! לא שוב לעוף!'], kick: ['בעטת בי', '', 'תתרחק ממני! אתה בועט!'], ball: ['חטפתי ממך כדור', '', 'הצילו, הכדור!'], small: ['כיווצת אותי', '', 'אל תכווץ אותי שוב!'], saw: ['ראיתי מה עשית', '', 'ראיתי מה עשית! אני בורח!'] };
const G = 13;
export class Peds {
  constructor(scene, roads, src, n, solids, onRoad) {
    Object.assign(this, { scene, roads, src, solids, onRoad, mem: {}, era: '', tell: () => { }, quiet: 0 }); this.l = []; const cnt = {}; const W = ['#fff', '#9fc4e8', '#e8b9a0', '#b9d8a8', '#d8d0ff', '#ffe08a', '#444c58', '#a83a3a'];
    for (let i = 0; i < n; i++) { const k = ['man', 'woman', 'elder', 'man', 'woman', 'boy'][i % 6], p = new Human(src[k], { hue: hash(i * 7 + 1) * 6.28, white: W[hash(i * 3 + 2) * W.length | 0] }); p.k = k; p.id = i; p.nm = cnt[k] = (cnt[k] ?? -1) + 1; p.sc = 1; p.b = (.93 + hash(i + 40) * .1) * (k === 'boy' ? .93 : 1); p.g.scale.setScalar(p.b); p.g.rotation.order = 'YXZ'; p.g.visible = false; p.off = 1; p.y = .13; scene.add(p.g); this.l.push(p); }
  }
  // every person is always the same person: same name, same look, same memory
  name(p) { const n = (this.era ? NAMES0 : NAMES)[p.k]; return n[p.nm % n.length]; }
  key(p) { return this.era + p.id; }
  mood(p) { return this.mem[this.key(p)]?.[0] || 0; }
  feel(p, d, why) { const m = this.mem[this.key(p)] ||= [0, '']; m[0] = clamp(m[0] + d, -6, 6); m[1] = why; if (d < 0) p.hi = 0; }
  shout(p, s, ms = 3600) { if (this.quiet > 0) return false; this.quiet = 4; this.tell(`${this.name(p)}: „${s}”`, ms); return true; }
  size(p, v) { p.sc = v; p.g.scale.setScalar(p.b * v); }
  hats(on) { for (const p of this.l) { if (on && !p.hat && p.k !== 'elder') { let h; p.o.traverse(o => { if (o.isBone && /^head$/i.test(o.name)) h = o; }); if (!h) continue; p.g.updateWorldMatrix(true, true); const c = p.k === 'woman' ? '#e6dccb' : p.id % 2 ? '#c9a566' : '#6d5a45', g = new Prop().cyl(.215, .225, .018, 0, 0, 0, c, 20).cyl(.105, .122, .105, 0, .055, 0, c, 18).cyl(.124, .126, .028, 0, .02, 0, '#4a3524', 18); p.hat = new THREE.Mesh(g.build(), propMat); p.hat.castShadow = true; p.hb = h; this.scene.add(p.hat); } if (p.hat) p.hatOn = on; } }
  hat(p) { const h = p.hat; h.visible = !!p.hatOn && p.g.visible; if (!h.visible) return; const v = this._v ||= new THREE.Vector3(), q = this._q ||= new THREE.Quaternion(), e = this._e ||= new THREE.Vector3(); p.hb.updateWorldMatrix(true, false); p.hb.getWorldPosition(v); p.hb.getWorldQuaternion(q); h.quaternion.copy(q); const s = p.b * p.sc; h.position.copy(v).add(e.set(0, .185 * s, .012 * s).applyQuaternion(q)); h.scale.setScalar(s); }
  free(x, z) { if (this.onRoad(x, z) || this.solids.inside(x, z)) return false; const q = { x, z }; return !this.solids.resolve(q, .3, .15) || Math.hypot(q.x - x, q.z - z) < .06; }
  // sidewalk of one side of a street: how far from the middle one can walk, every 4 metres. null = no sidewalk there
  path(e, side) {
    const k = (side > 0 ? 'pR' : 'pL') + this.era; if (e[k] !== undefined) return e[k]; if (!e.ok || e.L < 16 || e.cls > 3) return e[k] = null; const a = []; let bad = 0; const n = Math.ceil(e.L / 4);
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
      Object.assign(p, { e: n.e, s, side: sd, dir: Math.random() < .5 ? 1 : -1, go: null, ko: null, off: 0, x: o.x, z: o.z, y: .13, yaw: o.yaw, still: 0, sp: p.k === 'elder' ? 1 : 1.25 + Math.random() * .25 }); p.g.rotation.x = 0; p.g.visible = true; p.hi = 0; p.flee = 0; p.wave = 0; this.size(p, 1); return; }
  }
  knock(p, vx, vz, vy = 3, why = 'blast') {
    if (p.off) return; if (!p.ko || !p.ko.held && p.ko.t > .8 || p.why !== why) { this.feel(p, why === 'grab' || why === 'ball' || why === 'kick' ? -2 : -3, why); p.why = why; for (const o of this.l) if (o !== p && !o.off && !o.ko && Math.hypot(o.x - p.x, o.z - p.z) < 13 && !(o.saw > 0)) { o.saw = 6; this.feel(o, -1, 'saw'); } } p.flee = p.wave = 0; const w = 1 / Math.max(.5, Math.sqrt(p.sc)); vx *= w; vz *= w; vy *= w; if (!p.ko) p.ko = { t: 0, a: 0 }; Object.assign(p.ko, { vx, vz, vy, t: 0, land: 0, held: 0 }); p.talk = 0; p.play('idle', .1);
  }
  fall(p, dt) {
    const k = p.ko; if (k.held) { k.a = lerp(k.a, .5, dt * 4); p.g.rotation.x = -k.a; return; } k.t += dt; const fl = Math.max(this.onRoad(p.x, p.z) ? 0 : .13, this.solids.floor(p.x, p.z, p.y));
    if (!k.up) { k.vy -= G * dt; p.y += k.vy * dt; p.x += k.vx * dt; p.z += k.vz * dt; if (p.y <= fl) { p.y = fl; k.vy = k.vy < -4 ? -k.vy * .25 : 0; const f = Math.exp(-dt * 5); k.vx *= f; k.vz *= f; k.land += dt; } const q = { x: p.x, z: p.z }; if (this.solids.resolve(q, .35 * Math.min(2.5, p.sc), p.y + .2)) { k.vx *= -.2; k.vz *= -.2; p.x = q.x; p.z = q.z; } k.a = lerp(k.a, 1.5, Math.min(1, dt * 7)); if (k.land > 1.9) k.up = 1; }
    else { k.a = lerp(k.a, 0, Math.min(1, dt * 4)); if (k.a < .06) { p.ko = null; k.a = 0; const n = this.roads.near(p.x, p.z, 60, 3); let sd = 0; if (n) { const o = this.roads.at(n.e, n.s, 1); sd = Math.sign((o.x - p.x) ** 2 + (o.z - p.z) ** 2 - (this.roads.at(n.e, n.s, -1).x - p.x) ** 2 - (this.roads.at(n.e, n.s, -1).z - p.z) ** 2) < 0 ? 1 : -1; if (!this.path(n.e, sd)) sd = -sd; } if (n && this.path(n.e, sd)) { const s = clamp(n.s, this.trim(n.e), n.e.L - this.trim(n.e)), q = this.pt(n.e, s, sd); p.go = { e: n.e, dir: p.dir || 1, side: sd, s, x: q.x, z: q.z }; } else p.off = 2; } }
    p.g.rotation.x = -k.a;
  }
  tick(dt, P, cars, stop) {
    this.quiet -= dt; const me = P.walk && !P.room && !P.away;
    for (const p of this.l) {
      const d = p.off ? 999 : Math.hypot(p.x - P.x, p.z - P.z); if (d > 95) { p.off = 1; p.ko = null; p.g.visible = false; this.place(p, P.x, P.z, this.first ? 35 : 9, 78); continue; } if (stop && !p.ko?.held) continue; let v = 0; p.saw -= dt; p.hi -= dt; const S = p.sc, md = this.mood(p);
      if (p.hat) this.hat(p);
      // old friends wave, people you hurt (and anyone near a giant) run away
      if (me && !p.ko && !p.esc) { const giant = P.size > 3 || S < .5, r = md <= -2 ? 11 : giant ? 9 + P.size : 0; if (r && d < (p.flee > 0 ? r * 1.9 : r)) { if (!(p.flee > 0)) { p.run = 0; p.talk = 0; if (!(p.hi > 0) && this.shout(p, md <= -2 ? WHY[this.mem[this.key(p)][1]]?.[2] || 'תתרחק ממני!' : P.size > 3 ? 'ענק! ענק ברחובות!' : 'למה הכול נהיה ענק?!')) p.hi = 14; } p.flee = 1.6; } else if (md >= 2 && d < 7.5 && !(p.hi > 0) && !(p.talk > 0) && !p.go && P.speed < 7) { p.hi = 50; p.wave = 2.6; this.shout(p, WHY[this.mem[this.key(p)][1]]?.[1] || 'היי! מה שלומך?'); } } p.flee -= dt;
      if (p.ko) this.fall(p, dt); else if (p.talk > 0) { p.talk -= dt; p.yaw += angDiff(p.yaw, Math.atan2(P.x - p.x, P.z - p.z)) * dt * 6; p.play('talk'); } else if (p.wave > 0) { p.wave -= dt; p.yaw += angDiff(p.yaw, Math.atan2(P.x - p.x, P.z - p.z)) * Math.min(1, dt * 7); p.play(p.a.wave ? 'wave' : 'talk'); } else {
        if (p.flee > 0 && !p.go && (p.run -= dt) < 0) { p.run = .8; const a = this.pt(p.e, clamp(p.s + 4, 0, p.e.L), p.side), b = this.pt(p.e, clamp(p.s - 4, 0, p.e.L), p.side); p.dir = Math.hypot(a.x - P.x, a.z - P.z) > Math.hypot(b.x - P.x, b.z - P.z) ? 1 : -1; } const pace = p.flee > 0 ? 4.4 / p.sp : 1;
        // a car is coming straight at me: jump to the side
        for (const c of cars.dyn) { const cv = c.free ? 0 : Math.abs(c.v); if (cv < 3.5) continue; const dx = p.x - c.x, dz = p.z - c.z; if (Math.abs(dx) + Math.abs(dz) > 26) continue; const sg = Math.sign(c.v), f = Math.sin(c.yaw) * sg, q = Math.cos(c.yaw) * sg, a = dx * f + dz * q, b = dx * q - dz * f; if (a > 0 && a < 3 + cv * .95 && Math.abs(b) < 1.7) { const s = b >= 0 ? 1 : -1; p.esc = { x: q * s, z: -f * s, t: .55 }; } }
        let tx, tz; if (p.esc) { p.esc.t -= dt; v = 4.6; tx = p.x + p.esc.x * 3; tz = p.z + p.esc.z * 3; if (p.esc.t < 0) p.esc = null; }
        else if (p.go) { tx = p.go.x; tz = p.go.z; v = p.sp * (p.flee > 0 ? pace : p.go.cross ? 1.3 : 1); if (Math.hypot(tx - p.x, tz - p.z) < .5) { p.e = p.go.e; p.dir = p.go.dir; p.side = p.go.side; p.s = p.go.s; p.go = null; }
          else if (p.go.cross && !this.onRoad(p.x, p.z) && p.wait < 14) { const mx = (p.x + tx) / 2, mz = (p.z + tz) / 2; const near = this.onRoad(p.x + (tx - p.x) / Math.hypot(tx - p.x, tz - p.z) * 1.2, p.z + (tz - p.z) / Math.hypot(tx - p.x, tz - p.z) * 1.2); if (near && cars.dyn.some(c => !c.free && Math.abs(c.v) > 1 && Math.hypot(c.x + Math.sin(c.yaw) * c.v * 1.3 - mx, c.z + Math.cos(c.yaw) * c.v * 1.3 - mz) < 11)) { v = 0; p.wait += dt; } } }
        else { p.s += p.dir * p.sp * pace * Math.sqrt(S) * dt; const t = this.trim(p.e); if (p.dir > 0 ? p.s > p.e.L - t : p.s < t) { this.next(p); } const o = this.pt(p.e, clamp(p.s + p.dir * 1.2, 0, p.e.L), p.side); tx = o.x; tz = o.z; const m = Math.hypot(tx - p.x, tz - p.z); v = m > .15 ? p.sp * pace * clamp(m / 1.2, .6, 1.5) : 0; } v *= Math.sqrt(S);
        const dx = tx - p.x, dz = tz - p.z, m = Math.hypot(dx, dz), ox = p.x, oz = p.z; if (v && m > .05) { p.x += dx / m * v * dt; p.z += dz / m * v * dt; p.yaw += angDiff(p.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 7); }
        p.cross = !!(this.onRoad(p.x, p.z)); if (d < 45) this.solids.resolve(p, .26 * Math.min(2, S), .15 + Math.max(0, S - 1) * .5); const R = .4 + .35 * Math.min(S, 3); if (d < R && me && P.y < p.y + 1.8 * S) { const q = Math.max(.05, d); p.x += (p.x - P.x) / q * (R - q) * .6; p.z += (p.z - P.z) / q * (R - q) * .6; }
        const got = Math.hypot(p.x - ox, p.z - oz); if (v && got < v * dt * .25) { p.still += dt; if (p.still > 1.6) { p.still = 0; if (p.go) { p.go = null; p.dir = -p.dir; } else p.dir = -p.dir; if (d > 40) p.off = 2; } } else p.still = 0;
        p.y = this.onRoad(p.x, p.z) ? 0 : .13; if (v > 2.6 * Math.sqrt(S) && p.a.run) { p.play('run'); p.a.run.timeScale = v / 4.4 / Math.sqrt(S); } else if (v > .1) { p.play('walk'); if (p.a.walk) p.a.walk.timeScale = v / 1.25 / Math.sqrt(S); } else p.play('idle');
      }
      p.g.position.set(p.x, p.y + (p.ko ? .14 * S * Math.min(1, p.ko.a) : 0), p.z); p.g.rotation.y = p.yaw; p.acc = (p.acc || 0) + dt; if (p.acc >= (d < 14 ? 0 : d < 32 ? .032 : d < 60 ? .065 : .13)) { p.mx.update(p.acc); p.acc = 0; }
    } this.first = true;
  }
  nearest(x, z, r) { let b = null; for (const p of this.l) if (!p.off && !p.ko) { const d = Math.hypot(p.x - x, p.z - z) - Math.max(0, p.sc - 1) * .5; if (d < r) { r = d; b = p; } } return b; }
  say(p) { p.talk = 5; p.wave = 0; p.hi = 50; const m = this.mood(p); if (!(p.chat > performance.now())) { p.chat = performance.now() + 25000; if (m >= 0 && m < 4) this.feel(p, 1, m >= 2 ? this.mem[this.key(p)][1] : 'talk'); } return `${this.name(p)}: „${p.sc < .6 ? 'למה כל העולם נהיה ענק פתאום?!' : p.sc > 1.8 ? 'וואו! אני רואה מפה את הים!' : pick(this.era ? OLD : TALK)}”`; }
  sorry(p) { p.talk = 5; p.flee = 0; p.hi = 20; this.feel(p, 3, 'sorry'); return `${this.name(p)}: „${this.mood(p) < 0 ? 'אני עוד קצת כועס. אבל תודה שביקשת סליחה.' : 'בסדר, סולחים לך. רק תיזהר.'}”`; }
}
