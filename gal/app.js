import { html, render, useState, useEffect, useRef } from './preact.js';
import { sea, tide, confetti, breakWave, rising, poster } from './sea.js?v=8';
import { night } from './night.js?v=8';
import { surf } from './surf.js?v=8';
import * as snd from './sound.js?v=8';

const LOCAL = ['127.0.0.1', 'localhost'].includes(location.hostname);
const PV = location.hash === '#pv' && parent !== window; // תצוגה חיה בתוך לשונית העריכה
const API = LOCAL ? (new URLSearchParams(location.search).get('api') || '') : 'https://gal-bar-mitzva.netlify.app';
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { if (PV) return; try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
let token = ls.get('gal-token');
if (!token) { token = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''); ls.set('gal-token', token); }
try { navigator.storage?.persist?.(); } catch {}
const imgUrl = id => id ? `${API}/img/${id}` : null, audUrl = id => `${API}/aud/${id}`;
let as = null, pending = null, tab = ls.get('gal-tab') || 'main', mark = null, lobby = true; // lobby: מנהל בתור שחקן מתחיל ממסך הפתיחה, כמו השחקן עצמו
// חזרה: עותק נפרד, רק למנהל. persona: מנהל שמסתכל בעיניים של גל או של אורח
let demoOn = ls.get('gal-demo') === '1', persona = null;
// טקסט שאפשר לערוך בלחיצה, עם גודל וצבע שהמנהל בחר
const tx = k => { const st = S.cfg.ui.style[k] || {}; return { 'data-k': k, class: mark === k ? 'picked' : null, style: `${st.size && st.size !== 1 ? `zoom:${st.size};` : ''}${st.color ? `color:${st.color}` : ''}` }; };
const txc = (k, c) => { const o = tx(k); return { ...o, class: c + (o.class ? ' ' + o.class : '') }; };

// ---------- חיבור לשרת ----------
let S = null, skew = 0, net = true, toastMsg = null, dialog = null, place = ls.get('gal-place') || 'home', timer, busy = false, lastTouch = Date.now();
const subs = new Set(), draw = () => subs.forEach(f => f({}));
const isScreen = () => location.hash.startsWith('#screen'), isDemo = () => !PV && (isScreen() ? location.hash === '#screen-demo' : demoOn), seenKey = () => (isDemo() ? 'gal-demo-seen' : 'gal-seen');
function setDemo(on, per = null) { demoOn = on; persona = on ? per : null; ls.set('gal-demo', on ? '1' : null); as = null; S = null; place = 'home'; lobby = true; scrollTo(0, 0); draw(); return act2(); }
async function demo(act) { try { await call('demo', { act }); } catch (e) { toast(e.known ? e.message : 'אין חיבור כרגע'); return false; } if (act === 'start') ls.set('gal-demo-seen', null); await setDemo(act === 'start'); return true; }
const now = () => Date.now() + skew;
let moonShow = false, moonT;
const shaking = ms => S?.shake && now() < S.shake.until + ms;
const num = v => parseInt(v, 10) || 0;
async function call(op, p, extra) {
  const c = new AbortController(), k = setTimeout(() => c.abort(), 15000);
  try { const r = await fetch(API + '/api', { method: 'POST', body: JSON.stringify({ token, op, p, ...(as ? { as } : {}), ...(isDemo() ? { demo: 1, ...(persona && !isScreen() ? { persona } : {}) } : {}), ...extra }), signal: c.signal }); const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error || 'תקלה רגעית'), { known: true, status: r.status }); return j; }
  finally { clearTimeout(k); }
}
function accept(j) {
  skew = j.now - Date.now(); if (j.same) return;
  if (j.role === 'admin' && as && j.as !== as) { if (j.admin.guests[as] || as === 'groom') return; as = null; toast('האורח הזה נמחק'); }
  if (j.role === 'admin' && !as && j.as) return;
  const gone = S?.role === null && S.guest && !j.guest && !j.role;
  if (S && num(j.v) < num(S.v) && num(S.v) - num(j.v) < 1000 && num(j.v) > 1) return; // תשובה ישנה שהגיעה באיחור
  if (j.shake && j.shake.id !== S?.shake?.id) for (const x of [100, 6100]) setTimeout(draw, Math.max(0, j.shake.until - now() + x)); // השרת לא שולח עדכון כשהנענוע נגמר
  if (S && S.opened === false && j.opened && j.role !== 'groom' && !isScreen() && j.cfg.vis.moon) moonShow = true;
  clearTimeout(moonT); if (j.moonAt && j.moonAt - now() < 864e5) moonT = setTimeout(poll, Math.max(500, j.moonAt - now() + 350)); // כולם רואים את הפתיחה באותו רגע
  S = j; if (gone) { place = 'home'; ls.set('gal-place', 'home'); } paint(); if (j.role === 'groom' && !j.open) setTimeout(() => ls.set(seenKey(), null)); }
function paint() { const j = S, t = j.cfg.theme, r = document.documentElement.style; r.setProperty('--bg', t.bg); r.setProperty('--gold', t.gold); r.setProperty('--ink', t.ink);
  document.querySelector('meta[name=theme-color]').content = t.bg;
}
function every() {
  const idle = Date.now() - lastTouch > 300000;
  if (isScreen()) return 1500;
  if (S?.role === 'groom') return S.open ? (S.live ? 1500 : 2500) : idle ? 3000 : 1500;
  if (S?.role === 'admin') return idle ? 10000 : 2000;
  if (S?.guest?.live || shaking(0)) return 1800;
  return idle ? 15000 : 4000;
}
async function poll() {
  clearTimeout(timer); if (busy || PV) return; busy = true;
  const mode = `${isDemo()}${persona}${as}`; try { const j = await call('poll', {}, { since: S?.v, screen: isScreen() || undefined }), was = net; if (mode !== `${isDemo()}${persona}${as}`) { busy = false; return poll(); } net = true; accept(j); if (!j.same || !was) draw(); }
  catch (e) { if (isDemo() && !isScreen() && [410, 403].includes(e.status)) { busy = false; toast('החזרה הסתיימה'); return setDemo(false); } if (net) { net = false; draw(); } }
  busy = false; if (!document.hidden) timer = setTimeout(poll, net ? every() : 3000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastTouch = Date.now(); poll(); } });
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { const wasIdle = Date.now() - lastTouch > 300000; lastTouch = Date.now(); if (wasIdle) poll(); }, { passive: true });
addEventListener('hashchange', () => { S = null; draw(); poll(); });

let chain = Promise.resolve();
function act(op, p) {
  if (PV) return Promise.resolve(false);
  const run = chain.then(async () => { try { const j = await call(op, p); net = true; if (!isScreen()) accept(j); draw(); return true; } catch (e) { toast(e.known ? e.message : 'אין חיבור כרגע. נסו שוב בעוד רגע'); return false; } });
  chain = run.catch(() => {}); return run;
}
const adm = (op, p) => act('admin.' + op, p);
let tt; function toast(m) { toastMsg = m; clearTimeout(tt); tt = setTimeout(() => { toastMsg = null; draw(); }, 4200); draw(); }
const ask = (title, text, yes, no = 'ביטול') => new Promise(r => { dialog = { title, text, yes, no, r }; draw(); });
const setAs = v => { as = v; lobby = true; S = { ...S, v: '0', guest: undefined }; draw(); return act2(); };
async function act2() { try { accept(await call('poll', {})); } catch { toast('אין חיבור כרגע'); } draw(); }
const setTab = k => { ls.set('gal-tab', k); tab = k; lobby = true; scrollTo(0, 0); if (k !== 'guest' && as) setAs(null); else draw(); };
const setLobby = on => { lobby = on; scrollTo(0, 0); draw(); };
const go = p => { if (S?.role === 'admin') return setLobby(p === 'home'); place = p; ls.set('gal-place', p); scrollTo(0, 0); draw(); };
const device = () => { const u = navigator.userAgent; return /iPhone|Android.*Mobile/i.test(u) ? 'טלפון' : /iPad|Android/i.test(u) ? 'טאבלט' : 'מחשב'; };

