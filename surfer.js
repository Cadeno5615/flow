// Boards, bodies, and the way they move together.
// Board space: +X nose, +Y up, +Z the rider's right-hand rail (the wave side on a right-hander).

function boardGeometry(b) {
  const N = 34, ring = 10, P = [], C = [], I = [], c = b.colors.map(v => new THREE.Color(v)), base = c[0];
  for (let i = 0; i <= N; i++) {
    const t = i / N, w = Math.max(outline(b, t), .004), x = (t - .5) * b.len, rock = .13 * Math.pow(Math.max(0, t - .55) / .45, 2.2) + .035 * Math.pow(Math.max(0, .25 - t) / .25, 2), th = .036 * Math.sqrt(Math.min(1, Math.min(t + .08, 1.04 - t) * 5));
    for (let k = 0; k < ring; k++) {
      const a = k / ring * Math.PI * 2, z = Math.cos(a) * w, y = Math.sin(a) * th;
      const cut = b.swallow && t < .12 ? (1 - Math.abs(z) / w) * b.swallow * (1 - t / .12) : 0;
      P.push(x + cut, y + rock, z);
      let q = base;
      if (b.stripe === 'band' && t > .6 && t < .84) q = c[1];
      if (b.stripe === 'line' && Math.abs(z) < w * .16) q = c[1];
      if (b.stripe === 'rails' && Math.abs(z) > w * .62 && Math.abs(z) < w * .84 && t > .06 && t < .95) q = c[1];
      if (b.stripe === 'pins' && (Math.abs(z) < w * .1 || t < .22)) q = c[1];
      if (b.stripe === 'half') q = t < .3 ? c[2] : t < .36 ? c[1] : c[0];
      C.push(q.r, q.g, q.b);
    }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < ring; k++) { const a = i * ring + k, d = i * ring + (k + 1) % ring; I.push(a, d, a + ring, d, d + ring, a + ring); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function boardDrawing(b) {
  const H = 300, k = 96, pts = []; for (let i = 0; i <= 40; i++) pts.push([outline(b, i / 40) * k * 1.15, H - 4 - i / 40 * b.len * k]);
  const bot = H - 4, d = 'M' + pts.map(p => (50 + p[0]).toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'L' + [...pts].reverse().map(p => (50 - p[0]).toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + (b.swallow ? `L50 ${bot - 22}Z` : 'Z');
  const id = 'c' + b.name.replace(/\W/g, ''), top = bot - b.len * k, art = b.stripe === 'band' ? `<rect x="0" y="${bot - b.len * k * .84}" width="100" height="${b.len * k * .24}" fill="${b.colors[1]}"/>` : b.stripe === 'rails' ? `<path d="${d}" fill="none" stroke="${b.colors[1]}" stroke-width="5" transform="translate(50 ${(bot + top) / 2}) scale(.72 .95) translate(-50 ${-(bot + top) / 2})"/>` : b.stripe === 'pins' ? `<rect x="48.6" y="${top}" width="2.8" height="${H}" fill="${b.colors[1]}"/><rect y="${bot - b.len * k * .22}" width="100" height="99" fill="${b.colors[1]}"/>` : b.stripe === 'line' ? `<rect x="47" y="${top}" width="6" height="${H}" fill="${b.colors[1]}"/>` : `<rect x="0" y="${bot - b.len * k * .3}" width="100" height="99" fill="${b.colors[2]}"/><rect x="0" y="${bot - b.len * k * .36}" width="100" height="${b.len * k * .06}" fill="${b.colors[1]}"/>`;
  return `<svg viewBox="0 0 100 ${H}" aria-hidden="true"><clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#0e344030" transform="translate(7 5)"/><g clip-path="url(#${id})"><rect width="100" height="${H}" fill="${b.colors[0]}"/>${art}<rect x="50" width="50" height="${H}" fill="#0e3440" opacity=".08"/></g></svg>`;
}

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0), XA = V3(1, 0, 0), YA = V3(0, 1, 0), ZA = V3(0, 0, 1);
// The torso is a single soft form, from hips to shoulders. No joints on show.
const TORSO = new THREE.LatheGeometry([[0, -.16], [.085, -.13], [.118, -.03], [.106, .2], [.108, .4], [.138, .72], [.15, .9], [.12, 1.03], [.05, 1.1], [0, 1.11]].map(p => new THREE.Vector2(p[0] * 1.06, p[1])), 8);
const facet = g => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; };
const LIMB = facet(new THREE.CylinderGeometry(.74, 1, 1, 6, 1)), BALL = facet(new THREE.IcosahedronGeometry(1, 1)), TORSO_F = facet(TORSO);
// Poses are joints in board space. Everything you see is a blend between these, never a played-back clip.
const POSE = {
  walk: { hip: [0, .87, 0], chest: [.03, 1.33, 0], head: [.07, 1.6, 0], fL: [0, .04, -.09], fR: [0, .04, .09], hL: [.02, .84, -.24], hR: [.06, .92, .27] },
  sit: { hip: [-.28, .17, 0], chest: [-.24, .63, 0], head: [-.18, .92, 0], fL: [.1, -.5, -.34], fR: [.04, -.46, .34], hL: [.1, .16, -.17], hR: [.12, .16, .17] },
  prone: { hip: [-.28, .15, 0], chest: [.16, .24, 0], head: [.41, .4, 0], fL: [-1.08, .12, -.08], fR: [-1.08, .12, .08], hL: [.5, 0, -.34], hR: [.5, 0, .34] },
  dive: { hip: [-.4, .27, 0], chest: [.1, .36, 0], head: [.33, .33, 0], fL: [-1.12, .36, -.05], fR: [-.72, .1, .09], hL: [.34, .06, -.25], hR: [.34, .06, .25] },
  push: { hip: [-.36, .4, 0], chest: [.08, .5, .02], head: [.3, .7, .03], fL: [-.1, .1, -.02], fR: [-.62, .08, .03], hL: [.2, .05, -.2], hR: [.2, .05, .2] },
  low: { hip: [-.17, .37, -.09], chest: [.1, .66, .13], head: [.25, .87, .19], fL: [.32, .06, -.03], fR: [-.38, .06, .03], hL: [.5, .42, .3], hR: [-.3, .4, .45] },
  tall: { hip: [-.07, .8, -.05], chest: [-.03, 1.27, .01], head: [.05, 1.54, .04], fL: [.27, .06, -.03], fR: [-.33, .06, .03], hL: [.3, .92, .22], hR: [-.33, .86, .14] }
};
const JOINTS = ['hip', 'chest', 'head', 'fL', 'fR', 'hL', 'hR'];

class Surfer {
  constructor(scene, look) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); scene.add(this.root);
    const m = c => new THREE.MeshLambertMaterial({ color: c }), skin = m(look.skin), top = m(look.top), low = m(look.low), hair = m(look.hair), arm = look.sleeve ? top : skin, leg = look.long ? low : skin;
    this.boardMesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); this.root.add(this.boardMesh);
    this.shade = new THREE.Mesh(this.boardMesh.geometry, new THREE.MeshBasicMaterial({ color: '#06303a', transparent: true, opacity: 0, depthTest: false, depthWrite: false })); this.shade.renderOrder = 4; this.shade.scale.set(1.05, 1, 1.25); this.root.add(this.shade);
    this.parts = {}; const part = (n, g, mt) => { const o = new THREE.Mesh(g, mt); this.body.add(o); this.parts[n] = o; };
    part('torso', TORSO_F, top); part('hipB', BALL, low); part('neck', LIMB, skin); part('headB', BALL, skin); part('hairB', BALL, hair);
    for (const s of ['L', 'R']) { part('th' + s, LIMB, low); part('kn' + s, BALL, look.long ? low : low); part('sh' + s, LIMB, leg); part('ft' + s, BALL, skin); part('ua' + s, LIMB, arm); part('el' + s, BALL, arm); part('fa' + s, LIMB, arm); part('so' + s, BALL, top); }
    this.j = {}; for (const k of JOINTS) this.j[k] = V3(...POSE.walk[k]); this.jv = {}; for (const k of JOINTS) this.jv[k] = V3(0, 0, 0);
    this.lean = 0; this.twist = 0; this.squat = .4; this.phase = Math.random() * 6; this.walkM = 0; this.effort = 0; this.gaze = 0; this.carry = 1; this.pose = 'walk'; this.q = new THREE.Quaternion(); this.slip = V3(0, 0, 0); this.first = true; this.noseride = 0; this.rise = 1; this.stroke = Math.random(); this.ampL = this.ampR = 1; this.drive = 0; this.breath = 1; this.turnV = 0; this.pace = 0; this.slide = 0;
    this.setBoard(look.board);
  }
  setBoard(k) { this.kind = k; this.board = BOARDS[k]; this.boardMesh.geometry.dispose(); this.boardMesh.geometry = this.shade.geometry = boardGeometry(this.board); }
  limb(n, a, b, r) { const o = this.parts[n], d = b.clone().sub(a), l = d.length(); o.position.copy(a).addScaledVector(d, .5); o.scale.set(r, l, r); o.quaternion.setFromUnitVectors(UP, d.divideScalar(l || 1)); }
  ball(n, p, x, y = x, z = x) { const o = this.parts[n]; o.position.copy(p); o.scale.set(x, y, z); }
  bend(a, b, len, dir) { const m = a.clone().lerp(b, .5), h = Math.sqrt(Math.max(0, len * len / 4 - a.distanceToSquared(b) / 4)); return m.addScaledVector(dir, h); }
  animate(dt, t) {
    const P = this.pose, ride = P === 'ride', tgt = {}; let stiff = 60, damp = 13;
    if (ride) { for (const n of JOINTS) { tgt[n] = V3(...POSE.tall[n]).lerp(V3(...POSE.low[n]), this.squat); if (this.rise < 1) tgt[n].lerp(V3(...POSE.push[n]), smooth(.75, .3, this.rise)); } stiff = 46; damp = 12; } else for (const n of JOINTS) tgt[n] = V3(...POSE[P][n]);
    const e = this.effort; if (P !== 'prone') this.phase += dt * (P === 'walk' ? this.speed * mix(2.5, 1.95, smooth(2.8, 5, this.speed)) : 1.05); const p = this.phase; let shR = 0; const elb = { L: null, R: null };
    if (P === 'walk') { // walk opens into a run: longer stride, higher knees, weight ahead of the feet. A planted foot moves back exactly as fast as the body moves on.
      const v = this.speed, k = clamp(v / 2.2, 0, 1), run = smooth(2.8, 5, v), A = mix(.38 * k, .5, run), step = (n, o) => { const a = p + o, air = Math.max(0, -Math.sin(a)); tgt[n].x += A * Math.cos(a) - .1 * run * air; tgt[n].y += mix(.15 * k, .4, run) * air * (1 + .35 * run * Math.max(0, -Math.cos(a))); }; step('fL', 0); step('fR', Math.PI);
      const bob = mix(.02 * k, .05, run) * Math.cos(p * 2 + .5), turn = clamp(this.turnV || 0, -3, 3) * .035 * k; for (const n of ['hip', 'chest', 'head', 'hL', 'hR']) { tgt[n].y += bob - .05 * run; tgt[n].z += turn * tgt[n].y; }
      const push = clamp(this.accel || 0, -6, 8) * .012; tgt.chest.x += .03 * k + .13 * run + push; tgt.head.x += .04 * k + .2 * run + push * 1.3; tgt.head.y -= .04 * run; tgt.hip.x += .02 * run; tgt.hL.x += mix(-.22 * k, -.36, run) * Math.cos(p) + .1 * run; tgt.hL.y += .05 * k * Math.abs(Math.cos(p)) + run * (.2 + .1 * Math.cos(p)); tgt.hR.x += .1 * run; shR = -.35 * k * Math.cos(p); tgt.chest.y += .006 * Math.sin(t * 1.3); stiff = mix(210, 420, run); damp = mix(26, 36, run);
    }
    if (P === 'prone') { // reach, enter by the nose, pull down and back beside the rail, lift out at the hip, swing over
      const D = this.drive, st = this.stroke, set = (n, q, s, amp) => {
        const a = ((q % 1) + 1) % 1, side = s > 0 ? 'R' : 'L', reach = .74 + .05 * D; let x, y, z;
        if (a < .56) { const u = a / .56, c = (1 - Math.cos(Math.PI * u)) / 2; x = mix(reach, -.36, c); y = .06 - .36 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), .8) * amp; z = mix(.3, .35, Math.sin(Math.PI * u)); elb[side] = V3(-.15, .55, s * .8); }
        else { const u = (a - .56) / .44, c = (1 - Math.cos(Math.PI * u)) / 2; x = mix(-.36, reach, c); y = .06 + (.24 + .05 * D) * Math.sin(Math.PI * u) * amp; z = mix(.35, .3, u) + .13 * Math.sin(Math.PI * u); elb[side] = V3(-.1, 1, s * .65); }
        tgt[n].set(mix(.36, x, e), mix(.13, y, e), s * mix(.24, z, e)); };
      set('hL', st, -1, this.ampL); set('hR', st + .5, 1, this.ampR); shR = Math.cos(st * 6.283) * e;                    // the shoulder follows the reaching hand
      tgt.chest.y += .035 * e + .03 * D * e; tgt.head.y += .03 * e; tgt.head.x += .02 * D; tgt.chest.z -= .025 * shR; tgt.head.z += .02 * shR + clamp(this.turnV || 0, -2, 2) * .05; tgt.chest.z += clamp(this.turnV || 0, -2, 2) * .03; tgt.hip.z += .018 * shR; tgt.fL.z -= .02 * shR; tgt.fR.z -= .02 * shR; tgt.fL.y += .05 * D * Math.max(0, shR); tgt.fR.y += .05 * D * Math.max(0, -shR); stiff = mix(300, 620, D); damp = mix(33, 46, D);
    }
    if (P === 'sit') { tgt.chest.x += .02 * Math.sin(p); tgt.head.z += this.gaze * .07; tgt.chest.z += this.gaze * .02; tgt.fL.x += .13 * Math.sin(p * .9); tgt.fR.x += .13 * Math.sin(p * .9 + 2); tgt.hL.z += .16 * Math.max(0, Math.sin(p * .23)); tgt.hL.y -= .14 * Math.max(0, Math.sin(p * .23)); }
    if (ride) { // the turn begins in the eyes and shoulders, the hips follow, the arms arrive last
      const L = this.lean, T = this.twist, turn = (n, a) => { const v = tgt[n], c = Math.cos(a), s = Math.sin(a), x = v.x, z = v.z; v.x = x * c - z * s; v.z = x * s + z * c; };
      turn('chest', T * .5); turn('head', T * .9); turn('hL', T * .95); turn('hR', T * .7);
      tgt.hip.z += L * .17; tgt.chest.z += L * .4; tgt.head.z += L * .43; tgt.hL.z += L * .66; tgt.hL.y -= Math.max(0, L) * .26; tgt.hR.z += L * .5; tgt.hR.y += -Math.max(0, L) * .3 + Math.max(0, -L) * .2; tgt.hR.x -= Math.abs(L) * .1;
      const sl = clamp(this.slide || 0, -.8, .8); tgt.fR.z += sl * .1; tgt.hip.z += sl * .1; tgt.chest.x += .06 * Math.abs(sl); tgt.hL.x += .1 * Math.abs(sl);           // pushing the tail out with the back leg
      const fast = smooth(8, 12, this.pace || 0); tgt.fL.x += .05 * fast; tgt.fR.x -= .06 * fast; tgt.hR.x -= .08 * fast; tgt.hL.y += .035 * Math.sin(p * 1.3); tgt.hR.y += .04 * Math.sin(p * 1.1 + 1); tgt.hip.x += .02 * Math.sin(p * .9); tgt.chest.x += .025 * Math.sin(p * .8 + .6);
      const ul = this.upL; if (ul) for (const n of ['hip', 'chest', 'head', 'hL', 'hR']) { const y = tgt[n].y; tgt[n].x += ul.x * y * .3; tgt[n].z += ul.z * y * .42; }                 // balance is against gravity, not the board
      const w = this.noseride * this.board.len * .3; if (w > .02) for (const n of JOINTS) tgt[n].x += w; tgt.fR.x += .12 * this.noseride;
    }
    const j = this.j, h = Math.min(dt, .033); for (const n of JOINTS) { const v = this.jv[n], s = n[0] === 'h' && n.length === 2 && ride ? .62 : 1; for (const a of ['x', 'y', 'z']) { v[a] += ((tgt[n][a] - j[n][a]) * stiff * s - v[a] * damp * Math.sqrt(s)) * h; j[n][a] += v[a] * h; } }
    const sub = this.mode === 'ride' || this.mode === 'walk' ? 0 : clamp((-(this.sink || 0) - .25) * .7, 0, .5); this.shade.visible = sub > .01; this.shade.material.opacity = sub;      // a dark shape sliding under the surface
    // shoulders and hips turn with the stance
    this.across = (this.across ?? 0) + ((ride ? 1 : 0) - (this.across ?? 0)) * Math.min(1, dt * 7); const s = this.across, ang = (ride ? this.twist * .55 : 0), sx = Math.cos(ang), sz = Math.sin(ang), o = (c, r, k) => V3(c.x + r * s * k * sx, c.y, c.z + r * s * k * sz - r * (1 - s) * k);
    const sL = o(j.chest, .17, 1), sR = o(j.chest, .17, -1); this.shr = (this.shr || 0) + (shR - (this.shr || 0)) * Math.min(1, dt * 16); const sw = this.shr * (1 - s); sL.x += .085 * sw; sR.x -= .085 * sw; if (P === 'prone') { sL.y -= .045 * sw; sR.y += .045 * sw; } const hL = o(j.hip, .085, 1), hR = o(j.hip, .085, -1); sL.y -= .02; sR.y -= .02;
    const kL = ride ? V3(.25, .2, 1) : P === 'sit' ? V3(.8, .6, 0) : P === 'walk' ? V3(1, .1, 0) : V3(0, -.1, 0), kR = ride ? V3(.75, .1, .8) : P === 'walk' ? V3(1, .1, 0) : kL.clone(), ed = ride ? V3(-.2, -.9, -.2) : P === 'walk' ? V3(-1, -.1, 0) : V3(-.3, .8, 0);
    const nL = this.bend(hL, j.fL, .88, kL.normalize()), nR = this.bend(hR, j.fR, .88, kR.normalize()), eL = this.bend(sL, j.hL, .6, (elb.L ? elb.L.lerp(ed, 1 - e) : ed.clone()).normalize()), eR = this.bend(sR, j.hR, .6, (elb.R ? elb.R.lerp(ed, 1 - e) : ed.clone()).normalize());
    { const o = this.parts.torso, y = j.chest.clone().sub(j.hip), l = y.length(), z = sR.clone().sub(sL); y.divideScalar(l || 1); z.addScaledVector(y, -z.dot(y)).normalize(); o.position.copy(j.hip); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)); o.scale.set(.82, l, 1.28); }
    this.ball('hipB', j.hip, .112, .1, .125); this.parts.hipB.quaternion.copy(this.parts.torso.quaternion); this.limb('neck', j.chest, j.head, .05); this.ball('headB', j.head, .1, .13, .098); this.ball('hairB', j.head.clone().add(V3(-.018, .03, -.01 * s)), .107, .112, .104);
    for (const [q, h, n, f, so, el, a] of [['L', hL, nL, j.fL, sL, eL, j.hL], ['R', hR, nR, j.fR, sR, eR, j.hR]]) { this.limb('th' + q, h, n, .094); this.ball('kn' + q, n, .068); this.limb('sh' + q, n, f, .068); this.ball('ft' + q, f.clone().add(V3(.03 * (1 - s), 0, .04 * s)), mix(.1, .055, s), .036, mix(.046, .1, s)); this.ball('so' + q, so, .056); this.limb('ua' + q, so, el, .06); this.ball('el' + q, el, .045); this.limb('fa' + q, el, a, .046); }
    // the board: under an arm on land, underneath you in the water
    this.carry += ((P === 'walk' ? 1 : 0) - this.carry) * Math.min(1, dt * 5); const c = smooth(0, 1, this.carry), b = this.boardMesh; b.position.set(-.05 * c, .98 * c, .29 * c); b.quaternion.setFromEuler(new THREE.Euler(1.48 * c, .06 * c, .05 * c));
  }
  settle(dt, pos, quat, rate = 9) { // arrive at a target without ever snapping to it
    if (this.first) { this.q.copy(quat); this.first = false; } else { this.q.slerp(quat, 1 - Math.exp(-dt * rate)); this.slip.multiplyScalar(Math.exp(-dt * 5)); }
    this.root.quaternion.copy(this.q); this.root.position.copy(pos).add(this.slip);
  }
}

