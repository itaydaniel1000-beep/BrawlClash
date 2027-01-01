import { html, render, useState, useEffect, useRef } from './preact.js';
import { mix, frameUrl, framePhoto, sea, tide, confetti, breakWave, rising, poster } from './sea.js?v=18';
import { night } from './night.js?v=18';
import { surf } from './surf.js?v=18';
import * as snd from './sound.js?v=18';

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
  S = j; overlay(); if (gone) { place = 'home'; ls.set('gal-place', 'home'); } paint(); if (j.role === 'groom' && !j.open) setTimeout(() => ls.set(seenKey(), null)); }
function paint() { const j = S, t = j.cfg.theme, r = document.documentElement.style; r.setProperty('--bg', t.bg); r.setProperty('--gold', t.gold); r.setProperty('--ink', t.ink); if (!window.CSS?.supports?.('color', 'color-mix(in srgb,red,blue)')) { const d = mix(t.gold, '#5a3410', .22); for (const [k, v] of [['deep', mix(t.bg, '#000000', .3)], ['lift', mix(t.bg, '#4a93c9', .2)], ['soft', mix(t.ink, t.bg, .22)], ['line', mix(t.gold, t.bg, .55)], ['foil', `linear-gradient(100deg,${d},${t.gold} 28%,${mix(t.gold, '#fffbe8', .65)} 50%,${t.gold} 72%,${d})`]]) r.setProperty('--' + k, v); }
  r.setProperty('--frame', frameUrl(t)); document.documentElement.classList.toggle('framed', j.cfg.vis.frame !== false);
  document.querySelector('meta[name=theme-color]').content = t.bg;
}
function every() {
  const idle = Date.now() - lastTouch > 300000;
  if (isScreen()) return 1500;
  if (S?.role === 'groom') return S.open ? (S.live ? 1500 : 2500) : idle ? 3000 : 1500;
  if (S?.role === 'admin') return idle ? 10000 : 2000;
  if (S?.guest?.live || shaking(0)) return 1800;
  return idle ? 7000 : 4000;
}
async function poll() {
  clearTimeout(timer); if (busy || PV) return; busy = true;
  const mode = `${isDemo()}${persona}${as}`; try { const j = await call('poll', {}, { since: S?.v, screen: isScreen() || undefined }), was = net; if (mode !== `${isDemo()}${persona}${as}`) { busy = false; return poll(); } net = true; accept(j); if (!j.same || !was) draw(); flush(); }
  catch (e) { if (isDemo() && !isScreen() && [410, 403].includes(e.status)) { busy = false; toast('החזרה הסתיימה'); return setDemo(false); } if (net) { net = false; draw(); } }
  busy = false; if (!document.hidden) timer = setTimeout(poll, net ? every() : 3000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastTouch = Date.now(); poll(); } });
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { const wasIdle = Date.now() - lastTouch > 300000; lastTouch = Date.now(); if (wasIdle) poll(); }, { passive: true });
const VER = num(new URL(import.meta.url).searchParams.get('v')); async function fresh() { if (PV || isScreen() || !VER || document.hidden) return; try { const v = num((await (await fetch(location.pathname, { cache: 'no-store' })).text()).match(/app\.js\?v=(\d+)/)?.[1]); if (v > VER && document.querySelector('.home,.games,.ahome') && !dialog && sessionStorage.getItem('gal-v') !== String(v)) { sessionStorage.setItem('gal-v', v); location.reload(); } } catch {} }
document.addEventListener('visibilitychange', fresh);
addEventListener('hashchange', () => { S = null; draw(); poll(); });

// תשובה שלא הצליחה להישלח נשמרת בטלפון, ונשלחת לבד כשהחיבור חוזר
const QOPS = ['answer', 'groomAnswer', 'vote', 'surf'], qKey = x => x.op + (x.p.game || '') + (x.p.key || ''), qGet = () => { try { const l = JSON.parse(ls.get('gal-queue')); return Array.isArray(l) ? l : []; } catch { return []; } }, qSet = l => ls.set('gal-queue', l.length ? JSON.stringify(l) : null), qDrop = k => qSet(qGet().filter(x => qKey(x) !== k)), qSent = x => qSet(qGet().filter(y => JSON.stringify(y) !== JSON.stringify(x))), turn = {}; // turn: רק הבחירה האחרונה בכל שאלה נשמרת
const canQ = op => QOPS.includes(op) && !as && !isDemo() && !isScreen();
function overlay() { if (!S || S.as || isDemo() || isScreen()) return; for (const { op, p } of qGet()) { const m = S.guest?.me; if (op === 'answer' && m) { if (p.game === 'caption') m.caption = p.value; else m[p.game] = { ...m[p.game], [p.key]: p.value }; } else if (op === 'vote') { if (S.mine) S.mine.vote = p.uid; else if (m) m.vote = p.uid; } else if (op === 'groomAnswer' && S.mine) S.mine.quiz = { ...S.mine.quiz, [p.key]: p.value }; else if (op === 'surf') { const d = S.guest?.surf || S.surf; if (d && 'best' in d) d.best = Math.max(d.best, p.score); } } }
function park(op, p) { qSet([...qGet().filter(x => qKey(x) !== qKey({ op, p })), { op, p }]); overlay(); draw(); return true; }
function flush() { if (!qGet().length || as || isDemo()) return; chain = chain.then(async () => { let sent = 0; for (const x of qGet()) { if (!canQ(x.op)) return; try { const j = await call(x.op, x.p); qSent(x); accept(j); sent++; } catch (e) { if (!e.known || e.status >= 500) { net = false; draw(); return; } qSent(x); toast(e.message); act2(); } } if (sent) toast('החיבור חזר, והתשובות נשלחו'); }).catch(() => {}); }
addEventListener('online', () => poll());

let chain = Promise.resolve();
function act(op, p) {
  if (PV) return Promise.resolve(false);
  const k = canQ(op) ? qKey({ op, p }) : null, n = k && (turn[k] = (turn[k] || 0) + 1), old = () => k && turn[k] !== n; if (k) { if (!net && S) return Promise.resolve(park(op, p)); qDrop(k); }
  const run = chain.then(async () => { if (old()) return true; try { const j = await call(op, p); net = true; if (!isScreen()) accept(j); draw(); return true; } catch (e) { if (canQ(op) && (!e.known || e.status >= 500)) { net = false; clearTimeout(timer); timer = setTimeout(poll, 3000); if (old()) { draw(); return true; } return park(op, p); } toast(e.known ? e.message : 'אין חיבור כרגע. נסו שוב בעוד רגע'); return false; } });
  chain = run.catch(() => {}); return run;
}
const adm = (op, p) => act('admin.' + op, p);
let tt; function toast(m) { toastMsg = m; clearTimeout(tt); tt = setTimeout(() => { toastMsg = null; draw(); }, 4200); draw(); }
const ask = (title, text, yes, no = 'ביטול') => new Promise(r => { dialog = { title, text, yes, no, r }; draw(); });
const setAs = v => { as = v; lobby = true; S = { ...S, v: '0', guest: undefined }; draw(); return act2(); };
async function act2() { try { accept(await call('poll', {})); } catch { toast('אין חיבור כרגע'); } draw(); }
let from = null; // המסך שממנו "לסדר" או החיפוש הביאו לכאן
const setTab = (k, back) => { if (!back && !history.state) try { history.replaceState({ tab }, ''); } catch {} from = null; if (!back && k !== tab) try { history.pushState({ tab: k }, ''); } catch {} ls.set('gal-tab', k); tab = k; lobby = true; scrollTo(0, 0); if (k !== 'guest' && as) setAs(null); else draw(); };
addEventListener('popstate', e => { if (S?.role === 'admin' && !PV && !isScreen()) setTab(e.state?.tab || 'main', true); });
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
// המסך נשאר דלוק כל עוד on. המערכת משחררת את הבקשה כשעוברים לחלון אחר, לכן מבקשים שוב כשחוזרים
function useAwake(on) { useEffect(() => { if (!on || PV || !navigator.wakeLock) return; let l = null, off = false, busy = false; const get = async () => { if (off || busy || document.hidden || (l && !l.released)) return; busy = true; try { l = await navigator.wakeLock.request('screen'); if (off) l.release().catch(() => {}); } catch {} busy = false; };
  get(); const i = setInterval(get, 15000); document.addEventListener('visibilitychange', get); addEventListener('pointerdown', get); return () => { off = true; clearInterval(i); document.removeEventListener('visibilitychange', get); removeEventListener('pointerdown', get); l?.release?.().catch(() => {}); }; }, [on]); }
function useTick(ms = 1000) { const [, f] = useState(); useEffect(() => { const i = setInterval(() => f({}), ms); return () => clearInterval(i); }, []); }
function Field({ value, save, area, label, max = 240, type = 'text', ph, id }) {
  const [d, setD] = useState(value ?? ''), foc = useRef(false), t = useRef(), last = useRef(value ?? ''), dirty = useRef(false), cur = useRef(), sent = useRef(null), pushR = useRef(), [st, setSt] = useState('');
  useEffect(() => { if (!foc.current && !dirty.current) setD(value ?? ''); last.current = value ?? ''; }, [value]);
  useEffect(() => { const h = () => { if (document.hidden && dirty.current && cur.current != null) pushR.current(cur.current); }; document.addEventListener('visibilitychange', h); return () => document.removeEventListener('visibilitychange', h); }, []);
  const push = async v => { clearTimeout(t.current); if (v === (sent.current ?? last.current)) { if (sent.current === null) dirty.current = false; return; } sent.current = v; setSt('שומר…'); const ok = await save(v); if (sent.current === v) sent.current = null; if (ok && cur.current === v) dirty.current = false; setSt(ok ? 'נשמר' : 'לא נשמר'); setTimeout(() => setSt(''), 1800); };
  pushR.current = push; const p = { value: d, maxlength: max, placeholder: ph, type, onFocus: () => { foc.current = true; }, onBlur: e => { foc.current = false; if (dirty.current) push(e.target.value); else setD(last.current); },
    onInput: e => { const v = e.target.value; dirty.current = true; cur.current = v; setD(v); clearTimeout(t.current); t.current = setTimeout(() => push(v), type === 'time' ? 3000 : 900); } };
  return html`<label class="field"><span class="lab">${label}<i aria-live="polite">${st}</i></span>${area ? html`<textarea rows="2" ...${p}></textarea>` : html`<input ...${p} />`}</label>`;
}
const Switch = ({ on, set, label, sub }) => html`<button type="button" class="switch" role="switch" aria-checked=${on ? 'true' : 'false'} onClick=${() => set(!on)}><span>${label}${sub && html`<small>${sub}</small>`}</span><b></b></button>`;
const Duck = () => html`<svg class="duck" viewBox="0 0 200 130" aria-hidden="true"><path d="M52 78c-6-30 18-34 30-24 6-26 46-26 48 2 1 14-10 18-8 26 16 4 34-6 42-16 4 34-20 48-56 48-34 0-52-12-56-36z"/><path d="M130 50l20 5-19 8"/><circle cx="114" cy="48" r="3"/><path d="M8 108c14-12 28-12 42 0s28 12 42 0 28-12 42 0 28 12 42 0"/></svg>`;

// ---------- הלילה: ירח, קרן אור וארמון ----------
const HOURS6 = 21600000, climb = at => (at ? 1 - Math.sqrt(Math.min(HOURS6, Math.max(0, at - now())) / HOURS6) * .56 : .44); // תמיד גבוה מספיק כדי שיראו אותו
// כמה חלונות כבר ראיתי נדלקים. מי שנכנס מאז מקבל רגע משלו
const litSeen = {}, sawKey = () => (isDemo() ? 'demo' : 'real');
function Night({ at, open, hz = .5, k, cls = 'full' }) { const o = useRef({}), q0 = useRef(null), sk = sawKey(); litSeen[sk] = litSeen[sk] ?? (S.lit || 0); if (litSeen[sk] > (S.lit || 0)) litSeen[sk] = S.lit || 0; o.current = { at, open, hz, k, lit: S.lit || 0, seen: litSeen[sk], saw: n => { litSeen[sk] = n; } }; if (open && q0.current === null) q0.current = performance.now();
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
  return html`<main class=${'page surfp' + (st === 'run' ? ' run' : '')}><header class="phead"><button class="link back" onClick=${back}>חזרה</button><h1 ...${tx('surfTitle')}>${T.surfTitle}</h1></header>
    <div class="surf"><${Canvas} label="משחק גלישה. לחיצה כדי לקפוץ" paint=${c => surf(c, { off: PV, score: v => { setN(v); if (v === 0) { setSt('run'); setRec(false); } }, end: v => { setSt('end'); setN(v); snd.play('splash', on); if (v > best.current) { best.current = v; setRec(true); act('surf', { score: v }); } }, hop: () => { snd.unlock(); snd.play('hop', on); }, eat: () => snd.play('eat', on) })} /><b class="pts">${n}</b>
      ${st !== 'run' && html`<div class="over"><b>${st === 'end' ? (rec ? 'שיא חדש!' : 'נפלת למים!') : T.surfHint}</b><span>${st === 'end' ? 'לחיצה כדי לגלוש שוב' : 'לחיצה קופצת, עוד לחיצה באוויר קופצת שוב'}</span></div>`}</div>
    <p class="lead">השיא שלך: ${best.current}</p>${d.top.length > 0 && html`<h2 class="mid">אלופי הגלישה</h2><${Board} rows=${d.top} />`}</main>`; }

// תמונה מוכנה: לשמור או לשתף
const Save = ({ url, blob, alt, name }) => { const type = blob?.type || 'image/png', can = () => { try { return navigator.canShare?.({ files: [new File([''], name, { type })] }); } catch { return false; } }; return url ? html`<img class="cert" src=${url} alt=${alt} /><div class="form"><a class="btn gold big" href=${url} download=${name}>לשמור את התמונה</a>${can() && html`<button class="btn line" onClick=${async () => { try { await navigator.share({ files: [new File([blob], name, { type })] }); } catch {} }}>לשתף</button>`}</div>` : html`<p class="lead">מציירים…</p>`; };
function Framed({ id, back }) { const c = useRef(), blob = useRef(), [url, setUrl] = useState(null), [bad, setBad] = useState(false);
  useEffect(() => { let on = true, u; (async () => { try { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = imgUrl(id) + '?f'; await im.decode(); await framePhoto(c.current, im, { title: `${S.cfg.texts.heroKicker} ${S.cfg.texts.heroName}`, foot: fmt(Date.parse(S.cfg.event.date + 'T12:00:00Z'), { day: 'numeric', month: 'long', year: 'numeric' }) }); c.current.toBlob(b => { if (!on || !b) return; blob.current = b; setUrl(u = URL.createObjectURL(b)); }, 'image/jpeg', .9); } catch { if (on) setBad(true); } })(); return () => { on = false; if (u) URL.revokeObjectURL(u); }; }, []);
  return html`<${Page} back=${back} title="התמונה במסגרת"><canvas ref=${c} style="display:none"></canvas>${bad ? html`<p class="lead">לא הצלחתי לטעון את התמונה. חזרו ונסו שוב.</p>` : html`<${Save} url=${url} blob=${blob.current} alt="התמונה עם מסגרת זהב" name="gal-photo.jpg" />`}<//>`; }

// ---------- תעודה ----------
function Cert({ g, back }) { const T = S.cfg.texts, c = useRef(), [url, setUrl] = useState(null), C = g.cert, blob = useRef();
  useEffect(() => { let on = true, u; const items = []; if (C.quiz && C.quiz.score * 2 >= C.quiz.of) items.push([`${C.quiz.score}/${C.quiz.of}`, 'בחידון']); if (C.quiz?.score) { if (C.quiz.rank && C.quiz.rank <= 3) items.push([`מקום ${C.quiz.rank}`, 'בטבלה']); } if (C.surf?.score) items.push([String(C.surf.score), 'בגלישה']);
    poster(c.current, { name: g.me.name, title: `${T.heroKicker} ${T.heroName}`, line: T.certText, items, foot: dayText(S.cfg.event.date) }).then(() => c.current.toBlob(b => { if (!on) return; blob.current = b; setUrl(u = URL.createObjectURL(b)); }, 'image/png')); return () => { on = false; if (u) URL.revokeObjectURL(u); }; }, [JSON.stringify([C, g.me.name, S.cfg.theme])]);
    return html`<${Page} back=${back} title=${T.certTitle} tk="certTitle"><canvas ref=${c} style="display:none"></canvas><${Save} url=${url} blob=${blob.current} alt=${'התעודה של ' + g.me.name} name="gal.png" /><//>`; }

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
function Quiz({ qs, mine, onAnswer, back, title, hint, tk, hk, locked, doneText, foot, el = 'q' }) {
  const firstOpen = Math.max(0, qs.findIndex(q => !mine[q.id])), [i, setI] = useState(firstOpen), [fin, setFin] = useState(qs.length > 0 && qs.every(q => mine[q.id])), t = useRef(), at = useRef(); at.current = i;
  useEffect(() => () => clearTimeout(t.current), []);
  const q = qs[Math.min(i, qs.length - 1)], done = qs.filter(q => mine[q.id]).length, [sel, setSel] = useState({});
  if (locked) hint = 'המצגת התחילה, והתשובות כבר נעולות.';
  if (!q) return html`<${Page} back=${back} title=${title}><p class="lead">עוד אין כאן שאלות.</p><//>`;
  const pick = async o => { if (locked) return; setSel({ ...sel, [q.id]: o }); const ok = await onAnswer(q.id, o); setSel(s => { const n = { ...s }; delete n[q.id]; return n; });
    if (ok) { clearTimeout(t.current); t.current = setTimeout(() => { if (at.current !== i) return; if (i + 1 < qs.length) setI(i + 1); else setFin(true); }, 550); } };
  if (fin) return html`<${Page} back=${back} title=${title}><div class="donebox"><p class="huge sm">${done === 1 ? 'ענית על שאלה אחת' : `ענית על ${done}`} מתוך ${qs.length}</p><p class="lead">${doneText}</p>${!locked && html`<button class="btn line" onClick=${() => { setFin(false); setI(0); }}>לעבור על התשובות</button>`}${(done === qs.length && foot) || html`<button class="btn gold" onClick=${back}>סיימתי</button>`}</div><//>`;
  const cur = sel[q.id] || mine[q.id];
  return html`<${Page} cls="play" tk=${tk} hk=${hk} back=${back} title=${title} hint=${hint}>
    <div class="prog" role="img" aria-label=${`שאלה ${i + 1} מתוך ${qs.length}`}>${qs.map((x, j) => html`<button key=${x.id} class=${(mine[x.id] ? 'on ' : '') + (j === i ? 'cur' : '')} aria-label=${`שאלה ${j + 1}`} onClick=${() => setI(j)}><i></i></button>`)}</div>
    <div class="qbox" data-el=${el + ':' + q.id} key=${q.id}><h2>${q.q}</h2><div class="opts">${q.opts.map(o => html`<button key=${o.id} class=${'opt ' + (cur === o.id ? 'sel' : '')} aria-pressed=${cur === o.id ? 'true' : 'false'} disabled=${locked} onClick=${() => pick(o.id)}><span>${o.t}</span></button>`)}</div></div>
    <div class="nav2"><button class="link" disabled=${i === 0} onClick=${() => setI(i - 1)}>לשאלה הקודמת</button><button class="link" onClick=${() => i + 1 < qs.length ? setI(i + 1) : setFin(true)}>${i + 1 < qs.length ? 'לשאלה הבאה' : 'לסיום'}</button></div>
  <//>`;
}
let toLive = null; // מי שיצא מהמצגת חוזר אליה בלחיצה
const Page = ({ back, title, hint, children, cls = '', tk, hk, backText = 'חזרה' }) => html`<main class=${'page ' + cls}><header class="phead">${back && html`<button class="link back" onClick=${back}>${backText}</button>`}<h1 ...${tk ? tx(tk) : {}}>${title}</h1>${hint && html`<p ...${hk ? tx(hk) : {}}>${hint}</p>`}<${Rule} /></header>${children}${toLive && html`<button class="btn gold tolive" onClick=${() => toLive()}>חזרה למצגת</button>`}</main>`;
const Photo = ({ id }) => id ? html`<figure class="photo" data-el="img:caption"><img src=${imgUrl(id)} alt="התמונה לכיתוב" /></figure>` : html`<figure class="photo empty" data-el="img:caption"><${Duck} /><figcaption>התמונה המצחיקה בדרך</figcaption></figure>`;
const VoteList = ({ caps, mine, own }) => caps.length ? html`<div class="opts votes">${caps.map(c => html`<button key=${c.uid} class=${'opt ' + (mine === c.uid ? 'sel' : '')} aria-pressed=${mine === c.uid ? 'true' : 'false'} disabled=${c.uid === own} onClick=${() => act('vote', { uid: c.uid })}><span>${c.text}${c.uid === own && html`<small>הכיתוב שלך</small>`}</span></button>`)}</div>` : html`<p class="lead">עוד אין כיתובים.</p>`;


