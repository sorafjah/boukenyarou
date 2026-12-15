// 効果音（WebAudioで合成。音ファイルなし）
let ctx = null;
export function initAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
function tone(freq, dur, type = 'square', vol = 0.15, slide = 0, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.2, lp = 1200, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp;
  const g = ctx.createGain(); g.gain.value = vol;
  s.connect(f).connect(g).connect(ctx.destination); s.start(t);
}
// はくしゅ 1つ（ノイズを 帯域フィルタで まるく）
let clapBuf = null;
function clap(at, vol) {
  if (!clapBuf) { const n = Math.floor(ctx.sampleRate * 0.12); clapBuf = ctx.createBuffer(1, n, ctx.sampleRate); const d = clapBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1); }
  const s = ctx.createBufferSource(); s.buffer = clapBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1000 + Math.random() * 600; f.Q.value = 1.2;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.1);
  s.connect(f).connect(g).connect(ctx.destination); s.start(at); s.stop(at + 0.12);
}
// 「ワーッ」（ノイズを 声っぽい 帯域で ふくらませる）
function crowd(at, dur) {
  const n = Math.floor(ctx.sampleRate * dur); const b = ctx.createBuffer(1, n, ctx.sampleRate); const d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < n; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 6; }
  const s = ctx.createBufferSource(); s.buffer = b;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.9;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.12, at + 0.25); g.gain.linearRampToValueAtTime(0.0001, at + dur);
  s.connect(f).connect(g).connect(ctx.destination); s.start(at);
}
export const sfx = {
  jump() { tone(320, 0.15, 'square', 0.08, 400); },
  land() { noise(0.06, 0.08, 500); },
  punch() { noise(0.08, 0.15, 2000); },
  swing() { noise(0.12, 0.12, 3500); tone(700, 0.1, 'sawtooth', 0.04, -400); },
  hit() { tone(180, 0.12, 'square', 0.12, -100); noise(0.1, 0.15, 1500); },
  hurt() { tone(400, 0.25, 'sawtooth', 0.12, -300); },
  bones() { for (let i = 0; i < 6; i++) tone(600 + Math.random() * 900, 0.05, 'square', 0.06, 0, i * 0.04); },
  rebuild() { for (let i = 0; i < 5; i++) tone(300 + i * 120, 0.06, 'square', 0.05, 0, i * 0.06); },
  pick() { tone(660, 0.08, 'square', 0.1); tone(990, 0.12, 'square', 0.1, 0, 0.08); },
  grab() { tone(260, 0.08, 'triangle', 0.15, 120); },
  throw() { noise(0.15, 0.12, 2500); },
  crate() { noise(0.25, 0.25, 900); },
  boom() { noise(0.6, 0.45, 600); tone(90, 0.5, 'sine', 0.3, -50); },
  shoot() { noise(0.2, 0.2, 1800); tone(200, 0.2, 'sawtooth', 0.1, -120); },
  splash() { noise(0.5, 0.3, 1800); },
  flat() { tone(900, 0.06, 'square', 0.15, -700); noise(0.15, 0.3, 700); },
  flutter() { for (let i = 0; i < 4; i++) tone(1200 - i * 150, 0.08, 'sine', 0.05, -200, i * 0.18); },
  pop() { tone(200, 0.12, 'sine', 0.2, 900); },
  slam() { noise(0.35, 0.4, 400); tone(70, 0.3, 'sine', 0.3, -30); },
  rumble() { noise(1.2, 0.25, 220); },
  check() { tone(523, 0.1, 'square', 0.08); tone(784, 0.15, 'square', 0.08, 0, 0.1); },
  buzzer() { tone(220, 0.8, 'sawtooth', 0.18); tone(223, 0.8, 'square', 0.1); },
  // かんせい：やわらかい はくしゅ ＋ 「ワーッ」と いう こえ
  cheer() {
    if (!ctx) return;
    const t0 = ctx.currentTime;
    for (let i = 0; i < 34; i++) clap(t0 + Math.random() * 1.6, 0.05 + Math.random() * 0.04);
    crowd(t0, 1.6);
  },
  grabRope() { tone(300, 0.1, 'triangle', 0.15, 200); },
  whoosh() { noise(0.3, 0.15, 2500); },
  slide() { tone(900, 0.08, 'sine', 0.06, -300); },
  step() { tone(500, 0.05, 'triangle', 0.08, 200); },
  clank() { tone(1400, 0.15, 'square', 0.1, -300); tone(1900, 0.2, 'triangle', 0.08, -500); },
  spike() { tone(900, 0.08, 'sawtooth', 0.1, 600); noise(0.08, 0.15, 4000); },
  crumble() { noise(0.5, 0.25, 500); },
  gate() { noise(1.2, 0.25, 300); tone(60, 1.0, 'sine', 0.2, 20); },
  idol() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, 0, i * 0.09)); },
  bat() { for (let i = 0; i < 4; i++) { noise(0.07, 0.12, 500, i * 0.09); tone(160, 0.06, 'sine', 0.06, -60, i * 0.09); } tone(3200, 0.12, 'sine', 0.025, 600, 0.1); },
  creak() { tone(110, 0.9, 'sawtooth', 0.05, 30); noise(0.9, 0.08, 300); },
  boing() { tone(140, 0.35, 'triangle', 0.2, 260); noise(0.15, 0.2, 500); },
  thud() { tone(90, 0.2, 'sine', 0.22, -40); noise(0.12, 0.18, 500); },
  rattle() { for (let i = 0; i < 5; i++) tone(200 + Math.random() * 80, 0.05, 'square', 0.04, 0, i * 0.08); },
  roll() { noise(0.6, 0.1, 250); },
  beamCharge() { tone(200, 1.1, 'sawtooth', 0.08, 900); },
  beam() { noise(0.9, 0.2, 2500); tone(150, 0.9, 'sawtooth', 0.12, 50); },
  stomp() { noise(0.5, 0.5, 300); tone(50, 0.5, 'sine', 0.35, -20); },
  bossHit() { tone(120, 0.3, 'square', 0.18, -60); noise(0.3, 0.3, 1200); },
  coin() { tone(988, 0.07, 'square', 0.07); tone(1319, 0.18, 'square', 0.07, 0, 0.07); },
  sad() { [392, 370, 349, 330].forEach((f, i) => tone(f, i === 3 ? 0.7 : 0.28, 'triangle', 0.14, i === 3 ? -40 : 0, i * 0.3)); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'square', 0.1, 0, i * 0.13)); },
};

