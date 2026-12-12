// Super powers: the player types what they want (Enter opens the box) and it happens.
// By default a free AI with no key or account (Pollinations' open text endpoint, as in StoryWeaver) writes game code
// against the P helpers below and the game runs it. With the player's own Anthropic API key (kept only in this
// browser's localStorage, never in the repo) Claude does it instead. If neither answers, a small Hebrew parser
// covers the common powers.
import * as THREE from 'three';
import { HOME, GAS, G } from './world.js';

const KEY = 'rl_anthropic_key';
const MODEL = 'claude-opus-5-5';

export function initPowers(api) {
  const { player, world, camera, scene, ui } = api;
  const life = () => api.life, physics = () => api.physics;

  // ---------- people control (runs after the normal walking update) ----------
  let peopleMode = 'normal';
  world.afterUpdaters = world.afterUpdaters || [];
  world.afterUpdaters.push((dt, t, pl) => {
    if (peopleMode === 'normal') return;
    world.people.forEach((p, i) => {
      if (p.away) return;
      const P0 = p.g.position;
      if (peopleMode === 'freeze') { p.t -= (p.speed * dt) / (p.len || 10); if (p._fz) P0.copy(p._fz); else p._fz = P0.clone(); p.legL.rotation.x = p.legR.rotation.x = 0; }
      else if (peopleMode === 'dance') { p.t -= (p.speed * dt) / (p.len || 10); if (!p._fz) p._fz = P0.clone(); P0.copy(p._fz); P0.y = G + Math.abs(Math.sin(t * 6 + i)) * 0.25; p.g.rotation.y = t * 3 + i; p.armL.rotation.z = Math.sin(t * 8 + i) * 1.2; p.armR.rotation.z = -Math.sin(t * 8 + i) * 1.2; p.armL.rotation.x = p.armR.rotation.x = -2.4; }
      else if (peopleMode === 'follow' || peopleMode === 'flee') {
        p._fp ||= P0.clone(); const dir = new THREE.Vector3(pl.x - p._fp.x, 0, pl.z - p._fp.z); const d = dir.length();
        if (peopleMode === 'follow' && d > 2 + (i % 5) * 0.6) p._fp.addScaledVector(dir.normalize(), Math.min(d, 2.6 * dt));
        if (peopleMode === 'flee' && d < 30) p._fp.addScaledVector(dir.normalize(), -4 * dt);
        p.t -= (p.speed * dt) / (p.len || 10); P0.set(p._fp.x, G, p._fp.z); p.g.rotation.y = Math.atan2(pl.x - P0.x, pl.z - P0.z) + (peopleMode === 'flee' ? Math.PI : 0);
        const s = Math.sin(t * 10 + i) * 0.5; p.legL.rotation.x = s; p.legR.rotation.x = -s;
      }
    });
  });

  // ---------- the helpers both the parser and Claude use ----------
  const places = {
    home: [HOME.x - 8.6, HOME.z + 4.7], makolet: [49, 10], gas: [GAS.x - 14, GAS.z], park: [0, 80],
    roof: [HOME.x - 6, HOME.z, 22],
  };
  const P = {
    places,
    fly(on = true) { player.pw.fly = on; if (!on) player.vy = 0; return on ? 'עפים! רווח = למעלה, C = למטה' : 'נחתת'; },
    speed(x = 4) { player.pw.speed = x; return `מהירות ×${x}`; },
    jump(x = 4) { player.pw.jump = x; return `קפיצה ×${x}`; },
    size(x = 3) { player.pw.size = x; return `גודל ×${x}`; },
    noclip(on = true) { player.pw.noclip = on; return on ? 'עוברים דרך קירות' : 'קירות חזרו להיות מוצקים'; },
    teleport(a, b) { const q = typeof a === 'string' ? places[a] : [a, b]; if (!q) return 'לא מכיר את המקום'; player.x = q[0]; player.z = q[1]; if (q[2]) { player.pw.fly = true; player.jumpY = q[2]; } return 'שוגרת'; },
    time(h) { api.setHour(h); return `השעה ${h}:00`; },
    money(n = 1e6) { life().s.money += n; life().save?.(); return `+₪${n.toLocaleString()}`; },
    fillNeeds() { const s = life().s; for (const k of ['hunger', 'thirst', 'energy', 'hygiene', 'bladder', 'fun', 'health', 'social']) if (k in s && typeof s[k] === 'number') s[k] = 100; return 'כל המדדים מלאים'; },
    gravity(y = -1.6) { const ph = physics(); if (ph) ph.W.gravity = { x: 0, y, z: 0 }; return `כוח משיכה ${y}`; },
    spawn(kind = 'ball', n = 10, size = 0.4) {
      const ph = physics(); if (!ph) return 'אין פיזיקה';
      for (let i = 0; i < n; i++) {
        const col = new THREE.Color().setHSL(Math.random(), 0.7, 0.55), m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 });
        const geo = kind === 'box' ? new THREE.BoxGeometry(size, size, size) : new THREE.SphereGeometry(size / 2, 20, 14);
        const o = new THREE.Mesh(geo, m); o.castShadow = true;
        const a = player.yaw, r = 2 + Math.random() * 2;
        o.position.set(player.x - Math.sin(a) * r + (Math.random() - 0.5) * 2, player.y + 1.5 + i * size * 1.2, player.z - Math.cos(a) * r + (Math.random() - 0.5) * 2);
        scene.add(o); ph.addProp({ obj: o, name: kind === 'box' ? 'קופסה' : 'כדור', mass: kind === 'box' ? 3 : 0.6, shape: kind === 'box' ? 'box' : 'ball', mat: kind === 'box' ? 'wood' : 'ball' });
      }
      return `נוצרו ${n}`;
    },
    explode(radius = 12, force = 18) {
      const ph = physics(); let k = 0;
      for (const pr of ph?.props || []) { const t = pr.body.translation(), dx = t.x - player.x, dz = t.z - player.z, d = Math.hypot(dx, dz); if (d > radius || d < 0.01) continue; pr.body.wakeUp(); const f = force * pr.mass * (1 - d / radius); pr.body.applyImpulse({ x: dx / d * f, y: f * 0.8, z: dz / d * f }, true); k++; }
      for (const p of world.people) { if (Math.hypot(p.g.position.x - player.x, p.g.position.z - player.z) < radius) { p.side = 1.4; p.sideT = 2; world.say(p, 'אאאה!!'); } }
      return `בום! ${k} חפצים עפו`;
    },
    people(mode = 'normal') { peopleMode = mode; world.people.forEach((p) => { p._fz = null; p._fp = null; }); return { dance: 'כולם רוקדים', freeze: 'כולם קפאו', follow: 'כולם הולכים אחריך', flee: 'כולם בורחים ממך', normal: 'הכל חזר לרגיל' }[mode] || mode; },
    sayAll(text) { world.people.forEach((p) => !p.away && world.say(p, text, 5)); return 'כולם אמרו'; },
    reset() { Object.assign(player.pw, { speed: 1, jump: 1, size: 1, fly: false, noclip: false }); P.gravity(-9.81); P.people('normal'); return 'כל הכוחות כבויים'; },
  };

  // ---------- offline command parser (Hebrew) ----------
  const num = (t, d) => { const m = t.match(/(\d+(\.\d+)?)/); return m ? +m[1] : d; };
  const rules = [
    [/רגיל|תבטל|בטל הכל|ביטול/, () => P.reset()],
    [/תפסיק לעוף|לנחות|תנחית/, () => P.fly(false)],
    [/עוף|לעוף|טיסה|לטוס|תטוס/, () => P.fly(true)],
    [/דרך קירות|רוח רפאים|לעבור קירות/, () => P.noclip(true)],
    [/מהיר|ספיד|מהירות|לרוץ/, (t) => P.speed(num(t, 4))],
    [/קפיצה|לקפוץ|קופץ/, (t) => P.jump(num(t, 4))],
    [/ענק|גדול|תגדיל/, (t) => P.size(num(t, 3))],
    [/קטן|נמלה|תקטין/, () => P.size(0.3)],
    [/לילה/, () => P.time(22)], [/בוקר|צהריים|יום/, () => P.time(10)], [/ערב|שקיעה/, () => P.time(18.5)],
    [/כסף|מיליון|עשיר/, () => P.money(1e6)],
    [/אנרגיה|רעב|כוח מלא|מדדים|עייף/, () => P.fillNeeds()],
    [/ירח|כוח משיכה|בלי כובד|חלל/, () => P.gravity(-1.6)],
    [/פיצוץ|תפוצץ|בום|להעיף/, () => P.explode()],
    [/קופס/, (t) => P.spawn('box', num(t, 8))], [/כדור/, (t) => P.spawn('ball', num(t, 12))],
    [/רוקד|ריקוד|לרקוד/, () => P.people('dance')], [/יקפא|קפוא|תקפיא/, () => P.people('freeze')],
    [/אחרי|לעקוב/, () => P.people('follow')], [/יברחו|לברוח|בורחים/, () => P.people('flee')],
    [/הביתה|לבית/, () => P.teleport('home')], [/מכולת/, () => P.teleport('makolet')], [/דלק/, () => P.teleport('gas')], [/פארק|גינה/, () => P.teleport('park')], [/גג|למעלה/, () => P.teleport('roof')],
  ];
  const offline = (text) => { const out = []; for (const [re, fn] of rules) if (re.test(text)) out.push(fn(text)); return out; };

  // ---------- Claude (the player's own key) ----------
  const SYSTEM = `You are the built-in genie of a first-person life-simulation game set in an Israeli neighbourhood (three.js r160 + Rapier physics). The player has every power in the world and types wishes, usually in Hebrew. Make the wish happen by calling run_code with JavaScript (an async function body) that changes the running game. If a wish needs several steps, call run_code again after reading the result. Finish with ONE short sentence in Hebrew telling the player what happened. Never touch localStorage, never make network requests, and never reveal or read API keys.

In scope inside run_code: P, THREE, world, player, life, physics, camera, scene.
P helpers (each returns a short Hebrew status string):
- P.fly(on=true), P.speed(mult), P.jump(mult), P.size(mult), P.noclip(on=true), P.reset()
- P.teleport('home'|'makolet'|'gas'|'park'|'roof') or P.teleport(x, z)
- P.time(hour0to24), P.money(amountToAdd), P.fillNeeds()
- P.gravity(y) (Earth -9.81, Moon -1.6, positive y = everything floats up)
- P.spawn('ball'|'box', count, sizeMetres) — physics objects in front of the player
- P.explode(radius, force) — blasts physics objects away from the player; people scream
- P.people('dance'|'freeze'|'follow'|'flee'|'normal'), P.sayAll(text) — speech bubbles over every passer-by
Raw objects:
- player: {x, z, y (ground), jumpY (height above ground), yaw (0 faces -z), pitch, vx, vz, vy, pw:{speed,jump,size,fly,noclip}}
- world.people[]: each {g (THREE.Group, position/rotation), name, temper, speed, legL/legR/armL/armR/neck/head (bones)}; world.say(person, text, seconds)
- world.cars[] (each has .g THREE.Group), world.updaters (array of (dt,t)=>void run every frame — push one for ongoing effects), world.afterUpdaters ((dt,t,player)=>void, run after people move)
- physics.props[] (Rapier bodies: .body.applyImpulse({x,y,z},true), .body.translation(), .mass); physics.addProp({obj: mesh, name, mass, shape:'box'|'ball'|'cyl', mat:'wood'|'metal'|'plastic'|'ball'}) — add the mesh to scene first
- life.s: game state (money, food, energy, fun, social, hygiene 0-100, day); life.save()
- scene: THREE.Scene (scene.fog, scene.background exist); world.HOME is not exported — use P.places.
Units are metres, y is up, the ground is about y=0.15. Keep effects reasonable for performance (at most a few hundred new meshes).`;
  const TOOL = {
    name: 'run_code', strict: true,
    description: 'Runs JavaScript as the body of an async function inside the live game, with P, THREE, world, player, life, physics, camera and scene in scope. Returns the value the code returns (JSON-stringified) or the error message.',
    input_schema: { type: 'object', properties: { code: { type: 'string', description: 'Body of an async function. Use `return` to report a result.' } }, required: ['code'], additionalProperties: false },
  };
  let history = [], client = null, clientKey = null;
  const runCode = async (code) => {
    try {
      const fn = new Function('P', 'THREE', 'world', 'player', 'life', 'physics', 'camera', 'scene', `return (async () => {\n${code}\n})();`);
      const r = await fn(P, THREE, world, player, life(), physics(), camera, scene);
      return { text: JSON.stringify(r ?? 'ok').slice(0, 2000), err: false };
    } catch (e) { return { text: `Error: ${e.message}`, err: true }; }
  };
  const askClaude = async (text, key, onStep) => {
    const { Anthropic } = await import('./vendor/anthropic-sdk.js');
    if (!client || clientKey !== key) { client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true }); clientKey = key; history = []; }
    if (history.length > 60) history = [];   // start a fresh conversation rather than editing an old one
    history.push({ role: 'user', content: text });
    for (let step = 0; step < 6; step++) {
      const res = await client.beta.messages.create({
        model: MODEL, max_tokens: 16000, system: SYSTEM, tools: [TOOL], messages: history,
        output_config: { effort: 'low' }, cache_control: { type: 'ephemeral' },
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      });
      history.push({ role: 'assistant', content: res.content });
      if (res.stop_reason === 'refusal') return 'ה-AI סירב לבקשה הזאת.';
      const uses = res.content.filter((b) => b.type === 'tool_use');
      if (!uses.length || res.stop_reason !== 'tool_use') return res.content.filter((b) => b.type === 'text').map((b) => b.text).join(' ').trim() || 'בוצע.';
      const results = [];
      for (const u of uses) {
        const code = typeof u.input?.code === 'string' ? u.input.code : null;
        const r = code ? await runCode(code) : { text: 'Error: missing code', err: true };
        onStep?.(r.err ? '⚠️ מתקן…' : '✨ …');
        results.push({ type: 'tool_result', tool_use_id: u.id, content: r.text, is_error: r.err });
      }
      history.push({ role: 'user', content: results });
    }
    return 'עשיתי כמה צעדים, תבדוק את התוצאה.';
  };

  // ---------- free AI, no key (like StoryWeaver): Pollinations' open text endpoint ----------
  const FREE_URL = 'https://text.pollinations.ai/openai';
  const FREE_SYSTEM = SYSTEM.replace(/Make the wish happen by calling run_code[\s\S]*?what happened\./,
    'Make the wish happen by writing JavaScript (the body of an async function) inside ONE ```js code block; the game runs it and, if it throws, sends you the error so you can fix it. After the code block write ONE short Hebrew sentence (no code) telling the player what happened. If the wish needs no code, write only the sentence.')
    .replace(/Raw objects:/, 'The code runs with these in scope: P, THREE, world, player, life, physics, camera, scene.\nRaw objects:');
  let freeHist = [];
  const askFree = async (text, onStep) => {
    if (freeHist.length > 12) freeHist = freeHist.slice(-12);
    freeHist.push({ role: 'user', content: text });
    for (let step = 0; step < 3; step++) {
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 60000);
      let res;
      try {
        res = await fetch(FREE_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
          body: JSON.stringify({ model: 'openai', messages: [{ role: 'system', content: FREE_SYSTEM }, ...freeHist], private: true }) });
      } finally { clearTimeout(to); }
      if (!res.ok) throw Object.assign(new Error('free ' + res.status), { free: res.status });
      const data = await res.json();
      const reply = String(data?.choices?.[0]?.message?.content ?? '').trim();
      freeHist.push({ role: 'assistant', content: reply });
      const m = reply.match(/```(?:js|javascript)?\s*\n([\s\S]*?)```/i);
      const say = reply.replace(/```[\s\S]*?```/g, '').trim().split('\n').filter(Boolean).pop() || 'בוצע.';
      if (!m) return say;
      const r = await runCode(m[1]);
      if (!r.err) return say;
      onStep?.('⚠️ מתקן…');
      freeHist.push({ role: 'user', content: `The code threw: ${r.text}. Fix it and send the whole corrected code block again.` });
    }
    return 'ניסיתי כמה פעמים, תבדוק את התוצאה.';
  };

  // ---------- UI ----------
  const st = document.createElement('style');
  st.textContent = `#pw{position:fixed;left:50%;bottom:18%;transform:translateX(-50%);width:min(620px,92vw);display:none;z-index:50;direction:rtl}
#pw.on{display:block}#pw .box{background:rgba(18,20,28,.86);border:1px solid rgba(255,255,255,.18);border-radius:14px;padding:10px;color:#fff;font:15px Arial;backdrop-filter:blur(6px)}
#pw input{width:100%;box-sizing:border-box;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2);border-radius:9px;color:#fff;font:17px Arial;padding:10px 12px;outline:none}
#pw .row{display:flex;justify-content:space-between;gap:8px;margin-top:7px;font-size:12.5px;opacity:.8}#pw button{background:none;border:1px solid rgba(255,255,255,.25);color:#fff;border-radius:7px;padding:3px 9px;cursor:pointer;font:12.5px Arial}
#pwbtn{position:fixed;left:14px;bottom:76px;z-index:40;width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(18,20,28,.7);color:#fff;font-size:22px;cursor:pointer;display:none}`;
  document.head.appendChild(st);
  const wrap = document.createElement('div'); wrap.id = 'pw';
  wrap.innerHTML = `<div class="box"><input id="pwin" placeholder="✨ מה אתה רוצה לעשות? (למשל: תן לי לעוף, תגרום לכולם לרקוד)" autocomplete="off"><div class="row"><span id="pwst"></span><button id="pwkey"></button></div></div>`;
  document.body.appendChild(wrap);
  const btn = document.createElement('button'); btn.id = 'pwbtn'; btn.textContent = '✨'; document.body.appendChild(btn);
  const $ = (id) => document.getElementById(id), inp = $('pwin'), stat = $('pwst'), keyBtn = $('pwkey');
  const getKey = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
  const refreshKey = () => { keyBtn.textContent = getKey() ? 'קלוד מחובר ✓ (לנתק)' : 'לחבר קלוד (מפתח, לא חובה)'; stat.textContent = getKey() ? 'קלוד: אפשר לבקש כל דבר' : 'AI חינמי: אפשר לבקש כל דבר'; };
  keyBtn.onclick = () => {
    if (getKey()) { try { localStorage.removeItem(KEY); } catch {} refreshKey(); return; }
    const k = prompt('הדבק מפתח API של Anthropic (נשמר רק בדפדפן הזה):');
    if (k && k.trim()) { try { localStorage.setItem(KEY, k.trim()); } catch {} }
    refreshKey(); inp.focus();
  };
  let open = false, busy = false;
  const show = (on) => { open = on; wrap.classList.toggle('on', on); api.setTyping?.(on); if (on) { refreshKey(); document.exitPointerLock?.(); setTimeout(() => inp.focus(), 0); } else inp.blur(); };
  btn.onclick = () => show(!open);
  inp.addEventListener('keydown', async (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') return show(false);
    if (e.key !== 'Enter' || busy) return;
    const text = inp.value.trim(); if (!text) return show(false);
    const key = getKey();
    busy = true; stat.textContent = '✨ חושב…'; inp.disabled = true;
    try {
      const reply = key ? await askClaude(text, key, (s) => (stat.textContent = s)) : await askFree(text, (s) => (stat.textContent = s));
      ui.toast('✨ ' + reply); inp.value = ''; show(false);
    } catch (err) {
      if (err?.free || !key) stat.textContent = err?.free === 429 ? 'ה-AI החינמי עמוס, נסה עוד כמה שניות.' : 'אין חיבור ל-AI החינמי, השתמשתי בפקודות הבסיסיות.';
      else {
        const { Anthropic } = await import('./vendor/anthropic-sdk.js');
        if (err instanceof Anthropic.AuthenticationError) { stat.textContent = 'המפתח לא תקין.'; try { localStorage.removeItem(KEY); } catch {} }
        else if (err instanceof Anthropic.RateLimitError) stat.textContent = 'יותר מדי בקשות, נסה עוד רגע.';
        else if (err instanceof Anthropic.APIConnectionError) stat.textContent = 'אין חיבור לשרת של ה-AI.';
        else if (err instanceof Anthropic.APIError) stat.textContent = `שגיאת AI (${err.status ?? ''})`;
        else stat.textContent = 'משהו השתבש: ' + (err?.message || err);
      }
      const out = offline(text); if (out.length) { ui.toast('✨ ' + out.join(' · ')); inp.value = ''; }
      history = []; freeHist = [];
    } finally { busy = false; inp.disabled = false; }
  });
  return { P, show, get open() { return open; }, startUi: () => { btn.style.display = 'block'; } };
}
