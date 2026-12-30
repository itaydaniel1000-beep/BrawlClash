'use strict';
/* המוח של זבוב הפירות, מתוך הפרויקט zvuv. כל שבלול מקבל מוח משלו.
   16 קבוצות של תאי עצב. SYN הועתק כמו שהוא מ-zvuv/index.html, שם הוא נוצר מספירת הסינפסות
   האמיתית של FlyWire v783 (data/build_brain.py). השורות: [מאיפה, לאן, משקל, סוג, סינפסות, צעדים]
   סוג: d = סינפסות ישירות, i = מסלול של 2-3 סינפסות, s = היגוי לפי ריח, m = הנחה של המודל */
const Brain = (() => {
  const SYN = [
    ['eyeL', 'ol', 1.29, 'd', 134516, 1],
    ['eyeL', 'dnL', 2.4, 'm', 0, 0],
    ['eyeL', 'dnR', -2.2, 'm', 0, 0],
    ['eyeR', 'ol', 1.29, 'd', 168363, 1],
    ['eyeR', 'dnL', -2.2, 'm', 0, 0],
    ['eyeR', 'dnR', 2.4, 'm', 0, 0],
    ['antL', 'al', 3.25, 'd', 82759, 1],
    ['antL', 'dnL', 3.2, 's', 0, 3],
    ['antL', 'dnR', -3.0, 'm', 0, 3],
    ['antL', 'dnF', 0.98, 's', 0, 3],
    ['antR', 'al', 3.25, 'd', 82562, 1],
    ['antR', 'dnL', -3.0, 'm', 0, 3],
    ['antR', 'dnR', 3.2, 's', 0, 3],
    ['antR', 'dnF', 0.98, 's', 0, 3],
    ['loom', 'gf', 4.08, 'd', 1885, 1],
    ['ol', 'mb', 1.82, 'd', 14542, 1],
    ['ol', 'cx', 1.29, 'i', 2467, 2],
    ['ol', 'dnL', -1.95, 'd', 656, 1],
    ['ol', 'dnR', -1.95, 'd', 742, 1],
    ['ol', 'dnF', 3.27, 'd', 3303, 1],
    ['al', 'mb', 4.84, 'd', 330787, 1],
    ['mb', 'dnF', -0.96, 'i', 602, 2],
    ['cx', 'dnL', 1.5, 'd', 239, 1],
    ['cx', 'dnR', 1.5, 'd', 269, 1],
    ['cx', 'dnF', 2.25, 'd', 1765, 1],
    ['gf', 'wL', 1.5, 'm', 0, 0],
    ['gf', 'leg', 3.0, 'm', 0, 0],
    ['gf', 'wR', 1.5, 'm', 0, 0],
    ['dnL', 'dnR', -0.32, 'i', 0, 2],
    ['dnL', 'wR', 1.4, 'm', 0, 0],
    ['dnR', 'dnL', -0.32, 'i', 0, 2],
    ['dnR', 'wL', 1.4, 'm', 0, 0],
    ['dnF', 'dnL', 1.57, 'd', 275, 1],
    ['dnF', 'dnR', 1.57, 'd', 298, 1],
    ['dnF', 'wL', 1.0, 'm', 0, 0],
    ['dnF', 'wR', 1.0, 'm', 0, 0],
  ];
  const COUNT = {"eyeL": 5374, "eyeR": 5208, "antL": 1116, "antR": 1133, "loom": 314, "ol": 85254, "al": 685, "mb": 5273, "cx": 2875, "gf": 2, "dnL": 2, "dnR": 2, "dnF": 4, "wL": 0, "leg": 0, "wR": 0};   // כמה תאים אמיתיים בכל קבוצה
  const NODES = [
    ['eyeL', 'עין שמאל', 0], ['eyeR', 'עין ימין', 0], ['antL', 'מחוש שמאל', 0], ['antR', 'מחוש ימין', 0], ['loom', 'גלאי איום', 0],
    ['ol', 'אזור הראייה', 1], ['al', 'אזור הריח', 1], ['mb', 'זיכרון', 2], ['cx', 'מצפן', 2], ['gf', 'תא הבריחה', 2],
    ['dnL', 'לפנות שמאלה', 3], ['dnF', 'קדימה', 3], ['dnR', 'לפנות ימינה', 3], ['wL', 'שריר שמאל', 4], ['leg', 'זינוק', 4], ['wR', 'שריר ימין', 4]
  ].map(([id, name, layer]) => ({ id, name, layer }));
  const BIAS = { dnF: .15, cx: .1, gf: -1.2, dnL: -.1, dnR: -.1, leg: -1 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const make = () => ({ A: Object.fromEntries(NODES.map(n => [n.id, 0])), noise: 0, rest: 0 });
  /* אותו צעד כמו brainStep ב-zvuv. escapeHz = קצב הירי של תא הבריחה מהמוח המלא, אם הוא מחובר */
  function step(b, sense, dt, escapeHz) {
    const A = b.A, net = {}; b.noise = lerp(b.noise, (Math.random() - .5) * 2, dt * 2);
    for (const n of NODES) net[n.id] = BIAS[n.id] || 0;
    for (const [from, to, w] of SYN) net[to] += A[from] * w;
    net.cx += b.noise * .4;
    for (const { id, layer } of NODES) {
      const target = !layer ? clamp((sense[id] || 0) + Math.random() * .04, 0, 1) : id === 'gf' && escapeHz !== undefined ? 1 - Math.exp(-escapeHz / 40) : Math.max(0, Math.tanh(net[id]));
      A[id] = lerp(A[id], target, clamp(dt / (id === 'gf' ? .03 : .12), 0, 1));
    }
    return { yaw: clamp((A.dnR - A.dnL) * 1.6 + b.noise * .35 * A.cx, -1, 1), fwd: clamp(A.dnF, 0, 1), escape: A.gf > .6 };
  }

  /* המוח המלא: 138,639 תאי עצב ב-Web Worker, נטען מהאתר של zvuv (אותה כתובת, אותו קובץ שמור).
     הוא שולט רק בבריחה: לפי המדידות ב-zvuv/docs הוא לבדו לא מנווט לריח או לאור.
     לכן גם לא שולחים לו ריח, שמאט אותו פי 3 בלי לתרום לבריחה */
  const full = { state: 'off', text: '', hz: 0, wall: 0, at: 0 }; let worker = null, sent = 0;
  function start(change) {
    if (worker) return; const fail = () => { stop(); full.state = 'error'; full.text = 'המוח המלא לא נטען כאן. השבלול ממשיך עם הרשת הקטנה.'; change(); };
    full.state = 'load'; full.text = 'טוענים את המוח המלא…'; change();
    try { worker = new Worker(new URL('/zvuv/brain/worker.js', location.origin)); } catch { return fail(); }
    const my = worker;
    worker.onerror = e => { e.preventDefault(); if (worker === my) fail(); };
    worker.onmessage = ({ data: m }) => {
      if (worker !== my) return;
      if (m.t === 'load') full.text = m.cached ? 'פותחים את המוח השמור…' : `מורידים את המוח המלא: ${(m.loaded / 1e6).toFixed(1)} מתוך ${(m.total / 1e6).toFixed(1)} MB`;
      if (m.t === 'error') return fail();
      if (m.t === 'brain') { full.state = 'on'; full.hz = m.rates.gf || 0; full.wall = m.wallMs; full.at = performance.now(); }
      change();
    };
  }
  function stop() { worker?.terminate(); worker = null; full.state = 'off'; full.text = ''; full.hz = 0; }
  function feel(sense) { if (!worker || performance.now() - sent < 60) return; sent = performance.now(); worker.postMessage({ t: 'sense', eyeL: sense.eyeL, eyeR: sense.eyeR, antL: 0, antR: 0, loom: sense.loom }); }
  const live = () => full.state === 'on' && performance.now() - full.at < Math.max(3000, full.wall * 3);
  return { SYN, NODES, COUNT, make, step, full, start, stop, feel, live };
})();
