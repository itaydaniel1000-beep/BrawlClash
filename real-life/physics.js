// Rigid-body physics for loose objects (Rapier, WASM). The flat's interior is an exact triangle-mesh collider,
// the rest of the city is boxes from the 2D collision map, and every registered prop is a dynamic body the
// player can pick up, carry (spring-held in front of the camera), rotate, throw, use, push or break.
// (On the real Google tiles, realworld.js feeds nearby tile triangles in through addStatic/removeStatic.)
import * as THREE from 'three';
import RAPIER from './vendor/rapier/rapier.es.js';

const v3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), box3 = new THREE.Box3();

export class Physics {
  async init(world, scene, sound) {
    await RAPIER.init();
    this.world = world; this.scene = scene; this.sound = sound;
    const W = this.W = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    W.timestep = 1 / 60;
    this.queue = new RAPIER.EventQueue(true);
    this.props = []; this.byCollider = new Map(); this.acc = 0; this.held = null; this.knockT = 0;
    // ground + raised city blocks
    W.createCollider(RAPIER.ColliderDesc.cuboid(600, 1, 600).setTranslation(0, -1, 0).setFriction(0.9));
    for (const bx of world.CENTERS) for (const bz of world.CENTERS) {
      W.createCollider(RAPIER.ColliderDesc.cuboid(world.BLOCK_HALF, world.G / 2, world.BLOCK_HALF).setTranslation(bx, world.G / 2, bz).setFriction(0.9));
    }
    // 2D collision map -> boxes (skip the flat: it gets an exact mesh)
    const hb = world.homeBounds, inHome = (c) => hb && c.x0 > hb.x0 - 0.6 && c.x1 < hb.x1 + 0.6 && c.z0 > hb.z0 - 0.6 && c.z1 < hb.z1 + 0.6;
    for (const c of world.colliders) {
      if (inHome(c)) continue;
      const w = c.x1 - c.x0, d = c.z1 - c.z0, area = w * d;
      const h = Math.min(w, d) < 0.5 && Math.max(w, d) > 2 ? 4 : area > 30 ? 12 : area > 12 ? 2.4 : 1.3;
      const col = W.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation((c.x0 + c.x1) / 2, h / 2, (c.z0 + c.z1) / 2).setFriction(0.7));
      c.phys = col;
    }
    // props first (they leave the static mesh), then the flat's triangles
    for (const p of world.propDefs) this.addProp(p);
    this.homeMesh(world.homeGroup);
    // the player shoves things around: kinematic capsule
    this.playerBody = W.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -10, 0));
    const pc = W.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.28).setCollisionGroups(0x0002ffff), this.playerBody);
    this.playerCol = pc;
  }

  homeMesh(root) {
    const verts = [], idx = []; let base = 0;
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || o.userData.noPhys || o.userData.propOf) return;
      const glass = o.material === this.world.M.glass;                   // closed window panes are solid
      if (!glass && o.material?.side === THREE.DoubleSide) return;      // curtains, leaf cards
      const g = o.geometry, pos = g.attributes.position; if (!pos) return;
      for (let i = 0; i < pos.count; i++) { v3.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); verts.push(v3.x, v3.y, v3.z); }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
      else for (let i = 0; i < pos.count; i++) idx.push(base + i);
      base += pos.count;
    });
    if (idx.length) this.W.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(verts), new Uint32Array(idx)).setFriction(0.8));
    this.tris = idx.length / 3;
  }

  // static triangle soup (real-world tile meshes); returns the collider so it can be removed when the tile goes away
  addStatic(verts, idx) {
    try { return this.W.createCollider(RAPIER.ColliderDesc.trimesh(verts, idx).setFriction(0.85)); } catch (e) { return null; }
  }
  removeStatic(col) { if (col) try { this.W.removeCollider(col, false); } catch { /* already gone */ } }

  addProp(def) {
    const o = def.obj;
    this.scene.attach(o); // keep its world transform, leave the static flat
    o.updateMatrixWorld(true);
    box3.setFromObject(o);
    const c = box3.getCenter(new THREE.Vector3()), s = box3.getSize(new THREE.Vector3());
    const hx = Math.max(0.01, s.x / 2), hy = Math.max(0.008, s.y / 2), hz = Math.max(0.01, s.z / 2);
    const body = this.W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.x, c.y + 0.002, c.z).setCcdEnabled(true).setLinearDamping(0.05).setAngularDamping(0.25).setCanSleep(true));
    let cd;
    if (def.shape === 'ball') cd = RAPIER.ColliderDesc.ball(Math.max(hx, hy, hz));
    else if (def.shape === 'cyl') cd = RAPIER.ColliderDesc.cylinder(hy, Math.max(hx, hz));
    else cd = RAPIER.ColliderDesc.cuboid(hx, hy, hz);
    const mat = { wood: [0.6, 0.25], glass: [0.4, 0.2], ceramic: [0.45, 0.15], soft: [0.9, 0.05], metal: [0.35, 0.3], plastic: [0.5, 0.35], ball: [0.6, 0.7], food: [0.7, 0.2] }[def.mat || 'plastic'];
    cd.setMass(def.mass).setFriction(mat[0]).setRestitution(mat[1]).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(def.mass * 25);
    const col = this.W.createCollider(cd, body);
    const p = { ...def, body, col, off: o.position.clone().sub(c), q0: o.quaternion.clone(), home: c.clone(), size: s.clone(), alive: true };
    o.traverse((m) => { if (m.isMesh) { m.userData.propOf = p; m.userData.noPhys = true; m.userData.action = { label: () => this.label(p), run: () => this.grab(p) }; this.world.interact.push(m); } });
    this.byCollider.set(col.handle, p); this.props.push(p);
    return p;
  }

  label(p) {
    if (p.mass > 25) return `${p.name} – כבד מדי להרים, אפשר לדחוף`;
    return `להרים ${p.name}` + (p.use ? ` · F – ${p.use.label}` : '');
  }
  grab(p) {
    if (!p.alive) return;
    if (p.mass > 25) { this.sound?.play('tap'); return; }
    if (this.held) this.drop();
    this.held = p; p.rotY = 0;
    p.body.setGravityScale(0, true); p.body.wakeUp();
    p.col.setCollisionGroups(0x0001fffd); // held things don't collide with the player's own capsule
    this.sound?.play('tap');
    if (!this.hinted) { this.hinted = true; this.world.life?.ui.toast('קליק – לזרוק · E – להניח · F – להשתמש · R – לסובב'); }
  }
  drop(throwDir, power = 0) {
    const p = this.held; if (!p) return;
    this.held = null;
    p.body.setGravityScale(1, true);
    p.col.setCollisionGroups(0xffffffff);
    if (throwDir) {
      const sp = Math.min(16, power / Math.sqrt(Math.max(0.15, p.mass)));
      const lv = p.body.linvel();
      p.body.setLinvel({ x: lv.x * 0.3 + throwDir.x * sp, y: lv.y * 0.3 + throwDir.y * sp + 1, z: lv.z * 0.3 + throwDir.z * sp }, true);
      p.body.setAngvel({ x: (Math.random() - 0.5) * 6, y: (Math.random() - 0.5) * 6, z: (Math.random() - 0.5) * 6 }, true);
    } else {
      const lv = p.body.linvel(); p.body.setLinvel({ x: lv.x * 0.2, y: Math.min(0, lv.y), z: lv.z * 0.2 }, true);
    }
  }
  useHeld() {
    const p = this.held; if (!p?.use) return false;
    const keep = p.use.run(p);
    if (keep === false) this.remove(p);
    return true;
  }
  remove(p) {
    if (this.held === p) this.held = null;
    p.alive = false; this.W.removeRigidBody(p.body); this.byCollider.delete(p.col.handle);
    p.obj.removeFromParent();
    p.obj.traverse((m) => { const i = this.world.interact.indexOf(m); if (i >= 0) this.world.interact.splice(i, 1); });
  }
  shatter(p, at) {
    // replace the object with a few shards that scatter
    const mat = (p.obj.isMesh ? p.obj : p.obj.children.find((c) => c.isMesh))?.material;
    const n = 6, r = Math.max(p.size.x, p.size.z) * 0.22;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.TetrahedronGeometry(r * (0.6 + Math.random() * 0.6)), mat); m.castShadow = true;
      m.position.set(at.x + (Math.random() - 0.5) * r * 2, at.y + 0.03, at.z + (Math.random() - 0.5) * r * 2);
      this.scene.add(m);
      const sp = this.addProp({ obj: m, name: 'שבר', mass: 0.02, shape: 'ball', mat: 'glass', shard: true });
      sp.body.setLinvel({ x: (Math.random() - 0.5) * 3, y: 1 + Math.random() * 2, z: (Math.random() - 0.5) * 3 }, true);
    }
    this.remove(p);
    this.sound?.play('glass');
    this.world.life?.broke(p);
  }

  step(dt, player, camera) {
    // player capsule follows the walker
    this.playerBody.setNextKinematicTranslation({ x: player.x, y: player.y + 0.85 + (player.jumpY || 0), z: player.z });
    // spring the held object to a point in front of the eyes
    const p = this.held;
    if (p) {
      const dir = camera.getWorldDirection(v3).clone();
      const dist = 0.75 + Math.max(p.size.x, p.size.y, p.size.z) * 0.6;
      const tgt = camera.position.clone().addScaledVector(dir, dist); tgt.y -= 0.12;
      const t = p.body.translation();
      // if it got stuck far behind a wall, let go
      const gap = Math.hypot(tgt.x - t.x, tgt.y - t.y, tgt.z - t.z);
      if (gap > 1.6) this.drop();
      else {
        const k = 14 / Math.max(1, Math.sqrt(p.mass)), max = 9;
        let vx = (tgt.x - t.x) * k, vy = (tgt.y - t.y) * k, vz = (tgt.z - t.z) * k;
        const l = Math.hypot(vx, vy, vz); if (l > max) { vx *= max / l; vy *= max / l; vz *= max / l; }
        p.body.setLinvel({ x: vx, y: vy, z: vz }, true);
        // turn it to face the same way relative to the camera (plus the player's own R rotations)
        const want = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (camera.rotation.y || 0) + p.rotY);
        const r = p.body.rotation(); q4.set(r.x, r.y, r.z, r.w);
        const dq = want.clone().multiply(q4.clone().invert());
        if (dq.w < 0) { dq.x = -dq.x; dq.y = -dq.y; dq.z = -dq.z; dq.w = -dq.w; }
        const ang = 2 * Math.acos(Math.min(1, dq.w)), sn = Math.sqrt(1 - dq.w * dq.w) || 1;
        const w = Math.min(ang * 8, 12);
        p.body.setAngvel({ x: dq.x / sn * w, y: dq.y / sn * w, z: dq.z / sn * w }, true);
      }
    }
    this.acc += Math.min(dt, 0.1);
    let n = 0;
    while (this.acc >= this.W.timestep && n < 4) { this.W.step(this.queue); this.acc -= this.W.timestep; n++; }
    if (n === 4) this.acc = 0;
    // impacts: knocks, and breakables that hit too hard
    this.knockT -= dt;
    this.queue.drainContactForceEvents((e) => {
      const f = e.totalForceMagnitude();
      for (const h of [e.collider1(), e.collider2()]) {
        const pr = this.byCollider.get(h); if (!pr || !pr.alive || pr.shard) continue;
        const rel = f / pr.mass; pr.maxRel = Math.max(pr.maxRel || 0, rel);
        if (pr.breakable && rel > 600 && pr !== this.held) { this.shatter(pr, pr.body.translation()); continue; }
        if (this.knockT <= 0 && rel > 60) { this.knockT = 0.06; this.sound?.knock(Math.min(1, rel / 600), pr.mat); }
      }
    });
    // sync meshes
    for (const pr of this.props) {
      if (!pr.alive) continue;
      const t = pr.body.translation();
      if (t.y < pr.home.y - 40) { /* fell through the world: put it back */ pr.body.setTranslation({ x: pr.home.x, y: pr.home.y + 0.3, z: pr.home.z }, true); pr.body.setLinvel({ x: 0, y: 0, z: 0 }, true); }
      if (pr.body.isSleeping() && pr.synced) continue;
      const r = pr.body.rotation(); q4.set(r.x, r.y, r.z, r.w);
      pr.obj.position.copy(pr.off).applyQuaternion(q4).add(v3.set(t.x, t.y, t.z));
      pr.obj.quaternion.copy(q4).multiply(pr.q0);
      pr.synced = true;
      pr.tick?.(pr, t);
      if (pr.litter && pr !== this.held) { // dropped into the recycling cage?
        const c = this.world.cage;
        if (c && Math.abs(t.x - c.x) < 0.55 && Math.abs(t.z - c.z) < 0.55 && t.y < 1.9) { this.remove(pr); this.world.life?.recycled(); }
      }
    }
  }
}