const upright = (n, k, min) => { const v = n.clone().lerp(UP, k).normalize(); if (v.y < min) { const h = Math.hypot(v.x, v.z) || 1, s = Math.sqrt(1 - min * min) / h; v.set(v.x * s, min, v.z * s); } return v; };
const basis = (fwd, n) => { const f = fwd.clone().addScaledVector(n, -fwd.dot(n)).normalize(); return new THREE.Matrix4().makeBasis(f, n, new THREE.Vector3().crossVectors(f, n)); };

// A person in this world. The player and the other surfers are the same thing with different hands on them:
// think() fills in { x, y, act, hold }, x right, y towards the beach, and the ocean does the rest.
class Agent extends Surfer {
  constructor(scene, look, coast, spray) { super(scene, look); this.coast = coast; this.spray = spray; this.mode = 'walk'; this.x = this.z = 0; this.vx = this.vz = 0; this.yaw = -Math.PI / 2; this.dive = 0; this.diveT = 0; this.grip = 0; this.idle = 0; this.trail = []; this.pitch = 0; this.roll = 0; this.sink = 0; this.speed = 0; this.wave = null; this.met = new Map(); this.cool = 0; this.auto = false; this.events = () => {}; }
  get pos() { return this.root.position; }
  go(mode) { if (mode === this.mode) return; const before = this.root.position.clone(); this.mode = mode; this.age = 0; this.idle = 0; this.changed = before; if (mode !== 'ride') this.noseride = 0; this.events(mode); }
  step(dt, inp, t) {
    this.age = (this.age || 0) + dt; this.cool -= dt; const L = Math.hypot(inp.x, inp.y), k = L > 1 ? 1 / L : 1, ix = inp.x * k, iy = inp.y * k, I = Math.min(1, L); this.idle = I > .15 ? 0 : this.idle + dt;
    // effort: a few quick taps, or a held key, and they dig. It fades by itself, and arms do tire a little.
    if (inp.tap) { this.drive = Math.min(1, this.drive + .4); this.driveT = .55; } if (inp.hard) { this.drive = Math.min(1, this.drive + dt * 3.2); this.driveT = .15; } this.driveT = (this.driveT || 0) - dt; if (this.driveT < 0) this.drive = Math.max(0, this.drive - dt * .75);
    this.breath = clamp(this.breath + dt * (this.mode === 'prone' && this.drive > .4 ? -.07 * this.drive : .06), 0, 1);
    let pos, quat; const D = Seabed.depth(this.x, this.z), off = Seabed.off(this.x, this.z);
    if (this.mode === 'ride') { [pos, quat] = this.surfing(dt, inp, I, ix, iy, t); }
    else {
      const target = I > .15 ? Math.atan2(iy, ix) : this.yaw; let dy = Math.atan2(Math.sin(target - this.yaw), Math.cos(target - this.yaw));
      if (this.mode === 'walk') {
        const water = Ocean.surf(this.x, this.z).y + (off > 0 ? D : -9), wade = clamp(water / .85, 0, 1), push = smooth(.55, .95, I); this.jog = clamp((this.jog || 0) + dt * (push > .5 ? 1.7 : -3), 0, 1);
        const v = I < .15 ? 0 : mix(mix(1.5, 2.3, I), mix(4.5, 5.9, this.drive), push * this.jog) * (1 - .52 * wade), yr = clamp(dy * 11, -8.5, 8.5); this.turnV += (yr - this.turnV) * Math.min(1, dt * 14); this.yaw += this.turnV * dt;
        const go = v * clamp(.45 + .55 * Math.cos(dy), .2, 1), was = Math.hypot(this.vx, this.vz), k = 1 - Math.exp(-dt * (v > was ? 5.5 : 8)); this.vx += (Math.cos(this.yaw) * go - this.vx) * k; this.vz += (Math.sin(this.yaw) * go - this.vz) * k; if (off > 0) this.waves(dt, D);
        this.accel = (this.accel || 0) + ((Math.hypot(this.vx, this.vz) - was) / Math.max(dt, .004) - (this.accel || 0)) * Math.min(1, dt * 8);
        if (off > 0 && this.speed > 1.5 && Math.random() < dt * this.speed * 5) { const R = Math.random; this.spray.emit(this.x + (R() - .5) * .5, water > 0 ? water - D + .05 : .05, this.z + (R() - .5) * .5, this.vx * .5 + (R() - .5) * 2, 1 + R() * this.speed * .45, this.vz * .5 + (R() - .5) * 2, .4 + R() * .3, .03 + R() * .07, .7); }
        const nx = this.x + this.vx * dt, nz = this.z + this.vz * dt; if (this.dry(nx, nz)) { this.x = nx; this.z = nz; } else if (this.dry(nx, this.z)) this.x = nx; else if (this.dry(this.x, nz)) this.z = nz;
        this.speed += (Math.hypot(this.vx, this.vz) - this.speed) * Math.min(1, dt * 8); this.pose = 'walk'; this.sink = this.pitch = this.roll = 0;
        const g = this.ground(this.x, this.z); pos = V3(this.x, g, this.z); quat = new THREE.Quaternion().setFromRotationMatrix(basis(V3(Math.cos(this.yaw), 0, Math.sin(this.yaw)), UP));
        if (I > .15 && Math.sin(this.yaw) < .5 && (D > .66 || (D > .4 && this.speed > 2.7))) { this.hop = clamp(this.speed / 5, .15, 1); this.go('prone'); this.stroke = .5; this.splash(10 + this.speed * 5 | 0, .5 + this.speed * .12); }       // board down, chest down, and the run becomes the glide
      } else [pos, quat] = this.floating(dt, inp, I, dy, D, off, t);
    }
    if (this.changed) { this.slip.copy(this.changed).sub(pos); if (this.slip.length() > 4) this.slip.set(0, 0, 0); this.changed = null; }
    this.settle(dt, pos, quat, this.mode === 'ride' ? this.quick || 13 : this.mode === 'walk' ? 14 : 7);
    this.animate(dt, t); if (this.mode !== 'ride' && this.trail.length) { for (const p of this.trail) p[2] += dt; if (this.trail[this.trail.length - 1][2] > 2.6) this.trail.pop(); }
  }
  ground(x, z) { return Seabed.off(x, z) > 0 ? -Seabed.depth(x, z) : this.coast.height(x, z); }
  dry(x, z) { const o = Seabed.off(x, z); return z > 62 && o > -30 && x > -205 && x < 36 && z < 172; }
  splash(n, v = 1) { const p = this.pos, R = Math.random; for (let i = 0; i < n; i++) this.spray.emit(p.x + (R() - .5) * 1.4, p.y + .15, p.z + (R() - .5) * 1.4, (R() - .5) * 2 * v, (1 + R() * 2.2) * v, (R() - .5) * 2 * v, .5 + R() * .5, .04 + R() * .1, .7); this.events('splash', v); }

