// Everything you hear is synthesised here: water, wind, birds, and a very quiet chord while you ride.

const Sound = {
  on: true, ctx: null,
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(), len = c.sampleRate * 5, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + .035 * w) / 1.02; d[i] = b * 2.4 + w * .16; } for (let i = 0; i < 4000; i++) d[i] = d[i] * i / 4000 + d[len - 4000 + i] * (1 - i / 4000); }
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination); this.buf = buf;
    const layer = (type, f, q, rate) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true; s.loopEnd = 5 - 4000 / c.sampleRate; s.playbackRate.value = rate; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.master); s.start(0, Math.random() * 4); return { g: g.gain, f: fl.frequency }; };
    this.bed = layer('lowpass', 420, .3, .8); this.roar = layer('lowpass', 900, .4, .7); this.rush = layer('bandpass', 2400, .5, 1); this.wind = layer('bandpass', 520, 1.3, .6); this.lap = layer('bandpass', 1300, .9, 1.2);
    this.pad = c.createGain(); this.pad.gain.value = 0; const lp = c.createBiquadFilter(); lp.frequency.value = 780; this.pad.connect(lp).connect(this.master);
    [110, 164.8, 220, 277.2, 415.3].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = i < 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (i - 2) * 4; g.gain.value = .05; l.frequency.value = .06 + i * .031; lg.gain.value = .03; l.connect(lg).connect(g.gain); o.connect(g).connect(this.pad); o.start(); l.start(); });
    this.gull = 5; this.mute(!this.on);
  },
  mute(m) { this.on = !m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : .8, this.ctx.currentTime, .4); },
  // s: { near 0-1 swell presence, crash 0-1, speed 0-1, wind 0-1, calm 0-1, turn 0-1, under }
  step(dt, s) {
    if (!this.ctx || !this.on) return; const n = this.ctx.currentTime, to = (p, v, t = .35) => p.setTargetAtTime(v, n, t), m = s.under ? .25 : 1;
    to(this.bed.g, .2 + s.near * .4); to(this.bed.f, s.under ? 160 : 380 + s.near * 380); to(this.roar.g, s.crash * .75 * (s.under ? .8 : 1)); to(this.roar.f, s.under ? 220 : 500 + s.crash * 1500);
    to(this.rush.g, (s.speed * .17 + s.turn * .34) * m, .12); to(this.rush.f, 1700 + s.turn * 2200 + s.speed * 700, .15); to(this.wind.g, (s.wind * .22 + s.speed * .1) * m); to(this.wind.f, 420 + s.wind * 340 + Math.sin(n * .7) * 90);
    to(this.lap.g, s.calm * (.035 + .03 * Math.sin(n * 1.7) * Math.sin(n * .61)) * m, .2); to(this.pad.gain, s.speed > .2 ? .42 : 0, 2.4);
    this.gull -= dt; if (this.gull < 0) { this.gull = 9 + Math.random() * 16; if (s.calm > .5) this.cry(); }
  },
  cry() {
    const c = this.ctx, k = 2 + (Math.random() * 3 | 0), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = Math.random() * 1.4 - .3; p.connect(this.master);
    for (let i = 0; i < k; i++) { const t = c.currentTime + i * .34, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(1050, t); o.frequency.linearRampToValueAtTime(1500, t + .07); o.frequency.exponentialRampToValueAtTime(820, t + .27); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.018, t + .05); g.gain.linearRampToValueAtTime(0, t + .28); o.connect(g).connect(p); o.start(t); o.stop(t + .3); }
  },
  splash(v = .1) {
    if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.buf; f.type = 'bandpass'; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1500, t + .12); f.Q.value = .8; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .06); g.gain.exponentialRampToValueAtTime(.001, t + .4); s.connect(f).connect(g).connect(this.master); s.start(t, Math.random() * 4, .45);
  }
};