// ---------- זמן ישראל ----------
function ilToMs(d, t) { const g = Date.parse(`${d}T${t}:00Z`); const off = x => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(x).map(p => [p.type, p.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - x; }; return g - off(g - off(g)); }
const fmt = (ms, o) => new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', ...o }).format(ms);
const dayText = d => fmt(Date.parse(d + 'T12:00:00Z'), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

// ---------- חלקים ----------
const Canvas = ({ paint, cls, label }) => { const r = useRef(); useEffect(() => paint(r.current), []); return html`<canvas ref=${r} class=${cls} role=${label ? 'img' : null} aria-label=${label} aria-hidden=${label ? null : 'true'}></canvas>`; };
function Sea({ word, size = .5, cy = .5, cls = '', storm = 0 }) { const o = useRef({}); o.current = { word, size, cy, storm }; return html`<${Canvas} cls=${'sea ' + cls} paint=${c => sea(c, () => o.current)} />`; }
function Tide({ to }) {
  const r = useRef(to); r.current = to; const first = useRef(Math.max(1, to - now()));
  const get = () => { const s = Math.max(0, Math.floor((r.current - now()) / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    return { parts: [d, h, m, s % 60], fill: [Math.min(.94, d / 7), h / 24, m / 60, (s % 60) / 60].map(x => .05 + x * .9) }; };
  const p = get().parts; return html`<${Canvas} cls="tide" label=${`נשארו ${p[0]} ימים, ${p[1]} שעות ו-${p[2]} דקות`} paint=${c => tide(c, get)} />`;
}
const Rule = () => html`<svg class="rule" viewBox="0 0 240 14" aria-hidden="true"><path d="M0 7c10-8 20-8 30 0s20 8 30 0 20-8 30 0 20 8 30 0 20-8 30 0 20 8 30 0 20-8 30 0 20 8 30 0"/></svg>`;
function useTick(ms = 1000) { const [, f] = useState(); useEffect(() => { const i = setInterval(() => f({}), ms); return () => clearInterval(i); }, []); }
function Field({ value, save, area, label, max = 240, type = 'text', ph, id }) {
  const [d, setD] = useState(value ?? ''), foc = useRef(false), t = useRef(), last = useRef(value ?? ''), [st, setSt] = useState('');
  useEffect(() => { if (!foc.current) { setD(value ?? ''); } last.current = value ?? ''; }, [value]);
  const push = async v => { clearTimeout(t.current); if (v === last.current) return; setSt('שומר…'); const ok = await save(v); setSt(ok ? 'נשמר' : 'לא נשמר'); setTimeout(() => setSt(''), 1800); };
  const p = { value: d, maxlength: max, placeholder: ph, type, onFocus: () => { foc.current = true; }, onBlur: e => { foc.current = false; push(e.target.value); },
    onInput: e => { const v = e.target.value; setD(v); clearTimeout(t.current); t.current = setTimeout(() => push(v), 900); } };
  return html`<label class="field"><span class="lab">${label}<i aria-live="polite">${st}</i></span>${area ? html`<textarea rows="2" ...${p}></textarea>` : html`<input ...${p} />`}</label>`;
}
const Switch = ({ on, set, label, sub }) => html`<button class="switch" role="switch" aria-checked=${on ? 'true' : 'false'} onClick=${() => set(!on)}><span>${label}${sub && html`<small>${sub}</small>`}</span><b></b></button>`;
const Duck = () => html`<svg class="duck" viewBox="0 0 200 130" aria-hidden="true"><path d="M52 78c-6-30 18-34 30-24 6-26 46-26 48 2 1 14-10 18-8 26 16 4 34-6 42-16 4 34-20 48-56 48-34 0-52-12-56-36z"/><path d="M130 50l20 5-19 8"/><circle cx="114" cy="48" r="3"/><path d="M8 108c14-12 28-12 42 0s28 12 42 0 28-12 42 0 28 12 42 0"/></svg>`;

// ---------- הלילה: ירח, קרן אור וארמון ----------
const HOURS6 = 21600000, climb = at => (at ? 1 - Math.sqrt(Math.min(HOURS6, Math.max(0, at - now())) / HOURS6) * .56 : .44); // תמיד גבוה מספיק כדי שיראו אותו
// כמה חלונות כבר ראיתי נדלקים. מי שנכנס מאז מקבל רגע משלו
const litSeen = {}, sawKey = () => (isDemo() ? 'demo' : 'real');
function Night({ at, open, hz = .5, k, cls = 'full' }) { const o = useRef({}), q0 = useRef(null), sk = sawKey(); litSeen[sk] ??= S.lit || 0; if (litSeen[sk] > (S.lit || 0)) litSeen[sk] = S.lit || 0; o.current = { at, open, hz, k, lit: S.lit || 0, seen: litSeen[sk], saw: n => { litSeen[sk] = n; } }; if (open && q0.current === null) q0.current = performance.now();
  return html`<${Canvas} cls=${'sea ' + cls} label="ירח מעל ארמון בים" paint=${c => night(c, () => { const v = o.current; return { p: v.open ? lastClimb : (lastClimb = climb(v.at)), q: v.open ? (performance.now() - q0.current) / 1000 : null, hz: v.hz, k: v.k, lit: v.lit, seen: v.seen, saw: v.saw }; })} />`; }
let lastClimb = .44;
// הרגע עצמו: הירח בשיא, הקרן פוגעת בכוכב, השערים נפתחים, וגל זהב יוצא מהם
function Moon({ done, hz = .66, mute }) { const [w, setW] = useState(false); useEffect(() => { if (!mute) snd.play('moon', S.cfg.vis.sound); const t = setTimeout(() => setW(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 400 : 5600); return () => clearTimeout(t); }, []);
  return html`<${Night} open hz=${hz} />${w && html`<${Canvas} cls="fx" paint=${c => { let d = false; const go = () => { if (!d) { d = true; done(); } }; return breakWave(c, go, go); }} />`}`; }

// הפתיחה מעל כל מסך: אצל אורחים ומנהלים ברגע האמת, או בצפייה מוקדמת של מנהל
function MoonPeek({ close, auto, mute }) { const [st, setSt] = useState('moon'); useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; if (!mute) snd.unlock(); return () => { document.body.style.overflow = o; }; }, []); useEffect(() => { if (st === 'hello' && auto) { const t = setTimeout(close, 6500); return () => clearTimeout(t); } }, [st]);
  return html`<div class="peek unlock">${st === 'moon' ? html`<${Moon} mute=${mute} done=${() => setSt('hello')} />` : html`<${Sea} word=${S.cfg.texts.heroName} size=${.52} cy=${.36} cls="full" /><div class="lockbox"><h1>${S.cfg.texts.unlockTitle}</h1></div><${Canvas} cls="fx" paint=${c => confetti(c, 180, 'top')} />`}<button class="btn line shut" onClick=${close}>סגירה</button></div>`; }

// ---------- גל של כולם ----------
function Shake() { // בטלפון
  useTick(200); const k = S.shake, T = S.cfg.texts, st = useRef({ n: 0, sent: -1, last: 0, g: null }), [on, setOn] = useState(false), t = now(), run = t >= k.at && t < k.until;
  const hit = () => { const x = st.current, m = performance.now(); if (now() < k.at || now() > k.until || m - x.last < 110) return; x.last = m; x.n++; navigator.vibrate?.(12); };
  const start = async () => { try { if (window.DeviceMotionEvent?.requestPermission) await DeviceMotionEvent.requestPermission(); } catch {} setOn(true); snd.unlock(); };
  useEffect(() => { if (!on) return; const f = e => { const a = e.accelerationIncludingGravity || e.acceleration; if (!a || a.x === null) return; const p = st.current.g; st.current.g = [a.x, a.y, a.z]; if (p && Math.hypot(a.x - p[0], a.y - p[1], a.z - p[2]) > 9) hit(); }; addEventListener('devicemotion', f); const i = setInterval(() => { const x = st.current; if (x.n !== x.sent && now() >= k.at) { x.sent = x.n; call('shake', { id: k.id, n: x.n }).catch(() => { x.sent = -1; }); } }, 1500); return () => { removeEventListener('devicemotion', f); clearInterval(i); }; }, [on]);
  return html`<main class="shake" onPointerDown=${() => on && hit()}><${Canvas} cls="sea full" paint=${c => rising(c, () => Math.min(1, st.current.n / 45))} /><div class="shk"><h1>${T.shakeTitle}</h1>${t >= k.until ? html`<p class="huge">יש!</p><p class="lead">תסתכלו על הטלוויזיה</p>` : !on ? html`<p class="lead">${T.shakeHint}</p><button class="btn gold big" onClick=${start}>אני בפנים</button>` : run ? html`<p class="huge">${st.current.n}</p><p class="lead">${T.shakeHint}. אפשר גם להקיש על המסך</p>` : html`<p class="huge">${Math.ceil((k.at - t) / 1000)}</p><p class="lead">מתכוננים…</p>`}</div></main>`; }
function ShakeTV() { useTick(200); const k = S.shake, lv = useRef(0), [n, setN] = useState(0), t = now(), over = t >= k.until + 1500;
  useEffect(() => { let on = true, tm; const go = async () => { try { const j = await call('pulse'); if (!on) return; if (j.n) lv.current = Math.min(1, j.total / (j.n * 34)); setN(j.n); } catch {} if (on) tm = setTimeout(go, 1100); }; go(); return () => { on = false; clearTimeout(tm); }; }, []);
  useEffect(() => { if (over) { snd.play('wave', S.cfg.vis.sound); const i = setTimeout(() => snd.play('fanfare', S.cfg.vis.sound), 2200); return () => clearTimeout(i); } }, [over]);
  return html`<${Sea} word="" cls="full" storm=${t > k.at ? .3 + lv.current * .7 : .2} />${!over && html`<${Canvas} cls="sea full" paint=${c => rising(c, () => lv.current)} />`}<div class="shk tv"><h1>${S.cfg.texts.shakeTitle}</h1>${t < k.at ? html`<p class="huge">${Math.ceil((k.at - t) / 1000)}</p><p>להרים את הטלפונים!</p>` : !over ? html`<p class="huge">${Math.max(0, Math.ceil((k.until - t) / 1000))}</p><p>${n ? `${n === 1 ? 'אחד מנענע' : n + ' מנענעים'}. חזק יותר!` : S.cfg.texts.shakeHint}</p>` : html`<p class="huge">${Math.round(lv.current * 100)}%</p><p>איזה גל!</p>`}</div>${over && html`<${Canvas} cls="fx" paint=${c => breakWave(c, () => {}, () => {})} />`}`; }

// ---------- גלישה ----------
function Surf({ d, back }) { const T = S.cfg.texts, [n, setN] = useState(0), [st, setSt] = useState('new'), best = useRef(d.best), [rec, setRec] = useState(false); best.current = Math.max(best.current, d.best); const on = S.cfg.vis.sound;
  return html`<main class="page surfp"><header class="phead"><button class="link back" onClick=${back}>חזרה</button><h1 ...${tx('surfTitle')}>${T.surfTitle}</h1></header>
    <div class="surf"><${Canvas} label="משחק גלישה. לחיצה כדי לקפוץ" paint=${c => surf(c, { score: v => { setN(v); if (v === 0) { setSt('run'); setRec(false); } }, end: v => { setSt('end'); setN(v); snd.play('splash', on); if (v > best.current) { best.current = v; setRec(true); act('surf', { score: v }); } }, hop: () => { snd.unlock(); snd.play('hop', on); }, eat: () => snd.play('eat', on) })} /><b class="pts">${n}</b>
      ${st !== 'run' && html`<div class="over"><b>${st === 'end' ? (rec ? 'שיא חדש!' : 'נפלת למים!') : T.surfHint}</b><span>${st === 'end' ? 'לחיצה כדי לגלוש שוב' : 'לחיצה קופצת, עוד לחיצה באוויר קופצת שוב'}</span></div>`}</div>
    <p class="lead">השיא שלך: ${best.current}</p>${d.top.length > 0 && html`<h2 class="mid">אלופי הגלישה</h2><${Board} rows=${d.top} />`}</main>`; }

// ---------- תעודה ----------
function Cert({ g, back }) { const T = S.cfg.texts, c = useRef(), [url, setUrl] = useState(null), C = g.cert, blob = useRef();
  useEffect(() => { let on = true, u; const items = []; if (C.quiz) { items.push([`${C.quiz.score}/${C.quiz.of}`, 'בחידון']); if (C.quiz.rank) items.push([`מקום ${C.quiz.rank}`, 'בטבלה']); } if (C.surf) items.push([String(C.surf.score), 'בגלישה']);
    poster(c.current, { name: g.me.name, title: `${T.heroKicker} ${T.heroName}`, line: T.certText, items, foot: dayText(S.cfg.event.date) }).then(() => c.current.toBlob(b => { if (!on) return; blob.current = b; setUrl(u = URL.createObjectURL(b)); }, 'image/png')); return () => { on = false; if (u) URL.revokeObjectURL(u); }; }, [JSON.stringify([C, g.me.name, S.cfg.theme])]);
  const share = async () => { const f = new File([blob.current], 'gal.png', { type: 'image/png' }); try { await navigator.share({ files: [f] }); } catch {} };
  return html`<${Page} back=${back} title=${T.certTitle} tk="certTitle"><canvas ref=${c} style="display:none"></canvas>${url ? html`<img class="cert" src=${url} alt=${'התעודה של ' + g.me.name} /><div class="form"><a class="btn gold big" href=${url} download="gal.png">לשמור את התמונה</a>${navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }) && html`<button class="btn line" onClick=${share}>לשתף</button>`}</div>` : html`<p class="lead">מציירים…</p>`}<//>`; }

// ---------- מסך פתיחה ----------
function Home() {
  useTick(); const { cfg } = S, admin = S.role === 'admin', free = admin ? {} : S.free, T = cfg.texts, E = cfg.event, at = ilToMs(E.date, E.time);
  const [rec, setRec] = useState(false), [code, setCode] = useState('');
  const claim = async role => {
    const ok = await ask(role === 'groom' ? 'להיות חתן הבר מצווה?' : 'להיות מנהל?', role === 'groom' ? 'רק לגל! יש מקום למכשיר אחד, ואי אפשר להחזיר את התפקיד.' : 'יש מקום לשני מכשירי מנהל בלבד, ואי אפשר להחזיר את התפקיד.', role === 'groom' ? 'כן, אני גל' : 'כן, אני המנהל');
    if (ok && await act('claim', { role, label: device() })) scrollTo(0, 0);
  };
  const B = { groom: free.groom && cfg.vis.groomBtn, admin: free.admin && cfg.vis.adminBtn, guest: true }, K = { guest: 'btnGuest', groom: 'btnGroom', admin: 'btnAdmin' };
  const blocks = {
    image: () => cfg.images.hero && html`<img class="heroimg" data-el="img:hero" src=${imgUrl(cfg.images.hero)} alt="גל" />`,
    invite: () => cfg.vis.invite && html`<p ...${txc('invite', 'lead')}>${T.invite}</p>`,
    buttons: () => html`<div class="enter">${cfg.ui.btns.filter(b => b.custom ? b.on : B[b.id]).map(b => html`<button key=${b.id} data-el=${'btns:' + b.id} class=${'btn ' + (b.id === 'guest' ? 'gold big' : 'line')} onClick=${() => b.id === 'groom' || b.id === 'admin' ? claim(b.id) : doTo(b)}>${b.custom ? b.text : html`<span ...${tx(K[b.id])}>${T[K[b.id]]}</span>`}</button>`)}</div>`,
    details: () => cfg.vis.details && html`<div data-el="event"><${Rule} /><dl class="when">
        <div class="date"><dt class="vh">תאריך</dt><dd>${dayText(E.date)}</dd></div><div><dt class="vh">שעה</dt><dd class="hour">${E.time}</dd></div><div><dt class="vh">מקום</dt><dd>${E.place}</dd></div>
        ${E.note && html`<div><dt class="vh">הערה</dt><dd class="note">${E.note}</dd></div>`}</dl></div>`,
    countdown: () => cfg.vis.countdown && html`<div class="count">${cfg.vis.moon && html`<div class="nightbox"><${Night} at=${S.moonAt} hz=${.8} k=${.36} /></div>`}<h2 ...${tx(at > now() ? 'countTitle' : 'countDone')}>${at > now() ? T.countTitle : T.countDone}</h2>${at > now() && html`<${Tide} to=${at} />`}</div>` };
  return html`<main class="home">
    <section class="hero" data-k="heroName"><${Sea} word=${T.heroName} size=${.62} cy=${.5} /><h1><span ...${txc('heroKicker', 'kicker')}>${T.heroKicker}</span><span class="vh">${T.heroName}</span></h1></section>
    <section class="invite">${cfg.ui.home.map(b => html`<div class="blk" key=${b.id}>${blocks[b.id]?.()}</div>`)}
      ${!admin && html`<div class="recover">${rec ? html`<form onSubmit=${async e => { e.preventDefault(); await act('recover', { code, label: device() }); }}>
        <label class="field"><span class="lab">קוד שחזור</span><input value=${code} onInput=${e => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX" dir="ltr" autocomplete="off" autocapitalize="characters" /></label><button class="btn line">שחזור התפקיד</button></form>`
        : html`<button class="link" onClick=${() => setRec(true)}>החלפתם מכשיר? יש לי קוד שחזור</button>`}</div>`}
    </section></main>`;
}
// לאן כפתור מוביל, לפי מה שהמנהל בחר
function doTo(b) { if (b.to === 'link') { if (b.url) open(b.url, '_blank', 'noopener'); } else if (b.to === 'msg') ask(b.text || 'הודעה', b.msg || '', 'סגירה', null); else if (b.to !== 'none') { pending = b.to === 'games' ? null : b.to; go('guest'); } }

// ---------- חידון ----------
function Quiz({ qs, mine, onAnswer, back, title, hint, tk, hk, locked, doneText, el = 'q' }) {
  const firstOpen = Math.max(0, qs.findIndex(q => !mine[q.id])), [i, setI] = useState(firstOpen), [fin, setFin] = useState(qs.length > 0 && qs.every(q => mine[q.id])), t = useRef();
  useEffect(() => () => clearTimeout(t.current), []);
  const q = qs[Math.min(i, qs.length - 1)], done = qs.filter(q => mine[q.id]).length, [sel, setSel] = useState({});
  if (!q) return html`<${Page} back=${back} title=${title}><p class="lead">עוד אין כאן שאלות.</p><//>`;
  const pick = async o => { if (locked) return; setSel({ ...sel, [q.id]: o }); const ok = await onAnswer(q.id, o); setSel(s => { const n = { ...s }; delete n[q.id]; return n; });
    if (ok) { clearTimeout(t.current); t.current = setTimeout(() => { if (i + 1 < qs.length) setI(i + 1); else setFin(true); }, 550); } };
  if (fin) return html`<${Page} back=${back} title=${title}><div class="donebox"><p class="huge">${done}/${qs.length}</p><p class="lead">${doneText}</p>${!locked && html`<button class="btn line" onClick=${() => { setFin(false); setI(0); }}>לעבור על התשובות</button>`}<button class="btn gold" onClick=${back}>סיימתי</button></div><//>`;
  const cur = sel[q.id] || mine[q.id];
  return html`<${Page} cls="play" tk=${tk} hk=${hk} back=${back} title=${title} hint=${hint}>
    <div class="prog" role="img" aria-label=${`שאלה ${i + 1} מתוך ${qs.length}`}>${qs.map((x, j) => html`<button key=${x.id} class=${(mine[x.id] ? 'on ' : '') + (j === i ? 'cur' : '')} aria-label=${`שאלה ${j + 1}`} onClick=${() => setI(j)}><i></i></button>`)}</div>
    <div class="qbox" data-el=${el + ':' + q.id} key=${q.id}><h2>${q.q}</h2><div class="opts">${q.opts.map(o => html`<button key=${o.id} class=${'opt ' + (cur === o.id ? 'sel' : '')} aria-pressed=${cur === o.id ? 'true' : 'false'} disabled=${locked} onClick=${() => pick(o.id)}><span>${o.t}</span></button>`)}</div></div>
    <div class="nav2"><button class="link" disabled=${i === 0} onClick=${() => setI(i - 1)}>לשאלה הקודמת</button><button class="link" onClick=${() => i + 1 < qs.length ? setI(i + 1) : setFin(true)}>${i + 1 < qs.length ? 'לשאלה הבאה' : 'לסיום'}</button></div>
  <//>`;
}
const Page = ({ back, title, hint, children, cls = '', tk, hk, backText = 'חזרה' }) => html`<main class=${'page ' + cls}><header class="phead">${back && html`<button class="link back" onClick=${back}>${backText}</button>`}<h1 ...${tk ? tx(tk) : {}}>${title}</h1>${hint && html`<p ...${hk ? tx(hk) : {}}>${hint}</p>`}<${Rule} /></header>${children}</main>`;
const Photo = ({ id }) => id ? html`<figure class="photo" data-el="img:caption"><img src=${imgUrl(id)} alt="התמונה לכיתוב" /></figure>` : html`<figure class="photo empty" data-el="img:caption"><${Duck} /><figcaption>התמונה המצחיקה בדרך</figcaption></figure>`;
const VoteList = ({ caps, mine, own }) => caps.length ? html`<div class="opts votes">${caps.map(c => html`<button key=${c.uid} class=${'opt ' + (mine === c.uid ? 'sel' : '')} aria-pressed=${mine === c.uid ? 'true' : 'false'} disabled=${c.uid === own} onClick=${() => act('vote', { uid: c.uid })}><span>${c.text}${c.uid === own && html`<small>הכיתוב שלך</small>`}</span></button>`)}</div>` : html`<p class="lead">עוד אין כיתובים.</p>`;

// ---------- דורון או גל ----------
const duoOpts = () => [{ id: 'gal', t: S.cfg.texts.heroName }, { id: 'doron', t: S.cfg.texts.nick }];
const Duo = ({ l, mine, back, locked, on }) => html`<div class="duop"><${Quiz} qs=${l.map(x => ({ id: x.id, q: x.t, opts: duoOpts() }))} mine=${mine} back=${back} title=${S.cfg.texts.duoTitle} hint=${S.cfg.texts.duoHint} tk="duoTitle" hk="duoHint" el="duo" locked=${locked} doneText="הצבעת על הכול. במצגת נראה מה כולם חשבו." onAnswer=${on} /></div>`;

// ---------- אורח ----------
function Guest() {
  const T = S.cfg.texts, g = S.guest, [name, setName] = useState(''), [game, setGame] = useState(() => { const p = pending; pending = null; return p; }), [hideLive, setHide] = useState(false);
  const admin = S.role === 'admin', home = () => go('home');
  useEffect(() => { if (!g?.live) setHide(false); }, [!!g?.live]);
  if (!g) return html`<main class="page join"><div class="joinsea"><${Sea} word=${T.heroName} size=${.7} /></div><h1 ...${tx('nameTitle')}>${T.nameTitle}</h1><p ...${tx('nameHint')}>${T.nameHint}</p>
    <form onSubmit=${e => { e.preventDefault(); act('join', { name }); }}><input class="bigin" aria-label="השם שלי" value=${name} maxlength="24" onInput=${e => setName(e.target.value)} placeholder="השם שלי" autocomplete="given-name" /><button class="btn gold big" disabled=${name.trim().length < 2}>יאללה, נכנסים</button></form><button class="link" onClick=${home}>חזרה</button></main>`;
  const m = g.me, back = () => { setGame(null); scrollTo(0, 0); };
  if (shaking(6000)) return html`<${Shake} key=${S.shake.id} />`;
  if (g.live && !hideLive) return html`<${LivePhone} live=${g.live} vote=${g.vote} mine=${m.vote} own=${g.uid} close=${() => setHide(true)} />`;
  if (game === 'results' && g.results) return html`<${Results} r=${g.results} back=${back} />`;
  if (game === 'quiz' && g.quiz) return html`<${Quiz} qs=${g.quiz} mine=${m.quiz} back=${back} title=${T.quizTitle} hint=${T.quizHint} tk="quizTitle" hk="quizHint" locked=${g.closed} doneText="הניחושים שלך שמורים. נראה מי באמת מכיר את גל." onAnswer=${(key, value) => act('answer', { game: 'quiz', key, value })} />`;
  if (game === 'duo' && g.duo) return html`<${Duo} l=${g.duo} mine=${m.duo || {}} back=${back} locked=${g.closed} on=${(key, value) => act('answer', { game: 'duo', key, value })} />`;
  if (game === 'future' && g.future) return html`<${Page} back=${back} title=${T.futureTitle} hint=${T.futureHint} tk="futureTitle" hk="futureHint"><div class="form" data-el="prompts">${g.future.map(p => g.closed ? html`<div class="ro"><b>${p.t}</b><p>${m.future[p.id] || 'לא ענית'}</p></div>` : html`<${Field} key=${p.id} area label=${p.t} max=${160} value=${m.future[p.id]} ph="כאן כותבים את הנבואה" save=${v => act('answer', { game: 'future', key: p.id, value: v })} />`)}<button class="btn gold" onClick=${back}>סיימתי</button></div><//>`;
  if (game === 'caption' && g.caption) return html`<${Page} back=${back} title=${T.captionTitle} hint=${T.captionHint} tk="captionTitle" hk="captionHint"><${Photo} id=${g.caption.img} />
    ${g.caption.img && !g.closed && html`<div class="form"><${Field} area label="הכיתוב שלך" max=${120} value=${m.caption} ph="מה הוא חושב בתמונה הזאת?" save=${v => act('answer', { game: 'caption', value: v })} /></div>`}
    ${g.vote ? html`<h2 class="mid">מצביעים לכיתוב הכי מצחיק</h2><${VoteList} caps=${g.vote} mine=${m.vote} own=${g.uid} />` : g.caption.img && html`<p class="soft">ההצבעה תיפתח אחרי שהאתר ייפתח לגל.</p>`}<div class="form"><button class="btn gold" onClick=${back}>סיימתי</button></div><//>`;
  if (game === 'greet' && g.greet) return html`<${Greet} g=${g} back=${back} />`;
  if (game === 'surf' && g.surf) return html`<${Surf} d=${g.surf} back=${back} />`;
  if (game === 'cert' && g.cert) return html`<${Cert} g=${g} back=${back} />`;
  if (game === 'photos' && g.photos) return html`<${Snaps} g=${g} back=${back} />`;
  const nq = g.quiz ? g.quiz.filter(q => m.quiz[q.id]).length : 0, nf = g.future ? g.future.filter(p => m.future[p.id]).length : 0, nd = g.duo ? g.duo.filter(x => m.duo?.[x.id]).length : 0;
  const R = { duo: g.duo && [nd ? `${nd} מתוך ${g.duo.length}` : 'עוד לא הצבעת', g.duo.length ? nd / g.duo.length : 0], quiz: g.quiz && [`${nq} מתוך ${g.quiz.length}`, g.quiz.length ? nq / g.quiz.length : 0], future: g.future && [nf ? `${nf} מתוך ${g.future.length}` : 'עוד לא ניחשת', g.future.length ? nf / g.future.length : 0],
    caption: g.caption && [g.vote ? (m.vote ? 'הצבעת' : 'אפשר להצביע') : !g.caption.img ? 'התמונה בדרך' : m.caption ? 'כתבת כיתוב' : 'עוד לא כתבת', g.vote ? (m.vote ? 1 : 0) : m.caption ? 1 : 0],
    greet: g.greet && [m.greet ? 'הברכה שלך מוכנה' : 'עוד לא הקלטת', m.greet ? 1 : 0], photos: g.photos && [g.photos.length ? (g.photos.length === 1 ? 'שלחת תמונה אחת' : `שלחת ${g.photos.length} תמונות`) : 'לשלוח תמונה לטלוויזיה', Math.min(1, g.photos.length / 3)], surf: g.surf && [g.surf.best ? `השיא שלך: ${g.surf.best}` : 'עוד לא גלשת', Math.min(1, g.surf.best / 300)] };
  const TT = { duo: 'duoTitle', quiz: 'quizTitle', future: 'futureTitle', caption: 'captionTitle', greet: 'greetTitle', photos: 'photosTitle', surf: 'surfTitle' }, open = b => { const to = b.to; if (['link', 'msg', 'none'].includes(to)) return doTo(b); if (to === 'games') return; if (!R[to]) return toast('זה סגור כרגע'); setGame(to); scrollTo(0, 0); };
  const rows = S.cfg.ui.menu.filter(b => b.custom ? b.on : R[b.id]), row = b => html`<button key=${b.id} data-el=${'menu:' + b.id} class="game" onClick=${() => open(b)}><i class="water" style=${`--f:${b.custom ? 0 : R[b.id][1]}`}><svg viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10c25-12 75-12 100 0s75 12 100 0 75-12 100 0 75 12 100 0v12H0z"/></svg></i><span><b ...${b.custom ? {} : tx(TT[b.id])}>${b.custom ? b.text : T[TT[b.id]]}</b>${!b.custom && html`<small>${R[b.id][0]}</small>`}</span></button>`;
  const main = rows.filter(b => ['quiz', 'future', 'caption', 'duo'].includes(b.id)), rest = rows.filter(b => !main.includes(b));
  return html`<main class="page"><header class="phead"><p class="hi">שלום, ${m.name}</p><h1 ...${tx('gamesTitle')}>${T.gamesTitle}</h1>${T.gamesHint && html`<p ...${tx('gamesHint')}>${T.gamesHint}</p>`}<${Rule} /></header>
    ${g.live && html`<button class="btn gold big wide" onClick=${() => setHide(false)}>המצגת משודרת עכשיו. לצפייה</button>`}
    ${g.results && html`<button class="btn gold big wide" onClick=${() => { setGame('results'); scrollTo(0, 0); }}>לתוצאות ולתשובות של כולם</button>`}${g.cert && html`<button class="btn line big wide" onClick=${() => { setGame('cert'); scrollTo(0, 0); }}><span ...${tx('certTitle')}>${T.certTitle}</span></button>`}
    <nav class="games">${main.map(row)}</nav>${rest.length > 0 && html`<h2 ...${txc('extraTitle', 'mid')}>${T.extraTitle}</h2><nav class="games">${rest.map(row)}</nav>`}
    ${!rows.length && html`<p class="lead">המשחקים סגורים כרגע. חזרו עוד מעט.</p>`}
    <button class="link" onClick=${home}>למסך הפתיחה</button></main>`;
}

// ---------- ברכה מוקלטת ----------
function Greet({ g, back }) {
  const T = S.cfg.texts, [st, setSt] = useState('idle'), [sec, setSec] = useState(0), [clip, setClip] = useState(null), rec = useRef(null), alive = useRef(true), tm = useRef();
  useEffect(() => () => { alive.current = false; clearInterval(tm.current); try { rec.current?.stop(); } catch {} }, []);
  useEffect(() => () => clip && URL.revokeObjectURL(clip.url), [clip]);
  const take = async b => { setSt('work'); try { const w = await snd.toWav(b); if (!alive.current) return; setClip({ blob: w, url: URL.createObjectURL(w) }); setSt('ready'); } catch { toast('לא הצלחתי לקרוא את ההקלטה. נסו שוב'); setSt('idle'); } };
  const start = async () => { await snd.unlock(); let ms; try { ms = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast('צריך לאשר לדפדפן להשתמש במיקרופון. אפשר גם להעלות הקלטה'); }
    const chunks = [], r = rec.current = new MediaRecorder(ms), t0 = Date.now(); r.ondataavailable = e => chunks.push(e.data); r.onstop = () => { clearInterval(tm.current); ms.getTracks().forEach(t => t.stop()); if (alive.current) take(new Blob(chunks, { type: r.mimeType })); };
    r.start(); setSec(0); setSt('rec'); tm.current = setInterval(() => { const s = (Date.now() - t0) / 1000; setSec(s); if (s >= 15 && r.state === 'recording') r.stop(); }, 100); };
  const send = async () => { setSt('send'); const ok = await act('greet', { data: await snd.b64(clip.blob) }); if (ok) { setClip(null); setSt('idle'); snd.play('chime'); toast('הברכה נשמרה'); } else setSt('ready'); };
  return html`<${Page} back=${back} title=${T.greetTitle} hint=${T.greetHint} tk="greetTitle" hk="greetHint"><div class="rec">
    ${st === 'rec' ? html`<button class="mic on" style=${`--p:${sec / 15}`} onClick=${() => rec.current.stop()}><b>${Math.max(0, Math.ceil(15 - sec))}</b><span>לסיום ההקלטה</span></button>`
      : st === 'ready' || st === 'send' ? html`<audio controls src=${clip.url}></audio><button class="btn gold big" disabled=${st === 'send'} onClick=${send}>${st === 'send' ? 'שולח…' : 'לשלוח לגל'}</button><button class="link" disabled=${st === 'send'} onClick=${() => { setClip(null); setSt('idle'); }}>להקליט מחדש</button>`
      : g.me.greet ? html`<p class="lead">הברכה שלך מוכנה ומחכה למצגת.</p><audio controls src=${audUrl(g.me.greet)}></audio>${!g.closed && html`<button class="btn line" onClick=${start}>להקליט אחרת</button><button class="link" onClick=${async () => { if (await ask('למחוק את הברכה?', '', 'למחוק')) act('greetDel'); }}>למחוק את הברכה</button>`}`
      : g.closed ? html`<p class="lead">המצגת התחילה, אז ההקלטות נסגרו.</p>` : html`<button class="mic" disabled=${st === 'work'} onClick=${start}><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="17" y="5" width="14" height="25" rx="7"/><path d="M10 23c0 18 28 18 28 0M24 37v7"/></svg><span>${st === 'work' ? 'רגע…' : 'להתחיל להקליט'}</span></button><label class="link up">להעלות הקלטה מהטלפון<input type="file" accept="audio/*" onChange=${async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { await snd.unlock(); take(f); } }} /></label>`}
  </div><//>`;
}
// ---------- תמונות מהערב ----------
async function toJpeg(f, max = 1400) { const url = URL.createObjectURL(f), im = new Image(); try { im.src = url; await im.decode(); const r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * r; c.height = im.height * r; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82).split(',')[1]; } finally { URL.revokeObjectURL(url); } }
function Snaps({ g, back }) {
  const T = S.cfg.texts, [b, setB] = useState(false), pick = async e => { const l = [...e.target.files].slice(0, 6); e.target.value = ''; if (!l.length) return; setB(true); let n = 0; for (const f of l) try { if (await act('photo', { data: await toJpeg(f) })) n++; else break; } catch { toast('לא הצלחתי לקרוא את התמונה'); } setB(false); if (n) toast(n === 1 ? 'התמונה נשלחה' : `${n} תמונות נשלחו`); };
  return html`<${Page} back=${back} title=${T.photosTitle} hint=${T.photosHint} tk="photosTitle" hk="photosHint"><label class="btn gold big up">${b ? 'שולח…' : 'לצלם או לבחור תמונות'}<input type="file" accept="image/*" multiple disabled=${b} onChange=${pick} /></label>
    <div class="snaps">${g.photos.map(x => html`<figure key=${x.id}><img src=${imgUrl(x.id)} alt="תמונה ששלחת" loading="lazy" /><figcaption>${x.ok ? 'עלתה לטלוויזיה' : 'מחכה לאישור'}</figcaption><button class="link" onClick=${async () => { if (await ask('למחוק את התמונה?', '', 'למחוק')) act('photoDel', { id: x.id }); }}>מחיקה</button></figure>`)}</div><//>`;
}

