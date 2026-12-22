// 効果音とBGM（ファイルなし・その場で合成）
let ac = null, out, mus, nb; export let muted = false;
export function initAudio() {
  if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C();
  out = ac.createGain(); const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination); out.gain.value = muted ? 0 : .8; mus = ac.createGain(); mus.gain.value = .5; mus.connect(out);
  nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  document.addEventListener('visibilitychange', () => { document.hidden ? ac.suspend() : ac.resume(); });
}
export function setMute(m) { muted = m; if (ac) out.gain.value = m ? 0 : .8; }
function tone(f, d, type = 'sine', v = .15, to = f, t = 0, dst = out, a = .005) { if (!ac) return; const s = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + d); g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(dst); o.start(s); o.stop(s + d + .02); }
function noise(d, v = .2, f = 1200, to = f, t = 0, q = .7, type = 'lowpass', dst = out) { if (!ac) return; const s = ac.currentTime + t, b = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); b.buffer = nb; b.loop = true; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, s); l.frequency.exponentialRampToValueAtTime(Math.max(30, to), s + d); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + d); b.connect(l).connect(g).connect(dst); b.start(s, Math.random() * .8); b.stop(s + d + .02); }
export const sfx = {
  step(w) { noise(.05, .07, w ? 500 : 900, 200); }, jump() { tone(260, .18, 'triangle', .16, 620); noise(.08, .05, 2500); }, land() { noise(.11, .2, 500, 120); tone(110, .1, 'sine', .2, 60); },
  swing(n = 0) { noise(.16, .22, 900 + n * 300, 4200, 0, 2, 'bandpass'); }, hit() { noise(.12, .4, 2600, 300); tone(190, .14, 'square', .14, 60); }, clang() { for (const f of [1240, 1870, 2710]) tone(f, .5, 'triangle', .08, f * .98); noise(.05, .25, 5000); },
  slam() { noise(.5, .7, 700, 60); tone(75, .5, 'sine', .55, 32); }, splat() { tone(700, .16, 'square', .12, 90); noise(.14, .4, 900, 200); }, peel() { tone(180, .22, 'sawtooth', .06, 900); noise(.2, .12, 1500, 4000); },
  flap() { noise(.09, .1, 1600, 600, 0, 1.5, 'bandpass'); }, pop() { tone(180, .13, 'sine', .4, 900); tone(900, .16, 'sine', .18, 1500, .09); }, coin(n = 0) { const k = Math.pow(2, Math.min(n, 9) / 12); tone(988 * k, .08, 'square', .06); tone(1319 * k, .26, 'square', .06, 1319 * k, .07); },
  hurt() { tone(420, .22, 'sawtooth', .13, 130); }, fall() { tone(900, .9, 'sine', .15, 160); }, bones() { for (let i = 0; i < 8; i++) tone(500 + Math.random() * 1100, .06, 'triangle', .11, 400, i * .035); }, rise() { noise(.6, .2, 200, 700); for (let i = 0; i < 4; i++) tone(300 + i * 90, .06, 'triangle', .08, 300, i * .09); },
  crash() { noise(.9, .8, 1500, 80); tone(60, .7, 'sine', .5, 28); for (let i = 0; i < 6; i++) noise(.12, .25, 1800, 300, .1 + i * .09); }, rumble() { noise(1.6, .4, 130, 90); }, gate() { noise(.9, .3, 400, 200, 0, 4, 'bandpass'); tone(80, .3, 'square', .15, 50, .8); }, pick() { tone(520, .1, 'triangle', .2); tone(780, .2, 'triangle', .2, 780, .08); }, throwIt() { noise(.2, .2, 700, 2600, 0, 1, 'bandpass'); }, pot() { noise(.25, .45, 3200, 700); for (let i = 0; i < 4; i++) tone(1500 + Math.random() * 1400, .07, 'triangle', .08, 900, i * .03); }, check() { [523, 659, 784].forEach((f, i) => tone(f, .16, 'triangle', .16, f, i * .08)); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { tone(f, .3, 'square', .08, f, i * .12); tone(f / 2, .3, 'triangle', .13, f / 2, i * .12); }); }, eyes() { tone(70, 1.1, 'sawtooth', .13, 140); },
};
// BGM：場所で曲調がかわる
const N = n => 440 * Math.pow(2, (n - 69) / 12);
const SONG = {
  west: { bpm: 104, bass: [40, 0, 47, 0, 43, 0, 47, 0, 38, 0, 45, 0, 40, 0, 47, 47], mel: [[64, 0, 0, 67, 0, 71, 0, 69, 0, 67, 0, 64, 0, 0, 62, 0], [64, 0, 0, 67, 0, 71, 0, 74, 0, 71, 0, 69, 71, 0, 0, 0], [0, 0, 76, 0, 74, 0, 71, 0, 69, 0, 67, 69, 0, 64, 0, 0]], v: 'square', hat: 1 },
  cave: { bpm: 96, bass: [36, 0, 0, 36, 0, 0, 39, 0, 36, 0, 0, 36, 0, 41, 0, 39], mel: [[0, 0, 60, 0, 63, 0, 0, 66, 0, 0, 63, 0, 60, 0, 0, 0], [0, 0, 67, 0, 66, 0, 0, 63, 0, 0, 60, 0, 59, 0, 0, 0]], v: 'triangle', hat: 0 },
  wind: { bpm: 88, bass: [41, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 50, 0, 0, 0], mel: [[69, 0, 72, 0, 76, 0, 0, 74, 0, 0, 72, 0, 67, 0, 0, 0], [71, 0, 74, 0, 79, 0, 0, 76, 0, 0, 74, 0, 71, 0, 0, 0]], v: 'sine', hat: 0 },
  fight: { bpm: 138, bass: [38, 38, 0, 38, 41, 0, 38, 0, 38, 38, 0, 38, 44, 0, 43, 41], mel: [[62, 0, 65, 0, 69, 0, 68, 69, 0, 65, 0, 62, 0, 60, 62, 0], [74, 0, 72, 0, 69, 0, 68, 0, 65, 0, 68, 69, 0, 0, 0, 0]], v: 'square', hat: 1 },
};
let cur = null, nt = 0, st = 0;
export function music(name) { if (cur !== name) { cur = name; st = 0; if (ac) nt = ac.currentTime + .15; } }
export function musicTick() {
  if (!ac || !cur || ac.state !== 'running') return; const S = SONG[cur], d = 60 / S.bpm / 2; if (nt < ac.currentTime - .3) nt = ac.currentTime + .05;
  while (nt < ac.currentTime + .15) { const t = Math.max(0, nt - ac.currentTime), i = st % 16, bar = Math.floor(st / 16), b = S.bass[i], m = S.mel[bar % S.mel.length][i];
    if (b) tone(N(b), d * 1.6, 'triangle', .3, N(b), t, mus); if (m && bar % 8 > 0) { tone(N(m), d * 2.6, S.v, S.v === 'square' ? .055 : .13, N(m), t, mus, .012); if (S.v !== 'square') tone(N(m + 12), d * 4, 'sine', .035, N(m + 12), t, mus); }
    if (S.hat && i % 2 === 0) noise(.04, .09, 7000, 7000, t, 1, 'highpass', mus); if (i % 8 === 0 && S.hat) tone(110, .13, 'sine', .32, 42, t, mus); if (i % 8 === 4 && S.hat) noise(.1, .13, 1900, 900, t, 1, 'bandpass', mus);
    if (!S.hat && i % 8 === 0) tone(N(b || 36) / 2, d * 7, 'sine', .12, N(b || 36) / 2, t, mus, .2); nt += d; st++; }
}