  // What each passing wave does to a body in the water
  waves(dt, D) {
    const c = {}; let best = null;
    Ocean.waves.forEach((w, i) => {
      if (this.z < w.lo - 6 || this.z > w.hi + 14) return; Ocean.col(i, this.x, c); const d = this.z - c.z; if (d > 9 || d < -4 || c.H < .12) return;
      if (d > -1 && (!best || c.H > best.H)) best = { ...c, w, d };
      const broken = c.tb > .22;
      if (broken && d < c.wF * 1.5 && d > -1 && !this.met.has(w.id)) {
        if (this.grip > .45 && c.H < 1.5 && this.mode === 'prone') return;           // already moving with it: a ride in on your belly
        this.met.set(w.id, 1); if (this.met.size > 30) this.met.delete(this.met.keys().next().value);
        const hit = c.H * (c.tb < 1.3 ? 1.3 : 1) * (1 - this.dive * clamp(this.board.under * (this.push || .8), 0, .97));
        this.hitBy = { H: c.H, hit, dive: this.dive };
        if (this.dive > .3) { this.churn = clamp(c.H * .5 + hit * .4, .2, 1.4); this.events('through', hit); if (hit < .4) { this.vz -= 1.5 * (1 - hit / .4); this.breath = Math.min(1, this.breath + .1); } }       // cleanly under: the water behind a wave is running back out, and takes you with it
        if (this.mode === 'walk') { this.vz += Math.min(3, hit * 2.4); if (hit > .3) this.splash(18, 1); }
        else if (hit > (this.mode === 'sit' ? .85 : 1.12)) this.tumble(hit); else if (hit > .22) { this.vz += hit * 6.2; this.drive *= .5; this.vx *= .6; this.splash(26 * hit | 0, 1.1); if (this.mode === 'sit') this.go('prone'); }
      }
      if (Math.abs(d) < 3 && this.mode !== 'walk') this.vz += c.H * .22 * dt * (broken ? 4 * (1 - this.dive) : 1);
    });
    return best;
  }
  // heading in, with a face under the board: the same button means stand, not dive
  lifting() { return this.mode === 'prone' && Math.sin(this.yaw) > .15 && !!this.wave && (this.slope > .1 || this.grip > .2); }
  tumble(hit) { this.go('under'); this.held = clamp(1.5 + .55 * hit, 1.7, 3.2); this.swept = clamp(hit * .55, .5, 1.5); this.drive = 0; this.breath = Math.max(.15, this.breath - .3); this.grip = 0; this.vz += 1.6 + hit * .7; this.dive = 0; this.splash(50, 1.6); this.events('tumble', hit); }

