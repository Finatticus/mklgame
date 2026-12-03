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
  howl(vol = 0.5, pitch = 1) { // a wolf: the note climbs, holds with a waver in it, and falls away
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, dur = 2.2 + Math.random() * 0.9, f = (270 + Math.random() * 50) * pitch;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.6; const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.35); g.gain.setValueAtTime(vol, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); lp.connect(g); g.connect(this.out); g.connect(this.rev);
    const lfo = this._osc('sine', 5.5, t, dur), lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(7, t + dur * 0.5); lfo.connect(lg);
    [[1, 'triangle', 0.6], [2, 'sine', 0.22], [3, 'sine', 0.07]].forEach(([m, type, a]) => { const o = this._osc(type, f * m * 0.72, t, dur); o.frequency.exponentialRampToValueAtTime(f * m * 1.5, t + 0.45); o.frequency.setValueAtTime(f * m * 1.5, t + dur * 0.5); o.frequency.exponentialRampToValueAtTime(f * m * 1.12, t + dur); lg.connect(o.frequency); const og = c.createGain(); og.gain.value = a; o.connect(og); og.connect(lp); });
    const n = this._noise(t, dur), nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = f * 2.6; nf.Q.value = 3; const ng = c.createGain(); ng.gain.value = 0.05; n.connect(nf); nf.connect(ng); ng.connect(lp);
  }
  iceCrack(vol = 0.5) { // the sheet letting go: a groan under the feet and the sharp ticks of it splitting
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const o = this._osc('sine', 150, t, 0.7); o.frequency.exponentialRampToValueAtTime(48, t + 0.6); o.connect(this._g(vol * 0.8, t, 0.01, 0.65));
    for (let i = 0; i < 7; i++) { const tt = t + Math.random() * 0.6, n = this._noise(tt, 0.03), f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500 + Math.random() * 3000; n.connect(f); f.connect(this._g(vol * (0.4 + Math.random() * 0.5), tt, 0.001, 0.03)); }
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
  // ---- music.  Two scores, both written here as notes and played by small synth voices - nothing loud, nothing busy:
  // a bed of sustained harmony you can stand in, a slow figure over it, and a pulse underneath that grows with each form.
  //   the Ashen King: D minor, low and close - bowed-string chords, a cello line, war drums far off; by the last form
  //   the harmony leans on the flat second and a driven string figure runs under everything.
  //   the Eclipse Saint: A minor moving through F, C and G - glass and harp, bells high up, a heartbeat; colder than
  //   it is dark, until the last form turns it toward D minor and E and the strings begin to shake.
  startMusic(theme) {
    if (!this.ctx || this.music) return; const c = this.ctx, t = c.currentTime;
    this.theme = theme === 'moon' ? 'moon' : theme === 'hunt' ? 'hunt' : 'ash';
    const mg = this.music = c.createGain(); mg.gain.setValueAtTime(0.0001, t); mg.gain.exponentialRampToValueAtTime(0.3, t + 5); mg.connect(this.out); mg.connect(this.rev);
    const lp = this.padLP = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = this.theme === 'moon' ? 1500 : this.theme === 'hunt' ? 900 : 1400; lp.Q.value = 0.7; lp.connect(mg);
    this.step = 0; this.nextBeat = t + 1.5; this.phase = this.phase || 1;
    if (typeof setInterval === 'function' && !this.offline) this.timer = setInterval(() => this._sched(), 60);
  }
  _hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  // one voice: oscillator(s) through an attack/release envelope into the music bus
  _voice(m, t, dur, vol, o = {}) {
    const c = this.ctx, g = c.createGain(), a = o.a == null ? 0.02 : o.a, r = o.r == null ? 0.3 : o.r, f = this._hz(m); vol *= [1, 0.9, 1.05, 1.2][this.phase || 1]; // each form a little fuller than the last
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + Math.max(a, dur - r)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + (o.tail || 0));
    let dest = o.dry ? this.music : this.padLP; if (o.lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; fl.connect(dest); dest = fl; }
    if (o.trem) { const tg = c.createGain(); tg.gain.value = 0.6; const l = c.createOscillator(); l.frequency.value = o.trem; const lg = c.createGain(); lg.gain.value = 0.4; l.connect(lg); lg.connect(tg.gain); l.start(t); l.stop(t + dur + 1); tg.connect(dest); dest = tg; }
    g.connect(dest);
    for (const [type, mul, det, lv] of o.osc || [['sine', 1, 0, 1]]) { const os = c.createOscillator(); os.type = type; os.frequency.setValueAtTime(f * mul, t); os.detune.value = det; let d2 = g; if (lv !== 1) { d2 = c.createGain(); d2.gain.value = lv; d2.connect(g); } os.connect(d2); os.start(t); os.stop(t + dur + (o.tail || 0) + 0.1); }
  }
  _drum(t, vol, f = 78) { vol *= [1, 0.9, 1.05, 1.2][this.phase || 1]; const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.42, t + 0.3); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 0.7);
    const o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'triangle'; o2.frequency.setValueAtTime(f * 2.4, t); o2.frequency.exponentialRampToValueAtTime(f * 1.1, t + 0.12); g2.gain.setValueAtTime(vol * 0.35, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o2.connect(g2); g2.connect(this.music); o2.start(t); o2.stop(t + 0.25); } // the second, higher thump is what a phone speaker can actually reproduce
  _tick(t, vol) { const c = this.ctx; if (!this.noiseBuf) return; const s = c.createBufferSource(); s.buffer = this.noiseBuf; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 3; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); s.connect(bp); bp.connect(g); g.connect(this.music); s.start(t, Math.random()); s.stop(t + 0.12); }
  _sched(until) {
    const c = this.ctx; if (!this.music) return; const ph = this.phase || 1, moon = this.theme === 'moon', hunt = this.theme === 'hunt', lim = until == null ? c.currentTime + 0.25 : until;
    const bpm = (hunt ? [0, 58, 84, 104] : moon ? [0, 56, 72, 88] : [0, 54, 72, 92])[ph], st = 60 / bpm / 4, STR = [['sawtooth', 1, -7, 1], ['sawtooth', 1, 6, 1]], GLASS = [['triangle', 1, -4, 1], ['triangle', 1, 5, 1], ['sine', 2, 0, 0.3]], PLUCK = [['sine', 1, 0, 1], ['sine', 2, 0, 0.35], ['triangle', 3, 0, 0.08]];
    const ASH = ph === 3 ? [[38, [50, 53, 57, 62]], [39, [51, 55, 58, 63]], [38, [50, 53, 57, 65]], [33, [49, 52, 57, 64]]] : [[38, [50, 53, 57, 62]], [34, [50, 53, 58, 62]], [31, [50, 55, 58, 62]], [33, [49, 52, 57, 61]]];
    const MOON = ph === 3 ? [[45, [57, 60, 64]], [41, [57, 60, 65]], [38, [57, 62, 65]], [40, [56, 59, 64]]] : [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [55, 60, 64]], [43, [55, 59, 62]]];
    const HUNT = ph === 3 ? [[40, [52, 59, 64]], [41, [53, 60, 65]], [40, [52, 59, 67]], [35, [54, 59, 63]]] : [[40, [52, 59, 64]], [38, [50, 57, 62]], [36, [48, 55, 64]], [35, [47, 54, 59]]], HORN = [['sawtooth', 1, -5, 1], ['sawtooth', 1, 4, 0.8], ['square', 0.5, 0, 0.25]];
    const prog = hunt ? HUNT : moon ? MOON : ASH, per = ph === 1 ? 32 : 16; // steps per chord: two bars each in the first form, one after
    while (this.nextBeat < lim) {
      const t = this.nextBeat, s = this.step, b = s % 16, ci = Math.floor(s / per) % 4, ch = prog[ci], cs = s % per, bar4 = Math.floor(s / 16) % 4, L = per * st;
      if (hunt) { // the Hunter King: E minor, bare fifths on horns over a drone, skin drums - slow as a heartbeat at first, then a running pack, then the storm
        if (cs === 0) { for (const m of [ch[1][0], ch[1][1]]) this._voice(m, t, L + 0.6, 0.04, { a: Math.min(1.8, L * 0.45), r: 1.0, tail: 1.2, osc: HORN });
          this._voice(ch[0], t, L + 0.3, 0.1, { a: 0.8, r: 0.8, tail: 0.8, osc: [['sine', 1, 0, 1], ['sawtooth', 1, 0, 0.18], ['sine', 1.5, 0, 0.3]] });
          if (ph === 3) for (const m of [ch[1][0] + 12, ch[1][2] + 12]) this._voice(m, t, L, 0.024, { a: 0.4, r: 0.4, tail: 0.3, osc: STR, lp: 2000, trem: 10 }); }
        if (ph === 1) { if (b === 0) this._drum(t, 0.5, 60); if (b === 10 && bar4 % 2) this._drum(t, 0.24, 82); }
        else if (ph === 2) { if (b === 0 || b === 3 || b === 6 || b === 8 || b === 11 || b === 14) this._drum(t, b === 0 || b === 8 ? 0.46 : 0.24, b === 0 || b === 8 ? 60 : 88); if (b % 4 === 2) this._tick(t, 0.045); }
        else { if (b % 2 === 0) this._drum(t, b % 8 === 0 ? 0.5 : b % 4 === 0 ? 0.32 : 0.2, b % 8 === 0 ? 58 : b % 4 === 0 ? 76 : 96); if (b === 3 || b === 7 || b === 11 || b === 13 || b === 15) this._drum(t, 0.16, 110); if (b % 2) this._tick(t, 0.05); }
        if (bar4 === 3 && b % 4 === 0) this._voice((ph === 3 ? [64, 65, 64, 59] : [59, 64, 62, 59])[b / 4], t, st * 4.4, 0.07, { a: 0.18, r: 0.4, tail: 0.5, osc: HORN, lp: 900 }); // the horn call, answered by nothing
        if (ph >= 2) { const k = [0, 7, 12, 7, 0, 7, 10, 7][(ph === 3 ? s : s >> 1) % 8]; if (ph === 3 || b % 2 === 0) this._voice(ch[0] + 12 + k, t, st * (ph === 3 ? 0.9 : 1.6), 0.04, { a: 0.01, r: 0.08, osc: [['sawtooth', 1, 0, 1]], lp: ph === 3 ? 1300 : 800 }); }
        this.nextBeat += st; this.step++; continue;
      }
      if (cs === 0) { // the bed: each chord swells in under the last one's tail
        for (const m of ch[1]) this._voice(m, t, L + 0.6, moon ? 0.05 : 0.048, { a: Math.min(1.6, L * 0.4), r: 1.0, tail: 1.2, osc: moon ? GLASS : STR });
        this._voice(ch[0], t, L + 0.3, moon ? 0.07 : 0.085, { a: 0.6, r: 0.8, tail: 0.8, osc: [['sine', 1, 0, 1], ['triangle', 2, 0, 0.35]] });
        if (ph === 3) for (const m of [ch[1][0] + 12, ch[1][2] + 12]) this._voice(m, t, L, moon ? 0.022 : 0.026, { a: 0.4, r: 0.4, tail: 0.3, osc: STR, lp: 1800, trem: moon ? 7.5 : 9 }); // the last form: strings shaking above it
      }
      if (moon) {
        const tones = [ch[1][0] + 12, ch[1][1] + 12, ch[1][2] + 12, ch[1][1] + 12, ch[1][2] + 12, ch[1][0] + 24, ch[1][2] + 12, ch[1][1] + 12], every = ph === 1 ? 4 : ph === 2 ? 2 : 1;
        if (b % every === 0) this._voice(tones[(s / every | 0) % 8], t, 0.9, ph === 3 ? 0.034 : 0.05, { a: 0.006, r: 0.8, tail: 0.5, osc: PLUCK, dry: true }); // harp over the chord
        if (bar4 === 3 && b % 4 === 0 && (ph < 3 || b < 8)) this._voice([76, 74, 72, 69][b / 4], t, 2.4, 0.04, { a: 0.004, r: 2.2, tail: 1.5, osc: [['sine', 1, 0, 1], ['sine', 2.76, 0, 0.25], ['sine', 5.4, 0, 0.1]], dry: true }); // a bell phrase, coming down
        if (ph >= 2 && (b === 0 || b === 3)) this._drum(t, b === 0 ? 0.3 : 0.18, 58); // a heartbeat
        if (ph === 3 && (b === 8 || b === 14)) this._drum(t, 0.26, 72);
      } else {
        if (b === 0 && (ph > 1 || bar4 % 2 === 0)) this._drum(t, 0.5, 74);
        if (ph === 2 && (b === 6 || b === 10)) this._drum(t, 0.3, 92);
        if (ph === 3) { if (b === 3 || b === 6 || b === 10 || b === 12 || b === 14) this._drum(t, b === 12 ? 0.42 : 0.26, b % 4 === 2 ? 96 : 84); if (b === 4 || b === 12) this._tick(t, 0.07); }
        if (bar4 === 3 && b % 4 === 0) this._voice((ph === 3 ? [57, 58, 57, 53] : [50, 53, 52, 50])[b / 4], t, st * 4.2, 0.075, { a: 0.12, r: 0.3, tail: 0.3, osc: [['sawtooth', 1, 0, 1], ['sawtooth', 1, 9, 0.6]], lp: 1100 }); // the cello line
        if (ph >= 2) { const pat = ph === 3 ? [0, 12, 7, 12, 3, 12, 7, 12] : [0, -1, 12, -1, 7, -1, 12, -1], k = pat[(ph === 3 ? s : s >> 1) % 8]; if ((ph === 3 || b % 2 === 0) && k >= 0) this._voice(ch[0] + 12 + k, t, st * (ph === 3 ? 0.9 : 1.7), ph === 3 ? 0.05 : 0.045, { a: 0.01, r: 0.08, osc: [['sawtooth', 1, 0, 1]], lp: ph === 3 ? 1500 : 1000 }); } // strings driving underneath
        if (ph === 1 && bar4 === 1 && b === 8) this._voice(38, t, 4, 0.05, { a: 0.004, r: 3.8, tail: 2, osc: [['sine', 1, 0, 1], ['sine', 2, 0, 0.5], ['sine', 2.4, 0, 0.3], ['sine', 4.2, 0, 0.12]], dry: true }); // a bell, a long way down the hall
      }
      this.nextBeat += st; this.step++;
    }
  }
  setPhase(p) {
    this.phase = p; if (!this.music) return; const t = this.ctx.currentTime, moon = this.theme === 'moon';
    this.padLP.frequency.linearRampToValueAtTime((this.theme === 'hunt' ? [0, 900, 1500, 2400] : moon ? [0, 1500, 2300, 3200] : [0, 1400, 2000, 2900])[p], t + 3);
    this.step = Math.ceil(this.step / 16) * 16; // the new form's music starts on a bar
  }
  musicVol(v, time = 3) { if (this.music) this.music.gain.linearRampToValueAtTime(Math.max(v * 1.1, 0.0001), this.ctx.currentTime + time); } // the game asks for the old levels; the new score sits lower
}
