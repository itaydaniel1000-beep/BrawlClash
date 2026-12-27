import { html, render, useState, useEffect, useRef } from './preact.js';
import { sea, tide, confetti, breakWave } from './sea.js?v=2';

const LOCAL = ['127.0.0.1', 'localhost'].includes(location.hostname);
const API = LOCAL ? '' : 'https://gal-bar-mitzva.netlify.app';
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
let token = ls.get('gal-token');
if (!token) { token = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''); ls.set('gal-token', token); }
try { navigator.storage?.persist?.(); } catch {}
const imgUrl = id => id ? `${API}/img/${id}` : null;

// ---------- חיבור לשרת ----------
let S = null, skew = 0, net = true, toastMsg = null, dialog = null, place = ls.get('gal-place') || 'home', timer, busy = false, lastTouch = Date.now();
const subs = new Set(), draw = () => subs.forEach(f => f({}));
const isScreen = () => location.hash === '#screen', isPlay = () => location.hash === '#play';
const now = () => Date.now() + skew;
const num = v => parseInt(v, 10) || 0;
async function call(op, p, extra) {
  const c = new AbortController(), k = setTimeout(() => c.abort(), 15000);
  try { const r = await fetch(API + '/api', { method: 'POST', body: JSON.stringify({ token, op, p, ...extra }), signal: c.signal }); const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error || 'תקלה רגעית'), { known: true, status: r.status }); return j; }
  finally { clearTimeout(k); }
}
function accept(j) {
  skew = j.now - Date.now(); if (j.same) return;
  if (S && num(j.v) < num(S.v) && num(S.v) - num(j.v) < 1000 && num(j.v) > 1) return; // תשובה ישנה שהגיעה באיחור
  S = j; const t = j.cfg.theme, r = document.documentElement.style; r.setProperty('--bg', t.bg); r.setProperty('--gold', t.gold); r.setProperty('--ink', t.ink);
  document.querySelector('meta[name=theme-color]').content = t.bg;
}
function every() {
  const idle = Date.now() - lastTouch > 300000;
  if (isScreen()) return 1500;
  if (S?.role === 'groom') return S.open ? (S.live ? 1500 : 2500) : idle ? 3000 : 1500;
  if (S?.role === 'admin') return idle ? 10000 : 2000;
  if (S?.guest?.live) return 1800;
  return idle ? 15000 : 4000;
}
async function poll() {
  clearTimeout(timer); if (busy) return; busy = true;
  try { const j = await call('poll', {}, { since: S?.v, screen: isScreen() || undefined }), was = net; net = true; accept(j); if (!j.same || !was) draw(); }
  catch { if (net) { net = false; draw(); } }
  busy = false; if (!document.hidden) timer = setTimeout(poll, net ? every() : 3000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastTouch = Date.now(); poll(); } });
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { const wasIdle = Date.now() - lastTouch > 300000; lastTouch = Date.now(); if (wasIdle) poll(); }, { passive: true });
addEventListener('hashchange', () => { S = null; draw(); poll(); });

let chain = Promise.resolve();
function act(op, p) {
  const run = chain.then(async () => { try { const j = await call(op, p); net = true; if (!isScreen()) accept(j); draw(); return true; } catch (e) { toast(e.known ? e.message : 'אין חיבור כרגע. נסו שוב בעוד רגע'); return false; } });
  chain = run.catch(() => {}); return run;
}
const adm = (op, p) => act('admin.' + op, p);
let tt; function toast(m) { toastMsg = m; clearTimeout(tt); tt = setTimeout(() => { toastMsg = null; draw(); }, 4200); draw(); }
const ask = (title, text, yes, no = 'ביטול') => new Promise(r => { dialog = { title, text, yes, no, r }; draw(); });
const go = p => { place = p; ls.set('gal-place', p); scrollTo(0, 0); draw(); };
const device = () => { const u = navigator.userAgent; return /iPhone|Android.*Mobile/i.test(u) ? 'טלפון' : /iPad|Android/i.test(u) ? 'טאבלט' : 'מחשב'; };