  floating(dt, inp, I, dy, D, off, t) {
    const b = this.board, near = this.waves(dt, D), cur = Seabed.current(this.x, this.z, {});
    if (this.mode === 'sit' && I > .2) this.go('prone');
    if (this.mode === 'prone' && this.idle > 2.6 && this.grip < .2 && this.dive < .05 && D > 1 && this.age > 1) this.go('sit');
    // a duck dive: weight onto the hands, sink the rail, slide under, float up behind it. Big boards roll instead.
    if (inp.act && (this.mode === 'prone' || this.mode === 'sit') && !this.lifting() && this.diveT <= 0 && this.cool < 0 && D > .8) { this.go('prone'); this.diveT = .001; this.push = clamp(.62 + .16 * this.pace, .62, 1.05); this.events('dive'); }
    if (this.diveT > 0) { this.diveT += dt; const out = this.diveOut || (this.diveT > .8 && !inp.hold) || this.diveT > 2.9; if (out) this.diveOut = true; this.dive = clamp(this.dive + dt * (this.diveOut ? -2.1 : 3.1), 0, 1); if (this.diveOut && this.dive <= 0) { this.diveT = 0; this.diveOut = false; this.cool = .5; this.splash(16, .7); } }
    const roll = b.len > 2.1; let pose = this.mode === 'sit' ? 'sit' : 'prone';
    if (this.mode === 'under') { const T = this.held || 1.9, e = this.age / T; this.sinkT = -1.3 * smooth(0, .16, e) * smooth(1.02, .62, e); this.pitch = Math.sin(this.age * 4) * .9 * smooth(1.02, .5, e); this.roll = this.age * 3.4 * smooth(1.05, .6, e); this.vx *= 1 - dt * 1.2; this.vz += ((3.4 * (this.swept || .6)) - this.vz) * Math.min(1, dt * 3) * smooth(1, .7, e); if (this.age > T) { this.go('prone'); this.roll = 0; } }
    else {
      this.sinkT = this.mode === 'sit' ? -.07 : 0; const sitP = this.mode === 'sit' ? .2 : .03;
      if (this.dive > 0) { const down = !this.diveOut; if (roll) { this.roll = Math.PI * smooth(0, .75, this.dive); this.pitch = 0; this.sinkT = -.5 * this.dive; } else { this.pitch = down ? -.62 * Math.sin(Math.PI * clamp(this.dive * .8, 0, 1)) : .5 * Math.sin(Math.PI * this.dive); this.sinkT = -Math.min(1.7, D * .55) * (.55 + .45 * b.under) * (this.push || .8) * smooth(.1, 1, this.dive); this.roll = 0; } pose = 'dive'; }
      else { this.pitch += (sitP - this.pitch) * Math.min(1, dt * 4); this.roll *= 1 - Math.min(1, dt * 5); }
    }
    this.churn = Math.max(0, (this.churn || 0) - dt * .55); if (this.dive > .1) { const k = this.churn * this.dive; this.pitch += .22 * k * Math.sin(t * 9.1); this.roll += .3 * k * Math.sin(t * 7.3 + 1); }
    this.pose = pose; this.sink += (this.sinkT - this.sink) * Math.min(1, dt * 9);
    // Paddling. Speed is what the arms have earned: each pull adds a little, water takes a little back.
    const pad = this.mode === 'prone' && this.dive < .3 && this.age > .25, still = this.mode === 'sit'; this.effort += ((pad && I > .15 ? 1 - smooth(.45, .95, this.grip) : 0) - this.effort) * Math.min(1, dt * (I > .15 ? 7 : 3.5));
    const D1 = pad ? this.drive : 0, tired = 1 - .28 * (1 - this.breath), rate = (.5 + .16 * I + .62 * D1 * tired) * b.cadence, old = this.stroke, near0 = Math.pow(Math.abs(Math.cos(this.stroke * 6.283)), 6);     // relaxed strokes pause in the reach and let the board run
    if (this.effort > .02) { this.stroke += dt * rate * this.effort * (1 - .5 * near0 * (1 - D1)) * (this.beat || 1); if (Math.floor(this.stroke * 2) !== Math.floor(old * 2)) { const R = Math.random; this.beat = .94 + R() * .12; if (Math.floor(this.stroke) !== Math.floor(old)) this.ampL = .88 + R() * .2; else this.ampR = .88 + R() * .2; this.events('stroke', .5 + .5 * D1); } }
    const pull = q => { const a = ((q % 1) + 1) % 1; return a < .56 ? Math.sin(Math.PI * a / .56) : 0; }, grab = (pull(this.stroke) + pull(this.stroke + .5)) / .713;                                        // averages 1 over a stroke
    if (this.mode !== 'under') { const quick = still ? 2.2 : b.pivot, want = I > .15 ? clamp(dy * 4.2, -quick, quick) : 0; this.turnV += (want - this.turnV) * Math.min(1, dt * 9); this.yaw += this.turnV * dt; }
    if (still && I < .15) { const home = -Math.PI / 2 + .12 * Math.sin(t * .11 + b.len), a = Math.atan2(Math.sin(home - this.yaw), Math.cos(home - this.yaw)); if (this.idle > 4) this.yaw += clamp(a, -.35, .35) * dt; this.gaze = Math.sin(t * .37 + b.len * 5) + .6 * Math.sin(t * .19); }
    const fx = Math.cos(this.yaw), fz = Math.sin(this.yaw); let vf = this.vx * fx + this.vz * fz, vs = -this.vx * fz + this.vz * fx; const foam = near && near.tb > .4 ? .72 : 1 - .16 * smooth(6, -10, Seabed.edge(this.x) - this.z) * smooth(.2, 1, Math.min(1, Seabed.busy(this.x, this.z)));
    if (pad && I > .15) { const top = b.paddle * (.45 + .55 * I) * (1 + .46 * D1 * tired) * foam * (1 - .05 * Ocean.chop) * (.55 + .45 * clamp(Math.cos(dy), 0, 1)), tau = b.heft * (1 - .32 * D1); vf += (top * top * grab - vf * Math.abs(vf)) / (top * tau) * dt * this.effort; }
    else { const g = still ? .9 : this.dive > .3 ? .05 : b.runs; vf -= (vf * Math.abs(vf) * g + vf * (still ? .5 : .12)) * dt; }
    vs *= Math.exp(-dt * (this.mode === 'under' ? 1 : 2.6)); this.vx = fx * vf - fz * vs; this.vz = fz * vf + fx * vs; this.pace = vf;
    if (this.dive <= 0 && this.mode === 'prone') { const s1 = Math.cos(this.stroke * 6.283) * this.effort; this.rock = (this.rock || 0) + ((-.055 * s1 * (1 + D1) - this.turnV * .07) - (this.rock || 0)) * Math.min(1, dt * 9); this.roll = this.rock; this.pitch += (.015 + .02 * clamp(vf - 2, 0, 3) + .012 * (grab - 1) * D1 - this.pitch) * Math.min(1, dt * 6); }
    // The wave takes hold of the board. Gravity pulls it down whatever slope is really under it, along its length; foam shoves it. Nothing else decides whether you catch it.
    const n = near; this.wave = null; let carried = 0;
    if (n && this.frame && this.dive < .2 && this.mode !== 'under') {
      const N = this.frame.n, gx = 9.8 * N.y * N.x, gz = 9.8 * N.y * N.z, along = gx * fx + gz * fz, c = Ocean.speed(this.x, n.z), plane = smooth(1, 3.4, this.pace), take = this.mode === 'sit' ? .25 : mix(.2 * b.grab, .62 + .22 * b.grab, plane);
      this.vx += fx * along * take * dt; this.vz += fz * along * take * dt; this.slope = -this.frame.tz.y;
      if (this.mode === 'prone' && n.tb > .7 && n.d > -.5 && n.d < n.wF * 1.6 && fz > .2) { this.vz += (c * 1.04 - this.vz) * Math.min(1, dt * 2.6) * clamp(n.H, 0, 1); }
      if (this.mode === 'prone' && this.slope > .08) { const v = this.vx * fx + this.vz * fz, k = Math.max(0, v - 2.3) * 1.7 * dt; this.vx -= fx * k; this.vz -= fz * k; }        // a body lying down ploughs: it hangs high on the face until it stands
      const vz = this.vz; if (this.mode === 'prone' && fz > .15 && n.d > -.6 && n.d < 9) { this.wave = n.w; carried = clamp((vz - c * .72) / (c * .22), 0, 1) * (this.slope > .06 || n.tb > .7 ? 1 : .4); }
      if (carried > .6 && Math.random() < dt * 40) { const R = Math.random, p = this.pos; this.spray.emit(p.x + fx * .3 + (R() - .5) * .5, p.y + .05, p.z + fz * .3, (R() < .5 ? -1 : 1) * (1 + R()), .5 + R(), this.vz * .4, .35, .03 + R() * .04, .6); }
    }
    this.grip = clamp(this.grip + dt * (carried > .25 ? carried * 2.8 : -2.4), 0, 1);
    if (n && this.mode === 'prone' && inp.act && this.wave && n.d > -.4 && n.d < 7.5 && (this.slope > .1 || n.tb > .7) && this.diveT <= 0) { this.takeoff(n, inp); }
    else if (n && this.grip > .3 && n.tb > .12 && n.tb < 1.1 && n.H > 1.35 && n.d < 1.1 * n.wF && n.d > -.2) this.tumble(1.1);     // still lying down when the lip came over
    if (this.mode === 'ride') return this.surfing(dt, inp, I, 0, 0, t);
    this.x += (this.vx + cur.x * (1 - this.dive * .5)) * dt; this.z += (this.vz + cur.z) * dt;
    const o = Seabed.off(this.x, this.z); if (o < 5 && this.z < 62) { this.x -= (5 - o) * dt * 1.5; this.vx = Math.min(this.vx, 0); } this.x = clamp(this.x, -218, 120); if (this.x > 34 && this.z > -62) this.x = 34; if (this.z < -150) this.z = -150;
    if (off < 8.5 && D < (fz < 0 ? .34 : .55) && this.z > 60 && this.mode !== 'under' && this.age > .8) { this.go('walk'); this.diveT = this.dive = 0; }
    const f = this.frame = Ocean.frame(this.x, this.z, this.frame), N = f.n.clone().lerp(UP, .45).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(basis(V3(fx, 0, fz), N)); q.multiply(new THREE.Quaternion().setFromAxisAngle(XA, this.roll)).multiply(new THREE.Quaternion().setFromAxisAngle(ZA, this.pitch));
    for (const [q, sd] of [[this.stroke, -1], [this.stroke + .5, 1]]) { const a = ((q % 1) + 1) % 1; if (this.effort > .5 && this.dive < .1 && (a < .07 || (a > .52 && a < .62)) && Math.random() < dt * (24 + 50 * D1)) { const R = Math.random, u = a < .1 ? .78 : -.38, back = a > .1 ? 1 : .2; this.spray.emit(f.p.x + fx * u - fz * sd * .33, f.p.y + .08, f.p.z + fz * u + fx * sd * .33, -fx * back * (1 + D1) + (R() - .5) * .6, .6 + R() * (1 + D1), -fz * back * (1 + D1) + (R() - .5) * .6, .3 + R() * .3, .025 + R() * .05, .7); } }
    if (this.hop > 0) { if (this.age < .42) f.p.y += this.hop * .42 * Math.sin(Math.PI * Math.min(1, this.age / .42)); else this.hop = 0; }
    const out = f.p.clone().addScaledVector(N, .06 + this.sink * (1 - this.dive)); if (this.dive > 0) { const k = smooth(0, 1, this.dive) * (roll ? .6 : 1); out.y = mix(out.y, .12 * f.p.y + this.sink, k); out.z = mix(out.z, this.z, k); }          // below, the wave goes over you, not under
    return [out, q];
  }

