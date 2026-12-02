// Procedural sound: everything is synthesised with WebAudio, no audio files needed.
export class Sfx {
  constructor() { this.ctx = null; this.phase = 0; }
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    const c = this.ctx = new C();
    this.out = c.createDynamicsCompressor();
    this.out.threshold.value = -14; this.out.ratio.value = 5;
    this.master = c.createGain(); this.master.gain.value = 0.9;
    this.out.connect(this.master); this.master.connect(c.destination);
    // generated reverb impulse (stone hall)
    const len = c.sampleRate * 2.8, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.rev = c.createConvolver(); this.rev.buffer = ir;
    const rg = c.createGain(); rg.gain.value = 0.32; this.rev.connect(rg); rg.connect(this.out);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
  }
  _g(vol, t, a, d) { // gain envelope node connected to out + reverb
    const c = this.ctx, g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(this.out); g.connect(this.rev); return g;
  }
  _noise(t, dur) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.start(t, Math.random()); s.stop(t + dur + 0.05); return s; }
  _osc(type, f, t, dur) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(t + dur + 0.05); return o; }
  decode(map) { // turn the downloaded .ogg recordings into playable buffers
    if (!this.ctx || this.buf) return; this.buf = {};
    for (const n in map) this.ctx.decodeAudioData(map[n].slice(0)).then(b => { this.buf[n] = b; }).catch(() => { });
  }
  smp(name, vol = 1, rate = 1) { // play a recording (random pick when given a list), slight pitch variation so repeats do not sound identical
    if (!this.ctx || !this.buf) return; if (Array.isArray(name)) name = name[Math.floor(Math.random() * name.length)];
    const b = this.buf[name]; if (!b) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12); g.gain.value = vol; s.connect(g); g.connect(this.out); g.connect(this.rev); s.start();
  }
  victory() { // the fight's minor drone finally resolves: a major chord swelling in, bells answering over the top
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + 0.4, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(2200, t + 6); lp.connect(g); g.connect(this.out); g.connect(this.rev);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 3.5); g.gain.setValueAtTime(0.22, t + 10); g.gain.exponentialRampToValueAtTime(0.0001, t + 22);
    [73.42, 110, 146.83, 185, 220, 293.66, 369.99].forEach((f, i) => [-5, 6].forEach(d => { const o = c.createOscillator(); o.type = i < 3 ? 'sawtooth' : 'triangle'; o.frequency.value = f; o.detune.value = d; const og = c.createGain(); og.gain.value = 0.12 / (1 + i * 0.25); o.connect(og); og.connect(lp); o.start(t); o.stop(t + 23); }));
    [293.66, 369.99, 440, 587.33, 739.99, 880].forEach((f, i) => { const tt = t + 2.2 + i * 0.62, o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const bg = c.createGain(); bg.gain.setValueAtTime(0.0001, tt); bg.gain.exponentialRampToValueAtTime(0.11, tt + 0.02); bg.gain.exponentialRampToValueAtTime(0.0001, tt + 3.4); o.connect(bg); bg.connect(this.out); bg.connect(this.rev); o.start(tt); o.stop(tt + 3.6); });
  }
  glint() { // steel ring just before a swing lands
    if (!this.ctx) return; const t = this.ctx.currentTime;
    [3100, 4650, 6200].forEach((f, i) => { const o = this._osc('sine', f, t, 0.35); o.connect(this._g(0.05 / (i + 1), t, 0.004, 0.3)); });
  }
  whoosh(vol = 0.5, f0 = 300, f1 = 1600, dur = 0.28) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const n = this._noise(t, dur), f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.55); f.frequency.exponentialRampToValueAtTime(f0 * 0.8, t + dur);
    n.connect(f); f.connect(this._g(vol, t, dur * 0.4, dur * 0.6));
  }
  clang(vol = 0.6, pitch = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    [1, 2.76, 4.1, 5.43, 8.9].forEach((m, i) => { const o = this._osc(i % 2 ? 'square' : 'sine', 610 * pitch * m * (1 + Math.random() * 0.01), t, 0.9); o.connect(this._g(vol * 0.22 / (i + 1), t, 0.002, 0.35 + 0.5 / (i + 1))); });
    const n = this._noise(t, 0.08), f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3500; n.connect(f); f.connect(this._g(vol * 0.7, t, 0.001, 0.07));
  }
  hit(vol = 0.7, heavy = false) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const o = this._osc('sine', heavy ? 130 : 170, t, 0.25); o.frequency.exponentialRampToValueAtTime(42, t + 0.18); o.connect(this._g(vol, t, 0.003, 0.22));
    const n = this._noise(t, 0.15), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = heavy ? 900 : 1700; f.Q.value = 0.7; n.connect(f); f.connect(this._g(vol * 0.9, t, 0.002, 0.12));
    const o2 = this._osc('sawtooth', 2100, t, 0.1); o2.frequency.exponentialRampToValueAtTime(500, t + 0.08); o2.connect(this._g(vol * 0.12, t, 0.001, 0.07));
  }
  boom(vol = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const o = this._osc('sine', 85, t, 1.3); o.frequency.exponentialRampToValueAtTime(24, t + 0.9); o.connect(this._g(vol, t, 0.005, 1.2));
    const n = this._noise(t, 1.4), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.2); n.connect(f); f.connect(this._g(vol * 0.8, t, 0.004, 1.3));
  }
  fire(vol = 0.5, dur = 0.8) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const n = this._noise(t, dur), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.3); f.frequency.exponentialRampToValueAtTime(200, t + dur);
    n.connect(f); f.connect(this._g(vol, t, dur * 0.25, dur * 0.75));
  }
  roar(vol = 0.8, dur = 1.9, pitch = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2; bp.frequency.setValueAtTime(380, t); bp.frequency.linearRampToValueAtTime(720, t + dur * 0.3); bp.frequency.linearRampToValueAtTime(300, t + dur);
    const g = this._g(vol, t, dur * 0.18, dur * 0.82); bp.connect(g);
    const lfo = this._osc('sine', 27, t, dur), lg = c.createGain(); lg.gain.value = 16; lfo.connect(lg);
    [58, 61, 87, 116].forEach(fr => { const o = this._osc('sawtooth', fr * pitch, t, dur); o.frequency.linearRampToValueAtTime(fr * pitch * 1.25, t + dur * 0.3); o.frequency.linearRampToValueAtTime(fr * pitch * 0.7, t + dur); lg.connect(o.frequency); o.connect(bp); });
    const n = this._noise(t, dur), nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1100; nf.Q.value = 0.8; n.connect(nf); nf.connect(this._g(vol * 0.35, t, dur * 0.2, dur * 0.8));
  }
  splash(vol = 0.3) { // a foot or a hem coming down in shallow water: a short bright slap, then the wash
    if (!this.ctx) return; const t = this.ctx.currentTime, r = 0.85 + Math.random() * 0.3;
    const n = this._noise(t, 0.09), f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(2600 * r, t); f.frequency.exponentialRampToValueAtTime(900 * r, t + 0.08); f.Q.value = 0.8; n.connect(f); f.connect(this._g(vol * 0.9, t, 0.002, 0.08));
    const n2 = this._noise(t, 0.42), f2 = this.ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.setValueAtTime(1300 * r, t); f2.frequency.exponentialRampToValueAtTime(380, t + 0.4); f2.Q.value = 0.5; n2.connect(f2); f2.connect(this._g(vol * 0.5, t + 0.02, 0.03, 0.38));
  }
  step(vol = 0.3) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    const o = this._osc('sine', 70, t, 0.2); o.frequency.exponentialRampToValueAtTime(30, t + 0.15); o.connect(this._g(vol, t, 0.004, 0.18));
    const n = this._noise(t, 0.08), f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; n.connect(f); f.connect(this._g(vol * 0.6, t, 0.002, 0.07));
  }
  heal() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    [392, 587, 784, 1175].forEach((f, i) => { const o = this._osc('sine', f, t + i * 0.09, 1); o.connect(this._g(0.09, t + i * 0.09, 0.05, 0.8)); });
  }
  warn() { // unblockable attack cue
    if (!this.ctx) return; const t = this.ctx.currentTime;
    [880, 932].forEach(f => { const o = this._osc('square', f, t, 0.5); o.connect(this._g(0.07, t, 0.01, 0.45)); });
  }
  bell(vol = 0.5, f = 110) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    [1, 2.0, 2.4, 3.0, 4.2, 5.4].forEach((m, i) => { const o = this._osc('sine', f * m, t, 5); o.connect(this._g(vol / (1 + i * 0.9), t, 0.004, 4.5 / (1 + i * 0.5))); });
  }
  // ---- music: dark drone + war drums, intensity follows the boss phase ----
  startMusic() {
    if (!this.ctx || this.music) return; const c = this.ctx, t = c.currentTime;
    const mg = this.music = c.createGain(); mg.gain.setValueAtTime(0.0001, t); mg.gain.exponentialRampToValueAtTime(0.5, t + 5); mg.connect(this.out); mg.connect(this.rev);
    const lp = this.padLP = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 330; lp.Q.value = 1.5; lp.connect(mg);
    const lfo = c.createOscillator(); lfo.frequency.value = 0.09; const lg = c.createGain(); lg.gain.value = 110; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    this.padOsc = [];
    [36.71, 55, 73.42, 87.31, 110].forEach((f, i) => [-6, 7].forEach(det => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det + i; const g = c.createGain(); g.gain.value = 0.085; o.connect(g); g.connect(lp); o.start(); this.padOsc.push(o); }));
    this.beat = 0; this.nextBeat = t + 2; this.phase = 1;
    this.timer = setInterval(() => this._sched(), 60);
  }
  _sched() {
    const c = this.ctx; if (!this.music) return;
    const bpm = [0, 62, 84, 108][this.phase] || 62, step = 60 / bpm / 2;
    while (this.nextBeat < c.currentTime + 0.15) {
      const t = this.nextBeat, b = this.beat % 16;
      const drum = (v, f) => { const o = this._osc('sine', f, t, 0.6); o.frequency.exponentialRampToValueAtTime(f * 0.4, t + 0.3); const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55); o.connect(g); g.connect(this.music); };
      if (b % 8 === 0) drum(0.9, 78);
      if (this.phase >= 2 && (b === 6 || b === 11 || b === 14)) drum(0.5, 96);
      if (this.phase >= 3 && b % 2 === 1) drum(0.22, 130);
      if (this.phase >= 2) { // string ostinato
        const seq = this.phase === 3 ? [146.8, 146.8, 174.6, 146.8, 155.6, 146.8, 220, 207.7] : [146.8, 0, 146.8, 0, 174.6, 0, 155.6, 0];
        const f = seq[this.beat % 8];
        if (f) { const o = this._osc('sawtooth', f, t, step); const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = this.phase === 3 ? 1500 : 900; const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(this.phase === 3 ? 0.16 : 0.1, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + step * 0.95); o.connect(fl); fl.connect(g); g.connect(this.music); }
      }
      this.nextBeat += step; this.beat++;
    }
  }
  setPhase(p) {
    this.phase = p; if (!this.music) return; const t = this.ctx.currentTime;
    this.padLP.frequency.linearRampToValueAtTime([0, 330, 520, 760][p], t + 3);
    if (p === 3) this.padOsc.forEach((o, i) => { if (i >= 8) o.frequency.linearRampToValueAtTime(i < 10 ? 77.78 : 103.83, t + 2); });
    if (p === 1) this.padOsc.forEach((o, i) => { if (i >= 8) o.frequency.linearRampToValueAtTime(i < 10 ? 110 : 110, t + 1); });
  }
  musicVol(v, time = 3) { if (this.music) this.music.gain.linearRampToValueAtTime(Math.max(v, 0.0001), this.ctx.currentTime + time); }
}
