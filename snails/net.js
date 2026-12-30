'use strict';
/* הספה המשותפת. אותו חיבור כמו בעולם הפוקימון: שרתי הודעות ציבוריים (MQTT), בלי שרת משלנו.
   מתחברים לשניים במקביל ושולחים לשניהם, כך שאם אחד נופל השני ממשיך. כל הודעה ממוספרת,
   ומי שמקבל אותה פעמיים מתעלם מהעותק. מה שמגיע מבחוץ נבדק ב-app.js לפני שמשתמשים בו. */
const Net = (() => {
  const ROOT = 'snails-itay-v2';
  const BROKERS = new URLSearchParams(location.search).get('mqtt')?.split(',') // לבדיקות
    || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  let clients = [], base = '', n = 0, seen = new Map(), lib, visit = 0;
  const load = () => lib ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'mqtt.min.js'; s.onload = ok;
    s.onerror = () => { lib = null; s.remove(); no(Error('lib')); }; document.head.append(s);
  });
  async function join(room, onMessage) {
    leave(); const v = visit = Date.now(); await load(); if (visit !== v) throw Error('left');
    const my = base = `${ROOT}/${encodeURIComponent(room)}`; seen = new Map();
    const open = BROKERS.map(url => new Promise((ok, no) => {
      const c = mqtt.connect(url, { clientId: 'sn_' + id + Math.random().toString(36).slice(2, 5), keepalive: 20, reconnectPeriod: 3000, connectTimeout: 8000,
        will: { topic: `${my}/${id}`, payload: JSON.stringify({ bye: 1, w: 1, s: v }), qos: 0, retain: false } });
      clients.push(c);
      const t = setTimeout(() => no(Error('timeout')), 9000);
      c.on('connect', () => c.subscribe(my + '/+', e => { if (!e) { clearTimeout(t); ok(); } }));
      c.on('error', () => {});
      c.on('message', (topic, data) => {
        const from = topic.slice(my.length + 1); if (from === id || visit !== v || data.length > 3000) return;
        let m; try { m = JSON.parse(data.toString()); } catch { return; }
        if (!m || typeof m !== 'object') return;
        if (!m.bye) { if (!Number.isInteger(m.k)) return; const s = seen.get(from) || new Set(); if (s.has(m.k) || m.k <= (s.top || 0) - 50) return; s.add(m.k); s.top = Math.max(s.top || 0, m.k); if (s.size > 60) s.delete(s.values().next().value); seen.set(from, s); if (seen.size > 200) seen.delete(seen.keys().next().value); }
        onMessage(from, m);
      });
    }));
    try { await Promise.any(open); } catch { if (visit === v) leave(); throw Error('net'); }
  }
  const send = m => { const s = JSON.stringify({ ...m, k: ++n }); for (const c of clients) if (c.connected) c.publish(`${base}/${id}`, s); };
  function leave() {
    for (const c of clients) { try { if (c.connected) { c.publish(`${base}/${id}`, JSON.stringify({ bye: 1, s: visit })); c.end(false); } else c.end(true); } catch { /* closed */ } }
    clients = []; base = ''; visit = 0;
  }
  return { id, join, send, leave, session: () => visit, up: () => clients.some(c => c.connected) };
})();