  // Standing changes who is steering, not what the board is doing: it keeps the speed and direction the wave has already given it.
  takeoff(n, inp) {
    const w = n.w, L = Ocean.curl(w, this.x, -1), Rr = Ocean.curl(w, this.x, 1), dir = Math.abs(inp.x) > .35 ? Math.sign(inp.x) : L === Rr ? (Ocean.at(w, this.x - 14).st < Ocean.at(w, this.x + 14).st || this.x > -112 ? -1 : 1) : L < Rr ? -1 : 1;
    const hx = Math.cos(this.yaw) * dir, hz = Math.sin(this.yaw), r = this.r = { w, dir, d: n.d, V: V3(this.vx, 0, this.vz - Ocean.speed(this.x, n.z)), phi: clamp(Math.atan2(hz, hx), .2, 1.9), psi: 1, rail: 0, slow: 0, rel: 0, app: 0, v: Math.hypot(this.vx, this.vz), om: 0, t: 0, u: clamp(Ocean.curl(w, this.x, dir), -10, 45), ph: 0, back: false, carve: false, caught: 0, out: 0, pow: 0, wob: 0, foam: 0, lat: 0 };
    r.quick = mix(1.25, 2.1, smooth(.3, .75, this.slope || 0)); this.rise = 0; this.rides = (this.rides || 0) + 1; this.grip = 0; this.dive = this.diveT = 0; this.trail = []; this.squat = .84; this.go('ride'); this.pose = 'ride'; w.ridden = this;
  }
  // The board is a body on a moving slope. Everything below is worked out in the frame of the wave, where the water streams up the face
  // and the shape stands still. Four things act on it: gravity along the slope, the rail and fins gripping the water sideways, drag, and foam.
  surfing(dt, inp, I, ix, iy, t) {
    const r = this.r, b = this.board, i = Ocean.waves.indexOf(r.w); if (i < 0) { this.finish(); return this.floating(dt, inp, 0, 0, 2, 20, t); }
    r.t += dt; r.ph += dt * 6.283 / b.period; const u = Ocean.curl(r.w, this.x, r.dir); r.u += (u - r.u) * Math.min(1, dt * 6); const ahead = Ocean.curl(r.w, this.x, -r.dir), c = Ocean.col(i, this.x, {}), k = clamp(c.wF / 2.9, .4, 1.9), d = r.d / k, cw = Ocean.speed(this.x, c.z);
    this.rise = Math.min(1, this.rise + dt * r.quick); const up = smooth(.35, 1, this.rise), steer = I > .15 && up > .2;
    // Where the surfer is looking, as a direction of travel across the face: 0 along it, + down, - up. Leaning that way is all the player does.
    let look, ask = steer ? clamp(.25 + .75 * Math.pow(I, 1.5), 0, 1) : .55;
    if (r.out) { look = -1.25; ask = .8; }
    else if (steer) { look = Math.atan2(iy, ix * r.dir); if (look < -2.1) look += 6.283; look = clamp(look, -1.5, 3.5); r.mean = look; if (look < 0) look = Math.max(look, -.65 - .85 * smooth(4, 6.4, r.v)); if (look > 1.9 && r.foam > .3) look = mix(look, .15, smooth(.3, .7, r.foam));         
      const lowK = Math.max(0, d - 4); if (Math.abs(look) < .9) look -= .1 * Math.min(lowK, 2.5); else if (look > 2) look = Math.min(3.6, look + .2 * lowK); // you only go as vertical as your speed will carry you, and foam turns you round
      }
    else if (this.auto) { // the others draw their own lines
      look = b.sway * .9 * Math.sin(r.ph + .6) + (d - 2.4) * -.25; if (r.u > 13) r.back = true; if (r.u < 7) r.back = false; if (r.back) { if (d < 1.8) r.carve = true; if (d > 4.2) r.carve = false; look = r.carve ? 2.5 : -.6; ask = .95; } else { r.carve = false; ask = .7; } if (r.u < 3) look = clamp(look, -.1, .25); }
    else look = clamp((2.1 - d) * .3 + .05 * Math.sin(r.ph), -.5, .7);                                         // hands off: stand still and trim
    if (!steer && !r.out && r.t > 1.5 && ahead > 0 && ahead < 7 && r.u < 14 && c.H > .9) r.out = .001;         // closing down in front: leave by the back
    // Balance, not control: nearly out of speed, the weight falls down the face. With hands off, the surfer also keeps clear of the flats and the lip by themselves.
    if (!r.out && r.t > 1) { const tired = smooth(4.7, 3.3, r.v) * (steer ? .7 : 1); if (look > 1.9) look = mix(look, .25, smooth(4.6, 3.5, r.v)); else if (tired > 0 && d < 4.2) { look = Math.max(look, mix(look, .75, tired)); ask = Math.max(ask, .7 * tired); } }
    const low = d + Math.max(0, r.dd || 0) * .45 / k, turn = r.t > .7 && !r.out ? smooth(4.4, 6.2, low) * (steer ? (look > 1.6 ? .6 : .4) + .4 * smooth(6, 4, r.v) : 1) : 0; if (turn > 0) { look = Math.cos(look) >= 0 || !steer ? Math.min(look, mix(look, -.75, turn)) : Math.max(look, mix(look, 3.6, turn)); ask = Math.max(ask, .92 * turn); }
    const soon = d + Math.min(0, r.dd || 0) * .4 / k; if (!r.out && soon < .8 && look < .1) { r.lip = (r.lip || 0) + dt; if (steer && look < -.85 && I > .8 && r.lip > 1) r.out = .001; const care = steer ? mix(.95, .3, smooth(.5, .85, c.st)) * smooth(-1.3, -.95, look) : 1; if (care > 0) { look = Math.max(look, mix(look, .4 + (.8 - soon) * .5, care)); ask = Math.max(ask, .8 * care); } } else r.lip = 0;
    r.forced = steer ? Math.abs(Math.atan2(Math.sin(look - r.mean), Math.cos(look - r.mean))) : 0;
    const steps = Math.max(1, Math.ceil(dt / .012)), h = dt / steps, S0 = V3(0, 0, 0), Sx = V3(0, 0, 0), Sd = V3(0, 0, 0), q = {}, e1 = V3(0, 0, 0), e2 = V3(0, 0, 0), n = V3(0, 0, 0), fwd = V3(0, 0, 0), side = V3(0, 0, 0), a = V3(0, 0, 0); let slope = 0, Vr = r.v, om = r.om, slip = 0, lat = 0, high = 0, legs = 0;
    for (let s = 0; s < steps; s++) {
      const zc = Ocean.col(i, this.x, q).z, zx = Ocean.col(i, this.x + .3, q).z; Ocean.surf(this.x, zc + r.d, S0); Ocean.surf(this.x + .3, zx + r.d, Sx).sub(S0).divideScalar(.3); Ocean.surf(this.x, zc + r.d + .3, Sd).sub(S0).divideScalar(.3);
      n.crossVectors(Sd, Sx).normalize(); if (n.y < .16) { n.y = .16; n.normalize(); } const was = r.V.length(); r.V.addScaledVector(n, -r.V.dot(n)); const is = r.V.length(); if (is > .2) r.V.multiplyScalar(Math.min(1.15, was / is));    // the face bends the path without stealing speed
      e2.copy(Sd).addScaledVector(n, -Sd.dot(n)).normalize(); e1.crossVectors(e2, n).multiplyScalar(r.dir); if (e1.x * r.dir < 0) e1.negate(); slope = clamp(-e2.y, -1, 1); high = smooth(2.5, .7, r.d / k);
      const stream = cw * (1 - .3 * high * clamp(c.st, 0, 1)), vx = r.V.dot(e1), vd = r.V.dot(e2) + stream; Vr = Math.hypot(vx, vd);                                              // speed through the water, which is what a rail can feel
      // to travel along `look` across a face whose water is running upwards, the nose has to point a little lower than that
      const need = look + Math.asin(clamp(stream * Math.cos(look) / Math.max(Vr, stream * 1.05), -.97, .97)), err = need - r.phi, want = clamp(err * 2, -1, 1) * ask * up; r.rail += (want - r.rail) * (1 - Math.exp(-h * b.bite));
      // Rail. A tipped board follows the curve of its edge: reach is set by its outline, tighter when it is loaded at the bottom, in the pocket, or up where the wave is steep.
      const deep = smooth(2.8, 4.6, r.d / k), psi = Math.atan2(vd - stream, vx); r.psi = psi; slip = r.phi - Math.atan2(vd, vx); if (slip > 3.14) slip -= 6.283; if (slip < -3.14) slip += 6.283;
      const hold = b.fins * clamp(.55 + .6 * c.st, .55, 1.1) * (1 - .3 * high * smooth(.4, .75, slope)) * (1 - .28 * r.rel), max = hold / Math.max(Vr, 2.5), free = r.rail * Vr / b.radius * (1 + .3 * high * c.st + .22 * smooth(10, 3, r.u) + .3 * deep), past = Math.sign(free) * slip; om = clamp(free, -1.5 * max, 1.5 * max) * smooth(1.35, .7, past);
      // Grip and release. The water can only push back so hard on the fins. Ask for more and the board swings further than its path does: that angle is the slide. Ease off and the fins bring it back into line.
      const go = smooth(.3, .62, Math.abs(slip)) * smooth(4.2, 6, Vr) * up; r.rel += (go - r.rel) * (1 - Math.exp(-h * (go > r.rel ? 12 : 6)));
      r.phi += (om - slip * (1.1 + 1.5 * Math.abs(slip)) * b.settle) * h;
      // The lip. It is water on its way down, moving faster than you: it catches the nose and turns it, and carries the board with it.
      const lip = r.out ? 0 : smooth(1.15, .05, r.d / k) * smooth(-1.7, -.7, r.d / k) * clamp(c.st * 1.15, 0, 1); if (lip > 0 && r.phi < 1.1) r.phi += lip * (3.4 + .35 * Vr) * (1.1 - r.phi) * .62 * h;
      if (r.phi > 3.7) r.phi = 3.7; if (r.phi < -1.6) r.phi = -1.6;
      const C = Math.cos(r.phi), Sn = Math.sin(r.phi); fwd.copy(e1).multiplyScalar(C).addScaledVector(e2, Sn); side.copy(e1).multiplyScalar(-Sn).addScaledVector(e2, C); const vf = vx * C + vd * Sn, vl = -vx * Sn + vd * C;
      a.set(0, -9.8, 0).addScaledVector(n, 9.8 * n.y);                                                           // gravity, down the slope that is actually there
      const cd = .039 * Math.pow(8.8 / b.speed, 2) * (1 + .28 * r.rail * r.rail) * (1 - .4 * smooth(3.4, 6, r.d / k));                       // flat water in front of a wave is fast: a bottom turn keeps what the drop gave it
      a.addScaledVector(fwd, -cd * vf * Math.abs(vf) - (.1 + .34 * (1 - b.carry) * smooth(.5, .2, slope)) * (1 - .55 * smooth(3.4, 6, r.d / k)) * vf);
      const draw = smooth(4, 6.6, r.d / k) * clamp(c.H / 1.4, 0, 1); a.addScaledVector(e2, -4.6 * draw * smooth(-3.5, -.5, r.dd || 0)).addScaledVector(e1, (vx < -.5 ? -1 : 1) * 4.5 * draw * smooth(5.6, 3.6, Math.abs(vx)));     // the water in front of a wave is being drawn back up into it, and it takes a board with it: nobody is left sitting on the flats
      const K = 10.5 * clamp(Vr / 5, .5, 1.3), dl = clamp(vl * (1 - Math.exp(-K * h)), -hold * h, hold * h); lat = clamp(Math.abs(dl) / h / 24, 0, 1.3); a.addScaledVector(fwd, Math.sign(vf) * Math.abs(vl * dl) / Math.max(Math.abs(vf), 2) / h * b.drive * (1 - .45 * r.rel));   // a held rail redirects speed, it doesn't spend it; a sliding tail does
      if (r.rel > .02 && Vr > 1) { const f = .32 * hold * r.rel * Math.abs(Math.sin(slip)) / Vr; a.addScaledVector(e1, -vx * f).addScaledVector(e2, -vd * f); }
      // Legs. Pushing up out of a loaded turn does work, the same way you pump a swing.
      r.slow += (Math.abs(r.rail) - r.slow) * (1 - Math.exp(-h * 2.6 / b.pump)); legs = clamp((r.slow - .5 * Math.abs(r.rail)) * 2, 0, 1) * smooth(.2, .7, Math.abs(r.rail)); a.addScaledVector(fwd, legs * lat * b.spring * 5.5 * smooth(.15, .5, slope));
      // The lip is moving forward faster than the water under it. Stand on it and it takes you down with it.
      a.addScaledVector(e2, 17 * lip); r.lipHit = Math.max((r.lipHit || 0) - h * 2.5, lip * smooth(.5, 3.5, -(r.dd || 0)));
      // Foam. It shoves you in and down the line; meet it on a rail and it hands you back.
      r.foam = smooth(3.5, -2.5, u) * smooth(-.2, .8, r.d / k) * smooth(8, 5, r.d / k) * clamp(c.H / 1.4, 0, 1); a.addScaledVector(e1, 14 * r.foam * smooth(5, 2.5, vx) + 3 * r.foam).addScaledVector(e2, 2.6 * r.foam);
      r.V.addScaledVector(side, -dl).addScaledVector(a, h); const l = r.V.length(); if (l > 15) r.V.multiplyScalar(15 / l);
      const A = Sx.dot(Sx), B = Sx.dot(Sd), D = Sd.dot(Sd), P = r.V.dot(Sx), Q = r.V.dot(Sd), det = Math.max(.02, A * D - B * B); this.x = clamp(this.x + (P * D - Q * B) / det * h, -222, 40); r.dd = clamp((Q * A - P * B) / det, -9, 11); r.d += r.dd * h;
    }
    this.quick = mix(13, 6.5, high); r.v = this.pace = Vr; r.om = om; r.lat = lat; this.slide = 0; const now = Ocean.col(i, this.x, {}); this.z = now.z + r.d; this.frame = Ocean.frame(this.x, this.z, this.frame);
    const f = this.frame, N = upright((r.nS = (r.nS || n.clone()).lerp(n, 1 - Math.exp(-dt * 16))).clone(), .2 + .25 * high, .36), m = basis(fwd, N), right = V3(0, 0, 0).setFromMatrixColumn(m, 2), turnSide = Math.sign(side.dot(right)) || 1;
    // The body answers the board. Lean balances the pull of the turn; the head and shoulders go where the eyes are.
    const leanT = clamp(turnSide * (Math.atan(om * Vr / 9.8) * .72 + r.rail * .16) * (.6 + .4 * b.lean), -.92, .92) * up; this.lean += (leanT - this.lean) * (1 - Math.exp(-dt * 6)); const tw = turnSide * clamp((look + .35 - r.phi) * .42 - slip * .6 * r.rel, -.85, .85) * up; this.twist += (tw - this.twist) * (1 - Math.exp(-dt * 5)); this.slide = turnSide * slip * r.rel * 1.6;
    const press = clamp(Math.abs(r.rail) - r.slow, 0, 1), crouch = clamp(.1 + .12 * smooth(7, 11, Vr) + .75 * press + .4 * clamp(lat, 0, 1) - .55 * legs + .18 * smooth(.6, .9, slope) + .25 * r.foam + .2 * r.rel + .6 * (1 - up) - (b.len > 2.6 ? .12 : 0), 0, .84); this.squat += (crouch - this.squat) * (1 - Math.exp(-dt * 5.5));
    const nose = b.len > 2.6 && !steer && Math.abs(r.rail) < .3 && r.t > 4 && slope > .3 && r.u > 3 && !r.out ? 1 : 0; this.noseride += (nose - this.noseride) * dt * .8; this.pose = 'ride'; this.upL = UP.clone().applyQuaternion(this.q.clone().invert());
    const Q = new THREE.Quaternion().setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(XA, this.lean * .55)), pos = f.p.clone().addScaledVector(N, .06);
    // Water off the rail. Its size is the work the rail is doing, its direction is where the board is throwing it, its shape is how long the turn lasts.
    const sg = Math.sign(om) || 1, R = Math.random, work = clamp(lat, 0, 1.25), pw = r.pow = clamp(1.35 * Math.pow(work, 1.45) * clamp(Vr / 8, .2, 1.35) + .75 * r.rel * clamp(Math.abs(slip) * 1.6, 0, 1), 0, 1.6) * b.spray * clamp(.4 + slope, .35, 1.15), tail = pos.clone().addScaledVector(fwd, -b.len * .34).addScaledVector(side, -sg * .12);
    const out = side.clone().multiplyScalar(-sg * (1.4 + 5.4 * Math.min(pw, 1.5))).addScaledVector(fwd, Vr * mix(.3, .1, r.rel)); out.y = Math.max(out.y, 0) * .5 + 1.1 + 4.6 * Math.min(pw, 1.5) + 1.4 * high * Math.min(pw, 1.5); out.z += cw * .75;
    if (this.fan) this.fan.push(tail, out, pw > .07 ? clamp(pw, 0, 1.3) : 0);
    let cnt = (pw * 620 + 14 * smooth(4, 8, Vr)) * dt; cnt = Math.floor(cnt) + (R() < cnt % 1 ? 1 : 0);
    for (let j = 0; j < cnt; j++) { const q = .35 + R() * .85, w = .5 + .5 * pw; this.spray.emit(tail.x + fwd.x * R() * .5, tail.y + .04 + fwd.y * R() * .5, tail.z + fwd.z * R() * .5, out.x * q + (R() - .5) * w, out.y * q + (R() - .4) * w, out.z * q + (R() - .5) * w, .5 + R() * .8, .018 + R() * R() * .075, .5 + R() * .45, 8.6); }
    if (pw > .4 && R() < dt * 16) this.spray.emit(tail.x + out.x * .15, tail.y + .5, tail.z + out.z * .15, out.x * .3, out.y * .35, out.z * .3, 1.6, .5, .1 * pw, 2.4);              // the fine mist that hangs after a big one
    if (r.lipHit > .35 && !r.hit) { r.hit = 1; for (let j = 0; j < 90 * r.lipHit; j++) this.spray.emit(pos.x + (R() - .5) * 1.6, pos.y + R() * .3, pos.z + (R() - .5) * .8, r.V.x * .3 + (R() - .5) * 3.4, 1.6 + R() * 4.2 * r.lipHit, (R() - .7) * 3.5, .6 + R() * .8, .02 + R() * R() * .09, .7, 8); } else if (r.lipHit < .1) r.hit = 0;     // board meets lip
    this.trail.unshift([this.x - fwd.x * .3, this.z, 0, Math.min(.55, .1 + pw * .24 + Math.abs(slip) * .25 * r.rel)]); for (const p of this.trail) p[2] += dt; while (this.trail.length > 90 || (this.trail.length && this.trail[this.trail.length - 1][2] > 2.6)) this.trail.pop();
    // Getting to your feet is the fragile part: late, under the lip, or on something close to vertical, and the board drops away. Going across it helps.
    const across = smooth(1.45, .8, r.phi); if (r.t < 1.15) { const crit = smooth(.66, .9, slope) * smooth(2.6, .7, d) + (c.tb > .04 && c.tb < 1.2 && d < 1.9 && c.H > 1.2 ? .75 : 0); r.wob += dt * (crit * 2.3 - .55 - .35 * across - .2 * (b.wide > .28 ? 1 : 0)); r.wob = Math.max(0, r.wob); if (r.wob > .22) { this.finish(); this.tumble(1.3); return this.floating(dt, inp, 0, 0, 3, 30, t); } }
    r.caught = r.u < -2.4 && now.tb > .6 && d < 5.5 ? r.caught + dt : Math.max(0, r.caught - dt * 1.5);
    r.dead = r.v < 2.6 && d > 3.6 && now.H < 2 && !r.out ? (r.dead || 0) + dt : 0;                                  // the wave has gone on without you: sink back down to the board
    if (r.out) r.out += dt; if (r.dead > .9) this.finish(); else if (r.d < (r.out ? -1.1 : -1.9) * k || (r.d < -.5 && c.st < .45)) this.finish(); else if (r.caught > 1.7) { if (now.H < 2.1) this.finish(true); else { this.finish(); this.tumble(1.2); } } else if (r.d > 13) this.finish(); else if (Seabed.depth(this.x, this.z) < .5) { this.finish(); this.go('walk'); }
    return [pos, Q];
  }
  finish(white) { const r = this.r; if (r.w.ridden === this) r.w.ridden = null; this.met.set(r.w.id, 1); this.slide = 0; this.effort = 0; this.rise = 1; this.wave = null; const cw = Ocean.speed(this.x, this.z), over = r.d < 0; this.vx = r.V.x * .7; this.vz = white ? cw * .9 : over ? Math.min(.6, r.V.z + cw) : clamp(r.V.z + cw, -2, 4); this.pace = Math.hypot(this.vx, this.vz); this.yaw = Math.atan2(white ? 1 : Math.sin(r.phi) * .6, r.dir * Math.max(.2, Math.cos(r.phi))); this.lastRide = r.t; this.go('prone'); }
}

