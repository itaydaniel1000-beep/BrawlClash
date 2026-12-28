// being hit, falling, climbing, carrying the ball with two hands, and the god powers
import { THREE, clamp, lerp, angDiff } from './core.js';
import { sizeBuilding, settleBuilding, canSize } from './buildings.js';
const S = c => c.sc ?? c.s ?? 1;
export function makePhys(X) {
  const { P, sv, cars, peds, ball, me, solids, scene, cam, groundY, Snd, toast, K } = X, G = { on: false, frozen: false, fly: false, size: 1, want: 1, grab: null, shake: 0 }, V = () => new THREE.Vector3();
  const dir = V(); const look = () => { const c = Math.cos(X.pit()); return dir.set(Math.sin(X.yaw()) * c, -Math.sin(X.pit()), Math.cos(X.yaw()) * c); };
  const carOn = (x, z, y) => { for (const c of cars.dyn) { if (c === P.car || c.free?.held) continue; const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) + Math.abs(dz) > 6 * Math.max(1, c.sc)) continue; const f = Math.sin(c.yaw), q = Math.cos(c.yaw), L = cars.T[c.type].len * c.sc, top = (c.y || 0) + (c.type === 'bus' ? 3 : 1.4) * c.sc; if (Math.abs(dx * f + dz * q) < L && Math.abs(dx * q - dz * f) < c.sc && y > top - .4) return [c, top]; } return null; };
  G.floor = (x, z, y) => { const o = carOn(x, z, y); G.ride = o ? o[0] : null; return Math.max(groundY(x, z), solids.floor(x, z, y), o ? o[1] : 0); };
  const boom = v => { Snd.tone(70, .6, Math.min(.4, .4 * v), 'sine', 0, 26); Snd.hiss(240, .7, Math.min(.5, .5 * v), .5, 'lowpass'); }; const shake = v => { G.shake = Math.min(.7, Math.max(G.shake, v)); };

  // ---------------------------------------------------- the player falls and gets up
  G.knock = (vx, vz, vy = 3, cost = 16) => {
    if (G.on || P.room || P.car || P.ko && P.ko.t < .6) return false; if (ball.held) { ball.held = false; Object.assign(ball, { vx: vx * .8, vy: 3, vz: vz * .8 }); }
    P.act = P.sit = P.slide = P.climb = null; P.crouch = false; P.emote = 0; P.mode = 'walk'; X.kork.visible = false; P.ko = { t: 0, vx, vz, vy, a: 0, land: 0 }; if (Math.hypot(vx, vz) > .5) P.yaw = Math.atan2(-vx, -vz); P.speed = 0; sv.e = Math.max(5, sv.e - cost); sv.u = Math.max(0, sv.u - 5); sv.c = Math.max(0, sv.c - 6); me.play('swim', .12); Snd.S.crash(5); shake(.35); return true;
  };
  G.koTick = dt => {
    const k = P.ko; k.t += dt; const fl = X.water(P.x, P.z) ? -.5 : G.floor(P.x, P.z, P.y);
    if (!k.up) {
      k.vy -= 13 * dt; const n = Math.ceil(Math.hypot(k.vx, k.vz) * dt / .25) || 1; for (let i = 0; i < n; i++) { P.x += k.vx * dt / n; P.z += k.vz * dt / n; const ox = P.x, oz = P.z; if (solids.resolve(P, .35, P.y + .2)) { const dx = P.x - ox, dz = P.z - oz, m = Math.hypot(dx, dz) || 1, v = (k.vx * dx + k.vz * dz) / m; if (v < 0) { k.vx -= 1.3 * v * dx / m; k.vz -= 1.3 * v * dz / m; } } } P.y += k.vy * dt;
      if (P.y <= fl) { P.y = fl; if (k.vy < -3) { Snd.hiss(300, .12, .25, .7, 'lowpass'); k.vy *= -.25; } else k.vy = 0; const f = Math.exp(-dt * 4.5); k.vx *= f; k.vz *= f; if (!k.land) me.play('lie', .22); k.land += dt; } k.a = k.land ? lerp(k.a, 0, Math.min(1, dt * 9)) : lerp(k.a, .9, Math.min(1, dt * 5)); if (k.land > 1.7) { k.up = .01; me.play('crouch', .5); me.a.crouch && (me.a.crouch.timeScale = 0); }
    } else { k.up += dt; k.a = 0; if (k.up > .55) me.play('idle', .35); if (k.up > .85) { P.ko = null; P.safe = null; } }
    P.x = clamp(P.x, X.box[0] + 4, X.box[2] - 4); P.z = clamp(P.z, X.box[1] + 4, X.box[3] - 4); if (solids.inside(P.x, P.z, P.y + .5) && P.safe) [P.x, P.z] = P.safe; P.low = lerp(P.low || 0, k.up > .5 ? 0 : .95, Math.min(1, dt * 5)); me.g.position.set(P.x, P.y, P.z); me.g.rotation.x = -k.a; me.g.rotation.y = P.yaw;
  };
  // climbing on a car, a shed or a low roof
  G.climb = () => { const s = Math.sin(P.yaw), c = Math.cos(P.yaw); for (const d of [.7, 1.1, 1.5]) { const x = P.x + s * d, z = P.z + c * d, o = carOn(x, z, 99), top = Math.max(solids.floor(x, z, 60), o && Math.abs(o[0].v) < 1 ? o[1] : 0), h = top - P.y; if (h > .55 && h < 3.2 && !solids.inside(x, z, top + .3)) { P.climb = { t: 0, d: .45 + h * .28, a: [P.x, P.y, P.z], b: [x + s * .15, top, z + c * .15] }; P.act = null; P.crouch = false; me.play(me.a.vault ? 'vault' : 'crouch', .1, true); if (me.a.vault) me.a.vault.timeScale = me.a.vault.getClip().duration * .8 / P.climb.d; Snd.S.step(); return true; } } return false; };
  G.climbTick = dt => { const k = P.climb; k.t += dt; const u = Math.min(1, k.t / k.d), up = Math.min(1, u * 1.35), f = clamp((u - .55) / .45, 0, 1); P.x = lerp(k.a[0], k.b[0], f); P.z = lerp(k.a[2], k.b[2], f); P.y = lerp(k.a[1], k.b[1], up * up * (3 - 2 * up)); P.vy = 0; P.speed = 0; if (u >= 1) P.climb = null; me.g.position.set(P.x, P.y, P.z); me.g.rotation.y = P.yaw; };

  // ---------------------------------------------------- everything that can bump into everything
  const touchCar = (c, x, z, y, w) => { const s = S(c), dx = x - c.x, dz = z - c.z; if (Math.abs(dx) + Math.abs(dz) > 9 * Math.max(1, s)) return null; const f = Math.sin(c.yaw), q = Math.cos(c.yaw), L = cars.T[c.type].len * s, a = dx * f + dz * q, b = dx * q - dz * f; return Math.abs(a) < L + .45 && Math.abs(b) < s + w && y < (c.y || 0) + 1.25 * s && y > (c.y || 0) - 1.7 ? { a, b, f, q } : null; };
  const near = (x, z, r, f) => { const l = []; for (const c of cars.dyn) if (c !== P.car && !c.free?.held && Math.hypot(c.x - x, c.z - z) < r) l.push(c); for (const k in cars.parked) cars.parked[k].near(x, z, r + 7, (it, d) => d < r + (S(it) - 1) * 2 && l.push(it)); l.map(c => [Math.hypot(c.x - x, c.z - z), c]).sort((a, b) => a[0] - b[0]).slice(0, 26).forEach(([d, c]) => f(c, d)); };
  const freeHit = (kind, c, s) => {
    const d = Math.hypot(c.x - P.x, c.z - P.z); if (kind !== 'sweep') { if (d < 60) { Snd.S.crash(s * clamp(1.4 - d / 45, .1, 1)); shake(s * .03 * clamp(1 - d / 30, 0, 1)); } return; } const v = c.free; for (const p of peds.l) if (!p.off && !(p.ko && p.ko.t < .7) && touchCar(c, p.x, p.z, p.y, .35)) peds.knock(p, v.vx * .8, v.vz * .8, 3, 'car', !!v.god);
    if (P.walk && touchCar(c, P.x, P.z, P.y, .3)) G.knock(v.vx * .8, v.vz * .8, 3.5); if (s > 6) near(c.x, c.z, 1.5 + 1.6 * S(c), o => { if (o !== c && !o.free && Math.abs((o.y || 0) - (c.y || 0)) < 1.6) { cars.launch(o, v.vx * .55, 1.5, v.vz * .55, (Math.random() - .5) * 2); v.vx *= .6; v.vz *= .6; Snd.S.crash(s * .6); } });
  };
  // my car hit something at h m/s
  G.crash = h => { const c = P.car; Snd.S.crash(h); shake(h * .02); if (h < 4) return; const f = Math.sin(c.yaw), q = Math.cos(c.yaw), s = Math.sign(c.v) || 1, L = cars.T[c.type].len * c.sc; near(c.x + f * s * L * 1.6, c.z + q * s * L * 1.6, 3 * Math.max(.6, c.sc), o => { if (!o.free) cars.launch(o, f * s * h * .6, h > 14 ? 3.2 : .6, q * s * h * .6, (Math.random() - .5) * h * .16); }); };
  G.sim = (dt, want, honk) => {
    peds.secret = cars.god = G.on;     cars.freeTick(dt, freeHit); if (G.frozen) cars.draw(P); else cars.tick(dt, P, peds.l, want, honk); P.size = G.on ? G.size : 1; peds.tick(dt, P, cars, G.frozen); if (dt < .001) return; growTick(dt); eatTick(dt);
    if (P.walk && !P.climb) for (const c of cars.dyn) {
      if (c.free || c === P.car) continue; const big = G.size > 3 || c.sc < .45 * G.size, t = touchCar(c, P.x, P.z, P.y, G.size > 3 ? 1.2 : .35); if (!t) continue; const v = c.v, s = Math.sign(v);
      if (big || G.on && Math.abs(v) > 2 && t.a * s > 0) { const m = Math.hypot(t.a * t.f + t.b * t.q, t.a * t.q - t.b * t.f) || 1; cars.launch(c, -(t.a * t.f + t.b * t.q) / m * 9, 5, -(t.a * t.q - t.b * t.f) / m * 9, 3); boom(.6); shake(.3); }
      else if (Math.abs(v) > 2.4 && t.a * s > 0 && !G.frozen) { const w = Math.sign(t.b) || 1; if (G.knock(t.f * v * .72 + t.q * w * 1.6, t.q * v * .72 - t.f * w * 1.6, 2.2 + Math.abs(v) * .22)) { c.v *= .25; c.halt = 3.2; Snd.S.horn(.12); toast('„אוי! אתה בסדר?”'); } }
    }
    if (G.size > 3 && P.walk) { near(P.x, P.z, 2.2, c => { if (!c.free && P.y < 1.5) { const m = Math.hypot(c.x - P.x, c.z - P.z) || 1; cars.launch(c, (c.x - P.x) / m * 8, 4, (c.z - P.z) / m * 8, 2); boom(.4); } }); }
    if (P.car && P.car.sc > 1.6 && Math.abs(P.car.v) > 1) { const m = P.car; near(m.x, m.z, 2.1 * m.sc, o => { if (o.free || S(o) > m.sc * .6) return; const d = Math.hypot(o.x - m.x, o.z - m.z) || 1; cars.launch(o, (o.x - m.x) / d * 6 + Math.sin(m.yaw) * m.v * .5, 4, (o.z - m.z) / d * 6 + Math.cos(m.yaw) * m.v * .5, 3); boom(.4); }); }
    if (P.car && Math.abs(P.car.v) > 2.5) for (const p of peds.l) { if (p.off || p.ko && p.ko.t < 1) continue; const t = touchCar(P.car, p.x, p.z, p.y, .3); if (t) { const v = P.car.v, w = Math.sign(t.b) || 1; peds.knock(p, t.f * v * .7 + t.q * w * 2, t.q * v * .7 - t.f * w * 2, 2 + Math.abs(v) * .2, 'run'); P.car.v *= .7; Snd.S.crash(4); if (!G.on) { sv.u = Math.max(0, sv.u - 8); toast('„היי! תיזהר על הכביש!”'); } } }
    hold(dt); fx(dt);
  };

  // ---------------------------------------------------- carrying the ball: both arms are bent so that the hands really touch it
  const B = {}, sav = new Map(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), a = V(), b = V(), c3 = V(), bp = V(); let w = 0;
  const bone = n => B[n] ??= (() => { let r = null; me.o.traverse(o => { if (o.isBone && o.name === n) r = o; }); return r; })();
  const turn = (bn, ch, to, k) => { bn.getWorldPosition(a); ch.getWorldPosition(b); b.sub(a).normalize(); q1.setFromUnitVectors(b, c3.copy(to).sub(a).normalize()); q0.identity().slerp(q1, k); bn.getWorldQuaternion(q2); q0.multiply(q2); bn.parent.getWorldQuaternion(q2).invert(); sav.has(bn) || sav.set(bn, bn.quaternion.clone()); bn.quaternion.copy(q2.multiply(q0)); bn.updateWorldMatrix(false, true); };
  G.unpose = () => { for (const [b, q] of sav) b.quaternion.copy(q); sav.clear(); };
  // standing: arms hang down naturally
  const relax = () => { const k = me.cur === 'idle' && !P.sit ? me.a.idle.getEffectiveWeight() * .72 : 0; if (k < .05) return; me.g.updateWorldMatrix(true, true); const S = G.size, L = bone('LeftArm'), R = bone('RightArm'); if (!L || !R) return; const l = L.getWorldPosition(V()), r = R.getWorldPosition(V()), o = V().subVectors(l, r).setY(0).normalize(); for (const [n, A, p, q] of [['Left', L, l, 1], ['Right', R, r, -1]]) { const F = bone(n + 'ForeArm'), H = bone(n + 'Hand'); turn(A, F, V().copy(p).addScaledVector(o, q * .05 * S).setY(p.y - .5 * S), k); F.getWorldPosition(p); turn(F, H, V().copy(p).addScaledVector(o, -q * .02 * S).setY(p.y - .5 * S), k); } };
  G.pose = dt => {
    if (!ball.held) { w = 0; return relax(); } ball.ht = (ball.ht || 0) + dt; w = clamp((ball.ht - .3) / .3, 0, 1); const S = G.size, br = ball.r / S, s = Math.sin(P.yaw), c = Math.cos(P.yaw), L = bone('LeftArm'), R = bone('RightArm'); if (!L || !R) return; me.g.updateWorldMatrix(true, true); L.getWorldPosition(a); R.getWorldPosition(b); bp.addVectors(a, b).multiplyScalar(.5); let fx = b.z - a.z, fz = a.x - b.x; { const m = Math.hypot(fx, fz) || 1, g = fx * s + fz * c < 0 ? -1 : 1; fx *= g / m; fz *= g / m; } { const out = Math.max((.14 + br) * S, (.18 + br) * S - (bp.x - P.x) * fx - (bp.z - P.z) * fz); bp.x += fx * out; bp.z += fz * out; } bp.y -= .3 * S;
    if (w > 0) for (const [n, A] of [['Left', L], ['Right', R]]) { const F = bone(n + 'ForeArm'), H = bone(n + 'Hand'), e = V(), side = V(); A.getWorldPosition(e); side.copy(e).sub(bp).setY(0); const o = side.x * fz - side.z * fx > 0 ? 1 : -1; e.x += (fz * o * .1 + fx * .02) * S; e.z += (-fx * o * .1 + fz * .02) * S; e.y -= .25 * S; turn(A, F, e, w); turn(F, H, V().set(bp.x + fz * o * br * .85 * S, bp.y - .02 * S, bp.z - fx * o * br * .85 * S), w); }
    if (ball.ht < .3) { ball.y = Math.max(ball.y, ball.r); } else { const k = Math.min(1, w * w + .02); ball.x = lerp(ball.x, bp.x, k); ball.y = lerp(ball.y, bp.y, k); ball.z = lerp(ball.z, bp.z, k); } ball.m.visible = true; ball.m.scale.setScalar(ball.r / .13); ball.m.position.set(ball.x, ball.y, ball.z);
  };

  // ---------------------------------------------------- god powers
  const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); ring.visible = false; scene.add(ring);
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#e8f4ff', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); bolt.visible = false; bolt.frustumCulled = false; scene.add(bolt); bolt.material.color.multiplyScalar(6);
  G.blast = (x, z, r, k = 1) => {
    const y = groundY(x, z); near(x, z, r, (c, d) => { const u = 1 - d / r, m = Math.max(d, .5); cars.launch(c, (c.x - x) / m * (5 + 13 * u) * k, (3 + 7 * u) * k, (c.z - z) / m * (5 + 13 * u) * k, (Math.random() - .5) * 5); }); for (const p of peds.l) { const d = Math.hypot(p.x - x, p.z - z), u = 1 - d / r, m = Math.max(d, .4); if (!p.off && u > 0) peds.knock(p, (p.x - x) / m * (3 + 7 * u), (p.z - z) / m * (3 + 7 * u), 3 + 5 * u); }
    if (ball.on && !ball.held) { const d = Math.max(.5, Math.hypot(ball.x - x, ball.z - z)); if (d < r) { ball.god = true; ball.vx += (ball.x - x) / d * 12; ball.vz += (ball.z - z) / d * 12; ball.vy += 8; } } Object.assign(ring, { visible: true }); ring.position.set(x, y + .12, z); ring.R = r; ring.t = 0; boom(1); shake(.5);
  };
  G.lightning = () => {
    const d = look(), p = V().set(P.x, P.y + 1.6 * G.size, P.z); let i = 0; for (; i < 130; i++) { p.addScaledVector(d, 1); if (p.y < groundY(p.x, p.z) + .1 || i > 3 && solids.inside(p.x, p.z, p.y)) break; } const y0 = Math.max(groundY(p.x, p.z), Math.min(p.y, 90)), g = [], N = 44, sx = cam.position.z - p.z, sz = p.x - cam.position.x, m = Math.hypot(sx, sz) || 1; let ox = 0, oz = 0; const pts = []; for (let k = 0; k <= N; k++) { pts.push([p.x + ox, y0 + k / N * 110, p.z + oz, .1 + .5 * (k / N)]); ox += (Math.random() - .5) * 6; oz += (Math.random() - .5) * 6; }
    for (let k = 0; k < N; k++) { const A = pts[k], C = pts[k + 1], ex = sx / m, ez = sz / m, q = (P, s) => [P[0] + ex * P[3] * s, P[1], P[2] + ez * P[3] * s]; g.push(...q(A, -1), ...q(A, 1), ...q(C, 1), ...q(A, -1), ...q(C, 1), ...q(C, -1)); } bolt.geometry.dispose(); bolt.geometry = new THREE.BufferGeometry(); bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); bolt.t = 0; bolt.visible = true; G.blast(p.x, p.z, 9, .9); Snd.hiss(3200, .18, .5, .4); Snd.hiss(130, 1.8, .5, .5, 'lowpass');
  };
  // what is in the middle of the screen: a car, a person, the ball, a tree, a thing in the street or a whole building
  const TH = [5.6, 2.9, 9, 7.8, 5.9, 10.5, 1.9, 3.9], TR = [2, 1.2, 1.5, .8, 2.2, 1.9, 1, 1.6];
  const aim = (all, tol) => {
    const d = look(), o = cam.position, R = 60 + G.size * 8, h2 = d.x * d.x + d.z * d.z; let best = null, bs = tol, wall = null, tb = 1e9, by = null, bd = 2.4;
    { const p = V().copy(o); for (let t = 1; t < 240; t += .7) { p.copy(o).addScaledVector(d, t); if (p.y < .1) { tb = t; break; } if ((p.x - P.x) ** 2 + (p.z - P.z) ** 2 < .3) continue; const i = solids.inside(p.x, p.z, p.y); if (i) { tb = t; wall = i.ref; break; } } }
    const go = (k, it, x, y, z, h, r, f) => { const D = Math.hypot(x - P.x, z - P.z); if (D > R) return; if (D - r < bd && D > .01 && Math.abs(y - P.y) < 3 && Math.abs(angDiff(X.yaw(), Math.atan2(x - P.x, z - P.z))) < .55) { bd = D - r; by = { k, it, x, y, z, h, r, f }; } let t; if (h2 > .03) t = ((x - o.x) * d.x + (z - o.z) * d.z) / h2; else t = (y + h - o.y) * d.y; if (t < .6 || t > tb + r + 1.5) return; const py = o.y + d.y * t, m = Math.max(0, Math.hypot(o.x + d.x * t - x, o.z + d.z * t - z) - r), n = Math.max(0, y - py, py - y - h), s = Math.hypot(m, n) / (t + 3) + t * .0006; if (s < (wall ? Math.min(bs, tol * .4) : bs)) { bs = s; best = { k, it, x, y, z, h, r, f }; } };
    const car = (c, y) => { const s = S(c); go('car', c, c.x, y, c.z, (c.type === 'cart' ? 2.3 : c.type === 'bus' ? 3 : 1.4) * s, (c.type === 'bus' ? 2.4 : 1.1) * s); };
    for (const c of cars.dyn) if (c !== P.car) car(c, c.y || 0); for (const k in cars.parked) cars.parked[k].near(P.x, P.z, R, it => car(it, it.y || 0)); for (const p of peds.l) if (!p.off) go('ped', p, p.x, p.y, p.z, 1.7 * p.sc, .32 * p.sc); if (ball.on && !ball.held) go('ball', ball, ball.x, ball.y - ball.r, ball.z, ball.r * 2, ball.r);
    if (all) { for (const [f, h, r, k] of X.things()) f.near(P.x, P.z, R, it => { const s = it.s ?? 1, q = it.sy ?? s; go(k || 'thing', it, it.x, it.y || 0, it.z, h * q, r * s, f); }); for (const p of X.pets) go('pet', p, p.x, .1, p.z, .6 * (p.sc || 1), .4 * (p.sc || 1)); if (!best && wall) best = canSize(wall) ? { k: 'house', it: wall, x: wall.x, y: 0, z: wall.z, r: 0 } : { k: 'rock' }; }
    if (all) for (const b of tiny) if (!b.eaten) go('house', b, b.x, 0, b.z, b.h * b.s, wide(b) * b.s / 2);
    return best && best.k !== 'house' && best.k !== 'rock' ? best : by || best;
  };
  G.aim = () => aim(true, .07); G.treeSize = sp => [TH[sp] ?? 5, TR[sp] ?? 1.5];
  const pickUp = () => {
    const b = aim(false, .2); if (!b) return toast('תכוון למכונית, לאדם או לכדור'); let { k, it } = b; if (k === 'car') { it = cars.launch(it, 0, 0, 0); it.free.held = 1; } if (k === 'ped') { peds.knock(it, 0, 0, 0, 'grab'); it.ko.held = 1; } G.grab = { k, o: it }; Snd.tone(220, .5, .15, 'sine', 0, 560);
  };
  G.drop = () => { if (G.grab) release(0); };

  // ---------------------------------------------------- make anything smaller or bigger (hold J / K)
  const LIM = { car: [.05, 4], ped: [.12, 5], ball: [.2, 14], tree: [.03, 4], thing: [.03, 6], cat: [.3, 8], pet: [.3, 6], house: [.008, 2.5] }; let rs = null; const tiny = new Set(), wide = b => Math.max(b.ob.w, b.ob.d);
  const size = (k, it) => k === 'car' ? S(it) : k === 'house' ? it.s ?? 1 : k === 'tree' || k === 'thing' || k === 'cat' ? it.f ?? 1 : it.sc ?? 1;
  const setSize = (r, v) => {
    const { k, it, f } = r; if (k === 'car') { if (it.sc !== undefined) it.sc = v; else { it.s = v; cars.parked[it.type].touch(it); } } else if (k === 'ped') peds.size(it, v); else if (k === 'ball') { it.sc = v; it.r = .13 * v; it.m.scale.setScalar(v); it.y = Math.max(it.y, G.floor(it.x, it.z, it.y) + it.r); } else if (k === 'pet') { it.sc = v; it.g.scale.setScalar(v); } else if (k === 'house') sizeBuilding(it, v);
    else { it.o ||= [it.s ?? 1, it.sy ?? it.s ?? 1]; it.f = v; it.s = it.o[0] * v; it.sy = it.o[1] * v; const g = X.twins(f); if (g.length > 1) { it._m = null; for (const q of g) q.last = null; } else f.touch(it); }
  };
  // the size is final: new walls, new trunk, new bumpers
  const settle = r => {
    const { k, it } = r, v = size(k, it); if (k === 'car' && it.sc === undefined && !it.off) { cars.block(it); X.saveCars(); } else if (k === 'house') { settleBuilding(it, solids, it.C); v < .3 ? tiny.add(it) : tiny.delete(it); if (!P.room && solids.inside(P.x, P.z, P.y + .3)) { const y = solids.floor(P.x, P.z, 400); if (y < 90) P.y = y + .05; else for (let d = 1, a = Math.atan2(P.x - it.x, P.z - it.z), i = 0; i < 400; i++, d += .25) { const x = P.x + Math.sin(a + (i % 8) * .785) * d, z = P.z + Math.cos(a + (i % 8) * .785) * d; if (!solids.inside(x, z) && !solids.resolve({ x, z }, .5, .2)) { P.x = x; P.z = z; P.y = .13; break; } } P.vy = 0; P.safe = null; } for (const p of peds.l) if (!p.off && solids.inside(p.x, p.z, .3)) p.off = 2; }
    else if (r.f && k !== 'cat') { const a = it.sol0 ||= solids.at(it.x, it.z); if (a) { (it.sol || a).off = true; const tag = solids.tag; solids.tag = a.tag; it.sol = solids.round(it.x, it.z, a.r * v, a.h * v); solids.tag = tag; } }
  };
  const grow = d => {
    if (rs) { rs.d = d; rs.t = 0; rs.want = clamp(rs.want * (d > 0 ? 1.3 : 1 / 1.3), rs.lo, rs.hi); } else {
      const b = G.grab ? { k: G.grab.k, it: G.grab.o } : aim(true, .07); if (!b) return toast('תכוון למשהו'); if (b.k === 'rock') return toast('את זה אי אפשר לשנות'); const v = size(b.k, b.it); let [lo, hi] = LIM[b.k]; { const L = b.k === 'house' ? Math.max(wide(b.it), b.it.h) : b.k === 'car' && b.it.type === 'bus' ? 11 : b.k === 'tree' ? 11 : 0; if (L) lo = Math.min(lo, .27 / L); } rs = { ...b, d, lo, hi, t: 0, cur: v, want: clamp(v * (d > 0 ? 1.4 : 1 / 1.4), lo, hi) }; if (b.k === 'ped') peds.feel(b.it, d > 0 ? 1 : -1, d > 0 ? 'big' : 'small');
    }
    if (rs.want === rs.cur) { rs = null; Snd.S.no(); return toast(d > 0 ? 'זה הכי גדול שאפשר' : 'זה הכי קטן שאפשר'); } Snd.tone(d > 0 ? 220 : 620, .45, .16, 'triangle', 0, d > 0 ? 96 : 1250);
  };
  const growTick = dt => {
    const r = rs; if (!r) return; r.t += dt; const key = K[r.d > 0 ? 'KeyK' : 'KeyJ'] && r.t > .22; if (key) r.want = clamp(r.want * Math.exp(r.d * dt * 1.5), r.lo, r.hi); if (r.k === 'ped' && r.it.off || r.k === 'car' && (r.it.off || r.it.sc !== undefined && !cars.dyn.includes(r.it))) return rs = null;
    const c = r.cur; r.cur = Math.exp(lerp(Math.log(c), Math.log(r.want), Math.min(1, dt * 9))); if (Math.abs(r.cur / r.want - 1) < .01) r.cur = r.want; if (r.cur !== c) setSize(r, r.cur); if (r.k === 'house' && r.d > 0) shake(.06); if (r.cur === r.want && !key) { settle(r); if (r.want === r.hi) X.done('giant'); rs = null; }
  };
  // ---------------------------------------------------- eating: whatever fits into the mouth. A bigger god has a bigger mouth
  let bite = null; const front = (x, z, r) => { const d = Math.hypot(x - P.x, z - P.z) - r; return d < .9 + 1.1 * G.size && (d < .5 * G.size || Math.abs(angDiff(P.yaw, Math.atan2(x - P.x, z - P.z))) < 1.1) ? Math.max(0, d) : 99; };
  G.mouth = () => .3 * G.size;
  G.food = () => {
    if (!G.on || !P.walk || P.room || P.ko || bite || rs) return null; const m = G.mouth(); let b = null, bd = 90; const go = (k, it, L, x, y, z, name, f) => { if (L > m) return; const d = G.grab?.o === it ? 0 : Math.abs(y - P.y) > 2 * G.size + .6 ? 99 : front(x, z, L / 2); if (d < bd) { bd = d; b = { k, it, L, f, name }; } };
    const car = c => go('car', c, cars.T[c.type].len * 2 * S(c), c.x, c.y || 0, c.z, c.type === 'cart' ? 'עגלה' : c.type === 'bus' ? 'אוטובוס' : 'מכונית'); for (const c of cars.dyn) if (c !== P.car) car(c); const R = 4 + 3 * G.size; for (const k in cars.parked) cars.parked[k].near(P.x, P.z, R, car);
    for (const p of peds.l) if (!p.off) go('ped', p, 1.7 * p.sc, p.x, p.y, p.z, peds.name(p)); if (ball.on && !ball.held) go('ball', ball, ball.r * 2.6, ball.x, ball.y - ball.r, ball.z, 'כדור');
    for (const [f, h, r, k, n] of X.things()) f.near(P.x, P.z, R, it => { const s = it.s ?? 1, q = it.sy ?? s; go(k || 'thing', it, Math.max(h * q, 2 * r * s), it.x, it.y || 0, it.z, n || (k === 'tree' ? 'עץ' : k === 'cat' ? 'חתול' : 'חפץ'), f); }); for (const p of X.pets) go('pet', p, .6 * (p.sc || 1), p.x, 0, p.z, 'חיה'); for (const h of tiny) if (!h.eaten) go('house', h, Math.max(wide(h), h.h) * h.s, h.x, 0, h.z, 'בניין');
    return bd < 90 ? b : null;
  };
  G.eat = b => {
    let { k, it } = b; if (G.grab?.o === it) G.grab = null; if (k === 'car' && it.sc === undefined) it = cars.take(it); if (k === 'car') it.free = { held: 1 }; if (k === 'ped') { peds.quiet = 3; peds.knock(it, 0, 0, 0, 'grab'); it.ko.held = 1; it.spook = 0; } if (k === 'ball') it.vx = it.vy = it.vz = 0;
    if (b.f) { const a = it.sol || solids.at(it.x, it.z); if (a) a.off = true; } if (k === 'house') for (const o of it.sol) o.off = true; bite = { ...b, it, t: 0, s: size(k, it), x: it.x, y: it.y || 0, z: it.z }; Snd.S.eat(); if (me.a.pick) { P.act = null; }
  };
  const eatTick = dt => {
    const b = bite; if (!b) return; b.t += dt; const { k, it } = b, u = Math.min(1, b.t / .38), e = u * u, S0 = G.size, mx = P.x + Math.sin(P.yaw) * .16 * S0, mz = P.z + Math.cos(P.yaw) * .16 * S0, my = P.y + 1.5 * S0; if (k !== 'house' && k !== 'pet') { it.x = lerp(b.x, mx, e); it.z = lerp(b.z, mz, e); it.y = lerp(b.y, my, e) + Math.sin(u * 3.14) * .15 * S0; } if (k === 'ped' && it.off) return bite = null; setSize({ ...b, s: 0 }, Math.max(1e-3, b.s * (1 - .75 * e))); if (u < 1) return;
    bite = null; const own = k === 'pet' || k === 'car' && cars.mine.has(it) || k === 'house' && (it.C.front || []).some(q => q.b === it.i && q.p[0] === 'home');
    Snd.tone(95, .34, .22, 'sawtooth', .25, 62); if (own) { if (k === 'car') { it.free = null; it.sc = 1; it.y = P.y + .5; it.x = P.x + Math.sin(P.yaw) * (3 + S0); it.z = P.z + Math.cos(P.yaw) * (3 + S0); cars.launch(it, Math.sin(P.yaw) * 7, 4, Math.cos(P.yaw) * 7, 2); } else { setSize(b, 1); if (k === 'house') settle({ k, it }); } return toast('פחח! זה שלך, אז ירקת אותו החוצה'); }
    if (k === 'car') cars.dyn.splice(cars.dyn.indexOf(it), 1); else if (k === 'ped') { it.ko = null; it.off = 2; it.g.visible = false; } else if (k === 'ball') { it.on = false; it.m.visible = false; } else if (k === 'house') { it.eaten = true; sizeBuilding(it, 1e-4); settleBuilding(it, solids, it.C); for (const o of it.sol) o.off = true; for (const q of it.C.front || []) if (q.b === it.i) q.p[1] = 1e6; } else { it.off = true; it.x = b.x; it.z = b.z; for (const q of X.twins(b.f)) q.last = null; }
    X.fed(k); toast(k === 'ped' ? `בלעת את ${b.name}! עוד מעט תפגוש אותו במקום אחר בעיר` : `אכלת ${b.name}! טעים`);
  };
  G.eatEnd = () => { if (bite) { bite.t = 9; eatTick(.001); } };
  G.endGrow = () => { if (rs) { rs.cur = rs.want; setSize(rs, rs.cur); settle(rs); rs = null; } };
  // a small dot in the middle and a ring on the ground show what you are aiming at
  const mark = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff9a3d', transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide })); mark.visible = false; scene.add(mark); let mt = 0, tg = null; const dot = document.querySelector('#dot');
  const aimTick = dt => { if (!G.on || !P.walk || P.room) { mark.visible = false; return; } if ((mt -= dt) < 0) { mt = .12; tg = rs || G.grab ? null : aim(true, .07); if (tg && tg.k === 'rock') tg = null; dot.classList.toggle('on', !!tg); } mark.visible = !!(tg && tg.k !== 'house' && !rs && !G.grab); if (mark.visible) { const i = tg.it; mark.position.set(i.x, Math.max(groundY(i.x, i.z), tg.k === 'car' ? i.y || 0 : 0) + .05, i.z); mark.scale.setScalar(Math.max(.25, tg.r * 1.25 + .15)); } };

  const release = (sp) => { const g = G.grab, o = g.o, d = look(); G.grab = null; const v = sp * (g.k === 'ped' ? .55 : 1), vx = d.x * v, vy = d.y * v + (sp ? 4 : 0), vz = d.z * v; if (g.k === 'car') { o.free = { god: true, vx, vy, vz, wy: (Math.random() - .5) * 3, wp: sp ? 2 : 0, wr: sp ? 3 : 0, rest: 0, t: 0 }; } else if (g.k === 'ped') { if (o.ko) Object.assign(o.ko, { held: 0, vx, vy, vz, t: 0, land: 0, up: 0 }); } else Object.assign(o, { vx, vy, vz, god: true }); if (sp) { Snd.hiss(500, .3, .35, .6); Snd.S.kick(); } };
  const hold = dt => { const g = G.grab; if (!g) return; const o = g.o, d = look(), D = 4.5 + G.size * 2 + 2 * (g.k === 'ball' ? 1 : S(o)), k = Math.min(1, dt * 7); if (g.k === 'ped' && (o.off || !o.ko)) return G.grab = null; const y = Math.max(.6, P.y + 1.8 * G.size + d.y * D + 1); o.x = lerp(o.x, P.x + d.x * D, k); o.z = lerp(o.z, P.z + d.z * D, k); o.y = lerp(o.y || 0, y + Math.sin(performance.now() * .003) * .12, k); if (g.k === 'ball') o.vx = o.vy = o.vz = 0; };
  const fx = dt => { if (ring.visible) { ring.t += dt * 1.8; const u = ring.t; ring.scale.setScalar(.5 + ring.R * (1 - (1 - Math.min(1, u)) ** 2)); ring.material.opacity = .8 * Math.max(0, 1 - u); if (u > 1) ring.visible = false; } if (bolt.visible) { bolt.t += dt; bolt.material.opacity = bolt.t % .1 < .06 ? 1 : .35; if (bolt.t > .34) bolt.visible = false; } };
  G.view = dt => { aimTick(dt); if (Math.abs(G.size - G.want) > .004) { G.size = lerp(G.size, G.want, Math.min(1, dt * 5)); if (Math.abs(G.size - G.want) <= .004) G.size = G.want; me.g.scale.setScalar(G.size); } if (G.shake > .005) { const s = G.shake * .35; cam.position.x += (Math.random() - .5) * s; cam.position.y += (Math.random() - .5) * s; cam.position.z += (Math.random() - .5) * s; G.shake *= Math.exp(-dt * 6); } };
  G.toggle = () => { G.on = !G.on; if (!G.on) { if (G.grab) release(0); G.endGrow(); G.fly = G.frozen = false; G.want = 1; } else { P.ko = null; me.g.rotation.x = 0; } peds.secret = cars.god = G.on; document.body.classList.toggle('god', G.on); if (G.on) { Snd.S.win(); shake(.2); } else Snd.S.click(); marks(); };
  const marks = G.marks = () => { for (const [k, v] of [['KeyF', G.fly], ['KeyR', G.frozen], ['KeyZ', G.want !== 1], ['KeyQ', !!G.grab]]) document.querySelector(`#gods [data-k=${k}]`)?.classList.toggle('sel', v); };
  G.power = c => { if (!G.on) return false; const f = { KeyQ: () => G.grab ? release(27) : pickUp(), KeyF: () => { G.fly = !G.fly; P.act = P.sit = null; P.crouch = false; P.vy = 0; if (G.fly && P.y < 2) P.y += .4; }, KeyX: () => G.blast(P.x, P.z, 21), KeyL: G.lightning, KeyZ: () => { G.want = G.want === 1 ? 6 : G.want > 1 ? .3 : 1; Snd.tone(G.want > 1 ? 110 : 660, .5, .2, 'triangle', 0, G.want > 1 ? 55 : 990); }, KeyR: () => { G.frozen = !G.frozen; Snd.tone(G.frozen ? 700 : 200, .5, .15, 'sine', 0, G.frozen ? 120 : 800); }, KeyT: X.sky, KeyJ: () => grow(-1), KeyK: () => grow(1) }[c]; if (!f) return false; if (P.room) return true; f(); marks(); return true; };
  return G;
}