// ---------- זמן ישראל ----------
function ilToMs(d, t) { const g = Date.parse(`${d}T${t}:00Z`); const off = x => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jerusalem', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(x).map(p => [p.type, p.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - x; }; return g - off(g - off(g)); }
const fmt = (ms, o) => new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', ...o }).format(ms);
const dayText = d => fmt(Date.parse(d + 'T12:00:00Z'), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

// ---------- חלקים ----------
const Canvas = ({ paint, cls, label }) => { const r = useRef(); useEffect(() => paint(r.current), []); return html`<canvas ref=${r} class=${cls} role=${label ? 'img' : null} aria-label=${label} aria-hidden=${label ? null : 'true'}></canvas>`; };
function Sea({ word, size = .5, cy = .5, cls = '' }) { const o = useRef({}); o.current = { word, size, cy }; return html`<${Canvas} cls=${'sea ' + cls} paint=${c => sea(c, () => o.current)} />`; }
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

// ---------- מסך פתיחה ----------
function Home() {
  useTick(); const { cfg, free } = S, T = cfg.texts, E = cfg.event, at = ilToMs(E.date, E.time);
  const [rec, setRec] = useState(false), [code, setCode] = useState('');
  const claim = async role => {
    const ok = await ask(role === 'groom' ? 'להיות חתן הבר מצווה?' : 'להיות מנהל?', role === 'groom' ? 'רק לגל! יש מקום למכשיר אחד, ואי אפשר להחזיר את התפקיד.' : 'יש מקום לשני מכשירי מנהל בלבד, ואי אפשר להחזיר את התפקיד.', role === 'groom' ? 'כן, אני גל' : 'כן, אני המנהל');
    if (ok && await act('claim', { role, label: device() })) scrollTo(0, 0);
  };
  return html`<main class="home">
    <section class="hero">
      <${Sea} word=${T.heroName} size=${.62} cy=${.5} />
      <h1><span class="kicker">${T.heroKicker}</span><span class="vh">${T.heroName}</span></h1>
    </section>
    <section class="invite">
      ${cfg.images.hero && html`<img class="heroimg" src=${imgUrl(cfg.images.hero)} alt="גל" />`}
      <p class="lead">${T.invite}</p>
      <div class="enter">
        <button class="btn gold big" onClick=${() => go('guest')}>${T.btnGuest}</button>
        ${(free.groom || free.admin) && html`<div class="roles">
          ${free.groom && html`<button class="btn line" onClick=${() => claim('groom')}>${T.btnGroom}</button>`}
          ${free.admin && html`<button class="btn line" onClick=${() => claim('admin')}>${T.btnAdmin}</button>`}
        </div>`}
      </div>
      ${cfg.vis.details && html`<${Rule} /><dl class="when">
        <div class="date"><dt class="vh">תאריך</dt><dd>${dayText(E.date)}</dd></div>
        <div><dt class="vh">שעה</dt><dd class="hour">${E.time}</dd></div>
        <div><dt class="vh">מקום</dt><dd>${E.place}</dd></div>
        ${E.note && html`<div><dt class="vh">הערה</dt><dd class="note">${E.note}</dd></div>`}
      </dl>`}
      ${cfg.vis.countdown && html`<div class="count"><h2>${at > now() ? T.countTitle : T.countDone}</h2>${at > now() && html`<${Tide} to=${at} />`}</div>`}
      <div class="recover">${rec ? html`<form onSubmit=${async e => { e.preventDefault(); await act('recover', { code, label: device() }); }}>
        <label class="field"><span class="lab">קוד שחזור</span><input value=${code} onInput=${e => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX" dir="ltr" autocomplete="off" autocapitalize="characters" /></label><button class="btn line">שחזור התפקיד</button></form>`
        : html`<button class="link" onClick=${() => setRec(true)}>החלפתם מכשיר? יש לי קוד שחזור</button>`}</div>
    </section></main>`;
}

// ---------- חידון ----------
function Quiz({ qs, mine, onAnswer, back, title, hint, locked, doneText }) {
  const firstOpen = Math.max(0, qs.findIndex(q => !mine[q.id])), [i, setI] = useState(firstOpen), [fin, setFin] = useState(qs.length > 0 && qs.every(q => mine[q.id])), t = useRef();
  useEffect(() => () => clearTimeout(t.current), []);
  const q = qs[Math.min(i, qs.length - 1)], done = qs.filter(q => mine[q.id]).length, [sel, setSel] = useState({});
  if (!q) return html`<${Page} back=${back} title=${title}><p class="lead">עוד אין כאן שאלות.</p><//>`;
  const pick = async o => { if (locked) return; setSel({ ...sel, [q.id]: o }); const ok = await onAnswer(q.id, o); setSel(s => { const n = { ...s }; delete n[q.id]; return n; });
    if (ok) { clearTimeout(t.current); t.current = setTimeout(() => { if (i + 1 < qs.length) setI(i + 1); else setFin(true); }, 550); } };
  if (fin) return html`<${Page} back=${back} title=${title}><div class="donebox"><p class="huge">${done}/${qs.length}</p><p class="lead">${doneText}</p>${!locked && html`<button class="btn line" onClick=${() => { setFin(false); setI(0); }}>לעבור על התשובות</button>`}<button class="btn gold" onClick=${back}>סיימתי</button></div><//>`;
  const cur = sel[q.id] || mine[q.id];
  return html`<${Page} cls="play" back=${back} title=${title} hint=${hint}>
    <div class="prog" role="img" aria-label=${`שאלה ${i + 1} מתוך ${qs.length}`}>${qs.map((x, j) => html`<button key=${x.id} class=${(mine[x.id] ? 'on ' : '') + (j === i ? 'cur' : '')} aria-label=${`שאלה ${j + 1}`} onClick=${() => setI(j)}><i></i></button>`)}</div>
    <div class="qbox" key=${q.id}><h2>${q.q}</h2><div class="opts">${q.opts.map(o => html`<button key=${o.id} class=${'opt ' + (cur === o.id ? 'sel' : '')} aria-pressed=${cur === o.id ? 'true' : 'false'} disabled=${locked} onClick=${() => pick(o.id)}><span>${o.t}</span></button>`)}</div></div>
    <div class="nav2"><button class="link" disabled=${i === 0} onClick=${() => setI(i - 1)}>לשאלה הקודמת</button><button class="link" onClick=${() => i + 1 < qs.length ? setI(i + 1) : setFin(true)}>${i + 1 < qs.length ? 'לשאלה הבאה' : 'לסיום'}</button></div>
  <//>`;
}
const Page = ({ back, title, hint, children, cls = '', backText = 'חזרה' }) => html`<main class=${'page ' + cls}><header class="phead">${back && html`<button class="link back" onClick=${back}>${backText}</button>`}<h1>${title}</h1>${hint && html`<p>${hint}</p>`}<${Rule} /></header>${children}</main>`;
const Photo = ({ id }) => id ? html`<figure class="photo"><img src=${imgUrl(id)} alt="התמונה לכיתוב" /></figure>` : html`<figure class="photo empty"><${Duck} /><figcaption>התמונה המצחיקה בדרך</figcaption></figure>`;
const VoteList = ({ caps, mine, own }) => caps.length ? html`<div class="opts votes">${caps.map(c => html`<button key=${c.uid} class=${'opt ' + (mine === c.uid ? 'sel' : '')} aria-pressed=${mine === c.uid ? 'true' : 'false'} disabled=${c.uid === own} onClick=${() => act('vote', { uid: c.uid })}><span>${c.text}${c.uid === own && html`<small>הכיתוב שלך</small>`}</span></button>`)}</div>` : html`<p class="lead">עוד אין כיתובים.</p>`;

// ---------- אורח ----------
function Guest() {
  const T = S.cfg.texts, g = S.guest, [name, setName] = useState(''), [game, setGame] = useState(null), [hideLive, setHide] = useState(false);
  const admin = S.role === 'admin', home = admin ? () => { location.hash = ''; } : () => go('home');
  useEffect(() => { if (!g?.live) setHide(false); }, [!!g?.live]);
  if (!g) return html`<main class="page join"><div class="joinsea"><${Sea} word=${T.heroName} size=${.7} /></div><h1>${T.nameTitle}</h1><p>${T.nameHint}</p>
    <form onSubmit=${e => { e.preventDefault(); act('join', { name }); }}><input class="bigin" aria-label="השם שלי" value=${name} maxlength="24" onInput=${e => setName(e.target.value)} placeholder="השם שלי" autocomplete="given-name" /><button class="btn gold big" disabled=${name.trim().length < 2}>יאללה, נכנסים</button></form><button class="link" onClick=${home}>חזרה</button></main>`;
  const m = g.me, back = () => { setGame(null); scrollTo(0, 0); };
  if (g.live && !hideLive) return html`<${LivePhone} live=${g.live} vote=${g.vote} mine=${m.vote} own=${g.uid} close=${() => setHide(true)} />`;
  if (game === 'results' && g.results) return html`<${Results} r=${g.results} back=${back} />`;
  if (game === 'quiz' && g.quiz) return html`<${Quiz} qs=${g.quiz} mine=${m.quiz} back=${back} title=${T.quizTitle} hint=${T.quizHint} locked=${g.closed} doneText="הניחושים שלך שמורים. נראה מי באמת מכיר את גל." onAnswer=${(key, value) => act('answer', { game: 'quiz', key, value })} />`;
  if (game === 'future' && g.future) return html`<${Page} back=${back} title=${T.futureTitle} hint=${T.futureHint}><div class="form">${g.future.map(p => g.closed ? html`<div class="ro"><b>${p.t}</b><p>${m.future[p.id] || 'לא ענית'}</p></div>` : html`<${Field} key=${p.id} area label=${p.t} max=${160} value=${m.future[p.id]} ph="כאן כותבים את הנבואה" save=${v => act('answer', { game: 'future', key: p.id, value: v })} />`)}<button class="btn gold" onClick=${back}>סיימתי</button></div><//>`;
  if (game === 'caption' && g.caption) return html`<${Page} back=${back} title=${T.captionTitle} hint=${T.captionHint}><${Photo} id=${g.caption.img} />
    ${g.caption.img && !g.closed && html`<div class="form"><${Field} area label="הכיתוב שלך" max=${120} value=${m.caption} ph="מה הוא חושב בתמונה הזאת?" save=${v => act('answer', { game: 'caption', value: v })} /></div>`}
    ${g.vote ? html`<h2 class="mid">מצביעים לכיתוב הכי מצחיק</h2><${VoteList} caps=${g.vote} mine=${m.vote} own=${g.uid} />` : g.caption.img && html`<p class="soft">ההצבעה תיפתח אחרי שהאתר ייפתח לגל.</p>`}<div class="form"><button class="btn gold" onClick=${back}>סיימתי</button></div><//>`;
  const nq = g.quiz ? g.quiz.filter(q => m.quiz[q.id]).length : 0, nf = g.future ? g.future.filter(p => m.future[p.id]).length : 0;
  const rows = [g.quiz && ['quiz', T.quizTitle, `${nq} מתוך ${g.quiz.length}`, g.quiz.length ? nq / g.quiz.length : 0], g.future && ['future', T.futureTitle, nf ? `${nf} מתוך ${g.future.length}` : 'עוד לא ניחשת', g.future.length ? nf / g.future.length : 0], g.caption && ['caption', T.captionTitle, g.vote ? (m.vote ? 'הצבעת' : 'אפשר להצביע') : !g.caption.img ? 'התמונה בדרך' : m.caption ? 'כתבת כיתוב' : 'עוד לא כתבת', g.vote ? (m.vote ? 1 : 0) : m.caption ? 1 : 0]].filter(Boolean);
  return html`<main class="page"><header class="phead"><p class="hi">שלום, ${m.name}</p><h1>${T.gamesTitle}</h1><p>${T.gamesHint}</p><${Rule} /></header>
    ${g.live && html`<button class="btn gold big wide" onClick=${() => setHide(false)}>המצגת משודרת עכשיו. לצפייה</button>`}
    ${g.results && html`<button class="btn gold big wide" onClick=${() => { setGame('results'); scrollTo(0, 0); }}>לתוצאות ולתשובות של כולם</button>`}
    <nav class="games">${rows.map(([k, t, s, f]) => html`<button key=${k} class="game" onClick=${() => { setGame(k); scrollTo(0, 0); }}><i class="water" style=${`--f:${f}`}><svg viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10c25-12 75-12 100 0s75 12 100 0 75-12 100 0 75 12 100 0v12H0z"/></svg></i><span><b>${t}</b><small>${s}</small></span></button>`)}</nav>
    ${!rows.length && html`<p class="lead">המשחקים סגורים כרגע. חזרו עוד מעט.</p>`}
    <button class="link" onClick=${home}>${admin ? 'חזרה ללוח הניהול' : 'למסך הפתיחה'}</button></main>`;
}

function Results({ r, back }) {
  const tabs = [r.board && ['board', 'טבלה'], r.quiz.length && ['quiz', 'חידון'], r.future.length && ['future', 'עתיד'], r.captions.length && ['cap', 'כיתובים']].filter(Boolean), [t, setT] = useState(tabs[0]?.[0]);
  return html`<${Page} back=${back} title="מה כולם ענו"><div class="tabs" role="tablist">${tabs.map(([k, n]) => html`<button role="tab" aria-selected=${t === k ? 'true' : 'false'} onClick=${() => setT(k)}>${n}</button>`)}</div>
    ${t === 'board' && html`<${Board} rows=${r.board} />`}
    ${t === 'quiz' && r.quiz.map(q => html`<section class="rq" key=${q.id}><h2>${q.q}</h2>${q.opts.map(o => html`<p class=${q.right === o.id ? 'right' : ''}><span>${o.t}</span><small>${(q.by?.[o.id] || []).join(', ')}</small></p>`)}${!q.right && html`<small>גל לא ענה על השאלה הזאת</small>`}</section>`)}
    ${t === 'future' && r.future.map(f => html`<section class="rq"><h2>${f.name}</h2>${f.items.map(x => html`<p class="fu"><small>${x.q}</small><span>${x.a}</span></p>`)}</section>`)}
    ${t === 'cap' && html`<${Photo} id=${r.img} />${r.captions.map(c => html`<section class="rq cap"><h2>${c.text}</h2><small>${c.name}, ${c.votes === 1 ? 'קול אחד' : c.votes + ' קולות'}</small></section>`)}`}
  <//>`;
}
const Board = ({ rows, of }) => rows.length ? html`<ol class="board">${rows.map((r, i) => html`<li key=${r.name} style=${`--i:${i}`} class=${r.score === rows[0].score && r.score ? 'top' : ''}><span>${r.name}</span><b>${r.score}${of ? html`<small>/${of}</small>` : ''}</b></li>`)}</ol>` : html`<p class="lead">עוד אין ניחושים.</p>`;

// ---------- חתן ----------
function Locked() { const T = S.cfg.texts, at = S.openAt; useTick();
  useEffect(() => { ls.set('gal-seen', null); }, []); useEffect(() => { if (at && at <= now()) poll(); });
  return html`<main class="locked"><${Sea} word=${T.heroName} size=${.4} cy=${at ? .3 : .38} cls="full" /><div class="lockbox">${at ? html`<h1>${T.lockedCount}</h1><${Tide} to=${at} /><p>${fmt(at, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmt(at, { hour: '2-digit', minute: '2-digit' })}</p>` : html`<h1 class="soon">${T.lockedTitle}</h1>`}<p class="lead">${T.lockedText}</p></div></main>`; }
function Groom() {
  const T = S.cfg.texts, [stage, setStage] = useState(ls.get('gal-seen') ? 'in' : 'wave'), [v, setV] = useState(null), [hide, setHide] = useState(false);
  useEffect(() => { if (!S.live) setHide(false); }, [!!S.live]);
  if (stage !== 'in') return html`<main class="unlock">${stage === 'wave' ? html`<${Sea} word=${T.heroName} size=${.4} cy=${.38} cls="full" />` : html`<${Sea} word=${T.heroName} size=${.52} cy=${.36} cls="full" /><div class="lockbox"><h1>${T.unlockTitle}</h1><button class="btn gold big" onClick=${() => { ls.set('gal-seen', '1'); setStage('in'); }}>${T.unlockBtn}</button></div>`}<${Canvas} cls="fx" paint=${c => breakWave(c, () => setStage('hello'), () => {})} /></main>`;
  if (S.live && !hide) return html`<${LivePhone} live=${S.live} groom vote=${S.vote?.caps} mine=${S.mine.vote} close=${() => setHide(true)} />`;
  const n = S.quiz.filter(q => S.mine.quiz[q.id]).length;
  if (v === 'quiz') return html`<${Quiz} qs=${S.quiz} mine=${S.mine.quiz} back=${() => setV(null)} title=${T.groomTitle} hint=${T.groomHint} doneText="ענית על הכול. עכשיו נראה מי באמת מכיר אותך." onAnswer=${(key, value) => act('groomAnswer', { key, value })} />`;
  if (v === 'vote' && S.vote) return html`<${Page} back=${() => setV(null)} title=${T.captionTitle} hint="איזה כיתוב הכי הצחיק אותך?"><${Photo} id=${S.vote.img} /><${VoteList} caps=${S.vote.caps} mine=${S.mine.vote} /><//>`;
  if (v === 'results' && S.results) return html`<${Results} r=${S.results} back=${() => setV(null)} />`;
  const W = ({ k, t, s, f }) => html`<button class="game" onClick=${() => { setV(k); scrollTo(0, 0); }}><i class="water" style=${`--f:${f}`}><svg viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 10c25-12 75-12 100 0s75 12 100 0 75-12 100 0 75 12 100 0v12H0z"/></svg></i><span><b>${t}</b><small>${s}</small></span></button>`;
  return html`<main class="page"><div class="joinsea"><${Sea} word=${T.heroName} size=${.7} /></div><header class="phead"><h1>${T.groomTitle}</h1><p>${T.groomHint}</p><${Rule} /></header>
    ${S.live && html`<button class="btn gold big wide" onClick=${() => setHide(false)}>המצגת משודרת עכשיו. לצפייה</button>`}
    ${S.results && html`<button class="btn gold big wide" onClick=${() => setV('results')}>מה כולם ענו</button>`}
    <nav class="games">${S.quiz.length > 0 && html`<${W} k="quiz" t=${T.quizTitle} s=${`ענית על ${n} מתוך ${S.quiz.length}`} f=${n / S.quiz.length} />`}${S.vote?.caps.length > 0 && html`<${W} k="vote" t=${T.captionTitle} s=${S.mine.vote ? 'הצבעת' : 'להצביע לכיתוב הכי מצחיק'} f=${S.mine.vote ? 1 : 0} />`}</nav></main>`;
}

// ---------- מצגת ----------
function LivePhone({ live, vote, mine, own, groom, close }) {
  const canAns = groom && live.k === 'q', cur = S.mine?.quiz?.[live.id];
  return html`<main class="livephone"><div class="stage"><${Slide} s=${live} /></div>
    ${canAns && html`<div class="under"><h2>${cur ? 'ענית. אפשר עוד להתחרט' : 'מה התשובה שלך?'}</h2><div class="opts">${live.opts.map(o => html`<button class=${'opt ' + (cur === o.id ? 'sel' : '')} aria-pressed=${cur === o.id ? 'true' : 'false'} onClick=${() => act('groomAnswer', { key: live.id, value: o.id })}><span>${o.t}</span></button>`)}</div></div>`}
    ${live.k === 'caption' && vote && html`<div class="under"><h2>מצביעים עכשיו</h2><${VoteList} caps=${vote} mine=${mine} own=${own} /></div>`}
    <button class="link" onClick=${close}>לצאת מהמצגת</button></main>`;
}
function Slide({ s, still }) {
  const T0 = useRef(); // טקסט ארוך מוקטן עד שהוא נכנס לשקופית
  useEffect(() => { const el = T0.current; if (!el || ['title', 'end'].includes(s.k)) return; const fitIt = () => { const box = el.getBoundingClientRect(), kids = [...el.children].filter(c => !c.classList.contains('fx')); if (!kids.length || !box.height) return;
      for (let k = 1; k >= .35; k -= .06) { el.style.fontSize = `calc(var(--u,1rem)*${k})`; const need = kids.reduce((h, c) => h + c.offsetHeight, 0) + parseFloat(getComputedStyle(el).rowGap) * (kids.length - 1); if (need <= box.height * .9 && el.scrollWidth <= el.clientWidth + 1) break; } };
    fitIt(); document.fonts.ready.then(fitIt); el.querySelectorAll('img').forEach(i => i.addEventListener('load', fitIt)); addEventListener('resize', fitIt); return () => removeEventListener('resize', fitIt); }, [JSON.stringify(s)]);
  const T = S.cfg.texts, fx = !still && (['title', 'board', 'winner', 'end'].includes(s.k) || (s.k === 'a' && s.right));
  let b;
  if (s.k === 'title' || s.k === 'end') b = html`${!still && html`<${Sea} word=${T.heroName} size=${.44} cy=${.32} cls="full" />`}<div class="low"><h1>${s.k === 'title' ? T.showTitle : T.showEnd}</h1><p>${s.k === 'title' ? T.showSub : T.showEndSub}</p></div>`;
  else if (s.k === 'q' || s.k === 'a') b = html`<p class="tag">${T.quizTitle}, ${s.n} מתוך ${s.of}</p><h1 class="ques">${s.q}</h1><div class="sopts">${s.opts.map((o, i) => html`<div key=${o.id} style=${`--i:${i}`} class=${s.right ? (s.right === o.id ? 'right' : 'wrong') : ''}><b>${o.t}</b>${s.right && html`<small>${(s.by?.[o.id] || []).join(', ')}</small>`}</div>`)}</div><p class="foot">${s.k === 'a' ? (s.right ? '' : 'מחכים לתשובה של גל…') : s.answered ? 'גל כבר ענה' : 'גל, מה אתה אומר?'}</p>`;
  else if (s.k === 'board') b = html`<h1>מי באמת מכיר את גל</h1><${Board} rows=${s.rows.slice(0, 8)} of=${s.of} />`;
  else if (s.k === 'future') b = html`<div class="only"><h1>${T.futureTitle}</h1><${Rule} /><p>${T.futureHint}</p></div>`;
  else if (s.k === 'f') b = html`<p class="tag">${T.futureTitle}</p><div class="proph">${s.items.map((x, i) => html`<div style=${`--i:${i}`}><small>${x.q}</small><b>${x.a}</b></div>`)}</div><p class="by">${s.name}</p>`;
  else if (s.k === 'caption') b = html`<h1>${T.captionTitle}</h1><div class="capgrid"><${Photo} id=${s.img} /><ul>${s.caps.slice(0, 16).map((c, i) => html`<li style=${`--i:${i}`}>${c.text}</li>`)}</ul></div><p class="foot">${s.voting ? `מצביעים בטלפון. ${s.votes === 1 ? 'קול אחד' : s.votes + ' קולות'} עד עכשיו` : 'ההצבעה נסגרה'}</p>`;
  else if (s.k === 'winner') b = html`<div class="capgrid win"><${Photo} id=${s.img} /><div>${s.wins.length ? s.wins.map(w => html`<h1>${w.text}</h1><p class="by">${w.name}, ${w.votes === 1 ? 'קול אחד' : w.votes + ' קולות'}</p>`) : html`<h1>עוד אין הצבעות</h1>`}${s.rest.length > 0 && html`<ul>${s.rest.slice(0, 3).map((r, i) => html`<li style=${`--i:${i + 2}`}>${r.text} <small>${r.name}${r.votes ? ', ' + r.votes : ''}</small></li>`)}</ul>`}</div></div>`;
  return html`<div ref=${T0} class=${'slide k-' + s.k + (still ? ' still' : '')} key=${(s.key || s.k) + (s.right || '')}>${b}${fx && html`<${Canvas} cls="fx" paint=${c => confetti(c, s.k === 'a' ? 70 : 190, s.k === 'winner' || s.k === 'end' ? 'burst' : 'top')} />`}</div>`;
}
function Screen() {
  const T = S.cfg.texts, E = S.cfg.event, at = ilToMs(E.date, E.time); useTick();
  useEffect(() => { const k = async e => { if (!S?.live) return; const a = ['ArrowLeft', ' ', 'PageDown', 'Enter'].includes(e.key) ? 'next' : ['ArrowRight', 'PageUp'].includes(e.key) ? 'prev' : null; if (a) { e.preventDefault(); if (await adm('show', { act: a, from: S.live.key })) poll(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const full = () => document.documentElement.requestFullscreen?.().catch(() => {});
  return html`<main class="screen" onDblClick=${full}>${S.live ? html`<${Slide} s=${S.live} />` : html`<${Sea} word=${T.heroName} size=${.42} cy=${.31} cls="full" /><div class="wait"><div><h1 class="vh">${T.heroKicker} ${T.heroName}</h1><p>סורקים, נכנסים כאורח ומשחקים</p>${at > now() && S.cfg.vis.countdown && html`<${Tide} to=${at} />`}</div><img src="qr.png" alt="קוד QR לאתר" /></div>`}
    ${!document.fullscreenElement && html`<button class="link fs" onClick=${full}>מסך מלא</button>`}</main>`;
}

// ---------- לוח ניהול ----------
const TABS = [['main', 'ראשי'], ['show', 'מצגת'], ['games', 'משחקים'], ['answers', 'תשובות'], ['design', 'עיצוב']];
function Admin() {
  const [t, setT] = useState(ls.get('gal-tab') || 'main'), a = S.admin, pick = k => { ls.set('gal-tab', k); setT(k); scrollTo(0, 0); };
  const V = { main: AMain, show: AShow, games: AGames, answers: AAnswers, design: ADesign }[t] || AMain;
  return html`<div class="admin"><aside><p class="logo">${S.cfg.texts.heroName}</p><nav>${TABS.map(([k, n]) => html`<button aria-current=${t === k ? 'page' : null} onClick=${() => pick(k)}>${n}</button>`)}</nav><p class=${'state ' + (a.open ? 'op' : '')}>${a.open ? 'פתוח לגל' : 'נעול לגל'}</p></aside><main key=${t}><${V} a=${a} pick=${pick} /></main></div>`;
}
const Sec = ({ t, sub, children, cls = '' }) => html`<section class=${'sec ' + cls}><header><h2>${t}</h2>${sub && html`<p>${sub}</p>`}</header>${children}</section>`;
function AMain({ a, pick }) {
  useTick(); const gs = Object.values(a.guests), [d, setD] = useState(S.cfg.event.date), [h, setH] = useState('20:00'), [codes, setCodes] = useState(false);
  const pub = location.href.split('#')[0];
  const open = async () => { if (await ask('לפתוח לגל עכשיו?', 'האתר ייפתח אצלו מיד, עם הגל הגדול.', 'לפתוח לחתן')) adm('open'); };
  const lock = async () => { if (await ask('לנעול בחזרה?', 'גל יחזור למסך הנעול. התשובות נשמרות.', 'לנעול')) adm('lock'); };
  const sched = async () => { const at = ilToMs(d, h); if (!(at > now())) return toast('צריך לבחור זמן בעתיד'); if (await ask('לקבוע פתיחה אוטומטית?', `האתר ייפתח לגל ב${dayText(d)}, בשעה ${h}. עד אז הוא יראה ספירה לאחור.`, 'לקבוע')) adm('schedule', { at }); };
  return html`<h1>ערב טוב, מנהל</h1>
    <section class=${'gate ' + (a.open ? 'op' : '')}><div><h2>${a.open ? 'האתר פתוח לגל' : a.openAt ? 'נפתח לגל אוטומטית' : 'האתר נעול לגל'}</h2><p>${a.open ? 'גל יכול לענות על החידון ולצפות במצגת.' : a.openAt ? `${fmt(a.openAt, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmt(a.openAt, { hour: '2-digit', minute: '2-digit' })}` : 'גל רואה "' + S.cfg.texts.lockedTitle + '". האורחים ממשיכים לשחק כרגיל.'}</p></div>${a.open ? html`<button class="btn line" onClick=${lock}>לנעול בחזרה</button>` : html`<button class="btn gold big" onClick=${open}>פתח לחתן</button>`}</section>
    <div class="cols">
    ${!a.open && html`<${Sec} t="פתיחה אוטומטית" sub="לפי שעון ישראל">${a.openAt ? html`<button class="btn line" onClick=${() => adm('schedule', { at: null })}>לבטל את הפתיחה האוטומטית</button>` : html`<div class="row"><label class="field"><span class="lab">תאריך</span><input type="date" value=${d} onInput=${e => setD(e.target.value)} /></label><label class="field"><span class="lab">שעה</span><input type="time" value=${h} onInput=${e => setH(e.target.value)} /></label></div><button class="btn line" onClick=${sched}>לקבוע פתיחה</button>`}<//>`}
    <${Sec} t="מי בפנים"><ul class="stats"><li><b>${gs.length}</b> אורחים נכנסו</li><li><b>${gs.filter(g => Object.keys(g.quiz).length).length}</b> שיחקו בחידון</li><li><b>${gs.filter(g => Object.keys(g.future).length).length}</b> ניחשו את העתיד</li><li><b>${gs.filter(g => g.caption).length}</b> כתבו כיתוב</li><li><b>${Object.keys(a.groom.quiz).length}/${a.games.quiz.questions.length}</b> תשובות של גל</li></ul><button class="link" onClick=${() => pick('answers')}>לכל התשובות</button><//>
    <${Sec} t="תפקידים וקודי שחזור" sub="הקוד מחזיר את התפקיד במכשיר חדש, והמכשיר הישן מתנתק. שמרו צילום מסך."><ul class="devs">${[0, 1].map(i => html`<li>מנהל ${i + 1}: ${a.admins[i] ? `${a.admins[i].label || 'מכשיר'}${i === a.me ? ', המכשיר הזה' : ''}` : 'פנוי'}</li>`)}<li>חתן: ${a.groomAt ? 'נתפס ב-' + fmt(a.groomAt, { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'פנוי'}</li></ul>
      ${codes ? html`<dl class="codes"><dt>הקוד של המכשיר הזה</dt><dd dir="ltr">${a.code}</dd>${a.groomCode && html`<dt>הקוד של גל</dt><dd dir="ltr">${a.groomCode}</dd>`}</dl>` : html`<button class="btn line" onClick=${() => setCodes(true)}>להציג קודי שחזור</button>`}<//>
    <${Sec} t="הזמנת אורחים" sub="הקוד מוביל תמיד לכתובת הקבועה"><div class="qr"><img src="qr.png" alt="קוד QR" /><div><a class="btn line" href="qr-print.png" download="gal-qr.png">להוריד להדפסה</a><button class="btn line" onClick=${async () => { try { await navigator.clipboard.writeText(pub); toast('הקישור הועתק'); } catch { toast(pub); } }}>להעתיק קישור</button><button class="link" onClick=${() => { location.hash = '#play'; }}>לשחק בעצמי</button></div></div><//>
    </div>`;
}
const slideName = (k, a) => { const [x, id] = k.split(':'), qs = a.games.quiz.questions, i = qs.findIndex(q => q.id === id);
  return { title: 'פתיחה', board: 'טבלת מובילים', future: 'בעוד עשר שנים', caption: 'כיתובים והצבעה', winner: 'הכיתוב המנצח', end: 'סיום' }[x] || (x === 'q' ? `שאלה ${i + 1}` : x === 'a' ? `תשובה ${i + 1}` : a.guests[id]?.name || ''); };
function AShow({ a }) {
  const i = a.keys.indexOf(a.show.key), s = (x, p) => adm('show', { act: x, ...p }), cur = a.show.key;
  useEffect(() => { const k = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || !S?.admin?.show.on || dialog) return; const x = e.key === 'ArrowLeft' ? 'next' : e.key === 'ArrowRight' ? 'prev' : null; if (x) { e.preventDefault(); s(x, { from: S.admin.show.key }); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return html`<h1>מצגת החשיפה</h1>
    ${!a.show.on ? html`<section class="gate"><div><h2>${a.show.started ? 'המצגת עצורה' : 'מוכנים לגל הגדול?'}</h2><p>${a.open ? 'פותחים את המסך הגדול בטלוויזיה, ואז מתחילים. מרגע ההתחלה אי אפשר לשנות תשובות.' : 'קודם פותחים את האתר לגל, במסך הראשי.'}</p></div><button class="btn gold big" disabled=${!a.open} onClick=${() => s('start')}>${a.show.started ? 'להמשיך' : 'להתחיל'}</button></section>`
      : html`<div class="remote"><div class="stage mini"><${Slide} s=${{ key: cur, ...a.live }} still /></div><p class="pos">${slideName(cur, a)}, ${i + 1} מתוך ${a.keys.length}. ${a.keys[i + 1] ? 'הבאה: ' + slideName(a.keys[i + 1], a) : ''}</p><div class="pn"><button class="btn line" disabled=${i <= 0} onClick=${() => s('prev', { from: cur })}>הקודמת</button><button class="btn gold" disabled=${i >= a.keys.length - 1} onClick=${() => s('next', { from: cur })}>הבאה</button></div></div>`}
    <div class="row wrap"><a class="btn line" href="#screen" target="_blank" rel="noopener">המסך הגדול</a>${a.show.on && html`<button class="btn line" onClick=${() => s('stop')}>לעצור</button>`}${a.show.started && html`<button class="btn line" onClick=${async () => { if (await ask('לאפס את המצגת?', 'המצגת תחזור להתחלה, התוצאות יוסתרו ואפשר יהיה שוב לענות.', 'לאפס')) s('reset'); }}>לאפס מצגת</button>`}</div>
    <${Switch} on=${a.results} set=${v => adm('results', { value: v })} label="תוצאות גלויות לכולם" sub="נדלק לבד בשקופית הסיום" />
    <${Sec} t="קפיצה לשקופית"><div class="jump">${a.keys.map(k => html`<button key=${k} disabled=${!a.show.on} aria-current=${k === cur ? 'true' : null} onClick=${() => s('go', { key: k })}>${slideName(k, a)}</button>`)}</div><//>`;
}
function Upload({ k, label }) { const id = S.admin.images[k], [b, setB] = useState(false);
  const pick = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; setB(true);
    try { const url = URL.createObjectURL(f), im = new Image(); im.src = url; await im.decode(); const r = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * r; c.height = im.height * r; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); if (await act('upload', { key: k, data: c.toDataURL('image/jpeg', .85).split(',')[1] })) toast('התמונה עלתה'); }
    catch { toast('לא הצלחתי לקרוא את התמונה. נסו קובץ JPG או PNG'); } setB(false); };
  return html`<div class="upload">${id ? html`<img src=${imgUrl(id)} alt="" />` : html`<div class="noimg"><${Duck} /></div>`}<div><b>${label}</b><label class="btn line">${b ? 'מעלה…' : id ? 'להחליף תמונה' : 'להעלות תמונה'}<input type="file" accept="image/*" disabled=${b} onChange=${pick} /></label>${id && html`<button class="link" onClick=${async () => { if (await ask('להסיר את התמונה?', '', 'להסיר')) adm('set', { what: 'image', key: k }); }}>להסיר</button>`}</div></div>`; }
function AGames({ a }) {
  const G = a.games, T = S.cfg.texts, [ed, setEd] = useState(null), Q = p => adm('question', p);
  const on = (k, l) => html`<${Switch} on=${G[k].on} set=${v => adm('set', { what: 'game', key: k, value: v })} label=${l} />`;
  return html`<h1>משחקים</h1><${Sec} t=${T.quizTitle} sub="גל קובע מה נכון כשהוא עונה, אז לא מסמנים כאן תשובה.">${on('quiz', 'המשחק פעיל')}
    <ol class="qlist">${G.quiz.questions.map((q, i) => html`<li key=${q.id}>${ed === q.id ? html`<div class="qed"><${Field} area label="השאלה" value=${q.q} max=${180} save=${v => Q({ id: q.id, act: 'text', value: v })} />${q.opts.map((o, j) => html`<div class="optrow" key=${o.id}><${Field} label=${`אפשרות ${j + 1}`} value=${o.t} max=${90} save=${v => Q({ id: q.id, act: 'opt', opt: o.id, value: v })} /><button class="link" onClick=${async () => { if (await ask('למחוק את האפשרות?', 'מי שבחר בה יצטרך לענות שוב.', 'למחוק')) Q({ id: q.id, act: 'delOpt', opt: o.id }); }}>מחיקה</button></div>`)}
      <div class="row wrap"><button class="btn line" onClick=${() => Q({ id: q.id, act: 'addOpt' })}>עוד אפשרות</button><button class="btn gold" onClick=${() => setEd(null)}>סיום</button></div></div>`
      : html`<button class="qt" onClick=${() => setEd(q.id)}>${q.q}</button><div class="mini-acts"><button class="link" disabled=${!i} onClick=${() => Q({ id: q.id, act: 'up' })}>למעלה</button><button class="link" disabled=${i === G.quiz.questions.length - 1} onClick=${() => Q({ id: q.id, act: 'down' })}>למטה</button><button class="link" onClick=${() => setEd(q.id)}>עריכה</button><button class="link" onClick=${async () => { if (await ask('למחוק את השאלה?', q.q, 'למחוק')) Q({ id: q.id, act: 'del' }); }}>מחיקה</button></div>`}</li>`)}</ol><button class="btn line" onClick=${() => Q({ act: 'add' })}>שאלה חדשה</button><//>
    <div class="cols"><${Sec} t=${T.futureTitle}>${on('future', 'המשחק פעיל')}${G.future.prompts.map(p => html`<div class="optrow" key=${p.id}><${Field} label="שאלה" value=${p.t} max=${120} save=${v => adm('prompt', { id: p.id, act: 'text', value: v })} /><button class="link" onClick=${async () => { if (await ask('למחוק את השאלה?', 'גם התשובות עליה יימחקו.', 'למחוק')) adm('prompt', { id: p.id, act: 'del' }); }}>מחיקה</button></div>`)}<button class="btn line" onClick=${() => adm('prompt', { act: 'add' })}>שאלה חדשה</button><//>
    <${Sec} t=${T.captionTitle}>${on('caption', 'המשחק פעיל')}<${Switch} on=${G.caption.voting} set=${v => adm('set', { what: 'voting', value: v })} label="ההצבעה פתוחה" sub="עובדת רק אחרי שהאתר נפתח לגל" /><${Upload} k="caption" label="תמונת הילדות המצחיקה" /><//></div>`;
}
function AAnswers({ a }) {
  const G = a.games, L = Object.entries(a.guests).sort((x, y) => y[1].at - x[1].at), del = (uid, act, key) => adm('guest', { uid, act, key });
  const X = ({ uid, act, k, what }) => html`<button class="link" onClick=${async () => { if (await ask('למחוק את התשובה?', what, 'למחוק')) del(uid, act, k); }}>מחיקה</button>`;
  return html`<h1>תשובות</h1><${Sec} t="התשובות של גל">${Object.keys(a.groom.quiz).length ? html`<div class="ans">${G.quiz.questions.filter(q => a.groom.quiz[q.id]).map(q => html`<p><small>${q.q}</small><span>${q.opts.find(o => o.id === a.groom.quiz[q.id])?.t}</span><button class="link" onClick=${() => adm('groomClear', { key: q.id })}>מחיקה</button></p>`)}</div>` : html`<p class="soft">גל עוד לא ענה.</p>`}<//>
    <${Sec} t="האורחים">${!L.length && html`<p class="soft">עוד אף אחד לא נכנס. שלחו את הקישור או את ה-QR.</p>`}
    ${L.map(([uid, g]) => html`<details class="gst" key=${uid}><summary><b>${g.name}</b><small>חידון ${Object.keys(g.quiz).length}, עתיד ${Object.keys(g.future).length}, כיתוב ${g.caption ? 'יש' : 'אין'}${a.votes[uid] ? `, ${a.votes[uid]} קולות` : ''}</small></summary><div class="ans"><${Field} label="שם" value=${g.name} max=${24} save=${v => adm('guest', { uid, act: 'name', value: v })} />
      ${g.caption && html`<p><small>כיתוב</small><span>${g.caption}</span><${X} uid=${uid} act="caption" what=${g.caption} /></p>`}${G.future.prompts.filter(p => g.future[p.id]).map(p => html`<p><small>${p.t}</small><span>${g.future[p.id]}</span><${X} uid=${uid} act="future" k=${p.id} what=${g.future[p.id]} /></p>`)}
      ${G.quiz.questions.filter(q => g.quiz[q.id]).map(q => html`<p><small>${q.q}</small><span>${q.opts.find(o => o.id === g.quiz[q.id])?.t}</span><${X} uid=${uid} act="quiz" k=${q.id} what=${q.q} /></p>`)}
      <button class="btn line" onClick=${async () => { if (await ask(`למחוק את ${g.name}?`, 'כל התשובות של האורח הזה יימחקו, ואי אפשר לבטל.', 'למחוק')) del(uid, 'del'); }}>למחוק את האורח</button></div></details>`)}<//>`;
}
const TX = [['מסך הפתיחה', [['heroKicker', 'מעל השם'], ['heroName', 'השם הגדול'], ['invite', 'טקסט ההזמנה'], ['countTitle', 'מעל הספירה לאחור'], ['countDone', 'כשהאירוע מתחיל'], ['btnGuest', 'כפתור אורח'], ['btnGroom', 'כפתור חתן'], ['btnAdmin', 'כפתור מנהל']]],
  ['אורחים ומשחקים', [['nameTitle', 'בקשת השם'], ['nameHint', 'הסבר לשם'], ['gamesTitle', 'כותרת המשחקים'], ['gamesHint', 'הסבר המשחקים'], ['quizTitle', 'שם החידון'], ['quizHint', 'הסבר החידון'], ['futureTitle', 'שם משחק העתיד'], ['futureHint', 'הסבר משחק העתיד'], ['captionTitle', 'שם משחק הכיתוב'], ['captionHint', 'הסבר הכיתוב']]],
  ['גל', [['lockedTitle', 'מסך נעול, כותרת'], ['lockedText', 'מסך נעול, טקסט'], ['lockedCount', 'מעל הספירה לפתיחה'], ['unlockTitle', 'ברגע הפתיחה'], ['unlockBtn', 'כפתור הכניסה'], ['groomTitle', 'אחרי הפתיחה, כותרת'], ['groomHint', 'אחרי הפתיחה, טקסט']]],
  ['מצגת', [['showTitle', 'שקופית פתיחה'], ['showSub', 'מתחת לכותרת'], ['showEnd', 'שקופית סיום'], ['showEndSub', 'מתחת לסיום']]]];
const PAL = [['ליל זהב', '#081a33', '#e3b75f', '#f7efdd'], ['ים עמוק', '#06282d', '#e8c37a', '#f2f3e4'], ['יין', '#2b0b1c', '#e2b56a', '#f8ecdf'], ['כסף', '#10151f', '#c9d3df', '#f3f5f8']];
function ADesign({ a }) {
  const { texts, event: E, theme: th, vis } = S.cfg, set = (what, key, value) => adm('set', { what, key, value });
  const v = (k, l, s) => html`<${Switch} on=${vis[k]} set=${x => set('vis', k, x)} label=${l} sub=${s} />`;
  return html`<h1>עיצוב ותוכן</h1><div class="cols">
    <${Sec} t="פרטי האירוע" sub="האתר פתוח לכל מי שיש לו קישור, אז בלי כתובת מדויקת"><div class="row"><${Field} label="תאריך" type="date" value=${E.date} save=${x => set('event', 'date', x)} /><${Field} label="שעה" type="time" value=${E.time} save=${x => set('event', 'time', x)} /></div><${Field} label="מקום" value=${E.place} save=${x => set('event', 'place', x)} /><${Field} label="הערה" ph="לא חובה" value=${E.note} save=${x => set('event', 'note', x)} /><//>
    <${Sec} t="צבעים"><div class="pals">${PAL.map(([n, bg, gold, ink]) => html`<button aria-pressed=${th.bg === bg && th.gold === gold ? 'true' : 'false'} onClick=${() => set('theme', null, { bg, gold, ink })}><i style=${`background:linear-gradient(160deg,${bg} 55%,${gold} 55%)`}></i>${n}</button>`)}</div><div class="row">${[['bg', 'רקע'], ['gold', 'זהב'], ['ink', 'טקסט']].map(([k, l]) => html`<label class="color">${l}<input type="color" value=${th[k]} onChange=${e => set('theme', null, { [k]: e.target.value })} /></label>`)}</div><//>
    <${Sec} t="תמונה בהזמנה"><${Upload} k="hero" label="תמונה של גל, לא חובה" /><//>
    <${Sec} t="מה רואים">${v('details', 'פרטי האירוע במסך הפתיחה')}${v('countdown', 'ספירה לאחור לאירוע')}${v('names', 'שמות הכותבים')}${v('board', 'טבלת מובילים')}${v('guestResults', 'אורחים רואים את התשובות של כולם', 'אחרי המצגת')}${v('groomResults', 'גל רואה את התשובות של כולם', 'אחרי המצגת')}<//></div>
    ${TX.map(([t, l]) => html`<details class="sec txt"><summary><h2>טקסטים: ${t}</h2></summary><div class="tgrid">${l.map(([k, n]) => html`<${Field} key=${k} label=${n} value=${texts[k]} save=${x => set('text', k, x)} />`)}</div></details>`)}`;
}

// ---------- שורש ----------
function Dialog() { const r = useRef(), d = dialog; useEffect(() => { if (d && !r.current.open) r.current.showModal(); }, [d]); if (!d) return null; const end = v => { dialog = null; r.current?.close(); d.r(v); draw(); };
  return html`<dialog ref=${r} onCancel=${e => { e.preventDefault(); end(false); }}><h2>${d.title}</h2>${d.text && html`<p>${d.text}</p>`}<div class="row"><button class="btn gold" onClick=${() => end(true)}>${d.yes}</button><button class="btn line" onClick=${() => end(false)}>${d.no}</button></div></dialog>`; }
function App() {
  const [, f] = useState(); subs.add(f); // הרשמה מיידית, כדי שתשובה מהירה מהשרת לא תלך לאיבוד
  let v; if (!S) v = html`<main class="boot"><${Rule} />${!net && html`<p>מתחברים… בודקים שיש אינטרנט</p>`}</main>`;
  else if (isScreen()) v = html`<${Screen} />`; else if (S.role === 'groom') v = S.open ? html`<${Groom} key="g" />` : html`<${Locked} key="l" />`;
  else if (S.role === 'admin') v = isPlay() ? html`<${Guest} />` : html`<${Admin} />`; else v = place === 'guest' ? html`<${Guest} />` : html`<${Home} />`;
  return html`${v}<${Dialog} />${(toastMsg || (S && !net)) && html`<div class="toast" role="status">${toastMsg || 'אין חיבור. מנסים שוב…'}</div>`}`;
}
for (const f of ['400 20px "Suez One"', '600 15px Assistant']) document.fonts.load(f, 'גל 0123').catch(() => {});
render(html`<${App} />`, document.getElementById('app')); poll();
