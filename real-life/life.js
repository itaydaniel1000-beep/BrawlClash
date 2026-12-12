// The life simulation: time, money, body needs, the things you can do, and bills.
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const KEY = 'real-life-save-v1';
// career ladder: hours worked → title and hourly wage (₪)
const RANKS = [[0, 'מפתח/ת ג׳וניור', 58], [40, 'מפתח/ת', 72], [120, 'מפתח/ת בכיר/ה', 92], [260, 'ראש/ת צוות', 118], [480, 'מנהל/ת פיתוח', 145]];
const fmt = (n) => `₪${Math.round(n).toLocaleString('he-IL')}`;

const fresh = () => ({
  day: 0, min: 7 * 60 + 30,     // day index (0 = Sunday) and minutes since midnight
  money: 2450, food: 2, water: 0,
  hunger: 68, thirst: 72, energy: 82, hygiene: 60, bladder: 75, fun: 60, health: 100, social: 65,
  skills: { cook: 0, code: 0, fit: 0 }, friends: {}, bank: [], orders: [],
  fuel: 16, odo: 0, talks: 0, goals: null, recycled: 0, broken: 0, read: 0,
  workedToday: 0, totalWorked: 0, lastBillDay: 0,
  realtime: false,
  msgs: [{ from: 'בעל הבית', text: 'בוקר טוב! תזכורת: שכר הדירה (₪1,050) יורד כל יום ראשון.', t: 'ראשון 07:30' }],
});