function Results({ r, back }) {
  const tabs = [r.board && ['board', 'טבלה'], r.quiz.length && ['quiz', 'חידון'], r.duo?.length && ['duo', S.cfg.texts.duoTitle], r.future.length && ['future', 'עתיד'], r.captions.length && ['cap', 'כיתובים']].filter(Boolean), [t, setT] = useState(tabs[0]?.[0]);
  return html`<${Page} back=${back} title="מה כולם ענו"><div class="tabs" role="tablist">${tabs.map(([k, n]) => html`<button role="tab" aria-selected=${t === k ? 'true' : 'false'} onClick=${() => setT(k)}>${n}</button>`)}</div>
    ${t === 'board' && html`<${Board} rows=${r.board} />`}
    ${t === 'quiz' && r.quiz.map(q => html`<section class="rq" key=${q.id}><h2>${q.q}</h2>${q.opts.map(o => html`<p class=${q.right === o.id ? 'right' : ''}><span>${o.t}</span><small>${(q.by?.[o.id] || []).join(', ')}</small></p>`)}${!q.right && html`<small>גל לא ענה על השאלה הזאת</small>`}</section>`)}
    ${t === 'duo' && r.duo.map(d => html`<section class="rq" key=${d.id}><h2>${d.t}</h2>${duoOpts().map(o => html`<p class=${d.groom === o.id ? 'right' : ''}><span>${o.t}, ${d.by[o.id].length}</span><small>${d.by[o.id].join(', ')}</small></p>`)}${d.groom && html`<small>${S.cfg.texts.heroName} בעצמו בחר: ${duoOpts().find(o => o.id === d.groom).t}</small>`}</section>`)}
    ${t === 'future' && r.future.map(f => html`<section class="rq"><h2>${f.name}</h2>${f.items.map(x => html`<p class="fu"><small>${x.q}</small><span>${x.a}</span></p>`)}</section>`)}
    ${t === 'cap' && html`<${Photo} id=${r.img} />${r.captions.map(c => html`<section class="rq cap"><h2>${c.text}</h2><small>${c.name}, ${c.votes === 1 ? 'קול אחד' : c.votes + ' קולות'}</small></section>`)}`}
  <//>`;
}
const Board = ({ rows, of }) => rows.length ? html`<ol class="board">${rows.map((r, i) => html`<li key=${r.name} style=${`--i:${i}`} class=${r.score === rows[0].score && r.score ? 'top' : ''}><span>${r.name}</span><b>${r.score}${of ? html`<small>/${of}</small>` : ''}</b></li>`)}</ol>` : html`<p class="lead">עוד אין ניחושים.</p>`;