// מה עוד חסר לאורח, לפי סדר התפריט. מתחילים מהמשחק שאחרי הנוכחי
const NEED = { quiz: 'quizTitle', future: 'futureTitle', caption: 'captionTitle', greet: 'greetTitle' }, gName = k => S.cfg.texts[NEED[k]];
function missing(g, cur) { if (!g || g.closed) return []; const m = g.me, L = { quiz: g.quiz?.some(q => !m.quiz[q.id]), future: g.future?.some(p => !m.future[p.id]), caption: g.caption?.img && !m.caption, greet: g.greet && !m.greet }, o = S.cfg.ui.menu.map(b => b.id).filter(k => NEED[k]), i = o.indexOf(cur); return [...o.slice(i + 1), ...o.slice(0, i + 1)].filter(k => L[k] && k !== cur); }
function Done({ cur, next, back }) { const n = missing(S.guest, cur)[0]; return html`<div class="form donea">${n && html`<button class="btn gold big" onClick=${() => next(n)}>הבא: ${gName(n)}</button>`}<button class=${'btn ' + (n ? 'line' : 'gold')} onClick=${back}>${n ? 'לכל המשחקים' : 'סיימתי'}</button></div>`; }

// ---------- אורח ----------
function Guest() {
  const T = S.cfg.texts, g = S.guest, [name, setName] = useState(''), [game, setGame] = useState(() => { const p = pending; pending = null; return p; }), [hideLive, setHide] = useState(false), seen = useRef(false); if (g?.live && g.live.key !== 'end') seen.current = true; // מי שנכנס אחרי הסוף מגיע למשחקים
  const admin = S.role === 'admin', home = () => go('home');
  useEffect(() => { if (!g?.live) setHide(false); }, [!!g?.live]); useEffect(() => { if (pending) { const p = pending; pending = null; setGame(p); scrollTo(0, 0); } });
  if (!g) return html`<main class="page join"><div class="joinsea"><${Sea} word=${T.heroName} size=${.7} /></div><h1 ...${tx('nameTitle')}>${T.nameTitle}</h1><p ...${tx('nameHint')}>${T.nameHint}</p>
    <form onSubmit=${e => { e.preventDefault(); document.activeElement?.blur(); act('join', { name }); }}><input class="bigin" aria-label="השם שלי" value=${name} maxlength="24" onInput=${e => setName(e.target.value)} placeholder="השם שלי" autocomplete="given-name" /><button class="btn gold big" disabled=${name.trim().length < 2}>יאללה, נכנסים</button></form><button class="link" onClick=${home}>חזרה</button></main>`;
  const m = g.me, back = () => { setGame(null); scrollTo(0, 0); }, next = k => { setGame(k); scrollTo(0, 0); }, fin = cur => html`<${Done} cur=${cur} next=${next} back=${back} />`;
  toLive = g.live && g.live.key !== 'end' ? () => { seen.current = true; setHide(false); setGame(null); scrollTo(0, 0); } : null;
  if (shaking(6000)) return html`<${Shake} key=${S.shake.id} />`;
  if (g.live && !hideLive && seen.current) return html`<${LivePhone} live=${g.live} vote=${g.vote} mine=${m.vote} own=${g.uid} close=${() => setHide(true)} />`;
  if (game === 'results' && g.results) return html`<${Results} r=${g.results} back=${back} />`;
  if (game === 'quiz' && g.quiz) return html`<${Quiz} qs=${g.quiz} mine=${m.quiz} back=${back} title=${T.quizTitle} hint=${T.quizHint} tk="quizTitle" hk="quizHint" locked=${g.closed} doneText="התשובות שלך שמורות. במצגת נראה מה כולם ענו." foot=${fin('quiz')} onAnswer=${(key, value) => act('answer', { game: 'quiz', key, value })} />`;
  if (game === 'future' && g.future) return html`<${Page} back=${back} title=${T.futureTitle} hint=${T.futureHint} tk="futureTitle" hk="futureHint"><div class="form" data-el="prompts">${g.future.map(p => g.closed ? html`<div class="ro"><b>${p.t}</b><p>${m.future[p.id] || 'לא ענית'}</p></div>` : html`<${Field} key=${p.id} area label=${p.t} max=${160} value=${m.future[p.id]} ph="כאן כותבים את הנבואה" save=${v => act('answer', { game: 'future', key: p.id, value: v })} />`)}</div>${fin('future')}<//>`;
  if (game === 'caption' && g.caption) return html`<${Page} back=${back} title=${T.captionTitle} hint=${T.captionHint} tk="captionTitle" hk="captionHint"><${Photo} id=${g.caption.img} />
    ${g.caption.img && !g.closed && html`<div class="form"><${Field} area label="הכיתוב שלך" max=${120} value=${m.caption} ph="מה הוא חושב בתמונה הזאת?" save=${v => act('answer', { game: 'caption', value: v })} /></div>`}
    ${g.vote ? html`<h2 class="mid">מצביעים לכיתוב הכי מצחיק</h2><${VoteList} caps=${g.vote} mine=${m.vote} own=${g.uid} />` : g.caption.img && html`<p class="soft">ההצבעה תיפתח אחרי שהאתר ייפתח לגל.</p>`}${fin('caption')}<//>`;
  if (game === 'greet' && g.greet) return html`<${Greet} g=${g} back=${back} foot=${fin('greet')} />`;
  if (game === 'surf' && g.surf) return html`<${Surf} d=${g.surf} back=${back} />`;
  if (game === 'cert' && g.cert) return html`<${Cert} g=${g} back=${back} />`;
  if (game === 'photos' && g.photos) return html`<${Snaps} g=${g} back=${back} />`;
  const nq = g.quiz ? g.quiz.filter(q => m.quiz[q.id]).length : 0, nf = g.future ? g.future.filter(p => m.future[p.id]).length : 0;
  const R = { quiz: g.quiz && [`${nq} מתוך ${g.quiz.length}`, g.quiz.length ? nq / g.quiz.length : 0], future: g.future && [nf ? `${nf} מתוך ${g.future.length}` : 'עוד לא ניחשת', g.future.length ? nf / g.future.length : 0],
    caption: g.caption && [g.vote ? (m.vote ? 'הצבעת' : 'אפשר להצביע') : !g.caption.img ? 'התמונה בדרך' : m.caption ? 'כתבת כיתוב' : 'עוד לא כתבת', g.vote ? (m.vote ? 1 : 0) : m.caption ? 1 : 0],
    greet: g.greet && [kept?.uid === g.uid && !g.closed ? 'ההקלטה עוד לא נשלחה' : m.greet ? 'הברכה שלך מוכנה' : 'עוד לא הקלטת', m.greet ? 1 : 0], photos: g.photos && [g.photos.length ? (g.photos.length === 1 ? 'שלחת תמונה אחת' : `שלחת ${g.photos.length} תמונות`) : 'לשלוח תמונה לטלוויזיה', Math.min(1, g.photos.length / 3)], surf: g.surf && [g.surf.best ? `השיא שלך: ${g.surf.best}` : 'עוד לא גלשת', Math.min(1, g.surf.best / 300)] };
  const TT = { quiz: 'quizTitle', future: 'futureTitle', caption: 'captionTitle', greet: 'greetTitle', photos: 'photosTitle', surf: 'surfTitle' }, open = b => { const to = b.to; if (['link', 'msg', 'none'].includes(to)) return doTo(b); if (to === 'games') return; if (!R[to]) return toast('זה סגור כרגע'); setGame(to); scrollTo(0, 0); };
  const rows = S.cfg.ui.menu.filter(b => b.custom ? b.on : R[b.id]), row = b => html`<button key=${b.id} data-el=${'menu:' + b.id} class=${'game' + (!b.custom && !R[b.id][1] ? ' new' : '')} onClick=${() => open(b)}><i class="water" style=${`--f:${b.custom ? 0 : R[b.id][1]}`}><svg viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10c25-12 75-12 100 0s75 12 100 0 75-12 100 0 75 12 100 0v12H0z"/></svg></i><span><b ...${b.custom ? {} : tx(TT[b.id])}>${b.custom ? b.text : T[TT[b.id]]}</b>${!b.custom && html`<small>${R[b.id][0]}</small>`}</span></button>`;
  const main = rows.filter(b => ['quiz', 'future', 'caption'].includes(b.id)), rest = rows.filter(b => !main.includes(b));
  return html`<main class="page"><header class="phead"><p class="hi">שלום, ${m.name}</p><h1 ...${tx('gamesTitle')}>${T.gamesTitle}</h1>${T.gamesHint && !g.closed && html`<p ...${tx('gamesHint')}>${T.gamesHint}</p>`}<${Rule} /></header>
    ${g.live && html`<button class="btn gold big wide" onClick=${() => { seen.current = true; setHide(false); draw(); }}>${g.live.key === 'end' ? 'למסך הסיום' : 'לצפות במצגת עכשיו'}</button>`}
    ${g.results && html`<button class="btn gold big wide" onClick=${() => { setGame('results'); scrollTo(0, 0); }}>לתוצאות ולתשובות של כולם</button>`}${g.cert && html`<button class="btn line big wide" onClick=${() => { setGame('cert'); scrollTo(0, 0); }}><span ...${tx('certTitle')}>${T.certTitle}</span></button>`}
    <nav class="games">${main.map(row)}</nav>${rest.length > 0 && html`<h2 ...${txc('extraTitle', 'mid')}>${T.extraTitle}</h2><nav class="games">${rest.map(row)}</nav>`}
    ${!rows.length && html`<p class="lead">המשחקים סגורים כרגע. חזרו עוד מעט.</p>`}
    ${can('help') && (m.help ? html`<div class="helpme on"><p>המנהל יודע ומגיע לעזור</p><button class="link" onClick=${() => act('help', { on: false })}>כבר הסתדרתי</button></div>` : html`<button class="btn line helpme" onClick=${() => act('help', { on: true })}>צריך עזרה</button>`)}
    <button class="link" onClick=${home}>למסך הפתיחה</button></main>`;
}

// ---------- ברכה מוקלטת ----------
let kept = null; // הקלטה שעוד לא נשלחה, כדי שלא תאבד אם המסך התחלף באמצע
function Greet({ g, back, foot }) {
  const T = S.cfg.texts, had = kept?.uid === g.uid && !g.closed, [st, setSt] = useState(had ? 'ready' : 'idle'), [sec, setSec] = useState(0), [clip, setClip] = useState(() => had ? { blob: kept.blob, url: URL.createObjectURL(kept.blob) } : null), rec = useRef(null), alive = useRef(true), going = useRef(false), tm = useRef();
  useEffect(() => () => { alive.current = false; clearInterval(tm.current); try { rec.current?.stop(); } catch {} }, []);
  useEffect(() => () => clip && URL.revokeObjectURL(clip.url), [clip]);
  const take = async b => { setSt('work'); try { const w = await snd.toWav(b); kept = { uid: g.uid, blob: w }; if (!alive.current) return; setClip({ blob: w, url: URL.createObjectURL(w) }); setSt('ready'); } catch { toast('לא הצלחתי לקרוא את ההקלטה. נסו שוב'); setSt('idle'); } };
  const start = async () => { if (going.current) return; going.current = true; await snd.unlock(); let ms; try { ms = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { going.current = false; return toast('צריך לאשר לדפדפן להשתמש במיקרופון. אפשר גם להעלות הקלטה'); } if (!alive.current) return ms.getTracks().forEach(t => t.stop());
    const chunks = [], r = rec.current = new MediaRecorder(ms), t0 = Date.now(); r.ondataavailable = e => chunks.push(e.data); r.onstop = () => { going.current = false; clearInterval(tm.current); ms.getTracks().forEach(t => t.stop()); if (alive.current) take(new Blob(chunks, { type: r.mimeType })); };
    r.start(); setSec(0); setSt('rec'); tm.current = setInterval(() => { const s = (Date.now() - t0) / 1000; setSec(s); if (s >= 15 && r.state === 'recording') r.stop(); }, 100); };
  const send = async () => { setSt('send'); const ok = await act('greet', { data: await snd.b64(clip.blob) }); if (ok) { kept = null; setClip(null); setSt('idle'); snd.play('chime'); toast('הברכה נשמרה'); } else setSt('ready'); return ok; };
  const leave = async () => { if (st === 'send') return; if (st === 'ready' && !g.closed && await ask('לשלוח את הברכה לגל?', 'עוד לא שלחת אותה.', 'לשלוח', 'לא עכשיו')) { if (!await send()) return; } back(); };
  return html`<${Page} back=${leave} title=${T.greetTitle} hint=${T.greetHint} tk="greetTitle" hk="greetHint"><div class="rec">
    ${st === 'rec' ? html`<button class="mic on" style=${`--p:${sec / 15}`} onClick=${() => rec.current.stop()}><b>${Math.max(0, Math.ceil(15 - sec))}</b><span>לסיום ההקלטה</span></button>`
      : st === 'ready' || st === 'send' ? html`<audio controls src=${clip.url}></audio><button class="btn gold big" disabled=${st === 'send'} onClick=${send}>${st === 'send' ? 'שולח…' : 'לשלוח לגל'}</button><button class="link" disabled=${st === 'send'} onClick=${() => { kept = null; setClip(null); setSt('idle'); }}>להקליט מחדש</button>`
      : g.me.greet ? html`<p class="lead">הברכה שלך מוכנה ומחכה למצגת.</p><audio controls src=${audUrl(g.me.greet)}></audio>${!g.closed && html`<button class="btn line" onClick=${start}>להקליט אחרת</button><button class="link" onClick=${async () => { if (await ask('למחוק את הברכה?', '', 'למחוק')) act('greetDel'); }}>למחוק את הברכה</button>`}`
      : g.closed ? html`<p class="lead">המצגת התחילה, אז ההקלטות נסגרו.</p>` : html`<button class="mic" disabled=${st === 'work'} onClick=${start}><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="17" y="5" width="14" height="25" rx="7"/><path d="M10 23c0 18 28 18 28 0M24 37v7"/></svg><span>${st === 'work' ? 'רגע…' : 'להתחיל להקליט'}</span></button><label class="link up">להעלות הקלטה מהטלפון<input type="file" accept="audio/*" onChange=${async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { await snd.unlock(); take(f); } }} /></label>`}
  </div>${st === 'idle' && g.me.greet && foot}<//>`;
}
// ---------- תמונות מהערב ----------
async function toJpeg(f, max = 1400) { const url = URL.createObjectURL(f), im = new Image(); try { im.src = url; await im.decode(); const r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * r; c.height = im.height * r; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82).split(',')[1]; } finally { URL.revokeObjectURL(url); } }
function Snaps({ g, back }) {
  const T = S.cfg.texts, [fr, setFr] = useState(null), [b, setB] = useState(false), pick = async e => { const l = [...e.target.files].slice(0, 6); e.target.value = ''; if (!l.length) return; setB(true); let n = 0; for (const f of l) try { if (await act('photo', { data: await toJpeg(f) })) n++; else break; } catch { toast('לא הצלחתי לקרוא את התמונה'); } setB(false); if (n) toast(n === 1 ? 'התמונה נשלחה' : `${n} תמונות נשלחו`); };
  if (fr) return html`<${Framed} id=${fr} back=${() => setFr(null)} />`;
  return html`<${Page} back=${back} title=${T.photosTitle} hint=${T.photosHint} tk="photosTitle" hk="photosHint"><label class="btn gold big up">${b ? 'שולח…' : 'לצלם או לבחור תמונות'}<input type="file" accept="image/*" multiple disabled=${b} onChange=${pick} /></label>
    <div class="snaps">${g.photos.map(x => html`<figure key=${x.id}><img src=${imgUrl(x.id)} alt="תמונה ששלחת" loading="lazy" /><figcaption>${x.ok ? 'עלתה לטלוויזיה' : 'מחכה לאישור'}</figcaption>${S.cfg.vis.frame !== false && html`<button class="btn line" onClick=${() => { setFr(x.id); scrollTo(0, 0); }}>לשמור עם מסגרת</button>`}<button class="link" onClick=${async () => { if (await ask('למחוק את התמונה?', '', 'למחוק')) act('photoDel', { id: x.id }); }}>מחיקה</button></figure>`)}</div><//>`;
}

