// The sea floor, and the swell that feels its way in over it.
// Every wave is a line of columns along x. Each column has its own crest position, height and breaking age,
// and moves, slows, stands up, breaks and reforms according to the depth beneath it. Nothing is scripted.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const Seabed = {
  tide: 0,
  // metres of water between (x, z) and the nearest shore; negative on land
  off(x, z) { const g = .042 * Math.max(0, z - 34); return (BREAK.shoreX(z) - x) / Math.sqrt(1 + g * g); },
  shoreZ(x) { return 34 + Math.sqrt(Math.max(0, 46 - x) / .021); },
  edge(x) { return x > -112 ? 3 + .57 * (30 - x) : 84 + (-112 - x) * .2; },   // outer edge of the shelf
  depth(x, z) {
    const o = this.off(x, z); if (o <= 0) return Math.max(.02, o * .06 + .02);
    const t = this.edge(x) - z, soft = t > 30 ? t : 3 * Math.log(1 + Math.exp(t / 3));
    let d = Math.min(2.5, .02 + o * .064) + .12 * Math.min(soft, 200);
    d += .1 * Math.sin(x * .17) + .05 * Math.sin(x * .41 + 1);                   // the shelf is not even, so nor are the sections
    const c = (x + 128) / 13; d += 2.7 * Math.exp(-c * c) * smooth(8, 26, o);    // the channel
    if (x < -146) d += .42 * Math.sin((x + 150) * .075) * smooth(6, 30, o);      // sandbanks beyond it
    return Math.max(.03, d + this.tide * smooth(0, 20, o));
  },
  // where a wave of height h would first break at this x: a sensible place to sit is just beyond
  breakZ(x, h = 2.4) { const want = h / .78; for (let z = -60; z < 150; z += 1) if (this.depth(x, z) < want) return z; return 150; },
  // how much broken water has been through here lately
  busy(x, z) { let b = 0; for (let j = 0; j < Ocean.waves.length; j++) { const w = Ocean.waves[j]; if (w.lo > z + 60 || w.hi < z - 20) continue; const c = Ocean.col(j, x, {}); if (c.tb > .8) b += c.H * smooth(55, 5, Math.abs(z - c.z)); } return b; },
  // slow water: down the point, out through the channel, in over the banks
  current(x, z, out) {
    const o = this.off(x, z), e = this.edge(x) - z, c = Math.exp(-Math.pow((x + 128) / 15, 2)), in_ = smooth(12, -8, e) * smooth(3, 14, o);
    out.x = -.26 * smooth(40, 5, Math.abs(e)) * smooth(-118, -60, x) * smooth(3, 12, o) + in_ * (1 - c) * .22 * Math.sign(-128 - x);
    out.z = -1.0 * c * smooth(5, 18, o) * smooth(45, 5, e) + in_ * (1 - c) * .12; return out;
  }
};

const MAXW = 9, COLS = 104, X0 = -246, DX = 3;