// ---------- חתן ----------
function Locked() { const T = S.cfg.texts, admin = S.role === 'admin', at = admin ? S.admin.openAt : S.openAt; useTick();
  useEffect(() => { if (admin) return; ls.set(seenKey(), null); const u = () => snd.unlock(); addEventListener('pointerdown', u); return () => removeEventListener('pointerdown', u); }, []); useEffect(() => { if (!admin && at && at <= now()) poll(); });
  return html`<main class="locked">${S.cfg.vis.moon ? html`<${Night} at=${at} hz=${at ? .5 : .6} />` : html`<${Sea} word=${T.heroName} size=${.4} cy=${at ? .3 : .38} cls="full" />`}<div class="lockbox">${at ? html`<h1 ...${tx('lockedCount')}>${T.lockedCount}</h1><${Tide} to=${at} /><p>${fmt(at, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmt(at, { hour: '2-digit', minute: '2-digit' })}</p>` : html`<h1 ...${txc('lockedTitle', 'soon')}>${T.lockedTitle}</h1>`}<p ...${txc('lockedText', 'lead')}>${T.lockedText}</p>${admin && html`<button class="btn gold" onClick=${() => setLobby(false)}>למשחקים של גל</button>`}</div></main>`; }
function Groom() {
  const T = S.cfg.texts, [stage, setStage] = useState(PV ? (S.pv === 'unlock' ? 'hello' : 'in') : S.role === 'admin' || ls.get(seenKey()) ? 'in' : S.cfg.vis.moon ? 'moon' : 'wave'), [v, setV] = useState(null), [hide, setHide] = useState(false);
  useEffect(() => { if (!S.live) setHide(false); }, [!!S.live]);
  useEffect(() => { if (stage === 'wave') snd.play('wave', S.cfg.vis.sound); }, []);
  if (stage === 'moon') return html`<main class="unlock"><${Moon} done=${() => setStage('hello')} /></main>`;
  if (stage !== 'in') return html`<main class="unlock">${stage === 'wave' ? html`<${Sea} word=${T.heroName} size=${.4} cy=${.38} cls="full" />` : html`<${Sea} word=${T.heroName} size=${.52} cy=${.36} cls="full" /><div class="lockbox"><h1 ...${tx('unlockTitle')}>${T.unlockTitle}</h1><button ...${txc('unlockBtn', 'btn gold big')} onClick=${() => { snd.unlock().then(() => snd.play('chime', S.cfg.vis.sound)); ls.set(seenKey(), '1'); setStage('in'); }}>${T.unlockBtn}</button></div>`}${!PV && html`<${Canvas} cls="fx" paint=${c => S.cfg.vis.moon ? confetti(c, 220, 'top') : breakWave(c, () => setStage('hello'), () => {})} />`}</main>`;
  if (shaking(6000)) return html`<${Shake} key=${S.shake.id} />`;
  if (S.live && !hide) return html`<${LivePhone} live=${S.live} groom vote=${S.vote?.caps} mine=${S.mine.vote} close=${() => setHide(true)} />`;
  const n = S.quiz.filter(q => S.mine.quiz[q.id]).length, nd = (S.duo || []).filter(x => S.mine.duo?.[x.id]).length;
  if (v === 'quiz') return html`<${Quiz} qs=${S.quiz} mine=${S.mine.quiz} back=${() => setV(null)} title=${T.groomTitle} hint=${T.groomHint} tk="groomTitle" hk="groomHint" doneText="ענית על הכול. עכשיו נראה מי באמת מכיר אותך." onAnswer=${(key, value) => act('groomAnswer', { key, value })} />`;
  if (v === 'duo' && S.duo) return html`<${Duo} l=${S.duo} mine=${S.mine.duo || {}} back=${() => setV(null)} on=${(key, value) => act('groomAnswer', { game: 'duo', key, value })} />`;
  if (v === 'vote' && S.vote) return html`<${Page} back=${() => setV(null)} title=${T.captionTitle} hint="איזה כיתוב הכי הצחיק אותך?"><${Photo} id=${S.vote.img} /><${VoteList} caps=${S.vote.caps} mine=${S.mine.vote} /><//>`;
  if (v === 'results' && S.results) return html`<${Results} r=${S.results} back=${() => setV(null)} />`;
  if (v === 'surf' && S.surf) return html`<${Surf} d=${S.surf} back=${() => setV(null)} />`;
  const W = ({ k, t, s, f }) => html`<button class="game" onClick=${() => { setV(k); scrollTo(0, 0); }}><i class="water" style=${`--f:${f}`}><svg viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10c25-12 75-12 100 0s75 12 100 0 75-12 100 0 75 12 100 0v12H0z"/></svg></i><span><b>${t}</b><small>${s}</small></span></button>`;
  return html`<main class="page"><div class="joinsea"><${Sea} word=${T.heroName} size=${.7} /></div><header class="phead"><h1 ...${tx('groomTitle')}>${T.groomTitle}</h1><p ...${tx('groomHint')}>${T.groomHint}</p><${Rule} /></header>
    ${S.live && html`<button class="btn gold big wide" onClick=${() => setHide(false)}>המצגת משודרת עכשיו. לצפייה</button>`}
    ${S.results && html`<button class="btn gold big wide" onClick=${() => setV('results')}>מה כולם ענו</button>`}
    <nav class="games">${S.quiz.length > 0 && html`<${W} k="quiz" t=${T.quizTitle} s=${`ענית על ${n} מתוך ${S.quiz.length}`} f=${n / S.quiz.length} />`}${S.duo?.length > 0 && html`<${W} k="duo" t=${T.duoTitle} s=${`הצבעת על ${nd} מתוך ${S.duo.length}`} f=${nd / S.duo.length} />`}${S.vote?.caps.length > 0 && html`<${W} k="vote" t=${T.captionTitle} s=${S.mine.vote ? 'הצבעת' : 'להצביע לכיתוב הכי מצחיק'} f=${S.mine.vote ? 1 : 0} />`}${S.surf && html`<${W} k="surf" t=${T.surfTitle} s=${S.surf.best ? `השיא שלך: ${S.surf.best}` : 'לגלוש ולאסוף שניצלים'} f=${Math.min(1, S.surf.best / 300)} />`}</nav></main>`;
}

// ---------- מצגת ----------
function LivePhone({ live, vote, mine, own, groom, close }) {
  const canAns = groom && live.k === 'q', cur = S.mine?.quiz?.[live.id];
  return html`<main class="livephone"><div class="stage"><${Slide} key=${live.key + (live.right || '')} s=${live} /></div>
    ${canAns && html`<div class="under"><h2>${cur ? 'ענית. אפשר עוד להתחרט' : 'מה התשובה שלך?'}</h2><div class="opts">${live.opts.map(o => html`<button class=${'opt ' + (cur === o.id ? 'sel' : '')} aria-pressed=${cur === o.id ? 'true' : 'false'} onClick=${() => act('groomAnswer', { key: live.id, value: o.id })}><span>${o.t}</span></button>`)}</div></div>`}
    ${live.k === 'caption' && vote && html`<div class="under"><h2>מצביעים עכשיו</h2><${VoteList} caps=${vote} mine=${mine} own=${own} /></div>`}
    <button class="link" onClick=${close}>לצאת מהמצגת</button></main>`;
}
function Slide({ s, still, tv }) {
  const drum = tv && ((s.k === 'a' && s.right) || s.k === 'd') && S.cfg.vis.sound && snd.ready(), [boom, setBoom] = useState(!drum);
  useEffect(() => { if (!tv) return; const on = S.cfg.vis.sound; if (drum) { snd.play('drum', on); const t = setTimeout(() => setBoom(true), 1500); return () => clearTimeout(t); } if (s.k === 'title') snd.play('wave', on); if (['board', 'surf', 'winner', 'end'].includes(s.k)) snd.play('fanfare', on); if (['future', 'greet', 'duo'].includes(s.k)) snd.play('chime', on); }, []);
  const T0 = useRef(); // טקסט ארוך מוקטן עד שהוא נכנס לשקופית
  useEffect(() => { const el = T0.current; if (!el || ['title', 'end', 'g'].includes(s.k)) return; const fitIt = () => { const box = el.getBoundingClientRect(), kids = [...el.children].filter(c => !c.classList.contains('fx')); if (!kids.length || !box.height) return;
      for (let k = 1; k >= .35; k -= .06) { el.style.fontSize = `calc(var(--u,1rem)*${k})`; const need = kids.reduce((h, c) => h + c.offsetHeight, 0) + parseFloat(getComputedStyle(el).rowGap) * (kids.length - 1); if (need <= box.height * .9 && el.scrollWidth <= el.clientWidth + 1) break; } };
    fitIt(); document.fonts.ready.then(fitIt); el.querySelectorAll('img').forEach(i => i.addEventListener('load', fitIt)); addEventListener('resize', fitIt); return () => removeEventListener('resize', fitIt); }, [JSON.stringify(s)]);
  const T = S.cfg.texts, fx = !still && (['title', 'board', 'surf', 'winner', 'end'].includes(s.k) || (s.k === 'a' && s.right));
  let b;
  if (s.k === 'title' || s.k === 'end') b = html`${!still && html`<${Sea} word=${T.heroName} size=${.44} cy=${.32} cls="full" />`}<div class="low"><h1 ...${tx(s.k === 'title' ? 'showTitle' : 'showEnd')}>${s.k === 'title' ? T.showTitle : T.showEnd}</h1><p ...${tx(s.k === 'title' ? 'showSub' : 'showEndSub')}>${s.k === 'title' ? T.showSub : T.showEndSub}</p></div>`;
  else if (s.k === 'q' || s.k === 'a') b = html`<p class="tag">${T.quizTitle}, ${s.n} מתוך ${s.of}</p><h1 class="ques">${s.q}</h1><div class="sopts">${s.opts.map((o, i) => html`<div key=${o.id} style=${`--i:${i}`} class=${s.right ? (s.right === o.id ? 'right' : 'wrong') : ''}><b>${o.t}</b>${s.right && html`<small>${(s.by?.[o.id] || []).join(', ')}</small>`}</div>`)}</div><p class="foot">${s.k === 'a' ? (s.right ? '' : 'מחכים לתשובה של גל…') : s.answered ? 'גל כבר ענה' : 'גל, מה אתה אומר?'}</p>`;
  else if (s.k === 'board') b = html`<h1>מי באמת מכיר את גל</h1><${Board} rows=${s.rows.slice(0, 8)} of=${s.of} />`;
  else if (s.k === 'surf') b = html`<h1>${T.surfTitle}</h1><${Board} rows=${s.rows} />`;
  else if (s.k === 'duo') b = html`<div class="only"><h1>${T.duoTitle}</h1><${Rule} /><p>${T.duoHint}</p></div>`;
  else if (s.k === 'd') { const N = s.by.gal.length + s.by.doron.length, O = duoOpts(); b = html`<p class="tag">${T.duoTitle}, ${s.n} מתוך ${s.of}</p><h1 class="ques">${s.t}</h1><div class="duel" style=${`--g:${Math.max(.16, Math.min(.84, N ? s.by.gal.length / N : .5))}`}>${O.map(o => { const l = s.by[o.id]; return html`<div class=${o.id}><b>${o.t}</b><strong>${l.length}</strong><small>${l.slice(0, 8).join(', ')}${l.length > 8 ? ` ועוד ${l.length - 8}` : ''}</small></div>`; })}</div><p class="foot">${s.groom ? `${T.heroName} בעצמו בחר: ${O.find(o => o.id === s.groom).t}` : `${T.heroName}, הם צודקים?`}</p>`; }
  else if (s.k === 'future') b = html`<div class="only"><h1>${T.futureTitle}</h1><${Rule} /><p>${T.futureHint}</p></div>`;
  else if (s.k === 'greet') b = html`<div class="only"><h1>${T.greetShow}</h1><${Rule} /><p>${T.greetShowSub}</p></div>`;
  else if (s.k === 'g') b = html`${!still && html`<${Sea} word=${s.name} size=${.5} cy=${.42} cls="full" />`}<div class="low voice"><h1>${still ? s.name : html`<span class="vh">${s.name}</span>`}</h1><p>${T.greetTitle} מ${s.name}</p>${!still && html`<${Voice} id=${s.aud} auto=${tv} />`}</div>`;
  else if (s.k === 'f') b = html`<p class="tag">${T.futureTitle}</p><div class="proph">${s.items.map((x, i) => html`<div style=${`--i:${i}`}><small>${x.q}</small><b>${x.a}</b></div>`)}</div><p class="by">${s.name}</p>`;
  else if (s.k === 'caption') b = html`<h1>${T.captionTitle}</h1><div class="capgrid"><${Photo} id=${s.img} /><ul>${s.caps.slice(0, 16).map((c, i) => html`<li style=${`--i:${i}`}>${c.text}</li>`)}</ul></div><p class="foot">${s.voting ? `מצביעים בטלפון. ${s.votes === 1 ? 'קול אחד' : s.votes + ' קולות'} עד עכשיו` : 'ההצבעה נסגרה'}</p>`;
  else if (s.k === 'winner') b = html`<div class="capgrid win"><${Photo} id=${s.img} /><div>${s.wins.length ? s.wins.map(w => html`<h1>${w.text}</h1><p class="by">${w.name}, ${w.votes === 1 ? 'קול אחד' : w.votes + ' קולות'}</p>`) : html`<h1>עוד אין הצבעות</h1>`}${s.rest.length > 0 && html`<ul>${s.rest.slice(0, 3).map((r, i) => html`<li style=${`--i:${i + 2}`}>${r.text} <small>${r.name}${r.votes ? ', ' + r.votes : ''}</small></li>`)}</ul>`}</div></div>`;
  return html`<div ref=${T0} class=${'slide k-' + s.k + (still ? ' still' : '') + (drum ? ' drum' : '')}>${b}${fx && boom && html`<${Canvas} cls="fx" paint=${c => confetti(c, s.k === 'a' ? 70 : 190, s.k === 'winner' || s.k === 'end' ? 'burst' : 'top')} />`}</div>`;
}
function Voice({ id, auto }) { const r = useRef(), [blocked, setB] = useState(!auto); useEffect(() => { if (auto) { const t = setTimeout(() => r.current?.play().catch(() => setB(true)), 900); return () => clearTimeout(t); } }, []);
  return html`<audio ref=${r} src=${audUrl(id)} preload="auto" onPlay=${() => setB(false)} onEnded=${() => setB(true)}></audio>${blocked && html`<button class="btn line" onClick=${() => { r.current.currentTime = 0; r.current.play(); }}>${auto ? 'להשמיע שוב' : 'להשמיע כאן'}</button>`}`; }
function Wall({ l }) { const [id, setId] = useState(l[l.length - 1].id), seen = useRef(new Set()), L = useRef(l); L.current = l;
  useEffect(() => { const t = setInterval(() => setId(c => { const l = L.current; seen.current.add(c); const fresh = l.find(x => !seen.current.has(x.id)); if (fresh) return fresh.id; return l[(l.findIndex(x => x.id === c) + 1) % l.length].id; }), 6500); return () => clearInterval(t); }, []);
  const x = l.find(x => x.id === id) || l[0]; return html`<figure class="wall" key=${x.id}><img src=${imgUrl(x.id)} alt="תמונה מהערב" />${x.name && html`<figcaption>${x.name}</figcaption>`}</figure>`; }
// שם של אורח שנכנס צף על הגלים. תור, אחד בכל פעם
function Arrivals({ l }) { const seen = useRef(null), q = useRef([]), [cur, setCur] = useState(null); if (!seen.current) seen.current = new Set(l.filter(x => now() - x.at > 25000).map(x => x.id));
  for (const x of l) if (!seen.current.has(x.id)) { seen.current.add(x.id); q.current.push(x); }
  useEffect(() => { let t; const go = () => { const x = q.current.shift(); setCur(x || null); if (x) snd.play('chime', S.cfg.vis.sound); t = setTimeout(go, x ? (q.current.length > 3 ? 3200 : 5600) : 500); }; go(); return () => clearTimeout(t); }, []);
  return cur && html`<div class="arrive" key=${cur.id}><b>${cur.name}</b><i></i></div>`; }
let wasOpen = null;
function Screen() {
  const T = S.cfg.texts, E = S.cfg.event, V = S.cfg.vis, at = ilToMs(E.date, E.time); useTick(); const [on, setOn] = useState(snd.ready()), [moon, setMoon] = useState(null), [peak, setPeak] = useState(false), pk = isDemo() ? 'gal-demo-peak' : 'gal-peak';
  useEffect(() => { const k = async e => { snd.unlock().then(setOn); if (!S?.live) return; const a = ['ArrowLeft', ' ', 'PageDown', 'Enter'].includes(e.key) ? 'next' : ['ArrowRight', 'PageUp'].includes(e.key) ? 'prev' : null; if (a) { e.preventDefault(); if (await adm('show', { act: a, from: S.live.key })) poll(); } }; addEventListener('keydown', k); return () => { removeEventListener('keydown', k); wasOpen = null; }; }, []);
  useEffect(() => { if (wasOpen === false && S.open && V.moon) setMoon('go'); wasOpen = S.open; }, [S.open]);
  useEffect(() => { if (moon !== 'hello') return; const t = setTimeout(() => setMoon(null), 7000); return () => clearTimeout(t); }, [moon]);
  useEffect(() => { if (S.storm < .5) ls.set(pk, null); else if (S.storm >= .9 && !ls.get(pk) && !S.live && !moon && !shaking(13000)) { ls.set(pk, '1'); setPeak(true); snd.play('wave', V.sound); const a = setTimeout(() => snd.play('fanfare', V.sound), 2100), t = setTimeout(() => setPeak(false), 9000); return () => { clearTimeout(a); clearTimeout(t); }; } }, [S.storm >= .9, S.storm < .5]);
  const full = () => { snd.unlock().then(ok => { setOn(ok); snd.play('wave', V.sound); }); document.documentElement.requestFullscreen?.().catch(() => {}); }, soon = V.moon && S.openAt && S.openAt - now() < 120000, QR = html`<img class="cornerqr" src="qr.png?v=5" alt="קוד QR לאתר" />`;
  const body = shaking(13000) ? html`<${ShakeTV} key=${S.shake.id} />`
    : moon === 'go' && !(S.live && S.live.key !== 'title') ? html`<${Moon} hz=${.7} done=${() => setMoon('hello')} />` : moon && !S.live ? html`<${Sea} word=${T.heroName} size=${.5} cy=${.38} cls="full" /><div class="shk tv end"><h1>${T.unlockTitle}</h1></div><${Canvas} cls="fx" paint=${c => confetti(c, 260, 'top')} />`
    : S.live ? html`<${Slide} key=${S.live.key + (S.live.right || '')} s=${S.live} tv />`
    : soon ? html`<${Night} at=${S.openAt} hz=${.74} /><p class="mooncount" aria-label="שניות לפתיחה">${Math.max(0, Math.ceil((S.openAt - now()) / 1000))}</p>`
    : S.wall?.length ? html`<${Sea} word="" cls="full" storm=${S.storm} /><${Wall} l=${S.wall} />${QR}`
    : html`<${Sea} word=${T.heroName} size=${.42} cy=${.31} cls="full" storm=${S.storm} /><div class="wait"><div><h1 class="vh">${T.heroKicker} ${T.heroName}</h1><p>סורקים, נכנסים כאורח ומשחקים</p>${at > now() && V.countdown && html`<${Tide} to=${at} />`}</div>${S.surf?.length > 0 && html`<div class="champs"><h2>אלופי הגלישה</h2><${Board} rows=${S.surf} /></div>`}<img src="qr.png?v=5" alt="קוד QR לאתר" /></div>`;
  return html`<main class="screen" onDblClick=${full}>${!on && html`<button class="startscreen" onClick=${full}><b class="btn gold big">להפעיל מסך מלא וצלילים</b></button>`}${body}${V.arrivals && !S.live && !shaking(13000) && !moon && !soon && html`<${Arrivals} l=${S.joined || []} />`}${peak && !moon && html`<${Canvas} cls="fx" paint=${c => breakWave(c, () => {}, () => {})} />`}${isDemo() && html`<span class="demotag">חזרה</span>`}
    ${on && !document.fullscreenElement && html`<button class="link fs" onClick=${full}>מסך מלא</button>`}</main>`;
}

// ---------- לוח ניהול ----------
const TABS = [['main', 'ראשי'], ['show', 'מצגת'], ['games', 'משחקים'], ['answers', 'תשובות'], ['media', 'תמונות'], ['design', 'עיצוב'], ['guest', 'אורח'], ['edit', 'עריכה חיה'], ['guide', 'מדריך']];
function Admin() {
  const a = S.admin, t = tab, wait = a.photos.filter(x => !x.ok).length, V = { main: AMain, show: AShow, games: AGames, answers: AAnswers, media: AMedia, design: ADesign, guest: AGuest, edit: AEdit, guide: AGuide }[t] || AMain, nav = useRef();
  useEffect(() => { nav.current?.querySelector('[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [t]);
  return html`<div class=${'admin t-' + t}><aside><p class="logo">${S.cfg.texts.heroName}</p><nav ref=${nav}>${TABS.map(([k, n]) => html`<button aria-current=${t === k ? 'page' : null} onClick=${() => setTab(k)}>${n}${k === 'media' && wait > 0 && html`<i class="dot" aria-label=${`${wait} מחכות לאישור`}>${wait}</i>`}</button>`)}</nav><p class=${'state ' + (a.open ? 'op' : '')}>${a.open ? 'פתוח לגל' : 'נעול לגל'}</p></aside><div class="amain" key=${t}><${V} a=${a} pick=${setTab} /></div></div>`;
}
// מנהל בתור אורח: אני, כל אורח שנכנס, או גל
function AGuest({ a }) {
  const l = Object.entries(a.guests), nm = as === 'groom' ? 'גל' : a.guests[as]?.name;
  return html`<div class="asbar"><label class="field"><span class="lab">נכנסת בתור</span><select value=${as || ''} onChange=${e => setAs(e.target.value || null)}><option value="">עצמי</option><option value="groom">גל, חתן הבר מצווה</option>${l.map(([u, g]) => html`<option value=${u}>${g.name}</option>`)}</select></label>
    <div class="seg" role="group" aria-label="איזה מסך"><button aria-pressed=${lobby ? 'true' : 'false'} onClick=${() => setLobby(true)}>לובי</button><button aria-pressed=${lobby ? 'false' : 'true'} onClick=${() => setLobby(false)}>המשחקים</button></div>
    ${as && html`<p>כל שינוי כאן נשמר בשם ${nm}.</p>`}${as && as !== 'groom' && html`<${KillGuest} uid=${as} g=${a.guests[as]} />`}</div>
    ${as && S.as !== as ? html`<p class="lead">נכנסים…</p>` : lobby ? (as === 'groom' && !a.open ? html`<${Locked} key="lk" />` : html`<${Home} key="hm" />`) : as === 'groom' ? html`<${Groom} key="groom" />` : html`<${Guest} key=${as || 'me'} />`}`;
}
const KillGuest = ({ uid, g }) => html`<button class="btn danger" onClick=${async () => { if (await ask(`למחוק את ${g?.name}?`, 'המשתמש, התשובות, הברכה והתמונות יימחקו לתמיד. אצלו האתר יתחיל מחדש, כאילו לא נכנס.', 'למחוק הכול')) { if (as === uid) { as = null; } if (await adm('guest', { uid, act: 'del' })) toast('נמחק'); } }}>למחוק משתמש</button>`;
function AMedia({ a }) {
  const w = a.photos.filter(x => !x.ok), k = a.photos.filter(x => x.ok), P = p => adm('wall', p), gr = Object.entries(a.guests).filter(([, g]) => g.greet);
  const Fig = ({ x }) => html`<figure><img src=${imgUrl(x.id)} alt=${'תמונה של ' + x.name} loading="lazy" /><figcaption>${x.name}</figcaption><div class="row">${x.ok ? html`<button class="btn line" onClick=${() => P({ id: x.id, act: 'hide' })}>להסתיר</button>` : html`<button class="btn gold" onClick=${() => P({ id: x.id, act: 'ok' })}>לאשר</button>`}<button class="link" onClick=${async () => { if (await ask('למחוק את התמונה?', 'אי אפשר לשחזר.', 'למחוק')) P({ id: x.id, act: 'del' }); }}>מחיקה</button></div></figure>`;
  return html`<h1>תמונות וברכות</h1><${Sec} t="מחכות לאישור">${w.length ? html`${w.length > 1 && html`<button class="btn gold" onClick=${() => P({ act: 'okAll' })}>לאשר את כל ${w.length}</button>`}<div class="snaps">${w.map(x => html`<${Fig} key=${x.id} x=${x} />`)}</div>` : html`<p class="soft">אין תמונות שמחכות.</p>`}<//>
    <${Sec} t="על הקיר בטלוויזיה"><${Switch} on=${S.cfg.vis.wall} set=${v => adm('set', { what: 'vis', key: 'wall', value: v })} label="הקיר מוצג במסך הגדול" sub="כשאין מצגת" />${k.length ? html`<div class="snaps">${k.map(x => html`<${Fig} key=${x.id} x=${x} />`)}</div>` : html`<p class="soft">עוד אין תמונות על הקיר.</p>`}<//>
    <${Sec} t="ברכות מוקלטות">${gr.length ? gr.map(([u, g]) => html`<div class="voice1" key=${u}><b>${g.name}</b><audio controls preload="none" src=${audUrl(g.greet)}></audio><button class="link" onClick=${async () => { if (await ask('למחוק את הברכה?', 'אי אפשר לשחזר.', 'למחוק')) adm('guest', { uid: u, act: 'greet' }); }}>מחיקה</button></div>`) : html`<p class="soft">עוד אין ברכות.</p>`}<//>`;
}

// ---------- עריכה חיה ----------
const SCREENS = [['home', 'פתיחה'], ['join', 'בחירת שם'], ['games', 'משחקים'], ['quiz', 'חידון'], ['future', 'עתיד'], ['caption', 'כיתוב'], ['greet', 'ברכה'], ['photos', 'תמונות'], ['surf', 'גלישה'], ['duo', 'דורון או גל'], ['locked', 'גל נעול'], ['count', 'ספירה לגל'], ['unlock', 'רגע הפתיחה'], ['groom', 'גל בפנים'], ['title', 'תחילת המצגת'], ['end', 'סוף המצגת']];
const TO = [['games', 'תפריט המשחקים'], ['quiz', 'חידון'], ['future', 'בעוד עשר שנים'], ['caption', 'כיתוב'], ['greet', 'ברכה בקול'], ['photos', 'תמונות'], ['surf', 'גלישה'], ['duo', 'דורון או גל'], ['link', 'קישור לאתר אחר'], ['msg', 'הודעה קופצת'], ['none', 'לא עושה כלום']];
const BLK = { image: 'תמונה של גל', invite: 'טקסט ההזמנה', buttons: 'הכפתורים', details: 'פרטי האירוע', countdown: 'ספירה לאחור' }, GVIS = { invite: 'invite', details: 'details', countdown: 'countdown' };
const TKEY = { 'btns:guest': 'btnGuest', 'btns:groom': 'btnGroom', 'btns:admin': 'btnAdmin', 'menu:quiz': 'quizTitle', 'menu:future': 'futureTitle', 'menu:caption': 'captionTitle', 'menu:greet': 'greetTitle', 'menu:photos': 'photosTitle', 'menu:surf': 'surfTitle', 'menu:duo': 'duoTitle' };
const txName = k => { for (const [, l] of TX) for (const [x, n] of l) if (x === k) return n; return 'טקסט'; };
function AEdit({ a }) {
  const fr = useRef(), [scr, setScr] = useState('home'), [sel, setSel] = useState(null), ok = useRef(false);
  const push = () => { if (ok.current) fr.current?.contentWindow?.postMessage({ gal: 1, S, scr, mark: sel?.k || null, el: sel?.el || null, skew }, location.origin); };
  useEffect(() => { const h = e => { if (e.source !== fr.current?.contentWindow || e.origin !== location.origin || !e.data?.gal) return; if (e.data.ready) { ok.current = true; push(); } if (e.data.pick) setSel(e.data.pick); }; addEventListener('message', h); return () => removeEventListener('message', h); });
  useEffect(push);
  const src = location.pathname + location.search + '#pv', list = scr === 'home' ? 'btns' : scr === 'games' ? 'menu' : null;
  return html`<div class="edit"><div class="escr"><h1>עריכה חיה</h1><div class="jump">${SCREENS.map(([k, n]) => html`<button aria-current=${k === scr ? 'true' : null} onClick=${() => { setScr(k); setSel(null); }}>${n}</button>`)}</div></div>
    <iframe ref=${fr} src=${src} title="כך האתר נראה עכשיו"></iframe>
    <div class="insp">${sel ? html`<button class="link" onClick=${() => setSel(null)}>סגירה</button><${Insp} key=${JSON.stringify(sel)} sel=${sel} a=${a} />` : html`<p class="lead">לחצו על משהו בתצוגה כדי לשנות אותו. השינוי מופיע מיד אצל כולם.</p>`}
      ${scr === 'home' && html`<${Sec} t="סדר החלקים במסך"><${Order} list="home" name=${b => BLK[b.id]} /><//>`}
      ${list && html`<${Sec} t="הכפתורים"><${Order} list=${list} name=${b => b.custom ? b.text : S.cfg.texts[TKEY[list + ':' + b.id]]} pick=${b => setSel({ el: list + ':' + b.id, k: TKEY[list + ':' + b.id] || null })} /><button class="btn line" onClick=${() => adm('ui', { list, act: 'add' })}>כפתור חדש</button><//>`}
      <${Sec} t="צבעים של כל האתר"><${Colors} /><//></div></div>`;
}
const Order = ({ list, name, pick }) => { const l = S.cfg.ui[list]; return html`<ul class="order">${l.map((b, i) => html`<li key=${b.id}>${pick ? html`<button class="qt" onClick=${() => pick(b)}>${name(b)}</button>` : html`<span>${name(b)}</span>`}<button class="link" disabled=${!i} aria-label=${'להעלות את ' + name(b)} onClick=${() => adm('ui', { list, id: b.id, act: 'up' })}>למעלה</button><button class="link" disabled=${i === l.length - 1} aria-label=${'להוריד את ' + name(b)} onClick=${() => adm('ui', { list, id: b.id, act: 'down' })}>למטה</button></li>`)}</ul>`; };
function Insp({ sel, a }) {
  const { k, el } = sel, C = S.cfg, [list, id] = (el || '').split(':'), out = [];
  if (list === 'btns' || list === 'menu') { const b = C.ui[list].find(x => x.id === id); if (!b) return html`<p class="soft">הכפתור נמחק.</p>`; const U = (act, value) => adm('ui', { list, id, act, value }), fixed = id === 'groom' || id === 'admin';
    const vis = b.custom ? [b.on, v => U('on', v)] : list === 'menu' ? [a.games[id].on, v => adm('set', { what: 'game', key: id, value: v })] : fixed ? [C.vis[id + 'Btn'], v => adm('set', { what: 'vis', key: id + 'Btn', value: v })] : null;
    out.push(html`<h2>כפתור</h2>${b.custom && html`<${Field} label="הטקסט" value=${b.text} max=${60} save=${v => U('text', v)} />`}
      ${fixed ? html`<p class="soft">הכפתור הזה תמיד תופס את התפקיד, כדי שהנעילה תישאר בטוחה.</p>` : html`<label class="field"><span class="lab">מה קורה בלחיצה</span><select value=${b.to} onChange=${e => U('to', e.target.value)}>${TO.filter(([v]) => list === 'btns' || v !== 'games').map(([v, n]) => html`<option value=${v}>${n}</option>`)}</select></label>`}
      ${b.to === 'link' && html`<${Field} label="הקישור" ph="https://" value=${b.url || ''} max=${400} save=${v => U('url', v)} />`}${b.to === 'msg' && html`<${Field} area label="ההודעה" value=${b.msg || ''} max=${400} save=${v => U('msg', v)} />`}
      ${vis ? html`<${Switch} on=${vis[0]} set=${vis[1]} label="הכפתור מוצג" />` : html`<p class="soft">כפתור האורח תמיד מוצג.</p>`}${b.custom && html`<button class="btn danger" onClick=${async () => { if (await ask('למחוק את הכפתור?', b.text, 'למחוק')) U('del'); }}>למחוק כפתור</button>`}`); }
  if (list === 'event') out.push(html`<h2>פרטי האירוע</h2><${EventF} /><${Switch} on=${C.vis.details} set=${v => adm('set', { what: 'vis', key: 'details', value: v })} label="הפרטים מוצגים" />`);
  if (list === 'img') out.push(html`<h2>תמונה</h2><${Upload} k=${id} label=${id === 'hero' ? 'תמונה של גל' : 'תמונת הילדות המצחיקה'} />`);
  if (list === 'q') { const q = a.games.quiz.questions.find(q => q.id === id); out.push(q ? html`<h2>שאלה</h2><${QEdit} q=${q} />` : html`<p class="soft">השאלה נמחקה.</p>`); }
  if (list === 'duo') out.push(html`<h2>המשפטים</h2><${DuoEd} a=${a} />`);
  if (list === 'prompts') out.push(html`<h2>השאלות</h2><${Prompts} a=${a} />`);
  const kk = k || TKEY[el]; if (kk) { const st = C.ui.style[kk] || {}; out.push(html`<h2>${txName(kk)}</h2><${Field} area=${(C.texts[kk] || '').length > 30} label="הטקסט" value=${C.texts[kk]} save=${v => adm('set', { what: 'text', key: kk, value: v })} />${kk !== 'heroName' && html`<label class="field"><span class="lab">גודל</span><input type="range" min="0.6" max="1.8" step="0.1" value=${st.size || 1} onChange=${e => adm('style', { key: kk, size: +e.target.value })} /></label><div class="row"><label class="color">צבע<input type="color" value=${st.color || C.theme.ink} onChange=${e => adm('style', { key: kk, color: e.target.value })} /></label><button class="link" onClick=${() => adm('style', { key: kk, reset: true })}>לחזור למראה הרגיל</button></div>`}`); }
  return html`<div class="ins">${out}</div>`;
}
function Preview() { // רץ בתוך ה-iframe
  const [, f] = useState(); useEffect(() => { const h = e => { if (e.source !== parent || e.origin !== location.origin || !e.data?.gal) return; skew = e.data.skew; const r = e.data.S; mark = e.data.mark; const scr = e.data.scr; const same = S?.pv === scr; S = pvState(r, scr); paint(); place = scr === 'home' ? 'home' : 'guest'; if (!same) { pending = ['quiz', 'future', 'caption', 'greet', 'photos', 'surf', 'duo'].includes(scr) ? scr : null; scrollTo(0, 0); } f({}); };
    const c = e => { e.preventDefault(); e.stopPropagation(); if (e.type !== 'click') return; const k = e.target.closest('[data-k]'), el = e.target.closest('[data-el]'); if (k || el) parent.postMessage({ gal: 1, pick: { k: k?.dataset.k || null, el: el?.dataset.el || null } }, location.origin); };
    addEventListener('message', h); for (const t of ['click', 'submit', 'mousedown']) addEventListener(t, c, true); parent.postMessage({ gal: 1, ready: 1 }, location.origin); return () => removeEventListener('message', h); }, []);
  if (!S) return html`<main class="boot"><${Rule} /></main>`; const k = S.pv;
  return html`<div class="pv" key=${k}>${k === 'home' ? html`<${Home} />` : k === 'locked' || k === 'count' ? html`<${Locked} />` : k === 'unlock' || k === 'groom' ? html`<${Groom} />` : k === 'title' || k === 'end' ? html`<main class="livephone"><div class="stage"><${Slide} s=${{ k, key: k }} /></div></main>` : html`<${Guest} />`}</div>`;
}
function pvState(r, scr) { const G = r.admin.games, b = { ...r, pv: scr, shake: null, role: null, free: { groom: true, admin: true }, live: null };
  if (scr === 'locked' || scr === 'count') return { ...b, role: 'groom', openAt: scr === 'count' ? r.admin.openAt || Date.now() + 9e7 : null };
  if (scr === 'unlock' || scr === 'groom') return { ...b, role: 'groom', open: true, quiz: G.quiz.questions, duo: G.duo.on ? G.duo.lines : null, mine: { quiz: {}, duo: {}, vote: null }, vote: { img: r.admin.images.caption, caps: [{ uid: 'a', text: 'כיתוב לדוגמה' }] }, results: null };
  if (scr === 'join') return { ...b, guest: undefined };
  return { ...b, guest: { uid: 'pv', open: false, closed: false, live: null, me: { name: 'אורח לדוגמה', quiz: {}, future: {}, duo: {}, caption: '', vote: null }, duo: G.duo.on || scr === 'duo' ? G.duo.lines : null, quiz: G.quiz.on || scr === 'quiz' ? G.quiz.questions : null, future: G.future.on || scr === 'future' ? G.future.prompts : null, caption: G.caption.on || scr === 'caption' ? { img: r.admin.images.caption } : null, greet: G.greet.on || scr === 'greet', photos: G.photos.on || scr === 'photos' ? [] : null, surf: G.surf.on || scr === 'surf' ? { best: 0, top: [] } : null } }; }

// ---------- מדריך ----------
const GUIDE = [
  ['מסך הפתיחה', [['אורח', 'נכנסים עם שם ומשחקים. פתוח תמיד לכולם.'], ['חתן הבר מצווה', 'רק למכשיר אחד, של גל. הכפתור נעלם אצל כולם אחרי שנתפס.'], ['מנהל', 'רק לשני מכשירים. גם הוא נעלם אחרי ששניהם נתפסו.'], ['קוד שחזור', 'מעביר תפקיד למכשיר חדש ומנתק את הישן. הקוד מתחלף אחרי כל שימוש.'], ['הצל בחלון', 'לכל אורח שנכנס נדלק חלון בארמון. המצלמה מתקרבת, והצל שלו מנופף. בלי שמות.'], ['ספירה לאחור', 'סופרת עד שעת האירוע. מפלס הזהב יורד עם הזמן.']]],
  ['מה אורח יכול לעשות', [['חידון', 'מנחשים מה גל יענה. מקבלים נקודה על כל ניחוש נכון.'], ['בעוד עשר שנים', 'כותבים איפה גל יהיה ומה הוא יעשה. נשמר לבד.'], ['דורון או גל', 'מצביעים על כל משפט: זה גל הרציני או דורון המשוגע? גם גל מצביע, ובמצגת רואים מי בחר מה.'], ['כיתוב', 'כותבים כיתוב לתמונת הילדות. ההצבעה נפתחת אחרי שפותחים לגל.'], ['ברכה בקול', 'הקלטה של עד 15 שניות, שמתנגנת במצגת.'], ['תמונות מהערב', 'עד 12 תמונות לאורח. הן עולות לטלוויזיה רק אחרי שמנהל מאשר.'], ['גלישה של דורון', 'קופצים מעל סלעים ואוספים שניצלים. כל שניצל שווה 10 נקודות, והשיאים מופיעים בטלוויזיה.'], ['גל של כולם', 'כשמנהל מתחיל, כולם מנענעים את הטלפון והגל בטלוויזיה גדל ונשבר.'], ['התעודה שלי', 'אחרי שהתוצאות נפתחות, כל אורח מקבל תמונה לשמירה עם השם, הניקוד והמקום שלו.']]],
  ['מה גל רואה', [['לפני הפתיחה', 'מסך נעול עם "בקרוב", או ספירה לאחור אם קבעתם שעה.'], ['הירח', 'נמצא בשמיים כל הזמן, אצל גל וגם במסך הפתיחה של כולם, ומטפס לאמצע בשש השעות שלפני הפתיחה.'], ['ברגע הפתיחה', 'הירח מגיע לאמצע השמיים, הקרן שלו פוגעת בכוכב של הארמון, השערים נפתחים וגל זהב יוצא מהם. רואים את זה גל, הטלוויזיה, וכל אורח ומנהל שהאתר פתוח אצלו.'], ['אחרי הפתיחה', 'עונה על החידון, מצביע ב"דורון או גל" ולכיתובים, וצופה במצגת.']]],
  ['ראשי', [['פתח לחתן', 'פותח את האתר אצל גל מיד.'], ['לנעול בחזרה', 'מחזיר את גל למסך הנעול. התשובות נשמרות.'], ['פתיחה אוטומטית', 'האתר נפתח לגל לבד בשעה שקבעתם.'], ['לראות את הפתיחה עכשיו', 'מראה למנהל את הירח והארמון, בלי לפתוח לגל.'], ['קודי שחזור', 'הקוד של המכשיר הזה והקוד של גל. כדאי לצלם.'], ['להוריד להדפסה', 'מוריד את הברקוד הגלי באיכות להדפסה.'], ['מצב חזרה', 'מתרגלים את כל הערב בעותק נפרד. בפס למעלה עוברים בין מנהל, גל, אורח וטלוויזיה, ו"לסיים ולנקות" מוחק את החזרה.']]],
  ['מצגת', [['להתחיל', 'מתחיל את החשיפה. מכאן האורחים לא יכולים לשנות תשובות.'], ['הבאה והקודמת', 'מעביר שקופית בכל המסכים. עובד מהטלפון כמו שלט, ובמחשב גם עם החצים.'], ['המסך הגדול', 'פותח את המסך לטלוויזיה. לוחצים עליו פעם אחת כדי להפעיל צלילים ומסך מלא.'], ['גל של כולם', 'עשר שניות להתכונן, ואז 22 שניות של נענוע.'], ['לעצור', 'מסתיר את המצגת. אפשר להמשיך מאותו מקום.'], ['לאפס מצגת', 'חוזר להתחלה ופותח שוב את התשובות.'], ['תוצאות גלויות', 'כולם רואים מה כולם ענו. נדלק לבד בשקופית הסיום.']]],
  ['משחקים', [['המשחק פעיל', 'מדליק או מכבה משחק אצל כולם.'], ['שאלות', 'מוסיפים, עורכים, מוחקים ומשנים סדר.'], ['המשפטים של דורון או גל', 'מוסיפים, משנים ומוחקים. משפט שאף אחד לא הצביע עליו לא מופיע במצגת.'], ['תמונת הילדות', 'בלי תמונה אי אפשר לכתוב כיתובים.']]],
  ['תשובות', [['להיכנס בתור', 'פותח את האתר בשם האורח, ואפשר לשנות לו הכול.'], ['למחוק משתמש', 'מוחק בכפתור אחד את האורח, התשובות, הברכה והתמונות. אי אפשר לשחזר.'], ['מחיקה', 'מוחק רק תשובה אחת.']]],
  ['תמונות', [['לאשר', 'התמונה עולה לקיר בטלוויזיה.'], ['להסתיר', 'יורדת מהקיר ונשארת אצלכם.'], ['ברכות', 'שומעים ומוחקים ברכות מוקלטות לפני המצגת.']]],
  ['עיצוב', [['פרטי האירוע וצבעים', 'משתנים מיד אצל כולם.'], ['מה רואים', 'מדליק ומכבה חלקים, צלילים, ירח, שמות צפים ושמות כותבים.'], ['הים משתנה', 'הים בטלוויזיה נהיה סוער ככל שיותר אורחים נכנסים ועונים. בשיא מגיע גל ענק עם קונפטי.'], ['טקסטים', 'כל הטקסטים ברשימה אחת.']]],
  ['אורח', [['נכנסת בתור', 'משחקים בעצמכם, או בשם כל אורח או בשם גל. התפריט נשאר, וחוזרים בלחיצה על כל לשונית.'], ['לובי', 'מסך הפתיחה של השחקן שבחרתם: הגל, הירח והספירה לאחור. אצל גל, עד שנפתח לו, זה המסך הנעול שלו.'], ['המשחקים', 'מדלג ישר למשחקים של אותו שחקן.']]],
  ['עריכה חיה', [['לחיצה על התצוגה', 'בוחרים מסך, לוחצים על טקסט, כפתור, תמונה או שאלה, ומשנים במקום.'], ['מה קורה בלחיצה', 'בוחרים לאן כל כפתור מוביל: משחק, קישור, הודעה או כלום.'], ['כפתור חדש', 'מוסיף כפתור משלכם.'], ['למעלה ולמטה', 'משנה את הסדר במסך.']]],
];
const AGuide = () => html`<h1>מה כל דבר עושה</h1><div class="cols">${GUIDE.map(([t, l]) => html`<${Sec} t=${t}><dl class="guide">${l.map(([a, b]) => html`<dt>${a}</dt><dd>${b}</dd>`)}</dl><//>`)}</div>`;
const Sec = ({ t, sub, children, cls = '' }) => html`<section class=${'sec ' + cls}><header><h2>${t}</h2>${sub && html`<p>${sub}</p>`}</header>${children}</section>`;
function AMain({ a, pick }) {
  useTick(); const gs = Object.values(a.guests), [d, setD] = useState(S.cfg.event.date), [h, setH] = useState('20:00'), [codes, setCodes] = useState(false), [peek, setPeek] = useState(false);
  const pub = location.href.split('#')[0];
  const open = async () => { if (await ask('לפתוח לגל עכשיו?', 'האתר ייפתח אצלו מיד, עם הגל הגדול.', 'לפתוח לחתן')) adm('open'); };
  const lock = async () => { if (await ask('לנעול בחזרה?', 'גל יחזור למסך הנעול. התשובות נשמרות.', 'לנעול')) adm('lock'); };
  const sched = async () => { const at = ilToMs(d, h); if (!(at > now())) return toast('צריך לבחור זמן בעתיד'); if (await ask('לקבוע פתיחה אוטומטית?', `האתר ייפתח לגל ב${dayText(d)}, בשעה ${h}. עד אז הוא יראה ספירה לאחור.`, 'לקבוע')) adm('schedule', { at }); };
  return html`${peek && html`<${MoonPeek} close=${() => setPeek(false)} />`}<h1>שלום, מנהל</h1>
    <section class=${'gate ' + (a.open ? 'op' : '')}><div><h2>${a.open ? 'האתר פתוח לגל' : a.openAt ? 'נפתח לגל אוטומטית' : 'האתר נעול לגל'}</h2><p>${a.open ? 'גל יכול לענות על החידון ולצפות במצגת.' : a.openAt ? `${fmt(a.openAt, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmt(a.openAt, { hour: '2-digit', minute: '2-digit' })}` : 'גל רואה "' + S.cfg.texts.lockedTitle + '". האורחים ממשיכים לשחק כרגיל.'}</p></div>${a.open ? html`<button class="btn line" onClick=${lock}>לנעול בחזרה</button>` : html`<button class="btn gold big" onClick=${open}>פתח לחתן</button>`}</section>
    <div class="cols">
    ${!a.open && html`<${Sec} t="פתיחה אוטומטית" sub="לפי שעון ישראל">${a.openAt ? html`<button class="btn line" onClick=${() => adm('schedule', { at: null })}>לבטל את הפתיחה האוטומטית</button>` : html`<div class="row"><label class="field"><span class="lab">תאריך</span><input type="date" value=${d} onInput=${e => setD(e.target.value)} /></label><label class="field"><span class="lab">שעה</span><input type="time" value=${h} onInput=${e => setH(e.target.value)} /></label></div><button class="btn line" onClick=${sched}>לקבוע פתיחה</button>`}<//>`}
    ${S.cfg.vis.moon && html`<${Sec} t="פתיחת הירח" sub="רק אתם רואים את זה. גל לא ישים לב והאתר לא ייפתח."><button class="btn line" onClick=${() => setPeek(true)}>לראות את הפתיחה עכשיו</button><//>`}
    ${isDemo() ? html`<${Sec} t="בחזרה" sub="16 אורחים מומצאים נכנסים אחד אחרי השני"><div class="row wrap"><button class="btn line" onClick=${() => adm('schedule', { at: now() + 30000 })}>לפתוח לגל עוד 30 שניות</button><a class="btn line" href="#screen-demo" target="_blank" rel="noopener">הטלוויזיה של החזרה</a></div><//>`
      : html`<${Sec} t="מצב חזרה" sub="עותק נפרד עם 16 אורחים מומצאים. האורחים והתשובות האמיתיים לא משתנים."><button class="btn line" onClick=${() => demo('start')}>להתחיל חזרה</button><button class="link" onClick=${() => setDemo(true)}>להצטרף לחזרה שכבר רצה</button><//>`}
    <${Sec} t="מי בפנים"><ul class="stats"><li><b>${gs.length}</b> אורחים נכנסו</li><li><b>${gs.filter(g => Object.keys(g.quiz).length).length}</b> שיחקו בחידון</li><li><b>${gs.filter(g => Object.keys(g.future).length).length}</b> ניחשו את העתיד</li><li><b>${gs.filter(g => g.caption).length}</b> כתבו כיתוב</li><li><b>${Object.keys(a.groom.quiz).length}/${a.games.quiz.questions.length}</b> תשובות של גל</li></ul><button class="link" onClick=${() => pick('answers')}>לכל התשובות</button><//>
    <${Sec} t="תפקידים וקודי שחזור" sub="הקוד מחזיר את התפקיד במכשיר חדש, והמכשיר הישן מתנתק. שמרו צילום מסך."><ul class="devs">${[0, 1].map(i => html`<li>מנהל ${i + 1}: ${a.admins[i] ? `${a.admins[i].label || 'מכשיר'}${i === a.me ? ', המכשיר הזה' : ''}` : 'פנוי'}</li>`)}<li>חתן: ${a.groomAt ? 'נתפס ב-' + fmt(a.groomAt, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'פנוי'}</li></ul>
      ${codes ? html`<dl class="codes"><dt>הקוד של המכשיר הזה</dt><dd dir="ltr">${a.code}</dd>${a.groomCode && html`<dt>הקוד של גל</dt><dd dir="ltr">${a.groomCode}</dd>`}</dl>` : html`<button class="btn line" onClick=${() => setCodes(true)}>להציג קודי שחזור</button>`}<//>
    <${Sec} t="הזמנת אורחים" sub="הקוד מוביל תמיד לכתובת הקבועה"><div class="qr"><img src="qr.png?v=5" alt="קוד QR" /><div><a class="btn line" href="qr-print.png?v=5" download="gal-qr.png">להוריד להדפסה</a><button class="btn line" onClick=${async () => { try { await navigator.clipboard.writeText(pub); toast('הקישור הועתק'); } catch { toast(pub); } }}>להעתיק קישור</button><button class="link" onClick=${() => pick('guest')}>להיכנס כאורח</button></div></div><//>
    </div>`;
}
const slideName = (k, a) => { const [x, id] = k.split(':'), qs = a.games.quiz.questions, i = qs.findIndex(q => q.id === id);
  return { title: 'פתיחה', board: 'טבלת מובילים', duo: S.cfg.texts.duoTitle, future: 'בעוד עשר שנים', greet: 'ברכות', surf: 'אלופי הגלישה', caption: 'כיתובים והצבעה', winner: 'הכיתוב המנצח', end: 'סיום' }[x] || (x === 'q' ? `שאלה ${i + 1}` : x === 'a' ? `תשובה ${i + 1}` : x === 'd' ? `משפט ${a.keys.filter(y => y.startsWith('d:')).indexOf(k) + 1}` : (x === 'g' ? 'ברכה: ' : '') + (a.guests[id]?.name || '')); };
function AShow({ a }) {
  const i = a.keys.indexOf(a.show.key), s = (x, p) => adm('show', { act: x, ...p }), cur = a.show.key;
  useEffect(() => { const k = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || !S?.admin?.show.on || dialog) return; const x = e.key === 'ArrowLeft' ? 'next' : e.key === 'ArrowRight' ? 'prev' : null; if (x) { e.preventDefault(); s(x, { from: S.admin.show.key }); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return html`<h1>מצגת החשיפה</h1>
    ${!a.show.on ? html`<section class="gate"><div><h2>${a.show.started ? 'המצגת עצורה' : 'מוכנים לגל הגדול?'}</h2><p>${a.open ? 'פותחים את המסך הגדול בטלוויזיה, ואז מתחילים. מרגע ההתחלה אי אפשר לשנות תשובות.' : 'קודם פותחים את האתר לגל, במסך הראשי.'}</p></div><button class="btn gold big" disabled=${!a.open} onClick=${() => s('start')}>${a.show.started ? 'להמשיך' : 'להתחיל'}</button></section>`
      : html`<div class="remote"><div class="stage mini"><${Slide} key=${cur + (a.live.right || '')} s=${{ key: cur, ...a.live }} still /></div><p class="pos">${slideName(cur, a)}, ${i + 1} מתוך ${a.keys.length}. ${a.keys[i + 1] ? 'הבאה: ' + slideName(a.keys[i + 1], a) : ''}</p><div class="pn"><button class="btn line" disabled=${i <= 0} onClick=${() => s('prev', { from: cur })}>הקודמת</button><button class="btn gold" disabled=${i >= a.keys.length - 1} onClick=${() => s('next', { from: cur })}>הבאה</button></div></div>`}
    <div class="row wrap"><a class="btn line" href=${isDemo() ? '#screen-demo' : '#screen'} target="_blank" rel="noopener">המסך הגדול</a>${a.show.on && html`<button class="btn line" onClick=${() => s('stop')}>לעצור</button>`}${a.show.started && html`<button class="btn line" onClick=${async () => { if (await ask('לאפס את המצגת?', 'המצגת תחזור להתחלה, התוצאות יוסתרו ואפשר יהיה שוב לענות.', 'לאפס')) s('reset'); }}>לאפס מצגת</button>`}</div>
    <${Sec} t=${S.cfg.texts.shakeTitle} sub="כולם מנענעים את הטלפון, והגל בטלוויזיה גדל עד שהוא נשבר">${shaking(0) ? html`<button class="btn line" onClick=${() => adm('shake', { act: 'stop' })}>לעצור את הגל</button>` : html`<button class="btn gold" onClick=${() => adm('shake')}>להתחיל גל של כולם</button>`}<//>
    <${Switch} on=${a.results} set=${v => adm('results', { value: v })} label="תוצאות גלויות לכולם" sub="נדלק לבד בשקופית הסיום" />
    <${Sec} t="קפיצה לשקופית"><div class="jump">${a.keys.map(k => html`<button key=${k} disabled=${!a.show.on} aria-current=${k === cur ? 'true' : null} onClick=${() => s('go', { key: k })}>${slideName(k, a)}</button>`)}</div><//>`;
}
function Upload({ k, label }) { const id = S.admin.images[k], [b, setB] = useState(false);
  const pick = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; setB(true);
    try { const url = URL.createObjectURL(f), im = new Image(); im.src = url; await im.decode(); const r = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * r; c.height = im.height * r; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); if (await act('upload', { key: k, data: c.toDataURL('image/jpeg', .85).split(',')[1] })) toast('התמונה עלתה'); }
    catch { toast('לא הצלחתי לקרוא את התמונה. נסו קובץ JPG או PNG'); } setB(false); };
  return html`<div class="upload">${id ? html`<img src=${imgUrl(id)} alt="" />` : html`<div class="noimg"><${Duck} /></div>`}<div><b>${label}</b><label class="btn line">${b ? 'מעלה…' : id ? 'להחליף תמונה' : 'להעלות תמונה'}<input type="file" accept="image/*" disabled=${b} onChange=${pick} /></label>${id && html`<button class="link" onClick=${async () => { if (await ask('להסיר את התמונה?', '', 'להסיר')) adm('set', { what: 'image', key: k }); }}>להסיר</button>`}</div></div>`; }
function QEdit({ q }) { const Q = p => adm('question', p); return html`<div class="qed"><${Field} area label="השאלה" value=${q.q} max=${180} save=${v => Q({ id: q.id, act: 'text', value: v })} />${q.opts.map((o, j) => html`<div class="optrow" key=${o.id}><${Field} label=${`אפשרות ${j + 1}`} value=${o.t} max=${90} save=${v => Q({ id: q.id, act: 'opt', opt: o.id, value: v })} /><button class="link" onClick=${async () => { if (await ask('למחוק את האפשרות?', 'מי שבחר בה יצטרך לענות שוב.', 'למחוק')) Q({ id: q.id, act: 'delOpt', opt: o.id }); }}>מחיקה</button></div>`)}
      <div class="row wrap"><button class="btn line" onClick=${() => Q({ id: q.id, act: 'addOpt' })}>עוד אפשרות</button></div></div>`; }
const Prompts = ({ a }) => html`${a.games.future.prompts.map(p => html`<div class="optrow" key=${p.id}><${Field} label="שאלה" value=${p.t} max=${120} save=${v => adm('prompt', { id: p.id, act: 'text', value: v })} /><button class="link" onClick=${async () => { if (await ask('למחוק את השאלה?', 'גם התשובות עליה יימחקו.', 'למחוק')) adm('prompt', { id: p.id, act: 'del' }); }}>מחיקה</button></div>`)}<button class="btn line" onClick=${() => adm('prompt', { act: 'add' })}>שאלה חדשה</button>`;
const DuoEd = ({ a }) => html`${a.games.duo.lines.map((x, i) => html`<div class="optrow" key=${x.id}><${Field} label=${`משפט ${i + 1}`} value=${x.t} max=${120} save=${v => adm('duo', { id: x.id, act: 'text', value: v })} /><button class="link" onClick=${async () => { if (await ask('למחוק את המשפט?', 'גם ההצבעות עליו יימחקו.', 'למחוק')) adm('duo', { id: x.id, act: 'del' }); }}>מחיקה</button></div>`)}<button class="btn line" onClick=${() => adm('duo', { act: 'add' })}>משפט חדש</button>`;
function AGames({ a }) {
  const G = a.games, T = S.cfg.texts, [ed, setEd] = useState(null), Q = p => adm('question', p);
  const on = (k, l) => html`<${Switch} on=${G[k].on} set=${v => adm('set', { what: 'game', key: k, value: v })} label=${l} />`;
  return html`<h1>משחקים</h1><${Sec} t=${T.quizTitle} sub="גל קובע מה נכון כשהוא עונה, אז לא מסמנים כאן תשובה.">${on('quiz', 'המשחק פעיל')}
    <ol class="qlist">${G.quiz.questions.map((q, i) => html`<li key=${q.id}>${ed === q.id ? html`<div class="qed"><${QEdit} q=${q} /><button class="btn gold" onClick=${() => setEd(null)}>סיום</button></div>`
      : html`<button class="qt" onClick=${() => setEd(q.id)}>${q.q}</button><div class="mini-acts"><button class="link" disabled=${!i} onClick=${() => Q({ id: q.id, act: 'up' })}>למעלה</button><button class="link" disabled=${i === G.quiz.questions.length - 1} onClick=${() => Q({ id: q.id, act: 'down' })}>למטה</button><button class="link" onClick=${() => setEd(q.id)}>עריכה</button><button class="link" onClick=${async () => { if (await ask('למחוק את השאלה?', q.q, 'למחוק')) Q({ id: q.id, act: 'del' }); }}>מחיקה</button></div>`}</li>`)}</ol><button class="btn line" onClick=${() => Q({ act: 'add' })}>שאלה חדשה</button><//>
    <${Sec} t=${T.duoTitle} sub="אין תשובה נכונה. במצגת רואים כמה בחרו בכל צד, ומה גל בחר בעצמו.">${on('duo', 'המשחק פעיל')}<${DuoEd} a=${a} /><//>
    <${Sec} t=${T.surfTitle}>${on('surf', 'המשחק פעיל')}<//>
    <div class="cols"><${Sec} t=${T.futureTitle}>${on('future', 'המשחק פעיל')}<${Prompts} a=${a} /><//>
    <${Sec} t=${T.captionTitle}>${on('caption', 'המשחק פעיל')}<${Switch} on=${G.caption.voting} set=${v => adm('set', { what: 'voting', value: v })} label="ההצבעה פתוחה" sub="עובדת רק אחרי שהאתר נפתח לגל" /><${Upload} k="caption" label="תמונת הילדות המצחיקה" /><//></div>`;
}
function AAnswers({ a }) {
  const G = a.games, L = Object.entries(a.guests).sort((x, y) => y[1].at - x[1].at), del = (uid, act, key) => adm('guest', { uid, act, key });
  const X = ({ uid, act, k, what }) => html`<button class="link" onClick=${async () => { if (await ask('למחוק את התשובה?', what, 'למחוק')) del(uid, act, k); }}>מחיקה</button>`;
  return html`<h1>תשובות</h1><${Sec} t="התשובות של גל"><button class="btn line" onClick=${() => { tab = 'guest'; setAs('groom'); }}>להיכנס בתור גל</button>${Object.keys(a.groom.quiz).length ? html`<div class="ans">${G.quiz.questions.filter(q => a.groom.quiz[q.id]).map(q => html`<p><small>${q.q}</small><span>${q.opts.find(o => o.id === a.groom.quiz[q.id])?.t}</span><button class="link" onClick=${() => adm('groomClear', { key: q.id })}>מחיקה</button></p>`)}</div>` : html`<p class="soft">גל עוד לא ענה.</p>`}<//>
    <${Sec} t="האורחים">${!L.length && html`<p class="soft">עוד אף אחד לא נכנס. שלחו את הקישור או את ה-QR.</p>`}
    ${L.map(([uid, g]) => html`<div class="grow" key=${uid}><div class="gacts"><button class="btn line" onClick=${() => { tab = 'guest'; setAs(uid); }}>להיכנס בתור</button><${KillGuest} uid=${uid} g=${g} /></div><details class="gst"><summary><b>${g.name}</b><small>חידון ${Object.keys(g.quiz).length}, עתיד ${Object.keys(g.future).length}, ${S.cfg.texts.duoTitle} ${Object.keys(g.duo || {}).length}, כיתוב ${g.caption ? 'יש' : 'אין'}${g.surf ? `, גלישה ${g.surf}` : ''}${a.votes[uid] ? `, ${a.votes[uid]} קולות` : ''}</small></summary><div class="ans"><${Field} label="שם" value=${g.name} max=${24} save=${v => adm('guest', { uid, act: 'name', value: v })} />
      ${g.caption && html`<p><small>כיתוב</small><span>${g.caption}</span><${X} uid=${uid} act="caption" what=${g.caption} /></p>`}${G.future.prompts.filter(p => g.future[p.id]).map(p => html`<p><small>${p.t}</small><span>${g.future[p.id]}</span><${X} uid=${uid} act="future" k=${p.id} what=${g.future[p.id]} /></p>`)}
      ${G.quiz.questions.filter(q => g.quiz[q.id]).map(q => html`<p><small>${q.q}</small><span>${q.opts.find(o => o.id === g.quiz[q.id])?.t}</span><${X} uid=${uid} act="quiz" k=${q.id} what=${q.q} /></p>`)}
      ${G.duo.lines.filter(x => g.duo?.[x.id]).map(x => html`<p><small>${x.t}</small><span>${duoOpts().find(o => o.id === g.duo[x.id]).t}</span><${X} uid=${uid} act="duo" k=${x.id} what=${x.t} /></p>`)}
${g.surf && html`<p><small>${S.cfg.texts.surfTitle}</small><span>${g.surf}</span><${X} uid=${uid} act="surf" what=${'שיא: ' + g.surf} /></p>`}${g.greet && html`<p><small>ברכה בקול</small><audio controls preload="none" src=${audUrl(g.greet)}></audio></p>`}</div></details></div>`)}<//>`;
}
const TX = [['מסך הפתיחה', [['heroKicker', 'מעל השם'], ['heroName', 'השם הגדול'], ['invite', 'טקסט ההזמנה'], ['countTitle', 'מעל הספירה לאחור'], ['countDone', 'כשהאירוע מתחיל'], ['btnGuest', 'כפתור אורח'], ['btnGroom', 'כפתור חתן'], ['btnAdmin', 'כפתור מנהל']]],
  ['אורחים ומשחקים', [['nameTitle', 'בקשת השם'], ['nameHint', 'הסבר לשם'], ['gamesTitle', 'כותרת המשחקים'], ['gamesHint', 'הסבר המשחקים'], ['quizTitle', 'שם החידון'], ['quizHint', 'הסבר החידון'], ['futureTitle', 'שם משחק העתיד'], ['futureHint', 'הסבר משחק העתיד'], ['captionTitle', 'שם משחק הכיתוב'], ['captionHint', 'הסבר הכיתוב'], ['extraTitle', 'כותרת החלק השני'], ['greetTitle', 'שם הברכה'], ['greetHint', 'הסבר הברכה'], ['photosTitle', 'שם התמונות'], ['photosHint', 'הסבר התמונות'], ['duoTitle', 'שם דורון או גל'], ['duoHint', 'הסבר דורון או גל'], ['surfTitle', 'שם הגלישה'], ['surfHint', 'הסבר הגלישה'], ['shakeTitle', 'שם הגל של כולם'], ['shakeHint', 'הסבר הנענוע'], ['certTitle', 'שם התעודה'], ['certText', 'המשפט בתעודה']]],
  ['גל', [['lockedTitle', 'מסך נעול, כותרת'], ['lockedText', 'מסך נעול, טקסט'], ['lockedCount', 'מעל הספירה לפתיחה'], ['unlockTitle', 'ברגע הפתיחה'], ['unlockBtn', 'כפתור הכניסה'], ['nick', 'הכינוי של גל'], ['groomTitle', 'אחרי הפתיחה, כותרת'], ['groomHint', 'אחרי הפתיחה, טקסט']]],
  ['מצגת', [['showTitle', 'שקופית פתיחה'], ['showSub', 'מתחת לכותרת'], ['greetShow', 'שקופית הברכות'], ['greetShowSub', 'מתחת לברכות'], ['showEnd', 'שקופית סיום'], ['showEndSub', 'מתחת לסיום']]]];
const PAL = [['ליל זהב', '#081a33', '#e3b75f', '#f7efdd'], ['ים עמוק', '#06282d', '#e8c37a', '#f2f3e4'], ['יין', '#2b0b1c', '#e2b56a', '#f8ecdf'], ['כסף', '#10151f', '#c9d3df', '#f3f5f8']];
const EventF = () => { const E = S.cfg.event, set = (what, key, value) => adm('set', { what, key, value }); return html`<div class="row"><${Field} label="תאריך" type="date" value=${E.date} save=${x => set('event', 'date', x)} /><${Field} label="שעה" type="time" value=${E.time} save=${x => set('event', 'time', x)} /></div><${Field} label="מקום" value=${E.place} save=${x => set('event', 'place', x)} /><${Field} label="הערה" ph="לא חובה" value=${E.note} save=${x => set('event', 'note', x)} />`; };
const Colors = () => { const th = S.cfg.theme, set = (what, key, value) => adm('set', { what, key, value }); return html`<div class="pals">${PAL.map(([n, bg, gold, ink]) => html`<button aria-pressed=${th.bg === bg && th.gold === gold ? 'true' : 'false'} onClick=${() => set('theme', null, { bg, gold, ink })}><i style=${`background:linear-gradient(160deg,${bg} 55%,${gold} 55%)`}></i>${n}</button>`)}</div><div class="row">${[['bg', 'רקע'], ['gold', 'זהב'], ['ink', 'טקסט']].map(([k, l]) => html`<label class="color">${l}<input type="color" value=${th[k]} onChange=${e => set('theme', null, { [k]: e.target.value })} /></label>`)}</div>`; };
function ADesign({ a }) {
  const { texts, event: E, theme: th, vis } = S.cfg, set = (what, key, value) => adm('set', { what, key, value });
  const v = (k, l, s) => html`<${Switch} on=${vis[k]} set=${x => set('vis', k, x)} label=${l} sub=${s} />`;
  return html`<h1>עיצוב ותוכן</h1><div class="cols">
    <${Sec} t="פרטי האירוע" sub="האתר פתוח לכל מי שיש לו קישור, אז בלי כתובת מדויקת"><${EventF} /><//>
    <${Sec} t="צבעים"><${Colors} /><//>
    <${Sec} t="תמונה בהזמנה"><${Upload} k="hero" label="תמונה של גל, לא חובה" /><//>
    <${Sec} t="מה רואים">${v('details', 'פרטי האירוע במסך הפתיחה')}${v('countdown', 'ספירה לאחור לאירוע')}${v('moon', 'פתיחת הירח', 'הירח והארמון במסך הפתיחה, וברגע הפתיחה אצל כולם')}${v('storm', 'הים משתנה', 'נהיה סוער ככל שיותר אורחים נכנסים ועונים')}${vis.storm && html`<${Field} label="כמה אורחים צפויים" type="number" value=${String(S.cfg.goal)} save=${x => set('goal', null, x)} />`}${v('shadows', 'הצל בחלון', 'חלון בארמון נדלק לכל אורח שנכנס, והצל שלו מנופף')}${v('arrivals', 'שמות צפים', 'השם של כל אורח שנכנס מופיע בטלוויזיה')}${v('sound', 'צלילים', 'גלים, תופים וחצוצרות במסך הגדול ואצל גל')}${v('names', 'שמות הכותבים')}${v('board', 'טבלת מובילים')}${v('guestResults', 'אורחים רואים את התשובות של כולם', 'אחרי המצגת')}${v('groomResults', 'גל רואה את התשובות של כולם', 'אחרי המצגת')}<//></div>
    ${TX.map(([t, l]) => html`<details class="sec txt"><summary><h2>טקסטים: ${t}</h2></summary><div class="tgrid">${l.map(([k, n]) => html`<${Field} key=${k} label=${n} value=${texts[k]} save=${x => set('text', k, x)} />`)}</div></details>`)}`;
}

// ---------- שורש ----------
function Dialog() { const r = useRef(), d = dialog; useEffect(() => { if (d && !r.current.open) r.current.showModal(); }, [d]); if (!d) return null; const end = v => { dialog = null; r.current?.close(); d.r(v); draw(); };
  return html`<dialog ref=${r} onCancel=${e => { e.preventDefault(); end(false); }}><h2>${d.title}</h2>${d.text && html`<p>${d.text}</p>`}<div class="row"><button class="btn gold" onClick=${() => end(true)}>${d.yes}</button>${d.no && html`<button class="btn line" onClick=${() => end(false)}>${d.no}</button>`}</div></dialog>`; }
function DemoBar() { const b = (k, n) => html`<button aria-current=${persona === k ? 'true' : null} onClick=${() => setDemo(true, k)}>${n}</button>`;
  return html`<div class="demobar"><b>חזרה</b>${b(null, 'מנהל')}${b('groom', 'גל')}${b('guest', 'אורח')}<a href="#screen-demo" target="_blank" rel="noopener">טלוויזיה</a><button class="end" onClick=${async () => { if (await ask('לסיים את החזרה?', 'החזרה תימחק עם כל מה שעשיתם בה. הנתונים האמיתיים לא משתנים.', 'לסיים ולנקות')) demo('end'); }}>לסיים ולנקות</button><button onClick=${() => setDemo(false)}>לצאת בלי למחוק</button></div>`; }
function App() {
  const [, f] = useState(); subs.add(f); // הרשמה מיידית, כדי שתשובה מהירה מהשרת לא תלך לאיבוד
  let v; if (!S) v = html`<main class="boot"><${Rule} />${!net && html`<p>מתחברים… בודקים שיש אינטרנט</p>`}</main>`;
  else if (isScreen()) v = html`<${Screen} />`; else if (S.role === 'groom') v = S.open ? html`<${Groom} key="g" />` : html`<${Locked} key="l" />`;
  else if (S.role === 'admin') v = html`<${Admin} />`; else v = place === 'guest' ? html`<${Guest} />` : html`<${Home} />`;
  return html`${isDemo() && !isScreen() && html`<${DemoBar} />`}${v}${moonShow && S && S.role !== 'groom' && !isScreen() && html`<${MoonPeek} auto mute=${S.role !== 'admin'} close=${() => { moonShow = false; draw(); }} />`}<${Dialog} />${(toastMsg || (S && !net)) && html`<div class="toast" role="status">${toastMsg || 'אין חיבור. מנסים שוב…'}</div>`}`;
}
for (const f of ['400 20px "Suez One"', '600 15px Assistant']) document.fonts.load(f, 'גל 0123').catch(() => {});
render(PV ? html`<${Preview} />` : html`<${App} />`, document.getElementById('app')); poll();