function Results({ r, back }) {
  const tabs = [r.board && ['board', 'טבלה'], r.quiz.length && ['quiz', 'חידון'], r.future.length && ['future', 'עתיד'], r.captions.length && ['cap', 'כיתובים']].filter(Boolean), [t0, setT] = useState(tabs[0]?.[0]), t = tabs.some(x => x[0] === t0) ? t0 : tabs[0]?.[0];
  return html`<${Page} back=${back} title="מה כולם ענו"><div class="tabs" role="tablist">${tabs.map(([k, n]) => html`<button role="tab" aria-selected=${t === k ? 'true' : 'false'} onClick=${() => setT(k)}>${n}</button>`)}</div>
    ${t === 'board' && html`<${Board} rows=${r.board} />`}
    ${t === 'quiz' && r.quiz.map(q => html`<section class="rq" key=${q.id}><h2>${q.q}</h2>${q.opts.map(o => html`<p class=${q.right === o.id ? 'right' : ''}><span>${o.t}</span><small>${(q.by?.[o.id] || []).join(', ')}</small></p>`)}${q.self && !q.right && html`<small>גל לא ענה על השאלה הזאת</small>`}</section>`)}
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
  toLive = S.live && S.live.key !== 'end' ? () => { setHide(false); setV(null); scrollTo(0, 0); } : null;
  if (shaking(6000)) return html`<${Shake} key=${S.shake.id} />`;
  if (S.live && !hide) return html`<${LivePhone} live=${S.live} groom vote=${S.vote?.caps} mine=${S.mine.vote} close=${() => setHide(true)} />`;
  const n = S.quiz.filter(q => S.mine.quiz[q.id]).length;
  if (v === 'quiz') return html`<${Quiz} qs=${S.quiz} mine=${S.mine.quiz} back=${() => setV(null)} title=${T.groomTitle} hint=${T.groomHint} tk="groomTitle" hk="groomHint" doneText="ענית על הכול. עכשיו נראה מי באמת מכיר אותך." onAnswer=${(key, value) => act('groomAnswer', { key, value })} />`;
  if (v === 'vote' && S.vote) return html`<${Page} back=${() => setV(null)} title=${T.captionTitle} hint="איזה כיתוב הכי הצחיק אותך?"><${Photo} id=${S.vote.img} /><${VoteList} caps=${S.vote.caps} mine=${S.mine.vote} /><//>`;
  if (v === 'results' && S.results) return html`<${Results} r=${S.results} back=${() => setV(null)} />`;
  if (v === 'surf' && S.surf) return html`<${Surf} d=${S.surf} back=${() => setV(null)} />`;
  const W = (k, t, s, f) => html`<button key=${k} class="game" onClick=${() => { setV(k); scrollTo(0, 0); }}><i class="water" style=${`--f:${f}`}><svg viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10c25-12 75-12 100 0s75 12 100 0 75-12 100 0 75 12 100 0v12H0z"/></svg></i><span><b>${t}</b><small>${s}</small></span></button>`;
  return html`<main class="page"><div class="joinsea"><${Sea} word=${T.heroName} size=${.7} /></div><header class="phead"><h1 ...${tx('groomTitle')}>${T.groomTitle}</h1>${S.quiz.length > 0 && html`<p ...${tx('groomHint')}>${T.groomHint}</p>`}<${Rule} /></header>
    ${S.live && html`<button class="btn gold big wide" onClick=${() => setHide(false)}>${S.live.key === 'end' ? 'למסך הסיום' : 'לצפות במצגת עכשיו'}</button>`}
    ${S.results && html`<button class="btn gold big wide" onClick=${() => setV('results')}>מה כולם ענו</button>`}
    <nav class="games">${S.quiz.length > 0 && W('quiz', T.quizTitle, `ענית על ${n} מתוך ${S.quiz.length}`, n / S.quiz.length)}${S.vote?.caps.length > 0 && W('vote', T.captionTitle, S.mine.vote ? 'הצבעת' : 'להצביע לכיתוב הכי מצחיק', S.mine.vote ? 1 : 0)}${S.surf && W('surf', T.surfTitle, S.surf.best ? `השיא שלך: ${S.surf.best}` : 'לגלוש ולאסוף שניצלים', Math.min(1, S.surf.best / 300))}</nav></main>`;
}

// ---------- מצגת ----------
function Hit({ ok }) { const [on, set] = useState(false); useEffect(() => { const t = setTimeout(() => set(true), 3600); return () => clearTimeout(t); }, []); return html`<p class=${'hit ' + (ok ? 'yes' : '')} role="status">${on ? (ok ? 'צדקת!' : 'הפעם לא ניחשת') : ' '}</p>`; }
let stepAt = 0; const tooFast = () => { if (Date.now() - stepAt < 800) return true; stepAt = Date.now(); return false; }; // לחיצה כפולה לא מדלגת על שקופית
function LivePhone({ live, vote, mine, own, groom, close }) {
  const canAns = groom && S.quiz?.some(q => q.id === live.id) && (live.k === 'q' || (live.k === 'a' && !live.right && !!live.opts)), cur = S.mine?.quiz?.[live.id];
  return html`<main class="livephone"><div class="stage"><${Slide} key=${live.key + (live.right || '')} s=${live} /></div>
    ${canAns && html`<div class="under"><h2>${cur ? 'ענית. אפשר עוד להתחרט' : 'מה התשובה שלך?'}</h2><div class="opts">${live.opts.map(o => html`<button class=${'opt ' + (cur === o.id ? 'sel' : '')} aria-pressed=${cur === o.id ? 'true' : 'false'} onClick=${() => act('groomAnswer', { key: live.id, value: o.id })}><span>${o.t}</span></button>`)}</div></div>`}
    ${!groom && live.k === 'a' && live.right && S.guest?.me.quiz[live.id] && html`<${Hit} key=${live.key} ok=${S.guest.me.quiz[live.id] === live.right} />`}
    ${live.k === 'caption' && vote && html`<div class="under"><h2>מצביעים עכשיו</h2><${VoteList} caps=${vote} mine=${mine} own=${own} /></div>`}
    <button class="link" onClick=${close}>לצאת מהמצגת</button></main>`;
}
// השאלה למעלה, וכל שנייה יוצאת תשובה של אורח אחר, לפי הסדר שבו ענו
function OneByOne({ l, still, tv }) { const [n, setN] = useState(still ? l.length : 0);
  useEffect(() => { if (still) return; let i = 0, t = setTimeout(function next() { if (i >= l.length) return; if (tv) snd.play('pop', S.cfg.vis.sound, i); setN(++i); t = setTimeout(next, 1000); }, tv ? 1500 : 2300); return () => clearTimeout(t); }, []);
  return l.length ? html`<ul class=${'one1' + (l.length > 5 ? ' two' : '')}>${l.map((x, i) => html`<li key=${i} class=${i < n ? 'on' : ''} aria-hidden=${i < n ? null : 'true'}><b>${x.name}</b><span>${x.a}</span></li>`)}</ul>` : html`<p class="foot">עוד אף אחד לא ענה על השאלה הזאת</p>`; }
function Slide({ s, still, tv }) {
  const drum = tv && ((s.k === 'a' && s.right) || s.k === 'd') && S.cfg.vis.sound && snd.ready(), hold = !tv && !still && s.k === 'a' && !!s.right, [boom, setBoom] = useState(!drum && !hold), won = boom ? s.right : null, all = boom && !!s.by;
  useEffect(() => { if (hold) { const t = setTimeout(() => setBoom(true), 3200); return () => clearTimeout(t); } if (!tv) return; const on = S.cfg.vis.sound; if (drum) { snd.play('drum', on); const t = setTimeout(() => setBoom(true), 1500); return () => clearTimeout(t); } if (s.k === 'title') snd.play('wave', on); if (['board', 'surf', 'winner', 'end'].includes(s.k)) snd.play('fanfare', on); if (['future', 'greet'].includes(s.k)) snd.play('chime', on); }, []);
  const T0 = useRef(); // טקסט ארוך מוקטן עד שהוא נכנס לשקופית
  useEffect(() => { const el = T0.current; if (!el || ['title', 'end', 'g'].includes(s.k)) return; const fitIt = () => { const box = el.getBoundingClientRect(), kids = [...el.children].filter(c => !c.classList.contains('fx')); if (!kids.length || !box.height) return;
      for (let k = 1; k >= .35; k -= .06) { el.style.fontSize = `calc(var(--u,1rem)*${k})`; const need = kids.reduce((h, c) => h + c.offsetHeight, 0) + parseFloat(getComputedStyle(el).rowGap) * (kids.length - 1); if (need <= box.height * .9 && el.scrollWidth <= el.clientWidth + 1) break; } };
    fitIt(); document.fonts.ready.then(fitIt); el.querySelectorAll('img').forEach(i => i.addEventListener('load', fitIt)); addEventListener('resize', fitIt); return () => removeEventListener('resize', fitIt); }, [JSON.stringify(s), boom]);
  const T = S.cfg.texts, fx = !still && (['title', 'board', 'surf', 'winner', 'end'].includes(s.k) || (s.k === 'a' && s.right));
  let b;
  if (s.k === 'title' || s.k === 'end') b = html`${!still && html`<${Sea} word=${T.heroName} size=${.44} cy=${.32} cls="full" />`}<div class="low"><h1 ...${tx(s.k === 'title' ? 'showTitle' : 'showEnd')}>${s.k === 'title' ? T.showTitle : T.showEnd}</h1><p ...${tx(s.k === 'title' ? 'showSub' : 'showEndSub')}>${s.k === 'title' ? T.showSub : T.showEndSub}</p></div>`;
  else if (s.list) b = html`<p class="tag">${T.quizTitle}, ${s.n} מתוך ${s.of}</p><h1 class="ques">${s.q}</h1><${OneByOne} l=${s.list} still=${still} tv=${tv} />`;
  else if (s.k === 'q' || s.k === 'a') b = html`<p class="tag">${T.quizTitle}, ${s.n} מתוך ${s.of}</p><h1 class="ques">${s.q}</h1><div class="sopts">${s.opts.map((o, i) => html`<div key=${o.id} style=${`--i:${i}`} class=${won ? (won === o.id ? 'right' : 'wrong') : ''}><b>${o.t}</b>${!tv && !still && S.guest?.me.quiz[s.id] === o.id && html`<i class="mineg">הניחוש שלך</i>`}${all && html`<small>${(s.by?.[o.id] || []).join(', ')}</small>`}</div>`)}</div><p class="foot">${!s.self ? '' : s.k === 'a' ? (s.right ? '' : 'מחכים לתשובה של גל…') : s.answered ? 'גל כבר ענה' : 'גל, מה אתה אומר?'}</p>`;
  else if (s.k === 'board') b = html`<h1>מי באמת מכיר את גל</h1><${Board} rows=${s.rows.slice(0, 8)} of=${s.of} />`;
  else if (s.k === 'surf') b = html`<h1>${T.surfTitle}</h1><${Board} rows=${s.rows} />`;
  else if (s.k === 'future') b = html`<div class="only"><h1>${T.futureTitle}</h1><${Rule} /><p>${T.futureHint}</p></div>`;
  else if (s.k === 'greet') b = html`<div class="only"><h1>${T.greetShow}</h1><${Rule} /><p>${T.greetShowSub}</p></div>`;
  else if (s.k === 'g') b = html`${!still && html`<${Sea} word=${s.name} size=${.5} cy=${.42} cls="full" />`}<div class="low voice"><h1>${still ? s.name : html`<span class="vh">${s.name}</span>`}</h1><p>${T.greetTitle} מ${s.name}</p>${!still && html`<${Voice} id=${s.aud} auto=${tv} />`}</div>`;
  else if (s.k === 'f') b = html`<p class="tag">${T.futureTitle}</p><div class="proph">${s.items.map((x, i) => html`<div style=${`--i:${i}`}><small>${x.q}</small><b>${x.a}</b></div>`)}</div><p class="by">${s.name}</p>`;
  else if (s.k === 'caption') b = html`<h1>${T.captionTitle}</h1><div class="capgrid"><${Photo} id=${s.img} /><ul>${s.caps.slice(0, 16).map((c, i) => html`<li style=${`--i:${i}`}>${c.text}</li>`)}</ul></div><p class="foot">${s.voting ? `מצביעים בטלפון. ${s.votes === 1 ? 'קול אחד' : s.votes + ' קולות'} עד עכשיו` : 'ההצבעה נסגרה'}</p>`;
  else if (s.k === 'winner') b = html`<div class="capgrid win"><${Photo} id=${s.img} /><div>${s.wins.length ? s.wins.map(w => html`<h1>${w.text}</h1><p class="by">${w.name}, ${w.votes === 1 ? 'קול אחד' : w.votes + ' קולות'}</p>`) : html`<h1>עוד אין הצבעות</h1>`}${s.rest.length > 0 && html`<ul>${s.rest.slice(0, 3).map((r, i) => html`<li style=${`--i:${i + 2}`}>${r.text} <small>${r.name}${r.votes ? ', ' + r.votes : ''}</small></li>`)}</ul>`}</div></div>`;
  return html`<div ref=${T0} class=${'slide k-' + s.k + (still ? ' still' : '') + (boom ? '' : ' drum')}>${b}${fx && boom && html`<${Canvas} cls="fx" paint=${c => confetti(c, s.k === 'a' ? 70 : 190, s.k === 'winner' || s.k === 'end' ? 'burst' : 'top')} />`}</div>`;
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
  useEffect(() => { const k = async e => { snd.unlock().then(setOn); if (!S?.live) return; const a = ['ArrowLeft', ' ', 'PageDown', 'Enter'].includes(e.key) ? 'next' : ['ArrowRight', 'PageUp'].includes(e.key) ? 'prev' : null; if (a) { e.preventDefault(); if (tooFast()) return; if (await adm('show', { act: a, from: S.live.key })) poll(); } }; addEventListener('keydown', k); return () => { removeEventListener('keydown', k); wasOpen = null; }; }, []);
  useEffect(() => { if (wasOpen === false && S.open && V.moon) setMoon('go'); wasOpen = S.open; }, [S.open]);
  useEffect(() => { if (moon && S.live && S.live.key !== 'title') setMoon(null); }); // המצגת כבר התקדמה, הירח לא חוזר אחריה
  useEffect(() => { if (moon !== 'hello') return; const t = setTimeout(() => setMoon(null), 7000); return () => clearTimeout(t); }, [moon]);
  useEffect(() => { if (S.storm < .5) ls.set(pk, null); else if (S.storm >= .9 && !ls.get(pk) && !S.live && !moon && !shaking(13000)) { ls.set(pk, '1'); setPeak(true); snd.play('wave', V.sound); const a = setTimeout(() => snd.play('fanfare', V.sound), 2100), t = setTimeout(() => setPeak(false), 9000); return () => { clearTimeout(a); clearTimeout(t); }; } }, [S.storm >= .9, S.storm < .5]);
  const full = () => { snd.unlock().then(ok => { setOn(ok); snd.play('wave', V.sound); }); document.documentElement.requestFullscreen?.().catch(() => {}); }, soon = V.moon && S.openAt && S.openAt - now() < 120000, QR = html`<img class="cornerqr" src="qr.png?v=5" alt="קוד QR לאתר" />`;
  const body = shaking(13000) ? html`<${ShakeTV} key=${S.shake.id} />`
    : moon === 'go' && !(S.live && S.live.key !== 'title') ? html`<${Moon} hz=${.7} done=${() => setMoon('hello')} />` : moon && !S.live ? html`<${Sea} word=${T.heroName} size=${.5} cy=${.38} cls="full" /><div class="shk tv end"><h1>${T.unlockTitle}</h1></div><${Canvas} cls="fx" paint=${c => confetti(c, 260, 'top')} />`
    : S.live ? html`<${Slide} key=${S.live.key + (S.live.right || '')} s=${S.live} tv />`
    : soon ? html`<${Night} at=${S.openAt} hz=${.74} /><p class="mooncount" aria-label="שניות לפתיחה">${Math.max(0, Math.ceil((S.openAt - now()) / 1000))}</p>`
    : S.wall?.length ? html`<${Sea} word="" cls="full" storm=${S.storm} /><${Wall} l=${S.wall} />${QR}`
    : html`<${Sea} word=${T.heroName} size=${.42} cy=${.31} cls="full" storm=${S.storm} /><div class="wait"><div><h1 class="vh">${T.heroKicker} ${T.heroName}</h1><p>סורקים, נכנסים כאורח ומשחקים</p>${at > now() && V.countdown && html`<${Tide} to=${at} />`}</div>${S.surf?.length > 0 && html`<div class="champs"><h2>אלופי הגלישה</h2><${Board} rows=${S.surf} /></div>`}<img src="qr.png?v=5" alt="קוד QR לאתר" /></div>`;
  return html`<main class="screen" onDblClick=${full}>${!on && html`<button class=${'startscreen' + (S.live ? ' mini' : '')} onClick=${full}><b class="btn gold big">להפעיל מסך מלא וצלילים</b></button>`}${body}${V.arrivals && !S.live && !shaking(13000) && !moon && !soon && html`<${Arrivals} l=${S.joined || []} />`}${peak && !moon && html`<${Canvas} cls="fx" paint=${c => breakWave(c, () => {}, () => {})} />`}${isDemo() && html`<span class="demotag">חזרה</span>`}
    ${on && !document.fullscreenElement && html`<button class="link fs" onClick=${full}>מסך מלא</button>`}</main>`;
}

// ---------- לוח ניהול ----------
// כל מסך: שם, לאן חוזרים, ציור
const PG = { main: ['בית', null, 'home'], plan: ['סדר הערב', 'main', 'list'], check: ['מה חסר למסיבה', 'main', 'check'], open: ['לפתוח לגל', 'main', 'moon'], show: ['מצגת וטלוויזיה', 'main', 'tv'], msg: ['הודעה לכולם', 'main', 'msg'], media: ['תמונות וברכות', 'main', 'photo'], answers: ['אורחים ותשובות', 'main', 'people'], guest: ['לשחק בתור מישהו', 'main', 'play'], change: ['לשנות את האתר', 'main', 'pen'], more: ['עוד דברים', 'main', 'more'],
  edit: ['לשנות מסך בלחיצה', 'change', 'tap'], games: ['משחקים ושאלות', 'change', 'quiz'], event: ['תאריך, שעה ומקום', 'change', 'cal'], colors: ['צבעים ותמונה', 'change', 'drop'], onoff: ['להדליק ולכבות', 'change', 'sw'], texts: ['כל הטקסטים', 'change', 'text'],
  demo: ['חזרה לפני המסיבה', 'more', 'demo'], qr: ['ברקוד וקישור', 'more', 'qr'], codes: ['קודי שחזור', 'more', 'key'], guide: ['מדריך', 'more', 'book'] };
