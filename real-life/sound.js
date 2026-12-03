// All sounds are synthesised with WebAudio: wind, distant traffic, birds, crickets,
// footsteps on different floors, car engines, doors, water, phone notifications.
export class Sound {
  init() {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.8; this.master.connect(c.destination);
    const len = c.sampleRate * 3;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; d[i] = w; }
    this.brown = c.createBuffer(1, len, c.sampleRate);
    const bd = this.brown.getChannelData(0);
    for (let i = 0; i < len; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = b * 3.5; }
    // looping beds
    this.wind = this.loop(this.noise, 'bandpass', 500, 0.6);
    this.city = this.loop(this.brown, 'lowpass', 260, 0.0);
    this.engine = this.loop(this.brown, 'lowpass', 140, 0.0);
    this.room = this.loop(this.brown, 'lowpass', 90, 0.0); // fridge/room hum
    this.birdT = 0; this.cricketT = 0; this.dogT = 20 + Math.random() * 40;
  }
  loop(buf, type, freq, gain) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = c.createGain(); g.gain.value = gain;
    s.connect(f).connect(g).connect(this.master); s.start();
    return { s, f, g };
  }
  burst({ freq = 800, type = 'lowpass', dur = 0.12, gain = 0.3, q = 1, buf, attack = 0.005, rate = 1 }) {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(); s.buffer = buf || this.noise; s.playbackRate.value = rate;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); const t = c.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
  }
  tone(freqs, dur, gain = 0.15, type = 'sine') {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = type;
    freqs.forEach((f, i) => o.frequency.setValueAtTime(f, t + (i * dur) / freqs.length));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  knock(g, mat) { // an object hitting something: pitch by material, loudness by impact
    if (!this.ctx || mat === 'soft') return;
    const f = { wood: 500, glass: 2600, ceramic: 2000, metal: 1800, plastic: 900, ball: 260, food: 300 }[mat] || 700;
    this.burst({ freq: f * (0.85 + Math.random() * 0.3), type: 'bandpass', q: mat === 'metal' || mat === 'glass' ? 5 : 1.5, dur: mat === 'metal' ? 0.18 : 0.07, gain: 0.08 + g * 0.4 });
    this.burst({ freq: 180, dur: 0.05, gain: g * 0.25 });
  }
  horn() { // two detuned square waves through a lowpass, like a small car's horn
    const c = this.ctx; if (!c) return; const t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 2200; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.02); g.gain.setValueAtTime(0.12, t + 0.38); g.gain.linearRampToValueAtTime(0, t + 0.45);
    f.connect(g).connect(this.master);
    for (const hz of [415, 523]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = hz; o.connect(f); o.start(t); o.stop(t + 0.5); }
  }
  step(surface, run) {
    if (!this.ctx) return;
    const v = run ? 1.4 : 1;
    if (surface === 'tile') { this.burst({ freq: 2200, type: 'bandpass', q: 1.5, dur: 0.07, gain: 0.25 * v }); this.burst({ freq: 300, dur: 0.06, gain: 0.25 * v }); }
    else if (surface === 'stone') { this.burst({ freq: 1400, type: 'bandpass', q: 0.8, dur: 0.1, gain: 0.22 * v }); this.burst({ freq: 200, dur: 0.08, gain: 0.3 * v }); }
    else { this.burst({ freq: 900, type: 'bandpass', q: 0.6, dur: 0.12, gain: 0.2 * v }); this.burst({ freq: 160, dur: 0.09, gain: 0.3 * v }); }
  }
  play(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'door': this.burst({ freq: 180, dur: 0.35, gain: 0.6 }); this.burst({ freq: 2500, type: 'bandpass', q: 3, dur: 0.06, gain: 0.2 }); break;
      case 'water': this.burst({ freq: 3000, type: 'bandpass', q: 0.5, dur: 1.5, gain: 0.2, attack: 0.1 }); break;
      case 'shower': this.burst({ freq: 4000, type: 'highpass', dur: 2.2, gain: 0.25, attack: 0.2 }); break;
      case 'flush': this.burst({ freq: 900, type: 'bandpass', q: 0.4, dur: 2.0, gain: 0.35, attack: 0.05 }); break;
      case 'cook': this.burst({ freq: 5000, type: 'highpass', dur: 2.0, gain: 0.12, attack: 0.3 }); break;
      case 'keys': for (let i = 0; i < 12; i++) setTimeout(() => this.burst({ freq: 3500, type: 'bandpass', q: 4, dur: 0.03, gain: 0.15 }), i * 90 + Math.random() * 40); break;
      case 'tv': this.burst({ freq: 1200, type: 'bandpass', q: 0.3, dur: 2.0, gain: 0.08, attack: 0.2 }); break;
      case 'coin': this.tone([1320, 1760], 0.25, 0.12, 'triangle'); break;
      case 'notify': this.tone([880, 1175], 0.3, 0.1); break;
      case 'crash': this.burst({ freq: 120, dur: 0.6, gain: 0.9 }); this.burst({ freq: 3000, type: 'bandpass', q: 0.7, dur: 0.4, gain: 0.35 }); for (let i = 0; i < 6; i++) setTimeout(() => this.burst({ freq: 4500, type: 'bandpass', q: 5, dur: 0.05, gain: 0.12 }), 60 + i * 50); break;
      case 'glass': for (let i = 0; i < 9; i++) setTimeout(() => this.burst({ freq: 3500 + Math.random() * 4000, type: 'bandpass', q: 6, dur: 0.08 + Math.random() * 0.15, gain: 0.18 }), i * 25 + Math.random() * 30); this.burst({ freq: 900, type: 'bandpass', q: 1, dur: 0.12, gain: 0.3 }); break;
      case 'tap': this.tone([1500], 0.04, 0.06); break;
    }
  }
  update(dt, { indoor, night, cars, player }) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, k = indoor ? 0.25 : 1;
    this.wind.g.gain.setTargetAtTime((0.05 + 0.03 * Math.sin(t * 0.3)) * k, t, 0.5);
    this.wind.f.frequency.setTargetAtTime(400 + 200 * Math.sin(t * 0.17), t, 0.5);
    this.city.g.gain.setTargetAtTime((0.12 - night * 0.06) * k, t, 0.5);
    this.room.g.gain.setTargetAtTime(indoor ? 0.08 : 0, t, 0.3);
    // nearest moving car -> engine/tyre rumble
    let best = 0;
    for (const car of cars) {
      const d = Math.hypot(car.g.position.x - player.x, car.g.position.z - player.z);
      const v = (car.speed || 0) / 12;
      best = Math.max(best, v * Math.max(0, 1 - d / 40) ** 2);
    }
    this.engine.g.gain.setTargetAtTime(best * 0.9 * (indoor ? 0.3 : 1), t, 0.15);
    this.engine.f.frequency.setTargetAtTime(120 + best * 500, t, 0.2);
    // birds by day, crickets at night
    this.birdT -= dt; this.cricketT -= dt; this.dogT -= dt;
    if (this.birdT < 0) {
      this.birdT = 1 + Math.random() * 5;
      if (night < 0.5) {
        const base = 2500 + Math.random() * 2000, n = 2 + Math.floor(Math.random() * 5);
        for (let i = 0; i < n; i++) setTimeout(() => this.tone([base, base * 1.25, base * 0.9], 0.12, 0.03 * k), i * 140);
      }
    }
    if (this.cricketT < 0) {
      this.cricketT = 0.5 + Math.random() * 0.6;
      if (night > 0.5) for (let i = 0; i < 3; i++) setTimeout(() => this.tone([4600], 0.04, 0.02 * k), i * 60);
    }
    if (this.dogT < 0) { this.dogT = 40 + Math.random() * 80; for (let i = 0; i < 2; i++) setTimeout(() => this.burst({ freq: 600, type: 'bandpass', q: 3, dur: 0.18, gain: 0.08 * k, buf: this.brown }), i * 350); }
  }
}