// How the others spend their time: sit, watch, wait their turn, go, and paddle back round.
class Local {
  constructor(agent, home, patience) { this.a = agent; this.home = home; this.rest = patience; this.path = []; agent.auto = true; this.inp = { x: 0, y: 0, act: false, hold: false, hard: false, tap: false }; }
  seat() { let h = 2.35; for (const w of Ocean.waves) if (w.hi < this.a.z - 8 && w.hi > this.a.z - 150) h = Math.max(h, w.size); return Seabed.breakZ(this.home, h) - 7; }
  think(dt, others) {
    const a = this.a, I = this.inp; I.x = I.y = 0; I.act = I.hold = I.hard = false; this.rest -= dt; if (a.mode === 'ride') { this.rode = true; if (others.some(o => o !== a && o.mode === 'ride' && o.r.w === a.r.w && !o.auto) && a.r.t > .4 && !a.r.out) a.r.out = .001; return I; }
    if (this.rode) { this.rode = false; this.rest = 25 + Math.random() * 45; this.home = clamp(this.home + (Math.random() - .5) * 16, this.min ?? -70, this.max ?? 26); if (a.z > Seabed.edge(a.x) - 6) this.path = a.x < -40 ? [[-127, Seabed.edge(-127) + 6], [-116, Seabed.edge(-116) - 24]] : [[a.x - 14, Seabed.edge(a.x - 14) - 20]]; }
    let g = this.path[0]; if (g) { if (Math.hypot(g[0] - a.x, g[1] - a.z) < 5) { this.path.shift(); g = this.path[0]; } }
    const hx = g ? g[0] : this.home, hz = g ? g[1] : this.seat(), dx = hx - a.x, dz = hz - a.z, D = Math.hypot(dx, dz);
    // coming under something heavy: dive
    for (let j = 0; j < Ocean.waves.length; j++) { const w = Ocean.waves[j]; if (a.z < w.lo - 3 || a.z > w.hi + 12) continue; const c = Ocean.col(j, a.x, {}), d = a.z - c.z;
      if (a.mode === 'prone' && !this.going && a.diveT <= 0 && c.tb > .1 && c.H > .5 && d > 1 && d < 4.2) { I.act = I.hold = true; }
      if (a.diveT > 0 && d > -1.5 && d < 5) I.hold = true;
      if (!g && !this.going && this.rest < 0 && D < 9 && c.H > 1.5 && c.tb < .05 && d > 9 && d < 15 && !w.ridden && !others.some(o => o !== a && o.wave === w)) { const u = Ocean.curl(w, a.x, -1); if (u > 1.5) this.going = w; } }
    if (this.going) { const j = Ocean.waves.indexOf(this.going); if (j < 0) this.going = null; else { const c = Ocean.col(j, a.x, {}), d = a.z - c.z; if (d < -1 || a.mode === 'under' || others.some(o => o !== a && !o.auto && o.mode !== 'walk' && Math.abs(o.x - a.x) < 30 && Math.abs(o.z - a.z) < 14 && (o.grip > .02 || Math.sin(o.yaw) > .3)) || (this.going.ridden && this.going.ridden !== a) || c.tb > .4) { this.going = null; this.rest = 8; } else { I.y = d < 11 ? 1 : .35; I.hard = d < 8; I.x = -.12; if (a.grip > .8 && a.slope > .2) I.act = true; return I; } } }
    if (D > (this.settled ? 5 : 1.6)) { this.settled = false; const s = D < 4 ? .55 : .85; I.x = dx / D * s; I.y = dz / D * s; } else this.settled = true;
    return I;
  }
}

