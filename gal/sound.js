// כל הצלילים נוצרים בדפדפן, בלי קבצים
let ac; const A = () => ac || (ac = new (window.AudioContext || window.webkitAudioContext)());
export const unlock = async () => { try { await A().resume(); } catch {} return ready(); };
export const ready = () => ac?.state === 'running';
export const ctx = () => A();
const noise = s => { const b = A().createBuffer(1, A().sampleRate * s, A().sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = A().createBufferSource(); n.buffer = b; return n; };
const env = (pts, t = A().currentTime) => { const g = A().createGain(); g.gain.setValueAtTime(.0001, t); for (const [d, v] of pts) g.gain.linearRampToValueAtTime(Math.max(.0001, v), t + d); g.connect(A().destination); return g; };
const tone = (f, at, len, v, type = 'triangle') => { const t = A().currentTime + at, o = A().createOscillator(), g = A().createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(A().destination); o.start(t); o.stop(t + len + .05); };
export const FX = {
  wave() { const n = noise(4.6), f = A().createBiquadFilter(), t = A().currentTime; f.type = 'lowpass'; f.frequency.setValueAtTime(220, t); f.frequency.exponentialRampToValueAtTime(3800, t + 2); f.frequency.exponentialRampToValueAtTime(380, t + 4.4); n.connect(f).connect(env([[1.9, .5], [2.3, .42], [4.5, 0]])); n.start(); },
  drum(len = 1.5) { for (let i = 0, t = 0; t < len; i++, t += .052) { const n = noise(.07), f = A().createBiquadFilter(), g = A().createGain(), at = A().currentTime + t; f.type = 'bandpass'; f.frequency.value = i % 2 ? 210 : 260; f.Q.value = .8; g.gain.setValueAtTime(.12 + .55 * (t / len) ** 2, at); g.gain.exponentialRampToValueAtTime(.001, at + .065); n.connect(f).connect(g).connect(A().destination); n.start(at); } setTimeout(FX.hit, len * 1000); },
  hit() { const n = noise(1.6), f = A().createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 4200; n.connect(f).connect(env([[.005, .3], [.3, .09], [1.5, 0]])); n.start(); tone(65, 0, .5, .6, 'sine'); [523, 659, 784].forEach(f => tone(f, .02, .7, .13)); },
  fanfare() { [[523, 0], [523, .16], [523, .32], [698, .48], [880, .8], [784, 1.1], [1047, 1.35]].forEach(([f, t], i) => { tone(f, t, i === 6 ? 1.5 : .32, .17, 'sawtooth'); tone(f / 2, t, i === 6 ? 1.5 : .32, .13); }); setTimeout(FX.hit, 1350); },
  moon() { [220, 330, 440, 554, 659].forEach((f, i) => { const g = env([[1.7, .05], [3.6, .07], [7.4, 0]]), o = A().createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = i * 4 - 8; o.connect(g); o.start(); o.stop(A().currentTime + 7.5); }); [1319, 1568, 2093, 2637].forEach((f, i) => tone(f, 2.45 + i * .09, 1.6, .1, 'sine')); for (let i = 0; i < 6; i++) tone(880 * 2 ** (i / 6), 2.9 + i * .16, .5, .05, 'sine'); const n = noise(1.9), f = A().createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 130; n.connect(f).connect(env([[.3, .8], [1.4, .7], [1.8, 0]], A().currentTime + 3.9)); n.start(A().currentTime + 3.9); setTimeout(FX.wave, 5200); },
  hop() { tone(420, 0, .12, .07, 'sine'); tone(640, .05, .12, .06, 'sine'); }, eat() { tone(988, 0, .09, .08); tone(1319, .07, .14, .08); }, splash() { const n = noise(.7), f = A().createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; n.connect(f).connect(env([[.02, .4], [.65, 0]])); n.start(); },
  pop(i = 0) { const f = 392 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.min(2, Math.floor(i / 5)) * .5); tone(f, 0, .22, .3, 'sine'); tone(f * 2, .03, .3, .16); tone(f * 3, .05, .18, .05, 'sine'); },
  chime() { [784, 1175, 1568].forEach((f, i) => tone(f, i * .12, .9, .12, 'sine')); },
};
export const play = (k, on = true, x) => { if (on && ready()) try { FX[k](x); } catch {} };
// הקלטה -> WAV מונו 24kHz, שמתנגן בכל מכשיר
export async function toWav(blob, max = 15) {
  const src = await A().decodeAudioData(await blob.arrayBuffer()), sr = 24000, len = Math.min(src.duration, max), O = window.OfflineAudioContext || window.webkitOfflineAudioContext, o = new O(1, Math.ceil(len * sr), sr), n = o.createBufferSource(); n.buffer = src; n.connect(o.destination); n.start();
  const d = (await o.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2)), w = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0))); let pk = .01; for (const x of d) pk = Math.max(pk, Math.abs(x)); const g = Math.min(6, .92 / pk);
  w(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i] * g)) * 32767, true); return new Blob([v], { type: 'audio/wav' });
}
export const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(b); });