const Ocean = {
  waves: [], time: 0, data: new Float32Array(COLS * MAXW * 4), chop: .3, next: 0,
  add(size, o = {}, z = -270) {
    if (this.waves.length >= MAXW) return null;
    const R = Math.random, a = R() * 6, b = R() * 6, c = R() * 6, lean = o.lean ?? -.05 + R() * .1, w = { size, id: this.id = (this.id || 0) + 1, z: new Float32Array(COLS), H: new Float32Array(COLS), h0: new Float32Array(COLS), tb: new Float32Array(COLS), st: new Float32Array(COLS), nz: new Float32Array(COLS), fast: o.fast ?? (R() < .18 ? 11 + R() * 5 : 4.1 + R() * 2.7), pitch: clamp(.35 + R() * .8, 0, 1), seed: R() * 40, age: 0, lo: z, hi: z, a, b, live: 1 };
    for (let i = 0; i < COLS; i++) {
      const x = X0 + i * DX; w.z[i] = z + lean * (x + 60) + 2.4 * Math.sin(x * .031 + a) + 1.1 * Math.sin(x * .083 + b);
      w.h0[i] = size * (1 + .11 * Math.sin(x * .043 + b) + .075 * Math.sin(x * .107 + c) + .04 * Math.sin(x * .23 + a)); w.nz[i] = .92 + .2 * R();
    }
    this.waves.push(w); return w;
  },
  // One swell, one beat. Everything arrives on its period: a few small waves, then a set of two or three from the same direction, then quiet.
  // Now and then, when the swell is up, one much bigger wave rides at the back of a set or stands alone in a lull.
  train: { period: 12.6, dir: 0, lull: 2, left: [], since: 0, sets: 0 },
  swellTrain(dt, sky) {
    const T = this.train, R = Math.random; T.since += dt; this.next -= dt; if (this.next > 0) return;
    T.period = clamp(T.period + (R() - .5) * .35, 11.8, 13.6); this.next = T.period + (R() - .5) * 1.1; const up = .5 + .5 * Math.sin(this.time / 95), lean = T.dir + (R() - .5) * .022;
    if (T.left.length) { const w = T.left.shift(); this.add(w.size * sky.size, { lean, fast: w.fast }); if (!T.left.length) T.lull = 3 + (R() * 2.4 | 0); return; }
    const rogue = T.since > 150 && T.sets > 2 && up > .45 && R() < .14;
    if (T.lull-- > 0) { if (rogue) { T.since = 0; this.add((3.1 + R() * .4) * sky.size, { lean: T.dir, fast: 5.5 + R() * 2 }); } else if (R() > .15) this.add((.75 + .3 * up + R() * .35) * sky.size, { lean }); return; }
    T.sets++; T.dir = clamp(T.dir * .6 + (R() - .5) * .07, -.05, .05); const n = R() < .45 ? 2 : 3, best = n === 2 ? 1 : 1 + (R() * 2 | 0), base = 1.8 + .22 * up;                     // the first is usually the smallest
    for (let i = 0; i < n; i++) T.left.push({ size: base + (i ? .28 : 0) + (i === best ? .3 : 0) + R() * .16, fast: i !== best && R() < .3 ? 10 + R() * 5 : 4.2 + R() * 2.4 });
    if (T.since > 150 && T.sets > 3 && up > .55 && R() < .24) { T.since = 0; T.left[n - 1].size = 3.05 + R() * .4; }
    const w = T.left.shift(); this.add(w.size * sky.size, { lean: T.dir, fast: w.fast });
  },
  step(dt, sky) {
    this.time += dt; this.chop = sky.chop; Seabed.tide = .28 * Math.sin(this.time / 140); this.swellTrain(dt, sky);
    for (const w of this.waves) {
      // how far each part of the line is from water that is already breaking: the pocket stands up, the shoulder leans back
      if (!w.far) w.far = new Float32Array(COLS).fill(12); { const none = !w.brk || w.brk.indexOf(1) < 0; let f = 40; for (let i = 0; i < COLS; i++) { f = w.brk?.[i] && w.tb[i] < 9 ? 0 : Math.min(40, f + DX); w.tmpF = w.tmpF || new Float32Array(COLS); w.tmpF[i] = f; } f = 40; for (let i = COLS - 1; i >= 0; i--) { f = w.brk?.[i] && w.tb[i] < 9 ? 0 : Math.min(40, f + DX); w.far[i] += ((none ? 12 : Math.min(f, w.tmpF[i])) - w.far[i]) * Math.min(1, dt * 1.5); } }
      w.age += dt; let top = 0; w.lo = 1e9; w.hi = -1e9;
      for (let i = 0; i < COLS; i++) {
        const x = X0 + i * DX, z = w.z[i], o = Seabed.off(x, z);
        if (o < 2.2 && z < 42 && i) { w.z[i] = w.z[i - 1]; w.H[i] = w.H[i - 1] * .8; w.tb[i] = Math.max(.6, w.tb[i - 1]); w.st[i] = w.st[i - 1] * .8; w.lo = Math.min(w.lo, w.z[i]); w.hi = Math.max(w.hi, w.z[i]); continue; }
        const d = Seabed.depth(x, z);
        if (o > -7) w.z[i] += dt * 2 * Math.sqrt(clamp(d, .05, 26));
        const shoal = mix(1, .4, smooth(3.6, 17, d)); let H = w.tb[i] > 0 && w.brk?.[i] ? w.H[i] : w.h0[i] * shoal;
        w.brk = w.brk || new Uint8Array(COLS);
        const r = H / (.78 * d);
        if (!w.brk[i]) {
          const l = i ? w.tb[i - 1] : 0, q = i < COLS - 1 ? w.tb[i + 1] : 0, near = Math.max(w.brk[i - 1] ? l : 0, w.brk[i + 1] ? q : 0);
          if ((r > .97 && near > DX / w.fast) || r > 1.5 * w.nz[i]) { w.brk[i] = 1; w.tb[i] = Math.max(w.tb[i], .02); }
          else w.tb[i] = Math.max(0, w.tb[i] - dt * (1 + w.tb[i] * 1.2));
        } else {
          w.tb[i] = Math.min(14, w.tb[i] + dt); H += (Math.max(.02, .43 * d) - H) * dt * (w.tb[i] < 1 ? .12 : .34);
          if (H < .5 * d && w.tb[i] > 2) { w.brk[i] = 0; w.h0[i] = H / shoal; }             // reform in deeper water
        }
        if (o < 1) H *= Math.exp(-dt * .9);
        w.H[i] = H; const st = smooth(.4, 1, r) * mix(1, .74, w.brk[i] ? 0 : smooth(7, 36, w.far[i])) * (w.tb[i] > 2 && w.brk[i] ? .45 : 1); w.st[i] += (st - w.st[i]) * Math.min(1, dt * 5);
        if (H > top) top = H; if (w.z[i] < w.lo) w.lo = w.z[i]; if (w.z[i] > w.hi) w.hi = w.z[i];
      }
      const k = Math.min(.24, dt * 4); let p = w.z[0]; for (let i = 1; i < COLS - 1; i++) { const c = w.z[i]; w.z[i] += k * (p + w.z[i + 1] - 2 * c) * .5; p = c; }
      if (top < .07 || w.age > 170) w.live -= dt * .5;
    }
    this.waves = this.waves.filter(w => w.live > 0); this.pack();
  },
  pack() { // what the graphics card sees is exactly what the surfers feel
    const D = this.data; this.waves.forEach((w, j) => { const f = smooth(0, 6, w.age) * clamp(w.live, 0, 1); for (let i = 0; i < COLS; i++) { const k = (j * COLS + i) * 4, x = X0 + i * DX; D[k] = w.z[i] + .4 * Math.sin(x * .3 + w.seed + this.time * .3) + .2 * Math.sin(x * .71 - w.seed - this.time * .45); D[k + 1] = w.H[i] * f; D[k + 2] = w.tb[i]; D[k + 3] = w.st[i]; } });
  },
  // smooth sample of one wave at x
  col(j, x, c) {
    const t = clamp((x - X0) / DX, 1, COLS - 2), i = Math.floor(t + .5), f = t - i, a = .5 * (.5 - f) * (.5 - f), b = .75 - f * f, e = .5 * (.5 + f) * (.5 + f), k = (j * COLS + clamp(i, 1, COLS - 2)) * 4, D = this.data;
    c.z = D[k - 4] * a + D[k] * b + D[k + 4] * e; c.H = D[k - 3] * a + D[k + 1] * b + D[k + 5] * e; c.tb = D[k - 2] * a + D[k + 2] * b + D[k + 6] * e; c.st = D[k - 1] * a + D[k + 3] * b + D[k + 7] * e;
    c.w = (7.4 + 16.6 * smooth(10, 150, 3 + .57 * (30 - x) - c.z)) * mix(.5, 1, clamp(c.H / 2.2, 0, 1)); c.wh = smooth(.8, 2.4, c.tb);
    c.wF = mix(c.w * mix(1, .38, c.st), c.w * .3, c.wh); return c;
  },
  tmp: {},
  speed(x, z) { return 2 * Math.sqrt(clamp(Seabed.depth(x, z), .05, 26)); },          // how fast the wave itself is moving here
  at(w, x) { return this.col(this.waves.indexOf(w), x, {}); },
  surf(x, z, out) {
    let oy = this.swell(x, z), oz = 0; const c = this.tmp;
    for (let j = 0; j < this.waves.length; j++) {
      const w = this.waves[j]; if (z < w.lo - 70 || z > w.hi + 60) continue; this.col(j, x, c);
      const d = z - c.z; if (Math.abs(d) > c.w * 3.2) continue;
      const thr = smooth(0, .6, c.tb) * c.st * w.pitch, A = c.H * (1 - .2 * c.wh), st = c.st * (1 - c.wh), q = d > 0 ? d / c.wF : d / (c.w * mix(1, .8, st)), h = Math.exp(-q * q), k = (d - c.wF * 2.1) / (c.wF * 1.1);
      oy += A * h - A * .15 * st * Math.exp(-k * k); oz += A * (st * .72 * h * h + thr * (1 - c.wh) * 1.15 * Math.pow(h, 5));
    }
    return (out || new THREE.Vector3()).set(x, oy, z + oz);
  },
  swell(x, z) { const t = this.time, m = .55 + this.chop * .5; return .13 * Math.sin(z * .11 - t * .9 + x * .02) + m * (.075 * Math.sin(z * .23 + x * .13 - t * 1.3) + .05 * Math.sin(x * .29 - z * .17 + t * 1.1) + .035 * Math.sin(z * .52 + x * .37 - t * 2.1)); },
  frame(x, z, f) {
    const e = .25; f = f || { p: new THREE.Vector3(), tx: new THREE.Vector3(), tz: new THREE.Vector3(), n: new THREE.Vector3() };
    this.surf(x, z, f.p); this.surf(x + e, z, f.tx).sub(f.p).normalize(); this.surf(x, z + e, f.tz).sub(f.p).normalize(); f.n.crossVectors(f.tz, f.tx).normalize(); return f;
  },
  // metres from x to the breaking section, looking away from dir. Negative: already behind it.
  curl(w, x, dir) {
    const t = (x - X0) / DX, tb = u => { const i = clamp(Math.floor(u), 0, COLS - 2), f = clamp(u - i, 0, 1); return w.tb[i] * (1 - f) + w.tb[i + 1] * f; };
    if (tb(t) > .3) { for (let s = .25; s < 9; s += .25) if (tb(t + s * dir) <= .3) return -s * DX; return -27; }
    for (let s = .25; s < 15; s += .25) if (tb(t - s * dir) > .3) return s * DX; return 45;
  }
};