class Trail {
  constructor(scene, noise) {
    this.n = 90; this.pos = new Float32Array(this.n * 6); this.al = new Float32Array(this.n * 2); this.uv = new Float32Array(this.n * 4); const I = [];
    for (let i = 0; i < this.n - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(this.al, 1)); g.setAttribute('uvw', new THREE.BufferAttribute(this.uv, 2)); g.setIndex(I);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() }, n: { value: noise } }, vertexShader: `attribute float al;attribute vec2 uvw;varying float v;varying vec2 q;void main(){v=al;q=uvw;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fragmentShader: `uniform vec3 c;uniform sampler2D n;varying float v;varying vec2 q;void main(){vec4 t=texture2D(n,q*.19);float a=smoothstep(.75-v,1.25-v,t.b*.7+texture2D(n,q*.45).a*.6)*min(1.,v*1.8);if(a<.02)discard;gl_FragColor=vec4(c,a);}` });
    this.obj = new THREE.Mesh(g, this.mat); this.obj.frustumCulled = false; this.obj.renderOrder = 3; scene.add(this.obj);
  }
  draw(pts) {
    const a = V3(), b = V3();
    for (let i = 0; i < this.n; i++) {
      const p = pts && pts[Math.min(i, pts.length - 1)];
      if (!p) { this.al[i * 2] = this.al[i * 2 + 1] = 0; continue; }
      const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(0, Math.min(i, pts.length - 1) - 1)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1, w = p[3] * (1 + p[2] * .9);
      Ocean.surf(p[0] - dz / l * w, p[1] + dx / l * w, a); Ocean.surf(p[0] + dz / l * w, p[1] - dx / l * w, b);
      const run = p[0] * .8 + p[1] * .55; this.uv.set([run, -w * 1.3, run, w * 1.3], i * 4); this.pos.set([a.x, a.y + .05, a.z + .04, b.x, b.y + .05, b.z + .04], i * 6);
      this.al[i * 2] = this.al[i * 2 + 1] = i < pts.length ? .5 * Math.pow(1 - clamp(p[2] / 2.6, 0, 1), 1.5) * Math.min(1, i / 4) : 0;
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.al.needsUpdate = this.geo.attributes.uvw.needsUpdate = true;
  }
}

// The sheet of water a rail throws. Each moment of a turn adds one thrown strand; the sheet is what they make together, tearing into drops as it falls.
class Fan {
  constructor(scene, noise) {
    this.n = 46; this.m = 6; this.s = []; const N = this.n * this.m, I = []; this.pos = new Float32Array(N * 3); this.at = new Float32Array(N * 4);
    for (let i = 0; i < this.n - 1; i++) for (let k = 0; k < this.m - 1; k++) { const a = i * this.m + k, b = a + this.m; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('at', new THREE.BufferAttribute(this.at, 4)); g.setIndex(I);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color() }, s: { value: new THREE.Color() }, d: { value: new THREE.Vector3() }, n: { value: noise } },
      vertexShader: `attribute vec4 at;varying vec4 v;varying float b;uniform vec3 d;void main(){v=at;b=pow(max(dot(normalize(position-cameraPosition),d),0.),2.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec3 c,s;uniform sampler2D n;varying vec4 v;varying float b;void main(){float a=texture2D(n,vec2(v.x*.16,v.y*.11-v.z*.05)).a*.55+texture2D(n,vec2(v.x*.55,v.y*.3-v.z*.12)).b*.45;float tear=mix(.12,.78,clamp(v.y*.6+v.z*.75,0.,1.));float o=smoothstep(tear,tear+.24,a)*v.w;if(o<.015)discard;gl_FragColor=vec4(mix(c,s*1.1,b*(.35+.5*v.y)),o);}` });
    this.obj = new THREE.Mesh(g, this.mat); this.obj.frustumCulled = false; this.obj.renderOrder = 4; scene.add(this.obj); this.run = 0; this.gap = 0;
  }
  push(p, v, w) { this.gap += this.dt || .016; if (this.gap < .02) return; this.gap = 0; if (w <= 0 && (!this.s.length || this.s[0].w === 0)) return; const q = this.s[0]; this.run += q ? q.p.distanceTo(p) : 1; this.s.unshift({ p: p.clone(), v: v.clone(), w, t: 0, u: this.run }); if (this.s.length > this.n) this.s.pop(); }
  step(dt) {
    this.dt = dt; for (const q of this.s) q.t += dt; while (this.s.length && this.s[this.s.length - 1].t > 1.25) this.s.pop(); this.obj.visible = this.s.length > 1; if (!this.obj.visible) return;
    for (let i = 0; i < this.n; i++) { const q = this.s[Math.min(i, this.s.length - 1)], dead = i >= this.s.length;
      for (let k = 0; k < this.m; k++) { const h = k / (this.m - 1), j = i * this.m + k, t = q.t, e = h * t * (1 - .22 * t); this.pos[j * 3] = q.p.x + q.v.x * e; this.pos[j * 3 + 1] = q.p.y + q.v.y * e - 4.3 * t * t * (.25 + .75 * h) + .02; this.pos[j * 3 + 2] = q.p.z + q.v.z * e;
        this.at[j * 4] = q.u; this.at[j * 4 + 1] = h; this.at[j * 4 + 2] = t; this.at[j * 4 + 3] = dead ? 0 : clamp(q.w * 1.15, 0, .92) * Math.pow(clamp(1 - t / 1.2, 0, 1), 1.3) * smooth(0, .05, t) * (1 - .45 * h); } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.at.needsUpdate = true;
  }
}
