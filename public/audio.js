// 所有声音都由 Web Audio 实时合成，不需要任何音频文件
const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440, B4: 493.88, C5: 523.25 };

// 铃儿响叮当  [音符, 拍数]
const MELODY = [
  ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2],
  ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', .5], ['E4', 4],
  ['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', .5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', .5], ['E4', .5],
  ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2],
  ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2],
  ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', .5], ['E4', 4],
  ['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', .5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', .5], ['E4', .5],
  ['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1], ['C4', 4]
];
const BASS = ['C', 'C', 'C', 'C', 'F', 'C', 'D', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C'];
const BASS_F = { C: 65.41, D: 73.42, F: 87.31, G: 98.0 };
const BEAT = 0.32; // 铃儿响叮当纯音乐: 音乐盒主旋律+和声+和弦琶音+雪橇铃
const SONG = (() => {
  const ev = []; let b = 0;
  for (const [n, beats] of MELODY) { ev.push({ b, k: 'm', f: N[n] * 2, d: beats }); b += beats; }
  for (let i = 0; i < 64; i += 2) ev.push({ b: i, k: 'b', f: BASS_F[BASS[Math.floor(i / 4)]] * 2 * (i % 4 === 0 ? 1 : 1.5) });
  // 和弦琶音 (每小节根音上方三度/五度轮奏)
  const CH = { C: [261.63, 329.63, 392], D: [293.66, 369.99, 440], F: [349.23, 440, 523.25], G: [392, 493.88, 587.33] };
  for (let i = 0; i < 64; i++) ev.push({ b: i + 0.5, k: 'a', f: CH[BASS[Math.floor(i / 4)]][i % 3] * 2 });
  // 主旋律下方三度和声
  let hb = 0; for (const [n, beats] of MELODY) { ev.push({ b: hb, k: 'h', f: N[n] * 1.26, d: beats }); hb += beats; }
  // 雪橇铃: 每拍叮当 + 弱拍碎铃
  for (let i = 0; i < 64; i++) { ev.push({ b: i, k: 'j' }); ev.push({ b: i + 0.5, k: 'j2' }); }
  ev.sort((x, y) => x.b - y.b);
  return ev;
})();
const SONG_LEN = 68;

export class Sound {
  constructor() { this.ctx = null; this.musicOn = false; this.fireOn = false; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const ctx = this.ctx = new C();
    this.master = ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(ctx.destination);
    // 简易混响
    this.reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    this.reverb.buffer = ir;
    const rv = ctx.createGain(); rv.gain.value = 0.35; this.reverb.connect(rv); rv.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = 0.0; this.music.connect(this.master); this.music.connect(this.reverb);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 0.7; this.sfx.connect(this.master); this.sfx.connect(this.reverb);
    this.fire = ctx.createGain(); this.fire.gain.value = 0; this.fire.connect(this.master);
    const nl = ctx.sampleRate * 2; this.noise = ctx.createBuffer(1, nl, ctx.sampleRate);
    const nd = this.noise.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
  }

  // 钟声音色
  bell(f, t, dur = 1.2, vol = 0.3, dest = this.sfx) {
    const ctx = this.ctx; if (!ctx) return;
    [[1, 1], [2, 0.5], [3.01, 0.25], [4.2, 0.12], [5.4, 0.06]].forEach(([m, g]) => {
      const o = ctx.createOscillator(), a = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * m;
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol * g, t + 0.005);
      a.gain.exponentialRampToValueAtTime(0.0001, t + dur / (m * 0.6 + 0.4));
      o.connect(a); a.connect(dest); o.start(t); o.stop(t + dur + 0.1);
    });
  }
  tone(f, t, dur, vol, type = 'sine', dest = this.sfx, f2) {
    const ctx = this.ctx; if (!ctx) return;
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + 0.01); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a); a.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  noiseBurst(t, dur, vol, filterType = 'highpass', freq = 1500, dest = this.sfx) {
    const ctx = this.ctx; if (!ctx) return;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq;
    const a = ctx.createGain(); a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(a); a.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  // ---------- 背景音乐 ----------
  setMusic(on) {
    this.init(); if (!this.ctx) return;
    this.musicOn = on;
    const t = this.ctx.currentTime;
    this.music.gain.cancelScheduledValues(t); this.music.gain.setTargetAtTime(on ? 0.22 : 0, t, 0.4);
    if (on && !this.musicTimer) {
      this.songStart = this.ctx.currentTime + 0.1; this.evIdx = 0;
      this.musicTimer = setInterval(() => this._schedule(), 100);
    }
    if (!on && this.musicTimer) { setTimeout(() => { if (!this.musicOn) { clearInterval(this.musicTimer); this.musicTimer = null; } }, 1500); }
  }
  _schedule() {
    const horizon = this.ctx.currentTime + 0.4;
    if (this.songStart < this.ctx.currentTime - 1) { this.songStart = this.ctx.currentTime + 0.1; this.evIdx = 0; } // 标签页休眠后重新对齐
    while (true) {
      if (this.evIdx >= SONG.length) { this.evIdx = 0; this.songStart += SONG_LEN * BEAT; }
      const e = SONG[this.evIdx], t = this.songStart + e.b * BEAT;
      if (t > horizon) break;
      if (e.k === 'm') { this.bell(e.f, t, Math.min(1.6, e.d * BEAT * 2.4), 0.34, this.music); this.tone(e.f / 2, t, e.d * BEAT * 0.9, 0.07, 'triangle', this.music); }
      else if (e.k === 'h') this.bell(e.f, t, Math.min(1.2, e.d * BEAT * 2), 0.10, this.music);
      else if (e.k === 'a') this.bell(e.f, t, 0.7, 0.055, this.music);
      else if (e.k === 'b') this.tone(e.f, t, BEAT * 1.8, 0.16, 'triangle', this.music);
      else if (e.k === 'j') { this.noiseBurst(t, 0.07, 0.055, 'highpass', 7500, this.music); this.bell(6200, t, 0.18, 0.018, this.music); }
      else this.noiseBurst(t, 0.04, 0.028, 'highpass', 8500, this.music);
      this.evIdx++;
    }
  }

  // ---------- 壁炉噼啪声 ----------
  setFire(on) {
    this.init(); if (!this.ctx) return;
    this.fireOn = on;
    const t = this.ctx.currentTime;
    this.fire.gain.cancelScheduledValues(t); this.fire.gain.setTargetAtTime(on ? 1 : 0, t, 0.5);
    if (on && !this.rumble) {
      const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
      const g = this.ctx.createGain(); g.gain.value = 0.12;
      s.connect(f); f.connect(g); g.connect(this.fire); s.start(); this.rumble = s;
      const crackle = () => {
        if (!this.fireOn) { this.crackleT = null; return; }
        const n = this.ctx.currentTime;
        this.noiseBurst(n, 0.01 + Math.random() * 0.03, 0.08 + Math.random() * 0.25, 'highpass', 1500 + Math.random() * 3000, this.fire);
        if (Math.random() < 0.15) this.noiseBurst(n + 0.03, 0.02, 0.15, 'bandpass', 900, this.fire);
        this.crackleT = setTimeout(crackle, 40 + Math.random() * (Math.random() < 0.2 ? 600 : 180));
      };
      crackle();
    }
    if (on && this.rumble && !this.crackleT) { this.rumble.stop(); this.rumble = null; this.setFire(true); }
  }

  // ---------- 音效 ----------
  now() { return this.ctx ? this.ctx.currentTime : 0; }
  chime() { if (!this.ctx) return; const t = this.now(); [N.C5, N.C5 * 1.26, N.C5 * 1.5, N.C5 * 2].forEach((f, i) => this.bell(f, t + i * 0.09, 1.4, 0.22)); }
  pop() { if (!this.ctx) return; this.tone(500, this.now(), 0.15, 0.25, 'sine', this.sfx, 1200); }
  jingle() { if (!this.ctx) return; const t = this.now(); for (let i = 0; i < 10; i++) { this.noiseBurst(t + i * 0.06 + Math.random() * 0.03, 0.08, 0.12, 'bandpass', 6000 + Math.random() * 3000); this.bell(1800 + Math.random() * 900, t + i * 0.06, 0.3, 0.04); } }
  boom() { if (!this.ctx) return; const t = this.now(); this.tone(140, t, 0.9, 0.5, 'sine', this.sfx, 35); this.noiseBurst(t, 0.6, 0.3, 'lowpass', 900);
    for (let i = 0; i < 18; i++) this.noiseBurst(t + 0.25 + Math.random() * 1.2, 0.02, 0.1 + Math.random() * 0.1, 'highpass', 3000); }
  whoosh() { if (!this.ctx) return; const t = this.now(); this.noiseBurst(t, 0.35, 0.15, 'bandpass', 1200); }
  splat() { if (!this.ctx) return; const t = this.now(); this.noiseBurst(t, 0.25, 0.5, 'lowpass', 1200); this.tone(180, t, 0.15, 0.3, 'sine', this.sfx, 60); }
  santa(dur = 8) {
    if (!this.ctx) return; const ctx = this.ctx, t = this.now();
    // 低沉嗡鸣
    [41, 41.7, 61.5].forEach((f) => {
      const o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), a = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 160;
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.16, t + 2); a.gain.setValueAtTime(0.16, t + dur - 1.5); a.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(fl); fl.connect(a); a.connect(this.master); o.start(t); o.stop(t + dur + 0.1);
    });
    // 尖细的音
    const o = ctx.createOscillator(), a = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.frequency.value = 2200; lfo.frequency.value = 5; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.012, t + 3); a.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(a); a.connect(this.master); o.start(t); lfo.start(t); o.stop(t + dur); lfo.stop(t + dur);
    // 心跳
    for (let k = 1.2; k < dur - 0.5; k += 0.85) { this.tone(70, t + k, 0.18, 0.5, 'sine', this.master, 38); this.tone(65, t + k + 0.22, 0.2, 0.35, 'sine', this.master, 35); }
  }
  santaGone() { if (!this.ctx) return; const t = this.now(); this.noiseBurst(t, 0.5, 0.25, 'bandpass', 400); this.tone(300, t, 0.6, 0.15, 'sawtooth', this.sfx, 40); }
}
