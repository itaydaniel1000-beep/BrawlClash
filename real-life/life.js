// The life simulation: time, money, body needs, the things you can do, and bills.
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const KEY = 'real-life-save-v1';
const WAGE = 58; // ₪ per hour

const fresh = () => ({
  day: 0, min: 7 * 60 + 30,     // day index (0 = Sunday) and minutes since midnight
  money: 2450, food: 2, water: 0,
  hunger: 68, thirst: 72, energy: 82, hygiene: 60, bladder: 75, fun: 60, health: 100,
  workedToday: 0, totalWorked: 0, lastBillDay: 0,
  realtime: false,
  msgs: [{ from: 'בעל הבית', text: 'בוקר טוב! תזכורת: שכר הדירה (₪1,050) יורד כל יום ראשון.', t: 'ראשון 07:30' }],
});

export class Life {
  constructor(ui) {
    this.ui = ui;
    try { this.s = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || 'null') }; } catch { this.s = fresh(); }
    if (!this.s || typeof this.s.min !== 'number') this.s = fresh();
    this.busy = false;
    this.saveT = 0;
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
    s.fun -= 2.5 * h;
    for (const k of ['hunger', 'thirst', 'energy', 'hygiene', 'bladder', 'fun']) s[k] = Math.max(0, Math.min(100, s[k]));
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
    s.money -= 1050 + 160;
    this.msg('בנק', `ירד מהחשבון: שכר דירה ₪1,050, חשמל ומים ₪160. יתרה: ₪${Math.round(s.money).toLocaleString('he-IL')}`);
    if (s.money < 0) this.msg('בנק', 'החשבון במינוס! כדאי לעבוד יותר שעות.');
  }
  faint() {
    const s = this.s;
    s.health = 60; s.hunger = Math.max(s.hunger, 40); s.thirst = Math.max(s.thirst, 50); s.energy = 60;
    s.money -= 750;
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
        return timed(40, 'מבשל ואוכל ארוחה חמה…', () => { s.food--; s.hunger = Math.min(100, s.hunger + 60); s.fun = Math.min(100, s.fun + 6); }, 'cook');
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
        if (s.hour < 6 || s.hour > 22) return ui.toast('השעה מאוחרת מדי לעבוד.');
        const h = Math.min(2, 9 - s.workedToday);
        return timed(h * 60, `עובד מהבית ${h} שעות…`, () => {
          const pay = Math.round(h * WAGE);
          s.money += pay; s.workedToday += h; s.totalWorked += h;
          s.energy -= 8 * h; s.fun -= 5 * h;
          ui.toast(`הרווחת ₪${pay}. היום עבדת ${s.workedToday} שעות.`);
          if (s.totalWorked % 20 === 0) this.msg('המנהלת', 'עבודה טובה השבוע 👍');
        }, 'keys');
      }
    }
  }
  openShop() {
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
        this.s.money -= it.price; it.run(); this.ui.sound('coin'); this.ui.toast(`קנית: ${it.name}`); this.save();
      },
    })));
  }
}