// היכולות של המנהל ירדו ב-1.1.2027. כדי להחזיר אחת: מוסיפים לכאן את השם שלה מ-PG (למשל 'show'), או 'help' לכפתור העזרה
const ON = [], full = () => S.cfg.panel === 'full', can = k => full() || k === 'main' || ON.includes(k) || ON.some(x => PG[x]?.[1] === k);
const restore = async () => { if (await ask('להחזיר את הלוח הקודם?', 'כל היכולות יחזרו, אצל שני המנהלים.', 'להחזיר')) { setTab('main'); adm('set', { what: 'panel', value: 'full' }); } };
const BAR = { main: 'בית', show: 'מצגת', msg: 'הודעה', media: 'תמונות', answers: 'אורחים' };
const ICO = { undo: 'M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9', check: 'M5 3.500h14v17H5zM8.500 12l2.500 2.500 4.500-5', list: 'M4 6l1.500 1.500L8 5M4 12.500 5.500 14 8 11.500M4 19l1.500 1.500L8 18M12 6.500h8M12 13h8M12 19.500h8', bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15zM10.500 21.500h3', wave: 'M3 9c3-4 6-4 9 0s6 4 9 0M3 16c3-4 6-4 9 0s6 4 9 0', mic: 'M12 15a3.500 3.500 0 0 0 3.500-3.500v-5a3.500 3.500 0 0 0-7 0v5A3.500 3.500 0 0 0 12 15zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3.500M8.500 21.500h7', home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', moon: 'M19 14.5A8 8 0 0 1 9.5 5 8 8 0 1 0 19 14.5z', tv: 'M3 5h18v12H3zM8 21h8', msg: 'M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5', photo: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-8 13-8 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.300.8 3.500 2.600 3.500 5.500', play: 'M7 4.500 19 12 7 19.500z', pen: 'M4 20l1-5L16 4l4 4L9 19zM13.500 6.500l4 4', more: 'M4.5 11.500v1M12 11.500v1M19.500 11.500v1M4 12h1M11.500 12h1M19 12h1',
  tap: 'M9 12V5a2 2 0 0 1 4 0v6l5 1.500c1.500.5 2 1.500 1.700 3L18.500 21H11l-5-6c-.8-1.500 1-2.800 2-1.800z', quiz: 'M9 9a3 3 0 1 1 4.500 2.600C12.300 12.300 12 13 12 14M12 17.500h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', drop: 'M12 3c4 5 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2-6 6-11z', sw: 'M8 7h8a5 5 0 0 1 0 10H8A5 5 0 0 1 8 7zM8 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', text: 'M5 6V4h14v2M12 4v16M9 20h6', demo: 'M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 20h2', key: 'M8 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h9v4M17 12v3', book: 'M12 6c-2-2-5-2-8-1.500V18c3-.5 6-.5 8 1.500 2-2 5-2 8-1.500V4.500C17 4 14 4 12 6zM12 6v13.500', find: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 21 21' };
const Ico = ({ k }) => html`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d=${ICO[k]} /></svg>`;
const kids = p => Object.keys(PG).filter(k => PG[k][1] === p && can(k));
const playAs = v => { setTab('guest'); setAs(v); };
// לקחת למקום המדויק ולסמן אותו
function goTo(k, at) { const was = tab; setTab(k); if (was !== k && PG[was]) { from = was; draw(); } setTimeout(() => { if (!at) return; const l0 = document.querySelector(`.amain [data-at="${at}"]`), l = [...document.querySelectorAll('.amain h2,.amain summary,.amain .switch,.amain .lab,.amain .btn')], e = l0 || l.find(e => e.textContent.trim() === at) || l.find(e => e.textContent.trim().startsWith(at)); if (!e) return; for (let d = e.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; const b = e.closest('.switch,.field,.sec') || e; b.scrollIntoView({ block: 'center' }); b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 2600); }, 160); }
function info(k, a) { const n = Object.keys(a.guests).length, w = a.photos.filter(x => !x.ok).length, E = S.cfg.event, u = k === 'answers' ? Object.values(a.todo).filter(l => l.length).length : 0, bad = k === 'check' ? checks(a).filter(x => !x.ok).length : 0;
  return { open: a.open ? 'פתוח עכשיו' : a.openAt ? `${fmt(a.openAt, { weekday: 'long' })}, ${fmt(a.openAt, { hour: '2-digit', minute: '2-digit' })}` : 'עוד לא נקבעה שעה', show: a.show.on ? 'משודרת עכשיו' : null, answers: (n === 1 ? 'אורח אחד' : `${n} אורחים`) + (u ? (u === 1 ? ', אחד לא סיים' : `, ${u} לא סיימו`) : ''), check: bad ? (bad === 1 ? 'נשאר דבר אחד' : `נשארו ${bad} דברים`) : 'הכול מוכן', media: w ? (w === 1 ? 'תמונה מחכה לאישור' : `${w} מחכות לאישור`) : null, msg: msgOn(a.msg) ? 'יש הודעה על המסך' : null, event: `${fmt(Date.parse(E.date + 'T12:00:00Z'), { day: 'numeric', month: 'long' })}, ${E.time}`, demo: isDemo() ? 'פועלת עכשיו' : null, plan: planNext(a) ? `${a.plan.auto ? 'רץ לבד. ' : ''}הבא: ${stepName(planNext(a))}${a.plan.fast ? '' : ', ' + planNext(a).time}` : null }[k]; }
const Cards = ({ of, a }) => html`<nav class="cards">${kids(of).map(k => html`<button key=${k} class=${k === 'plan' ? 'wide1' : ''} onClick=${() => setTab(k)}><${Ico} k=${PG[k][2]} /><span><b>${PG[k][0]}</b>${info(k, a) && html`<small>${info(k, a)}</small>`}</span></button>`)}</nav>`;
function Admin() {
  const a = S.admin, t = PG[tab] && can(tab) ? tab : 'main', up = PG[t][1], top = up && up !== 'main' ? up : t, wait = a.photos.filter(x => !x.ok).length;
  const V = { main: AHome, plan: APlan, check: ACheck, open: AOpen, show: AShow, msg: AMsg, media: AMedia, answers: AAnswers, guest: AGuest, edit: AEdit, games: AGames, event: AEvent, colors: AColors, onoff: AOnoff, texts: ATexts, demo: ADemo, qr: AQr, codes: ACodes, guide: AGuide }[t];
  return html`<div class=${'admin t-' + t + (kids('main').length ? '' : ' bare')}><aside><p class="logo">${S.cfg.texts.heroName}</p><nav>${['main', ...kids('main')].map(k => html`<button key=${k} class=${BAR[k] ? '' : 'wide'} aria-current=${top === k ? 'page' : null} onClick=${() => setTab(k)}><${Ico} k=${PG[k][2]} /><span class="ln">${PG[k][0]}</span>${BAR[k] && html`<span class="sn">${BAR[k]}</span>`}${k === 'media' && wait > 0 && html`<i class="dot" aria-label=${`${wait} מחכות לאישור`}>${wait}</i>`}</button>`)}</nav><p class=${'state ' + (a.open ? 'op' : '')}>${a.open ? 'פתוח לגל' : 'נעול לגל'}</p></aside>
    <div class="amain" key=${t}>${up && html`<header class="ph"><button class="btn line up1" onClick=${() => setTab(from || up)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>${PG[from || up][0]}</button><h1>${PG[t][0]}</h1><${Undo} a=${a} />${full() && html`<${Mic} />`}</header>`}${can('help') && html`<${HelpBar} a=${a} />`}${V ? html`<${V} a=${a} />` : html`<${Cards} of=${t} a=${a} />`}</div></div>`;
}
// בית: הצעד הבא, חיפוש וכפתורים
function AHome({ a }) { useTick(5000); const [q, setQ0] = useState(homeQ), setQ = v => { homeQ = ''; setQ0(v); }, done = a.show.started && !a.show.on, C = S.cfg.texts;
  useEffect(() => { if (homeQ) { setQ0(homeQ); homeQ = ''; } });
  if (!full()) return html`<div class="ahome"><h1>שלום, מנהל</h1><${Cards} of="main" a=${a} /><button class="link" onClick=${restore}>להחזיר את הלוח הקודם</button></div>`;
  const N = a.show.on ? ['המצגת משודרת', 'מעבירים שקופיות מכאן, כמו שלט.', 'לשלט של המצגת', 'show'] : a.plan.auto && planNext(a) ? ['הערב רץ לבד', `הבא: ${stepName(planNext(a))}${a.plan.fast ? '' : ', ' + planNext(a).time}`, 'לסדר הערב', 'plan'] : done ? ['המצגת נעצרה', a.results ? 'כולם יכולים לראות את התוצאות.' : 'אפשר להמשיך מאותו מקום.', 'למצגת', 'show'] : a.open ? ['האתר פתוח לגל', 'הצעד הבא: להתחיל את המצגת.', 'למצגת', 'show'] : a.openAt ? ['האתר ייפתח לבד', `${fmt(a.openAt, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmt(a.openAt, { hour: '2-digit', minute: '2-digit' })}`, 'לשנות או לפתוח עכשיו', 'open'] : ['האתר נעול לגל', 'הצעד הבא: לקבוע מתי הוא נפתח לו.', 'לקבוע מתי נפתח', 'open'];
  return html`<div class="ahome"><div class="hrow"><h1>שלום, מנהל</h1><${Undo} a=${a} /></div><section class=${'gate ' + (a.open ? 'op' : '')}><div><h2>${N[0]}</h2><p>${N[1]}</p></div><button class="btn gold big" onClick=${() => setTab(N[3])}>${N[2]}</button></section>
    ${a.results && !a.show.started && html`<section class="warn"><p>התוצאות גלויות. ברגע שהאתר ייפתח לגל, כולם יראו את התשובות עוד לפני המצגת.</p><button class="btn gold" onClick=${() => adm('results', { value: false })}>להסתיר עד המצגת</button></section>`}
    <label class="find"><${Ico} k="find" /><input type="search" aria-label="חיפוש בלוח" placeholder="מה מחפשים?" value=${q} onInput=${e => setQ(e.target.value)} /><${Mic} /></label>
    ${q.trim() ? html`<${Found} q=${q} />` : html`<${Cards} of="main" a=${a} />`}</div>`; }
let INDEX = null;
const index = () => INDEX ||= [...Object.keys(PG).filter(k => k !== 'main').map(k => ({ n: PG[k][0], d: '', k })), ...GUIDE.flatMap(([, l]) => l.filter(x => x[2]).map(([n, d, k, w, at]) => ({ n, d, k, w, at: at === undefined ? n : at }))), ...TX.flatMap(([t, l]) => l.map(([, n]) => ({ n, d: 'טקסט: ' + t, k: 'texts', at: n })))];
const plain = s => s.replace(/["'״׳.,?!]/g, '').replace(/ך/g, 'כ').replace(/ם/g, 'מ').replace(/ן/g, 'נ').replace(/ף/g, 'פ').replace(/ץ/g, 'צ').trim();
function search(q) { const ws = plain(q).split(/\s+/).filter(w => w && !['את', 'של', 'איך', 'איפה', 'אני', 'רוצה', 'עושימ'].includes(w)); if (!ws.length) return [];
  const hit = (s, w) => s.includes(w) || (w.length > 3 && /^[הלבומש]/.test(w) && s.includes(w.slice(1))), out = []; for (const x of index()) { const n = plain(x.n), k = plain(x.w || ''), d = plain(x.d); let c = 0, p = 0; for (const w of ws) { const v = hit(n, w) ? 5 : hit(k, w) ? 3 : hit(d, w) ? 1 : 0; if (v) c++; p += v; } if (c) out.push([c, p, x]); }
  const top = Math.max(0, ...out.map(x => x[0])); return out.filter(x => x[0] === top).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[2]); }
const Found = ({ q }) => { const l = search(q); return l.length ? html`<ul class="found">${l.map(x => x.k === 'main' ? html`<li class="tip"><b>${x.n}</b><span>${x.d}</span></li>` : html`<li><button onClick=${() => goTo(x.k, x.at)}><b>${x.n}</b>${x.d && html`<span>${x.d}</span>`}<small>${PG[PG[x.k][1] || 'main'][0]}${PG[x.k][0] !== x.n ? `, ${PG[x.k][0]}` : ''}</small></button></li>`)}</ul>` : html`<p class="lead">לא מצאתי. נסו מילה אחרת, כמו "ירח" או "תמונה".</p>`; };

// ---------- סדר הערב ----------
const STEP = { msg: 'הודעה', note: 'תזכורת למנהל', open: 'לפתוח לגל', show: 'להתחיל מצגת', shake: 'גל של כולם' }, SICO = { msg: 'msg', note: 'bell', open: 'moon', show: 'tv', shake: 'wave' };
const stepName = x => (x.k === 'msg' || x.k === 'note' ? x.text : STEP[x.k]), planNext = a => a.plan.steps.find(x => !x.done);
const plan = p => adm('plan', p);
async function runStep(x) { const T = { msg: ['לשלוח את ההודעה עכשיו?', x.text], note: ['להציג את התזכורת עכשיו?', x.text], open: ['לפתוח לגל עכשיו?', 'האתר ייפתח אצלו מיד, עם הגל הגדול.'], show: ['להתחיל את המצגת עכשיו?', 'מרגע ההתחלה אי אפשר לשנות תשובות.'], shake: ['להתחיל גל של כולם?', 'כולם יתבקשו להרים את הטלפונים.'] }[x.k];
  if (x.k === 'show' && !S.admin.open) { toast('קודם פותחים את האתר לגל'); return; } if (await ask(...T, 'לעשות עכשיו')) plan({ act: 'run', id: x.id }); }
function Step({ x, i, a, next }) { const L = a.plan.steps, up = i > 0 && !L[i - 1].done && !x.done, dn = i < L.length - 1 && !x.done;
  return html`<details class=${'step' + (x.done ? ' done' : '') + (next ? ' next' : '')}><summary><time>${x.time}</time><${Ico} k=${SICO[x.k]} /><b>${stepName(x)}</b>${x.done && html`<small>${x.skip ? 'דילגנו' : 'נעשה'}</small>`}</summary><div class="stepb">
    <div class="row"><${Field} label="שעה" type="time" value=${x.time} save=${v => plan({ act: 'time', id: x.id, value: v })} /></div>${(x.k === 'msg' || x.k === 'note') && html`<${Field} label="מה כתוב" max=${140} value=${x.text} save=${v => plan({ act: 'text', id: x.id, value: v })} />`}
    ${x.k === 'msg' && html`<${Switch} on=${x.tv} set=${v => plan({ act: 'flag', id: x.id, key: 'tv', value: v })} label="להראות גם בטלוויזיה" /><${Switch} on=${x.groom} set=${v => plan({ act: 'flag', id: x.id, key: 'groom', value: v })} label="להראות גם לגל" />`}
    <div class="mini-acts">${!x.done && html`<button class="link" onClick=${() => runStep(x)}>לעשות עכשיו</button><button class="link" disabled=${!up} onClick=${() => plan({ act: 'up', id: x.id })}>להקדים</button><button class="link" disabled=${!dn} onClick=${() => plan({ act: 'down', id: x.id })}>לאחר</button><button class="link" onClick=${() => plan({ act: 'skip', id: x.id })}>לדלג</button>`}${x.done && html`<button class="link" onClick=${() => plan({ act: 'back', id: x.id })}>להחזיר לרשימה</button>`}<button class="link" onClick=${async () => { if (await ask('למחוק את השלב?', stepName(x), 'למחוק')) plan({ act: 'del', id: x.id }); }}>מחיקה</button></div></div></details>`; }
const left = ms => { const m = Math.ceil(ms / 6e4); return ms <= 1000 ? 'בעוד שנייה' : ms < 6e4 ? `בעוד ${Math.ceil(ms / 1000)} שניות` : m < 60 ? (m === 1 ? 'בעוד דקה' : `בעוד ${m} דקות`) : m < 1440 ? `בעוד ${Math.floor(m / 60) === 1 ? 'שעה' : Math.floor(m / 60) === 2 ? 'שעתיים' : Math.floor(m / 60) + ' שעות'}` : null; };
function APlan({ a }) { useTick(); const P = a.plan, n = planNext(a), [f, setF] = useState(P.from), [t, setT] = useState(P.to), used = P.steps.some(x => x.done), when = n && P.auto && n.w > now() ? left(n.w - now()) : null;
  const auto = async v => { if (!v) return plan({ act: 'auto', value: false }); const o = P.steps.find(x => x.k === 'open' && !x.done && x.w > now()); if (await ask('שהערב ירוץ לבד?', `כל שלב יקרה בשעה שלו, ב${fmt(Date.parse(S.cfg.event.date + 'T12:00:00Z'), { weekday: 'long', day: 'numeric', month: 'long' })}.${o ? ` האתר ייפתח לגל ב-${o.time}, ועד אז הוא יראה ספירה לאחור.` : ''}`, 'שירוץ לבד')) plan({ act: 'auto', value: true }); };
  const spread = async () => { if (await ask('לסדר את השעות מחדש?', `השלבים שנשארו יתחלקו בין ${f} ל-${t}.`, 'לסדר') && await plan({ act: 'spread', from: f, to: t })) toast('השעות סודרו'); };
  return html`<section class=${'gate' + (P.auto ? ' op' : '')}><div><h2>${n ? stepName(n) : P.steps.length ? 'כל השלבים נעשו' : 'אין עדיין שלבים'}</h2>${n && html`<p>${STEP[n.k]}, ${P.fast ? '' : n.time}${when ? `${P.fast ? '' : ', '}${when}` : ''}</p>`}</div>${n ? html`<button class="btn gold big" onClick=${() => runStep(n)}>לעשות עכשיו</button>` : used && html`<button class="btn line" onClick=${() => plan({ act: 'reset' })}>להתחיל מחדש</button>`}</section>
    ${isDemo() ? html`<button class="btn gold fastb" onClick=${() => plan({ act: 'fast' })}>להריץ את כל הערב מהר</button>` : html`<${Switch} on=${P.auto} set=${auto} label="שירוץ לבד לפי השעות" />`}
    <div class="steps">${P.steps.map((x, i) => html`<${Step} key=${x.id} x=${x} i=${i} a=${a} next=${x === n} />`)}</div>
    <${Sec} t="להוסיף שלב"><div class="chips">${Object.keys(STEP).filter(k => (k !== 'open' && k !== 'show') || !P.steps.some(x => x.k === k)).map(k => html`<button onClick=${() => plan({ act: 'add', k })}>${STEP[k]}</button>`)}</div><//>
    <${Sec} t="לסדר את השעות לבד"><div class="row"><label class="field"><span class="lab">מתחילים</span><input type="time" value=${f} onInput=${e => setF(e.target.value)} /></label><label class="field"><span class="lab">מסיימים</span><input type="time" value=${t} onInput=${e => setT(e.target.value)} /></label></div><button class="btn line" onClick=${spread}>לסדר את השעות</button><//>
    ${used && n && html`<button class="link" onClick=${async () => { if (await ask('להתחיל את סדר הערב מחדש?', 'כל השלבים יחזרו לרשימה, וההפעלה האוטומטית תיכבה.', 'להתחיל מחדש')) plan({ act: 'reset' }); }}>להתחיל מחדש</button>`}`; }

// ---------- לדבר אל הלוח ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let voice = null, homeQ = '';
const Mic = () => SR ? html`<button type="button" class="mic1" aria-label="לדבר אל הלוח" onClick=${listen}><${Ico} k="mic" /></button>` : null;
function listen() { if (voice) return hush(); let r, got = ''; try { r = new SR(); } catch { return toast('הדפדפן הזה לא מבין דיבור'); } r.lang = 'he-IL'; r.interimResults = true; r.maxAlternatives = 1; const me = voice = { text: '', r }; draw();
  r.onresult = e => { if (voice !== me) return; let t = '', fin = false; for (const x of e.results) { t += x[0].transcript; fin = x.isFinal; } me.text = t; if (fin) got = t; draw(); if (fin) { hush(); obey(got); } };
  r.onerror = e => { if (voice !== me) return; hush(); if (e.error !== 'aborted') toast({ 'not-allowed': 'צריך לאשר לדפדפן להשתמש במיקרופון', 'service-not-allowed': 'צריך לאשר לדפדפן להשתמש במיקרופון', 'audio-capture': 'לא מצאתי מיקרופון', network: 'אין חיבור לזיהוי הדיבור', 'language-not-supported': 'הדפדפן הזה לא מבין עברית' }[e.error] || 'לא שמעתי. נסו שוב'); };
  r.onend = () => { if (voice !== me) return; const t = me.text; hush(); t ? obey(t) : toast('לא שמעתי. נסו שוב'); }; try { r.start(); } catch { hush(); toast('לא הצלחתי להקשיב. נסו שוב'); } }
function hush() { const v = voice; voice = null; try { v?.r.abort(); } catch {} draw(); }
const Listening = () => voice && html`<div class="vo" role="status"><div class="vobox"><span class="pulse"><${Ico} k="mic" /></span><p>${voice.text || 'מקשיב…'}</p><button class="btn line" onClick=${hush}>ביטול</button></div></div>`;
const VISN = [['sound', /צליל|מוזיקה/, 'הצלילים'], ['moon', /ירח|ארמונ/, 'הירח והארמון'], ['shadows', /(^| )ה?צל( |$)|צללימ/, 'הצל בחלון'], ['arrivals', /שמות צפימ/, 'השמות הצפים'], ['wall', /קיר/, 'קיר התמונות'], ['frame', /מסגרת/, 'המסגרת לתמונות'], ['storm', /ימ (ה)?משתנה|סערה|סוער/, 'הים המשתנה'], ['board', /טבלה|טבלת/, 'טבלת המובילים'], ['countdown', /ספירה/, 'הספירה לאחור']];
// מבין משפט, שואל אם בטוח, ואז עושה. מחיקות לא עושים בדיבור
function understand(raw) { const a = S.admin, t = plain(raw).replace(/\s+/g, ' ').replace(/^(בבקשה|אפשר|אז|היי|טוב|אוקיי) /, '').replace(/^(תעבור|תעביר|תחזור|תחזיר|לעבור|להעביר|לחזור) ל(?=ה?שקופית)/, ''), H = re => re.test(t), say = raw.trim().replace(/^(בבקשה|אפשר|אז|היי|טוב|אוקיי)\s+/, '');
  const m = say.match(/^(?:ת?שלח(?:י)?|לשלוח|ת?כתוב(?:י)?|תרשום)\s+(?:את\s+ה)?הודעה(?:\s+(?:לכולם|לאורחים|לכל\s+האורחים))?[\s,:]*(.*)$/) || say.match(/^(?:ת?גיד(?:י)?|להגיד|ת?כתוב(?:י)?|ת?שלח(?:י)?|לשלוח|תודיע|להודיע|הודעה)\s+(?:לכולם|לאורחים|לכל\s+האורחים)(?:\s+הודעה(?=\s|$))?[\s,:]*(.*)$/);
  if (m) { const x = m[1].trim().replace(/^ש(?=ה[א-ת]{2,}\s)/, '').replace(/^את\s+זה$/, ''); return x ? { ask: ['לשלוח לכל האורחים?', x.slice(0, 140), 'לשלוח'], op: ['msg', { act: 'send', text: x, groom: false, tv: false }], ok: 'ההודעה נשלחה' } : { go: ['msg'] }; }
  if (H(/^(איפה|איכ|מתי|מה|מי|היכנ|חפש|תחפש) /)) return { find: 1 };
  if (H(/(^| )(אל|לא) /)) return { say: 'לא עשיתי כלום' };
  if (H(/מחק|מחיקה/) && !H(/הודעה/)) return { find: 1 };
  if (H(/(תוריד|הורד|להוריד|תמחק|למחוק|תעלימ).*הודעה/)) return a.msg ? { ask: ['להוריד את ההודעה?', a.msg.text, 'להוריד'], op: ['msg', { act: 'clear' }], ok: 'ההודעה ירדה' } : { say: 'אין הודעה על המסך' };
  if (H(/(שלב|דבר) הבא/)) { const n = planNext(a); return n ? { step: n } : { say: 'כל השלבים נעשו' }; }
  if (H(/^(ה?שקופית )?(הבאה?|קדימה|הלאה|תעביר|תתקדמ)( שקופית)?( קדימה| הלאה)?$/)) return a.show.on ? { op: ['show', { act: 'next', from: a.show.key }] } : { go: ['show'], say: 'המצגת עוד לא פועלת' };
  if (H(/^(ה?שקופית )?(הקודמת?|אחורה|תחזור|תחזיר)( שקופית)?( אחורה)?$/)) return a.show.on ? { op: ['show', { act: 'prev', from: a.show.key }] } : { go: ['show'], say: 'המצגת עוד לא פועלת' };
  const ON = /(^| )(ל?ת?התחיל|תתחיל|התחל|תפעיל|הפעל|להפעיל|תריצ|להריצ|תמשיכ|להמשיכ)( |$)/, OP = /(^| )(ת?פתח|לפתוח|פתח)( |$)/, OFF = /(^| )(תעצור|עצור|לעצור|תפסיק|להפסיק)( |$)/;
  if (H(/מצגת/) && (H(ON) || H(OP))) return a.show.on ? { go: ['show'] } : a.open ? { ask: ['להתחיל את המצגת עכשיו?', 'מרגע ההתחלה אי אפשר לשנות תשובות.', 'להתחיל'], op: ['show', { act: 'start' }], go: ['show'] } : { go: ['open'], say: 'קודם פותחים את האתר לגל' };
  if (H(/מצגת/) && H(OFF)) return a.show.on ? { ask: ['לעצור את המצגת?', 'אפשר להמשיך אחר כך מאותו מקום.', 'לעצור'], op: ['show', { act: 'stop' }] } : { say: 'המצגת לא פועלת' };
  if (H(/גל של כולמ/) && !H(/איפה/)) return H(OFF) ? { op: ['shake', { act: 'stop' }], ok: 'הגל נעצר' } : { ask: ['להתחיל גל של כולם?', 'כולם יתבקשו להרים את הטלפונים.', 'להתחיל'], op: ['shake', {}] };
  if (H(OP) && H(/(לגל|לחתנ|לדורונ|את האתר)( |$)/)) return a.open ? { say: 'האתר כבר פתוח לגל' } : H(/מחר|בשעה|אוטומטי|עוד /) ? { go: ['open'] } : { ask: ['לפתוח לגל עכשיו?', 'האתר ייפתח אצלו מיד, עם הגל הגדול.', 'לפתוח לחתן'], op: ['open', {}] };
  if (H(/(^| )(תנעל|נעל|לנעול|תסגור|סגור|לסגור)( |$)/) && H(/(^| )[לה]?(גל|אתר|חתנ|דורונ)( |$)/)) return a.open ? { ask: ['לנעול בחזרה?', 'גל יחזור למסך הנעול. התשובות נשמרות.', 'לנעול'], op: ['lock', {}] } : { say: 'האתר כבר נעול לגל' };
  if (H(/תוצאות|תשובות/) && H(/תסתיר|הסתר|להסתיר/)) return { op: ['results', { value: false }], ok: 'התוצאות מוסתרות' };
  if (H(/תוצאות/) && H(/תגלה|לגלות|תחשופ|לחשופ/)) return { ask: ['לגלות את התוצאות לכולם?', 'כל האורחים וגל יראו מה כולם ענו.', 'לגלות'], op: ['results', { value: true }], ok: 'התוצאות גלויות' };
  if (H(/(תאשר|לאשר|אשר).*תמונות/)) { const n = a.photos.filter(x => !x.ok).length; return n ? { ask: [n === 1 ? 'לאשר את התמונה?' : `לאשר ${n} תמונות?`, n === 1 ? 'היא תעלה לטלוויזיה.' : 'הן יעלו לטלוויזיה.', 'לאשר'], op: ['wall', { act: 'okAll' }], ok: 'אושר' } : { say: 'אין תמונות שמחכות' }; }
  const on = H(/(^| )(תדליק|להדליק|הדלק|תפעיל|להפעיל)( |$)/), off = H(/(^| )(תכבה|לכבות|כבה|תשתיק|להשתיק)( |$)/), v = (on || off) && VISN.find(x => x[1].test(t)); if (v) return S.cfg.vis[v[0]] === on ? { say: on ? 'זה כבר דלוק' : 'זה כבר כבוי' } : { ask: [`${on ? 'להדליק' : 'לכבות'} את ${v[2]}?`, '', on ? 'להדליק' : 'לכבות'], op: ['set', { what: 'vis', key: v[0], value: on }], ok: on ? 'נדלק' : 'כובה' };
  return { find: 1 }; }
async function obey(raw) { const w = understand(raw); if (w.step) return runStep(w.step); if (w.find) { const q = plain(raw).replace(/(^| )(קח אותי|תיקח אותי|תראה לי|תפתח|פתח|לכ|תעבור|אני צריכ|למסכ|מסכ)(?= |$)/g, ' ').trim(), l = search(q); if (l[0] && l[0].k !== 'main' && !/מחק|מחיקה/.test(q) && (l.length === 1 || plain(l[0].n) === q.replace(/^[לה]/, ''))) return goTo(l[0].k, l[0].at); homeQ = raw.trim().split(/\s+/).filter(x => q.split(' ').includes(plain(x))).join(' ') || raw; if (tab === 'main') draw(); else setTab('main'); return; }
  if (w.ask && !await ask(...w.ask)) return; if (w.go) setTab(w.go[0]); if (w.op && !await adm(...w.op)) return; const s = w.op ? w.ok : w.say; if (s) toast(s); }

// הודעה לכולם
const msgOn = m => m && now() - m.at < 6e5;
const QUICK = ['בואו לסלון', 'האוכל מוכן', 'המצגת מתחילה עוד רגע', 'בואו לתמונה ביחד', 'כולם לענות על החידון'];
function AMsg({ a }) { useTick(5000); const [v, setV] = useState(''), [g, setG] = useState(false), [tv, setTv] = useState(false), [b, setB] = useState(false), m = msgOn(a.msg) ? a.msg : null;
  const send = async e => { e.preventDefault(); if (!v.trim() || b) return; setB(true); if (await adm('msg', { act: 'send', text: v, groom: g, tv })) { setV(''); toast('ההודעה נשלחה'); } setB(false); };
  return html`<form class="msgf" onSubmit=${send}><div class="chips">${QUICK.map(x => html`<button type="button" aria-pressed=${v === x ? 'true' : 'false'} onClick=${() => setV(x)}>${x}</button>`)}</div><label class="field"><span class="lab">מה לכתוב</span><textarea rows="3" maxlength="140" value=${v} onInput=${e => setV(e.target.value)} placeholder="ההודעה שלי"></textarea></label>
    <${Switch} on=${tv} set=${setTv} label="להראות גם בטלוויזיה" /><${Switch} on=${g} set=${setG} label="להראות גם לגל" sub=${tv && !g ? 'שימו לב: גל יכול לראות את הטלוויזיה' : null} /><button class="btn gold big" disabled=${!v.trim() || b}>${b ? 'שולח…' : 'לשלוח לכל האורחים'}</button></form>
    ${m && html`<${Sec} t="על המסך עכשיו"><p class="lead now">${m.text}</p><button class="btn line" onClick=${() => adm('msg', { act: 'clear' })}>להוריד את ההודעה</button><//>`}`; }
function MsgPop() { const m = S.msg, tv = isScreen(), id = m?.id, off = !msgOn(m) || ls.get('gal-msg') === id || S.admin?.msg?.by === S.admin?.me && S.role === 'admin', bye = () => { ls.set('gal-msg', id); draw(); };
  useEffect(() => { if (off) return; snd.play('chime', S.cfg.vis.sound); if (!tv) navigator.vibrate?.([60, 60, 60]); const t = tv ? setTimeout(bye, 15000) : null; return () => clearTimeout(t); }, [id, off]);
  return off ? null : html`<div class=${'pop' + (tv ? ' tvp' : '')} role="alert" key=${id}><p>${m.text}</p>${!tv && html`<button class="btn gold" onClick=${bye}>הבנתי</button>`}</div>`; }
// תזכורת: השרת שולח אותה רק למי שעוד לא סיים
function NudgePop() { const n = S.nudge, l = missing(S.guest), off = !msgOn(n) || ls.get('gal-nudge') === n.id || !l.length || (msgOn(S.msg) && ls.get('gal-msg') !== S.msg.id), bye = () => { ls.set('gal-nudge', n.id); draw(); };
  useEffect(() => { if (off) return; snd.play('chime', S.cfg.vis.sound); navigator.vibrate?.([60, 60, 60]); }, [n?.id, off]);
  return off ? null : html`<div class="pop" role="alert" key=${n.id}><p>עוד לא סיימת: ${l.map(gName).join(', ')}</p><button class="btn gold" onClick=${() => { bye(); pending = l[0]; place = 'guest'; ls.set('gal-place', 'guest'); draw(); }}>להמשיך לשחק</button><button class="link" onClick=${bye}>אחר כך</button></div>`; }
// מי ביקש עזרה. מופיע בכל מסך בלוח
let helpSeen = null;
function HelpBar({ a }) { const l = Object.entries(a.guests).filter(([, g]) => g.help).sort((x, y) => x[1].help - y[1].help), ids = l.map(([u]) => u);
  useEffect(() => { const was = helpSeen; helpSeen = ids; if (ids.some(u => !was?.includes(u))) { snd.play('chime', true); navigator.vibrate?.([120, 80, 120]); } }, [ids.join()]);
  return l.length ? html`<div class="helpbar" role="alert">${l.map(([u, g]) => html`<p key=${u}><b>${g.name}: צריך עזרה</b><button class="btn gold" onClick=${() => adm('help', { uid: u })}>טיפלתי</button></p>`)}</div>` : null; }
// ביטול הפעולה האחרונה של המכשיר הזה, עד עשר דקות אחרי
const UN = { open: 'הפתיחה לגל', lock: 'הנעילה', schedule: 'שעת הפתיחה', plan: 'השינוי בסדר הערב', 'plan:auto': 'ההפעלה האוטומטית', 'plan:del': 'מחיקת השלב', 'plan:run': 'השלב שנעשה', 'plan:skip': 'הדילוג על השלב', question: 'השינוי בשאלה', 'question:del': 'מחיקת השאלה', prompt: 'השינוי בשאלה', 'prompt:del': 'מחיקת השאלה', guest: 'מחיקת התשובה', 'guest:del': 'מחיקת האורח', 'guest:name': 'שינוי השם', 'guest:greet': 'מחיקת הברכה', groomClear: 'מחיקת התשובה של גל', 'show:start': 'התחלת המצגת', 'show:stop': 'עצירת המצגת', 'show:reset': 'איפוס המצגת', msg: 'ההודעה', 'msg:clear': 'הורדת ההודעה', results: 'השינוי בתוצאות', wall: 'השינוי בתמונות', 'wall:ok': 'אישור התמונה', 'wall:okAll': 'אישור התמונות', 'wall:hide': 'הסתרת התמונה', 'wall:del': 'מחיקת התמונה', upload: 'החלפת התמונה', 'set:text': 'השינוי בטקסט', 'set:panel': 'החזרת הלוח', 'set:event': 'השינוי בפרטי האירוע', 'set:theme': 'השינוי בצבעים', 'set:game': 'ההדלקה או הכיבוי של המשחק', 'set:image': 'הסרת התמונה' };
const unName = u => UN[`${u.op}:${u.act || u.what}`] || UN[u.op] || 'השינוי האחרון';
const Undo = ({ a }) => { const u = a.undo; return u && now() - u.at < 6e5 ? html`<button type="button" class="undo" onClick=${async () => { if (await ask('לבטל את הפעולה האחרונה?', unName(u) + (u.n ? ': ' + u.n : ''), 'לבטל אותה', 'להשאיר') && await adm('undo', { at: u.at })) toast('בוטל'); }}><${Ico} k="undo" /><span>ביטול ${unName(u)}</span></button>` : null; };
// בדיקה לפני המסיבה: מה מוכן ומה חסר. [תקין, מה, מסך לתיקון, מקום במסך]
function checks(a) { const c = S.cfg, G = a.games, Q = G.quiz.questions, L = Object.keys(a.guests), un = L.filter(u => a.todo[u]?.length).length, w = a.photos.filter(x => !x.ok).length, end = ilToMs(c.event.date, c.event.time), o = [];
  const add = (ok, good, bad, k, at) => o.push({ ok, t: ok ? good : bad, k, at });
  add(a.open || !!a.openAt, a.open ? 'האתר פתוח לגל' : 'יש שעת פתיחה לגל', 'אין שעת פתיחה לגל', 'open'); if (a.openAt && !a.open && a.openAt < end) add(false, '', 'האתר ייפתח לגל לפני שהמסיבה מתחילה', 'open');
  add(!!a.groomAt, 'גל נכנס בתור החתן', 'גל עוד לא נכנס בתור החתן', 'qr'); add(a.admins.length > 1, 'יש שני מנהלים', 'יש רק מנהל אחד', 'qr');
  if (!a.show.started || now() <= end) add(!a.show.started, 'המצגת מוכנה להתחלה', 'המצגת כבר התחילה, והאורחים לא יכולים לענות', 'show'); if (!a.show.started) add(!a.results, 'התוצאות מוסתרות עד המצגת', 'התוצאות גלויות עוד לפני המצגת', 'show', 'תוצאות גלויות לכולם');
  if (G.quiz.on) add(Q.length > 0 && !Q.some(q => q.q === 'שאלה חדשה על גל' || q.opts.some(o => /^(אפשרות חדשה|אפשרות (ראשונה|שנייה|שלישית|רביעית))$/.test(o.t))), 'שאלות החידון מוכנות', Q.length ? 'יש שאלה בחידון שלא מילאתם עד הסוף' : 'אין שאלות בחידון', 'games', 'חידון');
  if (G.caption.on) add(!!a.images.caption, 'יש תמונה לכיתוב', 'אין תמונה לכיתוב', 'games', 'כיתוב'); add(c.vis.sound, 'הצלילים דלוקים', 'הצלילים כבויים', 'onoff', 'צלילים');
  if (!a.show.started) add(L.length > 0 && !un, 'כל האורחים סיימו', !L.length ? 'עוד אין אורחים' : un === 1 ? 'אורח אחד עוד לא סיים' : `${un} אורחים עוד לא סיימו`, 'answers', 'מי עוד לא סיים'); add(!w, 'אין תמונות שמחכות לאישור', w === 1 ? 'תמונה אחת מחכה לאישור' : `${w} תמונות מחכות לאישור`, 'media');
  return o; }
function ACheck({ a }) { useTick(5000); const l = checks(a), bad = l.filter(x => !x.ok), ok = l.filter(x => x.ok); return html`<section class=${'gate ' + (bad.length ? '' : 'op')}><div><h2>${bad.length ? (bad.length === 1 ? 'נשאר דבר אחד' : `נשארו ${bad.length} דברים`) : 'הכול מוכן!'}</h2></div></section>
    <ul class="chk">${bad.map(x => html`<li key=${x.t}><button onClick=${() => goTo(x.k, x.at)}><i></i><span>${x.t}</span><b>לסדר</b></button></li>`)}${ok.map(x => html`<li class="ok" key=${x.t}><i></i><span>${x.t}</span></li>`)}</ul>`; }
// מנהל בתור אורח: אני, כל אורח שנכנס, או גל
function AGuest({ a }) {
  const l = Object.entries(a.guests), nm = as === 'groom' ? 'גל' : a.guests[as]?.name;
  return html`<div class="asbar"><label class="field"><span class="lab">נכנסת בתור</span><select value=${as || ''} onChange=${e => setAs(e.target.value || null)}><option value="">עצמי</option><option value="groom">גל, חתן הבר מצווה</option>${l.map(([u, g]) => html`<option value=${u}>${g.name}</option>`)}</select></label>
    <div class="seg" role="group" aria-label="איזה מסך"><button aria-pressed=${lobby ? 'true' : 'false'} onClick=${() => setLobby(true)}>לובי</button><button aria-pressed=${lobby ? 'false' : 'true'} onClick=${() => setLobby(false)}>המשחקים</button></div>
    ${as && html`<p>כל שינוי כאן נשמר בשם ${nm}.</p>`}${as && as !== 'groom' && html`<${KillGuest} uid=${as} g=${a.guests[as]} />`}</div>
    ${as && S.as !== as ? html`<p class="lead">נכנסים…</p>` : lobby ? (as === 'groom' && !a.open ? html`<${Locked} key="lk" />` : html`<${Home} key="hm" />`) : as === 'groom' ? html`<${Groom} key="groom" />` : html`<${Guest} key=${as || 'me'} />`}`;
}
const KillGuest = ({ uid, g }) => html`<button class="btn danger" onClick=${async () => { if (await ask(`למחוק את ${g?.name}?`, 'המשתמש, התשובות, הברכה והתמונות יימחקו, והאתר אצלו יתחיל מחדש. אפשר לבטל בעשר הדקות הקרובות.', `למחוק את ${g?.name}`)) { if (await adm('guest', { uid, act: 'del' })) toast('נמחק'); } }}>למחוק משתמש</button>`;
function AMedia({ a }) {
  const w = a.photos.filter(x => !x.ok), k = a.photos.filter(x => x.ok), P = p => adm('wall', p), gr = Object.entries(a.guests).filter(([, g]) => g.greet);
  const Fig = useRef(({ x }) => html`<figure><img src=${imgUrl(x.id)} alt=${'תמונה של ' + x.name} loading="lazy" /><figcaption>${x.name}</figcaption><div class="row">${x.ok ? html`<button class="btn line" onClick=${() => P({ id: x.id, act: 'hide' })}>להסתיר</button>` : html`<button class="btn gold" onClick=${() => P({ id: x.id, act: 'ok' })}>לאשר</button>`}<button class="link" onClick=${async () => { if (await ask('למחוק את התמונה?', 'אפשר לבטל בעשר הדקות הקרובות.', 'למחוק')) P({ id: x.id, act: 'del' }); }}>מחיקה</button></div></figure>`).current;
  return html`<${Sec} t="מחכות לאישור">${w.length ? html`${w.length > 1 && html`<button class="btn gold" onClick=${() => P({ act: 'okAll' })}>לאשר את כל ${w.length}</button>`}<div class="snaps">${w.map(x => html`<${Fig} key=${x.id} x=${x} />`)}</div>` : html`<p class="soft">אין תמונות שמחכות.</p>`}<//>
    <${Sec} t="על הקיר בטלוויזיה"><${Switch} on=${S.cfg.vis.wall} set=${v => adm('set', { what: 'vis', key: 'wall', value: v })} label="הקיר מוצג במסך הגדול" sub="כשאין מצגת" />${k.length ? html`<div class="snaps">${k.map(x => html`<${Fig} key=${x.id} x=${x} />`)}</div>` : html`<p class="soft">עוד אין תמונות על הקיר.</p>`}<//>
    <${Sec} t="ברכות מוקלטות">${gr.length ? gr.map(([u, g]) => html`<div class="voice1" key=${u}><b>${g.name}</b><audio controls preload="none" src=${audUrl(g.greet)}></audio><button class="link" onClick=${async () => { if (await ask('למחוק את הברכה?', 'אפשר לבטל בעשר הדקות הקרובות.', 'למחוק')) adm('guest', { uid: u, act: 'greet' }); }}>מחיקה</button></div>`) : html`<p class="soft">עוד אין ברכות.</p>`}<//>`;
}

// ---------- עריכה חיה ----------
const SCREENS = [['home', 'פתיחה'], ['join', 'בחירת שם'], ['games', 'משחקים'], ['quiz', 'חידון'], ['future', 'עתיד'], ['caption', 'כיתוב'], ['greet', 'ברכה'], ['photos', 'תמונות'], ['surf', 'גלישה'], ['locked', 'גל נעול'], ['count', 'ספירה לגל'], ['unlock', 'רגע הפתיחה'], ['groom', 'גל בפנים'], ['title', 'תחילת המצגת'], ['end', 'סוף המצגת']];
const TO = [['games', 'תפריט המשחקים'], ['quiz', 'חידון'], ['future', 'בעוד עשר שנים'], ['caption', 'כיתוב'], ['greet', 'ברכה בקול'], ['photos', 'תמונות'], ['surf', 'גלישה'], ['link', 'קישור לאתר אחר'], ['msg', 'הודעה קופצת'], ['none', 'לא עושה כלום']];
const BLK = { image: 'תמונה של גל', invite: 'טקסט ההזמנה', buttons: 'הכפתורים', details: 'פרטי האירוע', countdown: 'ספירה לאחור' }, GVIS = { invite: 'invite', details: 'details', countdown: 'countdown' };
const TKEY = { 'btns:guest': 'btnGuest', 'btns:groom': 'btnGroom', 'btns:admin': 'btnAdmin', 'menu:quiz': 'quizTitle', 'menu:future': 'futureTitle', 'menu:caption': 'captionTitle', 'menu:greet': 'greetTitle', 'menu:photos': 'photosTitle', 'menu:surf': 'surfTitle' };
const txName = k => { for (const [, l] of TX) for (const [x, n] of l) if (x === k) return n; return 'טקסט'; };
function AEdit({ a }) {
  const fr = useRef(), [scr, setScr] = useState('home'), [sel, setSel] = useState(null), ok = useRef(false);
  const push = () => { if (ok.current) fr.current?.contentWindow?.postMessage({ gal: 1, S, scr, mark: sel?.k || null, el: sel?.el || null, skew }, location.origin); };
  useEffect(() => { const h = e => { if (e.source !== fr.current?.contentWindow || e.origin !== location.origin || !e.data?.gal) return; if (e.data.ready) { ok.current = true; push(); } if (e.data.pick) setSel(e.data.pick); }; addEventListener('message', h); return () => removeEventListener('message', h); });
  useEffect(push);
  const src = location.pathname + location.search + '#pv', list = scr === 'home' ? 'btns' : scr === 'games' ? 'menu' : null;
  return html`<div class="edit"><div class="escr"><div class="jump">${SCREENS.map(([k, n]) => html`<button aria-current=${k === scr ? 'true' : null} onClick=${() => { setScr(k); setSel(null); }}>${n}</button>`)}</div></div>
    <iframe ref=${fr} src=${src} title="כך האתר נראה עכשיו"></iframe>
    <div class="insp">${sel ? html`<button class="link" onClick=${() => setSel(null)}>סגירה</button><${Insp} key=${JSON.stringify(sel)} sel=${sel} a=${a} />` : html`<p class="lead">לחצו על משהו בתצוגה כדי לשנות אותו. השינוי מופיע מיד אצל כולם.</p>`}
      ${scr === 'home' && html`<${Sec} t="סדר החלקים במסך"><${Order} list="home" name=${b => BLK[b.id]} /><//>`}
      ${list && html`<${Sec} t="הכפתורים"><${Order} list=${list} name=${b => b.custom ? b.text : S.cfg.texts[TKEY[list + ':' + b.id]]} pick=${b => setSel({ el: list + ':' + b.id, k: TKEY[list + ':' + b.id] || null })} /><button class="btn line" onClick=${() => adm('ui', { list, act: 'add' })}>כפתור חדש</button><//>`}
      <${Sec} t="צבעים של כל האתר"><${Colors} /><//></div></div>`;
}
const Order = ({ list, name, pick }) => { const l = S.cfg.ui[list]; return html`<ul class="order">${l.map((b, i) => html`<li key=${b.id}>${pick ? html`<button class="qt" onClick=${() => pick(b)}>${name(b)}</button>` : html`<span>${name(b)}</span>`}<button class="link" disabled=${!i} aria-label=${'להעלות את ' + name(b)} onClick=${() => adm('ui', { list, id: b.id, act: 'up' })}>למעלה</button><button class="link" disabled=${i === l.length - 1} aria-label=${'להוריד את ' + name(b)} onClick=${() => adm('ui', { list, id: b.id, act: 'down' })}>למטה</button></li>`)}</ul>`; };
function Insp({ sel, a }) {
  const { k, el } = sel, C = S.cfg, long = useRef((C.texts[k || TKEY[el]] || '').length > 30).current,  [list, id] = (el || '').split(':'), out = [];
  if (list === 'btns' || list === 'menu') { const b = C.ui[list].find(x => x.id === id); if (!b) return html`<p class="soft">הכפתור נמחק.</p>`; const U = (act, value) => adm('ui', { list, id, act, value }), fixed = id === 'groom' || id === 'admin';
    const vis = b.custom ? [b.on, v => U('on', v)] : list === 'menu' ? [a.games[id].on, v => adm('set', { what: 'game', key: id, value: v })] : fixed ? [C.vis[id + 'Btn'], v => adm('set', { what: 'vis', key: id + 'Btn', value: v })] : null;
    out.push(html`<h2>כפתור</h2>${b.custom && html`<${Field} label="הטקסט" value=${b.text} max=${60} save=${v => U('text', v)} />`}
      ${fixed ? html`<p class="soft">הכפתור הזה תמיד תופס את התפקיד, כדי שהנעילה תישאר בטוחה.</p>` : html`<label class="field"><span class="lab">מה קורה בלחיצה</span><select value=${b.to} onChange=${e => U('to', e.target.value)}>${TO.filter(([v]) => list === 'btns' || v !== 'games').map(([v, n]) => html`<option value=${v}>${n}</option>`)}</select></label>`}
      ${b.to === 'link' && html`<${Field} label="הקישור" ph="https://" value=${b.url || ''} max=${400} save=${v => U('url', v)} />`}${b.to === 'msg' && html`<${Field} area label="ההודעה" value=${b.msg || ''} max=${400} save=${v => U('msg', v)} />`}
      ${vis ? html`<${Switch} on=${vis[0]} set=${vis[1]} label="הכפתור מוצג" />` : html`<p class="soft">כפתור האורח תמיד מוצג.</p>`}${b.custom && html`<button class="btn danger" onClick=${async () => { if (await ask('למחוק את הכפתור?', b.text, 'למחוק')) U('del'); }}>למחוק כפתור</button>`}`); }
  if (list === 'event') out.push(html`<h2>פרטי האירוע</h2><${EventF} /><${Switch} on=${C.vis.details} set=${v => adm('set', { what: 'vis', key: 'details', value: v })} label="הפרטים מוצגים" />`);
  if (list === 'img') out.push(html`<h2>תמונה</h2><${Upload} k=${id} label=${id === 'hero' ? 'תמונה של גל' : 'תמונת הילדות המצחיקה'} />`);
  if (list === 'q') { const q = a.games.quiz.questions.find(q => q.id === id); out.push(q ? html`<h2>שאלה</h2><${QEdit} q=${q} />` : html`<p class="soft">השאלה נמחקה.</p>`); }
  if (list === 'prompts') out.push(html`<h2>השאלות</h2><${Prompts} a=${a} />`);
  const kk = k || TKEY[el]; if (kk) { const st = C.ui.style[kk] || {}; out.push(html`<h2>${txName(kk)}</h2><${Field} area=${long} label="הטקסט" value=${C.texts[kk]} save=${v => adm('set', { what: 'text', key: kk, value: v })} />${kk !== 'heroName' && html`<label class="field"><span class="lab">גודל</span><input type="range" min="0.6" max="1.8" step="0.1" value=${st.size || 1} onChange=${e => adm('style', { key: kk, size: +e.target.value })} /></label><div class="row"><label class="color">צבע<input type="color" value=${st.color || C.theme.ink} onChange=${e => adm('style', { key: kk, color: e.target.value })} /></label><button class="link" onClick=${() => adm('style', { key: kk, reset: true })}>לחזור למראה הרגיל</button></div>`}`); }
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
  if (scr === 'unlock' || scr === 'groom') return { ...b, role: 'groom', open: true, quiz: G.quiz.questions, mine: { quiz: {}, vote: null }, vote: { img: r.admin.images.caption, caps: [{ uid: 'a', text: 'כיתוב לדוגמה' }] }, results: null };
  if (scr === 'join') return { ...b, guest: undefined };
  return { ...b, guest: { uid: 'pv', open: false, closed: false, live: null, me: { name: 'אורח לדוגמה', quiz: {}, future: {}, caption: '', vote: null }, quiz: G.quiz.on || scr === 'quiz' ? G.quiz.questions : null, future: G.future.on || scr === 'future' ? G.future.prompts : null, caption: G.caption.on || scr === 'caption' ? { img: r.admin.images.caption } : null, greet: G.greet.on || scr === 'greet', photos: G.photos.on || scr === 'photos' ? [] : null, surf: G.surf.on || scr === 'surf' ? { best: 0, top: [] } : null } }; }

// ---------- מדריך ----------
// שם, הסבר, לאן מובילים, מילים לחיפוש, מה לסמן שם
const GUIDE = [
  ['לפני המסיבה ובזמן המסיבה', [['מה חסר למסיבה', 'רשימה של מה מוכן ומה חסר. לוחצים על דבר שחסר, ומגיעים למקום לסדר אותו.', 'check', 'מוכן בדיקה לבדוק', null], ['ביטול', 'כפתור הביטול מופיע בכל מסך ומבטל את הדבר האחרון ששיניתם במכשיר הזה, עד עשר דקות אחרי. תשובות שהאורחים נתנו בינתיים נשארות.', 'main', 'לבטל טעות להחזיר התחרטתי', null], ['מי עוד לא סיים', 'רשימה של מי חסר ומה חסר לו.', 'answers', 'לא ענו חסר'], ['להזכיר למי שלא סיים', 'תזכורת קופצת רק למי שעוד לא סיים, עם כפתור שלוקח למשחק שחסר.', 'answers', 'תזכורת להזכיר', 'מי עוד לא סיים'], ['אורח שצריך עזרה', 'אורח שלחץ "צריך עזרה" מופיע אצלכם למעלה בכל מסך. אחרי שעזרתם לוחצים "טיפלתי".', 'main', 'עזרה', null], ['המסך לא נכבה', 'הטלוויזיה נשארת דלוקה כל עוד המסך הגדול פתוח, והטלפון שלכם בזמן המצגת. זה תלוי בדפדפן, אז כדאי גם לבטל כיבוי אוטומטי בטלוויזיה.', 'show', 'כיבוי שינה דלוק', null]]],
  ['סדר הערב', [['הצעד הבא', 'כל שלבי המסיבה ברשימה. הכפתור הגדול עושה את השלב הבא, ואחריו מופיע זה שאחריו.', 'plan', 'תוכנית מסיבה שלבים', null], ['שירוץ לבד לפי השעות', 'כל שלב קורה לבד בשעה שלו, גם אם הלוח סגור, כל עוד האתר פתוח אצל מישהו או בטלוויזיה. בשעה של "לפתוח לגל" האתר נפתח לו לבד. את השקופיות עדיין מעבירים ביד.', 'plan', 'אוטומטי אוטומטית לבד'], ['לסדר את השעות לבד', 'בוחרים מתי מתחילים ומתי מסיימים, והלוח מחלק את השעות בין השלבים. הפתיחה לגל תמיד לפני המצגת.', 'plan', 'סידור אוטומטי זמן'], ['לשנות שלב', 'לוחצים על שלב ומשנים שעה, טקסט או מקום, מדלגים או מוחקים.', 'plan', 'לערוך להוסיף', null], ['להריץ את כל הערב מהר', 'בתוך החזרה, כל הערב רץ בפחות משלוש דקות.', 'demo', 'לנסות תרגול', null]]],
  ['לדבר אל הלוח', [['המיקרופון', 'נמצא בחיפוש ובראש כל מסך. לוחצים, מדברים, והלוח שואל אם אתם בטוחים לפני שהוא עושה. אומרים למשל "תפתח לגל", "תגיד לכולם שהאוכל מוכן", "השלב הבא", "הבאה", "תכבה צלילים" או "איפה הברקוד". מחיקות לא עושים בדיבור. הדפדפן שולח את ההקלטה לזיהוי דיבור של החברה שלו.', 'main', 'קול דיבור לדבר מיקרופון', null]]],
  ['לפתוח לגל', [['פתח לחתן', 'פותח את האתר אצל גל מיד. אחרי הפתיחה הטלוויזיה חוזרת לברקוד ומחכה, עד שלוחצים "הבא: המצגת" ואז "להתחיל".', 'open', 'לפתוח עכשיו'], ['לנעול בחזרה', 'מחזיר את גל למסך הנעול. התשובות נשמרות.', 'open', 'לסגור', null], ['פתיחה אוטומטית', 'האתר נפתח לגל לבד בשעה שקבעתם.', 'open', 'שעה מתי לקבוע זמן'], ['פתיחת הירח', 'מראה למנהל את הירח והארמון, בלי לפתוח לגל.', 'open', 'לראות תצוגה']]],
  ['מצגת וטלוויזיה', [['להתחיל', 'מתחיל את החשיפה. מכאן האורחים לא יכולים לשנות תשובות.', 'show', 'מצגת התחלה', null], ['הבאה והקודמת', 'מעביר שקופית בכל המסכים. עובד מהטלפון כמו שלט, ובמחשב גם עם החצים.', 'show', 'שקופית שלט', null], ['המסך הגדול', 'פותח את המסך לטלוויזיה. לוחצים עליו פעם אחת כדי להפעיל צלילים ומסך מלא. בטלוויזיה אחרת כותבים בדפדפן gal-bar-mitzva.netlify.app/tv.', 'show', 'טלוויזיה'], ['גל של כולם', 'עשר שניות להתכונן, ואז 22 שניות שבהן כולם מנענעים את הטלפון והגל בטלוויזיה גדל ונשבר. אם הוא מתוזמן ובדיוק יש מצגת, הוא מחכה עד חצי דקה אחרי הסיום.', 'show', 'נענוע לנענע', 'גל של כולם'], ['לעצור', 'מסתיר את המצגת. אפשר להמשיך מאותו מקום.', 'show', '', null], ['לאפס מצגת', 'חוזר להתחלה ופותח שוב את התשובות.', 'show', 'איפוס מחדש', null], ['תוצאות גלויות לכולם', 'כולם רואים מה כולם ענו. נדלק לבד בשקופית הסיום.', 'show', 'תשובות']]],
  ['הודעה לכולם', [['לשלוח הודעה', 'ההודעה קופצת בטלפון של כל האורחים, עד עשר דקות אחרי ששלחתם. גל והטלוויזיה לא רואים אותה, אלא אם מדליקים.', 'msg', 'לכתוב לקרוא', null], ['להוריד את ההודעה', 'מוחקת אותה מכל המסכים.', 'msg', 'למחוק הודעה', null]]],
  ['תמונות וברכות', [['לאשר תמונה', 'התמונה עולה לקיר בטלוויזיה.', 'media', 'אישור', 'מחכות לאישור'], ['להסתיר תמונה', 'יורדת מהקיר ונשארת אצלכם.', 'media', 'להוריד', 'על הקיר בטלוויזיה'], ['ברכות מוקלטות', 'שומעים ומוחקים ברכות לפני המצגת.', 'media', 'הקלטה קול מיקרופון']]],
  ['אורחים ותשובות', [['לראות תשובות', 'כל מה שגל וכל אורח ענו.', 'answers', 'מה ענו', 'האורחים'], ['להיכנס בתור', 'פותח את האתר בשם האורח, ואפשר לשנות לו הכול.', 'answers', 'לשחק בשם', null], ['למחוק משתמש', 'מוחק בכפתור אחד את האורח, התשובות, הברכה והתמונות. אפשר לבטל בעשר הדקות הקרובות.', 'answers', 'מחיקה אורח', 'האורחים'], ['לשנות שם של אורח', 'פותחים את השורה שלו ומשנים.', 'answers', 'שם', 'האורחים']]],
  ['לשחק בתור מישהו', [['לשחק בעצמי', 'משחקים בעצמכם, או בשם כל אורח או בשם גל.', 'guest', 'חידון גלישה', null], ['לובי', 'מסך הפתיחה של השחקן שבחרתם: הגל, הירח והספירה לאחור. אצל גל, עד שנפתח לו, זה המסך הנעול שלו.', 'guest', 'ירח ספירה לאחור', null]]],
  ['לשנות את האתר', [['לשנות מסך בלחיצה', 'בוחרים מסך, לוחצים על טקסט, כפתור, תמונה או שאלה, ומשנים במקום.', 'edit', 'עריכה חיה לערוך', null], ['כפתור חדש', 'מוסיף כפתור משלכם, ובוחרים לאן הוא מוביל.', 'edit', 'להוסיף קישור', null], ['סדר הכפתורים', 'למעלה ולמטה משנים את הסדר במסך.', 'edit', 'להזיז', null],
    ['שאלות החידון', 'מוסיפים, עורכים, מוחקים ומשנים סדר.', 'games', 'שאלה חדשה כמה אתם מכירים', 'חידון'], ['שאלות על העתיד', 'השאלות של "בעוד עשר שנים".', 'games', 'נבואה', 'עתיד'], ['תמונת הילדות', 'בלי תמונה אי אפשר לכתוב כיתובים.', 'games', 'כיתוב מצחיקה להעלות', 'כיתוב'], ['לכבות משחק', 'המשחק נעלם אצל כולם. התשובות נשמרות.', 'games', 'להדליק גלישה חידון', null],
    ['התאריך והשעה', 'משתנים מיד אצל כולם.', 'event', 'מקום מסיבה סבתא הערה', 'פרטי האירוע'], ['צבעים', 'ארבע ערכות מוכנות, או צבע משלכם.', 'colors', 'צבע רקע זהב'], ['תמונה בהזמנה', 'תמונה של גל במסך הפתיחה.', 'colors', 'להעלות'],
    ['צלילים', 'גלים, תופים וחצוצרות בטלוויזיה ואצל גל.', 'onoff', 'מוזיקה רעש להשתיק'], ['הירח והארמון', 'במסך הפתיחה, וברגע הפתיחה אצל כולם.', 'onoff', 'לכבות'], ['הצל בחלון', 'לכל אורח שנכנס נדלק חלון בארמון, והצל שלו מנופף. בלי שמות.', 'onoff', 'צללים'], ['שמות צפים', 'השם של כל אורח שנכנס מופיע בטלוויזיה.', 'onoff', ''], ['הים משתנה', 'הים בטלוויזיה סוער ככל שיותר אורחים עונים. בשיא מגיע גל ענק עם קונפטי.', 'onoff', 'סערה סוער'], ['קיר התמונות', 'תמונות מאושרות מתחלפות בטלוויזיה כשאין מצגת.', 'onoff', ''], ['מסגרת זהב לתמונות', 'מסגרת עם גלים סביב כל תמונה מהערב. אורח יכול לשמור תמונה עם המסגרת.', 'onoff', 'עיצוב'], ['טקסטים', 'כל הטקסטים ברשימה אחת.', 'texts', 'מילים לכתוב', null]]],
  ['עוד דברים', [['מצב חזרה', 'מתרגלים את כל הערב בעותק נפרד. בפס למעלה עוברים בין מנהל, גל, אורח וטלוויזיה, ו"לסיים ולנקות" מוחק את החזרה.', 'demo', 'לנסות תרגול בדיקה'], ['להוריד להדפסה', 'מוריד את הברקוד הגלי באיכות להדפסה.', 'qr', 'ברקוד קוד'], ['להעתיק קישור', 'הכתובת הקבועה של האתר.', 'qr', 'לשלוח לינק'], ['קוד שחזור', 'מעביר תפקיד למכשיר חדש ומנתק את הישן. הקוד מתחלף אחרי כל שימוש.', 'codes', 'סיסמה טלפון חדש החלפתי', 'הקודים']]],
  ['מה אורח יכול לעשות', [['המשחק הבא', 'בסוף כל משחק יש כפתור למשחק הבא שעוד חסר.'], ['בלי אינטרנט', 'תשובה שנתנו בלי חיבור נשמרת בטלפון ונשלחת לבד כשהחיבור חוזר.'], ['צריך עזרה', 'כפתור בתפריט המשחקים שקורא למנהל.'], ['חידון', 'בוחרים מה לדעתכם גל היה עושה. אין נכון ולא נכון: במצגת השאלה מופיעה, וכל שנייה קופצת תשובה של אורח אחר, לפי הסדר שבו ענו.'], ['בעוד עשר שנים', 'כותבים איפה גל יהיה ומה הוא יעשה. נשמר לבד.'], ['כיתוב', 'כותבים כיתוב לתמונת הילדות. ההצבעה נפתחת אחרי שפותחים לגל.'], ['ברכה בקול', 'הקלטה של עד 15 שניות, שמתנגנת במצגת.'], ['תמונות מהערב', 'עד 12 תמונות לאורח. הן עולות לטלוויזיה רק אחרי שמנהל מאשר.'], ['גלישה של דורון', 'קופצים מעל סלעים ואוספים שניצלים. כל שניצל שווה 10 נקודות.'], ['התעודה שלי', 'אחרי שהתוצאות נפתחות, כל אורח מקבל תמונה לשמירה עם השם שלו. אם הוא שיחק בגלישה, מופיע גם הניקוד שלו.']]],
  ['מה גל רואה', [['לפני הפתיחה', 'מסך נעול עם "בקרוב", או ספירה לאחור אם קבעתם שעה.'], ['ברגע הפתיחה', 'הירח מגיע לאמצע השמיים, הקרן שלו פוגעת בכוכב של הארמון, השערים נפתחים וגל זהב יוצא מהם. רואים את זה גל, הטלוויזיה, וכל מי שהאתר פתוח אצלו.'], ['אחרי הפתיחה', 'עונה על החידון, מצביע לכיתובים וצופה במצגת.']]],
];
const AGuide = () => html`<div class="gd">${GUIDE.map(([t, l]) => html`<details class="sec"><summary><h2>${t}</h2></summary><dl class="guide">${l.map(([n, d, k, , at]) => html`<dt>${n}</dt><dd>${d}${k && html` <button class="link" onClick=${() => goTo(k, at === undefined ? n : at)}>לקחת אותי לשם</button>`}</dd>`)}</dl></details>`)}</div>`;
const Sec = ({ t, sub, children, cls = '', at }) => html`<section class=${'sec ' + cls} data-at=${at}><header><h2>${t}</h2>${sub && html`<p>${sub}</p>`}</header>${children}</section>`;
function AOpen({ a }) {
  useTick(); const [d, setD] = useState(S.cfg.event.date), [h, setH] = useState(() => a.plan.steps.find(x => x.k === 'open')?.time || '21:00'), [peek, setPeek] = useState(false);
  const open = async () => { if (await ask('לפתוח לגל עכשיו?', 'האתר ייפתח אצלו מיד, עם הגל הגדול.', 'לפתוח לחתן')) adm('open'); };
  const lock = async () => { if (await ask('לנעול בחזרה?', 'גל יחזור למסך הנעול. התשובות נשמרות.' + (a.show.on ? ' המצגת תיעצר.' : ''), 'לנעול')) adm('lock'); };
  const sched = async () => { const at = ilToMs(d, h); if (!(at > now())) return toast('צריך לבחור זמן בעתיד'); if (await ask('לקבוע פתיחה אוטומטית?', `האתר ייפתח לגל ב${dayText(d)}, בשעה ${h}. עד אז הוא יראה ספירה לאחור.`, 'לקבוע')) adm('schedule', { at }); };
  return html`${peek && html`<${MoonPeek} close=${() => setPeek(false)} />`}
    <section class=${'gate ' + (a.open ? 'op' : '')}><div><h2>${a.open ? 'האתר פתוח לגל' : a.openAt ? 'נפתח לגל אוטומטית' : 'האתר נעול לגל'}</h2><p>${a.open ? (a.games.quiz.self ? 'גל יכול לענות על החידון ולצפות במצגת.' : 'גל יכול להצביע לכיתוב ולצפות במצגת.') : a.openAt ? `${fmt(a.openAt, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmt(a.openAt, { hour: '2-digit', minute: '2-digit' })}` : 'גל רואה "' + S.cfg.texts.lockedTitle + '". האורחים ממשיכים לשחק כרגיל.'}</p></div>${a.open ? html`<button class="btn gold big" onClick=${() => goTo('show')}>הבא: המצגת</button><button class="btn line" onClick=${lock}>לנעול בחזרה</button>` : html`<button class="btn gold big" onClick=${open}>פתח לחתן</button>`}</section>
    ${!a.open && html`<${Sec} t="פתיחה אוטומטית" sub="לפי שעון ישראל">${a.openAt ? html`<button class="btn line" onClick=${async () => { if (await ask('לבטל את הפתיחה האוטומטית?', 'האתר יישאר נעול עד שתפתחו אותו או תקבעו שעה חדשה.', 'לבטל את הפתיחה', 'להשאיר')) adm('schedule', { at: null }); }}>לבטל את הפתיחה האוטומטית</button>` : html`<div class="row"><label class="field"><span class="lab">תאריך</span><input type="date" value=${d} onInput=${e => setD(e.target.value)} /></label><label class="field"><span class="lab">שעה</span><input type="time" value=${h} onInput=${e => setH(e.target.value)} /></label></div><button class="btn gold" onClick=${sched}>לקבוע פתיחה</button>`}<//>`}
    ${S.cfg.vis.moon && html`<${Sec} t="פתיחת הירח" sub="רק אתם רואים את זה. האתר לא ייפתח לגל."><button class="btn line" onClick=${() => setPeek(true)}>לראות את הפתיחה עכשיו</button><//>`}
    ${isDemo() && html`<${Sec} t="בחזרה"><button class="btn line" onClick=${() => adm('schedule', { at: now() + 30000 })}>לפתוח לגל עוד 30 שניות</button><//>`}`;
}
const ADemo = () => isDemo() ? html`<${Sec} t="בחזרה" sub="16 אורחים מומצאים נכנסים אחד אחרי השני"><div class="row wrap"><button class="btn gold" onClick=${async () => { if (await plan({ act: 'fast' })) setTab('plan'); }}>להריץ את כל הערב מהר</button><button class="btn line" onClick=${() => adm('schedule', { at: now() + 30000 })}>לפתוח לגל עוד 30 שניות</button><a class="btn line" href="#screen-demo" target="_blank" rel="noopener">הטלוויזיה של החזרה</a></div><//>`
  : html`<${Sec} t="מצב חזרה" sub="עותק נפרד עם 16 אורחים מומצאים. האורחים והתשובות האמיתיים לא משתנים."><div class="row wrap"><button class="btn gold" onClick=${() => demo('start')}>להתחיל חזרה</button><button class="btn line" onClick=${() => setDemo(true)}>להצטרף לחזרה שכבר רצה</button></div><//>`;
const AQr = () => { const pub = location.href.split('#')[0]; return html`<div class="qr"><img src="qr.png?v=5" alt="קוד QR" /><div><a class="btn gold" href="qr-print.png?v=5" download="gal-qr.png">להוריד להדפסה</a><button class="btn line" onClick=${async () => { try { await navigator.clipboard.writeText(pub); toast('הקישור הועתק'); } catch { toast(pub); } }}>להעתיק קישור</button></div></div>`; };
function ACodes({ a }) { const [codes, setCodes] = useState(false);
  return html`<${Sec} t="מי מחזיק כל תפקיד"><ul class="devs">${[0, 1].map(i => html`<li>מנהל ${i + 1}: ${a.admins[i] ? `${a.admins[i].label || 'מכשיר'}${i === a.me ? ', המכשיר הזה' : ''}` : 'פנוי'}</li>`)}<li>חתן: ${a.groomAt ? 'נתפס ב-' + fmt(a.groomAt, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'פנוי'}</li></ul><//>
    <${Sec} t="הקודים" sub="הקוד מחזיר את התפקיד במכשיר חדש, והמכשיר הישן מתנתק. שמרו צילום מסך.">${codes ? html`<dl class="codes"><dt>הקוד של המכשיר הזה</dt><dd dir="ltr">${a.code}</dd>${a.groomCode && html`<dt>הקוד של גל</dt><dd dir="ltr">${a.groomCode}</dd>`}</dl>` : html`<button class="btn line" onClick=${() => setCodes(true)}>להציג קודי שחזור</button>`}<//>`; }
const slideName = (k, a) => { const [x, id] = k.split(':'), qs = a.games.quiz.questions, i = qs.findIndex(q => q.id === id);
  return { title: 'פתיחה', board: 'טבלת מובילים', future: 'בעוד עשר שנים', greet: 'ברכות', surf: 'אלופי הגלישה', caption: 'כיתובים והצבעה', winner: 'הכיתוב המנצח', end: 'סיום' }[x] || (x === 'q' ? `שאלה ${i + 1}` : x === 'a' ? (a.games.quiz.self ? `תשובה ${i + 1}` : `שאלה ${i + 1}`) : (x === 'g' ? 'ברכה: ' : '') + (a.guests[id]?.name || '')); };
function AShow({ a }) { const demo1 = isDemo() ? '#screen-demo' : '#screen';
  const i = a.keys.indexOf(a.show.key), s = (x, p) => ((x === 'next' || x === 'prev') && tooFast()) ? null : adm('show', { act: x, ...p }), cur = a.show.key;
  useEffect(() => { const k = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || !S?.admin?.show.on || dialog) return; const x = e.key === 'ArrowLeft' ? 'next' : e.key === 'ArrowRight' ? 'prev' : null; if (x) { e.preventDefault(); s(x, { from: S.admin.show.key }); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return html`${!a.show.on ? html`<section class="gate"><div><h2>${a.show.started ? 'המצגת עצורה' : 'מוכנים לגל הגדול?'}</h2><p>${a.open ? 'פותחים את המסך הגדול בטלוויזיה, ואז מתחילים. מרגע ההתחלה אי אפשר לשנות תשובות.' : 'קודם פותחים את האתר לגל.'}</p></div>${a.open ? html`<button class="btn gold big" onClick=${() => s('start')}>${a.show.started ? 'להמשיך' : 'להתחיל'}</button>` : html`<button class="btn gold big" onClick=${() => setTab('open')}>לפתוח לגל</button>`}</section>`
      : html`<div class="remote"><div class="stage mini"><${Slide} key=${cur + (a.live.right || '')} s=${{ key: cur, ...a.live }} still /></div><p class="pos">${slideName(cur, a)}, ${i + 1} מתוך ${a.keys.length}. ${a.keys[i + 1] ? 'הבאה: ' + slideName(a.keys[i + 1], a) : ''}</p>${a.live.opts && !a.live.answered && a.games.quiz.self && html`<p class="lead">גל עוד לא ענה</p>`}<div class="pn"><button class="btn line" disabled=${i <= 0} onClick=${() => s('prev', { from: cur })}>הקודמת</button><button class="btn gold" disabled=${i >= a.keys.length - 1} onClick=${() => s('next', { from: cur })}>הבאה</button></div></div>`}
    <div class="row wrap"><a class="btn line" href=${demo1} target="_blank" rel="noopener">המסך הגדול לטלוויזיה</a>${!isDemo() && html`<p class="tvurl"><span>בדפדפן של הטלוויזיה:</span><b dir="ltr">gal-bar-mitzva.netlify.app/tv</b></p>`}${a.show.on && html`<button class="btn line" onClick=${async () => { if (await ask('לעצור את המצגת?', 'אפשר להמשיך אחר כך מאותו מקום.', 'לעצור')) s('stop'); }}>לעצור</button>`}${a.show.started && html`<button class="btn line" onClick=${async () => { if (await ask('לאפס את המצגת?', 'המצגת תחזור להתחלה, התוצאות יוסתרו ואפשר יהיה שוב לענות.', 'לאפס')) s('reset'); }}>לאפס מצגת</button>`}</div>
    <${Sec} at="גל של כולם" t=${S.cfg.texts.shakeTitle} sub="כולם מנענעים את הטלפון, והגל בטלוויזיה גדל עד שהוא נשבר">${shaking(0) ? html`<button class="btn line" onClick=${() => adm('shake', { act: 'stop' })}>לעצור את הגל</button>` : html`<button class="btn gold" onClick=${async () => { if (!a.show.on || await ask('להתחיל גל של כולם?', 'המצגת תפסיק לרגע, וכולם יתבקשו להרים את הטלפונים.', 'להתחיל')) adm('shake'); }}>להתחיל גל של כולם</button>`}<//>
    <${Switch} on=${a.results} set=${async v => { if (!v || await ask('לגלות את התוצאות לכולם?', 'כל האורחים וגל יראו מה כולם ענו.', 'לגלות')) adm('results', { value: v }); }} label="תוצאות גלויות לכולם" sub="נדלק לבד בשקופית הסיום" />
    ${a.show.on && html`<${Sec} t="קפיצה לשקופית"><div class="jump">${a.keys.map(k => html`<button key=${k} disabled=${!a.show.on} aria-current=${k === cur ? 'true' : null} onClick=${() => s('go', { key: k })}>${slideName(k, a)}</button>`)}</div><//>`}`;
}
function Upload({ k, label }) { const id = S.admin.images[k], [b, setB] = useState(false);
  const pick = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; setB(true);
    try { const url = URL.createObjectURL(f), im = new Image(); im.src = url; await im.decode(); const r = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * r; c.height = im.height * r; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); if (await act('upload', { key: k, data: c.toDataURL('image/jpeg', .85).split(',')[1] })) toast('התמונה עלתה'); }
    catch { toast('לא הצלחתי לקרוא את התמונה. נסו קובץ JPG או PNG'); } setB(false); };
  return html`<div class="upload">${id ? html`<img src=${imgUrl(id)} alt="" />` : html`<div class="noimg"><${Duck} /></div>`}<div><b>${label}</b><label class="btn line">${b ? 'מעלה…' : id ? 'להחליף תמונה' : 'להעלות תמונה'}<input type="file" accept="image/*" disabled=${b} onChange=${pick} /></label>${id && html`<button class="link" onClick=${async () => { if (await ask('להסיר את התמונה?', '', 'להסיר')) adm('set', { what: 'image', key: k }); }}>להסיר</button>`}</div></div>`; }
function QEdit({ q }) { const Q = p => adm('question', p); return html`<div class="qed"><${Field} area label="השאלה" value=${q.q} max=${180} save=${v => Q({ id: q.id, act: 'text', value: v })} />${q.opts.map((o, j) => html`<div class="optrow" key=${o.id}><${Field} label=${`אפשרות ${j + 1}`} value=${o.t} max=${90} save=${v => Q({ id: q.id, act: 'opt', opt: o.id, value: v })} /><button class="link" onClick=${async () => { if (await ask('למחוק את האפשרות?', 'מי שבחר בה יצטרך לענות שוב.', 'למחוק')) Q({ id: q.id, act: 'delOpt', opt: o.id }); }}>מחיקה</button></div>`)}
      <div class="row wrap"><button class="btn line" onClick=${() => Q({ id: q.id, act: 'addOpt' })}>עוד אפשרות</button></div></div>`; }
const Prompts = ({ a }) => html`${a.games.future.prompts.map(p => html`<div class="optrow" key=${p.id}><${Field} label="שאלה" value=${p.t} max=${120} save=${v => adm('prompt', { id: p.id, act: 'text', value: v })} /><button class="link" onClick=${async () => { if (await ask('למחוק את השאלה?', 'גם התשובות עליה יימחקו.', 'למחוק')) adm('prompt', { id: p.id, act: 'del' }); }}>מחיקה</button></div>`)}<button class="btn line" onClick=${() => adm('prompt', { act: 'add' })}>שאלה חדשה</button>`;
const Game = ({ k, t, at, children }) => html`<details class="sec gm" data-at=${at}><summary><h2>${t}</h2><small>${S.admin.games[k].on ? 'פעיל' : 'כבוי'}</small></summary>${children}</details>`;
function AGames({ a }) {
  const G = a.games, T = S.cfg.texts, [ed, setEd] = useState(null), Q = p => adm('question', p);
  const on = (k, l) => html`<${Switch} on=${G[k].on} set=${v => adm('set', { what: 'game', key: k, value: v })} label=${l} />`;
  return html`<${Game} k="quiz" at="חידון" t=${T.quizTitle}>${on('quiz', 'המשחק פעיל')}
    <ol class="qlist">${G.quiz.questions.map((q, i) => html`<li key=${q.id}>${ed === q.id ? html`<div class="qed"><${QEdit} q=${q} /><button class="btn gold" onClick=${() => setEd(null)}>סיום</button></div>`
      : html`<button class="qt" onClick=${() => setEd(q.id)}>${q.q}</button><div class="mini-acts"><button class="link" disabled=${!i} onClick=${() => Q({ id: q.id, act: 'up' })}>למעלה</button><button class="link" disabled=${i === G.quiz.questions.length - 1} onClick=${() => Q({ id: q.id, act: 'down' })}>למטה</button><button class="link" onClick=${() => setEd(q.id)}>עריכה</button><button class="link" onClick=${async () => { if (await ask('למחוק את השאלה?', q.q, 'למחוק')) Q({ id: q.id, act: 'del' }); }}>מחיקה</button></div>`}</li>`)}</ol><button class="btn line" onClick=${() => Q({ act: 'add' })}>שאלה חדשה</button><//>
    <${Game} k="future" at="עתיד" t=${T.futureTitle}>${on('future', 'המשחק פעיל')}<${Prompts} a=${a} /><//>
    <${Game} k="caption" at="כיתוב" t=${T.captionTitle}>${on('caption', 'המשחק פעיל')}<${Switch} on=${G.caption.voting} set=${v => adm('set', { what: 'voting', value: v })} label="ההצבעה פתוחה" sub="עובדת רק אחרי שהאתר נפתח לגל" /><${Upload} k="caption" label="תמונת הילדות המצחיקה" /><//>
    ${[['greet', T.greetTitle], ['photos', T.photosTitle], ['surf', T.surfTitle]].map(([k, t]) => html`<${Game} key=${k} k=${k} t=${t}>${on(k, 'המשחק פעיל')}<//>`)}`;
}
function AAnswers({ a }) {
  const G = a.games, L = Object.entries(a.guests).sort((x, y) => y[1].at - x[1].at), del = (uid, act, key) => adm('guest', { uid, act, key });
  const X = useRef(({ uid, act, k, what }) => html`<button class="link" onClick=${async () => { if (await ask('למחוק את התשובה?', what, 'למחוק')) del(uid, act, k); }}>מחיקה</button>`).current;
  const n = f => L.filter(([, g]) => f(g)).length, un = L.filter(([u]) => a.todo[u]?.length);
  const st = (k, one, many) => html`<li><b>${k}</b> ${k === 1 ? one : many}</li>`; return html`<ul class="stats row3">${st(L.length, 'נכנס', 'נכנסו')}${st(n(g => Object.keys(g.quiz).length), 'שיחק בחידון', 'שיחקו בחידון')}${st(n(g => Object.keys(g.future).length), 'ניחש עתיד', 'ניחשו עתיד')}${st(n(g => g.greet), 'הקליט ברכה', 'הקליטו ברכה')}</ul>${G.quiz.self && html`<${Sec} t="התשובות של גל"><button class="btn line" onClick=${() => playAs('groom')}>להיכנס בתור גל</button>${Object.keys(a.groom.quiz).length ? html`<div class="ans">${G.quiz.questions.filter(q => a.groom.quiz[q.id]).map(q => html`<p><small>${q.q}</small><span>${q.opts.find(o => o.id === a.groom.quiz[q.id])?.t}</span><button class="link" onClick=${() => adm('groomClear', { key: q.id })}>מחיקה</button></p>`)}</div>` : html`<p class="soft">גל עוד לא ענה.</p>`}<//>`}
    ${!a.show.started && L.length > 0 && html`<${Sec} t="מי עוד לא סיים">${un.length ? html`<ul class="miss">${un.map(([u, g]) => html`<li key=${u}><b>${g.name}</b><span>${a.todo[u].map(x => gName(x.k) + (x.n > 1 ? ` (עוד ${x.n})` : '')).join(', ')}</span></li>`)}</ul><button class="btn gold" onClick=${async () => { if (await ask('לשלוח תזכורת?', un.map(([, g]) => g.name).join(', '), 'לשלוח') && await adm('nudge')) toast('התזכורת נשלחה'); }}>להזכיר למי שלא סיים</button>` : html`<p class="lead">כולם סיימו!</p>`}<//>`}<${Sec} t="האורחים">${!L.length && html`<p class="soft">עוד אף אחד לא נכנס. שלחו את הקישור או את ה-QR.</p>`}
    ${L.map(([uid, g]) => html`<div class="grow" key=${uid}><div class="gacts"><button class="btn line" onClick=${() => playAs(uid)}>להיכנס בתור</button><${KillGuest} uid=${uid} g=${g} /></div><details class="gst"><summary><b>${g.name}</b><small>חידון ${Object.keys(g.quiz).length}, עתיד ${Object.keys(g.future).length}, כיתוב ${g.caption ? 'יש' : 'אין'}${g.surf ? `, גלישה ${g.surf}` : ''}${a.votes[uid] ? (a.votes[uid] === 1 ? ', קול אחד' : `, ${a.votes[uid]} קולות`) : ''}</small></summary><div class="ans"><${Field} label="שם" value=${g.name} max=${24} save=${v => adm('guest', { uid, act: 'name', value: v })} />
      ${g.caption && html`<p><small>כיתוב</small><span>${g.caption}</span><${X} uid=${uid} act="caption" what=${g.caption} /></p>`}${G.future.prompts.filter(p => g.future[p.id]).map(p => html`<p><small>${p.t}</small><span>${g.future[p.id]}</span><${X} uid=${uid} act="future" k=${p.id} what=${g.future[p.id]} /></p>`)}
      ${G.quiz.questions.filter(q => g.quiz[q.id]).map(q => html`<p><small>${q.q}</small><span>${q.opts.find(o => o.id === g.quiz[q.id])?.t}</span><${X} uid=${uid} act="quiz" k=${q.id} what=${q.q} /></p>`)}
${g.surf && html`<p><small>${S.cfg.texts.surfTitle}</small><span>${g.surf}</span><${X} uid=${uid} act="surf" what=${'שיא: ' + g.surf} /></p>`}${g.greet && html`<p><small>ברכה בקול</small><audio controls preload="none" src=${audUrl(g.greet)}></audio></p>`}</div></details></div>`)}<//>`;
}
const TX = [['מסך הפתיחה', [['heroKicker', 'מעל השם'], ['heroName', 'השם הגדול'], ['invite', 'טקסט ההזמנה'], ['countTitle', 'מעל הספירה לאחור'], ['countDone', 'כשהאירוע מתחיל'], ['btnGuest', 'כפתור אורח'], ['btnGroom', 'כפתור חתן'], ['btnAdmin', 'כפתור מנהל']]],
  ['אורחים ומשחקים', [['nameTitle', 'בקשת השם'], ['nameHint', 'הסבר לשם'], ['gamesTitle', 'כותרת המשחקים'], ['gamesHint', 'הסבר המשחקים'], ['quizTitle', 'שם החידון'], ['quizHint', 'הסבר החידון'], ['futureTitle', 'שם משחק העתיד'], ['futureHint', 'הסבר משחק העתיד'], ['captionTitle', 'שם משחק הכיתוב'], ['captionHint', 'הסבר הכיתוב'], ['extraTitle', 'כותרת החלק השני'], ['greetTitle', 'שם הברכה'], ['greetHint', 'הסבר הברכה'], ['photosTitle', 'שם התמונות'], ['photosHint', 'הסבר התמונות'], ['surfTitle', 'שם הגלישה'], ['surfHint', 'הסבר הגלישה'], ['shakeTitle', 'שם הגל של כולם'], ['shakeHint', 'הסבר הנענוע'], ['certTitle', 'שם התעודה'], ['certText', 'המשפט בתעודה']]],
  ['גל', [['lockedTitle', 'מסך נעול, כותרת'], ['lockedText', 'מסך נעול, טקסט'], ['lockedCount', 'מעל הספירה לפתיחה'], ['unlockTitle', 'ברגע הפתיחה'], ['unlockBtn', 'כפתור הכניסה'], ['nick', 'הכינוי של גל'], ['groomTitle', 'אחרי הפתיחה, כותרת'], ['groomHint', 'אחרי הפתיחה, טקסט']]],
  ['מצגת', [['showTitle', 'שקופית פתיחה'], ['showSub', 'מתחת לכותרת'], ['greetShow', 'שקופית הברכות'], ['greetShowSub', 'מתחת לברכות'], ['showEnd', 'שקופית סיום'], ['showEndSub', 'מתחת לסיום']]]];
const PAL = [['ליל זהב', '#081a33', '#e3b75f', '#f7efdd'], ['ים עמוק', '#06282d', '#e8c37a', '#f2f3e4'], ['יין', '#2b0b1c', '#e2b56a', '#f8ecdf'], ['כסף', '#10151f', '#c9d3df', '#f3f5f8']];
const EventF = () => { const E = S.cfg.event, set = (what, key, value) => adm('set', { what, key, value }); return html`<div class="row"><${Field} label="תאריך" type="date" value=${E.date} save=${x => set('event', 'date', x)} /><${Field} label="שעה" type="time" value=${E.time} save=${x => set('event', 'time', x)} /></div><${Field} label="מקום" value=${E.place} save=${x => set('event', 'place', x)} /><${Field} label="הערה" ph="לא חובה" value=${E.note} save=${x => set('event', 'note', x)} />`; };
const Colors = () => { const th = S.cfg.theme, set = (what, key, value) => adm('set', { what, key, value }); return html`<div class="pals">${PAL.map(([n, bg, gold, ink]) => html`<button aria-pressed=${th.bg === bg && th.gold === gold ? 'true' : 'false'} onClick=${() => set('theme', null, { bg, gold, ink })}><i style=${`background:linear-gradient(160deg,${bg} 55%,${gold} 55%)`}></i>${n}</button>`)}</div><div class="row">${[['bg', 'רקע'], ['gold', 'זהב'], ['ink', 'טקסט']].map(([k, l]) => html`<label class="color">${l}<input type="color" value=${th[k]} onChange=${e => set('theme', null, { [k]: e.target.value })} /></label>`)}</div>`; };
const AEvent = () => html`<${Sec} t="פרטי האירוע" sub="האתר פתוח לכל מי שיש לו קישור, אז בלי כתובת מדויקת"><${EventF} /><//>`;
const AColors = () => html`<${Sec} t="צבעים"><${Colors} /><//><${Sec} t="תמונה בהזמנה"><${Upload} k="hero" label="תמונה של גל, לא חובה" /><//>`;
function AOnoff() { const { vis } = S.cfg, set = (what, key, value) => adm('set', { what, key, value }), v = (k, l, s) => html`<${Switch} key=${k} on=${vis[k]} set=${x => set('vis', k, x)} label=${l} sub=${s} />`;
  return html`<${Sec} t="במסך הפתיחה">${v('details', 'פרטי האירוע')}${v('countdown', 'ספירה לאחור לאירוע')}${v('moon', 'הירח והארמון', 'גם ברגע הפתיחה')}${v('shadows', 'הצל בחלון', 'חלון נדלק לכל אורח שנכנס')}<//>
    <${Sec} t="בטלוויזיה">${v('sound', 'צלילים', 'גם אצל גל')}${v('arrivals', 'שמות צפים', 'השם של כל אורח שנכנס')}${v('wall', 'קיר התמונות', 'כשאין מצגת')}${v('frame', 'מסגרת זהב לתמונות')}${v('storm', 'הים משתנה', 'סוער ככל שיותר אורחים עונים')}${vis.storm && html`<${Field} label="כמה אורחים צפויים" type="number" value=${String(S.cfg.goal)} save=${x => set('goal', null, x)} />`}${v('names', 'שמות הכותבים')}${S.admin?.games.quiz.self && v('board', 'טבלת מובילים')}<//>
    <${Sec} t="אחרי המצגת">${v('guestResults', 'אורחים רואים את התשובות של כולם')}${v('groomResults', 'גל רואה את התשובות של כולם')}<//>`; }
const ATexts = () => html`${TX.map(([t, l]) => html`<details class="sec txt"><summary><h2>${t}</h2></summary><div class="tgrid">${l.map(([k, n]) => html`<${Field} key=${k} label=${n} value=${S.cfg.texts[k]} save=${x => adm('set', { what: 'text', key: k, value: x })} />`)}</div></details>`)}`;

// ---------- שורש ----------
function Dialog() { const r = useRef(), d = dialog; useEffect(() => { if (d && !r.current.open) r.current.showModal ? r.current.showModal() : r.current.classList.add('old'); }, [d]); if (!d) return null; const end = v => { dialog = null; r.current?.close?.(); d.r(v); draw(); };
  return html`<dialog ref=${r} onCancel=${e => { e.preventDefault(); end(false); }}><h2>${d.title}</h2>${d.text && html`<p>${d.text}</p>`}<div class="row"><button class="btn gold" onClick=${() => end(true)}>${d.yes}</button>${d.no && html`<button class="btn line" onClick=${() => end(false)}>${d.no}</button>`}</div></dialog>`; }
function DemoBar() { const b = (k, n) => html`<button aria-current=${persona === k ? 'true' : null} onClick=${() => setDemo(true, k)}>${n}</button>`;
  return html`<div class="demobar"><b>חזרה</b>${b(null, 'מנהל')}${b('groom', 'גל')}${b('guest', 'אורח')}<a href="#screen-demo" target="_blank" rel="noopener">טלוויזיה</a><button class="end" onClick=${async () => { if (await ask('לסיים את החזרה?', 'החזרה תימחק עם כל מה שעשיתם בה. הנתונים האמיתיים לא משתנים.', 'לסיים ולנקות')) demo('end'); }}>לסיים ולנקות</button><button onClick=${() => setDemo(false)}>לצאת בלי למחוק</button></div>`; }
function App() {
  useAwake(!!S && (isScreen() || !!S.admin?.show.on || shaking(0)));
  const [, f] = useState(); subs.add(f); // הרשמה מיידית, כדי שתשובה מהירה מהשרת לא תלך לאיבוד
  let v; if (!S) v = html`<main class="boot"><${Rule} />${!net && html`<p>מתחברים… בודקים שיש אינטרנט</p>`}</main>`;
  else if (isScreen()) v = html`<${Screen} />`; else if (S.role === 'groom') v = S.open ? html`<${Groom} key="g" />` : html`<${Locked} key="l" />`;
  else if (S.role === 'admin') v = html`<${Admin} />`; else v = place === 'guest' ? html`<${Guest} />` : html`<${Home} />`;
  return html`${isDemo() && !isScreen() && html`<${DemoBar} />`}${v}${moonShow && S && S.role !== 'groom' && !isScreen() && html`<${MoonPeek} auto mute=${S.role !== 'admin'} close=${() => { moonShow = false; draw(); }} />`}${S && !PV && html`<${MsgPop} />`}${S?.nudge && !PV && html`<${NudgePop} />`}${S?.role === 'admin' && Listening()}<${Dialog} />${(toastMsg || (S && !net)) && html`<div class="toast" role="status">${toastMsg || (qGet().length ? 'אין חיבור. התשובות שמורות בטלפון ויישלחו לבד' : 'אין חיבור. מנסים שוב…')}</div>`}`;
}
for (const f of ['400 20px "Suez One"', '600 15px Assistant']) document.fonts.load(f, 'גל 0123').catch(() => {});
render(PV ? html`<${Preview} />` : html`<${App} />`, document.getElementById('app')); poll();