export class Life {
  constructor(ui) {
    this.ui = ui;
    try { this.s = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || 'null') }; } catch { this.s = fresh(); }
    if (!this.s || typeof this.s.min !== 'number') this.s = fresh();
    this.s.skills = { cook: 0, code: 0, fit: 0, ...(this.s.skills || {}) };
    if (typeof this.s.fuel !== 'number') Object.assign(this.s, { fuel: 16, odo: 0, talks: 0, goals: null });
    if (typeof this.s.recycled !== 'number') Object.assign(this.s, { recycled: 0, broken: 0, read: 0 });
    this.busy = false;
    this.saveT = 0; this.goalT = 0;
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* storage blocked */ } }
  reset() { this.s = fresh(); this.save(); }

  get hour() { return this.s.min / 60; }
  clock() {
    const m = Math.floor(this.s.min), h = Math.floor(m / 60), mm = m % 60;
    return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  dayName() { return DAYS[this.s.day % 7]; }

  // called every frame with real seconds; ctx = { running, moving }
  tick(dt, ctx) {
    const s = this.s;
    let gm;
    if (s.realtime) {
      const d = new Date();
      const now = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
      gm = now - s.min; if (gm < -720) gm += 1440; if (gm < 0) gm = 0; // only forward
      if (gm > 5) gm = dt / 60;
      s.min = now; s.day = d.getDay();
      gm = dt / 60;
    } else {
      gm = dt * (20 / 60); // 1 real second = 20 game seconds
      this.advance(gm, false);
    }
    this.decay(gm, ctx);
    this.deliveries();
    this.goalT += dt; if (this.goalT > 1) { this.goalT = 0; this.goals(); }
    this.saveT += dt;
    if (this.saveT > 8) { this.saveT = 0; this.save(); }
  }
  advance(minutes, apply = true) {
    const s = this.s;
    s.min += minutes;
    while (s.min >= 1440) {
      s.min -= 1440; s.day++; s.workedToday = 0;
      if (s.day % 7 === 0 && s.lastBillDay !== s.day) this.payRent();
    }
    if (apply) this.decay(minutes, {});
  }
  decay(min, ctx) {
    const s = this.s, h = min / 60;
    const run = ctx.running ? 2.2 : ctx.moving ? 1.25 : 1;
    s.hunger -= 4.5 * h * (ctx.running ? 1.4 : 1);
    s.thirst -= 6.5 * h * run;
    s.energy -= 4 * h * run * (ctx.asleep ? -3 : 1);
    s.hygiene -= 2.6 * h * run;
    s.bladder -= 7 * h;
    s.social -= 2.2 * h;
    if (ctx.sitting) { s.energy = Math.min(100, s.energy + 6 * h); s.fun = Math.min(100, s.fun + 1.5 * h); } // sitting down is restful
    s.fun -= 2.5 * h * (s.social < 25 ? 1.6 : 1); // loneliness drains your mood faster
    if (ctx.running) { // running builds fitness; fit people tire less
      const before = Math.floor(s.skills.fit);
      s.skills.fit = Math.min(10, s.skills.fit + h * 0.9);
      if (Math.floor(s.skills.fit) > before) this.ui.toast(`הכושר שלך השתפר! (רמה ${Math.floor(s.skills.fit)})`);
      s.energy += 4 * h * run * Math.min(0.5, s.skills.fit * 0.05);
    }
    for (const k of ['hunger', 'thirst', 'energy', 'hygiene', 'bladder', 'fun', 'social']) s[k] = Math.max(0, Math.min(100, s[k]));
    const crit = (s.hunger <= 0) + (s.thirst <= 0) + (s.energy <= 0);
    if (crit) s.health -= crit * 6 * h; else s.health = Math.min(100, s.health + 2 * h);
    if (s.bladder <= 0) { s.bladder = 60; s.hygiene = Math.max(0, s.hygiene - 50); s.fun -= 20; this.ui.toast('אופס... לא הספקת להגיע לשירותים.'); }
    if (s.health <= 0) this.faint();
    // gentle warnings (once per threshold crossing)
    this.warn('hunger', 20, 'הבטן מקרקרת. כדאי לאכול משהו.');
    this.warn('thirst', 20, 'הפה יבש. צריך לשתות.');
    this.warn('energy', 15, 'העיניים נעצמות לבד. צריך לישון.');
    this.warn('bladder', 20, 'צריך לשירותים, דחוף.');
    this.warn('hygiene', 15, 'מתחיל להריח... זמן למקלחת.');
    this.warn('social', 20, 'מרגיש קצת בודד. אולי לדבר עם השכנים?');
  }
  warn(k, th, text) {
    this._w ||= {};
    if (this.s[k] < th && !this._w[k]) { this._w[k] = true; this.ui.toast(text); }
    if (this.s[k] > th + 10) this._w[k] = false;
  }
  msg(from, text) { this.s.msgs.unshift({ from, text, t: `${this.dayName()} ${this.clock()}` }); this.s.msgs = this.s.msgs.slice(0, 30); this.ui.notify(from, text); }
  payRent() {
    const s = this.s;
    s.lastBillDay = s.day;
    this.pay(-1050, 'שכר דירה'); this.pay(-160, 'חשמל ומים');
    this.msg('בנק', `ירד מהחשבון: שכר דירה ₪1,050, חשמל ומים ₪160. יתרה: ₪${Math.round(s.money).toLocaleString('he-IL')}`);
    if (s.money < 0) this.msg('בנק', 'החשבון במינוס! כדאי לעבוד יותר שעות.');
  }
  faint() {
    const s = this.s;
    s.health = 60; s.hunger = Math.max(s.hunger, 40); s.thirst = Math.max(s.thirst, 50); s.energy = 60;
    this.pay(-750, 'בית חולים');
    this.ui.fade(() => { this.advance(14 * 60, false); this.ui.teleportHome(); }, 'התעלפת. התעוררת בבית חולים… חשבון של ₪750.');
  }

  // ---------- actions ----------
  do(a) {
    if (this.busy) return;
    const s = this.s, ui = this.ui;
    const timed = (minutes, text, fn, sound) => {
      this.busy = true;
      ui.fade(() => { if (!s.realtime) this.advance(minutes); fn(); this.busy = false; this.save(); }, text, sound);
    };
    switch (a) {
      case 'eat':
        if (s.food <= 0) return ui.toast('המקרר ריק. צריך לקנות אוכל במכולת (בלוק ממזרח).');
        return timed(15, 'אוכל ארוחה קרה מהמקרר…', () => { s.food--; s.hunger = Math.min(100, s.hunger + 40); s.thirst -= 3; });
      case 'cook':
        if (s.food <= 0) return ui.toast('אין מצרכים לבשל. צריך לקנות במכולת.');
        return timed(40, 'מבשל ואוכל ארוחה חמה…', () => {
          const c = s.skills.cook; s.food--; s.hunger = Math.min(100, s.hunger + 55 + c * 4); s.fun = Math.min(100, s.fun + 4 + c);
          s.skills.cook = Math.min(10, c + 0.5);
          if (Math.floor(s.skills.cook) > Math.floor(c)) ui.toast(`השתפרת בבישול! (רמה ${Math.floor(s.skills.cook)}) הארוחות משביעות יותר.`);
        }, 'cook');
      case 'drink':
        s.thirst = 100; s.bladder = Math.max(0, s.bladder - 6); if (!s.realtime) this.advance(1);
        ui.sound('water'); return ui.toast('שתית מים קרים.');
      case 'toilet':
        return timed(4, '…', () => { s.bladder = 100; }, 'flush');
      case 'wash':
        s.hygiene = Math.min(100, s.hygiene + 12); if (!s.realtime) this.advance(3);
        ui.sound('water'); return ui.toast('שטפת ידיים ופנים.');
      case 'shower':
        return timed(15, 'מתקלח…', () => { s.hygiene = 100; s.fun = Math.min(100, s.fun + 4); }, 'shower');
      case 'sleep': {
        if (s.energy > 85) return ui.toast('אתה לא עייף עכשיו.');
        const hours = Math.min(9, (100 - s.energy) / 11 + 0.5);
        return timed(hours * 60, `ישן ${hours.toFixed(1)} שעות…`, () => { s.energy = 100; s.health = Math.min(100, s.health + 10); s.fun = Math.min(100, s.fun + 5); });
      }
      case 'rest':
        return timed(30, 'יושב על הספה ונח…', () => { s.energy = Math.min(100, s.energy + 8); s.fun = Math.min(100, s.fun + 5); });
      case 'tv':
        return timed(60, 'רואה טלוויזיה…', () => { s.fun = Math.min(100, s.fun + 25); s.energy -= 2; }, 'tv');
      case 'work': {
        if (s.workedToday >= 9) return ui.toast('עבדת מספיק היום. מחר עוד יום.');
        if (s.energy < 15) return ui.toast('אתה עייף מדי בשביל לעבוד.');
        if (this.hour < 6 || this.hour > 22) return ui.toast('השעה מאוחרת מדי לעבוד.');
        if (s.day % 7 === 6) return ui.toast('שבת היום — המשרד סגור. לנוח!');
        const h = Math.min(2, 9 - s.workedToday);
        return timed(h * 60, `עובד מהבית ${h} שעות…`, () => {
          const rank = this.rank(), pay = Math.round(h * this.wage());
          this.pay(pay, 'משכורת'); s.workedToday += h; s.totalWorked += h;
          s.skills.code = Math.min(10, s.skills.code + h * 0.06);
          // tired, hungry or unwashed workers get less done and enjoy it less
          s.energy -= 8 * h; s.fun -= (s.fun < 30 ? 7 : 5) * h;
          ui.toast(`הרווחת ${fmt(pay)}. היום עבדת ${s.workedToday} שעות.`);
          const now = this.rank();
          if (now[1] !== rank[1]) this.msg('המנהלת', `מזל טוב! קיבלת קידום ל${now[1]}. השכר עולה ל-${fmt(this.wage())} לשעה 🎉`);
        }, 'keys');
      }
    }
  }
  // ---------- money, career, social ----------
  pay(amount, what) {
    const s = this.s; s.money += amount;
    s.bank.unshift({ what, amount: Math.round(amount), t: `${this.dayName()} ${this.clock()}` }); s.bank = s.bank.slice(0, 20);
  }
  rank() { let r = RANKS[0]; for (const k of RANKS) if (this.s.totalWorked >= k[0]) r = k; return r; }
  nextRank() { return RANKS.find((k) => k[0] > this.s.totalWorked); }
  wage() { return this.rank()[2] * (1 + this.s.skills.code * 0.03); }
  abs() { return this.s.day * 1440 + this.s.min; }
  shopOpen() {
    const d = this.s.day % 7, h = this.hour;
    if (d === 6) return [false, 'המכולת סגורה בשבת. אפשר להזמין משלוח… אחרי צאת שבת.'];
    if (d === 5) return h >= 7 && h < 14 ? [true] : [false, 'בשישי המכולת פתוחה רק עד 14:00.'];
    return h >= 7 && h < 22 ? [true] : [false, 'המכולת פתוחה בין 07:00 ל-22:00.'];
  }
  orderDelivery() {
    const s = this.s;
    if (s.day % 7 === 6) return this.ui.toast('אין משלוחים בשבת.');
    if (this.hour < 8 || this.hour > 23) return this.ui.toast('שירות המשלוחים פעיל בין 08:00 ל-23:00.');
    if (s.orders.length) return this.ui.toast('יש כבר הזמנה בדרך.');
    if (s.money < 245) return this.ui.toast('אין מספיק כסף בחשבון.');
    this.pay(-245, 'משלוח סופר (כולל ₪35 דמי משלוח)');
    const eta = 35 + Math.floor(Math.random() * 25);
    s.orders.push({ at: this.abs() + eta, food: 7 });
    this.msg('משלוחים', `ההזמנה התקבלה! השליח יגיע בעוד כ-${eta} דקות.`); this.save();
  }
  deliveries() {
    const s = this.s; if (!s.orders.length) return;
    const due = s.orders.filter((o) => this.abs() >= o.at); if (!due.length) return;
    s.orders = s.orders.filter((o) => this.abs() < o.at);
    for (const o of due) s.food += o.food;
    this.msg('משלוחים', 'השליח הגיע והכניס את הקניות למקרר. בתיאבון!'); this.save();
  }
  knows(p) { return (this.s.friends[p.id] || 0) > 0; }
  talk(p) {
    const s = this.s, k = s.friends[p.id] || 0, h = this.hour, he = !p.female;
    const hi = h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : h < 21 ? 'ערב טוב' : 'לילה טוב';
    if (s.friends._day?.[p.id] === s.day) return this.ui.toast(`${p.name}: כבר דיברנו היום, נדבר מחר 🙂`);
    const lines = k === 0
      ? [`${hi}! אני ${p.name}, ${he ? 'גר' : 'גרה'} פה בשכונה. נעים מאוד!`]
      : k < 3
        ? [`${hi}! מה נשמע?`, 'ראית כמה חם היום? יאללה שיגיע כבר החורף.', 'שמעת שפותחים גינה חדשה ליד המכולת?', 'אני רץ לסופר לפני שסוגרים.', 'הבן של השכנים שוב שם מוזיקה בשתיים בלילה...']
        : [`${hi} ${he ? 'אחי' : 'מותק'}! תבוא לקפה מתישהו.`, 'אם אתה צריך משהו מהסופר תגיד לי, אני הולך עכשיו.', 'שמעתי שקיבלת קידום? כל הכבוד!', 'בשישי אני עושה על האש, אתה מוזמן!'];
    // personality, the hour and how the player looks change the answer
    const t = p.temper, pickL = (a) => a[Math.floor(Math.random() * a.length)];
    let line = pickL(lines);
    if (t === 'grumpy' && k < 3) line = pickL(['כן? מה אתה רוצה?', 'אני לא קונה כלום, תודה.', `${hi}... יאללה, אני ממהר.`]);
    else if (t === 'shy' && k < 2) line = pickL(['אה... היי.', `${hi}... (מחייך במבוכה)`]);
    else if (t === 'busy') line = pickL(['רגע, אני בטלפון... כן, היי!', 'סליחה, אני ממש ממהר לעבודה. נדבר!', `${hi}! אין לי שנייה היום.`]);
    else if (t === 'elder' && Math.random() < 0.5) line = pickL(['פעם השכונה הזאת הייתה שקטה יותר, אתה יודע?', 'תשמור על עצמך, בחור צעיר. ותאכל משהו, אתה רזה!', `${hi}, חמוד. איך ההורים?`]);
    if (h >= 23 || h < 5) line = pickL(['מה אתה עושה ער בשעה כזאת?', 'לילה... גם אתה לא מצליח לישון?']);
    if (s.hygiene < 20) line = t === 'grumpy' ? 'אחי, תתקלח. ברצינות.' : '(מתרחק קצת) אממ... יום ארוך, הא?';
    else if (s.energy < 15) line = 'אתה נראה גמור. לך לישון קצת!';
    s.friends[p.id] = k + 1; (s.friends._day ||= {})[p.id] = s.day; s.talks = (s.talks || 0) + 1;
    s.social = Math.min(100, s.social + (t === 'grumpy' && k < 3 ? 6 : t === 'busy' ? 9 : 18) + Math.min(k, 5) * 2); s.fun = Math.min(100, s.fun + 4);
    this.ui.notify(p.name, line); this.onSay?.(p, line);
    if (k + 1 === 3) this.ui.toast(`${p.name} ${he ? 'הפך' : 'הפכה'} לחבר/ה שלך בשכונה.`);
    // a good friend sometimes helps out
    if (k >= 4 && Math.random() < 0.25) { s.food += 1; this.msg(p.name, 'השארתי לך עוגה ליד הדלת 🍰 (+1 ארוחה)'); }
    this.save();
  }
  // ---------- car: fuel ----------
  burn(metres) {
    const s = this.s, before = s.fuel;
    s.fuel = Math.max(0, s.fuel - metres * 0.004); s.odo += metres; // ~4 L per km: the city is small
    if (before >= 5 && s.fuel < 5) this.ui.toast('נורת דלק נדלקה ⛽ תחנת הדלק נמצאת ליד המכולת (צפון-מזרח לבית).');
    if (before > 0 && s.fuel <= 0) this.ui.toast('נגמר הדלק! אפשר להזמין ג׳ריקן מהטלפון.');
  }
  fuelLabel() { return this.s.fuel > 39.5 ? 'המיכל מלא' : `לתדלק עד הסוף (₪${(7.62 * (40 - this.s.fuel)).toFixed(0)})`; }
  refuel(carNear) {
    const s = this.s;
    if (!carNear) return this.ui.toast('צריך להביא את הרכב לעמדה, לכבות ולצאת ממנו.');
    const litres = 40 - s.fuel;
    if (litres < 0.5) return this.ui.toast('המיכל כבר מלא.');
    const can = Math.min(litres, Math.max(0, s.money) / 7.62);
    if (can < 1) return this.ui.toast('אין מספיק כסף בחשבון לתדלוק.');
    this.busy = true;
    this.ui.fade(() => {
      if (!s.realtime) this.advance(5);
      s.fuel += can; this.pay(-can * 7.62, `תדלוק ${can.toFixed(1)} ליטר (95)`);
      this.busy = false; this.save();
    }, `מתדלק ${can.toFixed(1)} ליטר…`);
  }
  jerrycan() {
    const s = this.s;
    if (s.fuel > 30) return this.ui.toast('יש מספיק דלק במיכל.');
    if (s.money < 95) return this.ui.toast('אין מספיק כסף בחשבון.');
    this.pay(-95, 'שירותי דרך: ג׳ריקן 6 ליטר'); s.fuel += 6;
    this.msg('שירותי דרך', 'הטכנאי הגיע ומילא 6 ליטר דלק. סע לתחנה לתדלק עד הסוף.'); this.save();
  }
  kiosk() {
    const items = [
      { name: 'קפה הפוך גדול', price: 14, run: () => { this.s.energy = Math.min(100, this.s.energy + 14); this.s.fun = Math.min(100, this.s.fun + 3); this.s.thirst = Math.min(100, this.s.thirst + 10); } },
      { name: 'קרואסון חמאה', price: 12, run: () => (this.s.hunger = Math.min(100, this.s.hunger + 20)) },
      { name: 'כריך טונה', price: 26, run: () => (this.s.hunger = Math.min(100, this.s.hunger + 38)) },
      { name: 'שתייה קרה', price: 9, run: () => (this.s.thirst = 100) },
      { name: 'כרטיס גירוד (₪10)', price: 10, run: () => { const w = Math.random(); const prize = w < 0.02 ? 500 : w < 0.1 ? 50 : w < 0.3 ? 10 : 0; if (prize) { this.pay(prize, 'זכייה בכרטיס גירוד'); this.ui.toast(`זכית ב-₪${prize}! 🎉`); this.s.fun = Math.min(100, this.s.fun + 10); } else this.ui.toast('לא זכית הפעם.'); } },
    ];
    this.ui.menu('המרכול של תחנת הדקלים', items.map((it) => ({
      label: `${it.name} — ₪${it.price}`,
      run: () => {
        if (this.s.money < it.price) return this.ui.toast('אין מספיק כסף בחשבון.');
        this.pay(-it.price, 'תחנת דלק: ' + it.name); this.ui.sound('coin'); it.run(); this.save();
      },
    })));
  }

  // ---------- things you do with objects ----------
  recycled() {
    const s = this.s; s.recycled++; s.fun = Math.min(100, s.fun + 3);
    this.ui.sound('coin');
    this.ui.toast(s.recycled % 5 === 0 ? `מיחזרת כבר ${s.recycled} בקבוקים ופחיות! השכונה נקייה יותר 🌱` : 'מיחזרת! ♻️');
  }
  broke(p) {
    const s = this.s; s.broken++; s.fun = Math.max(0, s.fun - 3);
    this.ui.toast(`אופס! ${p.name} נשבר${p.name === 'צלחת' || p.name === 'כוס' || p.name === 'קערה' ? 'ה' : ''}.`);
  }
  readBook() {
    if (this.busy) return;
    const s = this.s; this.busy = true;
    this.ui.fade(() => { if (!s.realtime) this.advance(40); s.fun = Math.min(100, s.fun + 14); s.energy -= 2; s.read++; this.busy = false; this.save(); }, 'קורא ספר…');
  }

  // ---------- weekly goals ----------
  friendCount() { return Object.entries(this.s.friends).filter(([k, v]) => k !== '_day' && v >= 3).length; }
  snapshot() { const s = this.s; return { money: s.money, work: s.totalWorked, friends: this.friendCount(), cook: s.skills.cook, fit: s.skills.fit, code: s.skills.code, odo: s.odo, talks: s.talks || 0, recycled: s.recycled || 0 }; }
  goalDefs() {
    return {
      work: { text: (n) => `לעבוד ${n} שעות השבוע`, opts: [16, 24, 30], val: (b) => this.s.totalWorked - b.work, unit: 'ש׳' },
      save: { text: (n) => `לחסוך ₪${n.toLocaleString('he-IL')} השבוע`, opts: [500, 900, 1400], val: (b) => this.s.money - b.money, unit: '₪' },
      talk: { text: (n) => `לשוחח עם ${n} שכנים`, opts: [4, 6, 8], val: (b) => (this.s.talks || 0) - b.talks, unit: '' },
      friend: { text: (n) => n === 1 ? 'להכיר חבר/ה חדש/ה בשכונה' : `להכיר ${n} חברים חדשים בשכונה`, opts: [1, 2], val: (b) => this.friendCount() - b.friends, unit: '' },
      cook: { text: () => 'לעלות רמה בבישול', opts: [1], val: (b) => Math.floor(this.s.skills.cook) - Math.floor(b.cook), unit: '' },
      fit: { text: () => 'לעלות רמה בכושר (ריצה)', opts: [1], val: (b) => Math.floor(this.s.skills.fit) - Math.floor(b.fit), unit: '' },
      recycle: { text: (n) => `למחזר ${n} בקבוקים ופחיות`, opts: [4, 8], val: (b) => this.s.recycled - (b.recycled || 0), unit: '' },
    };
  }
  goals() {
    const s = this.s, week = Math.floor(s.day / 7), defs = this.goalDefs();
    if (!s.goals || s.goals.week !== week) {
      const keys = Object.keys(defs).sort(() => Math.random() - 0.5).slice(0, 3);
      s.goals = { week, base: this.snapshot(), list: keys.map((k) => { const d = defs[k], n = d.opts[Math.floor(Math.random() * d.opts.length)]; return { k, n, reward: 120 + Math.round(Math.random() * 6) * 30, done: false }; }) };
      this.msg('יעדים', 'יעדי השבוע: ' + s.goals.list.map((g) => defs[g.k].text(g.n)).join(' · '));
      return;
    }
    for (const g of s.goals.list) {
      if (g.done) continue;
      if (defs[g.k].val(s.goals.base) >= g.n) {
        g.done = true; this.pay(g.reward, 'בונוס יעד שבועי'); s.fun = Math.min(100, s.fun + 10);
        this.ui.sound('coin'); this.msg('יעדים', `🎯 השלמת יעד: ${defs[g.k].text(g.n)}! קיבלת ₪${g.reward}.`);
        if (s.goals.list.every((x) => x.done)) { this.pay(300, 'בונוס: כל יעדי השבוע'); this.msg('יעדים', '🏆 השלמת את כל יעדי השבוע! בונוס ₪300.'); }
        this.save();
      }
    }
  }
  goalRows() {
    const s = this.s; if (!s.goals) return [];
    const defs = this.goalDefs();
    return s.goals.list.map((g) => ({ text: defs[g.k].text(g.n), reward: g.reward, done: g.done, p: g.done ? 1 : Math.max(0, Math.min(1, defs[g.k].val(s.goals.base) / g.n)) }));
  }
  openShop() {
    const [open, why] = this.shopOpen();
    if (!open) return this.ui.toast(why);
    const items = [
      { name: 'סל קניות שבועי (7 ארוחות)', price: 210, run: () => (this.s.food += 7) },
      { name: 'לחם, גבינה וירקות (3 ארוחות)', price: 68, run: () => (this.s.food += 3) },
      { name: 'בורקס חם (לאכול עכשיו)', price: 14, run: () => (this.s.hunger = Math.min(100, this.s.hunger + 25)) },
      { name: 'בקבוק מים קרים', price: 6, run: () => (this.s.thirst = 100) },
      { name: 'שוקולד', price: 8, run: () => { this.s.fun = Math.min(100, this.s.fun + 6); this.s.hunger = Math.min(100, this.s.hunger + 6); } },
    ];
    this.ui.menu('מכולת השכונה — מה תרצה?', items.map((it) => ({
      label: `${it.name} — ₪${it.price}`,
      run: () => {
        if (this.s.money < it.price) return this.ui.toast('אין מספיק כסף בחשבון.');
        this.pay(-it.price, 'מכולת: ' + it.name); it.run(); this.ui.sound('coin'); this.ui.toast(`קנית: ${it.name}`); this.save();
      },
    })));
  }
}