// ============ BGM（かんたんな ループ曲を その場で 合成） ============
const SONGS = {
  challenge: { bpm: 140, root: 261.6, bassType: 'triangle', leadType: 'square',
    bass: [0, 12, 7, 12, 5, 17, 7, 19, 0, 12, 7, 12, 9, 21, 7, 19],
    lead: [12, null, 16, 19, 21, null, 19, 16, 17, null, 16, 14, 12, null, null, null, 12, null, 16, 19, 24, null, 21, 19, 17, 16, 14, 16, 12, null, null, null] },
  tanken: { bpm: 84, root: 110, bassType: 'sine', leadType: 'triangle', drip: true,
    bass: [0, null, 0, 7, 3, null, 3, 10, 0, null, 0, 7, -2, null, 5, 3],
    lead: [12, null, null, 15, 14, null, 10, null, 12, null, null, null, 7, null, null, null, 15, null, 17, 15, 14, null, 10, null, 12, null, null, null, null, null, null, null] },
  tatakai: { bpm: 118, root: 146.8, bassType: 'sawtooth', leadType: 'square',
    bass: [0, 0, 12, 0, 1, 1, 13, 1, 0, 0, 12, 0, -2, -2, 10, -2],
    lead: [12, 15, 19, 15, 13, 16, 19, 16, 12, 15, 19, 24, 22, 19, 17, 15, 12, null, 15, null, 13, null, 10, null, 12, null, null, null, 7, 10, 11, null] },
};
let bgmTimer = null, bgmStep = 0, bgmNext = 0, bgmSong = null, bgmGain = null;
function note(freq, at, dur, type, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, at + dur);
  o.connect(g).connect(bgmGain); o.start(at); o.stop(at + dur + 0.05);
}
export const bgm = {
  play(name) {
    if (!ctx || !SONGS[name]) return;
    this.stop();
    bgmSong = SONGS[name]; bgmStep = 0; bgmNext = ctx.currentTime + 0.1;
    bgmGain = ctx.createGain(); bgmGain.gain.value = 0.5; bgmGain.connect(ctx.destination);
    bgmTimer = setInterval(() => {
      if (!ctx || !bgmSong) return;
      const s = bgmSong, st = 60 / s.bpm / 2;
      while (bgmNext < ctx.currentTime + 0.25) {
        const b = s.bass[bgmStep % s.bass.length];
        if (b != null && bgmStep % 1 === 0) note(s.root / 2 * Math.pow(2, b / 12), bgmNext, st * 0.9, s.bassType, s.bassType === 'sawtooth' ? 0.035 : 0.09);
        const l = s.lead[bgmStep % s.lead.length];
        if (l != null) note(s.root * Math.pow(2, l / 12), bgmNext, st * 1.6, s.leadType, s.leadType === 'square' ? 0.028 : 0.06);
        if (s.drip && Math.random() < 0.06) { const o = ctx.createOscillator(), g = ctx.createGain(); const f = 1400 + Math.random() * 900; o.type = 'sine'; o.frequency.setValueAtTime(f, bgmNext); o.frequency.exponentialRampToValueAtTime(f * 0.45, bgmNext + 0.12); g.gain.setValueAtTime(0.05, bgmNext); g.gain.exponentialRampToValueAtTime(0.0005, bgmNext + 0.2); o.connect(g).connect(bgmGain); o.start(bgmNext); o.stop(bgmNext + 0.25); }
        bgmNext += st; bgmStep++;
      }
    }, 80);
  },
  setFast(on) { if (bgmSong) bgmSong.bpm = on ? bgmSong.baseBpm * 1.25 : bgmSong.baseBpm; },
  duck(v) { if (bgmGain && ctx) bgmGain.gain.setTargetAtTime(v, ctx.currentTime, 0.2); },
  stop() { if (bgmTimer) clearInterval(bgmTimer); bgmTimer = null; if (bgmGain) { try { bgmGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); } catch (e) {} } bgmSong = null; },
};
for (const k in SONGS) SONGS[k].baseBpm = SONGS[k].bpm;
